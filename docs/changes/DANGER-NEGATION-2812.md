# DANGER-NEGATION-2812 - "full of" is not "no"

Branch `pilot/DANGER-NEGATION-2812`, base `5ae1e35908` (2.81.1). Target release: 2.81.2.
No migration, no permission, route, setting, screen or new text.

## What changed

The reading of a negation before a word of danger (`services/tickets/intake_rules.py`, `_is_negation`). Only "and", "that" and "with" come off a negation
word: "ולא", "שאין", "ושאין", "בלא". Any other letter makes another word: "מלא" is "full", "מאין" is "from where". "המשרד מלא עשן" is urgent now.

The change only takes readings of a negation away; it adds none. A message can become urgent by it, never the other way round.

| Text | Before | Now |
|---|---|---|
| "המשרד מלא עשן", "חדר המדרגות מלא בעשן", "החדר מלא אש" | ordinary | urgent |
| "מאין עשן כזה" | ordinary | urgent: in doubt |
| "הדירה מלאה עשן", "החדרים מלאים עשן", "אולי אש" | urgent | urgent |
| "אין עשן", "לא רואים אש", "ולא אש", "שאין עשן", "ללא עשן", "בלא עשן" | ordinary | ordinary |

`DANGER-WORDS-2820` (2.82) replaces the same lines with its own, stricter rule and carries this one with it. At the merge the newer rule stays, with both test files.

## Verification

NOT_RUN yet: the results are in the next commit of this document.
