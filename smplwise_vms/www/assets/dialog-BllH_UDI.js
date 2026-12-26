import{n as z,eV as B,ho as F,A as p,eZ as H,b as l,a as V,im as U,z as k,kt as G,hl as K,E as R,o as w,q as Z}from"./index-DiMLStDS.js";import{c as J}from"./confirm-dialog-B2LXqbC7.js";import{k as y,l as Q,v as a,o as X,p as T,q as C,t as j,w as M,x,y as Y,z as ee,A as se,B as te,C as ie,D as ae,E as re}from"./settings-tree-BKzSMFc0.js";import{c as ne}from"./electricity-billing-0FtuPBrU.js";import{a as q}from"./format-Eb6WLxLB.js";import{g as oe}from"./model-LNuxDiit.js";import{i as le}from"./infra-pages-L-1z01dv.js";const ke=z`
  :host {
    --mc-1: color-mix(in oklab, var(--sw-circuit-1) 95%, black);
    --mc-2: color-mix(in oklab, var(--sw-circuit-2) 85%, black);
    --mc-3: color-mix(in oklab, var(--sw-circuit-6) 86%, black);
    --mc-4: color-mix(in oklab, var(--sw-circuit-4) 93%, black);
    --mc-soft: color-mix(in oklab, var(--sw-text-3) 60%, transparent);
  }
`,ye=z`
  background: var(--sw-surface);
  border: thin solid var(--sw-border);
  border-radius: var(--sw-r-lg);
  box-shadow: var(--sw-shadow-2), inset 0 0.06rem 0 var(--sw-highlight);
  -webkit-backdrop-filter: var(--sw-glass-blur-sheet);
  backdrop-filter: var(--sw-glass-blur-sheet);
`,de=z`
  .num {
    direction: ltr;
    unicode-bidi: isolate;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .u {
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-regular);
    color: var(--sw-text-3);
    margin-inline-start: 0.25em;
  }
  .cut {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .mut {
    color: var(--sw-text-3);
  }
  .zero {
    color: var(--sw-text-3);
    font-weight: var(--sw-fw-regular);
  }
  .key {
    display: inline-block;
    flex: none;
    inline-size: 0.6rem;
    block-size: 0.6rem;
    border-radius: 50%;
    background: var(--c, var(--mc-1));
  }
  .t1 {
    --c: var(--mc-1);
  }
  .t2 {
    --c: var(--mc-2);
  }
  .t3 {
    --c: var(--mc-3);
  }
  .t4 {
    --c: var(--mc-4);
  }
  /* a value the screen worked out itself */
  .calc {
    flex: none;
    padding-inline: 0.4em;
    border-radius: var(--sw-r-pill);
    background: var(--sw-surface-3);
    color: var(--sw-text-3);
    font-size: var(--sw-fs-2xs);
    font-weight: var(--sw-fw-medium);
    line-height: 1.6;
    white-space: nowrap;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.35em;
    max-inline-size: 100%;
    padding: 0.1em 0.65em;
    border-radius: var(--sw-r-pill);
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-semibold);
    line-height: 1.6;
    white-space: nowrap;
    background: var(--sw-surface-3);
    color: var(--sw-text-2);
  }
  .chip.ok {
    background: var(--sw-success-soft);
    color: var(--sw-success-text);
  }
  .chip.alert {
    background: var(--sw-warning-soft);
    color: var(--sw-warning-text);
  }
  .chip.silent {
    background: var(--sw-warning-soft);
    color: var(--sw-warning-text);
  }
  .bad {
    color: var(--sw-warning-text);
  }
  .linkbtn {
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-1);
    min-inline-size: 0;
    max-inline-size: 100%;
    padding: 0;
    border: 0;
    background: none;
    color: var(--sw-accent-text);
    font: inherit;
    font-weight: var(--sw-fw-semibold);
    text-align: start;
    text-decoration: none;
    cursor: pointer;
  }
  .linkbtn:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 0.15rem;
    border-radius: var(--sw-r-2xs);
  }
  @media (hover: hover) and (pointer: fine) {
    .linkbtn:hover {
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
  }
  .sr {
    position: absolute;
    inline-size: 1em;
    block-size: 1em;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;class ce extends B{constructor(s){super(s,"area"),this.owner=s}hostConnected(){super.hostConnected(),this.off=F(()=>this.owner.requestUpdate())}hostDisconnected(){super.hostDisconnected(),this.off?.()}asMenu(s){return le(this.value,s)}bar({section:s,label:i,items:r,at:d,phone:o,pick:t}){if(r.length<2)return p;const{variant:f,adaptive:u}=this.props(H(s));return l`<sw-tabs data-mc-tabs=${s} .items=${[...r]} .active=${d} .variant=${f} ?adaptive=${u} group-label=${i} fill=${o?"always":p} ?block=${o} ?short-labels=${o}
      dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel} @change=${v=>t?.(v.detail.id)}></sw-tabs>`}menu({label:s,items:i,value:r,pick:d,icon:o,add:t}){return l`<sw-dropdown label=${s} placeholder=${t?s:p} icon=${t||this.ddStyle==="capsule"?o:p} .items=${[...i]} .value=${r} dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel}
      @change=${f=>d(f.detail.id)}></sw-dropdown>`}}var he=Object.defineProperty,ue=Object.getOwnPropertyDescriptor,h=(e,s,i,r)=>{for(var d=r>1?void 0:r?ue(s,i):s,o=e.length-1,t;o>=0;o--)(t=e[o])&&(d=(r?t(s,i,d):t(d))||d);return r&&d&&he(s,i,d),d};const D={add:[],subtract:[]},_=6,E=5,pe="group:";let c=class extends V{constructor(){super(...arguments),this.edit=null,this.meters=null,this.from=null,this.phase="loading",this.error="",this.list=[],this.offers=[],this.places=null,this.one=null,this.name="",this.place="",this.placeWas="",this.sides=D,this.formula=null,this.offer=null,this.result=null,this.checking=!1,this.noResult="",this.wrong={name:"",meters:"",all:"",again:!1},this.busy=!1,this.open={add:!1,subtract:!1},this.allIdeas=!1,this.given="",this.seq=0,this.timer=0,this.rows=new ce(this)}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){window.clearTimeout(this.timer),super.disconnectedCallback()}async load(){this.phase="loading";const e=y();try{const[s,i,r,d]=await Promise.all([this.edit?e.one(this.edit):null,this.meters??U(),e.offers().then(o=>o.items).catch(()=>[]),Q().catch(()=>null)]);if(this.list=i,this.offers=r,this.places=d,this.one=s,this.wrong={name:"",meters:"",all:"",again:!1},s)this.name=s.name,this.place=s.place?.floor_id?`f:${s.place.floor_id}`:s.place&&this.several?`b:${s.place.building_id}`:"",this.sides={add:s.add,subtract:s.subtract},this.formula=s.plain?null:{ast:s.formula.ast,sentence:s.formula.sentence_he},this.result=s;else if(this.from){this.name=this.from.name;const o=Object.entries(ne(this.from.ast)).filter(([,t])=>t);this.sides={add:o.filter(([,t])=>t>0).map(([t])=>t),subtract:o.filter(([,t])=>t<0).map(([t])=>t)},o.some(([,t])=>Math.abs(t)!==1)&&(this.formula={ast:this.from.ast,sentence:this.from.sentence}),this.look(0)}this.placeWas=this.place,this.phase="ready"}catch(s){this.error=k(s),this.phase="failed"}}get several(){return new Set((this.places?.floors??[]).map(e=>e.building_id)).size>1}meterName(e){return this.list.find(s=>s.id===e)?.name||this.one?.terms.find(s=>s.meter_id===e)?.name||a("gone")}get chosen(){return this.formula?{formula:{ast:this.formula.ast}}:this.sides}updated(e){const s=e.get("sides");(s&&s.add.length+s.subtract.length>0||e.get("result"))&&this.renderRoot.querySelector("sw-dialog")?.holdFocus()}set(e){this.sides=e,this.formula=null,this.wrong={...this.wrong,meters:"",all:""},this.look(300)}look(e){window.clearTimeout(this.timer);const s=++this.seq,{add:i,subtract:r}=this.sides;if(!this.formula&&(!i.length||i.length+r.length<2)){this.result=null,this.noResult="",this.checking=!1;return}this.checking=!0,this.timer=window.setTimeout(()=>void this.check(s),e)}async check(e){try{const s=await y().check(this.edit,this.chosen);if(e!==this.seq)return;this.result=s,this.noResult=""}catch(s){if(e!==this.seq)return;this.result=null,this.noResult=k(s)}this.checking=!1}take(e,s){(!this.name.trim()||this.name===this.given)&&(this.name=s),this.given=s,this.offer=e,this.wrong={...this.wrong,name:""},this.place=e.place?.floor_id?`f:${e.place.floor_id}`:e.place&&this.several?`b:${e.place.building_id}`:"",this.set({add:e.add,subtract:e.subtract})}placeIds(){const e=this.places?.floors??[],s=this.place.slice(2),i=this.place.startsWith("f:")?e.find(r=>r.id===s):void 0;return i?{building_id:i.building_id,floor_id:i.id}:this.place.startsWith("b:")?{building_id:s,floor_id:null}:e.length?this.several||!e[0]?null:{building_id:e[0].building_id,floor_id:null}:this.one?.place?{building_id:this.one.place.building_id,floor_id:this.place?this.one.place.floor_id:null}:null}async save(){if(this.busy)return;const e=this.name.trim(),{add:s,subtract:i}=this.sides,r=this.formula?"":s.length?s.length+i.length<2?a("no_virtual_one_meter"):"":a("no_virtual_nothing_added");if(this.wrong={name:e?"":a("needName"),meters:r,all:"",again:!1},e||this.renderRoot.querySelector("[data-vm-name]")?.focus(),!(!e||r)){this.busy=!0;try{const d=y(),{one:o}=this,t=this.placeIds();let f;if(o){const u=(b,$)=>b.length===$.length&&b.every(O=>$.includes(O)),v={revision:o.revision};e!==o.name&&(v.name=e),this.place!==this.placeWas&&(v.place=t),!this.formula&&(!o.plain||!u(s,o.add)||!u(i,o.subtract))&&Object.assign(v,{add:s,subtract:i}),f=Object.keys(v).length>1?await d.change(o.id,v):o}else{const{offer:u}=this;f=await d.create({name:e,place:t,...this.chosen,...u&&!this.formula&&X(u,this.sides)?{source:{kind:u.kind,ref:u.ref}}:{}})}await T.again(),this.tell("saved",{id:f.id,name:f.name})}catch(d){const o=k(d),t=G(d),f=t.includes("name")?"name":t.includes("add")||C(d)==="virtual_both_sides"?"meters":"all";this.wrong={name:"",meters:"",all:"",[f]:o,again:C(d)==="revision_conflict"}}finally{this.busy=!1}}}async erase(){const{one:e}=this;if(!(!e||this.busy)&&await J({heading:a("removeTitle"),body:a("removeAsk",{name:e.name}),confirmLabel:a("remove"),danger:!0})){this.busy=!0;try{await y().remove(e.id,e.revision),await T.again(),this.tell("removed",{id:e.id,name:e.name})}catch(s){this.wrong={name:"",meters:"",all:k(s),again:C(s)==="revision_conflict"}}finally{this.busy=!1}}}tell(e,s){this.dispatchEvent(new CustomEvent(e,{detail:s}))}render(){const e=a(this.edit?"makeEdit":"makeNew");return l`<sw-dialog open xl data-vm-dialog heading=${e} subheading=${a("makeSub")} ?locked=${this.busy} @close=${s=>{s.stopPropagation(),this.tell("close")}}>
      ${this.phase==="loading"?l`<sw-state-panel compact state="loading"></sw-state-panel>`:this.phase==="failed"?l`<sw-state-panel compact state="error" heading=${a("failed")} hint=${this.error} actionLabel=${a("retry")} @action=${()=>void this.load()}></sw-state-panel>`:l`<div class="two">${this.form()}${this.see()}</div>`}
      ${this.wrong.all?l`<div slot="footer" style="flex:1 1 100%;min-inline-size:0" role="alert" data-vm-error><p class="no">${this.wrong.all}${this.wrong.again?l` <button type="button" class="link" data-vm-reload @click=${()=>void this.load()}>${a("reload")}</button>`:p}</p></div>`:p}
      ${this.edit?l`<sw-button slot="footer" variant="ghost" icon="trash" data-vm-remove ?disabled=${this.busy||!this.one} @click=${()=>void this.erase()}>${a("remove")}</sw-button>`:p}
      <sw-button slot="footer" variant="primary" data-vm-save ?disabled=${this.busy||this.phase!=="ready"} @click=${()=>void this.save()}>${a("save")}</sw-button>
      <sw-button slot="footer" ?disabled=${this.busy} @click=${()=>this.tell("close")}>${a("cancel")}</sw-button></sw-dialog>`}form(){const e=this.edit||this.from?[]:j(this.offers.filter(r=>!r.made_as)),s=this.allIdeas||e.length<=E+1?e:e.slice(0,E),{wrong:i}=this;return l`<div class="form">
      ${e.length?l`<div class="offers" data-vm-offers><span>${a("ideas")}</span>${s.map(({offer:r,name:d})=>l`<button type="button" data-offer=${`${r.kind}:${r.ref}`} aria-pressed=${String(this.offer===r)} title=${d} @click=${()=>this.take(r,d)}>${d}</button>`)}
        ${s.length<e.length?l`<button type="button" class="more" data-vm-more-offers @click=${()=>this.allIdeas=!0}>${a("allIdeas")}</button>`:p}</div>`:p}
      <div class="pair"><div><sw-field label=${a("name")}><input data-vm-name autocomplete="off" maxlength="120" .value=${this.name} placeholder=${a("nameLike")} aria-invalid=${i.name?"true":p}
          @input=${r=>{this.name=r.target.value,i.name&&(this.wrong={...i,name:""})}} /></sw-field>${i.name?l`<p class="no" role="alert" data-vm-name-error>${i.name}</p>`:p}</div>
        ${this.placeField()}</div>
      ${this.formula?l`<div class="box" data-vm-formula><p>${a("fromFormula")}</p><bdi>${this.formula.sentence}</bdi><button type="button" class="link" @click=${()=>this.set(D)}>${a("chooseAgain")}</button></div>`:l`${this.side("add")}${this.sharedToo()}${this.side("subtract")}`}
      ${i.meters?l`<p class="no" role="alert" data-vm-meters-error>${i.meters}</p>`:p}</div>`}placeField(){const e=this.places?.floors??[],{several:s}=this,i=[...new Map(e.map(t=>[t.building_id,t.building_name]))],r=(t,f)=>l`<option value=${t} ?selected=${t===this.place}>${f}</option>`,d=this.one?.place,o=this.place.startsWith("f:")&&!e.some(t=>t.id===this.place.slice(2))?r(this.place,d?.floor_name??""):p;return l`<sw-field label=${a("place")}><select data-vm-place @change=${t=>this.place=t.target.value}>
      ${r("",a(s?"wholeSite":"wholeBuilding"))}${o}
      ${s?i.map(([t,f])=>l`<optgroup label=${f}>${r(`b:${t}`,`${f}, ${a("wholeBuilding")}`)}${e.filter(u=>u.building_id===t).map(u=>r(`f:${u.id}`,`${u.name}, ${f}`))}</optgroup>`):e.map(t=>r(`f:${t.id}`,t.name))}</select></sw-field>`}sharedToo(){const e=this.offer?.shared??[];return e.length?l`<div class="shared" data-vm-shared><span>${a("sharedToo")}</span>${e.map(s=>l`<sw-checkbox label=${s.name} data-shared=${s.meter_id} ?checked=${this.sides.add.includes(s.meter_id)}
      @change=${i=>this.set(K(i)?M(this.sides,"add",[s.meter_id]):x(this.sides,[s.meter_id]))}></sw-checkbox>`)}</div>`:p}side(e){const s=e==="add",i=this.sides[e],r=this.sides[s?"subtract":"add"],d=j(Y(this.offers)).map((n,m)=>({...n,id:`${pe}${m}`})),o=d.filter(n=>n.offer.add.every(m=>i.includes(m))),t=new Set,f=o.filter(n=>n.offer.add.every(m=>t.has(m))?!1:(n.offer.add.forEach(m=>t.add(m)),!0)),u=i.filter(n=>!t.has(n)),v=this.open[e]||u.length<=_+1?u:u.slice(0,_),b=(n,m,g)=>l`<span class="one"><span class="cut" title=${n}>${n}</span>${m>1?l`<small>${m}</small>`:p}<button type="button" aria-label=${a("takeOut",{name:n})} title=${a("takeOut",{name:n})}
      @click=${()=>this.set(x(this.sides,g))}><sw-icon name="close" size="13"></sw-icon></button></span>`,$=[...new Map(this.list.map(n=>[n.floor_id??n.floor_name??"",n.floor_name??""]))],O=[...d.map(n=>({id:n.id,label:n.name,group:a("groups"),note:String(n.offer.add.length)})),...$.flatMap(([n,m])=>this.list.filter(g=>(g.floor_id??g.floor_name??"")===n).map(g=>({id:g.id,label:g.name,group:m||a("wholeBuilding"),...r.includes(g.id)?{note:a(s?"onOther":"onPlus")}:{}})))],N=n=>{const{id:m,ids:g=[]}=n.detail,S=d.find(P=>P.id===m);S?this.set(g.includes(m)?M(this.sides,e,S.offer.add):x(this.sides,S.offer.add)):this.set(re(this.sides,e,m?g.includes(m)?[...i,m]:i.filter(P=>P!==m):[]))},{ddStyle:I,ddSize:W,ddRing:A,ddPanel:L}=this.rows;return l`<div class="box" data-side=${e}><div class="bh"><span class="sign" aria-hidden="true">${s?"+":"−"}</span>${a(s?"plus":"minus")}<span class="push"></span>
        <sw-dropdown multiple icon="plus" label=${`${a("addMeters")}, ${a(s?"plus":"minus")}`} chip-text=${a("addMeters")} .items=${O} .values=${[...o.map(n=>n.id),...i]} .countBase=${-o.length}
          dd-style=${I} dd-size=${W} dd-ring=${A} dd-panel=${L} @change=${N}></sw-dropdown></div>
      <div class="chips">${i.length?p:a(s?"plusHint":"minusHint")}${f.map(n=>b(n.name,n.offer.add.length,n.offer.add))}${v.map(n=>b(this.meterName(n),1,[n]))}
        ${u.length>_+1?l`<button type="button" class="link" data-vm-all=${e} @click=${()=>this.open={...this.open,[e]:!this.open[e]}}>${this.open[e]?a("showLess"):a("more",{n:u.length-_})}</button>`:p}</div></div>`}see(){const e=this.result,s=e?.now.value??null;return l`<div class="see" data-vm-see aria-busy=${String(this.checking)}><h3>${a("resultNow")}${e?ee(e.now):p}</h3>
      ${e?l`<span class="num big ${s===null?"mut":""}" data-vm-value>${oe(s)}<span class="u">kW</span></span>
        <dl><dt>${a("today")}</dt><dd><span class="num">${q(e.today.value)}</span><span class="u">${a("kwh")}</span></dd><dt>${a("month")}</dt><dd><span class="num">${q(e.month.value)}</span><span class="u">${a("kwh")}</span></dd></dl>
        ${se(e.now)?l`<p data-vm-lack>${te(e.now)}.</p>`:p}
        ${ie(e.overlaps).map(i=>l`<div class="warn" role=${i.sure?"alert":"status"} ?data-maybe=${!i.sure} data-vm-twice><sw-icon name=${i.sure?"warning":"info"} size="16"></sw-icon><span>${i.text}</span>
          ${this.formula?p:(r=>l`<button type="button" class="link" data-vm-fix @click=${()=>this.set(x(this.sides,r.ids))}>${r.text}</button>`)(ae(this.sides,i,e.overlaps))}</div>`)}`:l`<p role="status" class=${this.noResult?"no":""}>${this.noResult||a(this.checking?"checking":"pickFirst")}</p>`}</div>`}};c.styles=[de,z`
      :host {
        display: contents;
      }
      .two {
        display: grid;
        grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
        gap: var(--sw-s-5);
        align-items: start;
      }
      .form {
        display: grid;
        gap: var(--sw-s-4);
        min-inline-size: 0;
      }
      .pair {
        display: grid;
        grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
        gap: var(--sw-s-3);
        align-items: start;
      }
      .offers {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .offers button {
        min-block-size: 2.25rem;
        max-inline-size: 100%;
        padding-inline: var(--sw-s-3);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        border: thin solid var(--sw-border-strong);
        border-radius: var(--sw-r-pill);
        background: var(--sw-surface);
        color: var(--sw-text);
        font: inherit;
        font-weight: var(--sw-fw-medium);
        cursor: pointer;
      }
      .offers button[aria-pressed='true'] {
        border-color: var(--sw-accent);
        background: var(--sw-accent-soft);
        color: var(--sw-accent-text);
      }
      button:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: 0.1rem;
      }
      @media (hover: hover) and (pointer: fine) {
        .offers button:hover {
          background: var(--sw-hover-wash);
        }
      }
      .box {
        display: grid;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        padding: var(--sw-s-3);
        border: thin solid var(--sw-border);
        border-radius: var(--sw-r-sm);
        background: var(--sw-surface-2);
      }
      .bh {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        font-weight: var(--sw-fw-semibold);
      }
      .bh .push {
        margin-inline-start: auto;
      }
      .sign {
        display: grid;
        place-items: center;
        inline-size: 1.5rem;
        block-size: 1.5rem;
        border-radius: 50%;
        background: var(--sw-surface-3);
        color: var(--sw-text-2);
        line-height: 1;
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-2);
        min-block-size: 2.25rem;
        align-items: center;
        color: var(--sw-text-3);
        font-size: var(--sw-fs-sm);
      }
      .one {
        display: inline-flex;
        align-items: center;
        min-inline-size: 0;
        max-inline-size: 100%;
        padding-inline-start: var(--sw-s-3);
        border: thin solid var(--sw-border-strong);
        border-radius: var(--sw-r-pill);
        background: var(--sw-surface);
        color: var(--sw-text);
        font-weight: var(--sw-fw-medium);
      }
      .one small {
        flex: none;
        margin-inline-start: 0.4em;
        color: var(--sw-text-3);
        font-size: inherit;
        font-weight: var(--sw-fw-regular);
      }
      .one button {
        display: grid;
        flex: none;
        place-items: center;
        inline-size: 2.1rem;
        block-size: 2.1rem;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: none;
        color: var(--sw-text-3);
        cursor: pointer;
      }
      .shared {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-1) var(--sw-s-4);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .see {
        display: grid;
        gap: var(--sw-s-3);
        min-inline-size: 0;
        padding: var(--sw-s-4);
        border-radius: var(--sw-r-lg);
        background: var(--sw-surface-2);
        border: thin solid var(--sw-border);
      }
      .see h3 {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--sw-s-2);
        min-block-size: 1.6rem;
        margin: 0;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text-2);
      }
      .big {
        justify-self: start;
        max-inline-size: 100%;
        font-size: 2.2rem;
        font-weight: var(--sw-fw-semibold);
        line-height: 1.1;
        letter-spacing: -0.02em;
      }
      dl {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: var(--sw-s-1) var(--sw-s-3);
        margin: 0;
        font-size: var(--sw-fs-md);
      }
      dt {
        color: var(--sw-text-2);
      }
      dd {
        margin: 0;
        justify-self: end;
        font-weight: var(--sw-fw-semibold);
      }
      p {
        margin: 0;
        font-size: var(--sw-fs-sm);
        line-height: 1.5;
        color: var(--sw-text-2);
        overflow-wrap: anywhere;
      }
      p.no {
        margin-block-start: var(--sw-s-1);
        color: var(--sw-danger-text);
      }
      .warn {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: var(--sw-s-1) var(--sw-s-2);
        padding: var(--sw-s-2) var(--sw-s-3);
        border-radius: var(--sw-r-sm);
        background: var(--sw-warning-soft);
        color: var(--sw-warning-text);
      }
      .warn[data-maybe] {
        background: var(--sw-surface-3);
        color: var(--sw-text-2);
      }
      .link {
        justify-self: start;
        min-block-size: 2.25rem;
        padding: 0;
        border: 0;
        background: none;
        color: var(--sw-accent-text);
        font: inherit;
        font-weight: var(--sw-fw-semibold);
        text-align: start;
        text-decoration: underline;
        text-underline-offset: 0.2em;
        cursor: pointer;
      }
      .warn .link {
        grid-column: 2;
        color: inherit;
      }
      @media (max-width: 47.5rem) {
        .two,
        .pair {
          grid-template-columns: minmax(0, 1fr);
        }
        .two {
          gap: var(--sw-s-4);
        }
        /* under the two sides, before the numbers: seen without scrolling down to the end of them */
        .see .warn {
          order: -1;
        }
        .one button {
          inline-size: 2.75rem;
          block-size: 2.75rem;
        }
        .offers button,
        .link {
          min-block-size: 2.75rem;
        }
      }
    `];h([R()],c.prototype,"edit",2);h([R({attribute:!1})],c.prototype,"meters",2);h([R({attribute:!1})],c.prototype,"from",2);h([w()],c.prototype,"phase",2);h([w()],c.prototype,"error",2);h([w()],c.prototype,"list",2);h([w()],c.prototype,"offers",2);h([w()],c.prototype,"places",2);h([w()],c.prototype,"one",2);h([w()],c.prototype,"name",2);h([w()],c.prototype,"place",2);h([w()],c.prototype,"sides",2);h([w()],c.prototype,"formula",2);h([w()],c.prototype,"offer",2);h([w()],c.prototype,"result",2);h([w()],c.prototype,"checking",2);h([w()],c.prototype,"noResult",2);h([w()],c.prototype,"wrong",2);h([w()],c.prototype,"busy",2);h([w()],c.prototype,"open",2);h([w()],c.prototype,"allIdeas",2);c=h([Z("vm-dialog")],c);const xe=Object.freeze(Object.defineProperty({__proto__:null,get VmDialog(){return c}},Symbol.toStringTag,{value:"Module"}));export{ce as T,ye as c,xe as d,de as m,ke as s};
