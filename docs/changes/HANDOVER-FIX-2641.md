# HANDOVER-FIX-2641 - the site handover report: unreadable Hebrew camera cards, private names, false readiness findings

Branch `pilot/HANDOVER-FIX-2641`, cut from `v2.64.0`. Source: the read-only check of the released 2.64.0 in a real add-on (findings D1, D3,
D4, D5, D6, D9, D10). Everything below was reproduced with synthetic data (invented names, documentation hardware addresses); no
site, no device and no network address was used.

## 1. Findings, root causes, fixes

| # | What was wrong | Root cause (confirmed) | Fix |
|---|---|---|---|
| D1 | Hebrew PDF: the picture covers the values of every camera card | WeasyPrint 70.0 (the add-on's version) has no right-to-left support in its GRID layout: `layout/grid.py` never reads `direction`. The columns stay left-to-right while the text in them is aligned right. The facts were a `<dl>` grid, so label and value were swapped, and inside the flex card the grid is also placed past its own box - under the picture. A plain grid in a right-to-left block shows the swap alone; the same grid in a flex item shows swap and overlap; a TABLE in the same place is right | the facts are a table, and so is the card: the engine's table layout mirrors its columns |
| D10 | a card splits across two pages: in the checked PDF the last line alone ("picture from ... ago") stood on the next page | `.cam` had `break-inside: avoid`, but it was a flex container, and the engine's `layout/flex.py` never reads `break_inside` (its block and table layouts do). It shows only when the card misses the page by that last line | the card is a block with a table inside |
| D9 | "page X of Y" breaks over two lines, also in the viewing report | the page's bottom margin has two boxes. The long digest line in the side box takes the width, and the centre box is squeezed to its longest word | `white-space: nowrap` on the centre box, in both documents |
| D3 | hardware addresses inside device names, and people's own devices, in the customer's copy | the open issues print stored notifications as they are; the report had no rule about names at all | section 2 |
| D4 | "time zone is not valid" on a site that runs on Asia/Jerusalem | the check read the stored row only; a site that never saved the setting has no row, and runs on the default | the check reads the zone the installation runs on (`timeutil.site_zone_name`). A stored name that is no zone is still a finding |
| D4 | "2 of 4 connections are OK" | the readiness report asks no device; the health report answered `warn` for "not checked", and readiness scored it as half a failure | a device that was not asked now answers `unknown`. Readiness names such a connection ("2 were not checked now") and counts it neither way. One that is not set up, or known to be down, still lowers the score. What Arx already knows without asking comes from RECORDER-DOWN-2641 (section 4) |
| D5 | the English PDF shows open issues in Hebrew | `note_in` needs the decoded row (`params`); the report handed it the raw database row, so its guard refused every row | the report uses the decoder of the notification centre. A row an older version wrote in other words keeps its stored text, under an English title |
| D6 | open issues cut at 40 with no notice; one full disk is 16 lines | `LIMIT 40` in the query and no grouping | the same fault, for the same reason, on cameras of one recorder (or on devices) is one issue with its count, one sentence ("6.8-8 days kept of the 14 required") and its names; cameras that say different things keep their own words. Most severe first, then the oldest, then the widest (faults of one second followed a random id). At most 40 issues and 24 names an issue are printed, and what is left out is counted in words. The screen's number is the number of all issues |

Also fixed on the way:

- D8: the video module was orange in "module health" only because nobody had asked the devices.
- The Hebrew viewing report printed its page number as "3 / 1"; it reads "1 / 3" in both languages.
- The fallback engine (fpdf2, used only where WeasyPrint cannot run) drew a number on the wrong side of a Hebrew recorder name, and a very
  long camera name ran off the page.

This note replaces one sentence of `SITE-HANDOVER-2640.md`: "MAC addresses: Arx stores none, so none can be printed". Arx has no such
field, but a device's free-text name can hold one, and it was printed.

## 2. The privacy rules (both copies)

**Hardware addresses.** Arx stores none, but a device's name may hold one. Before the report model is signed and printed, every text in it
is masked (`site_handover_issues.mask_names`): an address in any common spelling becomes "…" and the rest of the name stays. The rule is
"everything but a short list" (ids, the serial number and the network address, which have switches of their own), so a text added to
the report later is masked too. A 12-digit decimal number is masked in a device's name and kept in a text somebody typed (an invoice
number). Where devices would read the same after masking, the place beside the name tells them apart.

**Whose device it is.** A faulty device is printed by name only when it is the site's equipment:

1. a device of a person's own kind is never in the report, wherever it stands: everything that a phone app, a watch or health service, a
   location service or a vehicle integration brings in, and every "person" and "device tracker". This is a list of KINDS
   (`PERSONAL_KINDS`, `PERSONAL_DOMAINS`), never of names;
