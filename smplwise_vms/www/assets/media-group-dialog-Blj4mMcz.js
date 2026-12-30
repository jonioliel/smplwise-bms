import{b3 as r,N as R,c as y,cm as P,n as E,o as p,a as O,cn as v,bM as C,bL as S,z,b as n,at as d,A as f,df as D,q as A}from"./index-quW4A4Qy.js";import{g as L}from"./ha-CiouIkW_.js";import{C as M}from"./media-screens-Bn_oIx15.js";import{B as T,d as N,C as b,f as $,D as x,y as j}from"./media-players-8u3OaHOQ.js";import{f as I,h as B,b as F}from"./media-now-DP9JeG_5.js";import{s as U}from"./multimedia-players-layout-BxBiTKz8.js";const G=600,V=e=>new Promise(s=>setTimeout(s,e));function Y(e){return e instanceof y?{code:e.code,message:$(e)||(b[e.code]??e.body.user_message??r("הפעולה נכשלה"))}:{code:null,message:r("אין חיבור לשרת")}}async function H(e,s,a,t){let i;try{i=await T(e,s)}catch(o){const h=t&&s.confirmed!==!0?N(o):null;if(h)return await t(h)?H(e,{...s,confirmed:!0}):{outcome:"refused",message:"",code:"cancelled"};const{code:m,message:g}=Y(o);return{outcome:I(m),message:g,code:m}}if(i.status==="refused")return{outcome:"refused",message:i.error&&b[i.error]||r("הנגן דחה את הפקודה"),code:i.error};if(i.status==="sent"||i.confirm==="none")return{outcome:"sent",message:"",code:null};if(!i.action_id||!R())return{outcome:"confirmed",message:"",code:null};const l=Date.now()+M;for(;Date.now()<l;){await V(G);try{const o=await L(i.action_id);if(o.status==="confirmed")return{outcome:"confirmed",message:"",code:null};if(o.status==="failed"||o.status==="denied")return{outcome:"refused",message:o.status==="denied"?b.forbidden:r("הנגן דחה את הפקודה"),code:o.error};if(o.status==="unknown")break}catch{}}return{outcome:"not_confirmed",message:r("הנגן לא אישר את הפקודה"),code:"not_confirmed"}}const J=e=>({a1:`hsl(${e} 55% 22%)`,a2:`hsl(${e} 60% 52%)`,rgb:F(e)});function K(e,s){return e.live.group.role!=="member"?null:s?s.area_name||s.name:e.live.group.name}function ae(e,s,a=Date.now()){const t=e.live,i=t.now,l={kind:"idle",title:"",sub:"",glyph:e.kind==="player"?"media":"speaker",tile:"",a1:"#111827",a2:"#3f4a5c",rgb:null,artwork:null,prog:null,playing:!1,paused:!1,line:""};if(t.power==="unavailable"||t.power==="unknown")return{...l,kind:"un",glyph:"wifiOff",line:t.power==="unknown"?r("מצב לא ידוע"):t.since?r("לא זמין מאז {time}",{time:B(t.since)}):r("לא זמין")};if(t.power==="off"||t.power==="standby")return{...l,kind:"off",glyph:"power",line:x(e)};if(e.kind==="receiver"){const _=(i.label||"").split(" · ")[0]||r("מגבר"),q=[i.label,t.sound_output].filter(Boolean).join(" · ")||r("דולק");return{...l,kind:"rcv",glyph:i.glyph||"hdmi",tile:_,line:q}}const o=P(e),h=t.power==="on"&&t.play==="paused",m=t.group.role==="member",g=x(e,{leaderLabel:K(e,s)??void 0});if(!(o||h)||i.kind==="none")return{...l,kind:"idle",line:g};const w=i.kind==="station",k=w?null:j(i,o,a);return{...l,kind:w?"station":"music",glyph:i.glyph||(w?"antenna":"music"),...J(i.hue??210),title:m?"":i.title??"",sub:m||w?"":i.artist??"",artwork:i.artwork,prog:k!==null&&i.duration_s?k/i.duration_s:null,playing:o,paused:h,line:g}}var Q=Object.defineProperty,W=Object.getOwnPropertyDescriptor,u=(e,s,a,t)=>{for(var i=t>1?void 0:t?W(s,a):s,l=e.length-1,o;l>=0;l--)(o=e[l])&&(i=(t?o(s,a,i):o(i))||i);return t&&i&&Q(s,a,i),i};const X={not_playing:r("לא מנגן"),unavailable:r("לא זמין"),not_allowed:r("אין הרשאה")};let c=class extends O{constructor(){super(...arguments),this.phase="closed",this.req=null,this.pauseReq=null,this.preview=null,this.record=null,this.error="",this.stopped=!1,this.close=()=>{if(this.phase==="sending")return;this.stopped=!0;const e=this.phase;this.phase="closed",e==="confirm"&&this.req?.cancel?.()}}confirm(e){this.phase==="sending"||this.phase==="running"||(this.stopped=!1,this.req=e,this.pauseReq=null,this.preview=null,this.record=null,this.error="",this.phase="confirm")}async pause(e){if(!(this.phase==="sending"||this.phase==="running")){this.stopped=!1,this.req=null,this.pauseReq=e,this.preview=null,this.record=null,this.error="",this.phase="loading";try{const s=await v().pausePreview(e.scope,e.id);if(this.pauseReq!==e)return;this.preview=s,this.phase=s.counts.send?"confirm":"nothing"}catch(s){if(this.pauseReq!==e)return;this.error=s instanceof y&&s.status===403?r("אין לך הרשאה לעצירה מרוכזת כאן."):$(s),this.phase="error"}}}async runConfirm(){const e=this.req;if(!(!e||this.phase!=="confirm")){this.phase="sending";try{await e.run(),this.phase="closed"}catch(s){this.error=$(s),this.phase="error"}}}async runPause(){const e=this.pauseReq;if(!(!e||this.phase!=="confirm")){this.phase="sending";try{const s=await v().pauseRun(e.scope,e.id,C(),new Date(S()+15e3).toISOString());this.phase="running",this.record=await this.follow(s.bulk_id),this.phase="result",this.dispatchEvent(new CustomEvent("group-done",{detail:this.record,bubbles:!0,composed:!0}))}catch(s){this.error=s instanceof y&&s.code==="target_changed"?r("רשימת הנגנים השתנתה; לא נשלח דבר. פתחו מחדש."):z(s),this.phase="error",this.dispatchEvent(new CustomEvent("group-done",{detail:null,bubbles:!0,composed:!0}))}}}async follow(e){const s=Date.now()+6e3;let a=null;for(;Date.now()<s&&!this.stopped;){try{if(a=await v().groupRecord(e),a.status==="done")return a}catch{return a}await new Promise(t=>setTimeout(t,600))}return a}disconnectedCallback(){super.disconnectedCallback(),this.stopped=!0}updated(e){!e.has("phase")||this.phase==="closed"||this.phase==="sending"||this.phase==="running"||requestAnimationFrame(()=>{const s=this.renderRoot.querySelector("sw-button[data-gd-cancel]");(s?.shadowRoot?.querySelector("button")??s)?.focus({preventScroll:!0})})}render(){if(this.phase==="closed"||!this.req&&!this.pauseReq)return n`<sw-dialog data-group-dialog="closed"></sw-dialog>`;const e=this.preview,s=this.pauseReq,a=this.req?this.req.heading:this.phase==="confirm"&&e&&s?e.counts.send===1?r("לעצור נגן אחד ב{place}?",{place:d(s.name)}):r("לעצור {n} נגנים ב{place}?",{n:e.counts.send,place:d(s.name)}):`${r("עצירת מוזיקה")} · ${d(s?.name??"")}`;return n`<sw-dialog open ?locked=${this.phase==="sending"} data-group-dialog=${this.phase} heading=${a} @close=${this.close}>${this.body()}</sw-dialog>`}cancel(e=r("ביטול")){return n`<sw-button data-gd-cancel autofocus @click=${this.close}>${e}</sw-button>`}body(){const e=this.preview;if(this.phase==="loading")return n`<div class="muted">${r("בודק…")}</div><div class="actions">${this.cancel()}</div>`;if(this.phase==="error")return n`<div class="err" data-gd-error>${this.error}</div><div class="actions">${this.cancel(r("סגור"))}</div>`;if(this.req){const t=this.req;return n`<div class="what" data-gd-what>${t.sub?n`<div>${t.sub}</div>`:f}
        ${t.names?.length?n`<details data-gd-details><summary>${r("פרטים")}</summary><ul>${t.names.map(i=>n`<li>${d(i)}</li>`)}</ul></details>`:f}</div>
        <div class="actions">${this.cancel()}<sw-button data-gd-confirm variant=${t.danger?"danger":"primary"} @click=${()=>void this.runConfirm()}>${t.ok}</sw-button></div>`}if(this.phase==="nothing"&&e)return n`<div class="what" data-gd-nothing><div>${r("אין נגן מנגן שאושר לעצירה.")}</div>${this.details(e)}</div><div class="actions">${this.cancel(r("סגור"))}</div>`;if(this.phase==="confirm"&&e)return n`<div class="what" data-gd-what>${this.details(e)}</div>
        <div class="actions">${this.cancel()}<sw-button data-gd-confirm variant="primary" @click=${()=>void this.runPause()}>${r("עצור")} (${e.counts.send})</sw-button></div>`;if(this.phase==="sending"||!this.record&&this.phase==="running")return n`<div class="muted" data-gd-progress>${r("שולח…")}</div>`;const s=U(this.record&&{...this.record,members:this.record.members.filter(t=>t.will!=="skip")}),a=!!this.record&&s.failed.length>0;return n`<div class="what" data-gd-result=${a?"partial":"ok"}>
        <div class=${D({headline:!0,ok:!a,partial:a})}><sw-icon .name=${a?"warning":"check"} size="16"></sw-icon>${a?r("בוצע חלקית: {n} לא נעצרו",{n:s.failed.length}):r("בוצע")}</div>
        ${a?n`<ul>${s.failed.map(t=>n`<li>${d(t.room)}<span class="tag">${r("לא נעצר")}</span></li>`)}</ul>`:f}
      </div><div class="actions">${this.cancel(r("סגור"))}</div>`}details(e){const s=e.devices.filter(t=>t.will==="pause"),a=e.devices.filter(t=>t.will==="skip");return n`<details data-gd-details><summary>${r("פרטים")}</summary>
      ${s.length?n`<ul>${s.map(t=>n`<li>${d(t.name)}</li>`)}</ul>`:f}
      ${a.length?n`<div class="muted">${r("לא נכללו:")}</div><ul>${a.map(t=>n`<li>${d(t.name)}<span class="tag">${t.reason?X[t.reason]??t.reason:""}</span></li>`)}</ul>`:f}
    </details>`}};c.styles=E`
    .what {
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: var(--sw-fs-sm);
    }
    .muted {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    details {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    summary {
      cursor: pointer;
      min-block-size: 44px;
      display: inline-flex;
      align-items: center;
    }
    ul {
      margin: 4px 0 0;
      padding-inline-start: 18px;
      max-block-size: 160px;
      overflow: auto;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-block-start: 6px;
    }
    .headline {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .headline.ok {
      color: var(--sw-success);
    }
    .headline.partial {
      color: var(--sw-warning);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
    .tag {
      color: var(--sw-text-3);
      margin-inline-start: 6px;
    }
  `;u([p()],c.prototype,"phase",2);u([p()],c.prototype,"req",2);u([p()],c.prototype,"pauseReq",2);u([p()],c.prototype,"preview",2);u([p()],c.prototype,"record",2);u([p()],c.prototype,"error",2);c=u([A("media-group-dialog")],c);export{K as l,ae as p,H as r};
