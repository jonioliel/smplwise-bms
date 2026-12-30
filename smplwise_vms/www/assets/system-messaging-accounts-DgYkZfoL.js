import{N as ee,b6 as q,b4 as V,b0 as z,b2 as te,a$ as se,b1 as ae,dD as xe,a_ as Oe,n as ne,E as Ne,o as m,a as ie,z as E,g as Ee,A as d,at as I,b as r,dd as B,q as re,bR as Ue,J as Z,bw as Ke,c as D,rd as U,K as Fe,ir as qe,aU as ce}from"./index-Ih1h_j1B.js";import{l as P}from"./live-B1oFNbKi.js";import{s as oe}from"./settings-ED-8MrXf.js";import{c as Ve}from"./confirm-dialog-CuKPXjhP.js";import{b as Be}from"./bubble-chrome-EeThUulV.js";import{t as J}from"./system-b-bOuWRcwj.js";import{S as Se,s as Je}from"./shared-edit-tLRCOwGK.js";import"./sw-edit-conflict-AHrt7bxE.js";import"./sw-logo-art-PLtEZJxU.js";const Ge=["conservative","standard","off"],X=["alert","code","ticket","reminder"],ue="messaging/whatsapp/pacing",He={view:()=>V(ue),save:e=>q(ue,e)};function pe(){return{mode:"conservative",wiskey_shared:!0,max_wait_min:{alert:60,code:5,ticket:360,reminder:720},budget:{per_minute:10,burst:5,burst_window_s:10},per_minute:null,burst:null,shared_budget_guaranteed:!1,share_pct:{alert:100,code:95,ticket:80,reminder:60},can_manage:!0,applies:!0,accounts:[{account_key:"entry:01JDEMOOFFICE",wiskey:{mapped:!0,verified:!1,unknown:!0,charged:null,throttled_until:null,leases_active:0},sends_1h:7,sends_24h:41,wiskey_1h:2,wiskey_24h:9,waiting:3,waiting_by_class:{ticket:1,reminder:2},oldest_wait_s:540,counters_24h:{sent:41,deferred:12,backoff:1,pair_backoff:0,expired:0},backoff:null,pairs_in_backoff:0}]}}let _=null;const Ye={async view(){return _??=pe(),structuredClone(_)},async save(e){_??=pe(),e.mode&&(_.mode=e.mode),e.wiskey_shared!==void 0&&(_.wiskey_shared=e.wiskey_shared),e.max_wait_min&&(_.max_wait_min={..._.max_wait_min,...e.max_wait_min}),e.per_minute!==void 0&&(_.per_minute=e.per_minute),e.burst!==void 0&&(_.burst=e.burst),_.applies=_.mode!=="off";const t=_.mode==="standard"?{per_minute:20,burst:8}:{per_minute:10,burst:5};return _.budget=_.mode==="off"?null:{per_minute:_.per_minute??t.per_minute,burst:_.burst??t.burst,burst_window_s:10},structuredClone(_)}};function he(){return ee()?He:Ye}const le={title:"קצב שליחה משותף",mode:"מצב",mode_conservative:"שמרני",mode_standard:"רגיל",mode_off:"כבוי",wiskey:"WisKey שולח מאותו מספר",inactive:"לא פעיל",limits:"המתנה מרבית בדקות",perMinute:"הודעות בדקה",burstLbl:"פרץ ב-10 שניות",wiskeyUnknown:"מוני WisKey לא ידועים",reason_unread:"לא נקרא עדיין מ-WisKey",reason_stale:"הקריאה האחרונה מ-WisKey ישנה",reason_unsupported:"גרסת WisKey הזו אינה מדווחת את מוני השליחה",reason_error:"הקריאה מ-WisKey נכשלה",reason_invalid:"התשובה מ-WisKey לא שמישה",reason_truncated:"WisKey שלח רק חלק מהשולחים שלו",reason_absent:"WisKey לא כלל את השולח הזה",reason_unverified:"השולח לא הותאם בוודאות לשולח של WisKey",reason_incomplete:"מוני WisKey לשולח הזה חלקיים",reason_unreserved:"הודעות ש-WisKey שלח בלי להזמין מקום אינן ידועות",reason_other:"מוני WisKey אינם ידועים",err_minute:"ערך בין 1 ל-120",err_burst:"ערך בין 1 ל-60",cls_alert:"התראות",cls_code:"קודי אימות",cls_ticket:"הודעות",cls_reminder:"תזכורות",budget:"{n} בדקה · פרץ {b}",sentHour:"נשלחו בשעה האחרונה",wiskeyHour:"מהן WisKey",waiting:"ממתינות",oldest:"ההמתנה הארוכה ביותר",deferred:"נדחו ב-24 שעות",slowed:"האטות מהפלטפורמה",expired:"הסתיימו בלי שליחה",backoffUntil:"מואט עד {time}",pairs:"נמענים מואטים: {n}",noAccounts:"אין חשבונות",unit_s:"{n} שנ׳",unit_m:"{n} דק׳",unit_h:"{n} שע׳",saved:"נשמר",retry:"נסו שוב",err_range:"ערך בין 1 ל-2880",loadError:"לא ניתן לטעון את הקצב"},Te=z("en","i18n/messaging-pacing","en"),Ce=z("ar","i18n/messaging-pacing","ar"),ze=z("ru","i18n/messaging-pacing","ru"),Ze={he:le,en:Te,ar:Ce,ru:ze},Xe=["ar","ru"];function Qe(){return ae(["en","ar","ru"])}function h(e,t,s=Qe()){const a=Ze[s][e]??le[e]??e;return se(a,t)}te("i18n/messaging-pacing",{he:le,en:Te,ar:Ce,ru:ze},Xe);const me=[1,2880];function et(e){const t=Math.max(0,Math.round(e));return t<90?{n:t,u:"s"}:t<5400?{n:Math.round(t/60),u:"m"}:{n:Math.round(t/3600),u:"h"}}function tt(e,t,s){if(!/^\d{1,4}$/.test(e.trim()))return null;const a=Number(e);return a>=t&&a<=s?a:null}const st=[1,120],at=[1,60];function nt(e){if(!/^\d{1,4}$/.test(e.trim()))return null;const t=Number(e);return t>=me[0]&&t<=me[1]?t:null}function it(e,t){const s={};for(const a of X)t[a]!==void 0&&t[a]!==e.max_wait_min[a]&&(s[a]=t[a]);return s}function rt(e){return e.backoff!==null||e.pairs_in_backoff>0||e.counters_24h.backoff+e.counters_24h.pair_backoff>0}function ot(e){return e.counters_24h.expired>0?"bad":rt(e)?"warn":"ok"}const lt={not_read:"reason_unread",discovery_unknown:"reason_unread",stale:"reason_stale",api_incompatible:"reason_unsupported",pacing_route_not_listed:"reason_unsupported",schema_version_missing:"reason_unsupported",schema_version_misplaced:"reason_unsupported",schema_version_unsupported:"reason_unsupported",route_error:"reason_error",envelope_invalid:"reason_invalid",coverage_inconsistent:"reason_invalid",truncated:"reason_truncated",sender_absent:"reason_absent",unverified:"reason_unverified",counters_incomplete:"reason_incomplete",unreserved_unknown:"reason_unreserved"};function fe(e){const t=e.wiskey;return!t.unknown&&t.coverage!=="not_covered"?null:t.reason&&lt[t.reason]||"reason_other"}var dt=Object.defineProperty,ct=Object.getOwnPropertyDescriptor,T=(e,t,s,a)=>{for(var n=a>1?void 0:a?ct(t,s):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(n=(a?l(t,s,n):l(n))||n);return a&&n&&dt(t,s,n),n};let O=class extends ie{constructor(){super(...arguments),this.labels={},this.view=null,this.state="loading",this.error="",this.ok="",this.busy=!1,this.edited={},this.okTimer=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){window.clearTimeout(this.okTimer),super.disconnectedCallback()}async load(){try{this.view=await he().view(),this.state="ready",this.edited={}}catch(e){this.error=E(e),this.state="error"}}get editable(){return!!this.view?.can_manage}async save(e){if(!(this.busy||!this.editable)){this.busy=!0,this.error="";try{this.view=await he().save(e),this.edited={},this.ok=h("saved"),window.clearTimeout(this.okTimer),this.okTimer=window.setTimeout(()=>this.ok="",2500)}catch(t){this.error=E(t),this.edited={}}finally{this.busy=!1}}}commitWaits(){if(!this.view)return;const e={};for(const s of X){const a=this.edited[s];if(a===void 0)continue;const n=nt(a);if(n===null){this.error=h("err_range");return}e[s]=n}const t=it(this.view,e);Object.keys(t).length?this.save({max_wait_min:t}):this.edited={}}commitRate(e,t){const s=e==="per_minute"?st:at,a=tt(t,s[0],s[1]);if(a===null){this.error=h(e==="per_minute"?"err_minute":"err_burst");return}this.save({[e]:a})}duration(e){const t=et(e);return h(`unit_${t.u}`,{n:t.n})}accountRow(e){const t=e.counters_24h,s=ot(e),a=e.backoff?Ee(new Date(e.backoff.until)):"";return r`<div class="acct" data-pacing-account=${e.account_key} data-tone=${s}>
      <div class="head"><strong>${I(this.labels[e.account_key]??e.account_key)}</strong>
        ${e.backoff?r`<span class="tag warn" data-backoff><sw-icon name="warning" size="14"></sw-icon>${h("backoffUntil",{time:a})}</span>`:d}
        ${e.wiskey.unknown?r`<span class="tag" data-wiskey-unknown>${h("wiskeyUnknown")}</span>`:d}
        ${fe(e)?r`<span class="tag" data-wiskey-reason=${e.wiskey.reason??""}>${h(fe(e))}</span>`:d}
        ${e.pairs_in_backoff?r`<span class="tag warn" data-pairs>${h("pairs",{n:e.pairs_in_backoff})}</span>`:d}
        ${t.expired?r`<span class="tag bad" data-expired>${h("expired")}: ${t.expired}</span>`:d}</div>
      <div class="kv">
        <div data-k="sent"><span>${h("sentHour")}</span><b>${e.sends_1h}</b></div>
        <div data-k="wiskey"><span>${h("wiskeyHour")}</span><b>${e.wiskey_1h}</b></div>
        <div data-k="waiting"><span>${h("waiting")}</span><b>${e.waiting}</b></div>
        <div data-k="oldest"><span>${h("oldest")}</span><b>${e.oldest_wait_s===null?"–":this.duration(e.oldest_wait_s)}</b></div>
        <div data-k="deferred"><span>${h("deferred")}</span><b>${t.deferred}</b></div>
        <div data-k="slowed"><span>${h("slowed")}</span><b>${t.backoff+t.pair_backoff}</b></div>
      </div>
    </div>`}render(){if(this.state==="loading")return d;if(this.state==="error"||!this.view)return r`<sw-card data-card="pacing" data-state="error"><div class="msg err" role="alert">${h("loadError")}: ${this.error}
        <sw-button size="sm" variant="ghost" @click=${()=>void this.load()}>${h("retry")}</sw-button></div></sw-card>`;const e=this.view;return r`<sw-card data-card="pacing" data-state="ready" data-mode=${e.mode}>
      <div class="head"><strong>${h("title")}</strong>
        ${e.budget?r`<span class="tag ltr" data-budget>${h("budget",{n:e.budget.per_minute,b:e.budget.burst})}</span>`:d}
        ${e.applies?d:r`<span class="tag" data-inactive>${h("inactive")}</span>`}
        <span class="grow"></span></div>
      ${this.error?r`<div class="msg err" role="alert" data-error>${this.error}</div>`:d}
      ${this.ok?r`<div class="msg ok" role="status" data-ok>${this.ok}</div>`:d}
      <div class="row"><span class="lbl">${h("mode")}</span>
        <span class="ctl"><select class="in" data-pacing-mode aria-label=${h("mode")} .value=${P(e.mode)} ?disabled=${!this.editable||this.busy}
          @change=${t=>void this.save({mode:t.target.value})}>
          ${Ge.map(t=>r`<option value=${t} ?selected=${t===e.mode}>${h(`mode_${t}`)}</option>`)}
        </select></span></div>
      <div class="row"><span class="lbl">${h("wiskey")}</span>
        <sw-toggle controlled label=${h("wiskey")} labelHidden data-pacing-wiskey .checked=${e.wiskey_shared} ?disabled=${!this.editable||this.busy}
          @change=${t=>void this.save({wiskey_shared:t.detail.checked})}></sw-toggle></div>
      <div class="row stack"><span class="lbl">${h("perMinute")} / ${h("burstLbl")}</span>
        <div class="waits" data-pacing-rate>
          <label>${h("perMinute")}<input class="in" inputmode="numeric" data-rate="per_minute" .value=${P(String(e.budget?.per_minute??""))} ?disabled=${!this.editable||this.busy||!e.budget}
            @change=${t=>this.commitRate("per_minute",t.target.value)}></label>
          <label>${h("burstLbl")}<input class="in" inputmode="numeric" data-rate="burst" .value=${P(String(e.budget?.burst??""))} ?disabled=${!this.editable||this.busy||!e.budget}
            @change=${t=>this.commitRate("burst",t.target.value)}></label></div></div>
      <div class="row stack"><span class="lbl">${h("limits")}</span>
        <div class="waits" data-pacing-limits>${X.map(t=>r`<label>${h(`cls_${t}`)}
          <input class="in" inputmode="numeric" data-wait=${t} .value=${P(this.edited[t]??String(e.max_wait_min[t]))} ?disabled=${!this.editable||this.busy}
            @input=${s=>this.edited={...this.edited,[t]:s.target.value}} @change=${()=>this.commitWaits()}></label>`)}</div></div>
      <div data-pacing-accounts>${e.accounts.length?B(e.accounts,t=>t.account_key,t=>this.accountRow(t)):r`<p class="muted" data-no-accounts>${h("noAccounts")}</p>`}</div>
    </sw-card>`}};O.styles=[oe,ne`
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
    ${xe}
    .head strong { min-inline-size: 0; overflow-wrap: anywhere; }
    .acct { min-inline-size: 0; border-block-start: 1px solid var(--sw-border); padding-block: var(--sw-s-2); }
    .kv { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 4px var(--sw-s-3); margin-block-start: 6px; }
    .kv div { display: flex; justify-content: space-between; gap: 8px; font-size: var(--sw-fs-sm); min-inline-size: 0; }
    .kv span, .kv b { min-inline-size: 0; overflow-wrap: anywhere; }
    .kv b { font-variant-numeric: tabular-nums; }
    ${Oe}
  `];T([Ne({attribute:!1})],O.prototype,"labels",2);T([m()],O.prototype,"view",2);T([m()],O.prototype,"state",2);T([m()],O.prototype,"error",2);T([m()],O.prototype,"ok",2);T([m()],O.prototype,"busy",2);T([m()],O.prototype,"edited",2);O=T([re("messaging-pacing-card")],O);const ut=["handler","provider","other"],A="messaging/whatsapp/policy",pt={view:()=>V(A),setEnforce:e=>q(A,{enforce:e}),add:e=>Z(`${A}/allow`,e),remove:async e=>(await Ue(`${A}/allow/${encodeURIComponent(e)}`),V(A)),selfWindow:e=>q(`${A}/self-messages`,{minutes:e})};function M(){return{enforce:!1,can_manage:!0,max_entries:500,allow:[{id:"demo00000001",label:"דנה כהן",role:"handler",last4:"0191"},{id:"demo00000002",label:'מעליות בע"מ',role:"provider",last4:"0192"}],self_messages:{active:!1,until:null,minutes_default:30,minutes_range:[1,240]}}}let w=null,ht=3;const mt={async view(){return w??=M(),w.self_messages.until&&Date.parse(w.self_messages.until)<=Date.now()&&(w.self_messages={...w.self_messages,active:!1,until:null}),structuredClone(w)},async setEnforce(e){return w??=M(),w.enforce=e,structuredClone(w)},async add(e){w??=M();const t=e.phone.replace(/[\s\-().+]/g,"");if(!/^\d{8,15}$/.test(t)||!e.label.trim())throw new Error("validation");return w.allow=[...w.allow,{id:`demo${String(ht++).padStart(8,"0")}`,label:e.label.trim(),role:e.role,last4:t.slice(-4)}],structuredClone(w)},async remove(e){return w??=M(),w.allow=w.allow.filter(t=>t.id!==e),structuredClone(w)},async selfWindow(e){return w??=M(),w.self_messages={...w.self_messages,active:e!==null,until:e===null?null:new Date(Date.now()+e*6e4).toISOString()},structuredClone(w)}};function C(){return ee()?pt:mt}const de={title:"מדיניות שליחה בוואטסאפ",allowTitle:"רשימת מותרים: מטפלים וספקים",exemptUses:"הרשימה לא חלה על: {uses} - הבסיס שם הוא כרטיס הדייר והסכמתו",enforce:"לשלוח רק לרשימה",enforceOff:"כבוי: כל נמען יקבל הודעה",blocksAll:"האכיפה פעילה והרשימה ריקה: שום הודעה לא תישלח",confirmBlockAllTitle:"לעצור את כל ההודעות?",confirmBlockAll:"האכיפה תופעל והרשימה תהיה ריקה: שום הודעת וואטסאפ לא תישלח עד שיתווסף נמען.",confirmRemoveTitle:"להסיר את {name}?",confirmRemove:"האכיפה פעילה: {name} לא יקבל יותר הודעות. כדי להחזיר צריך את המספר המלא.",confirmYes:"כן, להמשיך",phone:"מספר (עם קידומת מדינה)",label:"שם",role:"תפקיד",role_handler:"מטפל",role_provider:"ספק",role_other:"אחר",add:"הוספה",remove:"הסרה",empty:"הרשימה ריקה",page:"עמוד {n} מתוך {m}",prev:"הקודם",next:"הבא",selfTitle:"הודעות לעצמי לבדיקה",selfMinutes:"דקות",selfStart:"הפעלה",selfStop:"כיבוי",selfActive:"פעיל עד {time}",selfOff:"כבוי",saved:"נשמר",loadError:"טעינת המדיניות נכשלה",retry:"נסו שוב",err_phone:"מספר לא תקין",err_label:"יש להזין שם",err_minutes:"ערך בין {lo} ל-{hi}",err_listed:"המספר כבר ברשימה",readOnly:"צפייה בלבד"},Ae=z("en","i18n/messaging-policy","en"),De=z("ar","i18n/messaging-policy","ar"),Me=z("ru","i18n/messaging-policy","ru"),ft={he:de,en:Ae,ar:De,ru:Me},gt=["ar","ru"];function wt(){return ae(["en","ar","ru"])}function c(e,t,s=wt()){const a=ft[s][e]??de[e]??e;return se(a,t)}te("i18n/messaging-policy",{he:de,en:Ae,ar:De,ru:Me},gt);const Q=5;function bt(e){const t=e.trim().replace(/^\+/,"").replace(/[\s\-().]/g,"");return/^\d{8,15}$/.test(t)?t:null}function vt(e,t){if(!/^\d{1,3}$/.test(e.trim()))return null;const s=Number(e);return s>=t[0]&&s<=t[1]?s:null}function _t(e){return Math.max(1,Math.ceil(e/Q))}function $t(e,t){const s=_t(e.length),a=Math.min(Math.max(0,t),s-1);return{items:e.slice(a*Q,(a+1)*Q),page:a,pages:s}}function yt(e,t){return e&&t===0}function ge(e,t){return"enforce"in t?t.enforce&&!e.enforce&&e.allow.length===0?"all":null:e.enforce?e.allow.length<=1?"all":"one":null}var kt=Object.defineProperty,xt=Object.getOwnPropertyDescriptor,x=(e,t,s,a)=>{for(var n=a>1?void 0:a?xt(t,s):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(n=(a?l(t,s,n):l(n))||n);return a&&n&&kt(t,s,n),n};let k=class extends ie{constructor(){super(...arguments),this.view=null,this.state="loading",this.error="",this.ok="",this.busy=!1,this.page=0,this.phone="",this.label="",this.newRole="handler",this.minutes="30",this.okTimer=0,this.poll=new Ke(this)}connectedCallback(){super.connectedCallback(),this.load(),this.poll.every("window",3e4,()=>this.refreshWindow(),{when:()=>!!this.view?.self_messages.active})}disconnectedCallback(){window.clearTimeout(this.okTimer),super.disconnectedCallback()}async load(){try{this.view=await C().view(),this.state="ready"}catch(e){this.error=E(e),this.state="error"}}async refreshWindow(){try{this.view=await C().view()}catch{}}get editable(){return!!this.view?.can_manage}async run(e,t){if(!(this.busy||!this.editable)){this.busy=!0,this.error="";try{this.view=await e(),t?.(),this.ok=c("saved"),window.clearTimeout(this.okTimer),this.okTimer=window.setTimeout(()=>this.ok="",2500)}catch(s){this.error=s instanceof D&&s.status===422&&JSON.stringify(s.body.details??{}).includes("already_listed")?c("err_listed"):E(s)}finally{this.busy=!1}}}async setEnforce(e){const t=this.view;!t||this.busy||!this.editable||ge(t,{enforce:e})&&!await this.ask(c("confirmBlockAllTitle"),c("confirmBlockAll"))||this.run(()=>C().setEnforce(e))}async removeEntry(e,t){const s=this.view;if(!s||this.busy||!this.editable)return;const a=ge(s,{remove:!0});a&&!await this.ask(c("confirmRemoveTitle",{name:t}),a==="all"?`${c("confirmRemove",{name:t})}
${c("blocksAll")}`:c("confirmRemove",{name:t}))||this.run(()=>C().remove(e))}ask(e,t){return Ve({heading:e,body:t,confirmLabel:c("confirmYes"),danger:!0})}add(){if(bt(this.phone)===null){this.error=c("err_phone");return}if(!this.label.trim()){this.error=c("err_label");return}const e={phone:this.phone.trim(),label:this.label.trim(),role:this.newRole};this.run(()=>C().add(e),()=>{this.phone="",this.label="",this.page=Number.MAX_SAFE_INTEGER})}startWindow(){const e=this.view?.self_messages.minutes_range??[1,240],t=vt(this.minutes,e);if(t===null){this.error=c("err_minutes",{lo:e[0],hi:e[1]});return}this.run(()=>C().selfWindow(t))}render(){if(this.state==="loading")return d;if(this.state==="error"||!this.view)return r`<sw-card data-card="policy" data-state="error"><div class="msg err" role="alert">${c("loadError")}: ${this.error}
        <sw-button size="sm" variant="ghost" @click=${()=>void this.load()}>${c("retry")}</sw-button></div></sw-card>`;const e=this.view,t=$t(e.allow,this.page),s=!this.editable||this.busy;return r`<sw-card data-card="policy" data-state="ready">
      <div class="head"><strong>${c("title")}</strong>
        ${this.editable?d:r`<span class="tag" data-read-only>${c("readOnly")}</span>`}</div>
      ${this.error?r`<div class="msg err" role="alert" data-error>${this.error}</div>`:d}
      ${this.ok?r`<div class="msg ok" role="status" data-ok>${this.ok}</div>`:d}
      <div class="row"><span class="lbl">${c("allowTitle")}</span></div>
      ${e.exempt_uses?.length?r`<p class="muted" data-exempt>${c("exemptUses",{uses:e.exempt_uses.map(a=>a.label).join(", ")})}</p>`:d}
      <div class="row"><span class="lbl">${c("enforce")}</span>
        <sw-toggle controlled label=${c("enforce")} labelHidden data-policy-enforce .checked=${e.enforce} ?disabled=${s}
          @change=${a=>void this.setEnforce(a.detail.checked)}></sw-toggle>
        ${e.enforce?d:r`<span class="tag" data-enforce-off>${c("enforceOff")}</span>`}</div>
      ${yt(e.enforce,e.allow.length)?r`<div class="msg err" role="status" data-blocks-all>${c("blocksAll")}</div>`:d}
      <div data-policy-list>
        ${e.allow.length?B(t.items,a=>a.id,a=>r`<div class="entry" data-entry=${a.id}>
          <span class="name">${I(a.label)}</span>
          <span class="tag" data-role=${a.role}>${c(`role_${a.role}`)}</span>
          <span class="tag ltr">${a.last4?`…${a.last4}`:"–"}</span>
          ${this.editable?r`<sw-button size="sm" variant="ghost" data-remove ?disabled=${this.busy}
            @click=${()=>void this.removeEntry(a.id,a.label)}>${c("remove")}</sw-button>`:d}</div>`):r`<p class="muted" data-empty>${c("empty")}</p>`}
        ${t.pages>1?r`<div class="pager" data-pager>
          <sw-button size="sm" variant="ghost" data-prev ?disabled=${t.page===0} @click=${()=>this.page=t.page-1}>${c("prev")}</sw-button>
          <span>${c("page",{n:t.page+1,m:t.pages})}</span>
          <sw-button size="sm" variant="ghost" data-next ?disabled=${t.page>=t.pages-1} @click=${()=>this.page=t.page+1}>${c("next")}</sw-button></div>`:d}
      </div>
      ${this.editable?r`<div class="grid" data-policy-add>
        <label>${c("phone")}<input class="in ltr" inputmode="tel" data-add="phone" .value=${this.phone} ?disabled=${this.busy}
          @input=${a=>this.phone=a.target.value}></label>
        <label>${c("label")}<input class="in" maxlength="80" data-add="label" .value=${this.label} ?disabled=${this.busy}
          @input=${a=>this.label=a.target.value}></label>
        <label>${c("role")}<select class="in" data-add="role" ?disabled=${this.busy} @change=${a=>this.newRole=a.target.value}>
          ${ut.map(a=>r`<option value=${a} ?selected=${a===this.newRole}>${c(`role_${a}`)}</option>`)}</select></label>
        <sw-button size="sm" variant="primary" data-add-button ?disabled=${this.busy} @click=${()=>this.add()}>${c("add")}</sw-button></div>`:d}
      <div class="sect" data-policy-self>
        <div class="head"><strong>${c("selfTitle")}</strong>
          ${e.self_messages.active?r`<span class="tag warn" data-self-on>${c("selfActive",{time:e.self_messages.until?Ee(new Date(e.self_messages.until)):""})}</span>`:r`<span class="tag" data-self-off>${c("selfOff")}</span>`}</div>
        ${this.editable?r`<div class="grid">
          <label>${c("selfMinutes")}<input class="in" inputmode="numeric" data-self-minutes .value=${this.minutes} ?disabled=${this.busy}
            @input=${a=>this.minutes=a.target.value}></label>
          <sw-button size="sm" variant="primary" data-self-start ?disabled=${this.busy} @click=${()=>this.startWindow()}>${c("selfStart")}</sw-button>
          <sw-button size="sm" variant="ghost" data-self-stop ?disabled=${this.busy||!e.self_messages.active}
            @click=${()=>void this.run(()=>C().selfWindow(null))}>${c("selfStop")}</sw-button></div>`:d}
      </div>
    </sw-card>`}};k.styles=[oe,ne`
    ${xe}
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
    ${Oe}
    .pager { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-block-start: 6px; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .sect { border-block-start: 1px solid var(--sw-border); margin-block-start: var(--sw-s-2); padding-block-start: var(--sw-s-2); }
  `];x([m()],k.prototype,"view",2);x([m()],k.prototype,"state",2);x([m()],k.prototype,"error",2);x([m()],k.prototype,"ok",2);x([m()],k.prototype,"busy",2);x([m()],k.prototype,"page",2);x([m()],k.prototype,"phone",2);x([m()],k.prototype,"label",2);x([m()],k.prototype,"newRole",2);x([m()],k.prototype,"minutes",2);k=x([re("messaging-policy-card")],k);const N="messaging/whatsapp",Ot={view:()=>V(N),save:e=>q(N,e),refresh:()=>Z(`${N}/refresh`),test:(e,t)=>Z(`${N}/test`,{account_key:e,target:t})},W={min_gap_s:5,jitter_s:1,per_hour:100,per_day:600,per_recipient_hour:4,per_recipient_danger_hour:20,hold_when_down_min:15},Et={min_gap_s:[5,600],jitter_s:[0,300],per_hour:[1,2e3],per_day:[1,1e4],per_recipient_hour:[1,30],per_recipient_danger_hour:[4,60],hold_when_down_min:[1,240]};function G(){return{revision:3,can_manage:!0,ws_connected:!0,accounts:[{key:"entry:01JDEMOOFFICE",kind:"discovered",label:"משרד הניהול",label_set:!0,last4:"0099",state:"connected",state_source:"entity",in_mirror:!0,stored:!0,shared_outside:!1,removed:!1,pacing:{...W},uses:["tickets.codes","tickets.messages"],sends_24h:12,last_send_at:"2026-10-13T09:58:00Z",has_status_entity:!0},{key:"entry:01JDEMOINTERC",kind:"discovered",label:"אינטרקום",label_set:!0,last4:"0098",state:"connected",state_source:"entity",in_mirror:!0,stored:!0,shared_outside:!0,removed:!1,pacing:{...W},uses:["tickets.messages@dept:dept-cleaning"],sends_24h:41,last_send_at:"2026-10-13T10:31:00Z",has_status_entity:!0},{key:"manual:demo01",kind:"manual",label:"מספר ישן",label_set:!0,last4:"0097",state:"disconnected",state_source:"status_entity",in_mirror:!1,stored:!0,shared_outside:!1,removed:!1,pacing:{...W},uses:[],sends_24h:0,last_send_at:null,has_status_entity:!0,account:"15555550097",status_entity_id:"binary_sensor.old_phone_online",connected_states:["on"]}],uses:[{key:"tickets.messages",module:"tickets",label:U("הודעות בקשות שירות"),inherits:null,inherits_label:null,per_department:!0,required:!0,value:"entry:01JDEMOOFFICE",resolved:"entry:01JDEMOOFFICE",queued:2,departments:[{id:"dept-maintenance",name:"אחזקה",value:null,resolved:"entry:01JDEMOOFFICE"},{id:"dept-cleaning",name:"ניקיון",value:"entry:01JDEMOINTERC",resolved:"entry:01JDEMOINTERC"}]},{key:"tickets.codes",module:"tickets",label:U("קודי אימות לבקשות שירות"),inherits:"tickets.messages",inherits_label:U("הודעות בקשות שירות"),per_department:!1,required:!1,value:null,resolved:"entry:01JDEMOOFFICE",queued:0}],mapping:{"tickets.messages":"entry:01JDEMOOFFICE","tickets.codes":null,"tickets.messages@dept:dept-cleaning":"entry:01JDEMOINTERC"},warnings:[{code:"shared_outside",use:"tickets.messages",department_id:"dept-cleaning",account_key:"entry:01JDEMOINTERC",severity:"amber"}],channels:[{key:"whatsapp",state:"active"},{key:"email",state:"active"},{key:"inapp",state:"active"},{key:"sms",state:"soon"}],modules:{tickets:"ניהול השירות"},pacing_ranges:Et,pacing_default:{...W},test_send:{enabled:!0}}}let y=null;const St={async view(){return y??=G(),structuredClone(y)},async save(e){if(y??=G(),e.revision!==y.revision)throw new D(409,{code:"settings_stale",user_message:U("ההגדרות השתנו בינתיים. טענו מחדש."),retryable:!1,correlation_id:"demo",details:{}});const t=new Map(y.accounts.map(s=>[s.key,s]));y.accounts=e.accounts.map(s=>{const a=t.get(s.key);return{...a??{state:"unknown",state_source:"sends",in_mirror:!1,uses:[],sends_24h:0,last_send_at:null,has_status_entity:!!s.status_entity_id,last4:null,removed:!1},key:s.key,kind:s.kind,label:s.label||a?.label||"וואטסאפ (ידני)",label_set:!!s.label,stored:!0,shared_outside:s.shared_outside,pacing:{...W,...s.pacing??{}},...s.kind==="manual"?{account:s.account??null,status_entity_id:s.status_entity_id??null,last4:(s.account??"").replace(/\D/g,"").slice(-4)||null}:{}}}),y.mapping={...e.uses};for(const s of y.uses){s.value=e.uses[s.key]??null,s.resolved=s.value??(s.inherits?e.uses[s.inherits]??null:null);for(const a of s.departments??[])a.value=e.uses[`${s.key}@dept:${a.id}`]??null,a.resolved=a.value??s.resolved}for(const s of y.accounts)s.uses=Object.entries(e.uses).filter(([,a])=>a===s.key).map(([a])=>a);return y.revision+=1,structuredClone(y)},async refresh(){return y??=G(),structuredClone(y)},async test(){return{id:"demo-test",state:"queued"}}};function R(){return ee()?Ot:St}const Re={tab:"ערוץ ההודעות",title:"ערוץ ההודעות",sub:"מאיזה חשבון וואטסאפ נשלחות ההודעות של כל שימוש",keywords:"וואטסאפ חשבון חשבונות מספר שולח ערוץ הודעות קוד אימות שימושים SMS",loading:"טוען…",forbidden:"אין הרשאה לצפות בחשבונות",retry:"נסו שוב",accounts:"חשבונות וואטסאפ",source:"מרכיב הוואטסאפ של תשתית המערכת",refresh:"רענון",refreshed:"נקרא מחדש",noAccounts:"לא נמצאו חשבונות. אפשר להוסיף חשבון ידני.",wsDown:"אין חיבור לתשתית המערכת - המצבים אינם עדכניים",manualTag:"ידני",notInMirror:"לא נמצא בתשתית",usedBy:"בשימוש: {uses}",unused:"לא בשימוש",sends:"{n} מתוך {cap} ב-24 שעות",lastSend:"שליחה אחרונה {time}",neverSent:"לא נשלחו הודעות",st_connected:"מחובר",st_disconnected:"מנותק",st_unknown:"לא ידוע",st_missing:"לא נמצא",usesTitle:"שימושים",noUses:"אין שימושים פעילים",none:"ללא",same:"כמו {use}",deptDefault:"ברירת המחדל",deptOwn:"חשבון משלה",installDefault:"ברירת המחדל להתקנה",inheritDefault:"ברירת המחדל: אותו חשבון",deptOf:"{dept}",deptsToggle:"מחלקות ({n})",queued:"{n} ממתינות",waitingAlerts:"התראות סכנה שממתינות למספר {number}: {n}. הראשונה מ־{time}",w_shared_module:"המספר משותף גם ל{module} - קצב שליחה משותף",w_shared_outside:"המספר משמש גם מחוץ למערכת",w_required_unmapped:"לא נבחר חשבון - הודעות לא יישלחו בוואטסאפ",w_maybe_same_number:"ייתכן שזה אותו מספר",w_down_disconnected:"החשבון מנותק",w_down_missing:"החשבון לא נמצא",w_down_unknown:"מצב החשבון לא ידוע",sharedChip:"משותף",manualRow:"הזנה ידנית",manualSub:"כשהחשבון לא נמצא בתשתית",manualAdd:"חשבון ידני",manualTitle:"חשבון ידני",manualValue:"מזהה החשבון",manualValueSub:"מזהה הרשומה או ספרות המספר, כפי שהם בתשתית",manualStatus:"ישות מצב (לא חובה)",labelField:"שם",add:"הוספה",cancel:"ביטול",selected:"החשבון הנבחר",selectHint:"בחרו חשבון מהרשימה",sharedOutside:"משמש גם מחוץ למערכת",sharedOutsideSub:"למשל אינטרקום או טלפון של אדם",pacing:"קצב שליחה",pacingSub:"משותף לכל השימושים של החשבון",pacingSummary:"{hour} בשעה · {day} ביממה · מרווח {gap} שניות",p_min_gap_s:"מרווח מזערי (שניות)",p_jitter_s:"תוספת אקראית (שניות)",p_per_hour:"בשעה",p_per_day:"ביממה",p_per_recipient_hour:"לנמען בשעה",p_per_recipient_danger_hour:"התראות סכנה לנמען בשעה",p_hold_when_down_min:"המתנה כשמנותק (דקות)",remove:"הסרה",removeInUse:"החשבון בשימוש - בחרו חשבון אחר לשימושים לפני ההסרה",testTitle:"שליחת בדיקה",testTarget:"מספר לבדיקה",testSend:"שליחה",testOff:"שליחת בדיקה אינה זמינה עד שערוץ ההודעות פועל",testConfirmLine:"תישלח הודעת בדיקה אחת אמיתית בוואטסאפ מהחשבון הזה אל {target}. עד 5 בדיקות בשעה לכל חשבון.",testQueued:"הבדיקה נשלחה לתור",channels:"ערוצים",ch_whatsapp:"וואטסאפ",ch_whatsapp_sub:"הערוץ הראשי לספקים ולאנשי קשר",ch_email:'דוא"ל',ch_email_sub:"גיבוי כשהערוץ מנותק",ch_inapp:"באפליקציה",ch_inapp_sub:"משתמשי המערכת",ch_sms:"SMS",ch_sms_sub:"בקרוב",cs_active:"פעיל",cs_down:"מנותק",cs_not_configured:"לא מוגדר",cs_idle:"לא בשימוש",cs_soon:"בקרוב",save:"שמירה",discard:"ביטול שינויים",dirty:"לא נשמר",saved:"נשמר",readOnly:"צפייה בלבד",savedMeanwhile:"מישהו אחר שמר בינתיים. בדקו מה השתנה ושמרו שוב.",yes:"כן",no:"לא",st_exists:"קיים",st_removed:"הוסר",confirmTitle:"הודעות ממתינות",confirmLine:"{n} הודעות ממתינות יישלחו מהחשבון החדש",confirmSave:"שמירה",err_manual_equals_discovered:"המזהה הזה הוא של חשבון שכבר נמצא - בחרו אותו מהרשימה",err_manual_value_invalid:"מזהה לא תקין",err_pacing_out_of_range:"ערך מחוץ לטווח",err_pacing_day_below_hour:"המכסה ביממה קטנה מהמכסה בשעה"},We=z("en","i18n/messaging-accounts","en");function Tt(){return ae(["en"])}function i(e,t){const s=(Tt()==="en"?We[e]:void 0)??Re[e]??e;return se(s,t)}te("i18n/messaging-accounts",{he:Re,en:We});function S(e){const t={};for(const{key:s,pacing:a,...n}of e.accounts){for(const[o,l]of Object.entries(n))t[`acc|${s}|${o}`]=l;for(const[o,l]of Object.entries(a))t[`acc|${s}|pacing.${o}`]=l}for(const[s,a]of Object.entries(e.uses))t[`use|${s}`]=a;return t}function we(e,t){const[s,a]=[new Map,{}];for(const[o,l]of Object.entries(e)){const[p,b,u]=o.split("|");if(p==="use")a[b]=l??null;else if(e[`acc|${b}|kind`]!==void 0&&l!==void 0){const g=s.get(b)??{key:b,pacing:{}};s.set(b,u.startsWith("pacing.")?{...g,pacing:{...g.pacing,[u.slice(7)]:l}}:{...g,[u]:l})}}const n=o=>{const l=t.accounts.findIndex(p=>p.key===o.key);return l<0?t.accounts.length:l};return{accounts:[...s.values()].sort((o,l)=>n(o)-n(l)),uses:a}}const be=(e,t)=>e.set({...Object.fromEntries(Object.keys(e.draft).filter(s=>s.startsWith("acc|")).map(s=>[s,void 0])),...S(t)}),je=(...e)=>Object.fromEntries([...new Set(e.flatMap(t=>Object.keys(t)))].map(t=>[t,{of:[t]}])),Ct=e=>new Se(je(S(e)),S(e));function zt(e,...t){const s=new Se(je(e.base,e.draft,...t.map(S)),e.base);return Object.assign(s,{draft:e.draft,mine:e.mine,theirs:e.theirs,both:e.both})}const K="@dept:",Ie=["min_gap_s","jitter_s","per_hour","per_day","per_recipient_hour","per_recipient_danger_hour","hold_when_down_min"],At=/^[A-Za-z0-9_\-.:@+]{1,64}$/,H=40;function F(e){return{accounts:e.accounts.filter(t=>!t.removed).map(t=>({key:t.key,kind:t.kind,label:t.label_set?t.label:"",shared_outside:t.shared_outside,pacing:{...t.pacing},...t.kind==="manual"?{account:t.account??"",status_entity_id:t.status_entity_id??null}:{}})),uses:{...e.mapping}}}function ve(e,t){const[s,a]=[S(F(e)),S(t)];return Object.keys({...s,...a}).some(n=>!Je(s[n],a[n]))}function Dt(e,t,s=!1){const a=t.accounts.map(o=>{const l={key:o.key,kind:o.kind,label:o.label.trim(),shared_outside:o.shared_outside,pacing:{...o.pacing}};return o.kind==="manual"&&(l.account=(o.account??"").trim(),l.status_entity_id=o.status_entity_id?.trim()||null),l}),n={};for(const[o,l]of Object.entries(t.uses))n[o]=l||null;return{revision:e.revision,accounts:a,uses:n,...s?{confirm_queued:!0}:{}}}function Mt(e,t=Math.random){const s="abcdefghijklmnopqrstuvwxyz0123456789";for(;;){let a="";for(let o=0;o<8;o++)a+=s[Math.floor(t()*s.length)%s.length];const n=`manual:${a}`;if(!e.accounts.some(o=>o.key===n))return n}}function Rt(e,t){const s=e.trim();return At.test(s)?t.accounts.some(a=>a.kind==="discovered"&&a.key===`entry:${s}`)?"manual_equals_discovered":null:"manual_value_invalid"}function Wt(e,t){for(const s of Ie){const[a,n]=e.pacing_ranges[s];if(!Number.isInteger(t[s])||t[s]<a||t[s]>n)return{field:s,code:"pacing_out_of_range"}}return t.per_day<t.per_hour?{field:"per_day",code:"pacing_day_below_hour"}:null}function Y(e,t){return Object.entries(e.uses).filter(([,s])=>s===t).map(([s])=>s)}function L(e,t){return t?e.accounts.find(s=>s.key===t):void 0}function j(e,t,s){const a=t.accounts.find(o=>o.key===s);if(a?.label.trim())return a.label.trim();const n=L(e,s);return n&&!n.label_set||n?.kind==="discovered"?n.label:i("manualTag")}function Le(e){return i(`st_${e}`)}function _e(e,t,s,a=!1){const n=a?{value:"",label:i("deptDefault")}:s.inherits?{value:"",label:i("same",{use:s.inherits_label??s.inherits})}:{value:"",label:i("none")},o=new Set(t.accounts.map(u=>u.key)),l=[...t.accounts.map(u=>u.key),...e.accounts.filter(u=>!o.has(u.key)&&!u.removed).map(u=>u.key)],p=u=>u.startsWith("entry:")?0:1,b=l.sort((u,g)=>p(u)-p(g)).map(u=>{const g=L(e,u),f=[j(e,t,u)];return g?.last4&&!f[0].includes(g.last4)&&f.push(`····${g.last4}`),g&&g.state!=="connected"&&f.push(Le(g.state)),{value:u,label:f.join(" · ")}});return[n,...b]}function $e(e,t,s){return e.warnings.filter(a=>a.use===t&&(a.department_id??null)===s)}function ye(e,t){const s=new Set;return e.warnings.filter(a=>{if(a.account_key!==t||!(a.code==="shared_module"||a.code==="shared_outside"||a.code==="maybe_same_number"))return!1;const n=`${a.code}:${a.module??""}`;return s.has(n)?!1:(s.add(n),!0)})}function ke(e,t){return e.code==="account_down"?i(e.state==="missing"?"w_down_missing":e.state==="unknown"?"w_down_unknown":"w_down_disconnected"):e.code==="shared_module"?i("w_shared_module",{module:t[e.module??""]??e.module??""}):i(`w_${e.code}`)}function jt(e,t){return t.map(s=>{const[a,n]=s.split(K),o=e.uses.find(p=>p.key===a);if(!o)return"";const l=n?o.departments?.find(p=>p.id===n)?.name:"";return l?`${o.label} · ${l}`:o.label}).filter(Boolean).join(", ")}function It(e){return e==="connected"?"ok":e==="unknown"?"mute":"bad"}var Lt=Object.defineProperty,Pt=Object.getOwnPropertyDescriptor,$=(e,t,s,a)=>{for(var n=a>1?void 0:a?Pt(t,s):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(n=(a?l(t,s,n):l(n))||n);return a&&n&&Lt(t,s,n),n};let v=class extends ie{constructor(){super(...arguments),this.bubbleSkin=new Fe(this),this.view=null,this.shared=null,this.draft=null,this.selected="",this.busy=!1,this.error="",this.ok="",this.loadState="loading",this.manualOpen=!1,this.manual={label:"",value:"",entity:""},this.confirm=null,this.openDepts={},this.pacingOpen=!1,this.testTarget="",this.testConfirm=!1,this.fieldErrors={},this.okTimer=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.okTimer)}say(e){this.ok=e,this.error="",window.clearTimeout(this.okTimer),this.okTimer=window.setTimeout(()=>this.ok="",3e3)}take(e){this.view=e,this.draft=F(e),this.shared=Ct(this.draft),this.fieldErrors={},(!this.selected||!e.accounts.some(t=>t.key===this.selected))&&(this.selected=e.accounts[0]?.key??""),this.loadState="ready"}follow(e,t){if(!this.shared||!this.draft)return this.take(e);const s=F(e),a=zt(this.shared,this.draft,s);be(a,this.draft),t?a.saved(t,S(s)):a.moved(S(s)),this.shared=a,this.view=e,this.draft=we(a.draft,s),this.fieldErrors={},!this.draft.accounts.some(n=>n.key===this.selected)&&!e.accounts.some(n=>n.key===this.selected)&&(this.selected=e.accounts[0]?.key??"")}willUpdate(e){e.has("draft")&&this.draft&&this.shared&&be(this.shared,this.draft)}choose(e){!this.shared||!this.view||(this.shared.choose(e.key,e.whose),this.draft=we(this.shared.draft,F(this.view)))}fieldLabel(e){const[t,s,a]=e.split("|");if(t==="use"){const[o,l]=s.split(K),p=this.view.uses.find(b=>b.key===o);return[p?.label??o,l&&(p?.departments?.find(b=>b.id===l)?.name??l)].filter(Boolean).join(" · ")}const n={label:"labelField",shared_outside:"sharedOutside",account:"manualValue",status_entity_id:"manualStatus",kind:"manualTitle"};return`${j(this.view,this.draft,s)} · ${i(a.startsWith("pacing.")?`p_${a.slice(7)}`:n[a]??"selected")}`}fieldText(e,t){return e.startsWith("use|")?t?j(this.view,this.draft,String(t)):i("none"):typeof t=="boolean"?i(t?"yes":"no"):e.endsWith("|kind")?i(t?"st_exists":"st_removed"):String(t??"")}conflict(){const e=this.shared;if(!e)return d;const t=new Set(e.theirs.filter(a=>a.endsWith("|kind")).map(a=>a.split("|")[1])),s=e.theirs.filter(a=>a.startsWith("use|")||a.endsWith("|kind")||!t.has(a.split("|")[1]));return r`<sw-edit-conflict ?disabled=${this.busy} .theirs=${s.map(a=>({label:this.fieldLabel(a),now:this.fieldText(a,e.base[a])}))}
      .both=${e.both.map(a=>({key:a,label:this.fieldLabel(a),mine:this.fieldText(a,e.mine[a]),now:this.fieldText(a,e.base[a])}))}
      @choose=${a=>this.choose(a.detail)}></sw-edit-conflict>`}async load(){try{this.take(await R().view())}catch(e){this.loadState=e instanceof D&&e.status===403?"forbidden":"error",this.error=this.loadState==="error"?E(e):""}}get editable(){return!!this.view?.can_manage}setAccount(e,t){this.draft&&(this.draft={...this.draft,accounts:this.draft.accounts.map(s=>s.key===e?{...s,...t}:s)})}setUse(e,t){this.draft&&(this.draft={...this.draft,uses:{...this.draft.uses,[e]:t||null}})}ensureDraftAccount(e){if(!this.draft||!this.view||this.draft.accounts.some(s=>s.key===e))return;const t=L(this.view,e);t&&(this.draft={...this.draft,accounts:[...this.draft.accounts,{key:e,kind:t.kind,label:"",shared_outside:!1,pacing:{...t.pacing}}]})}async save(e=!1){if(!(!this.view||!this.draft||this.busy||this.shared?.both.length)){for(const t of this.draft.accounts){const s=Wt(this.view,t.pacing);if(s){this.selected=t.key,this.pacingOpen=!0,this.fieldErrors={[`pacing.${s.field}`]:i(`err_${s.code}`)};return}}this.busy=!0;try{const t=S(this.draft);this.follow(await R().save(Dt(this.view,this.draft,e)),t),this.confirm=null,this.say(i("saved"))}catch(t){if(t instanceof D&&t.code==="queued_messages")this.confirm=t.body.details?.moves??[];else if(t instanceof D&&t.code==="validation"){const s=qe(t);this.fieldErrors=Object.fromEntries(s.map(a=>[a.field,i(`err_${a.code}`)])),this.error=E(t)}else if(this.error=E(t),t instanceof D&&t.status===409){this.confirm=null,t.code==="settings_stale"&&(this.error=i("savedMeanwhile"));const s=await R().view().catch(()=>null);s&&this.follow(s)}}finally{this.busy=!1}}}async refresh(){if(!this.busy){this.busy=!0;try{const e=this.view&&this.draft&&ve(this.view,this.draft),t=await R().refresh();e?this.follow(t):this.take(t),this.say(i("refreshed"))}catch(e){this.error=E(e)}finally{this.busy=!1}}}addManual(){if(!this.view||!this.draft)return;const e=Rt(this.manual.value,this.view);if(e){this.fieldErrors={manual:i(`err_${e}`)};return}const t=Mt(this.draft),s=this.manual.entity.trim();this.draft={...this.draft,accounts:[...this.draft.accounts,{key:t,kind:"manual",label:this.manual.label.trim().slice(0,H),shared_outside:!1,pacing:{...this.view.pacing_default},account:this.manual.value.trim(),status_entity_id:s||null}]},this.selected=t,this.manualOpen=!1,this.manual={label:"",value:"",entity:""},this.fieldErrors={}}select(e){this.selected=e,this.pacingOpen=!1,typeof window<"u"&&window.innerWidth<1024&&this.updateComplete.then(()=>this.renderRoot.querySelector('[data-card="selected"]')?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}))}removeAccount(e){!this.draft||Y(this.draft,e).length||(this.draft={...this.draft,accounts:this.draft.accounts.filter(t=>t.key!==e)},this.selected=this.draft.accounts[0]?.key??"")}async test(){if(!(!this.selected||this.busy)){this.busy=!0;try{await R().test(this.selected,this.testTarget),this.testTarget="",this.say(i("testQueued"))}catch(e){this.error=E(e)}finally{this.busy=!1}}}chip(e){return r`<span class=${`tag ${It(e)}`} data-state=${e}>${Le(e)}</span>`}warnChips(e){if(!this.view||!e.length)return d;const t=this.view.modules;return r`<div class="warnline">${e.map(s=>r`<span class=${`tag ${s.severity==="red"?"bad":s.severity==="amber"?"warn":"mute"}`} data-warning=${s.code}><sw-icon name="warning" size="14"></sw-icon>${ke(s,t)}</span>`)}</div>`}accountRow(e){const t=this.view,s=this.draft,a=L(t,e),n=a?.state??"unknown",o=Y(s,e),l=s.accounts.find(u=>u.key===e)?.pacing.per_day??a?.pacing.per_day??0,p=ye(t,e).some(u=>u.code!=="maybe_same_number")||s.accounts.find(u=>u.key===e)?.shared_outside,b=[o.length?i("usedBy",{uses:jt(t,o)}):i("unused"),i("sends",{n:a?.sends_24h??0,cap:l})].join(" · ");return r`<button type="button" class="acc" aria-pressed=${String(this.selected===e)} data-account=${e} @click=${()=>this.select(e)}>
      <sw-icon name="signal" size="18"></sw-icon>
      <span class="nm"><b>${I(j(t,s,e))}${a?.last4?r` <span class="ltr muted">····${a.last4}</span>`:d}${a?.kind==="manual"||!a?r` <span class="tag mute">${i("manualTag")}</span>`:d}</b>
        <small>${b}</small></span>
      <span class="chips">${p?r`<span class="tag warn" data-shared><sw-icon name="warning" size="14"></sw-icon>${i("sharedChip")}</span>`:d}${this.chip(n)}</span>
    </button>`}useRow(e){const t=this.view,s=this.draft,a=s.uses[e.key]??"",n=e.inherits?i("inheritDefault"):i("installDefault"),o=e.departments??[],l=this.openDepts[e.key]??o.some(p=>!!s.uses[`${e.key}${K}${p.id}`]);return r`<div class="usegroup" data-use=${e.key}>
      <div class="row"><span class="lbl">${e.label}<span class="muted">${n}${e.queued?` · ${i("queued",{n:e.queued})}`:""}</span>${this.warnChips($e(t,e.key,null))}</span>
        <span class="ctl"><sw-field><select class="in" data-use-pick=${e.key} aria-label=${e.label} ?disabled=${!this.editable||this.busy} @change=${p=>this.setUse(e.key,p.target.value)}>
          ${_e(t,s,e).map(p=>r`<option value=${p.value} .selected=${p.value===a}>${p.label}</option>`)}
        </select></sw-field></span></div>
      ${e.per_department&&o.length?r`
        <button type="button" class="linkbtn depts" aria-expanded=${String(l)} data-depts-toggle=${e.key} @click=${()=>this.openDepts={...this.openDepts,[e.key]:!l}}><sw-icon name="chevronDown" size="14"></sw-icon>${i("deptsToggle",{n:o.length})}</button>
        ${l?o.map(p=>{const b=`${e.key}${K}${p.id}`,u=s.uses[b]??"";return r`<div class="row dept" data-dept-row=${p.id}><span class="lbl">${I(p.name)}<span class="muted">${i(u?"deptOwn":"deptDefault")}</span>${this.warnChips($e(t,e.key,p.id))}</span>
            <span class="ctl"><sw-field><select class="in" data-dept-pick=${b} aria-label=${p.name} ?disabled=${!this.editable||this.busy} @change=${g=>this.setUse(b,g.target.value)}>
              ${_e(t,s,e,!0).map(g=>r`<option value=${g.value} .selected=${g.value===u}>${g.label}</option>`)}
            </select></sw-field></span></div>`}):d}`:d}
    </div>`}accountsCard(){const e=this.view,t=this.draft,s=[...t.accounts.map(n=>n.key),...e.accounts.filter(n=>!n.removed&&!t.accounts.some(o=>o.key===n.key)).map(n=>n.key)],a=e.warnings.filter(n=>n.code==="required_unmapped");return r`<sw-card data-card="accounts">
      <div class="head"><h3 class="sr">${i("accounts")}</h3><strong>${i("accounts")}</strong><span class="tag">${i("source")}</span><span class="grow"></span>
        ${this.editable?r`<sw-button size="sm" icon="refresh" data-refresh ?disabled=${this.busy} @click=${()=>void this.refresh()}>${i("refresh")}</sw-button>`:d}</div>
      ${e.ws_connected?d:r`<div class="msg warn" data-ws-down><sw-icon name="offline" size="16"></sw-icon>${i("wsDown")}</div>`}
      ${a.length?r`<div class="msg err" data-required-unmapped><sw-icon name="warning" size="16"></sw-icon>${ke(a[0],e.modules)}</div>`:d}
      ${(e.waiting_alerts??[]).map(n=>r`<div class="msg warn" data-waiting-alerts><sw-icon name="warning" size="16"></sw-icon>${i("waitingAlerts",{n:n.alerts,number:n.number,time:ce(n.since)})}</div>`)}
      <div data-accounts>${s.length?B(s,n=>n,n=>this.accountRow(n)):r`<p class="muted" data-no-accounts>${i("noAccounts")}</p>`}</div>
      ${e.uses.length?B(e.uses,n=>n.key,n=>this.useRow(n)):r`<div class="usegroup"><span class="muted" data-no-uses>${i("noUses")}</span></div>`}
      <div class="usegroup"><div class="row"><span class="lbl">${i("manualRow")}<span class="muted">${i("manualSub")}</span></span>
        <sw-button size="sm" icon="plus" data-manual-add ?disabled=${!this.editable||this.busy} @click=${()=>{this.manualOpen=!0,this.fieldErrors={}}}>${i("manualAdd")}</sw-button></div></div>
    </sw-card>`}channelsCard(){const e=this.view,t=s=>s==="active"?"ok":s==="down"?"bad":"mute";return r`<sw-card heading=${i("channels")} data-card="channels">
      ${e.channels.map(s=>r`<div class=${`row ${s.state==="soon"?"disabled":""}`} data-channel=${s.key} aria-disabled=${s.state==="soon"?"true":"false"}>
        <span class="lbl">${i(`ch_${s.key}`)}<span class="muted">${i(`ch_${s.key}_sub`)}</span></span>
        <span class=${`tag ${t(s.state)}`} data-channel-state=${s.state}>${i(`cs_${s.state}`)}</span></div>`)}
    </sw-card>`}selectedCard(){const e=this.view,t=this.draft,s=this.selected,a=L(e,s),n=t.accounts.find(f=>f.key===s);if(!s||!a&&!n)return r`<sw-card heading=${i("selected")} data-card="selected"><p class="muted">${i("selectHint")}</p></sw-card>`;const o=n?.kind??a?.kind??"discovered",l=n?.pacing??a?.pacing??e.pacing_default,p=Y(t,s).length>0,b=this.editable&&(o==="manual"||(a?!a.in_mirror:!0)),u=this.editable&&!this.busy,g=this.fieldErrors;return r`<sw-card heading=${i("selected")} data-card="selected" data-selected=${s}>
      <div class="row"><span class="lbl">${I(j(e,t,s))}<span class="muted">${a?.last_send_at?i("lastSend",{time:ce(a.last_send_at)}):i("neverSent")}</span></span>${this.chip(a?.state??"unknown")}</div>
      ${this.warnChips(ye(e,s))}
      <div class="row stack"><label class="lbl" for="lbl">${i("labelField")}</label>
        <input id="lbl" class="in" maxlength=${H} data-label .value=${n?.label??""} placeholder=${a?.label??""} ?disabled=${!u}
          @input=${f=>{this.ensureDraftAccount(s),this.setAccount(s,{label:f.target.value})}} /></div>
      ${o==="manual"?r`
        <div class="row stack"><label class="lbl" for="mv">${i("manualValue")}<span class="muted">${i("manualValueSub")}</span></label>
          <input id="mv" class="in ltr" dir="ltr" maxlength="64" data-manual-value .value=${e.can_manage?n?.account??"":a?.last4?`····${a.last4}`:""} ?disabled=${!u}
            aria-invalid=${String(!!g["accounts.account"])} @input=${f=>this.setAccount(s,{account:f.target.value})} /></div>
        <div class="row stack"><label class="lbl" for="se">${i("manualStatus")}</label>
          <input id="se" class="in ltr" dir="ltr" maxlength="120" data-manual-status .value=${n?.status_entity_id??""} ?disabled=${!u}
            @input=${f=>this.setAccount(s,{status_entity_id:f.target.value||null})} /></div>`:d}
      <div class="row"><span class="lbl">${i("sharedOutside")}<span class="muted">${i("sharedOutsideSub")}</span></span>
        <sw-toggle label=${i("sharedOutside")} labelHidden data-shared-outside .checked=${n?.shared_outside??a?.shared_outside??!1} ?disabled=${!u}
          @change=${f=>{this.ensureDraftAccount(s),this.setAccount(s,{shared_outside:f.detail.checked})}}></sw-toggle></div>
      <div class="row stack"><span class="lbl">${i("pacing")}<span class="muted">${i("pacingSub")}</span></span>
        <button type="button" class="linkbtn" aria-expanded=${String(this.pacingOpen)} data-pacing-toggle @click=${()=>this.pacingOpen=!this.pacingOpen}>${i("pacingSummary",{hour:l.per_hour,day:l.per_day,gap:l.min_gap_s})}</button>
        ${this.pacingOpen?r`<div class="pace" data-pacing>${Ie.map(f=>r`<label>${i(`p_${f}`)}
          <input class="in num" type="number" inputmode="numeric" min=${e.pacing_ranges[f][0]} max=${e.pacing_ranges[f][1]} data-pace=${f} .value=${String(l[f])} ?disabled=${!u}
            aria-invalid=${String(!!g[`pacing.${f}`])} @input=${Pe=>{this.ensureDraftAccount(s),this.setAccount(s,{pacing:{...l,[f]:Number(Pe.target.value)}})}} />
          ${g[`pacing.${f}`]?r`<span class="field-error">${g[`pacing.${f}`]}</span>`:d}</label>`)}</div>`:d}</div>
      <div class="row stack"><span class="lbl">${i("testTitle")}${e.test_send.enabled?d:r`<span class="muted" data-test-off>${i("testOff")}</span>`}</span>
        <div class="actions"><input class="in ltr" dir="ltr" inputmode="tel" maxlength="20" data-test-target aria-label=${i("testTarget")} placeholder=${i("testTarget")} .value=${this.testTarget}
          ?disabled=${!e.test_send.enabled||!u} @input=${f=>this.testTarget=f.target.value} />
          <sw-button size="sm" data-test-send ?disabled=${!e.test_send.enabled||!u||!this.testTarget.trim()} @click=${()=>this.testConfirm=!0}>${i("testSend")}</sw-button></div></div>
      ${b?r`<div class="row"><span class="lbl">${p?r`<span class="muted">${i("removeInUse")}</span>`:d}</span>
        <sw-button size="sm" variant="danger" data-remove ?disabled=${p||this.busy} @click=${()=>this.removeAccount(s)}>${i("remove")}</sw-button></div>`:d}
    </sw-card>`}manualDialog(){const e=this.fieldErrors.manual??"";return r`<sw-dialog heading=${i("manualTitle")} .open=${this.manualOpen} data-manual-dialog @close=${()=>this.manualOpen=!1}>
      <div class="form">
        <label>${i("labelField")}<input class="in" maxlength=${H} data-manual-label .value=${this.manual.label} @input=${t=>this.manual={...this.manual,label:t.target.value}} /></label>
        <label>${i("manualValue")}<span class="muted">${i("manualValueSub")}</span><input class="in ltr" dir="ltr" maxlength="64" data-manual-new-value aria-invalid=${String(!!e)} .value=${this.manual.value} @input=${t=>{this.manual={...this.manual,value:t.target.value},this.fieldErrors={}}} />
          ${e?r`<span class="field-error" data-manual-error>${e}</span>`:d}</label>
        <label>${i("manualStatus")}<input class="in ltr" dir="ltr" maxlength="120" data-manual-new-status .value=${this.manual.entity} @input=${t=>this.manual={...this.manual,entity:t.target.value}} /></label>
      </div>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.manualOpen=!1}>${i("cancel")}</sw-button>
      <sw-button slot="footer" variant="primary" data-manual-ok ?disabled=${!this.manual.value.trim()} @click=${()=>this.addManual()}>${i("add")}</sw-button>
    </sw-dialog>`}testDialog(){return r`<sw-dialog heading=${i("testTitle")} .open=${this.testConfirm} data-test-dialog @close=${()=>this.testConfirm=!1}>
      <p>${i("testConfirmLine",{target:this.testTarget.trim()})}</p>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.testConfirm=!1}>${i("cancel")}</sw-button>
      <sw-button slot="footer" variant="primary" data-test-confirm ?disabled=${this.busy} @click=${()=>{this.testConfirm=!1,this.test()}}>${i("testSend")}</sw-button>
    </sw-dialog>`}confirmDialog(){const e=(this.confirm??[]).reduce((t,s)=>t+s.count,0);return r`<sw-dialog heading=${i("confirmTitle")} .open=${!!this.confirm} data-confirm-dialog @close=${()=>this.confirm=null}>
      <p data-confirm-count=${e}>${i("confirmLine",{n:e})}</p>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.confirm=null}>${i("cancel")}</sw-button>
      <sw-button slot="footer" variant="primary" data-confirm-save ?disabled=${this.busy} @click=${()=>void this.save(!0)}>${i("confirmSave")}</sw-button>
    </sw-dialog>`}render(){const e=i("title");if(this.loadState==="loading")return r`<sw-page crumbs=${J("הגדרות")} heading=${e}><sw-state-panel state="loading"></sw-state-panel></sw-page>`;if(this.loadState!=="ready"||!this.view||!this.draft)return r`<sw-page crumbs=${J("הגדרות")} heading=${e} data-messaging-accounts data-state=${this.loadState}>
        <sw-state-panel icon="mail" state=${this.loadState==="forbidden"?"forbidden":"error"} heading=${this.loadState==="forbidden"?i("forbidden"):this.error} actionLabel=${i("retry")} @action=${()=>void this.load()}></sw-state-panel></sw-page>`;const t=ve(this.view,this.draft);return r`<sw-page crumbs=${J("הגדרות")} heading=${e} subheading=${i("sub")} data-messaging-accounts data-state="ready">
      ${this.error?r`<div class="msg err" role="alert" data-error>${this.error}</div>`:d}
      ${this.editable?this.conflict():d}
      ${this.ok?r`<div class="msg ok" role="status" data-ok>${this.ok}</div>`:d}
      <div class="cols">
        <div class="col">${this.accountsCard()}${this.channelsCard()}</div>
        <div class="col">${this.selectedCard()}<messaging-pacing-card .labels=${Object.fromEntries(this.view.accounts.map(s=>[s.key,s.label]))}></messaging-pacing-card><messaging-policy-card></messaging-policy-card></div>
      </div>
      ${this.editable?r`<div class="savebar" data-savebar>
        <span class=${t?"dirty":"muted"}>${t?i("dirty"):""}</span><span class="grow"></span>
        <sw-button size="sm" variant="ghost" data-discard ?disabled=${!t||this.busy} @click=${()=>this.view&&this.take(this.view)}>${i("discard")}</sw-button>
        <sw-button size="sm" variant="primary" data-save ?disabled=${!t||this.busy||!!this.shared?.both.length} @click=${()=>void this.save()}>${i("save")}</sw-button>
      </div>`:r`<p class="muted" data-read-only>${i("readOnly")}</p>`}
      ${this.manualDialog()}${this.confirmDialog()}${this.testDialog()}
    </sw-page>`}};v.styles=[oe,ne`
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
  `,Be];$([m()],v.prototype,"view",2);$([m()],v.prototype,"draft",2);$([m()],v.prototype,"selected",2);$([m()],v.prototype,"busy",2);$([m()],v.prototype,"error",2);$([m()],v.prototype,"ok",2);$([m()],v.prototype,"loadState",2);$([m()],v.prototype,"manualOpen",2);$([m()],v.prototype,"manual",2);$([m()],v.prototype,"confirm",2);$([m()],v.prototype,"openDepts",2);$([m()],v.prototype,"pacingOpen",2);$([m()],v.prototype,"testTarget",2);$([m()],v.prototype,"testConfirm",2);$([m()],v.prototype,"fieldErrors",2);v=$([re("system-messaging-accounts")],v);export{v as SystemMessagingAccounts};
