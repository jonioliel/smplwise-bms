# FORMULA-TEXT-2810 - the text of an account formula keeps its brackets

Row `FORMULA-TEXT-2810`, version 2.81. Branch `pilot/VIRTUAL-METER-2810`, a commit of its own. Found while building `VIRTUAL-METER-2810`.

## What was wrong
`energy_formula.to_text` writes the field `text` of a formula (`formula.text` of an account, of a draft bill and of the formula check, in the electricity and in the water). It lost the brackets of a sum that
is subtracted: `[A] - ([B] + [C])` was written `[A] - [B] + [C]`, which adds C instead of taking it off. The condition looked at the operation inside the brackets; the one that decides is the operation
above them.

## What it did not touch
- **No bill was wrong.** A bill, an account and the history are computed from the stored tree (`formula_json`), never from the text.
- The screens build the formula from the tree and save the tree (the electricity account wizard and the water accounts page), and the sentence that is printed on a bill (`sentence_he`) always kept its brackets.

## Who could have been touched
The routes of the accounts also accept `formula: {"text": ...}` (`energy_billing.formula_from_input`, `parse_text`). Our screens do not send it. A program outside the product that read `text` and sent the same text
back would have saved another formula. Nothing in the database says whether a formula came as a text or as a tree, so this cannot be looked up; no such program is known.

## The change
Brackets around whatever stands on the right of an operation of the same rank, except a sum that is added to something. Every text that was right is as it was.

## Tests
`tests/test_formula_text_2810.py`: the three shapes that were wrong, the shapes that were right, and all 91,356 formulas of depth 3 or less - written, read again, and computed to the same result.
With the old condition the three shapes and the run over all the formulas were red; with the new one every test of the file passed on the test server on 2026-12-23.
