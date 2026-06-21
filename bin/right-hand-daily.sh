#!/usr/bin/env bash
# Daily cadence runner (SOP-as-code). Reads the enabled connectors and writes the
# normalized stream to briefs/<date>.items.json. It ONLY reads sources and writes
# that one file; it NEVER sends, replies, or acts (invariant 1 holds at every
# rung). The agent then produces the judged brief from that file with /right-hand.
#
# Default connector is synthetic; the cadence is opt-in. To run daily, add a cron
# line (the runner itself never schedules anything):
#   0 7 * * *  cd /path/to/right-hand && bin/right-hand-daily.sh >> .daily.log 2>&1
#
# usage: bin/right-hand-daily.sh [date] [out-path]

set -euo pipefail
cd "$(dirname "$0")/.."

DATE="${1:-$(date +%F)}"
OUT="${2:-briefs/${DATE}.items.json}"

CONNECTORS=$(node --input-type=module -e '
  import { readFileSync, existsSync } from "node:fs";
  const cfg = existsSync("config.json") ? "config.json" : (existsSync("config.example.json") ? "config.example.json" : null);
  const connectors = cfg ? (JSON.parse(readFileSync(cfg, "utf8")).connectors || ["synthetic"]) : ["synthetic"];
  process.stdout.write(connectors.join(","));
')

node --input-type=module -e '
  import { writeFileSync } from "node:fs";
  import { ingest } from "./connectors/index.mjs";
  const enabled = process.argv[1].split(",").filter(Boolean);
  const out = process.argv[2];
  const { items } = await ingest(enabled, {});
  writeFileSync(out, JSON.stringify(items, null, 2) + "\n");
  process.stdout.write(`Wrote ${out} (${items.length} items) from connectors: ${enabled.join(", ")}.\n`);
' "$CONNECTORS" "$OUT"

echo "This runner only reads sources and writes that file; it never sends or acts."
echo "Next: run /right-hand to produce the judged brief from ${OUT}."