2. any other device is named when Arx knows where it stands: it has a room, or it is on a plan;
3. a device that is neither is counted in one line without its name. Nobody tied it to the site, so the report cannot tell whose it is.

The section says in one grey line that personal devices are not part of the report.

## 3. Files

- `services/site_handover.py` (the card, the issues table, the footer), `services/site_handover_issues.py` (new: the open issues, masking
  and the personal rule), `services/site_handover_engine.py` (fallback engine), `services/viewing_report_doc.py` (footer),
  `services/readiness.py`, `services/readiness_text.py`, `services/health_report.py` (the un-probed lines of `_device_states` only).
- `tests/test_handover_fix_2641.py` (new), `tests/fixtures/health_report_char_2450.json` (re-recorded, section 4).

## 4. Together with RECORDER-DOWN-2641

That row (`3fa679a37`) lets `health_report._device_checks` answer with the last known state when a report asks no device. This row keeps
only what it left open: a device nobody asked and nobody knows is `unknown`, and a missing connection is said to be missing. Alone, this
branch therefore says "not checked" where the merged code says "connected" or "does not answer".

Trial merge of `3fa679a37` into `940d2c1d7` in a throwaway worktree on the runner (not pushed, removed): `health_report.py` merges by
itself; the ONE conflict is `tests/fixtures/health_report_char_2450.json`, which both rows re-recorded. After the merge take either side
and record it once, from `smplwise_vms/backend`:

    SW_RECORD_CHAR=1 python -m pytest tests/test_health_report_char_2450.py

The recorded file must then differ from RECORDER-DOWN-2641's only here: in `default_no_probe` the recorder and the video service say "not
set up" and carry `configured` beside `unchecked`; in `ha_only_not_probed` the video service is `unknown`, not `warn`.

On the merged code the readiness check was read in the three states: nothing known - "2 of 2 connections are OK. 2 were not checked now."
and full score; the pollers know both answer - "4 of 4 connections are OK."; both down - "2 of 4 connections are OK." and half the score.

## 5. Checks that ran (the runner, WeasyPrint 70.0, unless said otherwise)

- `tests/test_handover_fix_2641.py` on the code of v2.64.0: 24 of its 46 tests fail, at least one for each item: the Hebrew card in both
  copies (92 words lie on a picture), a card split across pages in both languages, the page number in both documents and both languages,
  a printed hardware address and a person's device in both copies, the time zone, the connections, the Hebrew text in the English copy,
  the missing grouping and the missing "not shown" count. (The new module was copied beside the old code so that the file can be imported.
  The English card test passes there, as the finding said: the English layout was right.)
- The first version of the split-card test was wrong and is worth knowing about: it failed on the old code because the document passed the
  report's page limit, not because a card split. The present one fails with the picture, the name and the model on one page and the last
  line alone on the next, as in the checked PDF.
- This branch: 618 passed, 1 skipped at `940d2c1d7` (this row's file and 30 or so touched and neighbouring files: site handover, viewing
  report, readiness, health report and its recorded cases, module health, recorder health, fleet report, i18n, wire and SQL ratchets).
  Afterwards only the new test file and this note changed: `test_handover_fix_2641.py`, `test_site_handover_2640.py` and
  `test_viewing_report_2640.py` again, 110 passed, 1 skipped. The skip is the opt-in volume test of the viewing report (`SW_PERF=1`).
- Trial merge with RECORDER-DOWN-2641: 439 passed, 1 skipped, with `test_recorder_down_2641.py` and the health report files.
- `ruff check smplwise tests/test_handover_fix_2641.py`: clean.
- PDFs made from synthetic data (two recorders, 24 cameras) inside the add-on image itself (its Python, libraries and fonts, no network)
  and looked at as images: every page of the handover report in Hebrew and English, installer's and customer's copy (8 pages each), and
  every page of the viewing report in both languages. The last page of each copy was looked at again after the last code change.
- The fallback engine in the same image, looked at in part: all pages of the Hebrew installer's copy, single pages of the other three, and
  the first page of the viewing report in both languages.

## 6. NOT_RUN

- The whole backend suite, the release gate, and any frontend test (no frontend file changed).
- A report from a real site or a real add-on with this code. The finding's own PDFs were only read.
- The readiness and handover screens were not opened in a browser; their numbers come from the same functions the tests read.

## 7. Left as it is

- The fallback engine prints "Lfit" for "Lift" inside a Hebrew line (a joined letter pair is turned around). It was so before.
- "(1 gaps)" in the recording proof sentence belongs to the recording proof texts.

## 8. Questions for the owner (the first option is built)

1. A faulty device with no room and no place on a plan: (a) counted without its name; (b) named in the installer's copy only.
2. A hardware address in a name: (a) replaced whole by "…"; (b) its last four characters stay, to tell two devices apart.
3. The grey line "personal devices are not part of this report": (a) printed; (b) left out.
