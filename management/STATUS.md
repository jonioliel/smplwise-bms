# Project status — generated view

Generated: 2026-12-31T22:50:30.982417+00:00

Tasks: 1564 | Requirements: 1680 | Tests: 1697 | Screens: 32

No VMS implementation or hardware test is implied by this planning registry.

Dependency rule (BOARD-RULE-2404): REVIEW needs every dependency in REVIEW or DONE; READY, IN_PROGRESS, VALIDATION and DONE need every dependency DONE. OBSOLETE cards are BLOCKED with a blocker starting "Excluded - OBSOLETE" and an EXCLUDED evidence line (the registry has no OBSOLETE status); a dependency on an OBSOLETE card counts as satisfied under every rule (BOARD-DECISIONS-2407, owner decision 2026-11-07).

## Status counts
- BACKLOG: 46
- BLOCKED: 27
- DONE: 571
- IN_PROGRESS: 3
- REVIEW: 917

## Release scope counts
- BETA: 20
- G0: 8
- PILOT: 36
- V1: 902
- V2: 595
- V3: 3

## Blockers
- T003: Excluded - OBSOLETE by owner decision 2026-11-05 (round 22, Q2 = א on the BOARD-HYGIENE-2403 candidates; relayed by the coordinator, no written answers file): superseded by the owner's exclusion of 2026-09-22 (docs/architecture/DECISIONS.md. Not to be worked; the card is kept.
- T004: Excluded - OBSOLETE by owner decision 2026-11-05 (round 22, Q2 = א on the BOARD-HYGIENE-2403 candidates; relayed by the coordinator, no written answers file): superseded by the owner's exclusion of 2026-09-22 (docs/architecture/DECISIONS.md. Not to be worked; the card is kept.
- T060: Excluded - OBSOLETE by owner decision 2026-11-18 (answers of 18.11, option a, relayed by the lead; no written answers file): the AI plan normaliser is superseded by the local detector (T086) and the human accept screen; no external AI normaliser (ADR-007 needs a status update). Not to be worked; the card is kept.
- T061: Excluded - OBSOLETE by owner decision 2026-11-18 (answers of 18.11, option a, relayed by the lead; no written answers file): AI plan compare is superseded by the local detector (T086) with its human accept screen; no external AI normaliser. Not to be worked; the card is kept.
- T072: Excluded - OBSOLETE by owner decision 2026-11-18 (answers of 18.11, option a, relayed by the lead; no written answers file): V1 is declared closed; superseded by the tagged release train with the full release gate. Not to be worked; the card is kept.
- T073: Excluded - OBSOLETE by owner decision 2026-11-18 (answers of 18.11, option a, relayed by the lead; no written answers file): the Codex-era task runner (scripts/task_runner.py) is not needed; the Ubuntu runner (run_remote.sh) plays this role. Not to be worked; the card is kept.
- T096: Real FCM / APNs delivery needs the owner's Firebase project and Apple account (docs/operations/ARX_PUSH_RELAY_DEPLOY_HE.md); the relay Worker is not deployed. The CR-012 wake design is treated as superseded by the CR-027 relay (the CR-012 document itself still says "Proposed"); the go-live work is PUSH-GOLIVE-KIT-2380.
- WXD5B: Excluded - OBSOLETE by owner decision 2026-11-05 (round 22, Q2 = א on the BOARD-HYGIENE-2403 candidates; relayed by the coordinator, no written answers file): superseded by door actions go over the WisKey direct join (docs/changes/DOORLIVE-2310.md, owner decisions 2026-10-30), not a bridge door_open / door_open_status service. Not to be worked; the card is kept.
- WXG0: Excluded - OBSOLETE by owner decision 2026-11-07, relayed by the lead; no written answers file: superseded: the WX3 gate tool checks a WisKey SOURCE folder under the 2026-10-05 rule "WisKey packages nothing"; since WISKEY-MANAGED-INSTALL-2382 Arx installs a WisKey-built bundle checked byte-exact against its MANAGED_MANIFEST.json behind the Core provenance gate, which takes the tool's place (answer to question 1 of docs/changes/V1-REMAINING-2406.md). Not to be worked; the card is kept.
- WXG1: Excluded - OBSOLETE by owner decision 2026-11-07, relayed by the lead; no written answers file: superseded: the WX3 gate tool checks a WisKey SOURCE folder under the 2026-10-05 rule "WisKey packages nothing"; since WISKEY-MANAGED-INSTALL-2382 Arx installs a WisKey-built bundle checked byte-exact against its MANAGED_MANIFEST.json behind the Core provenance gate, which takes the tool's place (answer to question 1 of docs/changes/V1-REMAINING-2406.md). Not to be worked; the card is kept.
- WXH6: Still open: the bridge side of the key-status hand-over (a bridge release) and WisKey's high-water mechanism. The Arx side is released in v2.40.5 (b5aa0548c).
- WXH7: Waits for WXH6 (bridge side and WisKey high-water mechanism); the gate rows for WXH3 / WXH4 / WXH5 / the Arx part of WXH6 exist (v2.40.5 and the 2.40.7 train).
- WXIMP: Excluded - OBSOLETE by owner decision 2026-11-05 (round 22, Q2 = א on the BOARD-HYGIENE-2403 candidates; relayed by the coordinator, no written answers file): superseded by private/planning/OWNER_DECISIONS_2026-10-20_NIGHT.md round 1 item 7 (package install from Arx frozen) and round 4 item 6. Not to be worked; the card is kept.
- REAL-TV-SESSION-2380: Waits for the owner (question Q2: a lab TV in a joint session this week, an Android TV box only, or fix blind); TV-FIT-2380 shipped in 2.38.0 (merge 571891e9d).
- CAST-FIRST-TEST-2380: A device action needs the owner's explicit approval (question Q9: approve one camera to one lab TV in a joint session, or later).
- WISKEY-SVC-GRANT-2400: Waits for WisKey: a writer for native_service_grants_v1 on a manual install (plan section 5, Q-WK-4).
- WISKEY-ACTIVATION-RUNBOOK-0411: Excluded - OBSOLETE by owner decision 2026-11-22 (Q83 = defer as obsolete; owner answers of 22.11 night (private/planning/answers_2026-11-22_night.txt; questions in questions_all_open_2026-11-22.html)): the 04.11 joint-session runbook was never run or merged and a general activation runbook now exists. Not to be worked; the card is kept.
- WISKEY-LISTEN-2410: Waits for WisKey: the standalone listen downlink contract (plan section 5, Q-WK-5).
- WISKEY-EMERGENCY-LOCK-2410: Waits for WisKey: emergency secure support (today emergency_secure_unsupported_v1; plan section 5, Q-WK-7).
- WISKEY-RING-STATION-2410: Waits for WisKey and a device investigation: can the station be rung from the operator side (plan section 5, Q-WK-6).
- WISKEY-ADDENDUM-GAPS-0411: Owner: forward the addendum to the WisKey team; then waiting for WisKey's answers.
- OWNER-LAB-ACTIONS-0411: Owner actions on the lab installation and devices (Arx has no write permission for them).
- LAB-CHECKS-2412: Owner action on the lab installation (manual checks; Arx agents have no lab or device access for this). Not a code blocker.
- PRIVATE-REPO-2412: Owner decision pending: the private repository plan questions (hosting, what stays public, history handling) are open with the owner.
- LAB-V0-ROLE-2490: Owner action on the lab installation: assign the lab system-admin role to the lab test account (Arx agents do not change HA users or roles).
- LAB-V4-FRIGATE-2490: Owner 22.11 (Q39, Q40): not now. Part b also needs a motorised camera and a special lab build with PTZ on.
- NATIVE-SELECT-B-2480: Excluded - OBSOLETE by owner decision 2026-11-22 (Q9 = drop the branch; owner answers of 22.11 night (private/planning/answers_2026-11-22_night.txt; questions in questions_all_open_2026-11-22.html)): the 241 selects moved only in a mode that strips the shared field's design, so nothing changes on screen and only the debt counter fell. Not to be worked; the card is kept.

## Backlog
| ID | Phase | Status | Task | Depends on |
|---|---|---|---|---|
| [T001](tasks/T001.md) | G0 | DONE | איסוף ומיפוי המקור הישן | — |
| [T002](tasks/T002.md) | G0 | DONE | מעבדת פיתוח והרשאות ייעודיות | — |
| [T003](tasks/T003.md) | G0 | BLOCKED | לכידת Golden traces מהמערכת הישנה | T001, T002 |
| [T004](tasks/T004.md) | G0 | BLOCKED | בדיקות Characterization והשוואת התנהגות | T003 |
| [T005](tasks/T005.md) | G0 | DONE | ביקורת סודות, רישיונות ותלויות | T001 |
| [T006](tasks/T006.md) | G0 | DONE | הוכחת Playback ו־Seek מוקדמת | — |
| [T007](tasks/T007.md) | G0 | DONE | נעילת Design tokens ורכיבי בסיס | — |
| [T008](tasks/T008.md) | G0 | DONE | ארכיטקטורה, ADR וחוזים נעולים | T001, T005, T006 |
| [T009](tasks/T009.md) | PILOT | REVIEW | שלד מאגר, HA Add-on/App ו־CI | T002, T008 |
| [T010](tasks/T010.md) | PILOT | DONE | מדיניות מודלים וגבולות הרצות | T008 |
| [T011](tasks/T011.md) | PILOT | REVIEW | אימות זהות HA והרשאות VMS בצד שרת | T009, T076, T077 |
| [T012](tasks/T012.md) | PILOT | REVIEW | גילוי NVR ו־Capability registry | T003, T009, T011 |
| [T013](tasks/T013.md) | PILOT | REVIEW | מיפוי ערוצים, Tracks ושמות | T012 |
| [T014](tasks/T014.md) | PILOT | REVIEW | TimeAdapter ו־DST | T003, T008 |
| [T015](tasks/T015.md) | PILOT | REVIEW | Adapter ל־go2rtc חיצוני | T006, T009, T011 |
| [T016](tasks/T016.md) | PILOT | REVIEW | Sessions, leases וניקוי מדיה | T015 |
| [T017](tasks/T017.md) | PILOT | REVIEW | נגן Live מאובטח ו־fallback | T007, T013, T015, T016 |
| [T018](tasks/T018.md) | PILOT | REVIEW | קיר מצלמות ותצוגות שמורות | T017 |
| [T019](tasks/T019.md) | PILOT | REVIEW | מודל אתר, מבנה, קומה ותוכנית | T008, T009, T011 |
| [T020](tasks/T020.md) | PILOT | REVIEW | ייבוא PDF ותמונות אדריכליות | T019 |
| [T021](tasks/T021.md) | PILOT | REVIEW | עורך מיקום, קנה מידה ו־FOV | T007, T019, T020 |
| [T022](tasks/T022.md) | PILOT | REVIEW | מצלמה על המפה עם Preview | T017, T021 |
| [T023](tasks/T023.md) | PILOT | REVIEW | ייבוא קטלוג ישויות HA | T009, T011, T019 |
| [T024](tasks/T024.md) | PILOT | REVIEW | סנכרון Snapshot ו־HA WebSocket | T023 |
| [T025](tasks/T025.md) | PILOT | REVIEW | ישויות על המפה ופקודות בטוחות | T021, T023, T024, T079 |
| [T026](tasks/T026.md) | PILOT | REVIEW | Import / export וגיבוי פרויקט | T019, T023 |
| [T027](tasks/T027.md) | PILOT | REVIEW | חיפוש הקלטות מלא ומדורג | T013, T014 |
| [T028](tasks/T028.md) | PILOT | REVIEW | Playback session ו־Seek אמיתי | T006, T014, T016, T027 |
| [T029](tasks/T029.md) | PILOT | REVIEW | Timeline ו־Playback UI | T007, T027, T028 |
| [T030](tasks/T030.md) | PILOT | REVIEW | מפה היסטורית בסיסית ללא מצבי שווא | T022, T024, T029 |
| [T031](tasks/T031.md) | PILOT | REVIEW | קליטת אירועים ונרמול | T012, T014 |
| [T032](tasks/T032.md) | PILOT | REVIEW | Inbox אירועים, פילטרים ו־Ack | T029, T031 |
| [T033](tasks/T033.md) | PILOT | REVIEW | מסך Health ודיאגנוסטיקה | T012, T015, T024, T027 |
| [T034](tasks/T034.md) | PILOT | REVIEW | רספונסיביות ו־RTL למסלול הראשי | T018, T022, T025, T029, T032 |
| [T035](tasks/T035.md) | PILOT | REVIEW | בדיקות Pilot, ניתוקים ובטיחות | T004, T011, T026, T028, T030, T032, T033, T034, T083 |
| [T036](tasks/T036.md) | PILOT | REVIEW | שחרור Pilot עם Rollback | T035 |
| [T037](tasks/T037.md) | BETA | REVIEW | שכבות, קבוצות וחיפוש במפה | T022, T025 |
| [T038](tasks/T038.md) | BETA | REVIEW | גרסאות מפה, נעילה והחלפת תוכנית | T021, T026 |
| [T039](tasks/T039.md) | BETA | REVIEW | חדרים, אזורים וגרף מעבר בין קומות | T019, T021 |
| [T040](tasks/T040.md) | BETA | REVIEW | מתאמי ישויות נוספים ובקרת סיכון | T011, T025 |
| [T041](tasks/T041.md) | BETA | REVIEW | היסטוריית HA על מפה ו־Provenance | T024, T030, T038 |
| [T042](tasks/T042.md) | BETA | REVIEW | סנכרון 2–4 מצלמות עם מדידת סטייה | T028, T029 |
| [T043](tasks/T043.md) | BETA | REVIEW | בחירה רב־מצלמתית מתוך מפה | T037, T039, T042 |
| [T044](tasks/T044.md) | BETA | REVIEW | Thumbnails היסטוריים ו־Hover preview | T027, T028 |
| [T045](tasks/T045.md) | BETA | REVIEW | PTZ, Presets ושמע דו־כיווני | T012, T017 |
| [T046](tasks/T046.md) | BETA | REVIEW | הקלטה ידנית, Snapshots ו־OSD opt-in | T012, T013, T017 |
| [T047](tasks/T047.md) | BETA | REVIEW | Review grouping ו־Spotlights | T031, T032, T039 |
| [T048](tasks/T048.md) | BETA | REVIEW | ייצוא קטעים כ־Jobs עמידים | T027, T028, T011 |
| [T049](tasks/T049.md) | BETA | REVIEW | Cases, הערות וסימניות | T032, T048 |
| [T050](tasks/T050.md) | V1 | REVIEW | חבילת ראיות, Manifest ו־Checksum | T049 |
| [T051](tasks/T051.md) | BETA | REVIEW | NVR Storage ותוכנית הקלטה | T012, T013, T033 |
| [T052](tasks/T052.md) | BETA | REVIEW | Rules/Alarm builder עם Dry run | T024, T031, T047 |
| [T053](tasks/T053.md) | BETA | REVIEW | קורלציה דלת–מצלמה–חיישן | T039, T040, T041, T052 |
| [T054](tasks/T054.md) | V1 | REVIEW | אינטרקום ובקרת כניסה מקושרים | T040, T045, T053 |
| [T055](tasks/T055.md) | V1 | REVIEW | RBAC מרחבי מלא ואודיט | T011, T038, T040, T049, T077, T078, T080 |
| [T056](tasks/T056.md) | BETA | REVIEW | Lovelace wrappers והרחבת אינטגרציית HA | T009, T017, T023, T032 |
| [T057](tasks/T057.md) | BETA | REVIEW | Kiosk ותצוגת קיר | T018, T034, T047 |
| [T058](tasks/T058.md) | V3 | REVIEW | Multi-NVR ואתרים מרובים | T013, T019, T055 |
| [T059](tasks/T059.md) | BETA | REVIEW | Schema קנוני לתוכנית אדריכלית | T020, T021, T038 |
| [T060](tasks/T060.md) | V1 | BLOCKED | AI Plan Normalizer עם Prompt גרסאי | T059 |
| [T061](tasks/T061.md) | V1 | BLOCKED | Compare ואישור אנושי לתוכנית AI | T060 |
| [T062](tasks/T062.md) | BETA | REVIEW | חיפוש metadata מרחבי | T031, T039, T047 |
| [T063](tasks/T063.md) | V2 | REVIEW | חיפוש סמנטי ו־AI provider אופציונלי | T055, T062 |
| [T064](tasks/T064.md) | V2 | REVIEW | שחזור מסלול מוצע לחקירה | T043, T049, T063 |
| [T065](tasks/T065.md) | V2 | REVIEW | DWG/DXF וייבוא מתקדם | T020, T059, T086 |
| [T066](tasks/T066.md) | V1 | REVIEW | מהירויות Playback ו־Frame stepping | T042, T044 |
| [T067](tasks/T067.md) | V2 | REVIEW | חתימת ראיות וניהול מפתחות | T050, T055 |
| [T068](tasks/T068.md) | V1 | BACKLOG | Load/Soak ותקציב משאבים | T042, T048, T051, T057, T058 |
| [T069](tasks/T069.md) | V1 | REVIEW | בדיקות אבטחה של קבצים ורשת | T011, T020, T048, T055, T060 |
| [T070](tasks/T070.md) | V1 | BACKLOG | מיגרציה הדרגתית והקבלה מול הישן | T036, T055, T068 |
| [T071](tasks/T071.md) | V1 | BACKLOG | Onboarding, מדריך מפעיל ותמיכה | T036, T038, T048, T056, T055 |
| [T072](tasks/T072.md) | V1 | BLOCKED | קבלה ושחרור V1 | T050, T054, T055, T058, T061, T066, T068, T069, T070, T071, T074, T075, T082 |
| [T073](tasks/T073.md) | V2 | BLOCKED | Runner מקומי אופציונלי למשימות Codex | T010, T009 |
| [T074](tasks/T074.md) | V1 | REVIEW | שיפור מוצר ו־Visual regression מתמשך | T034, T043, T049 |
| [T075](tasks/T075.md) | V1 | REVIEW | אזורי זיהוי ומסכות פרטיות במצלמה | T012, T045, T055 |
| [T076](tasks/T076.md) | PILOT | REVIEW | גשר זהות HA וייבוא קטלוג משתמשים | T009 |
| [T077](tasks/T077.md) | PILOT | REVIEW | מנוע תפקידים, קבוצות ו־Scopes בסיסי | T076 |
| [T078](tasks/T078.md) | PILOT | REVIEW | ממשק משתמשי HA ושיוך קבוצות ותפקידים | T007, T011, T077 |
| [T079](tasks/T079.md) | PILOT | REVIEW | בדיקת הרשאות HA על פעולות בשם משתמש | T011, T024 |
| [T080](tasks/T080.md) | PILOT | REVIEW | מחיקת משתמש, הורדת הרשאה וביטול Sessions | T011, T016, T024 |
| [T081](tasks/T081.md) | PILOT | REVIEW | Ingress ו־Add-on נגישים למשתמש HA רגיל | T009, T011, T078 |
| [T082](tasks/T082.md) | V1 | REVIEW | תפקידים מותאמים והאצלת ניהול מקומית | T055, T078 |
| [T083](tasks/T083.md) | PILOT | REVIEW | בדיקות קבלה לזהות HA והרשאות מרחביות | T019, T025, T028, T078, T080, T081 |
| [T084](tasks/T084.md) | V2 | REVIEW | סטודיו התוכנית 1 — מסמך גאומטריה, כיול, קירות ופתחים בכל המפות | T020, T021, T038 |
| [T085](tasks/T085.md) | V2 | REVIEW | סטודיו התוכנית 2 — ספריית עצמים, מפלסים ותאורה | T084 |
| [T086](tasks/T086.md) | V2 | REVIEW | סטודיו התוכנית 3 — זיהוי אוטומטי של קירות, דלתות וחלונות | T084 |
| [T087](tasks/T087.md) | V2 | REVIEW | סטודיו התוכנית 4 — תלת־ממד בתוך המפה | T084, T085 |
| [T088](tasks/T088.md) | V2 | REVIEW | סטודיו התוכנית 5 — ייצוא, DXF וחבילות תוכנית | T084, T085 |
| [T089](tasks/T089.md) | V2 | REVIEW | סטודיו התוכנית 6 — תלת־ממד ריאליסטי וסיור בגובה עין | T087 |
| [T090](tasks/T090.md) | V2 | REVIEW | סטודיו התוכנית 8 — BIM / IFC | T085, T088 |
| [T091](tasks/T091.md) | V1 | REVIEW | תיעוד בעברית ומדריך למשתמש מלא עם צילומי מסך אמיתיים | T025, T054, T087 |
| [T092](tasks/T092.md) | V1 | REVIEW | Arx remote access (CR-008) — /arx, התחברות HA במסך שלנו, PWA ואפליקציה | T011 |
| [T093](tasks/T093.md) | V1 | REVIEW | אבטחה: לייב | חקירה | אזעקה — אזעקה מתשתית המערכת (CR-010) | — |
| [T094](tasks/T094.md) | V1 | DONE | מעטפת האפליקציה: המשתמש בסוף סרגל הניווט, בלי סרגל עליון בטלפון, סדר לשוניות אישי (CR-013) | — |
| [T095](tasks/T095.md) | V3 | REVIEW | גורם אימות שני ל-Arx (CR-011) — מדיניות כניסה, step-up לפעולות רגישות, passkeys | T092 |
| [T096](tasks/T096.md) | V1 | BLOCKED | התראות באפליקציית Android (CR-012) — השכמת FCM דרך ממסר, חלופת UnifiedPush | T092 |
| [T097](tasks/T097.md) | V1 | REVIEW | חלל משותף לשתי קומות (CR-009) — אולם בגובה כפול, שלם בכל קומה | T085 |
| [T098](tasks/T098.md) | V1 | DONE | מולטימדיה - מסכים ושלט (CR-015): מסך המסכים, השלט, כרטיסי מדיה באזורים ובמסך הראשי | — |
| [T099](tasks/T099.md) | V1 | DONE | מולטימדיה שלב 2 - נגנים, רמקולים וקבוצות (CR-016): כרטיסים, חלונית נגן, קבוצות, מועדפים ותחנות | — |
| [T100](tasks/T100.md) | V1 | DONE | אוטומציות, סצנות וסקריפטים (CR-017): צפייה, הרצה, בונה בעברית, שמירה בטוחה דרך רכיב החיבור | — |
| [T101](tasks/T101.md) | V1 | DONE | התראות (CR-018): מרכז התראות אחד, מקורות מובנים, Push וטלפונים, העדפות אישיות, אישור והסלמה | — |
| [T102](tasks/T102.md) | V1 | DONE | תזמונים (CR-014): מסך תזמונים מעל רכיב התזמונים, הרשאות, ביטול ושחזור, אימות חי במעבדה | — |
| [T103](tasks/T103.md) | V1 | REVIEW | אפליקציית הטלפון - צד השרת (CR-027): רישום מכשירים, נוכחות וחיישנים, דחיפה דרך הממסר; כבוי כברירת מחדל | — |
| [T104](tasks/T104.md) | V1 | DONE | שידור וידאו למסכים (CR-028): מחקר, תוכנית בשלבים והכנה לקריאה בלבד - עמודת 'שידור' בהגדרות המולטימדיה | — |
| [T105](tasks/T105.md) | V1 | REVIEW | Provision-ISR: מקליטים ומצלמות (CR-025) - מתאם API v1 לקריאה, חיפוש, השמעה, ייצוא, אירועים | — |
| [T106](tasks/T106.md) | V1 | DONE | ניטור בריאות מקליטים (CR-026): שבעה מקורות התראה, הגדרות פר מקליט, עומק ל-Provision-ISR | — |
| [T107](tasks/T107.md) | V2 | DONE | מסך קיר לטאבלט קבוע (CR-030, WDM / WDX): משתמש קיר שמזוהה לפי טאבלט | — |
| [T108](tasks/T108.md) | V2 | DONE | גנרטורים (CR-031, GEN1): זיהוי לפי התקן, תרשים זרימת הספק, התראות וניתוב, היסטוריה | — |
| [T109](tasks/T109.md) | V1 | DONE | מתגים מוגנים (CR-019): ברירת מחדל 'כלול', הצעת סיווג, רשימת סקירה בהגדרות | — |
| [T110](tasks/T110.md) | V1 | DONE | הגדרות מצלמות ב-NVR (CR-020): טבלת מצלמות, כתיבה מוגנת (SVC / קידוד), שינוי לכמה מצלמות | — |
| [T111](tasks/T111.md) | V1 | REVIEW | עדכון והפעלה מחדש מתוך Arx (CR-021): בדיקת גרסה, עדכון באישור אחד, מסך מצב ששורד הפעלה מחדש | — |
| [T112](tasks/T112.md) | V1 | DONE | חיבור ה-NVR בתוך Arx (CR-022): סוג NVR, בדיקת חיבור לקריאה בלבד, שמירה מוצפנת, הפעלה מחדש | — |
| [T113](tasks/T113.md) | V1 | DONE | מוני חשמל וחיובי צריכה (CR-023): מונים, חשבונות, תעו״ז, קריאות ידניות וכיול, PDF | — |
| [T114](tasks/T114.md) | V1 | DONE | וריאנטים נוספים לסקין בועה (BV1): אריחי שעון ומזג אוויר, יומן, משגר מהיר, מחוונים אנכיים, מראה בלי משטח | — |
| [T115](tasks/T115.md) | V1 | DONE | בחירת מצלמות להשוואה כתפריט נפתח (CMP1 / CMP2): הקלטות › השוואה וניגון מסונכרן | — |
| [T116](tasks/T116.md) | V1 | REVIEW | מקליטי Frigate (CR-029, NN5): צפייה וניגון (F1) ושליטה מוגנת (F2), כבוי כברירת מחדל | — |
| [T117](tasks/T117.md) | V1 | REVIEW | הכרזות קוליות (MU2): השמעת שורה מוקלדת ברמקולים מותרים, מגבלות קצב, יומן | — |
| [T118](tasks/T118.md) | V1 | REVIEW | הצעת הורדה לאפליקציית Android במסך הכניסה מרחוק (כבויה כברירת מחדל) | — |
| [WXD0](tasks/WXD0.md) | V1 | DONE | WisKey CR-033: Trusted-bridge fakes and vector oracle | — |
| [WXD1](tasks/WXD1.md) | V1 | DONE | WisKey CR-033: WisKey door map (explicit, single relay, manual) | WXD0 |
| [WXD2](tasks/WXD2.md) | V1 | DONE | WisKey CR-033: Access control station scope and placement | — |
| [WXD3](tasks/WXD3.md) | V1 | DONE | WisKey CR-033: One door authority rule, door opener role, grant card | WXD1, WXD2 |
| [WXD4](tasks/WXD4.md) | V1 | DONE | WisKey CR-033: trusted_door transport (interim + signed), audit fields, "sent" | WXD0, WXD3 |
| [WXD5A](tasks/WXD5A.md) | V1 | DONE | WisKey CR-033: Bridge 0.8.1 execute block for WisKey doors (admin setting) | WXD4 |
| [WXD5B](tasks/WXD5B.md) | V1 | BLOCKED | WisKey CR-033: Bridge door_open / door_open_status | WXH1, WXD4 |
| [WXD6](tasks/WXD6.md) | V1 | DONE | WisKey CR-033: WisKey locks without lock.lock / lock-all | WXD1 |
| [WXD7](tasks/WXD7.md) | V1 | DONE | WisKey CR-033: Read-only door-path inventory and report | WXD1 |
| [WXD7R](tasks/WXD7R.md) | V1 | DONE | WisKey CR-033: Owner-approved inventory read on the installation | WXD7 |
| [WXD8](tasks/WXD8.md) | V1 | DONE | WisKey CR-033: Editor block setting (default blocked) | WXD7 |
| [WXD9](tasks/WXD9.md) | V1 | DONE | WisKey CR-033: Run guard for Arx-started runs (R-17) | WXD4, WXD7 |
| [WXD10A](tasks/WXD10A.md) | V1 | DONE | WisKey CR-033: Arx event door jobs (M1), disable-and-list | WXD9, WXD7R |
| [WXD10B](tasks/WXD10B.md) | V1 | DONE | WisKey CR-033: Hold-open program hand-over (M3) | WXD9, WXD7R |
| [WXD11](tasks/WXD11.md) | V1 | REVIEW | WisKey CR-033: Door-path gate T1..T26 on fakes | WXD0, WXD1, WXD2, WXD3, WXD4, WXD5A, WXD5B, WXD6, WXD7, WXD7R, WXD8, WXD9, WXD10A, WXD10B |
| [WXG0](tasks/WXG0.md) | V1 | BLOCKED | WisKey CR-034: Merge WX3 gate tool to main | — |
| [WXG1](tasks/WXG1.md) | V1 | BLOCKED | WisKey CR-034: Gate: impact block, exit 5, gate:allow | WXG0 |
| [WXH0](tasks/WXH0.md) | V1 | DONE | WisKey CR-034: Rotation fakes | — |
| [WXH1](tasks/WXH1.md) | V1 | DONE | WisKey CR-034: Bridge multi-key verifier and rotate service | WXH0 |
| [WXH2](tasks/WXH2.md) | V1 | DONE | WisKey CR-034: Arx key set and rotation state machine | WXH0 |
| [WXH3](tasks/WXH3.md) | V1 | DONE | WisKey CR-034: bridge.key.rotate, owner contacts, emergency notice | WXH2 |
| [WXH4](tasks/WXH4.md) | V1 | REVIEW | WisKey CR-034: Fresh-key re-pair with verification, emergency revocation | WXH2, WXH3 |
| [WXH5](tasks/WXH5.md) | V1 | REVIEW | WisKey CR-034: Maintenance screen and watchdog | WXH2, WXH4 |
| [WXH6](tasks/WXH6.md) | V1 | BLOCKED | WisKey CR-034: Anchor eligibility and capability status hand-over | WXH1, WXH4 |
| [WXH7](tasks/WXH7.md) | V1 | BLOCKED | WisKey CR-034: Rotation gate on fakes | WXH1, WXH2, WXH3, WXH4, WXH5, WXH6 |
| [ST7S0](tasks/ST7S0.md) | V2 | DONE | Plan Studio 6 S0: plan document 2.2 schema, material library, resolver, look settings | — |
| [ST7S4](tasks/ST7S4.md) | V2 | DONE | Plan Studio 6 S4: eye-level walk-through core | ST7S0 |
| [ST7S1](tasks/ST7S1.md) | V2 | DONE | Plan Studio 6 S1: material library and level-3 rendering | ST7S0 |
| [ST7S2](tasks/ST7S2.md) | V2 | DONE | Plan Studio 6 S2: sun, sky, time of day, lamps | ST7S1 |
| [ST7S5](tasks/ST7S5.md) | V2 | DONE | Plan Studio 6 S5: walk UX (touch, minimap, saved positions, kiosk) | ST7S4 |
| [ST7S3](tasks/ST7S3.md) | V2 | DONE | Plan Studio 6 S3: lighting bake, stills and storage | ST7S1, ST7S2 |
| [ST7S7](tasks/ST7S7.md) | V2 | DONE | Plan Studio 6 S7: performance gate, determinism and release | ST7S0, ST7S1, ST7S2, ST7S3, ST7S4, ST7S5 |
| [FIX1](tasks/FIX1.md) | V1 | DONE | Test fixes: glass wall specs and nightly default | — |
| [HA2610](tasks/HA2610.md) | V1 | DONE | Home Assistant 2026.10 compatibility: document, tests and implementation | — |
| [SEC243](tasks/SEC243.md) | V1 | DONE | Security fixes 2.4.3: curved wall caps (M1), hidden camera position, L2, L4-L6 | — |
| [WALLP](tasks/WALLP.md) | V1 | DONE | Glass wall / screen and curved wall drawing tool through points | — |
| [LAT1](tasks/LAT1.md) | V1 | DONE | Instant switch on / off (no wait time) | — |
| [CR21S4](tasks/CR21S4.md) | V1 | DONE | Self-update: downgrade protection and installer notes (CR-021 S4) | — |
| [DU1](tasks/DU1.md) | V1 | DONE | Design unification: one design language, token lint | — |
| [FRGPOL](tasks/FRGPOL.md) | V1 | DONE | Frigate review screen polish: review, zone editor, clip viewer | — |
| [ACTPOL](tasks/ACTPOL.md) | V1 | DONE | Activity window polish: cards and list, tones, filters | — |
| [DEVTYPE](tasks/DEVTYPE.md) | V1 | DONE | Manual device type from Settings (switch/outlet/light/boiler/tap) and 2FA note removal | — |
| [BRAND](tasks/BRAND.md) | V1 | DONE | Brand colours, glass screens light/dark scheme, self-update switch, climate-kind backup fix | — |
| [CRY](tasks/CRY.md) | V1 | DONE | Crystal skin with a day / night background | — |
| [HOMEPOL](tasks/HOMEPOL.md) | V1 | DONE | Home and area screens polish; floor and area pickers side by side | — |
| [SECPOL](tasks/SECPOL.md) | V1 | DONE | Security screens polish: alarm, cameras, events, notifications, recorders | — |
| [ALLON](tasks/ALLON.md) | V1 | DONE | Turn all on next to turn all off (lights and switches, floor / area menu) | — |
| [PLANMODE](tasks/PLANMODE.md) | V1 | DONE | 3D view mode: a manual choice sticks, default in Settings | — |
| [SEC244](tasks/SEC244.md) | V1 | DONE | Security lows of the 2.4.2 review: L1 restricted-reader hash, L3 hidden references | — |
| [NIGHTSP](tasks/NIGHTSP.md) | V1 | DONE | Nightly speed-up: the nightly runs the release gate engine (60-65 min) | — |
| [SETPOL](tasks/SETPOL.md) | V1 | DONE | Settings polish: navigation column with search, shared style, switch colour as accent | — |
| [MEDPOL](tasks/MEDPOL.md) | V1 | DONE | Multimedia, notification centre and electricity charts polish (incl. meter column bug) | — |
| [KIOPOL](tasks/KIOPOL.md) | V1 | DONE | Wall, kiosk and PWA polish: distance legibility, burn-in, touch | — |
| [FLAKY](tasks/FLAKY.md) | V1 | DONE | Stabilise flaky backend and frontend tests (15 of 16) | — |
| [FLOORSTRIP](tasks/FLOORSTRIP.md) | V1 | REVIEW | One floor switcher in the 3D view (duplicate floor strip fix) | — |
| [BILLSTART](tasks/BILLSTART.md) | V1 | DONE | Electricity bill start-reading bug | — |
| [ST7L](tasks/ST7L.md) | V2 | DONE | Plan Studio 6 look development: two rounds, LOOK_SPEC and CC0 assets | — |
| [ST7INT](tasks/ST7INT.md) | V2 | DONE | Plan Studio 6: integration on 2.4.6, migrations 0074-0075, gate and release | ST7S0, ST7S4, ST7S1, ST7S2, ST7S3 |
| [ST7SITE](tasks/ST7SITE.md) | V2 | DONE | Plan Studio 6: site location for the sun comes from the HA settings (latitude / longitude) | — |
| [ST7UI](tasks/ST7UI.md) | V2 | DONE | Plan Studio 6: editor UI (material per wall / room / item, north compass, saved walk positions) and plan.view settings screen | — |
| [ST7HIST](tasks/ST7HIST.md) | V2 | DONE | Plan Studio 6: level 3 also in the history map and the event page | — |
| [WXCR](tasks/WXCR.md) | V1 | DONE | WisKey: change requests CR-033 (door path) and CR-034 (key rotation) with the implementation plan | — |
| [WXIMP](tasks/WXIMP.md) | V1 | BLOCKED | WisKey importer on the Arx side (CR-035), stage 1: offline package intake, import manifest, staged install plan (fakes only) | — |
| [WXNS](tasks/WXNS.md) | V1 | DONE | WisKey native screens plan (CR-036): 49 screens and actions | — |
| [WXN01](tasks/WXN01.md) | V1 | DONE | WisKey native screens S0+S1: WisKey fake, pinned catalogue, last_access removal, background projection, channel guard | — |
| [WXN34](tasks/WXN34.md) | V1 | DONE | WisKey native screens S3+S4: new permissions, station and field filtering, adapter and read channel | WXN01, WXD2, WXD3 |
| [WXN5](tasks/WXN5.md) | V1 | DONE | WisKey native screens S5: design of the station, people, schedule and status screens | WXN01 |
| [WXN6](tasks/WXN6.md) | V1 | DONE | WisKey native screens S6-S10: stations and doors, people, events, schedules, status and groups | WXN34, WXN5 |
| [WXN11](tasks/WXN11.md) | V1 | DONE | WisKey native screens S11-S14: station-scoped writes, per-screen switch, gate, lab verification | WXN6 |
| [WXW](tasks/WXW.md) | V2 | DONE | WisKey new writes (including doors), allowed now by the owner decision | WXN11 |
| [WXAV](tasks/WXAV.md) | V2 | REVIEW | WisKey local live video and two-way audio (S18) | — |
| [WKS9](tasks/WKS9.md) | V1 | DONE | WisKey native screens S9: read-only door schedules screen (access.ui.schedules) | — |
| [WKS11](tasks/WKS11.md) | V1 | DONE | WisKey native screens S11: person and card writes on the station chain (archive, on/off, cards, photo, PIN, capture) | — |
| [WKS12](tasks/WKS12.md) | V1 | DONE | WisKey native screens S12: stage-1 gap analysis, parity report, action-log filters, S13 suite manifest | — |
| [WKS18](tasks/WKS18.md) | V1 | DONE | WisKey native screens S18: live video and push-to-talk in the station drawer (access.station_media) | — |
| [WKWA](tasks/WKWA.md) | V1 | DONE | WisKey native screens WA: WhatsApp messages from the people screen, single and bulk | — |
| [WXDINT](tasks/WXDINT.md) | V1 | DONE | WisKey CR-033: door path integrated on the 2.4.8 line (wave 1 + D6-D9 + review fixes + D5a/D5b/D10a/D11 on fakes) | — |
| [ST7DPR](tasks/ST7DPR.md) | V2 | DONE | Plan Studio 6: dpr_cap is the pixel ratio of the first realistic frame and moves at once (fix of the 2.4.7 known limit) | — |
| [GATE248](tasks/GATE248.md) | V1 | DONE | Release gate: baselines refreshed from the 2.4.8 gate and a tracked per-spec duration seed | — |
| [FIXMENU](tasks/FIXMENU.md) | V1 | DONE | Opaque menu surfaces: one --sw-menu-surface token for every floating menu in all five skins | — |
| [WXPERM](tasks/WXPERM.md) | V1 | DONE | access.doors.open: a door-only permission for any role; access.release kept as its legacy name | — |
| [WXMEDSET](tasks/WXMEDSET.md) | V1 | DONE | Settings row for live video and talk on the stations screen (access.station_media) | — |
| [WXSCH](tasks/WXSCH.md) | V1 | DONE | A schedules link from the station drawer to the native schedules screen | — |
| [WXUNBLK](tasks/WXUNBLK.md) | V1 | DONE | Door-opening blocks card: see what the door path blocks and release one script-backed entity by hand | — |
| [ST7LOOK](tasks/ST7LOOK.md) | V1 | DONE | Studio 6 look-dev round 3: normals, ground disc, level-3 plates, ceilings, lamp pools, chair model, phone pill cap | — |
| [ST8](tasks/ST8.md) | V1 | DONE | Plan Studio 8: IFC4 export and import in the plan editor (CR-037) | — |
| [TTSLOG](tasks/TTSLOG.md) | V1 | DONE | Station announcements: the audit rows hold the envelope only, never the spoken text | — |
| [FIXHUD](tasks/FIXHUD.md) | V1 | DONE | Opaque HUD panels over the plan, the editor, the history map, the event page and the 3D view (menu surface, strong hairline, Tesla HUD fill) | — |
| [FIXHUDLAYOUT](tasks/FIXHUDLAYOUT.md) | V1 | DONE | Floor map HUD layout contract (map/hud-layout.ts): corner controls, docked list and level bar never collide | — |
| [ST7ODD](tasks/ST7ODD.md) | V1 | DONE | Studio 6: the five 2.4.10 level-3 oddities (cones and GTAO cut with the walls, pill de-overlap, surfaced export control, test-house furniture) | — |
| [GATE2411](tasks/GATE2411.md) | V1 | DONE | Release gate: baselines and per-spec duration seed refreshed from the 2.4.10 gate | — |
| [TKS1](tasks/TKS1.md) | V1 | DONE | Service management: module skeleton, internal service requests, configurable name (D33) | — |
| [TKS2](tasks/TKS2.md) | V1 | DONE | Service management: departments, SLA rules and ticket templates | — |
| [TKS3](tasks/TKS3.md) | V1 | DONE | Service management: the device integration (device tab, long press, frozen device history) | — |
| [TKS4](tasks/TKS4.md) | V1 | DONE | Service management: contacts, handler links and the public handler page (port 18093, add-on option tickets_public) | — |
| [TKS5A](tasks/TKS5A.md) | V1 | DONE | Service management: WhatsApp account selection per use | — |
| [TKS5B](tasks/TKS5B.md) | V1 | DONE | Service management: the message channel (outbox, inbound replies, message templates) | — |
| [TKS6](tasks/TKS6.md) | V1 | DONE | Service management: stuck / escalation monitor, manager board and notifications | — |
| [TKS6B](tasks/TKS6B.md) | V1 | DONE | Service management: the board table view (sort, filters, CSV export, bulk actions, saved views) | — |
| [TKS7](tasks/TKS7.md) | V1 | DONE | Service management: verification codes (option B) and code settings | — |
| [TKS8](tasks/TKS8.md) | V1 | DONE | Service management: add-on docs, Hebrew guide chapter, public-surface review checklist | — |
| [TKS9](tasks/TKS9.md) | V1 | DONE | Service management: cost claims (vendor claim step, manager review, close gate) + costs settings, contact cost fields, cost notification sources (s9b) | — |
| [TKRENAME](tasks/TKRENAME.md) | V1 | DONE | Service management: owner rename 2026-10-14 (module name, item noun, article tokens) and the rename lint | — |
| [TKHARDEN](tasks/TKHARDEN.md) | V1 | DONE | Service management hardening in 2.5.0: security review fixes, strict image decode, WhatsApp test send without the env switch, demo area off | — |
| [TKHANDL](tasks/TKHANDL.md) | V1 | DONE | Service management handlers page (2.5.1): the 'Handlers and vendors' page, employee contact kind, assign-dialog readiness, department create without an identifier and restore, Permissions tab fix | — |
| [TKDEL](tasks/TKDEL.md) | V1 | DONE | Service management 2.5.2: full deletion of a ticket by a manager (tickets.delete, single + bulk) and self-add of tickets.all_departments holders as department members / managers | — |
| [TKFIX253](tasks/TKFIX253.md) | V1 | DONE | Service management 2.5.3: the public handler-page address saves from a local session; a remote session saves the other settings and shows the address read-only | — |
| [TKFIX254](tasks/TKFIX254.md) | V1 | DONE | Service management 2.5.4: the public handler-page address may include one path prefix such as /support (vendor links built with it; Cloudflare rewrites it to /t) | — |
| [TKFIX255](tasks/TKFIX255.md) | V1 | DONE | Service management 2.5.5: table menus open above the table (no clipping), settings lists refresh after changes, one-row bulk delete drops the row | — |
| [TKFIX256](tasks/TKFIX256.md) | V1 | DONE | Service management 2.5.6: 'waiting for a part' is a sub-state of 'in progress' (status strip, chips, menus, vendor toggle), no API or stored-status change | — |
| [TKFIX257](tasks/TKFIX257.md) | V1 | DONE | Service management 2.5.7: vendor page quote / payment-request card and light/dark setting (migration 0085), deep-review security hardening (migration 0086), expand-arrow fix | — |
| [TKFIX258](tasks/TKFIX258.md) | V1 | DONE | Service management 2.5.8: assignable staff, vendor account screen, no-login staff link (migration 0087), WhatsApp notification channel, handler-page path, TK251 remainder hardening | — |
| [TKUI1](tasks/TKUI1.md) | V1 | DONE | Service management 2.6.3: the request drawer (side sheet / full screen) with the overview tab and status sentence | — |
| [TKUI2](tasks/TKUI2.md) | V1 | DONE | Service management 2.6.3: conversation and history tabs of the drawer | — |
| [TKUI3](tasks/TKUI3.md) | V1 | DONE | Service management 2.6.3: costs tab, quote decisions, quote on the vendor's behalf, owner change (TKUI3, TKUI3B, TKLAYFIX) | — |
| [TKUI4](tasks/TKUI4.md) | V1 | DONE | Service management 2.6.3: request list in list / table / board views with the running clock | — |
| [TKCAL](tasks/TKCAL.md) | V1 | DONE | Service management 2.6.3: weekly calendar of visits and time targets | — |
| [TKUI5](tasks/TKUI5.md) | V1 | DONE | Service management 2.6.3: redesigned vendor page | — |
| [TKUI6](tasks/TKUI6.md) | V1 | DONE | Service management 2.6.3: handlers page and settings; the display tab places the drawer rows | — |
| [TKUI7](tasks/TKUI7.md) | V1 | DONE | Service management 2.6.3: service module on the shared design tokens | — |
| [TKDETAILBE](tasks/TKDETAILBE.md) | V1 | DONE | Service management 2.6.3: request detail backend - internal owner, allowed line kinds, quotes v2 (migration 0088) | — |
| [TKFIX260](tasks/TKFIX260.md) | V1 | DONE | Service management 2.6.3: approvals never send by themselves, internal note, assign dialog with internal note and vendor message (TKFIX260, TKASSIGNDLG) | — |
| [TKRFQ1](tasks/TKRFQ1.md) | V1 | DONE | Service management 2.6.3: requests for quotation backend (migration 0089) | — |
| [TKRFQ2](tasks/TKRFQ2.md) | V1 | DONE | Service management 2.6.3: requests for quotation manager screens (list, new request, vendor board, comparison, award) | — |
| [TKRFQ3](tasks/TKRFQ3.md) | V1 | DONE | Service management 2.6.3: public vendor quote page and per-vendor verification-code switch | — |
| [TKMAP1](tasks/TKMAP1.md) | V1 | DONE | Service management 2.6.3: map element on a request (migration 0090) | — |
| [TKNOTIFOTP](tasks/TKNOTIFOTP.md) | V1 | DONE | Service management 2.6.3: optional WhatsApp number verification by a one-time code (migration 0091) | — |
| [TKSECRETS](tasks/TKSECRETS.md) | V1 | DONE | Arx 2.6.3: secrets moved from add-on options to Settings > Connections > Secrets (migration 0093) | — |
| [TKTPLMIG](tasks/TKTPLMIG.md) | V1 | DONE | Service management 2.6.3: removal of the numeric quick-reply line from saved message templates (migration 0092) | — |
| [TKFRIGLIVE](tasks/TKFRIGLIVE.md) | V1 | DONE | Frigate 2.6.3: live video through Frigate's restream, events polling, NVR system card fix | — |
| [TKWIZHINT](tasks/TKWIZHINT.md) | V1 | DONE | Setup wizard 2.6.3: optional steps and a persistent per-user hint dismissal | — |
| [TKFIX263](tasks/TKFIX263.md) | V1 | DONE | Arx 2.6.3 release: combined service-management redesign, requests for quotation, map element, number verification, secrets, Frigate live video (integ/263) | — |
| [USR2-P1](tasks/USR2-P1.md) | V1 | REVIEW | USR2 phases P0+P1: Arx-only identities (CR-USR2) - identity store, passwords, sign-in, sessions, brute-force tiers, administration, sign-in page mode, settings tab; behind security.local_identity (off) | — |
| [USR2-P3](tasks/USR2-P3.md) | V1 | REVIEW | USR2 phase P3: the service identity - Arx-only users act in Home Assistant through ONE non-administrator HA user under a per-feature allow-list enforced by the add-on and the bridge (0.9.0); behind security.local_identity (off) | — |
| [WISKEYID-BUILD](tasks/WISKEYID-BUILD.md) | V1 | REVIEW | CR-ARX-WISKEY-SHARED-IDENTITY X1-X4 (backend): Arx <-> WisKey person links and time-bounded door grants for external people with a WhatsApp code; OFF, go-live not permitted in code | — |
| [SCHEDIMPACT-295](tasks/SCHEDIMPACT-295.md) | V1 | DONE | V-02 (Fable security review 4, medium, pre-existing basic mode): scheduled script / scene runs of Arx-only people go through the runnable allowlist and the bridge impact check | — |
| [ENTPOL-295](tasks/ENTPOL-295.md) | V1 | DONE | Owner decision 3 of 2026-10-21 (Fable security review 4, V-08): the automatic refusal while the service user is not restricted by an entity policy - fail closed on ambiguous policies and on a stale report (Home Assistant unreachable) | — |
| [WHOIN034-295](tasks/WHOIN034-295.md) | V1 | DONE | Who is in the building (board r034) and the geofence / beacon / Wi-Fi editors on screen (board r035), 2.16.0 | — |
| [GATEAUDIT-297](tasks/GATEAUDIT-297.md) | V1 | REVIEW | Gate audit and cleanup: classify the repeatedly failing / flaky / obsolete tests of the last 35 gate and nightly runs, remove duplicates, fix the bubble-freeze leftovers, re-take stale visual baselines, refresh the gate baselines | — |
| [GATELANES-297](tasks/GATELANES-297.md) | V1 | REVIEW | Gate lanes: pixel baselines for classic + domus only (tesla / crystal get a structural smoke), archive the September owner-round live specs, a non-blocking timing lane for the wall-clock tests | — |
| [WISKEYA06-297](tasks/WISKEYA06-297.md) | V1 | DONE | WisKey A06 (T06, W-031, board r152): identity source + role + scope -> admission, working-state mapping (fakes) | — |
| [EXTERNALBUILD-297](tasks/EXTERNALBUILD-297.md) | V1 | DONE | External access built to full scope (X0-X6 of EXTERNALSPEC-297 + one-time code + CR-VISITOR105 visitors), fakes only, OFF by default | — |
| [DOORWRITE-297](tasks/DOORWRITE-297.md) | V1 | DONE | Door-window program written from Arx to WisKey (board r129): validate, read-back proof, drift, retries, dry run, write again | — |
| [XSECFIX-297](tasks/XSECFIX-297.md) | V1 | DONE | Security review 2026-10-27 (phone apps): the four medium findings M1-M4 - presence gate exact match, device credentials end on sign-out, failure limiter per source, arx://open waits for the app lock | — |
| [MOTIONSETTING-297](tasks/MOTIONSETTING-297.md) | V1 | DONE | Motion setting ui.motion (auto | full | reduced), separate from the skin and the scheme | — |
| [SPLITSWITCH2-297](tasks/SPLITSWITCH2-297.md) | V1 | DONE | Emergency-buttons switch is a setting (owner q48): default on, admin-only, audited, confirmed when turned off; a gate on the build flags, never an activation | — |
| [CURVEDGATE-297](tasks/CURVEDGATE-297.md) | V1 | DONE | Curved walls stage 1a: the two live curved-wall browser specs (evidence-curved-walls, evidence-curve-points) join the release gate's fixture phase | — |
| [XSECFOLLOW-297](tasks/XSECFOLLOW-297.md) | V1 | DONE | Security review 2026-10-27 follow-ups of XSECFIX-297: the presence block on WebSockets, phone credentials end on a password change / reset and a forced second factor, ?do=run and Android tests | — |
| [SUPPLIERDOCS-297](tasks/SUPPLIERDOCS-297.md) | V1 | DONE | Supplier certificate reading, slice 1: text-layer PDFs into proposed fields decided field by field (OFF by default, PROVISIONAL on owner questions q52-q56) | — |
| [SUPPLIERDOCS2-297](tasks/SUPPLIERDOCS2-297.md) | V1 | DONE | Supplier documents: migration renumbered to 0182 after release/2241, merge of release/2241, security review with fixes F1-F3 and F6 | — |
| [CALENDARS-UI-2310](tasks/CALENDARS-UI-2310.md) | V1 | DONE | Calendars UI: booking calendars, approvals, maintenance calendar, resident view, sync settings (owner answers 30.10) | — |
| [TEMPREPORT-2310](tasks/TEMPREPORT-2310.md) | V1 | DONE | Temperature report: security review and hardening of the report link and WhatsApp send | — |
| [WORSTCASE-2310](tasks/WORSTCASE-2310.md) | V1 | DONE | Worst-case data on the main screens: long names, empty states, huge counts, no scrolling | — |
| [POLISH-PHONE-2310](tasks/POLISH-PHONE-2310.md) | V1 | DONE | Phone layer polish: chips and switch hit areas | — |
| [ENTRY-CHECK-2310](tasks/ENTRY-CHECK-2310.md) | V1 | DONE | Gate: runner entry check before a release train + 7-day quarantine list | — |
| [WISKEY-RC4-2310](tasks/WISKEY-RC4-2310.md) | V1 | DONE | WisKey rc.4 adoption + rc.5 host check (deadline fix, migration 0186, relay-by-door fix) | — |
| [PRESENCE-COMPACT-2310](tasks/PRESENCE-COMPACT-2310.md) | V1 | DONE | Presence card: compact redesign (owner rejected the tall card 30.10) | — |
| [COORD-DOCS-2310](tasks/COORD-DOCS-2310.md) | V1 | DONE | Multi-Claude coordination protocol as documents and an optional tool | — |
| [LICENSE-2310](tasks/LICENSE-2310.md) | V1 | DONE | Proprietary all-rights-reserved licence notice; internal review notes untracked | — |
| [DEPAUDIT-2310](tasks/DEPAUDIT-2310.md) | V1 | DONE | Dependency, licence and secrets audit refreshed for v2.29.0 | — |
| [TASKS-SYNC-3110](tasks/TASKS-SYNC-3110.md) | V1 | DONE | Task registry matched to the code history after 2.29.0 | — |
| [A11Y-2310](tasks/A11Y-2310.md) | V1 | DONE | The shared dialog keeps the keyboard focus inside its box | — |
| [GDRIVEBK-2310](tasks/GDRIVEBK-2310.md) | V1 | DONE | Google Drive as an off-box backup target (device-flow OAuth, off by default) | — |
| [DEPFIX-2310](tasks/DEPFIX-2310.md) | V1 | DONE | Dependency security fixes: Pillow 13, paramiko 5, format-restricted image decodes | — |
| [DEPHARDEN-2310](tasks/DEPHARDEN-2310.md) | V1 | DONE | Worker dev tooling hardened; add-on base image pinned by digest (pin reverted in 2.31.1) | — |
| [SYNOPTIC-HA-2310](tasks/SYNOPTIC-HA-2310.md) | V1 | DONE | Synoptic map and building cross-section read every home-system floor; floor mapping editor | — |
| [ADDON-IMAGE-BUILD-FIXES-2311](tasks/ADDON-IMAGE-BUILD-FIXES-2311.md) | V1 | DONE | Add-on image build fixes in 2.31.1 and 2.33.3 | — |
| [PUBSURF-2310](tasks/PUBSURF-2310.md) | V1 | DONE | Public surfaces re-check before document links; module gate and CDN no-store on document answers | — |
| [TEMPLINK-2320](tasks/TEMPLINK-2320.md) | V1 | DONE | Report links: revoke on user deactivation, per-sender daily limit | — |
| [UIPOLISH-2320](tasks/UIPOLISH-2320.md) | V1 | DONE | Phone switch 44 px touch target and readable dark-mode muted text | — |
| [LEGAL-WKMIT-2320](tasks/LEGAL-WKMIT-2320.md) | V1 | DONE | Licence notice of the WisKey embed reference client (MIT) ships with the product | — |
| [PROVISION-BACKCHANNEL-2320](tasks/PROVISION-BACKCHANNEL-2320.md) | V1 | DONE | Provision-ISR live and playback: video-only stream request, talk-back as a recorder setting | — |
| [SWITCH-AS-LIGHT-2321](tasks/SWITCH-AS-LIGHT-2321.md) | V1 | DONE | A switch typed as a light counts and acts as lighting | — |
| [SYN-COLUMNS-2321](tasks/SYN-COLUMNS-2321.md) | V1 | DONE | Synoptic map hides columns without a data source; custom board columns | — |
| [CAL-SWITCH-REACH-2321](tasks/CAL-SWITCH-REACH-2321.md) | V1 | DONE | Calendars module switch reachable while the module is off | — |
| [MULTIBUILDING-HOME-2330](tasks/MULTIBUILDING-HOME-2330.md) | V1 | DONE | Multi-building home: site level, building cards, building switch, shared building | — |
| [MAPPING-ASSIST-2330](tasks/MAPPING-ASSIST-2330.md) | V1 | DONE | Mapping assistant: which home-system name belongs to which building | — |
| [CALCONNECT-2330](tasks/CALCONNECT-2330.md) | V1 | DONE | External calendar connections: iCal subscription, Google Calendar, Microsoft 365 / Outlook | — |
| [SWITCH-LIGHT-DIMMER-2331](tasks/SWITCH-LIGHT-DIMMER-2331.md) | V1 | DONE | No dimmer on on/off lights; switches in the synoptic lights column; floor lights popup | — |
| [EVENTS-POLISH-2331](tasks/EVENTS-POLISH-2331.md) | V1 | DONE | Event centre polish (Security > Investigate > Events) | — |
| [SETTINGS-TABS-SCROLL-2331](tasks/SETTINGS-TABS-SCROLL-2331.md) | V1 | DONE | Scroll arrows, wheel, swipe and keys for long tab strips | — |
| [TREE-HIDE-UNASSIGNED-2331](tasks/TREE-HIDE-UNASSIGNED-2331.md) | V1 | DONE | Hide "ללא שיוך" from the building tree | — |
| [AZIA-LIVE-2331](tasks/AZIA-LIVE-2331.md) | V1 | REVIEW | Provision-ISR live video steadier on a full wall of cameras | — |
| [SEGFAULT-PLAYBACK-2332](tasks/SEGFAULT-PLAYBACK-2332.md) | V1 | DONE | The add-on recovers by itself after a crash during recorded-playback scrubbing | — |
| [OWNER-R12-2341](tasks/OWNER-R12-2341.md) | V1 | DONE | Owner answers of 01.11 (round 12): wording, unassigned section, tablet side panel | — |
| [POLISH-LEFTOVERS-2341](tasks/POLISH-LEFTOVERS-2341.md) | V1 | DONE | Three leftovers of the 2.33.1 polish round | — |
| [LIVE-H265-2341](tasks/LIVE-H265-2341.md) | V1 | DONE | Live video of H.265 cameras in browsers that cannot decode H.265 | — |
| [NVR-H264-BULK-2341](tasks/NVR-H264-BULK-2341.md) | V1 | DONE | Switch every camera stream to H.264 from the UI; per-recorder NVR writes switch | — |
| [SHARED-POLISH-2342](tasks/SHARED-POLISH-2342.md) | V1 | DONE | Shared-layer proposals of the design-polish round | — |
| [TICKETS-POLISH-2331](tasks/TICKETS-POLISH-2331.md) | V1 | DONE | Service requests: one compact toolbar for the list and the manager board | — |
| [TKSET-POLISH-2331](tasks/TKSET-POLISH-2331.md) | V1 | DONE | Service request settings and side screens polish | — |
| [DEVICES-POLISH-2331](tasks/DEVICES-POLISH-2331.md) | V1 | REVIEW | Layout editor, device controls and automations screen polish | — |
| [ACCESS-POLISH-2331](tasks/ACCESS-POLISH-2331.md) | V1 | DONE | People and access administration polish (wave 1) | — |
| [CALMSG-POLISH-2331](tasks/CALMSG-POLISH-2331.md) | V1 | DONE | Calendars and messaging settings polish | — |
| [MEDIA-POLISH-2331](tasks/MEDIA-POLISH-2331.md) | V1 | REVIEW | Media and doors polish (wave 3) | — |
| [WKWATER-POLISH-2331](tasks/WKWATER-POLISH-2331.md) | V1 | DONE | WisKey stations and water pages polish (wave 3) | — |
| [LOOK-POLISH-2331](tasks/LOOK-POLISH-2331.md) | V1 | DONE | Look and branding settings polish (wave 2, part A) | — |
| [CAMADMIN-POLISH-2331](tasks/CAMADMIN-POLISH-2331.md) | V1 | DONE | Camera administration polish (wave 3) | — |
| [SCHED-POLISH-2331](tasks/SCHED-POLISH-2331.md) | V1 | DONE | Automations and schedules administration polish (wave 3) | — |
| [INVREST-POLISH-2331](tasks/INVREST-POLISH-2331.md) | V1 | DONE | Investigation leftovers polish (cases, one case, exports, event page) | — |
| [INSIGHTS-POLISH-2331](tasks/INSIGHTS-POLISH-2331.md) | V1 | DONE | Insights and infrastructure reports polish (wave 3) | — |
| [HOMEEDIT-POLISH-2331](tasks/HOMEEDIT-POLISH-2331.md) | V1 | DONE | Home editing screens polish (wave 3) | — |
| [SETUPPLAN-POLISH-2331](tasks/SETUPPLAN-POLISH-2331.md) | V1 | DONE | Setup and plan administration polish (wave 3) | — |
| [TABSMODE-POLISH-2331](tasks/TABSMODE-POLISH-2331.md) | V1 | DONE | Tabs display settings polish (wave 2, part B) | — |
| [PLAYBACK-SCRUB-2341](tasks/PLAYBACK-SCRUB-2341.md) | V1 | DONE | Smooth recorded playback under fast scrubbing | — |
| [ASYNCIO-DEFAULT-2342](tasks/ASYNCIO-DEFAULT-2342.md) | V1 | DONE | The server runs on asyncio and h11 by default (uvloop and httptools opt-in) | — |
| [WRITE-GATE-EVENTS-2341](tasks/WRITE-GATE-EVENTS-2341.md) | V1 | DONE | False "write gate held outside a transaction" log alarm removed | — |
| [FRIGATE-FORBIDDEN-2341](tasks/FRIGATE-FORBIDDEN-2341.md) | V1 | DONE | Refused Frigate credentials: one health item instead of a flooded log | — |
| [SUPERVISOR-BUILD-GATE-2341](tasks/SUPERVISOR-BUILD-GATE-2341.md) | V1 | DONE | Release gate proves the add-on image builds the way the Supervisor builds it | — |
| [A11Y-POLISHED-2342](tasks/A11Y-POLISHED-2342.md) | V1 | DONE | Accessibility pass over the screens polished on 31.10 and 01.11 | — |
| [DARK-REVIEW-2342](tasks/DARK-REVIEW-2342.md) | V1 | DONE | Dark-mode review of the screens polished on 01.11 | — |
| [HOME-DEVICES-LOAD-2342](tasks/HOME-DEVICES-LOAD-2342.md) | V1 | DONE | Faster home and devices screens: lazy screens, settings in two queries, shared requests | — |
| [PHONE-BUTTONS-44-2342](tasks/PHONE-BUTTONS-44-2342.md) | V1 | DONE | The shared button is 44 px high on a phone | — |
| [SYNOPTIC-MOBILE-2342](tasks/SYNOPTIC-MOBILE-2342.md) | V1 | DONE | The synoptic map on phones in three layouts | — |
| [SMALL-UI-BUGS-2343](tasks/SMALL-UI-BUGS-2343.md) | V1 | DONE | Tickets table width at 1440 and 1280 px; settings tab duplication | — |
| [GATE2342](tasks/GATE2342.md) | V1 | DONE | Release gate fixes of 2.34.2 (groups A, B, C and the pixel side) | — |
| [CAL-GRID-EDIT-2343](tasks/CAL-GRID-EDIT-2343.md) | V1 | DONE | Outlook-style editing on the calendar grid | — |
| [CAL-ATTENDEES-2343](tasks/CAL-ATTENDEES-2343.md) | V1 | DONE | Named attendees of calendar entries | — |
| [DB-CONN-POOL-2343](tasks/DB-CONN-POOL-2343.md) | V1 | DONE | Reuse SQLite connections between requests | — |
| [PRE-GATE-2350](tasks/PRE-GATE-2350.md) | V1 | DONE | Browser and backend evidence before the 2.35.0 gate | — |
| [GATE2350-A](tasks/GATE2350-A.md) | V1 | DONE | Release gate of 2.35.0: the six backend failures | — |
| [NOTICE-BOARD-106](tasks/NOTICE-BOARD-106.md) | V1 | DONE | Building notice board with TV screens (CR-NOTICE106) and the 2.18.0 overhaul | — |
| [NOTICE-BOARD-FOLLOWUPS-295](tasks/NOTICE-BOARD-FOLLOWUPS-295.md) | V1 | DONE | Notice board follow-ups: news sources, deletion, TV options, removal fix, nearby bus times | — |
| [TVNOTICE-297](tasks/TVNOTICE-297.md) | V1 | DONE | TV notice board V2 design and the owner answers of 27.10 | — |
| [LOBBY-STYLES-2290](tasks/LOBBY-STYLES-2290.md) | V1 | DONE | Lobby screen styles (Gallery, Concierge, Stone, Lumen, Axis, Prism, Ink and Sign) | — |
| [MOBILE-APP-SERVER-295](tasks/MOBILE-APP-SERVER-295.md) | V1 | DONE | Phone-app server side: saved sign-in, device key, WebView session exchange, attestation, critical sound | — |
| [NOTICEPUSH-295](tasks/NOTICEPUSH-295.md) | V1 | DONE | Push on publish for the notice board to the phone app channel | — |
| [HA-LABELS-SYNC-2351](tasks/HA-LABELS-SYNC-2351.md) | V1 | DONE | Home-system labels synced into Arx (read-only) for the mapping assistant | — |
| [CAL-FEED-REVIEW-2351](tasks/CAL-FEED-REVIEW-2351.md) | V1 | DONE | Security review of the outgoing iCal feed; remote switch, busy-only, 365-day expiry | — |
| [GDRIVE-READY-2351](tasks/GDRIVE-READY-2351.md) | V1 | DONE | Google Drive backup ready for the owner's first real connection | — |
| [HOME-EDIT-DRAWER-2351](tasks/HOME-EDIT-DRAWER-2351.md) | V1 | DONE | Home screen edit mode in a drawer | — |
| [AREA-PRESENCE-LINE-2351](tasks/AREA-PRESENCE-LINE-2351.md) | V1 | DONE | Presence line in the area screen and quick pop-up | — |
| [XS-MINI-WIDGET-2351](tasks/XS-MINI-WIDGET-2351.md) | V1 | DONE | Mini building cross-section on the home widgets row | — |
| [MAPPING-IMPROVE-2351](tasks/MAPPING-IMPROVE-2351.md) | V1 | DONE | Mapping: floors without a level asked about; auto-insert in the background | — |
| [BUILDING-SCOPE-CONTROL-2351](tasks/BUILDING-SCOPE-CONTROL-2351.md) | V1 | DONE | "Show and control" per building on a multi-building site | — |
| [PRE-GATE-2360](tasks/PRE-GATE-2360.md) | V1 | DONE | Runner checks before the 2.36.0 release gate | — |
| [SYNOPTIC-PHONE-SETTINGS-2360](tasks/SYNOPTIC-PHONE-SETTINGS-2360.md) | V1 | DONE | Phone synoptic map: light and summary-line settings | — |
| [TICKETS-1440-COLUMN-SETTING-2360](tasks/TICKETS-1440-COLUMN-SETTING-2360.md) | V1 | DONE | Tickets table: which column the default table keeps at a medium width | — |
| [RELEASE-2360-TRAIN](tasks/RELEASE-2360-TRAIN.md) | V1 | DONE | Release train 2.36.0 (building scope, mapping, labels, feed review, GDrive ready, home edit drawer, presence line, xs widget) | — |
| [CAM-H264-VERIFY-2361](tasks/CAM-H264-VERIFY-2361.md) | V1 | DONE | Verify a bulk encoding change at the camera, per-channel report, skip a refused camera | — |
| [RELEASE-2361-TRAIN](tasks/RELEASE-2361-TRAIN.md) | V1 | DONE | Release train 2.36.1 (camera H.264 verification) | — |
| [POLISH4-WP1-SHARED-2370](tasks/POLISH4-WP1-SHARED-2370.md) | V1 | DONE | Polish round 4, WP1: shared stage 2 and the shell pill | — |
| [POLISH4-WP2-LIVEINV-2370](tasks/POLISH4-WP2-LIVEINV-2370.md) | V1 | DONE | Polish round 4, WP2: live and investigation screens | — |
| [POLISH4-WP3-SERVICE-2370](tasks/POLISH4-WP3-SERVICE-2370.md) | V1 | DONE | Polish round 4, WP3: the service area | — |
| [POLISH4-WP4-HOME-2370](tasks/POLISH4-WP4-HOME-2370.md) | V1 | DONE | Polish round 4, WP4: home and devices | — |
| [POLISH4-WP5-MEDIA-2370](tasks/POLISH4-WP5-MEDIA-2370.md) | V1 | DONE | Polish round 4, WP5: multimedia, cast, generator, electricity | — |
| [POLISH4-WP6-MAPS-2370](tasks/POLISH4-WP6-MAPS-2370.md) | V1 | DONE | Polish round 4, WP6: maps and plan | — |
| [POLISH4-WP7-SETSYS-2370](tasks/POLISH4-WP7-SETSYS-2370.md) | V1 | DONE | Polish round 4, WP7: settings (system) | — |
| [POLISH4-WP8-SETMOD-2370](tasks/POLISH4-WP8-SETMOD-2370.md) | V1 | DONE | Polish round 4, WP8: settings (modules) and the transit check button | — |
| [TRANSIT-CHECK-2370](tasks/TRANSIT-CHECK-2370.md) | V1 | DONE | Transit settings: "בדוק עכשיו" check button and route (owner-approved addition, 02.11 evening) | — |
| [UNLOCK-REASON-2370](tasks/UNLOCK-REASON-2370.md) | V1 | DONE | Say why a lock cannot be opened: one unlock_reason rule behind can_unlock | — |
| [RELEASE-2370-TRAIN](tasks/RELEASE-2370-TRAIN.md) | V1 | DONE | Release train 2.37.0 (polish round 4, transit check, unlock reason) | — |
| [WISKEY-RC7-ADOPT-2331](tasks/WISKEY-RC7-ADOPT-2331.md) | V1 | DONE | WisKey Mac rc.7 adoption with auto-install policy B (the owner's switch) | — |
| [APP-TEAM-R11-2380](tasks/APP-TEAM-R11-2380.md) | V1 | REVIEW | Mobile M1: app-team R11 package (documents only) | T103 |
| [MOBILE-CONTRACT-V22-2380](tasks/MOBILE-CONTRACT-V22-2380.md) | V1 | DONE | Mobile M2: presence contract v2.2 (sensor shapes, intervals defaults, key-rotation proof) | — |
| [APP-SERVER-LEFTOVERS-2380](tasks/APP-SERVER-LEFTOVERS-2380.md) | V1 | DONE | Mobile M3: brand-logo API for the apps; quiet-window hold narrowed to phone and browser push | — |
| [PUSH-GOLIVE-KIT-2380](tasks/PUSH-GOLIVE-KIT-2380.md) | V1 | REVIEW | Mobile M4: push go-live kit and supervised field-test script | — |
| [TV-FIT-2380](tasks/TV-FIT-2380.md) | V1 | DONE | Display D1: TV fit - portrait footer chips, crest logo, Hebrew-date fallback, overscan margin | — |
| [REAL-TV-SESSION-2380](tasks/REAL-TV-SESSION-2380.md) | V1 | BLOCKED | Display D2: real-TV runbook, joint session and fixes | TV-FIT-2380 |
| [BOARD-ADMIN-2380](tasks/BOARD-ADMIN-2380.md) | V1 | DONE | Display D3: notice board administration (chips providers, screen count, copy link, re-send, editor role) | POLISH4-WP8-SETMOD-2370 |
| [CAST-FIRST-TEST-2380](tasks/CAST-FIRST-TEST-2380.md) | V1 | BLOCKED | Display D4: first physical cast test and phase-2 decision memo | T104, POLISH4-WP5-MEDIA-2370 |
| [WALL-FOLLOWUPS-2380](tasks/WALL-FOLLOWUPS-2380.md) | V1 | DONE | Display D5: wall display follow-ups (desktop wall mode, foldable detection, AT221 / AT301 evidence) | POLISH4-WP2-LIVEINV-2370, T107 |
| [ROUND4-LEFTOVERS-2380](tasks/ROUND4-LEFTOVERS-2380.md) | V1 | DONE | Display U1: polish round 4 leftovers (WisKey area, calendars D22, compact presence card redesign) | WISKEY-RC7-ADOPT-2331 |
| [RELEASE-2380-TRAIN](tasks/RELEASE-2380-TRAIN.md) | V1 | DONE | Release train 2.38.0 (display and mobile server; features off by default) | RELEASE-2370-TRAIN |
| [REGISTRY-UPDATE-2380](tasks/REGISTRY-UPDATE-2380.md) | V1 | DONE | Registry H1: tasks.json and test_catalog brought up to date after v2.35.0 | — |
| [RELEASE-2371-WISKEY](tasks/RELEASE-2371-WISKEY.md) | V1 | DONE | Release 2.37.1: WisKey alignment (rc.39 native component, one restart decision, readiness, station still) | — |
| [GATE2370](tasks/GATE2370.md) | V1 | DONE | Release gate fixes of 2.37.0 (groups A-D) | — |
| [TV-SETTINGS-2380](tasks/TV-SETTINGS-2380.md) | V1 | DONE | Display: notice TV settings rows (2.38.0) | — |
| [DARK-SEG-ALL-2380](tasks/DARK-SEG-ALL-2380.md) | V1 | DONE | Dark mode: readable chosen option of every segmented switch | — |
| [PUSH-RELAY-SAFE-2380](tasks/PUSH-RELAY-SAFE-2380.md) | V1 | DONE | Push relay safety: push stays off while the relay is not live | — |
| [A11Y-R4-LEFTOVERS-2380](tasks/A11Y-R4-LEFTOVERS-2380.md) | V1 | DONE | Accessibility leftovers of polish round 4 | — |
| [GATE2380](tasks/GATE2380.md) | V1 | DONE | Release gate fixes of 2.38.0 (groups A-B) | — |
| [STATION-WS-PATH-2381](tasks/STATION-WS-PATH-2381.md) | V1 | DONE | Fix: one api/v1 prefix for the station live, listen and talk sockets | — |
| [RELEASE-2381](tasks/RELEASE-2381.md) | V1 | DONE | Release 2.38.1: station sockets fix | — |
| [RELEASE-2382-TRAIN](tasks/RELEASE-2382-TRAIN.md) | V1 | DONE | Release train 2.38.2 (WisKey activation, TV chips, dialog top layer, board management) | — |
| [TV-CHIPS-2381](tasks/TV-CHIPS-2381.md) | V1 | DONE | Display: TV footer chips | — |
| [DIALOG-TOPLAYER-2381](tasks/DIALOG-TOPLAYER-2381.md) | V1 | DONE | Shared dialog in the browser top layer | — |
| [WISKEY-TALK-DIAL-2382](tasks/WISKEY-TALK-DIAL-2382.md) | V1 | DONE | WisKey A-a: talk end to end, the provider row and native dial | — |
| [WISKEY-TALK-CAPS-2382](tasks/WISKEY-TALK-CAPS-2382.md) | V1 | DONE | WisKey: choose the W10 provider from the signed direct capabilities | — |
| [WISKEY-PAIRING-2382](tasks/WISKEY-PAIRING-2382.md) | V1 | DONE | WisKey A-b: pairing status, signed check, guided re-pair, "מצב WisKey" | — |
| [WISKEY-MANAGED-INSTALL-2382](tasks/WISKEY-MANAGED-INSTALL-2382.md) | V1 | DONE | WisKey A-c: Arx-managed install and upgrade (owner-started, policy B) | — |
| [WISKEY-INBOUND-CALLS-2382](tasks/WISKEY-INBOUND-CALLS-2382.md) | V1 | DONE | WisKey A-e: inbound station calls in Arx | — |
| [WISKEY-JOIN-LIVE-2382](tasks/WISKEY-JOIN-LIVE-2382.md) | V1 | DONE | WisKey T1: direct join starts and stops at runtime | — |
| [WISKEY-RC10-PIN-2382](tasks/WISKEY-RC10-PIN-2382.md) | V1 | DONE | WisKey T2: command contract re-pinned to 2.0.1-rc.10 | — |
| [WISKEY-STATUS-PAGE-2382](tasks/WISKEY-STATUS-PAGE-2382.md) | V1 | DONE | WisKey T3: "מצב WisKey" status page | — |
| [WISKEY-STATION-OPS-2390](tasks/WISKEY-STATION-OPS-2390.md) | V1 | DONE | WisKey T4: station maintenance actions (sync, rescan, health and clock refresh) | — |
| [WISKEY-CONFLICTS-2390](tasks/WISKEY-CONFLICTS-2390.md) | V1 | DONE | WisKey T5: conflicts resolve and fleet alert actions | — |
| [WISKEY-DOOR-TECH-2390](tasks/WISKEY-DOOR-TECH-2390.md) | V1 | DONE | WisKey T6: door technical writes (hold-open schedules, public codes, programs) | — |
| [WISKEY-SCHED-WRITE-2390](tasks/WISKEY-SCHED-WRITE-2390.md) | V1 | DONE | WisKey T7: device schedule library writes | — |
| [WISKEY-PROFILES-EDIT-2390](tasks/WISKEY-PROFILES-EDIT-2390.md) | V1 | DONE | WisKey T8: groups and profile fields editing | — |
| [WISKEY-PEOPLE-COMPLETE-2390](tasks/WISKEY-PEOPLE-COMPLETE-2390.md) | V1 | DONE | WisKey T9: people completeness (PIN and duplicate checks, unmanaged users) | — |
| [WISKEY-ACCESS-DIAG-2400](tasks/WISKEY-ACCESS-DIAG-2400.md) | V1 | DONE | WisKey T10: access diagnostics views | — |
| [WISKEY-OPS-VIEWS-2400](tasks/WISKEY-OPS-VIEWS-2400.md) | V1 | DONE | WisKey T11: operations and fleet views | — |
| [WISKEY-WA-QUEUE-2400](tasks/WISKEY-WA-QUEUE-2400.md) | V1 | DONE | WisKey T12: messaging completion on the installed client | — |
| [WISKEY-VISITS-2400](tasks/WISKEY-VISITS-2400.md) | V1 | DONE | WisKey T13: visits and guest templates decision and bridge | — |
| [WISKEY-CLOCK-VIEW-2400](tasks/WISKEY-CLOCK-VIEW-2400.md) | V1 | DONE | WisKey T14: clock / NTP and WisKey media options view | — |
| [WISKEY-EVENT-CURSOR-2390](tasks/WISKEY-EVENT-CURSOR-2390.md) | V1 | DONE | WisKey T15: gap-free events after a restart (event cursor) | — |
| [WISKEY-LIVE-VALIDATION-2390](tasks/WISKEY-LIVE-VALIDATION-2390.md) | V1 | REVIEW | WisKey T16: live validation screen for commissioning | — |
| [WISKEY-SVC-GRANT-2400](tasks/WISKEY-SVC-GRANT-2400.md) | V1 | BLOCKED | WisKey T17: service-write grant path | — |
| [WISKEY-DEEPLINKS-2382](tasks/WISKEY-DEEPLINKS-2382.md) | V1 | DONE | WisKey T18: deep links into the embedded panel for everything not native | — |
| [WISKEY-ACTIVATION-RUNBOOK-0411](tasks/WISKEY-ACTIVATION-RUNBOOK-0411.md) | V1 | BLOCKED | WisKey T19: activation runbook for the 04.11 joint session | — |
| [WISKEY-LISTEN-2410](tasks/WISKEY-LISTEN-2410.md) | V1 | BLOCKED | WisKey T20: standalone listen to a station | — |
| [WISKEY-EMERGENCY-LOCK-2410](tasks/WISKEY-EMERGENCY-LOCK-2410.md) | V1 | BLOCKED | WisKey T21: emergency LOCK / secure | — |
| [WISKEY-RING-STATION-2410](tasks/WISKEY-RING-STATION-2410.md) | V1 | BLOCKED | WisKey T22: operator-initiated ringing call to a station | — |
| [WISKEY-INSTALLER-NATIVE-2400](tasks/WISKEY-INSTALLER-NATIVE-2400.md) | V1 | DONE | WisKey installer tools natively in Arx (platform, clock, station technical settings) | — |
| [RELEASE-2390-TRAIN](tasks/RELEASE-2390-TRAIN.md) | V1 | DONE | Release 2.39.0: WisKey operator writes, people completeness, live validation, managed install | — |
| [BRIDGE-STALE-DISCOVERY-2383](tasks/BRIDGE-STALE-DISCOVERY-2383.md) | V1 | DONE | Fix: a stale discovery no longer puts an old pairing code back into the bridge (bridge 0.10.3) | — |
| [RELEASE-2391](tasks/RELEASE-2391.md) | V1 | DONE | Release 2.39.1: the Arx bridge keeps its pairing after a re-pair and after restarts | — |
| [VIDEO-TRANSPORT-2400](tasks/VIDEO-TRANSPORT-2400.md) | V1 | DONE | Live video: one transport decision executed by every player; personal choice in My account; stalled-picture recovery | — |
| [TTS-DEFAULT-ENGINE-2400](tasks/TTS-DEFAULT-ENGINE-2400.md) | V1 | DONE | Announcements: a fixed TTS engine and language, overridable per send | — |
| [PRESENCE-COUNT-2400](tasks/PRESENCE-COUNT-2400.md) | V1 | DONE | Presence card "count and names" as the new default style | — |
| [WALL-ANSWERS-2400](tasks/WALL-ANSWERS-2400.md) | V1 | DONE | Wall displays: owner answers 18-20 (open-foldable setting, portrait health chip once, kiosk header on a phone) | — |
| [BOARD-ANSWERS-2400](tasks/BOARD-ANSWERS-2400.md) | V1 | DONE | Notice boards: owner answers 12-17 (legacy link kept on TV connect, "invert" for parking and gym sources) | — |
| [WISKEY-OPS-ANSWERS-2400](tasks/WISKEY-OPS-ANSWERS-2400.md) | V1 | DONE | WisKey operations: owner answers 04.11 (maintenance role, permission label, deploy warning, talk reasons) | — |
| [WISKEY-INSTALL-ANSWERS-2400](tasks/WISKEY-INSTALL-ANSWERS-2400.md) | V1 | DONE | WisKey managed install: owner answers 04.11 (access-control settings group, start-up install switch, kept runs) | — |
| [RELEASE-2400-TRAIN](tasks/RELEASE-2400-TRAIN.md) | V1 | DONE | Release 2.40.0: video transport, fixed TTS engine, installer tools, presence card, owner answers round 18 | — |
| [BRIDGE-UPDATE-LISTENER-2401](tasks/BRIDGE-UPDATE-LISTENER-2401.md) | V1 | DONE | Bridge 0.10.4: update listener and config-flow reload no longer combine (home system 2026.12) | — |
| [WALL-PHONE-TOOLBAR-2401](tasks/WALL-PHONE-TOOLBAR-2401.md) | V1 | DONE | Phone camera wall: one row of icon keys, two rows of full labels as a setting | — |
| [SETTINGS-INTERCOM-CARDS-2401](tasks/SETTINGS-INTERCOM-CARDS-2401.md) | V1 | DONE | "Entrance screen switches" settings tab as folding cards (two tabs or one list as options) | — |
| [RELEASE-2401-TRAIN](tasks/RELEASE-2401-TRAIN.md) | V1 | DONE | Release 2.40.1: phone wall toolbar, intercom settings cards, bridge 0.10.4 | — |
| [WISKEY-LAB-ACTIVATION-0411](tasks/WISKEY-LAB-ACTIVATION-0411.md) | V1 | IN_PROGRESS | WisKey activation on the lab installation (04.11 joint session) | — |
| [LAB-AUDITS-0411](tasks/LAB-AUDITS-0411.md) | V1 | DONE | Read-only lab audits of 04.11: logs and faults, station and camera video, door events and station users | — |
| [LAB-NVR-DOOR-READONLY-0411](tasks/LAB-NVR-DOOR-READONLY-0411.md) | V1 | DONE | Read-only checks of 04.11 evening: recorder sub streams of two panoramic cameras, door contact input on one station | — |
| [WISKEY-ADDENDUM-GAPS-0411](tasks/WISKEY-ADDENDUM-GAPS-0411.md) | V1 | BLOCKED | WisKey gaps found while building 2.38.2 - 2.40.0 (addendum for the WisKey team) | — |
| [OWNER-LAB-ACTIONS-0411](tasks/OWNER-LAB-ACTIONS-0411.md) | V1 | BLOCKED | Owner lab actions after 04.11 | — |
| [GUIDE-BOARD-2402](tasks/GUIDE-BOARD-2402.md) | V1 | DONE | User guide for 2.40.0 / 2.40.1 and the task board after 04.11 | — |
| [GATE-HYGIENE-2402](tasks/GATE-HYGIENE-2402.md) | V1 | DONE | Gate hygiene: whole-package scanners always run, a Windows-only demo check, the bridge-install state reset between tests | — |
| [VIDEO-SUB-FALLBACK-2402](tasks/VIDEO-SUB-FALLBACK-2402.md) | V1 | DONE | Live video, automatic quality: a sub stream that gives nothing moves to the main stream on the same transport | — |
| [SETTINGS-CARDS-ACCORDION-2402](tasks/SETTINGS-CARDS-ACCORDION-2402.md) | V1 | DONE | Intercom settings cards: "cards opening in place" as a fourth layout | — |
| [VIDEO-2403](tasks/VIDEO-2403.md) | V1 | DONE | Live video: no video-policy read without live video; the kiosk and the display wall count as automatic quality | — |
| [SKIN-QA-2403](tasks/SKIN-QA-2403.md) | V1 | DONE | The 2.40.1 / 2.40.2 surfaces in every skin, light and dark: fallback tag, phone toolbar, intercom settings cards | — |
| [BOARD-HYGIENE-2403](tasks/BOARD-HYGIENE-2403.md) | V1 | DONE | Task board hygiene after v2.40.2 | — |
| [HA-2026-11-COMPAT-2404](tasks/HA-2026-11-COMPAT-2404.md) | V1 | DONE | Home Assistant 2026.11 entity names and child devices | — |
| [PY-CONSTRAINTS-2407](tasks/PY-CONSTRAINTS-2407.md) | V1 | DONE | Python constraints lock file for the add-on + Supervisor build check | — |
| [CAMERA-REBOOT-2407](tasks/CAMERA-REBOOT-2407.md) | V1 | DONE | Reboot one camera through its NVR (legacy parity P09) | — |
| [CAMERA-STREAM-SOURCES-2410](tasks/CAMERA-STREAM-SOURCES-2410.md) | V1 | DONE | Video source per camera and cameras without a recorder (2.41.0) | — |
| [NVRLESS-CAMERAS-2411](tasks/NVRLESS-CAMERAS-2411.md) | V1 | DONE | Camera screens without a recorder, WebRTC server notice, cameras on the floor map (2.41.1) | — |
| [DISK-CLEANUP-2411](tasks/DISK-CLEANUP-2411.md) | V1 | REVIEW | Workstation disk-cleanup script after a release (dry run first) | — |
| [SOAK-DBGROWTH-2412](tasks/SOAK-DBGROWTH-2412.md) | V1 | DONE | Soak findings: event facets from per-day counts, write-lock holds off notify.faults and /health | — |
| [EVIDENCE-CAMERAS-2412](tasks/EVIDENCE-CAMERAS-2412.md) | V1 | REVIEW | Evidence screenshots for the 2.41.x camera screens (with and without a recorder) | — |
| [LAB-CHECKS-2412](tasks/LAB-CHECKS-2412.md) | V1 | BLOCKED | Owner manual lab checks for the 2.41.0 / 2.41.1 cameras | — |
| [PRIVATE-REPO-2412](tasks/PRIVATE-REPO-2412.md) | V1 | BLOCKED | Move development to a private repository (public add-on repository kept) | — |
| [ONVIF-DISCOVERY-2412](tasks/ONVIF-DISCOVERY-2412.md) | V1 | REVIEW | ONVIF discovery of cameras without a recorder (later) | — |
| [RECORDED-DAYS-MONTH-2407](tasks/RECORDED-DAYS-MONTH-2407.md) | V1 | DONE | Recordings: month view of the days with recordings (legacy monthly calendar parity) | — |
| [TEST-DEBT-2412](tasks/TEST-DEBT-2412.md) | V1 | REVIEW | Test debt: wall-clock backend tests and the flaky items of the 2.41.0 / 2.41.1 release gates | — |
| [FLAKY-S12-PIXEL-2412](tasks/FLAKY-S12-PIXEL-2412.md) | V1 | DONE | Flaky pixel test: CR-036 S12 phone cards render 15-23 px taller under gate load (quarantined until 2026-11-16) | — |
| [T120](tasks/T120.md) | V1 | DONE | Home interface (HOME-SIMPLE-2420): a second, simpler room-centred interface next to the full one, per-person interface policy | — |
| [BACKEND-SAFETY-2435](tasks/BACKEND-SAFETY-2435.md) | V1 | DONE | BACKEND-SAFETY-2435 - five P1 backend safety and stability fixes | — |
| [BACKLOG-HYGIENE-2443](tasks/BACKLOG-HYGIENE-2443.md) | V1 | DONE | BACKLOG-HYGIENE-2443 - backlog cleanup after the 2.43.7 triage | — |
| [CR-A11Y-ROWS-2443](tasks/CR-A11Y-ROWS-2443.md) | V1 | DONE | CR-A11Y-ROWS-2443 - keyboard access to clickable rows and cards (screen half of D14) | — |
| [CR-ACTIVE-USER-REST-2438](tasks/CR-ACTIVE-USER-REST-2438.md) | V1 | DONE | CR-ACTIVE-USER-REST-2438 - every per-user "active" check uses the one definition | — |
| [CR-ADMIN-GATE-2438](tasks/CR-ADMIN-GATE-2438.md) | V1 | DONE | CR-ADMIN-GATE-2438 - one administrator gate, one administrator count, the go-live texts, authorize's "active user" | — |
| [CR-API-PATHS-2439](tasks/CR-API-PATHS-2439.md) | V1 | DONE | CR-API-PATHS-2439 - one way to build an API path: path and query in the client | — |
| [CR-APP-SESSION-CACHE-2443](tasks/CR-APP-SESSION-CACHE-2443.md) | V1 | DONE | CR-APP-SESSION-CACHE-2443 - an ended app web session is not cached back; access changes reach it on the next request | — |
| [CR-BE-DEAD-CODE-2442](tasks/CR-BE-DEAD-CODE-2442.md) | V1 | DONE | CR-BE-DEAD-CODE-2442 - backend dead code, closing chain step BE-2: re-verification, two leftovers removed, markers | — |
| [CR-BE-DEAD-CODE-B-2442](tasks/CR-BE-DEAD-CODE-B-2442.md) | V1 | DONE | CR-BE-DEAD-CODE-B-2442 - backend dead code, chain step BE-4: the 20 names BE-2 listed for the lead; one flaky assertion | — |
| [CR-BE-SMALL-2440](tasks/CR-BE-SMALL-2440.md) | V1 | DONE | CR-BE-SMALL-2440 - three small backend rows for 2.44.0 | — |
| [CR-BE-SMALL-UNIFY-2440](tasks/CR-BE-SMALL-UNIFY-2440.md) | V1 | DONE | CR-BE-SMALL-UNIFY-2440 - small backend unifications (adoption of the wave-2 helpers) | — |
| [CR-BE-TWINS-2440](tasks/CR-BE-TWINS-2440.md) | V1 | DONE | CR-BE-TWINS-2440 - the twin helpers of electricity, water and temperature are one | — |
| [CR-BILL-LEDGER-B-2438](tasks/CR-BILL-LEDGER-B-2438.md) | V1 | DONE | CR-BILL-LEDGER-B-2438 - drafts, automatic generation and retention written once; the account history reads its bills once (step B) | — |
| [CR-BRIDGE-COMMON-2440](tasks/CR-BRIDGE-COMMON-2440.md) | V1 | DONE | CR-BRIDGE-COMMON-2440 - the bridge's duplicated helpers live once, in _common.py | — |
| [CR-BRIDGE-GAPS-2438](tasks/CR-BRIDGE-GAPS-2438.md) | V1 | DONE | CR-BRIDGE-GAPS-2438 - bridge behaviour gaps and nits | — |
| [CR-BRIDGE-PREVERIFY-2440](tasks/CR-BRIDGE-PREVERIFY-2440.md) | V1 | DONE | CR-BRIDGE-PREVERIFY-2440 - signed bridge calls are judged before the write gate | — |
| [CR-BRIDGE-STRUCT-2440](tasks/CR-BRIDGE-STRUCT-2440.md) | V1 | BACKLOG | CR-BRIDGE-STRUCT-2440 - NOT IMPLEMENTED: the row's premise does not hold (lead decision needed) | — |
| [CR-BUILD-GUARDS-2438](tasks/CR-BUILD-GUARDS-2438.md) | V1 | DONE | CR-BUILD-GUARDS-2438 - debug maps stay on the runner; design-debt ratchet in the release check | — |
| [CR-CMP2-TOAST-2440](tasks/CR-CMP2-TOAST-2440.md) | V1 | DONE | CR-CMP2-TOAST-2440: 2.44.0 programme rows (private/planning/REMAINING_WORK_2026-11-18.md section C "Programmes"; code-review private/code-review-2026-11-13/MASTER_PLAN.md section 3.6): | — |
| [CR-COLOR-LITERALS-2443](tasks/CR-COLOR-LITERALS-2443.md) | V1 | DONE | CR-COLOR-LITERALS-2443 - the colour-literal ratchet back to (below) 2512, no pixel change | — |
| [CR-CONFIRM-DIALOG-2438](tasks/CR-CONFIRM-DIALOG-2438.md) | V1 | DONE | CR-CONFIRM-DIALOG-2438 - the system's own confirmation dialog instead of the browser's confirm() | — |
| [CR-CORE-HELPERS-2438](tasks/CR-CORE-HELPERS-2438.md) | V1 | DONE | CR-CORE-HELPERS-2438 - additive core helpers (db, errors, values) | — |
| [CR-CSS-FRAGMENTS-2440](tasks/CR-CSS-FRAGMENTS-2440.md) | V1 | DONE | CR-CSS-FRAGMENTS-2440: Code-review batch 16.11, frontend wave 2. Contract: the pilot/CR-CSS-FRAGMENTS-2436 row of private/code-review-2026-11-13/MASTER_PLAN.md (06:CSS-1 fragments, 06:DUP-8, 06:DUP-11 helper, step 1 of 06:CMP-2). Base: ... | — |
| [CR-CSS-FRAGMENTS-TAIL-2442](tasks/CR-CSS-FRAGMENTS-TAIL-2442.md) | V1 | DONE | CR-CSS-FRAGMENTS-TAIL-2442: Code-review batch 16.11, wave 3B, frontend chain step FE-1. Contract: the FE-1 row of private/code-review-2026-11-13/MASTER_PLAN.md section 3.5 (named there pilot/CR-CSS-FRAGMENTS-TAIL-2436): the rest of 06:CSS-1, 06:DUP-11 (the ... | — |
| [CR-DEAD-CODE-BE-2438](tasks/CR-DEAD-CODE-BE-2438.md) | V1 | DONE | CR-DEAD-CODE-BE-2438 - backend dead code: delete only what nothing references | — |
| [CR-DEVICE-HTTP-2438](tasks/CR-DEVICE-HTTP-2438.md) | V1 | DONE | CR-DEVICE-HTTP-2438 - the shared device-HTTP code leaves the Hikvision module | — |
| [CR-DIAG-TABS-2440](tasks/CR-DIAG-TABS-2440.md) | V1 | DONE | CR-DIAG-TABS-2440 - the settings screen fetches a tab's cards when the tab is first opened (review 06:BUNDLE-2, 06:STRUCT-1 settings screen) | — |
| [CR-DOCS-REGISTERS-2440](tasks/CR-DOCS-REGISTERS-2440.md) | V1 | DONE | CR-DOCS-REGISTERS-2440: Code-review batch 16.11, wave 3A (backend), documentation only. Plan row pilot/CR-DOCS-REGISTERS-2436 in private/code-review-2026-11-13/MASTER_PLAN.md; findings 03:F27, 03:F28, 01:F-21, 05:P2-15. Base: ... | — |
| [CR-DUP-ADMIN-CARDS-2440](tasks/CR-DUP-ADMIN-CARDS-2440.md) | V1 | DONE | CR-DUP-ADMIN-CARDS-2440 - one base for the device admin cards, one switch row for the access messaging / policy cards | — |
| [CR-DUP-METERS-2440](tasks/CR-DUP-METERS-2440.md) | V1 | DONE | CR-DUP-METERS-2440 - one meters page base and one meter card base for electricity and water | — |
| [CR-DUP-NVR-BATCH-2440](tasks/CR-DUP-NVR-BATCH-2440.md) | V1 | DONE | CR-DUP-NVR-BATCH-2440 - one shell for the two NVR batch dialogs | — |
| [CR-DUP-TICKETS-VIEWS-2440](tasks/CR-DUP-TICKETS-VIEWS-2440.md) | V1 | DONE | CR-DUP-TICKETS-VIEWS-2440 - one base for the requests list page and the manager board | — |
| [CR-EDITORS-MEMO-2440](tasks/CR-EDITORS-MEMO-2440.md) | V1 | DONE | CR-EDITORS-MEMO-2440 - schedule editor, automation editor, schedules list, privacy masks, mapping assistant: races and per-render work | — |
| [CR-EVENTS-TABLE-2443](tasks/CR-EVENTS-TABLE-2443.md) | V1 | DONE | CR-EVENTS-TABLE-2443: the review-window table styles its cells; one severity badge mapping | — |
| [CR-EXPORTS-HOUSEKEEPING-2440](tasks/CR-EXPORTS-HOUSEKEEPING-2440.md) | V1 | DONE | CR-EXPORTS-HOUSEKEEPING-2440: Code-review batch 16.11, wave 3A (backend). Plan row pilot/CR-EXPORTS-HOUSEKEEPING-2436 in private/code-review-2026-11-13/MASTER_PLAN.md; findings 03:F08, 03:F18, 03:F25 (two texts), 03:F26, 05:P3-06 (TimeoutExpired). Base: ... | — |
| [CR-FE-DEAD-CODE-2442](tasks/CR-FE-DEAD-CODE-2442.md) | V1 | DONE | CR-FE-DEAD-CODE-2442 - frontend dead code and over-exported internals (review wave 3B, step FE-5) | — |
| [CR-FE-DEAD-CSS-2443](tasks/CR-FE-DEAD-CSS-2443.md) | V1 | DONE | CR-FE-DEAD-CSS-2443 - the dead CSS of 06:DEAD-1 (review wave 3B, step FE-8) | — |
| [CR-FE-GATES-ENFORCE-2442](tasks/CR-FE-GATES-ENFORCE-2442.md) | V1 | DONE | CR-FE-GATES-ENFORCE-2442 - the frontend static checks become blocking (review wave 3B, step FE-6) | — |
| [CR-FE-LOGEXPORT-TARIFF-EN-2440](tasks/CR-FE-LOGEXPORT-TARIFF-EN-2440.md) | V1 | DONE | CR-FE-LOGEXPORT-TARIFF-EN-2440 - redacted log export UI and English tariff names (2.44.0 frontend follow-ups) | — |
| [CR-FE-NITS-2442](tasks/CR-FE-NITS-2442.md) | V1 | DONE | CR-FE-NITS-2442: Code-review batch 16.11, wave 3B, frontend chain step FE-4. Contract: the FE-4 row of private/code-review-2026-11-13/MASTER_PLAN.md section 3.5 (named there pilot/CR-FE-NITS-2436), findings 06:NOOP-1, 06:STORE-1, 06:RTL-1, ... | — |
| [CR-FE-PROMISES-2442](tasks/CR-FE-PROMISES-2442.md) | V1 | DONE | CR-FE-PROMISES-2442 - the 27 baselined ESLint reports are fixed (review wave 3B, step FE-7) | — |
| [CR-FE-SMALL-2440](tasks/CR-FE-SMALL-2440.md) | V1 | DONE | CR-FE-SMALL-2440 - six small frontend / documentation rows for 2.44.0 | — |
| [CR-FE-TYPES-2443](tasks/CR-FE-TYPES-2443.md) | V1 | DONE | CR-FE-TYPES-2443 - ticket files read declared API fields instead of casts | — |
| [CR-FLOORMAP-STATE-2440](tasks/CR-FLOORMAP-STATE-2440.md) | V1 | DONE | CR-FLOORMAP-STATE-2440 - the live floor map: stale answers, another floor in the same element, small state defects | — |
| [CR-FORMAT-2440](tasks/CR-FORMAT-2440.md) | V1 | DONE | CR-FORMAT-2440: Code-review batch 16.11, frontend wave 2. Contract: the pilot/CR-FORMAT-2436 row of private/code-review-2026-11-13/MASTER_PLAN.md (finding 08:F10). Base: origin/release/2437-train (2.43.7 train). | — |
| [CR-G1-HOME-AREA-2440](tasks/CR-G1-HOME-AREA-2440.md) | V1 | DONE | CR-G1-HOME-AREA-2440 - home and area screens: memoisation, render side effects, shared pieces | — |
| [CR-GLASS-HELPER-2442](tasks/CR-GLASS-HELPER-2442.md) | V1 | DONE | CR-GLASS-HELPER-2442: Code-review batch 16.11, wave 3B, frontend chain step FE-2. Contract: the FE-2 row of private/code-review-2026-11-13/MASTER_PLAN.md section 3.5 (named there pilot/CR-GLASS-HELPER-2436), finding 08:F13. Base: ... | — |
| [CR-GO2RTC-OWNED-2438](tasks/CR-GO2RTC-OWNED-2438.md) | V1 | DONE | CR-GO2RTC-OWNED-2438 - one "owned streams" rule for go2rtc | — |
| [CR-HA-CLIENT-2438](tasks/CR-HA-CLIENT-2438.md) | V1 | DONE | CR-HA-CLIENT-2438 - kept-alive Home Assistant REST client, one bridge status mapping, no body in bridge errors, two event-loop fixes | — |
| [CR-HA-WORDING-2443](tasks/CR-HA-WORDING-2443.md) | V1 | DONE | CR-HA-WORDING-2443: no platform name outside Settings (guard), console wording, the diagnostics site-location text | — |
| [CR-HEALTH-POLLERS-2440](tasks/CR-HEALTH-POLLERS-2440.md) | V1 | DONE | CR-HEALTH-POLLERS-2440: Code-review batch 16.11, wave 3A (backend). Plan row pilot/CR-HEALTH-POLLERS-2436 in private/code-review-2026-11-13/MASTER_PLAN.md; findings 03:F11, 03:F13, 03:F14, 03:F21, 03:F25 (cameras text). Base: ... | — |
| [CR-HOME-LAZY-2440](tasks/CR-HOME-LAZY-2440.md) | V1 | DONE | CR-HOME-LAZY-2440 - the home screen's on-demand parts out of the entry chunk (review 06:BUNDLE-1 home side, 07:F4 d) | — |
| [CR-I18N-API-2442](tasks/CR-I18N-API-2442.md) | V1 | DONE | CR-I18N-API-2442 - the texts built in the frontend api layer go through tr() | — |
| [CR-I18N-CAL-ELEC-2441](tasks/CR-I18N-CAL-ELEC-2441.md) | V1 | DONE | CR-I18N-CAL-ELEC-2441 - calendars and electricity: the completion pass, a completeness spec and a lint spec | — |
| [CR-I18N-COMBINED-2441](tasks/CR-I18N-COMBINED-2441.md) | V1 | DONE | CR-I18N-COMBINED-2441 - all translation work on one branch, one entry check | — |
| [CR-I18N-COMBINED-B-2442](tasks/CR-I18N-COMBINED-B-2442.md) | V1 | DONE | CR-I18N-COMBINED-B-2442 - the two -2442 translation branches as one | — |
| [CR-I18N-COMBINED-C-2442](tasks/CR-I18N-COMBINED-C-2442.md) | V1 | DONE | CR-I18N-COMBINED-C-2442 - durations/units + typed confirmation words, one entry check | — |
| [CR-I18N-CONFIRM-WORDS-2442](tasks/CR-I18N-CONFIRM-WORDS-2442.md) | V1 | DONE | CR-I18N-CONFIRM-WORDS-2442 - the typed confirmation words: Hebrew or the fixed English word | — |
| [CR-I18N-CORE-2441](tasks/CR-I18N-CORE-2441.md) | V1 | DONE | CR-I18N-CORE-2441 - the shared i18n helper: already on the base; verified, guard tightened | — |
| [CR-I18N-DATES-2442](tasks/CR-I18N-DATES-2442.md) | V1 | DONE | CR-I18N-DATES-2442 - dates, times, numbers and time words follow the interface language | — |
| [CR-I18N-ELECTRICITY-2443](tasks/CR-I18N-ELECTRICITY-2443.md) | V1 | DONE | CR-I18N-ELECTRICITY-2443 - electricity: the remainder of the i18n row (08:F11) and the shared customer form (08:F25) | — |
| [CR-I18N-HOME-2441](tasks/CR-I18N-HOME-2441.md) | V1 | DONE | CR-I18N-HOME-2441 - the home interface's texts on the shared i18n core | — |
| [CR-I18N-LAZY-LANG-2443](tasks/CR-I18N-LAZY-LANG-2443.md) | V1 | DONE | CR-I18N-LAZY-LANG-2443 - language packs: English / Arabic / Russian load only for a page in that language | — |
| [CR-I18N-MAP-WIZARD-2441](tasks/CR-I18N-MAP-WIZARD-2441.md) | V1 | DONE | CR-I18N-MAP-WIZARD-2441: Two rows of private/code-review-2026-11-13/MASTER_PLAN.md, one commit set each, on one branch: | — |
| [CR-I18N-UNITS-2442](tasks/CR-I18N-UNITS-2442.md) | V1 | DONE | CR-I18N-UNITS-2442 - durations, units and weekday letters follow the interface language | — |
| [CR-ICONS-PALETTE-2440](tasks/CR-ICONS-PALETTE-2440.md) | V1 | DONE | CR-ICONS-PALETTE-2440: Code-review batch 16.11, frontend wave 2. Contract: the pilot/CR-ICONS-PALETTE-2436 row of private/code-review-2026-11-13/MASTER_PLAN.md (D15 = 08:F08 + 07:F22, and 08:F12 step 1). Base: origin/release/2437-train (2.43.7 train). | — |
| [CR-INITIALS-2443](tasks/CR-INITIALS-2443.md) | V1 | DONE | CR-INITIALS-2443 - one initials rule on every avatar | — |
| [CR-INTERCOM-SHARED-2440](tasks/CR-INTERCOM-SHARED-2440.md) | V1 | DONE | CR-INTERCOM-SHARED-2440: Code-review batch 16.11, wave 3A (backend). Plan row pilot/CR-INTERCOM-SHARED-2436 in private/code-review-2026-11-13/MASTER_PLAN.md; findings 02:P2-6 and 02:P3-3 (the listen pump part). Base: origin/pilot/CR-WAVE2-COMBINED-2439 ... | — |
| [CR-INV-EVENTS-2440](tasks/CR-INV-EVENTS-2440.md) | V1 | DONE | CR-INV-EVENTS-2440 - stale answers and push filtering in the event centre, the event page and the case page | — |
| [CR-INV-PLAYBACK-2440](tasks/CR-INV-PLAYBACK-2440.md) | V1 | DONE | CR-INV-PLAYBACK-2440 - playback and history map: stale answers, per-tick work, the retry bound | — |
| [CR-JANITOR-REGISTRY-2438](tasks/CR-JANITOR-REGISTRY-2438.md) | V1 | DONE | CR-JANITOR-REGISTRY-2438 - the housekeeping pass as a registry | — |
| [CR-LIVE-SOCKET-CAPS-2440](tasks/CR-LIVE-SOCKET-CAPS-2440.md) | V1 | DONE | CR-LIVE-SOCKET-CAPS-2440: Code-review batch 16.11, wave 3A (backend). Plan row pilot/CR-LIVE-SOCKET-CAPS-2436 in private/code-review-2026-11-13/MASTER_PLAN.md; findings 03:F07, 03:F19, 03:F23. Base: origin/pilot/CR-WAVE2-COMBINED-2439 (97080bbc4). | — |
| [CR-LOCAL-ID-SWITCH-2442](tasks/CR-LOCAL-ID-SWITCH-2442.md) | V1 | DONE | CR-LOCAL-ID-SWITCH-2442 - the Arx-users switch on its own tab | — |
| [CR-LOCAL-USER-CREATE-2438](tasks/CR-LOCAL-USER-CREATE-2438.md) | V1 | DONE | CR-LOCAL-USER-CREATE-2438 - Arx users: the create form sends, and the administrator sets the password | — |
| [CR-MAIN-ROUTERS-TABLE-2440](tasks/CR-MAIN-ROUTERS-TABLE-2440.md) | V1 | DONE | CR-MAIN-ROUTERS-TABLE-2440 - the routers as an ordered table, the start-up steps in their own module, a lifespan | — |
| [CR-MAIN-RUNTIME-2438](tasks/CR-MAIN-RUNTIME-2438.md) | V1 | DONE | CR-MAIN-RUNTIME-2438 - request path and shutdown safety in main.py | — |
| [CR-MAP-NUM-PRESS-2440](tasks/CR-MAP-NUM-PRESS-2440.md) | V1 | DONE | CR-MAP-NUM-PRESS-2440 - one set of map number helpers, one long-press controller | — |
| [CR-MAP-SHARED-2440](tasks/CR-MAP-SHARED-2440.md) | V1 | DONE | CR-MAP-SHARED-2440 - one definition for the pieces the three floor screens wrote two or three times | — |
| [CR-MODAL-STACK-2441](tasks/CR-MODAL-STACK-2441.md) | V1 | DONE | CR-MODAL-STACK-2441 - one stack for the dialog, the modal drawer and the sheet | — |
| [CR-MODAL-STACK-B-2442](tasks/CR-MODAL-STACK-B-2442.md) | V1 | DONE | CR-MODAL-STACK-B-2442 - the hand-built dialogs join the shared modal stack | — |
| [CR-MULTIMEDIA-BASE-2440](tasks/CR-MULTIMEDIA-BASE-2440.md) | V1 | REVIEW | CR-MULTIMEDIA-BASE-2440 - one base for the three multimedia screens | — |
| [CR-NOSCROLL-LISTS-2443](tasks/CR-NOSCROLL-LISTS-2443.md) | V1 | DONE | CR-NOSCROLL-LISTS-2443: measure the scroll candidates first; page the one that still overflows (the maintenance reminder log) | — |
| [CR-NVR-GUARD-2438](tasks/CR-NVR-GUARD-2438.md) | V1 | DONE | CR-NVR-GUARD-2438 - one guard for the recorder's "allow settings changes" switch | — |
| [CR-PATH-CONFINE-2438](tasks/CR-PATH-CONFINE-2438.md) | V1 | DONE | CR-PATH-CONFINE-2438 - one containment rule, one folder per stored file column | — |
| [CR-PDF-CHILD-2440](tasks/CR-PDF-CHILD-2440.md) | V1 | DONE | CR-PDF-CHILD-2440: Code-review batch 16.11, wave 3A (backend). Plan row pilot/CR-PDF-CHILD-2436 in private/code-review-2026-11-13/MASTER_PLAN.md; finding 04:F11. Base: origin/pilot/CR-WAVE2-COMBINED-2439 (97080bbc4). | — |
| [CR-PERSON-PROJECTION-2440](tasks/CR-PERSON-PROJECTION-2440.md) | V1 | DONE | CR-PERSON-PROJECTION-2440: Code-review batch 16.11, wave 3A (backend). Plan row pilot/CR-PERSON-PROJECTION-2436 in private/code-review-2026-11-13/MASTER_PLAN.md; finding 02:P2-7. Base: origin/pilot/CR-WAVE2-COMBINED-2439 (4e52e5e4a). Risk in the plan: ... | — |
| [CR-PLAN-CANVAS-DRAG-2440](tasks/CR-PLAN-CANVAS-DRAG-2440.md) | V1 | DONE | CR-PLAN-CANVAS-DRAG-2440 - one pointer-drag session for the plan canvas; a cancelled drag no longer commits | — |
| [CR-POLL-FEATURES-2439](tasks/CR-POLL-FEATURES-2439.md) | V1 | DONE | CR-POLL-FEATURES-2439 - the feature modules' hand-rolled polls moved onto the shared PollController | — |
| [CR-POLL-SCREENS-B-2440](tasks/CR-POLL-SCREENS-B-2440.md) | V1 | DONE | CR-POLL-SCREENS-B-2440 - the shared poll for the screens AUDIT30 held, the wall's timer leak, the alarm's read order | — |
| [CR-PUBLIC-FRAME-2440](tasks/CR-PUBLIC-FRAME-2440.md) | V1 | DONE | CR-PUBLIC-FRAME-2440 - one page frame for the public ticket page and the public RFQ page (review 08:F16) | — |
| [CR-PYFLAKES-ENFORCE-2442](tasks/CR-PYFLAKES-ENFORCE-2442.md) | V1 | DONE | CR-PYFLAKES-ENFORCE-2442 - backend pyflakes findings cleared, the ruff lane becomes blocking (chain step BE-3) | — |
| [CR-RBAC-EVAL-2438](tasks/CR-RBAC-EVAL-2438.md) | V1 | DONE | CR-RBAC-EVAL-2438 - deleted places grant nothing; one "active user"; the single-signer award | — |
| [CR-READCONN-B-2440](tasks/CR-READCONN-B-2440.md) | V1 | DONE | CR-READCONN-B-2440 - the rest of the GET routes off the write lock | — |
| [CR-REDACT-2440](tasks/CR-REDACT-2440.md) | V1 | DONE | CR-REDACT-2440 - one home for the redaction helpers | — |
| [CR-ROUTER-COMMON-2438](tasks/CR-ROUTER-COMMON-2438.md) | V1 | DONE | CR-ROUTER-COMMON-2438 - one copy of the router request helpers (routers/_common.py) | — |
| [CR-ROUTER-COMMON-TAIL-2442](tasks/CR-ROUTER-COMMON-TAIL-2442.md) | V1 | DONE | CR-ROUTER-COMMON-TAIL-2442 - the routers wave 2 skipped take the shared request helpers; the last one-key setting readers; the held GET routes | — |
| [CR-SCHEMA-PROBES-2440](tasks/CR-SCHEMA-PROBES-2440.md) | V1 | DONE | CR-SCHEMA-PROBES-2440 - run-time schema probes outside tickets move to the cached helper | — |
| [CR-SECRET-FILES-2438](tasks/CR-SECRET-FILES-2438.md) | V1 | DONE | CR-SECRET-FILES-2438 - one write sequence for every secret file | — |
| [CR-SENDER-WORKER-2440](tasks/CR-SENDER-WORKER-2440.md) | V1 | DONE | CR-SENDER-WORKER-2440: Code-review batch 16.11, wave 3A (backend). Plan row pilot/CR-SENDER-WORKER-2436 in private/code-review-2026-11-13/MASTER_PLAN.md; findings 04:F10 and 04:F27 (these files). Base: origin/pilot/CR-WAVE2-COMBINED-2439 (97080bbc4). ... | — |
| [CR-SESSION-CACHE-2438](tasks/CR-SESSION-CACHE-2438.md) | V1 | DONE | CR-SESSION-CACHE-2438 - one session cache for the local and app stores, revoked keys refused by a late put, lease-hook failures logged | — |
| [CR-SETTING-CALLERS-2440](tasks/CR-SETTING-CALLERS-2440.md) | V1 | DONE | CR-SETTING-CALLERS-2440 - one-key readers use setting_value; the alert listener keeps the zone for 5 s | — |
| [CR-SETTINGS-PATCH-A-2440](tasks/CR-SETTINGS-PATCH-A-2440.md) | V1 | DONE | CR-SETTINGS-PATCH-A-2440 - PATCH /settings checks move to routers/settings_patch (first half) | — |
| [CR-SETTINGS-PATCH-B-2440](tasks/CR-SETTINGS-PATCH-B-2440.md) | V1 | DONE | CR-SETTINGS-PATCH-B-2440 - the rest of PATCH /settings runs from routers/settings_patch (second half) | — |
| [CR-SHELL-EXTRACT-2440](tasks/CR-SHELL-EXTRACT-2440.md) | V1 | DONE | CR-SHELL-EXTRACT-2440 - the shell's notification wiring as a controller; router.ts comment | — |
| [CR-SHELL-TIMERS-2439](tasks/CR-SHELL-TIMERS-2439.md) | V1 | DONE | CR-SHELL-TIMERS-2439 - the shell's timers and the component polls under one rule | — |
| [CR-SOCKETS-2439](tasks/CR-SOCKETS-2439.md) | V1 | DONE | CR-SOCKETS-2439 - the remaining hand-written sockets on the shared reconnecting socket | — |
| [CR-SPLIT-ACCESS-2440](tasks/CR-SPLIT-ACCESS-2440.md) | V1 | DONE | CR-SPLIT-ACCESS-2440 - routers/access.py split: a service module and five route modules | — |
| [CR-SPLIT-ACCESS-CONTROL-2440](tasks/CR-SPLIT-ACCESS-CONTROL-2440.md) | V1 | DONE | CR-SPLIT-ACCESS-CONTROL-2440 - routers/access_control.py split along its section comments | — |
| [CR-SPLIT-TICKETS-ADMIN-2440](tasks/CR-SPLIT-TICKETS-ADMIN-2440.md) | V1 | DONE | CR-SPLIT-TICKETS-ADMIN-2440 - routers/tickets_admin.py split along its section comments | — |
| [CR-STRUCT-CSS-SPLIT-2442](tasks/CR-STRUCT-CSS-SPLIT-2442.md) | V1 | DONE | CR-STRUCT-CSS-SPLIT-2442: Code-review batch 16.11, wave 3B, frontend chain step FE-3. Contract: the FE-3 row of private/code-review-2026-11-13/MASTER_PLAN.md section 3.5 (named there pilot/CR-STRUCT-CSS-SPLIT-2436), finding 06:STRUCT-1 step 1. Base: ... | — |
| [CR-SYNC-GATE-2438](tasks/CR-SYNC-GATE-2438.md) | V1 | DONE | CR-SYNC-GATE-2438 - the write-gate wait leaves the shared thread pool | — |
| [CR-TEST-SUPPORT-2440](tasks/CR-TEST-SUPPORT-2440.md) | V1 | DONE | CR-TEST-SUPPORT-2440 - shared test helpers, one per-test reset, clock tests without sleeps | — |
| [CR-TIMEUTIL-2438](tasks/CR-TIMEUTIL-2438.md) | V1 | DONE | CR-TIMEUTIL-2438 - one home for the UTC ISO text and the installation's time zone | — |
| [CR-TK-CATALOGUE-2440](tasks/CR-TK-CATALOGUE-2440.md) | V1 | DONE | CR-TK-CATALOGUE-2440 - one implementation of the tickets text catalogues (review 08:F07) | — |
| [CR-TK-EXCEPT-LOG-2440](tasks/CR-TK-EXCEPT-LOG-2440.md) | V1 | DONE | CR-TK-EXCEPT-LOG-2440: Code review 2026-11-13, wave 3A backend. Finding 01:F-11 (broad handlers that return a default without logging). Plan row: pilot/CR-TK-EXCEPT-LOG-2436 in private/code-review-2026-11-13/MASTER_PLAN.md. Base: ... | — |
| [CR-TK-MONEY-UTILS-2440](tasks/CR-TK-MONEY-UTILS-2440.md) | V1 | DONE | CR-TK-MONEY-UTILS-2440: Code review 2026-11-13, wave 3A backend. Finding 01:F-15 (validation and small utilities copied between the money modules). Plan row: pilot/CR-TK-MONEY-UTILS-2436 in private/code-review-2026-11-13/MASTER_PLAN.md. Base: ... | — |
| [CR-TK-OUTBOX-FILTER-2440](tasks/CR-TK-OUTBOX-FILTER-2440.md) | V1 | DONE | CR-TK-OUTBOX-FILTER-2440: Code review 2026-11-13, wave 3A backend. Findings 01:F-16 (the outbox filters open rows in Python) and 01:F-22 (the outbox line only). Plan row: pilot/CR-TK-OUTBOX-FILTER-2436 in private/code-review-2026-11-13/MASTER_PLAN.md. ... | — |
| [CR-TK-ROUTER-COMMON-2438](tasks/CR-TK-ROUTER-COMMON-2438.md) | V1 | DONE | CR-TK-ROUTER-COMMON-2438 - the tickets routers' shared helpers, batched name reads, one settings read per request, T4 in tickets | — |
| [CR-TK-SQL-2440](tasks/CR-TK-SQL-2440.md) | V1 | DONE | CR-TK-SQL-2440: Code review 2026-11-13, wave 3A backend. Findings 01:F-14 (store-layer helpers and query builders copied) and 01:F-10 (run-time schema probes and "old database" shims). Plan row: pilot/CR-TK-SQL-2436 in ... | — |
| [CR-TK-TIMEUTIL-2438](tasks/CR-TK-TIMEUTIL-2438.md) | V1 | DONE | CR-TK-TIMEUTIL-2438 - one module for the tickets time helpers | — |
| [CR-TOKENS-UNDEFINED-2443](tasks/CR-TOKENS-UNDEFINED-2443.md) | V1 | DONE | CR-TOKENS-UNDEFINED-2443 - no var(--sw-*) names an undefined property; one keyboard row in investigate-search | — |
| [CR-TSCONFIG-SPLIT-2443](tasks/CR-TSCONFIG-SPLIT-2443.md) | V1 | DONE | CR-TSCONFIG-SPLIT-2443 - the type check is split into three programs, the gate runs all of them | — |
| [CR-TV-FONTS-ESCAPE-2443](tasks/CR-TV-FONTS-ESCAPE-2443.md) | V1 | DONE | CR-TV-FONTS-ESCAPE-2443 - TV board: escape every feed value (08:F05), lobby fonts per style family (08:F04) | — |
| [CR-UI-CONTROLLERS-2440](tasks/CR-UI-CONTROLLERS-2440.md) | V1 | DONE | CR-UI-CONTROLLERS-2440: Code-review batch 16.11, frontend wave 2. Contract: the pilot/CR-UI-CONTROLLERS-2436 row of private/code-review-2026-11-13/MASTER_PLAN.md (findings 07:F12 controller, helper of D12, component half of D14 / 07:F17). Base: ... | — |
| [CR-UI-POLISH-2443](tasks/CR-UI-POLISH-2443.md) | V1 | DONE | CR-UI-POLISH-2443 - three small UI polish items for 2.43.9 | — |
| [CR-W2-FOLLOWUPS-2441](tasks/CR-W2-FOLLOWUPS-2441.md) | V1 | DONE | CR-W2-FOLLOWUPS-2441 - the backend follow-ups of code-review wave 2 | — |
| [CR-W3-BE-COMBINED-2441](tasks/CR-W3-BE-COMBINED-2441.md) | V1 | DONE | CR-W3-BE-COMBINED-2441 - the wave-3A backend code-review branches in one branch, one entry check | — |
| [CR-W3-FE-COMBINED-2441](tasks/CR-W3-FE-COMBINED-2441.md) | V1 | DONE | CR-W3-FE-COMBINED-2441 - the frontend side of the code-review batch -2440 on one branch | — |
| [CR-W3B-BE-COMBINED-2443](tasks/CR-W3B-BE-COMBINED-2443.md) | V1 | DONE | CR-W3B-BE-COMBINED-2443 - the wave-3B backend chain (BE-1..BE-4) on the 2.43.8 train, for 2.43.9 | — |
| [CR-W3B-FE-COMBINED-2443](tasks/CR-W3B-FE-COMBINED-2443.md) | V1 | DONE | CR-W3B-FE-COMBINED-2443 - the wave 3B frontend chain on the 2.43.8 train | — |
| [CR-WATER-CUSTOMER-FORM-2440](tasks/CR-WATER-CUSTOMER-FORM-2440.md) | V1 | DONE | CR-WATER-CUSTOMER-FORM-2440 - one customer form for the water and the electricity customer cards | — |
| [CR-WAVE2-COMBINED-2439](tasks/CR-WAVE2-COMBINED-2439.md) | V1 | DONE | CR-WAVE2-COMBINED-2439 - the wave-2 code-review branches in one branch, one entry check | — |
| [CR-WISKEY-NOTIF-2443](tasks/CR-WISKEY-NOTIF-2443.md) | V1 | REVIEW | CR-WISKEY-NOTIF-2443 - people screen subscription, lookups and poll; notification settings section guard and mail draft | — |
| [CR-WK-LIMITS-2438](tasks/CR-WK-LIMITS-2438.md) | V1 | DONE | CR-WK-LIMITS-2438 - one shared class for the WisKey command limits, one answer reader | — |
| [DESIGN-RULEBOOK-2438](tasks/DESIGN-RULEBOOK-2438.md) | V1 | DONE | DESIGN-RULEBOOK-2438 - the authoritative design rulebook (documentation only) | — |
| [DIALOG-DRAWER-ONE-2439](tasks/DIALOG-DRAWER-ONE-2439.md) | V1 | REVIEW | DIALOG-DRAWER-ONE-2439 - one opaque dialog and one opaque drawer for the whole system | — |
| [DOMUS-DEFAULT-2439](tasks/DOMUS-DEFAULT-2439.md) | V1 | DONE | DOMUS-DEFAULT-2439 - Domus is the default skin; the selected chip is the strengthened light blue | — |
| [FE-WAVE2-COMBINED-2440](tasks/FE-WAVE2-COMBINED-2440.md) | V1 | DONE | FE-WAVE2-COMBINED-2440 - paging setting + frontend batch A, one combined entry check | — |
| [FIX-2438-REDS](tasks/FIX-2438-REDS.md) | V1 | DONE | FIX-2438-REDS: the two RED entry checks of 18.11 (LOCAL-USER-CREATE e26f001ec, DOMUS-DEFAULT 2771a0b90) | — |
| [FIX-CAMVF-FLAKE-2443](tasks/FIX-CAMVF-FLAKE-2443.md) | V1 | DONE | FIX-CAMVF-FLAKE-2443 - the live camera's shutter answers at once; the camera evidence spec fits its budget under load | — |
| [FIX-FLAKY-POLISH-WORKSTCASE-2439](tasks/FIX-FLAKY-POLISH-WORKSTCASE-2439.md) | V1 | DONE | FIX-FLAKY-POLISH-WORSTCASE-2439 - two specs that were FLAKY in both 2.43.8 release gates | — |
| [FIX-UNIT-PAGES-CONFIG-2440](tasks/FIX-UNIT-PAGES-CONFIG-2440.md) | V1 | DONE | FIX-UNIT-PAGES-CONFIG-2440 - the unit config recognises baseURL-relative page specs | — |
| [FLAKY-S12-FIX-2441](tasks/FLAKY-S12-FIX-2441.md) | V1 | DONE | FLAKY-S12-FIX-2441 - the cause of the flaky phone pixels of CR-036 S12 | — |
| [I18N-EN-SWITCH-2438](tasks/I18N-EN-SWITCH-2438.md) | V1 | DONE | I18N-EN-SWITCH-2438 - English interface and the Hebrew / English switch | — |
| [OWNER-R32-BACKEND-2438](tasks/OWNER-R32-BACKEND-2438.md) | V1 | DONE | OWNER-R32-BACKEND-2438 - owner round 32 backend decisions: generator alert roles (O1 a), RTSP passwords in the go2rtc log (Q-SEC-2), go-live permit texts (O9 a) | — |
| [PAGING-SETTING-2439](tasks/PAGING-SETTING-2439.md) | V1 | DONE | PAGING-SETTING-2439: the long-lists setting, one paging helper, the remaining scrolling lists paged | — |
| [PLAN3D-R32-ANSWERS-2438](tasks/PLAN3D-R32-ANSWERS-2438.md) | V1 | DONE | PLAN3D-R32-ANSWERS-2438 - the 3D map: the owner's round 32 answers (Q-MAP-1 .. Q-MAP-20) | — |
| [RELEASE-2438-TRAIN](tasks/RELEASE-2438-TRAIN.md) | V1 | DONE | RELEASE-2438-TRAIN: assembly of the 2.43.8 train (first part - the branches whose entry check is GREEN) | — |
| [RELEASE-2439-TRAIN](tasks/RELEASE-2439-TRAIN.md) | V1 | DONE | RELEASE-2439-TRAIN - the 2.43.9 train | — |
| [TEST-STABLE-2442](tasks/TEST-STABLE-2442.md) | V1 | DONE | TEST-STABLE-2442 - two test-stability fixes (the home calendar near midnight, the intercom cards' pixel wait) | — |
| [RELEASE-2440-TRAIN](tasks/RELEASE-2440-TRAIN.md) | V1 | DONE | RELEASE-2440-TRAIN - the 2.44.0 train (nine branches) and its release gate | — |
| [CR-FEED-BASE-2450](tasks/CR-FEED-BASE-2450.md) | V1 | DONE | HA feed base (code-review 02:P2-5): one base for the Home Assistant state feed consumers | — |
| [CR-ROUTER-SQL-2450](tasks/CR-ROUTER-SQL-2450.md) | V1 | DONE | SQL out of the remaining routers (code-review programme 3.6) | — |
| [CR-RESPONSE-MODELS-CONSUMPTION-2450](tasks/CR-RESPONSE-MODELS-CONSUMPTION-2450.md) | V1 | DONE | Response models and the generated client consumption (code-review 07:F8 step 2) | — |
| [CR-SHELL-EXTRACT-B-2450](tasks/CR-SHELL-EXTRACT-B-2450.md) | V1 | DONE | Shell extraction part B: further controllers out of the shell (sw-app.ts), after CR-SHELL-EXTRACT-2440 | — |
| [CR-CMP2-SELECTS-2450](tasks/CR-CMP2-SELECTS-2450.md) | V1 | DONE | CMP-2 step 2, the selects family (O13 a: family by family, new baselines) | — |
| [CR-BE-COMPLEXITY-2450](tasks/CR-BE-COMPLEXITY-2450.md) | V1 | DONE | Backend complexity extractions (code-review programme 3.6) | — |
| [T068-EDGE-2450](tasks/T068-EDGE-2450.md) | V1 | DONE | T068 edge cases of the soak and load work: disconnects and a full disk | — |
| [FLAKY-CAPTURE-SCREENSHOT-2490](tasks/FLAKY-CAPTURE-SCREENSHOT-2490.md) | V1 | DONE | Find and fix the intermittent "Unable to capture screenshot" failure in the UI test runs | — |
| [SHARED-CHECKBOX-2480](tasks/SHARED-CHECKBOX-2480.md) | V1 | DONE | Shared checkbox component for the checkboxes that remain checkboxes | — |
| [GEN-UNITS-FIELD-2490](tasks/GEN-UNITS-FIELD-2490.md) | V1 | DONE | Generator settings: units move from the field label into the field frame | — |
| [TICKETS-PAGING-2490](tasks/TICKETS-PAGING-2490.md) | V1 | DONE | Tickets table paging; case details stay a scrolling document | — |
| [DOOR-TECH-HOLD-FIX-2480](tasks/DOOR-TECH-HOLD-FIX-2480.md) | V1 | DONE | Door technician screen: hold buttons stay usable while the screen re-reads after a write | — |
| [HAND-SWITCH-2480](tasks/HAND-SWITCH-2480.md) | V1 | DONE | On/off checkboxes become switches (about 160 places in 80 files), including the terms (I agree) checkboxes | — |
| [HAND-SWITCH-HOME-PERSONAL-2490](tasks/HAND-SWITCH-HOME-PERSONAL-2490.md) | V1 | REVIEW | Switches in the home "personal" card, after the home panel edit | — |
| [PHONE-SKIP-DESKTOP-SHOTS-2490](tasks/PHONE-SKIP-DESKTOP-SHOTS-2490.md) | V1 | DONE | The phone test run skips desktop-size screenshots, file by file | — |
| [SOAK-14H-2490](tasks/SOAK-14H-2490.md) | V1 | BACKLOG | 14 hour soak on the test server after the 2.49.0 release checks | — |
| [LAB-V0-ROLE-2490](tasks/LAB-V0-ROLE-2490.md) | V1 | BLOCKED | Lab test account gets the lab system-admin role (owner action) | — |
| [LAB-V2-DRILLS-2490](tasks/LAB-V2-DRILLS-2490.md) | V1 | REVIEW | Disconnect drills a, b and c (V2) closed | — |
| [LAB-V3-SEEK-2490](tasks/LAB-V3-SEEK-2490.md) | V1 | BACKLOG | Recordings player seek measurement in the lab (V3) | — |
| [LAB-V4-FRIGATE-2490](tasks/LAB-V4-FRIGATE-2490.md) | V1 | BLOCKED | Frigate live test parts a and b (V4) | — |
| [LAB-V5-WISKEY-WRITE-2490](tasks/LAB-V5-WISKEY-WRITE-2490.md) | V1 | BACKLOG | Real WisKey write through the system, including a disabled test card (V5) | — |
| [LAB-V6-LOG-EXPORT-2490](tasks/LAB-V6-LOG-EXPORT-2490.md) | V1 | BACKLOG | Real log export and redaction check (V6) | — |
| [LAB-V7-ENGLISH-WALK-2490](tasks/LAB-V7-ENGLISH-WALK-2490.md) | V1 | BACKLOG | English UI walk in the lab (V7) | — |
| [MFA-STEPUP-TRAIN-2490](tasks/MFA-STEPUP-TRAIN-2490.md) | V3 | REVIEW | Two-factor authentication train: step-up before sensitive actions, recovery codes, passkeys, attestation | — |
| [MULTI-BUILDING-NEXT-2490](tasks/MULTI-BUILDING-NEXT-2490.md) | V1 | DONE | Multi-building next phase (safety first, then the home interface, then filtering and lobby) | MULTIBUILDING-HOME-2330 |
| [HOME-INTERFACE-NEXT-2490](tasks/HOME-INTERFACE-NEXT-2490.md) | V1 | REVIEW | Home interface next phase: rest screen, night mode, takeover, scenes, favourites | — |
| [NATIVE-SELECT-B-2480](tasks/NATIVE-SELECT-B-2480.md) | V1 | BLOCKED | Remaining 241 selects moved to the shared field in design-stripping mode (dropped) | — |
| [COLOR-LITERAL-A-2480](tasks/COLOR-LITERAL-A-2480.md) | V1 | DONE | Colour-literal ratchet A: device palettes file out of the count; shared video text-shadow colour variable now | — |
| [COLOR-LITERAL-B-2480](tasks/COLOR-LITERAL-B-2480.md) | V1 | DONE | Colour-literal ratchet B: skip the module palette tables (about 830 colours) | — |
| [I18N-DEFAULT-NAMES-2490](tasks/I18N-DEFAULT-NAMES-2490.md) | V1 | DONE | English: default names saved on the server (such as "(copy)") are translated at creation | — |
| [I18N-SETTINGS-KEYWORDS-2490](tasks/I18N-SETTINGS-KEYWORDS-2490.md) | V1 | DONE | English: add English search keywords to the settings search | — |
| [RELEASE-2480-TRAIN](tasks/RELEASE-2480-TRAIN.md) | V1 | DONE | RELEASE-2480-TRAIN - the 2.48.0 train and its release | — |
| [RELEASE-2490-TRAIN](tasks/RELEASE-2490-TRAIN.md) | V1 | DONE | RELEASE-2490-TRAIN - the 2.49.0 train | — |
| [ADR019-STEP0-2500](tasks/ADR019-STEP0-2500.md) | V1 | DONE | ADR-019 Step 0: error envelope contract and reader (wire/errors.py, field_error(), fieldsOf/problemsOf, additive RequestValidationError fields) | — |
| [ADR019-L14-OBSERVE-2500](tasks/ADR019-L14-OBSERVE-2500.md) | V1 | DONE | ADR-019 L14 step 1: observing base model and SW_REQUEST_STRICT=1 in the backend test settings | — |
| [I18N-EN-2490](tasks/I18N-EN-2490.md) | V1 | DONE | English completeness report and the first module pass (owner O5) | — |
| [I18N-BACKEND-2490](tasks/I18N-BACKEND-2490.md) | V1 | DONE | Server texts in the user's interface language (setup wizard, readiness, error envelope) | — |
| [NOTICE-WIRE-DRIFT-2490](tasks/NOTICE-WIRE-DRIFT-2490.md) | V1 | DONE | Notice board union answers no longer log a false contract drift | — |
| [REVIEW-2490-FIXES-2500](tasks/REVIEW-2490-FIXES-2500.md) | V1 | DONE | The three findings of the 2.49.0 review, fixed for 2.50 | — |
| [ADR019-FAMILY2-2500](tasks/ADR019-FAMILY2-2500.md) | V1 | DONE | ADR-019 Step 1 family 2: presence and mobile field-error envelope | — |
| [DOCS-GUIDE-REFRESH-2500](tasks/DOCS-GUIDE-REFRESH-2500.md) | V1 | REVIEW | User documentation brought up to 2.40.0 .. 2.48.0 and the 2.49.0 train | — |
| [DOOR-PREVIEW-I18N-2500](tasks/DOOR-PREVIEW-I18N-2500.md) | V1 | DONE | The door hand-over preview in the reader's language | — |
| [HAND-SWITCH-HOME-EDIT-2500](tasks/HAND-SWITCH-HOME-EDIT-2500.md) | V1 | REVIEW | The home editor's widget on / off choices are the compact switch | — |
| [NOTICE-NEWS-EMPTY-2500](tasks/NOTICE-NEWS-EMPTY-2500.md) | V1 | DONE | No silent empty news on a notice board | — |
| [NOTICE-NEWS-FEEDS-2500](tasks/NOTICE-NEWS-FEEDS-2500.md) | V1 | DONE | Notice board news feeds: compressed bodies, the Calcalist address, source health | — |
| [RELEASE-2500-TRAIN](tasks/RELEASE-2500-TRAIN.md) | V1 | DONE | RELEASE-2500-TRAIN - the 2.50.0 train and its release | — |
| [DOOR-BLOCKS-I18N-2510](tasks/DOOR-BLOCKS-I18N-2510.md) | V1 | DONE | The door blocks screen and the run guard in the reader's language | — |
| [DOOR-WINDOW-TERM-2510](tasks/DOOR-WINDOW-TERM-2510.md) | V1 | DONE | 'Door window' in the role, permission and notification English | — |
| [ADR019-FAMILY3-2510](tasks/ADR019-FAMILY3-2510.md) | V1 | DONE | ADR-019 Step 1 family 3: NVR, recorders, connection, camera, device layouts and wall | — |
| [RESPONSE-MODELS-E-2500](tasks/RESPONSE-MODELS-E-2500.md) | V1 | DONE | Response-model ratchet, ExactModel and response models for the next routers (RESPONSE-MODELS-E-2480 on v2.48.0) | — |
| [RELEASE-2510-TRAIN](tasks/RELEASE-2510-TRAIN.md) | V1 | DONE | RELEASE-2510-TRAIN - the 2.51.0 train (the second-factor release) | — |
| [WISKEY-RESYNC-2520](tasks/WISKEY-RESYNC-2520.md) | V1 | REVIEW | WisKey resync reply (24.11): Arx adoption plan and slice 1 (system/status_v1, jobs/status_v1) | — |
| [WISKEY-R2-2520](tasks/WISKEY-R2-2520.md) | V1 | REVIEW | WisKey system status page UI ('מערכת האינטרקום'), row R2 | — |
| [WISKEY-R3-2520](tasks/WISKEY-R3-2520.md) | V1 | REVIEW | stations/relay_inventory_v1 as a read-only consumer (row R3, WISKEY-RELAY-INV-2520) | — |
| [WISKEY-R4-2520](tasks/WISKEY-R4-2520.md) | V1 | REVIEW | sync/station_v1 with a request id (row R4, master id B7) | — |
| [WISKEY-R5-2520](tasks/WISKEY-R5-2520.md) | V1 | REVIEW | Listen gate on the last negotiated signed discovery (row R5, WisKey C4) | — |
| [WISKEY-R6-2520](tasks/WISKEY-R6-2520.md) | V1 | REVIEW | B8 visits/record_external_v1 on WisKey rc.19 external-visits-v1 (row R6) | — |
| [WISKEY-R7-2520](tasks/WISKEY-R7-2520.md) | V1 | REVIEW | Direct transport v2 with kid and direct/pairing_status_v2 (row R7, WISKEY-DIRECT-V2-2520) | — |
| [WISKEY-BRIDGE-KEYSET-2520](tasks/WISKEY-BRIDGE-KEYSET-2520.md) | V1 | REVIEW | Bridge 0.10.9: smplwise_bridge.native_keyset, the key-set binding WisKey direct v2 needs | — |
| [DESIGN-LITERALS-2510](tasks/DESIGN-LITERALS-2510.md) | V1 | REVIEW | Tokenise the 2.50 train's design literals; the wizard 'same for all' is a switch | — |
| [MFA-REVIEW-DOCS-2520](tasks/MFA-REVIEW-DOCS-2520.md) | V1 | REVIEW | Security review and documentation of the second factor shipped in 2.49-2.51 (slice 12) | — |
| [MFA-HA-PASSKEY-2520](tasks/MFA-HA-PASSKEY-2520.md) | V1 | REVIEW | Passkey sign-in for users who come in through the home-system identity | — |
| [I18N-REST-2520](tasks/I18N-REST-2520.md) | V1 | REVIEW | The remaining translations: frontend literals, server refusal texts, notification titles | — |
| [WISKEY-R8-2520](tasks/WISKEY-R8-2520.md) | V1 | REVIEW | Manual service grant v3: the READ, the v3 write contract, explicit path selection (row R8) | — |
| [WISKEY-SCHED-READS-2520](tasks/WISKEY-SCHED-READS-2520.md) | V1 | REVIEW | WisKey's signed schedule inspection jobs (wiskey-schedule-reads.v1), adopted explicitly | — |
| [ADR019-FAMILY45-2520](tasks/ADR019-FAMILY45-2520.md) | V1 | REVIEW | ADR-019 Step 1 families 4 and 5: canonical field keys (tickets, messaging, notifications, access control / WisKey) | — |
| [ADR019-FAMILY678-2520](tasks/ADR019-FAMILY678-2520.md) | V1 | REVIEW | ADR-019 Step 1 families 6, 7 and 8 | — |
| [FLAKY-FIX-2520](tasks/FLAKY-FIX-2520.md) | V1 | REVIEW | Flaky fixes: dialog texts never fade below contrast; a refused revoke keeps its reason | — |
| [MFA-FACTOR-HARDEN-2520](tasks/MFA-FACTOR-HARDEN-2520.md) | V1 | REVIEW | Second factor hardening after the 2.51 review (owner 25.11: N-1, N-5, N-6) | — |
| [MULTI-BUILDING-FILTER-2520](tasks/MULTI-BUILDING-FILTER-2520.md) | V1 | REVIEW | Multi-building filter follow-up: the filter setting names the home interface lists; phone building control row | — |
| [GEN-UNITS-FIELD-2520](tasks/GEN-UNITS-FIELD-2520.md) | V1 | REVIEW | Generator routing: minute fields carry their unit inside the frame | — |
| [RELEASE-2520-TRAIN](tasks/RELEASE-2520-TRAIN.md) | V1 | DONE | RELEASE-2520-TRAIN - the 2.52.0 train | — |
| [NOTIFY-RECIPIENT-LANG-2520](tasks/NOTIFY-RECIPIENT-LANG-2520.md) | V1 | REVIEW | Notifications go out in each recipient's language | — |
| [ADR019-L14-STRICT-F123-2520](tasks/ADR019-L14-STRICT-F123-2520.md) | V1 | REVIEW | Web-UI request bodies extra=forbid, families 1-3 (ADR-019 L14) | — |
| [STARTING-STYLE-AUDIT-2520](tasks/STARTING-STYLE-AUDIT-2520.md) | V1 | REVIEW | Every @starting-style entrance audited for the two sw-dialog faults | — |
| [MFA-PASSKEY-ADMIN-REMOVE-2520](tasks/MFA-PASSKEY-ADMIN-REMOVE-2520.md) | V1 | REVIEW | An administrator's removal of an Arx-only identity's passkey meets the factor reset's rules | — |
| [MFA-RESET-CHANNEL-UI-2520](tasks/MFA-RESET-CHANNEL-UI-2520.md) | V1 | REVIEW | The reset channel on the second-factor tab; step-up dialog wording; a passkey as the enrolment | — |
| [NOTIFY-LANG-SENDERS-2520](tasks/NOTIFY-LANG-SENDERS-2520.md) | V1 | REVIEW | The senders around the notification pipeline speak the recipient's language | — |
| [I18N-RUNTIME-ERRORS-2520](tasks/I18N-RUNTIME-ERRORS-2520.md) | V1 | REVIEW | Run-time refusal texts in English; the service worker's own words in the user's language | — |
| [WISKEY-STATUS-I18N-2520](tasks/WISKEY-STATUS-I18N-2520.md) | V1 | REVIEW | 'מצב WisKey' in the page language | — |
| [WISKEY-VISITS-ENDED-FILTER-2520](tasks/WISKEY-VISITS-ENDED-FILTER-2520.md) | V1 | REVIEW | The visit list's ended status filter, offered only when WisKey supports it | — |
| [GEN-SENSOR-NAMES-EN-2520](tasks/GEN-SENSOR-NAMES-EN-2520.md) | V1 | REVIEW | Generator sensor names in English (server) and in the page language (routing + sensor mapping) | — |
| [WISKEY-NOFALLBACK-FIX-2520](tasks/WISKEY-NOFALLBACK-FIX-2520.md) | V1 | REVIEW | No classic people write after a v2 refusal at connect / discovery (WB-01); self-healing discovery (WB-03) | — |
| [WISKEY-PAIRING-I18N-2520](tasks/WISKEY-PAIRING-I18N-2520.md) | V1 | REVIEW | The pairing lines of 'חיבור Arx ל-WisKey' in the page language | — |
| [SCREENS-FIX-B-2520](tasks/SCREENS-FIX-B-2520.md) | V1 | REVIEW | High findings of the deep screens review (2.52) | — |
| [OVERLAY-FADE-2520](tasks/OVERLAY-FADE-2520.md) | V1 | REVIEW | The overlays show their texts at full contrast from the first frame | — |
| [BRIDGE-REPAIR-LEGACY-2520](tasks/BRIDGE-REPAIR-LEGACY-2520.md) | V1 | REVIEW | A bridge re-pair holds on every key-store format; the bridge's own services fenced | — |
| [VIDEO-SECFIX-2520](tasks/VIDEO-SECFIX-2520.md) | V1 | REVIEW | go2rtc error frames never reach a viewer; NVR change detail and undo keep the camera scope | — |
| [FE-SAFETY-FIX-2520](tasks/FE-SAFETY-FIX-2520.md) | V1 | REVIEW | Push subscriptions end with the sign-in; Enter confirms only on the confirm button | — |
| [SCREENS-FIX-A-2520](tasks/SCREENS-FIX-A-2520.md) | V1 | REVIEW | The high findings of the deep screens review (SCR-01, SCR-06, SCR-07) | — |
| [GATE-HARDEN-2520](tasks/GATE-HARDEN-2520.md) | V1 | REVIEW | Harden the release gate before the 2.52 gate | — |
| [SCREENS-FIX-B2-2520](tasks/SCREENS-FIX-B2-2520.md) | V1 | REVIEW | Public-ticket draft bound to its link; calendar pending items carry their revision | — |
| [SEC-FIX-2520](tasks/SEC-FIX-2520.md) | V1 | REVIEW | Step-up lockout, attestation chain, backup key classes and restore safety (2.52 deep review) | — |
| [LOAD-BUDGET-2530](tasks/LOAD-BUDGET-2530.md) | V1 | REVIEW | A written resource budget 2.53 and an automated load run that fails above it (T068) | — |
| [NOTICE-TV-LASTSEEN-2530](tasks/NOTICE-TV-LASTSEEN-2530.md) | V1 | REVIEW | The TV board feed no longer writes "last seen" inside the request | — |
| [HOME-T120-REST-2530](tasks/HOME-T120-REST-2530.md) | V1 | REVIEW | T120 gap analysis and "My account" inside the home interface | — |
| [DOCS-ONBOARDING-2530](tasks/DOCS-ONBOARDING-2530.md) | V1 | REVIEW | Getting started checklist, a real Settings > Support tab and the operator guide (T071) | — |
| [MFA-T095-REST-2530](tasks/MFA-T095-REST-2530.md) | V1 | REVIEW | The rest of T095: approval on the phone with number matching, the alarm code as step-up | — |
| [WISKEY-MEDIA-V2-2530](tasks/WISKEY-MEDIA-V2-2530.md) | V1 | REVIEW | Station media over the signed direct transport v2 (opt-in, default off) | — |
| [WISKEY-NOFALLBACK-2-2530](tasks/WISKEY-NOFALLBACK-2-2530.md) | V1 | REVIEW | No transport switch after a v2 refusal in the capture lease and the grant engine (WB-01, same root) | — |
| [WISKEY-KNOWN-TREES-RC20-2530](tasks/WISKEY-KNOWN-TREES-RC20-2530.md) | V1 | REVIEW | Arx recognises the published WisKey rc.20 / rc.19 / rc.17 trees by exact digest | — |
| [WISKEY-A2-EXEC-2530](tasks/WISKEY-A2-EXEC-2530.md) | V1 | REVIEW | WisKey A2 schedule execution: status only (operations status / pending / review reads), off by default | — |
| [GATE-FIXTURE-LANE-2530](tasks/GATE-FIXTURE-LANE-2530.md) | V1 | REVIEW | The release gate runs the fixture specs as a lane (one job per fixture group) | — |
| [RELEASE-2530-TRAIN](tasks/RELEASE-2530-TRAIN.md) | V1 | DONE | RELEASE-2530-TRAIN - the 2.53.0 train | — |
| [HOME-SCROLL-FIX-2530](tasks/HOME-SCROLL-FIX-2530.md) | V1 | REVIEW | Direction b of the home screen without a page scroll (the widget column fits the viewport) | — |
| [STALE-FIXTURE-SPECS-2530](tasks/STALE-FIXTURE-SPECS-2530.md) | V1 | REVIEW | The four stale fixture specs into the gate (media players live, WisKey people / editor / capture) and the media leave-group fix | — |
| [HOME-SCROLL-2-2530](tasks/HOME-SCROLL-2-2530.md) | V1 | REVIEW | The home screen fits low screens too (one more squeeze step for every direction and view, default info style) | — |
| [GEN-UNITS-ARRU-2530](tasks/GEN-UNITS-ARRU-2530.md) | V1 | REVIEW | Arabic and Russian unit words and labels for the generator settings and run-log settings | — |
| [TEST-STABILITY-2530](tasks/TEST-STABILITY-2530.md) | V1 | REVIEW | Two test stability fixes: the nvrless plan editor placement click, a hermetic engine_sync selftest | — |
| [PLAYER-ERROR-TEXT-2530](tasks/PLAYER-ERROR-TEXT-2530.md) | V1 | REVIEW | The video player shows the relay's fixed error codes as sentences with a retry hint | — |
| [REVIEW-FINDINGS-INDEX-2530](tasks/REVIEW-FINDINGS-INDEX-2530.md) | V1 | REVIEW | Index of the 2.52 deep-review findings and where each was handled | — |
| [HONEST-STATES-2540](tasks/HONEST-STATES-2540.md) | V1 | REVIEW | Honest lock / alarm states on the home interface; an opt-in controlled sw-toggle | — |
| [CONTROLLED-TOGGLES-2540](tasks/CONTROLLED-TOGGLES-2540.md) | V1 | REVIEW | Every switch that saves at once is a controlled sw-toggle | — |
| [AREA-HONEST-COUNT-2540](tasks/AREA-HONEST-COUNT-2540.md) | V1 | REVIEW | The full interface's area row and summaries tell an unknown lock / alarm apart | — |
| [PHYSICAL-CONFIRM-2540](tasks/PHYSICAL-CONFIRM-2540.md) | V1 | REVIEW | Physical actions behind their confirmation, honest outcomes, the call banner does not swap | — |
| [CAST-RELAY-HARDEN-2540](tasks/CAST-RELAY-HARDEN-2540.md) | V1 | REVIEW | Cast relay socket bounds, a cast ends when its user loses access, NVR undo checks the device first | — |
| [LISTENER-DEADLINE-2540](tasks/LISTENER-DEADLINE-2540.md) | V1 | REVIEW | Notice-board and Provision push listeners get the whole-request deadline; the NVR change log offers revert anyway | — |
| [CORE-RELIABILITY-2540](tasks/CORE-RELIABILITY-2540.md) | V1 | REVIEW | Backend core fixes: state sync window, backup outside the write lock, bearer rate limit, app factor rule | — |
| [STALE-ANSWERS-2540](tasks/STALE-ANSWERS-2540.md) | V1 | REVIEW | A late answer never overwrites a newer selection; a double action runs once | — |
| [TIME-CORRECT-2540](tasks/TIME-CORRECT-2540.md) | V1 | REVIEW | Time, day and booking truth (DST days, occurrence cancel, bill zone, server clock, far series) | — |
| [CLIENT-RESILIENCE-2540](tasks/CLIENT-RESILIENCE-2540.md) | V1 | REVIEW | Frontend client resilience: read deadline, unreachable is not signed out, update card, step-up dialog life | — |
| [GATE-TRUST-2540](tasks/GATE-TRUST-2540.md) | V1 | REVIEW | The release gate's green can be trusted (lint lane tree, count-drop reference, coverage anchor, build stamp) | — |
| [HOME-SCROLL-3-2530](tasks/HOME-SCROLL-3-2530.md) | V1 | REVIEW | The band of large cards folds on the last fit step (the cards info style) | — |
| [LAB-2540-RUNBOOKS](tasks/LAB-2540-RUNBOOKS.md) | V1 | REVIEW | Lab acceptance plan for 2.54, bridge-key rotation unblock plan, WisKey rc.20 lab install runbook | — |
| [RELEASE-2540-TRAIN](tasks/RELEASE-2540-TRAIN.md) | V1 | DONE | RELEASE-2540-TRAIN - the 2.54.0 train | — |
| [DST-TIMELINE-2540](tasks/DST-TIMELINE-2540.md) | V1 | REVIEW | Rooms timeline and resident time bar on a wall-clock axis on the DST change days | — |
| [HOME-SPEC-STABLE-2540](tasks/HOME-SPEC-STABLE-2540.md) | V1 | REVIEW | The release gate's home screen spec is stable | — |
| [DATA-RULES-2540](tasks/DATA-RULES-2540.md) | V1 | REVIEW | Backend data rules: billing cycle change, automatic drafts, generator battery system, generator mute | — |
| [MEDIUM-REST-2540](tasks/MEDIUM-REST-2540.md) | V1 | REVIEW | The rest of the medium screen findings and the wall display's new-build notice | — |
| [LEGACY-MIGRATION-2550](tasks/LEGACY-MIGRATION-2550.md) | V1 | REVIEW | Import from the legacy NVR add-on 1.5.27: reader, dry run, apply (T070, software part) | — |
| [LEGACY-IMPORT-UI-2550](tasks/LEGACY-IMPORT-UI-2550.md) | V1 | REVIEW | The legacy import screen on Settings > Backup and restore (T070) | — |
| [PILOT-ROLLBACK-2550](tasks/PILOT-ROLLBACK-2550.md) | V1 | REVIEW | Safe rollback of an add-on version: downgrade-safety check of migrations, pilot runbook, commit-time disk-full and clock-jump fixes (T035, T036) | — |
| [ANDROID-PUSH-2550](tasks/ANDROID-PUSH-2550.md) | V1 | REVIEW | Android push without Google (UnifiedPush), server side, off by default (CR-012 4C, T096) | — |
| [RELEASE-2550-TRAIN](tasks/RELEASE-2550-TRAIN.md) | V1 | DONE | RELEASE-2550-TRAIN - the 2.55.0 train | — |
| [LOWS-BACKEND-2550](tasks/LOWS-BACKEND-2550.md) | V1 | REVIEW | The open LOW backend findings of the 2.52 deep review: security, video, core, domain modules | — |
| [LOWS-BRIDGE-GATE-2550](tasks/LOWS-BRIDGE-GATE-2550.md) | V1 | REVIEW | The open low findings of the bridge (WB-) and the gate tooling (TR-) of the 2.52 deep review; bridge 0.10.10 | — |
| [LOWS-FRONTEND-2550](tasks/LOWS-FRONTEND-2550.md) | V1 | REVIEW | The open low frontend findings of the 2.52 deep review (SCR-41..57, FC-07..12) | — |
| [DOCS-GUIDE-2550](tasks/DOCS-GUIDE-2550.md) | V1 | REVIEW | The user documentation brought up to 2.53, 2.54 and 2.55 | — |
| [GATE-SPEED-2550](tasks/GATE-SPEED-2550.md) | V1 | REVIEW | Gate engine speed-ups: measured pixel estimate and chunks, heavy unit split, load-aware limit, fresh seeds | — |
| [I18N-ARRU-2550](tasks/I18N-ARRU-2550.md) | V1 | REVIEW | Arabic and Russian for every key of the four-language catalogues; a completeness check | — |
| [DATA-RULES-2-2550](tasks/DATA-RULES-2-2550.md) | V1 | REVIEW | Data rules part 2: the generator battery system choice, the billing gap warning, reopening a period after a person's draft expires | — |
| [A11Y-NEW-2550](tasks/A11Y-NEW-2550.md) | V1 | REVIEW | Accessibility of the new 2.52-2.55 screens: focus return after dialogs, keyboard-reachable tables | — |
| [HOME-PERMS-WARN-2550](tasks/HOME-PERMS-WARN-2550.md) | V1 | REVIEW | Home permissions page: a warning when a category shows the whole site's data; the home electricity bill gate (D-11) | — |
| [HOME-FIT-FOLLOWUPS-2550](tasks/HOME-FIT-FOLLOWUPS-2550.md) | V1 | REVIEW | Home screen fit: growth above the screen packed at once, a building switch without an overflow frame; the picker test | — |
| [WIRE-DRIFT-2550](tasks/WIRE-DRIFT-2550.md) | V1 | REVIEW | Wire models of the access-control reads and the WisKey validation match the real answers | — |
| [HA-STATE-RECONCILE-2550](tasks/HA-STATE-RECONCILE-2550.md) | V1 | REVIEW | Periodic full state reconcile of the platform mirror (ha.state_reconcile_min) | — |
| [CORE10-EVENTLOOP-2560](tasks/CORE10-EVENTLOOP-2560.md) | V1 | REVIEW | HA state frames handled on a worker thread, never on the socket reader (CORE-10) | — |
| [A11Y-FOLLOWUPS-2560](tasks/A11Y-FOLLOWUPS-2560.md) | V1 | REVIEW | Accessibility follow-ups: DST note, one announcer, alert card and area row names, step-up button description | — |
| [WISKEY-VISIT-FILTERS-2560](tasks/WISKEY-VISIT-FILTERS-2560.md) | V1 | REVIEW | External WisKey visit list filters from the wiskey-visit-list-filters.v1 contract | — |
| [OPEN-FINDINGS-2560](tasks/OPEN-FINDINGS-2560.md) | V1 | REVIEW | Open findings: SCR-08 hidden favourites kept, SCR-25 case item removal confirm, SCR-22 ack-all confirm | — |
| [GATE-NIGHTLY-2560](tasks/GATE-NIGHTLY-2560.md) | V1 | REVIEW | Nightly script parity and the green-gate rule in release_check (TR-03, partial) | — |
| [RELEASE-2560-TRAIN](tasks/RELEASE-2560-TRAIN.md) | V1 | DONE | RELEASE-2560-TRAIN - the 2.56.0 train | — |
| [BACKEND-SUITE-COST-2560](tasks/BACKEND-SUITE-COST-2560.md) | V1 | REVIEW | Backend suite cost: route-analysis cache (tests only), faster DB copy, read-time WisKey timeout | — |
| [GATE-SETUP-FLAKE-2560](tasks/GATE-SETUP-FLAKE-2560.md) | V1 | REVIEW | Release gate setup flake: engine setup step hardened (release_gate.py, selftest_gate.py) | — |
| [RECONCILE-TEST-LEAK-2560](tasks/RECONCILE-TEST-LEAK-2560.md) | V1 | REVIEW | Test fix: FakeHa.states is a deep copy of the shared STATES | — |
| [FIX-NOSCROLL-2560](tasks/FIX-NOSCROLL-2560.md) | V1 | REVIEW | Announcer set to position:fixed so no screen scrolls (2.56 gate layout failures) | — |
| [FIX-PUSH-APPROVAL-2560](tasks/FIX-PUSH-APPROVAL-2560.md) | V1 | REVIEW | Final review fixes SA-01, SA-02, FE-06: push approval, off-box backup local-only, step-up sheet | — |
| [FIX-NVR-PULSE-2560](tasks/FIX-NVR-PULSE-2560.md) | V1 | REVIEW | Final review fixes VD-02, VD-04: alarm-output pulse unknown outcome and server-side confirmation | — |
| [FIX-CORE-2560](tasks/FIX-CORE-2560.md) | V1 | REVIEW | Final review fixes CD-01..CD-04: green-gate check, resync, legacy import backup, rule delivery bound | — |
| [FIX-TICKETS-2560](tasks/FIX-TICKETS-2560.md) | V1 | REVIEW | Final review fixes TK-01..TK-03: request body digest on idempotent replay, multi-vendor award order | — |
| [FIX-SERVER-CLOCK-2560](tasks/FIX-SERVER-CLOCK-2560.md) | V1 | REVIEW | Final review fixes VD-01, VD-03, FE-01, FE-03, FE-04, WA-01: server clock for command expiry, upper bound on expires_at | — |
| [FIX-MH01-2560](tasks/FIX-MH01-2560.md) | V1 | REVIEW | Final review fix MH-01 (high): the room area field and link-dropping writes run the building RemapGuard | — |
| [RELEASE-2570-TRAIN](tasks/RELEASE-2570-TRAIN.md) | V1 | REVIEW | RELEASE-2570-TRAIN - the 2.57.0 train | — |
| [FIX-WISKEY-2570](tasks/FIX-WISKEY-2570.md) | V1 | REVIEW | Deep review fixes WA-02, WA-03, SCR-51 (part): WisKey schedule execution counts, visit status filter refusal, call banner unread line | — |
| [FIX-COMMS-2570](tasks/FIX-COMMS-2570.md) | V1 | REVIEW | Deep review fixes CU-01..CU-04: generator mute delays events, no late tell for acked alerts, 24 V latch reset, far calendar series check fails closed | — |
| [FIX-FE-2570](tasks/FIX-FE-2570.md) | V1 | REVIEW | Deep review fixes FE-02, FE-05 (+ FE2-17 guard): home admin switches controlled, route segments decoded with decodeSegment | — |
| [FIX-HOME-MAPS-2570](tasks/FIX-HOME-MAPS-2570.md) | V1 | REVIEW | Deep review fixes MH-02..MH-04: A/C setpoint order, jammed / moving locks never open, busy note on the room all-off | — |
| [FIX-CORE-DATA-2570](tasks/FIX-CORE-DATA-2570.md) | V1 | REVIEW | Deep review fixes CD-05, CD-02 (second path), health-report feed counters, TR-08 (part): legacy archive walk budget, connect snapshot behind queued frames, nightly coverage lane | — |
| [FIX-FE2-2570](tasks/FIX-FE2-2570.md) | V1 | REVIEW | Deep review 2.57 frontend-core fixes FE2-01..FE2-16 and VD2-05: run-with-confirmation helper, honest scene / script outcome, wall photos, step-up, messaging policy, presence time zone | — |
| [FIX-VIDEO-2570](tasks/FIX-VIDEO-2570.md) | V1 | REVIEW | Deep review fixes VD-02 (settings, reboot, disk check, camera reboot), VD-03 rest, SCR-29, SCR-54, alarm expires_too_far: lost NVR answers are unknown, OSD re-read, schedules bulk on the page | — |
| [FIX-TICKETS2-2570](tasks/FIX-TICKETS2-2570.md) | V1 | REVIEW | Deep review 2.57 tickets fixes TK2-01..TK2-04: adjust keeps the frozen VAT rate, RFQ list loaded-only note, late answers dropped | — |
| [FIX-AUTOMATION-2570](tasks/FIX-AUTOMATION-2570.md) | V1 | REVIEW | Second deep review automation / scene / schedule fixes CD2-02, CD2-04, CD2-05, CD2-07, CD2-11, CD2-16, CD2-19, VD2-01, VD2-03: scene members judged as their manual action, unknown run outcome keeps the gap | — |
| [FIX-WISKEY2-2570](tasks/FIX-WISKEY2-2570.md) | V1 | REVIEW | Second deep review WisKey fixes WA2-01..WA2-06: emergency release by the releaser, managed install never leaves Core stopped, write lineage recovery and stuck intents | — |
| [FIX-CORE2-2570](tasks/FIX-CORE2-2570.md) | V1 | REVIEW | Second deep review core / data / release fixes CD2-06, CD2-08, CD2-12..CD2-15, CD2-17, CD2-18, CD2-20, CD2-21: e-mail orphans and limits, multi-arch Dockerfile default, legacy alias writes | — |
| [FIX-MAPS2-2570](tasks/FIX-MAPS2-2570.md) | V1 | REVIEW | Second deep review maps / home fixes MH2-01..MH2-09: wizard rooms kept, site turn-off follows sent runs, pin save, wall profile version, skins status permission, English home pager | — |
| [FIX-VIDEO2-2570](tasks/FIX-VIDEO2-2570.md) | V1 | REVIEW | Second deep review video / devices fixes VD2-02, VD2-04, VD2-06..VD2-11: detect listen outside the lock, recordings across the repeated hour, schedule actions across midnight, smart partial write, saved views keep hidden cameras, per-recorder review marks | — |
| [FIX-PHONEKEY-2570](tasks/FIX-PHONEKEY-2570.md) | V1 | REVIEW | Second deep review SA2-01, SA2-02: phone key registration in the Android app, the phone prompt shows the signed payload (app 2.1.0) | — |
| [FIX-UTIL-B-2570](tasks/FIX-UTIL-B-2570.md) | V1 | REVIEW | Second deep review comms / utilities fixes CU2-09..CU2-11, CU2-19, CU2-21, CU2-33: presence settings atomic and validated, notice TV recovers, insights claim before send, maintenance file deletes | — |
| [FIX-CALENDAR-2570](tasks/FIX-CALENDAR-2570.md) | V1 | REVIEW | Second deep review calendar fixes CU2-01..CU2-03, CU2-12, CU2-13, CU2-30, SA2-06: windowed full re-sync, series identity, own-connection bindings, sync lease, settings merge and revision | — |
| [FIX-GATE-2570](tasks/FIX-GATE-2570.md) | V1 | REVIEW | Second deep review gate trust fixes CD2-01, CD2-03, CD2-09, CD2-10, SA2-05 a: process-level failures carry their files, all-skipped processes fail, requirements and pins checked, nightly arm64 base check | — |
| [FIX-AUTOMATION2-2570](tasks/FIX-AUTOMATION2-2570.md) | V1 | REVIEW | FIX-AUTOMATION-2570 follow-up: runs judged for what their calls reach (transitive grants, confirmation, fail closed), step-up for runs, turn on now after copy / restore | — |
| [FIX-SECURITY2-2570](tasks/FIX-SECURITY2-2570.md) | V1 | REVIEW | Second deep review security / admin fixes SA2-03, SA2-04, SA2-05 b / c: branding cards closed until read, audited hand-written refusals with a ratchet, passkey ceremony tests and arx fixture group run | — |
| [FIX-UTIL-A-2570](tasks/FIX-UTIL-A-2570.md) | V1 | REVIEW | Second deep review comms / utilities fixes CU2-04..CU2-08, CU2-14..CU2-18, CU2-22..CU2-28, CU2-33: emergency readiness installation-wide, mains red, temperature excursion timer, water billed guards, electricity tariff edit | — |
| [FIX-CORE3-2571](tasks/FIX-CORE3-2571.md) | V1 | REVIEW | Third deep review core / data / release fixes CD3-11..CD3-18: connect snapshot retried and reported, mail live set and digest slots, pinned SMTP address, report-off rows skipped, legacy alias unknown, rewind budget | — |
| [FIX-TK3-2571](tasks/FIX-TK3-2571.md) | V1 | REVIEW | Third deep review tickets fixes TK3-01..TK3-05: exempt company VAT, one paid rule for instalments, budget released per instalment, automatic reads not audited, late answers | — |
| [FIX-FE3-2571](tasks/FIX-FE3-2571.md) | V1 | REVIEW | Third deep review frontend-core fixes FE3-01..FE3-16 and the RFQ badge gate: door step-up cancel not sent, run-now notes, water screens honest, prefs ordering, scene members sentence, water time zone | — |
| [FIX-CD4-2572](tasks/FIX-CD4-2572.md) | V1 | REVIEW | Fourth deep review core fixes CD4-01, CD4-06, CD4-07: every vetted SMTP address tried, one bounded HA snapshot repair, digest re-held on a failed re-check | — |
| [FIX-GATE3-2571](tasks/FIX-GATE3-2571.md) | V1 | REVIEW | Third deep review gate trust fixes CD3-01..CD3-10: resume never reuses backend results of another environment, requirements failure stops the gate, the --after anchor re-runs dropped hard steps | — |
| [FIX-SA4-2572](tasks/FIX-SA4-2572.md) | V1 | REVIEW | Fourth deep review security / admin fixes SA4-01, 02, 05, 06, SA3-06 server, SA4-07 items 5-7: entity placement rights, whole-case rights, partner token suspension, cast refusal window, acceptance pulse once per station | — |
| [FIX-VIDEO3-2571](tasks/FIX-VIDEO3-2571.md) | V1 | REVIEW | Third deep review video fixes VD3-05, 06, 08, 09: recording windows split at the clock change, export evidence marks, NVR reboot / disk check hold, unknown settings change settled by a read, multimedia lost answer unknown | — |
| [FIX-TK4-2572](tasks/FIX-TK4-2572.md) | V1 | REVIEW | Fourth deep review tickets fixes TK4-01..TK4-07: company VAT default, in-payment instalments overdue, settled instalment states, send-failed fixes, vendor currency, budget release on moved / cancelled work orders, draft floor move permission | — |
| [FIX-UTIL3-2571](tasks/FIX-UTIL3-2571.md) | V1 | REVIEW | Third / fourth deep review utilities fixes CU3-03..CU3-37, CU4-10..12: meter replacement plausibility, preview and undo, void / re-issue double charge, report coverage, notice TV back-off, alarm not current, insights resend, readiness unknown | — |
| [FIX-MH4-2572](tasks/FIX-MH4-2572.md) | V1 | REVIEW | Fourth deep review maps / home fixes MH4-02, 03, 05..10: restore draft guard, home water / systems unknown, guest window and time zone, recordings day, announcement request id, run-now unknown, room import idempotency, option radios revert | — |
| [FIX-MH3-2571](tasks/FIX-MH3-2571.md) | V1 | REVIEW | Third deep review maps / home fixes MH3-01..08, FE3-09, MH4-01, MH4-04: A/C setpoint regression, site turn-off unknown and no close while sending, honest home off counts, wizard delete failure, pins saved before reloads, English 360 px | — |
| [FIX-CAL3-2571](tasks/FIX-CAL3-2571.md) | V1 | REVIEW | Third deep review calendar fixes CU3-01, 02, 05, 11..13 and more: re-linked series kept, degraded Microsoft series, iCal Windows zones / floating / all-day, Outlook series delete, pause stops a running sync, own deletions remembered | — |
| [GATE-RUN1-FIX-2571](tasks/GATE-RUN1-FIX-2571.md) | V1 | REVIEW | The 15 failures of the 2.57 gate run 1 (and a hidden service-identity failure): English texts, device-key prompt, stale test expectations after the train rows | — |
| [FIX-CD5-2573](tasks/FIX-CD5-2573.md) | V1 | REVIEW | Fifth deep review core fixes CD5-02..CD5-06: SMTP connect per address within the deadline (CD4-01 regression), door targets in possible-door steps, alarm panel view in the catalog, device-test restore for schedule managers, snapshot flag cleared only when nothing failed | — |
| [FIX-FE4-2572](tasks/FIX-FE4-2572.md) | V1 | REVIEW | Fourth deep review frontend-core fixes FE4-01..FE4-08: not-sent automation refusals, water times in the installation zone, late meter answers dropped, installation-only tabs, focus trap, night window in the water status | — |
| [FIX-WA3-2572](tasks/FIX-WA3-2572.md) | V1 | REVIEW | Third / fourth review WisKey and access fixes WA3-01..13, 15, 16: emergency open retry acts for the presser, release again, duplicate release refused, managed install stop / swap safety, intercom consent and capture lease settle, messaging send state (migration 0228) | — |
| [FIX-VD4-2572](tasks/FIX-VD4-2572.md) | V1 | REVIEW | Fourth deep review video / devices fixes VD4-10..13: lost answers unknown on the alarm screen, music queue and media commands; Provision search partial notes and guessed export times | — |
| [FIX-SA3-2571](tasks/FIX-SA3-2571.md) | V1 | REVIEW | Third deep review security / admin fixes SA3-01..12 (web and server part for 2.57; the Android shell part waits for 2.58): atomic phone key registration, step-up and audit fixes, admin screens | — |
| [FIX-AUTOMATION3-2571](tasks/FIX-AUTOMATION3-2571.md) | V1 | REVIEW | Third deep review automation / schedule fixes + review 6 follow-ups: blueprint items need installation-wide grants, schedule save / enable guarded, pending admin approval state, run-now refusals named | — |
| [FIX-SA5-2573](tasks/FIX-SA5-2573.md) | V1 | REVIEW | Fifth deep review security / admin fixes SA5-01..SA5-07: unsent emergency release, cast rights re-checked, scoped door reads, temperature door / power parts, public listener budget, webhook 410 pause | — |
| [FIX-TK5-2573](tasks/FIX-TK5-2573.md) | V1 | REVIEW | Fifth deep review tickets fixes TK5-01..TK5-11, R6MT-01, R6MT-06: technician VAT default regression, budget release only when the work left the order, smaller ticket and directory fixes | — |
| [FIX-CU5-2573](tasks/FIX-CU5-2573.md) | V1 | REVIEW | Fifth deep review comms / utilities fixes CU5-01..13 and R6MT-02: opening reading double charge, restored days, water night rule measured only, period comparisons, late bus rows, elevator bar shares | — |
| [FIX-MH5-2573](tasks/FIX-MH5-2573.md) | V1 | REVIEW | Fifth deep review maps / home fixes MH5-01..MH5-11, MH4-01 remainder, R6SM-02: circuit switches are placements (no cross-building control), restore / publish paths checked | — |
| [GATE-RUN2-FIX-2570](tasks/GATE-RUN2-FIX-2570.md) | V1 | REVIEW | Gate run 2 fixes of the 2.57 train: wire ratchet after FIX-TK5-2573 and stale tests after AUTOMATION3 / SA5 / VD4 / CORE3 / TK4 / FE-02 (test only) | — |
| [GATE-RUN3-FIX-2570](tasks/GATE-RUN3-FIX-2570.md) | V1 | REVIEW | Gate run 3 fixes of the 2.57 train: MH4-05 guest-window time bomb and the second-factor fixture spec under load (test only) | — |
| [GATE-ENGINE-2580](tasks/GATE-ENGINE-2580.md) | V1 | REVIEW | Release-gate engine: the --after anchor hole (CD5-01), heavy backend files in their own process, the engine install set (CD5-07) | — |
| [WIRE-ACCESS-2580](tasks/WIRE-ACCESS-2580.md) | V1 | REVIEW | Access-control, intercom and WisKey screens on the generated wire types (review FE2-14) | — |
| [CAL-MINE-SPECS-2580](tasks/CAL-MINE-SPECS-2580.md) | V1 | REVIEW | Calendar connections hide 'link calendar' on another person's connection; sessions / remote sign-in specs get their own data | — |
| [CAL-BILL-2580](tasks/CAL-BILL-2580.md) | V1 | REVIEW | Calendar sync, billing, bus times and WhatsApp pacing (fourth deep review of 2.57) | — |
| [CAL-BILL-FIX6-2580](tasks/CAL-BILL-FIX6-2580.md) | V1 | REVIEW | Calendar sync fixes of the sixth deep review (group R258B) on top of CAL-BILL-2580; migration 0229 | — |
| [FE5-2580](tasks/FE5-2580.md) | V1 | REVIEW | Low findings of the fifth frontend-core review (FE5-01 .. FE5-07) | — |
| [WA4-2580](tasks/WA4-2580.md) | V1 | REVIEW | Fourth deep review of the WisKey access area (WA4-01..04, 06..11) | — |
| [PLAYBACK-DST-2580](tasks/PLAYBACK-DST-2580.md) | V1 | REVIEW | Playback across the clock change: follow-ups of FIX-VIDEO2-2570 VD2-04 / VD2-10 | — |
| [UTIL-FOLLOWUPS-2580](tasks/UTIL-FOLLOWUPS-2580.md) | V1 | REVIEW | Water alert log retention and pages, VAT card scheduled rate and delete, water estimate label, HACCP threshold setting | — |
| [SCHED-NESTED-2580](tasks/SCHED-NESTED-2580.md) | V1 | REVIEW | A schedule's run-now judged for what its script / scene reaches; insights holds (CU2-20) | — |
| [RFQ-SERVER-LIST-2580](tasks/RFQ-SERVER-LIST-2580.md) | V1 | REVIEW | Requests-for-quote list paged and counted on the server | — |
| [RFQ-FIX6-2580](tasks/RFQ-FIX6-2580.md) | V1 | REVIEW | RFQ server list after the sixth deep review (R6RA-01, 03, 04, 05, 09, 10, 11, 15) | — |
| [SMALLFIX-SAFETY-2580](tasks/SMALLFIX-SAFETY-2580.md) | V1 | REVIEW | Six small safety fixes for 2.58 | — |
| [HA2612-COMPAT-2580](tasks/HA2612-COMPAT-2580.md) | V1 | REVIEW | Home Assistant 2026.12 compatibility: the Lovelace card for non-admin users (bridge 0.10.11), X-Forwarded-Prefix dropped on the remote channel | — |
| [RELEASE-2580-TRAIN](tasks/RELEASE-2580-TRAIN.md) | V1 | DONE | RELEASE-2580-TRAIN - the 2.58.0 train (carries the never-released 2.57 content) | — |
| [PROVISION-V2-2590](tasks/PROVISION-V2-2590.md) | V1 | DONE | Provision-ISR API v2 reads, and push-only events for NVRs that answer no alarm-status read | — |
| [PROVISION-TEST-CLARITY-2590](tasks/PROVISION-TEST-CLARITY-2590.md) | V1 | DONE | The NVR connection test says why it failed and what to do next | — |
| [CAMWALL-SCALE-2590](tasks/CAMWALL-SCALE-2590.md) | V1 | DONE | Camera wall and kiosk at 120+ cameras (paging, live budget, filters, saved kiosk views) | — |
| [STICKY-BAR-2582](tasks/STICKY-BAR-2582.md) | V1 | DONE | An open dropdown list follows its chip on scroll and closes when the chip leaves | — |
| [GATE-OOM-2590](tasks/GATE-OOM-2590.md) | V1 | DONE | Release-gate engine: a shard the OOM killer takes is re-run alone; memory-aware slots | — |
| [TOKENS-LASTUSED-2590](tasks/TOKENS-LASTUSED-2590.md) | V1 | DONE | Last used time and a masked address for every kind of key Arx issues | — |
| [AUTOMATION-HA2612-2590](tasks/AUTOMATION-HA2612-2590.md) | V1 | DONE | Automations on HA 2026.12: bulk delete, restore all, new press kinds in the builder | — |
| [PLAYER-HA2612-2590](tasks/PLAYER-HA2612-2590.md) | V1 | DONE | Camera player: digital zoom, mini-map, how the video arrives, screen kept on, picture-in-picture | — |
| [SHADES-HOME-2590](tasks/SHADES-HOME-2590.md) | V1 | DONE | Shades in the home interface (owner-approved mockup 2026-12-08) | — |
| [WISKEY-PKG-2590](tasks/WISKEY-PKG-2590.md) | V1 | DONE | Arx distributes and installs WisKey from signed packages | — |
| [LOGO-INSTALLER-2590](tasks/LOGO-INSTALLER-2590.md) | V1 | DONE | The installer logo's own placement and screens | — |
| [WEBRTC-REACH-2590](tasks/WEBRTC-REACH-2590.md) | V1 | DONE | WebRTC from outside the site: the diagnosis, the player's fallback to MSE, a TURN design note | — |
| [AREA-CAMS-128-2590](tasks/AREA-CAMS-128-2590.md) | V1 | DONE | Up to 128 camera cards per area (owner 09.12, was 12) | — |
| [AREA-CAMS-LIMITS-2590](tasks/AREA-CAMS-LIMITS-2590.md) | V1 | DONE | The save limits an area of 128 camera cards needs | — |
| [SEC-2590-FIXES](tasks/SEC-2590-FIXES.md) | V1 | DONE | The verified findings 1-6 of the 2.59 security review | — |
| [RELEASE-2590-ALL](tasks/RELEASE-2590-ALL.md) | V1 | DONE | RELEASE-2590-ALL - 2.59.0, the combined release (2.58.1 train + 2.59 train + LOGO + WEBRTC), one gate | — |
| [EVENTS-NONHIK-2600](tasks/EVENTS-NONHIK-2600.md) | V1 | REVIEW | Events from cameras that are not Hikvision (event.* entities become timeline events) | — |
| [RECDB-CARD-2600](tasks/RECDB-CARD-2600.md) | V1 | REVIEW | Database card and recording storage per camera (real data), read only | — |
| [GATE-PLAN-MEM-2600](tasks/GATE-PLAN-MEM-2600.md) | V1 | REVIEW | Gate tooling: the plan and the pool order see the memory cap over time | — |
| [RTL-CHEVRON-2600](tasks/RTL-CHEVRON-2600.md) | V1 | REVIEW | sw-icon chevrons follow the reading direction in Safari and Firefox too | — |
| [STATION-CAPS-2600](tasks/STATION-CAPS-2600.md) | V1 | REVIEW | Per-station capabilities from WisKey: show only what each door station supports | — |
| [WISKEY-FEED-2600](tasks/WISKEY-FEED-2600.md) | V1 | REVIEW | Arx downloads signed WisKey packages from the updates source (ships unconfigured and idle) | — |
| [MODULE-HEALTH-2610](tasks/MODULE-HEALTH-2610.md) | V1 | REVIEW | A health page per module, the start-up times kept, the Home Assistant components we depend on | — |
| [LIVE-LOGS-2610](tasks/LIVE-LOGS-2610.md) | V1 | REVIEW | The live log screen (system administrators only, redacted like the export) | — |
| [UNMAPPED-2610](tasks/UNMAPPED-2610.md) | V1 | REVIEW | Found but not yet mapped: one screen with add-as and ignore | — |
| [PLAYER-HA2612-2600](tasks/PLAYER-HA2612-2600.md) | V1 | REVIEW | 2.59 camera player runner round 1 fixes and the phone wall tile Linux baselines | — |
| [SHADES-HOME-2600](tasks/SHADES-HOME-2600.md) | V1 | REVIEW | 2.59 home shades runner fixes and the 8 Linux baselines of pixel-shades-home-2590 | — |
| [TOKENS-LASTUSED-2600](tasks/TOKENS-LASTUSED-2600.md) | V1 | REVIEW | 2.59 last-used tokens fixes: the masked network left to right in every key list | — |
| [PROVISION-TEST-CLARITY-2600](tasks/PROVISION-TEST-CLARITY-2600.md) | V1 | REVIEW | 2.59 NVR connection test runner fixes (alert box on spacing tokens, unit spec, dark theme evidence) | — |
| [PROVISION-CATALOG-I18N-2600](tasks/PROVISION-CATALOG-I18N-2600.md) | V1 | REVIEW | The recorder (NVR) connection catalogue in Hebrew and English | — |
| [PLAYER-MINIMAP-2600](tasks/PLAYER-MINIMAP-2600.md) | V1 | REVIEW | Camera player: the mini-map takes a press in its corners; the demo's dead PTZ controls are gone | — |
| [SHADES-CARDS-2600](tasks/SHADES-CARDS-2600.md) | V1 | REVIEW | The shade card in the home and room favourites | — |
| [AREA-CAMS-PAGING-2600](tasks/AREA-CAMS-PAGING-2600.md) | V1 | REVIEW | Up to 128 camera cards in one area: multi picker, paging, only the cards in view stream | — |
| [ACCOUNT-DARK-2600](tasks/ACCOUNT-DARK-2600.md) | V1 | REVIEW | The passkey list of My Account in the dark scheme (tests only) | — |
| [OPERATOR-GUIDE-2600](tasks/OPERATOR-GUIDE-2600.md) | V1 | REVIEW | The operator and installer guide by job, brought up to 2.59 (part of T071) | — |
| [SEC-2600-LOW](tasks/SEC-2600-LOW.md) | V1 | REVIEW | Three LOW findings of the 2.59 security review | — |
| [I18N-NAMES-KEYWORDS-2600](tasks/I18N-NAMES-KEYWORDS-2600.md) | V1 | REVIEW | Re-check of the 2.49 default-names and settings-keywords rows at 2.59 | — |
| [UI-SMALL-2600](tasks/UI-SMALL-2600.md) | V1 | REVIEW | Three small UI rows checked against the 2.59 line: all already delivered (change note only) | — |
| [STATION-CAPS-SETTING-2600](tasks/STATION-CAPS-SETTING-2600.md) | V1 | REVIEW | A Settings switch for access.station_caps_only_when_read | — |
| [REVIEW-2600B-FIXES](tasks/REVIEW-2600B-FIXES.md) | V1 | REVIEW | Three LOW findings of the 2.60.0 review (part b): WebRTC-from-outside verdict, phone sheet Tab order, camera card title | — |
| [AREA-PHONE-CAMS-FIRST-2600](tasks/AREA-PHONE-CAMS-FIRST-2600.md) | V1 | REVIEW | On a phone, an area's cameras come before its other cards (a setting), plus four AREA-CAMS-PAGING review fixes | — |
| [RECORDER-PUSH-HELP-2600](tasks/RECORDER-PUSH-HELP-2600.md) | V1 | REVIEW | In-app setup steps for recorder event push (port 18091, events mode, alarm-server address) | — |
| [RELEASE-2600-ALL](tasks/RELEASE-2600-ALL.md) | V1 | DONE | RELEASE-2600-ALL - the 2.60.0 combined release (2.59.0 plus the 2.60 and 2.61-numbered rows merged into the train) | — |
| [AKUVOX-READONLY-2610](tasks/AKUVOX-READONLY-2610.md) | V1 | REVIEW | An installed Akuvox station, read only | — |
| [ANDROID-211](tasks/ANDROID-211.md) | V1 | REVIEW | SmplWise Arx Android app 2.1.1 (the phone key that Arx 2.58 asks for) | — |
| [WISKEY-HA-ACCEPT-2600](tasks/WISKEY-HA-ACCEPT-2600.md) | V1 | REVIEW | Vendor HA acceptance runs on the Arx runner instead of GitHub Actions | — |
| [RUNNER-DISK-2600](tasks/RUNNER-DISK-2600.md) | V1 | REVIEW | Runner disk hygiene for the push watcher's worktrees | — |
| [ENTRY-DIET-2610](tasks/ENTRY-DIET-2610.md) | V1 | REVIEW | Entry bundle diet: the settings navigation chrome in a lazy chunk (about 28 KB off the entry) | — |
| [SETTINGS-NAV-ROOM-2610](tasks/SETTINGS-NAV-ROOM-2610.md) | V1 | REVIEW | Settings column: upkeep and diagnostics rows in their own group (תחזוקה ואבחון) | — |
| [ANDROID-STAGE-2610](tasks/ANDROID-STAGE-2610.md) | V1 | REVIEW | Offer the signed Android app 2.1.1 on the sign-in page with the new-signature note | — |
| [ANDROID-212](tasks/ANDROID-212.md) | V1 | REVIEW | Android app 2.1.2: phone-key create guard and fingerprint-bound setKeyId (review 2.61 M4, L7-L9) | — |
| [ANDROID-DEFAULT-URL-2610](tasks/ANDROID-DEFAULT-URL-2610.md) | V1 | REVIEW | The sign-in page offers the signed Android app 2.1.2 from the GitHub release by default | — |
| [FOLLOWUPS-2610](tasks/FOLLOWUPS-2610.md) | V1 | REVIEW | 2.60 review follow-ups L3, L4, L8 and the Akuvox read-only open questions 2 and 3 | — |
| [ANDROID-OFFER-SWITCH-2610](tasks/ANDROID-OFFER-SWITCH-2610.md) | V1 | REVIEW | A switch to offer the Android app download on the sign-in page (on by default) | — |
| [RELEASE-2610-ALL](tasks/RELEASE-2610-ALL.md) | V1 | DONE | RELEASE-2610-ALL - the 2.61.0 combined release (2.60.0 plus the 2.61 rows) | — |
| [REVIEW-2610-LOWS](tasks/REVIEW-2610-LOWS.md) | V1 | REVIEW | The low findings of the 2.61 general review (L1-L6) and the branch review fixes (M1, M2) | — |
| [CR-ROUTER-SQL-2620](tasks/CR-ROUTER-SQL-2620.md) | V1 | REVIEW | Router SQL ratchet over the whole router layer | — |
| [AKUVOX-OPEN-2620](tasks/AKUVOX-OPEN-2620.md) | V1 | REVIEW | The remaining open questions of the Akuvox read-only work | — |
| [RELEASE-2620-ALL](tasks/RELEASE-2620-ALL.md) | V1 | DONE | RELEASE-2620-ALL - the 2.62.0 combined release (2.61.0 plus the 2.62 rows) | — |
| [HEALTH-WARN-2620](tasks/HEALTH-WARN-2620.md) | V1 | REVIEW | Non-blocking recorder problems: an orange warning level, no permanent top banner | — |
| [COLOR-FLAG-2620](tasks/COLOR-FLAG-2620.md) | V1 | REVIEW | Provision-ISR sources rewrite the bad VUI colour flag (green / magenta) losslessly | — |
| [NVR-PUSH-AUTOCONF-2620](tasks/NVR-PUSH-AUTOCONF-2620.md) | V1 | REVIEW | Arx sets a Provision-ISR recorder's alarm push itself ("Configure the recorder automatically") | — |
| [CAMWALL-FILL-2620](tasks/CAMWALL-FILL-2620.md) | V1 | REVIEW | The computer camera wall: tiles that fill the screen, a full last row, pages of 56 / 64 | — |
| [XBROWSER-FIX-2620](tasks/XBROWSER-FIX-2620.md) | V1 | REVIEW | Cross-browser fixes: the iPhone install guide under sheets, no false update card in Firefox, the WebKit ResizeObserver loop | — |
| [AKUVOX-UNLOCK-2621](tasks/AKUVOX-UNLOCK-2621.md) | V1 | REVIEW | Arx consumer of stations/test_unlock for an Akuvox door release: WisKey's answer and its pre-send refusals | — |
| [HEADER-ORDER-2620](tasks/HEADER-ORDER-2620.md) | V1 | REVIEW | Header order: the navigation chips at the start edge, the page title right after them, the controls row flush under it | — |
| [COLOR-FOLLOWUP-2621](tasks/COLOR-FOLLOWUP-2621.md) | V1 | REVIEW | Follow-ups of COLOR-FLAG-2620: the colour flag fix in exports, an orange health warning, the registry Provision profile and a codec guard | — |
| [CAMWALL-REDESIGN-2630](tasks/CAMWALL-REDESIGN-2630.md) | V1 | REVIEW | The camera wall and the single-camera screen, round-2 redesign | — |
| [PHONE-LAYOUT-SAVE-2630](tasks/PHONE-LAYOUT-SAVE-2630.md) | V1 | REVIEW | Phone layout save (2.63.0 row) | — |
| [SETTLE-SHADOW-2630](tasks/SETTLE-SHADOW-2630.md) | V1 | REVIEW | Settle / shadow follow-up (2.63.0 row) | — |
| [WISKEY-ONECLICK-2630](tasks/WISKEY-ONECLICK-2630.md) | V1 | REVIEW | WisKey one-click action (2.63.0 row) | — |
| [WALL-ROOMS-2630](tasks/WALL-ROOMS-2630.md) | V1 | REVIEW | Wall rooms (2.63.0 row) | — |
| [DOOR-RESULT-2630](tasks/DOOR-RESULT-2630.md) | V1 | REVIEW | Door result (2.63.0 row) | — |
| [I18N-SYSNOTES-2630](tasks/I18N-SYSNOTES-2630.md) | V1 | REVIEW | System notes translation (2.63.0 row) | — |
| [I18N-SYSNOTES-2631](tasks/I18N-SYSNOTES-2631.md) | V1 | REVIEW | Remaining system notes translation: door answers, bill notes, answer-time notes | I18N-SYSNOTES-2630 |
| [I18N-FOLLOWUP-2632](tasks/I18N-FOLLOWUP-2632.md) | V1 | REVIEW | System notes follow-up: bell words, work-mobile notices, correlation texts | I18N-SYSNOTES-2631 |
| [RECORDER-ALERT-LINK-2630](tasks/RECORDER-ALERT-LINK-2630.md) | V1 | REVIEW | Recorder alert link (2.63.0 row) | — |
| [ECC-READBACK-2630](tasks/ECC-READBACK-2630.md) | V1 | IN_PROGRESS | ECC readback (2.63.0 row) | — |
| [RELEASE-2630-ALL](tasks/RELEASE-2630-ALL.md) | V1 | DONE | RELEASE-2630-ALL - the 2.63.0 combined release (2.62.0 plus the 2.63 rows) | — |
| [HA-TOKEN-ROTATION-2631](tasks/HA-TOKEN-ROTATION-2631.md) | V1 | REVIEW | Store the refresh token HA returns on a refresh (HA 2027.1, core#195110) - 2.63.x row | — |
| [SMALL-FIXES-2631](tasks/SMALL-FIXES-2631.md) | V1 | REVIEW | Small fixes after 2.63.0: the automation device test marks a door by its shared level, demo mode seeds the cameras' rooms, the GATE-MEM runner self-test step | DOOR-RESULT-2630, WALL-ROOMS-2630 |
| [CAMWALL-FOLLOWUP-2631](tasks/CAMWALL-FOLLOWUP-2631.md) | V1 | REVIEW | The camera wall's follow-ups: the room control in the camera's settings drawer, the kiosk's room address, demo rooms, dead CSS | CAMWALL-REDESIGN-2630, WALL-ROOMS-2630 |
| [REVIEW-FIXES-2631](tasks/REVIEW-FIXES-2631.md) | V1 | REVIEW | Fixes for the 2.63.0 senior review (M1, M2, M4, L1-L6) | — |
| [WISKEY-BUNDLE-2631](tasks/WISKEY-BUNDLE-2631.md) | V1 | REVIEW | WisKey signed package included in the add-on (2.63.0 row) | WISKEY-ONECLICK-2630 |
| [RELEASE-2631-ALL](tasks/RELEASE-2631-ALL.md) | V1 | DONE | RELEASE-2631-ALL - the 2.63.1 combined release (2.63.0 plus the 2.63.1 rows) | — |
| [HEADER-ORDER-WARMUP-2631](tasks/HEADER-ORDER-WARMUP-2631.md) | V1 | REVIEW | HEADER-ORDER-WARMUP-2631 - the header-order wall M3 frame check on the production build; its gate quarantine entry removed once green there | — |
| [PIXEL-NOTICE-DARK-2631](tasks/PIXEL-NOTICE-DARK-2631.md) | V1 | REVIEW | PIXEL-NOTICE-DARK-2631 - the 'wall notice board, all dark' pixel shot (41 px over a 40 px limit under pool load): find the unstable pixels, fix the cause or the mask | — |
| [BULK-REBOOT-2631](tasks/BULK-REBOOT-2631.md) | V1 | REVIEW | Reboot all cameras of a recorder and reboot the recorder (Hikvision; Provision-ISR recorder only) | — |
| [GATE-FLAKES-2640](tasks/GATE-FLAKES-2640.md) | V1 | REVIEW | Gate flakes: the repeat offenders of the 2.59-2.63 gates fixed at the cause (2.63.x row) | — |
| [AKUVOX-CONTRACT-2631](tasks/AKUVOX-CONTRACT-2631.md) | V1 | REVIEW | Arx's reading of WisKey's Akuvox door-release answer aligned with WisKey's contract of 12.12: a missing relay sample neutral, the twelve pre-send codes worded | AKUVOX-UNLOCK-2621, REVIEW-FIXES-2631 |
| [CAMGEAR-2631](tasks/CAMGEAR-2631.md) | V1 | REVIEW | CAMGEAR-2631 - the single-camera screen froze on Provision-ISR recorder cameras (gear, quality, day timeline): a recorder clock label is never used as a time zone | — |
| [NMC-VIDEO-2632](tasks/NMC-VIDEO-2632.md) | V1 | REVIEW | NMC live video: WebRTC answer bound, per-recorder stream sync, no needless go2rtc rewrites | — |
| [H265-FIRST-2640](tasks/H265-FIRST-2640.md) | V1 | REVIEW | H.265 first: device-level H.265 detection, decode watchdog with step-down, H.265+ tolerance, neutral encoding layouts, transcode cap 4 | — |
| [RELEASE-2632-ALL](tasks/RELEASE-2632-ALL.md) | V1 | DONE | RELEASE-2632-ALL - the 2.63.2 release (2.63.1 plus NMC-VIDEO-2632, FIX-2632-REVIEW, COLORFIX-FRAME-2633) | — |
| [MONTHLY-REPORT-EMAIL-2650](tasks/MONTHLY-REPORT-EMAIL-2650.md) | V1 | REVIEW | Full monthly building-manager report by e-mail (2.64.0 row) | — |
| [ALARM-PROCEDURE-2660](tasks/ALARM-PROCEDURE-2660.md) | V1 | REVIEW | Operator alarm procedure, stage 1: steps per incident type, assignment, classified closing, per-station jump to the incident | — |
| [SELF-HEAL-2660](tasks/SELF-HEAL-2660.md) | V1 | REVIEW | Self-healing cameras: a dropped camera is restarted by the system within the installer's limits, a ticket only if that did not help | — |
| [SHIFT-HANDOVER-2640](tasks/SHIFT-HANDOVER-2640.md) | V1 | REVIEW | Shift summary and handover: one screen for the change of shift (summary tiles, handover notes and open items, acknowledgement, history) | — |
| [VIEWING-REPORT-2640](tasks/VIEWING-REPORT-2640.md) | V1 | REVIEW | Camera viewing report: who watched which camera, when, how long, live or recorded, what was exported (2.64 row) | — |
| [PROVISION-H265-PROFILES-2640](tasks/PROVISION-H265-PROFILES-2640.md) | V1 | REVIEW | Provision-ISR (and Hikvision): H.264, H.265 and H.265+ through Arx's encoding tool, with an exact undo | — |
| [WALL-PERF-2640](tasks/WALL-PERF-2640.md) | V1 | REVIEW | Camera wall performance: no backdrop blur over live video, decode-shortage watch, the wall makes room | — |
| [WHATS-NEW-2640](tasks/WHATS-NEW-2640.md) | V1 | REVIEW | A "What's new" card that really fills: the update screen's notes from the bundled changelog (no network) | — |
| [FIX-2632-REVIEW](tasks/FIX-2632-REVIEW.md) | V1 | REVIEW | FIX-2632-REVIEW - the 2.63.2 code review findings: watched streams are not re-created, sync audit on change, forced rewrite, failed recorders shown | NMC-VIDEO-2632 |
| [COLORFIX-FRAME-2633](tasks/COLORFIX-FRAME-2633.md) | V1 | REVIEW | Colour fix: no picture lost after a keyframe (unit guard before the metadata filter) | — |
| [SW-TOGGLE-LTR-2640](tasks/SW-TOGGLE-LTR-2640.md) | V1 | REVIEW | Shared switch: the ON knob stays inside the track in the English (LTR) interface | — |
| [HA-2701-READY-2640](tasks/HA-2701-READY-2640.md) | V1 | REVIEW | Home Assistant 2027.1 readiness: an orange health warning when the installed WisKey requirements cannot be met, and the legacy trigger behavior values in the automation compatibility scan (2.64.0 row) | WISKEY-BUNDLE-2631 |
| [SETTINGS-SPLIT-2640](tasks/SETTINGS-SPLIT-2640.md) | V1 | REVIEW | Settings screen chunk split: tab rows load with their tab (2.63.x row) | — |
| [RECORDING-PROOF-2640](tasks/RECORDING-PROOF-2640.md) | V1 | REVIEW | Recording proof: a nightly check per camera (gaps, days kept against a target), a morning alert, a monthly certificate | — |
| [RECORDING-CERT-2650](tasks/RECORDING-CERT-2650.md) | V1 | REVIEW | Recording proof stage 2: the signed monthly recording certificate per site (history, PDF, verification code and QR, automatic on the 1st) | RECORDING-PROOF-2640 |
| [SITE-HANDOVER-2640](tasks/SITE-HANDOVER-2640.md) | V1 | REVIEW | Site handover report (one-click PDF) and equipment register (2.64 row) | — |
| [RELEASE-2640-ALL](tasks/RELEASE-2640-ALL.md) | V1 | DONE | RELEASE-2640-ALL - the 2.64.0 release (2.63.2 plus HA-2701-READY, SETTINGS-SPLIT, RECORDING-PROOF, SITE-HANDOVER) | — |
| [ALARM-FOLLOWUPS-2641](tasks/ALARM-FOLLOWUPS-2641.md) | V1 | REVIEW | The incident pill covers nothing of the first row, the live event mode is out of the entry chunk, tokens for the procedure's px literals | ALARM-PROCEDURE-2660 |
| [REPORTS-FLAKES-2641](tasks/REPORTS-FLAKES-2641.md) | V1 | REVIEW | The recording proof can be chosen in the monthly report, an English report on a Hebrew page is English, three tests that failed only in full gates | MONTHLY-REPORT-EMAIL-2650 |
| [HANDOVER-FIX-2641](tasks/HANDOVER-FIX-2641.md) | V1 | REVIEW | Site handover report: readable Hebrew camera cards, no private names or hardware addresses, no false readiness findings, grouped open issues | SITE-HANDOVER-2640 |
| [KIOSK-WALL-2641](tasks/KIOSK-WALL-2641.md) | V1 | REVIEW | The kiosk wall and the wall display make room on a device short of decoding, and a camera that was away comes back | WALL-PERF-2640 |
| [RECORDER-DOWN-2641](tasks/RECORDER-DOWN-2641.md) | V1 | REVIEW | A recorder that is down is said to be down, by name: one verdict, checked live video, one alert, cameras not left online | — |
| [PROOF-FIX-2641](tasks/PROOF-FIX-2641.md) | V1 | REVIEW | Recording proof: the strict check for cameras that record around the clock, one alert per cause, the first night, still filling | RECORDING-PROOF-2640, RECORDING-CERT-2650 |
| [RELEASE-2641-ALL](tasks/RELEASE-2641-ALL.md) | V1 | DONE | RELEASE-2641-ALL - the 2.64.1 release (2.64.0 plus ALARM-FOLLOWUPS, REPORTS-FLAKES, HANDOVER-FIX, KIOSK-WALL, RECORDER-DOWN, PROOF-FIX) | — |
| [REPORT-UPTIME-2650](tasks/REPORT-UPTIME-2650.md) | V1 | REVIEW | Monthly report: a recorder's outage counts for its cameras; nvr.offline and superseded rows are one outage; the note names the waiting times that are set; quiet notices and short silences of before 2.64.1 stay on the recorder's row; camera-only line with the recorder alerts off | PROOF-FIX-2641 |
| [HARDEN-2660](tasks/HARDEN-2660.md) | V1 | REVIEW | The server always uses the pure Python HTTP parser; the add-on base image upgrades its packages; a generic client name for the upstream check | — |
| [CLEAN-TEXT-2660](tasks/CLEAN-TEXT-2660.md) | V1 | REVIEW | Small text-safety fixes: an unknown browser family is one fixed word, and the whole secret leaves logs and stored text | — |
| [TEXTS-FLAKES-2660](tasks/TEXTS-FLAKES-2660.md) | V1 | REVIEW | Counted texts read right for one (and two in Hebrew), Latin ligatures in the fallback PDFs, and tests that failed once | — |
| [REPORTS-ACCESS-2660](tasks/REPORTS-ACCESS-2660.md) | V1 | REVIEW | A compact handover report card, and the recording certificates for building-report readers | RECORDING-CERT-2650, PROOF-FIX-2641 |
| [REPORTS-SCOPE-2660](tasks/REPORTS-SCOPE-2660.md) | V1 | REVIEW | The recording lists follow the reader's camera scope | REPORTS-ACCESS-2660 |
| [WALL-FOLLOWUPS-2660](tasks/WALL-FOLLOWUPS-2660.md) | V1 | REVIEW | Follow-ups of the wall work: silent cameras, alert tile, rotation hint, opaque banner, kiosk header | KIOSK-WALL-2641 |
| [RELEASE-2660-ALL](tasks/RELEASE-2660-ALL.md) | V1 | DONE | RELEASE-2660-ALL - 2.66.0 (release/2650-all plus HARDEN, CLEAN-TEXT, TEXTS-FLAKES, REPORTS-ACCESS, REPORTS-SCOPE, WALL-FOLLOWUPS, GATE-REDS) | — |
| [GATE-REDS-2660](tasks/GATE-REDS-2660.md) | V1 | REVIEW | Specs red on v2.64.1, the flaky tests of gate 2641r1, the gate's one-project header rule | — |
| [RELEASE-2660-FIX](tasks/RELEASE-2660-FIX.md) | V1 | DONE | The fixes of the red full gate run2660r1: the total after "מתוך", the count-form recordings and baselines, two registry items | RELEASE-2660-ALL |
| [SUPPORT-WINDOW-2670](tasks/SUPPORT-WINDOW-2670.md) | V1 | REVIEW | A support window for the installer: time-limited access that closes by itself | — |
| [SHIFT-AUTO-2670](tasks/SHIFT-AUTO-2670.md) | V1 | REVIEW | The shift summary and the camera viewing report send themselves (off by default) | SHIFT-HANDOVER-2640, MONTHLY-REPORT-EMAIL-2650 |
| [EVIDENCE-LINK-2680](tasks/EVIDENCE-LINK-2680.md) | V1 | REVIEW | Hand an investigation file over by a temporary, protected link (off by default) | — |
| [REPORT-MORE-2670](tasks/REPORT-MORE-2670.md) | V1 | REVIEW | The monthly report's camera health and availability sections follow the reader's camera scope; five review follow-ups | REPORTS-SCOPE-2660, REPORT-UPTIME-2650 |
| [COUNT-NOUNS-2670](tasks/COUNT-NOUNS-2670.md) | V1 | REVIEW | A counted text names what it counts; numbers beside table words take the count form | TEXTS-FLAKES-2660 |
| [RELEASE-2670-ALL](tasks/RELEASE-2670-ALL.md) | V1 | DONE | RELEASE-2670-ALL - 2.67.0 (2.66.0 plus SUPPORT-WINDOW, SHIFT-AUTO, EVIDENCE-LINK, REPORT-MORE, COUNT-NOUNS, ALARM-STATS, INCIDENTS-SCOPE-LIMIT, SHIFT-SCOPE-LIMIT, WALL-MORE, PERSON-VALIDUNTIL, PROOF-WEAKER-COUNT, WIRE-NULL-TIMES, SUPPORT-WINDOW-READCONN, DEVICES-LIVE-REDS) | — |
| [ALARM-STATS-2670](tasks/ALARM-STATS-2670.md) | V1 | REVIEW | The operator's alarm procedure, stage 2: which detector needs a look, response times, and the queue of open alarms | ALARM-PROCEDURE-2660 |
| [INCIDENTS-SCOPE-LIMIT-2670](tasks/INCIDENTS-SCOPE-LIMIT-2670.md) | V1 | REVIEW | The incidents list filters by permission before it caps | ALARM-PROCEDURE-2660 |
| [SHIFT-SCOPE-LIMIT-2670](tasks/SHIFT-SCOPE-LIMIT-2670.md) | V1 | REVIEW | The shift summary's incidents section filters by permission before it caps | INCIDENTS-SCOPE-LIMIT-2670, SHIFT-HANDOVER-2640 |
| [WALL-MORE-2670](tasks/WALL-MORE-2670.md) | V1 | REVIEW | Wall follow-ups of the review of 15.12: a red browser case for the late first picture, two tiles of one camera, the watch reset, the retry key's name and focus, the kiosk health pill | WALL-FOLLOWUPS-2660 |
| [PERSON-VALIDUNTIL-2670](tasks/PERSON-VALIDUNTIL-2670.md) | V1 | REVIEW | A person without an end date answers the access-control person editor and writes: valid_until (and its siblings) nullable in the response models | — |
| [PROOF-WEAKER-COUNT-2670](tasks/PROOF-WEAKER-COUNT-2670.md) | V1 | REVIEW | Recording proof: counts.weaker counts cameras in the weaker state only - explained and pinned by characterization tests (no code change) | — |
| [WIRE-NULL-TIMES-2670](tasks/WIRE-NULL-TIMES-2670.md) | V1 | REVIEW | Three answers with a time that is null while something is pending (HA entity before its state, a running automation run, a managed WisKey run) and the trace of a running run no longer answers 500 | PERSON-VALIDUNTIL-2670 |
| [SUPPORT-WINDOW-READCONN-2670](tasks/SUPPORT-WINDOW-READCONN-2670.md) | PILOT | REVIEW | The installer's two read routes answer their refusal while the write lock is held; kept refusal rows written by the support window's closer (two rounds, the security review of 16.12) | SUPPORT-WINDOW-2670 |
| [DEVICES-LIVE-REDS-2670](tasks/DEVICES-LIVE-REDS-2670.md) | V1 | REVIEW | Live specs red on the tablet / phone: evidence-devices, evidence-plan-studio-4 and the ALLON page of evidence-area-redesign follow the product (test drift; no product change) | GATE-REDS-2660 |
| [STUDIO-ROOM-OCCLUDE](tasks/STUDIO-ROOM-OCCLUDE.md) | V1 | REVIEW | Plan studio on the tablet: a selected room stays in sight - it no longer disappears behind a wall after the room focus | DEVICES-LIVE-REDS-2670 |
| [DEVICES-MOCK-VIEWPORTS](tasks/DEVICES-MOCK-VIEWPORTS.md) | V1 | REVIEW | The mocked devices fixture group runs evidence-devices on the tablet and the phone as well as the desktop | DEVICES-LIVE-REDS-2670 |
| [TENANTS-CORE-2690](tasks/TENANTS-CORE-2690.md) | V2 | REVIEW | Tenant Relations foundation: units and cards, activity log, settings, permissions and roles, module switch, category shell | — |
| [TENANTS-WA-2690](tasks/TENANTS-WA-2690.md) | V2 | REVIEW | Tenant Relations: the two WhatsApp uses on the shared number - share, code allowance, consent basis | TENANTS-CORE-2690 |
| [TENANTS-STRUCT-2690](tasks/TENANTS-STRUCT-2690.md) | V2 | REVIEW | Tenant Relations: structure editor - wizard, per-floor edit, rename / merge / remove with a move, file import with a preview | TENANTS-CORE-2690 |
| [TENANTS-RESIDENTS-2690](tasks/TENANTS-RESIDENTS-2690.md) | V2 | REVIEW | Tenant Relations: the residents screen - tree, building picture, card panel, card editing, paired phones | TENANTS-CORE-2690 |
| [TENANTS-GATE-2690](tasks/TENANTS-GATE-2690.md) | V2 | REVIEW | Tenant Relations: the residents' gate and device pairing (server) - building links, one-time code, device credential, sessions, limits, revoke | TENANTS-CORE-2690, TENANTS-WA-2690 |
| [TENANTS-BOARD-2690](tasks/TENANTS-BOARD-2690.md) | V2 | REVIEW | Tenant Relations: notice board as a tab, notice-board-only mode, site kind and its vocabulary | TENANTS-CORE-2690 |
| [TENANTS-PAGE-2690](tasks/TENANTS-PAGE-2690.md) | V2 | REVIEW | Tenant Relations: the residents' page - own bundle, pairing screens, home frame, settings, offline, both languages | TENANTS-GATE-2690 |
| [TENANTS-MSG-2690](tasks/TENANTS-MSG-2690.md) | V2 | REVIEW | Tenant Relations: messages - audience, preview, delivery to app / board / WhatsApp, receipts, reminder | TENANTS-CORE-2690, TENANTS-WA-2690, TENANTS-GATE-2690 |
| [TENANTS-LINK-2690](tasks/TENANTS-LINK-2690.md) | V2 | REVIEW | Tenant Relations: the app link - per-building link, send to one or many, printed sheet, download page, release offer | TENANTS-GATE-2690, TENANTS-WA-2690, TENANTS-RESIDENTS-2690 |
| [TENANTS-INBOX-2690](tasks/TENANTS-INBOX-2690.md) | V2 | REVIEW | Tenant Relations: inquiries - resident side, inbox, replies, turn into a service ticket | TENANTS-GATE-2690, TENANTS-PAGE-2690 |
| [TENANTS-PAY-2690](tasks/TENANTS-PAY-2690.md) | V2 | REVIEW | Tenant Relations: payment tracking - demands, per-apartment state, 'I paid', approval, reminders, export | TENANTS-GATE-2690, TENANTS-PAGE-2690 |
| [TENANTS-ANDROID-2690](tasks/TENANTS-ANDROID-2690.md) | V2 | REVIEW | Tenant Relations: the residents' Android app - flavor, credential storage, single origin, self-update checks, signing configuration | TENANTS-GATE-2690, TENANTS-PAGE-2690, TENANTS-LINK-2690 |
| [TENANTS-FILE-2690](tasks/TENANTS-FILE-2690.md) | V2 | REVIEW | Tenant Relations: the resident file and the apartment file - six parts, history, logged reveal, export | TENANTS-RESIDENTS-2690, TENANTS-MSG-2690, TENANTS-INBOX-2690, TENANTS-PAY-2690 |
| [TENANTS-PRIVACY-2690](tasks/TENANTS-PRIVACY-2690.md) | V2 | REVIEW | Tenant Relations: consent question, opt-out, retention pass, purge, 'my data' export and erasure, backup rules | TENANTS-GATE-2690, TENANTS-PAGE-2690, TENANTS-MSG-2690, TENANTS-INBOX-2690, TENANTS-PAY-2690 |
| [TENANTS-ANSWERS-A-2690](tasks/TENANTS-ANSWERS-A-2690.md) | V2 | REVIEW | Tenant Relations: the owner's answers of 16.12, part A - the gate's join limits, timeouts and tracking table, invitation rules, residents' WhatsApp inbound off by default, WhatsApp reminders, the page name and logos, waiting phones, the administrator's one-time join code, the app name | TENANTS-GATE-2690, TENANTS-LINK-2690, TENANTS-WA-2690, TENANTS-PAGE-2690 |
| [TENANTS-ANSWERS-B-2690](tasks/TENANTS-ANSWERS-B-2690.md) | V2 | REVIEW | Tenant Relations: the owner's answers of 16.12, part B - the note of 'I paid', boards of no building, structure editors, consents and notes in the import, merging duplicate cards, the resident on a ticket, the alarm statistics' thresholds, editing canned replies, the names in the message preview | TENANTS-PAY-2690, TENANTS-MSG-2690, TENANTS-INBOX-2690, TENANTS-STRUCT-2690 |
| [AKUVOX-MEDIA-2700](tasks/AKUVOX-MEDIA-2700.md) | V1 | REVIEW | An intercom station's picture and live video whatever its maker and whether WisKey sent its host: WisKey's published route, the maker's default path, or the station's camera in the home system through the bridge | — |
| [FLAKES-2700](tasks/FLAKES-2700.md) | V1 | REVIEW | The 2.67 gate's flaky tests: two backend test bugs with a proven cause, the platform sign-in without the extra /me lookup, the tickets board's no-scroll check hardened (the 2.70 train) | — |
| [TICKETS-NOSCROLL-FLAKE-2670](tasks/TICKETS-NOSCROLL-FLAKE-2670.md) | V1 | DONE | The tickets board at 1440x900 scrolled once in the 2.66 gate (layout-noscroll-1366.spec.ts:129): investigated, not reproduced; the spec's settle hardened | — |
| [TENANTS-PRIVACY-ON-BEHALF](tasks/TENANTS-PRIVACY-ON-BEHALF.md) | V2 | REVIEW | Tenant Relations: a privacy request (a copy or erasure) recorded by the management on a resident's behalf - the operator's dialog with the attested channel, the notice to the resident, 'I did not ask for this', the erasure wait and the limits (the 2.71 train) | TENANTS-PRIVACY-2690 |
| [AKUVOX-MEDIA-NOMEDIA-2700](tasks/AKUVOX-MEDIA-NOMEDIA-2700.md) | V1 | REVIEW | A WisKey contract row with a host and no published video route means 'no video now': no default path guessed and the station stream removed (the 2.70 train) | AKUVOX-MEDIA-2700 |
| [TENANTS-WA-AUDIT-FLAKE](tasks/TENANTS-WA-AUDIT-FLAKE.md) | V2 | REVIEW | test_tenants_wa_2690 met 'database is locked' under the runner's load (full gate run 1 of 2.69): a deterministic wait and a 20-run proof | TENANTS-WA-2690 |
| [RELEASE-2690-TRAIN](tasks/RELEASE-2690-TRAIN.md) | V1 | DONE | RELEASE-2690-TRAIN - 2.69.0 (2.67.0 plus Tenant Relations phase 1A: CORE, WA, STRUCT, RESIDENTS, GATE, BOARD, PAGE, MSG, LINK, INBOX, PAY, ANDROID, FILE, PRIVACY, ANSWERS-A, ANSWERS-B; and AKUVOX-MEDIA-2700) | — |
| [TENANTS-MULTI-UNIT](tasks/TENANTS-MULTI-UNIT.md) | V2 | REVIEW | Tenant Relations: one person, several units - a card's extra units in the same building, messages once per person, payments per unit (the 2.70 train) | TENANTS-CORE-2690 |
| [WISKEY-REFUSAL-HE](tasks/WISKEY-REFUSAL-HE.md) | V1 | REVIEW | A WisKey refusal code is never shown raw: a Hebrew and English catalogue of the known codes, a general sentence for an unknown one, the code in a folded 'Technical details' block (the 2.70 train) | — |
| [RELEASE-2700-TRAIN](tasks/RELEASE-2700-TRAIN.md) | V1 | DONE | RELEASE-2700-TRAIN - 2.70.0 (2.69.0 plus TENANTS-MULTI-UNIT, FLAKES-2700, WISKEY-REFUSAL-HE and AKUVOX-MEDIA-NOMEDIA-2700) | — |
| [ACCESS-CENTER-UNAVAILABLE-TYPE](tasks/ACCESS-CENTER-UNAVAILABLE-TYPE.md) | V1 | REVIEW | The entry center's frontend type IntercomCameraAccess lists 'unavailable', which the backend answers since AKUVOX-MEDIA-NOMEDIA-2700 | AKUVOX-MEDIA-NOMEDIA-2700 |
| [WISKEY-SNAPSHOT-ONLY-RTSP](tasks/WISKEY-SNAPSHOT-ONLY-RTSP.md) | V1 | BACKLOG | Still-only door stations (R29S): live video only once WisKey publishes an RTSP route for them; until then snapshot-only with the home-system camera as the fallback | AKUVOX-MEDIA-NOMEDIA-2700 |
| [GATE-BUILD-RESIDENT](tasks/GATE-BUILD-RESIDENT.md) | V1 | REVIEW | The release gate builds the residents' page it tests (npm run build:resident, category build_resident) and hands it to every Playwright run as SW_RESIDENT_BUNDLE (the 2.71 train) | — |
| [DOOR-AUTOMATION-SHARD-DB-FLAKE](tasks/DOOR-AUTOMATION-SHARD-DB-FLAKE.md) | V1 | REVIEW | 26 setup errors in one backend shard of the 2.70 gate: test apps' pooled database connections reached the open-file limit; they are closed after every test (the 2.71 train) | — |
| [RELEASE-2710-TRAIN](tasks/RELEASE-2710-TRAIN.md) | V1 | DONE | RELEASE-2710-TRAIN - 2.71.0 (2.70.0 plus GATE-BUILD-RESIDENT, DOOR-AUTOMATION-SHARD-DB-FLAKE, ACCESS-CENTER-UNAVAILABLE-TYPE and TENANTS-PRIVACY-ON-BEHALF) | — |
| [TENANTS-PRIVACY-FORMER-TENANT](tasks/TENANTS-PRIVACY-FORMER-TENANT.md) | V2 | REVIEW | Tenant Relations: the management records a copy request for a former resident (card removed, not yet purged) | TENANTS-PRIVACY-ON-BEHALF |
| [TEST-APP-TIMER-LEAK](tasks/TEST-APP-TIMER-LEAK.md) | V1 | REVIEW | A finished test's app leaves an automation timer running: it fires later and opens a database whose test folder is gone (backend shard 2 of the 2.70 gate run 1) | — |
| [RESIDENT-BUNDLE-HEADROOM](tasks/RESIDENT-BUNDLE-HEADROOM.md) | V2 | REVIEW | The residents' page has 513 bytes left of its 43,008-byte budget: a small weight saving before the next feature on the page, the cap not raised | — |
| [GATE-FLAKES-2720](tasks/GATE-FLAKES-2720.md) | V2 | REVIEW | Full-gate flakes seen in the 2.70 and 2.71 full runs: stabilise each one or quarantine it with a ticket | — |
| [HA-2701-PREP-2720](tasks/HA-2701-PREP-2720.md) | V2 | REVIEW | Compatibility tests for Home Assistant 2027.1: an action on an entity of another domain, run history by finish type, the new press names - against simulated data | — |
| [TENANTS-PRIVACY-BEHALF-HARDEN-2720](tasks/TENANTS-PRIVACY-BEHALF-HARDEN-2720.md) | V2 | REVIEW | Tenant Relations: remaining findings of review R3 on the erase-on-behalf path | TENANTS-PRIVACY-ON-BEHALF |
| [TENANTS-PRIVACY-PHONE-SWAP-2730](tasks/TENANTS-PRIVACY-PHONE-SWAP-2730.md) | V2 | REVIEW | Tenant Relations: check and close the path where a manager swaps a card's number for their own, pairs the phone and requests erasure from the app without waiting or a second manager | TENANTS-PRIVACY-BEHALF-HARDEN-2720 |
| [REMOTE-SIGNIN-TESTS-2720](tasks/REMOTE-SIGNIN-TESTS-2720.md) | V2 | REVIEW | Remote sign-in test coverage from review F2 of 2.70 | — |
| [TENANTS-PAY-BY-SIZE-2730](tasks/TENANTS-PAY-BY-SIZE-2730.md) | V2 | REVIEW | Tenant Relations: the amount of a payment request by unit type or by area, with a preview | — |
| [TENANTS-RESIDENT-KEY-2730](tasks/TENANTS-RESIDENT-KEY-2730.md) | V2 | IN_PROGRESS | Tenant Relations: a separate signing key for the residents' app, and the first package on the download page | — |
| [TENANTS-DEMO-2730](tasks/TENANTS-DEMO-2730.md) | V2 | REVIEW | Tenant Relations in demo mode | — |
| [TENANTS-LAUNCH-KIT-2730](tasks/TENANTS-LAUNCH-KIT-2730.md) | V2 | REVIEW | Tenant Relations launch kit: a guide for a management company, a draft privacy notice for residents, and a checklist for the first site | — |
| [TENANTS-1B-CR-2740](tasks/TENANTS-1B-CR-2740.md) | V2 | REVIEW | Tenant Relations phase 1B: change request and security design | — |
| [TENANTS-COMMITTEE-SCREEN-2740](tasks/TENANTS-COMMITTEE-SCREEN-2740.md) | V2 | REVIEW | Tenant Relations 1B: the committee and permissions screen - explicit committee membership per card, device approval for committee mode, the building's committee settings, recent actions | TENANTS-1B-CR-2740 |
| [TENANTS-COMMITTEE-MODE-2740](tasks/TENANTS-COMMITTEE-MODE-2740.md) | V2 | REVIEW | Tenant Relations 1B: committee mode on the residents' page - inquiries addressed to the committee, approval of payment reports, a message to the building; a separate part loaded only for a committee member, with its own size cap | TENANTS-COMMITTEE-SCREEN-2740, RESIDENT-BUNDLE-HEADROOM |
| [TENANTS-COMMITTEE-SCHEDULES-2740](tasks/TENANTS-COMMITTEE-SCHEDULES-2740.md) | V2 | REVIEW | Tenant Relations 1B: schedule values exposed to the committee - one value of one schedule slot inside a bound, with undo; a sensitive item waits for a manager's approval; simulated devices only | TENANTS-COMMITTEE-SCREEN-2740, TENANTS-COMMITTEE-MODE-2740 |
| [TENANTS-WISKEY-GRANTS-CONTRACT-2740](tasks/TENANTS-WISKEY-GRANTS-CONTRACT-2740.md) | V2 | REVIEW | Tenant Relations 1B: the interface contract with WisKey for granting and revoking a resident's door access and a guest code - documents, schemas and fixtures only | TENANTS-1B-CR-2740 |
| [BASE-IMAGE-ALPINE324-2750](tasks/BASE-IMAGE-ALPINE324-2750.md) | V2 | BACKLOG | A supported base image for the add-on (Alpine 3.24) with updated ffmpeg, poppler and openssl | — |
| [NMC-FIELD-FIXES-2750](tasks/NMC-FIELD-FIXES-2750.md) | V2 | BACKLOG | Fixes for what turns up in the first installation at the first field site | — |
| [WISKEY-RC28-BUNDLE-2750](tasks/WISKEY-RC28-BUNDLE-2750.md) | V2 | BACKLOG | Accept the corrected WisKey package and place it in the add-on | — |
| [GATE-SPEED-ANALYSIS-2720](tasks/GATE-SPEED-ANALYSIS-2720.md) | V2 | REVIEW | Analysis of the full-gate run times | — |
| [OPS-GUIDE-UPDATE-2720](tasks/OPS-GUIDE-UPDATE-2720.md) | V2 | REVIEW | Update the field installation guide to the latest version | — |
| [PUBLIC-ORIGIN-SPLIT](tasks/PUBLIC-ORIGIN-SPLIT.md) | V2 | REVIEW | A dedicated host name for the public pages, separate from the remote operator interface | — |
| [GATE-JOIN-LINK-SHARE](tasks/GATE-JOIN-LINK-SHARE.md) | V2 | REVIEW | One network cannot fill a building's join window alone | — |
| [GATE-LINK-READ-COUNT](tasks/GATE-LINK-READ-COUNT.md) | V2 | REVIEW | The building link read window counts only after the link is found | — |
| [GATE-JOIN-CODE-EDGES](tasks/GATE-JOIN-CODE-EDGES.md) | V2 | REVIEW | Administrator join code: not burned when a request is refused after matching, and the administrator is told when the number is on hold | — |
| [GATE-EDGE-VISIBILITY](tasks/GATE-EDGE-VISIBILITY.md) | V2 | REVIEW | Request line and counters for the public gate, and a cap on the failure line | — |
| [ADDON-OPTION-TEXT](tasks/ADDON-OPTION-TEXT.md) | V2 | REVIEW | The description of the tickets_public option also mentions the residents' gate | — |
| [GATE-ANCHOR-RELCHECK](tasks/GATE-ANCHOR-RELCHECK.md) | V2 | REVIEW | A known failure in the release readiness check, such as the UI build stamp, must not disqualify a full run from serving as the base of a targeted run | — |
| [GATE-POOL-CHUNKS](tasks/GATE-POOL-CHUNKS.md) | V2 | REVIEW | Split the broad Playwright jobs into chunks of one or two workers | — |
| [GATE-BACKEND-RECYCLE](tasks/GATE-BACKEND-RECYCLE.md) | V2 | REVIEW | Run the backend tests in several short processes in sequence so memory does not grow over the run | — |
| [GATE-MEM-RECAL](tasks/GATE-MEM-RECAL.md) | V2 | REVIEW | Recalibrate the engine's memory estimate for each backend test chunk | — |
| [BACKEND-TEST-MEM](tasks/BACKEND-TEST-MEM.md) | V2 | BACKLOG | Find why backend test memory grows with the number of tests | — |
| [TENANTS-CARD-DEVICE-BUTTONS-2730](tasks/TENANTS-CARD-DEVICE-BUTTONS-2730.md) | V2 | REVIEW | Tenant Relations: two buttons on the resident card of the management screen - approve a device that waits for approval, and cancel the hold of a number that was put on hold | TENANTS-PRIVACY-ON-BEHALF |
| [TENANTS-PRIVACY-NOTICE-LINK-2730](tasks/TENANTS-PRIVACY-NOTICE-LINK-2730.md) | V2 | REVIEW | Tenant Relations: a privacy notice link set by the manager, on the residents' sign-in screen and on the printed join page | RESIDENT-BUNDLE-HEADROOM |
| [TENANTS-IMPORT-SAME-FILE-UNITS-2730](tasks/TENANTS-IMPORT-SAME-FILE-UNITS-2730.md) | V2 | REVIEW | Tenant Relations: in a resident import, an additional unit may refer to an apartment that is created in the same file, so the file need not be imported twice | — |
| [DEVICES-ROLLBACK-4XX-2720](tasks/DEVICES-ROLLBACK-4XX-2720.md) | V2 | REVIEW | Regression in the devices evidence spec: the test 'REAL action route ... a 4xx answer rolls the control back' fails on all three viewports | — |
| [TENANTS-NUMBER-CHANGE-HISTORY-2730](tasks/TENANTS-NUMBER-CHANGE-HISTORY-2730.md) | V2 | REVIEW | Tenant Relations: after a card's number is changed, whoever pairs the new number must not see the previous holder's inquiries or receive the full copy | TENANTS-PRIVACY-PHONE-SWAP-2730 |
| [MIRROR-BIND-ON-START-2720](tasks/MIRROR-BIND-ON-START-2720.md) | V2 | REVIEW | The automations and schedules mirrors bind to the database only on the first request to their routes: after an add-on restart, until someone opens those screens, an armed door automation may ignore automation_triggered | — |
| [RELEASE-2720-TRAIN](tasks/RELEASE-2720-TRAIN.md) | V1 | DONE | RELEASE-2720-TRAIN - 2.72.0 (2.71.0 plus the 2.72 rows that pass their runner entry check) | — |
| [TENANTS-ERASE-SURVIVES-DEPARTURE-2730](tasks/TENANTS-ERASE-SURVIVES-DEPARTURE-2730.md) | V2 | REVIEW | An open erase request of a resident whose card was removed is dropped by the hourly purge, and the content stays | — |
| [TENANTS-FORMER-RESIDENT-REQUESTS-2730](tasks/TENANTS-FORMER-RESIDENT-REQUESTS-2730.md) | V2 | REVIEW | A former resident (card removed, not yet purged) has no way to ask for a copy or an erase while their data is still kept | — |
| [TENANTS-MOVE-START-DATE-2730](tasks/TENANTS-MOVE-START-DATE-2730.md) | V2 | REVIEW | A card moved to another unit shows the previous resident's payment rows of that unit, in the app and in the copy | — |
| [TENANTS-RESTORE-REPLAYS-REMOVAL-2730](tasks/TENANTS-RESTORE-REPLAYS-REMOVAL-2730.md) | V2 | REVIEW | Restoring a backup taken before a resident left brings the departed resident back as active (replace mode) | — |
| [TENANTS-PAY-NO-DATE-START-2730](tasks/TENANTS-PAY-NO-DATE-START-2730.md) | V2 | REVIEW | A new resident with no move-in date sees every period of the unit in the payments tab (the security document says otherwise) | — |
| [TENANTS-PRIVACY-LOG-BUILDING-2730](tasks/TENANTS-PRIVACY-LOG-BUILDING-2730.md) | V2 | REVIEW | After a card moves between buildings, the log rows of its privacy request are written under the first building | — |
| [AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730](tasks/AUTH-REPLACE-ENDS-LIKE-LOGOUT-2730.md) | V2 | REVIEW | A home-system sign-in that replaces an Arx session ends less than a logout does | — |
| [STUDIO-ISO-WALL-SEGMENT-2730](tasks/STUDIO-ISO-WALL-SEGMENT-2730.md) | V2 | REVIEW | In the overall iso view the existing cutaway keeps the south-west wall run at full height, so a room behind it cannot be clicked | — |
| [FLAKE-TICKETS-CAL-2730](tasks/FLAKE-TICKETS-CAL-2730.md) | V2 | REVIEW | evidence-tickets-calendar.spec.ts:47 [mobile] is quarantined as flaky: find the root cause, fix it and lift the quarantine before 2026-12-25 | — |
| [TENANTS-EDITOR-PHONE-FIT-2730](tasks/TENANTS-EDITOR-PHONE-FIT-2730.md) | V2 | REVIEW | Tenant Relations: on a phone the resident card editor holds about 50 px more than it shows, so its dialog scrolls | — |
| [TENANTS-COMMITTEE-STEPUP-2740](tasks/TENANTS-COMMITTEE-STEPUP-2740.md) | V2 | REVIEW | Tenant Relations 1B: step-up on adding a committee member, resuming one, and naming the chair | — |
| [TENANTS-FORMER-RESIDENT-UI-2730](tasks/TENANTS-FORMER-RESIDENT-UI-2730.md) | V2 | REVIEW | Tenant Relations: the management screen can file a copy or erase request for a former resident | — |
| [TENANTS-UNIT-KIND-PARKING-2740](tasks/TENANTS-UNIT-KIND-PARKING-2740.md) | V2 | REVIEW | Tenant Relations: parking as a unit kind | — |
| [TENANTS-IMPORT-AREA-COLUMN-2730](tasks/TENANTS-IMPORT-AREA-COLUMN-2730.md) | V2 | REVIEW | Tenant Relations: an area column in the resident and unit import | — |
| [ADDON-OPTION-TRANSLATIONS-2730](tasks/ADDON-OPTION-TRANSLATIONS-2730.md) | V2 | REVIEW | The add-on has no translations folder: its options show raw keys in the configuration screen | — |
| [VENDOR-PORTAL-ORIGIN-CHECK-2730](tasks/VENDOR-PORTAL-ORIGIN-CHECK-2730.md) | V2 | REVIEW | The vendor portal's cookie routes get the same Origin check as the gate's cookie routes | — |
| [COOKIE-HOST-PREFIX-2740](tasks/COOKIE-HOST-PREFIX-2740.md) | V2 | REVIEW | Design note: moving the Arx and gate cookies from the __Secure- prefix to __Host- with Path=/ | — |
| [ESLINT-TESTS-2730](tasks/ESLINT-TESTS-2730.md) | V2 | REVIEW | eslint ignores frontend/tests: lint the test files too | — |
| [ORIGIN-HTTPS-ONLY-2730](tasks/ORIGIN-HTTPS-ONLY-2730.md) | V2 | REVIEW | Origin check on the public cookie routes: only the secure origin of the public hostname counts as the site's own | — |
| [COOKIE-HOST-PREFIX-PUBLIC-2740](tasks/COOKIE-HOST-PREFIX-PUBLIC-2740.md) | V2 | REVIEW | The resident gate and vendor portal cookies move to the __Host- prefix, with both names read during a transition | — |
| [TENANTS-IMPORT-TEMPLATE-2740](tasks/TENANTS-IMPORT-TEMPLATE-2740.md) | V2 | REVIEW | Tenant Relations: a downloadable import template naming every column the resident and unit import accepts | — |
| [GATE-JOIN-LIMITS-2730](tasks/GATE-JOIN-LIMITS-2730.md) | V2 | REVIEW | Resident gate joining: one network's share of a building keeps a ten-minute shape, its refusals show in health, and IPv6 joining is counted by a wider prefix | — |
| [HEALTH-PUBLIC-LINES-2730](tasks/HEALTH-PUBLIC-LINES-2730.md) | V2 | REVIEW | Health lines of the public surface: a 24-hour view for gate errors and requests without the client address, and a neutral state before the hostnames are compared | — |
| [TENANTS-GATE-PAIR-RESUME-2730](tasks/TENANTS-GATE-PAIR-RESUME-2730.md) | V2 | REVIEW | Tenant Relations: a resume pairing button in the resident card, and a live join code that passes a paused number | — |
| [AUTH-REPLACE-GAPS-2740](tasks/AUTH-REPLACE-GAPS-2740.md) | V2 | REVIEW | A sign-in that replaces a live session ends that session whatever its kind, on every sign-in path | — |
| [TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730](tasks/TENANTS-PRIVACY-DEPARTED-FOLLOWUPS-2730.md) | V2 | REVIEW | Tenant Relations privacy: the erase wait counts from a card's removal, the watch week survives an upgrade, and four hardening points | — |
| [STUDIO-ISO-SMALL-SCREENS-2730](tasks/STUDIO-ISO-SMALL-SCREENS-2730.md) | V2 | REVIEW | Studio: level 2's overview cutaway keeps the room clear from the perspective preset on the tablet and the phone | — |
| [RELEASE-2730-TRAIN](tasks/RELEASE-2730-TRAIN.md) | V2 | DONE | RELEASE-2730-TRAIN - 2.73.0 (2.72.0 plus the 2.73 rows that pass their runner entry check) | — |
| [RELEASE-2740-TRAIN](tasks/RELEASE-2740-TRAIN.md) | V2 | DONE | Release train 2.74.0: the Tenant Relations 1B committee rows, the WisKey grants contract, the import template, parking, the cookie prefix and the sign-in replace gaps | — |
| [TENANTS-GATE-PAIR-HOLD-ALERT-2750](tasks/TENANTS-GATE-PAIR-HOLD-ALERT-2750.md) | V2 | REVIEW | Tenant Relations: repeated pairing holds on one card raise a health warning for the manager | — |
| [TENANTS-NUMBER-CHANGE-CLOCK-2750](tasks/TENANTS-NUMBER-CHANGE-CLOCK-2750.md) | V2 | REVIEW | Tenant Relations: the number change hide rule compares sub-second times, so a previous holder's request made in the same second as the change is hidden too | — |
| [COOKIE-LEGACY-READ-REMOVE-2760](tasks/COOKIE-LEGACY-READ-REMOVE-2760.md) | V2 | BACKLOG | Remove the read of the legacy __Secure- cookie names of the resident gate and the vendor portal | — |
| [TENANTS-COMMITTEE-PHOTOS-PHONE-2750](tasks/TENANTS-COMMITTEE-PHOTOS-PHONE-2750.md) | V2 | REVIEW | Tenant Relations: the committee mode on the residents' page shows a committee inquiry's attached photo | — |
| [TENANTS-COMMITTEE-BUILDING-PICKER-2750](tasks/TENANTS-COMMITTEE-BUILDING-PICKER-2750.md) | V2 | REVIEW | Tenant Relations: a card that is a committee member in more than one building picks the building in committee mode | — |
| [TENANTS-STEPUP-NO-MFA-WARNING-2750](tasks/TENANTS-STEPUP-NO-MFA-WARNING-2750.md) | V2 | REVIEW | Step-up: when the committee step-up is on, an administrator with no second factor is named in the health as an orange warning | — |
| [TENANTS-COMMITTEE-SCHEDULES-UI-2750](tasks/TENANTS-COMMITTEE-SCHEDULES-UI-2750.md) | V2 | REVIEW | Tenant Relations: the management board to expose and approve committee schedule values, and the committee phone screen to change them | — |
| [TENANTS-RESIDENT-LANG-AR-RU-2750](tasks/TENANTS-RESIDENT-LANG-AR-RU-2750.md) | V2 | REVIEW | Tenant Relations: the residents' page in Arabic and Russian, as languages a resident picks, loaded on demand | — |
| [TENANTS-LOBBY-QR-2750](tasks/TENANTS-LOBBY-QR-2750.md) | V2 | REVIEW | Tenant Relations: a printable lobby poster with the building's join QR code | — |
| [TENANTS-EN-LAYOUT-PHONE-2750](tasks/TENANTS-EN-LAYOUT-PHONE-2750.md) | V2 | REVIEW | Tenant Relations: the English layout of the structure screen on a phone, the tablet quick-start labels and the payment form text fit without overflow or overlap | — |
| [GATE-ANCHOR-FILES-2740](tasks/GATE-ANCHOR-FILES-2740.md) | V2 | REVIEW | The targeted gate's coverage anchor is limited by changed files and age, not by the number of commits | — |
| [TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750](tasks/TENANTS-COMMITTEE-SCHEDULES-UNKNOWN-2750.md) | V2 | REVIEW | Committee schedules: an unknown outcome on a schedule that was off and is now on stops the exposed value | — |
| [GATE-WINDOWS-V6-48-2750](tasks/GATE-WINDOWS-V6-48-2750.md) | V2 | REVIEW | Resident gate: the link read, unknown link and page windows count IPv6 by /48 like the join window | — |
| [TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750](tasks/TENANTS-STRUCTURE-FLOOR-PAGING-PHONE-2750.md) | V2 | REVIEW | Tenants structure: a large floor on the phone pages its apartments instead of scrolling | — |
| [TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750](tasks/TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750.md) | V2 | REVIEW | Committee schedules: a change that leaves an off schedule on fails with left_enabled on both paths, and the screens name it | — |
| [TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750](tasks/TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750.md) | V2 | REVIEW | Committee schedules: exposing a value on a relay schedule needs a server-side acknowledgement that is logged | — |
| [TENANTS-COMMITTEE-MODE-REDRAW-2750](tasks/TENANTS-COMMITTEE-MODE-REDRAW-2750.md) | V2 | REVIEW | Committee mode: a gate answer updates only what changed, so a click during a refresh is never lost | — |
| [TENANTS-NOSCROLL-WIDTH-CHECK-2750](tasks/TENANTS-NOSCROLL-WIDTH-CHECK-2750.md) | V2 | REVIEW | No-scroll specs also check that the page is never wider than the screen | — |
| [GATE-ESLINT-TESTS-2750](tasks/GATE-ESLINT-TESTS-2750.md) | V2 | REVIEW | Release gate: eslint also checks the test files, in its own background step | — |
| [TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750](tasks/TENANTS-STRUCTURE-FLOOR-STEP-LOW-PHONE-2750.md) | V2 | REVIEW | Tenants structure: on a low phone the floor step shows the apartment list and the apartment card one after the other | — |
| [TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750](tasks/TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750.md) | V2 | REVIEW | Tenants structure: on the tablet a large floor pages 6 apartments at a time | — |
| [GATE-FLAKY-CD4-2750](tasks/GATE-FLAKY-CD4-2750.md) | V2 | BACKLOG | Gate: make test_fix_cd4_2572 test_cd4_06 independent of timing | — |
| [TENANTS-COMMITTEE-SCHEDULES-RESET-2750](tasks/TENANTS-COMMITTEE-SCHEDULES-RESET-2750.md) | V2 | REVIEW | Committee schedules: signing out clears the schedules part together with committee mode | — |
| [TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750](tasks/TENANTS-COMMITTEE-SCHEDULES-FRESH-READ-2750.md) | V2 | REVIEW | Committee schedules: after every answered edit, a fresh read of the schedule decides how the change ends | TENANTS-COMMITTEE-SCHEDULES-LEFT-ENABLED-2750 |
| [TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750](tasks/TENANTS-COMMITTEE-SCHEDULES-WIDEN-RELAY-ACK-2750.md) | V2 | REVIEW | Committee schedules: widening the bound of an item that has a relay needs the relay acknowledgement | TENANTS-COMMITTEE-SCHEDULES-RELAY-ACK-2750 |
| [TENANTS-COMMITTEE-SCHEDULES-RESET-ON-SIGNOUT-2750](tasks/TENANTS-COMMITTEE-SCHEDULES-RESET-ON-SIGNOUT-2750.md) | V2 | BACKLOG | Committee schedules: the part is reset at the moment of sign-out, not only at the next draw | TENANTS-COMMITTEE-SCHEDULES-RESET-2750 |
| [TENANTS-LOBBY-POSTER-WARNING-2750](tasks/TENANTS-LOBBY-POSTER-WARNING-2750.md) | V2 | REVIEW | Lobby poster: the old-posters warning stays until a manager marks the posters as replaced | TENANTS-LOBBY-QR-2750 |
| [GATE-JOIN-CODE-EXHAUSTED-HINT-2750](tasks/GATE-JOIN-CODE-EXHAUSTED-HINT-2750.md) | V2 | REVIEW | Join code: when the attempts of a code are used up, the card tells the manager to make a new code | GATE-JOIN-CODE-EDGES |
| [TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750](tasks/TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750.md) | V2 | REVIEW | Structure screen: the floor step pages its apartments by the height it has, not by fixed numbers per width | TENANTS-STRUCTURE-FLOOR-PAGING-TABLET-2750 |
| [TENANTS-NOSCROLL-WIDTH-STRICT-OLDER-2750](tasks/TENANTS-NOSCROLL-WIDTH-STRICT-OLDER-2750.md) | V2 | BACKLOG | Older no-scroll evidence specs also use the strict no-sideways-scroll check | TENANTS-NOSCROLL-WIDTH-CHECK-2750 |
| [RESIDENT-FRAME-REDRAW-2760](tasks/RESIDENT-FRAME-REDRAW-2760.md) | V2 | REVIEW | Residents' page: the frame and the other tabs update only what changed, like committee mode (target 2.76) | TENANTS-COMMITTEE-MODE-REDRAW-2750 |
| [BACKEND-TEST-MEM-LINUX](tasks/BACKEND-TEST-MEM-LINUX.md) | V2 | BACKLOG | Backend tests: measure the memory settings on the test server (MALLOC_ARENA_MAX, trim, collection every test) | — |
| [GATE-BACKEND-MALLOC](tasks/GATE-BACKEND-MALLOC.md) | V2 | BACKLOG | Release gate: the backend shards run with the allocator setting chosen by the measurement | BACKEND-TEST-MEM-LINUX |
| [BACKEND-TEST-APP-CYCLE](tasks/BACKEND-TEST-APP-CYCLE.md) | V2 | BACKLOG | Backend tests: free a test application when its test ends, instead of at the next full collection | — |
| [BACKEND-TEST-REGISTRY-PRUNE](tasks/BACKEND-TEST-REGISTRY-PRUNE.md) | V2 | BACKLOG | Backend tests: remove the per-database registry entries of a test database at teardown | — |
| [TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760](tasks/TENANTS-COMMITTEE-ITEMS-PICKED-BUILDING-2760.md) | V2 | REVIEW | Residents' page, committee mode: the schedule value routes act in the building picked, like the other committee routes | TENANTS-COMMITTEE-BUILDING-PICKER-2750, TENANTS-COMMITTEE-SCHEDULES-UI-2750 |
| [HEALTH-SUPPORT-DOC-RULE-2760](tasks/HEALTH-SUPPORT-DOC-RULE-2760.md) | V2 | REVIEW | Health: one rule for every check the support document leaves out - it does not count in the document's overall status either | TENANTS-STEPUP-NO-MFA-WARNING-2750 |
| [TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760](tasks/TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760.md) | V2 | REVIEW | Structure screen: the building picture pages its floors by the height it has, not by a fixed count of 10 | TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750 |
| [TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760](tasks/TENANTS-STRUCTURE-QUICKSTART-SHORTER-2760.md) | V2 | REVIEW | Structure screen: the quick start panel fits a 1280x600 computer window without scrolling | TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750 |
| [GATE-FLAKY-2760](tasks/GATE-FLAKY-2760.md) | V2 | REVIEW | Gate: the tests that were flaky in the two gate runs of 2.75 pass on the first try | — |
| [RELEASE-2750-TRAIN](tasks/RELEASE-2750-TRAIN.md) | V2 | DONE | Release train 2.75.0: the structure screen on phones and tablets, the lobby poster with the join QR code, the residents' page in Arabic and Russian, the committee's building picker, photos and schedules on the phone, the number-change clock, eslint over the tests and the gate engine's recycle, memory and pool changes | — |
| [GATE-ANCHOR-CHAIN-2760](tasks/GATE-ANCHOR-CHAIN-2760.md) | V2 | REVIEW | Gate engine: a chain of targeted runs anchors on the full run it began from, a full run instead of a targeted one is announced, and no job without tests | — |
| [REVIEW-FIX-2760](tasks/REVIEW-FIX-2760.md) | V2 | REVIEW | Committee schedules: the findings of the review of what 2.76 adds on 2.75 (a waiting request that could not be closed, a bound written over a moved item, the diagnostics file's status, the new value alone as proof, the value on the phone's screen) | — |
| [RELEASE-2760-TRAIN](tasks/RELEASE-2760-TRAIN.md) | V2 | DONE | Release train 2.76.0: the residents' page drawn in place, the committee schedules' fresh read, relay confirmation and picked building, the review's fixes, one rule for the support document and the gate engine's anchor chain | — |
| [STATION-LIVE-TOGGLE-2770](tasks/STATION-LIVE-TOGGLE-2770.md) | V2 | REVIEW | Entry screens: a picture or live video on the station cards - one common choice for every station and a key per card, kept per user; the entry center's empty still, cut name and 'camera only' line | — |
| [PAGE-ACCESS-2770](tasks/PAGE-ACCESS-2770.md) | V2 | REVIEW | Page access and recorder access per user and role: the server (contract, storage, enforcement) and the approved mockup | — |
| [PAGE-ACCESS-2770-SWEEP](tasks/PAGE-ACCESS-2770-SWEEP.md) | V2 | REVIEW | Page access: the recorder and camera choice holds everywhere on the server | PAGE-ACCESS-2770 |
| [PAGE-ACCESS-2770-UI](tasks/PAGE-ACCESS-2770-UI.md) | V2 | REVIEW | Page access: the settings screen, the marks and the shell that follows /me.page_access | PAGE-ACCESS-2770 |
| [NUMBER-CHANGE-CLOCK-TEST-STATE-2770](tasks/NUMBER-CHANGE-CLOCK-TEST-STATE-2770.md) | V2 | REVIEW | The number change clock test gives back the order stamps it moved | — |
| [RELEASE-2770-TRAIN](tasks/RELEASE-2770-TRAIN.md) | V2 | DONE | Release train 2.77.0: page access and recorder access on the server and the screens, a picture or live video on the station cards, the resident key's public fingerprint | — |
| [RESIDENT-SAME-PERSON-2780](tasks/RESIDENT-SAME-PERSON-2780.md) | V2 | REVIEW | The residents' page: a request and its answer belong to one person | — |
| [SCREEN-FIXES-2780](tasks/SCREEN-FIXES-2780.md) | V2 | REVIEW | Results announced with the state that proves them; the committee's review names the building; the file import fits its height | — |
| [ACCESS-NAMES-AUTOMATIONS-2780](tasks/ACCESS-NAMES-AUTOMATIONS-2780.md) | V2 | REVIEW | Names instead of codes on the users page, and answers that fit an installation before its first sync | — |
| [SMALL-FINDINGS-2780](tasks/SMALL-FINDINGS-2780.md) | V2 | REVIEW | Five small faults: the bridge key's times, save answers on an empty installation, the user list message, a permission that does not exist, the import steps | ACCESS-NAMES-AUTOMATIONS-2780 |
| [SMALL-FINDINGS-ROW-2790](tasks/SMALL-FINDINGS-ROW-2790.md) | V2 | REVIEW | The compact state row: the tile keeps its size, the heading and the hint start together | SMALL-FINDINGS-2780 |
| [RELEASE-2780-TRAIN](tasks/RELEASE-2780-TRAIN.md) | V2 | DONE | Release train 2.78.0: every electricity meter on one screen, many meters connected in one action, and fixes | — |
| [TRUE-RESULTS-2780](tasks/TRUE-RESULTS-2780.md) | V2 | REVIEW | Every result is announced with the state that proves it; an inquiry is sent from a browser that keeps nothing | SCREEN-FIXES-2780, RESIDENT-SAME-PERSON-2780 |
| [STATION-AKUVOX-NO-ACCOUNT-2780](tasks/STATION-AKUVOX-NO-ACCOUNT-2780.md) | V2 | REVIEW | A station's picture without an Arx video account, and only the actions a station supports | STATION-LIVE-TOGGLE-2770 |
| [METERS-EASY-CONNECT-2780](tasks/METERS-EASY-CONNECT-2780.md) | V2 | REVIEW | Many electricity meters connected in one action, SATEC meters included | — |
| [METER-CONTROL-SERVER-2780](tasks/METER-CONTROL-SERVER-2780.md) | V2 | REVIEW | Meter control, the server: every value of a meter, what feeds what, history and alerts | METERS-EASY-CONNECT-2780 |
| [METER-CONTROL-2780](tasks/METER-CONTROL-2780.md) | V2 | REVIEW | Meter control: every meter with every value, a line diagram, compare, alerts and one page for a meter (owner approval 2026-12-22) | METERS-EASY-CONNECT-2780, METER-CONTROL-SERVER-2780 |
| [CAMERA-DENY-REPORTS-2780](tasks/CAMERA-DENY-REPORTS-2780.md) | V2 | REVIEW | The pages of the whole installation follow a deny on a camera | PAGE-ACCESS-2770-SWEEP |
| [ELEC-METERS-2780](tasks/ELEC-METERS-2780.md) | V2 | REVIEW | The new meter screens join the electricity screens that are there (the meters part of ELEC-ONE-PLACE-2780) | METERS-EASY-CONNECT-2780, METER-CONTROL-SERVER-2780, METER-CONTROL-2780 |
| [RELEASE-2790-TRAIN](tasks/RELEASE-2790-TRAIN.md) | V2 | DONE | Release train 2.79.0: one customer card, one number for the use of a building, a reporting time for a single meter, and fixes | — |
| [METER-READ-SPEED-2790](tasks/METER-READ-SPEED-2790.md) | V2 | REVIEW | The meters page and the control page read the consumption of all their meters at once | METER-CONTROL-SERVER-2780 |
| [METER-RESTORE-KEEP-2790](tasks/METER-RESTORE-KEEP-2790.md) | V2 | REVIEW | A backup from before the meter page keeps the tree, the places, the measurements and the ratios of the meters | METER-CONTROL-SERVER-2780, METERS-EASY-CONNECT-2780 |
| [HISTORY-SIZE-2790](tasks/HISTORY-SIZE-2790.md) | V2 | REVIEW | The state history keeps the numbers of the electricity meters thinned | METER-CONTROL-SERVER-2780 |
| [SMALL-FINDINGS-2790](tasks/SMALL-FINDINGS-2790.md) | V2 | REVIEW | Four small faults: withheld fields of a person, seven places that said done too early, the words of a refusal, the names in the rollback guide | SMALL-FINDINGS-2780, TRUE-RESULTS-2780 |
| [FLAKY-LOAD-2790](tasks/FLAKY-LOAD-2790.md) | V2 | REVIEW | Tests that fail only on a busy server: the cause of each, and the app's own files no longer wait for their stored copy | FLAKY-CAPTURE-SCREENSHOT-2490 |
| [CAMERA-DENY-REST-2790](tasks/CAMERA-DENY-REST-2790.md) | V2 | REVIEW | A deny that takes a camera out of the camera list takes the camera | CAMERA-DENY-REPORTS-2780 |
| [METER-TOTALS-2790](tasks/METER-TOTALS-2790.md) | V2 | REVIEW | One place on the server that adds the electricity meters: the same sum, its units, its difference and what is missing, on every screen and in the monthly report | METER-CONTROL-SERVER-2780, METER-RESTORE-KEEP-2790 |
| [ELEC-ONE-PLACE-2790](tasks/ELEC-ONE-PLACE-2790.md) | V2 | REVIEW | How much a building used is one number on the meters page, the control page, the home page and the monthly report, with the units and the difference beside it | METER-TOTALS-2790, ELEC-METERS-2780 |
| [CUSTOMER-CARD-2780](tasks/CUSTOMER-CARD-2780.md) | V2 | REVIEW | One customer behind the bills, the units and the residents: the customer card, the first matching, one creation form (off by default) | PAGE-ACCESS-2770 |
| [CUSTOMER-TWO-DOORS-2780](tasks/CUSTOMER-TWO-DOORS-2780.md) | V2 | REVIEW | One creation form, two doors: a customer of the bills and of the residents is one customer from the start (off) | CUSTOMER-CARD-2780 |
| [CUSTOMER-TURNOVER-2780](tasks/CUSTOMER-TURNOVER-2780.md) | V2 | REVIEW | One action when a unit passes from one customer to the next: last day, final draft, new account, undo (server, off) | CUSTOMER-CARD-2780 |
| [CUSTOMER-TURNOVER-UI-2780](tasks/CUSTOMER-TURNOVER-UI-2780.md) | V2 | REVIEW | The screen of a unit passing from one customer to the next: choose, preview, approve, drafts and one undo | CUSTOMER-CARD-2780, CUSTOMER-TURNOVER-2780 |
| [UNIT-TYPES-2780](tasks/UNIT-TYPES-2780.md) | V2 | REVIEW | Unit types: the administrator names what a unit is (apartment, shop, floor, hotel room, storeroom, parking or any name) | TENANTS-STRUCT-2690, TENANTS-UNIT-KIND-PARKING-2740, PAGE-ACCESS-2770 |
| [CUSTOMER-FIXUPS-2790](tasks/CUSTOMER-FIXUPS-2790.md) | V2 | REVIEW | What was typed wrong about a customer can be put right; a match loses no detail; the same card in the water (off) | CUSTOMER-CARD-2780, CUSTOMER-TWO-DOORS-2780, CUSTOMER-TURNOVER-2780 |
| [CUSTOMERS-2790](tasks/CUSTOMERS-2790.md) | V2 | REVIEW | One customer everywhere: the card, both doors, the turnover and the unit types on one branch, with the undo of a closed turnover and one name for a unit (off) | CUSTOMER-CARD-2780, CUSTOMER-TWO-DOORS-2780, CUSTOMER-TURNOVER-2780, CUSTOMER-TURNOVER-UI-2780, UNIT-TYPES-2780, CUSTOMER-FIXUPS-2790 |
| [CUSTOMER-REVIEW-2790](tasks/CUSTOMER-REVIEW-2790.md) | V2 | REVIEW | A customer lets go of a place when the place, or the customer, goes; the creation form saves what it shows (off) | CUSTOMERS-2790, CUSTOMER-FIXUPS-2790, UNIT-TYPES-2780 |
| [CUSTOMERS-SPEED-2790](tasks/CUSTOMERS-SPEED-2790.md) | V2 | REVIEW | The customers, their form, the accounts and the water of a period are read in a few questions, however many there are | CUSTOMER-CARD-2780, CUSTOMER-TWO-DOORS-2780, CUSTOMER-TURNOVER-2780, METER-READ-SPEED-2790 |
| [BILL-PAPER-2790](tasks/BILL-PAPER-2790.md) | V2 | REVIEW | The paper of an electricity bill: columns, quantities, names in English and the second page; the history of an account begins with the account | CUSTOMER-TURNOVER-2780 |
| [METER-SETTINGS-2790](tasks/METER-SETTINGS-2790.md) | V2 | REVIEW | One time until a meter is not reporting, a time of its own for a meter, and how long the electricity data is kept with what a shorter time deletes | METER-CONTROL-2780, METER-CONTROL-SERVER-2780, HISTORY-SIZE-2790 |
| [ANNOUNCE-TARGET-2790](tasks/ANNOUNCE-TARGET-2790.md) | V2 | REVIEW | What a person chose does not change under the finger, and a door question says which door | — |
| [METERS-A11Y-EXTREME-2790](tasks/METERS-A11Y-EXTREME-2790.md) | V2 | REVIEW | Meter control with the numbers of real installations: power given back, many floors, big meters on a phone and a tablet | METER-CONTROL-2780 |
| [TURNOVER-SEAL-2790](tasks/TURNOVER-SEAL-2790.md) | V2 | REVIEW | Every day of a meter is billed to one customer, also around a turnover | CUSTOMER-TURNOVER-2780 |
| [GUIDES-2790](tasks/GUIDES-2790.md) | V2 | REVIEW | The guide pages of 2.79, in Hebrew and in English: customers, turnover, unit types, meter settings, announcements | CUSTOMER-REVIEW-2790, ANNOUNCE-TARGET-2790 |
| [FLAKY-TENANTS-2790](tasks/FLAKY-TENANTS-2790.md) | V2 | REVIEW | The building screen and the file import fit a new window size before it is painted; the tests measure it once the page was told of it | FLAKY-LOAD-2790, TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760 |
| [METERS-RATIO-WORD-2790](tasks/METERS-RATIO-WORD-2790.md) | V2 | REVIEW | The transformer ratio of a meter has one name on every screen | METERS-EASY-CONNECT-2780 |
| [TURNOVER-LOCK-REASON-2790](tasks/TURNOVER-LOCK-REASON-2790.md) | V2 | REVIEW | A locked approval of a customer turnover says why on every screen size | CUSTOMER-TURNOVER-UI-2780, CUSTOMER-REVIEW-2790 |
| [METER-PLACE-EMPTY-2790](tasks/METER-PLACE-EMPTY-2790.md) | V2 | REVIEW | An empty list of places of a meter says why and leads to the sites or the floors, with one click back | METERS-EASY-CONNECT-2780 |
| [BILL-NUMBER-RESTORE-2790](tasks/BILL-NUMBER-RESTORE-2790.md) | V2 | REVIEW | A bill number that was used is not given again after a restore to a new installation, across electricity and water | — |
| [ELEC-VIRTUAL-METER-2790](tasks/ELEC-VIRTUAL-METER-2790.md) | V2 | REVIEW | A main meter that does not report is a dash, with the sum of the units under it as a virtual meter | ELEC-ONE-PLACE-2790, METER-TOTALS-2790 |
| [METER-FALSE-READING-2790](tasks/METER-FALSE-READING-2790.md) | V2 | REVIEW | A reset or a jump of a meter counts only after a new reading goes on from it, electricity and water | METER-CONTROL-SERVER-2780, METER-READ-SPEED-2790, METER-SETTINGS-2790 |
| [METER-ORACLE-2790](tasks/METER-ORACLE-2790.md) | V2 | REVIEW | The counting of the meters is checked against invented meters whose right total is known | METER-FALSE-READING-2790 |
| [SCHEDULES-OFF-HINT-2790](tasks/SCHEDULES-OFF-HINT-2790.md) | V2 | REVIEW | The settings of the schedules say that the schedules are off and how to turn them on | — |
| [SCHED-BAR-FIT-2790](tasks/SCHED-BAR-FIT-2790.md) | V2 | REVIEW | The schedules are fitted again when the bar over them takes a second row | FLAKY-LOAD-2790 |
| [RESTORE-ERASED-2790](tasks/RESTORE-ERASED-2790.md) | V2 | REVIEW | A resident who was erased does not come back with a restore of an earlier backup | CUSTOMERS-2790 |
| [METER-NOW-FIT-2790](tasks/METER-NOW-FIT-2790.md) | V2 | REVIEW | Every value of a meter can be read on its first screen: a laptop with an alert, a tablet in English | METER-CONTROL-2780 |
| [SITE-DELETE-CUSTOMER-2790](tasks/SITE-DELETE-CUSTOMER-2790.md) | V2 | REVIEW | A floor that a customer holds is not deleted, and nobody is registered in a place that is gone | CUSTOMERS-2790 |
| [RESIDENT-BILLS-2790](tasks/RESIDENT-BILLS-2790.md) | V2 | REVIEW | A resident's electricity and water bills in the residents' app: bills, file, consumption by month, "I paid" (server, off) | CUSTOMER-CARD-2780, RESIDENT-SAME-PERSON-2780, TURNOVER-SEAL-2790 |
| [RESIDENT-BILLS-UI-2800](tasks/RESIDENT-BILLS-UI-2800.md) | V2 | REVIEW | A resident's electricity and water bills on the residents' page: the card, one bill, all bills, consumption by month | RESIDENT-BILLS-2790, RESIDENT-SAME-PERSON-2780 |
| [BILL-SAME-DAYS-WARN-2800](tasks/BILL-SAME-DAYS-WARN-2800.md) | V2 | REVIEW | Before a bill is issued: days that were billed already on the same meter, and readings that were not ordinary | TURNOVER-SEAL-2790 |
| [METERS-RATIO-2790](tasks/METERS-RATIO-2790.md) | V2 | REVIEW | The transformer ratio of a meter: one word, a correction from a date on, and the number that is written on the meter | METERS-EASY-CONNECT-2780, METER-RESTORE-KEEP-2790, METER-SETTINGS-2790 |
| [HISTORY-DELETE-2800](tasks/HISTORY-DELETE-2800.md) | V2 | BACKLOG | What is past its time is deleted a little at every pass | HISTORY-SIZE-2790 |
| [DOOR-NAMES-AND-STALE-2800](tasks/DOOR-NAMES-AND-STALE-2800.md) | V2 | REVIEW | A door opens over a live connection only; every door has one name on every screen | ANNOUNCE-TARGET-2790 |
| [METERS-DIRTY-DATA-2800](tasks/METERS-DIRTY-DATA-2800.md) | V2 | BACKLOG | The bill of a meter under reports as they come in a real building, checked to the bill with simulated meters | — |
| [SMALL-FINDINGS-2800](tasks/SMALL-FINDINGS-2800.md) | V2 | REVIEW | The plan editor keeps its message after it reads the floor again, and two guides name pages that exist | SMALL-FINDINGS-2790 |
| [NAV-SHIFT-FONT-2800](tasks/NAV-SHIFT-FONT-2800.md) | V2 | REVIEW | The tab row marks the page that is open; the titles of the pages without a web font keep one typeface | SHIFT-HANDOVER-2640, TENANTS-PAGE-2690 |
| [A11Y-EXTREME-2800](tasks/A11Y-EXTREME-2800.md) | V2 | REVIEW | The card of a customer, the turnover and the meter pages with the data of real installations | CUSTOMER-REVIEW-2790 |
| [BILL-PAPER-WATER-2800](tasks/BILL-PAPER-WATER-2800.md) | V2 | REVIEW | The file of a water bill has the same page as the electricity bill, also for the staff | BILL-PAPER-2790, RESIDENT-BILLS-2790 |
| [HISTORY-SIZE-2800](tasks/HISTORY-SIZE-2800.md) | V2 | BACKLOG | The disk space of old readings is given back, without holding the other work | HISTORY-SIZE-2790, HISTORY-DELETE-2800 |
| [TENANT-COUNT-2800](tasks/TENANT-COUNT-2800.md) | V2 | REVIEW | A person who holds several units is counted once on a floor, in the building and in a search | TENANTS-STRUCTURE-BUILDING-PAGE-BY-HEIGHT-2760 |
| [BILL-DRAFT-CLEANUP-2800](tasks/BILL-DRAFT-CLEANUP-2800.md) | V2 | REVIEW | The monthly cleaning of drafts leaves no day of an account without a bill | CUSTOMER-TURNOVER-2780 |
| [METER-CLOCK-JUMP-2810](tasks/METER-CLOCK-JUMP-2810.md) | V2 | REVIEW | The count of a meter goes on when the clock of the server is corrected | METER-READ-SPEED-2790 |
| [CUSTOMER-ROLE-2800](tasks/CUSTOMER-ROLE-2800.md) | V2 | REVIEW | The built-in role "customer management": customers, matching, turnover, accounts and bills, for the whole installation | CUSTOMER-REVIEW-2790 |
| [VIRTUAL-METER-2810](tasks/VIRTUAL-METER-2810.md) | V2 | REVIEW | A sum of meters is shown as a virtual meter | ELEC-ONE-PLACE-2790, METER-TOTALS-2790 |
| [TURNOVER-HOUR-AND-CARD-2800](tasks/TURNOVER-HOUR-AND-CARD-2800.md) | V2 | REVIEW | A turnover that is recorded days later has a reading of a day and an hour, and whoever enters gets a resident card | CUSTOMER-TURNOVER-2780, CUSTOMER-TURNOVER-UI-2780, TURNOVER-SEAL-2790 |
| [MAIL-BY-PERSON-2800](tasks/MAIL-BY-PERSON-2800.md) | V2 | REVIEW | A mail address of an Arx user gets only the notifications that are open to that user | CAMERA-DENY-REST-2790 |
| [METER-TOTALS-CHOICE-2800](tasks/METER-TOTALS-CHOICE-2800.md) | V2 | BACKLOG | The settings choose what is shown for several main meters that are not arranged, and for a floor | METER-TOTALS-2790, ELEC-ONE-PLACE-2790 |
| [BILL-HOW-TO-PAY-2800](tasks/BILL-HOW-TO-PAY-2800.md) | V2 | REVIEW | A bill that is not paid says how to pay, with the words and the payment details of the settings | RESIDENT-BILLS-2790, RESIDENT-BILLS-UI-2800 |
| [CUSTOMER-SEPARATE-DETAILS-2800](tasks/CUSTOMER-SEPARATE-DETAILS-2800.md) | V2 | BACKLOG | Taking apart a wrong match says which details were changed since, and with whom they stayed | CUSTOMER-FIXUPS-2790 |
| [METER-LEVEL-MEMORY-2800](tasks/METER-LEVEL-MEMORY-2800.md) | V2 | REVIEW | A false number that goes on adds nothing, and a meter whose limit is too low says so once | METER-SETTINGS-2790, METER-FALSE-READING-2790 |
| [BILL-CORRECT-CUSTOMER-2800](tasks/BILL-CORRECT-CUSTOMER-2800.md) | V2 | REVIEW | The correction of a bill keeps the customer of the original bill | CUSTOMER-TURNOVER-2780, TURNOVER-SEAL-2790 |
| [CUSTOMER-RESTORE-CONTACT-2800](tasks/CUSTOMER-RESTORE-CONTACT-2800.md) | V2 | REVIEW | A contact who was removed does not come back when a backup is merged | CUSTOMERS-2790 |
| [BILLS-PAGE-ACCESS-2800](tasks/BILLS-PAGE-ACCESS-2800.md) | V2 | REVIEW | A bills page that is closed to a person closes the bills everywhere | CUSTOMER-CARD-2780 |
| [METER-BELL-DEFAULT-2800](tasks/METER-BELL-DEFAULT-2800.md) | V2 | BACKLOG | The bell message about a meter that does not report is on from the start for a system administrator | METER-SETTINGS-2790 |
| [BILL-ADDRESS-APPROVAL-2800](tasks/BILL-ADDRESS-APPROVAL-2800.md) | V2 | BACKLOG | A new telephone or mail for the bills waits for approval when whoever wrote it has no permission for bills | CUSTOMER-FIXUPS-2790 |
| [METER-REPLACE-START-2800](tasks/METER-REPLACE-START-2800.md) | V2 | REVIEW | A meter is replaced only with the start reading of the new one | METERS-EASY-CONNECT-2780, METER-SETTINGS-2790, METER-FALSE-READING-2790 |
| [PRE-UPGRADE-COPY-2800](tasks/PRE-UPGRADE-COPY-2800.md) | V2 | REVIEW | The copy before an upgrade: a failure is shown on the health page, the partial file is removed, and the cleaning never deletes the copy just made | — |
| [BILL-JUMP-HOLD-2800](tasks/BILL-JUMP-HOLD-2800.md) | V2 | REVIEW | A bill with an unusual jump of a meter waits for an approval with a reason | METER-FALSE-READING-2790, BILL-SAME-DAYS-WARN-2800 |
| [CAMERA-DENY-SESSIONS-2800](tasks/CAMERA-DENY-SESSIONS-2800.md) | V2 | BACKLOG | Each list of the live and the playback sessions of a camera is checked by its own permission | CAMERA-DENY-REST-2790 |
| [BILL-JUMP-REMOVE-2800](tasks/BILL-JUMP-REMOVE-2800.md) | V2 | REVIEW | A false jump of a meter is taken off a draft bill, with an amount and a reason | BILL-JUMP-HOLD-2800 |
| [METER-REPLACE-REFUSED-READING-2810](tasks/METER-REPLACE-REFUSED-READING-2810.md) | V2 | REVIEW | A final reading of a replaced meter that is not counted is said before it is saved, and on the bill | BILL-JUMP-REMOVE-2800, METER-REPLACE-START-2800 |
| [RESIDENT-BILLS-PHONE-OK-2800](tasks/RESIDENT-BILLS-PHONE-OK-2800.md) | V2 | REVIEW | The bills of the days before a new number on a resident's card: the office confirms, or they open after a week (server) | RESIDENT-BILLS-2790 |
| [RELEASE-2800-TRAIN](tasks/RELEASE-2800-TRAIN.md) | V2 | DONE | Release train 2.80.0: the bills in the residents' app, the role that keeps the customers, a turnover at an hour, and what is said before a bill is issued | — |
| [METER-UNIT-FLIP-2810](tasks/METER-UNIT-FLIP-2810.md) | V2 | REVIEW | One reading of a meter in another unit does not stop the meter without a word | METERS-RATIO-2790 |
| [CUSTOMER-CARD-RESIDENT-VIEW-2810](tasks/CUSTOMER-CARD-RESIDENT-VIEW-2810.md) | V2 | BACKLOG | The card of a customer shows what the resident sees | RESIDENT-BILLS-2790 |
| [METERS-RATIO-REST-2810](tasks/METERS-RATIO-REST-2810.md) | V2 | REVIEW | What is left of the correction of a transformer ratio | METERS-RATIO-2790 |
| [EMPTY-DAYS-SUM-2800](tasks/EMPTY-DAYS-SUM-2800.md) | V2 | REVIEW | The empty days of a turnover: one sum of electricity and one of water, and the accounts by name on a press | BILL-DRAFT-CLEANUP-2800 |
| [ANNOUNCE-CARD-SAVE-2800](tasks/ANNOUNCE-CARD-SAVE-2800.md) | V2 | REVIEW | Two choices one after the other on the announcements page are both kept; a build never replaces the source maps of a published version | — |
| [RESIDENT-BILLS-TURNOVER-HOUR-2810](tasks/RESIDENT-BILLS-TURNOVER-HOUR-2810.md) | V2 | REVIEW | The hour of a turnover on the bill in the residents' app | RESIDENT-BILLS-2790, TURNOVER-HOUR-AND-CARD-2800 |
| [CUSTOMER-ROLE-MIXED-RIGHTS-2810](tasks/CUSTOMER-ROLE-MIXED-RIGHTS-2810.md) | V2 | REVIEW | The button of a turnover for whoever holds a mix of permissions | CUSTOMER-ROLE-2800 |
| [PAY-DETAILS-CONFIRM-2800](tasks/PAY-DETAILS-CONFIRM-2800.md) | V2 | REVIEW | A change of the bank account, the payment link or the free words of the bills is confirmed, old beside new | RESIDENT-BILLS-2790, RESIDENT-BILLS-UI-2800 |
| [BILL-PAPER-HOW-TO-PAY-2800](tasks/BILL-PAPER-HOW-TO-PAY-2800.md) | V2 | REVIEW | The printed electricity and water bill says how to pay, as on the day it was issued | RESIDENT-BILLS-UI-2800, PAY-DETAILS-CONFIRM-2800, BILL-PAPER-2790 |
| [METER-NAME-ORDER-2800](tasks/METER-NAME-ORDER-2800.md) | V2 | REVIEW | Meters are listed in counting order: 1, 2, 3, 10 | — |
| [METER-TREE-ONLY-MAIN-2800](tasks/METER-TREE-ONLY-MAIN-2800.md) | V2 | REVIEW | The only main meter is proposed as the feeder of the others only where it can be true, and taking such proposals together asks first | METER-CONTROL-SERVER-2780, METER-CONTROL-2780 |
| [METERS-CONNECT-MIXED-2800](tasks/METERS-CONNECT-MIXED-2800.md) | V2 | REVIEW | Connecting meters: a device that counts electricity and water is two meters, and a device that is not understood does not hide the others | METERS-EASY-CONNECT-2780 |
| [RESIDENT-BILLS-PHONE-OK-UI-2800](tasks/RESIDENT-BILLS-PHONE-OK-UI-2800.md) | V2 | REVIEW | The bills of the days before a new number, on the resident's card and on his customer's card (screen) | RESIDENT-BILLS-PHONE-OK-2800, RESIDENT-BILLS-UI-2800 |
| [BILL-JUMP-MIDNIGHT-2810](tasks/BILL-JUMP-MIDNIGHT-2810.md) | V2 | REVIEW | A correction of a bill says that the next bill has the other part of the same jump | BILL-JUMP-REMOVE-2800 |
| [UNIT-WINDOW-LEAK-2800](tasks/UNIT-WINDOW-LEAK-2800.md) | V2 | REVIEW | A unit spec leaves the globals as it found them, and a guard fails the file that does not | FLAKY-LOAD-2790 |
| [FLAKY-WAITS-2800](tasks/FLAKY-WAITS-2800.md) | V2 | REVIEW | Two unit specs wait for the event and not for the time a loaded machine takes | FLAKY-LOAD-2790 |
| [CUSTOMER-PHONE-SCOPE-2800](tasks/CUSTOMER-PHONE-SCOPE-2800.md) | V2 | REVIEW | Customers: the phone of a resident card goes only to who may see phones in its building | CUSTOMER-FIXUPS-2790, TURNOVER-HOUR-AND-CARD-2800, CUSTOMER-ROLE-2800 |
| [METER-LIMIT-FIELD-2800](tasks/METER-LIMIT-FIELD-2800.md) | V2 | REVIEW | The limit of a meter has a field, with what its transformer can carry | — |
| [METER-SETTINGS-OLDEST-2800](tasks/METER-SETTINGS-OLDEST-2800.md) | V2 | REVIEW | The first hour of each meter is read from the disk once | METER-SETTINGS-2790 |
| [BILL-WHOLE-STORY-2800](tasks/BILL-WHOLE-STORY-2800.md) | V2 | REVIEW | The bills of 2.80 as one story: all the bills and the days without a bill are what was measured, after every step | BILL-SAME-DAYS-WARN-2800, TURNOVER-HOUR-AND-CARD-2800, METERS-CONNECT-MIXED-2800 |
| [METER-SUM-SETTINGS-2800](tasks/METER-SUM-SETTINGS-2800.md) | V2 | REVIEW | How a sum of meters is shown is a choice in the settings, and a virtual meter is named in the load now and in the monthly report | ELEC-VIRTUAL-METER-2790, METER-TOTALS-2790 |
| [WATER-BILL-WORDS-2800](tasks/WATER-BILL-WORDS-2800.md) | V2 | REVIEW | The page of a water bill says what the bill is now, in both languages | BILL-PAPER-WATER-2800 |
| [BILL-REVIEW-FIXES-2800](tasks/BILL-REVIEW-FIXES-2800.md) | V2 | REVIEW | Six corrections of the 2.80 bills: a deleted account, a jump that was taken off, days that need no bill, the sentence of the paper, its notes and their causes | BILL-JUMP-REMOVE-2800, BILL-DRAFT-CLEANUP-2800 |
| [BILL-WORDS-CLEAR-2800](tasks/BILL-WORDS-CLEAR-2800.md) | V2 | REVIEW | What is said about the bills is true, and the payment details have one name | PAY-DETAILS-CONFIRM-2800, BILL-PAPER-HOW-TO-PAY-2800, RESIDENT-BILLS-UI-2800 |
| [ROLLBACK-ORDER-2800](tasks/ROLLBACK-ORDER-2800.md) | V2 | REVIEW | Going back to the previous version: restore the copy first, and install the previous version after it | METERS-RATIO-2790, PRE-UPGRADE-COPY-2800 |
| [CUSTOMER-RESTORE-ACCESS-2800](tasks/CUSTOMER-RESTORE-ACCESS-2800.md) | V2 | REVIEW | What an erased person leaves behind at a customer, also after a backup is merged | CUSTOMER-RESTORE-CONTACT-2800, BILLS-PAGE-ACCESS-2800, TURNOVER-HOUR-AND-CARD-2800 |
| [BILL-NOTE-OK-2810](tasks/BILL-NOTE-OK-2810.md) | V2 | REVIEW | A change of the fixed note of the bills is confirmed like a change of the payment details | PAY-DETAILS-CONFIRM-2800 |
| [BILL-ONE-WORD-2810](tasks/BILL-ONE-WORD-2810.md) | V2 | REVIEW | One word for the bill, and a name of its own for the group of meters | BILL-WORDS-CLEAR-2800, WATER-BILL-WORDS-2800 |
| [BILL-PDF-ENGLISH-2810](tasks/BILL-PDF-ENGLISH-2810.md) | V2 | REVIEW | The file of an electricity or a water bill in English, beside the Hebrew one | BILL-PAPER-WATER-2800, RESIDENT-BILLS-2790, BILL-PAPER-HOW-TO-PAY-2800 |
| [BILL-SAME-DAYS-REST-2810](tasks/BILL-SAME-DAYS-REST-2810.md) | V2 | REVIEW | Before a bill is issued: an approval is remembered for every part of a multiplied meter and ends with its bill, a settled reading is no reason any more, one automatic bill never stops the others | BILL-SAME-DAYS-WARN-2800, BILL-JUMP-HOLD-2800 |
| [COUNT-BY-TYPE-2810](tasks/COUNT-BY-TYPE-2810.md) | V2 | REVIEW | A count of people says residents or businesses by the type of the units, or one word for everyone (a setting) | UNIT-TYPES-2780, TENANT-COUNT-2800 |
| [CUSTOMER-FORM-ASK-2810](tasks/CUSTOMER-FORM-ASK-2810.md) | V2 | REVIEW | The form of a new customer keeps its line of what will be made up to date | FLAKY-WAITS-2800 |
| [CUSTOMER-NUMBER-CHANGED-2810](tasks/CUSTOMER-NUMBER-CHANGED-2810.md) | V2 | REVIEW | A card whose phone was changed says so and when, also without old bills | RESIDENT-BILLS-PHONE-OK-REST-2810 |
| [CUSTOMER-ROLE-BUILDING-2810](tasks/CUSTOMER-ROLE-BUILDING-2810.md) | V2 | REVIEW | The role of customer management for a site or a building | CUSTOMER-ROLE-2800 |
| [DOOR-FINDINGS-2810](tasks/DOOR-FINDINGS-2810.md) | V2 | REVIEW | The open door question of the call banner waits while its door is not offered | DOOR-NAMES-AND-STALE-2800 |
| [FLAKY-WAITS-2810](tasks/FLAKY-WAITS-2810.md) | V2 | REVIEW | Three evidence specs wait for the answer and for the centre to stand | FLAKY-WAITS-2800 |
| [LOW-SCREEN-CUTS-2810](tasks/LOW-SCREEN-CUTS-2810.md) | V2 | REVIEW | The card of a resident fits a low window, and the figures above it stay in one row | — |
| [METER-LEVEL-SPEED-2810](tasks/METER-LEVEL-SPEED-2810.md) | V2 | REVIEW | The level memory costs nothing on a plain reading, and a bill says what it cannot explain | METER-LEVEL-MEMORY-2800 |
| [RESIDENT-BANK-AS-PRINTED-2810](tasks/RESIDENT-BANK-AS-PRINTED-2810.md) | V2 | REVIEW | A resident sees beside a bill the payment details that were printed on it | BILL-PAPER-HOW-TO-PAY-2800, RESIDENT-BILLS-UI-2800 |
| [RESIDENT-BILLS-PHONE-OK-REST-2810](tasks/RESIDENT-BILLS-PHONE-OK-REST-2810.md) | V2 | REVIEW | What was left of the review of the new-number row on the resident's and the customer's card | RESIDENT-BILLS-PHONE-OK-2800 |
| [RESTORE-KEEPS-REMOVED-2810](tasks/RESTORE-KEEPS-REMOVED-2810.md) | V2 | REVIEW | Restore: a mail address and a no-bill decision that were removed since the backup stay removed | MAIL-BY-PERSON-2800, BILL-DRAFT-CLEANUP-2800 |
| [SENSOR-PICK-FAST-2810](tasks/SENSOR-PICK-FAST-2810.md) | V2 | REVIEW | Choosing a sensor for a meter is fast on a large site; accounts and customers by name are in counting order | METER-NAME-ORDER-2800 |
| [SMALL-FINDINGS-2810](tasks/SMALL-FINDINGS-2810.md) | V2 | REVIEW | A guest is invited to any permitted door, and the invitation says which lock; four small corrections | DOOR-NAMES-AND-STALE-2800 |
| [STATION-SAME-NAME-2810](tasks/STATION-SAME-NAME-2810.md) | V2 | REVIEW | Two stations of one name say their building, and the settings ask for another name where it does not help | DOOR-NAMES-AND-STALE-2800 |
| [BILL-CORRECTION-PAID-2810](tasks/BILL-CORRECTION-PAID-2810.md) | V2 | REVIEW | A corrected bill of a bill that was marked as paid says the amount that was marked and the difference | TURNOVER-SEAL-2790 |
| [BILLS-TOGETHER-2810](tasks/BILLS-TOGETHER-2810.md) | V2 | REVIEW | The rows of the bills of 2.81 on one tree: the amounts, worked out by hand, where two rows meet | TURNOVER-SEAL-2790 |
| [DASH-CARD-WAKE-2810](tasks/DASH-CARD-WAKE-2810.md) | V2 | REVIEW | The dashboard card wakes by itself after the device slept (bridge 0.10.13) | HA-2701-READY-2640 |
| [FORMULA-TEXT-2810](tasks/FORMULA-TEXT-2810.md) | V2 | REVIEW | The text of an account formula keeps its brackets | METERS-RATIO-2790 |
| [HA-2701-READY-2810](tasks/HA-2701-READY-2810.md) | V2 | REVIEW | The compatibility page finds triggers with a field in the wrong place | HA-2701-READY-2640 |
| [LATE-BILL-WORDS-2810](tasks/LATE-BILL-WORDS-2810.md) | V2 | REVIEW | A later bill that is issued first does not repeat what an earlier draft took off | BILL-JUMP-REMOVE-2800 |
| [PRE-UPGRADE-COPY-KEEP-2810](tasks/PRE-UPGRADE-COPY-KEEP-2810.md) | V2 | REVIEW | The copy from before an upgrade is not pushed out by failed starts | PRE-UPGRADE-COPY-2800 |
| [PRICE-MOVED-BACK-2810](tasks/PRICE-MOVED-BACK-2810.md) | V2 | REVIEW | A price that is corrected and moved back is replaced | TURNOVER-SEAL-2790 |
| [SILENT-METER-QUARTER-2810](tasks/SILENT-METER-QUARTER-2810.md) | V2 | REVIEW | Two bills of a silent meter have all of its energy | TURNOVER-SEAL-2790 |
| [TURNOVER-HOUR-REST-2810](tasks/TURNOVER-HOUR-REST-2810.md) | V2 | REVIEW | What was left open around a turnover inside a day: prices, jumps and hours that are on no bill | TURNOVER-HOUR-AND-CARD-2800 |
| [TURNOVER-RATIO-SAME-DAY-2810](tasks/TURNOVER-RATIO-SAME-DAY-2810.md) | V2 | REVIEW | A customer leaves on the day the transformer ratio changes | METERS-RATIO-REST-2810, TURNOVER-HOUR-AND-CARD-2800 |
| [VIRTUAL-METER-UI-2810](tasks/VIRTUAL-METER-UI-2810.md) | V2 | REVIEW | The screens of the virtual meters | VIRTUAL-METER-2810 |
| [WATER-CLIMB-WARN-2810](tasks/WATER-CLIMB-WARN-2810.md) | V2 | REVIEW | A climb below the limit of a meter, beside a fall, is said before the bill is issued; an automatic water bill with one stays a draft | BILL-JUMP-HOLD-2800 |
| [BILL-REMOVED-TAKER-2810](tasks/BILL-REMOVED-TAKER-2810.md) | V2 | REVIEW | What other bills took off the same false numbers of a meter is counted for every account, before more is offered | METER-LEVEL-MEMORY-2800 |
| [ELEC-CLIMB-WARN-2810](tasks/ELEC-CLIMB-WARN-2810.md) | V2 | REVIEW | An automatic electricity bill with a large doubtful climb of a meter stays a draft, with a setting of its own | WATER-CLIMB-WARN-2810 |
| [RELEASE-2810-TRAIN](tasks/RELEASE-2810-TRAIN.md) | V2 | DONE | Release 2.81.0: the train, its full gate and its publish | RELEASE-2800-TRAIN |
| [UNIT-STRIP-RESTLESS-2810](tasks/UNIT-STRIP-RESTLESS-2810.md) | V2 | REVIEW | The line of the customer over a resident's card does not open and close by itself | LOW-SCREEN-CUTS-2810 |
| [TALK-MIC-TRUTH-2811](tasks/TALK-MIC-TRUTH-2811.md) | V2 | REVIEW | The call sheet says that the entrance hears you only while the microphone is open; a failed or finished talk lets the microphone go | — |
| [RELEASE-2811-TRAIN](tasks/RELEASE-2811-TRAIN.md) | V2 | DONE | Release 2.81.1: the train, its gate and its publish | RELEASE-2810-TRAIN |
| [RING-DURING-READ-2820](tasks/RING-DURING-READ-2820.md) | V2 | REVIEW | A ring is not lost while the list of calls is being read | — |
| [WATER-ONE-METER-2811](tasks/WATER-ONE-METER-2811.md) | V2 | REVIEW | An error at one water meter stops the alerts of no other meter | — |
| [INTAKE-URGENT-RINGS-2811](tasks/INTAKE-URGENT-RINGS-2811.md) | V2 | REVIEW | An urgent request that waits for approval rings in the quiet hours | — |
| [FLOOR-FIT-PHONE-2810](tasks/FLOOR-FIT-PHONE-2810.md) | V2 | REVIEW | Two tests that failed on a busy machine without a fault in the product: the states of the floor step on a phone, and the generation fence | TENANTS-STRUCTURE-FLOOR-FIT-BY-HEIGHT-2750, FLAKY-TENANTS-2790 |
| [SEARCH-FILTER-COUNT-2810](tasks/SEARCH-FILTER-COUNT-2810.md) | V2 | REVIEW | The badge of the filters key on the residents screen counts the filters, not the search text | TENANTS-RESIDENTS-2690 |
| [FORM-ERROR-SEEN-2820](tasks/FORM-ERROR-SEEN-2820.md) | V2 | REVIEW | What the server answers to Save is on the screen | TURNOVER-SEAL-2790 |
| [RELEASE-2812-TRAIN](tasks/RELEASE-2812-TRAIN.md) | V2 | DONE | Release 2.81.2: the train, its gate and its publish | RELEASE-2811-TRAIN |
| [METERS-DIAGRAM-ALL-2830](tasks/METERS-DIAGRAM-ALL-2830.md) | V2 | REVIEW | The electrical diagram with every meter at once | — |
| [UNBILLED-CHANGE-2820](tasks/UNBILLED-CHANGE-2820.md) | V2 | REVIEW | What a correction really does to the bill that has hours missing | — |
| [RETRY-KEEPS-FOCUS-2820](tasks/RETRY-KEEPS-FOCUS-2820.md) | V2 | REVIEW | The keyboard stays on "try again" when a resident's card goes into pages for a moment | — |
| [DANGER-NEGATION-2812](tasks/DANGER-NEGATION-2812.md) | V2 | REVIEW | "full of" is not "no" | — |
| [INTAKE-CAP-URGENT-2812](tasks/INTAKE-CAP-URGENT-2812.md) | V2 | REVIEW | Room for a message of danger | — |
| [METERS-TILE-CUT-2812](tasks/METERS-TILE-CUT-2812.md) | V2 | REVIEW | A number on a tile of meter control is never cut | — |
| [DOCUMENTS-APP-2820](tasks/DOCUMENTS-APP-2820.md) | V2 | REVIEW | The building's documents in the residents' app: a card for what waits, the pages as pictures, a dated confirmation | — |
| [TENANT-DOCUMENTS-2820](tasks/TENANT-DOCUMENTS-2820.md) | V2 | REVIEW | Documents for residents: upload, versions, audience, a dated confirmation of reading, reminders (server) | — |
| [DOCUMENTS-OFFICE-2820](tasks/DOCUMENTS-OFFICE-2820.md) | V2 | REVIEW | Documents for residents, the office's screen: list, who read and who did not, reminder, upload, versions, delete and undo | — |
| [BACKUP-SIZE-2820](tasks/BACKUP-SIZE-2820.md) | V2 | REVIEW | A backup file that is too large is called so, and the free space is checked before every copy (server) | — |
| [BACKUP-NOT-INCLUDED-2820](tasks/BACKUP-NOT-INCLUDED-2820.md) | V2 | REVIEW | A project backup says what it does not have, and carries the pictures of its rows | — |
| [BACKUP-SHARED-FILES-2830](tasks/BACKUP-SHARED-FILES-2830.md) | V2 | BACKLOG | The stored files of a site are kept once and shared by all its automatic backups (server) | BACKUP-SIZE-2820 |
| [METER-CLOCK-JUMP-2800](tasks/METER-CLOCK-JUMP-2800.md) | V2 | BACKLOG | The count of a meter goes on when the clock of the server is corrected | METER-READ-SPEED-2790 |
| [METER-REPLAY-2820](tasks/METER-REPLAY-2820.md) | V2 | REVIEW | Old readings that a gateway sends once more after it was cut off are not counted again | METER-LEVEL-MEMORY-2800 |
| [METERS-DIRTY-DATA-2820](tasks/METERS-DIRTY-DATA-2820.md) | V2 | REVIEW | The bill of a meter does not depend on the order, the pace or the repetition of its reports | METER-REPLAY-2820 |
| [METERS-LIST-SLOW-2820](tasks/METERS-LIST-SLOW-2820.md) | V2 | REVIEW | The meters lists are drawn when the meters came, and say what is still missing | TEST-LOAD-SENSITIVE-2820 |
| [METERS-TABLE-FIT-2820](tasks/METERS-TABLE-FIT-2820.md) | V2 | REVIEW | The tables of the electricity and water meters are not wider than their cards | — |
| [RESIDENT-ROWS-2820](tasks/RESIDENT-ROWS-2820.md) | V2 | REVIEW | My bookings of a resident does not flicker when the entries differ in height | SHIFT-SCREENS-2820 |
| [STRUCTURE-SAVE-LOST-2820](tasks/STRUCTURE-SAVE-LOST-2820.md) | V2 | REVIEW | A change of a unit is not lost while another one is saved | SMALL-FINDINGS-2810 |
| [TEST-LOAD-SENSITIVE-2820](tasks/TEST-LOAD-SENSITIVE-2820.md) | V2 | REVIEW | Six tests that failed only under load wait for the event and not for the time | FLAKY-WAITS-2810 |
| [UNIT-STRIP-ONE-FRAME-2820](tasks/UNIT-STRIP-ONE-FRAME-2820.md) | V2 | REVIEW | The line of the customer is measured before it is painted, and the unit of a link opens alone | UNIT-STRIP-RESTLESS-2810 |
| [RELEASE-2820-TRAIN](tasks/RELEASE-2820-TRAIN.md) | V2 | DONE | Release 2.82.0: the train, its full gate and its publish | RELEASE-2810-TRAIN |
| [ALERTS-REACH-2820](tasks/ALERTS-REACH-2820.md) | V2 | REVIEW | An alert about a danger reaches somebody, or says that it did not | — |
| [BACKUP-HONEST-2820](tasks/BACKUP-HONEST-2820.md) | V2 | REVIEW | Nobody is told that there is a good backup when there is none (server) | — |
| [BACKUP-SIZE-SMALL-2820](tasks/BACKUP-SIZE-SMALL-2820.md) | V2 | REVIEW | The backup page tells the size, the limit, and when there is no room | — |
| [BILL-ASK-ONCE-2820](tasks/BILL-ASK-ONCE-2820.md) | V2 | REVIEW | A step of a meter is asked in one bill | — |
| [BILL-CORRECTED-LIST-2820](tasks/BILL-CORRECTED-LIST-2820.md) | V2 | REVIEW | What was paid, the sum after the correction, and what is to refund or to add | BILL-PAID-DIFFERENCE-2820 |
| [BILL-CORRECTION-PAID-2820](tasks/BILL-CORRECTION-PAID-2820.md) | V2 | REVIEW | The sentence about the difference does not push the graph to a second page | — |
| [BILL-DAYS-NOT-BILLED-2820](tasks/BILL-DAYS-NOT-BILLED-2820.md) | V2 | REVIEW | Days that no bill will ever have are said at once | — |
| [BILL-FAIL-SHOWN-2820](tasks/BILL-FAIL-SHOWN-2820.md) | V2 | REVIEW | An automatic bill that was not made is said | — |
| [BILL-PAID-DIFFERENCE-2820](tasks/BILL-PAID-DIFFERENCE-2820.md) | V2 | REVIEW | A corrected bill of a paid bill is a debt of the difference, not of its whole sum | — |
| [BILL-REMOVED-CHAIN-2820](tasks/BILL-REMOVED-CHAIN-2820.md) | V2 | REVIEW | Each hour of false numbers is counted once, whoever had the meter then | — |
| [BILL-REMOVED-NEIGHBOUR-2820](tasks/BILL-REMOVED-NEIGHBOUR-2820.md) | V2 | REVIEW | What a neighbour on the same meter took off is not off my bills | — |
| [BILL-REMOVED-TWICE-2820](tasks/BILL-REMOVED-TWICE-2820.md) | V2 | REVIEW | Two bills do not take off more than false numbers added | — |
| [BILL-SUBTRACTED-SILENT-2820](tasks/BILL-SUBTRACTED-SILENT-2820.md) | V2 | REVIEW | A meter that is taken off and did not report | — |
| [BILL-VOID-AFTER-PAID-2820](tasks/BILL-VOID-AFTER-PAID-2820.md) | V2 | REVIEW | A payment that no bill in force remembers | BILL-PAID-DIFFERENCE-2820 |
| [COMMITTEE-ROLE-NOTE-2820](tasks/COMMITTEE-ROLE-NOTE-2820.md) | V2 | REVIEW | One line in the two dialogs that end a committee member | — |
| [COMMITTEE-WORDS-2820](tasks/COMMITTEE-WORDS-2820.md) | V2 | REVIEW | A message sent by a committee member | — |
| [CONTRACT-EXAMPLES-2820](tasks/CONTRACT-EXAMPLES-2820.md) | V2 | REVIEW | Every example of the contract fits its model | — |
| [CONTRACT-SCHEMAS-CATCH-UP-2820](tasks/CONTRACT-SCHEMAS-CATCH-UP-2820.md) | V2 | REVIEW | Four schemas say what the server answers | — |
| [DANGER-SETTINGS-2820](tasks/DANGER-SETTINGS-2820.md) | V2 | REVIEW | The manager chooses which requests are urgent | — |
| [DANGER-WORDS-2820](tasks/DANGER-WORDS-2820.md) | V2 | REVIEW | Which free texts are a danger | — |
| [EXPORTS-CUT-SILENT-2820](tasks/EXPORTS-CUT-SILENT-2820.md) | V2 | REVIEW | A file has everything that its filter shows | — |
| [GUEST-UNTIL-HOUR-2820](tasks/GUEST-UNTIL-HOUR-2820.md) | V2 | REVIEW | In the invitation of a guest, each title stays beside its own hour | — |
| [GUIDE-BACKUP-2820](tasks/GUIDE-BACKUP-2820.md) | V2 | REVIEW | The backup guides say one thing | — |
| [HOME-SECOND-CALL-2820](tasks/HOME-SECOND-CALL-2820.md) | V2 | REVIEW | A second entrance that rings during a talk is seen on the home call sheet | — |
| [INCIDENT-SENSOR-2820](tasks/INCIDENT-SENSOR-2820.md) | V2 | REVIEW | An incident opens from an event without a camera (version 2.82) | — |
| [INTAKE-URGENT-MANAGERS-2820](tasks/INTAKE-URGENT-MANAGERS-2820.md) | V2 | REVIEW | An urgent request that waits is told to the department's managers too | — |
| [JOBS-FAIL-SILENT-2820](tasks/JOBS-FAIL-SILENT-2820.md) | V2 | REVIEW | Work in the background that fails is told, and one item with an error costs the others nothing | — |
| [LAYOUT-BOOT-LIMIT-2820](tasks/LAYOUT-BOOT-LIMIT-2820.md) | V2 | REVIEW | A long sweep whose application did not start says so after a minute | — |
| [LINK-OPENS-ITS-UNIT-2820](tasks/LINK-OPENS-ITS-UNIT-2820.md) | V2 | REVIEW | A link to a unit opens that unit, and reads nobody else | — |
| [LOAD-FAILED-2820](tasks/LOAD-FAILED-2820.md) | V2 | REVIEW | A read that failed is told as such | — |
| [LOST-EDITS-2820](tasks/LOST-EDITS-2820.md) | V2 | REVIEW | A form that somebody else may be saving too | — |
| [LOST-EDITS-METERS-CONTACTS-2820](tasks/LOST-EDITS-METERS-CONTACTS-2820.md) | V2 | REVIEW | The forms of a meter, a contact and the business that wiped what somebody else saved | — |
| [MAP-LIVE-STATE-2820](tasks/MAP-LIVE-STATE-2820.md) | V2 | REVIEW | An open floor map stays true | — |
| [METER-CATCH-UP-HOLD-2820](tasks/METER-CATCH-UP-HOLD-2820.md) | V2 | REVIEW | A completion in a bill is told as a completion, and the bill goes out | METER-GAP-CAUGHT-UP-2820 |
| [METER-GAP-CAUGHT-UP-2820](tasks/METER-GAP-CAUGHT-UP-2820.md) | V2 | REVIEW | A meter that was silent for days and came back with everything it measured | — |
| [METERS-TILE-UNIT-LINE-2820](tasks/METERS-TILE-UNIT-LINE-2820.md) | V2 | REVIEW | The load of a tile stays on one line in larger letters | — |
| [METERS-WIDTH-2820](tasks/METERS-WIDTH-2820.md) | V2 | REVIEW | Large numbers and long names on the screens of the meters and the bills | — |
| [OFFBOX-OWN-COPIES-2820](tasks/OFFBOX-OWN-COPIES-2820.md) | V2 | REVIEW | An installation keeps to its own copies outside the computer | — |
| [OPERATOR-CUSTOMER-NAMES-2820](tasks/OPERATOR-CUSTOMER-NAMES-2820.md) | V2 | REVIEW | An operator sees whose a meter is | — |
| [PAYMENT-ASK-ONCE-2820](tasks/PAYMENT-ASK-ONCE-2820.md) | V2 | REVIEW | A demand for payment is opened once | — |
| [PLACE-DENY-2830](tasks/PLACE-DENY-2830.md) | V2 | REVIEW | A deny on a place, for a holder of the whole installation | — |
| [RESTORE-SAFE-2820](tasks/RESTORE-SAFE-2820.md) | V2 | REVIEW | A restore happens whole or not at all (server) | — |
| [ROLE-NAME-2820](tasks/ROLE-NAME-2820.md) | V2 | REVIEW | One name for the system administrator (version 2.82) | — |
| [SCOPE-LISTS-2820](tasks/SCOPE-LISTS-2820.md) | V2 | REVIEW | Lists, counts and open pages follow one scope | — |
| [SHIFT-AREA-2820](tasks/SHIFT-AREA-2820.md) | V2 | REVIEW | The "Shift" area: the server contract | — |
| [SHIFT-MAINTENANCE-2820](tasks/SHIFT-MAINTENANCE-2820.md) | V2 | REVIEW | An hour and a team for the tasks of the maintenance | SHIFT-AREA-2820 |
| [SHIFT-NAV-2820](tasks/SHIFT-NAV-2820.md) | V2 | REVIEW | The shift as an area of the main menu | SHIFT-AREA-2820 |
| [SHIFT-SCREENS-2820](tasks/SHIFT-SCREENS-2820.md) | V2 | REVIEW | The pages of the shift area | SHIFT-AREA-2820 |
| [STREAM-HEARTBEAT-2820](tasks/STREAM-HEARTBEAT-2820.md) | V2 | REVIEW | One heartbeat for the push sockets, and no event lost at a reconnect | — |
| [TALK-OUT-THEN-RING-2820](tasks/TALK-OUT-THEN-RING-2820.md) | V2 | REVIEW | An entrance rings during a talk this person opened | — |
| [TURNOVER-WAITING-DRAFT-2820](tasks/TURNOVER-WAITING-DRAFT-2820.md) | V2 | REVIEW | The last bill waits because its automatic issue went wrong | — |
| [WA-DANGER-LIMIT-2820](tasks/WA-DANGER-LIMIT-2820.md) | V2 | REVIEW | Critical alerts have an hourly WhatsApp allowance of their own | — |
| [WATER-BILLS-200-2820](tasks/WATER-BILLS-200-2820.md) | V2 | REVIEW | The bills are counted by the server, and their lists go page by page | — |
| [WATER-METER-MID-MONTH-2820](tasks/WATER-METER-MID-MONTH-2820.md) | V2 | REVIEW | A water meter that was added in the middle of the month | — |
| [CALL-OVER-DRAWER-2820](tasks/CALL-OVER-DRAWER-2820.md) | V2 | REVIEW | A call that comes while a drawer or a dialog is open is seen and answered | — |
| [WINDOW-OVER-CALL-2820](tasks/WINDOW-OVER-CALL-2820.md) | V2 | REVIEW | On a phone a form that is opened over a call does not hide the call | — |
| [PERMISSION-CHECKS-2820](tasks/PERMISSION-CHECKS-2820.md) | V2 | REVIEW | The new routes follow the common permission rules | — |
| [MONEY-REDS-2820](tasks/MONEY-REDS-2820.md) | V2 | REVIEW | The bill tests of the merged tree, and a note about a meter that did not report | — |
| [METERS-ROUND-2820](tasks/METERS-ROUND-2820.md) | V2 | REVIEW | The meter tests of the merged tree | — |
| [WA-LEDGER-KEYS-2820](tasks/WA-LEDGER-KEYS-2820.md) | V2 | REVIEW | Every ledger of sent messages answers the same question | — |
| [SHIFT-FIXES-2820](tasks/SHIFT-FIXES-2820.md) | V2 | REVIEW | The shift screens: names whole, one shift fits a phone, the open alert keeps the handovers | — |
| [WATER-TABLES-FIT-2830](tasks/WATER-TABLES-FIT-2830.md) | V2 | BACKLOG | The tables of the water and of the electricity accounts, bills and customers fit their cards on a tablet | — |
| [PAGE-SPECS-IN-GATE-2830](tasks/PAGE-SPECS-IN-GATE-2830.md) | V2 | BACKLOG | The unit specs that open a page run with every release | — |
| [SHIFT-RISE-2820](tasks/SHIFT-RISE-2820.md) | V2 | REVIEW | Whoever got the warning gets the danger when the shift cannot be reached | — |
| [WA-RISE-2820](tasks/WA-RISE-2820.md) | V2 | REVIEW | A warning that becomes critical is sent by WhatsApp inside the de-duplication window | — |
| [RESIDENT-CARD-LOW-PHONE-2830](tasks/RESIDENT-CARD-LOW-PHONE-2830.md) | V2 | BACKLOG | The resident's card of a unit is whole on a low phone screen | — |
| [SHIFT-FOLLOWUPS-SCREENS-2830](tasks/SHIFT-FOLLOWUPS-SCREENS-2830.md) | V2 | BACKLOG | The screens of the shift follow-ups, and a row for every kind of alert that is not critical | — |
| [SHIFT-RING-WHATSAPP-2820](tasks/SHIFT-RING-WHATSAPP-2820.md) | V2 | REVIEW | Every ring of a shift is one WhatsApp message to each person | — |
| [CALL-ON-WALL-KIOSK-2830](tasks/CALL-ON-WALL-KIOSK-2830.md) | V2 | REVIEW | A call from a door station on a wall display and on the kiosk page, a setting of each screen | TALK-OUT-THEN-RING-2820 |
| [REQUIRED-FIELD-SEEN-2830](tasks/REQUIRED-FIELD-SEEN-2830.md) | V2 | REVIEW | A form that is not saved because of a field goes to that field | FORM-ERROR-SEEN-2820 |
| [RELEASE-2830-TRAIN](tasks/RELEASE-2830-TRAIN.md) | V2 | DONE | Release 2.83.0: the train, its full gate and its publish | RELEASE-2820-TRAIN |
| [ALARM-PAGES-2830](tasks/ALARM-PAGES-2830.md) | V2 | REVIEW | Closing the alarm pages takes the alarm off every screen | — |
| [AREA-RULE-2830](tasks/AREA-RULE-2830.md) | V2 | REVIEW | The mark or the area decides | — |
| [AREA-RULE-DOORS-2830](tasks/AREA-RULE-DOORS-2830.md) | V2 | REVIEW | Opening a door has its own setting | — |
| [AREA-RULE-NOTICE-2830](tasks/AREA-RULE-NOTICE-2830.md) | V2 | BACKLOG | One notice after the upgrade | — |
| [BACKUP-CHECKED-2830](tasks/BACKUP-CHECKED-2830.md) | V2 | REVIEW | An archive is read back, and an off-box copy that failed is sent again | — |
| [BACKUP-HONEST-REST-2830](tasks/BACKUP-HONEST-REST-2830.md) | V2 | REVIEW | What is left of "nobody is told that there is a good backup when there is none" (server, 2.83) | — |
| [BACKUP-START-HERE-2830](tasks/BACKUP-START-HERE-2830.md) | V2 | REVIEW | "it is meant, start from here" on the backup page | — |
| [BILL-CREDIT-NEXT-2830](tasks/BILL-CREDIT-NEXT-2830.md) | V2 | REVIEW | What was paid above a bill comes off the next one | — |
| [BILL-DATES-CHECK-2830](tasks/BILL-DATES-CHECK-2830.md) | V2 | REVIEW | The day a bill was sent and the day it was paid | — |
| [BILL-NO-PAY-DETAILS-2830](tasks/BILL-NO-PAY-DETAILS-2830.md) | V2 | REVIEW | A bill that does not say how to pay | — |
| [BILL-PAID-AMOUNT-2830](tasks/BILL-PAID-AMOUNT-2830.md) | V2 | REVIEW | How much was paid, and taking a payment back | — |
| [BILL-PAYMENT-TELL-2830](tasks/BILL-PAYMENT-TELL-2830.md) | V2 | REVIEW | Telling the resident that a payment was cancelled | — |
| [BILL-PUT-BACK-LIMIT-2830](tasks/BILL-PUT-BACK-LIMIT-2830.md) | V2 | REVIEW | A jump that is put back does not leave the other one on the bill | — |
| [BILL-RESTORE-COUNT-2830](tasks/BILL-RESTORE-COUNT-2830.md) | V2 | REVIEW | A restore says how many payments it deletes | — |
| [BILL-WINDOWS-DIRECTION-2830](tasks/BILL-WINDOWS-DIRECTION-2830.md) | V2 | REVIEW | The windows of a bill in English | — |
| [BILLS-TIME-BUDGET-2830](tasks/BILLS-TIME-BUDGET-2830.md) | V2 | REVIEW | Leak alerts do not wait for the bills | — |
| [BUTTON-DISABLED-2830](tasks/BUTTON-DISABLED-2830.md) | V2 | REVIEW | A button that is off takes no press, and a physical action does not depend on the button alone | — |
| [CALENDAR-COUNT-SPLIT-2830](tasks/CALENDAR-COUNT-SPLIT-2830.md) | V2 | REVIEW | A series that is split goes on counting its dates | — |
| [CALENDAR-DISPLACE-GUARD-2830](tasks/CALENDAR-DISPLACE-GUARD-2830.md) | V2 | REVIEW | A booking is displaced only when the request names it | — |
| [CALENDAR-LOAD-FAILED-2830](tasks/CALENDAR-LOAD-FAILED-2830.md) | V2 | REVIEW | What the calendar did not read is not shown as free | — |
| [CALENDAR-ROOM-MOVE-2830](tasks/CALENDAR-ROOM-MOVE-2830.md) | V2 | REVIEW | A booking that moves or comes back asks for its rooms by the rules of a new booking | — |
| [CALENDAR-TOLD-2830](tasks/CALENDAR-TOLD-2830.md) | V2 | REVIEW | The calendar does not promise a message that is not sent | — |
| [CUSTOMER-RESIDENT-VIEW-2830](tasks/CUSTOMER-RESIDENT-VIEW-2830.md) | V2 | REVIEW | "what the resident sees" on the customer's card, for the office, over 2.81 | — |
| [DAYS-NOT-BILLED-ALERT-2830](tasks/DAYS-NOT-BILLED-ALERT-2830.md) | V2 | REVIEW | Days that no bill will have are told | — |
| [DOOR-LISTS-2830](tasks/DOOR-LISTS-2830.md) | V2 | REVIEW | The lists of a door panel show the value of the form | — |
| [ELEC-PART-MEASURED-HOLD-2830](tasks/ELEC-PART-MEASURED-HOLD-2830.md) | V2 | REVIEW | An automatic electricity bill of a part of the period waits for a person | — |
| [ENTRY-BUDGET-2830](tasks/ENTRY-BUDGET-2830.md) | V2 | REVIEW | The entry chunk back under its budget | — |
| [HOLIDAY-KIND-2830](tasks/HOLIDAY-KIND-2830.md) | V2 | REVIEW | The lists of the door calendar show the kind that is saved | — |
| [HOME-CONFIRM-DOUBLE-2830](tasks/HOME-CONFIRM-DOUBLE-2830.md) | V2 | REVIEW | A double tap does not answer a question that has just opened | — |
| [LIST-FIT-REST-2830](tasks/LIST-FIT-REST-2830.md) | V2 | REVIEW | The list of the camera wall and the cards of the stations hold whole rows, for rows of any height | — |
| [LOAD-FAILED-REST-A-2830](tasks/LOAD-FAILED-REST-A-2830.md) | V2 | REVIEW | Four more places that turned a failed read into something else | — |
| [LOAD-FAILED-REST-A2-2830](tasks/LOAD-FAILED-REST-A2-2830.md) | V2 | BACKLOG | LOAD-FAILED-REST-A-2830, second part - bookmarks, shared rooms and "my bookings" | — |
| [LOAD-FAILED-REST-B-2830](tasks/LOAD-FAILED-REST-B-2830.md) | V2 | REVIEW | The reads that were left: a failure is said, not shown as "none" | — |
| [LOST-EDITS-REST-2830](tasks/LOST-EDITS-REST-2830.md) | V2 | REVIEW | LOST-EDITS-REST-2830 | — |
| [LOST-EDITS-REST-B-2830](tasks/LOST-EDITS-REST-B-2830.md) | V2 | REVIEW | LOST-EDITS-REST-B-2830 | — |
| [LOST-EDITS-REST-C-2830](tasks/LOST-EDITS-REST-C-2830.md) | V2 | REVIEW | The last pages that two people may have open at once | — |
| [METER-LEVEL-SPEED-2830](tasks/METER-LEVEL-SPEED-2830.md) | V2 | REVIEW | What grows with two years of readings, and the hourly deletion | — |
| [METER-OPENING-READING-2830](tasks/METER-OPENING-READING-2830.md) | V2 | REVIEW | An opening reading that is right, in electricity and in water | — |
| [NOTICE-LENGTH-2830](tasks/NOTICE-LENGTH-2830.md) | V2 | REVIEW | A notice whose end was cut | — |
| [NOTICES-PLACE-2830](tasks/NOTICES-PLACE-2830.md) | V2 | REVIEW | A notice to a floor is decided on that floor | — |
| [ONCE-REST-2830](tasks/ONCE-REST-2830.md) | V2 | REVIEW | A backup and a temperature report that are asked for again happen once | — |
| [OPENING-READING-CORRECTED-2830](tasks/OPENING-READING-CORRECTED-2830.md) | V2 | REVIEW | The opening reading of a meter, after the bill was issued | — |
| [PAGE-ACCESS-SELECT-2830](tasks/PAGE-ACCESS-SELECT-2830.md) | V2 | REVIEW | On the page access screen the list shows the choice that is applied | — |
| [PEOPLE-WRITES-OPEN-2830](tasks/PEOPLE-WRITES-OPEN-2830.md) | V2 | REVIEW | Writes to people without a clear answer are counted in the health report | — |
| [PLACE-DENY-NOTICE-2830](tasks/PLACE-DENY-NOTICE-2830.md) | V2 | REVIEW | One notice after the upgrade | — |
| [PLACE-GUARD-2830](tasks/PLACE-GUARD-2830.md) | V2 | REVIEW | One comparison for every change of place | — |
| [REPORT-STICKER-2820](tasks/REPORT-STICKER-2820.md) | V2 | REVIEW | A fault-report sticker anybody may scan: contract and threat model | — |
| [RESULTS-FIT-2830](tasks/RESULTS-FIT-2830.md) | V2 | REVIEW | A page of a list is what its panel holds | — |
| [ROUTE-SCAN-2830](tasks/ROUTE-SCAN-2830.md) | V2 | REVIEW | The scan of the page routes keeps every function that asks for a permission | — |
| [RULES-DEVICES-2830](tasks/RULES-DEVICES-2830.md) | V2 | REVIEW | The devices of an alarm rule follow the reader's reach | — |
| [SCHEDULE-CREATE-UNKNOWN-2830](tasks/SCHEDULE-CREATE-UNKNOWN-2830.md) | V2 | REVIEW | A schedule write whose answer was lost is unknown, read back and never sent twice | — |
| [SHIFT-FOLLOWUPS-2830](tasks/SHIFT-FOLLOWUPS-2830.md) | V2 | REVIEW | What the shift area left for 2.83 | — |
| [SHIFT-REMINDER-HOUR-2830](tasks/SHIFT-REMINDER-HOUR-2830.md) | V2 | REVIEW | "due soon" goes to the shift that will do the task | — |
| [STICKER-DANGER-ASK-2830](tasks/STICKER-DANGER-ASK-2830.md) | V2 | REVIEW | A serious sticker report without words rings at night only after "is a person in danger now?" was answered yes | — |
| [STICKER-DANGER-SCREENS-2830](tasks/STICKER-DANGER-SCREENS-2830.md) | V2 | REVIEW | "is a person in danger now?" on a sticker's report | — |
| [STICKER-RING-CAP-2830](tasks/STICKER-RING-CAP-2830.md) | V2 | REVIEW | The ring limit of the report stickers | — |
| [STICKER-SCREENS-2820](tasks/STICKER-SCREENS-2820.md) | V2 | REVIEW | The screens of the fault-report stickers | — |
| [TICKET-QUEUE-ALONE-2830](tasks/TICKET-QUEUE-ALONE-2830.md) | V2 | REVIEW | One message of a request never holds the messages after it | — |
| [TURNOVER-WAITS-WHY-2830](tasks/TURNOVER-WAITS-WHY-2830.md) | V2 | REVIEW | The last bill waits because of its days, and the turnover window says so | — |
| [UNIT-REDS-2830](tasks/UNIT-REDS-2830.md) | V2 | REVIEW | Three unit checks that the 2.83 train broke | — |
| [WATER-OPENING-READING-2830](tasks/WATER-OPENING-READING-2830.md) | V2 | REVIEW | An opening reading in the draft of a water bill, and a reading that changes nothing is not "saved" | — |
| [WATER-PART-MEASURED-HOLD-2830](tasks/WATER-PART-MEASURED-HOLD-2830.md) | V2 | REVIEW | An automatic water bill of a part of the period waits for a person | — |
| [BACKUP-ROWS-2830](tasks/BACKUP-ROWS-2830.md) | V2 | REVIEW | The approval of the texts of the backup (documents; `test_backup_honest_rest_2830.py` reads them) | — |
| [BILL-CREDIT-KEPT-2830](tasks/BILL-CREDIT-KEPT-2830.md) | V2 | REVIEW | The retention years do not take a bill while money of the customer hangs on it | — |
| [BILL-MARK-CUSTOMER-2830](tasks/BILL-MARK-CUSTOMER-2830.md) | V2 | REVIEW | A payment that is taken back leaves the mark of another customer | — |
| [BILLS-REDS-N2-2830](tasks/BILLS-REDS-N2-2830.md) | V2 | REVIEW | Tests of the merged tree | — |
| [FIX-BACKUP-TEST-2830](tasks/FIX-BACKUP-TEST-2830.md) | V2 | REVIEW | A test of the backups does not depend on the second in which they are made | — |
| [FIX-ISSUE-DIALOG-FIT-2830](tasks/FIX-ISSUE-DIALOG-FIT-2830.md) | V2 | REVIEW | The issue dialog does not scroll when missing payment details stand beside other bills and readings | — |
| [FIX-KIOSK-MEASURE-2830](tasks/FIX-KIOSK-MEASURE-2830.md) | V2 | REVIEW | A test reads the place of the call card after its entrance | — |
| [FIX-STICKER-LIMIT-TEXT-2830](tasks/FIX-STICKER-LIMIT-TEXT-2830.md) | V2 | REVIEW | The window of a sticker shows the limits that the server keeps | — |
| [FIX-UNITS-CALENDAR-2830](tasks/FIX-UNITS-CALENDAR-2830.md) | V2 | REVIEW | The list of the bookings that give way has the colours of its page, and two tests | — |
| [FIX-UNITS-SHIFT-2830](tasks/FIX-UNITS-SHIFT-2830.md) | V2 | REVIEW | Tests of the merged tree | — |
| [FIX-UNITS-STICKERS-2830](tasks/FIX-UNITS-STICKERS-2830.md) | V2 | REVIEW | A sticker action is said to be done once the list shows it | — |
| [LANG-LOADS-ONCE-2830](tasks/LANG-LOADS-ONCE-2830.md) | V2 | REVIEW | The specs that look at a page in English open it in English, with one load (tests only) | — |
| [LIVE-SPECS-2830](tasks/LIVE-SPECS-2830.md) | V2 | REVIEW | Two specs that need a live backend: a fresh page for the next tab, and an address that names its rows (tests only) | — |
| [RESIDENT-VIEW-SUMS-2830](tasks/RESIDENT-VIEW-SUMS-2830.md) | V2 | REVIEW | The customer's card shows the sum of a bill as the residents' app shows it | — |
| [STICKER-BACKUP-NAMED-2830](tasks/STICKER-BACKUP-NAMED-2830.md) | V2 | REVIEW | The tables of the stickers in what a backup holds | — |
| [RELEASE-2831-TRAIN](tasks/RELEASE-2831-TRAIN.md) | V2 | DONE | Release 2.83.1: the train, its full gate and its publish | RELEASE-2830-TRAIN |
| [BACKUP-KEEPS-RULES-2850](tasks/BACKUP-KEEPS-RULES-2850.md) | V2 | REVIEW | Four choices of an installation are part of its backup | — |
| [EMERGENCY-NEVER-WAITS-2850](tasks/EMERGENCY-NEVER-WAITS-2850.md) | V2 | REVIEW | An emergency and disarming wait for nothing | — |
| [HA-CONNECT-HANG-2850](tasks/HA-CONNECT-HANG-2850.md) | V2 | REVIEW | A connection that is taken and never answered | — |
| [UPGRADE-NOTICE-2850](tasks/UPGRADE-NOTICE-2850.md) | V2 | REVIEW | The notices after an upgrade count from the right release | — |
| [DISARM-NOT-CURRENT-2850](tasks/DISARM-NOT-CURRENT-2850.md) | V2 | REVIEW | Disarming works while the state on the screen is not current (document: DISARM-NOT-CURRENT-FIX.md) | — |
| [TESTS-SILENT-STALE-2850](tasks/TESTS-SILENT-STALE-2850.md) | V2 | REVIEW | Tests only: a date that is counted when the test asks, and no backend test starts in the last seconds of a day | — |
| [RELEASE-2850-TRAIN](tasks/RELEASE-2850-TRAIN.md) | V2 | DONE | Release 2.85.0: the train, its full gate and its publish | RELEASE-2831-TRAIN |
| [ALARM-SINCE-NOW-2850](tasks/ALARM-SINCE-NOW-2850.md) | V2 | REVIEW | The alarm screen says since when, with a time | — |
| [ALARM-USER-CLEAN-2850](tasks/ALARM-USER-CLEAN-2850.md) | V2 | REVIEW | The alarm card of a user opens clean | — |
| [ALERT-TYPES-ROWS-2850](tasks/ALERT-TYPES-ROWS-2850.md) | V2 | REVIEW | Every alert that can go to a shift has its row on the page of the notifications | — |
| [AUTOMATIONS-WRITE-UNKNOWN-2850](tasks/AUTOMATIONS-WRITE-UNKNOWN-2850.md) | V2 | REVIEW | A change of an automation whose answer was lost is not recorded as failed | — |
| [BACKUP-SIGNIN-CHOICES-2850](tasks/BACKUP-SIGNIN-CHOICES-2850.md) | V2 | REVIEW | The narrower choices about signing in come back on a new computer | — |
| [BACKUP-UPLOAD-NAME-2850](tasks/BACKUP-UPLOAD-NAME-2850.md) | V2 | REVIEW | Two backup files uploaded in the same second are both kept | — |
| [BACKUP-UPLOAD-PARTS-2850](tasks/BACKUP-UPLOAD-PARTS-2850.md) | V2 | REVIEW | A backup of any size is uploaded in parts | — |
| [BILLS-LIST-GUESS-2850](tasks/BILLS-LIST-GUESS-2850.md) | V2 | REVIEW | The first page of the electricity bills fits the window of a computer | — |
| [CALENDAR-REST-2850](tasks/CALENDAR-REST-2850.md) | V2 | REVIEW | What the calendar rooms work of 2.83 left for later | — |
| [CAMERA-BIG-CSP-2850](tasks/CAMERA-BIG-CSP-2850.md) | V2 | REVIEW | The enlarged picture of a camera card keeps its look under the strict policy | — |
| [CAMERAS-OFF-ZERO-2850](tasks/CAMERAS-OFF-ZERO-2850.md) | V2 | REVIEW | The tile of the disconnected cameras is red only while there is one | — |
| [CONTACT-COMPANY-2850](tasks/CONTACT-COMPANY-2850.md) | V2 | REVIEW | The company of a person, in the list and for the manager of a department | — |
| [CUSTOMER-NEW-SPEC-2850](tasks/CUSTOMER-NEW-SPEC-2850.md) | V2 | REVIEW | The pictures of a new resident answer like the server | — |
| [FIRE-BAR-ON-TOP-2850](tasks/FIRE-BAR-ON-TOP-2850.md) | V2 | REVIEW | The red bar of a fire alarm over every open window | — |
| [FLOOR-LISTS-2850](tasks/FLOOR-LISTS-2850.md) | V2 | REVIEW | The lists of the plan editor show the selected item as it is saved | — |
| [FLOOR-MAP-UNIT-NUMBERS-2850](tasks/FLOOR-MAP-UNIT-NUMBERS-2850.md) | V2 | REVIEW | Every unit's number in the building's picture is read | — |
| [FLOOR-MAP-UNITS-REST-2850](tasks/FLOOR-MAP-UNITS-REST-2850.md) | V2 | REVIEW | The payments' picture reads every unit's number too | — |
| [FLOOR-SUBAREAS-2850](tasks/FLOOR-SUBAREAS-2850.md) | V2 | REVIEW | A level between a floor and its rooms | — |
| [FORM-LISTS-2850](tasks/FORM-LISTS-2850.md) | V2 | REVIEW | More lists of forms show the value of the form | — |
| [HOME-BILL-PERIOD-2850](tasks/HOME-BILL-PERIOD-2850.md) | V2 | REVIEW | The electricity bill of the home app names a month only when the period is all of it | — |
| [HOME-ONCE-2850](tasks/HOME-ONCE-2850.md) | V2 | REVIEW | One press in the home interface sends a physical action once | — |
| [INTAKE-LIST-2850](tasks/INTAKE-LIST-2850.md) | V2 | REVIEW | A waiting request shows the category that is saved on it | — |
| [INTAKE-SAVE-LIMIT-2850](tasks/INTAKE-SAVE-LIMIT-2850.md) | V2 | REVIEW | A save in the approval queue ends, and says what is known | — |
| [LIST-RATCHET-2850](tasks/LIST-RATCHET-2850.md) | V2 | REVIEW | No new list in the writing that can show another value | — |
| [MAP-STATION-DOOR-2850](tasks/MAP-STATION-DOOR-2850.md) | V2 | REVIEW | A station's door on the floor map waits as long as everywhere else | — |
| [NIGHTLY-SPECS-2850](tasks/NIGHTLY-SPECS-2850.md) | V2 | REVIEW | The browser specs that run only on request get a place to run | — |
| [OPERATE-ONCE-2850](tasks/OPERATE-ONCE-2850.md) | V2 | REVIEW | One press in the full interface sends a physical action once | — |
| [PAGER-TOUCH-2850](tasks/PAGER-TOUCH-2850.md) | V2 | REVIEW | The keys that turn the pages of a list have the size a finger needs | — |
| [PICK-WHOLE-ROOM-2850](tasks/PICK-WHOLE-ROOM-2850.md) | V2 | REVIEW | A whole room or floor is marked with one press, in a schedule and in an automation | — |
| [PRESENCE-COUNT-2850](tasks/PRESENCE-COUNT-2850.md) | V2 | REVIEW | "who is in the building": the people in a place that is closed to the viewer are counted | — |
| [RED-SPECS-2850](tasks/RED-SPECS-2850.md) | V2 | REVIEW | The specs that fell in the round of the draft of 2.85 | — |
| [REPORT-PAGE-PLACES-2850](tasks/REPORT-PAGE-PLACES-2850.md) | V2 | REVIEW | The public report page keeps its places free | — |
| [RESIDENT-CARD-LOW-PHONE-2850](tasks/RESIDENT-CARD-LOW-PHONE-2850.md) | V2 | REVIEW | The card of a resident is whole on a low phone | — |
| [REVIEW-FIXES-2850](tasks/REVIEW-FIXES-2850.md) | V2 | REVIEW | Four small corrections after the review of the draft of 2.85 | — |
| [REVIEW-FIXES-UI-2850](tasks/REVIEW-FIXES-UI-2850.md) | V2 | REVIEW | Three findings of the review of the 2.85 screens | — |
| [ROLE-LISTS-2850](tasks/ROLE-LISTS-2850.md) | V2 | REVIEW | A list whose options change shows the value of the form | — |
| [SELECT-REFUSED-2850](tasks/SELECT-REFUSED-2850.md) | V2 | REVIEW | A list that saves at once shows the value that is saved | — |
| [SELECT-SAVED-REST-2850](tasks/SELECT-SAVED-REST-2850.md) | V2 | REVIEW | Three more lists show the value that is saved | — |
| [SELECT-SELECTED-2850](tasks/SELECT-SELECTED-2850.md) | V2 | REVIEW | A list shows the value that is saved | — |
| [SEND-ONCE-2820](tasks/SEND-ONCE-2820.md) | V2 | REVIEW | A send pressed again after a lost answer leaves once | — |
| [SHIFT-AREA-SWITCH-2850](tasks/SHIFT-AREA-SWITCH-2850.md) | V2 | REVIEW | The page access screen reads the switch of the shift area | — |
| [SIGN-OUT-WAIT-2850](tasks/SIGN-OUT-WAIT-2850.md) | V2 | REVIEW | What the user sees while a sign-out waits for the server | — |
| [SPEC-LANE-CHECK-2850](tasks/SPEC-LANE-CHECK-2850.md) | V2 | REVIEW | What the full gate of 2.83 said after four hours, said in seconds | — |
| [STEP-UP-LOCAL-METHOD-2850](tasks/STEP-UP-LOCAL-METHOD-2850.md) | V2 | REVIEW | Asking on the local network also needs an authenticator code | — |
| [UPDATE-SWITCH-RESTORE-2850](tasks/UPDATE-SWITCH-RESTORE-2850.md) | V2 | REVIEW | "install updates from Arx" that was off is off on a new computer | — |
| [UPGRADE-REHEARSAL-2850](tasks/UPGRADE-REHEARSAL-2850.md) | V2 | BACKLOG | The upgrade rehearsal knows a backup that holds the shift teams | — |
| [ISSUE-DIALOG-EN-2850](tasks/ISSUE-DIALOG-EN-2850.md) | V2 | REVIEW | The dialog before a bill is issued holds its longest case in English without scrolling, in electricity and in water (`BILL-NO-PAY-DETAILS-2830.md`) | — |
| [RESTORE-ONE-MESSAGE-2850](tasks/RESTORE-ONE-MESSAGE-2850.md) | V2 | REVIEW | A restore that failed or was refused is told in one message on the page of the backups and not in two | — |
| [TESTS-YEAR-TURN-2850](tasks/TESTS-YEAR-TURN-2850.md) | V2 | REVIEW | The customer specs have a clock of their own, so the turn of the year does not change them. Tests only | — |
| [RELEASE-2860-TRAIN](tasks/RELEASE-2860-TRAIN.md) | V2 | DONE | Release 2.86.0: the train, its full gate and its publish | RELEASE-2850-TRAIN |
| [ARX-SYSTEM-ADMIN-2860](tasks/ARX-SYSTEM-ADMIN-2860.md) | V2 | REVIEW | An Arx user as a system administrator | PASSWORD-CHANGE-2860 |
| [ENTRY-SLIM-2860](tasks/ENTRY-SLIM-2860.md) | V2 | REVIEW | The entry chunk sheds the code that only later screens use | — |
| [PASSWORD-CHANGE-2860](tasks/PASSWORD-CHANGE-2860.md) | V2 | REVIEW | Changing a password on request | — |
| [RENAME-PLACES-2860](tasks/RENAME-PLACES-2860.md) | V2 | REVIEW | A name of our own for a floor or a room of the home system | — |
| [SUBAREA-STATE-2860](tasks/SUBAREA-STATE-2860.md) | V2 | REVIEW | The row of a sub-area says whether something in it is on | — |
| [RELEASE-2870-TRAIN](tasks/RELEASE-2870-TRAIN.md) | V2 | DONE | Release 2.87.0: the train, its full gate and its publish | RELEASE-2860-TRAIN |
| [BILL-CARD-LOW-2870](tasks/BILL-CARD-LOW-2870.md) | V2 | REVIEW | The card of the running bill on a low phone | — |
| [BILL-YEAR-2870](tasks/BILL-YEAR-2870.md) | V2 | REVIEW | The dates of a bill in the home interface always say the year | — |
| [EMERGENCY-SENDING-FIX-2870](tasks/EMERGENCY-SENDING-FIX-2870.md) | V2 | REVIEW | A lock that is on its way is not forgotten | EMERGENCY-UNLOCK-FIRST-2870 |
| [EMERGENCY-UNLOCK-FIRST-2870](tasks/EMERGENCY-UNLOCK-FIRST-2870.md) | V2 | REVIEW | The open that cancels an emergency lock leaves at once | — |
| [HOME-SENDING-2870](tasks/HOME-SENDING-2870.md) | V2 | REVIEW | A button that was pressed says "sending" | — |
| [MAIN-REFUSED-SUB-2840](tasks/MAIN-REFUSED-SUB-2840.md) | V2 | REVIEW | A main stream the recorder refuses is shown in the regular quality | — |
| [MAIN-UNAVAILABLE-2870](tasks/MAIN-UNAVAILABLE-2870.md) | V2 | REVIEW | Two sentences for a high quality stream that the recorder does not give | MAIN-REFUSED-SUB-2840 |
| [RESTORE-SIGNIN-NOTICE-2870](tasks/RESTORE-SIGNIN-NOTICE-2870.md) | V2 | REVIEW | After a restore on a new installation, say that sign-in settings are to be chosen again | — |
| [SAFETY-LINK-SHIFT-2870](tasks/SAFETY-LINK-SHIFT-2870.md) | V2 | REVIEW | "no connection to the safety detectors" reaches the shift | — |
| [SCHEDULE-AREA-CLIMATE](tasks/SCHEDULE-AREA-CLIMATE.md) | V2 | REVIEW | A schedule on a whole floor, sub-area or room turns air conditioners on | SCHEDULE-AREA-TARGET-2850, SCHEDULE-AREA-SCREEN-2850 |
| [SCHEDULE-AREA-SCREEN-2850](tasks/SCHEDULE-AREA-SCREEN-2850.md) | V2 | REVIEW | A schedule on a whole floor, sub-area or room (the screens) | SCHEDULE-AREA-TARGET-2850 |
| [SCHEDULE-AREA-TARGET-2850](tasks/SCHEDULE-AREA-TARGET-2850.md) | V2 | REVIEW | A schedule on a whole floor, sub-area or room | — |
| [SCHEDULE-ONCE-MISSED-2870](tasks/SCHEDULE-ONCE-MISSED-2870.md) | V2 | REVIEW | A schedule on a place that runs once, and an hour that Arx missed | SCHEDULE-AREA-TARGET-2850 |
| [WALL-ALARM-STATE-2870](tasks/WALL-ALARM-STATE-2870.md) | V2 | REVIEW | The state of the alarm on a wall screen | — |
| [WHATSAPP-WHO-GETS-2870](tasks/WHATSAPP-WHO-GETS-2870.md) | V2 | REVIEW | Who receives alerts in WhatsApp, chosen by name | — |
| [LIMIT-TAG-ENDS-2870](tasks/LIMIT-TAG-ENDS-2870.md) | V2 | REVIEW | A camera in regular quality stops saying that the recorder is at its limit five minutes after the refusal | MAIN-UNAVAILABLE-2870 |
| [WALL-ALARM-DIM-2870](tasks/WALL-ALARM-DIM-2870.md) | V2 | REVIEW | A wall screen is not dimmed while the alarm rings, or while a critical alert or an emergency announcement holds it | WALL-ALARM-STATE-2870 |
| [ALARM-STATE-FULL-2870](tasks/ALARM-STATE-FULL-2870.md) | V2 | REVIEW | The state of the alarm is read whole on the home screen | — |
| [PLACES-TREE-READER-2870](tasks/PLACES-TREE-READER-2870.md) | V2 | REVIEW | The tree of places is read with one evaluator | — |
| [CALL-CARD-STALE-2870](tasks/CALL-CARD-STALE-2870.md) | V2 | REVIEW | An old call leaves a wall display and a kiosk page when the server is lost | — |
| [REVIEW-FIXES-2870](tasks/REVIEW-FIXES-2870.md) | V2 | REVIEW | Three findings of the review of the 2.87 screens | — |
| [FLAKY-HOUSE-OFF-2880](tasks/FLAKY-HOUSE-OFF-2880.md) | V2 | BACKLOG | The spec of "turn everything off" in a building presses the button when it is on the screen | — |
| [TIMING-LANE-GATE2-2880](tasks/TIMING-LANE-GATE2-2880.md) | V2 | BACKLOG | The tests of wall-clock time run by themselves after every gate | — |
| [FLAKY-WALL-PLAN-2880](tasks/FLAKY-WALL-PLAN-2880.md) | V2 | BACKLOG | A wall display takes a new plan by itself, also when the machine is busy | — |
| [FLAKY-ARX-DEFAULT-2880](tasks/FLAKY-ARX-DEFAULT-2880.md) | V2 | BACKLOG | The spec of the administrators' default says which step was slow | — |
| [ME-SNAPSHOT-WAIT-2880](tasks/ME-SNAPSHOT-WAIT-2880.md) | V2 | BACKLOG | A page answers while a slow recorder is asked for many pictures | — |
| [SPECS-SKIP-SILENT-2880](tasks/SPECS-SKIP-SILENT-2880.md) | V2 | BACKLOG | No page spec skips itself in the gate without a written reason | — |
| [RELEASE-2871-TRAIN](tasks/RELEASE-2871-TRAIN.md) | V2 | REVIEW | Release 2.87.1: the train, its full gate and its publish | RELEASE-2870-TRAIN |
| [MAP-NEW-PLAN-2871](tasks/MAP-NEW-PLAN-2871.md) | V2 | REVIEW | A plan that is published while the map is being read is not missed | — |
| [METER-PAGE-SPECS-2871](tasks/METER-PAGE-SPECS-2871.md) | V2 | REVIEW | The test of the page of a meter presses the tab of the chart | — |
| [PAGE-FIT-SETTLES-2871](tasks/PAGE-FIT-SETTLES-2871.md) | V2 | REVIEW | The measured pages always come to rest | — |
| [PAGE-KEEPS-ROW-2880](tasks/PAGE-KEEPS-ROW-2880.md) | V2 | REVIEW | The shared lists keep the row a person turned to | — |
| [PLACE-NAME-FLOORS-2880](tasks/PLACE-NAME-FLOORS-2880.md) | V2 | REVIEW | Who names a floor that is linked to no floor of the map | — |
| [ROW-UNDER-FINGER-2880](tasks/ROW-UNDER-FINGER-2880.md) | V2 | REVIEW | A press never acknowledges an alert that just came under the finger | — |
| [SCREEN-FIXES-2880](tasks/SCREEN-FIXES-2880.md) | V2 | REVIEW | Rows that stay when a screen is turned, a save without an answer, a sentence that was not true | — |
| [SMALL-LEFTOVERS-2880](tasks/SMALL-LEFTOVERS-2880.md) | V2 | REVIEW | The last row of the meter overview is whole on a wide touch screen | — |
| [STEADY-SPECS-2880](tasks/STEADY-SPECS-2880.md) | V2 | REVIEW | Specs that failed now and then beside other work | — |
| [TABLE-MARK-2880](tasks/TABLE-MARK-2880.md) | V2 | REVIEW | The mark of the keyboard in the shared table belongs to an item | — |
| [BOARD-CLOCK-TEST-2871](tasks/BOARD-CLOCK-TEST-2871.md) | V2 | REVIEW | A test that compared two readings of the board fell when a second passed between them; a test only | — |
| [LANDING-KEEPS-CHOICE-2871](tasks/LANDING-KEEPS-CHOICE-2871.md) | V2 | REVIEW | A screen that is chosen while the settings are read stays, and the start screen does not take its place; it answers FLAKY-ARX-DEFAULT-2880; its document is `LANDING-KEEPS-CHOICE-2880.md` | — |
