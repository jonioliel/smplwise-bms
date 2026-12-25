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

`DANGER-WORDS-2820` (2.82) carries the same change. **One difference is intended:** here a negation up to two words before still counts, as in 2.81, so "לא רואים אש" is ordinary.
In 2.82 a negation counts only right before the word, so the same text is urgent there: in doubt it is urgent. At that merge the rules of 2.82 stay, and three sentences of
`NEGATED` in `tests/test_danger_negation_2812.py` ("לא רואים אש", "לא רואים עשן", "שלא תהיה אש") move to the urgent ones.

## Verification

NOT_RUN yet: the results are in the next commit of this document.
