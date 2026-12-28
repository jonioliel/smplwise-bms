# STEP-UP-LOCAL-METHOD-2850 - asking on the local network also needs an authenticator code

For 2.85. Server only; one new text, which waits for approval. No migration and no new route.

## The change
"On the local network too" (`security.step_up_local`) can be switched on by a person who has an authenticator code, the method that answers from every
browser. Without one the save is refused (`409 step_up_local_needs_code`): nothing of it is stored, and the answer says what to add first. The refusal is audited.

- The two switches are read together, as they would be stored: the same is asked when "On the local network too" is on already and the main switch goes on.
- A phone key and a passkey do not count here. The phone key answers in the Android app, and a passkey at the public address.
- What is on already is not touched, and switching off is never refused by this check. How a change is confirmed did not change.

`routers/settings_patch/identity.py`, `step_up_on_the_local_network`. The screen shows the text of the answer, as for any other refused save.

## Tests
`smplwise_vms/backend/tests/test_step_up_local_method_2850.py`: 6 pass. `test_settings_patch_audit_order.py` lists the checks of a save in their order and counts them; it has the
new one, and passes (8). On the workstation, one file at a time, these passed as they were: `test_mfa_stepup_2490`, `test_mfa_stepup_gates_2490`, `test_mfa_passkeys_2490`,
`test_mfa_devicekey_2490`, `test_mfa_t095_rest_2530`, `test_mfa_reset_channel_ui_2520` and `test_i18n_errors_en_2520`.

NOT RUN: the lint of the server, the rest of the server suite, and the screen in a browser.

## For the register
STEP-UP-LOCAL-METHOD-2850. To REVIEW once merged.
