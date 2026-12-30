# MAIN-UNAVAILABLE-2870 - two sentences for a high quality stream that the recorder does not give

Decision of the owner, 30.12.2026 (question 38, option a; the paragraph of the guide is question 39, option a). It follows MAIN-REFUSED-SUB-2840, which showed one sentence for both.

A recorder gives the same answer when it reached its limit and when the camera has no main stream at all.

| The recorder refused the main stream, and | The tile plays the sub stream and says |
|---|---|
| it had listed a main stream for this camera | "המקליט הגיע למגבלת השידורים באיכות גבוהה" (EN "The recorder has reached its limit of high quality streams") |
| anything else | "איכות גבוהה לא זמינה כרגע, מוצגת איכות רגילה" (EN "High quality is not available right now, showing regular quality") |

- "It had listed": the last reading of the recorder's own list of streams, which the discovery keeps for each camera (`stream_codecs.has_main`). The description of a recording, a
  Frigate configuration and an address that was typed in are not such a list.
- The relay sends `recorder_refused` or `main_unavailable`; the audit row says `recorder_refused` for both, since the recorder did refuse. A wall remembers which of the two it was.
- With no sub stream to show there is an ordinary error of the stream, and not a sentence that says the regular quality is shown.
- The sentence is a small mark on a tile that cannot hold it in one row; the words show on a long press or in the tooltip.
- LIMIT-TAG-ENDS-2870: a tile that plays does not ask for the main stream again, so the sentence about the limit is shown for 5 minutes from the refusal, as long as the tab remembers it,
  and then goes. The picture is not touched, and the main stream is asked for when the tile opens again. The other sentence says what is shown now, and stays.
- Any other failure of the main stream is as before: an error and a retry.

## Tests
`tests/test_main_refused_sub_2840.py`, `unit-main-refused-sub-2840.spec.ts`, `evidence-main-refused-sub-2840.spec.ts`. NOT_RUN: a real recorder.
