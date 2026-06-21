# eval rules: a growing memory for the F3 compounding proof

The eval applies these one at a time (stage 0 = no rules, stage 1 = the first, and
so on) and measures how many over-surfaced items the rules would still leave in
needs_you. The rate falls as memory grows. This is the rule engine's demotion
rate, a pure function of (rules, stream), not a claim about live-model variance.

---

### rule: sponsorship-small-spend-is-devon
- type: disposition
- scope: entity=sponsorship
- effect: small single-issue sponsorships are Devon's call, demote from needs_you
- confidence: 0.6
- precedence: 0
- learned: 2026-06-19
- reinforced: 2026-06-19

---

### rule: routine-invoices-are-sam
- type: disposition
- scope: entity=invoices
- effect: the quarterly contractor invoices are Sam's recurring job, demote from needs_you
- confidence: 0.6
- precedence: 0
- learned: 2026-06-19
- reinforced: 2026-06-19
