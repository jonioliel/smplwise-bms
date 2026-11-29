const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as b}from"./sw-logo-art-PLtEZJxU.js";import{j as C,z as f,k as p,a as P,hS as H,q as x,hT as T,hU as D,A as u,av as t,b as r,hV as U,hW as I,aj as $,aE as W,m as j,af as w,bh as A,cd as S,ce as B,F as V,bx as M}from"./index-C9oPhFQB.js";var q=Object.defineProperty,J=Object.getOwnPropertyDescriptor,m=(e,o,a,n)=>{for(var h=n>1?void 0:n?J(o,a):o,l=e.length-1,i;l>=0;l--)(i=e[l])&&(h=(n?i(o,a,h):i(h))||h);return n&&h&&q(o,a,h),h};let E=null;const K={manual:"homeLinkSrcManual",link:"homeLinkSrcLink",map:"homeLinkSrcMap",level:"homeLinkSrcLevel",name:"homeLinkSrcName"};let c=class extends P{constructor(){super(...arguments),this.floors=[],this.floorNames=new Map,this.tree=null,this.links=null,this.singleBuilding=!0,this.demo=!1,this.haFloors=[],this.modes={},this.busy=!1,this.error="",this.view=E,this.seeded="",this.seededWithRows=!1,this.reading=!1}willUpdate(){this.floor&&(this.seeded!==this.floor.id||!this.seededWithRows&&this.links!==null)&&(this.seeded=this.floor.id,this.seededWithRows=this.links!==null,this.haFloors=this.savedHaFloors(),this.modes={})}get rowsUnknown(){return!this.demo&&this.links===null}async readRows(){this.reading=!0,this.error="";try{this.links=await H()}catch(e){this.error=x(e)}finally{this.reading=!1}}savedHaFloors(){return(this.links?.floors??[]).filter(e=>e.floor_id===this.floor.id).map(e=>e.ha_floor_id)}draft(e=this.modes,o=this.haFloors){const a=this.floor.id,n=(this.links?.floors??[]).filter(l=>l.floor_id!==a&&!o.includes(l.ha_floor_id));for(const l of o)n.push({ha_floor_id:l,floor_id:a});const h=new Map((this.links?.areas??[]).map(l=>[l.area_id,l.floor_id]));for(const[l,i]of Object.entries(e))i==="auto"?h.delete(l):h.set(l,i==="include"?a:null);return{floors:n,areas:[...h.entries()].map(([l,i])=>({area_id:l,floor_id:i}))}}matchAll(e=this.modes,o=this.haFloors){return T(this.floors,this.tree,{links:this.draft(e,o),singleBuilding:this.singleBuilding})}dropArea(e){const o={...this.modes,[e]:"auto"},a=this.matchAll(o).get(this.floor.id).areas.some(n=>n.area.area_id===e);this.modes=a?{...this.modes,[e]:"exclude"}:o}reset(){const e={};for(const o of this.links?.areas??[])o.floor_id===this.floor.id&&(e[o.area_id]="auto");for(const o of this.matchAll().get(this.floor.id).excluded)e[o.area.area_id]="auto";this.haFloors=[],this.modes=e}async save(){this.busy=!0,this.error="";try{if(this.rowsUnknown)return;const e=JSON.stringify([...this.haFloors].sort())!==JSON.stringify(this.savedHaFloors().sort()),o={areas:this.modes};e&&(o.ha_floor_ids=this.haFloors,this.haFloors.length||(o.clear_ha_floors=!0));const a=await D(this.floor.id,o);this.dispatchEvent(new CustomEvent("saved",{detail:{links:a},bubbles:!0,composed:!0}))}catch(e){this.error=x(e)}finally{this.busy=!1}}connectedCallback(){super.connectedCallback(),!this.view&&b(()=>import("./sw-xsection-BmR3pNnO.js"),__vite__mapDeps([0]),import.meta.url).then(e=>{E=e,this.view=e},e=>console.warn("cross-section chunk failed to load",e))}render(){const e=this.view;if(!e)return u;const o=this.floor,a=this.tree,n=()=>this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}));if(!a)return r`<sw-dialog open heading=${t("homeLinkTitle")} subheading=${t("homeLinkSub",{name:o.name})} data-home-link>
        <div class="none">${t("homeLinkNoTree")}</div>
        <sw-button slot="footer" variant="ghost" @click=${n}>${t("homeLinkCancel")}</sw-button>
      </sw-dialog>`;if(this.rowsUnknown)return r`<sw-dialog open heading=${t("homeLinkTitle")} subheading=${t("homeLinkSub",{name:o.name})} data-home-link>
        <div class="none" data-home-links-unknown>${t("homeLinkRowsUnknown")}</div>
        ${this.error?r`<div class="err">${this.error}</div>`:u}
        <sw-button slot="footer" variant="ghost" @click=${n}>${t("homeLinkCancel")}</sw-button>
        <sw-button slot="footer" variant="primary" data-home-links-retry ?disabled=${this.reading} @click=${()=>void this.readRows()}>${t("homeLinkRowsRetry")}</sw-button>
      </sw-dialog>`;const h=this.draft(),l=this.matchAll(),i=l.get(o.id),_=U(a),R=new Map(_.map(s=>[s.floor_id,s.name])),y=new Map(h.floors.map(s=>[s.ha_floor_id,s.floor_id])),L=s=>s?this.floorNames.get(s)??this.floors.find(d=>d.id===s)?.name??s:t("homeLinkUnassigned"),g=new Map;for(const s of this.floors)if(s.id!==o.id)for(const d of l.get(s.id)?.areas??[])g.set(d.area.area_id,s.name);const O=new Set(i.areas.map(s=>s.area.area_id)),k=new Map;for(const s of I(a)){if(O.has(s.area.area_id)||s.area.map?.floor_id)continue;const d=s.haFloorId?R.get(s.haFloorId)??s.haFloorId:t("homeLinkNoFloor");k.set(d,[...k.get(d)??[],s])}const F=e.matchLine(i),z=Object.keys(this.modes).length>0||JSON.stringify([...this.haFloors].sort())!==JSON.stringify(this.savedHaFloors().sort()),N=this.haFloors.length>0||h.areas.some(s=>s.floor_id===o.id)||i.excluded.length>0;return r`<sw-dialog open heading=${t("homeLinkTitle")} subheading=${t("homeLinkSub",{name:o.name})} data-home-link>
      <div class="sec first">
        <h3>${t("homeLinkFloors",{n:i.haFloors.length})}</h3>
        ${i.haFloors.length?r`<ul data-home-floors>${i.haFloors.map(s=>r`<li data-home-floor=${s.id}>
              <span class="n" dir="auto">${$(s.name)}</span>
              <span class="tag" data-src=${i.how??""}>${i.how==="link"?t("matchLink"):`${t("homeLinkSrcAuto")} · ${t(e.HOW_KEY[i.how??"level"])}`}</span>
              ${i.how==="link"?r`<sw-button size="sm" variant="ghost" icon="close" data-home-floor-remove=${s.id} @click=${()=>this.haFloors=this.haFloors.filter(d=>d!==s.id)}>${t("homeLinkRemove")}</sw-button>`:r`<span></span>`}
            </li>`)}</ul>`:r`<div class="none">${t("homeLinkFloorsNone")}</div>`}
        ${i.suggestion?r`<div class="sug" data-home-suggest><span>${t("homeLinkSuggest",{floor:i.suggestion.haFloorName,how:t(e.HOW_KEY[i.suggestion.why])})}</span>
              <sw-button size="sm" variant="primary" data-home-confirm @click=${()=>this.haFloors=[...this.haFloors,i.suggestion.haFloorId]}>${t("homeLinkConfirm")}</sw-button></div>`:u}
        <sw-field label=${t("homeLinkAddFloor")} hint=${t("homeLinkAutoHint")}>
          <select data-home-floor-add @change=${s=>{const d=s.target;d.value&&!this.haFloors.includes(d.value)&&(this.haFloors=[...this.haFloors,d.value]),d.value=""}}>
            <option value="" selected>${t("homeLinkAddFloorPick")}</option>
            ${_.filter(s=>!this.haFloors.includes(s.floor_id)).map(s=>r`<option value=${s.floor_id}>${s.name}${s.level!==null?` · ${t("level",{n:W(s.level)})}`:""}${y.has(s.floor_id)?` ${t("homeLinkElsewhere",{floor:L(y.get(s.floor_id))})}`:""}</option>`)}
          </select>
        </sw-field>
      </div>
      ${F?r`<div class="now" data-home-now>${F.text}</div>`:u}
      <div class="sec">
        <h3>${t("homeLinkAreas",{n:i.areas.length})}</h3>
        ${i.areas.length?r`<ul data-home-areas>${i.areas.map(s=>r`<li data-home-area=${s.area.area_id}>
              <span class="n" dir="auto" title=${s.area.name}>${$(s.area.name)}</span>
              <span class="tag" data-src=${s.source}>${t(K[s.source])}</span>
              ${s.source==="map"?r`<span class="w" title=${t("homeLinkMapNote")}>${t("homeLinkSrcMap")}</span>`:r`<sw-button size="sm" variant="ghost" icon="close" data-home-remove=${s.area.area_id} @click=${()=>this.dropArea(s.area.area_id)}>${t("homeLinkRemove")}</sw-button>`}
            </li>`)}</ul>`:r`<div class="none">${t("homeLinkAreasNone")}</div>`}
      </div>
      ${i.excluded.length||i.missing.length?r`<div class="sec">
            <h3>${t("homeLinkExcluded")}</h3>
            <ul>
              ${i.excluded.map(s=>r`<li class="off" data-home-excluded=${s.area.area_id}><span class="n" dir="auto">${$(s.area.name)}</span>
                <span class="w">${s.to?t("homeLinkMovedTo",{floor:L(s.to)}):t("homeLinkUnassigned")}</span>
                <sw-button size="sm" variant="ghost" data-home-restore=${s.area.area_id} @click=${()=>this.modes={...this.modes,[s.area.area_id]:"auto"}}>${t("homeLinkRestore")}</sw-button></li>`)}
              ${i.missing.map(s=>r`<li class="off" data-home-missing=${s}><span class="n">${t("homeLinkMissing",{id:s})}</span><span></span>
                <sw-button size="sm" variant="ghost" @click=${()=>{this.haFloors=this.haFloors.filter(d=>d!==s),this.modes={...this.modes,[s]:"auto"}}}>${t("homeLinkRemove")}</sw-button></li>`)}
            </ul>
          </div>`:u}
      <div class="sec">
        <sw-field label=${t("homeLinkAdd")}>
          <select data-home-add @change=${s=>{const d=s.target;d.value&&(this.modes={...this.modes,[d.value]:"include"}),d.value=""}}>
            <option value="" selected>${t("homeLinkAddPick")}</option>
            ${[...k.entries()].map(([s,d])=>r`<optgroup label=${s}>${d.map(v=>r`<option value=${v.area.area_id}>${v.area.name}${g.has(v.area.area_id)?` ${t("homeLinkElsewhere",{floor:g.get(v.area.area_id)})}`:""}</option>`)}</optgroup>`)}
          </select>
        </sw-field>
      </div>
      ${this.error?r`<div class="err">${this.error}</div>`:u}
      ${this.demo?r`<div class="note">${t("homeLinkDemo")}</div>`:u}
      ${N?r`<sw-button slot="footer" variant="ghost" data-home-reset @click=${()=>this.reset()}>${t("homeLinkReset")}</sw-button>`:u}
      <sw-button slot="footer" variant="ghost" @click=${n}>${t("homeLinkCancel")}</sw-button>
      <sw-button slot="footer" variant="primary" data-home-save ?disabled=${this.busy||this.demo||!z} @click=${()=>this.save()}>${t("homeLinkSave")}</sw-button>
    </sw-dialog>`}};c.styles=C`
    :host { display: contents; }
    .sec { display: grid; gap: 8px; margin-block-start: 14px; }
    .sec.first { margin-block-start: 0; }
    h3 { margin: 0; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
    li { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 10px; min-block-size: 40px; padding: 0 6px 0 12px; border-radius: var(--sw-r-md); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); }
    li .n { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--sw-heading); font-weight: var(--sw-fw-medium); }
    li.off .n { color: var(--sw-text-3); }
    li .w { color: var(--sw-text-3); font-size: 12px; white-space: nowrap; }
    .tag { font-size: 11.5px; padding: 2px 8px; border-radius: 999px; background: var(--sw-surface); color: var(--sw-text-2); box-shadow: inset 0 0 0 1px var(--sw-border); white-space: nowrap; }
    .tag[data-src='manual'], .tag[data-src='link'] { background: var(--sw-accent-soft); color: var(--sw-accent-text, var(--sw-accent)); box-shadow: none; }
    .none, .now { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .none { color: var(--sw-text-3); }
    .sug { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 8px 12px; border-radius: var(--sw-r-md); background: var(--sw-accent-soft); font-size: var(--sw-fs-sm); color: var(--sw-text); }
    .sug span { flex: 1 1 200px; min-inline-size: 0; }
    .err { color: var(--sw-danger); font-size: var(--sw-fs-xs); margin-block-start: 10px; }
    .note { color: var(--sw-text-3); font-size: var(--sw-fs-xs); margin-block-start: 10px; }
    select { inline-size: 100%; }
  `;m([f({attribute:!1})],c.prototype,"floor",2);m([f({attribute:!1})],c.prototype,"floors",2);m([f({attribute:!1})],c.prototype,"floorNames",2);m([f({attribute:!1})],c.prototype,"tree",2);m([f({attribute:!1})],c.prototype,"links",2);m([f({type:Boolean})],c.prototype,"singleBuilding",2);m([f({type:Boolean})],c.prototype,"demo",2);m([p()],c.prototype,"haFloors",2);m([p()],c.prototype,"modes",2);m([p()],c.prototype,"busy",2);m([p()],c.prototype,"error",2);m([p()],c.prototype,"view",2);m([p()],c.prototype,"reading",2);c=m([j("sw-floor-home-link")],c);const Q=["required","skip"];function X(e,o){return(e??[]).filter(a=>a.id!==o)}function Z(e,o){if(!e)return{canMove:!1,needsAck:!1};const a=e.people.loses>0;return{canMove:e.can_move&&e.blockers.length===0&&(!a||o),needsAck:a}}function ee(e,o,a=6){const n=e.people.items.filter(i=>i.change===o),h=o==="loses"?e.people.loses:o==="gains"?e.people.gains:e.people.changes,l=n.slice(0,a);return{shown:l,more:Math.max(0,h-l.length)}}function se(e){const o=e.moves_with.records;return o.tickets+o.ticket_rfqs+o.maint_tasks+o.notices+o.incidents}function oe(e,o){if(!e)return{canEnable:!1,blocked:!1};const a=e.blocking>0;return{canEnable:!a&&o,blocked:a}}const te=e=>e!=="skip";function ae(e){const o={blocking:0,warning:1,info:2};return e.findings.map((a,n)=>({f:a,i:n})).sort((a,n)=>o[a.f.severity]-o[n.f.severity]||a.i-n.i).map(a=>a.f)}async function ie(e,o,a){return w()?A(S`floors/${e}/move-preview`+B({building:o})):(await b(async()=>{const{demoPreview:n}=await import("./mb-safety-demo-DzKk6NUa.js");return{demoPreview:n}},[],import.meta.url)).demoPreview(e,o,a)}async function re(e,o,a){if(!w())throw new Error("demo");return V(S`floors/${e}/move`,{building_id:o,preview_digest:a})}async function ne(){return w()?A("home/multi-building/check"):(await b(async()=>{const{demoCheck:e}=await import("./mb-safety-demo-DzKk6NUa.js");return{demoCheck:e}},[],import.meta.url)).demoCheck()}async function le(e){return w()?M("home/multi-building/review",{mode:e}):{mode:e}}const de=["on","off"];async function he(e){return w()?M("home/multi-building/filter",{mode:e}):{mode:e}}export{de as F,Q as R,Z as a,re as b,ee as c,oe as d,le as e,ne as l,X as m,te as n,ae as o,ie as p,se as r,he as s};
