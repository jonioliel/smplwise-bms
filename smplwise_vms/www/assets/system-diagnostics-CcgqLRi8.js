const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{L as Qs,_ as x}from"./sw-logo-art-PLtEZJxU.js";import{n as D,o as l,a as M,K as X,u9 as Zs,ua as et,N as w,e3 as J,ub as se,uc as ee,ud as Es,ue as tt,uf as te,hn as K,dN as C,z as v,ug as at,uh as it,b as n,ui as rt,uj as nt,df as ot,A as p,q as R,bf as Ls,bD as rs,b5 as lt,uk as I,ul as dt,um as Os,un as Cs,uo as Ie,up as ct,uq as ae,ur as ms,us as pt,ut as ht,uu as ut,uv as bt,y as o,uw as wt,li as Vs,qS as O,ux as Ts,uy as As,uz as mt,uA as gt,uB as vt,uC as ft,uD as ie,uE as re,uF as $t,aW as yt,E as xt,uG as Ne,uH as es,uI as kt,uJ as ks,uK as ne,uL as oe,uM as ds,uN as gs,uO as St,uP as Ws,uQ as Ks,uR as Lt,uS as zt,uT as N,uU as le,gr as de,uV as _t,uW as ce,uX as pe,uY as Et,uZ as Ps,u_ as he,gq as cs,u$ as Ot,v0 as Ds,gs as Ms,v1 as ue,v2 as Ct,v3 as Tt,v4 as be,v5 as we,v6 as vs,v7 as At,v8 as me,v9 as Pt,va as Dt,vb as Mt,vc as Rt,dQ as Bt,vd as Ht,ay as ss,au as It,ve as ge,O as Fe,da as Rs,vf as Nt,vg as Ft,aE as f,vh as ve,b4 as Ys,bd as jt,bR as je,b6 as Ut,cg as Vt,bi as Wt,mI as us,T as Ue,vi as fs,vj as ts,c as Kt,vk as qt,vl as Gt,vm as Yt,vn as Xt,vo as Jt,vp as Qt,vq as Zt,vr as sa,kg as ea,vs as Ss,vt as ta,vu as aa,vv as ia,vw as ra,vx as fe,vy as ps,vz as na,vA as $e,vB as ye,vC as oa,vD as Bs,b1 as la,b0 as da,b2 as ca,a$ as pa,ew as ha,vE as ua,h as ba,vF as wa,dL as xe,ae as ma,vG as ga,vH as va,vI as fa,vJ as $a,lh as Hs,vK as ya,vL as xa,R as Is,aS as ka,aj as Sa,jq as La,vM as za,vN as _a,vO as Ea,vP as Oa,bt as ke,vQ as Ca,vR as Ta,vS as Ns,vT as Fs,vU as Se,bv as Aa,vV as Pa,vW as Le,fb as ze,g as Da,vX as Ma,pm as Ra,f_ as Ba,g3 as Ha}from"./index-quW4A4Qy.js";import{s as Ia,u as Na}from"./static-LEgRnv2M.js";import{R as Fa}from"./read-back-eUMdqEI1.js";import{h as zs,i as Ve,j as Xs,e as ja,k as We,l as Ke,m as qe,s as _s}from"./settings-CF_N9cGd.js";import{h as _e,b as Ua,r as Va,i as Wa,f as Y,a as Ka}from"./ha-bridge-DWmhCklh.js";import{i as Ee,s as qa}from"./long-lists-DylBGJgC.js";import{a as Ga}from"./skins-Clyjii79.js";import{b as Q}from"./bubble-chrome-E0fhNrC5.js";import{t as c}from"./system-b-WkQLmzW2.js";import{t as i}from"./system-a-I7d_brFW.js";import{T as bs}from"./toast-controller-BPX0Tkjm.js";import{c as Ya}from"./edit-conflict-box-BKnNBc8J.js";import{S as Xa,p as Oe}from"./shared-edit-tLRCOwGK.js";import{r as Ce}from"./shared-rows-DCTB-7VB.js";import{l as Ja}from"./live-CwXAA-nC.js";import{s as Qa}from"./ha-sync-status-BN39UoTg.js";import{l as Za}from"./plan-quality-CUSQovUX.js";var si=Object.defineProperty,ei=Object.getOwnPropertyDescriptor,q=(s,e,t,a)=>{for(var r=a>1?void 0:a?ei(e,t):e,d=s.length-1,h;d>=0;d--)(h=s[d])&&(r=(a?h(e,t,r):h(r))||r);return a&&r&&si(e,t,r),r};const Te=[{icon:"home",label:c("ראשי")},{icon:"shield",label:c("אבטחה")},{icon:"map",label:c("מפה")},{icon:"door",label:"WisKey"}];let A=class extends M{constructor(){super(...arguments),this.bubbleSkin=new X(this),this.target="own",this.draft=Zs(),this.canEdit=!1,this.busy=!1,this.message="",this.error="",this.applied=Zs()}connectedCallback(){super.connectedCallback(),this.stop=et(s=>this.applied=s),this.draft=this.storedOf(this.target),w()&&J().then(s=>{this.canEdit=s.can_edit,se(s.settings["ui.nav_size"]),this.draft=this.storedOf(this.target)}).catch(()=>{})}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}storedOf(s){return s==="installation"?ee():Es()??ee()}setTarget(s){this.target=s,this.draft=this.storedOf(s),this.message="",this.error=""}get dirty(){return!tt(this.draft,this.storedOf(this.target))||this.target==="own"&&Es()===null}async save(){this.busy=!0,this.error="";try{if(this.target==="own")await te(this.draft);else{const s=await K({"ui.nav_size":this.draft});C(),se(s.settings["ui.nav_size"])}this.draft=this.storedOf(this.target),this.message=c("גודל הניווט נשמר"),setTimeout(()=>this.message="",2500)}catch(s){this.error=v(s)}finally{this.busy=!1}}async useSystemDefault(){this.busy=!0,this.error="";try{await te(null),this.draft=this.storedOf("own"),this.message=c("הניווט חזר לברירת המחדל של המערכת"),setTimeout(()=>this.message="",2500)}catch(s){this.error=v(s)}finally{this.busy=!1}}renderRel(){const s=this.applied.mode==="rel"?this.applied.preset:null,e=this.draft.mode==="rel"?this.draft.preset:null;return n`<div class="row" data-nav-rel><span class="lbl">${c("גודל")}<span class="muted">${c("כל חלקי הניווט מוגדלים ומוקטנים יחד")}</span></span>
      <sw-segmented label=${c("גודל הניווט")} value=${e??""} @change=${t=>{this.draft={mode:"rel",preset:t.detail.value},this.message=""}}
        .options=${at.map(t=>({value:t,label:it[t],badge:s===t?c("נוכחי"):void 0,badgeAttrs:{"data-nav-current":""},attrs:{"data-nav-preset":t}}))}></sw-segmented></div>`}renderPreview(){const s=rt(this.draft),e=Object.entries(nt(s)).map(([t,a])=>`${t}:${a}`).join(";");return n`<div class="stage ${ot({nolabels:!s.labels})}" style=${e} data-nav-preview data-icon=${s.icon} data-label=${s.labels?s.label:0} data-item=${s.item}>
      <div><h4>${c("סרגל צד")}</h4>
        <div class="mini-rail" data-preview-rail>
          ${Te.map((t,a)=>n`<span class="it ${a===0?"on":""}" data-preview-item><sw-icon name=${t.icon} size=${s.icon}></sw-icon><span class="lbl">${t.label}</span></span>`)}
          <span class="it" data-preview-item><sw-avatar name=${c("יוני")} size=${s.avatar}></sw-avatar><span class="lbl">${c("יוני")}</span></span>
        </div></div>
      <div><h4>${c("סרגל תחתון בטלפון")}</h4>
        <div class="mini-bar" data-preview-bar>
          ${Te.map((t,a)=>n`<span class="it ${a===0?"on":""}"><span class="ic"><sw-icon name=${t.icon} size=${s.pIcon}></sw-icon></span><span class="lbl">${t.label}</span></span>`)}
          <span class="it"><span class="ic"><sw-avatar name=${c("יוני")} size=${s.pAvatar}></sw-avatar></span><span class="lbl">${c("יוני")}</span></span>
        </div></div>
    </div>`}render(){const s=this.canEdit&&w();return n`<sw-card heading=${c("גודל הניווט")} subheading=${c("סרגל הצד במחשב והסרגל התחתון בטלפון")} data-nav-size>
      ${s?n`<div class="row"><span class="lbl">${c("מה לערוך")}<span class="muted">${c("הגדרה אישית גוברת על ברירת המחדל של המערכת")}</span></span>
            <sw-segmented label=${c("מה לערוך")} value=${this.target} @change=${e=>this.setTarget(e.detail.value)}
              .options=${[{value:"own",label:c("שלי"),attrs:{"data-nav-target":"own"}},{value:"installation",label:c("ברירת מחדל של המערכת"),attrs:{"data-nav-target":"installation"}}]}></sw-segmented></div>`:p}
      ${this.renderRel()}
      ${this.renderPreview()}
      <div class="foot">
        <sw-button variant="primary" size="sm" icon="check" data-nav-save ?disabled=${!this.dirty||this.busy} @click=${()=>void this.save()}>${c("שמור")}</sw-button>
        ${this.target==="own"?n`<sw-button size="sm" data-nav-reset ?disabled=${Es()===null||this.busy} @click=${()=>void this.useSystemDefault()}>${c("ברירת מחדל של המערכת")}</sw-button>`:p}
        ${this.message?n`<span class="ok" role="status" data-nav-message>${this.message}</span>`:p}
        ${this.error?n`<span class="err" role="alert">${this.error}</span>`:p}
      </div>
    </sw-card>`}};A.styles=[D`
    ${zs}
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
  `,Q];q([l()],A.prototype,"target",2);q([l()],A.prototype,"draft",2);q([l()],A.prototype,"canEdit",2);q([l()],A.prototype,"busy",2);q([l()],A.prototype,"message",2);q([l()],A.prototype,"error",2);q([l()],A.prototype,"applied",2);A=q([R("system-nav-size")],A);function ti(s,e){const t=new FormData;return t.append("file",e,e.name),Ls(rs`settings/background/${s}`,t)}const ai=s=>lt(rs`settings/background/${s}`,{method:"DELETE"});var ii=Object.defineProperty,ri=Object.getOwnPropertyDescriptor,y=(s,e,t,a)=>{for(var r=a>1?void 0:a?ri(e,t):e,d=s.length-1,h;d>=0;d--)(h=s[d])&&(r=(a?h(e,t,r):h(r))||r);return a&&r&&ii(e,t,r),r};const Ae={light:i("בהיר"),dark:i("כהה"),auto:i("אוטומטי")},ni={auto:i("אוטומטי"),full:i("מלא"),reduced:i("מופחת")},oi={auto:i("כמו הסגנון"),dark:i("כהה")},Pe={builtin:()=>o("background.builtin"),none:()=>o("background.none"),custom:()=>o("background.custom")};function li(){try{return window.matchMedia("(prefers-color-scheme: dark)").matches}catch{return!1}}const di=s=>s==="auto"?li()?"dark":"light":s;let $=class extends M{constructor(){super(...arguments),this.bubbleSkin=new X(this),this.draftSkin=I().skin,this.draftScheme=I().scheme,this.draftMotion=I().motion,this.draftRail=I().rail,this.draftEnter=I().enter,this.draftChip=I().chip,this.own=dt(),this.draftBackground=Os().mode,this.ownBackground=Cs(),this.slotBusy=null,this.slotMessage="",this.slotError="",this.canEdit=!w(),this.busy=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),this.stop=Ie(()=>this.requestUpdate()),this.stopBackground=ct(()=>{this.ownBackground=Cs(),this.requestUpdate()}),w()&&J().then(s=>{this.canEdit=s.can_edit,ae(s.settings["ui.skin"],s.settings["ui.scheme"],s.settings["ui.motion"],s.settings["ui.rail_tone"],s.settings["ui.entry_animations"],s.settings["ui.chip_selected"]),ms(s.settings["ui.background"],s.settings["ui.background_images"]);const e=I();this.draftSkin=e.skin,this.draftScheme=e.scheme,this.draftMotion=e.motion,this.draftRail=e.rail,this.draftEnter=e.enter,this.draftChip=e.chip,this.draftBackground=Os().mode}).catch(()=>{})}disconnectedCallback(){this.stop?.(),this.stopBackground?.(),super.disconnectedCallback()}get dirty(){const s=I();return s.skin!==this.draftSkin||s.scheme!==this.draftScheme||s.motion!==this.draftMotion||s.rail!==this.draftRail||s.enter!==this.draftEnter||s.chip!==this.draftChip||Os().mode!==this.draftBackground}async save(){this.busy=!0,this.error="";try{if(w()){const s=await K({"ui.skin":this.draftSkin,"ui.scheme":this.draftScheme,"ui.motion":this.draftMotion,"ui.rail_tone":this.draftRail,"ui.entry_animations":this.draftEnter,"ui.chip_selected":this.draftChip,"ui.background":this.draftBackground});C(),ae(s.settings["ui.skin"],s.settings["ui.scheme"],s.settings["ui.motion"],s.settings["ui.rail_tone"],s.settings["ui.entry_animations"],s.settings["ui.chip_selected"]),ms(s.settings["ui.background"],s.settings["ui.background_images"])}else pt(this.draftSkin,this.draftScheme,this.draftMotion,this.draftRail,this.draftEnter,this.draftChip),ht(this.draftBackground);this.message=i("המראה נשמר"),setTimeout(()=>this.message="",2500)}catch(s){this.error=v(s)}finally{this.busy=!1}}setOwn(s){this.own=s,ut(s)}async setOwnBackground(s){this.ownBackground=s,this.slotError="";try{await bt(s)}catch(e){this.ownBackground=Cs(),this.slotError=v(e)}}async uploadSlot(s,e){const t=e.files?.[0];if(e.value="",!(!t||!w())){this.slotBusy=s,this.slotError="",this.slotMessage="";try{const a=await ti(s,t);C(),ms(void 0,a.images),this.slotMessage=o("background.uploaded"),setTimeout(()=>this.slotMessage="",2500)}catch(a){this.slotError=v(a)}finally{this.slotBusy=null}}}async removeSlot(s){if(w()){this.slotBusy=s,this.slotError="",this.slotMessage="";try{const e=await ai(s);C(),ms(void 0,e.images),this.slotMessage=o("background.removed"),setTimeout(()=>this.slotMessage="",2500)}catch(e){this.slotError=v(e)}finally{this.slotBusy=null}}}slotCard(s){const e=wt(s),t=this.slotBusy!==null||!this.canEdit||!w();return n`<div class="slot" data-bg-slot=${s}>
      ${e?n`<img class="thumb" src=${e} alt="" />`:n`<span class="thumb">${o("background.empty")}</span>`}
      <div class="acts">
        <span class="nm">${s==="day"?o("background.day"):o("background.night")}</span>
        <div class="btns">
          <label class="upl"><input type="file" accept="image/png,image/jpeg,image/webp" data-bg-input=${s} ?disabled=${t} @change=${a=>void this.uploadSlot(s,a.target)} /><sw-button size="sm" icon="upload" ?disabled=${t} @click=${a=>a.currentTarget.closest("label")?.querySelector("input")?.click()}>${e?o("background.replace"):o("background.upload")}</sw-button></label>
          ${e?n`<sw-button size="sm" variant="ghost" icon="trash" data-bg-remove=${s} ?disabled=${t} @click=${()=>void this.removeSlot(s)}>${o("background.remove")}</sw-button>`:p}
        </div>
      </div>
    </div>`}swatch(s,e){const t=Vs(s),a=g=>t[g]?.[e]??"",r=a("--sw-canvas"),d=g=>`${Math.min(parseFloat(a(g))||0,14)}px`,h={background:r.includes("var(")?a("--sw-bg"):r,"--m-surface":a("--sw-surface-solid"),"--m-border":a("--sw-border-strong"),"--m-text":a("--sw-heading"),"--m-text2":a("--sw-text-2"),"--m-text3":a("--sw-text-3"),"--m-accent":a("--sw-accent"),"--m-r-sm":d("--sw-r-sm"),"--m-r-md":d("--sw-r-md"),"--m-r-lg":d("--sw-r-lg")};return n`<span class="sw" style=${O(h)} aria-hidden="true"
      ><span class="body"><span class="title"></span><span class="card"><b></b><em></em></span><span class="card"><b></b><em></em></span></span
      ><span class="rail"><i></i><i></i><i></i></span></span
    >`}seg(s,e,t,a,r,d,h){return n`<sw-segmented label=${s} value=${t} ?disabled=${h} .options=${e.map(g=>({value:g,label:r(g),attrs:{[a]:g}}))}
      @change=${g=>d(g.detail.value)}></sw-segmented>`}render(){const s=di(this.draftScheme),e=I();return n`<sw-card heading=${i("מראה המערכת")} subheading=${i("סגנון וצבעוניות - בהיר, כהה או לפי המכשיר")} data-design-card>
      <div class="row col skinrow">
        <span class="lbl">${i("סגנון")}<span class="muted">${i("אותו מבנה בכל הסגנונות; ההבדל הוא בחומרים, בצורות ובצבעים")}</span></span>
        <div class="skins" role="group" aria-label=${i("סגנון")} style=${O({"--skins-n":String(Ts.length),"--skins-half":String(Math.ceil(Ts.length/2))})}>
          ${Ts.map(t=>n`<button type="button" class="skin" data-skin-option=${t} aria-pressed=${this.draftSkin===t?"true":"false"} ?disabled=${!this.canEdit} @click=${()=>this.draftSkin=t}>
              ${this.swatch(t,s)}
              <span class="nm">${As[t].nameHe}${e.skin===t?n`<span class="cur" data-skin-current>${i("נוכחי")}</span>`:p}</span>
              <span class="note">${As[t].noteHe}</span>
            </button>`)}
        </div>
      </div>
      <div class="row"><span class="lbl">${i("תנועה")}<span class="muted">${i("אוטומטי עוקב אחרי הגדרת המכשיר; מלא מתעלם ממנה; מופחת מבטל תנועה")}</span></span>
        ${this.seg(i("תנועה"),mt,this.draftMotion,"data-motion-option",t=>ni[t],t=>this.draftMotion=t,!this.canEdit)}</div>
      <div class="row" data-enter-row><span class="lbl">${o("entryAnim.label")}<span class="muted">${o("entryAnim.note")}</span></span>
        ${this.seg(o("entryAnim.label"),gt,this.draftEnter,"data-enter-option",t=>o(t==="on"?"entryAnim.on":"entryAnim.off"),t=>this.draftEnter=t,!this.canEdit)}</div>
      <div class="row" data-chip-on-row><span class="lbl">${o("chipOn.label")}<span class="muted">${o("chipOn.note")}</span></span>
        ${this.seg(o("chipOn.label"),vt,this.draftChip,"data-chip-on-option",t=>o(`chipOn.${t}`),t=>this.draftChip=t,!this.canEdit)}</div>
      ${As[this.draftSkin].darkRail?n`<div class="row" data-rail-row><span class="lbl">${i("סרגל הניווט")}<span class="muted">${i("כהה = סרגל כחול-כהה גם במראה הבהיר")}</span></span>
            ${this.seg(i("סרגל הניווט"),ft,this.draftRail,"data-rail-option",t=>oi[t],t=>this.draftRail=t,!this.canEdit)}</div>`:p}
      <div class="row"><span class="lbl">${i("צבעוניות של המערכת")}<span class="muted">${i("ברירת המחדל לכל המשתמשים; אוטומטי עוקב אחרי המכשיר")}</span></span>
        ${this.seg(i("צבעוניות של המערכת"),ie,this.draftScheme,"data-scheme-option",t=>Ae[t],t=>this.draftScheme=t,!this.canEdit)}</div>
      <div class="row"><span class="lbl">${i("הצבעוניות אצלי")}<span class="muted">${i('רק בדפדפן הזה; "כמו המערכת" מבטל')}</span></span>
        ${this.seg(i("הצבעוניות אצלי"),["system",...ie],this.own??"system","data-own-scheme",t=>t==="system"?i("כמו המערכת"):Ae[t],t=>this.setOwn(t==="system"?null:t),!1)}</div>
      <div class="row ${this.draftBackground==="custom"?"col":""}"><span class="lbl">${o("background.label")}<span class="muted">${o("background.note")}</span></span>
        ${this.seg(o("background.label"),re,this.draftBackground,"data-bg-option",t=>Pe[t](),t=>this.draftBackground=t,!this.canEdit)}
        ${this.draftBackground==="custom"?n`<div class="slots" data-bg-slots>${$t.map(t=>this.slotCard(t))}</div>
              <span class="muted">${w()?`${o("background.hint")}. ${o("background.fallback")}`:o("background.demoOnly")}</span>
              ${this.slotMessage?n`<span class="ok" role="status" data-bg-slot-message>${this.slotMessage}</span>`:p}
              ${this.slotError?n`<span class="err" role="alert">${this.slotError}</span>`:p}`:p}
      </div>
      <div class="row"><span class="lbl">${o("background.ownLabel")}<span class="muted">${o("background.ownNote")}</span></span>
        ${this.seg(o("background.ownLabel"),["system",...re],this.ownBackground??"system","data-own-bg",t=>t==="system"?o("background.likeSystem"):Pe[t](),t=>void this.setOwnBackground(t==="system"?null:t),!1)}</div>
      <div class="foot">
        <sw-button variant="primary" size="sm" icon="check" data-design-save ?disabled=${!this.canEdit||!this.dirty||this.busy} @click=${()=>void this.save()}>${i("שמור")}</sw-button>
        ${this.message?n`<span class="ok" role="status" data-design-message>${this.message}</span>`:p}
        ${this.error?n`<span class="err" role="alert">${this.error}</span>`:p}
      </div>
    </sw-card>`}};$.styles=[D`
    ${zs}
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
    ${We}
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
  `,Q];y([l()],$.prototype,"draftSkin",2);y([l()],$.prototype,"draftScheme",2);y([l()],$.prototype,"draftMotion",2);y([l()],$.prototype,"draftRail",2);y([l()],$.prototype,"draftEnter",2);y([l()],$.prototype,"draftChip",2);y([l()],$.prototype,"own",2);y([l()],$.prototype,"draftBackground",2);y([l()],$.prototype,"ownBackground",2);y([l()],$.prototype,"slotBusy",2);y([l()],$.prototype,"slotMessage",2);y([l()],$.prototype,"slotError",2);y([l()],$.prototype,"canEdit",2);y([l()],$.prototype,"busy",2);y([l()],$.prototype,"message",2);y([l()],$.prototype,"error",2);$=y([R("system-design")],$);var ci=Object.defineProperty,pi=Object.getOwnPropertyDescriptor,Z=(s,e,t,a)=>{for(var r=a>1?void 0:a?pi(e,t):e,d=s.length-1,h;d>=0;d--)(h=s[d])&&(r=(a?h(e,t,r):h(r))||r);return a&&r&&ci(e,t,r),r};const $s=()=>`custom-${Date.now().toString(36)}${Math.floor(Math.random()*1296).toString(36)}`,hi=[["accent",c("צבע הדגש")],["accentContrast",c("טקסט על הדגש")],["accentText",c("טקסט בצבע הדגש")],["bg",c("רקע")],["surface",c("משטח")],["surface2",c("משטח משני")],["surfaceElevated",c("משטח מוגבה")],["glass.tint",c("גוון זכוכית")],["text",c("טקסט")],["textMuted",c("טקסט משני")]],hs=s=>JSON.parse(JSON.stringify(s));function ui(s,e,t){const a=e.split("."),r=a.pop();let d=s;for(const h of a)d=d[h];d[r]=t}const De=(s,e)=>e.split(".").reduce((t,a)=>t[a],s);let F=class extends M{constructor(){super(...arguments),this.bubbleSkin=new X(this),this.canEdit=!1,this.draft=null,this.scheme="light",this.busy=!1,this.error="",this.toaster=new bs(this,{ms:2500}),this.confirmDelete=""}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.stop=Ne(()=>this.requestUpdate())}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}flash(s){this.toaster.show(s)}startNew(){const s=es(kt("palette"))??ks()[0];this.draft={...hs(s),id:$s(),name:{he:"",en:"Custom"}},this.error=""}startEdit(s){this.draft=ne(s.id)?hs(s):{...hs(s),id:$s()},this.error=""}async saveAs(){if(!this.draft)return;const s=c("{name} (עותק)",{name:this.draft.name.he.trim()}).slice(0,40);this.draft={...this.draft,id:$s(),name:{he:s,en:this.draft.name.en||"Custom"}},await this.save()}rebase(s){const e=es(s);!e||!this.draft||(this.draft={...hs(e),id:this.draft.id,name:this.draft.name})}setColor(s,e){if(!this.draft)return;const t=hs(this.draft),a=t.schemes[this.scheme],r=De(a,s);ui(a,s,e),s==="accent"&&a.state.on===r&&(a.state.on=e),this.draft=t,this.error=""}async save(){if(!this.draft)return;ne(this.draft.id)||(this.draft={...this.draft,id:$s()});const s=oe(this.draft,{custom:!0});if(!s.ok){this.error=s.message;return}const e=[...ds().filter(t=>t.id!==s.palette.id),s.palette];if(e.length>gs){this.error=c("אפשר לשמור עד {n} ערכות מותאמות.",{n:gs});return}await this.persist(e,c("הערכה נשמרה"),()=>this.draft=null)}autoFix(){if(!this.draft)return;const s=St(this.draft);this.draft=s.palette,this.flash(s.changed.length?c("תוקנו {n} צבעים",{n:s.changed.length}):c("אין מה לתקן אוטומטית"))}async removeCustom(s){if(this.confirmDelete!==s){this.confirmDelete=s;return}this.confirmDelete="",await this.persist(ds().filter(e=>e.id!==s),c("הערכה נמחקה"))}async persist(s,e,t){this.busy=!0,this.error="";try{if(w()){const a=await K({"ui.palettes":s});C(),Ws(a.settings["ui.palettes"])}else Ws(s);t?.(),this.flash(e)}catch(a){this.error=v(a)}finally{this.busy=!1}}previewStyle(s){try{return{...Ks(s,this.scheme),"--pv-alpha":String(s.schemes[this.scheme].glass.opacity.default)}}catch{return{}}}render(){if(!this.canEdit)return p;const s=this.draft,e=ds();if(!s)return n`<div class="row" data-palette-list>
        <span class="lbl">${c("ערכות מותאמות")}</span>
        <span class="btns">
          ${e.map(m=>n`<span class="btns" data-palette-custom=${m.id}>
              <sw-button variant="ghost" size="sm" data-palette-edit=${m.id} ?disabled=${this.busy} @click=${()=>this.startEdit(m)}>${m.name.he}</sw-button>
              <sw-button variant=${this.confirmDelete===m.id?"danger":"ghost"} size="sm" icon="trash" data-palette-delete=${m.id} ?disabled=${this.busy} ?iconOnly=${this.confirmDelete!==m.id} label=${c("מחיקת {name}",{name:m.name.he})} @click=${()=>void this.removeCustom(m.id)}>${this.confirmDelete===m.id?c("לאשר מחיקה"):p}</sw-button>
            </span>`)}
          <sw-button variant="primary" size="sm" icon="plus" data-palette-new ?disabled=${this.busy||e.length>=gs} @click=${()=>this.startNew()}>${c("ערכה חדשה")}</sw-button>
        </span>
        ${this.message?n`<span class="ok" role="status" data-palette-message>${this.message}</span>`:p}
        ${this.error?n`<span class="err" role="alert" data-palette-error>${this.error}</span>`:p}
      </div>`;const t=oe(s,{custom:!0}),a=!t.ok,r=t.ok?t.warning:"",d=this.scheme==="dark"&&Lt(s,"dark").accent.toLowerCase()!==s.schemes.dark.accent.toLowerCase(),h=ds().some(m=>m.id===s.id),g=s.schemes[this.scheme];return n`<div class="editor" data-palette-editor>
      <h4>${h?c("עריכת ערכה: {name}",{name:s.name.he}):c("ערכה חדשה")}</h4>
      <div class="fields">
        <input type="text" data-palette-name maxlength="40" placeholder=${c("שם הערכה")} aria-label=${c("שם הערכה")} .value=${s.name.he} @input=${m=>this.draft={...s,name:{...s.name,he:m.target.value}}} />
        ${h?p:n`<sw-field><select data-palette-base aria-label=${c("התחלה מערכה")} @change=${m=>this.rebase(m.target.value)}>
              <option value="">${c("התחל מ…")}</option>
              ${ks().map(m=>n`<option value=${m.id}>${m.name.he}</option>`)}
            </select></sw-field>`}
        <sw-segmented label=${c("מצב תצוגה")} value=${this.scheme} @change=${m=>this.scheme=m.detail.value}
          .options=${[{value:"light",label:c("בהיר"),attrs:{"data-palette-scheme":"light"}},{value:"dark",label:c("כהה"),attrs:{"data-palette-scheme":"dark"}}]}></sw-segmented>
      </div>
      <div class="grid" data-palette-colors>
        ${hi.map(([m,H])=>{const ws=De(g,m).toLowerCase();return n`<div class="ci" data-palette-key=${m}>
            <span class="cn">${H}</span>
            <span class="sw" role="group" aria-label=${c("צבעים מומלצים: {name}",{name:H})}>
              ${zt(m,this.scheme).map(z=>n`<button type="button" class="chip" data-palette-swatch=${`${m}:${z}`} aria-label=${`${H} ${z}`} aria-pressed=${ws===z?"true":"false"} style=${O({background:z})} @click=${()=>this.setColor(m,z)}></button>`)}
              <input type="color" data-palette-color=${m} aria-label=${`${H}: ${c("בחירה חופשית")}`} .value=${ws} @input=${z=>this.setColor(m,z.target.value)} />
            </span>
          </div>`})}
      </div>
      ${d?n`<div class="note" data-palette-lifted>${c("בכהה צבע הדגש מוּבהר אוטומטית, כך שיהיה בהיר מהצבע בתצוגה הבהירה.")}</div>`:p}
      ${a?n`<div class="err" role="alert" data-palette-invalid>${t.message}</div>`:p}
      ${r?n`<div class="warn" role="status" data-palette-warning>
            <span>${r}</span>
            <sw-button variant="ghost" size="sm" data-palette-autofix ?disabled=${this.busy} @click=${()=>this.autoFix()}>${c("תקן אוטומטית")}</sw-button>
          </div>`:p}
      ${this.message?n`<div class="ok" role="status" data-palette-message>${this.message}</div>`:p}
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
        <sw-button variant="primary" size="sm" icon="check" data-palette-save ?disabled=${this.busy||a||!s.name.he.trim()} @click=${()=>void this.save()}>${c("שמור ערכה")}</sw-button>
        ${h?n`<sw-button variant="ghost" size="sm" data-palette-save-as ?disabled=${this.busy||a||!s.name.he.trim()||ds().length>=gs} @click=${()=>void this.saveAs()}>${c("שמור כחדשה")}</sw-button>`:p}
        <sw-button variant="ghost" size="sm" data-palette-cancel ?disabled=${this.busy} @click=${()=>{this.draft=null,this.error=""}}>${c("ביטול")}</sw-button>
        ${this.error?n`<span class="err" role="alert" data-palette-error>${this.error}</span>`:p}
      </div>
    </div>`}};F.styles=[D`
    ${zs}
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
    ${yt}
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
    ${Ke}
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
    ${qe}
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
  `,Q];Z([xt({type:Boolean})],F.prototype,"canEdit",2);Z([l()],F.prototype,"draft",2);Z([l()],F.prototype,"scheme",2);Z([l()],F.prototype,"busy",2);Z([l()],F.prototype,"error",2);Z([l()],F.prototype,"confirmDelete",2);F=Z([R("system-palette-editor")],F);var bi=Object.defineProperty,wi=Object.getOwnPropertyDescriptor,G=(s,e,t,a)=>{for(var r=a>1?void 0:a?wi(e,t):e,d=s.length-1,h;d>=0;d--)(h=s[d])&&(r=(a?h(e,t,r):h(r))||r);return a&&r&&bi(e,t,r),r};const js="__follow";let P=class extends M{constructor(){super(...arguments),this.bubbleSkin=new X(this),this.target="own",this.draftInst=N(),this.own=le(),this.canEdit=!w(),this.busy=!1,this.toaster=new bs(this,{ms:2500}),this.error="",this.skin=de(),this.stops=[]}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.stops.push(_t(()=>{this.own=le(),this.dirtyInst||(this.draftInst=N()),this.requestUpdate()})),this.stops.push(Ie(()=>this.skin=de())),this.stops.push(Ne(()=>this.requestUpdate())),w()&&J().then(s=>{this.canEdit=s.can_edit,ce(s.settings["ui.look"]),Ws(s.settings["ui.palettes"]),this.draftInst=N()}).catch(()=>{})}disconnectedCallback(){for(const s of this.stops)s();super.disconnectedCallback()}get dirtyInst(){return!pe(this.draftInst,N())}get preview(){return this.target==="installation"?this.draftInst:{...N(),...this.own}}flash(s){this.toaster.show(s)}async saveInstallation(){this.busy=!0,this.error="";try{if(w()){const s=await K({"ui.look":this.draftInst});C(),ce(s.settings["ui.look"])}else Et(this.draftInst);this.draftInst=N(),this.flash(c("ברירת המחדל נשמרה"))}catch(s){this.error=v(s)}finally{this.busy=!1}}async setOwn(s,e){const t={...this.own};e===null?delete t[s]:t[s]=e,this.busy=!0,this.error="";try{await Ps(t),this.flash(c("ההעדפה נשמרה"))}catch(a){this.error=v(a)}finally{this.busy=!1}}setInst(s,e){this.draftInst={...this.draftInst,[s]:e},this.toaster.clear()}pickMaterial(s){if(this.target==="installation"){s!==null&&(this.draftInst={...this.draftInst,...he(this.draftInst,s)},this.toaster.clear());return}if(s===null){this.setOwn("material",null);return}const e={...N(),...this.own},t={...this.own,...he(e,s)};this.busy=!0,this.error="",Ps(t).then(()=>this.flash(c("ההעדפה נשמרה"))).catch(a=>this.error=v(a)).finally(()=>this.busy=!1)}pick(s,e){if(s==="material"){this.pickMaterial(e);return}this.target==="installation"?e!==null&&this.setInst(s,e):this.setOwn(s,e)}choiceRow(s){const e=cs[s],t=N()[s],a=this.target==="installation"?this.draftInst[s]:this.own[s]??null,r=this.busy||this.target==="installation"&&!this.canEdit;let d=a===null?c("לפי ההתקנה: {value}",{value:e.labelHe[String(t)]}):e.hintHe[String(a)];s==="performance"&&(a??t)==="auto"&&(d+=` · ${c("כרגע: {value}",{value:e.labelHe[Ot("auto")]})}`);const h=[...this.target==="own"?[{value:js,label:c("לפי ההתקנה"),attrs:{"data-look-follow":s}}]:[],...e.values.map(g=>({value:String(g),label:e.labelHe[String(g)],attrs:{"data-look-option":`${s}:${g}`}}))];return n`<div class="row" data-look-row=${s}>
      <span class="lbl">${e.nameHe}<span class="muted">${d}</span></span>
      <sw-segmented label=${e.nameHe} .options=${h} value=${a===null?js:String(a)} ?disabled=${r}
        @change=${g=>this.pick(s,g.detail.value===js?null:e.values.find(m=>String(m)===g.detail.value))}></sw-segmented>
    </div>`}rangeRow(s){const e=cs[s],t=N()[s],a=this.own[s],r=this.target==="own"&&a===void 0,d=this.target==="installation"?this.draftInst[s]:a??t,h=this.busy||this.target==="installation"&&!this.canEdit,g=s==="transparency"?Math.round(Ds()*100):0,m=s==="transparency"&&this.preview.transparency<g?` · ${c("בפועל {n}% (סף הניגודיות)",{n:g})}`:"",H=z=>{const ls=we(s,Number(z.target.value));ls!==null&&this.target==="installation"&&this.setInst(s,ls)},ws=z=>{const ls=we(s,Number(z.target.value));ls!==null&&this.target==="own"&&this.setOwn(s,ls)};return n`<div class="row" data-look-row=${s}>
      <span class="lbl">${e.nameHe}<span class="muted">${r?c("לפי ההתקנה: {value}",{value:`${t}%`}):`${d}%`}${m}</span></span>
      <span class="range">
        ${this.target==="own"?n`<button type="button" data-look-follow=${s} aria-pressed=${r?"true":"false"} ?disabled=${h} @click=${()=>void this.setOwn(s,null)}>${c("לפי ההתקנה")}</button>`:p}
        <input type="range" data-look-range=${s} min=${e.range[0]} max=${e.range[1]} step=${e.step} .value=${String(d)} ?disabled=${h} aria-label=${e.nameHe} aria-valuetext=${`${d}%`} @input=${H} @change=${ws} />
        <output>${d}%</output>
      </span>
    </div>`}previewStyle(s){const e=es(s.palette),t=e?e.schemes[Ms()].glass.opacity.min:0,a=ue(s,Math.max(t,Ds()<=s.transparency/100?0:Ds()));return{...Tt[s.density],...Ct[s.radius],...this.paletteStyle(s.palette),...a.style}}paletteStyle(s){const e=Ms(),t=es(s);if(t)return Ks(t,e);const a=Vs("bubble"),r={};for(const d of Object.keys(Ks(ks()[0],e))){const h=a[d]?.[e];h&&(r[d]=h)}return r}swatch(s){const e=Ms(),t=es(s);if(t){const r=t.schemes[e];return[r.bg,r.surface,r.accent,r.text]}const a=Vs("bubble");return["--sw-bg","--sw-surface","--sw-accent","--sw-text"].map(r=>a[r][e])}paletteRow(){if(this.target!=="installation"||!this.canEdit)return p;const s=cs.palette,e=this.draftInst.palette,t=this.busy,a=d=>d==="default"?s.labelHe.default:es(d)?.name.he??s.labelHe.default,r=["default",...ks().map(d=>d.id)];return n`<div class="row" data-look-row="palette">
      <span class="lbl">${s.nameHe}<span class="muted">${a(e)}</span></span>
      <span class="pal" role="group" aria-label=${s.nameHe}>
        ${r.map(d=>n`<button type="button" data-look-option=${`palette:${d}`} aria-pressed=${e===d?"true":"false"} ?disabled=${t} @click=${()=>this.pick("palette",d)}>
            <span class="dots" aria-hidden="true">${this.swatch(d).map(h=>n`<i style=${O({background:h})}></i>`)}</span>${a(d)}
          </button>`)}
      </span>
    </div>
    <system-palette-editor .canEdit=${this.canEdit}></system-palette-editor>`}render(){const s=this.preview,e=ue(s).attrs,t=!this.canEdit||this.busy;return n`<sw-card heading=${c("מראה")} subheading=${c("צפיפות, משטח, חלונות קופצים, פינות, אטימות, גודל, יעד לחיצה, חומר, עומק וגוון מצב - לכל ההתקנה ולעצמי")} data-look-card>
      <div class="row">
        <span class="lbl">${c("למי")}<span class="muted">${this.target==="own"?c("ההעדפה שלי: כל שינוי נשמר מיד"):c("ברירת המחדל של ההתקנה: נשמרת בכפתור")}</span></span>
        <sw-segmented label=${c("למי")} value=${this.target} @change=${a=>this.target=a.detail.value}
          .options=${[{value:"own",label:c("ההעדפה שלי"),attrs:{"data-look-target":"own"}},{value:"installation",label:c("ברירת המחדל של ההתקנה"),attrs:{"data-look-target":"installation"}}]}></sw-segmented>
      </div>
      ${this.skin!=="bubble"?n`<div class="row"><span class="note skinnote" data-look-skin-note><sw-icon name="info" size=${14}></sw-icon>${c("הסגנון הנוכחי הוא {skin}; האפשרויות כאן מצוירות על ידי סגנון Bubble.",{skin:this.skin})}</span></div>`:p}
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
      ${this.target==="installation"&&this.canEdit?n`<h4 class="group">${c("צבעים")}</h4>`:p}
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
            <span class="t">${cs.popup.labelHe[s.popup]}</span>
            <span class="s">${cs.popup.hintHe[s.popup]}</span>
            <sw-pill variant="plain" icon="home" label=${c("סלון")} state=${c("{n} דולקים",{n:3})} .hue=${2} .density=${s.density} .surface=${s.surface} tabindex="-1"></sw-pill>
            <button type="button" class="pv-btn" tabindex="-1" aria-hidden="true">${c("אישור")}</button>
          </div>
        </div>
      </div>
      <div class="foot">
        ${this.target==="installation"?n`<sw-button variant="primary" size="sm" icon="check" data-look-save ?disabled=${t||!this.dirtyInst} @click=${()=>void this.saveInstallation()}>${c("שמור")}</sw-button>
              <sw-button variant="ghost" size="sm" data-look-reset ?disabled=${t||pe(this.draftInst,be)} @click=${()=>{this.draftInst={...be}}}>${c("ערכי המוצר")}</sw-button>
              ${!this.canEdit&&w()?n`<span class="note">${c("שינוי ברירת המחדל דורש הרשאת מנהל מערכת.")}</span>`:p}`:n`<sw-button variant="ghost" size="sm" data-look-clear-own ?disabled=${this.busy||!Object.keys(this.own).length} @click=${()=>void Ps({}).then(()=>this.flash(c("ההעדפה נמחקה"))).catch(a=>this.error=v(a))}>${c("לפי ההתקנה בכל האפשרויות")}</sw-button>`}
        ${this.message?n`<span class="ok" role="status" data-look-message>${this.message}</span>`:p}
        ${this.error?n`<span class="err" role="alert">${this.error}</span>`:p}
      </div>
    </sw-card>`}};P.styles=[D`
    ${zs}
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
    ${Ke}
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
    ${qe}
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
    ${We}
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
  `,Q];G([l()],P.prototype,"target",2);G([l()],P.prototype,"draftInst",2);G([l()],P.prototype,"own",2);G([l()],P.prototype,"canEdit",2);G([l()],P.prototype,"busy",2);G([l()],P.prototype,"error",2);G([l()],P.prototype,"skin",2);P=G([R("system-look")],P);var mi=Object.defineProperty,gi=Object.getOwnPropertyDescriptor,ns=(s,e,t,a)=>{for(var r=a>1?void 0:a?gi(e,t):e,d=s.length-1,h;d>=0;d--)(h=s[d])&&(r=(a?h(e,t,r):h(r))||r);return a&&r&&mi(e,t,r),r};const vi=["structure","control_images","layout_editor","wall_arrange","settings_writes","permissions"];let V=class extends M{constructor(){super(...arguments),this.bubbleSkin=new X(this),this.draft={...vs()},this.canEdit=!1,this.busy=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),this.stop=At(()=>{this.dirty||(this.draft={...vs()})}),w()&&J().then(s=>{this.canEdit=s.can_edit,me(s.settings["ui.mobile"]),this.draft={...vs()}}).catch(()=>{})}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}get dirty(){const s=vs();return Object.keys(Pt).some(e=>this.draft[e]!==s[e])}set(s,e){this.draft={...this.draft,[s]:e},this.message=""}async save(){this.busy=!0,this.error="";try{const s=await K({"ui.mobile":this.draft});C(),me(s.settings["ui.mobile"]),this.draft=Dt(s.settings["ui.mobile"]),this.message=c("האפשרויות נשמרו"),setTimeout(()=>this.message="",2500)}catch(s){this.error=v(s)}finally{this.busy=!1}}row(s,e,t,a){return n`<div class="row" data-mobile-option=${s}><span class="lbl">${t}</span>
      <sw-toggle ?checked=${this.draft[e]} ?disabled=${!a||this.busy} label=${t} labelHidden data-mobile-toggle=${s} @change=${r=>this.set(e,r.detail.checked)}></sw-toggle></div>`}render(){const s=this.canEdit&&w();return n`<sw-card heading=${c("אפשרויות נייד")} subheading=${c("חלות רק במסך צר (עד 768 פיקסלים); ההרשאות אינן משתנות")} data-mobile-options>
      ${this.row("menu_one_row","menu_one_row",Mt,s)}
      ${vi.map(e=>this.row(e,`hide_${e}`,Rt[e],s))}
      ${s?n`<div class="foot">
            <sw-button variant="primary" size="sm" icon="check" data-mobile-save ?disabled=${!this.dirty||this.busy} @click=${()=>void this.save()}>${c("שמור")}</sw-button>
            ${this.message?n`<span class="ok" role="status" data-mobile-message>${this.message}</span>`:p}
            ${this.error?n`<span class="err" role="alert">${this.error}</span>`:p}
          </div>`:p}
    </sw-card>`}};V.styles=[D`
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
  `,Q];ns([l()],V.prototype,"draft",2);ns([l()],V.prototype,"canEdit",2);ns([l()],V.prototype,"busy",2);ns([l()],V.prototype,"message",2);ns([l()],V.prototype,"error",2);V=ns([R("system-mobile-options")],V);var fi=Object.defineProperty,$i=Object.getOwnPropertyDescriptor,os=(s,e,t,a)=>{for(var r=a>1?void 0:a?$i(e,t):e,d=s.length-1,h;d>=0;d--)(h=s[d])&&(r=(a?h(e,t,r):h(r))||r);return a&&r&&fi(e,t,r),r};const yi={light:"colLight",temp:"colTemp",presence:"colPresence",cameras:"colCameras",doors:"colDoors",alerts:"colAlerts",fire:"colFire"},Ge=[{title:"grpFloors",opts:[{key:"desktop_place",kind:"enum",label:"optDesktopPlace",options:[["left","optDesktopLeft"],["right","optDesktopRight"],["off","optDesktopOff"]]},{key:"phone_place",kind:"enum",label:"optPhonePlace",options:[["side","optPhoneSide"],["card","optPhoneCard"],["sheet","optPhoneSheet"]]},{key:"many",kind:"enum",label:"optMany",options:[["steps","optManySteps"],["scroll","optManyScroll"],["near","optManyNear"]]},{key:"links",kind:"enum",label:"optLinks",options:[["fold","optLinksFold"],["full","optLinksFull"],["hide","optLinksHide"]]},{key:"click",kind:"enum",label:"optClick",options:[["select","optClickSelect"],["open","optClickOpen"]]},{key:"shafts",kind:"bool",label:"optShafts"},{key:"animate",kind:"bool",label:"optAnimate"},{key:"temp_threshold",kind:"enum",label:"optThreshold",options:Ht.map(s=>[s,`${s}°`])}]},{title:"grpSyn",opts:[{key:"syn_tab",kind:"bool",label:"optSynTab"},{key:"syn_columns",kind:"enum",label:"optSynColumns",options:[["all","optSynAll"],["few","optSynFew"],["custom","optSynCustom"]]},{key:"syn_hide_empty",kind:"bool",label:"optSynHideEmpty",hint:"optSynHideEmptyHint"},{key:"syn_switches",kind:"enum",label:"optSynSwitches",options:[["typed","optSynSwitchesTyped"],["all","optSynSwitchesAll"]],hint:"optSynSwitchesHint"},{key:"syn_phone_view",kind:"enum",label:"optSynPhoneView",options:[["table","optSynPhoneTable"],["cards","optSynPhoneCards"],["section","optSynPhoneSection"]],hint:"optSynPhoneViewHint"},{key:"syn_phone_light",kind:"enum",label:"optSynPhoneLight",options:[["bar","optSynPhoneLightBar"],["segments","optSynPhoneLightSegments"],["number","optSynPhoneLightNumber"]],hint:"optSynPhoneLightHint"},{key:"syn_phone_summary",kind:"enum",label:"optSynPhoneSummary",options:[["button","optSynPhoneSummaryButton"],["line","optSynPhoneSummaryLine"],["off","optSynPhoneSummaryOff"]],hint:"optSynPhoneSummaryHint"},{key:"syn_events",kind:"bool",label:"optSynEvents"},{key:"wall",kind:"bool",label:"optWall"}]},{title:"grpFire",opts:[{key:"fire_ui",kind:"bool",label:"optFireUi",hint:"optFireUiHint"},{key:"fire_column",kind:"enum",label:"optFireColumn",options:[["hidden","optFireHidden"],["dashed","optFireDashed"]]},{key:"ack",kind:"enum",label:"optAck",options:[["hold","optAckHold"],["confirm","optAckConfirm"],["tap","optAckTap"]]},{key:"ack_who",kind:"enum",label:"optAckWho",options:[["separate","optAckWhoSeparate"],["viewers","optAckWhoViewers"],["admin","optAckWhoAdmin"]]},{key:"alarm_bar",kind:"enum",label:"optAlarmBar",options:[["everywhere","optBarEverywhere"],["home","optBarHome"]]}]}],xi=s=>s in Ye?f(s):String(s),Ye={};for(const s of Ge)for(const e of s.opts)if(e.kind==="enum")for(const[,t]of e.options)typeof t=="string"&&t.startsWith("opt")&&(Ye[t]=!0);let W=class extends M{constructor(){super(...arguments),this.bubbleSkin=new X(this),this.draft={...ss()},this.canEdit=!1,this.busy=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),this.stop=It(()=>{this.dirty||(this.draft={...ss()})}),w()&&J().then(s=>{this.canEdit=s.can_edit,ge(s.settings["ui.xs"]),this.draft={...ss()}}).catch(()=>{})}firstUpdated(){Fe().params.get("focus")==="xs"&&requestAnimationFrame(()=>this.scrollIntoView({block:"start"}))}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}get dirty(){const s=ss();return Object.keys(Rs).some(e=>JSON.stringify(this.draft[e])!==JSON.stringify(s[e]))}set(s,e){this.draft=Nt({...this.draft,[s]:e}),this.message=""}async save(){this.busy=!0,this.error="";try{const s=await K({"ui.xs":{...this.draft}});C(),ge(s.settings["ui.xs"]),Ft(ss().syn_tab),this.draft={...ss()},this.message=f("setSaved"),setTimeout(()=>this.message="",2500)}catch(s){this.error=v(s)}finally{this.busy=!1}}renderCustom(s){if(this.draft.syn_columns!=="custom")return p;const e=new Set(this.draft.syn_custom),t=(a,r)=>this.set("syn_custom",ve.filter(d=>d===a?r:e.has(d)));return n`<div class="row custom" data-xs-option="syn_custom"><span class="lbl">${f("optSynCustomPick")}<small>${f("optSynCustomHint")}</small>${e.size?p:n`<small class="warn" data-xs-custom-none>${f("optSynCustomNone")}</small>`}</span>
      <div class="cbs" role="group" aria-label=${f("optSynCustomPick")}>${ve.map(a=>n`<label class="cb"><input type="checkbox" data-xs-col=${a} .checked=${e.has(a)} ?disabled=${!s||this.busy} @change=${r=>t(a,r.target.checked)} /><span>${f(yi[a])}</span></label>`)}</div></div>`}renderOpt(s,e){return s.key==="syn_columns"?n`${this.renderEnumOrBool(s,e)}${this.renderCustom(e)}`:this.renderEnumOrBool(s,e)}renderEnumOrBool(s,e){const t=this.draft[s.key],a=Rs[s.key];return s.kind==="bool"?n`<div class="row" data-xs-option=${s.key}><span class="lbl">${f(s.label)}${a===!0?n` <small>${f("setDefault")}</small>`:p}${s.hint?n`<small>${f(s.hint)}</small>`:p}</span>
        <sw-toggle ?checked=${t===!0} ?disabled=${!e||this.busy} label=${f(s.label)} labelHidden data-xs-toggle=${s.key} @change=${r=>this.set(s.key,r.detail.checked)}></sw-toggle></div>`:n`<div class="row" data-xs-option=${s.key}><span class="lbl">${f(s.label)}${s.hint?n`<small>${f(s.hint)}</small>`:p}</span>
      <sw-field><select data-xs-select=${s.key} aria-label=${f(s.label)} ?disabled=${!e||this.busy} @change=${r=>{const d=r.target.value;this.set(s.key,typeof a=="number"?Number(d):d)}}>
        ${s.options.map(([r,d])=>n`<option value=${String(r)} ?selected=${t===r}>${xi(d)}${r===a?` ${f("setDefault")}`:""}</option>`)}
      </select></sw-field></div>`}render(){const s=this.canEdit&&w();return n`<sw-card heading=${f("setTitle")} subheading=${f("setSub")} data-xs-options>
      ${Ge.map(e=>n`<h4>${f(e.title)}</h4>${e.opts.map(t=>this.renderOpt(t,s))}`)}
      ${s?n`<div class="foot">
            <sw-button variant="primary" size="sm" icon="check" data-xs-save ?disabled=${!this.dirty||this.busy} @click=${()=>void this.save()}>${f("setSave")}</sw-button>
            <sw-button variant="ghost" size="sm" data-xs-reset ?disabled=${this.busy} @click=${()=>this.draft={...Rs}}>${f("setReset")}</sw-button>
            ${this.message?n`<span class="ok" role="status" data-xs-message>${this.message}</span>`:p}
            ${this.error?n`<span class="err" role="alert">${this.error}</span>`:p}
          </div>`:n`<div class="note">${f("cantEdit")}</div>`}
    </sw-card>`}};W.styles=[D`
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
    ${Bt}
    .note { color: var(--sw-text-3); font-size: var(--sw-fs-xs); margin-block-start: 8px; }
    .row.custom { align-items: flex-start; flex-wrap: wrap; }
    .row .lbl small.warn { color: var(--sw-warning-text, var(--sw-text-2)); }
    .cbs { display: flex; flex-wrap: wrap; gap: 4px 14px; max-inline-size: 60%; justify-content: flex-end; }
    .cb { display: inline-flex; align-items: center; gap: 6px; min-block-size: 36px; cursor: pointer; font-size: var(--sw-fs-sm); color: var(--sw-text); }
    .cb input { inline-size: 18px; block-size: 18px; margin: 0; accent-color: var(--sw-accent); cursor: pointer; }
    .cb input:disabled, .cb input:disabled + span { cursor: default; opacity: var(--sw-disabled-opacity, 0.6); }
    @media (max-width: 767px) { .cbs { max-inline-size: 100%; justify-content: flex-start; } }
  `,Q];os([l()],W.prototype,"draft",2);os([l()],W.prototype,"canEdit",2);os([l()],W.prototype,"busy",2);os([l()],W.prototype,"message",2);os([l()],W.prototype,"error",2);W=os([R("system-xs-options")],W);const Me=()=>Ys("brand"),ki=(s,e)=>jt("brand",{changes:s,was:e});function Si(s,e){const t=new FormData;return t.append("file",e,e.name),Ls(rs`brand/company-logo/${s}`,t)}const Li=s=>je(rs`brand/company-logo/${s}`),zi=()=>Ys("brand/white-label"),_i=s=>Ut("brand/white-label",s);function Ei(s,e){const t=new FormData;return t.append("file",e,e.name),Ls(rs`brand/white-label/logo/${s}`,t)}const Oi=s=>je(rs`brand/white-label/logo/${s}`);function Ci(s){const e=new FormData;return e.append("file",s,s.name),Ls("brand/white-label/pack",e)}async function Ti(){const s=await Vt("brand/white-label/pack");if(!s.ok)throw new Error(`pack ${s.status}`);Wt(await s.blob(),"smplwise-brand-pack.zip")}var Ai=Object.defineProperty,Pi=Object.getOwnPropertyDescriptor,E=(s,e,t,a)=>{for(var r=a>1?void 0:a?Pi(e,t):e,d=s.length-1,h;d>=0;d--)(h=s[d])&&(r=(a?h(e,t,r):h(r))||r);return a&&r&&Ai(e,t,r),r};const Di="image/png,image/svg+xml,image/webp,image/jpeg,.png,.svg,.webp,.jpg,.jpeg",Xe={size:"logo_size",logoSide:"logo_side",companySize:"company_logo_size",darkMode:"dark_mode",companyName:"company_name",kind:"company_kind",projectName:"project_name",titlePrefix:"title_prefix",titleMode:"title_mode"},Us=Object.fromEntries(Object.keys(Xe).map(s=>[s,{of:[s]}])),Re=s=>Object.fromEntries(Object.entries(s).map(([e,t])=>[Xe[e],t])),ys=s=>({size:s.size,logoSide:s.logoSide,companySize:s.companySize,darkMode:s.darkMode,companyName:s.companyName,kind:s.kind,projectName:s.projectName,titlePrefix:s.titlePrefix,titleMode:s.titleMode});let S=class extends M{constructor(){super(...arguments),this.tab="look",this.canEdit=!w(),this.saved=us(),this.form=new Xa(Us,ys(us())),this.stale=!1,this.files={light:null,dark:null},this.busy=null,this.toaster=new bs(this,{ms:2500}),this.error="",this.warnings=[],this.dragOver=null,this.uploadName={}}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),w()&&(this.canEdit=Ue("system.configure"),Me().then(s=>this.adopt(s)).catch(()=>{}))}adopt(s){this.files=s.files,s.company&&(this.saved=fs(s,this.saved),ts(s),Ce(this.form,ys(this.saved)),this.requestUpdate())}get draft(){return this.form.draft}set(s,e){this.form.set({[s]:e}),this.stale=!1,this.requestUpdate()}meanwhile(){const s=this.form;if(!s.theirs.length&&!s.both.length&&!this.stale)return p;const e={size:"brandLogos.sizeLabel",logoSide:"brandLogos.sideLabel",companySize:"brandLogos.companySizeLabel",darkMode:"brandLogos.darkLabel",companyName:"brandLogos.nameLabel",kind:"brandLogos.kindLabel",projectName:"brandLogos.projectLabel",titlePrefix:"brandLogos.prefixLabel",titleMode:"brandLogos.modeLabel"},t={size:"size",logoSide:"side",darkMode:"mode",kind:"kind",titleMode:"tmode"};return Ya(s,{label:r=>o(e[r]),value:(r,d)=>r==="companySize"?o(d.companySize==="same"?"brandLogos.csize_same":`brandLogos.size_${d.companySize}`):t[r]?o(`brandLogos.${t[r]}_${d[r]}`):d[r],disabled:this.busy==="save",refused:this.stale,chosen:()=>this.requestUpdate()})}get previewState(){return{companyName:this.draft.companyName,size:this.draft.size,companySize:this.draft.companySize,darkMode:this.draft.darkMode,files:this.saved.files}}async save(){const s=this.form;if(!s.ready||this.busy==="save")return;const[e,t]=[s.draft,s.changed];this.busy="save",this.stale=!1,this.error="";try{if(w()){const a=await ki(Re(Oe(Us,t,e)),Re(Oe(Us,t,s.base)));s.saved(e,ys(fs(a,this.saved))),this.adopt(a)}else this.saved={...this.saved,...this.draft},ts({company:{name:this.saved.companyName,kind:this.saved.kind,logo:this.saved.files,logo_file:this.saved.files},size:this.saved.size,logo_side:this.saved.logoSide,company_logo_size:this.saved.companySize,dark_mode:this.saved.darkMode,title:{prefix:this.saved.titlePrefix,mode:this.saved.titleMode},project:{name:this.saved.projectName}}),s.saved(e,e);this.flash(o("brandLogos.saved"))}catch(a){const r=w()&&a instanceof Kt&&a.code==="changed_meanwhile"?await Me().catch(()=>null):null;r?(this.adopt(r),this.stale=!0):this.error=v(a)}finally{this.busy=null}}flash(s){this.toaster.show(s)}async onFile(s,e){if(!(!e||!this.canEdit)){this.busy=s,this.error="",this.warnings=[],this.uploadName={...this.uploadName,[s]:e.name};try{const t=await Si(s,e);this.files=t.files,ts(t.view),this.saved=fs(t.view,this.saved),Ce(this.form,ys(this.saved)),this.warnings=t.warnings.map(a=>a.message),this.flash(o("brandLogos.uploaded"))}catch(t){this.error=v(t)}finally{this.busy=null}}}async onRemove(s){if(this.canEdit){this.busy=s,this.error="";try{const e=await Li(s);this.files=e.files,ts(e),this.saved=fs(e,this.saved),this.flash(o("brandLogos.removed"))}catch(e){this.error=v(e)}finally{this.busy=null}}}onTabKey(s){const t=["files","look","title","preview"].filter(h=>this.renderRoot.querySelector(`[data-logo-tab="${h}"]`)?.offsetParent!==null),a=t.indexOf(this.tab),r=getComputedStyle(this).direction==="rtl";let d;if(s.key==="Home")d=0;else if(s.key==="End")d=t.length-1;else if(s.key==="ArrowLeft")d=r?a+1:a-1;else if(s.key==="ArrowRight")d=r?a-1:a+1;else return;s.preventDefault(),this.tab=t[(d+t.length)%t.length],this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-logo-tab="${this.tab}"]`)?.focus())}pickFile(s){this.renderRoot.querySelector(`input[data-file="${s}"]`)?.click()}renderFileBox(s){const e=this.files[s],t=s==="dark",a=o(t?"brandLogos.darkTitle":"brandLogos.lightTitle"),r=this.busy===s,d=this.saved.files[s];return n`<div class="lbox" data-logo-box=${s}>
      <div class="lt"><b>${a}</b>${t?n`<span class="chip">${o("brandLogos.optional")}</span>`:p}<span class="sp"></span>
        ${this.canEdit&&e?n`<span class="acts"><sw-button size="sm" icon="refresh" ?disabled=${r} data-logo-replace=${s} @click=${()=>this.pickFile(s)}>${o("brandLogos.replace")}</sw-button>
              <sw-button size="sm" variant="danger" icon="trash" ?disabled=${r} data-logo-remove=${s} @click=${()=>void this.onRemove(s)}>${o("brandLogos.remove")}</sw-button></span>`:p}</div>
      <span class="muted">${o(t?"brandLogos.darkRules":"brandLogos.rules")}</span>
      ${e&&d?n`<div class=${`tile ${t?"dark":"light"}`} data-logo-preview=${s}>
              <sw-brand kind="company" .h=${48} .maxw=${220} scheme=${t?"dark":"light"} .previewMode=${t?"file":"plate"} .previewState=${{files:t?{light:null,dark:d}:{light:d,dark:null},companyName:this.draft.companyName,companySize:"same"}} .previewSize=${"m"}></sw-brand>
            </div>
            <div class="meta"><span class="ltr">${e.mime==="image/svg+xml"?"SVG":"PNG"} · ${Math.max(1,Math.round(e.bytes/1024))} KB · ${e.width}×${e.height}</span>${e.uploaded_by?n`<span>· ${o("brandLogos.uploadedBy")} ${e.uploaded_by}</span>`:p}</div>`:n`<div class=${`drop ${this.dragOver===s?"over":""}`} data-logo-drop=${s} tabindex=${this.canEdit?0:-1}
            @dragover=${h=>{this.canEdit&&(h.preventDefault(),this.dragOver=s)}}
            @dragleave=${()=>this.dragOver=null}
            @drop=${h=>{h.preventDefault(),this.dragOver=null,this.onFile(s,h.dataTransfer?.files?.[0])}}
            @keydown=${h=>{this.canEdit&&(h.key==="Enter"||h.key===" ")&&(h.preventDefault(),this.pickFile(s))}}>
            ${r?n`<span>${o("brandLogos.uploading")} ${this.uploadName[s]??""}</span>`:n`<sw-icon name="upload" size=${22}></sw-icon><span>${o(t?"brandLogos.dropDark":"brandLogos.dropHere")}</span>
                  ${this.canEdit?n`<sw-button size="sm" data-logo-choose=${s} @click=${()=>this.pickFile(s)}>${o("brandLogos.choose")}</sw-button>`:p}`}
          </div>`}
      <input type="file" accept=${Di} data-file=${s} @change=${h=>{const g=h.target;this.onFile(s,g.files?.[0]),g.value=""}} />
    </div>`}renderFiles(){return n`<div class="g2">${this.renderFileBox("light")}${this.renderFileBox("dark")}</div>
      ${this.warnings.map(s=>n`<span class="warn" role="status" data-logo-warning><sw-icon name="warning" size=${14}></sw-icon>${s}</span>`)}`}renderLook(){const s=this.draft,e=Qs[s.size],t=Qs[s.companySize==="same"?s.size:s.companySize],a=s.darkMode==="file"&&!this.saved.files.dark;return n`<div class="fld"><span class="lbl">${o("brandLogos.sizeLabel")}<span class="muted">${o("brandLogos.sizeHint")}</span></span>
        <div class="ctlrow">
          <sw-segmented label=${o("brandLogos.sizeLabel")} data-logo-size value=${s.size} ?disabled=${!this.canEdit}
            .options=${qt.map(r=>({value:r,label:o(`brandLogos.size_${r}`),attrs:{"data-size":r}}))}
            @change=${r=>this.set("size",r.detail.value)}></sw-segmented>
          <span class="muted ltr px" data-logo-size-px>${Math.round(36*e)}px · ${Math.round(28*e)}px</span>
        </div></div>
      <div class="fld"><span class="lbl">${o("brandLogos.companySizeLabel")}<span class="muted">${o("brandLogos.companySizeHint")}</span></span>
        <div class="ctlrow">
          <sw-segmented label=${o("brandLogos.companySizeLabel")} data-logo-company-size value=${s.companySize} ?disabled=${!this.canEdit}
            .options=${Gt.map(r=>({value:r,label:o(r==="same"?"brandLogos.csize_same":`brandLogos.size_${r}`),attrs:{"data-company-size":r}}))}
            @change=${r=>this.set("companySize",r.detail.value)}></sw-segmented>
          <span class="muted ltr px" data-logo-company-size-px>${Math.round(34*t)}px</span>
        </div></div>
      <div class="fld"><span class="lbl">${o("brandLogos.sideLabel")}<span class="muted">${o("brandLogos.sideHint")}</span></span>
        <sw-segmented label=${o("brandLogos.sideLabel")} data-logo-side value=${s.logoSide} ?disabled=${!this.canEdit}
            .options=${Yt.map(r=>({value:r,label:o(`brandLogos.side_${r}`),attrs:{"data-side":r}}))}
            @change=${r=>this.set("logoSide",r.detail.value)}></sw-segmented></div>
      <div class="fld"><span class="lbl">${o("brandLogos.darkLabel")}<span class="muted">${o("brandLogos.darkHint")}</span></span>
        <div class="opts" role="group" aria-label=${o("brandLogos.darkLabel")} data-logo-darkmode>
          ${Xt.map(r=>n`<button type="button" class="opt" aria-pressed=${s.darkMode===r?"true":"false"} data-dark-mode=${r} ?disabled=${!this.canEdit} @click=${()=>this.set("darkMode",r)}>
            <span class="tile dark"><sw-brand kind="company" .h=${26} .maxw=${150} scheme="dark" .previewMode=${r} .previewSize=${"m"} .previewState=${{files:this.saved.files,companyName:s.companyName,companySize:"same"}}></sw-brand></span>
            <b>${o(`brandLogos.mode_${r}`)}${r==="invert"?n`<span class="chip ok">${o("brandLogos.recommended")}</span>`:p}</b>
            <span class="d">${o(`brandLogos.mode_${r}_d`)}</span></button>`)}
        </div>
        ${a?n`<span class="warn" role="status" data-logo-nodark><sw-icon name="warning" size=${14}></sw-icon>${o("brandLogos.noDarkFile")}<sw-button size="sm" variant="ghost" @click=${()=>this.tab="files"}>${o("brandLogos.toUpload")}</sw-button></span>`:p}
      </div>`}renderTitle(){const s=this.draft;return n`<div class="g2">
        <label class="fld"><span class="lbl">${o("brandLogos.nameLabel")}<span class="muted">${o("brandLogos.nameHint")}</span></span>
          <input class="inp" maxlength="60" data-brand-name .value=${s.companyName} ?disabled=${!this.canEdit} @input=${e=>this.set("companyName",e.target.value)} /></label>
        <div class="fld"><span class="lbl">${o("brandLogos.kindLabel")}</span>
          <sw-segmented label=${o("brandLogos.kindLabel")} value=${s.kind} ?disabled=${!this.canEdit}
            .options=${Jt.map(e=>({value:e,label:o(`brandLogos.kind_${e}`),attrs:{"data-kind":e}}))}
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
            .options=${Qt.map(e=>({value:e,label:o(`brandLogos.tmode_${e}`),attrs:{"data-title-mode":e}}))}
            @change=${e=>this.set("titleMode",e.detail.value)}></sw-segmented></div>
      ${this.renderTabDemo()}`}renderTabDemo(){const s=this.draft;return n`<div class="tabdemo"><div class="ctab"><sw-brand kind="product" mark decorative .h=${14}></sw-brand><span class="ttl" data-brand-title>${Zt(s.titlePrefix,s.titleMode,s.companyName,s.projectName)}</span></div><small>${o("brandLogos.tabDemo")}</small></div>`}renderMini(s){const e=s==="light"?"l":"d",t=n`<sw-brand kind="company" .h=${20} .maxw=${64} scheme=${s} decorative .previewMode=${this.draft.darkMode} .previewSize=${this.draft.size} .previewState=${this.previewState}></sw-brand>`,a=this.draft.logoSide==="start";return n`<div><div class=${`mini ${e}`} data-logo-mini=${s}><div class="bar" data-side=${this.draft.logoSide}>
        ${a?n`${t}<i class="ttl"></i><span class="sp"></span>`:n`<i class="ttl"></i><span class="sp"></span>${t}`}
        <span class="pill"></span><sw-brand kind="product" .h=${18} scheme=${s} decorative .previewSize=${this.draft.size}></sw-brand></div>
        <div class="body"><i></i><i></i><i></i></div></div>
      <span class="cap">${o(s==="light"?"brandLogos.previewLightCap":"brandLogos.previewDarkCap")}</span></div>`}render(){const s=[["files","brandLogos.tabFiles"],["look","brandLogos.tabLook"],["title","brandLogos.tabTitle"],["preview","brandLogos.tabPreview"]];return n`<sw-card data-brand-logos-card>
      <div class="bcard">
        <div class="top"><div><div class="bhead">${o("brandLogos.heading")}</div>
          <div class="muted">${o("brandLogos.subheading")}</div></div>
          <span class="grow"></span>${this.canEdit?p:n`<span class="msg" data-logo-readonly><sw-icon name="lock" size=${13}></sw-icon>${o("brandLogos.readOnly")}</span>`}</div>
        <div class="tabs" role="tablist" aria-label=${o("brandLogos.tabs")} @keydown=${e=>this.onTabKey(e)}>
          ${s.map(([e,t])=>n`<button type="button" role="tab" id=${`blt-${e}`} aria-controls=${`blp-${e}`} tabindex=${this.tab===e?0:-1} class=${e==="preview"?"ptab":""} aria-selected=${this.tab===e?"true":"false"} data-logo-tab=${e} @click=${()=>this.tab=e}>${o(t)}</button>`)}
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
        ${this.canEdit?this.meanwhile():p}
        <div class="foot">
          ${this.canEdit?n`<sw-button variant="primary" size="sm" icon="check" data-logo-save ?disabled=${!this.form.ready||this.busy==="save"} @click=${()=>void this.save()}>${o("brandLogos.save")}</sw-button>`:p}
          ${this.canEdit&&this.form.changed.length&&!this.message&&!this.error?n`<span class="msg warn" role="status" data-logo-dirty>${o("brandLogos.unsaved")}</span>`:p}
          ${this.message?n`<span class="msg ok" role="status" data-logo-message><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:p}
          ${this.error?n`<span class="msg err" role="alert" data-logo-error><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:p}
          <span class="grow"></span><span class="muted">${o("brandLogos.stays")}</span>
        </div>
      </div>
    </sw-card>`}};S.styles=[_s,D`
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
  `];E([l()],S.prototype,"tab",2);E([l()],S.prototype,"canEdit",2);E([l()],S.prototype,"saved",2);E([l()],S.prototype,"stale",2);E([l()],S.prototype,"files",2);E([l()],S.prototype,"busy",2);E([l()],S.prototype,"error",2);E([l()],S.prototype,"warnings",2);E([l()],S.prototype,"dragOver",2);E([l()],S.prototype,"uploadName",2);S=E([R("system-brand-logos")],S);var Mi=Object.defineProperty,Ri=Object.getOwnPropertyDescriptor,L=(s,e,t,a)=>{for(var r=a>1?void 0:a?Ri(e,t):e,d=s.length-1,h;d>=0;d--)(h=s[d])&&(r=(a?h(e,t,r):h(r))||r);return a&&r&&Mi(e,t,r),r};const Bi="image/png,image/svg+xml,image/webp,image/jpeg,.png,.svg,.webp,.jpg,.jpeg",Hi="application/zip,.zip",Ii=Object.keys(Ss),xs=s=>({enabled:s.enabled,name:s.name,contact:s.contact,accent:s.accent,placement:s.placement,screens:s.screens});let k=class extends M{constructor(){super(...arguments),this.tab="profile",this.allowed=!w(),this.canEdit=!w(),this.loadError="",this.loading=!1,this.saved=us().wl,this.draft=xs(us().wl),this.files={light:null,dark:null},this.busy=null,this.toaster=new bs(this,{ms:2500}),this.error="",this.warnings=[]}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),w()&&(this.allowed=Ue("system.configure"),this.load())}async load(){this.loading=!0,this.loadError="",this.canEdit=!1;try{this.adopt(await zi()),this.canEdit=this.allowed}catch(s){this.loadError=v(s)}finally{this.loading=!1}}adopt(s){this.files=s.files,this.saved={...sa({...s,enabled:!0}),enabled:s.enabled},this.draft=xs(this.saved),ts({installer:s.enabled?{...s}:{enabled:!1}})}get dirty(){return JSON.stringify(this.draft)!==JSON.stringify(xs(this.saved))}set(s,e){this.draft={...this.draft,[s]:e}}flash(s){this.toaster.show(s)}async save(){this.busy="save",this.error="";try{if(w()){if(!this.canEdit)return;const s=xs(this.saved),e=Object.fromEntries(Object.keys(this.draft).filter(t=>this.draft[t]!==s[t]).map(t=>[t,this.draft[t]]));this.adopt(await _i(e))}else this.saved={...this.saved,...this.draft},ts({installer:this.saved.enabled?{...this.saved,logo_file:this.saved.files}:{enabled:!1}});this.flash(o("whiteLabel.saved"))}catch(s){this.error=v(s)}finally{this.busy=null}}async onFile(s,e){if(!(!e||!this.canEdit||!w())){this.busy=s,this.error="",this.warnings=[];try{const t=await Ei(s,e);this.warnings=t.warnings.map(a=>a.message),this.adopt(t.view)}catch(t){this.error=v(t)}finally{this.busy=null}}}async onRemove(s){if(!(!this.canEdit||!w())){this.busy=s,this.error="";try{this.adopt(await Oi(s))}catch(e){this.error=v(e)}finally{this.busy=null}}}async onExport(){this.busy="pack",this.error="";try{await Ti(),this.flash(o("whiteLabel.exported"))}catch(s){this.error=v(s)}finally{this.busy=null}}async onImport(s){if(!(!s||!this.canEdit||!w())){this.busy="pack",this.error="";try{this.adopt(await Ci(s)),this.flash(o("whiteLabel.imported"))}catch(e){this.error=v(e)}finally{this.busy=null}}}pick(s){this.renderRoot.querySelector(s)?.click()}renderProfile(){const s=this.draft;return n`<div class="sw-main"><span class="t"><b>${o("whiteLabel.switchLabel")}</b><span class="muted">${o("whiteLabel.switchHint")}</span></span>
        <span class="chip ${s.enabled?"ok":""}" data-wl-state>${o(s.enabled?"whiteLabel.on":"whiteLabel.off")}</span>
        <sw-toggle .checked=${Ja(s.enabled)} label=${o("whiteLabel.switchLabel")} labelHidden data-wl-enabled ?disabled=${!this.canEdit} @change=${ea(s.enabled,()=>this.set("enabled",!s.enabled))}></sw-toggle></div>
      <div class="g2">
        <label class="fld"><span class="lbl">${o("whiteLabel.nameLabel")}<span class="muted">${o("whiteLabel.nameHint")}</span></span>
          <input class="inp" maxlength="60" data-wl-name .value=${s.name} ?disabled=${!this.canEdit} @input=${e=>this.set("name",e.target.value)} /></label>
        <label class="fld"><span class="lbl">${o("whiteLabel.contactLabel")}<span class="muted">${o("whiteLabel.contactHint")}</span></span>
          <input class="inp" maxlength="120" data-wl-contact .value=${s.contact} ?disabled=${!this.canEdit} @input=${e=>this.set("contact",e.target.value)} /></label>
      </div>
      <div class="fld"><span class="lbl">${o("whiteLabel.accentLabel")}<span class="muted">${o("whiteLabel.accentHint")}</span></span>
        <div class="swrow" role="group" aria-label=${o("whiteLabel.accentLabel")} data-wl-accent>
          <button type="button" class="sw" aria-pressed=${s.accent==="default"?"true":"false"} data-accent="default" ?disabled=${!this.canEdit} @click=${()=>this.set("accent","default")}><span class="dot" style="background:var(--sw-surface-3)"></span>${o("whiteLabel.accentDefault")}</button>
          ${Ii.map(e=>n`<button type="button" class="sw" aria-pressed=${s.accent===e?"true":"false"} data-accent=${e} ?disabled=${!this.canEdit} @click=${()=>this.set("accent",e)}><span class="dot" style=${`background:${Ss[e]}`}></span>${o(`brandColors.preset_${e}`)}</button>`)}
        </div></div>`}renderFileBox(s){const e=this.files[s],t=s==="dark",a=this.busy===s,r=this.saved.files[s],d=w();return n`<div class="lbox" data-wl-box=${s}>
      <div class="lt"><b>${o(t?"brandLogos.darkTitle":"brandLogos.lightTitle")}</b>${t?n`<span class="chip">${o("brandLogos.optional")}</span>`:p}<span class="sp"></span>
        ${this.canEdit&&d&&e?n`<span class="acts"><sw-button size="sm" icon="refresh" ?disabled=${a} data-wl-replace=${s} @click=${()=>this.pick(`input[data-wl-file="${s}"]`)}>${o("brandLogos.replace")}</sw-button>
              <sw-button size="sm" variant="danger" icon="trash" ?disabled=${a} data-wl-remove=${s} @click=${()=>void this.onRemove(s)}>${o("brandLogos.remove")}</sw-button></span>`:p}</div>
      <span class="muted">${o("brandLogos.rules")}</span>
      ${e&&r?n`<div class=${`tile ${t?"dark":"light"}`} data-wl-preview=${s}>
              <sw-brand kind="installer" .h=${48} .maxw=${220} scheme=${t?"dark":"light"} .previewMode=${"file"} .previewState=${{wl:{...this.saved,enabled:!0,files:t?{light:null,dark:r}:{light:r,dark:null}}}} .previewSize=${"m"}></sw-brand>
            </div>
            <div class="meta"><span class="ltr">${e.mime==="image/svg+xml"?"SVG":"PNG"} · ${Math.max(1,Math.round(e.bytes/1024))} KB · ${e.width}×${e.height}</span></div>`:n`<div class="drop" data-wl-drop=${s}>
            ${a?n`<span>${o("brandLogos.uploading")}</span>`:d?n`<sw-icon name="upload" size=${22}></sw-icon><span>${o(t?"brandLogos.dropDark":"brandLogos.dropHere")}</span>
                  ${this.canEdit?n`<sw-button size="sm" data-wl-choose=${s} @click=${()=>this.pick(`input[data-wl-file="${s}"]`)}>${o("brandLogos.choose")}</sw-button>`:p}`:n`<span data-wl-needserver>${o("whiteLabel.needServer")}</span>`}
          </div>`}
      <input type="file" accept=${Bi} data-wl-file=${s} @change=${h=>{const g=h.target;this.onFile(s,g.files?.[0]),g.value=""}} />
    </div>`}renderLogos(){return n`<div class="g2">${this.renderFileBox("light")}${this.renderFileBox("dark")}</div>
      ${this.warnings.map(s=>n`<span class="warn" role="status" data-wl-warning><sw-icon name="warning" size=${14}></sw-icon>${s}</span>`)}`}renderPack(){const s=w();return n`<div class="lbox"><b>${o("whiteLabel.packTitle")}</b><span class="muted">${o("whiteLabel.packHint")}</span>
        <div class="acts">
          <sw-button size="sm" icon="download" data-wl-export ?disabled=${!s||!this.canEdit||this.busy==="pack"} @click=${()=>void this.onExport()}>${o("whiteLabel.export")}</sw-button>
          <sw-button size="sm" icon="upload" data-wl-import ?disabled=${!s||!this.canEdit||this.busy==="pack"} @click=${()=>this.pick("input[data-wl-pack]")}>${o("whiteLabel.import")}</sw-button>
        </div>
        <span class="muted">${o("whiteLabel.importNote")}</span>
        ${s?p:n`<span class="muted" data-wl-needserver>${o("whiteLabel.needServer")}</span>`}
        <input type="file" accept=${Hi} data-wl-pack @change=${e=>{const t=e.target;this.onImport(t.files?.[0]),t.value=""}} />
      </div>`}renderPlace(){const s=this.draft;return n`<div class="fld"><span class="lbl">${o("whiteLabel.placementLabel")}</span>
        <sw-segmented label=${o("whiteLabel.placementLabel")} data-wl-placement value=${s.placement} ?disabled=${!this.canEdit}
          .options=${ta.map(e=>({value:e,label:o(`whiteLabel.placement_${e}`),attrs:{"data-placement":e}}))}
          @change=${e=>this.set("placement",e.detail.value)}></sw-segmented>
        <span class="now" data-wl-placement-hint>${o(`whiteLabel.placementHint_${s.placement}`)}</span></div>
      <div class="fld"><span class="lbl">${o("whiteLabel.screensLabel")}</span>
        <sw-segmented label=${o("whiteLabel.screensLabel")} data-wl-screens value=${s.screens} ?disabled=${!this.canEdit}
          .options=${aa.map(e=>({value:e,label:o(`whiteLabel.screens_${e}`),attrs:{"data-screens":e}}))}
          @change=${e=>this.set("screens",e.detail.value)}></sw-segmented>
        <span class="now" data-wl-screens-hint>${o(`whiteLabel.screensHint_${s.screens}`)}</span></div>
      ${this.renderHeaderDemo()}`}renderHeaderDemo(){const s={...this.saved,...this.draft,enabled:!0},e=us().logoSide==="start",a=!!(s.files.light||s.files.dark)?n`<sw-brand kind="installer" .h=${18} .maxw=${64} scheme="light" decorative .previewMode=${"file"} .previewState=${{wl:s}} .previewSize=${"m"}></sw-brand>`:n`<span class="iph" data-wl-demo-installer>${s.name||o("whiteLabel.alt")}</span>`,r=d=>{const h=ia(s,d==="home"),g=n`<sw-brand kind="company" .h=${18} .maxw=${56} scheme="light" decorative .previewSize=${"m"}></sw-brand>${h==="company"?a:p}`;return n`<div class="hrow"><div class="hbar" data-wl-bar=${d} data-slot=${h??"none"}>
          ${e?n`${g}<i class="ttl"></i><span class="sp"></span>`:n`<i class="ttl"></i><span class="sp"></span>${g}`}
          <span class="pill"></span>${h==="product"?a:p}<sw-brand kind="product" .h=${16} scheme="light" decorative .previewSize=${"m"}></sw-brand></div>
        <span class="cap">${o(d==="home"?"whiteLabel.previewHome":h?"whiteLabel.previewInner":"whiteLabel.previewInnerNone")}</span></div>`};return n`<div class="hdemo" data-wl-header-demo>${r("home")}${r("inner")}<span class="muted">${o("whiteLabel.previewSigninNote")}</span></div>`}renderMini(s){const e={...this.saved,...this.draft,enabled:!0},t=e.accent==="default"?"var(--sw-accent)":Ss[e.accent];return n`<div><div class=${`mini ${s==="light"?"l":"d"}`} data-wl-mini=${s}>
        <sw-brand kind="installer" .h=${28} .maxw=${160} scheme=${s} decorative .previewMode=${"file"} .previewState=${{wl:e}} .previewSize=${"m"}></sw-brand>
        ${e.name?n`<b>${e.name}</b>`:p}${e.contact?n`<span class="c">${e.contact}</span>`:p}
        <span class="bar" style=${`background:${t}`}></span></div>
      <span class="cap">${o(s==="light"?"brandLogos.previewLightCap":"brandLogos.previewDarkCap")}</span></div>`}render(){const s=[["profile","whiteLabel.tabProfile"],["logos","whiteLabel.tabLogos"],["place","whiteLabel.tabPlace"],["pack","whiteLabel.tabPack"],["preview","whiteLabel.tabPreview"]],e=this.tab==="place";return n`<sw-card data-wl-card>
      <div class="bcard">
        <div class="top"><div><div style="font-size:var(--sw-fs-lg);font-weight:var(--sw-fw-semibold);color:var(--sw-heading)">${o("whiteLabel.heading")}</div>
          <div class="muted">${o("whiteLabel.subheading")}</div></div>
          <span style="flex:1"></span>${this.allowed?p:n`<span class="msg" data-wl-readonly><sw-icon name="lock" size=${13}></sw-icon>${o("whiteLabel.readOnly")}</span>`}</div>
        ${this.loadError?n`<div class="top" data-wl-load-error><span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${o("whiteLabel.loadFailed")} · ${this.loadError}</span>
              <sw-button size="sm" icon="refresh" data-wl-retry ?disabled=${this.loading} @click=${()=>void this.load()}>${o("whiteLabel.retry")}</sw-button></div>`:p}
        <div class="tabs" role="tablist" aria-label=${o("whiteLabel.tabs")}>
          ${s.map(([t,a])=>n`<button type="button" role="tab" class=${t==="preview"?"ptab":""} aria-selected=${this.tab===t?"true":"false"} data-wl-tab=${t} @click=${()=>this.tab=t}>${o(a)}</button>`)}
        </div>
        <div class="grid">
          <div style="min-inline-size:0">
            <section class=${`pnl ${this.tab==="profile"?"on":""}`} data-wl-panel="profile">${this.renderProfile()}</section>
            <section class=${`pnl ${this.tab==="logos"?"on":""}`} data-wl-panel="logos">${this.renderLogos()}</section>
            <section class=${`pnl ${e?"on":""}`} data-wl-panel="place">${this.renderPlace()}</section>
            <section class=${`pnl ${this.tab==="pack"?"on":""}`} data-wl-panel="pack">${this.renderPack()}</section>
          </div>
          <aside class=${`side ${this.tab==="preview"?"on":""}`} data-wl-panel="preview" aria-label=${o("whiteLabel.previewTitle")}>
            ${e?n`<b>${o("whiteLabel.previewTitle")} · ${o("whiteLabel.previewPlace")}</b>${this.renderHeaderDemo()}`:n`<b>${o("whiteLabel.previewTitle")} · ${o("whiteLabel.previewLogin")}</b>${this.renderMini("light")}${this.renderMini("dark")}`}
            ${this.draft.enabled?p:n`<span class="muted" data-wl-previewoff>${o("whiteLabel.previewOff")}</span>`}
          </aside>
        </div>
        <div class="foot">
          ${this.allowed?n`<sw-button variant="primary" size="sm" icon="check" data-wl-save ?disabled=${!this.canEdit||!this.dirty||this.busy==="save"} @click=${()=>void this.save()}>${o("whiteLabel.save")}</sw-button>`:p}
          ${this.message?n`<span class="msg ok" role="status" data-wl-message><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:p}
          ${this.error?n`<span class="msg err" role="alert" data-wl-error><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:p}
          <span class="grow"></span><span class="muted">${o("whiteLabel.stays")}</span>
        </div>
      </div>
    </sw-card>`}};k.styles=[_s,D`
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
  `];L([l()],k.prototype,"tab",2);L([l()],k.prototype,"allowed",2);L([l()],k.prototype,"canEdit",2);L([l()],k.prototype,"loadError",2);L([l()],k.prototype,"loading",2);L([l()],k.prototype,"saved",2);L([l()],k.prototype,"draft",2);L([l()],k.prototype,"files",2);L([l()],k.prototype,"busy",2);L([l()],k.prototype,"error",2);L([l()],k.prototype,"warnings",2);k=L([R("system-brand-installer")],k);var Ni=Object.defineProperty,Fi=Object.getOwnPropertyDescriptor,j=(s,e,t,a)=>{for(var r=a>1?void 0:a?Fi(e,t):e,d=s.length-1,h;d>=0;d--)(h=s[d])&&(r=(a?h(e,t,r):h(r))||r);return a&&r&&Ni(e,t,r),r};const ji=[ra,...Object.keys(Ss)];let _=class extends M{constructor(){super(...arguments),this.draft=fe(),this.saved=fe(),this.canEdit=!w(),this.loadError="",this.loading=!1,this.busy=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),w()&&this.load()}async load(){this.loading=!0,this.loadError="",this.canEdit=!1;try{const s=await J(),e={accent:ps(s.settings["ui.accent"]),toggle:ps(s.settings["ui.toggle_on"],"toggle")};this.saved=e,this.draft={...e},this.canEdit=s.can_edit}catch(s){this.loadError=v(s)}finally{this.loading=!1}}get dirty(){return this.draft.accent!==this.saved.accent||this.draft.toggle!==this.saved.toggle}pick(s,e){this.draft={...this.draft,[s]:ps(e,s)}}async save(){this.busy=!0,this.error="";try{if(w()){if(!this.canEdit)return;const s={};this.draft.accent!==this.saved.accent&&(s["ui.accent"]=this.draft.accent),this.draft.toggle!==this.saved.toggle&&(s["ui.toggle_on"]=this.draft.toggle);const e=await K(s);C(),this.saved={accent:ps(e.settings["ui.accent"]),toggle:ps(e.settings["ui.toggle_on"],"toggle")}}else this.saved={...this.draft};na(this.saved.accent,this.saved.toggle),this.draft={...this.saved},this.message=o("brandColors.saved"),setTimeout(()=>this.message="",2500)}catch(s){this.error=v(s)}finally{this.busy=!1}}renderRow(s){const e=this.draft[s],t=$e(e)??ye,a=e.startsWith("#"),r=s==="toggle"&&e===Bs,d=s==="accent"?"brandColors.accentLabel":"brandColors.toggleLabel",h=s==="accent"?"brandColors.accentHint":"brandColors.toggleHint",g=s==="accent"&&oa(t)<3;return n`<div class="row" data-brand-row=${s}>
      <span class="lbl">${o(d)}<span class="muted">${o(h)}</span></span>
      <div class="swatches" role="group" aria-label=${o(d)}>
        ${s==="toggle"?n`<button type="button" class="sw follow" data-brand-option=${Bs} title=${o("brandColors.preset_accent")} aria-label=${o("brandColors.preset_accent")} aria-pressed=${r?"true":"false"}
            ?disabled=${!this.canEdit} @click=${()=>this.pick(s,Bs)}><sw-icon name="link" size=${18}></sw-icon></button>`:p}
        ${ji.map(m=>{const H=o(`brandColors.preset_${m}`);return n`<button type="button" class="sw" data-brand-option=${m} title=${H} aria-label=${H} aria-pressed=${e===m?"true":"false"}
            ?disabled=${!this.canEdit} style=${O({background:$e(m)??ye})} @click=${()=>this.pick(s,m)}></button>`})}
        <label class="custom">
          <input type="color" data-brand-custom=${s} aria-label=${`${o(d)} - ${o("brandColors.custom")}`} aria-pressed=${a?"true":"false"}
            .value=${t} ?disabled=${!this.canEdit} @input=${m=>this.pick(s,m.target.value)} />
          ${o("brandColors.custom")}
        </label>
      </div>
      ${r?n`<span class="hint" data-brand-follow>${o("brandColors.accentFollowHint")}</span>`:p}
      ${g?n`<span class="warn" role="status" data-brand-low-contrast>${o("brandColors.lowContrast")}</span>`:p}
    </div>`}render(){return n`<sw-card heading=${o("brandColors.heading")} subheading=${o("brandColors.subheading")} data-brand-card>
      ${this.loadError?n`<div class="foot" data-brand-load-error><span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${o("brandColors.loadFailed")} · ${this.loadError}</span>
            <sw-button size="sm" icon="refresh" data-brand-retry ?disabled=${this.loading} @click=${()=>void this.load()}>${o("brandColors.retry")}</sw-button></div>`:p}
      ${this.renderRow("accent")}
      ${this.renderRow("toggle")}
      <div class="foot">
        <sw-button variant="primary" size="sm" icon="check" data-brand-save ?disabled=${!this.canEdit||!this.dirty||this.busy} @click=${()=>void this.save()}>${o("brandColors.save")}</sw-button>
        ${this.message?n`<span class="msg ok" role="status" data-brand-message><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:p}
        ${this.error?n`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:p}
      </div>
    </sw-card>`}};_.styles=[_s,D`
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
  `];j([l()],_.prototype,"draft",2);j([l()],_.prototype,"saved",2);j([l()],_.prototype,"canEdit",2);j([l()],_.prototype,"loadError",2);j([l()],_.prototype,"loading",2);j([l()],_.prototype,"busy",2);j([l()],_.prototype,"message",2);j([l()],_.prototype,"error",2);_=j([R("system-brand-colors")],_);const Je={layout:{label:"סידור הלשונית",text:"כרטיס אחד פתוח בכל פעם, לצד הכותרות או מתחת לכותרת · שתי לשוניות: התצוגה לחוד, ההכרזות והקול לחוד · רשימה אחת: הכול ברצף",cards:"כרטיסים: כותרות בצד",accordion:"כרטיסים: נפתחים במקום",defaultMark:"(ברירת מחדל)",tabs:"שתי לשוניות",list:"רשימה אחת"},voiceTab:"הכרזות וקול",voiceTabSub:"הכרזות לעמדות, מנוע ההקראה ושיחות נכנסות",announceSub:"יעדי ההכרזה, מנוע ההקראה הקבוע והמשפטים המוכנים. כל שינוי נשמר עם כפתור השמירה של הכרטיס הזה.",cardsLabel:"חלקי הלשונית",title:{screens:"מתגי מסכי כניסה",area:"אזור WisKey והטמעה",display:"תצוגת מסך התחנות",announce:"הכרזות",calls:"שיחות נכנסות מעמדות",parity:"השוואה למסכי האינטרקום",checklist:"בדיקה ידנית צד לצד",pairing:"חיבור Arx ל-WisKey",diagnostics:"WisKey רואה את Arx כ־",validation:"בדיקת קבלה לעמדות"},sum:{loading:"טוען…",failed:"לא נטען",allWiskey:"כל המסכים: WisKey מוטמע",allArx:"כל המסכים: Arx",someArx:"Arx: {list} · השאר WisKey מוטמע",areaShown:"האזור מוצג",areaHidden:"האזור מוסתר לכולם",phoneOn:"הטמעה בטלפון: מופעלת",phoneOff:"הטמעה בטלפון: כבויה",hint:"רמז שיחה: {v}",talk:"דיבור: {v}",talkShown:"מוצג",media:"וידאו: {v}",engineDefault:"מנוע: ברירת המחדל",engine:"מנוע: {v}",phrasesBuiltIn:"משפטים מובנים",phrases:"{n} משפטים",callsOff:"כבוי",callsOffStaff:"כבוי לעובדים",callsOnScreens:"מסכי קיר וקיוסק: {n}",callsEveryone:"לכל מי שרשאי לענות",callsRoles:"לתפקידים נבחרים ({n})",callsStationsAll:"כל העמדות",callsStations:"{n} עמדות",callsRing:"עם צלצול",callsQuiet:"בלי צלצול",parityIdle:"עוד לא הורצה",parityBusy:"בודק…",parityFailed:"הבדיקה נכשלה",checklist:"{done} מתוך {all} נבדקו",pairingTalkReady:"דיבור מוכן",pairingTalkNot:"דיבור לא מוכן",diagIdle:"עדיין לא נבדק",diagFailed:"הבדיקה נכשלה",diag:"זהות השירות: {service} · ערוץ הרקע: {background}",validation:"לכל עמדה, רצה רק בלחיצה",unsaved:"יש שינויים שלא נשמרו"}},Qe=da("en","i18n/settings-cards","en");function B(){return la(["en"])==="en"?Qe:Je}function T(s,e){return pa(s,e)}ca("i18n/settings-cards",{he:Je,en:Qe});const Ui="access.settings_layout",Vi=["cards","accordion","tabs","list"],Wi="cards";function Ki(s){return s==="cards"||s==="accordion"}function qi(s){return Vi.includes(s)?s:Wi}const Gi=["screens","area","display","announce","calls","parity","checklist","pairing","diagnostics","validation"],U="access-voice",is="access-control",Yi=["announce","calls"];function Xi(s){return Yi.includes(s)?U:is}function Js(s){return typeof s=="string"&&Gi.includes(s)?s:null}function yr(s,e,t){const a=Js(s);return a&&e.includes(a)?a:s===""&&!t?"":e[0]??""}function xr(s,e,t){return s!==e||t?e:""}const Ji="sw.settings.access-cards.open";function Ze(s){return`${Ji}.${s||"local"}`}function kr(s,e){try{const t=s?.getItem(Ze(e));return t===""?"":Js(t)}catch{return null}}function Sr(s,e,t){try{s?.setItem(Ze(e),t)}catch{}}function Lr(s){const e=B().sum,t=s.filter(a=>a.choice==="smplwise").map(a=>a.label);return t.length?t.length===s.length?e.allArx:T(e.someArx,{list:t.join(", ")}):e.allWiskey}function zr(s,e,t){const a=B();return[s?a.sum.areaHidden:a.sum.areaShown,e?a.sum.phoneOn:a.sum.phoneOff,a.layout[t]].join(" · ")}function _r(s,e,t){const a=B().sum;return[T(a.hint,{v:s}),T(a.talk,{v:e}),T(a.media,{v:t})].join(" · ")}function Er(s,e,t){const a=B().sum;return[s,e?T(a.engine,{v:e}):a.engineDefault,t?T(a.phrases,{n:t}):a.phrasesBuiltIn].join(" · ")}function Or(s,e,t,a){const r=B().sum;return s==="off"?r.callsOff:[s==="roles"?T(r.callsRoles,{n:e}):r.callsEveryone,t?T(r.callsStations,{n:t}):r.callsStationsAll,a?r.callsRing:r.callsQuiet].join(" · ")}function Cr(s,e){const t=B().sum,a=e.on!==0&&s.endsWith(t.callsOff)?s.slice(0,-t.callsOff.length)+t.callsOffStaff:s,r=e.on?`${a} · ${T(t.callsOnScreens,{n:e.on})}`:a;return Qi(r,e.dirty&&!s.startsWith(t.unsaved))}function Tr(s,e){return T(B().sum.checklist,{done:s,all:e})}function Qi(s,e){return e?`${B().sum.unsaved} · ${s}`:s}const qs="access-fold-summary",Be=new WeakMap;function Ar(s,e){const t=`${e.card}
