# CAMWALL-SCALE-2590 - camera wall and kiosk at 120+ cameras

Branch `pilot/CAMWALL-SCALE-2590` from `origin/release/2580-train` (5f38a480f). Target: the fast release 2.58.2 (owner 08.12: "super
urgent"), then the rest of the row for 2.59.

## Owner request (08.12, NMC: 62 cameras on three recorders, growing to 120+)

"The screens limit us; we cannot move between camera pages; the kiosk cannot show all the cameras. I want X cameras, 120 or more, in
the kiosk and in the normal mode, and the video settings that allow streaming that many." His screenshot of the wall (layout "הכל",
62 tiles) showed: a header and three toolbar rows eating about a quarter of the screen, no way to page, pictures with dark bands on
both sides, and several tiles stuck on "מתחבר… WebRTC".

## Findings (why it looked like that)

| Report | Cause in the code |
| --- | --- |
| No pages on the wall | `live-wall.ts` rendered `pool.slice(0, n)` - the first N cameras only; the rest were reachable only through "הכל" (all tiles at once, tiny). |
| Kiosk "cannot show all cameras" | `kiosk-wall.ts` had pages, but turned them only with `rotate=` in the address; with no rotation the kiosk stayed on page 1 forever (no key, no arrow, no swipe). |
| Toolbar too tall | `sw-page` heading + subheading, then the actions wrapping into rows: quality, recorder, the cap note, a row of 16 number keys, columns, kiosk. |
| Bands beside the picture | the live player's default framing is `contain`; NVR sub streams are 4:3 / D1 (704x576), the tile is 16:9. |
| Tiles stuck on "מתחבר… WebRTC" | the footer said "תעבורה webrtc": the effective choice was the explicit **WebRTC only**, which by design (VIDEO-TRANSPORT-2400) never falls back - each tile waited the 12 s WebRTC bound, failed, retried on WebRTC (and moved sub -> main, the "↑" chip). The automatic fallback (5 s connect bound + tab memory) exists only for `auto`. On the remote channel even `auto` waited the remote plan's 30 s first-frame cap. |

## What changed (part 1 - the urgent fixes, commit b444639dc)

- **Pages on the wall** (`screens/wall-paging.ts`, `screens/live-wall.ts`): a layout of N is N cameras a page. Pager "‹ עמוד x מתוך y ›"
  in the toolbar on a desktop and as a row under the grid on a phone; arrow keys in the reading direction (RTL: Left = next), Page Up /
  Page Down, Home / End; a horizontal touch swipe. Pages wrap. The fit is sized for a full page, so a short last page keeps the tile
  size. The page resets when the layout, the recorder filter or the map selection changes.
- **Live budget per page**: only the page shown has tiles, so only its cameras stream; leaving a page removes its tiles and their
  players close their sockets at once. Tiles beyond the budget stay refreshing stills marked "תמונה · לחץ לצפייה חיה" (unchanged rule:
  budget = min(`media.max_live_sessions`, `remote.max_live_streams` on the remote channel); the wall plays the sub profile by default).
- **One slim toolbar row** (desktop): pager, "cameras per page" dropdown (replaces the row of 16 number keys), columns dropdown, quality,
  recorder, a "full wall" icon key, the kiosk icon key. No subheading; the "מוצגות X מצלמות חיות מתוך Y" note moved to the footer line.
- **Full-wall mode**: one click - the page header, the shell and the toolbar are gone (the wall covers the window and asks the browser
  for full screen); a small floating bar keeps the pager and the exit; Esc (or leaving full screen) returns.
- **The picture fills the tile**: new setting `media.wall_fit` = `cover` (default, edges cropped) | `contain`; a tile spanning several
  columns keeps its stretched `fill` (owner 2026-09-27). Stills already use `cover`. Grid gap 8 px (was 14).
- **WebRTC -> MSE on the wall**: new setting `media.wall_mse_fallback` = `true` (default). With it, a wall / kiosk tile plays an
  explicit WebRTC choice as `auto`: WebRTC first, MSE when no ICE connection and no byte arrives within 5 s, and the tab remembers
  WebRTC as unreachable for 10 minutes (the next tiles start on MSE). A wall tile on the remote channel (`fastFallback`) gets an 8 s
  connect bound instead of the 30 s first-frame cap, notes the miss, and later tiles start on MSE. The single-camera page and every
  other player keep the viewer's choice exactly as before.
- **Kiosk**: 44 px prev / next keys beside the page pill, arrow keys, swipe; a page chosen by hand restarts the rotation count; the remote
  cap is part of its budget; tiles beyond the budget are refreshing, marked stills; same fit and transport rule as the wall.
- **Settings › Video & media**: two rows with Hebrew labels and hints: "מילוי האריח בקיר ובקיוסק", "קיר: מעבר אוטומטי ל־MSE".
- Backend: the two keys in `settings_store.DEFAULTS` and `SettingsPatch` (patterns `cover|contain`, `true|false`).

## Tests

