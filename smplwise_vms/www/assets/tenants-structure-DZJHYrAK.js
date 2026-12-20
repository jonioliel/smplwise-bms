import{ba as at,bc as A,bb as nt,bd as rt,n as R,E as $,o as h,a as j,A as c,b as n,q as B,be as tt,cb as x,J as F,bf as W,bo as ot,cc as I,bt as lt,ek as dt,z,c as C,bs as q}from"./index-CQh2j6WJ.js";import{h as ct,l as ht}from"./payments-logic-BbO9FuiV.js";import"./sw-logo-art-PLtEZJxU.js";const O=10,M=30;function N(t){return[...t].sort((s,e)=>e.level-s.level).map(s=>({key:s.id,id:s.id,level:s.level,name:s.name,fresh:!1,removable:!!s.removable,units:s.units.map(e=>({key:e.id,id:e.id,label:e.label,kind:e.kind,cards:e.cards,mark:"",revision:e.revision,area:e.area_centi??null}))}))}function pt(t){return[...t.floors].sort((s,e)=>e.level-s.level).map(s=>({key:s.floor_id??`new:${s.level}`,id:s.floor_id,level:s.level,name:s.name,fresh:s.new,units:s.units.filter(e=>e.action!=="remove").map((e,i)=>({key:e.id??`new:${s.level}:${i}`,id:e.id,label:e.label,kind:e.kind,cards:e.cards,revision:0,mark:e.action==="create"?"new":e.action==="blocked"?"blocked":e.action==="change"?e.from_label!==null&&e.from_label!==e.label?"renamed":"changed":""}))}))}function G(t,s){const e=N(t);for(const i of s.floors_new)e.some(a=>a.level===i.level)||e.push({key:`new:${i.level}`,id:null,level:i.level,name:i.name,fresh:!0,units:[]});return e.sort((i,a)=>a.level-i.level),s.units_new.forEach((i,a)=>{e.find(o=>o.level===i.level)?.units.push({key:`new:${i.level}:${a}`,id:null,label:i.label,kind:i.kind,cards:0,mark:"new",revision:0})}),e}function ut(t,s,e=O){const i=Math.max(1,Math.ceil(t.length/e)),a=Math.min(Math.max(0,s),i-1);return{rows:t.slice(a*e,a*e+e),page:a,pages:i}}function mt(t,s,e=O){const i=t.findIndex(a=>a.key===s);return i<0?0:Math.floor(i/e)}function X(t){return t.length?Math.max(...t)+1:1}function wt(t,s,e="apartment"){const i=[...s.map(d=>d.level),...t.addFloors.map(d=>d.level)],a=[],r=d=>{const f=s.find(K=>K.level===d);return f?{floor_id:f.id}:{level:d}},o=i.length?Math.max(...i):null,v=i.includes(0)?0:null;return v!==null&&t.ground!=="same"&&a.push({...r(v),count:t.ground==="none"?0:t.perFloor,kind:t.ground==="shops"?"shop":null}),o!==null&&o!==v&&t.topCount!==null&&t.topCount!==t.perFloor&&a.push({...r(o),count:t.topCount,kind:null}),{per_floor:t.perFloor,default_kind:e,numbering:t.numbering,start:1,add_floors:t.addFloors.map(d=>({level:d.level,name:d.name})),exceptions:a}}function vt(t,s,e,i){const a=Math.max(1,Math.min(3,e));return t==="floor"?Array.from({length:a},(r,o)=>`${s}${o+1}`).join(", "):t==="run"?Array.from({length:a},(r,o)=>String(i+o+1)).join(", "):""}function st(t){return[{key:"plan.floors",n:t.floors_added,tone:"acc"},{key:"plan.created",n:t.created,tone:"acc"},{key:"plan.renamed",n:t.renamed,tone:""},{key:"plan.changed",n:Math.max(0,t.changed-t.renamed),tone:""},{key:"plan.removed",n:t.removed,tone:"warn"},{key:"plan.blocked",n:t.blocked,tone:"bad"}].filter(e=>e.n>0)}const U=t=>st(t).length===0;function ft(t,s){return t.flatMap(e=>e.units.filter(i=>i.id&&i.id!==s&&i.kind!=="vacant").map(i=>({id:i.id,label:i.label,floor:e.name})))}const bt=t=>t.some(s=>s.units.length)?"keep":"run";function V(t){const s=/^[=+\-@\t\r]/.test(t)?`'${t}`:t;return/[",\n\r]/.test(s)?`"${s.replace(/"/g,'""')}"`:s}function gt(t,s,e){const i=[s.map(V).join(",")];for(const a of t)a.errors.length&&i.push([String(a.row),a.floor,a.unit,a.name,a.errors.map(e).join("; ")].map(V).join(","));return`\uFEFF${i.join(`\r
`)}\r
`}function Y(t,s,e="csv"){return`${t}-${s}`.replace(/[\\/:*?"<>|\s]+/g,"-").replace(/-+/g,"-").slice(0,80)+`.${e}`}const E={"v.unit.r":"דירה","v.unit.c":"יחידה","v.units.r":"דירות","v.units.c":"יחידות","v.cards.r":"כרטיסי דייר","v.cards.c":"כרטיסי אנשי קשר","v.residents.r":"דיירים","v.residents.c":"עסקים",title:"מבנה הבניין",sub:"קומות מעץ המבנה של האתר · {units} מוגדרות כאן, לכל קומה מספר משלה",building:"בניין",mode:"אופן","mode.edit":"עריכת המבנה","mode.import":"ייבוא מקובץ",steps:"תצוגה","step.wizard":"התחלה מהירה","step.building":"הבניין","step.floor":"הקומה","step.file":"הקובץ","step.will":"מה ייווצר",loadError:"לא ניתן לטעון את המבנה",retry:"נסה שוב",noBuildings:"אין בניינים להצגה",noBuildingsHint:"אין לך הרשאת צפייה באף בניין",noFloors:"בבניין הזה עדיין אין קומות",noFloorsHint:"מוסיפים קומה בהתחלה המהירה; היא נוספת גם לעץ המבנה של האתר",readOnly:"צפייה בלבד: עריכת המבנה שמורה לחברת הניהול ולמנהל המערכת.",who:"עריכת מבנה: חברת הניהול ומנהל המערכת בלבד. כל שמירה נרשמת ביומן.",moved:"המבנה השתנה בינתיים. התצוגה עודכנה; בדקו ונסו שוב.",floors:"קומות",floorsHint:"{n} מעץ המבנה של האתר",floorsAdded:"{n} חדשות",addFloor:"קומה",addFloorTitle:"הוספת קומה לעץ המבנה",addFloorHint:"הקומה נוספת גם לעץ המבנה של האתר (מפות, מצלמות, נוכחות).",floorName:"שם הקומה",floorLevel:"מספר הקומה",floorNameDefault:"קומה {n}",add:"הוספה",cancel:"ביטול",perFloor:"{units} בקומה",perFloorHint:"ברירת מחדל; כל קומה נערכת בנפרד",topFloor:"{units} בקומה העליונה",less:"{label}: פחות",more:"{label}: יותר",numbering:"מספור","num.run":"רץ 1, 2, 3","num.floor":"לפי קומה 51, 52","num.keep":"שמירת השמות",numExample:"לדוגמה: {ex}",ground:"קומת קרקע","ground.same":"כמו שאר הקומות","ground.shops":"חנויות","ground.none":"לובי בלבד",preview:"תצוגה מקדימה",applyAll:"החלה על כל הקומות",wizWho:"קומות ובניינים נלקחים מעץ המבנה של האתר. {unit} שיש בה {cards} לא נמחקת.",planNote:"זו תצוגה מקדימה: שום דבר לא נשמר עד האישור.","plan.floors":"{n} קומות חדשות","plan.created":"{n} {units} חדשות","plan.renamed":"{n} שינויי שם","plan.changed":"{n} שינויי סוג","plan.removed":"יוסרו: {n}","plan.blocked":"נשארות (יש בהן {cards}): {n}","plan.none":"אין שינויים",saved:"המבנה נשמר",picTitle:"{n} {units} ב-{floors} קומות",floorWord:"קומה {name}",noUnits:"בלי {units}",newFloor:"קומה חדשה",floorsPage:"קומות {from}–{to} מתוך {n}",floorsUp:"הקומות שמעל",floorsDown:"הקומות שמתחת",lobby:"כניסה","lg.new":"חדשה, טרם נשמרה","lg.cards":"יש כרטיסים","lg.shop":"חנות","lg.office":"משרד","lg.storage":"מחסן","lg.parking":"חניה","lg.vacant":"ריקה",cardsN:"{n} כרטיסים",floorCards:"{n} {cards}",unitsOnFloor:"{units} בקומה",addUnit:"הוספת {unit}",noUnitsOnFloor:"בקומה אין {units}. מוסיפים בעזרת +.",pickUnit:"בחירת {unit} בתמונה או ברשימה",unitName:"שם ה{unit}",unitNameHint:"שינוי שם שומר על הכרטיסים והחיבורים",saveName:"שמירה",unitArea:"שטח",sqm:'מ"ר',unitAreaHint:"השטח משמש לדרישת תשלום לפי שטח",saveArea:"שמירת השטח",kind:"סוג","k.apartment.r":"דירה","k.apartment.c":"יחידה","k.shop":"חנות","k.office":"משרד","k.storage":"מחסן","k.parking":"חניה","k.vacant":"ריקה",merge:"איחוד",mergeWith:"איחוד עם {label}",mergeAsk:"האיחוד מעביר את הכרטיסים של {unit} {a} אל {b} וסוגר את {a}. להמשיך?",mergeDone:"{unit} {a} אוחדה אל {b}; {n} כרטיסים עברו.",remove:"הסרה",removeAsk:"להסיר את {unit} {label}?",removeDone:"{unit} {label} הוסרה.",floorRemove:"הסרת הקומה",floorRemoveAsk:"להסיר את {name} מעץ המבנה? הקומה ריקה ונוספה במסך הזה.",floorRemoved:"{name} הוסרה מעץ המבנה.",blocked:"אי אפשר להסיר את {unit} {label}: יש בה {n} {cards}. מעבירים אותם ל{unit} אחרת לפני ההסרה; שום כרטיס לא נמחק בשקט.",moveTo:"העברה אל",moveAndRemove:"העברה והסרה",movedDone:"{n} כרטיסים הועברו ל{unit} {to}, ו{unit} {label} הוסרה.",confirm:"אישור",copyTitle:"העתקת מבנה הקומה אל",copy:"העתקה",copyNone:"בוחרים קומות להעתקה","imp.pick":"בחירת קובץ","imp.other":"קובץ אחר","imp.formats":"Excel (xlsx) או CSV · עד {kb} KB · עד {rows} שורות","imp.columns":"העמודות שזוהו","imp.ignored":"לא מיובאת","imp.fileRows":"{n} שורות","imp.rowsShown":"מוצגות {shown} מתוך {n} שורות. מספרי הטלפון מוסתרים גם כאן.","imp.empty":"בוחרים קובץ עם עמודות קומה ו{unit}; אפשר גם שם, טלפון, תפקיד ושטח במ״ר (מספר חיובי, ספרה אחת אחרי הנקודה לכל היותר). כל העמודות ושורת דוגמה נמצאות בתבנית להורדה.","imp.template":"הורדת תבנית (Excel)","imp.templateCsv":"תבנית CSV",templateFile:"תבנית-ייבוא","imp.reading":"קורא את הקובץ…","imp.will":"מה ייווצר בשמירה","imp.floorsNew":"קומות חדשות","imp.floorsNewHint":"יתווספו גם לעץ המבנה של האתר","imp.unitsNew":"{units} חדשות","imp.cardsNew":"{cards} חדשים","imp.cardsNewHint":"שם, טלפון ותפקיד · בלי חיבור לאפליקציה ובלי גישה לדלת","imp.cardsUpdated":"כרטיסים קיימים שיעודכנו","imp.cardsUpdatedHint":"לפי מספר הטלפון באותה {unit}","imp.links":"יחידות נוספות שיצורפו לכרטיסים","imp.linksHint":"אותו אדם, אותו כרטיס, בכמה יחידות","imp.areas":"שטחי {units} שיעודכנו","imp.areasHint":"משמש לחיוב לפי תעריף למ״ר","imp.unchanged":"שורות בלי שינוי","imp.errors":"שורות עם שגיאה","imp.errorsHint":"לא יישמרו · אפשר להוריד, לתקן ולייבא שוב","imp.save":"שמירה","imp.saveNothing":"אין בקובץ מה לשמור","imp.noRight":"השמירה דורשת הרשאה שאין לך","imp.downloadErrors":"הורדת שורות השגיאה","imp.who":"שום דבר לא נשמר לפני האישור. קובץ שמביא {unit} או קומה שאינן קיימות יוצר אותן; הוא אינו מוחק ואינו משנה שם.","imp.done":"הייבוא נשמר.","imp.stale":"הבניין השתנה מאז התצוגה המקדימה. קוראים את הקובץ שוב.","imp.floorWord":"שם לקומה חדשה","col.building":"בניין","col.floor":"קומה","col.unit":"{unit}","col.kind":"סוג","col.entrance":"כניסה","col.name":"שם","col.phone":"טלפון","col.role":"תפקיד","col.lang":"שפה","col.area":"שטח במ״ר","act.create":"ייווצר","act.update":"עדכון","act.unchanged":"ללא שינוי","act.error":"שגיאה","cr.floor":"קומה","cr.unit":"{unit}","cr.card":"כרטיס",rowPlace:"קומה {floor} · {unit} {label}",noPhone:"בלי טלפון","role.owner":"בעלים","role.tenant":"שוכר","role.committee":"חבר ועד","role.committee_chair":"יו״ר ועד","role.committee_treasurer":"גזבר","role.business":"עסק","role.other":"אחר","e.duplicate_row":"שורה כפולה","e.floor_invalid":"קומה לא מזוהה","e.floor_range":"קומה מחוץ לטווח","e.floor_ambiguous":"שתי קומות באותו מספר","e.unit_other_floor":"{unit} נמצאת בקומה אחרת","e.unit_missing":"חסר מספר {unit}","e.unit_too_long":"שם {unit} ארוך מדי","e.kind_invalid":"סוג לא מוכר","e.name_too_long":"שם ארוך מדי","e.name_missing":"טלפון, הסכמה או הערה בלי שם","e.phone_invalid":"מספר טלפון לא תקין","e.phone_limit":"יותר מדי מספרים ב{unit}","e.role_invalid":"תפקיד לא מוכר","e.lang_invalid":"שפה לא מוכרת","e.building_other":"שורה של בניין אחר","e.cell_too_long":"תא ארוך מדי","e.cards_not_allowed":"שם, טלפון, הסכמה והערה מייבאים רק בעלי הרשאה לכרטיסים","e.consent_invalid":"הסכמה לא מזוהה (כן, לא או ריק)","e.note_invalid":"הערה ארוכה מדי או לא תקינה","e.phones_not_allowed":"מספרי טלפון מייבאים רק מי שרואה אותם","e.floor_limit":"יותר מדי קומות לבניין","e.floor_full":"הקומה מלאה","e.vacant_with_card":"{unit} ריקה אינה מקבלת כרטיס","e.entrance_too_long":"כניסה ארוכה מדי","e.extra_unit_unknown":"יחידה נוספת שלא קיימת בבניין","e.extra_unit_vacant":"יחידה נוספת ריקה אינה מקבלת כרטיס","e.extra_unit_phone_taken":"המספר כבר רשום ביחידה הנוספת","e.extra_units_full":"יותר מדי יחידות נוספות לכרטיס","e.extra_unit_cycle":"שורות שמחכות זו לזו: כל אחת מצרפת יחידה שנוצרת בשורה השנייה","e.area_invalid":"שטח לא תקין: מספר חיובי, ספרה אחת אחרי הנקודה לכל היותר","e.area_conflict":"שטח שונה לאותה {unit} בשורה אחרת",rowDepends:"מצורפת ליחידה {label} שנוצרת בשורה {row}","w.no_phone":"בלי טלפון","w.kind_ignored":"הסוג לא שונה: ה{unit} כבר קיימת","w.entrance_ignored":"הכניסה לא שונתה: ה{unit} כבר קיימת",errorsFile:"שגיאות-ייבוא"},et=nt("en","i18n/tenants-structure","en"),it={he:E,en:et},$t=["unit","units","cards","residents"],kt=t=>t==="commercial"||t==="mixed"?t:"residential";function D(t,s,e=A(["en"])){const i=`v.${t}.${s==="commercial"?"c":"r"}`;return it[e][i]??E[i]}function m(t,s,e,i=A(["en"])){const a=Object.fromEntries($t.map(r=>[r,D(r,s,i)]));return at(it[i][t]??E[t]??t,{...a,...e})}function P(t,s,e){return t in E?m(t,s,e):t.replace(/^[a-z]+\./,"")}function H(t,s){return t==="apartment"?m(s==="commercial"?"k.apartment.c":"k.apartment.r",s):P(`k.${t}`,s)}rt("i18n/tenants-structure",{he:E,en:et});var yt=Object.defineProperty,xt=Object.getOwnPropertyDescriptor,y=(t,s,e,i)=>{for(var a=i>1?void 0:i?xt(s,e):s,r=t.length-1,o;r>=0;r--)(o=t[r])&&(a=(i?o(s,e,a):o(a))||a);return i&&a&&yt(s,e,a),a};let g=class extends j{constructor(){super(...arguments),this.rows=[],this.kind="residential",this.current="",this.active="",this.label="",this.interactive=!0,this.page=0,this.followed=""}willUpdate(t){(t.has("current")||t.has("rows"))&&this.current&&this.current!==this.followed&&(this.followed=this.current,this.page=mt(this.rows,this.current))}cell(t,s){const e=H(s.kind,this.kind),i=D("unit",this.kind),a=s.cards?` · ${m("cardsN",this.kind,{n:s.cards})}`:"",r=s.mark==="new"?` · ${m("lg.new",this.kind)}`:"";return n`<button type="button" class="u" data-unit=${s.key} data-label=${s.label} data-k=${s.kind} data-m=${s.mark||c} ?data-cards=${s.cards>0}
      ?disabled=${!this.interactive} aria-current=${this.active===s.key?"true":"false"}
      title=${`${i} ${s.label} · ${e}${a}${r}`} aria-label=${`${i} ${s.label}, ${t.name}, ${e}${a}${r}`}
      @click=${()=>this.dispatchEvent(new CustomEvent("unit-pick",{detail:{key:s.key,floor:t.key},bubbles:!0,composed:!0}))}>${s.label}</button>`}render(){const{rows:t,page:s,pages:e}=ut(this.rows,this.page),i=this.rows.length,a=s*O+1,r=m("noUnits",this.kind),o=new Set(this.rows.flatMap(d=>d.units.map(f=>f.kind))),v=new Set(this.rows.flatMap(d=>d.units.map(f=>f.mark)));return n`<div class="b" role="group" aria-label=${this.label} data-structure-picture>
      ${e>1?n`<div class="pg" data-floors-pager>
        <button type="button" ?disabled=${s===0} @click=${()=>this.page=s-1}>${m("floorsUp",this.kind)}</button>
        <span role="status">${m("floorsPage",this.kind,{from:a,to:Math.min(i,a+O-1),n:i})}</span>
        <button type="button" ?disabled=${s>=e-1} @click=${()=>this.page=s+1}>${m("floorsDown",this.kind)}</button>
      </div>`:c}
      ${s===0?n`<div class="roof" aria-hidden="true"></div>`:c}
      ${t.map(d=>n`<div class="fl" ?data-cur=${d.key===this.current} ?data-fresh=${d.fresh} data-floor=${d.key} data-level=${d.level}>
        <button type="button" class="fno" ?disabled=${!this.interactive} title=${d.fresh?`${d.name} · ${m("newFloor",this.kind)}`:d.name}
          aria-pressed=${d.key===this.current?"true":"false"} aria-label=${d.fresh?`${d.name}, ${m("newFloor",this.kind)}`:d.name}
          @click=${()=>this.dispatchEvent(new CustomEvent("floor-pick",{detail:{key:d.key},bubbles:!0,composed:!0}))}>${d.name}</button>
        <div class="units">${d.units.length?d.units.map(f=>this.cell(d,f)):n`<span class="none">${r}</span>`}</div>
      </div>`)}
      ${s>=e-1?n`<div class="ground" aria-hidden="true">${m("lobby",this.kind)}</div>`:c}
      <div class="legend" aria-hidden="true">
        ${v.has("new")?n`<span><i data-k="new"></i>${m("lg.new",this.kind)}</span>`:c}
        ${v.has("blocked")?n`<span><i data-k="blocked"></i>${m("lg.cards",this.kind)}</span>`:c}
        ${["shop","office","storage","parking","vacant"].filter(d=>o.has(d)).map(d=>n`<span><i data-k=${d}></i>${m(`lg.${d}`,this.kind)}</span>`)}
      </div>
    </div>`}};g.styles=R`
    :host { display: block; min-inline-size: 0; }
    .b { display: grid; gap: var(--sw-s-1); min-inline-size: 0; }
    .roof { block-size: var(--sw-s-1h); margin-inline-start: var(--sw-s-10); border-radius: var(--sw-r-sm) var(--sw-r-sm) 0 0; background: var(--sw-border-strong); }
    .fl { display: grid; grid-template-columns: var(--sw-s-10) minmax(0, 1fr); align-items: start; gap: var(--sw-s-1); border-radius: var(--sw-r-md); }
    .fl[data-cur] { background: var(--sw-accent-soft); box-shadow: 0 0 0 var(--sw-s-1) var(--sw-accent-soft); }
    button { font: inherit; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
    .fno {
      min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-1); border: 0; border-radius: var(--sw-r-sm); background: transparent; cursor: pointer;
      color: var(--sw-text-2); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); line-height: var(--sw-lh-tight); overflow-wrap: anywhere; text-align: center;
    }
    .fl[data-cur] .fno { color: var(--sw-accent-text); }
    .fl[data-fresh] .fno { color: var(--sw-accent-text); text-decoration: underline dotted; }
    .units { display: flex; flex-wrap: wrap; gap: var(--sw-s-1); min-inline-size: 0; }
    .none { flex: 1; min-block-size: var(--sw-ctl-h-sm); display: grid; place-items: center; border-radius: var(--sw-r-sm); outline: thin dashed var(--sw-border-strong);
      outline-offset: calc(-1 * var(--sw-focus-w)); color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    .u {
      position: relative; flex: 1 1 var(--sw-s-10); max-inline-size: calc(var(--sw-s-10) * 3); min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-1);
      border-radius: var(--sw-r-sm); border: thin solid transparent; background: var(--sw-surface-3); color: var(--sw-text); cursor: pointer;
      font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      transition: transform var(--sw-t-press, 90ms) var(--sw-ease-out, ease-out);
    }
    .u[disabled] { cursor: default; }
    .u[data-k='shop'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .u[data-k='office'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .u[data-k='storage'] { background: repeating-linear-gradient(135deg, var(--sw-surface-3) 0 var(--sw-s-1), var(--sw-surface) var(--sw-s-1) var(--sw-s-2)); }
    /* TENANTS-UNIT-KIND-PARKING-2740: a parking space - upright stripes like the lines of a parking row (the storeroom's are slanted) */
    .u[data-k='parking'] { background: repeating-linear-gradient(90deg, var(--sw-surface-3) 0 var(--sw-s-1), var(--sw-surface) var(--sw-s-1) var(--sw-s-2)); }
    .u[data-k='vacant'] { background: transparent; border: thin dashed var(--sw-text-3); color: var(--sw-text-3); }
    .u[data-cards]::before { content: ''; position: absolute; inset-block-end: var(--sw-s-1); inset-inline-start: 50%; inline-size: var(--sw-s-3); block-size: var(--sw-focus-w);
      border-radius: var(--sw-r-pill); background: currentColor; opacity: 0.55; transform: translateX(-50%); }
    .u[data-m='new'] { background: var(--sw-accent); color: var(--sw-text-inverse); }
    .u[data-m='renamed']::after, .u[data-m='changed']::after { content: ''; position: absolute; inset-block-start: var(--sw-s-1); inset-inline-end: var(--sw-s-1);
      inline-size: var(--sw-s-1h); block-size: var(--sw-s-1h); border-radius: 50%; background: var(--sw-accent); }
    .u[data-m='blocked'] { border: var(--sw-focus-w) solid var(--sw-warning); }
    .u[aria-current='true'] { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-surface), 0 0 0 calc(var(--sw-focus-w) * 2) var(--sw-heading); z-index: 1; }
    .u:not([disabled]):active { transform: scale(var(--sw-press-scale, 0.96)); }
    .u:focus-visible, .fno:focus-visible, .pg button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .ground { block-size: var(--sw-s-4); margin-inline-start: var(--sw-s-10); border-radius: 0 0 var(--sw-r-sm) var(--sw-r-sm); background: var(--sw-surface-3); color: var(--sw-text-3);
      font-size: var(--sw-fs-2xs); display: grid; place-items: center; }
    .pg { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .pg button { display: inline-flex; align-items: center; min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-pill);
      border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); cursor: pointer; }
    .pg button[disabled] { opacity: var(--sw-disabled-opacity, 0.4); cursor: default; }
    .legend { display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-3); font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .legend i { display: inline-block; inline-size: var(--sw-s-3); block-size: var(--sw-s-3); border-radius: var(--sw-r-xs); margin-inline-end: var(--sw-s-1); vertical-align: middle; background: var(--sw-surface-3); }
    .legend i[data-k='new'] { background: var(--sw-accent); }
    .legend i[data-k='shop'] { background: var(--sw-warning-soft); }
    .legend i[data-k='office'] { background: var(--sw-success-soft); }
    /* the legend's swatch of each striped kind is striped the same way (the storeroom's was a plain swatch, now told apart from parking) */
    .legend i[data-k='storage'] { background: repeating-linear-gradient(135deg, var(--sw-surface-3) 0 var(--sw-s-1), var(--sw-surface) var(--sw-s-1) var(--sw-s-2)); }
    .legend i[data-k='parking'] { background: repeating-linear-gradient(90deg, var(--sw-surface-3) 0 var(--sw-s-1), var(--sw-surface) var(--sw-s-1) var(--sw-s-2)); }
    .legend i[data-k='vacant'] { background: transparent; border: thin dashed var(--sw-text-3); }
    .legend i[data-k='blocked'] { background: transparent; border: var(--sw-focus-w) solid var(--sw-warning); }
    @media (hover: hover) and (pointer: fine) { .u:not([disabled]):hover, .fno:hover { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-border-strong); } }
    @media (pointer: coarse) { .u, .fno, .pg button { min-block-size: var(--sw-touch); } }
  `;y([$({attribute:!1})],g.prototype,"rows",2);y([$()],g.prototype,"kind",2);y([$()],g.prototype,"current",2);y([$()],g.prototype,"active",2);y([$()],g.prototype,"label",2);y([$({type:Boolean})],g.prototype,"interactive",2);y([h()],g.prototype,"page",2);g=y([B("tenants-structure-picture")],g);const _t=()=>tt("tenants/summary"),J=t=>tt(x`tenants/buildings/${t}/structure/editor`),Z=(t,s,e)=>F(x`tenants/buildings/${t}/structure/wizard`,{...s,apply:!!e,...e??{}}),zt=(t,s,e)=>F(x`tenants/buildings/${t}/floors`,{name:s,level:e}),Ft=t=>W(x`tenants/floors/${t}`,{method:"DELETE"}),Pt=(t,s,e="apartment")=>F("tenants/units",{floor_id:t,kind:e}),S=(t,s,e)=>ot(x`tenants/units/${t}`,{revision:s,...e}),Dt=(t,s,e)=>W(x`tenants/units/${t}`+I({revision:s,move_to:e??null}),{method:"DELETE"}),Et=(t,s,e,i,a)=>F(x`tenants/units/${t}/merge`,{revision:s,into:e,into_revision:i}),Q=(t,s,e)=>F("tenants/units/copy-floor",{from_floor_id:t,to_floor_ids:s,apply:!!e,...e??{}}),Tt={"Content-Type":"application/octet-stream"},Nt=(t,s,e)=>W("tenants/import/preview"+I({building_id:t,floor_word:e}),{method:"POST",body:s,headers:Tt}),Ot=async(t,s,e)=>(await lt("tenants/import/template"+I({building_id:t,format:s,lang:e}))).blob,At=t=>F("tenants/import/apply",{plan_id:t});var Kt=Object.defineProperty,Mt=Object.getOwnPropertyDescriptor,b=(t,s,e,i)=>{for(var a=i>1?void 0:i?Mt(s,e):s,r=t.length-1,o;r>=0;r--)(o=t[r])&&(a=(i?o(s,e,a):o(a))||a);return i&&a&&Kt(s,e,a),a};const T=6;let w=class extends j{constructor(){super(...arguments),this.view=null,this.buildingName="",this.kind="residential",this.file=null,this.preview=null,this.busy=!1,this.fetching=!1,this.error="",this.note="",this.page=0,this.step="file",this.floorWord=""}t(t,s){return m(t,this.kind,s)}get word(){return this.floorWord||this.t("floorNameDefault",{n:""}).trim()}async read(t){if(this.view){this.file=t,this.busy=!0,this.error="",this.note="",this.preview=null,this.page=0;try{this.preview=await Nt(this.view.building_id,t,this.word),this.step="will"}catch(s){this.error=z(s)}finally{this.busy=!1}}}async save(){const t=this.preview,s=this.file;if(!(!t||!s)){this.busy=!0;try{const e=await At(t.plan_id);this.preview=null,this.file=null,this.note=this.t("imp.done"),this.dispatchEvent(new CustomEvent("imported",{detail:{structure:e.structure},bubbles:!0,composed:!0}))}catch(e){const i=e instanceof C?e.code:"";if(i==="tenants_import_stale"||i==="tenants_import_gone"){this.busy=!1,await this.read(s),this.note=this.t("imp.stale");return}this.error=z(e)}finally{this.busy=!1}}}async downloadTemplate(t){if(this.view){this.fetching=!0,this.error="";try{const s=await Ot(this.view.building_id,t,A(["en"]));q(s,Y(this.t("templateFile"),this.buildingName,t))}catch(s){this.error=z(s)}finally{this.fetching=!1}}}downloadErrors(){const t=this.preview;if(!t)return;const s=D("unit",this.kind),e=gt(t.rows,["#",this.t("col.floor"),s,this.t("col.name"),this.t("act.error")],i=>P(`e.${i}`,this.kind));q(new Blob([e],{type:"text/csv;charset=utf-8"}),Y(this.t("errorsFile"),this.buildingName))}rowLine(t){const s=D("unit",this.kind),e=[t.name,t.phone_masked??(t.name?this.t("noPhone"):""),t.role?P(`role.${t.role}`,this.kind):""].filter(Boolean).join(" · "),i=t.errors.length?{tone:"bad",text:P(`e.${t.errors[0]}`,this.kind)}:t.action==="create"?{tone:"acc",text:t.creates.map(a=>this.t(`cr.${a}`)).join(" + ")}:t.action==="update"?{tone:"",text:this.t("act.update")}:{tone:"ok",text:this.t("act.unchanged")};return n`<div class="row" data-import-row=${t.row} data-action=${t.action}><span class="no">${t.row}</span>
      <div class="tx"><b dir="auto">${this.t("rowPlace",{floor:t.floor||"—",unit:s,label:t.unit||"—"})}</b>${e?n`<small>${e}</small>`:c}${t.depends_on?.length?n`<small data-import-depends>${t.depends_on.map(a=>this.t("rowDepends",{label:a.unit,row:a.row})).join(" · ")}</small>`:c}</div>
      <span class="tag" data-tone=${i.tone} title=${t.warnings.map(a=>P(`w.${a}`,this.kind)).join(" · ")}>${i.text}</span></div>`}filePanel(){const t=this.preview,s=this.view,e=t?Math.max(1,Math.ceil(t.rows.length/T)):1,i=Math.min(this.page,e-1),a=t?t.rows.slice(i*T,i*T+T):[];return n`<section class="panel" data-step="file" ?data-on=${this.step==="file"} data-import-file>
      <h3><sw-icon name="upload" size="18"></sw-icon><span class="t" dir="auto">${this.file?.name??this.t("mode.import")}</span>
        ${t?n`<small>${this.t("imp.fileRows",{n:t.file.rows})}${t.file.sheet?n` · <span dir="auto">${t.file.sheet}</span>`:c}</small>`:c}<span class="sp"></span>
        <sw-button size="sm" icon=${this.file?"refresh":"upload"} ?disabled=${this.busy} data-import-pick @click=${()=>this.input.click()}>${this.file?this.t("imp.other"):this.t("imp.pick")}</sw-button></h3>
      <input type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-import-input
        @change=${r=>{const o=r.target.files?.[0];r.target.value="",o&&this.read(o)}} />
      ${t?n`<div class="tags" role="group" aria-label=${this.t("imp.columns")} data-import-columns>${t.columns.map(r=>n`<span class="tag" data-tone=${r.field?"ok":"off"}
            data-column=${r.field??""} title=${r.field?"":this.t("imp.ignored")}>${r.field?n`<sw-icon name="check" size="12"></sw-icon>`:c}<span dir="auto">${r.header||"—"}</span></span>`)}</div>
          <div class="list" data-import-rows>${a.map(r=>this.rowLine(r))}</div>
          ${e>1?n`<div class="pager" data-import-pager><sw-button size="sm" variant="ghost" icon="chevronUp" iconOnly label=${this.t("floorsUp")} ?disabled=${i===0} @click=${()=>this.page=i-1}></sw-button>
            <span>${i+1} / ${e}</span><sw-button size="sm" variant="ghost" icon="chevronDown" iconOnly label=${this.t("floorsDown")} ?disabled=${i>=e-1} @click=${()=>this.page=i+1}></sw-button></div>`:c}
          <div class="grow"></div>
          <p class="hint">${this.t("imp.rowsShown",{shown:t.rows_shown,n:t.totals.rows})}</p>`:n`<div class="pick">
          <p class="hint">${this.t("imp.empty")}</p>
          <div class="tpl" data-import-templates><sw-button size="sm" icon="download" ?disabled=${this.busy||this.fetching} data-import-template="xlsx"
            @click=${()=>void this.downloadTemplate("xlsx")}>${this.t("imp.template")}</sw-button><sw-button size="sm" variant="ghost" ?disabled=${this.busy||this.fetching}
            data-import-template="csv" @click=${()=>void this.downloadTemplate("csv")}>${this.t("imp.templateCsv")}</sw-button></div>
          <p class="hint">${this.t("imp.formats",{kb:Math.floor(s.limits.import_bytes/1024),rows:s.limits.import_rows})}</p>
          <sw-field label=${this.t("imp.floorWord")}><input class="in" dir="auto" maxlength="30" data-import-floor-word .value=${this.word}
            @input=${r=>this.floorWord=r.target.value} /></sw-field>
          ${this.busy?n`<sw-state-panel state="loading" compact heading=${this.t("imp.reading")}></sw-state-panel>`:c}
          ${this.error?n`<p class="note" role="alert" data-import-error>${this.error}</p>`:c}
        </div>`}
    </section>`}willPanel(){const t=this.preview,s=t?[{n:t.totals.floors_new,t:this.t("imp.floorsNew"),s:this.t("imp.floorsNewHint"),tone:"acc",key:"floors"},{n:t.totals.units_new,t:this.t("imp.unitsNew"),s:t.units_new.slice(0,4).map(a=>a.label).join(", "),tone:"acc",key:"units"},{n:t.totals.cards_new,t:this.t("imp.cardsNew"),s:this.t("imp.cardsNewHint"),tone:"ok",key:"cards"},{n:t.totals.cards_updated,t:this.t("imp.cardsUpdated"),s:this.t("imp.cardsUpdatedHint"),tone:"",key:"updated"},{n:t.totals.links??0,t:this.t("imp.links"),s:this.t("imp.linksHint"),tone:"",key:"links"},{n:t.totals.areas??0,t:this.t("imp.areas"),s:this.t("imp.areasHint"),tone:"",key:"areas"},{n:t.totals.unchanged,t:this.t("imp.unchanged"),s:"",tone:"",key:"unchanged"},{n:t.totals.errors,t:this.t("imp.errors"),s:this.t("imp.errorsHint"),tone:"bad",key:"errors"}].filter(a=>a.n>0||a.key==="errors"||a.key==="cards"):[],e=!!t&&t.totals.floors_new+t.totals.units_new+t.totals.cards_new+t.totals.cards_updated+(t.totals.links??0)+(t.totals.areas??0)===0,i=!!t&&t.can_apply;return n`<section class="panel" data-step="will" ?data-on=${this.step==="will"} data-import-summary>
      <h3>${this.t("imp.will")}</h3>
      ${t?n`<div class="list">${s.map(a=>n`<div class="will" data-tone=${a.tone} data-will=${a.key}><b class="n">${a.n}</b>
          <div class="tx"><b>${a.t}</b>${a.s?n`<small dir="auto">${a.s}</small>`:c}</div></div>`)}</div>`:n`<p class="hint">${this.t("imp.empty")}</p>`}
      ${this.note?n`<p class="note" role="status" data-import-note>${this.note}</p>`:c}
      ${t&&this.error?n`<p class="note" role="alert" data-import-error>${this.error}</p>`:c}
      <div class="grow"></div>
      <p class="who">${this.t("imp.who")}</p>
      ${t&&!i&&!e?n`<p class="hint" data-import-no-right>${this.t("imp.noRight")}</p>`:c}
      <sw-button variant="primary" ?disabled=${!t||this.busy||e||!i} data-import-save @click=${()=>void this.save()}>
        ${e?this.t("imp.saveNothing"):this.t("imp.save")}</sw-button>
      ${t&&t.totals.errors?n`<sw-button icon="download" ?disabled=${this.busy} data-import-errors @click=${()=>this.downloadErrors()}>${this.t("imp.downloadErrors")}</sw-button>`:c}
    </section>`}render(){if(!this.view)return n`<sw-state-panel state="loading"></sw-state-panel>`;const t=this.preview?G(this.view.floors,this.preview):G(this.view.floors,{floors_new:[],units_new:[]}),s=t.reduce((e,i)=>e+i.units.length,0);return n`<sw-segmented class="steps" size="sm" block label=${this.t("steps")} data-import-steps .value=${this.step}
        .options=${["file","building","will"].map(e=>({value:e,label:this.t(e==="will"?"step.will":e==="file"?"step.file":"step.building"),attrs:{"data-step-key":e}}))}
        @change=${e=>this.step=e.detail.value}></sw-segmented>
      <div class="cols" data-import-view>
        ${this.filePanel()}
        <section class="panel" data-step="building" ?data-on=${this.step==="building"} data-import-building>
          <h3><span class="t">${this.buildingName}</span><small>${this.t("picTitle",{n:s,floors:t.length})}</small></h3>
          <tenants-structure-picture .rows=${t} kind=${this.kind} .interactive=${!1} label=${this.buildingName}></tenants-structure-picture>
        </section>
        ${this.willPanel()}
      </div>`}};w.styles=R`
    :host { display: block; min-inline-size: 0; }
    .cols { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 0.9fr); gap: var(--sw-gap-lg); align-items: stretch; }
    .panel { display: flex; flex-direction: column; gap: var(--sw-s-2); background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border);
      border-radius: var(--sw-r-lg); padding: var(--sw-s-3); min-inline-size: 0; }
    .panel h3 { display: flex; align-items: baseline; gap: var(--sw-s-2); margin: 0; font-size: var(--sw-fs-md); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); min-inline-size: 0; }
    .panel h3 .t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .panel h3 small { color: var(--sw-text-2); font-weight: var(--sw-fw-regular); font-size: var(--sw-fs-xs); white-space: nowrap; }
    .sp { flex: 1; }
    .tags { display: flex; flex-wrap: wrap; gap: var(--sw-s-1); }
    .tag { display: inline-flex; align-items: center; gap: var(--sw-s-1); min-block-size: var(--sw-s-6); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-pill); background: var(--sw-surface-3);
      color: var(--sw-text-2); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); white-space: nowrap; }
    .tag[data-tone='ok'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .tag[data-tone='acc'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); }
    .tag[data-tone='bad'] { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
    .tag[data-tone='off'] { text-decoration: line-through; }
    .list { display: grid; gap: var(--sw-s-1); }
    .row { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-1) var(--sw-s-2); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .row .tx { flex: 1; display: grid; min-inline-size: 0; }
    .row .tx b { font-size: var(--sw-fs-sm); color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .row .tx small { font-size: var(--sw-fs-xs); color: var(--sw-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; unicode-bidi: plaintext; }
    .row .no { flex: none; min-inline-size: var(--sw-s-6); font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-variant-numeric: tabular-nums; }
    .will { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-1) var(--sw-s-2); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .will b.n { flex: none; min-inline-size: var(--sw-s-8); text-align: center; font-size: var(--sw-fs-2xl); font-weight: var(--sw-fw-bold); color: var(--sw-heading); font-variant-numeric: tabular-nums; }
    .will .tx { display: grid; min-inline-size: 0; }
    .will .tx b { font-size: var(--sw-fs-sm); color: var(--sw-heading); }
    .will .tx small { font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .will[data-tone='bad'] b.n { color: var(--sw-danger-text); }
    .hint, .who { margin: 0; font-size: var(--sw-fs-xs); color: var(--sw-text-2); line-height: var(--sw-lh-tight); }
    .note { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text); }
    .grow { flex: 1; }
    .pager { display: flex; align-items: center; justify-content: space-between; font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .pick { display: grid; gap: var(--sw-s-2); justify-items: start; }
    .tpl { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); }
    input[type='file'] { display: none; }
    input.in { font: inherit; min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-md); border: thin solid var(--sw-border-strong);
      background: var(--sw-surface); color: var(--sw-text); inline-size: 100%; box-sizing: border-box; }
    .steps { display: none; margin-block-end: var(--sw-s-2); }
    @media (max-width: 63.9375em) {
      .steps { display: block; }
      .cols { grid-template-columns: minmax(0, 1fr); }
      .cols > [data-step]:not([data-on]) { display: none; }
    }
  `;b([$({attribute:!1})],w.prototype,"view",2);b([$({attribute:"building-name"})],w.prototype,"buildingName",2);b([$()],w.prototype,"kind",2);b([h()],w.prototype,"file",2);b([h()],w.prototype,"preview",2);b([h()],w.prototype,"busy",2);b([h()],w.prototype,"fetching",2);b([h()],w.prototype,"error",2);b([h()],w.prototype,"note",2);b([h()],w.prototype,"page",2);b([h()],w.prototype,"step",2);b([dt("input[type=file]")],w.prototype,"input",2);w=b([B("tenants-import")],w);var Ut=Object.defineProperty,St=Object.getOwnPropertyDescriptor,u=(t,s,e,i)=>{for(var a=i>1?void 0:i?St(s,e):s,r=t.length-1,o;r>=0;r--)(o=t[r])&&(a=(i?o(s,e,a):o(a))||a);return i&&a&&Ut(s,e,a),a};const Ct=4,k=8,Ht=["apartment","shop","office","storage","parking","vacant"];let p=class extends j{constructor(){super(...arguments),this.route=null,this.summary=null,this.bid="",this.view=null,this.mode="edit",this.step="building",this.floorKey="",this.unitKey="",this.unitPage=0,this.error="",this.note="",this.busy=!1,this.form={perFloor:4,topCount:null,ground:"same",numbering:"run",addFloors:[]},this.plan=null,this.planOf=null,this.copyTo=new Set,this.ask=null,this.blocked=null,this.moveTo="",this.nameDraft="",this.areaDraft="",this.floorDraft=null,this.seq=0,this.formFor=""}connectedCallback(){super.connectedCallback(),this.load()}get kind(){return kt(this.summary?.buildings.find(t=>t.id===this.bid)?.kind??this.summary?.kind)}t(t,s){return m(t,this.kind,s)}get rows(){return this.plan?pt(this.plan):N(this.view?.floors??[])}get stored(){return N(this.view?.floors??[])}get floor(){return this.stored.find(t=>t.key===this.floorKey)}get canEdit(){return!!this.view?.can_edit}async load(){this.error="";try{this.summary=await _t(),this.summary.buildings.some(t=>t.id===this.bid)||(this.bid=this.summary.buildings[0]?.id??""),this.bid&&await this.openBuilding(this.bid)}catch(t){this.error=z(t)||this.t("loadError")}}async openBuilding(t){const s=++this.seq;this.bid=t,this.view=null,this.clearPlan(),this.note="";try{const e=await J(t);if(s!==this.seq)return;this.show(e)}catch(e){s===this.seq&&(this.error=z(e)||this.t("loadError"))}}show(t){this.view=t;const s=N(t.floors);s.some(i=>i.key===this.floorKey)||(this.floorKey=s.find(i=>i.units.length)?.key??s[0]?.key??"");const e=s.find(i=>i.key===this.floorKey);if(e?.units.some(i=>i.key===this.unitKey)||(this.unitKey=e?.units[0]?.key??""),this.nameDraft=e?.units.find(i=>i.key===this.unitKey)?.label??"",this.areaDraft=this.areaOfUnit(e?.units.find(i=>i.key===this.unitKey)),e&&(this.unitPage=Math.min(this.unitPage,Math.max(0,Math.ceil(e.units.length/k)-1))),this.formFor!==t.building_id){this.formFor=t.building_id;const i=s.filter(r=>r.units.length).map(r=>r.units.length).sort((r,o)=>r-o),a=i.length?i[Math.floor((i.length-1)/2)]:4;this.form={perFloor:Math.max(1,Math.min(M,a)),topCount:null,ground:"same",numbering:bt(t.floors),addFloors:[]}}}clearPlan(){this.plan=null,this.planOf=null}async write(t){if(!this.busy){this.busy=!0;try{await t()}catch(s){const e=s instanceof C?s.code:"";e==="tenants_structure_moved"||e==="tenants_plan_changed"||e==="tenants_unit_moved"?(this.clearPlan(),this.show(await J(this.bid)),this.note=this.t("moved")):e==="tenants_unit_has_cards"&&s instanceof C?(this.blocked={key:this.unitKey,n:Number(s.body.details?.cards??0)},this.ask=null):this.note=z(s)}finally{this.busy=!1}}}setForm(t){this.form={...this.form,...t},this.planOf==="wizard"&&this.clearPlan()}wizardBody(){return wt(this.form,this.view?.floors??[],this.kind==="commercial"?"office":"apartment")}previewWizard(){return this.write(async()=>{this.plan=await Z(this.bid,this.wizardBody()),this.planOf="wizard",this.note=this.t("planNote"),this.step="building"})}applyPlan(){const t=this.plan;if(t)return this.write(async()=>{const s={revision:t.revision,plan:t.plan},e=this.planOf==="copy"?await Q(this.floorKey,[...this.copyTo],s):await Z(this.bid,this.wizardBody(),s);this.clearPlan(),this.copyTo=new Set,e.structure&&this.show(e.structure),this.note=this.t("saved")})}dropFloor(t){if(t.id)return this.write(async()=>{const s=await Ft(t.id);this.ask=null,this.floorKey="",this.show(s.structure),this.note=this.t("floorRemoved",{name:t.name})})}addFloor(){const t=this.floorDraft;if(!(!t||!t.name.trim()))return this.write(async()=>{const s=await zt(this.bid,t.name.trim(),t.level);this.floorDraft=null,this.clearPlan(),this.floorKey=s.floor.id,this.show(s.structure),this.note=""})}pickUnit(t,s){if(this.plan)return;s&&s!==this.floorKey&&(this.floorKey=s,this.unitPage=0,this.copyTo=new Set),this.unitKey=t;const e=this.floor,i=e?.units.findIndex(a=>a.key===t)??-1;i>=0&&(this.unitPage=Math.floor(i/k)),this.nameDraft=e?.units[i]?.label??"",this.areaDraft=this.areaOfUnit(e?.units[i]),this.ask=null,this.blocked=null,this.step="floor"}areaOfUnit(t){return ct(t?.area??null,A(["en"]))}typedArea(){const t=this.areaDraft.trim();return t?ht(t)??void 0:null}saveArea(){const t=this.unit(),s=this.typedArea();if(!(!t?.id||s===void 0||s===(t.area??null)))return this.write(async()=>{this.show((await S(t.id,t.revision,{area_centi:s})).structure),this.note=""})}pickFloor(t){this.plan||(this.floorKey=t,this.unitPage=0,this.copyTo=new Set,this.unitKey=this.floor?.units[0]?.key??"",this.nameDraft=this.floor?.units[0]?.label??"",this.areaDraft=this.areaOfUnit(this.floor?.units[0]),this.ask=null,this.blocked=null,this.step="floor")}unit(t=this.unitKey){return this.floor?.units.find(s=>s.key===t)}grow(){const t=this.floor;if(t?.id)return this.write(async()=>{const s=await Pt(t.id,void 0,this.kind==="commercial"?"office":"apartment");this.unitKey=s.unit.id,this.show(s.structure),this.nameDraft=s.unit.label,this.unitPage=Math.floor(Math.max(0,(this.floor?.units.length??1)-1)/k),this.note=""})}rename(){const t=this.unit(),s=this.nameDraft.trim();if(!(!t?.id||!s||s===t.label))return this.write(async()=>{const e=await S(t.id,t.revision,{label:s});this.show(e.structure),this.note=""})}setKind(t){const s=this.unit();if(!(!s?.id||s.kind===t))return this.write(async()=>{this.show((await S(s.id,s.revision,{kind:t})).structure)})}dropUnit(t,s){const e=this.unit(t);if(e?.id)return this.write(async()=>{const i=await Dt(e.id,e.revision,s),a=s?this.stored.flatMap(r=>r.units).find(r=>r.id===s)?.label??"":"";this.ask=null,this.blocked=null,this.moveTo="",this.show(i.structure),this.note=s?this.t("movedDone",{n:i.moved,to:a,label:e.label}):this.t("removeDone",{label:e.label})})}merge(t){const s=this.floor,e=s?.units.findIndex(r=>r.key===t)??-1,i=s?.units[e],a=s?.units[e+1];if(!(!i?.id||!a?.id))return this.write(async()=>{const r=await Et(a.id,a.revision,i.id,i.revision);this.ask=null,this.unitKey=i.key,this.show(r.structure),this.note=this.t("mergeDone",{a:a.label,b:i.label,n:r.moved??0})})}previewCopy(){if(!(!this.floorKey||!this.copyTo.size))return this.write(async()=>{this.plan=await Q(this.floorKey,[...this.copyTo]),this.planOf="copy",this.note=this.t("planNote"),this.step="building"})}stepper(t,s,e,i,a,r){return n`<span class="num" role="group" aria-label=${a} data-stepper=${r}>
      <sw-button size="sm" icon="minus" iconOnly round label=${this.t("less",{label:a})} ?disabled=${t<=s||this.busy} data-less @click=${()=>i(t-1)}></sw-button>
      <b>${t}</b>
      <sw-button size="sm" icon="plus" iconOnly round label=${this.t("more",{label:a})} ?disabled=${t>=e||this.busy} data-more @click=${()=>i(t+1)}></sw-button></span>`}chooser(){const t=this.summary?.buildings??[];return t.length<2?c:t.length<=Ct?n`<sw-segmented size="sm" label=${this.t("building")} value=${this.bid} data-building-chooser
        .options=${t.map(s=>({value:s.id,label:s.name,attrs:{"data-building":s.id}}))}
        @change=${s=>void this.openBuilding(String(s.detail.value))}></sw-segmented>`:n`<sw-field label=${this.t("building")}><select data-building-chooser .value=${this.bid} @change=${s=>void this.openBuilding(s.target.value)}>
      ${t.map(s=>n`<option value=${s.id} ?selected=${s.id===this.bid}>${s.name}</option>`)}</select></sw-field>`}wizard(){const t=this.view,s=t.floors.length,e=vt(this.form.numbering,5,this.form.perFloor,this.form.perFloor*4),i=t.floors.some(o=>o.level===0),a=this.form.topCount??this.form.perFloor,r=this.floorDraft;return n`<section class="panel" data-step="wizard" ?data-on=${this.step==="wizard"} data-structure-wizard>
      <h3>${this.t("step.wizard")}</h3>
      <div class="line"><span class="k">${this.t("floors")}<small>${this.t("floorsHint",{n:s})}</small></span>
        <sw-button size="sm" icon="plus" ?disabled=${this.busy||!!r} data-add-floor title=${this.t("addFloorTitle")}
          @click=${()=>this.floorDraft={level:X(t.floors.map(o=>o.level)),name:this.t("floorNameDefault",{n:X(t.floors.map(o=>o.level))})}}>${this.t("addFloor")}</sw-button></div>
      ${r?n`<div class="box" data-floor-draft>
        <h4>${this.t("addFloorTitle")}</h4>
        <div class="row2"><sw-field label=${this.t("floorName")}><input class="in" dir="auto" data-floor-name .value=${r.name} maxlength="120"
            @input=${o=>this.floorDraft={...r,name:o.target.value}} /></sw-field>
          <sw-field label=${this.t("floorLevel")}><input class="in" type="number" inputmode="numeric" data-floor-level .value=${String(r.level)} min=${t.limits.level_min} max=${t.limits.level_max}
            @input=${o=>this.floorDraft={...r,level:Number(o.target.value)||0}} /></sw-field></div>
        <p class="hint">${this.t("addFloorHint")}</p>
        <div class="foot"><sw-button size="sm" variant="primary" ?disabled=${this.busy||!r.name.trim()} data-add-floor-save @click=${()=>void this.addFloor()}>${this.t("add")}</sw-button>
          <sw-button size="sm" variant="ghost" @click=${()=>this.floorDraft=null}>${this.t("cancel")}</sw-button></div></div>`:n`
      <div class="line"><span class="k">${this.t("perFloor")}<small>${this.t("perFloorHint")}</small></span>${this.stepper(this.form.perFloor,0,Math.min(M,t.limits.per_floor),o=>this.setForm({perFloor:o}),this.t("perFloor"),"per")}</div>
      <div class="line"><span class="k">${this.t("topFloor")}</span>${this.stepper(a,0,Math.min(M,t.limits.per_floor),o=>this.setForm({topCount:o}),this.t("topFloor"),"top")}</div>
      <div class="stack"><span class="k">${this.t("numbering")}${e?n`<small dir="auto">${this.t("numExample",{ex:e})}</small>`:c}</span>
        <sw-segmented size="sm" block label=${this.t("numbering")} data-numbering .value=${this.form.numbering}
          .options=${["run","floor","keep"].map(o=>({value:o,label:this.t(`num.${o}`)}))}
          @change=${o=>this.setForm({numbering:o.detail.value})}></sw-segmented></div>
      ${i?n`<div class="stack"><span class="k">${this.t("ground")}</span>
        <sw-segmented size="sm" block label=${this.t("ground")} data-ground .value=${this.form.ground}
          .options=${["same","shops","none"].map(o=>({value:o,label:this.t(`ground.${o}`)}))}
          @change=${o=>this.setForm({ground:o.detail.value})}></sw-segmented></div>`:c}
      <div class="grow"></div>
      <div class="foot">
        <sw-button size="sm" ?disabled=${this.busy||!s} data-wizard-preview @click=${()=>void this.previewWizard()}>${this.t("preview")}</sw-button>
        <span class="sp"></span>
        <sw-button size="sm" variant="primary" ?disabled=${this.busy||this.planOf!=="wizard"||!this.plan||U(this.plan.totals)} data-wizard-apply
          @click=${()=>void this.applyPlan()}>${this.t("applyAll")}</sw-button></div>`}
      <p class="who">${this.t("wizWho")}</p>
    </section>`}buildingPanel(){const t=this.view,s=this.summary?.buildings.find(a=>a.id===this.bid),e=this.rows,i=e.reduce((a,r)=>a+r.units.length,0);return n`<section class="panel" data-step="building" ?data-on=${this.step==="building"} data-structure-building>
      <h3>${s?.name??""}<small data-structure-counts>${this.t("picTitle",{n:i,floors:e.length})}</small></h3>
      ${this.plan?n`<div class="box" data-plan=${this.planOf??""}>
        <div class="tags" data-plan-tags>${U(this.plan.totals)?n`<span class="tag">${this.t("plan.none")}</span>`:st(this.plan.totals).map(a=>n`<span class="tag" data-tone=${a.tone} data-tag=${a.key}>${this.t(a.key,{n:a.n})}</span>`)}</div>
        <div class="foot"><span class="hint">${this.t("planNote")}</span><span class="sp"></span>
          <sw-button size="sm" variant="ghost" data-plan-cancel @click=${()=>{this.clearPlan(),this.note=""}}>${this.t("cancel")}</sw-button>
          ${this.planOf==="copy"?n`<sw-button size="sm" variant="primary" ?disabled=${this.busy||U(this.plan.totals)} data-copy-apply @click=${()=>void this.applyPlan()}>${this.t("confirm")}</sw-button>`:c}
        </div></div>`:c}
      ${t.floors.length?n`<tenants-structure-picture .rows=${e} kind=${this.kind} current=${this.plan?"":this.floorKey} active=${this.plan?"":this.unitKey}
          ?interactive=${!this.plan} label=${s?.name??""} @floor-pick=${a=>this.pickFloor(a.detail.key)}
          @unit-pick=${a=>this.pickUnit(a.detail.key,a.detail.floor)}></tenants-structure-picture>`:n`<sw-state-panel icon="floor" state="empty" compact heading=${this.t("noFloors")} hint=${this.t("noFloorsHint")} data-structure-state="no-floors"></sw-state-panel>`}
      ${this.note?n`<p class="note" role="status" data-structure-note>${this.note}</p>`:c}
    </section>`}floorPanel(){const t=this.floor;if(!t)return n`<section class="panel" data-step="floor" ?data-on=${this.step==="floor"} data-structure-floor></section>`;const s=D("unit",this.kind),e=t.units.reduce((l,_)=>l+_.cards,0),i=this.unit(),a=i?t.units.findIndex(l=>l.key===i.key):-1,r=a>=0?t.units[a+1]:void 0,o=Math.max(1,Math.ceil(t.units.length/k)),v=Math.min(this.unitPage,o-1),d=t.units.slice(v*k,v*k+k),f=this.canEdit&&!this.plan,K=this.blocked?ft(this.stored,i?.id??""):[],L=this.stored.filter(l=>l.key!==t.key&&l.id);return n`<section class="panel" data-step="floor" ?data-on=${this.step==="floor"} data-structure-floor=${t.key}>
      <h3><span>${t.name}</span><small>${this.t("floorCards",{n:e})}</small><span class="sp"></span>
        ${f?this.stepper(t.units.length,0,this.view.limits.per_floor,l=>l>t.units.length?void this.grow():this.shrink(t),this.t("unitsOnFloor"),"floor"):c}</h3>
      ${t.units.length?n`<div class="ulist" role="group" aria-label=${this.t("unitsOnFloor")} data-unit-list>${d.map(l=>n`<button type="button" class="ucell"
          aria-current=${l.key===this.unitKey?"true":"false"} data-cell=${l.label} @click=${()=>this.pickUnit(l.key)}>
          <b title=${l.label}>${l.label}</b><small>${l.cards?this.t("cardsN",{n:l.cards}):H(l.kind,this.kind)}</small></button>`)}</div>
        ${o>1?n`<div class="pager" data-unit-pager><button class="pill" ?disabled=${v===0} @click=${()=>this.unitPage=v-1} aria-label=${this.t("floorsUp")}><sw-icon name="chevronUp" size="14"></sw-icon></button>
          <span>${v+1} / ${o}</span><button class="pill" ?disabled=${v>=o-1} @click=${()=>this.unitPage=v+1} aria-label=${this.t("floorsDown")}><sw-icon name="chevronDown" size="14"></sw-icon></button></div>`:c}`:n`<p class="hint" data-structure-state="no-units">${this.t("noUnitsOnFloor")}</p>
          ${f&&t.removable&&this.ask?.what!=="floor"?n`<div class="foot"><span class="sp"></span><sw-button size="sm" variant="ghost" icon="trash" ?disabled=${this.busy}
            data-floor-remove @click=${()=>{this.blocked=null,this.ask={what:"floor",key:t.key}}}>${this.t("floorRemove")}</sw-button></div>`:c}`}
      ${f?this.blocked&&i?n`<div class="box stop" role="alert" data-blocked=${i.label}>
            <p>${this.t("blocked",{label:i.label,n:this.blocked.n})}</p>
            <sw-field label=${this.t("moveTo")}><select data-move-to .value=${this.moveTo} @change=${l=>this.moveTo=l.target.value}>
              <option value="" ?selected=${!this.moveTo}>—</option>
              ${K.map(l=>n`<option value=${l.id} ?selected=${l.id===this.moveTo}>${l.floor} · ${s} ${l.label}</option>`)}</select></sw-field>
            <div class="foot"><sw-button size="sm" variant="danger" ?disabled=${this.busy||!this.moveTo} data-move-remove @click=${()=>void this.dropUnit(i.key,this.moveTo)}>${this.t("moveAndRemove")}</sw-button>
              <sw-button size="sm" variant="ghost" @click=${()=>{this.blocked=null,this.moveTo=""}}>${this.t("cancel")}</sw-button></div></div>`:this.ask?.what==="floor"?n`<div class="box" role="alertdialog" aria-label=${this.t("floorRemoveAsk",{name:t.name})} data-ask="floor">
            <p class="note">${this.t("floorRemoveAsk",{name:t.name})}</p>
            <div class="foot"><sw-button size="sm" variant="danger" ?disabled=${this.busy} data-ask-yes @click=${()=>void this.dropFloor(t)}>${this.t("floorRemove")}</sw-button>
              <sw-button size="sm" variant="ghost" @click=${()=>this.ask=null}>${this.t("cancel")}</sw-button></div></div>`:this.ask?this.askBox(t,this.ask):i?n`<div class="box" data-cell-edit=${i.label}>
            <div class="row2"><sw-field class="name-field" label=${this.t("unitName")} hint=${this.t("unitNameHint")}><input class="in" dir="auto" data-unit-name
                title=${this.t("unitNameHint")} maxlength=${this.view.limits.label_max}
                .value=${this.nameDraft} @input=${l=>this.nameDraft=l.target.value}
                @keydown=${l=>{l.key==="Enter"&&this.rename()}} /></sw-field>
              <sw-button size="sm" ?disabled=${this.busy||!this.nameDraft.trim()||this.nameDraft.trim()===i.label} data-rename @click=${()=>void this.rename()}>${this.t("saveName")}</sw-button></div>
            <div class="row2"><sw-field inline label=${this.t("unitArea")} unit=${this.t("sqm")}><input class="in" dir="ltr" inputmode="decimal" data-unit-area maxlength="10"
                title=${this.t("unitAreaHint")} .value=${this.areaDraft}
                @input=${l=>this.areaDraft=l.target.value}
                @keydown=${l=>{l.key==="Enter"&&this.saveArea()}} /></sw-field>
              <sw-button size="sm" ?disabled=${this.busy||this.typedArea()===void 0||this.typedArea()===(i.area??null)} data-area-save @click=${()=>void this.saveArea()}>${this.t("saveArea")}</sw-button></div>
            <div class="tags" role="group" aria-label=${this.t("kind")}>${Ht.map(l=>n`<button type="button" class="pill" aria-pressed=${i.kind===l?"true":"false"}
              data-kind=${l} ?disabled=${this.busy} @click=${()=>void this.setKind(l)}>${H(l,this.kind)}</button>`)}</div>
            <div class="foot"><sw-button size="sm" ?disabled=${this.busy||!r} data-merge @click=${()=>this.ask={what:"merge",key:i.key}}>${r?this.t("mergeWith",{label:r.label}):this.t("merge")}</sw-button>
              <span class="sp"></span><sw-button size="sm" variant="danger" icon="trash" ?disabled=${this.busy} data-remove
                @click=${()=>i.cards?this.blocked={key:i.key,n:i.cards}:this.ask={what:"remove",key:i.key}}>${this.t("remove")}</sw-button></div></div>`:n`<p class="hint">${this.t("pickUnit")}</p>`:n`<p class="hint" data-structure-readonly>${this.canEdit?this.t("planNote"):this.t("readOnly")}</p>`}
      ${f&&L.length?n`<div class="box" data-copy-box><h4>${this.t("copyTitle")}</h4>
        <div class="tags">${L.slice(0,12).map(l=>n`<button type="button" class="pill" aria-pressed=${this.copyTo.has(l.key)?"true":"false"} data-copy-to=${l.level}
          aria-label=${l.name} @click=${()=>{const _=new Set(this.copyTo);_.has(l.key)?_.delete(l.key):_.add(l.key),this.copyTo=_}}>${l.level}</button>`)}
          <sw-button size="sm" icon="copy" ?disabled=${this.busy||!this.copyTo.size} data-copy @click=${()=>void this.previewCopy()}>${this.t("copy")}</sw-button></div></div>`:c}
      <div class="grow"></div>
      <p class="who">${this.t("who")}</p>
    </section>`}shrink(t){const s=t.units[t.units.length-1];s&&(this.unitKey=s.key,this.nameDraft=s.label,this.unitPage=Math.floor((t.units.length-1)/k),this.moveTo="",s.cards?(this.ask=null,this.blocked={key:s.key,n:s.cards}):(this.blocked=null,this.ask={what:"drop",key:s.key}))}askBox(t,s){const e=t.units.find(o=>o.key===s.key);if(!e)return c;const i=t.units.indexOf(e),a=t.units[i+1],r=s.what==="merge"&&a?this.t("mergeAsk",{a:a.label,b:e.label}):this.t("removeAsk",{label:e.label});return n`<div class="box" role="alertdialog" aria-label=${r} data-ask=${s.what}>
      <p class="note">${r}</p>
      <div class="foot"><sw-button size="sm" variant=${s.what==="merge"?"primary":"danger"} ?disabled=${this.busy} data-ask-yes
          @click=${()=>void(s.what==="merge"?this.merge(e.key):this.dropUnit(e.key))}>${s.what==="merge"?this.t("merge"):this.t("remove")}</sw-button>
        <sw-button size="sm" variant="ghost" @click=${()=>this.ask=null}>${this.t("cancel")}</sw-button></div></div>`}render(){if(this.error&&!this.summary)return n`<sw-state-panel state="error" heading=${this.t("loadError")} hint=${this.error} actionLabel=${this.t("retry")} @action=${()=>void this.load()}></sw-state-panel>`;if(!this.summary)return n`<sw-state-panel state="loading"></sw-state-panel>`;if(!this.summary.buildings.length)return n`<sw-state-panel icon="building" state="empty" heading=${this.t("noBuildings")} hint=${this.t("noBuildingsHint")} data-structure-state="no-buildings"></sw-state-panel>`;const t=n`<div class="top"><div class="t"><h2>${this.t("title")}</h2><p class="sub">${this.t("sub")}</p></div>${this.chooser()}
      ${this.view&&(this.view.can_edit||this.view.can_manage)?n`<sw-segmented size="sm" label=${this.t("mode")} data-structure-mode .value=${this.mode}
        .options=${["edit","import"].map(e=>({value:e,label:this.t(`mode.${e}`),attrs:{"data-mode":e}}))}
        @change=${e=>{this.mode=e.detail.value,this.clearPlan(),this.note=""}}></sw-segmented>`:c}</div>`;if(this.error)return n`${t}<sw-state-panel state="error" heading=${this.t("loadError")} hint=${this.error} actionLabel=${this.t("retry")} @action=${()=>void this.load()}></sw-state-panel>`;if(!this.view)return n`${t}<sw-state-panel state="loading"></sw-state-panel>`;if(this.mode==="import"){const e=this.summary.buildings.find(i=>i.id===this.bid);return n`${t}<tenants-import .view=${this.view} building-name=${e?.name??""} kind=${this.kind}
        @imported=${i=>this.show(i.detail.structure)}></tenants-import>`}const s=["wizard","building","floor"].filter(e=>e!=="wizard"||this.canEdit);return n`${t}
      <sw-segmented class="steps" size="sm" block label=${this.t("steps")} data-structure-steps .value=${this.step}
        .options=${s.map(e=>({value:e,label:this.t(`step.${e}`),attrs:{"data-step-key":e}}))}
        @change=${e=>this.step=e.detail.value}></sw-segmented>
      <div class="cols" ?data-ro=${!this.canEdit} data-structure-edit>${this.canEdit?this.wizard():c}${this.buildingPanel()}${this.floorPanel()}</div>`}};p.styles=R`
    :host { display: flex; flex-direction: column; gap: var(--sw-s-2); min-inline-size: 0; min-block-size: 0; }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); }
    .top .t { flex: 1; min-inline-size: 0; }
    h2 { margin: 0; font-size: var(--sw-fs-lg); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .sub { margin: 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .cols { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.25fr) minmax(0, 1fr); gap: var(--sw-gap-lg); align-items: stretch; min-block-size: 0; }
    .panel { display: flex; flex-direction: column; gap: var(--sw-s-2); background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border);
      border-radius: var(--sw-r-lg); padding: var(--sw-s-3); min-inline-size: 0; }
    .panel h3 { display: flex; align-items: baseline; gap: var(--sw-s-2); margin: 0; font-size: var(--sw-fs-md); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .panel h3 small { color: var(--sw-text-2); font-weight: var(--sw-fw-regular); font-size: var(--sw-fs-xs); }
    .panel h3 .sp, .foot .sp { flex: 1; }
    .line { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-ctl-h-md); }
    .line > .k { flex: 1; min-inline-size: 0; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); }
    .line > .k small, .stack > .k small { display: block; font-weight: var(--sw-fw-regular); font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .stack { display: grid; gap: var(--sw-s-1); }
    .stack > .k { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); }
    .num { display: inline-flex; align-items: center; gap: var(--sw-s-1); flex: none; }
    .num b { min-inline-size: var(--sw-s-6); text-align: center; font-size: var(--sw-fs-lg); font-variant-numeric: tabular-nums; color: var(--sw-heading); }
    .grow { flex: 1; }
    .who, .hint { margin: 0; font-size: var(--sw-fs-xs); color: var(--sw-text-2); line-height: var(--sw-lh-tight); }
    .note { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text); }
    .tags { display: flex; flex-wrap: wrap; gap: var(--sw-s-1); }
    .tag { display: inline-flex; align-items: center; min-block-size: var(--sw-s-6); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-pill); background: var(--sw-surface-3);
      color: var(--sw-text-2); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); }
    .tag[data-tone='acc'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); }
    .tag[data-tone='warn'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .tag[data-tone='bad'] { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
    .box { display: grid; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .box.stop { background: var(--sw-danger-soft); }
    .box.stop p { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-danger-text); line-height: var(--sw-lh-tight); }
    .box h4 { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-weight: var(--sw-fw-semibold); }
    .foot { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; }
    .ulist { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-1); }
    .ucell { font: inherit; display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-ctl-h-md); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-md);
      border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); cursor: pointer; min-inline-size: 0; text-align: start; }
    .ucell[aria-current='true'] { border-color: var(--sw-accent); box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-accent-soft); }
    .ucell b { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--sw-heading); }
    .ucell small { color: var(--sw-text-2); font-size: var(--sw-fs-xs); white-space: nowrap; }
    .ucell:focus-visible, .pill:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .pill { font: inherit; display: inline-flex; align-items: center; justify-content: center; min-block-size: var(--sw-ctl-h-sm); min-inline-size: var(--sw-ctl-h-sm);
      padding: 0 var(--sw-s-2); border-radius: var(--sw-r-pill); border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text);
      font-size: var(--sw-fs-sm); cursor: pointer; font-variant-numeric: tabular-nums; }
    .pill[aria-pressed='true'] { background: var(--sw-accent); border-color: transparent; color: var(--sw-text-inverse); }
    .pill[disabled] { opacity: var(--sw-disabled-opacity, 0.4); cursor: default; }
    input.in { font: inherit; min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-md); border: thin solid var(--sw-border-strong);
      background: var(--sw-surface); color: var(--sw-text); min-inline-size: 0; inline-size: 100%; box-sizing: border-box; }
    .row2 { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-2); align-items: end; }
    .pager { display: flex; align-items: center; justify-content: space-between; font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .cols[data-ro] { grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); }
    .steps { display: none; }
    @media (max-width: 63.9375em) {
      .steps { display: block; }
      .cols { grid-template-columns: minmax(0, 1fr); }
      .cols > [data-step]:not([data-on]) { display: none; }
      /* TENANTS-PAY-BY-SIZE-2730: with the area row the phone's unit card still does not scroll - the name's hint stays the field's
         title there (the input's tooltip and description) instead of a line of its own */
      .name-field::part(hint) { display: none; }
    }
    @media (pointer: coarse) { .pill, .ucell { min-block-size: var(--sw-touch); } }
  `;u([$({attribute:!1})],p.prototype,"route",2);u([h()],p.prototype,"summary",2);u([h()],p.prototype,"bid",2);u([h()],p.prototype,"view",2);u([h()],p.prototype,"mode",2);u([h()],p.prototype,"step",2);u([h()],p.prototype,"floorKey",2);u([h()],p.prototype,"unitKey",2);u([h()],p.prototype,"unitPage",2);u([h()],p.prototype,"error",2);u([h()],p.prototype,"note",2);u([h()],p.prototype,"busy",2);u([h()],p.prototype,"form",2);u([h()],p.prototype,"plan",2);u([h()],p.prototype,"planOf",2);u([h()],p.prototype,"copyTo",2);u([h()],p.prototype,"ask",2);u([h()],p.prototype,"blocked",2);u([h()],p.prototype,"moveTo",2);u([h()],p.prototype,"nameDraft",2);u([h()],p.prototype,"areaDraft",2);u([h()],p.prototype,"floorDraft",2);p=u([B("tenants-structure")],p);export{p as TenantsStructure};
