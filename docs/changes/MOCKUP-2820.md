# MOCKUP-2820: on-call duty, fault stickers and documents for residents (mockup)

A mockup for the owner's approval of version 2.82. **It is not a feature and must not be merged**: no server, no schema, no permission was
added; every name, number and document is invented; nothing is saved or sent.

## How to look at it

`#/mockup/<address>` shows the real screen of `<address>` with the additions of 2.82; the same address without the prefix is the product
as it is today. The switch is read once per page load (`src/mockup-2820/flag.ts`), so links inside the page stay in the mockup.

| Address | What |
| --- | --- |
| `#/mockup/live/on-call` | On call now, the open alert, the week, swaps. `view=now\|week\|swaps`, `me=shai`, `dlg=swap`, `data=worst\|empty` |
| `#/mockup/system/notifications?section=esc` | Escalation: a recipient on every step, by who is on call now |
| `#/mockup/tickets/maintenance/tags` | Stickers: who may scan, printing in millimetres. `dlg=new\|tag`, `data=worst\|empty` |
| `#/mockup/tickets` | The approval queue with a report from a sticker (its data comes from the spec's mock) |
| `public-ticket.html#s.<32 characters>` | The page a phone opens from a sticker. `?view=form\|known\|sent\|many\|off`, `?what=gate`, `?lang=en` |
| `#/mockup/tenants/documents` | Documents: who sees, who read, versions. `doc=d1`, `dlg=new\|version`, `data=worst\|empty` |
| the residents' app with the gate feature `documents` | A document to read, the list, "I have read it" |

Pictures: `tests/evidence-mockup-2820.spec.ts` (`SW_EVIDENCE=1`), served by `vite --config vite.mockup.config.ts`.

## What the real work has to add

- The new section id `documents` is in the residents' vocabulary table of the interface only; the server's table
  (`services/tenants/vocabulary.py`) and the test that compares them are part of the work.
- `src/shell/nav.ts` marks the tab "shift" on its own page. The product marks "overview" there today; that is a defect of its own and
  needs its own row, the line here only keeps the "today" picture true.
- The report page skips the token check of the public listener; Arabic and Russian words are not written.
