import{jz as x,jA as C,jB as S,jC as L,jD as z,jE as O,n as T,E as c,o as y,a as M,p as j,jF as A,e as D,dh as R,bS as V,bV as N,A as w,b as d,q as U}from"./index-UZF2dixE.js";const f={all:"still",own:{}},m="sw.wiskey.stations.picture",B=6e4,_=t=>t==="still"||t==="live";function u(t){return t?`${m}.${t}`:m}function F(t){if(!t)return f;try{const e=JSON.parse(t);if(!e||typeof e!="object"||Array.isArray(e))return f;const s=e,i={};if(s.own&&typeof s.own=="object"&&!Array.isArray(s.own))for(const[n,r]of Object.entries(s.own))_(r)&&(i[n]=r);return{all:_(s.all)?s.all:"still",own:i}}catch{return f}}const q=t=>JSON.stringify({all:t.all,own:t.own}),et=(t,e)=>({all:e,own:{}});function st(t,e,s){const i={...t.own};return s===t.all?delete i[e]:i[e]=s,{all:t.all,own:i}}const it=(t,e)=>t.own[e]??t.all;function nt(t){return!t.canLive||t.cameras<=0?{kind:"hidden"}:t.mediaMode==="off"?{kind:"off"}:{kind:"on"}}function W(t,e,s,i){const n=t?.state==="ready"?t.video:null;if(!n||!n.allowed||!n.profiles.length)return null;const o=n.profiles.map(p=>p.id).includes(e)?e:C(n),P=o?n.paths[o]:void 0;if(!o||!P)return null;const I=Object.fromEntries(n.profiles.map(p=>[p.id,p.transports])),v=S(n.transport?.choice??s,o,I,n.transport?.plans?.[o]??null,void 0);return v.blocked?null:{path:P,profile:o,mode:v.mode,plan:v.plan}}function ot(t,e){if(!e.hasCamera)return{button:!1,show:"none",mark:""};const s=e.canLive&&e.mediaMode!=="off"&&e.capsVideo&&e.online&&e.video!==null;return!s||t!=="live"||e.drawer?{button:s,show:"still",mark:""}:e.failedAt&&e.now-e.failedAt<B?{button:s,show:"still",mark:"failed"}:{button:s,show:"live",mark:""}}function Y(t,e){return t&&t.bad===e?"failed":t&&t.ok?"image":"loading"}function J(t,e){return t<L?z(t,null,e):null}function at(t){return t.lock_enabled?{key:"lock_enabled",count:t.lock_count}:{key:t.has_camera||t.camera_entity?"camera_only":"no_lock",count:0}}const b="sw-station-picture";function $(){try{return typeof localStorage>"u"?null:localStorage}catch{return null}}function k(){typeof window<"u"&&window.dispatchEvent(new Event(b))}function K(t){try{return F($()?.getItem(u(t)))}catch{return f}}function rt(t,e){try{const s=$();e.all==="still"&&!Object.keys(e.own).length?s?.removeItem(u(t)):s?.setItem(u(t),q(e))}catch{}E.set(u(t),e),k()}const E=new Map;function lt(t){return E.get(u(t))??K(t)}typeof window<"u"&&window.addEventListener("storage",t=>{t.key&&t.key.startsWith(m)&&(E.delete(t.key),k())});const h=new O,X=3e4,g=new Map;function G(t,e=Date.now()){const s=g.get(t);if(s&&(s.pending||e-s.at<X))return s.pending&&!s.at?void 0:s.media;const i=x(t).then(n=>n).catch(()=>null).then(n=>(g.set(t,{at:Date.now(),media:n,pending:null}),k(),n));return g.set(t,{at:s?.at??0,media:s?.media??null,pending:i}),s?.at?s.media:void 0}class ct{constructor(e,s,i=(n,r)=>{const o=new Image;o.onload=()=>r(!0),o.onerror=()=>r(!1),o.src=n}){this.changed=e,this.url=s,this.probe=i,this.recs={},this.own={},this.timers=new Map,this.live=!0}bust(e,s){return Math.max(s,this.own[e]??0)}phase(e,s){return Y(this.recs[e],this.bust(e,s))}loaded(e,s){const i=this.recs[e];i?.ok===s&&!i.tries||(this.recs={...this.recs,[e]:{ok:s,bad:i&&i.bad>s?i.bad:0,tries:0}},this.clear(e),this.changed())}failed(e,s){const i=this.recs[e];i?.bad!==s&&(this.recs={...this.recs,[e]:{ok:i?.ok??0,bad:s,tries:i?.tries??0}},this.changed(),this.schedule(e))}retryNow(e){this.clear(e),this.try(e)}dispose(){this.live=!1;for(const e of this.timers.values())clearTimeout(e);this.timers.clear()}clear(e){const s=this.timers.get(e);s!==void 0&&clearTimeout(s),this.timers.delete(e)}schedule(e){if(this.timers.has(e))return;const s=J(this.recs[e]?.tries??0,e);s!==null&&this.timers.set(e,setTimeout(()=>this.try(e),s))}try(e){if(this.timers.delete(e),!this.live)return;const s=this.recs[e],i=Math.max(Date.now(),(s?.bad??0)+1,(s?.ok??0)+1,(this.own[e]??0)+1);this.recs={...this.recs,[e]:{ok:s?.ok??0,bad:s?.bad??0,tries:(s?.tries??0)+1}},this.probe(this.url(e,i),n=>{this.live&&(n?(this.own={...this.own,[e]:i},this.loaded(e,i)):this.schedule(e))})}}var H=Object.defineProperty,Q=Object.getOwnPropertyDescriptor,l=(t,e,s,i)=>{for(var n=i>1?void 0:i?Q(e,s):e,r=t.length-1,o;r>=0;r--)(o=t[r])&&(n=(i?o(e,s,n):o(n))||n);return i&&n&&H(e,s,n),n};let Z=0,a=class extends M{constructor(){super(...arguments),this.stationId="",this.stationName="",this.poster="",this.on=!1,this.button=!1,this.mode="still",this.mark="",this.corner="start",this.granted=!1,this.playing=!1,this.settings=null,this.budgetId=`sp-${++Z}`,this.inView=!1,this.phase="still",this.onSlot=t=>{this.granted=t,t||(this.playing=!1)},this.onPicture=()=>this.requestUpdate(),this.report=()=>{this.isConnected&&h.setVisible(this.budgetId,this.on&&this.inView&&!document.hidden)},this.onStatus=t=>{t.stopPropagation();const e=t.detail;if(e?.code==="remote_live_cap"){h.refuse(this.budgetId);return}e?.status==="playing"?this.playing=!0:e?.status==="error"&&(this.playing=!1,this.dispatchEvent(new CustomEvent("picture-failed",{detail:{stationId:this.stationId},bubbles:!0,composed:!0})))},this.toggle=t=>{t.preventDefault(),t.stopPropagation(),this.dispatchEvent(new CustomEvent("picture-toggle",{detail:{stationId:this.stationId,mode:this.mode==="live"?"still":"live"},bubbles:!0,composed:!0}))}}connectedCallback(){super.connectedCallback(),h.register(this.budgetId,this.onSlot),document.addEventListener("visibilitychange",this.report),window.addEventListener(b,this.onPicture),j().then(t=>{this.settings=t,h.setCap(A(t))}).catch(()=>{})}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener("visibilitychange",this.report),window.removeEventListener(b,this.onPicture),this.io?.disconnect(),this.io=void 0,h.unregister(this.budgetId)}firstUpdated(){if(typeof IntersectionObserver>"u"){this.inView=!0,this.report();return}this.io=new IntersectionObserver(t=>{for(const e of t)this.inView=e.isIntersecting;this.report()}),this.io.observe(this)}updated(t){this.dataset.picture!==this.phase&&(this.dataset.picture=this.phase),(t.has("on")||t.has("stationId"))&&(this.on||(this.playing=!1),this.report())}video(){if(!this.on||!this.stationId)return;const t=G(this.stationId);return t===void 0?void 0:W(t,R(this.settings),D(this.settings))}render(){const t=V().picture,e=this.video(),s=this.on&&this.granted&&!!e;this.phase=s?this.playing?"playing":"connecting":this.mark?"failed":this.on?"waiting":"still";const i=this.mode==="live",n=N(i?t.showStill:t.showLive,{name:this.stationName});return d`${s?d`<sw-camera-tile
            data-picture-live
            tabindex="-1"
            role="presentation"
            aria-hidden="true"
            dark
            noDemo
            noLabel
            fit="cover"
            state="live"
            live
            .livePath=${e.path}
            profile=${e.profile}
            transport=${e.mode}
            poster=${this.poster}
            @player-status=${this.onStatus}
          ></sw-camera-tile>`:w}
      ${this.on?d`<span class="tag" data-picture-tag=${s&&this.playing?"live":"connecting"} role="status"><span class="dot" aria-hidden="true"></span>${s&&this.playing?t.liveTag:t.connecting}</span>`:this.mark==="failed"?d`<span class="tag" data-picture-tag="failed" role="status"><sw-icon name="warning" size=${12}></sw-icon>${t.failed}</span>`:w}
      ${this.button?d`<button type="button" class="key" data-picture-toggle=${this.stationId} aria-pressed=${i?"true":"false"} aria-label=${`${t.live} · ${this.stationName}`} title=${n} @click=${this.toggle} @keydown=${r=>r.stopPropagation()}>
            <sw-icon name="live" size=${16}></sw-icon>
          </button>`:w}`}};a.styles=T`
    /* no stacking context of its own: the picture lies with the card's still (under the card's name and its cover button, which
       let it show through), the key rises over the card's cover button so a press on it is its own */
    :host {
      position: absolute;
      inset: 0;
      display: block;
      pointer-events: none;
    }
    sw-camera-tile {
      position: absolute;
      z-index: 1;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      aspect-ratio: auto;
      border-radius: 0;
      box-shadow: none;
      pointer-events: none;
      /* the card's own still stays in view until the first frame (the tag says "מתחבר"), then the live picture fades in over it */
      opacity: 0;
      transition: opacity var(--sw-t-med, 240ms) var(--sw-ease-out);
    }
    :host([data-picture='playing']) sw-camera-tile {
      opacity: 1;
    }
    .tag {
      position: absolute;
      z-index: 2;
      inset-block-start: 10px;
      inset-inline-start: 10px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 2px 7px;
      border-radius: var(--sw-r-2xs);
      background: var(--sw-video-scrim);
      color: var(--sw-on-video);
      font-size: var(--sw-fs-2xs);
      font-weight: var(--sw-fw-semibold);
      line-height: 1.5;
      white-space: nowrap;
    }
    :host([corner='end']) .tag {
      inset-inline-start: auto;
      inset-inline-end: var(--sw-s-2);
      inset-block-start: var(--sw-s-2);
    }
    .tag .dot {
      inline-size: var(--sw-s-1h);
      block-size: var(--sw-s-1h);
      border-radius: 50%;
      background: var(--sw-on-video-2);
    }
    .tag[data-picture-tag='live'] .dot {
      background: var(--sw-danger);
      animation: sp-pulse 1.6s ease-in-out infinite;
    }
    .tag[data-picture-tag='failed'] {
      background: var(--sw-video-scrim-strong);
    }
    .tag sw-icon {
      color: var(--sw-warning);
    }
    @keyframes sp-pulse {
      50% {
        opacity: 0.35;
      }
    }
    /* the card's own key: a round glass key in the bottom end corner of the picture, 32 px (44 px under a finger) */
    .key {
      position: absolute;
      z-index: 3;
      inset-block-end: var(--sw-s-2);
      inset-inline-end: var(--sw-s-2);
      display: grid;
      place-items: center;
      inline-size: var(--sw-s-8);
      block-size: var(--sw-s-8);
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: var(--sw-video-scrim-strong);
      color: var(--sw-on-video);
      cursor: pointer;
      pointer-events: auto;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
      transition: background var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    .key::after {
      content: '';
      position: absolute;
      inset: calc(-1 * var(--sw-s-1h));
    }
    .key[aria-pressed='true'] {
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    @media (hover: hover) and (pointer: fine) {
      .key:hover {
        background: var(--sw-video-scrim);
        box-shadow: inset 0 0 0 1px var(--sw-on-video-2);
      }
      .key[aria-pressed='true']:hover {
        background: var(--sw-accent);
      }
    }
    .key:active {
      transform: scale(var(--sw-press-scale, 0.96));
    }
    .key:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    @media (pointer: coarse) {
      .key {
        inline-size: calc(var(--sw-s-8) + var(--sw-s-1));
        block-size: calc(var(--sw-s-8) + var(--sw-s-1));
      }
      .key::after {
        inset: calc(-1 * var(--sw-s-1));
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .tag[data-picture-tag='live'] .dot {
        animation: none;
      }
      .key,
      sw-camera-tile {
        transition: none;
      }
      .key:active {
        transform: none;
      }
    }
  `;l([c()],a.prototype,"stationId",2);l([c()],a.prototype,"stationName",2);l([c()],a.prototype,"poster",2);l([c({type:Boolean})],a.prototype,"on",2);l([c({type:Boolean})],a.prototype,"button",2);l([c()],a.prototype,"mode",2);l([c()],a.prototype,"mark",2);l([c({reflect:!0})],a.prototype,"corner",2);l([y()],a.prototype,"granted",2);l([y()],a.prototype,"playing",2);l([y()],a.prototype,"settings",2);a=l([U("wk-station-picture")],a);export{B as L,b as P,ct as S,st as a,G as b,lt as c,ot as d,et as e,nt as g,at as l,it as p,rt as s,W as v};
