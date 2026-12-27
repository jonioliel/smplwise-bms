import{O as Q,bo as N,bm as U,bi as C,bk as X,bh as ee,bj as se,dz as $e,bg as ye,n as te,E as Ie,o as h,a as ae,z as E,g as ke,A as d,aw as R,b as r,d3 as K,q as ne,cm as Pe,J as B,bQ as Le,c as A,vR as j,K as je,jU as Ne,b4 as oe}from"./index-BEtvh26t.js";import{l as I}from"./live-1NRzCWAd.js";import{s as ie}from"./settings-C-2XCzfQ.js";import{c as Ue}from"./confirm-dialog-DtBHvZo8.js";import{b as Ke}from"./bubble-chrome-CQM-g6pG.js";import{t as q}from"./system-b-CGDZsxsA.js";import"./sw-logo-art-PLtEZJxU.js";const qe=["conservative","standard","off"],G=["alert","code","ticket","reminder"],de="messaging/whatsapp/pacing",Fe={view:()=>U(de),save:e=>N(de,e)};function ce(){return{mode:"conservative",wiskey_shared:!0,max_wait_min:{alert:60,code:5,ticket:360,reminder:720},budget:{per_minute:10,burst:5,burst_window_s:10},per_minute:null,burst:null,shared_budget_guaranteed:!1,share_pct:{alert:100,code:95,ticket:80,reminder:60},can_manage:!0,applies:!0,accounts:[{account_key:"entry:01JDEMOOFFICE",wiskey:{mapped:!0,verified:!1,unknown:!0,charged:null,throttled_until:null,leases_active:0},sends_1h:7,sends_24h:41,wiskey_1h:2,wiskey_24h:9,waiting:3,waiting_by_class:{ticket:1,reminder:2},oldest_wait_s:540,counters_24h:{sent:41,deferred:12,backoff:1,pair_backoff:0,expired:0},backoff:null,pairs_in_backoff:0}]}}let v=null;const Je={async view(){return v??=ce(),structuredClone(v)},async save(e){v??=ce(),e.mode&&(v.mode=e.mode),e.wiskey_shared!==void 0&&(v.wiskey_shared=e.wiskey_shared),e.max_wait_min&&(v.max_wait_min={...v.max_wait_min,...e.max_wait_min}),e.per_minute!==void 0&&(v.per_minute=e.per_minute),e.burst!==void 0&&(v.burst=e.burst),v.applies=v.mode!=="off";const s=v.mode==="standard"?{per_minute:20,burst:8}:{per_minute:10,burst:5};return v.budget=v.mode==="off"?null:{per_minute:v.per_minute??s.per_minute,burst:v.burst??s.burst,burst_window_s:10},structuredClone(v)}};function ue(){return Q()?Fe:Je}const re={title:"קצב שליחה משותף",mode:"מצב",mode_conservative:"שמרני",mode_standard:"רגיל",mode_off:"כבוי",wiskey:"WisKey שולח מאותו מספר",inactive:"לא פעיל",limits:"המתנה מרבית בדקות",perMinute:"הודעות בדקה",burstLbl:"פרץ ב-10 שניות",wiskeyUnknown:"מוני WisKey לא ידועים",reason_unread:"לא נקרא עדיין מ-WisKey",reason_stale:"הקריאה האחרונה מ-WisKey ישנה",reason_unsupported:"גרסת WisKey הזו אינה מדווחת את מוני השליחה",reason_error:"הקריאה מ-WisKey נכשלה",reason_invalid:"התשובה מ-WisKey לא שמישה",reason_truncated:"WisKey שלח רק חלק מהשולחים שלו",reason_absent:"WisKey לא כלל את השולח הזה",reason_unverified:"השולח לא הותאם בוודאות לשולח של WisKey",reason_incomplete:"מוני WisKey לשולח הזה חלקיים",reason_unreserved:"הודעות ש-WisKey שלח בלי להזמין מקום אינן ידועות",reason_other:"מוני WisKey אינם ידועים",err_minute:"ערך בין 1 ל-120",err_burst:"ערך בין 1 ל-60",cls_alert:"התראות",cls_code:"קודי אימות",cls_ticket:"הודעות",cls_reminder:"תזכורות",budget:"{n} בדקה · פרץ {b}",sentHour:"נשלחו בשעה האחרונה",wiskeyHour:"מהן WisKey",waiting:"ממתינות",oldest:"ההמתנה הארוכה ביותר",deferred:"נדחו ב-24 שעות",slowed:"האטות מהפלטפורמה",expired:"הסתיימו בלי שליחה",backoffUntil:"מואט עד {time}",pairs:"נמענים מואטים: {n}",noAccounts:"אין חשבונות",unit_s:"{n} שנ׳",unit_m:"{n} דק׳",unit_h:"{n} שע׳",saved:"נשמר",retry:"נסו שוב",err_range:"ערך בין 1 ל-2880",loadError:"לא ניתן לטעון את הקצב"},xe=C("en","i18n/messaging-pacing","en"),Oe=C("ar","i18n/messaging-pacing","ar"),Ee=C("ru","i18n/messaging-pacing","ru"),Ve={he:re,en:xe,ar:Oe,ru:Ee},Be=["ar","ru"];function Ge(){return se(["en","ar","ru"])}function p(e,s,t=Ge()){const a=Ve[t][e]??re[e]??e;return ee(a,s)}X("i18n/messaging-pacing",{he:re,en:xe,ar:Oe,ru:Ee},Be);const pe=[1,2880];function He(e){const s=Math.max(0,Math.round(e));return s<90?{n:s,u:"s"}:s<5400?{n:Math.round(s/60),u:"m"}:{n:Math.round(s/3600),u:"h"}}function Ye(e,s,t){if(!/^\d{1,4}$/.test(e.trim()))return null;const a=Number(e);return a>=s&&a<=t?a:null}const Ze=[1,120],Qe=[1,60];function Xe(e){if(!/^\d{1,4}$/.test(e.trim()))return null;const s=Number(e);return s>=pe[0]&&s<=pe[1]?s:null}function es(e,s){const t={};for(const a of G)s[a]!==void 0&&s[a]!==e.max_wait_min[a]&&(t[a]=s[a]);return t}function ss(e){return e.backoff!==null||e.pairs_in_backoff>0||e.counters_24h.backoff+e.counters_24h.pair_backoff>0}function ts(e){return e.counters_24h.expired>0?"bad":ss(e)?"warn":"ok"}const as={not_read:"reason_unread",discovery_unknown:"reason_unread",stale:"reason_stale",api_incompatible:"reason_unsupported",pacing_route_not_listed:"reason_unsupported",schema_version_missing:"reason_unsupported",schema_version_misplaced:"reason_unsupported",schema_version_unsupported:"reason_unsupported",route_error:"reason_error",envelope_invalid:"reason_invalid",coverage_inconsistent:"reason_invalid",truncated:"reason_truncated",sender_absent:"reason_absent",unverified:"reason_unverified",counters_incomplete:"reason_incomplete",unreserved_unknown:"reason_unreserved"};function he(e){const s=e.wiskey;return!s.unknown&&s.coverage!=="not_covered"?null:s.reason&&as[s.reason]||"reason_other"}var ns=Object.defineProperty,is=Object.getOwnPropertyDescriptor,S=(e,s,t,a)=>{for(var i=a>1?void 0:a?is(s,t):s,l=e.length-1,c;l>=0;l--)(c=e[l])&&(i=(a?c(s,t,i):c(i))||i);return a&&i&&ns(s,t,i),i};let x=class extends ae{constructor(){super(...arguments),this.labels={},this.view=null,this.state="loading",this.error="",this.ok="",this.busy=!1,this.edited={},this.okTimer=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){window.clearTimeout(this.okTimer),super.disconnectedCallback()}async load(){try{this.view=await ue().view(),this.state="ready",this.edited={}}catch(e){this.error=E(e),this.state="error"}}get editable(){return!!this.view?.can_manage}async save(e){if(!(this.busy||!this.editable)){this.busy=!0,this.error="";try{this.view=await ue().save(e),this.edited={},this.ok=p("saved"),window.clearTimeout(this.okTimer),this.okTimer=window.setTimeout(()=>this.ok="",2500)}catch(s){this.error=E(s),this.edited={}}finally{this.busy=!1}}}commitWaits(){if(!this.view)return;const e={};for(const t of G){const a=this.edited[t];if(a===void 0)continue;const i=Xe(a);if(i===null){this.error=p("err_range");return}e[t]=i}const s=es(this.view,e);Object.keys(s).length?this.save({max_wait_min:s}):this.edited={}}commitRate(e,s){const t=e==="per_minute"?Ze:Qe,a=Ye(s,t[0],t[1]);if(a===null){this.error=p(e==="per_minute"?"err_minute":"err_burst");return}this.save({[e]:a})}duration(e){const s=He(e);return p(`unit_${s.u}`,{n:s.n})}accountRow(e){const s=e.counters_24h,t=ts(e),a=e.backoff?ke(new Date(e.backoff.until)):"";return r`<div class="acct" data-pacing-account=${e.account_key} data-tone=${t}>
      <div class="head"><strong>${R(this.labels[e.account_key]??e.account_key)}</strong>
        ${e.backoff?r`<span class="tag warn" data-backoff><sw-icon name="warning" size="14"></sw-icon>${p("backoffUntil",{time:a})}</span>`:d}
        ${e.wiskey.unknown?r`<span class="tag" data-wiskey-unknown>${p("wiskeyUnknown")}</span>`:d}
        ${he(e)?r`<span class="tag" data-wiskey-reason=${e.wiskey.reason??""}>${p(he(e))}</span>`:d}
        ${e.pairs_in_backoff?r`<span class="tag warn" data-pairs>${p("pairs",{n:e.pairs_in_backoff})}</span>`:d}
        ${s.expired?r`<span class="tag bad" data-expired>${p("expired")}: ${s.expired}</span>`:d}</div>
      <div class="kv">
        <div data-k="sent"><span>${p("sentHour")}</span><b>${e.sends_1h}</b></div>
        <div data-k="wiskey"><span>${p("wiskeyHour")}</span><b>${e.wiskey_1h}</b></div>
        <div data-k="waiting"><span>${p("waiting")}</span><b>${e.waiting}</b></div>
        <div data-k="oldest"><span>${p("oldest")}</span><b>${e.oldest_wait_s===null?"–":this.duration(e.oldest_wait_s)}</b></div>
        <div data-k="deferred"><span>${p("deferred")}</span><b>${s.deferred}</b></div>
        <div data-k="slowed"><span>${p("slowed")}</span><b>${s.backoff+s.pair_backoff}</b></div>
      </div>
    </div>`}render(){if(this.state==="loading")return d;if(this.state==="error"||!this.view)return r`<sw-card data-card="pacing" data-state="error"><div class="msg err" role="alert">${p("loadError")}: ${this.error}
        <sw-button size="sm" variant="ghost" @click=${()=>void this.load()}>${p("retry")}</sw-button></div></sw-card>`;const e=this.view;return r`<sw-card data-card="pacing" data-state="ready" data-mode=${e.mode}>
      <div class="head"><strong>${p("title")}</strong>
        ${e.budget?r`<span class="tag ltr" data-budget>${p("budget",{n:e.budget.per_minute,b:e.budget.burst})}</span>`:d}
        ${e.applies?d:r`<span class="tag" data-inactive>${p("inactive")}</span>`}
        <span class="grow"></span></div>
      ${this.error?r`<div class="msg err" role="alert" data-error>${this.error}</div>`:d}
      ${this.ok?r`<div class="msg ok" role="status" data-ok>${this.ok}</div>`:d}
      <div class="row"><span class="lbl">${p("mode")}</span>
        <span class="ctl"><select class="in" data-pacing-mode aria-label=${p("mode")} .value=${I(e.mode)} ?disabled=${!this.editable||this.busy}
          @change=${s=>void this.save({mode:s.target.value})}>
          ${qe.map(s=>r`<option value=${s} ?selected=${s===e.mode}>${p(`mode_${s}`)}</option>`)}
        </select></span></div>
      <div class="row"><span class="lbl">${p("wiskey")}</span>
        <sw-toggle controlled label=${p("wiskey")} labelHidden data-pacing-wiskey .checked=${e.wiskey_shared} ?disabled=${!this.editable||this.busy}
          @change=${s=>void this.save({wiskey_shared:s.detail.checked})}></sw-toggle></div>
      <div class="row stack"><span class="lbl">${p("perMinute")} / ${p("burstLbl")}</span>
        <div class="waits" data-pacing-rate>
          <label>${p("perMinute")}<input class="in" inputmode="numeric" data-rate="per_minute" .value=${I(String(e.budget?.per_minute??""))} ?disabled=${!this.editable||this.busy||!e.budget}
            @change=${s=>this.commitRate("per_minute",s.target.value)}></label>
          <label>${p("burstLbl")}<input class="in" inputmode="numeric" data-rate="burst" .value=${I(String(e.budget?.burst??""))} ?disabled=${!this.editable||this.busy||!e.budget}
            @change=${s=>this.commitRate("burst",s.target.value)}></label></div></div>
      <div class="row stack"><span class="lbl">${p("limits")}</span>
        <div class="waits" data-pacing-limits>${G.map(s=>r`<label>${p(`cls_${s}`)}
          <input class="in" inputmode="numeric" data-wait=${s} .value=${I(this.edited[s]??String(e.max_wait_min[s]))} ?disabled=${!this.editable||this.busy}
            @input=${t=>this.edited={...this.edited,[s]:t.target.value}} @change=${()=>this.commitWaits()}></label>`)}</div></div>
      <div data-pacing-accounts>${e.accounts.length?K(e.accounts,s=>s.account_key,s=>this.accountRow(s)):r`<p class="muted" data-no-accounts>${p("noAccounts")}</p>`}</div>
    </sw-card>`}};x.styles=[ie,te`
    .tag { display: inline-flex; align-items: center; gap: 4px; padding: 3px 10px; border-radius: 999px; font-size: var(--sw-fs-xs); background: var(--sw-surface-3); color: var(--sw-text-2); white-space: nowrap; }
    .tag.warn { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .tag.bad { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
    .tag.ok { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-block-end: var(--sw-s-2); }
    .grow { flex: 1; }
    .waits { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: var(--sw-s-2); inline-size: 100%; }
    .waits label { display: flex; flex-direction: column; gap: 4px; font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .waits input { inline-size: 100%; min-inline-size: 0; box-sizing: border-box; }
    .waits label { min-inline-size: 0; }
    ${$e}
    .head strong { min-inline-size: 0; overflow-wrap: anywhere; }
    .acct { min-inline-size: 0; border-block-start: 1px solid var(--sw-border); padding-block: var(--sw-s-2); }
    .kv { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 4px var(--sw-s-3); margin-block-start: 6px; }
    .kv div { display: flex; justify-content: space-between; gap: 8px; font-size: var(--sw-fs-sm); min-inline-size: 0; }
    .kv span, .kv b { min-inline-size: 0; overflow-wrap: anywhere; }
    .kv b { font-variant-numeric: tabular-nums; }
    ${ye}
  `];S([Ie({attribute:!1})],x.prototype,"labels",2);S([h()],x.prototype,"view",2);S([h()],x.prototype,"state",2);S([h()],x.prototype,"error",2);S([h()],x.prototype,"ok",2);S([h()],x.prototype,"busy",2);S([h()],x.prototype,"edited",2);x=S([ne("messaging-pacing-card")],x);const rs=["handler","provider","other"],z="messaging/whatsapp/policy",ls={view:()=>U(z),setEnforce:e=>N(z,{enforce:e}),add:e=>B(`${z}/allow`,e),remove:async e=>(await Pe(`${z}/allow/${encodeURIComponent(e)}`),U(z)),selfWindow:e=>N(`${z}/self-messages`,{minutes:e})};function D(){return{enforce:!1,can_manage:!0,max_entries:500,allow:[{id:"demo00000001",label:"דנה כהן",role:"handler",last4:"0191"},{id:"demo00000002",label:'מעליות בע"מ',role:"provider",last4:"0192"}],self_messages:{active:!1,until:null,minutes_default:30,minutes_range:[1,240]}}}let g=null,os=3;const ds={async view(){return g??=D(),g.self_messages.until&&Date.parse(g.self_messages.until)<=Date.now()&&(g.self_messages={...g.self_messages,active:!1,until:null}),structuredClone(g)},async setEnforce(e){return g??=D(),g.enforce=e,structuredClone(g)},async add(e){g??=D();const s=e.phone.replace(/[\s\-().+]/g,"");if(!/^\d{8,15}$/.test(s)||!e.label.trim())throw new Error("validation");return g.allow=[...g.allow,{id:`demo${String(os++).padStart(8,"0")}`,label:e.label.trim(),role:e.role,last4:s.slice(-4)}],structuredClone(g)},async remove(e){return g??=D(),g.allow=g.allow.filter(s=>s.id!==e),structuredClone(g)},async selfWindow(e){return g??=D(),g.self_messages={...g.self_messages,active:e!==null,until:e===null?null:new Date(Date.now()+e*6e4).toISOString()},structuredClone(g)}};function T(){return Q()?ls:ds}const le={title:"מדיניות שליחה בוואטסאפ",allowTitle:"רשימת מותרים: מטפלים וספקים",exemptUses:"הרשימה לא חלה על: {uses} - הבסיס שם הוא כרטיס הדייר והסכמתו",enforce:"לשלוח רק לרשימה",enforceOff:"כבוי: כל נמען יקבל הודעה",blocksAll:"האכיפה פעילה והרשימה ריקה: שום הודעה לא תישלח",confirmBlockAllTitle:"לעצור את כל ההודעות?",confirmBlockAll:"האכיפה תופעל והרשימה תהיה ריקה: שום הודעת וואטסאפ לא תישלח עד שיתווסף נמען.",confirmRemoveTitle:"להסיר את {name}?",confirmRemove:"האכיפה פעילה: {name} לא יקבל יותר הודעות. כדי להחזיר צריך את המספר המלא.",confirmYes:"כן, להמשיך",phone:"מספר (עם קידומת מדינה)",label:"שם",role:"תפקיד",role_handler:"מטפל",role_provider:"ספק",role_other:"אחר",add:"הוספה",remove:"הסרה",empty:"הרשימה ריקה",page:"עמוד {n} מתוך {m}",prev:"הקודם",next:"הבא",selfTitle:"הודעות לעצמי לבדיקה",selfMinutes:"דקות",selfStart:"הפעלה",selfStop:"כיבוי",selfActive:"פעיל עד {time}",selfOff:"כבוי",saved:"נשמר",loadError:"טעינת המדיניות נכשלה",retry:"נסו שוב",err_phone:"מספר לא תקין",err_label:"יש להזין שם",err_minutes:"ערך בין {lo} ל-{hi}",err_listed:"המספר כבר ברשימה",readOnly:"צפייה בלבד"},Se=C("en","i18n/messaging-policy","en"),Te=C("ar","i18n/messaging-policy","ar"),Ce=C("ru","i18n/messaging-policy","ru"),cs={he:le,en:Se,ar:Te,ru:Ce},us=["ar","ru"];function ps(){return se(["en","ar","ru"])}function o(e,s,t=ps()){const a=cs[t][e]??le[e]??e;return ee(a,s)}X("i18n/messaging-policy",{he:le,en:Se,ar:Te,ru:Ce},us);const H=5;function hs(e){const s=e.trim().replace(/^\+/,"").replace(/[\s\-().]/g,"");return/^\d{8,15}$/.test(s)?s:null}function ms(e,s){if(!/^\d{1,3}$/.test(e.trim()))return null;const t=Number(e);return t>=s[0]&&t<=s[1]?t:null}function fs(e){return Math.max(1,Math.ceil(e/H))}function gs(e,s){const t=fs(e.length),a=Math.min(Math.max(0,s),t-1);return{items:e.slice(a*H,(a+1)*H),page:a,pages:t}}function ws(e,s){return e&&s===0}function me(e,s){return"enforce"in s?s.enforce&&!e.enforce&&e.allow.length===0?"all":null:e.enforce?e.allow.length<=1?"all":"one":null}var bs=Object.defineProperty,vs=Object.getOwnPropertyDescriptor,k=(e,s,t,a)=>{for(var i=a>1?void 0:a?vs(s,t):s,l=e.length-1,c;l>=0;l--)(c=e[l])&&(i=(a?c(s,t,i):c(i))||i);return a&&i&&bs(s,t,i),i};let y=class extends ae{constructor(){super(...arguments),this.view=null,this.state="loading",this.error="",this.ok="",this.busy=!1,this.page=0,this.phone="",this.label="",this.newRole="handler",this.minutes="30",this.okTimer=0,this.poll=new Le(this)}connectedCallback(){super.connectedCallback(),this.load(),this.poll.every("window",3e4,()=>this.refreshWindow(),{when:()=>!!this.view?.self_messages.active})}disconnectedCallback(){window.clearTimeout(this.okTimer),super.disconnectedCallback()}async load(){try{this.view=await T().view(),this.state="ready"}catch(e){this.error=E(e),this.state="error"}}async refreshWindow(){try{this.view=await T().view()}catch{}}get editable(){return!!this.view?.can_manage}async run(e,s){if(!(this.busy||!this.editable)){this.busy=!0,this.error="";try{this.view=await e(),s?.(),this.ok=o("saved"),window.clearTimeout(this.okTimer),this.okTimer=window.setTimeout(()=>this.ok="",2500)}catch(t){this.error=t instanceof A&&t.status===422&&JSON.stringify(t.body.details??{}).includes("already_listed")?o("err_listed"):E(t)}finally{this.busy=!1}}}async setEnforce(e){const s=this.view;!s||this.busy||!this.editable||me(s,{enforce:e})&&!await this.ask(o("confirmBlockAllTitle"),o("confirmBlockAll"))||this.run(()=>T().setEnforce(e))}async removeEntry(e,s){const t=this.view;if(!t||this.busy||!this.editable)return;const a=me(t,{remove:!0});a&&!await this.ask(o("confirmRemoveTitle",{name:s}),a==="all"?`${o("confirmRemove",{name:s})}
${o("blocksAll")}`:o("confirmRemove",{name:s}))||this.run(()=>T().remove(e))}ask(e,s){return Ue({heading:e,body:s,confirmLabel:o("confirmYes"),danger:!0})}add(){if(hs(this.phone)===null){this.error=o("err_phone");return}if(!this.label.trim()){this.error=o("err_label");return}const e={phone:this.phone.trim(),label:this.label.trim(),role:this.newRole};this.run(()=>T().add(e),()=>{this.phone="",this.label="",this.page=Number.MAX_SAFE_INTEGER})}startWindow(){const e=this.view?.self_messages.minutes_range??[1,240],s=ms(this.minutes,e);if(s===null){this.error=o("err_minutes",{lo:e[0],hi:e[1]});return}this.run(()=>T().selfWindow(s))}render(){if(this.state==="loading")return d;if(this.state==="error"||!this.view)return r`<sw-card data-card="policy" data-state="error"><div class="msg err" role="alert">${o("loadError")}: ${this.error}
        <sw-button size="sm" variant="ghost" @click=${()=>void this.load()}>${o("retry")}</sw-button></div></sw-card>`;const e=this.view,s=gs(e.allow,this.page),t=!this.editable||this.busy;return r`<sw-card data-card="policy" data-state="ready">
      <div class="head"><strong>${o("title")}</strong>
        ${this.editable?d:r`<span class="tag" data-read-only>${o("readOnly")}</span>`}</div>
      ${this.error?r`<div class="msg err" role="alert" data-error>${this.error}</div>`:d}
      ${this.ok?r`<div class="msg ok" role="status" data-ok>${this.ok}</div>`:d}
      <div class="row"><span class="lbl">${o("allowTitle")}</span></div>
      ${e.exempt_uses?.length?r`<p class="muted" data-exempt>${o("exemptUses",{uses:e.exempt_uses.map(a=>a.label).join(", ")})}</p>`:d}
      <div class="row"><span class="lbl">${o("enforce")}</span>
        <sw-toggle controlled label=${o("enforce")} labelHidden data-policy-enforce .checked=${e.enforce} ?disabled=${t}
          @change=${a=>void this.setEnforce(a.detail.checked)}></sw-toggle>
        ${e.enforce?d:r`<span class="tag" data-enforce-off>${o("enforceOff")}</span>`}</div>
      ${ws(e.enforce,e.allow.length)?r`<div class="msg err" role="status" data-blocks-all>${o("blocksAll")}</div>`:d}
      <div data-policy-list>
        ${e.allow.length?K(s.items,a=>a.id,a=>r`<div class="entry" data-entry=${a.id}>
          <span class="name">${R(a.label)}</span>
          <span class="tag" data-role=${a.role}>${o(`role_${a.role}`)}</span>
          <span class="tag ltr">${a.last4?`…${a.last4}`:"–"}</span>
          ${this.editable?r`<sw-button size="sm" variant="ghost" data-remove ?disabled=${this.busy}
            @click=${()=>void this.removeEntry(a.id,a.label)}>${o("remove")}</sw-button>`:d}</div>`):r`<p class="muted" data-empty>${o("empty")}</p>`}
        ${s.pages>1?r`<div class="pager" data-pager>
          <sw-button size="sm" variant="ghost" data-prev ?disabled=${s.page===0} @click=${()=>this.page=s.page-1}>${o("prev")}</sw-button>
          <span>${o("page",{n:s.page+1,m:s.pages})}</span>
          <sw-button size="sm" variant="ghost" data-next ?disabled=${s.page>=s.pages-1} @click=${()=>this.page=s.page+1}>${o("next")}</sw-button></div>`:d}
      </div>
      ${this.editable?r`<div class="grid" data-policy-add>
        <label>${o("phone")}<input class="in ltr" inputmode="tel" data-add="phone" .value=${this.phone} ?disabled=${this.busy}
          @input=${a=>this.phone=a.target.value}></label>
        <label>${o("label")}<input class="in" maxlength="80" data-add="label" .value=${this.label} ?disabled=${this.busy}
          @input=${a=>this.label=a.target.value}></label>
        <label>${o("role")}<select class="in" data-add="role" ?disabled=${this.busy} @change=${a=>this.newRole=a.target.value}>
          ${rs.map(a=>r`<option value=${a} ?selected=${a===this.newRole}>${o(`role_${a}`)}</option>`)}</select></label>
        <sw-button size="sm" variant="primary" data-add-button ?disabled=${this.busy} @click=${()=>this.add()}>${o("add")}</sw-button></div>`:d}
      <div class="sect" data-policy-self>
        <div class="head"><strong>${o("selfTitle")}</strong>
          ${e.self_messages.active?r`<span class="tag warn" data-self-on>${o("selfActive",{time:e.self_messages.until?ke(new Date(e.self_messages.until)):""})}</span>`:r`<span class="tag" data-self-off>${o("selfOff")}</span>`}</div>
        ${this.editable?r`<div class="grid">
          <label>${o("selfMinutes")}<input class="in" inputmode="numeric" data-self-minutes .value=${this.minutes} ?disabled=${this.busy}
            @input=${a=>this.minutes=a.target.value}></label>
          <sw-button size="sm" variant="primary" data-self-start ?disabled=${this.busy} @click=${()=>this.startWindow()}>${o("selfStart")}</sw-button>
          <sw-button size="sm" variant="ghost" data-self-stop ?disabled=${this.busy||!e.self_messages.active}
            @click=${()=>void this.run(()=>T().selfWindow(null))}>${o("selfStop")}</sw-button></div>`:d}
      </div>
    </sw-card>`}};y.styles=[ie,te`
    ${$e}
    .head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-block-end: var(--sw-s-2); }
    .head strong { min-inline-size: 0; overflow-wrap: anywhere; }
    .tag { display: inline-flex; align-items: center; padding: 3px 10px; border-radius: 999px; font-size: var(--sw-fs-xs); background: var(--sw-surface-3); color: var(--sw-text-2); white-space: nowrap; }
    .tag.warn { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .tag.ok { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: var(--sw-s-2); align-items: end; inline-size: 100%; }
    .grid label { display: flex; flex-direction: column; gap: 4px; font-size: var(--sw-fs-xs); color: var(--sw-text-2); min-inline-size: 0; }
    .grid .in { inline-size: 100%; min-inline-size: 0; box-sizing: border-box; }
    .entry { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; padding-block: 6px; border-block-start: 1px solid var(--sw-border); }
    .entry .name { flex: 1; min-inline-size: 0; overflow-wrap: anywhere; }
    ${ye}
    .pager { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-block-start: 6px; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .sect { border-block-start: 1px solid var(--sw-border); margin-block-start: var(--sw-s-2); padding-block-start: var(--sw-s-2); }
  `];k([h()],y.prototype,"view",2);k([h()],y.prototype,"state",2);k([h()],y.prototype,"error",2);k([h()],y.prototype,"ok",2);k([h()],y.prototype,"busy",2);k([h()],y.prototype,"page",2);k([h()],y.prototype,"phone",2);k([h()],y.prototype,"label",2);k([h()],y.prototype,"newRole",2);k([h()],y.prototype,"minutes",2);y=k([ne("messaging-policy-card")],y);const P="messaging/whatsapp",_s={view:()=>U(P),save:e=>N(P,e),refresh:()=>B(`${P}/refresh`),test:(e,s)=>B(`${P}/test`,{account_key:e,target:s})},M={min_gap_s:5,jitter_s:1,per_hour:100,per_day:600,per_recipient_hour:4,per_recipient_danger_hour:20,hold_when_down_min:15},$s={min_gap_s:[5,600],jitter_s:[0,300],per_hour:[1,2e3],per_day:[1,1e4],per_recipient_hour:[1,30],per_recipient_danger_hour:[4,60],hold_when_down_min:[1,240]};function F(){return{revision:3,can_manage:!0,ws_connected:!0,accounts:[{key:"entry:01JDEMOOFFICE",kind:"discovered",label:"משרד הניהול",label_set:!0,last4:"0099",state:"connected",state_source:"entity",in_mirror:!0,stored:!0,shared_outside:!1,removed:!1,pacing:{...M},uses:["tickets.codes","tickets.messages"],sends_24h:12,last_send_at:"2026-10-13T09:58:00Z",has_status_entity:!0},{key:"entry:01JDEMOINTERC",kind:"discovered",label:"אינטרקום",label_set:!0,last4:"0098",state:"connected",state_source:"entity",in_mirror:!0,stored:!0,shared_outside:!0,removed:!1,pacing:{...M},uses:["tickets.messages@dept:dept-cleaning"],sends_24h:41,last_send_at:"2026-10-13T10:31:00Z",has_status_entity:!0},{key:"manual:demo01",kind:"manual",label:"מספר ישן",label_set:!0,last4:"0097",state:"disconnected",state_source:"status_entity",in_mirror:!1,stored:!0,shared_outside:!1,removed:!1,pacing:{...M},uses:[],sends_24h:0,last_send_at:null,has_status_entity:!0,account:"15555550097",status_entity_id:"binary_sensor.old_phone_online",connected_states:["on"]}],uses:[{key:"tickets.messages",module:"tickets",label:j("הודעות בקשות שירות"),inherits:null,inherits_label:null,per_department:!0,required:!0,value:"entry:01JDEMOOFFICE",resolved:"entry:01JDEMOOFFICE",queued:2,departments:[{id:"dept-maintenance",name:"אחזקה",value:null,resolved:"entry:01JDEMOOFFICE"},{id:"dept-cleaning",name:"ניקיון",value:"entry:01JDEMOINTERC",resolved:"entry:01JDEMOINTERC"}]},{key:"tickets.codes",module:"tickets",label:j("קודי אימות לבקשות שירות"),inherits:"tickets.messages",inherits_label:j("הודעות בקשות שירות"),per_department:!1,required:!1,value:null,resolved:"entry:01JDEMOOFFICE",queued:0}],mapping:{"tickets.messages":"entry:01JDEMOOFFICE","tickets.codes":null,"tickets.messages@dept:dept-cleaning":"entry:01JDEMOINTERC"},warnings:[{code:"shared_outside",use:"tickets.messages",department_id:"dept-cleaning",account_key:"entry:01JDEMOINTERC",severity:"amber"}],channels:[{key:"whatsapp",state:"active"},{key:"email",state:"active"},{key:"inapp",state:"active"},{key:"sms",state:"soon"}],modules:{tickets:"ניהול השירות"},pacing_ranges:$s,pacing_default:{...M},test_send:{enabled:!0}}}let $=null;const ys={async view(){return $??=F(),structuredClone($)},async save(e){if($??=F(),e.revision!==$.revision)throw new A(409,{code:"settings_stale",user_message:j("ההגדרות השתנו בינתיים. טענו מחדש."),retryable:!1,correlation_id:"demo",details:{}});const s=new Map($.accounts.map(t=>[t.key,t]));$.accounts=e.accounts.map(t=>{const a=s.get(t.key);return{...a??{state:"unknown",state_source:"sends",in_mirror:!1,uses:[],sends_24h:0,last_send_at:null,has_status_entity:!!t.status_entity_id,last4:null,removed:!1},key:t.key,kind:t.kind,label:t.label||a?.label||"וואטסאפ (ידני)",label_set:!!t.label,stored:!0,shared_outside:t.shared_outside,pacing:{...M,...t.pacing??{}},...t.kind==="manual"?{account:t.account??null,status_entity_id:t.status_entity_id??null,last4:(t.account??"").replace(/\D/g,"").slice(-4)||null}:{}}}),$.mapping={...e.uses};for(const t of $.uses){t.value=e.uses[t.key]??null,t.resolved=t.value??(t.inherits?e.uses[t.inherits]??null:null);for(const a of t.departments??[])a.value=e.uses[`${t.key}@dept:${a.id}`]??null,a.resolved=a.value??t.resolved}for(const t of $.accounts)t.uses=Object.entries(e.uses).filter(([,a])=>a===t.key).map(([a])=>a);return $.revision+=1,structuredClone($)},async refresh(){return $??=F(),structuredClone($)},async test(){return{id:"demo-test",state:"queued"}}};function L(){return Q()?_s:ys}const ze={tab:"ערוץ ההודעות",title:"ערוץ ההודעות",sub:"מאיזה חשבון וואטסאפ נשלחות ההודעות של כל שימוש",keywords:"וואטסאפ חשבון חשבונות מספר שולח ערוץ הודעות קוד אימות שימושים SMS",loading:"טוען…",forbidden:"אין הרשאה לצפות בחשבונות",retry:"נסו שוב",accounts:"חשבונות וואטסאפ",source:"מרכיב הוואטסאפ של תשתית המערכת",refresh:"רענון",refreshed:"נקרא מחדש",noAccounts:"לא נמצאו חשבונות. אפשר להוסיף חשבון ידני.",wsDown:"אין חיבור לתשתית המערכת - המצבים אינם עדכניים",manualTag:"ידני",notInMirror:"לא נמצא בתשתית",usedBy:"בשימוש: {uses}",unused:"לא בשימוש",sends:"{n} מתוך {cap} ב-24 שעות",lastSend:"שליחה אחרונה {time}",neverSent:"לא נשלחו הודעות",st_connected:"מחובר",st_disconnected:"מנותק",st_unknown:"לא ידוע",st_missing:"לא נמצא",usesTitle:"שימושים",noUses:"אין שימושים פעילים",none:"ללא",same:"כמו {use}",deptDefault:"ברירת המחדל",deptOwn:"חשבון משלה",installDefault:"ברירת המחדל להתקנה",inheritDefault:"ברירת המחדל: אותו חשבון",deptOf:"{dept}",deptsToggle:"מחלקות ({n})",queued:"{n} ממתינות",waitingAlerts:"התראות סכנה שממתינות למספר {number}: {n}. הראשונה מ־{time}",w_shared_module:"המספר משותף גם ל{module} - קצב שליחה משותף",w_shared_outside:"המספר משמש גם מחוץ למערכת",w_required_unmapped:"לא נבחר חשבון - הודעות לא יישלחו בוואטסאפ",w_maybe_same_number:"ייתכן שזה אותו מספר",w_down_disconnected:"החשבון מנותק",w_down_missing:"החשבון לא נמצא",w_down_unknown:"מצב החשבון לא ידוע",sharedChip:"משותף",manualRow:"הזנה ידנית",manualSub:"כשהחשבון לא נמצא בתשתית",manualAdd:"חשבון ידני",manualTitle:"חשבון ידני",manualValue:"מזהה החשבון",manualValueSub:"מזהה הרשומה או ספרות המספר, כפי שהם בתשתית",manualStatus:"ישות מצב (לא חובה)",labelField:"שם",add:"הוספה",cancel:"ביטול",selected:"החשבון הנבחר",selectHint:"בחרו חשבון מהרשימה",sharedOutside:"משמש גם מחוץ למערכת",sharedOutsideSub:"למשל אינטרקום או טלפון של אדם",pacing:"קצב שליחה",pacingSub:"משותף לכל השימושים של החשבון",pacingSummary:"{hour} בשעה · {day} ביממה · מרווח {gap} שניות",p_min_gap_s:"מרווח מזערי (שניות)",p_jitter_s:"תוספת אקראית (שניות)",p_per_hour:"בשעה",p_per_day:"ביממה",p_per_recipient_hour:"לנמען בשעה",p_per_recipient_danger_hour:"התראות סכנה לנמען בשעה",p_hold_when_down_min:"המתנה כשמנותק (דקות)",remove:"הסרה",removeInUse:"החשבון בשימוש - בחרו חשבון אחר לשימושים לפני ההסרה",testTitle:"שליחת בדיקה",testTarget:"מספר לבדיקה",testSend:"שליחה",testOff:"שליחת בדיקה אינה זמינה עד שערוץ ההודעות פועל",testConfirmLine:"תישלח הודעת בדיקה אחת אמיתית בוואטסאפ מהחשבון הזה אל {target}. עד 5 בדיקות בשעה לכל חשבון.",testQueued:"הבדיקה נשלחה לתור",channels:"ערוצים",ch_whatsapp:"וואטסאפ",ch_whatsapp_sub:"הערוץ הראשי לספקים ולאנשי קשר",ch_email:'דוא"ל',ch_email_sub:"גיבוי כשהערוץ מנותק",ch_inapp:"באפליקציה",ch_inapp_sub:"משתמשי המערכת",ch_sms:"SMS",ch_sms_sub:"בקרוב",cs_active:"פעיל",cs_down:"מנותק",cs_not_configured:"לא מוגדר",cs_idle:"לא בשימוש",cs_soon:"בקרוב",save:"שמירה",discard:"ביטול שינויים",dirty:"לא נשמר",saved:"נשמר",readOnly:"צפייה בלבד",confirmTitle:"הודעות ממתינות",confirmLine:"{n} הודעות ממתינות יישלחו מהחשבון החדש",confirmSave:"שמירה",err_manual_equals_discovered:"המזהה הזה הוא של חשבון שכבר נמצא - בחרו אותו מהרשימה",err_manual_value_invalid:"מזהה לא תקין",err_pacing_out_of_range:"ערך מחוץ לטווח",err_pacing_day_below_hour:"המכסה ביממה קטנה מהמכסה בשעה"},Ae=C("en","i18n/messaging-accounts","en");function ks(){return se(["en"])}function n(e,s){const t=(ks()==="en"?Ae[e]:void 0)??ze[e]??e;return ee(t,s)}X("i18n/messaging-accounts",{he:ze,en:Ae});const Y="@dept:",De=["min_gap_s","jitter_s","per_hour","per_day","per_recipient_hour","per_recipient_danger_hour","hold_when_down_min"],xs=/^[A-Za-z0-9_\-.:@+]{1,64}$/,J=40;function Me(e){return{accounts:e.accounts.filter(s=>!s.removed).map(s=>({key:s.key,kind:s.kind,label:s.label_set?s.label:"",shared_outside:s.shared_outside,pacing:{...s.pacing},...s.kind==="manual"?{account:s.account??"",status_entity_id:s.status_entity_id??null}:{}})),uses:{...e.mapping}}}const fe=e=>JSON.stringify(Object.entries(e).filter(([,s])=>s).sort(([s],[t])=>s.localeCompare(t)));function ge(e,s){return JSON.stringify(Me(e).accounts)!==JSON.stringify(s.accounts)||fe(e.mapping)!==fe(s.uses)}function Os(e,s,t=!1){const a=s.accounts.map(l=>{const c={key:l.key,kind:l.kind,label:l.label.trim(),shared_outside:l.shared_outside,pacing:{...l.pacing}};return l.kind==="manual"&&(c.account=(l.account??"").trim(),c.status_entity_id=l.status_entity_id?.trim()||null),c}),i={};for(const[l,c]of Object.entries(s.uses))i[l]=c||null;return{revision:e.revision,accounts:a,uses:i,...t?{confirm_queued:!0}:{}}}function Es(e,s=Math.random){const t="abcdefghijklmnopqrstuvwxyz0123456789";for(;;){let a="";for(let l=0;l<8;l++)a+=t[Math.floor(s()*t.length)%t.length];const i=`manual:${a}`;if(!e.accounts.some(l=>l.key===i))return i}}function Ss(e,s){const t=e.trim();return xs.test(t)?s.accounts.some(a=>a.kind==="discovered"&&a.key===`entry:${t}`)?"manual_equals_discovered":null:"manual_value_invalid"}function Ts(e,s){for(const t of De){const[a,i]=e.pacing_ranges[t];if(!Number.isInteger(s[t])||s[t]<a||s[t]>i)return{field:t,code:"pacing_out_of_range"}}return s.per_day<s.per_hour?{field:"per_day",code:"pacing_day_below_hour"}:null}function V(e,s){return Object.entries(e.uses).filter(([,t])=>t===s).map(([t])=>t)}function W(e,s){return s?e.accounts.find(t=>t.key===s):void 0}function Z(e,s,t){const a=s.accounts.find(l=>l.key===t);if(a?.label.trim())return a.label.trim();const i=W(e,t);return i&&!i.label_set||i?.kind==="discovered"?i.label:n("manualTag")}function Re(e){return n(`st_${e}`)}function we(e,s,t,a=!1){const i=a?{value:"",label:n("deptDefault")}:t.inherits?{value:"",label:n("same",{use:t.inherits_label??t.inherits})}:{value:"",label:n("none")},l=new Set(s.accounts.map(u=>u.key)),c=[...s.accounts.map(u=>u.key),...e.accounts.filter(u=>!l.has(u.key)&&!u.removed).map(u=>u.key)],f=u=>u.startsWith("entry:")?0:1,O=c.sort((u,w)=>f(u)-f(w)).map(u=>{const w=W(e,u),m=[Z(e,s,u)];return w?.last4&&!m[0].includes(w.last4)&&m.push(`····${w.last4}`),w&&w.state!=="connected"&&m.push(Re(w.state)),{value:u,label:m.join(" · ")}});return[i,...O]}function be(e,s,t){return e.warnings.filter(a=>a.use===s&&(a.department_id??null)===t)}function ve(e,s){const t=new Set;return e.warnings.filter(a=>{if(a.account_key!==s||!(a.code==="shared_module"||a.code==="shared_outside"||a.code==="maybe_same_number"))return!1;const i=`${a.code}:${a.module??""}`;return t.has(i)?!1:(t.add(i),!0)})}function _e(e,s){return e.code==="account_down"?n(e.state==="missing"?"w_down_missing":e.state==="unknown"?"w_down_unknown":"w_down_disconnected"):e.code==="shared_module"?n("w_shared_module",{module:s[e.module??""]??e.module??""}):n(`w_${e.code}`)}function Cs(e,s){return s.map(t=>{const[a,i]=t.split(Y),l=e.uses.find(f=>f.key===a);if(!l)return"";const c=i?l.departments?.find(f=>f.id===i)?.name:"";return c?`${l.label} · ${c}`:l.label}).filter(Boolean).join(", ")}function zs(e){return e==="connected"?"ok":e==="unknown"?"mute":"bad"}var As=Object.defineProperty,Ds=Object.getOwnPropertyDescriptor,_=(e,s,t,a)=>{for(var i=a>1?void 0:a?Ds(s,t):s,l=e.length-1,c;l>=0;l--)(c=e[l])&&(i=(a?c(s,t,i):c(i))||i);return a&&i&&As(s,t,i),i};let b=class extends ae{constructor(){super(...arguments),this.bubbleSkin=new je(this),this.view=null,this.draft=null,this.selected="",this.busy=!1,this.error="",this.ok="",this.loadState="loading",this.manualOpen=!1,this.manual={label:"",value:"",entity:""},this.confirm=null,this.openDepts={},this.pacingOpen=!1,this.testTarget="",this.testConfirm=!1,this.fieldErrors={},this.okTimer=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.okTimer)}say(e){this.ok=e,this.error="",window.clearTimeout(this.okTimer),this.okTimer=window.setTimeout(()=>this.ok="",3e3)}take(e){this.view=e,this.draft=Me(e),this.fieldErrors={},(!this.selected||!e.accounts.some(s=>s.key===this.selected))&&(this.selected=e.accounts[0]?.key??""),this.loadState="ready"}async load(){try{this.take(await L().view())}catch(e){this.loadState=e instanceof A&&e.status===403?"forbidden":"error",this.error=this.loadState==="error"?E(e):""}}get editable(){return!!this.view?.can_manage}setAccount(e,s){this.draft&&(this.draft={...this.draft,accounts:this.draft.accounts.map(t=>t.key===e?{...t,...s}:t)})}setUse(e,s){this.draft&&(this.draft={...this.draft,uses:{...this.draft.uses,[e]:s||null}})}ensureDraftAccount(e){if(!this.draft||!this.view||this.draft.accounts.some(t=>t.key===e))return;const s=W(this.view,e);s&&(this.draft={...this.draft,accounts:[...this.draft.accounts,{key:e,kind:s.kind,label:"",shared_outside:!1,pacing:{...s.pacing}}]})}async save(e=!1){if(!(!this.view||!this.draft||this.busy)){for(const s of this.draft.accounts){const t=Ts(this.view,s.pacing);if(t){this.selected=s.key,this.pacingOpen=!0,this.fieldErrors={[`pacing.${t.field}`]:n(`err_${t.code}`)};return}}this.busy=!0;try{this.take(await L().save(Os(this.view,this.draft,e))),this.confirm=null,this.say(n("saved"))}catch(s){if(s instanceof A&&s.code==="queued_messages")this.confirm=s.body.details?.moves??[];else if(s instanceof A&&s.code==="validation"){const t=Ne(s);this.fieldErrors=Object.fromEntries(t.map(a=>[a.field,n(`err_${a.code}`)])),this.error=E(s)}else this.error=E(s),s instanceof A&&s.status===409&&this.load()}finally{this.busy=!1}}}async refresh(){if(!this.busy){this.busy=!0;try{const e=this.view&&this.draft&&ge(this.view,this.draft),s=await L().refresh();e?this.view=s:this.take(s),this.say(n("refreshed"))}catch(e){this.error=E(e)}finally{this.busy=!1}}}addManual(){if(!this.view||!this.draft)return;const e=Ss(this.manual.value,this.view);if(e){this.fieldErrors={manual:n(`err_${e}`)};return}const s=Es(this.draft),t=this.manual.entity.trim();this.draft={...this.draft,accounts:[...this.draft.accounts,{key:s,kind:"manual",label:this.manual.label.trim().slice(0,J),shared_outside:!1,pacing:{...this.view.pacing_default},account:this.manual.value.trim(),status_entity_id:t||null}]},this.selected=s,this.manualOpen=!1,this.manual={label:"",value:"",entity:""},this.fieldErrors={}}select(e){this.selected=e,this.pacingOpen=!1,typeof window<"u"&&window.innerWidth<1024&&this.updateComplete.then(()=>this.renderRoot.querySelector('[data-card="selected"]')?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}))}removeAccount(e){!this.draft||V(this.draft,e).length||(this.draft={...this.draft,accounts:this.draft.accounts.filter(s=>s.key!==e)},this.selected=this.draft.accounts[0]?.key??"")}async test(){if(!(!this.selected||this.busy)){this.busy=!0;try{await L().test(this.selected,this.testTarget),this.testTarget="",this.say(n("testQueued"))}catch(e){this.error=E(e)}finally{this.busy=!1}}}chip(e){return r`<span class=${`tag ${zs(e)}`} data-state=${e}>${Re(e)}</span>`}warnChips(e){if(!this.view||!e.length)return d;const s=this.view.modules;return r`<div class="warnline">${e.map(t=>r`<span class=${`tag ${t.severity==="red"?"bad":t.severity==="amber"?"warn":"mute"}`} data-warning=${t.code}><sw-icon name="warning" size="14"></sw-icon>${_e(t,s)}</span>`)}</div>`}accountRow(e){const s=this.view,t=this.draft,a=W(s,e),i=a?.state??"unknown",l=V(t,e),c=t.accounts.find(u=>u.key===e)?.pacing.per_day??a?.pacing.per_day??0,f=ve(s,e).some(u=>u.code!=="maybe_same_number")||t.accounts.find(u=>u.key===e)?.shared_outside,O=[l.length?n("usedBy",{uses:Cs(s,l)}):n("unused"),n("sends",{n:a?.sends_24h??0,cap:c})].join(" · ");return r`<button type="button" class="acc" aria-pressed=${String(this.selected===e)} data-account=${e} @click=${()=>this.select(e)}>
      <sw-icon name="signal" size="18"></sw-icon>
      <span class="nm"><b>${R(Z(s,t,e))}${a?.last4?r` <span class="ltr muted">····${a.last4}</span>`:d}${a?.kind==="manual"||!a?r` <span class="tag mute">${n("manualTag")}</span>`:d}</b>
        <small>${O}</small></span>
      <span class="chips">${f?r`<span class="tag warn" data-shared><sw-icon name="warning" size="14"></sw-icon>${n("sharedChip")}</span>`:d}${this.chip(i)}</span>
    </button>`}useRow(e){const s=this.view,t=this.draft,a=t.uses[e.key]??"",i=e.inherits?n("inheritDefault"):n("installDefault"),l=e.departments??[],c=this.openDepts[e.key]??l.some(f=>!!t.uses[`${e.key}${Y}${f.id}`]);return r`<div class="usegroup" data-use=${e.key}>
      <div class="row"><span class="lbl">${e.label}<span class="muted">${i}${e.queued?` · ${n("queued",{n:e.queued})}`:""}</span>${this.warnChips(be(s,e.key,null))}</span>
        <span class="ctl"><sw-field><select class="in" data-use-pick=${e.key} aria-label=${e.label} ?disabled=${!this.editable||this.busy} @change=${f=>this.setUse(e.key,f.target.value)}>
          ${we(s,t,e).map(f=>r`<option value=${f.value} ?selected=${f.value===a}>${f.label}</option>`)}
        </select></sw-field></span></div>
      ${e.per_department&&l.length?r`
        <button type="button" class="linkbtn depts" aria-expanded=${String(c)} data-depts-toggle=${e.key} @click=${()=>this.openDepts={...this.openDepts,[e.key]:!c}}><sw-icon name="chevronDown" size="14"></sw-icon>${n("deptsToggle",{n:l.length})}</button>
        ${c?l.map(f=>{const O=`${e.key}${Y}${f.id}`,u=t.uses[O]??"";return r`<div class="row dept" data-dept-row=${f.id}><span class="lbl">${R(f.name)}<span class="muted">${n(u?"deptOwn":"deptDefault")}</span>${this.warnChips(be(s,e.key,f.id))}</span>
            <span class="ctl"><sw-field><select class="in" data-dept-pick=${O} aria-label=${f.name} ?disabled=${!this.editable||this.busy} @change=${w=>this.setUse(O,w.target.value)}>
              ${we(s,t,e,!0).map(w=>r`<option value=${w.value} ?selected=${w.value===u}>${w.label}</option>`)}
            </select></sw-field></span></div>`}):d}`:d}
    </div>`}accountsCard(){const e=this.view,s=this.draft,t=[...s.accounts.map(i=>i.key),...e.accounts.filter(i=>!i.removed&&!s.accounts.some(l=>l.key===i.key)).map(i=>i.key)],a=e.warnings.filter(i=>i.code==="required_unmapped");return r`<sw-card data-card="accounts">
      <div class="head"><h3 class="sr">${n("accounts")}</h3><strong>${n("accounts")}</strong><span class="tag">${n("source")}</span><span class="grow"></span>
        ${this.editable?r`<sw-button size="sm" icon="refresh" data-refresh ?disabled=${this.busy} @click=${()=>void this.refresh()}>${n("refresh")}</sw-button>`:d}</div>
      ${e.ws_connected?d:r`<div class="msg warn" data-ws-down><sw-icon name="offline" size="16"></sw-icon>${n("wsDown")}</div>`}
      ${a.length?r`<div class="msg err" data-required-unmapped><sw-icon name="warning" size="16"></sw-icon>${_e(a[0],e.modules)}</div>`:d}
      ${(e.waiting_alerts??[]).map(i=>r`<div class="msg warn" data-waiting-alerts><sw-icon name="warning" size="16"></sw-icon>${n("waitingAlerts",{n:i.alerts,number:i.number,time:oe(i.since)})}</div>`)}
      <div data-accounts>${t.length?K(t,i=>i,i=>this.accountRow(i)):r`<p class="muted" data-no-accounts>${n("noAccounts")}</p>`}</div>
      ${e.uses.length?K(e.uses,i=>i.key,i=>this.useRow(i)):r`<div class="usegroup"><span class="muted" data-no-uses>${n("noUses")}</span></div>`}
      <div class="usegroup"><div class="row"><span class="lbl">${n("manualRow")}<span class="muted">${n("manualSub")}</span></span>
        <sw-button size="sm" icon="plus" data-manual-add ?disabled=${!this.editable||this.busy} @click=${()=>{this.manualOpen=!0,this.fieldErrors={}}}>${n("manualAdd")}</sw-button></div></div>
    </sw-card>`}channelsCard(){const e=this.view,s=t=>t==="active"?"ok":t==="down"?"bad":"mute";return r`<sw-card heading=${n("channels")} data-card="channels">
      ${e.channels.map(t=>r`<div class=${`row ${t.state==="soon"?"disabled":""}`} data-channel=${t.key} aria-disabled=${t.state==="soon"?"true":"false"}>
        <span class="lbl">${n(`ch_${t.key}`)}<span class="muted">${n(`ch_${t.key}_sub`)}</span></span>
        <span class=${`tag ${s(t.state)}`} data-channel-state=${t.state}>${n(`cs_${t.state}`)}</span></div>`)}
    </sw-card>`}selectedCard(){const e=this.view,s=this.draft,t=this.selected,a=W(e,t),i=s.accounts.find(m=>m.key===t);if(!t||!a&&!i)return r`<sw-card heading=${n("selected")} data-card="selected"><p class="muted">${n("selectHint")}</p></sw-card>`;const l=i?.kind??a?.kind??"discovered",c=i?.pacing??a?.pacing??e.pacing_default,f=V(s,t).length>0,O=this.editable&&(l==="manual"||(a?!a.in_mirror:!0)),u=this.editable&&!this.busy,w=this.fieldErrors;return r`<sw-card heading=${n("selected")} data-card="selected" data-selected=${t}>
      <div class="row"><span class="lbl">${R(Z(e,s,t))}<span class="muted">${a?.last_send_at?n("lastSend",{time:oe(a.last_send_at)}):n("neverSent")}</span></span>${this.chip(a?.state??"unknown")}</div>
      ${this.warnChips(ve(e,t))}
      <div class="row stack"><label class="lbl" for="lbl">${n("labelField")}</label>
        <input id="lbl" class="in" maxlength=${J} data-label .value=${i?.label??""} placeholder=${a?.label??""} ?disabled=${!u}
          @input=${m=>{this.ensureDraftAccount(t),this.setAccount(t,{label:m.target.value})}} /></div>
      ${l==="manual"?r`
        <div class="row stack"><label class="lbl" for="mv">${n("manualValue")}<span class="muted">${n("manualValueSub")}</span></label>
          <input id="mv" class="in ltr" dir="ltr" maxlength="64" data-manual-value .value=${e.can_manage?i?.account??"":a?.last4?`····${a.last4}`:""} ?disabled=${!u}
            aria-invalid=${String(!!w["accounts.account"])} @input=${m=>this.setAccount(t,{account:m.target.value})} /></div>
        <div class="row stack"><label class="lbl" for="se">${n("manualStatus")}</label>
          <input id="se" class="in ltr" dir="ltr" maxlength="120" data-manual-status .value=${i?.status_entity_id??""} ?disabled=${!u}
            @input=${m=>this.setAccount(t,{status_entity_id:m.target.value||null})} /></div>`:d}
      <div class="row"><span class="lbl">${n("sharedOutside")}<span class="muted">${n("sharedOutsideSub")}</span></span>
        <sw-toggle label=${n("sharedOutside")} labelHidden data-shared-outside .checked=${i?.shared_outside??a?.shared_outside??!1} ?disabled=${!u}
          @change=${m=>{this.ensureDraftAccount(t),this.setAccount(t,{shared_outside:m.detail.checked})}}></sw-toggle></div>
      <div class="row stack"><span class="lbl">${n("pacing")}<span class="muted">${n("pacingSub")}</span></span>
        <button type="button" class="linkbtn" aria-expanded=${String(this.pacingOpen)} data-pacing-toggle @click=${()=>this.pacingOpen=!this.pacingOpen}>${n("pacingSummary",{hour:c.per_hour,day:c.per_day,gap:c.min_gap_s})}</button>
        ${this.pacingOpen?r`<div class="pace" data-pacing>${De.map(m=>r`<label>${n(`p_${m}`)}
          <input class="in num" type="number" inputmode="numeric" min=${e.pacing_ranges[m][0]} max=${e.pacing_ranges[m][1]} data-pace=${m} .value=${String(c[m])} ?disabled=${!u}
            aria-invalid=${String(!!w[`pacing.${m}`])} @input=${We=>{this.ensureDraftAccount(t),this.setAccount(t,{pacing:{...c,[m]:Number(We.target.value)}})}} />
          ${w[`pacing.${m}`]?r`<span class="field-error">${w[`pacing.${m}`]}</span>`:d}</label>`)}</div>`:d}</div>
      <div class="row stack"><span class="lbl">${n("testTitle")}${e.test_send.enabled?d:r`<span class="muted" data-test-off>${n("testOff")}</span>`}</span>
        <div class="actions"><input class="in ltr" dir="ltr" inputmode="tel" maxlength="20" data-test-target aria-label=${n("testTarget")} placeholder=${n("testTarget")} .value=${this.testTarget}
          ?disabled=${!e.test_send.enabled||!u} @input=${m=>this.testTarget=m.target.value} />
          <sw-button size="sm" data-test-send ?disabled=${!e.test_send.enabled||!u||!this.testTarget.trim()} @click=${()=>this.testConfirm=!0}>${n("testSend")}</sw-button></div></div>
      ${O?r`<div class="row"><span class="lbl">${f?r`<span class="muted">${n("removeInUse")}</span>`:d}</span>
        <sw-button size="sm" variant="danger" data-remove ?disabled=${f||this.busy} @click=${()=>this.removeAccount(t)}>${n("remove")}</sw-button></div>`:d}
    </sw-card>`}manualDialog(){const e=this.fieldErrors.manual??"";return r`<sw-dialog heading=${n("manualTitle")} .open=${this.manualOpen} data-manual-dialog @close=${()=>this.manualOpen=!1}>
      <div class="form">
        <label>${n("labelField")}<input class="in" maxlength=${J} data-manual-label .value=${this.manual.label} @input=${s=>this.manual={...this.manual,label:s.target.value}} /></label>
        <label>${n("manualValue")}<span class="muted">${n("manualValueSub")}</span><input class="in ltr" dir="ltr" maxlength="64" data-manual-new-value aria-invalid=${String(!!e)} .value=${this.manual.value} @input=${s=>{this.manual={...this.manual,value:s.target.value},this.fieldErrors={}}} />
          ${e?r`<span class="field-error" data-manual-error>${e}</span>`:d}</label>
        <label>${n("manualStatus")}<input class="in ltr" dir="ltr" maxlength="120" data-manual-new-status .value=${this.manual.entity} @input=${s=>this.manual={...this.manual,entity:s.target.value}} /></label>
      </div>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.manualOpen=!1}>${n("cancel")}</sw-button>
      <sw-button slot="footer" variant="primary" data-manual-ok ?disabled=${!this.manual.value.trim()} @click=${()=>this.addManual()}>${n("add")}</sw-button>
    </sw-dialog>`}testDialog(){return r`<sw-dialog heading=${n("testTitle")} .open=${this.testConfirm} data-test-dialog @close=${()=>this.testConfirm=!1}>
      <p>${n("testConfirmLine",{target:this.testTarget.trim()})}</p>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.testConfirm=!1}>${n("cancel")}</sw-button>
      <sw-button slot="footer" variant="primary" data-test-confirm ?disabled=${this.busy} @click=${()=>{this.testConfirm=!1,this.test()}}>${n("testSend")}</sw-button>
    </sw-dialog>`}confirmDialog(){const e=(this.confirm??[]).reduce((s,t)=>s+t.count,0);return r`<sw-dialog heading=${n("confirmTitle")} .open=${!!this.confirm} data-confirm-dialog @close=${()=>this.confirm=null}>
      <p data-confirm-count=${e}>${n("confirmLine",{n:e})}</p>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.confirm=null}>${n("cancel")}</sw-button>
      <sw-button slot="footer" variant="primary" data-confirm-save ?disabled=${this.busy} @click=${()=>void this.save(!0)}>${n("confirmSave")}</sw-button>
    </sw-dialog>`}render(){const e=n("title");if(this.loadState==="loading")return r`<sw-page crumbs=${q("הגדרות")} heading=${e}><sw-state-panel state="loading"></sw-state-panel></sw-page>`;if(this.loadState!=="ready"||!this.view||!this.draft)return r`<sw-page crumbs=${q("הגדרות")} heading=${e} data-messaging-accounts data-state=${this.loadState}>
        <sw-state-panel icon="mail" state=${this.loadState==="forbidden"?"forbidden":"error"} heading=${this.loadState==="forbidden"?n("forbidden"):this.error} actionLabel=${n("retry")} @action=${()=>void this.load()}></sw-state-panel></sw-page>`;const s=ge(this.view,this.draft);return r`<sw-page crumbs=${q("הגדרות")} heading=${e} subheading=${n("sub")} data-messaging-accounts data-state="ready">
      ${this.error?r`<div class="msg err" role="alert" data-error>${this.error}</div>`:d}
      ${this.ok?r`<div class="msg ok" role="status" data-ok>${this.ok}</div>`:d}
      <div class="cols">
        <div class="col">${this.accountsCard()}${this.channelsCard()}</div>
        <div class="col">${this.selectedCard()}<messaging-pacing-card .labels=${Object.fromEntries(this.view.accounts.map(t=>[t.key,t.label]))}></messaging-pacing-card><messaging-policy-card></messaging-policy-card></div>
      </div>
      ${this.editable?r`<div class="savebar" data-savebar>
        <span class=${s?"dirty":"muted"}>${s?n("dirty"):""}</span><span class="grow"></span>
        <sw-button size="sm" variant="ghost" data-discard ?disabled=${!s||this.busy} @click=${()=>this.view&&this.take(this.view)}>${n("discard")}</sw-button>
        <sw-button size="sm" variant="primary" data-save ?disabled=${!s||this.busy} @click=${()=>void this.save()}>${n("save")}</sw-button>
      </div>`:r`<p class="muted" data-read-only>${n("readOnly")}</p>`}
      ${this.manualDialog()}${this.confirmDialog()}${this.testDialog()}
    </sw-page>`}};b.styles=[ie,te`
    .cols {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
      gap: var(--sw-s-3);
      align-items: start;
      max-inline-size: 1180px;
    }
    .col {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      min-inline-size: 0;
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-block-end: var(--sw-s-2);
    }
    .head .grow {
      flex: 1;
    }
    .tag {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 10px;
      border-radius: var(--sw-r-pill);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      white-space: nowrap;
    }
    .tag.ok {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .tag.bad {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .tag.warn {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .tag.mute {
      background: var(--sw-surface-3);
      color: var(--sw-text-3);
    }
    .acc {
      display: flex;
      align-items: center;
      gap: 10px;
      inline-size: 100%;
      padding: 10px 6px;
      border: 0;
      border-block-end: 1px solid var(--sw-border);
      border-radius: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: start;
      cursor: pointer;
      min-inline-size: 0;
    }
    .acc[aria-pressed='true'] {
      background: var(--sw-accent-soft);
      border-radius: var(--sw-r-sm);
    }
    .acc:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: -2px;
    }
    .acc .nm {
      flex: 1;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .acc .nm b {
      font-weight: var(--sw-fw-semibold);
      overflow-wrap: anywhere;
    }
    .acc .nm small {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      overflow-wrap: anywhere;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      justify-content: flex-end;
    }
    .in {
      box-sizing: border-box;
      min-block-size: 36px;
      padding-inline: 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-solid);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      inline-size: 100%;
      min-inline-size: 0;
    }
    .in.num {
      inline-size: 96px;
    }
    /* NATIVE-SELECT-A-2480: the select sits in sw-field; its block padding stays the browser's 0 (the field's 5 px would make it taller) */
    select.in {
      padding-block: 0;
    }
    /* a stacked row: the label is a line, not a 220 px flex basis (which is a HEIGHT in a column) */
    .row.stack .lbl {
      flex: none;
    }
    .warnline {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-block-start: 4px;
      min-inline-size: 0;
    }
    /* a warning is a sentence: it wraps inside its row on a narrow phone instead of leaving the card */
    .warnline .tag {
      white-space: normal;
      max-inline-size: 100%;
      box-sizing: border-box;
      /* GATE-FIX-2270: a wrapped warning is a short block, not a pill - a 999 px radius put the last word of a two-line warning
         into the rounded corner (domus 1024 px); one line still reads as a rounded tag */
      border-radius: var(--sw-r-md);
    }
    .usegroup {
      border-block-start: 1px solid var(--sw-border);
      margin-block-start: var(--sw-s-2);
      padding-block-start: var(--sw-s-2);
    }
    .usegroup h4 {
      margin: 0 0 4px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-semibold);
    }
    .linkbtn {
      border: 0;
      background: transparent;
      color: var(--sw-accent-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      cursor: pointer;
      padding: 4px 0;
    }
    .pace {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 12px;
      inline-size: 100%;
    }
    .pace label {
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      min-inline-size: 0;
    }
    .form {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .form label {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .disabled {
      opacity: var(--sw-disabled-opacity);
    }
    /* CALMSG-POLISH-2331: focus, hover and press on the controls this screen draws itself */
    .in:focus-visible,
    .linkbtn:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .in[aria-invalid='true'] {
      border-color: var(--sw-danger);
    }
    .acc {
      transition: background var(--sw-t-hover) var(--sw-ease-color);
    }
    @media (hover: hover) {
      .acc:not([aria-pressed='true']):hover {
        background: var(--sw-hover-wash);
        border-radius: var(--sw-r-sm);
      }
      .linkbtn:hover {
        text-decoration: underline;
        text-underline-offset: 2px;
      }
    }
    /* a department row belongs to its use: indented, one step lighter, so the use - departments nesting reads at a glance
       (the three department rows looked exactly like the use above them) */
    .linkbtn.depts {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-block-start: 6px;
    }
    .linkbtn.depts sw-icon {
      transition: transform var(--sw-t-hover) var(--sw-ease);
    }
    .linkbtn.depts[aria-expanded='true'] sw-icon {
      transform: rotate(180deg);
    }
    .row.dept {
      margin-inline-start: var(--sw-s-4);
      padding-block: 10px;
      background: color-mix(in srgb, var(--sw-well, var(--sw-surface-2)) 55%, transparent);
    }
    .row.dept .lbl {
      font-size: var(--sw-fs-md);
    }
    @media (prefers-reduced-motion: reduce) {
      .acc,
      .linkbtn.depts sw-icon {
        transition: none;
      }
    }
    @media (max-width: 1023px) {
      .cols {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    @media (max-width: 480px) {
      .pace {
        grid-template-columns: minmax(0, 1fr);
      }
      .in.num {
        inline-size: 100%;
      }
    }
  `,Ke];_([h()],b.prototype,"view",2);_([h()],b.prototype,"draft",2);_([h()],b.prototype,"selected",2);_([h()],b.prototype,"busy",2);_([h()],b.prototype,"error",2);_([h()],b.prototype,"ok",2);_([h()],b.prototype,"loadState",2);_([h()],b.prototype,"manualOpen",2);_([h()],b.prototype,"manual",2);_([h()],b.prototype,"confirm",2);_([h()],b.prototype,"openDepts",2);_([h()],b.prototype,"pacingOpen",2);_([h()],b.prototype,"testTarget",2);_([h()],b.prototype,"testConfirm",2);_([h()],b.prototype,"fieldErrors",2);b=_([ne("system-messaging-accounts")],b);export{b as SystemMessagingAccounts};
