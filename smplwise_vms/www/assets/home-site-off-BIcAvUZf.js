import{ca as j,dJ as n,iB as B,a as C,eV as F,af as N,iC as H,c as E,q as x,iD as m,iE as P,iF as q,iG as A,b as u,A as k,aE as g,cX as y,j as D,k as w,m as L}from"./index-BxUB76hT.js";import"./sw-logo-art-PLtEZJxU.js";class z extends Error{constructor(t,a,o,i){super(i instanceof Error?i.message:String(i)),this.building=t,this.started=a,this.notSent=o,this.reason=i,this.unknown=j(i)==="unknown"}}function M(s,t,a,o){const i=[...new Set(t.slice(0,s.started.length).map(d=>d.b))],c=s.notSent.filter(d=>d!==s.building&&!i.includes(d)),e=a([s.building]);return{unknown:s.unknown,text:[i.length?n("נשלח אל: {sent}.",{sent:a(i)}):"",s.unknown?n("לא ידוע אם הבקשה של {failed} התקבלה - בדקו שם לפני שליחה נוספת ({error}).",{failed:e,error:o}):i.length?n("הבקשה של {failed} נכשלה, וממנה והלאה לא נשלח דבר: {error}",{failed:e,error:o}):o,c.length?n("לא נשלח דבר אל: {names}.",{names:a(c)}):""].filter(Boolean).join(" ")}}async function I(s,t,a){const o=[];for(let i=0;i<s.length;i++){const c=s[i];try{o.push(await t(c.p))}catch(e){const d=[...new Set(s.slice(i).map(r=>r.b))];throw new z(c.b,[...o],d,e)}a([...o])}return o}function K(s,t){const a={queued:0,accepted:0,confirmed:0,sent:0,not_confirmed:0,refused:0,unknown:0,total:0};for(const o of s)for(const i of Object.keys(a))a[i]+=o.counts[i]??0;return B({...s[0]??{},done:t,counts:a})}var R=Object.defineProperty,X=Object.getOwnPropertyDescriptor,p=(s,t,a,o)=>{for(var i=o>1?void 0:o?X(t,a):t,c=s.length-1,e;c>=0;c--)(e=s[c])&&(i=(o?e(t,a,i):e(i))||i);return o&&i&&R(t,a,i),i};let O=null;function G(){const s=O;return O=null,s}let f=class extends C{constructor(){super(...arguments),this.phase="closed",this.kind="all_off",this.buildings=[],this.checked={},this.single=!1,this.ack=!1,this.previews=[],this.records=[],this.error="",this.failNote="",this.unknown=!1,this.sending=null,this.missed="",this.follows=new Set,this.runs=new F,this.close=()=>{this.phase==="loading"||this.sending||(this.phase==="running"&&this.runs.cancel(),this.phase="closed")}}get running(){return this.phase==="running"||this.phase==="loading"}show(s){this.running||(this.runs.cancel(),this.unknown=!1,this.kind=s.kind,this.buildings=s.buildings,this.checked={...s.checked},this.single=s.single,this.ack=!1,this.previews=[],this.records=[],this.error="",this.failNote="",this.missed=G()??"",this.phase="pick",s.single&&this.load())}chosen(){return this.buildings.filter(s=>this.checked[s.id])}async load(){const s=this.chosen();if(this.phase="loading",!N()){this.previews=[],this.phase=s.some(t=>t.activeOn>0)?"confirm":"nothing";return}try{const t=[];for(const a of s)for(const o of a.targets)t.push({b:a.id,p:await H(o.scope,o.id,this.kind,void 0,void 0,void 0,o.building)});this.previews=t.filter(a=>a.p.count>0),this.phase=this.previews.length?"confirm":"nothing"}catch(t){this.error=t instanceof E&&t.status===403?n("אין לך הרשאה לפעולות מרוכזות בהיקף הזה."):x(t),this.phase="error"}}async confirm(){if(this.phase!=="confirm"||!N()||!this.single&&this.chosen().length>1&&!this.ack)return;this.phase="running",this.failNote="",this.unknown=!1;const s=this.runs.begin(),t=()=>this.dispatchEvent(new CustomEvent("bulk-done",{bubbles:!0,composed:!0})),a=this.previews,o=m[this.kind];let i;this.sending={i:0,n:a.length};try{i=await I(a,e=>P(e.scope,e.id,this.kind,e.digest,void 0,void 0,void 0,e.building_id),e=>{s()&&(this.records=e,this.sending={i:e.length,n:a.length})})}catch(e){if(this.sending=null,!s())return t();const d=e instanceof z?e.reason:e,r=d instanceof E&&d.code==="target_changed"?n("רשימת ההתקנים השתנתה מאז שנפתח החלון, ולכן חלק מהפקודות לא נשלחו. פתחו את הפעולה מחדש."):x(d),h=e instanceof z?M(e,a,l=>this.namesOf(l),r):{text:r,unknown:!1};if(this.unknown=h.unknown,!(e instanceof z)||!e.started.length)return this.error=h.text,this.phase="error",t();i=e.started,this.failNote=h.text}this.sending=null;const c={stopped:!1};this.follows.add(c);try{await Promise.all(i.map((e,d)=>q(e,r=>{s()&&(this.records=this.records.map((h,l)=>l===d?r:h))},c))),s()&&(this.phase="result")}catch(e){s()?(this.error=[this.failNote,x(e)].filter(Boolean).join(" "),this.phase="error"):c.stopped||(O=n('המעקב אחרי "{action}" הקודם נקטע אחרי שהחלון נסגר ({error}). הפקודות נשלחו, אבל לא ידוע אם כל ההתקנים כובו - בדקו במסך.',{action:o,error:x(e)}),A(O))}finally{this.follows.delete(c)}t()}namesOf(s){return s.map(t=>this.buildings.find(a=>a.id===t)?.name??t).join(", ")}disconnectedCallback(){super.disconnectedCallback();for(const s of this.follows)s.stopped=!0}render(){if(this.phase==="closed")return u`<sw-dialog data-site-off="closed"></sw-dialog>`;const s=this.chosen(),t=this.single?n("{action} ב{place}",{action:m[this.kind],place:s[0]?.name??""}):n("{action} באתר?",{action:m[this.kind]});return u`<sw-dialog open ?locked=${this.phase==="loading"||!!this.sending} data-site-off=${this.phase} heading=${t} @close=${this.close}>${this.body(s)}</sw-dialog>`}body(s){const t=(r=n("ביטול"))=>u`<sw-button data-site-off-cancel autofocus ?disabled=${!!this.sending} @click=${this.close}>${r}</sw-button>`,a=this.missed?u`<div class="note" role="status" data-site-off-missed data-unknown="true">${this.missed}</div>`:k;if(this.phase==="pick"){const r=this.buildings.reduce((l,b)=>l+b.activeOn,0),h=this.buildings.some(l=>l.shared&&!this.checked[l.id]);return u`${a}<p class="lead">${n("תאורה, מתגים, מיזוג, תריסים ומסכים - {n} פעילים ב־{buildings} בניינים. בחרו מה נכלל:",{n:g(r),buildings:g(this.buildings.length)})}</p>
        <ul class="list" data-site-off-list>
          ${this.buildings.map(l=>u`<li><label class=${y({b:!0,shared:l.shared})}>
            <input type="checkbox" data-site-off-building=${l.id} .checked=${!!this.checked[l.id]} @change=${b=>this.checked={...this.checked,[l.id]:b.target.checked}} />
            <span class="nm">${l.name}</span><span class="hint">${n("{n} דולקות",{n:g(l.lightsOn)})} · ${n("{n} פעילים",{n:g(l.activeOn)})}</span>
          </label></li>`)}
        </ul>
        ${h?u`<div class="note" data-site-off-shared-note>${n('"משותף" (חניון, שער, חדר חשמל) לא נכלל כברירת מחדל - הגדרה בהגדרות המסך הראשי.')}</div>`:k}
        <div class="actions">${t()}<sw-button variant="danger" icon="bolt" data-site-off-next ?disabled=${!s.length} @click=${()=>void this.load()}>${n("המשך")} · ${n("{n} בניינים",{n:g(s.length)})}</sw-button></div>`}if(this.phase==="loading")return u`<div class="muted" data-site-off-loading>${n("בודק מה דולק…")}</div><div class="actions">${t()}</div>`;if(this.phase==="error")return u`<div class=${y({err:!0,unknown:this.unknown})} data-site-off-error data-unknown=${this.unknown?"true":k}>${this.error}</div><div class="actions">${t(n("סגור"))}</div>`;if(this.phase==="nothing")return u`<div class="big" data-site-off-nothing>${n("אין מה לכבות")}</div><div class="muted">${n("בבחירה הזאת הכול כבר כבוי או שאין התקנים שאושרו לפעולה קבוצתית.")}</div><div class="actions">${t(n("סגור"))}</div>`;if(this.phase==="confirm"){const r=!N(),h=r?s.reduce((v,$)=>v+$.activeOn,0):this.previews.reduce((v,$)=>v+$.p.count,0),l=!this.single&&s.length>1,b=this.single?s[0]?.name??"":n("{n} בניינים",{n:g(s.length)});return u`${a}<div class="big" data-site-off-question data-count=${h}>${this.single?n("{action} ב{place}: {n} התקנים",{action:m[this.kind],place:b,n:g(h)}):n("{action} ב־{place}: {n} התקנים",{action:m[this.kind],place:b,n:g(h)})}</div>
        <ul class="list">${s.map(v=>{const $=r?v.activeOn:this.previews.filter(_=>_.b===v.id).reduce((_,S)=>_+S.p.count,0);return u`<li class="muted" data-site-off-sum=${v.id}>${v.name} · ${n("{n} התקנים",{n:g($)})}</li>`})}</ul>
        ${l?u`<label class="ack"><input type="checkbox" data-site-off-ack .checked=${this.ack} @change=${v=>this.ack=v.target.checked} />${n("אני מאשר כיבוי ב־{n} בניינים",{n:g(s.length)})}</label>`:k}
        ${r?u`<div class="note">${n("נתוני הדגמה: אין שרת מחובר, לא יישלח דבר.")}</div>`:k}
        <div class="actions">${t()}<sw-button variant="danger" icon="bolt" data-site-off-confirm ?disabled=${r||l&&!this.ack} @click=${()=>void this.confirm()}>${m[this.kind]} (${g(h)})</sw-button></div>`}const o=this.records.reduce((r,h)=>r+h.counts.total,0),i=this.records.reduce((r,h)=>r+h.counts.confirmed+(h.counts.sent??0),0),c=this.phase==="result",e=o?Math.round(i/o*100):0,d=K(this.records,c);return u`<div class=${y({headline:!0,ok:d.tone==="ok",partial:d.tone==="partial"||d.tone==="none"})} data-site-off-result=${c?d.tone==="ok"?"ok":"partial":"running"}>
        ${d.text}
      </div>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax=${o} aria-valuenow=${i} aria-label=${n("אושרו")}><div style=${`inline-size:${e}%`}></div></div>
      ${this.failNote?u`<div class=${y({err:!0,unknown:this.unknown})} data-site-off-not-sent data-unknown=${this.unknown?"true":k}>${this.failNote}</div>`:k}
      <div class="muted" data-site-off-sending=${this.sending?`${this.sending.i}/${this.sending.n}`:k}>${c?n("התקן ייחשב כבוי רק כשיתקבל דיווח על כך."):this.sending?n("שולח את הבקשות לבניינים… {i} מתוך {n}. אפשר יהיה לסגור את החלון כשכולן יישלחו.",{i:g(this.sending.i),n:g(this.sending.n)}):n("אפשר לסגור את החלון; הפעולה ממשיכה בשרת.")}</div>
      <div class="actions">${t(n("סגור"))}</div>`}};f.styles=D`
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
    /* FIX-MH3-2571 (MH3-02): a request with no answer is unknown - amber, never the failure red */
    .err.unknown {
      color: var(--sw-warning-text, var(--sw-warning));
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
  `;p([w()],f.prototype,"phase",2);p([w()],f.prototype,"kind",2);p([w()],f.prototype,"buildings",2);p([w()],f.prototype,"checked",2);p([w()],f.prototype,"single",2);p([w()],f.prototype,"ack",2);p([w()],f.prototype,"previews",2);p([w()],f.prototype,"records",2);p([w()],f.prototype,"error",2);p([w()],f.prototype,"failNote",2);p([w()],f.prototype,"unknown",2);p([w()],f.prototype,"sending",2);p([w()],f.prototype,"missed",2);f=p([L("home-site-off")],f);export{f as HomeSiteOff,G as takeMissedFollow};
