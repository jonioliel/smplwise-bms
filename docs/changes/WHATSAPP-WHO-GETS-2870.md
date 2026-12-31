# WHATSAPP-WHO-GETS-2870 - who receives alerts in WhatsApp, chosen by name

Approved by the owner on 30.12.2026 (questions 19 and 20), from the pictures of WHATSAPP-WHO-MOCK-2850, the option with a window.

## The rules
- Settings › notifications › WhatsApp has the row "מי מקבל בוואטסאפ" in the place of the count "משתמשים עם מספר": **everyone who confirmed** (the default, as before) or **only
  people I chose**. A person still receives only on a number they confirmed themselves.
- The choice holds for every alert of the channel, a danger too, **and for a person on a shift**: a worker who was not chosen gets none of the shift's messages in WhatsApp.
- A shift whose worker is reached by WhatsApp alone and was not chosen counts as not reached, so the backup hears at once. The team screen says "לא נבחר לקבל" at that worker.
- The app and email do not change. Reports that are sent to people named in them (insights, temperature, shift handover, work links) are not alerts and do not follow this choice.
- The choice is asked again right before a message leaves: whoever is taken off while it waits does not get it (`not_chosen` in the delivery log).

## The window
The first choice opens with everybody who receives today marked. Before the save it says how many people stop receiving and how many of them work in the coming week; when nobody of
the chosen confirmed a number it says that nobody will receive. A choice of nobody cannot be saved. Search by name; 12 people on a page, 6 on a phone. A long name
takes a second line.

## The server
- `notify.whatsapp` in the settings gains `people`: `null` = everybody, or a list of user ids. **No migration.** What cannot be read counts as nobody, never as everybody, and is
  named in `normalized`. People who are deleted or switched off drop out; an emptied list stays a list.
- `GET /notify/whatsapp` (only `notify.manage`) gives `people` and `candidates`: name, roles, whether the number is confirmed, `on_shift` within seven days. Never a digit of a number.
- `PUT /notify/whatsapp` takes `people`, and `people_was` as the form was opened with: the additions and removals of two administrators both hold (`services/shared_edit.py`), and a
  change that cannot be put together is 409 `changed_meanwhile`. An empty list or an unknown id is 422. The audit has counts only.
- `GET /me/notify-whatsapp` gives `chosen`, so "וואטסאפ שלי" does not say that alerts arrive when they do not.
- `whatsapp` of a person in the shift area has the new value `not_chosen`.

## Tests
`tests/test_whatsapp_who_gets_2870.py` (server, with the shift area) and `frontend/tests/unit-whatsapp-who-gets-2870.spec.ts` (the real section at 1440, 1024, 768, 390 and 320 wide, dark, and in English); `unit-shift-not-chosen-2870.spec.ts`
(the worker's line on the team screen).
No real WhatsApp message was sent.

`docs/i18n/EN_RATCHET.json`: the Hebrew kept on purpose goes from 1026 to 1036, a reviewed raise: five invented people with their roles, in the demo data of the choice of people.

## Not in the pictures
The words on the team screen and in the delivery log, the line of "וואטסאפ שלי", the empty search, "עוד אף אחד לא אישר", the failed save, ", והוא במשמרת בשבוע הקרוב" (the picture's code said "one
of them" of one person), and every English, Arabic and Russian text.
