# ANDROID-211 - SmplWise Arx Android app 2.1.1 (the phone key that Arx 2.58 asks for)

Branch `pilot/ANDROID-211`, cut from `origin/release/2600-all` (`921b58940`). Android source only (`mobile/android-shell/`) plus
this note. No web, server, migration or wire change.

## Why

Since Arx 2.58 the "My account > Security > Phone keys" screen registers a new phone key only inside an Android app that keeps
its active key until the server confirmed the new one (FIX-SA3-2571, SA3-01, owner decision a). The page names that app
`PHONE_KEY_APP_VERSION = '2.1.1'` (`frontend/src/api/factor-screens.ts`). The 2.57 train merged FIX-SA3-2571 for the web and
server only and kept every file under `mobile/android-shell/` at 2.1.0 ("Android waits for 2.58 on the branch",
`docs/changes/RELEASE-2570-TRAIN.md` row 38). The 2.58 train did not pick it up, so `main`, `release/2590-all` and
`release/2600-all` all still carry app 2.1.0 (versionCode 4), and no 2.1.x APK was ever built. The operator guide
(`pilot/OPERATOR-GUIDE-2600`, `docs/user-guide/he/72-operator-by-job_HE.md`) therefore says that no new phone key can be
registered until 2.1.1 ships.

## What 2.1.1 must do (the contract the 2.58+ page and server expect)

The version gate is **by capability, in the page**, not a version string on the server:
`deviceKeyEnrolment()` is `ready` only when `window.ArxApp.deviceKey` (top-level page) has `create` and `setKeyId`, and
`signedPrompt === true` **and** `atomicKeys === true`; otherwise the screen answers `update` and names 2.1.1. The server
(`routers/device_keys.py`, `services/device_keys.py`) never reads the app version; it checks the signature, the challenge, the
step-up / fresh sign-in rule and the attestation policy.

| Bridge call | 2.1.1 behaviour |
|---|---|
| `status()` | `available`, `exists`, `keyId` (active key only), `authKind`, and new `pending` / `pendingFp` (the waiting key's 16-hex SHA-256 prefix of its SPKI DER = the server's `fp`) |
| `create({authKind, payload, replaceFp?})` | new Keystore EC P-256 key in the entry that is NOT active (`<alias>` / `<alias>_b`), attested with `SHA-256(register payload)`; the active key is untouched. A key that already waits is replaced only when the page names it (`replaceFp`), else `pending` |
| `sign(payload)` | a `register` payload is signed by the waiting key, anything else by the active key; the prompt line comes from the signed action (exact table, same as `frontend/src/api/device-key-prompt.ts`) |
| `setKeyId(id)` | promotes the waiting key to active under the server's id and only then deletes the previous key |
| flags | `signedPrompt: true`, `atomicKeys: true` |

Payload (unchanged): `arx-device-key|v1|<purpose>|<origin>|<user>|<key id>|<action>|<nonce>`. Registration body (unchanged):
`POST auth/device-keys {challenge_id, public_key (base64url SPKI DER), signature (base64url DER ECDSA), label, auth_kind,
attestation? (Keystore chain, leaf first, base64 DER)}`. Nothing in the phone-key part of the web or server changed on
`release/2600-all` after FIX-SA3-2571 except TOKENS-LASTUSED-2590 (`last_used_addr`, server only).

## What changed

1. **Port** (commit 1): the ten held files from `origin/pilot/FIX-SA3-2571` (`520e16e1a`), unchanged: `DeviceKey.kt`,
   `BridgeScript.kt`, `WebActivity.kt`, `AppLock.kt`, `ServersActivity.kt`, `ShellPolicies.kt`, `strings.xml`,
   `DeviceKeyPolicyTest.kt`, `ShellPoliciesTest.kt`, `gradle.properties` (**2.1.1, versionCode 5**). That is SA3-01 (atomic
   registration), SA3-02 (exact prompt line), SA3-05 (deleting a server forgets its cookies, web storage and phone key), SA4-03
   (the page is hidden from accessibility and `inert` under the lock cover), SA4-04 (a longer lock delay needs the phone's
   confirmation; "cannot authenticate now" never switches the lock off). `release/2600-all` had no other change under
   `mobile/` since that branch, so the port is conflict-free.
