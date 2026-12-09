# ANDROID-212 - SmplWise Arx Android app 2.1.2 (review 2.61 phone-key fixes)

Branch `pilot/ANDROID-212`, cut from `origin/pilot/ANDROID-211` (`e840e540e`). Android source (`mobile/android-shell/`), the
page's phone-key registration (`frontend/src/api/factor-screens.ts`) and their unit tests. No server, migration or wire change.
versionName **2.1.2**, versionCode **6**, signed with the SAME release key as 2.1.1, so a phone with 2.1.1 updates in place.

Source of the findings: the 2.61 general review (`private/planning/review_2610_general.md`), M4, L7, L8, L9.

## What changed

1. **M4 - two overlapping registrations could leave the wrong key active and delete the good one.**
   - **Create runs alone** (`WebActivity`, `DeviceKeyPolicy.busyFor`): from the tap until its answer (the Keystore work on the io
     thread included) a second `create`, a `sign`, `setKeyId` or `remove` answers `busy`. The flag is set on the UI thread right
     after the `mayCreate` check and cleared with the answer, so a second create either gets `busy` or, after the first answer,
     sees the waiting key and gets `pending`. `create` is also refused while the phone's prompt is open (`sign`), so a waiting key
     is never replaced while it signs its registration. `status` always answers. A rejected io job (the screen closing) clears
     the flag and answers `error`.
   - **The promotion is bound to the key the server registered**: `setKeyId({keyId, fp})`, where `fp` is the server's 16-hex
     fingerprint prefix of the registered key (`services/device_keys.view` - the registration answer and the list both carry
     it). `DeviceKeyPolicy.promoteOf` promotes only when the waiting key's fingerprint equals `fp`; another waiting key, or a
     malformed `fp`, answers `refused` and the active key stays. The active key's own id is still a no-op success.
   - **New bridge flag `setKeyIdFp: true`.** The page (`keepKey` in `factor-screens.ts`, used by `registerDeviceKey` and
     `adoptPendingKey`) sends the object form only to an app with that flag and only when the row has a well-formed `fp`.
   - **Backward compatible both ways**: an older page (Arx 2.58-2.61) calls `setKeyId(id)` with a string; the bridge still
     accepts it (`fp` = "") and the app promotes the waiting key as 2.1.1 did - the create guard above is what closes the
     review's race for those pages. A new page with an app 2.1.1 (no flag) sends the plain id, which 2.1.1 understands.
     `deviceKeyEnrolment()` and `PHONE_KEY_APP_VERSION` (2.1.1) are unchanged: 2.1.1 stays a registering app.
2. **L7**: `DeviceKey.promote` writes the new active pointer with `commit()` before it deletes the old Keystore entry (a failed
   write deletes nothing and answers `refused`; the key still waits for the page's adopt path), and `create` records the
   waiting key's fingerprint with `commit()` before the page hears of it.
3. **L8**: the delete-server dialog mentions the phone key only when this phone holds one for that site (active or waiting);
   otherwise the new `delete_message_no_key` (sign-in only). The "shared with another entry" text is unchanged.
4. **L9 (cookies)**: `forgetSite` reads the site's cookies at `/`, the site path, `<site path>api/` and `<site path>api/v1/`
   (`SiteForget.probePaths`) and ends each one at every path that could cover where it was found (`SiteForget.cookiePaths` now
   gives every prefix of a deeper path), so a cookie scoped to the API path no longer survives.
5. **L9 (signing): documented, no change.** v2 only, as AGP leaves it for minSdk 26. v2 is verified from Android 7.0 (API 24),
   below the app's minSdk, so v1 is not needed; v3 is not needed for a future key rotation either (the rotating APK is signed
   with v3 and the lineage at that time). README "Signing (release)".
6. `gradle.properties`: 2.1.2 / 6. README: version, a 2.1.2 paragraph under "Phone key", the signing note.

## Tests (real results, this PC, 2026-12-09)

| What | Result |
|---|---|
| `gradlew --offline :app:testDebugUnitTest` | **BUILD SUCCESSFUL; 91 tests, 0 failures, 0 errors, 0 skipped** (DeviceKeyPolicyTest 21 (+3: `setKeyIdWithTheServersFpPromotesOnlyThatKey`, `aCreateIsNotOverlappedByAnotherPhoneKeyCall`, `twoOverlappingRegistrationsNeverLeaveTheWrongKeyActive`), ShellPoliciesTest 14, ServerUrlsTest 16, WebPolicyTest 18, DeepLinksTest 7, ServersGestureTest 7, XsecFollow297Test 8) |
| `npx playwright test -c playwright.unit.config.ts tests/unit-fix-phonekey-2570.spec.ts` | **23 passed** (18 existing + 5 new `M4:` tests: the fp is sent to a 2.1.2 app on register and on adopt, a 2.1.1 app or a row without a usable fp gets the id only, a refusal is `DeviceKeyNotKept`, a `busy` create registers nothing) |
| `tsc --noEmit -p .` (frontend) | **exit 0** |
| `gradlew :app:assembleRelease` (release key from `secrets/android_release.env`, loaded into the child process environment only; R8 + `lintVitalRelease`) | **BUILD SUCCESSFUL** (`lintVitalRelease` ran and passed) |
| Release APK | `com.smplwise.arx.app` versionName 2.1.2, versionCode 6 (`aapt2 dump badging`), 1 997 218 bytes, SHA-256 `36f551b8221c22d9772e36b8533d2430514856203f0291388c71a1993d12534b`. `apksigner verify --print-certs`: **Verifies**, v2 true (v1 / v3 / v4 false), 1 signer, DN `CN=SmplWise Arx, O=SmplWise`, certificate SHA-256 `9ae58b0073900d20d3f745ce31c34f531b258aff23aea7b743e8b03f95949925` = `9A:E5:8B:00:73:90:0D:20:D3:F7:45:CE:31:C3:4F:53:1B:25:8A:FF:23:AE:A7:B7:43:E8:B0:3F:95:94:99:25`, the same certificate as 2.1.1, so 2.1.1 updates in place. Copied to `private/android/SmplWiseArx-2.1.2-release.apk` in the main checkout (gitignored); not in git, not published |
| `gradlew --offline :app:lintRelease` (full lint) | **BUILD SUCCESSFUL; 0 errors, 27 warnings**, all style / pre-existing kinds: UseKtx 18 (`SharedPreferences.edit` without the KTX helper, the file's existing pattern), Overdraw 3, ClickableViewAccessibility 2, InflateParams 1, OldTargetApi 1, RequiresFeature 1 (`postMessage` reply), UnusedResources 1 (`device_key_prompt_default`) |
| Instrumented tests, emulator, real phone | NOT_RUN |
| Backend tests | not touched; not run |

## Still open (owner)

- The ANDROID-211 "Missing" list is unchanged: the two offline copies of the release key and the password-manager entry
  (review M5), distribution, and the acceptance on a real phone - now with 2.1.2, plus a double tap on "add phone key" (the
  second tap answers busy / pending; the old key keeps working).
- No `management/tasks.json` row was added here; the lead decides the card and the train.
