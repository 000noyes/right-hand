# messy rules: a block with no id, and a confidence out of range

---
### rule:
- type: disposition
- effect: this block has no id and must be skipped with a warning, never crash

---
### rule: out-of-range-confidence
- type: threshold
- scope: entity=widget
- effect: clamp my confidence into range
- confidence: 1.7
- precedence: 0
- learned: 2026-06-19
- reinforced: 2026-06-19
