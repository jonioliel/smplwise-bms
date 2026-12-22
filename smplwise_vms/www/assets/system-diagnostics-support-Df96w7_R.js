import"./health-log-export-CU2Uk3fs.js";import{O as m,io as p,A as l,ip as u,b as t,as as v,h8 as w,iq as h,ir as f,z as E,h9 as y}from"./index-CZLAsixg.js";import{t as s}from"./system-a-CVBALDJK.js";import{S as O}from"./system-diagnostics-lJfKtC2S.js";import"./confirm-dialog-DzhYwtmQ.js";import"./toast-controller-BPX0Tkjm.js";import"./live-logs-Cvsa2RP4.js";import"./sw-logo-art-PLtEZJxU.js";import"./static-DGZZR0Eq.js";import"./read-back-rdLglCud.js";import"./settings-DwStoAjP.js";import"./long-lists-BGG-y6VI.js";import"./skins-1HWgDs4n.js";import"./plan-view-CgZNK2gF.js";import"./bubble-chrome-01HhWr6G.js";import"./system-b-d0guCstc.js";import"./live-BdLWkmIy.js";import"./ha-sync-status--8NgRQlj.js";import"./plan-quality-BLHVcLku.js";import"./quality-mode-oHTaSQZT.js";import"./map-DDoIKLuP.js";const o={server:"2.53.0",bridge:"0.10.9",home:"2026.11.2"};async function S(a,n){const i=a.tab;a.busy=!0,a.setError(i,"");try{const r=await h({"onboarding.enabled":n?"true":"false"});a.settings=r.settings,f(p(r.settings["onboarding.enabled"])),a.flash(n?s("רשימת תחילת העבודה הופעלה"):s("רשימת תחילת העבודה כובתה"),3e3)}catch(r){a.setError(i,E(r))}finally{a.busy=!1}}function A(a){const n=m(),i=n?p(a.settings?.["onboarding.enabled"]):!0,r=y(),c=a.ha?.sync,b=a.ha?.integration?.active_version??a.ha?.bridge.integration_version??null,e=s("לא ידוע"),g="2.78.0",d=a.errorOf("support");return t`<div class="sections" data-support>
    ${d?t`<div class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${d}</div>`:l}
    <sw-card heading=${s("תחילת עבודה")} subheading=${s("רשימה מסודרת של מה מגדירים קודם, עם קישור לכל מסך")} data-support-onboarding>
      <div class="row"><span class="lbl">${s("רשימת תחילת העבודה")}<span class="muted">${s("נפתחת מעצמה למי שמגדיר את המערכת ומוצגת בשורה מתחת ללשוניות. בהתקנה חדשה היא מופעלת מעצמה; בהתקנה קיימת היא כבויה עד שמפעילים אותה כאן.")}</span></span>
        <sw-toggle controlled data-set-onboarding label=${i?s("מופעלת"):s("כבויה")} ?checked=${i} ?disabled=${!n||!a.canEdit||a.busy} @change=${$=>void S(a,v($))}></sw-toggle></div>
      <div class="row"><span class="lbl">${s("אצלך")}<span class="muted">${r?s("הסתרת את הרשימה: היא לא נפתחת מעצמה ואין לה שורה. אפשר להציג אותה שוב."):s("הרשימה מוצגת אצלך כל עוד היא מופעלת בהתקנה.")}</span></span>
        <span class="end">${r?t`<sw-button size="sm" variant="ghost" icon="info" data-support-onboarding-restore @click=${()=>void w().then(()=>a.requestUpdate())}>${s("הצג שוב")}</sw-button>`:l}<sw-button size="sm" data-support-onboarding-open @click=${()=>window.location.hash=u}>${s("לרשימה")}</sw-button></span></div>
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
  </div>`}O.tabViews.support=A;
