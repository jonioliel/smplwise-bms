import{dN as r,gD as ce,j as I,z as m,k as p,a as j,w3 as as,q as S,b as n,A as c,af as u,aM as _,u as ze,m as L,w4 as rs,c as De,w5 as ns,w6 as fe,ae as Me,c9 as A,bh as os,F as Ne,bt as Fe,bv as Be,bs as He,bu as Ue,i_ as ee,jb as _e,w7 as ls,w8 as K,w9 as ds,wa as q,wb as cs,wc as C,wd as ps,dQ as hs,we as us,bo as fs,b8 as we,wf as _s,wg as ws,bb as ye,wh as se,mm as ys,dr as gs,wi as ge,wj as me,wk as ms,bw as Xe,bx as bs,wl as te,wm as be,nj as ve,ag as vs}from"./index-DU8L3c91.js";import{a as Ge,U as Ve}from"./wiskey-format-BxIZDZ7r.js";import{P as W,Q as $s,R as M,T as oe,U as ks,V as xs,W as Ss,X as Ws}from"./system-diagnostics-Bf9bd-Zw.js";import{s as Ye}from"./settings-Dj7_dIox.js";import{b as pe}from"./bubble-chrome-B7CNOHss.js";import"./wk-triage-panel-BYXNbprz.js";import{p as qe,P as h,a as l,b as he,c as ie,S as le,d as Ks,s as H,M as As,e as Ts}from"./access-parity-DmUiUwPw.js";import{b as z,p as $e,c as D,s as ke,t as Es,f as Y,a as Os}from"./tts-default-BgkHD2A4.js";import"./sw-table-CDYjjQo-.js";import{listUsers as Cs}from"./access-BT-EXeSe.js";import{R as Rs,s as Is,f as js,w as xe,a as Se}from"./status-text-D7c0qjJl.js";import{s as Ls,C as O}from"./status-css-B7JRMcCh.js";import{c as ae}from"./safe-storage-BOOiiGOc.js";import{V as Ps}from"./wiskey-validation-wyrNLpS4.js";import"./sw-logo-art-PLtEZJxU.js";import"./wiskey-BgiXsg1I.js";import"./static-CdmLtD7H.js";import"./long-lists-DE-M_1OH.js";import"./skins-9ilnBxvT.js";import"./plan-view-BssyoDFW.js";import"./system-a-CU3wMsC0.js";import"./toast-controller-BPX0Tkjm.js";import"./live-BF-1LXyc.js";import"./ha-sync-status-CGAhw8Kp.js";import"./quality-mode-Buq6OvzS.js";import"./map-DVCRJ1KA.js";import"./quality-ladder-Bf10_e-f.js";import"./plan-quality-B-4BBL5D.js";import"./wall-phone-bar-CF4mb12q.js";import"./media-CVriDV1I.js";import"./access-status-CgtplXqN.js";import"./schedules-logic-U1J1N7Nj.js";import"./deep-links-Duw4xg7X.js";import"./events-logic-BhumhV7e.js";import"./day-key-CpLUamnv.js";import"./pad-CImDeuHV.js";var zs=Object.defineProperty,Ds=Object.getOwnPropertyDescriptor,U=(e,s,t,i)=>{for(var a=i>1?void 0:i?Ds(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(a=(i?d(s,t,a):d(a))||a);return i&&a&&zs(s,t,a),a};const Ms=[["overview",r("סקירה")],["users",r("אנשים")],["events",r("אירועים")],["stations",r("עמדות")],["management",r("ניהול")]],Ns=[["phone",r("טלפון")],["photo",r("תמונה")],["credentials",r("אישורי כניסה")],["profile",r("פרופיל")],["access",r("גישה")]],We={none:r("אין"),view:r("צפייה"),manage:r("ניהול"),unknown:r("לא ידוע")},re={ready:r("מחובר"),connecting:r("מתחבר"),ha_unavailable:r("תשתית המערכת אינה זמינה"),ha_not_configured:r("אין גישה לתשתית המערכת"),not_installed:r("WisKey אינו מותקן"),forbidden:r("WisKey דחה את החשבון"),error:r("שגיאה"),not_configured:r("לא הוגדר"),shares_service_identity:r("משתמש בזהות השירות")},Fs={ok:r("התקבלה תשובה"),not_asked:r("לא נבדק"),not_ready:r("הערוץ אינו מחובר"),forbidden:r("WisKey דחה את הבקשה"),unauthorized:r("WisKey דחה את הבקשה"),rate_limited:r("נבדק הרגע - נסו שוב בעוד כמה שניות"),busy:r("ממתין לבקשה קודמת"),timeout:r("לא התקבלה תשובה בזמן"),invalid_response:r("התשובה אינה בפורמט המוכר"),ha_unavailable:r("תשתית המערכת אינה זמינה")},Bs={ok:r("פעילה"),not_attempted:r("לא נוסתה"),"n/a":r("לא רלוונטי")},Hs={service_identity_is_admin:r("זהות השירות היא מנהל ב־WisKey. זה המצב הנוכחי של הכתיבות הקיימות (שחרור דלת, אנשים, כרטיסים)."),background_shares_service_identity:r("ערוץ הרקע עדיין משתמש בזהות השירות (מנהל). אחרי שבעל המוצר יוצר משתמש רקע ייעודי ומגדיר את האסימון שלו, הערוץ מתפצל לחיבור משלו."),background_is_admin:r("חשבון הרקע הוא מנהל ב־WisKey. הוא אמור להיות משתמש רגיל עם צפייה בסקירה בלבד."),background_cannot_read_overview:r("לחשבון הרקע אין צפייה בסקירה, ולכן ערוץ הרקע לא יקבל נתונים."),background_has_more_than_overview:r('לחשבון הרקע יש הרשאות מעבר לסקירה. ההמלצה: כל שאר האזורים והשדות ברמת "אין".'),background_scope_is_all_stations:r("חשבון הרקע רואה את כל העמדות. ההמלצה: היקף עמדות מפורש וצר."),background_authorization_unavailable:r("לא התקבלה תשובת הרשאות מערוץ הרקע."),background_subscribe_not_live:r("ההרשמה לעדכונים של ערוץ הרקע אינה פעילה; הערוץ מתעדכן רק בבדיקה תקופתית."),service_subscribe_not_live:r("ההרשמה לעדכונים של זהות השירות אינה פעילה."),connection_locked:r("החיבור נעול ב־WisKey. קריאות יידחו עד שהמשתמש יפתח אותו ב־WisKey; Arx לא מנסה לעקוף."),idle_or_reauth_configured:r("ב־WisKey מוגדר זמן נעילה או אימות חוזר. אם הם יחולו על חיבור של Arx, פעולות יידחו עד שיפתחו בחלון האינטרקום.")},Us={service:r("זהות השירות"),background:r("ערוץ הרקע")};function Xs(e){return e==="ready"?"live":e==="connecting"?"unknown":e==="forbidden"?"forbidden":e==="error"?"error":e==="shares_service_identity"?"stale":"offline"}let R=class extends j{constructor(){super(...arguments),this.bare=!1,this.data=null,this.busy=!1,this.error=""}async run(){this.busy=!0,this.error="";try{this.data=await as()}catch(e){this.error=S(e)}finally{this.busy=!1}}renderAuth(e,s){if(!e)return n`<div class="muted" data-wk-diag-auth-state>${s}</div>`;const t=e.security,i=e.station_scope;return n`
      <div class="facts" data-wk-diag-identity>
        <span>${e.is_admin?r("מנהל ב־WisKey"):e.is_admin===!1?r("לא מנהל"):r("מנהל: לא ידוע")}</span>
        <span>${e.allowed===!1?r("הגישה נדחתה"):e.allowed?r("הגישה מאושרת"):r("גישה: לא ידוע")}</span>
        <span>${r("עמדות:")} ${i.kind==="all"?r("כולן"):i.kind==="explicit"?r("{n} מפורשות",{n:i.count??i.ids.length}):r("לא ידוע")}</span>
        ${t?n`<span>${t.locked?r("החיבור נעול"):t.locked===!1?r("החיבור פתוח"):r("נעילה: לא ידוע")}${t.idle_minutes?` · idle ${r("{n} דק׳",{n:t.idle_minutes})}`:""}${t.reauth_sensitive?` · ${r("אימות חוזר")}`:""}</span>`:n`<span class="muted">${r("אין הגדרת נעילה ב־WisKey")}</span>`}
      </div>
      <div class="chips" aria-label=${r("אזורים")}>${Ms.map(([a,o])=>n`<span class="chip ${e.areas[a]==="none"?"":"on"}">${o}: ${We[e.areas[a]]}</span>`)}</div>
      <div class="chips" aria-label=${r("שדות")}>${Ns.map(([a,o])=>n`<span class="chip ${e.fields[a]==="none"?"":"on"}">${o}: ${We[e.fields[a]]}</span>`)}</div>`}renderIdentity(e,s,t){const i=re[s.state]??s.state;return n`<div class="block" data-wk-diag=${t}>
      <div class="head"><span>${e}</span><sw-badge kind=${Xs(s.state)} label=${i}></sw-badge></div>
      <div class="facts">
        ${s.wiskey_version?n`<span>WisKey <bdi>${s.wiskey_version}</bdi></span>`:c}
        <span>${r("הרשמה לעדכונים:")} ${Bs[s.subscribe]??s.subscribe}</span>
      </div>
      ${this.renderAuth(s.authorization,Fs[s.authorization_state]??s.authorization_state)}
    </div>`}renderChannels(e){return n`<div class="block" data-wk-diag="channels">
      <div class="head"><span>${r("פקודות מותרות לכל ערוץ")}</span></div>
      <div class="facts"><span>${r("ערוץ הרקע:")} <bdi>${e.background.join(", ")}</bdi></span></div>
      <div class="facts"><span>${r("זהות השירות, קריאה:")} <bdi>${e.service.reads.join(", ")}</bdi></span></div>
      <div class="facts"><span>${r("זהות השירות, כתיבה:")} <bdi>${e.service.writes.join(", ")}</bdi></span></div>
    </div>`}renderFinding(e){return n`<div class="finding ${e.level}" data-wk-diag-finding=${e.code}><b>${Us[e.subject]}:</b> ${Hs[e.code]??e.code}</div>`}summary(){const e=W().sum,s=this.data;return this.busy?W().sum.loading:s?$s(e.diag,{service:re[s.service.state]??s.service.state,background:re[s.background.state]??s.background.state}):this.error?e.diagFailed:e.diagIdle}updated(){this.bare&&M(this,{card:"diagnostics",summary:this.summary(),present:u()&&_("system.configure")})}render(){if(!u())return c;if(!_("system.configure"))return c;const e=this.data;return n`<sw-card heading=${this.bare?"":r("WisKey רואה את Arx כ־")} subheading=${this.bare?"":r("קריאה בלבד: מה ש־WisKey מדווח על זהות החיבורים של Arx אליו. הבדיקה נעשית לפי בקשה.")} data-wk-diag-card>
      <div class="block">
        <div class="head"><span class="muted">${e?n`${r("נבדק ב־")}<bdi>${Ge(e.generated_at,ze(),Ve)}</bdi>`:r("עדיין לא נבדק")}</span>
          <sw-button size="sm" variant="primary" icon="refresh" data-wk-diag-run ?disabled=${this.busy} @click=${()=>this.run()}>${this.busy?r("בודק…"):e?r("בדיקה מחדש"):r("בדיקה")}</sw-button></div>
        ${this.error?n`<div class="err" role="alert">${this.error}</div>`:c}
      </div>
      ${e?n`${this.renderIdentity(r("זהות השירות (המשתמש של ה־add-on)"),e.service,"service")}
            ${this.renderIdentity(r("ערוץ הרקע"),e.background,"background")} ${this.renderChannels(e.channels)}
            ${e.findings.length?n`<div class="findings">${e.findings.map(s=>this.renderFinding(s))}</div>`:c}`:c}
    </sw-card>`}};R.styles=I`
    :host {
      display: block;
    }
    .block {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .block:last-of-type {
      border-block-end: 0;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-weight: var(--sw-fw-medium);
    }
    ${ce}
    .facts {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 14px;
      font-size: var(--sw-fs-sm);
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .chip {
      padding: 2px 8px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      font-size: var(--sw-fs-xs);
    }
    .chip.on {
      background: var(--sw-accent-soft);
    }
    .finding {
      padding: 6px 10px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
      line-height: 1.45;
      background: var(--sw-surface-2);
    }
    .finding.warn {
      background: var(--sw-warning-soft);
    }
    .findings {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding-block-start: 10px;
    }
    .err {
      align-self: flex-start;
      padding: 2px 12px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      overflow-wrap: anywhere;
    }
    bdi {
      unicode-bidi: isolate;
    }
    /* POLISH4-WP7: on a phone the head (label + check key) wraps and the key takes the line; the facts stack */
    @media (max-width: 767px) {
      .head {
        flex-wrap: wrap;
      }
      .head sw-button {
        flex: 1 1 100%;
      }
      .facts {
        flex-direction: column;
        gap: 4px;
      }
    }
  `;U([m({type:Boolean,reflect:!0})],R.prototype,"bare",2);U([p()],R.prototype,"data",2);U([p()],R.prototype,"busy",2);U([p()],R.prototype,"error",2);R=U([L("system-wiskey-diagnostics")],R);var Gs=Object.defineProperty,Vs=Object.getOwnPropertyDescriptor,T=(e,s,t,i)=>{for(var a=i>1?void 0:i?Vs(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(a=(i?d(s,t,a):d(a))||a);return i&&a&&Gs(s,t,a),a};const Ys=["off","everyone","roles"];let v=class extends j{constructor(){super(...arguments),this.bare=!1,this.view=null,this.draft=null,this.busy=!1,this.message="",this.error="",this.failed="",this.absent=!1,this.gen=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){this.gen+=1,super.disconnectedCallback()}async load(){const e=++this.gen;if(this.failed="",!(!u()||!_("system.configure")))try{const s=await rs();if(e!==this.gen)return;this.view=s,this.draft={...s.settings,roles:[...s.settings.roles],stations:[...s.settings.stations]}}catch(s){if(e!==this.gen)return;!(s instanceof De)||s.status===404?this.absent=!0:this.failed=S(s)}}patch(e){this.draft&&(this.draft={...this.draft,...e},this.message="",this.error="")}toggle(e,s,t){if(!this.draft)return;const i=this.draft[e].filter(a=>a!==s);this.patch({[e]:t?[...i,s]:i})}dirty(){const e=this.view?.settings,s=this.draft;if(!e||!s)return!1;const t=(i,a)=>i.length===a.length&&[...i].sort().join(`
`)===[...a].sort().join(`
`);return e.mode!==s.mode||e.sound!==s.sound||!t(e.roles,s.roles)||!t(e.stations,s.stations)}async save(){const e=this.draft;if(!(!e||this.busy||!this.dirty())){this.busy=!0,this.error="";try{const s=await ns(e);this.view=s,this.draft={...s.settings,roles:[...s.settings.roles],stations:[...s.settings.stations]},this.message=fe().setting.saved}catch(s){this.error=S(s)}finally{this.busy=!1}}}summary(){const e=this.view?.settings;return this.failed?W().sum.failed:e?oe(ks(e.mode,e.roles.length,e.stations.length,e.sound),this.dirty()):W().sum.loading}updated(){this.bare&&M(this,{card:"calls",summary:this.summary(),present:u()&&_("system.configure")&&!this.absent})}render(){if(!u()||!_("system.configure")||this.absent)return c;const e=fe().setting,s=this.bare?"":e.title;if(this.failed)return n`<sw-card heading=${s} data-call-banner-setting="error"><div class="row"><span class="lbl">${e.error}</span><sw-button size="lg" variant="ghost" icon="refresh" @click=${()=>void this.load()}>${e.retry}</sw-button></div></sw-card>`;const t=this.view,i=this.draft;if(!t||!i)return c;const a={off:e.off,everyone:e.everyone,roles:e.roles},o=i.mode==="roles"&&i.roles.length===0;return n`<sw-card heading=${s} subheading=${this.bare?"":e.sub} data-call-banner-setting="ready" data-mode=${i.mode}>
      <div class="row"><span class="lbl">${e.mode}<span class="muted">${e.modeText}</span></span>
        <sw-field class="ctl"><select data-call-banner-mode ?disabled=${this.busy} @change=${d=>this.patch({mode:d.target.value})}>
          ${Ys.map(d=>n`<option value=${d} ?selected=${i.mode===d}>${a[d]}</option>`)}
        </select></sw-field></div>
      ${i.mode==="roles"?n`<div class="row stack" data-call-banner-roles><span class="lbl">${e.rolesLabel}${o?n`<span class="muted" role="alert">${e.needRole}</span>`:c}</span>
            <div class="checks">${t.roles.map(d=>n`<label><input type="checkbox" data-call-banner-role=${d.id} .checked=${i.roles.includes(d.id)} ?disabled=${this.busy}
              @change=${x=>this.toggle("roles",d.id,x.target.checked)} />${d.name}</label>`)}</div></div>`:c}
      ${i.mode!=="off"?n`<div class="row stack" data-call-banner-stations><span class="lbl">${e.stationsLabel}<span class="muted">${i.stations.length?"":e.stationsAll}</span></span>
              ${t.stations.length?n`<div class="checks">${t.stations.map(d=>n`<label><input type="checkbox" data-call-banner-station=${d.id} .checked=${i.stations.includes(d.id)} ?disabled=${this.busy}
                    @change=${x=>this.toggle("stations",d.id,x.target.checked)} />${d.name||"—"}</label>`)}</div>`:n`<span class="muted">${e.stationsNone}</span>`}</div>
            <div class="row"><span class="lbl">${e.sound}<span class="muted">${e.soundText}</span></span>
              <label class="one"><sw-toggle size="sm" labelHidden in-label data-call-banner-sound label=${e.sound} .checked=${i.sound} ?disabled=${this.busy} @change=${d=>this.patch({sound:Me(d)})}></sw-toggle></label></div>`:c}
      <div class="foot">
        <sw-button variant="primary" icon="check" data-save-call-banner ?disabled=${!this.dirty()||o||this.busy} @click=${()=>void this.save()}>${e.save}</sw-button>
        ${this.message?n`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:c}
        ${this.error?n`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:c}
      </div>
    </sw-card>`}};v.styles=[Ye,I`
      /* no box of its own: while nothing is drawn (loading, an older backend) the settings column's gap is not taken */
      :host {
        display: contents;
        --sw-ctl-h-md: max(44px, var(--sw-touch-desktop, 44px));
        --sw-ctl-h-sm: max(44px, var(--sw-touch-desktop, 44px));
      }
      .checks {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 16px;
      }
      .checks label,
      label.one {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-block-size: 44px;
        cursor: pointer;
      }
      input[type='checkbox'] {
        inline-size: 18px;
        block-size: 18px;
        accent-color: var(--sw-accent);
      }
      .row.stack {
        flex-direction: column;
        align-items: stretch;
      }
      .row.stack .lbl {
        flex: none;
      }
    `,pe];T([m({type:Boolean,reflect:!0})],v.prototype,"bare",2);T([p()],v.prototype,"view",2);T([p()],v.prototype,"draft",2);T([p()],v.prototype,"busy",2);T([p()],v.prototype,"message",2);T([p()],v.prototype,"error",2);T([p()],v.prototype,"failed",2);T([p()],v.prototype,"absent",2);v=T([L("system-call-banner")],v);const qs=()=>os("system/wiskey-pairing"),Js=()=>Ne("system/wiskey-pairing/probe"),Qs=e=>Ne("system/wiskey-pairing/repair",{confirm:!0,pause_rotation:e}),Zs=600*1e3;function et(e,s=Date.now()){if(!e)return!0;const t=Date.parse(e.at);return!Number.isFinite(t)||s-t>Zs}const Ke={paired:A("מצומד: WisKey מקבל את המפתח של Arx"),not_paired:A("לא מצומד"),unknown:A("לא ידוע עדיין")},st={SET:A("הגדרה"),POL:A("מדיניות"),PAIR:A("צימוד"),WK:A("צד WisKey"),OWN:A("פעולת בעלים"),RUN:A("הפעלה מחדש")};function tt(e){const s=new Map;for(const t of e){const i=s.get(t.group)??[];i.push(t),s.set(t.group,i)}return[...s.entries()]}function it(e){const s={on:0,off:0,blocked:0,unknown:0};for(const t of e)s[t.state]+=1;return s}const Z={r_provider_local:'מקור הווידאו והדיבור מוגדר "Arx (וידאו בלבד)", ולכן החיבור הישיר ל־WisKey לא מופעל.',f_provider_local:'בהגדרות › מתגי מסכי כניסה › מקור הווידאו והדיבור: "WisKey (וידאו ודיבור)", ואז הפעלה מחדש של Arx.',r_key_missing:"אין מפתח צימוד, ולכן Arx לא חותם על פקודות אל WisKey.",f_key_missing:'צימוד מחדש בבלוק "חיבור Arx ל-WisKey" למעלה.',r_key_unreadable:"לא ניתן לפענח את מפתח הגשר במכונה הזו.",f_key_unreadable:'צימוד מחדש בבלוק "חיבור Arx ל-WisKey" למעלה.',r_key_rotated:"מפתח הגשר הוחלף; החיבור הישיר של WisKey (גרסה 1) לא מקבל מפתח עם מזהה מפתח.",f_key_rotated:'צימוד מחדש בבלוק "חיבור Arx ל-WisKey" למעלה, עם כיבוי החלפת מפתח הגשר.',r_join_not_started:"החיבור הישיר לא פעיל כרגע.",f_join_not_started:'Arx מפעיל אותו לבד, בלי הפעלה מחדש, כש"מקור הווידאו והדיבור" הוא WisKey ומפתח הצימוד תקין; אם זה לא קורה - "בדוק חיבור חתום" בבלוק "חיבור Arx ל-WisKey" למעלה.',r_join_starting:"החיבור הישיר {what} כעת.",f_join_starting:"אין צורך בהפעלה מחדש: רעננו את הדף בעוד רגע.",r_join_error:"החיבור הישיר נכשל ({error}); Arx ינסה שוב לבד.",f_join_error:'"בדוק חיבור חתום" בבלוק "חיבור Arx ל-WisKey" למעלה.',r_not_proven:"עוד לא הוכח ש־WisKey מקבל את החתימה של Arx.",f_not_proven:'"בדוק חיבור חתום" בבלוק "חיבור Arx ל-WisKey" למעלה.',r_refused:"WisKey דחה את החתימה של Arx בבדיקה האחרונה.",f_refused:'ראו את ההנחיות בבלוק "חיבור Arx ל-WisKey" למעלה.',r_feed_not_listed:"Arx בוחר ב־WisKey לפי רשימת הפקודות שבערוץ השירות, ושם פקודות המדיה לא מופיעות ({why}).",f_feed_not_listed:"פריט פתוח בפיתוח: WisKey יפרסם את פקודות המדיה ברשימה, או ש־Arx יבחר לפי הגילוי החתום. לא פעולה של בעל המערכת.",r_feed_no_talk:"ברשימת הפקודות של ערוץ השירות אין את פקודות הדיבור.",f_feed_no_talk:"פריט פתוח בפיתוח (כמו בשורה של הווידאו).",r_direct_no_media:"בגילוי החתום (direct/capabilities) חסרות פקודות מדיה: {missing}.",f_direct_no_media:"עדכון WisKey לגרסה שמפרסמת אותן (בהתקנה ידנית - בעל המערכת).",r_no_talk_audio:"WisKey לא מציע את צליל העמדה בתוך שיחה (station_talk_audio) בגילוי החתום.",f_no_talk_audio:"עדכון WisKey (בהתקנה ידנית - בעל המערכת).",r_media_off:'המתג "מדיה של העמדות" כבוי.',f_media_off:"בהגדרות › מתגי מסכי כניסה: מדיה של העמדות - וידאו (או וידאו ודיבור).",r_media_no_talk:'המתג "מדיה של העמדות" מוגדר לווידאו בלבד.',f_media_no_talk:"בהגדרות › מתגי מסכי כניסה: מדיה של העמדות - וידאו ודיבור.",r_listen_off:'המתג "האזנה לעמדה" כבוי.',f_listen_off:"בהגדרות › מתגי מסכי כניסה: האזנה לעמדה.",r_listen_no_downlink:"הגילוי החתום האחרון של WisKey לא מציע האזנה לעמדה (station_talk_audio עם הבחירה media/talk_open.parameters.listen).",f_listen_no_downlink:'עדכון WisKey לגרסה שמציעה אותה (בהתקנה ידנית - בעל המערכת), ואז "בדוק חיבור חתום".',r_listen_offer_rejected:"WisKey מציע את station_talk_audio בצורה אחרת מזו ש־Arx קורא (arx.station_talk_audio.v1, בחירה, ברירת מחדל כבויה), ולכן Arx לא משתמש בה.",f_listen_offer_rejected:"פריט פתוח מול WisKey; לא פעולה של בעל המערכת.",r_listen_unknown:"עוד לא ידוע אם WisKey מציע האזנה לעמדה: אין גילוי חתום (לא מהחיבור הישיר ולא מבדיקה).",f_listen_unknown:'"בדוק חיבור חתום" בבלוק "חיבור Arx ל-WisKey" למעלה.',r_policy_b:"מדיניות B: Arx לא מתקין ולא מנהל את WisKey, והתכונה זמינה רק בהתקנה מנוהלת.",f_policy_b:"ממתין להתקנה מנוהלת (בעבודה, צוות ההתקנה המנוהלת). לא מפעילים את wiskey.auto_install ידנית.",r_owner_on_not_permitted:"הפעלת ההתקנה המנוהלת חסומה בגרסה הזו (OWNER_ON_PERMITTED).",f_owner_on_not_permitted:"ממתין לגרסה עם ההתקנה המנוהלת ואישור בעל המערכת.",r_service_grant_manual:"בהתקנה ידנית אין ב־WisKey כותב להרשאת השירות (native_service_grants_v1), ולכן WisKey עונה service_grant_required.",f_service_grant_manual:"תיפתר עם ההתקנה המנוהלת, או כשבעל המערכת יגדיר הרשאת שירות ב־WisKey (לפי הנחיות WisKey).",r_not_built:"הזרימה לא בנויה עדיין ב־Arx (קבוע בנייה כבוי).",f_not_built:"פריט פיתוח פתוח; אין מה להפעיל כרגע.",r_peer_receipt_off:"מתג אישור הקבלה של WisKey (wiskey.peer_receipt) כבוי, וקריאת רישום העמיתים לא בנויה.",f_peer_receipt_off:"פריט פיתוח פתוח; אין מה להפעיל כרגע.",r_acr5_off:"מתגי הקריאה החוזרת של WisKey כבויים ({on} מתוך 4 פעילים).",f_acr5_off:"הגדרות › אבטחה › WisKey.",r_doors_unmapped:"{count} דלתות של WisKey לא משויכות לממסר בעמדה, ופתיחה שלהן נדחית.",f_doors_unmapped:"הגדרות › הקמה › שיוך דלתות: אשרו את ההצעות או שייכו ידנית.",r_windows_off:"חלונות הדלת כבויים (doors.windows.enabled).",f_windows_off:"חלונות דלת › הגדרות.",r_emergency_off:"פתיחת חירום כבויה (doors.emergency.enabled / open_enabled).",f_emergency_off:"חלונות דלת › חירום (מנהל מערכת, עם אישור).",r_automation_off:"פתיחת דלת מאוטומציה כבויה (doors.automation_open).",f_automation_off:"הגדרות › הקמה › פתיחת דלתות מאוטומציה.",r_lock_unsupported:"WisKey מסמן נעילת חירום כלא נתמכת (emergency_secure_unsupported_v1).",f_lock_unsupported:"ממתין ל־WisKey.",r_template_off:"שליחת תבניות וואטסאפ דרך WisKey כבויה (messaging.template_send).",f_template_off:"הגדרות ההודעות › תבניות וואטסאפ.",r_owner_excluded:"פקודות אישור כפול של WisKey מוחרגות בהחלטת בעל המערכת (ההרשאות של Arx הן הסמכות).",f_owner_excluded:"אין צורך להפעיל.",r_probe_unknown:"לא ידוע אם WisKey מקבל את החתימה (הבדיקה לא הסתיימה או לא הגיעה ל־WisKey).",f_probe_unknown:'"בדוק חיבור חתום" שוב.',r_check_failed:"לא ניתן לבדוק כרגע ({error}).",joinState_starting:"מופעל",joinState_connecting:"מתחבר",joinState_stopping:"נעצר",row_direct_api:"החיבור הישיר ל־WisKey (גילוי, זהות שירות)",row_w10_video:"וידאו של עמדה דרך WisKey",row_w10_talk:"דיבור דו־כיווני עם עמדה",row_w10_sound:"צליל העמדה בתוך שיחה",row_listen:"האזנה לעמדה בלי שיחה",row_native_people_writes:"כתיבת אנשים חתומה (Native, שרשרת אישור)",row_service_writer:"כותב השירות של WisKey (יצירה, עדכון, קוד, ביטול זמני)",row_readback:"קריאה חוזרת של הרשאות אדם מ־WisKey",row_csv_preview:"תצוגה מקדימה מאומתת ב־WisKey לייבוא CSV",row_capture_lease:"קליטת כרטיס בחתימה (capture lease)",row_door_release:"פתיחת דלת מ־Arx",row_programs_save:"שמירת תוכניות החזקה פתוחה בעמדה",row_door_windows:"חלונות דלת",row_emergency_open:"פתיחת חירום",row_emergency_lock:"נעילת חירום",row_door_automations:"פתיחת דלת מאוטומציה",row_feature_host:"מארח התכונות של WisKey",row_live_media_feature:"מדיה חיה לתכונות (media ingress)",row_template_send:"שליחת תבניות וואטסאפ דרך WisKey (גרסה 2)",row_template_queue:"תור תבניות וגרסה 3",row_event_cursor:"סמן אירועים עמיד (חידוש אחרי ניתוק)",row_relay_map_stage:"העברת מפת הממסרים ל־WisKey",row_job_approvals:"אישור כפול של WisKey",row_managed_install:"התקנה ועדכון מנוהלים של WisKey",row_generation_journal:"יומן דורות ותחזוקה של ההתקנה",grp_connection:"חיבור",grp_media:"מדיה ודיבור",grp_people:"אנשים",grp_doors:"דלתות",grp_messaging:"הודעות",grp_events:"אירועים",grp_install:"התקנה",link_accessTab:"הגדרות › מתגי מסכי כניסה",link_setup:"הגדרות › הקמה",link_securityWiskey:"הגדרות › אבטחה › WisKey",link_doorWindows:"חלונות דלת",link_bridgeTab:"הגדרות › גשר Arx"},Je=Fe("en","i18n/wiskey-feature-status","en"),at={he:Z,en:Je},rt=Object.keys(Z),nt={"#/system/diagnostics?tab=access-control":"accessTab","#/system/setup":"setup","#/system/security/wiskey":"securityWiskey","#/wiskey/door-windows":"doorWindows","#/system/diagnostics?tab=ha":"bridgeTab"},ot=Object.fromEntries(rt.filter(e=>e.startsWith("grp_")).map(e=>[Z[e],e.slice(4)]));function X(){return Ue(["en"])}const lt=/\{(\w+)\}/g;function N(e,s,t={}){const i=at[s][e];return typeof i!="string"||!i||[...i.matchAll(lt)].map(o=>o[1]).some(o=>!(o in t)||t[o]===null||t[o]===void 0||typeof t[o]=="object")?null:He(i,t)}function dt(e,s){const t=e.params??{};if(typeof t!="object"||Array.isArray(t))return null;const i={...t};if(e.code==="join_starting"){const a=typeof t.state=="string"?t.state:"",o=N(`joinState_${a}`,s);if(!o)return null;i.what=o}return i}function ct(e,s=X()){if(s==="he")return e.text;const t=dt(e,s);return t&&N(`r_${e.code}`,s,t)||e.text}function pt(e,s=X()){return!e.fix||s==="he"?e.fix:N(`f_${e.code}`,s)||e.fix}function ht(e,s=X()){return s==="he"?e.label:N(`row_${e.key}`,s)||e.label}function ut(e,s=X()){const t=ot[e];return s==="he"||!t?e:N(`grp_${t}`,s)||e}function ft(e,s=X()){const t=nt[e.href];return s==="he"||!t?e.label:N(`link_${t}`,s)||e.label}Be("i18n/wiskey-feature-status",{he:Z,en:Je});const Qe={lbl_bridge:"גשר Arx בתשתית המערכת",lbl_component:"רכיב WisKey",lbl_key:"מפתח הצימוד",lbl_acceptance:"WisKey מקבל את המפתח",lbl_discovery:"חוזה הגילוי (פקודות מדיה ודיבור)",lbl_provider:"מקור הווידאו והדיבור",lbl_rotation:"החלפת מפתח הגשר",lbl_events:"אירועי דלת אחרי הפעלה מחדש",lbl_last_error:"שגיאה אחרונה",l_bridge_ok:"הגשר מותקן ({version}) ומצומד; הוא שולח עדכון חתום כל דקה.",l_bridge_not_paired:"הגשר עוד לא צומד ל־Arx.",l_bridge_silent:"הגשר צומד, אבל לא שלח עדכון חתום מאז {since}. כנראה שהוא לא טעון או שהקוד שלו שונה מזה של Arx.",l_bridge_update_pending:"גרסת הגשר שרצה ({active}) שונה מהגרסה שהותקנה ({installed}); נדרשת הפעלה מחדש של תשתית המערכת.",l_bridge_rejected:"הגשר שולח עדכונים חתומים, אבל Arx דוחה אותם ({count} מאז {since}): הגשר חותם בקוד צימוד אחר מזה של Arx.",l_bridge_rejected_after_repair:"אחרי הצימוד מחדש הגשר עדיין חותם בקוד הישן: Arx דוחה את העדכונים שלו ({count} מאז {since}). הקוד החדש לא הגיע לגשר.",l_component_managed:"WisKey {version} · התקנה מנוהלת על ידי Arx.",l_component_manual:"WisKey {version} · התקנה ידנית (בעל המערכת מעדכן את WisKey בעצמו).",l_component_unknown:'גרסת WisKey לא ידועה כרגע: ערוץ השירות אל WisKey במצב "{feed}".',l_key_ok:"יש מפתח צימוד והוא יכול לחתום. טביעה: {fingerprint}.",l_key_missing:"אין מפתח צימוד: Arx לא יכול לחתום על שום פקודה אל WisKey.",l_key_unreadable:"מפתח הגשר שמור, אבל לא ניתן לפענח אותו במכונה הזו (למשל אחרי שחזור גיבוי ממכונה אחרת).",l_key_rotated:"מפתח הגשר הוחלף (החלפת מפתח). WisKey מקבל רק את קוד הצימוד המקורי, ולכן Arx לא חותם אליו יותר.",l_accepted:"WisKey קיבל את החתימה של Arx וזיהה אותו כזהות שירות ({checked}).",l_refused:"WisKey דחה את החתימה של Arx ({code}): הקוד שאצלו לא תואם את המפתח של Arx, או שהגשר לא טעון אצלו.",l_probe_key:'לא נשלחה בדיקה: אין מפתח שיכול לחתום (ראו "מפתח הצימוד").',l_unreachable:"לא ניתן היה להגיע לחיבור הישיר של WisKey ({code}). אולי גרסת WisKey לא כוללת אותו, או ש־WisKey לא טעון.",l_probe_error:"הבדיקה לא הסתיימה ({code}); התוצאה לא ידועה.",l_probe_not_run:"עוד לא נבדק מול WisKey.",l_discovery_ok:"חוזה גילוי {protocol} גרסה {schema}: {listed} מתוך 6 פקודות המדיה והדיבור מפורסמות.",l_discovery_talk_missing:"WisKey מפרסם וידאו אבל לא את ארבע פקודות הדיבור ({missing}).",l_discovery_media_missing:"WisKey לא מפרסם את פקודות המדיה של העמדות ({missing}).",l_discovery_feed:"לפי ערוץ השירות: וידאו {video}, דיבור {talk} (לא נבדק בחיבור הישיר).",l_discovery_unknown:"חוזה הגילוי לא נקרא עדיין.",l_discovery_clock:"השעונים של Arx ו־WisKey רחוקים מדי זה מזה ({why}); פקודות חתומות יידחו.",l_provider_auto:"Arx בוחר לבד: החיבור הישיר של WisKey, ואם הוא לא זמין - הנתיב החתום דרך תשתית המערכת.",l_provider_local:'מקור הווידאו והדיבור מוגדר "Arx (וידאו בלבד)": Arx לא מדבר עם העמדות דרך WisKey, גם כשהצימוד תקין.',l_provider_feed_gate:'מקור הווידאו והדיבור מוגדר "WisKey (וידאו ודיבור)", אבל Arx בוחר ב־WisKey רק לפי רשימת הפקודות שבערוץ השירות, ושם פקודות המדיה לא מופיעות ({why}). לכן וידאו ודיבור לא עוברים דרך WisKey, גם כשהצימוד והחיבור הישיר תקינים.',l_provider_feed_no_talk:"ערוץ השירות מפרסם את פקודות הווידאו אבל לא את פקודות הדיבור, ולכן דיבור לא עובר דרך WisKey.",l_rotation_off:"החלפת מפתח הגשר כבויה; קוד הצימוד המקורי נשאר בתוקף.",l_rotation_risk:"החלפת מפתח הגשר מופעלת. החלפה תמחק את קוד הצימוד המקורי מהגשר, ו־WisKey יפסיק לקבל את Arx.",l_rotation_blocked_wiskey:"החלפת מפתח הגשר חסומה כל עוד WisKey מותקן: WisKey מאמת את Arx רק מול קוד הצימוד המקורי, וההחלפה מוחקת אותו מהגשר.",l_rotation_done:'מפתח הגשר כבר הוחלף; זה מה שמנתק את WisKey (ראו "מפתח הצימוד").',l_events_off:"המשכת אירועי הדלת מ־WisKey כבויה בהתקנה הזו; אירועים שקרו בזמן ש־Arx או WisKey היו כבויים עלולים לחסור.",l_events_not_run:"עוד לא נקראו אירועי דלת מ־WisKey מאז ש־Arx עלה.",l_events_ok:"המשך אחרון {at}: {delivered} אירועים חדשים, {duplicates} כפולים סוננו. {caught}",l_events_gap:"פער באירועי הדלת: {start} עד {end} ({why}). האירועים בטווח הזה לא הגיעו ל־Arx - ההיסטוריה שם לא שלמה.",l_events_unsupported:"גרסת WisKey לא מציעה המשך רציף של אירועים, ולכן אירועים שקרו בזמן ש־Arx או WisKey היו כבויים עלולים לחסור.",l_events_failed:"ההמשך האחרון ({at}) לא הצליח ({code}); Arx ינסה שוב מאותה נקודה. אם WisKey ימחק בינתיים אירועים שעוד לא נקראו - יירשם פער.",l_no_error:"אין שגיאה.",l_error:"{code}",x_bridge_not_paired:"בהגדרות › תשתית המערכת: העתיקו את קוד הצימוד והוסיפו בתשתית המערכת את האינטגרציה SMPLWISE Bridge עם הקוד הזה.",x_bridge_silent:"בתשתית המערכת: הגדרות › מכשירים ושירותים › SMPLWISE Bridge - ודאו שהיא טעונה (בלי שגיאה) והפעילו מחדש את תשתית המערכת. אם זה לא עוזר - צימוד מחדש (למטה).",x_bridge_update_pending:"הפעילו מחדש את תשתית המערכת כדי שהגרסה החדשה של הגשר תיטען.",x_bridge_rejected:'לרוב זו הודעת גילוי ישנה שהחזירה לגשר קוד ישן אחרי הפעלה מחדש של תשתית המערכת. Arx מגרסה 2.39.1 מוחק אותה בעצמו. לחצו "צימוד מחדש" למטה (מנהל מערכת). אם הקוד לא נשלח לגשר אוטומטית - הזינו אותו בגשר כפי שמוצג אחרי הצימוד.',x_bridge_rejected_after_repair:"אם הקוד נשלח אוטומטית: המתינו דקה (הגשר בודק את הקוד מול Arx ומחליף אותו בעצמו); אם השורה נשארת אדומה - הפעילו מחדש את תשתית המערכת. אם הקוד לא נשלח: הגדרות › מכשירים ושירותים › SMPLWISE Bridge › מחיקה, ואז הוספת אינטגרציה › SMPLWISE Bridge עם הכתובת והקוד שמוצגים כאן.",x_component_unknown:"בדקו ש־WisKey מותקן וטעון בתשתית המערכת. בהתקנה ידנית בעל המערכת מתקין ומעדכן אותו בעצמו.",x_key_missing:'לחצו "צימוד מחדש" למטה (מנהל מערכת). Arx ייצור קוד צימוד חדש.',x_key_unreadable:'לחצו "צימוד מחדש" למטה (מנהל מערכת). Arx ייצור קוד צימוד חדש במקום המפתח שאי אפשר לפענח.',x_key_rotated:'לחצו "צימוד מחדש" למטה (מנהל מערכת) והשאירו את "לכבות את החלפת מפתח הגשר" מסומן. הקוד החדש יחזור לגשר, ו־WisKey יקבל אותו.',x_refused:"אם הגשר שולח עדכונים (השורה הראשונה תקינה): הפעילו מחדש את תשתית המערכת וודאו שיש רק אינטגרציית SMPLWISE Bridge אחת. אם הגשר שקט - צימוד מחדש (למטה).",x_probe_key:'תקנו קודם את "מפתח הצימוד".',x_unreachable:"ודאו ש־WisKey טעון בתשתית המערכת ובגרסה 2.0.1 ומעלה. בהתקנה ידנית בעל המערכת מעדכן את WisKey. Arx ינסה בינתיים את הנתיב החתום דרך תשתית המערכת.",x_probe_error:'לחצו שוב "בדיקה מול WisKey". אם זה חוזר - בדקו שתשתית המערכת זמינה.',x_probe_not_run:'לחצו "בדיקה מול WisKey".',x_discovery_talk_missing:"עדכנו את WisKey לגרסה שמפרסמת את פקודות הדיבור (בהתקנה ידנית - בעל המערכת).",x_discovery_media_missing:"עדכנו את WisKey לגרסה שמפרסמת את פקודות המדיה של העמדות (בהתקנה ידנית - בעל המערכת).",x_discovery_unknown:'לחצו "בדיקה מול WisKey".',x_discovery_clock:"סנכרנו את השעון של שרת תשתית המערכת (NTP). Arx לא מזיז את השעון שלו.",x_provider_local:'בהגדרות › מתגי מסכי כניסה › מקור הווידאו והדיבור: בחרו "WisKey (וידאו ודיבור)".',x_provider_feed_gate:"זה לא תלוי בצימוד: נדרש עדכון - או ש־WisKey יפרסם את פקודות המדיה גם ברשימת הפקודות של ערוץ השירות, או ש־Arx יבחר לפי הגילוי החתום. פריט פתוח בפיתוח, לא פעולה של בעל המערכת.",x_provider_feed_no_talk:"כמו בשורה למעלה: נדרש עדכון של רשימת הפקודות בערוץ השירות או של בחירת Arx. פריט פתוח בפיתוח.",x_rotation_risk:'אל תלחצו "החלפת מפתח" בכרטיס מפתח הגשר כל עוד WisKey בשימוש. אפשר לכבות את ההחלפה שם, או בצימוד מחדש למטה.',x_rotation_done:"צימוד מחדש (למטה) מחזיר קוד צימוד מקורי.",x_error:"ראו את השורה שמסומנת באדום למעלה.",x_events_off:"המשכת האירועים כובתה במכוון בהגדרת השרת של ההתקנה. כדי להפעיל אותה שוב - פנו לתמיכה.",x_events_not_run:"Arx קורא את האירועים ברגע שערוץ השירות אל WisKey מוכן. אם זה נמשך - בדקו את השורות למעלה.",x_events_gap:"אין מה לתקן ב־Arx: את האירועים שבטווח אפשר לראות ביומן הכניסות (כל עוד WisKey שומר אותם). השורה חוזרת לתקינה 7 ימים אחרי הפער.",x_events_unsupported:"עדכנו את WisKey לגרסה שמפרסמת המשך רציף של אירועים (בהתקנה ידנית - בעל המערכת).",x_events_failed:'אם זה חוזר: בדקו את השורות "מפתח הצימוד" ו"WisKey מקבל את המפתח" למעלה.',s_entry_single:"בתשתית המערכת: הגדרות › מכשירים ושירותים › SMPLWISE Bridge - ודאו שיש רשומה אחת בלבד ושהיא טעונה.",s_restart_infra:"הפעילו מחדש את תשתית המערכת (WisKey קורא את קוד הצימוד מהגשר כשהוא נטען).",s_check_again:'חזרו לכאן ולחצו "בדיקה מול WisKey".',s_update_wiskey:"עדכון WisKey הוא פעולה של בעל המערכת (התקנה ידנית, מדיניות B): התקינו את גרסת WisKey המאושרת (2.0.1 ומעלה) והפעילו מחדש את תשתית המערכת.",s_provider_choose:'בהגדרות › מתגי מסכי כניסה › מקור הווידאו והדיבור: "WisKey (וידאו ודיבור)".',s_announced_sent:"הקוד החדש נשלח לגשר הקיים: הגשר בודק אותו מול Arx ומחליף אותו בעצמו, בלי אישור. אם הגשר עוד לא הוגדר - בתשתית המערכת תופיע בקשה להוסיף את SMPLWISE Bridge; אשרו אותה.",s_announced_wait:'המתינו דקה עד שהגשר ישלח עדכון חתום (השורה "גשר Arx" תהפוך לתקינה).',s_announced_check:'לחצו "בדיקה מול WisKey".',s_manual_delete:"בתשתית המערכת: הגדרות › מכשירים ושירותים › SMPLWISE Bridge › שלוש הנקודות › מחיקה. לפני כן רשמו את האפשרויות שהוגדרו בה (משתמש שירות, האצלת שמירה, הרשאות להפעלה): הן נמחקות עם הרשומה.",s_manual_add:"הוספת אינטגרציה › SMPLWISE Bridge.",s_manual_url:"כתובת: {url} · קוד הצימוד: הקוד שמוצג כאן.",v_since_pairing:"הצימוד",v_video_yes:"כן",v_video_no:"לא",v_talk_yes:"כן",v_talk_no:"לא",v_start_unknown:"לא ידוע",v_caught_until:"Arx מעודכן עד {caught_at}.",v_caught_not_yet:"עוד לא הגיע לסוף הרשימה של WisKey.",v_why_first_start:"Arx התחיל בלי נקודת המשך",v_why_source_replaced:"WisKey הותקן מחדש או שמאגר האירועים שלו אופס",v_why_source_mismatch:"מאגר האירועים של WisKey התחלף",v_why_cursor_ahead:"ההיסטוריה של WisKey חזרה אחורה (שחזור)",v_why_retention_gap:"נקודת ההמשך ישנה מדי: WisKey כבר מחק את האירועים שאחריה",v_why_cursor_invalid:"WisKey לא זיהה את נקודת ההמשך",v_code_direct_connect_refused:"WisKey סגר את החיבור בלי תשובה - החתימה לא אומתה אצלו.",v_code_reply_unauthenticated:"התשובה של WisKey לא חתומה במפתח של Arx.",v_code_direct_identity_invalid:"WisKey החזיר זהות בפורמט לא מוכר.",v_code_direct_unreachable:"החיבור הישיר של WisKey לא נפתח.",v_code_direct_hello_timeout:"WisKey לא פתח את החיבור הישיר בזמן.",v_code_direct_hello_invalid:"פתיחת החיבור הישיר של WisKey בפורמט לא מוכר.",v_code_direct_connect_timeout:"WisKey לא ענה בזמן על בקשת החיבור.",v_code_direct_connect_failed:"החיבור הישיר נכשל.",v_code_bridge_not_paired:"אין מפתח צימוד.",v_code_bridge_key_rotated:"המפתח הוחלף, ו־WisKey לא מקבל מפתח מוחלף.",v_code_outcome_unknown:"לא התקבלה תשובה בזמן.",v_code_connection_closed:"החיבור נסגר באמצע.",v_code_probe_timeout:"הבדיקה לא הסתיימה בזמן.",v_code_clock_skew:"השעונים רחוקים מדי.",link_providerRow:"מקור הווידאו והדיבור"},Ze=Fe("en","i18n/wiskey-pairing-status","en"),_t={he:Qe,en:Ze},wt="#/system/diagnostics?tab=access-control";function G(){return Ue(["en"])}const yt=/\{(\w+)\}/g;function F(e,s,t={}){const i=_t[s][e];return typeof i!="string"||!i||[...i.matchAll(yt)].map(o=>o[1]).some(o=>!(o in t)||t[o]===null||t[o]===void 0||typeof t[o]=="object")?null:He(i,t)}function gt(e,s){const t=e.params??{};if(typeof t!="object"||Array.isArray(t))return null;const i={...t};for(const[a,o]of Object.entries(t)){if(!a.endsWith("_code")||a==="_code")continue;const d=typeof o=="string"?F(`v_${a.slice(0,-5)}_${o}`,s,t):null;if(!d)return null;i[a.slice(0,-5)]=d}return i}function mt(e,s=G()){return s==="he"?e.label:F(`lbl_${e.key}`,s)||e.label}function bt(e,s=G()){if(s==="he")return e.text;const t=gt(e,s);return t&&F(`l_${e.reason}`,s,t)||e.text}function vt(e,s=G()){return!e.fix||s==="he"||!e.fix_code?e.fix:F(`x_${e.fix_code}`,s)||e.fix}function Ae(e,s,t={},i=G()){return i==="he"||!Array.isArray(s)||s.length!==e.length?[...e]:e.map((a,o)=>typeof s[o]=="string"&&F(`s_${s[o]}`,i,t)||a)}function $t(e,s=G()){return s==="he"||e.href!==wt?e.label:F("link_providerRow",s)||e.label}Be("i18n/wiskey-pairing-status",{he:Qe,en:Ze});var kt=Object.defineProperty,xt=Object.getOwnPropertyDescriptor,$=(e,s,t,i)=>{for(var a=i>1?void 0:i?xt(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(a=(i?d(s,t,a):d(a))||a);return i&&a&&kt(s,t,a),a};const St={ok:"live",warn:"stale",blocked:"error",unknown:"unknown"},Wt={ok:r("תקין"),warn:r("לתשומת לב"),blocked:r("חסום"),unknown:r("לא ידוע")},Kt={on:"live",off:"offline",blocked:"error",unknown:"unknown"},At={local:r("Arx (וידאו בלבד)"),auto:r("WisKey (וידאו ודיבור)")},Tt={on:r("פעיל"),off:r("כבוי"),blocked:r("חסום"),unknown:r("לא ידוע")};let y=class extends j{constructor(){super(...arguments),this.bare=!1,this.data=null,this.busy="",this.error="",this.confirming=!1,this.pauseRotation=!0,this.result=null,this.copied=!1,this.showFeatures=null,this.showTriage=null}get featuresShown(){return this.showFeatures??!this.bare}get triageShown(){return this.showTriage??!this.bare}connectedCallback(){super.connectedCallback(),u()&&_("system.configure")&&!ee()&&this.load()}async load(){this.busy="load",this.error="";try{this.data=await qs()}catch(e){this.error=S(e)}finally{this.busy=""}}async probe(){this.busy="probe",this.error="";try{this.data=await Js()}catch(e){this.error=S(e)}finally{this.busy=""}}async repair(){this.busy="repair",this.error="";try{this.result=await Qs(this.pauseRotation),this.data=this.result.status,this.confirming=!1}catch(e){this.error=S(e)}finally{this.busy=""}}async copy(e){try{await navigator.clipboard.writeText(e),this.copied=!0,setTimeout(()=>this.copied=!1,2e3)}catch{this.copied=!1}}renderFacts(e){const s=e.facts;if(e.key==="discovery"&&s.listed&&typeof s.listed=="object"&&Object.keys(s.listed).length){const t=s.listed;return n`<div class="chips" data-wkp-listed>${Object.entries(t).map(([i,a])=>n`<span class="chip ${a?"on":""}"><bdi>${i}</bdi> ${a?"✓":"✗"}</span>`)}</div>`}if(e.key==="provider"){const t=Array.isArray(s.readiness)?s.readiness:[],i=s.row??null;return n`<div class="chips" data-wkp-provider><span class="chip" data-wkp-provider-choice=${String(s.choice??"")}>${At[String(s.choice)]??String(s.choice??"")}</span>
          <span class="chip">${r("רשימת ערוץ השירות:")} <bdi>${s.feed_reason?String(s.feed_reason):r("מפרסמת וידאו")}</bdi></span>
          ${t.map(a=>n`<span class="chip" data-wkp-readiness=${a}><bdi>${a}</bdi></span>`)}</div>
        ${i?n`<a href=${i.href} data-wkp-provider-link>${r('לשורה "{label}"',{label:$t(i)})}</a>`:c}`}return c}renderLine(e){const s=vt(e);return n`<div class="line" data-wkp-line=${e.key} data-state=${e.state}>
      <span class="lbl">${mt(e)}</span>
      <sw-badge kind=${St[e.state]} label=${Wt[e.state]}></sw-badge>
      <div class="body"><span>${bt(e)}</span>${this.renderFacts(e)}${s?n`<span class="fix ${e.state==="blocked"?"blocked":""}" data-wkp-fix>${r("איך מתקנים:")} ${s}</span>`:c}</div>
    </div>`}renderRepair(e){if(!e.repair.available&&!this.result)return c;const s=this.result;return n`<div class="section" data-wkp-repair>
      <h4>${r("צימוד מחדש")}</h4>
      ${s?n`<div class="muted" data-wkp-repair-done>${s.announced?r("נוצר קוד צימוד חדש והוא נשלח לגשר."):r("נוצר קוד צימוד חדש. יש להזין אותו בגשר בתשתית המערכת.")}${s.rotation_paused?` ${r("החלפת מפתח הגשר כובתה.")}`:""}</div>
            ${s.pairing_code?n`<div class="code"><span>${r("קוד הצימוד:")}</span><code data-wkp-code>${s.pairing_code}</code>
                  <sw-button size="sm" icon="copy" @click=${()=>this.copy(s.pairing_code??"")}>${this.copied?r("הועתק"):r("העתקה")}</sw-button></div>`:c}
            <ol data-wkp-repair-steps>${Ae(s.steps,s.step_codes,{url:s.addon_url}).map(t=>n`<li>${t}</li>`)}</ol>`:n`<div class="muted">${e.repair.announce?r("Arx יכול לתקן את זה בעצמו: ליצור קוד צימוד חדש ולשלוח אותו לגשר. פעולה של מנהל מערכת, נרשמת ביומן."):r("Arx יכול לתקן את זה בעצמו: ליצור קוד צימוד חדש (את הקוד מזינים בגשר בתשתית המערכת). פעולה של מנהל מערכת, נרשמת ביומן.")}</div>
            <div><sw-button variant="danger" size="sm" icon="link" data-wkp-repair-open ?disabled=${!!this.busy} @click=${()=>this.confirming=!0}>${r("צימוד מחדש")}</sw-button></div>`}
    </div>`}renderConfirm(e){return this.confirming?n`<sw-dialog open heading=${r("צימוד מחדש של Arx ו־WisKey")} data-wkp-confirm @close=${()=>this.confirming=!1}>
      <div class="dlg">
        <div>${r("Arx ייצור קוד צימוד חדש. עד שהגשר יקבל אותו, פעולות דרך הגשר (פתיחת דלת, פעולות בהתקנים, רשימת המשתמשים) ו־WisKey לא יעבדו, וכל אישור קליטת כרטיס פתוח יבוטל.")}</div>
        <div>${e.repair.announce?r("הקוד יישלח לגשר אוטומטית; ייתכן שתופיע בקשת אישור בתשתית המערכת."):r("בהתקנה הזו הקוד לא נשלח אוטומטית: יוצגו כאן הקוד והשלבים להזנתו בגשר.")}</div>
        <label class="chk"><sw-toggle size="sm" labelHidden in-label label=${r("לכבות גם את החלפת מפתח הגשר (מומלץ: החלפה מנתקת את WisKey)")} data-wkp-pause .checked=${this.pauseRotation} @change=${s=>this.pauseRotation=Me(s)}></sw-toggle>
          <span>${r("לכבות גם את החלפת מפתח הגשר (מומלץ: החלפה מנתקת את WisKey)")}</span></label>
        ${this.error?n`<div class="err" role="alert">${this.error}</div>`:c}
      </div>
      <div class="dfoot"><sw-button variant="ghost" @click=${()=>this.confirming=!1}>${r("ביטול")}</sw-button>
        <sw-button variant="danger" data-wkp-confirm-ok ?disabled=${this.busy==="repair"} @click=${()=>this.repair()}>${this.busy==="repair"?r("מצמד…"):r("צימוד מחדש")}</sw-button></div>
    </sw-dialog>`:c}renderFeature(e){return n`<div class="feat" data-wkp-feature=${e.key} data-state=${e.state}>
      <span>${ht(e)}</span>
      <sw-badge kind=${Kt[e.state]} label=${Tt[e.state]}></sw-badge>
      <div class="reasons">
        ${e.reasons.map(s=>{const t=pt(s);return n`<div class="reason" data-wkp-reason=${s.code}><span class="kind">${st[s.kind]}</span>${ct(s)}${t?n` <span class="how">· ${r("איך מפעילים:")} ${t}</span>`:c}</div>`})}
        ${e.link?n`<a href=${e.link.href} data-wkp-link>${ft(e.link)}</a>`:c}
      </div>
    </div>`}renderFeatures(e){if(!e.features.length)return c;const s=it(e.features);return n`<div class="section" data-wkp-features>
      <div class="top" style="border:0;padding:0">
        <h4>${r("מצב WisKey: תכונות בנויות")}</h4>
        <span class="muted">${r("{n} פעילות",{n:s.on})} · ${r("{n} כבויות",{n:s.off})} · ${r("{n} חסומות",{n:s.blocked})}${s.unknown?` · ${r("{n} לא ידוע",{n:s.unknown})}`:""}</span>
        <span class="sp"></span>
        <sw-button size="sm" variant="ghost" data-wkp-features-toggle @click=${()=>this.showFeatures=!this.featuresShown}>${this.featuresShown?r("הסתרה"):r("הצגה")}</sw-button>
      </div>
      ${this.featuresShown?tt(e.features).map(([t,i])=>n`<div class="group"><h5>${ut(t)}</h5>${i.map(a=>this.renderFeature(a))}</div>`):c}
    </div>`}renderTriage(){return this.bare?n`<div class="section" data-wkp-triage>
        <div class="top" style="border:0;padding:0"><h4>${r("מצב WisKey: התנגשויות והתראות")}</h4><span class="sp"></span>
          <sw-button size="sm" variant="ghost" data-wkp-triage-toggle @click=${()=>this.showTriage=!this.triageShown}>${this.triageShown?r("הסתרה"):r("הצגה")}</sw-button></div>
        ${this.triageShown?n`<wk-triage-panel mode="compact"></wk-triage-panel>`:c}
      </div>`:n`<div class="section" data-wkp-triage>
      <h4>${r("מצב WisKey: התנגשויות והתראות")}</h4>
      <wk-triage-panel mode="compact"></wk-triage-panel>
    </div>`}summary(){const e=W().sum;if(ee())return _e;const s=this.data;return s?`${Ke[s.verdict]} · ${s.talk_ready?e.pairingTalkReady:e.pairingTalkNot}`:this.error?e.failed:e.loading}updated(){this.bare&&M(this,{card:"pairing",summary:this.summary(),present:u()&&_("system.configure")})}render(){if(!u()||!_("system.configure"))return c;const e=this.data,s=ee();return n`<sw-card heading=${this.bare?"":r("חיבור Arx ל-WisKey")} subheading=${this.bare?"":r("האם Arx ו־WisKey מצומדים, מה חסר ואיך משלימים. הבדיקה החתומה היא קריאה בלבד ונרשמת ביומן.")} data-wkp-card>
      ${s?n`<div class="muted" data-wkp-remote>${_e}</div>`:n`<div class="top">
              ${e?n`<sw-badge kind=${e.paired?"live":e.paired===!1?"error":"unknown"} filled label=${Ke[e.verdict]} data-wkp-verdict=${e.verdict}></sw-badge>
                  <span class="muted" data-wkp-talk>${e.talk_ready?r("דיבור דרך WisKey: מוכן"):r("דיבור דרך WisKey: לא מוכן")}</span>`:n`<span class="muted">${this.busy==="load"?r("טוען…"):""}</span>`}
              <span class="sp"></span>
              ${e?.probe?n`<span class="muted" data-wkp-checked>${r("נבדק ב־")}<bdi>${Ge(e.probe.at,ze(),Ve)}</bdi>${et(e.probe)?` · ${r("בדיקה ישנה, מומלץ לבדוק שוב")}`:""}</span>`:c}
              <sw-button size="sm" variant="primary" icon="shield" data-wkp-probe ?disabled=${!!this.busy} @click=${()=>this.probe()}>${this.busy==="probe"?r("בודק…"):r("בדוק חיבור חתום")}</sw-button>
            </div>
            ${this.error&&!this.confirming?n`<div class="err" role="alert" style="margin-block-start:8px">${this.error}</div>`:c}
            ${e?n`<div class="lines">${e.lines.map(t=>this.renderLine(t))}</div>
                  ${e.owner_steps.length?n`<div class="section" data-wkp-steps><h4>${r("מה נדרש מחוץ ל־Arx")}</h4><ol>${Ae(e.owner_steps,e.owner_step_codes).map(t=>n`<li>${t}</li>`)}</ol></div>`:c}
                  ${this.renderRepair(e)} ${this.renderFeatures(e)} ${this.renderTriage()} ${this.renderConfirm(e)}`:c}`}
    </sw-card>`}};y.styles=I`
    :host {
      display: block;
    }
    .top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
      padding-block-end: 10px;
      border-block-end: 1px solid var(--sw-border);
    }
    .top .sp {
      flex: 1 1 auto;
    }
    ${ce}
    .lines {
      display: flex;
      flex-direction: column;
    }
    .line {
      display: grid;
      grid-template-columns: minmax(150px, 220px) auto 1fr;
      align-items: start;
      gap: 4px 12px;
      padding: 9px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .line .lbl {
      font-weight: var(--sw-fw-medium);
    }
    .line .body {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .fix {
      padding: 4px 10px;
      border-radius: var(--sw-r-md);
      background: var(--sw-warning-soft);
      line-height: 1.45;
    }
    .fix.blocked {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .chip {
      padding: 1px 8px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      font-size: var(--sw-fs-xs);
    }
    .chip.on {
      background: var(--sw-accent-soft);
    }
    .section {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding-block: 12px;
      border-block-end: 1px solid var(--sw-border);
    }
    .section:last-child {
      border-block-end: 0;
    }
    h4 {
      margin: 0;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
    }
    ol {
      margin: 0;
      padding-inline-start: 20px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: var(--sw-fs-sm);
      line-height: 1.5;
    }
    .code {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .code code {
      padding: 4px 10px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      font-family: var(--sw-font-mono, monospace);
      direction: ltr;
      unicode-bidi: isolate;
      overflow-wrap: anywhere;
    }
    .err {
      align-self: flex-start;
      padding: 2px 12px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      overflow-wrap: anywhere;
    }
    .group {
      display: flex;
      flex-direction: column;
    }
    .group h5 {
      margin: 8px 0 2px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .feat {
      display: grid;
      grid-template-columns: minmax(170px, 260px) auto 1fr;
      gap: 4px 12px;
      align-items: start;
      padding: 7px 0;
      border-block-end: 1px dashed var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .reasons {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .reason .kind {
      display: inline-block;
      margin-inline-end: 6px;
      padding: 0 6px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      font-size: var(--sw-fs-xs);
    }
    .reason .how {
      color: var(--sw-text-2);
    }
    .dlg {
      display: flex;
      flex-direction: column;
      gap: 10px;
      font-size: var(--sw-fs-sm);
      line-height: 1.5;
    }
    .dfoot {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
      padding-block-start: 12px;
    }
    label.chk {
      display: flex;
      gap: 8px;
      align-items: flex-start;
    }
    bdi {
      unicode-bidi: isolate;
    }
    /* SETTINGS-INTERCOM-CARDS-2401: inside a card of layout a the status lines are a step denser */
    :host([bare]) .line {
      padding: 6px 0;
    }
    :host([bare]) .section {
      padding-block: 8px;
    }
    @media (max-width: 767px) {
      .line,
      .feat {
        grid-template-columns: 1fr auto;
      }
      .line .body,
      .feat .reasons {
        grid-column: 1 / -1;
      }
      .top sw-button {
        flex: 1 1 100%;
      }
    }
  `;$([m({type:Boolean,reflect:!0})],y.prototype,"bare",2);$([p()],y.prototype,"data",2);$([p()],y.prototype,"busy",2);$([p()],y.prototype,"error",2);$([p()],y.prototype,"confirming",2);$([p()],y.prototype,"pauseRotation",2);$([p()],y.prototype,"result",2);$([p()],y.prototype,"copied",2);$([p()],y.prototype,"showFeatures",2);$([p()],y.prototype,"showTriage",2);y=$([L("system-wiskey-pairing")],y);const Et=2e3;function Te(e){const s=e.split(/\r?\n/).map(i=>i.split(/\s+/).filter(Boolean).join(" ")).filter(i=>i.length>0),t=qe({[h.phrases]:e}).phrases.length;return{shown:t,dropped:Math.max(0,s.length-t),builtIn:t===0}}const Ot={off:"dispMediaOff",video:"dispMediaVideo",video_talk:"dispMediaTalk"},Ee=()=>ls.map(e=>[e,l(Ot[e])]),Ct={match:"live",filtered:"neutral",mismatch:"error",partial:"partial",not_permitted:"forbidden",unsupported:"unknown",unavailable:"offline"},Rt=e=>Ct[e]??"unknown",Oe=e=>he(`out_${e}`,"out_unavailable");function It(e){return e.outcome==="filtered"?he(`why_${e.rule??"station_scope"}`,"why_station_scope"):e.outcome==="not_permitted"?l("why_permission"):e.outcome==="mismatch"?l("why_mismatch"):e.outcome==="partial"?l("why_partial"):""}function Ce(e){return!e||e.count===null||e.count===void 0?"—":e.complete?String(e.count):l("notComplete",{n:e.count})}const jt=e=>he(`scr_${e}`,"scr_stations"),es=["overview","events","people","devices"];function Lt(e,s){const t=/^#\/wiskey\/([a-z-]+)$/.exec(e);return t?{native:s(t[1])===!0?e:null,classic:es.includes(t[1])?`${e}?classic=1`:null}:{native:e||null,classic:null}}const J=[{screen:"overview",label:"chk_overview",items:["item_stations_count","item_ringing"]},{screen:"stations",label:"chk_stations",items:["item_stations_count","item_doors","item_technical"]},{screen:"people",label:"chk_people",items:["item_people_count","item_sample_person"]},{screen:"events",label:"chk_events",items:["item_last_events","item_event_filters"]},{screen:"schedules",label:"chk_schedules",items:["item_schedule"]}],de="sw.access.parity.checklist";function Re(e){try{const s=e?.getItem(de);if(!s)return{};const t=JSON.parse(s);if(!t||typeof t!="object"||Array.isArray(t))return{};const i={};for(const a of J){const o=t[a.screen];if(!(!o||typeof o!="object"))for(const d of a.items)o[d]===!0&&((i[a.screen]??={})[d]=!0)}return i}catch{return{}}}function Pt(e,s){try{if(!e)return;Object.keys(s).length?e.setItem(de,JSON.stringify(s)):e.removeItem(de)}catch{}}function zt(e,s,t){const i=JSON.parse(JSON.stringify(e)),a=i[s]??={};return a[t]?delete a[t]:a[t]=!0,Object.keys(a).length||delete i[s],i}function Dt(e){const s={};for(const t of J){const i=e?.[t.screen];if(!(!i||typeof i!="object"))for(const a of t.items)i[a]&&((s[t.screen]??={})[a]=!0)}return s}function Mt(e){const s={};for(const[t,i]of Object.entries(e)){const a=Object.keys(i).filter(o=>i[o]);a.length&&(s[t]=a.sort())}return s}function Ie(e,s){let t=0,i=0;for(const a of s)i+=a.items.length,t+=a.items.filter(o=>e[a.screen]?.[o]).length;return{done:t,all:i}}var Nt=Object.defineProperty,Ft=Object.getOwnPropertyDescriptor,w=(e,s,t,i)=>{for(var a=i>1?void 0:i?Ft(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(a=(i?d(s,t,a):d(a))||a);return i&&a&&Nt(s,t,a),a};const je={[h.callHint]:ie.callHint,[h.talk]:ie.talk,[h.announceScope]:ie.announceScope,[h.phrases]:"",[C]:"off",[q]:"local",[K]:String(ms),[le]:"off",[D]:"",[z]:""};let f=class extends j{constructor(){super(...arguments),this.show="all",this.bare=!1,this.saved=null,this.draft={},this.canEdit=!1,this.busy=!1,this.message="",this.error="",this.failed="",this.readiness=null,this.readinessFailed=!1,this.engines=null,this.enginesState="idle",this.gen=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){this.gen+=1,super.disconnectedCallback()}read(e){const s=qe(e);return{[h.callHint]:s.callHint,[h.talk]:s.talk,[h.announceScope]:s.announceScope,[h.phrases]:String(e[h.phrases]??""),[C]:ps(e),[q]:cs(e),[K]:String(ds(e)),[le]:Ks(e),[D]:$e(e).engine,[z]:$e(e).language}}async load(){const e=++this.gen;if(this.failed="",!u()){this.saved={...je};return}try{const s=await hs();if(e!==this.gen)return;this.saved=this.read(s.settings),this.canEdit=!!s.can_edit&&_("system.configure"),this.show!=="announce"&&this.loadReadiness(),this.show!=="display"&&this.canEdit&&this.enginesState==="idle"&&this.loadEngines()}catch(s){if(e!==this.gen)return;this.failed=S(s)}}async loadReadiness(){if(!u()||!_("system.configure"))return;const e=this.gen;this.readinessFailed=!1;try{const s=await us();e===this.gen&&(this.readiness=s)}catch{e===this.gen&&(this.readinessFailed=!0)}}async loadEngines(){const e=this.gen;this.enginesState="loading";try{const s=await fs();if(e!==this.gen)return;this.engines=s.tts??null,this.enginesState=s.tts?"ready":"unavailable"}catch{e===this.gen&&(this.enginesState="unavailable")}}readinessLine(){if(!u()||!_("system.configure"))return null;const e=we().source;if(this.readinessFailed)return{state:"failed",text:e.failed};const s=_s(this.readiness);if(!s)return{state:"checking",text:e.checking};const t=this.value(q)==="auto";if(s.state==="ok")return{state:"ok",text:t?e.ok:e.okLocal};const i=e.capsKinds[ws(this.readiness)],a=s.codes.map(d=>ye(e.codes[d],{kind:i})).join("; "),o=t?s.state==="partial"?e.videoOnly:e.fallback:"";return{state:s.state,text:`${ye(e.missing,{list:a})}${o?` - ${o}`:""}`}}settled(){const e=this.show!=="announce"&&u()&&_("system.configure")&&!this.readinessFailed&&this.readiness===null,s=this.show!=="display"&&this.canEdit&&(this.enginesState==="idle"||this.enginesState==="loading");return!e&&!s}value(e){return this.draft[e]??this.saved?.[e]??je[e]}set(e,s){const t={...this.draft};if(this.saved&&this.saved[e]===s?delete t[e]:t[e]=s,this.draft=t,this.message="",e===D){const i=this.value(z),a=this.engineLanguages(s);i&&a.length&&!a.includes(i)&&this.set(z,"")}}engineLanguages(e){const s=e||ke(this.engines);return this.engines?.engines.find(t=>t.engine_id===s)?.supported_languages??[]}ttsRows(){const e=Es().setting,s=!u()||!this.canEdit,t=this.value(D),i=this.value(z),a=this.engines?.engines??[],o=this.enginesState==="ready",d=o&&!!t&&!a.some(b=>b.engine_id===t),x=a.find(b=>b.engine_id===ke(this.engines)),V=[["",e.systemDefault],...a.map(b=>[b.engine_id,b.name])];t&&!a.some(b=>b.engine_id===t)&&V.push([t,o?Y(e.missingOption,{engine:t}):t]);const P=this.engineLanguages(t),ue=[["",e.languageAuto],...P.map(b=>[b,`${Os(b)} · ${b}`])];i&&!P.includes(i)&&ue.push([i,o&&P.length?Y(e.missingLanguageOption,{language:i}):i]);const ts=s?n`<span class="muted">${e.engineText}</span>`:d?n`<span class="msg warn" role="status" data-tts-fixed-missing><sw-icon name="warning" size=${13}></sw-icon>${Y(e.missing,{engine:t})}</span>`:this.enginesState==="unavailable"?n`<span class="muted" role="status" data-tts-fixed-list="unavailable">${e.listUnavailable}</span>`:o&&!a.length?n`<span class="muted" role="status" data-tts-fixed-list="empty">${e.noEngines}</span>`:n`<span class="muted">${this.enginesState==="loading"?e.loading:e.engineText}</span>`,is=!t&&x?n`<span class="muted" data-tts-fixed-default-now>${Y(e.systemDefaultNow,{name:x.name})}</span>`:c;return n`<div class="row" data-access-display-tts-engine><span class="lbl">${e.engine}${ts}${is}</span>
        ${this.select(D,V)}</div>
      ${P.length||i?n`<div class="row" data-access-display-tts-language><span class="lbl">${e.language}<span class="muted">${e.languageText}</span></span>
            ${this.select(z,ue)}</div>`:c}`}payload(){const e={...this.draft};if(K in e){const s=se(String(e[K]));if(s===null)return null;e[K]=s}return e}async save(){if(!Object.keys(this.draft).length||this.busy)return;const e=this.payload();if(e){this.busy=!0,this.error="";try{const s=await ys(e);this.saved=this.read(s.settings),this.draft={},gs(),this.message=l("dispSaved"),this.show!=="announce"&&this.loadReadiness()}catch(s){this.error=S(s)}finally{this.busy=!1}}}select(e,s){const t=!u()||!this.canEdit;return n`<sw-field class="ctl"><select data-set-access-display=${e} ?disabled=${t||this.busy} @change=${i=>this.set(e,i.target.value)}>
      ${s.map(([i,a])=>n`<option value=${i} ?selected=${this.value(e)===i}>${a}</option>`)}
    </select></sw-field>`}talkMax(){const e=!u()||!this.canEdit,s=this.value(K),t=se(s)===null;return n`<div class="row" data-access-display-talk-max><span class="lbl">${l("dispTalkMax")}</span>
      <sw-field class="ctl" hint=${t?l("dispTalkMaxInvalid",{min:ge,max:me}):l("dispTalkMaxUnit")}>
        <input type="number" inputmode="numeric" dir="ltr" min=${ge} max=${me} step="1" data-set-access-display=${K}
          aria-label=${l("dispTalkMax")} aria-invalid=${t?"true":"false"} ?disabled=${e||this.busy} .value=${s}
          @input=${i=>this.set(K,i.target.value)} />
      </sw-field></div>`}sourceRow(){const e=we().source,s=this.readinessLine();return n`<div class="row" data-access-display-source>
      <span class="lbl">${e.label}${s?n`<span class="muted" role="status" data-access-display-readiness=${s.state}>${s.text}</span>`:c}</span>
      ${this.select(q,[["local",e.local],["auto",e.auto]])}
    </div>`}cardTitle(){return this.show==="announce"?W().title.announce:l("dispTitle")}summary(){const e=W().sum;if(this.failed)return e.failed;const s=this.saved;if(!s)return e.loading;const t=Object.keys(this.draft).length>0;if(this.show==="announce"){const d=s[h.announceScope]==="station"?l("dispAnnounceStation"):l("dispAnnounceScope"),x=s[D],V=x?this.engines?.engines.find(P=>P.engine_id===x)?.name??x:"";return oe(xs(d,V,Te(s[h.phrases]).shown),t)}const i=s[h.callHint]==="call"?l("dispCallHintCall"):l("dispCallHintEveryone"),a=s[h.talk]==="hidden"?l("dispTalkHidden"):e.talkShown,o=Ee().find(([d])=>d===s[C])?.[1]??l("dispMediaOff");return oe(Ss(i,a,o),t)}updated(){this.bare&&M(this,{card:this.show==="announce"?"announce":"display",summary:this.summary(),present:!0})}displayRows(){return n`<div class="row"><span class="lbl">${l("dispCallHint")}<span class="muted">${l("dispCallHintText")}</span></span>
        ${this.select(h.callHint,[["everyone",l("dispCallHintEveryone")],["call",l("dispCallHintCall")]])}</div>
      <div class="row"><span class="lbl">${l("dispTalk")}<span class="muted">${l("dispTalkText")}</span></span>
        ${this.select(h.talk,[["classic",l("dispTalkClassic")],["hidden",l("dispTalkHidden")]])}</div>
      <div class="row" data-access-display-media><span class="lbl">${l("dispMedia")}</span>
        ${this.select(C,Ee())}</div>
      ${this.value(C)!=="off"?this.sourceRow():c}
      ${this.value(C)==="video_talk"?this.talkMax():c}
      ${this.value(C)!=="off"?n`<div class="row" data-access-display-listen><span class="lbl">${H().setting.label}<span class="muted">${H().setting.text}</span></span>
            ${this.select(le,[["off",H().setting.off],["on",H().setting.on],["probe",H().setting.probe]])}</div>`:c}`}announceRows(e){const s=this.value(h.phrases),t=Te(s);return n`<div class="row"><span class="lbl">${l("dispAnnounce")}<span class="muted">${l("dispAnnounceText")}</span></span>
        ${this.select(h.announceScope,[["scope",l("dispAnnounceScope")],["station",l("dispAnnounceStation")]])}</div>
      ${this.ttsRows()}
      <div class="row stack"><span class="lbl">${l("dispPhrases")}<span class="muted">${l("dispPhrasesText",{n:Ts,len:As})}</span></span>
        <sw-field hint=${[t.builtIn?l("dispPhrasesBuiltIn"):l("dispPhrasesCount",{n:t.shown}),t.dropped?l("dispPhrasesDropped",{n:t.dropped}):""].filter(Boolean).join(" · ")}>
          <textarea data-set-access-display=${h.phrases} aria-label=${l("dispPhrases")} maxlength=${Et} rows=${this.bare?"3":"5"} ?disabled=${e||this.busy} .value=${s} @input=${i=>this.set(h.phrases,i.target.value)}></textarea>
        </sw-field></div>`}render(){const e=this.bare?"":this.cardTitle();if(this.failed)return n`<sw-card heading=${e} data-access-display="error" data-access-display-show=${this.show}><div class="row"><span class="lbl">${this.failed}</span><sw-button size="lg" variant="ghost" icon="refresh" @click=${()=>void this.load()}>${l("dispRetry")}</sw-button></div></sw-card>`;if(!this.saved)return n`<sw-card heading=${e} data-access-display="loading" data-access-display-show=${this.show}><div class="row"><span class="lbl muted">${l("dispLoading")}</span></div></sw-card>`;const s=!u()||!this.canEdit,t=Object.keys(this.draft).length>0,i=se(this.value(K))!==null,a=this.bare?"":this.show==="announce"?W().announceSub:l("dispSub");return n`<sw-card heading=${e} subheading=${a} data-access-display="ready" data-access-display-settled=${this.settled()?"true":"false"} data-access-display-show=${this.show}>
      ${this.show!=="announce"?this.displayRows():c}
      ${this.show!=="display"?this.announceRows(s):c}
      ${s?n`<div class="muted" data-access-display-readonly>${u()?l("dispReadOnly"):""}</div>`:n`<div class="foot">
            <sw-button variant="primary" icon="check" data-save-access-display ?disabled=${!t||!i||this.busy} @click=${()=>void this.save()}>${l("dispSave")}</sw-button>
            ${this.message?n`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:c}
            ${this.error?n`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:c}
          </div>`}
    </sw-card>`}};f.styles=[Ye,I`
      :host {
        display: block;
        /* every control of the card is a 44 px target (the shared settings rows are not, in every skin) */
        --sw-ctl-h-md: max(44px, var(--sw-touch-desktop, 44px));
        --sw-ctl-h-sm: max(44px, var(--sw-touch-desktop, 44px));
      }
      /* the phrase row stacks its label over the box: the label keeps its own height (a row's 220 px basis is a width) */
      .row.stack .lbl {
        flex: none;
      }
      textarea {
        min-block-size: 132px;
        resize: vertical;
        line-height: 1.5;
      }
      /* SETTINGS-INTERCOM-CARDS-2401: inside a card of layout a the phrase box opens at three lines (it still grows by hand) - the open
         card has to fit the screen */
      :host([bare]) textarea {
        min-block-size: 84px;
      }
    `,pe];w([m({reflect:!0})],f.prototype,"show",2);w([m({type:Boolean,reflect:!0})],f.prototype,"bare",2);w([p()],f.prototype,"saved",2);w([p()],f.prototype,"draft",2);w([p()],f.prototype,"canEdit",2);w([p()],f.prototype,"busy",2);w([p()],f.prototype,"message",2);w([p()],f.prototype,"error",2);w([p()],f.prototype,"failed",2);w([p()],f.prototype,"readiness",2);w([p()],f.prototype,"readinessFailed",2);w([p()],f.prototype,"engines",2);w([p()],f.prototype,"enginesState",2);f=w([L("system-access-display")],f);function Bt(e){const s=new URLSearchParams;return e.asUser&&s.set("as_user",e.asUser),s.set("hours",String(e.hours??24)),s.toString()}const Ht=(e={},s)=>Xe(`access-control/parity?${Bt(e)}`,{signal:s}),Ut=()=>Xe("access-control/parity/checklist"),Xt=e=>bs("access-control/parity/checklist",{ticks:e});var Gt=Object.defineProperty,Vt=Object.getOwnPropertyDescriptor,k=(e,s,t,i)=>{for(var a=i>1?void 0:i?Vt(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(a=(i?d(s,t,a):d(a))||a);return i&&a&&Gt(s,t,a),a};const ne=[24,168],Le="display:inline-flex;align-items:center;min-block-size:var(--sw-touch-desktop,44px);padding:0 12px;box-sizing:border-box;border:1px solid var(--sw-border-strong);border-radius:var(--sw-r-pill);color:var(--sw-text);text-decoration:none;font-size:var(--sw-fs-sm)";function Pe(){try{return{kind:"iana",name:Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC"}}catch{return{kind:"iana",name:"UTC"}}}let g=class extends j{constructor(){super(...arguments),this.rev=0,this.show="all",this.bare=!1,this.subject="",this.hours=ne[0],this.users=[],this.ticks={},this.tickInfo=null,this.tickError="",this.serverKept=!0,this.asked=!1,this.lastRev=0,this.switchedOn=e=>{const s=te.find(t=>be[t]===e);return s?ve[s]==="smplwise":null}}connectedCallback(){super.connectedCallback(),this.res=new Rs({fetch:()=>Ht({asUser:this.subject||void 0,hours:this.hours}),pick:e=>e.parity,onChange:()=>this.requestUpdate()}),this.serverTicks()?this.loadTicks():this.ticks=Re(ae()),u()&&_("system.configure")&&this.show!=="checklist"&&Cs().then(e=>this.users=e.users.filter(s=>s.active&&!s.is_self)).catch(()=>this.users=[])}disconnectedCallback(){this.res?.dispose(),super.disconnectedCallback()}updated(e){e.has("rev")&&this.rev!==this.lastRev&&(this.lastRev=this.rev,this.asked&&this.res.reload()),this.bare&&this.show!=="all"&&M(this,{card:this.show==="checklist"?"checklist":"parity",summary:this.summary(),present:!0})}run(){this.asked=!0,this.res.reload()}subjectItems(){return[{id:"",label:l("subjectMe")},...this.users.map(e=>({id:e.id,label:e.name||e.username||e.id}))]}hourItems(){return ne.map(e=>({id:String(e),label:e===24?l("window24"):l("window168")}))}openCell(e){const s=Lt(e.route,this.switchedOn);return!s.native&&!s.classic?"—":n`<span style=${O.row}>
      ${s.native?n`<a style=${Le} href=${s.native} target="_blank" rel="noopener" data-parity-open="native">${l("openArx")}</a>`:c}
      ${s.classic?n`<a style=${Le} href=${s.classic} target="_blank" rel="noopener" data-parity-open="classic">${l("openClassic")}</a>`:c}
    </span>`}table(e){const s=i=>i,t=[{key:"screen",label:l("colScreen"),render:i=>n`<span style=${O.strong}>${jt(s(i).screen)}</span>`},{key:"source",label:l("colSource"),render:i=>Ce(s(i).source)},{key:"native",label:l("colNative"),render:i=>{const a=s(i);return n`<span>${Ce(a.native)}${a.outcome==="filtered"&&a.expected_count!==null?n`<span style=${O.sub}>${l("expected",{n:a.expected_count})}</span>`:c}</span>`}},{key:"outcome",label:l("colOutcome"),render:i=>n`<sw-badge data-parity-outcome=${s(i).outcome} kind=${Rt(s(i).outcome)} label=${Oe(s(i).outcome)}></sw-badge>`},{key:"why",label:l("colWhy"),render:i=>{const a=s(i),o=It(a);return n`<span style=${O.wrap} data-parity-why>${o||c}${a.reason?n`<span style=${o?O.sub:O.raw}><span style=${O.raw}>${a.reason}</span></span>`:c}${!o&&!a.reason?"—":c}</span>`}},{key:"open",label:l("colOpen"),render:i=>this.openCell(s(i))}];return n`<sw-table data-parity-table .columns=${t} .rows=${e.screens} rowKey="screen"></sw-table>`}report(){const e=this.res.snap,s=e.data;let t;if(!this.asked)t=n`<div class="empty" data-parity-idle>${l("notRun")}</div>`;else if(e.busy&&!s)t=Is(6);else if(s)t=this.table(s);else return n`<sw-card flush data-access-card="parity">${this.head()}${js(e.failure??"error",e.message,()=>this.run())}</sw-card>`;const i=new Date;return n`<sw-card flush data-access-card="parity" data-parity-state=${this.asked?e.busy?"busy":s?"ready":"failed":"idle"}>
      ${this.head()}
      ${e.failure&&s?n`<div class="note err" role="alert" data-parity-failed><sw-icon name="warning" size=${16}></sw-icon><span>${e.message||Oe("unavailable")}</span></div>`:c}
      ${t}
      ${s?n`<div class="foot-note" data-parity-foot>${[l("ranFor",{name:s.subject.self?l("subjectMe"):s.subject.display_name,when:e.fetchedAt?xe(Se(e.fetchedAt,i,Pe())):""}),l("windowNote",{n:s.window_hours}),l("summary",{match:s.summary.match??0,filtered:s.summary.filtered??0,mismatch:s.summary.mismatch??0})].join(" · ")}</div>`:c}
    </sw-card>`}head(){const e=this.res.snap.busy;return n`<div class="ch">
      ${this.bare?n`<div class="sub">${l("sub")}</div>`:n`<div><h3>${l("title")}</h3><div class="sub">${l("sub")}</div></div>`}
      <div class="ctl">
        ${this.users.length?n`<sw-dropdown tall data-parity-subject label=${l("subject")} .items=${this.subjectItems()} .value=${this.subject} @change=${s=>this.subject=s.detail.id}></sw-dropdown>`:c}
        <sw-dropdown tall data-parity-hours label=${l("window")} .items=${this.hourItems()} .value=${String(this.hours)} @change=${s=>this.hours=Number(s.detail.id)||ne[0]}></sw-dropdown>
        <sw-button size="lg" variant="primary" icon="refresh" data-parity-run ?disabled=${e} @click=${()=>this.run()}>${e?l("running"):l("run")}</sw-button>
      </div>
    </div>`}serverTicks(){return this.serverKept&&u()&&_("system.configure")}async loadTicks(){try{this.showTicks(await Ut())}catch(e){e instanceof De&&e.status===404?(this.serverKept=!1,this.ticks=Re(ae())):this.tickError=S(e)}}showTicks(e){this.tickInfo=e.ticks,this.ticks=Dt(e.ticks)}async storeTicks(e){const s=this.ticks;if(this.ticks=e,this.tickError="",!this.serverTicks()){Pt(ae(),e);return}try{this.showTicks(await Xt(Mt(e)))}catch(t){this.ticks=s,this.tickError=S(t)}}tick(e,s){this.storeTicks(zt(this.ticks,e,s))}clearTicks(){this.storeTicks({})}tickedBy(e,s){const t=this.tickInfo?.[e]?.[s];return t?`${t.by_name} · ${xe(Se(t.at,new Date,Pe()))}`:""}checklist(){const e=J.filter(t=>te.includes(t.screen)),s=Ie(this.ticks,e);return n`<sw-card flush data-access-card="parity-checklist">
      <div class="ch">
        ${this.bare?n`<div class="sub">${l("checklistSub")}</div>`:n`<div><h3>${l("checklistTitle")}</h3><div class="sub">${l("checklistSub")}</div></div>`}
        <div class="ctl">
          <span class="muted" data-parity-progress>${l("checklistDone",s)}</span>
          ${this.tickError?n`<span class="muted" role="alert" data-parity-tick-error>${this.tickError}</span>`:c}
          ${s.done?n`<sw-button size="lg" variant="ghost" data-parity-clear @click=${()=>this.clearTicks()}>${l("checklistClear")}</sw-button>`:c}
        </div>
      </div>
      <div class="chk-grid">${e.map(t=>{const i=be[t.screen],a=`#/wiskey/${i}`;return n`<div class="chk" data-parity-checklist=${t.screen}>
          <div class="chk-head">
            <span class="t">${l(t.label)}</span>
            ${ve[t.screen]==="smplwise"?n`<a href=${a} target="_blank" rel="noopener" data-parity-open="native">${l("openArx")}</a>`:c}
            ${es.includes(i)?n`<a href=${`${a}?classic=1`} target="_blank" rel="noopener" data-parity-open="classic">${l("openClassic")}</a>`:c}
          </div>
          ${t.items.map(o=>n`<label class="item" title=${this.tickedBy(t.screen,o)}><input type="checkbox" data-parity-item=${`${t.screen}:${o}`} .checked=${!!this.ticks[t.screen]?.[o]} @change=${()=>this.tick(t.screen,o)} /><span>${l(o)}</span></label>`)}
        </div>`})}</div>
    </sw-card>`}summary(){const e=W().sum;if(this.show==="checklist"){const i=Ie(this.ticks,J.filter(a=>te.includes(a.screen)));return Ws(i.done,i.all)}const s=this.res?.snap,t=s?.data;return!this.asked||!s?e.parityIdle:s.busy&&!t?e.parityBusy:t?l("summary",{match:t.summary.match??0,filtered:t.summary.filtered??0,mismatch:t.summary.mismatch??0}):e.parityFailed}render(){return n`<div class="stack" data-access-status="ready">${this.show!=="checklist"?this.report():c}${this.show!=="report"?this.checklist():c}</div>`}};g.styles=[Ls,I`
      .foot-note {
        padding: 10px 14px 14px;
        color: var(--sw-text-3);
        font-size: var(--sw-fs-xs);
        border-block-start: 1px solid var(--sw-border);
      }
      .chk {
        display: flex;
        flex-direction: column;
        border-block-start: 1px solid var(--sw-border);
        padding: 8px 14px 12px;
        gap: 4px;
      }
      .chk-head {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px 12px;
        min-block-size: var(--_t);
      }
      .chk-head .t {
        flex: 1 1 160px;
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-heading);
      }
      .chk-head a {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-block-size: var(--_t);
        padding: 0 12px;
        box-sizing: border-box;
        border: 1px solid var(--sw-border-strong);
        border-radius: var(--sw-r-pill);
        color: var(--sw-text);
        text-decoration: none;
        font-size: var(--sw-fs-sm);
      }
      .chk-head a:hover {
        background: var(--sw-hover-wash);
      }
      label.item {
        display: flex;
        align-items: center;
        gap: 10px;
        min-block-size: var(--_t);
        color: var(--sw-text-2);
        cursor: pointer;
      }
      label.item input {
        inline-size: 20px;
        block-size: 20px;
        margin: 0;
        accent-color: var(--sw-accent);
        flex: none;
      }
      /* SETTINGS-INTERCOM-CARDS-2401: the screens of the checklist - one after the other (as before), or side by side inside a card */
      .chk-grid {
        display: contents;
      }
      :host([bare]) .chk-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr));
        border-block-start: 1px solid var(--sw-border);
      }
      :host([bare]) .chk-grid .chk {
        border-block-start: 0;
      }
    `,pe];k([m({type:Number})],g.prototype,"rev",2);k([m({reflect:!0})],g.prototype,"show",2);k([m({type:Boolean,reflect:!0})],g.prototype,"bare",2);k([p()],g.prototype,"subject",2);k([p()],g.prototype,"hours",2);k([p()],g.prototype,"users",2);k([p()],g.prototype,"ticks",2);k([p()],g.prototype,"tickInfo",2);k([p()],g.prototype,"tickError",2);k([p()],g.prototype,"asked",2);g=k([L("system-access-parity")],g);var Yt=Object.defineProperty,qt=Object.getOwnPropertyDescriptor,ss=(e,s,t,i)=>{for(var a=i>1?void 0:i?qt(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(a=(i?d(s,t,a):d(a))||a);return i&&a&&Yt(s,t,a),a};let Q=class extends j{constructor(){super(...arguments),this.bare=!1}present(){return u()&&vs("access.stations.manage")}updated(){this.bare&&M(this,{card:"validation",summary:W().sum.validation,present:this.present()})}render(){if(!this.present())return c;const e=r("לכל עמדה: זהות, דלתות, תמונה דרך Arx ודרך WisKey, דיבור, אירועים ושעון. רץ רק כשלוחצים, ונשמר לכל ריצה.");return n`<sw-card heading=${this.bare?"":r("בדיקת קבלה לעמדות")} subheading=${this.bare?"":e}>
      ${this.bare?n`<p class="muted about">${e}</p>`:c}
      <div class="row" data-lv-card>
        <span class="muted">${r("פתיחת דלת עם עד היא פעולה נפרדת, למנהל מערכת בלבד.")}</span>
        <a href=${Ps} data-lv-card-link>${r("פתח את בדיקת הקבלה")}</a>
      </div>
    </sw-card>`}};Q.styles=I`
    :host {
      display: block;
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 16px;
    }
    ${ce}
    a {
      color: var(--sw-accent);
      font-weight: var(--sw-fw-medium);
      text-decoration: none;
    }
    a:hover {
      text-decoration: underline;
    }
    .about {
      margin: 0 0 8px;
    }
    /* SETTINGS-INTERCOM-CARDS-2401: inside a card the link is a 44 px target */
    :host([bare]) a {
      display: inline-flex;
      align-items: center;
      min-block-size: 44px;
    }
  `;ss([m({type:Boolean,reflect:!0})],Q.prototype,"bare",2);Q=ss([L("system-wiskey-validation-card")],Q);var Jt=Object.defineProperty,Qt=Object.getOwnPropertyDescriptor,B=(e,s,t,i)=>{for(var a=i>1?void 0:i?Qt(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(a=(i?d(s,t,a):d(a))||a);return i&&a&&Jt(s,t,a),a};const Zt=820,ei=32,si=520;let E=class extends j{constructor(){super(...arguments),this.cards=[],this.open="",this.label="",this.inplace=!1,this.wide=!0,this.ro=null,this.watched=null,this.frame=0,this.onResize=()=>this.schedule()}schedule(){this.frame||(this.frame=requestAnimationFrame(()=>{this.frame=0,this.measure()}))}connectedCallback(){super.connectedCallback(),window.addEventListener("resize",this.onResize),typeof ResizeObserver=="function"&&(this.ro=new ResizeObserver(()=>this.schedule()),this.ro.observe(this))}disconnectedCallback(){window.removeEventListener("resize",this.onResize),this.frame&&cancelAnimationFrame(this.frame),this.frame=0,this.ro?.disconnect(),this.ro=null,this.watched=null,super.disconnectedCallback()}willUpdate(e){e.has("inplace")&&this.inplace&&(this.wide=!1)}updated(e){(e.has("open")||e.has("cards")||e.has("wide")||e.has("inplace"))&&this.measure(),this.inplace&&this.open&&e.has("open")&&e.get("open")!==void 0&&this.renderRoot.querySelector(`.head[data-fold-toggle="${CSS.escape(this.open)}"]`)?.scrollIntoView({block:"nearest"})}openBody(){return this.open?this.querySelector(`:scope > [slot="b-${CSS.escape(this.open)}"]`):null}measure(){const e=this.getBoundingClientRect().width,s=!this.inplace&&e>=Zt;if(e>0&&s!==this.wide){this.wide=s,this.dispatchEvent(new CustomEvent("fold-wide",{detail:{wide:s},bubbles:!0,composed:!0}));return}const t=this.openBody(),i=t?.firstElementChild??null;if(this.ro&&i!==this.watched&&(this.watched&&this.ro.unobserve(this.watched),i&&this.ro.observe(i),this.watched=i),!this.wide){this.style.removeProperty("--fold-room"),this.removeAttribute("tight"),t?.removeAttribute("data-fold-scroll");return}const a=Math.max(240,Math.floor(window.innerHeight-this.getBoundingClientRect().top-ei));this.style.setProperty("--fold-room",`${a}px`),this.toggleAttribute("tight",a<si),t&&(t.removeAttribute("data-fold-scroll"),t.scrollHeight>t.clientHeight+1&&t.setAttribute("data-fold-scroll",""))}press(e){this.dispatchEvent(new CustomEvent("fold-toggle",{detail:{id:e},bubbles:!0,composed:!0}))}render(){const e=this.cards.filter(s=>!s.hidden).length;return n`<div class="list ${this.wide?"wide":""}" role="group" aria-label=${this.label||c} data-fold-wide=${String(this.wide)}
        style=${`--fold-n:${Math.max(1,e)};--fold-span:${e+1}`}>
      ${this.cards.map(s=>n`<button type="button" class="head" ?hidden=${!!s.hidden} aria-expanded=${String(s.id===this.open)} data-fold-toggle=${s.id} title=${s.summary||c}
            @click=${()=>this.press(s.id)}>
            <span class="t">${s.title}</span>
            <span class="s" data-fold-summary=${s.id}>${s.summary||" "}</span>
            <sw-icon name="chevronDown" size=${14}></sw-icon>
          </button>
          <slot name=${`b-${s.id}`}></slot>`)}
    </div>`}};E.styles=I`
    :host {
      display: block;
      container-type: inline-size;
      min-inline-size: 0;
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-inline-size: 0;
    }
    .list.wide {
      display: grid;
      grid-template-columns: minmax(232px, 280px) minmax(0, 1fr);
      grid-template-rows: repeat(var(--fold-n, 1), auto) 1fr;
      column-gap: var(--sw-s-4, 16px);
      row-gap: 3px;
      align-items: start;
    }
    .list.wide .head {
      grid-column: 1;
    }
    :host([tight]) .list.wide {
      grid-template-columns: 232px minmax(0, 1fr);
    }
    .list.wide ::slotted(:not([hidden])) {
      grid-column: 2;
      grid-row: 1 / span var(--fold-span, 2);
      max-block-size: var(--fold-room, none);
      min-block-size: 0;
    }
    ::slotted([hidden]) {
      display: none !important;
    }
    ::slotted([data-fold-scroll]) {
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
    }
    ::slotted(:not([hidden])) {
      min-inline-size: 0;
      animation: fold-in 180ms cubic-bezier(0.23, 1, 0.32, 1);
    }
    @keyframes fold-in {
      from {
        opacity: 0;
        transform: translateY(4px);
      }
    }
    /* a header: the title over the summary line, the chevron at the end; a 44 px target at least */
    .head {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      grid-template-areas: 't i' 's i';
      align-items: center;
      column-gap: 10px;
      row-gap: 0;
      inline-size: 100%;
      min-inline-size: 0;
      min-block-size: 44px;
      box-sizing: border-box;
      padding: 4px 12px;
      margin: 0;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      /* SKIN-QA-2403: a header is drawn as the skin draws its cards - in the glass skins (domus, crystal, soft) the sheen over the
         translucent surface and the backdrop blur, so the words do not sit on the raw canvas (the city / bloom picture showed through);
         in the solid skins the sheen is transparent and the blur none, so classic, tesla and infra draw exactly what they drew */
      background: var(--sw-glass-sheen), var(--sw-perf-glass-bg, var(--sw-card-bg, var(--sw-surface)));
      -webkit-backdrop-filter: var(--sw-perf-blur, var(--sw-glass-blur));
      backdrop-filter: var(--sw-perf-blur, var(--sw-glass-blur));
      color: inherit;
      font: inherit;
      text-align: start;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      transition:
        transform var(--sw-t-press, 120ms) var(--sw-ease, ease-out),
        background-color var(--sw-t-hover, 150ms) var(--sw-ease-color, ease),
        border-color var(--sw-t-hover, 150ms) var(--sw-ease-color, ease);
    }
    .head[hidden] {
      display: none;
    }
    .head:active {
      transform: scale(var(--sw-press-scale, 0.98));
    }
    .head:focus-visible {
      outline: var(--sw-focus-w, 2px) solid var(--sw-focus, var(--sw-accent));
      outline-offset: 2px;
    }
    @media (hover: hover) and (pointer: fine) {
      .head:hover {
        border-color: var(--sw-border-strong);
      }
    }
    .t {
      grid-area: t;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: var(--sw-fs-md);
      line-height: 1.35;
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    .s {
      grid-area: s;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: var(--sw-fs-xs);
      line-height: 1.35;
      color: var(--sw-text-3);
    }
    .head sw-icon {
      grid-area: i;
      color: var(--sw-text-3);
      transition: transform var(--sw-t-fast, 150ms) var(--sw-ease, ease-out);
    }
    .head[aria-expanded='true'] {
      border-color: color-mix(in srgb, var(--sw-accent) 45%, var(--sw-border));
      /* SKIN-QA-2403: the accent tint is laid OVER the header's surface; alone, a translucent tint (every dark scheme, the glass skins)
         left the open header see-through (its accent title fell to 4.3:1 on soft / domus light). Where the tint is opaque (classic
         light) nothing changes. */
      background: linear-gradient(var(--sw-accent-soft), var(--sw-accent-soft)), var(--sw-perf-glass-bg, var(--sw-card-bg, var(--sw-surface)));
    }
    .head[aria-expanded='true'] .t {
      color: var(--sw-accent-text, var(--sw-accent));
    }
    .head[aria-expanded='true'] .s {
      color: var(--sw-text-2);
    }
    /* narrow: the chevron says fold / unfold; wide: the open card stands beside its header, so the chevron is not drawn */
    .head[aria-expanded='true'] sw-icon {
      transform: rotate(180deg);
    }
    .list.wide .head sw-icon {
      display: none;
    }
    @media (prefers-reduced-motion: reduce) {
      .head,
      .head sw-icon {
        transition-duration: 0ms;
      }
      ::slotted(:not([hidden])) {
        animation-name: fold-fade;
      }
      @keyframes fold-fade {
        from {
          opacity: 0;
        }
      }
    }
  `;B([m({attribute:!1})],E.prototype,"cards",2);B([m()],E.prototype,"open",2);B([m()],E.prototype,"label",2);B([m({type:Boolean,reflect:!0})],E.prototype,"inplace",2);B([p()],E.prototype,"wide",2);E=B([L("sw-fold-cards")],E);
