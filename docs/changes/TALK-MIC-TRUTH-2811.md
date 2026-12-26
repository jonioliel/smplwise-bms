# TALK-MIC-TRUTH-2811 - what the screen says of the microphone, and a microphone that is let go

Three findings of the review of the calls. Base: `pilot/TRAIN-2810` at `f2a8a6a7ca`. Target release: the fix version after 2.81. No
migration, no setting, no change on the server, and nothing is sent to a station that was not sent before.

## 1. "They can hear you" was said without a microphone

The call sheet of the home interface wrote `שומעים אותך בכניסה. אפשר לדבר.` for every answered call that was not muted. It now
follows the talk itself:

| The talk | Before | Now |
|---|---|---|
| the microphone is being opened, or the station is not there yet | they can hear you | `פותחים את המיקרופון…` / `Opening the microphone…` |
| the microphone is open and its sound leaves | they can hear you | the same |
| muted | the microphone is muted | the same |
| refused, no microphone, busy, the time over, the connection dropped | they can hear you | the reason, in the words the talk screens already have |
| the talk of this device was closed, and the call goes on | they can hear you | `הדיבור נסגר. בכניסה לא שומעים אותך.` / `The talk has closed. They cannot hear you at the entrance.` |
| no talk on this device: the page was loaded again, or the same person answered on another device (there the microphone may be open) | they can hear you | `אין דיבור פתוח במכשיר הזה.` / `No talk is open on this device.` |

`frontend/src/home/sw-home-call.ts`, with the English of the three new texts.

## 2. A microphone that stayed taken

`openMic()` guarded only the making of the audio context. When a later step failed (the source, the processor, the sample rate, the
connection, the settings of the track) nobody had a handle yet, and the browser kept the microphone until the page was loaded again. The
whole setup is guarded now: a failure stops every track, closes the context and says `failed`. `frontend/src/wiskey/talk-mic.ts`.

## 3. A talk whose time was over

The server ends a talk at its limit. When its word did not arrive (a socket that went quiet), the microphone stayed open and the screen
said so without an end. This side now closes the talk two seconds after its end, as `expired`: the server is told, the microphone is let
go. It holds for a muted talk and for one that never opened, and a talk that ended before is not ended twice.
`frontend/src/wiskey/talk-session.ts`.

**Not covered**, for 2.82: a connection that drops in the middle of a talk without a word is found only at the end of its time; a microphone
that is unplugged or taken away in the middle of a talk is not noticed; the heading `מדברים עם ...` stays while the line under it says that
the talk is closed.

## Verification

On a Windows workstation with fakes: a made-up microphone, a mocked API and a mocked talk socket.

| What | Code | Result |
|---|---|---|
| `unit-talk-mic-truth-2811.spec.ts` | the code before | 8 of 10 failed, as they should (the other 2 pin what does not change) |
| `evidence-talk-mic-truth-2811.spec.ts`, three sizes, Hebrew and English | the code before | 24 of 24 failed: 22 on the sentence, as they should, 2 because the first page was not up in time |
| its two tests of a talk that is not open here | before the sentence of "this device" | failed on the old sentence, as they should |
| the same file, 24 tests | `f48a9876da` | 24 passed |
| the same file, 30 tests, a development server on a busy workstation | the code of `8979c29c49`, just before its commit | 25 passed, 5 failed before the answer key was pressed: 2 on the limit of loading the page, 3 while waiting for the call sheet |
| the same run again | `8979c29c49` | 26 passed, 4 failed at the same place: the first four tests of the run, desktop in Hebrew. Three of the five passed this time; "opens" and "a blocked microphone" on desktop in Hebrew failed in both runs |
| `unit-talk-mic-truth-2811`, `unit-wkf01f02-295`, `unit-wiskey-station-media`, `unit-i18n-home`, `unit-incoming-calls`, `unit-physical-confirm-2540`, `unit-modal-stack-guard-2442` | `f48a9876da` | 69 passed |
| `unit-talk-mic-truth-2811`, `unit-i18n-home` | this branch | 16 passed |
| types (app and tests), eslint, the language and design ratchets, the count forms | `f48a9876da` | clean, no rise |
| types (app and tests) | `8979c29c49` | clean |

Two older unit files count the timers of a talk; their rigs now count the idle timer only, because the end of the time has one of its own.

Open: "opens" and "a blocked microphone" on desktop in Hebrew have not passed on the code of `8979c29c49` yet (both passed on `f48a9876da`). The local server took 11 to 60
seconds for a page in those minutes, which fits, but the cause is not proven. The 30 tests on a built site decide.

On the test server, 2026-12-25 evening, at `23e3d7c7e3` (this row and RING-DURING-READ-2820 together; the sources and the tests of the interface are
those of the train of 2.81.1): the first units 208 passed; the new specs on the built interface 30 passed, so what was open above is closed; the
specs of the ring 75 passed; the talk 72 passed, 18 skipped; the home interface 66 passed, 2 skipped; the pictures 14 passed, 7 skipped; all unit
specs 7756 passed, 34 skipped; types and lint clean.

NOT_RUN: a real station and a real microphone.

## Register rows (for the lead; `management/*.json` is not edited on this branch)

`management/tasks.json`:

```json
{"id": "TALK-MIC-TRUTH-2811", "title": "The call sheet says that the entrance hears you only while the microphone is open; a failed or finished talk lets the microphone go", "epic": "ACCESS",
 "phase": "V2", "dependencies": ["HOME-SIMPLE-2420", "WKF01F02-295"], "chapters": [], "screens": ["#/home"], "owner_role": "frontend",
 "requires_hardware": false,
 "acceptance": ["The sheet says that the entrance hears the person only while the talk is in the state talking, in Hebrew and in English", "A setup of the microphone that fails stops every track and closes the audio context", "A talk is closed on the user's side two seconds after its end, once"],
 "requirement_ids": ["R-TALK-MIC-TRUTH-2811-1"], "test_ids": ["AT-TALK-MIC-TRUTH-2811-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["frontend/src/home/sw-home-call.ts", "frontend/src/wiskey/talk-mic.ts", "frontend/src/wiskey/talk-session.ts", "docs/changes/TALK-MIC-TRUTH-2811.md"],
 "evidence": ["docs/changes/TALK-MIC-TRUTH-2811.md"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-TALK-MIC-TRUTH-2811-1", "requirement_ids": ["R-TALK-MIC-TRUTH-2811-1"], "task_ids": ["TALK-MIC-TRUTH-2811"],
 "title": "The words of the call sheet about the microphone, its release, and the end of a talk", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["cd frontend && npx playwright test tests/evidence-talk-mic-truth-2811.spec.ts && npx playwright test -c playwright.unit.config.ts tests/unit-talk-mic-truth-2811.spec.ts tests/unit-wkf01f02-295.spec.ts tests/unit-wiskey-station-media.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-25; the runs of the branch are in the Verification section of the change document.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
