import"./health-log-export-C8RlTQJj.js";import{N as $,hl as l,A as p,hm as u,b as i,ap as v,g4 as w,hn as h,ho as f,z as E,g5 as y}from"./index-quW4A4Qy.js";import{t as s}from"./system-a-I7d_brFW.js";import{S as O}from"./system-diagnostics-CcgqLRi8.js";import"./confirm-dialog-CjXj-M4o.js";import"./toast-controller-BPX0Tkjm.js";import"./live-logs-Cpaf6JGV.js";import"./sw-logo-art-PLtEZJxU.js";import"./static-LEgRnv2M.js";import"./read-back-eUMdqEI1.js";import"./settings-CF_N9cGd.js";import"./ha-bridge-DWmhCklh.js";import"./long-lists-DylBGJgC.js";import"./skins-Clyjii79.js";import"./skin-control-BLX-cGOK.js";import"./bubble-chrome-E0fhNrC5.js";import"./system-b-WkQLmzW2.js";import"./edit-conflict-box-BKnNBc8J.js";import"./sw-edit-conflict-ggtdMzc-.js";import"./shared-edit-tLRCOwGK.js";import"./shared-rows-DCTB-7VB.js";import"./live-CwXAA-nC.js";import"./ha-sync-status-BN39UoTg.js";import"./plan-quality-CUSQovUX.js";import"./quality-mode-4GYIfFIj.js";import"./map-lI3Q6nJC.js";const o={server:"2.53.0",bridge:"0.10.9",home:"2026.11.2"};async function S(a,r){const t=a.tab;a.busy=!0,a.setError(t,"");try{const n=await h({"onboarding.enabled":r?"true":"false"});a.settings=n.settings,f(l(n.settings["onboarding.enabled"])),a.flash(r?s("רשימת תחילת העבודה הופעלה"):s("רשימת תחילת העבודה כובתה"),3e3)}catch(n){a.setError(t,E(n))}finally{a.busy=!1}}function A(a){const r=$(),t=r?l(a.settings?.["onboarding.enabled"]):!0,n=y(),c=a.ha?.sync,m=a.ha?.integration?.active_version??a.ha?.bridge.integration_version??null,e=s("לא ידוע"),g="2.86.0",d=a.errorOf("support");return i`<div class="sections" data-support>
    ${d?i`<div class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${d}</div>`:p}
    <sw-card heading=${s("תחילת עבודה")} subheading=${s("רשימה מסודרת של מה מגדירים קודם, עם קישור לכל מסך")} data-support-onboarding>
      <div class="row"><span class="lbl">${s("רשימת תחילת העבודה")}<span class="muted">${s("נפתחת מעצמה למי שמגדיר את המערכת ומוצגת בשורה מתחת ללשוניות. בהתקנה חדשה היא מופעלת מעצמה; בהתקנה קיימת היא כבויה עד שמפעילים אותה כאן.")}</span></span>
        <sw-toggle controlled data-set-onboarding label=${t?s("מופעלת"):s("כבויה")} ?checked=${t} ?disabled=${!r||!a.canEdit||a.busy} @change=${b=>void S(a,v(b))}></sw-toggle></div>
      <div class="row"><span class="lbl">${s("אצלך")}<span class="muted">${n?s("הסתרת את הרשימה: היא לא נפתחת מעצמה ואין לה שורה. אפשר להציג אותה שוב."):s("הרשימה מוצגת אצלך כל עוד היא מופעלת בהתקנה.")}</span></span>
        <span class="end">${n?i`<sw-button size="sm" variant="ghost" icon="info" data-support-onboarding-restore @click=${()=>void w().then(()=>a.requestUpdate())}>${s("הצג שוב")}</sw-button>`:p}<sw-button size="sm" data-support-onboarding-open @click=${()=>window.location.hash=u}>${s("לרשימה")}</sw-button></span></div>
    </sw-card>
    <sw-card heading=${s("גרסאות")} subheading=${s("את הגרסאות האלה מצרפים לכל פנייה לתמיכה")} data-support-versions>
      <div class="row"><span class="lbl">${s("Arx (השרת)")}<span class="muted">${s("גם בהגדרות ‹ עדכונים ובכותרת של בריאות ועבודות")}</span></span><span class="ltr" data-version="server">${r?a.version||e:o.server}</span></div>
      <div class="row"><span class="lbl">${s("ממשק (הדפדפן)")}<span class="muted">${s("הגרסה שהדפדפן טען; אחרי עדכון היא שונה מהשרת עד שמרעננים את הדף")}</span></span><span class="ltr" data-version="ui">${r?g:o.server}</span></div>
      <div class="row"><span class="lbl">${s("גשר Arx")}<span class="muted">${s("הרכיב שמחבר את Arx למערכת הבית")}</span></span><span class="ltr" data-version="bridge">${r?m??e:o.bridge}</span></div>
      <div class="row"><span class="lbl">${s("מערכת הבית")}<span class="muted">${s("כפי שדווחה בחיבור האחרון")}</span></span><span class="ltr" data-version="home">${r?c?.ha_version??e:o.home}</span></div>
    </sw-card>
    ${!r||a.canEdit?i`<health-log-export></health-log-export>`:i`<sw-card heading=${s("יומן מצונזר לתמיכה")}><div class="muted">${s("רק מי שמגדיר את המערכת יכול להוריד את היומן.")}</div></sw-card>`}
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
