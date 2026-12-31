import{b4 as M,b6 as Le,n as j,o as d,a as O,z as g,A as o,b as r,c as ge,q as E,b0 as Dt,b2 as jt,a$ as At,b1 as Bt,dR as Yt,s0 as Qt,s1 as es,fm as ke,ap as _e,cz as ts,E as $,es as Ie,dE as ze,as as dt,aU as ss,T as N,aq as ue,bJ as as,b3 as f,N as xe,jk as ct,pn as is,pq as rs,J as V,hf as Te,cd as Lt,u as tt,cW as ie,b5 as ns,a_ as st,R as Je,js as os,ek as at,dH as ls,bR as Mt,K as ds,j5 as pt,lj as ht,f as cs,w0 as ps,yn as hs,yo as us,yp as vs,yq as ut,yr as fs}from"./index-BnthiMMC.js";import"./system-doors-CZyyzh3M.js";import{fmtWhen as Vt}from"./access-CUutyosd.js";import{t as m}from"./wiskey-DKBY29a5.js";import{s as ms,e as bs}from"./confirm-words-Dd8AxiDE.js";import{l as Xe}from"./live-CHWCI2eL.js";import"./sw-chip-Dkiferwr.js";import{s as Me}from"./settings-BDbeaH51.js";import{b as Ft}from"./bubble-chrome-BfsheCNE.js";import{R as gs}from"./read-back-XM9W5SwR.js";import{n as We,k as ws,l as Ue,m as $s,p as ys}from"./nvr-BzyzSIpm.js";import{t as l}from"./system-b-C12QyTGR.js";import{c as Ye}from"./confirm-dialog-B0gvD0cK.js";import"./nvr-connection-form-DSrGL9m0.js";import{p as ks,q as xs,t as _s,i as we,u as zs,v as Qe,A as vt,w as Cs,c as Rs,x as Ss,y as De,z as Os,B as Wt,C as Es,D as Ns,E as Ps,F as Ts,G as Is,H as ft,I as Ds,J as js,K as As,L as Bs,M as Ls,S as Ms,N as mt,O as Vs,P as Fs,Q as bt,R as gt,T as Ws,U as Us,V as Ke,W as Ks,X as qs,Y as Hs,a as qe,h as Gs,Z as wt,b as $t,_ as Zs,$ as Js,a0 as Xs,a1 as Ys,a2 as yt}from"./frigate-control-CjwmLfQK.js";import{f as u}from"./frigate-text-CKFh4IHr.js";import{T as Ce}from"./toast-controller-BPX0Tkjm.js";import{v as Qs}from"./frigate-ql1Kd_tZ.js";import{l as ea,u as kt,S as ta}from"./recorders-BweYf0iG.js";import{i as Ee,c as sa,s as aa,j as ia,b as ra,d as na,r as oa,e as la,f as da,a as ca,g as pa,h as ha,u as ua}from"./recorder-reboot-logic-DTg2ZQYI.js";import"./sw-table-FeDS225e.js";import{r as va,a as fa,b as h,c as Ut,A as xt,d as ma,e as ba,s as ga,f as wa,h as He,i as _t,j as zt,k as $a,l as ya,m as ka}from"./bridge-key-1r59x_4U.js";import{m as xa,t as _a}from"./deep-links-CjoA5nCT.js";import{t as za}from"./wiskey-technical-BxXFNHHu.js";import{l as Ca}from"./load-state-ssunqIN9.js";import"./sw-logo-art-PLtEZJxU.js";import"./saved-value-Bh_QIoqe.js";import"./system-a-BarBllek.js";import"./door-path-logic-DEwu44dI.js";import"./lock-reason-scOxNNj7.js";import"./nvr-h264-preset-DGstRXtq.js";import"./media-KPRejcfV.js";import"./recorder-push-apply-D40QmCsL.js";import"./system-admin-CruOVBmz.js";import"./architect-request-DGudaYuK.js";import"./nvr-push-setup-logic-B79Y54hZ.js";import"./load-state-logic-BQY85pC8.js";const Ra=()=>M("wiskey/relay-map"),Sa=(e,t,s,i)=>Le(`wiskey/relay-map/${encodeURIComponent(e)}`,{expected_revision:t,rows:s,confirmed:!0,...i?{confirm_text:i}:{}}),Oa=e=>M(`wiskey/relay-map/inventory/${encodeURIComponent(e)}`),it="off";function je(e,t){const s=e.relays.find(i=>i.physical_index===t);return s?.name?`${m("ממסר פיזי {n}",{n:t})} · ${s.name}`:m("ממסר פיזי {n}",{n:t})}function Ea(e){return[{value:it,label:m("מושבת")},...e.relays.map(t=>({value:String(t.physical_index),label:je(e,t.physical_index)}))]}function Na(e){const t=Number(e);return e!==it&&Number.isInteger(t)&&t>=1?t:null}function rt(e){const t={};for(const s of e.rows)t[s.api_relay]=s.active?s.physical_relay:null;return t}function Pa(e){return Object.keys(e).map(Number).sort((t,s)=>t-s).map(t=>({api_relay:t,physical_relay:e[t]??null}))}function Ve(e,t){const s=rt(e),i=new Set;for(const c of Object.keys(s).map(Number)){const y=s[c]??null,A=t[c]??null;y!==A&&(y!==null&&i.add(y),A!==null&&i.add(A))}const a=Object.values(t).filter(c=>c!==null),n=[...new Set(a.filter((c,y)=>a.indexOf(c)!==y))].sort((c,y)=>c-y),p=[...i].sort((c,y)=>c-y);return{changed:p.length>0,affected:p,automated:p.filter(c=>e.automated_relays.includes(c)),duplicate:n}}function Ta(e,t,s){const i=Ve(e,t);return s&&e.in_copy&&i.changed&&i.duplicate.length===0}function Ct(e,t){return Ve(e,t).automated.length>0}function Ia(e){if(!e.in_copy)return{tone:"stale",text:m("התחנה אינה מופיעה כעת ב-WisKey")};if(e.revision===0)return{tone:"unknown",text:m("לא אושר - חירום ואוטומציות דרך WisKey ייחסמו")};const t=new Set(Object.values(rt(e)).filter(i=>i!==null)),s=e.relays.map(i=>i.physical_index).filter(i=>!t.has(i));return s.length?{tone:"stale",text:`${m("חלקי")} · ${m("מהדורה {n}",{n:e.revision})} · ${m("{relays} לא ממופה",{relays:s.map(i=>m("ממסר פיזי {n}",{n:i})).join(", ")})}`}:{tone:"live",text:`${m("מאושר")} · ${m("מהדורה {n}",{n:e.revision})}`}}function Da(e,t){return e.approved_at?`${m("אושר בידי {name}",{name:e.approved_by??m("משתמש לא ידוע")})} · ${t(e.approved_at)}`:m("טרם אושר")}function ja(e,t){const s=Ve(e,t),i=s.affected.map(n=>je(e,n)).join(", "),a=s.automated.length?` ${m("לדלתות {doors} יש אוטומציה - היא תפעל לפי המיפוי החדש.",{doors:s.automated.map(n=>je(e,n)).join(", ")})}`:"";return`${m("לאשר את מיפוי הממסרים של {name}? השינוי נוגע ל{doors}.",{name:e.name,doors:i})}${a} ${m("שום פקודה לא נשלחת לתחנה.")}`}function Aa(e){const t=e.data;if(e.state!=="ready"||!t)return{lines:[],message:Ba(e)};const s=t.api_outputs,i=s.count===null||s.evidence!=="device_capability_at_load"?m("לא נצפו"):`${s.ids.map(n=>m("ממסר API {n}",{n})).join(", ")} · ${m("לפי יכולת העמדה בטעינה")}`,a=t.configured_mapping.length?`${t.configured_mapping.map(n=>`${m("ממסר פיזי {n}",{n:n.physical_index})} ← ${m("ממסר API {n}",{n:n.api_id})}`).join(", ")} · ${m("הגדרה שמורה, לא מדידה")}`:m("לא נשמר מיפוי");return{message:null,lines:[{key:"outputs",label:m("יציאות API שהעמדה דיווחה"),value:i,unknown:s.count===null},{key:"saved",label:m("מיפוי שמור ב-WisKey"),value:a,unknown:!1},{key:"count",label:m("מספר ממסרים פיזיים"),value:t.physical_relay_count===null?m("לא ידוע"):String(t.physical_relay_count),unknown:t.physical_relay_count===null},{key:"roles",label:m("תפקיד הממסרים (דלת / שער)"),value:m("לא ידוע"),unknown:!0},{key:"test",label:m("בדיקת ממסר בלי להפעיל"),value:m("לא נתמכת ב-WisKey"),unknown:!1}]}}function Ba(e){switch(e.state){case"unsupported":return m("גרסת WisKey המותקנת אינה מציעה את הקריאה הזו - לא נשלח דבר.");case"forbidden":return m("WisKey סירב לקריאה.");case"unavailable":return e.reason==="station_unloaded"?m("העמדה אינה טעונה כרגע ב-WisKey."):m("WisKey אינו זמין כרגע.");case"busy":return m("WisKey עסוק כרגע. אפשר לנסות שוב בעוד רגע.");default:return e.reason==="contract_mismatch"?m("תשובת WisKey אינה תואמת את החוזה ולכן אינה מוצגת."):m("הקריאה מ-WisKey נכשלה.")}}var La=Object.defineProperty,Ma=Object.getOwnPropertyDescriptor,me=(e,t,s,i)=>{for(var a=i>1?void 0:i?Ma(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&La(t,s,a),a};let re=class extends O{constructor(){super(...arguments),this.map=null,this.error="",this.busy=!1,this.drafts={},this.pending=null,this.word="",this.inventory={}}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.map=await Ra(),this.drafts={},this.error=""}catch(e){this.error=g(e)}}async toggleInventory(e){if(this.inventory[e.id]&&this.inventory[e.id]!=="loading"){const{[e.id]:t,...s}=this.inventory;this.inventory=s;return}if(this.inventory[e.id]!=="loading"){this.inventory={...this.inventory,[e.id]:"loading"};try{const t=await Oa(e.id);this.inventory={...this.inventory,[e.id]:t}}catch(t){this.inventory={...this.inventory,[e.id]:{error:g(t)}}}}}inventoryBlock(e){const t=this.inventory[e.id];if(!t)return o;if(t==="loading")return r`<div class="sub" data-relay-inventory="loading">${m("קורא מ-WisKey…")}</div>`;if("error"in t)return r`<div class="err" role="alert" data-relay-inventory="error">${t.error}</div>`;const s=Aa(t);return s.message?r`<div class="sub" data-relay-inventory=${t.state}>${s.message}</div>`:r`<dl class="inv" data-relay-inventory="ready">
      ${s.lines.map(i=>r`<dt>${i.label}</dt><dd data-relay-inventory-line=${i.key} data-unknown=${i.unknown?"true":o}>${i.value}</dd>`)}
      <dd class="note">${m("יציאות API אינן ממסרים פיזיים. המיפוי שאושר כאן הוא אישור, לא מדידה, ואינו משתנה מהקריאה.")}</dd>
    </dl>`}draft(e){return this.drafts[e.id]??rt(e)}pick(e,t,s){this.drafts={...this.drafts,[e.id]:{...this.draft(e),[t]:Na(s)}}}ask(e){this.word="",this.pending=e}async approve(){const e=this.pending;if(!e)return;const t=this.draft(e);this.busy=!0;try{await Sa(e.id,e.revision,Pa(t),Ct(e,t)?this.word.trim():void 0),this.pending=null,await this.load()}catch(s){const i=g(s);this.pending=null,s instanceof ge&&s.status===409&&await this.load(),this.error=i}finally{this.busy=!1}}stationBlock(e,t){const s=this.draft(t),i=Ia(t),a=Ve(t,s),n=e.can_edit&&t.in_copy,p=Ea(t);return r`<div class="station" data-relay-map-station=${t.name}>
      <div class="head">
        <div class="who"><span class="name">${t.name||m("תחנה ללא שם")}</span><span class="sub">${Da(t,Vt)}</span></div>
        <sw-badge kind=${i.tone} label=${i.text}></sw-badge>
      </div>
      <div class="rows">
        ${t.rows.map(c=>{const y=s[c.api_relay]??null;return r`<label data-relay-map-row=${c.api_relay}>
            <span>${m("ממסר API {n}",{n:c.api_relay})}</span>
            <sw-dropdown label=${`${t.name}: ${m("ממסר API {n}",{n:c.api_relay})}`} data-relay-map-pick=${c.api_relay} .value=${y===null?it:String(y)}
              .items=${p.map(A=>({id:A.value,label:A.label}))} ?inert=${!n||this.busy} aria-disabled=${!n||this.busy?"true":o} style=${!n||this.busy?"opacity: var(--sw-disabled-opacity)":""}
              @change=${A=>this.pick(t,c.api_relay,A.detail.id)}></sw-dropdown>
          </label>`})}
      </div>
      ${t.in_copy?r`<div class="actions">
            <sw-button size="sm" variant="ghost" data-relay-inventory-toggle aria-expanded=${this.inventory[t.id]?"true":"false"} ?disabled=${this.inventory[t.id]==="loading"}
              @click=${()=>this.toggleInventory(t)}>${this.inventory[t.id]?m("הסתרת מה ש-WisKey יודע"):m("מה WisKey יודע על הממסרים")}</sw-button>
          </div>`:o}
      ${this.inventoryBlock(t)}
      ${t.automated_relays.length?r`<div class="sub" data-relay-map-automated>${m("יש אוטומציה על {relays}",{relays:t.automated_relays.map(c=>je(t,c)).join(", ")})}</div>`:o}
      ${a.duplicate.length?r`<div class="err" role="alert">${m("כל ממסר פיזי יכול להיות משויך לממסר API אחד בלבד.")}</div>`:o}
      ${n&&a.changed?r`<div class="actions">
            <sw-button size="sm" variant="primary" data-relay-map-approve ?disabled=${this.busy||!Ta(t,s,e.can_edit)} @click=${()=>this.ask(t)}>${m("אישור מיפוי")}</sw-button>
            <sw-button size="sm" variant="ghost" data-relay-map-reset ?disabled=${this.busy} @click=${()=>{const{[t.id]:c,...y}=this.drafts;this.drafts=y}}>${m("ביטול שינויים")}</sw-button>
          </div>`:o}
    </div>`}dialog(e,t){const s=this.draft(t),i=Ct(t,s),a=!i||ms(e.confirm_word,this.word),n=bs(e.confirm_word);return r`<sw-dialog open heading=${m("מיפוי ממסרים")} data-relay-map-confirm @close=${()=>{this.pending=null}}>
      <p>${ja(t,s)}</p>
      ${i?r`<div class="word">
            <span class="warn">${m('כדי לאשר יש להקליד "{word}"',{word:n})}</span>
            <input data-relay-map-word aria-label=${m("להקליד {word}",{word:n})} .value=${this.word} @input=${p=>this.word=p.target.value} />
          </div>`:o}
      <sw-button slot="footer" variant="ghost" @click=${()=>{this.pending=null}}>${m("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" data-relay-map-ok ?disabled=${this.busy||!a} @click=${()=>this.approve()}>${m("אישור")}</sw-button>
    </sw-dialog>`}render(){if(this.error&&!this.map)return r`<sw-state-panel state="error" hint=${this.error} actionLabel=${m("נסה שוב")} @action=${()=>this.load()}></sw-state-panel>`;if(!this.map)return r`<sw-state-panel state="loading"></sw-state-panel>`;const e=this.map,t=e.can_edit?`${m("לכל תחנה: איזה ממסר פיזי (דלת) כל ממסר API מפעיל")} · ${m("חירום ואוטומציות דרך WisKey פועלים רק על מיפוי מאושר")} · ${m("לא נשלחת פקודה לתחנה")}`:`${m("לצפייה בלבד")} · ${m("שינוי המיפוי שמור למנהל המערכת")}`;return r`<sw-card heading=${m("מיפוי ממסרים")} subheading=${t} data-relay-map-card>
      ${this.error?r`<div class="err" role="alert">${this.error}</div>`:o}
      ${e.stations.length?e.stations.map(s=>this.stationBlock(e,s)):r`<sw-state-panel icon="door" state="empty" heading=${m("אין תחנות")} hint=${e.has_copy?m("WisKey לא מסר תחנות."):m("נתוני WisKey אינם זמינים כרגע.")}></sw-state-panel>`}
      ${this.pending?this.dialog(e,this.pending):o}
    </sw-card>`}};re.styles=j`
    :host {
      display: block;
      margin-block-start: var(--sw-s-3);
    }
    .station {
      padding: var(--sw-s-2) 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .station:last-child {
      border-block-end: 0;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-3);
      flex-wrap: wrap;
    }
    .who {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-inline-size: 0;
    }
    .name {
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text);
    }
    .sub {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    .rows {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: var(--sw-s-2) var(--sw-s-3);
      margin-block: var(--sw-s-2);
    }
    label {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      color: var(--sw-text-2);
    }
    .tag {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    select,
    input {
      font: inherit;
      color: var(--sw-text);
      background: var(--sw-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      padding: var(--sw-s-1) var(--sw-s-2);
      min-block-size: 36px;
      max-inline-size: 100%;
    }
    select:disabled {
      color: var(--sw-text-2);
      background: transparent;
    }
    select:focus-visible,
    input:focus-visible {
      outline: 2px solid var(--sw-focus);
      outline-offset: 1px;
    }
    .actions {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
    }
    .err,
    .warn {
      font-size: var(--sw-fs-sm);
    }
    .err {
      color: var(--sw-danger-text);
    }
    .warn {
      color: var(--sw-warning-text, var(--sw-text-2));
    }
    .inv {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: 2px var(--sw-s-3);
      margin-block-start: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .inv dt {
      color: var(--sw-text-3);
    }
    .inv dd {
      margin: 0;
      min-inline-size: 0;
    }
    .inv .note {
      grid-column: 1 / -1;
      color: var(--sw-text-3);
    }
    @media (max-width: 599px) {
      .inv {
        grid-template-columns: 1fr;
      }
      .inv dd {
        margin-block-end: var(--sw-s-1);
      }
    }
    .word {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
      margin-block-start: var(--sw-s-2);
    }
  `;me([d()],re.prototype,"map",2);me([d()],re.prototype,"error",2);me([d()],re.prototype,"busy",2);me([d()],re.prototype,"drafts",2);me([d()],re.prototype,"pending",2);me([d()],re.prototype,"word",2);me([d()],re.prototype,"inventory",2);re=me([E("sw-wiskey-relay-map")],re);const Va=()=>M("doors/blocks"),Fa=(e,t,s)=>Le(`doors/blocks/entities/${encodeURIComponent(e)}`,{unblocked:t,...s?{note:s}:{},confirmed:!0}),nt={title:"חסימות פתיחת דלתות",sub:"כל עוד יש דלת אינטרקום, התקן וירטואלי (תבנית) שלא ניתן להוכיח שאינו דלת נחסם, וכך גם פריט שמשתמש בו. מנהל מערכת יכול לשחרר התקן אחד ולהחזיר אותו לחסימה. כל שינוי נרשם ביומן.",entities:"התקנים וירטואליים",items:"פריטים חסומים",search:"חיפוש לפי שם, אזור או סיבה",fAll:"הכול",fBlocked:"חסומים",fReleased:"משוחררים",refresh:"רענון",more:"הצג עוד ({n})",retry:"נסה שוב",none:"אין דלת אינטרקום בהתקנה, ולכן שום התקן אינו חסום",noEntities:"אין התקנים וירטואליים לשחרור",noMatch:"אין התאמות לחיפוש",noItems:"אין פריטים חסומים",truncated:"הרשימה קטועה: מוצגים רק ההתקנים הראשונים לפי שם",summary:"{blocked} חסומים · {released} משוחררים",summaryItems:"{blocked} פריטים חסומים",sBlocked:"חסום",sReleased:"משוחרר",sDoor:"משויך לדלת",sStale:"כבר אינו בקטלוג",usedBy:"בשימוש: {names}",usedMore:" ועוד {n}",releasedBy:"שוחרר בידי {who} · {when}",toggle:"שחרור {name}",itemFreed:"אינו חסום עוד",itemBlocked:"חסום",itemDevices:"התקנים וירטואליים: {names}",itemDevicesMore:" ועוד {n}",itemDeviceReleased:"{name} (משוחרר)",itemStays:"נשאר חסום גם אחרי שחרור ההתקנים",releaseTitle:"שחרור התקן וירטואלי",releaseText:"ההתקן יפסיק להיחסם: כפתורי התקנים, פעולה מרוכזת ופריטים שמשתמשים בו יורשו מ־Arx, גם אם הוא פותח דלת אינטרקום. השחרור נרשם ביומן עם שמך והסיבה, ואפשר להחזיר את החסימה בכל עת.",noteLabel:"סיבה לשחרור (חובה)",noteHint:"לפחות 3 תווים, עד {max}",release:"שחרור",reblockTitle:"החזרת חסימה להתקן",reblockText:"פעולות על ההתקן ייחסמו שוב, ופריטים שמשתמשים בו לא יופעלו מ־Arx עד שיוסר ממנו.",reblock:"החזרת חסימה",noteOptional:"סיבה (לא חובה)",cancel:"ביטול",saved:"נשמר",needNote:"נדרשת סיבה (לפחות 3 תווים)",tooLong:"הסיבה ארוכה מדי (עד {max} תווים)",d_lock:"מנעול",d_switch:"מתג",d_light:"תאורה",d_cover:"תריס או שער",d_fan:"מאוורר",d_button:"כפתור",d_media_player:"נגן",d_select:"בחירה",d_number:"ערך",d_valve:"ברז",d_vacuum:"שואב",d_alarm_control_panel:"לוח אזעקה",d_climate:"מיזוג",d_other:"התקן"},Kt=Dt("en","i18n/door-blocks","en");function Wa(){return Bt(["en"])}function b(e,t){const s=(Wa()==="en"?Kt[e]:void 0)??nt[e];return At(s,t)}function Ua(e,t,s){return e in nt?b(e,s):b(t,s)}jt("i18n/door-blocks",{he:nt,en:Kt});const Ka=3,ot=300,Ne=50,qa=["all","blocked","released"],Ha={all:"fAll",blocked:"fBlocked",released:"fReleased"},Ga=e=>b(Ha[e]),qt=e=>e.split(/\s+/).filter(Boolean).join(" ");function Za(e){const t=qt(e).length;return t<Ka?"required":t>ot?"too_long":null}function Ja(e){return e==="required"?b("needNote"):b("tooLong",{max:ot})}const Rt=e=>e.toLowerCase().split(/\s+/).filter(Boolean).join(" ");function Xa(e,t,s){const i=Rt(t).split(" ").filter(Boolean);return e.filter(a=>{if(s==="blocked"&&a.state==="unblocked"||s==="released"&&a.state!=="unblocked")return!1;if(!i.length)return!0;const n=Rt([a.name,a.entity_id,a.area??"",Ht(a.domain),a.override?.note??"",a.override?.by??""].join(" "));return i.every(p=>n.includes(p))})}function Ya(e,t){return{rows:e.slice(0,t),left:Math.max(0,e.length-t)}}const Ht=e=>Ua(`d_${e}`,"d_other");function St(e){return[Ht(e.domain),e.area].filter(Boolean).join(" · ")}function Qa(e){return e.state==="door"?{kind:"unknown",text:b("sDoor")}:e.state==="unblocked"?{kind:"live",text:e.stale?`${b("sReleased")} · ${b("sStale")}`:b("sReleased")}:{kind:"stale",text:b("sBlocked")}}function ei(e){return e.used_by.length?b("usedBy",{names:e.used_by.join(", ")})+(e.used_more?b("usedMore",{n:e.used_more}):""):""}function ti(e,t){return e.override?b("releasedBy",{who:e.override.by||"—",when:t(e.override.at)}):""}function si(e){if(!e.devices.length)return"";const t=e.devices.map(s=>s.state==="unblocked"?b("itemDeviceReleased",{name:s.name}):s.name).join(", ");return b("itemDevices",{names:t})+(e.devices_more?b("itemDevicesMore",{n:e.devices_more}):"")}function ai(e){return e.blocked?{kind:"stale",text:b("itemBlocked")}:{kind:"live",text:b("itemFreed")}}function ii(e){return!e.wiskey_present&&!e.counts.entities?b("none"):b("summary",{blocked:e.counts.blocked,released:e.counts.unblocked})}var ri=Object.defineProperty,ni=Object.getOwnPropertyDescriptor,te=(e,t,s,i)=>{for(var a=i>1?void 0:i?ni(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&ri(t,s,a),a};let W=class extends O{constructor(){super(...arguments),this.data=null,this.error="",this.busy=!1,this.q="",this.status="all",this.shown=Ne,this.pending=null,this.note="",this.problem="",this.saved=!1,this.gen=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){this.gen+=1,super.disconnectedCallback()}async load(){const e=++this.gen;this.busy=!0;try{const t=await Va();if(e!==this.gen)return;this.data=t,this.error=""}catch(t){if(e!==this.gen)return;this.error=g(t)}finally{e===this.gen&&(this.busy=!1)}}ask(e,t){this.pending={entity:e,release:t},this.note="",this.problem="",this.saved=!1,this.requestUpdate()}cancel(){this.pending=null,this.problem="",this.requestUpdate()}async confirm(){const e=this.pending;if(!(!e||this.busy)){if(e.release){const t=Za(this.note);if(t){this.problem=Ja(t);return}}this.busy=!0,this.problem="";try{const t=await Fa(e.entity.entity_id,e.release,qt(this.note)||void 0);this.data&&(this.data={...this.data,entities:this.data.entities.map(s=>s.entity_id===t.entity_id?{...s,state:t.state,override:t.override}:s)}),this.pending=null,this.note="",this.saved=!0,this.busy=!1,await this.load()}catch(t){this.problem=g(t)}finally{this.busy=!1}}}entityRow(e){const t=Qa(e),s=ei(e),i=ti(e,Vt);return r`<div class="ent" data-door-block=${e.entity_id} data-door-block-state=${e.state}>
      <div class="who">
        <span class="name">${e.name}</span>
        <span class="sub">${St(e)}</span>
        ${s?r`<span class="sub" data-door-block-used>${s}</span>`:o}
        ${e.override?r`<span class="sub" data-door-block-when>${i}</span><span class="note" data-door-block-why>${e.override.note}</span>`:o}
      </div>
      <div class="ctl">
        <sw-badge kind=${t.kind} label=${t.text}></sw-badge>
        ${e.state==="door"||!e.overridable?o:r`<sw-toggle class="t" label=${b("toggle",{name:e.name})} labelHidden data-door-block-toggle .checked=${Xe(e.state==="unblocked")} ?disabled=${this.busy}
              @change=${a=>this.ask(e,a.detail.checked)}></sw-toggle>`}
      </div>
    </div>`}itemRow(e){const t=ai(e),s=si(e);return r`<div class="item" data-door-block-item=${e.key} data-blocked=${String(e.blocked)} data-opens-door=${String(e.opens_door)}>
      <div class="who">
        <span class="name">${e.name}</span>
        <span class="sub">${e.kind_text}</span>
        ${e.opens_door?r`<span class="warn" data-door-block-door>${e.guard}${e.why?` · ${e.why}`:""}</span>`:o}
        ${s?r`<span class="sub" data-door-block-devices>${s}</span>`:o}
        ${e.opens_door&&s?r`<span class="sub">${b("itemStays")}</span>`:o}
        ${!e.opens_door&&!s&&e.reasons.length?r`<span class="sub">${e.reasons.join(" · ")}</span>`:o}
      </div>
      <sw-badge kind=${t.kind} label=${t.text}></sw-badge>
    </div>`}dialog(){const e=this.pending;return e?r`<sw-dialog open heading=${e.release?b("releaseTitle"):b("reblockTitle")} data-door-block-dialog @close=${()=>this.cancel()}>
      <p class="q"><strong>${e.entity.name}</strong> · ${St(e.entity)}</p>
      <p class="q">${e.release?b("releaseText"):b("reblockText")}</p>
      <sw-field label=${e.release?b("noteLabel"):b("noteOptional")} hint=${e.release?b("noteHint",{max:ot}):""}>
        <textarea data-door-block-note-input rows="3" maxlength="600" aria-label=${e.release?b("noteLabel"):b("noteOptional")} .value=${this.note}
          @input=${t=>{this.note=t.target.value,this.problem=""}}></textarea>
      </sw-field>
      ${this.problem?r`<div class="err" role="alert" data-door-block-problem>${this.problem}</div>`:o}
      <sw-button slot="footer" variant="ghost" data-door-block-cancel @click=${()=>this.cancel()}>${b("cancel")}</sw-button>
      <sw-button slot="footer" variant=${e.release?"primary":"danger"} data-door-block-ok ?disabled=${this.busy} @click=${()=>void this.confirm()}>${e.release?b("release"):b("reblock")}</sw-button>
    </sw-dialog>`:o}render(){if(this.error&&!this.data)return r`<sw-state-panel state="error" hint=${this.error} actionLabel=${b("retry")} data-door-blocks-state="error" @action=${()=>void this.load()}></sw-state-panel>`;if(!this.data)return r`<sw-state-panel state="loading" data-door-blocks-state="loading"></sw-state-panel>`;const e=this.data,t=Xa(e.entities,this.q,this.status),s=Ya(t,this.shown);return r`<sw-card heading=${b("title")} subheading=${b("sub")} data-door-blocks-card data-door-blocks-state="ready" style="margin-block-start: var(--sw-s-3)">
      ${this.error?r`<div class="err" role="alert">${this.error}</div>`:o}
      ${this.saved?r`<div class="sub" role="status" data-door-blocks-saved>${b("saved")}</div>`:o}
      <div class="sum" data-door-blocks-summary>${ii(e)}${e.items.length?` · ${b("summaryItems",{blocked:e.counts.items_blocked})}`:""}</div>
      ${!e.wiskey_present&&!e.entities.length?r`<sw-state-panel icon="door" state="empty" heading=${b("none")} data-door-blocks-none></sw-state-panel>`:r`<h3>${b("entities")}</h3>
          <div class="tools">
            <input type="search" data-door-blocks-search placeholder=${b("search")} aria-label=${b("search")} .value=${this.q}
              @input=${i=>{this.q=i.target.value,this.shown=Ne}} />
            <div class="chips" role="group" aria-label=${b("entities")}>
              ${qa.map(i=>r`<sw-chip data-door-blocks-filter=${i} ?selected=${this.status===i} @click=${()=>{this.status=i,this.shown=Ne}}>${Ga(i)}</sw-chip>`)}
            </div>
            <sw-button size="sm" variant="ghost" icon="refresh" data-door-blocks-refresh ?disabled=${this.busy} @click=${()=>void this.load()}>${b("refresh")}</sw-button>
          </div>
          ${s.rows.length?s.rows.map(i=>this.entityRow(i)):r`<sw-state-panel icon="door" state="empty" heading=${e.entities.length?b("noMatch"):b("noEntities")}></sw-state-panel>`}
          ${s.left?r`<sw-button class="more" size="sm" variant="ghost" data-door-blocks-more @click=${()=>{this.shown+=Ne}}>${b("more",{n:s.left})}</sw-button>`:o}
          ${e.truncated?r`<div class="sub">${b("truncated")}</div>`:o}
          <h3>${b("items")}</h3>
          ${e.items.length?e.items.map(i=>this.itemRow(i)):r`<sw-state-panel icon="door" state="empty" heading=${b("noItems")}></sw-state-panel>`}`}
    </sw-card>${this.dialog()}`}};W.styles=[Me,j`
      :host {
        display: block;
        /* every button of the card is a 44 px target (the shared settings rows are not, in every skin) */
        --sw-ctl-h-md: max(44px, var(--sw-touch-desktop, 44px));
        --sw-ctl-h-sm: max(44px, var(--sw-touch-desktop, 44px));
      }
      h3 {
        margin: var(--sw-s-4) 0 var(--sw-s-1);
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text-2);
      }
      .sum {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-sm);
      }
      .tools {
        display: flex;
        gap: var(--sw-s-2);
        flex-wrap: wrap;
        align-items: center;
        margin-block: var(--sw-s-2);
      }
      .tools input {
        flex: 1 1 220px;
        min-inline-size: 0;
        box-sizing: border-box;
        font: inherit;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text);
        background: var(--sw-surface);
        border: 1px solid var(--sw-border-strong);
        border-radius: var(--sw-r-sm);
        padding: var(--sw-s-1) var(--sw-s-2);
        min-block-size: 44px;
      }
      .tools input:focus-visible {
        outline: 2px solid var(--sw-focus);
        outline-offset: 1px;
      }
      .chips {
        display: flex;
        gap: var(--sw-s-1);
        flex-wrap: wrap;
      }
      .item,
      .ent {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--sw-s-3);
        flex-wrap: wrap;
        padding: var(--sw-s-2) 0;
        border-block-end: 1px solid var(--sw-border);
      }
      .item:last-of-type,
      .ent:last-of-type {
        border-block-end: 0;
      }
      .who {
        display: flex;
        flex-direction: column;
        gap: 2px;
        flex: 1 1 260px;
        min-inline-size: 0;
      }
      /* a device's switch and badge stay on the row of its name on a phone (the card is ~366 px wide there) */
      .ent .who {
        flex-basis: 180px;
      }
      .name {
        font-weight: var(--sw-fw-medium);
        color: var(--sw-text);
        overflow-wrap: anywhere;
      }
      .sub {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-sm);
        overflow-wrap: anywhere;
      }
      .warn {
        color: var(--sw-warning-text, var(--sw-text-2));
        font-size: var(--sw-fs-sm);
        overflow-wrap: anywhere;
      }
      .note {
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm);
        overflow-wrap: anywhere;
      }
      .ctl {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        flex-wrap: wrap;
      }
      /* the switch is 42 x 24; its host is the 44 px target (a press on the host flips it too) */
      sw-toggle.t {
        min-block-size: 44px;
        min-inline-size: 44px;
        justify-content: center;
      }
      ${Yt}
      textarea {
        min-block-size: 88px;
        resize: vertical;
        line-height: 1.5;
      }
      .q {
        margin: 0 0 var(--sw-s-2);
        overflow-wrap: anywhere;
      }
      .more {
        margin-block-start: var(--sw-s-2);
      }
    `,Ft];te([d()],W.prototype,"data",2);te([d()],W.prototype,"error",2);te([d()],W.prototype,"busy",2);te([d()],W.prototype,"q",2);te([d()],W.prototype,"status",2);te([d()],W.prototype,"shown",2);te([d()],W.prototype,"pending",2);te([d()],W.prototype,"note",2);te([d()],W.prototype,"problem",2);te([d()],W.prototype,"saved",2);W=te([E("sw-door-blocks")],W);var oi=Object.defineProperty,li=Object.getOwnPropertyDescriptor,Re=(e,t,s,i)=>{for(var a=i>1?void 0:i?li(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&oi(t,s,a),a};const Se=[["doors.emergency.grant.default_hours","sGrantDefault",0],["doors.emergency.grant.max_hours","sGrantMax",1]],Gt=[["doors.emergency.grant.by_security_manager","sGrantManager"],["doors.emergency.retry_open.by_holders","sRetryHolders"]],di=(e,t)=>e===t||/^\d+$/.test(t)&&Number(e)===Number(t),Ot=[...Se.map(e=>e[0]),...Gt.map(e=>e[0])];let fe=class extends O{constructor(){super(...arguments),this.saved=null,this.edit={},this.busy=!1,this.error="",this.done=!1,this.back=new gs(this,()=>this.load()),this.sent=null}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{const e=(await Qt()).settings,t=Object.fromEntries(Ot.map(a=>[a,String(e[a]??"")])),s=this.sent??this.saved,i=s?Object.fromEntries(Object.entries(this.edit).filter(([a,n])=>n!==s[a])):{};return this.saved=t,this.back.landed(),this.edit=this.sent?{...this.edit}:{...t,...i},""}catch(e){return e instanceof ge&&e.status===403&&(this.saved=null),g(e)}}async save(){if(!this.saved)return;const e=Object.fromEntries(Object.entries(this.edit).filter(([s,i])=>this.saved[s]!==i));if(!Object.keys(e).length)return;this.busy=!0,this.error="",this.done=!1;const t={...this.edit};try{await es(e),this.sent=t,await this.back.confirm(()=>{this.sent=null,this.done=!0},()=>Object.entries(e).every(([s,i])=>di(this.saved?.[s],i)))}catch(s){this.error=g(s)}finally{this.busy=!1}}render(){if(!this.saved)return o;const e=Ot.some(s=>this.edit[s]!==this.saved[s]),t=Se.every(([s,,i])=>/^\d+$/.test(this.edit[s]??"")&&Number(this.edit[s])>=i&&Number(this.edit[s])<=8760)&&Number(this.edit[Se[0][0]])<=Number(this.edit[Se[1][0]]);return r`<sw-card heading=${ke("sGrants")} data-emergency-open-settings>
      ${Se.map(([s,i])=>r`<div class="f"><label for=${s}>${ke(i)}</label>
        <input id=${s} type="text" inputmode="numeric" data-eo-setting=${s} .value=${Xe(this.edit[s]??"")}
          @input=${a=>{this.edit={...this.edit,[s]:a.target.value.trim()},this.done=!1}}></div>`)}
      ${Gt.map(([s,i])=>r`<div class="f"><span>${ke(i)}</span>
        <sw-toggle label=${ke(i)} labelHidden data-eo-switch=${s} .checked=${Xe(this.edit[s]==="on")}
          @change=${a=>{this.edit={...this.edit,[s]:a.detail.checked?"on":"off"},this.done=!1}}></sw-toggle></div>`)}
      <div class="bar"><sw-button variant="primary" data-eo-save ?disabled=${this.busy||!e||!t} @click=${()=>void this.save()}>${ke("sSave")}</sw-button>
        ${this.done?r`<span>${ke("saved")}</span>`:o}${this.error?r`<span class="err" role="alert">${this.error}</span>`:o}</div>
      ${this.back.note()}
    </sw-card>`}};fe.styles=[Me,j`
      :host { display: block; }
      .f { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-3); flex-wrap: wrap; padding: var(--sw-s-2) 0; border-block-end: 1px solid var(--sw-border); }
      .f input { inline-size: 7em; box-sizing: border-box; min-block-size: 44px; font: inherit; color: var(--sw-text); background: var(--sw-surface);
        border: 1px solid var(--sw-border-strong); border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); }
      .f input:focus-visible { outline: 2px solid var(--sw-focus); outline-offset: 1px; }
      .bar { display: flex; gap: var(--sw-s-2); align-items: center; padding-block-start: var(--sw-s-2); }
      .err { color: var(--sw-danger-text, var(--sw-text)); font-size: var(--sw-fs-sm); }
    `];Re([d()],fe.prototype,"saved",2);Re([d()],fe.prototype,"edit",2);Re([d()],fe.prototype,"busy",2);Re([d()],fe.prototype,"error",2);Re([d()],fe.prototype,"done",2);fe=Re([E("sw-emergency-open-settings")],fe);function ci(e){switch(e.status){case"applied":return l("בוצע");case"unchanged":return l("ללא שינוי");case"rolled_back":return l("הוחזר");case"unknown":return l("לא ידוע · לבדוק במקום");case"no_effect":return l("לא נקלט · ה־NVR מחזיק את הערך הקודם");default:return l("נכשל")}}function et(e){if(!(e instanceof ge)||e.status!==429||e.code!=="rate_limited")return null;const t=e.body.details??{};return t.scope!=="recorder"&&t.scope!=="disk"?null:typeof t.retry_after_s=="number"&&t.retry_after_s>0?Math.ceil(t.retry_after_s):null}function Zt(e,t){const s=Math.max(1,Math.ceil(t/60));return l("{label}: הפקודה הקודמת עדיין עשויה להתבצע, ולכן לא נשלחה פקודה נוספת. אפשר ללחוץ שוב בעוד כ־{minutes} דק׳, אחרי שבודקים את מצב ה־NVR.",{label:e,minutes:s})}const ye=j`
  :host {
    display: block;
  }
  .panel {
    display: grid;
    gap: var(--sw-s-3);
    font-size: var(--sw-fs-sm);
    color: var(--sw-text);
    /* the tables fold by the card's own width (a settings card sits beside a tree on wide screens) */
    container: admin / inline-size;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--sw-s-2);
  }
  h4 {
    margin: 0;
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-text);
  }
  h5 {
    margin: 0;
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-text-3);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .note {
    color: var(--sw-text-2);
    font-size: var(--sw-fs-xs);
    margin: 0;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px var(--sw-s-2);
    border-radius: var(--sw-r-pill);
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-medium);
    background: var(--sw-surface-3);
    color: var(--sw-text-2);
    white-space: nowrap;
  }
  .chip.ok {
    background: var(--sw-success-soft);
    color: var(--sw-success-text);
  }
  .chip.warn {
    background: var(--sw-stale-soft);
    color: var(--sw-stale-text);
  }
  .chip.bad {
    background: var(--sw-danger-soft);
    color: var(--sw-danger-text);
  }
  .chip.accent {
    background: var(--sw-accent-soft);
    color: var(--sw-accent-text);
  }
  /* ---- a table that folds to rows on a narrow card ---- */
  .tbl {
    border: 1px solid var(--sw-border);
    border-radius: var(--sw-r-md);
    background: var(--sw-surface);
    overflow: hidden;
  }
  .tbl .h,
  .tbl .r {
    display: grid;
    grid-template-columns: var(--cols);
    gap: var(--sw-s-2);
    align-items: center;
    padding: var(--sw-s-2) var(--sw-s-3);
    min-inline-size: 0;
  }
  .tbl .h {
    background: var(--sw-surface-2);
    color: var(--sw-text-3);
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-semibold);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .tbl .r {
    border-block-start: 1px solid var(--sw-border);
    min-block-size: 44px;
  }
  .tbl .r:hover {
    background: var(--sw-surface-2);
  }
  .tbl .c {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tbl .c.muted {
    color: var(--sw-text-2);
    font-size: var(--sw-fs-xs);
  }
  .tbl .c.ltr {
    direction: ltr;
    unicode-bidi: isolate;
    text-align: end;
    font-variant-numeric: tabular-nums;
  }
  .tbl .acts {
    display: flex;
    justify-content: flex-end;
    gap: 2px;
  }
  .tbl b {
    font-weight: var(--sw-fw-semibold);
  }
  @container admin (max-width: 640px) {
    .tbl .h {
      display: none;
    }
    .tbl .r {
      grid-template-columns: minmax(0, 1fr) auto;
      grid-template-areas: 'main acts' 'sub acts';
      row-gap: 2px;
    }
    .tbl .r .c.main {
      grid-area: main;
    }
    .tbl .r .c.sub {
      grid-area: sub;
      white-space: normal;
    }
    .tbl .r .c:not(.main):not(.sub):not(.acts) {
      display: none;
    }
    .tbl .r .acts {
      grid-area: acts;
    }
    .tbl .r .fold {
      display: inline;
    }
    .tbl .r .fold.chip {
      display: inline-flex;
    }
  }
  /* FRIGATE-F2B-2405: what a folded row would lose with its hidden columns (an export still being written, a Frigate-made row
     that is not Arx's to rename or delete) comes back as a tag on the sub line, drawn only while folded */
  .tbl .fold {
    display: none;
    vertical-align: baseline;
  }
  .tbl .fold.chip {
    margin-inline-end: var(--sw-s-1);
  }
  .empty {
    padding: var(--sw-s-4);
    text-align: center;
    color: var(--sw-text-3);
    font-size: var(--sw-fs-xs);
  }
  /* ---- forms ---- */
  .form {
    display: grid;
    gap: var(--sw-s-3);
  }
  .form .two {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: var(--sw-s-3);
  }
  .form label {
    display: grid;
    gap: 4px;
    color: var(--sw-text-2);
    font-size: var(--sw-fs-xs);
    min-inline-size: 0;
  }
  .form label.row {
    grid-template-columns: auto 1fr;
    align-items: center;
    color: var(--sw-text);
    font-size: var(--sw-fs-sm);
  }
  .form input:not([type='checkbox']),
  .form select,
  .form textarea,
  .inline input {
    font: inherit;
    font-size: var(--sw-fs-sm);
    color: var(--sw-text);
    background: var(--sw-surface);
    border: 1px solid var(--sw-border-strong);
    border-radius: var(--sw-r-sm);
    padding: var(--sw-s-2) var(--sw-s-3);
    min-block-size: 36px;
    box-sizing: border-box;
    inline-size: 100%;
    min-inline-size: 0;
  }
  .form input[type='datetime-local'] {
    direction: ltr;
  }
  .form input[type='checkbox'] {
    inline-size: 16px;
    block-size: 16px;
    margin: 0;
    accent-color: var(--sw-accent);
  }
  .form input:focus-visible,
  .form select:focus-visible,
  .inline input:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 1px;
  }
  .sup {
    display: flex;
    align-items: flex-start;
    gap: var(--sw-s-2);
    padding: var(--sw-s-2) var(--sw-s-3);
    border-radius: var(--sw-r-sm);
    background: var(--sw-stale-soft);
    color: var(--sw-stale-text);
    font-size: var(--sw-fs-xs);
  }
  .sup sw-toggle {
    flex: none;
  }
  .err {
    color: var(--sw-danger-text);
    font-size: var(--sw-fs-xs);
  }
  .msg {
    font-size: var(--sw-fs-xs);
  }
  .msg.ok {
    color: var(--sw-success-text);
  }
  .msg.err {
    color: var(--sw-danger-text);
  }
  .inline {
    display: flex;
    gap: var(--sw-s-1);
    align-items: center;
    min-inline-size: 0;
  }
  .dialog-text {
    margin: 0;
    color: var(--sw-text-2);
    font-size: var(--sw-fs-sm);
  }
  /* CR-CMP2-SEGMENTED-C-2450: the panels' segmented choices (the config panel's zones / settings, the auto-profile mode) are
     sw-segmented; the pill track and the 32 px pill key with the extra-small medium label, the chosen key in the text ink, stay */
  sw-segmented {
    --sw-seg-pad: 3px;
    --sw-seg-gap: 2px;
    --sw-seg-radius: var(--sw-r-pill);
    --sw-seg-btn-radius: var(--sw-r-pill);
    --sw-seg-h: 32px;
    --sw-seg-key-pad: var(--sw-s-3);
    --sw-seg-fs: var(--sw-fs-xs);
    --sw-seg-fw: var(--sw-fw-medium);
    --sw-seg-on-fw: var(--sw-fw-medium);
    --sw-seg-on-fg: var(--sw-seg-key-ink, var(--sw-text));
    --sw-disabled-opacity: 0.6;
    /* CR-SEG-MODULE-LOOK-2470: the sw-segmented default is the module look now; this key keeps the old default values it used */
    --sw-seg-on-bg: var(--sw-seg-key, var(--sw-surface));
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sw-s-3);
    padding-block: var(--sw-s-1);
    min-inline-size: 0;
  }
  .row .name {
    display: grid;
    min-inline-size: 0;
  }
  .row .sub {
    color: var(--sw-text-3);
    font-size: var(--sw-fs-xs);
  }
`;function Y(e,t,s,i,a="data-supervised"){if(!e||!e.can_supervise||e.done[t])return o;const n=u().control.settings.supervised;return r`<label class="sup" data-supervised-box=${a}><sw-toggle size="sm" labelHidden in-label label=${n.label} .checked=${s} @change=${p=>i(_e(p))}></sw-toggle><span><b>${n.label}</b> · ${n.hint}</span></label>`}const de=(e,t)=>!!e&&!e.done[t]&&!e.can_supervise;function ce(e,t){if(e==null)return"—";const s=typeof e=="number"?new Date(e*1e3):new Date(e);if(Number.isNaN(s.getTime()))return"—";try{return ts(s,{timeZone:t})}catch{return s.toISOString()}}function Ae(e){if(!e)return null;const t=Date.parse(e);return Number.isFinite(t)?Math.floor(t/1e3):null}function Be(e){const t=new Date(e*1e3),s=i=>String(i).padStart(2,"0");return`${t.getFullYear()}-${s(t.getMonth()+1)}-${s(t.getDate())}T${s(t.getHours())}:${s(t.getMinutes())}`}var pi=Object.defineProperty,hi=Object.getOwnPropertyDescriptor,oe=(e,t,s,i)=>{for(var a=i>1?void 0:i?hi(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&pi(t,s,a),a};let G=class extends O{constructor(){super(...arguments),this.recorderId="",this.first=null,this.canConfigure=!1,this.canProfile=!1,this.tz="",this.data=null,this.failed="",this.busy=!1,this.toaster=new Ce(this,{ms:4e3}),this.applying=null}get msg(){return this.toaster.visible?{tone:this.toaster.tone,text:this.toaster.text}:null}connectedCallback(){super.connectedCallback(),this.load()}updated(e){e.has("recorderId")&&e.get("recorderId")!==void 0&&this.load()}async load(){if(this.recorderId)try{this.data=await ks(this.recorderId),this.failed=""}catch(e){this.failed=g(e)}}flash(e,t){this.toaster.show(t,{tone:e})}changed(){this.dispatchEvent(new CustomEvent("frigate-changed",{bubbles:!0,composed:!0}))}async setting(e){if(this.data){this.busy=!0;try{const t=await xs(this.recorderId,e);this.data={...this.data,setting:t.setting},this.flash("ok",u().control.saved),this.changed(),this.load()}catch(t){this.flash("err",g(t)),this.load()}finally{this.busy=!1}}}async apply(){const e=this.applying;if(!(!e||this.busy)){this.busy=!0;try{const t=await _s(this.recorderId,e.item.id,e.supervised);this.applying=null,this.flash("ok",t.status==="applied"?u().control.settings.auto.applied:t.status==="skipped"?u().control.settings.auto.status.skipped:u().control.unverified),this.changed(),this.load()}catch(t){this.applying={...e,error:we(t)?u().control.settings.supervised.need:g(t)}}finally{this.busy=!1}}}async dismiss(e){this.busy=!0;try{await zs(this.recorderId,e.id),this.flash("ok",u().control.settings.auto.dismissed),this.load()}catch(t){this.flash("err",g(t))}finally{this.busy=!1}}statusLine(){const e=u().control.settings.auto,t=this.data.setting;if(t.mode==="off")return r`<span class="chip" data-auto-status="off">${e.offText}</span>`;if(t.mode==="suggest")return r`<span class="chip accent" data-auto-status="suggest">${e.suggestOnly}</span>`;if(t.will_apply)return r`<span class="chip ok" data-auto-status="apply">${e.willApply}</span>`;const s=[t.profile_class_on?null:e.blockedClass,t.auto_apply_consent?null:e.blockedConsent,t.first_write_done?null:e.blockedFirst].filter(Boolean);return r`<span class="chip warn" data-auto-status="blocked">${e.suggestOnly} · ${s.join(" · ")}</span>`}itemLine(e){const t=u().control.settings.auto;return r`<b>${Qe(e.alarm_state)}</b> <span class="muted">${t.arrow}</span><b>${e.profile==="none"?t.profileNone:e.profile}</b>`}applyDialog(){const e=this.applying;if(!e)return o;const t=u().control.settings.auto,s=u().control,i=!!this.first&&this.first.can_supervise&&!this.first.done.profile_auto;return r`<sw-dialog open heading=${t.confirmApply} data-auto-confirm @close=${()=>this.applying=null}>
      <div class="form">
        <p class="dialog-text">${this.itemLine(e.item)} · ${s.confirmProfile}</p>
        ${Y(this.first,"profile_auto",e.supervised,a=>this.applying={...e,supervised:a},"profile_auto")}
        ${e.error?r`<div class="err" role="alert" data-auto-error>${e.error}</div>`:o}
      </div>
      <sw-button slot="footer" @click=${()=>this.applying=null}>${s.cancel}</sw-button>
      <sw-button slot="footer" variant="primary" data-auto-apply-ok ?disabled=${this.busy||i&&!e.supervised} @click=${()=>void this.apply()}>${s.confirm}</sw-button>
    </sw-dialog>`}render(){const e=u().control.settings.auto,t=u().control.settings;if(this.failed)return r`<div class="panel" data-frigate-auto><div class="msg err" data-auto-failed>${this.failed}</div></div>`;const s=this.data;if(!s)return o;const i=s.setting,a=s.items.filter(c=>c.status==="suggested"||c.status==="pending"),n=s.items.filter(c=>c.status!=="suggested"&&c.status!=="pending").slice(0,8),p=this.busy||!this.canConfigure;return r`<div class="panel" data-frigate-auto>
      <div class="head"><h4>${e.title}</h4>${this.statusLine()}</div>
      <div class="row">
        <span class="name"><span>${e.mode}</span></span>
        <sw-segmented label=${e.mode} data-auto-modes value=${i.mode}
          @change=${c=>{const y=vt.find(A=>A===c.detail.value);y&&i.mode!==y&&this.setting({mode:y})}}
          .options=${vt.map(c=>({value:c,label:e.modes[c],disabled:p||c==="apply"&&!i.auto_apply_consent,title:c==="apply"&&!i.auto_apply_consent?e.blockedConsent:"",attrs:{"data-auto-mode":c}}))}></sw-segmented>
      </div>
      <div class="row">
        <span class="name"><span>${e.consent}</span>${i.auto_apply_consent&&i.consent_at?r`<span class="sub" data-auto-consent-by>${e.consentBy} · ${ce(i.consent_at,this.tz||void 0)}</span>`:o}</span>
        <sw-toggle controlled .checked=${i.auto_apply_consent} ?disabled=${p} labelHidden label=${e.consent} data-auto-consent @change=${c=>void this.setting({auto_apply_consent:_e(c)})}></sw-toggle>
      </div>
      <h5>${e.suggestions}</h5>
      ${a.length?r`<div class="tbl" role="table" style="--cols: minmax(160px, 1.6fr) 110px 150px">
            ${a.map(c=>r`<div class="r" role="row" data-auto-item=${c.id}>
              <div class="c main" role="cell">${this.itemLine(c)}</div>
              <div class="c sub ltr muted" role="cell">${ce(c.at,this.tz||void 0)}</div>
              <div class="c acts" role="cell">
                ${this.canProfile?r`<sw-button size="sm" variant="primary" data-auto-apply ?disabled=${this.busy} @click=${()=>this.applying={item:c,supervised:!1,error:""}}>${e.apply}</sw-button>
                  <sw-button size="sm" variant="ghost" data-auto-dismiss ?disabled=${this.busy} @click=${()=>void this.dismiss(c)}>${e.dismiss}</sw-button>`:o}
              </div>
            </div>`)}
          </div>`:r`<div class="tbl"><div class="empty" data-auto-empty>${e.noSuggestions}</div></div>`}
      ${n.length?r`<h5>${e.recent}</h5>
          <div class="tbl" role="table" style="--cols: minmax(160px, 1.6fr) minmax(120px, 1fr) 110px" data-auto-recent>
            ${n.map(c=>r`<div class="r" role="row" data-auto-recent-item=${c.id}>
              <div class="c main" role="cell">${this.itemLine(c)}</div>
              <div class="c sub" role="cell"><span class=${`chip ${c.status==="applied"?"ok":c.status==="failed"?"bad":""}`}>${e.status[c.status]??c.status}</span>${c.reason&&e.reason[c.reason]?r` <span class="muted">${e.reason[c.reason]}</span>`:o}</div>
              <div class="c ltr muted" role="cell">${ce(c.at,this.tz||void 0)}</div>
            </div>`)}
          </div>`:o}
      ${this.msg?r`<div class=${`msg ${this.msg.tone}`} role=${this.msg.tone==="err"?"alert":"status"} data-auto-msg>${this.msg.text}</div>`:o}
      ${this.first&&!this.first.done.profile_auto&&i.mode!=="off"?r`<p class="note" data-auto-first-note>${t.kinds.profile_auto}: ${t.firstPending}</p>`:o}
      ${this.applyDialog()}
    </div>`}};G.styles=ye;oe([$({attribute:"recorder-id"})],G.prototype,"recorderId",2);oe([$({attribute:!1})],G.prototype,"first",2);oe([$({type:Boolean})],G.prototype,"canConfigure",2);oe([$({type:Boolean})],G.prototype,"canProfile",2);oe([$()],G.prototype,"tz",2);oe([d()],G.prototype,"data",2);oe([d()],G.prototype,"failed",2);oe([d()],G.prototype,"busy",2);oe([d()],G.prototype,"applying",2);G=oe([E("frigate-auto-profile")],G);var ui=Object.defineProperty,vi=Object.getOwnPropertyDescriptor,F=(e,t,s,i)=>{for(var a=i>1?void 0:i?vi(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&ui(t,s,a),a};let T=class extends O{constructor(){super(...arguments),this.recorderId="",this.first=null,this.cams=[],this.allowed=!1,this.tz="",this.rows=null,this.enabled=!1,this.failed="",this.busy=!1,this.toaster=new Ce(this,{ms:4e3}),this.draft=null,this.renaming=null,this.deleting=null,this.moving=null}get msg(){return this.toaster.visible?{tone:this.toaster.tone,text:this.toaster.text}:null}connectedCallback(){super.connectedCallback(),this.load()}updated(e){e.has("recorderId")&&e.get("recorderId")!==void 0&&this.load()}async load(){if(!(!this.recorderId||!this.allowed))try{const e=await Cs(this.recorderId);this.rows=e.exports,this.enabled=e.enabled,this.failed=""}catch(e){this.failed=g(e),this.rows=[]}}flash(e,t){this.toaster.show(t,{tone:e})}changed(){this.dispatchEvent(new CustomEvent("frigate-changed",{bubbles:!0,composed:!0})),this.load()}refusal(e){return we(e)?u().control.settings.supervised.need:g(e)}openCreate(){const e=Math.floor(Date.now()/1e3),t=this.cams.find(s=>s.enabled&&s.frigate_enabled!==!1)??this.cams[0];this.draft={camera:t?.id??"",start:Be(e-600),end:Be(e),name:"",supervised:!1,error:""}}async submitCreate(){const e=this.draft;if(!e||this.busy)return;const t=u().control.settings.exports,s=Ae(e.start),i=Ae(e.end),a=Ns(s,i);if(!e.camera)return void(this.draft={...e,error:t.chooseCamera});if(a)return void(this.draft={...e,error:a==="missing"?t.rangeMissing:a==="order"?t.rangeOrder:a==="long"?t.rangeLong:t.rangeFuture});if(!e.name.trim())return void(this.draft={...e,error:`${t.name}?`});this.busy=!0;try{const n=await Rs(this.recorderId,{camera_id:e.camera,start:s,end:i,name:e.name.trim(),...e.supervised?{supervised:!0}:{}});this.draft=null,this.flash("ok",n.verified?t.created:u().control.unverified),this.changed()}catch(n){this.draft={...e,error:this.refusal(n)}}finally{this.busy=!1}}async saveRename(){const e=this.renaming;if(!(!e||this.busy||!e.name.trim())){this.busy=!0;try{const t=await Ss(this.recorderId,e.id,e.name.trim(),e.supervised);this.renaming=null,this.flash("ok",t.verified?u().control.settings.exports.renamed:u().control.unverified),this.changed()}catch(t){this.flash("err",this.refusal(t))}finally{this.busy=!1}}}async confirmDelete(){const e=this.deleting;if(!(!e||this.busy||!De(e.typed,e.row.name))){this.busy=!0;try{const t=await Os(this.recorderId,e.row.id,e.supervised);this.deleting=null,this.flash("ok",t.verified?u().control.settings.exports.deleted:u().control.unverified),this.changed()}catch(t){this.deleting={...e,error:this.refusal(t)}}finally{this.busy=!1}}}async openMove(e){this.moving={row:e,caseId:e.case_id??"",cases:null,supervised:!1,error:""};try{const t=await Wt(this.recorderId);this.moving?.row.id===e.id&&(this.moving={...this.moving,cases:t.cases})}catch(t){this.moving?.row.id===e.id&&(this.moving={...this.moving,cases:[],error:g(t)})}}async confirmMove(){const e=this.moving;if(!(!e||this.busy)){this.busy=!0;try{const t=await Es(this.recorderId,e.row.id,e.caseId||null,e.supervised);this.moving=null,this.flash("ok",t.verified?u().control.settings.exports.moved:u().control.unverified),this.changed()}catch(t){this.moving={...e,error:this.refusal(t)}}finally{this.busy=!1}}}moveDialog(){const e=this.moving;if(!e)return o;const t=u().control.settings.exports,s=u().control,i=!!this.first&&this.first.can_supervise&&!this.first.done.export_assign,a=[{id:"",label:t.noCase},...(e.cases??[]).map(n=>({id:n.id,label:n.name||n.id}))];return r`<sw-dialog open heading=${t.moveToCase} subheading=${e.row.name} data-fx-move @close=${()=>this.moving=null}>
      <div class="form">
        <label>${t.case}<sw-dropdown block data-fx-case .label=${t.case} .value=${e.caseId} .items=${a} ?disabled=${e.cases===null}
          @change=${n=>this.moving={...e,caseId:n.detail.id}}></sw-dropdown></label>
        ${Y(this.first,"export_assign",e.supervised,n=>this.moving={...e,supervised:n},"export_assign")}
        ${e.error?r`<div class="err" role="alert" data-fx-error>${e.error}</div>`:o}
      </div>
      <sw-button slot="footer" @click=${()=>this.moving=null}>${s.cancel}</sw-button>
      <sw-button slot="footer" variant="primary" icon="case" data-fx-move-ok ?disabled=${this.busy||e.cases===null||e.caseId===(e.row.case_id??"")||i&&!e.supervised}
        @click=${()=>void this.confirmMove()}>${s.confirm}</sw-button>
    </sw-dialog>`}camName(e,t){return this.cams.find(s=>s.id===e)?.name??t??e}createDialog(){const e=this.draft;if(!e)return o;const t=u().control.settings.exports,s=u().control,i=this.cams.filter(n=>n.enabled).map(n=>({id:n.id,label:n.name})),a=!!this.first&&this.first.can_supervise&&!this.first.done.export_create;return r`<sw-dialog open heading=${t.create} data-fx-create @close=${()=>this.draft=null}>
      <div class="form">
        <label>${t.camera}<sw-dropdown block data-fx-camera .label=${t.camera} .placeholder=${t.chooseCamera} .value=${e.camera} .items=${i} @change=${n=>this.draft={...e,camera:n.detail.id}}></sw-dropdown></label>
        <div class="two">
          <label>${t.from}<input type="datetime-local" lang=${Ie()} data-fx-start .value=${e.start} @input=${n=>this.draft={...e,start:n.target.value}} /></label>
          <label>${t.to}<input type="datetime-local" lang=${Ie()} data-fx-end .value=${e.end} @input=${n=>this.draft={...e,end:n.target.value}} /></label>
        </div>
        <label>${t.name}<input type="text" maxlength="80" data-fx-name .value=${e.name} @input=${n=>this.draft={...e,name:n.target.value}} /></label>
        ${Y(this.first,"export_create",e.supervised,n=>this.draft={...e,supervised:n},"export_create")}
        ${e.error?r`<div class="err" role="alert" data-fx-error>${e.error}</div>`:o}
      </div>
      <sw-button slot="footer" @click=${()=>this.draft=null}>${s.cancel}</sw-button>
      <sw-button slot="footer" variant="primary" icon="download" data-fx-create-ok ?disabled=${this.busy||a&&!e.supervised} @click=${()=>void this.submitCreate()}>${t.create}</sw-button>
    </sw-dialog>`}deleteDialog(){const e=this.deleting;if(!e)return o;const t=u().control.settings.exports,s=u().control,i=!!this.first&&this.first.can_supervise&&!this.first.done.export_delete;return r`<sw-dialog open heading=${t.deleteTitle} subheading=${e.row.name} data-fx-delete @close=${()=>this.deleting=null}>
      <div class="form">
        <p class="dialog-text">${t.deleteText}</p>
        <input type="text" data-fx-delete-typed aria-label=${t.name} .value=${e.typed} @input=${a=>this.deleting={...e,typed:a.target.value}} />
        ${Y(this.first,"export_delete",e.supervised,a=>this.deleting={...e,supervised:a},"export_delete")}
        ${e.error?r`<div class="err" role="alert" data-fx-error>${e.error}</div>`:o}
      </div>
      <sw-button slot="footer" @click=${()=>this.deleting=null}>${s.cancel}</sw-button>
      <sw-button slot="footer" variant="danger" icon="trash" data-fx-delete-ok ?disabled=${this.busy||!De(e.typed,e.row.name)||i&&!e.supervised} @click=${()=>void this.confirmDelete()}>${t.delete}</sw-button>
    </sw-dialog>`}row(e){const t=u().control.settings.exports,s=u().control,i=this.renaming?.id===e.id?this.renaming:null,a=this.enabled&&e.arx_created;return r`<div class="r" role="row" data-fx-row=${e.id} data-arx=${String(e.arx_created)}>
      <div class="c main" role="cell">
        ${i?r`<span class="inline"><input type="text" maxlength="80" data-fx-rename-input aria-label=${t.name} .value=${i.name} ?disabled=${this.busy}
                @input=${n=>this.renaming={...i,name:n.target.value}}
                @keydown=${n=>{n.key==="Enter"&&this.saveRename(),n.key==="Escape"&&(this.renaming=null)}} />
              <sw-button size="sm" variant="primary" iconOnly icon="check" label=${s.confirm} data-fx-rename-save ?disabled=${this.busy||!i.name.trim()} @click=${()=>void this.saveRename()}></sw-button>
              <sw-button size="sm" variant="ghost" iconOnly icon="close" label=${s.cancel} @click=${()=>this.renaming=null}></sw-button></span>`:r`<b title=${e.name}>${e.name||e.id}</b>`}
        ${i?Y(this.first,"export_rename",i.supervised,n=>this.renaming={...i,supervised:n},"export_rename"):o}
      </div>
      <div class="c sub muted" role="cell">${e.in_progress?r`<span class="chip warn fold" data-fx-fold-state>${t.inProgress}</span>`:o}${e.arx_created?o:r`<span class="fold" data-fx-fold-origin>${t.foreign} ·&nbsp;</span>`}${this.camName(e.camera_id,e.camera)} · ${ce(e.date,this.tz||void 0)}</div>
      <div class="c ltr muted" role="cell">${ce(e.date,this.tz||void 0)}</div>
      <div class="c" role="cell"><span class=${`chip ${e.in_progress?"warn":"ok"}`} data-fx-state=${e.in_progress?"progress":"ready"}>${e.in_progress?t.inProgress:t.ready}</span></div>
      <div class="c muted" role="cell">${e.arx_created?t.arx:t.foreign}</div>
      <div class="c acts" role="cell">
        ${a&&!i?r`<sw-button size="sm" variant="ghost" iconOnly icon="edit" label=${t.rename} data-fx-rename ?disabled=${this.busy||de(this.first,"export_rename")} @click=${()=>this.renaming={id:e.id,name:e.name,supervised:!1}}></sw-button>`:o}
        ${a&&!e.in_progress?r`<sw-button size="sm" variant="ghost" iconOnly icon="case" label=${t.moveToCase} data-fx-move-btn ?disabled=${this.busy||de(this.first,"export_assign")} @click=${()=>void this.openMove(e)}></sw-button>`:o}
        ${a?r`<sw-button size="sm" variant="ghost" iconOnly icon="trash" label=${t.delete} data-fx-delete-btn ?disabled=${this.busy||de(this.first,"export_delete")} @click=${()=>this.deleting={row:e,typed:"",supervised:!1,error:""}}></sw-button>`:o}
      </div>
    </div>`}render(){if(!this.allowed)return o;const e=u().control.settings.exports,t=u().control.settings,s=this.rows,i=this.enabled&&!de(this.first,"export_create")&&this.cams.length>0;return r`<div class="panel" data-frigate-exports>
      <div class="head">
        <h4>${t.tabs.exports}</h4>
        <span class="inline">
          ${this.enabled?o:r`<span class="chip warn" data-fx-off>${t.classOff}</span>`}
          ${this.first&&!this.first.done.export_create?r`<span class="chip" data-fx-first-pending>${t.firstPending}</span>`:o}
          <sw-button size="sm" variant="primary" icon="plus" data-fx-new ?disabled=${!i} @click=${()=>this.openCreate()}>${e.create}</sw-button>
        </span>
      </div>
      ${this.failed?r`<div class="msg err" role="alert" data-fx-failed>${this.failed}</div>`:o}
      ${s===null?o:s.length?r`<div class="tbl" role="table" style="--cols: minmax(140px, 1.6fr) minmax(90px, 1fr) 110px 88px 70px 88px">
              <div class="h" role="row"><span>${e.name}</span><span>${e.camera}</span><span>${e.date}</span><span>${e.state}</span><span>${e.origin}</span><span></span></div>
              ${s.map(a=>this.row(a))}
            </div>`:r`<div class="tbl"><div class="empty" data-fx-empty>${e.empty}</div></div>`}
      ${this.msg?r`<div class=${`msg ${this.msg.tone}`} role=${this.msg.tone==="err"?"alert":"status"} data-fx-msg>${this.msg.text}</div>`:o}
      ${this.createDialog()}
      ${this.deleteDialog()}
      ${this.moveDialog()}
    </div>`}};T.styles=ye;F([$({attribute:"recorder-id"})],T.prototype,"recorderId",2);F([$({attribute:!1})],T.prototype,"first",2);F([$({attribute:!1})],T.prototype,"cams",2);F([$({type:Boolean})],T.prototype,"allowed",2);F([$()],T.prototype,"tz",2);F([d()],T.prototype,"rows",2);F([d()],T.prototype,"enabled",2);F([d()],T.prototype,"failed",2);F([d()],T.prototype,"busy",2);F([d()],T.prototype,"draft",2);F([d()],T.prototype,"renaming",2);F([d()],T.prototype,"deleting",2);F([d()],T.prototype,"moving",2);T=F([E("frigate-exports-panel")],T);var fi=Object.defineProperty,mi=Object.getOwnPropertyDescriptor,J=(e,t,s,i)=>{for(var a=i>1?void 0:i?mi(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&fi(t,s,a),a};let B=class extends O{constructor(){super(...arguments),this.recorderId="",this.first=null,this.allowed=!1,this.tz="",this.rows=null,this.enabled=!1,this.failed="",this.busy=!1,this.toaster=new Ce(this,{ms:4e3}),this.draft=null,this.renaming=null,this.deleting=null}get msg(){return this.toaster.visible?{tone:this.toaster.tone,text:this.toaster.text}:null}connectedCallback(){super.connectedCallback(),this.load()}updated(e){e.has("recorderId")&&e.get("recorderId")!==void 0&&this.load()}async load(){if(!(!this.recorderId||!this.allowed))try{const e=await Wt(this.recorderId);this.rows=e.cases,this.enabled=e.enabled,this.failed=""}catch(e){this.failed=g(e),this.rows=[]}}flash(e,t){this.toaster.show(t,{tone:e})}changed(){this.dispatchEvent(new CustomEvent("frigate-changed",{bubbles:!0,composed:!0})),this.load()}refusal(e){return we(e)?u().control.settings.supervised.need:g(e)}async submitCreate(){const e=this.draft;if(!(!e||this.busy||!e.name.trim())){this.busy=!0;try{const t=await Ps(this.recorderId,{name:e.name.trim(),description:e.description.trim()||null,...e.supervised?{supervised:!0}:{}});this.draft=null,this.flash("ok",t.verified?u().control.settings.cases.created:u().control.unverified),this.changed()}catch(t){this.draft={...e,error:this.refusal(t)}}finally{this.busy=!1}}}async saveRename(){const e=this.renaming;if(!(!e||this.busy||!e.name.trim())){this.busy=!0;try{const t=await Ts(this.recorderId,e.id,e.name.trim(),e.supervised);this.renaming=null,this.flash("ok",t.verified?u().control.settings.cases.renamed:u().control.unverified),this.changed()}catch(t){this.flash("err",this.refusal(t))}finally{this.busy=!1}}}async confirmDelete(){const e=this.deleting;if(!(!e||this.busy||!De(e.typed,e.row.name))){this.busy=!0;try{const t=await Is(this.recorderId,e.row.id,e.supervised);this.deleting=null,this.flash("ok",t.verified?u().control.settings.cases.deleted:u().control.unverified),this.changed()}catch(t){this.deleting={...e,error:this.refusal(t)}}finally{this.busy=!1}}}createDialog(){const e=this.draft;if(!e)return o;const t=u().control.settings.cases,s=u().control,i=!!this.first&&this.first.can_supervise&&!this.first.done.case_create;return r`<sw-dialog open heading=${t.create} data-fc-create @close=${()=>this.draft=null}>
      <div class="form">
        <label>${t.name}<input type="text" maxlength="80" data-fc-name .value=${e.name} @input=${a=>this.draft={...e,name:a.target.value}} /></label>
        <label>${t.description}<input type="text" maxlength="200" data-fc-description .value=${e.description} @input=${a=>this.draft={...e,description:a.target.value}} /></label>
        ${Y(this.first,"case_create",e.supervised,a=>this.draft={...e,supervised:a},"case_create")}
        ${e.error?r`<div class="err" role="alert" data-fc-error>${e.error}</div>`:o}
      </div>
      <sw-button slot="footer" @click=${()=>this.draft=null}>${s.cancel}</sw-button>
      <sw-button slot="footer" variant="primary" icon="case" data-fc-create-ok ?disabled=${this.busy||!e.name.trim()||i&&!e.supervised} @click=${()=>void this.submitCreate()}>${t.create}</sw-button>
    </sw-dialog>`}deleteDialog(){const e=this.deleting;if(!e)return o;const t=u().control.settings.cases,s=u().control.settings.exports,i=u().control,a=!!this.first&&this.first.can_supervise&&!this.first.done.case_delete;return r`<sw-dialog open heading=${t.deleteTitle} subheading=${e.row.name} data-fc-delete @close=${()=>this.deleting=null}>
      <div class="form">
        <p class="dialog-text">${s.deleteText}</p>
        <input type="text" data-fc-delete-typed aria-label=${t.name} .value=${e.typed} @input=${n=>this.deleting={...e,typed:n.target.value}} />
        ${Y(this.first,"case_delete",e.supervised,n=>this.deleting={...e,supervised:n},"case_delete")}
        ${e.error?r`<div class="err" role="alert" data-fc-error>${e.error}</div>`:o}
      </div>
      <sw-button slot="footer" @click=${()=>this.deleting=null}>${i.cancel}</sw-button>
      <sw-button slot="footer" variant="danger" icon="trash" data-fc-delete-ok ?disabled=${this.busy||!De(e.typed,e.row.name)||a&&!e.supervised} @click=${()=>void this.confirmDelete()}>${s.delete}</sw-button>
    </sw-dialog>`}row(e){const t=u().control.settings.cases,s=u().control.settings.exports,i=u().control,a=this.renaming?.id===e.id?this.renaming:null,n=this.enabled&&e.arx_created;return r`<div class="r" role="row" data-fc-row=${e.id} data-arx=${String(e.arx_created)}>
      <div class="c main" role="cell">
        ${a?r`<span class="inline"><input type="text" maxlength="80" data-fc-rename-input aria-label=${t.name} .value=${a.name} ?disabled=${this.busy}
                @input=${p=>this.renaming={...a,name:p.target.value}}
                @keydown=${p=>{p.key==="Enter"&&this.saveRename(),p.key==="Escape"&&(this.renaming=null)}} />
              <sw-button size="sm" variant="primary" iconOnly icon="check" label=${i.confirm} data-fc-rename-save ?disabled=${this.busy||!a.name.trim()} @click=${()=>void this.saveRename()}></sw-button>
              <sw-button size="sm" variant="ghost" iconOnly icon="close" label=${i.cancel} @click=${()=>this.renaming=null}></sw-button></span>`:r`<b title=${e.name}>${e.name||e.id}</b>`}
        ${a?Y(this.first,"case_rename",a.supervised,p=>this.renaming={...a,supervised:p},"case_rename"):o}
      </div>
      <div class="c sub muted" role="cell" title=${e.description}>${e.arx_created?o:r`<span class="fold" data-fc-fold-origin>${s.foreign} ·&nbsp;</span>`}${e.description||ce(e.created_at,this.tz||void 0)}</div>
      <div class="c ltr muted" role="cell">${ce(e.created_at,this.tz||void 0)}</div>
      <div class="c muted" role="cell">${e.arx_created?s.arx:s.foreign}</div>
      <div class="c acts" role="cell">
        ${n&&!a?r`<sw-button size="sm" variant="ghost" iconOnly icon="edit" label=${s.rename} data-fc-rename ?disabled=${this.busy||de(this.first,"case_rename")} @click=${()=>this.renaming={id:e.id,name:e.name,supervised:!1}}></sw-button>`:o}
        ${n?r`<sw-button size="sm" variant="ghost" iconOnly icon="trash" label=${s.delete} data-fc-delete-btn ?disabled=${this.busy||de(this.first,"case_delete")} @click=${()=>this.deleting={row:e,typed:"",supervised:!1,error:""}}></sw-button>`:o}
      </div>
    </div>`}render(){if(!this.allowed)return o;const e=u().control.settings.cases,t=u().control.settings,s=this.rows,i=this.enabled&&!de(this.first,"case_create");return r`<div class="panel" data-frigate-cases>
      <div class="head">
        <h4>${t.tabs.cases}</h4>
        <span class="inline">
          ${this.enabled?o:r`<span class="chip warn" data-fc-off>${t.classOff}</span>`}
          ${this.first&&!this.first.done.case_create?r`<span class="chip" data-fc-first-pending>${t.firstPending}</span>`:o}
          <sw-button size="sm" variant="primary" icon="plus" data-fc-new ?disabled=${!i} @click=${()=>this.draft={name:"",description:"",supervised:!1,error:""}}>${e.create}</sw-button>
        </span>
      </div>
      ${this.failed?r`<div class="msg err" role="alert" data-fc-failed>${this.failed}</div>`:o}
      ${s===null?o:s.length?r`<div class="tbl" role="table" style="--cols: minmax(140px, 1.4fr) minmax(120px, 1.6fr) 110px 70px 88px">
              <div class="h" role="row"><span>${e.name}</span><span>${e.description}</span><span>${e.createdAt}</span><span>${e.origin}</span><span></span></div>
              ${s.map(a=>this.row(a))}
            </div>`:r`<div class="tbl"><div class="empty" data-fc-empty>${e.empty}</div></div>`}
      ${this.msg?r`<div class=${`msg ${this.msg.tone}`} role=${this.msg.tone==="err"?"alert":"status"} data-fc-msg>${this.msg.text}</div>`:o}
      ${this.createDialog()}
      ${this.deleteDialog()}
    </div>`}};B.styles=ye;J([$({attribute:"recorder-id"})],B.prototype,"recorderId",2);J([$({attribute:!1})],B.prototype,"first",2);J([$({type:Boolean})],B.prototype,"allowed",2);J([$()],B.prototype,"tz",2);J([d()],B.prototype,"rows",2);J([d()],B.prototype,"enabled",2);J([d()],B.prototype,"failed",2);J([d()],B.prototype,"busy",2);J([d()],B.prototype,"draft",2);J([d()],B.prototype,"renaming",2);J([d()],B.prototype,"deleting",2);B=J([E("frigate-cases-panel")],B);var bi=Object.defineProperty,gi=Object.getOwnPropertyDescriptor,P=(e,t,s,i)=>{for(var a=i>1?void 0:i?gi(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&bi(t,s,a),a};let R=class extends O{constructor(){super(...arguments),this.recorderId="",this.first=null,this.cams=[],this.changes=[],this.enabled=!1,this.allowed=!1,this.tz="",this.camera="",this.label="",this.subLabel="",this.duration="30",this.openEnded=!1,this.supervised=!1,this.endSupervised=!1,this.busy=!1,this.error="",this.toaster=new Ce(this,{ms:4e3})}get msg(){return this.toaster.visible?{tone:this.toaster.tone,text:this.toaster.text}:null}flash(e,t){this.toaster.show(t,{tone:e})}changed(){this.dispatchEvent(new CustomEvent("frigate-changed",{bubbles:!0,composed:!0}))}refusal(e){return we(e)?u().control.settings.supervised.need:g(e)}async create(){const e=u().control.settings.events,t=this.camera||this.cams.find(i=>i.enabled)?.id||"",s=this.openEnded?null:Number(this.duration);if(!t)return void(this.error=u().control.settings.exports.chooseCamera);if(!this.label.trim())return void(this.error=e.labelError);if(s!==null&&(!Number.isInteger(s)||s<1||s>ft))return void(this.error=e.durationError);this.busy=!0,this.error="";try{const i=await Ds(this.recorderId,t,{label:this.label.trim(),duration_s:s,sub_label:this.subLabel.trim()||null,...this.supervised?{supervised:!0}:{}});this.label="",this.subLabel="",this.flash("ok",i.verified?e.created:u().control.unverified),this.changed()}catch(i){this.error=this.refusal(i)}finally{this.busy=!1}}async end(e){this.busy=!0;try{const t=await js(this.recorderId,e,this.endSupervised);this.flash("ok",t.verified?u().control.settings.events.ended:u().control.unverified),this.changed()}catch(t){this.flash("err",this.refusal(t))}finally{this.busy=!1}}camName(e){return this.cams.find(t=>t.id===e)?.name??e??""}render(){if(!this.allowed)return o;const e=u().control.settings.events,t=u().control.settings,s=this.cams.filter(c=>c.enabled).map(c=>({id:c.id,label:c.name})),i=this.camera||s[0]?.id||"",a=!!this.first&&this.first.can_supervise&&!this.first.done.event_create,n=this.enabled&&!de(this.first,"event_create")&&s.length>0,p=As(this.changes);return r`<div class="panel" data-frigate-events>
      <div class="head">
        <h4>${e.create}</h4>
        <span class="inline">
          ${this.enabled?o:r`<span class="chip warn" data-fe-off>${t.classOff}</span>`}
          ${this.first&&!this.first.done.event_create?r`<span class="chip" data-fe-first-pending>${t.firstPending}</span>`:o}
        </span>
      </div>
      <div class="form" data-fe-form>
        <div class="two">
          <label>${e.camera}<sw-dropdown block data-fe-camera .label=${e.camera} .placeholder=${e.camera} .value=${i} .items=${s} @change=${c=>this.camera=c.detail.id}></sw-dropdown></label>
          <label>${e.label}<input type="text" maxlength="40" data-fe-label .value=${this.label} ?disabled=${!n} @input=${c=>this.label=c.target.value} /></label>
        </div>
        <div class="two">
          <label>${e.subLabel}<input type="text" maxlength="60" data-fe-sub-label .value=${this.subLabel} ?disabled=${!n} @input=${c=>this.subLabel=c.target.value} /></label>
          <label>${e.duration}<input type="number" min="1" max=${ft} step="1" data-fe-duration .value=${this.duration} ?disabled=${!n||this.openEnded} @input=${c=>this.duration=c.target.value} /></label>
        </div>
        <label class="row"><sw-toggle size="sm" labelHidden in-label label=${e.openEnded} data-fe-open .checked=${this.openEnded} ?disabled=${!n} @change=${c=>this.openEnded=_e(c)}></sw-toggle><span>${e.openEnded}</span></label>
        ${Y(this.first,"event_create",this.supervised,c=>this.supervised=c,"event_create")}
        ${this.error?r`<div class="err" role="alert" data-fe-error>${this.error}</div>`:o}
        <div class="inline"><sw-button size="sm" variant="primary" icon="plus" data-fe-create ?disabled=${this.busy||!n||a&&!this.supervised} @click=${()=>void this.create()}>${e.create}</sw-button></div>
      </div>
      <h5>${e.openList}</h5>
      ${p.length?r`<div class="tbl" role="table" style="--cols: minmax(120px, 1.4fr) minmax(100px, 1fr) 110px 110px 80px">
            <div class="h" role="row"><span>${e.label}</span><span>${e.camera}</span><span>${u().review.time}</span><span>${u().control.settings.by}</span><span></span></div>
            ${p.map(c=>r`<div class="r" role="row" data-fe-open-row=${c.id}>
              <div class="c main" role="cell"><b>${c.label}</b>${c.sub_label?r` <span class="muted">· ${c.sub_label}</span>`:o}${c.status==="unverified"?r` <span class="chip warn">${t.unverified}</span>`:o}</div>
              <div class="c sub muted" role="cell">${this.camName(c.camera_id)} · ${ce(c.at,this.tz||void 0)}</div>
              <div class="c ltr muted" role="cell">${ce(c.at,this.tz||void 0)}</div>
              <div class="c muted" role="cell">${c.actor??""}</div>
              <div class="c acts" role="cell"><sw-button size="sm" icon="stopSquare" data-fe-end ?disabled=${this.busy||!this.enabled||de(this.first,"event_end")} @click=${()=>void this.end(c.id)}>${e.end}</sw-button></div>
            </div>`)}
          </div>
          ${Y(this.first,"event_end",this.endSupervised,c=>this.endSupervised=c,"event_end")}`:r`<div class="tbl"><div class="empty" data-fe-empty>${e.empty}</div></div>`}
      ${this.msg?r`<div class=${`msg ${this.msg.tone}`} role=${this.msg.tone==="err"?"alert":"status"} data-fe-msg>${this.msg.text}</div>`:o}
    </div>`}};R.styles=ye;P([$({attribute:"recorder-id"})],R.prototype,"recorderId",2);P([$({attribute:!1})],R.prototype,"first",2);P([$({attribute:!1})],R.prototype,"cams",2);P([$({attribute:!1})],R.prototype,"changes",2);P([$({type:Boolean})],R.prototype,"enabled",2);P([$({type:Boolean})],R.prototype,"allowed",2);P([$()],R.prototype,"tz",2);P([d()],R.prototype,"camera",2);P([d()],R.prototype,"label",2);P([d()],R.prototype,"subLabel",2);P([d()],R.prototype,"duration",2);P([d()],R.prototype,"openEnded",2);P([d()],R.prototype,"supervised",2);P([d()],R.prototype,"endSupervised",2);P([d()],R.prototype,"busy",2);P([d()],R.prototype,"error",2);R=P([E("frigate-manual-events")],R);var wi=Object.defineProperty,$i=Object.getOwnPropertyDescriptor,se=(e,t,s,i)=>{for(var a=i>1?void 0:i?$i(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&wi(t,s,a),a};let U=class extends O{constructor(){super(...arguments),this.recorderId="",this.first=null,this.cams=[],this.canPlayback=!1,this.camera="",this.start=Be(Math.floor(Date.now()/1e3)-600),this.end=Be(Math.floor(Date.now()/1e3)),this.supervised=!1,this.error="",this.viewer=null}clipAddress(){const e=u().control.settings.supervision,t=Ae(this.start),s=Ae(this.end),i=this.camera||this.cams.find(a=>a.enabled)?.id||"";return i?t==null||s==null||s<=t||s-t>Bs||s>Date.now()/1e3+60?(this.error=e.clipRangeError,null):(this.error="",Ls(this.recorderId,i,t,s,this.supervised)):(this.error=u().control.settings.exports.chooseCamera,null)}openClip(){const e=this.clipAddress();e&&(this.dispatchEvent(new CustomEvent("frigate-clip-open",{detail:{url:e},bubbles:!0,composed:!0})),window.open(e,"_blank","noopener"))}playClip(){const e=this.clipAddress();e&&(this.dispatchEvent(new CustomEvent("frigate-clip-open",{detail:{url:e},bubbles:!0,composed:!0})),this.viewer={url:e,state:"loading"})}viewerDialog(){const e=this.viewer;if(!e)return o;const t=u().control.settings.supervision,s=this.cams.find(i=>i.id===(this.camera||this.cams.find(a=>a.enabled)?.id))?.name??"";return r`<sw-dialog open wide heading=${t.clipTitle} subheading=${s} data-fs-viewer @close=${()=>this.viewer=null}>
      <div class="clip" data-state=${e.state} data-fs-clip-state=${e.state}>
        <video controls playsinline preload="metadata" src=${e.url} data-fs-video
          @loadeddata=${()=>this.viewer=e.url===this.viewer?.url?{url:e.url,state:"ready"}:this.viewer}
          @error=${()=>this.viewer=e.url===this.viewer?.url?{url:e.url,state:"error"}:this.viewer}></video>
        <div class="state">${e.state==="error"?r`<sw-icon name="warning" size="18"></sw-icon>${t.clipError}`:r`<sw-icon class="spin" name="clock" size="18"></sw-icon>${t.clipLoading}`}</div>
      </div>
      <sw-button slot="footer" variant="ghost" icon="share" data-fs-viewer-tab @click=${()=>window.open(e.url,"_blank","noopener")}>${t.openTab}</sw-button>
      <sw-button slot="footer" data-fs-viewer-close @click=${()=>this.viewer=null}>${t.close}</sw-button>
    </sw-dialog>`}render(){const e=u().control.settings.supervision,t=u().control.settings,s=this.first,i=this.cams.filter(c=>c.enabled).map(c=>({id:c.id,label:c.name})),a=this.camera||i[0]?.id||"",n=!!s&&s.can_supervise&&!s.done.clip_read,p=!!s&&!s.done.clip_read&&!s.can_supervise;return r`<div class="panel" data-frigate-supervision>
      <div class="head"><h4>${e.title}</h4></div>
      <p class="note">${e.intro}</p>
      ${s?r`<div class="tbl" role="table" style="--cols: minmax(160px, 1fr) 110px" data-fs-kinds>
            ${Ms.map(c=>r`<div class="r" role="row" data-fs-kind=${c} data-done=${String(!!s.done[c])}>
              <div class="c main" role="cell">${t.kinds[c]}</div>
              <div class="c acts" role="cell"><span class=${`chip ${s.done[c]?"ok":""}`}>${s.done[c]?e.done:e.pending}</span></div>
            </div>`)}
          </div>`:r`<div class="msg err" data-fs-failed>${t.unavailable}</div>`}
      ${this.canPlayback&&i.length?r`<h5>${e.clipTitle}</h5>
          <p class="note">${e.clipText}</p>
          <div class="form" data-fs-clip>
            <label>${t.exports.camera}<sw-dropdown block data-fs-camera .label=${t.exports.camera} .placeholder=${t.exports.camera} .value=${a} .items=${i} @change=${c=>this.camera=c.detail.id}></sw-dropdown></label>
            <div class="two">
              <label>${t.exports.from}<input type="datetime-local" lang=${Ie()} data-fs-start .value=${this.start} @input=${c=>this.start=c.target.value} /></label>
              <label>${t.exports.to}<input type="datetime-local" lang=${Ie()} data-fs-end .value=${this.end} @input=${c=>this.end=c.target.value} /></label>
            </div>
            ${Y(s,"clip_read",this.supervised,c=>this.supervised=c,"clip_read")}
            ${this.error?r`<div class="err" role="alert" data-fs-error>${this.error}</div>`:o}
            <div class="inline">
              <sw-button size="sm" variant="primary" icon="play" data-fs-play ?disabled=${p||n&&!this.supervised} @click=${()=>this.playClip()}>${e.play}</sw-button>
              <sw-button size="sm" variant="ghost" icon="share" data-fs-open ?disabled=${p||n&&!this.supervised} @click=${()=>this.openClip()}>${e.openTab}</sw-button>
            </div>
          </div>`:o}
      ${this.viewerDialog()}
    </div>`}};U.styles=[ye,j`
    .clip {
      position: relative;
      inline-size: 100%;
      aspect-ratio: 16 / 9;
      border-radius: var(--sw-r-md);
      background: var(--sw-video-bg);
      overflow: hidden;
      direction: ltr;
    }
    .clip video {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      background: var(--sw-video-bg);
    }
    .clip .state {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--sw-s-2);
      color: rgba(255, 255, 255, 0.82);
      font-size: var(--sw-fs-sm);
      pointer-events: none;
    }
    .clip[data-state='ready'] .state {
      display: none;
    }
    .clip[data-state='error'] video {
      visibility: hidden;
    }
    .clip .spin {
      animation: fs-spin 1.2s linear infinite;
    }
    @keyframes fs-spin {
      to { transform: rotate(360deg); }
    }
    @media (prefers-reduced-motion: reduce) {
      .clip .spin {
        animation: none;
      }
    }
  `];se([$({attribute:"recorder-id"})],U.prototype,"recorderId",2);se([$({attribute:!1})],U.prototype,"first",2);se([$({attribute:!1})],U.prototype,"cams",2);se([$({type:Boolean})],U.prototype,"canPlayback",2);se([d()],U.prototype,"camera",2);se([d()],U.prototype,"start",2);se([d()],U.prototype,"end",2);se([d()],U.prototype,"supervised",2);se([d()],U.prototype,"error",2);se([d()],U.prototype,"viewer",2);U=se([E("frigate-supervision")],U);var yi=Object.defineProperty,ki=Object.getOwnPropertyDescriptor,be=(e,t,s,i)=>{for(var a=i>1?void 0:i?ki(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&yi(t,s,a),a};let ne=class extends O{constructor(){super(...arguments),this.src=null,this.aspect=16/9,this.zones=[],this.selected=null,this.points=[],this.editing=!1,this.broken=!1,this.drag=null,this.swallowClick=!1}rect(){return this.renderRoot.querySelector(".stage").getBoundingClientRect()}emit(e){this.dispatchEvent(new CustomEvent("zone-points",{detail:{points:e},bubbles:!0,composed:!0}))}onStageClick(e){if(this.swallowClick){this.swallowClick=!1;return}!this.editing||e.target.closest(".h, .m")||this.points.length>=40||this.emit([...this.points,mt(e.clientX,e.clientY,this.rect())])}onDown(e,t){this.editing&&(t.stopPropagation(),t.preventDefault(),t.currentTarget.setPointerCapture(t.pointerId),this.drag={index:e,id:t.pointerId})}mid(e){const t=this.points[e],s=this.points[(e+1)%this.points.length],i=a=>Math.round(a*1e4)/1e4;return[i((t[0]+s[0])/2),i((t[1]+s[1])/2)]}insertAt(e,t){if(!this.editing||this.points.length>=40)return;const s=[...this.points.slice(0,e+1),this.mid(e),...this.points.slice(e+1)];t&&(t.stopPropagation(),t.preventDefault(),this.renderRoot.querySelector(".stage").setPointerCapture(t.pointerId),this.drag={index:e+1,id:t.pointerId},this.swallowClick=!0),this.emit(s),t||this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-zone-handle="${e+1}"]`)?.focus())}onMove(e){if(!this.drag||this.drag.id!==e.pointerId)return;const t=this.points.slice();t[this.drag.index]=mt(e.clientX,e.clientY,this.rect()),this.emit(t)}onUp(e){this.drag?.id===e.pointerId&&(this.drag=null)}onKey(e,t){if(!this.editing)return;const s=t.shiftKey?.02:.005,i={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,-s],ArrowDown:[0,s]};if(i[t.key]){t.preventDefault();const[a,n]=this.points[e],p=y=>Math.round(Math.min(1,Math.max(0,y))*1e4)/1e4,c=this.points.slice();c[e]=[p(a+i[t.key][0]),p(n+i[t.key][1])],this.emit(c)}else(t.key==="Delete"||t.key==="Backspace")&&(t.preventDefault(),this.emit(this.points.filter((a,n)=>n!==e)))}pick(e,t){this.editing||(t.stopPropagation(),this.dispatchEvent(new CustomEvent("zone-pick",{detail:{name:e},bubbles:!0,composed:!0})))}centroid(e){const t=e.length||1;return[e.reduce((s,i)=>s+i[0],0)/t,e.reduce((s,i)=>s+i[1],0)/t]}render(){const e=u().control.settings.config,t=1e3,s=Math.round(1e3/(this.aspect>0?this.aspect:16/9)),i=n=>n.map(([p,c])=>`${(p*t).toFixed(1)},${(c*s).toFixed(1)}`).join(" "),a=this.zones.filter(n=>n.points&&n.name!==this.selected);return r`<div class=${`stage ${this.editing?"editing":""}`} dir="ltr" style=${`aspect-ratio: ${t} / ${s}`} data-zone-stage
        @click=${n=>this.onStageClick(n)} @pointermove=${n=>this.onMove(n)} @pointerup=${n=>this.onUp(n)} @pointercancel=${n=>this.onUp(n)}>
      ${this.src&&!this.broken?r`<img src=${this.src} alt="" draggable="false" @error=${()=>this.broken=!0} />`:r`<div class="noframe" data-zone-noframe>${e.noFrame}</div>`}
      <svg viewBox=${`0 0 ${t} ${s}`} preserveAspectRatio="none" aria-hidden="true">
        ${a.map(n=>dt`<polygon class=${`zone ${this.editing?"dim":""}`} points=${i(n.points)} data-zone-shape=${n.name} @click=${p=>this.pick(n.name,p)}></polygon>`)}
        ${this.selected!==null&&this.points.length>=2?dt`<polygon class="draft" points=${i(this.points)} data-zone-draft></polygon>`:o}
      </svg>
      ${a.map(n=>{const[p,c]=this.centroid(n.points);return r`<span class="name" style=${`left:${p*100}%;top:${c*100}%`}>${n.name}</span>`})}
      ${this.selected!==null&&this.editing&&this.points.length>=2&&this.points.length<40?this.points.map((n,p)=>p===this.points.length-1&&this.points.length<3?o:r`<button type="button" class="m" style=${`left:${this.mid(p)[0]*100}%;top:${this.mid(p)[1]*100}%`}
            aria-label=${`${e.insertPoint} ${p+2}`} title=${e.insertPoint} data-zone-mid=${p} @pointerdown=${c=>this.insertAt(p,c)} @click=${c=>c.stopPropagation()}
            @keydown=${c=>{(c.key==="Enter"||c.key===" ")&&(c.preventDefault(),this.insertAt(p))}}></button>`):o}
      ${this.selected!==null?this.points.map(([n,p],c)=>r`<button type="button" class=${`h ${c===0?"first":""}`} style=${`left:${n*100}%;top:${p*100}%`} aria-label=${`${e.points} ${c+1}`}
            data-zone-handle=${c} ?disabled=${!this.editing} @pointerdown=${y=>this.onDown(c,y)} @keydown=${y=>this.onKey(c,y)}></button>`):o}
    </div>`}};ne.styles=j`
    ${ze}
    .stage {
      position: relative;
      inline-size: 100%;
      border-radius: var(--sw-r-md);
      overflow: hidden;
      background: var(--sw-surface-3);
      border: 1px solid var(--sw-border);
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
    }
    .stage.editing {
      cursor: crosshair;
    }
    img {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      object-fit: fill;
      display: block;
      pointer-events: none;
    }
    .noframe {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    svg {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
    }
    .zone {
      fill: color-mix(in srgb, var(--sw-accent) 18%, transparent);
      stroke: var(--sw-accent);
      stroke-width: 2;
      vector-effect: non-scaling-stroke;
      cursor: pointer;
    }
    .zone.dim {
      fill: color-mix(in srgb, var(--sw-text-3) 10%, transparent);
      stroke: color-mix(in srgb, var(--sw-text) 55%, transparent);
      cursor: default;
    }
    .draft {
      fill: color-mix(in srgb, var(--sw-warning, var(--sw-stale-text)) 22%, transparent);
      stroke: var(--sw-warning, var(--sw-stale-text));
      stroke-width: 2.5;
      stroke-dasharray: 6 4;
      vector-effect: non-scaling-stroke;
      pointer-events: none;
    }
    .name {
      position: absolute;
      transform: translate(-50%, -50%);
      padding: 1px 6px;
      border-radius: var(--sw-r-pill);
      background: color-mix(in srgb, var(--sw-surface) 85%, transparent);
      color: var(--sw-text);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      pointer-events: none;
      white-space: nowrap;
      direction: ltr;
    }
    .h {
      position: absolute;
      inline-size: 32px;
      block-size: 32px;
      margin: -16px 0 0 -16px;
      padding: 0;
      border: 0;
      background: transparent;
      display: grid;
      place-items: center;
      cursor: grab;
      touch-action: none;
    }
    .h::before {
      content: '';
      inline-size: 14px;
      block-size: 14px;
      border-radius: 50%;
      background: var(--sw-surface);
      border: 2px solid var(--sw-warning, var(--sw-stale-text));
      box-shadow: var(--sw-shadow-1);
    }
    .h.first::before {
      background: var(--sw-warning, var(--sw-stale-text));
    }
    .h:focus-visible {
      outline: none;
    }
    .h:focus-visible::before {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    .h:active {
      cursor: grabbing;
    }
    /* the midpoint of an edge: a smaller, hollow handle that inserts a point */
    .m {
      position: absolute;
      inline-size: 28px;
      block-size: 28px;
      margin: -14px 0 0 -14px;
      padding: 0;
      border: 0;
      background: transparent;
      display: grid;
      place-items: center;
      cursor: copy;
      touch-action: none;
      opacity: 0.75;
    }
    .m::before {
      content: '';
      inline-size: 9px;
      block-size: 9px;
      border-radius: 50%;
      background: color-mix(in srgb, var(--sw-surface) 80%, transparent);
      border: 2px dashed var(--sw-warning, var(--sw-stale-text));
      box-sizing: border-box;
    }
    .m:hover,
    .m:focus-visible {
      opacity: 1;
    }
    .m:focus-visible {
      outline: none;
    }
    .m:focus-visible::before {
      outline: 2px solid var(--sw-focus);
      outline-offset: 2px;
    }
  `;be([$()],ne.prototype,"src",2);be([$({type:Number})],ne.prototype,"aspect",2);be([$({attribute:!1})],ne.prototype,"zones",2);be([$()],ne.prototype,"selected",2);be([$({attribute:!1})],ne.prototype,"points",2);be([$({type:Boolean})],ne.prototype,"editing",2);be([d()],ne.prototype,"broken",2);ne=be([E("frigate-zone-editor")],ne);var xi=Object.defineProperty,_i=Object.getOwnPropertyDescriptor,I=(e,t,s,i)=>{for(var a=i>1?void 0:i?_i(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&xi(t,s,a),a};let S=class extends O{constructor(){super(...arguments),this.recorderId="",this.cams=[],this.enabled=!1,this.schema=null,this.cameraId="",this.view=null,this.failed=!1,this.loading=!1,this.mode="zones",this.draft=null,this.values={},this.pending=null,this.supervised=!1,this.dialogError="",this.busy=!1,this.toaster=new Ce(this,{ms:4e3})}get msg(){return this.toaster.visible?{tone:this.toaster.tone,text:this.toaster.text}:null}connectedCallback(){super.connectedCallback(),Vs(this.recorderId).then(e=>this.schema=e).catch(()=>this.failed=!0)}updated(e){if((e.has("cams")||e.has("recorderId"))&&!this.cameraId){const t=this.cams.find(s=>s.enabled);t&&this.pickCamera(t.id)}}async pickCamera(e){this.cameraId=e,this.draft=null,await this.reload()}async reload(){if(!this.cameraId)return;const e=this.cameraId;this.loading=!0;try{const t=await Fs(this.recorderId,e);if(e!==this.cameraId)return;this.view=t,this.values={},this.failed=!1}catch{if(e!==this.cameraId)return;this.view=null,this.failed=!0}finally{e===this.cameraId&&(this.loading=!1)}}flash(e,t){this.toaster.show(t,{tone:e})}startNew(){this.draft={name:"",isNew:!0,points:[],objects:[],inertia:"",loitering:""}}select(e){e.points&&(this.draft={name:e.name,isNew:!1,points:e.points.map(t=>[t[0],t[1]]),objects:[...e.objects],inertia:e.inertia==null?"":String(e.inertia),loitering:e.loitering_time==null?"":String(e.loitering_time)})}draftErrors(){const e=u().control.settings.config,t=this.draft;if(!t||!this.view)return{name:null,poly:null,num:null};const s=t.isNew?bt(t.name,this.view.camera_key,this.view.zones.map(p=>p.name)):null,i=gt(t.points),a=this.schema?.zone.fields??[],n=(p,c)=>{const y=a.find(A=>A.key===p);return!!y&&"error"in Ke(y,c)};return{name:s&&t.name?e.nameError[s]:null,poly:i&&t.points.length?e.polyError[i]:null,num:n("inertia",t.inertia)||n("loitering_time",t.loitering)?e.rangeError:null}}canSaveZone(){const e=this.draft;if(!e||!this.view?.writable)return!1;const t=this.draftErrors();return!t.name&&!t.poly&&!t.num&&!gt(e.points)&&(!e.isNew||!bt(e.name,this.view.camera_key,this.view.zones.map(s=>s.name)))}toggleObject(e){if(!this.draft)return;const t=this.draft.objects.includes(e);this.draft={...this.draft,objects:t?this.draft.objects.filter(s=>s!==e):[...this.draft.objects,e].sort()}}async saveZone(){const e=this.draft,t=i=>i.trim()===""?null:Number(i);return(await Ws(this.recorderId,this.cameraId,e.name,{points:e.points,objects:e.objects,inertia:t(e.inertia),loitering_time:t(e.loitering)},this.supervised)).verified}async removeZone(){return(await Us(this.recorderId,this.cameraId,this.draft.name,this.supervised)).verified}sectionFields(e){return(this.schema?.settings??[]).filter(t=>t.section===e)}current(e){return this.view?.settings[e.key]??null}edited(e){if(e.key in this.values)return this.values[e.key];const t=this.current(e);return e.type==="labels"?Array.isArray(t)?t:Array.isArray(e.default)?e.default:[]:t==null?"":String(t)}sectionDiff(e){const t={};for(const s of this.sectionFields(e)){if(!(s.key in this.values))continue;const i=this.values[s.key];let a;if(s.type==="labels")a=[...i].sort();else{const n=Ke(s,i);if("error"in n)return"error";a=n.value}Ks(s,this.current(s),a)||(t[s.key]=a)}return t}setValue(e,t){this.values={...this.values,[e]:t}}toggleLabel(e,t){const s=this.edited(e);this.setValue(e.key,s.includes(t)?s.filter(i=>i!==t):[...s,t].sort())}ask(e){this.pending=e,this.supervised=!1,this.dialogError=""}kindOf(e){return e.kind==="settings"?"config_settings":"config_zone"}async run(){const e=this.pending;if(!e)return;const t=u().control.settings.config;this.busy=!0;try{let s;if(e.kind==="zone")s=await this.saveZone();else if(e.kind==="delete")s=await this.removeZone();else{const i=this.sectionDiff(e.section);if(i==="error")throw new Error(t.rangeError);s=(await qs(this.recorderId,this.cameraId,e.section,i,this.supervised)).verified}this.pending=null,this.draft=null,this.flash("ok",e.kind==="delete"?t.deleted:s?t.saved:t.sent),this.dispatchEvent(new CustomEvent("frigate-changed",{bubbles:!0,composed:!0})),await this.reload()}catch(s){this.dialogError=we(s)?u().control.settings.supervised.need:s instanceof Error&&!("body"in s)?s.message:g(s)}finally{this.busy=!1}}dialog(){const e=this.pending,t=this.view;if(!e||!t)return o;const s=u().control.settings.config,i=u().control.settings,a=this.kindOf(e),n=t.can_supervise&&!t.first_write_done[a],p=!t.can_supervise&&!t.first_write_done[a],c=e.kind==="delete"?`${s.removeTitle}: ${this.draft?.name??""}`:s.confirmTitle;return r`<sw-dialog open heading=${c} data-fcp-confirm=${e.kind} @close=${()=>this.pending=null}>
      <div class="form">
        <p class="dialog-text">${s.confirmText}</p>
        ${n?r`<label class="sup" data-supervised-box=${a}><sw-toggle size="sm" labelHidden in-label label=${i.supervised.label} .checked=${this.supervised} @change=${y=>this.supervised=_e(y)}></sw-toggle><span><b>${i.supervised.label}</b> · ${i.supervised.hint}</span></label>`:o}
        ${p?r`<div class="err" data-fcp-blocked>${i.supervised.need}</div>`:o}
        ${this.dialogError?r`<div class="err" role="alert" data-fcp-error>${this.dialogError}</div>`:o}
      </div>
      <sw-button slot="footer" @click=${()=>this.pending=null}>${s.cancel}</sw-button>
      <sw-button slot="footer" variant=${e.kind==="delete"?"danger":"primary"} data-fcp-ok ?disabled=${this.busy||p||n&&!this.supervised} @click=${()=>void this.run()}>${u().control.confirm}</sw-button>
    </sw-dialog>`}labelText(e){return u().control.settings.config.labels[e]??e}zonesView(e){const t=u().control.settings.config,s=this.draft,i=e.frame.width&&e.frame.height?e.frame.width/e.frame.height:16/9,a=this.cams.find(x=>x.id===this.cameraId),n=a&&a.enabled?Hs(this.recorderId,this.cameraId):null,p=this.draftErrors(),c=!e.writable||this.busy,y=Array.from(new Set([...this.schema?.labels??[],...s?.objects??[]])),A=this.schema?.zone.max_zones??24;return r`<div class="grid" data-fcp-zones>
      <div>
        <frigate-zone-editor .src=${n} .aspect=${i} .zones=${e.zones} .selected=${s?s.name||"":null} .points=${s?.points??[]} ?editing=${!!s&&e.writable}
          @zone-points=${x=>s&&(this.draft={...s,points:x.detail.points})}
          @zone-pick=${x=>{const Oe=e.zones.find(Xt=>Xt.name===x.detail.name);Oe&&this.select(Oe)}}></frigate-zone-editor>
      </div>
      <div class="side">
        ${s?r`<div class="form" data-fcp-zone-form>
              ${s.isNew?r`<label>${t.name}<input dir="ltr" data-fcp-zone-name maxlength="40" autocomplete="off" .value=${s.name} ?disabled=${c} @input=${x=>this.draft={...s,name:x.target.value.trim()}} /></label>
                  ${p.name?r`<div class="err" data-fcp-name-error>${p.name}</div>`:o}`:r`<div class="head"><h4 dir="ltr">${s.name}</h4></div>`}
              ${e.writable?r`<p class="note">${t.draw}</p>`:o}
              <div class="inline">
                <span class="chip" data-fcp-points>${t.points}: ${s.points.length}</span>
                <sw-button size="sm" variant="ghost" data-fcp-undo-point ?disabled=${c||!s.points.length} @click=${()=>this.draft={...s,points:s.points.slice(0,-1)}}>${t.undoPoint}</sw-button>
                <sw-button size="sm" variant="ghost" data-fcp-clear ?disabled=${c||!s.points.length} @click=${()=>this.draft={...s,points:[]}}>${t.clear}</sw-button>
              </div>
              ${p.poly?r`<div class="err" data-fcp-poly-error>${p.poly}</div>`:o}
              <div class="field"><span class="lbl">${t.objects}${s.objects.length?o:r`<span>${t.allObjects}</span>`}</span>
                <div class="chips" data-fcp-zone-objects>${y.map(x=>r`<button type="button" aria-pressed=${String(s.objects.includes(x))} ?disabled=${c} data-label=${x} @click=${()=>this.toggleObject(x)}>${this.labelText(x)}</button>`)}</div>
              </div>
              <div class="two">
                <label>${t.inertia}<input type="number" inputmode="numeric" min="1" max="10" placeholder="3" data-fcp-inertia .value=${s.inertia} ?disabled=${c} @input=${x=>this.draft={...s,inertia:x.target.value}} /></label>
                <label>${t.loitering}<input type="number" inputmode="numeric" min="0" max="3600" placeholder="0" data-fcp-loitering .value=${s.loitering} ?disabled=${c} @input=${x=>this.draft={...s,loitering:x.target.value}} /></label>
              </div>
              ${p.num?r`<div class="err">${p.num}</div>`:o}
              <div class="acts">
                ${!s.isNew&&e.writable?r`<sw-button size="sm" variant="ghost" data-fcp-delete ?disabled=${this.busy} @click=${()=>this.ask({kind:"delete"})}>${t.remove}</sw-button>`:o}
                <sw-button size="sm" data-fcp-cancel @click=${()=>this.draft=null}>${t.cancel}</sw-button>
                ${e.writable?r`<sw-button size="sm" variant="primary" data-fcp-save ?disabled=${!this.canSaveZone()||this.busy} @click=${()=>this.ask({kind:"zone"})}>${t.save}</sw-button>`:o}
              </div>
            </div>`:r`${e.zones.length?r`<ul class="zl" data-fcp-zone-list>${e.zones.map(x=>r`<li><button type="button" data-zone=${x.name} ?disabled=${!x.points} title=${x.points?"":t.notEditable} @click=${()=>this.select(x)}>
                  <span class="zn">${x.name}</span><span class="zs">${x.objects.length?x.objects.map(Oe=>this.labelText(Oe)).join(", "):t.allObjects}</span></button></li>`)}</ul>`:r`<div class="empty" data-fcp-no-zones>${t.noZones}</div>`}
            ${e.writable?r`<div class="acts"><sw-button size="sm" icon="plus" data-fcp-new-zone ?disabled=${e.zones.length>=A} @click=${()=>this.startNew()}>${t.newZone}</sw-button></div>`:o}`}
      </div>
    </div>`}field(e,t){const s=u().control.settings.config,i=s.fields[e.key]??e.key,a=this.edited(e);if(e.type==="labels"){const p=Array.from(new Set([...this.schema?.labels??[],...a]));return r`<div class="field" data-fcp-field=${e.key}><span class="lbl">${i}</span>
        <div class="chips">${p.map(c=>r`<button type="button" aria-pressed=${String(a.includes(c))} ?disabled=${t} data-label=${c} @click=${()=>this.toggleLabel(e,c)}>${this.labelText(c)}</button>`)}</div>
      </div>`}const n="error"in Ke(e,a);return r`<label class="field" data-fcp-field=${e.key}><span class="lbl"><span>${i}</span>
        <button type="button" class="link" data-fcp-default ?disabled=${t||a===""} @click=${()=>this.setValue(e.key,"")}>${s.useDefault}</button></span>
      <input type="number" inputmode=${e.type==="int"?"numeric":"decimal"} min=${e.min??""} max=${e.max??""} step=${e.step??(e.type==="int"?1:"any")}
        placeholder=${e.default==null?"":`${s.defaultValue}: ${e.default}`} .value=${a} ?disabled=${t} aria-invalid=${String(n)}
        @input=${p=>this.setValue(e.key,p.target.value)} />
      ${n?r`<span class="err">${s.rangeError}</span>`:o}
    </label>`}settingsView(e){const t=u().control.settings.config,s=!e.writable||this.busy;return r`<div class="sections" data-fcp-settings>
      ${(this.schema?.sections??[]).map(i=>{const a=this.sectionDiff(i),n=a!=="error"&&Object.keys(a).length>0;return r`<div class="sect" data-fcp-section=${i}>
          <h4>${t.sections[i]??i}</h4>
          ${this.sectionFields(i).map(p=>this.field(p,s))}
          ${e.writable?r`<div class="acts"><sw-button size="sm" variant="primary" data-fcp-save-section=${i} ?disabled=${!n||this.busy} @click=${()=>this.ask({kind:"settings",section:i})}>${t.save}</sw-button></div>`:o}
        </div>`})}
    </div>`}render(){const e=u().control.settings.config,t=u().control.settings,s=this.cams.filter(a=>a.enabled).map(a=>({id:a.id,label:a.name}));if(!s.length)return r`<div class="panel"><div class="empty" data-fcp-no-cameras>${e.noCameras}</div></div>`;const i=this.view;return r`<div class="panel" data-frigate-config-panel>
      <div class="head">
        <div class="inline" style="min-inline-size: 200px; flex: 1 1 220px">
          <sw-dropdown block data-fcp-camera .label=${e.camera} .placeholder=${e.camera} .value=${this.cameraId} .items=${s} @change=${a=>void this.pickCamera(a.detail.id)}></sw-dropdown>
        </div>
        <div class="inline">
          ${this.enabled?i&&!i.writable?r`<span class="chip" data-fcp-read-only>${e.readOnly}</span>`:o:r`<span class="chip warn" data-fcp-class-off>${e.classOff}</span>`}
          <sw-segmented label=${t.tabs.config} value=${this.mode} @change=${a=>this.mode=a.detail.value}
            .options=${[{value:"zones",label:e.zones,attrs:{"data-fcp-mode":"zones"}},{value:"settings",label:e.settings,attrs:{"data-fcp-mode":"settings"}}]}></sw-segmented>
        </div>
      </div>
      ${this.failed?r`<div class="msg err" data-fcp-failed>${e.unavailable}</div>`:o}
      ${this.loading&&!i?r`<sw-state-panel state="loading" compact heading=${e.loading} data-fcp-loading></sw-state-panel>`:o}
      ${i&&!this.failed?r`<div class="body" ?data-busy=${this.loading}>${this.mode==="zones"?this.zonesView(i):this.settingsView(i)}</div>`:o}
      ${this.msg?r`<div class=${`msg ${this.msg.tone}`} role=${this.msg.tone==="err"?"alert":"status"} data-fcp-msg>${this.msg.text}</div>`:o}
      ${this.dialog()}
    </div>`}};S.styles=[ye,j`
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1.6fr) minmax(220px, 1fr);
      gap: var(--sw-s-3);
      align-items: start;
    }
    @container admin (max-width: 720px) {
      .grid {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .side {
      display: grid;
      gap: var(--sw-s-3);
      min-inline-size: 0;
    }
    .zl {
      list-style: none;
      margin: 0;
      padding: 0;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      overflow: hidden;
    }
    .zl li + li {
      border-block-start: 1px solid var(--sw-border);
    }
    .zl button {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      inline-size: 100%;
      min-block-size: 44px;
      padding: var(--sw-s-2) var(--sw-s-3);
      border: 0;
      background: transparent;
      color: var(--sw-text);
      font: inherit;
      text-align: start;
      cursor: pointer;
    }
    .zl button:hover,
    .zl button[aria-current='true'] {
      background: var(--sw-surface-2);
    }
    .zl button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: -2px;
    }
    .zl .zn {
      direction: ltr;
      unicode-bidi: isolate;
      font-weight: var(--sw-fw-medium);
    }
    .zl .zs {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .chips button {
      min-block-size: 32px;
      padding-inline: var(--sw-s-2);
      border-radius: var(--sw-r-pill);
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      color: var(--sw-text-2);
      font: inherit;
      font-size: var(--sw-fs-xs);
      cursor: pointer;
    }
    .chips button[aria-pressed='true'] {
      background: var(--sw-accent-soft);
      border-color: var(--sw-accent);
      color: var(--sw-accent-text);
    }
    .chips button:disabled {
      cursor: not-allowed;
      opacity: 0.6;
    }
    .chips button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .sect {
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      padding: var(--sw-s-3);
      display: grid;
      gap: var(--sw-s-3);
    }
    .sections {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: var(--sw-s-3);
    }
    .field {
      display: grid;
      gap: 4px;
    }
    .field .lbl {
      display: flex;
      justify-content: space-between;
      gap: var(--sw-s-2);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .field input {
      direction: ltr;
      text-align: start;
    }
    .link {
      border: 0;
      background: none;
      padding: 0;
      color: var(--sw-accent-text);
      font: inherit;
      font-size: var(--sw-fs-xs);
      cursor: pointer;
    }
    .link:disabled {
      color: var(--sw-text-3);
      cursor: default;
    }
    .acts {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
      justify-content: flex-end;
    }
    .body {
      transition: opacity var(--sw-t-fast) var(--sw-ease);
    }
    .body[data-busy] {
      opacity: 0.55;
      pointer-events: none;
    }
  `];I([$({attribute:"recorder-id"})],S.prototype,"recorderId",2);I([$({attribute:!1})],S.prototype,"cams",2);I([$({type:Boolean})],S.prototype,"enabled",2);I([d()],S.prototype,"schema",2);I([d()],S.prototype,"cameraId",2);I([d()],S.prototype,"view",2);I([d()],S.prototype,"failed",2);I([d()],S.prototype,"loading",2);I([d()],S.prototype,"mode",2);I([d()],S.prototype,"draft",2);I([d()],S.prototype,"values",2);I([d()],S.prototype,"pending",2);I([d()],S.prototype,"supervised",2);I([d()],S.prototype,"dialogError",2);I([d()],S.prototype,"busy",2);S=I([E("frigate-config-panel")],S);var zi=Object.defineProperty,Ci=Object.getOwnPropertyDescriptor,ae=(e,t,s,i)=>{for(var a=i>1?void 0:i?Ci(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&zi(t,s,a),a};const Ri=["classes","profiles","config","exports","cases","events","log","supervision"],Et={export_create:"export_delete",export_rename:"export_rename",case_create:"case_delete",case_rename:"case_rename",event_create:"event_end",config_zone:"config_zone",config_settings:"config_settings"};let K=class extends O{constructor(){super(...arguments),this.recorderId="",this.tab="classes",this.policy=null,this.profiles=null,this.changes=[],this.first=null,this.cams=[],this.failed=!1,this.busy=!1,this.toaster=new Ce(this,{ms:4e3}),this.undoing=null}get msg(){return this.toaster.visible?{tone:this.toaster.tone,text:this.toaster.text}:null}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.policy=await qe(this.recorderId),this.failed=!1}catch{this.failed=!0;return}const[e,t,s,i]=await Promise.allSettled([Gs(this.recorderId),wt(this.recorderId),$t(this.recorderId),Qs(this.recorderId)]);this.profiles=e.status==="fulfilled"?e.value:null,this.changes=t.status==="fulfilled"?t.value.changes:[],this.first=s.status==="fulfilled"?s.value:null,this.cams=i.status==="fulfilled"?i.value:[]}async afterWrite(){const[e,t,s]=await Promise.allSettled([wt(this.recorderId),$t(this.recorderId),qe(this.recorderId)]);e.status==="fulfilled"&&(this.changes=e.value.changes),t.status==="fulfilled"&&(this.first=t.value),s.status==="fulfilled"&&(this.policy=s.value)}flash(e,t){this.toaster.show(t,{tone:e})}async toggle(e,t){const s=t.currentTarget,i=s.checked;this.busy=!0;try{await Zs(this.recorderId,{[e]:i}),this.policy=await qe(this.recorderId),this.dispatchEvent(new CustomEvent("frigate-control-policy",{detail:{anyOn:this.policy.classes.some(a=>a.enabled)},bubbles:!0,composed:!0}))}catch(a){s.checked=!i,this.flash("err",g(a))}finally{this.busy=!1}}async rule(e,t){const s=t.currentTarget.value;this.busy=!0;try{const i=await Js(this.recorderId,{[e]:s||null});this.profiles&&(this.profiles={...this.profiles,rules:i.rules})}catch(i){this.flash("err",g(i)),this.load()}finally{this.busy=!1}}async undo(e,t,s=!1){this.busy=!0;try{await Xs(this.recorderId,e.id,t,s),this.undoing=null,this.flash("ok",u().control.settings.undone),this.afterWrite()}catch(i){this.undoing?this.undoing={...this.undoing,error:we(i)?u().control.settings.supervised.need:g(i)}:this.flash("err",we(i)?u().control.settings.supervised.need:g(i))}finally{this.busy=!1}}onUndo(e){const t=Et[e.kind],s=!!t&&!!this.first&&!this.first.done[t];e.class==="record"||e.class==="profile"||e.class==="config"||e.kind==="export_create"||e.kind==="case_create"||s?this.undoing={row:e,supervised:!1,error:""}:this.undo(e,!1)}timeText(e){try{return ss(new Date(e))}catch{return e}}statusTag(e){const t=u().control.settings;return e.status==="reverted"?r`<span class="tag" data-change-status="reverted">${t.reverted}</span>`:e.status==="failed"?r`<span class="tag bad" data-change-status="failed">${t.failed}</span>`:e.status==="unverified"?r`<span class="tag" data-change-status="unverified">${t.unverified}</span>`:o}classesTab(e){const t=u().control.settings,s=this.busy||!N("system.configure");return r`<div class="classes" data-fcs-classes>
      ${Ys(e).map(i=>r`<div class="row" data-fcs-class=${i.class}>
        <span class="name"><span>${t.classes[i.class]}</span>
          <span class="sub">${i.per_action?r`<span>${t.perAction}</span>`:o}${i.confirm_actions?.includes("delete")?r`<span>${t.confirmDelete}</span>`:o}<span dir="ltr">${i.permission}</span></span></span>
        <sw-toggle .checked=${i.enabled} ?disabled=${s||!i.available} labelHidden label=${t.classes[i.class]} data-fcs-toggle=${i.class} @change=${a=>void this.toggle(i.class,a)}></sw-toggle>
      </div>`)}
    </div>`}profilesTab(){const e=u().control.settings,t=this.profiles,s=this.busy||!N("system.configure");return r`${t&&t.names.length?r`<div data-fcs-rules>
        <h4>${e.rules}</h4>
        ${t.alarm_states.filter(i=>["disarmed","armed_home","armed_away","armed_night"].includes(i)).map(i=>r`<div class="row">
          <span>${Qe(i)}</span>
          <select aria-label=${Qe(i)} data-fcs-rule=${i} .value=${t.rules[i]??""} ?disabled=${s} @change=${a=>void this.rule(i,a)}>
            <option value="">${e.rulesNone}</option>
            ${t.names.map(a=>r`<option value=${a} ?selected=${t.rules[i]===a}>${a}</option>`)}
          </select>
        </div>`)}
      </div>`:o}
      <frigate-auto-profile recorder-id=${this.recorderId} .first=${this.first} .canConfigure=${N("system.configure")} .canProfile=${ue("analytics.profile")} @frigate-changed=${()=>void this.afterWrite()}></frigate-auto-profile>`}logTab(){const e=u().control.settings;return r`<div data-fcs-log>
      ${this.changes.length?r`<ul>${this.changes.map(t=>r`<li class="change" data-change=${t.id}>
            <span class="what"><span>${yt(t)}${this.statusTag(t)}</span><span class="meta">${this.timeText(t.at)}${t.actor?` · ${t.actor}`:""}${t.camera_key&&t.camera_key!=="*"?` · ${this.cams.find(s=>s.id===t.camera_id)?.name??t.camera_key}`:""}</span></span>
            ${t.reversible?r`<sw-button size="sm" variant="ghost" data-change-undo ?disabled=${this.busy} @click=${()=>this.onUndo(t)}>${e.undo}</sw-button>`:o}
          </li>`)}</ul>`:r`<p class="note" data-fcs-log-empty>${e.logEmpty}</p>`}
    </div>`}undoDialog(){const e=this.undoing;if(!e)return o;const t=u().control.settings,s=u().control,i=Et[e.row.kind],a=!!i&&!!this.first&&this.first.can_supervise&&!this.first.done[i],n=!!i&&!!this.first&&!this.first.done[i]&&!this.first.can_supervise;return r`<sw-dialog open heading=${`${t.undo}: ${yt(e.row)}`} data-fcs-confirm @close=${()=>this.undoing=null}>
      <div class="form">
        ${a?r`<label class="sup" data-supervised-box=${i}><sw-toggle size="sm" labelHidden in-label label=${t.supervised.label} .checked=${e.supervised} @change=${p=>this.undoing={...e,supervised:_e(p)}}></sw-toggle><span><b>${t.supervised.label}</b> · ${t.supervised.hint}</span></label>`:o}
        ${n?r`<div class="err" data-fcs-undo-blocked>${t.supervised.need}</div>`:o}
        ${e.error?r`<div class="err" role="alert" data-fcs-undo-error>${e.error}</div>`:o}
      </div>
      <sw-button slot="footer" @click=${()=>this.undoing=null}>${s.cancel}</sw-button>
      <sw-button slot="footer" variant="primary" data-fcs-ok ?disabled=${this.busy||n||a&&!e.supervised} @click=${()=>void this.undo(e.row,!0,e.supervised)}>${s.confirm}</sw-button>
    </sw-dialog>`}tabs(){const e=N("system.configure");return Ri.filter(t=>t==="exports"?e||ue("analytics.exports"):t==="cases"?e||ue("analytics.cases"):t==="events"?e||ue("analytics.events"):!0)}render(){const e=u().control.settings;if(this.failed)return r`<div class="note" data-fcs-failed>${e.unavailable}</div>`;const t=this.policy;if(!t)return o;const s=this.tabs(),i=s.includes(this.tab)?this.tab:s[0],a=c=>t.classes.some(y=>y.class===c&&y.enabled),n=N("system.configure"),p="";return r`<div class="box" data-frigate-control-settings>
      <div class="head"><h4>${e.title}</h4>${t.classes.some(c=>c.enabled)?r`<span class="chip accent" data-fcs-any-on>${as(t.classes.filter(c=>c.enabled).length,e.classesOn)}</span>`:r`<span class="chip" data-fcs-all-off>${u().summary.readOnly}</span>`}</div>
      <sw-tabs variant="underline-compact" data-fcs-tabs .items=${s.map(c=>({id:c,label:e.tabs[c]}))} .active=${i} @change=${c=>this.tab=c.detail.id}></sw-tabs>
      ${i==="classes"?this.classesTab(t):o}
      ${i==="profiles"?this.profilesTab():o}
      ${i==="config"?r`<frigate-config-panel recorder-id=${this.recorderId} .cams=${this.cams} .enabled=${a("config")} @frigate-changed=${()=>void this.afterWrite()}></frigate-config-panel>`:o}
      ${i==="exports"?r`<frigate-exports-panel recorder-id=${this.recorderId} .first=${this.first} .cams=${this.cams} .allowed=${n||ue("analytics.exports")} tz=${p} @frigate-changed=${()=>void this.afterWrite()}></frigate-exports-panel>`:o}
      ${i==="cases"?r`<frigate-cases-panel recorder-id=${this.recorderId} .first=${this.first} .allowed=${n||ue("analytics.cases")} tz=${p} @frigate-changed=${()=>void this.afterWrite()}></frigate-cases-panel>`:o}
      ${i==="events"?r`<frigate-manual-events recorder-id=${this.recorderId} .first=${this.first} .cams=${this.cams} .changes=${this.changes} .enabled=${a("events")} .allowed=${n||ue("analytics.events")} tz=${p} @frigate-changed=${()=>void this.afterWrite()}></frigate-manual-events>`:o}
      ${i==="log"?this.logTab():o}
      ${i==="supervision"?r`<frigate-supervision recorder-id=${this.recorderId} .first=${this.first} .cams=${this.cams} .canPlayback=${ue("video.playback")}></frigate-supervision>`:o}
      ${this.msg?r`<div class=${`msg ${this.msg.tone}`} role=${this.msg.tone==="err"?"alert":"status"} data-fcs-msg>${this.msg.text}</div>`:o}
      ${this.undoDialog()}
    </div>`}};K.styles=[ye,j`
    .box {
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      padding: var(--sw-s-3);
      display: grid;
      gap: var(--sw-s-3);
      font-size: var(--sw-fs-sm);
    }
    .box > .head h4 {
      font-size: var(--sw-fs-md);
    }
    sw-tabs {
      max-inline-size: 100%;
    }
    .classes {
      display: grid;
      gap: 2px;
    }
    .classes .row {
      padding: var(--sw-s-1) 0;
      border-block-start: 1px solid var(--sw-border);
    }
    .classes .row:first-child {
      border-block-start: 0;
    }
    .classes .sub {
      display: flex;
      flex-wrap: wrap;
      gap: 4px var(--sw-s-2);
    }
    select {
      font: inherit;
      color: var(--sw-text);
      background: var(--sw-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      padding: var(--sw-s-1) var(--sw-s-2);
      min-block-size: 32px;
      max-inline-size: 50%;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 0;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      overflow: hidden;
    }
    li.change {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      padding: var(--sw-s-2) var(--sw-s-3);
      border-block-start: 1px solid var(--sw-border);
      min-block-size: 44px;
    }
    li.change:first-child {
      border-block-start: 0;
    }
    li.change .what {
      display: grid;
      gap: 2px;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    li.change .meta {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .tag {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      margin-inline-start: 4px;
    }
    .tag.bad {
      color: var(--sw-danger-text);
    }
  `];ae([$({attribute:"recorder-id"})],K.prototype,"recorderId",2);ae([d()],K.prototype,"tab",2);ae([d()],K.prototype,"policy",2);ae([d()],K.prototype,"profiles",2);ae([d()],K.prototype,"changes",2);ae([d()],K.prototype,"first",2);ae([d()],K.prototype,"cams",2);ae([d()],K.prototype,"failed",2);ae([d()],K.prototype,"busy",2);ae([d()],K.prototype,"undoing",2);K=ae([E("frigate-control-settings")],K);var Si=Object.defineProperty,Oi=Object.getOwnPropertyDescriptor,X=(e,t,s,i)=>{for(var a=i>1?void 0:i?Oi(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&Si(t,s,a),a};const Ei=f("מיד: בלי שידור חי, ניגון ואירועים מה־NVR הזה. המצלמות שלו יורדות מהקיר ומבחירת המצלמות; בטבלת המצלמות ובמפה הן נשארות, בלי תמונה. ההיסטוריה נשמרת."),Ni=f("ה־NVR חוזר לפעול מיד, והמצלמות שלו חוזרות לקיר."),Pi={online:"live",error:"error",unknown:"unknown",pending_restart:"stale",disabled:"neutral",not_configured:"neutral",unreadable:"error",refused:"error",removed:"neutral"};let L=class extends O{constructor(){super(...arguments),this.loadState="loading",this.loadError="",this.data=null,this.open="",this.renaming="",this.nameDraft="",this.toggling=null,this.adding=!1,this.busy=!1,this.msg=null,this.fallback=!1,this.mq=window.matchMedia("(max-width: 767px)"),this.onMq=()=>this.requestUpdate()}get btn(){return this.mq.matches?"lg":"sm"}connectedCallback(){super.connectedCallback(),this.mq.addEventListener("change",this.onMq),xe()&&N("system.configure")&&!ct("recorder_connection")&&this.load()}disconnectedCallback(){super.disconnectedCallback(),this.mq.removeEventListener("change",this.onMq)}async load(){try{const e=await ea();this.fallback=!Array.isArray(e?.recorders),this.data=this.fallback?null:e,this.loadState="ready",this.loadError=""}catch(e){if(e instanceof ge&&e.status===404){this.fallback=!0,this.loadState="ready";return}this.loadError=g(e),this.loadState="error"}}async rename(e){const t=this.nameDraft.trim();if(!(!t||this.busy)){this.busy=!0;try{await kt(e.id,{name:t}),this.renaming="",this.msg={tone:"ok",text:f("השם נשמר")},await this.load()}catch(s){this.msg={tone:"err",text:g(s)}}finally{this.busy=!1}}}async toggle(e){if(!this.busy){this.busy=!0;try{const t=await kt(e.id,{enabled:!e.enabled});this.toggling=null,this.msg={tone:"ok",text:e.enabled?f("ה־NVR הושבת"):f("ה־NVR הופעל")},t.restart_required&&is(!0),await this.load()}catch(t){this.toggling=null,this.msg={tone:"err",text:g(t)}}finally{this.busy=!1}}}changed(e){this.msg={tone:"ok",text:e},this.adding=!1,this.load()}row(e){const t=e.status.state,s=[e.vendor_label,e.model].filter(Boolean).join(" · "),i=this.open===e.id;return r`<li class="rec" data-recorder=${e.id} data-recorder-state=${t}>
      <div class="head">
        <div class="who">
          ${this.renaming===e.id?r`<input class="name-in" data-recorder-name-input maxlength="60" .value=${this.nameDraft} @input=${a=>this.nameDraft=a.target.value}
                @keydown=${a=>{a.key==="Enter"&&this.rename(e),a.key==="Escape"&&(this.renaming="")}} />`:r`<span class="name" data-recorder-name>${e.name}</span>`}
          <span class="meta">${s}</span>
        </div>
        <div class="facts">
          <sw-badge kind=${Pi[t]??"neutral"} label=${ta[t]??t} data-recorder-status></sw-badge>
          <span class="cams" data-recorder-cameras>${f("{n} מצלמות",{n:e.cameras})}</span>
        </div>
      </div>
      <div class="actions">
        ${this.renaming===e.id?r`<sw-button size=${this.btn} variant="primary" icon="check" ?disabled=${this.busy||!this.nameDraft.trim()} data-recorder-name-save @click=${()=>this.rename(e)}>${f("שמור")}</sw-button>
              <sw-button size=${this.btn} variant="ghost" @click=${()=>this.renaming=""}>${f("ביטול")}</sw-button>`:r`<sw-button size=${this.btn} icon="link" data-recorder-connection aria-expanded=${String(i)} @click=${()=>this.open=i?"":e.id}>${f("חיבור")}</sw-button>
              <sw-button size=${this.btn} variant="ghost" icon="edit" data-recorder-rename @click=${()=>{this.renaming=e.id,this.nameDraft=e.name,this.msg=null}}>${f("שם")}</sw-button>
              <sw-button size=${this.btn} variant="ghost" icon="power" data-recorder-toggle @click=${()=>this.toggling=e}>${e.enabled?f("השבת"):f("הפעל")}</sw-button>`}
      </div>
      ${i?r`<div class="conn" data-recorder-connection-form>
            <nvr-connection-form context="settings" recorder-id=${e.id}
              @nvr-connection-saved=${()=>this.changed(f("נשמר"))} @nvr-connection-removed=${()=>{this.open="",this.changed(f("ה־NVR הוסר"))}}></nvr-connection-form>
            ${e.vendor==="frigate"&&t==="online"?r`<frigate-summary recorder-id=${e.id} data-recorder-frigate-summary></frigate-summary><frigate-control-settings recorder-id=${e.id} data-recorder-frigate-control></frigate-control-settings>`:o}
          </div>`:o}
    </li>`}addDialog(){return r`<sw-dialog open wide heading=${f("הוספת NVR")} data-recorder-add-dialog @close=${()=>this.adding=!1}>
      <nvr-connection-form context="add" @nvr-recorder-added=${()=>this.changed(f("ה־NVR נוסף"))}></nvr-connection-form>
    </sw-dialog>`}render(){if(!xe()||!N("system.configure"))return o;if(ct("recorder_connection"))return r`<sw-card heading=${f("חיבור ל־NVR")} data-nvr-connection><p class="local-only" data-nvr-local-only role="status">${rs}</p></sw-card>`;if(this.loadState==="loading")return r`<sw-card heading=${f("מקליטים (NVR)")}><sw-state-panel state="loading" compact heading=${f("קורא…")}></sw-state-panel></sw-card>`;if(this.fallback)return r`<sw-card heading=${f("חיבור ל־NVR")} data-nvr-connection><nvr-connection-form context="settings"></nvr-connection-form></sw-card>`;if(this.loadState==="error"||!this.data)return r`<sw-card heading=${f("מקליטים (NVR)")}><sw-state-panel state="error" compact heading=${f("רשימת המקליטים לא נטענה")} hint=${this.loadError} actionLabel=${f("נסה שוב")} @action=${()=>this.load()}></sw-state-panel></sw-card>`;const e=this.data.recorders.filter(s=>!s.removed);if(!e.length&&this.data.primary_has_history)return r`<sw-card heading=${f("חיבור ל־NVR")} data-nvr-connection data-recorder-add-new>
        <nvr-connection-form context="add" @nvr-recorder-added=${()=>this.changed(f("ה־NVR נוסף"))}></nvr-connection-form>
        ${this.msg?r`<div class=${`line ${this.msg.tone}`} role=${this.msg.tone==="err"?"alert":"status"} data-recorder-msg>${this.msg.text}</div>`:o}
      </sw-card>`;if(e.length<=1){const s=e[0],i=!!s&&s.connection?.vendor&&s.connection.vendor!=="none"&&s.connection.state!=="not_chosen";return r`<sw-card heading=${f("חיבור ל־NVR")} data-nvr-connection>
        <nvr-connection-form context="settings" recorder-id=${s?.id??"nvr-1"} @nvr-connection-saved=${()=>void this.load()} @nvr-connection-removed=${()=>void this.load()}></nvr-connection-form>
        ${s?.vendor==="frigate"&&s.status.state==="online"?r`<frigate-summary recorder-id=${s.id} data-recorder-frigate-summary></frigate-summary><frigate-control-settings recorder-id=${s.id} data-recorder-frigate-control></frigate-control-settings>`:o}
        ${i?r`<div class="actions add-one"><sw-button size=${this.btn} icon="plus" data-recorder-add @click=${()=>{this.adding=!0,this.msg=null}}>${f("הוסף NVR")}</sw-button></div>`:o}
        ${this.msg?r`<div class=${`line ${this.msg.tone}`} role=${this.msg.tone==="err"?"alert":"status"} data-recorder-msg>${this.msg.text}</div>`:o}
        ${this.adding?this.addDialog():o}
      </sw-card>`}const t=this.toggling;return r`<sw-card heading=${f("מקליטים (NVR)")} data-nvr-recorders data-nvr-connection>
      <ul class="list" data-recorder-list>${e.map(s=>this.row(s))}</ul>
      <div class="actions">
        <sw-button size=${this.btn} variant="primary" icon="plus" data-recorder-add @click=${()=>{this.adding=!0,this.msg=null}}>${f("הוסף NVR")}</sw-button>
      </div>
      ${this.msg?r`<div class=${`line ${this.msg.tone}`} role=${this.msg.tone==="err"?"alert":"status"} data-recorder-msg>${this.msg.text}</div>`:o}
      ${this.adding?this.addDialog():o}
      ${t?r`<sw-dialog open heading=${t.enabled?f("השבתת NVR"):f("הפעלת NVR")} subheading=${t.name} data-recorder-toggle-dialog @close=${()=>this.toggling=null}>
            <div class="dlg" data-recorder-toggle-text>${t.enabled?Ei:Ni}</div>
            <div slot="footer">
              <sw-button variant=${t.enabled?"danger":"primary"} ?disabled=${this.busy} data-recorder-toggle-confirm @click=${()=>this.toggle(t)}>${t.enabled?f("השבת"):f("הפעל")}</sw-button>
              <sw-button variant="ghost" @click=${()=>this.toggling=null}>${f("ביטול")}</sw-button>
            </div>
          </sw-dialog>`:o}
    </sw-card>`}};L.styles=j`
    .local-only {
      margin: 0;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-md);
    }
    ${ze}
    .list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
    }
    /* one recorder per row: name and model, the state badge beside the camera count, the actions; the tone bar at the start edge says
       error / pending restart / disabled at a glance (the badge carries the word) */
    .rec {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px 0 12px 0;
      padding-inline-start: 12px;
      border-block-end: 1px solid var(--sw-border);
      min-inline-size: 0;
      position: relative;
    }
    .rec::before {
      content: '';
      position: absolute;
      inset-block: 10px;
      inset-inline-start: 0;
      inline-size: 3px;
      border-radius: var(--sw-r-2xs);
      background: var(--sw-border-strong);
    }
    .rec[data-recorder-state='online']::before {
      background: var(--sw-live);
    }
    .rec[data-recorder-state='error']::before,
    .rec[data-recorder-state='unreadable']::before,
    .rec[data-recorder-state='refused']::before {
      background: var(--sw-danger);
    }
    .rec[data-recorder-state='pending_restart']::before {
      background: var(--sw-stale);
    }
    .rec[data-recorder-state='disabled'] .name,
    .rec[data-recorder-state='disabled'] .meta {
      color: var(--sw-text-3);
    }
    .rec:last-child {
      border-block-end: 0;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      min-inline-size: 0;
    }
    .who {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-inline-size: 0;
    }
    .name {
      font-weight: var(--sw-fw-semibold);
      overflow-wrap: anywhere;
    }
    .meta,
    .cams,
    .dlg,
    .line {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .facts {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .add-one {
      margin-block-start: 12px;
      padding-block-start: 12px;
      border-block-start: 1px solid var(--sw-border);
    }
    .conn {
      padding: 10px 12px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      min-inline-size: 0;
    }
    .name-in {
      font: inherit;
      min-block-size: var(--sw-touch-desktop);
      max-inline-size: 100%;
      inline-size: 260px;
      box-sizing: border-box;
      padding: 4px 8px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
    }
    .name-in:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .line {
      margin-block-start: 8px;
    }
    .line.ok {
      color: var(--sw-success-text);
    }
    .line.err {
      color: var(--sw-danger-text);
    }
    @media (max-width: 767px) {
      .name-in {
        min-block-size: 44px;
        inline-size: 100%;
      }
    }
  `;X([d()],L.prototype,"loadState",2);X([d()],L.prototype,"loadError",2);X([d()],L.prototype,"data",2);X([d()],L.prototype,"open",2);X([d()],L.prototype,"renaming",2);X([d()],L.prototype,"nameDraft",2);X([d()],L.prototype,"toggling",2);X([d()],L.prototype,"adding",2);X([d()],L.prototype,"busy",2);X([d()],L.prototype,"msg",2);X([d()],L.prototype,"fallback",2);L=X([E("nvr-recorders-card")],L);const $e=encodeURIComponent,Ti=e=>M(`recorders/${$e(e)}/reboot`),Ii=(e,t)=>V(`recorders/${$e(e)}/reboot-cameras`,{confirm:!0,expected_count:t}),Di=(e,t)=>M(`recorders/${$e(e)}/reboot-cameras/${$e(t)}`),ji=(e,t)=>V(`recorders/${$e(e)}/reboot-cameras/${$e(t)}/stop`,{}),Ai=(e,t)=>V(`recorders/${$e(e)}/reboot`,{confirm:t});var Bi=Object.defineProperty,Li=Object.getOwnPropertyDescriptor,q=(e,t,s,i)=>{for(var a=i>1?void 0:i?Li(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&Bi(t,s,a),a};const Nt=1500;function Mi(e){if(!e)return"";const t=new Date(e);return Number.isNaN(t.getTime())?"":t.toLocaleTimeString(tt(),{hour:"2-digit",minute:"2-digit"})}let D=class extends O{constructor(){super(...arguments),this.recorderId="nvr-1",this.recorderName="",this.st=null,this.noAccess=!1,this.loadError="",this.job=null,this.busy=!1,this.showAll=!1,this.nvrOpen=!1,this.word="",this.msg="",this.tone="ok",this.gen=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){this.stopPoll(),super.disconnectedCallback()}willUpdate(e){e.has("recorderId")&&e.get("recorderId")!==void 0&&(this.stopPoll(),this.st=null,this.job=null,this.msg="",this.showAll=!1,this.nvrOpen=!1,this.load())}stopPoll(){this.timer!==void 0&&window.clearTimeout(this.timer),this.timer=void 0}async load(){const e=++this.gen,t=this.recorderId;try{const s=await Ti(t);if(e!==this.gen||t!==this.recorderId)return;this.st=s,this.noAccess=!1,this.loadError="",this.setJob(s.job)}catch(s){if(e!==this.gen||t!==this.recorderId)return;this.noAccess=s instanceof ge&&(s.status===403||s.status===404),this.loadError=this.noAccess?"":g(s)}}setJob(e){const t=Ee(this.job);this.job=e,this.stopPoll(),Ee(e)?this.timer=window.setTimeout(()=>void this.poll(),Nt):t&&e&&(this.changed(),this.load())}async poll(){const e=this.job;if(!(!e||!this.isConnected))try{const t=await Di(this.recorderId,e.id);t.recorder_id===this.recorderId&&this.setJob(t)}catch{this.timer=window.setTimeout(()=>void this.poll(),Nt*2)}}changed(){this.dispatchEvent(new CustomEvent("recorder-reboot-changed",{bubbles:!0,composed:!0,detail:{recorderId:this.recorderId}}))}say(e,t){this.msg=e,this.tone=t,this.updateComplete.then(()=>Te(this.renderRoot.querySelector("[data-reboot-msg]")))}async askCameras(){const e=this.st;if(!e||this.busy||!e.cameras.can_start)return;const t=this.recorderId,s=e.cameras.count;if(!(!await Ye({heading:f("אתחול כל המצלמות"),body:sa(e,this.recorderName).join(`
`),confirmLabel:f("אתחל {n} מצלמות",{n:s}),danger:!0,focusCancel:!0})||t!==this.recorderId)){this.busy=!0,this.msg="",this.showAll=!1;try{this.setJob(await Ii(t,s))}catch(a){this.say(f("אתחול המצלמות לא התחיל: {e}",{e:g(a)}),"err"),this.load()}finally{this.busy=!1}}}async stop(){const e=this.job;if(!(!e||!Ee(e)))try{this.setJob(await ji(this.recorderId,e.id))}catch(t){this.say(g(t),"err")}}async runRecorder(){const e=this.recorderId,t=this.word;if(this.nvrOpen=!1,this.busy)return;this.busy=!0,this.msg="";const s=f("הפעלה מחדש של המקליט");try{await Ai(e,t),this.say(f("המקליט קיבל את פקודת ההפעלה מחדש · כמה דקות בלי לייב ובלי הקלטה · נרשם באודיט."),"ok"),this.changed()}catch(i){const a=et(i);a!==null?this.say(Zt(s,a),"warn"):Lt(i)==="unknown"?this.say(f("{label}: לא ידוע אם המקליט קיבל את הפקודה · בדקו במקום לפני לחיצה חוזרת",{label:s}),"warn"):this.say(`${s}: ${g(i)}`,"err")}finally{this.busy=!1,this.load()}}renderJob(e){const t=aa(e,this.showAll),s=e.items.length-t.length,i=ia(e);return r`<div class="job" data-reboot-job=${e.state} aria-live="polite">
      <div class="jobhead">
        <span class=${`msg ${i==="muted"?"warn":i}`} data-reboot-job-state>${ra(e)}</span>
        ${Ee(e)?r`<sw-button size="sm" variant="ghost" icon="close" data-reboot-stop @click=${()=>void this.stop()}>${f("עצור")}</sw-button>`:o}
      </div>
      <div class="hint" data-reboot-job-counts>${na(e)}</div>
      ${t.length||s?r`<ul class="chips" data-reboot-items>
            ${t.map(a=>{const n=oa(a),p=la(a);return r`<li class=${`chip ${da(a.result)}`} data-reboot-item=${a.channel} data-result=${a.result}>
                <i class="dot" aria-hidden="true"></i><span class="nm">${a.name}</span><span class="rs">${ca(a.result)}${n?` · ${n}`:""}${p?` · ${p}`:""}</span>
              </li>`})}
            ${s>0&&!this.showAll?r`<li class="chip ok" data-reboot-sent-rest><i class="dot" aria-hidden="true"></i>${f("נשלח ל־{n} מצלמות",{n:s})}</li>`:o}
          </ul>
          ${e.items.length>0&&(s>0||this.showAll)?r`<button type="button" class="linkbtn" data-reboot-show-all @click=${()=>this.showAll=!this.showAll}>${this.showAll?f("הצג רק חריגים"):f("הצג את כל המצלמות")}</button>`:o}`:o}
      <div class="hint">${f("״נשלחה״ = המקליט קיבל את הפקודה. מצלמה חוזרת בדרך כלל תוך 1–2 דקות.")}</div>
    </div>`}render(){if(this.noAccess)return o;const e=this.st;if(!e)return this.loadError?r`<div class="hint" data-reboot-load-error>${f("מצב האתחול לא נקרא: {e}",{e:this.loadError})}</div>`:r`<div class="hint">${f("קורא את מצב האתחול…")}</div>`;const t=e.cameras,s=e.recorder,i=pa(t.reason),a=ha(s.reason,s.hold_s),n=ua(e),p=this.job;return r`<div class="panel" data-reboot-panel=${e.vendor}>
      <div class="line" data-reboot-cameras=${t.can_start?"ready":t.reason??"blocked"}>
        <sw-button size="sm" variant="danger" icon="refresh" ?disabled=${!t.can_start||this.busy} aria-describedby=${i?"reboot-cams-why":o}
          data-reboot-cameras-run @click=${()=>void this.askCameras()}>${f("אתחול כל המצלמות…")}</sw-button>
        ${t.supported&&t.count>0?r`<span class="hint">${f("{n} מצלמות · כל אחת כ־{m} דק׳ בלי לייב והקלטה",{n:t.count,m:Math.max(1,Math.round(t.down_s/60))})}</span>`:o}
        ${i?r`<span class="why" id="reboot-cams-why" data-reboot-cameras-why=${t.reason??""}>${i}</span>`:o}
      </div>
      <div class="line" data-reboot-recorder=${s.can_reboot?"ready":s.reason??"blocked"}>
        <sw-button size="sm" variant="danger" icon="refresh" ?disabled=${!s.can_reboot||this.busy} aria-describedby=${a?"reboot-rec-why":o}
          data-nvr-reboot @click=${()=>{this.word="",this.nvrOpen=!0}}>${f("אתחול המקליט…")}</sw-button>
        ${s.supported?r`<span class="hint">${f("כמה דקות בלי לייב ובלי הקלטה בכל המצלמות")}</span>`:o}
        ${a?r`<span class="why" id="reboot-rec-why" data-reboot-recorder-why=${s.reason??""}>${a}</span>`:o}
        ${n?r`<span class="hint" data-reboot-unverified>${n}</span>`:o}
      </div>
      ${e.rebooting_until?r`<div class="msg warn" role="status" data-reboot-window><sw-icon name="refresh" size=${13}></sw-icon>${f("המקליט בהפעלה מחדש · ההתראות עליו מושהות עד {t}",{t:Mi(e.rebooting_until)})}</div>`:o}
      ${p?this.renderJob(p):o}
      ${this.msg?r`<div class=${`msg ${this.tone==="muted"?"warn":this.tone}`} role=${this.tone==="err"?"alert":"status"} tabindex="-1" data-reboot-msg=${this.tone}>
            <sw-icon name=${this.tone==="ok"?"check":"warning"} size=${13}></sw-icon>${this.msg}</div>`:o}
      ${this.nvrOpen?r`<sw-dialog open heading=${f("אתחול המקליט")} subheading=${this.recorderName?`${this.recorderName} · ${f("כמה דקות אין לייב ואין הקלטה")}`:f("כמה דקות אין לייב ואין הקלטה")} data-nvr-reboot-dialog @close=${()=>this.nvrOpen=!1}>
            <div class="dlgtext">${f("כל המצלמות של המקליט לא יוצגו ולא יוקלטו עד שיחזור. ההתראות עליו מושהות לזמן הזה.")}</div>
            ${n?r`<div class="dlgtext">${n}</div>`:o}
            <div class="dlgtext">${f("הקלד")} <b>RESTART</b> ${f("כדי לאשר. הפעולה נרשמת באודיט עם שם המשתמש.")}</div>
            <sw-field label=${f("אישור")}><input data-ltr data-nvr-reboot-word .value=${this.word} @input=${c=>this.word=c.target.value} /></sw-field>
            <div slot="footer"><sw-button variant="danger" ?disabled=${this.busy||this.word.trim().toUpperCase()!=="RESTART"} data-nvr-reboot-run @click=${()=>void this.runRecorder()}>${f("הפעל מחדש")}</sw-button><sw-button variant="ghost" @click=${()=>this.nvrOpen=!1}>${f("ביטול")}</sw-button></div>
          </sw-dialog>`:o}
    </div>`}};D.styles=[Me,j`
      ${ze}
      .panel {
        display: grid;
        gap: var(--sw-s-2);
        min-inline-size: 0;
      }
      .line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-1) var(--sw-s-2);
        min-inline-size: 0;
      }
      .why {
        flex-basis: 100%;
        font-size: var(--sw-fs-xs);
        color: var(--sw-warning-text);
      }
      .job {
        display: grid;
        gap: var(--sw-s-1);
        padding: var(--sw-s-2);
        border-radius: var(--sw-r-xs);
        background: var(--sw-surface-2);
        min-inline-size: 0;
      }
      .jobhead {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2);
      }
      .chips {
        margin: 0;
        padding: 0;
        list-style: none;
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-2);
      }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: var(--sw-s-1);
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-2);
        min-inline-size: 0;
      }
      .chip .nm {
        color: var(--sw-text);
      }
      .dot {
        inline-size: var(--sw-s-2);
        block-size: var(--sw-s-2);
        border-radius: 50%;
        background: var(--sw-text-3, var(--sw-text-2));
        flex: none;
      }
      .chip.ok .dot {
        background: var(--sw-success, var(--sw-live));
      }
      .chip.warn {
        color: var(--sw-warning-text);
      }
      .chip.warn .dot {
        background: var(--sw-warning, var(--sw-warning-text));
      }
      .chip.err {
        color: var(--sw-danger-text, var(--sw-danger));
      }
      .chip.err .dot {
        background: var(--sw-danger);
      }
      .linkbtn {
        justify-self: start;
        background: none;
        border: 0;
        padding: var(--sw-s-1);
        min-block-size: var(--sw-s-8);
        color: var(--sw-accent-text, var(--sw-accent));
        font: inherit;
        font-size: var(--sw-fs-sm);
        cursor: pointer;
      }
      @media (pointer: coarse) {
        .linkbtn {
          min-block-size: var(--sw-check-touch);
        }
      }
      .dlgtext {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        line-height: 1.5;
        margin-block-end: var(--sw-s-2);
      }
    `];q([$({attribute:"recorder-id"})],D.prototype,"recorderId",2);q([$({attribute:"recorder-name"})],D.prototype,"recorderName",2);q([d()],D.prototype,"st",2);q([d()],D.prototype,"noAccess",2);q([d()],D.prototype,"loadError",2);q([d()],D.prototype,"job",2);q([d()],D.prototype,"busy",2);q([d()],D.prototype,"showAll",2);q([d()],D.prototype,"nvrOpen",2);q([d()],D.prototype,"word",2);q([d()],D.prototype,"msg",2);q([d()],D.prototype,"tone",2);D=q([E("recorder-reboot-panel")],D);const Vi=()=>M("system/secrets"),Fi=(e,t)=>Le(`system/secrets/${encodeURIComponent(e)}`,{value:t}),Wi=e=>ns(`system/secrets/${encodeURIComponent(e)}`,{method:"DELETE"}),Ui=(e,t)=>V(`system/secrets/${encodeURIComponent(e)}/test`,t===void 0?{}:{value:t}),Ki={ok:ie("החיבור תקין"),unauthorized:ie("go2rtc דחה את הסיסמה"),unreachable:ie("go2rtc לא ענה"),error:ie("go2rtc החזיר שגיאה"),not_configured:ie("כתובת go2rtc לא הוגדרה"),username_missing:ie("שם המשתמש לא הוגדר בהגדרות החיבור של ההתקנה"),wiskey_unavailable:ie("נתוני WisKey אינם זמינים כרגע"),no_station:ie("אין עמדה מחוברת עם מצלמה שמשתמשת בחשבון המשותף"),station_failed:ie("לא התקבלה תמונה מהעמדה (סיסמה שגויה או מצלמה שלא ענתה)"),go2rtc_unauthorized:ie("go2rtc דחה את פרטי הגישה שלו")};var qi=Object.defineProperty,Hi=Object.getOwnPropertyDescriptor,pe=(e,t,s,i)=>{for(var a=i>1?void 0:i?Hi(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&qi(t,s,a),a};const Gi={set:["live",f("מוגדר")],not_set:["neutral",f("לא מוגדר")],unreadable:["error",f("לא ניתן לפענוח")],legacy:["partial",f("מהגדרה ישנה")]};function Pt(e){if(!e)return"";const t=new Date(e);return Number.isNaN(t.getTime())?e:t.toLocaleString(tt(),{day:"2-digit",month:"2-digit",year:"2-digit",hour:"2-digit",minute:"2-digit"})}let Q=class extends O{constructor(){super(...arguments),this.items=null,this.editing=null,this.draft="",this.confirmClear=null,this.busy=!1,this.error="",this.tests={},this.restartNote=!1}connectedCallback(){super.connectedCallback(),Je()||this.load()}async load(){try{this.items=(await Vi()).secrets}catch(e){this.error=g(e)}}replaceItem(e){this.items=(this.items??[]).map(t=>t.name===e.name?e:t)}async run(e){this.busy=!0,this.error="";try{return await e()}catch(t){return this.error=g(t),null}finally{this.busy=!1}}async save(e){const t=await this.run(()=>Fi(e,this.draft));if(!t)return;this.replaceItem(t.secret),this.restartNote=this.restartNote||t.restart_required,this.editing=null,this.draft="";const{[e]:s,...i}=this.tests;this.tests=i}async clear(e){const t=await this.run(()=>Wi(e));this.confirmClear=null,t&&(this.replaceItem(t.secret),this.restartNote=this.restartNote||t.restart_required)}async test(e,t){const s=await this.run(()=>Ui(e,t));s&&(this.tests={...this.tests,[e]:s})}status(e){if(e.state==="unreadable")return f("הערך השמור אינו ניתן לפענוח (מפתח ההתקנה השתנה) - יש להזין אותו מחדש");if(e.state==="legacy")return e.source==="environment"?f("בשימוש ממשתנה סביבה של הרצת פיתוח"):f("בשימוש מהגדרת התוסף הישנה - יועבר בהפעלה הבאה");if(!e.configured)return e.updated_at?`${f("נמחק {when}",{when:Pt(e.updated_at)})}${e.updated_by_name?` · ${e.updated_by_name}`:""}`:f("לא הוגדר");const t=e.source==="addon_import"?f("הועבר מהגדרות התוסף"):e.updated_by_name??"";return`${f("הוגדר {when}",{when:Pt(e.updated_at)})}${t?` · ${t}`:""}`}renderRow(e){const[t,s]=Gi[e.state]??["neutral",e.state],i=this.tests[e.name],a=this.editing===e.name||e.state==="not_set"||e.state==="unreadable";return r`<div class="row" data-secret-row=${e.name}>
      <span class="lbl">${e.label_he}<span class="muted"><span class="ltr">${e.name}</span> · <span data-secret-status>${this.status(e)}</span></span>
        ${i?r`<span class=${`muted ${i.ok?"ok":"bad"}`} data-secret-test-result=${i.code}>${Ki[i.code]??i.code}</span>`:o}</span>
      <span class="acts"><sw-badge kind=${t} label=${s} data-secret-state=${e.state}></sw-badge>
        ${a?r`<input type="password" autocomplete="new-password" spellcheck="false" .value=${this.editing===e.name?this.draft:""} aria-label=${e.label_he} data-secret-input
                @focus=${()=>{this.editing!==e.name&&(this.editing=e.name,this.draft="")}}
                @input=${n=>{this.editing=e.name,this.draft=n.target.value}} />
              <sw-button size="sm" variant="primary" ?disabled=${this.busy||this.editing!==e.name||!this.draft.trim()} data-secret-save @click=${()=>void this.save(e.name)}>${f("שמור")}</sw-button>
              ${e.testable?r`<sw-button size="sm" ?disabled=${this.busy||this.editing!==e.name||!this.draft.trim()} data-secret-test @click=${()=>void this.test(e.name,this.draft)}>${f("בדוק")}</sw-button>`:o}
              ${e.configured||this.editing===e.name?r`<sw-button size="sm" variant="ghost" ?disabled=${this.busy} @click=${()=>{this.editing=null,this.draft=""}}>${f("ביטול")}</sw-button>`:o}`:this.confirmClear===e.name?r`<sw-button size="sm" variant="danger" ?disabled=${this.busy} data-secret-clear-confirm @click=${()=>void this.clear(e.name)}>${f("מחק סופית")}</sw-button>
                <sw-button size="sm" variant="ghost" ?disabled=${this.busy} @click=${()=>this.confirmClear=null}>${f("ביטול")}</sw-button>`:r`<sw-button size="sm" ?disabled=${this.busy} data-secret-replace @click=${()=>{this.editing=e.name,this.draft=""}}>${f("החלף")}</sw-button>
                ${e.testable?r`<sw-button size="sm" ?disabled=${this.busy} data-secret-test-stored @click=${()=>void this.test(e.name)}>${f("בדוק חיבור")}</sw-button>`:o}
                ${e.state==="set"?r`<sw-button size="sm" variant="danger" ?disabled=${this.busy} data-secret-clear @click=${()=>this.confirmClear=e.name}>${f("מחק")}</sw-button>`:o}`}
      </span>
    </div>`}render(){const e=Je()?r`<div class="hint" data-secrets-local-only>${os}</div>`:this.items?r`${this.items.map(t=>this.renderRow(t))}
            ${this.restartNote?r`<div class="hint" data-secrets-restart>${f("השינוי חל מיד על המסכים; שירותי הרקע (סנכרון זרמי go2rtc, ערוצי WisKey) יקבלו אותו בהפעלה הבאה של המערכת.")}</div>`:o}`:this.error?o:r`<div class="hint">${f("טוען…")}</div>`;return r`<sw-card heading=${f("סודות")} subheading=${f("Secrets · סיסמאות ומפתחות של שירותים חיצוניים, שמורים מוצפנים · הערכים עצמם אינם מוצגים שוב")} data-secrets>
      ${e}
      ${this.error?r`<div class="err" role="alert" data-secrets-error>${this.error}</div>`:o}
    </sw-card>`}};Q.styles=j`
    :host {
      display: block;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px 14px;
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
      flex-wrap: wrap;
    }
    .row:last-of-type {
      border-block-end: 0;
    }
    .lbl {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-inline-size: 0;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
    }
    .muted {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-regular);
    }
    ${st}
    .acts {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    input {
      box-sizing: border-box;
      min-block-size: 36px;
      padding-inline: 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      direction: ltr;
      inline-size: min(280px, 100%);
    }
    .ok {
      color: var(--sw-success-text, var(--sw-text-2));
    }
    .bad {
      color: var(--sw-danger-text);
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
      padding-block: 6px;
    }
    .hint {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      padding-block: 6px;
    }
  `;pe([d()],Q.prototype,"items",2);pe([d()],Q.prototype,"editing",2);pe([d()],Q.prototype,"draft",2);pe([d()],Q.prototype,"confirmClear",2);pe([d()],Q.prototype,"busy",2);pe([d()],Q.prototype,"error",2);pe([d()],Q.prototype,"tests",2);pe([d()],Q.prototype,"restartNote",2);Q=pe([E("sw-secrets-card")],Q);var Zi=Object.defineProperty,Ji=Object.getOwnPropertyDescriptor,le=(e,t,s,i)=>{for(var a=i>1?void 0:i?Ji(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&Zi(t,s,a),a};function Tt(e){if(!e)return"";const t=new Date(e),s=at(Ut());return Number.isNaN(t.getTime())?e:t.toLocaleString(s,{day:"2-digit",month:"2-digit",year:"2-digit",hour:"2-digit",minute:"2-digit"})}let Z=class extends O{constructor(){super(...arguments),this.status=null,this.dialog=null,this.ack=!1,this.otp="",this.shown=null,this.copied=!1,this.busy=!1,this.error="",this.done=!1}disconnectedCallback(){super.disconnectedCallback(),this.shown=null}close(){this.dialog=null,this.ack=!1,this.otp="",this.shown=null,this.copied=!1,this.error=""}changed(){this.dispatchEvent(new CustomEvent("changed",{bubbles:!0,composed:!0}))}async revoke(){const e=this.status?.revocation;this.busy=!0,this.error="";try{await va(!!e?.wiskey_present&&this.ack),this.close(),this.done=!0,this.changed()}catch(t){this.error=g(t)}finally{this.busy=!1}}async reveal(){this.busy=!0,this.error="";try{this.shown=await fa(this.otp.trim()),this.otp=""}catch(e){this.error=g(e)}finally{this.busy=!1}}async copy(e){try{await navigator.clipboard.writeText(e),this.copied=!0}catch{this.copied=!1}}confirmDialog(){const t=!!this.status?.revocation?.wiskey_present;return r`<sw-dialog open heading=${h("rvDlgTitle")} data-bridge-key-revoke-dialog @close=${()=>this.close()}>
      <ul>
        <li>${h("rvDlg1")}</li>
        <li>${h("rvDlg2")}</li>
        <li>${h("rvDlg3")}</li>
        <li>${h("rvDlg4")}</li>
      </ul>
      ${t?r`<div class="warn" role="alert" data-bridge-key-revoke-wiskey>${h("rvWiskeyWarn")}</div>
            <label class="ack"><sw-toggle size="sm" labelHidden in-label label=${h("rvWiskeyAck")} data-bridge-key-revoke-ack .checked=${this.ack}
              @change=${s=>this.ack=_e(s)}></sw-toggle>${h("rvWiskeyAck")}</label>`:o}
      ${this.error?r`<p class="err" role="alert">${this.error}</p>`:o}
      <div class="foot">
        <sw-button variant="ghost" @click=${()=>this.close()}>${h("rvBack")}</sw-button>
        <sw-button variant="danger" ?disabled=${this.busy||t&&!this.ack} data-bridge-key-revoke-yes @click=${()=>void this.revoke()}>${h("rvConfirm")}</sw-button>
      </div>
    </sw-dialog>`}revealDialog(){const e=this.status?.revocation?.step_up_ready!==!1,t=this.shown;return r`<sw-dialog open heading=${h("rvRevealTitle")} data-bridge-key-reveal-dialog @close=${()=>this.close()}>
      ${t?r`<div class="code"><span class="lbl">${h("rvCode")}</span><output data-bridge-key-new-code>${t.pairing_code}</output></div>
            <div class="code"><span class="lbl">${h("rvAddress")}</span><output>${t.addon_url}</output></div>
            <p class="note">${h("rvSteps")}</p>
            <div class="foot">
              ${this.copied?r`<span class="ok" role="status">${h("rvCopied")}</span>`:o}
              <sw-button @click=${()=>void this.copy(t.pairing_code)}>${h("rvCopy")}</sw-button>
              <sw-button variant="primary" @click=${()=>this.close()}>${h("rvClose")}</sw-button>
            </div>`:e?r`<p class="note">${h("rvStepUp")}</p>
              <div class="field">
                <label for="otp" class="lbl">${h("rvCodeLabel")}</label>
                <input id="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="8" data-bridge-key-otp .value=${this.otp}
                  @input=${s=>this.otp=s.target.value.replace(/\D/g,"")}
                  @keydown=${s=>{s.key==="Enter"&&this.otp.length>=6&&!this.busy&&this.reveal()}} />
              </div>
              ${this.error?r`<p class="err" role="alert">${this.error}</p>`:o}
              <div class="foot">
                <sw-button variant="ghost" @click=${()=>this.close()}>${h("rvBack")}</sw-button>
                <sw-button variant="primary" ?disabled=${this.busy||this.otp.length<6} data-bridge-key-reveal-yes @click=${()=>void this.reveal()}>${h("rvShow")}</sw-button>
              </div>`:r`<p class="note" role="status" data-bridge-key-step-up-none>${h("rvStepUpNone")}</p>
              <div class="foot"><sw-button variant="primary" @click=${()=>this.close()}>${h("rvClose")}</sw-button></div>`}
    </sw-dialog>`}render(){const e=this.status,t=e?.revocation;if(!e||!t)return o;const s=t.state==="revoked";return r`<div data-bridge-key-revoke=${t.state}>
      ${s?r`<div class="alert" role="alert" data-bridge-key-revoked>${h("rvRevoked",{t:Tt(t.revoked_at),name:t.revoked_by_name??""})}</div>
            <div class="note" data-bridge-key-revoke-path=${t.announce_path?"auto":"manual"}>${h(t.announce_path?"rvAuto":"rvManual")}</div>`:t.state==="repaired"&&t.repaired_at?r`<div class="note" data-bridge-key-repaired>${h("rvRepaired",{t:Tt(t.repaired_at)})}</div>`:o}
      <div class="row">
        <span class="lbl">${h("rvTitle")}</span>
        <span>
          ${s?r`<sw-button size="sm" variant="primary" ?disabled=${this.busy} data-bridge-key-reveal @click=${()=>{this.close(),this.dialog="reveal"}}>${h("rvReveal")}</sw-button>`:o}
          <sw-button size="sm" variant="danger" ?disabled=${this.busy} data-bridge-key-revoke-open @click=${()=>{this.close(),this.done=!1,this.dialog="confirm"}}>${h("rvButton")}</sw-button>
        </span>
      </div>
      <div class="note">${h("rvNote")}</div>
      ${this.done?r`<p class="ok" role="status">${h("rvDone")}</p>`:o}
      ${this.dialog==="confirm"?this.confirmDialog():this.dialog==="reveal"?this.revealDialog():o}
    </div>`}};Z.styles=j`
    ${ze}
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px 14px;
      padding: 10px 0;
      border-block-start: 1px solid var(--sw-border);
      flex-wrap: wrap;
    }
    .lbl {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
    }
    .note,
    .alert,
    .err,
    .ok,
    li,
    p {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .note {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      padding-block: 4px;
    }
    .alert {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
      padding-block: 6px;
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
      margin: 8px 0 0;
    }
    .ok {
      color: var(--sw-success-text, var(--sw-text-2));
      font-size: var(--sw-fs-sm);
    }
    ul {
      margin: 0;
      padding-inline-start: 18px;
      display: grid;
      gap: 6px;
      font-size: var(--sw-fs-sm);
    }
    .warn {
      margin-block-start: 12px;
      padding: 10px 12px;
      border: 1px solid var(--sw-danger-border, var(--sw-border-strong));
      border-radius: var(--sw-r-sm);
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
    }
    label.ack {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin-block-start: 10px;
      font-size: var(--sw-fs-sm);
    }
    label.ack sw-toggle {
      flex: none;
    }
    .field {
      display: grid;
      gap: 6px;
      margin-block-start: 12px;
    }
    .field input {
      min-block-size: 40px;
      inline-size: min(220px, 100%);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-md);
      letter-spacing: 0.15em;
      padding-inline: 10px;
      direction: ltr;
    }
    .code {
      display: grid;
      gap: 4px;
      margin-block-start: 8px;
    }
    .code output {
      direction: ltr;
      unicode-bidi: isolate;
      font-family: var(--sw-font-mono, ui-monospace, monospace);
      font-size: var(--sw-fs-md);
      padding: 8px 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      overflow-wrap: anywhere;
      user-select: all;
    }
    .foot {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-block-start: 16px;
      flex-wrap: wrap;
    }
    @media (max-width: 767px) and (pointer: coarse) {
      sw-button {
        --sw-ctl-h-sm: 44px;
      }
      .field input {
        min-block-size: 44px;
      }
    }
  `;le([$({attribute:!1})],Z.prototype,"status",2);le([d()],Z.prototype,"dialog",2);le([d()],Z.prototype,"ack",2);le([d()],Z.prototype,"otp",2);le([d()],Z.prototype,"shown",2);le([d()],Z.prototype,"copied",2);le([d()],Z.prototype,"busy",2);le([d()],Z.prototype,"error",2);le([d()],Z.prototype,"done",2);Z=le([E("sw-bridge-key-revoke")],Z);var Xi=Object.defineProperty,Yi=Object.getOwnPropertyDescriptor,he=(e,t,s,i)=>{for(var a=i>1?void 0:i?Yi(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&Xi(t,s,a),a};function Ge(e){if(!e)return"";const t=new Date(e),s=at(Ut());return Number.isNaN(t.getTime())?e:t.toLocaleString(s,{day:"2-digit",month:"2-digit",year:"2-digit",hour:"2-digit",minute:"2-digit"})}let ee=class extends O{constructor(){super(...arguments),this.s=null,this.notShown=!1,this.busy=!1,this.error="",this.asking=null,this.saved=!1,this.grant=null,this.grantError=""}connectedCallback(){if(super.connectedCallback(),Je()){this.notShown=!0;return}this.load(),this.loadGrant()}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.timer)}schedule(){window.clearTimeout(this.timer),!!this.s?.rotation&&xt.includes(this.s.rotation.state)&&(this.timer=window.setTimeout(()=>void this.load(),5e3))}async load(){try{this.s=await ma(),this.error=""}catch(e){const t=e.status;t===403||t===404?this.notShown=!0:this.error=g(e)}this.schedule()}async loadGrant(){try{this.grant=await ba(),this.grantError=""}catch(e){const t=e.status;t===403||t===404?this.grant="hidden":this.grantError=g(e)}}grantKind(e){return{active:"live",absent_or_revoked:"neutral",refused:"forbidden",unknown:"unknown",unsupported:"neutral",unavailable:"offline"}[e]}renderGrant(){const e=this.grant;if(e==="hidden")return o;if(e===null&&!this.grantError)return o;const t=e?ga(e):"unknown",s=e?wa(e):[],i=e&&t==="refused"?e.wiskey_code:null,a=xe()&&xa({api:!0,accessReadInstallation:N("access.read"),hidden:ls});return r`<div class="grant" data-bridge-key-grant=${t}>
      <div class="row">
        <span class="lbl">${h("sgTitle")}</span>
        <sw-badge kind=${this.grantKind(t)} label=${h(`sg_${t}`)} data-bridge-key-grant-state></sw-badge>
      </div>
      <div class="note" role="status" data-bridge-key-grant-text>${this.grantError||h(`sgText_${t}`)}</div>
      ${s.length?r`<div class="row" data-bridge-key-grant-actions>
            <span class="lbl">${h("sgActions")}</span>
            <span class="val">${s.map(n=>h(`sgCmd_${n.replace("/","_")}`)).join(" · ")}</span>
          </div>
          <div class="note" data-bridge-key-grant-no-cards>${h("sgNoCards")}</div>`:o}
      ${i?r`<div class="note" data-bridge-key-grant-code>${za(i)}</div>`:o}
      <div class="row" data-bridge-key-grant-owner>
        <span class="val">${h("sgOwner")}</span>
        ${a?r`<a class="link" href=${_a({tab:"tools",tool:null})} data-bridge-key-grant-open>${h("sgOpen")}</a>`:o}
      </div>
    </div>`}async run(e){this.busy=!0,this.error="",this.saved=!1;try{await e()}catch(t){this.error=g(t)}finally{this.busy=!1}await this.load()}overall(e){return e.revocation?.state==="revoked"?["error",h("stateRevoked")]:e.watchdog?.length?["error",h("stateAttention")]:e.rotation&&xt.includes(e.rotation.state)?["partial",h("stateRotating")]:e.last&&(e.last.state==="needs_repair"||e.last.state==="verify_failed")?["error",h("stateAttention")]:e.key&&e.key.readable===!1?["error",h("stateAttention")]:e.enabled?["live",h("stateReady")]:["neutral",h("stateOff")]}renderOwners(e){const t=e.owner_contacts;if(!t)return o;const s=a=>void this.run(async()=>{await ka(a),this.saved=!0}),i=t.candidates.filter(a=>!t.ids.includes(a.id));return r`<div class="row" data-bridge-key-owners>
        <span class="lbl">${h("ownerContacts")}</span>
        <span class="acts">
          <span class="chips">${t.users.map(a=>r`<span class="chip ${a.valid?"":"invalid"}" data-bridge-key-owner=${a.id} title=${a.valid?"":h("ownerInvalid")}>${a.name}
            <sw-button size="sm" variant="ghost" ?disabled=${this.busy} aria-label=${`${h("ownerRemove")} ${a.name}`} data-bridge-key-owner-remove
              @click=${()=>s(t.ids.filter(n=>n!==a.id))}>${h("ownerRemove")}</sw-button></span>`)}</span>
          ${i.length&&t.ids.length<t.max?r`<select aria-label=${h("ownerAdd")} ?disabled=${this.busy} data-bridge-key-owner-add
                @change=${a=>{const n=a.target.value;n&&s([...t.ids,n])}}>
                <option value="" selected>${h("ownerAdd")}</option>
                ${i.map(a=>r`<option value=${a.id}>${a.name}</option>`)}
              </select>`:o}
        </span>
      </div>
      <div class="note" data-bridge-key-owners-note>${t.set?h("ownerReach",{n:t.recipients}):h("ownerNone")}</div>`}watchLine(e){return e.code==="generation_mismatch"?h("wd_generation_mismatch",{a:e.arx_generation??"",b:e.bridge_generation??""}):He("wd_",e.code)}renderAsk(){if(!this.asking)return o;const e=this.asking;return r`<div class="row" data-bridge-key-confirm=${e}>
      <span class="val">${h(e==="hard_cut"?"confirmHardCut":"confirmRotate")}</span>
      <span class="acts">
        <sw-button size="sm" variant="primary" ?disabled=${this.busy} data-bridge-key-confirm-yes
          @click=${()=>{this.asking=null,this.run(()=>_t(e))}}>${h("confirm")}</sw-button>
        <sw-button size="sm" variant="ghost" ?disabled=${this.busy} @click=${()=>this.asking=null}>${h("cancel")}</sw-button>
      </span>
    </div>`}render(){if(this.notShown)return o;const e=this.s;if(!e)return this.error?r`<p class="err" role="alert">${this.error}</p>`:o;const[t,s]=this.overall(e),i=e.rotation,a=e.last,n=a&&a.state==="needs_repair"?a:null,p=e.blocked_by?He("bl_",e.blocked_by):"";return r`<sw-card heading=${h("title")} data-bridge-key>
      <div class="row">
        <span class="lbl">${h("switchLabel")}</span>
        <span class="acts">
          <sw-badge kind=${t} label=${s} data-bridge-key-state></sw-badge>
          <sw-toggle controlled .checked=${e.enabled} ?disabled=${this.busy||!e.enabled&&!e.go_live_permitted} label=${h("switchLabel")} labelHidden
            data-bridge-key-switch @change=${c=>void this.run(()=>zt({enabled:c.detail.checked}))}></sw-toggle>
        </span>
      </div>
      <div class="row">
        <span class="lbl">${h("keyId")}</span>
        <span class="val ltr" data-bridge-key-kid>${e.key?`${e.key.kid} · ${h("generation")} ${e.key.generation}`:h("none")}</span>
      </div>
      ${e.key?r`<div class="row"><span class="lbl">${h("since")}</span><span class="val">${Ge(e.key.activated_at??e.key.created_at)}</span></div>`:o}
      <div class="row">
        <span class="lbl">${h("lastRotation")}</span>
        <span class="val" data-bridge-key-last>${i??a?`${Ge((i??a).ended_at??(i??a).started_at)} · ${h((i??a).mode==="hard_cut"?"modeHardCut":"modeRoutine")} · ${He("st_",(i??a).state)}`:h("none")}</span>
      </div>
      <div class="row" data-bridge-key-auto>
        <span class="val" role="status">${e.automatic==="awaiting_click"?h("autoAwaitClick"):e.automatic==="waiting_for_bridge"?h("autoWaiting"):e.automatic==="scheduled"?h("autoScheduled"):e.automatic==="idle"?h("autoIdle"):""}</span>
        ${e.automatic==="awaiting_click"&&e.can_start?r`<sw-button size="sm" variant="primary" ?disabled=${this.busy} data-bridge-key-start-first @click=${()=>void this.run(()=>_t("routine"))}>${h("startFirst")}</sw-button>`:o}
      </div>
      ${$a(e)?r`<div class="note" role="status" data-bridge-key-doors-paused>${h("doorsPaused")}</div>`:o}
      ${(e.watchdog??[]).map(c=>r`<div class="alert" role="alert" data-bridge-key-watchdog=${c.code}>${this.watchLine(c)}</div>`)}
      <div class="note" data-bridge-key-hygiene>${h("hygieneNote")}</div>
      ${i?.retire_at?r`<div class="note" role="status">${h("retireAt",{t:Ge(i.retire_at)})}</div>`:o}
      <div class="row">
        <span class="lbl">${h("reminder")}</span>
        <span class="acts">
          ${e.reminder_due?r`<sw-badge kind="stale" label=${h("reminderDue")} data-bridge-key-reminder-due></sw-badge>`:o}
          <select aria-label=${h("reminder")} ?disabled=${this.busy} data-bridge-key-reminder
            @change=${c=>{const y=Number(c.target.value);this.run(async()=>{await zt({reminder_days:y}),this.saved=!0})}}>
            ${e.reminder_values.map(c=>r`<option value=${c} ?selected=${c===e.reminder_days}>${c?h("reminderDays",{n:c}):h("reminderOff")}</option>`)}
          </select>
        </span>
      </div>
      ${this.renderOwners(e)}
      ${e.hand_over?r`<div class="row" data-bridge-key-hand-over>
            <span class="lbl">${h("bridgeGen")}</span>
            <span class="val">${e.hand_over.bridge_generation??h("bridgeGenNone")}</span>
          </div>
          ${e.hand_over.last_rotation?.anchor_eligible&&!e.hand_over.anchor_decrease_available?r`<div class="note" data-bridge-key-anchor>${h("anchorUnavailable")}</div>`:o}`:o}
      ${this.renderAsk()}
      <div class="row">
        <span class="val" data-bridge-key-blocked>${p}</span>
        <span class="acts">
          ${n?r`<sw-button size="sm" ?disabled=${this.busy} data-bridge-key-resume @click=${()=>void this.run(()=>ya(n.id))}>${h("resume")}</sw-button>`:o}
          <sw-button size="sm" variant="primary" ?disabled=${this.busy||!e.can_start||!!this.asking} data-bridge-key-rotate
            @click=${()=>this.asking="routine"}>${h("rotate")}</sw-button>
          <sw-button size="sm" ?disabled=${this.busy||!e.can_start||!!this.asking} data-bridge-key-hard-cut
            @click=${()=>this.asking="hard_cut"}>${h("hardCut")}</sw-button>
        </span>
      </div>
      <sw-bridge-key-revoke .status=${e} data-bridge-key-revoke-section @changed=${()=>void this.load()}></sw-bridge-key-revoke>
      ${this.renderGrant()}
      ${this.error?r`<p class="err" role="alert">${this.error}</p>`:o}
      ${this.saved?r`<p class="ok" role="status">${h("saved")}</p>`:o}
    </sw-card>`}};ee.styles=j`
    ${ze}
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px 14px;
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
      flex-wrap: wrap;
    }
    .row:last-of-type {
      border-block-end: 0;
    }
    .lbl,
    .val,
    .note,
    .err,
    .ok {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .lbl {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
    }
    .val {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    ${st}
    .acts {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    select {
      min-block-size: 36px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      padding-inline: 8px;
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
      padding-block: 6px;
    }
    .note {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      padding-block: 6px;
    }
    .ok {
      color: var(--sw-success-text, var(--sw-text-2));
      font-size: var(--sw-fs-sm);
    }
    .chips {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      min-inline-size: 0;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-inline-size: 0;
      overflow-wrap: anywhere;
      font-size: var(--sw-fs-sm);
      padding-inline-start: 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
    }
    .chip.invalid {
      color: var(--sw-text-2);
      text-decoration: line-through;
    }
    .grant {
      border-block-start: 1px solid var(--sw-border);
      padding-block-start: var(--sw-s-1);
    }
    .link {
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-sm);
    }
    .alert {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
      padding-block: 6px;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    @media (max-width: 767px) and (pointer: coarse) {
      select {
        min-block-size: 44px;
      }
      sw-button {
        --sw-ctl-h-sm: 44px;
      }
      .link {
        display: inline-flex;
        align-items: center;
        min-block-size: 44px;
      }
    }
  `;he([d()],ee.prototype,"s",2);he([d()],ee.prototype,"notShown",2);he([d()],ee.prototype,"busy",2);he([d()],ee.prototype,"error",2);he([d()],ee.prototype,"asking",2);he([d()],ee.prototype,"saved",2);he([d()],ee.prototype,"grant",2);he([d()],ee.prototype,"grantError",2);ee=he([E("sw-bridge-key-card")],ee);const z="partners",Qi=()=>M(`${z}/settings`),It=e=>Le(`${z}/settings`,e),er=()=>M(`${z}/options`),tr=()=>M(`${z}/clients`),sr=e=>V(`${z}/clients`,{label:e}),ar=(e,t)=>V(`${z}/clients/${encodeURIComponent(e)}/state`,{state:t}),ir=e=>Mt(`${z}/clients/${encodeURIComponent(e)}`),rr=()=>M(`${z}/tokens`),nr=(e,t)=>V(`${z}/clients/${encodeURIComponent(e)}/tokens`,t),or=e=>V(`${z}/tokens/${encodeURIComponent(e)}/rotate`,{}),lr=e=>V(`${z}/tokens/${encodeURIComponent(e)}/revoke`),dr=()=>M(`${z}/endpoints`),cr=(e,t)=>V(`${z}/clients/${encodeURIComponent(e)}/endpoints`,t),pr=e=>Mt(`${z}/endpoints/${encodeURIComponent(e)}`),hr=(e,t)=>V(`${z}/endpoints/${encodeURIComponent(e)}/pause`,{paused:t}),ur=e=>V(`${z}/endpoints/${encodeURIComponent(e)}/secret/rotate`,{}),vr=e=>V(`${z}/endpoints/${encodeURIComponent(e)}/ping`),fr=()=>M(`${z}/deliveries?limit=50`),mr=()=>M(`${z}/outbox?state=dead&limit=50`),br=e=>V(`${z}/outbox/${encodeURIComponent(e)}/redeliver`),Fe={title:"ממשק לשותפים",stateOff:"כבוי",stateOn:"פעיל",stateBlocked:"ממתין לאישור הפעלה",apiSwitch:"גישת קריאה לשותפים",webhooksSwitch:"שליחת הודעות לשותפים",notPermitted:"ההפעלה דורשת סקירת אבטחה ואישור בעלים.",localOnly:"הפעלה רק מהרשת המקומית. כיבוי אפשרי מכל מקום.",tabPartners:"שותפים",tabTokens:"אסימונים",tabEndpoints:"יעדי הודעות",tabLog:"יומן משלוחים",logFailed:"יומן המשלוחים לא נטען",tabSettings:"הגדרות",partner:"שותף",partnerName:"שם השותף",addPartner:"הוספת שותף",disable:"השבתה",enable:"הפעלה",remove:"מחיקה",confirmRemove:"למחוק? כל האסימונים והיעדים של השותף יבוטלו.",confirmRemoveEndpoint:"למחוק את היעד? הודעות שבתור לא יישלחו.",none:"אין",label:"תיאור",scopes:"הרשאות גישה",sc_tickets_read:"קריאת קריאות שירות",sc_tickets_create:"פתיחת קריאות שירות",sc_temperature_read:"יחידות טמפרטורה",sc_elevators_read:"מעליות",restriction:"תחום",rk_installation:"כל ההתקנה",rk_site:"אתרים",rk_building:"מבנים",rk_floor:"קומות",departments:"מחלקות",sourceCidrs:"כתובות מקור מותרות (אופציונלי)",expiresDays:"תוקף בימים",textOption:"כותרת ותיאור הקריאה",peopleOption:"שמות מבקש ומטפל",createToken:"יצירת אסימון",rotate:"החלפה",revoke:"ביטול",confirmRevoke:"לבטל את האסימון? השותף יאבד גישה מיד.",shownOnce:"מוצג פעם אחת בלבד. העתיקו ושמרו עכשיו.",copy:"העתקה",copied:"הועתק",close:"סגירה",expires:"בתוקף עד",lastUsed:"שימוש אחרון",addrMasked:"כתובת חלקית (רשת בלבד)",st_active:"פעיל",st_expired:"פג תוקף",st_revoked:"בוטל",st_pending:"ממתין לבדיקה",st_paused:"מושהה",st_disabled:"מושבת",ownerGone:"יוצר האסימון אינו פעיל",url:"כתובת יעד (https, פורט {ports})",events:"אירועים",skipOwn:"לא לשלוח לשותף על קריאות שהוא פתח",createEndpoint:"הוספת יעד",ping:"בדיקה",pingOk:"הבדיקה הצליחה",pingFail:"הבדיקה נכשלה",pause:"השהיה",resume:"חידוש",rotateSecret:"החלפת סוד",queued:"בתור",dead:"נכשלו",redeliver:"שליחה חוזרת",attempt:"ניסיון",status:"תוצאה",ev_ticket_created:"קריאה נפתחה",ev_ticket_status_changed:"סטטוס קריאה השתנה",ev_ticket_done:"טיפול הסתיים",ev_temperature_alarm:"אזעקת טמפרטורה",ev_temperature_warning:"חריגת טמפרטורה",ev_temperature_offline:"חיישן טמפרטורה לא מדווח",ev_temperature_escalation:"הסלמת אזעקת טמפרטורה",ev_temperature_resolved:"טמפרטורה חזרה לתקינות",ev_elevator_fault:"תקלת מעלית",ev_elevator_out_of_service:"מעלית בהשבתה",ev_elevator_fire_service:"מעלית בפיקוד כבאים",ev_elevator_resolved:"מעלית חזרה לפעולה",v_token_default_days:"תוקף ברירת מחדל (ימים)",v_token_max_days:"תוקף מרבי (ימים)",v_max_endpoints:"מספר יעדים מרבי",v_rate_per_min:"בקשות לדקה לאסימון",v_rate_per_hour:"בקשות לשעה לאסימון",v_create_per_hour:"פתיחת קריאות לשעה",v_create_per_day:"פתיחת קריאות ליום",v_expiry_notice_days:"התראה לפני פקיעה (ימים)",v_rotation_overlap_hours:"חפיפה בהחלפה (שעות)",save:"שמירה",saved:"נשמר",cancel:"ביטול",choosePartner:"בחירת שותף"},Jt=Dt("en","i18n/partners","en"),gr={he:Fe,en:Jt,ar:{},ru:{}},wr=["ar","ru"];function lt(){return Bt(["en","ar","ru"])}function v(e,t,s=lt()){const i=gr[s][e]??Fe[e]??e;return At(i,t)}function H(e,t,s=lt()){const i=`${e}${t.replace(/\./g,"_")}`;return i in Fe?v(i,void 0,s):t}jt("i18n/partners",{he:Fe,en:Jt},wr);var $r=Object.defineProperty,yr=Object.getOwnPropertyDescriptor,C=(e,t,s,i)=>{for(var a=i>1?void 0:i?yr(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&$r(t,s,a),a};function Pe(e){if(!e)return"";const t=new Date(e),s=at(lt());return Number.isNaN(t.getTime())?e:t.toLocaleString(s,{day:"2-digit",month:"2-digit",year:"2-digit",hour:"2-digit",minute:"2-digit"})}function Ze(e){return e==="active"?"live":e==="paused"||e==="pending"?"partial":e==="expired"||e==="revoked"||e==="disabled"?"neutral":"stale"}let _=class extends O{constructor(){super(...arguments),this.s=null,this.notShown=!1,this.busy=!1,this.error="",this.ok="",this.tab="partners",this.clients=[],this.tokens=[],this.endpoints=[],this.log=[],this.deadRows=[],this.logFailed=null,this.opts=null,this.once=null,this.confirm=null,this.fClient="",this.fToken={client:"",label:"",scopes:new Set,kind:"installation",ids:new Set,depts:new Set,text:!0,people:!1,days:0,cidrs:""},this.fEp={client:"",label:"",url:"",events:new Set,kind:"installation",ids:new Set,skipOwn:!0},this.values={}}connectedCallback(){super.connectedCallback(),this.load()}get on(){return!!this.s&&(this.s.api_active||this.s.webhooks_active)}async load(){try{if(this.s=await Qi(),this.values={...this.s.values},this.error="",this.on){const[e,t,s,i]=await Promise.all([tr(),rr(),dr(),er()]);this.clients=e.items,this.tokens=t.items,this.endpoints=s.items,this.opts=i,this.tab==="log"&&await this.loadLog()}else this.tab!=="settings"&&(this.tab="settings")}catch(e){e.status===403?this.notShown=!0:this.error=g(e)}}async loadLog(){try{const[e,t]=await Promise.all([fr(),mr()]);this.log=e.items,this.deadRows=t.items,this.logFailed=null}catch(e){this.logFailed={e}}}async run(e,t=""){this.busy=!0,this.error="",this.ok="";try{await e(),this.ok=t}catch(s){this.error=g(s)}finally{this.busy=!1}await this.load()}showOnce(e){this.once=e??null}toggleIn(e,t){const s=new Set(e);return s.has(t)?s.delete(t):s.add(t),s}clientName(e){return this.clients.find(t=>t.id===e)?.label??e}placeOptions(e){const t=this.opts;return t?e==="site"?t.sites:e==="building"?t.buildings:e==="floor"?t.floors:[]:[]}renderSwitches(e){const t=this.on?"live":e.go_live_permitted?"neutral":"partial",s=this.on?v("stateOn"):e.go_live_permitted?v("stateOff"):v("stateBlocked"),i=(a,n)=>r`<div class="row">
      <span class="lbl">${n}</span>
      <sw-toggle controlled .checked=${e[a]} ?disabled=${this.busy||!e[a]&&(!e.go_live_permitted||e.remote)} label=${n} labelHidden
        data-partner-switch=${a} @change=${p=>void this.run(()=>It({[a]:p.detail.checked}))}></sw-toggle>
    </div>`;return r`<div class="row"><span class="lbl">${v("title")}</span><sw-badge kind=${t} label=${s} data-partner-state></sw-badge></div>
      ${i("api",v("apiSwitch"))}${i("webhooks",v("webhooksSwitch"))}
      ${e.go_live_permitted?o:r`<div class="note" role="status" data-partner-not-permitted>${v("notPermitted")}</div>`}
      ${e.go_live_permitted&&e.remote?r`<div class="note" role="status">${v("localOnly")}</div>`:o}`}renderTabs(){const e=this.on?["partners","tokens","endpoints","log","settings"]:["settings"],t={partners:v("tabPartners"),tokens:v("tabTokens"),endpoints:v("tabEndpoints"),log:v("tabLog"),settings:v("tabSettings")};return r`<div class="tabs" role="tablist">${e.map(s=>r`<button role="tab" aria-selected=${this.tab===s?"true":"false"} data-partner-tab=${s}
      @click=${()=>{this.tab=s,s==="log"&&this.loadLog()}}>${t[s]}</button>`)}</div>`}renderOnce(){if(!this.once)return o;const e=this.once;return r`<div class="once" role="alert" data-partner-once>
      <span class="val">${v("shownOnce")}</span>
      <code>${e}</code>
      <span class="acts">
        <sw-button size="sm" @click=${async()=>{try{await navigator.clipboard.writeText(e),this.ok=v("copied")}catch{}}}>${v("copy")}</sw-button>
        <sw-button size="sm" variant="ghost" data-partner-once-close @click=${()=>this.once=null}>${v("close")}</sw-button>
      </span>
    </div>`}renderConfirm(){if(!this.confirm)return o;const e=this.confirm;return r`<div class="row" data-partner-confirm><span class="val">${e.text}</span><span class="acts">
      <sw-button size="sm" variant="primary" ?disabled=${this.busy} @click=${()=>{this.confirm=null,this.run(e.run)}}>${e.action}</sw-button>
      <sw-button size="sm" variant="ghost" @click=${()=>this.confirm=null}>${v("cancel")}</sw-button></span></div>`}renderPartners(){return r`<div class="form">
        <input type="text" maxlength="80" .value=${this.fClient} placeholder=${v("partnerName")} aria-label=${v("partnerName")}
          @input=${e=>this.fClient=e.target.value} />
        <span class="acts"><sw-button size="sm" variant="primary" ?disabled=${this.busy||!this.fClient.trim()} data-partner-add
          @click=${()=>void this.run(async()=>{await sr(this.fClient.trim()),this.fClient=""},v("saved"))}>${v("addPartner")}</sw-button></span>
      </div>
      <div class="list">${this.clients.length?this.clients.map(e=>r`<div class="row" data-partner-client=${e.id}>
        <span class="lbl">${e.label}</span>
        <span class="acts">
          <sw-badge kind=${Ze(e.state)} label=${H("st_",e.state)}></sw-badge>
          <span class="val">${v("tabTokens")} ${e.tokens} · ${v("tabEndpoints")} ${e.endpoints}</span>
          <sw-button size="sm" ?disabled=${this.busy} @click=${()=>void this.run(()=>ar(e.id,e.state==="active"?"disabled":"active"))}>${e.state==="active"?v("disable"):v("enable")}</sw-button>
          <sw-button size="sm" variant="ghost" ?disabled=${this.busy} @click=${()=>this.confirm={text:v("confirmRemove"),action:v("remove"),run:()=>ir(e.id)}}>${v("remove")}</sw-button>
        </span></div>`):r`<div class="note">${v("none")}</div>`}</div>`}renderRestriction(e,t,s,i){const a=this.s;return r`<span class="chips"><span class="val">${v("restriction")}</span>
        <select aria-label=${v("restriction")} @change=${n=>s(n.target.value)}>
          ${a.restriction_kinds.map(n=>r`<option value=${n} .selected=${n===e}>${H("rk_",n)}</option>`)}
        </select></span>
      ${e!=="installation"?r`<span class="chips">${this.placeOptions(e).map(n=>r`<label><input type="checkbox" .checked=${t.has(n.id)}
        @change=${()=>i(this.toggleIn(t,n.id))} />${n.name}</label>`)}</span>`:o}`}renderTokens(){const e=this.fToken,t=this.s,s=[...e.scopes].some(n=>n.startsWith("tickets.")),i=!!e.client&&e.scopes.size>0&&(e.kind==="installation"||e.ids.size>0)&&(!e.scopes.has("tickets.create")||e.depts.size>0),a=()=>void this.run(async()=>{const n=e.cidrs.split(/[\s,]+/).map(c=>c.trim()).filter(Boolean),p=await nr(e.client,{label:e.label.trim()||void 0,scopes:[...e.scopes],restriction_kind:e.kind,restriction_ids:e.kind==="installation"?void 0:[...e.ids],departments:s?[...e.depts]:void 0,source_cidrs:n.length?n:void 0,personal:{ticket_text:e.text,ticket_people:e.people},expires_days:e.days>0?e.days:void 0});this.showOnce(p.token),this.fToken={...this.fToken,label:"",scopes:new Set,ids:new Set,depts:new Set,cidrs:"",days:0}},v("saved"));return r`<div class="form" data-partner-token-form>
        <span class="chips"><select aria-label=${v("choosePartner")} @change=${n=>this.fToken={...e,client:n.target.value}}>
          <option value="">${v("choosePartner")}</option>
          ${this.clients.filter(n=>n.state==="active").map(n=>r`<option value=${n.id} .selected=${n.id===e.client}>${n.label}</option>`)}
        </select>
        <input type="text" maxlength="80" .value=${e.label} placeholder=${v("label")} aria-label=${v("label")} @input=${n=>this.fToken={...e,label:n.target.value}} /></span>
        <span class="chips"><span class="val">${v("scopes")}</span>${t.scopes.map(n=>r`<label><input type="checkbox" .checked=${e.scopes.has(n)}
          data-partner-scope=${n} @change=${()=>this.fToken={...e,scopes:this.toggleIn(e.scopes,n)}} />${H("sc_",n)}</label>`)}</span>
        ${this.renderRestriction(e.kind,e.ids,n=>this.fToken={...e,kind:n,ids:new Set},n=>this.fToken={...e,ids:n})}
        ${s?r`<span class="chips"><span class="val">${v("departments")}</span>${(this.opts?.departments??[]).map(n=>r`<label><input type="checkbox" .checked=${e.depts.has(n.id)}
          @change=${()=>this.fToken={...e,depts:this.toggleIn(e.depts,n.id)}} />${n.name}</label>`)}</span>
          <span class="chips"><label><input type="checkbox" .checked=${e.text} @change=${()=>this.fToken={...e,text:!e.text}} />${v("textOption")}</label>
          <label><input type="checkbox" .checked=${e.people} data-partner-people @change=${()=>this.fToken={...e,people:!e.people}} />${v("peopleOption")}</label></span>`:o}
        <span class="chips"><label>${v("expiresDays")} <input type="number" min="1" max=${t.values.token_max_days??365} placeholder=${String(t.values.token_default_days??90)}
          .value=${e.days?String(e.days):""} @input=${n=>this.fToken={...e,days:Number(n.target.value)||0}} /></label>
          <input type="text" class="ltr" .value=${e.cidrs} placeholder=${v("sourceCidrs")} aria-label=${v("sourceCidrs")} @input=${n=>this.fToken={...e,cidrs:n.target.value}} /></span>
        <span class="acts"><sw-button size="sm" variant="primary" ?disabled=${this.busy||!i} data-partner-token-create @click=${a}>${v("createToken")}</sw-button></span>
      </div>
      <div class="list">${this.tokens.length?this.tokens.map(n=>r`<div class="row" data-partner-token=${n.id}>
        <span class="lbl">${this.clientName(n.client_id)}${n.label?` · ${n.label}`:""} <span class="val ltr">…${n.last4}</span></span>
        <span class="val">${n.scopes.map(p=>H("sc_",p)).join(", ")} · ${H("rk_",n.restriction_kind)} · ${v("expires")} ${Pe(n.expires_at)}${n.last_used_at?` · ${v("lastUsed")} ${Pe(n.last_used_at)}`:""}${n.last_used_at&&n.last_used_addr?r` · <bdi dir="ltr" data-last-used-addr title=${v("addrMasked")}>${n.last_used_addr}</bdi>`:o}</span>
        <span class="acts">
          <sw-badge kind=${Ze(n.state)} label=${H("st_",n.state)}></sw-badge>
          ${n.owner_gone?r`<sw-badge kind="stale" label=${v("ownerGone")}></sw-badge>`:o}
          ${n.state==="active"?r`<sw-button size="sm" ?disabled=${this.busy} @click=${()=>void this.run(async()=>this.showOnce((await or(n.id)).token))}>${v("rotate")}</sw-button>
            <sw-button size="sm" variant="ghost" ?disabled=${this.busy} @click=${()=>this.confirm={text:v("confirmRevoke"),action:v("revoke"),run:()=>lr(n.id)}}>${v("revoke")}</sw-button>`:o}
        </span></div>`):r`<div class="note">${v("none")}</div>`}</div>`}renderEndpoints(){const e=this.fEp,t=this.s,s=!!e.client&&e.url.startsWith("https://")&&e.events.size>0&&(e.kind==="installation"||e.ids.size>0),i=()=>void this.run(async()=>{const a=await cr(e.client,{label:e.label.trim()||void 0,url:e.url.trim(),events:[...e.events],restriction_kind:e.kind,restriction_ids:e.kind==="installation"?void 0:[...e.ids],skip_own:e.skipOwn});this.showOnce(a.secret),this.fEp={...this.fEp,label:"",url:"",events:new Set,ids:new Set}},v("saved"));return r`<div class="form" data-partner-endpoint-form>
        <span class="chips"><select aria-label=${v("choosePartner")} @change=${a=>this.fEp={...e,client:a.target.value}}>
          <option value="">${v("choosePartner")}</option>
          ${this.clients.filter(a=>a.state==="active").map(a=>r`<option value=${a.id} .selected=${a.id===e.client}>${a.label}</option>`)}
        </select>
        <input type="text" maxlength="80" .value=${e.label} placeholder=${v("label")} aria-label=${v("label")} @input=${a=>this.fEp={...e,label:a.target.value}} /></span>
        <input type="url" class="ltr" maxlength="2048" .value=${e.url} placeholder=${v("url",{ports:t.allowed_ports.join(" / ")})} aria-label=${v("url",{ports:t.allowed_ports.join(" / ")})}
          data-partner-url @input=${a=>this.fEp={...e,url:a.target.value}} />
        <span class="chips"><span class="val">${v("events")}</span>${t.event_types.map(a=>r`<label><input type="checkbox" .checked=${e.events.has(a)}
          @change=${()=>this.fEp={...e,events:this.toggleIn(e.events,a)}} />${H("ev_",a)}</label>`)}</span>
        ${this.renderRestriction(e.kind,e.ids,a=>this.fEp={...e,kind:a,ids:new Set},a=>this.fEp={...e,ids:a})}
        <span class="chips"><label><input type="checkbox" .checked=${e.skipOwn} @change=${()=>this.fEp={...e,skipOwn:!e.skipOwn}} />${v("skipOwn")}</label></span>
        <span class="acts"><sw-button size="sm" variant="primary" ?disabled=${this.busy||!s} data-partner-endpoint-create @click=${i}>${v("createEndpoint")}</sw-button></span>
      </div>
      <div class="list">${this.endpoints.length?this.endpoints.map(a=>r`<div class="row" data-partner-endpoint=${a.id}>
        <span class="lbl">${this.clientName(a.client_id)}${a.label?` · ${a.label}`:""} <span class="val ltr">${a.host}</span></span>
        <span class="val">${a.events.map(n=>H("ev_",n)).join(", ")} · ${v("queued")} ${a.queued} · ${v("dead")} ${a.dead}</span>
        <span class="acts">
          <sw-badge kind=${Ze(a.state)} label=${H("st_",a.state)}></sw-badge>
          <sw-button size="sm" ?disabled=${this.busy||!t.webhooks_active} @click=${()=>void this.run(async()=>{if((await vr(a.id)).state!=="delivered")throw new Error(v("pingFail"))},v("pingOk"))}>${v("ping")}</sw-button>
          <sw-button size="sm" ?disabled=${this.busy} @click=${()=>void this.run(()=>hr(a.id,a.state!=="paused"))}>${a.state==="paused"?v("resume"):v("pause")}</sw-button>
          <sw-button size="sm" ?disabled=${this.busy} @click=${()=>void this.run(async()=>this.showOnce((await ur(a.id)).secret))}>${v("rotateSecret")}</sw-button>
          <sw-button size="sm" variant="ghost" ?disabled=${this.busy} @click=${()=>this.confirm={text:v("confirmRemoveEndpoint"),action:v("remove"),run:()=>pr(a.id)}}>${v("remove")}</sw-button>
        </span></div>`):r`<div class="note">${v("none")}</div>`}</div>`}renderLog(){return r`<div class="list" data-partner-log>
      ${this.logFailed?Ca({error:this.logFailed.e,heading:v("logFailed"),retry:()=>this.loadLog()}):o}
      ${this.deadRows.map(e=>r`<div class="row"><span class="val">${Pe(e.occurred_at)} · ${H("ev_",e.type)} · ${e.dead_reason??""}</span>
        <sw-button size="sm" ?disabled=${this.busy} @click=${()=>void this.run(()=>br(e.id))}>${v("redeliver")}</sw-button></div>`)}
      ${this.log.length?this.log.map(e=>r`<div class="row"><span class="val">${Pe(e.started_at)} · ${H("ev_",e.type)} · ${v("attempt")} ${e.attempt}</span>
        <span class="val ltr">${e.http_status??""} ${e.error_class??""} · ${e.duration_ms} ms</span></div>`):this.logFailed?o:r`<div class="note">${v("none")}</div>`}
    </div>`}renderSettings(){const e=this.s;return r`<div class="form" data-partner-settings>
      ${Object.keys(e.values).map(t=>r`<label class="row"><span class="val">${H("v_",t)}</span>
        <input type="number" min=${e.ranges[t]?.[0]??0} max=${e.ranges[t]?.[1]??0} .value=${String(this.values[t]??e.values[t])}
          @input=${s=>this.values={...this.values,[t]:Number(s.target.value)}} /></label>`)}
      <span class="acts"><sw-button size="sm" variant="primary" ?disabled=${this.busy} data-partner-settings-save
        @click=${()=>{const t=Object.fromEntries(Object.entries(this.values).filter(([s,i])=>i!==e.values[s]));this.run(()=>It({values:t}),v("saved"))}}>${v("save")}</sw-button></span>
    </div>`}render(){if(this.notShown)return o;const e=this.s;if(!e)return this.error?r`<p class="err" role="alert">${this.error}</p>`:o;const t={partners:()=>this.renderPartners(),tokens:()=>this.renderTokens(),endpoints:()=>this.renderEndpoints(),log:()=>this.renderLog(),settings:()=>this.renderSettings()}[this.tab]();return r`<sw-card heading=${v("title")} data-partner-api>
      ${this.renderSwitches(e)}
      ${this.renderTabs()}
      ${this.renderOnce()}
      ${this.renderConfirm()}
      ${t}
      ${this.error?r`<p class="err" role="alert">${this.error}</p>`:o}
      ${this.ok?r`<p class="ok" role="status">${this.ok}</p>`:o}
    </sw-card>`}};_.styles=j`
    ${ze}
    .row { display: flex; align-items: center; justify-content: space-between; gap: 8px 14px; padding: 8px 0; border-block-end: 1px solid var(--sw-border); flex-wrap: wrap; }
    .row:last-child { border-block-end: 0; }
    .lbl { font-size: var(--sw-fs-md); font-weight: var(--sw-fw-medium); min-inline-size: 0; overflow-wrap: anywhere; }
    .val, .note { font-size: var(--sw-fs-sm); color: var(--sw-text-2); min-inline-size: 0; overflow-wrap: anywhere; }
    ${st}
    .acts { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .tabs { display: flex; gap: 4px; flex-wrap: wrap; padding-block: 8px; border-block-end: 1px solid var(--sw-border); }
    .tabs button { font: inherit; font-size: var(--sw-fs-sm); min-block-size: 32px; padding-inline: 10px; border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); background: var(--sw-surface); color: var(--sw-text); cursor: pointer; }
    .tabs button[aria-selected='true'] { background: var(--sw-accent); color: var(--sw-text-inverse); border-color: transparent; }
    .list { max-block-size: 320px; overflow-y: auto; }
    .form { display: grid; gap: 8px; padding-block: 10px; border-block-end: 1px solid var(--sw-border); }
    .chips { display: flex; flex-wrap: wrap; gap: 6px 12px; font-size: var(--sw-fs-sm); }
    .chips label { display: inline-flex; align-items: center; gap: 4px; }
    input[type='text'], input[type='number'], input[type='url'], select { min-block-size: 36px; border: 1px solid var(--sw-border-strong); border-radius: var(--sw-r-sm);
      background: var(--sw-surface); color: var(--sw-text); font: inherit; font-size: var(--sw-fs-sm); padding-inline: 8px; min-inline-size: 0; }
    .once { display: grid; gap: 6px; padding: 10px; margin-block: 8px; border: 1px solid var(--sw-warning-border, var(--sw-border-strong)); border-radius: var(--sw-r-md);
      background: var(--sw-warning-bg, var(--sw-surface-2)); }
    .once code { font-family: var(--sw-font-mono, monospace); font-size: var(--sw-fs-sm); overflow-wrap: anywhere; direction: ltr; unicode-bidi: isolate; user-select: all; }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); padding-block: 6px; }
    .ok { color: var(--sw-success-text, var(--sw-text-2)); font-size: var(--sw-fs-sm); padding-block: 6px; }
    @media (max-width: 767px) and (pointer: coarse) {
      input, select, .tabs button { min-block-size: 44px; }
      sw-button { --sw-ctl-h-sm: 44px; }
    }
  `;C([d()],_.prototype,"s",2);C([d()],_.prototype,"notShown",2);C([d()],_.prototype,"busy",2);C([d()],_.prototype,"error",2);C([d()],_.prototype,"ok",2);C([d()],_.prototype,"tab",2);C([d()],_.prototype,"clients",2);C([d()],_.prototype,"tokens",2);C([d()],_.prototype,"endpoints",2);C([d()],_.prototype,"log",2);C([d()],_.prototype,"deadRows",2);C([d()],_.prototype,"logFailed",2);C([d()],_.prototype,"opts",2);C([d()],_.prototype,"once",2);C([d()],_.prototype,"confirm",2);C([d()],_.prototype,"fClient",2);C([d()],_.prototype,"fToken",2);C([d()],_.prototype,"fEp",2);C([d()],_.prototype,"values",2);_=C([E("sw-partner-api-card")],_);var kr=Object.defineProperty,xr=Object.getOwnPropertyDescriptor,k=(e,t,s,i)=>{for(var a=i>1?void 0:i?xr(t,s):t,n=e.length-1,p;n>=0;n--)(p=e[n])&&(a=(i?p(t,s,a):p(a))||a);return i&&a&&kr(t,s,a),a};const _r=[{key:"go2rtc_url",label:l("כתובת go2rtc")},{key:"go2rtc_api_username",label:l("משתמש go2rtc (אם מוגן)")},{key:"wiskey_username",label:l("משתמש עמדות WisKey (מצלמות)")},{key:"bootstrap_admin_username",label:l("שם משתמש של מנהל המערכת הראשון")},{key:"log_level",label:l("רמת לוג")}];function ve(e){if(!e)return"—";const t=new Date(e);return Number.isNaN(t.getTime())?String(e):t.toLocaleString(tt(),{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"})}let w=class extends O{constructor(){super(...arguments),this.bubbleSkin=new ds(this),this.raw=null,this.report=null,this.recorder=null,this.error="",this.busy=!1,this.notify=null,this.notifyError="",this.notifyPlan=null,this.notifyBusy=!1,this.notifyResult="",this.sys=null,this.sysRecorder="nvr-1",this.sysRecorders=[],this.sysError="",this.sysMsg="",this.sysBusy=!1,this.ntpForm=null,this.changes=[],this.wiskey=null,this.wiskeyError="",this.wiskeyForm=null,this.wiskeyClear=null,this.wiskeyMsg="",this.wiskeyBusy=!1,this.sysOk=!0,this.notifyOk=!0,this.wiskeyOk=!0}get sysApi(){return We(this.sysRecorder)}static statusLine(e,t,s){const i=r`<sw-icon name=${t===!0?"check":"warning"} size=${13}></sw-icon>`;if(s==="data-nvr-system-msg"){const a=t==="warn"?"warn":t?"ok":"err";return r`<div class=${`msg ${a}`} data-nvr-system-msg=${a}>${i}${e}</div>`}if(s==="data-nvr-result"){const a=t==="warn"?"warn":t?"ok":"err";return r`<div class=${`msg ${a}`} data-nvr-result=${a}>${i}${e}</div>`}return r`<div class=${`msg ${t?"ok":"err"}`} role=${t?"status":"alert"} data-wiskey-cred-msg>${i}${e}</div>`}updated(e){(e.has("sysMsg")||e.has("sysOk"))&&this.sysMsg&&pt(this.sysMsg,this.sysOk===!0?"polite":"assertive"),(e.has("notifyResult")||e.has("notifyOk"))&&this.notifyResult&&pt(this.notifyResult,this.notifyOk===!0?"polite":"assertive")}connectedCallback(){super.connectedCallback(),xe()&&this.load()}async load(){this.loadNvr(),this.loadWiskey(),this.busy=!0;try{this.raw=await M("health"),this.error=""}catch(e){this.error=g(e)}try{const e=ht()?null:await cs();this.recorder=e?.recorder??null,this.sysRecorders=e?.recorders??[]}catch{this.recorder=null}try{this.report=await ps()}catch{this.report=null}this.busy=!1}check(e){return this.report?.checks.find(t=>t.id===e)??null}row(e,t,s=""){return r`<div class="check"><span>${e}</span><span class=${`val ${s}`}>${t==null||t===""?"—":String(t)}</span></div>`}static writesOffHint(e){return r`<div class="hint" role="note" data-nvr-writes-off=${e}><sw-icon name="lock" size=${13}></sw-icon> ${l("שינויי הגדרות ב־NVR כבויים עבור המקליט הזה. אפשר להפעיל אותם בהגדרות החיבור של ה־NVR.")}</div>`}sectionHead(e,t){return r`<div class="syshead"><sw-icon name=${e} size=${15}></sw-icon>${t}</div>`}async loadNvr(){if(xe()&&!ht()){try{const[e,t]=await Promise.all([ws(),Ue(10)]);this.notify=e,this.changes=t.changes,this.notifyError=""}catch(e){this.notifyError=g(e)}this.loadSystem()}}get sysVendor(){return this.sysRecorders.find(e=>e.id===this.sysRecorder)?.vendor??this.sys?.vendor??null}async loadSystem(){if(this.sysRecorders.find(t=>t.id===this.sysRecorder)?.vendor==="frigate"){this.sys=null,this.sysError="";return}const e=this.sysRecorder;try{const t=await We(e).nvrSystem();if(e!==this.sysRecorder)return;this.sys=t,this.sysError=""}catch(t){if(e!==this.sysRecorder)return;this.sysError=g(t)}}recorderName(e){return this.sysRecorders.length>1?this.sysRecorders.find(t=>t.id===e)?.name??e:""}async pulse(e){if(this.sysBusy)return;const t=this.sysRecorder,s=l("יציאה {id}{v}",{id:e.id,v:e.name?` · ${e.name}`:""}),i=this.recorderName(t);!await Ye({heading:l("הפעלת יציאת אזעקה"),body:[l("להפעיל עכשיו את {output}{rec}?",{output:s,rec:i?l(" ב־{name}",{name:i}):""}),l("זהו ממסר פיזי: הוא עשוי להפעיל צופר, תאורה או שער{v}.",{v:e.pulse_ms?l(" למשך {v} שנ׳",{v:e.pulse_ms/1e3}):""}),l("הפעולה נרשמת באודיט עם שם המשתמש.")].join(`
`),confirmLabel:l("הפעל את היציאה"),danger:!0,focusCancel:!0})||t!==this.sysRecorder||this.sysAction(l("הפעלת יציאה {id}",{id:e.id}),()=>We(t).pulseNvrOutput(e.id),!0)}async sysAction(e,t,s=!1){if(this.sysBusy)return;this.sysBusy=!0,this.sysMsg="";const i=()=>s?l("{label}: ה־NVR אישר את הפקודה · נרשם באודיט.",{label:e}):l("{label}: בוצע ונרשם באודיט.",{label:e});let a=!1;try{await t(),a=!0,await Promise.all([this.loadSystem(),Ue(10).then(n=>this.changes=n.changes)]),this.sysOk=!0,this.sysMsg=i()}catch(n){a?(this.sysOk=!0,this.sysMsg=i()):et(n)!==null?(this.sysOk="warn",this.sysMsg=Zt(e,et(n))):s&&Lt(n)==="unknown"?(this.sysOk="warn",this.sysMsg=`${e}: ${l("לא ידוע אם הפעולה בוצעה · בדקו במקום לפני הפעלה חוזרת")}`):(this.sysOk=!1,this.sysMsg=`${e}: ${g(n)}`)}finally{this.sysBusy=!1,this.updateComplete.then(()=>Te(this.renderRoot.querySelector("[data-nvr-system-msg]")))}}rebootSection(){return r`${this.sectionHead("refresh",l("הפעלה מחדש"))}
      <recorder-reboot-panel recorder-id=${this.sysRecorder} recorder-name=${this.recorderName(this.sysRecorder)} data-nvr-reboot-panel
        @recorder-reboot-changed=${()=>void Ue(10).then(e=>this.changes=e.changes).catch(()=>{})}></recorder-reboot-panel>`}renderSystemCard(){const e=this.sys,t=a=>`${(a/1024).toFixed(0)} GB`,s=e?.time?.drift_s??null,i=s===null?"":Math.abs(s)<=2?"ok":Math.abs(s)<=30?"warn":"err";return r`<sw-card heading=${l("מערכת ה־NVR")} subheading=${l("שעון ו־NTP, דיסקים ובדיקת S.M.A.R.T., יציאות אזעקה, הפעלה מחדש · כל כתיבה דורשת הרשאה רגישה ונרשמת")} data-nvr-system>
      ${this.sysRecorders.length>1?r`<sw-field label="NVR"><select data-nvr-system-recorder ?disabled=${this.sysBusy} @change=${a=>{this.sysRecorder=a.target.value,this.sys=null,this.sysMsg="",this.loadSystem()}}>
            ${this.sysRecorders.map(a=>r`<option value=${a.id} ?selected=${a.id===this.sysRecorder}>${a.name}</option>`)}
          </select></sw-field>`:o}
      ${this.sysVendor==="frigate"?r`<frigate-summary recorder-id=${this.sysRecorder} data-nvr-system-frigate></frigate-summary>`:e&&e.supported===!1?r`<div class="hint" data-nvr-system-unsupported>${l("פרטי השעון, הדיסקים והיציאות אינם זמינים עבור מקליט מסוג זה.")}</div>
          ${this.rebootSection()}`:r`${this.sysError?r`<div class="msg err" role="alert" data-nvr-system-error><sw-icon name="warning" size=${13}></sw-icon>${this.sysError}</div>`:o}
      ${e?r`
          ${this.sectionHead("clock",l("שעון"))}
          ${e.time?r`${this.row(l("שעון ה־NVR"),`${e.time.local_time??"—"} · ${e.time.mode==="NTP"?"NTP":l("ידני")}`)}
                ${this.row(l("סטייה מול שעון השרת"),s===null?"—":l("{v}{drift} שנ׳",{v:s>0?"+":"",drift:s}),i)}
                ${this.row(l("שרת NTP"),e.time.ntp?l("{v}:{port} · כל {interval_min} דק׳",{v:e.time.ntp.host??"—",port:e.time.ntp.port,interval_min:e.time.ntp.interval_min}):"—")}
                ${e.can.time?r`<div class="actions">
                      <sw-button size="sm" icon="clock" ?disabled=${this.sysBusy} data-nvr-sync-clock @click=${()=>this.sysAction(l("סנכרון השעון"),()=>this.sysApi.setNvrTime({sync_now:!0}))}>${l("סנכרן לשעון השרת עכשיו")}</sw-button>
                      <sw-button size="sm" variant="ghost" ?disabled=${this.sysBusy} data-nvr-ntp-edit @click=${()=>this.ntpForm=this.ntpForm?null:{host:e.time?.ntp?.host??"",port:e.time?.ntp?.port??123,interval_min:e.time?.ntp?.interval_min||1440}}>${l("שרת NTP…")}</sw-button>
                    </div>
                    ${this.ntpForm?r`<div class="two" data-nvr-ntp-form>
                          <sw-field label=${l("שרת NTP")}><input data-ltr .value=${this.ntpForm.host} @input=${a=>this.ntpForm={...this.ntpForm,host:a.target.value}} /></sw-field>
                          <sw-field label=${l("מרווח (דקות)")}><input type="number" min="1" max="10080" data-ltr .value=${String(this.ntpForm.interval_min)} @input=${a=>this.ntpForm={...this.ntpForm,interval_min:Number(a.target.value)}} /></sw-field>
                          <div class="actions"><sw-button size="sm" variant="primary" ?disabled=${this.sysBusy||!this.ntpForm.host} data-nvr-ntp-save @click=${()=>{const a=this.ntpForm;this.sysAction(l("שרת NTP"),async()=>{await this.sysApi.setNvrNtp({host:a.host.trim(),port:a.port,interval_min:a.interval_min}),this.ntpForm=null})}}>${l("כתוב ל־NVR")}</sw-button></div>
                        </div>`:o}`:e.writes_enabled===!1?w.writesOffHint("time"):r`<div class="hint">${l("כתיבת שעון / NTP: הרשאה nvr.config.time (תפקיד מותאם).")}</div>`}`:r`<div class="hint">${l("השעון לא נקרא{v}.",{v:e.errors.time?` (${e.errors.time})`:""})}</div>`}
          ${this.sectionHead("storage",l("דיסקים ו־S.M.A.R.T."))}
          ${e.disks.length?e.disks.map(a=>r`<div data-nvr-disk=${a.id}>
                ${this.row(`${a.name} (${a.type})`,l("{status} · {gb} · פנוי {gb2} ({v}%)",{status:a.status,gb:t(a.capacity_mb),gb2:t(a.free_mb),v:a.capacity_mb?Math.round(a.free_mb/a.capacity_mb*100):0}),a.status==="ok"?"ok":"warn")}
                ${a.smart?this.row("S.M.A.R.T.",l("{v} · {v2}°C · {v3} ימי פעילות{v4}",{v:a.smart.all_eval??"—",v2:a.smart.temperature_c??"—",v3:a.smart.power_on_days??"—",v4:a.smart.test_status?l(" · בדיקה: {test_status} {test_percent}%",{test_status:a.smart.test_status,test_percent:a.smart.test_percent}):""}),a.smart.all_eval==="functional"?"ok":"warn"):this.row("S.M.A.R.T.",l("לא זמין"))}
                ${e.can.storage?r`<div class="actions"><sw-button size="sm" icon="storage" ?disabled=${this.sysBusy} data-nvr-smart-test=${a.id} @click=${()=>this.sysAction(l("בדיקת S.M.A.R.T. קצרה"),()=>this.sysApi.startSmartTest(a.id,"short"),!0)}>${l("בדיקת S.M.A.R.T. קצרה")}</sw-button><span class="hint">${l("מעמיסה את הדיסק בזמן ריצתה; מומלץ בשעות שקטות")}</span></div>`:o}
              </div>`):r`<div class="hint">${l("לא נקראו דיסקים{v}.",{v:e.errors.disks?` (${e.errors.disks})`:""})}</div>`}
          ${this.sectionHead("bell",l("יציאות אזעקה"))}
          ${e.outputs.length?e.outputs.map(a=>r`<div class="check" data-nvr-output=${a.id}><span>${l("יציאה {id}{v}",{id:a.id,v:a.name?` · ${a.name}`:""})} <span class="hint">${a.io_type==="local"?l("ממסר ב־NVR"):l("במצלמה")} · ${a.use_type==="whiteLight"?l("אור לבן"):a.use_type==="disable"?l("לא בשימוש"):a.use_type}${a.pulse_ms?l(" · פולס {v} שנ׳",{v:a.pulse_ms/1e3}):""}</span></span>
                ${a.pulse_supported?e.can.alarm?r`<sw-button size="sm" icon="bell" ?disabled=${this.sysBusy||!a.enabled} data-nvr-pulse=${a.id} @click=${()=>void this.pulse(a)}>${l("הפעל (pulse)")}</sw-button>`:r`<span class="val">${a.enabled?l("פעיל"):l("כבוי")}</span>`:r`<span class="val" data-nvr-output-unsupported>${l("הפעלה דרך המצלמה בלבד (ה־NVR לא מעביר)")}</span>`}
              </div>`):r`<div class="hint">${l("אין יציאות{v}.",{v:e.errors.outputs?` (${e.errors.outputs})`:""})}</div>`}
          ${this.sysMsg?w.statusLine(this.sysMsg,this.sysOk,"data-nvr-system-msg"):o}
          ${this.rebootSection()}`:this.sysError?o:r`<div class="hint">${l("קורא את מצב המערכת מה־NVR…")}</div>`}`}
    </sw-card>`}async loadWiskey(){if(N("system.configure"))try{this.wiskey=await hs(),this.wiskeyError=""}catch(e){this.wiskeyError=w.wiskeyFailure(l("רשימת העמדות לא נטענה"),e)}}static wiskeyFailure(e,t){return`${e}: ${g(t)}${t instanceof ge?` (${t.code})`:""}`}wiskeyName(e){return this.wiskey?.stations.find(s=>s.station_id===e)?.name||e}async saveWiskey(){const e=this.wiskeyForm;if(!(!e||this.wiskeyBusy)){this.wiskeyBusy=!0,this.wiskeyMsg="";try{await us(e.station_id,{username:e.username.trim(),password:e.password}),this.wiskeyForm=null,this.wiskeyOk=!0,this.wiskeyMsg=l("החשבון של {wiskeyName} נשמר; התמונה מהמצלמה תילקח מחדש איתו.",{wiskeyName:this.wiskeyName(e.station_id)}),await this.loadWiskey()}catch(t){this.wiskeyOk=!1,this.wiskeyMsg=w.wiskeyFailure(l("לא נשמר"),t)}finally{this.wiskeyBusy=!1}}}async clearWiskey(){const e=this.wiskeyClear;if(!(!e||this.wiskeyBusy)){this.wiskeyBusy=!0,this.wiskeyMsg="";try{await vs(e.station_id),this.wiskeyClear=null,this.wiskeyOk=!0,this.wiskeyMsg=e.known?l("החשבון של {v} הוסר; העמדה חוזרת לחשבון המשותף.",{v:e.name||e.station_id}):l("הרשומה של {station_id} הוסרה.",{station_id:e.station_id}),await this.loadWiskey()}catch(t){this.wiskeyOk=!1,this.wiskeyMsg=w.wiskeyFailure(l("לא הוסר"),t)}finally{this.wiskeyBusy=!1}}}renderWiskeyStation(e,t){const s=this.wiskeyForm?.station_id===e.station_id?this.wiskeyForm:null,i=e.override?"override":t.default_configured?"default":"none",a=e.override?l("חשבון משלה · מאז {when}",{when:ve(e.override_updated_at)}):t.default_configured?l("החשבון המשותף"):l("אין חשבון · אין תמונה מהמצלמה");return r`<div data-wiskey-station=${e.station_id} data-wiskey-cred-state=${i}>
      <div class="check">
        <span>${e.name||e.station_id}${e.known?e.has_camera?o:r` <span class="hint">${l("· ללא מצלמה")}</span>`:r` <span class="hint" data-wiskey-cred-unknown>${l("· לא ברשימת העמדות של WisKey כרגע")}</span>`}</span>
        <span class=${`val ${e.override?"ok":t.default_configured?"":"warn"}`} data-wiskey-cred-status>${a}</span>
      </div>
      ${s?r`<div class="two" data-wiskey-cred-form>
            <sw-field label=${l("משתמש")}><input data-ltr data-wiskey-cred-user autocomplete="off" .value=${s.username} @input=${n=>this.wiskeyForm={...s,username:n.target.value}} /></sw-field>
            <sw-field label=${l("סיסמה")}><input type="password" data-ltr data-wiskey-cred-password autocomplete="new-password" .value=${s.password} @input=${n=>this.wiskeyForm={...s,password:n.target.value}} /></sw-field>
            <div class="actions">
              <sw-button size="sm" variant="primary" icon="check" ?disabled=${this.wiskeyBusy||!s.username.trim()||!s.password} data-wiskey-cred-save @click=${()=>this.saveWiskey()}>${this.wiskeyBusy?l("שומר…"):l("שמור")}</sw-button>
              <sw-button size="sm" variant="ghost" ?disabled=${this.wiskeyBusy} data-wiskey-cred-cancel @click=${()=>this.wiskeyForm=null}>${l("ביטול")}</sw-button>
            </div>
            <div class="hint">${l("החשבון נשמר בבסיס הנתונים של Arx ואינו מוצג שוב; השמירה נרשמת באודיט בלי הסיסמה. החשבון אינו נבדק מול העמדה - אם הוא שגוי, במרכז הכניסה לא תהיה תמונה מהמצלמה.")}</div>
          </div>`:r`<div class="actions">
            ${e.known?r`<sw-button size="sm" icon="edit" ?disabled=${this.wiskeyBusy} data-wiskey-cred-edit @click=${()=>{this.wiskeyMsg="",this.wiskeyForm={station_id:e.station_id,username:"",password:""}}}>${e.override?l("החלפת החשבון…"):l("חשבון משלה לעמדה…")}</sw-button>`:o}
            ${e.override?r`<sw-button size="sm" variant="ghost" icon="trash" ?disabled=${this.wiskeyBusy} data-wiskey-cred-clear @click=${()=>{this.wiskeyMsg="",this.wiskeyClear=e}}>${e.known?l("חזרה לחשבון המשותף"):l("הסרת הרשומה")}</sw-button>`:o}
          </div>`}
    </div>`}renderWiskeyCard(){if(!N("system.configure"))return o;const e=this.wiskey,t=this.wiskeyClear;return r`<sw-card heading=${l("מצלמות עמדות WisKey")} subheading=${l("חשבון ה־RTSP שאיתו go2rtc מושך את מצלמת כל עמדה: המשותף שהוגדר בתשתית המערכת, או חשבון משלה לעמדה שצריכה אחר · הערכים עצמם אינם מוצגים")} data-wiskey-credentials>
      ${this.wiskeyError?r`<div class="msg err" role="alert" data-wiskey-cred-error><sw-icon name="warning" size=${13}></sw-icon>${this.wiskeyError}</div>`:o}
      ${e?r`${this.row(l("חשבון משותף (wiskey_username, הסיסמה בכרטיס סודות)"),e.default_configured?l("מוגדר"):l("לא מוגדר"),e.default_configured?"ok":"warn")}
          ${e.state!=="ready"?r`<div class="hint" data-wiskey-cred-feed=${e.state}>${l("WisKey אינו מחובר כרגע (מצב:")} <span class="ltr">${e.state}</span>${l("); מוצג מה שידוע ל־Arx.")}</div>`:o}
          ${e.stations.length?e.stations.map(s=>this.renderWiskeyStation(s,e)):r`<div class="hint" data-wiskey-cred-empty>${l("אין עמדות ברשימה.")}</div>`}
          ${this.wiskeyMsg?w.statusLine(this.wiskeyMsg,this.wiskeyOk,"data-wiskey-cred-msg"):o}`:this.wiskeyError?o:r`<div class="hint">${l("קורא את רשימת העמדות…")}</div>`}
      ${t?r`<sw-dialog open heading=${l("הסרת החשבון של העמדה")} subheading=${t.name||t.station_id} data-wiskey-cred-confirm @close=${()=>this.wiskeyClear=null}>
            <div class="dlgtext">${l("{v} ההסרה נרשמת באודיט.",{v:t.known?e?.default_configured?l("העמדה תחזור לחשבון המשותף, והתמונה מהמצלמה תילקח מחדש איתו."):l("לעמדה לא יישאר חשבון. אם אין לתמונה שלה דרך אחרת, היא לא תוצג עד שיוגדר חשבון."):l("הרשומה תימחק מבסיס הנתונים של Arx.")})}</div>
            <div slot="footer"><sw-button variant="danger" ?disabled=${this.wiskeyBusy} data-wiskey-cred-confirm-run @click=${()=>this.clearWiskey()}>${this.wiskeyBusy?l("מסיר…"):l("הסר")}</sw-button><sw-button variant="ghost" @click=${()=>this.wiskeyClear=null}>${l("ביטול")}</sw-button></div>
          </sw-dialog>`:o}
    </sw-card>`}renderConnectionCard(){return N("system.configure")?r`<nvr-recorders-card></nvr-recorders-card>`:o}planNotify(e,t,s){const i=e?e.length:this.notify?.channels.length??0;this.notifyResult="",this.notifyPlan={channels:e,smart:t,enabled:s,label:l("{v} Notify Surveillance Center ב־{n} ערוצים{v2}",{v:s?l("הפעלת"):l("כיבוי"),n:i,v2:t?l(" · תנועה + אירועים חכמים"):l(" · זיהוי תנועה")})}}async runNotify(){const e=this.notifyPlan;if(!(!e||this.notifyBusy)){this.notifyBusy=!0;try{const t=await $s({channels:e.channels,smart:e.smart,enabled:e.enabled});this.notifyOk=!t.failed&&!t.unknown,this.notifyResult=l("בוצע: {applied} שינויים · {unchanged} כבר היו כך · {skipped} דולגו (סוג אירוע שלא מוגדר בערוץ) · {failed} נכשלו",{applied:t.applied,unchanged:t.unchanged,skipped:t.skipped,failed:t.failed})+(t.unknown?` · ${l("{n} לא ידוע אם נשמרו (הקשר עם ה־NVR נפסק) · לבדוק",{n:t.unknown})}`:""),this.notifyPlan=null,await this.loadNvr()}catch(t){this.notifyOk=!1,this.notifyResult=g(t)}finally{this.notifyBusy=!1}}}async rollback(e,t=!1){if(this.notifyBusy)return;this.notifyBusy=!0;let s=null;try{await ys(e.id,t),this.notifyOk=!0,this.notifyResult=t?l("השינוי {target} הוחזר למצב הקודם בכל זאת · נרשם באודיט.",{target:e.target}):l("השינוי {target} הוחזר למצב הקודם.",{target:e.target}),await this.loadNvr()}catch(a){const n=a instanceof ge?a.code:"";n==="changed_since"&&!t?(s=g(a),this.notifyOk="warn",this.notifyResult=`${s} ${l("לא נכתב דבר ל־NVR.")}`):n==="already_rolled_back"?(this.notifyOk="warn",this.notifyResult=l("השינוי {target} כבר הוחזר קודם לכן · לא נכתב דבר ל־NVR.",{target:e.target}),await this.loadNvr()):(this.notifyOk=!1,this.notifyResult=g(a))}finally{this.notifyBusy=!1}if(await this.updateComplete,s===null){Te(this.renderRoot.querySelector("[data-nvr-result]"));return}Te(this.renderRoot.querySelector(`[data-nvr-rollback="${CSS.escape(e.id)}"]`)?.shadowRoot?.querySelector("button")),await Ye({heading:l("החזרת שינוי ב־NVR"),body:[s,l("החזרה בכל זאת תכתוב ל־NVR את המצב שלפני השינוי {target} ותדרוס את מה שמוגדר בו עכשיו.",{target:e.target}),l("הפעולה נרשמת באודיט עם שם המשתמש.")].join(`
`),confirmLabel:l("החזר בכל זאת"),danger:!0,focusCancel:!0})&&await this.rollback(e,!0)}renderNotifyCard(){const e=this.notify,t=i=>i===null?"—":r`<span class=${`yn ${i?"on":"off"}`} part=${`yn ${i?"yn-on":"yn-off"}`} role="img" aria-label=${i?l("נשלחת"):l("לא נשלחת")}><sw-icon name=${i?"check":"close"} size=${12}></sw-icon></span>`,s=[{key:"channel",label:l("ערוץ"),kind:"num",align:"start"},{key:"name",label:l("מצלמה"),cellAttrs:()=>({"data-nvr-cam":!0})},{key:"motion",label:l("תנועה"),cellAttrs:i=>({"data-nvr-motion":i.motion.supported?String(i.motion.center):"none"}),render:i=>i.motion.supported?t(i.motion.center):r`<span class="mut">${l("לא מוגדר")}</span>`},{key:"smart",label:l("אירועים חכמים"),render:i=>i.smart_supported?r`<span class="num">${i.smart_center}/${i.smart_supported}</span>`:r`<span class="mut">${l("אין")}</span>`},{key:"act",label:l("פעולה"),kind:"actions",render:i=>e?.can_write&&i.motion.supported&&!i.motion.center?r`<sw-button size="sm" data-nvr-enable-one=${i.channel} @click=${()=>this.planNotify([i.channel],!1,!0)}>${l("הפעל")}</sw-button>`:o}];return r`<sw-card heading=${l("התראות מה־NVR (Notify Surveillance Center)")} subheading=${l("אילו ערוצים מודיעים ל־Arx על תנועה ועל אירועים חכמים · כתיבה מאושרת ל־NVR, עם החזר")} data-nvr-notify>
      ${this.notifyError?r`<div class="msg err" role="alert" data-nvr-notify-error><sw-icon name="warning" size=${13}></sw-icon>${this.notifyError}</div>`:o}
      ${e?r`<sw-table class="matrix" bare static-rows data-nvr-matrix rowKey="channel" .columns=${s} .rows=${e.channels}
            .rowAttrs=${i=>({"data-nvr-channel":String(i.channel)})}></sw-table>
          <div class="hint legend"><span class="yn on"><sw-icon name="check" size=${12}></sw-icon></span> ${l("ההתראה נשלחת ל־Arx ·")} <span class="yn off"><sw-icon name="close" size=${12}></sw-icon></span> ${l("הערוץ מקליט אבל לא מודיע · אירועים חכמים = חציית קו, פריצה לאזור, כניסה ויציאה מאזור (רק במצלמות שמגדירות אותם).")}</div>
          ${e.can_write?r`<div class="actions">
                <sw-button variant="primary" size="sm" icon="bell" ?disabled=${this.notifyBusy} data-nvr-enable-all @click=${()=>this.planNotify(null,!1,!0)}>${l("הפעל תנועה בכל הערוצים")}</sw-button>
                <sw-button size="sm" icon="bell" ?disabled=${this.notifyBusy} data-nvr-enable-smart @click=${()=>this.planNotify(null,!0,!0)}>${l("הפעל גם אירועים חכמים")}</sw-button>
              </div>`:e.writes_enabled===!1?w.writesOffHint("notify"):r`<div class="hint" data-nvr-no-permission>${l('לכתיבה ל־NVR נדרשת ההרשאה "{permission}" — מוקנית למנהל המערכת, ולאחרים דרך תפקיד מותאם (הגדרות ‹ משתמשים והרשאות ‹ תפקידים), גם למנהל מערכת.',{permission:e.permission})}</div>`}
          ${this.notifyResult?w.statusLine(this.notifyResult,this.notifyOk,"data-nvr-result"):o}
          ${this.changes.length?r`<div class="syshead"><sw-icon name="history" size=${15}></sw-icon>${l("שינויים אחרונים ב־NVR")}</div>
            <ul class="changes" data-nvr-changes>${this.changes.map(i=>r`<li><span class="ltr">${i.created_at.slice(0,16).replace("T"," ")}</span> · ${i.target} · ${i.note||i.kind} · <span data-nvr-change-status=${i.status}>${ci(i)}</span>${i.actor_username?` · ${i.actor_username}`:""}
              ${i.status==="applied"&&e.can_write&&i.writes_enabled!==!1?r`<sw-button variant="ghost" size="sm" ?disabled=${this.notifyBusy} data-nvr-rollback=${i.id} @click=${()=>this.rollback(i)}>${l("החזר")}</sw-button>`:o}
              ${i.status==="applied"&&i.writes_enabled===!1?r`<span class="dim" data-nvr-rollback-off=${i.id}>${l("· החזר כבוי (שינויי הגדרות ב־NVR כבויים)")}</span>`:o}</li>`)}</ul>`:o}`:this.notifyError?o:r`<div class="hint">${l("קורא את הגדרות ה־NVR…")}</div>`}
      ${this.notifyPlan?r`<sw-dialog open heading=${l("כתיבה ל־NVR")} subheading=${this.notifyPlan.label} data-nvr-confirm @close=${()=>this.notifyPlan=null}>
            <div class="dlgtext">${l("השינוי נכתב להגדרות ה־NVR בזהות המשתמש של חיבור ה־NVR, נרשם באודיט עם המסמך לפני ואחרי, וניתן להחזרה מרשימת השינויים. הקלטות אינן מושפעות.")}</div>
            <div slot="footer"><sw-button variant="primary" ?disabled=${this.notifyBusy} data-nvr-confirm-run @click=${()=>this.runNotify()}>${this.notifyBusy?l("כותב…"):l("כתוב ל־NVR")}</sw-button><sw-button variant="ghost" @click=${()=>this.notifyPlan=null}>${l("ביטול")}</sw-button></div>
          </sw-dialog>`:o}
    </sw-card>`}renderApi(){const e=this.raw;return r`
      <sw-page crumbs=${l("הגדרות")} heading=${l("חיבורים")} subheading=${l("מצב החיבורים של המערכת: NVR, go2rtc, תשתית המערכת ואחסון · פרטי חיבור ה־NVR נשמרים כאן")}>
        <sw-button slot="actions" icon="refresh" ?disabled=${this.busy} @click=${()=>this.load()}>${this.busy?l("בודק…"):l("רענון")}</sw-button>
        ${this.error?r`<sw-state-panel state="error" heading=${l("מצב החיבורים לא נטען")} hint=${this.error}></sw-state-panel>`:o}
        ${e?r`<div class="two" data-connections>
              <div class="grouplabel">${l("מערכת ה־NVR")}</div>
              ${e.mode==="ha_only"?r`<sw-card heading=${l("NVR - מצב ללא NVR")} subheading=${l("לא מוגדר - דילוג מכוון")} data-nvr-less-connections>
                    ${this.row(l("מצב ההתקנה"),l("תשתית המערכת בלבד (ללא NVR)"))}
                    <div class="hint">${l("מצלמות, לייב, אירועים, הקלטות, תיקים וייצוא מוסתרים; המפה, חשמל והתקנים ו־WisKey עובדים כרגיל.")}</div>
                  </sw-card>
                  ${this.renderConnectionCard()}`:r`
              <sw-card heading="NVR (Hikvision, ISAPI + RTSP)" subheading=${e.nvr_configured?l("מוגדר · קריאה בלבד"):l("לא מוגדר")}>
                ${this.row(l("חיבור מוגדר"),e.nvr_configured?l("כן"):l("לא"),e.nvr_configured?"ok":"err")}
                ${this.recorder?this.row(l("דגם · קושחה"),`${this.recorder.model??"—"} · ${this.recorder.firmware??"—"}`):o}
                ${this.row(l("גילוי מצלמות"),l("{cameras} ערוצים · כל {v} דק׳",{cameras:e.discovery.cameras,v:Math.round(e.discovery.interval_s/60)}))}
                ${this.row(l("גילוי אחרון תקין"),ve(e.discovery.cameras_last_ok),e.discovery.cameras_last_error?"warn":"ok")}
                ${e.discovery.cameras_last_error?this.row(l("שגיאת גילוי"),e.discovery.cameras_last_error,"err"):o}
                ${this.row(l("זרם התראות (alertStream)"),e.events.ingest.connected?l("מחובר · פעימה {when}",{when:ve(e.events.ingest.last_heartbeat_at)}):l("מנותק{v}",{v:e.events.ingest.last_error?` · ${e.events.ingest.last_error}`:""}),e.events.ingest.connected?"ok":"err")}
                ${this.row(l("התראות שנשמרו מאז ההפעלה"),e.events.ingest.events_stored,e.events.ingest.connected&&!e.events.ingest.events_stored?"warn":"")}
                ${e.events.ingest.connected&&!e.events.ingest.last_event_at?r`<div class="hint" data-no-alerts-hint>${l('ה־NVR מחובר אבל לא שלח התראה מאז ההפעלה — ב־NVR יש להפעיל "Notify Surveillance Center" ב־linkage של זיהוי התנועה; עד אז אירועי תנועה נגזרים מההקלטות כל 10 דקות.')}</div>`:o}
                ${this.row(l("אירועים שנגזרו מהקלטות (ריצה אחרונה)"),`${e.events.derive.derived} · ${ve(e.events.derive.last_ok)}`,e.events.derive.last_error?"warn":"")}
              </sw-card>
              ${this.renderNotifyCard()}
              ${this.renderSystemCard()}
              ${this.renderConnectionCard()}`}
              <div class="grouplabel">${l("שירותים ותשתית נוספים")}</div>
              <sw-card heading=${l("go2rtc (relay לווידאו)")} subheading=${e.go2rtc_configured?l("מוגדר"):e.mode==="ha_only"?l("לא מוגדר - רשות במצב ללא NVR"):ut()?l("לא מוגדר"):l("לא מוגדר - נדרש כשיש NVR")}>
                ${this.row(l("חיבור מוגדר"),e.go2rtc_configured?l("כן"):l("לא"),e.go2rtc_configured?"ok":e.mode==="ha_only"?"":"err")}
                ${!e.go2rtc_configured&&e.mode==="ha_only"?r`<div class="hint" data-go2rtc-optional>${l("במצב ללא NVR go2rtc נדרש רק לווידאו של עמדות WisKey.")}</div>`:o}
                ${ut()?o:r`<div class="hint" data-go2rtc-required>${fs}</div>`}
                ${this.row(l("סנכרון זרמים אחרון תקין"),ve(e.discovery.streams_last_ok),e.discovery.streams_last_error?"warn":"ok")}
                ${e.discovery.streams_last_error?this.row(l("שגיאת סנכרון זרמים"),e.discovery.streams_last_error,"err"):o}
                ${this.check("go2rtc")?this.row(l("בדיקת בריאות"),this.check("go2rtc").detail,this.check("go2rtc").status==="ok"?"ok":this.check("go2rtc").status==="warn"?"warn":"err"):r`<div class="hint">${l('פרטי הזרמים והגרסה מוצגים ב"הגדרות ‹ כללי ‹ בריאות ועבודות" (דורש הרשאת ניהול).')}</div>`}
              </sw-card>
              ${this.renderWiskeyCard()}
              ${N("system.configure")?r`<sw-secrets-card></sw-secrets-card>`:o}
              ${N("system.configure")?r`<sw-bridge-key-card></sw-bridge-key-card>`:o}
              ${N("partner.manage")?r`<sw-partner-api-card></sw-partner-api-card>`:o}
              ${N("system.configure")?r`<sw-door-setup data-door-setup></sw-door-setup><sw-door-inventory data-door-inventory></sw-door-inventory><sw-door-blocks data-door-blocks></sw-door-blocks><sw-emergency-open-settings></sw-emergency-open-settings>`:o}
              ${N("system.configure")||N("access.admin.read")?r`<sw-wiskey-relay-map data-relay-map></sw-wiskey-relay-map>`:o}
              <sw-card heading=${l("תשתית המערכת")} subheading=${e.home_assistant.connected?l("מחובר · גרסה {v}",{v:e.home_assistant.ha_version??""}):e.home_assistant.configured?l("מוגדר, מנותק"):l("לא מוגדר")}>
                ${this.row(l("חיבור"),e.home_assistant.connected?l("מחובר"):l("מנותק{v}",{v:e.home_assistant.last_error?` · ${e.home_assistant.last_error}`:""}),e.home_assistant.connected?"ok":"err")}
                ${this.row(l("ישויות בקטלוג"),e.home_assistant.entities)}
                ${this.row(l("תמונת מצב אחרונה"),ve(e.home_assistant.last_snapshot_at))}
                ${this.row(l("עדכון ישות אחרון"),ve(e.home_assistant.last_event_at))}
                ${this.row(l("רישום (אזורים / קומות) עודכן"),ve(e.home_assistant.last_registry_at))}
                ${this.row(l("התחברויות מחדש מאז ההפעלה"),e.home_assistant.reconnects,e.home_assistant.reconnects>3?"warn":"")}
                ${this.row(l("מקור הזהות"),e.identity_source==="ingress"?l("תשתית המערכת (כניסה מקומית)"):e.identity_source)}
              </sw-card>
              <sw-card heading=${l("אחסון וכלים")} subheading=${l("גרסה {version}",{version:e.version})}>
                ${this.row(l("בסיס הנתונים"),e.db.ok?l("תקין · מהדורת הרשאות {permission_revision}",{permission_revision:e.db.permission_revision}):l("שגיאה"),e.db.ok?"ok":"err")}
                ${this.row(l("תיקיית הנתונים (/data)"),e.data_dir_writable?l("ניתנת לכתיבה"):l("לא ניתנת לכתיבה"),e.data_dir_writable?"ok":"err")}
                ${this.row(l("ממיר תוכניות PDF"),e.renderer??l("חסר"),e.renderer?"ok":"warn")}
                ${this.row(l("אירועים שמורים"),e.events.stored)}
                ${this.check("thumbnails")?this.row(l("תמונות אירועים (ffmpeg)"),this.check("thumbnails").detail,this.check("thumbnails").status==="ok"?"ok":"warn"):o}
                ${this.check("backups")?this.row(l("גיבויים"),this.check("backups").detail,this.check("backups").status==="ok"?"ok":"warn"):o}
              </sw-card>
            </div>
            <sw-card heading=${l("איפה מגדירים")} subheading=${l("חיבורים נוספים מוגדרים בהגדרות SmplWise Arx בתשתית המערכת; הערכים אינם מוצגים כאן ושינוי דורש הפעלה מחדש; סיסמאות ומפתחות בכרטיס סודות")}>
              <div class="opts" data-connection-options>
                ${_r.map(t=>r`<div class="check"><span>${t.label}</span><span class="val ltr">${t.key}</span></div>`)}
              </div>
              <div class="hint">${l("משתמש ה־NVR צריך הרשאות צפייה והקלטות; Arx כותב ל־NVR רק דרך הפעולות המאושרות בעמוד הזה, ורק עם הרשאה רגישה.")}</div>
            </sw-card>`:this.error?o:r`<sw-state-panel state="loading" heading=${l("קורא את מצב החיבורים…")}></sw-state-panel>`}
      </sw-page>
    `}render(){return xe()?this.renderApi():r`<sw-page crumbs=${l("הגדרות")} heading=${l("חיבורים")} subheading=${l("מצב החיבורים של המערכת: NVR, go2rtc, תשתית המערכת ואחסון · כתיבה ל־NVR רק בפעולות המאושרות, עם הרשאה רגישה")}>
      <sw-state-panel icon="link" state="empty" heading=${l("החיבורים מוצגים מול שרת אמיתי")} hint=${l("במצב הדגמה אין חיבורים לקרוא. שלבי ההתקנה עם נתוני הדגמה נמצאים באשף ההתקנה.")} actionLabel=${l("לאשף ההתקנה")} @action=${()=>window.location.hash="#/system/wizard"}></sw-state-panel>
    </sw-page>`}};w.styles=[Me,j`
    /* SETUPPLAN-POLISH-2331: the channel matrix is a dense data table (ui-ux-pro-max: tabular numerals, a quiet header, a row
       hover under a pointer that hovers, a scroll box of its own so a 16-channel recorder never widens the page on a phone) */
    /* CR-CMP2-TABLES-REST-2470 (owner N10): the channel matrix is the shared table on the well (a 16-channel recorder never widens the page:
       the camera names wrap, the table is never wider than the card) */
    sw-table.matrix {
      --sw-table-min: 0;
      --sw-table-head-bg: transparent;
      --sw-table-cell-pad: 8px 12px;
      margin-block: var(--sw-s-2);
      border-radius: var(--sw-r-md);
      background: var(--sw-well, var(--sw-surface-2));
    }
    sw-table.matrix::part(cell) {
      white-space: normal;
    }
    sw-table.matrix::part(yn) {
      display: inline-grid;
      place-items: center;
      inline-size: 22px;
      block-size: 22px;
      border-radius: var(--sw-r-pill);
      vertical-align: middle;
    }
    sw-table.matrix::part(yn-on) {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    sw-table.matrix::part(yn-off) {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    /* a yes / no mark: a drawn check or cross in a small tinted chip (the success / neutral tones of the fact rows) */
    .yn {
      display: inline-grid;
      place-items: center;
      inline-size: 22px;
      block-size: 22px;
      border-radius: var(--sw-r-pill);
      vertical-align: middle;
    }
    .yn.on {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .yn.off {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .legend .yn {
      inline-size: 18px;
      block-size: 18px;
    }
    .msg {
      margin-block-start: var(--sw-s-2);
    }
    .dlgtext {
      font-size: var(--sw-fs-sm);
      line-height: 1.6;
      color: var(--sw-text);
    }
    ul.changes {
      list-style: none;
      margin: 0;
      padding: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    ul.changes li {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px var(--sw-s-2);
      padding-block: 6px;
      border-block-end: 1px solid var(--sw-border);
    }
    ul.changes li:last-child {
      border-block-end: 0;
    }
    ul.changes li .ltr {
      font-variant-numeric: tabular-nums;
      color: var(--sw-text-3);
    }
    /* owner round 4 (1.1): the system card packed clock/disks/outputs/reboot behind bare bold text with no
       separation - a wall of controls. A real section head (icon, label, rule) makes it scannable. */
    .syshead {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-block: 14px 4px;
      padding-block-start: 12px;
      border-block-start: 1px solid var(--sw-border);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    .syshead:first-child {
      margin-block-start: 0;
      padding-block-start: 0;
      border-block-start: 0;
    }
    .syshead sw-icon {
      color: var(--sw-accent);
    }
    .opts {
      columns: 2;
      column-gap: 24px;
    }
    .opts .check {
      break-inside: avoid;
    }
    @media (max-width: 767px) {
      .opts {
        columns: 1;
      }
      .check {
        flex-wrap: wrap;
      }
      .val {
        max-inline-size: 100%;
      }
    }
  `,Ft];k([d()],w.prototype,"raw",2);k([d()],w.prototype,"report",2);k([d()],w.prototype,"recorder",2);k([d()],w.prototype,"error",2);k([d()],w.prototype,"busy",2);k([d()],w.prototype,"notify",2);k([d()],w.prototype,"notifyError",2);k([d()],w.prototype,"notifyPlan",2);k([d()],w.prototype,"notifyBusy",2);k([d()],w.prototype,"notifyResult",2);k([d()],w.prototype,"sys",2);k([d()],w.prototype,"sysRecorder",2);k([d()],w.prototype,"sysRecorders",2);k([d()],w.prototype,"sysError",2);k([d()],w.prototype,"sysMsg",2);k([d()],w.prototype,"sysBusy",2);k([d()],w.prototype,"ntpForm",2);k([d()],w.prototype,"changes",2);k([d()],w.prototype,"wiskey",2);k([d()],w.prototype,"wiskeyError",2);k([d()],w.prototype,"wiskeyForm",2);k([d()],w.prototype,"wiskeyClear",2);k([d()],w.prototype,"wiskeyMsg",2);k([d()],w.prototype,"wiskeyBusy",2);k([d()],w.prototype,"sysOk",2);k([d()],w.prototype,"notifyOk",2);k([d()],w.prototype,"wiskeyOk",2);w=k([E("system-setup")],w);export{w as SystemSetup};
