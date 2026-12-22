# TENANTS-RESIDENT-KEY-2730 - the residents' release key and first package: everything but the key

| | |
|---|---|
| Branch | `pilot/TENANTS-RESIDENT-KEY-2730`, from `origin/pilot/TRAIN-2750` (`b23a74c6c`) |
| Scope | **Preparation only.** The owner has not approved making the signing key. No key was made, nothing under `secrets/` was opened, no package was published. Throwaway keys exist only inside pytest's temporary folders and are deleted by the test that made them |
| Migration | none |
| Screens | none changed |

## 1. What was already there, and what was missing

| Part | Before this row | This row |
|---|---|---|
| The server's rule | `services/tenants/app_release.py`: `RESIDENT_CERT_SHA256 = None`, so nothing is offered (`no_pin`); with a value, only a package whose one signer is that certificate (`cert_mismatch`, `signer_mismatch`, `debug_signed` otherwise) | unchanged; one end-to-end test added (the residents' route, the management's screen and an older file address, after the package is replaced by one with another certificate) |
| The build's rule | `checkResidentReleaseKey` in `app/build.gradle.kts`: no key = no release build; the pin `residentCertSha256`; refuses the SDK debug key and the operator app's key | unchanged; the pin is now recorded before the first build, so the one-time flag `-PresidentFirstRelease=true` is not needed |
| The app's rule | holds no fingerprint: `UpdateCheck` installs only a package with exactly the running app's signer (`UpdateCheckTest.theSignerMustBeExactlyTheRunningAppsCertificate`) | unchanged |
| The download page | `frontend/src/resident/download-page.ts` shows the version, the size and the SHA-256 only when the gate answers with an offer; the management sees why there is none | unchanged. The operator's sign-in page (`services/app_download.py`) never offers the residents' package, by design |
| Making the key | a `keytool` line in the guide; the password typed by hand | `scripts/resident_key.py create` |
| Checking and backing up | "keep two copies" | `check` and `backup`: the copy is opened, signs a probe and is compared with the recorded key |
| Recording the fingerprint | three hand edits | `record`: the three places at once, or none; a test holds them equal |
| Build, verification, placing | seven hand commands, a hand-written description file | `scripts/resident_package.py build --stage` |
| Reaching a site | **a gap**: every site builds the add-on from the public `addon` branch, and no app package may be tracked, so a finished package would have reached no site | `scripts/release_check.py` accepts exactly the two files of the residents' package, and only while they verify against the recorded key (section 4, question 1) |

## 2. The tools

### `scripts/resident_key.py`

- `create`: RSA 4096, a self-signed certificate of 10,000 days (`CN=SmplWise Residents, O=SmplWise`), PKCS#12 sealed with AES-256, a
  random password of 48 characters. Two files, `resident-release.p12` and `resident-release.env`, in `secrets/android` of the **main**
  checkout (a worktree has no `secrets/`), or in `--dir`. Each file is made empty, closed to every other user (Windows: inheritance
  removed, one entry for this user; elsewhere 0600), and only then written. The only value printed is the certificate's SHA-256.
  It refuses: an existing file of either name; a version that already records a fingerprint; a folder that git would track; a drive
  that cannot protect the files. A failure in the middle removes what this call made.
- `check`: opens the copy with the password beside it, signs a random probe and verifies it with the certificate, refuses the operator
  app's key, a debug key and an expired certificate, and says whether it is the recorded key.
- `backup --to`: copies both files and runs `check` on the copy. It never replaces a file that differs. On a drive without file
  permissions (most USB drives) it says so.
- `record`: writes the fingerprint into `app_release.py`, `gradle.properties` and the table of `docs/operations/RESIDENT_APP_HE.md`.
  It refuses to replace another recorded fingerprint.

Why Python and not `keytool`: the password never appears in a command line, and the tests run on a machine without a JDK.

### `scripts/resident_package.py`

- `build`: refuses before Gradle starts unless the key in the folder is the recorded one. Runs the app's unit tests and
  `assembleResidentRelease` offline. The password goes only into the environment of that one process and is masked in what is printed.
  An older built package is deleted first.
- `verify`: `apksigner` (v2 and v3, exactly one signer, the recorded certificate; not the debug key, not the operator app's), `aapt` (not
  debuggable, only the four known permissions), the version code and name in the package's own manifest, and then the server's own
  check on the package with its description file. A missing tool is a refusal; there is no flag to skip a check.
- `stage`: places the verified package and its description in `smplwise_vms/downloads/`. A version code that is not higher is refused.
- `clear`: removes both.

## 3. After the owner's approval: the one step that is left

