# MAIL-BY-PERSON-2800 - a mail address of an Arx user gets only what is open to that user

Release 2.80. Base: 2.79.0. No migration.
Rules: `services/notify_mail_people.py`, used by `services/notify_email.py`. Screen: Settings, Notifications, Outgoing mail.

The outgoing mail goes to up to ten addresses that an administrator typed. Until now all of them got the same notifications. The owner decided that an address that
belongs to a person gets only the notifications that are open to that person, and that the settings can change it.

## 1. The rule

- **Whose an address is:** the e-mail written on the user in Settings, Users. Upper and lower case are the same.
- **Open to a person** is what they have in their own notification centre: they are active, the notification was meant for them, and they may see its subject. They read it
  there without the cameras that are closed to them, and so does the mail.
- **An address that is nobody's** gets all the notifications of the installation, as before.
- **An address of several people** gets what is open to all of them.
- **An address of a person who is blocked** gets nothing. The settings say so beside the address.
- **It is asked again** before a mail that waited for the limit of mails in a minute, and before every repeated attempt. A digest is made again without what was closed since.
- **It only narrows.** The rule of the installation's addresses stays: at least one administrator of the notifications has the notification too, and a personal one (a
  sign-in, somebody's own job) is never mailed.
- **The setting** "By the permissions of the user" is on, in an existing installation too. Off, every address gets what it got before.

The test mail goes to every address: it has no data. Reports, tickets and other mails that name their own recipients are not part of this.

## 2. API

- `GET / PUT /notify/email`, and `email` of `GET / PUT /notify/settings`: `by_person`, and `people` (read only): `address`, `names`, `active` for each address that is a
  person's own. A `PUT` without `by_person` leaves it. The audit row names the field when it changed.
- The delivery log says `skipped / no_reach` for an address whose person may not see the notification.

## 3. Tests

@@RESULTS@@

## 4. For the register

`management/tasks.json`:

```json
{"id": "MAIL-BY-PERSON-2800", "title": "A mail address of an Arx user gets only the notifications that are open to that user", "epic": "OPS",
 "phase": "V2", "dependencies": ["CAMERA-DENY-REST-2790"], "chapters": [], "screens": ["#/system/notifications"],
 "owner_role": "backend", "requires_hardware": false,
 "acceptance": ["An address written on a user is mailed only about notifications in that user's own notification centre, also when the mail waited or is sent again", "An address that belongs to nobody is mailed as before", "The settings say what each address gets, and a switch turns the rule off"],
 "requirement_ids": ["R-MAIL-BY-PERSON-2800-1"], "test_ids": ["AT-MAIL-BY-PERSON-2800-1"], "status": "REVIEW", "blocker": null,
 "priority": "P1", "deliverables": ["smplwise_vms/backend/smplwise/services/notify_mail_people.py", "smplwise_vms/backend/smplwise/services/notify_email.py", "frontend/src/screens/system-notifications.ts", "docs/changes/MAIL-BY-PERSON-2800.md"],
 "evidence": ["docs/design/evidence/CR-018/s3"], "owner": null, "commit": null, "actual_cost_usd": null}
```

`management/test_catalog.json`:

```json
{"id": "AT-MAIL-BY-PERSON-2800-1", "requirement_ids": ["R-MAIL-BY-PERSON-2800-1"], "task_ids": ["MAIL-BY-PERSON-2800"],
 "title": "What the mail address of a user gets: open and closed notifications, a blocked user, a shared address, a mail that waited, and the setting", "kind": "acceptance",
 "preconditions": ["Build tied to a recorded commit"],
 "procedure": ["python -m pytest smplwise_vms/backend/tests/test_notify_mail_people_2800.py smplwise_vms/backend/tests/test_notify_email.py smplwise_vms/backend/tests/test_notify_recipient_lang_2520.py", "npx playwright test tests/evidence-notifications.spec.ts tests/unit-notify-center.spec.ts"],
 "expected": "All tests pass", "status": "NOT_RUN", "notes": "Registered 2026-12-23.",
 "commit": null, "environment": null, "evidence": [], "executed_at": null}
```
