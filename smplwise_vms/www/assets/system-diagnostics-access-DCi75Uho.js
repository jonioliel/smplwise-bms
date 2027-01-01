import{gn as Oe,n as j,E as K,o as p,a as M,w1 as Rs,z as v,b as r,A as c,N as h,T as b,u as ds,q as N,w2 as Pe,c as ue,w3 as Ls,w4 as R,ap as F,w5 as Is,w6 as zs,w7 as je,de as Ps,bK as L,b4 as js,J as ps,b0 as us,b2 as hs,a$ as fs,b1 as ws,R as be,js as Me,w8 as Ms,w9 as O,wa as Ns,wb as pe,wc as Ds,wd as B,dl as Bs,e2 as Fs,we as Hs,dw as Us,bV as Ne,wf as Ys,wg as Vs,bY as De,wh as ve,hn as _e,dO as $e,m as Re,pA as Y,wi as Be,wj as Fe,wk as Xs,b5 as ys,b6 as Gs,wl as ke,wm as He,na as Ue,wn as ee,aq as ms}from"./index-BnthiMMC.js";import{a as gs,U as bs}from"./wiskey-format-BKpkniJx.js";import{s as k,f as qs,e as G,w as se,c as Js,a as Qs,d as Zs,b as et,S as vs,A as st,V as tt,i as at,g as it,l as rt,p as nt,h as ot,j as lt,k as We,m as he,n as ct,o as dt,q as pt,r as ut,t as ht,u as ft}from"./system-diagnostics-Bz3-CkR9.js";import{t as n}from"./system-b-C12QyTGR.js";import{l as ne}from"./live-CHWCI2eL.js";import{c as wt}from"./edit-conflict-box-Dr7UH9Hw.js";import{S as Ye,p as Ve}from"./shared-edit-tLRCOwGK.js";import{s as Le}from"./settings-BDbeaH51.js";import{b as ye}from"./bubble-chrome-BfsheCNE.js";import"./wk-triage-panel-Dx0HOMbO.js";import{s as yt}from"./system-admin-CruOVBmz.js";import{p as _s,P as g,a as l,b as Ie,c as xe,S as Ae,d as mt,s as Z,M as gt,e as bt}from"./access-parity-kj97gb61.js";import{b as V,p as Xe,c as X,s as Ge,t as vt,f as oe,a as _t}from"./tts-default-DDQm-qxS.js";import"./sw-table-FeDS225e.js";import{listUsers as $t}from"./access-CUutyosd.js";import{R as kt,s as xt,f as St,w as qe,a as Je}from"./status-text-B-dRQZ-T.js";import{s as Kt,C as D}from"./status-css-Cs0kZ5Hl.js";import{V as Wt}from"./wiskey-validation-BTNLdvgL.js";import{t as f}from"./system-a-BarBllek.js";import"./sw-logo-art-PLtEZJxU.js";import"./wiskey-DKBY29a5.js";import"./static-BUf3OW7p.js";import"./read-back-XM9W5SwR.js";import"./ha-bridge-Bg1nsbR9.js";import"./long-lists-B3Me5_aQ.js";import"./skins-DgxsGiEW.js";import"./skin-control-BLX-cGOK.js";import"./toast-controller-BPX0Tkjm.js";import"./shared-rows-DCTB-7VB.js";import"./ha-sync-status-BP0ry0fw.js";import"./plan-quality-C7xV7kI4.js";import"./quality-mode-Bn5aTXqc.js";import"./map-61AVcvah.js";import"./sw-edit-conflict-CGTR9NKQ.js";import"./wiskey-technical-BxXFNHHu.js";import"./access-status-DkORjsa7.js";import"./sub-area-rows-vK1TrscT.js";import"./schedules-logic-Cxm4uv2X.js";import"./deep-links-CjoA5nCT.js";import"./events-logic-BtAjSlDi.js";import"./day-key-CjpNVc6K.js";import"./pad-CImDeuHV.js";var At=Object.defineProperty,Et=Object.getOwnPropertyDescriptor,ae=(e,s,t,a)=>{for(var i=a>1?void 0:a?Et(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(i=(a?d(s,t,i):d(i))||i);return a&&i&&At(s,t,i),i};const Tt=[["overview",n("סקירה")],["users",n("אנשים")],["events",n("אירועים")],["stations",n("עמדות")],["management",n("ניהול")]],Ct=[["phone",n("טלפון")],["photo",n("תמונה")],["credentials",n("אישורי כניסה")],["profile",n("פרופיל")],["access",n("גישה")]],Qe={none:n("אין"),view:n("צפייה"),manage:n("ניהול"),unknown:n("לא ידוע")},Se={ready:n("מחובר"),connecting:n("מתחבר"),ha_unavailable:n("תשתית המערכת אינה זמינה"),ha_not_configured:n("אין גישה לתשתית המערכת"),not_installed:n("WisKey אינו מותקן"),forbidden:n("WisKey דחה את החשבון"),error:n("שגיאה"),not_configured:n("לא הוגדר"),shares_service_identity:n("משתמש בזהות השירות")},Ot={ok:n("התקבלה תשובה"),not_asked:n("לא נבדק"),not_ready:n("הערוץ אינו מחובר"),forbidden:n("WisKey דחה את הבקשה"),unauthorized:n("WisKey דחה את הבקשה"),rate_limited:n("נבדק הרגע - נסו שוב בעוד כמה שניות"),busy:n("ממתין לבקשה קודמת"),timeout:n("לא התקבלה תשובה בזמן"),invalid_response:n("התשובה אינה בפורמט המוכר"),ha_unavailable:n("תשתית המערכת אינה זמינה")},Rt={ok:n("פעילה"),not_attempted:n("לא נוסתה"),"n/a":n("לא רלוונטי")},Lt={service_identity_is_admin:n("זהות השירות היא מנהל ב־WisKey. זה המצב הנוכחי של הכתיבות הקיימות (שחרור דלת, אנשים, כרטיסים)."),background_shares_service_identity:n("ערוץ הרקע עדיין משתמש בזהות השירות (מנהל). אחרי שבעל המוצר יוצר משתמש רקע ייעודי ומגדיר את האסימון שלו, הערוץ מתפצל לחיבור משלו."),background_is_admin:n("חשבון הרקע הוא מנהל ב־WisKey. הוא אמור להיות משתמש רגיל עם צפייה בסקירה בלבד."),background_cannot_read_overview:n("לחשבון הרקע אין צפייה בסקירה, ולכן ערוץ הרקע לא יקבל נתונים."),background_has_more_than_overview:n('לחשבון הרקע יש הרשאות מעבר לסקירה. ההמלצה: כל שאר האזורים והשדות ברמת "אין".'),background_scope_is_all_stations:n("חשבון הרקע רואה את כל העמדות. ההמלצה: היקף עמדות מפורש וצר."),background_authorization_unavailable:n("לא התקבלה תשובת הרשאות מערוץ הרקע."),background_subscribe_not_live:n("ההרשמה לעדכונים של ערוץ הרקע אינה פעילה; הערוץ מתעדכן רק בבדיקה תקופתית."),service_subscribe_not_live:n("ההרשמה לעדכונים של זהות השירות אינה פעילה."),connection_locked:n("החיבור נעול ב־WisKey. קריאות יידחו עד שהמשתמש יפתח אותו ב־WisKey; Arx לא מנסה לעקוף."),idle_or_reauth_configured:n("ב־WisKey מוגדר זמן נעילה או אימות חוזר. אם הם יחולו על חיבור של Arx, פעולות יידחו עד שיפתחו בחלון האינטרקום.")},It={service:n("זהות השירות"),background:n("ערוץ הרקע")};function zt(e){return e==="ready"?"live":e==="connecting"?"unknown":e==="forbidden"?"forbidden":e==="error"?"error":e==="shares_service_identity"?"stale":"offline"}let H=class extends M{constructor(){super(...arguments),this.bare=!1,this.data=null,this.busy=!1,this.error=""}async run(){this.busy=!0,this.error="";try{this.data=await Rs()}catch(e){this.error=v(e)}finally{this.busy=!1}}renderAuth(e,s){if(!e)return r`<div class="muted" data-wk-diag-auth-state>${s}</div>`;const t=e.security,a=e.station_scope;return r`
      <div class="facts" data-wk-diag-identity>
        <span>${e.is_admin?n("מנהל ב־WisKey"):e.is_admin===!1?n("לא מנהל"):n("מנהל: לא ידוע")}</span>
        <span>${e.allowed===!1?n("הגישה נדחתה"):e.allowed?n("הגישה מאושרת"):n("גישה: לא ידוע")}</span>
        <span>${n("עמדות:")} ${a.kind==="all"?n("כולן"):a.kind==="explicit"?n("{n} מפורשות",{n:a.count??a.ids.length}):n("לא ידוע")}</span>
        ${t?r`<span>${t.locked?n("החיבור נעול"):t.locked===!1?n("החיבור פתוח"):n("נעילה: לא ידוע")}${t.idle_minutes?` · idle ${n("{n} דק׳",{n:t.idle_minutes})}`:""}${t.reauth_sensitive?` · ${n("אימות חוזר")}`:""}</span>`:r`<span class="muted">${n("אין הגדרת נעילה ב־WisKey")}</span>`}
      </div>
      <div class="chips" aria-label=${n("אזורים")}>${Tt.map(([i,o])=>r`<span class="chip ${e.areas[i]==="none"?"":"on"}">${o}: ${Qe[e.areas[i]]}</span>`)}</div>
      <div class="chips" aria-label=${n("שדות")}>${Ct.map(([i,o])=>r`<span class="chip ${e.fields[i]==="none"?"":"on"}">${o}: ${Qe[e.fields[i]]}</span>`)}</div>`}renderIdentity(e,s,t){const a=Se[s.state]??s.state;return r`<div class="block" data-wk-diag=${t}>
      <div class="head"><span>${e}</span><sw-badge kind=${zt(s.state)} label=${a}></sw-badge></div>
      <div class="facts">
        ${s.wiskey_version?r`<span>WisKey <bdi>${s.wiskey_version}</bdi></span>`:c}
        <span>${n("הרשמה לעדכונים:")} ${Rt[s.subscribe]??s.subscribe}</span>
      </div>
      ${this.renderAuth(s.authorization,Ot[s.authorization_state]??s.authorization_state)}
    </div>`}renderChannels(e){return r`<div class="block" data-wk-diag="channels">
      <div class="head"><span>${n("פקודות מותרות לכל ערוץ")}</span></div>
      <div class="facts"><span>${n("ערוץ הרקע:")} <bdi>${e.background.join(", ")}</bdi></span></div>
      <div class="facts"><span>${n("זהות השירות, קריאה:")} <bdi>${e.service.reads.join(", ")}</bdi></span></div>
      <div class="facts"><span>${n("זהות השירות, כתיבה:")} <bdi>${e.service.writes.join(", ")}</bdi></span></div>
    </div>`}renderFinding(e){return r`<div class="finding ${e.level}" data-wk-diag-finding=${e.code}><b>${It[e.subject]}:</b> ${Lt[e.code]??e.code}</div>`}summary(){const e=k().sum,s=this.data;return this.busy?k().sum.loading:s?qs(e.diag,{service:Se[s.service.state]??s.service.state,background:Se[s.background.state]??s.background.state}):this.error?e.diagFailed:e.diagIdle}updated(){this.bare&&G(this,{card:"diagnostics",summary:this.summary(),present:h()&&b("system.configure")})}render(){if(!h())return c;if(!b("system.configure"))return c;const e=this.data;return r`<sw-card heading=${this.bare?"":n("WisKey רואה את Arx כ־")} subheading=${this.bare?"":n("קריאה בלבד: מה ש־WisKey מדווח על זהות החיבורים של Arx אליו. הבדיקה נעשית לפי בקשה.")} data-wk-diag-card>
      <div class="block">
        <div class="head"><span class="muted">${e?r`${n("נבדק ב־")}<bdi>${gs(e.generated_at,ds(),bs)}</bdi>`:n("עדיין לא נבדק")}</span>
          <sw-button size="sm" variant="primary" icon="refresh" data-wk-diag-run ?disabled=${this.busy} @click=${()=>this.run()}>${this.busy?n("בודק…"):e?n("בדיקה מחדש"):n("בדיקה")}</sw-button></div>
        ${this.error?r`<div class="err" role="alert">${this.error}</div>`:c}
      </div>
      ${e?r`${this.renderIdentity(n("זהות השירות (המשתמש של ה־add-on)"),e.service,"service")}
            ${this.renderIdentity(n("ערוץ הרקע"),e.background,"background")} ${this.renderChannels(e.channels)}
            ${e.findings.length?r`<div class="findings">${e.findings.map(s=>this.renderFinding(s))}</div>`:c}`:c}
    </sw-card>`}};H.styles=j`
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
    ${Oe}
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
  `;ae([K({type:Boolean,reflect:!0})],H.prototype,"bare",2);ae([p()],H.prototype,"data",2);ae([p()],H.prototype,"busy",2);ae([p()],H.prototype,"error",2);H=ae([N("system-wiskey-diagnostics")],H);var Pt=Object.defineProperty,jt=Object.getOwnPropertyDescriptor,z=(e,s,t,a)=>{for(var i=a>1?void 0:a?jt(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(i=(a?d(s,t,i):d(i))||i);return a&&i&&Pt(s,t,i),i};const Mt=["off","everyone","roles"],le={mode:{of:["mode"]},roles:{of:["roles"],list:!0},stations:{of:["stations"],list:!0,emptyIsAll:!0},sound:{of:["sound"]}};let A=class extends M{constructor(){super(...arguments),this.bare=!1,this.view=null,this.stale=!1,this.edit=null,this.busy=!1,this.message="",this.error="",this.failed="",this.absent=!1,this.gen=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){this.gen+=1,super.disconnectedCallback()}async load(){const e=++this.gen;if(this.failed="",!(!h()||!b("system.configure")))try{const s=await Pe();if(e!==this.gen)return;this.view=s,this.edit=new Ye(le,s.settings)}catch(s){if(e!==this.gen)return;!(s instanceof ue)||s.status===404?this.absent=!0:this.failed=v(s)}}patch(e){this.edit&&(this.stale=!1,this.edit.set(e),this.requestUpdate(),this.message="",this.error="")}toggle(e,s,t){if(!this.edit)return;const a=this.edit.draft[e].filter(i=>i!==s);this.patch({[e]:t?[...a,s]:a})}dirty(){return!!this.edit?.changed.length}async save(){const e=this.edit;if(!(!e||this.busy||!e.ready)){this.busy=!0,this.error="",this.stale=!1;try{const s=await Ls(Ve(le,e.changed,e.draft),Ve(le,e.changed,e.base));this.view=s,this.edit=new Ye(le,s.settings),this.message=R().setting.saved}catch(s){this.error=v(s),s instanceof ue&&s.status===409&&await this.follow(e)}finally{this.busy=!1}}}async follow(e){try{const s=await Pe();if(this.edit!==e)return;this.view=s,e.moved(s.settings),this.stale=!0}catch(s){this.error=v(s)}}meanwhile(e){const s=R().setting,t={mode:s.mode,roles:s.rolesLabel,stations:s.stationsLabel,sound:s.sound},a=(o,d=[])=>o.map(u=>d.find(_=>_.id===u)?.name||u).join(", ");return wt(e,{label:o=>t[o],value:(o,d)=>o==="mode"?{off:s.off,everyone:s.everyone,roles:s.roles}[d.mode]:o==="sound"?d.sound?s.soundOn:s.soundOff:o==="roles"?a(d.roles,this.view?.roles):d.stations.length?a(d.stations,this.view?.stations):s.stationsAll,disabled:this.busy,refused:this.stale,chosen:()=>{e.both.length||(this.error=""),this.requestUpdate()}})}summary(){const e=this.view?.settings;return this.failed?k().sum.failed:e?se(Js(e.mode,e.roles.length,e.stations.length,e.sound),this.dirty()):k().sum.loading}updated(){this.bare&&G(this,{card:"calls",summary:this.summary(),present:h()&&b("system.configure")&&!this.absent})}render(){if(!h()||!b("system.configure")||this.absent)return c;const e=R().setting,s=this.bare?"":e.title;if(this.failed)return r`<sw-card heading=${s} data-call-banner-setting="error"><div class="row"><span class="lbl">${e.error}</span><sw-button size="lg" variant="ghost" icon="refresh" @click=${()=>void this.load()}>${e.retry}</sw-button></div></sw-card>`;const t=this.view,a=this.edit;if(!t||!a)return c;const i=a.draft,o={off:e.off,everyone:e.everyone,roles:e.roles},d=i.mode==="roles"&&i.roles.length===0;return r`<sw-card heading=${s} subheading=${this.bare?"":e.sub} data-call-banner-setting="ready" data-mode=${i.mode}>
      ${this.meanwhile(a)}
      <div class="row"><span class="lbl">${e.mode}<span class="muted">${e.modeText}</span></span>
        <sw-field class="ctl"><select data-call-banner-mode ?disabled=${this.busy} @change=${u=>this.patch({mode:u.target.value})}>
          ${Mt.map(u=>r`<option value=${u} .selected=${ne(i.mode===u)}>${o[u]}</option>`)}
        </select></sw-field></div>
      ${i.mode==="roles"?r`<div class="row stack" data-call-banner-roles><span class="lbl">${e.rolesLabel}${d?r`<span class="muted" role="alert">${e.needRole}</span>`:c}</span>
            <div class="checks">${t.roles.map(u=>r`<label><input type="checkbox" data-call-banner-role=${u.id} .checked=${ne(i.roles.includes(u.id))} ?disabled=${this.busy}
              @change=${_=>this.toggle("roles",u.id,_.target.checked)} />${u.name}</label>`)}</div></div>`:c}
      ${i.mode!=="off"?r`<div class="row stack" data-call-banner-stations><span class="lbl">${e.stationsLabel}<span class="muted">${i.stations.length?"":e.stationsAll}</span></span>
              ${t.stations.length?r`<div class="checks">${t.stations.map(u=>r`<label><input type="checkbox" data-call-banner-station=${u.id} .checked=${ne(i.stations.includes(u.id))} ?disabled=${this.busy}
                    @change=${_=>this.toggle("stations",u.id,_.target.checked)} />${u.name||"—"}</label>`)}</div>`:r`<span class="muted">${e.stationsNone}</span>`}</div>
            <div class="row"><span class="lbl">${e.sound}<span class="muted">${e.soundText}</span></span>
              <label class="one"><sw-toggle size="sm" labelHidden in-label data-call-banner-sound label=${e.sound} .checked=${ne(i.sound)} ?disabled=${this.busy} @change=${u=>this.patch({sound:F(u)})}></sw-toggle></label></div>`:c}
      <div class="foot">
        <sw-button variant="primary" icon="check" data-save-call-banner ?disabled=${!a.ready||d||this.busy} @click=${()=>void this.save()}>${e.save}</sw-button>
        ${this.message?r`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:c}
        ${this.error?r`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:c}
      </div>
    </sw-card>`}};A.styles=[Le,j`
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
    `,ye];z([K({type:Boolean,reflect:!0})],A.prototype,"bare",2);z([p()],A.prototype,"view",2);z([p()],A.prototype,"stale",2);z([p()],A.prototype,"busy",2);z([p()],A.prototype,"message",2);z([p()],A.prototype,"error",2);z([p()],A.prototype,"failed",2);z([p()],A.prototype,"absent",2);A=z([N("system-call-banner")],A);var Nt=Object.defineProperty,Dt=Object.getOwnPropertyDescriptor,U=(e,s,t,a)=>{for(var i=a>1?void 0:a?Dt(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(i=(a?d(s,t,i):d(i))||i);return a&&i&&Nt(s,t,i),i};let I=class extends M{constructor(){super(...arguments),this.view=null,this.rows=[],this.busy=!1,this.message="",this.error="",this.failed="",this.told=""}connectedCallback(){super.connectedCallback(),this.load()}take(e){this.view=e,this.rows=e.screens.map(s=>({...s,stations:[...s.stations]}))}async load(){if(this.failed="",!(!h()||!b("system.configure")))try{this.take(await Is())}catch(e){!(e instanceof ue)||e.status!==404?this.failed=v(e):this.tell(0)}}edit(e){this.rows=e,this.message=this.error=""}redraft(e,s){this.edit(this.rows.map(t=>t.user_id===e?{...t,...s}:t))}get dirty(){const e=s=>JSON.stringify(s.map(t=>({...t,stations:[...t.stations].sort()})));return!!this.view&&e(this.rows)!==e(this.view.screens)}updated(){this.view&&this.tell(this.view.screens.filter(e=>e.show).length)}tell(e){const s={on:e,dirty:this.dirty},t=`${s.on} ${s.dirty}`;t!==this.told&&(this.told=t,this.dispatchEvent(new CustomEvent("call-screens-state",{detail:s})))}async save(){if(!(this.busy||!this.dirty)){this.busy=!0,this.message=this.error="";try{this.take(await zs(this.rows)),this.message=R().setting.saved}catch(e){this.error=v(e)}finally{this.busy=!1}}}flag(e,s,t,a){return r`<div class="row"><span class="lbl">${t}<span class="muted">${a}</span></span>
      <sw-toggle size="sm" labelHidden data-call-screen-flag=${s} label=${t} .checked=${e[s]} ?disabled=${this.busy} @change=${i=>this.redraft(e.user_id,{[s]:F(i)})}></sw-toggle></div>`}options(e,s){const t=R().screens,a=R().setting;return r`<div class="row stack"><span class="lbl">${a.stationsLabel}<span class="muted">${e.stations.length?"":a.stationsAll}</span></span>
        ${s.length?r`<div class="checks">${s.map(i=>r`<label><sw-toggle size="sm" in-label labelHidden label=${i.name||"—"} data-call-screen-station=${i.id} .checked=${e.stations.includes(i.id)} ?disabled=${this.busy}
              @change=${o=>this.redraft(e.user_id,{stations:F(o)?[...e.stations,i.id]:e.stations.filter(d=>d!==i.id)})}></sw-toggle>${i.name||"—"}</label>`)}</div>`:r`<span class="muted">${a.stationsNone}</span>`}</div>
      ${this.flag(e,"picture",t.picture,t.pictureText)}
      ${this.flag(e,"sound",a.sound,a.soundText)}`}row(e,s){const t=R().screens;return r`<div class="screen" role="group" aria-label=${e.name} data-call-screen=${e.user_id} data-kind=${e.kind}>
      <div class="top"><b>${e.name}<small>${t.kind[e.kind]}</small></b>
        ${e.kind==="person"?r`<sw-button variant="ghost" icon="trash" data-call-screen-remove aria-label=${je(t.removeName,{name:e.name})} ?disabled=${this.busy} @click=${()=>this.edit(this.rows.filter(a=>a.user_id!==e.user_id))}>${t.remove}</sw-button>`:c}
        <sw-toggle size="sm" labelHidden data-call-screen-show label=${je(t.showOn,{name:e.name})} .checked=${e.show} ?disabled=${this.busy} @change=${a=>this.redraft(e.user_id,{show:F(a)})}></sw-toggle></div>
      ${e.show?this.options(e,s):c}
    </div>`}add(e){const s=e.target,t=this.addable().find(a=>a.id===s.value);s.value="",t&&this.edit([...this.rows,{user_id:t.id,name:t.name,kind:"person",show:!0,stations:[],picture:!1,sound:!1}])}addable(){const e=this.view,s=e.screens.filter(t=>t.kind==="person").map(t=>({id:t.user_id,name:t.name}));return[...e.people,...s].filter(t=>!this.rows.some(a=>a.user_id===t.id))}render(){if(!h()||!b("system.configure"))return c;const e=R().screens,s=R().setting;if(this.failed)return r`<sw-card heading=${e.title} data-call-screens="error"><div class="row"><span class="lbl">${s.error}</span><sw-button size="lg" variant="ghost" icon="refresh" @click=${()=>void this.load()}>${s.retry}</sw-button></div></sw-card>`;const t=this.view;if(!t)return c;const a=this.addable();return r`<sw-card heading=${e.title} subheading=${e.sub} data-call-screens="ready">
      ${this.rows.length?Ps(this.rows,i=>i.user_id,i=>this.row(i,t.stations)):r`<p class="muted" data-call-screens-none>${e.none}</p>`}
      ${a.length?r`<div class="row screen-add"><span class="lbl">${e.add}<span class="muted">${e.addText}</span></span><sw-field class="ctl"><select data-call-screen-add aria-label=${e.add} ?disabled=${this.busy} @change=${this.add}>
            <option value="">${e.choose}</option>${a.map(i=>r`<option value=${i.id}>${i.name}</option>`)}</select></sw-field></div>`:c}
      <div class="foot">
        <sw-button variant="primary" icon="check" data-save-call-screens ?disabled=${!this.dirty||this.busy} @click=${()=>void this.save()}>${s.save}</sw-button>
        ${this.message?r`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:c}
        ${this.error?r`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:c}
      </div>
    </sw-card>`}};I.styles=[Le,j`
      :host {
        display: contents;
        --row: max(2.75rem, var(--sw-touch-desktop, 2.75rem));
        --sw-ctl-h-md: var(--row);
        --sw-ctl-h-sm: var(--row);
      }
      sw-card {
        margin-block-start: 0.75rem;
      }
      .screen {
        display: grid;
        gap: 0.25rem;
        padding-block: 0.6rem;
        border-block-start: thin solid var(--sw-border);
      }
      .top {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        min-block-size: var(--row);
      }
      .top > b {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
        font-weight: var(--sw-fw-semibold, 600);
      }
      .top small {
        display: block;
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm, 0.8rem);
        font-weight: var(--sw-fw-regular, 400);
      }
      .checks {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem 1.25rem;
      }
      .checks label {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        min-block-size: var(--row);
        cursor: pointer;
      }
      .row.stack {
        flex-direction: column;
        align-items: stretch;
      }
      .row.stack .lbl {
        flex: none;
      }
    `,ye];U([p()],I.prototype,"view",2);U([p()],I.prototype,"rows",2);U([p()],I.prototype,"busy",2);U([p()],I.prototype,"message",2);U([p()],I.prototype,"error",2);U([p()],I.prototype,"failed",2);I=U([N("system-call-screens")],I);const Bt=()=>js("system/wiskey-pairing"),Ft=()=>ps("system/wiskey-pairing/probe"),Ht=e=>ps("system/wiskey-pairing/repair",{confirm:!0,pause_rotation:e}),Ut=600*1e3;function Yt(e,s=Date.now()){if(!e)return!0;const t=Date.parse(e.at);return!Number.isFinite(t)||s-t>Ut}const Ze={paired:L("מצומד: WisKey מקבל את המפתח של Arx"),not_paired:L("לא מצומד"),unknown:L("לא ידוע עדיין")},Vt={SET:L("הגדרה"),POL:L("מדיניות"),PAIR:L("צימוד"),WK:L("צד WisKey"),OWN:L("פעולת בעלים"),RUN:L("הפעלה מחדש")};function Xt(e){const s=new Map;for(const t of e){const a=s.get(t.group)??[];a.push(t),s.set(t.group,a)}return[...s.entries()]}function Gt(e){const s={on:0,off:0,blocked:0,unknown:0};for(const t of e)s[t.state]+=1;return s}const me={r_provider_local:'מקור הווידאו והדיבור מוגדר "Arx (וידאו בלבד)", ולכן החיבור הישיר ל־WisKey לא מופעל.',f_provider_local:'בהגדרות › מתגי מסכי כניסה › מקור הווידאו והדיבור: "WisKey (וידאו ודיבור)", ואז הפעלה מחדש של Arx.',r_key_missing:"אין מפתח צימוד, ולכן Arx לא חותם על פקודות אל WisKey.",f_key_missing:'צימוד מחדש בבלוק "חיבור Arx ל-WisKey" למעלה.',r_key_unreadable:"לא ניתן לפענח את מפתח הגשר במכונה הזו.",f_key_unreadable:'צימוד מחדש בבלוק "חיבור Arx ל-WisKey" למעלה.',r_key_rotated:"מפתח הגשר הוחלף; החיבור הישיר של WisKey (גרסה 1) לא מקבל מפתח עם מזהה מפתח.",f_key_rotated:'צימוד מחדש בבלוק "חיבור Arx ל-WisKey" למעלה, עם כיבוי החלפת מפתח הגשר.',r_join_not_started:"החיבור הישיר לא פעיל כרגע.",f_join_not_started:'Arx מפעיל אותו לבד, בלי הפעלה מחדש, כש"מקור הווידאו והדיבור" הוא WisKey ומפתח הצימוד תקין; אם זה לא קורה - "בדוק חיבור חתום" בבלוק "חיבור Arx ל-WisKey" למעלה.',r_join_starting:"החיבור הישיר {what} כעת.",f_join_starting:"אין צורך בהפעלה מחדש: רעננו את הדף בעוד רגע.",r_join_error:"החיבור הישיר נכשל ({error}); Arx ינסה שוב לבד.",f_join_error:'"בדוק חיבור חתום" בבלוק "חיבור Arx ל-WisKey" למעלה.',r_not_proven:"עוד לא הוכח ש־WisKey מקבל את החתימה של Arx.",f_not_proven:'"בדוק חיבור חתום" בבלוק "חיבור Arx ל-WisKey" למעלה.',r_refused:"WisKey דחה את החתימה של Arx בבדיקה האחרונה.",f_refused:'ראו את ההנחיות בבלוק "חיבור Arx ל-WisKey" למעלה.',r_feed_not_listed:"Arx בוחר ב־WisKey לפי רשימת הפקודות שבערוץ השירות, ושם פקודות המדיה לא מופיעות ({why}).",f_feed_not_listed:"פריט פתוח בפיתוח: WisKey יפרסם את פקודות המדיה ברשימה, או ש־Arx יבחר לפי הגילוי החתום. לא פעולה של בעל המערכת.",r_feed_no_talk:"ברשימת הפקודות של ערוץ השירות אין את פקודות הדיבור.",f_feed_no_talk:"פריט פתוח בפיתוח (כמו בשורה של הווידאו).",r_direct_no_media:"בגילוי החתום (direct/capabilities) חסרות פקודות מדיה: {missing}.",f_direct_no_media:"עדכון WisKey לגרסה שמפרסמת אותן (בהתקנה ידנית - בעל המערכת).",r_no_talk_audio:"WisKey לא מציע את צליל העמדה בתוך שיחה (station_talk_audio) בגילוי החתום.",f_no_talk_audio:"עדכון WisKey (בהתקנה ידנית - בעל המערכת).",r_media_off:'המתג "מדיה של העמדות" כבוי.',f_media_off:"בהגדרות › מתגי מסכי כניסה: מדיה של העמדות - וידאו (או וידאו ודיבור).",r_media_no_talk:'המתג "מדיה של העמדות" מוגדר לווידאו בלבד.',f_media_no_talk:"בהגדרות › מתגי מסכי כניסה: מדיה של העמדות - וידאו ודיבור.",r_listen_off:'המתג "האזנה לעמדה" כבוי.',f_listen_off:"בהגדרות › מתגי מסכי כניסה: האזנה לעמדה.",r_listen_no_downlink:"הגילוי החתום האחרון של WisKey לא מציע האזנה לעמדה (station_talk_audio עם הבחירה media/talk_open.parameters.listen).",f_listen_no_downlink:'עדכון WisKey לגרסה שמציעה אותה (בהתקנה ידנית - בעל המערכת), ואז "בדוק חיבור חתום".',r_listen_offer_rejected:"WisKey מציע את station_talk_audio בצורה אחרת מזו ש־Arx קורא (arx.station_talk_audio.v1, בחירה, ברירת מחדל כבויה), ולכן Arx לא משתמש בה.",f_listen_offer_rejected:"פריט פתוח מול WisKey; לא פעולה של בעל המערכת.",r_listen_unknown:"עוד לא ידוע אם WisKey מציע האזנה לעמדה: אין גילוי חתום (לא מהחיבור הישיר ולא מבדיקה).",f_listen_unknown:'"בדוק חיבור חתום" בבלוק "חיבור Arx ל-WisKey" למעלה.',r_policy_b:"מדיניות B: Arx לא מתקין ולא מנהל את WisKey, והתכונה זמינה רק בהתקנה מנוהלת.",f_policy_b:"ממתין להתקנה מנוהלת (בעבודה, צוות ההתקנה המנוהלת). לא מפעילים את wiskey.auto_install ידנית.",r_owner_on_not_permitted:"הפעלת ההתקנה המנוהלת חסומה בגרסה הזו (OWNER_ON_PERMITTED).",f_owner_on_not_permitted:"ממתין לגרסה עם ההתקנה המנוהלת ואישור בעל המערכת.",r_service_grant_manual:"בהתקנה ידנית אין ב־WisKey כותב להרשאת השירות (native_service_grants_v1), ולכן WisKey עונה service_grant_required.",f_service_grant_manual:"תיפתר עם ההתקנה המנוהלת, או כשבעל המערכת יגדיר הרשאת שירות ב־WisKey (לפי הנחיות WisKey).",r_not_built:"הזרימה לא בנויה עדיין ב־Arx (קבוע בנייה כבוי).",f_not_built:"פריט פיתוח פתוח; אין מה להפעיל כרגע.",r_peer_receipt_off:"מתג אישור הקבלה של WisKey (wiskey.peer_receipt) כבוי, וקריאת רישום העמיתים לא בנויה.",f_peer_receipt_off:"פריט פיתוח פתוח; אין מה להפעיל כרגע.",r_acr5_off:"מתגי הקריאה החוזרת של WisKey כבויים ({on} מתוך 4 פעילים).",f_acr5_off:"הגדרות › אבטחה › WisKey.",r_doors_unmapped:"{count} דלתות לא משויכות לממסר בעמדת WisKey, ובקשת פתיחה נדחית.",f_doors_unmapped:"הגדרות › הקמה › שיוך דלתות: אשרו את ההצעות או שייכו ידנית.",r_windows_off:"חלונות הדלת כבויים (doors.windows.enabled).",f_windows_off:"חלונות דלת › הגדרות.",r_emergency_off:"פתיחת חירום כבויה (doors.emergency.enabled / open_enabled).",f_emergency_off:"חלונות דלת › חירום (מנהל מערכת, עם אישור).",r_automation_off:"פתיחת דלת מאוטומציה כבויה (doors.automation_open).",f_automation_off:"הגדרות › הקמה › פתיחת דלתות מאוטומציה.",r_lock_unsupported:"WisKey מסמן נעילת חירום כלא נתמכת (emergency_secure_unsupported_v1).",f_lock_unsupported:"ממתין ל־WisKey.",r_template_off:"שליחת תבניות וואטסאפ דרך WisKey כבויה (messaging.template_send).",f_template_off:"הגדרות ההודעות › תבניות וואטסאפ.",r_owner_excluded:"פקודות אישור כפול של WisKey מוחרגות בהחלטת בעל המערכת (ההרשאות של Arx הן הסמכות).",f_owner_excluded:"אין צורך להפעיל.",r_probe_unknown:"לא ידוע אם WisKey מקבל את החתימה (הבדיקה לא הסתיימה או לא הגיעה ל־WisKey).",f_probe_unknown:'"בדוק חיבור חתום" שוב.',r_check_failed:"לא ניתן לבדוק כרגע ({error}).",joinState_starting:"מופעל",joinState_connecting:"מתחבר",joinState_stopping:"נעצר",row_direct_api:"החיבור הישיר ל־WisKey (גילוי, זהות שירות)",row_w10_video:"וידאו של עמדה דרך WisKey",row_w10_talk:"דיבור דו־כיווני עם עמדה",row_w10_sound:"צליל העמדה בתוך שיחה",row_listen:"האזנה לעמדה בלי שיחה",row_native_people_writes:"כתיבת אנשים חתומה (Native, שרשרת אישור)",row_service_writer:"כותב השירות של WisKey (יצירה, עדכון, קוד, ביטול זמני)",row_readback:"קריאה חוזרת של הרשאות אדם מ־WisKey",row_csv_preview:"תצוגה מקדימה מאומתת ב־WisKey לייבוא CSV",row_capture_lease:"קליטת כרטיס בחתימה (capture lease)",row_door_release:"פתיחת דלת מ־Arx",row_programs_save:"שמירת תוכניות החזקה פתוחה בעמדה",row_door_windows:"חלונות דלת",row_emergency_open:"פתיחת חירום",row_emergency_lock:"נעילת חירום",row_door_automations:"פתיחת דלת מאוטומציה",row_feature_host:"מארח התכונות של WisKey",row_live_media_feature:"מדיה חיה לתכונות (media ingress)",row_template_send:"שליחת תבניות וואטסאפ דרך WisKey (גרסה 2)",row_template_queue:"תור תבניות וגרסה 3",row_event_cursor:"סמן אירועים עמיד (חידוש אחרי ניתוק)",row_relay_map_stage:"העברת מפת הממסרים ל־WisKey",row_job_approvals:"אישור כפול של WisKey",row_managed_install:"התקנה ועדכון מנוהלים של WisKey",row_generation_journal:"יומן דורות ותחזוקה של ההתקנה",grp_connection:"חיבור",grp_media:"מדיה ודיבור",grp_people:"אנשים",grp_doors:"דלתות",grp_messaging:"הודעות",grp_events:"אירועים",grp_install:"התקנה",link_accessTab:"הגדרות › מתגי מסכי כניסה",link_setup:"הגדרות › הקמה",link_securityWiskey:"הגדרות › אבטחה › WisKey",link_doorWindows:"חלונות דלת",link_bridgeTab:"הגדרות › גשר Arx"},$s=us("en","i18n/wiskey-feature-status","en"),qt={he:me,en:$s},Jt=Object.keys(me),Qt={"#/system/diagnostics?tab=access-control":"accessTab","#/system/setup":"setup","#/system/security/wiskey":"securityWiskey","#/wiskey/door-windows":"doorWindows","#/system/diagnostics?tab=ha":"bridgeTab"},Zt=Object.fromEntries(Jt.filter(e=>e.startsWith("grp_")).map(e=>[me[e],e.slice(4)]));function ie(){return ws(["en"])}const ea=/\{(\w+)\}/g;function q(e,s,t={}){const a=qt[s][e];return typeof a!="string"||!a||[...a.matchAll(ea)].map(o=>o[1]).some(o=>!(o in t)||t[o]===null||t[o]===void 0||typeof t[o]=="object")?null:fs(a,t)}function sa(e,s){const t=e.params??{};if(typeof t!="object"||Array.isArray(t))return null;const a={...t};if(e.code==="join_starting"){const i=typeof t.state=="string"?t.state:"",o=q(`joinState_${i}`,s);if(!o)return null;a.what=o}return a}function ta(e,s=ie()){if(s==="he")return e.text;const t=sa(e,s);return t&&q(`r_${e.code}`,s,t)||e.text}function aa(e,s=ie()){return!e.fix||s==="he"?e.fix:q(`f_${e.code}`,s)||e.fix}function ia(e,s=ie()){return s==="he"?e.label:q(`row_${e.key}`,s)||e.label}function ra(e,s=ie()){const t=Zt[e];return s==="he"||!t?e:q(`grp_${t}`,s)||e}function na(e,s=ie()){const t=Qt[e.href];return s==="he"||!t?e.label:q(`link_${t}`,s)||e.label}hs("i18n/wiskey-feature-status",{he:me,en:$s});const ks={lbl_bridge:"גשר Arx בתשתית המערכת",lbl_component:"רכיב WisKey",lbl_key:"מפתח הצימוד",lbl_acceptance:"WisKey מקבל את המפתח",lbl_discovery:"חוזה הגילוי (פקודות מדיה ודיבור)",lbl_provider:"מקור הווידאו והדיבור",lbl_rotation:"החלפת מפתח הגשר",lbl_events:"אירועי דלת אחרי הפעלה מחדש",lbl_last_error:"שגיאה אחרונה",l_bridge_ok:"הגשר מותקן ({version}) ומצומד; הוא שולח עדכון חתום כל דקה.",l_bridge_not_paired:"הגשר עוד לא צומד ל־Arx.",l_bridge_silent:"הגשר צומד, אבל לא שלח עדכון חתום מאז {since}. כנראה שהוא לא טעון או שהקוד שלו שונה מזה של Arx.",l_bridge_update_pending:"גרסת הגשר שרצה ({active}) שונה מהגרסה שהותקנה ({installed}); נדרשת הפעלה מחדש של תשתית המערכת.",l_bridge_rejected:"הגשר שולח עדכונים חתומים, אבל Arx דוחה אותם ({count} מאז {since}): הגשר חותם בקוד צימוד אחר מזה של Arx.",l_bridge_rejected_after_repair:"אחרי הצימוד מחדש הגשר עדיין חותם בקוד הישן: Arx דוחה את העדכונים שלו ({count} מאז {since}). הקוד החדש לא הגיע לגשר.",l_component_managed:"WisKey {version} · התקנה מנוהלת על ידי Arx.",l_component_manual:"WisKey {version} · התקנה ידנית (בעל המערכת מעדכן את WisKey בעצמו).",l_component_unknown:'גרסת WisKey לא ידועה כרגע: ערוץ השירות אל WisKey במצב "{feed}".',l_key_ok:"יש מפתח צימוד והוא יכול לחתום. טביעה: {fingerprint}.",l_key_missing:"אין מפתח צימוד: Arx לא יכול לחתום על שום פקודה אל WisKey.",l_key_unreadable:"מפתח הגשר שמור, אבל לא ניתן לפענח אותו במכונה הזו (למשל אחרי שחזור גיבוי ממכונה אחרת).",l_key_rotated:"מפתח הגשר הוחלף (החלפת מפתח). WisKey מקבל רק את קוד הצימוד המקורי, ולכן Arx לא חותם אליו יותר.",l_accepted:"WisKey קיבל את החתימה של Arx וזיהה אותו כזהות שירות ({checked}).",l_refused:"WisKey דחה את החתימה של Arx ({code}): הקוד שאצלו לא תואם את המפתח של Arx, או שהגשר לא טעון אצלו.",l_probe_key:'לא נשלחה בדיקה: אין מפתח שיכול לחתום (ראו "מפתח הצימוד").',l_unreachable:"לא ניתן היה להגיע לחיבור הישיר של WisKey ({code}). אולי גרסת WisKey לא כוללת אותו, או ש־WisKey לא טעון.",l_probe_error:"הבדיקה לא הסתיימה ({code}); התוצאה לא ידועה.",l_probe_not_run:"עוד לא נבדק מול WisKey.",l_discovery_ok:"חוזה גילוי {protocol} גרסה {schema}: {listed} מתוך 6 פקודות המדיה והדיבור מפורסמות.",l_discovery_talk_missing:"WisKey מפרסם וידאו אבל לא את ארבע פקודות הדיבור ({missing}).",l_discovery_media_missing:"WisKey לא מפרסם את פקודות המדיה של העמדות ({missing}).",l_discovery_feed:"לפי ערוץ השירות: וידאו {video}, דיבור {talk} (לא נבדק בחיבור הישיר).",l_discovery_unknown:"חוזה הגילוי לא נקרא עדיין.",l_discovery_clock:"השעונים של Arx ו־WisKey רחוקים מדי זה מזה ({why}); פקודות חתומות יידחו.",l_provider_auto:"Arx בוחר לבד: החיבור הישיר של WisKey, ואם הוא לא זמין - הנתיב החתום דרך תשתית המערכת.",l_provider_local:'מקור הווידאו והדיבור מוגדר "Arx (וידאו בלבד)": Arx לא מדבר עם העמדות דרך WisKey, גם כשהצימוד תקין.',l_provider_feed_gate:'מקור הווידאו והדיבור מוגדר "WisKey (וידאו ודיבור)", אבל Arx בוחר ב־WisKey רק לפי רשימת הפקודות שבערוץ השירות, ושם פקודות המדיה לא מופיעות ({why}). לכן וידאו ודיבור לא עוברים דרך WisKey, גם כשהצימוד והחיבור הישיר תקינים.',l_provider_feed_no_talk:"ערוץ השירות מפרסם את פקודות הווידאו אבל לא את פקודות הדיבור, ולכן דיבור לא עובר דרך WisKey.",l_rotation_off:"החלפת מפתח הגשר כבויה; קוד הצימוד המקורי נשאר בתוקף.",l_rotation_risk:"החלפת מפתח הגשר מופעלת. החלפה תמחק את קוד הצימוד המקורי מהגשר, ו־WisKey יפסיק לקבל את Arx.",l_rotation_blocked_wiskey:"החלפת מפתח הגשר חסומה כל עוד WisKey מותקן: WisKey מאמת את Arx רק מול קוד הצימוד המקורי, וההחלפה מוחקת אותו מהגשר.",l_rotation_done:'מפתח הגשר כבר הוחלף; זה מה שמנתק את WisKey (ראו "מפתח הצימוד").',l_events_off:"המשכת אירועי הדלת מ־WisKey כבויה בהתקנה הזו; אירועים שקרו בזמן ש־Arx או WisKey היו כבויים עלולים לחסור.",l_events_not_run:"עוד לא נקראו אירועי דלת מ־WisKey מאז ש־Arx עלה.",l_events_ok:"המשך אחרון {at}: {delivered} אירועים חדשים, {duplicates} כפולים סוננו. {caught}",l_events_gap:"פער באירועי הדלת: {start} עד {end} ({why}). האירועים בטווח הזה לא הגיעו ל־Arx - ההיסטוריה שם לא שלמה.",l_events_unsupported:"גרסת WisKey לא מציעה המשך רציף של אירועים, ולכן אירועים שקרו בזמן ש־Arx או WisKey היו כבויים עלולים לחסור.",l_events_failed:"ההמשך האחרון ({at}) לא הצליח ({code}); Arx ינסה שוב מאותה נקודה. אם WisKey ימחק בינתיים אירועים שעוד לא נקראו - יירשם פער.",l_no_error:"אין שגיאה.",l_error:"{code}",x_bridge_not_paired:"בהגדרות › תשתית המערכת: העתיקו את קוד הצימוד והוסיפו בתשתית המערכת את האינטגרציה SMPLWISE Bridge עם הקוד הזה.",x_bridge_silent:"בתשתית המערכת: הגדרות › מכשירים ושירותים › SMPLWISE Bridge - ודאו שהיא טעונה (בלי שגיאה) והפעילו מחדש את תשתית המערכת. אם זה לא עוזר - צימוד מחדש (למטה).",x_bridge_update_pending:"הפעילו מחדש את תשתית המערכת כדי שהגרסה החדשה של הגשר תיטען.",x_bridge_rejected:'לרוב זו הודעת גילוי ישנה שהחזירה לגשר קוד ישן אחרי הפעלה מחדש של תשתית המערכת. Arx מגרסה 2.39.1 מוחק אותה בעצמו. לחצו "צימוד מחדש" למטה (מנהל מערכת). אם הקוד לא נשלח לגשר אוטומטית - הזינו אותו בגשר כפי שמוצג אחרי הצימוד.',x_bridge_rejected_after_repair:"אם הקוד נשלח אוטומטית: המתינו דקה (הגשר בודק את הקוד מול Arx ומחליף אותו בעצמו); אם השורה נשארת אדומה - הפעילו מחדש את תשתית המערכת. אם הקוד לא נשלח: הגדרות › מכשירים ושירותים › SMPLWISE Bridge › מחיקה, ואז הוספת אינטגרציה › SMPLWISE Bridge עם הכתובת והקוד שמוצגים כאן.",x_component_unknown:"בדקו ש־WisKey מותקן וטעון בתשתית המערכת. בהתקנה ידנית בעל המערכת מתקין ומעדכן אותו בעצמו.",x_key_missing:'לחצו "צימוד מחדש" למטה (מנהל מערכת). Arx ייצור קוד צימוד חדש.',x_key_unreadable:'לחצו "צימוד מחדש" למטה (מנהל מערכת). Arx ייצור קוד צימוד חדש במקום המפתח שאי אפשר לפענח.',x_key_rotated:'לחצו "צימוד מחדש" למטה (מנהל מערכת) והשאירו את "לכבות את החלפת מפתח הגשר" מסומן. הקוד החדש יחזור לגשר, ו־WisKey יקבל אותו.',x_refused:"אם הגשר שולח עדכונים (השורה הראשונה תקינה): הפעילו מחדש את תשתית המערכת וודאו שיש רק אינטגרציית SMPLWISE Bridge אחת. אם הגשר שקט - צימוד מחדש (למטה).",x_probe_key:'תקנו קודם את "מפתח הצימוד".',x_unreachable:"ודאו ש־WisKey טעון בתשתית המערכת ובגרסה 2.0.1 ומעלה. בהתקנה ידנית בעל המערכת מעדכן את WisKey. Arx ינסה בינתיים את הנתיב החתום דרך תשתית המערכת.",x_probe_error:'לחצו שוב "בדיקה מול WisKey". אם זה חוזר - בדקו שתשתית המערכת זמינה.',x_probe_not_run:'לחצו "בדיקה מול WisKey".',x_discovery_talk_missing:"עדכנו את WisKey לגרסה שמפרסמת את פקודות הדיבור (בהתקנה ידנית - בעל המערכת).",x_discovery_media_missing:"עדכנו את WisKey לגרסה שמפרסמת את פקודות המדיה של העמדות (בהתקנה ידנית - בעל המערכת).",x_discovery_unknown:'לחצו "בדיקה מול WisKey".',x_discovery_clock:"סנכרנו את השעון של שרת תשתית המערכת (NTP). Arx לא מזיז את השעון שלו.",x_provider_local:'בהגדרות › מתגי מסכי כניסה › מקור הווידאו והדיבור: בחרו "WisKey (וידאו ודיבור)".',x_provider_feed_gate:"זה לא תלוי בצימוד: נדרש עדכון - או ש־WisKey יפרסם את פקודות המדיה גם ברשימת הפקודות של ערוץ השירות, או ש־Arx יבחר לפי הגילוי החתום. פריט פתוח בפיתוח, לא פעולה של בעל המערכת.",x_provider_feed_no_talk:"כמו בשורה למעלה: נדרש עדכון של רשימת הפקודות בערוץ השירות או של בחירת Arx. פריט פתוח בפיתוח.",x_rotation_risk:'אל תלחצו "החלפת מפתח" בכרטיס מפתח הגשר כל עוד WisKey בשימוש. אפשר לכבות את ההחלפה שם, או בצימוד מחדש למטה.',x_rotation_done:"צימוד מחדש (למטה) מחזיר קוד צימוד מקורי.",x_error:"ראו את השורה שמסומנת באדום למעלה.",x_events_off:"המשכת האירועים כובתה במכוון בהגדרת השרת של ההתקנה. כדי להפעיל אותה שוב - פנו לתמיכה.",x_events_not_run:"Arx קורא את האירועים ברגע שערוץ השירות אל WisKey מוכן. אם זה נמשך - בדקו את השורות למעלה.",x_events_gap:"אין מה לתקן ב־Arx: את האירועים שבטווח אפשר לראות ביומן הכניסות (כל עוד WisKey שומר אותם). השורה חוזרת לתקינה 7 ימים אחרי הפער.",x_events_unsupported:"עדכנו את WisKey לגרסה שמפרסמת המשך רציף של אירועים (בהתקנה ידנית - בעל המערכת).",x_events_failed:'אם זה חוזר: בדקו את השורות "מפתח הצימוד" ו"WisKey מקבל את המפתח" למעלה.',s_entry_single:"בתשתית המערכת: הגדרות › מכשירים ושירותים › SMPLWISE Bridge - ודאו שיש רשומה אחת בלבד ושהיא טעונה.",s_restart_infra:"הפעילו מחדש את תשתית המערכת (WisKey קורא את קוד הצימוד מהגשר כשהוא נטען).",s_check_again:'חזרו לכאן ולחצו "בדיקה מול WisKey".',s_update_wiskey:"עדכון WisKey הוא פעולה של בעל המערכת (התקנה ידנית, מדיניות B): התקינו את גרסת WisKey המאושרת (2.0.1 ומעלה) והפעילו מחדש את תשתית המערכת.",s_provider_choose:'בהגדרות › מתגי מסכי כניסה › מקור הווידאו והדיבור: "WisKey (וידאו ודיבור)".',s_announced_sent:"הקוד החדש נשלח לגשר הקיים: הגשר בודק אותו מול Arx ומחליף אותו בעצמו, בלי אישור. אם הגשר עוד לא הוגדר - בתשתית המערכת תופיע בקשה להוסיף את SMPLWISE Bridge; אשרו אותה.",s_announced_wait:'המתינו דקה עד שהגשר ישלח עדכון חתום (השורה "גשר Arx" תהפוך לתקינה).',s_announced_check:'לחצו "בדיקה מול WisKey".',s_manual_delete:"בתשתית המערכת: הגדרות › מכשירים ושירותים › SMPLWISE Bridge › שלוש הנקודות › מחיקה. לפני כן רשמו את האפשרויות שהוגדרו בה (משתמש שירות, האצלת שמירה, הרשאות להפעלה): הן נמחקות עם הרשומה.",s_manual_add:"הוספת אינטגרציה › SMPLWISE Bridge.",s_manual_url:"כתובת: {url} · קוד הצימוד: הקוד שמוצג כאן.",v_since_pairing:"הצימוד",v_video_yes:"כן",v_video_no:"לא",v_talk_yes:"כן",v_talk_no:"לא",v_start_unknown:"לא ידוע",v_caught_until:"Arx מעודכן עד {caught_at}.",v_caught_not_yet:"עוד לא הגיע לסוף הרשימה של WisKey.",v_why_first_start:"Arx התחיל בלי נקודת המשך",v_why_source_replaced:"WisKey הותקן מחדש או שמאגר האירועים שלו אופס",v_why_source_mismatch:"מאגר האירועים של WisKey התחלף",v_why_cursor_ahead:"ההיסטוריה של WisKey חזרה אחורה (שחזור)",v_why_retention_gap:"נקודת ההמשך ישנה מדי: WisKey כבר מחק את האירועים שאחריה",v_why_cursor_invalid:"WisKey לא זיהה את נקודת ההמשך",v_code_direct_connect_refused:"WisKey סגר את החיבור בלי תשובה - החתימה לא אומתה אצלו.",v_code_reply_unauthenticated:"התשובה של WisKey לא חתומה במפתח של Arx.",v_code_direct_identity_invalid:"WisKey החזיר זהות בפורמט לא מוכר.",v_code_direct_unreachable:"החיבור הישיר של WisKey לא נפתח.",v_code_direct_hello_timeout:"WisKey לא פתח את החיבור הישיר בזמן.",v_code_direct_hello_invalid:"פתיחת החיבור הישיר של WisKey בפורמט לא מוכר.",v_code_direct_connect_timeout:"WisKey לא ענה בזמן על בקשת החיבור.",v_code_direct_connect_failed:"החיבור הישיר נכשל.",v_code_bridge_not_paired:"אין מפתח צימוד.",v_code_bridge_key_rotated:"המפתח הוחלף, ו־WisKey לא מקבל מפתח מוחלף.",v_code_outcome_unknown:"לא התקבלה תשובה בזמן.",v_code_connection_closed:"החיבור נסגר באמצע.",v_code_probe_timeout:"הבדיקה לא הסתיימה בזמן.",v_code_clock_skew:"השעונים רחוקים מדי.",link_providerRow:"מקור הווידאו והדיבור"},xs=us("en","i18n/wiskey-pairing-status","en"),oa={he:ks,en:xs},la="#/system/diagnostics?tab=access-control";function re(){return ws(["en"])}const ca=/\{(\w+)\}/g;function J(e,s,t={}){const a=oa[s][e];return typeof a!="string"||!a||[...a.matchAll(ca)].map(o=>o[1]).some(o=>!(o in t)||t[o]===null||t[o]===void 0||typeof t[o]=="object")?null:fs(a,t)}function da(e,s){const t=e.params??{};if(typeof t!="object"||Array.isArray(t))return null;const a={...t};for(const[i,o]of Object.entries(t)){if(!i.endsWith("_code")||i==="_code")continue;const d=typeof o=="string"?J(`v_${i.slice(0,-5)}_${o}`,s,t):null;if(!d)return null;a[i.slice(0,-5)]=d}return a}function pa(e,s=re()){return s==="he"?e.label:J(`lbl_${e.key}`,s)||e.label}function ua(e,s=re()){if(s==="he")return e.text;const t=da(e,s);return t&&J(`l_${e.reason}`,s,t)||e.text}function ha(e,s=re()){return!e.fix||s==="he"||!e.fix_code?e.fix:J(`x_${e.fix_code}`,s)||e.fix}function es(e,s,t={},a=re()){return a==="he"||!Array.isArray(s)||s.length!==e.length?[...e]:e.map((i,o)=>typeof s[o]=="string"&&J(`s_${s[o]}`,a,t)||i)}function fa(e,s=re()){return s==="he"||e.href!==la?e.label:J("link_providerRow",s)||e.label}hs("i18n/wiskey-pairing-status",{he:ks,en:xs});var wa=Object.defineProperty,ya=Object.getOwnPropertyDescriptor,E=(e,s,t,a)=>{for(var i=a>1?void 0:a?ya(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(i=(a?d(s,t,i):d(i))||i);return a&&i&&wa(s,t,i),i};const ma={ok:"live",warn:"stale",blocked:"error",unknown:"unknown"},ga={ok:n("תקין"),warn:n("לתשומת לב"),blocked:n("חסום"),unknown:n("לא ידוע")},ba={on:"live",off:"offline",blocked:"error",unknown:"unknown"},va={local:n("Arx (וידאו בלבד)"),auto:n("WisKey (וידאו ודיבור)")},_a={on:n("פעיל"),off:n("כבוי"),blocked:n("חסום"),unknown:n("לא ידוע")};let x=class extends M{constructor(){super(...arguments),this.bare=!1,this.data=null,this.busy="",this.error="",this.confirming=!1,this.pauseRotation=!0,this.result=null,this.copied=!1,this.showFeatures=null,this.showTriage=null}get featuresShown(){return this.showFeatures??!this.bare}get triageShown(){return this.showTriage??!this.bare}connectedCallback(){super.connectedCallback(),h()&&b("system.configure")&&!be()&&this.load()}async load(){this.busy="load",this.error="";try{this.data=await Bt()}catch(e){this.error=v(e)}finally{this.busy=""}}async probe(){this.busy="probe",this.error="";try{this.data=await Ft()}catch(e){this.error=v(e)}finally{this.busy=""}}async repair(){this.busy="repair",this.error="";try{this.result=await Ht(this.pauseRotation),this.data=this.result.status,this.confirming=!1}catch(e){this.error=v(e)}finally{this.busy=""}}async copy(e){try{await navigator.clipboard.writeText(e),this.copied=!0,setTimeout(()=>this.copied=!1,2e3)}catch{this.copied=!1}}renderFacts(e){const s=e.facts;if(e.key==="discovery"&&s.listed&&typeof s.listed=="object"&&Object.keys(s.listed).length){const t=s.listed;return r`<div class="chips" data-wkp-listed>${Object.entries(t).map(([a,i])=>r`<span class="chip ${i?"on":""}"><bdi>${a}</bdi> ${i?"✓":"✗"}</span>`)}</div>`}if(e.key==="provider"){const t=Array.isArray(s.readiness)?s.readiness:[],a=s.row??null;return r`<div class="chips" data-wkp-provider><span class="chip" data-wkp-provider-choice=${String(s.choice??"")}>${va[String(s.choice)]??String(s.choice??"")}</span>
          <span class="chip">${n("רשימת ערוץ השירות:")} <bdi>${s.feed_reason?String(s.feed_reason):n("מפרסמת וידאו")}</bdi></span>
          ${t.map(i=>r`<span class="chip" data-wkp-readiness=${i}><bdi>${i}</bdi></span>`)}</div>
        ${a?r`<a href=${a.href} data-wkp-provider-link>${n('לשורה "{label}"',{label:fa(a)})}</a>`:c}`}return c}renderLine(e){const s=ha(e);return r`<div class="line" data-wkp-line=${e.key} data-state=${e.state}>
      <span class="lbl">${pa(e)}</span>
      <sw-badge kind=${ma[e.state]} label=${ga[e.state]}></sw-badge>
      <div class="body"><span>${ua(e)}</span>${this.renderFacts(e)}${s?r`<span class="fix ${e.state==="blocked"?"blocked":""}" data-wkp-fix>${n("איך מתקנים:")} ${s}</span>`:c}</div>
    </div>`}renderRepair(e){if(!e.repair.available&&!this.result)return c;const s=this.result;return r`<div class="section" data-wkp-repair>
      <h4>${n("צימוד מחדש")}</h4>
      ${s?r`<div class="muted" data-wkp-repair-done>${s.announced?n("נוצר קוד צימוד חדש והוא נשלח לגשר."):n("נוצר קוד צימוד חדש. יש להזין אותו בגשר בתשתית המערכת.")}${s.rotation_paused?` ${n("החלפת מפתח הגשר כובתה.")}`:""}</div>
            ${s.pairing_code?r`<div class="code"><span>${n("קוד הצימוד:")}</span><code data-wkp-code>${s.pairing_code}</code>
                  <sw-button size="sm" icon="copy" @click=${()=>this.copy(s.pairing_code??"")}>${this.copied?n("הועתק"):n("העתקה")}</sw-button></div>`:c}
            <ol data-wkp-repair-steps>${es(s.steps,s.step_codes,{url:s.addon_url}).map(t=>r`<li>${t}</li>`)}</ol>`:r`<div class="muted">${e.repair.announce?n("Arx יכול לתקן את זה בעצמו: ליצור קוד צימוד חדש ולשלוח אותו לגשר. פעולה של מנהל מערכת, נרשמת ביומן."):n("Arx יכול לתקן את זה בעצמו: ליצור קוד צימוד חדש (את הקוד מזינים בגשר בתשתית המערכת). פעולה של מנהל מערכת, נרשמת ביומן.")}</div>
            <div><sw-button variant="danger" size="sm" icon="link" data-wkp-repair-open ?disabled=${!!this.busy} @click=${()=>this.confirming=!0}>${n("צימוד מחדש")}</sw-button></div>`}
    </div>`}renderConfirm(e){return this.confirming?r`<sw-dialog open heading=${n("צימוד מחדש של Arx ו־WisKey")} data-wkp-confirm @close=${()=>this.confirming=!1}>
      <div class="dlg">
        <div>${n("Arx ייצור קוד צימוד חדש. עד שהגשר יקבל אותו, פעולות דרך הגשר (פתיחת דלת, פעולות בהתקנים, רשימת המשתמשים) ו־WisKey לא יעבדו, וכל אישור קליטת כרטיס פתוח יבוטל.")}</div>
        <div>${e.repair.announce?n("הקוד יישלח לגשר אוטומטית; ייתכן שתופיע בקשת אישור בתשתית המערכת."):n("בהתקנה הזו הקוד לא נשלח אוטומטית: יוצגו כאן הקוד והשלבים להזנתו בגשר.")}</div>
        <label class="chk"><sw-toggle size="sm" labelHidden in-label label=${n("לכבות גם את החלפת מפתח הגשר (מומלץ: החלפה מנתקת את WisKey)")} data-wkp-pause .checked=${this.pauseRotation} @change=${s=>this.pauseRotation=F(s)}></sw-toggle>
          <span>${n("לכבות גם את החלפת מפתח הגשר (מומלץ: החלפה מנתקת את WisKey)")}</span></label>
        ${this.error?r`<div class="err" role="alert">${this.error}</div>`:c}
      </div>
      <div class="dfoot"><sw-button variant="ghost" @click=${()=>this.confirming=!1}>${n("ביטול")}</sw-button>
        <sw-button variant="danger" data-wkp-confirm-ok ?disabled=${this.busy==="repair"} @click=${()=>this.repair()}>${this.busy==="repair"?n("מצמד…"):n("צימוד מחדש")}</sw-button></div>
    </sw-dialog>`:c}renderFeature(e){return r`<div class="feat" data-wkp-feature=${e.key} data-state=${e.state}>
      <span>${ia(e)}</span>
      <sw-badge kind=${ba[e.state]} label=${_a[e.state]}></sw-badge>
      <div class="reasons">
        ${e.reasons.map(s=>{const t=aa(s);return r`<div class="reason" data-wkp-reason=${s.code}><span class="kind">${Vt[s.kind]}</span>${ta(s)}${t?r` <span class="how">· ${n("איך מפעילים:")} ${t}</span>`:c}</div>`})}
        ${e.link?r`<a href=${e.link.href} data-wkp-link>${na(e.link)}</a>`:c}
      </div>
    </div>`}renderFeatures(e){if(!e.features.length)return c;const s=Gt(e.features);return r`<div class="section" data-wkp-features>
      <div class="top" style="border:0;padding:0">
        <h4>${n("מצב WisKey: תכונות בנויות")}</h4>
        <span class="muted">${n("{n} פעילות",{n:s.on})} · ${n("{n} כבויות",{n:s.off})} · ${n("{n} חסומות",{n:s.blocked})}${s.unknown?` · ${n("{n} לא ידוע",{n:s.unknown})}`:""}</span>
        <span class="sp"></span>
        <sw-button size="sm" variant="ghost" data-wkp-features-toggle @click=${()=>this.showFeatures=!this.featuresShown}>${this.featuresShown?n("הסתרה"):n("הצגה")}</sw-button>
      </div>
      ${this.featuresShown?Xt(e.features).map(([t,a])=>r`<div class="group"><h5>${ra(t)}</h5>${a.map(i=>this.renderFeature(i))}</div>`):c}
    </div>`}renderTriage(){return this.bare?r`<div class="section" data-wkp-triage>
        <div class="top" style="border:0;padding:0"><h4>${n("מצב WisKey: התנגשויות והתראות")}</h4><span class="sp"></span>
          <sw-button size="sm" variant="ghost" data-wkp-triage-toggle @click=${()=>this.showTriage=!this.triageShown}>${this.triageShown?n("הסתרה"):n("הצגה")}</sw-button></div>
        ${this.triageShown?r`<wk-triage-panel mode="compact"></wk-triage-panel>`:c}
      </div>`:r`<div class="section" data-wkp-triage>
      <h4>${n("מצב WisKey: התנגשויות והתראות")}</h4>
      <wk-triage-panel mode="compact"></wk-triage-panel>
    </div>`}summary(){const e=k().sum;if(be())return Me;const s=this.data;return s?`${Ze[s.verdict]} · ${s.talk_ready?e.pairingTalkReady:e.pairingTalkNot}`:this.error?e.failed:e.loading}updated(){this.bare&&G(this,{card:"pairing",summary:this.summary(),present:h()&&b("system.configure")})}render(){if(!h()||!b("system.configure"))return c;const e=this.data,s=be();return r`<sw-card heading=${this.bare?"":n("חיבור Arx ל-WisKey")} subheading=${this.bare?"":n("האם Arx ו־WisKey מצומדים, מה חסר ואיך משלימים. הבדיקה החתומה היא קריאה בלבד ונרשמת ביומן.")} data-wkp-card>
      ${s?r`<div class="muted" data-wkp-remote>${Me}</div>`:r`<div class="top">
              ${e?r`<sw-badge kind=${e.paired?"live":e.paired===!1?"error":"unknown"} filled label=${Ze[e.verdict]} data-wkp-verdict=${e.verdict}></sw-badge>
                  <span class="muted" data-wkp-talk>${e.talk_ready?n("דיבור דרך WisKey: מוכן"):n("דיבור דרך WisKey: לא מוכן")}</span>`:r`<span class="muted">${this.busy==="load"?n("טוען…"):""}</span>`}
              <span class="sp"></span>
              ${e?.probe?r`<span class="muted" data-wkp-checked>${n("נבדק ב־")}<bdi>${gs(e.probe.at,ds(),bs)}</bdi>${Yt(e.probe)?` · ${n("בדיקה ישנה, מומלץ לבדוק שוב")}`:""}</span>`:c}
              <sw-button size="sm" variant="primary" icon="shield" data-wkp-probe ?disabled=${!!this.busy} @click=${()=>this.probe()}>${this.busy==="probe"?n("בודק…"):n("בדוק חיבור חתום")}</sw-button>
            </div>
            ${this.error&&!this.confirming?r`<div class="err" role="alert" style="margin-block-start:8px">${this.error}</div>`:c}
            ${e?r`<div class="lines">${e.lines.map(t=>this.renderLine(t))}</div>
                  ${e.owner_steps.length?r`<div class="section" data-wkp-steps><h4>${n("מה נדרש מחוץ ל־Arx")}</h4><ol>${es(e.owner_steps,e.owner_step_codes).map(t=>r`<li>${t}</li>`)}</ol></div>`:c}
                  ${this.renderRepair(e)} ${this.renderFeatures(e)} ${this.renderTriage()} ${this.renderConfirm(e)}`:c}`}
    </sw-card>`}};x.styles=j`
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
    ${Oe}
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
  `;E([K({type:Boolean,reflect:!0})],x.prototype,"bare",2);E([p()],x.prototype,"data",2);E([p()],x.prototype,"busy",2);E([p()],x.prototype,"error",2);E([p()],x.prototype,"confirming",2);E([p()],x.prototype,"pauseRotation",2);E([p()],x.prototype,"result",2);E([p()],x.prototype,"copied",2);E([p()],x.prototype,"showFeatures",2);E([p()],x.prototype,"showTriage",2);x=E([N("system-wiskey-pairing")],x);const $a=2e3;function ss(e){const s=e.split(/\r?\n/).map(a=>a.split(/\s+/).filter(Boolean).join(" ")).filter(a=>a.length>0),t=_s({[g.phrases]:e}).phrases.length;return{shown:t,dropped:Math.max(0,s.length-t),builtIn:t===0}}const ka={off:"dispMediaOff",video:"dispMediaVideo",video_talk:"dispMediaTalk"},ts=()=>Ms.map(e=>[e,l(ka[e])]),xa={match:"live",filtered:"neutral",mismatch:"error",partial:"partial",not_permitted:"forbidden",unsupported:"unknown",unavailable:"offline"},Sa=e=>xa[e]??"unknown",as=e=>Ie(`out_${e}`,"out_unavailable");function Ka(e){return e.outcome==="filtered"?Ie(`why_${e.rule??"station_scope"}`,"why_station_scope"):e.outcome==="not_permitted"?l("why_permission"):e.outcome==="mismatch"?l("why_mismatch"):e.outcome==="partial"?l("why_partial"):""}function is(e){return!e||e.count===null||e.count===void 0?"—":e.complete?String(e.count):l("notComplete",{n:e.count})}const Wa=e=>Ie(`scr_${e}`,"scr_stations"),Ss=["overview","events","people","devices"];function Aa(e,s){const t=/^#\/wiskey\/([a-z-]+)$/.exec(e);return t?{native:s(t[1])===!0?e:null,classic:Ss.includes(t[1])?`${e}?classic=1`:null}:{native:e||null,classic:null}}const fe=[{screen:"overview",label:"chk_overview",items:["item_stations_count","item_ringing"]},{screen:"stations",label:"chk_stations",items:["item_stations_count","item_doors","item_technical"]},{screen:"people",label:"chk_people",items:["item_people_count","item_sample_person"]},{screen:"events",label:"chk_events",items:["item_last_events","item_event_filters"]},{screen:"schedules",label:"chk_schedules",items:["item_schedule"]}],Ee="sw.access.parity.checklist";function rs(e){try{const s=e?.getItem(Ee);if(!s)return{};const t=JSON.parse(s);if(!t||typeof t!="object"||Array.isArray(t))return{};const a={};for(const i of fe){const o=t[i.screen];if(!(!o||typeof o!="object"))for(const d of i.items)o[d]===!0&&((a[i.screen]??={})[d]=!0)}return a}catch{return{}}}function Ea(e,s){try{if(!e)return;Object.keys(s).length?e.setItem(Ee,JSON.stringify(s)):e.removeItem(Ee)}catch{}}function Ta(e,s,t){const a=JSON.parse(JSON.stringify(e)),i=a[s]??={};return i[t]?delete i[t]:i[t]=!0,Object.keys(i).length||delete a[s],a}function Ca(e){const s={};for(const t of fe){const a=e?.[t.screen];if(!(!a||typeof a!="object"))for(const i of t.items)a[i]&&((s[t.screen]??={})[i]=!0)}return s}function Oa(e){const s={};for(const[t,a]of Object.entries(e)){const i=Object.keys(a).filter(o=>a[o]);i.length&&(s[t]=i.sort())}return s}function ns(e,s){let t=0,a=0;for(const i of s)a+=i.items.length,t+=i.items.filter(o=>e[i.screen]?.[o]).length;return{done:t,all:a}}var Ra=Object.defineProperty,La=Object.getOwnPropertyDescriptor,y=(e,s,t,a)=>{for(var i=a>1?void 0:a?La(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(i=(a?d(s,t,i):d(i))||i);return a&&i&&Ra(s,t,i),i};const os={[g.callHint]:xe.callHint,[g.talk]:xe.talk,[g.announceScope]:xe.announceScope,[g.phrases]:"",[B]:"off",[pe]:"local",[O]:String(Xs),[Ae]:"off",[X]:"",[V]:""},ce="access.station_caps_only_when_read",de="access.akuvox_writes_allowed";let w=class extends M{constructor(){super(...arguments),this.show="all",this.bare=!1,this.saved=null,this.draft={},this.canEdit=!1,this.busy=!1,this.message="",this.error="",this.failed="",this.readiness=null,this.readinessFailed=!1,this.engines=null,this.enginesState="idle",this.capsStrict=!1,this.capsBusy=!1,this.capsMessage="",this.capsError="",this.akxOn=!1,this.akxBusy=!1,this.akxMessage="",this.akxError="",this.gen=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){this.gen+=1,super.disconnectedCallback()}read(e){const s=_s(e);return{[g.callHint]:s.callHint,[g.talk]:s.talk,[g.announceScope]:s.announceScope,[g.phrases]:String(e[g.phrases]??""),[B]:Bs(e),[pe]:Ds(e),[O]:String(Ns(e)),[Ae]:mt(e),[X]:Xe(e).engine,[V]:Xe(e).language}}async load(){const e=++this.gen;if(this.failed="",!h()){this.saved={...os};return}try{const s=await Fs();if(e!==this.gen)return;this.saved=this.read(s.settings),this.capsStrict=s.settings[ce]==="off",this.akxOn=s.settings[de]==="on",this.canEdit=!!s.can_edit&&b("system.configure"),this.show!=="announce"&&this.loadReadiness(),this.show!=="display"&&this.canEdit&&this.enginesState==="idle"&&this.loadEngines()}catch(s){if(e!==this.gen)return;this.failed=v(s)}}async loadReadiness(){if(!h()||!b("system.configure"))return;const e=this.gen;this.readinessFailed=!1;try{const s=await Hs();e===this.gen&&(this.readiness=s)}catch{e===this.gen&&(this.readinessFailed=!0)}}async loadEngines(){const e=this.gen;this.enginesState="loading";try{const s=await Us();if(e!==this.gen)return;this.engines=s.tts??null,this.enginesState=s.tts?"ready":"unavailable"}catch{e===this.gen&&(this.enginesState="unavailable")}}readinessLine(){if(!h()||!b("system.configure"))return null;const e=Ne().source;if(this.readinessFailed)return{state:"failed",text:e.failed};const s=Ys(this.readiness);if(!s)return{state:"checking",text:e.checking};const t=this.value(pe)==="auto";if(s.state==="ok")return{state:"ok",text:t?e.ok:e.okLocal};const a=e.capsKinds[Vs(this.readiness)],i=s.codes.map(d=>De(e.codes[d],{kind:a})).join("; "),o=t?s.state==="partial"?e.videoOnly:e.fallback:"";return{state:s.state,text:`${De(e.missing,{list:i})}${o?` - ${o}`:""}`}}settled(){const e=this.show!=="announce"&&h()&&b("system.configure")&&!this.readinessFailed&&this.readiness===null,s=this.show!=="display"&&this.canEdit&&(this.enginesState==="idle"||this.enginesState==="loading");return!e&&!s}value(e){return this.draft[e]??this.saved?.[e]??os[e]}set(e,s){const t={...this.draft};if(this.saved&&this.saved[e]===s?delete t[e]:t[e]=s,this.draft=t,this.message="",e===X){const a=this.value(V),i=this.engineLanguages(s);a&&i.length&&!i.includes(a)&&this.set(V,"")}}engineLanguages(e){const s=e||Ge(this.engines);return this.engines?.engines.find(t=>t.engine_id===s)?.supported_languages??[]}ttsRows(){const e=vt().setting,s=!h()||!this.canEdit,t=this.value(X),a=this.value(V),i=this.engines?.engines??[],o=this.enginesState==="ready",d=o&&!!t&&!i.some(W=>W.engine_id===t),u=i.find(W=>W.engine_id===Ge(this.engines)),_=[["",e.systemDefault],...i.map(W=>[W.engine_id,W.name])];t&&!i.some(W=>W.engine_id===t)&&_.push([t,o?oe(e.missingOption,{engine:t}):t]);const C=this.engineLanguages(t),$=[["",e.languageAuto],...C.map(W=>[W,`${_t(W)} · ${W}`])];a&&!C.includes(a)&&$.push([a,o&&C.length?oe(e.missingLanguageOption,{language:a}):a]);const m=s?r`<span class="muted">${e.engineText}</span>`:d?r`<span class="msg warn" role="status" data-tts-fixed-missing><sw-icon name="warning" size=${13}></sw-icon>${oe(e.missing,{engine:t})}</span>`:this.enginesState==="unavailable"?r`<span class="muted" role="status" data-tts-fixed-list="unavailable">${e.listUnavailable}</span>`:o&&!i.length?r`<span class="muted" role="status" data-tts-fixed-list="empty">${e.noEngines}</span>`:r`<span class="muted">${this.enginesState==="loading"?e.loading:e.engineText}</span>`,ge=!t&&u?r`<span class="muted" data-tts-fixed-default-now>${oe(e.systemDefaultNow,{name:u.name})}</span>`:c;return r`<div class="row" data-access-display-tts-engine><span class="lbl">${e.engine}${m}${ge}</span>
        ${this.select(X,_)}</div>
      ${C.length||a?r`<div class="row" data-access-display-tts-language><span class="lbl">${e.language}<span class="muted">${e.languageText}</span></span>
            ${this.select(V,$)}</div>`:c}`}payload(){const e={...this.draft};if(O in e){const s=ve(String(e[O]));if(s===null)return null;e[O]=s}return e}async save(){if(!Object.keys(this.draft).length||this.busy)return;const e=this.payload();if(e){this.busy=!0,this.error="";try{const s=await _e(e);this.saved=this.read(s.settings),this.capsStrict=s.settings[ce]==="off",this.akxOn=s.settings[de]==="on",this.draft={},$e(),this.message=l("dispSaved"),this.show!=="announce"&&this.loadReadiness()}catch(s){this.error=v(s)}finally{this.busy=!1}}}capsShown(){return!h()||this.canEdit&&yt(Re.me)}async flipCaps(e){if(!(!h()||!this.capsShown()||this.capsBusy||e===this.capsStrict)){this.capsBusy=!0,this.capsMessage="",this.capsError="";try{const s=await _e({[ce]:e?"off":"on"});this.capsStrict=s.settings[ce]==="off",$e(),this.capsMessage=Y().setting.saved}catch(s){this.capsError=`${Y().setting.failed} · ${v(s)}`}finally{this.capsBusy=!1}}}async flipAkuvox(e){if(!(!h()||!this.capsShown()||this.akxBusy||e===this.akxOn)){this.akxBusy=!0,this.akxMessage="",this.akxError="";try{const s=await _e({[de]:e?"on":"off"});this.akxOn=s.settings[de]==="on",$e(),this.akxMessage=Y().setting.saved}catch(s){this.akxError=`${Y().setting.failed} · ${v(s)}`}finally{this.akxBusy=!1}}}akuvoxRow(){if(!this.capsShown())return c;const e=Y().akuvoxWrites;return r`<div class="row" data-access-display-akuvox>
      <span class="lbl">${e.label}<span class="muted">${e.text}</span><span class="muted" data-akuvox-warning>${e.warning}</span>
        ${this.akxMessage?r`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.akxMessage}</span>`:c}
        ${this.akxError?r`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.akxError}</span>`:c}</span>
      <sw-toggle controlled labelHidden label=${e.label} data-set-akuvox-writes .checked=${this.akxOn} ?disabled=${!h()||this.akxBusy}
        @change=${s=>void this.flipAkuvox(F(s))}></sw-toggle>
    </div>`}capsRow(){if(!this.capsShown())return c;const e=Y().setting;return r`<div class="row" data-access-display-caps>
      <span class="lbl">${e.label}<span class="muted">${e.text}</span>
        ${this.capsMessage?r`<span class="msg ok" role="status" data-access-display-caps-saved><sw-icon name="check" size=${13}></sw-icon>${this.capsMessage}</span>`:c}
        ${this.capsError?r`<span class="msg err" role="alert" data-access-display-caps-error><sw-icon name="warning" size=${13}></sw-icon>${this.capsError}</span>`:c}</span>
      <sw-toggle controlled labelHidden label=${e.label} data-set-station-caps .checked=${this.capsStrict} ?disabled=${!h()||this.capsBusy}
        @change=${s=>void this.flipCaps(F(s))}></sw-toggle>
    </div>`}select(e,s){const t=!h()||!this.canEdit;return r`<sw-field class="ctl"><select data-set-access-display=${e} ?disabled=${t||this.busy} @change=${a=>this.set(e,a.target.value)}>
      ${s.map(([a,i])=>r`<option value=${a} ?selected=${this.value(e)===a}>${i}</option>`)}
    </select></sw-field>`}talkMax(){const e=!h()||!this.canEdit,s=this.value(O),t=ve(s)===null;return r`<div class="row" data-access-display-talk-max><span class="lbl">${l("dispTalkMax")}</span>
      <sw-field class="ctl" hint=${t?l("dispTalkMaxInvalid",{min:Be,max:Fe}):l("dispTalkMaxUnit")}>
        <input type="number" inputmode="numeric" dir="ltr" min=${Be} max=${Fe} step="1" data-set-access-display=${O}
          aria-label=${l("dispTalkMax")} aria-invalid=${t?"true":"false"} ?disabled=${e||this.busy} .value=${s}
          @input=${a=>this.set(O,a.target.value)} />
      </sw-field></div>`}sourceRow(){const e=Ne().source,s=this.readinessLine();return r`<div class="row" data-access-display-source>
      <span class="lbl">${e.label}${s?r`<span class="muted" role="status" data-access-display-readiness=${s.state}>${s.text}</span>`:c}</span>
      ${this.select(pe,[["local",e.local],["auto",e.auto]])}
    </div>`}cardTitle(){return this.show==="announce"?k().title.announce:l("dispTitle")}summary(){const e=k().sum;if(this.failed)return e.failed;const s=this.saved;if(!s)return e.loading;const t=Object.keys(this.draft).length>0;if(this.show==="announce"){const d=s[g.announceScope]==="station"?l("dispAnnounceStation"):l("dispAnnounceScope"),u=s[X],_=u?this.engines?.engines.find(C=>C.engine_id===u)?.name??u:"";return se(Qs(d,_,ss(s[g.phrases]).shown),t)}const a=s[g.callHint]==="call"?l("dispCallHintCall"):l("dispCallHintEveryone"),i=s[g.talk]==="hidden"?l("dispTalkHidden"):e.talkShown,o=ts().find(([d])=>d===s[B])?.[1]??l("dispMediaOff");return se(Zs(a,i,o),t)}updated(){this.bare&&G(this,{card:this.show==="announce"?"announce":"display",summary:this.summary(),present:!0})}displayRows(){return r`<div class="row"><span class="lbl">${l("dispCallHint")}<span class="muted">${l("dispCallHintText")}</span></span>
        ${this.select(g.callHint,[["everyone",l("dispCallHintEveryone")],["call",l("dispCallHintCall")]])}</div>
      <div class="row"><span class="lbl">${l("dispTalk")}<span class="muted">${l("dispTalkText")}</span></span>
        ${this.select(g.talk,[["classic",l("dispTalkClassic")],["hidden",l("dispTalkHidden")]])}</div>
      <div class="row" data-access-display-media><span class="lbl">${l("dispMedia")}</span>
        ${this.select(B,ts())}</div>
      ${this.value(B)!=="off"?this.sourceRow():c}
      ${this.value(B)==="video_talk"?this.talkMax():c}
      ${this.value(B)!=="off"?r`<div class="row" data-access-display-listen><span class="lbl">${Z().setting.label}<span class="muted">${Z().setting.text}</span></span>
            ${this.select(Ae,[["off",Z().setting.off],["on",Z().setting.on],["probe",Z().setting.probe]])}</div>`:c}
      ${this.capsRow()}
      ${this.akuvoxRow()}`}announceRows(e){const s=this.value(g.phrases),t=ss(s);return r`<div class="row"><span class="lbl">${l("dispAnnounce")}<span class="muted">${l("dispAnnounceText")}</span></span>
        ${this.select(g.announceScope,[["scope",l("dispAnnounceScope")],["station",l("dispAnnounceStation")]])}</div>
      ${this.ttsRows()}
      <div class="row stack"><span class="lbl">${l("dispPhrases")}<span class="muted">${l("dispPhrasesText",{n:bt,len:gt})}</span></span>
        <sw-field hint=${[t.builtIn?l("dispPhrasesBuiltIn"):l("dispPhrasesCount",{n:t.shown}),t.dropped?l("dispPhrasesDropped",{n:t.dropped}):""].filter(Boolean).join(" · ")}>
          <textarea data-set-access-display=${g.phrases} aria-label=${l("dispPhrases")} maxlength=${$a} rows=${this.bare?"3":"5"} ?disabled=${e||this.busy} .value=${s} @input=${a=>this.set(g.phrases,a.target.value)}></textarea>
        </sw-field></div>`}render(){const e=this.bare?"":this.cardTitle();if(this.failed)return r`<sw-card heading=${e} data-access-display="error" data-access-display-show=${this.show}><div class="row"><span class="lbl">${this.failed}</span><sw-button size="lg" variant="ghost" icon="refresh" @click=${()=>void this.load()}>${l("dispRetry")}</sw-button></div></sw-card>`;if(!this.saved)return r`<sw-card heading=${e} data-access-display="loading" data-access-display-show=${this.show}><div class="row"><span class="lbl muted">${l("dispLoading")}</span></div></sw-card>`;const s=!h()||!this.canEdit,t=Object.keys(this.draft).length>0,a=ve(this.value(O))!==null,i=this.bare?"":this.show==="announce"?k().announceSub:l("dispSub");return r`<sw-card heading=${e} subheading=${i} data-access-display="ready" data-access-display-settled=${this.settled()?"true":"false"} data-access-display-show=${this.show}>
      ${this.show!=="announce"?this.displayRows():c}
      ${this.show!=="display"?this.announceRows(s):c}
      ${s?r`<div class="muted" data-access-display-readonly>${h()?l("dispReadOnly"):""}</div>`:r`<div class="foot">
            <sw-button variant="primary" icon="check" data-save-access-display ?disabled=${!t||!a||this.busy} @click=${()=>void this.save()}>${l("dispSave")}</sw-button>
            ${this.message?r`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:c}
            ${this.error?r`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:c}
          </div>`}
    </sw-card>`}};w.styles=[Le,j`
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
      /* STATION-CAPS-SETTING-2600: the switch's answer is a pill under its text, not a full-width band */
      [data-access-display-caps] .msg,
      [data-access-display-akuvox] .msg {
        align-self: flex-start;
      }
    `,ye];y([K({reflect:!0})],w.prototype,"show",2);y([K({type:Boolean,reflect:!0})],w.prototype,"bare",2);y([p()],w.prototype,"saved",2);y([p()],w.prototype,"draft",2);y([p()],w.prototype,"canEdit",2);y([p()],w.prototype,"busy",2);y([p()],w.prototype,"message",2);y([p()],w.prototype,"error",2);y([p()],w.prototype,"failed",2);y([p()],w.prototype,"readiness",2);y([p()],w.prototype,"readinessFailed",2);y([p()],w.prototype,"engines",2);y([p()],w.prototype,"enginesState",2);y([p()],w.prototype,"capsStrict",2);y([p()],w.prototype,"capsBusy",2);y([p()],w.prototype,"capsMessage",2);y([p()],w.prototype,"capsError",2);y([p()],w.prototype,"akxOn",2);y([p()],w.prototype,"akxBusy",2);y([p()],w.prototype,"akxMessage",2);y([p()],w.prototype,"akxError",2);w=y([N("system-access-display")],w);function Ia(e){const s=new URLSearchParams;return e.asUser&&s.set("as_user",e.asUser),s.set("hours",String(e.hours??24)),s.toString()}const za=(e={},s)=>ys(`access-control/parity?${Ia(e)}`,{signal:s}),Pa=()=>ys("access-control/parity/checklist"),ja=e=>Gs("access-control/parity/checklist",{ticks:e});var Ma=Object.defineProperty,Na=Object.getOwnPropertyDescriptor,T=(e,s,t,a)=>{for(var i=a>1?void 0:a?Na(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(i=(a?d(s,t,i):d(i))||i);return a&&i&&Ma(s,t,i),i};const Ke=[24,168],ls="display:inline-flex;align-items:center;min-block-size:var(--sw-touch-desktop,44px);padding:0 12px;box-sizing:border-box;border:1px solid var(--sw-border-strong);border-radius:var(--sw-r-pill);color:var(--sw-text);text-decoration:none;font-size:var(--sw-fs-sm)";function cs(){try{return{kind:"iana",name:Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC"}}catch{return{kind:"iana",name:"UTC"}}}let S=class extends M{constructor(){super(...arguments),this.rev=0,this.show="all",this.bare=!1,this.subject="",this.hours=Ke[0],this.users=[],this.ticks={},this.tickInfo=null,this.tickError="",this.serverKept=!0,this.asked=!1,this.lastRev=0,this.switchedOn=e=>{const s=ke.find(t=>He[t]===e);return s?Ue[s]==="smplwise":null}}connectedCallback(){super.connectedCallback(),this.res=new kt({fetch:()=>za({asUser:this.subject||void 0,hours:this.hours}),pick:e=>e.parity,onChange:()=>this.requestUpdate()}),this.serverTicks()?this.loadTicks():this.ticks=rs(ee()),h()&&b("system.configure")&&this.show!=="checklist"&&$t().then(e=>this.users=e.users.filter(s=>s.active&&!s.is_self)).catch(()=>this.users=[])}disconnectedCallback(){this.res?.dispose(),super.disconnectedCallback()}updated(e){e.has("rev")&&this.rev!==this.lastRev&&(this.lastRev=this.rev,this.asked&&this.res.reload()),this.bare&&this.show!=="all"&&G(this,{card:this.show==="checklist"?"checklist":"parity",summary:this.summary(),present:!0})}run(){this.asked=!0,this.res.reload()}subjectItems(){return[{id:"",label:l("subjectMe")},...this.users.map(e=>({id:e.id,label:e.name||e.username||e.id}))]}hourItems(){return Ke.map(e=>({id:String(e),label:e===24?l("window24"):l("window168")}))}openCell(e){const s=Aa(e.route,this.switchedOn);return!s.native&&!s.classic?"—":r`<span style=${D.row}>
      ${s.native?r`<a style=${ls} href=${s.native} target="_blank" rel="noopener" data-parity-open="native">${l("openArx")}</a>`:c}
      ${s.classic?r`<a style=${ls} href=${s.classic} target="_blank" rel="noopener" data-parity-open="classic">${l("openClassic")}</a>`:c}
    </span>`}table(e){const s=a=>a,t=[{key:"screen",label:l("colScreen"),render:a=>r`<span style=${D.strong}>${Wa(s(a).screen)}</span>`},{key:"source",label:l("colSource"),render:a=>is(s(a).source)},{key:"native",label:l("colNative"),render:a=>{const i=s(a);return r`<span>${is(i.native)}${i.outcome==="filtered"&&i.expected_count!==null?r`<span style=${D.sub}>${l("expected",{n:i.expected_count})}</span>`:c}</span>`}},{key:"outcome",label:l("colOutcome"),render:a=>r`<sw-badge data-parity-outcome=${s(a).outcome} kind=${Sa(s(a).outcome)} label=${as(s(a).outcome)}></sw-badge>`},{key:"why",label:l("colWhy"),render:a=>{const i=s(a),o=Ka(i);return r`<span style=${D.wrap} data-parity-why>${o||c}${i.reason?r`<span style=${o?D.sub:D.raw}><span style=${D.raw}>${i.reason}</span></span>`:c}${!o&&!i.reason?"—":c}</span>`}},{key:"open",label:l("colOpen"),render:a=>this.openCell(s(a))}];return r`<sw-table data-parity-table .columns=${t} .rows=${e.screens} rowKey="screen"></sw-table>`}report(){const e=this.res.snap,s=e.data;let t;if(!this.asked)t=r`<div class="empty" data-parity-idle>${l("notRun")}</div>`;else if(e.busy&&!s)t=xt(6);else if(s)t=this.table(s);else return r`<sw-card flush data-access-card="parity">${this.head()}${St(e.failure??"error",e.message,()=>this.run())}</sw-card>`;const a=new Date;return r`<sw-card flush data-access-card="parity" data-parity-state=${this.asked?e.busy?"busy":s?"ready":"failed":"idle"}>
      ${this.head()}
      ${e.failure&&s?r`<div class="note err" role="alert" data-parity-failed><sw-icon name="warning" size=${16}></sw-icon><span>${e.message||as("unavailable")}</span></div>`:c}
      ${t}
      ${s?r`<div class="foot-note" data-parity-foot>${[l("ranFor",{name:s.subject.self?l("subjectMe"):s.subject.display_name,when:e.fetchedAt?qe(Je(e.fetchedAt,a,cs())):""}),l("windowNote",{n:s.window_hours}),l("summary",{match:s.summary.match??0,filtered:s.summary.filtered??0,mismatch:s.summary.mismatch??0})].join(" · ")}</div>`:c}
    </sw-card>`}head(){const e=this.res.snap.busy;return r`<div class="ch">
      ${this.bare?r`<div class="sub">${l("sub")}</div>`:r`<div><h3>${l("title")}</h3><div class="sub">${l("sub")}</div></div>`}
      <div class="ctl">
        ${this.users.length?r`<sw-dropdown tall data-parity-subject label=${l("subject")} .items=${this.subjectItems()} .value=${this.subject} @change=${s=>this.subject=s.detail.id}></sw-dropdown>`:c}
        <sw-dropdown tall data-parity-hours label=${l("window")} .items=${this.hourItems()} .value=${String(this.hours)} @change=${s=>this.hours=Number(s.detail.id)||Ke[0]}></sw-dropdown>
        <sw-button size="lg" variant="primary" icon="refresh" data-parity-run ?disabled=${e} @click=${()=>this.run()}>${e?l("running"):l("run")}</sw-button>
      </div>
    </div>`}serverTicks(){return this.serverKept&&h()&&b("system.configure")}async loadTicks(){try{this.showTicks(await Pa())}catch(e){e instanceof ue&&e.status===404?(this.serverKept=!1,this.ticks=rs(ee())):this.tickError=v(e)}}showTicks(e){this.tickInfo=e.ticks,this.ticks=Ca(e.ticks)}async storeTicks(e){const s=this.ticks;if(this.ticks=e,this.tickError="",!this.serverTicks()){Ea(ee(),e);return}try{this.showTicks(await ja(Oa(e)))}catch(t){this.ticks=s,this.tickError=v(t)}}tick(e,s){this.storeTicks(Ta(this.ticks,e,s))}clearTicks(){this.storeTicks({})}tickedBy(e,s){const t=this.tickInfo?.[e]?.[s];return t?`${t.by_name} · ${qe(Je(t.at,new Date,cs()))}`:""}checklist(){const e=fe.filter(t=>ke.includes(t.screen)),s=ns(this.ticks,e);return r`<sw-card flush data-access-card="parity-checklist">
      <div class="ch">
        ${this.bare?r`<div class="sub">${l("checklistSub")}</div>`:r`<div><h3>${l("checklistTitle")}</h3><div class="sub">${l("checklistSub")}</div></div>`}
        <div class="ctl">
          <span class="muted" data-parity-progress>${l("checklistDone",s)}</span>
          ${this.tickError?r`<span class="muted" role="alert" data-parity-tick-error>${this.tickError}</span>`:c}
          ${s.done?r`<sw-button size="lg" variant="ghost" data-parity-clear @click=${()=>this.clearTicks()}>${l("checklistClear")}</sw-button>`:c}
        </div>
      </div>
      <div class="chk-grid">${e.map(t=>{const a=He[t.screen],i=`#/wiskey/${a}`;return r`<div class="chk" data-parity-checklist=${t.screen}>
          <div class="chk-head">
            <span class="t">${l(t.label)}</span>
            ${Ue[t.screen]==="smplwise"?r`<a href=${i} target="_blank" rel="noopener" data-parity-open="native">${l("openArx")}</a>`:c}
            ${Ss.includes(a)?r`<a href=${`${i}?classic=1`} target="_blank" rel="noopener" data-parity-open="classic">${l("openClassic")}</a>`:c}
          </div>
          ${t.items.map(o=>r`<label class="item" title=${this.tickedBy(t.screen,o)}><input type="checkbox" data-parity-item=${`${t.screen}:${o}`} .checked=${!!this.ticks[t.screen]?.[o]} @change=${()=>this.tick(t.screen,o)} /><span>${l(o)}</span></label>`)}
        </div>`})}</div>
    </sw-card>`}summary(){const e=k().sum;if(this.show==="checklist"){const a=ns(this.ticks,fe.filter(i=>ke.includes(i.screen)));return et(a.done,a.all)}const s=this.res?.snap,t=s?.data;return!this.asked||!s?e.parityIdle:s.busy&&!t?e.parityBusy:t?l("summary",{match:t.summary.match??0,filtered:t.summary.filtered??0,mismatch:t.summary.mismatch??0}):e.parityFailed}render(){return r`<div class="stack" data-access-status="ready">${this.show!=="checklist"?this.report():c}${this.show!=="report"?this.checklist():c}</div>`}};S.styles=[Kt,j`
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
    `,ye];T([K({type:Number})],S.prototype,"rev",2);T([K({reflect:!0})],S.prototype,"show",2);T([K({type:Boolean,reflect:!0})],S.prototype,"bare",2);T([p()],S.prototype,"subject",2);T([p()],S.prototype,"hours",2);T([p()],S.prototype,"users",2);T([p()],S.prototype,"ticks",2);T([p()],S.prototype,"tickInfo",2);T([p()],S.prototype,"tickError",2);T([p()],S.prototype,"asked",2);S=T([N("system-access-parity")],S);var Da=Object.defineProperty,Ba=Object.getOwnPropertyDescriptor,Ks=(e,s,t,a)=>{for(var i=a>1?void 0:a?Ba(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(i=(a?d(s,t,i):d(i))||i);return a&&i&&Da(s,t,i),i};let we=class extends M{constructor(){super(...arguments),this.bare=!1}present(){return h()&&ms("access.stations.manage")}updated(){this.bare&&G(this,{card:"validation",summary:k().sum.validation,present:this.present()})}render(){if(!this.present())return c;const e=n("לכל עמדה: זהות, דלתות, תמונה דרך Arx ודרך WisKey, דיבור, אירועים ושעון. רץ רק כשלוחצים, ונשמר לכל ריצה.");return r`<sw-card heading=${this.bare?"":n("בדיקת קבלה לעמדות")} subheading=${this.bare?"":e}>
      ${this.bare?r`<p class="muted about">${e}</p>`:c}
      <div class="row" data-lv-card>
        <span class="muted">${n("פתיחת דלת עם עד היא פעולה נפרדת, למנהל מערכת בלבד.")}</span>
        <a href=${Wt} data-lv-card-link>${n("פתח את בדיקת הקבלה")}</a>
      </div>
    </sw-card>`}};we.styles=j`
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
    ${Oe}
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
  `;Ks([K({type:Boolean,reflect:!0})],we.prototype,"bare",2);we=Ks([N("system-wiskey-validation-card")],we);var Fa=Object.defineProperty,Ha=Object.getOwnPropertyDescriptor,Q=(e,s,t,a)=>{for(var i=a>1?void 0:a?Ha(s,t):s,o=e.length-1,d;o>=0;o--)(d=e[o])&&(i=(a?d(s,t,i):d(i))||i);return a&&i&&Fa(s,t,i),i};const Ua=820,Ya=32,Va=520;let P=class extends M{constructor(){super(...arguments),this.cards=[],this.open="",this.label="",this.inplace=!1,this.wide=!0,this.ro=null,this.watched=null,this.frame=0,this.onResize=()=>this.schedule()}schedule(){this.frame||(this.frame=requestAnimationFrame(()=>{this.frame=0,this.measure()}))}connectedCallback(){super.connectedCallback(),window.addEventListener("resize",this.onResize),typeof ResizeObserver=="function"&&(this.ro=new ResizeObserver(()=>this.schedule()),this.ro.observe(this))}disconnectedCallback(){window.removeEventListener("resize",this.onResize),this.frame&&cancelAnimationFrame(this.frame),this.frame=0,this.ro?.disconnect(),this.ro=null,this.watched=null,super.disconnectedCallback()}willUpdate(e){e.has("inplace")&&this.inplace&&(this.wide=!1)}updated(e){(e.has("open")||e.has("cards")||e.has("wide")||e.has("inplace"))&&this.measure(),this.inplace&&this.open&&e.has("open")&&e.get("open")!==void 0&&this.renderRoot.querySelector(`.head[data-fold-toggle="${CSS.escape(this.open)}"]`)?.scrollIntoView({block:"nearest"})}openBody(){return this.open?this.querySelector(`:scope > [slot="b-${CSS.escape(this.open)}"]`):null}measure(){const e=this.getBoundingClientRect().width,s=!this.inplace&&e>=Ua;if(e>0&&s!==this.wide){this.wide=s,this.dispatchEvent(new CustomEvent("fold-wide",{detail:{wide:s},bubbles:!0,composed:!0}));return}const t=this.openBody(),a=t?.firstElementChild??null;if(this.ro&&a!==this.watched&&(this.watched&&this.ro.unobserve(this.watched),a&&this.ro.observe(a),this.watched=a),!this.wide){this.style.removeProperty("--fold-room"),this.removeAttribute("tight"),t?.removeAttribute("data-fold-scroll");return}const i=Math.max(240,Math.floor(window.innerHeight-this.getBoundingClientRect().top-Ya));this.style.setProperty("--fold-room",`${i}px`),this.toggleAttribute("tight",i<Va),t&&(t.removeAttribute("data-fold-scroll"),t.scrollHeight>t.clientHeight+1&&t.setAttribute("data-fold-scroll",""))}press(e){this.dispatchEvent(new CustomEvent("fold-toggle",{detail:{id:e},bubbles:!0,composed:!0}))}render(){const e=this.cards.filter(s=>!s.hidden).length;return r`<div class="list ${this.wide?"wide":""}" role="group" aria-label=${this.label||c} data-fold-wide=${String(this.wide)}
        style=${`--fold-n:${Math.max(1,e)};--fold-span:${e+1}`}>
      ${this.cards.map(s=>r`<button type="button" class="head" ?hidden=${!!s.hidden} aria-expanded=${String(s.id===this.open)} data-fold-toggle=${s.id} title=${s.summary||c}
            @click=${()=>this.press(s.id)}>
            <span class="t">${s.title}</span>
            <span class="s" data-fold-summary=${s.id}>${s.summary||" "}</span>
            <sw-icon name="chevronDown" size=${14}></sw-icon>
          </button>
          <slot name=${`b-${s.id}`}></slot>`)}
    </div>`}};P.styles=j`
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
  `;Q([K({attribute:!1})],P.prototype,"cards",2);Q([K()],P.prototype,"open",2);Q([K()],P.prototype,"label",2);Q([K({type:Boolean,reflect:!0})],P.prototype,"inplace",2);Q([p()],P.prototype,"wide",2);P=Q([N("sw-fold-cards")],P);const ze=[{screen:"overview",label:f("מרכז הכניסה"),href:"#/wiskey/overview",detail:f("עמדות, צלצולים, פתיחת דלת ושיחה")},{screen:"events",label:f("פעילות"),href:"#/wiskey/events",detail:f("יומן הכניסות והאירועים")},{screen:"people",label:f("אנשים"),href:"#/wiskey/people",detail:f("כולל עורך האדם וקליטת כרטיס שנפתחים ממנו")},{screen:"stations",label:f("תחנות ודלתות"),href:"#/wiskey/devices",detail:f('התחנות, פתיחת דלת, מענה לשיחה והכרזה; לשונית "עמדות" של WisKey')},{screen:"schedules",label:f("לוחות זמנים"),href:"#/wiskey/schedules",detail:f("תוכניות הדלתות, ספריית לוחות הזמנים והצעות הפריסה, לצפייה בלבד; ב־WisKey הם בכלי הניהול, ולכן בבחירת WisKey אין לשונית נפרדת")}];function Xa(e){if(!e.layoutKnown())return r`<div class="sections"><sw-state-panel compact state="loading"></sw-state-panel></div>`;const s=e.accessLayout();return at(s)?ei(e,s==="accordion"):Ga(e,s)}function te(e,s="all"){const t=ze.some(i=>`access.ui.${i.screen}`in e.draft),a="ui.hide_wiskey"in e.draft||"access.phone_embed"in e.draft||he in e.draft;return s==="screens"?t:s==="area"?a:t||a}function Te(e,s,t=!1){const a=t?e.settings?.[`access.ui.${s}`]:e.value(`access.ui.${s}`);return String(a??"wiskey")==="smplwise"?"smplwise":"wiskey"}function Ws(e,s){return r`<div class="row"><span class="lbl">${f("הצג את WisKey במערכת")}<span class="muted">${f("הסתרה מסירה את כל אזור WisKey מהניווט לכל המשתמשים, ללא תלות בתפקיד; הבחירות למסכים הבודדים למטה חלות רק כשהאזור מוצג")}</span></span>
        <sw-field class="ctl"><select data-set-hide-wiskey ?disabled=${!s||!e.canEdit} @change=${t=>e.set("ui.hide_wiskey",t.target.value)}>
          <option value="false" .selected=${String(e.value("ui.hide_wiskey")??"false")!=="true"}>${f("מוצג")}</option><option value="true" .selected=${String(e.value("ui.hide_wiskey")??"false")==="true"}>${f("מוסתר")}</option>
        </select></sw-field></div>`}function As(e,s){return ze.map(t=>r`<div class="row"><span class="lbl">${t.label}<span class="muted">${t.detail} · <span class="ltr">${t.href}</span></span></span>
          <sw-field class="ctl"><select data-set-access-ui=${t.screen} ?disabled=${!s||!e.canEdit} @change=${a=>e.set(`access.ui.${t.screen}`,a.target.value)}>
            <option value="wiskey" .selected=${Te(e,t.screen)==="wiskey"}>${f("WisKey (מוטמע)")}</option>
            <option value="smplwise" .selected=${Te(e,t.screen)==="smplwise"}>Arx</option>
          </select></sw-field></div>`)}function Es(e,s){return r`<div class="row"><span class="lbl">${f("הטמעה גם באפליקציית הטלפון (ניסיוני)")}<span class="muted">${f('כבוי: באפליקציית הטלפון WisKey לא מוטמע - מוצג המסך של Arx או הערה, עם "פתח ב-WisKey". מופעל: Arx מעביר את ההזדהות של האפליקציה לתשתית המערכת שבתוך המסגרת. אם ההזדהות לא מצליחה, המסך חוזר לבד להתנהגות הרגילה.')}</span></span>
        <sw-field class="ctl"><select data-set-phone-embed ?disabled=${!s||!e.canEdit} @change=${t=>e.set("access.phone_embed",t.target.value)}>
          <option value="false" .selected=${String(e.value("access.phone_embed")??"false")!=="true"}>${f("כבוי")}</option><option value="true" .selected=${String(e.value("access.phone_embed")??"false")==="true"}>${f("מופעל")}</option>
        </select></sw-field></div>`}function Ts(e,s){const t=k().layout,a=We(e.value(he));return r`<div class="row" data-access-layout-row><span class="lbl">${t.label}<span class="muted">${t.text}</span></span>
        <sw-field class="ctl"><select data-set-access-layout aria-label=${t.label} ?disabled=${!s||!e.canEdit} @change=${i=>e.set(he,We(i.target.value))}>
          ${pt.map(i=>r`<option value=${i} .selected=${a===i}>${i===ut?`${t[i]} ${t.defaultMark}`:t[i]}</option>`)}
        </select></sw-field></div>`}function Cs(){return r`<div class="row" data-access-ui-fixed><span class="lbl">${f("שאר מסכי WisKey (סנכרון, בריאות, יומן שינויים, ניהול)")}<span class="muted">${f("קיימים רק ב־WisKey, ולכן תמיד מוטמעים")}</span></span><sw-field class="ctl"><select disabled><option selected>${f("WisKey (מוטמע) · קבוע")}</option></select></sw-field></div>`}function Os(){return r`<div class="muted" style="margin-block-start:8px">${f('במסך מוטמע הדפדפן מריץ את הממשק של WisKey עצמו בתוך תשתית המערכת, עם החיבור של המשתמש אליה: ההרשאות, האישורים והאודיט שם הם של WisKey, לא של Arx. "פתח בחלון מלא" פותח את אותו לוח בלשונית נפרדת.')}</div>
      <div class="muted" data-access-ui-embed-api style="margin-block-start:6px">${f("ההטמעה משתמשת בממשק ההטמעה של WisKey (WisKey 2.0.0-rc.19 ומעלה): הלשוניות נבנות מהמסכים ש־WisKey מתיר למשתמש והמעבר ביניהן נעשה בהודעות; בגרסאות WisKey ישנות יותר ההטמעה עוברת אוטומטית לשיטה הקודמת.")}</div>
      <div class="muted" data-access-ui-warning style="margin-block-start:6px;color:var(--sw-text)"><b>${f("שים לב:")}</b> ${f("משתמש שחשבון תשתית המערכת שלו מחזיק ב־WisKey הרשאת ניהול (manage), או שהוא מנהל תשתית המערכת, יכול בתוך WisKey המוטמע לפתוח דלתות ולערוך אנשים (PIN, כרטיסים, תוקף) — בלי שלב האישור של Arx ובלי רישום באודיט של Arx. התיעוד של הפעולות האלה נמצא רק ביומן של WisKey.")}</div>`}function Ce(e,s,t,a){return e.canEdit?e.renderSaveRow({tab:"access-control",hook:t,disabled:!a||e.busy||!s,onSave:()=>e.save()}):r`<div class="muted">${s?f("שינוי הבחירה דורש הרשאת מנהל מערכת."):f("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</div>`}function Ga(e,s){const t=h();return r`<div class="sections" data-access-layout=${s}>
    <sw-card heading=${f("מתגי מסכי כניסה")} subheading=${f("לכל מסך: הממשק המקורי של WisKey מוטמע כמו שהוא, או המסך שנבנה ב־Arx. הלשונית נשארת באותו מקום ובאותו שם.")}>
      ${Ws(e,t)}
      ${As(e,t)}
      ${Es(e,t)}
      ${Ts(e,t)}
      ${Cs()}
      ${Os()}
      ${Ce(e,t,"data-save-access-ui",te(e))}
    </sw-card>
    ${s==="tabs"?r`<system-access-display show="display"></system-access-display>`:r`<system-access-display></system-access-display><system-call-banner></system-call-banner><system-call-screens></system-call-screens>`}
    ${!t||b("access.admin.read")?r`<system-access-parity></system-access-parity>`:c}
    <system-wiskey-pairing></system-wiskey-pairing>
    <system-wiskey-diagnostics></system-wiskey-diagnostics>
    <system-wiskey-validation-card></system-wiskey-validation-card>
  </div>`}function qa(){return r`<div class="sections" data-access-layout="tabs" data-access-voice>
    <system-access-display show="announce"></system-access-display>
    <system-call-banner></system-call-banner><system-call-screens></system-call-screens>
  </div>`}function Ja(e,s){const t=e.foldPresent[s];if(t!==void 0)return t;const a=h();switch(s){case"parity":case"checklist":return!a||b("access.admin.read");case"calls":case"pairing":case"diagnostics":return a&&b("system.configure");case"validation":return a&&ms("access.stations.manage");default:return!0}}function Qa(e,s){if(s==="screens")return se(ot(ze.map(a=>({label:a.label,choice:Te(e,a.screen,!0)}))),te(e,"screens"));if(s==="area"){const a=e.settings;return se(lt(String(a?.["ui.hide_wiskey"]??"false")==="true",String(a?.["access.phone_embed"]??"false")==="true",We(a?.[he])),te(e,"area"))}const t=e.foldSummary[s]??k().sum.loading;return s==="calls"?ct(t,e.callScreens):t}function Za(e,s,t,a){const i=ht(s);if(!i)return;const o=ft(t,i,a);e.accessOpen=o,dt(ee(),Re.me?.user.id,o)}function ei(e,s=!1){const t=h(),a=k(),i=it.map(m=>({id:m,title:a.title[m],summary:Qa(e,m),hidden:!Ja(e,m)})),o=i.filter(m=>!m.hidden).map(m=>m.id),d=e.accessOpen??rt(ee(),Re.me?.user.id),u=!s&&e.accessWide,_=nt(d,o,u),C=!t||b("access.admin.read"),$=(m,ge)=>r`<div class="afold-body" slot=${`b-${m}`} role="region" aria-label=${a.title[m]} data-access-fold=${m} ?hidden=${m!==_}>${ge}</div>`;return r`<sw-fold-cards class="afolds" data-access-layout=${s?"accordion":"cards"} ?inplace=${s} label=${a.cardsLabel} .cards=${i} .open=${_}
      @fold-toggle=${m=>Za(e,m.detail.id,_,u)} @fold-wide=${m=>e.accessWide=m.detail.wide}>
    ${$("screens",r`<sw-card data-access-ui-card="screens">${As(e,t)}${Cs()}${Ce(e,t,"data-save-access-ui",te(e))}</sw-card>`)}
    ${$("area",r`<sw-card data-access-ui-card="area">${Ws(e,t)}${Es(e,t)}${Ts(e,t)}${Os()}${Ce(e,t,"data-save-access-area",te(e))}</sw-card>`)}
    ${$("display",r`<system-access-display show="display" bare></system-access-display>`)}
    ${$("announce",r`<system-access-display show="announce" bare></system-access-display>`)}
    ${$("calls",r`<system-call-banner bare></system-call-banner><system-call-screens @call-screens-state=${m=>e.callScreens=m.detail}></system-call-screens>`)}
    ${$("parity",C?r`<system-access-parity show="report" bare></system-access-parity>`:c)}
    ${$("checklist",C?r`<system-access-parity show="checklist" bare></system-access-parity>`:c)}
    ${$("pairing",r`<system-wiskey-pairing bare></system-wiskey-pairing>`)}
    ${$("diagnostics",r`<system-wiskey-diagnostics bare></system-wiskey-diagnostics>`)}
    ${$("validation",r`<system-wiskey-validation-card bare></system-wiskey-validation-card>`)}
  </sw-fold-cards>`}vs.tabViews[st]=Xa;vs.tabViews[tt]=qa;
