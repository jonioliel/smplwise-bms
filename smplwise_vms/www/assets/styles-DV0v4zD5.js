import{bh as o,bi as r,bj as l,bk as d,bp as p,n as c}from"./index-BK3WaSAh.js";import{t as w}from"./styles-B7iwQLQA.js";const a={tab:"מוכנות לחירום",title:"מוכנות לחירום",sub:"האם הבניין מוכן לאירוע חירום עכשיו",verdict_ready:"מוכן",verdict_ready_with_gaps:"מוכן עם פערים",verdict_not_ready:"לא מוכן",checkedAt:"נבדק ב־{t}",print:"הדפסה",critical:"קריטי",kpiAll:"הכול",kpiRed:"לא תקין",kpiAmber:"דורש תשומת לב",kpiUnknown:"לא ידוע",kpiNa:"לא רלוונטי",filterLabel:"סינון לפי מצב",st_green:"תקין",st_amber:"תשומת לב",st_red:"לא תקין",st_unknown:"לא ידוע",st_not_applicable:"לא רלוונטי",st_hidden:"מוסתר",grp_power:"חשמל",grp_fire:"בטיחות אש וביקורות",grp_elevators:"מעליות",grp_doors:"דלתות",grp_people:"אנשים",grp_records:"מסירה ורשומות",grp_cameras:"מצלמות והקלטה",fix:"לטיפול",age:"גיל הנתון: {n}",ageMin:"{n} דק׳",ageHour:"{n} שע׳",ageDay:"{n} ימים",naBy:"אושר ע״י {by} ב־{at}",empty:"אין פריטים במצב הזה",offTitle:"המודול כבוי",offBody:"מוכנות לחירום מופעלת בהגדרות המערכת.",forbiddenTitle:"המסך הזה אינו זמין לך",errTitle:"לא ניתן לטעון את המוכנות לחירום",errHint:"משהו השתבש. נסו שוב.",retry:"ניסיון חוזר",loading:"טוען",hidden:"פריטים שאין לך הרשאה לראות: {n}",printNote:"הדף משקף נתונים שנאספו במערכת, אינו אישור ציות רגולטורי.",signed:"נבדק ע״י ____________",banner_fire_service:"פיקוד כבאים פעיל - אירוע בעיצומו",banner_door_incident:"אירוע חירום פתוח בדלתות",banner_on_load:"הגנרטור נושא את העומס כרגע",banner_no_mains:"אין חשמל מהרשת והגנרטור אינו נושא את העומס",banner_no_mains_load_unknown:"אין חשמל מהרשת; לא נקרא אם הגנרטור נושא את העומס",setModule:"מוכנות לחירום",viewList:"רשימת בדיקה",viewContacts:"אנשי קשר לחירום",viewSettings:"הגדרות",viewHistory:"היסטוריה",hRange:"טווח",hDays:"{n} ימים",hEmpty:"אין עדיין נקודות היסטוריה בטווח הזה",hSummary:"{n} נקודות · הגרוע בכל תקופה",hNow:"עכשיו",hFirst:"ראשון",cName:"שם",cRole:"תפקיד",cPhone:"טלפון",cEmail:"דוא״ל",cPriority:"סדר",cVerified:"נבדק",cNever:"לא נבדק",cAdd:"הוספת איש קשר",cSave:"שמירה",cCancel:"ביטול",cVerify:"אימות קשר",cDelete:"מחיקה",cEdit:"עריכה",cInactive:"לא פעיל",cDeleteConfirm:"המחיקה מוחקת גם את הפרטים האישיים. להמשיך?",cEmpty:"אין אנשי קשר עדיין",cCountOnly:"ברשימה {n} אנשי קשר. הפרטים גלויים למנהלים בלבד.",cPrivacy:"פרטי הקשר נשמרים רק לצורך חירום ונראים למנהלים בלבד.",cRoute:"נדרש טלפון או דוא״ל",sSlots:"קישור משימות מהפנקס",sBind:"קישור",sUnbind:"ניתוק",sPick:"בחירת משימה",sNoSuggest:"אין משימה מתאימה בפנקס",sNoneBound:"לא נקשרה משימה",slot_fire_certificate:"תעודת בטיחות אש",slot_extinguishers:"מטפים",slot_hydrants_sprinklers:"ברזים וממטרות",slot_emergency_lighting:"תאורת חירום",slot_evacuation_round:"סבב פינוי",slot_elevator_inspection:"בדיקת מעליות",sThresholds:"ספים",sReset:"ברירת מחדל",sDefault:"ברירת מחדל: {v}",sCameras:"מצלמות חירום",sCamerasHint:"מצלמה מסומנת שמנותקת הופכת את בדיקת המצלמות לקריטית ואדומה.",sCamerasHiddenOne:"מסומנת גם מצלמה נוספת שאינה פתוחה לך. היא נשארת מסומנת.",sCamerasHidden:"מסומנות גם {n} מצלמות נוספות שאינן פתוחות לך. הן נשארות מסומנות.",sNa:"לא רלוונטי למבנה",sNaNote:"הערה (למשל: אין גנרטור במבנה)",sNaSet:"סימון",sNaClear:"ביטול סימון",sSaved:"נשמר",sConflict:"ההגדרות שונו בינתיים, נטענו מחדש",sHistory:"היסטוריית המוכנות נשמרת {n} ימים",files:"קבצי אישור",setModuleHint:"לשונית תצוגה בלבד בתחזוקה ובקרה, מחושבת מנתונים קיימים. כבויה כברירת מחדל ודורשת את מודול התחזוקה."},s=r("en","i18n/emergency","en"),f={he:a,en:s};function g(){return l(["en"])}function b(e,t,i=g()){const n=f[i][e]??a[e]??e;return o(n,t)}const u=r("en","i18n/emergency","EN_TITLES"),v=r("en","i18n/emergency","EN_SUMMARY"),h={generator_test_green_days:{he:"בדיקת גנרטור: תקין עד",en:"Generator test: OK up to",unit:"d"},generator_test_amber_days:{he:"בדיקת גנרטור: תשומת לב עד",en:"Generator test: attention up to",unit:"d"},fuel_green_pct:{he:"דלק: תקין מ־",en:"Fuel: OK from",unit:"%"},fuel_amber_pct:{he:"דלק: תשומת לב מ־",en:"Fuel: attention from",unit:"%"},battery_min_v:{he:"מתח מצבר מינימלי",en:"Minimum battery voltage",unit:"V"},backup_green_days:{he:"גיבוי: תקין עד",en:"Backup: OK up to",unit:"d"},backup_amber_days:{he:"גיבוי: תשומת לב עד",en:"Backup: attention up to",unit:"d"},drill_green_days:{he:"תרגיל שחזור: תקין עד",en:"Restore drill: OK up to",unit:"d"},offbox_green_days:{he:"יעד גיבוי חיצוני נבדק עד",en:"Off-box target tested within",unit:"d"},door_drill_green_days:{he:"תרגיל חירום בדלתות עד",en:"Door emergency drill within",unit:"d"},delivery_fail_amber_pct:{he:"כשלי מסירה: תשומת לב מ־",en:"Delivery failures: attention from",unit:"%"},delivery_fail_red_pct:{he:"כשלי מסירה: אדום מעל",en:"Delivery failures: red above",unit:"%"},backlog_green_min:{he:"תור הודעות: תקין עד",en:"Message backlog: OK up to",unit:"min"},backlog_red_min:{he:"תור הודעות: אדום מעל",en:"Message backlog: red above",unit:"min"},cameras_green_pct:{he:"מצלמות מחוברות: תקין מ־",en:"Cameras online: OK from",unit:"%"},cameras_amber_pct:{he:"מצלמות מחוברות: תשומת לב מ־",en:"Cameras online: attention from",unit:"%"},contact_verify_days:{he:"אימות איש קשר תקף",en:"Contact verification valid for",unit:"d"},contacts_min:{he:"מינימום אנשי קשר",en:"Minimum contacts",unit:""},recorder_stale_s:{he:"קריאת מקליט ישנה אחרי",en:"Recorder reading stale after",unit:"s"},history_keep_days:{he:"שמירת היסטוריה",en:"History kept",unit:"d"}};d("i18n/emergency",{he:a,en:s});const k=[w,p,c`
  :host { --tc-acc: var(--sw-accent); display: flex; flex-direction: column; gap: 14px; min-inline-size: 0; min-block-size: 0; }
  [data-look='acc'] { --c: var(--sw-accent); --c-text: var(--sw-accent-text); }
  [data-look='ok'] { --c-soft: var(--sw-success-soft); }
  [data-look='warn'] { --c-soft: var(--sw-warning-soft); }
  [data-look='alarm'] { --c-soft: var(--sw-danger-soft); }
  [data-look='unk'] { --c-soft: var(--sw-unknown-soft); }
  [data-look='acc'] { --c-soft: var(--sw-accent-soft); }
  .chip[data-look] { background: var(--c-soft); color: var(--c-text); }
  [hidden] { display: none !important; }
  .num { font-variant-numeric: tabular-nums; direction: ltr; unicode-bidi: isolate; }
  .mut { color: var(--sw-text-3); font-size: var(--sw-fs-sm); }
  .btn.dng { color: var(--sw-danger-text); border-color: var(--sw-danger); }
  .btn.big { padding: 12px 18px; font-size: var(--sw-fs-lg); min-block-size: 48px; justify-content: center; }
  .btn sw-icon { flex: none; }
  @media (hover: hover) and (pointer: fine) { .btn.pri:hover { background: var(--sw-accent-hover); } }

  /* the page head (screens/infra-temperature.ts .top) */
  .top { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .top h1 { margin: 0; font-size: var(--sw-fs-3xl); line-height: 1.2; color: var(--sw-heading); }
  .top .sub { margin: 2px 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-base); }
  .top .sp { flex: 1; }
  .top .meta { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }

  /* the KPI row: each a filter (aria-pressed) */
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; }
  .kpi {
    display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: var(--sw-r-md); background: var(--sw-surface); border: 1px solid var(--sw-border);
    box-shadow: var(--sw-shadow-1); font: inherit; color: inherit; text-align: start; cursor: pointer;
  }
  .kpi:not([data-look]) { --c: var(--sw-accent); }
  .kpi[aria-pressed='true'] { border-color: var(--c); box-shadow: 0 0 0 2px color-mix(in srgb, var(--c) 35%, transparent); }
  .kpi .dot { inline-size: 12px; block-size: 12px; border-radius: 50%; background: var(--c); flex: none; box-shadow: 0 0 0 4px color-mix(in srgb, var(--c) 18%, transparent); }
  .kpi b { display: block; font-size: var(--sw-fs-2xl); line-height: 1; font-variant-numeric: tabular-nums; color: var(--sw-heading); }
  .kpi span.l { font-size: var(--sw-fs-state); color: var(--sw-text-2); }
  .kpi:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 2px; }

  /* the places tree beside the list; a select on phones */
  .cols { display: grid; grid-template-columns: 240px minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); gap: 16px; align-items: stretch; min-inline-size: 0; min-block-size: 0; flex: 1; }
  .cols > * { min-inline-size: 0; min-block-size: 0; }
  .panel.flush { padding: 0; overflow: hidden; }
  /* no page scroll (owner 24.10): the places tree and the table scroll inside their panels, the header of the table stays */
  .cols > .tree-w { overflow: auto; }
  .cols > .panel.flush { display: flex; flex-direction: column; }
  .cols > .panel.flush > .scrollx, .cols > .panel.flush > .cards-m { flex: 1; min-block-size: 0; overflow: auto; }
  table.t thead th { position: sticky; inset-block-start: 0; z-index: 1; }
  .tree-m { display: none; }
  .tree-m select, .inp, select.inp {
    inline-size: 100%; font: inherit; color: var(--sw-text); background: var(--sw-surface-solid); border: 1px solid var(--sw-border-strong); border-radius: var(--sw-r-sm);
    min-block-size: 36px; padding: 0 12px; box-sizing: border-box;
  }
  textarea.inp { padding: 8px 12px; min-block-size: 72px; resize: vertical; }
  .inp:focus { outline: none; border-color: var(--sw-accent); box-shadow: 0 0 0 3px var(--sw-accent-soft); }
  .inp[aria-invalid='true'] { border-color: var(--sw-danger); }

  /* the list toolbar: search + segmented control (electricity) */
  .toolbar { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; padding: 12px 14px; border-block-end: 1px solid var(--sw-border); }
  .search {
    flex: 1; min-inline-size: 180px; display: flex; align-items: center; gap: 8px; block-size: 32px; padding: 0 10px; border: 1px solid var(--sw-border); border-radius: var(--sw-r-sm);
    background: var(--sw-surface-2); color: var(--sw-text-3); box-sizing: border-box;
  }
  .search:focus-within { border-color: var(--sw-accent); box-shadow: 0 0 0 3px var(--sw-accent-soft); background: var(--sw-surface); }
  .search input { flex: 1; border: 0; background: transparent; font: inherit; font-size: var(--sw-fs-sm); color: var(--sw-text); outline: none; min-inline-size: 0; }
  .seg { display: inline-flex; padding: 3px; gap: 2px; background: var(--sw-surface-3); border-radius: var(--sw-r-sm); max-inline-size: 100%; flex-wrap: wrap; }
  .seg button {
    padding: 5px 12px; border-radius: calc(var(--sw-r-sm) - 2px); color: var(--sw-text-2); cursor: pointer; font: inherit; font-size: var(--sw-fs-sm); white-space: nowrap; border: 0;
    background: transparent; min-block-size: 28px;
  }
  .seg button[aria-pressed='true'] { background: var(--sw-seg-key, var(--sw-surface-solid)); color: var(--sw-seg-key-ink, var(--sw-text)); font-weight: var(--sw-fw-semibold); box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1)); }
  .seg button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 1px; }
  /* CR-CMP2-SEGMENTED-B-2450 (owner N11): the module's segmented controls are sw-segmented; these knobs keep the module's key (surface-3
     track, 28 px keys, 13 px, the chosen key semibold) through its shadow root; on a phone the keys are 38 px and the track wraps */
  sw-segmented {
    --sw-seg-radius: var(--sw-r-sm);
    --sw-seg-btn-radius: calc(var(--sw-r-sm) - 2px);
    --sw-seg-h: 28px;
    --sw-seg-key-pad: 12px;
    --sw-seg-fs: var(--sw-fs-sm);
    --sw-seg-fw: var(--sw-fw-regular);
    --sw-seg-on-fw: var(--sw-fw-semibold);
    --sw-seg-on-bg: var(--sw-seg-key, var(--sw-surface-solid));
    --sw-seg-on-fg: var(--sw-seg-key-ink, var(--sw-text));
  }

  /* the table (electricity table.t) */
  .scrollx { overflow-x: auto; }
  table.t { inline-size: 100%; border-collapse: collapse; font-size: var(--sw-fs-md); }
  table.t th {
    text-align: start; font-weight: var(--sw-fw-semibold); font-size: var(--sw-fs-sm); color: var(--sw-text-2); padding: 9px 12px; border-block-end: 1px solid var(--sw-border-strong);
    white-space: nowrap; background: var(--sw-surface-2);
  }
  table.t td { padding: 10px 12px; border-block-end: 1px solid var(--sw-border); vertical-align: middle; white-space: nowrap; }
  table.t tbody tr:last-child td { border-block-end: 0; }
  table.t tbody tr.go { cursor: pointer; }
  @media (hover: hover) and (pointer: fine) { table.t tbody tr.go:hover td { background: var(--sw-surface-2); } }
  table.t tbody tr:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: -2px; }
  td .t1 { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
  td .t2 { display: block; font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
  td.date { font-variant-numeric: tabular-nums; }
  td.act { text-align: end; }
  td.act .btn + .btn { margin-inline-start: 6px; }
  .cards-m { display: none; }
  .nomatch { padding: 24px 16px; text-align: center; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
  /* tablet (<= 1100, the electricity .hide-tablet rule): the supplier / last-run / request columns leave, the phone cards keep them */
  @media (max-width: 1100px) {
    .hide-tablet { display: none; }
    table.t th, table.t td { padding-inline: 8px; }
    table.t td.name { white-space: normal; min-inline-size: 150px; }
  }

  .skl { border-radius: var(--sw-r-md); background: linear-gradient(90deg, var(--sw-skeleton), var(--sw-skeleton-shine), var(--sw-skeleton)); background-size: 200% 100%;
    animation: skl 1.4s linear infinite; block-size: 160px; }
  @keyframes skl { to { background-position: -200% 0; } }
  .toast {
    position: fixed; inset-block-end: calc(var(--sw-bottomnav-h, 0px) + 20px); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw;
    background: var(--sw-toast-bg); color: var(--sw-toast-text); border-radius: var(--sw-r-pill); padding: 8px 16px; z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2);
  }

  /* dialogs: the body of sw-dialog */
  .two { display: grid; grid-template-columns: 1.3fr 1fr; gap: 14px; align-items: start; }
  .two > * { min-inline-size: 0; display: grid; gap: 14px; align-content: start; }
  .panel .hd { display: flex; align-items: center; gap: 10px; margin-block-end: 10px; flex-wrap: wrap; }
  .panel .hd .sp { flex: 1; }
  .kv { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 6px 14px; margin: 0; font-size: var(--sw-fs-md); }
  .kv dt { color: var(--sw-text-3); }
  .kv dd { margin: 0; color: var(--sw-text); font-weight: var(--sw-fw-medium); overflow-wrap: anywhere; }
  .kv a { color: var(--sw-accent-text); }
  .bigdate { font-size: var(--sw-fs-3xl); font-weight: var(--sw-fw-bold); font-variant-numeric: tabular-nums; color: var(--sw-heading); line-height: 1.1; direction: ltr; unicode-bidi: isolate; }
  .form { display: grid; gap: 10px; }
  .fld { display: flex; flex-direction: column; gap: 5px; min-inline-size: 0; }
  .fld > label, .fld > .lbl { font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-weight: var(--sw-fw-medium); }
  .fld .err { color: var(--sw-danger-text); font-size: var(--sw-fs-xs); }
  .row { display: flex; gap: 10px; align-items: flex-end; flex-wrap: wrap; }
  .row > .fld { flex: 1 1 140px; }
  .check { display: inline-flex; gap: 8px; align-items: center; font-size: var(--sw-fs-sm); color: var(--sw-text); cursor: pointer; }
  .hist { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  .hist li { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: var(--sw-r-md); border: 1px solid var(--sw-border); }
  .hist .dot { inline-size: 10px; block-size: 10px; border-radius: 50%; background: var(--c, var(--sw-success)); flex: none; }
  .hist .t { flex: 1; min-inline-size: 0; }
  .hist .w { color: var(--sw-text-2); font-size: var(--sw-fs-state); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .alert { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border-radius: var(--sw-r-md); font-size: var(--sw-fs-md); border: 1px solid transparent; }
  .alert.err { background: var(--sw-danger-soft); border-color: color-mix(in srgb, var(--sw-danger) 40%, transparent); color: var(--sw-text); }
  .alert.warn { background: var(--sw-warning-soft); }
  .alert > div { flex: 1; min-inline-size: 0; }
  .alert .acts { display: flex; gap: 8px; flex-wrap: wrap; margin-block-start: 8px; }
  .list { display: flex; flex-direction: column; gap: 8px; }
  .li { display: flex; gap: 10px; align-items: center; padding: 12px; background: var(--sw-surface); border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); min-inline-size: 0; }
  .li .grow { flex: 1; min-inline-size: 0; }
  .li .t1 { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
  .li .t2 { font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
  .foot { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; inline-size: 100%; }
  .foot .sp { flex: 1; }
  .items { display: grid; gap: 8px; }
  .item { display: grid; grid-template-columns: minmax(0, 1fr) 130px auto; gap: 8px; align-items: end; padding: 8px; border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); }
  .item .range { grid-column: 1 / -1; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .item .range sw-field { inline-size: 100px; }

  /* phone (<= 767): the tree becomes a select, the table becomes cards, the head stacks */
  @media (max-width: 767px) {
    .top { flex-direction: column; align-items: stretch; }
    .top .sp { display: none; }
    .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .cols { grid-template-columns: minmax(0, 1fr); }
    .cols > .panel.flush > .tree-m, .cols > .panel.flush > .toolbar { flex: none; }
    .tree-w { display: none; }
    .tree-m { display: block; padding: 10px 10px 0; }
    .tree-m select { min-block-size: 44px; }
    .toolbar { padding: 10px; gap: 8px; }
    .search { flex-basis: 100%; min-inline-size: 0; block-size: 44px; }
    .seg { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
    .seg button { min-block-size: 38px; flex: none; }
    sw-segmented { --sw-seg-h: 38px; }
    .scrollx { display: none; }
    .cards-m { display: grid; gap: 8px; padding: 10px; align-content: start; }
    .cards-m .c { border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); padding: 10px 12px; display: grid; gap: 6px; background: var(--sw-surface); cursor: pointer; text-align: start; font: inherit; color: inherit; }
    .cards-m .c:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 2px; }
    .cards-m .c .r1 { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .cards-m .c .r1 .t1 { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); min-inline-size: 0; }
    .cards-m .c .r3 { display: flex; gap: 6px; flex-wrap: wrap; }
    .two { grid-template-columns: minmax(0, 1fr); }
    .btn { min-block-size: 44px; }
    .btn.sm { min-block-size: 36px; }
    .item { grid-template-columns: minmax(0, 1fr); }
  }
  @media (prefers-reduced-motion: reduce) {
    .skl { animation: none; }
  }
`];export{u as E,h as T,g as a,v as b,b as e,k as m};
