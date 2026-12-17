# TENANTS-ANDROID-2690 - the residents' Android app: flavor, credential storage, single origin, self-update checks, signing (phase 1A, wave 4)

## State and next step

| | |
|---|---|
| Branch | `pilot/TENANTS-ANDROID-2690`, from `pilot/TENANTS-LINK-2690` (`2357b9f7f`), with `pilot/TENANTS-GATE-2690` (`843427bf1`, the security review fixes) and `pilot/TENANTS-PAGE-2690` (`d9aa345f0`, then `0260d13ea`; the residents' page and its bridge contract) merged in; on 2026-12-16 (round 2) `pilot/TENANTS-LINK-2690` again at `160783290` (its security review fixes, with GATE at `97ce2e429` and the residents' / core heads; no conflict). `pilot/TENANTS-PAGE-2690`'s later commits (merges of GATE and CORE, its test notes) were not taken: the bridge contract test still matches; on 2026-12-16 (round 4) `pilot/TENANTS-LINK-2690` again at `be2c3d972` (the second review of its link fixes; backend only, no conflict; this row's repository test 21 / 21 after it) |
| Design | `docs/changes/CR-TENANTS-2690.md` 10.2-10.5; `docs/security/TENANTS_RESIDENT_GATE.md` 5.1, 5.3, section 9, T7, T9, T16; owner decisions 15.12 (no data inside the APK; without the owner's key fingerprint the server offers no package) |
| Migration | none |
| Security review | `private/review/REVIEW_TENANTS_ANDROID_SECURITY_2026-12-16.md` (approve with conditions; High 0, Medium 3, Low 7, Info 6). Round 2 below ("Security review fixes") closes M1, L1-L5, L7, I1, I4, I5 and part of L6. M2 is closed in round 3: emulator run 2 found that Cache Storage and service-worker registrations survive `deleteAllData()` on WebView 101; the move now restarts the app and its next start deletes the WebView's data folder (lead decision 2026-12-16; emulator run 3: both gone). M3: emulator runs 2 and 3 on a new AVD ran the dialogs, the bridge, containment, key generation and the move (see "Emulator run 2" / "Emulator run 3"); the three-phone check stays with the owner. Follow-up review of 31f10b0a6 (`private/review/REVIEW_TENANTS_ANDROID_ROUND3_2026-12-16.md`, not ready: Medium 1, Low 5): round 4 closes A-M1 and A-L1-A-L5 (A-L5 without an `apksigner` step in the build), A-I4 and A-I7 (see "Round 4"); emulator run 4 |
| Status | **Round 4 (follow-up review of 31f10b0a6, "not ready" for one Medium): a pending move is now honoured at every way into the screen, the mark is written first, a failed listing or delete fails, the host is isolated in the dialogs, the release-key check guards every non-debug residents' build type (and needs the pin, or the first-release flag). Red first: JVM 96 tests with 11 failed, repository 21 with 2 failed; green: JVM 96 / 96, repository 21 / 21; Gradle run 4 (approved): residents 96 with 0 failures and 1 skipped (the link case, no privilege on this PC), operator 91 / 91, the debug package built, the release build stopped at the key check as intended; emulator run 4 (approved; uninstalled first): a move cut right after the mark completed at the next start with everything of the old site gone; the "move did not finish" panel shown, and with that process alive two hand-offs, a plain launch and coming back opened nothing (0 requests); "Try again" completed the move.** Round 3 (lead decision 2026-12-16, the move wipe at the next start): Gradle run 3 (approved) - JVM tests 87 / 87 (residents) and 91 / 91 (operator), the residents' debug package built (still only INTERNET, network state, the installer permission and its own receiver permission; the new restart activity not exported, in its own process); emulator run 3: after each move (two, plus a simulated interrupted one) Cache Storage, the service worker, cookies, local storage and IndexedDB of the old site were gone; repository test 20 / 20. Before that, round 2 (Gradle run 2): JVM tests 74 / 74 (residents) and 91 / 91 (operator), repository test 19 / 19, the residents' debug package built and its permissions checked (no biometric, fingerprint or microphone permission), the residents' release build refused for a renamed copy of the SDK debug key by its fingerprint. Emulator run 2 (new AVD `resident-test-api33`, Android 13, WebView 101, fake gate with the gate's CSP): the three dialogs, the bridge with two signed exchanges, containment and the move passed, with three findings - Cache Storage and the service worker survive the move (M2 gap, open), the redirect hop of an image request passes the app's hook (stopped by the gate's CSP), the emulator's keystore is software only. The three-phone install check is NOT_RUN (the owner runs it).** |
| Next step | 1. the lead registers the follow-up row "key level at pairing" (the app tells the gate whether its device key is in secure hardware, the gate shows it to the operator; touches the gate's wire, after this phase); 2. the lead reviews round 2 and passes the merge notes (below) to the GATE / PAGE / CR rows; 3. the LINK fixes are merged (the "no fingerprint = no package" rule, the stricter package check - minSdk at least 24, one signer in v2 / v3, no rotation - which the build meets, and the removal of the old gate-link replace route, which the app never used); 4. the owner creates the residents' release key (`docs/operations/RESIDENT_APP_HE.md` section 2); 5. **the first release puts the owner's key fingerprint into `app_release.RESIDENT_CERT_SHA256`, into `gradle.properties` `residentCertSha256`** and into the operations guide; 6. the owner runs the three-phone check below |

## What changed

### Two apps from one project (`mobile/android-shell`)

- `app/build.gradle.kts`: product flavors in the dimension `audience`.
  - `operator` = SmplWise Arx, unchanged: `com.smplwise.arx.app`, its version properties, its key (`keystore.properties` or
    `ARX_KEYSTORE_*`). Task names now carry the flavor (`testOperatorDebugUnitTest`, `assembleOperatorRelease`) and the package lands
    in `app/build/outputs/apk/operator/...`; no script depended on the old names (README and the Hebrew shell guide updated).
  - `resident` = the residents' app: `com.smplwise.resident`, `residentVersionCode` / `residentVersionName`, the name under the icon
    from `residentAppName` (empty = the neutral "הבניין שלי" / "My Building" of the resources, decision Q13).
  - The release build type sets **no** signing config: each flavor brings its own key, so the operator key can never sign the
    residents' app. The residents' key comes only from `RESIDENT_KEYSTORE_FILE`, `RESIDENT_KEYSTORE_PASSWORD`, `RESIDENT_KEY_ALIAS`,
    `RESIDENT_KEY_PASSWORD`; scheme v2 + v3.
  - `checkResidentReleaseKey` runs before every residents' release build: without the key the build stops; it also refuses the SDK
    debug key and the operator app's certificate, and prints the release certificate's SHA-256.
- Source sets: the operator app's activities, stores, bridge, resources and tests moved unchanged from `src/main` and `src/test` to
  `src/operator` and `src/testOperator` (`SiteForget` and `ServersGesture` moved unchanged from `ShellPolicies.kt` to
  `OperatorPolicies.kt`). `src/main` keeps only what both apps share: `ServerUrls`, `ShellPolicies`, `WebPolicy`, the network security
  and backup configuration and a manifest without activities. `tools/make_icons.py` writes to `src/operator/res`.

### The residents' app (`app/src/resident`, package `com.smplwise.resident`)

- `ResidentActivity` - one screen, one WebView, one site.
  - The site comes only from the download page's hand-off (`smplwise-resident://open` with the extras `site` and `building`,
    `frontend/src/resident/download-page.ts`) and is kept. **Every** hand-off that would bind the app, change the kept building link or
    move it to another site first asks on a native dialog that names the full host (round 2, M1); moving wipes everything of the old
    site before the new one opens (round 2, M2). Opened without a site: a panel tells the resident to open the management's link again.
  - Navigation (`ResidentOrigin`): only `https://<site>/<gate prefix>/...` in the app; another https page, mailto: and tel: to the
    phone's apps on a tap (one per second); everything else blocked. Every request that passes the WebView's request hook (documents,
    scripts, images, fetch / XHR, frames, service-worker requests) outside the gate gets an empty 403 (data: and blob: of the origin
    allowed). **WebSocket, WebRTC and DNS prefetch / preconnect never pass that hook**: for those the app relies on the gate page's
    Content-Security-Policy (round 2, L1). A main document outside the gate (a POST form, history) is stopped.
  - WebView hardening as in the operator shell: no file or content access, mixed content never, Safe Browsing, no third-party cookies,
    no geolocation, camera, microphone, file chooser, downloads or popups, no page dialogs, certificate errors never passed, debugging
    only in debug builds, a renderer crash rebuilds the WebView at most once in 30 s.
  - Error panel in Hebrew and English (offline, not found, timeout, certificate, server, other) with "try again".
- `BridgeProtocol` - the page's one object `window.ArxResidentApp` (the contract of `frontend/src/resident/bridge.ts`: `version`,
  `verify`, `session`, `forget`, `update`, `installUpdate`, synchronous, JSON text). No `addJavascriptInterface`: a document-start
  script, injected only into the gate's origin and only into the top frame of the gate's path, defines the frozen, non-configurable
  object; its calls come back through the WebView's prompt channel tagged with a random per-WebView token (128 bits) and are accepted
  only from a frame on the gate's path, for the closed method list, with well-formed arguments.
- `ResidentBridge` + `GateProtocol` - the app pairs (`POST pair/verify` with `device.kind = android`, its public key and version) and
  exchanges (`POST session`, ES256 over `arx-gate-exchange-v1\n<device>\n<ts>\n<sha256(credential)>`) itself, stores the rotated
  credential, and gives the page only the device id and state, then only the short session. A refusal reaches the page with its code and
  only the numbers it shows (attempts left, waiting time, limit). `device_ended` / `credential_invalid` drop what the app holds; a
  "success" without a well-formed answer is not passed on and keeps the old credential.
- `HardwareKeys` - the device key: a non-exportable P-256 key in the Android Keystore (StrongBox when the phone has one, otherwise the
  trusted environment); a new one after sign-out. The vault key: AES-256-GCM in the Keystore.
- `CredentialVault` - the credential at rest, sealed (version, IV, ciphertext + tag) in one slot of the app's private preferences; a
  value that no longer opens is dropped; the newest value also stays in memory (the gate rotates at every exchange). App data is
  excluded from cloud backup and device transfer (shared rules).
- `UpdateCheck` + `Updater` + `InstallReceiver` - after each exchange the app asks `GET /api/app/update` (the answer is kept for the
  page's `update()`, which the page reads once when it starts) and reports its version once per run (`POST /api/app/seen`).
  `installUpdate()` downloads the offered file from the same gate only (`/<prefix>/app/file/<ticket>`, no redirect, at most the offered
  size), and hands it to a PackageInstaller session only when size, SHA-256, application id, version code (the offered one, higher than
  the installed one) and the signer certificate(s) all match. The resident confirms every install (no silent updates).
- `GateHttp` - the app's own gate calls: only the four routes, no cookies, no redirects, timeouts, capped answers, nothing logged.
- `MiniJson` - a strict JSON reader / writer (pure Kotlin, so every rule runs in JVM tests).
- Manifest: the source manifest asks for `REQUEST_INSTALL_PACKAGES` (plus the shared INTERNET / network state); one exported activity
  (launcher + the hand-off scheme), the install receiver not exported. The **built** package (round 2, `aapt dump permissions`) asks
  for exactly `REQUEST_INSTALL_PACKAGES`, `INTERNET`, `ACCESS_NETWORK_STATE` and the app's own
  `com.smplwise.resident.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` (androidx.core declares and uses it inside the app). Its merged
  manifest has one more exported component, from AndroidX (kept - lead decision 2026-12-16): `androidx.profileinstaller.ProfileInstallReceiver`, guarded by
  `android.permission.DUMP` (only the shell and the system can send to it). Own adaptive icon (a building, its own colour), own theme
  and strings (he / en).

### Security review fixes (round 2, 2026-12-16)

Each fix started with a failing test (numbers in "Tests"). Paths under `app/src/resident/java/com/smplwise/resident/`.

| Finding | Fix | Test |
|---|---|---|
| **M1** the first hand-off bound the app to any https site silently; a hand-off replaced the kept building link silently | `HandOff.decide` (pure): the first bind, another building link for the kept site, and another site each ask on a native dialog that names the full host (`host[:port]`, `Site.host`); nothing of a new site loads before the yes; "no" or a dismissed dialog loads nothing new (first bind: the need-link panel). A plain launch, the same link or no link opens the kept site. A start from the recent-apps list (which re-delivers the last intent) counts as a plain launch. The dialog buttons ignore taps through an overlay (I4). `ResidentStore.bind` stores exactly what was confirmed | `HandOffTest` (6), `ResidentOriginTest.theHostTheDialogsNameIsTheFullHost`, repository test `test_the_screen_asks_before_binding_and_wipes_everything_when_moving` |
| **M2** the move wiped too little, while the old page was still alive, and did not wait (round 3 closes the gap emulator run 2 found: on WebView 101 `deleteAllData()` leaves Cache Storage and service-worker registrations - see "Round 3" below) | `SiteSwitch` (pure order): close the old page first (its WebView's cache, history and form data cleared, then destroyed); on the bridge thread, after its pending calls, the credential and device key (one more try on failure), then the app's temporary files (`cache/updates`); on the main thread `WebStorage.deleteAllData()` (all web storage: local storage, IndexedDB, Cache Storage, service workers) followed by `getOrigins` as the completion signal, then `CookieManager.removeAllCookies(callback)` + `flush()`; only after both report back (or time out after 5 s, reported) is the app bound to the new site and the new page opened. When the credential cannot be removed the app stays on the old site (the old credential must never be presented to the new one) and says so; an incomplete wipe is reported. `ResidentBridge.leave()` removes the credential first and keeps the device key when that fails | `SiteSwitchTest` (6), `ResidentBridgeTest.leaving*` (2), repository test |
| **L1** the "no request leaves" claim and its `wss` test line covered WebSocket, which the hook never sees; service workers unchecked on a WebView without the hook | Claim corrected in the code comments, this note and the README; the `wss` line removed from `ResidentOriginTest` with a comment on what the rule covers; the gate page's CSP is now a tested dependency (below); a WebView without `SERVICE_WORKER_SHOULD_INTERCEPT_REQUEST` gets the "update Android System WebView" panel like one without the document-start script | repository test `test_the_gate_page_policy_keeps_every_connection_on_the_gate` |
| **L2** no screenshot protection | `setRecentsScreenshotEnabled(false)` on Android 13+, `FLAG_SECURE` below (there it also blocks screenshots). The app lock stays an owner decision (an opt-in lock recommended; on the owner's questions page) | repository test |
| **L3** a failed write of the rotated credential was ignored | One more try; when the credential still cannot be stored the page gets `{"status": 0, "code": "credential_unsaved"}` (never "paired" or a session); the vault keeps the newest value in memory, so the page's next call exchanges the newest value and stores it again | `ResidentBridgeTest` (3) |
| **L4** one fixed temporary file, no "already running" guard, re-read between check and install | `UpdateLatch`: one update at a time per process and a 60 s pause after each run (a page cannot loop downloads); a unique temporary file per run under `cache/updates` (leftovers removed); the package is hashed again while it is copied into the installer session, a mismatch abandons the session | `UpdateCheckTest.oneUpdateRunsAtATimeAndAPageCannotLoopDownloads` |
| **L5** operator libraries in the residents' package | `androidx.biometric` and `core-splashscreen` are `operatorImplementation`; verified on the built package (above and in "Tests") | repository test `test_operator_only_libraries_stay_out_of_the_residents_package`, `aapt dump permissions` |
| **L6** the debug key refused by name only | Refused by its certificate fingerprint, read at build time from this machine's debug keystore (it differs per machine), plus any `CN=Android Debug` certificate; the positive pin `residentCertSha256` (gradle.properties) / `RESIDENT_CERT_SHA256`, empty until the owner's key exists, then the only certificate accepted. Run in Gradle run 2 with a renamed copy of the SDK debug key: refused by fingerprint | repository test `test_the_sdk_debug_key_is_refused_by_its_fingerprint_not_its_name`, Gradle run 2 |
| **L7** the guide showed the key password | `Read-Host -AsSecureString`, converted in memory; `Remove-Item Env:RESIDENT_*` right after the build, and the window closed once the fingerprint is copied | repository test `test_the_operations_guide_never_shows_the_key_password` |
| **I1** `https://host./` counted as in scope | A host with a trailing dot is never the site and never in scope | `ResidentOriginTest.aHostWithATrailingDotIsAnotherOrigin` |
| **I5** the shrinker comment described only the operator bridge | Comment updated (`app/proguard-rules.pro`) | - |

**What the app relies on from the gate (L1).** WebSocket, WebRTC and DNS prefetch / preconnect never reach `shouldInterceptRequest`, so
the app cannot stop them. On the real gate they are held by the Content-Security-Policy that every gate answer carries
(`services/tickets/public_http.CSP`, applied by `public_http.final_headers` in `gate_app.GateFamily._send`): `default-src 'none'`,
`connect-src 'self'` (fetch, XHR, EventSource and WebSocket only to the gate's own origin), `script-src 'self'` (no inline script, no
eval - no injected script to open a socket or a peer connection), no `frame-src` / `child-src` / `worker-src` (they fall back to
`'none'` / `'self'`), `form-action 'none'`, `base-uri 'none'`. The repository test now fails if any of this loosens or a wildcard,
`ws:`, `wss:`, `https:` or `data:` source appears. Nothing is missing for this row; the residual (WebRTC is not governed by CSP at
all) rests on `script-src 'self'`. See "Merge notes".

**Not fixed in round 2 (recorded):**

- M1 option 2 (a permanent native strip with the host above the pairing page): not built; the host is named on every hand-off dialog.
- M2 gap (emulator run 2): closed in round 3 (below).
- M3: emulator runs 2 and 3 ran the runtime checks (below); the three-phone check stays with the owner.
- Key level: the emulator's keystore is a software KeyMint (no StrongBox, no trusted environment), and the app accepted it - it
  does not check the level of the key it made. Real phones with Google services must have a hardware keystore. **Follow-up row
  (lead decision 2026-12-16):** at pairing the app reports whether its device key is in secure hardware (`KeyInfo`), and the gate
  shows it to the operator; after this phase, because it touches the gate's wire.

### Round 3: the move wipe at the next start (lead decision 2026-12-16)

The lead chose to close the M2 gap by restarting the app (one more Gradle run and one more emulator run approved). Paths under
`app/src/resident/`.

- `MoveWipe` (pure): the move (`begin`) stores the new site and link as pending together with a "wipe needed" mark, in one committed
  write (`ResidentStore.moves`); the old binding stays until the wipe (its credential is already gone). Every start (`atStart`) runs
  first in `ResidentActivity.onCreate`, before anything touches a WebView: with a mark it deletes the WebView's folders; only when
  that succeeded does it bind the pending site and clear the mark (again one write), and the screen opens the new site. A failed
  deletion opens nothing (neither site) and shows "The move did not finish" with "Try again" (a restart); the mark stays, so does
  it when the app is killed anywhere before the mark is cleared - the next start deletes again. A mark seen in a process whose
  WebView already started (`webViewStarted`) is never deleted under it: the app restarts again.
- `WebViewData` (pure java.io): the folders are every `app_webview*` (and the vendor name `app_hws_webview*`) folder of the app's
  data folder and `cache/WebView*` / `cache/org.chromium.android_webview`; preferences, files and the update folder stay.
- `RestartActivity`: its own short-lived process (`:restart`), not exported, shows nothing; it ends the app's process, waits until
  it is gone (at most 2 s), starts the screen in a new task and ends itself (the "process phoenix" pattern).
- `SiteSwitch` is unchanged in order: the first-line wipes (`deleteAllData`, cookies, HTTP cache, temporary files) still run before
  the mark; `rebind` now marks, `openNew` now restarts. (Round 4: the mark comes first - `mark`, then the wipes, then `restart`.)
- L6.2 (the task inspects the keystore, not the produced package; Android Studio's injected signing would bypass it): not built - it
  could not be exercised before the owner's key exists. Instead the guide's release steps compare `apksigner verify --print-certs` with
  the pinned fingerprint, and the server pin refuses any other certificate. L6.4: the operator-key refusal was not run (that key is
  never touched); the debug-key refusal ran with a renamed copy.
- I3 `setUnlockedDeviceRequired(true)` on both keys: not done - some Android 9 builds refuse such keys after a screen lock change;
  to be tried on the three phones first.
- I6 sign-out at the old gate before a move: not done (the app calls no sign-out route); the old device is unusable once its
  credential and key are gone and stays listed until the gate's idle limit.

### Round 4: a pending move at every entry (follow-up review of 31f10b0a6, 2026-12-16)

The follow-up review (`private/review/REVIEW_TENANTS_ANDROID_ROUND3_2026-12-16.md`) found one Medium and five Lows. Paths under
`app/src/resident/`.

- **A-M1 (Medium) - the mark was read only in `onCreate`.** While a mark was pending and the process lived (the "move did not
  finish" panel; the seconds between the mark and the restart; a blocked restart), a hand-off for the old site, and probably a tap
  on the icon, opened the old site; a later start could then delete the folders under that WebView, and a credential paired there
  could reach the new site. Now `entryBlocked()` runs first at every way into the screen - `onNewIntent` (before even asking whether
  the WebView is usable), `arrive`, `open`, `retry` and `onResume`. With a mark pending nothing opens, neither the old site nor the
  new one: the app restarts, or the panel stays (`MoveWipe.atEntry`). `webViewStarted` is set in `webViewUsable`, `buildWebView`
  and `userAgent`, i.e. wherever WebView code first runs in the process. `ResidentStore.moves.complete()` removes every vault slot
  in the same write that binds the new site, and the start after a move also deletes the device key and the temporary files
  (`wipeForMove`), so nothing of the old site's pairing survives into the new one. Not done (the review's optional, stronger form):
  sealing the site into the credential, and the gate origin in the signed exchange message (that touches the gate's wire - for the
  follow-up row with the key level).
- **A-L1 - the mark was written last.** `SiteSwitch` now writes the mark (the new site pending) first, in one committed write, before
  the old page closes and before any wipe; a move interrupted anywhere after the yes completes at the next start. A mark that cannot
  be written closes and wipes nothing and keeps the old site ("the move did not happen"). A credential that cannot be removed no longer
  stops the move: the completion write clears it before any page of the new site runs.
- **A-L2 - a failed listing counted as success; links were followed.** `WebViewData.folders` answers null when a folder that exists
  cannot be listed; `wipe` fails when a listing fails or any delete reports a failure or throws (the panel then says the move did not
  finish). The delete walks the tree with `Files.walkFileTree` without following links: a link is deleted as a link, its target is
  never visited.
- **A-L3 - unbounded, unretried restart.** The restart count travels with `RestartActivity` (`EXTRA_RESTARTS`); together with the
  automatic restarts asked from this process it is bounded by `MoveWipe.MAX_RESTARTS` (2) - after that the panel shows, and its
  "Try again" (the person's tap) restarts once more with a fresh count. A restart asked while the app was in the background is asked
  again from `onResume`; one request at a time (3 s apart).
- **A-L4 - the host inside the Hebrew sentence.** The three dialogs get `HandOff.isolated(host)`: U+2066 LEFT-TO-RIGHT ISOLATE, the
  host, U+2069 POP DIRECTIONAL ISOLATE.
- **A-L5 - the key check hung on one task name.** `guardsResidentRelease` hangs `checkResidentReleaseKey` on every
  `preResident<BuildType>Build` except debug and the unit / instrumented test builds, so a build type added later is guarded too.
  Until the pin exists only a release with `-PresidentFirstRelease=true` passes (the very first one; the guide says so); an
  unreadable SDK debug keystore stops the check instead of counting as "no debug key". Not done: an `apksigner` check of the built
  package in the build itself (the guide's manual `apksigner verify --print-certs` step and the server pin stay).
- **Info.** A-I4: the class comments and the CSP test's docstring name the redirect hops of sub-resources among what only the
  gate's CSP stops. A-I7: the panel says no site opens until the move completes and how to clear the app's data if it keeps failing;
  the first-line wipes stay (they shorten what the folder wipe must find; up to 10 s); `switch_site_incomplete` is gone (after the
  mark nothing is reported - the restart's start removes what is left). A-I6: see NOT_RUN.

### The experiment and the documents

- `tools/signing_block_hint.py` - the "building inside the package" experiment (below).
- `docs/operations/RESIDENT_APP_HE.md` - the owner's guide: the key, a release build, the fingerprint table, the sidecar.
- `mobile/android-shell/README.md`, `docs/operations/ARX_ANDROID_SHELL_HE.md` - the flavors and the new task names.

## The building hand-off experiment (CR 10.3)

**Result: the signature survives; not adopted.** Run on 2026-12-16 on this branch's debug package of the residents' app
(`assembleResidentDebug`, SDK debug key, scheme v2 only - AGP's debug default; the release configuration adds v3, which ignores
unknown pairs the same way but was not tried because no release key exists).

| Step | Result |
|---|---|
| Signing block of the built package | pairs `0x7109871a` (v2 signature) and `0x42726577` (padding) |
| `tools/signing_block_hint.py` adds pair `0x53574831` with `https://<site>/<prefix>#<building link>` (invented values) | 6,022,815 -> 6,022,890 bytes; zip entries before the block, the v2 pair and the central directory byte-identical; the value reads back |
| `apksigner verify --verbose --print-certs` (build-tools 35.0.0), original and hinted | both `Verifies`, `Verified using v2 scheme: true`, the same single signer |
| The server's own package reader (`app_release.signer_certificates`) | reads the signer certificate of both |
| SHA-256 of the file | **different** for the hinted copy (as for every building) |

Why it is not adopted:

1. Every building would get a different file, so a different SHA-256 - but the sidecar, the server's offer and the app's own update
   check all pin one hash per version (CR 10.4, T16). Per-building files would need a per-building sidecar and offer, and a shared
   download could no longer be compared with the published hash.
2. The owner's decision of 15.12: no data inside the package.
3. The value is readable by anyone with the file and not covered by the signature: a hint, never a trust anchor; the hand-off already
   carries the same information, and the link-again path covers an app opened without it.
4. Not tried on a phone (Play Protect's view of a modified block is unknown) and no written commitment that future verifiers ignore
   unknown pairs.

The app does not read any such pair; it works only from the hand-off (and asks for the link again when opened without one). The tool
stays in `tools/` as the record of the experiment.

## Decisions taken in this row (for review)

1. **The bridge goes through the prompt channel, not `addJavascriptInterface`.** The page's contract is synchronous; a JavaScript
   interface would expose a Java object to every frame of the page, while the injected script is limited to the gate's origin, the top
   frame and the gate's path, and the token is checked on every call. If WebView lacks the document-start feature or the service-worker
   request hook (very old WebView), the app shows "update Android System WebView" instead of a page without its bridge or its rule.
2. **No app lock in phase 1A, but no screen picture in recent apps.** CR 10.2 lists the app lock among the shell's reusable parts; the
   operator's lock is tied to its server list and settings screen, and the residents' app has neither. The recent-apps thumbnail is
   hidden (round 2, L2). **Contradiction recorded:** `docs/security/TENANTS_RESIDENT_GATE.md` T6 still says the site can require the
   app lock - the owner decides before phase 1B (doors); the lead recommends an opt-in lock (on the owner's questions page).
3. **Every update is confirmed by the resident.** The sideload check suggested silent updates where Android allows them; CR 10.4 asks
   for the checks, not for silence, and a confirmed install is the safer first step. No `UPDATE_PACKAGES_WITHOUT_USER_ACTION`.
4. **The update offer shown by the page is the one fetched after the previous exchange** (kept in the app's preferences), because the
   page reads `update()` once when it starts.
5. **The experiment is not adopted** (see above): the app works without it, from the hand-off.
6. **Every hand-off is confirmed** (round 2, M1): the strongest of the review's options. The dialog names the host only (not the gate
   prefix): the host is what a forged link must change.
7. **Moving wipes everything** (round 2, M2; round 3: the app restarts and deletes the WebView's whole data folder, because
   `deleteAllData` leaves Cache Storage and service workers on WebView 101): the app holds one site, so `deleteAllData` (not one
   origin) and all cookies first; when the
   credential cannot be removed the move does not happen.

## Tests

### Round 1 (the app)

Red first (the tests were written before the code, against stubs that return wrong values):

| Suite | Red run | Green run |
|---|---|---|
| JVM unit tests of the residents' app (`src/testResident`, 7 classes; direct JVM run with the Kotlin compiler and JUnit of the Gradle cache) | 54 tests: **47 failed**, 7 passed (tests that expect a refusal pass against stubs that refuse everything) | **54 / 54 passed** |
| Repository test `smplwise_vms/backend/tests/test_tenants_android_2690.py` | **9 failed**, 4 passed (the source-set move was done before the test was written), 1 skipped (the page was not merged yet) | **14 / 14 passed** (the bridge test now compares with the merged `bridge.ts`) |

Gradle (run once, through the PC's heavy-job queue, offline, no key variables in the environment):
`testOperatorDebugUnitTest testResidentDebugUnitTest assembleOperatorDebug assembleResidentDebug assembleResidentRelease`

| Task | Result |
|---|---|
| `testOperatorDebugUnitTest` | **91 / 91 passed** (the same 91 tests as before the move) |
| `testResidentDebugUnitTest` | **54 / 54 passed** |
| `assembleOperatorDebug` | built (`app-operator-debug.apk`) |
| `assembleResidentDebug` | built (`app-resident-debug.apk`, `com.smplwise.resident`) |
| `assembleResidentRelease` | **stopped at `checkResidentReleaseKey`** with the message that the owner's key is required - the expected result |

Before Gradle, a compile check of the shared and the residents' Android classes against `android.jar` and the AndroidX jars of the
Gradle cache passed (77 classes, no error). Built packages are not committed (`.gitignore`); the experiment's copies stayed outside the
repository.

### Round 2 (security review fixes)

Red first: the new tests ran against stubs that kept the old behaviour (`HandOff` binding silently, `SiteSwitch` in the old order,
`UpdateLatch` always letting through, `Site.host` without the port, `leave()` always "done"), frozen as a copy before the fixes.

| Suite | Red run | Green run |
|---|---|---|
| JVM unit tests of the residents' app (9 classes; 20 new tests) | 74 tests: **15 failed**, 59 passed (the 5 new tests that passed guard behaviour that must stay: a plain launch, the same link, no link, one failed write retried, a working leave) | **74 / 74 passed** (direct JVM run, and again in Gradle) |
| Repository test (5 new checks) | 19 tests: **4 failed**, 15 passed (the CSP check passed from the start: it pins the gate's existing policy as a dependency) | **19 / 19 passed** |

The Android compile check (shared + residents' classes against `android.jar` and the AndroidX jars) passed: 92 classes, no error. The
two new build-script functions, copied into a scratch Kotlin file, found this machine's one debug certificate and refused both the SDK
debug keystore and a renamed copy of it (alias `resident`) by fingerprint.

Gradle run 2 of 2 (the row's limit; heavy-job queue, offline): the same five tasks, with `RESIDENT_KEYSTORE_*` pointing at a renamed
copy of the SDK debug key (alias `resident`, outside the repository) and no owner key anywhere:

| Task | Result |
|---|---|
| `testOperatorDebugUnitTest` | **91 / 91 passed** |
| `testResidentDebugUnitTest` | **74 / 74 passed** |
| `assembleOperatorDebug` | up to date (its inputs did not change) |
| `assembleResidentDebug` | built (`app-resident-debug.apk`, 6,021,329 bytes) |
| `assembleResidentRelease` | **stopped at `checkResidentReleaseKey`: "never released with the SDK debug key (its certificate fingerprint is this machine's debug certificate)"** - the renamed copy is refused by fingerprint, as intended |

`aapt dump permissions` (build-tools 35.0.0) on the built packages:

| Package | Permissions |
|---|---|
| `app-resident-debug.apk` | `REQUEST_INSTALL_PACKAGES`, `INTERNET`, `ACCESS_NETWORK_STATE`; declares and uses its own `com.smplwise.resident.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`. **No** `USE_BIOMETRIC`, `USE_FINGERPRINT`, `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS` |
| `app-operator-debug.apk` (comparison) | `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, `USE_BIOMETRIC`, `INTERNET`, `ACCESS_NETWORK_STATE`, `USE_FINGERPRINT`, its own `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` |

The merged manifest of `residentDebug` lists two exported components: `ResidentActivity` and AndroidX's
`ProfileInstallReceiver` (permission `android.permission.DUMP`).

### Emulator run 1 (review item M3; one run through the heavy-job queue)

The SDK on this PC already has the emulator, the image `system-images;android-33;default;x86_64` and the AVD `arx_shell_smoke` (since
2026-09-29); nothing was downloaded or installed. The run used a fake gate on 127.0.0.1 (pairing that verifies the device key's ES256
signatures, a page that probes the bridge, fetch / image / frame / form / redirect / beacon / WebSocket / service-worker requests to
"another place", and a second page that checks what the move left), reached through `adb reverse`; only the emulator started by the
run was addressed.

| Step | Result |
|---|---|
| Boot (cold, no snapshot saved), Android 13 (API 33), WebView 101.0.4951.61 | passed (about 2 minutes) |
| Install of `app-resident-debug.apk` from Gradle run 2 | `Success` |
| The first hand-off (`smplwise-resident://open`) | **BLOCKED**: "unable to resolve Intent" - the emulator's user stayed `RUNNING_LOCKED`: the AVD has a screen-lock PIN from the operator app's lock test (2026-10), and the PIN is not recorded. A locked user resolves no ordinary activity (the launcher entry and the system browser did not resolve either) |
| Bridge, key generation, containment, the link question, the wipe on moving | **NOT_RUN** (all depend on the first hand-off): no request reached the fake gate, the app's data directory did not exist yet (`run-as`: no such directory - the user's encrypted storage stayed locked), no crash; the emulator and the fake gate were stopped at the end (00:29 UTC) |

The run was not repeated. The lead then decided (2026-12-16): no reset of that AVD and no guessing; a new, separate AVD without a
screen lock instead (run 2 below).

### Emulator run 2 (lead decision 2026-12-16; one run through the heavy-job queue, 00:41-00:47 UTC)

A new AVD **`resident-test-api33`** was created with `avdmanager` from the image already installed
(`system-images;android-33;default;x86_64`); nothing was downloaded. No screen lock (checked: `locksettings verify` answered
"Lock credential verified successfully", user 0 `RUNNING_UNLOCKED`); 1.5 GB RAM, 2 GB data partition, no snapshots; about 2.5 GB on
disk; kept for later runs (`mobile/android-shell/README.md`, `docs/operations/RESIDENT_APP_HE.md` section 7). The package was
`app-resident-debug.apk` from Gradle run 2 (6,021,329 bytes; the code of commit `42443e9b4`). The fake gate ran on the PC at
127.0.0.1 with the gate's exact headers (the CSP read at start from `services/tickets/public_http.py`, `X-Frame-Options: DENY`,
`no-referrer`, `nosniff`); the emulator reached it through `adb reverse` - the debug build allows plain http only to 127.0.0.1, and
step 0 checks that the emulator's own alias of the PC (its fixed host-loopback alias) is refused. One extra page under the gate prefix, `/home/raw`,
had **no CSP on purpose**, to test the app's own request rule without the CSP in front of it. "Another place" was a second port
that logged every request reaching it. The emulator, the fake gate and the adb server it started were stopped at the end; no
emulator process was left.

| Check | Result |
|---|---|
| 0. Hand-off with `http://<emulator host alias>:18781/home` | **passed**: no dialog, the "building's link is missing" panel, 0 requests |
| 1. First hand-off (`http://127.0.0.1:18781/home`) | **passed**: dialog "Connect to this site?" - "The app will connect to 127.0.0.1:18781 and show only that site..."; 0 requests to the site before "Connect" |
| Bridge (page with the gate's CSP) | **passed**: `window.ArxResidentApp` an object, frozen, not replaceable; a forged token answered nothing; `verify` paired (status 200); two `session` calls each 200 with a new session; the fake gate verified both ES256 signatures (P-256) over the rotated credential; the bridge absent in a same-origin child frame |
| Key generation | **passed on the emulator's terms**: `resident.device.v1` (EC P-256) and `resident.vault.v1` (AES) in the Android Keystore, owned by the app's uid (read from the keystore database as root); both enforced at level SOFTWARE - the emulator has no StrongBox (`pm has-feature` false) and its KeyMint is the software one. Hardware backing is **not** shown by this run |
| Containment, page with the gate's CSP | **passed**: fetch, no-cors fetch, image, both redirects, beacon, WebSocket, form and frames to another place all stopped (11 CSP violations recorded by the page); 0 requests reached another place |
| Containment, page without CSP (the app's own rule) | fetch, no-cors fetch, image, beacon, form, frame and the service worker's own request: **stopped** (0 requests). **Reached another place: the WebSocket** (expected: the hook never sees it - L1) **and the redirect hop of an image request** (`/home/redirect-img-raw` -> another port): the hook sees the first, in-scope address only. The fetch redirect was stopped |
| Navigation to another place | **passed**: the page stayed on `/home/raw` |
| 2. Same site, another building link | **passed**: dialog "Replace the building link?" naming 127.0.0.1:18781; "Cancel" kept the first link; 0 requests |
| 3. Another site (`/other`, same origin, so the new page can see what is left) | dialog "Move to another site?" naming 127.0.0.1:18781 and saying all data is removed; 0 requests before "Move" |
| ... after "Move": credential and keys | **passed**: the device key deleted, the stored credential and the page's offer removed (kept: `site` = `/other`, `link` = the second link); the vault key stays (it holds nothing); the new page's `session()` answered "not paired" (401) without any request |
| ... cookies, local storage, IndexedDB | **passed**: cookie empty, `localStorage` empty, `indexedDB.databases()` empty; no file names the old data any more in `Cookies` or `Local Storage` |
| ... Cache Storage, service worker | **FAILED**: `caches.keys()` = `["arxemu"]`, the worker registered for `/home/` still listed; their files are still on disk (`app_webview/Default/Service Worker/`). `getOrigins` had answered empty |
| Crashes | none |

The fake gate and the driver stay outside the repository (scratchpad). Finding 1 was closed in round 3 (below); finding 2 is a merge
note; finding 3 (software key) is the follow-up row "key level at pairing".

### Round 3 tests (the move wipe)

Red first: the new tests ran against stubs that kept the old behaviour (no mark, no folder deleted), frozen as a copy.

| Suite | Red run | Green run |
|---|---|---|
| JVM unit tests of the residents' app (11 classes; 13 new tests: `MoveWipeTest` 9, `WebViewDataTest` 4) | 87 tests: **11 failed**, 76 passed (the 2 new tests that passed guard what must stay: a start without a mark wipes nothing, nothing to delete is a success) | **87 / 87 passed** (direct JVM run, and again in Gradle) |
| Repository test (1 new check: the wiring) | 20 tests: **1 failed**, 19 passed | **20 / 20 passed** |

The Android compile check passed (105 classes, no error). Gradle run 3 (approved by the lead; heavy-job queue, offline, 2 min 50 s):
`testOperatorDebugUnitTest` **91 / 91**, `testResidentDebugUnitTest` **87 / 87**, `assembleResidentDebug` built. `aapt dump
permissions`: unchanged (`REQUEST_INSTALL_PACKAGES`, `INTERNET`, `ACCESS_NETWORK_STATE`, the app's own receiver permission). Merged
manifest: `RestartActivity` with `android:exported="false"` and `android:process=":restart"`; still one exported activity (the
screen) plus AndroidX's DUMP-guarded receiver.

### Emulator run 3 (lead decision 2026-12-16; one run through the heavy-job queue, 01:08-01:12 UTC)

Same AVD (`resident-test-api33`, no screen lock - checked again), same fake gate with the gate's exact CSP, the package of Gradle run 3.
**A deviation in the driver:** it did not uninstall the app of run 2 first, so the app started bound to `/other` with run 2's
leftovers still in its WebView folder (the Cache Storage `arxemu` and the service worker for `/home/` - exactly the M2 gap). So step
0's hand-off to the emulator host alias was refused (no dialog) but the app opened its kept site `/other` instead of the "link missing" panel; step
1 asked "Move to another site?" instead of the first-bind question (the first-bind dialog was seen in run 2; its code did not
change); and the `/other` page of step 0 recorded the leftovers before any move. That turned step 1 into a real move from a dirty
state. The summary's `results-b.json` is that step-0 page; the page after the planned move is `results-b-2.json`.

| Check | Result |
|---|---|
| Before any move (step 0, the kept `/other` page) | run 2's leftovers present: `caches.keys()` = `["arxemu"]`, the worker for `/home/` registered; that page then stored its own data (`brxemu`: local storage, cookie, Cache Storage) |
| Move 1, `/other` -> `/home` ("Move" on the dialog) | **passed**: the app restarted; the `/home` page found at its start: cookie empty, local storage 0, `caches.keys()` = `[]`, service workers `[]`, IndexedDB `[]` - run 2's cache and worker and step 0's `brxemu` data all gone. 0 requests before "Move"; about 8 s from the tap to the new page |
| Bridge, containment, link question (on `/home` after move 1) | **passed**, same results as run 2: pairing and two ES256 exchanges verified; 11 CSP violations and nothing out on the CSP page; on the page without CSP only the WebSocket and the image redirect hop reached another place (known, merge note); navigation stopped; "Cancel" kept the link |
| Move 2, `/home` -> `/other` (the planned step 3) | **passed**: the app's process changed (2453 -> 2766), the restart process was gone; the `/other` page found: cookie empty, local storage empty, IndexedDB `[]`, **`caches.keys()` = `[]`, service workers `[]`**; its first request carried no cookie; the device key deleted, the vault key kept (empty); kept: `site` = `/other`, `link` = the second link, no mark left; no file names the old page's data (`app_webview` was recreated by the new page only); about 7 s from the tap to the new page |
| Interrupted move (step 4): the app stopped, a mark for `/home` written into its preferences as root, `/other`'s `brxemu` data on disk (2 files) | **passed**: a plain launch deleted the folder first, bound the pending site (`/home`, the first link), cleared the mark; the `/home` page found everything empty; 0 files with `brxemu` afterwards |
| Crashes | none |

Not seen in run 3: the "move did not finish" panel (a failed deletion could not be caused on the emulator; `MoveWipeTest` covers it).

### Round 4 tests (follow-up review)

Red first: the new tests ran against stubs that kept the old behaviour (every entry opens, the mark last, a failed listing is
"nothing", the bare host), frozen as a copy; the red commit `e302f75fb` builds (Android compile check of that state: 110 classes).

| Suite | Red run | Green run |
|---|---|---|
| JVM unit tests of the residents' app (new: `MoveWipeTest` +4 - the entry gate and the bound; `SiteSwitchTest` rewritten - the mark first, a mark not written, a forget that fails no longer stops the move; `WebViewDataTest` +3 - a folder that cannot be listed, a delete that reports a failure or throws, a link deleted as a link; `HandOffTest` +1 - the isolated host) | 96 tests: **11 failed**, 85 passed | **96 / 96 passed** (direct JVM run; in Gradle 96 with 0 failures and 1 skipped - see below) |
| Repository test (the wiring: `entryBlocked()` in `arrive` / `open` / `onResume`, `webViewStarted` wherever a WebView starts, `complete()` clearing the vault, the isolated host three times; the release-key check on every non-debug residents' build type and the pin / first-release flag) | 21 tests: **2 failed**, 19 passed | **21 / 21 passed** (also after merging `pilot/TENANTS-LINK-2690` at `be2c3d972`) |

The symbolic-link case (`aLinkIsDeletedAsALinkAndItsTargetStays`) is **skipped on this PC**: Windows refuses to create a link
without a privilege this account lacks (checked separately), so the test skips itself there; it runs wherever links can be made.
Two older repository assertions followed the new shape (the task name `preResidentReleaseBuild`, the wipe call inside `onCreate`).
The Android compile check passed (111 classes). Gradle run 4 (approved by the lead; heavy-job queue, offline, 3 min 36 s):
`testResidentDebugUnitTest` **96 tests, 0 failures, 1 skipped** (the link case), `testOperatorDebugUnitTest` **91 / 91** (up to
date: nothing of the operator app changed since run 3), `assembleResidentDebug` built. `assembleResidentRelease` was in the same run
on purpose and **stopped at `checkResidentReleaseKey`** with the "released only with the owner's key" message (no key in that
environment) - the check is wired into the real task graph by the new matcher; that is the only failure of the run. `aapt dump
permissions` and the merged manifest: unchanged (the four permissions; `RestartActivity` not exported, process `:restart`).
After the runs, one resource-only change: the quotes around "Try again" in the panel text are escaped (`\"`), because Android
dropped them on screen (seen in emulator run 4); not built again.

### Emulator run 4 (lead decision 2026-12-16; one run through the heavy-job queue, 03:28-03:33 UTC)

Same AVD (`resident-test-api33`, no screen lock - checked again), same fake gate with the gate's exact CSP, the package of Gradle run 4.
**The app was uninstalled and installed afresh first** (after the install: no preferences at all).

| Check | Result |
|---|---|
| Dialogs (first bind, move x2) | **passed**: the host is wrapped in U+2066 ... U+2069 in all three messages (read from the screen dumps; the driver's own log line failed to print that character on the Windows console - a driver bug only) |
| Step 1, first bind to `/home` | **passed** (as in runs 2 and 3): pairing, two signed exchanges verified, the old site's data stored (cookie, local storage, IndexedDB, Cache Storage, service worker); kept: `site`, `link`, `vault.credential.v1`, `offer.page` |
| Step 2, **a move interrupted right after the mark**: a watcher on the emulator killed the app's process the moment the mark was on disk (after "Move") | **passed**: at the kill the preferences held the mark and the pending site (`move.wipe`, `move.site`, `move.link`) with `/home` still bound; the old site's data was still on disk (3 files naming it, the cookie file with its cookie, its Cache Storage) - i.e. the move was cut before the WebView wipe; the credential and the device key were already gone (the move's own forget ran within those milliseconds); 0 requests for `/other`. A plain launch then deleted the folder, bound `/other` with the second link, cleared the mark; the `/other` page found cookie empty, local storage 0, IndexedDB `[]`, Cache Storage `[]`, service workers `[]`; its `session()` was answered by the app itself with "no credential" (no exchange reached the gate); kept: `site`, `link` only |
| Step 3, **the "move did not finish" panel** (first time seen on a device): a folder the app cannot empty planted in `app_webview` as root, then a move to `/home` | **passed**: the app restarted (process 3073 -> 3301, the restart process gone) and showed "The move did not finish" with "Try again"; the mark and the pending `/home` stayed, `/other` still bound |
| Step 3, **with that process alive**: (a) a hand-off for the old, still-bound site `/other`; (b) a hand-off for the pending site; (c) a plain launch; (d) Home and back | **passed, all four**: no dialog, the panel stayed, the same process (3301), **0 requests to the site** - before round 4, (a) and (c) would have opened the old site (A-M1) |
| Step 4, the lock removed, "Try again" | **passed**: a new process (3559), the folder deleted, `/home` bound with the first link, no mark; the `/home` page found everything empty; no file names the `/other` page's data; the `/other` page never opened again; the device key absent, the vault key kept (empty) |
| Containment | the CSP page: nothing out; the page without CSP: only the WebSocket and the image redirect hop reached another place (known since run 2; the gate's CSP stops both on real gate pages) |
| Crashes | none; the emulator, the fake gate and the adb server this run started were stopped; the AVD kept |

Not exercised by this run: the completion clearing a credential that the move could not remove (in step 2 the move's own forget had
already removed it; the repository test checks that `complete()` removes every vault slot in the same write), and a restart blocked in
the background (A-L3 retry from `onResume`).

## NOT_RUN

- **The three-phone install check** (below) - the owner runs it; it stays NOT_RUN until then.
- A release build signed with the owner's key - the key does not exist yet; the refusals without a key (round 1) and for a renamed
  copy of the SDK debug key (round 2) were run; the operator-key refusal was not (that key is never touched).
- A build of both flavors on the test server (runner) - this row built on the PC only, as instructed.
- **Runtime checks on real phones** (review M3): emulator runs 2 and 3 covered the dialogs, the bridge, containment, key generation
  (in a software keystore) and the move with its restart on Android 13 with WebView 101 only; run 4 added the "move did not
  finish" panel, entries into a live process with a move pending, and a move cut right after the mark. Not run anywhere: a key in
  StrongBox or a trusted environment, the update download and install, other API levels (26, 28, 34-36), newer WebView versions, a
  vendor WebView (`app_hws_webview`), a real gate, whether Android 14-16 lets `RestartActivity` start the screen, and a restart
  asked while the app is in the background (A-L3; on a device).
- The symbolic-link case of `WebViewDataTest` - skipped on this PC (no privilege to create links).
- The experiment on a phone (only `apksigner` verification of the hinted package was run).

## Owner actions

1. Create the residents' release key once and keep two offline copies (`docs/operations/RESIDENT_APP_HE.md` section 2). Never in the
   repository; the operator app's key is never used for it.
2. **The first release is built with `-PresidentFirstRelease=true`** (without a pin no release build passes otherwise - round 4,
   A-L5). **Right after it, insert the owner's key fingerprint** (the SHA-256 the build prints) into
   `smplwise_vms/backend/smplwise/services/tenants/app_release.py` `RESIDENT_CERT_SHA256`, into `mobile/android-shell/gradle.properties`
   `residentCertSha256` (from then on the build accepts no other key) and into the guide's fingerprint table. Without it the server
   offers no package at all (decision 15.12).
3. Google developer verification for `com.smplwise.resident` before the 2027 enforcement (private sideload check of 15.12).
4. The three-phone check below.
5. Decide the app lock (`TENANTS_RESIDENT_GATE.md` T6) before phase 1B: the lead recommends an opt-in lock the resident turns on;
   the question is on the owner's questions page.

## בדיקה ידנית: התקנה על שלושה טלפונים (הבעלים)

**מצב: NOT_RUN.** הבדיקה נעשית אחרי השחרור הראשון החתום במפתח של הבעלים (גרסת בדיקה חתומה במפתח הבדיקות לא תוצע להורדה).

**מה צריך:** שלושה טלפוני אנדרואיד - אחד עם Android 14, אחד עם Android 15, ואחד עם Android 16 (רצוי יצרנים שונים, למשל Samsung
ו-Xiaomi ו-Pixel). בכל טלפון: מספר טלפון שרשום בכרטיס של דירה באתר הבדיקה, ווטסאפ פעיל. על אחד הטלפונים מותקנת גם אפליקציית
המפעיל (SmplWise Arx).

**בכל אחד משלושת הטלפונים:**

1. פותחים את הקישור של הבניין שההנהלה שלחה בוואטסאפ, בכרום.
2. לוחצים "הורדה". כרום עשוי להזהיר שהקובץ עלול להזיק - מאשרים הורדה.
3. פותחים את הקובץ. הטלפון מבקש לאשר "התקנת אפליקציות לא מוכרות" לכרום - מאשרים, וחוזרים.
4. מתקינים. אם מופיעה הודעה של Play Protect ("מומלץ לסרוק את האפליקציה" או "שליחה לבדיקה") - רושמים מה הופיע, ובוחרים
   "התקנה בכל זאת" או "סריקה" (מה שמוצע).
5. חוזרים לדף ההורדה ולוחצים "פתיחת האפליקציה". **מצופה:** חלון שאלה "להתחבר לאתר הזה?" עם השם המלא של האתר (למשל
   `site.example.com`). בודקים שזה האתר של הבניין ולוחצים "התחברות". **מצופה:** האפליקציה נפתחת על דף הדיירים של הבניין, בלי
   שורת כתובת. (אם לוחצים "ביטול" - שום דף לא נפתח, ומופיע המסך שמבקש לפתוח את הקישור של הבניין.)
6. מכניסים את מספר הטלפון, מקבלים קוד בוואטסאפ ומקלידים אותו. **מצופה:** נכנסים לדף הבית של הדייר.
7. סוגרים את האפליקציה לגמרי ופותחים מהסמל. **מצופה:** נכנסים ישר, בלי קוד חדש.
8. בטלפון שבו מותקנת גם אפליקציית המפעיל: **מצופה** ששתי האפליקציות מופיעות זו לצד זו, עם סמלים ושמות שונים, ושכל אחת
   נפתחת על שלה.
9. בתוך האפליקציה לוחצים על קישור חיצוני אם יש (למשל טלפון של ההנהלה). **מצופה:** נפתח החייגן או הדפדפן, לא בתוך האפליקציה.
10. מוחקים את האפליקציה ומתקינים שוב מאותו קישור, אבל הפעם פותחים מהסמל במקום מ"פתיחת האפליקציה". **מצופה:** מסך שמבקש
    לפתוח שוב את הקישור של הבניין. פותחים את הקישור מוואטסאפ ולוחצים "פתיחת האפליקציה" - שוב חלון "להתחבר לאתר הזה?" עם שם
    האתר; אחרי "התחברות" האפליקציה נפתחת על הבניין.
10א. פותחים את רשימת האפליקציות האחרונות (הכפתור הריבועי או החלקה מלמטה). **מצופה:** בכרטיס של האפליקציה לא רואים את תוכן
    המסך (כרטיס ריק או בצבע אחיד).

**בדיקת מעבר לאתר אחר (בטלפון אחד מספיק; צריך אתר בדיקה שני עם קישור בניין):**

10ב. פותחים בטלפון את הקישור של הבניין באתר השני ולוחצים "פתיחת האפליקציה". **מצופה:** חלון "לעבור לאתר אחר?" עם השם המלא
    של האתר השני. לוחצים "מעבר". **מצופה:** האפליקציה נסגרת לרגע ונפתחת מחדש (כמה שניות), על האתר השני, ומבקשת מספר טלפון
    וקוד מחדש.
10ג. פותחים שוב את הקישור של האתר הראשון ועוברים חזרה. **מצופה:** גם באתר הראשון מבקשים מספר וקוד מחדש, ושום דבר מהביקור
    הקודם לא מופיע לפני הכניסה (הודעות שמורות, חשבונות) - כל מה שהיה שמור באתר הקודם נמחק במעבר.

**בדיקת עדכון (בטלפון אחד מספיק):**

11. מעלים לאתר גרסה עם מספר גרסה גבוה יותר (`docs/operations/RESIDENT_APP_HE.md` סעיף 5), ופותחים את האפליקציה מחדש פעמיים
    (בפעם הראשונה היא בודקת, בשנייה הכרטיס מוצג).
12. בדף הבית מופיע כרטיס "עדכון". לוחצים. בפעם הראשונה הטלפון מבקש לאשר לאפליקציה "התקנת אפליקציות לא מוכרות" - מאשרים
    ולוחצים שוב על העדכון. **מצופה:** מסך ההתקנה של המערכת, ואחרי האישור האפליקציה נפתחת בגרסה החדשה, בלי קוד חדש.
13. (לא חובה) בדיקת סירוב: מעלים קובץ שתיאורו לא תואם (למשל SHA-256 שגוי). **מצופה:** האתר לא מציע עדכון בכלל.

**מה לרשום לכל טלפון:** דגם, גרסת Android, אילו הודעות אזהרה הופיעו בשלבים 2-4 ובאיזה נוסח, ואם כל שלב "מצופה" התקיים
(כן / לא + צילום מסך כשלא). את התוצאות מעבירים לראש הצוות; הוא רושם אותן כאן ומעדכן את מצב הבדיקה.

## For the lead (registry; this row does not edit `management/*.json`)

- `TENANTS-ANDROID-2690`: status `REVIEW` (built; tests below), commit = the head of this branch, evidence = this note,
  `smplwise_vms/backend/tests/test_tenants_android_2690.py`, `mobile/android-shell/app/src/testResident/`,
  `mobile/android-shell/app/src/testOperator/`.
- `AT-TENANTS-ANDROID-2690-1`: the automated part (JVM tests of both flavors 74 / 74 and 91 / 91, the repository test 19 / 19, the
  Gradle build of the residents' debug package with its permissions checked, the refused residents' release builds) passed on the PC,
  see "Tests"; emulator run 2 found the M2 gap and emulator run 3 showed it closed (Gradle run 3: 87 / 87 and 91 / 91); the
  three-phone check and the runner build are NOT_RUN. Suggested status: `NOT_RUN` until the three-phone check, with the automated
  and emulator evidence attached.
- Deliverable "build of both flavors on the test server": NOT_RUN in this row (PC only).
- No migration; no change to `management/*.json` from this row.

## Merge notes (for other rows)

- **TENANTS-GATE-2690 / TENANTS-PAGE-2690 - the gate page's CSP is a dependency of the residents' app.** Keep `connect-src 'self'`
  and `script-src 'self'` (no `'unsafe-inline'`, no `'unsafe-eval'`, no other source), no `frame-src` / `worker-src` widening, and no
  wildcard / `ws:` / `wss:` / `https:` / `data:` source in `services/tickets/public_http.CSP`;
  `smplwise_vms/backend/tests/test_tenants_android_2690.py::test_the_gate_page_policy_keeps_every_connection_on_the_gate` fails
  otherwise. Nothing is missing today. Optional hardening, not required by this row: `X-DNS-Prefetch-Control: off`.
  **Seen on the emulator:** the redirect hop of an image request from an in-scope address is not seen by the app's request hook (it
  reached another place on a page without CSP); on a page with the gate's CSP, `img-src 'self'` stopped it. So the gate must keep
  `img-src 'self'` and never answer a gate address with a redirect off its own origin.
- **TENANTS-PAGE-2690 - a new bridge answer.** `verify()` and `session()` can answer `{"status": 0, "code": "credential_unsaved"}`
  when the phone could not store the credential; `bridgeAnswer` reads status 0 as "no connection", and a retry works (the app keeps
  the newest credential in memory). A message of its own is optional.
- **TENANTS-CR-2690 (`docs/security/TENANTS_RESIDENT_GATE.md`)** - record in section 9 ("Building link hand-off") / section 14 that
  every hand-off which binds the app, changes the kept link or moves it to another site is confirmed on a native dialog naming the
  full host, and that a move wipes the app's web data first and completes after a restart that deletes the WebView's whole data
  folder (review M1 fix 4; round 3); and the T6 contradiction about the app lock (owner decision: an opt-in lock before phase 1B, recommended by the
  lead, is on the owner's questions page).
