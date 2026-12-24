import{n as I,o as $,E as z,b as l,A as c,av as M,ey as U,cV as ot,a as lt,q as V,bl as F,bE as K,J as mt,bA as gt,fW as J,u as bt,c as A}from"./index-DPJXFNu7.js";import{t as s}from"./wiskey-DvErwlfp.js";import"./sw-table-DyXmNOCd.js";import{s as wt,c as yt,d as xt}from"./settings-B0_lZzZ1.js";import{U as kt,a as _t}from"./wiskey-format-D7WWO-Sq.js";import{t as H}from"./system-b-P_LyJwTK.js";import"./sw-logo-art-PLtEZJxU.js";const dt=["overview","operations","investigations","capacity","events","exports"],St="#/system/intercom-operations";function Tt(t){return dt.includes(t)?t:"overview"}const r={title:s("תפעול האינטרקום"),sub:s("מה קורה במערכת האינטרקום: פעולות סנכרון, משימות, ציר זמן לחקירה, קיבולת העמדות ודוח האירועים"),tabs:{overview:s("סיכום"),operations:s("פעולות ומשימות"),investigations:s("חקירות"),capacity:s("קיבולת ומגמות"),events:s("דוח אירועים"),exports:s("ייצוא")},loading:s("טוען את נתוני התפעול…"),forbiddenTitle:s("אין לכם הרשאה לתפעול האינטרקום"),forbiddenHint:s("נדרשת הרשאת צפייה בבקרת כניסה ברמת ההתקנה כולה."),errorTitle:s("לא ניתן לטעון את תפעול האינטרקום"),unavailable:s("מערכת האינטרקום המותקנת אינה מציעה את התצוגה הזו."),retry:s("נסו שוב"),refresh:s("רענון"),fetchedAt:s("עודכן"),empty:s("אין מה להציג"),kpi:{stations:s("עמדות"),online:s("מחוברות"),offline:s("לא מחוברות"),pending_users:s("ממתינים לסנכרון"),sync_problems:s("עמדות עם תקלת סנכרון"),near_capacity:s("קרובות למגבלה")},stationsTitle:s("העמדות"),table:{station:s("עמדה"),state:s("מצב"),sync:s("סנכרון"),pending:s("ממתינים"),users:s("משתמשים"),cards:s("כרטיסים"),use:s("ניצולת"),error:s("שגיאה אחרונה")},online:s("מחוברת"),offline:s("לא מחוברת"),opsTitle:s("פעולות"),opsHint:s("סנכרון של אדם לעמדה, עריכות מרוכזות וייבוא קבצים, עם ההתקדמות של כל אחת."),jobsTitle:s("משימות מרוכזות"),jobsHint:s("משימות עריכה מרוכזת וייבוא שנוצרו דרך Arx. שורות שנכשלו מופיעות עם קוד השגיאה."),jobsEmpty:s("אין משימות מרוכזות."),filterKind:s("סוג"),filterState:s("מצב"),filterStation:s("עמדה"),filterSearch:s("חיפוש"),all:s("הכול"),people:t=>t===1?s("אדם אחד"):s("{n} אנשים",{n:t}),stationsCount:t=>t===1?s("עמדה אחת"):s("{n} עמדות",{n:t}),progress:(t,e)=>s("{done} מתוך {total}",{done:t,total:e}),cancel:s("ביטול המשימה"),cancelTitle:s("לבטל את המשימה?"),cancelBody:s("שורות שעדיין לא נשמרו יבוטלו. שורות שכבר נשמרו ממשיכות להסתנכרן לעמדות. הפעולה נשלחת פעם אחת."),cancelConfirm:s("כן, לבטל"),cancelKeep:s("השארת המשימה"),cancelled:s("המשימה בוטלה."),errorsCsv:s("הורדת השורות שנכשלו"),rowsFailed:t=>t===1?s("שורה אחת נכשלה"):s("{n} שורות נכשלו",{n:t}),row:s("שורה"),more:s("הבא"),prev:s("הקודם"),stale:s("הנתונים השתנו מאז הטעינה - רעננו כדי לראות את המצב העדכני."),invTitle:s("ציר זמן לחקירה"),invHint:s("כניסות, שינויים וסנכרון זה לצד זה, 30 הימים האחרונים. סמיכות בזמן אינה מוכיחה קשר בין אירועים."),invSource:s("מקור"),invFrom:s("מתאריך"),invTo:s("עד תאריך"),hiddenFields:s("חלק מהפרטים מוסתרים לפי ההרשאות שלכם."),storageFailed:s("שמירת האירועים במערכת האינטרקום נכשלה - ייתכן שחסרים אירועים."),operator:s("מפעיל"),capTitle:s("קיבולת לפי עמדה"),capHint:s("משתמשים וכרטיסים מול המגבלה שהעמדה מדווחת. התחזית היא הערכה לפי הצמיחה שנמדדה."),trendTitle:s("מגמה"),trendHint:s("מספר המשתמשים בעמדה לאורך זמן, מתוך הדגימות ש־Arx שמר. הקו האופקי הוא המגבלה שהעמדה מדווחת."),trendNone:s("עדיין אין מספיק דגימות כדי לצייר מגמה לעמדה הזו. כל צפייה בדף שומרת דגימה חדשה כשיש."),days:t=>s("{n} ימים",{n:t}),usersOf:(t,e)=>t===null?"—":e===null?`${t}`:`${t} / ${e}`,daysToLimit:t=>s("כ־{n} ימים עד המגבלה",{n:Math.round(t)}),growth:t=>s("{g} ביום",{g:`${t>0?"+":""}${t}`}),sampledAt:s("נדגם"),evTitle:s("דוח אירועים"),evHint:s("סיכום יומן הכניסות: לפי יום (באזור הזמן של העמדה), לפי עמדה, אמצעי זיהוי וחריגות. מספרים בלבד, ללא פרטי אנשים."),granted:s("אושרו"),denied:s("נדחו"),grantedN:s("כניסות אושרו"),deniedN:s("כניסות נדחו"),other:s("אירועים אחרים"),total:s('סה"כ'),byDay:s("כניסות לפי יום"),byStation:s("לפי עמדה"),methods:s("אמצעי זיהוי"),anomalies:s("חריגות"),showTable:s("הצגה כטבלה"),hideTable:s("הסתרת הטבלה"),expTitle:s("ייצוא"),expHint:s("קבצי CSV שנוצרים ב־Arx. כל ייצוא נרשם ביומן הפעולות."),expInventory:s("מלאי העמדות"),expInventoryHint:s("דגם, קושחה, סנכרון וקיבולת של כל עמדה, מהנתונים השמורים (בלי פנייה לעמדות)."),expAudit:s("יומן השינויים של מערכת האינטרקום"),expAuditHint:s("מה שונה במערכת האינטרקום ב־30 הימים האחרונים ועל ידי מי."),download:s("הורדה"),downloaded:t=>t===null?s("הקובץ הורד."):s("הקובץ הורד ({n} שורות).",{n:t}),adminOnly:s("הייצוא זמין למנהלי בקרת הכניסה בלבד.")},E={pending:s("ממתין"),failed:s("נכשל"),verified:s("אומת בעמדה"),settled:s("הסתיים"),saved:s("נשמר"),unknown:s("לא ידוע"),paused:s("מושהה"),running:s("פועל"),completed:s("הושלם"),completed_with_errors:s("הושלם עם שגיאות"),cancelled:s("בוטל"),synced:s("מסונכרן"),syncing:s("מסתנכרן"),offline:s("לא מחובר"),conflict:s("התנגשות"),error:s("שגיאה"),delete_pending:s("מחיקה ממתינה"),granted:s("אושר"),denied:s("נדחה")},P={sync:s("סנכרון"),bulk:s("עריכה מרוכזת"),csv:s("ייבוא קובץ"),unknown:s("לא ידוע")},q={access:s("כניסה"),change:s("שינוי"),sync:s("סנכרון"),unknown:s("לא ידוע")},Q={"sync/user_station":s("סנכרון אדם לעמדה"),"bulk/csv_import":s("ייבוא קובץ"),"bulk/enable":s("הפעלה מרוכזת"),"bulk/disable":s("השבתה מרוכזת"),"bulk/assign":s("שיוך מרוכז"),"bulk/unassign":s("הסרת שיוך מרוכזת"),"bulk/delete":s("מחיקה מרוכזת"),"bulk/renew":s("חידוש מרוכז"),"users/create":s("יצירת אדם"),"users/update":s("עדכון אדם"),"users/delete":s("מחיקת אדם"),"users/archive":s("העברה לארכיון"),access_granted:s("כניסה אושרה"),access_denied:s("כניסה נדחתה"),door_open:s("דלת נפתחה"),door_not_closed:s("דלת לא נסגרה"),ring:s("צלצול")},Ct={access_denied:s("כניסות שנדחו"),attempt_limit:s("חריגה ממספר ניסיונות"),unlock_exception:s("פתיחה חריגה"),door_not_closed:s("דלת לא נסגרה")},Mt={card:s("כרטיס"),pin:s("קוד"),unknown:s("לא ידוע")},zt={unknown:s("אין נתון"),stale:s("הנתון ישן"),at_limit:s("במגבלה"),near_limit:s("קרוב למגבלה"),growth_to_limit:s("יגיע למגבלה בקרוב"),observed:s("תקין")},_=(t,e)=>e?t[e]??e:"—";function Et(t){return t==="at_limit"?"err":t==="near_limit"||t==="growth_to_limit"?"warn":t==="observed"?"ok":"neutral"}function D(t){return t==="failed"||t==="error"||t==="conflict"||t==="completed_with_errors"?"err":t==="pending"||t==="syncing"||t==="paused"||t==="running"||t==="offline"?"warn":t==="verified"||t==="synced"||t==="completed"||t==="settled"||t==="saved"?"ok":"neutral"}function Ot(t){return t===null?"neutral":t>=95?"err":t>=80?"warn":"ok"}function Rt(t){return t.progress.verified+t.progress.settled}function Ht(t,e){return e&&t.cancellable&&t.revision!==null}function ct(t){if(!Number.isFinite(t)||t<=1)return 1;const e=10**Math.floor(Math.log10(t));for(const n of[1,1.2,1.5,2,2.5,3,4,5,6,8,10])if(Math.round(n*e*1e3)/1e3>=t)return Math.round(n*e*1e3)/1e3;return 10*e}function pt(t){return[0,t/4,t/2,3*t/4,t].map(e=>Math.round(e*100)/100)}function ht(t){return Math.abs(t)>=1e3?`${Math.round(t/100)/10}K`:String(Math.round(t*10)/10)}const At=24,tt=2;function Ft(t,e,n,i,a=!0){const o=t.length;if(!o||e<=0||n<=0)return[];const p=e/o,g=Math.max(2,Math.min(At,p*.6));return t.map((m,h)=>{const b=(a?o-1-h:h)*p+(p-g)/2,k=i>0?m.granted/i*n:0,R=i>0?m.denied/i*n:0,y=n-k,u=m.denied>0?Math.max(0,R-(m.granted>0?tt:0)):0;return{key:m.day,x:b,w:g,granted:{y,h:k},denied:{y:y-(m.granted>0&&m.denied>0?tt:0)-u,h:u},values:{granted:m.granted,denied:m.denied}}})}function et(t,e,n,i,a=4){if(i<=0)return"";const o=Math.min(a,n/2,i);return`M${t},${e+i}V${e+o}Q${t},${e} ${t+o},${e}H${t+n-o}Q${t+n},${e} ${t+n},${e+o}V${e+i}Z`}function Dt(t,e,n,i,a=!0){const o=t.filter(h=>h.users!==null&&Number.isFinite(Date.parse(h.at)));if(!o.length)return[];const p=Date.parse(o[0].at),g=Date.parse(o[o.length-1].at),m=Math.max(1,g-p);return o.map(h=>{const w=o.length===1?1:(Date.parse(h.at)-p)/m,b=a?e-w*e:w*e,k=i>0?n-h.users/i*n:n;return{x:Math.round(b*10)/10,y:Math.round(k*10)/10,at:h.at,v:h.users}})}function st(t){return t.map((e,n)=>`${n?"L":"M"}${e.x},${e.y}`).join("")}function jt(t,e){let n=-1,i=1/0;return t.forEach((a,o)=>{const p=Math.abs(a.x-e);p<i&&(i=p,n=o)}),n}function B(t){const e=/^(\d{4})-(\d{2})-(\d{2})$/.exec(t);return e?`${Number(e[3])}.${Number(e[2])}`:t}var Bt=Object.defineProperty,Lt=Object.getOwnPropertyDescriptor,x=(t,e,n,i)=>{for(var a=i>1?void 0:i?Lt(e,n):e,o=t.length-1,p;o>=0;o--)(p=t[o])&&(a=(i?p(e,n,a):p(a))||a);return i&&a&&Bt(e,n,a),a};const ut=I`
  :host {
    display: block;
    position: relative;
    min-inline-size: 0;
    contain: inline-size;
    /* two categorical slots, validated (light #2a78d6 / #eb6834, dark #3987e5 / #d95926) */
    --c-s1: light-dark(#2a78d6, #3987e5);
    --c-s2: light-dark(#eb6834, #d95926);
    --c-text: var(--sw-text-3);
    --c-grid: var(--sw-border);
    --c-surface: var(--sw-surface);
    --c-tip-bg: var(--sw-toast-bg);
    --c-tip-text: var(--sw-toast-text);
  }
  svg {
    inline-size: 100%;
    display: block;
    overflow: visible;
    /* the geometry is drawn in absolute x (axis at the right, time running right to left); text anchors must not flip with RTL */
    direction: ltr;
  }
  text {
    fill: var(--c-text);
    font-size: var(--sw-fs-xs);
    font-family: inherit;
  }
  text.v {
    fill: var(--sw-text-2);
    font-weight: var(--sw-fw-medium);
    font-variant-numeric: tabular-nums;
  }
  .grid {
    stroke: var(--c-grid);
    stroke-width: 1;
    shape-rendering: crispEdges;
  }
  .hit {
    fill: transparent;
  }
  g.band:focus {
    outline: none;
  }
  g.band:focus-visible .hit {
    fill: color-mix(in srgb, var(--sw-focus) 12%, transparent);
  }
  g.band.hot .hit {
    fill: color-mix(in srgb, var(--sw-text) 5%, transparent);
  }
  .tip {
    position: absolute;
    inset-block-start: 0;
    transform: translate(-50%, -100%) translateY(-6px);
    background: var(--c-tip-bg);
    color: var(--c-tip-text);
    border-radius: var(--sw-r-sm);
    padding: 6px 9px;
    font-size: var(--sw-fs-sm);
    line-height: 1.35;
    white-space: nowrap;
    pointer-events: none;
    box-shadow: var(--sw-shadow-2);
    z-index: 2;
    display: grid;
    gap: 2px;
  }
  .tip b {
    font-weight: var(--sw-fw-semibold);
    font-variant-numeric: tabular-nums;
  }
  .tip .k {
    display: inline-block;
    inline-size: 10px;
    block-size: 2px;
    border-radius: 1px;
    vertical-align: middle;
    margin-inline-end: 6px;
  }
  .tip small {
    font-size: var(--sw-fs-xs);
    opacity: 0.85;
  }
  .legend {
    display: flex;
    gap: 14px;
    flex-wrap: wrap;
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
    margin-block-start: 6px;
  }
  .legend i {
    display: inline-block;
    inline-size: 12px;
    block-size: 12px;
    border-radius: var(--sw-r-2xs, 2px);
    margin-inline-end: 6px;
    vertical-align: -1px;
  }
  .tgl {
    cursor: pointer;
    font: inherit;
    font-size: var(--sw-fs-sm);
    margin-block-start: 6px;
    color: var(--sw-accent-text);
    background: none;
    border: 0;
    padding: 0 4px;
    min-block-size: 40px;
    display: inline-flex;
    align-items: center;
  }
  .tgl:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 1px;
    border-radius: var(--sw-r-sm);
  }
  .tw {
    overflow-x: auto;
  }
  /* CR-CMP2-TABLES-REST-2470 (owner N10): the numbers twin of a chart is the shared table (bare, read only, never wider than the chart;
     the chart's 4 / 8 px compact rows) */
  sw-table[data-chart-table] {
    --sw-table-min: 0;
    --sw-table-cell-pad: 4px 8px;
    margin-block-start: 8px;
  }
  .sr {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .empty {
    color: var(--sw-text-3);
    font-size: var(--sw-fs-sm);
    padding: 12px 0;
  }
`;class Y extends lt{constructor(){super(...arguments),this.w=640}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(e=>{const n=Math.round(e[0].contentRect.width);n>160&&Math.abs(n-this.w)>2&&(this.w=n)}),this.ro.observe(this)}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect()}}x([$()],Y.prototype,"w",2);const W=t=>l`<b>${t}</b>`,Nt=()=>[{key:"day",label:ot("יום"),render:t=>B(t.day)},{key:"granted",label:r.granted,kind:"num"},{key:"denied",label:r.denied,kind:"num"}];let O=class extends Y{constructor(){super(...arguments),this.days=[],this.height=200,this.hot=null,this.table=!1}render(){const t=this.days;if(!t.length)return l`<div class="empty" data-chart-empty>${r.empty}</div>`;const e=this.w,n=this.height,i=34,a=16,o=22,p=e-i,g=n-a-o,m=ct(Math.max(...t.map(d=>d.granted+d.denied),1)),h=Ft(t,p,g,m,!0),w=h.length>1?p/h.length:p,b=w<34?Math.ceil(34/w):1,k=t.reduce((d,S,N)=>S.granted+S.denied>t[d].granted+t[d].denied?N:d,0),R=this.hot===null?-1:h.findIndex(d=>d.key===this.hot),y=R>=0?h[R]:null,u=`${r.byDay}: ${t.map(d=>`${B(d.day)} ${r.granted} ${d.granted}, ${r.denied} ${d.denied}`).join("; ")}`;return l`
      <svg viewBox="0 0 ${e} ${n}" role="img" aria-label=${u} data-day-chart @pointerleave=${()=>this.hot=null}>
        ${pt(m).map(d=>{const S=a+g-d/m*g;return M`<line class="grid" x1="0" x2=${p} y1=${S} y2=${S} opacity=${d===0?1:.6}></line>
            <text x=${e-4} y=${S+4} text-anchor="end">${ht(d)}</text>`})}
        ${h.map((d,S)=>{const N=()=>this.hot=d.key,$t=()=>{this.hot===d.key&&(this.hot=null)},X=d.x+d.w/2,G=d.values.granted+d.values.denied,vt=S%b===0||S===h.length-1?M`<text x=${X} y=${n-6} text-anchor="middle">${B(d.key)}</text>`:c,ft=S===k&&G>0?M`<text class="v" x=${X} y=${a+Math.min(d.granted.y,d.denied.h?d.denied.y:d.granted.y)-5} text-anchor="middle">${G}</text>`:c;return M`<g class=${this.hot===d.key?"band hot":"band"} tabindex="0" data-day=${d.key} aria-label=${`${B(d.key)}: ${r.granted} ${d.values.granted}, ${r.denied} ${d.values.denied}`}
              @pointerenter=${N} @focus=${N} @blur=${$t}>
            <rect class="hit" x=${d.x-(w-d.w)/2} y=${a-6} width=${w} height=${g+6}></rect>
            <g transform=${`translate(0 ${a})`}>
              ${d.granted.h>0?M`<path class="g" d=${et(d.x,d.granted.y,d.w,d.granted.h,d.denied.h>0?0:4)}></path>`:c}
              ${d.denied.h>0?M`<path class="d" d=${et(d.x,d.denied.y,d.w,d.denied.h)}></path>`:c}
            </g>
            ${ft}${vt}
          </g>`})}
      </svg>
      ${y?l`<div class="tip" role="tooltip" data-chart-tip style=${`left:${(y.x+y.w/2)/e*100}%; inset-block-start:${(a+Math.min(y.granted.y,y.denied.h?y.denied.y:y.granted.y))/n*100}%`}>
            <span><span class="k" style="background:var(--c-s1)"></span>${U(y.values.granted,r.grantedN,W)}</span>
            <span><span class="k" style="background:var(--c-s2)"></span>${U(y.values.denied,r.deniedN,W)}</span>
            <small>${B(y.key)}</small>
          </div>`:c}
      <div class="legend" data-chart-legend><span><i class="lg"></i>${r.granted}</span><span><i class="ld"></i>${r.denied}</span></div>
      <button type="button" class="tgl" data-chart-table-toggle aria-expanded=${this.table} @click=${()=>this.table=!this.table}>${this.table?r.hideTable:r.showTable}</button>
      <div class=${this.table?"tw":"sr"}>
        <sw-table bare static-rows keep-columns data-chart-table rowKey="day" .columns=${Nt()} .rows=${t}></sw-table>
      </div>
    `}};O.styles=[ut,I`
      .g {
        fill: var(--c-s1);
      }
      .d {
        fill: var(--c-s2);
      }
      g.band.hot .g,
      g.band.hot .d {
        filter: brightness(1.08);
      }
      .legend .lg {
        background: var(--c-s1);
      }
      .legend .ld {
        background: var(--c-s2);
      }
    `];x([z({attribute:!1})],O.prototype,"days",2);x([z({type:Number})],O.prototype,"height",2);x([$()],O.prototype,"hot",2);x([$()],O.prototype,"table",2);O=x([V("wk-ops-day-chart")],O);let T=class extends Y{constructor(){super(...arguments),this.points=[],this.limit=null,this.label="",this.height=180,this.fmt=t=>t,this.hot=-1,this.table=!1}tableCols(){return[{key:"at",label:r.sampledAt,render:t=>this.fmt(t.at)},{key:"users",label:this.label,kind:"num"}]}move(t,e){const n=this.renderRoot.querySelector("svg");if(!n)return;const i=n.getBoundingClientRect();this.hot=jt(e,(t.clientX-i.left)/i.width*this.w)}key(t,e){if(t.key!=="ArrowLeft"&&t.key!=="ArrowRight")return;t.preventDefault();const n=t.key==="ArrowLeft"?1:-1;this.hot=Math.max(0,Math.min(e-1,(this.hot<0?e-1:this.hot)+n))}render(){const t=this.points.filter(u=>u.users!==null);if(t.length<2)return l`<div class="empty" data-trend-empty>${r.trendNone}</div>`;const e=this.w,n=this.height,i=40,a=14,o=8,p=e-i,g=n-a-o,m=ct(Math.max(...t.map(u=>u.users),this.limit??0,1)*1.05),h=Dt(t,p-8,g,m,!0).map(u=>({...u,x:u.x+4})),w=h[h.length-1],b=this.hot>=0&&this.hot<h.length?h[this.hot]:null,k=this.limit!==null?a+g-this.limit/m*g:null,R=`${st(h.map(u=>({x:u.x,y:u.y+a})))}L${w.x},${a+g}L${h[0].x},${a+g}Z`,y=`${this.label}: ${t.map(u=>`${this.fmt(u.at)} ${u.users}`).join("; ")}`;return l`
      <svg viewBox="0 0 ${e} ${n}" role="img" aria-label=${y} data-trend-chart>
        ${pt(m).map(u=>{const d=a+g-u/m*g;return M`<line class="grid" x1="0" x2=${p} y1=${d} y2=${d} opacity=${u===0?1:.6}></line><text x=${e-4} y=${d+4} text-anchor="end">${ht(u)}</text>`})}
        ${k!==null?M`<line class="limit" x1="0" x2=${p} y1=${k} y2=${k} data-trend-limit></line><text x=${p-4} y=${k-5} text-anchor="end" data-trend-limit-label>${ot("מגבלה {n}",{n:String(this.limit)})}</text>`:c}
        <path class="area" d=${R}></path>
        <path class="line" d=${st(h.map(u=>({x:u.x,y:u.y+a})))}></path>
        <circle class="dot" cx=${w.x} cy=${w.y+a} r="4"></circle>
        <text class="v" x=${w.x} y=${w.y+a-9} text-anchor="middle">${w.v}</text>
        ${b?M`<line class="cross" x1=${b.x} x2=${b.x} y1=${a} y2=${a+g}></line><circle class="dot" cx=${b.x} cy=${b.y+a} r="4"></circle>`:c}
        <rect class="plot" x="0" y=${a} width=${p} height=${g} fill="transparent" tabindex="0" aria-label=${this.label}
          @pointermove=${u=>this.move(u,h)} @pointerleave=${()=>this.hot=-1} @focus=${()=>this.hot=h.length-1} @blur=${()=>this.hot=-1}
          @keydown=${u=>this.key(u,h.length)}></rect>
      </svg>
      ${b?l`<div class="tip" role="tooltip" data-chart-tip style=${`left:${b.x/e*100}%; inset-block-start:${(b.y+a)/n*100}%`}>
            <span><span class="k" style="background:var(--c-s1)"></span>${U(b.v,this.label,W)}</span><small>${this.fmt(b.at)}</small>
          </div>`:c}
      <button type="button" class="tgl" data-chart-table-toggle aria-expanded=${this.table} @click=${()=>this.table=!this.table}>${this.table?r.hideTable:r.showTable}</button>
      <div class=${this.table?"tw":"sr"}>
        <sw-table bare static-rows keep-columns data-chart-table rowKey="at" .columns=${this.tableCols()} .rows=${t}></sw-table>
      </div>
    `}};T.styles=[ut,I`
      .line {
        fill: none;
        stroke: var(--c-s1);
        stroke-width: 2;
        stroke-linejoin: round;
        stroke-linecap: round;
      }
      .area {
        fill: var(--c-s1);
        opacity: 0.1;
      }
      .dot {
        fill: var(--c-s1);
        stroke: var(--c-surface);
        stroke-width: 2;
      }
      .limit {
        stroke: var(--sw-text-3);
        stroke-width: 1;
        shape-rendering: crispEdges;
      }
      .cross {
        stroke: var(--sw-text-3);
        stroke-width: 1;
      }
      .plot:focus {
        outline: none;
      }
      .plot:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
      }
    `];x([z({attribute:!1})],T.prototype,"points",2);x([z({type:Number})],T.prototype,"limit",2);x([z()],T.prototype,"label",2);x([z({type:Number})],T.prototype,"height",2);x([z({attribute:!1})],T.prototype,"fmt",2);x([$()],T.prototype,"hot",2);x([$()],T.prototype,"table",2);T=x([V("wk-ops-trend-chart")],T);const L=t=>{const e=new URLSearchParams;for(const[i,a]of Object.entries(t))a!=null&&a!==""&&e.set(i,String(a));const n=e.toString();return n?`?${n}`:""},C="access-control/operations",Jt=()=>F(`${C}/overview`),Pt=(t={})=>F(`${C}/operations${L({...t})}`),It=(t={})=>F(`${C}/investigations${L({...t})}`),qt=()=>F(`${C}/jobs`),Ut=t=>F(`${C}/capacity${L({days:t})}`),Kt=(t={})=>F(`${C}/events-report${L({...t})}`);function Wt(t,e,n=Date.now()){const i=K(n+3e4);return mt(`${C}/jobs/${encodeURIComponent(t)}/cancel`,{client_request_id:crypto.randomUUID().replace(/-/g,""),expires_at:i,confirmed:!0,revision:e})}async function Z(t,e){const{blob:n,headers:i}=await gt(t),a=i.get("X-Export-Rows"),o=/filename="?([^";]+)"?/.exec(i.get("Content-Disposition")??"")?.[1];return{blob:n,rows:a===null?null:Number(a),filename:o||e}}const Vt=()=>Z(`${C}/exports/fleet-inventory.csv`,"intercom-fleet-inventory.csv"),Yt=(t={})=>Z(`${C}/exports/audit.csv${L({...t})}`,"intercom-change-log.csv"),Zt=t=>Z(`${C}/jobs/${encodeURIComponent(t)}/errors.csv`,"intercom-job-errors.csv");function Xt(t){const e=URL.createObjectURL(t.blob),n=document.createElement("a");n.href=e,n.download=t.filename,document.body.appendChild(n),n.click(),n.remove(),setTimeout(()=>URL.revokeObjectURL(e),1e3)}var Gt=Object.defineProperty,Qt=Object.getOwnPropertyDescriptor,f=(t,e,n,i)=>{for(var a=i>1?void 0:i?Qt(e,n):e,o=t.length-1,p;o>=0;o--)(p=t[o])&&(a=(i?p(e,n,a):p(a))||a);return i&&a&&Gt(e,n,a),a};const at=864e5,it=[1,7,30];function j(t){return t instanceof A?{s:"error",code:t.body.code,message:t.body.user_message||t.body.code,status:t.status}:{s:"error",code:"error",message:String(t),status:0}}const nt=t=>Object.entries(t).map(([e,n])=>({code:e,n})),rt=(t,e)=>[{key:"code",label:t,render:n=>_(e,n.code)},{key:"n",label:r.total,kind:"num"}];let v=class extends lt{constructor(){super(...arguments),this.view="",this.overview=null,this.loadState="loading",this.loadError="",this.ops={s:"idle"},this.opsFilter={kind:"all",state:"all",station_id:"",query:"",offset:0},this.jobs={s:"idle"},this.openJob="",this.confirmJob=null,this.cancelBusy=!1,this.cancelError="",this.flash="",this.timeline={s:"idle"},this.tlFilter={source:"all",station_id:"",query:"",period:7,offset:0},this.capacity={s:"idle"},this.trendStation="",this.trendDays=30,this.report={s:"idle"},this.evFilter={station_id:"",period:7},this.exportBusy="",this.exportMsg=null,this.opsReads=new J,this.timelineReads=new J,this.capacityReads=new J,this.reportReads=new J}connectedCallback(){super.connectedCallback(),this.load()}get tab(){return Tt(this.view)}get zone(){const t=this.overview?.summary;return t&&t.state==="ready"?t.data.zone:kt}get stations(){const t=this.overview?.summary;return t&&t.state==="ready"?t.data.stations:[]}stationCols(){return[{key:"station_id",label:r.table.station,render:t=>this.name(t.station_id)},{key:"granted",label:r.granted,kind:"num"},{key:"denied",label:r.denied,kind:"num"},{key:"other",label:r.other,kind:"num"}]}name(t){return this.stations.find(e=>e.id===t)?.name??t}time(t){return _t(t,bt(),this.zone)}async load(){this.loadState="loading";try{this.overview=await Jt(),this.loadState="ready",this.loadTab(this.tab)}catch(t){this.loadState=t instanceof A&&t.status===403?"forbidden":"error",this.loadError=t instanceof A?t.body.user_message:String(t)}}updated(t){t.has("view")&&t.get("view")!==void 0&&this.loadState==="ready"&&this.loadTab(this.tab);const e=this.renderRoot.querySelector("nav.tabs"),n=e?.querySelector('a[aria-current="page"]');if(e&&n){const i=e.getBoundingClientRect(),a=n.getBoundingClientRect();a.left<i.left?e.scrollLeft-=i.left-a.left+8:a.right>i.right&&(e.scrollLeft+=a.right-i.right+8)}}loadTab(t){t==="operations"?(this.ops.s==="idle"&&this.loadOps(),this.jobs.s==="idle"&&this.loadJobs()):t==="investigations"&&this.timeline.s==="idle"?this.loadTimeline():t==="capacity"&&this.capacity.s==="idle"?this.loadCapacity():t==="events"&&this.report.s==="idle"&&this.loadReport()}offered(t){return this.overview?.views?.[t]!==!1}async loadOps(){const t=this.opsReads.begin();this.ops={s:"loading"};const e=this.opsFilter;try{const n=await Pt({kind:e.kind,state:e.state,station_id:e.station_id||void 0,query:e.query||void 0,offset:e.offset,limit:25});t()&&(this.ops={s:"ready",v:n.data})}catch(n){t()&&(this.ops=j(n))}}async loadJobs(){this.jobs={s:"loading"};try{this.jobs={s:"ready",v:await qt()}}catch(t){this.jobs=j(t)}}async loadTimeline(){const t=this.timelineReads.begin();this.timeline={s:"loading"};const e=this.tlFilter,n=e.period?K(Date.now()-e.period*at):void 0;try{const i=await It({source:e.source,station_id:e.station_id||void 0,query:e.query||void 0,start:n,offset:e.offset,limit:25});t()&&(this.timeline={s:"ready",v:i.data})}catch(i){t()&&(this.timeline=j(i))}}async loadCapacity(){const t=this.capacityReads.begin();this.capacity={s:"loading"};try{const e=await Ut(this.trendDays);if(!t())return;if(this.capacity={s:"ready",v:e},!this.trendStation||!e.data.records.some(n=>n.station_id===this.trendStation)){const n=[...e.data.records].sort((i,a)=>(a.users.used_percent??-1)-(i.users.used_percent??-1))[0];this.trendStation=n?.station_id??""}}catch(e){t()&&(this.capacity=j(e))}}async loadReport(){const t=this.reportReads.begin();this.report={s:"loading"};const e=this.evFilter,n=K(Date.now()-e.period*at);try{const i=await Kt({station_id:e.station_id||void 0,start:n});t()&&(this.report={s:"ready",v:i})}catch(i){t()&&(this.report=j(i))}}pill(t,e,n=""){return l`<span class="pill" data-tone=${t} data-pill=${n}>${e}</span>`}partState(t,e,n){return t.s==="idle"||t.s==="loading"?l`<sw-state-panel state="loading" compact heading=${r.loading} data-part-state="loading"></sw-state-panel>`:t.s==="error"?t.status===501||!this.offered(e)?l`<sw-state-panel icon="wrench" state="empty" compact heading=${r.unavailable} data-part-state="unavailable"></sw-state-panel>`:l`<sw-state-panel state="error" compact heading=${r.errorTitle} hint=${t.message} actionLabel=${r.retry} @action=${n} data-part-state="error"></sw-state-panel>`:null}stationSelect(t,e,n){return l`<label class="f">${r.filterStation}
      <sw-field><select data-filter=${n} .value=${t} @change=${i=>e(i.target.value)}>
        <option value="">${r.all}</option>
        ${this.stations.map(i=>l`<option value=${i.id} ?selected=${i.id===t}>${i.name}</option>`)}
      </select></sw-field></label>`}meter(t,e,n){const i=e.used_percent,a=Ot(i);return l`<div class="meter" data-tone=${a} data-meter=${n} role="meter" aria-valuemin="0" aria-valuemax=${e.limit??0} aria-valuenow=${e.count??0} aria-label=${t}>
      <div class="lbl"><span>${t}</span><b><bdi dir="ltr">${r.usersOf(e.count,e.limit)}</bdi>${i!==null?l` · <bdi dir="ltr">${Math.round(i)}%</bdi>`:c}</b></div>
      <div class="bar"><i style=${`inline-size:${Math.max(0,Math.min(100,i??0))}%`}></i></div>
    </div>`}renderOverview(){const t=this.overview.summary;if(t.state==="error")return l`<sw-state-panel state="error" heading=${r.errorTitle} hint=${t.message} actionLabel=${r.retry} @action=${()=>void this.load()} data-part-state="error"></sw-state-panel>`;const e=t.data.kpis,n=(i,a,o,p)=>l`<sw-kpi data-kpi=${p} label=${r.kpi[i]} value=${String(e[i])} icon=${a} tone=${o}></sw-kpi>`;return l`
      <div class="kpis" data-kpis>
        ${n("stations","door","neutral","stations")}
        ${n("online","wifi",e.online===e.stations?"live":"neutral","online")}
        ${n("offline","offline",e.offline?"error":"neutral","offline")}
        ${n("pending_users","clock",e.pending_users?"partial":"neutral","pending")}
        ${n("sync_problems","warning",e.sync_problems?"error":"neutral","sync")}
        ${n("near_capacity","storage",e.near_capacity?"partial":"neutral","capacity")}
      </div>
      <section class="part" data-stations>
        <header><div><h2>${r.stationsTitle}</h2><p class="hint">${r.fetchedAt} ${this.time(t.fetched_at)}</p></div>
          <sw-button size="sm" icon="refresh" @click=${()=>void this.load()} data-refresh>${r.refresh}</sw-button></header>
        ${t.data.stations.length?l`<div class="list">${t.data.stations.map(i=>l`<article class="item" data-station=${i.id}>
                <div class="main"><b>${i.name}</b>${this.pill(i.online?"ok":"err",i.online?r.online:r.offline,"online")}${this.pill(D(i.sync_state),_(E,i.sync_state),"sync")}</div>
                <div class="end">${i.max_users?this.meter(r.table.users,{count:i.users,limit:i.max_users,used_percent:i.users!==null?Math.round(1e3*i.users/i.max_users)/10:null,remaining:null,growth_per_day:null,days_to_limit:null,alert:"observed"},"users"):c}</div>
                <div class="meta">
                  ${i.pending_users?l`<span>${r.table.pending}: ${i.pending_users}</span>`:c}
                  ${i.cards!==null?l`<span>${r.table.cards}: <bdi dir="ltr">${i.cards}${i.max_cards?` / ${i.max_cards}`:""}</bdi></span>`:c}
                  ${i.last_error?l`<span>${r.table.error}: <code>${i.last_error}</code></span>`:c}
                </div>
              </article>`)}</div>`:l`<sw-state-panel icon="door" state="empty" compact heading=${r.empty}></sw-state-panel>`}
      </section>`}renderOperations(){const t=this.opsFilter,e=a=>{this.opsFilter={...t,offset:0,...a},this.loadOps()},n=this.partState(this.ops,"operations",()=>void this.loadOps()),i=this.ops.s==="ready"?this.ops.v:null;return l`
      ${this.flash?l`<div class="msg ok" role="status" data-flash>${this.flash}</div>`:c}
      <section class="part" data-ops>
        <header><div><h2>${r.opsTitle}</h2><p class="hint">${r.opsHint}</p></div></header>
        <div class="filters">
          <label class="f">${r.filterKind}<sw-field><select data-filter="kind" .value=${t.kind} @change=${a=>e({kind:a.target.value})}>
            ${["all","sync","bulk","csv"].map(a=>l`<option value=${a} ?selected=${a===t.kind}>${a==="all"?r.all:P[a]}</option>`)}</select></sw-field></label>
          <label class="f">${r.filterState}<sw-field><select data-filter="state" .value=${t.state} @change=${a=>e({state:a.target.value})}>
            ${["all","pending","failed","verified","settled","saved"].map(a=>l`<option value=${a} ?selected=${a===t.state}>${a==="all"?r.all:E[a]}</option>`)}</select></sw-field></label>
          ${this.stationSelect(t.station_id,a=>e({station_id:a}),"station")}
          <sw-button size="sm" icon="refresh" @click=${()=>void this.loadOps()} data-ops-refresh>${r.refresh}</sw-button>
        </div>
        ${n??l`${i.stale?l`<div class="msg warn" role="status">${r.stale}</div>`:c}
          <div class="filters" data-ops-summary>${["pending","failed","verified","settled","saved"].map(a=>this.pill(D(a),`${E[a]}: ${i.summary[a]}`,a))}</div>
          ${i.records.length?l`<div class="list">${i.records.map(a=>l`<article class="item" data-op=${a.id}>
                  <div class="main"><b>${_(Q,a.action)}</b>${this.pill("neutral",_(P,a.kind),"kind")}${this.pill(D(a.state),_(E,a.state),"state")}</div>
                  <div class="end"><span class="muted">${r.progress(Rt(a),a.progress.total)}</span></div>
                  <div class="meta">
                    <span>${r.people(a.user_ids.length)}</span>
                    <span>${a.station_ids.map(o=>this.name(o)).join(", ")}</span>
                    <span>${this.time(a.updated_at)}</span>
                    ${a.errors.map(o=>l`<code>${o}</code>`)}
                  </div>
                </article>`)}</div>
              ${this.pager(i,a=>{this.opsFilter={...t,offset:a},this.loadOps()})}`:l`<sw-state-panel icon="activity" state="empty" compact heading=${r.empty} data-part-state="empty"></sw-state-panel>`}`}
      </section>
      ${this.renderJobs()}
      ${this.renderCancelDialog()}`}pager(t,e){return t.next_offset===null&&t.previous_offset===null?c:l`<div class="pager" data-pager><bdi dir="ltr">${t.offset+1}–${Math.min(t.total,t.offset+(t.limit??25))} / ${t.total}</bdi>
      <sw-button size="sm" ?disabled=${t.previous_offset===null} @click=${()=>t.previous_offset!==null&&e(t.previous_offset)}>${r.prev}</sw-button>
      <sw-button size="sm" ?disabled=${t.next_offset===null} @click=${()=>t.next_offset!==null&&e(t.next_offset)}>${r.more}</sw-button></div>`}renderJobs(){const t=this.partState(this.jobs,"jobs",()=>void this.loadJobs()),e=this.jobs.s==="ready"?this.jobs.v:null,n=!!e?.can_cancel;return l`<section class="part" data-jobs>
      <header><div><h2>${r.jobsTitle}</h2><p class="hint">${r.jobsHint}</p></div></header>
      ${t??(e.data.records.length?l`<div class="list">${e.data.records.map(i=>{const a=this.openJob===i.id;return l`<article class="item" data-job=${i.id}>
              <div class="main"><b>${_(P,i.kind)}</b>${this.pill(D(i.state),_(E,i.state),"state")}
                <span class="muted">${r.progress(i.saved,i.total)}</span>${i.failed?this.pill("err",r.rowsFailed(i.failed),"failed"):c}</div>
              <div class="end">
                ${i.errors.length?l`<sw-button size="sm" variant="ghost" @click=${()=>this.openJob=a?"":i.id} aria-expanded=${a} data-job-errors-toggle>${r.rowsFailed(i.errors.length)}</sw-button>`:c}
                ${n&&i.errors.length?l`<sw-button size="sm" icon="download" @click=${()=>void this.download("job",()=>Zt(i.id))} data-job-errors-csv>${r.errorsCsv}</sw-button>`:c}
                ${Ht(i,n)?l`<sw-button size="sm" variant="danger" @click=${()=>this.askCancel(i)} data-job-cancel>${r.cancel}</sw-button>`:c}
              </div>
              <div class="meta"><span>${this.time(i.created_at)}</span>${i.pending?l`<span>${E.pending}: ${i.pending}</span>`:c}</div>
              ${a?l`<ul class="errs" data-job-error-rows>${i.errors.map(o=>l`<li>${r.row} ${o.row??"—"}: <code>${o.code}</code></li>`)}</ul>`:c}
            </article>`})}</div>`:l`<sw-state-panel icon="list" state="empty" compact heading=${r.jobsEmpty} data-part-state="empty"></sw-state-panel>`)}
      ${this.exportMsg&&this.exportMsg.kind==="job"?l`<div class="msg ${this.exportMsg.ok?"ok":"err"}" role="status" data-export-msg>${this.exportMsg.text}</div>`:c}
    </section>`}askCancel(t){this.cancelError="",this.confirmJob=t}async doCancel(){const t=this.confirmJob;if(!(!t||t.revision===null||this.cancelBusy)){this.cancelBusy=!0,this.cancelError="";try{await Wt(t.id,t.revision),this.confirmJob=null,this.flash=r.cancelled,await this.loadJobs()}catch(e){this.cancelError=e instanceof A?e.body.user_message||e.body.code:String(e),e instanceof A&&e.body.details?.outcome!=="not_sent"&&this.loadJobs()}finally{this.cancelBusy=!1}}}renderCancelDialog(){const t=this.confirmJob;return l`<sw-dialog ?open=${!!t} heading=${r.cancelTitle} ?locked=${this.cancelBusy} @close=${()=>this.confirmJob=null} data-cancel-dialog>
      <p>${r.cancelBody}</p>
      ${t?l`<p class="muted">${_(P,t.kind)} · ${r.progress(t.saved,t.total)} · ${this.time(t.created_at)}</p>`:c}
      ${this.cancelError?l`<div class="msg err" role="alert" data-cancel-error>${this.cancelError}</div>`:c}
      <sw-button slot="footer" @click=${()=>this.confirmJob=null} ?disabled=${this.cancelBusy} data-cancel-keep>${r.cancelKeep}</sw-button>
      <sw-button slot="footer" variant="danger" @click=${()=>void this.doCancel()} ?disabled=${this.cancelBusy||!!this.cancelError} data-cancel-confirm>${r.cancelConfirm}</sw-button>
    </sw-dialog>`}renderInvestigations(){const t=this.tlFilter,e=this.overview.can,n=o=>{this.tlFilter={...t,offset:0,...o},this.loadTimeline()},i=this.partState(this.timeline,"investigations",()=>void this.loadTimeline()),a=this.timeline.s==="ready"?this.timeline.v:null;return l`<section class="part" data-timeline>
      <header><div><h2>${r.invTitle}</h2><p class="hint">${r.invHint}</p></div></header>
      <div class="filters">
        <label class="f">${r.invSource}<sw-field><select data-filter="source" .value=${t.source} @change=${o=>n({source:o.target.value})}>
          ${["all","access","change","sync"].map(o=>l`<option value=${o} ?selected=${o===t.source}>${o==="all"?r.all:q[o]}</option>`)}</select></sw-field></label>
        ${this.stationSelect(t.station_id,o=>n({station_id:o}),"station")}
        <label class="f">${r.invFrom}<sw-field><select data-filter="period" .value=${String(t.period)} @change=${o=>n({period:Number(o.target.value)})}>
          ${it.map(o=>l`<option value=${o} ?selected=${o===t.period}>${o===1?H("24 שעות"):r.days(o)}</option>`)}</select></sw-field></label>
        ${e.names?l`<label class="f">${r.filterSearch}<sw-field><input type="search" data-filter="query" .value=${t.query} maxlength="128"
              @change=${o=>n({query:o.target.value.trim()})} /></sw-field></label>`:c}
      </div>
      ${i??l`${a.fields_hidden.length?l`<div class="msg warn" role="status" data-hidden-fields>${r.hiddenFields}</div>`:c}
        ${a.access_storage_failed?l`<div class="msg err" role="status">${r.storageFailed}</div>`:c}
        <div class="filters">${["access","change","sync"].map(o=>this.pill("neutral",`${q[o]}: ${a.summary[o]}`,o))}</div>
        ${a.records.length?l`<div class="list">${a.records.map(o=>l`<article class="item" data-tl=${o.id} data-source=${o.source}>
                <div class="main"><b>${_(Q,o.action)}</b>${this.pill("neutral",_(q,o.source),"source")}${this.pill(D(o.status),_(E,o.status),"status")}</div>
                <div class="end"><span class="muted">${this.time(o.time)}</span></div>
                <div class="meta">
                  <span>${o.station_ids.map(p=>this.name(p)).join(", ")}${o.door?` · ${H("מנעול {door}",{door:o.door})}`:""}</span>
                  ${o.person_name?l`<span data-person>${o.person_name}${o.employee_no?` (${o.employee_no})`:""}</span>`:c}
                  ${o.actor?l`<span data-actor>${r.operator}: ${a.actors[o.actor]??o.actor}</span>`:c}
                  ${o.fields.length?l`<span>${o.fields.join(", ")}</span>`:c}
                  <code>${o.evidence}</code>
                </div>
              </article>`)}</div>
            ${this.pager(a,o=>{this.tlFilter={...t,offset:o},this.loadTimeline()})}`:l`<sw-state-panel icon="history" state="empty" compact heading=${r.empty} data-part-state="empty"></sw-state-panel>`}`}
    </section>`}renderCapacity(){const t=this.partState(this.capacity,"capacity",()=>void this.loadCapacity()),e=this.capacity.s==="ready"?this.capacity.v:null,n=e?.data.records??[],i=n.find(o=>o.station_id===this.trendStation)??null,a=e?.trend.series[this.trendStation]??[];return l`<section class="part" data-capacity>
        <header><div><h2>${r.capTitle}</h2><p class="hint">${r.capHint}</p></div>
          <sw-button size="sm" icon="refresh" @click=${()=>void this.loadCapacity()} data-cap-refresh>${r.refresh}</sw-button></header>
        ${t??(n.length?l`<div class="cap-grid">${n.map(o=>l`<article class="cap" data-cap=${o.station_id}>
                <header><b>${o.name}</b>${this.pill(Et(o.users.alert),zt[o.users.alert],"alert")}</header>
                ${this.meter(r.table.users,o.users,"users")}${this.meter(r.table.cards,o.cards,"cards")}
                <div class="muted">
                  ${o.users.growth_per_day!==null?l`<span><bdi dir="ltr">${o.users.growth_per_day>0?"+":""}${o.users.growth_per_day}</bdi> ${H("ביום")}</span>`:c}
                  ${o.users.days_to_limit!==null?l` · <span data-days-to-limit>${r.daysToLimit(o.users.days_to_limit)}</span>`:c}
                  <div>${r.sampledAt}: ${this.time(o.sampled_at)}</div>
                </div>
              </article>`)}</div>`:l`<sw-state-panel icon="users" state="empty" compact heading=${r.empty} data-part-state="empty"></sw-state-panel>`)}
      </section>
      ${e&&n.length?l`<section class="part" data-trend>
            <header><div><h2>${r.trendTitle}${i?` · ${i.name}`:""}</h2><p class="hint">${r.trendHint}</p></div></header>
            <div class="filters">
              <label class="f">${r.filterStation}<sw-field><select data-filter="trend-station" .value=${this.trendStation} @change=${o=>this.trendStation=o.target.value}>
                ${n.map(o=>l`<option value=${o.station_id} ?selected=${o.station_id===this.trendStation}>${o.name}</option>`)}</select></sw-field></label>
              <label class="f">${H("טווח")}<sw-field><select data-filter="trend-days" .value=${String(this.trendDays)} @change=${o=>{this.trendDays=Number(o.target.value),this.loadCapacity()}}>${[7,30,90,365].map(o=>l`<option value=${o} ?selected=${o===this.trendDays}>${r.days(o)}</option>`)}</select></sw-field></label>
            </div>
            <wk-ops-trend-chart .points=${a} .limit=${i?.users.limit??null} label=${r.table.users} .fmt=${o=>this.time(o)}></wk-ops-trend-chart>
          </section>`:c}`}renderEvents(){const t=this.evFilter,e=a=>{this.evFilter={...t,...a},this.loadReport()},n=this.partState(this.report,"events_report",()=>void this.loadReport()),i=this.report.s==="ready"?this.report.v.data:null;return l`<section class="part" data-events>
      <header><div><h2>${r.evTitle}</h2><p class="hint">${r.evHint}</p></div></header>
      <div class="filters">
        ${this.stationSelect(t.station_id,a=>e({station_id:a}),"station")}
        <label class="f">${r.invFrom}<sw-field><select data-filter="period" .value=${String(t.period)} @change=${a=>e({period:Number(a.target.value)})}>
          ${it.map(a=>l`<option value=${a} ?selected=${a===t.period}>${a===1?H("24 שעות"):r.days(a)}</option>`)}</select></sw-field></label>
      </div>
      ${n??l`
        ${i.storage_failed?l`<div class="msg err" role="status">${r.storageFailed}</div>`:c}
        <div class="kpis" data-ev-kpis>
          <sw-kpi label=${r.total} value=${String(i.totals.records)} icon="activity" tone="neutral" data-kpi="records"></sw-kpi>
          <sw-kpi label=${r.granted} value=${String(i.totals.granted)} icon="check" tone="neutral" data-kpi="granted"></sw-kpi>
          <sw-kpi label=${r.denied} value=${String(i.totals.denied)} icon="lock" tone=${i.totals.denied?"partial":"neutral"} data-kpi="denied"></sw-kpi>
          <sw-kpi label=${r.other} value=${String(i.totals.other)} icon="info" tone="neutral" data-kpi="other"></sw-kpi>
        </div>
        <h3>${r.byDay}</h3>
        <wk-ops-day-chart .days=${i.by_day.map(a=>({day:a.day,granted:a.granted,denied:a.denied}))}></wk-ops-day-chart>
        <div class="two">
          <div>
            <h3>${r.byStation}</h3>
            <sw-table class="t" bare static-rows keep-columns data-ev-stations rowKey="station_id" .columns=${this.stationCols()} .rows=${i.by_station}
              .rowAttrs=${a=>({"data-ev-station":String(a.station_id)})}></sw-table>
          </div>
          <div>
            <h3>${r.anomalies}</h3>
            <sw-table class="t" bare static-rows keep-columns data-ev-anomalies rowKey="code" .columns=${rt(r.anomalies,Ct)} .rows=${nt(i.anomalies)}
              .rowAttrs=${a=>({"data-ev-anomaly":String(a.code)})}></sw-table>
            <h3>${r.methods}</h3>
            <sw-table class="t" bare static-rows keep-columns data-ev-methods rowKey="code" .columns=${rt(r.methods,Mt)} .rows=${nt(i.methods)}
              .rowAttrs=${a=>({"data-ev-method":String(a.code)})}></sw-table>
          </div>
        </div>`}
    </section>`}async download(t,e){if(!this.exportBusy){this.exportBusy=t,this.exportMsg=null;try{const n=await e();Xt(n),this.exportMsg={kind:t,ok:!0,text:r.downloaded(n.rows)}}catch(n){this.exportMsg={kind:t,ok:!1,text:n instanceof A?n.body.user_message||n.body.code:String(n)}}finally{this.exportBusy=""}}}renderExports(){const t=this.overview.can,e=n=>this.exportMsg&&this.exportMsg.kind===n?l`<div class="msg ${this.exportMsg.ok?"ok":"err"}" role="status" data-export-msg=${n}>${this.exportMsg.text}</div>`:c;return l`<section class="part" data-exports>
      <header><div><h2>${r.expTitle}</h2><p class="hint">${r.expHint}</p></div></header>
      ${t.export?l`<div class="two">
            <div class="exp" data-export="inventory"><b>${r.expInventory}</b><span class="muted">${r.expInventoryHint}</span>
              <sw-button icon="download" ?disabled=${!!this.exportBusy||!this.offered("inventory")} @click=${()=>void this.download("inventory",Vt)} data-export-btn="inventory">${r.download}</sw-button>${e("inventory")}</div>
            <div class="exp" data-export="audit"><b>${r.expAudit}</b><span class="muted">${r.expAuditHint}</span>
              <sw-button icon="download" ?disabled=${!!this.exportBusy||!this.offered("audit_export")} @click=${()=>void this.download("audit",()=>Yt())} data-export-btn="audit">${r.download}</sw-button>${e("audit")}</div>
          </div>`:l`<sw-state-panel state="forbidden" compact heading=${r.adminOnly} data-part-state="forbidden"></sw-state-panel>`}
    </section>`}body(t){return t==="operations"?this.renderOperations():t==="investigations"?this.renderInvestigations():t==="capacity"?this.renderCapacity():t==="events"?this.renderEvents():t==="exports"?this.renderExports():this.renderOverview()}render(){const t=(n,i)=>l`<sw-page crumbs=${H("הגדרות")} heading=${r.title} subheading=${r.sub} data-intercom-ops data-state=${i}>${n}</sw-page>`;if(this.loadState==="loading")return t(l`<sw-state-panel state="loading" heading=${r.loading}></sw-state-panel>`,"loading");if(this.loadState==="forbidden")return t(l`<sw-state-panel state="forbidden" heading=${r.forbiddenTitle} hint=${r.forbiddenHint}></sw-state-panel>`,"forbidden");if(this.loadState==="error")return t(l`<sw-state-panel state="error" heading=${r.errorTitle} hint=${this.loadError} actionLabel=${r.retry} @action=${()=>void this.load()}></sw-state-panel>`,"error");const e=this.tab;return t(l`<nav class="tabs" aria-label=${r.title}>
          ${dt.map(n=>l`<a href="${St}/${n}" aria-current=${n===e?"page":"false"} data-ops-tab=${n}>${r.tabs[n]}</a>`)}
        </nav>
        <div data-ops-view=${e}>${this.body(e)}</div>`,"ready")}};v.styles=[wt,I`
      ${yt}
      section.part {
        background: var(--sw-surface);
        border: 1px solid var(--sw-border);
        border-radius: var(--sw-r-md);
        padding: 16px;
        margin-block-end: 16px;
        min-inline-size: 0;
      }
      section.part > header {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px 16px;
        margin-block-end: 12px;
      }
      h2 {
        margin: 0;
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text);
      }
      h3 {
        margin: 16px 0 8px;
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text);
      }
      .hint,
      .muted {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-sm);
        margin: 4px 0 0;
      }
      .kpis {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
        gap: 12px;
        margin-block-end: 16px;
      }
      .filters {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 12px;
        align-items: flex-end;
        margin-block-end: 12px;
      }
      ${xt}
      /* CR-CMP2-SEGMENTED-B-2450 (owner N10): the filter selects and the search field sit in sw-field (the shared field look, native
         controls, one look for the whole toolbar) */
      label.f sw-field {
        min-inline-size: 0;
        max-inline-size: 100%;
      }
      .list {
        display: grid;
        gap: 0;
      }
      .item {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 4px 12px;
        padding: 10px 0;
        border-block-end: 1px solid var(--sw-border);
        min-inline-size: 0;
      }
      .item:last-child {
        border-block-end: 0;
      }
      .item .main {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 10px;
        align-items: center;
        min-inline-size: 0;
      }
      .item .main b {
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text);
      }
      .item .meta {
        grid-column: 1 / -1;
        display: flex;
        flex-wrap: wrap;
        gap: 2px 14px;
        color: var(--sw-text-3);
        font-size: var(--sw-fs-sm);
      }
      .item .end {
        display: flex;
        gap: 8px;
        align-items: center;
        justify-content: flex-end;
        flex-wrap: wrap;
      }
      .pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: var(--sw-fs-xs);
        font-weight: var(--sw-fw-medium);
        background: var(--sw-surface-3, var(--sw-surface-2));
        color: var(--sw-text-2);
        white-space: nowrap;
      }
      .pill::before {
        content: '';
        inline-size: 6px;
        block-size: 6px;
        border-radius: 50%;
        background: currentColor;
      }
      .pill[data-tone='ok'] {
        background: var(--sw-success-soft);
        color: var(--sw-success-text);
      }
      .pill[data-tone='warn'] {
        background: var(--sw-warning-soft);
        color: var(--sw-warning-text);
      }
      .pill[data-tone='err'] {
        background: var(--sw-danger-soft);
        color: var(--sw-danger-text);
      }
      code {
        font-family: var(--sw-font-mono, ui-monospace, monospace);
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-2);
        overflow-wrap: anywhere;
      }
      .meter {
        display: grid;
        gap: 4px;
        min-inline-size: 0;
      }
      .meter .bar {
        block-size: 8px;
        border-radius: var(--sw-r-pill);
        background: var(--sw-accent-soft);
        overflow: hidden;
      }
      .meter .bar > i {
        display: block;
        block-size: 100%;
        border-radius: var(--sw-r-pill);
        background: var(--sw-accent);
      }
      .meter[data-tone='warn'] .bar {
        background: var(--sw-warning-soft);
      }
      .meter[data-tone='warn'] .bar > i {
        background: var(--sw-warning);
      }
      .meter[data-tone='err'] .bar {
        background: var(--sw-danger-soft);
      }
      .meter[data-tone='err'] .bar > i {
        background: var(--sw-danger);
      }
      .meter .lbl {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .meter .lbl b {
        font-variant-numeric: tabular-nums;
        font-weight: var(--sw-fw-medium);
        color: var(--sw-text);
      }
      .cap-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
        gap: 12px;
      }
      .cap {
        border: 1px solid var(--sw-border);
        border-radius: var(--sw-r-md);
        padding: 12px;
        display: grid;
        gap: 10px;
        min-inline-size: 0;
      }
      .cap header {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        align-items: center;
      }
      .cap header b {
        font-weight: var(--sw-fw-semibold);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pager {
        display: flex;
        gap: 8px;
        align-items: center;
        justify-content: flex-end;
        margin-block-start: 8px;
        color: var(--sw-text-3);
        font-size: var(--sw-fs-sm);
      }
      .msg {
        padding: 10px 12px;
        border-radius: var(--sw-r-md);
        font-size: var(--sw-fs-sm);
        margin-block-end: 12px;
      }
      .msg.ok {
        background: var(--sw-success-soft);
        color: var(--sw-success-text);
      }
      .msg.warn {
        background: var(--sw-warning-soft);
        color: var(--sw-warning-text);
      }
      .msg.err {
        background: var(--sw-danger-soft);
        color: var(--sw-danger-text);
      }
      .errs {
        grid-column: 1 / -1;
        margin: 4px 0 0;
        padding: 0;
        list-style: none;
        display: grid;
        gap: 2px;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .two {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
        gap: 16px;
      }
      /* CR-CMP2-TABLES-REST-2470 (owner N10): the report's three tables are the shared table, bare in the section (never wider than
         their column) */
      sw-table.t {
        --sw-table-min: 0;
        --sw-table-cell-pad: 7px 10px;
      }
      .exp {
        display: grid;
        gap: 8px;
        border: 1px solid var(--sw-border);
        border-radius: var(--sw-r-md);
        padding: 14px;
        align-content: start;
      }
      .exp b {
        font-weight: var(--sw-fw-semibold);
      }
      @media (max-width: 640px) {
        section.part {
          padding: 12px;
        }
        .kpis {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
        }
        .item {
          grid-template-columns: minmax(0, 1fr);
        }
        .item .end {
          justify-content: flex-start;
        }
        label.f {
          flex: 1 1 140px;
        }
      }
    `];f([z()],v.prototype,"view",2);f([$()],v.prototype,"overview",2);f([$()],v.prototype,"loadState",2);f([$()],v.prototype,"loadError",2);f([$()],v.prototype,"ops",2);f([$()],v.prototype,"opsFilter",2);f([$()],v.prototype,"jobs",2);f([$()],v.prototype,"openJob",2);f([$()],v.prototype,"confirmJob",2);f([$()],v.prototype,"cancelBusy",2);f([$()],v.prototype,"cancelError",2);f([$()],v.prototype,"flash",2);f([$()],v.prototype,"timeline",2);f([$()],v.prototype,"tlFilter",2);f([$()],v.prototype,"capacity",2);f([$()],v.prototype,"trendStation",2);f([$()],v.prototype,"trendDays",2);f([$()],v.prototype,"report",2);f([$()],v.prototype,"evFilter",2);f([$()],v.prototype,"exportBusy",2);f([$()],v.prototype,"exportMsg",2);v=f([V("system-intercom-ops")],v);export{v as SystemIntercomOps};
