import{n as h,E as n,o as d,eO as u,a as f,fO as g,A as p,b as l,q as m}from"./index-XmBryr4V.js";import{f as b,t as c}from"./area-text-BkkCp_lZ.js";const _=h`
  :host { display: flex; flex-direction: column; inline-size: 100%; block-size: 100%; min-block-size: 0; box-sizing: border-box; }
  sw-page { flex: 1; min-block-size: 0; display: flex; flex-direction: column; }
  .rows { margin-block-end: var(--sw-s-3); }
  .body { flex: 1; min-block-size: 0; display: grid; gap: var(--sw-s-4); }
  .col { display: flex; flex-direction: column; gap: var(--sw-s-3); min-block-size: 0; min-inline-size: 0; }
  .card { background: var(--sw-surface); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); box-shadow: var(--sw-shadow-1); padding: var(--sw-s-3) var(--sw-s-4) var(--sw-s-4); display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; min-block-size: 0; }
  .grow { flex: 1; min-block-size: 0; }
  h2 { margin: 0; display: flex; align-items: baseline; gap: var(--sw-s-2); font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
  h2 small { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-regular); color: var(--sw-text-2); }
  .fit { flex: 1; min-block-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-2); overflow: hidden; }
  .stale { flex: none; display: flex; align-items: center; gap: var(--sw-s-2); margin-block-end: var(--sw-s-3); padding: var(--sw-s-1) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-warning-soft); color: var(--sw-text); font-size: var(--sw-fs-sm); }
  .stale > sw-icon { flex: none; color: var(--sw-warning-text); }
  .stale > span { flex: 1; min-inline-size: 0; }
  .sk { flex: 1; min-block-size: 8rem; border-radius: var(--sw-r-lg); background: var(--sw-surface-3); }
  .toast { position: fixed; inset-block-end: calc(var(--sw-bottomnav-h, 0rem) + var(--sw-s-5)); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw; background: var(--sw-toast-bg); color: var(--sw-toast-text); border-radius: var(--sw-r-pill); padding: var(--sw-s-2) var(--sw-s-4); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2); }
`,x=h`
  .cut { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
  /* a name in the other script loses its end, not its beginning, and still stands at the line's start */
  .cut[dir='auto'] { text-align: -webkit-match-parent; text-align: match-parent; }
  .tag { display: inline-flex; align-items: center; gap: var(--sw-s-1); padding: 0.125rem var(--sw-s-2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); white-space: nowrap; background: var(--sw-surface-3); color: var(--sw-text-2); }
  .tag[data-tone='warn'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
  .tag[data-tone='ok'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
  .tag[data-tone='bad'] { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
  .form { display: grid; gap: var(--sw-s-4); }
  .group { display: grid; gap: var(--sw-s-2); min-inline-size: 0; }
  .lbl { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
  .note { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
  .err { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-danger-text); }
  .bad { color: var(--sw-danger-text); }
  .tx { display: grid; min-inline-size: 0; flex: 1; }
  .tx strong { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
  .tx small { font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
  .tx small[data-tone='warn'] { color: var(--sw-warning-text); }
  .tx small[data-tone='bad'] { color: var(--sw-danger-text); }
  .pick { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(13.5rem, 100%), 1fr)); gap: var(--sw-s-2); }
  .pick button { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); min-block-size: 3.25rem; border-radius: var(--sw-r-md); border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); font: inherit; text-align: start; cursor: pointer; min-inline-size: 0; transition: transform var(--sw-t-fast) var(--sw-ease); }
  .pick button:active:not(:disabled) { transform: scale(0.98); }
  .pick button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
  .pick button[aria-pressed='true'] { border-color: var(--sw-accent); background: var(--sw-accent-soft); box-shadow: inset 0 0 0 0.0625rem var(--sw-accent); }
  .pick button:disabled { color: var(--sw-text-2); background: var(--sw-surface-2); cursor: default; }
  .turn { display: flex; justify-content: center; }
  .sk { min-block-size: 8rem; border-radius: var(--sw-r-md); background: var(--sw-surface-3); }
`;var k=Object.defineProperty,y=Object.getOwnPropertyDescriptor,r=(s,e,i,t)=>{for(var o=t>1?void 0:t?y(e,i):e,w=s.length-1,v;w>=0;w--)(v=s[w])&&(o=(t?v(e,i,o):v(o))||o);return t&&o&&k(e,i,o),o};let a=class extends f{constructor(){super(...arguments),this.label="",this.hint="",this.none="",this.pick="",this.value="",this.name="",this.disabled=!1,this.without=[],this.users=[],this.more=null,this.q="",this.error="",this.last=null}connectedCallback(){super.connectedCallback(),this.search("")}updated(){this.box&&this.box.value!==this.value&&(this.box.value=this.value)}async search(s){this.q=s;try{const e=await g.users(s);if(this.q!==s)return;this.users=e.users.filter(i=>i.active),s||(this.more=e.total>e.users.length?{shown:e.users.length,total:e.total}:null),this.error=""}catch(e){this.q===s&&(this.error=b(e))}}choose(s){this.last=this.users.find(e=>e.user_id===s)??(this.last?.user_id===s?this.last:null),this.dispatchEvent(new CustomEvent("pick",{detail:this.last}))}render(){const s=this.users.filter(t=>!this.without.includes(t.user_id)),e=this.value&&!s.some(t=>t.user_id===this.value),i=this.more;return l`<sw-field label=${this.label} hint=${this.hint}><select data-pick=${this.pick} ?disabled=${this.disabled} @change=${t=>{const o=t.target.value;o!==this.value&&this.choose(o)}}><option value="" ?selected=${!this.value}>${this.none}</option>${e?l`<option value=${this.value} selected>${this.name||this.last?.name||this.value}</option>`:p}${s.map(t=>l`<option value=${t.user_id} ?selected=${t.user_id===this.value}>${t.name}</option>`)}</select></sw-field>
      ${i&&!this.disabled?l`<sw-field type="search" placeholder=${c("חיפוש בין {n} המשתמשים",{n:i.total})} .value=${this.q} data-pick-search @input=${t=>void this.search(t.target.value.trim())} @search-clear=${()=>void this.search("")}></sw-field>
        <p class="note" role="status" data-pick-more>${this.q?s.length?c("נמצאו {n} ברשימה",{n:s.length}):c("לא נמצא משתמש בשם הזה."):c("ברשימה {a} מתוך {b}. את השאר מוצאים בחיפוש.",{a:i.shown,b:i.total})}</p>`:p}
      ${this.error?l`<p class="err" role="alert">${this.error}</p>`:p}`}};a.styles=[x,h`
    :host { display: grid; gap: var(--sw-s-2); min-inline-size: 0; align-content: start; }
  `];r([n()],a.prototype,"label",2);r([n()],a.prototype,"hint",2);r([n()],a.prototype,"none",2);r([n()],a.prototype,"pick",2);r([n()],a.prototype,"value",2);r([n()],a.prototype,"name",2);r([n({type:Boolean})],a.prototype,"disabled",2);r([n({attribute:!1})],a.prototype,"without",2);r([d()],a.prototype,"users",2);r([d()],a.prototype,"more",2);r([d()],a.prototype,"q",2);r([d()],a.prototype,"error",2);r([u("select")],a.prototype,"box",2);a=r([m("shift-user-pick")],a);export{x as a,_ as b};
