const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as B}from"./sw-logo-art-PLtEZJxU.js";import{kx as ms,hj as I,zl as ds,zm as q,zn as D,kq as T,zo as fs,c$ as b,zp as gs,ky as ws,n as W,E as cs,o as m,a as Y,z as k,kv as hs,c as bs,u as us,aN as C,A as f,b as o,q as J,zq as vs,dL as $s,zr as ss,zs as ys,j6 as L,zt as ks,dg as es,at as ts,zu as _s,de as as,ae as xs,zv as zs,N,zw as Ss,zx as Rs,zy as Os,zz as Es,zA as ns,ki as Is,zB as Ts,zC as As,zD as Cs,zE as Fs,zF as Ds,aw as Ls,zG as is,zH as Ps,kt as Ns,ku as Ms}from"./index-BnthiMMC.js";import{c as V}from"./confirm-dialog-B0gvD0cK.js";import{l as qs,d as rs,o as js,n as Bs,R as Us,F as Hs,s as Gs,e as Vs}from"./mb-safety-DbzDGFMt.js";import{t as i}from"./system-b-C12QyTGR.js";import{l as M}from"./live-CHWCI2eL.js";import{t as d}from"./sub-areas-DO_PC7sm.js";import{t as x}from"./media-KPRejcfV.js";const Ee=["·","-",":"," "],Ks=s=>s?s.t==="b"?`b:${s.id}`:s.t==="new"?`n:${s.name}`:"none":"";function K(s,e){const t=new Map,n={},a=[];let r=0;for(const u of s){const c=ms(u,e);if(!c){a.push(u);continue}r+=1,c.sep&&(n[c.sep]=(n[c.sep]??0)+1);let h=t.get(c.token);h||t.set(c.token,h={token:c.token,floors:0,areas:0,samples:[],seps:{}}),u.kind==="floor"?h.floors+=1:h.areas+=1,h.samples.length<6&&h.samples.push(u.name),c.sep&&(h.seps[c.sep]=(h.seps[c.sep]??0)+1)}const l=[...t.values()].sort((u,c)=>c.floors+c.areas-(u.floors+u.areas)||u.token.localeCompare(c.token,"he"));return{total:s.length,marked:r,pct:s.length?Math.round(100*r/s.length):0,sepUse:n,tokens:l,unmarked:a}}function Ie(s){const e=["·","-",":"],t=[{position:"start",seps:e,kind:"any",marker:D.marker},{position:"end",seps:e,kind:"any",marker:D.marker},{position:"label",seps:e,kind:"any",marker:D.marker},{position:"word",seps:e,kind:"any",marker:D.marker}],n={};let a=t[0],r=-1,l=[-1,0,0];const u=(c,h)=>c[0]!==h[0]?c[0]>h[0]:c[1]!==h[1]?c[1]<h[1]:c[2]<h[2];for(const c of t){const h=K(s,c);n[c.position]=h.pct;const g=h.tokens.length?h.tokens.reduce((v,z)=>v+z.token.length,0)/h.tokens.length:0,p=[h.pct,h.tokens.length,g];u(p,l)&&(a=c,r=h.pct,l=p)}if(a.position==="start"||a.position==="end"){const c=K(s,a).sepUse,h=e.filter(g=>c[g]);a={...a,seps:h.length?h:["·"]}}return{spec:a,pct:Math.max(0,r),alternatives:n}}function Xs(s,e,t){const n=[],a=new Set,r=(l,u,c)=>{if(a.has(l))return;a.add(l);const h=ds(l,e,t),g=!!h&&h.t!=="none"&&n.some(p=>q(p.target,h));n.push({token:l,stat:u,target:h,own:!!e.tokens[l],merged:g,manual:c})};for(const l of s.tokens)r(l.token,l,e.manual_tokens.includes(l.token));for(const l of e.manual_tokens)r(l,{token:l,floors:0,areas:0,samples:[],seps:{}},!0);return n}function Te(s,e,t,n){const a=ds(t,s,n);return!a||e===t?s:{...s,tokens:{...s.tokens,[e]:a}}}function Ae(s,e,t){const n={};for(const a of e.rules)n[a.id]={floors:0,areas:0};for(const a of s){const r=fs(a,e,t).find(u=>u.to);if(!r)continue;const l=n[r.rule.id]??={floors:0,areas:0};a.kind==="floor"?l.floors+=1:l.areas+=1}return n}function Ce(s,e,t){if(e===t||e<0||t<0||e>=s.length||t>=s.length)return s;const n=[...s],[a]=n.splice(e,1);return n.splice(t,0,a),n}function Fe(s){return s.new_token==="existing_first"?["existing","new","none"]:s.new_token==="unassigned_first"?["none","new","existing"]:["new","existing","none"]}const os=s=>s.conflict?.options[0]??s.to;function De(s,e){const t=new Map,n=[];for(const a of s){const r=e.get(I(a));if(!(!r||!r.open||!r.conflict)){if(r.conflict.kind==="unknown_token"&&r.conflict.token){const l=t.get(r.conflict.token);if(l)l.count+=1;else{const u={key:`t:${r.conflict.token}`,kind:"unknown_token",item:a,token:r.conflict.token,count:1,conflict:r.conflict,res:r};t.set(r.conflict.token,u),n.push(u)}continue}n.push({key:I(a),kind:r.conflict.kind,item:a,count:1,conflict:r.conflict,res:r})}}return n.sort((a,r)=>(a.item?.kind==="floor"?0:1)-(r.item?.kind==="floor"?0:1)||(a.item?.name??"").localeCompare(r.item?.name??"","he"))}function Ws(s,e,t){return e.key.startsWith("t:")&&e.token?{...s,tokens:{...s.tokens,[e.token]:t}}:{...s,decisions:{...s.decisions,[e.key]:t}}}function Le(s,e){let t=s;for(const n of e)t=Ws(t,n,{t:"none"});return t}function Pe(s,e,t,n){const a=Object.keys(t.decisions);if(!a.length)return 0;const r=h=>({...h,decisions:{}}),l=T(s,r(e),n),u=T(s,r(t),n);let c=0;for(const h of a){const g=l.get(h),p=u.get(h);if(!p)continue;const v=g?os(g):null,z=os(p);!q(v,z)&&!q(z,t.decisions[h])&&(c+=1)}return c}function Ys(s,e,t,n=[]){const a=new Map,r=g=>{const p=Ks(g);let v=a.get(p);return v||a.set(p,v={key:p,target:g,floors:0,areas:0,manual:0,byFloor:0,tokens:[]}),v};for(const g of t)r({t:"b",id:g.id});const l={floors:0,areas:0};let u=0,c=0,h=0;for(const g of s){const p=e.get(I(g));if(!p)continue;if(p.open&&(u+=1),p.src==="manual"&&(c+=1),p.src==="floor"&&(h+=1),p.open||!p.to||p.to.t==="none"){g.kind==="floor"?l.floors+=1:l.areas+=1;continue}const v=r(p.to);g.kind==="floor"?v.floors+=1:v.areas+=1,p.src==="manual"&&(v.manual+=1),p.src==="floor"&&(v.byFloor+=1)}for(const g of n)g.target&&g.target.t!=="none"&&r(g.target).tokens.push(g.token);return{buildings:[...a.values()],unassigned:l,open:u,manual:c,byFloor:h,total:s.length}}function ls(s,e,t){const n=e.tokens[s.trim()];if(n)return n;const a=gs(s,t);return a?{t:"b",id:a.id}:null}function Js(s,e){if(!s||s.src!=="rule"||!s.to)return!1;const t=(e.advanced?e.rules:[ws]).find(n=>n.id===s.rule);return!!t&&(t.kind==="label"||t.kind==="table"&&e.spec.position==="label")}function Qs(s,e,t,n,a){const r=s.filter(p=>p.kind==="area"),l=new Map;for(const p of a??[])l.set(p.name.trim(),{name:p.name,color:p.color,areas:0,byLabel:0,agrees:0,differs:0,to:ls(p.name,t,n)});let u=0,c=0,h=0;for(const p of r){const v=[...new Set((p.labels??[]).map(E=>E.trim()).filter(Boolean))];if(!v.length)continue;u+=1;const z=e.get(I(p)),Q=Js(z,t);Q&&(c+=1);let Z=!1;for(const E of v){let S=l.get(E);S||l.set(E,S={name:E,color:null,areas:0,byLabel:0,agrees:0,differs:0,to:ls(E,t,n)}),S.areas+=1,Q?S.byLabel+=1:S.to&&S.to.t!=="none"&&z?.to&&z.to.t!=="none"&&(q(S.to,z.to)?S.agrees+=1:(S.differs+=1,Z=!0))}(Z||z?.conflict?.kind==="label")&&(h+=1)}const g=[...l.values()].sort((p,v)=>(v.areas>0?1:0)-(p.areas>0?1:0));return{synced:a!=null,areas:r.length,labelled:u,byLabel:c,differs:h,rows:g}}function Zs(s){if(!s.synced)return b('תוויות: עדיין לא נקראו ממערכת הבית, ולכן כללי "בתווית" לא נבדקים כאן.');const e=s.rows.length;if(!s.labelled)return e?b("תוויות: יש {known} {v} במערכת הבית, אבל אף אזור לא מסומן באחת מהן.",{known:e,v:e===1?b("תווית"):b("תוויות")}):b("תוויות: אין תוויות במערכת הבית.");const t=s.rows.filter(a=>a.areas>0).slice(0,3).map(a=>`${a.name} (${a.areas})`).join(", "),n=[b("תוויות: {labelled} מתוך {areas} אזורים מסומנים בתווית - {top}{v}",{labelled:s.labelled,areas:s.areas,top:t,v:s.rows.filter(a=>a.areas>0).length>3?b(" ועוד"):""})];return n.push(s.byLabel?b("{byLabel} משויכים לפי התווית",{byLabel:s.byLabel}):b("אף אזור לא משויך לפי התווית")),s.differs&&n.push(b("ב-{differs} התווית מצביעה על בניין אחר מהשם",{differs:s.differs})),`${n.join("; ")}.`}function se(s,e){const t=s.floors.filter(c=>e.has(`f:${c.ha_floor_id}`)),n=s.areas.filter(c=>e.has(`a:${c.area_id}`)),a=new Set([...t.map(c=>c.floor),...n.map(c=>c.floor)].filter(c=>typeof c=="string")),r=s.new_floors.filter(c=>a.has(`new:${c.key}`)),l=new Set([...r.map(c=>c.building),...n.map(c=>c.building).filter(c=>!!c)]),u=s.new_buildings.filter(c=>l.has(`new:${c.key}`));return{...s,floors:t,areas:n,new_floors:r,new_buildings:u}}function ee(s){let e=0,t=0;for(const n of s){if(n.kind!=="auto")break;const a=r=>typeof n.summary[r]=="number"?n.summary[r]:0;e+=n.summary.auto_added===void 0?a("confirmed"):a("auto_areas"),t+=a("auto_floors")}return{areas:e,floors:t}}function te(s){const e=ee(s.versions);if(!e.areas&&!e.floors)return"";const t=e.areas===1?b("אזור אחד"):b("{areas} אזורים",{areas:e.areas}),n=e.floors===1?b("קומה אחת"):b("{floors} קומות",{floors:e.floors}),a=e.areas&&e.floors?`${t} ${e.floors===1?b("וקומה אחת"):b("ו-{floors} קומות",{floors:e.floors})}`:e.areas?t:n;return b("{v} אוטומטית {what}",{v:e.areas+e.floors>1?b("נוספו"):e.areas?b("נוסף"):b("נוספה"),what:a})}var ae=Object.defineProperty,ne=Object.getOwnPropertyDescriptor,A=(s,e,t,n)=>{for(var a=n>1?void 0:n?ne(e,t):e,r=s.length-1,l;r>=0;r--)(l=s[r])&&(a=(n?l(e,t,a):l(a))||a);return n&&a&&ae(e,t,a),a};const R=(s,e)=>typeof s[e]=="string"?s[e]:"",F=(s,e)=>typeof s[e]=="number"?s[e]:0,U=(s,e=4)=>{const t=Array.isArray(s)?s.filter(n=>typeof n=="string"):[];return t.length>e?`${t.slice(0,e).join(", ")} ${i("ועוד {n}",{n:t.length-e})}`:t.join(", ")};let O=class extends Y{constructor(){super(...arguments),this.open=!1,this.report=null,this.ack=!1,this.busy=!1,this.error=""}willUpdate(s){s.has("open")&&this.open&&(this.report=null,this.ack=!1,this.error="",this.load())}async load(){try{this.report=await qs()}catch(s){this.error=k(s)}}async enable(){const s=this.report;if(!(!s||!rs(s,this.ack).canEnable||this.busy)){this.busy=!0,this.error="";try{const e=await hs(!0,s.digest);this.dispatchEvent(new CustomEvent("enabled",{detail:e}))}catch(e){e instanceof bs&&(e.code==="check_stale"||e.code==="check_blocked")&&(this.ack=!1,await this.load()),this.error=k(e)}finally{this.busy=!1}}}close(){this.dispatchEvent(new CustomEvent("close"))}when(s){const e=new Date(s);return Number.isNaN(e.getTime())?s:e.toLocaleString(us(),{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}words(s){const e=s.items,t=C(s.count),n=a=>s.count>a.length&&a.length>=4?[...a.slice(0,4),i("ועוד {n}",{n:C(s.count-4)})]:a.slice(0,4);switch(s.code){case"entity_cross_building":return{title:i("{n} התקנים מוצבים במפה של בניין אחד, אבל האזור ממופה לבניין אחר",{n:t}),lines:n(e.map(a=>i("{name}: במפה של {placed}, ממופה ל{building} (אזור {area})",{name:R(a,"name"),placed:R(a,"placed_in"),building:R(a,"building"),area:R(a,"area")})))};case"reach_gain":return{title:i("{n} התקנים יתווספו למי שיש לו הרשאה לבניין",{n:t}),lines:e.map(a=>`${i("{building}: {devices} התקנים",{building:R(a,"name"),devices:C(F(a,"devices"))})}${F(a,"sensitive")?` · ${i("{n} רגישים ({names})",{n:C(F(a,"sensitive")),names:U(a.sensitive_names,2)})}`:""} · ${F(a,"holders")?i("בעלי הרשאה: {names}",{names:U(a.holder_names)}):i("אין בעלי הרשאה לבניין")}`).slice(0,6)};case"single_building":return{title:i("באתר יש בניין אחד. המסך הראשי לא ישתנה, אבל המיפוי ייכנס להרשאות לפי בניין."),lines:[]};case"mapping_empty":return{title:i("שום אזור עוד לא ממופה לבניין, ולכן ההפעלה לא תשנה כלום."),lines:[]};case"unmapped_areas":return{title:i("{n} אזורים עם התקנים לא שייכים לאף בניין",{n:t}),lines:[U(e.map(a=>R(a,"name")),8)]};case"versions_since":return{title:i("{n} גרסאות מיפוי הוחלו מאז ההפעלה האחרונה",{n:t}),lines:n(e.map(a=>i("גרסה {number} · {when} · {by}",{number:C(F(a,"number")),when:this.when(R(a,"created_at")),by:R(a,"by")})))};case"stale_rows":return{title:i("{n} שורות מיפוי מצביעות על קומה או בניין שנמחקו. שורה כזו לא נחשבת.",{n:t}),lines:[]};default:return{title:s.code,lines:[]}}}renderFinding(s){const e=this.words(s),t=s.severity==="blocking"?"warning":s.severity==="warning"?"info":"check",n=s.severity==="blocking"?i("חוסם"):s.severity==="warning"?i("לבדיקה"):i("לידיעה");return o`<div class="f ${s.severity}" data-mb-finding=${s.code} data-severity=${s.severity}>
      <sw-icon name=${t} size=${16}></sw-icon>
      <span><b>${e.title}</b><span class="sev">${n}</span></span>
      ${e.lines.length?o`<ul>${e.lines.map(a=>o`<li>${a}</li>`)}</ul>`:f}
    </div>`}render(){if(!this.open)return f;const s=this.report,e=rs(s,this.ack);return o`<sw-dialog open wide heading=${i("בדיקה לפני הפעלת ריבוי בניינים")} subheading=${i("מה ישתנה בהרשאות ובמסך הראשי כשמפעילים")} data-mb-check @close=${t=>{t.stopPropagation(),this.close()}}>
      ${s?o`<p class="lead">${s.reach_mode==="map_and_mapping"?i("אחרי ההפעלה, מי שיש לו הרשאה לבניין יגיע גם להתקנים שהאזור שלהם ממופה לבניין. עברו על הממצאים לפני שמפעילים."):i("ההרשאה לבניין היא לפי מיקום במפה בלבד, ולכן המיפוי לא מוסיף הרשאות. עברו על הממצאים לפני שמפעילים.")}</p>
          <div class="list" data-mb-findings>
            ${s.findings.length?js(s).map(t=>this.renderFinding(t)):o`<div class="ok" data-mb-clean>${i("לא נמצא שום דבר שדורש בדיקה.")}</div>`}
          </div>
          ${e.blocked?o`<div class="err" role="alert" data-mb-blocked>${i("יש ממצא חוסם. תקנו אותו במפה או במיפוי, ואז בדקו שוב. מנהל מערכת יכול גם להגדיר לדלג על הבדיקה.")}</div>`:o`<sw-toggle class="ack" data-mb-ack .checked=${this.ack} label=${i("עברתי על הממצאים")} @change=${t=>{t.stopPropagation(),this.ack=t.detail.checked}}></sw-toggle>`}`:this.error?f:o`<div class="msg">${i("בודק…")}</div>`}
      ${this.error?o`<div class="err" role="alert">${this.error}</div>`:f}
      <sw-button slot="footer" variant="ghost" @click=${()=>this.close()}>${i("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" icon="building" data-mb-enable ?disabled=${!e.canEnable||this.busy} @click=${()=>void this.enable()}>${i("הפעל ריבוי בניינים")}</sw-button>
    </sw-dialog>`}};O.styles=W`
    .lead {
      margin: 0 0 var(--sw-s-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .list {
      display: grid;
      gap: var(--sw-s-2);
    }
    .f {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: var(--sw-s-1) var(--sw-s-3);
      align-items: start;
      padding: var(--sw-s-3);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      font-size: var(--sw-fs-sm);
    }
    .f.blocking {
      background: var(--sw-danger-soft);
    }
    .f.warning {
      background: var(--sw-warning-soft);
    }
    .f > sw-icon {
      margin-block-start: calc(var(--sw-s-1) / 2);
      color: var(--sw-text-2);
    }
    .f.blocking > sw-icon {
      color: var(--sw-danger-text, var(--sw-danger));
    }
    .f.warning > sw-icon {
      color: var(--sw-warning-text);
    }
    .f b {
      color: var(--sw-heading);
    }
    .f .sev {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      margin-inline-start: var(--sw-s-1h);
      color: var(--sw-text-2);
    }
    .f.blocking .sev {
      color: var(--sw-danger-text, var(--sw-danger));
    }
    .f ul {
      grid-column: 2;
      margin: 0;
      padding: 0;
      list-style: none;
      display: grid;
      gap: calc(var(--sw-s-1) / 2);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      overflow-wrap: anywhere;
    }
    .ok {
      padding: var(--sw-s-3);
      border-radius: var(--sw-r-md);
      background: var(--sw-accent-soft);
      font-size: var(--sw-fs-sm);
    }
    .ack {
      display: block;
      margin-block-start: var(--sw-s-3);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    .msg {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .err {
      color: var(--sw-danger-text, var(--sw-danger));
      font-size: var(--sw-fs-sm);
      margin-block-start: var(--sw-s-2);
    }
  `;A([cs({type:Boolean})],O.prototype,"open",2);A([m()],O.prototype,"report",2);A([m()],O.prototype,"ack",2);A([m()],O.prototype,"busy",2);A([m()],O.prototype,"error",2);O=A([J("mb-enable-check")],O);var ie=Object.defineProperty,re=Object.getOwnPropertyDescriptor,_=(s,e,t,n)=>{for(var a=n>1?void 0:n?re(e,t):e,r=s.length-1,l;r>=0;r--)(l=s[r])&&(a=(n?l(e,t,a):l(a))||a);return n&&a&&ie(e,t,a),a};const oe=4;function le(s,e){const t=e.trim(),n=/^(\d+)\s*[-–]\s*(\d+)$/.exec(t);if(!n)return!t||s.toLocaleLowerCase().includes(t.toLocaleLowerCase());const a=Number(/\d+/.exec(s)?.[0]??NaN),[r,l]=[Number(n[1]),Number(n[2])];return a>=Math.min(r,l)&&a<=Math.max(r,l)}function de(s){return(s.find(e=>e.sub_areas.length)??[...s].sort((e,t)=>t.rooms.length-e.rooms.length)[0])?.floor_id??""}let $=class extends Y{constructor(){super(...arguments),this.data=null,this.failed="",this.error="",this.busy=!1,this.floorId="",this.show="all",this.picked=new Set,this.q="",this.name="",this.renaming=null,this.phoneTab="subs",this.sheet=!1,this.undo=null,this.lostTo={},this.last="",this.roomsText=s=>s?d("{n} חדרים",{n:s}):d("אין חדרים")}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.failed="";try{const s=await vs(),e=s.floors.filter(n=>n.rooms.length||n.sub_areas.length);this.data={...s,floors:e.map(n=>({...n,rooms:[...n.rooms].sort($s)}))},e.some(n=>n.floor_id===this.floorId)||(this.floorId=de(e)),this.show!=="all"&&this.show!=="none"&&!this.floor?.sub_areas.some(n=>n.sub_area_id===this.show)&&(this.show="all"),this.floor?.sub_areas.length||(this.show="all");const t=new Set(this.floor?.rooms.map(n=>n.area_id));this.picked=new Set([...this.picked].filter(n=>t.has(n)))}catch(s){this.data=null,this.failed=k(s)}}async run(s){if(this.busy)return!1;this.busy=!0,this.error="";let e=!0;try{await s()}catch(t){e=!1,this.error=k(t)}return await this.load(),this.busy=!1,e}get floor(){return this.data?.floors.find(s=>s.floor_id===this.floorId)}get subs(){return this.floor?.sub_areas??[]}subOf(s){return this.subs.find(e=>e.area_ids.includes(s))}roomsIn(s){const e=this.floor?.rooms??[];return s==="all"?e:e.filter(t=>(this.subOf(t.area_id)?.sub_area_id??"none")===s)}listed(){return this.roomsIn(this.show).filter(s=>le(s.name,this.q))}choose(s){this.show=s,this.picked=new Set,this.q="",this.renaming=null}chooseFloor(s){s!==this.floorId&&(this.floorId=s,this.choose("all"),this.undo=null,this.error="")}pick(s,e,t){const n=new Set(this.picked),a=this.listed().map(u=>u.area_id),[r,l]=[a.indexOf(this.last),a.indexOf(s.area_id)];for(const u of t&&r>=0?a.slice(Math.min(r,l),Math.max(r,l)+1):[s.area_id])e?n.add(u):n.delete(u);this.last=s.area_id,this.picked=n}async move(s){const e=[...this.picked],t=e.map(r=>[r,this.subOf(r)?.sub_area_id??null]);if(this.sheet=!1,this.undo=null,!e.length||!await this.run(()=>ss(s?.sub_area_id??null,e)))return;const n=e.length,a=s?n===1?d("חדר אחד עבר אל {to}",{to:s.name}):d("{n} חדרים עברו אל {to}",{n,to:s.name}):n===1?d("חדר אחד יצא מתת האזור"):d("{n} חדרים יצאו מתת האזור",{n});this.undo={text:a,from:t},this.picked=new Set,this.q=""}async takeBack(){const s=this.undo?.from??[];this.undo=null,await this.run(async()=>{for(const e of new Set(s.map(([,t])=>t)))await ss(e,s.filter(([,t])=>t===e).map(([t])=>t))})}async add(s){s.preventDefault();const e=this.name.trim();e&&await this.run(()=>ys(this.floorId,e))&&(this.name="")}async rename(s,e){s.preventDefault();const t=(this.renderRoot.querySelector("[data-rename-name]")?.value??"").trim();t&&(this.subs.find(n=>n.sub_area_id===e)?.name===t||await this.run(()=>L(e,{name:t})))&&(this.renaming=null)}async startRename(s){this.renaming=s,await this.updateComplete,this.renderRoot.querySelector("[data-rename-name]")?.select()}async removeSub(s,e){await V({heading:d("למחוק את {name}?",{name:e}),body:d('החדרים שבו לא נמחקים. הם חוזרים ל"בלי תת אזור".'),confirmLabel:d("מחיקה"),danger:!0})&&(this.undo=null,await this.run(()=>ks(s)))}entry(s,e,t=-1){const n=this.show===s,a=n&&t>=0;return o`<div class=${es({ent:!0,on:n})}><button type="button" class="go" data-show=${s} aria-current=${String(n)} @click=${()=>this.choose(s)}><span class="nm" title=${e}>${ts(e)}</span><span class="n">${this.roomsText(this.roomsIn(s).length)}</span></button>
      ${a?this.renaming===s?o`<form class="ren" @submit=${r=>void this.rename(r,s)}><sw-field><input data-rename-name maxlength="60" aria-label=${d("השם החדש")} .value=${e} @keydown=${r=>{r.key==="Escape"&&(this.renaming=null)}} /></sw-field>
            <sw-button size="sm" variant="primary" data-rename-save ?disabled=${this.busy} @click=${r=>void this.rename(r,s)}>${d("שמירה")}</sw-button><sw-button size="sm" variant="ghost" @click=${()=>this.renaming=null}>${d("ביטול")}</sw-button></form>`:o`<div class="tools"><sw-button size="sm" variant="ghost" icon="edit" data-rename ?disabled=${this.busy} @click=${()=>void this.startRename(s)}>${d("שינוי שם")}</sw-button>
            <sw-button size="sm" variant="ghost" icon="arrowUp" iconOnly data-up label=${d("להזיז למעלה")} ?disabled=${this.busy||t===0} @click=${()=>void this.run(()=>L(s,{position:t-1}))}></sw-button>
            <sw-button size="sm" variant="ghost" icon="arrowDown" iconOnly data-down label=${d("להזיז למטה")} ?disabled=${this.busy||t===this.subs.length-1} @click=${()=>void this.run(()=>L(s,{position:t+1}))}></sw-button>
            <sw-button size="sm" variant="ghost" icon="trash" iconOnly data-delete label=${d("למחוק את תת האזור")} ?disabled=${this.busy} @click=${()=>void this.removeSub(s,e)}></sw-button></div>`:f}</div>`}renderFloors(){const s=this.data.floors;return s.length<2?f:s.length<=oe?o`<sw-segmented data-floors label=${d("קומה")} .value=${this.floorId} .options=${s.map(e=>({value:e.floor_id,label:e.name}))} @change=${e=>this.chooseFloor(e.detail.value)}></sw-segmented>`:this.floorSelect(this.floorId,e=>this.chooseFloor(e),d("קומה"))}floorSelect(s,e,t=""){return o`<sw-field ?data-floors=${!!t} .label=${t}><select aria-label=${d("קומה")} @change=${n=>e(n.target.value)}>${this.data.floors.map(n=>o`<option value=${n.floor_id} .selected=${M(n.floor_id===s)}>${n.name}</option>`)}</select></sw-field>`}renderNotes(){const{detached:s,lost_floors:e,floors:t}=this.data,n=s.map(a=>a.area_name).join(", ");return o`${s.length?o`<div class="note" data-detached><span>${s.length===1?d("חדר אחד כבר לא בקומה שלו, ולכן הוא בלי תת אזור: {names}",{names:n}):d("{n} חדרים כבר לא בקומה שלהם, ולכן הם בלי תת אזור: {names}",{n:s.length,names:n})}</span>
          <sw-button size="sm" data-detached-ok ?disabled=${this.busy} @click=${()=>void this.run(()=>_s(s.map(a=>a.area_id)))}>${d("הבנתי")}</sw-button></div>`:f}${(e??[]).flatMap(a=>a.sub_areas).map(a=>{const r=this.lostTo[a.sub_area_id]??this.floorId;return o`<div class="note" data-lost=${a.sub_area_id}><span>${d("הקומה של {name} כבר לא קיימת במערכת הבית. אפשר להעביר אותו לקומה אחרת או למחוק אותו.",{name:a.name})}</span>
          ${t.length?o`${this.floorSelect(r,l=>this.lostTo={...this.lostTo,[a.sub_area_id]:l})}<sw-button size="sm" data-lost-move ?disabled=${this.busy} @click=${()=>void this.run(()=>L(a.sub_area_id,{floor_id:r}))}>${d("העברה")}</sw-button>`:f}
          <sw-button size="sm" variant="ghost" data-lost-delete ?disabled=${this.busy} @click=${()=>void this.removeSub(a.sub_area_id,a.name)}>${d("מחיקה")}</sw-button></div>`})}`}renderRooms(){const s=this.listed(),e=s.length>0&&s.every(a=>this.picked.has(a.area_id)),t=!e&&s.some(a=>this.picked.has(a.area_id)),n=this.show==="all"?d("כל החדרים ב{floor}",{floor:this.floor?.name??""}):this.show==="none"?d("חדרים בלי תת אזור"):this.subs.find(a=>a.sub_area_id===this.show)?.name??"";return o`<sw-card class="c-rooms" heading=${n}>
      <div class="bar"><sw-field><input data-q placeholder=${d("חיפוש, או טווח כמו 12-16")} aria-label=${d("חיפוש חדר או טווח מספרים")} .value=${this.q} @input=${a=>this.q=a.target.value} /></sw-field>
        ${s.length?o`<sw-checkbox data-all label=${d("לבחור את כל הרשימה ({n})",{n:s.length})} .checked=${e} .indeterminate=${t} @change=${()=>this.picked=e?new Set:new Set([...this.picked,...s.map(a=>a.area_id)])}></sw-checkbox>`:f}</div>
      <div class="rooms">${as(s,a=>a.area_id,a=>{const r=this.picked.has(a.area_id);return o`<div class=${es({rm:!0,on:r})} data-room=${a.area_id} @click=${l=>{l.target.closest("sw-checkbox")||this.pick(a,!r,l.shiftKey)}}>
          <sw-checkbox labelHidden label=${a.name} .checked=${r} @change=${()=>this.pick(a,!r,!1)}></sw-checkbox>
          <span class="two"><span class="nm" title=${a.name}>${ts(a.name)}</span>${this.show==="all"&&this.subs.length?o`<span class="in">${this.subOf(a.area_id)?.name??d("בלי תת אזור")}</span>`:f}</span></div>`})}</div>
      ${s.length?f:o`<div class="empty">${this.q.trim()?d("אין חדרים שמתאימים לחיפוש."):d("אין כאן חדרים.")}</div>`}
      ${this.renderAct()}
    </sw-card>`}renderAct(){const s=this.picked.size,e=t=>this.busy||this.show===t;return s?o`<div class="act" data-act><b>${s===1?d("נבחר חדר אחד"):d("נבחרו {n} חדרים",{n:s})}</b><sw-button size="sm" variant="ghost" @click=${()=>this.picked=new Set}>${d("ניקוי")}</sw-button>
        ${this.subs.length?o`<span class="sp"></span><span class="to">${d("להעביר אל:")}</span>${this.subs.map(t=>o`<sw-button class="to" size="sm" data-to=${t.sub_area_id} ?disabled=${e(t.sub_area_id)} @click=${()=>void this.move(t)}>${t.name}</sw-button>`)}
              <sw-button class="to" size="sm" variant="ghost" data-to="none" ?disabled=${e("none")} @click=${()=>void this.move(null)}>${d("בלי תת אזור")}</sw-button>
              <sw-button class="ph" variant="primary" data-move ?disabled=${this.busy} @click=${()=>this.sheet=!0}>${d("העברה אל…")}</sw-button>`:o`<span>${d("כדי להעביר חדרים מוסיפים קודם תת אזור.")}</span>`}</div>`:this.undo?o`<div class="act" data-act><span class="done" role="status">${this.undo.text}</span><sw-button size="sm" data-undo ?disabled=${this.busy} @click=${()=>void this.takeBack()}>${d("ביטול ההעברה")}</sw-button></div>`:o`<div class="act" data-act><span>${d("סמנו חדרים כדי להעביר אותם יחד.")} <span class="hint-pc">${d("לסימון רצף: לחיצה על הראשון, ואז Shift ולחיצה על האחרון.")}</span></span></div>`}renderSheet(){const s=e=>{const t=e?.sub_area_id??"none";return o`<button type="button" data-to-sheet=${t} ?disabled=${this.busy||this.show===t} @click=${()=>void this.move(e)}><span class="nm">${e?.name??d("בלי תת אזור")}</span><span class="n">${this.roomsText(this.roomsIn(t).length)}</span></button>`};return o`<sw-sheet ?open=${this.sheet} heading=${d("להעביר {rooms} אל",{rooms:this.roomsText(this.picked.size)})} @close=${()=>this.sheet=!1}><div class="dest">${this.subs.map(e=>s(e))}${s(null)}</div></sw-sheet>`}render(){const s=o`<div class="top"><div class="t"><h2>${d("תתי אזורים בקומה")}</h2><p>${d("מחלקים קומה גדולה לקבוצות של חדרים. החלוקה נראית בעץ המקומות, בסינון וברשימות. במערכת הבית לא משתנה דבר.")}</p></div>${this.data?this.renderFloors():f}</div>`,e=this.error?o`<div class="err" role="alert" data-error>${this.error}</div>`:f;if(this.failed)return o`${s}${e}<div class="err" role="alert"><span>${d("לא הצלחנו לטעון את תתי האזורים.")} ${this.failed}</span><sw-button size="sm" data-retry @click=${()=>void this.load()}>${d("לנסות שוב")}</sw-button></div>`;if(!this.data)return o`${s}<p>${d("טוען…")}</p>`;const t=this.renderNotes();if(!this.floor)return o`${s}${e}${t}<p>${d("אין במערכת הבית קומה שיש בה חדרים.")}</p>`;const n=this.subs;return o`${s}${e}${t}
      <div class="phone"><sw-segmented block label=${d("מה מציגים")} .value=${this.phoneTab} .options=${[{value:"subs",label:d("תתי אזורים · {n}",{n:n.length})},{value:"rooms",label:d("חדרים · {n}",{n:this.floor.rooms.length})}]} @change=${a=>this.phoneTab=a.detail.value}></sw-segmented></div>
      <div class="cols" data-tab=${this.phoneTab}>
        <sw-card class="c-subs" heading=${d("תתי האזורים")}>
          <div class="list">${this.entry("all",d("כל החדרים"))}${n.length?o`<div class="sep"></div>`:f}
            ${as(n,a=>a.sub_area_id,(a,r)=>this.entry(a.sub_area_id,a.name,r))}
            ${n.length?o`<div class="sep"></div>${this.entry("none",d("בלי תת אזור"))}`:o`<div class="empty">${d("הקומה עוד לא מחולקת.")}<br />${d('הוסיפו תת אזור ראשון, למשל "אגף צפון".')}</div>`}</div>
          <form @submit=${a=>void this.add(a)}><sw-field><input data-new-name maxlength="60" placeholder=${d("שם של תת אזור חדש")} aria-label=${d("שם של תת אזור חדש")} .value=${this.name} @input=${a=>this.name=a.target.value} /></sw-field>
            <sw-button icon="plus" data-add ?disabled=${this.busy||!this.name.trim()} @click=${a=>void this.add(a)}>${d("הוספה")}</sw-button></form>
        </sw-card>
        ${this.renderRooms()}
      </div>
      ${this.renderSheet()}`}};$.styles=W`
    :host { display: block; margin-block-start: var(--sw-s-4); }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-3) var(--sw-s-6); margin-block-end: var(--sw-s-4); }
    .top .t { flex: 1 1 24rem; min-inline-size: 0; }
    h2 { margin: 0 0 var(--sw-s-1); font-size: var(--sw-fs-xl); color: var(--sw-heading); line-height: 1.2; }
    p { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); max-inline-size: 70ch; }
    .cols { display: grid; grid-template-columns: minmax(16rem, 19rem) minmax(0, 1fr); gap: var(--sw-s-4); align-items: start; }
    .list { display: grid; grid-template-columns: minmax(0, 1fr); gap: calc(var(--sw-s-1) / 2); }
    .ent { border-radius: var(--sw-r-sm); }
    .ent.on { background: var(--sw-accent-soft); }
    .go { inline-size: 100%; min-block-size: var(--sw-check-touch); display: flex; align-items: center; gap: var(--sw-s-2); padding-inline: var(--sw-s-3); border: 0; border-radius: inherit; background: none; color: var(--sw-text); font: inherit; font-size: var(--sw-fs-sm); text-align: start; cursor: pointer; }
    .on > .go { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .go:focus-visible, .rm:focus-within, .dest button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: calc(var(--sw-focus-w) * -1); }
    @media (hover: hover) { .ent:not(.on) > .go:hover { background: var(--sw-hover-wash); } .rm:not(.on):hover { background: var(--sw-surface-3); } }
    .nm { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .n { flex: none; font-size: var(--sw-fs-xs); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    .on .n { color: inherit; }
    .sep { border-block-start: thin solid var(--sw-border); margin-block: var(--sw-s-2); }
    .tools { display: flex; justify-content: flex-end; gap: calc(var(--sw-s-1) / 2); padding: 0 var(--sw-s-2) var(--sw-s-2); }
    form { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); align-items: center; margin-block-start: var(--sw-s-3); }
    form.ren { margin: 0; padding: var(--sw-s-2); }
    form sw-field { flex: 1 1 9rem; min-inline-size: 0; }
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-4); margin-block-end: var(--sw-s-3); }
    .bar sw-field { flex: 0 1 18rem; min-inline-size: 11rem; }
    .rooms { display: grid; grid-template-columns: repeat(auto-fill, minmax(13.5rem, 1fr)); gap: var(--sw-s-2); }
    .rm { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-check-touch); padding-inline: var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); cursor: pointer; user-select: none; -webkit-user-select: none; }
    .rm.on { background: var(--sw-accent-soft); }
    .two { flex: 1; min-inline-size: 0; display: grid; padding-block: var(--sw-s-1); line-height: 1.3; }
    .in { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .act { position: sticky; inset-block-end: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2); margin-block-start: var(--sw-s-3); padding-block: var(--sw-s-3); min-block-size: 2.5rem; border-block-start: thin solid var(--sw-border); background: var(--sw-surface-solid, var(--sw-surface)); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .act b { color: var(--sw-heading); font-variant-numeric: tabular-nums; }
    .act .sp { flex: 1; }
    .act .done { flex: 1; color: var(--sw-text); }
    .empty { padding: var(--sw-s-5) var(--sw-s-2); text-align: center; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .note, .err { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); margin-block-end: var(--sw-s-3); padding: var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); color: var(--sw-text); font-size: var(--sw-fs-sm); }
    .note > span { flex: 1 1 14rem; min-inline-size: 0; }
    .err { color: var(--sw-danger-text); }
    .phone { display: none; }
    .dest { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sw-s-2); }
    .dest button { display: flex; align-items: center; gap: var(--sw-s-3); min-block-size: 3.25rem; padding-inline: var(--sw-s-4); border: 0; border-radius: var(--sw-r-md); background: var(--sw-surface-2); color: var(--sw-text); font: inherit; font-size: var(--sw-fs-md); text-align: start; cursor: pointer; }
    .dest button:disabled { opacity: 0.55; cursor: default; }
    @media (max-width: 47.5em) {
      .phone { display: block; margin-block-end: var(--sw-s-3); }
      .cols { grid-template-columns: minmax(0, 1fr); }
      .cols[data-tab='subs'] .c-rooms, .cols[data-tab='rooms'] .c-subs { display: none; }
      .rooms { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .rm { padding-inline: var(--sw-s-2); }
      .act .to, .hint-pc { display: none; }
      .bar sw-field { flex: 1 1 100%; }
    }
    @media (min-width: 47.51em) { .act .ph { display: none; } .act .sp { flex-basis: 100%; } }
  `;_([m()],$.prototype,"data",2);_([m()],$.prototype,"failed",2);_([m()],$.prototype,"error",2);_([m()],$.prototype,"busy",2);_([m()],$.prototype,"floorId",2);_([m()],$.prototype,"show",2);_([m()],$.prototype,"picked",2);_([m()],$.prototype,"q",2);_([m()],$.prototype,"name",2);_([m()],$.prototype,"renaming",2);_([m()],$.prototype,"phoneTab",2);_([m()],$.prototype,"sheet",2);_([m()],$.prototype,"undo",2);_([m()],$.prototype,"lostTo",2);$=_([J("sub-areas-editor")],$);var ce=Object.defineProperty,he=Object.getOwnPropertyDescriptor,y=(s,e,t,n)=>{for(var a=n>1?void 0:n?he(e,t):e,r=s.length-1,l;r>=0;r--)(l=s[r])&&(a=(n?l(e,t,a):l(a))||a);return n&&a&&ce(e,t,a),a};let H=null;function ue(){return H??=Promise.all([B(()=>import("./mapping-assistant-BiqKa_SO.js"),__vite__mapDeps([0]),import.meta.url),B(()=>import("./mapping-decide-CbiSTCtV.js"),__vite__mapDeps([0]),import.meta.url),B(()=>import("./mapping-rules-Dttszpev.js"),__vite__mapDeps([0]),import.meta.url)]).then(()=>{},s=>{throw H=null,s}),H}const P={floor_inherit:{label:i("אזור בלי סימון בקומה של בניין ברור"),hint:i('למשל "חדר אשפה" בקומה "א · קרקע"'),options:{on:i("לפי הקומה"),off:i("לשאול")}},auto_insert:{label:i("שם חדש עם סימון מוכר, אחרי ההחלה"),hint:i('למשל "ב · חדר אופניים" שנוסף במערכת הבית'),options:{off:i('לחכות ל"אשר"'),on:i("להכניס לבד")}},new_token:{label:i("סימון שאין לו בניין - מה להציע ראשון"),hint:i('למשל "ה · קומה 1" כשאין בניין ה'),options:{new_first:i("בניין חדש"),existing_first:i("בניין קיים"),unassigned_first:i("לא משויך")}}},pe={apply:i("החלה מהאשף"),confirm:i("אישור שמות חדשים"),auto:i("הוכנסו לבד"),restore:i("חזרה לגרסה")};let w=class extends Y{constructor(){super(...arguments),this.compact=!1,this.data=null,this.error="",this.forbidden=!1,this.busy=!1,this.assistant=null,this.assistantReady=!1,this.confirmRestore=null,this.floorDialog=null,this.singleFloors=[],this.xs=null,this.message="",this.forceFull=!1,this.checkOpen=!1,this.pendingReach=null}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{const e=(await xs()).sites[0];if(!e){this.error=i("אין עדיין אתר. צרו אתר ובניין במפה ‹ אתרים.");return}this.data=await zs(N()?e.id:"site1"),this.singleFloors=(e.buildings??[]).flatMap(t=>t.floors??[]),this.error=""}catch(s){s?.status===403?this.forbidden=!0:this.error=k(s)}}get single(){return!!this.data&&this.data.buildings.length<2&&!this.forceFull}async toggleMulti(){if(!(!this.data||this.busy)){if(!this.data.multi_building&&Bs(this.data.review_mode)){this.message="",this.checkOpen=!0;return}this.busy=!0,this.message="";try{const s=await hs(!this.data.multi_building);this.data={...this.data,multi_building:s.enabled},this.message=s.enabled?i("תצוגת ריבוי הבניינים פעילה במסך הראשי."):i("תצוגת ריבוי הבניינים כבויה: המסך הראשי מציג בניין אחד, כמו קודם. המיפוי נשמר.")}catch(s){this.error=k(s)}finally{this.busy=!1}}}async setSetting(s,e){if(this.data)try{const t=await Ss(this.data.site.id,{[s]:e});this.data={...this.data,settings:t.settings}}catch(t){this.error=k(t)}}async restore(s){if(this.data){this.busy=!0;try{const e=await Rs(this.data.site.id,s.number);this.confirmRestore=null,this.message=i("נוצרה גרסה {n} עם התוכן של גרסה {from}.",{n:e.version,from:s.number}),await this.load()}catch(e){this.error=k(e)}finally{this.busy=!1}}}bName(s){return!s||s.t==="none"?i("לא משויך"):s.t==="new"?s.name:this.data?.buildings.find(e=>e.id===s.id)?.name??""}computed(){const s=this.data,e=s.buildings.map(r=>({id:r.id,name:r.name,shared:r.is_shared})),t=T(s.mapItems,s.parsed,{buildings:e,settings:s.settings}),n=K(s.mapItems,s.parsed.spec),a=Ys(s.mapItems,t,e,Xs(n,s.parsed,e));return{res:t,sum:a,health:Os(s.mapItems,t,s.seen,Es(s.mapItems,t,e,s.ourFloors,s.links,s.parsed.levels))}}render(){if(this.forbidden)return o`<sw-card heading=${i("בניינים ומיפוי")}><div class="msg">${i("רק מי שמנהל את תוכן האתר יכול לראות ולשנות את המיפוי.")}</div></sw-card>`;if(!this.data)return this.error?o`<div class="err" role="alert">${this.error}</div>`:o`<div class="msg">${i("טוען…")}</div>`;const s=this.data,e=this.assistant&&this.assistantReady?o`<mapping-assistant .data=${s} start=${this.assistant.start} ?advancedOpen=${this.assistant.advanced}
          @close=${()=>{this.assistant=null,this.load()}} @applied=${()=>{}}></mapping-assistant>`:f;if(this.single)return o`${this.renderSwitch()}${this.renderSingle()}${this.compact?f:this.renderSubAreas()}${e}${this.renderFloorDialog()}${this.renderCheck()}`;const t=this.computed();return this.compact?o`${this.renderSwitch()}<div class="head" style="margin-block-start:12px"><p>${s.versions.length?i("המיפוי הוחל (גרסה {n}).",{n:s.versions[0].number}):i("עדיין לא מופה: איזה שם במערכת הבית שייך לאיזה בניין אצלנו.")}</p>
        <sw-button variant="primary" icon="play" data-mapping-open @click=${()=>this.assistant={start:"mark",advanced:!1}}>${s.versions.length?i("פתח את האשף מחדש"):i("פתח את אשף המיפוי")}</sw-button></div>${e}${this.renderCheck()}`:o`
      <div class="head"><p>${i("איזה שם במערכת הבית שייך לאיזה בניין אצלנו. האשף קורא את כל השמות, מציע, ושואל רק על החריגים. שום דבר לא משתנה במערכת הבית עצמה.")}</p>
        <sw-button variant="primary" icon="play" data-mapping-open @click=${()=>this.assistant={start:"mark",advanced:!1}}>${s.versions.length?i("פתח את האשף מחדש"):i("פתח את אשף המיפוי")}</sw-button>
        <sw-button variant="ghost" icon="filter" data-mapping-advanced @click=${()=>this.assistant={start:"mark",advanced:!0}}>${i("מתקדם")}</sw-button></div>
      ${this.message?o`<div class="msg" role="status" style="margin-block-end:12px">${this.message}</div>`:f}
      ${this.error?o`<div class="err" role="alert" style="margin-block-end:12px">${this.error}</div>`:f}
      <div class="grid">
        <div class="col">${this.renderHealth(t.health)}${this.renderSwitch()}${this.renderBuildings(t.sum)}</div>
        <div class="col">${this.renderVersions()}${this.renderSettings()}</div>
      </div>
      ${this.renderSubAreas()}
      ${e}${this.renderRestoreDialog()}${this.renderReachConfirm()}${this.renderCheck()}`}renderSubAreas(){return N()?o`<sub-areas-editor></sub-areas-editor>`:f}renderReachConfirm(){const s=this.pendingReach;if(!s)return f;const e=s==="map_and_mapping"?i("מי שקיבל הרשאה לבניין ישלוט גם בהתקנים שהאזור שלהם ממופה לבניין, ולא רק בהתקנים שמוצבים במפות הקומות שלו."):i("מי שקיבל הרשאה לבניין ישלוט רק בהתקנים שמוצבים במפות הקומות שלו. התקנים שמגיעים אליו רק דרך המיפוי ייצאו מההרשאה.");return o`<sw-dialog open heading=${i("לשנות את הרשאת הבניין?")} subheading=${ns[s]} data-mapping-reach-confirm @close=${()=>this.pendingReach=null}>
      <div class="msg">${e} ${i("חל רק כשריבוי בניינים פעיל.")}</div>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.pendingReach=null}>${i("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" data-mapping-reach-apply ?disabled=${this.busy} @click=${()=>{this.pendingReach=null,this.setReach(s)}}>${i("שנה")}</sw-button>
    </sw-dialog>`}renderCheck(){return this.checkOpen?o`<mb-enable-check open @close=${()=>this.checkOpen=!1}
      @enabled=${()=>{this.checkOpen=!1,this.data&&(this.data={...this.data,multi_building:!0}),this.message=i("תצוגת ריבוי הבניינים פעילה במסך הראשי.")}}></mb-enable-check>`:f}renderSwitch(){const s=this.data,e=s.multi_building;return o`<sw-card data-mapping-switch><div class="sw">
      <div class="t"><b>${i("הפעל ריבוי בניינים")}</b>
        <span>${e?i('פעיל: המסך הראשי מציג את האתר לפי בניינים, עם מעבר בין בניינים ו"כבה הכל" לכל בניין.'):i("כבוי: המסך הראשי מציג בניין אחד, בדיוק כמו היום. אפשר להכין את המיפוי כבר עכשיו - שום דבר לא משתנה במסך הראשי עד שמפעילים.")}</span>
        ${s.can_toggle?f:o`<span class="muted">${i("רק מי שמנהל את התוכן של כל האתרים יכול להפעיל או לכבות.")}</span>`}
        <span class="state ${e?"on":""}" data-mapping-switch-state=${e?"on":"off"}>${e?i("פעיל"):i("כבוי")}</span></div>
      <sw-toggle .checked=${M(e)} label=${i("ריבוי בניינים")} labelHidden data-mapping-toggle ?disabled=${!s.can_toggle||this.busy} @change=${Is(e,()=>void this.toggleMulti())}></sw-toggle>
    </div></sw-card>`}renderHealth(s){return w.healthCard?w.healthCard(this,s):f}get mapping(){return this.data}reload(){return this.load()}showError(s){this.error=s}willUpdate(){!this.assistant||this.assistantReady||ue().then(()=>this.assistantReady=!0,s=>{this.assistant=null,this.error=k(s)})}openAssistant(s){this.assistant={start:s,advanced:!1}}renderBuildings(s){const e=this.data,t=e.versions.length>0;return o`<sw-card heading=${i("הבניינים")} subheading=${t?i("לפי המיפוי של גרסה {n}",{n:e.versions[0].number}):i("עדיין לא הוחל מיפוי - כך האשף היה קורא את השמות")} data-mapping-buildings>
      <div class="rows">
        ${s.buildings.filter(n=>n.target.t==="b").map(n=>{const a=n.target.t==="b"&&e.buildings.find(r=>r.id===n.target.id)?.is_shared;return o`<div class="row"><span class="g ${a?"sh":""}"><sw-icon name=${a?"sparkle":"building"} size=${16}></sw-icon></span>
            <span class="t"><b>${this.bName(n.target)}</b><span>${i("{n} קומות",{n:n.floors})} · ${i("{n} אזורים",{n:n.areas})}${n.tokens.length?` · ${n.tokens.map(r=>`"${r}"`).join(", ")}`:""}${n.manual?` · ${i("{n} החלטות ידניות",{n:n.manual})}`:""}</span></span></div>`})}
        <div class="row"><span class="g un">?</span><span class="t"><b>${i("לא משויך")}</b><span>${i("{n} קומות",{n:s.unassigned.floors})} · ${i("{n} אזורים",{n:s.unassigned.areas})}${s.open?` · ${i("{n} מחכים להחלטה",{n:s.open})}`:""}</span></span>
          ${s.open?o`<sw-button size="sm" data-mapping-decide @click=${()=>this.assistant={start:"decide",advanced:!1}}>${i("החלט עכשיו")}</sw-button>`:f}</div>
      </div></sw-card>`}renderVersions(){const s=this.data,e=t=>{const n=new Date(t);return Number.isNaN(n.getTime())?t:n.toLocaleString(us(),{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})};return o`<sw-card heading=${i("גרסאות")} subheading=${i("חזרה לגרסה ישנה יוצרת גרסה חדשה עם התוכן שלה. שום דבר לא נמחק.")} data-mapping-versions>
      ${s.versions.length?o`<div class="rows">${s.versions.slice(0,8).map(t=>o`<div class="row vr ${t.current?"cur":""}" data-mapping-version=${t.number}>
            <span class="k">${t.number}</span>
            <span class="t"><b>${i("גרסה {n}",{n:t.number})}${t.current?` · ${i("נוכחית")}`:""}</b><span>${e(t.created_at)}${t.by?` · ${t.by}`:""} · ${pe[t.kind]}${t.restored_from?` ${t.restored_from}`:""}</span></span>
            ${t.current?o`<span class="pill">${i("פעילה")}</span>`:o`<sw-button size="sm" icon="history" data-mapping-restore=${t.number} @click=${()=>this.confirmRestore=t}>${i("חזרה לגרסה זו")}</sw-button>`}</div>`)}</div>`:o`<div class="msg">${i('אין עדיין גרסאות. כל "החל" באשף יוצר גרסה.')}</div>`}
    </sw-card>`}renderSettings(){const s=this.data,e=t=>o`<div class="set" data-mapping-setting=${t}>
      <span class="l">${P[t].label}</span><span class="h">${P[t].hint}</span>
      <sw-segmented label=${P[t].label} value=${String(s.settings[t])}
        @change=${n=>{const a=is[t].find(r=>String(r)===n.detail.value);a!==void 0&&this.setSetting(t,a)}}
        .options=${is[t].map(n=>({value:String(n),label:P[t].options[n],attrs:{"data-mapping-option":String(n)}}))}></sw-segmented></div>`;return o`<sw-card heading=${i("איך המיפוי מתנהג")} data-mapping-settings>${e("floor_inherit")}${e("auto_insert")}${e("new_token")}${this.renderReach()}${this.renderAreaRule()}${this.renderAreaRuleDoors()}${this.renderReview()}${this.renderFilter()}</sw-card>`}renderReach(){const s=this.data,e=s.building_reach??"map_and_mapping",t=s.can_set_reach===!0&&!this.busy;return o`<div class="set" data-mapping-setting="building_reach">
      <span class="l">${i("הרשאת בניין לפי")}</span>
      <span class="h">${e==="map_and_mapping"?i("מי שקיבל הרשאה לבניין שולט בהתקנים שמוצבים במפות הקומות שלו, וגם בהתקנים שהאזור שלהם ממופה לבניין."):i("מי שקיבל הרשאה לבניין שולט בהתקנים שמוצבים במפות הקומות שלו בלבד.")} ${i("חל רק כשריבוי בניינים פעיל.")}${s.can_set_reach?"":` ${i("רק מנהל מערכת יכול לשנות.")}`}</span>
      <sw-segmented label=${i("הרשאת בניין לפי")} value=${e} ?disabled=${!t} @change=${n=>{const a=n.detail.value;a!==e&&(this.pendingReach=a)}}
        .options=${Ts.map(n=>({value:n,label:ns[n],attrs:{"data-mapping-option":n}}))}></sw-segmented></div>`}renderAreaRule(){const s=this.data,e=s.area_rule??"map",t=s.can_set_reach===!0&&!this.busy,n={map:i("הסימון במפה"),area:i("האזור")},a=i("התקן שמסומן בקומה מותרת, והאזור שלו חסום");return o`<div class="set" data-mapping-setting="area_rule">
      <span class="l">${a}</span>
      <span class="h">${e==="map"?i("הסימון במפה קובע: מי שהקומה מותרת לו רואה את ההתקן ומפעיל אותו לפי ההרשאות."):i("האזור קובע: מי שהאזור חסום לו לא רואה את ההתקן, גם כשהוא מסומן בקומה שמותרת לו.")}${s.can_set_reach?"":` ${i("רק מנהל מערכת יכול לשנות.")}`}</span>
      <sw-segmented label=${a} .value=${M(e)} ?disabled=${!t} @change=${r=>void this.setAreaRule(r.detail.value)}
        .options=${As.map(r=>({value:r,label:n[r],attrs:{"data-mapping-option":r}}))}></sw-segmented></div>`}renderAreaRuleDoors(){const s=this.data;if((s.area_rule??"map")!=="map"||!s.area_rule_doors||!s.multi_building||s.building_reach==="map")return f;const e=s.area_rule_doors,t=s.can_set_reach===!0&&!this.busy,n={area:i("האזור"),map:i("הסימון במפה")},a=i("פתיחת דלתות ומנעולים כאלה");return o`<div class="set" data-mapping-setting="area_rule_doors">
      <span class="l">${a}</span>
      <span class="h">${e==="area"?i("האזור קובע: דלתות ומנעולים שהאזור החסום סגר למשתמש נשארים סגורים לו."):i("הסימון במפה קובע: מי שהקומה מותרת לו פותח גם דלתות ומנעולים, לפי ההרשאות.")}</span>
      <sw-segmented label=${a} .value=${M(e)} ?disabled=${!t} @change=${r=>void this.setAreaRuleDoors(r.detail.value)}
        .options=${["area","map"].map(r=>({value:r,label:n[r],attrs:{"data-mapping-option":r}}))}></sw-segmented></div>`}async setAreaRuleDoors(s){if(!this.data||this.busy||this.data.area_rule_doors===s)return;if(!await V({heading:i("לשנות מי פותח את הדלתות האלה?"),body:s==="map"?i("דלתות ומנעולים שהאזור החסום סגר ייפתחו למי שהקומה מותרת לו, לפי ההרשאות שלו."):i("דלתות ומנעולים שהאזור החסום סוגר ייסגרו שוב למשתמש, גם כשהם מסומנים בקומה שמותרת לו."),confirmLabel:i("שנה"),cancelLabel:i("ביטול")})||!this.data){this.requestUpdate();return}this.busy=!0,this.message="";try{const t=await Cs(s);this.data={...this.data,area_rule_doors:t.mode},this.message=i("ההגדרה נשמרה.")}catch(t){this.error=k(t)}finally{this.busy=!1}}async setAreaRule(s){if(!this.data||this.busy||(this.data.area_rule??"map")===s)return;if(!await V({heading:i("לשנות מה קובע לגבי ההתקנים האלה?"),body:s==="map"?i("מי שהקומה מותרת לו יראה ויפעיל גם התקנים שהאזור שלהם חסום לו, אם הם מסומנים בקומה."):i("התקנים שהאזור שלהם חסום למשתמש ייצאו מההרשאה שלו, גם כשהם מסומנים בקומה שמותרת לו."),confirmLabel:i("שנה"),cancelLabel:i("ביטול")})||!this.data){this.requestUpdate();return}this.busy=!0,this.message="";try{const t=await Fs(s);this.data={...this.data,area_rule:t.mode},this.message=i("ההגדרה נשמרה.")}catch(t){this.error=k(t)}finally{this.busy=!1}}renderReview(){const s=this.data,e=s.review_mode??"required",t=s.can_set_review===!0&&!this.busy,n={required:i("חובה"),skip:i("לדלג")};return o`<div class="set" data-mapping-setting="review">
      <span class="l">${i("בדיקה לפני הפעלת ריבוי בניינים")}</span>
      <span class="h">${e==="required"?i("לפני ההפעלה מוצגת בדיקה של המיפוי ושל ההרשאות שישתנו, ורק אחריה אפשר להפעיל."):i("ההפעלה מיידית, בלי בדיקה. תוצאות הבדיקה נרשמות ביומן הפעולות.")}${s.can_set_review?"":` ${i("רק מנהל מערכת יכול לשנות.")}`}</span>
      <sw-segmented label=${i("בדיקה לפני הפעלת ריבוי בניינים")} value=${e} ?disabled=${!t} @change=${a=>void this.setReviewMode(a.detail.value)}
        .options=${Us.map(a=>({value:a,label:n[a],attrs:{"data-mapping-option":a}}))}></sw-segmented></div>`}renderFilter(){const s=this.data,e=s.filter_mode??"on",t=(s.can_set_filter??s.can_toggle)===!0&&!this.busy,n={on:i("מוצג"),off:i("מוסתר")};return o`<div class="set" data-mapping-setting="filter">
      <span class="l">${i("סינון לפי בניין ברשימות")}</span>
      <span class="h">${e==="on"?i("כשריבוי בניינים פועל, מוני החשמל, התזמונים, החדרים המשותפים, חיפוש ההתקנים בעורך התוכנית, החיפוש הכללי, ובממשק הביתי גם לוח ההודעות והחדרים המשותפים, מציעים בחירת בניין. רק תצוגה: זה לא משנה מי רואה מה."):i("הרשימות מוצגות לכל האתר, בלי בחירת בניין.")}</span>
      <sw-segmented label=${i("סינון לפי בניין ברשימות")} value=${e} ?disabled=${!t} @change=${a=>void this.setFilter(a.detail.value)}
        .options=${Hs.map(a=>({value:a,label:n[a],attrs:{"data-mapping-option":a}}))}></sw-segmented></div>`}async setFilter(s){if(!(!this.data||this.busy||(this.data.filter_mode??"on")===s)){this.busy=!0,this.message="";try{const e=await Gs(s);this.data={...this.data,filter_mode:e.mode},this.message=i("הגדרת הסינון לפי בניין עודכנה.")}catch(e){this.error=k(e)}finally{this.busy=!1}}}async setReviewMode(s){if(!(!this.data||this.busy||(this.data.review_mode??"required")===s)){this.busy=!0,this.message="";try{const e=await Vs(s);this.data={...this.data,review_mode:e.mode},this.message=i("ההגדרה של הבדיקה לפני ההפעלה עודכנה.")}catch(e){this.error=k(e)}finally{this.busy=!1}}}async setReach(s){if(!(!this.data||this.busy||this.data.building_reach===s)){this.busy=!0,this.message="";try{const e=await Ds(s);this.data={...this.data,building_reach:e.mode},this.message=i("הרשאת הבניין עודכנה.")}catch(e){this.error=k(e)}finally{this.busy=!1}}}renderRestoreDialog(){const s=this.confirmRestore;return s?o`<sw-dialog open heading=${i("חזרה לגרסה {n}",{n:s.number})} subheading=${i("המיפוי יחזור לשורות של הגרסה הזו")} @close=${()=>this.confirmRestore=null}>
      <div class="msg">${i("תיווצר גרסה חדשה עם התוכן של גרסה {n}. הגרסה הנוכחית נשמרת ואפשר לחזור אליה. בניינים וקומות שנוצרו לא יימחקו, ושום דבר לא משתנה במערכת הבית.",{n:s.number})}</div>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.confirmRestore=null}>${i("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" icon="history" data-mapping-restore-confirm ?disabled=${this.busy} @click=${()=>void this.restore(s)}>${i("חזרה לגרסה {n}",{n:s.number})}</sw-button>
    </sw-dialog>`:f}renderSingle(){const s=this.data,e=s.buildings[0];return o`<sw-card heading=${e?e.name:i("בניין אחד")} subheading=${i("באתר יש בניין אחד: כל קומה מקושרת לקומה במערכת הבית בנפרד")} data-mapping-single style="margin-block-start:16px">
      <div class="rows">${this.singleFloors.map(t=>o`<div class="row"><span class="g"><sw-icon name="floor" size=${16}></sw-icon></span>
          <span class="t"><b>${t.name}</b><span>${s.links.floors.filter(n=>n.floor_id===t.id).length?i("מקושרת"):i("לפי המפלס או השם")}</span></span>
          <sw-button size="sm" icon="link" data-mapping-floor-link=${t.id} @click=${()=>void this.openFloor(t)}>${i("קישור למערכת הבית")}</sw-button></div>`)}</div>
      <div class="head" style="margin:14px 0 0"><p>${i("יש לכם כמה בניינים באותה מערכת בית? האשף יזהה אותם לפי השמות וייצור אותם.")}</p>
        <sw-button variant="ghost" icon="play" data-mapping-open @click=${()=>{this.forceFull=!0,this.assistant={start:"mark",advanced:!1}}}>${i("פתח את אשף המיפוי")}</sw-button></div>
    </sw-card>`}async openFloor(s){this.xs=await Ls(),this.floorDialog=s}renderFloorDialog(){const s=this.floorDialog;return s?o`<sw-floor-home-link .floor=${s} .floors=${this.singleFloors} .floorNames=${new Map(this.singleFloors.map(e=>[e.id,e.name]))} .tree=${this.xs?.tree??null} .links=${this.xs?.links??null}
      singleBuilding ?demo=${!N()} @close=${()=>this.floorDialog=null}
      @saved=${e=>{this.floorDialog=null,this.xs&&(this.xs={...this.xs,links:e.detail.links}),this.load()}}></sw-floor-home-link>`:f}};w.styles=W`
    :host {
      display: block;
    }
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
      gap: var(--sw-gap-lg, 16px);
      align-items: start;
    }
    .col {
      display: grid;
      gap: var(--sw-gap-lg, 16px);
      min-inline-size: 0;
    }
    .head {
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
      margin-block-end: var(--sw-gap-lg, 16px);
    }
    .head p {
      margin: 0;
      flex: 1 1 320px;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      max-inline-size: 75ch;
    }
    .sw {
      display: flex;
      gap: 14px;
      align-items: center;
    }
    .sw .t {
      flex: 1 1 auto;
      min-inline-size: 0;
      display: grid;
      gap: 4px;
    }
    .sw .t b {
      color: var(--sw-heading);
      font-size: var(--sw-fs-md);
    }
    .sw .t span {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .state {
      display: inline-flex;
      gap: 6px;
      align-items: center;
      font-size: var(--sw-fs-xs);
      padding: 2px 10px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-2);
      color: var(--sw-text-2);
      inline-size: fit-content;
    }
    .state.on {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text, var(--sw-accent));
    }
    .rows {
      display: grid;
      gap: 6px;
    }
    .row {
      display: flex;
      gap: 12px;
      align-items: center;
      padding: 8px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      min-inline-size: 0;
      font-size: var(--sw-fs-sm);
    }
    .row .g {
      flex: none;
      inline-size: 32px;
      block-size: 32px;
      border-radius: var(--sw-r-md);
      display: grid;
      place-items: center;
      background: var(--sw-surface);
      color: var(--sw-heading);
    }
    .row .g.sh {
      background: var(--sw-shared-soft);
      color: var(--sw-shared-text);
    }
    .row .g.un {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
      font-weight: var(--sw-fw-bold);
    }
    .row .t {
      flex: 1 1 auto;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .row .t b {
      color: var(--sw-heading);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .row .t span {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }
    .vr.cur {
      background: var(--sw-accent-soft);
    }
    .k {
      flex: none;
      inline-size: 28px;
      block-size: 28px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--sw-surface);
      font-weight: var(--sw-fw-bold);
      font-variant-numeric: tabular-nums;
      font-size: var(--sw-fs-xs);
    }
    .pill {
      flex: none;
      font-size: var(--sw-fs-xs);
      padding: 2px 8px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface);
      color: var(--sw-accent-text, var(--sw-accent));
    }
    .set {
      display: grid;
      gap: 6px;
      padding-block: 8px;
      border-block-end: 1px solid var(--sw-border);
    }
    .set:last-child {
      border-block-end: 0;
    }
    .set .l {
      font-size: var(--sw-fs-sm);
      color: var(--sw-heading);
      font-weight: var(--sw-fw-medium);
    }
    .set .h {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .msg {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .err {
      color: var(--sw-danger-text, var(--sw-danger));
      font-size: var(--sw-fs-sm);
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .health {
      display: flex;
      gap: 12px;
      align-items: center;
      flex-wrap: wrap;
      padding: 12px 14px;
      border-radius: var(--sw-r-lg);
      background: var(--sw-warning-soft);
      color: var(--sw-text);
    }
    .health.ok {
      background: var(--sw-accent-soft);
    }
    .health > sw-icon {
      color: var(--sw-warning-text);
      flex: none;
    }
    .health.ok > sw-icon {
      color: var(--sw-accent-text, var(--sw-accent));
    }
    .health .t {
      flex: 1 1 280px;
      min-inline-size: 0;
      display: grid;
      gap: 2px;
      font-size: var(--sw-fs-sm);
    }
    .health .t b {
      color: var(--sw-heading);
      font-size: var(--sw-fs-md);
    }
    .health .t span {
      color: var(--sw-text-2);
      overflow-wrap: anywhere;
    }
    @media (max-width: 1100px) {
      .grid {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `;w.healthCard=null;y([cs({type:Boolean})],w.prototype,"compact",2);y([m()],w.prototype,"data",2);y([m()],w.prototype,"error",2);y([m()],w.prototype,"forbidden",2);y([m()],w.prototype,"busy",2);y([m()],w.prototype,"assistant",2);y([m()],w.prototype,"assistantReady",2);y([m()],w.prototype,"confirmRestore",2);y([m()],w.prototype,"floorDialog",2);y([m()],w.prototype,"singleFloors",2);y([m()],w.prototype,"xs",2);y([m()],w.prototype,"message",2);y([m()],w.prototype,"forceFull",2);y([m()],w.prototype,"checkOpen",2);y([m()],w.prototype,"pendingReach",2);w=y([J("system-mapping")],w);const j=s=>s.buildings.map(e=>({id:e.id,name:e.name,shared:e.is_shared}));async function ps(s,e,t){const n=T(s.mapItems,s.parsed,{buildings:j(s),settings:s.settings}),a=new Set(e.map(I)),r=se(Ns(s.mapItems,n,j(s),s.ourFloors,s.links,s.parsed.levels),a);return(await Ms(s.site.id,{state:s.parsed,revision:s.revision,plan:{...r,items:[...a]},kind:t,summary:{confirmed:a.size}})).version}function me(s,e){const n=T(s.mapItems,s.parsed,{buildings:j(s),settings:s.settings}).get(I(e))?.to;return!n||n.t==="none"?"":n.t==="new"?n.name:s.buildings.find(a=>a.id===n.id)?.name??""}function fe(s){const e=j(s),t=T(s.mapItems,s.parsed,{buildings:e,settings:s.settings});return Qs(s.mapItems,t,s.parsed,e,s.haLabels)}function X(s){return o`<span data-mapping-label-coverage>${Zs(fe(s))}</span>`}let G=!1;async function ge(s){const e=s.mapping;if(N()||!e||G||e.settings.auto_insert!=="on"||!e.seen)return;const t=Ps(e);if(t.ready.length){G=!0;try{await ps(e,t.ready,"auto"),await s.reload()}catch{G=!1}}}function we(s){const e=te(s);return e?o`<div class="health ok" role="status" data-mapping-auto-notice><sw-icon name="sparkle" size=${22}></sw-icon><div class="t"><b>${e}</b><span>${x("לפי הסימונים והכללים השמורים, בגרסה {number}. אפשר לחזור לגרסה קודמת בכל רגע.",{number:s.versions[0].number})}</span></div></div>`:f}function be(s,e){const t=s.mapping;return t?t.seen?o`${we(t)}${ve(s,t,e)}`:o`<div class="health ok" data-mapping-health="labels"><sw-icon name="info" size=${22}></sw-icon><div class="t"><b>${x("תוויות ממערכת הבית")}</b>${X(t)}</div></div>`:f}function ve(s,e,t){if(!t.fresh.length)return o`<div class="health ok" data-mapping-health="ok"><sw-icon name="check" size=${22}></sw-icon><div class="t"><b>${x("המיפוי מעודכן")}</b><span>${x("כל השמות במערכת הבית מוכרים מאז ההחלה האחרונה.")}</span>${X(e)}</div></div>`;e.settings.auto_insert==="on"&&t.ready.length&&ge(s);const n=t.ready.slice(0,2).map(l=>x('"{name}" ← {where}',{name:l.name,where:me(e,l)})).join(", "),a=t.open.slice(0,2).map(l=>`"${l.name}"`).join(", "),r=t.fresh.length;return o`<div class="health" data-mapping-health="fresh"><sw-icon name="warning" size=${22}></sw-icon>
    <div class="t"><b data-mapping-health-count>${r===1?x("{n} שם חדש במערכת הבית",{n:r}):x("{n} שמות חדשים במערכת הבית",{n:r})}</b>
      <span>${t.ready.length?`${x("לפי הסימון: {sample}",{sample:n})}${t.ready.length>2?x(" ועוד {n}",{n:t.ready.length-2}):""}. `:""}${t.open.length?`${a}${t.open.length>2?x(" ועוד {n}",{n:t.open.length-2}):""}${x(" - צריך החלטה.")}`:""}</span>${X(e)}</div>
    ${t.ready.length?o`<sw-button size="sm" variant="primary" icon="check" data-mapping-confirm @click=${async l=>{const u=l.currentTarget;u.disabled=!0;try{await ps(e,t.ready,"confirm"),await s.reload()}catch(c){u.disabled=!1,$e(s,c)}}}>${x("אשר {length}",{length:t.ready.length})}</sw-button>`:f}
    ${t.open.length?o`<sw-button size="sm" data-mapping-health-decide @click=${()=>s.openAssistant("decide")}>${t.open.length===1?x('החלט על "{name}"',{name:t.open[0].name}):x("החלט על {length}",{length:t.open.length})}</sw-button>`:f}
  </div>`}function $e(s,e){s.showError(k(e))}w.healthCard=be;const Ne=Object.freeze(Object.defineProperty({__proto__:null},Symbol.toStringTag,{value:"Module"}));export{Ee as S,Ws as a,Xs as b,Ys as c,K as d,Fe as e,Pe as f,Te as g,Ne as h,Le as l,Ce as m,De as q,Ae as r,Ie as s,Ks as t};
