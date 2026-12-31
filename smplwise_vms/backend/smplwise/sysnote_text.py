"""I18N-SYSNOTES-2630: the catalogue of system notes (namespace `note`, smplwise/sysnote.py). {name: (Hebrew, English)}.

The Hebrew of every entry is the literal (or the f-string's literal text) the code wrote before - so a Hebrew reader and every stored
row keep their bytes (tests/test_i18n_sysnotes_2630.py checks the old f-strings against these entries). The English is written by hand
with the words of the frontend's English catalogue (frontend/src/i18n/lang/en/i18n/msg/*.ts: the NVR change log, health, tickets).
`{name}` slots take data (a camera name, a number, an id) or another note (a word inside a sentence).
"""
from __future__ import annotations

NOTES: dict[str, tuple[str, str]] = {
    # ---------------------------------------------------------------- the NVR change log (nvr_changes.note)
    # routers/nvr_write.py
    "nvr.notify_on": ("הפעלת Notify Surveillance Center", "Turn on Notify Surveillance Center"),
    "nvr.notify_off": ("כיבוי Notify Surveillance Center", "Turn off Notify Surveillance Center"),
    "nvr.motion": ("זיהוי תנועה: {parts}", "Motion detection: {parts}"),
    "nvr.part.grid": ("רשת", "grid"),
    "nvr.part.sensitivity": ("רגישות {value}", "sensitivity {value}"),
    "nvr.part.enabled": ("הפעלה", "on / off"),
    "nvr.osd": ("OSD: {parts}", "OSD: {parts}"),
    "nvr.part.name": ("שם", "name"),
    "nvr.part.datetime": ("תאריך ושעה", "date and time"),
    "nvr.part.date_style": ("פורמט תאריך", "date format"),
    "nvr.part.time_style": ("פורמט שעה", "time format"),
    "nvr.part.weekday": ("יום בשבוע", "day of the week"),
    "nvr.arming": ("לוח זימון {type}: {count} טווחים", "{type} arming schedule: {count} ranges"),
    "nvr.type.VMD": ("זיהוי תנועה", "Motion detection"),
    "nvr.type.linedetection": ("חציית קו", "Line crossing"),
    "nvr.type.fielddetection": ("פריצה לאזור", "Intrusion"),
    "nvr.type.regionEntrance": ("כניסה לאזור", "Region entrance"),
    "nvr.type.regionExiting": ("יציאה מאזור", "Region exiting"),
    "nvr.record_schedule": ("לוח הקלטה: {parts}", "Recording schedule: {parts}"),
    "nvr.part.week": ("לוח שבועי", "weekly schedule"),
    "nvr.part.recording": ("הקלטה", "recording"),
    "nvr.part.schedule_on": ("לוח פעיל", "schedule on"),
    "nvr.smart_line": ("חציית קו: {count} קווים", "Line crossing: {count} lines"),
    "nvr.smart_field": ("פריצה לאזור: {count} אזורים", "Intrusion: {count} areas"),
    "nvr.enable_refused": ("{note} (ההפעלה נדחתה)", "{note} (turning it on was refused)"),
    # services/nvr_system.py
    "nvr.clock_sync": ("סנכרון השעון לשעון השרת", "Clock synced to the server's clock"),
    "nvr.clock_mode": ("מצב שעון: {mode}", "Clock mode: {mode}"),
    "nvr.ntp": ("שרת NTP: {host}", "NTP server: {host}"),
    "nvr.channel_name": ("שם ערוץ {channel}: {name}", "Channel {channel} name: {name}"),
    "nvr.output_unknown": ("הפעלת יציאה - לא ידוע, לבדוק במקום", "Output triggered - outcome unknown, check on site"),
    "nvr.output_failed": ("הפעלת יציאה", "Output trigger"),
    "nvr.output_pulse": ("הפעלת יציאה (pulse)", "Output trigger (pulse)"),
    "nvr.outcome_unknown": ("{note} - לא ידוע, לבדוק", "{note} - outcome unknown, check"),
    "nvr.smart_test": ("בדיקת SMART {kind}", "SMART test {kind}"),
    "nvr.restart": ("הפעלה מחדש", "Restart"),
    "nvr.restart_done": ("הפעלה מחדש של ה־NVR", "NVR restart"),
    # services/nvr_write.py, nvr_settings.py, nvr_batch.py, nvr_privacy.py (the undo of a change)
    "nvr.rollback": ("החזר של {id}", "Undo of {id}"),
    # services/nvr_settings.py (PROVISION-H265-PROFILES-2640): the NVR changed fields nobody asked for (e.g. the bitrate on a codec switch)
    "nvr.device_changed": ("ה־NVR שינה גם ערכים שלא התבקשו; הביטול ינסה להחזיר גם אותם", "The NVR also changed values that were not asked for; the undo tries to put them back too"),
    "nvr.device_changed_after": ("{note} · ה־NVR שינה גם ערכים שלא התבקשו", "{note} · the NVR also changed values that were not asked for"),
    "nvr.rollback_rest": ("החזר של {id}: השלמת הערכים שה־NVR שינה", "Undo of {id}: completing the values the NVR changed"),
    "nvr.rollback_remaining": ("החזר של {id}: הערכים הנותרים, באישור המפעיל", "Undo of {id}: the remaining values, confirmed by the operator"),
    "nvr.not_restored": ("ערכים שאי אפשר להחזיר נשארו כפי שהם", "Values that cannot be put back were left as they are"),
    "nvr.not_restored_after": ("{note} · ערכים שאי אפשר להחזיר נשארו כפי שהם", "{note} · values that cannot be put back were left as they are"),
    "nvr.unclear_changed": ("בזמן כתיבה שתוצאתה לא ברורה השתנו גם ערכים שלא התבקשו - לא אושר שהשינוי שלנו; הביטול לא מחזיר אותם בלי אישור",
                            "Values that were not asked for changed during a write with an unclear outcome - not confirmed as ours; the undo does not put them back without confirmation"),
    "nvr.unclear_changed_after": ("{note} · השתנו גם ערכים שלא התבקשו (לא אושר שזה שלנו)", "{note} · values that were not asked for changed too (not confirmed as ours)"),
    "nvr.left_as_is": ("בוטל חלקית והושאר כפי שהוא, באישור המפעיל", "Partly undone and left as it is, confirmed by the operator"),
    "nvr.left_as_is_after": ("{note} · בוטל חלקית והושאר כפי שהוא, באישור המפעיל", "{note} · partly undone and left as it is, confirmed by the operator"),
    # services/nvr_privacy.py
    "nvr.privacy": ("מסכת פרטיות: {state} · {count} אזורים", "Privacy mask: {state} · {count} areas"),
    "nvr.privacy.on": ("פעילה", "on"),
    "nvr.privacy.off": ("כבויה", "off"),
    # services/camera_reboot.py
    "nvr.camera_restart": ("הפעלה מחדש של מצלמה בערוץ {channel}", "Camera restart on channel {channel}"),

    # ---------------------------------------------------------------- automatic notes on a ticket (ticket_events.body, actor "system")
    # services/tickets/intake.py
    "ticket.intake_review": ("נפתחה מפנייה בטקסט חופשי (וואטסאפ) - לבדיקה", "Opened from a free-text message (WhatsApp) - to review"),
    # services/maintenance/reminders.py
    "ticket.maint_source": ("נפתח אוטומטית מתוכנית אחזקה.", "Opened automatically from a maintenance plan."),
    "ticket.maint_again": ("תזכורת נוספת מתוכנית האחזקה.", "Another reminder from the maintenance plan."),
    # services/scenarios.py (`text` is the scenario's own text - data)
    "ticket.scenario_source": ("נפתח על ידי התרחיש \"{name}\" (זהות שירות {identity}).\n{text}",
                               "Opened by the scenario \"{name}\" (service identity {identity}).\n{text}"),
    "ticket.scenario_again": ("התרחיש הופעל שוב בזמן שהבקשה פתוחה.", "The scenario ran again while the request is open."),
    # services/self_heal.py (SELF-HEAL-2660; `name` is the camera's name - data, `since` a local date and time)
    "ticket.self_heal_title": ("מצלמה לא חזרה אחרי אתחול אוטומטי: {name}", "Camera did not come back after an automatic restart: {name}"),
    "ticket.self_heal_source": ("נפתח אוטומטית: אתחול אוטומטי של מצלמה לא עזר.", "Opened automatically: an automatic camera restart did not help."),
    "ticket.self_heal_attempts": ("המערכת הפעילה מחדש את המצלמה \"{name}\" {n} פעמים והיא עדיין לא עונה למקליט. לא זמינה מאז {since}.",
                                  "The system restarted the camera \"{name}\" {n} times and it still does not answer the recorder. Unavailable since {since}."),
    "ticket.self_heal_daily_cap": ("המצלמה \"{name}\" נפלה שוב. המערכת כבר הפעילה אותה מחדש {n} פעמים ב־24 השעות האחרונות ולכן לא ניסתה שוב. לא זמינה מאז {since}.",
                                   "The camera \"{name}\" went down again. The system already restarted it {n} times in the last 24 hours, so it did not try again. Unavailable since {since}."),
    "ticket.self_heal_refused": ("המקליט דחה את פקודת ההפעלה מחדש של המצלמה \"{name}\" ({n} ב־24 השעות האחרונות). לא זמינה מאז {since}.",
                                 "The recorder refused the restart command for the camera \"{name}\" ({n} in the last 24 hours). Unavailable since {since}."),
    "ticket.self_heal_back": ("המצלמה \"{name}\" חזרה לענות למקליט.", "The camera \"{name}\" answers the recorder again."),

    # ---------------------------------------------------------------- plans and maps
    # routers/plans.py (plan_versions.notes of a restored version)
    "plan.restored": ("שחזור של גרסה שפורסמה ב־{at}", "Restore of the version published on {at}"),
    # services/geometry_store.py, services/plan_geometry.py (the structure's uncertainty notes, stored in the geometry document)
    "geometry.copied_other_drawing": ("המבנה הועתק מגרסה עם שרטוט אחר, בלי יישור — בדוק מיקומים.",
                                      "The structure was copied from a version with another drawing, without alignment - check the positions."),
    "geometry.moved_crop": ("המבנה הועבר מגרסה עם חיתוך אחר; נקודות שמחוץ לחיתוך הוצמדו לשוליים.",
                            "The structure was moved from a version with another crop; points outside the crop were snapped to the edges."),
    "geometry.arc_to_polyline": ("קיר מעוגל שהחיתוך החדש חוצה הומר לקו שבור.",
                                 "A curved wall that the new crop cuts through was turned into a polyline."),
    "geometry.dropped_one": ("פריט אחד שמחוץ לחיתוך החדש הושמט.", "One item outside the new crop was left out."),
    "geometry.dropped": ("{count} פריטים שמחוץ לחיתוך החדש הושמטו.", "{count} items outside the new crop were left out."),
    # routers/cases.py (the proposed route case: case_items.note of its starting event and of each camera's clip)
    "case.route_origin": ("נקודת המוצא של המסלול המוצע", "The starting point of the proposed route"),
    "case.route_hypothesis": ("השערת מסלול · {relation} · מ{camera} — לא זיהוי של אותו אדם או רכב",
                              "Route hypothesis · {relation} · from {camera} - not an identification of the same person or vehicle"),
    # the relation words (= services/correlation.RELATION_LABEL / CONNECTOR_KIND_LABEL)
    "case.relation.same_zone": ("אותו חדר", "same room"),
    "case.relation.adjacent_zone": ("חדר סמוך", "adjacent room"),
    "case.relation.nearby": ("בקרבת מקום", "nearby"),
    "case.relation.via": ("{kind} {arrow} {floor}", "{kind} {arrow} {floor}"),
    "case.connector.stairs": ("מדרגות", "stairs"),
    "case.connector.elevator": ("מעלית", "elevator"),
    "case.connector.ramp": ("רמפה", "ramp"),
    "case.connector.corridor": ("מעבר", "passage"),
    "case.connector.ladder": ("סולם", "ladder"),
    # I18N-FOLLOWUP-2632: the fourth relation word (= RELATION_LABEL["via_connector"]); a route's own via label is `case.relation.via`
    "case.relation.via_connector": ("דרך מעבר קומה", "via a change of floor"),

    # ---------------------------------------------------------------- health texts inside a bell notification (params name / detail)
    # services/notify_sources.HEALTH_ITEMS (system.health), the backup and recorder items
    "health.ha": ("תשתית המערכת מנותקת", "The system infrastructure is disconnected"),
    "health.ha_blind": ("אין קשר לגלאי הבטיחות, ולכן לא תגיע התראה על עשן, גז או מים", "The safety detectors are not connected, so an alert of smoke, gas or water will not arrive"),
    "health.go2rtc": ("שירות הווידאו לא מסתנכרן", "The video service is not syncing"),
    "health.discovery": ("גילוי המצלמות נכשל", "Camera discovery failed"),
    "health.thumbnails": ("תמונות האירועים אינן נוצרות", "Event images are not being created"),
    "health.video_service": ("שירות הווידאו לא זמין", "The video service is unavailable"),
    "health.nvr_push": ("לא מתקבלים אירועים מהמקליט", "No events are arriving from the recorder"),
    "health.nvr_api": ("המקליט לא עונה לשאילתות", "The recorder does not answer queries"),
    "health.video_found": (" · שירותי וידאו שנמצאו: {list} — אפשר לבחור בהגדרות › וידאו ומדיה › שירות וידאו",
                           " · video services found: {list} - you can choose one in Settings › Video and media › Video service"),
    "health.video_found_item": ("{name} ({state})", "{name} ({state})"),
    "health.video_state.started": ("פועל", "running"),
    "health.video_state.stopped": ("כבוי", "stopped"),
    "health.video_state.unknown": ("מצב לא ידוע", "state unknown"),
    "health.storage": ("המקום הפנוי באחסון של המערכת נגמר או הולך להיגמר", "The system storage is out of free space, or about to be"),
    "health.backup_old": ("הגיבוי האחרון ישן מיומיים", "The last backup is more than two days old"),
    "health.backup_no_space": ("אין מספיק מקום בדיסק", "There is not enough space on the disk"),
    "health.backup_without_energy": ("בגיבוי האחרון חסרות מדידות חשמל", "The last backup is missing electricity measurements"),
    "health.backup_without_water": ("בגיבוי האחרון חסרות מדידות מים", "The last backup is missing water measurements"),
    "health.backup_without_energy_water": ("בגיבוי האחרון חסרות מדידות חשמל ומים", "The last backup is missing electricity and water measurements"),
    "health.backup_none": ("אין גיבוי של הפרויקט", "There is no backup of the project"),
    "health.the_recorder": ("המקליט", "The recorder"),
    # services/notify_sources.storage_tick (nvr.storage) and services/notify_email (notify.channel)
    "health.storage_full": ("הדיסק במקליט מלא", "The recorder's disk is full"),
    "health.storage_disk_error": ("תקלה בדיסק במקליט", "A disk fault in the recorder"),
    "health.storage_fault": ("תקלת אחסון במקליט", "A storage fault in the recorder"),
    "health.mail_out": ("דואר יוצא", "Outgoing mail"),
    # services/notify_mail_people.py (notify.mail_people): how many addresses, never which. With the end of the sentence at most 180 characters
    "mail.less": ("כתובת של משתמש מקבלת מעכשיו רק מה שפתוח לו. מספר הכתובות שיקבלו פחות: {less}.",
                  "The address of a user now gets only what is open to that user. Addresses that get less: {less}."),
    "mail.nobodys": ("מספר הכתובות שלא שייכות לאף משתמש, וממשיכות לקבל את כל ההתראות: {nobodys}. כדאי לבדוק שהן עדיין נכונות.",
                     "Addresses of no user, which still get every notification: {nobodys}. Check that they are still right."),
    "mail.both": ("כתובת של משתמש מקבלת רק מה שפתוח לו. יקבלו פחות: {less}. לא שייכות לאף משתמש, וממשיכות לקבל הכול: {nobodys}. כדאי לבדוק שהן עדיין נכונות.",
                  "A user's address now gets only what is open to the user. Getting less: {less}. Of no user, still getting everything: {nobodys}. Check them."),
    "health.mail_no_address": ("בדואר היוצא לא נשארה כתובת לשליחה", "The outgoing mail has no address left to send to"),
    "health.mail_waiting": ("כתובות בדואר היוצא שמחכות לאישור ולא מקבלות התראות: {n}", "Outgoing mail addresses that wait for approval and get no notifications: {n}"),
    # services/recorder_health.py (recorder.* notifications: the detail)
    # RECORDER-DOWN-2641: the one verdict on a recorder that does not answer (services/recorder_health.silence_word)
    "recorder.err.api_ok": ("לא עונה לשאילתות, אבל הווידאו החי שלו נבדק ופועל; לא ידוע אם הוא מקליט",
                            "Does not answer queries, but its live video was checked and plays; it is not known whether it is recording"),
    "recorder.err.api_unknown": ("אין תקשורת, ולא ידוע אם הווידאו שלו פועל", "No communication, and it is not known whether its video works"),
    "recorder.err.down": ("אין תקשורת ואין ממנו וידאו חי; ייתכן שהוא לא מקליט. יש לבדוק באתר את החשמל ואת הרשת",
                          "No communication and no live video; it may not be recording. Check its power and network on site"),
    "recorder.err.source_unavailable": ("אין תקשורת", "No communication"),
    "recorder.err.timeout": ("אין תשובה בזמן", "No answer in time"),
    "recorder.err.source_forbidden": ("פרטי הגישה נדחו", "The credentials were refused"),
    "recorder.err.tls_pin_mismatch": ("תעודת המקליט השתנתה", "The recorder's certificate changed"),
    "recorder.err.tls_pin_missing": ("לא נשמרה תעודה למקליט", "No certificate was saved for the recorder"),
    "recorder.err.vendor_not_supported": ("סוג המקליט אינו נתמך", "This recorder type is not supported"),
    "recorder.err.recorder_unavailable": ("המקליט אינו מחובר", "The recorder is not connected"),
    "recorder.err.no_answer": ("אין תשובה", "No answer"),
    "recorder.err.forbidden_fix": ("פרטי הגישה נדחו - יש לעדכן שם משתמש וסיסמה בהגדרות › חיבורים",
                                   "The credentials were refused - update the user name and password in Settings › Connections"),
    "recorder.latency": ("זמן תגובה {ms} מ״ש", "Response time {ms} ms"),
    "recorder.no_disk": ("אין דיסק במקליט", "There is no disk in the recorder"),
    "recorder.disk": ("דיסק {ref}: {state}", "Disk {ref}: {state}"),
    "recorder.disk.ok": ("תקין", "healthy"),
    "recorder.disk.read_only": ("לקריאה בלבד", "read-only"),
    "recorder.disk.locked": ("נעול", "locked"),
    "recorder.disk.unformatted": ("לא מאותחל", "not formatted"),
    "recorder.disk.formatting": ("באתחול", "formatting"),
    "recorder.disk.error": ("תקלה", "fault"),
    "recorder.disk.missing": ("אין דיסק", "no disk"),
    "recorder.disk.unknown": ("לא ידוע", "unknown"),
    "recorder.disk_alarm": ("המקליט מדווח על תקלת דיסק", "The recorder reports a disk fault"),
    "recorder.fill_days": ("יתמלא בעוד כ־{days} ימים", "Full in about {days} days"),
    "recorder.filling": ("מתמלא", "Filling up"),
    "recorder.record_fault": ("תקלת הקלטה", "Recording fault"),
    "recorder.not_recording": ("לא מקליט יותר מ־{minutes} דקות", "Not recording for more than {minutes} minutes"),
    "recorder.clock_ahead": ("מקדים ב־{seconds} שניות", "{seconds} seconds ahead"),
    "recorder.clock_behind": ("מאחר ב־{seconds} שניות", "{seconds} seconds behind"),
    "recorder.cert_expired": ("התעודה פגה", "The certificate has expired"),
    "recorder.cert_days": ("פגה בעוד {days} ימים", "Expires in {days} days"),
    # services/notify_sensors.py (device.battery_low detail of a binary battery sensor)
    "sensor.battery_low": ("נמוכה", "low"),
    # services/recording_proof.py (recording.proof notifications: the detail) - RECORDING-PROOF-2640
    "recproof.gap": ("חור בהקלטה ב־{day}: הארוך {longest} ({n} חורים)", "Recording gap on {day}: the longest {longest} ({n} gaps)"),
    "recproof.nothing": ("לא הוקלט דבר ב־{day}", "Nothing was recorded on {day}"),
    "recproof.below": ("נשמרים {days} ימים מתוך {target} הנדרשים", "{days} days kept of the {target} required"),  # rows of 2.64.0
    # PROOF-FIX-2641: one alert of the recorder
    "recproof.recorder": ("המקליט", "The recorder"),
    "recproof.rec_below": ("{n} מצלמות מתחת ליעד ימי השמירה: הנמוכה ביותר {camera}, {days} ימים מתוך {target}",
                           "{n} cameras keep fewer days than required: the lowest is {camera}, {days} days of {target}"),
    "recproof.rec_below_one": ("{camera}: נשמרים {days} ימים מתוך {target} הנדרשים", "{camera}: {days} days kept of the {target} required"),
    "recproof.rec_gap": ("אותו חור בהקלטה ב־{n} מצלמות ב־{day}: {longest}", "The same recording gap on {n} cameras on {day}: {longest}"),
    "recproof.rec_gaps": ("חורים בהקלטה ב־{n} מצלמות ב־{day}: הארוך {longest}", "Recording gaps on {n} cameras on {day}: the longest {longest}"),
    "recproof.rec_nothing": ("לא הוקלט דבר ב־{n} מצלמות ב־{day}", "Nothing was recorded on {n} cameras on {day}"),
    "recproof.hm": ("{h} שע׳ ו־{m} דק׳", "{h} h {m} min"),
    "recproof.m": ("{m} דק׳", "{m} min"),
    # CAMERA-DENY-REST-2790 (services/notify_shared.py): a message about several cameras, some of them closed to its reader
    "cameras.more_one": ("{text}, ועוד מצלמה שאינה פתוחה לך", "{text}, and one more camera that is not open to you"),
    "cameras.more": ("{text}, ועוד {n} מצלמות שאינן פתוחות לך", "{text}, and {n} more cameras that are not open to you"),
    # METER-CONTROL-SERVER-2780 (services/meter_alerts.py): the detail of a meter's alert
    "meters.silent": ("אין קריאה כבר {minutes} דק׳", "no reading for {minutes} min"),
    "meters.silent_unit": ("הקריאות מגיעות ביחידה {unit} ולא נספרות, כבר {minutes} דק׳", "the readings come in {unit} and are not counted, for {minutes} min"),
    "meters.voltage": ("{value} וולט, מחוץ לגבול של {limit}", "{value} V, outside the limit of {limit}"),
    "meters.voltage_phase": ("{value} וולט בפאזה {slot}, מחוץ לגבול של {limit}", "{value} V on phase {slot}, outside the limit of {limit}"),
    "meters.spread": ("הפרש של {value}% בין הפאזות, מעל {limit}%", "{value}% between the phases, above {limit}%"),
    "meters.pf": ("מקדם הספק {value}, מתחת ל־{limit}", "power factor {value}, below {limit}"),
    "meters.gap": ("הפרש של {value}% מול המונים שהוא מזין, מעל {limit}%", "{value}% off the sum of the meters it feeds, above {limit}%"),
    "meters.gap_missing": ("הפרש של {value}% מול המונים שהוא מזין, מעל {limit}%, כולל {n} בלי קריאה", "{value}% off the sum of the meters it feeds, above {limit}%, including {n} without a reading"),
    "meters.never": ("המונה עומד על 0 ואין עומס, כדאי לבדוק את החיווט", "the counter is at 0 and there is no load, the wiring is worth a check"),
    "meters.many": ("{n} מונים", "{n} meters"),
    "meters.names_more": ("{names} ועוד {more}", "{names} and {more} more"),

    # ---------------------------------------------------------------- PAY-DETAILS-CONFIRM-2800: what changed (services/energy_notify.pay_details_changed)
    "pay.changed": ("השתנה: {what}", "Changed: {what}"),
    "pay.payee": ("למי משלמים", "whom to pay"),
    "pay.bank": ("הבנק", "bank"),
    "pay.branch": ("הסניף", "branch"),
    "pay.account": ("חשבון הבנק", "bank account"),
    "pay.link": ("הקישור לתשלום", "payment link"),
    "pay.text": ("ההסבר החופשי", "free text"),
    "pay.footer_note": ("ההערה הקבועה בתחתית החשבון", "fixed note at the bottom of the bill"),
    "pay.restored": ("השינוי הגיע בשחזור של גיבוי", "The change came with a restored backup"),
    "pay.not_told_any_more": ("לא תישלח יותר הודעה על שינוי של פרטי התשלום", "Changes of the payment details are no longer reported"),

    # ---------------------------------------------------------------- I18N-FOLLOWUP-2632: the other words inside a bell notification's params
    # services/notify_sources.py: the values the bell's own templates take (name / place / detail / channel). A name a person gave (a
    # scene, a schedule, an automation, a station, a place) is data; these are the words the server puts there itself.
    # a scene that did not run (bulk.partial, services/notify_sources.ha_action_failures)
    "bell.scene": ("סצנה · {name}", "Scene · {name}"),
    "bell.scene_not_confirmed": ("ההפעלה לא אושרה", "The activation was not confirmed"),
    "bell.scene_failed": ("ההפעלה נכשלה", "The activation failed"),
    # a sensitive schedule's run (schedule.not_confirmed)
    "bell.schedule": ("תזמון", "Schedule"),
    "bell.run_not_confirmed": ("הריצה לא אושרה במלואה", "The run was not fully confirmed"),
    "bell.run_skipped": ("הריצה דולגה: התקן לא זמין", "The run was skipped: the device is unavailable"),
    # a schedule on a place (SCHEDULE-AREA-TARGET-2850): why it did not run (schedule.not_confirmed), and that part of the place was left (schedule.partial)
    "bell.place_gone": ("המקום של התזמון נמחק. בחרו מקום אחר בעריכת התזמון", "The place of the schedule was deleted. Choose another place when editing it"),
    "bell.place_refused": ("מי שבחר את המקום כבר לא יכול להפעיל בו התקנים. שמרו את המקום מחדש בעריכת התזמון", "Whoever chose the place can no longer operate its devices. Save the place again when editing the schedule"),
    "bell.place_no_bridge": ("רכיב החיבור אינו מחובר", "The connection component is not connected"),
    "bell.place_too_many": ("יש במקום יותר התקנים ממה שתזמון אחד יכול להפעיל", "The place has more devices than one schedule can operate"),
    "bell.place_busy": ("פעולה אחרת רצה באותו זמן על התקנים במקום", "Another action was running on devices of the place at the same time"),
    "bell.place_late": ("עברו יותר מ־10 דקות משעת התזמון, ולכן הוא דולג", "More than 10 minutes had passed since its time, so it was skipped"),
    "bell.place_away": ("המערכת הייתה מנותקת מ־{since} עד {until}, ולכן התזמון דולג. ייתכן שגם תזמונים אחרים לא פעלו בזמן הזה",
                        "The system was disconnected from {since} to {until}, so it was skipped. Other schedules may not have run in that time either"),
    "bell.place_unsure": ("התזמון החד־פעמי נמחק או כובה בזמן שהמערכת הייתה מנותקת, ולכן הוא לא בוצע",
                          "The schedule that runs once was deleted or turned off while the system was disconnected, so it was not done"),
    "bell.place_unknown": ("המקום של התזמון לא נמצא במערכת, ולכן הוא לא מפעיל כלום. מחקו אותו וצרו תזמון חדש",
                           "The place of the schedule is not in the system, so it does nothing. Delete it and create a new schedule"),
    "bell.place_not_sent": ("{bad} מתוך {total} התקנים לא קיבלו את הפקודה", "{bad} of {total} devices did not get the command"),
    "bell.place_part": ("מי שבחר את המקום כבר לא יכול להפעיל חלק מההתקנים בו. התזמון ממשיך על השאר", "Whoever chose the place can no longer operate some of its devices. The schedule goes on with the rest"),
    "bell.place_part_gone": ("המקום {gone} נמחק. התזמון ממשיך בשאר המקומות", "The place {gone} was deleted. The schedule goes on with the other places"),
    # a camera the automatic restart did not bring back (camera.self_heal, services/self_heal.py)
    "bell.self_heal_attempts": ("{n} הפעלות מחדש אוטומטיות לא החזירו אותה", "{n} automatic restarts did not bring it back"),
    "bell.self_heal_daily_cap": ("נפלה שוב אחרי {n} הפעלות מחדש אוטומטיות ב־24 שעות", "went down again after {n} automatic restarts in 24 hours"),
    "bell.self_heal_refused": ("המקליט דחה את פקודת ההפעלה מחדש", "the recorder refused the restart command"),
    # an automation's run (automation.failed / automation.notify; the details come from services/automation_runs._announce, `step` is
    # the step's own sentence - data)
    "bell.automation": ("אוטומציה", "Automation"),
    "bell.step_not_completed": ("הצעד \"{step}\" לא הושלם", "The step \"{step}\" did not complete"),
    "bell.run_error": ("הריצה נעצרה בשגיאה", "The run stopped with an error"),
    # a bulk device action's result (bulk.partial, on_bulk_finished): the action's label (= services/device_bulk.KIND_LABELS) and the count
    "bell.action": ("פעולה", "Action"),
    "bell.not_confirmed_of": ("{bad} מתוך {total} לא אושרו", "{bad} of {total} were not confirmed"),
    "bell.bulk.lights_off": ("כיבוי תאורה", "Turn off the lights"),
    "bell.bulk.covers_close": ("סגירת תריסים", "Close the blinds"),
    "bell.bulk.covers_open": ("פתיחת תריסים", "Open the blinds"),
    "bell.bulk.covers_stop": ("עצירת תריסים", "Stop the blinds"),
    "bell.bulk.covers_position": ("מיקום תריסים", "Blinds position"),
    "bell.bulk.climate_off": ("כיבוי מיזוג", "Turn off the air conditioning"),
    "bell.bulk.heating_off": ("כיבוי חימום", "Turn off the heating"),
    "bell.bulk.screens_off": ("כיבוי מסכים", "Turn off screens"),
    "bell.bulk.all_off": ("כיבוי הכל", "Turn everything off"),
    "bell.bulk.switches_off": ("כיבוי מתגים", "Turn off switches"),
    "bell.bulk.switches_on": ("הדלקת מתגים", "Turn on switches"),
    "bell.bulk.lights_on": ("הדלקת תאורה", "Turn on the lights"),
    "bell.bulk.screens_on": ("הדלקת מסכים", "Turn on screens"),
    "bell.bulk.group_join": ("צירוף רמקולים לקבוצה", "Add speakers to a group"),
    "bell.bulk.group_leave": ("הוצאת רמקולים מקבוצה", "Remove speakers from a group"),
    "bell.bulk.group_volume": ("עוצמה לקבוצה", "Group volume"),
    "bell.bulk.players_pause": ("עצירת מוזיקה", "Stop the music"),
    "bell.bulk.schedule_off": ("כיבוי לפי תזמון", "Turn off by schedule"),
    "bell.bulk.schedule_on": ("הדלקה לפי תזמון", "Turn on by schedule"),
    # security: a code lockout (security.lockout), a sign-in from a device the browser does not name (security.new_signin)
    "bell.alarm_code": ("קוד אזעקה", "Alarm code"),
    "bell.alarm": ("אזעקה", "Alarm"),
    "bell.unknown_device": ("מכשיר לא מזוהה", "Unknown device"),
    # a ringing WisKey station without a name (door.ring: "Someone is ringing at {name}.")
    "bell.station": ("העמדה", "the station"),
    # an administrator's reset of a user's factors (security.second_factor_reset_by_admin {channel} = CHANNEL_NAMES_HE) and an added
    # factor (security.second_factor_added {name} = FACTOR_NAMES_HE)
    "bell.channel.remote": ("מרחוק", "remotely"),
    "bell.channel.local": ("מהרשת המקומית", "from the local network"),
    "bell.factor.totp": ("אפליקציית אימות", "Authenticator app"),
    "bell.factor.passkey": ("מפתח גישה", "Passkey"),

    # ---------------------------------------------------------------- I18N-FOLLOWUP-2632: the in-app notices about a user's work mobile
    # services/tickets/phone_verify._tell_marked and staff_links.tell_user (`ticket.staff_mobile`, whose templates are "{title}" /
    # "{body}"): the title and the body, made through the tickets module's display-name layer (services/tickets/access.note). The English
    # uses the frontend's words ("Mobile number for work links", "My account").
    "mobile.marked_title": ("מנהל אישר את הנייד שלך לקישורי עבודה", "An administrator confirmed your mobile number for work links"),
    "mobile.marked_body": ("אם זה לא המספר שלך, בטלו את האישור בתפריט החשבון שלי.",
                           "If this is not your number, cancel the confirmation in the My account menu."),
    "mobile.changed_title": ("הנייד שלך לקישורי עבודה עודכן", "Your mobile number for work links was updated"),
    "mobile.changed_body": ("מנהל עדכן את הנייד שלך לקישורי עבודה בוואטסאפ. בדקו ואשרו אותו בתפריט החשבון שלי; עד האישור לא יישלחו קישורים.",
                            "An administrator updated your mobile number for WhatsApp work links. Check and confirm it in the My account menu; "
                            "no links are sent until it is confirmed."),

    # ---------------------------------------------------------------- the off-machine backup copy (backup.offbox_failed: the detail)
    # services/offbox_runtime.REASON_HE
    "offbox.auth_failed": ("הפרטים לכניסה נדחו", "The sign-in details were refused"),
    "offbox.host_key_mismatch": ("מפתח השרת לא תואם למפתח השמור", "The server key does not match the saved key"),
    "offbox.bucket_missing": ("הדלי לא קיים", "The bucket does not exist"),
    "offbox.destination_unavailable": ("היעד לא זמין", "The destination is unavailable"),
    "offbox.permission_denied": ("אין הרשאת כתיבה ביעד", "No permission to write at the destination"),
    "offbox.verify_hash_mismatch": ("העותק שהועלה לא תואם", "The uploaded copy does not match"),
    "offbox.verify_plain_mismatch": ("העותק שהועלה לא נפתח כמו המקור", "The uploaded copy does not open like the original"),
    "offbox.credential_missing": ("חסרים פרטי גישה", "Access details are missing"),
    "offbox.archive_missing": ("אין גיבוי להעלאה", "There is no backup to upload"),
    "offbox.transport_not_available": ("רכיב ההעברה לא מותקן", "The transfer component is not installed"),
    "offbox.quota_exceeded": ("אין מספיק מקום פנוי ב־Google Drive", "There is not enough free space in Google Drive"),
    "offbox.rate_limited": ("Google Drive מגביל כרגע את קצב הבקשות; ננסה שוב בגיבוי הבא",
                            "Google Drive is limiting the request rate right now; it will be tried again at the next backup"),
    "offbox.gdrive_reconnect_required": ("החיבור ל־Google Drive פג או בוטל; יש לחבר מחדש",
                                         "The connection to Google Drive expired or was revoked; connect it again"),
    "offbox.gdrive_not_connected": ("לא חובר חשבון Google", "No Google account is connected"),
    "offbox.gdrive_client_invalid": ("Google דחה את פרטי הלקוח (Client ID / Secret)", "Google refused the client details (Client ID / Secret)"),
    "offbox.gdrive_client_missing": ("חסרים פרטי הלקוח של Google", "The Google client details are missing"),
    "offbox.gdrive_scope_refused": ("Google לא אישר גישה לתיקיית הגיבוי", "Google did not allow access to the backup folder"),
    "offbox.gdrive_client_type": ("סוג הלקוח ב־Google שגוי (צריך TVs and Limited Input devices)",
                                  "The Google client type is wrong (it must be TVs and Limited Input devices)"),
    "offbox.gdrive_client_not_found": ("Google לא מכיר את מזהה הלקוח", "Google does not know the client ID"),
    "offbox.gdrive_consent_not_configured": ("מסך ההסכמה לא הוגדר בפרויקט ב־Google Cloud", "The consent screen is not set up in the Google Cloud project"),
    "offbox.gdrive_api_disabled": ("Google Drive API לא הופעל בפרויקט ב־Google Cloud", "The Google Drive API is not enabled in the Google Cloud project"),
    "offbox.remote_error": ("תשובה לא צפויה מהיעד", "An unexpected answer from the destination"),
    "offbox.transfer_error": ("שגיאה בהעברה", "Transfer error"),

    # ---------------------------------------------------------------- a door opening's answer (I18N-SYSNOTES-2631; computed per request, not stored)
    # services/intercom_sync.RELEASE_NOTES (AKUVOX-UNLOCK-2621): the release route's `note` by level; the signed transport's note is
    # `received`. None says the door opened (the frontend's words: i18n/lang/en/i18n/wiskey-stations.ts, msg/wiskey.ts).
    "door.release_received": ("WisKey קיבל את הפקודה. זה אינו אישור שהדלת נפתחה בפועל.",
                              "WisKey received the command. This is not a confirmation that the door actually opened."),
    "door.release_accepted": ("הפקודה התקבלה בעמדה. זה אינו אישור שהדלת נפתחה בפועל.",
                              "The station accepted the command. This is not a confirmation that the door actually opened."),
    "door.release_completed": ("הפקודה התקבלה בעמדה והושלמה: מצב הממסר נקרא לפני הפעימה ואחריה, והממסר חזר למצבו ההתחלתי. זה אינו אישור שהדלת נפתחה בפועל.",
                               "The station accepted the command and it completed: the relay state was read before and after the pulse, and the relay "
                               "returned to its initial state. This is not a confirmation that the door actually opened."),
    # REVIEW-FIXES-2631 (review 2630 M1): the station acknowledged the release, but its relay did not read back at rest
    "door.relay_not_restored": ("הפקודה התקבלה בעמדה, אך הממסר לא נקרא שוב במצב מנוחה: בדקו שהדלת נעולה. זה אינו אישור שהדלת נפתחה בפועל.",
                                "The station accepted the command, but the relay did not read back at rest: check that the door is locked. "
                                "This is not a confirmation that the door actually opened."),
    # routers/access_control_door.open_from_tile: the devices tile's answer
    "door.tile_sent": ("נשלח. זה אינו אישור שהדלת נפתחה בפועל.", "Sent. This is not a confirmation that the door actually opened."),

    # ---------------------------------------------------------------- a bill's notes (I18N-SYSNOTES-2631): `notes[].text_he` of a bill's snapshot
    # services/energy_billing.py (the electricity bill, its time-of-use part, and the notes it shares with the water bill),
    # services/water_billing.py. The sealed snapshot keeps the Hebrew in `text_he` (the bill paper and the PDF print it) and the note's
    # key + params in `text_i18n`; the bill's answer and the account status give `text` in the reader's language. The English uses the
    # words of the frontend's electricity catalogue (i18n/lang/en/...: "usage", "spread over time", "kWh").
    "bill.opening_unknown": ("קריאת הפתיחה של המונה {name} לא נקלטה. מנהל יכול להזין אותה ידנית; עד אז החשבון כולל רק צריכה שנמדדה.",
                             "The opening reading of meter {name} was not captured. An administrator can enter it manually; until then the bill "
                             "includes only measured usage."),
    "bill.opening_first_reading": ("קריאת הפתיחה של המונה {name} היא הקריאה הראשונה שנקלטה במערכת, ב-{at}. צריכה שלפניה לא נמדדה ולא חויבה.",
                                   "The opening reading of meter {name} is the first reading the system captured, on {at}. Usage before it was not "
                                   "measured and not billed."),
    "bill.reading_difference": ("הצריכה של המונה {name} ({usage} קוט״ש) שונה מהפרש הקריאות ({delta} קוט״ש) בגלל כיול או קריאה ידנית. החשבון לפי הצריכה שנמדדה.",
                                "The usage of meter {name} ({usage} kWh) differs from the difference of its readings ({delta} kWh) because of a "
                                "calibration or a manual reading. The bill follows the measured usage."),
    # beside "bill.jump_removed_kwh": only what the false jump does not explain
    "bill.reading_difference_rest": ("מלבד מה שהורד בגלל קפיצה שגויה, הצריכה של המונה {name} שונה ב-{rest} קוט״ש מהפרש הקריאות, בגלל כיול או קריאה ידנית.",
                                     "Apart from what was taken off because of a false jump, the usage of meter {name} differs by {rest} kWh from the difference of "
                                     "its readings, because of a calibration or a manual reading."),
    # METER-LEVEL-SPEED-2810: the same two when nobody knows why, and a reading of the bill that is a false number (both bills)
    "bill.reading_difference_unknown": ("הצריכה של המונה {name} ({usage} קוט״ש) שונה מהפרש הקריאות ({delta} קוט״ש). החשבון לפי הצריכה שנמדדה.",
                                        "The usage of meter {name} ({usage} kWh) differs from the difference of its readings ({delta} kWh). The bill follows "
                                        "the measured usage."),
    "bill.reading_difference_rest_unknown": ("מלבד מה שהורד בגלל קפיצה שגויה, הצריכה של המונה {name} שונה ב-{rest} קוט״ש מהפרש הקריאות. החשבון לפי הצריכה שנמדדה.",
                                             "Apart from what was taken off because of a false jump, the usage of meter {name} differs by {rest} kWh from the "
                                             "difference of its readings. The bill follows the measured usage."),
    "bill.reading_false_opening": ("קריאת הפתיחה של המונה {name} היא מספר שגוי שהמונה הראה, ולכן הצריכה שלו אינה הפרש הקריאות. החשבון לפי הצריכה שנמדדה.",
                                   "The opening reading of meter {name} is a false number that the meter showed, so its usage is not the difference of the "
                                   "readings. The bill follows the measured usage."),
    "bill.reading_false_closing": ("קריאת הסוף של המונה {name} היא מספר שגוי שהמונה הראה, ולכן הצריכה שלו אינה הפרש הקריאות. החשבון לפי הצריכה שנמדדה.",
                                   "The closing reading of meter {name} is a false number that the meter showed, so its usage is not the difference of the "
                                   "readings. The bill follows the measured usage."),
    "bill.reading_false_both": ("קריאות הפתיחה והסוף של המונה {name} הן מספרים שגויים שהמונה הראה, ולכן הצריכה שלו אינה הפרש הקריאות. החשבון לפי הצריכה שנמדדה.",
                                "The opening and closing readings of meter {name} are false numbers that the meter showed, so its usage is not the difference "
                                "of the readings. The bill follows the measured usage."),
    # the English is the `text_en` CAL-BILL-2580 already stored beside it
    "bill.readings_pruned": ("הקריאות הגולמיות של המונה {name} מתקופה זו כבר לא נשמרות במערכת, ולכן קריאת הפתיחה לא מוצגת. הצריכה מחושבת מנתוני רבע השעה שנמדדו.",
                             "The raw readings of meter {name} for this period are no longer kept, so the opening reading is not shown. "
                             "The consumption is calculated from the measured quarter-hour data."),
    "bill.not_reporting": ("המונה {name} לא מדווח {since}. הצריכה שלאחר מכן תחויב בחשבון הבא.",
                           "Meter {name} has not reported {since}. The usage after that will be billed in the next bill."),
    # BILL-ONE-WORD-2810: the same three notes in the words of before 2.81. Nothing writes them any more, but issued bills are sealed with them, and a
    # stored note is known only by its exact Hebrew (sysnote.restore). They stay as they are.
    "bill.opening_unknown_before_2810": ("קריאת הפתיחה של המונה {name} לא נקלטה. מנהל יכול להזין אותה ידנית; עד אז החיוב כולל רק צריכה שנמדדה.",
                                         "The opening reading of meter {name} was not captured. An administrator can enter it manually; until then the "
                                         "bill includes only measured usage."),
    "bill.reading_difference_before_2810": ("הצריכה של המונה {name} ({usage} קוט״ש) שונה מהפרש הקריאות ({delta} קוט״ש) בגלל כיול או קריאה ידנית. החיוב לפי הצריכה שנמדדה.",
                                            "The usage of meter {name} ({usage} kWh) differs from the difference of its readings ({delta} kWh) because of a "
                                            "calibration or a manual reading. The bill follows the measured usage."),
    "bill.not_reporting_before_2810": ("המונה {name} לא מדווח {since}. הצריכה שלאחר מכן תחויב בחיוב הבא.",
                                       "Meter {name} has not reported {since}. The usage after that will be billed in the next bill."),
    # CUSTOMER-TURNOVER-2780: the last bill of a customer who left; there is no next one to carry anything
    "bill.final": ("חשבון סופי: הצריכה מחויבת עד {day}, ואחרי היום הזה החשבון סגור.",
                   "Final bill: the usage is charged until {day}, and the account is closed after that day."),
    # TURNOVER-HOUR-AND-CARD-2800: a day that is split between the one who left and the one who entered
    "bill.final_at": ("חשבון סופי: הצריכה מחויבת עד {at}, ואחרי השעה הזו החשבון סגור.",
                      "Final bill: the usage is charged until {at}, and the account is closed after that hour."),
    "bill.begins_at": ("החשבון מתחיל ב-{at}. מה שנצרך לפני כן באותו יום לא נכלל בו.", "The bill begins on {at}. What was used earlier that day is not in it."),
    "bill.split_by_time": ("הערכה: {at} היא באמצע רבע שעה של מדידה, מ-{start} עד {end}. הצריכה של רבע השעה הזה חולקה לפי הזמן.",
                           "An estimate: {at} is inside a measured quarter of an hour, from {start} to {end}. The usage of that quarter was split by time."),
    "bill.final_last_reading": ("המונה {name} לא דיווח עד סוף התקופה. החשבון נסגר לפי הקריאה האחרונה שהתקבלה, ב-{at}.",
                                "Meter {name} did not report until the end of the period. The account is closed by the last reading that was received, "
                                "on {at}."),
    "bill.final_no_reading": ("לא התקבלה אף קריאה מהמונה {name}, ולכן אין בחשבון הסופי צריכה שלו.",
                              "No reading was ever received from meter {name}, so the final bill has no usage of it."),
    # BILL-SUBTRACTED-SILENT-2820: the formula takes the meter off, so what it did not report makes the bill too high
    "bill.subtracted_silent": ("המונה {name} מוחסר בחשבון הזה, והוא לא מדווח מאז {at}. מה שהוא מדד אחר כך עוד לא הוחסר, ולכן ייתכן שהחשבון גבוה מדי.",
                               "Meter {name} is subtracted in this bill, and has not reported since {at}. What it measured after that is not subtracted yet, so the bill may be too high."),
    "bill.subtracted_never": ("המונה {name} מוחסר בחשבון הזה, ועוד לא התקבלה ממנו אף קריאה. לא הוחסר ממנו דבר, ולכן ייתכן שהחשבון גבוה מדי.",
                              "Meter {name} is subtracted in this bill, and no reading was ever received from it. Nothing of it was subtracted, so the bill may be too high."),
    "bill.subtracted_opening": ("הצריכה של המונה {name} יורדת מהחשבון הזה, אבל הקריאה הראשונה שלו היא מ-{at}. מה שהוא מדד לפני כן לא ידוע ולא ירד, ולכן ייתכן שהחשבון גבוה מדי.",
                                "The usage of meter {name} is taken off this bill, but its first reading is from {at}. What it measured before that is not known and was not taken off, so the bill may be too high."),
    "bill.since": ("מאז {at}", "since {at}"),
    "bill.never": ("מעולם", "at all"),
    "bill.calibrated": ("קריאות המונה {name} מכוילות לפי המונה הפיזי מ-{day} (מקדם {factor}).",
                        "The readings of meter {name} are calibrated to the physical meter from {day} (factor {factor})."),
    # METERS-RATIO-2790: a corrected transformer ratio inside the period; `face` = the number written on the meter that day, in kWh
    "bill.ratio_changed": ("יחס השנאי של המונה {name} הוא {ratio} מ-{day}, במקום {before}.",
                           "The transformer ratio of meter {name} is {ratio} from {day}, instead of {before}."),
    "bill.ratio_changed_face": ("יחס השנאי של המונה {name} הוא {ratio} מ-{day}, במקום {before}. באותו יום היה כתוב על המונה {face} קוט״ש.",
                                "The transformer ratio of meter {name} is {ratio} from {day}, instead of {before}. The meter showed {face} kWh on that day."),
    "bill.swap_estimated": ("המונה {name} הוחלף ב-{day}. הצריכה של רבע השעה שבה הוחלף חולקה בין שני המונים לפי הערכה.",
                            "Meter {name} was replaced on {day}. The consumption of the quarter hour of the replacement was divided between the two meters by an estimate."),
    "bill.manual_reading": ("כולל קריאה ידנית של המונה {name} מ-{at}.", "Includes a manual reading of meter {name} from {at}."),
    "bill.carried_in_kwh": ("כולל {amount} קוט״ש של {name} מתקופה קודמת שדווחו באיחור.",
                            "Includes {amount} kWh of {name} from an earlier period that were reported late."),
    "bill.carried_in_m3": ("כולל {amount} מ״ק של {name} מתקופה קודמת שדווחו באיחור.",
                           "Includes {amount} m³ of {name} from an earlier period that were reported late."),
    "bill.meter_reset": ("כולל איפוס מונה {name} ב-{at}.", "Includes a reset of meter {name} on {at}."),
    "bill.meter_reset_or_replaced": ("כולל איפוס או החלפה של המונה {name} ב-{at}.", "Includes a reset or a replacement of meter {name} on {at}."),
    "bill.meter_reset_counted_kwh": ("כולל איפוס של המונה {name} ב-{at}. נספרו {amount} קוט״ש שהוא הראה אחריו.",
                                     "Includes a reset of meter {name} on {at}. The {amount} kWh that it showed after it were counted."),
    "bill.level_down_kwh": ("המונה {name} ירד ב-{at} ב-{amount} קוט״ש, והספירה ממשיכה מהמספר הנמוך.",
                            "Meter {name} went down by {amount} kWh on {at}, and is counted on from the lower number."),
    "bill.meter_reset_counted_m3": ("כולל איפוס של המונה {name} ב-{at}. נספרו {amount} מ״ק שהוא הראה אחריו.",
                                     "Includes a reset of meter {name} on {at}. The {amount} m³ that it showed after it were counted."),
    "bill.level_down_m3": ("המונה {name} ירד ב-{at} ב-{amount} מ״ק, והספירה ממשיכה מהמספר הנמוך.",
                            "Meter {name} went down by {amount} m³ on {at}, and is counted on from the lower number."),
    "bill.overcounted_kwh": ("המונה {name} הראה מספרים שגויים וחזר לרמה שלו ב-{at}. עד אז נספרו עד {amount} קוט״ש יותר ממה שהוא מדד.",
                              "Meter {name} showed false numbers and was back at its level on {at}. Until then up to {amount} kWh more than it measured were counted."),
    "bill.overcounted_many_kwh": ("המונה {name} הראה {count} פעמים מספרים שגויים וחזר לרמה שלו, בין {start} ל-{end}. נספרו עד {amount} קוט״ש יותר ממה שהוא מדד.",
                                   "Meter {name} showed false numbers {count} times and was back at its level, between {start} and {end}. Up to {amount} kWh more than it measured were counted."),
    "bill.overcounted_m3": ("המונה {name} הראה מספרים שגויים וחזר לרמה שלו ב-{at}. עד אז נספרו עד {amount} מ״ק יותר ממה שהוא מדד.",
                              "Meter {name} showed false numbers and was back at its level on {at}. Until then up to {amount} m³ more than it measured were counted."),
    "bill.overcounted_many_m3": ("המונה {name} הראה {count} פעמים מספרים שגויים וחזר לרמה שלו, בין {start} ל-{end}. נספרו עד {amount} מ״ק יותר ממה שהוא מדד.",
                                   "Meter {name} showed false numbers {count} times and was back at its level, between {start} and {end}. Up to {amount} m³ more than it measured were counted."),
    "bill.meter_subtracted": ("המונה {name} מוחסר בחשבון הזה.", "Meter {name} is subtracted in this bill."),
    # METER-CATCH-UP-HOLD-2820: the use of days in which the number of the meter did not move. The customer reads it: what happened to the readings is not said
    "bill.catch_up_kwh": ("הצריכה של המונה {name} מ-{start} עד {end}, {amount} קוט״ש, נרשמה יחד ביום האחרון. כל הכמות נספרה פעם אחת.",
                          "The usage of meter {name} from {start} to {end}, {amount} kWh, was recorded together on the last day. The whole amount was counted once."),
    "bill.catch_up_m3": ("הצריכה של המונה {name} מ-{start} עד {end}, {amount} מ״ק, נרשמה יחד ביום האחרון. כל הכמות נספרה פעם אחת.",
                         "The usage of meter {name} from {start} to {end}, {amount} m³, was recorded together on the last day. The whole amount was counted once."),
    "bill.jump_counted_kwh": ("הצריכה כוללת קפיצה של {amount} קוט״ש במונה {name} ב-{at}.",
                              "The usage includes a jump of {amount} kWh of meter {name} on {at}."),
    "bill.jump_counted_many_kwh": ("הצריכה כוללת {count} קפיצות של המונה {name} בין {start} ל-{end}, יחד {amount} קוט״ש.",
                                   "The usage includes {count} jumps of meter {name} between {start} and {end}, {amount} kWh together."),
    "bill.jump_not_counted_kwh": ("המונה {name} קפץ ב-{at} ב-{amount} קוט״ש. ההפרש לא נספר ולא חויב.",
                                  "Meter {name} jumped by {amount} kWh on {at}. The difference was not counted and not billed."),
    "bill.jump_not_counted_many_kwh": ("המונה {name} קפץ {count} פעמים בין {start} ל-{end}, יחד {amount} קוט״ש. ההפרש לא נספר ולא חויב.",
                                       "Meter {name} jumped {count} times between {start} and {end}, {amount} kWh together. The difference was not counted and not billed."),
    "bill.reset_in_doubt_kwh": ("המונה {name} הראה ב-{at} מספר נמוך וחזר לרמה שלו. אם הוא התאפס אז, {amount} קוט״ש לא נספרו.",
                                "Meter {name} showed a low number on {at} and was back at its level after it. If it began again then, {amount} kWh were not counted."),
    "bill.reset_in_doubt_many_kwh": ("המונה {name} הראה {count} פעמים בין {start} ל-{end} מספר נמוך וחזר לרמה שלו. אם הוא התאפס בהן, {amount} קוט״ש לא נספרו.",
                                     "Meter {name} showed a low number {count} times between {start} and {end} and was back at its level after each. If it began again then, {amount} kWh were not counted."),
    "bill.jump_counted_m3": ("הצריכה כוללת קפיצה של {amount} מ״ק במונה {name} ב-{at}.",
                              "The usage includes a jump of {amount} m³ of meter {name} on {at}."),
    "bill.jump_counted_many_m3": ("הצריכה כוללת {count} קפיצות של המונה {name} בין {start} ל-{end}, יחד {amount} מ״ק.",
                                   "The usage includes {count} jumps of meter {name} between {start} and {end}, {amount} m³ together."),
    "bill.jump_not_counted_m3": ("המונה {name} קפץ ב-{at} ב-{amount} מ״ק. ההפרש לא נספר ולא חויב.",
                                  "Meter {name} jumped by {amount} m³ on {at}. The difference was not counted and not billed."),
    "bill.jump_not_counted_many_m3": ("המונה {name} קפץ {count} פעמים בין {start} ל-{end}, יחד {amount} מ״ק. ההפרש לא נספר ולא חויב.",
                                       "Meter {name} jumped {count} times between {start} and {end}, {amount} m³ together. The difference was not counted and not billed."),
    "bill.reset_in_doubt_m3": ("המונה {name} הראה ב-{at} מספר נמוך וחזר לרמה שלו. אם הוא התאפס אז, {amount} מ״ק לא נספרו.",
                                "Meter {name} showed a low number on {at} and was back at its level after it. If it began again then, {amount} m³ were not counted."),
    "bill.reset_in_doubt_many_m3": ("המונה {name} הראה {count} פעמים בין {start} ל-{end} מספר נמוך וחזר לרמה שלו. אם הוא התאפס בהן, {amount} מ״ק לא נספרו.",
                                     "Meter {name} showed a low number {count} times between {start} and {end} and was back at its level after each. If it began again then, {amount} m³ were not counted."),
    # METER-REPLACE-REFUSED-READING-2810: the final reading of a replaced meter that was not counted
    "bill.final_above_limit_kwh": ("בהחלפת המונה {name} ב-{day} לא נספרו ולא חויבו {amount} קוט״ש: הקריאה הסופית הייתה מעל מה שהמונה יכול למדוד.",
                                   "When meter {name} was replaced on {day}, {amount} kWh were not counted and not billed: the final reading was above what the meter can measure."),
    "bill.final_above_limit_m3": ("בהחלפת המונה {name} ב-{day} לא נספרו ולא חויבו {amount} מ״ק: הקריאה הסופית הייתה מעל מה שהמונה יכול למדוד.",
                                  "When meter {name} was replaced on {day}, {amount} m³ were not counted and not billed: the final reading was above what the meter can measure."),
    "bill.final_above_limit": ("בהחלפת המונה {name} ב-{day} הקריאה הסופית לא נספרה ולא חויבה: היא הייתה מעל מה שהמונה יכול למדוד.",
                               "When meter {name} was replaced on {day}, its final reading was not counted and not billed: it was above what the meter can measure."),
    "bill.final_unclear_kwh": ("בהחלפת המונה {name} ב-{day} לא נספרו ולא חויבו {amount} קוט״ש: הקריאה האחרונה לפני ההחלפה לא הייתה ברורה.",
                               "When meter {name} was replaced on {day}, {amount} kWh were not counted and not billed: the last reading before the replacement was not clear."),
    "bill.final_unclear_m3": ("בהחלפת המונה {name} ב-{day} לא נספרו ולא חויבו {amount} מ״ק: הקריאה האחרונה לפני ההחלפה לא הייתה ברורה.",
                              "When meter {name} was replaced on {day}, {amount} m³ were not counted and not billed: the last reading before the replacement was not clear."),
    "bill.jump_removed_kwh": ("הורדו {amount} קוט״ש מהצריכה של המונה {name}: קפיצה שגויה של {jump} קוט״ש ב-{at}.",
                              "{amount} kWh were taken off the usage of meter {name}: a false jump of {jump} kWh on {at}."),
    "bill.jump_removed_part_kwh": ("הורדו {amount} קוט״ש מהצריכה של המונה {name}: החלק של התקופה הזאת בקפיצה שגויה של {jump} קוט״ש ב-{at}.",
                                   "{amount} kWh were taken off the usage of meter {name}: the part of this period in a false jump of {jump} kWh on {at}."),
    "bill.jump_removed_m3": ("הורדו {amount} מ״ק מהצריכה של המונה {name}: קפיצה שגויה של {jump} מ״ק ב-{at}.",
                             "{amount} m³ were taken off the usage of meter {name}: a false jump of {jump} m³ on {at}."),
    "bill.jump_removed_part_m3": ("הורדו {amount} מ״ק מהצריכה של המונה {name}: החלק של התקופה הזאת בקפיצה שגויה של {jump} מ״ק ב-{at}.",
                                  "{amount} m³ were taken off the usage of meter {name}: the part of this period in a false jump of {jump} m³ on {at}."),
    "bill.allocated_by_time": ("הצריכה של {name} בין {start} ל-{end} חולקה לפי זמן בגבול התקופה.",
                               "The usage of {name} between {start} and {end} was spread over time at the period boundary."),
    "bill.period_split": ("התקופה פוצלה ב-{dates} בגלל שינוי מחיר או שיעור מע״מ.", "The period was split on {dates} because of a change of price or VAT rate."),
    # the time-of-use part (energy_billing: the special days, the reporting gaps spread between the bands)
    "bill.tou_special_days": ("ימים מיוחדים בתקופה (חושבו כחג או ערב חג): {items}.",
                              "Special days in the period (calculated as a holiday or a holiday eve): {items}."),
    "bill.tou_special_days_more": ("ימים מיוחדים בתקופה (חושבו כחג או ערב חג): {items} ועוד {count}.",
                                   "Special days in the period (calculated as a holiday or a holiday eve): {items} and {count} more."),
    "bill.day_kind.holiday": ("חג", "holiday"),  # = services/energy_calendar.KIND_HE: a special day without a name of its own
    "bill.day_kind.holiday_eve": ("ערב חג", "holiday eve"),
    "bill.tou_spread_gap": ("המונה {name} לא דיווח בין {start} ל-{end}; הצריכה בזמן זה חולקה לפי זמן בין פסי התעריף.",
                            "Meter {name} did not report between {start} and {end}; the usage in that time was spread over time between the "
                            "tariff bands."),
    "bill.tou_spread_gap_more": ("ועוד {count} פערי דיווח שהצריכה בהם חולקה לפי זמן.", "And {count} more reporting gaps whose usage was spread over time."),
    # services/bill_ledger.settles (BILL-CORRECTION-PAID-2810): beside the sum of a corrected bill that is to pay; approved by the owner, 24.12.
    # The bill on the screen, its file and the residents' page all take it from here; the Arabic and the Russian stand beside `settles`.
    "bill.paid_before_refund": ("החשבון הקודם כבר שולם, ולכן מסדירים רק את ההפרש: להחזר {sum} ש״ח.",
                                "The previous bill was already paid, so only the difference is settled: refund ₪{sum}."),
    "bill.paid_before_add": ("החשבון הקודם כבר שולם, ולכן מסדירים רק את ההפרש: להשלמה {sum} ש״ח.",
                             "The previous bill was already paid, so only the difference is settled: to add ₪{sum}."),
    # BILL-PAID-AMOUNT-2830: only a part of the bill before was paid
    "bill.paid_before_part": ("על החשבון הקודם כבר התקבלו {paid} ש״ח, ולכן נשאר לשלם {sum} ש״ח.",
                              "₪{paid} was already received for the previous bill, so ₪{sum} is left to pay."),
    # services/bill_pdf_engine.py: the fixed sentences of the PDF. The PDF is a Hebrew document (Hebrew font, right-to-left shaping, every
    # title and label Hebrew): it prints the Hebrew; the English waits for a bill language of its own.
    "bill.pdf_readings": ("הקריאות הן קריאות מונה מצטברות שנמדדו בפועל; הצריכה של כל מונה היא קריאת הסוף פחות קריאת הפתיחה.",
                          "The readings are cumulative meter readings actually measured; the usage of each meter is the closing reading minus the "
                          "opening reading."),
    "bill.pdf_readings_removed": ("הקריאות הן קריאות מונה מצטברות שנמדדו בפועל; הצריכה של כל מונה היא קריאת הסוף פחות קריאת הפתיחה, ופחות מה שהורד ממנה "
                                  "בגלל קפיצה שגויה.",
                                  "The readings are cumulative meter readings actually measured; the usage of each meter is the closing reading minus the "
                                  "opening reading, and minus what was taken off it because of a false jump."),
    "bill.pdf_previous": ("צריכה בתקופה הקודמת: {kwh} קוט״ש.", "Usage in the previous period: {kwh} kWh."),
    # services/energy_notify.days_not_billed (DAYS-NOT-BILLED-ALERT-2830): the head of the sentence of the notice
    "bill.in_one_group": ("בקבוצת מונים אחת", "One meter group has"),
    "bill.in_groups": ("ב־{count} קבוצות מונים", "{count} meter groups have"),

    # ---------------------------------------------------------------- notes computed per request (I18N-SYSNOTES-2631; never stored)
    # Each answer is rendered in the reader's language by its route (i18n.localize_for); a cached answer keeps the notes (their value is
    # the Hebrew) and is never changed in place.
    # services/correlation.correlate: GET /events/{id}/correlation
    "correlation.delayed_clock": ("האירוע התקבל {seconds} שניות אחרי זמן ההתרחשות שדווח; ייתכן שעון מכשיר לא מסונכרן או עיכוב מסירה. חלון ההשוואה מבוסס על זמן ההתרחשות המדווח.",
                                  "The event arrived {seconds} seconds after the reported time it happened; a device clock may be out of sync or the "
                                  "delivery was delayed. The comparison window is based on the reported time of the event."),
    "correlation.unplaced": ("הפריט אינו מוצב על תוכנית קומה; ההשוואה לפי זמן בלבד, מול כל החיישנים הנעקבים.",
                             "The item is not placed on a floor plan; the comparison is by time only, against every tracked sensor."),
    "correlation.missing_state": ("{name}: אין מצב ידוע כרגע ({state}); היעדר אירוע מחיישן זה אינו הוכחה שדבר לא קרה.",
                                  "{name}: no known state right now ({state}); the lack of an event from this sensor does not prove that nothing happened."),
    "correlation.no_state": ("ללא מצב", "no state"),
    "correlation.entities_hidden": ("אין הרשאה לקרוא מצבי התקנים; מוצגים אירועי מצלמות בלבד.",
                                    "No permission to read device states; only camera events are shown."),
    # I18N-FOLLOWUP-2632: the answer's `policy` (= POLICY) and each link's `label` words and `note` (a name, an event type, a state, a
    # command id, its status code and an entity id are data)
    "correlation.policy": ("הקורלציה מציגה ראיות בלבד. שום פעולה (פתיחה, נטרול, unlock/disarm) אינה מופעלת אוטומטית מתוצאה של קורלציה או של ניתוח וידאו.",
                           "The correlation shows evidence only. No action (opening, disarming, unlock/disarm) is triggered automatically by a "
                           "correlation result or by video analysis."),
    "correlation.event": ("אירוע", "event"),
    "correlation.unknown": ("לא ידוע", "unknown"),
    "correlation.sensor_lost": ("החיישן איבד קשר", "The sensor lost its connection"),
    "correlation.sensor_restored": ("החיישן חזר לדווח", "The sensor is reporting again"),
    "correlation.sensor_measured": ("מצב שנמדד בחיישן (זמן מדווח)", "A state measured by the sensor (reported time)"),
    "correlation.command": ("פקודה {action} ({status}) על {entity}", "Command {action} ({status}) on {entity}"),
    "correlation.command_confirmed": ("הפקודה אושרה לפי מצב הישות", "The command was confirmed by the entity's state"),
    "correlation.command_not_confirmed": ("הפקודה לא אושרה לפי מצב", "The command was not confirmed by a state"),
    "correlation.open_not_proof": ("פקודת פתיחה אינה הוכחה שהדלת נפתחה בפועל", "An open command is not proof that the door actually opened"),
    "correlation.camera_inferred": ("נגזר ממטא־דאטה של הקלטה", "Inferred from recording metadata"),
    "correlation.camera_nvr": ("התראה מה־NVR", "An alert from the NVR"),
    # services/correlation.suggest_route: GET /events/{id}/route
    "correlation.route_no_camera": ("אירוע ללא מצלמה; אין נקודת מוצא למסלול.", "An event without a camera; there is no starting point for a route."),
    "correlation.route_camera_unplaced": ("המצלמה אינה מוצבת על תוכנית קומה; אין טופולוגיה להציע ממנה.",
                                          "The camera is not placed on a floor plan; there is no layout to suggest from."),
    "correlation.route_no_zones": ("אין חדרים או אזורים מוגדרים בקומה; ההצעה לפי מרחק בלבד.",
                                   "No rooms or areas are defined on the floor; the suggestion is by distance only."),
    "correlation.route_no_connectors": ("אין מעברי קומה (מדרגות, מעליות) מקושרים בתוכנית הקומה; ההצעה נשארת באותה קומה.",
                                        "No inter-floor connectors (stairs, elevators) are linked on the floor plan; the suggestion stays on the same floor."),
    "correlation.route_connectors_far": ("מעברי הקומה בתוכנית רחוקים מהמצלמה; ההצעה נשארת באותה קומה.",
                                         "The inter-floor connectors on the plan are far from the camera; the suggestion stays on the same floor."),
    "correlation.route_twin_unpublished": ("לחלק ממעברי הקומה אין תאום מפורסם בקומה השנייה; מיקומו שם הונח לפי אותה מסגרת תוכנית.",
                                           "Some inter-floor connectors have no published twin on the other floor; their position there was taken from the "
                                           "same plan frame."),
    "correlation.route_no_cameras": ("אין מצלמות נוספות בסביבה על התוכנית.", "There are no other cameras nearby on the plan."),
    # I18N-FOLLOWUP-2632: the route's `policy` (= ROUTE_POLICY); its relation and connector words are the case.relation / case.connector
    # words above
    "correlation.route_policy": ("הצעה לפי טופולוגיית המפה בלבד (אותו חדר, חדר סמוך, קרבה, מעבר קומה במדרגות או במעלית). אין כאן טענה שמדובר באותו אדם או רכב; המפעיל בוחר את הרצף ומאשר אותו בתיק. שום פעולת אבטחה אינה מופעלת מהצעה.",
                                 "A suggestion from the map's layout only (same room, adjacent room, nearby, a change of floor by stairs or "
                                 "elevator). It does not claim that this is the same person or vehicle; the operator chooses the sequence and "
                                 "confirms it in the case. No security action is triggered by a suggestion."),
    # routers/events.py: GET /events/facets - the notes, and the reason a search field has no data (TYPE_REASON)
    "events.no_device_events": ("אין אירועי חיישני התקנים בתקופה: או שתשתית המערכת לא מחוברת, או שאין חיישני דלת / תנועה / מנעולים שהשתנו",
                                "No device sensor events in the period: either the system's infrastructure is not connected, or no door / motion / "
                                "lock sensors changed"),
    "events.no_camera_placed": ("אף מצלמה לא מוצבת על תוכנית: חיפוש לפי מקום אינו אפשרי עד שמציבים מצלמות בעורך התוכנית",
                                "No camera is placed on a floor plan: searching by place is not possible until cameras are placed in the plan editor"),
    "events.reason.person": ("ה־NVR לא שלח אירוע זיהוי אדם ב־{days} הימים האחרונים; דורש אירועים חכמים (VCA) במצלמה או ב־NVR",
                             "The NVR sent no person detection event in the last {days} days; this needs smart events (VCA) in the camera or the NVR"),
    "events.reason.vehicle": ("ה־NVR לא שלח אירוע זיהוי רכב ב־{days} הימים האחרונים; דורש אירועים חכמים (VCA) במצלמה או ב־NVR",
                              "The NVR sent no vehicle detection event in the last {days} days; this needs smart events (VCA) in the camera or the NVR"),
    "events.reason.line": ("ה־NVR לא שלח חציית קו ב־{days} הימים האחרונים; דורש הגדרת line crossing במצלמה",
                           "The NVR sent no line crossing in the last {days} days; this needs line crossing set up in the camera"),
    "events.reason.field": ("ה־NVR לא שלח חדירה לאזור ב־{days} הימים האחרונים; דורש הגדרת intrusion במצלמה",
                            "The NVR sent no intrusion in the last {days} days; this needs intrusion set up in the camera"),
    "events.reason.door": ("לא נרשמו מעברי מצב של חיישני דלת או מנעולים ב־{days} הימים האחרונים",
                           "No state changes of door sensors or locks were recorded in the last {days} days"),
    "events.reason.coverage_gap": ("לא נרשמו פערי כיסוי ב־{days} הימים האחרונים (זה טוב)", "No coverage gaps were recorded in the last {days} days (that is good)"),
    "events.reason.other": ("סוג האירוע לא הופיע ב־{days} הימים האחרונים; המערכת מציגה רק סוגים שהמקורות שלה מפיקים בפועל",
                            "This event type did not appear in the last {days} days; the system shows only the types its sources actually produce"),
    # services/storage.LIMITS: GET /storage - the recorder's storage is read only
    "storage.read_only": ("קריאה בלבד: אין format, אין RAID, אין מחיקת הקלטות ואין שינוי quota מתוך המערכת.",
                          "Read only: no format, no RAID, no deleting recordings and no quota change from the system."),
    "storage.writes_need_proof": ("שינוי מצב הקלטה, pre/post או quota דורש תמיכה מוכחת ב־ISAPI של הדגם, diff, אישור ותוכנית חזרה (לא בפיילוט).",
                                  "Changing the recording mode, pre/post or quota needs proven ISAPI support of the model, a diff, an approval and a "
                                  "rollback plan (not in the pilot)."),
    "storage.quota_403": ("ISAPI ContentMgmt/Storage/quota ו־System/Video/inputs/…/overwrite מחזירים 403 ב־NVR של המעבדה (KNOWN_QUIRKS S9): מדיניות הדריסה אינה נקראת.",
                          "ISAPI ContentMgmt/Storage/quota and System/Video/inputs/…/overwrite answer 403 on the lab NVR (KNOWN_QUIRKS S9): the "
                          "overwrite policy is not read."),
}
