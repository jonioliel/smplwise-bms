import{a as yt,b9 as wt,ba as kt,n as $t,aj as J,e0 as xt,c as St,A as E,b as h,lV as Mt,E as Et,o as y}from"./index-quW4A4Qy.js";import{D as I,f as Nt,r as G,U as N,p as g,W as L,X as ut,T as Tt,g as At,S as Ot,Y as P,i as Y,e as dt,d as Ct,Z as k,_ as X,l as Dt,$ as zt,a0 as Rt}from"./schedules-CmfGEBSX.js";import{i as Z,s as qt}from"./schedule-unknown-C-GChmLp.js";import{t as r}from"./automation-BIn_W73R.js";const b=1440;function A(t,e){const n=Math.max(1,e);return Math.min(b,Math.max(0,Math.round(t/n)*n))}function Ee(t,e){return e<=0?0:Math.min(b,Math.max(0,t/e*b))}function Ne(t){return Math.min(b,Math.max(0,t))/b*100}function Te(t){const e=Math.min(b,Math.max(0,Math.round(t)));return`${String(Math.floor(e/60)).padStart(2,"0")}:${String(e%60).padStart(2,"0")}`}function U(t){return t>=b?"00:00:00":L(t)}function O(t,e){return Nt(t,e)}function S(t,e){return t.map(n=>O(n,e))}function ft(t,e){const n=S(t,e);return t.map((i,s)=>s).sort((i,s)=>(n[i]?.start??1e6)-(n[s]?.start??1e6)||i-s)}function D(t,e,n=-1){const i=ft(t,e);return{slots:i.map(s=>t[s]),index:n<0?-1:i.indexOf(n)}}function It(t,e){return(e??Tt)[t]}function x(t,e,n,i=!1,s=!1){const a=g(t);if(a&&a.kind==="sun"){let o=Math.round(e)-It(a.event,n);return o<0&&!i&&(o=0),ut({kind:"sun",event:a.event,offset_min:o})}return s?U(e):L(Math.min(1439,Math.max(0,Math.round(e))))}function tt(t){const e=g(t);return!!e&&e.kind==="sun"}function Pt(t,e,n=-1){let i=0,s=b;for(let a=0;a<t.length;a++){const o=t[a];if(!(!o||a===n)){if(e>=o.start&&e<o.end)return null;o.end<=e&&(i=Math.max(i,o.end)),o.start>e&&(s=Math.min(s,o.start))}}return{start:i,end:s}}function B(t,e=1){const n=t.filter(a=>!!a).sort((a,o)=>a.start-o.start),i=[];let s=0;for(const a of n)a.start-s>=e&&i.push({start:s,end:a.start}),s=Math.max(s,a.end);return b-s>=e&&i.push({start:s,end:b}),i}const Ft=(t,e,n=!0)=>({start:L(t),stop:n?U(e):null,actions:[]});function Lt(t,e,n,i,s=a=>a){const a=Qt(S(t,i.sun),e,n,i.step);if(!a)return null;const o=s(Ft(a.start,a.end)),l=D([...t,o],i.sun,t.length);return{slots:l.slots,index:l.index}}function Ae(t,e,n=480,i=s=>s){const s=S(t,e.sun),a=B(s,e.step);if(a.length){const u=a.find(p=>p.end>n)??a[0],d=A(Math.max(u.start,Math.min(n,u.end-e.step)),e.step),f=Math.min(Math.max(d,u.start),u.end-e.step),m=Math.min(u.end,f+60);return Lt(t,f,m,e,i)}let o=-1,l=0;if(s.forEach((u,d)=>{u&&u.end-u.start>l&&(l=u.end-u.start,o=d)}),o<0||l<e.step*2)return null;const c=s[o];return Ut(t,o,A((c.start+c.end)/2,e.step),e,i)}function Ut(t,e,n,i,s=a=>a){const a=t[e],o=a?O(a,i.sun):null;if(!a||!o||!a.stop)return null;const l=A(n,i.step);if(l<=o.start||l>=o.end)return null;const c={...a,stop:x(a.start,l,i.sun,i.allowNegativeSun,!0)},u=s({start:x(a.start,l,i.sun,i.allowNegativeSun),stop:a.stop,actions:a.actions.map(m=>({...m,data:{...m.data}}))}),d=t.slice();d.splice(e,1,c,u);const f=D(d,i.sun,e+1);return{slots:f.slots,index:f.index}}function Oe(t,e){return t.filter((n,i)=>i!==e)}function Ce(t,e,n,i=s=>s){const s=t[e],a=s?O(s,n.sun):null;if(!s||!a)return null;const o=Math.max(n.step,a.end-a.start),l=B(S(t,n.sun),n.step).find(d=>d.end-d.start>=o&&d.start>=a.end)??B(S(t,n.sun),n.step).find(d=>d.end-d.start>=o);if(!l)return null;const c=i({start:L(l.start),stop:s.stop?U(l.start+o):null,actions:s.actions.map(d=>({...d,data:{...d.data}}))}),u=D([...t,c],n.sun,t.length);return{slots:u.slots,index:u.index}}function mt(t,e,n,i){const s=t[n];if(!s||e[n])return-1;for(let a=0;a<t.length;a++){const o=t[a];if(!(a===n||!o)&&(i==="end"&&o.start===s.end||i==="start"&&!e[a]&&o.end===s.start))return a}return-1}function jt(t,e,n,i,s,a,o=!1){const l=t[n];if(!l)return s;const c=A(s,a),u=o?-1:mt(t,e,n,i);if(i==="end"){let p=b;for(let z=0;z<t.length;z++){const j=t[z];z===n||!j||z===u||j.start>=l.end&&(p=Math.min(p,j.start))}u>=0&&(p=Math.min(p,t[u].end-a));const M=Math.min(Math.max(c,l.start+a),p);return M<=l.start?Math.min(l.start+a,b):M}let d=0;for(let p=0;p<t.length;p++){const M=t[p];p===n||!M||p===u||M.end<=l.start&&(d=Math.max(d,M.end))}u>=0&&(d=Math.max(d,t[u].start+a));const f=l.end-(e[n]?0:a),m=Math.max(Math.min(c,f),d);return m>=b?b-a:m}function Wt(t,e,n,i){const s=t[e];if(!s)return 0;let a=0,o=b;t.forEach((c,u)=>{u===e||!c||(c.end<=s.start&&(a=Math.max(a,c.end)),c.start>=s.end&&(o=Math.min(o,c.start)))});const l=s.end-s.start;return Math.min(Math.max(A(s.start+n,i),a),Math.max(a,o-l))}function Qt(t,e,n,i){const s=Math.min(e,n),a=Math.max(e,n),o=Pt(t,Math.min(Math.floor(s),b-1));if(!o)return null;let l=Math.min(Math.max(A(s,i),o.start),o.end-1),c=Math.min(A(a,i),o.end);return c-l<i&&(c=Math.min(o.end,l+i),c-l<i&&(l=Math.max(o.start,c-i))),c>l?{start:l,end:c}:null}function De(t,e,n,i,s){const a=t[e],o=a?O(a,s.sun):null;if(!a||!o)return{slots:t,index:e};const l=S(t,s.sun),c=t.map(p=>p.stop==null),u=jt(l,c,e,n,i,s.step,s.detach),d=s.detach?-1:mt(l,c,e,n),f=t.slice();n==="end"?(f[e]={...a,stop:a.stop==null?U(u):x(a.stop,u,s.sun,s.allowNegativeSun,!0)},d>=0&&(f[d]={...t[d],start:x(t[d].start,u,s.sun,s.allowNegativeSun)})):(f[e]={...a,start:x(a.start,u,s.sun,s.allowNegativeSun)},d>=0&&(f[d]={...t[d],stop:x(t[d].stop??t[d].start,u,s.sun,s.allowNegativeSun,!0)}));const m=D(f,s.sun,e);return{slots:m.slots,index:m.index}}function ze(t,e,n,i){const s=t[e],a=s?O(s,i.sun):null;if(!s||!a)return{slots:t,index:e};const o=Wt(S(t,i.sun),e,n,i.step);if(o===a.start)return{slots:t,index:e};const l=o-a.start,c=a.end-a.start,u=t.slice();u[e]={...s,start:x(s.start,N(g(s.start),i.sun)+l,i.sun,i.allowNegativeSun),stop:s.stop?x(s.stop,o+c,i.sun,i.allowNegativeSun,!0):null};const d=D(u,i.sun,e);return{slots:d.slots,index:d.index}}function Yt(t,e){return t.start<e.end&&e.start<t.end}function Bt(t,e={}){const n=t.trim().replace(/−|–|־/g,"-").replace(/\s+/g," ");if(!n)return{error:"empty"};const i=/^(שקיעה|זריחה|sunset|sunrise)\s*(?:([+-])\s*(\d{1,2})(?::?(\d{2}))?)?$/i.exec(n);if(i){const l=/שקיעה|sunset/i.test(i[1])?"sunset":"sunrise";let c=0;return i[3]!==void 0&&(c=i[4]!==void 0?Number(i[3])*60+Number(i[4]):Number(i[3])),c>720?{error:"range"}:i[2]==="-"&&c>0&&!e.allowNegative?{error:"negative_sun"}:{raw:ut({kind:"sun",event:l,offset_min:i[2]==="-"?-c:c})}}let s=/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(n),a,o;if(s)a=Number(s[1]),o=Number(s[2]);else if(s=/^(\d{2})(\d{2})$/.exec(n))a=Number(s[1]),o=Number(s[2]);else if(s=/^(\d{1,2})$/.exec(n))a=Number(s[1]),o=0;else return{error:"format"};return a===24&&o===0&&e.end?{raw:"00:00:00"}:a>23||o>59?{error:"range"}:{raw:`${String(a).padStart(2,"0")}:${String(o).padStart(2,"0")}:00`}}const et={empty:r("נא למלא שעה."),format:r('שעה כמו 07:30, או "שקיעה+30".'),range:r("שעה מחוץ לטווח."),negative_sun:r("הקדמה לפני זריחה או שקיעה עדיין אינה נתמכת.")};function nt(t,e=!1){if(t==null)return"";const n=g(t);if(!n)return t;if(n.kind==="fixed")return e&&n.time==="00:00"?"24:00":n.time;const i=n.event==="sunrise"?r("זריחה"):r("שקיעה");if(!n.offset_min)return i;const s=Math.abs(n.offset_min);return`${i}${n.offset_min<0?"-":"+"}${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`}function Re(t,e,n=()=>null){return ft(t,e).map(i=>{const s=t[i],a=O(s,e);return{index:i,from:nt(s.start),to:s.stop==null?"":nt(s.stop,!0),start:a?.start??null,end:a&&s.stop?a.end:null,fromSun:tt(s.start),toSun:tt(s.stop),point:s.stop==null,pairedWith:n(i)}})}function qe(t,e,n,i,s){const a=t[e];if(!a)return{error:r("המשבצת לא נמצאה.")};let o;if(n==="to"&&!i.trim())o={...a,stop:null};else{const f=Bt(i,{end:n==="to",allowNegative:s.allowNegativeSun});if("error"in f)return{error:et[f.error]};o=n==="from"?{...a,start:f.raw}:{...a,stop:f.raw}}const l=O(o,s.sun);if(!l)return{error:et.format};if(o.stop&&n==="to"){const f=N(g(o.start),s.sun),m=g(o.stop),p=N(m,s.sun);if(!(o.stop==="00:00:00")&&p<=f)return{error:r("שעת הסיום חייבת להיות אחרי שעת ההתחלה.")}}if(o.stop&&n==="from"){const f=N(g(o.start),s.sun),m=N(g(o.stop),s.sun);if(o.stop!=="00:00:00"&&m<=f)return{error:r("שעת ההתחלה חייבת להיות לפני שעת הסיום.")}}const c=S(t,s.sun);for(let f=0;f<c.length;f++){const m=c[f];if(f!==e&&m&&Yt(l,m))return{error:r("המשבצת חופפת למשבצת אחרת.")}}const u=t.slice();u[e]=o;const d=D(u,s.sun,e);return{slots:d.slots,index:d.index}}function Ie(t){const e=G(t);return e?I.map(n=>({day:n,active:e.includes(n),linked:e.length})):null}function Pe(t,e){const n=G(t);if(!n)return[e];const s=n.includes(e)?n.filter(a=>a!==e):I.filter(a=>a===e||n.includes(a));return s.length?s.length===7?["daily"]:s:t}function W(t){const e=I.filter(n=>t.includes(n));return e.length===7?["daily"]:e}function Fe(t,e){const n=t.actions[0];if(!n)return"empty";for(const s of t.actions){const a=e(s.entity_id);if(a==="alarm"||a==="lock"||a==="door"||s.service.startsWith("alarm_control_panel.")||s.service.startsWith("lock."))return"secure"}const i=n.service.split(".")[0];return i==="climate"?n.service==="climate.turn_off"?"off":"climate":i==="cover"?"cover":n.service.endsWith(".turn_off")?"off":i==="light"&&(typeof n.data.brightness=="number"||typeof n.data.brightness_pct=="number")||i==="fan"&&(typeof n.data.percentage=="number"||n.service==="fan.set_percentage")?"level":n.service.endsWith(".turn_on")?"on":"custom"}const Le={on:r("הדלקה"),off:r("כיבוי"),level:r("עוצמה"),climate:r("מזגן"),cover:r("תריס"),secure:r("אבטחה"),custom:r("אחר"),empty:r("ללא פעולה")};function Ue(t,e=new Map){for(const n of t?.entities??[])e.has(n.entity_id)||e.set(n.entity_id,{entity_id:n.entity_id,name:n.name,domain:n.domain,class:n.class,sensitive:n.sensitive,area_name:n.area_name,floor_name:n.floor_name,attributes:{},actions:[],selectable:!0,reason:null});return e}function Kt(t,e=new Map){for(const n of t)e.set(n.entity_id,{entity_id:n.entity_id,name:n.name,domain:n.domain,class:n.class,sensitive:n.sensitive,area_name:n.area_name,floor_name:n.floor_name,attributes:n.attributes??{},actions:n.actions,selectable:n.selectable,reason:n.reason});return e}function je(t,e){return e?t.get(e)?.class??null:null}function pt(t){const e=[];for(const n of t)for(const i of n.actions)i.entity_id&&!e.includes(i.entity_id)&&e.push(i.entity_id);return e}function $(t){if(Array.isArray(t))return`[${t.map($).join(",")}]`;if(t&&typeof t=="object"){const e=t;return`{${Object.keys(e).sort().map(n=>`${JSON.stringify(n)}:${$(e[n])}`).join(",")}}`}return JSON.stringify(t)}function Vt(t){const e=[];for(const n of t){const i=`${n.service}|${$(n.data)}`,s=n.entity_id?e.find(a=>a.key===i&&a.entities[0]!==null):void 0;s?s.entities.push(n.entity_id):e.push({key:i,service:n.service,data:{...n.data},entities:[n.entity_id]})}return e}function We(t,e,n,i){return t.map(s=>s.service===e.service&&$(s.data)===$(e.data)&&e.entities.includes(s.entity_id)?{...s,service:n,data:{...i}}:s)}function Gt(t,e){return t.filter(n=>n.entity_id!==e)}const ht=(t,e)=>!t.actions.length||t.actions.some(n=>n.service===e);function st(t,e){const n=e.attributes.hvac_modes;return!Array.isArray(n)||!n.length?t:(t==="cool"?["cool","heat_cool","auto"]:["heat","heat_cool","auto"]).find(i=>n.includes(i))}const it=(t,e,n)=>{const i=Number(n.attributes.min_temp??NaN),s=Number(n.attributes.max_temp??NaN),a=Math.min(Number.isFinite(s)?s:1/0,Math.max(Number.isFinite(i)?i:-1/0,e));return t?{hvac_mode:t,temperature:a}:{temperature:a}};function Ht(t){const e=t.actions[0];return e?{service:e.service,entity_id:t.entity_id,data:he(e.args,t)}:null}function T(t,e){const n=e.domain,i=(s,a={})=>ht(e,s)?{service:s,entity_id:e.entity_id,data:a}:null;switch(t.kind){case"on":return n==="light"||n==="switch"||n==="fan"?i(`${n}.turn_on`):n==="climate"?i("climate.set_temperature",it(st("cool",e),23,e)):n==="cover"?i("cover.open_cover"):n==="script"||n==="scene"||n==="input_boolean"?i(`${n}.turn_on`):n==="vacuum"?i("vacuum.start"):n==="humidifier"||n==="input_number"||n==="input_select"?Ht(e):null;case"off":return n==="light"||n==="switch"||n==="fan"?i(`${n}.turn_off`):n==="climate"?i("climate.turn_off"):n==="cover"?i("cover.close_cover"):n==="input_boolean"?i("input_boolean.turn_off"):n==="vacuum"?i("vacuum.return_to_base"):null;case"open":return n==="cover"?i("cover.open_cover"):n==="light"||n==="switch"||n==="fan"?i(`${n}.turn_on`):null;case"close":return n==="cover"?i("cover.close_cover"):n==="light"||n==="switch"||n==="fan"?i(`${n}.turn_off`):null;case"level":return n==="light"?i("light.turn_on",{brightness:Math.round(t.pct/100*255)}):n==="fan"?i("fan.turn_on",{percentage:t.pct}):n==="cover"?i("cover.set_cover_position",{position:t.pct}):T({kind:"on"},e);case"cover_pos":return n==="cover"?i("cover.set_cover_position",{position:t.pos}):T({kind:"on"},e);case"climate":return n==="climate"?i("climate.set_temperature",it(st(t.mode,e),t.temp,e)):T({kind:"on"},e)}}function H(t){const e=t.data;switch(t.service){case"light.turn_on":return typeof e.brightness=="number"?{kind:"level",pct:Math.round(e.brightness/255*100)}:typeof e.brightness_pct=="number"?{kind:"level",pct:e.brightness_pct}:{kind:"on"};case"switch.turn_on":return{kind:"on"};case"fan.turn_on":return typeof e.percentage=="number"?{kind:"level",pct:e.percentage}:{kind:"on"};case"light.turn_off":case"switch.turn_off":case"fan.turn_off":case"climate.turn_off":case"media_player.turn_off":case"input_boolean.turn_off":case"humidifier.turn_off":case"vacuum.return_to_base":return{kind:"off"};case"cover.open_cover":return{kind:"open"};case"cover.close_cover":return{kind:"close"};case"cover.set_cover_position":return typeof e.position=="number"?{kind:"cover_pos",pos:e.position}:null;case"climate.set_temperature":return typeof e.temperature=="number"?{kind:"climate",mode:e.hvac_mode==="heat"?"heat":"cool",temp:e.temperature}:null;default:return null}}function Jt(t,e){if(t.service.split(".")[0]===e.domain&&ht(e,t.service))return{service:t.service,entity_id:e.entity_id,data:{...t.data}};const n=H(t);return n?T(n,e):null}function Xt(t,e){return t.map(n=>{const i=new Set(n.actions.map(a=>a.entity_id)),s=[];for(const a of e){if(i.has(a.entity_id))continue;let o=null;if((n.intent||!n.actions.length)&&(o=T(n.intent??{kind:"on"},a)),!o){const l=n.actions.find(c=>c.entity_id&&c.service.split(".")[0]===a.domain);o=l?{service:l.service,entity_id:a.entity_id,data:{...l.data}}:null}for(const l of o?[]:n.actions)if(o=Jt(l,a))break;o&&s.push(o)}return s.length?{...n,actions:[...n.actions,...s]}:n})}function Zt(t,e){const n=t.length?[...t]:[{start:"",stop:null,actions:[]}];return Xt(n,[e]).some((i,s)=>i!==n[s]||i.actions.some(a=>a.entity_id===e.entity_id))}function te(t){const e=t.actions.length?t.actions.map(n=>H(n)?.kind):[t.intent?.kind];return e.every(n=>n==="off"||n==="close")&&e.includes("off")}function Qe(t,e){return(t.length?t:[{start:"",stop:null,actions:[]}]).every(i=>{if(!Zt([i],e))return!1;const s=i.actions.filter(l=>l.service.split(".")[0]===e.domain);if(te(i))return e.domain!=="cover"||s.length>0;const a=e.attributes.hvac_modes,o=l=>l===void 0||!Array.isArray(a)||a.includes(l);return i.actions.length?s.length>0&&s.every(l=>o(l.data.hvac_mode)):i.intent?.kind==="climate"?e.domain==="climate"&&o(i.intent.mode):i.intent?.kind==="open"||i.intent?.kind==="close"||i.intent?.kind==="cover_pos"?e.domain==="cover":e.domain==="light"||e.domain==="switch"})}function Ye(t){const e=t.length;return e?t.every(n=>n.class==="media")?e===1?r("טלוויזיה או נגן אחד לא נכלל בתזמון."):r("{n} טלוויזיות ונגנים לא נכללים בתזמון.",{n:e}):e===1?r("התקן אחד לא נכלל בתזמון."):r("{n} התקנים לא נכללים בתזמון.",{n:e}):""}function Be(t,e){return t.map(n=>n.actions.some(i=>i.entity_id===e)?{...n,actions:Gt(n.actions,e)}:n)}function Ke(t,e,n,i=[]){const s=[...new Set([...pt(t),...i])];if(!s.length)return[];const a=t.filter(d=>d.actions.length).sort((d,f)=>n(d)-n(f)),o=a[a.length-1],l=o?H(o.actions[0]):null,c=l&&l.kind!=="off"&&l.kind!=="close"?{kind:"off"}:{kind:"on"},u=[];for(const d of s){const f=e.get(d);if(!f)continue;const m=T(c,f);m&&u.push(m)}return u}const ee=["alarm_control_panel.alarm_arm_home","alarm_control_panel.alarm_arm_away","alarm_control_panel.alarm_arm_night","alarm_control_panel.alarm_arm_vacation","alarm_control_panel.alarm_arm_custom_bypass"];function ne(t,e,n){const i=n?.find(s=>s.service===t.service);return i&&n&&n.length&&t.service!=="cover.set_cover_position"?i.lowering:t.service==="alarm_control_panel.alarm_disarm"||t.service==="lock.unlock"?!0:e!=="door"?!1:t.service==="cover.set_cover_position"?Number(t.data.position??0)>0:["cover.open_cover","switch.turn_on","switch.turn_off","button.press"].includes(t.service)}function se(t,e,n){return(e==="script"||e==="scene")&&n?n.sensitive:!!e&&Ot.includes(e)||t.service.startsWith("alarm_control_panel.")||t.service.startsWith("lock.")}function ie(t){return Y(g(t.start))}function Ve(t,e){const n=[],i=[],s=[];let a=!1;for(const o of t.slots){let l=!1;for(const c of o.actions){const u=c.entity_id?e.get(c.entity_id):void 0,d=u?.class??null;if(se(c,d,u)&&(a=!0),ne(c,d,u?.actions)){l=!0;const f=u?.name??c.entity_id??"";f&&!n.includes(f)&&n.push(f);const m=c.service==="alarm_control_panel.alarm_disarm"?r("מנטרל"):c.service==="lock.unlock"?r("פותח נעילה"):r("פותח");i.includes(m)||i.push(m)}}l&&s.push(ie(o))}return{entities:n,kinds:i,times:s.join(", "),sensitive:a,lowering:n.length>0}}function ae(t){return{brightness:r("בהירות"),brightness_pct:r("בהירות"),position:r("מיקום"),tilt_position:r("הטיה"),temperature:r("טמפרטורה"),hvac_mode:r("מצב פעולה"),percentage:r("עוצמה"),fan_mode:r("מצב מאוורר"),preset_mode:r("מצב מוגדר"),swing_mode:r("מצב נדנוד"),humidity:r("לחות"),mode:r("מצב"),value:r("ערך"),option:r("אפשרות"),variables:r("משתני הסקריפט")}[t]??t}function vt(t,e){return t.service===e.service&&t.entity_id===e.entity_id&&$(t.data)===$(e.data)}function re(t,e,n,i){const s=e.data.variables??{};for(const a of t.fields??[])a.required&&(s[a.name]===void 0||s[a.name]==="")&&i(`${n}.data.variables`,"required",r("חסר משתנה חובה של הסקריפט: {name}",{name:a.label??a.name}));for(const a of Object.keys(s))(t.fields??[]).some(o=>o.name===a)||i(`${n}.data.variables`,"argument_not_allowed",r("לסקריפט אין משתנה בשם {name}.",{name:a}))}function oe(t,e,n,i){if(t.type==="vars"){re(t,e,n,i);return}const s=e.data[t.name],a=t.label??ae(t.name);if(s==null||s===""){t.required&&i(`${n}.data.${t.name}`,"required",r("נדרש ערך: {label}.",{label:a}));return}(t.type==="int"||t.type==="float")&&(typeof s!="number"||Number.isNaN(s))?i(`${n}.data.${t.name}`,"type",r("{label}: נדרש מספר.",{label:a})):typeof s=="number"&&(t.min!==void 0&&s<t.min||t.max!==void 0&&s>t.max)?i(`${n}.data.${t.name}`,"out_of_range",r("{label} מחוץ לטווח {min}–{max}.",{label:a,min:t.min??"",max:t.max??""})):t.choices&&t.choices.length&&typeof s=="string"&&!t.choices.includes(s)&&!(t.name==="hvac_mode"&&s==="off")&&i(`${n}.data.${t.name}`,"choice",r("{label}: ערך לא זמין להתקן.",{label:a}))}function ce(t,e,n,i,s,a){const o=t.data.temperature,l=Number(e.attributes.min_temp??NaN),c=Number(e.attributes.max_temp??NaN);typeof o=="number"&&Number.isFinite(l)&&o<l&&s(`${n}.data.temperature`,"out_of_range",r("טמפרטורה מחוץ לטווח {min}–{max}.",{min:l,max:Number.isFinite(c)?c:""}));const u=i.original?.slots.some(m=>m.actions.some(p=>vt(p,t))),d=ee.includes(t.service)&&e.attributes.code_arm_required===!0,f=t.service==="alarm_control_panel.alarm_disarm"&&!!e.attributes.code_format;(d||f)&&(u?a(n,"alarm_may_need_code",r("לוח האזעקה עשוי לדרוש קוד, ותזמון אינו שומר קודים.")):s(n,"alarm_code_needed",r("לוח האזעקה דורש קוד לפעולה זו. תזמון אינו שומר קודים, ולכן אי אפשר לתזמן אותה."))),(t.service==="lock.lock"||t.service==="lock.unlock")&&e.attributes.code_format&&(u||s(n,"lock_code_needed",r("המנעול דורש קוד. תזמון אינו שומר קודים, ולכן אי אפשר לתזמן אותו.")))}function le(t,e,n,i,s){if(!t.entity_id){i(e,"action_without_entity",r("הפעולה אינה מותרת בתזמון."));return}const a=n.meta.get(t.entity_id);if(!a)return;!a.selectable&&a.reason&&(n.original?.slots.some(c=>c.actions.some(u=>vt(u,t)))||i(`${e}.entity_id`,a.reason.code,a.reason.message));const o=a.actions.find(l=>l.service===t.service);a.actions.length&&!o&&i(`${e}.service`,"action_not_allowed",r("הפעולה אינה מותרת בתזמון.")),"code"in t.data&&i(`${e}.data.code`,"code_not_allowed",r("אסור לשמור קוד בתוך תזמון."));for(const l of o?.args??[])oe(l,t,e,i);ce(t,a,e,n,i,s)}const K=20,at=50;function Ge(t,e){const n=t.length?Math.max(...t.map(s=>s.actions.length)):e.length;if(n>K)return r("עד {max} פעולות במשבצת אחת, ועם הבחירה הזו יהיו {n}. אפשר לחלק את ההתקנים לכמה תזמונים.",{max:K,n});const i=new Set([...pt([...t]),...e]).size;return i>at?r("עד {max} התקנים בתזמון אחד, ונבחרו {n}. אפשר לחלק את ההתקנים לכמה תזמונים.",{max:at,n:i}):""}function He(t,e){const n=[],i=[],s=(c,u,d)=>n.push({path:c,code:u,message:d}),a=(c,u,d)=>i.push({path:c,code:u,message:d}),o=(t.name??"").trim();e.creating&&!o&&s("name","required",r("נדרש שם לתזמון.")),o.length>80&&s("name","too_long",r("השם ארוך מדי (עד 80 תווים).")),t.weekdays.length||s("weekdays","required",r("נדרש יום אחד לפחות.")),t.start_date&&t.end_date&&t.start_date>t.end_date&&s("end_date","order",r("תאריך הסיום לפני תאריך ההתחלה.")),t.slots.length||s("slots","required",r("נדרשת לפחות משבצת אחת.")),t.slots.length>(e.maxSlots??48)&&s("slots","too_many",r("יותר מדי משבצות בתזמון אחד.")),t.repeat==="single"&&a("repeat","single_deletes",r("התזמון יימחק אחרי ההרצה האחרונה.")),t.slots.forEach((c,u)=>{const d=g(c.start),f=c.stop?g(c.stop):null;d||s(`slots[${u}].start`,"time",r("שעת התחלה לא תקינה.")),c.stop&&!f&&s(`slots[${u}].stop`,"time",r("שעת סיום לא תקינה.")),d&&f&&c.stop!=="00:00:00"&&N(f,e.sun)<=N(d,e.sun)&&s(`slots[${u}].stop`,"order",r("שעת הסיום לפני שעת ההתחלה.")),c.actions.length||s(`slots[${u}].actions`,"required",r("לכל משבצת נדרשת פעולה.")),c.actions.length>K&&s(`slots[${u}].actions`,"too_many",r("יותר מדי פעולות במשבצת אחת.")),c.actions.forEach((m,p)=>le(m,`slots[${u}].actions[${p}]`,e,s,a))});for(const[c,u]of At(t.slots,e.sun))s(`slots[${u}]`,"slots_overlap",r("משבצת {n} חופפת למשבצת {other}.",{n:u+1,other:c+1}));const l=t.conditions;l.items.length>10&&s("conditions.items","too_many",r("יותר מדי תנאים.")),l.items.forEach((c,u)=>{c.entity_id||s(`conditions.items[${u}]`,"required",r("נדרש חיישן לתנאי.")),(c.match_type==="above"||c.match_type==="below")&&(typeof c.value!="number"||Number.isNaN(c.value))&&s(`conditions.items[${u}].value`,"type",r("בהשוואה מספרית נדרש מספר.")),(c.match_type==="is"||c.match_type==="not")&&(String(c.value).length<1||String(c.value).length>100)&&s(`conditions.items[${u}].value`,"required",r("נדרש ערך לתנאי."))});for(const c of e.lockedConditions.filter(u=>u.locked))l.items.some(d=>d.entity_id===c.entity_id&&d.attribute===c.attribute&&d.match_type===c.match_type&&d.value===c.value)||s("conditions.items","condition_locked",r('התנאי "{name}" מחוץ להרשאתך ואי אפשר לשנות או להסיר אותו.',{name:c.name}));return l.track&&t.slots.some(c=>!c.stop)&&a("conditions.track","track_needs_window",r("בדיקה מתמשכת דורשת משבצת עם שעת סיום.")),{errors:n,warnings:i}}function Je(t){const e=/^slots\[(\d+)\]/.exec(t??"");return e?Number(e[1]):-1}function ue(t,e){return $(rt(t))===$(rt(e))}function rt(t){return{...t,name:(t.name??"").trim(),tags:[...t.tags],slots:t.slots.map(e=>({start:e.start,stop:e.stop,actions:e.actions}))}}function Xe(t,e,n){const i=G(e.weekdays);if(!i)return{ok:!1,error:r("לא ניתן לפצל תזמון לפי ימי עבודה או סוף שבוע; בחרו ימים מפורשים תחילה.")};const s=i.filter(u=>n.days.includes(u)),a=i.filter(u=>!s.includes(u));if(!s.length||!a.length)return{ok:!1,error:r("בחרו חלק מהימים בלבד (לא את כולם ולא אף יום).")};const o={...e,weekdays:W(a)},l={...t,weekdays:W(a)},c={...t,weekdays:W(s),slots:n.slots};return{ok:!0,days:s,remaining:a,afterSplit:o,originalUpdate:ue(l,o)?null:l,created:c}}function F(t){return t.items.length?{items:t.items.map(e=>({...e})),type:t.items.length===1?"or":t.type??"and",track:t.track}:{items:[],type:null,track:!1}}function Ze(t){return t.numeric?{entity_id:t.entity_id,attribute:"state",match_type:"above",value:Number.isFinite(Number(t.state))?Math.round(Number(t.state)):0}:t.domain==="sun"?{entity_id:t.entity_id,attribute:"state",match_type:"is",value:"above_horizon"}:{entity_id:t.entity_id,attribute:"state",match_type:"is",value:"on"}}function tn(t,e){const n=t.items.length>=2?t.type??"and":t.items.length===1?"and":"or";return F({...t,items:[...t.items,e],type:n})}function en(t,e){return F({...t,items:t.items.filter((n,i)=>i!==e)})}function nn(t,e,n){return F({...t,items:t.items.map((i,s)=>s===e?{...i,...n}:i)})}function sn(t,e,n,i=[]){const s=P(e,n),a=t.items.filter(o=>i.includes(o.entity_id));return a.length?F({items:[...a,...s.items],type:t.type??"and",track:t.track}):s}function an(t,e=[]){return F({...t,items:t.items.filter(n=>e.includes(n.entity_id))})}function rn(t,e){return Ct(t,e)}function de(t,e=40){const n=String(Math.floor(e/60)).padStart(2,"0"),i=String(e%60).padStart(2,"0");return{weekdays:["sat"],conditions:P("not_holy_days",t),start:`sunset+${n}:${i}:00`}}const q={on:r("פעיל"),off:r("כבוי"),above_horizon:r("מעל האופק"),below_horizon:r("מתחת לאופק"),home:r("בבית"),not_home:r("לא בבית"),open:r("פתוח"),closed:r("סגור")};function fe(t,e){if(t.attribute==="state"&&typeof t.value=="string"&&t.value in q){const i=t.match_type==="is";return t.value==="on"||t.value==="off"?i===(t.value==="on")?r("{name} פעיל",{name:e}):r("{name} כבוי",{name:e}):i?r("{name} הוא {state}",{name:e,state:q[t.value]}):r("{name} אינו {state}",{name:e,state:q[t.value]})}const n={name:e,value:t.value};return t.match_type==="is"?r("{name} שווה ל {value}",n):t.match_type==="not"?r("{name} שונה מ {value}",n):t.match_type==="above"?r("{name} מעל {value}",n):r("{name} מתחת ל {value}",n)}function on(t){return!t||t.numeric?[]:t.domain==="sun"?[{value:"above_horizon",label:q.above_horizon},{value:"below_horizon",label:q.below_horizon}]:[{value:"on",label:r("פעיל")},{value:"off",label:r("כבוי")}]}function cn(t,e,n){const i={...n},s={};for(const a of e){const o=t.slots[a.slot_index],l=o?g(o.start):null;if(!l||l.kind!=="sun"||s[l.event])continue;const c=new Date(a.at);if(Number.isNaN(c.getTime()))continue;const d=c.getHours()*60+c.getMinutes()-l.offset_min;d>0&&d<1440&&(i[l.event]=d,s[l.event]=!0)}return i}function ln(t,e){const n=Vt(t.actions);if(!n.length)return r("בחרו פעולה");const i=n[0],s=i.entities.map(o=>o?e.get(o)?.name??o:r("ללא התקן")),a=s.length>1?r("{n} התקנים",{n:s.length}):s[0]??"";return`${dt({service:i.service,data:i.data})}${a?` · ${a}`:""}${n.length>1?` (+${n.length-1})`:""}`}const me={"light.turn_on":r("הדלקה"),"light.turn_off":r("כיבוי"),"switch.turn_on":r("הדלקה"),"switch.turn_off":r("כיבוי"),"fan.turn_on":r("הפעלה"),"fan.turn_off":r("כיבוי"),"fan.set_percentage":r("עוצמת מאוורר"),"cover.open_cover":r("פתיחה"),"cover.close_cover":r("סגירה"),"cover.stop_cover":r("עצירה"),"cover.set_cover_position":r("מיקום"),"cover.set_cover_tilt_position":r("הטיה"),"climate.set_temperature":r("טמפרטורת יעד"),"climate.set_hvac_mode":r("מצב פעולה"),"climate.set_fan_mode":r("מצב מאוורר"),"climate.set_preset_mode":r("מצב מוגדר מראש"),"climate.turn_off":r("כיבוי מיזוג"),"alarm_control_panel.alarm_arm_home":r("דריכה בבית"),"alarm_control_panel.alarm_arm_away":r("דריכה מלאה"),"alarm_control_panel.alarm_arm_night":r("דריכת לילה"),"alarm_control_panel.alarm_arm_vacation":r("דריכת חופשה"),"alarm_control_panel.alarm_arm_custom_bypass":r("דריכה עם עקיפה"),"alarm_control_panel.alarm_disarm":r("נטרול"),"lock.lock":r("נעילה"),"lock.unlock":r("פתיחת נעילה"),"button.press":r("לחיצה"),"cover.open_cover_tilt":r("פתיחת הטיה"),"cover.close_cover_tilt":r("סגירת הטיה"),"climate.set_swing_mode":r("מצב נדנוד"),"climate.set_humidity":r("לחות יעד"),"script.turn_on":r("הפעלת סקריפט"),"scene.turn_on":r("הפעלת סצנה"),"input_boolean.turn_on":r("הפעלה"),"input_boolean.turn_off":r("כיבוי"),"input_number.set_value":r("קביעת ערך"),"input_select.select_option":r("בחירה"),"humidifier.set_humidity":r("לחות יעד"),"humidifier.set_mode":r("מצב לחות"),"vacuum.start":r("התחלת ניקוי"),"vacuum.return_to_base":r("חזרה לעמדה")};function un(t,e){return me[t]??(e||t)}let pe=0;const bt=()=>`s${Date.now().toString(36)}${(++pe).toString(36)}`,dn=t=>({...t,uid:t.uid??bt()});function fn(t){return t.map(e=>({...e,uid:bt(),actions:e.actions.map(n=>({...n,data:{...n.data}}))}))}function mn(t){return t.map(e=>({start:e.start,stop:e.stop,actions:e.actions.map(n=>({service:n.service,entity_id:n.entity_id,data:{...n.data}}))}))}function he(t,e){const n={};for(const i of t){if(i.type==="vars"){const s={};for(const a of i.fields??[])a.required&&(a.default!==void 0?s[a.name]=a.default:a.choices?.length?s[a.name]=a.choices[0]:a.type==="int"||a.type==="float"?s[a.name]=a.min??0:a.type==="bool"&&(s[a.name]=!1));Object.keys(s).length&&(n.variables=s);continue}if(i.required)if(i.name==="temperature"){const s=Number(e?.attributes.min_temp??i.min??16),a=Number(e?.attributes.max_temp??i.max??30);n.temperature=Math.min(a,Math.max(s,23))}else i.choices?.length?n[i.name]=i.name==="hvac_mode"?["cool","heat_cool","heat","auto"].find(s=>i.choices.includes(s))??i.choices.find(s=>s!=="off")??i.choices[0]:i.choices[0]:i.type==="int"||i.type==="float"?n[i.name]=i.name==="value"&&i.min!==void 0?i.min:Math.min(i.max??100,Math.max(i.min??0,50)):(i.type==="enum"||i.type==="str")&&(n[i.name]="")}return n}function pn(t,e=!1){if(t==null)return{kind:"none",time:"08:00",offset:0};if(e&&t==="00:00:00")return{kind:"end",time:"00:00",offset:0};const n=g(t);return n?n.kind==="sun"?{kind:n.event,time:"00:00",offset:n.offset_min}:{kind:"fixed",time:n.time,offset:0}:{kind:"fixed",time:"00:00",offset:0}}function hn(t){if(t.kind==="none")return null;if(t.kind==="end")return"00:00:00";if(t.kind==="fixed"){const n=/^(\d{1,2}):(\d{2})/.exec(t.time);return n?`${n[1].padStart(2,"0")}:${n[2]}:00`:"00:00:00"}const e=Math.abs(Math.round(t.offset));return`${t.kind}${t.offset<0?"-":"+"}${String(Math.floor(e/60)).padStart(2,"0")}:${String(e%60).padStart(2,"0")}:00`}const ot={repeat:r("חוזר"),pause:r("פעם אחת, מושהה"),single:r("פעם אחת, נמחק")};function vn(t,e,n,i){const s=[],a=(c,u,d)=>{u!==d&&s.push({label:c,mine:u,theirs:d})};a(r("שם"),(t.name??"").trim()||r("ללא שם"),(e.name??"").trim()||r("ללא שם")),a(r("ימים"),i(t.weekdays),i(e.weekdays)),a(r("תקופה"),`${t.start_date??"—"} – ${t.end_date??"—"}`,`${e.start_date??"—"} – ${e.end_date??"—"}`),a(r("חזרה"),ot[t.repeat],ot[e.repeat]);const o=c=>c.conditions.items.length?`${c.conditions.items.map(u=>fe(u,n(u.entity_id))).join(c.conditions.type==="and"?` ${r("וגם")} `:` ${r("או")} `)}${c.conditions.track?` (${r("בדיקה מתמשכת")})`:""}`:r("ללא");a(r("תנאים"),o(t),o(e));const l=c=>c.slots.length?c.slots.map(u=>`${Y(g(u.start))}${u.stop?`–${Y(g(u.stop))}`:""}: ${u.actions.map(d=>`${dt(d)} · ${n(d.entity_id)}`).join(", ")||"—"}`).join(`
`):r("ללא משבצות");return a(r("משבצות"),l(t),l(e)),s}const R=["sun","mon","tue","wed","thu"],w=(t,e,n)=>({start:t,stop:e,actions:[],...n?{intent:n}:{}});function C(t){return`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(t.getDate()).padStart(2,"0")}`}function V(t,e){return new Date(t.getFullYear(),t.getMonth(),t.getDate()+e)}const _t=[{id:"weekly",name:r("שגרה שבועית"),description:r("הדלקה בבוקר וכיבוי בערב, ראשון עד חמישי"),icon:"calendar",build:t=>({...k(t.defaultRepeat),name:r("שגרה שבועית"),weekdays:R,slots:[w("07:30:00","19:00:00",{kind:"on"}),w("19:00:00","00:00:00",{kind:"off"})]})},{id:"sunset",name:r("תאורה בשקיעה"),description:r("נדלקת בשקיעה ונכבית בזריחה, כל יום"),icon:"light",build:t=>({...k(t.defaultRepeat),name:r("תאורה בשקיעה"),slots:[w("sunrise+00:00:00","sunset+00:00:00",{kind:"off"}),w("sunset+00:00:00","00:00:00",{kind:"on"})]})},{id:"season",name:r("תריסים לפי עונה"),description:r("סגירה חלקית ביום, פתיחה בערב. עם תקופת תוקף"),icon:"coverOpen",build:t=>({...k(t.defaultRepeat),name:r("תריסים לפי עונה"),weekdays:R,start_date:C(t.now),end_date:C(V(t.now,120)),slots:[w("10:00:00","18:30:00",{kind:"cover_pos",pos:30}),w("18:30:00","00:00:00",{kind:"cover_pos",pos:100})]})},{id:"ac",name:r("מזגן בשעות משרד"),description:r("קירור 23° בבוקר, כיבוי בסוף היום"),icon:"activity",build:t=>({...k(t.defaultRepeat),name:r("מזגן בשעות משרד"),weekdays:R,slots:[w("07:00:00","18:00:00",{kind:"climate",mode:"cool",temp:23}),w("18:00:00","00:00:00",{kind:"off"})]})},{id:"once",name:r("פעם אחת – מחר"),description:r("הפעלה חד־פעמית מחר בבוקר; נמחק בסיום"),icon:"clock",build:t=>{const e=V(t.now,1);return{...k("single"),name:r("פעם אחת – מחר"),weekdays:[I[e.getDay()]],start_date:C(e),end_date:C(e),slots:[w("08:00:00","09:00:00",{kind:"on"}),w("09:00:00",null,{kind:"off"})]}}},{id:"shabbat_climate",name:r("שבת: קירור / חימום"),description:r("מזגן בשבת ובחג בלבד: קירור בלילה, כיבוי ביום"),icon:"activity",needsSensor:!0,build:t=>({...k(t.defaultRepeat),name:r("שבת – מזגן"),conditions:t.sensor?P("only_holy_days",t.sensor):k().conditions,slots:[w("00:00:00","07:00:00",{kind:"climate",mode:"cool",temp:25}),w("07:00:00","21:00:00",{kind:"off"}),w("21:00:00","00:00:00",{kind:"climate",mode:"cool",temp:25})]})},{id:"motzash",name:r("מוצאי שבת"),description:r("כיבוי או הדלקה בצאת השבת (שקיעה + 40 דקות), רק כשהחג הסתיים"),icon:"history",needsSensor:!0,build:t=>{const e=de(t.sensor??"",40);return{...k(t.defaultRepeat),name:r("מוצאי שבת"),weekdays:e.weekdays,conditions:t.sensor?e.conditions:k().conditions,slots:[w(e.start,null,{kind:"off"})]}}},{id:"blank",name:r("ריק"),description:r("להתחיל מדף חלק"),icon:"plus",build:t=>({...k(t.defaultRepeat),name:"",weekdays:R,slots:[]})}];function bn(t){return _t.find(e=>e.id===t)??null}function _n(t,e,n){return!e||!n||t.conditions.items.length?t:{...t,conditions:P(e,n)}}const ve=[{id:null,label:r("ללא תנאי")},{id:"only_holy_days",label:X.only_holy_days},{id:"not_holy_days",label:X.not_holy_days}],be=[{id:"sunset",label:r("שקיעה"),raw:"sunset+00:00:00",sun:!0},{id:"sunrise",label:r("זריחה"),raw:"sunrise+00:00:00",sun:!0},{id:"0700",label:"07:00",raw:"07:00:00",sun:!1},{id:"1800",label:"18:00",raw:"18:00:00",sun:!1},{id:"2200",label:"22:00",raw:"22:00:00",sun:!1}],_e=[{id:"daily",label:r("כל יום"),days:["daily"]},{id:"work",label:r("א׳–ה׳"),days:R},{id:"weekend",label:r("סוף שבוע"),days:["fri","sat"]},{id:"once",label:r("פעם אחת – מחר"),days:"tomorrow",once:!0}];function Q(t){if(!t)return[];switch(t.domain){case"light":return[{id:"on",label:r("הדלקה"),intent:{kind:"on"}},{id:"off",label:r("כיבוי"),intent:{kind:"off"}},{id:"level50",label:r("בהירות 50%"),intent:{kind:"level",pct:50}}];case"switch":return[{id:"on",label:r("הדלקה"),intent:{kind:"on"}},{id:"off",label:r("כיבוי"),intent:{kind:"off"}}];case"fan":return[{id:"on",label:r("הפעלה"),intent:{kind:"on"}},{id:"off",label:r("כיבוי"),intent:{kind:"off"}}];case"cover":return[{id:"open",label:r("פתיחה"),intent:{kind:"open"}},{id:"close",label:r("סגירה"),intent:{kind:"close"}},{id:"pos30",label:r("הנמכה ל־30%"),intent:{kind:"cover_pos",pos:30}}];case"climate":return[{id:"cool23",label:r("קירור 23°"),intent:{kind:"climate",mode:"cool",temp:23}},{id:"heat22",label:r("חימום 22°"),intent:{kind:"climate",mode:"heat",temp:22}},{id:"off",label:r("כיבוי"),intent:{kind:"off"}}];default:return[]}}const gt=t=>t.entities.length>0&&!!t.action&&!!t.time&&!!t.days;function ge(t){return t.entities.length?`${t.entities.length>3?r("{names} ועוד {n}",{names:t.entities.slice(0,3).map(n=>n.name).join(", "),n:t.entities.length-3}):t.entities.map(n=>n.name).join(` ${r("ו")}`)}: ${t.action?.label??"…"} · ${t.time?.label??"…"} · ${t.days?.label??"…"}`:r("בחרו התקנים כדי להתחיל.")}function ct(t,e,n,i=null,s=null){if(!gt(t))return null;const a=t.action,o=t.time,l=t.days,c=V(n,1),u=l.days==="tomorrow"?[I[c.getDay()]]:l.days,d=t.entities.map(p=>T(a.intent,p)).filter(p=>!!p);if(!d.length)return null;const f=`${t.entities.length===1?t.entities[0].name:r("{names} ועוד {n}",{names:t.entities[0].name,n:t.entities.length-1})}: ${a.label} · ${o.label}`.slice(0,80),m=k(l.once?"single":e);return{...m,name:f,weekdays:u,start_date:l.once?C(c):null,end_date:l.once?C(c):null,conditions:i&&s?P(i,s):m.conditions,slots:[{start:o.raw,stop:null,actions:d}]}}var ye=Object.defineProperty,_=(t,e,n,i)=>{for(var s=void 0,a=t.length-1,o;a>=0;a--)(o=t[a])&&(s=o(e,n,s)||s);return s&&ye(e,n,s),s};const we="sw.schedules.newdraft",lt="-",ke={calendar:"calendar",clock:"clock",light:"light",coverOpen:"coverOpen",activity:"activity",plus:"plus",history:"history"};class v extends yt{constructor(){super(...arguments),this.open=!1,this.tab="tpl",this.tpl=null,this.preset=null,this.status=null,this.entities=[],this.loading=!1,this.loadError="",this.area="",this.picked=[],this.action=null,this.time=null,this.days=null,this.busy=!1,this.error="",this.note="",this.wasOpen=!1}static{this.styles=$t`
    :host {
      display: contents;
    }
    /* AUDIT30-I3 (#11, owner Q9 option a): the dialog is the product's one <sw-dialog> (its scrim, its centred box, its spring, its focus
       trap, Escape and the return of focus), wide. Opaque in every skin: the glass skins' translucent --sw-surface and their blur stop
       at this box (the audit measured the old box as rgba(255,255,255,.64) under a 40 px blur in the glass look). */
    sw-dialog {
      --sw-surface: var(--sw-surface-solid);
      --sw-glass-blur: none;
    }
    .tabs {
      display: flex;
      margin: 0;
      background: var(--sw-surface-3);
      border-radius: var(--sw-r-md);
      padding: 3px;
    }
    .tabs button {
      flex: 1;
      border: 0;
      background: none;
      font: inherit;
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
      min-block-size: 36px;
      padding: 0 10px;
      border-radius: var(--sw-r-sm);
      color: var(--sw-text-2);
      cursor: pointer;
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    .tabs button:active {
      transform: scale(var(--sw-press-scale));
    }
    .tabs button[aria-selected='true'] {
      background: var(--sw-seg-key, var(--sw-surface));
      color: var(--sw-seg-key-ink, var(--sw-accent-text));
      box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1));
      font-weight: var(--sw-fw-bold);
    }
    /* the tabs, the body and the footer live in sw-dialog's slots; its body scrolls, its footer stays (the actions are always on screen) */
    .cbody {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding-block-start: 4px;
    }
    .tpls {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
      gap: 10px;
    }
    .tpl {
      text-align: start;
      border: 1px solid var(--sw-border);
      background: var(--sw-surface);
      border-radius: var(--sw-r-lg);
      padding: 12px 14px;
      font: inherit;
      color: var(--sw-text);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 6px;
      transition: transform var(--sw-t-press) var(--sw-ease), border-color var(--sw-t-hover) var(--sw-ease-color), background var(--sw-t-hover) var(--sw-ease-color), box-shadow var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    @media (hover: hover) and (pointer: fine) {
      .tpl:not(:disabled):hover {
        border-color: var(--sw-border-strong);
        box-shadow: var(--sw-shadow-1);
      }
      .chip:not(:disabled):hover {
        background: var(--sw-hover-wash);
      }
    }
    .tpl:not(:disabled):active,
    .chip:not(:disabled):active {
      transform: scale(var(--sw-press-scale));
    }
    .tpl[aria-pressed='true'] {
      border-color: var(--sw-accent);
      background: var(--sw-accent-soft);
      box-shadow: inset 0 0 0 1px var(--sw-accent);
    }
    .tpl:disabled {
      cursor: not-allowed;
      background: var(--sw-surface-2);
    }
    .tpl:disabled .top,
    .tpl:disabled > span:not(.why) {
      opacity: 0.6;
    }
    .tpl .top {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .tile {
      display: grid;
      place-items: center;
      inline-size: 32px;
      block-size: 32px;
      border-radius: var(--sw-r-md);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      flex: none;
    }
    .tpl b {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    .tpl span {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      line-height: 1.45;
    }
    .tpl .why {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
    }
    .sec {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .sec > label,
    .sec > .lbl {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-block-size: 36px;
      padding: 0 14px;
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      color: var(--sw-text);
      border-radius: var(--sw-r-pill);
      font: inherit;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
      cursor: pointer;
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color), border-color var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    /* AUDIT30-I2 (#4, owner Q3 option a): the chosen chip is the Blue Wash pair (was solid accent) */
    .chip[aria-pressed='true'] {
      ${wt}
    }
    /* DOMUS-DEFAULT-2439: the check mark of the selected chip (hidden by the other looks of ui.chip_selected) */
    .chip[aria-pressed='true']::before {
      ${kt}
    }
    .chip:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .tabs button:focus-visible,
    .tpl:focus-visible,
    .chip:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset, 2px);
    }
    .banner {
      display: flex;
      gap: 8px;
      align-items: center;
      padding: 10px 14px;
      border-radius: var(--sw-r-md);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-medium);
    }
    .banner sw-icon {
      flex: none;
    }
    .banner.ok {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .banner.warn {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .banner.err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .hint {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .loading {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .loading i {
      display: block;
      block-size: 36px;
      border-radius: var(--sw-r-md);
      background: var(--sw-skeleton, var(--sw-surface-3));
    }
    .loading i:nth-child(2) {
      inline-size: 70%;
    }
    .foot {
      flex: 1;
      display: flex;
      justify-content: flex-start;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .foot .full {
      flex: 1 1 100%;
    }
    .foot .sp {
      flex: 1;
    }
    @media (pointer: coarse) {
      .chip,
      .tabs button {
        min-block-size: 44px;
      }
    }
    @media (max-width: 640px) {
      .tpls {
        grid-template-columns: 1fr;
      }
      .foot sw-button {
        flex: 1;
      }
      .foot .sp {
        display: none;
      }
    }
  `}willUpdate(e){e.has("open")&&this.open&&!this.wasOpen&&this.reset(),e.has("open")&&(this.wasOpen=this.open)}updated(e){e.has("open")&&this.open&&requestAnimationFrame(()=>this.renderRoot.querySelector('.tabs [aria-selected="true"]')?.focus({preventScroll:!0}))}onTabKey(e){const n=["tpl","quick"],i=n.indexOf(this.tab);let s=i;if(e.key==="ArrowLeft")s=Math.min(n.length-1,i+1);else if(e.key==="ArrowRight")s=Math.max(0,i-1);else if(e.key==="Home")s=0;else if(e.key==="End")s=n.length-1;else return;e.preventDefault(),this.tab=n[s],this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-create-tab="${n[s]}"]`)?.focus())}async reset(){this.tab="tpl",this.tpl=null,this.preset=null,this.area="",this.picked=[],this.action=null,this.time=null,this.days=null,this.error="",this.note="",this.loadError="",this.loading=!0;try{this.status=await Dt()}catch{this.status=null}try{this.entities=(await zt()).entities}catch(e){this.entities=[],this.loadError=e instanceof Error?e.message:""}this.loading=!1}get sensor(){return this.status?.settings.shabbat_sensor?.entity_id??null}get meta(){return Kt(this.entities)}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}useTemplate(){if(!this.tpl)return;const e={template:this.tpl};this.preset&&this.sensor&&(e.preset=this.preset),this.close(),J("/devices/schedules/new/edit",e)}get quickEntities(){return this.entities.filter(e=>e.selectable&&!e.sensitive&&Q(this.meta.get(e.entity_id)).length>0)}get areas(){const e=this.quickEntities;return[...xt(e),...e.some(n=>!n.area_id)?[[lt,r("ללא אזור")]]:[]]}get chosen(){const e=this.meta;return this.picked.map(n=>e.get(n)).filter(n=>!!n)}togglePicked(e){this.picked=this.picked.includes(e)?this.picked.filter(s=>s!==e):[...this.picked,e];const n=this.chosen[0],i=Q(n);(!n||!i.some(s=>s.id===this.action?.id))&&(this.action=null)}choice(){return{entities:this.chosen,action:this.action,time:this.time,days:this.days}}async quickCreate(){const e=ct(this.choice(),this.status?.settings.default_repeat??"repeat",new Date,this.preset,this.sensor);if(e){this.busy=!0,this.error=this.note="";try{const n=await Rt(e,{enabled:!0});Z(n)?this.unsure():(this.dispatchEvent(new CustomEvent("created",{detail:{id:n.schedule.id},bubbles:!0,composed:!0})),this.close())}catch(n){Z(n)?this.unsure():this.error=n instanceof St?n.message:r("היצירה נכשלה. אפשר לנסות שוב.")}this.busy=!1}}unsure(){this.note=qt(),this.dispatchEvent(new CustomEvent("unsure",{bubbles:!0,composed:!0}))}quickEdit(){const e=ct(this.choice(),this.status?.settings.default_repeat??"repeat",new Date,this.preset,this.sensor);if(e){try{sessionStorage.setItem(we,JSON.stringify(e))}catch{}this.close(),J("/devices/schedules/new/edit",{draft:"1"})}}renderPresets(){return this.sensor?h`<div class="sec"><span class="lbl" id="preset-lbl">${r("תנאי")}</span><div class="chips" role="group" aria-labelledby="preset-lbl">
      ${ve.map(e=>h`<button type="button" class="chip" data-create-preset=${e.id??"none"} aria-pressed=${this.preset===e.id} @click=${()=>this.preset=e.id}>${e.label}</button>`)}
    </div></div>`:this.status?.can.configure?h`<div class="hint" data-preset-hint>${r("בחרו חיישן שבת וחג בהגדרות ‹ תזמונים כדי לקבל תנאים מוכנים.")}</div>`:E}renderTemplates(){return h`<div class="tpls" role="group" aria-label=${r("תבניות")}>
        ${_t.map(e=>{const n=!!e.needsSensor&&!this.sensor;return h`<button type="button" class="tpl" data-template=${e.id} aria-pressed=${this.tpl===e.id} ?disabled=${n} title=${n?r("דורש חיישן שבת וחג בהגדרות"):""} @click=${()=>this.tpl=e.id}>
            <span class="top"><span class="tile"><sw-icon name=${ke[e.icon]} size="16"></sw-icon></span><b>${e.name}</b></span>
            <span>${e.description}</span>
            ${n?h`<span class="why" data-template-blocked><sw-icon name="lock" size="12"></sw-icon>${r("דורש חיישן שבת וחג בהגדרות")}</span>`:E}
          </button>`})}
      </div>
      ${this.renderPresets()}`}renderTemplatesFooter(){return h`<div class="foot" slot="footer">
      <sw-button variant="primary" data-create-continue ?disabled=${!this.tpl} @click=${()=>this.useTemplate()}>${r("המשך לעורך")}</sw-button>
      <span class="sp"></span>
      <sw-button variant="ghost" @click=${()=>this.close()}>${r("ביטול")}</sw-button>
    </div>`}renderQuick(){const e=this.areas,n=this.quickEntities.filter(a=>(a.area_id||lt)===this.area),i=this.chosen[0],s=Q(i);return h`<div class="sec"><span class="lbl" id="q-where">1 · ${r("איפה?")}</span>
        <div class="chips" role="group" aria-labelledby="q-where">${e.map(([a,o])=>h`<button type="button" class="chip" data-quick-area=${o} aria-pressed=${this.area===a} @click=${()=>this.area=a}>${o}</button>`)}</div>
        ${this.area?h`<div class="chips" role="group" aria-label=${`${r("התקנים")} · ${e.find(([a])=>a===this.area)?.[1]??""}`}>${n.map(a=>{const o=this.picked.includes(a.entity_id),l=i&&i.domain!==a.domain;return h`<button type="button" class="chip" data-quick-entity=${a.entity_id} aria-pressed=${o} ?disabled=${!o&&!!l} @click=${()=>this.togglePicked(a.entity_id)}>${a.name}</button>`})}</div>`:E}
      </div>
      <div class="sec"><span class="lbl" id="q-what">2 · ${r("מה ומתי?")}</span>
        <div class="chips" role="group" aria-labelledby="q-what">${s.length?s.map(a=>h`<button type="button" class="chip" data-quick-action=${a.id} aria-pressed=${this.action?.id===a.id} @click=${()=>this.action=a}>${a.label}</button>`):h`<span class="hint">${r("בחרו התקן קודם")}</span>`}</div>
        <div class="chips" role="group" aria-label=${r("מתי")}>${be.map(a=>h`<button type="button" class="chip" data-quick-time=${a.id} aria-pressed=${this.time?.id===a.id} @click=${()=>this.time=a}><sw-icon name=${a.sun?"history":"clock"} size="13"></sw-icon>${a.label}</button>`)}</div>
      </div>
      <div class="sec"><span class="lbl" id="q-days">3 · ${r("באילו ימים?")}</span>
        <div class="chips" role="group" aria-labelledby="q-days">${_e.map(a=>h`<button type="button" class="chip" data-quick-days=${a.id} aria-pressed=${this.days?.id===a.id} @click=${()=>this.days=a}>${a.label}</button>`)}</div>
      </div>
      ${this.renderPresets()}`}renderQuickFooter(){const e=this.choice(),n=gt(e);return h`<div class="foot" slot="footer">
      <div class="banner full ${n?"ok":""}" data-quick-sentence aria-live="polite"><sw-icon name=${n?"check":"info"} size="16"></sw-icon><span>${ge(e)}</span></div>
      ${this.error?h`<div class="banner err full" role="alert" data-create-error><sw-icon name="warning" size="16"></sw-icon>${this.error}</div>`:E}
      ${this.note?h`<div class="banner warn full" role="alert" data-create-note><sw-icon name="warning" size="16"></sw-icon>${this.note}</div>`:E}
      <sw-button variant="primary" icon="plus" data-quick-go ?disabled=${!n||this.busy} @click=${()=>this.quickCreate()}>${this.busy?r("יוצר…"):r("יצירת התזמון")}</sw-button>
      <sw-button data-quick-edit ?disabled=${!n||this.busy} @click=${()=>this.quickEdit()}>${r("פתיחה בעורך")}</sw-button>
      <span class="sp"></span>
      <sw-button variant="ghost" ?disabled=${this.busy} @click=${()=>this.close()}>${r("ביטול")}</sw-button>
    </div>`}render(){if(!this.open)return E;const e=(n,i)=>h`<button type="button" role="tab" id=${`tab-${n}`} aria-controls="create-panel" aria-selected=${this.tab===n} tabindex=${this.tab===n?0:-1} data-create-tab=${n} @click=${()=>this.tab=n} @keydown=${s=>this.onTabKey(s)}>${i}</button>`;return h`<sw-dialog wide .open=${this.open} heading=${r("תזמון חדש")} ?locked=${this.busy} data-create-dialog @close=${n=>{n.stopPropagation(),this.close()}}>
        <div class="tabs" role="tablist" aria-label=${r("דרך היצירה")} @keydown=${Mt}>
          ${e("tpl",r("מתבנית"))}${e("quick",r("יצירה מהירה (3 הקשות)"))}
        </div>
        <div class="cbody" id="create-panel" role="tabpanel" aria-labelledby=${`tab-${this.tab}`} aria-busy=${this.loading?"true":"false"}>
          ${this.loadError&&this.tab==="quick"?h`<div class="banner err" role="alert"><sw-icon name="warning" size="16"></sw-icon>${this.loadError}</div>`:E}
          ${this.loading&&this.tab==="quick"?h`<div class="loading" role="status" aria-label=${r("טוען…")}><i></i><i></i><i></i></div>`:this.tab==="tpl"?this.renderTemplates():this.renderQuick()}
        </div>
        ${this.tab==="tpl"?this.renderTemplatesFooter():this.renderQuickFooter()}
      </sw-dialog>`}}_([Et({type:Boolean,reflect:!0})],v.prototype,"open");_([y()],v.prototype,"tab");_([y()],v.prototype,"tpl");_([y()],v.prototype,"preset");_([y()],v.prototype,"status");_([y()],v.prototype,"entities");_([y()],v.prototype,"loading");_([y()],v.prototype,"loadError");_([y()],v.prototype,"area");_([y()],v.prototype,"picked");_([y()],v.prototype,"action");_([y()],v.prototype,"time");_([y()],v.prototype,"days");_([y()],v.prototype,"busy");_([y()],v.prototype,"error");_([y()],v.prototype,"note");customElements.get("schedule-create-dialog")||customElements.define("schedule-create-dialog",v);export{Ke as $,Ze as A,fe as B,Le as C,b as D,on as E,en as F,nn as G,Zt as H,Qe as I,Kt as J,Ge as K,cn as L,mn as M,ue as N,je as O,He as P,W as Q,Je as R,Ue as S,pt as T,dn as U,D as V,we as W,bn as X,_t as Y,_n as Z,Lt as _,Qt as a,O as a0,Ae as a1,Pe as a2,De as a3,ze as a4,Oe as a5,Ce as a6,fn as a7,Be as a8,Xt as a9,Ve as aa,Xe as ab,tt as ac,Ie as ad,de as ae,vn as af,Wt as b,Te as c,jt as d,hn as e,We as f,he as g,Vt as h,Jt as i,un as j,se as k,ne as l,Ne as m,ln as n,Ee as o,nt as p,qe as q,Gt as r,Fe as s,pn as t,Re as u,Ye as v,rn as w,an as x,sn as y,tn as z};
