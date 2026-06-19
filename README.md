# right-hand

An open-source daily-brief skill. Point it at a day's worth of messages and tasks, and it
hands back the few things that actually need you, with the context already loaded and a
recommended call on each, plus a ledger of everything it handled, deferred, or filed so you
can trust the buffer without living in it.

It is the smallest version of a chief of staff's most-repeated job: the morning brief.

```
the day's raw stream  ->  classify every item  ->  load context on the few that need you
                      ->  a 10-minute brief (the 5 to 7) + a ledger of the rest
```

## What is real and what is demo

Being honest about this up front, because the whole point is that you can read every line.

- **Real:** the engine and the loop. The skill genuinely reads a stream, classifies each
  item, loads context on the ones that need a human, drafts a recommended call, and renders
  a brief plus a ledger. The `--learn` pass genuinely turns your corrections into rules the
  next run honors. This is the same shape as the daily read I (the author) already run for my
  own work every morning.
- **Demo:** the sample day in [`demo/`](demo/) is invented. It is a fictional small
  fiction-writing software company with invented people and invented problems. The committed
  sample brief in [`briefs/`](briefs/) is the real output of running the skill on that
  invented day. The tool has never read anyone's real Slack, email, or tasks, and it never
  writes anything anywhere. It reads, and it reports.

## Run it

This is a Claude Code skill plus a tiny bit of plain Node. There is no install, no API key
to paste, no account.

**Read the sample in thirty seconds (no setup):**

```sh
cat briefs/sample.brief.md
```

That file is the real brief the skill produced from the invented day in `demo/`.

**Run it yourself in Claude Code:**

1. Clone this repo and open it in Claude Code.
2. Invoke the skill: `/right-hand`. It reads [`demo/`](demo/), classifies the stream, and
   writes a fresh brief to `briefs/`.
3. Correct anything it got wrong (move an item, fix a disposition), then run
   `/right-hand --learn`. Your correction becomes a rule in
   [`rules/learned-rules.md`](rules/learned-rules.md), and the next brief honors it.

The skill lives at [`.claude/skills/right-hand/SKILL.md`](.claude/skills/right-hand/SKILL.md).
To use it across all your projects, copy that folder into `~/.claude/skills/`. The skill is
just markdown and a model, so any agent harness with a model can run the same instructions.

## The dream cycle, demonstrated

The point of the `--learn` pass is that every correction makes the next brief more like you. You
can see it in this repo without running anything:

- [`briefs/sample.brief.md`](briefs/sample.brief.md) is the first brief. It surfaces a small
  newsletter sponsorship ("The Cabin Desk") as something that needs you, 7 items in all.
- A person decided that small sponsorships are their marketing contractor's call, not theirs, and
  ran `--learn`. That correction became a rule in
  [`rules/learned-rules.md`](rules/learned-rules.md).
- [`briefs/sample-after-learn.brief.md`](briefs/sample-after-learn.brief.md) is the next run. The
  sponsorship is gone from "what needs you" (now 6 items) and sits in the ledger, handed to the
  contractor, with the reason naming the rule you taught.

Nothing was hard-coded. The system read your correction and changed its judgment. Do that every
day for a year and it stops being a tool and starts being a right hand.

## The shape of a brief

Every brief is one JSON file conforming to [`brief.schema.json`](brief.schema.json), and a
markdown rendering of it. The JSON is the contract, so anything (a web page, a terminal, a
tablet) can render the same brief. The pieces:

- **needs_you:** the 5 to 7 items that need a person, ordered, each with one line on why it
  needs you, the context already pulled, and a recommended call.
- **ledger:** the rest of the day, each item marked handled, deferred, or filed, with the
  one-line reason. Nothing is hidden. You can audit the buffer in a glance.

## The render helper

[`lib/render.mjs`](lib/render.mjs) is a pure function from a brief JSON to markdown. It has no
dependencies and a unit test you can run with plain Node:

```sh
node --test lib/render.test.mjs
```

The model does the judgment (what needs you, what to say). This helper does the formatting,
deterministically, so the two concerns stay separate and the formatting is testable.

## License

MIT. See [`LICENSE`](LICENSE). Take it, run it, change it, hand it to the next person.