| Test | Where | Result |
| --- | --- | --- |
| `frontend/tests/unit-camwall-scale-2590.spec.ts` (paging for 0-200 cameras at every layout up to 48, wrap, keys, swipe, transport, fit, budget per page) | PC, node | 8 passed |
| `smplwise_vms/backend/tests/test_camwall_scale_2590.py` | PC | 4 passed |
| English i18n ratchet (`scripts/i18n_missing_keys.mjs --json`, gap count vs `EN_RATCHET.json`) | PC | 4 = 4 (no new gap) |
| `frontend/tests/evidence-camwall-scale-2590.spec.ts` (120 / 200 synthetic cameras, fake relay + fake WebRTC: pages, keys, streams per page, 48-tile page over a budget of 16, recorder re-paging, one toolbar row at 1920, full wall, fit, WebRTC-dead -> MSE on LAN and remote, fallback off, kiosk pages) | runner | NOT_RUN |
| updated: `wall-live-count.spec.ts`, `evidence-wall-hide.spec.ts` (the layout is a dropdown now) | runner | NOT_RUN |
| tsc (app + tests), eslint, unused-exports, design ratchet, vite build, related wall / transport specs | runner | NOT_RUN |

The runner was busy with the 2.58 release gate. The job is ready: `~/work/p2590_camwall_run.sh <ref> <tag>` (through `~/work/slotb.sh`).
Pixel baselines of the wall / kiosk (`pixel-skin-qa-2403`, `pixel-medium-rest-2540`) must be refreshed on the runner in this branch
(the desktop toolbar and the tile framing changed; the phone bar did not).

## Recommendation for a 120-camera site (Hebrew, for the owner / installer)

**הגדרות ב־Arx (הגדרות › וידאו ומדיה)**
- פרופיל לקיר המצלמות: **משני**. ראשי רק לתצוגה של מצלמה אחת.
- מצלמות בעמוד: **16** (4×4) לעמדת מוקד; **25** במסך 4K עם מחשב חזק. "הכל" רק עד כ־25 מצלמות.
- מקסימום זרמים חיים במקביל (`media.max_live_sessions`): זה סך כל הצופים יחד. לשלושה מסכים של 16: **48**. מעבר לזה כל אריח נוסף מוצג
  כצילום מתעדכן.
- זרמים חיים לכל כניסה מרחוק (`remote.max_live_streams`): **9-16** (קו סלולרי / ביתי).
- מילוי האריח: **ממלא** (ברירת מחדל). קיר: מעבר אוטומטי ל־MSE: **פעיל** (ברירת מחדל).
- רעננות צילום: **10-15 שניות** לאריחים שמעבר למכסה (עומס זניח: 32 צילומים כל 15 שניות = כ־2 בקשות בשנייה למסך).
- קיוסק: פריסה 4×4, סבב עמודים כל **20-30 שניות** (`rotate=` בכתובת עד שתתווסף הגדרה).

**go2rtc**
- זרם משני ישיר מה־NVR (RTSP), **בלי המרה** (copy). go2rtc מושך כל זרם פעם אחת ומחלק לכל הצופים.
- זרם משני ב־**H.264** (לא H.265): Chrome לא מפענח H.265 ב־WebRTC, וכל המרה תופסת מעבד. `media.h265_max_transcodes` 0-2.
- כשאין גישה מבחוץ לפורט WebRTC (8555 UDP/TCP) - לפתוח אותו, או להסתמך על המעבר האוטומטי ל־MSE (עובר דרך החיבור הרגיל).

**הגדרת הזרם המשני ב־NVR (כל מצלמה)**
- H.264, רזולוציה 640×360 או 704×576, **10-12 fps**, קצב קבוע (CBR) **384-512 kbps**.
- מרווח I-frame = **פעם-פעמיים ה־fps** (שנייה-שתיים): אריח מתחיל להציג רק בפריים מפתח, מרווח ארוך = המתנה ארוכה.
- לכבות H.264+ / Smart Codec בזרם המשני (מאריך את המרווח בין פריימי מפתח).

**כמה אריחים חיים מסך באמת מחזיק (דפדפן)**
- מחשב משרדי עם כרטיס גרפי מובנה: **16** זרמים משניים חיים בצורה חלקה; מחשב עם כרטיס גרפי: **25-32**. מעבר לזה - צילומים מתעדכנים.
- Chrome מגביל כ־75 נגני וידאו בלשונית; אסור לתכנן קיר של 48 זרמים חיים במסך אחד.
- טלוויזיה / מקל סטרימינג: **9** לכל היותר.

**חשבון רוחב פס**
- זרם משני ≈ **0.5 Mbps**. מסך של 16 חיים ≈ **8 Mbps**; שלושה מסכים ≈ **24 Mbps** ברשת המקומית.
- NVR -> go2rtc: רק מצלמות שמישהו צופה בהן נמשכות; במקרה הגרוע 120 × 0.5 ≈ **60 Mbps** (בתוך ה־LAN, תקין).
- צופה מרחוק עם 9 אריחים ≈ **4.5 Mbps** הורדה אצלו, ואותו קצב העלאה באתר לכל צופה.
- זרם ראשי (4MP) ≈ 4-6 Mbps: 16 כאלה = 64-96 Mbps - לכן הקיר תמיד על המשני.

## Still to do in this row (part 2, for 2.59)

Layouts up to 8×6 on desktop / TV (the cameras-per-page ladder already reaches 48; columns are capped at 6), a camera selection that
scales (by recorder already; by area and search to add), a kiosk view saved without a 120-id address, settings for layout max /
per-screen live budget / automatic snapshot mode above N tiles / kiosk rotation seconds, and the before/after compare page.

## Rollback

Revert the commit; the two new settings rows are ignored by an older build (stored values stay harmless).
