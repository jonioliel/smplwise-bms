Release APK staging folder (copied into the add-on image at /app/downloads).
SmplWiseArx.apk and SmplWiseArx.apk.json are placed here by scripts/stage_apk.py at release time and are NEVER committed.
SmplWiseResident.apk and SmplWiseResident.apk.json (the residents' app) are placed here by scripts/resident_package.py. They reach the
sites only when they are added by name to a release commit (docs/operations/RESIDENT_APP_HE.md, section 5); scripts/release_check.py
refuses them there unless they verify against the recorded certificate.
