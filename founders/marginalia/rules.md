# Learned rules: Marginalia

Typed, scoped rules. Each is a correction the founder made to a past brief, fed back so the next run
honors it. The skill reads the ACTIVE rules (after decay and precedence resolution) before classifying.
A rule unreinforced past its half-life loses confidence and eventually goes dormant; dormant rules are
kept here, never deleted, and revive when re-taught.

Format: one rule per block. `### rule: <id>`, then `- key: value` lines. `scope` is `key=value`
pairs separated by `;` (keys: source, entity). `reinforced` is a comma-separated date list.

---

### rule: sponsorship-small-spend-is-devon
- type: disposition
- scope: entity=sponsorship
- effect: demote routine, small, single-issue sponsorship asks from needs_you to handled (Devon owns it), and say so in the ledger reason. Surface only if it is over about $500, ties up the brand for more than one issue, or carries a reputation risk.
- confidence: 0.6
- precedence: 0
- learned: 2026-06-19
- reinforced: 2026-06-19
- taught_by: I moved "Sponsor The Cabin Desk" out of my brief. A single-issue newsletter trial at that size is Devon's decision to make, not mine.
- audit: taught by slack-09; honored in briefs/sample-after-learn.brief.json
