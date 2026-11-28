import{iC as N,a as S,af as x,iD as j,c as z,dE as i,q as y,iE as B,iF as C,b as l,iG as m,A as k,aE as p,cW as E,j as P,k as g,m as A}from"./index-D6hrN3uS.js";import"./sw-logo-art-PLtEZJxU.js";class O extends Error{constructor(s,a,n,e){super(e instanceof Error?e.message:String(e)),this.building=s,this.started=a,this.notSent=n,this.reason=e}}async function D(t,s,a){const n=[];for(let e=0;e<t.length;e++){const d=t[e];try{n.push(await s(d.p))}catch(r){const c=[...new Set(t.slice(e).map(h=>h.b))];throw new O(d.b,[...n],c,r)}a([...n])}return n}function q(t,s){const a={queued:0,accepted:0,confirmed:0,sent:0,not_confirmed:0,refused:0,unknown:0,total:0};for(const n of t)for(const e of Object.keys(a))a[e]+=n.counts[e]??0;return N({...t[0]??{},done:s,counts:a})}var H=Object.defineProperty,L=Object.getOwnPropertyDescriptor,u=(t,s,a,n)=>{for(var e=n>1?void 0:n?L(s,a):s,d=t.length-1,r;d>=0;d--)(r=t[d])&&(e=(n?r(s,a,e):r(e))||e);return n&&e&&H(s,a,e),e};let f=class extends S{constructor(){super(...arguments),this.phase="closed",this.kind="all_off",this.buildings=[],this.checked={},this.single=!1,this.ack=!1,this.previews=[],this.records=[],this.error="",this.failNote="",this.follow=null,this.close=()=>{this.phase!=="loading"&&(this.phase="closed")}}get running(){return this.phase==="running"||this.phase==="loading"}show(t){this.running||(this.kind=t.kind,this.buildings=t.buildings,this.checked={...t.checked},this.single=t.single,this.ack=!1,this.previews=[],this.records=[],this.error="",this.failNote="",this.phase="pick",t.single&&this.load())}chosen(){return this.buildings.filter(t=>this.checked[t.id])}async load(){const t=this.chosen();if(this.phase="loading",!x()){this.previews=[],this.phase=t.some(s=>s.activeOn>0)?"confirm":"nothing";return}try{const s=[];for(const a of t)for(const n of a.targets)s.push({b:a.id,p:await j(n.scope,n.id,this.kind,void 0,void 0,void 0,n.building)});this.previews=s.filter(a=>a.p.count>0),this.phase=this.previews.length?"confirm":"nothing"}catch(s){this.error=s instanceof z&&s.status===403?i("אין לך הרשאה לפעולות מרוכזות בהיקף הזה."):y(s),this.phase="error"}}async confirm(){if(this.phase!=="confirm"||!x()||!this.single&&this.chosen().length>1&&!this.ack)return;this.phase="running",this.failNote="";let t;try{t=await D(this.previews,s=>B(s.scope,s.id,this.kind,s.digest,void 0,void 0,void 0,s.building_id),s=>this.records=s)}catch(s){const a=s instanceof O?s.reason:s,n=a instanceof z&&a.code==="target_changed"?i("רשימת ההתקנים השתנתה מאז שנפתח החלון, ולכן חלק מהפקודות לא נשלחו. פתחו את הפעולה מחדש."):y(a);if(!(s instanceof O)||!s.started.length){this.error=n,this.phase="error",this.dispatchEvent(new CustomEvent("bulk-done",{bubbles:!0,composed:!0}));return}t=s.started;const e=[...new Set(this.previews.slice(0,s.started.length).map(r=>r.b))],d=s.notSent.filter(r=>r!==s.building&&!e.includes(r));this.failNote=[i("נשלח אל: {sent}.",{sent:this.namesOf(e)}),i("הבקשה של {failed} נכשלה, וממנה והלאה לא נשלח דבר: {error}",{failed:this.namesOf([s.building]),error:n}),d.length?i("לא נשלח דבר אל: {names}.",{names:this.namesOf(d)}):""].filter(Boolean).join(" ")}try{this.follow={stopped:!1},await Promise.all(t.map((s,a)=>C(s,n=>this.records=this.records.map((e,d)=>d===a?n:e),this.follow))),this.phase="result"}catch(s){this.error=[this.failNote,y(s)].filter(Boolean).join(" "),this.phase="error"}this.dispatchEvent(new CustomEvent("bulk-done",{bubbles:!0,composed:!0}))}namesOf(t){return t.map(s=>this.buildings.find(a=>a.id===s)?.name??s).join(", ")}disconnectedCallback(){super.disconnectedCallback(),this.follow&&(this.follow.stopped=!0)}render(){if(this.phase==="closed")return l`<sw-dialog data-site-off="closed"></sw-dialog>`;const t=this.chosen(),s=this.single?i("{action} ב{place}",{action:m[this.kind],place:t[0]?.name??""}):i("{action} באתר?",{action:m[this.kind]});return l`<sw-dialog open ?locked=${this.phase==="loading"} data-site-off=${this.phase} heading=${s} @close=${this.close}>${this.body(t)}</sw-dialog>`}body(t){const s=(c=i("ביטול"))=>l`<sw-button data-site-off-cancel autofocus @click=${this.close}>${c}</sw-button>`;if(this.phase==="pick"){const c=this.buildings.reduce((o,b)=>o+b.activeOn,0),h=this.buildings.some(o=>o.shared&&!this.checked[o.id]);return l`<p class="lead">${i("תאורה, מתגים, מיזוג, תריסים ומסכים - {n} פעילים ב־{buildings} בניינים. בחרו מה נכלל:",{n:p(c),buildings:p(this.buildings.length)})}</p>
        <ul class="list" data-site-off-list>
          ${this.buildings.map(o=>l`<li><label class=${E({b:!0,shared:o.shared})}>
            <input type="checkbox" data-site-off-building=${o.id} .checked=${!!this.checked[o.id]} @change=${b=>this.checked={...this.checked,[o.id]:b.target.checked}} />
            <span class="nm">${o.name}</span><span class="hint">${i("{n} דולקות",{n:p(o.lightsOn)})} · ${i("{n} פעילים",{n:p(o.activeOn)})}</span>
          </label></li>`)}
        </ul>
        ${h?l`<div class="note" data-site-off-shared-note>${i('"משותף" (חניון, שער, חדר חשמל) לא נכלל כברירת מחדל - הגדרה בהגדרות המסך הראשי.')}</div>`:k}
        <div class="actions">${s()}<sw-button variant="danger" icon="bolt" data-site-off-next ?disabled=${!t.length} @click=${()=>void this.load()}>${i("המשך")} · ${i("{n} בניינים",{n:p(t.length)})}</sw-button></div>`}if(this.phase==="loading")return l`<div class="muted" data-site-off-loading>${i("בודק מה דולק…")}</div><div class="actions">${s()}</div>`;if(this.phase==="error")return l`<div class="err" data-site-off-error>${this.error}</div><div class="actions">${s(i("סגור"))}</div>`;if(this.phase==="nothing")return l`<div class="big" data-site-off-nothing>${i("אין מה לכבות")}</div><div class="muted">${i("בבחירה הזאת הכול כבר כבוי או שאין התקנים שאושרו לפעולה קבוצתית.")}</div><div class="actions">${s(i("סגור"))}</div>`;if(this.phase==="confirm"){const c=!x(),h=c?t.reduce((v,w)=>v+w.activeOn,0):this.previews.reduce((v,w)=>v+w.p.count,0),o=!this.single&&t.length>1,b=this.single?t[0]?.name??"":i("{n} בניינים",{n:p(t.length)});return l`<div class="big" data-site-off-question data-count=${h}>${this.single?i("{action} ב{place}: {n} התקנים",{action:m[this.kind],place:b,n:p(h)}):i("{action} ב־{place}: {n} התקנים",{action:m[this.kind],place:b,n:p(h)})}</div>
        <ul class="list">${t.map(v=>{const w=c?v.activeOn:this.previews.filter($=>$.b===v.id).reduce(($,_)=>$+_.p.count,0);return l`<li class="muted" data-site-off-sum=${v.id}>${v.name} · ${i("{n} התקנים",{n:p(w)})}</li>`})}</ul>
        ${o?l`<label class="ack"><input type="checkbox" data-site-off-ack .checked=${this.ack} @change=${v=>this.ack=v.target.checked} />${i("אני מאשר כיבוי ב־{n} בניינים",{n:p(t.length)})}</label>`:k}
        ${c?l`<div class="note">${i("נתוני הדגמה: אין שרת מחובר, לא יישלח דבר.")}</div>`:k}
        <div class="actions">${s()}<sw-button variant="danger" icon="bolt" data-site-off-confirm ?disabled=${c||o&&!this.ack} @click=${()=>void this.confirm()}>${m[this.kind]} (${p(h)})</sw-button></div>`}const a=this.records.reduce((c,h)=>c+h.counts.total,0),n=this.records.reduce((c,h)=>c+h.counts.confirmed+(h.counts.sent??0),0),e=this.phase==="result",d=a?Math.round(n/a*100):0,r=q(this.records,e);return l`<div class=${E({headline:!0,ok:r.tone==="ok",partial:r.tone==="partial"||r.tone==="none"})} data-site-off-result=${e?r.tone==="ok"?"ok":"partial":"running"}>
        ${r.text}
      </div>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax=${a} aria-valuenow=${n} aria-label=${i("אושרו")}><div style=${`inline-size:${d}%`}></div></div>
      ${this.failNote?l`<div class="err" data-site-off-not-sent>${this.failNote}</div>`:k}
      <div class="muted">${e?i("התקן ייחשב כבוי רק כשיתקבל דיווח על כך."):i("אפשר לסגור את החלון; הפעולה ממשיכה בשרת.")}</div>
      <div class="actions">${s(i("סגור"))}</div>`}};f.styles=P`
    .lead {
      margin: 0 0 6px;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-base);
    }
    .list {
      display: flex;
      flex-direction: column;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .list li + li {
      border-block-start: 1px solid var(--sw-border);
    }
    label.b {
      display: flex;
      align-items: center;
      gap: 10px;
      min-block-size: 44px;
      cursor: pointer;
      font-size: var(--sw-fs-base);
      color: var(--sw-text);
    }
    label.b input {
      inline-size: 18px;
      block-size: 18px;
      accent-color: var(--sw-accent);
    }
    label.b.shared .nm {
      color: var(--sw-shared-text);
    }
    label.b.shared input {
      accent-color: var(--sw-shared);
    }
    .nm {
      font-weight: var(--sw-fw-semibold);
    }
    .hint {
      margin-inline-start: auto;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      font-variant-numeric: tabular-nums;
    }
    .note {
      margin-block-start: 10px;
      padding: 8px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-sm);
    }
    .big {
      font-size: var(--sw-fs-2xl);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
      letter-spacing: -0.02em;
      line-height: 1.2;
      margin-block-end: 6px;
    }
    .ack {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-block-start: 12px;
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-danger-text);
      cursor: pointer;
    }
    .ack input {
      inline-size: 18px;
      block-size: 18px;
      accent-color: var(--sw-danger);
    }
    .muted {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-base);
    }
    .err {
      color: var(--sw-danger-text, var(--sw-danger));
      font-weight: var(--sw-fw-semibold);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-block-start: 10px;
      border-block-start: 1px solid var(--sw-border);
      margin-block-start: 12px;
    }
    .headline {
      font-size: var(--sw-fs-2xl);
      font-weight: var(--sw-fw-bold);
    }
    .headline.ok {
      color: var(--sw-success-text, var(--sw-success));
    }
    .headline.partial {
      color: var(--sw-warning-text, var(--sw-warning));
    }
    .bar {
      block-size: 12px;
      border-radius: 999px;
      background: var(--sw-surface-3);
      overflow: hidden;
      margin-block: 8px;
    }
    .bar > div {
      block-size: 100%;
      background: var(--sw-success);
      transition: inline-size var(--sw-t-med) var(--sw-ease);
    }
  `;u([g()],f.prototype,"phase",2);u([g()],f.prototype,"kind",2);u([g()],f.prototype,"buildings",2);u([g()],f.prototype,"checked",2);u([g()],f.prototype,"single",2);u([g()],f.prototype,"ack",2);u([g()],f.prototype,"previews",2);u([g()],f.prototype,"records",2);u([g()],f.prototype,"error",2);u([g()],f.prototype,"failNote",2);f=u([A("home-site-off")],f);export{f as HomeSiteOff};