2. **Hardening + tests** (commit 2):
   - The key state is decided by pure functions in `DeviceKeyPolicy` (unit-tested on the JVM) and used by `DeviceKey` /
     `WebActivity`: `activeSlot` (no stored slot = the plain alias, so a phone upgraded from 2.1.0 keeps its key),
     `waitingFp` (a waiting key needs its Keystore entry AND the fingerprint `create` recorded), `mayCreate` (the `replaceFp`
     gate), `promoteOf` (`setKeyId`).
   - Two edge cases the ported code had: (a) a leftover entry without a recorded fingerprint (the old key's deletion failed
     after a promotion, or a `create` cut short) counted as "pending" for `promote`, so a later `setKeyId` could make that
     unregistered key the active one and delete the real one; now it is never promoted and never signs a registration
     (`no_key`), and the next `create` replaces it. (b) `setKeyId(<active key's own id>)` while a key waited promoted the new
     key under the OLD id; now it is a no-op success (the server never reuses an id).
   - **`DeviceKeyPolicyTest.kt` did not compile**: `val k = DeviceKeyPolicy.PromptKind` (an enum class has no companion
     object). It came with FIX-SA3-2571, whose Kotlin tests were never run. Now an import.
   - New tests: the app's fingerprint equals the server's `fp` for a P-256 key (vector computed by the server's own
     `services/app_refresh_key.parse_public_key` + `fingerprint_prefix`; the JVM's X.509 re-encoding is byte-identical), the
     active slot, the waiting key, the create gate, the promote decisions.
   - `ShellPolicies.kt`: the `onAuthState` KDoc is back on `onAuthState`.
   - `mobile/android-shell/README.md`: version 2.1.1 / 5, a "Phone key (2.1.1)" section, the test list.

## Build setup (found on this PC)

- `mobile/android-shell/`: AGP 8.9.1, Kotlin 2.2.0, Gradle 8.11.1 wrapper (checksum-pinned), compileSdk 36, targetSdk 35,
  minSdk 26, JDK 17; AndroidX + Material only (no Play services, no Firebase).
- Installed per user: Temurin JDK 17.0.20.1 (`%LOCALAPPDATA%\Programs\Temurin`), Android SDK (`%LOCALAPPDATA%\Android\Sdk`:
  `platforms;android-36`, `build-tools;35.0.0`, `platform-tools`, `cmdline-tools;latest`, emulator, system images 33/34),
  Gradle 8.11.1 in `~/.gradle/wrapper/dists`, and a Gradle module cache (AGP 8.9.1, Kotlin 2.2.0, the AndroidX libraries).
  None of it is on `PATH`; `JAVA_HOME` / `ANDROID_HOME` are set per command (README, "Build").
- Delivery so far: sideloaded APKs of the own-WebView shell (2.0.0-2.0.2, CR-008); no store listing. Release signing comes
  from `keystore.properties` / `ARX_KEYSTORE_*` (gitignored, the owner's); without it `assembleRelease` is unsigned. No APK of
  2.1.0 or 2.1.1 was ever built (FIX-PHONEKEY-2570, FIX-SA3-2571: NOT_RUN).

## Tests (real results, this PC, 2026-12-09)

| What | Result |
|---|---|
| `gradlew --offline :app:testDebugUnitTest` (port only, commit 1) | main sources compile (`compileDebugKotlin` OK); `compileDebugUnitTestKotlin` **FAILED** - the `PromptKind` companion error above (29 errors, all in `DeviceKeyPolicyTest.kt`) |
| `gradlew --offline :app:testDebugUnitTest` (commit 2) | main and test sources compile; the task then **FAILED** resolving `debugUnitTestRuntimeClasspath`: three jars are not in the offline cache (below) |
| JUnit 4.13.2 run directly on JDK 17 with the compiled classes (`build/tmp/kotlin-classes/debug`, `debugUnitTest`, R.jar, BuildConfig, kotlin-stdlib 2.2.0, the SDK's `android.jar`), working directory `app/` like Gradle | **88 tests, 0 failures**: DeviceKeyPolicyTest 18, ShellPoliciesTest 14, ServerUrlsTest 16, WebPolicyTest 18, DeepLinksTest 7, ServersGestureTest 7, XsecFollow297Test 8 |
| `gradlew --offline :app:assembleDebug` (commit 2) | **FAILED** at `mergeDebugGlobalSynthetics`: the same three jars (`debugRuntimeClasspath`). No APK |
| `gradlew :app:testDebugUnitTest :app:assembleDebug` ONLINE (commit 2; owner approved fetching the three jars, 2026-12-09; only the repositories already in `settings.gradle.kts`) | **BUILD SUCCESSFUL**. Gradle unit tests: **88 tests, 0 failures, 0 errors, 0 skipped** (`build/test-results/testDebugUnitTest`: DeviceKeyPolicyTest 18, ShellPoliciesTest 14, ServerUrlsTest 16, WebPolicyTest 18, DeepLinksTest 7, ServersGestureTest 7, XsecFollow297Test 8) |
| Debug APK | `com.smplwise.arx.app` versionName 2.1.1, versionCode 5, 6 172 687 bytes, SHA-256 `4ed6b65f9024c43db9cecc44dde370e90e0c0fd8055b6b972a5a109d85f5a2d4`; `apksigner verify`: v2 true, signer `CN=Android Debug` (the SDK debug key - testing only). Copied to `private/android/SmplWiseArx-2.1.1-debug.apk` in the main checkout (gitignored); not in git |
| `gradlew :app:assembleRelease` with the new release key (commit 2; owner approved creating the key, 2026-12-09) | **BUILD SUCCESSFUL** (R8 minify + resource shrink; `lintVitalRelease` ran and passed). The first attempt failed only on a DNS error fetching the lint-vital jars from `dl.google.com`; the retry succeeded |
| Release APK | `com.smplwise.arx.app` versionName 2.1.1, versionCode 5, 1 996 294 bytes, SHA-256 `a02ad5c04283372cc7c1c29c7c6c90d57d9d1d4bd9541e316111db38d9c0b0c4`. `apksigner verify --print-certs`: **Verifies**, v2 true (v1 / v3 / v4 false; minSdk 26 needs only v2), 1 signer, DN `CN=SmplWise Arx, O=SmplWise`, certificate SHA-256 `9ae58b0073900d20d3f745ce31c34f531b258aff23aea7b743e8b03f95949925`. Copied to `private/android/SmplWiseArx-2.1.1-release.apk` in the main checkout (gitignored); not in git |
| Android full lint, instrumented tests, emulator, real phone | NOT_RUN |
| Web / backend tests | not touched by this branch; not run |

The direct JUnit run is not the Gradle task: `unitTests.isReturnDefaultValues` is not applied (no test needed it - all pass
against the SDK's stub `android.jar`).

## Missing (needs the owner)

1. ~~Three Maven jars~~ - fetched by the owner-approved online run (above): `androidx.concurrent:concurrent-futures:1.1.0`,
   `com.google.errorprone:error_prone_annotations:2.15.0`, `com.google.guava:listenablefuture:1.0`.
2. **Release signing - a NEW key; every phone uninstalls the old app.** The owner no longer has the key the 2.0.x APKs were
   signed with. Android only updates an app whose new APK has the same signing certificate, so 2.1.1 cannot update an
   installed 2.0.x: on every phone the old app is uninstalled and 2.1.1 installed. Uninstalling deletes everything the app
   keeps (the server list, the app-lock settings, the WebView sign-in, and the Keystore phone keys - the app's backup rules
   exclude all of it), so each person signs in again and registers the phone key again; the old phone key rows on the server
   are dead and should be revoked (My account > Security > Phone keys). Before uninstalling, a person needs another way to
   pass the second factor (an authenticator code or recovery codes).
   - **The new key exists** (created 2026-12-09 on the owner's approval): PKCS12 keystore in the main checkout's gitignored
     `secrets/android/` (`arx-release.jks`, alias `arx-release`, RSA 4096, SHA384withRSA, valid 2026-12-09 to 2056-12-09, DN
     `CN=SmplWise Arx, O=SmplWise`). The password was generated with a CSPRNG and is stored only in the gitignored
     `secrets/android_release.env`; it was handed to keytool and Gradle through the child process environment and never
     printed, logged or committed. A same-machine copy of both is in `secrets/android/backup/`. **Not yet done (owner):** two
     offline USB copies of `secrets/android/` + `secrets/android_release.env`, and the password into his password manager.
     Losing the key means another uninstall everywhere. Owner steps in Hebrew: `private/android/RELEASE_SIGNING_OWNER_STEPS_HE.md`.
   - **Public certificate fingerprint (SHA-256):**
     `9A:E5:8B:00:73:90:0D:20:D3:F7:45:CE:31:C3:4F:53:1B:25:8A:FF:23:AE:A7:B7:43:E8:B0:3F:95:94:99:25`
   - **Server-side pins of the signing certificate (checked, nothing changed):** none by default.
     `services/device_keys.py` / `device_key_attestation.py` verify the phone key's own attestation chain to Google's roots and
     the challenge; `attestationApplicationId` (package / signing-certificate digest) is explicitly NOT checked, so the new
     key needs no server change. Passkeys (`services/local_passkeys.py`) accept only the https origin of
     `security.local_public_url`; there is no `android:apk-key-hash:` origin anywhere. The one place a certificate appears is
     the optional setting `security.local_passkey_android` (default empty) served as `/.well-known/assetlinks.json`
     (`<package>:<SHA-256 cert fingerprint>` lines): an installation that filled it with the old fingerprint must replace it
     with `com.smplwise.arx.app:9A:E5:8B:00:73:90:0D:20:D3:F7:45:CE:31:C3:4F:53:1B:25:8A:FF:23:AE:A7:B7:43:E8:B0:3F:95:94:99:25`
     (empty = nothing to do; no code change is needed either way). The sign-in page's download offer
     (`app.android_url` / `app.android_sha256`, or the bundled `SmplWiseArx.apk` staged by `scripts/stage_apk.py`, which
     refuses a debug-signed APK) must point at the new 2.1.1 file; it pins the file hash, not the certificate.
3. **Distribution**: sideload as before (no store). If a store listing is wanted later, that is a new owner decision
   (listing, privacy form, target-SDK policy).
4. **Acceptance on a real phone** (owner steps, `private/planning/phone_key_owner_steps_2026-11-28_HE.md`): register a key
   against a 2.58+ server (screen shows "ready", not "update"); refuse / cancel / lose the answer and check the old key still
   works; a second registration replaces the key; step-up and phone approval show the exact action; new fingerprint voids the
   key; delete the server and check sign-in and key are gone; TalkBack under the lock cover; longer lock delay asks first.
   Also the uninstall / reinstall path of item 2 on one phone first. (An in-place update from 2.0.x is impossible with the new
   key, so the 2.1.0 fallback in `activeSlot` only matters for a same-key update.)
5. **Registry**: no `management/tasks.json` row was added here (and `scripts/project_status.py --write` not run); the lead
   decides the card and the train. When the APK ships, the operator guide's `TODO(verify)` lines (section 4 and the open
   points) can be closed.
