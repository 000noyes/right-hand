# conflictco rules: two rules over the same scope

---
### rule: widget-low-precedence
- type: disposition
- scope: entity=widget
- effect: file widget asks
- confidence: 0.95
- precedence: 0
- learned: 2026-06-19
- reinforced: 2026-06-19

---
### rule: widget-high-precedence
- type: disposition
- scope: entity=widget
- effect: surface widget asks to you
- confidence: 0.6
- precedence: 10
- learned: 2026-06-19
- reinforced: 2026-06-19
