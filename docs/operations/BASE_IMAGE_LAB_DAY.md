# The lab day of the base-image version (CPython 3.14 / Alpine 3.24)

Row: `BASE-IMAGE-2820` (`docs/changes/BASE-IMAGE-2820.md`). Written 25.12.2026. The owner approved the planning; **the installation is not approved, and nothing here was run.** No write to
an installation without the owner's yes on the day itself. The owner's guide in Hebrew is kept with the private planning papers; it has no commands, this page says why and what to expect.

The lab is a working site with doors. A quiet period of three hours and a person at the place are conditions, not advice.

## 1. Before the day

| # | Condition | Why |
|---|---|---|
| 1 | the suite on 3.14, the comparison on a full database and the way back are green on the tree of this version | the ordinary gate runs on 3.12, so it does not cover this change |
| 2 | the lab has run the last ordinary release for at least a day | the last version noted there is several releases old. Two changes at once cannot be told apart, and the way back would cross migrations |
| 3 | the owner chose how the version arrives (section 2) and its number | |
| 4 | automatic update is seen to be off on every installation, by a person, when section 2 is A | nothing is recorded about it for any site |
| 5 | the processor of the lab is seen to be x86-64 | aarch64 is not tested (section 6) |
| 6 | 10 GB free; no Home Assistant or WisKey update on the same day | |

## 2. How it arrives

| | A. an ordinary release, the lab first | B. a trial repository, the lab only |
|---|---|---|
| What happens | the add-on branch gets the version; only the lab is updated; the others wait a day | a second repository address (another branch) is added on the lab |
| For | the very update every site will do; options and data stay; the way back is the add-on's own backup | no other site sees it; the previous add-on stays beside it, stopped |
| Against | the other sites are offered it meanwhile, and an automatic update would take it | the Supervisor makes the identity of an add-on from the repository address, so this is a second, empty add-on: options and passwords again, the data through a project backup, two programs that must never run together on the same doors. The real update is not tested |

Recommended: A, with condition 4. If the lab day fails, the add-on branch goes back to the previous version; sites that did not update then see no update.

## 3. The day, by hours

| Time | Step | Expected | Otherwise |
|---|---|---|---|
| -0:30 | versions, options and the open health findings are written down | | |
| 0:00 | memory and processor of the add-on, cameras available, one door, one recording | everything works before we start | stop |
| 0:15 | **first yes.** Project backup (downloaded); full Home Assistant backup (downloaded); the add-on is stopped; a backup of the add-on alone | three backups. The add-on declares hot backups, so it is stopped first: no write falls into the middle | stop |
| 0:35 | the backup of the add-on is restored at once, on the same version | the same version and data come back; the minutes are written down | stop the day, restore from the full backup |
| 0:55 | camera, recording, door | as at 0:00 | stop |
| 1:00 | **second yes.** The update, with its own backup switched on | the image is built on the machine: 43 MB of base and every package again. About 2 minutes of build on the test server; the lab's time is not known | 30 minutes without an answer: section 5 |
| 1:20 | the checks of section 4 | | section 5 |
| 2:20 | memory, an hour after the start | at most 15% above 0:00 | section 5 |
| 5:00, evening, +24:00 | memory, restarts, health; checks 4, 6, 7 and 12 again on the next day | flat memory, no restart | section 5 |

## 4. Checks and what they should show

| # | Check | What of the base it touches | Expected |
|---|---|---|---|
| 1 | installed version | build | the new version |
| 2 | health page | start, background workers | no new orange or red line |
| 3 | cameras available after 5 minutes | HTTP, Digest login to old recorders, TLS | the same number |
| 4 | live view of three cameras | nothing (go2rtc is not in this image); a control | moving picture |
| 5 | a recording, three jumps | recorder protocol on 3.14 | the picture of the chosen time |
| 6 | event pictures of the last hour | ffmpeg 8.1 decoding H.264 / H.265 | a picture, normal colours, no green band |
| 7 | a one-minute export for every kind of recorder, one of them H.265 | ffmpeg 8.1 copy and AAC, the colour filter | the file plays from start to end |
| 8 | a floor plan from a PDF, into a draft, then cancelled | poppler 25.12 | whole and sharp |
| 9 | the PDF of a bill that exists | WeasyPrint on pango 1.57 / HarfBuzz 13 | the same amounts, Hebrew in order. No bill in the lab: skipped, covered on the test server |
| 10 | a project backup | SQLite 3.54 | listed, not marked as damaged |
| 11 | phone application | sessions, websockets (pure Python on 3.14) | signed in as before, live updates arrive |
| 12 | one door, by the person at the place | | opens, and the action is in the log |
| 13 | a call from one station | websockets | sound both ways |

## 5. The way back

Go back without discussion: no answer 30 minutes after the update; a door that opened before does not; no live view or no recordings; the add-on restarts by itself; memory above the limit or
rising at every reading. A missing event picture or a PDF that looks different is reported, not a reason to go back.

1. Restore the add-on's own backup of 0:15. It holds the built image, so nothing is built. What was written since is lost; recordings are on the recorder and are not touched.
2. Without losing data: a patch release on the old base. The database is the same in both (no migration); the comparison on the test server has to show it first. At least half a day of ours.

State: the data part is walked by `base_image_site.py` (NOT_RUN). **The restore of a Home Assistant backup was never tried by us and cannot be tried on the test server, which has no Supervisor**;
that is why it comes before the update.

## 6. What this day does not prove

- **aarch64.** Known: all 49 packages have a ready wheel and the Alpine packages have the same versions. Not known: the build on such a machine, the start, video, PDF, memory and the way back.
  Of the installations one is recorded as x86-64; the others are not recorded. An aarch64 site does not take this version until one such machine was tried.
- A kind of recorder the lab does not have; it is checked at the first site that has one.
- More than a day of running.