${e.present}
${e.summary}`;Be.get(s)!==t&&(Be.set(s,t),s.dispatchEvent(new CustomEvent(qs,{detail:e,bubbles:!0,composed:!0})))}var Zi=Object.defineProperty,sr=Object.getOwnPropertyDescriptor,b=(s,e,t,a)=>{for(var r=a>1?void 0:a?sr(e,t):e,d=s.length-1,h;d>=0;d--)(h=s[d])&&(r=(a?h(e,t,r):h(r))||r);return a&&r&&Zi(e,t,r),r};const st=i('כשהתקנת WisKey האוטומטית פעילה, "התקן / עדכן" עלול להפעיל מחדש את Home Assistant'),er={general:i("המראה של המערכת, הניווט, הזמן והאינטגרציות"),tabs:i("אילו לשוניות מוצגות בכל אזור, באיזה סדר ובאיזה סגנון"),media:i("תעבורת וידאו, קיר המצלמות, מסך הפתיחה, מכסות ושמירת נתונים"),map:i("איך מפות הקומה נפתחות ומה מוצג בסרגל המפלסים"),buildings:i("איזה שם במערכת הבית שייך לאיזה בניין אצלנו, ותצוגת ריבוי הבניינים"),ha:i("החיבור לתשתית, הגשר והצימוד שלו"),"access-control":i("אילו מסכי WisKey מוטמעים ואילו נבנו כאן"),devices:i("המראה של מסכי החשמל וההתקנים לכל המשתמשים"),remote:i("כניסה מרחוק, אימות, הכניסות הפעילות והווידאו מבחוץ"),mobile:i("שיתוף הנתונים של אפליקציית הטלפון ומדיניות החיישנים"),health:i("מצב נפרד לכל רכיב, הבדיקות ותור העבודות"),backup:i("גיבויים של הפרויקט, העלאה, שחזור וגיבוי אוטומטי"),support:i("תחילת עבודה, גרסאות, יומן מצונזר ודיווח על תקלה")},as=[{id:"general",label:i("מראה ותצוגה")},{id:"tabs",label:i("לשוניות")},{id:"media",label:i("וידאו ומדיה")},{id:"map",label:i("מפה")},{id:"buildings",label:i("בניינים ומיפוי")},{id:"ha",label:i("גשר Arx")},{id:"access-control",label:i("מתגי מסכי כניסה")},{id:"devices",label:i("חשמל והתקנים")},{id:"remote",label:i("גישה מרחוק")},{id:"mobile",label:i("אפליקציה לנייד")},{id:"health",label:i("בריאות ועבודות")},{id:"backup",label:i("גיבוי ושחזור")},{id:"support",label:i("תמיכה")}];function tr(s){if(s!=="tabs")return as;const e=as.findIndex(t=>t.id===is);return[...as.slice(0,e+1),{id:U,label:B().voiceTab},...as.slice(e+1)]}const He=()=>x(()=>import("./system-diagnostics-access-DrDiCeKE.js"),__vite__mapDeps([0]),import.meta.url),Gs={tabs:()=>x(()=>import("./system-diagnostics-tabs-DcY_ORw-.js"),__vite__mapDeps([0]),import.meta.url),media:()=>x(()=>import("./system-diagnostics-media-J-nU47bG.js"),__vite__mapDeps([0]),import.meta.url),map:()=>x(()=>import("./system-diagnostics-map-BtcVJRex.js"),__vite__mapDeps([0]),import.meta.url),buildings:()=>x(()=>import("./system-diagnostics-buildings-CcSsmVTM.js").then(s=>s.h),__vite__mapDeps([0]),import.meta.url),[is]:He,[U]:He,devices:()=>x(()=>import("./system-diagnostics-devices-BPaW0HGr.js"),__vite__mapDeps([0]),import.meta.url),remote:()=>x(()=>import("./system-diagnostics-remote-Bcc1NaPt.js"),__vite__mapDeps([0]),import.meta.url),mobile:()=>x(()=>import("./system-diagnostics-mobile-Dr3Wwdoo.js"),__vite__mapDeps([0]),import.meta.url),health:()=>x(()=>import("./system-diagnostics-health-51zX0Tx9.js"),__vite__mapDeps([0]),import.meta.url),backup:()=>x(()=>import("./system-diagnostics-backup-d38lISUU.js"),__vite__mapDeps([0]),import.meta.url),support:()=>x(()=>import("./system-diagnostics-support-B7CFiRTU.js"),__vite__mapDeps([0]),import.meta.url)};let u=class extends M{constructor(){super(...arguments),this.bubbleSkin=new X(this),this.tabsMode=new ha(this,"settings"),this.tab="general",this.phone=typeof matchMedia=="function"&&matchMedia("(max-width: 767px)").matches,this.phoneMq=null,this.onPhoneMq=s=>{this.phone=s.matches},this.settings=null,this.canEdit=!1,this.pushHelpOpen=!1,this.pushHelpFailed=!1,this.pushHelpTarget=null,this.ownQuality=void 0,this.siteLoc=null,this.nvrChannels=null,this.androidDownload=null,this.floorTree=[],this.draft={},this.streams=null,this.go2rtc=null,this.h265Device=null,this.foreign=0,this.sessions=[],this.busy=!1,this.toaster=new bs(this,{ms:2500}),this.loadFailed={ha:"",health:"",backup:""},this.errors={},this.settingsFailed=!1,this.summary=null,this.summaryFailed="",this.version="",this.ha=null,this.pairing=null,this.showCode=!1,this.regenArmed=!1,this.copied=!1,this.report=null,this.reportBusy=!1,this.backups=null,this.backupPolicy={},this.backupMax=null,this.backupTotal=null,this.backupParts=!1,this.backupFailed=null,this.restoreStopped=null,this.restoredWithout=null,this.uploadTooBig=null,this.sizeHelp=null,this.backupBusy=!1,this.backupNote="",this.backupPassword="",this.restorePassword="",this.restoreSkip=!1,this.restoreCanSkip=!1,this.backupMinBusy=!1,this.localSafetyBusy=!1,this.restoreSafety="",this.backupMsg="",this.meterBackup=null,this.meterBackupBusy=!1,this.meterBackupError="",this.skins=null,this.skinsTest=null,this.skinsBusy=!1,this.skinsError="",this.restoreTarget=null,this.restoreChecking=!1,this.removeTarget=null,this.restoreMode="replace",this.restoreAccess=!1,this.restoreConfirm="",this.accessOpen=null,this.accessWide=!0,this.foldSummary={},this.foldPresent={},this.callScreens={on:null,dirty:!1},this.accessLink=null,this.health=null,this.tabChunks=new Map,this.onFoldSummary=s=>{const e=s.detail;e&&(s.stopPropagation(),this.foldSummary[e.card]!==e.summary&&(this.foldSummary={...this.foldSummary,[e.card]:e.summary}),this.foldPresent[e.card]!==e.present&&(this.foldPresent={...this.foldPresent,[e.card]:e.present}))},this.onHash=()=>{const s=window.location.hash;(s.startsWith("#/system/diagnostics")||s==="#/system")&&this.readTab()},this.back=new Fa(this,async()=>{const s=await this.loadHa();return s&&this.setError("ha",""),s})}get phoneSelect(){return this.phone&&ua()==="dropdown"}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.readTab(),this.tab==="general"&&this.loadSummary(),window.addEventListener("hashchange",this.onHash),this.addEventListener(qs,this.onFoldSummary),typeof matchMedia=="function"&&(this.phoneMq=matchMedia("(max-width: 767px)"),this.phone=this.phoneMq.matches,this.phoneMq.addEventListener("change",this.onPhoneMq)),this.loadSettings()}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("hashchange",this.onHash),this.removeEventListener(qs,this.onFoldSummary),this.phoneMq?.removeEventListener("change",this.onPhoneMq),this.phoneMq=null,clearTimeout(this.copiedTimer)}flash(s,e){this.toaster.show(s,{ms:e})}setError(s,e){(this.errors[s]??"")!==e&&(this.errors={...this.errors,[s]:e})}errorOf(s){return this.errors[s]??""}setLoadFailed(s,e){this.loadFailed[s]!==e&&(this.loadFailed={...this.loadFailed,[s]:e})}async loadSummary(){if(w()){this.summaryFailed="";try{this.summary=await ba()}catch(s){this.summaryFailed=v(s)}}}readTab(){const s=Fe().params,e=s.get("tab")??"general",t=Js(s.get("card"));t&&(e===is||e===U)&&(this.accessLink=t,this.requestUpdate()),e!==this.tab&&(as.some(r=>r.id===e)||e===U)&&this.openTab(e,!1);const a=e==="health"?wa(s):null;a&&this.tab==="health"&&(xe("/system/diagnostics",new URLSearchParams({tab:"health"})),this.openPushHelp({id:a,name:""}))}layoutKnown(){return!w()||this.settings!==null||this.settingsFailed}accessLayout(){return qi(this.settings?.[Ui])}ensureTabChunk(s){const e=Gs[s];!e||this.tabChunks.has(s)||(this.tabChunks.set(s,"loading"),e().then(()=>"ready",t=>(console.warn(`settings tab chunk "${s}" failed to load`,t),"failed")).then(t=>{this.tabChunks.set(s,t),this.requestUpdate()}))}retryTabChunk(s){this.tabChunks.delete(s),this.ensureTabChunk(s),this.requestUpdate()}willUpdate(){this.syncAccessTab(),this.ensureTabChunk(this.tab)}syncAccessTab(){if(!this.layoutKnown())return;const s=this.accessLayout();this.tab===U&&s!=="tabs"&&(this.tab=is,this.accessLink||(this.accessLink="announce"));const e=this.accessLink;e&&(this.accessLink=null,Ki(s)?this.accessOpen=e:s==="tabs"&&(this.tab===is||this.tab===U)&&(this.tab=Xi(e)))}openTab(s,e=!0){this.tab=s,s==="general"&&this.loadSummary(),s==="health"&&this.loadReport(),s==="backup"&&this.loadBackups(),s==="media"&&this.loadMedia(),s==="ha"&&this.loadHa(),s==="support"&&this.loadSupport(),e&&xe("/system/diagnostics",s==="general"?void 0:new URLSearchParams({tab:s}))}async loadSettings(){if(w()){try{const[s,e]=await Promise.all([J(),Ys("health").catch(()=>null)]);this.settings=s.settings,this.canEdit=s.can_edit,this.nvrChannels=s.nvr_channels??null,this.androidDownload=s.android_download??null,this.draft={},this.version=e?.version??"",this.health=e??null}catch(s){this.settingsFailed=!0,this.setError(this.tab,v(s))}this.canEdit&&(this.tab==="media"?this.loadMedia():this.tab==="ha"&&this.loadHa()),ma().then(s=>this.floorTree=s.sites).catch(()=>{}),Za().then(s=>this.ownQuality=s),this.loadSiteLocation()}}async loadSiteLocation(){this.siteLoc=(await x(()=>import("./plan-view-CJORxSC4.js"),__vite__mapDeps([0]),import.meta.url).then(s=>s.planViewPrefs(!0)).catch(()=>null))?.location??null}async loadH265Device(){try{const s=await ga();this.h265Device={report:s,memory:va(fa())}}catch{this.h265Device=null}}resetH265Device(){$a(),this.loadH265Device()}async loadMedia(){if(this.loadSkins(),this.loadH265Device(),!(!w()||!this.canEdit||Hs()))try{const[s,e]=await Promise.all([ya(),xa()]);this.streams=s.streams,this.go2rtc=s.go2rtc,this.foreign=s.foreign_streams,this.sessions=e.sessions,this.setError("media","")}catch(s){this.streams=[],this.setError("media",v(s))}}async loadHa(s=!1){if(!w())return"";this.setError("ha",""),this.setLoadFailed("ha","");let e=!1;try{this.ha=await _e(),e=!0,this.back.landed(),this.canEdit&&!Is()&&(this.pairing=await Ua(s)),s&&(this.regenArmed=!1,this.showCode=!0,this.flash(Va(this.pairing?.announced),this.pairing?.announced?6e3:12e3))}catch(t){const a=v(t);return this.setError("ha",a),this.setLoadFailed("ha",a),e?"":a}return""}async copyCode(){if(this.pairing)try{await navigator.clipboard.writeText(this.pairing.pairing_code??""),this.copied=!0,clearTimeout(this.copiedTimer),this.copiedTimer=setTimeout(()=>this.copied=!1,2e3)}catch{this.showCode=!0}}async installBridgeNow(){this.busy=!0,this.setError("ha","");try{const s=await Wa(),e=s.state==="installed_pending"?i("האינטגרציה הועתקה ל־Home Assistant; הפעל מחדש את Home Assistant ואשר את הגשר שהתגלה."):s.state==="active"?i("האינטגרציה פעילה."):s.state==="not_available"?i("תיקיית ההגדרות של Home Assistant אינה נגישה ל־Add-on."):i("מצב: {state}",{state:s.state});await this.back.confirm(()=>{this.toaster.show(e,{ms:0}),this.flash(e,6e3)},()=>this.ha?.integration?.state===s.state)}catch(s){this.setError("ha",v(s))}finally{this.busy=!1}}integrationText(s){switch(s.state){case"active":return i("פעילה ב־Home Assistant (גרסה {v})",{v:s.active_version??"?"});case"installed_pending":return i('הועתקה לתיקיית ההגדרות של HA (גרסה {v}) ב־{fmtTime} · הפעל מחדש את Home Assistant ואז אשר את "SMPLWISE Bridge" שהתגלה בהגדרות → מכשירים ושירותים',{v:s.installed_version??"?",fmtTime:Y(s.installed_at)});case"update_pending":return i("עודכנה לגרסה {v} אך Home Assistant עדיין מריץ {v2} · נדרש Restart ל־Home Assistant",{v:s.installed_version??"?",v2:s.active_version??"?"});case"not_installed":return i("טרם הועתקה");case"error":return i("ההעתקה נכשלה ({v})",{v:s.last_error??""});default:return s.last_error==="ha_config_not_mapped"?i("ה־Add-on לא רואה את תיקיית ההגדרות של Home Assistant (המיפוי homeassistant_config לא ניתן) · התקנה ידנית לפי השלבים למטה"):s.last_error==="source_missing"?i("קבצי האינטגרציה חסרים בתמונת ה־Add-on · התקנה ידנית לפי השלבים למטה"):i("ההתקנה האוטומטית נכשלה ({v}) · התקנה ידנית לפי השלבים למטה",{v:s.last_error??i("סיבה לא ידועה")})}}renderIntegration(s){const e=s.integration;if(!e)return p;const t=e.state==="active"?"live":e.state==="installed_pending"||e.state==="update_pending"?"stale":e.state==="error"?"error":"unknown",a=e.state==="active"?i("פעילה"):e.state==="installed_pending"?i("ממתינה ל־Restart"):e.state==="update_pending"?i("עדכון ממתין"):e.state==="error"?i("שגיאה"):e.state==="not_installed"?i("לא הותקנה"):i("לא זמין");return n`<div class="row"><span class="lbl">${i("התקנת האינטגרציה ב־Home Assistant")}<span class="muted">${this.integrationText(e)}${e.discovery_posted_at?i(" · הוכרזה ל־Supervisor {fmtTime}",{fmtTime:Y(e.discovery_posted_at)}):""} · ${st}</span></span><span class="end"><sw-badge kind=${t} label=${a}></sw-badge>${this.canEdit&&!Is()&&e.state!=="not_available"?n`<sw-button size="sm" ?disabled=${this.busy} @click=${()=>this.installBridgeNow()}>${i("התקן / עדכן")}</sw-button>`:p}</span></div>`}renderHa(){if(!w())return n`<div class="sections"><sw-card heading=${i("גשר Arx")}><div class="muted">${i("נתוני הדגמה — הסטטוס והצימוד זמינים מול השרת.")}</div></sw-card></div>`;const s=this.ha,e=s?.sync,t=this.pairing;return n`<div class="sections">
      <sw-card heading=${i("חיבור ל־Home Assistant")} subheading=${i("קריאה בלבד: מצבים, רישום ישויות, אזורים וקומות")}>
        ${s?n`
            <div class="row"><span class="lbl">${i("גישה ל־API של Home Assistant")}<span class="muted">${s.configured?i("דרך ה־Supervisor (homeassistant_api) או HA_URL בפיתוח"):i("לא מוגדר — ה־Add-on לא קיבל SUPERVISOR_TOKEN")}</span></span><sw-badge kind=${s.configured?"live":"offline"}></sw-badge></div>
            <div class="row"><span class="lbl">${i("סנכרון מצבים (WebSocket)")}<span class="muted">${e?.connected?i("מחובר · HA {v} · {entities} ישויות · אירוע אחרון {fmtTime}",{v:e.ha_version??"?",entities:e.entities,fmtTime:Y(e.last_event_at)}):i("{syncDisconnectedText} · {v} חיבורים מחדש",{syncDisconnectedText:Qa(e?.last_error),v:e?.reconnects??0})}</span></span><sw-badge kind=${e?.connected?"live":"offline"}></sw-badge></div>
            <div class="row"><span class="lbl">${i("רישום ישויות (registry)")}<span class="muted">${i("עודכן {fmtTime} · תמונת מצב {fmtTime2}",{fmtTime:Y(e?.last_registry_at),fmtTime2:Y(e?.last_snapshot_at)})}</span></span>${ka("#/system/entities")?n`<sw-button size="sm" @click=${()=>Sa("/system/entities")}>${i("לקטלוג")}</sw-button>`:p}</div>`:this.loadFailed.ha?n`<sw-state-panel compact state="error" heading=${i("מצב החיבור לא נטען")} hint=${this.loadFailed.ha} actionLabel=${i("נסו שוב")} @action=${()=>void this.loadHa()}></sw-state-panel>`:n`<sw-state-panel compact state="loading"></sw-state-panel>`}
      </sw-card>
      <sw-card heading=${i("גשר Arx (אינטגרציה ב־Home Assistant)")} subheading=${i("פעולות על ישויות רצות רק דרך הגשר, בזהות המשתמש, לפי ההרשאות של Home Assistant")}>
        ${s?n`${this.back.note()}${this.renderIntegration(s)}<div class="row"><span class="lbl">${i("צימוד")}<span class="muted">${s.bridge.paired?i("מצומד מאז {fmtTime}",{fmtTime:Y(s.bridge.paired_at)}):i("לא מצומד — פעולות HA ייחסמו עד להתקנת הגשר")}</span></span><sw-badge kind=${s.bridge.paired?"live":"stale"} label=${s.bridge.paired?i("מצומד"):i("לא מצומד")}></sw-badge></div>
            <div class="row"><span class="lbl">${i("ספריית משתמשי HA")}<span class="muted">${i("{directory_users} משתמשים · עודכן {fmtTime}",{directory_users:s.bridge.directory_users,fmtTime:Y(s.bridge.last_directory_at)})}</span></span><sw-badge kind=${s.bridge.directory_users?"recorded":"unknown"}></sw-badge></div>`:p}
        ${t?n`<div class="row"><span class="lbl">${i("כתובת ה־Add-on ברשת של HA")}<span class="muted">${i('להדביק בשדה "כתובת" של האינטגרציה')}</span></span><code class="ltr">${t.addon_url}</code></div>
            <div class="row"><span class="lbl">${i("קוד צימוד")}<span class="muted">${i("סוד משותף; מוצג רק למנהלי מערכת ונרשם באודיט")}</span></span><span class="end">${t.pairing_code===null?n`<span class="muted" data-pairing-replaced>${i("הוחלף במפתח מתחלף (Key rotation)")}</span>`:n`<code class="ltr">${this.showCode?t.pairing_code:"••••••••••••"}</code><sw-button size="sm" @click=${()=>this.showCode=!this.showCode}>${this.showCode?i("הסתר"):i("הצג")}</sw-button><sw-button size="sm" @click=${()=>this.copyCode()}>${this.copied?i("הועתק"):i("העתק")}</sw-button>`}</span></div>
            <div class="row"><span class="lbl">${i("יצירת קוד חדש")}<span class="muted" data-regen-hint>${Ka(t.announce_path)}</span></span>${this.regenArmed?n`<span class="end"><sw-button size="sm" variant="danger" @click=${()=>this.loadHa(!0)}>${i("אשר יצירה")}</sw-button><sw-button size="sm" variant="ghost" @click=${()=>this.regenArmed=!1}>${i("ביטול")}</sw-button></span>`:n`<sw-button size="sm" @click=${()=>this.regenArmed=!0}>${i("צור קוד חדש")}</sw-button>`}</div>`:Is()?n`<div class="muted" data-ha-local-only>${La}</div>`:this.canEdit?p:n`<div class="muted">${i("קוד הצימוד מוצג למנהלי מערכת בלבד.")}</div>`}
      </sw-card>
      <sw-card heading=${i("התקנת הגשר (פעם אחת)")}>
        <ol class="steps">
          <li>${i("ה־Add-on מעתיק בעצמו את")} <code class="ltr">custom_components/smplwise_bridge</code> ${i('אל תיקיית ההגדרות של Home Assistant (השורה "התקנת האינטגרציה" למעלה). אם זה לא זמין: העתק את התיקייה מהמאגר אל')} <code class="ltr">/config/custom_components/</code>${i(", או הוסף את המאגר ב־HACS כ־Custom repository מסוג Integration.")}</li>
          <li>${i("הפעל מחדש את Home Assistant (הגדרות → מערכת → הפעלה מחדש) כדי שהרכיב ייטען.")}</li>
          <li>${i("הגדרות → מכשירים ושירותים: אשר את")} <strong>SMPLWISE Bridge</strong> ${i("שהתגלה (קוד הצימוד כבר מולא). אם לא הופיע: הוספת אינטגרציה → SMPLWISE Bridge והדבקת הכתובת והקוד מהמסך הזה.")}</li>
          <li>${i('הסטטוס למעלה יתעדכן ל"מצומד"; ספריית המשתמשים נשלחת כל דקה ומאפשרת להקצות תפקידים למשתמשי HA.')}</li>
        </ol>
        <div class="muted">${i("הגשר מריץ רק פעולות מרשימת ההיתר (תאורה, מתגים, מאווררים, תריסים, מנעולים, כפתורים, סקריפטים, סצנות) ורק עבור משתמש HA קיים ופעיל. ה־Supervisor token של ה־Add-on אינו משמש לפעולות.")}</div>
      </sw-card>
    </div>`}set(s,e){this.draft={...this.draft,[s]:e}}liveCapWarning(s){const e=this.nvrChannels,t=Number(this.value(s)??0);if(!e||!t||t*2<=e)return"";const a=s==="media.max_live_sessions"?i("זרמים חיים במקביל"):i("זרמים חיים לכל כניסה מרחוק");return i("{v} {what} זה יותר ממחצית הערוצים שה־NVR בנוי להם ({channels}). זה עלול להעמיס על ה־NVR ולפגוע בהקלטה. השמירה אפשרית.",{v:t,what:a,channels:e})}viewValue(s,e){return this.draft["plan.view"]?.[s]??this.settings?.["plan.view"]?.[s]??e}setView(s){this.set("plan.view",{...this.draft["plan.view"]??{},...s})}bakeValue(s,e){return this.draft["plan.bakes"]?.[s]??this.settings?.["plan.bakes"]?.[s]??e}setBakes(s){this.set("plan.bakes",{...this.draft["plan.bakes"]??{},...s})}value(s){return this.draft[s]??this.settings?.[s]}async save(){if(!Object.keys(this.draft).length)return;const s=this.tab;this.busy=!0,this.setError(s,"");try{const e=await K(this.draft);this.settings=e.settings,this.androidDownload=e.android_download??this.androidDownload,this.draft={},C(),za(e.settings),x(()=>import("./wiskey-prefs-PjoLd1Gj.js").then(t=>t.h),__vite__mapDeps([0]),import.meta.url).then(t=>t.setInstallWiskeyView(e.settings)).catch(()=>{}),_a(e.settings),Ea(e.settings),Oa(e.settings["devices.glass_scheme"]),this.loadSiteLocation(),this.flash(i("ההגדרות נשמרו"),2500)}catch(e){this.setError(s,v(e))}finally{this.busy=!1}}renderDesign(){if(!w())return p;const s="ui.tile_layout"in this.draft||"ui.long_lists"in this.draft,e=Ee(this.value("ui.long_lists"))?this.value("ui.long_lists"):ke,t=this.value("ui.tile_layout")??"auto",a=Ca(),r=Ta(t);return n`<sw-card heading=${i("עיצוב הממשק")}>
      <div class="row" data-tile-layout-row><span class="lbl">${i("פריסת אריחים")}<span class="muted">${i("אריחי הסיכום בתמונת המצב ובחשמל והתקנים: כרטיסים גבוהים, או קומפקטיים - מלבן עם הסמל לצד הערך. אוטומטי: קומפקטי בטלפון, כרטיסים במסך רחב. חל על כל המשתמשים אחרי שמירה; דפדפן שכבר פתוח מקבל את השינוי בטעינה הבאה של הדף")}</span></span><span class="ctl" style="display:flex;flex-direction:column;align-items:stretch;gap:4px"><sw-field><select data-set-tile-layout ?disabled=${!this.canEdit} @change=${d=>this.set("ui.tile_layout",d.target.value)}>${Ns.map(d=>n`<option value=${d} .selected=${t===d}>${Fs[d]}</option>`)}</select></sw-field>${a?n`<span class="muted" data-tile-override-note>${i("עקיפה מקומית פעילה בדפדפן הזה: {v} ·",{v:Fs[a]})} <sw-button size="sm" variant="ghost" data-tile-override-clear @click=${()=>{Se(null),this.requestUpdate()}}>${i("בטל עקיפה")}</sw-button></span>`:p}</span></div>
      <div class="row"><span class="lbl">${i("פריסת אריחים בדפדפן הזה")}<span class="muted">${i("עקיפה אישית שנשמרת במכשיר; לא משנה את ברירת המחדל")}</span></span><sw-field class="ctl"><select data-set-tile-override @change=${d=>{const h=d.target.value;Se(Ns.includes(h)?h:null),this.requestUpdate()}}><option value="" .selected=${!a}>${i("לפי ברירת המחדל")}</option>${Ns.map(d=>n`<option value=${d} .selected=${a===d}>${Fs[d]}</option>`)}</select></sw-field></div>
      <div class="row" data-long-lists-row><span class="lbl">${o("longLists.label")}<span class="muted">${o("longLists.hint")}</span></span><sw-field class="ctl"><select data-set-long-lists ?disabled=${!this.canEdit} @change=${d=>this.set("ui.long_lists",Ee(d.target.value)?d.target.value:ke)}>${Aa.map(d=>n`<option value=${d} .selected=${e===d}>${o(`longLists.${d}`)}</option>`)}</select></sw-field></div>
      <div class="tile-preview" data-tile-preview=${r} aria-label=${i("תצוגה מקדימה: {v}",{v:r==="compact"?i("קומפקטי"):i("כרטיסים")})}>
        <sw-kpi icon="bolt" value="0/33" label=${i("מתגים פעילים")} tone="neutral" layout=${r}></sw-kpi>
        <sw-kpi icon="lock" value="8/8" label=${i("מנעולים נעולים")} detail=${i("הכול נעול")} tone="live" layout=${r}></sw-kpi>
      </div>
      ${this.canEdit?this.renderSaveRow({tab:"general",size:"sm",disabled:!s||this.busy,onSave:()=>this.saveDesign(),label:i("שמור עיצוב")}):p}
    </sw-card>`}async saveDesign(){await this.save(),this.settings&&Pa(this.settings["ui.tile_layout"]),this.settings&&qa(this.settings["ui.long_lists"])}renderSaveRow(s){const e=this.tab===s.tab,t=Ia(s.hook??"data-save-row");return Na`<div class="foot sticky"><sw-button variant="primary" size=${s.size??"md"} icon="check" ${t} ?disabled=${s.disabled} @click=${s.onSave}>${s.label??i("שמור")}</sw-button>${e&&this.message?n`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:p}${e&&this.errorOf(s.tab)?n`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.errorOf(s.tab)}</span>`:p}</div>`}renderNvrLessNotice(s){return n`<sw-card heading=${i("מצב ללא NVR")} subheading=${s} data-nvr-less-settings>
      <div class="muted">${i("ההתקנה פועלת ללא NVR, ולכן ההגדרות של וידאו, הקלטות, ייצוא וחיפוש אירועים מוסתרות כאן. הן יחזרו כמו שהיו כשיחובר NVR בהגדרות ‹ חיבורים.")}</div>
    </sw-card>`}renderGeneral(){if(!w())return this.renderGeneralDemo();const s=Hs(),e=this.value("time.zone");return n`<div class="sections">
      ${this.renderDesign()}
      <system-design></system-design>
      <system-brand-logos></system-brand-logos>
      <system-brand-installer></system-brand-installer>
      <system-brand-colors></system-brand-colors>
      ${Le?n`<system-look></system-look>`:p}
      <system-nav-size></system-nav-size>
      <system-mobile-options></system-mobile-options>
      <system-xs-options></system-xs-options>
      <sw-card heading=${i("זמן ומיקום")}>
        <div class="row" data-general-zone><span class="lbl">${i("אזור זמן לתצוגה")}<span class="muted">${i("פנימית הכל UTC; שעון קיץ לפי התאריך המבוקש")}</span></span><span class="ltr">${typeof e=="string"&&e?e:"—"}</span></div>
      </sw-card>
      ${s?this.renderNvrLessNotice(i("מדיניות האחסון נקראת מה־NVR")):p}
      <sw-card heading=${i("אינטגרציות")}>
        <div class="row"><span class="lbl">${i("go2rtc (חיצוני)")}<span class="muted">${i("זרמים בשם smplwise_* בלבד · זרמים זרים לא ייגעו")}</span></span><sw-button size="sm" @click=${()=>this.openTab("media")}>${i("הגדרה")}</sw-button></div>
        <div class="row"><span class="lbl">${i("גשר Arx")}<span class="muted">${i("קטלוג ישויות, פעולות בשם המשתמש וספריית המשתמשים")}</span></span><sw-button size="sm" @click=${()=>this.openTab("ha")}>${i("הגדרה")}</sw-button></div>
      </sw-card>
      <sw-card heading=${i("בריאות המערכת")}>${this.renderGeneralHealth()}</sw-card>
    </div>`}renderGeneralHealth(){const s=this.summary,e=n`<sw-button size="sm" icon="activity" data-general-health-open @click=${()=>this.openTab("health")}>${i("הרצת דיאגנוסטיקה")}</sw-button>`;if(!s)return this.summaryFailed?n`<div class="row" data-general-health="failed"><span class="health"><i class="dot" data-status="error"></i><span class="lbl">${i("מצב המערכת לא נטען")}<span class="muted">${this.summaryFailed}</span></span></span><span class="end"><sw-button size="sm" variant="ghost" @click=${()=>void this.loadSummary()}>${i("נסו שוב")}</sw-button>${e}</span></div>`:n`<div class="row" data-general-health="loading"><span class="health"><i class="dot" data-status="off"></i><span class="lbl">${i("בודק את מצב המערכת…")}</span></span>${e}</div>`;const t=s.status==="ok"?i("הכל תקין"):s.status==="warn"?i("יש מה לבדוק"):s.status==="error"?i("יש תקלה"):ze[s.status],a=s.items.filter(h=>h.status==="warn"||h.status==="error"),r=a.length?a.map(h=>`${h.label}: ${ze[h.status]}`).join(" · "):i("כל הרכיבים תקינים"),d=s.checked_at?i(" · נבדק {timeText}",{timeText:Da(new Date(s.checked_at))}):"";return n`<div class="row" data-general-health=${s.status}><span class="health"><i class="dot" data-status=${s.status}></i><span class="lbl">${t}<span class="muted">${r}${d}</span></span></span>${e}</div>`}renderGeneralDemo(){const s=Hs();return n`<div class="sections">
      ${this.renderDesign()}
      <system-design></system-design>
      <system-brand-logos></system-brand-logos>
      <system-brand-installer></system-brand-installer>
      <system-brand-colors></system-brand-colors>
      ${Le?n`<system-look></system-look>`:p}
      <system-nav-size></system-nav-size>
      <system-mobile-options></system-mobile-options>
      <system-xs-options></system-xs-options>
      <sw-card heading=${i("זמן ומיקום")}>
        <div class="row"><span class="lbl">${i("אזור זמן לתצוגה")}<span class="muted">${i("פנימית הכל UTC; שעון קיץ לפי התאריך המבוקש")}</span></span><sw-field class="ctl"><select><option>(UTC+02:00) Asia/Jerusalem</option></select></sw-field></div>
        ${s?p:n`<div class="row"><span class="lbl">${i("פרופיל זמן של ה־NVR")}<span class="muted">${i("נקבע לפי ראיות לדגם ולקושחה")}</span></span><sw-field class="ctl"><select><option>${i("hikvision · ds-76xx · שעון מקומי")}</option></select></sw-field></div>`}
        ${w()?p:n`<div class="row"><span class="lbl">${i("NTP במכשיר")}<span class="muted">${i("pool.ntp.org · סטייה 2 שנ׳")}</span></span><sw-toggle checked label=${i("פעיל")}></sw-toggle></div>`}
      </sw-card>
      ${s?this.renderNvrLessNotice(i("מדיניות האחסון נקראת מה־NVR")):n`<sw-card heading=${i("מדיניות אחסון (קריאה מה־NVR)")}>
        <div class="row"><span class="lbl">${i("שמירת הקלטות")}</span><sw-field class="ctl"><select disabled><option>${i("לפי מקום פנוי (overwrite)")}</option></select></sw-field></div>
        <div class="row"><span class="lbl">${i("כשהאחסון מתמלא")}</span><sw-field class="ctl"><select disabled><option>${i("דריסת הישן ביותר")}</option></select></sw-field></div>
        <div class="row"><span class="lbl">${i("התראת אחסון נמוך")}<span class="muted">${i("מתחת ל־10% פנוי")}</span></span><sw-toggle checked label=${i("פעיל")}></sw-toggle></div>
      </sw-card>`}
      <sw-card heading=${i("אינטגרציות")}>
        <div class="row"><span class="lbl">${i("go2rtc (חיצוני)")}<span class="muted">${i("זרמים בשם smplwise_* בלבד · זרמים זרים לא ייגעו")}</span></span><span class="end"><sw-toggle checked label=${i("מופעל")}></sw-toggle><sw-button size="sm" @click=${()=>this.openTab("media")}>${i("הגדרה")}</sw-button></span></div>
        <div class="row"><span class="lbl">${i("גשר Arx")}<span class="muted">${i("קטלוג ישויות, פעולות בשם המשתמש וספריית המשתמשים")}</span></span><sw-button size="sm" @click=${()=>this.openTab("ha")}>${i("הגדרה")}</sw-button></div>
      </sw-card>
      <sw-card heading=${i("בריאות המערכת")}>
        <div class="row"><span class="health"><i class="dot"></i><span class="lbl">${i("מצב חלקי")}<span class="muted">${i("גשר HA טרם חובר · שאר הרכיבים תקינים")}</span></span></span><sw-button size="sm" icon="activity">${i("הרצת דיאגנוסטיקה")}</sw-button></div>
      </sw-card>
    </div>`}async loadSkins(){if(w())try{this.skins=await Ga()}catch{this.skins=null}}async loadReport(s=!1){if(w()){this.reportBusy=!0,this.setLoadFailed("health","");try{this.report=await Ma(s)}catch(e){this.setLoadFailed("health",v(e))}finally{this.reportBusy=!1}}}openPushHelp(s){this.pushHelpTarget=s,Ra().then(e=>{this.pushHelpFailed=!e,this.pushHelpOpen=e})}async loadBackups(){if(w()){this.setLoadFailed("backup","");try{const s=await x(()=>import("./backup--mBkNLaA.js"),__vite__mapDeps([0]),import.meta.url);s.getMeterBackup().then(t=>this.meterBackup=t);const e=await s.listBackups();this.backups=e.backups,this.backupPolicy=e.policy,this.backupMax=e.max_upload_bytes??null,this.backupTotal={all:e.bytes,free:e.free_bytes??null},this.backupParts=typeof e.upload_chunk_bytes=="number",this.backupFailed=e.failed??null,this.restoreStopped=e.restore_interrupted??null,this.backupLeftOut=e.not_included}catch(s){this.setLoadFailed("backup",v(s)),this.backups=[]}}}async loadSupport(){if(Ha()||Ba().then(()=>this.requestUpdate()),!(!w()||this.ha))try{this.ha=await _e()}catch{}}renderTab(){const s=Gs[this.tab]?this.tabChunks.get(this.tab):"ready";if(s==="failed")return n`<div class="sections"><sw-state-panel compact state="error" heading=${i("הלשונית לא נטענה")} hint=${i("בדקו את החיבור ונסו שוב")} actionLabel=${i("נסו שוב")} data-tab-chunk-failed @action=${()=>this.retryTabChunk(this.tab)}></sw-state-panel></div>`;if(s!=="ready")return n`<div class="sections" data-tab-chunk-loading><sw-state-panel compact state="loading"></sw-state-panel></div>`;const e=u.tabViews[this.tab];return e?e(this):this.tab==="general"?this.renderGeneral():this.tab==="tabs"?n`<system-tabs-config></system-tabs-config>`:this.tab==="buildings"?n`<system-mapping></system-mapping>`:this.tab==="ha"?this.renderHa():this.tab==="mobile"?n`<system-presence></system-presence>`:p}render(){const s=this.layoutKnown()?tr(this.accessLayout()):as,e=s.find(t=>t.id===this.tab)??s[0];return n`
      <sw-page crumbs=${e.id==="general"?i("הגדרות"):i("הגדרות | כללי")} heading=${e.label} subheading=${`${(e.id===U?B().voiceTabSub:er[e.id])??""}${w()?"":i(" · נתוני הדגמה")}`}>
        <sw-tabs underline data-settings-tabs .variant=${this.phoneSelect?"dropdown":this.tabsMode.props("").variant} ?adaptive=${this.phoneSelect?!1:this.tabsMode.props("").adaptive} ?tall=${this.phoneSelect} ?block=${this.phoneSelect} dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel} group-label=${i("קטגוריה")} .items=${s} .active=${this.tab} @change=${t=>this.openTab(t.detail.id)}></sw-tabs>
        ${this.message&&this.tab==="ha"?n`<div class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</div>`:p}
        ${this.errorOf("ha")&&this.tab==="ha"?n`<div class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.errorOf("ha")}</div>`:p}
        ${this.renderTab()}
      </sw-page>
    `}};u.tabViews={};u.styles=[_s,D`
    .steps {
      margin: 0;
      padding-inline-start: var(--sw-s-5);
      font-size: var(--sw-fs-sm);
      line-height: 1.6;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
    }
    /* K88: the plan.surfaces check rows */
    .chk {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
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
      padding: var(--sw-s-3) var(--sw-s-3h);
      background: var(--sw-surface-2);
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1h);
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
      gap: var(--sw-s-2);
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
      gap: var(--sw-s-1h);
      margin-block-start: var(--sw-s-2);
    }
    .brow {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: var(--sw-s-2) var(--sw-s-3);
      align-items: center;
      padding: 10px var(--sw-s-3);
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
      gap: var(--sw-s-2);
      flex-wrap: wrap;
    }
    .brow .sub {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      margin-block-start: 2px;
    }
    .brow .acts {
      display: flex;
      gap: var(--sw-s-1h);
      flex-wrap: wrap;
    }
    .brow a {
      text-decoration: none;
    }
    /* BACKUP-SIZE-2820: the size stands out in its line; a note with more than one sentence is a box and not a pill */
    .brow .sub .size {
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-semibold);
    }
    .sub.big {
      display: flex;
      align-items: center;
      gap: var(--sw-s-1h);
      font-size: var(--sw-fs-xs);
      color: var(--sw-warning-text);
    }
    .brow .sub.big {
      color: var(--sw-warning-text);
    }
    .sub.big sw-icon {
      flex: none;
    }
    .msg.note {
      display: flex;
      align-items: flex-start;
      padding: var(--sw-s-2) var(--sw-s-3);
      margin-block-start: var(--sw-s-1h);
      border-radius: var(--sw-r-md);
      font-weight: var(--sw-fw-regular);
    }
    .msg.note sw-icon {
      margin-block-start: 3px;
    }
    .msg.note .muted {
      display: block;
      color: inherit;
    }
    .msg.note summary {
      cursor: pointer;
    }
    .msg.note .path {
      overflow-wrap: anywhere;
      text-align: start;
    }
    .lnk {
      border: 0;
      padding: 2px;
      background: none;
      font: inherit;
      font-weight: var(--sw-fw-semibold);
      color: inherit;
      text-decoration: underline;
      text-underline-offset: 2px;
      cursor: pointer;
    }
    .lnk:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    .steps {
      margin: var(--sw-s-2) 0;
      padding-inline-start: var(--sw-s-5);
      display: grid;
      gap: var(--sw-s-1h);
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
      padding: var(--sw-s-2) 10px;
      font: inherit;
      font-family: var(--sw-font-mono);
      direction: ltr;
      margin-block-start: var(--sw-s-2);
      color: var(--sw-text);
      background: var(--sw-surface);
    }
    /* owner 2026-09-29: the live preview of "פריסת אריחים" (two sample tiles in the chosen shape) */
    .tile-preview {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 170px));
      gap: var(--sw-s-2);
      padding-block: var(--sw-s-1) var(--sw-s-2);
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
      gap: var(--sw-s-3);
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .swatch {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1h);
      padding: var(--sw-s-1h);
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
      gap: var(--sw-s-1h);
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
      padding: var(--sw-s-2);
      display: grid;
      grid-template-columns: 44px 1fr 1fr;
      grid-template-rows: 1fr 1fr;
      gap: var(--sw-s-1h);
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
      gap: var(--sw-s-2);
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
  `,Q];b([l()],u.prototype,"tab",2);b([l()],u.prototype,"phone",2);b([l()],u.prototype,"settings",2);b([l()],u.prototype,"canEdit",2);b([l()],u.prototype,"pushHelpOpen",2);b([l()],u.prototype,"pushHelpFailed",2);b([l()],u.prototype,"pushHelpTarget",2);b([l()],u.prototype,"ownQuality",2);b([l()],u.prototype,"siteLoc",2);b([l()],u.prototype,"nvrChannels",2);b([l()],u.prototype,"androidDownload",2);b([l()],u.prototype,"floorTree",2);b([l()],u.prototype,"draft",2);b([l()],u.prototype,"streams",2);b([l()],u.prototype,"go2rtc",2);b([l()],u.prototype,"h265Device",2);b([l()],u.prototype,"foreign",2);b([l()],u.prototype,"sessions",2);b([l()],u.prototype,"busy",2);b([l()],u.prototype,"loadFailed",2);b([l()],u.prototype,"errors",2);b([l()],u.prototype,"summary",2);b([l()],u.prototype,"summaryFailed",2);b([l()],u.prototype,"version",2);b([l()],u.prototype,"ha",2);b([l()],u.prototype,"pairing",2);b([l()],u.prototype,"showCode",2);b([l()],u.prototype,"regenArmed",2);b([l()],u.prototype,"copied",2);b([l()],u.prototype,"report",2);b([l()],u.prototype,"reportBusy",2);b([l()],u.prototype,"backups",2);b([l()],u.prototype,"backupPolicy",2);b([l()],u.prototype,"backupMax",2);b([l()],u.prototype,"backupTotal",2);b([l()],u.prototype,"backupParts",2);b([l()],u.prototype,"backupFailed",2);b([l()],u.prototype,"restoreStopped",2);b([l()],u.prototype,"backupLeftOut",2);b([l()],u.prototype,"uploadTooBig",2);b([l()],u.prototype,"sizeHelp",2);b([l()],u.prototype,"backupBusy",2);b([l()],u.prototype,"backupNote",2);b([l()],u.prototype,"backupPassword",2);b([l()],u.prototype,"restorePassword",2);b([l()],u.prototype,"restoreSkip",2);b([l()],u.prototype,"restoreCanSkip",2);b([l()],u.prototype,"backupMinBusy",2);b([l()],u.prototype,"localSafetyBusy",2);b([l()],u.prototype,"restoreSafety",2);b([l()],u.prototype,"backupMsg",2);b([l()],u.prototype,"meterBackup",2);b([l()],u.prototype,"meterBackupBusy",2);b([l()],u.prototype,"meterBackupError",2);b([l()],u.prototype,"skins",2);b([l()],u.prototype,"skinsTest",2);b([l()],u.prototype,"skinsBusy",2);b([l()],u.prototype,"skinsError",2);b([l()],u.prototype,"restoreTarget",2);b([l()],u.prototype,"restoreLoss",2);b([l()],u.prototype,"restoreChecking",2);b([l()],u.prototype,"removeTarget",2);b([l()],u.prototype,"restoreMode",2);b([l()],u.prototype,"restoreAccess",2);b([l()],u.prototype,"restoreConfirm",2);b([l()],u.prototype,"accessOpen",2);b([l()],u.prototype,"accessWide",2);b([l()],u.prototype,"foldSummary",2);b([l()],u.prototype,"foldPresent",2);b([l()],u.prototype,"callScreens",2);b([l()],u.prototype,"health",2);u=b([R("system-diagnostics")],u);const Pr=Object.freeze(Object.defineProperty({__proto__:null,BRIDGE_INSTALL_RESTART_WARNING:st,get SystemDiagnostics(){return u},TAB_CHUNKS:Gs},Symbol.toStringTag,{value:"Module"}));export{is as A,u as S,U as V,Er as a,Tr as b,Or as c,_r as d,Ar as e,T as f,Gi as g,Lr as h,Ki as i,zr as j,qi as k,kr as l,Ui as m,Cr as n,Sr as o,yr as p,Vi as q,Wi as r,B as s,Js as t,xr as u,Pr as v,Qi as w};
