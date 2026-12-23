import"./health-log-export-CxNrZ4gx.js";import{O as m,ix as p,A as l,iy as u,b as t,as as v,hb as w,iz as h,iA as f,z as y,hc as E}from"./index-BK3WaSAh.js";import{t as s}from"./system-a-DjO1kfUq.js";import{S as O}from"./system-diagnostics-CywgE3Ri.js";import"./confirm-dialog-BNA_D__2.js";import"./toast-controller-BPX0Tkjm.js";import"./live-logs-D6wYgkX9.js";import"./sw-logo-art-PLtEZJxU.js";import"./static-Kto_3Niq.js";import"./read-back-Do3qNnOU.js";import"./settings-DJgM-HEq.js";import"./long-lists-DpMf2FTu.js";import"./skins-DwvXeWQ0.js";import"./plan-view-CF0wMWnv.js";import"./bubble-chrome-E861B6D5.js";import"./system-b-DhajEX9h.js";import"./live-rBgLmieH.js";import"./ha-sync-status-CBohY42u.js";import"./plan-quality-DsQnY87X.js";import"./quality-mode-C8l1EABX.js";import"./map-Bm9kA5RX.js";const o={server:"2.53.0",bridge:"0.10.9",home:"2026.11.2"};async function A(a,n){const r=a.tab;a.busy=!0,a.setError(r,"");try{const i=await h({"onboarding.enabled":n?"true":"false"});a.settings=i.settings,f(p(i.settings["onboarding.enabled"])),a.flash(n?s("רשימת תחילת העבודה הופעלה"):s("רשימת תחילת העבודה כובתה"),3e3)}catch(i){a.setError(r,y(i))}finally{a.busy=!1}}function S(a){const n=m(),r=n?p(a.settings?.["onboarding.enabled"]):!0,i=E(),c=a.ha?.sync,b=a.ha?.integration?.active_version??a.ha?.bridge.integration_version??null,e=s("לא ידוע"),g="2.79.0",d=a.errorOf("support");return t`<div class="sections" data-support>
    ${d?t`<div class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${d}</div>`:l}
    <sw-card heading=${s("תחילת עבודה")} subheading=${s("רשימה מסודרת של מה מגדירים קודם, עם קישור לכל מסך")} data-support-onboarding>
      <div class="row"><span class="lbl">${s("רשימת תחילת העבודה")}<span class="muted">${s("נפתחת מעצמה למי שמגדיר את המערכת ומוצגת בשורה מתחת ללשוניות. בהתקנה חדשה היא מופעלת מעצמה; בהתקנה קיימת היא כבויה עד שמפעילים אותה כאן.")}</span></span>
        <sw-toggle controlled data-set-onboarding label=${r?s("מופעלת"):s("כבויה")} ?checked=${r} ?disabled=${!n||!a.canEdit||a.busy} @change=${$=>void A(a,v($))}></sw-toggle></div>
      <div class="row"><span class="lbl">${s("אצלך")}<span class="muted">${i?s("הסתרת את הרשימה: היא לא נפתחת מעצמה ואין לה שורה. אפשר להציג אותה שוב."):s("הרשימה מוצגת אצלך כל עוד היא מופעלת בהתקנה.")}</span></span>
        <span class="end">${i?t`<sw-button size="sm" variant="ghost" icon="info" data-support-onboarding-restore @click=${()=>void w().then(()=>a.requestUpdate())}>${s("הצג שוב")}</sw-button>`:l}<sw-button size="sm" data-support-onboarding-open @click=${()=>window.location.hash=u}>${s("לרשימה")}</sw-button></span></div>
    </sw-card>
    <sw-card heading=${s("גרסאות")} subheading=${s("את הגרסאות האלה מצרפים לכל פנייה לתמיכה")} data-support-versions>
      <div class="row"><span class="lbl">${s("Arx (השרת)")}<span class="muted">${s("גם בהגדרות ‹ עדכונים ובכותרת של בריאות ועבודות")}</span></span><span class="ltr" data-version="server">${n?a.version||e:o.server}</span></div>
      <div class="row"><span class="lbl">${s("ממשק (הדפדפן)")}<span class="muted">${s("הגרסה שהדפדפן טען; אחרי עדכון היא שונה מהשרת עד שמרעננים את הדף")}</span></span><span class="ltr" data-version="ui">${n?g:o.server}</span></div>
      <div class="row"><span class="lbl">${s("גשר Arx")}<span class="muted">${s("הרכיב שמחבר את Arx למערכת הבית")}</span></span><span class="ltr" data-version="bridge">${n?b??e:o.bridge}</span></div>
      <div class="row"><span class="lbl">${s("מערכת הבית")}<span class="muted">${s("כפי שדווחה בחיבור האחרון")}</span></span><span class="ltr" data-version="home">${n?c?.ha_version??e:o.home}</span></div>
    </sw-card>
    ${!n||a.canEdit?t`<health-log-export></health-log-export>`:t`<sw-card heading=${s("יומן מצונזר לתמיכה")}><div class="muted">${s("רק מי שמגדיר את המערכת יכול להוריד את היומן.")}</div></sw-card>`}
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
  </div>`}O.tabViews.support=S;