On this PC, from a checkout of the version (`$py` = Python 3.12, `$venv` = the backend's Python):

```
& $py scripts/resident_key.py create
& $py scripts/resident_key.py backup --to E:\smplwise-resident-key     # twice, one drive each
& $py scripts/resident_key.py record
& $venv scripts/resident_package.py build --stage
```

Then the commit of the three recorded lines and - with the owner's approval to publish - of the two package files (`git add -f`).
Measured times are in section 5. The three-phone check of `docs/changes/TENANTS-ANDROID-2690.md` comes before the first residents.

## 4. Decisions taken here (for review)

1. **The package travels in the release tree.** The two files may be tracked, by exact path, only while they verify against the recorded
   certificate. The same route the owner approved for WisKey's signed package (WISKEY-BUNDLE-2631). It changes the earlier line "both
   files never enter Git" of the operations guide, so it is question 1 for the owner. Until someone adds the files by name nothing
   changes: they stay ignored.
2. **One password for the store and the key.** PKCS#12 as Java reads it does not support two.
3. **The password sits beside the key** in the same folder and on each USB drive. Splitting them would mean one more thing to lose; the
   guide says to lock the drives away. Question 2.
4. **The key is tied to no PC**: `backup --dir <drive> --to secrets/android` brings it back.

## 5. Tests

PC, unless said otherwise.

| Suite | Red (`bab5c58ca`, no scripts) | Green |
|---|---|---|
| `tests/test_resident_key_2730.py` | 49 tests: 2 failed, 44 errors, 2 passed (they pin what was already there: one fingerprint everywhere, another certificate is not offered), 1 skipped | 48 passed, 1 skipped (the real build, below) |
| `test_tenants_android_2690.py`, `test_stage_apk.py`, `test_gate_always_run.py`, `test_release_check.py` | - | 63 passed |
| Mutations of the three scripts (the check removed, one at a time, on a copy) | - | 13 of 13 caught |

**The real build, once, with a throwaway key** (`SW_RESIDENT_E2E=1`, `-k real_build`, through the heavy-job queue; JDK 17, build-tools 35.0.0, Gradle
8.11.1 offline, nothing downloaded): passed. `create`, the app's own tests (96, 0 failed, 1 skipped - the link case, as before),
`assembleResidentRelease`, `apksigner` (v2 and v3, one signer), `aapt`, the server's check, `stage`; the package is 1,666,573 bytes. The same package under
another recorded fingerprint: `cert_mismatch`. The password was not printed and is in no file under `app/build`. The key, the package
and the build folder were deleted. It is the first recorded time that the residents' release build ran to its end
(the runs of TENANTS-ANDROID-2690 stopped at the key check, as intended there).

`keytool` (JDK 17) opened a throwaway key made by `create`, with the same fingerprint.

Times on this PC under heavy load: `create` 7 s; `build --stage` under 12 minutes (the earlier debug builds
took 3 to 4).

NOT_RUN: the three-phone install check (needs the real package); `backup` on a real USB drive; the frontend unit tests of the download
page (its code did not change; `frontend/tests/unit-tenants-link-2690.spec.ts` covers "no offer, no download").

Test server (Linux, no gate running) at `bd5a76fb7`: 360 tests of the row and its neighbours - the row's file, `test_tenants_link_2690`,
`test_tenants_answers_a_2690`, `test_app_download`, `test_docs_config_consistency`, `test_stage_apk`, `test_release_check`,
`test_release_check_green_2560`, `test_gate_always_run`, `test_tenants_android_2690` - **358 passed, 2 skipped** (the opt-in build; one
in `test_app_download`, not of this row). No device and no site was touched.

## 6. Questions for the owner

1. **May the signed residents' package be part of the public add-on?** (a) recommended, prepared - yes, like WisKey's package; every site
   gets it with its normal update; (b) a separate download address (a GitHub release), which needs an outbound download by each site
   and its own checks (not built); (c) by hand at each site.
2. **Where is the password kept?** (a) recommended, prepared - beside the key, on two locked-away USB drives; (b) in the owner's
   password manager only, and the drives carry only the locked key: a found drive is useless, but losing the password loses the key.
3. **May the key be made now?** (a) recommended - yes, on this PC, with the two USB drives at hand; (b) wait until the three phones for
   the installation check are ready.

## Registry lines (for `management/*.json`; this row does not edit them)

`management/tasks.json`, row `TENANTS-RESIDENT-KEY-2730`: `status` stays `BACKLOG` (or `BLOCKED`), `blocker`: `the owner's approval to
make the signing key`. The preparation is delivered: `2026-12-21: branch pilot/TENANTS-RESIDENT-KEY-2730; tests bab5c58ca
first (red: 2 failed, 44 errors of 49), code 2f0922af9 and bd5a76fb7 (48 passed, 1 opt-in); the opt-in real build with a throwaway key
passed once on the PC; mutations 13 of 13. No key made, nothing published. Change note docs/changes/TENANTS-RESIDENT-KEY-2730.md.`

`management/test_catalog.json`, row `AT-TENANTS-RESIDENT-KEY-2730-1`: `status` `NOT_RUN` - the acceptance needs the real key and the first
package on the download page. Test file: `smplwise_vms/backend/tests/test_resident_key_2730.py`.
