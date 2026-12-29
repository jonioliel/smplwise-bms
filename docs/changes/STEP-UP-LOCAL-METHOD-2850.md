# STEP-UP-LOCAL-METHOD-2850 - asking on the local network also needs an authenticator code

For 2.85. The server and the authenticator card of "My account"; the new texts wait for approval. No migration and no new route.

## The change
"On the local network too" (`security.step_up_local`) can be switched on by a person who has an authenticator code, the method that answers from every
browser. Without one the save is refused (`409 step_up_local_needs_code`): nothing of it is stored, and the answer says what to add first. The refusal is audited.

- The two switches are read together, as they would be stored: the same is asked when "On the local network too" is on already and the main switch goes on.
- A phone key and a passkey do not count here. The phone key answers in the Android app, and a passkey at the public address.
- What is on already is not touched, and switching off is never refused by this check. How a change is confirmed did not change.

`routers/settings_patch/identity.py`, `step_up_on_the_local_network`. The screen shows the text of the answer, as for any other refused save.

## After the code was removed (local/STEP-UP-LOCAL-REMOVED-2850)
A person moves the authenticator app to another phone by removing the code and adding a new one. The removal works as before, and no check of the server
changed. When the local network still asks and the code was the method that answers there, the card says so right after the removal, with "Add a code" beside it.

- The message is read from `GET auth/step-up`: both switches are on, another method is left, and the code is not. With no method left nothing is asked, so there is no message.
- It stays until a code is added or the message is closed, also when the account is closed and opened again. A reload of the page ends it.
- While it stands, its button replaces "Turn on" of the row above, so there is one button for one act.
- It is read again after a phone key or a passkey was changed on the page (`sw-passkeys.ts` tells the page, as `sw-device-keys.ts` did). The overview above is read again too.
- An answer that was not read shows no message. It is read again when the account is opened.

`frontend/src/components/sw-second-factor.ts`. The text of the refused save was shortened to the same style.

## Tests
`smplwise_vms/backend/tests/test_step_up_local_method_2850.py`: 9 pass, among them a new phone from the first step to the last. `test_settings_patch_audit_order.py` lists the checks of a save in their order and counts them; it has the
new one, and passes (8). On the workstation, one file at a time, these passed as they were: `test_mfa_stepup_2490`, `test_mfa_stepup_gates_2490`, `test_mfa_passkeys_2490`,
`test_mfa_devicekey_2490`, `test_mfa_t095_rest_2530`, `test_mfa_reset_channel_ui_2520` and `test_i18n_errors_en_2520`.

`frontend/tests/unit-local-code-note-2850.spec.ts`: 9 pass (the real card on a page of its own, phone and desktop; needs no server). `unit-i18n-en-ratchet-2490`: 6 pass.
After the message was added, `test_i18n_errors_en_2520` (9) and `test_settings_patch_audit_order` (8) passed again.

The older specs of the account, desktop, on a dev server of a Windows workstation: 22 pass, 3 are skipped, 1 fails: `unit-mfa-recovery-codes-2490`, "the first batch is shown
once", where the copied codes are read back from the clipboard with other line ends. The copy itself was not touched here; the spec was not run on the base.

NOT RUN: the lint of the server, the rest of the server suite, and the settings screen in a browser.

## For the register
STEP-UP-LOCAL-METHOD-2850. To REVIEW once merged.
