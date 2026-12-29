import"./health-log-export-DGu70hAG.js";import{O as g,iZ as l,A as p,i_ as u,b as t,as as v,hx as w,i$ as h,j0 as f,z as y,hy as E}from"./index-D41VHIkH.js";import{t as s}from"./system-a-jYDruszb.js";import{S as O}from"./system-diagnostics-BBVcanCs.js";import"./confirm-dialog-D8pRy_oV.js";import"./toast-controller-BPX0Tkjm.js";import"./live-logs-BfbLwpWp.js";import"./sw-logo-art-PLtEZJxU.js";import"./static-DAF3GkpB.js";import"./read-back-B6di2sbg.js";import"./settings-Dkw8_mo9.js";import"./long-lists-DcJaOP-f.js";import"./skins-D7jD4yTN.js";import"./skin-control-BLX-cGOK.js";import"./bubble-chrome-BujlOzMb.js";import"./system-b-DAIJ-0O6.js";import"./edit-conflict-box-BH3Q4Sfe.js";import"./sw-edit-conflict-Di5DSi5x.js";import"./shared-rows-Bni_r6H2.js";import"./live-BRyqNN9Q.js";import"./ha-sync-status-BVpjj1PH.js";import"./plan-quality-BbUZPQpd.js";import"./quality-mode-BL6saiB-.js";import"./map-LYTvwfcF.js";const o={server:"2.53.0",bridge:"0.10.9",home:"2026.11.2"};async function S(a,r){const n=a.tab;a.busy=!0,a.setError(n,"");try{const i=await h({"onboarding.enabled":r?"true":"false"});a.settings=i.settings,f(l(i.settings["onboarding.enabled"])),a.flash(r?s("רשימת תחילת העבודה הופעלה"):s("רשימת תחילת העבודה כובתה"),3e3)}catch(i){a.setError(n,y(i))}finally{a.busy=!1}}function x(a){const r=g(),n=r?l(a.settings?.["onboarding.enabled"]):!0,i=E(),c=a.ha?.sync,m=a.ha?.integration?.active_version??a.ha?.bridge.integration_version??null,e=s("לא ידוע"),b="2.85.0",d=a.errorOf("support");return t`<div class="sections" data-support>
    ${d?t`<div class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${d}</div>`:p}
    <sw-card heading=${s("תחילת עבודה")} subheading=${s("רשימה מסודרת של מה מגדירים קודם, עם קישור לכל מסך")} data-support-onboarding>
      <div class="row"><span class="lbl">${s("רשימת תחילת העבודה")}<span class="muted">${s("נפתחת מעצמה למי שמגדיר את המערכת ומוצגת בשורה מתחת ללשוניות. בהתקנה חדשה היא מופעלת מעצמה; בהתקנה קיימת היא כבויה עד שמפעילים אותה כאן.")}</span></span>
        <sw-toggle controlled data-set-onboarding label=${n?s("מופעלת"):s("כבויה")} ?checked=${n} ?disabled=${!r||!a.canEdit||a.busy} @change=${$=>void S(a,v($))}></sw-toggle></div>
      <div class="row"><span class="lbl">${s("אצלך")}<span class="muted">${i?s("הסתרת את הרשימה: היא לא נפתחת מעצמה ואין לה שורה. אפשר להציג אותה שוב."):s("הרשימה מוצגת אצלך כל עוד היא מופעלת בהתקנה.")}</span></span>
        <span class="end">${i?t`<sw-button size="sm" variant="ghost" icon="info" data-support-onboarding-restore @click=${()=>void w().then(()=>a.requestUpdate())}>${s("הצג שוב")}</sw-button>`:p}<sw-button size="sm" data-support-onboarding-open @click=${()=>window.location.hash=u}>${s("לרשימה")}</sw-button></span></div>
    </sw-card>
    <sw-card heading=${s("גרסאות")} subheading=${s("את הגרסאות האלה מצרפים לכל פנייה לתמיכה")} data-support-versions>
      <div class="row"><span class="lbl">${s("Arx (השרת)")}<span class="muted">${s("גם בהגדרות ‹ עדכונים ובכותרת של בריאות ועבודות")}</span></span><span class="ltr" data-version="server">${r?a.version||e:o.server}</span></div>
      <div class="row"><span class="lbl">${s("ממשק (הדפדפן)")}<span class="muted">${s("הגרסה שהדפדפן טען; אחרי עדכון היא שונה מהשרת עד שמרעננים את הדף")}</span></span><span class="ltr" data-version="ui">${r?b:o.server}</span></div>
      <div class="row"><span class="lbl">${s("גשר Arx")}<span class="muted">${s("הרכיב שמחבר את Arx למערכת הבית")}</span></span><span class="ltr" data-version="bridge">${r?m??e:o.bridge}</span></div>
      <div class="row"><span class="lbl">${s("מערכת הבית")}<span class="muted">${s("כפי שדווחה בחיבור האחרון")}</span></span><span class="ltr" data-version="home">${r?c?.ha_version??e:o.home}</span></div>
    </sw-card>
    ${!r||a.canEdit?t`<health-log-export></health-log-export>`:t`<sw-card heading=${s("יומן מצונזר לתמיכה")}><div class="muted">${s("רק מי שמגדיר את המערכת יכול להוריד את היומן.")}</div></sw-card>`}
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
  </div>`}O.tabViews.support=x;
