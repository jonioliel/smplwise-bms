import"./health-log-export-CVPwlOpW.js";import{O as m,iC as p,A as l,iD as u,b as t,as as v,hb as w,iE as h,iF as f,z as E,hc as y}from"./index-DPJXFNu7.js";import{t as s}from"./system-a-Qz7Fs-qj.js";import{S as O}from"./system-diagnostics-_P1ycemr.js";import"./confirm-dialog-lrBIhUt1.js";import"./toast-controller-BPX0Tkjm.js";import"./live-logs-CpTVcaV4.js";import"./sw-logo-art-PLtEZJxU.js";import"./static-DnWuDqZ5.js";import"./read-back-Ck8SJ4iZ.js";import"./settings-B0_lZzZ1.js";import"./long-lists-ASL7n6ll.js";import"./skins-B8VbFxXG.js";import"./plan-view-CiNXnskF.js";import"./bubble-chrome-D6SZKjb7.js";import"./system-b-P_LyJwTK.js";import"./live-lIaxqaAU.js";import"./ha-sync-status-Cjq5xrek.js";import"./plan-quality-BsMgRN8v.js";import"./quality-mode-B9oVSbds.js";import"./map-DGW42eSU.js";const o={server:"2.53.0",bridge:"0.10.9",home:"2026.11.2"};async function S(a,n){const r=a.tab;a.busy=!0,a.setError(r,"");try{const i=await h({"onboarding.enabled":n?"true":"false"});a.settings=i.settings,f(p(i.settings["onboarding.enabled"])),a.flash(n?s("רשימת תחילת העבודה הופעלה"):s("רשימת תחילת העבודה כובתה"),3e3)}catch(i){a.setError(r,E(i))}finally{a.busy=!1}}function A(a){const n=m(),r=n?p(a.settings?.["onboarding.enabled"]):!0,i=y(),c=a.ha?.sync,b=a.ha?.integration?.active_version??a.ha?.bridge.integration_version??null,e=s("לא ידוע"),g="2.80.0",d=a.errorOf("support");return t`<div class="sections" data-support>
    ${d?t`<div class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${d}</div>`:l}
    <sw-card heading=${s("תחילת עבודה")} subheading=${s("רשימה מסודרת של מה מגדירים קודם, עם קישור לכל מסך")} data-support-onboarding>
      <div class="row"><span class="lbl">${s("רשימת תחילת העבודה")}<span class="muted">${s("נפתחת מעצמה למי שמגדיר את המערכת ומוצגת בשורה מתחת ללשוניות. בהתקנה חדשה היא מופעלת מעצמה; בהתקנה קיימת היא כבויה עד שמפעילים אותה כאן.")}</span></span>
        <sw-toggle controlled data-set-onboarding label=${r?s("מופעלת"):s("כבויה")} ?checked=${r} ?disabled=${!n||!a.canEdit||a.busy} @change=${$=>void S(a,v($))}></sw-toggle></div>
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
  </div>`}O.tabViews.support=A;
