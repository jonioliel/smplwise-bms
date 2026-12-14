import"./health-log-export-Bu9aXr-L.js";import{G as m,ht as p,A as l,hu as u,b as i,ag as v,gz as w,hv as h,hw as f,q as E,gA as y}from"./index-DUYSY_1M.js";import{t as s}from"./system-a-CsraKCgn.js";import{S as O}from"./system-diagnostics-CF6Gehga.js";import"./confirm-dialog-DFbrznTf.js";import"./toast-controller-BPX0Tkjm.js";import"./live-logs-BxHEKTsk.js";import"./sw-logo-art-PLtEZJxU.js";import"./static-gbcIEKRC.js";import"./settings--hr0GRD7.js";import"./long-lists-BmMr7-Wc.js";import"./skins-DeFImP5I.js";import"./plan-view-CURo7ZDG.js";import"./bubble-chrome-vUBxa7KU.js";import"./system-b-pZp5mf3m.js";import"./live-D-GYNWhD.js";import"./ha-sync-status-OyMQta92.js";import"./plan-quality-BDb_rO4h.js";import"./quality-mode-CVcMxTQs.js";import"./map-DX5tplRc.js";const o={server:"2.53.0",bridge:"0.10.9",home:"2026.11.2"};async function A(a,n){const t=a.tab;a.busy=!0,a.setError(t,"");try{const r=await h({"onboarding.enabled":n?"true":"false"});a.settings=r.settings,f(p(r.settings["onboarding.enabled"])),a.flash(n?s("רשימת תחילת העבודה הופעלה"):s("רשימת תחילת העבודה כובתה"),3e3)}catch(r){a.setError(t,E(r))}finally{a.busy=!1}}function S(a){const n=m(),t=n?p(a.settings?.["onboarding.enabled"]):!0,r=y(),c=a.ha?.sync,g=a.ha?.integration?.active_version??a.ha?.bridge.integration_version??null,e=s("לא ידוע"),b="2.64.0",d=a.errorOf("support");return i`<div class="sections" data-support>
    ${d?i`<div class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${d}</div>`:l}
    <sw-card heading=${s("תחילת עבודה")} subheading=${s("רשימה מסודרת של מה מגדירים קודם, עם קישור לכל מסך")} data-support-onboarding>
      <div class="row"><span class="lbl">${s("רשימת תחילת העבודה")}<span class="muted">${s("נפתחת מעצמה למי שמגדיר את המערכת ומוצגת בשורה מתחת ללשוניות. בהתקנה חדשה היא מופעלת מעצמה; בהתקנה קיימת היא כבויה עד שמפעילים אותה כאן.")}</span></span>
        <sw-toggle controlled data-set-onboarding label=${t?s("מופעלת"):s("כבויה")} ?checked=${t} ?disabled=${!n||!a.canEdit||a.busy} @change=${$=>void A(a,v($))}></sw-toggle></div>
      <div class="row"><span class="lbl">${s("אצלך")}<span class="muted">${r?s("הסתרת את הרשימה: היא לא נפתחת מעצמה ואין לה שורה. אפשר להציג אותה שוב."):s("הרשימה מוצגת אצלך כל עוד היא מופעלת בהתקנה.")}</span></span>
        <span class="end">${r?i`<sw-button size="sm" variant="ghost" icon="info" data-support-onboarding-restore @click=${()=>void w().then(()=>a.requestUpdate())}>${s("הצג שוב")}</sw-button>`:l}<sw-button size="sm" data-support-onboarding-open @click=${()=>window.location.hash=u}>${s("לרשימה")}</sw-button></span></div>
    </sw-card>
    <sw-card heading=${s("גרסאות")} subheading=${s("את הגרסאות האלה מצרפים לכל פנייה לתמיכה")} data-support-versions>
      <div class="row"><span class="lbl">${s("Arx (השרת)")}<span class="muted">${s("גם בהגדרות ‹ עדכונים ובכותרת של בריאות ועבודות")}</span></span><span class="ltr" data-version="server">${n?a.version||e:o.server}</span></div>
      <div class="row"><span class="lbl">${s("ממשק (הדפדפן)")}<span class="muted">${s("הגרסה שהדפדפן טען; אחרי עדכון היא שונה מהשרת עד שמרעננים את הדף")}</span></span><span class="ltr" data-version="ui">${n?b:o.server}</span></div>
      <div class="row"><span class="lbl">${s("גשר Arx")}<span class="muted">${s("הרכיב שמחבר את Arx למערכת הבית")}</span></span><span class="ltr" data-version="bridge">${n?g??e:o.bridge}</span></div>
      <div class="row"><span class="lbl">${s("מערכת הבית")}<span class="muted">${s("כפי שדווחה בחיבור האחרון")}</span></span><span class="ltr" data-version="home">${n?c?.ha_version??e:o.home}</span></div>
    </sw-card>
    ${!n||a.canEdit?i`<health-log-export></health-log-export>`:i`<sw-card heading=${s("יומן מצונזר לתמיכה")}><div class="muted">${s("רק מי שמגדיר את המערכת יכול להוריד את היומן.")}</div></sw-card>`}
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
