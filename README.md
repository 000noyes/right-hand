# right-hand

An open-source daily-brief tool. Point it at a day's worth of messages and tasks, and it hands
back the few things that actually need you, with the context already loaded and a recommended call
on each, plus a ledger of everything it handled, deferred, or filed so you can trust the buffer
without living in it.

It is the smallest honest version of a chief of staff's most-repeated job, the morning brief, and
it is built to deepen the way a real right hand does: it learns your judgment, it remembers per
founder, and it never drops a ball.

```
connectors (read-only)  ->  one normalized stream  ->  classify every item, honoring learned memory
                        ->  load context on the few that need you
                        ->  a 10-minute brief (the few) + a ledger of the rest + a value tally
```

## What is real and what is demo

- **Real:** the engine and the loop. The tool genuinely ingests a stream, classifies each item,
  loads context on the ones that need a human, drafts a recommended call, renders a brief plus a
  ledger plus a chart, and accounts for every single item so nothing is silently dropped. The
  `--learn` pass genuinely turns your corrections into per-founder memory the next run honors, and
  you can watch the false-needs-you rate fall as it learns.
- **Demo:** the sample day in [`demo/`](demo/) is invented. Marginalia is a fictional writing-app
  studio with invented people and invented problems. The committed sample briefs in
  [`briefs/`](briefs/) are the real output of running the tool on that invented day.

### What it reads, honestly

By default the tool reads only the invented demo day and nothing else. It reads **real** data only
through a connector you explicitly enable:

- **Tier 0, synthetic (default):** the invented `demo/` day. Zero network.
- **Tier 1, local files:** real `mbox` / `json` / `markdown` you export and drop into a local
  `input/` dir. Zero network. Gitignored.
- **Tier 2, local-app bridges:** a local Slack export and the like. Still files on disk, zero
  network, opt-in.
- **Tier 3, real read-only accounts:** Gmail, Slack, Calendar over read-only API scopes. **Default
  OFF.** It runs only if you connect an account with a read-only token you provide. Connecting an
  account is your action; the tool never does it for you.

And it never writes. It does not send a reply, change a system, or take an action in any tier. It
reads, it reasons, it recommends, it reports. The one thing it can delete is a founder's own memory,
on your explicit `--forget`.

## Run it

This is a Claude Code skill plus a little plain Node (v20 or newer, for built-in `fetch` and
`node:test`). There is no install, no dependency, no build step.

**Read the sample in thirty seconds (no setup):**

```sh
cat briefs/sample.brief.md
```

That file is the real brief the tool produced from the invented day in `demo/`.

**Run it yourself in Claude Code:**

1. Clone this repo and open it in Claude Code.
2. Invoke the skill: `/right-hand`. It ingests [`demo/`](demo/) through the synthetic connector,
   reads the active founder's memory, classifies the stream, and writes a fresh brief to `briefs/`.
3. Correct anything it got wrong (move an item, fix a disposition), then run `/right-hand --learn`.
   Your correction becomes a typed rule in [`founders/marginalia/`](founders/marginalia/), and the
   next brief honors it.

The skill lives at [`.claude/skills/right-hand/SKILL.md`](.claude/skills/right-hand/SKILL.md). To use
it across your projects, copy that folder into `~/.claude/skills/`.

## How it works

### Ingestion (a tested function, not eyeballing)

A connector is a read-only adapter that emits one normalized item shape. [`lib/ingest.mjs`](lib/ingest.mjs)
parses the stream; [`connectors/`](connectors/) holds the adapters and the registry. Ingestion is a
deterministic, tested step, not the model squinting at prose. Every connector passes a shared
conformance kit that proves it exposes no write method.

### Per-founder memory (the external prefrontal cortex)

Each founder is a directory under [`founders/<id>/`](founders/) holding a profile (including the
70/30 line, the work they would never want automated), a people-and-ownership map, recurring
entities, and typed rules. [`lib/memory.mjs`](lib/memory.mjs) computes the active rules for a run:
confidence grows when you re-teach, decays on a 30-day half-life, and goes dormant (kept, never
deleted) when long unused; conflicts resolve by precedence, then confidence, then recency. Founders
are isolated; a rule in one never affects another. Real founder directories are gitignored; only the
synthetic demo founder is committed. Delete one with `node bin/right-hand-forget.mjs <id> --yes`.

### The learn loop (a correction router)

`--learn` does not just remember a correction, it routes it to the right home: a behavioral
correction updates the founder's rules (with an audit trail and conflict resolution), a structural
one becomes a schema or renderer constraint, a voice one updates the register note. The loop visibly
compounds: `node bin/right-hand-eval.mjs` reports the false-needs-you rate falling as memory grows.

### The brief, charted

[`lib/render.mjs`](lib/render.mjs) renders the brief to markdown; [`lib/render-svg.mjs`](lib/render-svg.mjs)
draws a triage funnel and a small-multiples history, both off the brief's own committed numbers.
`node bin/right-hand-viz.mjs` regenerates the self-hosted, accessible [`viz/`](viz/) harness (no CDN,
no JavaScript required to read it, dark mode, reduced-motion, print, AA contrast). Every chart names
its in-repo data source and refuses to plot a number that is not in the brief.

### The proof layer

- **Zero-drop ledger:** every ingested item is accounted for; `needs_you.length + ledger.length`
  must equal `stream_count`, checked on every run.
- **Predict the call:** items can carry a disposition predicted from your decision history (advisory;
  you still decide).
- **Compounding eval:** a fixture series measures the false-needs-you rate dropping as memory grows.
- **Connector conformance kit:** every connector must pass it, which is where read-never-write is
  enforced at the seam.

## The shape of a brief

Every brief is one JSON file conforming to [`brief.schema.json`](brief.schema.json), plus a markdown
rendering. The JSON is the contract, so any surface (a web page, a terminal, a tablet) renders the
same brief. Schema evolution is additive and optional only; the two committed sample briefs validate
unchanged. [`lib/validate.mjs`](lib/validate.mjs) checks a brief against the schema and the zero-drop
equation with no dependency.

## Safety and privacy

- **Read, never write; no send.** Enforced at the connector seam and, for real accounts, by read-only
  OAuth scopes.
- **Local-first, no exfiltration.** No telemetry, no CDN. Real data and tokens stay on your machine,
  in gitignored paths.
- **Default OFF for real accounts.** Tier 3 runs only with a read-only token you place in a local
  `0600` file under `.tokens/`. [`bin/secrets-guard.sh`](bin/secrets-guard.sh) refuses to commit a
  token-shaped string or a real-data path; wire it as a pre-commit hook.
- **Per-founder isolation and a real deletion path.** `--forget` removes a founder's memory, refuses
  the demo founder without `--force`, and never touches another founder.

## Cadence (optional)

`bin/right-hand-daily.sh` reads the enabled connectors and writes the normalized stream to
`briefs/<date>.items.json`, and only that. It never sends or acts. Schedule it with cron if you want
a daily rhythm. This is the 30/60/90 ladder in practice: Month 1 shadow and offload, Month 3 automate
the recurring, Month 6 own it end to end, still read-never-write.

## Tests

Zero dependency, run serially with plain Node:

```sh
node --test --test-concurrency=1
```

## License

MIT. See [`LICENSE`](LICENSE). Take it, run it, change it, hand it to the next person.
