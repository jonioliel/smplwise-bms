# STICKER-SCREENS-2820 - the screens of the fault-report stickers

Row `REPORT-STICKER-2820`, version 2.82. Branch `pilot/STICKER-SCREENS-2820` on the server half `pilot/REPORT-STICKER-2820` (contract and threat
model: [REPORT-STICKER-2820.md](REPORT-STICKER-2820.md)). The owner approved the mockup (pictures 4 to 6). Frontend only: no migration, no server
code, no permission. Everything was developed against invented data; nothing was run against a site or the lab.

## What was built

| Screen | Files | Shows when |
|---|---|---|
| Tags and stickers in one page: who may scan, last scan, reports this month, turn off / on, replace the code, remove | `maintenance/stickers-page.ts`, `stickers-model.ts` | the stickers setting and the requests module are on, and the viewer may manage stickers; otherwise the tags page is exactly the one of today |
| Print on A4 in real millimetres: 60x40, 90x60, 180x125; Hebrew, or Hebrew and English | same, through `access-control/events-print.ts` (`printHtml` takes a stylesheet) | the same page; on a phone in a dialog |
| The public report page in Hebrew, English, Arabic and Russian | `public-ticket/boot.ts`, `public-ticket/report/*` | a scanned `#s.<code>` |
| A sticker's report in the approval queue: what and where, how many reported, each one's words, last digits and photo | `tickets/sticker-report.ts`, `intake-queue.ts` | the draft came from a sticker |
| The switch (OFF by default), the desk's telephone number, and who gets the approval message (`sticker_reply_to`: `first3` by default, or `all` with its risk written beside it) | `tickets/intake-settings.ts` | the server sends the keys; each row by its own key |

## Rules the screens keep

- A dead code - unknown, replaced, off, removed, damaged - is one screen: no telephone number, no equipment, no organisation.
- In an elevator "press the bell button inside it" is the first thing of the page, before the equipment card. The approved picture had it after the card;
  the task's rule wins.
- The code is held in memory only, leaves the address bar when the page starts and travels in the `X-Ticket-Token` header.
- A report keeps one id until it is answered or changed, so a second press, or a retry after no answer, is the same report.
- A press without a network says so, keeps the words, and is sent by itself when the network returns, as long as the page is open.
- A photo is made smaller on the phone (longest side 1600 px, JPEG) before it is sent.
- The public page has no address outside its own origin, no link, no font file. `boot.ts` is the entry: a sticker's phone does not download the
  vendor's page, and the vendor's page does not download the sticker's.
- A sticker that is off, or has no public address, cannot be marked for printing.
- Once the server confirmed a report, nothing of it stays in the page's memory: not the number, the words or the photo. A report that failed keeps
  everything, so the person can press again.
- In the queue a report that speaks of danger comes first and is marked; one report is shown at a time, with a pager. A report whose own problem is
  not the draft's says its problem, and reports of danger past the kept texts are counted (`danger_more`).
- "Block the sender" is not offered on a sticker's report: a number typed at a wall proves nothing.

## Shared files changed

`public-ticket/strings.ts` and `api.ts` export the language names and the request id from two new small files (`langs.ts`, `request-id.ts`); nothing in
their words or calls changed. `public-ticket.html` starts `boot.ts`, which loads `main.ts`. `i18n/lang/en.ts` has two
lines more (`t2820s`), written by hand so that the numbered list does not move.

## Open

- Arabic and Russian were written by the developer and are marked on the page as a preliminary translation.
- Some phones close the browser tab while the camera is open. The code is in memory only (contract), so the person then has to scan again.
- The setting must not be turned on at a site before the separate security review of the public page.

## Checks

CHECKS_HERE
