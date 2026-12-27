# WA-DANGER-LIMIT-2820 - critical alerts have an hourly WhatsApp allowance of their own

For 2.82. Base: INTAKE-CAP-URGENT-2812 (`fb53a79697`). No migration.

## What changed

A WhatsApp number sends each recipient at most 4 messages an hour. Critical alerts are not counted there any more, neither in the limit of the number (`per_recipient_hour`) nor in
the limit of the notifications (`per_user_hour`). They have a limit of their own: 20 an hour for each recipient.

| Limit | Ordinary message | Critical alert |
|---|---|---|
| Between two messages of the number | 5 s, as before | the same |
| The number, per hour and per day | as before | the same (critical alerts may use 80 % of it, as before) |
| Per recipient and hour | `per_recipient_hour`, 4 | `per_recipient_danger_hour`, 20; 4 to 60 |
| When a limit holds it | given up after 10 minutes, as before | never given up: it joins the alerts that wait for the same person, and one message with all of them goes out when a place frees |

- The new limit is a setting of the number, in Settings > Message channel, beside the others.
- The notice that a critical alert ended stays in the four of an hour, and is never given up either: those that wait for the same person go out as one message, "N alerts
  ended", apart from the alerts that still go on. One whose alert is open again is left out.
- Each alert keeps its own three retries, also when it joined one that used them up. The share of critical alerts in the number's budget is one message at the least.
- Settings > Message channel shows whose critical alerts wait more than two hours: the last two digits of the number, how many, and since when
  (`waiting_alerts` in `GET /messaging/whatsapp`).
- Before the joined message leaves, every alert in it is checked again: one that ended, was acknowledged or was snoozed is left out.
- The joined message names each alert with its time, title and place (only the time where the detail level is "generic"). Those that do not fit are counted.
- In the send ledger a critical alert has the use `notifications.whatsapp.danger`.

## Not changed

- An ordinary message, and the notice that an ordinary one ended: the four of an hour, and given up after its longest wait.
- A restart loses the messages that wait in memory; their rows say `interrupted`, as before.
- When the number is disconnected longer than its `hold_when_down_min`, the alert fails, as before.
- E-mail: 6 messages a minute for the installation, and more than that joined in one message about a minute later. What changed there: a critical one is no longer given up after
  15 minutes of waiting. The e-mail that an alert ended is still not sent when the minute is full.
- These notifications leave through the `whatsapp` service of the home system. WisKey is not on that way.

## Verification

On the PC, at `d93f6c7d1a`, before the merge into the tree of 2.82.

| Check | Result |
|---|---|
| The fifth critical alert within ten minutes, on the code before the change | fails, as expected |
| `tests/test_wa_danger_limit_2820.py` | 23 passed |
| `tests/test_notify_email.py` | 56 passed |
| `tests/test_notify_whatsapp.py`, `tests/test_messaging_accounts.py`, `tests/test_messaging_accounts_api.py`, `tests/test_messaging_accounts_runtime.py`, `tests/test_tenants_wa_budget_2690.py`, `tests/test_wa_pacing.py` | 111, 30, 21, 10, 13 and 53 passed |
| `tsc` of the sources | exit 0 |
| `tsc` of the tests, `unit-messaging-accounts.spec.ts` and the screen of the number's settings | NOT_RUN |
