const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{n as N,E as R,a as I,b as o,A as d,Ei as Rs,q as M,cl as _,O as X,bm as Fi,J as E,bl as P,bn as Ke,c as z,fH as Hi,o as p,b4 as Os,Ej as Vi,Ek as ji,d2 as Tt,V as Lt,K as Es,z as A,k as Bi,El as Ui,Em as Ki,bi as _e,bk as mt,bh as gt,bj as Pe,fT as Wi,W as Be,eh as Qi,iq as Gi,fI as Ye,s as Yi,av as js,g3 as it,bv as Ji,bx as Xi,as as Nt,eI as Wa,En as Zi,Eo as er,Ep as tr,U as Ae,n$ as sr,id as Bs,Eq as ar,Er as ir,Es as rr,eR as nr,eA as or,i8 as lr,i9 as dr,ck as cr,ci as Ht,f as pr,dg as hr,l as ur,aW as fr,m9 as Gt,lf as Yt,Et as wr,eU as mr,Eu as gr,Ev as br,cH as _t,vu as Ot,cF as vr,eY as Us,nN as $r,Ew as Ks,Ex as yr}from"./index-CZLAsixg.js";import"./security-alarm-B40RavYQ.js";import"./system-alarm-Cs5AWkiN.js";import{t as l}from"./media-D5FkqH6m.js";import{T as _r}from"./toast-controller-BPX0Tkjm.js";import{u as Qa,p as Ws,d as xr,e as ot,P as Qs,f as kr,L as zr,S as Sr,R as Rr,g as Or,h as Er,i as Cr,j as Tr,k as Lr}from"./nvr-h264-preset-C-2Al4Vk.js";import{b as bt}from"./bubble-chrome-01HhWr6G.js";import{t as w}from"./system-b-d0guCstc.js";import{l as le}from"./live-BdLWkmIy.js";import{F as Nr,G as Mr}from"./access-grants-CP5Qyhhf.js";import{s as vt}from"./status-css-B2UbtHk6.js";import{s as B,p as Gs,c as Ys}from"./pending-model-D_DENJN0.js";import{s as Pr,e as Ar}from"./confirm-words-DGnMKaWP.js";import{a as Ir,d as Dr}from"./procedure-logic-pC9Ao_vU.js";import{s as m,p as qr}from"./shift-handover-ZJBVPek0.js";import{F as Fr}from"./model-OXF1AMd1.js";import"./sw-pager-B_sgdSke.js";import"./sw-table-TJx-ZkrH.js";import{i as us}from"./insights-SqIjPMaO.js";import{c as Hr}from"./confirm-dialog-DzhYwtmQ.js";import{t as Vr,e as k,u as jr,v as Br}from"./logic-C9cLRYz8.js";import{e as Ur}from"./emergency-B_ulWX4H.js";import{l as Kr,x as Wr,y as Qr,i as b,z as Gr,f as Js}from"./incidents-uU-GqyUi.js";import{_ as Yr}from"./sw-logo-art-PLtEZJxU.js";import{a as Jr,c as te,b as Xr}from"./camera-source-dialog-C5BXwlHs.js";import{s as Zr}from"./settings-DwStoAjP.js";var en=Object.defineProperty,tn=Object.getOwnPropertyDescriptor,Ga=(e,t,s,a)=>{for(var i=a>1?void 0:a?tn(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&en(t,s,i),i};let Mt=class extends I{constructor(){super(...arguments),this.model=null,this.cancel=()=>this.dispatchEvent(new CustomEvent("cancel",{bubbles:!0,composed:!0}))}updated(e){!e.has("model")||!this.model?.focusCancel||requestAnimationFrame(()=>requestAnimationFrame(()=>{const t=this.renderRoot.querySelector("[data-nvr-cancel]");(t?.shadowRoot?.querySelector("button")??t)?.focus({preventScroll:!0})}))}list(e){return e.names?o`<ul class="names" data-nvr-confirm-names tabindex="0" aria-label=${l("המצלמות")}>${e.names.map(t=>o`<li>${t}</li>`)}</ul>`:o`<ul data-nvr-confirm-list>${e.details.map(t=>o`<li data-field=${t.field} data-mark=${t.mark??d}><span class="k">${t.label}</span><bdi>${t.from}</bdi><span class="arrow" aria-hidden="true">${Rs()}</span><bdi>${t.to}</bdi>${t.mark?o`<span class="mark">${l("לא אושר שזה שלנו")}</span>`:d}</li>`)}</ul>`}render(){const e=this.model;return o`<sw-dialog ?open=${!!e} heading=${e?.heading??""} data-nvr-confirm-dialog @close=${t=>{t.stopPropagation(),this.cancel()}}>
      ${e?o`<p data-nvr-confirm-lead>${e.lead}</p>
            <p class="count" data-nvr-confirm-count>${e.count}</p>
            ${e.warning?o`<p class="warn" role="note" data-nvr-confirm-warning>${e.warning}</p>`:d}
            ${e.expanded?this.list(e):o`<details data-nvr-confirm-details>
                  <summary>${l("פרטים")}</summary>
                  ${this.list(e)}
                </details>`}
            ${e.extraLabel?o`<div class="extra"><sw-button variant="ghost" size="sm" data-nvr-extra @click=${()=>this.dispatchEvent(new CustomEvent("extra",{bubbles:!0,composed:!0}))}>${e.extraLabel}</sw-button></div>`:d}
            <sw-button slot="footer" variant="ghost" data-nvr-cancel @click=${this.cancel}>${l("ביטול")}</sw-button>
            <sw-button slot="footer" variant="primary" data-nvr-confirm @click=${()=>this.dispatchEvent(new CustomEvent("confirm",{bubbles:!0,composed:!0}))}>${e.confirmLabel}</sw-button>`:d}
    </sw-dialog>`}};Mt.styles=N`
    :host {
      display: contents;
    }
    p {
      margin: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .count {
      color: var(--sw-text);
      font-weight: var(--sw-fw-medium);
    }
    details {
      font-size: var(--sw-fs-sm);
    }
    summary {
      cursor: pointer;
      color: var(--sw-accent-text);
      min-block-size: 32px;
      display: flex;
      align-items: center;
    }
    summary:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 2px;
      border-radius: var(--sw-r-2xs);
    }
    ul {
      list-style: none;
      margin: 4px 0 0;
      padding: 0;
      display: grid;
      gap: 4px;
    }
    .extra {
      display: flex;
      justify-content: flex-start;
    }
    /* a multi-camera change lists every camera: hundreds scroll inside the list, the dialog keeps its size */
    ul.names {
      max-block-size: min(36dvh, 240px);
      overflow: auto;
      overscroll-behavior: contain;
    }
    ul.names li {
      display: block;
      overflow-wrap: anywhere;
    }
    li {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 8px;
      align-items: baseline;
    }
    li .k {
      color: var(--sw-text-3);
    }
    bdi {
      direction: ltr;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
    }
    .arrow {
      color: var(--sw-text-3);
    }
    /* re-review R1: the plain warning of the restore dialog, and the mark of a value that may be another administrator's */
    .warn {
      padding: 10px 14px;
      border-radius: var(--sw-r-md);
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .mark {
      color: var(--sw-warning-text);
      font-weight: var(--sw-fw-medium);
    }
    /* R5-LIVE-297 (the HOMEFABLE type scale in the one confirmation): the lead line 14 px in the reading ink, the number of changes a
       WELL with a 17 px bold line - the one thing the owner must read before he presses - and the change list as wells */
    p {
      font-size: var(--sw-fs-md);
      line-height: 1.45;
    }
    .count {
      padding: 10px 14px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      color: var(--sw-heading);
      font-size: var(--sw-fs-xl);
      font-weight: var(--sw-fw-bold);
      letter-spacing: -0.01em;
    }
    summary {
      font-weight: var(--sw-fw-semibold);
    }
    ul:not(.names) li {
      padding: 7px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    /* R5-LIVE-297 Fable pass (the Opus count well sat in the dialog's own grey): the number of changes is a 20 px / 800 line in a
       14 % accent field with a 4 px accent bar - the one thing read before the press; the lead 15 px in the reading ink */
    p {
      font-size: var(--sw-fs-lg);
      color: var(--sw-text);
    }
    .count {
      padding: 12px 16px;
      border-radius: var(--sw-r-lg);
      background: color-mix(in srgb, var(--sw-accent) 14%, var(--sw-surface));
      box-shadow: inset -4px 0 0 var(--sw-accent); /* the start edge in RTL (offsets are physical) */
      font-size: var(--sw-fs-2xl);
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    :host(:dir(ltr)) .count {
      box-shadow: inset 4px 0 0 var(--sw-accent);
    }
    summary {
      font-size: var(--sw-fs-md);
      min-block-size: 36px;
    }
    ul:not(.names) li {
      font-size: var(--sw-fs-md);
      padding: 9px 14px;
    }
  `;Ga([R({attribute:!1})],Mt.prototype,"model",2);Mt=Ga([M("nvr-confirm")],Mt);function sn(e){if(!e||typeof e!="object")return null;const t=e,s="options"in t&&!Array.isArray(t.codec)?t.options:t;if(!an(s))return null;const a=s;return a.locks?a:{...a,locks:{}}}const xt=e=>Array.isArray(e),ct=e=>!!e&&typeof e=="object"&&!Array.isArray(e),Xs=e=>e==null||ct(e)&&typeof e.min=="number"&&typeof e.max=="number";function an(e){if(!ct(e))return!1;const t=e;return xt(t.codec)&&ct(t.profile)&&ct(t.resolution)&&xt(t.fps)&&xt(t.bitrate_mode)&&xt(t.quality)&&Xs(t.bitrate_kbps)&&Xs(t.gop)&&(t.locks===void 0||ct(t.locks))}const ne=encodeURIComponent,rn={recorders:()=>P("nvr/recorders"),cameras:e=>P(`nvr/cameras${e?`?recorder_id=${ne(e)}`:""}`),camera:e=>P(`nvr/cameras/${ne(e)}`),options:async(e,t,s)=>sn(await P(`nvr/cameras/${ne(e)}/streams/${ne(t)}/options${s?`?codec=${ne(s)}`:""}`)),writeStream:(e,t,s)=>Ke(`nvr/cameras/${ne(e)}/streams/${ne(t)}`,s),changes:(e,t=30)=>P(`nvr/changes?camera_id=${ne(e)}&limit=${t}`),undo:(e,t)=>E(`nvr/changes/${ne(e)}/rollback`,t?{confirm:!0,restore_remaining:!0,if_match:t.if_match,fields:t.fields}:{confirm:!0}),leave:e=>E(`nvr/changes/${ne(e)}/rollback`,{confirm:!0,leave_as_is:!0}),partials:e=>P(`nvr/changes?camera_id=${ne(e)}&partially_restored=true`),addChannel:(e,t)=>E(`nvr/recorders/${ne(e)}/channels`,t),removeChannel:(e,t)=>Fi(`nvr/cameras/${ne(e)}/channel`,{method:"DELETE",body:JSON.stringify({confirm_name:t})})};function Ya(e){if(!e.codec)return["unknown","codec_unknown"];if(e.codec==="H.265")return["unknown","h265"];if(e.codec==="MJPEG")return["no","mjpeg"];if(e.codec!=="H.264")return["unknown","codec_other"];if(e.b_frames===!0)return["no","b_frames"];if(e.svc===!0)return["unknown","svc"];const t=(e.profile??"").toLowerCase();return e.b_frames===!1||t.startsWith("baseline")||t.startsWith("bp")||t.startsWith("constrained")?["ok","h264_no_b_frames"]:["ok","h264"]}const ue=e=>JSON.parse(JSON.stringify(e)),kt={recorder_id:"nvr-1",name:"NVR ראשי",vendor:"hikvision",model:"DS-7616NI-DEMO",firmware:"V4.84 demo",enabled:!0,online:!0,checked_at:"2026-10-01T09:00:00Z",error:null,capabilities:{read_encodings:!0,write_encodings:!0,add_channel:!0,remove_channel:!0,max_channels:16,used_channels:4,encoding_fields:["codec","profile","resolution","fps","bitrate_mode","bitrate_kbps","quality","gop","svc","smart_codec"]}},Ja={codec:["H.264","H.265"],profile:{"H.264":["Baseline","Main","High"],"H.265":["Main"]},resolution:{"H.264":["2560x1440","1920x1080","1280x720"],"H.265":["2560x1440","1920x1080"]},fps:[25,20,15,12,10,8,6,4,2,1],fps_full:!0,bitrate_mode:["CBR","VBR"],bitrate_kbps:{min:32,max:8192},quality:[10,30,45,60,75,90],gop:{min:1,max:400},svc:!0,smart_codec:!0,b_frames:!1,locks:{smart_codec:["gop","bitrate_mode","quality"]},source:"capabilities"},nn={...Ja,resolution:{"H.264":["640x360","640x480","352x288"],"H.265":["640x360","640x480"]},bitrate_kbps:{min:32,max:2048},smart_codec:!1,locks:{}};function Me(e,t,s){const a={stream_ref:e,role:t,enabled:!0,codec:"H.264",codec_raw:"H.264",codec_plus:!1,profile:null,resolution:"1920x1080",fps:25,fps_full:!1,bitrate_mode:"VBR",bitrate_kbps:2048,quality:60,gop:50,svc:null,smart_codec:!1,b_frames:null,webrtc:"unknown",webrtc_reason:"codec_unknown",fields:{b_frames:{supported:!1,editable:!1}},writable:!0,not_writable_reason:null,etag:`${e}-1`,...s};return a.svc===null&&(a.fields.svc={supported:!1,editable:!1}),[a.webrtc,a.webrtc_reason]=Ya(a),a.codec_plus=a.smart_codec===!0||String(a.codec_raw??"").endsWith("+"),a}function on(){const e=(s,a,i,r={})=>({camera_id:`demo-cam-${s}`,recorder_id:"nvr-1",source_ref:String(s),channel:s,name:a,online:!0,enabled_in_arx:!0,streams:i,error:null,...r}),t=s=>Me(`${s}02`,"sub",{resolution:"640x360",fps:20,bitrate_kbps:1024});return[e(1,"כניסה",[Me("101","main",{resolution:"2560x1440",fps:null,fps_full:!0,bitrate_kbps:3072,svc:!0}),t(1)]),e(2,"חניה",[Me("201","main",{resolution:"2560x1440",fps:null,fps_full:!0,bitrate_kbps:3072,svc:!0}),t(2)]),e(3,"חצר אחורית",[Me("301","main",{codec:"H.265",codec_raw:"H.265",profile:"Main",resolution:"2560x1440",bitrate_kbps:2048,svc:!1}),Me("302","sub",{codec:"H.265",codec_raw:"H.265",profile:"Main",resolution:"640x360",fps:20,bitrate_kbps:512,svc:!0,smart_codec:!0}),Me("303","third",{resolution:"1280x720",fps:12,bitrate_kbps:1024})]),e(4,"מחסן",[Me("401","main",{resolution:"1920x1080",svc:!1,profile:"High"}),t(4)],{online:!1})]}function T(e,t,s,a={}){throw new z(e,{code:t,user_message:s,retryable:!1,correlation_id:"demo",details:a})}const Zs={codec:_("קידוד"),profile:_("פרופיל"),resolution:_("רזולוציה"),fps:"FPS",bitrate_mode:_("סוג קצב"),bitrate_kbps:_("קצב"),quality:_("איכות"),gop:"GOP",svc:"SVC",smart_codec:"Smart codec",b_frames:"B-frames"};_("ראשי"),_("משני"),_("שלישי"),_("נוסף");class ln{constructor(){this.cameras_=on(),this.changes_=[],this.seq=0}find(t){return this.cameras_.find(s=>s.camera_id===t)??T(404,"not_found",_("המצלמה לא נמצאה."))}optionsOf(t){return ue(t.role==="main"?Ja:nn)}async recorders(){return{recorders:[{...ue(kt),capabilities:{...kt.capabilities,used_channels:this.cameras_.length}}],can_write:!0}}async cameras(t){return{cameras:ue(this.cameras_.filter(s=>!t||s.recorder_id===t)),recorders_failed:[],stale:!1,can_write:!0}}async camera(t){const s=this.find(t);return{camera:ue(s),can_write:!0,options:Object.fromEntries(s.streams.map(a=>[a.stream_ref,this.optionsOf(a)]))}}async options(t,s,a){const i=this.find(t).streams.find(n=>n.stream_ref===s)??T(404,"not_found",_("הזרם לא נמצא.")),r=this.optionsOf(i);return a&&!r.codec.includes(a)&&T(422,"value_not_allowed",_("הערך אינו נתמך במצלמה."),{fields:["codec"],field:"codec",allowed:r.codec}),r}async writeStream(t,s,a){const i=this.find(t),r=i.streams.find(O=>O.stream_ref===s)??T(404,"not_found",_("הזרם לא נמצא."));a.confirm!==!0&&T(422,"confirm_required",_("נדרש אישור.")),a.if_match!==r.etag&&T(409,"stale",_("הערכים השתנו ב־NVR. נטען מחדש."),{stream:ue(r)}),i.online===!1&&T(503,"source_unavailable",_("המצלמה אינה זמינה כרגע."));const n=this.optionsOf(r),c=a.changes,f=Object.keys(c);f.length||T(422,"validation",_("אין מה לשנות."));const h=c.codec??r.codec??"H.264",y=(O,$t,yt)=>{$t||T(422,"value_not_allowed",_("הערך אינו נתמך במצלמה."),{field:O,allowed:yt??[]})};for(const O of f)r.fields[O]?.supported===!1&&T(422,"field_not_supported",_("{field} אינו נתמך בזרם הזה.",{field:Zs[O]}),{fields:[O],field:O});c.codec!==void 0&&y("codec",n.codec.includes(c.codec),n.codec),c.profile!==void 0&&y("profile",(n.profile[h]??[]).includes(c.profile),n.profile[h]),c.resolution!==void 0&&y("resolution",(n.resolution[h]??[]).includes(c.resolution),n.resolution[h]),c.fps!==void 0&&y("fps",c.fps==="full"?n.fps_full:n.fps.includes(c.fps),n.fps),c.bitrate_mode!==void 0&&y("bitrate_mode",n.bitrate_mode.includes(c.bitrate_mode),n.bitrate_mode),c.bitrate_kbps!==void 0&&y("bitrate_kbps",c.bitrate_kbps>=n.bitrate_kbps.min&&c.bitrate_kbps<=n.bitrate_kbps.max,[n.bitrate_kbps.min,n.bitrate_kbps.max]),c.quality!==void 0&&y("quality",(c.bitrate_mode??r.bitrate_mode)==="VBR"&&n.quality.includes(c.quality),n.quality),c.gop!==void 0&&y("gop",c.gop>=n.gop.min&&c.gop<=n.gop.max,[n.gop.min,n.gop.max]),c.svc!==void 0&&y("svc",n.svc),c.smart_codec!==void 0&&y("smart_codec",n.smart_codec),c.b_frames!==void 0&&T(422,"field_not_supported",_("{field} אינו נתמך בזרם הזה.",{field:"B-frames"}),{fields:["b_frames"],field:"b_frames"});const $=c.smart_codec??r.smart_codec;for(const O of $?n.locks.smart_codec??[]:[])O in c&&O!=="smart_codec"&&T(422,"field_locked",_("{field} נעול כש־Smart codec פעיל.",{field:Zs[O]}),{fields:[O],field:O,locked_by:"smart_codec"});const j=ue(r),J=[],ke=[],Ne=(O,$t,yt)=>{r[$t]===yt?ke.push(O):(r[$t]=yt,J.push(O))};if(c.codec!==void 0&&(Ne("codec","codec",c.codec),r.codec_raw=c.codec,c.profile===void 0&&(r.profile=null)),c.profile!==void 0&&Ne("profile","profile",c.profile),c.resolution!==void 0&&Ne("resolution","resolution",c.resolution),c.fps!==void 0){const O=c.fps==="full";r.fps_full===O&&(O||r.fps===c.fps)?ke.push("fps"):([r.fps_full,r.fps]=[O,O?null:c.fps],J.push("fps"))}c.bitrate_mode!==void 0&&Ne("bitrate_mode","bitrate_mode",c.bitrate_mode),c.bitrate_kbps!==void 0&&Ne("bitrate_kbps","bitrate_kbps",c.bitrate_kbps),c.quality!==void 0&&Ne("quality","quality",c.quality),c.gop!==void 0&&Ne("gop","gop",c.gop),c.svc!==void 0&&Ne("svc","svc",c.svc),c.smart_codec!==void 0&&Ne("smart_codec","smart_codec",c.smart_codec),[r.webrtc,r.webrtc_reason]=Ya(r),J.length&&(r.etag=`${r.stream_ref}-${++this.seq+1}`);const Hs=`demo-change-${++this.seq}`;if(!J.length)return{change:null,stream:ue(r),applied_fields:[],unchanged_fields:ke,reboot_required:!1};const qi=Object.fromEntries(J.map(O=>[O,[j[O],r[O]]])),Vs=new Date().toISOString();return this.changes_.push({id:Hs,camera_id:t,stream_ref:s,before:j,after:ue(r),status:"applied",fields:qi,created_at:Vs}),{change:{id:Hs,status:"applied",kind:"stream_encoding",created_at:Vs},stream:ue(r),applied_fields:J,unchanged_fields:ke,reboot_required:!1}}async changes(t,s=30){return{changes:this.changes_.filter(i=>i.camera_id===t).reverse().slice(0,s).map(i=>({id:i.id,status:i.status,kind:"stream_encoding",created_at:i.created_at,camera_id:i.camera_id,stream_ref:i.stream_ref,fields:i.fields}))}}async leave(t){const s=this.changes_.find(a=>a.id===t)??T(404,"not_found",_("השינוי לא נמצא."));return T(409,"not_partially_restored",_("השינוי אינו בוטל חלקית, ולכן אין מה להשאיר."),{status:s.status})}async partials(){return{changes:[]}}async undo(t,s){const a=this.changes_.find(h=>h.id===t)??T(404,"not_found",_("השינוי לא נמצא."));s&&T(409,"not_rollbackable",_("אי אפשר לבטל את השינוי הזה."),{status:a.status}),a.status!=="applied"&&T(409,"not_rollbackable",_("אין לשינוי הזה מסמך קודם להחזיר."),{status:a.status});const i=this.find(a.camera_id),r=i.streams.findIndex(h=>h.stream_ref===a.stream_ref);(r<0||i.streams[r].etag!==a.after.etag)&&T(409,"stale",_("הערכים השתנו ב־NVR. נטען מחדש.")),i.streams[r]={...ue(a.before),etag:`${a.stream_ref}-${++this.seq+1}`},a.status="rolled_back";const n=`demo-change-${++this.seq}`,c=new Date().toISOString(),f=Object.fromEntries(Object.entries(a.fields).map(([h,y])=>[h,[y[1],y[0]]]));return this.changes_.push({id:n,camera_id:a.camera_id,stream_ref:a.stream_ref,before:a.after,after:ue(i.streams[r]),status:"applied",fields:f,created_at:c}),{change:{id:n,status:"applied",kind:"stream_encoding",created_at:c},stream:ue(i.streams[r]),rollback_of:t,reboot_required:!1}}async addChannel(t,s){t!==kt.recorder_id&&T(404,"not_found",_("ה־NVR לא נמצא.")),s.confirm!==!0&&T(422,"confirm_required",_("נדרש אישור.")),(!s.name.trim()||!s.address.trim()||!s.username.trim()||!s.password)&&T(422,"validation",_("חסרים פרטים."));const a=new Set(this.cameras_.map(c=>c.channel)),i=kt.capabilities.max_channels??0;let r=1;for(;a.has(r);)r++;return r>i&&T(409,"channel_slots_full",_("אין ערוץ פנוי ב־NVR.")),this.cameras_.push({camera_id:`demo-cam-${r}`,recorder_id:t,source_ref:String(r),channel:r,name:s.name.trim(),online:!0,enabled_in_arx:!0,error:null,streams:[Me(`${r}01`,"main",{svc:!1}),Me(`${r}02`,"sub",{resolution:"640x360",fps:20,bitrate_kbps:1024})]}),{change:{id:`demo-change-${++this.seq}`,status:"applied",kind:"channel_add",created_at:new Date().toISOString()},channel:{source_ref:String(r),name:s.name.trim(),online:!0},discovery:"queued"}}async removeChannel(t,s){const a=this.find(t);s.trim()!==a.name&&T(422,"confirm_required",_("השם אינו תואם.")),this.cameras_=this.cameras_.filter(i=>i.camera_id!==t)}}let dn=null;const Ie=()=>X()?rn:dn??=new ln,we="—",de={main:l("ראשי"),sub:l("משני"),third:l("שלישי"),other:l("נוסף")},fs={main:0,sub:1,third:2,other:3};function cn(e){const t=[];for(const s of e){const a={cameraKey:`${s.recorder_id}:${s.source_ref}`,recorderId:s.recorder_id,cameraId:s.camera_id,channel:s.channel,cameraName:s.name,online:s.online,enabledInArx:s.enabled_in_arx,error:s.error};s.streams.length||t.push({...a,key:`${a.cameraKey}:none`,stream:null});for(const i of s.streams)t.push({...a,key:`${a.cameraKey}:${i.stream_ref}`,stream:i})}return t}function je(e){return!e||!e.codec?we:e.codec_plus&&(e.codec==="H.264"||e.codec==="H.265")?`${e.codec}+`:e.codec}const ea=e=>e?.codec==="H.265";function ws(e){return e?.resolution?e.resolution.replace(/x/i,"×"):we}function ta(e){return e?e.fps_full?l("מלא"):e.fps===null||e.fps===void 0?we:String(Number.isInteger(e.fps)?e.fps:Number(e.fps.toFixed(2))):we}function sa(e){return e?.bitrate_kbps?`${e.bitrate_kbps} kbps`:we}function pn(e){return e?.svc===!0?l("פעיל"):e?.svc===!1?l("כבוי"):we}const aa={ok:l("מתנגן בדפדפן"),no:l("לא מתנגן בדפדפן"),unknown:l("לא ידוע")};function ia(e){return e==null?we:String(e)}const Jt={q:"",codec:"",role:"",svc:"",webrtc:""},ra=e=>!!(e.q.trim()||e.codec||e.role||e.svc||e.webrtc);function hn(e){const t=e.stream;return[e.cameraName,l("ערוץ {channel}",{channel:e.channel}),String(e.channel),t?de[t.role]:"",t?t.role:"",je(t),t?.codec_raw??"",t?.profile??"",ws(t),t?.resolution??"",t?.bitrate_mode??"",t?.stream_ref??"",t?.svc===!0?"svc":""].join(" ").toLowerCase()}function un(e,t){let s=t.toLowerCase();const a=[...s.matchAll(/ערוץ\s*(\d+)/g)].map(n=>Number(n[1]));if(s=s.replace(/ערוץ\s*\d+/g," "),a.length&&!a.includes(e.channel))return!1;const i=s.split(/\s+/).filter(Boolean);if(!i.length)return!0;const r=hn(e);return i.every(n=>r.includes(n))}function fn(e,t){return e.filter(s=>{const a=s.stream;if(!un(s,t.q))return!1;if(t.codec){const i=a?.codec==="H.264"?"h264":a?.codec==="H.265"?"h265":"other";if(!a||i!==t.codec)return!1}if(t.role){const i=a?.role==="main"||a?.role==="sub"?a.role:"other";if(!a||i!==t.role)return!1}if(t.svc){const i=a?.svc===!0?"on":a?.svc===!1?"off":"none";if(!a||i!==t.svc)return!1}return!(t.webrtc&&(!a||a.webrtc!==t.webrtc))})}const Xa={key:"channel",dir:"asc"},wn={no:0,unknown:1,ok:2};function na(e,t){const s=e.stream;switch(t){case"channel":return e.channel;case"camera":return e.cameraName;case"role":return s?fs[s.role]:null;case"codec":return s?.codec?je(s):null;case"svc":return s?.svc===!0?1:s?.svc===!1?0:null;case"resolution":{const a=/^(\d+)x(\d+)$/i.exec(s?.resolution??"");return a?Number(a[1])*Number(a[2]):null}case"fps":return s?s.fps_full?Number.MAX_SAFE_INTEGER:s.fps??null:null;case"bitrate":return s?.bitrate_kbps??null;case"gop":return s?.gop??null;case"webrtc":return s?wn[s.webrtc]??1:null}}function mn(e,t=Xa){const s=t.dir==="desc"?-1:1,a=new Intl.Collator("he",{numeric:!0,sensitivity:"base"}),i=(r,n)=>r.channel-n.channel||(r.stream?fs[r.stream.role]:9)-(n.stream?fs[n.stream.role]:9)||(r.stream?.stream_ref??"").localeCompare(n.stream?.stream_ref??"");return[...e].sort((r,n)=>{const c=na(r,t.key),f=na(n,t.key);if(c===null&&f===null)return i(r,n);if(c===null)return 1;if(f===null)return-1;const h=typeof c=="number"&&typeof f=="number"?c-f:a.compare(String(c),String(f));return h?h*s:i(r,n)})}function gn(e,t){return e.key===t?{key:t,dir:e.dir==="asc"?"desc":"asc"}:{key:t,dir:"asc"}}function bn(e){const t=new Set;let s=0,a=0;for(const i of e)t.add(i.cameraKey),i.stream&&(s++,i.stream.webrtc==="no"&&a++);return{cameras:t.size,streams:s,notWebrtc:a}}function vn(e,t){return t===0||e[t-1].cameraKey!==e[t].cameraKey}const x={codec:l("קידוד"),profile:l("פרופיל"),resolution:l("רזולוציה"),fps:"FPS",bitrate_mode:l("סוג קצב"),bitrate_kbps:l("קצב"),quality:l("איכות"),gop:"GOP",svc:"SVC",smart_codec:"Smart codec",b_frames:"B-frames"},lt={show:!1,enabled:!1,reason:""},K={read_only:l("השינוי אינו זמין"),not_supported:l("ה־NVR אינו תומך בשינוי הזרם הזה"),capabilities_unreadable:l("יכולות הזרם אינן ידועות"),proxied:l("ה־NVR אינו מאפשר לשנות את הזרם הזה"),offline:l("המצלמה אינה מקוונת"),stale:l("ה־NVR אינו זמין"),detail_error:l("ה־NVR אינו זמין"),no_options:l("יכולות הזרם אינן ידועות"),device_refused:l("ה־NVR אינו מעביר שינויים למצלמה הזו"),write_api_missing:l("ה־NVR אינו תומך בשינוי הגדרות זרם"),no_caps:l("יכולות הזרם אינן ידועות"),writes_disabled:l("כתיבה ל־NVR הזה כבויה")},Za=e=>e?K[e]??K.no_options:K.read_only;function $n(e,t,s,a){if(!s||!a.canWrite||!t.camera_id||e==="svc"&&s.svc===null||a.detail===null)return lt;if(a.stale)return{show:!0,enabled:!1,reason:K.stale};if(a.detail==="error")return{show:!0,enabled:!1,reason:K.detail_error};if(a.detail.stale)return{show:!0,enabled:!1,reason:K.stale};if(a.detail.can_write===!1)return lt;const i=a.detail.camera.streams.find(n=>n.stream_ref===s.stream_ref)??s;if(i.writable===!1)return{show:!0,enabled:!1,reason:Za(i.not_writable_reason)};if(i.writable!==!0)return lt;if(t.online===!1)return{show:!0,enabled:!1,reason:K.offline};const r=a.detail.options?.[s.stream_ref];return r?e==="svc"&&!r.svc?{show:!0,enabled:!1,reason:K.not_supported}:s.etag===null?{show:!0,enabled:!1,reason:K.stale}:{show:!0,enabled:!0,reason:""}:{show:!0,enabled:!1,reason:K.no_options}}function Re(e,t){return t==null||t===""?we:typeof t=="boolean"?t?l("פעיל"):l("כבוי"):e==="fps"?t==="full"||t===0?l("מלא"):String(t):e==="resolution"?String(t).replace(/x/i,"×"):e==="bitrate_kbps"?`${t} kbps`:String(t)}const ms=e=>e===1?l("שינוי אחד"):l("{n} שינויים",{n:e});function ei(e,t){return t==="fps"?e.fps_full?"full":e.fps:e[t]}function Cs(e,t,s){const a=Object.keys(s).filter(c=>s[c]!==void 0),i=a.length===1?a[0]:null,r=l("{camera} · {role}. השידור ייקטע לכמה שניות.",{camera:e,role:de[t.role]}),n=a.map(c=>({field:c,label:x[c],from:Re(c,ei(t,c)),to:Re(c,s[c])}));if(i==="svc"){const c=s.svc===!0;return{heading:c?l("להפעיל SVC?"):l("לכבות SVC?"),lead:r,count:ms(1),confirmLabel:c?l("הפעל"):l("כבה"),details:n}}return{heading:l("לשמור את השינויים?"),lead:r,count:ms(a.length),confirmLabel:l("שמור"),details:n}}const yn=e=>e.code==="source_unavailable"&&e.details?.outcome==="unknown",oa={stale:l("הערכים השתנו ב־NVR. נטען מחדש."),write_in_progress:l("שינוי אחר של הזרם הזה מתבצע. נסו שוב בעוד רגע."),batch_in_progress:l("מתבצע שינוי מרובה"),nvr_busy:l("ה־NVR עסוק. נסו שוב בעוד רגע."),nvr_no_effect:l("ה־NVR אישר את השינוי אבל לא שינה את ההגדרה."),nvr_diverged:l("ה־NVR שינה רק חלק מההגדרות. נטען מחדש."),nvr_not_supported:l("ה־NVR אינו תומך בשינוי הזה."),nvr_rejected:l("ה־NVR דחה את השינוי."),capabilities_unreadable:l("יכולות הזרם אינן ידועות, ולכן השינוי בוטל."),confirm_required:l("נדרש אישור."),value_not_allowed:l("הערך אינו נתמך במצלמה."),field_locked:l("השדה נעול כרגע."),field_not_supported:l("השדה אינו נתמך בזרם הזה."),not_rollbackable:l("אי אפשר לבטל את השינוי הזה."),forbidden:l("אין הרשאה לפעולה הזו."),source_unavailable:l("ה־NVR אינו זמין."),source_forbidden:l("ל־NVR אין הרשאה לשינוי הזה.")};function _n(e){return Hi(new z(e.status,{code:e.code,user_message:e.user_message??"",retryable:!1,correlation_id:"",details:e.details??{}}))[0]}function Pt(e){if(yn(e))return{text:l("הסטטוס נבדק"),reload:!0};const t=e.code==="stale"||e.code==="nvr_diverged"||e.code==="nvr_partially_restored";if(e.code==="value_not_allowed"&&typeof e.details?.codec=="string"&&e.user_message)return{text:e.user_message,reload:t};const s=e.code==="value_not_allowed"?_n(e):void 0;return s&&s in x?{text:`${x[s]}: ${oa.value_not_allowed}`,reload:t}:{text:oa[e.code]??(e.user_message||l("השינוי לא נשמר.")),reload:t}}const He=e=>e==null?"":String(e);function Ts(e){return{codec:He(e.codec),profile:He(e.profile),resolution:He(e.resolution),fps:e.fps_full?"full":He(e.fps),bitrate_mode:He(e.bitrate_mode),bitrate_kbps:He(e.bitrate_kbps),quality:He(e.quality),gop:He(e.gop),svc:e.svc,smart_codec:e.smart_codec}}const gs=e=>/^\d{1,7}$/.test(e.trim())?Number(e):null;function Vt(e,t){if(!e.smart_codec)return!1;const s=e.smart_codec_by_codec;return s&&t in s?!!s[t]:!0}function Ls(e,t,s){const a=s.codec||e.codec||"",i=n=>e.fields[n]?.supported!==!1,r=[];return i("codec")&&t.codec.length&&r.push("codec"),i("profile")&&(t.profile[a]??[]).length&&r.push("profile"),i("resolution")&&(t.resolution[a]??[]).length&&r.push("resolution"),i("fps")&&(t.fps.length||t.fps_full)&&r.push("fps"),i("bitrate_mode")&&t.bitrate_mode.length&&r.push("bitrate_mode"),i("bitrate_kbps")&&t.bitrate_kbps&&r.push("bitrate_kbps"),i("quality")&&t.quality.length&&r.push("quality"),i("gop")&&t.gop&&r.push("gop"),i("svc")&&t.svc&&e.svc!==null&&r.push("svc"),i("smart_codec")&&t.smart_codec&&e.smart_codec!==null&&(Vt(t,a)||e.smart_codec===!0)&&r.push("smart_codec"),r}function Ns(e,t,s,a){if(t.fields[e]?.editable===!1)return t.fields[e]?.locked_by??e;for(const[i,r]of Object.entries(s.locks))if(r?.includes(e)&&e!==i&&a[i]===!0)return i;return e==="quality"&&a.bitrate_mode!=="VBR"?"bitrate_mode":null}function Xt(e,t,s){const a=[],i=s.codec||e.codec||"",r=Ts(e);for(const n of Ls(e,t,s))if(!Ns(n,e,t,s)&&!(s.codec===r.codec&&n in r&&s[n]===r[n])&&!((n==="bitrate_kbps"||n==="gop")&&s[n]===r[n]&&s.bitrate_mode===r.bitrate_mode))switch(n){case"codec":t.codec.includes(s.codec)||a.push(n);break;case"profile":(t.profile[i]??[]).includes(s.profile)||a.push(n);break;case"resolution":(t.resolution[i]??[]).includes(s.resolution)||a.push(n);break;case"fps":(s.fps==="full"?!t.fps_full:!t.fps.includes(Number(s.fps)))&&a.push(n);break;case"bitrate_mode":t.bitrate_mode.includes(s.bitrate_mode)||a.push(n);break;case"bitrate_kbps":{const c=gs(s.bitrate_kbps);(c===null||c<t.bitrate_kbps.min||c>t.bitrate_kbps.max)&&a.push(n);break}case"quality":t.quality.includes(Number(s.quality))||a.push(n);break;case"gop":{const c=gs(s.gop);(c===null||c<t.gop.min||c>t.gop.max)&&a.push(n);break}case"smart_codec":s.smart_codec===!0&&!Vt(t,i)&&a.push(n);break}return a}function la(e,t,s){const a={},i=Ts(e);for(const r of Ls(e,t,s))if(!Ns(r,e,t,s))switch(r){case"codec":case"profile":case"resolution":case"bitrate_mode":s[r]&&s[r]!==i[r]&&(a[r]=s[r]);break;case"fps":s.fps&&s.fps!==i.fps&&(a.fps=s.fps==="full"?"full":Number(s.fps));break;case"bitrate_kbps":case"quality":case"gop":{const n=gs(s[r]);n!==null&&s[r]!==i[r]&&(a[r]=n);break}case"svc":case"smart_codec":s[r]!==null&&s[r]!==i[r]&&(a[r]=s[r]);break}return a}function xn(e,t){const s=e.codec,a={...e};return(t.profile[s]??[]).includes(a.profile)||(a.profile=""),(t.resolution[s]??[]).includes(a.resolution)||(a.resolution=""),a.smart_codec===!0&&!Vt(t,s)&&(a.smart_codec=!1),a}function ti(e){let t=e.fields;if(t==null)try{t=e.fields_json?JSON.parse(e.fields_json):null}catch{t=null}return t&&typeof t=="object"&&!Array.isArray(t)?t:null}const kn=e=>e.unconfirmed===!0?"unconfirmed":e.not_restored===!0?"not_restored":void 0;function zn(e){const t=ti(e);if(!t)return[];const s=[];for(const[a,i]of Object.entries(t))if(Array.isArray(i)&&i.length===2)s.push({field:a,from:Re(a,i[0]),to:Re(a,i[1])});else if(i&&typeof i=="object"&&"to"in i){const r=i,n=kn(r);s.push({field:a,from:Re(a,r.from),to:Re(a,r.to),...n?{mark:n}:{}})}return s}const da=e=>typeof e.partially_restored=="boolean"?e.partially_restored:e.error==="partially_restored"&&(e.status==="applied"||e.status==="diverged");function si(e){const t=new Map;for(const[s,a]of Object.entries(ti(e)??{}))Array.isArray(a)&&a.length===2?t.set(s,{before:a[0],unconfirmed:!1}):a&&typeof a=="object"&&a.unconfirmed===!0&&t.set(s,{before:a.from,unconfirmed:!0});return t}function Ms(e,t){const s=si(e),a=s.get("bitrate_mode")?.before==="CBR",i={};for(const[r,{before:n}]of s)n==null||r==="b_frames"||!(r in x)||t.fields?.[r]?.supported===!1&&!(r==="bitrate_kbps"&&a)||String(ei(t,r))!==String(n)&&(i[r]=n);return i}function ai(e,t,s){const a=Ms(s,t),i=si(s),r=Cs(e,t,a),n=r.details.map(f=>i.get(f.field)?.unconfirmed?{...f,mark:"unconfirmed"}:f),c=n.some(f=>f.mark==="unconfirmed");return{...r,heading:l("להחזיר את הערכים הנותרים?"),confirmLabel:l("החזר"),details:n,expanded:!0,focusCancel:!0,warning:c?l('הערכים המסומנים השתנו בזמן כתיבה שתוצאתה לא ברורה, וייתכן שמנהל אחר הגדיר אותם. החזירו רק אם הם אינם של מישהו אחר; אחרת בחרו "השארה כפי שהוא".'):void 0}}function Sn(e,t,s){return{...ai(e,t,s),heading:l("להשאיר את הזרם כפי שהוא?"),confirmLabel:l("השאר"),lead:l("{camera} · {role}. השינוי ייסגר בלי לכתוב דבר ל־NVR; הערכים הנוכחיים נשארים.",{camera:e,role:de[t.role]}),warning:void 0}}const Rn=(e,t)=>e.etag?{if_match:e.etag,fields:Ms(t,e)}:null,At=e=>x[e]??e,On=e=>Object.keys(e??{}).map(At),ii=e=>l("השינוי בוטל חלקית - {fields} לא הוחזרו",{fields:e.join(", ")}),En={pending:l("בתהליך"),applied:l("נשמר"),unchanged:l("ללא שינוי"),no_effect:l("לא נקלט"),refused:l("נדחה"),failed:l("נכשל"),diverged:l("נשמר חלקית"),rolled_back:l("בוטל"),unknown:l("לא ידוע · לבדוק במקום"),closed_partial:l("בוטל חלקית · הושאר כפי שהוא")};function ca(e,t,s=5){return e.filter(a=>a.kind==="stream_encoding"&&a.stream_ref===t).sort((a,i)=>a.created_at<i.created_at?1:a.created_at>i.created_at?-1:0).slice(0,s)}function Cn(e){const t=e[0];return t&&(t.status==="applied"||t.status==="diverged")?t:null}function Tn(e,t){return e instanceof z?{status:e.status,code:e.code,user_message:e.body.user_message,details:e.body.details??{}}:t?{status:0,code:"source_unavailable",details:{outcome:"unknown"}}:{status:0,code:"network",user_message:l("אין חיבור לשרת.")}}function It(e,t){const s=Tn(e,t),a=s.code==="stale"&&s.details?.stream&&typeof s.details.stream=="object"?s.details.stream:null;return{ok:!1,line:Pt(s),code:s.code,stream:a}}async function ri(e,t,s){if(t.etag===null)return It(new z(409,{code:"stale",user_message:"",retryable:!1,correlation_id:"",details:{}}),!1);try{const a=await Ie().writeStream(e,t.stream_ref,{if_match:t.etag,confirm:!0,changes:s});return{ok:!0,stream:a.stream,change:a.change,rebootRequired:a.reboot_required,kind:"write",unchanged:a.change===null}}catch(a){return It(a,!0)}}async function ni(e,t){try{const s=await Ie().undo(e,t),a=On(s.not_restored);return{ok:!0,stream:s.stream,change:s.change,rebootRequired:s.reboot_required,kind:"undo",unchanged:s.written===!1,...a.length?{notRestored:a}:{}}}catch(s){return It(s,!0)}}async function Ln(e){try{return{ok:!0,stream:null,change:(await Ie().leave(e)).change,rebootRequired:!1,kind:"leave",unchanged:!0}}catch(t){return It(t,!1)}}var Nn=Object.defineProperty,Mn=Object.getOwnPropertyDescriptor,ie=(e,t,s,a)=>{for(var i=a>1?void 0:a?Mn(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&Nn(t,s,i),i};const ze={gone:l("הזרם אינו זמין כרגע. סגרו את החלונית ופתחו שוב."),loading:l("טוען את האפשרויות של הקידוד. נסו שוב בעוד רגע."),no_options:l("יכולות הזרם אינן ידועות, ולכן אי אפשר לשמור."),invalid:l("יש לבחור ערך תקין"),nothing:l("אין שינויים לשמירה."),failed:l("השינוי לא נשמר. נסו שוב.")},Pn={unconfirmed:l("לא אושר שזה שלנו"),not_restored:l("לא הוחזר")};let W=class extends I{constructor(){super(...arguments),this.open=!1,this.camera=null,this.stream=null,this.options=null,this.draft=null,this.opts=null,this.optsCodec="",this.loading=!1,this.confirm=null,this.busy=!1,this.line="",this.history=null,this.partials=[],this.pending=null,this.pendingRemaining=null,this.pendingLeave=null,this.hseq=0,this.oseq=0,this.key="",this.save=()=>{try{const e=this.stream,t=this.opts;if(!e||!this.draft||!this.camera?.camera_id)return void(this.line=ze.gone);if(this.loading)return void(this.line=ze.loading);if(!t||!this.optsFit)return void(this.line=ze.no_options);const s=Xt(e,t,this.draft);if(s.length)return void(this.line=`${ze.invalid}: ${s.map(i=>x[i]).join(", ")}`);const a=la(e,t,this.draft);if(!Object.keys(a).length)return void(this.line=ze.nothing);this.line="",this.pending=a,this.confirm=Cs(this.camera.name,e,a)}catch(e){console.error("nvr editor: save failed",e),this.pending=null,this.confirm=null,this.line=ze.failed}},this.close=()=>this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}willUpdate(e){const t=this.stream,s=this.open&&t&&this.camera?`${this.camera.camera_id}:${t.stream_ref}:${t.etag}`:"";if(s!==this.key){const a=!this.key&&!!s;this.key=s,s&&t&&(this.draft=Ts(t),this.opts=this.options,this.optsCodec=t.codec??"",this.oseq++,this.loading=!1,a&&(this.line="",this.history=null,this.partials=[]),this.loadHistory())}else e.has("options")&&this.draft&&t&&this.draft.codec===(t.codec??"")&&(this.opts=this.options,this.optsCodec=t.codec??"")}get optsFit(){return!!this.opts&&!!this.draft&&!this.loading&&this.optsCodec===this.draft.codec}updated(){const e=this.draft;if(e)for(const t of this.renderRoot.querySelectorAll("select[data-f]")){const s=String(e[t.dataset.f]??"");t.value!==s&&(t.value=s)}}async loadHistory(){const e=this.camera,t=this.stream;if(!e?.camera_id||!t)return;const s=++this.hseq,[a,i]=await Promise.allSettled([Ie().changes(e.camera_id,30),Ie().partials(e.camera_id)]);s===this.hseq&&(this.history=a.status==="fulfilled"?ca(a.value.changes,t.stream_ref,5):[],this.partials=i.status==="fulfilled"?ca(i.value.changes,t.stream_ref,50).filter(da):[])}set(e,t){this.draft&&(this.draft={...this.draft,[e]:t},this.line="")}async onCodec(e){const t=this.camera,s=this.stream;if(!this.draft||!t?.camera_id||!s){this.line=ze.gone;return}this.set("codec",e);const a=++this.oseq;this.loading=!0;try{const i=await Ie().options(t.camera_id,s.stream_ref,e);if(a!==this.oseq||!this.draft)return;if(!i){this.line=Pt({status:503,code:"capabilities_unreadable"}).text;return}this.opts=i,this.optsCodec=e,this.draft=xn(this.draft,i)}catch(i){if(a!==this.oseq)return;this.line=Pt({status:i.status??0,code:i.code??"network",user_message:i.message}).text}finally{a===this.oseq&&(this.loading=!1)}}async confirmed(){const e=this.camera,t=this.stream,s=this.pending,a=this.pendingRemaining,i=this.pendingLeave;if(this.cancelled(),a)return void await this.undo(a.id,a.binding);if(i)return void await this.leave(i);if(!e?.camera_id||!t||!s){this.line=ze.gone;return}this.busy=!0,this.line="";try{const r=await ri(e.camera_id,t,s);this.result(r)}catch(r){console.error("nvr editor: write failed",r),this.line=ze.failed}finally{this.busy=!1}}cancelled(){this.confirm=null,this.pending=null,this.pendingRemaining=null,this.pendingLeave=null}async undo(e,t){this.busy=!0,this.line="";const s=await ni(e,t);this.busy=!1,this.result(s)}async leave(e){this.busy=!0,this.line="";const t=await Ln(e);this.busy=!1,this.result(t)}askRemaining(e){const t=this.stream;if(!t||!this.camera)return;const s=Rn(t,e);if(!s)return void(this.line=ze.gone);if(!Object.keys(s.fields).length)return void this.undo(e.id);this.cancelled(),this.pendingRemaining={id:e.id,binding:s},this.confirm=ai(this.camera.name,t,e)}askLeave(e){const t=this.stream;!t||!this.camera||(this.cancelled(),this.pendingLeave=e.id,this.confirm=Sn(this.camera.name,t,e))}result(e){e.ok||(this.line=e.line.text),this.dispatchEvent(new CustomEvent("written",{detail:{result:e},bubbles:!0,composed:!0}))}select(e,t,s,a,i,r){const n=this.draft,c=String(n[e]??"");return o`<label class="f ${i?"bad":""}" data-field=${e}>
      <span class="l">${t}</span>
      <select data-f=${e} aria-label=${t} title=${a??""} ?disabled=${!!a||this.busy} @change=${f=>e==="codec"?void this.onCodec(f.target.value):this.set(e,f.target.value)}>
        ${c===""||!s.includes(c)?o`<option value="" selected disabled>—</option>`:d}
        ${s.map(f=>o`<option value=${f} ?selected=${f===c}>${r?r(f):f}</option>`)}
      </select>
    </label>`}number(e,t,s,a,i,r){const n=this.draft;return o`<label class="f ${r?"bad":""}" data-field=${e}>
      <span class="l">${t}</span>
      <input type="number" inputmode="numeric" min=${s} max=${a} step="1" aria-label=${t} title=${i??""} .value=${n[e]} ?disabled=${!!i||this.busy} @input=${c=>this.set(e,c.target.value)} />
    </label>`}toggle(e,t,s){const a=this.draft;return o`<div class="f sw" data-field=${e}>
      <span class="l">${t}</span>
      <sw-toggle label=${t} labelHidden .checked=${a[e]===!0} ?disabled=${!!s||this.busy} title=${s??""} data-editor-toggle=${e}
        @change=${i=>this.set(e,i.detail.checked)}></sw-toggle>
    </div>`}fields(){const e=this.stream,t=this.opts,s=this.draft,a=new Set(Xt(e,t,s)),i=s.codec||e.codec||"",r=n=>Ns(n,e,t,s)?l("{field} נעול",{field:x[n]}):null;return Ls(e,t,s).map(n=>{switch(n){case"codec":return this.select(n,x[n],t.codec,r(n),a.has(n));case"profile":return this.select(n,x[n],t.profile[i]??[],r(n),a.has(n));case"resolution":return this.select(n,x[n],t.resolution[i]??[],r(n),a.has(n),c=>c.replace(/x/i,"×"));case"fps":return this.select(n,x[n],[...t.fps_full?["full"]:[],...t.fps.map(String)],r(n),a.has(n),c=>c==="full"?l("מלא"):c);case"bitrate_mode":return this.select(n,x[n],t.bitrate_mode,r(n),a.has(n));case"quality":return this.select(n,x[n],t.quality.map(String),r(n),a.has(n));case"bitrate_kbps":return this.number(n,x[n],t.bitrate_kbps.min,t.bitrate_kbps.max,r(n),a.has(n));case"gop":return this.number(n,x[n],t.gop.min,t.gop.max,r(n),a.has(n));case"svc":case"smart_codec":return this.toggle(n,x[n],r(n));default:return d}})}when(e){const t=new Date(e);return Number.isNaN(t.getTime())?"":Os(t)}renderPartials(){const e=this.stream;return!this.partials.length||!e?d:o`${this.partials.map(t=>{const s=Object.keys(Ms(t,e)).map(At);return o`<div class="partial" role="group" aria-label=${l("בוטל חלקית")} data-nvr-partial=${t.id}>
        <p>${s.length?l("השינוי מ־{when} בוטל חלקית: {fields} עדיין לא הוחזרו.",{when:this.when(t.created_at),fields:s.join(", ")}):l("השינוי מ־{when} בוטל חלקית.",{when:this.when(t.created_at)})}</p>
        <div class="acts">
          <sw-button size="sm" data-nvr-restore-remaining ?disabled=${this.busy} @click=${()=>this.askRemaining(t)}>${l("החזרת הערכים הנותרים")}</sw-button>
          <sw-button size="sm" variant="ghost" data-nvr-leave-as-is ?disabled=${this.busy} @click=${()=>this.askLeave(t)}>${l("השארה כפי שהוא")}</sw-button>
        </div>
      </div>`})}`}renderHistory(){const e=this.history;if(!e||!e.length)return d;const t=Cn(e);return o`<details class="history" data-nvr-history>
      <summary>${l("שינויים אחרונים")}</summary>
      <ol>${e.map(s=>o`<li data-change=${s.id} data-status=${s.status}>
          <span class="when">${this.when(s.created_at)} · ${da(s)?l("בוטל חלקית"):En[s.status]??s.status}</span>
          <span class="what">${zn(s).map(a=>o`<span data-mark=${a.mark??d}>${At(a.field)} <bdi>${a.from}</bdi> ${Rs()} <bdi>${a.to}</bdi>${a.mark?o` <span class="mark">${Pn[a.mark]}</span>`:d}</span>`)}</span>
          ${t&&t.id===s.id?o`<sw-button size="sm" data-nvr-undo-change ?disabled=${this.busy} @click=${()=>void this.undo(s.id)}>${l("בטל")}</sw-button>`:d}
        </li>`)}</ol>
    </details>`}render(){const e=this.stream,t=this.camera,s=this.open&&!!e&&!!t&&!!this.draft&&!!this.opts,a=s?la(e,this.opts,this.draft):{},i=Object.keys(a).length>0,r=s?Xt(e,this.opts,this.draft).length===0:!1;return o`<sw-drawer modal ?open=${this.open} heading=${t?.name??""} subheading=${e?`${de[e.role]}`:""} data-nvr-editor @close=${n=>{n.stopPropagation(),this.close()}}>
      ${s?o`<form @submit=${n=>n.preventDefault()} data-nvr-editor-form aria-busy=${this.busy}>${this.fields()}</form>
            ${this.line?o`<p class="line" role="status" data-nvr-editor-line>${this.line}</p>`:d}
            ${this.renderPartials()}
            ${this.renderHistory()}
            <sw-button slot="footer" variant="ghost" data-nvr-editor-cancel @click=${this.close}>${l("ביטול")}</sw-button>
            <sw-button slot="footer" variant="primary" data-nvr-editor-save ?disabled=${!i||!r||this.busy||!this.optsFit} @click=${this.save}>${l("שמור")}</sw-button>`:d}
      <nvr-confirm .model=${this.confirm} @confirm=${()=>void this.confirmed()} @cancel=${()=>this.cancelled()}></nvr-confirm>
    </sw-drawer>`}};W.styles=N`
    :host {
      display: contents;
      --r5-drawer-ms: var(--sw-spring-drawer-ms);
    }
    /* R5-LIVE-297 (emil-design-eng: a panel lands in 200-400 ms): the Arx skins' drawer travel is 630 ms, long for a form opened
       from a table row; this drawer clamps it to 380 ms and keeps every faster skin's own value */
    sw-drawer {
      --sw-spring-drawer-ms: clamp(200ms, var(--r5-drawer-ms), 380ms);
    }
    form {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    @media (max-width: 480px) {
      form {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .f {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-inline-size: 0;
    }
    .f.sw {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      min-block-size: 44px;
      padding: 0 2px;
    }
    .f > span.l,
    .f.sw > span.l {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-medium);
    }
    .f.sw > span.l {
      font-size: var(--sw-fs-sm);
    }
    select,
    input {
      inline-size: 100%;
      box-sizing: border-box;
      min-block-size: 44px;
      padding: 5px 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      direction: ltr;
      text-align: start;
      font-variant-numeric: tabular-nums;
    }
    select:focus,
    input:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    select:disabled,
    input:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .bad select,
    .bad input {
      border-color: var(--sw-danger);
    }
    sw-toggle {
      padding: 10px 1px;
    }
    .line {
      margin: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      background: var(--sw-surface-2);
      border-radius: var(--sw-r-sm);
      padding: 8px 10px;
    }
    details.history {
      border-block-start: 1px solid var(--sw-border);
      padding-block-start: 8px;
      font-size: var(--sw-fs-sm);
    }
    details.history summary {
      cursor: pointer;
      color: var(--sw-text-2);
      min-block-size: 36px;
      display: flex;
      align-items: center;
    }
    details.history summary:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 2px;
      border-radius: var(--sw-r-2xs);
    }
    ol {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 8px;
    }
    ol li {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 2px 8px;
      align-items: center;
      padding-block: 4px;
      border-block-end: 1px solid var(--sw-border);
    }
    ol li:last-child {
      border-block-end: 0;
    }
    .when {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      font-variant-numeric: tabular-nums;
    }
    .what {
      grid-column: 1;
      display: flex;
      flex-wrap: wrap;
      gap: 2px 10px;
    }
    li sw-button {
      grid-column: 2;
      grid-row: 1 / span 2;
    }
    /* re-review R5: the pinned line of a partially restored change, above the change log */
    .partial {
      display: grid;
      gap: 8px;
      padding: 10px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-sm);
    }
    .partial p {
      margin: 0;
    }
    .partial .acts {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .mark {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    bdi {
      direction: ltr;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
    }
    .muted {
      color: var(--sw-text-3);
    }
    /* R5-LIVE-297 (the HOMEFABLE tiers inside the stream editor): each setting is a WELL (surface-2, rounded) with its label 12.5 px
       semibold in the heading ink over a control that sits a tier up (surface, first shadow, 14 px semibold value); the two switches
       are the same wells, so the drawer reads as ten equal blocks instead of floating labels; the history rows are wells too */
    form {
      gap: 8px;
    }
    .f {
      gap: 7px;
      padding: 10px 12px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
    }
    .f.sw {
      padding: 4px 12px;
      min-block-size: 56px;
    }
    .f > span.l,
    .f.sw > span.l {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    .f.sw > span.l {
      font-size: var(--sw-fs-md);
    }
    select,
    input {
      border-color: var(--sw-border);
      box-shadow: var(--sw-shadow-1);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    .bad {
      background: var(--sw-danger-soft);
    }
    .line {
      font-size: var(--sw-fs-md);
      border-radius: var(--sw-r-md);
      padding: 10px 12px;
    }
    ol li {
      padding: 8px 12px;
      border-block-end: 0;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
    }
    details.history summary {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    /* R5-LIVE-297 Fable pass: the wells breathe (12 / 14 px), the label 13 px / 700, the control a 46 px key with a 15 px / 700 value;
       the switch wells show their word at 15 px / 700 */
    form {
      gap: 10px;
    }
    .f {
      gap: 8px;
      padding: 12px 14px 14px;
      border-radius: var(--sw-r-lg);
    }
    .f > span.l,
    .f.sw > span.l {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
    }
    .f.sw > span.l {
      font-size: var(--sw-fs-lg);
    }
    .f.sw {
      padding: 6px 14px;
      min-block-size: 60px;
    }
    select,
    input {
      min-block-size: 46px;
      border-color: transparent;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold);
      border-radius: var(--sw-r-md);
    }
    select:focus,
    input:focus {
      border-color: var(--sw-accent);
    }
    .bad select,
    .bad input {
      border-color: var(--sw-danger);
    }
  `;ie([R({type:Boolean})],W.prototype,"open",2);ie([R({attribute:!1})],W.prototype,"camera",2);ie([R({attribute:!1})],W.prototype,"stream",2);ie([R({attribute:!1})],W.prototype,"options",2);ie([p()],W.prototype,"draft",2);ie([p()],W.prototype,"opts",2);ie([p()],W.prototype,"optsCodec",2);ie([p()],W.prototype,"loading",2);ie([p()],W.prototype,"confirm",2);ie([p()],W.prototype,"busy",2);ie([p()],W.prototype,"line",2);ie([p()],W.prototype,"history",2);ie([p()],W.prototype,"partials",2);W=ie([M("nvr-camera-editor")],W);var An=Object.defineProperty,In=Object.getOwnPropertyDescriptor,Xe=(e,t,s,a)=>{for(var i=a>1?void 0:a?In(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&An(t,s,i),i};let De=class extends I{constructor(){super(...arguments),this.message="",this.actionLabel="",this.linkLabel="",this.linkHref="",this.duration=1e4,this.busy=!1,this.clock=new _r(this,{onExpire:()=>this.dispatchEvent(new CustomEvent("dismiss",{bubbles:!0,composed:!0}))})}arm(){this.clock.clear(),this.message&&this.clock.show(this.message,{ms:this.duration>0?this.duration:0})}updated(e){(e.has("message")||e.has("duration"))&&this.arm(),this.message&&ji(this)}render(){return this.message?o`<div class="toast" role="status" aria-live="polite" data-nvr-toast>
      <span data-nvr-toast-text>${this.message}</span>
      ${this.actionLabel?o`<button type="button" data-nvr-undo ?disabled=${this.busy} @click=${()=>this.dispatchEvent(new CustomEvent("undo",{bubbles:!0,composed:!0}))}>${this.actionLabel}</button>`:d}
      ${this.linkLabel&&this.linkHref?o`<a href=${this.linkHref} data-nvr-toast-link>${this.linkLabel}</a>`:d}
      <button type="button" class="x" aria-label=${l("סגור")} data-nvr-toast-close @click=${()=>this.dispatchEvent(new CustomEvent("dismiss",{bubbles:!0,composed:!0}))}>✕</button>
    </div>`:d}};De.styles=[Vi,N`
    :host {
      position: fixed;
      inset-block-end: calc(var(--sw-bottomnav-h) + 16px);
      inset-inline: 0;
      margin-inline: auto;
      inline-size: max-content;
      max-inline-size: calc(100vw - 32px);
      z-index: var(--sw-z-toast);
      display: block;
    }
    .toast {
      display: flex;
      gap: 12px;
      align-items: center;
      padding: 6px 8px 6px 14px;
      background: var(--sw-toast-bg);
      color: var(--sw-toast-text);
      border-radius: var(--sw-r-md);
      box-shadow: var(--sw-shadow-3);
      font-size: var(--sw-fs-sm);
      min-block-size: 44px;
    }
    button,
    a {
      border: 0;
      background: transparent;
      color: var(--sw-toast-action);
      font: inherit;
      font-weight: var(--sw-fw-semibold);
      cursor: pointer;
      padding: 0 10px;
      min-block-size: 44px;
      min-inline-size: 44px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      text-decoration: none;
      border-radius: var(--sw-r-sm);
    }
    button:focus-visible,
    a:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: -2px;
    }
    button[disabled] {
      opacity: 0.6;
      cursor: default;
    }
    .x {
      color: inherit;
      opacity: 0.8;
      font-size: var(--sw-fs-lg);
    }
  `];Xe([R()],De.prototype,"message",2);Xe([R()],De.prototype,"actionLabel",2);Xe([R()],De.prototype,"linkLabel",2);Xe([R()],De.prototype,"linkHref",2);Xe([R({type:Number})],De.prototype,"duration",2);Xe([R({type:Boolean})],De.prototype,"busy",2);De=Xe([M("nvr-undo-toast")],De);const Et=encodeURIComponent;function bs(e){if(!e||typeof e!="object")return null;const t=e;if(typeof t.batch_id=="string")return t;if(t.batch&&typeof t.batch=="object")return bs(t.batch);if(Array.isArray(t.batches)){const s=t.batches.filter(a=>!!a&&typeof a=="object"&&typeof a.batch_id=="string");return s.find(a=>a.state==="running")??s[0]??null}return null}const Dn=500;function Ve(e){return{...e,rollback_of:e.rollback_of??e.source_batch_id??null}}async function qn(e){let t=null;const s=[];let a=0;for(let i=0;i<400;i++){const r=await P(`nvr/stream-batches/${Et(e)}?offset=${a}&limit=${Dn}`);if(t??=r,s.push(...r.items??[]),r.next_offset===null||r.next_offset===void 0||r.next_offset<=a)break;a=r.next_offset}return Ve({...t,items:s})}const Fn={start:async e=>Ve(await E("nvr/stream-batches",e)),get:e=>qn(e),active:async()=>{const e=bs(await P("nvr/stream-batches?active=1"));return e?Ve(e):null},stop:async e=>{const t=bs(await E(`nvr/stream-batches/${Et(e)}/stop`,{}));return t?Ve(t):null},undo:async e=>Ve(await E(`nvr/stream-batches/${Et(e)}/rollback`,{confirm:!0})),previewEncoding:e=>E("nvr/encoding-batches/preview",e),startEncoding:async e=>Ve(await E("nvr/encoding-batches",e)),recheck:async e=>Ve(await E(`nvr/stream-batches/${Et(e)}/verify`,{})),recent:async()=>((await P("nvr/stream-batches"))?.batches??[]).filter(t=>!!t&&typeof t.batch_id=="string").map(Ve)},oe=()=>Fn,Ct={confirmed:l("המצלמה אישרה"),nvr_accepted:l("המקליט קיבל"),still_old:l("עדיין בקידוד הקודם"),restart_needed:l("צריך אתחול"),failed:l("נכשל"),unchanged:l("כבר מוגדר")},Hn={confirmed:"ok",nvr_accepted:"info",still_old:"warn",restart_needed:"warn",failed:"bad",unchanged:"muted"},Vn=["still_old","restart_needed","failed"],oi=e=>typeof e=="string"&&e in Ct;function jn(e){if(!e||!oi(e.outcome))return"";if(e.label)return e.label;switch(e.outcome){case"confirmed":return e.expected?l("המצלמה אישרה ({expected})",{expected:e.expected}):Ct.confirmed;case"still_old":return e.media_codec?l("עדיין {media_codec}",{media_codec:e.media_codec}):Ct.still_old;case"failed":return l("נכשל: {reason}",{reason:e.reason??l("השינוי לא בוצע")});default:return Ct[e.outcome]}}const Bn=e=>e&&oi(e.outcome)?Hn[e.outcome]:"muted",Un=l("אם ה־NVR מסרב לשנות מצלמה"),Kn=[{id:"skip",label:l("לדלג ולהמשיך")},{id:"stop",label:l("לעצור את כל שינוי הקידוד")}],Wn={skip:l("המצלמה נשארת כמו שהיא ונרשמת בדוח, ושינוי הקידוד במקליט ממשיך לשאר המצלמות."),stop:l("שינוי הקידוד במקליט נעצר במצלמה הראשונה שה־NVR מסרב לשנות; מה שכבר השתנה נשאר, ואפשר להחזיר אותו.")},pa=(e,t="skip")=>e==="skip"||e==="stop"?e:t,ha=l("בסוף תוצג בדיקה של מה שכל מצלמה שולחת בפועל.");function Qn(e){return e==="skip"?l("השידור של כל מצלמה ייקטע לכמה שניות. השינוי יתבצע מצלמה אחרי מצלמה; מצלמה שה־NVR מסרב לשנות תדולג ושינוי הקידוד ימשיך. {VERIFY_NOTE}",{VERIFY_NOTE:ha}):l("השידור של כל מצלמה ייקטע לכמה שניות. השינוי יתבצע מצלמה אחרי מצלמה ויעצור בשגיאה הראשונה. {VERIFY_NOTE}",{VERIFY_NOTE:ha})}function Gn(e){return l("השידור של כל מצלמה ייקטע לכמה שניות. ההחזרה תתבצע מצלמה אחרי מצלמה; מצלמה שה־NVR מסרב להחזיר תדולג, ואפשר לנסות אותה שוב.")}const ua=e=>e?.state==="running"||e?.state==="pending",fe=e=>typeof e=="number"&&e>0?e:0,vs=e=>e.filter(Boolean).join(" · "),Qe=e=>e===1?l("זרם אחד"):l("{k} זרמים",{k:e});function Yn(e){if(!e||e.state==="none")return"";if(e.state==="pending")return l("הבדיקה תתחיל בסיום השינוי.");if(e.state==="running")return l("בודק מה כל מצלמה שולחת בפועל…");const t=e.counts??{},s=vs([fe(t.confirmed)>0&&l("המצלמה אישרה: {streams}",{streams:Qe(fe(t.confirmed))}),fe(t.nvr_accepted)>0&&l("המקליט קיבל (לא נבדק במצלמה): {streams}",{streams:Qe(fe(t.nvr_accepted))}),fe(t.still_old)>0&&l("עדיין בקידוד הקודם: {streams}",{streams:Qe(fe(t.still_old))}),fe(t.restart_needed)>0&&l("צריך אתחול: {streams}",{streams:Qe(fe(t.restart_needed))}),fe(t.failed)>0&&l("נכשל: {streams}",{streams:Qe(fe(t.failed))}),(e.skipped?.length??0)>0&&l("דולגו: {streams}",{streams:Qe(e.skipped.length)}),fe(t.unchanged)>0&&l("כבר מוגדר: {streams}",{streams:Qe(fe(t.unchanged))})]);return e.state==="interrupted"?vs([l("הבדיקה נקטעה; אפשר לבדוק שוב"),s]):s||l("אין זרמים בדוח.")}function pt(e,t){const s=e.items??[];return t==="worklist"?s.filter(a=>!!a.verify&&Vn.includes(a.verify.outcome)):t==="skipped"?s.filter(a=>a.skipped===!0):s}function Jn(e){const t=pt(e,"all").length,s=pt(e,"worklist").length,a=pt(e,"skipped").length;return[{id:"all",label:l("כל הזרמים"),count:t},{id:"worklist",label:l("מצלמות שלא השתנו"),count:s},{id:"skipped",label:l("דולגו"),count:a}].filter(i=>i.id!=="skipped"||i.count>0)}function Xn(e){return e.kind==="rollback"?l("דוח בדיקה · החזרה לערכים הקודמים"):l("דוח בדיקה · שינוי קידוד")}function Zn(e){switch(e.code){case"verify_too_soon":return l("בדיקה חוזרת אפשרית בעוד כמה שניות.");case"verify_in_progress":return l("הבדיקה עדיין מתבצעת.");case"nothing_to_verify":return l("אין מצלמות לבדיקה חוזרת.");case"verify_not_available":return l("בדיקה חוזרת קיימת רק לשינוי קידוד.");case"network":return l("אין חיבור לשרת.");default:return e.status===403?l("אין הרשאה לפעולה הזו."):e.user_message||l("הבדיקה לא התחילה.")}}const fa=l("בדיקה חוזרת קוראת בלבד: רשימת הזרמים מה־NVR ומה שהמצלמות שולחות. שום הגדרה לא משתנה.");function eo(e){return e.filter(t=>t.mode==="encoding").sort((t,s)=>String(s.created_at??"").localeCompare(String(t.created_at??"")))}function li(e){if(!e)return"";const t=new Date(e);if(Number.isNaN(t.getTime()))return"";const s=a=>String(a).padStart(2,"0");return`${s(t.getDate())}.${s(t.getMonth()+1)} ${s(t.getHours())}:${s(t.getMinutes())}`}function to(e){const t=e.role_settings,s=e.kind==="rollback"?l("החזרה לערכים הקודמים"):t?.main?.codec&&t?.sub?.codec?l("ראשי {main} · משני {sub}",{main:t.main.codec,sub:t.sub.codec}):e.settings?.codec?l("שינוי הקידוד ל־{codec}",{codec:e.settings.codec}):l("שינוי קידוד");return vs([s,li(e.created_at)])}function so(e,t){const s=i=>i.find(r=>r.role==="main")??null;return(t&&t!=="error"?s(t.camera.streams):null)??s(e.streams)}function ao(e,t,s){if(s)return[];const a=[];for(const i of e){if(!i.camera_id||i.online===!1)continue;const r=t.get(i.camera_id);if(r==="error"||r&&r.can_write===!1)continue;const n=so(i,r);!n||n.codec!=="H.264"||n.svc!==!0||n.writable===!1||!n.etag||r&&r.options&&r.options[n.stream_ref]===null||a.push({cameraId:i.camera_id,recorderId:i.recorder_id,name:i.name,channel:i.channel,streamRef:n.stream_ref,etag:n.etag})}return a.sort((i,r)=>i.channel-r.channel||i.name.localeCompare(r.name,"he"))}function io(e,t){let s=t.trim().toLowerCase();if(!s)return e;const a=[...s.matchAll(/ערוץ\s*(\d+)/g)].map(r=>Number(r[1]));s=s.replace(/ערוץ\s*\d+/g," ");const i=s.split(/\s+/).filter(Boolean);return e.filter(r=>{if(a.length&&!a.includes(r.channel))return!1;const n=`${r.name} ${r.channel}`.toLowerCase();return i.every(c=>n.includes(c))})}function ro(e,t){const s=new Set(e);for(const a of t)s.add(a.cameraId);return s}function no(e){return new Set(e?[e]:[])}function oo(e,t,s){if(t===s)return new Set(e);const a=new Set(e);return a.has(t)?a.delete(t):a.add(t),a}const Zt=2,zt=(e,t)=>e.filter(s=>t.has(s.cameraId));function lo(e,t,s,a,i=5){const r=s*a;if(s<=0)return{start:0,end:0,top:0,total:0};const n=Math.max(0,Math.floor(e/a)),c=Math.min(s,Math.max(0,n-i)),f=Math.min(s,Math.ceil((e+Math.max(t,a))/a)+i);return{start:c,end:f,top:c*a,total:r}}const co=(e,t,s)=>Math.max(0,e*s-Math.max(0,t-s)/2),Dt=e=>e.error_code==="partially_restored",po=e=>Object.entries(e.fields??{}).filter(([,t])=>!Array.isArray(t)&&t&&typeof t=="object"&&t.not_restored===!0).map(([t])=>At(t)),di=["applied","unchanged","rolled_back","closed_partial"],Ps=["failed","refused","no_effect","diverged"],jt=["running","pending"],Ge=e=>e!=="running",$s=e=>(e.items??[]).some(t=>t.status==="unknown"||jt.includes(t.status));function Bt(e){const t={};if(e.items)for(const h of e.items)t[h.status]=(t[h.status]??0)+1;else Object.assign(t,e.counts??{});const s=(...h)=>h.reduce((y,$)=>y+(t[$]??0),0),a=e.total??(e.items?e.items.length:Object.values(t).reduce((h,y)=>h+(y??0),0)),i=s(...di),r=s(...Ps),n=e.items??[],c=e.items?n.filter(Dt).length:e.partially_restored??0,f=n.filter(h=>Dt(h)&&(h.status==="applied"||h.status==="rolled_back")).length;return{total:a,ok:i,bad:r,unknown:s("unknown"),inFlight:s(...jt),queued:s("queued"),notAttempted:s("not_attempted"),processed:i+r,applied:e.kind==="rollback"?s("applied")+s("rolled_back"):s("applied"),restored:e.kind==="rollback"?s("applied","rolled_back")-f:s("applied"),partial:c}}const ci=e=>e===1?l("מצלמה אחת"):l("{n} מצלמות",{n:e}),ft=e=>e===1?l("במצלמה אחת"):l("ב־{n} מצלמות",{n:e}),pi=e=>e===1?l("בזרם אחד"):l("ב־{n} זרמים",{n:e}),qt=e=>e.mode==="encoding",at=(e,t)=>qt(e)?pi(t):ft(t);function wa(e){return Dt(e)?"part":di.includes(e.status)?"ok":Ps.includes(e.status)?"bad":e.status==="unknown"?"unk":jt.includes(e.status)?"spin":e.status==="not_attempted"?"skip":"wait"}function ho(e,t){if(Dt(e))return l("בוטל חלקית");const s=t==="rollback"&&e.status==="applied"?po(e):[];if(s.length)return ii(s);switch(e.status){case"queued":return"";case"running":case"pending":return t==="rollback"?l("מחזיר"):l("מתבצע");case"applied":return t==="rollback"?l("הוחזר"):l("נשמר");case"rolled_back":return l("הוחזר");case"closed_partial":return l("בוטל חלקית · הושאר כפי שהוא");case"unchanged":return l("ללא שינוי");case"unknown":return l("לא ברור אם בוצע. נבדק מול ה־NVR.");case"not_attempted":return l("לא בוצע");default:return Pt({status:0,code:e.error_code??e.status,user_message:e.user_message??void 0}).text}}function hi(e){return(e.items??[]).find(t=>Ps.includes(t.status))??(e.items??[]).find(t=>t.status==="unknown")??null}function ma(e){const t=e.items??[],s=r=>t.findIndex(r),a=s(r=>jt.includes(r.status));if(a>=0)return a;if(Ge(e.state)){const r=hi(e);return r?t.indexOf(r):0}const i=s(r=>r.status==="queued");return i>=0?i:0}const ys=e=>e.filter(Boolean).join(" · ");function uo(e,t,s,a){const i=n=>at(e,n),r=t.partial>0&&l("בוטל חלקית {where}",{where:i(t.partial)});return ys(s?[t.restored>0&&l("הוחזר {where}",{where:i(t.restored)}),r,a>0&&l("לא הוחזר {where}",{where:i(a)})]:[t.applied>0&&l("נשמר {where}",{where:i(t.applied)}),r,t.bad>0&&l("נכשל {where}",{where:i(t.bad)}),t.unknown>0&&l("לא ברור אם בוצע {where}",{where:i(t.unknown)}),t.notAttempted>0&&l("לא בוצע {where}",{where:i(t.notAttempted)})])}function fo(e,t,s,a){const i=r=>at(e,r);return{...a,tone:(e.skipped??0)>0||t.partial>0?"warn":"done",title:qt(e)?s?l("הקידוד הוחזר {where}",{where:i(t.restored)}):t.applied>0?l("הקידוד עודכן {where}",{where:i(t.applied)}):l("ללא שינוי"):s?l("SVC הוחזר {where}",{where:ft(t.restored)}):t.applied>0?l("SVC כבוי {where}",{where:ft(t.applied)}):l("ללא שינוי"),sub:ys([!s&&t.applied>0&&t.ok>t.applied&&l("ללא שינוי {where}",{where:i(t.ok-t.applied)}),t.partial>0&&l("בוטל חלקית {where}",{where:i(t.partial)}),(e.skipped??0)>0&&l("דולג {where}",{where:i(e.skipped??0)})])}}function wo(e,t,s,a,i,r,n){if(e.state==="interrupted"&&e.stopped_reason==="unknown_not_applied"&&s)return{...r,tone:"error",title:t?l("ההחזרה נעצרה במצלמה {pname}",{pname:a}):l("נעצר במצלמה {pname}",{pname:a}),sub:n};if(i)return{...r,tone:"error",title:t?l("ההחזרה נעצרה: לא ברור אם בוצע במצלמה {pname}",{pname:a}):l("נעצר: לא ברור אם בוצע במצלמה {pname}",{pname:a}),sub:n};switch(e.state){case"stopped":return{...r,tone:"warn",title:t?l("ההחזרה נעצרה בבקשתך"):l("נעצר בבקשתך"),sub:n};case"failed":return{...r,tone:"error",title:t?l("ההחזרה נעצרה במצלמה {pname}",{pname:a}):l("נעצר במצלמה {pname}",{pname:a}),sub:n};default:return{...r,tone:"error",title:t?l("ההחזרה נקטעה באמצע"):l("השינוי נקטע באמצע"),sub:n}}}function mo(e,t,s=!1){const a=Bt(e),i=e.kind==="rollback",r=hi(e),n=r?t(r):"",c=a.total-a.restored-a.partial,f=$s(e)||e.state==="running"||e.can_rollback===!1,h=!!r&&(e.state==="stopped_unknown"||e.state!=="running"&&e.stopped_reason==="unknown_unverified"),y={canStop:!1,showUndo:!1,canUndo:!1,showRetry:!1};if(e.state==="running")return{...y,tone:"running",title:l("{processed} מתוך {total}",{processed:a.processed,total:a.total}),sub:s?l("עוצר אחרי המצלמה הנוכחית"):a.unknown?l("נבדק מול ה־NVR"):"",canStop:!s};const $=uo(e,a,i,c),j=!i&&a.applied>0?{showUndo:!0,canUndo:!f}:{},J=i&&c>0&&e.rollback_of&&e.state!=="completed"?{showRetry:!0}:{};return e.state==="completed"&&!h?fo(e,a,i,{...y,...j}):wo(e,i,r,n,h,{...y,...j,...J},$)}function go(e){const t=Bt(e),s=(e.skipped??0)>0?` · ${l("דולג {where}",{where:at(e,e.skipped??0)})}`:"",a=t.partial>0?` · ${l("בוטל חלקית {where}",{where:at(e,t.partial)})}`:"";return e.kind==="rollback"?{message:`${l("בוטל {where}",{where:at(e,t.restored)})}${a}${s}`,undo:!1}:t.applied===0?{message:`${l("ללא שינוי")}${s}`,undo:!1}:{message:`${l("נשמר {where}",{where:at(e,t.applied)})}${s}`,undo:!0}}function es(e,t){switch(e.code){case"batch_in_progress":return{text:l("מתבצע שינוי מרובה"),reload:!1};case"batch_not_enabled":return{text:l("השינוי המרובה אינו זמין."),reload:!1};case"forbidden":return{text:l("אין הרשאה לפעולה הזו."),reload:!1};case"stale":{const s=typeof e.details?.index=="number"?e.details.index:typeof e.details?.target=="number"?e.details.target:null,a=s!==null&&t?t(s):null;return{text:a?l("הערכים של {name} השתנו ב־NVR. נטען מחדש.",{name:a}):l("הערכים השתנו ב־NVR. נטען מחדש."),reload:!0}}case"batch_target_not_allowed":return{text:l("אחת המצלמות אינה מתאימה לשינוי. נטען מחדש."),reload:!0};case"write_in_progress":return{text:l("שינוי אחר של אחד הזרמים מתבצע. נסו שוב בעוד רגע."),reload:!1};case"capabilities_unreadable":return{text:l("יכולות הזרם אינן ידועות, ולכן השינוי בוטל."),reload:!1};case"confirm_required":return{text:l("נדרש אישור."),reload:!1};case"not_rollbackable":return{text:l("אי אפשר לבטל את השינוי הזה."),reload:!1};case"source_unavailable":return{text:l("ה־NVR אינו זמין."),reload:!1};case"network":return{text:l("אין חיבור לשרת."),reload:!1};default:return{text:e.status===422?e.user_message||l("הבחירה אינה תקינה."):e.user_message||l("הפעולה לא בוצעה."),reload:!1}}}const bo=l("השידור של כל מצלמה ייקטע לכמה שניות. השינוי יתבצע מצלמה אחרי מצלמה ויעצור בשגיאה הראשונה."),ga=Gn();function vo(e){return{heading:l("לכבות SVC {where}?",{where:ft(e.length)}),lead:bo,count:ci(e.length),confirmLabel:l("כבה"),details:[],names:e}}function $o(e,t="svc"){return t==="encoding"?{heading:l("להחזיר את הקידוד {where}?",{where:pi(e.length)}),lead:ga,count:e.length===1?l("זרם אחד"):l("{length} זרמים",{length:e.length}),confirmLabel:l("החזר"),details:[],names:e}:{heading:l("להחזיר SVC {where}?",{where:ft(e.length)}),lead:ga,count:ci(e.length),confirmLabel:l("החזר"),details:[],names:e}}const _s="sw.nvr.batch.last";var yo=Object.defineProperty,ui=(e,t,s,a)=>{for(var i=void 0,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=n(t,s,i)||i);return i&&yo(t,s,i),i};const xs=o`<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>`,fi=N`
  :host {
    display: contents;
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  .count {
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
    font-variant-numeric: tabular-nums;
  }
  /* the list's block-size is the dialog's own (the two differ) */
  .vl {
    contain: inline-size;
    inline-size: 100%;
    box-sizing: border-box;
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
    border: 1px solid var(--sw-border);
    border-radius: var(--sw-r-md);
    background: var(--sw-surface);
  }
  .vl:focus-visible {
    outline: 2px solid var(--sw-accent);
    outline-offset: 2px;
  }
  .space {
    box-sizing: border-box;
    inline-size: 100%;
  }
  .sel {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 10px;
    inline-size: 100%;
    block-size: 44px;
    padding-inline: 12px;
    border-block-end: 1px solid var(--sw-border);
    cursor: pointer;
    font-size: var(--sw-fs-sm);
    color: var(--sw-text);
  }
  .sel:hover:not([aria-disabled='true']) {
    background: var(--sw-surface-2);
  }
  .sel:focus-visible {
    outline: 2px solid var(--sw-accent);
    outline-offset: -2px;
  }
  .sel[aria-disabled='true'] {
    cursor: default;
  }
  .box {
    flex: none;
    inline-size: 20px;
    block-size: 20px;
    border-radius: var(--sw-r-2xs);
    border: 2px solid var(--sw-border-strong);
    display: grid;
    place-items: center;
    color: var(--sw-text-inverse);
  }
  .sel[aria-checked='true'] .box {
    background: var(--sw-accent);
    border-color: var(--sw-accent);
  }
  .nm {
    flex: 1;
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .meta {
    color: var(--sw-text-3);
    font-size: var(--sw-fs-xs);
    white-space: nowrap;
  }
  .ltr {
    direction: ltr;
    unicode-bidi: isolate;
    font-variant-numeric: tabular-nums;
  }
  .msg {
    margin: 0;
    padding: 6px 8px;
    border-radius: var(--sw-r-sm);
    background: var(--sw-surface-2);
    color: var(--sw-text-2);
    font-size: var(--sw-fs-sm);
  }
  /* R5-LIVE-297 (the HOMEFABLE tiers in the multi-camera encoding dialog) and CAMADMIN-POLISH-2331 (the same language carried to the SVC
     checklist): the list is a WELL (surface-2, no outline, no hairlines between rows; the windowed row heights are untouched); a chosen
     row is a 26 % accent field with a 4 px accent bar at its start edge and a 22 px box, its name bold; rows tint on hover only under a
     fine pointer and darken on press; the count is a bold numeral; messages are wells */
  .vl {
    border-color: transparent;
    background: var(--sw-surface-2);
  }
  .count {
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-bold);
    color: var(--sw-heading);
  }
  .sel {
    border-block-end: 0;
    padding-inline: 14px;
    gap: 12px;
    font-size: var(--sw-fs-md);
    color: var(--sw-heading);
    transition: background-color var(--sw-t-fast) var(--sw-ease);
    -webkit-tap-highlight-color: transparent;
  }
  .sel:hover:not([aria-disabled='true']) {
    background: transparent;
  }
  @media (hover: hover) and (pointer: fine) {
    .sel:hover:not([aria-disabled='true']) {
      background: var(--sw-surface-3);
    }
  }
  .sel:active:not([aria-disabled='true']) {
    background: var(--sw-pressed-wash);
  }
  .sel[aria-checked='true'] {
    background: color-mix(in srgb, var(--sw-accent) 26%, var(--sw-surface));
    /* the bar sits at the row's START edge: box-shadow offsets are physical, so RTL (the default) is the right edge */
    box-shadow: inset -4px 0 0 var(--sw-accent);
  }
  :host(:dir(ltr)) .sel[aria-checked='true'] {
    box-shadow: inset 4px 0 0 var(--sw-accent);
  }
  .sel[aria-checked='true'] .nm {
    font-weight: var(--sw-fw-bold);
  }
  .box {
    inline-size: 22px;
    block-size: 22px;
    border-radius: var(--sw-r-xs);
    background: var(--sw-surface);
    box-shadow: var(--sw-shadow-1);
  }
  .sel[aria-checked='true'] .box {
    box-shadow: none;
  }
  /* A11Y-POLISHED-2342 + DARK-REVIEW-2342: the unchecked box's 2 px --sw-border-strong edge read 1.3-2.0:1 on the light row and
     1.5-2.3:1 on the dark one (a checkbox boundary needs 3:1, WCAG 1.4.11). Light draws it in the muted ink (>= 4.9:1 every skin), dark
     in the muted ink at 70 % (3.2-4.3:1, tests/unit-dark-polish-beds.spec.ts on fix/DARK-REVIEW-2342). light-dark() keys on the page's
     color-scheme (it inherits into the shadow root); an engine without it drops the line and keeps the old edge. */
  .sel:not([aria-checked='true']) .box {
    border-color: light-dark(var(--sw-text-3), color-mix(in srgb, var(--sw-text-3) 70%, transparent));
  }
  .sel .meta {
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-text-2);
  }
  .msg {
    padding: 8px 12px;
    border-radius: var(--sw-r-md);
  }
`;function ht(e,t=!1){if(!(e instanceof z))return{status:0,code:"network"};const s={status:e.status,code:e.code,user_message:e.body.user_message};return t?{...s,details:e.body.details??{}}:s}async function ks(e,t){if(!(!(e instanceof z)||e.status>=500))return!1;try{const a=await oe().active();if(a)return await t(a),!0}catch{}return!1}class Ut extends I{constructor(){super(...arguments),this.listTop=0,this.viewH=360,this.onListScroll=t=>{this.listTop=t.target.scrollTop}}emit(t,s){this.dispatchEvent(new CustomEvent(t,{detail:s,bubbles:!0,composed:!0}))}measureList(){const t=this.renderRoot.querySelector(".vl");return t&&t.clientHeight>0&&Math.abs(t.clientHeight-this.viewH)>1&&(this.viewH=t.clientHeight),t}resetScroll(){this.listTop=0;const t=this.renderRoot.querySelector(".vl");t&&(t.scrollTop=0)}windowRows(t,s,a){const i=lo(this.listTop,this.viewH,t,s),r=[];for(let n=i.start;n<i.end;n++)r.push(n);return o`<div class="space" style="padding-block:${i.top}px ${Math.max(0,i.total-i.top-(i.end-i.start)*s)}px">${Tt(r,n=>n,n=>a(n))}</div>`}}ui([p()],Ut.prototype,"listTop");ui([p()],Ut.prototype,"viewH");var _o=Object.defineProperty,xo=Object.getOwnPropertyDescriptor,re=(e,t,s,a)=>{for(var i=a>1?void 0:a?xo(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&_o(t,s,i),i};const ko=44,ba=52,zo=o`<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" /></svg>`,St=e=>{try{e?window.localStorage.setItem(_s,e):window.localStorage.removeItem(_s)}catch{}},So=()=>{try{return window.localStorage.getItem(_s)}catch{return null}};let Q=class extends Ut{constructor(){super(...arguments),this.candidates=[],this.info={},this.streams={},this.phase="closed",this.selected=new Set,this.fixedId=null,this.q="",this.line="",this.starting=!1,this.batch=null,this.stopping=!1,this.offline=!1,this.confirmFor=null,this.pollSeq=0,this.timer=null,this.follow=!0,this.focusedKey="",this.nameOf=e=>{const t=e.camera_id?this.info[e.camera_id]?.name??e.camera_id:"—",s=this.batch?.mode==="encoding"&&e.camera_id?this.streams[`${e.camera_id}:${e.stream_ref}`]:"";return s?`${t} · ${s}`:t},this.takeControl=()=>{this.follow=!1}}openSelect(e){this.fixedId=e,this.selected=new Set([e]),this.q="",this.line="",this.listTop=0,this.phase="select"}async resume(){if(!this.batch)try{const e=await oe().active();if(e){this.adopt(await this.full(e),!0);return}const t=So();t&&this.adopt(await oe().get(t),!0)}catch(e){e instanceof z&&e.status===404&&St(null)}}show(){this.batch&&(this.follow=!0,this.phase="progress")}async undoAll(e){await this.runUndo(e)}async followBatch(e){this.line="",this.phase="progress";try{this.adopt(await this.full(e),!1,!0)}catch{this.adopt(e,!1,!0)}}async full(e){return oe().get(e.batch_id)}adopt(e,t=!1,s=!1){this.pollSeq++,this.stopping=!1,this.offline=!1,this.focusedKey="",this.follow=!0,this.batch=e,St(e.batch_id),this.emit("batch-change",{batch:e}),t&&(this.phase="progress"),this.timer&&clearTimeout(this.timer);const a=this.nextDelay(e);a!==null&&this.armPoll(e.batch_id,a),s&&Ge(e.state)&&this.finished(e)}nextDelay(e){return e.state==="running"?1500:$s(e)?5e3:null}armPoll(e,t){this.timer&&clearTimeout(this.timer);const s=this.pollSeq;this.timer=setTimeout(()=>void this.poll(e,s),t)}async poll(e,t){if(t!==this.pollSeq)return;let s=null;try{s=await oe().get(e),this.offline=!1}catch(i){if(t!==this.pollSeq)return;if(i instanceof z&&i.status===404){this.forget();return}this.offline=!0}if(t!==this.pollSeq)return;s&&this.apply(s);const a=this.batch;if(a&&a.batch_id===e){const i=s?this.nextDelay(s):3e3;i!==null&&this.armPoll(e,i)}}apply(e){const t=this.batch;this.batch=e,(e.state!=="running"||t&&t.batch_id!==e.batch_id)&&(this.stopping=!1),this.emit("batch-change",{batch:e}),t&&t.batch_id===e.batch_id&&t.state==="running"&&Ge(e.state)&&this.finished(e)}finished(e){this.emit("batch-refresh"),qt(e)&&e.state==="completed"&&this.emit("verify-report",{batchId:e.batch_id}),e.state==="completed"?(this.phase="closed",St(null),this.emit("batch-finished",{batch:e})):(this.phase="progress",this.follow=!0)}forget(){this.pollSeq++,this.timer&&clearTimeout(this.timer),this.timer=null,this.batch=null,this.phase="closed",St(null),this.emit("batch-change",{batch:null})}closeDialog(){if(this.phase==="progress"&&this.batch&&Ge(this.batch.state)&&!$s(this.batch)){this.forget();return}this.phase="closed"}disconnectedCallback(){super.disconnectedCallback(),this.pollSeq++,this.timer&&clearTimeout(this.timer),this.timer=null}pickedNames(){return zt(this.candidates,this.selected).map(e=>e.name)}askStart(){zt(this.candidates,this.selected).length<Zt||(this.line="",this.confirmFor={model:vo(this.pickedNames()),run:()=>void this.start()},this.phase="confirm")}async start(){this.confirmFor=null;const e=zt(this.candidates,this.selected);if(e.length<Zt){this.phase="select";return}const t=e.map(a=>({camera_id:a.cameraId,stream_ref:a.streamRef,if_match:a.etag})),s=new Set(e.map(a=>a.recorderId));this.starting=!0,this.batch=null,this.line="",this.phase="progress";try{const a=await oe().start({confirm:!0,changes:{svc:!1},targets:t,...s.size===1?{recorder_id:e[0].recorderId}:{}});this.adopt(await this.full(a),!1,!0),this.starting=!1}catch(a){if(this.starting=!1,await ks(a,async r=>this.adopt(await this.full(r))))return;const i=es(ht(a,!0),r=>{const n=e[r];return n?n.name:null});this.line=i.text,this.phase="select",i.reload&&this.emit("batch-refresh")}}async stop(){const e=this.batch;if(!(!e||this.stopping)){this.stopping=!0,this.line="";try{const t=await oe().stop(e.batch_id);t&&this.apply(t)}catch(t){t instanceof z?this.line=es(ht(t)).text:this.offline=!0,this.stopping=!1}this.batch&&this.batch.batch_id===e.batch_id&&!Ge(this.batch.state)&&this.armPoll(e.batch_id,400)}}askUndo(){const e=this.batch;if(!e)return;const t=e.kind==="rollback"?e.rollback_of:e.batch_id;if(!t)return;const s=(e.items??[]).filter(a=>e.kind==="rollback"?wa(a)!=="ok":a.status==="applied").map(this.nameOf);this.line="",this.confirmFor={model:$o(s,e.mode),run:()=>void this.runUndo(t)},this.phase="undo-confirm"}async runUndo(e){this.confirmFor=null;const t=this.batch;this.starting=!0,this.line="",this.phase="progress";try{const s=await oe().undo(e);this.adopt(await this.full(s),!1,!0),this.starting=!1}catch(s){if(this.starting=!1,await ks(s,async a=>this.adopt(await this.full(a))))return;this.line=es(ht(s,!0)).text,t?(this.batch=t,this.phase="progress"):this.phase="closed"}}willUpdate(e){if(e.has("candidates")&&this.selected.size){const t=new Set(this.candidates.map(a=>a.cameraId)),s=[...this.selected].filter(a=>t.has(a));s.length!==this.selected.size&&(this.selected=new Set(s)),this.fixedId&&!t.has(this.fixedId)&&(this.fixedId=null)}}updated(){const e=this.measureList();if(e&&this.phase==="progress"&&this.batch?.items?.length&&this.follow){const t=this.batch,s=`${t.batch_id}:${t.state}:${ma(t)}`;s!==this.focusedKey&&(this.focusedKey=s,e.scrollTop=co(ma(t),e.clientHeight||this.viewH,ba))}}vlist(e,t,s,a,i,r=e){const n=Math.max(r,3)*t;return o`<div class="vl" role="list" aria-label=${i} tabindex="0" data-nvr-batch-list=${s} data-rows=${e} style=${`--vl-fit:${n}px`} @scroll=${this.onListScroll} @wheel=${this.takeControl} @touchstart=${this.takeControl} @pointerdown=${this.takeControl}>
      ${this.windowRows(e,t,a)}
    </div>`}selectRow(e){const t=this.selected.has(e.cameraId),s=e.cameraId===this.fixedId;return o`<button type="button" class="sel" role="checkbox" aria-checked=${t?"true":"false"} aria-disabled=${s?"true":"false"} data-nvr-batch-cam=${e.cameraId}
      @click=${()=>this.selected=oo(this.selected,e.cameraId,this.fixedId)}>
      <span class="box" aria-hidden="true">${t?xs:d}</span><span class="nm">${e.name}</span><span class="meta">${l("ערוץ")} <span class="ltr">${e.channel}</span> · <bdi class="ltr">H.264</bdi></span>
    </button>`}renderSelect(){const e=io(this.candidates,this.q),t=zt(this.candidates,this.selected).length,s=this.q.trim().length>0;return o`<sw-dialog wide ?open=${this.phase==="select"} heading=${l("כיבוי SVC בכמה מצלמות")} data-nvr-batch-select @close=${a=>{a.stopPropagation(),this.phase="closed"}}>
      ${this.phase==="select"?o`<div class="tools">
              <sw-field><input type="search" placeholder=${l("חיפוש מצלמה")} aria-label=${l("חיפוש מצלמה")} data-nvr-batch-search .value=${this.q} @input=${a=>{this.q=a.target.value,this.resetScroll()}} /></sw-field>
              <sw-button size="sm" data-nvr-batch-all ?disabled=${!e.length} @click=${()=>this.selected=ro(this.selected,e)}>${s?l("בחר הכל ({length})",{length:e.length}):l("בחר הכל")}</sw-button>
              <sw-button size="sm" variant="ghost" data-nvr-batch-clear @click=${()=>this.selected=no(this.fixedId)}>${l("נקה")}</sw-button>
            </div>
            <div class="count" data-nvr-batch-count role="status">${l("נבחרו {ticked} מתוך {length}",{ticked:t,length:this.candidates.length})}${s?l(" · {length} תוצאות",{length:e.length}):""}</div>
            ${e.length?this.vlist(e.length,ko,"select",a=>this.selectRow(e[a]),l("מצלמות"),this.candidates.length):o`<p class="msg" data-nvr-batch-none role="status">${l("אין מצלמות שמתאימות לחיפוש.")}</p>`}
            ${this.line?o`<p class="msg" data-nvr-batch-line role="alert">${this.line}</p>`:d}
            ${Lt()?d:o`<div class="more"><sw-button size="sm" variant="ghost" data-nvr-batch-to-encoding @click=${()=>{this.phase="closed",this.emit("encoding-open")}}>${l("שינוי קידוד לכמה מצלמות")}</sw-button></div>`}
            <sw-button slot="footer" variant="ghost" data-nvr-batch-cancel @click=${()=>this.phase="closed"}>${l("ביטול")}</sw-button>
            <sw-button slot="footer" variant="primary" data-nvr-batch-next ?disabled=${t<Zt} @click=${()=>this.askStart()}>${l("המשך")}</sw-button>`:d}
    </sw-dialog>`}icon(e){return o`<span class="ic ${e}" aria-hidden="true">${e==="ok"?xs:e==="bad"?zo:e==="unk"?"?":e==="part"?"!":d}</span>`}progressRow(e,t){const s=wa(t),a=ho(t,e.kind),i=t.camera_id?this.info[t.camera_id]:null;return o`<div class="row ${s}" role="listitem" data-nvr-batch-item=${t.index} data-status=${t.status}>
      ${this.icon(s)}
      <div class="txt"><span class="nm">${this.nameOf(t)}${i?o` <span class="meta">${l("ערוץ")} <span class="ltr">${i.channel}</span></span>`:d}</span>${a?o`<span class="ln" data-nvr-batch-item-line title=${a}>${a}</span>`:d}</div>
    </div>`}renderProgress(){const e=this.batch;if(!(this.phase==="progress"))return o`<sw-dialog wide data-nvr-batch-progress></sw-dialog>`;if(!e)return o`<sw-dialog wide open heading=${this.starting?l("מתחיל"):l("שינוי מרובה")} data-nvr-batch-progress @close=${n=>{n.stopPropagation(),this.phase="closed"}}>
        ${this.starting?o`<div class="bar" role="progressbar" aria-label=${l("מתחיל")}><i style="inline-size:8%"></i></div>`:d}
        ${this.line?o`<p class="msg" data-nvr-batch-line role="alert">${this.line}</p>`:d}
        ${this.starting?d:o`<sw-button slot="footer" variant="primary" data-nvr-batch-close @click=${()=>this.phase="closed"}>${l("סגור")}</sw-button>`}
      </sw-dialog>`;const s=mo(e,this.nameOf,this.stopping),a=Bt(e),i=a.total?Math.round(a.processed/a.total*100):0,r=e.items??[];return o`<sw-dialog wide open heading=${s.title} subheading=${s.sub} data-nvr-batch-progress data-state=${e.state} data-kind=${e.kind} @close=${n=>{n.stopPropagation(),this.closeDialog()}}>
      <div class="bar ${s.tone==="error"||s.tone==="warn"?"error":s.tone==="done"?"done":""}" role="progressbar" aria-valuemin="0" aria-valuemax=${a.total} aria-valuenow=${a.processed} aria-label=${l("התקדמות")}><i style="inline-size:${i}%"></i></div>
      ${this.vlist(r.length,ba,"progress",n=>this.progressRow(e,r[n]),l("מצלמות"))}
      ${this.offline?o`<p class="msg" data-nvr-batch-offline role="status">${l("אין חיבור לשרת. ממשיך לנסות.")}</p>`:d}
      ${this.line?o`<p class="msg" data-nvr-batch-line role="alert">${this.line}</p>`:d}
      ${s.canStop?o`<sw-button slot="footer" variant="danger" data-nvr-batch-stop @click=${()=>void this.stop()}>${l("עצור")}</sw-button>`:d}
      ${s.showUndo?o`<sw-button slot="footer" data-nvr-batch-undo ?disabled=${!s.canUndo} title=${s.canUndo?"":l("לא ברור אם בוצע. נבדק מול ה־NVR.")} @click=${()=>this.askUndo()}>${Qa(e.mode)}</sw-button>`:d}
      ${s.showRetry?o`<sw-button slot="footer" data-nvr-batch-retry @click=${()=>this.askUndo()}>${l("נסה שוב")}</sw-button>`:d}
      ${qt(e)&&Ge(e.state)?o`<sw-button slot="footer" data-nvr-batch-report @click=${()=>this.emit("verify-report",{batchId:e.batch_id})}>${l("דוח בדיקה")}</sw-button>`:d}
      ${Ge(e.state)?o`<sw-button slot="footer" variant="primary" data-nvr-batch-close @click=${()=>this.closeDialog()}>${l("סגור")}</sw-button>`:d}
    </sw-dialog>`}render(){return o`${this.renderSelect()}
      <nvr-confirm .model=${this.phase==="confirm"||this.phase==="undo-confirm"?this.confirmFor?.model??null:null}
        @confirm=${e=>{e.stopPropagation();const t=this.confirmFor;t&&t.run()}}
        @cancel=${e=>{e.stopPropagation();const t=this.phase==="confirm"?"select":"progress";this.confirmFor=null,this.phase=t}}></nvr-confirm>
      ${this.renderProgress()}`}};Q.styles=[fi,N`
      .tools sw-field {
        flex: 1 1 180px;
        min-inline-size: 0;
      }
      .vl {
        block-size: clamp(180px, 46dvh, 440px);
      }
      @media (max-width: 1100px) {
        .tools sw-field input {
          min-block-size: 44px;
        }
      }
      .row {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: 10px;
        block-size: 52px;
        padding-inline: 12px;
        border-block-end: 1px solid var(--sw-border);
        font-size: var(--sw-fs-sm);
      }
      .row .txt {
        flex: 1;
        min-inline-size: 0;
        display: grid;
        gap: 1px;
      }
      .row .ln {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-xs);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .row.bad .ln,
      .row.unk .ln,
      .row.part .ln {
        color: var(--sw-text-2);
      }
      .row.skip .nm {
        color: var(--sw-text-3);
      }
      .ic {
        flex: none;
        inline-size: 22px;
        block-size: 22px;
        border-radius: 50%;
        display: grid;
        place-items: center;
      }
      .ic.ok {
        color: var(--sw-success);
        background: var(--sw-success-soft);
      }
      .ic.bad {
        color: var(--sw-danger);
        background: var(--sw-danger-soft);
      }
      .ic.unk,
      .ic.part {
        color: var(--sw-warning-text);
        background: var(--sw-warning-soft);
        font-weight: var(--sw-fw-semibold);
        font-size: var(--sw-fs-sm);
      }
      .ic.wait::before,
      .ic.skip::before {
        content: '';
        inline-size: 8px;
        block-size: 8px;
        border-radius: 50%;
        background: var(--sw-text-3);
      }
      .ic.skip::before {
        opacity: 0.5;
      }
      .ic.spin::before {
        content: '';
        inline-size: 16px;
        block-size: 16px;
        border-radius: 50%;
        border: 2px solid var(--sw-border-strong);
        border-block-start-color: var(--sw-accent);
        animation: nvr-b-spin 0.8s linear infinite;
      }
      @keyframes nvr-b-spin {
        to {
          transform: rotate(360deg);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .ic.spin::before {
          animation: none;
        }
      }
      .bar {
        block-size: 6px;
        border-radius: var(--sw-r-pill);
        background: var(--sw-surface-3);
        overflow: hidden;
      }
      .bar > i {
        display: block;
        block-size: 100%;
        border-radius: inherit;
        background: var(--sw-accent);
        transition: inline-size var(--sw-t-med) var(--sw-ease-out);
      }
      .bar.error > i {
        background: var(--sw-danger);
      }
      .bar.done > i {
        background: var(--sw-success);
      }
      @media (max-width: 767px) {
        .sel {
          block-size: 44px;
        }
      }
      /* CAMADMIN-POLISH-2331 (the R5-LIVE-297 language of the multi-camera encoding dialog, carried to the SVC checklist and the progress of
         both): the list is a WELL (surface-2, no outline, no hairlines between rows) that is only as tall as its rows need (a short batch
         no longer floats in a half-empty box; the 44 / 52 px windowed row heights are untouched); a chosen camera is a 26 % accent field
         with a 4 px bar at its start edge, its name bold in the heading ink; rows tint on hover only under a fine pointer and darken on
         press; the count is a bold numeral; a progress row names its camera in bold, its outcome line under it; messages are wells */
      .vl {
        block-size: min(clamp(180px, 46dvh, 440px), var(--vl-fit, 100dvh));
      }
      .tools {
        gap: 8px 10px;
      }
      .row {
        border-block-end: 0;
        padding-inline: 14px;
      }
      .sel {
        user-select: none;
      }
      @media (hover: hover) and (pointer: fine) {
        .sel[aria-checked='true']:hover:not([aria-disabled='true']) {
          background: color-mix(in srgb, var(--sw-accent) 32%, var(--sw-surface));
        }
        /* DARK-REVIEW-2342: with the light dark-scheme accents of domus / crystal a 32 % field lifted the bed until the --sw-text-2 meta
           line read 4.3-4.4:1; dark hovers at 28 % (>= 4.7:1 every skin, tests/unit-dark-polish-beds.spec.ts) - still a step above the
           26 % resting field. Light keeps 32 % (light-dark() keys on the page's color-scheme; the rule above is the fallback of an engine without it). */
        .sel[aria-checked='true']:hover:not([aria-disabled='true']) {
          background: light-dark(color-mix(in srgb, var(--sw-accent) 32%, var(--sw-surface)), color-mix(in srgb, var(--sw-accent) 28%, var(--sw-surface)));
        }
      }
      .sel[aria-disabled='true'] .box {
        opacity: 0.7;
      }
      .row {
        gap: 12px;
        font-size: var(--sw-fs-md);
      }
      .row .nm {
        font-weight: var(--sw-fw-bold);
        color: var(--sw-heading);
      }
      .row .nm .meta {
        font-weight: var(--sw-fw-medium);
      }
      .row.skip .nm {
        font-weight: var(--sw-fw-semibold);
      }
      .row .ln {
        font-size: var(--sw-fs-sm);
      }
      .row.bad {
        background: color-mix(in srgb, var(--sw-danger) 10%, var(--sw-surface-2));
      }
      .row.bad .ln {
        color: var(--sw-danger-text);
      }
      .row.unk {
        background: color-mix(in srgb, var(--sw-warning) 12%, var(--sw-surface-2));
      }
      .row.unk .ln {
        color: var(--sw-warning-text);
        /* A11Y-POLISHED-2342: on the 12 % warning row the warning ink read 4.29:1 in classic light (4.27 bubble); light mixes a quarter of
           the body ink in (>= 5.4:1), dark unchanged */
        color: light-dark(color-mix(in srgb, var(--sw-warning-text) 75%, var(--sw-text)), var(--sw-warning-text));
      }
      .ic {
        inline-size: 24px;
        block-size: 24px;
      }
      .msg {
        font-size: var(--sw-fs-md);
      }
      .msg[role='alert'] {
        background: var(--sw-danger-soft);
        color: var(--sw-danger-text);
      }
      .more {
        display: flex;
        justify-content: flex-start;
      }
      @media (prefers-reduced-motion: reduce) {
        .sel,
        .bar > i {
          transition: none;
        }
      }
    `];re([R({attribute:!1})],Q.prototype,"candidates",2);re([R({attribute:!1})],Q.prototype,"info",2);re([R({attribute:!1})],Q.prototype,"streams",2);re([p()],Q.prototype,"phase",2);re([p()],Q.prototype,"selected",2);re([p()],Q.prototype,"fixedId",2);re([p()],Q.prototype,"q",2);re([p()],Q.prototype,"line",2);re([p()],Q.prototype,"starting",2);re([p()],Q.prototype,"batch",2);re([p()],Q.prototype,"stopping",2);re([p()],Q.prototype,"offline",2);re([p()],Q.prototype,"confirmFor",2);Q=re([M("nvr-camera-batch")],Q);const Ro=(e,t)=>`${e}:${t}`,va={main:0,sub:1,third:2,other:3};function Oo(e,t){return t&&t!=="error"?t.camera.streams.find(s=>s.stream_ref===e.stream_ref)??e:e}function Eo(e,t,s){const a=[];for(const i of e){if(!i.camera_id)continue;const r=t.get(i.camera_id);if(!(r&&r!=="error"&&r.can_write===!1))for(const n of i.streams){const c=Oo(n,r);let f="";s?f=K.stale:r===void 0?f=l("נטען"):r==="error"||r&&r.stale?f=K.detail_error:i.online===!1?f=K.offline:c.writable===!1?f=Za(c.not_writable_reason):r.options?.[c.stream_ref]?c.etag||(f=K.stale):f=K.no_options,a.push({key:Ro(i.camera_id,c.stream_ref),cameraId:i.camera_id,recorderId:i.recorder_id,cameraName:i.name,channel:i.channel,streamRef:c.stream_ref,role:c.role,codec:c.codec,resolution:c.resolution,svc:c.svc,webrtc:c.webrtc??"unknown",selectable:!f,reason:f})}}return a.sort((i,r)=>i.channel-r.channel||i.cameraName.localeCompare(r.cameraName,"he")||va[i.role]-va[r.role]||i.streamRef.localeCompare(r.streamRef))}const ts={q:"",codec:"",role:"",svc:"",webrtc:""},Co=e=>!!(e.q.trim()||e.codec||e.role||e.svc||e.webrtc);function To(e,t){let s=t.q.trim().toLowerCase();const a=[...s.matchAll(/ערוץ\s*(\d+)/g)].map(r=>Number(r[1]));s=s.replace(/ערוץ\s*\d+/g," ");const i=s.split(/\s+/).filter(Boolean);return e.filter(r=>{if(t.role&&r.role!==t.role||t.codec==="h264"&&r.codec!=="H.264"||t.codec==="h265"&&r.codec!=="H.265"||t.codec==="other"&&(r.codec==="H.264"||r.codec==="H.265")||t.svc==="on"&&r.svc!==!0||t.svc==="off"&&r.svc!==!1||t.svc==="none"&&r.svc!==null||t.webrtc&&r.webrtc!==t.webrtc||a.length&&!a.includes(r.channel))return!1;const n=`${r.cameraName} ${r.channel} ${de[r.role]} ${r.codec??""}`.toLowerCase();return i.every(c=>n.includes(c))})}function Lo(e,t){const s=new Set(e);for(const a of t)a.selectable&&s.add(a.key);return s}function No(e,t){const s=new Set(e);return s.has(t.key)?s.delete(t.key):t.selectable&&s.add(t.key),s}const ss=(e,t)=>e.filter(s=>s.selectable&&t.has(s.key)),as={codec:"",resolution:"",fps:"",bitrate_mode:"",bitrate_kbps:"",quality:"",gop:"",svc:"",smart_codec:""},$a=l("ללא שינוי"),ya=e=>{const t=/^(\d+)x(\d+)$/.exec(e);return t?Number(t[1])*Number(t[2]):0};function is(e,t,s){const a={codec:[],resolution:[],fps:[],fpsFull:!1,bitrateMode:[],bitrate:null,quality:[],gop:null,svc:!1,smart:!1},i=(r,n)=>{r.includes(n)||r.push(n)};for(const r of e){const n=t.get(r.cameraId),c=n&&n!=="error"?n.options?.[r.streamRef]:null;if(c){for(const f of c.codec)(f==="H.264"||f==="H.265")&&i(a.codec,f);for(const f of c.resolution[s||r.codec||""]??[])i(a.resolution,f);for(const f of c.fps)i(a.fps,f);a.fpsFull||=c.fps_full;for(const f of c.bitrate_mode)i(a.bitrateMode,f);c.bitrate_kbps&&(a.bitrate=a.bitrate?{min:Math.min(a.bitrate.min,c.bitrate_kbps.min),max:Math.max(a.bitrate.max,c.bitrate_kbps.max)}:{...c.bitrate_kbps});for(const f of c.quality)i(a.quality,f);c.gop&&(a.gop=a.gop?{min:Math.min(a.gop.min,c.gop.min),max:Math.max(a.gop.max,c.gop.max)}:{...c.gop}),a.svc||=c.svc,a.smart||=Vt(c,s||r.codec||"")}}return a.codec.sort(),a.resolution.sort((r,n)=>ya(n)-ya(r)),a.fps.sort((r,n)=>n-r),a.bitrateMode.sort(),a.quality.sort((r,n)=>n-r),a}const _a=e=>/^\d{1,7}$/.test(e.trim())?Number(e.trim()):null;function xa(e,t){const s={},a=[];if(e.codec&&(s.codec=e.codec),e.resolution&&(s.resolution=e.resolution),e.fps&&(s.fps=e.fps==="full"?"full":Number(e.fps)),e.bitrate_mode&&(s.bitrate_mode=e.bitrate_mode),e.bitrate_kbps.trim()){const i=_a(e.bitrate_kbps);i===null||i<1||t.bitrate&&(i<t.bitrate.min||i>t.bitrate.max)?a.push("bitrate_kbps"):s.bitrate_kbps=i}if(e.quality&&(s.quality=Number(e.quality)),e.gop.trim()){const i=_a(e.gop);i===null||i<1||t.gop&&(i<t.gop.min||i>t.gop.max)?a.push("gop"):s.gop=i}return e.svc&&(s.svc=e.svc==="on"),e.smart_codec&&(s.smart_codec=e.smart_codec==="on"),{settings:s,invalid:a}}const ka=e=>Object.keys(e).length>0;function Mo(e,t,s){const a={...e,codec:t};return a.resolution&&!s.resolution.includes(a.resolution)&&(a.resolution=""),a}function Po(e,t){return{...e,bitrate_mode:t,quality:t==="CBR"?"":e.quality}}const za=l("בשידור חי H.265 מוצג כמו שהוא בכל מכשיר שמפענח אותו (מומלץ Chrome, או Safari במכשירי Apple); במכשיר אחר מוצג זרם חלופי או המרה ל־H.264.");function Ao(e){const t=["codec","profile","resolution","fps","bitrate_mode","bitrate_kbps","quality","gop","svc","smart_codec"],s=new Map(e.notes.filter(a=>a.kind==="adjusted").map(a=>[a.field,a.message]));return Object.entries(e.fields??{}).sort(([a],[i])=>t.indexOf(a)-t.indexOf(i)).map(([a,[i,r]])=>({field:a,label:x[a]??a,from:Re(a,i),to:Re(a,r),adjusted:s.has(a),why:s.get(a)??""}))}const Io=e=>e.notes.filter(t=>t.kind==="kept").map(t=>({label:x[t.field]??t.field,why:t.message})),Do=e=>e.notes.filter(t=>t.kind==="warn").map(t=>({label:x[t.field]??t.field,value:Re(t.field,t.requested),why:t.message}));function qo(e){const t=e.counts,s=a=>a===1?l("זרם אחד"):l("{k} זרמים",{k:a});return[t.change?l("ישתנו {streams}",{streams:s(t.change)}):l("אין מה לשנות"),t.skip?l("לא ניתן: {streams}",{streams:s(t.skip)}):"",t.unchanged?l("כבר מוגדרים: {streams}",{streams:s(t.unchanged)}):""].filter(Boolean).join(" · ")}function Fo(e,t){return{confirm:!0,settings:e.settings,recorder_id:e.recorder_id,...e.role_settings?{role_settings:e.role_settings}:{},targets:e.items.filter(s=>s.status==="change"&&s.if_match).map(s=>({camera_id:s.camera_id,stream_ref:s.stream_ref,if_match:s.if_match,changes:s.changes})),...t?{on_refusal:t}:{}}}const Ho=e=>e===1?l("בזרם אחד"):l("ב־{n} זרמים",{n:e}),Vo=l("השידור של כל מצלמה ייקטע לכמה שניות. השינוי יתבצע מצלמה אחרי מצלמה ויעצור בשגיאה הראשונה.");function jo(e,t,s){const a=e.items.filter(i=>i.status==="change");return{heading:l("לשנות את הקידוד {where}?",{where:Ho(a.length)}),lead:s?Qn(s):Vo,count:ms(e.changes_total),confirmLabel:l("החל"),details:[],names:a.map(t)}}const Bo=(e,t)=>t&&t in de?`${e} · ${de[t]}`:e;function Sa(e){switch(e.code){case"stale":case"plan_changed":return{text:l("ההגדרות במצלמות השתנו. התצוגה המקדימה נטענה מחדש."),reload:!0};case"batch_in_progress":return{text:l("מתבצע שינוי מרובה"),reload:!1};case"batch_target_not_allowed":return{text:l("אחד הזרמים כבר אינו מתאים. התצוגה המקדימה נטענה מחדש."),reload:!0};case"write_in_progress":return{text:l("שינוי אחר של אחד הזרמים מתבצע. נסו שוב בעוד רגע."),reload:!1};case"forbidden":return{text:l("אין הרשאה לפעולה הזו."),reload:!1};case"source_unavailable":case"source_timeout":return{text:l("ה־NVR אינו זמין."),reload:!1};case"network":return{text:l("אין חיבור לשרת."),reload:!1};default:return{text:e.user_message||l("הפעולה לא בוצעה."),reload:!1}}}const Uo=e=>e?`${e.min}–${e.max}`:we;var Ko=Object.defineProperty,Wo=Object.getOwnPropertyDescriptor,V=(e,t,s,a)=>{for(var i=a>1?void 0:a?Wo(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&Ko(t,s,i),i};const Qo=44,Go=60;let q=class extends Ut{constructor(){super(...arguments),this.rows=[],this.details=new Map,this.phase="closed",this.selected=new Set,this.filters={...ts},this.draft={...as},this.plan=null,this.tab="change",this.busy=!1,this.line="",this.confirmModel=null,this.presetLayout="",this.presetScope="all",this.presetRole="both",this.presetMode=!1,this.onRefusal="skip",this.refusalKnown=!1,this.nameOf=e=>{const t=this.rows.find(s=>s.cameraId===e.camera_id&&s.streamRef===e.stream_ref);return Bo(t?.cameraName??e.camera_id,e.role??t?.role)}}open(){this.selected=new Set,this.filters={...ts},this.draft={...as},this.plan=null,this.line="",this.listTop=0,this.presetMode=!1,this.presetLayout="",this.phase="select"}willUpdate(e){if(e.has("rows")&&this.selected.size){const t=new Set(this.rows.filter(a=>a.selectable).map(a=>a.key)),s=[...this.selected].filter(a=>t.has(a));s.length!==this.selected.size&&(this.selected=new Set(s))}}updated(){this.measureList()}vlist(e,t,s,a,i){return o`<div class="vl" role="list" aria-label=${i} tabindex="0" data-nvr-enc-list=${s} data-rows=${e} @scroll=${this.onListScroll}>
      ${this.windowRows(e,t,a)}
    </div>`}dd(e,t,s,a,i){return o`<sw-dropdown data-nvr-enc-dd=${t} .label=${e} .placeholder=${e} .value=${s} .items=${a} @change=${r=>i(r.detail.id)}></sw-dropdown>`}selectRow(e){const t=this.selected.has(e.key),s=e.selectable?`${e.codec??""}${e.resolution?` · ${e.resolution.replace(/x/i,"×")}`:""}`:e.reason;return o`<button type="button" class="sel" role="checkbox" aria-checked=${t?"true":"false"} aria-disabled=${e.selectable?"false":"true"} data-nvr-enc-stream=${e.key}
      title=${e.selectable?"":e.reason} @click=${()=>this.selected=No(this.selected,e)}>
      <span class="box" aria-hidden="true">${t?xs:d}</span>
      <span class="nm">${e.cameraName} · ${de[e.role]}</span>
      <span class="meta">${e.selectable?o`<bdi class="ltr">${s}</bdi>`:s}</span>
    </button>`}patchFilters(e){this.filters={...this.filters,...e},this.resetScroll()}renderSelect(){const e=this.filters,t=To(this.rows,e),s=ss(this.rows,this.selected).length,a=this.rows.filter(r=>r.selectable).length,i=Co(e);return o`${this.renderPreset()}<div class="tools" data-nvr-enc-filters>
        <sw-field class="q"><input type="search" placeholder=${l("חיפוש מצלמה")} aria-label=${l("חיפוש מצלמה")} data-nvr-enc-search .value=${e.q} @input=${r=>this.patchFilters({q:r.target.value})} /></sw-field>
        ${this.dd(l("זרם"),"role",e.role,[{id:"",label:l("כל הזרמים")},{id:"main",label:l("ראשי")},{id:"sub",label:l("משני")}],r=>this.patchFilters({role:r}))}
        ${this.dd(l("קידוד"),"codec",e.codec,[{id:"",label:l("כל הקידודים")},{id:"h264",label:"H.264"},{id:"h265",label:"H.265"},{id:"other",label:l("אחר")}],r=>this.patchFilters({codec:r}))}
        ${this.dd("SVC","svc",e.svc,[{id:"",label:l("כל ה־SVC")},{id:"on",label:l("SVC פעיל")},{id:"off",label:l("SVC כבוי")},{id:"none",label:l("ללא SVC")}],r=>this.patchFilters({svc:r}))}
        ${this.dd("WebRTC","webrtc",e.webrtc,[{id:"",label:l("כל ה־WebRTC")},{id:"ok",label:l("מתנגן")},{id:"no",label:l("לא מתנגן")},{id:"unknown",label:l("לא ידוע")}],r=>this.patchFilters({webrtc:r}))}
      </div>
      <div class="tools">
        <sw-button size="sm" data-nvr-enc-all ?disabled=${!t.some(r=>r.selectable)} @click=${()=>this.selected=Lo(this.selected,t)}>${i?l("בחר הכל ({length})",{length:t.filter(r=>r.selectable).length}):l("בחר הכל")}</sw-button>
        <sw-button size="sm" variant="ghost" data-nvr-enc-clear @click=${()=>this.selected=new Set}>${l("נקה")}</sw-button>
        ${i?o`<sw-button size="sm" variant="ghost" data-nvr-enc-unfilter @click=${()=>this.patchFilters({...ts})}>${l("נקה סינון")}</sw-button>`:d}
      </div>
      <div class="count" data-nvr-enc-count role="status">${l("נבחרו {picked} מתוך {selectable}",{picked:s,selectable:a})}${i?l(" · {length} תוצאות",{length:t.length}):""}</div>
      ${t.length?this.vlist(t.length,Qo,"select",r=>this.selectRow(t[r]),l("זרמים")):o`<p class="msg" data-nvr-enc-none role="status">${l("אין זרמים שמתאימים לסינון.")}</p>`}
      ${this.line?o`<p class="msg" data-nvr-enc-line role="alert">${this.line}</p>`:d}
      <sw-button slot="footer" variant="ghost" data-nvr-enc-cancel @click=${()=>this.phase="closed"}>${l("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" data-nvr-enc-next ?disabled=${s<1} @click=${()=>this.toSettings()}>${l("המשך")}</sw-button>`}toSettings(){this.line="",this.presetMode=!1,this.phase="settings"}renderPreset(){const e=Ws(this.rows,this.selected,this.presetScope,this.presetRole),t=xr(this.rows,this.selected,this.presetScope,this.presetRole,K.writes_disabled),s=e.length===0,a=ot(this.presetLayout);return o`<section class="preset" data-nvr-h264-preset data-layout=${this.presetLayout} aria-label=${Qs}>
      <div class="preset-head">
        <span class="preset-title">${Qs}</span>
        <p class="note" data-nvr-h264-why>${a?a.note:kr}</p>
      </div>
      <div class="tools">
        ${this.dd(l("פריסה"),"layout",this.presetLayout,zr,i=>(this.presetLayout=i,this.line=""))}
        ${this.dd(l("מצלמות"),"h264-scope",this.presetScope,Sr,i=>(this.presetScope=i,this.line=""))}
        ${this.dd(l("זרמים"),"h264-role",this.presetRole,Rr,i=>(this.presetRole=i,this.line=""))}
        <sw-button size="sm" variant="primary" data-nvr-h264-run ?disabled=${s||!a||this.busy} @click=${()=>this.runPreset()}>${this.busy&&this.presetMode?l("בודק…"):Or(a?e.length:0)}</sw-button>
        <sw-button size="sm" variant="ghost" data-nvr-verify-reports @click=${()=>this.emit("verify-reports")}>${l("דוחות בדיקה קודמים")}</sw-button>
      </div>
      ${s||t.writesOff?o`<p class="msg" data-nvr-h264-empty role="status">${s?Er(this.presetScope,t,this.selected.size):l("{writesOff} זרמים לא ישתנו: שינויי הגדרות ב־NVR כבויים (הגדרות החיבור).",{writesOff:t.writesOff})}</p>`:d}
    </section>`}runPreset(){const e=Ws(this.rows,this.selected,this.presetScope,this.presetRole),t=ot(this.presetLayout);!e.length||!t||(this.selected=Cr(e),this.draft={...as,codec:t.settings.codec??""},this.presetMode=!0,this.runPreview())}renderSettings(){const e=this.draft,t=ss(this.rows,this.selected),s=is(t,this.details,e.codec),{settings:a,invalid:i}=xa(e,s),r={id:"",label:$a},n=[r,{id:"on",label:l("פעיל")},{id:"off",label:l("כבוי")}],c=h=>this.draft={...this.draft,...h},f=(h,y)=>o`<sw-field label=${x[h]+(h==="bitrate_kbps"?" (kbps)":"")} hint=${i.includes(h)?l("טווח {range}",{range:Uo(y)}):""}>
        <input inputmode="numeric" placeholder=${$a} aria-label=${x[h]} data-nvr-enc-input=${h} aria-invalid=${i.includes(h)?"true":"false"} .value=${e[h]} @input=${$=>c({[h]:$.target.value})} />
      </sw-field>`;return o`<p class="count" data-nvr-enc-picked>${t.length===1?l("נבחרו זרם אחד"):l("נבחרו {n} זרמים",{n:t.length})}</p>
      <div class="form" data-nvr-enc-form>
        <sw-field label=${x.codec}>${this.dd(x.codec,"codec-target",e.codec,[r,...s.codec.map(h=>({id:h,label:h}))],h=>this.draft=Mo(this.draft,h,is(t,this.details,h)))}</sw-field>
        <sw-field label=${x.resolution}>${this.dd(x.resolution,"resolution",e.resolution,[r,...s.resolution.map(h=>({id:h,label:Re("resolution",h)}))],h=>c({resolution:h}))}</sw-field>
        <sw-field label=${x.fps}>${this.dd(x.fps,"fps",e.fps,[r,...s.fpsFull?[{id:"full",label:l("מלא")}]:[],...s.fps.map(h=>({id:String(h),label:String(h)}))],h=>c({fps:h}))}</sw-field>
        <sw-field label=${x.bitrate_mode}>${this.dd(x.bitrate_mode,"bitrate_mode",e.bitrate_mode,[r,...s.bitrateMode.map(h=>({id:h,label:h}))],h=>this.draft=Po(this.draft,h))}</sw-field>
        ${f("bitrate_kbps",s.bitrate)}
        <sw-field label=${x.quality}>${this.dd(x.quality,"quality",e.quality,[r,...e.bitrate_mode==="CBR"?[]:s.quality.map(h=>({id:String(h),label:String(h)}))],h=>c({quality:h}))}</sw-field>
        ${f("gop",s.gop)}
        ${s.svc?o`<sw-field label="SVC">${this.dd("SVC","svc-target",e.svc,n,h=>c({svc:h}))}</sw-field>`:d}
        ${s.smart?o`<sw-field label=${x.smart_codec}>${this.dd(x.smart_codec,"smart_codec",e.smart_codec,n,h=>c({smart_codec:h}))}</sw-field>`:d}
      </div>
      ${e.codec?o`<p class="note" data-nvr-enc-webrtc>${za}</p>`:d}
      ${this.line?o`<p class="msg" data-nvr-enc-line role="alert">${this.line}</p>`:d}
      <sw-button slot="footer" variant="ghost" data-nvr-enc-back @click=${()=>(this.phase="select",this.line="")}>${l("חזרה")}</sw-button>
      <sw-button slot="footer" variant="primary" data-nvr-enc-preview ?disabled=${!ka(a)||i.length>0||this.busy} @click=${()=>void this.runPreview()}>${this.busy?l("בודק…"):l("תצוגה מקדימה")}</sw-button>`}async runPreview(e=!1){const t=ss(this.rows,this.selected),s=this.presetMode&&this.presetLayout?Tr(this.presetLayout):null,{settings:a,invalid:i}=s?{settings:s.settings,invalid:[]}:xa(this.draft,is(t,this.details,this.draft.codec));if(!t.length||!ka(a)||i.length)return;this.busy=!0,e||(this.line="");const r=new Set(t.map(n=>n.recorderId));try{const n=await oe().previewEncoding({settings:a,...s?.role_settings?{role_settings:s.role_settings}:{},targets:t.map(c=>({camera_id:c.cameraId,stream_ref:c.streamRef})),...r.size===1?{recorder_id:t[0].recorderId}:{}});this.plan=n,this.refusalKnown=n.on_refusal==="skip"||n.on_refusal==="stop",this.onRefusal=pa(n.on_refusal),this.tab=n.counts.change?"change":n.counts.skip?"skip":"unchanged",this.phase="preview",this.resetScroll()}catch(n){this.line=Sa(ht(n)).text}finally{this.busy=!1}}previewRow(e){let t;if(e.status==="skip")t=o`<span class="ln" data-nvr-enc-reason title=${e.message??""}>${e.message??""}</span>`;else if(e.status==="unchanged")t=o`<span class="ln muted">${l("כבר מוגדר כך")}</span>`;else{const s=Ao(e),a=Io(e),i=Do(e),r=[...s.filter(n=>n.adjusted).map(n=>`${n.label}: ${n.why}`),...a.map(n=>`${n.label}: ${n.why}`),...i.map(n=>`${n.label} ${n.value}: ${n.why}`)].join(`
`);t=o`<span class="ln" data-nvr-enc-delta title=${r}>${s.map((n,c)=>o`${c?" · ":""}${n.label} <bdi class="ltr">${n.from}</bdi> <span class="arrow" aria-hidden="true">${Rs()}</span> <bdi class="ltr ${n.adjusted?"adj":""}" data-adjusted=${n.adjusted?"true":"false"}>${n.to}${n.adjusted?"*":""}</bdi>`)}${a.length?o` · <span class="muted" data-nvr-enc-kept>${a.map(n=>n.label).join(", ")} ${l("ללא שינוי")}</span>`:d}${i.length?o` · <span class="adj" data-nvr-enc-warn>${i.map((n,c)=>o`${c?", ":""}${n.label} <bdi class="ltr">${n.value}</bdi>`)} ${l("מחוץ לטווח של המצלמה")}</span>`:d}</span>`}return o`<div class="row" role="listitem" data-nvr-enc-item=${e.index} data-status=${e.status}><span class="nm">${this.nameOf(e)}</span>${t}</div>`}renderPreview(){const e=this.plan;if(!e)return d;const t=e.items.filter(i=>i.status===this.tab),s=[{id:"change",label:l("ישתנו"),count:e.counts.change},{id:"skip",label:l("לא ניתן"),count:e.counts.skip},{id:"unchanged",label:l("כבר מוגדרים"),count:e.counts.unchanged}].filter(i=>i.count>0||i.id==="change"),a=e.adjusted>0;return o`<p class="sum" data-nvr-enc-summary role="status">${qo(e)}</p>
      ${this.presetMode&&ot(this.presetLayout)?o`<p class="note" data-nvr-h264-preview-note>${l("{layout}: {note} רזולוציה, קצב פריימים וקצב סיביות נשארים כמו שהם, אלא אם המצלמה דורשת התאמה. {flow}",{layout:ot(this.presetLayout)?.label??"",note:ot(this.presetLayout)?.note??"",flow:Lr})}</p>`:e.settings.codec?o`<p class="note" data-nvr-enc-webrtc>${za}</p>`:d}
      ${a?o`<p class="note" data-nvr-enc-adjusted>${l("* הותאם למה שהמצלמה מאפשרת")}</p>`:d}
      <sw-tabs data-nvr-enc-tabs .items=${s} .active=${this.tab} group-label=${l("תצוגה מקדימה")} @change=${i=>(this.tab=i.detail.id,this.resetScroll())}></sw-tabs>
      ${t.length?this.vlist(t.length,Go,"preview",i=>this.previewRow(t[i]),l("תצוגה מקדימה")):o`<p class="msg" data-nvr-enc-empty role="status">${l("אין זרמים ברשימה הזו.")}</p>`}
      ${this.refusalKnown&&e.counts.change>1?o`<div class="tools" data-nvr-enc-refusal>${this.dd(Un,"on-refusal",this.onRefusal,[...Kn],i=>this.onRefusal=pa(i))}<span class="note" data-nvr-enc-refusal-hint>${Wn[this.onRefusal]}</span></div>`:d}
      ${e.batch_in_progress?o`<p class="msg" data-nvr-enc-busy role="status">${l("מתבצע שינוי מרובה")}</p>`:d}
      ${this.line?o`<p class="msg" data-nvr-enc-line role="alert">${this.line}</p>`:d}
      <sw-button slot="footer" variant="ghost" data-nvr-enc-back @click=${()=>(this.phase=this.presetMode?"select":"settings",this.line="")}>${l("חזרה")}</sw-button>
      <sw-button slot="footer" variant="primary" data-nvr-enc-apply ?disabled=${!e.counts.change||e.batch_in_progress||this.busy} @click=${()=>this.askConfirm()}>${e.counts.change?e.counts.change===1?l("החל על זרם אחד"):l("החל על {n} זרמים",{n:e.counts.change}):l("החל")}</sw-button>`}askConfirm(){const e=this.plan;!e||!e.counts.change||(this.line="",this.confirmModel=jo(e,this.nameOf,this.refusalKnown?this.onRefusal:void 0),this.phase="confirm")}async start(){const e=this.plan;if(this.confirmModel=null,!!e){this.busy=!0,this.phase="preview";try{const t=await oe().startEncoding(Fo(e,this.refusalKnown?this.onRefusal:void 0));this.handOff(t)}catch(t){if(await ks(t,a=>this.handOff(a)))return;const s=Sa(ht(t));s.reload&&(this.busy=!1,await this.runPreview(!0)),this.line=s.text}finally{this.busy=!1}}}handOff(e){this.phase="closed",this.plan=null,this.emit("encoding-started",{batch:e})}render(){const e=this.phase==="select"||this.phase==="settings"||this.phase==="preview",t=this.phase==="settings"?l("ההגדרות החדשות"):this.phase==="preview"?l("תצוגה מקדימה"):l("שינוי קידוד לכמה מצלמות");return o`<sw-dialog wide ?open=${e} heading=${t} data-nvr-enc data-phase=${this.phase} ?locked=${this.busy} @close=${s=>{s.stopPropagation(),this.phase="closed"}}>
        ${this.phase==="select"?this.renderSelect():this.phase==="settings"?this.renderSettings():this.phase==="preview"?this.renderPreview():d}
      </sw-dialog>
      <nvr-confirm .model=${this.phase==="confirm"?this.confirmModel:null}
        @confirm=${s=>{s.stopPropagation(),this.start()}}
        @cancel=${s=>{s.stopPropagation(),this.confirmModel=null,this.phase="preview"}}></nvr-confirm>`}};q.styles=[fi,N`
      .tools sw-field.q {
        flex: 1 1 180px;
        min-inline-size: 0;
      }
      .vl {
        block-size: clamp(180px, 42dvh, 420px);
      }
      .sel[aria-disabled='true'] {
        color: var(--sw-text-3);
      }
      .sel[aria-disabled='true'] .box {
        opacity: 0.4;
      }
      .meta {
        overflow: hidden;
        text-overflow: ellipsis;
        max-inline-size: 50%;
      }
      .form {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
        gap: 10px 12px;
      }
      .form sw-dropdown {
        inline-size: 100%;
      }
      .form input {
        direction: ltr;
        text-align: start;
      }
      /* the Hebrew "ללא שינוי" placeholder reads right-to-left; a typed number stays left-to-right */
      .form input:placeholder-shown {
        direction: rtl;
      }
      .note {
        margin: 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .sum {
        margin: 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text);
        font-weight: var(--sw-fw-medium);
      }
      .row {
        box-sizing: border-box;
        display: grid;
        align-content: center;
        gap: 2px;
        block-size: 60px;
        padding-inline: 12px;
        border-block-end: 1px solid var(--sw-border);
        font-size: var(--sw-fs-sm);
        min-inline-size: 0;
      }
      .row .nm {
        flex: none;
      }
      .row .ln {
        color: var(--sw-text-2);
        font-size: var(--sw-fs-xs);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .row .ln.muted {
        color: var(--sw-text-3);
      }
      .adj {
        color: var(--sw-warning-text, var(--sw-text));
        font-weight: var(--sw-fw-semibold);
      }
      .arrow,
      .muted {
        color: var(--sw-text-3);
      }
      /* touch targets (layout guard): the preview's tabs grow their hit area to 44 px (the shared knob), and the text fields are 44 px
         high in touch layouts, as the multi-camera checklist's search */
      sw-tabs {
        --sw-tab-min-h: 44px;
        /* a flex item of the dialog's scrolling body: never squeezed below its own height (it scrolls sideways, so its automatic minimum is 0) */
        flex: none;
      }
      @media (max-width: 1100px) {
        sw-field input {
          min-block-size: 44px;
        }
        /* touch layouts: 44 px whatever the desktop touch dial (the bubble skin sizes tab buttons by it; the shell does the same, bubble.ts) */
        sw-tabs {
          --sw-touch-desktop: 44px;
        }
      }
      /* R5-LIVE-297: the well's corners, the chosen stream's name in the heading ink, the plan rows and the summary */
      .vl {
        border-radius: var(--sw-r-lg);
      }
      .sel[aria-checked='true'] .nm {
        color: var(--sw-heading);
      }
      .row {
        font-size: var(--sw-fs-md);
      }
      .row .nm {
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-heading);
      }
      .sum {
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-heading);
      }
      /* R5-LIVE-297 Fable pass: no lines between the plan rows; the count is a 20 px / 800 display line; the plan rows are bold in the heading ink */
      .row {
        border-block-end: 0;
      }
      .count {
        font-size: var(--sw-fs-2xl);
        font-weight: 800;
        letter-spacing: -0.02em;
        font-variant-numeric: tabular-nums;
      }
      .row {
        padding-inline: 14px;
      }
      .row .nm {
        font-weight: var(--sw-fw-bold);
      }
      .adj {
        font-weight: var(--sw-fw-bold);
      }
      .sum {
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-bold);
      }
      /* NVR-H264-BULK-2341: the H.264 preset - a quiet well above the checklist (no border; the checklist below keeps its own look) */
      .preset {
        display: grid;
        gap: 8px;
        padding: 12px 14px;
        border-radius: var(--sw-r-lg);
        background: var(--sw-surface-2);
        min-inline-size: 0;
      }
      .preset-head {
        display: grid;
        gap: 2px;
      }
      .preset-title {
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-bold);
        color: var(--sw-heading);
      }
    `];V([R({attribute:!1})],q.prototype,"rows",2);V([R({attribute:!1})],q.prototype,"details",2);V([p()],q.prototype,"phase",2);V([p()],q.prototype,"selected",2);V([p()],q.prototype,"filters",2);V([p()],q.prototype,"draft",2);V([p()],q.prototype,"plan",2);V([p()],q.prototype,"tab",2);V([p()],q.prototype,"busy",2);V([p()],q.prototype,"line",2);V([p()],q.prototype,"confirmModel",2);V([p()],q.prototype,"presetLayout",2);V([p()],q.prototype,"presetScope",2);V([p()],q.prototype,"presetRole",2);V([p()],q.prototype,"presetMode",2);V([p()],q.prototype,"onRefusal",2);V([p()],q.prototype,"refusalKnown",2);q=V([M("nvr-encoding-batch")],q);var Yo=Object.defineProperty,Jo=Object.getOwnPropertyDescriptor,xe=(e,t,s,a)=>{for(var i=a>1?void 0:a?Jo(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&Yo(t,s,i),i};const Xo=2e3;let ce=class extends I{constructor(){super(...arguments),this.info={},this.streams={},this.open=!1,this.view="report",this.fromList=!1,this.batch=null,this.recent=null,this.tab="all",this.line="",this.busy=!1,this.seq=0,this.timer=null}async show(e,t=!1){this.open=!0,this.view="report",this.fromList=t,this.tab="all",this.line="",this.batch=this.batch?.batch_id===e?this.batch:null,await this.read(e,++this.seq)}async showList(){this.stopPolling(),this.open=!0,this.view="list",this.line="",this.recent=null;try{this.recent=eo(await oe().recent())}catch{this.recent=[],this.line=l("לא ניתן לקרוא את הדוחות.")}}async read(e,t){try{const s=await oe().get(e);if(t!==this.seq||!this.open)return;this.batch=s,this.tab!=="all"&&!pt(s,this.tab).length&&(this.tab="all"),(s.state==="running"||ua(s.verify))&&this.arm(e,t)}catch(s){if(t!==this.seq)return;this.line=s instanceof z&&s.status===404?l("הדוח לא נמצא."):l("אין חיבור לשרת. ממשיך לנסות."),s instanceof z&&s.status===404||this.arm(e,t)}}arm(e,t){this.stopPolling(),this.timer=setTimeout(()=>void this.read(e,t),Xo)}stopPolling(){this.timer&&clearTimeout(this.timer),this.timer=null}close(){this.seq++,this.stopPolling(),this.open=!1}disconnectedCallback(){super.disconnectedCallback(),this.seq++,this.stopPolling()}async recheck(){const e=this.batch;if(!(!e||this.busy)){this.busy=!0,this.line="";try{this.batch=await oe().recheck(e.batch_id),this.arm(e.batch_id,this.seq)}catch(t){const s=t instanceof z?{status:t.status,code:t.code,user_message:t.body.user_message}:{status:0,code:"network"};this.line=Zn(s)}finally{this.busy=!1}}}nameOf(e){const t=e.camera_id?this.info[e.camera_id]?.name??e.camera_id:"—",s=e.camera_id?this.streams[`${e.camera_id}:${e.stream_ref}`]:"";return s?`${t} · ${s}`:t}row(e){const t=e.verify??null,s=t?jn(t):ua(this.batch?.verify)?l("בבדיקה"):l("לא נבדק"),a=e.camera_id?this.info[e.camera_id]?.channel:void 0;return o`<div class="row" role="listitem" data-nvr-verify-item=${e.index} data-outcome=${t?.outcome??""}>
      <span class="nm">${this.nameOf(e)}${a!==void 0?o` <span class="meta">${l("ערוץ")} <span class="ltr">${a}</span></span>`:d}</span>
      <span class="chip ${Bn(t)}" data-nvr-verify-chip title=${s}>${s}</span>
      ${t?.detail?o`<span class="ln" data-nvr-verify-detail>${t.detail}</span>`:d}
    </div>`}renderReport(){const e=this.batch;if(!e)return o`<p class="msg" role="status">${l("טוען…")}</p>${this.line?o`<p class="msg" role="alert">${this.line}</p>`:d}`;const t=pt(e,this.tab),s=Jn(e),a=!!e.verify?.can_recheck&&!this.busy;return o`<p class="sum" data-nvr-verify-summary role="status">${Yn(e.verify)||l("אין בדיקה לשינוי הזה.")}</p>
      <sw-tabs data-nvr-verify-tabs .items=${s} .active=${this.tab} group-label=${l("דוח בדיקה")} @change=${i=>this.tab=i.detail.id}></sw-tabs>
      ${t.length?o`<div class="list" role="list" aria-label=${l("זרמים")} data-nvr-verify-list=${this.tab}>${Tt(t,i=>i.index,i=>this.row(i))}</div>`:o`<p class="msg" data-nvr-verify-empty role="status">${this.tab==="worklist"?l("כל המצלמות השתנו."):l("אין זרמים ברשימה הזו.")}</p>`}
      <p class="hint" data-nvr-verify-hint>${fa}</p>
      ${this.line?o`<p class="msg" data-nvr-verify-line role="alert">${this.line}</p>`:d}
      ${this.fromList?o`<sw-button slot="footer" variant="ghost" data-nvr-verify-back @click=${()=>void this.showList()}>${l("לכל הדוחות")}</sw-button>`:d}
      <sw-button slot="footer" data-nvr-verify-recheck ?disabled=${!a} title=${fa} @click=${()=>void this.recheck()}>${this.busy?l("שולח…"):l("בדוק שוב")}</sw-button>
      <sw-button slot="footer" variant="primary" data-nvr-verify-close @click=${()=>this.close()}>${l("סגור")}</sw-button>`}renderList(){const e=this.recent;return o`${e===null?o`<p class="msg" role="status">${l("טוען…")}</p>`:e.length?o`<div class="list" role="list" aria-label=${l("דוחות")} data-nvr-verify-reports>${Tt(e,t=>t.batch_id,t=>o`<button type="button" class="pick" role="listitem" data-nvr-verify-open=${t.batch_id} @click=${()=>void this.show(t.batch_id,!0)}>${to(t)}</button>`)}</div>`:o`<p class="msg" data-nvr-verify-none role="status">${l("אין עדיין דוחות של שינוי קידוד.")}</p>`}
      ${this.line?o`<p class="msg" role="alert">${this.line}</p>`:d}
      <sw-button slot="footer" variant="primary" data-nvr-verify-close @click=${()=>this.close()}>${l("סגור")}</sw-button>`}render(){const e=this.batch,t=this.view==="list"?l("דוחות בדיקה"):e?Xn(e):l("דוח בדיקה"),s=this.view==="report"&&e?li(e.verify?.checked_at??e.created_at??null):"";return o`<sw-dialog wide ?open=${this.open} heading=${t} subheading=${s} data-nvr-verify data-view=${this.view} @close=${a=>{a.stopPropagation(),this.close()}}>${this.open?this.view==="list"?this.renderList():this.renderReport():d}</sw-dialog>`}};ce.styles=N`
    :host {
      display: contents;
    }
    .sum {
      margin: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .hint {
      margin: 0;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .list {
      display: grid;
      align-content: start;
      max-block-size: clamp(180px, 46dvh, 440px);
      overflow-y: auto;
      overscroll-behavior: contain;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
    }
    .row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 2px 10px;
      align-items: center;
      padding: 8px 12px;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    .row:last-child {
      border-block-end: 0;
    }
    .nm {
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .meta {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .ln {
      grid-column: 1 / -1;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .chip {
      justify-self: end;
      padding: 2px 8px;
      border-radius: var(--sw-r-pill, 999px);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium, 500);
      white-space: nowrap;
      max-inline-size: 46vw;
      overflow: hidden;
      text-overflow: ellipsis;
      background: var(--sw-surface-2);
      color: var(--sw-text-2);
    }
    .chip.ok {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .chip.warn {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .chip.bad {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .pick {
      all: unset;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 10px;
      min-block-size: 44px;
      padding: 8px 12px;
      border-block-end: 1px solid var(--sw-border);
      cursor: pointer;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    .pick:hover {
      background: var(--sw-surface-2);
    }
    .pick:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: -2px;
    }
    .msg {
      margin: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .ltr {
      direction: ltr;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
    }
  `;xe([R({attribute:!1})],ce.prototype,"info",2);xe([R({attribute:!1})],ce.prototype,"streams",2);xe([p()],ce.prototype,"open",2);xe([p()],ce.prototype,"view",2);xe([p()],ce.prototype,"fromList",2);xe([p()],ce.prototype,"batch",2);xe([p()],ce.prototype,"recent",2);xe([p()],ce.prototype,"tab",2);xe([p()],ce.prototype,"line",2);xe([p()],ce.prototype,"busy",2);ce=xe([M("nvr-verify-report")],ce);var Zo=Object.defineProperty,el=Object.getOwnPropertyDescriptor,G=(e,t,s,a)=>{for(var i=a>1?void 0:a?el(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&Zo(t,s,i),i};const Ra=w("ה־NVR אינו זמין. מוצגים הערכים האחרונים."),rs=w("מתבצע שינוי מרובה"),Oa=[{id:"channel",label:w("ערוץ"),sort:"channel"},{id:"camera",label:w("מצלמה"),sort:"camera"},{id:"role",label:w("זרם"),sort:"role"},{id:"codec",label:w("קידוד"),sort:"codec"},{id:"svc",label:"SVC",sort:"svc"},{id:"resolution",label:w("רזולוציה"),sort:"resolution"},{id:"fps",label:"FPS",sort:"fps"},{id:"bitrate",label:w("קצב"),sort:"bitrate"},{id:"gop",label:"GOP",sort:"gop"},{id:"webrtc",label:"WebRTC",sort:"webrtc"}],tl=o`<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>`,sl=o`<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" /></svg>`;let F=class extends I{constructor(){super(...arguments),this.bubbleSkin=new Es(this),this.data=null,this.recorder=null,this.recorders=[],this.recorderFilter="",this.loading=!0,this.failure=null,this.filters={...Jt},this.sort={...Xa},this.details=new Map,this.busy=new Set,this.lines=new Map,this.confirm=null,this.editing=null,this.toast=null,this.batch=null,this.seq=0,this.toasts=0}connectedCallback(){super.connectedCallback(),this.load()}willUpdate(){this.toggleAttribute("data-rw",!!this.data?.can_write)}async load(){const e=++this.seq;this.loading=!0;try{const t=Ie(),[s,a]=await Promise.all([t.cameras(),t.recorders().catch(()=>null)]);if(e!==this.seq)return;this.data=s,this.recorder=a?.recorders[0]??null,this.recorders=a?.recorders??[],this.failure=null,this.details=new Map,this.lines=new Map,s.stale&&!s.cameras.length?(this.data=null,this.failure={status:503,code:s.error??"source_unavailable",message:Ra}):(this.prefetch(s,e),s.can_write&&!s.stale&&this.updateComplete.then(()=>this.batchEl()?.resume()))}catch(t){if(e!==this.seq)return;this.data=null,this.failure={status:t instanceof z?t.status:0,code:t instanceof z?t.code:"network",message:A(t)}}finally{e===this.seq&&(this.loading=!1)}}async prefetch(e,t){if(!e.can_write||e.stale)return;const s=e.cameras.filter(f=>f.camera_id&&f.streams.length).map(f=>f.camera_id);let a=0;const i=new Map;let r=null;const n=()=>{r&&clearTimeout(r),r=null,!(t!==this.seq||!i.size)&&(this.commitDetails(new Map(i)),i.clear())},c=async()=>{for(;a<s.length&&t===this.seq;)await this.readCamera(s[a++],t,i),i.size>=25?n():r||(r=setTimeout(n,150))};await Promise.all([c(),c(),c()]),n()}commitDetails(e){if(this.details=new Map([...this.details,...e]),!this.data)return;const t=new Map;for(const[s,a]of e)a!=="error"&&a.camera.streams.length&&t.set(s,a.camera.streams);t.size&&(this.data={...this.data,cameras:this.data.cameras.map(s=>s.camera_id&&t.has(s.camera_id)?{...s,streams:t.get(s.camera_id)}:s)})}async readCamera(e,t=this.seq,s){let a;try{a=await Ie().camera(e)}catch{a="error"}t===this.seq&&(s?s.set(e,a):this.commitDetails(new Map([[e,a]])))}cameraById(e){return this.data?.cameras.find(t=>t.camera_id===e)??null}streamOf(e,t){return this.cameraById(e)?.streams.find(s=>s.stream_ref===t)??null}ctrl(e,t){const s=this.data;if(!s||!t.cameraId)return{show:!1,enabled:!1,reason:""};const a=$n(e,{camera_id:t.cameraId,online:t.online},t.stream,{canWrite:s.can_write,stale:s.stale,detail:this.details.get(t.cameraId)??null});return a.show&&this.batchRunning?{show:!0,enabled:!1,reason:rs}:a}get batchRunning(){return this.batch?.state==="running"}batchEl(){return this.renderRoot.querySelector("nvr-camera-batch")}cameraInfo(){const e={},t=this.multiRecorder;for(const s of this.data?.cameras??[])s.camera_id&&(e[s.camera_id]={name:t?`${s.name} · ${this.recorderName(s.recorder_id)}`:s.name,channel:s.channel});return e}streamRoles(){const e={};for(const t of this.data?.cameras??[])if(t.camera_id)for(const s of t.streams)e[`${t.camera_id}:${s.stream_ref}`]=de[s.role];return e}encEl(){return this.renderRoot.querySelector("nvr-encoding-batch")}openReport(e){const t=this.renderRoot.querySelector("nvr-verify-report");t&&(e?t.show(e):t.showList())}openEncoding(){this.batchRunning||(this.toast=null,this.encEl()?.open())}isBusy(e){return!!e.cameraId&&!!e.stream&&this.busy.has(`${e.cameraId}:${e.stream.stream_ref}`)}setBusy(e,t){const s=new Set(this.busy);t?s.add(e):s.delete(e),this.busy=s}setLine(e,t){const s=new Map(this.lines);t?s.set(e,t):s.delete(e),this.lines=s}replaceStream(e,t){const s=r=>({...t,writable:t.writable??r?.writable??null,not_writable_reason:t.not_writable_reason??r?.not_writable_reason??null}),a=r=>({...r,streams:r.streams.map(n=>n.stream_ref===t.stream_ref?s(n):n)});this.data&&(this.data={...this.data,cameras:this.data.cameras.map(r=>r.camera_id===e?a(r):r)});const i=this.details.get(e);i&&i!=="error"&&(this.details=new Map(this.details).set(e,{...i,camera:a(i.camera)}))}showToast(e,t={}){this.toast={n:++this.toasts,message:e,...t}}applyResult(e,t,s,a){const i=`${this.cameraById(e)?.recorder_id??"nvr-1"}:${this.cameraById(e)?.source_ref??""}:${t}`;if(s.ok){s.stream&&this.replaceStream(e,s.stream),a==="editor"&&(this.editing=null),this.setLine(i,null),s.kind==="undo"&&s.notRestored?.length?this.showToast(ii(s.notRestored),s.rebootRequired?{reboot:!0}:{}):s.kind==="undo"?this.showToast(s.rebootRequired?w("השינוי בוטל. ה־NVR מבקש הפעלה מחדש."):w("השינוי בוטל"),s.rebootRequired?{reboot:!0}:{}):s.kind==="leave"?this.showToast(w("השינוי נסגר. הערכים הנוכחיים נשארו כפי שהם.")):s.unchanged||!s.change?this.showToast(w("ללא שינוי")):this.showToast(s.rebootRequired?w("נשמר. ה־NVR מבקש הפעלה מחדש."):w("נשמר"),{undo:{changeId:s.change.id,cameraId:e,ref:t},...s.rebootRequired?{reboot:!0}:{}});return}s.stream&&this.replaceStream(e,s.stream),a==="row"&&this.setLine(i,s.line.text),s.line.reload&&this.readCamera(e),s.code==="batch_in_progress"&&this.batchEl()?.resume()}onSvc(e,t){const s=t.stream;if(e.target.checked=s?.svc===!0,!s||!t.cameraId||this.isBusy(t)||!this.ctrl("svc",t).enabled)return;const a={svc:s.svc!==!0};this.setLine(t.key,null);const i=Cs(t.cameraName,s,a),r=this.batchCandidates();a.svc===!1&&this.data?.can_batch===!0&&r.length>=2&&r.some(n=>n.cameraId===t.cameraId)&&(i.extraLabel=w("החל גם על מצלמות נוספות")),this.confirm={model:i,cameraId:t.cameraId,ref:s.stream_ref,changes:a}}recorderIds(){return[...new Set((this.data?.cameras??[]).map(e=>e.recorder_id))]}get multiRecorder(){return this.recorderIds().length>1}recorderName(e){return this.recorders.find(t=>t.recorder_id===e)?.name??e}batchRecorder(){return this.multiRecorder&&(this.recorderFilter||this.recorderIds()[0])||null}batchCandidates(){const e=this.data,t=this.batchRecorder();return e?ao(e.cameras,this.details,e.stale).filter(s=>!t||s.recorderId===t):[]}openBatch(){const e=this.confirm;this.confirm=null,e&&this.batchEl()?.openSelect(e.cameraId)}onBatchFinished(e){const t=go(e);this.showToast(t.message,t.undo?{batchUndo:e.batch_id,batchMode:e.mode}:{})}async confirmed(){const e=this.confirm;this.confirm=null;const t=e&&this.streamOf(e.cameraId,e.ref);if(!e||!t)return;const s=`${e.cameraId}:${e.ref}`;this.toast=null,this.setBusy(s,!0);const a=await ri(e.cameraId,t,e.changes);this.setBusy(s,!1),this.applyResult(e.cameraId,e.ref,a,"row")}async undoToast(){const e=this.toast;if(e?.batchUndo&&!e.busy){const r=e.batchUndo;this.toast=null,await this.batchEl()?.undoAll(r);return}if(!e?.undo||e.busy)return;const{changeId:t,cameraId:s,ref:a}=e.undo;this.toast={...e,busy:!0},this.setBusy(`${s}:${a}`,!0);const i=await ni(t);this.setBusy(`${s}:${a}`,!1),this.toast=null,this.applyResult(s,a,i,"row")}openEditor(e){!e.cameraId||!e.stream||!this.ctrl("edit",e).enabled||this.isBusy(e)||(this.toast=null,this.setLine(e.key,null),this.editing={cameraId:e.cameraId,ref:e.stream.stream_ref})}renderSvc(e){const t=this.ctrl("svc",e),s=e.stream;if(!t.show||!s)return pn(s);const a=this.isBusy(e),i=`SVC · ${e.cameraName} · ${de[s.role]}`;return o`<span class="swc ${a?"pending":""}"><sw-toggle data-svc-toggle .checked=${s.svc===!0} ?disabled=${!t.enabled||a} label=${i} labelHidden title=${t.reason||d}
      aria-busy=${a?"true":"false"} @change=${r=>this.onSvc(r,e)}></sw-toggle>${a?o`<span class="spin" role="status" aria-label=${w("שומר")} data-pending></span>`:d}</span>`}renderPen(e){const t=this.ctrl("edit",e);return!t.show||!e.stream?d:o`<button type="button" class="pen" data-edit-stream aria-label=${`${w("עריכה")} · ${e.cameraName} · ${de[e.stream.role]}`} title=${t.reason||w("עריכה")} ?disabled=${!t.enabled||this.isBusy(e)} @click=${()=>this.openEditor(e)}><sw-icon name="edit" size="16"></sw-icon></button>`}renderEditor(){const e=this.editing,t=e?this.cameraById(e.cameraId):null,s=e?this.streamOf(e.cameraId,e.ref):null,a=e?this.details.get(e.cameraId):null,i=s&&a&&a!=="error"?a.options?.[s.stream_ref]??null:null;return o`<nvr-camera-editor ?open=${!!(e&&t&&s&&i)} .camera=${t} .stream=${s} .options=${i}
      @close=${()=>this.editing=null} @written=${r=>e&&this.applyResult(e.cameraId,e.ref,r.detail.result,"editor")}></nvr-camera-editor>`}renderToast(){const e=this.toast;return e?Bi(e.n,o`<nvr-undo-toast message=${e.message} actionLabel=${e.batchUndo?e.batchMode==="encoding"?Qa("encoding"):w("בטל"):e.undo?w("בטל"):""} linkLabel=${e.reboot?w("ל־NVR"):""} linkHref=${e.reboot?"#/system/security/nvr":""} ?busy=${!!e.busy}
      @undo=${()=>void this.undoToast()} @dismiss=${()=>!e.busy&&(this.toast=null)}></nvr-undo-toast>`):d}patch(e){this.filters={...this.filters,...e}}select(e,t,s,a){return o`<sw-field><select aria-label=${e} data-nvr-filter=${a} .value=${this.filters[t]} @change=${i=>this.patch({[t]:i.target.value})}>
      ${s.map(([i,r])=>o`<option value=${i} ?selected=${i===this.filters[t]}>${r}</option>`)}
    </select></sw-field>`}renderToolbar(e,t){const s=this.filters;return o`<div class="toolbar" data-nvr-toolbar>
      <sw-field class="search"><input type="search" placeholder=${w("חיפוש מצלמה, קידוד, רזולוציה")} aria-label=${w("חיפוש")} data-nvr-search .value=${s.q} @input=${a=>this.patch({q:a.target.value})} /></sw-field>
      ${this.multiRecorder?o`<sw-field><select aria-label="NVR" data-nvr-filter="recorder" .value=${this.recorderFilter} @change=${a=>this.recorderFilter=a.target.value}>
            <option value="" ?selected=${!this.recorderFilter}>${w("כל ה־NVR")}</option>
            ${this.recorderIds().map(a=>o`<option value=${a} ?selected=${a===this.recorderFilter}>${this.recorderName(a)}</option>`)}
          </select></sw-field>`:d}
      ${this.select(w("קידוד"),"codec",[["",w("כל הקידודים")],["h264","H.264"],["h265","H.265"],["other",w("אחר")]],"codec")}
      ${this.select(w("סוג זרם"),"role",[["",w("כל הזרמים")],["main",w("ראשי")],["sub",w("משני")],["other",w("נוסף")]],"role")}
      ${this.select("SVC","svc",[["",w("כל ה־SVC")],["on",w("SVC פעיל")],["off",w("SVC כבוי")],["none",w("ללא SVC")]],"svc")}
      ${this.select("WebRTC","webrtc",[["",w("כל ה־WebRTC")],["ok",w("מתנגן")],["no",w("לא מתנגן")],["unknown",w("לא ידוע")]],"webrtc")}
      ${ra(s)||this.recorderFilter?o`<sw-button size="sm" variant="ghost" data-nvr-clear @click=${()=>{this.filters={...Jt},this.recorderFilter=""}}>${w("נקה")}</sw-button>`:d}
      ${this.data?.can_write&&this.data.can_batch===!0&&!this.data.stale&&!Lt()?o`<sw-button size="sm" data-nvr-encoding-open ?disabled=${this.batchRunning} title=${this.batchRunning?rs:""} @click=${()=>this.openEncoding()}>${w("שינוי קידוד לכמה מצלמות")}</sw-button>`:d}
      <sw-button size="sm" icon="refresh" data-nvr-refresh ?disabled=${this.loading} @click=${()=>void this.load()}>${w("רענון")}</sw-button>
      <span class="count" data-nvr-count>${ra(s)||this.recorderFilter?w("{shown} מתוך {total} זרמים",{shown:e,total:t}):w("{n} זרמים",{n:t})}</span>
    </div>`}headerCell(e){const t=this.sort.key===e.sort,s=t?this.sort.dir==="asc"?"ascending":"descending":"none";return o`<th scope="col" class=${e.id==="channel"?"c-chan":""} aria-sort=${s} data-col=${e.id}>
      ${e.sort?o`<button type="button" data-nvr-sort=${e.sort} @click=${()=>this.sort=gn(this.sort,e.sort)}>${e.label}<span class="arrow" aria-hidden="true">${t?this.sort.dir==="asc"?"▲":"▼":""}</span></button>`:o`<span style="padding:9px 10px;display:inline-block">${e.label}</span>`}
    </th>`}verdict(e){const t=e.stream?.webrtc??"unknown",s=e.stream!==null;return o`<span class="v ${s?t:"unknown"}" role="img" aria-label=${s?aa[t]:we} title=${s?aa[t]:""} data-verdict=${s?t:"none"}>${s?t==="ok"?tl:t==="no"?sl:we:we}</span>`}renderRow(e,t){const s=e[t],a=s.stream,i=vn(e,t),r=this.lines.get(s.key);return o`<tr class="${i?"first":"repeat"} ${s.enabledInArx?"":"off"} ${s.online===!1?"down":""}" data-stream-row data-camera=${s.cameraKey} data-stream=${a?.stream_ref??""}>
      <td class="muted c-chan" data-col="channel"><span class="ltr">${s.channel}</span></td>
      <td data-col="camera"><span class="cam">${s.online===!1?o`<span class="dot" title=${w("לא מקוונת")} data-offline></span>`:d}${s.cameraName}</span>${this.multiRecorder?o`<span class="muted" data-nvr-recorder> · ${this.recorderName(s.recorderId)}</span>`:d}<span class="chan muted"> ${w("ערוץ")} <span class="ltr">${s.channel}</span></span></td>
      <td data-col="role">${a?de[a.role]:o`<span class="muted" data-unread>${w("לא נקרא")}</span>`}</td>
      <td data-col="codec"><span class="ltr">${this.codecCell(a)}${a?.profile?o` <bdi class="muted">${a.profile}</bdi>`:d}</span></td>
      <td data-col="svc">${this.renderSvc(s)}</td>
      <td data-col="resolution"><bdi class="ltr">${ws(a)}</bdi></td>
      <td data-col="fps"><span class="ltr">${ta(a)}</span></td>
      <td data-col="bitrate"><span class="ltr"><bdi>${sa(a)}</bdi>${a?.bitrate_mode&&a.bitrate_kbps?o` <span class="muted">${a.bitrate_mode}</span>`:d}</span></td>
      <td data-col="gop"><span class="ltr">${ia(a?.gop)}</span></td>
      <td data-col="webrtc">${this.verdict(s)}</td>
      ${this.data?.can_write?o`<td data-col="edit" class="act">${this.renderPen(s)}</td>`:d}
    </tr>${r?o`<tr class="msg" data-row-line-row><td colspan=${Oa.length+1} data-nvr-line role="status">${r}</td></tr>`:d}`}codecCell(e){const t=e?.codec_plus||e?.smart_codec?Ui(je(e)):"",s=[ea(e)?Ki:"",t].filter(Boolean).join(" · ");return ea(e)?o`<bdi class="h265" data-h265-badge ?data-smart-codec=${!!t} title=${s} aria-label=${`${je(e)} · ${s}`}>${je(e)}</bdi>`:t?o`<bdi data-smart-codec title=${s} aria-label=${`${je(e)} · ${s}`}>${je(e)}</bdi>`:o`<bdi>${je(e)}</bdi>`}renderCard(e){const t=e.stream;return o`<div class="card ${e.enabledInArx?"":"off"} ${e.online===!1?"down":""}" data-stream-card data-camera=${e.cameraKey} data-stream=${t?.stream_ref??""}>
      <div class="head"><span class="cam">${e.online===!1?o`<span class="dot" title=${w("לא מקוונת")}></span>`:d}${e.cameraName}</span>${this.multiRecorder?o`<span class="muted" data-nvr-recorder>${this.recorderName(e.recorderId)}</span>`:d}<span class="muted">${w("ערוץ")} <span class="ltr">${e.channel}</span></span><span style="margin-inline-start:auto;display:inline-flex;align-items:center;gap:6px">${this.verdict(e)}${this.renderPen(e)}</span></div>
      ${t?o`<div class="line"><span>${de[t.role]}</span><span class="ltr">${this.codecCell(t)}</span><bdi class="ltr">${ws(t)}</bdi><span class="ltr">${ta(t)}</span></div>
          <div class="line facts"><span class="svcline">SVC ${this.renderSvc(e)}</span><bdi class="ltr">${sa(t)}${t.bitrate_mode&&t.bitrate_kbps?` ${t.bitrate_mode}`:""}</bdi><span>GOP <span class="ltr">${ia(t.gop)}</span></span>${t.profile?o`<bdi class="ltr muted">${t.profile}</bdi>`:d}</div>`:o`<div class="line muted" data-unread>${w("לא נקרא")}</div>`}
      ${this.lines.get(e.key)?o`<div class="msgline" data-nvr-line role="status">${this.lines.get(e.key)}</div>`:d}
    </div>`}renderBody(){const e=this.data;if(!e)return d;const t=cn(e.cameras),s=this.multiRecorder?this.recorderFilter:"",a=mn(fn(s?t.filter(n=>n.recorderId===s):t,this.filters),this.sort),i=bn(t),r=t.length?a.length?o`<div class="wrap" data-nvr-table>
              <table>
                <thead><tr>${Oa.map(n=>this.headerCell(n))}${e.can_write?o`<th scope="col" data-col="edit"><span class="vh">${w("עריכה")}</span></th>`:d}</tr></thead>
                <tbody>${a.map((n,c)=>this.renderRow(a,c))}</tbody>
              </table>
            </div>
            <div class="cards" data-nvr-cards>${a.map(n=>this.renderCard(n))}</div>`:o`<sw-state-panel icon="filter" state="empty" heading=${w("אין זרמים שמתאימים לסינון.")} actionLabel=${w("נקה סינון")} data-nvr-no-match @action=${()=>this.filters={...Jt}}></sw-state-panel>`:o`<sw-state-panel icon="camera" state="empty" heading=${w("לא נמצאו מצלמות ב־NVR.")} actionLabel=${w("רענן")} data-nvr-empty @action=${()=>void this.load()}></sw-state-panel>`;return o`
      ${this.batchRunning&&this.batch?this.renderStrip(this.batch):d}
      ${e.stale?o`<div class="note" data-nvr-stale role="status"><span>${Ra}</span><sw-button size="sm" data-nvr-retry ?disabled=${this.loading} @click=${()=>void this.load()}>${w("נסה שוב")}</sw-button></div>`:d}
      ${t.length?this.renderToolbar(a.length,i.streams):d}
      ${r}`}renderStrip(e){const t=Bt(e);return o`<div class="note" data-nvr-batch-strip role="status"><span data-nvr-batch-strip-text>${rs} · <span class="ltr">${t.processed}</span> ${w("מתוך")} <span class="ltr">${t.total}</span></span><sw-button size="sm" data-nvr-batch-show @click=${()=>this.batchEl()?.show()}>${w("הצג")}</sw-button></div>`}renderBatch(){const e=this.data;return e?.can_write?o`<nvr-camera-batch .candidates=${this.batchCandidates()} .info=${this.cameraInfo()} .streams=${this.streamRoles()}
      @batch-change=${t=>this.batch=t.detail.batch}
      @batch-finished=${t=>this.onBatchFinished(t.detail.batch)}
      @batch-refresh=${()=>void this.load()}
      @verify-report=${t=>this.openReport(t.detail.batchId)}
      @encoding-open=${()=>this.openEncoding()}></nvr-camera-batch>
      ${e.can_batch===!0?o`<nvr-encoding-batch .rows=${Eo(e.cameras,this.details,e.stale)} .details=${this.details}
            @verify-reports=${()=>this.openReport(null)}
            @encoding-started=${t=>void this.batchEl()?.followBatch(t.detail.batch)}></nvr-encoding-batch>
          <nvr-verify-report .info=${this.cameraInfo()} .streams=${this.streamRoles()}></nvr-verify-report>`:d}`:d}subheading(){if(this.multiRecorder)return this.recorderFilter?this.recorderName(this.recorderFilter):w("{n} מקליטים",{n:this.recorderIds().length});const e=this.recorder;return e?[e.name,e.model].filter(Boolean).join(" · "):""}render(){const e=this.failure;let t;return this.loading&&!this.data?t=o`<sw-state-panel state="loading" data-nvr-loading></sw-state-panel>`:e?.status===403?t=o`<sw-state-panel state="forbidden" data-nvr-forbidden></sw-state-panel>`:e?.code==="nvr_not_configured"?t=o`<sw-state-panel icon="camera" state="empty" heading=${w("אין NVR מחובר")} actionLabel=${w("לחיבורים")} data-nvr-none @action=${()=>window.location.hash="#/system/setup"}></sw-state-panel>`:e?t=o`<sw-state-panel state="error" heading=${w("ה־NVR אינו זמין.")} hint=${e.status===503?"":e.message} actionLabel=${w("נסה שוב")} data-nvr-error @action=${()=>void this.load()}></sw-state-panel>`:t=this.renderBody(),o`<sw-page crumbs=${w("הגדרות | אבטחה")} heading=${w("הגדרות מצלמות")} subheading=${this.subheading()}><div data-nvr-cameras data-state=${this.loading&&!this.data?"loading":e?"error":this.data?.stale?"stale":"ready"} style="display:contents">${t}</div></sw-page>
      ${this.data?.can_write?this.renderEditor():d}
      ${this.renderBatch()}
      <nvr-confirm .model=${this.confirm?.model??null} @confirm=${()=>void this.confirmed()} @cancel=${()=>this.confirm=null} @extra=${()=>this.openBatch()}></nvr-confirm>
      ${this.renderToast()}`}};F.styles=[N`
    :host {
      display: block;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    .toolbar sw-field {
      inline-size: 150px;
    }
    .toolbar sw-field.search {
      inline-size: 240px;
    }
    .count {
      margin-inline-start: auto;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
    }
    .note {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      padding: 8px 12px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-stale-soft);
      color: var(--sw-text);
      font-size: var(--sw-fs-sm);
    }
    .wrap {
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      box-shadow: var(--sw-shadow-1);
      overflow-x: auto;
      max-inline-size: 100%;
    }
    table {
      inline-size: 100%;
      border-collapse: collapse;
      font-size: var(--sw-fs-sm);
    }
    th,
    td {
      padding: 8px 10px;
      text-align: start;
      border-block-end: 1px solid var(--sw-border);
      vertical-align: middle;
      white-space: nowrap;
    }
    th {
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-medium);
      font-size: var(--sw-fs-xs);
      background: var(--sw-surface);
      padding: 0;
    }
    th button {
      all: unset;
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 9px 10px;
      cursor: pointer;
      color: inherit;
      font: inherit;
    }
    th button:hover,
    th[aria-sort='ascending'] button,
    th[aria-sort='descending'] button {
      color: var(--sw-text);
    }
    th button:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: -2px;
      border-radius: var(--sw-r-2xs);
    }
    .arrow {
      inline-size: 8px;
      font-size: var(--sw-fs-2xs);
      color: var(--sw-accent-text);
    }
    tbody tr.first td {
      border-block-start: 2px solid var(--sw-border);
    }
    tbody tr:first-child td {
      border-block-start: 0;
    }
    tbody tr:last-child td {
      border-block-end: 0;
    }
    tbody tr:hover {
      background: var(--sw-surface-2);
    }
    .ltr {
      direction: ltr;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
      display: inline-block;
    }
    .muted {
      color: var(--sw-text-3);
    }
    /* LIVE-H265-2341: the H.265 badge (its title carries the Hebrew hint) */
    .h265 {
      display: inline-block;
      padding: 0 6px;
      border-radius: 999px;
      background: var(--sw-warning-soft);
      color: var(--sw-text);
      font-size: var(--sw-fs-2xs);
      font-weight: var(--sw-fw-semibold);
      cursor: help;
    }
    .repeat .cam {
      color: var(--sw-text-3);
    }
    .off .cam {
      color: var(--sw-text-3);
    }
    .dot {
      display: inline-block;
      inline-size: 7px;
      block-size: 7px;
      border-radius: 50%;
      background: var(--sw-text-3);
      margin-inline-end: 6px;
      vertical-align: middle;
    }
    .v {
      display: inline-grid;
      place-items: center;
      inline-size: 22px;
      block-size: 22px;
      border-radius: 50%;
    }
    .v.ok {
      color: var(--sw-success-text);
      background: var(--sw-success-soft);
    }
    .v.no {
      color: var(--sw-danger-text);
      background: var(--sw-danger-soft);
    }
    .v.unknown {
      color: var(--sw-text-3);
    }
    .chan {
      display: none;
      font-size: var(--sw-fs-xs);
    }
    /* tablet widths: the channel folds into the camera cell and the cells tighten, so all columns fit without scrolling */
    @media (max-width: 1100px) {
      .c-chan {
        display: none;
      }
      .chan {
        display: inline;
      }
      th button {
        padding: 8px 6px;
      }
      td {
        padding: 7px 6px;
      }
    }
    /* S2: the SVC switch, the pencil, the pending spinner and the one muted line under a row */
    .vh {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    td.act {
      inline-size: 1%;
      text-align: end;
    }
    .swc {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    sw-toggle {
      vertical-align: middle;
    }
    .spin {
      inline-size: 14px;
      block-size: 14px;
      border-radius: 50%;
      border: 2px solid var(--sw-border-strong);
      border-block-start-color: var(--sw-accent);
      animation: nvr-spin 0.8s linear infinite;
    }
    @keyframes nvr-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .spin {
        animation: none;
      }
    }
    .pen {
      all: unset;
      box-sizing: border-box;
      display: inline-grid;
      place-items: center;
      inline-size: 32px;
      block-size: 32px;
      border-radius: var(--sw-r-sm);
      color: var(--sw-text-2);
      cursor: pointer;
    }
    .pen:hover:not([disabled]) {
      background: var(--sw-surface-3);
      color: var(--sw-text);
    }
    .pen:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: -2px;
    }
    .pen[disabled] {
      opacity: 0.45;
      cursor: not-allowed;
    }
    tr.msg td {
      white-space: normal;
      color: var(--sw-text-2);
      background: var(--sw-surface-2);
      font-size: var(--sw-fs-sm);
      padding-block: 6px;
    }
    .msgline {
      color: var(--sw-text-2);
      background: var(--sw-surface-2);
      border-radius: var(--sw-r-sm);
      padding: 6px 8px;
      font-size: var(--sw-fs-sm);
    }
    .svcline {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    /* touch layouts: the switch's box and the pencil are 44 px targets */
    @media (max-width: 1100px) {
      sw-toggle {
        padding: 10px 1px;
      }
      .pen {
        inline-size: 44px;
        block-size: 44px;
      }
      /* the toolbar's fields and the sort headers are 44 px targets in touch layouts (layout guard) */
      .toolbar sw-field select,
      .toolbar sw-field input {
        min-block-size: 44px;
      }
      th button {
        min-block-size: 44px;
        min-inline-size: 44px;
        justify-content: center;
      }
    }
    .cards {
      display: none;
    }
    .card {
      display: grid;
      gap: 3px;
      padding: 10px 12px;
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      box-shadow: var(--sw-shadow-1);
      font-size: var(--sw-fs-sm);
    }
    .card .head {
      display: flex;
      align-items: center;
      gap: 6px;
      font-weight: var(--sw-fw-semibold);
    }
    .card .line {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      align-items: center;
    }
    .card .facts {
      color: var(--sw-text-2);
    }
    @media (max-width: 767px) {
      .wrap {
        display: none;
      }
      .cards {
        display: grid;
        gap: 8px;
      }
      .toolbar sw-field,
      .toolbar sw-field.search {
        inline-size: calc(50% - 4px);
      }
      .toolbar sw-field.search {
        inline-size: 100%;
      }
      .count {
        inline-size: 100%;
        margin: 0;
      }
    }
    /* S2: with the switch and pencil columns the table needs about 900 px; a holder of nvr.configure gets the cards below that */
    @media (max-width: 899px) {
      :host([data-rw]) .wrap {
        display: none;
      }
      :host([data-rw]) .cards {
        display: grid;
        gap: 8px;
      }
      :host([data-rw]) .toolbar sw-field,
      :host([data-rw]) .toolbar sw-field.search {
        inline-size: calc(50% - 4px);
      }
      :host([data-rw]) .toolbar sw-field.search {
        inline-size: 100%;
      }
      :host([data-rw]) .count {
        inline-size: 100%;
        margin: 0;
      }
    }
    /* R5-LIVE-297 (the HOMEFABLE method on the cameras settings, columns and order untouched): the table is the one card of the screen
       (radius lg); its head is a tinted band with 12.5 px semibold labels instead of grey 11 px; each camera opens with its name in
       14 px bold heading ink and its second stream is quieter; a camera that is down is a FILLED offline row (the tint across the
       row, a solid dot) instead of a 7 px grey dot; the pencil is a raised key that sinks on press; the count is a bold numeral;
       row and key hovers only under a fine pointer */
    .wrap {
      border-radius: var(--sw-r-lg);
    }
    th {
      background: var(--sw-surface-2);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
    }
    th button {
      padding-block: 11px;
    }
    td {
      padding-block: 10px;
    }
    tbody tr.first td[data-col='camera'] .cam {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
    }
    tbody tr.repeat td {
      color: var(--sw-text-2);
    }
    tbody tr.first td {
      border-block-start: 1px solid var(--sw-border-strong);
    }
    tbody tr:first-child td {
      border-block-start: 0;
    }
    tbody tr.down td {
      background: color-mix(in srgb, var(--sw-offline) 26%, var(--sw-surface)); /* loop 1: 16 % vanished on white */
    }
    tbody tr.down td[data-col='camera'] .cam {
      color: var(--sw-text-2);
    }
    .dot {
      inline-size: 9px;
      block-size: 9px;
      background: var(--sw-offline);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--sw-offline) 30%, transparent);
      margin-inline-end: 8px;
    }
    tbody tr:hover {
      background: transparent;
    }
    @media (hover: hover) and (pointer: fine) {
      tbody tr:not(.msg):hover td {
        background: var(--sw-surface-2);
      }
      tbody tr.down:hover td {
        background: color-mix(in srgb, var(--sw-offline) 24%, var(--sw-surface));
      }
    }
    .v {
      inline-size: 26px;
      block-size: 26px;
    }
    .count {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
    }
    .pen {
      border: 1px solid var(--sw-border);
      background: var(--sw-surface);
      color: var(--sw-heading);
      box-shadow: var(--sw-shadow-1);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      transition: background-color var(--sw-t-fast) var(--sw-ease), box-shadow var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    .pen:hover:not([disabled]) {
      background: var(--sw-surface);
      color: var(--sw-heading);
    }
    @media (hover: hover) and (pointer: fine) {
      .pen:hover:not([disabled]) {
        background: var(--sw-surface-2);
        box-shadow: var(--sw-shadow-2);
      }
    }
    .pen:active:not([disabled]) {
      transform: scale(var(--sw-press-scale, 0.92));
      box-shadow: none;
      background: var(--sw-pressed-wash);
    }
    .pen[disabled] {
      box-shadow: none;
      background: transparent;
    }
    .card {
      gap: 6px;
      padding: 12px 14px;
      border-radius: var(--sw-r-lg);
    }
    .card .head .cam {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
    }
    .card .line:not(.facts) {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    .card .facts {
      padding: 6px 10px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
    }
    /* break-ui (cams-worst, 390 px): a long camera name ran past the card's edge and pushed the WebRTC mark and the pencil off the
       screen - the name takes the head's first line and wraps, the mark and the pencil keep their own line end */
    .card .head {
      flex-wrap: wrap;
    }
    .card .head .cam {
      flex: 1 1 auto;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    /* break-ui (desktop): a long name widened the whole table into a sideways scroll - the name is clamped to one line at 280 px */
    td[data-col='camera'] .cam {
      display: inline-block;
      max-inline-size: 280px;
      overflow: hidden;
      text-overflow: ellipsis;
      vertical-align: middle;
    }
    .card.down {
      background: color-mix(in srgb, var(--sw-offline) 26%, var(--sw-surface));
    }
    @media (prefers-reduced-motion: reduce) {
      .pen:active:not([disabled]) {
        transform: none;
      }
    }
    /* R5-LIVE-297 Fable pass (the Opus table still read as hairlines at one weight): the head is a 13 px / 700 band in the heading ink
       on surface-3; a camera's rows are separated by a 6 px step in the page tone (no 1 px line between cameras); the camera's name is
       15 px / 800, its main stream's codec and resolution 14 px / 700 in the heading ink, the second stream quiet; the WebRTC mark 28
       px; the pencil a 36 px raised key; the phone card's stream word is a filled tag */
    .wrap {
      border-color: transparent;
      box-shadow: var(--sw-shadow-2);
    }
    th {
      background: var(--sw-surface-3);
      color: var(--sw-heading);
      font-weight: var(--sw-fw-bold);
    }
    th button {
      padding-block: 12px;
    }
    td {
      padding-block: 11px;
      border-block-end: 0;
    }
    tbody tr.first td {
      border-block-start: 6px solid var(--sw-bg);
    }
    tbody tr:first-child td {
      border-block-start: 0;
    }
    tbody tr.first td[data-col='camera'] .cam {
      font-size: var(--sw-fs-lg);
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    tbody tr.first td[data-col='codec'],
    tbody tr.first td[data-col='resolution'] {
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
    }
    tbody tr.repeat td {
      background: var(--sw-surface-2);
    }
    tbody tr.repeat td[data-col='camera'] .cam {
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-medium);
    }
    tbody tr.down td,
    tbody tr.down.repeat td {
      background: color-mix(in srgb, var(--sw-offline) 26%, var(--sw-surface));
    }
    .v {
      inline-size: 28px;
      block-size: 28px;
    }
    .pen {
      inline-size: 36px;
      block-size: 36px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
    }
    .count {
      font-size: var(--sw-fs-lg);
      font-weight: 800;
    }
    .card {
      border-color: transparent;
      box-shadow: var(--sw-shadow-2);
    }
    .card .head .cam {
      font-size: var(--sw-fs-lg);
      font-weight: 800;
    }
    .card .line:not(.facts) > :first-child {
      display: inline-flex;
      align-items: center;
      min-block-size: 24px;
      padding: 0 10px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      font-size: var(--sw-fs-sm);
    }
    @media (max-width: 1100px) {
      .pen {
        inline-size: 44px;
        block-size: 44px;
      }
      /* GATE-FIX-2270: at a tablet width the R5 band (13 px / 700 labels) and the 15 px / 800 name widened the table past its card
         (a sideways scroll at 820 px); there the labels keep the compact 11 px size and the name and the main stream's codec and
         resolution the table's own size (the name still bold) - all still in the heading ink */
      th {
        font-size: var(--sw-fs-xs);
      }
      tbody tr.first td[data-col='camera'] .cam {
        font-size: inherit;
      }
      tbody tr.first td[data-col='codec'],
      tbody tr.first td[data-col='resolution'] {
        font-weight: var(--sw-fw-regular);
      }
    }
  `,bt];G([p()],F.prototype,"data",2);G([p()],F.prototype,"recorder",2);G([p()],F.prototype,"recorders",2);G([p()],F.prototype,"recorderFilter",2);G([p()],F.prototype,"loading",2);G([p()],F.prototype,"failure",2);G([p()],F.prototype,"filters",2);G([p()],F.prototype,"sort",2);G([p()],F.prototype,"details",2);G([p()],F.prototype,"busy",2);G([p()],F.prototype,"lines",2);G([p()],F.prototype,"confirm",2);G([p()],F.prototype,"editing",2);G([p()],F.prototype,"toast",2);G([p()],F.prototype,"batch",2);F=G([M("system-security-cameras")],F);const ns=encodeURIComponent,dt={readMask:e=>P(`cameras/${ns(e)}/privacy-mask`),previewMasks:e=>E("nvr/privacy-masks/preview",{items:e}),applyMasks:e=>E("nvr/privacy-masks/apply",{items:e,confirm:!0}),changes:(e,t=20)=>P(`nvr/changes?camera_id=${ns(e)}&limit=${t}`),undoChange:e=>E(`nvr/changes/${ns(e)}/rollback`,{confirm:!0})},Kt={tab:"מסכות פרטיות",crumbs:"הגדרות | אבטחה",heading:"מסכות פרטיות",cameras:"מצלמות",camera_edited:"נערכה",snapshot_alt:"תמונה מהמצלמה {name}",no_picture:"אין תמונה מהמצלמה",mask_on:"מסכה פעילה",add_region:"הוספת אזור",delete_region:"מחיקת אזור",discard:"ביטול השינויים",region_n:"אזור {n}",region_poly:"אזור {n} (צורה חופשית)",regions_count:"{n} מתוך {max} אזורים",region_keys:"חצים מזיזים. Shift וחצים משנים גודל. Delete מוחק.",corner:"פינה {name}",corner_tl:"שמאלית עליונה",corner_tr:"ימנית עליונה",corner_bl:"שמאלית תחתונה",corner_br:"ימנית תחתונה",review:"בדיקת השינויים ({n})",reviewing:"קורא את המצלמות…",back:"חזרה לעריכה",next:"המשך לאישור",write:"כתיבה ל־NVR",cancel:"ביטול",preview_title:"לפני ואחרי",before:"לפני",after:"אחרי",st_ready:"ייכתב",st_unchanged:"ללא שינוי",st_invalid:"לא תקין",st_skipped:"לא ייכתב",st_conflict:"לא ייכתב - התנגשות",confirm_title:"כתיבת מסכות פרטיות",confirm_lead:"המסכה מכסה את התמונה בצפייה החיה ובהקלטה. הכתיבה נשלחת רק עכשיו, פעם אחת.",confirm_count:"{n} מצלמות ייכתבו",confirm_count_one:"מצלמה אחת תיכתב",applying:"כותב…",result_title:"תוצאות הכתיבה",res_applied:"נכתב ואומת",res_unchanged:"ללא שינוי",res_skipped:"לא נכתב",res_failed:"הכתיבה נכשלה",res_not_attempted:"לא נוסה",restored:"המקור הוחזר",not_restored:"המקור לא אומת, יש לבדוק במצלמה",undo:"ביטול הכתיבה",undoing:"מחזיר…",undone:"הוחזר למצב הקודם",done:"סיום",log_title:"היסטוריית שינויים",log_empty:"עדיין לא נכתבו מסכות במצלמה הזו",log_applied:"נכתב",log_rolled_back:"בוטל",log_failed:"נכשל",log_diverged:"לא אומת",log_other:"אחר",off_switch:"כתיבת מסכות פרטיות כבויה בהגדרות המערכת, ולכן אפשר רק לצפות. מנהל מערכת יכול להפעיל אותה.",off_perm:"אין לך הרשאה לשנות מסכות פרטיות, ולכן אפשר רק לצפות.",off_nvr_writes:"שינויי הגדרות ב־NVR של המצלמה הזו כבויים, ולכן אפשר רק לצפות. אפשר להפעיל אותם בהגדרות החיבור של ה־NVR.",off_remote:"מסכות פרטיות משתנות רק ברשת המקומית, ולכן אפשר רק לצפות.",loading:"טוען",retry:"נסו שוב",err_cameras:"רשימת המצלמות לא נטענה",err_mask:"המסכה של המצלמה לא נקראה",forbidden:"אין הרשאה לצפות במסכות פרטיות",empty_cameras:"אין מצלמות לעריכה",inv_need_region:"מסכה פעילה צריכה לפחות אזור אחד",inv_too_many:"מותרים עד {max} אזורים",inv_too_small:"אזור קטן מדי",e_feature_disabled:"כתיבת מסכות פרטיות כבויה בהגדרות המערכת.",e_forbidden:"אין הרשאה לפעולה הזו.",e_stale:"המסכה במצלמה השתנתה מאז הבדיקה. יש לבדוק שוב.",e_validation:"המסכה אינה תקינה למצלמה הזו.",e_nvr_not_supported:"המצלמה אינה תומכת במסכות פרטיות.",e_source_forbidden:"המצלמה אינה זמינה לכתיבה.",e_changed_since:"המסכה במצלמה שונתה מאז, ולכן אין החזרה אוטומטית.",e_not_rollbackable:"אי אפשר להחזיר את השינוי הזה.",e_nvr_verify_mismatch:"ההחזרה לא אומתה. יש לבדוק את המצלמה.",e_nvr_writes_off:"שינויי הגדרות ב־NVR של המצלמה הזו כבויים. אפשר להפעיל אותם בהגדרות החיבור של ה־NVR.",e_too_many_regions:"המצלמה תחזיק {needed} אזורים, והמכשיר מאפשר עד {max}.",e_generic:"הפעולה נכשלה. לא נשלח דבר נוסף.",sw_label:"כתיבת מסכות פרטיות ל-NVR",sw_confirm:"שום דבר לא נכתב לפני לחיצה על כפתור הכתיבה בכל פעם.",sw_turn_on:"הפעלה",sw_saving:"שומר…",sw_err:"השינוי לא נשמר. נסו שוב."},wi=_e("en","i18n/privacy-mask","en"),mi=_e("ar","i18n/privacy-mask","ar"),gi=_e("ru","i18n/privacy-mask","ru"),al={he:Kt,en:wi,ar:mi,ru:gi},il=["ar","ru"];function As(){return Pe(["en","ar","ru"])}function g(e,t,s=As()){const a=al[s][e]??Kt[e]??e;return gt(a,t)}function st(e,t=As()){const s=`e_${e}`;return s in Kt?g(s,void 0,t):g("e_generic",void 0,t)}function rl(e,t=As()){return e.reason==="too_many_regions"?g("e_too_many_regions",{max:e.details?.max_regions??"?",needed:e.details?.needed??"?"},t):st(e.reason??"generic",t)}mt("i18n/privacy-mask",{he:Kt,en:wi,ar:mi,ru:gi},il);const U=4,os={width:704,height:576},bi=e=>[[e.x,e.y],[e.x+e.w,e.y],[e.x+e.w,e.y+e.h],[e.x,e.y+e.h]];function nl(e){if(e.length!==4)return null;const t=[...new Set(e.map(n=>n[0]))],s=[...new Set(e.map(n=>n[1]))];if(t.length!==2||s.length!==2||new Set(e.map(n=>`${n[0]},${n[1]}`)).size!==4)return null;const i=Math.min(...t),r=Math.min(...s);return{x:i,y:r,w:Math.max(...t)-i,h:Math.max(...s)-r}}let ol=0;const zs=()=>`r${++ol}`;function ll(e,t){return{enabled:e,regions:t.map(s=>({key:zs(),rect:nl(s.points),points:s.points.map(a=>[a[0],a[1]])}))}}const Ea=e=>({enabled:e.enabled,regions:e.regions.map(t=>({key:t.key,rect:t.rect?{...t.rect}:null,points:t.points.map(s=>[...s])}))}),Oe=(e,t,s)=>Math.min(s,Math.max(t,e));function Is(e,t){const s=Oe(Math.round(e.w),U,t.width),a=Oe(Math.round(e.h),U,t.height);return{x:Oe(Math.round(e.x),0,t.width-s),y:Oe(Math.round(e.y),0,t.height-a),w:s,h:a}}const dl=(e,t=!1)=>({x:Math.max(1,Math.round(e.width/(t?10:100))),y:Math.max(1,Math.round(e.height/(t?10:100)))}),cl=e=>e==="ArrowLeft"||e==="ArrowRight"||e==="ArrowUp"||e==="ArrowDown";function pl(e,t,s,a,i=!1){const r=dl(a,i),n=t==="ArrowLeft"?-r.x:t==="ArrowRight"?r.x:0,c=t==="ArrowUp"?-r.y:t==="ArrowDown"?r.y:0;return Is(s?{...e,w:e.w+n,h:e.h+c}:{...e,x:e.x+n,y:e.y+c},a)}function hl(e,t,s,a,i){const r=t==="tl"||t==="bl",n=t==="tl"||t==="tr",c=r?e.x+e.w:e.x,f=n?e.y+e.h:e.y,h=Oe(Math.round(s),0,i.width),y=Oe(Math.round(a),0,i.height);let $=Math.min(c,h),j=Math.max(c,h),J=Math.min(f,y),ke=Math.max(f,y);return j-$<U&&(h<c?($=Math.max(0,c-U),j=$+U):(j=Math.min(i.width,c+U),$=j-U)),ke-J<U&&(y<f?(J=Math.max(0,f-U),ke=J+U):(ke=Math.min(i.height,f+U),J=ke-U)),{x:$,y:J,w:j-$,h:ke-J}}function Ca(e,t,s,a,i){const r=Oe(Math.round(Math.min(e,s)),0,i.width),n=Oe(Math.round(Math.max(e,s)),0,i.width),c=Oe(Math.round(Math.min(t,a)),0,i.height),f=Oe(Math.round(Math.max(t,a)),0,i.height);return n-r>=U&&f-c>=U?{x:r,y:c,w:n-r,h:f-c}:null}function ul(e,t){const s=Math.round(e.width/5),a=Math.round(e.height/5),i=t%5*Math.round(e.width/25);return Is({x:Math.round((e.width-s)/2)+i,y:Math.round((e.height-a)/2)+i,w:s,h:a},e)}const fl=e=>JSON.stringify(e.map(t=>[t[0],t[1]]).sort((t,s)=>t[0]-s[0]||t[1]-s[1])),Ta=e=>e.map(t=>fl(t.points)).sort();function wl(e,t){return e.enabled===t.enabled&&JSON.stringify(Ta(e.regions))===JSON.stringify(Ta(t.regions))}const ml=e=>e.rect?bi(e.rect):e.points,La=e=>({enabled:e.enabled,regions:e.regions.map(t=>({points:ml(t)}))}),gl=(e,t)=>!wl(La(e),La(t));function bl(e,t,s){if(e.regions.length>t)return"too_many";if(e.enabled&&e.regions.length===0)return"need_region";for(const a of e.regions)if(a.rect&&(a.rect.w<U||a.rect.h<U||a.rect.x<0||a.rect.y<0||a.rect.x+a.rect.w>s.width||a.rect.y+a.rect.h>s.height))return"too_small";return null}function Na(e,t,s){return{camera_id:e,enabled:t.enabled,regions:t.regions.map(a=>({points:a.rect?bi(a.rect):a.points})),...s?{etag:s}:{}}}function Ma(e,t){const s=(a,i)=>`${(a/i*100).toFixed(3)}%`;return{left:s(e.x,t.width),top:s(e.y,t.height),width:s(e.w,t.width),height:s(e.h,t.height)}}const Pa=e=>e.map(t=>`${t[0]},${t[1]}`).join(" "),Aa=e=>(e?.regions??[]).map(t=>t.points);function vl(e){const t=e.find(s=>s.kind==="privacy_mask");return t&&t.status==="applied"&&!t.rollback_of?t:null}var $l=Object.defineProperty,yl=Object.getOwnPropertyDescriptor,C=(e,t,s,a)=>{for(var i=a>1?void 0:a?yl(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&$l(t,s,i),i};const _l=["tl","tr","bl","br"],xl=new Set(["drafts","ghost","regionKey"]);let S=class extends I{constructor(){super(...arguments),this.cameras=null,this.failure=null,this.loading=!0,this.selected="",this.loaded=new Map,this.drafts=new Map,this.regionKey="",this.step="edit",this.preview=null,this.previewed=new Map,this.previewing=!1,this.confirmOpen=!1,this.applying=!1,this.applied=null,this.line="",this.ghost=null,this.history=null,this.undoing="",this.undone=new Set,this.brokenShot=new Set,this.switchOn=null,this.switchAsk=!1,this.switchBusy=!1,this.switchErr=!1,this.avail=0,this.drag=null,this.onResize=()=>{this.scroller=null,this.measure()},this.scroller=null,this.historyReads=new Wi,this.addRegion=()=>{this.edit((e,t)=>{const s=this.cur;if(!s||e.regions.length>=s.view.max_regions)return;const a=zs();e.regions.push({key:a,rect:ul(t,e.regions.length),points:[]}),e.enabled||(e.enabled=!0),this.regionKey=a}),this.updateComplete.then(()=>this.shadowRoot?.querySelector(`[data-pm-region="${this.regionKey}"]`)?.focus())},this.discard=()=>{if(this.previewing)return;const e=new Map(this.drafts);e.delete(this.selected),this.drafts=e,this.regionKey=""},this.toggleMask=()=>{this.edit(e=>{e.enabled=!e.enabled})},this.review=async()=>{if(this.canReview){this.previewing=!0,this.line="";try{const e=new Map([...this.drafts.entries()].map(([s,a])=>[s,Ea(a)])),t=[...e.entries()].map(([s,a])=>Na(s,a));this.preview=await dt.previewMasks(t),this.previewed=e,this.step="review"}catch(e){this.line=st(e instanceof z?e.code:"generic")}finally{this.previewing=!1}}},this.backToEdit=()=>{this.preview=null,this.confirmOpen=!1,this.step="edit"},this.write=async()=>{if(this.applying||!this.preview)return;const e=this.readyRows;if(e.length){this.applying=!0,this.line="";try{const t=e.map(a=>{const i=this.previewed.get(a.camera_id);return Na(a.camera_id,i,a.etag)});this.applied=await dt.applyMasks(t),this.confirmOpen=!1,this.step="done";const s=new Map(this.drafts);for(const a of this.applied.results)(a.status==="applied"||a.status==="unchanged")&&s.delete(a.camera_id);this.drafts=s;for(const a of this.applied.results)a.status==="applied"&&this.loadMask(a.camera_id,!0);this.loadHistory(this.selected)}catch(t){this.confirmOpen=!1,this.line=st(t instanceof z?t.code:"generic"),this.step="edit",this.preview=null}finally{this.applying=!1}}},this.undo=async(e,t)=>{if(!this.undoing){this.undoing=e,this.line="";try{await dt.undoChange(e);const s=new Set(this.undone);s.add(e),this.undone=s;const a=new Map(this.drafts);a.delete(t),this.drafts=a,await this.loadMask(t,!0),this.selected===t&&this.loadHistory(t)}catch(s){this.line=st(s instanceof z?s.code:"generic")}finally{this.undoing=""}}},this.finish=()=>{this.applied=null,this.preview=null,this.step="edit",this.loadHistory(this.selected)}}connectedCallback(){super.connectedCallback(),window.addEventListener("resize",this.onResize),this.loadCameras(),this.loadSwitch()}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("resize",this.onResize)}updated(e){this.drag||e.size&&[...e.keys()].every(t=>xl.has(t))||this.measure()}measure(){const e=this.shadowRoot?.querySelector("[data-pm-layout]");if(!e)return;let t=this.scroller&&this.scroller.isConnected&&this.scroller.scrollHeight>this.scroller.clientHeight?this.scroller:null;if(!t){for(let i=e.parentNode;i;i=i instanceof ShadowRoot?i.host:i.parentNode)if(i instanceof Element){const r=getComputedStyle(i).overflowY;if((r==="auto"||r==="scroll")&&i.scrollHeight>i.clientHeight){t=i;break}}this.scroller=t}const s=e.getBoundingClientRect().top+(t?t.scrollTop:window.scrollY),a=Math.round(window.innerHeight-s-24);Math.abs(a-this.avail)>2&&(this.avail=a)}async loadSwitch(){if(!(!X()||Lt()||!Be("system.configure")))try{const e=await Qi();this.switchOn=e.can_edit===!1?null:e.settings["nvr.privacy_mask_write"]==="true"}catch{this.switchOn=null}}async saveSwitch(e){if(!this.switchBusy){this.switchBusy=!0,this.switchErr=!1;try{const t=await Gi({"nvr.privacy_mask_write":e?"true":"false"});this.switchOn=(t.settings?.["nvr.privacy_mask_write"]??(e?"true":"false"))==="true",this.switchAsk=!1}catch{this.switchErr=!0}finally{this.switchBusy=!1}}}onSwitch(){this.switchBusy||this.switchOn===null||(this.switchOn?this.saveSwitch(!1):(this.switchErr=!1,this.switchAsk=!this.switchAsk))}renderSwitch(){return this.switchOn===null||this.step!=="edit"?d:o`<div class="swrow" data-pm-switch-row>
      <sw-toggle class="sw-switch" .checked=${le(!!this.switchOn)} label=${g("sw_label")} data-pm-switch ?disabled=${this.switchBusy||this.applying} @change=${Ye(!!this.switchOn,()=>this.onSwitch())}></sw-toggle>
      ${this.switchAsk&&!this.switchOn?o`<div class="ask" data-pm-switch-ask role="group"><span>${g("sw_confirm")}</span>
            <sw-button size="lg" variant="ghost" data-pm-switch-cancel ?disabled=${this.switchBusy} @click=${()=>this.switchAsk=!1}>${g("cancel")}</sw-button>
            <sw-button size="lg" variant="primary" data-pm-switch-confirm ?disabled=${this.switchBusy} @click=${()=>void this.saveSwitch(!0)}>${this.switchBusy?g("sw_saving"):g("sw_turn_on")}</sw-button></div>`:d}
      ${this.switchErr?o`<span class="err" data-pm-switch-err role="alert">${g("sw_err")}</span>`:d}
    </div>`}async loadCameras(){this.loading=!0;try{if(!X()){this.cameras=[],this.failure=null;return}const e=await Ie().cameras();this.cameras=e.cameras.filter(t=>!!t.camera_id),this.failure=null,this.cameras.length&&!this.selected&&this.select(this.cameras[0].camera_id)}catch(e){this.cameras=null,this.failure={status:e instanceof z?e.status:0,code:e instanceof z?e.code:"network"}}finally{this.loading=!1}}async loadMask(e,t=!1){if(!t&&this.loaded.get(e)&&this.loaded.get(e)!=="error")return;const s=new Map(this.loaded);s.set(e,"loading"),this.loaded=s;try{const a=await dt.readMask(e),i=a.normalized?.width&&a.normalized?.height?{width:a.normalized.width,height:a.normalized.height}:os,r=new Map(this.loaded);r.set(e,{view:a,original:ll(a.enabled,a.regions),frame:i,shot:Date.now()}),this.loaded=r}catch{const a=new Map(this.loaded);a.set(e,"error"),this.loaded=a}}async loadHistory(e){if(this.selected!==e)return;const t=this.historyReads.begin();this.history=null;try{const s=await dt.changes(e,20);this.selected===e&&t()&&(this.history=s.changes.filter(a=>a.kind==="privacy_mask"))}catch{this.selected===e&&t()&&(this.history=[])}}async select(e){this.selected=e,this.regionKey="",this.line="",this.history=null,this.historyReads.cancel(),await this.loadMask(e),this.selected===e&&this.loadHistory(e)}get cur(){const e=this.loaded.get(this.selected);return e&&e!=="error"&&e!=="loading"?e:null}draftFor(e){const t=this.loaded.get(e);return!t||t==="error"||t==="loading"?null:this.drafts.get(e)??t.original}get lock(){const e=this.cur;return e?Lt()?"off_remote":e.view.can_write?e.view.nvr_writes_enabled===!1?"off_nvr_writes":this.switchOn??e.view.write_enabled?"":"off_switch":"off_perm":""}edit(e){const t=this.cur;if(!t||this.lock||this.previewing)return;const s=Ea(this.drafts.get(this.selected)??t.original);e(s,t.frame);const a=new Map(this.drafts);gl(t.original,s)?a.set(this.selected,s):a.delete(this.selected),this.drafts=a}invalidFor(e){const t=this.loaded.get(e),s=this.drafts.get(e);return!t||t==="error"||t==="loading"||!s?null:bl(s,t.view.max_regions,t.frame)}nameOf(e){return this.cameras?.find(t=>t.camera_id===e)?.name??e}deleteRegion(e){const t=this.draftFor(this.selected),s=t?t.regions.findIndex(i=>i.key===e):-1;this.edit(i=>{i.regions=i.regions.filter(r=>r.key!==e)});const a=this.draftFor(this.selected);this.regionKey=a&&a.regions.length?a.regions[Math.min(s,a.regions.length-1)].key:"",this.updateComplete.then(()=>{(this.regionKey?this.shadowRoot?.querySelector(`[data-pm-region="${this.regionKey}"]`):this.shadowRoot?.querySelector("[data-pm-add]")?.shadowRoot?.querySelector("button"))?.focus()})}setRect(e,t){this.edit(s=>{const a=s.regions.find(i=>i.key===e);a&&(a.rect=t)})}framePoint(e){const t=this.cur,s=this.shadowRoot?.querySelector("[data-pm-frame]");if(!t||!s)return null;const a=s.getBoundingClientRect();return!a.width||!a.height?null:{x:(e.clientX-a.left)/a.width*t.frame.width,y:(e.clientY-a.top)/a.height*t.frame.height}}onFrameDown(e){const t=this.cur;if(!t||this.lock||e.button!==0||e.pointerType==="touch"||e.target.closest("[data-pm-region],[data-pm-handle]"))return;const s=this.draftFor(this.selected);if(!s||s.regions.length>=t.view.max_regions)return;const a=this.framePoint(e);a&&(e.currentTarget.setPointerCapture(e.pointerId),this.drag={kind:"draw",key:"",px:a.x,py:a.y,rect:null},this.regionKey="")}onRegionDown(e,t,s){if(this.lock||e.button!==0)return;const a=this.framePoint(e);a&&(e.stopPropagation(),e.currentTarget.setPointerCapture(e.pointerId),this.regionKey=t,this.drag={kind:"move",key:t,px:a.x,py:a.y,rect:s})}onHandleDown(e,t,s,a){if(this.lock||e.button!==0)return;const i=this.framePoint(e);i&&(e.stopPropagation(),e.currentTarget.setPointerCapture(e.pointerId),this.drag={kind:"corner",key:t,px:i.x,py:i.y,rect:s,corner:a})}onPointerMove(e){const t=this.drag,s=this.cur;if(!t||!s)return;const a=this.framePoint(e);a&&(t.kind==="draw"?this.ghost=Ca(t.px,t.py,a.x,a.y,s.frame):t.kind==="move"&&t.rect?this.setRect(t.key,Is({...t.rect,x:t.rect.x+(a.x-t.px),y:t.rect.y+(a.y-t.py)},s.frame)):t.kind==="corner"&&t.rect&&t.corner&&this.setRect(t.key,hl(t.rect,t.corner,a.x,a.y,s.frame)))}onPointerUp(e){const t=this.drag,s=this.cur;if(this.drag=null,!(!t||!s)&&t.kind==="draw"){const a=this.framePoint(e),i=a?Ca(t.px,t.py,a.x,a.y,s.frame):null;if(this.ghost=null,i){const r=zs();this.edit(n=>{n.regions.length>=s.view.max_regions||(n.regions.push({key:r,rect:i,points:[]}),n.enabled=!0)}),this.regionKey=r}}}onRegionKey(e,t){const s=this.cur;if(!s||this.lock)return;const i=this.draftFor(this.selected)?.regions.find(r=>r.key===t);i&&(e.key==="Delete"||e.key==="Backspace"?(e.preventDefault(),this.deleteRegion(t)):cl(e.key)&&i.rect&&(e.preventDefault(),this.setRect(t,pl(i.rect,e.key,e.shiftKey,s.frame,e.ctrlKey||e.metaKey))))}get invalidCameras(){return[...this.drafts.keys()].filter(e=>this.invalidFor(e))}get canReview(){return!this.lock&&!!this.cur&&this.drafts.size>0&&this.invalidCameras.length===0&&!this.previewing}get readyRows(){return(this.preview?.items??[]).filter(e=>e.status==="ready")}regionLabel(e,t){return g(t?"region_n":"region_poly",{n:e+1})}invalidText(e,t){return e==="need_region"?g("inv_need_region"):e==="too_many"?g("inv_too_many",{max:t}):e==="too_small"?g("inv_too_small"):""}renderPicture(e,t){return this.brokenShot.has(e)?o`<div class="nopic">${g("no_picture")}</div>`:o`<img alt="" src=${Yi(e,t)} @error=${()=>this.brokenShot=new Set(this.brokenShot).add(e)} />`}thumb(e,t,s,a){return o`<div class="thumb" style=${`aspect-ratio:${t.width} / ${t.height}`}>
      ${this.renderPicture(e,a)}
      <svg viewBox=${`0 0 ${t.width} ${t.height}`} preserveAspectRatio="none" aria-hidden="true">${s.map(i=>js`<polygon points=${Pa(i)}></polygon>`)}</svg>
    </div>`}renderCameras(){return o`<ul class="cams" data-pm-cameras aria-label=${g("cameras")}>
      ${this.cameras.map(e=>{const t=e.camera_id;return o`<li>
          <button type="button" class="cam" data-pm-camera=${t} aria-current=${t===this.selected?"true":"false"} ?disabled=${this.step!=="edit"} @click=${()=>void this.select(t)}>
            ${this.drafts.has(t)?o`<span class="dot" data-pm-edited aria-hidden="true"></span><span class="vh">${g("camera_edited")}</span>`:d}
            <span>${e.name}</span><bdi>${e.channel}</bdi>
          </button>
        </li>`})}
    </ul>`}renderEditor(){const e=this.cur;if(this.loaded.get(this.selected)==="error")return{main:o`<sw-state-panel state="error" heading=${g("err_mask")} actionLabel=${g("retry")} data-pm-mask-error @action=${()=>void this.loadMask(this.selected,!0)}></sw-state-panel>`,insp:d,foot:d};if(!e)return{main:o`<sw-state-panel state="loading" heading=${g("loading")} data-pm-mask-loading></sw-state-panel>`,insp:d,foot:d};const s=this.draftFor(this.selected),a=this.lock,i=this.invalidFor(this.selected),r=s.regions.find(h=>h.key===this.regionKey)??null,n=o`
      <div class="bar">
        <sw-toggle class="sw-switch" .checked=${le(s.enabled)} label=${g("mask_on")} data-pm-enabled ?disabled=${!!a} @change=${Ye(s.enabled,()=>this.toggleMask())}></sw-toggle>
        <sw-button size="lg" data-pm-add ?disabled=${!!a||s.regions.length>=e.view.max_regions} @click=${this.addRegion}>${g("add_region")}</sw-button>
        <sw-button size="lg" variant="ghost" data-pm-delete ?disabled=${!!a||!r} @click=${()=>r&&this.deleteRegion(r.key)}>${g("delete_region")}</sw-button>
        <sw-button size="lg" variant="ghost" data-pm-discard ?disabled=${!this.drafts.has(this.selected)} @click=${this.discard}>${g("discard")}</sw-button>
        <span class="count" data-pm-count>${g("regions_count",{n:s.regions.length,max:e.view.max_regions})}</span>
      </div>
      <div class="stage" style=${`--pm-w:${e.frame.width};--pm-h:${e.frame.height}`}>
      <div class="frame ${a?"ro":""}" data-pm-frame style=${`aspect-ratio:${e.frame.width} / ${e.frame.height}`}
        @pointerdown=${h=>this.onFrameDown(h)} @pointermove=${h=>this.onPointerMove(h)} @pointerup=${h=>this.onPointerUp(h)} @pointercancel=${()=>(this.drag=null,this.ghost=null)}>
        ${this.renderPicture(this.selected,e.shot)}
        <svg viewBox=${`0 0 ${e.frame.width} ${e.frame.height}`} preserveAspectRatio="none" aria-hidden="true">
          ${s.regions.map(h=>js`<polygon class=${[h.key===this.regionKey?"sel":"",s.enabled?"":"off"].join(" ")} points=${Pa(h.rect?[[h.rect.x,h.rect.y],[h.rect.x+h.rect.w,h.rect.y],[h.rect.x+h.rect.w,h.rect.y+h.rect.h],[h.rect.x,h.rect.y+h.rect.h]]:h.points)}></polygon>`)}
        </svg>
        ${Tt(s.regions,h=>h.key,(h,y)=>this.renderRegion(h.key,y,h.rect,h.points,e.frame,!!a))}
        ${this.ghost?o`<div class="ghost" style=${this.styleOf(Ma(this.ghost,e.frame))}></div>`:d}
      </div>
      </div>
      <span id="pm-keys" class="vh">${g("region_keys")}</span>
      ${i||this.invalidCameras.length?o`<p class="err" data-pm-invalid role="alert">${this.invalidCameras.map(h=>`${this.nameOf(h)}: ${this.invalidText(this.invalidFor(h),this.loaded.get(h).view.max_regions)}`).join(" · ")}</p>`:d}`,c=o`<div class="insp" data-pm-inspector>
      ${s.regions.length?o`<ul class="regions" data-pm-regions aria-label=${g("regions_count",{n:s.regions.length,max:e.view.max_regions})}>
            ${s.regions.map((h,y)=>o`<li>
                <button type="button" class="pick" data-pm-pick=${h.key} aria-pressed=${h.key===this.regionKey?"true":"false"} @click=${()=>this.regionKey=h.key}>${this.regionLabel(y,h.rect)}</button>
                <sw-button size="lg" variant="ghost" iconOnly icon="close" label=${`${g("delete_region")}: ${this.regionLabel(y,h.rect)}`} data-pm-remove=${h.key} ?disabled=${!!a} @click=${()=>this.deleteRegion(h.key)}></sw-button>
              </li>`)}
          </ul>`:o`<ul class="regions" data-pm-regions></ul>`}
      ${this.renderHistory()}
    </div>`,f=o`<div class="foot edit-foot">
      ${this.line?o`<p class="err" data-pm-line role="alert">${this.line}</p>`:d}
      <sw-button size="lg" variant="primary" data-pm-review ?disabled=${!this.canReview} @click=${()=>void this.review()}>${this.previewing?g("reviewing"):g("review",{n:this.drafts.size})}</sw-button>
    </div>`;return{main:n,insp:c,foot:f}}styleOf(e){return`left:${e.left};top:${e.top};width:${e.width};height:${e.height}`}renderRegion(e,t,s,a,i,r){const n=a.map($=>$[0]),c=a.map($=>$[1]),f=s??{x:Math.min(...n),y:Math.min(...c),w:Math.max(...n)-Math.min(...n),h:Math.max(...c)-Math.min(...c)},h=e===this.regionKey,y=this.regionLabel(t,s);return o`<div class="reg ${r?"ro":""}" data-pm-region=${e} data-pm-index=${t+1} data-pm-rect=${s?`${s.x},${s.y},${s.w},${s.h}`:"free"} style=${this.styleOf(Ma(f,i))}
      role="group" tabindex=${r?-1:0} aria-label=${y} aria-describedby="pm-keys" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown Delete"
      @focus=${()=>this.regionKey=e}
      @pointerdown=${$=>s&&this.onRegionDown($,e,s)} @pointermove=${$=>this.onPointerMove($)} @pointerup=${$=>this.onPointerUp($)}
      @keydown=${$=>this.onRegionKey($,e)}>
      ${h&&s&&!r?_l.map($=>o`<div class="handle ${$}" data-pm-handle=${$} aria-hidden="true" @pointerdown=${j=>this.onHandleDown(j,e,s,$)} @pointermove=${j=>this.onPointerMove(j)} @pointerup=${j=>this.onPointerUp(j)}></div>`):d}
    </div>`}changeStatus(e){if(e.rollback_of)return g("log_applied");const t=e.status;return g(t==="applied"?"log_applied":t==="rolled_back"?"log_rolled_back":t==="failed"?"log_failed":t==="diverged"?"log_diverged":"log_other")}renderHistory(){if(this.history===null)return d;const e=vl(this.history),t=this.lock;return o`<section class="history" data-pm-history aria-label=${g("log_title")}>
      <h3>${g("log_title")}</h3>
      ${this.history.length?o`<ul>
            ${this.history.slice(0,5).map(s=>o`<li data-pm-change=${s.id} data-status=${s.status}>
                <span class="when">${this.when(s.created_at)}</span><span>${this.changeStatus(s)}</span>
                ${e&&e.id===s.id&&!this.undone.has(s.id)?o`<sw-button size="lg" variant="ghost" data-pm-undo=${s.id} ?disabled=${!!this.undoing||!!t} @click=${()=>void this.undo(s.id,this.selected)}>${this.undoing===s.id?g("undoing"):g("undo")}</sw-button>`:d}
              </li>`)}
          </ul>`:o`<p class="muted" data-pm-history-empty>${g("log_empty")}</p>`}
    </section>`}when(e){const t=new Date(e);return Number.isNaN(t.getTime())?"":it(t)}statusText(e){return g(e==="ready"?"st_ready":e==="unchanged"?"st_unchanged":e==="invalid"?"st_invalid":e==="conflict"?"st_conflict":"st_skipped")}renderReview(){const e=this.preview;if(!e)return d;const t=this.readyRows.length;return o`<div class="review" data-pm-review-step>
      <h3>${g("preview_title")}</h3>
      ${e.items.map(s=>{const a=this.loaded.get(s.camera_id),i=s.before?.normalized?.width?{width:s.before.normalized.width,height:s.before.normalized.height??os.height}:a&&a!=="error"&&a!=="loading"?a.frame:os,r=a&&a!=="error"&&a!=="loading"?a.shot:0;return o`<article class="rv-card" data-pm-preview=${s.camera_id} data-status=${s.status}>
          <header><span class="name">${s.name||this.nameOf(s.camera_id)}</span><span class="st-chip ${s.status}" data-pm-status>${this.statusText(s.status)}</span>${s.status==="invalid"||s.status==="skipped"||s.status==="conflict"?o`<span class="err" data-pm-reason>${rl(s)}</span>`:d}</header>
          ${s.before&&s.after?o`<div class="pair">
                <figure><figcaption>${g("before")}</figcaption>${this.thumb(s.camera_id,i,Aa(s.before.enabled?s.before:{...s.before,regions:[]}),r)}</figure>
                <figure><figcaption>${g("after")}</figcaption>${this.thumb(s.camera_id,i,Aa(s.after.enabled?s.after:{...s.after,regions:[]}),r)}</figure>
              </div>`:d}
        </article>`})}
      <div class="foot">
        <sw-button size="lg" variant="ghost" data-pm-back @click=${this.backToEdit}>${g("back")}</sw-button>
        <sw-button size="lg" variant="primary" data-pm-next ?disabled=${!t} @click=${()=>this.confirmOpen=!0}>${g("next")}</sw-button>
      </div>
    </div>`}renderConfirm(){const e=this.readyRows;return o`<sw-dialog ?open=${this.confirmOpen} heading=${g("confirm_title")} data-pm-confirm-dialog @close=${t=>{t.stopPropagation(),this.applying||(this.confirmOpen=!1)}}>
      ${this.confirmOpen?o`<p>${g("confirm_lead")}</p>
            <p class="count" data-pm-confirm-count>${e.length===1?g("confirm_count_one"):g("confirm_count",{n:e.length})}</p>
            <ul data-pm-confirm-cameras>${e.map(t=>o`<li data-pm-confirm-camera=${t.camera_id}>${t.name||this.nameOf(t.camera_id)}</li>`)}</ul>
            <sw-button size="lg" slot="footer" variant="ghost" data-pm-cancel ?disabled=${this.applying} @click=${()=>this.confirmOpen=!1}>${g("cancel")}</sw-button>
            <sw-button size="lg" slot="footer" variant="primary" data-pm-confirm ?disabled=${this.applying||!e.length} @click=${()=>void this.write()}>${this.applying?g("applying"):g("write")}</sw-button>`:d}
    </sw-dialog>`}resultText(e){switch(e.status){case"applied":return{text:g("res_applied"),bad:!1};case"unchanged":return{text:g("res_unchanged"),bad:!1};case"skipped":return{text:`${g("res_skipped")}: ${st(e.reason??"generic")}`,bad:!0};case"not_attempted":return{text:g("res_not_attempted"),bad:!1};default:return{text:`${g("res_failed")}: ${st(e.reason??"generic")}${e.restored===!0?`. ${g("restored")}`:e.restored===!1?`. ${g("not_restored")}`:""}`,bad:!0}}}renderDone(){const e=this.applied;return e?o`<div class="review" data-pm-done-step>
      <h3>${g("result_title")}</h3>
      <ul class="results" data-pm-results>
        ${e.results.map(t=>{const s=this.resultText(t),a=!!t.change_id&&this.undone.has(t.change_id);return o`<li data-pm-result=${t.camera_id} data-status=${t.status}>
            <span class="name">${this.nameOf(t.camera_id)}</span><span class="st ${s.bad?"bad":""}">${a?g("undone"):s.text}</span>
            ${t.status==="applied"&&t.change_id&&!a?o`<sw-button size="lg" variant="ghost" data-pm-undo=${t.change_id} ?disabled=${!!this.undoing} @click=${()=>void this.undo(t.change_id,t.camera_id)}>${this.undoing===t.change_id?g("undoing"):g("undo")}</sw-button>`:d}
          </li>`})}
      </ul>
      ${this.line?o`<p class="err" data-pm-line role="alert">${this.line}</p>`:d}
      <div class="foot"><sw-button size="lg" variant="primary" data-pm-finish @click=${this.finish}>${g("done")}</sw-button></div>
    </div>`:d}render(){let e;if(this.loading&&!this.cameras)e=o`<sw-state-panel state="loading" heading=${g("loading")} data-pm-loading></sw-state-panel>`;else if(this.failure?.status===403)e=o`<sw-state-panel state="forbidden" heading=${g("forbidden")} quiet data-pm-forbidden></sw-state-panel>`;else if(this.failure)e=o`<sw-state-panel state="error" heading=${g("err_cameras")} actionLabel=${g("retry")} data-pm-error @action=${()=>void this.loadCameras()}></sw-state-panel>`;else if(!this.cameras?.length)e=o`<sw-state-panel icon="camera" state="empty" heading=${g("empty_cameras")} quiet data-pm-empty></sw-state-panel>`;else{const t=this.step==="edit"?this.lock:"",s=this.step==="edit"?this.renderEditor():null;e=o`${this.renderSwitch()}${t?o`<p class="banner" data-pm-lock=${t} role="status">${g(t)}</p>`:d}
        <div class="pm">
          <div class="layout" data-pm-layout style=${this.avail?`--pm-avail:${this.avail}px`:""}>
            ${this.renderCameras()}
            <div class="main" data-pm-step=${this.step}>${s?s.main:this.step==="review"?this.renderReview():this.renderDone()}</div>
            ${s?o`${s.insp}${s.foot}`:d}
          </div>
        </div>`}return o`<sw-page crumbs=${g("crumbs")} heading=${g("heading")}><div data-pm-screen data-state=${this.loading&&!this.cameras?"loading":this.failure?"error":"ready"} style="display:contents">${e}</div></sw-page>${this.renderConfirm()}`}};S.styles=N`
    :host {
      display: contents;
      /* COLOR-LITERAL-A-2480: the fill of an active mask region (editor frame and list thumbnail), written once (the same literal) */
      --pm-fill: rgba(0, 0, 0, 0.78);
    }
    /* CAMADMIN-POLISH-2331: the editor is one container. Narrow (a phone, a narrow pane): one column - the cameras as a strip, the toolbar
       and the picture, the regions and the history, the review button in a footer that sticks to the bottom of the view. Wide (760 px of
       content and a window at least 560 px tall): the cameras and the inspector (regions, history) share the start column and the review
       button closes it; the picture column fits the window, so nothing - the primary action least of all - lies below the fold */
    .pm {
      container: pm / inline-size;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas: 'cams' 'main' 'insp' 'foot';
      gap: var(--sw-s-4);
      align-items: start;
    }
    .layout > .cams {
      grid-area: cams;
    }
    .layout > .main {
      grid-area: main;
    }
    .layout > .insp {
      grid-area: insp;
    }
    .layout > .edit-foot {
      grid-area: foot;
    }
    @container pm (min-width: 760px) {
      .layout {
        grid-template-columns: minmax(240px, 300px) minmax(0, 1fr);
        grid-template-areas: 'cams main' 'insp main' 'foot main';
        grid-template-rows: auto minmax(0, 1fr) auto;
        column-gap: var(--sw-s-5);
        row-gap: var(--sw-s-3);
      }
    }
    .banner {
      margin: 0 0 var(--sw-s-3, 12px);
      padding: 10px 14px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      border: 1px solid var(--sw-border);
      color: var(--sw-text);
      font-size: var(--sw-fs-sm);
    }
    .cams {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    @container pm (max-width: 759.98px) {
      .cams {
        flex-direction: row;
        overflow-x: auto;
        padding-block-end: 4px;
        scroll-snap-type: x proximity;
        scrollbar-width: thin;
      }
      .cams li {
        flex: 0 0 auto;
        max-inline-size: 85%;
        scroll-snap-align: start;
      }
    }
    .cam {
      display: flex;
      align-items: center;
      gap: 8px;
      inline-size: 100%;
      min-block-size: 44px;
      padding: 0 12px;
      border-radius: var(--sw-r-sm);
      border: 1px solid var(--sw-border);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      cursor: pointer;
      text-align: start;
      white-space: nowrap;
      box-sizing: border-box;
      min-inline-size: 0;
    }
    .cam > span:not([class]) {
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cam[aria-current='true'] {
      border-color: var(--sw-accent);
      background: var(--sw-accent-soft);
    }
    .cam .dot {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-accent);
      flex: none;
    }
    .cam bdi {
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
    }
    .main {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--sw-s-3, 12px);
      min-inline-size: 0;
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
    }
    .bar .count {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      margin-inline-start: auto;
    }
    .sw-switch {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-block-size: 44px;
      padding: 0 4px;
      border: 0;
      background: none;
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      cursor: pointer;
    }
    .swrow {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 12px;
      margin: 0 0 var(--sw-s-3, 12px);
    }
    .swrow .ask {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .swrow .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
    }
    @media (max-width: 767px) {
      .swrow .ask sw-button {
        min-block-size: 44px;
      }
    }
    button:focus-visible,
    [tabindex]:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 2px;
    }
    /* the picture: LTR in every language (video and geometry are never mirrored) */
    .frame {
      direction: ltr;
      position: relative;
      box-sizing: border-box;
      inline-size: 100%;
      max-inline-size: 960px;
      background: var(--sw-surface-3);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      overflow: hidden;
      user-select: none;
      touch-action: pan-y;
      cursor: crosshair;
    }
    .frame.ro {
      cursor: default;
    }
    .frame img {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      object-fit: fill;
      pointer-events: none;
      -webkit-user-drag: none;
    }
    .frame .nopic {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
      pointer-events: none;
    }
    .frame svg {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      pointer-events: none;
    }
    .frame svg polygon {
      fill: var(--pm-fill);
      stroke: var(--sw-on-video);
      stroke-width: 1.5;
      vector-effect: non-scaling-stroke;
    }
    .frame svg polygon.sel {
      stroke: var(--sw-accent);
      stroke-width: 3;
    }
    .frame svg polygon.off {
      fill: rgba(0, 0, 0, 0.25);
      stroke-dasharray: 6 4;
    }
    .reg {
      position: absolute;
      box-sizing: border-box;
      cursor: move;
      touch-action: none;
      border-radius: 2px;
    }
    .reg.ro {
      cursor: default;
      pointer-events: none;
    }
    .reg:focus-visible {
      outline: 3px solid var(--sw-accent);
      outline-offset: 2px;
    }
    .handle {
      position: absolute;
      inline-size: 44px;
      block-size: 44px;
      display: grid;
      place-items: center;
      touch-action: none;
      cursor: nwse-resize;
    }
    .handle::after {
      content: '';
      inline-size: 16px;
      block-size: 16px;
      border-radius: 50%;
      background: var(--sw-accent);
      border: 2px solid var(--sw-on-video);
      box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.4);
    }
    .handle.tl {
      inset-block-start: -22px;
      inset-inline-start: -22px;
    }
    .handle.tr {
      inset-block-start: -22px;
      inset-inline-end: -22px;
      cursor: nesw-resize;
    }
    .handle.bl {
      inset-block-end: -22px;
      inset-inline-start: -22px;
      cursor: nesw-resize;
    }
    .handle.br {
      inset-block-end: -22px;
      inset-inline-end: -22px;
    }
    .ghost {
      position: absolute;
      border: 2px dashed var(--sw-accent);
      pointer-events: none;
    }
    .regions {
      margin: 0;
      padding: 0;
      list-style: none;
      display: grid;
      gap: 4px;
    }
    .regions li {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .regions .pick {
      flex: 1;
      min-block-size: 44px;
      padding: 0 12px;
      border-radius: var(--sw-r-sm);
      border: 1px solid var(--sw-border);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      text-align: start;
      cursor: pointer;
    }
    .regions .pick[aria-pressed='true'] {
      border-color: var(--sw-accent);
      background: var(--sw-accent-soft);
    }
    .vh {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      clip-path: inset(50%);
      white-space: nowrap;
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
      margin: 0;
    }
    .muted {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      margin: 0;
    }
    h3 {
      margin: 0;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-2);
    }
    .history ul,
    .results {
      list-style: none;
      margin: 4px 0 0;
      padding: 0;
      display: grid;
      gap: 6px;
    }
    .history li,
    .results li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 12px;
      min-block-size: 44px;
      padding: 4px 12px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      font-size: var(--sw-fs-sm);
    }
    .history li .when {
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
    }
    .results .name {
      min-inline-size: 0;
      overflow-wrap: anywhere;
      font-weight: var(--sw-fw-medium);
    }
    .results .st {
      color: var(--sw-text-2);
    }
    .results .st.bad {
      color: var(--sw-danger-text);
    }
    .review {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--sw-s-3, 12px);
    }
    .rv-card {
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      padding: 12px;
      display: grid;
      gap: 8px;
    }
    .rv-card header {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 12px;
      align-items: baseline;
    }
    .rv-card .name {
      overflow-wrap: anywhere;
      font-weight: var(--sw-fw-semibold);
    }
    [data-pm-confirm-cameras] li {
      overflow-wrap: anywhere;
    }
    .pair {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .pair figcaption {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      margin-block-end: 4px;
    }
    .pair figure {
      margin: 0;
    }
    .thumb {
      direction: ltr;
      position: relative;
      box-sizing: border-box;
      inline-size: 100%;
      background: var(--sw-surface-3);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-2xs);
      overflow: hidden;
    }
    .thumb img {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      object-fit: fill;
    }
    .thumb svg {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
    }
    .thumb svg polygon {
      fill: var(--pm-fill);
      stroke: var(--sw-on-video);
      stroke-width: 1;
      vector-effect: non-scaling-stroke;
    }
    .st-chip {
      font-size: var(--sw-fs-xs);
      padding: 2px 8px;
      border-radius: var(--sw-r-pill, 999px);
      background: var(--sw-surface-2);
      border: 1px solid var(--sw-border);
    }
    .st-chip.ready {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
      border-color: transparent;
    }
    .st-chip.invalid,
    .st-chip.conflict,
    .st-chip.skipped {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
      border-color: transparent;
    }
    .foot {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    sw-dialog ul {
      list-style: none;
      margin: 8px 0 0;
      padding: 0;
      display: grid;
      gap: 4px;
      max-block-size: min(36dvh, 240px);
      overflow: auto;
    }
    sw-dialog p {
      margin: 0;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    sw-dialog .count {
      color: var(--sw-text);
      font-weight: var(--sw-fw-medium);
    }

    /* CAMADMIN-POLISH-2331 - the R5-LIVE-297 camera-settings language on this screen (wells instead of outlined boxes, a chosen row as a
       filled accent field with a bar at its start edge, names bold in the heading ink, counts as bold numerals, hovers only under a fine
       pointer, presses that give), and the fit of the wide layout */
    .banner {
      border-color: transparent;
      border-radius: var(--sw-r-lg);
      background: color-mix(in srgb, var(--sw-warning) 14%, var(--sw-surface));
      color: var(--sw-heading);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      padding: 12px 16px;
    }
    .cams {
      gap: 2px;
      padding: 4px;
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface-2);
    }
    .cam {
      gap: 10px;
      padding: 0 14px;
      border: 0;
      border-radius: var(--sw-r-md);
      background: transparent;
      color: var(--sw-heading);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      -webkit-tap-highlight-color: transparent;
      user-select: none;
      transition: background-color var(--sw-t-fast) var(--sw-ease);
    }
    @media (hover: hover) and (pointer: fine) {
      .cam:hover:not([disabled]):not([aria-current='true']) {
        background: var(--sw-surface-3);
      }
    }
    .cam:active:not([disabled]) {
      background: var(--sw-pressed-wash);
    }
    .cam[aria-current='true'] {
      background: color-mix(in srgb, var(--sw-accent) 22%, var(--sw-surface));
      box-shadow: inset -4px 0 0 var(--sw-accent); /* the start edge in RTL (offsets are physical) */
      font-weight: var(--sw-fw-bold);
    }
    :host(:dir(ltr)) .cam[aria-current='true'] {
      box-shadow: inset 4px 0 0 var(--sw-accent);
    }
    .cam[disabled] {
      cursor: default;
      color: var(--sw-text-2);
    }
    .cam[disabled][aria-current='true'] {
      color: var(--sw-heading);
    }
    .cam bdi {
      margin-inline-start: auto;
      min-inline-size: 22px;
      padding: 1px 7px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      text-align: center;
    }
    .cam .dot {
      inline-size: 9px;
      block-size: 9px;
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--sw-accent) 25%, transparent);
    }
    .bar {
      gap: 8px;
      padding: 6px;
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface-2);
    }
    .bar .count {
      padding-inline: 8px;
      color: var(--sw-heading);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      font-variant-numeric: tabular-nums;
    }
    .bar .sw-switch {
      padding-inline: 8px 12px;
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    .frame {
      border-color: transparent;
      border-radius: var(--sw-r-media);
      box-shadow: var(--sw-shadow-2);
      background: var(--sw-video-bg);
    }
    .frame .nopic {
      color: var(--sw-on-video-2);
    }
    .ghost {
      background: color-mix(in srgb, var(--sw-accent) 20%, transparent);
      border-radius: var(--sw-r-2xs);
    }
    .insp {
      display: grid;
      align-content: start;
      gap: var(--sw-s-4);
      min-inline-size: 0;
    }
    .regions:empty {
      display: none;
    }
    .regions {
      gap: 2px;
      padding: 4px;
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface-2);
    }
    .regions li {
      gap: 4px;
    }
    .regions .pick {
      border: 0;
      border-radius: var(--sw-r-md);
      background: transparent;
      padding: 0 14px;
      color: var(--sw-heading);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      -webkit-tap-highlight-color: transparent;
      transition: background-color var(--sw-t-fast) var(--sw-ease);
    }
    @media (hover: hover) and (pointer: fine) {
      .regions .pick:hover:not([aria-pressed='true']) {
        background: var(--sw-surface-3);
      }
    }
    .regions .pick:active {
      background: var(--sw-pressed-wash);
    }
    .regions .pick[aria-pressed='true'] {
      background: color-mix(in srgb, var(--sw-accent) 22%, var(--sw-surface));
      box-shadow: inset -4px 0 0 var(--sw-accent);
      font-weight: var(--sw-fw-bold);
    }
    :host(:dir(ltr)) .regions .pick[aria-pressed='true'] {
      box-shadow: inset 4px 0 0 var(--sw-accent);
    }
    h3 {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
      margin-block-end: 6px;
    }
    .history ul {
      margin: 0;
      gap: 2px;
      padding: 4px;
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface-2);
    }
    .history li,
    .results li {
      border: 0;
      border-radius: var(--sw-r-md);
      padding-block: 4px;
      padding-inline: 14px 6px;
      background: transparent;
      color: var(--sw-heading);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
    }
    .history li .when {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
    }
    .history li sw-button,
    .results li sw-button {
      margin-inline-start: auto;
    }
    .history li[data-status='failed'],
    .history li[data-status='diverged'] {
      background: color-mix(in srgb, var(--sw-danger) 10%, var(--sw-surface-2));
    }
    .history .muted {
      padding: 12px 14px;
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface-2);
    }
    .results {
      margin: 0;
      gap: 2px;
      padding: 4px;
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface-2);
    }
    .results .name {
      font-weight: var(--sw-fw-bold);
    }
    .results .st {
      font-weight: var(--sw-fw-medium);
    }
    .results .st.bad {
      color: var(--sw-danger-text);
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-md);
    }
    p.err[role='alert'] {
      padding: 8px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-danger-soft);
    }
    .review h3 {
      font-size: var(--sw-fs-lg);
    }
    .rv-card {
      border-color: transparent;
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-2);
      padding: 14px;
      gap: 10px;
    }
    .rv-card .name {
      font-size: var(--sw-fs-lg);
      font-weight: 800;
      color: var(--sw-heading);
      letter-spacing: -0.01em;
    }
    .rv-card[data-status='invalid'],
    .rv-card[data-status='skipped'] {
      background: color-mix(in srgb, var(--sw-danger) 8%, var(--sw-surface));
    }
    .pair figcaption {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-text-2);
    }
    .thumb {
      border-color: transparent;
      border-radius: var(--sw-r-md);
      background: var(--sw-video-bg);
    }
    .st-chip {
      display: inline-flex;
      align-items: center;
      min-block-size: 24px;
      padding: 0 10px;
      border: 0;
      background: var(--sw-surface-3);
      color: var(--sw-heading);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
    }
    .st-chip.ready {
      color: var(--sw-success-text);
    }
    .st-chip.invalid,
    .st-chip.conflict,
    .st-chip.skipped {
      color: var(--sw-danger-text);
    }
    .foot {
      gap: 8px 12px;
    }
    /* the review button's footer: on a phone it sticks to the bottom of the view (on the page surface, a soft lift) so the action is
       always in reach; in the wide layout it closes the start column */
    .edit-foot {
      display: grid;
      gap: 8px;
      position: sticky;
      inset-block-end: 0;
      z-index: 2;
      padding-block: var(--sw-s-2);
      background: var(--sw-bg);
    }
    .edit-foot sw-button {
      justify-self: stretch;
    }
    sw-dialog p {
      font-size: var(--sw-fs-md);
      color: var(--sw-text);
    }
    sw-dialog .count {
      padding: 12px 16px;
      border-radius: var(--sw-r-lg);
      background: color-mix(in srgb, var(--sw-accent) 14%, var(--sw-surface));
      box-shadow: inset -4px 0 0 var(--sw-accent);
      color: var(--sw-heading);
      font-size: var(--sw-fs-xl);
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    :host(:dir(ltr)) sw-dialog .count {
      box-shadow: inset 4px 0 0 var(--sw-accent);
    }
    sw-dialog ul li {
      padding: 7px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      color: var(--sw-heading);
      font-weight: var(--sw-fw-semibold);
    }
    @container pm (min-width: 760px) {
      @media (min-height: 560px) {
        .layout {
          block-size: max(420px, var(--pm-avail, 640px));
          align-items: stretch;
        }
        .layout > .cams {
          max-block-size: calc(var(--pm-avail, 640px) * 0.4);
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        .layout > .insp {
          min-block-size: 0;
          overflow-y: auto;
          overscroll-behavior: contain;
          scrollbar-width: thin;
        }
        .layout > .edit-foot {
          position: static;
          margin: 0;
          padding: 0;
          background: none;
        }
        .main {
          min-block-size: 0;
          grid-template-rows: auto minmax(0, 1fr) auto;
          align-content: stretch;
        }
        .main[data-pm-step='review'],
        .main[data-pm-step='done'] {
          display: block;
          overflow-y: auto;
          overscroll-behavior: contain;
          scrollbar-width: thin;
        }
        .stage {
          container-type: size;
          min-block-size: 200px;
        }
        .stage .frame {
          inline-size: min(100cqw, 100cqh * var(--pm-w) / var(--pm-h));
          max-inline-size: none;
        }
        .review .foot {
          position: sticky;
          inset-block-end: 0;
          padding-block: var(--sw-s-2);
          background: var(--sw-bg);
        }
      }
    }
  `;C([p()],S.prototype,"cameras",2);C([p()],S.prototype,"failure",2);C([p()],S.prototype,"loading",2);C([p()],S.prototype,"selected",2);C([p()],S.prototype,"loaded",2);C([p()],S.prototype,"drafts",2);C([p()],S.prototype,"regionKey",2);C([p()],S.prototype,"step",2);C([p()],S.prototype,"preview",2);C([p()],S.prototype,"previewing",2);C([p()],S.prototype,"confirmOpen",2);C([p()],S.prototype,"applying",2);C([p()],S.prototype,"applied",2);C([p()],S.prototype,"line",2);C([p()],S.prototype,"ghost",2);C([p()],S.prototype,"history",2);C([p()],S.prototype,"undoing",2);C([p()],S.prototype,"undone",2);C([p()],S.prototype,"brokenShot",2);C([p()],S.prototype,"switchOn",2);C([p()],S.prototype,"switchAsk",2);C([p()],S.prototype,"switchBusy",2);C([p()],S.prototype,"switchErr",2);C([p()],S.prototype,"avail",2);S=C([M("system-security-privacy-masks")],S);var kl=Object.defineProperty,zl=Object.getOwnPropertyDescriptor,ve=(e,t,s,a)=>{for(var i=a>1?void 0:a?zl(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&kl(t,s,i),i};const ls="access.unknown_person_uniform_404";let se=class extends I{constructor(){super(...arguments),this.loading=!0,this.failed="",this.policy=null,this.retention="",this.cap="",this.worker=null,this.uniform=null,this.canEdit=!1,this.busy="",this.error="",this.saved=!1,this.ticketsRev=0}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.loading=!0,this.failed="";try{const e=await P("settings");this.canEdit=!!e.can_edit&&(!X()||Be("system.configure")),this.uniform=String(e.settings[ls]??"true")==="true";const t=String(e.settings["tickets.enabled"]??"false")==="true",[s,a]=await Promise.all([Nr().catch(()=>null),t?P("tickets/settings").catch(()=>null):Promise.resolve(null)]);this.policy=s?{pending_retention_days:s.pending_retention_days,pending_max_per_vendor:s.pending_max_per_vendor}:null,this.retention=s?String(s.pending_retention_days):"",this.cap=s?String(s.pending_max_per_vendor):"",this.worker=a?!!a.vendor_portal?.start_worker:null,this.ticketsRev=a?.revision??0}catch(e){this.failed=A(e)}finally{this.loading=!1}}async run(e,t){if(!this.busy){this.busy=e,this.error="",this.saved=!1;try{await t(),this.saved=!0}catch(s){this.error=`${B("saveFailed")} · ${A(s)}`}finally{this.busy=""}}}savePolicy(){const e=Gs(this.retention),t=Ys(this.cap);e===null||t===null||this.run("policy",async()=>{const s=await Mr({pending_retention_days:e,pending_max_per_vendor:t});this.policy={pending_retention_days:s.pending_retention_days,pending_max_per_vendor:s.pending_max_per_vendor},this.retention=String(s.pending_retention_days),this.cap=String(s.pending_max_per_vendor)})}flipWorker(){if(this.worker===null)return;const e=!this.worker;this.run("worker",async()=>{try{const t=await Ke("tickets/settings",{revision:this.ticketsRev,vendor_portal:{start_worker:e}});this.worker=!!t.vendor_portal?.start_worker,this.ticketsRev=t.revision}catch(t){if(t instanceof z&&t.status===409){const s=await P("tickets/settings").catch(()=>null);s&&(this.worker=!!s.vendor_portal?.start_worker,this.ticketsRev=s.revision??this.ticketsRev)}throw t}})}flipUniform(){if(this.uniform===null)return;const e=!this.uniform;this.run("uniform",async()=>{const t=await Ji("settings",{[ls]:String(e)});this.uniform=String(t.settings[ls]??"true")==="true"})}toggle(e,t,s,a){return o`<button type="button" class="sw" role="switch" aria-checked=${String(s)} data-public-switch=${e} ?disabled=${!this.canEdit||!!this.busy} @click=${a}>
      <span class="t">${t}</span><span class="track" aria-hidden="true"></span>
    </button>`}body(){if(this.loading)return o`<sw-state-panel state="loading"></sw-state-panel>`;if(this.failed)return o`<sw-state-panel state="error" heading=${B("loadFailed")} hint=${this.failed} actionLabel=${B("retry")} @action=${()=>void this.load()}></sw-state-panel>`;const e=Gs(this.retention),t=Ys(this.cap),s=!!this.policy&&(e!==this.policy.pending_retention_days||t!==this.policy.pending_max_per_vendor);return o`<sw-card flush data-public-settings>
      ${this.policy?o`<section class="grp" data-public-group="pending">
            <h4>${B("secPending")}</h4>
            <div class="fields">
              <div class="f"><label for="ret">${B("retention")}</label>
                <input id="ret" inputmode="numeric" data-public-retention .value=${this.retention} aria-invalid=${String(e===null)} ?disabled=${!this.canEdit} @input=${a=>this.retention=a.target.value} />
                <small class=${e===null?"bad":""}>${e===null?B("invalidRetention"):B("zeroOff")}</small></div>
              <div class="f"><label for="cap">${B("cap")}</label>
                <input id="cap" inputmode="numeric" data-public-cap .value=${this.cap} aria-invalid=${String(t===null)} ?disabled=${!this.canEdit} @input=${a=>this.cap=a.target.value} />
                <small class=${t===null?"bad":""}>${t===null?B("invalidCap"):B("zeroOff")}</small></div>
            </div>
            <div class="row"><sw-button variant="primary" data-public-save ?disabled=${!this.canEdit||!s||e===null||t===null||!!this.busy} @click=${()=>this.savePolicy()}>${B("save")}</sw-button></div>
          </section>`:d}
      ${this.worker!==null?o`<section class="grp" data-public-group="portal"><h4>${B("secPortal")}</h4>${this.toggle("start_worker",B("startWorker"),this.worker,()=>this.flipWorker())}</section>`:d}
      ${this.uniform!==null?o`<section class="grp" data-public-group="access"><h4>${B("secAccess")}</h4>${this.toggle("uniform_404",B("uniform404"),this.uniform,()=>this.flipUniform())}</section>`:d}
      ${this.error?o`<div class="note err" role="alert" data-public-error><sw-icon name="warning" size=${16}></sw-icon><span>${this.error}</span></div>`:d}
      ${this.saved&&!this.error?o`<div class="grp"><span class="ok" role="status" data-public-saved><sw-icon name="check" size=${16}></sw-icon>${B("saved")}</span></div>`:d}
    </sw-card>`}render(){return o`<sw-page crumbs=${w("הגדרות | אבטחה")} heading=${B("title")}>${this.body()}</sw-page>`}};se.styles=[vt,N`
      :host { display: block; }
      .grp { display: grid; gap: 12px; padding: 14px; border-block-start: 1px solid var(--sw-border); }
      .grp h4 { margin: 0; font-size: var(--sw-fs-md); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
      .fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
      .f { display: grid; gap: 4px; }
      .f label { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
      .f input { inline-size: 100%; box-sizing: border-box; min-block-size: var(--sw-touch-desktop); padding: 0 12px; border-radius: var(--sw-r-sm); border: 1px solid var(--sw-border-strong); background: var(--sw-surface-solid); color: var(--sw-text); font: inherit; font-variant-numeric: tabular-nums; }
      .f input[aria-invalid='true'] { border-color: var(--sw-danger); }
      .f small { color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      .f .bad { color: var(--sw-danger-text, var(--sw-danger)); }
      .row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
      .ok { color: var(--sw-success-text, var(--sw-text-2)); font-size: var(--sw-fs-sm); display: inline-flex; gap: 6px; align-items: center; }
      .sw { display: flex; align-items: center; gap: 14px; inline-size: 100%; min-block-size: var(--sw-touch-desktop); padding: 6px 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: start; cursor: pointer; }
      .sw:disabled { cursor: default; opacity: var(--sw-disabled-opacity); }
      .sw:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 2px; }
      .sw { -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
      .sw:active:not(:disabled) .track { transform: scale(var(--sw-press-scale)); }
      .sw .t { flex: 1; min-inline-size: 0; font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
      .track { flex: none; position: relative; inline-size: 42px; block-size: 24px; border-radius: var(--sw-r-pill); background: var(--sw-toggle-off); transition: background var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease); }
      .track::after { content: ''; position: absolute; inset-block-start: 3px; inset-inline-start: 3px; inline-size: 18px; block-size: 18px; border-radius: 50%; background: var(--sw-toggle-thumb); box-shadow: var(--sw-shadow-1); transition: transform var(--sw-t-fast) var(--sw-ease); }
      .sw[aria-checked='true'] .track { background: var(--sw-toggle-on); }
      .sw[aria-checked='true'] .track::after { transform: translateX(-18px); }
      :host(:dir(ltr)) .sw[aria-checked='true'] .track::after { transform: translateX(18px); }
      @media (max-width: 767px) { .grp { padding: 12px; } .fields { grid-template-columns: minmax(0, 1fr); } }
      @media (prefers-reduced-motion: reduce) { .track, .track::after { transition: none; } }
    `,bt];ve([p()],se.prototype,"loading",2);ve([p()],se.prototype,"failed",2);ve([p()],se.prototype,"policy",2);ve([p()],se.prototype,"retention",2);ve([p()],se.prototype,"cap",2);ve([p()],se.prototype,"worker",2);ve([p()],se.prototype,"uniform",2);ve([p()],se.prototype,"canEdit",2);ve([p()],se.prototype,"busy",2);ve([p()],se.prototype,"error",2);ve([p()],se.prototype,"saved",2);se=ve([M("system-security-public")],se);const Ze="wiskey/managed",ds=()=>P(Ze),Sl=(e,t,s)=>Ke(`${Ze}/switch`,t==="on"?{switch:e,value:t,confirm:s??""}:{switch:e,value:t}),Rl=e=>Ke(`${Ze}/keep-runs`,{value:e}),Ol=()=>E(`${Ze}/check`),El=e=>E(`${Ze}/adopt`,{confirm:e}),Cl=()=>E(`${Ze}/upgrade`),Tl=()=>E(`${Ze}/rollback`),Ll=e=>e.trim().normalize("NFC");function Ia(e,t){return t.length>0&&Pr(t,e,null,Ll)}const Nl=5,Ss=[1,10];function Ml(e){const t=e?.keep_runs;return typeof t=="number"&&Number.isInteger(t)&&t>=Ss[0]&&t<=Ss[1]?t:Nl}function Pl(e,t){return(e?.switches??{})[t]==="on"?"on":"off"}const Al=["install","upgrade","convert"];function Il(e){return!e||e.switches.enabled!=="on"||e.running?{adopt:!1,upgrade:!1,rollback:!1}:{adopt:e.adoptable,upgrade:e.runnable&&Al.includes(e.plan),rollback:e.rollback_available}}const Dl=["preflight","core_gate","backup_check","snapshot_before","stop_core","backup_local","swap","start_core","verify","rollback","start_core_after_rollback","verify_after_rollback"],ql=e=>!!e&&e.state!=="running";function Fl(e){return!e||e.state==="running"?"info":e.state==="succeeded"?"ok":e.state==="rolled_back"||e.state==="aborted"||e.state==="interrupted"?"warn":"danger"}function Da(e){return e instanceof z?e.status===403?"forbidden":e.code==="confirmation_required"?"confirm":e.status===409?"conflict":e.status===422?"invalid":"other":"other"}const Hl=e=>e instanceof z?e.code:null,Wt={title:"התקנה ועדכון של רכיב בקרת הכניסה",lead:"מנהל מערכת מתקין ומעדכן את הרכיב מכאן, אחרי בדיקת גיבוי מלא. התקנה בעליית התוסף רק אם הופעלה כאן, ואין שדרוג לאחור.",installed:"מותקן",shipped:"זמין בגרסה זו",status:"מצב",none:"לא מותקן",details:"פרטים",on:"פועל",off:"כבוי",turnOn:"הפעלה",turnOff:"כיבוי",cancel:"ביטול",close:"סגירה",retry:"נסו שוב",loadFailed:"הטעינה נכשלה",failed:"הפעולה נכשלה",forbidden:"רק מנהל מערכת יכול לבצע פעולה זו.",own_manual:"הותקן ידנית",own_adopted:"הועבר לניהול המערכת",own_arx_managed:"מנוהל על ידי המערכת",own_legacy:"התקנה קודמת מזוהה",own_unknown:"לא מזוהה",own_missing:"לא מותקן",own_marker_invalid:"סימון ההתקנה הידנית אינו תקין",own_link:"קישור במקום תיקייה",own_unreadable:"לא ניתן לקריאה",own_not_mapped:"תיקיית ההגדרות אינה זמינה",plan_install:"אפשר להתקין",plan_upgrade:"עדכון זמין",plan_convert:"אפשר להעביר לניהול (אותה גרסה)",plan_up_to_date:"מעודכן",plan_downgrade_refused:"המותקן חדש יותר: אין שדרוג לאחור",plan_same_version_different_content:"אותו מספר גרסה עם תוכן אחר: נדרשת בדיקה",plan_version_unknown:"מספר הגרסה אינו מזוהה",plan_bundle_missing:"אין חבילה תקינה בגרסה זו",plan_not_mapped:"תיקיית ההגדרות אינה זמינה",enabledTitle:"התקנה ועדכון דרך המערכת",enabledText:"כשמופעל, מנהל מערכת יכול להתקין, לעדכן ולהחזיר גרסה מכאן. ההפעלה עצמה לא מתקינה דבר.",riskTitle:"קבלת סיכון בבדיקת סביבת ההתקנה",riskText:"מאפשר עדכון כשסביבת ההתקנה נצפתה אך לא ניתן לאמת את מקורה. לא חל על אף תוצאה אחרת, ולא על התקנה בעליית התוסף.",startupTitle:"התקנה ועדכון בעליית התוסף",startupText:"כשמופעל, עדכון זמין מתבצע מעצמו כשהתוסף עולה, עם אותן בדיקות: גיבוי מלא עדכני, בדיקת סביבת ההתקנה, השוואה והחזרה בכשל. התקנה ידנית שלא הועברה לניהול לא תוחלף. ניסיון אחד לכל גרסה.",keepTitle:"כמה עדכונים אחרונים לשמור",keepText:"לכל עדכון נשמרים הגרסה הקודמת והגיבוי הפרטי שלו. הישנים יותר נמחקים אחרי העדכון המוצלח הבא.",keepLabel:"מספר העדכונים",keepSave:"שמירה",keepSaved:"נשמר",originStartup:"בעליית התוסף",typeQ:'להפעיל את "{name}"?',typeText:"כדי לאשר, יש להקליד את המשפט: {phrase}",typeLabel:"משפט האישור",typeWrong:"המשפט אינו תואם. יש להקליד אותו בדיוק.",offQ:'לכבות את "{name}"?',offText:"אי אפשר יהיה להתקין או לעדכן מכאן עד שיופעל שוב. מה שמותקן נשאר כפי שהוא.",adoptButton:"העברה לניהול המערכת",adoptQ:"להעביר את ההתקנה הידנית לניהול המערכת?",adoptText:"המערכת תשמור גיבוי פרטי של הרכיב ושל הרישום. בהתקנה עצמה לא ישתנה דבר עד העדכון הבא.",adoptDone:"ההתקנה עברה לניהול המערכת",checkButton:"בדיקה לפני עדכון",checking:"בודק…",checkTitle:"תוצאת הבדיקה",chk_preflight:"גרסאות, חבילה ובעלות",chk_supervisor:"שירות הניהול של תשתית המערכת",chk_core_gate:"בדיקת סביבת ההתקנה",chk_backup_check:"גיבוי מלא מ-24 השעות האחרונות",chk_pass:"עבר",chk_warn:"עבר בקבלת סיכון",chk_fail:"לא עבר",upgradeButton:"עדכון עכשיו",installButton:"התקנה עכשיו",convertButton:"העברה לניהול עכשיו",upgradeQ:"להתחיל עכשיו?",upgradeText:"תשתית המערכת תיעצר לזמן קצר, הרכיב יוחלף ויאומת, ותשתית המערכת תופעל שוב. בכל כשל הגרסה הקודמת תוחזר.",rollbackButton:"חזרה לגרסה הקודמת",rollbackQ:"לחזור לגרסה הקודמת?",rollbackText:"תשתית המערכת תיעצר לזמן קצר והגרסה הקודמת תוחזר בדיוק כפי שהייתה.",start:"התחלה",progress:"התקדמות",step_preflight:"בדיקות מקדימות",step_core_gate:"בדיקת סביבת ההתקנה",step_backup_check:"בדיקת גיבוי מלא",step_snapshot_before:"רישום המצב לפני",step_stop_core:"עצירת תשתית המערכת",step_backup_local:"גיבוי פרטי",step_swap:"החלפה מאומתת של הרכיב",step_start_core:"הפעלת תשתית המערכת",step_verify:"השוואת לפני ואחרי",step_rollback:"החזרת הגרסה הקודמת",step_start_core_after_rollback:"הפעלה אחרי ההחזרה",step_verify_after_rollback:"השוואה אחרי ההחזרה",job_running:"בביצוע",job_succeeded:"הושלם בהצלחה",job_aborted:"הופסק לפני כל שינוי",job_rolled_back:"נכשל, והגרסה הקודמת הוחזרה",job_rollback_failed:"נכשל וגם ההחזרה נכשלה: יש לשחזר את הגיבוי המלא",job_interrupted:"נקטע בהפעלה מחדש של המערכת: יש לבדוק את המצב",job_failed:"נכשל",lastRun:"הפעולה האחרונה",riskAccepted:"בוצע בקבלת סיכון בבדיקת סביבת ההתקנה",unattended:"ההתקנה האוטומטית הישנה, בלי בדיקת גיבוי והשוואה, נשארת כבויה.",code_core_not_running:"תשתית המערכת לא פועלת",code_validation:"הערך אינו תקין",code_full_backup_missing:"לא נמצא גיבוי מלא",code_full_backup_stale:"הגיבוי המלא האחרון ישן מ-24 שעות",code_backups_unreadable:"אי אפשר לקרוא את רשימת הגיבויים",code_core_gate_unverified:"מקור סביבת ההתקנה אינו מאומת",code_core_did_not_stop:"תשתית המערכת לא נעצרה",code_core_stop_refused:"עצירת תשתית המערכת נדחתה",code_core_did_not_start:"תשתית המערכת לא עלתה בזמן",code_core_start_refused:"הפעלת תשתית המערכת נדחתה",code_entry_not_loaded:"תחנה לא נטענה אחרי ההחלפה",code_entries_changed:"רשימת התחנות השתנתה",code_devices_changed:"רשימת ההתקנים השתנתה",code_entities_changed:"רשימת הישויות השתנתה",code_snapshot_unavailable:"אי אפשר לקרוא את הרישום",code_supervisor_unreachable:"שירות הניהול אינו זמין",code_adoption_required:"יש להעביר את ההתקנה לניהול המערכת קודם",code_plan_refused:"אין עדכון שאפשר לבצע",code_other:"הפעולה נדחתה"},vi=_e("en","i18n/wiskey-managed","en"),$i=_e("ar","i18n/wiskey-managed","ar"),yi=_e("ru","i18n/wiskey-managed","ru"),Vl={he:Wt,en:vi,ar:$i,ru:yi};function _i(){return Pe(["en","ar","ru"])}const jl=["ar","ru"];function v(e,t,s=_i()){const a=Vl[s][e]??Wt[e]??e;return gt(a,t)}function Se(e,t,s=_i()){if(!t)return null;const a=`${e}${t}`;return a in Wt?v(a,void 0,s):null}mt("i18n/wiskey-managed",{he:Wt,en:vi,ar:$i,ru:yi},jl);var Bl=Object.defineProperty,Ul=Object.getOwnPropertyDescriptor,Y=(e,t,s,a)=>{for(var i=a>1?void 0:a?Ul(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&Bl(t,s,i),i};const Kl=2e3;let H=class extends I{constructor(){super(...arguments),this.loading=!0,this.failed="",this.concealed=!1,this.view=null,this.pending=null,this.typed="",this.busy=!1,this.dlgError="",this.error="",this.notice="",this.check=null,this.checking=!1,this.keepDraft=null,this.keepSaving=!1,this.keepNote="",this.timer=null}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){super.disconnectedCallback(),this.stopPolling()}stopPolling(){this.timer&&clearTimeout(this.timer),this.timer=null}schedulePoll(){this.stopPolling(),this.view?.running&&(this.timer=setTimeout(()=>void this.refresh(),Kl))}async refresh(){try{this.view=await ds()}catch{}this.schedulePoll()}async load(){this.loading=!0,this.failed="";try{this.view=await ds()}catch(e){Da(e)==="forbidden"?this.concealed=!0:this.failed=A(e)}finally{this.loading=!1}this.schedulePoll()}get canEdit(){return!X()||Be("system.configure")}ask(e){this.busy||!this.canEdit||(this.error="",this.notice="",this.dlgError="",this.typed="",this.pending=e)}phraseFor(e){const t=this.view;return t?e.kind==="adopt"?t.phrases.adopt:e.kind==="switch"&&e.next==="on"?e.name==="core_risk"?t.phrases.core_risk:e.name==="startup"?t.phrases.startup??t.phrases.enabled:t.phrases.enabled:null:null}async saveKeep(){const e=this.keepDraft;if(!(e===null||this.keepSaving||!this.canEdit)){this.keepSaving=!0,this.keepNote="",this.error="";try{this.view=await Rl(e),this.keepDraft=null,this.keepNote=v("keepSaved")}catch(t){this.error=this.refusalText(t)}finally{this.keepSaving=!1}}}keepRow(e){const t=Ml(e),s=this.keepDraft??t,[a,i]=e.keep_runs_range??Ss,r=Array.from({length:i-a+1},(c,f)=>a+f),n=this.keepDraft!==null&&this.keepDraft!==t;return o`<div class="row" data-wm-keep data-value=${String(t)}>
      <div>
        <h4 class="t">${v("keepTitle")}${this.keepNote?o`<span class="pill" data-tone="ok" data-wm-keep-saved>${this.keepNote}</span>`:d}</h4>
        <p class="x">${v("keepText")}</p>
      </div>
      <div class="keep">
        <sw-field><select aria-label=${v("keepLabel")} data-wm-keep-select ?disabled=${!this.canEdit||this.keepSaving||e.running}
          @change=${c=>{this.keepDraft=Number(c.target.value),this.keepNote=""}}>
          ${r.map(c=>o`<option value=${String(c)} ?selected=${c===s}>${c}</option>`)}
        </select></sw-field>
        <sw-button variant="secondary" data-wm-keep-save ?disabled=${!n||!this.canEdit||this.keepSaving}
          @click=${()=>void this.saveKeep()}>${v("keepSave")}</sw-button>
      </div>
    </div>`}refusalText(e){const t=Da(e);if(t==="forbidden")return v("forbidden");if(t==="confirm")return v("typeWrong");const s=Hl(e);return Se("code_",s)??`${v("failed")} · ${A(e)}`}async confirm(){const e=this.pending;if(!e||this.busy)return;const t=this.phraseFor(e);if(t!==null&&!Ia(this.typed,t)){this.dlgError=v("typeWrong");return}this.busy=!0,this.dlgError="";try{e.kind==="switch"?this.view=await Sl(e.name,e.next,t!==null?this.typed.trim():void 0):e.kind==="adopt"?(this.view=await El(this.typed.trim()),this.notice=v("adoptDone")):(await(e.kind==="upgrade"?Cl():Tl()),this.check=null,this.view=await ds()),this.pending=null}catch(s){this.dlgError=this.refusalText(s)}finally{this.busy=!1}this.schedulePoll()}async runCheck(){if(!this.checking){this.checking=!0,this.error="";try{this.check=await Ol()}catch(e){this.error=this.refusalText(e)}finally{this.checking=!1}}}fact(e,t,s,a){return o`<div class="fact" data-wm-fact=${a}><p class="l">${v(e)}</p><p class="v">${t}</p>${s?o`<p class="s">${s}</p>`:d}</div>`}facts(e){const t=e.installed.ownership,s=e.installed.state==="present"?e.installed.version??"—":v("none"),a=Se("plan_",e.plan)??e.plan,i=e.plan==="up_to_date"?"ok":["install","upgrade","convert"].includes(e.plan)?"info":"warn";return o`<div class="facts" data-wm-facts>
      ${this.fact("installed",s,o`<span data-wm-ownership=${t}>${Se("own_",t)??t}</span>`,"installed")}
      ${this.fact("shipped",e.bundle.version??"—",e.bundle.state!=="ok"?Se("plan_","bundle_missing"):null,"shipped")}
      <div class="fact" data-wm-fact="status"><p class="l">${v("status")}</p><p class="s"><span class="pill" data-tone=${i} data-wm-plan=${e.plan}>${a}</span></p></div>
    </div>`}switchRow(e,t){const s=Pl(e,t)==="on",a=t==="enabled"?"enabled":t==="startup"?"startup":"risk";return o`<div class="row" data-wm-switch=${t} data-state=${s?"on":"off"}>
      <div>
        <h4 class="t">${v(`${a}Title`)}<span class="pill" data-state=${s?"on":"off"}>${v(s?"on":"off")}</span></h4>
        <p class="x">${v(`${a}Text`)}</p>
      </div>
      <sw-button variant=${s?"secondary":"primary"} data-wm-toggle ?disabled=${!this.canEdit||this.busy||e.running}
        @click=${()=>this.ask({kind:"switch",name:t,next:s?"off":"on"})}>${v(s?"turnOff":"turnOn")}</sw-button>
    </div>`}actions(e){const t=Il(e);if(e.switches.enabled!=="on")return d;const s=e.plan==="install"?"installButton":e.plan==="convert"?"convertButton":"upgradeButton",a=!this.canEdit||this.busy;return o`<div class="actions" data-wm-actions>
      ${t.adopt?o`<sw-button variant="primary" data-wm-adopt ?disabled=${a} @click=${()=>this.ask({kind:"adopt"})}>${v("adoptButton")}</sw-button>`:d}
      ${t.upgrade?o`<sw-button variant="secondary" data-wm-check ?disabled=${a||this.checking} @click=${()=>void this.runCheck()}>${v(this.checking?"checking":"checkButton")}</sw-button>
        <sw-button variant="primary" data-wm-upgrade ?disabled=${a} @click=${()=>this.ask({kind:"upgrade"})}>${v(s)}</sw-button>`:d}
      ${t.rollback?o`<sw-button variant="secondary" data-wm-rollback ?disabled=${a} @click=${()=>this.ask({kind:"rollback"})}>${v("rollbackButton")}</sw-button>`:d}
    </div>`}checkList(){const e=this.check;if(!e)return d;const t=s=>s==="pass"?"check":s==="warn"?"warning":"close";return o`<div class="sec" data-wm-checks data-ready=${e.ready?"yes":"no"}>
      <h4>${v("checkTitle")}</h4>
      <ul class="list">${e.items.map(s=>o`<li data-wm-check-item=${s.name} data-state=${s.state}>
        <sw-icon name=${t(s.state)} size="16"></sw-icon><span>${Se("chk_",s.name)??s.name}</span><span>${v(`chk_${s.state}`)}</span>
        ${s.code?o`<span class="c">${Se("code_",s.code)??Se("plan_",s.plan)??""} <span class="code">${s.code}</span></span>`:d}
      </li>`)}</ul>
    </div>`}jobView(e){if(!e)return d;const t=new Set,s=[...e.steps.map(f=>f.name)],a=ql(e);if(!a)for(const f of Dl.slice(0,9))!s.includes(f)&&!(e.kind==="rollback"&&(f==="core_gate"||f==="backup_check"))&&s.push(f);const i=s.filter(f=>t.has(f)?!1:(t.add(f),!0)),r=f=>[...e.steps].reverse().find(h=>h.name===f),n=f=>f==="done"?"check":f==="failed"?"close":f==="running"?"refresh":"clock",c=Fl(e);return o`<div class="sec" data-wm-job data-state=${e.state} data-kind=${e.kind}>
      <h4>${v(a?"lastRun":"progress")}<span class="pill" data-tone=${c}>${Se("job_",e.state)??e.state}</span>
        ${e.origin==="startup"?o`<span class="pill" data-wm-origin="startup">${v("originStartup")}</span>`:d}
        <span class="code">${e.from_version??"—"} → ${e.to_version??"—"}</span></h4>
      <ul class="list" aria-live="polite">${i.map(f=>{const h=r(f),y=h?.state??"pending";return o`<li data-wm-step=${f} data-state=${y}><sw-icon name=${n(h?.state??void 0)} size="16"></sw-icon><span>${Se("step_",f)??f}</span><span></span>
          ${h?.code?o`<span class="c">${Se("code_",h.code)??""} <span class="code">${h.code}</span></span>`:d}</li>`})}</ul>
      ${e.risk_accepted?o`<div class="msg"><div class="note stale"><sw-icon name="warning" size="16"></sw-icon><span>${v("riskAccepted")}</span></div></div>`:d}
      ${a&&e.state==="rollback_failed"?o`<div class="msg"><div class="note err" role="alert" data-wm-job-alert><sw-icon name="warning" size="16"></sw-icon><span>${v("job_rollback_failed")}</span></div></div>`:d}
    </div>`}dialog(){const e=this.pending;if(!e)return d;const t=this.phraseFor(e);let s="",a="";if(e.kind==="switch"){const c=e.name==="enabled"?"enabled":e.name==="startup"?"startup":"risk",f=v(`${c}Title`);s=v(e.next==="on"?"typeQ":"offQ",{name:f}),a=e.next==="on"?v(`${c}Text`):v("offText")}else e.kind==="adopt"?(s=v("adoptQ"),a=v("adoptText")):e.kind==="upgrade"?(s=v("upgradeQ"),a=v("upgradeText")):(s=v("rollbackQ"),a=v("rollbackText"));const i=t===null||Ia(this.typed,t),r=e.kind==="switch"&&e.next==="off",n=e.kind==="switch"?v(e.next==="on"?"turnOn":"turnOff"):e.kind==="adopt"?v("adoptButton"):v("start");return o`<sw-dialog open heading=${s} data-wm-dialog=${e.kind==="switch"?`${e.name}-${e.next}`:e.kind} @close=${()=>{this.busy||(this.pending=null)}}>
      <p style="margin:0">${a}</p>
      ${t!==null?o`<label class="typed"><span class="lbl">${v("typeText",{phrase:""})}<span class="phrase" data-wm-phrase>${Ar(t)}</span></span>
        <input data-wm-phrase-input autocomplete="off" spellcheck="false" aria-label=${v("typeLabel")} .value=${this.typed}
          @input=${c=>{this.typed=c.target.value,this.dlgError=""}}
          @keydown=${c=>{c.key==="Enter"&&i&&this.confirm()}}></label>`:d}
      ${this.dlgError?o`<p class="err-line" role="alert" data-wm-dialog-error>${this.dlgError}</p>`:d}
      <div class="foot"><sw-button variant="ghost" data-wm-cancel ?disabled=${this.busy} @click=${()=>this.pending=null}>${v("cancel")}</sw-button>
        <sw-button variant=${r?"danger":"primary"} data-wm-confirm ?disabled=${this.busy||!i} @click=${()=>void this.confirm()}>${n}</sw-button></div>
    </sw-dialog>`}render(){if(this.concealed)return d;if(this.loading)return o`<sw-card flush data-wm-card><sw-state-panel state="loading"></sw-state-panel></sw-card>`;if(this.failed||!this.view)return o`<sw-card flush data-wm-card><sw-state-panel state="error" data-wm-load-error heading=${v("loadFailed")} hint=${this.failed}
        actionLabel=${v("retry")} @action=${()=>void this.load()}></sw-state-panel></sw-card>`;const e=this.view;return o`<sw-card flush data-wm-card data-running=${e.running?"yes":"no"}>
      <h3 class="hd">${v("title")}</h3>
      <p class="lead">${v("lead")}</p>
      ${this.facts(e)}
      ${this.switchRow(e,"enabled")}
      ${e.switches.enabled==="on"?this.switchRow(e,"core_risk"):d}
      ${e.switches.enabled==="on"&&e.phrases.startup?this.switchRow(e,"startup"):d}
      ${e.keep_runs!==void 0?this.keepRow(e):d}
      ${this.actions(e)}
      ${this.checkList()}
      ${this.jobView(e.job)}
      ${this.error?o`<div class="msg" style="padding-block-start:14px"><div class="note err" role="alert" data-wm-error><sw-icon name="warning" size="16"></sw-icon><span>${this.error}</span></div></div>`:d}
      ${this.notice&&!this.error?o`<div class="msg" style="padding-block-start:14px"><div class="note info" role="status" data-wm-notice><sw-icon name="check" size="16"></sw-icon><span>${this.notice}</span></div></div>`:d}
      ${e.unattended_permitted?d:o`<p class="foot-note" data-wm-unattended>${v("unattended")}</p>`}
    </sw-card>
    ${this.dialog()}`}};H.styles=[vt,N`
      :host { display: block; margin-block-start: 16px; }
      .hd { margin: 0; padding: 14px 14px 0; color: var(--sw-heading); font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-bold); }
      .lead { margin: 4px 0 0; padding: 0 14px 14px; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0; border-block-start: 1px solid var(--sw-border); }
      .fact { padding: 12px 14px; min-inline-size: 0; }
      .fact + .fact { border-inline-start: 1px solid var(--sw-border); }
      .fact .l { margin: 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      .fact .v { margin: 4px 0 0; color: var(--sw-heading); font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-bold); direction: ltr; unicode-bidi: isolate; text-align: start; overflow-wrap: anywhere; }
      .fact .s { margin: 4px 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); overflow-wrap: anywhere; }
      .pill { display: inline-flex; align-items: center; min-block-size: 24px; padding: 0 10px; border-radius: var(--sw-r-pill); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-bold); background: var(--sw-surface-3, var(--sw-border)); color: var(--sw-text-2); }
      .pill[data-tone='ok'], .pill[data-state='on'] { background: var(--sw-success-bg, var(--sw-toggle-on)); color: var(--sw-success-text, var(--sw-text)); }
      .pill[data-tone='warn'] { background: var(--sw-warning-soft, var(--sw-surface-3)); color: var(--sw-text); }
      .pill[data-tone='danger'] { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
      .row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px 14px; align-items: center; padding: 14px; border-block-start: 1px solid var(--sw-border); }
      .row .t { margin: 0; font-size: var(--sw-fs-md); color: var(--sw-heading); font-weight: var(--sw-fw-bold); display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
      .row .x { margin: 2px 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .actions { display: flex; flex-wrap: wrap; gap: 8px; padding: 14px; border-block-start: 1px solid var(--sw-border); }
      .list { margin: 0; padding: 0 14px 14px; list-style: none; display: grid; gap: 6px; }
      .list li { display: grid; grid-template-columns: 18px minmax(0, 1fr) auto; gap: 8px; align-items: center; font-size: var(--sw-fs-sm); color: var(--sw-text); }
      .list li .c { grid-column: 2 / -1; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      .list li[data-state='fail'], .list li[data-state='failed'] { color: var(--sw-danger-text); }
      .list li[data-state='pending'] { color: var(--sw-text-3); }
      .sec { padding: 12px 14px 0; border-block-start: 1px solid var(--sw-border); }
      .sec h4 { margin: 0 0 8px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-bold); }
      .code { font-family: var(--sw-font-mono, monospace); direction: ltr; unicode-bidi: isolate; }
      .msg { padding: 0 14px 14px; }
      .foot-note { margin: 0; padding: 10px 14px 14px; color: var(--sw-text-3); font-size: var(--sw-fs-xs); border-block-start: 1px solid var(--sw-border); }
      .typed { display: grid; gap: 6px; margin-block-start: 12px; }
      .typed .lbl { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
      .typed .phrase { font-weight: var(--sw-fw-bold); color: var(--sw-heading); }
      .typed input { min-block-size: 40px; padding: 0 10px; border-radius: var(--sw-r-md); border: 1px solid var(--sw-border-strong, var(--sw-border)); background: var(--sw-surface); color: var(--sw-text); font: inherit; font-size: var(--sw-fs-md); }
      .err-line { margin: 10px 0 0; color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
      .foot { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; margin-block-start: 14px; }
      .keep { display: flex; gap: 8px; align-items: center; }
      .keep select { min-block-size: 40px; min-inline-size: 72px; padding: 0 10px; border-radius: var(--sw-r-md); border: 1px solid var(--sw-border-strong, var(--sw-border)); background: var(--sw-surface); color: var(--sw-text); font: inherit; font-size: var(--sw-fs-md); }
      @media (max-width: 767px) {
        .facts { grid-template-columns: minmax(0, 1fr); }
        .fact + .fact { border-inline-start: 0; border-block-start: 1px solid var(--sw-border); }
        .row { grid-template-columns: minmax(0, 1fr); }
        .actions sw-button { flex: 1 1 100%; }
      }
    `];Y([p()],H.prototype,"loading",2);Y([p()],H.prototype,"failed",2);Y([p()],H.prototype,"concealed",2);Y([p()],H.prototype,"view",2);Y([p()],H.prototype,"pending",2);Y([p()],H.prototype,"typed",2);Y([p()],H.prototype,"busy",2);Y([p()],H.prototype,"dlgError",2);Y([p()],H.prototype,"error",2);Y([p()],H.prototype,"notice",2);Y([p()],H.prototype,"check",2);Y([p()],H.prototype,"checking",2);Y([p()],H.prototype,"keepDraft",2);Y([p()],H.prototype,"keepSaving",2);Y([p()],H.prototype,"keepNote",2);H=Y([M("system-security-wiskey-managed")],H);const $e="wiskey/package",qa=()=>P($e);function Wl(e){const t=new FormData;return t.append("file",e,e.name),Xi(`${$e}/upload`,t)}const Ql=(e,t=!1)=>E(`${$e}/install`,t?{version:e,allow_downgrade:!0}:{version:e}),Gl=()=>E(`${$e}/rollback`),Yl=e=>Ke(`${$e}/site`,{lab:e}),Jl=()=>E(`${$e}/restart-done`),Xl=e=>Ke(`${$e}/bundle`,{auto_install:e});function Fa(e){return!e||e.state==="none"?"none":e.state==="invalid"?"invalid":e.version?e.state==="included_newer"?"offer":e.state==="included_blocked"?"blocked":e.state==="included_same"||e.state==="included_older"?"quiet":"none":"none"}function xi(e){return e.installed?"installed":e.refused==="downgrade"?"downgrade":e.refused?"refused":"install"}function Zl(e){return e==="match"?"ok":e==="modified"||e==="replaced"?"danger":"info"}function cs(e){const t=e instanceof z?e.body.details?.findings:e;return Array.isArray(t)?t.filter(s=>!!s&&typeof s=="object"&&typeof s.code=="string"&&s.level==="error"):[]}function Ft(e){return e instanceof z?e.status===403?"forbidden":e.status===413?"too_large":e.status===409?"conflict":e.status===422?"invalid":"other":"other"}const ki=e=>e instanceof z?e.code:null,zi=e=>(e/(1024*1024)).toFixed(1),ed=()=>P(`${$e}/feed`),Ha=e=>Ke(`${$e}/feed`,e),td=()=>E(`${$e}/feed/check`),sd=e=>E(`${$e}/feed/download`,{version:e}),Va=()=>E(`${$e}/feed/install-latest`),Si=new Set(["feed_offline","feed_unavailable","download_failed","busy"]);function ad(e){return e.state==="ok"?"ok":e.state==="error"?e.last_code&&Si.has(e.last_code)?"warn":"danger":"info"}function id(e){return e.state==="up_to_date"?"ok":e.state==="restart_needed"||e.state==="no_target"?"warn":e.state==="problem"?e.problem_code&&Si.has(e.problem_code)?"warn":"danger":"info"}function rd(e){return e.action?e.state==="problem"?"ocRetry":e.action==="install"?"ocInstall":e.target_version?"ocUpdateTo":"ocUpdate":null}function nd(e){const t=e.trim();if(!t||t.length>512||/\s/.test(t)||[...t].some(a=>a.charCodeAt(0)<32||a.charCodeAt(0)===127))return!1;let s;try{s=new URL(t)}catch{return!1}return s.protocol==="https:"&&!!s.hostname&&!s.username&&!s.password&&!s.search&&!s.hash&&!t.includes("?")&&!t.includes("#")}const ja=e=>/^[A-Za-z0-9._~+/=-]{8,512}$/.test(e);function od(e){return e.license_unreadable?"fLicenseUnreadable":e.license_set?e.license_last4?"fLicenseSet":"fLicenseSetShort":"fLicenseUnset"}const ld=e=>(e?.packages??[]).filter(t=>t.source==="feed"&&xi(t)==="install");function dd(e){const t=e.entries.filter(a=>a.status==="available"),s=e.entries.filter(a=>["rejected","too_large","wrong_channel","needs_newer_arx","conflict"].includes(a.status));return{offered:t,blocked:s}}function cd(e){const t=[0,1,6,12,24,48,168];return t.includes(e)?t:[...t,e].sort((s,a)=>s-a)}function pd(e,t){const s={};return t.url.trim()!==(e.url_default?"":e.url??"")&&(s.url=t.url.trim()),t.license&&(s.license=t.license),t.channel!==e.channel&&(s.channel=t.channel),t.interval_h!==e.interval_h&&(s.interval_h=t.interval_h),t.auto_download!==e.auto_download&&(s.auto_download=t.auto_download),t.auto_install!==e.auto_install&&(s.auto_install=t.auto_install),s}const Qt={title:"גרסת WisKey",lead:"חבילות WisKey חתומות מותקנות רק מכאן. כל חבילה נבדקת (חתימה, קבצים, ערוץ) לפני שהיא נשמרת ולפני ההתקנה, והגרסה הקודמת נשמרת כגיבוי.",installed:"מותקן",origin:"מקור ההתקנה",site:"סוג האתר",none:"לא מותקן",notMapped:"תיקיית ההגדרות אינה זמינה",originPackage:"מחבילה חתומה",originOther:"לא מחבילה של המערכת",siteLab:"מעבדה",siteCustomer:"אתר לקוח",siteChange:"שינוי",int_match:"תואם לחבילה",int_modified:"שונה אחרי ההתקנה",int_replaced:"הוחלף בגרסה אחרת",int_unknown:"לא ידוע",int_not_installed:"לא מותקן",changedFiles:"קבצים ששונו: {n}",restartTitle:"נדרשת הפעלה מחדש של תשתית המערכת",restartText:"הגרסה החדשה תיטען רק אחרי הפעלה מחדש. המערכת לא מפעילה מחדש בעצמה.",restartDone:"הפעלתי מחדש",packagesTitle:"חבילות זמינות",noPackages:"אין חבילות זמינות. אפשר להעלות חבילה חתומה.",ch_lab:"מעבדה",ch_stable:"יציב",builtAt:"נבנתה",acceptedAt:"התקבלה",src_upload:"הועלתה",src_bundled:"מצורפת לגרסה",acceptance:"{passed} בדיקות עברו, {not_run} בדיקות לא הורצו",changelog:"מה חדש",installedPill:"מותקנת",install:"התקנה",installOlder:"התקנת גרסה ישנה",ref_lab_package_at_customer_site:"חבילת מעבדה: לא באתר לקוח",ref_downgrade:"ישנה מהמותקנת",ref_below_min_version:"ישנה מהגרסה המזערית שמותרת למפתח החתימה",upload:"העלאת חבילה",uploading:"מעלה ובודק…",uploadLimit:"עד {mb} MB",rollback:"חזרה לגרסה הקודמת",rollbackTo:"חזרה ל־{version}",backups:"גיבויים שמורים: {n}",noKey:"עדיין לא הוגדר מפתח החתימה של WisKey, ולכן כל חבילה תידחה.",lastOk:"הפעולה האחרונה הצליחה",lastFailed:"הפעולה האחרונה נדחתה",findings:"ממצאים",bundledRefused:"חבילות מצורפות שנדחו: {n}",details:"פרטים",cancel:"ביטול",confirm:"אישור",retry:"נסו שוב",loadFailed:"הטעינה נכשלה",failed:"הפעולה נכשלה",forbidden:"רק מנהל מערכת יכול לבצע פעולה זו.",tooLarge:"הקובץ גדול מהמותר לחבילה.",installQ:"להתקין את WisKey {version}?",installText:"הגרסה המותקנת תישמר כגיבוי ותוחלף. אחרי ההתקנה נדרשת הפעלה מחדש של תשתית המערכת.",downgradeQ:"להתקין את הגרסה הישנה {version}?",downgradeText:"זו התקנה לאחור. היא תתבצע רק אם החבילה המותקנת מתירה חזרה לגרסה זו בלי אובדן נתונים.",downgradeAck:"אני מאשר התקנה של גרסה ישנה",rollbackQ:"לחזור לגרסה {version}?",rollbackText:"הגיבוי האחרון יוחזר במקום הגרסה המותקנת. אחרי החזרה נדרשת הפעלה מחדש של תשתית המערכת.",siteLabQ:"לסמן את האתר כמעבדה?",siteLabText:"באתר מעבדה מותר להתקין גם חבילות מעבדה (גרסות ניסיון). אתר לקוח מקבל רק חבילות יציבות.",siteCustomerQ:"לסמן את האתר כאתר לקוח?",siteCustomerText:"מעכשיו יתקבלו רק חבילות יציבות. חבילת מעבדה שכבר הותקנה נשארת.",restartQ:"תשתית המערכת הופעלה מחדש?",restartQText:"ההודעה תוסר. אם עדיין לא הופעלה מחדש, הגרסה החדשה עדיין לא פועלת.",done_stored:"החבילה נבדקה ונשמרה",done_already_stored:"החבילה כבר שמורה",done_installed:"הגרסה הותקנה",done_already_installed:"הגרסה כבר מותקנת",done_rolled_back:"הגרסה הקודמת הוחזרה",code_package_refused:"החבילה נדחתה: היא אינה עומדת בחוזה החבילות",code_too_large:"הקובץ גדול מהמותר",code_version_conflict:"גרסה זו כבר התקבלה עם תוכן אחר",code_busy:"פעולה אחרת רצה כעת",code_package_not_found:"החבילה אינה זמינה",code_ha_config_not_mapped:"תיקיית ההגדרות אינה זמינה לתוסף",code_installed_not_a_folder:"הרכיב המותקן אינו תיקייה רגילה",code_installed_version_unknown:"מספר הגרסה המותקנת אינו מזוהה",code_downgrade_refused:"התקנה לאחור דורשת אישור מפורש",code_downgrade_not_safe:"החבילה המותקנת אינה מתירה חזרה לגרסה זו",code_extract_failed:"פריסת החבילה נכשלה; הגרסה הקודמת נשארה",code_swap_failed:"החלפת התיקייה נכשלה; הגרסה הקודמת נשארה",code_no_backup:"אין גיבוי לחזור אליו",code_rollback_not_safe:"החבילה המותקנת אינה מתירה חזרה לגרסת הגיבוי",code_store_failed:"שמירת החבילה נכשלה",f_signature_bad:"החתימה אינה תקינה",f_unknown_key_id:"מפתח החתימה אינו מוכר",f_signature_missing:"חסרה חתימה",f_lab_package_at_customer_site:"חבילת מעבדה באתר לקוח",f_lab_file_in_stable_package:"קובץ מעבדה בחבילה יציבה",f_acceptance_failed:"בדיקות הקבלה נכשלו",f_hash_mismatch:"תוכן קובץ אינו תואם",f_file_missing:"קובץ חסר",f_file_extra:"קובץ שאינו ברשימה",f_path_unsafe:"נתיב לא בטוח",f_version_mismatch:"מספר הגרסה אינו תואם",f_requirements_mismatch:"רשימת התלויות אינה תואמת",f_secret_pattern:"נמצא מידע רגיש בקובץ",f_arx_too_old:"נדרשת גרסת מערכת חדשה יותר",f_below_min_version:"הגרסה ישנה מהגרסה המזערית שמותרת למפתח החתימה",f_zip_too_large:"הקובץ גדול מהמותר",f_index_mismatch:"החבילה אינה תואמת לרשימה החתומה של מקור העדכונים",src_feed:"הורדה ממקור העדכונים",done_download:"החבילה הורדה ונשמרה",feedTitle:"מקור עדכונים",feedLead:"המערכת מורידה בעצמה חבילות WisKey חתומות משירות ההורדות, בודקת אותן ומתקינה אותן בלחיצה אחת, עם גיבוי וחזרה.",fs_running:"בודק עכשיו…",fs_not_configured:"לא הוגדר",fs_off:"בדיקה אוטומטית כבויה",fs_never:"עוד לא נבדק",fs_ok:"תקין",fs_error:"שגיאה",lastCheck:"בדיקה אחרונה",nextCheck:"הבדיקה הבאה",noNextCheck:"לא מתוזמנת",feedChannel:"ערוץ",lastError:"שגיאה אחרונה",checkNow:"בדיקה עכשיו",checking:"בודק…",feedSettings:"הגדרות המקור",feedSettingsClose:"סגירת ההגדרות",fUrl:"כתובת המקור",fUrlHint:"כתובת https מלאה. מעבר לשרת אחר מוחק את מפתח ההורדה השמור.",fUrlDefault:"בשימוש: כתובת ברירת המחדל של שירות ההורדות. אין צורך להזין כתובת.",fLicense:"מפתח ההורדה של האתר",fLicenseSet:"מוגדר, מסתיים ב־{last4}. השארת השדה ריק לא משנה אותו.",fLicenseSetShort:"מוגדר. השארת השדה ריק לא משנה אותו.",fLicenseUnset:"לא הוגדר מפתח הורדה",fLicenseUnreadable:"המפתח השמור אינו קריא. יש להזין אותו מחדש.",fClearLicense:"מחיקת המפתח",fChannelLabOnly:"ערוץ המעבדה זמין רק באתר שמסומן כמעבדה",fInterval:"בדיקה אוטומטית",intervalOff:"כבויה (בדיקה ידנית בלבד)",intervalHours:"כל {n} שעות",intervalHour:"כל שעה",fAutoDownload:"הורדה אוטומטית של גרסה חדשה",fAutoInstall:"התקנה אוטומטית",fAutoInstallHint:"כבוי כברירת מחדל: ההתקנה נשארת בלחיצה אחת. כשמופעל, רק גרסה יציבה משדרגת גרסה מותקנת, עם גיבוי, ונדרשת הפעלה מחדש של תשתית המערכת.",save:"שמירה",saved:"ההגדרות נשמרו",urlInvalid:"כתובת https מלאה בלבד, בלי שם משתמש, פרמטרים או עוגן",licenseInvalid:"המפתח אינו בפורמט תקין",readyTitle:"הורדו, מוכנות להתקנה",offeredTitle:"גרסאות במקור",download:"הורדה",sizeMb:"{mb} MB",st_rejected:"נדחתה",st_too_large:"גדולה מהמותר",st_wrong_channel:"חבילת מעבדה: לא באתר לקוח",st_needs_newer_arx:"נדרשת גרסת מערכת חדשה יותר",st_conflict:"גרסה זו כבר התקבלה עם תוכן אחר",fd_up_to_date:"אין גרסה חדשה",fd_available:"יש גרסה חדשה להורדה",fd_downloaded:"גרסה חדשה הורדה ומוכנה להתקנה",fd_installed:"גרסה חדשה הורדה והותקנה",fe_not_configured:"לא הוגדרו כתובת ומפתח הורדה",fe_license_unreadable:"מפתח ההורדה השמור אינו קריא",fe_license_invalid:"מפתח ההורדה נדחה: הוא אינו מוכר או שבוטל",fe_license_forbidden:"מפתח ההורדה אינו מתיר את הערוץ הזה",fe_channel_not_found:"הערוץ לא נמצא במקור",fe_feed_unavailable:"המקור אינו זמין כרגע. ננסה שוב בעוד שעה",fe_feed_offline:"אין חיבור למקור. ננסה שוב בעוד שעה",fe_feed_bad_answer:"המקור ענה תשובה לא צפויה",fe_redirect_refused:"המקור הפנה לכתובת לא מאובטחת",fe_index_invalid:"רשימת הגרסאות במקור אינה תקינה",fe_index_too_large:"רשימת הגרסאות גדולה מהמותר",fe_index_signature_bad:"החתימה על רשימת הגרסאות אינה תקינה",fe_index_unknown_key:"רשימת הגרסאות חתומה במפתח לא מוכר",fe_index_wrong_channel:"המקור החזיר רשימה של ערוץ אחר",fe_index_expired:"תוקף רשימת הגרסאות פג",fe_index_replayed:"המקור החזיר רשימה ישנה מהקודמת",fe_entry_url_invalid:"כתובת של חבילה ברשימה אינה תקינה",fe_package_missing:"החבילה לא נמצאה במקור",fe_download_failed:"ההורדה נכשלה. ננסה שוב בעוד שעה",fe_size_mismatch:"גודל החבילה אינו תואם לרשימה החתומה",fe_hash_mismatch:"תוכן החבילה אינו תואם לרשימה החתומה",fe_package_refused:"החבילה נדחתה בבדיקה",fe_version_conflict:"גרסה זו כבר התקבלה עם תוכן אחר",fe_store_failed:"שמירת החבילה נכשלה",fe_busy:"פעולה אחרת על חבילות רצה. ננסה שוב",fe_not_offered:"הגרסה אינה מוצעת להורדה",fe_too_large:"החבילה ברשימה גדולה מהמותר",fe_wrong_channel:"חבילת מעבדה ברשימה של אתר לקוח",fe_feed_url_refused:"כתובת המקור מפנה לכתובת פנימית, מקומית או שמורה. ההורדה נחסמה",fe_no_package:"שירות ההורדות אינו מציע כרגע גרסה לאתר הזה",fe_needs_newer_arx:"הגרסה החדשה דורשת גרסת מערכת חדשה יותר. יש לעדכן את המערכת תחילה",fe_install_refused:"ההתקנה לא בוצעה והגרסה הקודמת נשארה כפי שהייתה. הפרטים בכרטיס הגרסה",ocTitle:"התקנה בלחיצה",oc_working:"מוריד, בודק ומתקין…",oc_needs_source:"עוד לא הוגדרה כתובת של שירות ההורדות",oc_needs_key:"חסר מפתח ההורדה של האתר",oc_no_target:"תיקיית ההגדרות של תשתית המערכת אינה זמינה, ולכן אי אפשר להתקין מכאן",oc_restart_needed:"WisKey {installed} הותקן. הוא ייטען אחרי הפעלה מחדש של תשתית המערכת",oc_not_installed:"WisKey עוד לא מותקן",oc_update_available:"מותקן {installed}. גרסה {version} זמינה",oc_up_to_date:"WisKey {installed} מותקן ומעודכן",oc_not_checked:"WisKey {installed} מותקן. עוד לא נבדק אם יש גרסה חדשה",oc_problem:"הפעולה האחרונה לא הצליחה",ocInstall:"התקנת WisKey",ocUpdate:"בדיקה ועדכון",ocUpdateTo:"עדכון ל־{version}",ocRetry:"ניסיון נוסף",ocKeyHint:"המפתח שנמסר עבור האתר הזה. הוא נשמר מוצפן ואינו מוצג שוב.",ocSaveInstall:"שמירה והתקנה",ocNote:"החבילה נבדקת לפני ההתקנה (חתימה, קבצים, התאמה לגרסת המערכת), והגרסה הקודמת נשמרת כגיבוי.",ocOpenSettings:"הגדרת הכתובת",code_feed_busy:"בדיקה של מקור העדכונים כבר רצה",code_feed_url_invalid:"כתובת https מלאה בלבד, בלי שם משתמש, פרמטרים או עוגן",code_feed_url_refused:"הכתובת מפנה לכתובת פנימית, מקומית או שמורה. מותרת רק כתובת אינטרנט ציבורית",code_feed_url_unresolved:"לא ניתן לאתר את שם השרת. יש לבדוק את הכתובת",code_license_invalid_format:"מפתח ההורדה אינו בפורמט תקין",code_license_store_failed:"שמירת מפתח ההורדה נכשלה",code_channel_invalid:"ערוץ העדכונים אינו מוכר",code_channel_needs_lab_site:"ערוץ המעבדה זמין רק באתר שמסומן כמעבדה",code_interval_invalid:"מרווח הבדיקה אינו תקין",bl_included_newer:"WisKey {version} כלולה בגרסה",bl_included_blocked:"WisKey {version} כלולה בגרסה, אבל אי אפשר להתקין אותה כאן",blInstalledNow:"מותקן כעת: {installed}",blInstall:"התקן",blAuto:"התקנה אוטומטית של WisKey הכלולה בגרסה",blAutoHint:"בהפעלת המערכת, רק כשהגרסה הכלולה חדשה מהמותקנת. אף פעם לא לגרסה ישנה יותר.",blAutoOnQ:"להפעיל התקנה אוטומטית של WisKey הכלולה?",blAutoOnText:"בכל הפעלה של המערכת, אם הגרסה הכלולה חדשה מהמותקנת (או ש־WisKey לא מותקן), היא תיבדק ותותקן, והגרסה הקודמת תישמר כגיבוי. אחרי התקנה נדרשת הפעלה מחדש של תשתית המערכת.",blAutoOffQ:"לכבות את ההתקנה האוטומטית של WisKey הכלולה?",blAutoOffText:"הגרסה הכלולה תותקן רק בלחיצה.",blInvalid:"חבילת WisKey הכלולה בגרסה נדחתה בבדיקה ולא תותקן.",code_bundle_invalid:"חבילת WisKey הכלולה בגרסה נדחתה בבדיקה ולא תותקן",f_bundle_unreadable:"תיקיית החבילה הכלולה אינה קריאה",f_bundle_unexpected_entry:"בתיקיית החבילה הכלולה יש קובץ שאינו שייך לה",f_bundle_multiple_packages:"בתיקיית החבילה הכלולה יש יותר מחבילה אחת",f_bundle_checksums_without_package:"קובץ סיכום ביקורת בלי חבילה",f_bundle_checksums_missing:"חסר קובץ סיכום הביקורת של החבילה",f_bundle_checksums_invalid:"קובץ סיכום הביקורת אינו תקין",f_bundle_checksum_mismatch:"סיכום הביקורת אינו תואם לחבילה",f_bundle_not_stable:"רק חבילה יציבה יכולה להיכלל בגרסה"},Ri=_e("en","i18n/wiskey-package","en"),hd={he:Qt,en:Ri};function Oi(){return Pe(["en"])}function u(e,t,s=Oi()){const a=hd[s][e]??Qt[e]??e;return gt(a,t)}function L(e,t,s=Oi(),a){if(!t)return null;const i=`${e}${t}`;return i in Qt?u(i,a,s):null}mt("i18n/wiskey-package",{he:Qt,en:Ri});var ud=Object.defineProperty,fd=Object.getOwnPropertyDescriptor,pe=(e,t,s,a)=>{for(var i=a>1?void 0:a?fd(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&ud(t,s,i),i};const wd=3e3;function ps(e){if(!e)return"—";const t=new Date(e);return Number.isNaN(t.getTime())?e:Wa(Os(t))}let Z=class extends I{constructor(){super(...arguments),this.packages=null,this.editable=!1,this.feed=null,this.concealed=!1,this.failed="",this.busy=!1,this.editing=!1,this.form=null,this.formError="",this.notice="",this.error="",this.key=""}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){super.disconnectedCallback(),this.timer!==void 0&&clearTimeout(this.timer),this.timer=void 0}async load(){const e=this.feed?.running??!1;try{this.feed=await ed(),this.failed=""}catch(t){Ft(t)==="forbidden"?this.concealed=!0:this.failed=A(t);return}e&&!this.feed.running&&this.finished(),this.follow()}follow(){this.timer!==void 0&&clearTimeout(this.timer),this.timer=this.feed?.running&&this.isConnected?setTimeout(()=>void this.load(),wd):void 0}finished(){const e=this.feed;e&&(e.state==="error"?this.error=L("fe_",e.last_code)??u("fs_error"):this.notice=L("fd_",e.last_code)??u("lastOk"),this.dispatchEvent(new CustomEvent("wp-feed-changed",{bubbles:!0,composed:!0})))}refusalText(e){return Ft(e)==="forbidden"?u("forbidden"):L("code_",ki(e))??`${u("failed")} · ${A(e)}`}async run(e){if(!(this.busy||!this.editable)){this.busy=!0,this.error="",this.notice="";try{this.feed=await e(),this.feed.running||this.finished(),this.follow()}catch(t){this.error=this.refusalText(t)}finally{this.busy=!1}}}async saveKeyAndInstall(){const e=this.key.trim();if(!ja(e)){this.error=u("licenseInvalid");return}await this.run(async()=>(await Ha({license:e}),this.key="",Va()))}oneClick(e){const t=e.one_click,s=!this.editable||this.busy||e.running,a=rd(t),i={installed:t.installed_version??"",version:t.target_version??""};return o`<div class="oc" data-wf-oneclick data-state=${t.state}>
      <p class="oc-t"><span>${u("ocTitle")}</span>
        <span class="pill" data-tone=${id(t)} data-wf-oneclick-state=${t.state}>${L("oc_",t.state,void 0,i)??t.state}</span></p>
      ${a?o`<sw-button variant="primary" size="sm" icon="download" data-wf-oneclick-run ?disabled=${s}
        @click=${()=>void this.run(Va)}>${u(a,i)}</sw-button>`:o`<span></span>`}
      ${t.state==="problem"&&t.problem_code?o`<p class="err-line wide" role="alert" data-wf-oneclick-problem=${t.problem_code}>${L("fe_",t.problem_code)??L("st_",t.problem_code)??t.problem_code}</p>`:d}
      ${t.state==="needs_key"&&this.editable?o`<div class="oc-key wide">
        <sw-field label=${u("fLicense")} hint=${u("ocKeyHint")}><input type="password" dir="ltr" autocomplete="new-password" spellcheck="false"
          data-wf-oneclick-key .value=${this.key} @input=${r=>{this.key=r.target.value}} /></sw-field>
        <sw-button variant="primary" data-wf-oneclick-save ?disabled=${s||!this.key.trim()} @click=${()=>void this.saveKeyAndInstall()}>${u("ocSaveInstall")}</sw-button>
      </div>`:d}
      ${t.state==="needs_source"&&this.editable&&!this.editing?o`<div class="wide"><sw-button size="sm" variant="secondary" data-wf-oneclick-settings
        ?disabled=${this.busy} @click=${()=>this.openForm()}>${u("ocOpenSettings")}</sw-button></div>`:d}
      <p class="note wide">${u("ocNote")}</p>
    </div>`}openForm(){const e=this.feed;e&&(this.form={url:e.url_default?"":e.url??"",license:"",channel:e.channel==="lab"?"lab":"stable",interval_h:e.interval_h,auto_download:e.auto_download,auto_install:e.auto_install},this.formError="",this.editing=!0)}toggleForm(){if(!this.editing){this.openForm();return}this.editing=!1,this.form=null}editForm(e){this.form&&(this.form={...this.form,...e})}async save(e=!1){const t=this.feed,s=this.form;if(!t||!s||this.busy||!this.editable)return;if(s.url.trim()&&!nd(s.url)){this.formError=u("urlInvalid");return}if(s.license&&!ja(s.license)){this.formError=u("licenseInvalid");return}const a=e?{clear_license:!0}:pd(t,s);this.busy=!0,this.formError="";try{this.feed=await Ha(a),this.editing=!1,this.form=null,this.notice=u("saved")}catch(i){this.formError=this.refusalText(i)}finally{this.busy=!1}}facts(e){return o`<div class="facts" data-wf-facts>
      <div><p class="l">${u("lastCheck")}</p><p class="v" data-wf-last>${ps(e.last_check_at)}</p></div>
      <div><p class="l">${u("nextCheck")}</p><p class="v" data-wf-next>${e.next_check_at?ps(e.next_check_at):u("noNextCheck")}</p></div>
      <div><p class="l">${u("feedChannel")}</p><p class="v" data-wf-channel=${e.channel_effective}>${L("ch_",e.channel_effective)??e.channel_effective}</p></div>
    </div>
    ${e.state==="error"&&e.last_error?o`<p class="err-line" role="alert" data-wf-error=${e.last_error.code}>${u("lastError")}:
      ${L("fe_",e.last_error.code)??L("st_",e.last_error.code)??e.last_error.code} · ${ps(e.last_error.at)}</p>`:d}`}ready(e){if(!e.length)return d;const t=!this.editable||this.busy;return o`<h5>${u("readyTitle")}</h5>
      ${e.map(s=>o`<div class="row" data-wf-ready=${s.version}>
        <p class="t"><span class="ver">${s.version}</span><span class="pill" data-tone=${s.channel==="stable"?"ok":"warn"}>${L("ch_",s.channel)??s.channel}</span></p>
        <sw-button variant="primary" size="sm" data-wf-install ?disabled=${t}
          @click=${()=>this.dispatchEvent(new CustomEvent("wp-feed-install",{detail:{version:s.version},bubbles:!0,composed:!0}))}>${u("install")}</sw-button>
      </div>`)}`}offered(e){const{offered:t,blocked:s}=dd(e);if(!t.length&&!s.length)return d;const a=!this.editable||this.busy||e.running,i=(r,n)=>o`<div class="row" data-wf-entry=${r.version} data-status=${r.status}>
      <p class="t"><span class="ver">${r.version}</span><span class="x">${u("sizeMb",{mb:zi(r.size)})}</span>
        ${n?d:o`<span class="pill" data-tone="danger">${L("st_",r.status)??r.status}${r.rejected_code?o` · ${L("fe_",r.rejected_code)??r.rejected_code}`:d}</span>`}</p>
      ${n?o`<sw-button variant="secondary" size="sm" icon="download" data-wf-download ?disabled=${a}
        @click=${()=>void this.run(()=>sd(r.version))}>${u("download")}</sw-button>`:o`<span></span>`}
    </div>`;return o`<h5>${u("offeredTitle")}</h5>${t.map(r=>i(r,!0))}${s.map(r=>i(r,!1))}`}settingsForm(e){const t=this.form;if(!this.editing||!t)return d;const s=u(od(e),{last4:e.license_last4??""});return o`<div class="form" data-wf-form>
      <sw-field class="wide" label=${u("fUrl")} hint=${e.url_default?u("fUrlDefault"):u("fUrlHint")}><input type="url" dir="ltr" inputmode="url" autocomplete="off" spellcheck="false"
        data-wf-url .value=${t.url} @input=${a=>this.editForm({url:a.target.value})} /></sw-field>
      <div class="wide"><sw-field label=${u("fLicense")}><input type="password" dir="ltr" autocomplete="new-password" spellcheck="false"
        data-wf-license .value=${t.license} @input=${a=>this.editForm({license:a.target.value})} /></sw-field>
        <p class="note" data-wf-license-state>${s}</p></div>
      <sw-field label=${u("feedChannel")} hint=${e.lab_site?"":u("fChannelLabOnly")}><select data-wf-channel-select
        @change=${a=>this.editForm({channel:a.target.value==="lab"?"lab":"stable"})}>
        <option value="stable" ?selected=${t.channel==="stable"}>${u("ch_stable")}</option>
        <option value="lab" ?selected=${t.channel==="lab"} ?disabled=${!e.lab_site}>${u("ch_lab")}</option></select></sw-field>
      <sw-field label=${u("fInterval")}><select data-wf-interval
        @change=${a=>this.editForm({interval_h:Number(a.target.value)})}>
        ${cd(t.interval_h).map(a=>o`<option value=${a} ?selected=${a===t.interval_h}>${a===0?u("intervalOff"):a===1?u("intervalHour"):u("intervalHours",{n:a})}</option>`)}</select></sw-field>
      <label class="sw-line wide"><sw-toggle size="sm" labelHidden in-label label=${u("fAutoDownload")} data-wf-auto-download .checked=${t.auto_download}
        @change=${a=>this.editForm({auto_download:Nt(a)})}></sw-toggle><span>${u("fAutoDownload")}</span></label>
      <div class="wide"><label class="sw-line"><sw-toggle size="sm" labelHidden in-label label=${u("fAutoInstall")} data-wf-auto-install .checked=${t.auto_install}
        @change=${a=>this.editForm({auto_install:Nt(a)})}></sw-toggle><span>${u("fAutoInstall")}</span></label>
        <p class="note">${u("fAutoInstallHint")}</p></div>
      ${this.formError?o`<p class="err-line wide" role="alert" data-wf-form-error>${this.formError}</p>`:d}
      <div class="foot wide">
        ${e.license_set||e.license_unreadable?o`<sw-button variant="ghost" data-wf-clear-license ?disabled=${this.busy} @click=${()=>void this.save(!0)}>${u("fClearLicense")}</sw-button>`:d}
        <sw-button variant="ghost" data-wf-form-cancel ?disabled=${this.busy} @click=${()=>{this.editing=!1,this.form=null}}>${u("cancel")}</sw-button>
        <sw-button variant="primary" data-wf-save ?disabled=${this.busy} @click=${()=>void this.save()}>${u("save")}</sw-button>
      </div>
    </div>`}render(){if(this.concealed)return d;const e=this.feed;if(!e)return this.failed?o`<div class="sec" data-wf><p class="err-line" data-wf-load-error>${u("loadFailed")} · ${this.failed}</p></div>`:d;const t=e.running||this.busy;return o`<div class="sec" data-wf data-state=${e.state}>
      <div class="head">
        <h4>${u("feedTitle")}</h4>
        <span class="pill" data-tone=${ad(e)} data-wf-state=${e.state}>${L("fs_",e.state)??e.state}</span>
        <span class="grow"></span>
        <sw-button size="sm" variant="secondary" icon="refresh" data-wf-check ?disabled=${!this.editable||t||e.state==="not_configured"}
          @click=${()=>void this.run(td)}>${u(t?"checking":"checkNow")}</sw-button>
        ${this.editable?o`<sw-button size="sm" variant="ghost" data-wf-edit ?disabled=${this.busy}
          @click=${()=>this.toggleForm()}>${u(this.editing?"feedSettingsClose":"feedSettings")}</sw-button>`:d}
      </div>
      <p class="x">${u("feedLead")}</p>
      ${this.oneClick(e)}
      ${this.facts(e)}
      ${this.error?o`<p class="err-line" role="alert" data-wf-run-error>${this.error}</p>`:d}
      ${this.notice&&!this.error?o`<p class="ok-line" role="status" data-wf-notice>${this.notice}</p>`:d}
      ${this.ready(ld(this.packages))}
      ${this.offered(e)}
      ${this.settingsForm(e)}
    </div>`}};Z.styles=[vt,N`
      :host { display: block; }
      .sec { padding: var(--sw-s-3) var(--sw-s-3h); border-block-start: thin solid var(--sw-border); }
      .head { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); align-items: center; }
      .head h4 { margin: 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-bold); }
      .grow { flex: 1 1 auto; }
      .x { margin: var(--sw-s-1) 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .pill { display: inline-flex; align-items: center; min-block-size: var(--sw-s-6); padding: 0 calc(var(--sw-s-5) / 2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-bold); background: var(--sw-surface-3, var(--sw-border)); color: var(--sw-text-2); }
      .pill[data-tone='ok'] { background: var(--sw-success-bg, var(--sw-toggle-on)); color: var(--sw-success-text, var(--sw-text)); }
      .pill[data-tone='warn'] { background: var(--sw-warning-soft, var(--sw-surface-3)); color: var(--sw-text); }
      .pill[data-tone='danger'] { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
      .facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sw-s-2) var(--sw-s-3h); margin-block-start: var(--sw-s-3); }
      .facts .l { margin: 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      .facts .v { margin: calc(var(--sw-s-1) / 2) 0 0; color: var(--sw-heading); font-size: var(--sw-fs-md); font-weight: var(--sw-fw-bold); overflow-wrap: anywhere; }
      .ver { font-family: var(--sw-font-mono, monospace); direction: ltr; unicode-bidi: isolate; }
      .err-line { margin: var(--sw-s-2) 0 0; color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
      .ok-line { margin: var(--sw-s-2) 0 0; color: var(--sw-text); font-size: var(--sw-fs-sm); }
      h5 { margin: var(--sw-s-3) 0 var(--sw-s-1); color: var(--sw-text-2); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-bold); }
      .row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-1) var(--sw-s-3h); align-items: center; padding: var(--sw-s-1h) 0; }
      .row + .row { border-block-start: thin solid var(--sw-border); }
      .row .t { margin: 0; display: flex; gap: var(--sw-s-2); align-items: center; flex-wrap: wrap; color: var(--sw-heading); font-size: var(--sw-fs-md); font-weight: var(--sw-fw-bold); }
      .form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-3) var(--sw-s-3h); margin-block-start: var(--sw-s-3); }
      .form .wide { grid-column: 1 / -1; }
      .form input, .form select { inline-size: 100%; box-sizing: border-box; }
      .form .note { margin: var(--sw-s-1) 0 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      .sw-line { display: flex; gap: var(--sw-s-2); align-items: center; font-size: var(--sw-fs-sm); color: var(--sw-text); }
      .foot { display: flex; gap: var(--sw-s-2); justify-content: flex-end; flex-wrap: wrap; }
      .oc { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-2) var(--sw-s-3h); align-items: center; margin-block-start: var(--sw-s-3); padding: var(--sw-s-3); border: thin solid var(--sw-border); border-radius: var(--sw-r-md, var(--sw-s-2)); }
      .oc .oc-t { margin: 0; display: flex; gap: var(--sw-s-2); align-items: center; flex-wrap: wrap; color: var(--sw-heading); font-size: var(--sw-fs-md); font-weight: var(--sw-fw-bold); }
      .oc .wide { grid-column: 1 / -1; }
      .oc .oc-key { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-2) var(--sw-s-3h); align-items: end; }
      .oc .oc-key input { inline-size: 100%; box-sizing: border-box; }
      .oc .note { margin: 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      @media (max-width: 47.9375em) {
        .facts, .form, .oc, .oc .oc-key { grid-template-columns: minmax(0, 1fr); }
        .row { grid-template-columns: minmax(0, 1fr); }
      }
    `];pe([R({attribute:!1})],Z.prototype,"packages",2);pe([R({type:Boolean})],Z.prototype,"editable",2);pe([p()],Z.prototype,"feed",2);pe([p()],Z.prototype,"concealed",2);pe([p()],Z.prototype,"failed",2);pe([p()],Z.prototype,"busy",2);pe([p()],Z.prototype,"editing",2);pe([p()],Z.prototype,"form",2);pe([p()],Z.prototype,"formError",2);pe([p()],Z.prototype,"notice",2);pe([p()],Z.prototype,"error",2);pe([p()],Z.prototype,"key",2);Z=pe([M("system-security-wiskey-feed")],Z);var md=Object.defineProperty,gd=Object.getOwnPropertyDescriptor,he=(e,t,s,a)=>{for(var i=a>1?void 0:a?gd(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&md(t,s,i),i};const bd=6;function hs(e){if(!e)return"—";const t=new Date(e);return Number.isNaN(t.getTime())?e:Wa(Os(t))}let ee=class extends I{constructor(){super(...arguments),this.loading=!0,this.failed="",this.concealed=!1,this.view=null,this.pending=null,this.olderAck=!1,this.busy=!1,this.uploading=!1,this.dlgError="",this.error="",this.errorFindings=[],this.notice=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.loading=!0,this.failed="";try{this.view=await qa()}catch(e){Ft(e)==="forbidden"?this.concealed=!0:this.failed=A(e)}finally{this.loading=!1}}async refresh(){try{this.view=await qa()}catch{}}get canEdit(){return!X()||Be("system.configure")}refusalText(e){const t=Ft(e);return t==="forbidden"?u("forbidden"):t==="too_large"?u("tooLarge"):L("code_",ki(e))??`${u("failed")} · ${A(e)}`}clearMessages(){this.error="",this.errorFindings=[],this.notice=""}ask(e){this.busy||!this.canEdit||(this.clearMessages(),this.dlgError="",this.olderAck=!1,this.pending=e)}async onFile(e){const t=e.target,s=t.files?.[0];if(t.value="",!(!s||this.uploading||!this.canEdit)){this.clearMessages(),this.uploading=!0;try{this.view=await Wl(s),this.notice=L("done_",this.view.last_result?.code)??u("lastOk")}catch(a){this.error=this.refusalText(a),this.errorFindings=cs(a)}finally{this.uploading=!1}}}async confirm(){const e=this.pending;if(!(!e||this.busy)&&!(e.kind==="install"&&e.older&&!this.olderAck)){this.busy=!0,this.dlgError="";try{e.kind==="install"?this.view=await Ql(e.version,e.older):e.kind==="rollback"?this.view=await Gl():e.kind==="site"?this.view=await Yl(e.lab):e.kind==="bundleAuto"?this.view=await Xl(e.on):this.view=await Jl(),(e.kind==="install"||e.kind==="rollback")&&(this.notice=L("done_",this.view.last_result?.code)??u("lastOk")),this.pending=null}catch(t){this.dlgError=this.refusalText(t);const s=cs(t);s.length&&(this.pending=null,this.error=this.dlgError,this.errorFindings=s)}finally{this.busy=!1}}}findingList(e){if(!e.length)return d;const t=e.slice(0,bd);return o`<ul class="flist" data-wp-findings>${t.map(s=>o`<li data-wp-finding=${s.code}>${L("f_",s.code)??u("details")}
      <span class="code">${s.code}${s.detail?` · ${s.detail}`:""}</span></li>`)}
      ${e.length>t.length?o`<li class="code">+${e.length-t.length}</li>`:d}</ul>`}facts(e){const t=e.installed,s=t.state==="present",a=e.ha_config==="not_mapped"?u("notMapped"):s?t.version??"—":u("none"),i=Zl(t.integrity);return o`<div class="facts" data-wp-facts>
      <div class="fact" data-wp-fact="installed"><p class="l">${u("installed")}</p>
        <p class="v"><span class=${s?"ver":""} data-wp-installed-version>${a}</span></p>
        ${s?o`<p class="s"><span class="pill" data-tone=${i} data-wp-integrity=${t.integrity}>${L("int_",t.integrity)??t.integrity}</span>
          ${t.integrity==="modified"?o` <span>${u("changedFiles",{n:t.changed})}</span>`:d}</p>`:d}
      </div>
      <div class="fact" data-wp-fact="origin"><p class="l">${u("origin")}</p>
        <p class="v">${s?u(t.from_package?"originPackage":"originOther"):"—"}</p>
        ${t.from_package&&t.installed_at?o`<p class="s">${hs(t.installed_at)}</p>`:d}
      </div>
      <div class="fact" data-wp-fact="site"><p class="l">${u("site")}</p>
        <p class="v"><span data-wp-site=${e.lab_site?"lab":"customer"}>${u(e.lab_site?"siteLab":"siteCustomer")}</span>
          <sw-button size="sm" variant="ghost" data-wp-site-change ?disabled=${!this.canEdit||this.busy}
            @click=${()=>this.ask({kind:"site",lab:!e.lab_site})}>${u("siteChange")}</sw-button></p>
      </div>
    </div>`}restart(e){return e.restart_needed?o`<div class="restart" role="status" data-wp-restart>
      <div><p class="t"><sw-icon name="warning" size="16"></sw-icon>${u("restartTitle")}</p><p class="x">${u("restartText")}</p></div>
      <sw-button variant="secondary" data-wp-restart-done ?disabled=${!this.canEdit||this.busy} @click=${()=>this.ask({kind:"restart"})}>${u("restartDone")}</sw-button>
    </div>`:d}pkgRow(e){const t=xi(e),s=document.documentElement.lang?.startsWith("en")&&e.changelog_en||e.changelog_he,a=!this.canEdit||this.busy||this.uploading;return o`<div class="pkg" data-wp-package=${e.version} data-channel=${e.channel} data-offer=${t}>
      <div>
        <p class="t"><span class="ver">${e.version}</span>
          <span class="pill" data-tone=${e.channel==="stable"?"ok":"warn"}>${L("ch_",e.channel)??e.channel}</span>
          ${t==="installed"?o`<span class="pill" data-tone="ok">${u("installedPill")}</span>`:d}
          ${t==="refused"||t==="downgrade"?o`<span class="pill" data-wp-refused=${e.refused??""}>${L("ref_",e.refused)??e.refused}</span>`:d}</p>
        <p class="x">${u("builtAt")} ${hs(e.built_at)} · ${e.accepted_at?o`${u("acceptedAt")} ${hs(e.accepted_at)}`:L("src_",e.source)}
          · ${u("acceptance",{passed:e.acceptance.passed,not_run:e.acceptance.not_run})}</p>
      </div>
      ${t==="install"?o`<sw-button variant="primary" data-wp-install ?disabled=${a} @click=${()=>this.ask({kind:"install",version:e.version,older:!1})}>${u("install")}</sw-button>`:t==="downgrade"?o`<sw-button variant="secondary" data-wp-install-older ?disabled=${a} @click=${()=>this.ask({kind:"install",version:e.version,older:!0})}>${u("installOlder")}</sw-button>`:o`<span></span>`}
      ${s?o`<details data-wp-changelog><summary>${u("changelog")}</summary><p>${s}</p></details>`:d}
    </div>`}bundleLine(e){const t=e.bundle,s=Fa(t);if(s==="none"||s==="invalid")return d;const a=!this.canEdit||this.busy||this.uploading,i=t.version??"—",r=s==="offer"?o`<div><p class="t">${u("bl_included_newer",{version:i})}</p>
        ${t.installed_version?o`<p class="x">${u("blInstalledNow",{installed:t.installed_version})}</p>`:d}</div>
      <sw-button variant="primary" data-wp-bundle-install ?disabled=${a}
        @click=${()=>this.ask({kind:"install",version:i,older:!1})}>${u("blInstall")}</sw-button>`:s==="blocked"?o`<div><p class="t">${u("bl_included_blocked",{version:i})}</p>
        ${t.blocked?o`<p class="x" data-wp-bundle-blocked=${t.blocked}>${L("code_",t.blocked)??t.blocked}</p>`:d}</div><span></span>`:d;return o`<div class="bundle" data-wp-bundle=${t.state} data-wp-bundle-version=${i}>
      ${r}
      <label class="auto"><sw-toggle size="sm" labelHidden in-label controlled label=${u("blAuto")} data-wp-bundle-auto .checked=${t.auto_install}
        ?disabled=${a} @change=${n=>this.ask({kind:"bundleAuto",on:Nt(n)})}></sw-toggle>
        <span>${u("blAuto")}<span class="x" data-wp-bundle-auto-hint>${u("blAutoHint")}</span></span></label>
    </div>`}packages(e){return o`<div class="sec" data-wp-packages>
      <h4>${u("packagesTitle")}</h4>
      ${e.packages.length?e.packages.map(t=>this.pkgRow(t)):o`<p class="x" style="margin:0" data-wp-empty>${u("noPackages")}</p>`}
    </div>`}actions(e){const t=e.backups[0],s=!this.canEdit||this.busy||this.uploading;return o`<div class="actions" data-wp-actions>
      <label class="upl"><input type="file" accept=".zip,application/zip" data-wp-file ?disabled=${s} @change=${a=>void this.onFile(a)} />
        <sw-button variant="secondary" icon="upload" data-wp-upload ?disabled=${s}
          @click=${a=>a.currentTarget.closest("label")?.querySelector("input")?.click()}>${u(this.uploading?"uploading":"upload")}</sw-button></label>
      <span class="hint">${u("uploadLimit",{mb:zi(e.limits.max_zip_bytes)})}</span>
      ${t?o`<sw-button variant="secondary" data-wp-rollback ?disabled=${s} @click=${()=>this.ask({kind:"rollback",version:t.version??"—"})}>${u("rollbackTo",{version:t.version??"—"})}</sw-button>
        <span class="hint" data-wp-backups>${u("backups",{n:e.backups.length})}</span>`:d}
    </div>`}messages(e){const t=e.last_result,s=!this.error&&!this.notice&&t&&!t.ok,a=Fa(e.bundle)==="invalid";return o`
      ${this.error?o`<div class="msg top"><div class="note err" role="alert" data-wp-error><sw-icon name="warning" size="16"></sw-icon><span>${this.error}${this.findingList(this.errorFindings)}</span></div></div>`:d}
      ${this.notice&&!this.error?o`<div class="msg top"><div class="note info" role="status" data-wp-notice><sw-icon name="check" size="16"></sw-icon><span>${this.notice}</span></div></div>`:d}
      ${s?o`<div class="msg top"><div class="note stale" data-wp-last=${t.code}><sw-icon name="info" size="16"></sw-icon>
        <span>${u("lastFailed")}: ${L("code_",t.code)??t.code}${t.version?o` <span class="ver">${t.version}</span>`:d}${this.findingList(cs(t.findings))}</span></div></div>`:d}
      ${a?o`<div class="foot-note" data-wp-bundle-refused>${u("blInvalid")}${this.findingList(e.bundle.codes.map(i=>({code:i,level:"error",detail:""})))}</div>`:d}
      ${e.keys_pinned===0?o`<p class="foot-note" data-wp-no-key>${u("noKey")}</p>`:d}`}dialog(){const e=this.pending;if(!e)return d;let t="",s="";e.kind==="install"?(t=u(e.older?"downgradeQ":"installQ",{version:e.version}),s=u(e.older?"downgradeText":"installText")):e.kind==="rollback"?(t=u("rollbackQ",{version:e.version}),s=u("rollbackText")):e.kind==="site"?(t=u(e.lab?"siteLabQ":"siteCustomerQ"),s=u(e.lab?"siteLabText":"siteCustomerText")):e.kind==="bundleAuto"?(t=u(e.on?"blAutoOnQ":"blAutoOffQ"),s=u(e.on?"blAutoOnText":"blAutoOffText")):(t=u("restartQ"),s=u("restartQText"));const a=e.kind==="install"&&e.older,i=!a||this.olderAck,r=e.kind==="install"?u(a?"installOlder":"install"):e.kind==="rollback"?u("rollback"):u("confirm");return o`<sw-dialog open heading=${t} data-wp-dialog=${e.kind} @close=${()=>{this.busy||(this.pending=null)}}>
      <p style="margin:0">${s}</p>
      ${a?o`<label class="ack"><sw-toggle size="sm" labelHidden in-label label=${u("downgradeAck")} data-wp-older-ack .checked=${this.olderAck}
        @change=${n=>{this.olderAck=Nt(n)}}></sw-toggle><span>${u("downgradeAck")}</span></label>`:d}
      ${this.dlgError?o`<p class="err-line" role="alert" data-wp-dialog-error>${this.dlgError}</p>`:d}
      <div class="foot"><sw-button variant="ghost" data-wp-cancel ?disabled=${this.busy} @click=${()=>this.pending=null}>${u("cancel")}</sw-button>
        <sw-button variant=${a?"danger":"primary"} data-wp-confirm ?disabled=${this.busy||!i} @click=${()=>void this.confirm()}>${r}</sw-button></div>
    </sw-dialog>`}render(){if(this.concealed)return d;if(this.loading)return o`<sw-card flush data-wp-card><sw-state-panel state="loading"></sw-state-panel></sw-card>`;if(this.failed||!this.view)return o`<sw-card flush data-wp-card><sw-state-panel state="error" data-wp-load-error heading=${u("loadFailed")} hint=${this.failed}
        actionLabel=${u("retry")} @action=${()=>void this.load()}></sw-state-panel></sw-card>`;const e=this.view;return o`<sw-card flush data-wp-card data-busy=${e.busy?"yes":"no"}>
      <h3 class="hd">${u("title")}</h3>
      <p class="lead">${u("lead")}</p>
      ${this.facts(e)}
      ${this.restart(e)}
      ${this.bundleLine(e)}
      ${this.packages(e)}
      <system-security-wiskey-feed .packages=${e} ?editable=${this.canEdit} @wp-feed-changed=${()=>void this.refresh()}
        @wp-feed-install=${t=>this.ask({kind:"install",version:t.detail.version,older:!1})}></system-security-wiskey-feed>
      ${this.actions(e)}
      ${this.messages(e)}
    </sw-card>
    ${this.dialog()}`}};ee.styles=[vt,N`
      /* TRAIN-2590-CLEANUP: every size on the design tokens (no px literal); hairlines are 'thin'; the phone width is 47.9375em (767px) */
      :host { display: block; margin-block-start: var(--sw-s-4); }
      .hd { margin: 0; padding: var(--sw-s-3h) var(--sw-s-3h) 0; color: var(--sw-heading); font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-bold); }
      .lead { margin: var(--sw-s-1) 0 0; padding: 0 var(--sw-s-3h) var(--sw-s-3h); color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .facts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-block-start: thin solid var(--sw-border); }
      .fact { padding: var(--sw-s-3) var(--sw-s-3h); min-inline-size: 0; }
      .fact + .fact { border-inline-start: thin solid var(--sw-border); }
      .fact .l { margin: 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      .fact .v { margin: var(--sw-s-1) 0 0; color: var(--sw-heading); font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-bold); overflow-wrap: anywhere; display: flex; gap: var(--sw-s-2); align-items: center; flex-wrap: wrap; }
      .fact .s { margin: var(--sw-s-1) 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); overflow-wrap: anywhere; }
      .ver, .code { font-family: var(--sw-font-mono, monospace); direction: ltr; unicode-bidi: isolate; }
      .pill { display: inline-flex; align-items: center; min-block-size: var(--sw-s-6); padding: 0 calc(var(--sw-s-5) / 2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-bold); background: var(--sw-surface-3, var(--sw-border)); color: var(--sw-text-2); }
      .pill[data-tone='ok'] { background: var(--sw-success-bg, var(--sw-toggle-on)); color: var(--sw-success-text, var(--sw-text)); }
      .pill[data-tone='warn'] { background: var(--sw-warning-soft, var(--sw-surface-3)); color: var(--sw-text); }
      .pill[data-tone='danger'] { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
      .sec { padding: var(--sw-s-3) var(--sw-s-3h); border-block-start: thin solid var(--sw-border); }
      .sec h4 { margin: 0 0 var(--sw-s-2); color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-bold); }
      .pkg { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-1h) var(--sw-s-3h); align-items: center; padding: calc(var(--sw-s-5) / 2) 0; }
      .pkg + .pkg { border-block-start: thin solid var(--sw-border); }
      .pkg .t { margin: 0; display: flex; gap: var(--sw-s-2); align-items: center; flex-wrap: wrap; color: var(--sw-heading); font-size: var(--sw-fs-md); font-weight: var(--sw-fw-bold); }
      .pkg .x { margin: calc(var(--sw-s-1) / 2) 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .pkg details { grid-column: 1 / -1; font-size: var(--sw-fs-sm); color: var(--sw-text); }
      .pkg details summary { cursor: pointer; color: var(--sw-text-2); }
      .pkg details p { margin: var(--sw-s-1h) 0 0; white-space: pre-line; }
      .actions { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); align-items: center; padding: var(--sw-s-3h); border-block-start: thin solid var(--sw-border); }
      .actions .hint { color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      .upl input[type='file'] { position: absolute; inline-size: 0; block-size: 0; opacity: 0; pointer-events: none; }
      .msg { padding: 0 var(--sw-s-3h) var(--sw-s-3h); }
      .msg.top { padding-block-start: var(--sw-s-3h); }
      .flist { margin: var(--sw-s-1h) 0 0; padding: 0; list-style: none; display: grid; gap: var(--sw-s-1); font-size: var(--sw-fs-sm); }
      .flist .code { color: var(--sw-text-3); font-size: var(--sw-fs-xs); overflow-wrap: anywhere; }
      .restart { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-2) var(--sw-s-3h); align-items: center; padding: var(--sw-s-3) var(--sw-s-3h); border-block-start: thin solid var(--sw-border); background: var(--sw-warning-soft, var(--sw-surface-2)); }
      .restart .t { margin: 0; color: var(--sw-heading); font-weight: var(--sw-fw-bold); font-size: var(--sw-fs-md); display: flex; gap: var(--sw-s-2); align-items: center; }
      .restart .x { margin: calc(var(--sw-s-1) / 2) 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .foot-note { margin: 0; padding: calc(var(--sw-s-5) / 2) var(--sw-s-3h) var(--sw-s-3h); color: var(--sw-text-3); font-size: var(--sw-fs-xs); border-block-start: thin solid var(--sw-border); }
      .ack { display: flex; gap: var(--sw-s-2); align-items: center; margin-block-start: var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text); }
      .err-line { margin: calc(var(--sw-s-5) / 2) 0 0; color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
      .foot { display: flex; gap: var(--sw-s-2); justify-content: flex-end; flex-wrap: wrap; margin-block-start: var(--sw-s-3h); }
      .bundle { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-2) var(--sw-s-3h); align-items: center; padding: var(--sw-s-3) var(--sw-s-3h); border-block-start: thin solid var(--sw-border); }
      .bundle .t { margin: 0; color: var(--sw-heading); font-weight: var(--sw-fw-bold); font-size: var(--sw-fs-md); display: flex; gap: var(--sw-s-2); align-items: center; flex-wrap: wrap; }
      .bundle .x { margin: calc(var(--sw-s-1) / 2) 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .bundle .auto { grid-column: 1 / -1; display: flex; gap: var(--sw-s-2); align-items: center; font-size: var(--sw-fs-sm); color: var(--sw-text); }
      .bundle .auto .x { display: block; margin: 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      @media (max-width: 47.9375em) {
        .facts { grid-template-columns: minmax(0, 1fr); }
        .fact + .fact { border-inline-start: 0; border-block-start: thin solid var(--sw-border); }
        .pkg, .restart, .bundle { grid-template-columns: minmax(0, 1fr); }
        .actions sw-button, .actions .upl { flex: 1 1 100%; }
      }
    `];he([p()],ee.prototype,"loading",2);he([p()],ee.prototype,"failed",2);he([p()],ee.prototype,"concealed",2);he([p()],ee.prototype,"view",2);he([p()],ee.prototype,"pending",2);he([p()],ee.prototype,"olderAck",2);he([p()],ee.prototype,"busy",2);he([p()],ee.prototype,"uploading",2);he([p()],ee.prototype,"dlgError",2);he([p()],ee.prototype,"error",2);he([p()],ee.prototype,"errorFindings",2);he([p()],ee.prototype,"notice",2);ee=he([M("system-security-wiskey-package")],ee);const vd=["wiskey.acr5_access_state","wiskey.acr5_normalize_user","wiskey.acr5_presence","wiskey.acr5_feature_plans"],$d={"wiskey.acr5_access_state":"access","wiskey.acr5_normalize_user":"schedule","wiskey.acr5_presence":"presence","wiskey.acr5_feature_plans":"plans"},Rt="wiskey.auto_install",yd=()=>P("wiskey/switches"),_d=(e,t)=>Ke("wiskey/switches",{switches:{[e]:t}});function xd(e){return e.go_live_permitted===!0}function kd(e){return e.auto_install_permitted===!0}function Ba(e){return e instanceof z?e.code==="auto_install_not_permitted"?"installPermit":e.code==="wiskey_not_permitted"||e.status===409?"permit":e.status===403?"forbidden":e.status===422?"invalid":"other":"other"}const zd=(e,t)=>e?.switches?.[t]==="on"?"on":"off",Ds={tab:"קריאות בקרת כניסה",title:"קריאות בקרת כניסה",lead:"מתגים שמאפשרים למערכת לבקש מידע ממערכת בקרת הכניסה. כל מתג כבוי כברירת מחדל.",on:"פועל",off:"כבוי",detailsKey:"שם פנימי",accessTitle:"מצב הגישה של אדם",accessText:"בדיקה מול בקרת הכניסה אם הרשאה שבוטלה אכן הוסרה.",scheduleTitle:"השוואת לוח זמנים",scheduleText:"בדיקה אם לוח הזמנים אצל בקרת הכניסה זהה למה שאושר.",presenceTitle:"נוכחות",presenceText:"מידע לבירור בלבד; אינו משמש להוכחת הסרה.",plansTitle:"תוכניות יכולות",plansText:"קריאה של תוכניות בלבד; שום תוכנית אינה מבוצעת.",permitMissing:"אי אפשר להפעיל עדיין: הגרסה הזו אינה כוללת אישור הפעלה לקריאה הזו.",permitRefused:"ההפעלה נדחתה: הגרסה הזו אינה כוללת אישור הפעלה לקריאה הזו. המתג נשאר כבוי.",forbidden:"רק מנהל מערכת יכול לשנות הגדרה זו.",invalid:"הבקשה אינה תקינה.",failed:"השמירה נכשלה",loadFailed:"הטעינה נכשלה",retry:"נסו שוב",turnOn:"הפעלה",turnOff:"כיבוי",cancel:"ביטול",confirmOnQ:'להפעיל את "{name}"?',confirmOnText:"המערכת תתחיל לבקש מידע זה ממערכת בקרת הכניסה. אפשר לכבות שוב בכל רגע.",confirmOffQ:'לכבות את "{name}"?',confirmOffText:"המערכת תפסיק לבקש מידע זה. מה שאי אפשר לוודא ייחשב כלא ידוע.",doneOn:"המתג הופעל",doneOff:"המתג כובה",installGroup:"התקנה אוטומטית",installTitle:"התקנה אוטומטית של רכיב בקרת הכניסה",installText:"כשמופעל, המערכת מתקינה ומעדכנת את רכיב בקרת הכניסה בעצמה, רק אחרי שכל הבדיקות עוברות. התקנה ידנית או זרה לעולם אינה נדרסת.",installPermitMissing:"אי אפשר להפעיל עדיין: בדיקת התאימות של סביבת ההתקנה עדיין אינה יכולה לעבור, ובדיקת המעבדה המבודדת טרם הושלמה.",installPermitRefused:"ההפעלה נדחתה: בדיקת התאימות של סביבת ההתקנה עדיין אינה יכולה לעבור, ובדיקת המעבדה המבודדת טרם הושלמה. המתג נשאר כבוי.",installConfirmOnText:"המערכת תתקין ותעדכן את רכיב בקרת הכניסה בעצמה, רק כשכל הבדיקות עוברות. התקנה ידנית או זרה לא תידרס. אפשר לכבות בכל רגע.",installConfirmOffText:"המערכת תפסיק להתקין ולעדכן את רכיב בקרת הכניסה. מה שכבר מותקן נשאר כפי שהוא."},Ei=_e("en","i18n/wiskey-switches","en"),Ci=_e("ar","i18n/wiskey-switches","ar"),Ti=_e("ru","i18n/wiskey-switches","ru");function Sd(){return Pe(["en","ar","ru"])}const Rd={he:Ds,en:Ei,ar:Ci,ru:Ti},Od=["ar","ru"];function D(e,t,s=Sd()){const a=Rd[s][e]??Ds[e]??e;return gt(a,t)}mt("i18n/wiskey-switches",{he:Ds,en:Ei,ar:Ci,ru:Ti},Od);var Ed=Object.defineProperty,Cd=Object.getOwnPropertyDescriptor,Ce=(e,t,s,a)=>{for(var i=a>1?void 0:a?Cd(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&Ed(t,s,i),i};let me=class extends I{constructor(){super(...arguments),this.loading=!0,this.failed="",this.forbidden=!1,this.view=null,this.pending=null,this.busy=!1,this.dlgError="",this.error="",this.done=null}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.loading=!0,this.failed="",this.forbidden=!1;try{this.view=await yd()}catch(e){Ba(e)==="forbidden"?this.forbidden=!0:this.failed=A(e)}finally{this.loading=!1}}get canEdit(){return!X()||Be("system.configure")}ask(e,t){this.busy||!this.canEdit||(this.error="",this.done=null,this.dlgError="",this.pending={key:e,next:t})}refusalText(e,t){return e==="installPermit"?D("installPermitRefused"):e==="permit"?D("permitRefused"):e==="forbidden"?D("forbidden"):e==="invalid"?D("invalid"):`${D("failed")} · ${A(t)}`}async confirm(){const e=this.pending;if(!(!e||this.busy)){this.busy=!0,this.dlgError="";try{this.view=await _d(e.key,e.next),this.done=e.next,this.pending=null}catch(t){const s=Ba(t);(s==="permit"||s==="installPermit")&&this.view?(this.view=s==="installPermit"?{...this.view,auto_install_permitted:!1}:{...this.view,go_live_permitted:!1},this.pending=null,this.error=this.refusalText(s,t)):this.dlgError=this.refusalText(s,t)}finally{this.busy=!1}}}stem(e){return e===Rt?"install":$d[e]}name(e){return D(`${this.stem(e)}Title`)}row(e,t){const s=zd(e,t)==="on",a=t===Rt,i=!s&&!(a?kd(e):xd(e)),r=this.stem(t);return o`<div class="sw-row" data-wiskey-switch=${r} data-state=${s?"on":"off"}>
      <div>
        <h4 class="t">${this.name(t)}<span class="pill" data-state=${s?"on":"off"} data-wiskey-state>${D(s?"on":"off")}</span></h4>
        <p class="x">${D(`${r}Text`)}</p>
        <p class="k" data-wiskey-details>${D("detailsKey")}: <code>${t}</code></p>
      </div>
      <sw-button variant=${s?"secondary":"primary"} data-wiskey-toggle ?disabled=${!this.canEdit||this.busy||i} @click=${()=>this.ask(t,s?"off":"on")}>${D(s?"turnOff":"turnOn")}</sw-button>
      ${i?o`<p class="why" data-wiskey-permit><sw-icon name="info" size="14"></sw-icon>${D(a?"installPermitMissing":"permitMissing")}</p>`:d}
    </div>`}dialog(){const e=this.pending;if(!e)return d;const t=e.next==="on",s=e.key===Rt,a=this.name(e.key);return o`<sw-dialog open heading=${D(t?"confirmOnQ":"confirmOffQ",{name:a})} data-wiskey-dialog=${e.next} @close=${()=>{this.busy||(this.pending=null)}}>
      <p style="margin:0">${D(s?t?"installConfirmOnText":"installConfirmOffText":t?"confirmOnText":"confirmOffText")}</p>
      ${this.dlgError?o`<p class="err-line" role="alert" data-wiskey-dialog-error>${this.dlgError}</p>`:d}
      <div class="foot"><sw-button variant="ghost" data-wiskey-cancel ?disabled=${this.busy} @click=${()=>this.pending=null}>${D("cancel")}</sw-button>
        <sw-button variant=${t?"primary":"danger"} data-wiskey-confirm ?disabled=${this.busy} @click=${()=>void this.confirm()}>${D(t?"turnOn":"turnOff")}</sw-button></div>
    </sw-dialog>`}body(){if(this.loading)return o`<sw-state-panel state="loading"></sw-state-panel>`;if(this.forbidden)return o`<sw-state-panel state="forbidden" data-wiskey-forbidden></sw-state-panel>`;if(this.failed||!this.view)return o`<sw-state-panel state="error" heading=${D("loadFailed")} hint=${this.failed} actionLabel=${D("retry")} @action=${()=>void this.load()}></sw-state-panel>`;const e=this.view;return o`<sw-card flush data-wiskey-switches>
      <p class="lead">${D("lead")}</p>
      ${vd.map(t=>this.row(e,t))}
      <h3 class="grp-h" data-wiskey-install-group>${D("installGroup")}</h3>
      ${this.row(e,Rt)}
      ${this.error?o`<div class="note err" role="alert" data-wiskey-error><sw-icon name="warning" size=${16}></sw-icon><span>${this.error}</span></div>`:d}
      ${this.done&&!this.error?o`<div class="grp"><span class="ok" role="status" data-wiskey-saved><sw-icon name="check" size=${16}></sw-icon>${D(this.done==="on"?"doneOn":"doneOff")}</span></div>`:d}
    </sw-card>
    <system-security-wiskey-managed></system-security-wiskey-managed>
    <system-security-wiskey-package></system-security-wiskey-package>
    ${this.dialog()}`}render(){return o`<sw-page crumbs=${w("הגדרות | אבטחה")} heading=${D("title")}>${this.body()}</sw-page>`}};me.styles=[vt,N`
      :host { display: block; }
      .lead { margin: 0; padding: 14px; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .sw-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px 14px; align-items: center; padding: 14px; border-block-start: 1px solid var(--sw-border); }
      .sw-row .t { margin: 0; font-size: var(--sw-fs-lg); color: var(--sw-heading); font-weight: var(--sw-fw-bold); display: flex; gap: 10px; align-items: center; flex-wrap: wrap; } /* R5-SECURITY: the switch's name 15/700 */
      .sw-row .x { margin: 2px 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .sw-row .k { margin: 4px 0 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
      .sw-row .k code { font-family: var(--sw-font-mono, monospace); direction: ltr; unicode-bidi: isolate; }
      .sw-row .why { grid-column: 1 / -1; margin: 0; display: inline-flex; gap: 6px; align-items: center; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .pill { display: inline-flex; align-items: center; min-block-size: 24px; padding: 0 10px; border-radius: var(--sw-r-pill); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-bold); background: var(--sw-surface-3, var(--sw-border)); color: var(--sw-text-2); } /* R5-SECURITY: the state is a filled 12.5/700 field */
      .pill[data-state='on'] { background: var(--sw-success-bg, var(--sw-toggle-on)); color: var(--sw-success-text, var(--sw-text)); }
      .foot { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; margin-block-start: 14px; }
      .err-line { margin: 10px 0 0; color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
      .grp { padding: 14px; border-block-start: 1px solid var(--sw-border); }
      .grp-h { margin: 0; padding: 14px 14px 0; border-block-start: 1px solid var(--sw-border); color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-bold); }
      .grp-h + .sw-row { border-block-start: 0; }
      .ok { color: var(--sw-success-text, var(--sw-text-2)); font-size: var(--sw-fs-sm); display: inline-flex; gap: 6px; align-items: center; }
      @media (max-width: 767px) { .sw-row { grid-template-columns: minmax(0, 1fr); } }
    `,bt];Ce([p()],me.prototype,"loading",2);Ce([p()],me.prototype,"failed",2);Ce([p()],me.prototype,"forbidden",2);Ce([p()],me.prototype,"view",2);Ce([p()],me.prototype,"pending",2);Ce([p()],me.prototype,"busy",2);Ce([p()],me.prototype,"dlgError",2);Ce([p()],me.prototype,"error",2);Ce([p()],me.prototype,"done",2);me=Ce([M("system-security-wiskey")],me);const Li=N`
  :host { display: block; }
  .card {
    background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg);
    padding: var(--sw-s-3) var(--sw-s-5) var(--sw-s-3); box-shadow: var(--sw-shadow-1); max-inline-size: 48rem;
  }
  .srow { display: flex; align-items: center; gap: var(--sw-s-3); padding-block: var(--sw-s-2); border-block-start: thin solid var(--sw-border); min-inline-size: 0; }
  .srow:first-child { border-block-start: 0; }
  .tx { flex: 1; min-inline-size: 0; }
  .tx b { display: block; font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
  .tx span { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
  .foot { display: flex; gap: var(--sw-s-2); justify-content: flex-end; align-items: center; padding-block-start: var(--sw-s-2); border-block-start: thin solid var(--sw-border); }
  .foot .msg { flex: 1; font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
  .foot .err { color: var(--sw-danger-text); }
  /* a short window (a tablet, a phone, a 1366x768 laptop): the rows sit closer, so a card ends above the fold (no scrolling) */
  @media (max-height: 54em) {
    .srow { padding-block: var(--sw-s-1); }
  }
`;var Td=Object.defineProperty,Ld=Object.getOwnPropertyDescriptor,et=(e,t,s,a)=>{for(var i=a>1?void 0:a?Ld(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&Td(t,s,i),i};let qe=class extends I{constructor(){super(...arguments),this.data=null,this.draft={},this.error="",this.note="",this.saving=!1,this.keepRaw=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.data=await Zi(),this.draft={},this.keepRaw=String(this.data.values.keep_days),this.error=""}catch(e){this.error=A(e)||m("sLoadError")}}v(e){return e in this.draft?this.draft[e]:this.data?.values[e]}keepValid(){const e=this.data?.ranges.keep_days,t=Number(this.keepRaw);return!!e&&this.keepRaw.trim()!==""&&Number.isInteger(t)&&t>=e.min&&t<=e.max}setKeep(e){this.keepRaw=e,this.note="",this.keepValid()&&(this.draft={...this.draft,keep_days:Number(e)})}async save(){if(!(!this.data||!this.keepValid()||!Object.keys(this.draft).length)){this.saving=!0;try{this.data=await er(this.draft),this.draft={},this.keepRaw=String(this.data.values.keep_days),this.error="",this.note=m("sSaved"),tr(this.data.values.enabled,Ae("reports.shift")),sr(),this.dispatchEvent(new CustomEvent("shift-settings-saved",{bubbles:!0,composed:!0}))}catch(e){this.error=A(e)||m("sSaveError")}finally{this.saving=!1}}}render(){if(!this.data&&this.error)return o`<sw-state-panel state="error" heading=${m("sLoadError")} hint=${this.error} actionLabel=${m("retry")} @action=${()=>void this.load()}></sw-state-panel>`;if(!this.data)return o`<sw-state-panel state="loading"></sw-state-panel>`;const e=Ae("system.configure",!0),t=!!this.v("enabled"),s=String(this.v("default_hours")),a=this.data.ranges.keep_days,i=Object.keys(this.draft).length>0;return o`<div class="card" data-shift-settings>
      <div class="srow">
        <div class="tx"><b>${m("sEnabled")}</b><span>${m("sEnabledHint")}</span></div>
        <sw-toggle .checked=${le(t)} label=${m("sEnabled")} labelHidden data-setting="enabled" ?disabled=${!e}
          @change=${Ye(t,()=>{this.draft={...this.draft,enabled:!t},this.note=""})}></sw-toggle>
      </div>
      <div class="srow">
        <div class="tx"><b>${m("sHours")}</b><span>${m("sHoursHint")}</span></div>
        <sw-segmented size="sm" label=${m("sHours")} value=${s} data-setting="default_hours" ?disabled=${!e}
          .options=${this.data.ranges.hours.map(r=>({value:String(r),label:m("esHours",{n:r}),attrs:{"data-hours":String(r)}}))}
          @change=${r=>{this.draft={...this.draft,default_hours:Number(r.detail.value)},this.note=""}}></sw-segmented>
      </div>
      <div class="srow">
        <div class="tx"><b>${m("sKeep")}</b><span>${m("sKeepHint",{min:a.min,max:a.max})}</span></div>
        <input type="number" inputmode="numeric" min=${a.min} max=${a.max} step="1" .value=${this.keepRaw} aria-label=${m("sKeep")} data-setting="keep_days"
          aria-invalid=${this.keepValid()?"false":"true"} ?disabled=${!e} @input=${r=>this.setKeep(r.target.value)} />
        <span class="unit">${m("sDays")}</span>
      </div>
      <div class="foot">
        <span class="msg ${this.error?"err":""}" role="status">${this.error||this.note||(e?"":m("sReadOnly"))}</span>
        ${e?o`<sw-button variant="primary" data-settings-save ?disabled=${!i||!this.keepValid()||this.saving} @click=${()=>void this.save()}>${m("sSave")}</sw-button>`:""}
      </div>
    </div>`}};qe.styles=[Li,N`
    input[type='number'] {
      font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); inline-size: 5.5rem; font-variant-numeric: tabular-nums;
    }
    input[type='number']:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    input[aria-invalid='true'] { border-color: var(--sw-danger); }
    .unit { color: var(--sw-text-3); font-size: var(--sw-fs-xs); white-space: nowrap; }
    @media (max-width: 47.9375em) {
      .srow { flex-wrap: wrap; }
      .tx { flex-basis: 100%; }
    }
    @media (max-width: 47.9375em) and (pointer: coarse) {
      input[type='number'] { min-block-size: var(--sw-s-10); }
    }
  `];et([p()],qe.prototype,"data",2);et([p()],qe.prototype,"draft",2);et([p()],qe.prototype,"error",2);et([p()],qe.prototype,"note",2);et([p()],qe.prototype,"saving",2);et([p()],qe.prototype,"keepRaw",2);qe=et([M("shift-settings-form")],qe);const Nd=6;function Md(e,t){return{...e,...t}}function Ua(e,t){const s=[];return e.problems.includes("shift_off")&&s.push("shift_off"),!t.email_users.length&&!t.whatsapp_users.length&&s.push("no_recipients"),t.email_users.length&&!e.email_ready&&s.push("email_not_configured"),s}function Pd(e,t,s=2,a){const i=new Set([...t.email_users,...t.whatsapp_users]),r=e.filter(c=>i.has(c.id)).map(c=>c.name);if(!r.length)return m("dWhoNone",void 0,a);const n=r.slice(0,s).join(", ");return r.length>s?m("dWhoMore",{names:n,n:r.length-s},a):n}function Ad(e,t,s){return s?[...new Set([...e,t])]:e.filter(a=>a!==t)}function ut(e,t){return e==="not_permitted"?m("dNoRight",void 0,t):e==="shift_off"?m("dMiss_shift_off",void 0,t):e==="nothing_to_show"?m("dNothing",void 0,t):Fr(e,t)}function Id(e,t){return e.status==="failed"&&e.reason==="claimed"?{status:"sending",tone:"warn",detail:""}:{status:e.status,tone:e.status==="sent"?"ok":e.status==="failed"?"bad":e.status==="skipped"?"":"warn",detail:ut(e.reason,t)}}function Ni(e,t,s){return`${it(e.from,{timeZone:t,lang:s})} – ${it(e.to,{timeZone:t,lang:s})}`}function Dd(e,t){if(e.outcome==="nobody")return m("dNobody",void 0,t);if(e.outcome==="already_sent")return m("dAlready",void 0,t);if(e.outcome==="missed")return m("dMissed",void 0,t);const s=e.counts,a=s.failed+s.skipped;return[s.sent?m("dSent",{n:s.sent},t):"",s.waiting?m("dWaiting",{n:s.waiting},t):"",a?m("dNotSent",{n:a},t):""].filter(Boolean).join(", ")}function Mi(e,t,s=Nd){const a=Math.max(1,qr(e.length,s)),i=Math.min(Math.max(1,t),a);return{rows:e.slice((i-1)*s,i*s),page:i,pages:a}}var qd=Object.defineProperty,Fd=Object.getOwnPropertyDescriptor,Fe=(e,t,s,a)=>{for(var i=a>1?void 0:a?Fd(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&qd(t,s,i),i};const Pi=N`
  :host { display: contents; }
  .t1 { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); overflow-wrap: anywhere; }
  .t2 { display: block; font-size: var(--sw-fs-xs); color: var(--sw-text-3); overflow-wrap: anywhere; }
  .pick { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
  .note { margin: var(--sw-s-2) 0 0; font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
  .chip { display: inline-flex; border-radius: var(--sw-r-pill); padding: 0 var(--sw-s-2); font-size: var(--sw-fs-state); font-weight: var(--sw-fw-semibold); line-height: 1.7; white-space: nowrap; background: var(--sw-surface-3); color: var(--sw-text-2); }
  .chip[data-tone='ok'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
  .chip[data-tone='warn'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
  .chip[data-tone='bad'] { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
  .foot { display: flex; align-items: center; gap: var(--sw-s-2); inline-size: 100%; }
  .foot .sp { flex: 1; }
  /* a phone keeps the three columns (name, e-mail, WhatsApp): narrower cells, so a long name and a masked address still fit the sheet */
  @media (max-width: 47.9375em) {
    sw-table { --sw-table-cell-pad: var(--sw-s-2) var(--sw-s-1); }
  }
`,Ai=e=>e,Ii=e=>e;let Je=class extends I{constructor(){super(...arguments),this.open=!1,this.data=null,this.config=null,this.page=1}willUpdate(e){e.has("open")&&this.open&&(this.page=1)}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}pick(e,t,s){this.config&&this.dispatchEvent(new CustomEvent("pick",{detail:{[e]:Ad(this.config[e],t,s)},bubbles:!0,composed:!0}))}render(){const{data:e,config:t}=this;if(!this.open||!e||!t)return d;const s=Mi(e.recipients,this.page),a=[{key:"name",label:m("dColName"),render:r=>o`<span class="t1"><bdi>${r.name}</bdi></span>${r.roles.length?o`<span class="t2">${r.roles.join(" · ")}</span>`:d}`},{key:"mail",label:m("dTestMail"),render:r=>{const n=t.email_users.includes(r.id),c=r.email_reach==="no_permission"?m("dNoRight"):us(`mailReach_${r.email_reach}`);return o`<span class="pick"><sw-checkbox data-pick-mail=${r.id} .checked=${n} ?disabled=${r.email_reach!=="ok"&&!n} label=${m("dPickMail",{name:r.name})} labelHidden
            @change=${f=>this.pick("email_users",r.id,Bs(f))}></sw-checkbox>
            <span class="t2">${r.email_reach==="ok"?o`<bdi>${r.email_hint}</bdi>`:c}</span></span>`}},{key:"wa",label:m("dTestWa"),render:r=>{const n=t.whatsapp_users.includes(r.id),c=r.reach==="ok"?"":r.reach==="no_permission"?m("dNoRight"):us(`reach_${r.reach}`);return o`<span class="pick"><sw-checkbox data-pick-wa=${r.id} .checked=${n} ?disabled=${r.reach!=="ok"&&!n} label=${m("dPickWa",{name:r.name})} labelHidden
            @change=${f=>this.pick("whatsapp_users",r.id,Bs(f))}></sw-checkbox>${c?o`<span class="t2">${c}</span>`:d}</span>`}}],i=e.ineligible;return o`<sw-sheet open wide heading=${m("dWho")} @close=${()=>this.close()} data-delivery-people>
      <sw-table bare static-rows keep-columns .columns=${Ii(a)} .rows=${Ai(s.rows)} .rowAttrs=${r=>({"data-person":String(r.id)})}></sw-table>
      ${i?o`<p class="note" data-ineligible>${i===1?m("dIneligibleOne"):m("dIneligible",{n:i})}</p>`:d}
      <div class="foot" slot="footer">
        ${s.pages>1?o`<sw-pager .page=${s.page} .pages=${s.pages} data-people-pager @page-change=${r=>{this.page=r.detail.page}}></sw-pager>`:d}
        <span class="sp"></span>
        <sw-button variant="primary" data-people-done @click=${()=>this.close()}>${m("dDone")}</sw-button>
      </div>
    </sw-sheet>`}};Je.styles=Pi;Fe([R({type:Boolean,reflect:!0})],Je.prototype,"open",2);Fe([R({attribute:!1})],Je.prototype,"data",2);Fe([R({attribute:!1})],Je.prototype,"config",2);Fe([p()],Je.prototype,"page",2);Je=Fe([M("shift-delivery-people")],Je);let rt=class extends I{constructor(){super(...arguments),this.open=!1,this.data=null,this.page=1}willUpdate(e){e.has("open")&&this.open&&(this.page=1)}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}render(){const e=this.data?.last;if(!this.open||!this.data||!e)return d;const t=Mi(e.rows,this.page),s=[{key:"name",label:m("dColName"),render:a=>o`<span class="t1"><bdi>${a.recipient??ut("no_user")}</bdi></span><span class="t2">${a.channel==="email"?m("dTestMail"):m("dTestWa")}</span>`},{key:"state",label:m("dColState"),render:a=>{const i=Id(a);return o`<span class="chip" data-tone=${i.tone} data-status=${i.status}>${us(`st_${i.status}`)}</span>${i.detail?o`<span class="t2">${i.detail}</span>`:d}`}}];return o`<sw-sheet open wide heading=${m("dLast")} @close=${()=>this.close()} data-delivery-result>
      <p class="note" style="margin-block:0 var(--sw-s-2)"><bdi>${Ni(e,this.data.zone,Pe(["en"]))}</bdi></p>
      <sw-table bare static-rows keep-columns .columns=${Ii(s)} .rows=${Ai(t.rows.map((a,i)=>({...a,id:String(i)})))}></sw-table>
      <div class="foot" slot="footer">
        ${t.pages>1?o`<sw-pager .page=${t.page} .pages=${t.pages} data-result-pager @page-change=${a=>{this.page=a.detail.page}}></sw-pager>`:d}
        <span class="sp"></span>
        <sw-button data-result-close @click=${()=>this.close()}>${m("hClose")}</sw-button>
      </div>
    </sw-sheet>`}};rt.styles=Pi;Fe([R({type:Boolean,reflect:!0})],rt.prototype,"open",2);Fe([R({attribute:!1})],rt.prototype,"data",2);Fe([p()],rt.prototype,"page",2);rt=Fe([M("shift-delivery-result")],rt);var Hd=Object.defineProperty,Vd=Object.getOwnPropertyDescriptor,Te=(e,t,s,a)=>{for(var i=a>1?void 0:a?Vd(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&Hd(t,s,i),i};let ge=class extends I{constructor(){super(...arguments),this.data=null,this.edit={},this.on=null,this.error="",this.note="",this.saving=!1,this.testing="",this.tested=null,this.sheet=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.data=await ar(),this.error=""}catch(e){this.error=A(e)||m("sLoadError")}}change(e){this.edit={...this.edit,...e},this.note="",this.error=""}async save(){if(!(!this.data||this.saving)){this.saving=!0,this.error="";try{this.data=await ir(this.edit,this.on??void 0),this.edit={},this.on=null,this.note=m("sSaved")}catch(e){this.error=A(e)||m("sSaveError")}finally{this.saving=!1}}}async test(e){if(!this.testing){this.testing=e,this.tested=null;try{const t=await rr(e);this.tested=t.status==="sent"?{ok:!0,text:t.to?m("dTestSentTo",{a:t.to}):m("dTestSentWa")}:{ok:!1,text:m("dTestFailed",{why:ut(t.reason)})}}catch(t){this.tested={ok:!1,text:A(t)||m("dTestFailed",{why:ut("internal")})}}finally{this.testing=""}}}stateLine(e,t,s){const a=Ua(e,t);if(a.length&&(s||this.on!==null))return o`<span class="bad" data-delivery-missing>${m("dMissing",{what:a.map(r=>m(`dMiss_${r}`)).join(", ")})}</span>`;if(!e.config.enabled)return o`<span data-delivery-state="off">${a.length?m("dMissing",{what:a.map(r=>m(`dMiss_${r}`)).join(", ")}):m("dOff")}</span>`;const i=e.next_send?` · ${m("dNext",{t:it(e.next_send,{timeZone:e.zone,lang:Pe(["en"])})})}`:"";return o`<span data-delivery-state="on">${e.config.when==="morning"?m("dOnMorning",{t:e.config.at}):m("dOnHandover")}${i}</span>`}testLine(e){if(this.testing)return o`<span>${m("dTestSending")}</span>`;if(this.tested)return o`<span class=${this.tested.ok?"":"bad"} data-test-result=${this.tested.ok?"sent":"failed"}>${this.tested.text}</span>`;const t=e.last_test;if(!t)return o`<span>${m("dTestHint")}</span>`;const s=it(t.at,{timeZone:e.zone,lang:Pe(["en"])});return o`<span data-test-last>${t.status==="sent"?m("dTestLastOk",{t:s}):m("dTestLastBad",{t:s,why:ut(t.reason)})}</span>`}lastLine(e){const t=e.last;return t?o`<span data-last=${t.outcome}><bdi>${Ni(t,e.zone,Pe(["en"]))}</bdi> · ${Dd(t)}</span>`:o`<span data-last="none">${m("dLastNone")}</span>`}render(){const e=this.data;if(!e&&this.error)return o`<sw-state-panel state="error" heading=${m("sLoadError")} hint=${this.error} actionLabel=${m("retry")} @action=${()=>void this.load()}></sw-state-panel>`;if(!e)return o`<sw-state-panel state="loading"></sw-state-panel>`;const t=Md(e.config,this.edit),s=this.on??e.config.enabled,a=Object.keys(this.edit).length>0||this.on!==null&&this.on!==e.config.enabled,i=s&&Ua(e,t).length>0,r=t.when==="morning";return o`<div class="card" data-shift-delivery>
      <div class="srow">
        <div class="tx"><b>${m("dTitle")}</b>${this.stateLine(e,t,s)}</div>
        <sw-toggle .checked=${le(s)} label=${m("dTitle")} labelHidden data-delivery="enabled" @change=${Ye(s,()=>{this.on=!s,this.note="",this.error=""})}></sw-toggle>
      </div>
      <div class="srow wide">
        <div class="tx"><b>${m("dWhen")}</b></div>
        <div class="ctl">
          ${r?o`<input type="time" lang=${nr()} aria-label=${m("dAt")} data-delivery="at" .value=${le(t.at)} required
            @change=${n=>{const c=n.target.value;c?this.change({at:c}):this.requestUpdate()}} />`:d}
          <sw-segmented size="sm" label=${m("dWhen")} value=${t.when} data-delivery="when"
            .options=${["handover","morning"].map(n=>({value:n,label:m(n==="morning"?"dWhenMorning":"dWhenHandover"),attrs:{"data-when":n}}))}
            @change=${n=>this.change({when:n.detail.value})}></sw-segmented>
        </div>
      </div>
      <div class="srow">
        <div class="tx"><b>${m("dUnattended")}</b><span>${m(r?"dUnattendedMorning":"dUnattendedHandover")}</span></div>
        <sw-toggle .checked=${le(t.unattended)} label=${m("dUnattended")} labelHidden data-delivery="unattended" @change=${Ye(t.unattended,()=>this.change({unattended:!t.unattended}))}></sw-toggle>
      </div>
      <div class="srow">
        <div class="tx"><b>${m("dWho")}</b><span data-chosen>${Pd(e.recipients,t)}</span></div>
        <sw-button data-delivery-choose @click=${()=>{this.sheet="people"}}>${m("dChoose")}</sw-button>
      </div>
      <div class="srow">
        <div class="tx" aria-live="polite"><b>${m("dTest")}</b>${this.testLine(e)}</div>
        <div class="ctl">
          <sw-button data-test-send="email" ?disabled=${!!this.testing||!e.email_ready||!e.me.email} @click=${()=>void this.test("email")}>${m("dTestMail")}</sw-button>
          <sw-button data-test-send="whatsapp" ?disabled=${!!this.testing||e.me.whatsapp!=="ok"} @click=${()=>void this.test("whatsapp")}>${m("dTestWa")}</sw-button>
        </div>
      </div>
      <div class="srow">
        <div class="tx"><b>${m("dLast")}</b>${this.lastLine(e)}</div>
        ${e.last?.rows.length?o`<sw-button data-delivery-details @click=${()=>{this.sheet="result"}}>${m("dDetails")}</sw-button>`:d}
      </div>
      <div class="foot">
        <span class="msg ${this.error?"err":""}" role="status">${this.error||this.note}</span>
        <sw-button variant="primary" data-delivery-save ?disabled=${!a||i||this.saving} @click=${()=>void this.save()}>${m("sSave")}</sw-button>
      </div>
    </div>
    <shift-delivery-people ?open=${this.sheet==="people"} .data=${e} .config=${t} @pick=${n=>this.change(n.detail)} @close=${()=>{this.sheet=""}}></shift-delivery-people>
    <shift-delivery-result ?open=${this.sheet==="result"} .data=${e} @close=${()=>{this.sheet=""}}></shift-delivery-result>`}};ge.styles=[Li,N`
    .tx span { overflow-wrap: anywhere; }
    .tx .bad { color: var(--sw-danger-text); }
    .ctl { display: flex; align-items: center; gap: var(--sw-s-2); flex: none; }
    input[type='time'] {
      font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); font-variant-numeric: tabular-nums;
    }
    input[type='time']:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    @media (max-width: 47.9375em) {
      .card { padding-inline: var(--sw-s-4); }
      .srow.wide { flex-wrap: wrap; }
      .srow.wide .tx { flex-basis: 100%; }
    }
    @media (max-width: 47.9375em) and (pointer: coarse) {
      input[type='time'] { min-block-size: var(--sw-s-10); }
    }
  `];Te([p()],ge.prototype,"data",2);Te([p()],ge.prototype,"edit",2);Te([p()],ge.prototype,"on",2);Te([p()],ge.prototype,"error",2);Te([p()],ge.prototype,"note",2);Te([p()],ge.prototype,"saving",2);Te([p()],ge.prototype,"testing",2);Te([p()],ge.prototype,"tested",2);Te([p()],ge.prototype,"sheet",2);ge=Te([M("shift-delivery-card")],ge);var jd=Object.defineProperty,Bd=Object.getOwnPropertyDescriptor,qs=(e,t,s,a)=>{for(var i=a>1?void 0:a?Bd(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&jd(t,s,i),i};let wt=class extends I{constructor(){super(...arguments),this.pane="general"}render(){return o`<div class="panes">
        <sw-segmented block label=${m("panesLabel")} value=${this.pane} data-shift-settings-panes
          .options=${[{value:"general",label:m("paneGeneral"),attrs:{"data-pane":"general"}},{value:"auto",label:m("paneAuto"),attrs:{"data-pane":"auto"}}]}
          @change=${e=>{this.pane=e.detail.value}}></sw-segmented>
      </div>
      <div class="cards" data-pane=${this.pane} @shift-settings-saved=${()=>void this.card?.load()}>
        <shift-settings-form data-shift-settings-page></shift-settings-form>
        <shift-delivery-card></shift-delivery-card>
      </div>`}};wt.styles=N`
    :host { display: block; }
    .panes { display: none; margin-block-end: var(--sw-s-3); max-inline-size: 48rem; }
    .cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-4); align-items: start; }
    @media (max-width: 74.9375em) {
      .panes { display: block; }
      .cards { grid-template-columns: minmax(0, 1fr); }
      .cards[data-pane='general'] shift-delivery-card, .cards[data-pane='auto'] shift-settings-form { display: none; }
    }
  `;qs([p()],wt.prototype,"pane",2);qs([or("shift-delivery-card")],wt.prototype,"card",2);wt=qs([M("shift-settings-page")],wt);var Ud=Object.defineProperty,Kd=Object.getOwnPropertyDescriptor,We=(e,t,s,a)=>{for(var i=a>1?void 0:a?Kd(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&Ud(t,s,i),i};let Ee=class extends I{constructor(){super(...arguments),this.data=null,this.draft={},this.error="",this.note="",this.saving=!1,this.downloadsRaw="",this.maxRaw=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){if(X())try{this.take(await Vr()),this.error=""}catch(e){this.error=A(e)||k("sLoadError")}}take(e){this.data=e,this.draft={},this.downloadsRaw=String(e.values.downloads),this.maxRaw=String(e.values.max_mb)}v(e){return e in this.draft?this.draft[e]:this.data?.values[e]}valid(e,t){const s=Number(e);return!!t&&e.trim()!==""&&Number.isInteger(s)&&s>=t.min&&s<=t.max}setNum(e,t){e==="downloads"?this.downloadsRaw=t:this.maxRaw=t,this.note="";const s=this.data?.ranges[e],a={...this.draft};this.valid(t,s)?a[e]=Number(t):delete a[e],this.draft=a}allValid(){return this.valid(this.downloadsRaw,this.data?.ranges.downloads)&&this.valid(this.maxRaw,this.data?.ranges.max_mb)}async save(){const e=this.data;if(!(!e||!this.allValid()||!Object.keys(this.draft).length)&&!(this.draft.enabled===!1&&e.values.enabled&&e.open>0&&!await Hr({heading:k("sOffTitle"),body:k("sOffWarn",{n:e.open}),confirmLabel:k("sOffOk"),danger:!0,focusCancel:!0}))){this.saving=!0;try{this.take(await jr(this.draft)),this.error="",this.note=k("sSaved")}catch(t){this.error=A(t)||k("sSaveError")}finally{this.saving=!1}}}render(){if(!X())return o`<sw-state-panel icon="link" state="empty" heading=${k("sDemo")}></sw-state-panel>`;if(!this.data&&this.error)return o`<sw-state-panel state="error" heading=${k("sLoadError")} hint=${this.error} actionLabel=${k("retry")} @action=${()=>void this.load()}></sw-state-panel>`;if(!this.data)return o`<sw-state-panel state="loading"></sw-state-panel>`;const e=this.data,t=Ae("system.configure",!0),s=!!this.v("enabled"),a=String(this.v("hours")),i=e.ranges.downloads,r=e.ranges.max_mb,n=Object.keys(this.draft).length>0,c=this.valid(this.downloadsRaw,i),f=this.valid(this.maxRaw,r),h=Br(e.missing),y=e.values.enabled&&!s&&e.open>0;return o`<div class="card" data-evidence-settings>
      <div class="srow">
        <div class="tx"><b>${k("sEnabled")}</b><span>${k("sEnabledHint")}</span>${y?o`<span class="warn" role="note" data-evidence-off-warn><br />${k("sOffWarn",{n:e.open})}</span>`:d}</div>
        <sw-toggle .checked=${le(s)} label=${k("sEnabled")} labelHidden data-setting="enabled" ?disabled=${!t}
          @change=${Ye(s,()=>{this.draft={...this.draft,enabled:!s},this.note=""})}></sw-toggle>
      </div>
      <div class="srow">
        <div class="tx"><b>${k("sHours")}</b><span>${k("sHoursHint")}</span></div>
        <sw-segmented size="sm" label=${k("sHours")} value=${a} data-setting="hours" ?disabled=${!t}
          .options=${e.ranges.hours.map($=>({value:String($),label:k($===24?"h24":$===72?"h72":"h168"),attrs:{"data-hours":String($)}}))}
          @change=${$=>{this.draft={...this.draft,hours:Number($.detail.value)},this.note=""}}></sw-segmented>
      </div>
      <div class="srow">
        <div class="tx"><b>${k("sDownloads")}</b><span>${k("sDownloadsHint",{min:i.min,max:i.max})}</span></div>
        <input type="number" inputmode="numeric" min=${i.min} max=${i.max} step="1" .value=${this.downloadsRaw} aria-label=${k("sDownloads")} data-setting="downloads"
          aria-invalid=${c?"false":"true"} ?disabled=${!t} @input=${$=>this.setNum("downloads",$.target.value)} />
      </div>
      <div class="srow">
        <div class="tx"><b>${k("sMaxMb")}</b><span>${k("sMaxMbHint",{min:r.min,max:r.max})}</span></div>
        <input type="number" inputmode="numeric" min=${r.min} max=${r.max} step="50" .value=${this.maxRaw} aria-label=${k("sMaxMb")} data-setting="max_mb"
          aria-invalid=${f?"false":"true"} ?disabled=${!t} @input=${$=>this.setNum("max_mb",$.target.value)} />
        <span class="unit">MB</span>
      </div>
      <div class="srow">
        <div class="tx"><b>${k("sReach")}</b>${h.length?o`<ul data-evidence-missing>${h.map($=>o`<li>${$}</li>`)}</ul>`:d}</div>
        <span class="state ${h.length?"bad":"ok"}" data-evidence-ready=${String(!h.length)}>${h.length?"":k("sReady")}</span>
      </div>
      <div class="srow">
        <div class="tx"><b>${k("sOpen")}</b></div>
        <span class="state" data-evidence-open>${e.open}</span>
      </div>
      <div class="foot">
        <span class="msg ${this.error?"err":""}" role="status">${this.error||this.note||(t?"":k("sReadOnly"))}</span>
        ${t?o`<sw-button variant="primary" data-settings-save ?disabled=${!n||!this.allValid()||this.saving} @click=${()=>void this.save()}>${k("sSave")}</sw-button>`:d}
      </div>
    </div>`}};Ee.styles=N`
    :host { display: block; }
    .card {
      background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg);
      padding: var(--sw-s-3) var(--sw-s-5) var(--sw-s-3); box-shadow: var(--sw-shadow-1); max-inline-size: 48rem;
    }
    .srow { display: flex; align-items: center; gap: var(--sw-s-3); padding-block: var(--sw-s-2); border-block-start: thin solid var(--sw-border); min-inline-size: 0; }
    .srow:first-child { border-block-start: 0; }
    .tx { flex: 1; min-inline-size: 0; }
    .tx b { display: block; font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .tx span { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .tx .warn { color: var(--sw-warning-text); }
    input[type='number'] {
      font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); inline-size: 5.5rem; font-variant-numeric: tabular-nums;
    }
    input[type='number']:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    input[aria-invalid='true'] { border-color: var(--sw-danger); }
    .unit { color: var(--sw-text-3); font-size: var(--sw-fs-xs); white-space: nowrap; }
    .state { font-size: var(--sw-fs-sm); font-variant-numeric: tabular-nums; }
    .state.ok { color: var(--sw-success-text); }
    .state.bad { color: var(--sw-warning-text); }
    ul { margin: var(--sw-s-1) 0 0; padding-inline-start: var(--sw-s-5); font-size: var(--sw-fs-xs); color: var(--sw-warning-text); }
    .foot { display: flex; gap: var(--sw-s-2); justify-content: flex-end; align-items: center; padding-block-start: var(--sw-s-2); border-block-start: thin solid var(--sw-border); }
    .foot .msg { flex: 1; font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
    .foot .err { color: var(--sw-danger-text); }
    @media (max-width: 47.9375em) {
      .srow { flex-wrap: wrap; }
      .tx { flex-basis: 100%; }
    }
    @media (max-width: 47.9375em) and (pointer: coarse) {
      input[type='number'] { min-block-size: var(--sw-s-10); }
    }
  `;We([p()],Ee.prototype,"data",2);We([p()],Ee.prototype,"draft",2);We([p()],Ee.prototype,"error",2);We([p()],Ee.prototype,"note",2);We([p()],Ee.prototype,"saving",2);We([p()],Ee.prototype,"downloadsRaw",2);We([p()],Ee.prototype,"maxRaw",2);Ee=We([M("evidence-links-settings")],Ee);var Wd=Object.defineProperty,Qd=Object.getOwnPropertyDescriptor,Le=(e,t,s,a)=>{for(var i=a>1?void 0:a?Qd(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&Wd(t,s,i),i};let be=class extends I{constructor(){super(...arguments),this.data=null,this.error="",this.editing=null,this.draft=null,this.saving=!1,this.formError="",this.confirm=null,this.contacts=null,this.flashText="",this.flashTimer=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.flashTimer)}flash(e){this.flashText=e,window.clearTimeout(this.flashTimer),this.flashTimer=window.setTimeout(()=>this.flashText="",2200)}async load(){try{this.data=await Kr(),this.error=""}catch(e){this.error=A(e)}}get limits(){return this.data?.limits??{max_steps:8,max_custom:30,name_max:60,text_max:120,hint_max:200,note_max:300,contact_name_max:60,phone_max:24}}open(e){this.editing=e,this.draft=e==="new"?{name:"",note:"",active:!0,steps:[{kind:"check",required:!0,text:"",hint:"",contact:null}]}:Ir(e),this.formError="",this.confirm=null,this.contacts===null&&this.loadContacts()}async loadContacts(){try{this.contacts=(await Ur.contacts()).items.filter(e=>e.phone)}catch{this.contacts=[]}}patch(e){this.draft&&(this.draft={...this.draft,...e})}patchStep(e,t){if(!this.draft)return;const s=this.draft.steps.map((a,i)=>i===e?{...a,...t}:a);this.patch({steps:s})}moveStep(e,t){if(!this.draft)return;const s=[...this.draft.steps],a=e+t;a<0||a>=s.length||([s[e],s[a]]=[s[a],s[e]],this.patch({steps:s}))}async save(){const e=this.draft,t=this.editing;if(!e||!t||this.saving)return;const s=Dr(e,this.limits.max_steps);if(s){this.formError=s;return}this.saving=!0;try{const a={...e,name:e.name.trim(),note:e.note.trim(),steps:e.steps.map(i=>({...i,text:i.text.trim(),hint:i.hint.trim(),contact:i.kind==="call"?{name:i.contact?.name.trim()??"",phone:i.contact?.phone.trim()??"",ref:i.contact?.ref??null}:null}))};t==="new"?await Wr(a):await Qr(t.id,a,t.revision),this.editing=null,this.draft=null,this.flash(b("peSaved")),await this.load()}catch(a){a instanceof z&&a.code==="revision_conflict"?(this.editing=null,this.draft=null,this.flash(b("peChanged")),await this.load()):this.formError=A(a)}finally{this.saving=!1}}async removeOne(){const e=this.editing;if(!(!e||e==="new"||this.saving)){this.saving=!0;try{const t=await Gr(e.id,e.revision);this.editing=null,this.draft=null,this.confirm=null,this.flash(t.reset?b("peResetDone"):b("peDeleted")),await this.load()}catch(t){this.confirm=null,this.formError=A(t)}finally{this.saving=!1}}}render(){if(this.error&&!this.data)return o`<div class="card"><sw-state-panel state="error" compact heading=${b("peError")} hint=${this.error} actionLabel=${b("retry")} @action=${()=>void this.load()}></sw-state-panel></div>`;if(!this.data)return o`<div class="card"><sw-state-panel state="loading" compact quiet></sw-state-panel></div>`;const e=this.data,t=e.procedures.filter(a=>a.builtin),s=e.procedures.filter(a=>!a.builtin);return o`<div class="card" data-incident-procedures>
      <div class="hd"><h2>${b("peTitle")}</h2><span class="sp"></span>
        ${e.can_edit&&s.length<e.limits.max_custom?o`<sw-button size="sm" icon="plus" data-procedure-new @click=${()=>this.open("new")}>${b("peNew")}</sw-button>`:d}</div>
      <p class="sub">${b("peSub")}</p>
      ${e.enabled?d:o`<p class="off" data-procedures-off>${b("peOff")}</p>`}
      <div class="rows">${t.map(a=>this.renderRow(a,e))}</div>
      ${s.length?o`<p class="grp">${b("procCustom")}</p><div class="rows">${s.map(a=>this.renderRow(a,e))}</div>`:d}
      ${e.can_edit?d:o`<div class="foot"><span class="msg">${b("peReadOnly")}</span></div>`}
      ${this.renderEditor()}
      ${this.flashText?o`<div class="toast" role="status">${this.flashText}</div>`:d}
    </div>`}renderRow(e,t){const s=e.steps.filter(r=>r.required).length,a=e.active?e.customized?"recorded":"neutral":"offline",i=e.active?e.builtin?e.customized?b("peEdited"):b("peDefault"):b("peCustomType"):b("peInactive");return o`<div class="row" data-procedure-row=${e.id}>
      <div class="grow"><div class="t1">${e.name}</div><div class="t2">${Js("peSteps",e.steps.length)} · ${Js("peReq",s)}</div></div>
      <sw-badge kind=${a} label=${i}></sw-badge>
      <sw-button size="sm" variant="ghost" data-procedure-edit=${e.id} @click=${()=>this.open(e)}>${t.can_edit?b("peEdit"):b("peTitle")}</sw-button>
    </div>`}renderEditor(){const e=this.draft,t=this.editing,s=!!this.data?.can_edit,a=this.limits,i=t==="new"?b("peNew"):t?t.name:"";return o`<sw-sheet ?open=${!!e} heading=${i} solid data-procedure-sheet @close=${()=>{this.editing=null,this.draft=null,this.confirm=null}}>
      ${e&&t?o`<div class="form">
        <sw-field label=${b("peName")}><input maxlength=${a.name_max} .value=${le(e.name)} ?disabled=${!s} data-procedure-name
          @input=${r=>this.patch({name:r.target.value})} /></sw-field>
        <sw-field label=${b("peNote")}><textarea maxlength=${a.note_max} rows="2" .value=${le(e.note)} ?disabled=${!s} data-procedure-note
          @input=${r=>this.patch({note:r.target.value})}></textarea></sw-field>
        <div class="line"><div class="grow"><b>${b("peActive")}</b><div class="mut">${b("peActiveHint")}</div></div>
          <sw-toggle .checked=${le(e.active)} label=${b("peActive")} labelHidden ?disabled=${!s} data-procedure-active
            @change=${Ye(e.active,()=>this.patch({active:!e.active}))}></sw-toggle></div>
        <div class="steps">${e.steps.map((r,n)=>this.renderStepEditor(r,n,e.steps.length,s))}</div>
        ${s&&e.steps.length<a.max_steps?o`<div><sw-button size="sm" variant="ghost" icon="plus" data-procedure-add-step
            @click=${()=>this.patch({steps:[...e.steps,{kind:"check",required:!0,text:"",hint:"",contact:null}]})}>${b("peAddStep")}</sw-button>
            <span class="mut">${b("peStepsMax",{n:a.max_steps})}</span></div>`:d}
        ${this.formError?o`<p class="err" role="alert" data-procedure-error>${this.formError}</p>`:d}
        ${this.confirm?o`<div class="off" data-procedure-confirm=${this.confirm}>${this.confirm==="reset"?b("peResetConfirm"):b("peDeleteConfirm")}</div>`:d}
        <div class="acts">
          ${s&&t!=="new"&&(!t.builtin||t.customized)?this.confirm?o`<sw-button variant="danger" data-procedure-remove-confirm ?disabled=${this.saving} @click=${()=>void this.removeOne()}>${t.builtin?b("peReset"):b("peDelete")}</sw-button>`:o`<sw-button variant="ghost" data-procedure-remove @click=${()=>this.confirm=t.builtin?"reset":"delete"}>${t.builtin?b("peReset"):b("peDelete")}</sw-button>`:d}
          <span class="sp"></span>
          <sw-button @click=${()=>{this.editing=null,this.draft=null,this.confirm=null}}>${b("cancel")}</sw-button>
          ${s?o`<sw-button variant="primary" data-procedure-save ?disabled=${this.saving} @click=${()=>void this.save()}>${b("sSave")}</sw-button>`:d}
        </div>
      </div>`:d}
    </sw-sheet>`}renderStepEditor(e,t,s,a){const i=this.limits,r=this.contacts??[];return o`<div class="step" data-procedure-step=${t}>
      <div class="top"><span class="n">${b("peStepText",{n:t+1})}</span>
        <sw-checkbox .checked=${e.required} label=${b("peStepRequired")} ?disabled=${!a} data-step-required
          @change=${n=>this.patchStep(t,{required:n.detail.checked})}></sw-checkbox>
        <sw-checkbox .checked=${e.kind==="call"} label=${b("peStepCall")} ?disabled=${!a} data-step-call
          @change=${n=>this.patchStep(t,{kind:n.detail.checked?"call":"check",contact:n.detail.checked?e.contact??{name:"",phone:"",ref:null}:null})}></sw-checkbox>
        <span class="sp"></span>
        ${a?o`<sw-button size="sm" variant="ghost" iconOnly icon="chevronUp" label=${b("peUp",{n:t+1})} title=${b("peUp",{n:t+1})} ?disabled=${t===0}
            data-step-up @click=${()=>this.moveStep(t,-1)}></sw-button>
          <sw-button size="sm" variant="ghost" iconOnly icon="chevronDown" label=${b("peDown",{n:t+1})} title=${b("peDown",{n:t+1})} ?disabled=${t===s-1}
            data-step-down @click=${()=>this.moveStep(t,1)}></sw-button>
          <sw-button size="sm" variant="ghost" iconOnly icon="trash" label=${b("peRemoveStep",{n:t+1})} title=${b("peRemoveStep",{n:t+1})} ?disabled=${s<=1}
            data-step-remove @click=${()=>this.patch({steps:this.draft.steps.filter((n,c)=>c!==t)})}></sw-button>`:d}
      </div>
      <sw-field label=${b("peStepWhat")}><input maxlength=${i.text_max} .value=${le(e.text)} aria-label=${b("peStepWhatN",{n:t+1})} ?disabled=${!a} data-step-text
        @input=${n=>this.patchStep(t,{text:n.target.value})} /></sw-field>
      ${e.kind==="call"?o`<div class="contact">
          <sw-field label=${b("peContactName")}><input maxlength=${i.contact_name_max} .value=${le(e.contact?.name??"")} ?disabled=${!a} data-step-contact-name
            @input=${n=>this.patchStep(t,{contact:{name:n.target.value,phone:e.contact?.phone??"",ref:null}})} /></sw-field>
          <sw-field label=${b("pePhone")}><input type="tel" dir="ltr" maxlength=${i.phone_max} .value=${le(e.contact?.phone??"")} ?disabled=${!a} data-step-contact-phone
            @input=${n=>this.patchStep(t,{contact:{name:e.contact?.name??"",phone:n.target.value,ref:null}})} /></sw-field>
        </div>
        ${a&&r.length?o`<div class="picks"><span>${b("peFromContacts")}:</span>${r.slice(0,6).map(n=>o`<button type="button" class="pick"
            data-step-contact-pick=${n.id} @click=${()=>this.patchStep(t,{contact:{name:n.display_name,phone:n.phone??"",ref:`emergency:${n.id}`}})}>${n.display_name}</button>`)}
            <span data-contact-copy-note>${b("peFromContactsCopy")}</span></div>`:d}`:d}
    </div>`}};be.styles=N`
    :host { display: block; margin-block-start: var(--sw-s-4); }
    /* the settings card of the live incident form beside it (settings-form.ts .card): the same surface, border and width */
    .card { background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-3) var(--sw-s-4h) var(--sw-s-3h);
      box-shadow: var(--sw-shadow-1); max-inline-size: calc(var(--sw-s-10) * 19); }
    .hd { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; }
    .hd h2 { margin: 0; font-size: var(--sw-fs-xl); color: var(--sw-heading); }
    .hd .sp { flex: 1; }
    .sub { margin: var(--sw-s-1) 0 var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
    .off { margin: 0 0 var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-warning-text); background: var(--sw-warning-soft); border-radius: var(--sw-r-sm); padding: var(--sw-s-2) var(--sw-s-3); }
    .rows { display: grid; gap: var(--sw-s-1); }
    .row { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-check-touch); padding: var(--sw-s-1) var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); }
    .row .grow { flex: 1; min-inline-size: 0; }
    .row .t1 { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-size: var(--sw-fs-md); overflow-wrap: anywhere; }
    .row .t2 { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .grp { margin: var(--sw-s-3) 0 var(--sw-s-1); font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-weight: var(--sw-fw-semibold); }
    .foot { display: flex; gap: var(--sw-s-2); align-items: center; padding-block-start: var(--sw-s-2); }
    .foot .msg { flex: 1; font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
    .form { display: grid; gap: var(--sw-s-3); }
    .line { display: flex; align-items: center; gap: var(--sw-s-2); }
    .line .grow { flex: 1; min-inline-size: 0; }
    .steps { display: grid; gap: var(--sw-s-2); }
    .step { display: grid; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); }
    .step .top { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; }
    .step .n { font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); color: var(--sw-text-3); }
    .step .sp { flex: 1; }
    .contact { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 0.7fr); gap: var(--sw-s-2); }
    .picks { display: flex; gap: var(--sw-s-1); flex-wrap: wrap; align-items: center; font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .pick { font: inherit; font-size: var(--sw-fs-xs); border: 0; border-radius: var(--sw-r-pill); padding: var(--sw-s-1) var(--sw-s-2); background: var(--sw-surface-3); color: var(--sw-text-2); cursor: pointer; min-block-size: var(--sw-ctl-h-sm); }
    .pick:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    input, textarea { font: inherit; font-size: var(--sw-fs-md); }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); margin: 0; }
    .mut { color: var(--sw-text-3); font-size: var(--sw-fs-sm); margin: 0; }
    .acts { display: flex; gap: var(--sw-s-2); justify-content: flex-end; flex-wrap: wrap; }
    .acts .sp { flex: 1; }
    .toast { position: fixed; inset-block-end: var(--sw-s-5); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw; background: var(--sw-toast-bg); color: var(--sw-toast-text);
      border-radius: var(--sw-r-pill); padding: var(--sw-s-2) var(--sw-s-4); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2); }
    @media ${lr(dr)} { .contact { grid-template-columns: minmax(0, 1fr); } .card { padding-inline: var(--sw-s-3); } }
  `;Le([p()],be.prototype,"data",2);Le([p()],be.prototype,"error",2);Le([p()],be.prototype,"editing",2);Le([p()],be.prototype,"draft",2);Le([p()],be.prototype,"saving",2);Le([p()],be.prototype,"formError",2);Le([p()],be.prototype,"confirm",2);Le([p()],be.prototype,"contacts",2);Le([p()],be.prototype,"flashText",2);be=Le([M("incident-procedures-editor")],be);const Gd=()=>P("cameras/discovery/capabilities"),Ec=()=>P("cameras/discovery/scans"),Cc=e=>E("cameras/discovery/scans",e.trim()?{range:e.trim()}:{}),Tc=e=>P(Ht`cameras/discovery/scans/${e}`),Lc=e=>cr(Ht`cameras/discovery/scans/${e}`),Nc=(e,t)=>E(Ht`cameras/discovery/scans/${e}/identify`,t),Mc=(e,t)=>E(Ht`cameras/discovery/scans/${e}/add`,{cameras:t}),Pc=e=>E("cameras/source/test",e),Fs={findButton:"חיפוש מצלמות ברשת",findOff:"חיפוש מצלמות ברשת כבוי בהגדרות. הוספה ידנית עדיין זמינה.",title:"חיפוש מצלמות ברשת",sub:'רק קריאה: שום דבר לא נשמר ולא נשלח למצלמה עד שלוחצים "הוספה".',stepScan:"חיפוש",stepIdentify:"זיהוי",stepAdd:"בחירה והוספה",close:"סגירה",back:"חזרה",rangeLabel:"טווח כתובות",rangeHelp:"הוצע לפי הרשת של השרת. אפשר לחפש רק ברשת של האתר עצמו.",rangeCap:"עד {max} כתובות בכל חיפוש, כדי שהחיפוש יהיה קצר ולא יעמיס על הרשת.",rangeCount:"בטווח הזה {n} כתובות.",rangeTooLarge:"הטווח כולל {n} כתובות - יותר מ־{max}. צמצמו אותו.",rangeBad:"כתבו טווח בצורה כתובת/אורך, למשל {example}.",start:"התחלת חיפוש",doesTitle:"מה החיפוש עושה ומה לא",doesRead:"קורא שם יצרן, דגם וכתובות וידאו",doesChange:"משנה הגדרות במצלמה או במקליט",doesGuess:"מנחש סיסמאות",doesGuessNote:"רק הסיסמה שתקלידו, ניסיון אחד לכל מצלמה, כדי לא לנעול אותה",doesStore:"שומר סיסמה",doesStoreNote:'רק אחרי "הוספה", מוצפנת כמו סיסמת המקליט',yes:"כן",never:"לעולם לא",onlyOnAdd:"רק בהוספה",searching:"מחפש ב־{range}",stop:"עצירה",stopping:"עוצר…",progressLabel:"התקדמות החיפוש",checked:"נבדקו {checked} מתוך {total}",foundCount:"נמצאו {n}",foundSoFar:"נמצאו עד עכשיו",moreFound:"ועוד {n}",noneYet:"עוד לא נמצא דבר.",stopped:"החיפוש נעצר. אפשר להתחיל חיפוש חדש.",resumed:"חיפוש שהתחלתם קודם עדיין פועל - מוצגות התוצאות שלו.",noneTitle:"לא נמצאו מצלמות ב־{range}",noneOther:"המצלמות ברשת אחרת - נסו טווח אחר.",nonePoe:"המצלמות מחוברות ליציאות PoE של המקליט, ברשת פנימית שהשרת לא רואה. הן כבר מגיעות דרך המקליט.",noneOnvif:"ONVIF כבוי במצלמות - מפעילים אותו בהגדרות הרשת של המצלמה.",otherRange:"חיפוש בטווח אחר",addManual:"הוספה ידנית",failed:"החיפוש נכשל. נסו שוב.",foundLine:"נמצאו {n} התקנים ב־{range}",credTitle:"משתמש וסיסמה של המצלמות",credLead:"ניסיון אחד לכל מצלמה מסומנת. אם הסיסמה שגויה במצלמה מסוימת, לא ננסה שוב אוטומטית.",user:"משתמש",password:"סיסמה",sameForAll:"אותו משתמש וסיסמה לכל המסומנות",sameForAllNote:"הסיסמה נשלחת לכל מצלמה מסומנת כתמצית, לא כטקסט גלוי. מומלץ משתמש צפייה בלבד.",identify:"זיהוי {n} מסומנות",identifyOne:"זיהוי המצלמה המסומנת",identifying:"מזהה…",needSame:'כדי לזהות כמה מצלמות בבת אחת סמנו "אותו משתמש וסיסמה".',nothingToIdentify:"אין מצלמה מסומנת שממתינה לזיהוי.",devicesTitle:"התקנים שנמצאו",selectAll:"סימון הכול",selectNone:"ניקוי הסימון",selectRow:"בחירת {addr}",cannotSelect:"לא ניתן לבחור {addr}",kindCamera:"מצלמה",kindRecorder:"מקליט",kindUnknown:"התקן לא מזוהה",markBehind:"כבר דרך המקליט",markBehindNote:"המצלמה כבר מגיעה דרך המקליט, ולכן אי אפשר להוסיף אותה.",markStandalone:"כבר במערכת",markOwnRecorder:"המקליט של המערכת",markLooksRecorder:"נראה כמו מקליט",recorderNote:"מקליט מוסיפים באשף המקליטים.",addAsRecorder:"הוספה כמקליט",addRecorderTitle:"הוספת מקליט",recorderAdded:"המקליט נוסף. הוא יפעל אחרי הפעלה מחדש של השרת.",noService:"נמצא, אין גישה לשירות ONVIF",authNotTried:"ממתין לזיהוי",authOk:"זוהה · {n} זרמים",authWrong:"סיסמה שגויה",authWrongNote:"לא ננסה שוב עד שתשנו את הסיסמה למצלמה הזו.",authLocked:"נעצר כדי לא לנעול את המצלמה",authLockedNote:"היו כמה ניסיונות שגויים. אפשר לנסות שוב בעוד 15 דקות.",authDigest:"המצלמה מבקשת שיטת כניסה שאינה נתמכת",authBusy:"המצלמה עסוקה בבדיקה אחרת. נסו שוב בעוד רגע.",authNoAnswer:"המצלמה לא ענתה",authNotOnvif:"נמצא, אבל לא מוסר כתובת וידאו",authSkipped:"לא נשלחה סיסמה",noStream:"זוהה, בלי כתובת וידאו",noStreamNote:"המצלמה לא מוסרת זרם שאפשר להשתמש בו. אפשר להוסיף אותה ידנית.",rowPassword:"סיסמה למצלמה {addr}",rowPasswordPh:"סיסמה למצלמה הזו",rowTry:"ניסיון",clockOff:"שעון המצלמה שונה ב־{min} דק׳",mainSub:"ראשי {main} · משני {sub}",mainOnly:"זרם אחד {main}",summaryIdentify:"{ok} זוהו ומוכנות · {waiting} ממתינות · {bad} לא מזוהות",pickHint:"סמנו מצלמות והקלידו סיסמה כדי לזהות אותן.",next:"המשך עם {n} מצלמות",nextNone:"המשך",addLead:"בדקו תמונה, שם ואזור. הזרמים נבחרו אוטומטית - אפשר לשנות.",name:"שם",area:"אזור",noArea:"בלי אזור",mainStream:"זרם ראשי",subStream:"זרם משני",sameAsMain:"כמו הראשי",preview:"תצוגה מקדימה",previewing:"טוען…",previewAlt:"תצוגה מקדימה של {name}",previewFailed:"אין תמונה",h265Note:"H.265 מוצג כמו שהוא בכל מכשיר שמפענח אותו (מומלץ Chrome, או Safari במכשירי Apple); במכשיר אחר יוצג זרם חלופי.",addFoot:"יתווספו {n} מצלמות ללא מקליט. הסיסמה תישמר מוצפנת.",addN:"הוספת {n} מצלמות",adding:"מוסיף…",nameRequired:"יש להזין שם לכל מצלמה.",doneTitle:"נוספו {n} מצלמות",doneNote:"הן מופיעות ברשימת המצלמות ובלייב. בדיקת תקינות ראשונה בעוד כמה דקות.",partialTitle:"נוספו {added} מתוך {total}",noneAdded:"לא נוספה אף מצלמה",rowAdded:"נוספה",rowFailed:"לא נוספה",finish:"סיום",errRangeInvalid:"טווח הכתובות אינו תקין.",errRangeTooLarge:"הטווח גדול מדי: אפשר לחפש עד {max} כתובות בכל פעם.",errRangeRefused:"אפשר לחפש רק ברשת של האתר עצמו.",errSiteUnknown:"לא ניתן לזהות את רשת האתר, ולכן אי אפשר לחפש מצלמות.",errRunning:"חיפוש מצלמות כבר פועל. המתינו לסיומו או עצרו אותו.",errRate:"יותר מדי ניסיונות ברצף. נסו שוב בעוד {s} שניות.",errRateSoon:"יותר מדי ניסיונות ברצף. נסו שוב מאוחר יותר.",errGone:"החיפוש הסתיים או אינו קיים. התחילו חיפוש חדש.",errOff:"חיפוש מצלמות ברשת כבוי בהגדרות.",errForbidden:"אין לך הרשאה לחפש מצלמות.",errMedia:"שירות הווידאו לא הוגדר, ולכן אי אפשר להציג תמונה או להוסיף מצלמות.",errCreds:"יש להזין שם משתמש וסיסמה.",errSameForAll:'כדי לנסות כמה מצלמות בבת אחת יש לסמן "אותו משתמש וסיסמה".',errDeviceUnknown:"אחד המכשירים שנבחרו אינו ברשימת החיפוש.",errGeneric:"הפעולה נכשלה. נסו שוב.",failBehind:"המצלמה כבר מגיעה דרך המקליט.",failRecorder:"המכשיר הזה הוא מקליט: אפשר להוסיף אותו כמקליט.",failAlready:"המצלמה כבר במערכת.",failNotIdentified:"יש לזהות את המצלמה לפני ההוספה.",failNoStream:"המצלמה לא מסרה כתובת וידאו; אפשר להוסיף אותה ידנית.",failProfile:"הזרם שנבחר אינו של המצלמה הזו.",failDuplicate:"המצלמה נבחרה פעמיים.",failLimit:"הגעתם למספר המרבי של מצלמות ללא מקליט.",failNotAllowed:"כתובת הווידאו של המצלמה אינה מותרת.",failArea:"האזור שנבחר אינו קיים.",failName:"יש להזין שם למצלמה."},Di=_e("en","i18n/camera-discovery","en");function Yd(){return Pe(["en"])}const Jd={he:Fs,en:Di};function Ka(e,t,s=Yd()){const a=Jd[s][e]??Fs[e]??e;return gt(a,t)}mt("i18n/camera-discovery",{he:Fs,en:Di});var Xd=Object.defineProperty,Zd=Object.getOwnPropertyDescriptor,ye=(e,t,s,a)=>{for(var i=a>1?void 0:a?Zd(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&Xd(t,s,i),i};let ae=class extends I{constructor(){super(...arguments),this.cams=[],this.loaded=!1,this.adding=!1,this.editing=null,this.removing=null,this.busy=!1,this.msg="",this.caps=null,this.finding=!1,this.findReady=!1,this.manualUrl=""}connectedCallback(){super.connectedCallback(),this.load(),this.loadCaps()}get mayAdd(){return!X()||Be("sources.configure")}async loadCaps(){if(!(!X()||!Be("system.configure")||!this.mayAdd))try{this.caps=await Gd()}catch{this.caps=null}}async openFinder(){this.msg="",this.findReady||(await Yr(()=>import("./camera-discovery-dialog-CKpHdP6i.js"),__vite__mapDeps([0]),import.meta.url),this.findReady=!0),this.loadCaps(),this.finding=!0}async load(){try{const e=await pr();this.cams=e.cameras.filter(t=>t.standalone)}catch{this.cams=[]}finally{this.loaded=!0}}async changed(){await this.load(),X()&&!hr("nvr")&&ur()}async runRemove(){const e=this.removing;if(!(!e||this.busy)){this.busy=!0;try{await Jr(e.id),this.msg=te("removed"),this.removing=null,await this.changed()}catch(t){this.msg=Xr(t)}finally{this.busy=!1}}}render(){return o`<sw-card heading=${te("listTitle")} data-standalone-cameras>
      <p class="note">${te("addLead")}</p>
      ${this.loaded?this.cams.length?o`<ul>${this.cams.map(e=>o`<li data-standalone-camera=${e.id}>
              <sw-badge kind=${e.status==="online"?"live":e.status==="offline"?"offline":"unknown"}></sw-badge>
              <span class="name">${e.name}</span>
              <span class="acts">${fr("#/live/cameras/c")?o`<sw-button size="sm" variant="ghost" icon="live" @click=${()=>window.location.hash=`#/live/cameras/${e.id}`}>${te("view")}</sw-button>`:d}
              <sw-button size="sm" variant="ghost" icon="edit" data-standalone-edit @click=${()=>this.editing=e}>${te("edit")}</sw-button>
              <sw-button size="sm" variant="ghost" icon="close" data-standalone-remove @click=${()=>{this.msg="",this.removing=e}}>${te("remove")}</sw-button></span>
            </li>`)}</ul>`:o`<p class="note" data-standalone-empty>${te("listEmpty")}</p>`:d}
      <div class="actions">
        ${this.caps?.enabled?o`<sw-button size="sm" variant="primary" icon="search" data-discovery-open @click=${()=>void this.openFinder()}>${Ka("findButton")}</sw-button>`:d}
        ${this.mayAdd?o`<sw-button size="sm" variant=${this.caps?.enabled?"secondary":"primary"} icon="plus" ?disabled=${!Gt(Yt(),{ready:!0,testing:!1}).canAdd} data-standalone-add @click=${()=>{this.msg="",this.manualUrl="",this.adding=!0}}>${te("addButton")}</sw-button>`:d}
        ${this.caps&&!this.caps.enabled?o`<span class="note" data-discovery-off>${Ka("findOff")}</span>`:d}
        ${this.msg?o`<span role="status" class="note" data-standalone-msg>${this.msg}</span>`:d}
        ${Gt(Yt(),{ready:!0,testing:!1}).note?o`<span class="note" data-webrtc-required>${Gt(Yt(),{ready:!0,testing:!1}).note}</span>`:d}
      </div>
    </sw-card>
    ${this.findReady?o`<camera-discovery-dialog .open=${this.finding} .caps=${this.caps} @close=${()=>this.finding=!1}
          @added=${()=>void this.changed()}
          @manual-add=${e=>{this.finding=!1,this.manualUrl=e.detail.url,this.adding=!0}}></camera-discovery-dialog>`:d}
    <camera-source-dialog mode="add" prefill-url=${this.manualUrl} .open=${this.adding} @close=${()=>this.adding=!1}
      @saved=${()=>{this.msg=te("added"),this.changed()}}></camera-source-dialog>
    <camera-source-dialog mode="edit" .open=${!!this.editing} camera-id=${this.editing?.id??""} camera-name=${this.editing?.name??""}
      @close=${()=>this.editing=null} @saved=${()=>{this.msg=te("saved"),this.load()}}></camera-source-dialog>
    ${this.removing?o`<sw-dialog open heading=${te("remove")} data-standalone-remove-dialog @close=${()=>this.removing=null}>
          <p>${te("removeConfirm",{name:this.removing.name})}</p>
          <div slot="footer"><sw-button variant="danger" ?disabled=${this.busy} data-standalone-remove-run @click=${()=>void this.runRemove()}>${te("remove")}</sw-button>
            <sw-button variant="ghost" @click=${()=>this.removing=null}>${te("cancel")}</sw-button></div>
        </sw-dialog>`:d}`}};ae.styles=N`
    :host {
      display: block;
      margin-block-start: 16px;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 6px;
    }
    li {
      display: flex;
      flex-wrap: wrap; /* EVIDENCE-CAMERAS-2412: at 390 px the three actions ran 46 px past the screen edge; they wrap under the name */
      align-items: center;
      gap: 4px 10px;
      min-block-size: 40px;
    }
    li .acts {
      display: flex;
      gap: 4px;
      margin-inline-start: auto;
    }
    li .name {
      flex: 1 1 8em;
      min-inline-size: 7em; /* EVIDENCE-CAMERAS-2412: the actions wrap before the name shrinks to one letter */
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 600;
    }
    .note {
      margin: 0;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-block-start: 12px;
      align-items: center;
    }
  `;ye([p()],ae.prototype,"cams",2);ye([p()],ae.prototype,"loaded",2);ye([p()],ae.prototype,"adding",2);ye([p()],ae.prototype,"editing",2);ye([p()],ae.prototype,"removing",2);ye([p()],ae.prototype,"busy",2);ye([p()],ae.prototype,"msg",2);ye([p()],ae.prototype,"caps",2);ye([p()],ae.prototype,"finding",2);ye([p()],ae.prototype,"findReady",2);ye([p()],ae.prototype,"manualUrl",2);ae=ye([M("standalone-cameras-card")],ae);var ec=Object.defineProperty,tc=Object.getOwnPropertyDescriptor,tt=(e,t,s,a)=>{for(var i=a>1?void 0:a?tc(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(i=(a?n(t,s,i):n(i))||i);return a&&i&&ec(t,s,i),i};function sc(e){if(!e)return"—";const t=new Date(e);return Number.isNaN(t.getTime())?String(e):it(t)}let Ue=class extends I{constructor(){super(...arguments),this.bubbleSkin=new Es(this),this.sub="",this.panelId="",this.presenceKnown=wr()!==null,this.tabsMode=new mr(this,"settings"),this.giveUp=0}connectedCallback(){super.connectedCallback(),this.stopPresence=gr(e=>{yr(e),this.presenceKnown=e!==null,this.requestUpdate()}),br(),this.giveUp=window.setTimeout(()=>this.presenceKnown=!0,2500)}disconnectedCallback(){super.disconnectedCallback(),this.stopPresence?.(),window.clearTimeout(this.giveUp)}get api(){return X()}permitted(e){const t=_t.find(s=>s.id===e);return!!t&&(!this.api||Ot(t.href??"",Ae))}offered(){return vr(_t,this.api,Ae)}redirectTo(e){const t=e==="alarm"&&this.panelId?`?panel=${encodeURIComponent(this.panelId)}`:"";window.location.replace(`#/system/security/${e}${t}`)}render(){const e=this.offered();if(!_t.some(i=>i.id===this.sub)||!this.permitted(this.sub)){if(this.api&&!this.presenceKnown)return o`<sw-state-panel state="loading"></sw-state-panel>`;const i=e[0]?.href?.split("/").pop();return i?(queueMicrotask(()=>this.redirectTo(i)),o`<sw-state-panel state="loading"></sw-state-panel>`):o`<sw-page crumbs=${w("הגדרות")} heading=${w("אבטחה")}><sw-state-panel state="forbidden" data-security-settings-forbidden></sw-state-panel></sw-page>`}const s=_t.find(i=>i.id===this.sub),a=s&&!e.some(i=>i.id===s.id)?[...e,s]:e;return o`${a.length>1?o`<div class="tabs" data-security-settings-tabs><sw-tabs .variant=${this.tabsMode.props(Us("system.security")).variant} ?adaptive=${this.tabsMode.props(Us("system.security")).adaptive} dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel} .items=${a} .active=${this.sub}></sw-tabs></div>`:d}
      ${this.sub==="alarm"?o`<security-alarm .panelId=${this.panelId}></security-alarm>`:this.sub==="manage"?o`<sw-page crumbs=${w("הגדרות | אבטחה")} heading=${w("ניהול אזעקה")} subheading=${w("לוחות, קוד הלוח, שיוך חיישנים לעקיפה ומדיניות מרחוק")}><system-alarm-settings ?canEdit=${this.api&&Ae("system.configure",!0)}></system-alarm-settings></sw-page>`:this.sub==="cameras"?o`<system-security-cameras></system-security-cameras>`:this.sub==="privacy-masks"?o`<system-security-privacy-masks></system-security-privacy-masks>`:this.sub==="public"?o`<system-security-public></system-security-public>`:this.sub==="wiskey"?o`<system-security-wiskey></system-security-wiskey>`:this.sub==="incidents"?o`<sw-page crumbs=${w("הגדרות | אבטחה")} heading=${w("מצב אירוע חי")} subheading=${w("עמוד אחד לאירוע בזמן אמת: צפייה בלבד, ללא פעולה פיזית")}><incident-settings-form data-incident-settings-page></incident-settings-form><incident-procedures-editor></incident-procedures-editor></sw-page>`:this.sub==="shift"?o`<sw-page crumbs=${w("הגדרות | אבטחה")} heading=${w("סיכום ומסירת משמרת")}><shift-settings-page></shift-settings-page></sw-page>`:this.sub==="evidence-links"?o`<sw-page crumbs=${w("הגדרות | אבטחה")} heading=${w("מסירת תיק בקישור")} subheading=${w("קישור זמני ומוגן לתיק חקירה, דרך הממשק הציבורי של האתר. כבוי כברירת מחדל.")}><evidence-links-settings data-evidence-settings-page></evidence-links-settings></sw-page>`:o`<system-security-nvr></system-security-nvr>`}`}};Ue.styles=[Zr,N`
    .tabs {
      padding: 14px var(--sw-page-pad) 0;
    }
    .tabs sw-tabs[data-variant^='underline'] {
      inline-size: 100%;
    }
    .rows {
      display: grid;
    }
    .warn {
      color: var(--sw-warning-text);
    }
  `,bt];tt([R()],Ue.prototype,"sub",2);tt([R()],Ue.prototype,"panelId",2);tt([p()],Ue.prototype,"presenceKnown",2);Ue=tt([M("system-security")],Ue);let nt=class extends I{constructor(){super(...arguments),this.bubbleSkin=new Es(this),this.h=null,this.error=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){if(X())try{this.h=await P("health"),this.error=""}catch(e){this.error=A(e)}}render(){if(!X())return o`<sw-page crumbs=${w("הגדרות | אבטחה")} heading="NVR"><sw-state-panel icon="shield" state="empty" heading=${w("המצב מוצג מול שרת אמיתי")} hint=${w("במצב הדגמה אין NVR לקרוא.")}></sw-state-panel></sw-page>`;if(this.error&&!this.h)return o`<sw-page crumbs=${w("הגדרות | אבטחה")} heading="NVR"><sw-state-panel state="error" heading=${w("מצב ה־NVR לא נטען")} hint=${this.error} actionLabel=${w("נסו שוב")} @action=${()=>void this.load()}></sw-state-panel></sw-page>`;if(!this.h)return o`<sw-page crumbs=${w("הגדרות | אבטחה")} heading="NVR"><sw-state-panel state="loading"></sw-state-panel></sw-page>`;const e=this.h,t=$r()||e.mode==="ha_only",s=[{href:"#/system/setup",label:w("חיבורים והגדרות ה־NVR"),show:Ot("#/system/setup",Ae)},{href:Ks,label:w("הגדרות מצלמות"),show:!t&&Ot(Ks,Ae)},{href:"#/investigate/health",label:w("בריאות מצלמות"),show:!t&&Ot("#/investigate/health",Ae)}].filter(a=>a.show);return o`<sw-page crumbs=${w("הגדרות | אבטחה")} heading="NVR" subheading=${t?w("ללא NVR"):e.nvr_configured?w("מוגדר"):w("לא מוגדר")}>
      <sw-card heading=${w("מצב")} data-security-nvr>
        <div class="rows">
          <div class="row"><span>NVR</span><span class=${t?"":e.nvr_configured?"msg ok":"msg err"}>${t?w("מצב ללא NVR"):e.nvr_configured?w("מוגדר"):w("לא מוגדר")}</span></div>
          ${t?d:o`<div class="row"><span>${w("זרם התראות")}</span><span class=${e.events.ingest.connected?"msg ok":"msg err"}>${e.events.ingest.connected?w("מחובר"):w("מנותק")}</span></div>
                <div class="row"><span>${w("ערוצים שגולו")}</span><span>${e.discovery.cameras}</span></div>
                <div class="row"><span>${w("גילוי אחרון תקין")}</span><span class=${e.discovery.cameras_last_error?"warn":""}>${sc(e.discovery.cameras_last_ok)}</span></div>`}
        </div>
        ${s.length?o`<div class="actions">${s.map(a=>o`<sw-button size="sm" variant="ghost" @click=${()=>window.location.hash=a.href}>${a.label}</sw-button>`)}</div>`:d}
      </sw-card>
      ${Be("system.configure")?o`<standalone-cameras-card></standalone-cameras-card>`:d}
    </sw-page>`}};nt.styles=[Ue.styles,bt];tt([p()],nt.prototype,"h",2);tt([p()],nt.prototype,"error",2);nt=tt([M("system-security-nvr")],nt);const Ac=Object.freeze(Object.defineProperty({__proto__:null,get SystemSecurity(){return Ue},get SystemSecurityNvr(){return nt}},Symbol.toStringTag,{value:"Module"}));export{Lc as a,Mc as b,Ka as c,Ac as d,Tc as g,Nc as i,Ec as l,Pc as p,Cc as s};
