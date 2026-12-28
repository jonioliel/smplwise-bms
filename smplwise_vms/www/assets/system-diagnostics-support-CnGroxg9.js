import"./health-log-export-CifnTUAh.js";import{O as $,iP as l,A as p,iQ as u,b as t,as as v,ho as w,iR as h,iS as f,z as E,hp as y}from"./index-DLhdW910.js";import{t as s}from"./system-a-DdwXJt_9.js";import{S as O}from"./system-diagnostics-JTx_Qv4x.js";import"./confirm-dialog-DPswgjhw.js";import"./toast-controller-BPX0Tkjm.js";import"./live-logs-7DtnhZzi.js";import"./sw-logo-art-PLtEZJxU.js";import"./static-6sYmRNft.js";import"./read-back-BggK0SWA.js";import"./settings-zD4B7pXD.js";import"./long-lists-R4WARb_e.js";import"./skins-DSo9NKAD.js";import"./skin-control-BLX-cGOK.js";import"./bubble-chrome-CDpJi_E6.js";import"./system-b-BGKYl8r9.js";import"./edit-conflict-box-DFZNh3rP.js";import"./sw-edit-conflict-D5AVCUs_.js";import"./shared-rows-Batrk1Ec.js";import"./live-CiZpopvV.js";import"./ha-sync-status-By2gn6zs.js";import"./plan-quality-h2uZKjcq.js";import"./quality-mode-DwPOGEHG.js";import"./map-BJTfhVsn.js";const o={server:"2.53.0",bridge:"0.10.9",home:"2026.11.2"};async function S(a,i){const n=a.tab;a.busy=!0,a.setError(n,"");try{const r=await h({"onboarding.enabled":i?"true":"false"});a.settings=r.settings,f(l(r.settings["onboarding.enabled"])),a.flash(i?s("רשימת תחילת העבודה הופעלה"):s("רשימת תחילת העבודה כובתה"),3e3)}catch(r){a.setError(n,E(r))}finally{a.busy=!1}}function A(a){const i=$(),n=i?l(a.settings?.["onboarding.enabled"]):!0,r=y(),c=a.ha?.sync,m=a.ha?.integration?.active_version??a.ha?.bridge.integration_version??null,e=s("לא ידוע"),b="2.83.0",d=a.errorOf("support");return t`<div class="sections" data-support>
    ${d?t`<div class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${d}</div>`:p}
    <sw-card heading=${s("תחילת עבודה")} subheading=${s("רשימה מסודרת של מה מגדירים קודם, עם קישור לכל מסך")} data-support-onboarding>
      <div class="row"><span class="lbl">${s("רשימת תחילת העבודה")}<span class="muted">${s("נפתחת מעצמה למי שמגדיר את המערכת ומוצגת בשורה מתחת ללשוניות. בהתקנה חדשה היא מופעלת מעצמה; בהתקנה קיימת היא כבויה עד שמפעילים אותה כאן.")}</span></span>
        <sw-toggle controlled data-set-onboarding label=${n?s("מופעלת"):s("כבויה")} ?checked=${n} ?disabled=${!i||!a.canEdit||a.busy} @change=${g=>void S(a,v(g))}></sw-toggle></div>
      <div class="row"><span class="lbl">${s("אצלך")}<span class="muted">${r?s("הסתרת את הרשימה: היא לא נפתחת מעצמה ואין לה שורה. אפשר להציג אותה שוב."):s("הרשימה מוצגת אצלך כל עוד היא מופעלת בהתקנה.")}</span></span>
        <span class="end">${r?t`<sw-button size="sm" variant="ghost" icon="info" data-support-onboarding-restore @click=${()=>void w().then(()=>a.requestUpdate())}>${s("הצג שוב")}</sw-button>`:p}<sw-button size="sm" data-support-onboarding-open @click=${()=>window.location.hash=u}>${s("לרשימה")}</sw-button></span></div>
    </sw-card>
    <sw-card heading=${s("גרסאות")} subheading=${s("את הגרסאות האלה מצרפים לכל פנייה לתמיכה")} data-support-versions>
      <div class="row"><span class="lbl">${s("Arx (השרת)")}<span class="muted">${s("גם בהגדרות ‹ עדכונים ובכותרת של בריאות ועבודות")}</span></span><span class="ltr" data-version="server">${i?a.version||e:o.server}</span></div>
      <div class="row"><span class="lbl">${s("ממשק (הדפדפן)")}<span class="muted">${s("הגרסה שהדפדפן טען; אחרי עדכון היא שונה מהשרת עד שמרעננים את הדף")}</span></span><span class="ltr" data-version="ui">${i?b:o.server}</span></div>
      <div class="row"><span class="lbl">${s("גשר Arx")}<span class="muted">${s("הרכיב שמחבר את Arx למערכת הבית")}</span></span><span class="ltr" data-version="bridge">${i?m??e:o.bridge}</span></div>
      <div class="row"><span class="lbl">${s("מערכת הבית")}<span class="muted">${s("כפי שדווחה בחיבור האחרון")}</span></span><span class="ltr" data-version="home">${i?c?.ha_version??e:o.home}</span></div>
    </sw-card>
    ${!i||a.canEdit?t`<health-log-export></health-log-export>`:t`<sw-card heading=${s("יומן מצונזר לתמיכה")}><div class="muted">${s("רק מי שמגדיר את המערכת יכול להוריד את היומן.")}</div></sw-card>`}
    <sw-card heading=${s("דיווח על תקלה")} subheading=${s("מה לשלוח, כדי שאפשר יהיה לבדוק בלי לחזור אליכם עם שאלות")} data-support-report>
      <ol class="steps">
        <li>${s("כתבו מה קרה, באיזה מסך ובאיזו שעה, ומה ציפיתם שיקרה.")}</li>
        <li>${s("צלמו את המסך, יחד עם הודעת השגיאה אם הופיעה.")}</li>
        <li>${s("הורידו יומן מצונזר של השעה האחרונה (הכרטיס למעלה), או של חלון הזמן שבו זה קרה.")}</li>
        <li>${s('צרפו את הגרסאות מהכרטיס "גרסאות".')}</li>
        <li>${s("שלחו הכול למי שהתקין את המערכת או לתמיכה של SmplWise.")}</li>
      </ol>
      <div class="muted">${s("היומן לא כולל וידאו, תמונות, תוכניות, סיסמאות, מפתחות או כתובות: הם מוסתרים לפני ההורדה, וכל הורדה נרשמת באודיט.")}</div>
    </sw-card>
  </div>`}O.tabViews.support=A;
