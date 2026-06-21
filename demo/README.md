# demo: a day at Marginalia

This is an invented day. Marginalia is a fictional small software studio that makes a writing
app for novelists. None of these people are real. None of these events happened. It exists so
you can clone this repo and watch the skill produce a real brief from a recognizable founder's
day in thirty seconds, without it ever touching anyone's actual systems.

The fictional cast:
- **you**, the founder and CEO of Marginalia.
- **Nadia**, engineering (the only other full-time engineer).
- **Theo**, design.
- **Priya**, community and support.
- **Devon**, a part-time contractor doing marketing and writing.
- **Sam**, an outside bookkeeper.

The stream is three files, the way it would arrive: [`slack.md`](slack.md), [`email.md`](email.md),
and [`tasks.md`](tasks.md). Each item has an id, a source, who it is from, and the body. The
synthetic Tier-0 connector reads all three as one stream.

Everything here is invented. The deepened tool can also read REAL data, but only when you point it
at it on purpose: real files you export and drop in a local `input/` dir (Tier 1), or a real account
you connect with a read-only token (Tier 3, default OFF). Out of the box it reads this invented day
and nothing else.

What this day exercises in the rest of the tool, all off these invented files:
- **Per-founder memory:** [`../founders/marginalia/`](../founders/marginalia/) holds this founder's
  profile, people, entities, and the one rule they taught (small sponsorships are Devon's call).
- **The brief, charted:** [`../viz/index.html`](../viz/index.html) renders the triage funnel and the
  brief history off the committed sample briefs' own numbers. Regenerate it with
  `node bin/right-hand-viz.mjs`.
- **The compounding loop:** `node bin/right-hand-eval.mjs` shows the false-needs_you rate falling as
  memory learns this founder.
