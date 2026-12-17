const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{L as se,_}from"./sw-logo-art-PLtEZJxU.js";import{be as ws,c_ as y,J as He,bq as ms,bp as et,bo as tt,cd as Qs,n as P,o as l,a as D,b0 as Q,A0 as ee,A1 as at,K as w,e0 as X,A2 as te,A3 as ae,A4 as As,A5 as it,A6 as ie,i3 as G,dE as C,z as f,A7 as rt,A8 as nt,b as r,A9 as ot,Aa as lt,cU as dt,A as h,q as M,cb as ns,bf as ct,Ab as H,Ac as pt,Ad as Os,Ae as Cs,Af as Ie,Ag as ht,Ah as re,Ai as vs,Aj as ut,Ak as bt,Al as wt,Am as mt,y as o,An as gt,no as Ws,sE as O,Ao as Ts,Ap as Bs,Aq as ft,Ar as vt,As as $t,At as yt,Au as ne,Av as oe,Aw as xt,a_ as kt,E as St,Ax as Ne,Ay as ts,Az as Lt,AA as Ls,AB as le,AC as de,AD as cs,AE as $s,AF as zt,AG as Gs,AH as qs,AI as _t,AJ as Et,AK as I,AL as ce,gZ as pe,AM as At,AN as he,AO as ue,AP as Ot,AQ as Ps,AR as be,gY as ps,AS as Ct,AT as Ds,g_ as Ms,AU as we,AV as Tt,AW as Bt,AX as me,AY as ge,AZ as ys,A_ as Pt,A$ as fe,B0 as Dt,B1 as Mt,B2 as ve,dO as Rt,B3 as Ht,au as es,ap as It,B4 as $e,as as Fe,cL as Rs,B5 as Nt,B6 as Ft,aA as v,B7 as ye,bg as je,cf as jt,bs as Ut,oq as bs,M as Ue,B8 as Hs,B9 as as,Ba as Vt,Bb as Kt,Bc as Wt,Bd as Gt,Be as qt,Bf as Yt,Bg as Jt,Bh as Qt,fr as Xt,Bi as zs,Bj as Zt,Bk as sa,Bl as ea,Bm as ta,Bn as xe,Bo as hs,Bp as aa,Bq as ke,Br as Se,Bs as ia,Bt as Is,bc as ra,bb as na,bd as oa,ba as la,eD as da,Bu as ca,h as pa,Bv as ha,dm as Le,a9 as ua,Bw as ba,Bx as wa,By as ma,Bz as ga,nk as Ns,BA as fa,BB as va,BC as ze,L as Fs,BD as $a,BE as ya,BF as xa,b7 as J,ae as ka,BG as Sa,ki as La,BH as za,BI as _a,BJ as Ea,BK as Aa,BL as Oa,bD as _e,BM as Ca,BN as Ta,BO as js,BP as Us,BQ as Ee,bF as Ba,BR as Pa,BS as Ae,ff as Oe,g as Da,BT as Ma,rm as Ra,gL as Ha,gQ as Ia}from"./index-A2QZCT6j.js";import{s as Na,u as Fa}from"./static-3197ZLQ-.js";import{h as _s,i as Ve,j as Xs,e as ja,k as Ke,l as We,m as Ge,s as Es}from"./settings-PMLUJHqz.js";import{i as Ce,s as Ua}from"./long-lists-DbxFaA4I.js";import{a as Va}from"./skins-CWsTbYHi.js";import{b as Z}from"./bubble-chrome-BkXIa2XT.js";import{t as c}from"./system-b-xo1pPuLe.js";import{t as a}from"./system-a-CtqjMVBf.js";import{T as gs}from"./toast-controller-BPX0Tkjm.js";import{l as Ka}from"./live-Pg2ZOhE-.js";import{s as Wa}from"./ha-sync-status-DbGR5grL.js";import{l as Ga}from"./plan-quality-BeTJ6-DR.js";import{p as qa}from"./plan-view-BxMxYNuF.js";const br={manual:y("ידני"),upload:y("הועלה"),"auto-pre-upgrade":y("אוטומטי · לפני עדכון"),"auto-daily":y("אוטומטי · יומי"),"auto-pre-restore":y("אוטומטי · לפני שחזור"),"auto-pre-legacy-import":y("אוטומטי · לפני ייבוא מהמערכת הישנה")},wr={sites:y("אתרים"),buildings:y("מבנים"),floors:y("קומות"),plan_assets:y("קבצי תוכנית"),plan_versions:y("גרסאות תוכנית"),map_anchors:y("עוגנים"),cameras:y("מצלמות"),spatial_zones:y("אזורים"),settings:y("הגדרות"),users:y("משתמשים"),bindings:y("הרשאות"),groups:y("קבוצות")},Ya=()=>ws("backups"),mr=(s={})=>He("backups",s),gr=s=>Qs(`backups/${encodeURIComponent(s)}`),fr=(s,e)=>He(`backups/${encodeURIComponent(s)}/restore`,e),vr=s=>et(`backups/${encodeURIComponent(s)}/download`);function $r(s){const e=new FormData;return e.append("file",s,s.name),ms("backups/upload",e)}const Ss="energy.include_history_in_backup";function qe(s){return!s?.values||!(Ss in s.values)?null:{on:s.values[Ss]===!0,editable:!!s.editable?.[Ss],bytes:typeof s.storage?.energy_db_bytes=="number"?s.storage.energy_db_bytes:null}}async function Ja(){try{return qe(await ws("energy/settings"))}catch{return null}}async function yr(s){return qe(await tt("energy/settings",{[Ss]:s}))}function xr(s){return s<1024?`${s} B`:s<1024*1024?`${(s/1024).toFixed(0)} KB`:`${(s/1024/1024).toFixed(1)} MB`}var Qa=Object.defineProperty,Xa=Object.getOwnPropertyDescriptor,q=(s,e,t,i)=>{for(var n=i>1?void 0:i?Xa(e,t):e,d=s.length-1,p;d>=0;d--)(p=s[d])&&(n=(i?p(e,t,n):p(n))||n);return i&&n&&Qa(e,t,n),n};const Te=[{icon:"home",label:c("ראשי")},{icon:"shield",label:c("אבטחה")},{icon:"map",label:c("מפה")},{icon:"door",label:"WisKey"}];let T=class extends D{constructor(){super(...arguments),this.bubbleSkin=new Q(this),this.target="own",this.draft=ee(),this.canEdit=!1,this.busy=!1,this.message="",this.error="",this.applied=ee()}connectedCallback(){super.connectedCallback(),this.stop=at(s=>this.applied=s),this.draft=this.storedOf(this.target),w()&&X().then(s=>{this.canEdit=s.can_edit,te(s.settings["ui.nav_size"]),this.draft=this.storedOf(this.target)}).catch(()=>{})}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}storedOf(s){return s==="installation"?ae():As()??ae()}setTarget(s){this.target=s,this.draft=this.storedOf(s),this.message="",this.error=""}get dirty(){return!it(this.draft,this.storedOf(this.target))||this.target==="own"&&As()===null}async save(){this.busy=!0,this.error="";try{if(this.target==="own")await ie(this.draft);else{const s=await G({"ui.nav_size":this.draft});C(),te(s.settings["ui.nav_size"])}this.draft=this.storedOf(this.target),this.message=c("גודל הניווט נשמר"),setTimeout(()=>this.message="",2500)}catch(s){this.error=f(s)}finally{this.busy=!1}}async useSystemDefault(){this.busy=!0,this.error="";try{await ie(null),this.draft=this.storedOf("own"),this.message=c("הניווט חזר לברירת המחדל של המערכת"),setTimeout(()=>this.message="",2500)}catch(s){this.error=f(s)}finally{this.busy=!1}}renderRel(){const s=this.applied.mode==="rel"?this.applied.preset:null,e=this.draft.mode==="rel"?this.draft.preset:null;return r`<div class="row" data-nav-rel><span class="lbl">${c("גודל")}<span class="muted">${c("כל חלקי הניווט מוגדלים ומוקטנים יחד")}</span></span>
      <sw-segmented label=${c("גודל הניווט")} value=${e??""} @change=${t=>{this.draft={mode:"rel",preset:t.detail.value},this.message=""}}
        .options=${rt.map(t=>({value:t,label:nt[t],badge:s===t?c("נוכחי"):void 0,badgeAttrs:{"data-nav-current":""},attrs:{"data-nav-preset":t}}))}></sw-segmented></div>`}renderPreview(){const s=ot(this.draft),e=Object.entries(lt(s)).map(([t,i])=>`${t}:${i}`).join(";");return r`<div class="stage ${dt({nolabels:!s.labels})}" style=${e} data-nav-preview data-icon=${s.icon} data-label=${s.labels?s.label:0} data-item=${s.item}>
      <div><h4>${c("סרגל צד")}</h4>
        <div class="mini-rail" data-preview-rail>
          ${Te.map((t,i)=>r`<span class="it ${i===0?"on":""}" data-preview-item><sw-icon name=${t.icon} size=${s.icon}></sw-icon><span class="lbl">${t.label}</span></span>`)}
          <span class="it" data-preview-item><sw-avatar name=${c("יוני")} size=${s.avatar}></sw-avatar><span class="lbl">${c("יוני")}</span></span>
        </div></div>
      <div><h4>${c("סרגל תחתון בטלפון")}</h4>
        <div class="mini-bar" data-preview-bar>
          ${Te.map((t,i)=>r`<span class="it ${i===0?"on":""}"><span class="ic"><sw-icon name=${t.icon} size=${s.pIcon}></sw-icon></span><span class="lbl">${t.label}</span></span>`)}
          <span class="it"><span class="ic"><sw-avatar name=${c("יוני")} size=${s.pAvatar}></sw-avatar></span><span class="lbl">${c("יוני")}</span></span>
        </div></div>
    </div>`}render(){const s=this.canEdit&&w();return r`<sw-card heading=${c("גודל הניווט")} subheading=${c("סרגל הצד במחשב והסרגל התחתון בטלפון")} data-nav-size>
      ${s?r`<div class="row"><span class="lbl">${c("מה לערוך")}<span class="muted">${c("הגדרה אישית גוברת על ברירת המחדל של המערכת")}</span></span>
            <sw-segmented label=${c("מה לערוך")} value=${this.target} @change=${e=>this.setTarget(e.detail.value)}
              .options=${[{value:"own",label:c("שלי"),attrs:{"data-nav-target":"own"}},{value:"installation",label:c("ברירת מחדל של המערכת"),attrs:{"data-nav-target":"installation"}}]}></sw-segmented></div>`:h}
      ${this.renderRel()}
      ${this.renderPreview()}
      <div class="foot">
        <sw-button variant="primary" size="sm" icon="check" data-nav-save ?disabled=${!this.dirty||this.busy} @click=${()=>void this.save()}>${c("שמור")}</sw-button>
        ${this.target==="own"?r`<sw-button size="sm" data-nav-reset ?disabled=${As()===null||this.busy} @click=${()=>void this.useSystemDefault()}>${c("ברירת מחדל של המערכת")}</sw-button>`:h}
        ${this.message?r`<span class="ok" role="status" data-nav-message>${this.message}</span>`:h}
        ${this.error?r`<span class="err" role="alert">${this.error}</span>`:h}
      </div>
    </sw-card>`}};T.styles=[P`
    ${_s}
    .row:last-of-type {
      border-block-end: 0;
    }
    ${Ve}
    ${Xs}
    /* CR-SEG-MODULE-LOOK-2470 (owner, 20.11): the keys are sw-segmented in its default, the module look, like every settings page
       (the page's own 36 px key with the medium label went) */
    input:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .stage {
      display: flex;
      gap: 24px;
      align-items: flex-start;
      flex-wrap: wrap;
      padding: 14px;
      margin-block-start: 10px;
      background: var(--sw-bg);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-lg);
    }
    .stage h4 {
      margin: 0 0 6px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-medium);
    }
    /* the mini rail: the shell's own proportions (sw-app.ts), driven by the same variables */
    .mini-rail {
      display: inline-flex;
      flex-direction: column;
      align-items: stretch;
      gap: 4px;
      padding: 10px 7px;
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
    }
    .mini-rail .it {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      box-sizing: border-box;
      min-inline-size: var(--nav-item-w);
      min-block-size: var(--nav-item-h);
      padding: 6px 4px;
      border-radius: var(--sw-r-md);
      color: var(--sw-text-3);
      font-size: var(--nav-label);
      line-height: 1.3;
      white-space: nowrap;
    }
    .mini-rail .it.on {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-weight: var(--sw-fw-semibold);
    }
    .mini-bar {
      display: flex;
      inline-size: 300px;
      max-inline-size: 100%;
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      overflow: hidden;
    }
    .mini-bar .it {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      box-sizing: border-box;
      min-block-size: var(--nav-bar-h);
      padding: 3px 2px 4px;
      color: var(--sw-text-3);
      font-size: var(--nav-p-label);
      white-space: nowrap;
    }
    .mini-bar .ic {
      display: grid;
      place-items: center;
      inline-size: var(--nav-pill-w);
      block-size: var(--nav-pill-h);
      border-radius: 999px;
    }
    .mini-bar .it.on {
      color: var(--sw-accent-text);
      font-weight: var(--sw-fw-semibold);
    }
    .mini-bar .it.on .ic {
      background: var(--sw-accent-soft);
    }
    .nolabels .lbl {
      display: none;
    }
    ${ja}
    .ok {
      color: var(--sw-live);
      font-size: var(--sw-fs-sm);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
  `,Z];q([l()],T.prototype,"target",2);q([l()],T.prototype,"draft",2);q([l()],T.prototype,"canEdit",2);q([l()],T.prototype,"busy",2);q([l()],T.prototype,"message",2);q([l()],T.prototype,"error",2);q([l()],T.prototype,"applied",2);T=q([M("system-nav-size")],T);function Za(s,e){const t=new FormData;return t.append("file",e,e.name),ms(ns`settings/background/${s}`,t)}const si=s=>ct(ns`settings/background/${s}`,{method:"DELETE"});var ei=Object.defineProperty,ti=Object.getOwnPropertyDescriptor,x=(s,e,t,i)=>{for(var n=i>1?void 0:i?ti(e,t):e,d=s.length-1,p;d>=0;d--)(p=s[d])&&(n=(i?p(e,t,n):p(n))||n);return i&&n&&ei(e,t,n),n};const Be={light:a("בהיר"),dark:a("כהה"),auto:a("אוטומטי")},ai={auto:a("אוטומטי"),full:a("מלא"),reduced:a("מופחת")},ii={auto:a("כמו הסגנון"),dark:a("כהה")},Pe={builtin:()=>o("background.builtin"),none:()=>o("background.none"),custom:()=>o("background.custom")};function ri(){try{return window.matchMedia("(prefers-color-scheme: dark)").matches}catch{return!1}}const ni=s=>s==="auto"?ri()?"dark":"light":s;let $=class extends D{constructor(){super(...arguments),this.bubbleSkin=new Q(this),this.draftSkin=H().skin,this.draftScheme=H().scheme,this.draftMotion=H().motion,this.draftRail=H().rail,this.draftEnter=H().enter,this.draftChip=H().chip,this.own=pt(),this.draftBackground=Os().mode,this.ownBackground=Cs(),this.slotBusy=null,this.slotMessage="",this.slotError="",this.canEdit=!w(),this.busy=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),this.stop=Ie(()=>this.requestUpdate()),this.stopBackground=ht(()=>{this.ownBackground=Cs(),this.requestUpdate()}),w()&&X().then(s=>{this.canEdit=s.can_edit,re(s.settings["ui.skin"],s.settings["ui.scheme"],s.settings["ui.motion"],s.settings["ui.rail_tone"],s.settings["ui.entry_animations"],s.settings["ui.chip_selected"]),vs(s.settings["ui.background"],s.settings["ui.background_images"]);const e=H();this.draftSkin=e.skin,this.draftScheme=e.scheme,this.draftMotion=e.motion,this.draftRail=e.rail,this.draftEnter=e.enter,this.draftChip=e.chip,this.draftBackground=Os().mode}).catch(()=>{})}disconnectedCallback(){this.stop?.(),this.stopBackground?.(),super.disconnectedCallback()}get dirty(){const s=H();return s.skin!==this.draftSkin||s.scheme!==this.draftScheme||s.motion!==this.draftMotion||s.rail!==this.draftRail||s.enter!==this.draftEnter||s.chip!==this.draftChip||Os().mode!==this.draftBackground}async save(){this.busy=!0,this.error="";try{if(w()){const s=await G({"ui.skin":this.draftSkin,"ui.scheme":this.draftScheme,"ui.motion":this.draftMotion,"ui.rail_tone":this.draftRail,"ui.entry_animations":this.draftEnter,"ui.chip_selected":this.draftChip,"ui.background":this.draftBackground});C(),re(s.settings["ui.skin"],s.settings["ui.scheme"],s.settings["ui.motion"],s.settings["ui.rail_tone"],s.settings["ui.entry_animations"],s.settings["ui.chip_selected"]),vs(s.settings["ui.background"],s.settings["ui.background_images"])}else ut(this.draftSkin,this.draftScheme,this.draftMotion,this.draftRail,this.draftEnter,this.draftChip),bt(this.draftBackground);this.message=a("המראה נשמר"),setTimeout(()=>this.message="",2500)}catch(s){this.error=f(s)}finally{this.busy=!1}}setOwn(s){this.own=s,wt(s)}async setOwnBackground(s){this.ownBackground=s,this.slotError="";try{await mt(s)}catch(e){this.ownBackground=Cs(),this.slotError=f(e)}}async uploadSlot(s,e){const t=e.files?.[0];if(e.value="",!(!t||!w())){this.slotBusy=s,this.slotError="",this.slotMessage="";try{const i=await Za(s,t);C(),vs(void 0,i.images),this.slotMessage=o("background.uploaded"),setTimeout(()=>this.slotMessage="",2500)}catch(i){this.slotError=f(i)}finally{this.slotBusy=null}}}async removeSlot(s){if(w()){this.slotBusy=s,this.slotError="",this.slotMessage="";try{const e=await si(s);C(),vs(void 0,e.images),this.slotMessage=o("background.removed"),setTimeout(()=>this.slotMessage="",2500)}catch(e){this.slotError=f(e)}finally{this.slotBusy=null}}}slotCard(s){const e=gt(s),t=this.slotBusy!==null||!this.canEdit||!w();return r`<div class="slot" data-bg-slot=${s}>
      ${e?r`<img class="thumb" src=${e} alt="" />`:r`<span class="thumb">${o("background.empty")}</span>`}
      <div class="acts">
        <span class="nm">${s==="day"?o("background.day"):o("background.night")}</span>
        <div class="btns">
          <label class="upl"><input type="file" accept="image/png,image/jpeg,image/webp" data-bg-input=${s} ?disabled=${t} @change=${i=>void this.uploadSlot(s,i.target)} /><sw-button size="sm" icon="upload" ?disabled=${t} @click=${i=>i.currentTarget.closest("label")?.querySelector("input")?.click()}>${e?o("background.replace"):o("background.upload")}</sw-button></label>
          ${e?r`<sw-button size="sm" variant="ghost" icon="trash" data-bg-remove=${s} ?disabled=${t} @click=${()=>void this.removeSlot(s)}>${o("background.remove")}</sw-button>`:h}
        </div>
      </div>
    </div>`}swatch(s,e){const t=Ws(s),i=g=>t[g]?.[e]??"",n=i("--sw-canvas"),d=g=>`${Math.min(parseFloat(i(g))||0,14)}px`,p={background:n.includes("var(")?i("--sw-bg"):n,"--m-surface":i("--sw-surface-solid"),"--m-border":i("--sw-border-strong"),"--m-text":i("--sw-heading"),"--m-text2":i("--sw-text-2"),"--m-text3":i("--sw-text-3"),"--m-accent":i("--sw-accent"),"--m-r-sm":d("--sw-r-sm"),"--m-r-md":d("--sw-r-md"),"--m-r-lg":d("--sw-r-lg")};return r`<span class="sw" style=${O(p)} aria-hidden="true"
      ><span class="body"><span class="title"></span><span class="card"><b></b><em></em></span><span class="card"><b></b><em></em></span></span
      ><span class="rail"><i></i><i></i><i></i></span></span
    >`}seg(s,e,t,i,n,d,p){return r`<sw-segmented label=${s} value=${t} ?disabled=${p} .options=${e.map(g=>({value:g,label:n(g),attrs:{[i]:g}}))}
      @change=${g=>d(g.detail.value)}></sw-segmented>`}render(){const s=ni(this.draftScheme),e=H();return r`<sw-card heading=${a("מראה המערכת")} subheading=${a("סגנון וצבעוניות - בהיר, כהה או לפי המכשיר")} data-design-card>
      <div class="row col skinrow">
        <span class="lbl">${a("סגנון")}<span class="muted">${a("אותו מבנה בכל הסגנונות; ההבדל הוא בחומרים, בצורות ובצבעים")}</span></span>
        <div class="skins" role="group" aria-label=${a("סגנון")} style=${O({"--skins-n":String(Ts.length),"--skins-half":String(Math.ceil(Ts.length/2))})}>
          ${Ts.map(t=>r`<button type="button" class="skin" data-skin-option=${t} aria-pressed=${this.draftSkin===t?"true":"false"} ?disabled=${!this.canEdit} @click=${()=>this.draftSkin=t}>
              ${this.swatch(t,s)}
              <span class="nm">${Bs[t].nameHe}${e.skin===t?r`<span class="cur" data-skin-current>${a("נוכחי")}</span>`:h}</span>
              <span class="note">${Bs[t].noteHe}</span>
            </button>`)}
        </div>
      </div>
      <div class="row"><span class="lbl">${a("תנועה")}<span class="muted">${a("אוטומטי עוקב אחרי הגדרת המכשיר; מלא מתעלם ממנה; מופחת מבטל תנועה")}</span></span>
        ${this.seg(a("תנועה"),ft,this.draftMotion,"data-motion-option",t=>ai[t],t=>this.draftMotion=t,!this.canEdit)}</div>
      <div class="row" data-enter-row><span class="lbl">${o("entryAnim.label")}<span class="muted">${o("entryAnim.note")}</span></span>
        ${this.seg(o("entryAnim.label"),vt,this.draftEnter,"data-enter-option",t=>o(t==="on"?"entryAnim.on":"entryAnim.off"),t=>this.draftEnter=t,!this.canEdit)}</div>
      <div class="row" data-chip-on-row><span class="lbl">${o("chipOn.label")}<span class="muted">${o("chipOn.note")}</span></span>
        ${this.seg(o("chipOn.label"),$t,this.draftChip,"data-chip-on-option",t=>o(`chipOn.${t}`),t=>this.draftChip=t,!this.canEdit)}</div>
      ${Bs[this.draftSkin].darkRail?r`<div class="row" data-rail-row><span class="lbl">${a("סרגל הניווט")}<span class="muted">${a("כהה = סרגל כחול-כהה גם במראה הבהיר")}</span></span>
            ${this.seg(a("סרגל הניווט"),yt,this.draftRail,"data-rail-option",t=>ii[t],t=>this.draftRail=t,!this.canEdit)}</div>`:h}
      <div class="row"><span class="lbl">${a("צבעוניות של המערכת")}<span class="muted">${a("ברירת המחדל לכל המשתמשים; אוטומטי עוקב אחרי המכשיר")}</span></span>
        ${this.seg(a("צבעוניות של המערכת"),ne,this.draftScheme,"data-scheme-option",t=>Be[t],t=>this.draftScheme=t,!this.canEdit)}</div>
      <div class="row"><span class="lbl">${a("הצבעוניות אצלי")}<span class="muted">${a('רק בדפדפן הזה; "כמו המערכת" מבטל')}</span></span>
        ${this.seg(a("הצבעוניות אצלי"),["system",...ne],this.own??"system","data-own-scheme",t=>t==="system"?a("כמו המערכת"):Be[t],t=>this.setOwn(t==="system"?null:t),!1)}</div>
      <div class="row ${this.draftBackground==="custom"?"col":""}"><span class="lbl">${o("background.label")}<span class="muted">${o("background.note")}</span></span>
        ${this.seg(o("background.label"),oe,this.draftBackground,"data-bg-option",t=>Pe[t](),t=>this.draftBackground=t,!this.canEdit)}
        ${this.draftBackground==="custom"?r`<div class="slots" data-bg-slots>${xt.map(t=>this.slotCard(t))}</div>
              <span class="muted">${w()?`${o("background.hint")}. ${o("background.fallback")}`:o("background.demoOnly")}</span>
              ${this.slotMessage?r`<span class="ok" role="status" data-bg-slot-message>${this.slotMessage}</span>`:h}
              ${this.slotError?r`<span class="err" role="alert">${this.slotError}</span>`:h}`:h}
      </div>
      <div class="row"><span class="lbl">${o("background.ownLabel")}<span class="muted">${o("background.ownNote")}</span></span>
        ${this.seg(o("background.ownLabel"),["system",...oe],this.ownBackground??"system","data-own-bg",t=>t==="system"?o("background.likeSystem"):Pe[t](),t=>void this.setOwnBackground(t==="system"?null:t),!1)}</div>
      <div class="foot">
        <sw-button variant="primary" size="sm" icon="check" data-design-save ?disabled=${!this.canEdit||!this.dirty||this.busy} @click=${()=>void this.save()}>${a("שמור")}</sw-button>
        ${this.message?r`<span class="ok" role="status" data-design-message>${this.message}</span>`:h}
        ${this.error?r`<span class="err" role="alert">${this.error}</span>`:h}
      </div>
    </sw-card>`}};$.styles=[P`
    ${_s}
    .row.col {
      align-items: stretch;
      flex-direction: column;
      flex-wrap: nowrap;
    }
    ${Ve}
    ${Xs}
    .skins {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 12px;
      align-items: start;
    }
    /* VISDIFF-246: skins in a row that held one fewer left the last alone on a second line (a 25 % card and a hole beside it):
       where the card is wide enough all of them sit in one row. BUBBLE-FREEZE-295: four selectable skins (the bubble skin is frozen).
       SKINFOUND-297: six with the two Arx skins - one row where the card is wide, two equal rows (3 + 3) where it is medium; the counts
       come from the registry (--skins-n / --skins-half on .skins), so a lone card on its own line never appears */
    .skinrow {
      container-type: inline-size;
    }
    @container (min-width: 520px) {
      .skins {
        grid-template-columns: repeat(var(--skins-half, 2), minmax(0, 1fr));
      }
    }
    @container (min-width: 860px) {
      .skins {
        grid-template-columns: repeat(var(--skins-n, 4), minmax(0, 1fr));
      }
    }
    /* R5-SYSTEM-297: a skin card is a key one step below the card (surface-2 well, no outline at rest); the chosen one is a FILLED accent
       field with the accent ring; it gives on press and lifts only under a pointer that hovers */
    .skin {
      all: unset;
      align-self: start;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 10px;
      border: 1px solid transparent;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      cursor: pointer;
      min-block-size: 44px;
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color), box-shadow var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
    }
    @media (hover: hover) and (pointer: fine) {
      .skin:hover:not([disabled]) {
        box-shadow: var(--sw-shadow-2);
      }
    }
    .skin:active:not([disabled]) {
      transform: scale(var(--sw-press-scale));
    }
    .skin[aria-pressed='true'] {
      background: var(--sw-accent-soft);
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 2px var(--sw-accent), var(--sw-shadow-2);
    }
    @media (prefers-reduced-motion: reduce) {
      .skin {
        transition-duration: 0ms;
      }
    }
    .skin[disabled] {
      cursor: default;
      opacity: 0.7;
    }
    .skin:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    /* DESIGNTOKENS-297 (break-ui): a skin added as data may carry a long name (up to 24 characters, skins/define.ts) or an unbroken
       English word; the name wraps inside its card instead of pushing the card wider, and the "current" mark never shrinks or wraps */
    .skin .nm {
      display: flex;
      align-items: center;
      gap: 6px;
      min-inline-size: 0;
      overflow-wrap: anywhere;
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-lg);
      color: var(--sw-heading, var(--sw-text));
      letter-spacing: -0.005em;
    }
    .skin .note {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      line-height: 1.4;
      overflow-wrap: anywhere;
    }
    .skin .cur {
      flex: none;
      white-space: nowrap;
    }
    .cur {
      font-size: var(--sw-fs-2xs);
      padding: 1px 6px;
      border-radius: 999px;
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-weight: var(--sw-fw-semibold);
    }
    /* the swatch: a miniature of the shell drawn in the skin's own tokens (inline custom properties on .sw) */
    .sw {
      position: relative;
      display: grid;
      grid-template-columns: 1fr 16px;
      gap: 6px;
      padding: 6px;
      block-size: 78px;
      border-radius: var(--sw-r-sm);
      overflow: hidden;
      direction: rtl;
    }
    .sw .rail {
      border-radius: var(--m-r-lg);
      background: var(--m-surface);
      border: 1px solid var(--m-border);
      display: grid;
      align-content: start;
      justify-items: center;
      gap: 4px;
      padding-block: 5px;
    }
    .sw .rail i {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 3px;
      background: var(--m-text3);
      opacity: 0.55;
    }
    .sw .rail i:first-child {
      background: var(--m-accent);
      opacity: 1;
    }
    .sw .body {
      display: grid;
      grid-template-columns: 1fr 1fr;
      grid-template-rows: auto 1fr;
      gap: 5px;
    }
    .sw .title {
      grid-column: 1 / -1;
      inline-size: 55%;
      block-size: 7px;
      border-radius: 3px;
      background: var(--m-text);
    }
    .sw .card {
      border-radius: var(--m-r-md);
      background: var(--m-surface);
      border: 1px solid var(--m-border);
      padding: 4px;
      display: grid;
      align-content: space-between;
    }
    .sw .card b {
      display: block;
      inline-size: 60%;
      block-size: 4px;
      border-radius: 2px;
      background: var(--m-text2);
    }
    .sw .card em {
      display: block;
      inline-size: 40%;
      block-size: 6px;
      border-radius: var(--m-r-sm);
      background: var(--m-accent);
    }
    /* CR-CMP2-SELECTS-2450 (owner N11): the rows' keys are sw-segmented (the shared settings key) */
    ${Ke}
    /* CRY: the two picture slots of the custom background */
    .slots {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
    }
    .slot {
      display: grid;
      grid-template-columns: 96px minmax(0, 1fr);
      gap: 10px;
      align-items: center;
      padding: 8px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
    }
    .slot .thumb {
      inline-size: 96px;
      block-size: 54px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      object-fit: cover;
      display: grid;
      place-items: center;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      overflow: hidden;
    }
    .slot .acts {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-inline-size: 0;
    }
    .slot .acts .nm {
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-md);
    }
    .slot .btns {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .upl {
      display: inline-flex;
      position: relative;
    }
    .upl input[type='file'] {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      opacity: 0;
      pointer-events: none;
    }
  `,Z];x([l()],$.prototype,"draftSkin",2);x([l()],$.prototype,"draftScheme",2);x([l()],$.prototype,"draftMotion",2);x([l()],$.prototype,"draftRail",2);x([l()],$.prototype,"draftEnter",2);x([l()],$.prototype,"draftChip",2);x([l()],$.prototype,"own",2);x([l()],$.prototype,"draftBackground",2);x([l()],$.prototype,"ownBackground",2);x([l()],$.prototype,"slotBusy",2);x([l()],$.prototype,"slotMessage",2);x([l()],$.prototype,"slotError",2);x([l()],$.prototype,"canEdit",2);x([l()],$.prototype,"busy",2);x([l()],$.prototype,"message",2);x([l()],$.prototype,"error",2);$=x([M("system-design")],$);var oi=Object.defineProperty,li=Object.getOwnPropertyDescriptor,ss=(s,e,t,i)=>{for(var n=i>1?void 0:i?li(e,t):e,d=s.length-1,p;d>=0;d--)(p=s[d])&&(n=(i?p(e,t,n):p(n))||n);return i&&n&&oi(e,t,n),n};const xs=()=>`custom-${Date.now().toString(36)}${Math.floor(Math.random()*1296).toString(36)}`,di=[["accent",c("צבע הדגש")],["accentContrast",c("טקסט על הדגש")],["accentText",c("טקסט בצבע הדגש")],["bg",c("רקע")],["surface",c("משטח")],["surface2",c("משטח משני")],["surfaceElevated",c("משטח מוגבה")],["glass.tint",c("גוון זכוכית")],["text",c("טקסט")],["textMuted",c("טקסט משני")]],us=s=>JSON.parse(JSON.stringify(s));function ci(s,e,t){const i=e.split("."),n=i.pop();let d=s;for(const p of i)d=d[p];d[n]=t}const De=(s,e)=>e.split(".").reduce((t,i)=>t[i],s);let F=class extends D{constructor(){super(...arguments),this.bubbleSkin=new Q(this),this.canEdit=!1,this.draft=null,this.scheme="light",this.busy=!1,this.error="",this.toaster=new gs(this,{ms:2500}),this.confirmDelete=""}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.stop=Ne(()=>this.requestUpdate())}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}flash(s){this.toaster.show(s)}startNew(){const s=ts(Lt("palette"))??Ls()[0];this.draft={...us(s),id:xs(),name:{he:"",en:"Custom"}},this.error=""}startEdit(s){this.draft=le(s.id)?us(s):{...us(s),id:xs()},this.error=""}async saveAs(){if(!this.draft)return;const s=c("{name} (עותק)",{name:this.draft.name.he.trim()}).slice(0,40);this.draft={...this.draft,id:xs(),name:{he:s,en:this.draft.name.en||"Custom"}},await this.save()}rebase(s){const e=ts(s);!e||!this.draft||(this.draft={...us(e),id:this.draft.id,name:this.draft.name})}setColor(s,e){if(!this.draft)return;const t=us(this.draft),i=t.schemes[this.scheme],n=De(i,s);ci(i,s,e),s==="accent"&&i.state.on===n&&(i.state.on=e),this.draft=t,this.error=""}async save(){if(!this.draft)return;le(this.draft.id)||(this.draft={...this.draft,id:xs()});const s=de(this.draft,{custom:!0});if(!s.ok){this.error=s.message;return}const e=[...cs().filter(t=>t.id!==s.palette.id),s.palette];if(e.length>$s){this.error=c("אפשר לשמור עד {n} ערכות מותאמות.",{n:$s});return}await this.persist(e,c("הערכה נשמרה"),()=>this.draft=null)}autoFix(){if(!this.draft)return;const s=zt(this.draft);this.draft=s.palette,this.flash(s.changed.length?c("תוקנו {n} צבעים",{n:s.changed.length}):c("אין מה לתקן אוטומטית"))}async removeCustom(s){if(this.confirmDelete!==s){this.confirmDelete=s;return}this.confirmDelete="",await this.persist(cs().filter(e=>e.id!==s),c("הערכה נמחקה"))}async persist(s,e,t){this.busy=!0,this.error="";try{if(w()){const i=await G({"ui.palettes":s});C(),Gs(i.settings["ui.palettes"])}else Gs(s);t?.(),this.flash(e)}catch(i){this.error=f(i)}finally{this.busy=!1}}previewStyle(s){try{return{...qs(s,this.scheme),"--pv-alpha":String(s.schemes[this.scheme].glass.opacity.default)}}catch{return{}}}render(){if(!this.canEdit)return h;const s=this.draft,e=cs();if(!s)return r`<div class="row" data-palette-list>
        <span class="lbl">${c("ערכות מותאמות")}</span>
        <span class="btns">
          ${e.map(m=>r`<span class="btns" data-palette-custom=${m.id}>
              <sw-button variant="ghost" size="sm" data-palette-edit=${m.id} ?disabled=${this.busy} @click=${()=>this.startEdit(m)}>${m.name.he}</sw-button>
              <sw-button variant=${this.confirmDelete===m.id?"danger":"ghost"} size="sm" icon="trash" data-palette-delete=${m.id} ?disabled=${this.busy} ?iconOnly=${this.confirmDelete!==m.id} label=${c("מחיקת {name}",{name:m.name.he})} @click=${()=>void this.removeCustom(m.id)}>${this.confirmDelete===m.id?c("לאשר מחיקה"):h}</sw-button>
            </span>`)}
          <sw-button variant="primary" size="sm" icon="plus" data-palette-new ?disabled=${this.busy||e.length>=$s} @click=${()=>this.startNew()}>${c("ערכה חדשה")}</sw-button>
        </span>
        ${this.message?r`<span class="ok" role="status" data-palette-message>${this.message}</span>`:h}
        ${this.error?r`<span class="err" role="alert" data-palette-error>${this.error}</span>`:h}
      </div>`;const t=de(s,{custom:!0}),i=!t.ok,n=t.ok?t.warning:"",d=this.scheme==="dark"&&_t(s,"dark").accent.toLowerCase()!==s.schemes.dark.accent.toLowerCase(),p=cs().some(m=>m.id===s.id),g=s.schemes[this.scheme];return r`<div class="editor" data-palette-editor>
      <h4>${p?c("עריכת ערכה: {name}",{name:s.name.he}):c("ערכה חדשה")}</h4>
      <div class="fields">
        <input type="text" data-palette-name maxlength="40" placeholder=${c("שם הערכה")} aria-label=${c("שם הערכה")} .value=${s.name.he} @input=${m=>this.draft={...s,name:{...s.name,he:m.target.value}}} />
        ${p?h:r`<sw-field><select data-palette-base aria-label=${c("התחלה מערכה")} @change=${m=>this.rebase(m.target.value)}>
              <option value="">${c("התחל מ…")}</option>
              ${Ls().map(m=>r`<option value=${m.id}>${m.name.he}</option>`)}
            </select></sw-field>`}
        <sw-segmented label=${c("מצב תצוגה")} value=${this.scheme} @change=${m=>this.scheme=m.detail.value}
          .options=${[{value:"light",label:c("בהיר"),attrs:{"data-palette-scheme":"light"}},{value:"dark",label:c("כהה"),attrs:{"data-palette-scheme":"dark"}}]}></sw-segmented>
      </div>
      <div class="grid" data-palette-colors>
        ${di.map(([m,R])=>{const fs=De(g,m).toLowerCase();return r`<div class="ci" data-palette-key=${m}>
            <span class="cn">${R}</span>
            <span class="sw" role="group" aria-label=${c("צבעים מומלצים: {name}",{name:R})}>
              ${Et(m,this.scheme).map(z=>r`<button type="button" class="chip" data-palette-swatch=${`${m}:${z}`} aria-label=${`${R} ${z}`} aria-pressed=${fs===z?"true":"false"} style=${O({background:z})} @click=${()=>this.setColor(m,z)}></button>`)}
              <input type="color" data-palette-color=${m} aria-label=${`${R}: ${c("בחירה חופשית")}`} .value=${fs} @input=${z=>this.setColor(m,z.target.value)} />
            </span>
          </div>`})}
      </div>
      ${d?r`<div class="note" data-palette-lifted>${c("בכהה צבע הדגש מוּבהר אוטומטית, כך שיהיה בהיר מהצבע בתצוגה הבהירה.")}</div>`:h}
      ${i?r`<div class="err" role="alert" data-palette-invalid>${t.message}</div>`:h}
      ${n?r`<div class="warn" role="status" data-palette-warning>
            <span>${n}</span>
            <sw-button variant="ghost" size="sm" data-palette-autofix ?disabled=${this.busy} @click=${()=>this.autoFix()}>${c("תקן אוטומטית")}</sw-button>
          </div>`:h}
      ${this.message?r`<div class="ok" role="status" data-palette-message>${this.message}</div>`:h}
      <div class="pv" data-palette-preview style=${O(this.previewStyle(s))}>
        <div class="pv-col">
          <sw-pill variant="slider" icon="light" label=${c("תאורה מרכזית")} state=${`${c("דולק")} · 72%`} .value=${.72} on .hue=${2} tabindex="-1"></sw-pill>
          <sw-pill variant="toggle" icon="bolt" label=${c("דוד שמש")} state=${c("פעיל")} on accent .hue=${6} tabindex="-1"></sw-pill>
          <sw-pill variant="toggle" icon="bolt" label=${c("משאבה")} state=${c("כבוי")} .hue=${4} tabindex="-1"></sw-pill>
        </div>
        <div class="pv-sheet">
          <span class="t">${c("סלון")}</span>
          <span class="s">${c("{n} דולקים",{n:3})} · ${c("טמפרטורה {t}°",{t:23})}</span>
          <span class="pv-link">${c("קישור בצבע הדגש")}</span>
          <span class="pv-states"><b style=${O({color:"var(--sw-success-text)"})}>${c("תקין")}</b><b style=${O({color:"var(--sw-warning-text)"})}>${c("אזהרה")}</b><b style=${O({color:"var(--sw-danger-text)"})}>${c("שגיאה")}</b></span>
          <button type="button" class="pv-btn" tabindex="-1" aria-hidden="true">${c("אישור")}</button>
        </div>
      </div>
      <div class="btns">
        <sw-button variant="primary" size="sm" icon="check" data-palette-save ?disabled=${this.busy||i||!s.name.he.trim()} @click=${()=>void this.save()}>${c("שמור ערכה")}</sw-button>
        ${p?r`<sw-button variant="ghost" size="sm" data-palette-save-as ?disabled=${this.busy||i||!s.name.he.trim()||cs().length>=$s} @click=${()=>void this.saveAs()}>${c("שמור כחדשה")}</sw-button>`:h}
        <sw-button variant="ghost" size="sm" data-palette-cancel ?disabled=${this.busy} @click=${()=>{this.draft=null,this.error=""}}>${c("ביטול")}</sw-button>
        ${this.error?r`<span class="err" role="alert" data-palette-error>${this.error}</span>`:h}
      </div>
    </div>`}};F.styles=[P`
    ${_s}
    .lbl {
      font-weight: var(--sw-fw-medium);
    }
    .btns {
      display: inline-flex;
      gap: 6px;
      flex-wrap: wrap;
      align-items: center;
    }
    select:focus-visible,
    input:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .fields {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      align-items: center;
      padding: 10px 0;
    }
    select,
    input[type='text'] {
      min-block-size: 36px;
      padding: 0 10px;
      border-radius: var(--sw-r-md);
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface-2);
      color: var(--sw-text);
      font: inherit;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 8px;
    }
    .ci {
      display: grid;
      gap: 6px;
      padding: 8px 10px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      font-size: var(--sw-fs-sm);
    }
    .sw {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .chip {
      all: unset;
      box-sizing: border-box;
      inline-size: 28px;
      block-size: 28px;
      border-radius: 50%;
      cursor: pointer;
      box-shadow: 0 0 0 1px rgba(128, 128, 128, 0.5);
      transition: transform var(--sw-t-press) var(--sw-ease), box-shadow var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
    }
    .chip:active {
      transform: scale(var(--sw-press-scale));
    }
    @media (prefers-reduced-motion: reduce) {
      .chip {
        transition-duration: 0ms;
      }
    }
    /* LOOK-POLISH-2331: the open editor is a well of its own under the palette row (it was an unmarked run of controls) */
    .editor {
      display: grid;
      gap: 4px;
      margin-block: 10px;
      padding: 14px;
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface-2);
      box-shadow: inset 0 0 0 1px var(--sw-border);
    }
    .editor > h4 {
      margin: 0;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
    }
    .editor .ci {
      background: var(--sw-surface);
    }
    .cn {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .chip[aria-pressed='true'] {
      box-shadow: 0 0 0 2px var(--sw-surface-2), 0 0 0 4px var(--sw-accent);
    }
    .chip:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    .note {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      padding-block: 6px;
    }
    .warn {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-sm);
      padding-block: 8px;
    }
    .grid input[type='color'] {
      inline-size: 44px;
      block-size: 32px;
      padding: 0;
      border: 0;
      border-radius: var(--sw-r-sm);
      background: none;
      cursor: pointer;
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
      padding-block: 8px;
    }
    ${kt}
    .pv {
      margin-block: 10px;
      padding: 14px;
      border-radius: var(--sw-r-lg);
      background: var(--sw-canvas);
      color: var(--sw-text);
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: var(--sw-gap-grid);
      direction: rtl;
    }
    ${We}
    .pv-sheet {
      border-radius: var(--sw-r-xl);
      background: rgba(var(--sw-sheet-rgb), var(--pv-alpha, 0.72));
      -webkit-backdrop-filter: var(--sw-glass-blur-sheet);
      backdrop-filter: var(--sw-glass-blur-sheet);
      box-shadow: inset 0 0 0 1px var(--sw-border-strong);
      padding: 14px;
      display: grid;
      gap: var(--sw-gap);
    }
    .pv-sheet .t {
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
    }
    .pv-sheet .s {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    ${Ge}
    .pv-link {
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-sm);
    }
    .pv-states {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      font-size: var(--sw-fs-sm);
    }
    .pv-states b {
      font-weight: var(--sw-fw-semibold);
    }
  `,Z];ss([St({type:Boolean})],F.prototype,"canEdit",2);ss([l()],F.prototype,"draft",2);ss([l()],F.prototype,"scheme",2);ss([l()],F.prototype,"busy",2);ss([l()],F.prototype,"error",2);ss([l()],F.prototype,"confirmDelete",2);F=ss([M("system-palette-editor")],F);var pi=Object.defineProperty,hi=Object.getOwnPropertyDescriptor,Y=(s,e,t,i)=>{for(var n=i>1?void 0:i?hi(e,t):e,d=s.length-1,p;d>=0;d--)(p=s[d])&&(n=(i?p(e,t,n):p(n))||n);return i&&n&&pi(e,t,n),n};const Vs="__follow";let B=class extends D{constructor(){super(...arguments),this.bubbleSkin=new Q(this),this.target="own",this.draftInst=I(),this.own=ce(),this.canEdit=!w(),this.busy=!1,this.toaster=new gs(this,{ms:2500}),this.error="",this.skin=pe(),this.stops=[]}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.stops.push(At(()=>{this.own=ce(),this.dirtyInst||(this.draftInst=I()),this.requestUpdate()})),this.stops.push(Ie(()=>this.skin=pe())),this.stops.push(Ne(()=>this.requestUpdate())),w()&&X().then(s=>{this.canEdit=s.can_edit,he(s.settings["ui.look"]),Gs(s.settings["ui.palettes"]),this.draftInst=I()}).catch(()=>{})}disconnectedCallback(){for(const s of this.stops)s();super.disconnectedCallback()}get dirtyInst(){return!ue(this.draftInst,I())}get preview(){return this.target==="installation"?this.draftInst:{...I(),...this.own}}flash(s){this.toaster.show(s)}async saveInstallation(){this.busy=!0,this.error="";try{if(w()){const s=await G({"ui.look":this.draftInst});C(),he(s.settings["ui.look"])}else Ot(this.draftInst);this.draftInst=I(),this.flash(c("ברירת המחדל נשמרה"))}catch(s){this.error=f(s)}finally{this.busy=!1}}async setOwn(s,e){const t={...this.own};e===null?delete t[s]:t[s]=e,this.busy=!0,this.error="";try{await Ps(t),this.flash(c("ההעדפה נשמרה"))}catch(i){this.error=f(i)}finally{this.busy=!1}}setInst(s,e){this.draftInst={...this.draftInst,[s]:e},this.toaster.clear()}pickMaterial(s){if(this.target==="installation"){s!==null&&(this.draftInst={...this.draftInst,...be(this.draftInst,s)},this.toaster.clear());return}if(s===null){this.setOwn("material",null);return}const e={...I(),...this.own},t={...this.own,...be(e,s)};this.busy=!0,this.error="",Ps(t).then(()=>this.flash(c("ההעדפה נשמרה"))).catch(i=>this.error=f(i)).finally(()=>this.busy=!1)}pick(s,e){if(s==="material"){this.pickMaterial(e);return}this.target==="installation"?e!==null&&this.setInst(s,e):this.setOwn(s,e)}choiceRow(s){const e=ps[s],t=I()[s],i=this.target==="installation"?this.draftInst[s]:this.own[s]??null,n=this.busy||this.target==="installation"&&!this.canEdit;let d=i===null?c("לפי ההתקנה: {value}",{value:e.labelHe[String(t)]}):e.hintHe[String(i)];s==="performance"&&(i??t)==="auto"&&(d+=` · ${c("כרגע: {value}",{value:e.labelHe[Ct("auto")]})}`);const p=[...this.target==="own"?[{value:Vs,label:c("לפי ההתקנה"),attrs:{"data-look-follow":s}}]:[],...e.values.map(g=>({value:String(g),label:e.labelHe[String(g)],attrs:{"data-look-option":`${s}:${g}`}}))];return r`<div class="row" data-look-row=${s}>
      <span class="lbl">${e.nameHe}<span class="muted">${d}</span></span>
      <sw-segmented label=${e.nameHe} .options=${p} value=${i===null?Vs:String(i)} ?disabled=${n}
        @change=${g=>this.pick(s,g.detail.value===Vs?null:e.values.find(m=>String(m)===g.detail.value))}></sw-segmented>
    </div>`}rangeRow(s){const e=ps[s],t=I()[s],i=this.own[s],n=this.target==="own"&&i===void 0,d=this.target==="installation"?this.draftInst[s]:i??t,p=this.busy||this.target==="installation"&&!this.canEdit,g=s==="transparency"?Math.round(Ds()*100):0,m=s==="transparency"&&this.preview.transparency<g?` · ${c("בפועל {n}% (סף הניגודיות)",{n:g})}`:"",R=z=>{const ds=ge(s,Number(z.target.value));ds!==null&&this.target==="installation"&&this.setInst(s,ds)},fs=z=>{const ds=ge(s,Number(z.target.value));ds!==null&&this.target==="own"&&this.setOwn(s,ds)};return r`<div class="row" data-look-row=${s}>
      <span class="lbl">${e.nameHe}<span class="muted">${n?c("לפי ההתקנה: {value}",{value:`${t}%`}):`${d}%`}${m}</span></span>
      <span class="range">
        ${this.target==="own"?r`<button type="button" data-look-follow=${s} aria-pressed=${n?"true":"false"} ?disabled=${p} @click=${()=>void this.setOwn(s,null)}>${c("לפי ההתקנה")}</button>`:h}
        <input type="range" data-look-range=${s} min=${e.range[0]} max=${e.range[1]} step=${e.step} .value=${String(d)} ?disabled=${p} aria-label=${e.nameHe} aria-valuetext=${`${d}%`} @input=${R} @change=${fs} />
        <output>${d}%</output>
      </span>
    </div>`}previewStyle(s){const e=ts(s.palette),t=e?e.schemes[Ms()].glass.opacity.min:0,i=we(s,Math.max(t,Ds()<=s.transparency/100?0:Ds()));return{...Bt[s.density],...Tt[s.radius],...this.paletteStyle(s.palette),...i.style}}paletteStyle(s){const e=Ms(),t=ts(s);if(t)return qs(t,e);const i=Ws("bubble"),n={};for(const d of Object.keys(qs(Ls()[0],e))){const p=i[d]?.[e];p&&(n[d]=p)}return n}swatch(s){const e=Ms(),t=ts(s);if(t){const n=t.schemes[e];return[n.bg,n.surface,n.accent,n.text]}const i=Ws("bubble");return["--sw-bg","--sw-surface","--sw-accent","--sw-text"].map(n=>i[n][e])}paletteRow(){if(this.target!=="installation"||!this.canEdit)return h;const s=ps.palette,e=this.draftInst.palette,t=this.busy,i=d=>d==="default"?s.labelHe.default:ts(d)?.name.he??s.labelHe.default,n=["default",...Ls().map(d=>d.id)];return r`<div class="row" data-look-row="palette">
      <span class="lbl">${s.nameHe}<span class="muted">${i(e)}</span></span>
      <span class="pal" role="group" aria-label=${s.nameHe}>
        ${n.map(d=>r`<button type="button" data-look-option=${`palette:${d}`} aria-pressed=${e===d?"true":"false"} ?disabled=${t} @click=${()=>this.pick("palette",d)}>
            <span class="dots" aria-hidden="true">${this.swatch(d).map(p=>r`<i style=${O({background:p})}></i>`)}</span>${i(d)}
          </button>`)}
      </span>
    </div>
    <system-palette-editor .canEdit=${this.canEdit}></system-palette-editor>`}render(){const s=this.preview,e=we(s).attrs,t=!this.canEdit||this.busy;return r`<sw-card heading=${c("מראה")} subheading=${c("צפיפות, משטח, חלונות קופצים, פינות, אטימות, גודל, יעד לחיצה, חומר, עומק וגוון מצב - לכל ההתקנה ולעצמי")} data-look-card>
      <div class="row">
        <span class="lbl">${c("למי")}<span class="muted">${this.target==="own"?c("ההעדפה שלי: כל שינוי נשמר מיד"):c("ברירת המחדל של ההתקנה: נשמרת בכפתור")}</span></span>
        <sw-segmented label=${c("למי")} value=${this.target} @change=${i=>this.target=i.detail.value}
          .options=${[{value:"own",label:c("ההעדפה שלי"),attrs:{"data-look-target":"own"}},{value:"installation",label:c("ברירת המחדל של ההתקנה"),attrs:{"data-look-target":"installation"}}]}></sw-segmented>
      </div>
      ${this.skin!=="bubble"?r`<div class="row"><span class="note skinnote" data-look-skin-note><sw-icon name="info" size=${14}></sw-icon>${c("הסגנון הנוכחי הוא {skin}; האפשרויות כאן מצוירות על ידי סגנון Bubble.",{skin:this.skin})}</span></div>`:h}
      <h4 class="group">${c("פריסה")}</h4>
      ${this.choiceRow("density")}
      ${this.choiceRow("surface")}
      ${this.choiceRow("popup")}
      ${this.choiceRow("radius")}
      ${this.choiceRow("slider")}
      <h4 class="group">${c("שקיפות, גודל ומגע")}</h4>
      ${this.rangeRow("transparency")}
      ${this.rangeRow("scale")}
      ${this.choiceRow("touch")}
      ${this.choiceRow("performance")}
      <h4 class="group">${c("חומר ועומק")}</h4>
      ${this.choiceRow("material")}
      ${this.choiceRow("depth")}
      ${this.choiceRow("tint")}
      ${this.target==="installation"&&this.canEdit?r`<h4 class="group">${c("צבעים")}</h4>`:h}
      ${this.paletteRow()}
      <h4 class="group">${c("תצוגה מקדימה")}</h4>
      <div class="preview" data-look-preview=${`${s.density}/${s.surface}/${s.popup}/${s.radius}/${s.transparency}/${s.scale}/${s.touch}/${s.material}/${s.depth}/${s.tint}`} aria-label=${c("תצוגה מקדימה")} style=${O(this.previewStyle(s))}
        data-bubble-density=${e["data-bubble-density"]} data-bubble-surface=${e["data-bubble-surface"]} data-bubble-radius=${e["data-bubble-radius"]} data-bubble-touch=${e["data-bubble-touch"]} data-bubble-performance=${e["data-bubble-performance"]}
        data-bubble-material=${e["data-bubble-material"]} data-bubble-depth=${e["data-bubble-depth"]} data-bubble-tint=${e["data-bubble-tint"]}>
        <div class="pv-col">
          <sw-pill variant="slider" icon="light" label=${c("תאורה מרכזית")} state=${`${c("דולק")} · 72%`} .value=${.72} on .hue=${2} .density=${s.density} .surface=${s.surface} tabindex="-1" data-preview-pill></sw-pill>
          <sw-kpi label=${c("אזעקה")} value=${c("דרוכה")} tone="live" icon="shield" data-preview-kpi></sw-kpi>
          <sw-pill variant="plain" icon="coverOpen" label=${c("תריס חלון")} state=${`${c("פתוח")} · 60%`} .value=${.6} on fill-color="var(--sw-accent-soft)" .hue=${4} .density=${s.density} .surface=${s.surface} tabindex="-1">
            <button slot="subs" class="sb" tabindex="-1" aria-hidden="true"><sw-icon name="arrowUp" size=${18}></sw-icon></button>
            <button slot="subs" class="sb" tabindex="-1" aria-hidden="true"><sw-icon name="arrowDown" size=${18}></sw-icon></button>
          </sw-pill>
          <sw-pill variant="toggle" icon="bolt" label=${c("דוד שמש")} state=${c("כבוי")} .hue=${6} .density=${s.density} .surface=${s.surface} tabindex="-1"></sw-pill>
        </div>
        <div class="pv-wrap"><span class="pv-bg" aria-hidden="true"></span>
          <div class="pv-sheet" data-preview-sheet>
            <span class="t">${ps.popup.labelHe[s.popup]}</span>
            <span class="s">${ps.popup.hintHe[s.popup]}</span>
            <sw-pill variant="plain" icon="home" label=${c("סלון")} state=${c("{n} דולקים",{n:3})} .hue=${2} .density=${s.density} .surface=${s.surface} tabindex="-1"></sw-pill>
            <button type="button" class="pv-btn" tabindex="-1" aria-hidden="true">${c("אישור")}</button>
          </div>
        </div>
      </div>
      <div class="foot">
        ${this.target==="installation"?r`<sw-button variant="primary" size="sm" icon="check" data-look-save ?disabled=${t||!this.dirtyInst} @click=${()=>void this.saveInstallation()}>${c("שמור")}</sw-button>
              <sw-button variant="ghost" size="sm" data-look-reset ?disabled=${t||ue(this.draftInst,me)} @click=${()=>{this.draftInst={...me}}}>${c("ערכי המוצר")}</sw-button>
              ${!this.canEdit&&w()?r`<span class="note">${c("שינוי ברירת המחדל דורש הרשאת מנהל מערכת.")}</span>`:h}`:r`<sw-button variant="ghost" size="sm" data-look-clear-own ?disabled=${this.busy||!Object.keys(this.own).length} @click=${()=>void Ps({}).then(()=>this.flash(c("ההעדפה נמחקה"))).catch(i=>this.error=f(i))}>${c("לפי ההתקנה בכל האפשרויות")}</sw-button>`}
        ${this.message?r`<span class="ok" role="status" data-look-message>${this.message}</span>`:h}
        ${this.error?r`<span class="err" role="alert">${this.error}</span>`:h}
      </div>
    </sw-card>`}};B.styles=[P`
    ${_s}
    .lbl {
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-weight: var(--sw-fw-medium);
      min-inline-size: 120px;
    }
    ${Xs}
    /* CR-CMP2-SELECTS-2450 (owner N11): the dials' keys are sw-segmented (the shared settings key; its own press / hover / disabled) */
    /* LOOK-POLISH-2331: every key gives on pointer-down and washes on hover only under a pointer that hovers */
    .range button,
    .pal button {
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
    }
    .range button:active:not(:disabled),
    .pal button:active:not(:disabled) {
      transform: scale(var(--sw-press-scale));
    }
    @media (hover: hover) and (pointer: fine) {
      .pal button:hover:not([aria-pressed='true']):not(:disabled) {
        color: var(--sw-text);
        background: var(--sw-hover-wash);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .range button,
      .pal button {
        transition-duration: 0ms;
      }
    }
    /* the thirteen dials in four headed groups (they were one unbroken list) */
    .group {
      margin: 0;
      padding-block: 18px 2px;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
      letter-spacing: -0.005em;
    }
    .range {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-inline-size: 220px;
    }
    .range input[type='range'] {
      flex: 1;
      min-inline-size: 140px;
      accent-color: var(--sw-accent);
      block-size: 36px;
      margin: 0;
    }
    .range output {
      min-inline-size: 48px;
      text-align: center;
      font-variant-numeric: tabular-nums;
      font-weight: var(--sw-fw-semibold);
    }
    .range button {
      all: unset;
      box-sizing: border-box;
      min-block-size: 36px;
      padding: 0 10px;
      border-radius: var(--sw-r-sm);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      cursor: pointer;
      background: var(--sw-surface-3);
    }
    .range button[aria-pressed='true'] {
      color: var(--sw-accent-text);
      background: var(--sw-accent-soft);
    }
    .range button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    /* the palette row: one chip per palette with its four swatch colours */
    .pal {
      display: inline-flex;
      gap: 6px;
      flex-wrap: wrap;
      max-inline-size: 100%;
    }
    .pal button {
      all: unset;
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-block-size: 40px;
      padding: 0 12px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
      cursor: pointer;
    }
    .pal button[aria-pressed='true'] {
      background: var(--sw-surface);
      color: var(--sw-accent-text);
      font-weight: var(--sw-fw-semibold);
      box-shadow: inset 0 0 0 2px var(--sw-accent);
    }
    .pal button[disabled] {
      cursor: default;
      opacity: 0.6;
    }
    .pal button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .dots {
      display: inline-flex;
      direction: ltr;
    }
    .dots i {
      inline-size: 14px;
      block-size: 14px;
      border-radius: 50%;
      box-shadow: 0 0 0 1px rgba(128, 128, 128, 0.45);
      margin-inline-start: -4px;
    }
    .dots i:first-child {
      margin-inline-start: 0;
    }
    /* the preview: a canvas with the draft's tokens, two pills, a mini sheet over a colourful backdrop */
    .preview {
      margin-block-start: 12px;
      padding: 14px;
      border-radius: var(--sw-r-lg);
      background: radial-gradient(60% 50% at 85% 0%, rgba(120, 140, 255, 0.32), transparent 70%), radial-gradient(50% 45% at 10% 100%, rgba(255, 170, 120, 0.28), transparent 70%), var(--sw-bg);
      display: grid;
      gap: var(--sw-gap-grid);
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      direction: rtl;
    }
    ${We}
    .pv-sheet {
      position: relative;
      border-radius: var(--sw-r-xl);
      background: rgba(var(--sw-sheet-rgb), var(--sw-sheet-alpha));
      -webkit-backdrop-filter: var(--sw-glass-blur-sheet);
      backdrop-filter: var(--sw-glass-blur-sheet);
      box-shadow: inset 0 1px 0 var(--sw-highlight), inset 0 0 0 1px var(--sw-border-strong), var(--sw-shadow-2);
      padding: 14px;
      display: grid;
      gap: var(--sw-gap);
      min-block-size: 120px;
    }
    .pv-sheet .t {
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
      font-size: calc(var(--sw-fs-lg) * var(--sw-look-scale));
    }
    .pv-sheet .s {
      color: var(--sw-text-2);
      font-size: calc(var(--sw-fs-sm) * var(--sw-look-scale));
    }
    .pv-sheet sw-pill {
      --pill-base: var(--sw-layer);
    }
    .pv-bg {
      position: absolute;
      inset: -20px -30px auto auto;
      inline-size: 140px;
      block-size: 90px;
      border-radius: var(--sw-r-xl);
      background: linear-gradient(120deg, var(--sw-lit), var(--sw-hue-2));
      z-index: -1;
      opacity: 0.9;
    }
    .pv-wrap {
      position: relative;
      isolation: isolate;
    }
    ${Ge}
    .sb {
      inline-size: var(--sw-sub-size, var(--sw-sub));
      block-size: var(--sw-sub-size, var(--sw-sub));
      min-inline-size: var(--sw-touch-desktop);
      min-block-size: var(--sw-touch-desktop);
      border: 0;
      border-radius: 50%;
      background: var(--sw-surface-2);
      color: var(--sw-text);
      display: grid;
      place-items: center;
      padding: 0;
      pointer-events: none;
    }
    ${Ke}
    .note {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .skinnote {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 12px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
    }
  `,Z];Y([l()],B.prototype,"target",2);Y([l()],B.prototype,"draftInst",2);Y([l()],B.prototype,"own",2);Y([l()],B.prototype,"canEdit",2);Y([l()],B.prototype,"busy",2);Y([l()],B.prototype,"error",2);Y([l()],B.prototype,"skin",2);B=Y([M("system-look")],B);var ui=Object.defineProperty,bi=Object.getOwnPropertyDescriptor,os=(s,e,t,i)=>{for(var n=i>1?void 0:i?bi(e,t):e,d=s.length-1,p;d>=0;d--)(p=s[d])&&(n=(i?p(e,t,n):p(n))||n);return i&&n&&ui(e,t,n),n};const wi=["structure","control_images","layout_editor","wall_arrange","settings_writes","permissions"];let K=class extends D{constructor(){super(...arguments),this.bubbleSkin=new Q(this),this.draft={...ys()},this.canEdit=!1,this.busy=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),this.stop=Pt(()=>{this.dirty||(this.draft={...ys()})}),w()&&X().then(s=>{this.canEdit=s.can_edit,fe(s.settings["ui.mobile"]),this.draft={...ys()}}).catch(()=>{})}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}get dirty(){const s=ys();return Object.keys(Dt).some(e=>this.draft[e]!==s[e])}set(s,e){this.draft={...this.draft,[`hide_${s}`]:e},this.message=""}async save(){this.busy=!0,this.error="";try{const s=await G({"ui.mobile":this.draft});C(),fe(s.settings["ui.mobile"]),this.draft=Mt(s.settings["ui.mobile"]),this.message=c("האפשרויות נשמרו"),setTimeout(()=>this.message="",2500)}catch(s){this.error=f(s)}finally{this.busy=!1}}render(){const s=this.canEdit&&w();return r`<sw-card heading=${c("אפשרויות נייד")} subheading=${c("חלות רק במסך צר (עד 768 פיקסלים); ההרשאות אינן משתנות")} data-mobile-options>
      ${wi.map(e=>r`<div class="row" data-mobile-option=${e}><span class="lbl">${ve[e]}</span>
          <sw-toggle ?checked=${this.draft[`hide_${e}`]} ?disabled=${!s||this.busy} label=${ve[e]} labelHidden data-mobile-toggle=${e} @change=${t=>this.set(e,t.detail.checked)}></sw-toggle></div>`)}
      ${s?r`<div class="foot">
            <sw-button variant="primary" size="sm" icon="check" data-mobile-save ?disabled=${!this.dirty||this.busy} @click=${()=>void this.save()}>${c("שמור")}</sw-button>
            ${this.message?r`<span class="ok" role="status" data-mobile-message>${this.message}</span>`:h}
            ${this.error?r`<span class="err" role="alert">${this.error}</span>`:h}
          </div>`:h}
    </sw-card>`}};K.styles=[P`
    :host {
      display: block;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .row:last-of-type {
      border-block-end: 0;
    }
    .lbl {
      font-weight: var(--sw-fw-medium);
    }
    .foot {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
      margin-block-start: 12px;
    }
    .ok {
      color: var(--sw-live);
      font-size: var(--sw-fs-sm);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
  `,Z];os([l()],K.prototype,"draft",2);os([l()],K.prototype,"canEdit",2);os([l()],K.prototype,"busy",2);os([l()],K.prototype,"message",2);os([l()],K.prototype,"error",2);K=os([M("system-mobile-options")],K);var mi=Object.defineProperty,gi=Object.getOwnPropertyDescriptor,ls=(s,e,t,i)=>{for(var n=i>1?void 0:i?gi(e,t):e,d=s.length-1,p;d>=0;d--)(p=s[d])&&(n=(i?p(e,t,n):p(n))||n);return i&&n&&mi(e,t,n),n};const fi={light:"colLight",temp:"colTemp",presence:"colPresence",cameras:"colCameras",doors:"colDoors",alerts:"colAlerts",fire:"colFire"},Ye=[{title:"grpFloors",opts:[{key:"desktop_place",kind:"enum",label:"optDesktopPlace",options:[["left","optDesktopLeft"],["right","optDesktopRight"],["off","optDesktopOff"]]},{key:"phone_place",kind:"enum",label:"optPhonePlace",options:[["side","optPhoneSide"],["card","optPhoneCard"],["sheet","optPhoneSheet"]]},{key:"many",kind:"enum",label:"optMany",options:[["steps","optManySteps"],["scroll","optManyScroll"],["near","optManyNear"]]},{key:"links",kind:"enum",label:"optLinks",options:[["fold","optLinksFold"],["full","optLinksFull"],["hide","optLinksHide"]]},{key:"click",kind:"enum",label:"optClick",options:[["select","optClickSelect"],["open","optClickOpen"]]},{key:"shafts",kind:"bool",label:"optShafts"},{key:"animate",kind:"bool",label:"optAnimate"},{key:"temp_threshold",kind:"enum",label:"optThreshold",options:Ht.map(s=>[s,`${s}°`])}]},{title:"grpSyn",opts:[{key:"syn_tab",kind:"bool",label:"optSynTab"},{key:"syn_columns",kind:"enum",label:"optSynColumns",options:[["all","optSynAll"],["few","optSynFew"],["custom","optSynCustom"]]},{key:"syn_hide_empty",kind:"bool",label:"optSynHideEmpty",hint:"optSynHideEmptyHint"},{key:"syn_switches",kind:"enum",label:"optSynSwitches",options:[["typed","optSynSwitchesTyped"],["all","optSynSwitchesAll"]],hint:"optSynSwitchesHint"},{key:"syn_phone_view",kind:"enum",label:"optSynPhoneView",options:[["table","optSynPhoneTable"],["cards","optSynPhoneCards"],["section","optSynPhoneSection"]],hint:"optSynPhoneViewHint"},{key:"syn_phone_light",kind:"enum",label:"optSynPhoneLight",options:[["bar","optSynPhoneLightBar"],["segments","optSynPhoneLightSegments"],["number","optSynPhoneLightNumber"]],hint:"optSynPhoneLightHint"},{key:"syn_phone_summary",kind:"enum",label:"optSynPhoneSummary",options:[["button","optSynPhoneSummaryButton"],["line","optSynPhoneSummaryLine"],["off","optSynPhoneSummaryOff"]],hint:"optSynPhoneSummaryHint"},{key:"syn_events",kind:"bool",label:"optSynEvents"},{key:"wall",kind:"bool",label:"optWall"}]},{title:"grpFire",opts:[{key:"fire_ui",kind:"bool",label:"optFireUi",hint:"optFireUiHint"},{key:"fire_column",kind:"enum",label:"optFireColumn",options:[["hidden","optFireHidden"],["dashed","optFireDashed"]]},{key:"ack",kind:"enum",label:"optAck",options:[["hold","optAckHold"],["confirm","optAckConfirm"],["tap","optAckTap"]]},{key:"ack_who",kind:"enum",label:"optAckWho",options:[["separate","optAckWhoSeparate"],["viewers","optAckWhoViewers"],["admin","optAckWhoAdmin"]]},{key:"alarm_bar",kind:"enum",label:"optAlarmBar",options:[["everywhere","optBarEverywhere"],["home","optBarHome"]]}]}],vi=s=>s in Je?v(s):String(s),Je={};for(const s of Ye)for(const e of s.opts)if(e.kind==="enum")for(const[,t]of e.options)typeof t=="string"&&t.startsWith("opt")&&(Je[t]=!0);let W=class extends D{constructor(){super(...arguments),this.bubbleSkin=new Q(this),this.draft={...es()},this.canEdit=!1,this.busy=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),this.stop=It(()=>{this.dirty||(this.draft={...es()})}),w()&&X().then(s=>{this.canEdit=s.can_edit,$e(s.settings["ui.xs"]),this.draft={...es()}}).catch(()=>{})}firstUpdated(){Fe().params.get("focus")==="xs"&&requestAnimationFrame(()=>this.scrollIntoView({block:"start"}))}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}get dirty(){const s=es();return Object.keys(Rs).some(e=>JSON.stringify(this.draft[e])!==JSON.stringify(s[e]))}set(s,e){this.draft=Nt({...this.draft,[s]:e}),this.message=""}async save(){this.busy=!0,this.error="";try{const s=await G({"ui.xs":{...this.draft}});C(),$e(s.settings["ui.xs"]),Ft(es().syn_tab),this.draft={...es()},this.message=v("setSaved"),setTimeout(()=>this.message="",2500)}catch(s){this.error=f(s)}finally{this.busy=!1}}renderCustom(s){if(this.draft.syn_columns!=="custom")return h;const e=new Set(this.draft.syn_custom),t=(i,n)=>this.set("syn_custom",ye.filter(d=>d===i?n:e.has(d)));return r`<div class="row custom" data-xs-option="syn_custom"><span class="lbl">${v("optSynCustomPick")}<small>${v("optSynCustomHint")}</small>${e.size?h:r`<small class="warn" data-xs-custom-none>${v("optSynCustomNone")}</small>`}</span>
      <div class="cbs" role="group" aria-label=${v("optSynCustomPick")}>${ye.map(i=>r`<label class="cb"><input type="checkbox" data-xs-col=${i} .checked=${e.has(i)} ?disabled=${!s||this.busy} @change=${n=>t(i,n.target.checked)} /><span>${v(fi[i])}</span></label>`)}</div></div>`}renderOpt(s,e){return s.key==="syn_columns"?r`${this.renderEnumOrBool(s,e)}${this.renderCustom(e)}`:this.renderEnumOrBool(s,e)}renderEnumOrBool(s,e){const t=this.draft[s.key],i=Rs[s.key];return s.kind==="bool"?r`<div class="row" data-xs-option=${s.key}><span class="lbl">${v(s.label)}${i===!0?r` <small>${v("setDefault")}</small>`:h}${s.hint?r`<small>${v(s.hint)}</small>`:h}</span>
        <sw-toggle ?checked=${t===!0} ?disabled=${!e||this.busy} label=${v(s.label)} labelHidden data-xs-toggle=${s.key} @change=${n=>this.set(s.key,n.detail.checked)}></sw-toggle></div>`:r`<div class="row" data-xs-option=${s.key}><span class="lbl">${v(s.label)}${s.hint?r`<small>${v(s.hint)}</small>`:h}</span>
      <sw-field><select data-xs-select=${s.key} aria-label=${v(s.label)} ?disabled=${!e||this.busy} @change=${n=>{const d=n.target.value;this.set(s.key,typeof i=="number"?Number(d):d)}}>
        ${s.options.map(([n,d])=>r`<option value=${String(n)} ?selected=${t===n}>${vi(d)}${n===i?` ${v("setDefault")}`:""}</option>`)}
      </select></sw-field></div>`}render(){const s=this.canEdit&&w();return r`<sw-card heading=${v("setTitle")} subheading=${v("setSub")} data-xs-options>
      ${Ye.map(e=>r`<h4>${v(e.title)}</h4>${e.opts.map(t=>this.renderOpt(t,s))}`)}
      ${s?r`<div class="foot">
            <sw-button variant="primary" size="sm" icon="check" data-xs-save ?disabled=${!this.dirty||this.busy} @click=${()=>void this.save()}>${v("setSave")}</sw-button>
            <sw-button variant="ghost" size="sm" data-xs-reset ?disabled=${this.busy} @click=${()=>this.draft={...Rs}}>${v("setReset")}</sw-button>
            ${this.message?r`<span class="ok" role="status" data-xs-message>${this.message}</span>`:h}
            ${this.error?r`<span class="err" role="alert">${this.error}</span>`:h}
          </div>`:r`<div class="note">${v("cantEdit")}</div>`}
    </sw-card>`}};W.styles=[P`
    :host { display: block; }
    h4 { margin: 18px 0 4px; font-size: var(--sw-fs-md); color: var(--sw-heading); }
    h4:first-of-type { margin-block-start: 0; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 9px 0; border-block-end: 1px solid var(--sw-border); }
    .row .lbl { font-weight: var(--sw-fw-medium); min-inline-size: 0; }
    .row .lbl small { display: block; color: var(--sw-text-3); font-weight: var(--sw-fw-regular); font-size: var(--sw-fs-xs); }
    /* NATIVE-SELECT-A-2480: the select sits in the shared field; the field keeps the 60 % cap the select had in its row */
    sw-field { max-inline-size: 60%; }
    select { font: inherit; min-block-size: 36px; max-inline-size: 100%; padding: 0 10px; border-radius: var(--sw-r-sm); border: 1px solid var(--sw-border-strong); background: var(--sw-surface); color: var(--sw-text); }
    select:disabled { opacity: var(--sw-disabled-opacity, 0.6); }
    .foot { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-block-start: 12px; }
    .ok { color: var(--sw-live); font-size: var(--sw-fs-sm); }
    ${Rt}
    .note { color: var(--sw-text-3); font-size: var(--sw-fs-xs); margin-block-start: 8px; }
    .row.custom { align-items: flex-start; flex-wrap: wrap; }
    .row .lbl small.warn { color: var(--sw-warning-text, var(--sw-text-2)); }
    .cbs { display: flex; flex-wrap: wrap; gap: 4px 14px; max-inline-size: 60%; justify-content: flex-end; }
    .cb { display: inline-flex; align-items: center; gap: 6px; min-block-size: 36px; cursor: pointer; font-size: var(--sw-fs-sm); color: var(--sw-text); }
    .cb input { inline-size: 18px; block-size: 18px; margin: 0; accent-color: var(--sw-accent); cursor: pointer; }
    .cb input:disabled, .cb input:disabled + span { cursor: default; opacity: var(--sw-disabled-opacity, 0.6); }
    @media (max-width: 767px) { .cbs { max-inline-size: 100%; justify-content: flex-start; } }
  `,Z];ls([l()],W.prototype,"draft",2);ls([l()],W.prototype,"canEdit",2);ls([l()],W.prototype,"busy",2);ls([l()],W.prototype,"message",2);ls([l()],W.prototype,"error",2);W=ls([M("system-xs-options")],W);const $i=()=>ws("brand"),yi=s=>je("brand",s);function xi(s,e){const t=new FormData;return t.append("file",e,e.name),ms(ns`brand/company-logo/${s}`,t)}const ki=s=>Qs(ns`brand/company-logo/${s}`),Si=()=>ws("brand/white-label"),Li=s=>je("brand/white-label",s);function zi(s,e){const t=new FormData;return t.append("file",e,e.name),ms(ns`brand/white-label/logo/${s}`,t)}const _i=s=>Qs(ns`brand/white-label/logo/${s}`);function Ei(s){const e=new FormData;return e.append("file",s,s.name),ms("brand/white-label/pack",e)}async function Ai(){const s=await jt("brand/white-label/pack");if(!s.ok)throw new Error(`pack ${s.status}`);Ut(await s.blob(),"smplwise-brand-pack.zip")}var Oi=Object.defineProperty,Ci=Object.getOwnPropertyDescriptor,A=(s,e,t,i)=>{for(var n=i>1?void 0:i?Ci(e,t):e,d=s.length-1,p;d>=0;d--)(p=s[d])&&(n=(i?p(e,t,n):p(n))||n);return i&&n&&Oi(e,t,n),n};const Ti="image/png,image/svg+xml,image/webp,image/jpeg,.png,.svg,.webp,.jpg,.jpeg",Ks=s=>({size:s.size,logoSide:s.logoSide,companySize:s.companySize,darkMode:s.darkMode,companyName:s.companyName,kind:s.kind,projectName:s.projectName,titlePrefix:s.titlePrefix,titleMode:s.titleMode});let S=class extends D{constructor(){super(...arguments),this.tab="look",this.canEdit=!w(),this.saved=bs(),this.draft=Ks(bs()),this.files={light:null,dark:null},this.busy=null,this.toaster=new gs(this,{ms:2500}),this.error="",this.warnings=[],this.dragOver=null,this.uploadName={}}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),w()&&(this.canEdit=Ue("system.configure"),$i().then(s=>this.adopt(s)).catch(()=>{}))}adopt(s){this.files=s.files,s.company&&(this.saved=Hs(s,this.saved),as(s),this.draft=Ks(this.saved))}get dirty(){return JSON.stringify(this.draft)!==JSON.stringify(Ks(this.saved))}set(s,e){this.draft={...this.draft,[s]:e}}get previewState(){return{companyName:this.draft.companyName,size:this.draft.size,companySize:this.draft.companySize,darkMode:this.draft.darkMode,files:this.saved.files}}async save(){this.busy="save",this.error="";try{if(w()){const s=this.draft,e=await yi({company_name:s.companyName,company_kind:s.kind,logo_size:s.size,logo_side:s.logoSide,company_logo_size:s.companySize,dark_mode:s.darkMode,title_prefix:s.titlePrefix,title_mode:s.titleMode,project_name:s.projectName});this.adopt(e)}else this.saved={...this.saved,...this.draft},as({company:{name:this.saved.companyName,kind:this.saved.kind,logo:this.saved.files,logo_file:this.saved.files},size:this.saved.size,logo_side:this.saved.logoSide,company_logo_size:this.saved.companySize,dark_mode:this.saved.darkMode,title:{prefix:this.saved.titlePrefix,mode:this.saved.titleMode},project:{name:this.saved.projectName}});this.flash(o("brandLogos.saved"))}catch(s){this.error=f(s)}finally{this.busy=null}}flash(s){this.toaster.show(s)}async onFile(s,e){if(!(!e||!this.canEdit)){this.busy=s,this.error="",this.warnings=[],this.uploadName={...this.uploadName,[s]:e.name};try{const t=await xi(s,e);this.files=t.files,as(t.view),this.saved=Hs(t.view,this.saved),this.warnings=t.warnings.map(i=>i.message),this.flash(o("brandLogos.uploaded"))}catch(t){this.error=f(t)}finally{this.busy=null}}}async onRemove(s){if(this.canEdit){this.busy=s,this.error="";try{const e=await ki(s);this.files=e.files,as(e),this.saved=Hs(e,this.saved),this.flash(o("brandLogos.removed"))}catch(e){this.error=f(e)}finally{this.busy=null}}}onTabKey(s){const t=["files","look","title","preview"].filter(p=>this.renderRoot.querySelector(`[data-logo-tab="${p}"]`)?.offsetParent!==null),i=t.indexOf(this.tab),n=getComputedStyle(this).direction==="rtl";let d;if(s.key==="Home")d=0;else if(s.key==="End")d=t.length-1;else if(s.key==="ArrowLeft")d=n?i+1:i-1;else if(s.key==="ArrowRight")d=n?i-1:i+1;else return;s.preventDefault(),this.tab=t[(d+t.length)%t.length],this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-logo-tab="${this.tab}"]`)?.focus())}pickFile(s){this.renderRoot.querySelector(`input[data-file="${s}"]`)?.click()}renderFileBox(s){const e=this.files[s],t=s==="dark",i=o(t?"brandLogos.darkTitle":"brandLogos.lightTitle"),n=this.busy===s,d=this.saved.files[s];return r`<div class="lbox" data-logo-box=${s}>
      <div class="lt"><b>${i}</b>${t?r`<span class="chip">${o("brandLogos.optional")}</span>`:h}<span class="sp"></span>
        ${this.canEdit&&e?r`<span class="acts"><sw-button size="sm" icon="refresh" ?disabled=${n} data-logo-replace=${s} @click=${()=>this.pickFile(s)}>${o("brandLogos.replace")}</sw-button>
              <sw-button size="sm" variant="danger" icon="trash" ?disabled=${n} data-logo-remove=${s} @click=${()=>void this.onRemove(s)}>${o("brandLogos.remove")}</sw-button></span>`:h}</div>
      <span class="muted">${o(t?"brandLogos.darkRules":"brandLogos.rules")}</span>
      ${e&&d?r`<div class=${`tile ${t?"dark":"light"}`} data-logo-preview=${s}>
              <sw-brand kind="company" .h=${48} .maxw=${220} scheme=${t?"dark":"light"} .previewMode=${t?"file":"plate"} .previewState=${{files:t?{light:null,dark:d}:{light:d,dark:null},companyName:this.draft.companyName,companySize:"same"}} .previewSize=${"m"}></sw-brand>
            </div>
            <div class="meta"><span class="ltr">${e.mime==="image/svg+xml"?"SVG":"PNG"} · ${Math.max(1,Math.round(e.bytes/1024))} KB · ${e.width}×${e.height}</span>${e.uploaded_by?r`<span>· ${o("brandLogos.uploadedBy")} ${e.uploaded_by}</span>`:h}</div>`:r`<div class=${`drop ${this.dragOver===s?"over":""}`} data-logo-drop=${s} tabindex=${this.canEdit?0:-1}
            @dragover=${p=>{this.canEdit&&(p.preventDefault(),this.dragOver=s)}}
            @dragleave=${()=>this.dragOver=null}
            @drop=${p=>{p.preventDefault(),this.dragOver=null,this.onFile(s,p.dataTransfer?.files?.[0])}}
            @keydown=${p=>{this.canEdit&&(p.key==="Enter"||p.key===" ")&&(p.preventDefault(),this.pickFile(s))}}>
            ${n?r`<span>${o("brandLogos.uploading")} ${this.uploadName[s]??""}</span>`:r`<sw-icon name="upload" size=${22}></sw-icon><span>${o(t?"brandLogos.dropDark":"brandLogos.dropHere")}</span>
                  ${this.canEdit?r`<sw-button size="sm" data-logo-choose=${s} @click=${()=>this.pickFile(s)}>${o("brandLogos.choose")}</sw-button>`:h}`}
          </div>`}
      <input type="file" accept=${Ti} data-file=${s} @change=${p=>{const g=p.target;this.onFile(s,g.files?.[0]),g.value=""}} />
    </div>`}renderFiles(){return r`<div class="g2">${this.renderFileBox("light")}${this.renderFileBox("dark")}</div>
      ${this.warnings.map(s=>r`<span class="warn" role="status" data-logo-warning><sw-icon name="warning" size=${14}></sw-icon>${s}</span>`)}`}renderLook(){const s=this.draft,e=se[s.size],t=se[s.companySize==="same"?s.size:s.companySize],i=s.darkMode==="file"&&!this.saved.files.dark;return r`<div class="fld"><span class="lbl">${o("brandLogos.sizeLabel")}<span class="muted">${o("brandLogos.sizeHint")}</span></span>
        <div class="ctlrow">
          <sw-segmented label=${o("brandLogos.sizeLabel")} data-logo-size value=${s.size} ?disabled=${!this.canEdit}
            .options=${Vt.map(n=>({value:n,label:o(`brandLogos.size_${n}`),attrs:{"data-size":n}}))}
            @change=${n=>this.set("size",n.detail.value)}></sw-segmented>
          <span class="muted ltr px" data-logo-size-px>${Math.round(36*e)}px · ${Math.round(28*e)}px</span>
        </div></div>
      <div class="fld"><span class="lbl">${o("brandLogos.companySizeLabel")}<span class="muted">${o("brandLogos.companySizeHint")}</span></span>
        <div class="ctlrow">
          <sw-segmented label=${o("brandLogos.companySizeLabel")} data-logo-company-size value=${s.companySize} ?disabled=${!this.canEdit}
            .options=${Kt.map(n=>({value:n,label:o(n==="same"?"brandLogos.csize_same":`brandLogos.size_${n}`),attrs:{"data-company-size":n}}))}
            @change=${n=>this.set("companySize",n.detail.value)}></sw-segmented>
          <span class="muted ltr px" data-logo-company-size-px>${Math.round(34*t)}px</span>
        </div></div>
      <div class="fld"><span class="lbl">${o("brandLogos.sideLabel")}<span class="muted">${o("brandLogos.sideHint")}</span></span>
        <sw-segmented label=${o("brandLogos.sideLabel")} data-logo-side value=${s.logoSide} ?disabled=${!this.canEdit}
            .options=${Wt.map(n=>({value:n,label:o(`brandLogos.side_${n}`),attrs:{"data-side":n}}))}
            @change=${n=>this.set("logoSide",n.detail.value)}></sw-segmented></div>
      <div class="fld"><span class="lbl">${o("brandLogos.darkLabel")}<span class="muted">${o("brandLogos.darkHint")}</span></span>
        <div class="opts" role="group" aria-label=${o("brandLogos.darkLabel")} data-logo-darkmode>
          ${Gt.map(n=>r`<button type="button" class="opt" aria-pressed=${s.darkMode===n?"true":"false"} data-dark-mode=${n} ?disabled=${!this.canEdit} @click=${()=>this.set("darkMode",n)}>
            <span class="tile dark"><sw-brand kind="company" .h=${26} .maxw=${150} scheme="dark" .previewMode=${n} .previewSize=${"m"} .previewState=${{files:this.saved.files,companyName:s.companyName,companySize:"same"}}></sw-brand></span>
            <b>${o(`brandLogos.mode_${n}`)}${n==="invert"?r`<span class="chip ok">${o("brandLogos.recommended")}</span>`:h}</b>
            <span class="d">${o(`brandLogos.mode_${n}_d`)}</span></button>`)}
        </div>
        ${i?r`<span class="warn" role="status" data-logo-nodark><sw-icon name="warning" size=${14}></sw-icon>${o("brandLogos.noDarkFile")}<sw-button size="sm" variant="ghost" @click=${()=>this.tab="files"}>${o("brandLogos.toUpload")}</sw-button></span>`:h}
      </div>`}renderTitle(){const s=this.draft;return r`<div class="g2">
        <label class="fld"><span class="lbl">${o("brandLogos.nameLabel")}<span class="muted">${o("brandLogos.nameHint")}</span></span>
          <input class="inp" maxlength="60" data-brand-name .value=${s.companyName} ?disabled=${!this.canEdit} @input=${e=>this.set("companyName",e.target.value)} /></label>
        <div class="fld"><span class="lbl">${o("brandLogos.kindLabel")}</span>
          <sw-segmented label=${o("brandLogos.kindLabel")} value=${s.kind} ?disabled=${!this.canEdit}
            .options=${qt.map(e=>({value:e,label:o(`brandLogos.kind_${e}`),attrs:{"data-kind":e}}))}
            @change=${e=>this.set("kind",e.detail.value)}></sw-segmented></div>
      </div>
      <div class="g2">
        <label class="fld"><span class="lbl">${o("brandLogos.projectLabel")}<span class="muted">${o("brandLogos.projectHint")}</span></span>
          <input class="inp" maxlength="60" data-brand-project .value=${s.projectName} ?disabled=${!this.canEdit} @input=${e=>this.set("projectName",e.target.value)} /></label>
        <label class="fld"><span class="lbl">${o("brandLogos.prefixLabel")}<span class="muted">${o("brandLogos.prefixHint")}</span></span>
          <input class="inp ltr" maxlength="40" data-brand-prefix .value=${s.titlePrefix} ?disabled=${!this.canEdit} @input=${e=>this.set("titlePrefix",e.target.value)} /></label>
      </div>
      <div class="fld"><span class="lbl">${o("brandLogos.modeLabel")}</span>
        <sw-segmented label=${o("brandLogos.modeLabel")} data-logo-titlemode value=${s.titleMode} ?disabled=${!this.canEdit}
            .options=${Yt.map(e=>({value:e,label:o(`brandLogos.tmode_${e}`),attrs:{"data-title-mode":e}}))}
            @change=${e=>this.set("titleMode",e.detail.value)}></sw-segmented></div>
      ${this.renderTabDemo()}`}renderTabDemo(){const s=this.draft;return r`<div class="tabdemo"><div class="ctab"><sw-brand kind="product" mark decorative .h=${14}></sw-brand><span class="ttl" data-brand-title>${Jt(s.titlePrefix,s.titleMode,s.companyName,s.projectName)}</span></div><small>${o("brandLogos.tabDemo")}</small></div>`}renderMini(s){const e=s==="light"?"l":"d",t=r`<sw-brand kind="company" .h=${20} .maxw=${64} scheme=${s} decorative .previewMode=${this.draft.darkMode} .previewSize=${this.draft.size} .previewState=${this.previewState}></sw-brand>`,i=this.draft.logoSide==="start";return r`<div><div class=${`mini ${e}`} data-logo-mini=${s}><div class="bar" data-side=${this.draft.logoSide}>
        ${i?r`${t}<i class="ttl"></i><span class="sp"></span>`:r`<i class="ttl"></i><span class="sp"></span>${t}`}
        <span class="pill"></span><sw-brand kind="product" .h=${18} scheme=${s} decorative .previewSize=${this.draft.size}></sw-brand></div>
        <div class="body"><i></i><i></i><i></i></div></div>
      <span class="cap">${o(s==="light"?"brandLogos.previewLightCap":"brandLogos.previewDarkCap")}</span></div>`}render(){const s=[["files","brandLogos.tabFiles"],["look","brandLogos.tabLook"],["title","brandLogos.tabTitle"],["preview","brandLogos.tabPreview"]];return r`<sw-card data-brand-logos-card>
      <div class="bcard">
        <div class="top"><div><div class="bhead">${o("brandLogos.heading")}</div>
          <div class="muted">${o("brandLogos.subheading")}</div></div>
          <span class="grow"></span>${this.canEdit?h:r`<span class="msg" data-logo-readonly><sw-icon name="lock" size=${13}></sw-icon>${o("brandLogos.readOnly")}</span>`}</div>
        <div class="tabs" role="tablist" aria-label=${o("brandLogos.tabs")} @keydown=${e=>this.onTabKey(e)}>
          ${s.map(([e,t])=>r`<button type="button" role="tab" id=${`blt-${e}`} aria-controls=${`blp-${e}`} tabindex=${this.tab===e?0:-1} class=${e==="preview"?"ptab":""} aria-selected=${this.tab===e?"true":"false"} data-logo-tab=${e} @click=${()=>this.tab=e}>${o(t)}</button>`)}
        </div>
        <div class="grid">
          <div class="main">
            <section class=${`pnl ${this.tab==="files"?"on":""}`} role="tabpanel" id="blp-files" aria-labelledby="blt-files" data-logo-panel="files">${this.renderFiles()}</section>
            <section class=${`pnl ${this.tab==="look"?"on":""}`} role="tabpanel" id="blp-look" aria-labelledby="blt-look" data-logo-panel="look">${this.renderLook()}</section>
            <section class=${`pnl ${this.tab==="title"?"on":""}`} role="tabpanel" id="blp-title" aria-labelledby="blt-title" data-logo-panel="title">${this.renderTitle()}</section>
          </div>
          <aside class=${`side ${this.tab==="preview"?"on":""}`} id="blp-preview" data-logo-panel="preview" aria-label=${o("brandLogos.previewTitle")}>
            <b>${o("brandLogos.previewTitle")}</b>
            ${this.renderMini("light")}${this.renderMini("dark")}
            ${this.renderTabDemo()}
            <span class="muted">${o("brandLogos.previewNote")}</span>
          </aside>
        </div>
        <div class="foot">
          ${this.canEdit?r`<sw-button variant="primary" size="sm" icon="check" data-logo-save ?disabled=${!this.dirty||this.busy==="save"} @click=${()=>void this.save()}>${o("brandLogos.save")}</sw-button>`:h}
          ${this.canEdit&&this.dirty&&!this.message&&!this.error?r`<span class="msg warn" role="status" data-logo-dirty>${o("brandLogos.unsaved")}</span>`:h}
          ${this.message?r`<span class="msg ok" role="status" data-logo-message><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:h}
          ${this.error?r`<span class="msg err" role="alert" data-logo-error><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:h}
          <span class="grow"></span><span class="muted">${o("brandLogos.stays")}</span>
        </div>
      </div>
    </sw-card>`}};S.styles=[Es,P`
    :host {
      display: block;
      /* COLOR-LITERAL-A-2480: the fixed colours of the light / dark preview (they show the OTHER scheme whatever the page's), written once */
      --bl-light: #ffffff;
      --bl-light-line: #e7ebf2;
      --bl-dark-2: #151c2c;
      --bl-dark-line: #232e45;
      --bl-stub: #8896af;
    }
    .bcard {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .top {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .tabs {
      display: inline-flex;
      align-self: flex-start;
      gap: 2px;
      padding: 3px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-3);
      max-inline-size: 100%;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .tabs button {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      min-block-size: 36px;
      padding: 0 14px;
      border-radius: var(--sw-r-sm);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
      white-space: nowrap;
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
    }
    .tabs button:active {
      transform: scale(var(--sw-press-scale));
    }
    @media (hover: hover) and (pointer: fine) {
      .tabs button:hover:not([aria-selected='true']) {
        color: var(--sw-text);
        background: var(--sw-hover-wash);
      }
    }
    .tabs button[aria-selected='true'] {
      background: var(--sw-seg-key, var(--sw-surface));
      color: var(--sw-seg-key-ink, var(--sw-accent-text));
      font-weight: var(--sw-fw-semibold);
      box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1));
    }
    .tabs button:focus-visible,
    .opt:focus-visible,
    .drop:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .tabs .ptab {
      display: none;
    }
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 320px;
      gap: 16px;
      align-items: start;
    }
    .pnl {
      display: none;
      flex-direction: column;
      gap: 12px;
      min-inline-size: 0;
    }
    .pnl.on {
      display: flex;
    }
    .side {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding-inline-start: 16px;
      border-inline-start: 1px solid var(--sw-border);
      min-inline-size: 0;
    }
    .side > b {
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    @media (max-width: 899px) {
      .grid {
        grid-template-columns: minmax(0, 1fr);
      }
      .side {
        display: none;
        padding: 0;
        border: 0;
      }
      .side.on {
        display: flex;
      }
      .tabs .ptab {
        display: inline-flex;
      }
    }
    .g2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      align-items: start;
    }
    @media (max-width: 599px) {
      .g2 {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .fld {
      display: flex;
      flex-direction: column;
      gap: 5px;
      min-inline-size: 0;
    }
    .fld > .lbl {
      display: flex;
      flex-direction: column;
      gap: 1px;
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text);
    }
    .inp {
      font: inherit;
      color: var(--sw-text);
      background: var(--sw-surface-solid, var(--sw-surface));
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      min-block-size: 34px;
      padding: 0 12px;
      inline-size: 100%;
      box-sizing: border-box;
    }
    .inp:disabled {
      opacity: var(--sw-disabled-opacity, 0.5);
    }
    /* CR-CMP2-SELECTS-2450 (owner N11): the keys are sw-segmented - the same key as the skin card above it on this page
       (system-design); it wraps inside the card on a phone (the five company sizes) */
    sw-segmented {
      align-self: flex-start;
    }
    .ctlrow {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .px {
      font-variant-numeric: tabular-nums;
    }
    .bhead {
      font-size: var(--sw-fs-2xl);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
      letter-spacing: -0.005em;
    }
    .top .grow {
      flex: 1;
    }
    .grid > .main {
      min-inline-size: 0;
    }
    /* the browser-tab demo sits in the preview column on a wide screen; in the names panel only where that column is a tab */
    .pnl .tabdemo {
      display: none;
    }
    @media (max-width: 899px) {
      .pnl .tabdemo {
        display: flex;
      }
    }
    /* a phone: a wrapped key row fills its lines evenly instead of leaving a ragged track */
    @media (max-width: 599px) {
      sw-segmented {
        display: flex;
        align-self: stretch;
        --sw-seg-key-flex: 1 1 auto;
      }
    }
    .lbox {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 10px 12px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      min-inline-size: 0;
    }
    .lbox .lt {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      min-block-size: 28px;
    }
    .lbox .lt b {
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-medium);
    }
    .lbox .lt .sp {
      flex: 1;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      border-radius: var(--sw-r-pill);
      padding: 2px 9px;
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
    .acts {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .tile {
      display: grid;
      place-items: center;
      min-block-size: 84px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      padding: 12px;
    }
    /* the two preview surfaces are fixed colours on purpose: they show the OTHER scheme, whatever scheme the page is in */
    .tile.light,
    .mini.l {
      background: var(--bl-light);
    }
    .tile.dark,
    .mini.d {
      background: #0d1220;
    }
    .drop {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-block-size: 84px;
      padding: 8px;
      border: 1.5px dashed var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      text-align: center;
    }
    .drop.over {
      border-color: var(--sw-accent);
      background: var(--sw-accent-soft);
    }
    .drop.bad {
      border-color: var(--sw-danger);
    }
    .meta {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .opts {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
    }
    /* a phone: each dark-background option is a compact row (the swatch beside its text); the three tall cards made the panel three
       screens long */
    @media (max-width: 599px) {
      .opts {
        grid-template-columns: minmax(0, 1fr);
        gap: 8px;
      }
      .opt {
        display: grid;
        grid-template-columns: 112px minmax(0, 1fr);
        grid-template-rows: auto 1fr;
        column-gap: 10px;
        row-gap: 2px;
        align-items: start;
      }
      .opt .tile {
        grid-row: 1 / span 2;
        min-block-size: 52px;
        align-self: stretch;
      }
    }
    .opt {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 8px;
      border: 1.5px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      color: var(--sw-text);
      min-inline-size: 0;
    }
    .opt[aria-pressed='true'] {
      border-color: var(--sw-accent);
      background: var(--sw-accent-soft);
      box-shadow: 0 0 0 1px var(--sw-accent) inset;
    }
    .opt[disabled] {
      cursor: default;
    }
    .opt .tile {
      min-block-size: 56px;
      padding: 8px;
    }
    .opt b {
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .opt .d {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      line-height: 1.4;
    }
    .mini {
      border-radius: var(--sw-r-md);
      border: 1px solid var(--sw-border-strong);
      overflow: hidden;
    }
    .mini .bar {
      display: flex;
      align-items: center;
      gap: 10px;
      min-block-size: 40px;
      padding: 5px 12px;
    }
    .mini.l .bar {
      background: var(--bl-light);
      border-block-end: 1px solid var(--bl-light-line);
    }
    .mini.d .bar {
      background: var(--bl-dark-2);
      border-block-end: 1px solid var(--bl-dark-line);
    }
    .mini .body {
      block-size: 40px;
      padding: 8px 12px;
      display: flex;
      gap: 6px;
    }
    .mini .body i {
      display: block;
      flex: 1;
      border-radius: var(--sw-r-xs);
    }
    .mini.l .body {
      background: #f5f7fb;
    }
    .mini.l .body i {
      background: var(--bl-light);
      border: 1px solid var(--bl-light-line);
    }
    .mini.d .body i {
      background: var(--bl-dark-2);
      border: 1px solid var(--bl-dark-line);
    }
    /* LOGOSIDE-295: the stub stands for the page title: side start = the logos take the start of the row before the title, side end = the title
       takes the start and the logos sit beside the SmplWise logo */
    .mini .ttl {
      flex: none;
      inline-size: 34px;
      block-size: 8px;
      border-radius: var(--sw-r-pill);
      background: var(--bl-stub);
      opacity: 0.45;
    }
    .mini .sp {
      flex: 1;
    }
    .mini .pill {
      inline-size: 44px;
      block-size: 20px;
      border-radius: var(--sw-r-pill);
      border: 1px solid var(--bl-stub);
      opacity: 0.5;
    }
    .cap {
      display: block;
      margin-block-start: 4px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      text-align: center;
    }
    .tabdemo {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 10px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-3);
    }
    .ctab {
      display: flex;
      align-items: center;
      gap: 8px;
      min-inline-size: 0;
      block-size: 26px;
      padding: 0 12px;
      border-radius: var(--sw-r-sm) var(--sw-r-sm) 0 0;
      background: var(--sw-surface);
      color: var(--sw-text);
      font-size: var(--sw-fs-xs);
    }
    .ctab .ttl {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      unicode-bidi: plaintext;
    }
    .tabdemo small {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .warn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-sm);
    }
    .foot .grow {
      flex: 1;
    }
    input[type='file'] {
      display: none;
    }
  `];A([l()],S.prototype,"tab",2);A([l()],S.prototype,"canEdit",2);A([l()],S.prototype,"saved",2);A([l()],S.prototype,"draft",2);A([l()],S.prototype,"files",2);A([l()],S.prototype,"busy",2);A([l()],S.prototype,"error",2);A([l()],S.prototype,"warnings",2);A([l()],S.prototype,"dragOver",2);A([l()],S.prototype,"uploadName",2);S=A([M("system-brand-logos")],S);var Bi=Object.defineProperty,Pi=Object.getOwnPropertyDescriptor,L=(s,e,t,i)=>{for(var n=i>1?void 0:i?Pi(e,t):e,d=s.length-1,p;d>=0;d--)(p=s[d])&&(n=(i?p(e,t,n):p(n))||n);return i&&n&&Bi(e,t,n),n};const Di="image/png,image/svg+xml,image/webp,image/jpeg,.png,.svg,.webp,.jpg,.jpeg",Mi="application/zip,.zip",Ri=Object.keys(zs),ks=s=>({enabled:s.enabled,name:s.name,contact:s.contact,accent:s.accent,placement:s.placement,screens:s.screens});let k=class extends D{constructor(){super(...arguments),this.tab="profile",this.allowed=!w(),this.canEdit=!w(),this.loadError="",this.loading=!1,this.saved=bs().wl,this.draft=ks(bs().wl),this.files={light:null,dark:null},this.busy=null,this.toaster=new gs(this,{ms:2500}),this.error="",this.warnings=[]}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),w()&&(this.allowed=Ue("system.configure"),this.load())}async load(){this.loading=!0,this.loadError="",this.canEdit=!1;try{this.adopt(await Si()),this.canEdit=this.allowed}catch(s){this.loadError=f(s)}finally{this.loading=!1}}adopt(s){this.files=s.files,this.saved={...Qt({...s,enabled:!0}),enabled:s.enabled},this.draft=ks(this.saved),as({installer:s.enabled?{...s}:{enabled:!1}})}get dirty(){return JSON.stringify(this.draft)!==JSON.stringify(ks(this.saved))}set(s,e){this.draft={...this.draft,[s]:e}}flash(s){this.toaster.show(s)}async save(){this.busy="save",this.error="";try{if(w()){if(!this.canEdit)return;const s=ks(this.saved),e=Object.fromEntries(Object.keys(this.draft).filter(t=>this.draft[t]!==s[t]).map(t=>[t,this.draft[t]]));this.adopt(await Li(e))}else this.saved={...this.saved,...this.draft},as({installer:this.saved.enabled?{...this.saved,logo_file:this.saved.files}:{enabled:!1}});this.flash(o("whiteLabel.saved"))}catch(s){this.error=f(s)}finally{this.busy=null}}async onFile(s,e){if(!(!e||!this.canEdit||!w())){this.busy=s,this.error="",this.warnings=[];try{const t=await zi(s,e);this.warnings=t.warnings.map(i=>i.message),this.adopt(t.view)}catch(t){this.error=f(t)}finally{this.busy=null}}}async onRemove(s){if(!(!this.canEdit||!w())){this.busy=s,this.error="";try{this.adopt(await _i(s))}catch(e){this.error=f(e)}finally{this.busy=null}}}async onExport(){this.busy="pack",this.error="";try{await Ai(),this.flash(o("whiteLabel.exported"))}catch(s){this.error=f(s)}finally{this.busy=null}}async onImport(s){if(!(!s||!this.canEdit||!w())){this.busy="pack",this.error="";try{this.adopt(await Ei(s)),this.flash(o("whiteLabel.imported"))}catch(e){this.error=f(e)}finally{this.busy=null}}}pick(s){this.renderRoot.querySelector(s)?.click()}renderProfile(){const s=this.draft;return r`<div class="sw-main"><span class="t"><b>${o("whiteLabel.switchLabel")}</b><span class="muted">${o("whiteLabel.switchHint")}</span></span>
        <span class="chip ${s.enabled?"ok":""}" data-wl-state>${o(s.enabled?"whiteLabel.on":"whiteLabel.off")}</span>
        <sw-toggle .checked=${Ka(s.enabled)} label=${o("whiteLabel.switchLabel")} labelHidden data-wl-enabled ?disabled=${!this.canEdit} @change=${Xt(s.enabled,()=>this.set("enabled",!s.enabled))}></sw-toggle></div>
      <div class="g2">
        <label class="fld"><span class="lbl">${o("whiteLabel.nameLabel")}<span class="muted">${o("whiteLabel.nameHint")}</span></span>
          <input class="inp" maxlength="60" data-wl-name .value=${s.name} ?disabled=${!this.canEdit} @input=${e=>this.set("name",e.target.value)} /></label>
        <label class="fld"><span class="lbl">${o("whiteLabel.contactLabel")}<span class="muted">${o("whiteLabel.contactHint")}</span></span>
          <input class="inp" maxlength="120" data-wl-contact .value=${s.contact} ?disabled=${!this.canEdit} @input=${e=>this.set("contact",e.target.value)} /></label>
      </div>
      <div class="fld"><span class="lbl">${o("whiteLabel.accentLabel")}<span class="muted">${o("whiteLabel.accentHint")}</span></span>
        <div class="swrow" role="group" aria-label=${o("whiteLabel.accentLabel")} data-wl-accent>
          <button type="button" class="sw" aria-pressed=${s.accent==="default"?"true":"false"} data-accent="default" ?disabled=${!this.canEdit} @click=${()=>this.set("accent","default")}><span class="dot" style="background:var(--sw-surface-3)"></span>${o("whiteLabel.accentDefault")}</button>
          ${Ri.map(e=>r`<button type="button" class="sw" aria-pressed=${s.accent===e?"true":"false"} data-accent=${e} ?disabled=${!this.canEdit} @click=${()=>this.set("accent",e)}><span class="dot" style=${`background:${zs[e]}`}></span>${o(`brandColors.preset_${e}`)}</button>`)}
        </div></div>`}renderFileBox(s){const e=this.files[s],t=s==="dark",i=this.busy===s,n=this.saved.files[s],d=w();return r`<div class="lbox" data-wl-box=${s}>
      <div class="lt"><b>${o(t?"brandLogos.darkTitle":"brandLogos.lightTitle")}</b>${t?r`<span class="chip">${o("brandLogos.optional")}</span>`:h}<span class="sp"></span>
        ${this.canEdit&&d&&e?r`<span class="acts"><sw-button size="sm" icon="refresh" ?disabled=${i} data-wl-replace=${s} @click=${()=>this.pick(`input[data-wl-file="${s}"]`)}>${o("brandLogos.replace")}</sw-button>
              <sw-button size="sm" variant="danger" icon="trash" ?disabled=${i} data-wl-remove=${s} @click=${()=>void this.onRemove(s)}>${o("brandLogos.remove")}</sw-button></span>`:h}</div>
      <span class="muted">${o("brandLogos.rules")}</span>
      ${e&&n?r`<div class=${`tile ${t?"dark":"light"}`} data-wl-preview=${s}>
              <sw-brand kind="installer" .h=${48} .maxw=${220} scheme=${t?"dark":"light"} .previewMode=${"file"} .previewState=${{wl:{...this.saved,enabled:!0,files:t?{light:null,dark:n}:{light:n,dark:null}}}} .previewSize=${"m"}></sw-brand>
            </div>
            <div class="meta"><span class="ltr">${e.mime==="image/svg+xml"?"SVG":"PNG"} · ${Math.max(1,Math.round(e.bytes/1024))} KB · ${e.width}×${e.height}</span></div>`:r`<div class="drop" data-wl-drop=${s}>
            ${i?r`<span>${o("brandLogos.uploading")}</span>`:d?r`<sw-icon name="upload" size=${22}></sw-icon><span>${o(t?"brandLogos.dropDark":"brandLogos.dropHere")}</span>
                  ${this.canEdit?r`<sw-button size="sm" data-wl-choose=${s} @click=${()=>this.pick(`input[data-wl-file="${s}"]`)}>${o("brandLogos.choose")}</sw-button>`:h}`:r`<span data-wl-needserver>${o("whiteLabel.needServer")}</span>`}
          </div>`}
      <input type="file" accept=${Di} data-wl-file=${s} @change=${p=>{const g=p.target;this.onFile(s,g.files?.[0]),g.value=""}} />
    </div>`}renderLogos(){return r`<div class="g2">${this.renderFileBox("light")}${this.renderFileBox("dark")}</div>
      ${this.warnings.map(s=>r`<span class="warn" role="status" data-wl-warning><sw-icon name="warning" size=${14}></sw-icon>${s}</span>`)}`}renderPack(){const s=w();return r`<div class="lbox"><b>${o("whiteLabel.packTitle")}</b><span class="muted">${o("whiteLabel.packHint")}</span>
        <div class="acts">
          <sw-button size="sm" icon="download" data-wl-export ?disabled=${!s||!this.canEdit||this.busy==="pack"} @click=${()=>void this.onExport()}>${o("whiteLabel.export")}</sw-button>
          <sw-button size="sm" icon="upload" data-wl-import ?disabled=${!s||!this.canEdit||this.busy==="pack"} @click=${()=>this.pick("input[data-wl-pack]")}>${o("whiteLabel.import")}</sw-button>
        </div>
        <span class="muted">${o("whiteLabel.importNote")}</span>
        ${s?h:r`<span class="muted" data-wl-needserver>${o("whiteLabel.needServer")}</span>`}
        <input type="file" accept=${Mi} data-wl-pack @change=${e=>{const t=e.target;this.onImport(t.files?.[0]),t.value=""}} />
      </div>`}renderPlace(){const s=this.draft;return r`<div class="fld"><span class="lbl">${o("whiteLabel.placementLabel")}</span>
        <sw-segmented label=${o("whiteLabel.placementLabel")} data-wl-placement value=${s.placement} ?disabled=${!this.canEdit}
          .options=${Zt.map(e=>({value:e,label:o(`whiteLabel.placement_${e}`),attrs:{"data-placement":e}}))}
          @change=${e=>this.set("placement",e.detail.value)}></sw-segmented>
        <span class="now" data-wl-placement-hint>${o(`whiteLabel.placementHint_${s.placement}`)}</span></div>
      <div class="fld"><span class="lbl">${o("whiteLabel.screensLabel")}</span>
        <sw-segmented label=${o("whiteLabel.screensLabel")} data-wl-screens value=${s.screens} ?disabled=${!this.canEdit}
          .options=${sa.map(e=>({value:e,label:o(`whiteLabel.screens_${e}`),attrs:{"data-screens":e}}))}
          @change=${e=>this.set("screens",e.detail.value)}></sw-segmented>
        <span class="now" data-wl-screens-hint>${o(`whiteLabel.screensHint_${s.screens}`)}</span></div>
      ${this.renderHeaderDemo()}`}renderHeaderDemo(){const s={...this.saved,...this.draft,enabled:!0},e=bs().logoSide==="start",i=!!(s.files.light||s.files.dark)?r`<sw-brand kind="installer" .h=${18} .maxw=${64} scheme="light" decorative .previewMode=${"file"} .previewState=${{wl:s}} .previewSize=${"m"}></sw-brand>`:r`<span class="iph" data-wl-demo-installer>${s.name||o("whiteLabel.alt")}</span>`,n=d=>{const p=ea(s,d==="home"),g=r`<sw-brand kind="company" .h=${18} .maxw=${56} scheme="light" decorative .previewSize=${"m"}></sw-brand>${p==="company"?i:h}`;return r`<div class="hrow"><div class="hbar" data-wl-bar=${d} data-slot=${p??"none"}>
          ${e?r`${g}<i class="ttl"></i><span class="sp"></span>`:r`<i class="ttl"></i><span class="sp"></span>${g}`}
          <span class="pill"></span>${p==="product"?i:h}<sw-brand kind="product" .h=${16} scheme="light" decorative .previewSize=${"m"}></sw-brand></div>
        <span class="cap">${o(d==="home"?"whiteLabel.previewHome":p?"whiteLabel.previewInner":"whiteLabel.previewInnerNone")}</span></div>`};return r`<div class="hdemo" data-wl-header-demo>${n("home")}${n("inner")}<span class="muted">${o("whiteLabel.previewSigninNote")}</span></div>`}renderMini(s){const e={...this.saved,...this.draft,enabled:!0},t=e.accent==="default"?"var(--sw-accent)":zs[e.accent];return r`<div><div class=${`mini ${s==="light"?"l":"d"}`} data-wl-mini=${s}>
        <sw-brand kind="installer" .h=${28} .maxw=${160} scheme=${s} decorative .previewMode=${"file"} .previewState=${{wl:e}} .previewSize=${"m"}></sw-brand>
        ${e.name?r`<b>${e.name}</b>`:h}${e.contact?r`<span class="c">${e.contact}</span>`:h}
        <span class="bar" style=${`background:${t}`}></span></div>
      <span class="cap">${o(s==="light"?"brandLogos.previewLightCap":"brandLogos.previewDarkCap")}</span></div>`}render(){const s=[["profile","whiteLabel.tabProfile"],["logos","whiteLabel.tabLogos"],["place","whiteLabel.tabPlace"],["pack","whiteLabel.tabPack"],["preview","whiteLabel.tabPreview"]],e=this.tab==="place";return r`<sw-card data-wl-card>
      <div class="bcard">
        <div class="top"><div><div style="font-size:var(--sw-fs-lg);font-weight:var(--sw-fw-semibold);color:var(--sw-heading)">${o("whiteLabel.heading")}</div>
          <div class="muted">${o("whiteLabel.subheading")}</div></div>
          <span style="flex:1"></span>${this.allowed?h:r`<span class="msg" data-wl-readonly><sw-icon name="lock" size=${13}></sw-icon>${o("whiteLabel.readOnly")}</span>`}</div>
        ${this.loadError?r`<div class="top" data-wl-load-error><span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${o("whiteLabel.loadFailed")} · ${this.loadError}</span>
              <sw-button size="sm" icon="refresh" data-wl-retry ?disabled=${this.loading} @click=${()=>void this.load()}>${o("whiteLabel.retry")}</sw-button></div>`:h}
        <div class="tabs" role="tablist" aria-label=${o("whiteLabel.tabs")}>
          ${s.map(([t,i])=>r`<button type="button" role="tab" class=${t==="preview"?"ptab":""} aria-selected=${this.tab===t?"true":"false"} data-wl-tab=${t} @click=${()=>this.tab=t}>${o(i)}</button>`)}
        </div>
        <div class="grid">
          <div style="min-inline-size:0">
            <section class=${`pnl ${this.tab==="profile"?"on":""}`} data-wl-panel="profile">${this.renderProfile()}</section>
            <section class=${`pnl ${this.tab==="logos"?"on":""}`} data-wl-panel="logos">${this.renderLogos()}</section>
            <section class=${`pnl ${e?"on":""}`} data-wl-panel="place">${this.renderPlace()}</section>
            <section class=${`pnl ${this.tab==="pack"?"on":""}`} data-wl-panel="pack">${this.renderPack()}</section>
          </div>
          <aside class=${`side ${this.tab==="preview"?"on":""}`} data-wl-panel="preview" aria-label=${o("whiteLabel.previewTitle")}>
            ${e?r`<b>${o("whiteLabel.previewTitle")} · ${o("whiteLabel.previewPlace")}</b>${this.renderHeaderDemo()}`:r`<b>${o("whiteLabel.previewTitle")} · ${o("whiteLabel.previewLogin")}</b>${this.renderMini("light")}${this.renderMini("dark")}`}
            ${this.draft.enabled?h:r`<span class="muted" data-wl-previewoff>${o("whiteLabel.previewOff")}</span>`}
          </aside>
        </div>
        <div class="foot">
          ${this.allowed?r`<sw-button variant="primary" size="sm" icon="check" data-wl-save ?disabled=${!this.canEdit||!this.dirty||this.busy==="save"} @click=${()=>void this.save()}>${o("whiteLabel.save")}</sw-button>`:h}
          ${this.message?r`<span class="msg ok" role="status" data-wl-message><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:h}
          ${this.error?r`<span class="msg err" role="alert" data-wl-error><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:h}
          <span class="grow"></span><span class="muted">${o("whiteLabel.stays")}</span>
        </div>
      </div>
    </sw-card>`}};k.styles=[Es,P`
    :host { display: block; --bi-dark-ink: #e8edf7; /* COLOR-LITERAL-A-2480: the dark preview's ink, written once */ --bi-light-ink: #1d2433; /* the light preview's ink, written once (RELEASE-2590-ALL) */ --bi-stub: color-mix(in srgb, var(--bi-light-ink) 55%, transparent); }
    .bcard { display: flex; flex-direction: column; gap: 10px; }
    .top { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .tabs { display: inline-flex; align-self: flex-start; gap: 2px; padding: 3px; border-radius: var(--sw-r-md); background: var(--sw-surface-3); max-inline-size: 100%; overflow-x: auto; scrollbar-width: none; }
    .tabs button { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; min-block-size: 28px; padding: 0 12px; border-radius: var(--sw-r-sm); color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-medium); white-space: nowrap; }
    .tabs button[aria-selected='true'] { background: var(--sw-seg-key, var(--sw-surface)); color: var(--sw-seg-key-ink, var(--sw-accent-text)); font-weight: var(--sw-fw-semibold); box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1)); }
    .tabs button:focus-visible, .sw:focus-visible, .dot:focus-visible, .drop:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .tabs .ptab { display: none; }
    .grid { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 16px; align-items: start; }
    .pnl { display: none; flex-direction: column; gap: 12px; min-inline-size: 0; }
    .pnl.on { display: flex; }
    .side { display: flex; flex-direction: column; gap: 10px; padding-inline-start: 16px; border-inline-start: 1px solid var(--sw-border); min-inline-size: 0; }
    .side > b { font-size: var(--sw-fs-base); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    @media (max-width: 899px) {
      .grid { grid-template-columns: minmax(0, 1fr); }
      .side { display: none; padding: 0; border: 0; }
      .side.on { display: flex; }
      .tabs .ptab { display: inline-flex; }
    }
    .g2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; }
    @media (max-width: 599px) { .g2 { grid-template-columns: minmax(0, 1fr); } }
    .fld { display: flex; flex-direction: column; gap: 5px; min-inline-size: 0; }
    .fld > .lbl { display: flex; flex-direction: column; gap: 1px; font-size: var(--sw-fs-base); font-weight: var(--sw-fw-medium); color: var(--sw-text); }
    .inp { font: inherit; color: var(--sw-text); background: var(--sw-surface-solid, var(--sw-surface)); border: 1px solid var(--sw-border-strong); border-radius: var(--sw-r-sm); min-block-size: 34px; padding: 0 12px; inline-size: 100%; box-sizing: border-box; }
    .inp:disabled { opacity: var(--sw-disabled-opacity, 0.5); }
    .swrow { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .sw { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px 4px 6px; border: 1.5px solid var(--sw-border-strong); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-sm); color: var(--sw-text); }
    .sw[aria-pressed='true'] { border-color: var(--sw-accent); background: var(--sw-accent-soft); }
    .sw[disabled] { cursor: default; opacity: var(--sw-disabled-opacity, 0.5); }
    .dot { inline-size: 16px; block-size: 16px; border-radius: 50%; border: 1px solid var(--sw-border-strong); flex: none; }
    .sw-main { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .sw-main .t { flex: 1; display: flex; flex-direction: column; gap: 1px; min-inline-size: 0; }
    .sw-main .t b { font-weight: var(--sw-fw-semibold); }
    .lbox { display: flex; flex-direction: column; gap: 6px; padding: 10px 12px; border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .lbox .lt { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-block-size: 28px; }
    .lbox .lt b { font-size: var(--sw-fs-base); font-weight: var(--sw-fw-medium); }
    .lbox .lt .sp { flex: 1; }
    .acts { display: flex; gap: 6px; flex-wrap: wrap; }
    .tile { display: grid; place-items: center; min-block-size: 84px; border: 1px solid var(--sw-border-strong); border-radius: var(--sw-r-md); padding: 12px; }
    .tile.light, .mini.l, .hbar { background: #ffffff; }
    .tile.dark, .mini.d { background: #0d1220; color: var(--bi-dark-ink); }
    .drop { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; min-block-size: 84px; padding: 8px; border: 1.5px dashed var(--sw-border-strong); border-radius: var(--sw-r-md); color: var(--sw-text-2); font-size: var(--sw-fs-sm); text-align: center; }
    .meta { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .mini { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 14px 10px; border-radius: var(--sw-r-md); border: 1px solid var(--sw-border-strong); text-align: center; color: var(--bi-light-ink); }
    .mini.d { color: var(--bi-dark-ink); }
    .mini b { font-size: var(--sw-fs-sm); overflow-wrap: anywhere; unicode-bidi: plaintext; }
    .mini span.c { font-size: var(--sw-fs-xs); opacity: 0.8; overflow-wrap: anywhere; unicode-bidi: plaintext; }
    .mini .bar { inline-size: 40px; block-size: 4px; border-radius: var(--sw-r-2xs); margin-block-start: 4px; }
    .cap { display: block; margin-block-start: 4px; font-size: var(--sw-fs-xs); color: var(--sw-text-3); text-align: center; }
    .warn { display: inline-flex; align-items: center; gap: 6px; color: var(--sw-warning-text); font-size: var(--sw-fs-sm); }
    .foot .grow { flex: 1; }
    .chip { display: inline-flex; border-radius: var(--sw-r-pill); padding: 2px 9px; font-size: var(--sw-fs-xs); background: var(--sw-surface-3); color: var(--sw-text-2); }
    .chip.ok { background: var(--sw-success-soft); color: var(--sw-success-text); }
    input[type='file'] { display: none; }
    /* LOGO-INSTALLER-2590: the two choices are sw-segmented keys, as on the developer-logo card; a phone fills the row evenly */
    sw-segmented { align-self: flex-start; }
    @media (max-width: 37.4375em) { sw-segmented { display: flex; align-self: stretch; --sw-seg-key-flex: 1 1 auto; } }
    .fld .now { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    /* the top-row preview: a fixed light surface (as the sign-in minis), the page title and the search pill as stubs */
    .hdemo { display: flex; flex-direction: column; gap: var(--sw-s-2); min-inline-size: 0; }
    .pnl .hdemo { display: none; }
    @media (max-width: 56.1875em) { .pnl .hdemo { display: flex; } }
    .hrow { display: flex; flex-direction: column; gap: calc(var(--sw-s-1h) / 2); min-inline-size: 0; }
    /* RELEASE-2590-ALL: the preview's sizes on the design tokens (design ratchet); its light surface shares the .tile.light rule above */
    .hbar { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: calc(var(--sw-s-4h) + var(--sw-s-5)); padding: calc(var(--sw-s-5) / 4) calc(var(--sw-s-5) / 2); border: thin solid var(--sw-border-strong); border-radius: var(--sw-r-md); color: var(--bi-light-ink); overflow: hidden; }
    .hbar .ttl { flex: none; inline-size: calc(var(--sw-s-5) * 1.5); block-size: calc(var(--sw-s-3h) / 2); border-radius: var(--sw-r-pill); background: var(--bi-stub); opacity: 0.45; }
    .hbar .sp { flex: 1; }
    .hbar .pill { flex: none; inline-size: calc(var(--sw-s-4h) + var(--sw-s-5)); block-size: var(--sw-s-4h); border-radius: var(--sw-r-pill); border: thin solid var(--bi-stub); opacity: 0.5; }
    .hbar .iph { flex: none; display: inline-flex; align-items: center; max-inline-size: calc(var(--sw-s-6) * 3); block-size: var(--sw-s-4h); padding: 0 var(--sw-s-1h); border: thin dashed var(--bi-stub); border-radius: var(--sw-r-xs); font-size: var(--sw-fs-2xs); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; unicode-bidi: plaintext; }
    .hrow .cap { margin: 0; text-align: start; }
  `];L([l()],k.prototype,"tab",2);L([l()],k.prototype,"allowed",2);L([l()],k.prototype,"canEdit",2);L([l()],k.prototype,"loadError",2);L([l()],k.prototype,"loading",2);L([l()],k.prototype,"saved",2);L([l()],k.prototype,"draft",2);L([l()],k.prototype,"files",2);L([l()],k.prototype,"busy",2);L([l()],k.prototype,"error",2);L([l()],k.prototype,"warnings",2);k=L([M("system-brand-installer")],k);var Hi=Object.defineProperty,Ii=Object.getOwnPropertyDescriptor,j=(s,e,t,i)=>{for(var n=i>1?void 0:i?Ii(e,t):e,d=s.length-1,p;d>=0;d--)(p=s[d])&&(n=(i?p(e,t,n):p(n))||n);return i&&n&&Hi(e,t,n),n};const Ni=[ta,...Object.keys(zs)];let E=class extends D{constructor(){super(...arguments),this.draft=xe(),this.saved=xe(),this.canEdit=!w(),this.loadError="",this.loading=!1,this.busy=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),w()&&this.load()}async load(){this.loading=!0,this.loadError="",this.canEdit=!1;try{const s=await X(),e={accent:hs(s.settings["ui.accent"]),toggle:hs(s.settings["ui.toggle_on"],"toggle")};this.saved=e,this.draft={...e},this.canEdit=s.can_edit}catch(s){this.loadError=f(s)}finally{this.loading=!1}}get dirty(){return this.draft.accent!==this.saved.accent||this.draft.toggle!==this.saved.toggle}pick(s,e){this.draft={...this.draft,[s]:hs(e,s)}}async save(){this.busy=!0,this.error="";try{if(w()){if(!this.canEdit)return;const s={};this.draft.accent!==this.saved.accent&&(s["ui.accent"]=this.draft.accent),this.draft.toggle!==this.saved.toggle&&(s["ui.toggle_on"]=this.draft.toggle);const e=await G(s);C(),this.saved={accent:hs(e.settings["ui.accent"]),toggle:hs(e.settings["ui.toggle_on"],"toggle")}}else this.saved={...this.draft};aa(this.saved.accent,this.saved.toggle),this.draft={...this.saved},this.message=o("brandColors.saved"),setTimeout(()=>this.message="",2500)}catch(s){this.error=f(s)}finally{this.busy=!1}}renderRow(s){const e=this.draft[s],t=ke(e)??Se,i=e.startsWith("#"),n=s==="toggle"&&e===Is,d=s==="accent"?"brandColors.accentLabel":"brandColors.toggleLabel",p=s==="accent"?"brandColors.accentHint":"brandColors.toggleHint",g=s==="accent"&&ia(t)<3;return r`<div class="row" data-brand-row=${s}>
      <span class="lbl">${o(d)}<span class="muted">${o(p)}</span></span>
      <div class="swatches" role="group" aria-label=${o(d)}>
        ${s==="toggle"?r`<button type="button" class="sw follow" data-brand-option=${Is} title=${o("brandColors.preset_accent")} aria-label=${o("brandColors.preset_accent")} aria-pressed=${n?"true":"false"}
            ?disabled=${!this.canEdit} @click=${()=>this.pick(s,Is)}><sw-icon name="link" size=${18}></sw-icon></button>`:h}
        ${Ni.map(m=>{const R=o(`brandColors.preset_${m}`);return r`<button type="button" class="sw" data-brand-option=${m} title=${R} aria-label=${R} aria-pressed=${e===m?"true":"false"}
            ?disabled=${!this.canEdit} style=${O({background:ke(m)??Se})} @click=${()=>this.pick(s,m)}></button>`})}
        <label class="custom">
          <input type="color" data-brand-custom=${s} aria-label=${`${o(d)} - ${o("brandColors.custom")}`} aria-pressed=${i?"true":"false"}
            .value=${t} ?disabled=${!this.canEdit} @input=${m=>this.pick(s,m.target.value)} />
          ${o("brandColors.custom")}
        </label>
      </div>
      ${n?r`<span class="hint" data-brand-follow>${o("brandColors.accentFollowHint")}</span>`:h}
      ${g?r`<span class="warn" role="status" data-brand-low-contrast>${o("brandColors.lowContrast")}</span>`:h}
    </div>`}render(){return r`<sw-card heading=${o("brandColors.heading")} subheading=${o("brandColors.subheading")} data-brand-card>
      ${this.loadError?r`<div class="foot" data-brand-load-error><span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${o("brandColors.loadFailed")} · ${this.loadError}</span>
            <sw-button size="sm" icon="refresh" data-brand-retry ?disabled=${this.loading} @click=${()=>void this.load()}>${o("brandColors.retry")}</sw-button></div>`:h}
      ${this.renderRow("accent")}
      ${this.renderRow("toggle")}
      <div class="foot">
        <sw-button variant="primary" size="sm" icon="check" data-brand-save ?disabled=${!this.canEdit||!this.dirty||this.busy} @click=${()=>void this.save()}>${o("brandColors.save")}</sw-button>
        ${this.message?r`<span class="msg ok" role="status" data-brand-message><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:h}
        ${this.error?r`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:h}
      </div>
    </sw-card>`}};E.styles=[Es,P`
    .row {
      display: grid;
      gap: 8px;
    }
    .swatches {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    .sw {
      all: unset;
      box-sizing: border-box;
      inline-size: 44px;
      block-size: 44px;
      border-radius: var(--sw-r-pill);
      border: 2px solid var(--sw-border-strong);
      cursor: pointer;
      display: grid;
      place-items: center;
    }
    .sw[aria-pressed='true'] {
      border-color: var(--sw-text);
      box-shadow: 0 0 0 2px var(--sw-surface), 0 0 0 4px var(--sw-text);
    }
    .sw:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 3px;
    }
    .sw[disabled] {
      cursor: default;
      opacity: 0.7;
    }
    /* "same as the accent": a swatch painted with the live accent, marked by a link glyph */
    .sw.follow {
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    .custom {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-block-size: 44px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .custom input {
      inline-size: 44px;
      block-size: 44px;
      padding: 0;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      cursor: pointer;
    }
    .custom input[aria-pressed='true'] {
      outline: 2px solid var(--sw-text);
      outline-offset: 2px;
    }
    .warn {
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-xs);
    }
  `];j([l()],E.prototype,"draft",2);j([l()],E.prototype,"saved",2);j([l()],E.prototype,"canEdit",2);j([l()],E.prototype,"loadError",2);j([l()],E.prototype,"loading",2);j([l()],E.prototype,"busy",2);j([l()],E.prototype,"message",2);j([l()],E.prototype,"error",2);E=j([M("system-brand-colors")],E);const Qe={layout:{label:"סידור הלשונית",text:"כרטיס אחד פתוח בכל פעם, לצד הכותרות או מתחת לכותרת · שתי לשוניות: התצוגה לחוד, ההכרזות והקול לחוד · רשימה אחת: הכול ברצף",cards:"כרטיסים: כותרות בצד",accordion:"כרטיסים: נפתחים במקום",defaultMark:"(ברירת מחדל)",tabs:"שתי לשוניות",list:"רשימה אחת"},voiceTab:"הכרזות וקול",voiceTabSub:"הכרזות לעמדות, מנוע ההקראה ושיחות נכנסות",announceSub:"יעדי ההכרזה, מנוע ההקראה הקבוע והמשפטים המוכנים. כל שינוי נשמר עם כפתור השמירה של הכרטיס הזה.",cardsLabel:"חלקי הלשונית",title:{screens:"מתגי מסכי כניסה",area:"אזור WisKey והטמעה",display:"תצוגת מסך התחנות",announce:"הכרזות",calls:"שיחות נכנסות מעמדות",parity:"השוואה למסכי האינטרקום",checklist:"בדיקה ידנית צד לצד",pairing:"חיבור Arx ל-WisKey",diagnostics:"WisKey רואה את Arx כ־",validation:"בדיקת קבלה לעמדות"},sum:{loading:"טוען…",failed:"לא נטען",allWiskey:"כל המסכים: WisKey מוטמע",allArx:"כל המסכים: Arx",someArx:"Arx: {list} · השאר WisKey מוטמע",areaShown:"האזור מוצג",areaHidden:"האזור מוסתר לכולם",phoneOn:"הטמעה בטלפון: מופעלת",phoneOff:"הטמעה בטלפון: כבויה",hint:"רמז שיחה: {v}",talk:"דיבור: {v}",talkShown:"מוצג",media:"וידאו: {v}",engineDefault:"מנוע: ברירת המחדל",engine:"מנוע: {v}",phrasesBuiltIn:"משפטים מובנים",phrases:"{n} משפטים",callsOff:"כבוי",callsEveryone:"לכל מי שרשאי לענות",callsRoles:"לתפקידים נבחרים ({n})",callsStationsAll:"כל העמדות",callsStations:"{n} עמדות",callsRing:"עם צלצול",callsQuiet:"בלי צלצול",parityIdle:"עוד לא הורצה",parityBusy:"בודק…",parityFailed:"הבדיקה נכשלה",checklist:"{done} מתוך {all} נבדקו",pairingTalkReady:"דיבור מוכן",pairingTalkNot:"דיבור לא מוכן",diagIdle:"עדיין לא נבדק",diagFailed:"הבדיקה נכשלה",diag:"זהות השירות: {service} · ערוץ הרקע: {background}",validation:"לכל עמדה, רצה רק בלחיצה",unsaved:"יש שינויים שלא נשמרו"}},Xe=na("en","i18n/settings-cards","en");function U(){return ra(["en"])==="en"?Xe:Qe}function N(s,e){return la(s,e)}oa("i18n/settings-cards",{he:Qe,en:Xe});const Fi="access.settings_layout",ji=["cards","accordion","tabs","list"],Ui="cards";function Vi(s){return s==="cards"||s==="accordion"}function Ki(s){return ji.includes(s)?s:Ui}const Wi=["screens","area","display","announce","calls","parity","checklist","pairing","diagnostics","validation"],V="access-voice",rs="access-control",Gi=["announce","calls"];function qi(s){return Gi.includes(s)?V:rs}function Zs(s){return typeof s=="string"&&Wi.includes(s)?s:null}function kr(s,e,t){const i=Zs(s);return i&&e.includes(i)?i:s===""&&!t?"":e[0]??""}function Sr(s,e,t){return s!==e||t?e:""}const Yi="sw.settings.access-cards.open";function Ze(s){return`${Yi}.${s||"local"}`}function Lr(s,e){try{const t=s?.getItem(Ze(e));return t===""?"":Zs(t)}catch{return null}}function zr(s,e,t){try{s?.setItem(Ze(e),t)}catch{}}function _r(s){const e=U().sum,t=s.filter(i=>i.choice==="smplwise").map(i=>i.label);return t.length?t.length===s.length?e.allArx:N(e.someArx,{list:t.join(", ")}):e.allWiskey}function Er(s,e,t){const i=U();return[s?i.sum.areaHidden:i.sum.areaShown,e?i.sum.phoneOn:i.sum.phoneOff,i.layout[t]].join(" · ")}function Ar(s,e,t){const i=U().sum;return[N(i.hint,{v:s}),N(i.talk,{v:e}),N(i.media,{v:t})].join(" · ")}function Or(s,e,t){const i=U().sum;return[s,e?N(i.engine,{v:e}):i.engineDefault,t?N(i.phrases,{n:t}):i.phrasesBuiltIn].join(" · ")}function Cr(s,e,t,i){const n=U().sum;return s==="off"?n.callsOff:[s==="roles"?N(n.callsRoles,{n:e}):n.callsEveryone,t?N(n.callsStations,{n:t}):n.callsStationsAll,i?n.callsRing:n.callsQuiet].join(" · ")}function Tr(s,e){return N(U().sum.checklist,{done:s,all:e})}function Br(s,e){return e?`${U().sum.unsaved} · ${s}`:s}const Ys="access-fold-summary",Me=new WeakMap;function Pr(s,e){const t=`${e.card}
${e.present}
${e.summary}`;Me.get(s)!==t&&(Me.set(s,t),s.dispatchEvent(new CustomEvent(Ys,{detail:e,bubbles:!0,composed:!0})))}var Ji=Object.defineProperty,Qi=Object.getOwnPropertyDescriptor,b=(s,e,t,i)=>{for(var n=i>1?void 0:i?Qi(e,t):e,d=s.length-1,p;d>=0;d--)(p=s[d])&&(n=(i?p(e,t,n):p(n))||n);return i&&n&&Ji(e,t,n),n};const st=a('כשהתקנת WisKey האוטומטית פעילה, "התקן / עדכן" עלול להפעיל מחדש את Home Assistant'),Xi={general:a("המראה של המערכת, הניווט, הזמן והאינטגרציות"),tabs:a("אילו לשוניות מוצגות בכל אזור, באיזה סדר ובאיזה סגנון"),media:a("תעבורת וידאו, קיר המצלמות, מסך הפתיחה, מכסות ושמירת נתונים"),map:a("איך מפות הקומה נפתחות ומה מוצג בסרגל המפלסים"),buildings:a("איזה שם במערכת הבית שייך לאיזה בניין אצלנו, ותצוגת ריבוי הבניינים"),ha:a("החיבור לתשתית, הגשר והצימוד שלו"),"access-control":a("אילו מסכי WisKey מוטמעים ואילו נבנו כאן"),devices:a("המראה של מסכי החשמל וההתקנים לכל המשתמשים"),remote:a("כניסה מרחוק, אימות, הכניסות הפעילות והווידאו מבחוץ"),mobile:a("שיתוף הנתונים של אפליקציית הטלפון ומדיניות החיישנים"),health:a("מצב נפרד לכל רכיב, הבדיקות ותור העבודות"),backup:a("גיבויים של הפרויקט, העלאה, שחזור וגיבוי אוטומטי"),support:a("תחילת עבודה, גרסאות, יומן מצונזר ודיווח על תקלה")},is=[{id:"general",label:a("מראה ותצוגה")},{id:"tabs",label:a("לשוניות")},{id:"media",label:a("וידאו ומדיה")},{id:"map",label:a("מפה")},{id:"buildings",label:a("בניינים ומיפוי")},{id:"ha",label:a("גשר Arx")},{id:"access-control",label:a("מתגי מסכי כניסה")},{id:"devices",label:a("חשמל והתקנים")},{id:"remote",label:a("גישה מרחוק")},{id:"mobile",label:a("אפליקציה לנייד")},{id:"health",label:a("בריאות ועבודות")},{id:"backup",label:a("גיבוי ושחזור")},{id:"support",label:a("תמיכה")}];function Zi(s){if(s!=="tabs")return is;const e=is.findIndex(t=>t.id===rs);return[...is.slice(0,e+1),{id:V,label:U().voiceTab},...is.slice(e+1)]}const Re=()=>_(()=>import("./system-diagnostics-access-CSn6Npd3.js"),__vite__mapDeps([0]),import.meta.url),Js={tabs:()=>_(()=>import("./system-diagnostics-tabs-DotPTTZh.js"),__vite__mapDeps([0]),import.meta.url),media:()=>_(()=>import("./system-diagnostics-media-Bx1k_use.js"),__vite__mapDeps([0]),import.meta.url),map:()=>_(()=>import("./system-diagnostics-map-CrHm0PCi.js"),__vite__mapDeps([0]),import.meta.url),buildings:()=>_(()=>import("./system-diagnostics-buildings-C1D3tsfU.js"),__vite__mapDeps([0]),import.meta.url),[rs]:Re,[V]:Re,devices:()=>_(()=>import("./system-diagnostics-devices-DIjdet1Q.js"),__vite__mapDeps([0]),import.meta.url),remote:()=>_(()=>import("./system-diagnostics-remote-Ba7wLrVH.js"),__vite__mapDeps([0]),import.meta.url),mobile:()=>_(()=>import("./system-diagnostics-mobile-Cm377WEV.js"),__vite__mapDeps([0]),import.meta.url),health:()=>_(()=>import("./system-diagnostics-health-BCaGCkj5.js"),__vite__mapDeps([0]),import.meta.url),backup:()=>_(()=>import("./system-diagnostics-backup-BHBhFM1J.js"),__vite__mapDeps([0]),import.meta.url),support:()=>_(()=>import("./system-diagnostics-support-BVKqgLwy.js"),__vite__mapDeps([0]),import.meta.url)};let u=class extends D{constructor(){super(...arguments),this.bubbleSkin=new Q(this),this.tabsMode=new da(this,"settings"),this.tab="general",this.phone=typeof matchMedia=="function"&&matchMedia("(max-width: 767px)").matches,this.phoneMq=null,this.onPhoneMq=s=>{this.phone=s.matches},this.settings=null,this.canEdit=!1,this.pushHelpOpen=!1,this.pushHelpFailed=!1,this.pushHelpTarget=null,this.ownQuality=void 0,this.siteLoc=null,this.nvrChannels=null,this.androidDownload=null,this.floorTree=[],this.draft={},this.streams=null,this.go2rtc=null,this.h265Device=null,this.foreign=0,this.sessions=[],this.busy=!1,this.toaster=new gs(this,{ms:2500}),this.loadFailed={ha:"",health:"",backup:""},this.errors={},this.settingsFailed=!1,this.summary=null,this.summaryFailed="",this.version="",this.ha=null,this.pairing=null,this.showCode=!1,this.regenArmed=!1,this.copied=!1,this.report=null,this.reportBusy=!1,this.backups=null,this.backupPolicy={},this.backupBusy=!1,this.backupNote="",this.backupPassword="",this.restorePassword="",this.restoreSkip=!1,this.restoreCanSkip=!1,this.backupMinBusy=!1,this.localSafetyBusy=!1,this.restoreSafety="",this.backupMsg="",this.meterBackup=null,this.meterBackupBusy=!1,this.meterBackupError="",this.skins=null,this.skinsTest=null,this.skinsBusy=!1,this.skinsError="",this.restoreTarget=null,this.removeTarget=null,this.restoreMode="replace",this.restoreAccess=!1,this.restoreConfirm="",this.accessOpen=null,this.accessWide=!0,this.foldSummary={},this.foldPresent={},this.accessLink=null,this.health=null,this.tabChunks=new Map,this.onFoldSummary=s=>{const e=s.detail;e&&(s.stopPropagation(),this.foldSummary[e.card]!==e.summary&&(this.foldSummary={...this.foldSummary,[e.card]:e.summary}),this.foldPresent[e.card]!==e.present&&(this.foldPresent={...this.foldPresent,[e.card]:e.present}))},this.onHash=()=>{const s=window.location.hash;(s.startsWith("#/system/diagnostics")||s==="#/system")&&this.readTab()}}get phoneSelect(){return this.phone&&ca()==="dropdown"}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.readTab(),this.tab==="general"&&this.loadSummary(),window.addEventListener("hashchange",this.onHash),this.addEventListener(Ys,this.onFoldSummary),typeof matchMedia=="function"&&(this.phoneMq=matchMedia("(max-width: 767px)"),this.phone=this.phoneMq.matches,this.phoneMq.addEventListener("change",this.onPhoneMq)),this.loadSettings()}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("hashchange",this.onHash),this.removeEventListener(Ys,this.onFoldSummary),this.phoneMq?.removeEventListener("change",this.onPhoneMq),this.phoneMq=null,clearTimeout(this.copiedTimer)}flash(s,e){this.toaster.show(s,{ms:e})}setError(s,e){(this.errors[s]??"")!==e&&(this.errors={...this.errors,[s]:e})}errorOf(s){return this.errors[s]??""}setLoadFailed(s,e){this.loadFailed[s]!==e&&(this.loadFailed={...this.loadFailed,[s]:e})}async loadSummary(){if(w()){this.summaryFailed="";try{this.summary=await pa()}catch(s){this.summaryFailed=f(s)}}}readTab(){const s=Fe().params,e=s.get("tab")??"general",t=Zs(s.get("card"));t&&(e===rs||e===V)&&(this.accessLink=t,this.requestUpdate()),e!==this.tab&&(is.some(n=>n.id===e)||e===V)&&this.openTab(e,!1);const i=e==="health"?ha(s):null;i&&this.tab==="health"&&(Le("/system/diagnostics",new URLSearchParams({tab:"health"})),this.openPushHelp({id:i,name:""}))}layoutKnown(){return!w()||this.settings!==null||this.settingsFailed}accessLayout(){return Ki(this.settings?.[Fi])}ensureTabChunk(s){const e=Js[s];!e||this.tabChunks.has(s)||(this.tabChunks.set(s,"loading"),e().then(()=>"ready",t=>(console.warn(`settings tab chunk "${s}" failed to load`,t),"failed")).then(t=>{this.tabChunks.set(s,t),this.requestUpdate()}))}retryTabChunk(s){this.tabChunks.delete(s),this.ensureTabChunk(s),this.requestUpdate()}willUpdate(){this.syncAccessTab(),this.ensureTabChunk(this.tab)}syncAccessTab(){if(!this.layoutKnown())return;const s=this.accessLayout();this.tab===V&&s!=="tabs"&&(this.tab=rs,this.accessLink||(this.accessLink="announce"));const e=this.accessLink;e&&(this.accessLink=null,Vi(s)?this.accessOpen=e:s==="tabs"&&(this.tab===rs||this.tab===V)&&(this.tab=qi(e)))}openTab(s,e=!0){this.tab=s,s==="general"&&this.loadSummary(),s==="health"&&this.loadReport(),s==="backup"&&this.loadBackups(),s==="media"&&this.loadMedia(),s==="ha"&&this.loadHa(),s==="support"&&this.loadSupport(),e&&Le("/system/diagnostics",s==="general"?void 0:new URLSearchParams({tab:s}))}async loadSettings(){if(w()){try{const[s,e]=await Promise.all([X(),ws("health").catch(()=>null)]);this.settings=s.settings,this.canEdit=s.can_edit,this.nvrChannels=s.nvr_channels??null,this.androidDownload=s.android_download??null,this.draft={},this.version=e?.version??"",this.health=e??null}catch(s){this.settingsFailed=!0,this.setError(this.tab,f(s))}this.canEdit&&(this.tab==="media"?this.loadMedia():this.tab==="ha"&&this.loadHa()),ua().then(s=>this.floorTree=s.sites).catch(()=>{}),Ga().then(s=>this.ownQuality=s),this.loadSiteLocation()}}async loadSiteLocation(){this.siteLoc=(await qa(!0).catch(()=>null))?.location??null}async loadH265Device(){try{const s=await ba();this.h265Device={report:s,memory:wa(ma())}}catch{this.h265Device=null}}resetH265Device(){ga(),this.loadH265Device()}async loadMedia(){if(this.loadSkins(),this.loadH265Device(),!(!w()||!this.canEdit||Ns()))try{const[s,e]=await Promise.all([fa(),va()]);this.streams=s.streams,this.go2rtc=s.go2rtc,this.foreign=s.foreign_streams,this.sessions=e.sessions,this.setError("media","")}catch(s){this.streams=[],this.setError("media",f(s))}}async loadHa(s=!1){if(w()){this.setError("ha",""),this.setLoadFailed("ha","");try{this.ha=await ze(),this.canEdit&&!Fs()&&(this.pairing=await $a(s)),s&&(this.regenArmed=!1,this.showCode=!0,this.flash(ya(this.pairing?.announced),this.pairing?.announced?6e3:12e3))}catch(e){const t=f(e);this.setError("ha",t),this.setLoadFailed("ha",t)}}}async copyCode(){if(this.pairing)try{await navigator.clipboard.writeText(this.pairing.pairing_code??""),this.copied=!0,clearTimeout(this.copiedTimer),this.copiedTimer=setTimeout(()=>this.copied=!1,2e3)}catch{this.showCode=!0}}async installBridgeNow(){this.busy=!0,this.setError("ha","");try{const s=await xa(),e=s.state==="installed_pending"?a("האינטגרציה הועתקה ל־Home Assistant; הפעל מחדש את Home Assistant ואשר את הגשר שהתגלה."):s.state==="active"?a("האינטגרציה פעילה."):s.state==="not_available"?a("תיקיית ההגדרות של Home Assistant אינה נגישה ל־Add-on."):a("מצב: {state}",{state:s.state});this.toaster.show(e,{ms:0}),await this.loadHa(),this.flash(e,6e3)}catch(s){this.setError("ha",f(s))}finally{this.busy=!1}}integrationText(s){switch(s.state){case"active":return a("פעילה ב־Home Assistant (גרסה {v})",{v:s.active_version??"?"});case"installed_pending":return a('הועתקה לתיקיית ההגדרות של HA (גרסה {v}) ב־{fmtTime} · הפעל מחדש את Home Assistant ואז אשר את "SMPLWISE Bridge" שהתגלה בהגדרות → מכשירים ושירותים',{v:s.installed_version??"?",fmtTime:J(s.installed_at)});case"update_pending":return a("עודכנה לגרסה {v} אך Home Assistant עדיין מריץ {v2} · נדרש Restart ל־Home Assistant",{v:s.installed_version??"?",v2:s.active_version??"?"});case"not_installed":return a("טרם הועתקה");case"error":return a("ההעתקה נכשלה ({v})",{v:s.last_error??""});default:return s.last_error==="ha_config_not_mapped"?a("ה־Add-on לא רואה את תיקיית ההגדרות של Home Assistant (המיפוי homeassistant_config לא ניתן) · התקנה ידנית לפי השלבים למטה"):s.last_error==="source_missing"?a("קבצי האינטגרציה חסרים בתמונת ה־Add-on · התקנה ידנית לפי השלבים למטה"):a("ההתקנה האוטומטית נכשלה ({v}) · התקנה ידנית לפי השלבים למטה",{v:s.last_error??a("סיבה לא ידועה")})}}renderIntegration(s){const e=s.integration;if(!e)return h;const t=e.state==="active"?"live":e.state==="installed_pending"||e.state==="update_pending"?"stale":e.state==="error"?"error":"unknown",i=e.state==="active"?a("פעילה"):e.state==="installed_pending"?a("ממתינה ל־Restart"):e.state==="update_pending"?a("עדכון ממתין"):e.state==="error"?a("שגיאה"):e.state==="not_installed"?a("לא הותקנה"):a("לא זמין");return r`<div class="row"><span class="lbl">${a("התקנת האינטגרציה ב־Home Assistant")}<span class="muted">${this.integrationText(e)}${e.discovery_posted_at?a(" · הוכרזה ל־Supervisor {fmtTime}",{fmtTime:J(e.discovery_posted_at)}):""} · ${st}</span></span><span class="end"><sw-badge kind=${t} label=${i}></sw-badge>${this.canEdit&&!Fs()&&e.state!=="not_available"?r`<sw-button size="sm" ?disabled=${this.busy} @click=${()=>this.installBridgeNow()}>${a("התקן / עדכן")}</sw-button>`:h}</span></div>`}renderHa(){if(!w())return r`<div class="sections"><sw-card heading=${a("גשר Arx")}><div class="muted">${a("נתוני הדגמה — הסטטוס והצימוד זמינים מול השרת.")}</div></sw-card></div>`;const s=this.ha,e=s?.sync,t=this.pairing;return r`<div class="sections">
      <sw-card heading=${a("חיבור ל־Home Assistant")} subheading=${a("קריאה בלבד: מצבים, רישום ישויות, אזורים וקומות")}>
        ${s?r`
            <div class="row"><span class="lbl">${a("גישה ל־API של Home Assistant")}<span class="muted">${s.configured?a("דרך ה־Supervisor (homeassistant_api) או HA_URL בפיתוח"):a("לא מוגדר — ה־Add-on לא קיבל SUPERVISOR_TOKEN")}</span></span><sw-badge kind=${s.configured?"live":"offline"}></sw-badge></div>
            <div class="row"><span class="lbl">${a("סנכרון מצבים (WebSocket)")}<span class="muted">${e?.connected?a("מחובר · HA {v} · {entities} ישויות · אירוע אחרון {fmtTime}",{v:e.ha_version??"?",entities:e.entities,fmtTime:J(e.last_event_at)}):a("{syncDisconnectedText} · {v} חיבורים מחדש",{syncDisconnectedText:Wa(e?.last_error),v:e?.reconnects??0})}</span></span><sw-badge kind=${e?.connected?"live":"offline"}></sw-badge></div>
            <div class="row"><span class="lbl">${a("רישום ישויות (registry)")}<span class="muted">${a("עודכן {fmtTime} · תמונת מצב {fmtTime2}",{fmtTime:J(e?.last_registry_at),fmtTime2:J(e?.last_snapshot_at)})}</span></span><sw-button size="sm" @click=${()=>ka("/system/entities")}>${a("לקטלוג")}</sw-button></div>`:this.loadFailed.ha?r`<sw-state-panel compact state="error" heading=${a("מצב החיבור לא נטען")} hint=${this.loadFailed.ha} actionLabel=${a("נסו שוב")} @action=${()=>void this.loadHa()}></sw-state-panel>`:r`<sw-state-panel compact state="loading"></sw-state-panel>`}
      </sw-card>
      <sw-card heading=${a("גשר Arx (אינטגרציה ב־Home Assistant)")} subheading=${a("פעולות על ישויות רצות רק דרך הגשר, בזהות המשתמש, לפי ההרשאות של Home Assistant")}>
        ${s?r`${this.renderIntegration(s)}<div class="row"><span class="lbl">${a("צימוד")}<span class="muted">${s.bridge.paired?a("מצומד מאז {fmtTime}",{fmtTime:J(s.bridge.paired_at)}):a("לא מצומד — פעולות HA ייחסמו עד להתקנת הגשר")}</span></span><sw-badge kind=${s.bridge.paired?"live":"stale"} label=${s.bridge.paired?a("מצומד"):a("לא מצומד")}></sw-badge></div>
            <div class="row"><span class="lbl">${a("ספריית משתמשי HA")}<span class="muted">${a("{directory_users} משתמשים · עודכן {fmtTime}",{directory_users:s.bridge.directory_users,fmtTime:J(s.bridge.last_directory_at)})}</span></span><sw-badge kind=${s.bridge.directory_users?"recorded":"unknown"}></sw-badge></div>`:h}
        ${t?r`<div class="row"><span class="lbl">${a("כתובת ה־Add-on ברשת של HA")}<span class="muted">${a('להדביק בשדה "כתובת" של האינטגרציה')}</span></span><code class="ltr">${t.addon_url}</code></div>
            <div class="row"><span class="lbl">${a("קוד צימוד")}<span class="muted">${a("סוד משותף; מוצג רק למנהלי מערכת ונרשם באודיט")}</span></span><span class="end">${t.pairing_code===null?r`<span class="muted" data-pairing-replaced>${a("הוחלף במפתח מתחלף (Key rotation)")}</span>`:r`<code class="ltr">${this.showCode?t.pairing_code:"••••••••••••"}</code><sw-button size="sm" @click=${()=>this.showCode=!this.showCode}>${this.showCode?a("הסתר"):a("הצג")}</sw-button><sw-button size="sm" @click=${()=>this.copyCode()}>${this.copied?a("הועתק"):a("העתק")}</sw-button>`}</span></div>
            <div class="row"><span class="lbl">${a("יצירת קוד חדש")}<span class="muted" data-regen-hint>${Sa(t.announce_path)}</span></span>${this.regenArmed?r`<span class="end"><sw-button size="sm" variant="danger" @click=${()=>this.loadHa(!0)}>${a("אשר יצירה")}</sw-button><sw-button size="sm" variant="ghost" @click=${()=>this.regenArmed=!1}>${a("ביטול")}</sw-button></span>`:r`<sw-button size="sm" @click=${()=>this.regenArmed=!0}>${a("צור קוד חדש")}</sw-button>`}</div>`:Fs()?r`<div class="muted" data-ha-local-only>${La}</div>`:this.canEdit?h:r`<div class="muted">${a("קוד הצימוד מוצג למנהלי מערכת בלבד.")}</div>`}
      </sw-card>
      <sw-card heading=${a("התקנת הגשר (פעם אחת)")}>
        <ol class="steps">
          <li>${a("ה־Add-on מעתיק בעצמו את")} <code class="ltr">custom_components/smplwise_bridge</code> ${a('אל תיקיית ההגדרות של Home Assistant (השורה "התקנת האינטגרציה" למעלה). אם זה לא זמין: העתק את התיקייה מהמאגר אל')} <code class="ltr">/config/custom_components/</code>${a(", או הוסף את המאגר ב־HACS כ־Custom repository מסוג Integration.")}</li>
          <li>${a("הפעל מחדש את Home Assistant (הגדרות → מערכת → הפעלה מחדש) כדי שהרכיב ייטען.")}</li>
          <li>${a("הגדרות → מכשירים ושירותים: אשר את")} <strong>SMPLWISE Bridge</strong> ${a("שהתגלה (קוד הצימוד כבר מולא). אם לא הופיע: הוספת אינטגרציה → SMPLWISE Bridge והדבקת הכתובת והקוד מהמסך הזה.")}</li>
          <li>${a('הסטטוס למעלה יתעדכן ל"מצומד"; ספריית המשתמשים נשלחת כל דקה ומאפשרת להקצות תפקידים למשתמשי HA.')}</li>
        </ol>
        <div class="muted">${a("הגשר מריץ רק פעולות מרשימת ההיתר (תאורה, מתגים, מאווררים, תריסים, מנעולים, כפתורים, סקריפטים, סצנות) ורק עבור משתמש HA קיים ופעיל. ה־Supervisor token של ה־Add-on אינו משמש לפעולות.")}</div>
      </sw-card>
    </div>`}set(s,e){this.draft={...this.draft,[s]:e}}liveCapWarning(s){const e=this.nvrChannels,t=Number(this.value(s)??0);if(!e||!t||t*2<=e)return"";const i=s==="media.max_live_sessions"?a("זרמים חיים במקביל"):a("זרמים חיים לכל כניסה מרחוק");return a("{v} {what} זה יותר ממחצית הערוצים שה־NVR בנוי להם ({channels}). זה עלול להעמיס על ה־NVR ולפגוע בהקלטה. השמירה אפשרית.",{v:t,what:i,channels:e})}viewValue(s,e){return this.draft["plan.view"]?.[s]??this.settings?.["plan.view"]?.[s]??e}setView(s){this.set("plan.view",{...this.draft["plan.view"]??{},...s})}bakeValue(s,e){return this.draft["plan.bakes"]?.[s]??this.settings?.["plan.bakes"]?.[s]??e}setBakes(s){this.set("plan.bakes",{...this.draft["plan.bakes"]??{},...s})}value(s){return this.draft[s]??this.settings?.[s]}async save(){if(!Object.keys(this.draft).length)return;const s=this.tab;this.busy=!0,this.setError(s,"");try{const e=await G(this.draft);this.settings=e.settings,this.androidDownload=e.android_download??this.androidDownload,this.draft={},C(),za(e.settings),_a(e.settings),Ea(e.settings),Aa(e.settings),Oa(e.settings["devices.glass_scheme"]),this.loadSiteLocation(),this.flash(a("ההגדרות נשמרו"),2500)}catch(e){this.setError(s,f(e))}finally{this.busy=!1}}renderDesign(){if(!w())return h;const s="ui.tile_layout"in this.draft||"ui.long_lists"in this.draft,e=Ce(this.value("ui.long_lists"))?this.value("ui.long_lists"):_e,t=this.value("ui.tile_layout")??"auto",i=Ca(),n=Ta(t);return r`<sw-card heading=${a("עיצוב הממשק")}>
      <div class="row" data-tile-layout-row><span class="lbl">${a("פריסת אריחים")}<span class="muted">${a("אריחי הסיכום בתמונת המצב ובחשמל והתקנים: כרטיסים גבוהים, או קומפקטיים - מלבן עם הסמל לצד הערך. אוטומטי: קומפקטי בטלפון, כרטיסים במסך רחב. חל על כל המשתמשים אחרי שמירה; דפדפן שכבר פתוח מקבל את השינוי בטעינה הבאה של הדף")}</span></span><span class="ctl" style="display:flex;flex-direction:column;align-items:stretch;gap:4px"><sw-field><select data-set-tile-layout ?disabled=${!this.canEdit} @change=${d=>this.set("ui.tile_layout",d.target.value)}>${js.map(d=>r`<option value=${d} ?selected=${t===d}>${Us[d]}</option>`)}</select></sw-field>${i?r`<span class="muted" data-tile-override-note>${a("עקיפה מקומית פעילה בדפדפן הזה: {v} ·",{v:Us[i]})} <sw-button size="sm" variant="ghost" data-tile-override-clear @click=${()=>{Ee(null),this.requestUpdate()}}>${a("בטל עקיפה")}</sw-button></span>`:h}</span></div>
      <div class="row"><span class="lbl">${a("פריסת אריחים בדפדפן הזה")}<span class="muted">${a("עקיפה אישית שנשמרת במכשיר; לא משנה את ברירת המחדל")}</span></span><sw-field class="ctl"><select data-set-tile-override @change=${d=>{const p=d.target.value;Ee(js.includes(p)?p:null),this.requestUpdate()}}><option value="" ?selected=${!i}>${a("לפי ברירת המחדל")}</option>${js.map(d=>r`<option value=${d} ?selected=${i===d}>${Us[d]}</option>`)}</select></sw-field></div>
      <div class="row" data-long-lists-row><span class="lbl">${o("longLists.label")}<span class="muted">${o("longLists.hint")}</span></span><sw-field class="ctl"><select data-set-long-lists ?disabled=${!this.canEdit} @change=${d=>this.set("ui.long_lists",Ce(d.target.value)?d.target.value:_e)}>${Ba.map(d=>r`<option value=${d} ?selected=${e===d}>${o(`longLists.${d}`)}</option>`)}</select></sw-field></div>
      <div class="tile-preview" data-tile-preview=${n} aria-label=${a("תצוגה מקדימה: {v}",{v:n==="compact"?a("קומפקטי"):a("כרטיסים")})}>
        <sw-kpi icon="bolt" value="0/33" label=${a("מתגים פעילים")} tone="neutral" layout=${n}></sw-kpi>
        <sw-kpi icon="lock" value="8/8" label=${a("מנעולים נעולים")} detail=${a("הכול נעול")} tone="live" layout=${n}></sw-kpi>
      </div>
      ${this.canEdit?this.renderSaveRow({tab:"general",size:"sm",disabled:!s||this.busy,onSave:()=>this.saveDesign(),label:a("שמור עיצוב")}):h}
    </sw-card>`}async saveDesign(){await this.save(),this.settings&&Pa(this.settings["ui.tile_layout"]),this.settings&&Ua(this.settings["ui.long_lists"])}renderSaveRow(s){const e=this.tab===s.tab,t=Na(s.hook??"data-save-row");return Fa`<div class="foot sticky"><sw-button variant="primary" size=${s.size??"md"} icon="check" ${t} ?disabled=${s.disabled} @click=${s.onSave}>${s.label??a("שמור")}</sw-button>${e&&this.message?r`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:h}${e&&this.errorOf(s.tab)?r`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.errorOf(s.tab)}</span>`:h}</div>`}renderNvrLessNotice(s){return r`<sw-card heading=${a("מצב ללא NVR")} subheading=${s} data-nvr-less-settings>
      <div class="muted">${a("ההתקנה פועלת ללא NVR, ולכן ההגדרות של וידאו, הקלטות, ייצוא וחיפוש אירועים מוסתרות כאן. הן יחזרו כמו שהיו כשיחובר NVR בהגדרות ‹ חיבורים.")}</div>
    </sw-card>`}renderGeneral(){if(!w())return this.renderGeneralDemo();const s=Ns(),e=this.value("time.zone");return r`<div class="sections">
      ${this.renderDesign()}
      <system-design></system-design>
      <system-brand-logos></system-brand-logos>
      <system-brand-installer></system-brand-installer>
      <system-brand-colors></system-brand-colors>
      ${Ae?r`<system-look></system-look>`:h}
      <system-nav-size></system-nav-size>
      <system-mobile-options></system-mobile-options>
      <system-xs-options></system-xs-options>
      <sw-card heading=${a("זמן ומיקום")}>
        <div class="row" data-general-zone><span class="lbl">${a("אזור זמן לתצוגה")}<span class="muted">${a("פנימית הכל UTC; שעון קיץ לפי התאריך המבוקש")}</span></span><span class="ltr">${typeof e=="string"&&e?e:"—"}</span></div>
      </sw-card>
      ${s?this.renderNvrLessNotice(a("מדיניות האחסון נקראת מה־NVR")):h}
      <sw-card heading=${a("אינטגרציות")}>
        <div class="row"><span class="lbl">${a("go2rtc (חיצוני)")}<span class="muted">${a("זרמים בשם smplwise_* בלבד · זרמים זרים לא ייגעו")}</span></span><sw-button size="sm" @click=${()=>this.openTab("media")}>${a("הגדרה")}</sw-button></div>
        <div class="row"><span class="lbl">${a("גשר Arx")}<span class="muted">${a("קטלוג ישויות, פעולות בשם המשתמש וספריית המשתמשים")}</span></span><sw-button size="sm" @click=${()=>this.openTab("ha")}>${a("הגדרה")}</sw-button></div>
      </sw-card>
      <sw-card heading=${a("בריאות המערכת")}>${this.renderGeneralHealth()}</sw-card>
    </div>`}renderGeneralHealth(){const s=this.summary,e=r`<sw-button size="sm" icon="activity" data-general-health-open @click=${()=>this.openTab("health")}>${a("הרצת דיאגנוסטיקה")}</sw-button>`;if(!s)return this.summaryFailed?r`<div class="row" data-general-health="failed"><span class="health"><i class="dot" data-status="error"></i><span class="lbl">${a("מצב המערכת לא נטען")}<span class="muted">${this.summaryFailed}</span></span></span><span class="end"><sw-button size="sm" variant="ghost" @click=${()=>void this.loadSummary()}>${a("נסו שוב")}</sw-button>${e}</span></div>`:r`<div class="row" data-general-health="loading"><span class="health"><i class="dot" data-status="off"></i><span class="lbl">${a("בודק את מצב המערכת…")}</span></span>${e}</div>`;const t=s.status==="ok"?a("הכל תקין"):s.status==="warn"?a("יש מה לבדוק"):s.status==="error"?a("יש תקלה"):Oe[s.status],i=s.items.filter(p=>p.status==="warn"||p.status==="error"),n=i.length?i.map(p=>`${p.label}: ${Oe[p.status]}`).join(" · "):a("כל הרכיבים תקינים"),d=s.checked_at?a(" · נבדק {timeText}",{timeText:Da(new Date(s.checked_at))}):"";return r`<div class="row" data-general-health=${s.status}><span class="health"><i class="dot" data-status=${s.status}></i><span class="lbl">${t}<span class="muted">${n}${d}</span></span></span>${e}</div>`}renderGeneralDemo(){const s=Ns();return r`<div class="sections">
      ${this.renderDesign()}
      <system-design></system-design>
      <system-brand-logos></system-brand-logos>
      <system-brand-installer></system-brand-installer>
      <system-brand-colors></system-brand-colors>
      ${Ae?r`<system-look></system-look>`:h}
      <system-nav-size></system-nav-size>
      <system-mobile-options></system-mobile-options>
      <system-xs-options></system-xs-options>
      <sw-card heading=${a("זמן ומיקום")}>
        <div class="row"><span class="lbl">${a("אזור זמן לתצוגה")}<span class="muted">${a("פנימית הכל UTC; שעון קיץ לפי התאריך המבוקש")}</span></span><sw-field class="ctl"><select><option>(UTC+02:00) Asia/Jerusalem</option></select></sw-field></div>
        ${s?h:r`<div class="row"><span class="lbl">${a("פרופיל זמן של ה־NVR")}<span class="muted">${a("נקבע לפי ראיות לדגם ולקושחה")}</span></span><sw-field class="ctl"><select><option>${a("hikvision · ds-76xx · שעון מקומי")}</option></select></sw-field></div>`}
        ${w()?h:r`<div class="row"><span class="lbl">${a("NTP במכשיר")}<span class="muted">${a("pool.ntp.org · סטייה 2 שנ׳")}</span></span><sw-toggle checked label=${a("פעיל")}></sw-toggle></div>`}
      </sw-card>
      ${s?this.renderNvrLessNotice(a("מדיניות האחסון נקראת מה־NVR")):r`<sw-card heading=${a("מדיניות אחסון (קריאה מה־NVR)")}>
        <div class="row"><span class="lbl">${a("שמירת הקלטות")}</span><sw-field class="ctl"><select disabled><option>${a("לפי מקום פנוי (overwrite)")}</option></select></sw-field></div>
        <div class="row"><span class="lbl">${a("כשהאחסון מתמלא")}</span><sw-field class="ctl"><select disabled><option>${a("דריסת הישן ביותר")}</option></select></sw-field></div>
        <div class="row"><span class="lbl">${a("התראת אחסון נמוך")}<span class="muted">${a("מתחת ל־10% פנוי")}</span></span><sw-toggle checked label=${a("פעיל")}></sw-toggle></div>
      </sw-card>`}
      <sw-card heading=${a("אינטגרציות")}>
        <div class="row"><span class="lbl">${a("go2rtc (חיצוני)")}<span class="muted">${a("זרמים בשם smplwise_* בלבד · זרמים זרים לא ייגעו")}</span></span><span class="end"><sw-toggle checked label=${a("מופעל")}></sw-toggle><sw-button size="sm" @click=${()=>this.openTab("media")}>${a("הגדרה")}</sw-button></span></div>
        <div class="row"><span class="lbl">${a("גשר Arx")}<span class="muted">${a("קטלוג ישויות, פעולות בשם המשתמש וספריית המשתמשים")}</span></span><sw-button size="sm" @click=${()=>this.openTab("ha")}>${a("הגדרה")}</sw-button></div>
      </sw-card>
      <sw-card heading=${a("בריאות המערכת")}>
        <div class="row"><span class="health"><i class="dot"></i><span class="lbl">${a("מצב חלקי")}<span class="muted">${a("גשר HA טרם חובר · שאר הרכיבים תקינים")}</span></span></span><sw-button size="sm" icon="activity">${a("הרצת דיאגנוסטיקה")}</sw-button></div>
      </sw-card>
    </div>`}async loadSkins(){if(w())try{this.skins=await Va()}catch{this.skins=null}}async loadReport(s=!1){if(w()){this.reportBusy=!0,this.setLoadFailed("health","");try{this.report=await Ma(s)}catch(e){this.setLoadFailed("health",f(e))}finally{this.reportBusy=!1}}}openPushHelp(s){this.pushHelpTarget=s,Ra().then(e=>{this.pushHelpFailed=!e,this.pushHelpOpen=e})}async loadBackups(){if(w()){Ja().then(s=>this.meterBackup=s),this.setLoadFailed("backup","");try{const s=await Ya();this.backups=s.backups,this.backupPolicy=s.policy}catch(s){this.setLoadFailed("backup",f(s)),this.backups=[]}}}async loadSupport(){if(Ia()||Ha().then(()=>this.requestUpdate()),!(!w()||this.ha))try{this.ha=await ze()}catch{}}renderTab(){const s=Js[this.tab]?this.tabChunks.get(this.tab):"ready";if(s==="failed")return r`<div class="sections"><sw-state-panel compact state="error" heading=${a("הלשונית לא נטענה")} hint=${a("בדקו את החיבור ונסו שוב")} actionLabel=${a("נסו שוב")} data-tab-chunk-failed @action=${()=>this.retryTabChunk(this.tab)}></sw-state-panel></div>`;if(s!=="ready")return r`<div class="sections" data-tab-chunk-loading><sw-state-panel compact state="loading"></sw-state-panel></div>`;const e=u.tabViews[this.tab];return e?e(this):this.tab==="general"?this.renderGeneral():this.tab==="tabs"?r`<system-tabs-config></system-tabs-config>`:this.tab==="buildings"?r`<system-mapping></system-mapping>`:this.tab==="ha"?this.renderHa():this.tab==="mobile"?r`<system-presence></system-presence>`:h}render(){const s=this.layoutKnown()?Zi(this.accessLayout()):is,e=s.find(t=>t.id===this.tab)??s[0];return r`
      <sw-page crumbs=${e.id==="general"?a("הגדרות"):a("הגדרות | כללי")} heading=${e.label} subheading=${`${(e.id===V?U().voiceTabSub:Xi[e.id])??""}${w()?"":a(" · נתוני הדגמה")}`}>
        <sw-tabs underline data-settings-tabs .variant=${this.phoneSelect?"dropdown":this.tabsMode.props("").variant} ?adaptive=${this.phoneSelect?!1:this.tabsMode.props("").adaptive} ?tall=${this.phoneSelect} ?block=${this.phoneSelect} dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel} group-label=${a("קטגוריה")} .items=${s} .active=${this.tab} @change=${t=>this.openTab(t.detail.id)}></sw-tabs>
        ${this.message&&this.tab==="ha"?r`<div class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</div>`:h}
        ${this.errorOf("ha")&&this.tab==="ha"?r`<div class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.errorOf("ha")}</div>`:h}
        ${this.renderTab()}
      </sw-page>
    `}};u.tabViews={};u.styles=[Es,P`
    .steps {
      margin: 0;
      padding-inline-start: 20px;
      font-size: var(--sw-fs-sm);
      line-height: 1.6;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    /* K88: the plan.surfaces check rows */
    .chk {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: var(--sw-fs-sm);
      cursor: pointer;
    }
    .health {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .health .dot {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-stale);
    }
    /* CR-DIAG-DEFECTS-2436: the General tab's live health row (the demo's dot has no data-status and keeps the colour above) */
    .health .dot[data-status='ok'] {
      background: var(--sw-live);
    }
    .health .dot[data-status='error'] {
      background: var(--sw-offline);
    }
    .health .dot[data-status='off'] {
      background: var(--sw-border, currentColor);
      opacity: 0.6;
    }
    .hgrid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); /* CR-026 guard: a 300px column overflowed a 320px phone */
      gap: 10px;
    }
    /* R5-SYSTEM-297: a health card is a well of the ladder (surface-2, no hairline); a failing one is a FILLED danger / stale field,
       not a coloured outline; its name reads at 14/600 in the heading ink */
    .hcard {
      border: 1px solid transparent;
      border-radius: var(--sw-r-md);
      padding: 12px 14px;
      background: var(--sw-surface-2);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .hcard.error {
      background: var(--sw-danger-soft);
      border-color: color-mix(in srgb, var(--sw-danger) 35%, transparent);
    }
    .hcard.warn {
      background: var(--sw-stale-soft);
      border-color: color-mix(in srgb, var(--sw-stale) 35%, transparent);
    }
    .hcard .hh {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-md);
      color: var(--sw-heading, var(--sw-text));
    }
    .hcard .hd {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      line-height: 1.5;
    }
    /* HEALTH-WARN-2620: "איך מגדירים?" under a push recorder's alarm channel - a text key in the accent ink */
    .hcard .linkbtn {
      all: unset;
      cursor: pointer;
      align-self: flex-start;
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      text-decoration: underline;
      text-underline-offset: var(--sw-focus-offset);
    }
    .hcard .linkbtn:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .hsum {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-block-end: 10px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .hsum .grow {
      flex: 1;
    }
    .blist {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-block-start: 8px;
    }
    .brow {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px 12px;
      align-items: center;
      padding: 10px 12px;
      border: 0;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
    }
    .brow .name {
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-md);
      color: var(--sw-heading, var(--sw-text));
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .brow .sub {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      margin-block-start: 2px;
    }
    .brow .acts {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .brow a {
      text-decoration: none;
    }
    .note-in {
      inline-size: 200px;
      min-block-size: var(--sw-ctl-h-md);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      padding: 5px 10px;
      font: inherit;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
      background: var(--sw-surface);
    }
    .note-in:focus,
    .confirm-in:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    .confirm-in {
      inline-size: 100%;
      box-sizing: border-box;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      padding: 8px 10px;
      font: inherit;
      font-family: var(--sw-font-mono);
      direction: ltr;
      margin-block-start: 8px;
      color: var(--sw-text);
      background: var(--sw-surface);
    }
    /* owner 2026-09-29: the live preview of "פריסת אריחים" (two sample tiles in the chosen shape) */
    .tile-preview {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 170px));
      gap: 8px;
      padding-block: 4px 8px;
    }
    .bar {
      block-size: 6px;
      border-radius: var(--sw-r-2xs);
      background: var(--sw-surface-3);
      inline-size: 140px;
      overflow: hidden;
    }
    .bar i {
      display: block;
      block-size: 100%;
      background: var(--sw-accent);
      inline-size: var(--p);
    }
    .bar.fail i {
      background: var(--sw-danger);
    }
    /* CR-007 6a: הגדרות › חשמל והתקנים - the two style previews (static swatches, no screen is rendered) */
    .swatches {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .swatch {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 6px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      text-align: start;
      cursor: pointer;
    }
    .swatch[aria-pressed='true'] {
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 2px var(--sw-accent-soft);
    }
    .swatch:disabled {
      cursor: default;
    }
    .swatch .cap {
      display: flex;
      align-items: center;
      gap: 6px;
      padding-inline: 2px;
      font-weight: var(--sw-fw-medium);
    }
    .swatch .cap .muted {
      font-weight: var(--sw-fw-regular);
    }
    .sw-prev {
      inline-size: 176px;
      block-size: 104px;
      border-radius: var(--sw-r-sm);
      padding: 8px;
      display: grid;
      grid-template-columns: 44px 1fr 1fr;
      grid-template-rows: 1fr 1fr;
      gap: 6px;
      overflow: hidden;
    }
    .sw-prev i {
      display: block;
      border-radius: var(--sw-r-2xs);
    }
    .sw-prev .tree {
      grid-row: 1 / 3;
    }
    /* POLISH4-WP7: the two style previews read tokens only (no literal colours). The Arx preview is the flat ladder (surface-2 ground,
       solid tiles on a hairline); the glass preview is the same ground with translucent tiles and a tinted bloom, so both follow
       the light / dark scheme instead of staying pinned to one. */
    .sw-prev.smplwise {
      background: var(--sw-surface-2);
    }
    .sw-prev.smplwise i {
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      box-shadow: var(--sw-shadow-1);
    }
    .sw-prev.smplwise i.on {
      background: linear-gradient(180deg, var(--sw-warning-soft), var(--sw-surface) 70%);
      border-color: color-mix(in srgb, var(--sw-warning) 40%, transparent);
    }
    .sw-prev.glass {
      background: radial-gradient(140px 80px at 85% -10%, color-mix(in srgb, var(--sw-warning) 45%, transparent), transparent 60%), radial-gradient(120px 80px at 10% 110%, color-mix(in srgb, var(--sw-accent) 50%, transparent), transparent 60%), var(--sw-surface-2);
    }
    .sw-prev.glass i {
      border-radius: var(--sw-r-md);
      background: color-mix(in srgb, var(--sw-surface-solid) 62%, transparent);
      border: 1px solid var(--sw-border-strong);
      box-shadow: var(--sw-shadow-2);
      display: flex;
      align-items: flex-start;
      padding: 5px;
    }
    .sw-prev.glass i::before {
      content: '';
      inline-size: 12px;
      block-size: 12px;
      border-radius: 50%;
      background: var(--sw-text-3);
      opacity: 0.45;
    }
    .sw-prev.glass i.tree::before {
      display: none;
    }
    .sw-prev.glass i.on {
      background: linear-gradient(135deg, color-mix(in srgb, var(--sw-accent) 55%, transparent), color-mix(in srgb, var(--sw-accent) 15%, transparent)), color-mix(in srgb, var(--sw-surface-solid) 62%, transparent);
      border-color: color-mix(in srgb, var(--sw-accent) 45%, transparent);
      box-shadow: 0 0 14px color-mix(in srgb, var(--sw-accent) 40%, transparent);
    }
    .stream {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: var(--sw-fs-xs);
      padding: 5px 0;
      border-block-end: 1px solid var(--sw-border);
      font-family: var(--sw-font-mono);
      direction: ltr;
    }
    /* POLISH4-WP7 press + hover: the style swatch presses in on pointer-down (the same give as every key); hover only on a fine pointer */
    .swatch {
      transition: transform var(--sw-t-press) var(--sw-ease), border-color var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    .swatch:active:not(:disabled) {
      transform: scale(var(--sw-press-scale));
    }
    .swatch:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    @media (hover: hover) and (pointer: fine) {
      .swatch:hover:not(:disabled):not([aria-pressed='true']) {
        border-color: var(--sw-accent);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .swatch {
        transition-duration: 0ms;
      }
    }
    @media (max-width: 767px) {
      /* border-box: the full-width field keeps its padding and border inside the row (BACKUP-HASH-ENC's password / minimum
         fields stand alone in a stacked row and ran 7 px past the card at 390 - 2.7.0 gate) */
      .note-in {
        inline-size: 100%;
        box-sizing: border-box;
      }
      /* POLISH4-WP7 (D15): the rest of the host's fixed widths give way on a phone. A backup row stacks its name over its actions, the
         two preview tiles share the width, the style swatches take a line each, and a usage bar fills its row. */
      .brow {
        grid-template-columns: minmax(0, 1fr);
      }
      .brow .acts sw-button {
        flex: 1 1 auto;
      }
      .tile-preview {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .swatch {
        flex: 1 1 100%;
      }
      .sw-prev {
        inline-size: 100%;
        box-sizing: border-box;
      }
      .bar {
        inline-size: 100%;
        max-inline-size: 100%;
      }
      .hsum {
        align-items: flex-start;
      }
    }
    /* SETTINGS-INTERCOM-CARDS-2401 (layout a): the cards of "מתגי מסכי כניסה" take the page's width (the open card stands beside the
       headers) and draw their rows a step denser, so every open card fits 1366x768 without a scroll */
    sw-fold-cards.afolds {
      max-inline-size: 1180px;
    }
    /* SETTINGS-CARDS-ACCORDION-2402: in place, one column of cards - the settings column's own width (as the list) */
    sw-fold-cards.afolds[inplace] {
      max-inline-size: 880px;
    }
    .afold-body {
      min-inline-size: 0;
      --sw-set-row-pad: 8px 14px;
      --sw-set-row-gap: 4px;
    }
    .afold-body > * {
      --sw-card-pad: 14px;
    }
    /* SKIN-QA-2403: a short window in a skin with a taller page head (sw-fold-cards FOLD_TIGHT_ROOM) - the rows one more step denser */
    sw-fold-cards.afolds[tight] .afold-body {
      --sw-set-row-pad: 6px 12px;
    }
  `,Z];b([l()],u.prototype,"tab",2);b([l()],u.prototype,"phone",2);b([l()],u.prototype,"settings",2);b([l()],u.prototype,"canEdit",2);b([l()],u.prototype,"pushHelpOpen",2);b([l()],u.prototype,"pushHelpFailed",2);b([l()],u.prototype,"pushHelpTarget",2);b([l()],u.prototype,"ownQuality",2);b([l()],u.prototype,"siteLoc",2);b([l()],u.prototype,"nvrChannels",2);b([l()],u.prototype,"androidDownload",2);b([l()],u.prototype,"floorTree",2);b([l()],u.prototype,"draft",2);b([l()],u.prototype,"streams",2);b([l()],u.prototype,"go2rtc",2);b([l()],u.prototype,"h265Device",2);b([l()],u.prototype,"foreign",2);b([l()],u.prototype,"sessions",2);b([l()],u.prototype,"busy",2);b([l()],u.prototype,"loadFailed",2);b([l()],u.prototype,"errors",2);b([l()],u.prototype,"summary",2);b([l()],u.prototype,"summaryFailed",2);b([l()],u.prototype,"version",2);b([l()],u.prototype,"ha",2);b([l()],u.prototype,"pairing",2);b([l()],u.prototype,"showCode",2);b([l()],u.prototype,"regenArmed",2);b([l()],u.prototype,"copied",2);b([l()],u.prototype,"report",2);b([l()],u.prototype,"reportBusy",2);b([l()],u.prototype,"backups",2);b([l()],u.prototype,"backupPolicy",2);b([l()],u.prototype,"backupBusy",2);b([l()],u.prototype,"backupNote",2);b([l()],u.prototype,"backupPassword",2);b([l()],u.prototype,"restorePassword",2);b([l()],u.prototype,"restoreSkip",2);b([l()],u.prototype,"restoreCanSkip",2);b([l()],u.prototype,"backupMinBusy",2);b([l()],u.prototype,"localSafetyBusy",2);b([l()],u.prototype,"restoreSafety",2);b([l()],u.prototype,"backupMsg",2);b([l()],u.prototype,"meterBackup",2);b([l()],u.prototype,"meterBackupBusy",2);b([l()],u.prototype,"meterBackupError",2);b([l()],u.prototype,"skins",2);b([l()],u.prototype,"skinsTest",2);b([l()],u.prototype,"skinsBusy",2);b([l()],u.prototype,"skinsError",2);b([l()],u.prototype,"restoreTarget",2);b([l()],u.prototype,"removeTarget",2);b([l()],u.prototype,"restoreMode",2);b([l()],u.prototype,"restoreAccess",2);b([l()],u.prototype,"restoreConfirm",2);b([l()],u.prototype,"accessOpen",2);b([l()],u.prototype,"accessWide",2);b([l()],u.prototype,"foldSummary",2);b([l()],u.prototype,"foldPresent",2);b([l()],u.prototype,"health",2);u=b([M("system-diagnostics")],u);const Dr=Object.freeze(Object.defineProperty({__proto__:null,BRIDGE_INSTALL_RESTART_WARNING:st,get SystemDiagnostics(){return u},TAB_CHUNKS:Js},Symbol.toStringTag,{value:"Module"}));export{rs as A,Zs as B,Sr as C,Dr as D,br as K,u as S,wr as T,V,U as a,vr as b,mr as c,gr as d,N as e,xr as f,Pr as g,Cr as h,Or as i,Ar as j,Tr as k,Vi as l,Wi as m,Lr as n,_r as o,kr as p,Er as q,fr as r,yr as s,Ki as t,$r as u,Fi as v,Br as w,zr as x,ji as y,Ui as z};
