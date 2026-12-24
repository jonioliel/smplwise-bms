# MAIL-BY-PERSON-2800 - a mail address of an Arx user gets only what is open to that user

Release 2.80. Base: 2.79.0. No migration.
Rules: `services/notify_mail_people.py`, used by `services/notify_email.py`. Screen: Settings, Notifications, Outgoing mail.

The outgoing mail goes to up to ten addresses that an administrator typed. Until now all of them got the same notifications. The owner decided that an address that
belongs to a person gets only the notifications that are open to that person, and that the settings can change it.

## 1. The rule

- **Whose an address is:** the e-mail written on the user in Settings, Users. Upper and lower case are the same.
- **Open to a person** is what they have in their own notification centre: they are active, the notification was meant for them, and they may see its subject. They read it
  there without the cameras that are closed to them, and so does the mail.
- **An address that is nobody's** gets all the notifications of the installation, as before. The settings say so beside the address.
- **An address of several people** gets what is open to all of them.
- **An address of a person who is blocked** gets nothing. The settings say so beside the address.
- **An address that is a person's no more** leaves the list of addresses: when the person has another one or none, and when their details are deleted. With the setting off it
  leaves only with the deleted details. An address that somebody else has too stays. The new address of the person is not put in its place, because who gets the mail
  of the installation is decided in the settings of the mail.
- **It is asked again** before a mail that waited for the limit of mails in a minute, and before every repeated attempt. A digest is made again without what was closed since.
- **It only narrows.** The rule of the installation's addresses stays: at least one administrator of the notifications has the notification too, and a personal one (a
  sign-in, somebody's own job) is never mailed.
- **The setting** "By the permissions of the user" is on, in an existing installation too. Off, every address gets what it got before.

## 2. Nothing disappears silently

- **After the upgrade** the administrators get one notification in the notification centre: how many addresses get less from now on, how many are nobody's and go on
  getting everything, and where they are seen and it is changed. Each number is said only when it is not zero. It names no address, because it is kept long after the details of a
  person were deleted (BILL-REVIEW-FIXES-2800). It opens the outgoing mail settings. An installation without such addresses gets none: no addresses at all, or only of
  administrators who are among the recipients of everything that is mailed. It is told once.
- **A critical notification that no address may get** is not mailed to a person who may not see it. The delivery log has one more row for it, "not sent, no suitable
  address", also when it was closed while the mail waited. System health shows an orange line with how many there were in the last week, and a key to the
  addresses. It is not in the top banner. The line goes when one of the addresses would get such a notification, and after a week. A personal notification is not
  counted: it is never mailed.
- **When the last address leaves the list,** the administrators get a notification that the outgoing mail has no address. It ends when the settings are saved with one. The audit
  row of the user, or of the deletion, says that an address left the list, without the address.
- A mail that waited is not sent to an address that is not in the list any more.
- The delivery log says "not open to this address" for a mail that was not sent to a person; it used to say "no registered device".

The test mail goes to every address: it has no data. Reports, tickets and other mails that name their own recipients are not part of this.

## 3. API

- `GET / PUT /notify/email`, and `email` of `GET / PUT /notify/settings`: `by_person`, and `people` (read only): `address`, `names`, `active` for each address that is a
  person's own. A `PUT` without `by_person` leaves it. The audit row names the field when it changed.
- The delivery log: `skipped / no_reach` for an address whose person may not see the notification, and `skipped / no_mail_address` without an address for a critical one
  that none of them may get.
- The health report: the check `critical_mail` (`warn`, `meta.unsent`), only when there is something to say.
- A new notification source, `notify.mail_people` (information, notification centre only).

## 4. Release notes

- **עברית:** כתובת מייל של משתמש ב־Arx מקבלת מעכשיו רק התראות שפתוחות לו. כתובת שאינה של אף משתמש מקבלת הכול, כמו קודם. כשמחליפים למשתמש כתובת, או כשפרטיו נמחקים, הכתובת הקודמת
  יוצאת מרשימת הנמענים. אפשר לכבות: הגדרות › התראות › דואר יוצא. אם יש כתובות שיקבלו פחות, או כתובות
  שלא שייכות לאף משתמש, מנהלי המערכת מקבלים על כך הודעה אחת אחרי השדרוג. התראה קריטית שאף כתובת לא מורשית לקבל נרשמת ביומן השליחה ומופיעה כאזהרה בבריאות המערכת.
- **English:** The mail address of an Arx user now gets only the notifications that are open to that user. An address that belongs to no user gets all of them, as
  before. When the address of a user is changed, or the user's details are deleted, the former address leaves the list of recipients. To turn this off: Settings › Notifications › Outgoing mail. If some addresses will get less, or belong to no user, the administrators get one notification about it after the
  upgrade. A critical notification that no address may get is written in the delivery log and shown as a warning in system health.

## 5. Tests

On the test server, all pass: the mail and its neighbours 117, the texts, the health report and the routes 120, the ledger 25; the types of the app and of the tests; 98 screen tests in
three sizes (10 skipped by their size). On the workstation: 73 unit tests, lint. Of the 22 new tests of the rule 11 failed before it.
An address that is a person's no more: 9 tests more.

`bill_ledger_b_sql_golden.json` has two statements more: the ordinary policy of the new notification source, written at the start.

## 6. For the register

`management/tasks.json`:

```json
{"id": "MAIL-BY-PERSON-2800", "title": "A mail address of an Arx user gets only the notifications that are open to that user", "epic": "OPS",
 "phase": "V2", "dependencies": ["CAMERA-DENY-REST-2790"], "chapters": [], "screens": ["#/system/notifications"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["An address written on a user is mailed only about notifications in that user's own notification centre, also when the mail waited or is sent again", "An address that belongs to nobody is mailed as before", "The settings say what each address gets, and a switch turns the rule off", "After the upgrade the administrators are told once how many addresses get less and how many are nobody's, and only where there are any", "A critical notification that no address may get is in the delivery log and an orange line in system health"],
 "requirement_ids": ["R-MAIL-BY-PERSON-2800-1"], "test_ids": ["AT-MAIL-BY-PERSON-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/notify_mail_people.py", "smplwise_vms/backend/smplwise/services/notify_email.py", "frontend/src/screens/system-notifications.ts", "docs/changes/MAIL-BY-PERSON-2800.md"],
 "evidence": ["docs/design/evidence/CR-018/s3"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-MAIL-BY-PERSON-2800-1", "requirement_ids": ["R-MAIL-BY-PERSON-2800-1"], "task_ids": ["MAIL-BY-PERSON-2800"],
 "title": "What the mail address of a user gets: open and closed notifications, a blocked user, a shared address, a mail that waited, the setting, the notification after the upgrade, and a critical notification that nobody may get", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_notify_mail_people_2800.py smplwise_vms/backend/tests/test_notify_email.py smplwise_vms/backend/tests/test_notify_recipient_lang_2520.py", "npx playwright test tests/evidence-notifications.spec.ts tests/unit-notify-center.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
