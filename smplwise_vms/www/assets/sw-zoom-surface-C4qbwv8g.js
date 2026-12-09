import{a as _,cS as v,b as P,j as O,z as y,k as f,ea as x,m as S}from"./index-Doxj_Udg.js";const E=6,m=1,q=1.5,g=1.35,D=2.5,A=60,I=.35,C=340,Y=30,X=5,U=Object.freeze({z:1,tx:0,ty:0}),l=t=>t.z>m+.01;function u(t){return Number.isFinite(t)?Math.min(E,Math.max(m,t)):m}function M(t,i,e){const s=u(t);return{minX:Math.min(0,i-i*s),maxX:0,minY:Math.min(0,e-e*s),maxY:0}}function w(t,i,e){const s=u(t.z),n=M(s,i,e);return{z:s,tx:Math.min(n.maxX,Math.max(n.minX,t.tx)),ty:Math.min(n.maxY,Math.max(n.minY,t.ty))}}function b(t,i,e,s,n,o){const a=u(s),c=i-(i-t.tx)*a/t.z,p=e-(e-t.ty)*a/t.z;return w({z:a,tx:c,ty:p},n,o)}const d=(t,i,e,s)=>b(t,e/2,s/2,i,e,s);function z(t,i,e=I){return t>0?t*e:t<i?i+(t-i)*e:t}function Z(t,i,e,s,n){const o=M(t.z,s,n);return{z:t.z,tx:z(t.tx+i,o.minX),ty:z(t.ty+e,o.minY)}}function B(t,i,e){const s=w(t,i,e),n=s.z;return{left:(0-s.tx)/(i*n)*100,top:(0-s.ty)/(e*n)*100,width:100/n,height:100/n}}function L(t,i,e,s,n){const o=Math.min(1,Math.max(0,i)),a=Math.min(1,Math.max(0,e));return w({z:t.z,tx:-(o*s*t.z-s/2),ty:-(a*n*t.z-n/2)},s,n)}function K(t,i){return u(t*Math.exp(-i*(Math.abs(i)<50?.012:.0022)))}function R(t,i,e,s){if(t==="+"||t==="=")return d(i,i.z*g,e,s);if(t==="-"||t==="_")return d(i,i.z/g,e,s);if(t==="0"||t==="Escape"&&l(i))return d(i,m,e,s);if(t.startsWith("Arrow")&&l(i)){const n=A,o=t==="ArrowLeft"?n:t==="ArrowRight"?-n:0,a=t==="ArrowUp"?n:t==="ArrowDown"?-n:0;return w({z:i.z,tx:i.tx+o,ty:i.ty+a},e,s)}return null}function N(t,i,e,s,n){return b(t,i,e,l(t)?m:D,s,n)}const W=t=>`${u(t).toFixed(1)}×`,j=t=>`translate(${t.tx}px, ${t.ty}px) scale(${t.z})`;var k=Object.defineProperty,G=Object.getOwnPropertyDescriptor,h=(t,i,e,s)=>{for(var n=s>1?void 0:s?G(i,e):i,o=t.length-1,a;o>=0;o--)(a=t[o])&&(n=(s?a(i,e,n):a(n))||n);return s&&n&&k(i,e,n),n};const V=1500,H=500;let r=class extends _{constructor(){super(...arguments),this.thumb=null,this.label="",this.view={...U},this.hint=!1,this.instant=!0,this.grabbing=!1,this.pts=new Map,this.drag=null,this.pinch=null,this.lastTap=0,this.lastPt=[0,0],this.hintTimer=0,this.thumbTimer=0,this.mapDrag=!1,this.hasMapSlot=!1,this.onWheel=t=>{if(!t.ctrlKey&&!t.metaKey){this.hint=!0,window.clearTimeout(this.hintTimer),this.hintTimer=window.setTimeout(()=>this.hint=!1,V);return}t.preventDefault();const[i,e]=this.point(t),[s,n]=this.size();this.apply(b(this.view,i,e,K(this.view.z,t.deltaY),s,n),!1)},this.onDown=t=>{if(!(t.pointerType==="mouse"&&t.button!==0)){try{this.box.setPointerCapture(t.pointerId)}catch{}if(this.pts.set(t.pointerId,[t.clientX,t.clientY]),this.pts.size===2){const[i,e]=[...this.pts.values()];this.pinch={d:Math.hypot(i[0]-e[0],i[1]-e[1])||1,start:{...this.view}},this.drag=null}else this.pts.size===1&&(this.drag={x:t.clientX,y:t.clientY,start:{...this.view},moved:!1})}},this.onMove=t=>{if(!this.pts.has(t.pointerId))return;this.pts.set(t.pointerId,[t.clientX,t.clientY]);const[i,e]=this.size();if(this.pinch&&this.pts.size===2){const[c,p]=[...this.pts.values()],[T,$]=this.point({clientX:(c[0]+p[0])/2,clientY:(c[1]+p[1])/2});this.apply(b(this.view,T,$,this.pinch.start.z*Math.hypot(c[0]-p[0],c[1]-p[1])/this.pinch.d,i,e),!1);return}const s=this.drag;if(!s)return;const n=this.scale(),o=(t.clientX-s.x)/n,a=(t.clientY-s.y)/n;Math.abs(o)+Math.abs(a)>X&&(s.moved=!0),s.moved&&l(s.start)&&(this.grabbing=!0,this.apply(Z(s.start,o,a,i,e),!1))},this.onUp=t=>{if(!this.pts.has(t.pointerId))return;this.pts.delete(t.pointerId),this.grabbing=!1;const[i,e]=this.size();if(this.pinch){this.pts.size<2&&(this.pinch=null,this.drag=null,this.lastTap=0);return}const s=this.drag;if(this.drag=null,!s)return;if(s.moved){this.apply(w(this.view,i,e),!0);return}if(t.type==="pointercancel")return;const n=performance.now(),o=this.point(t);n-this.lastTap<C&&Math.hypot(o[0]-this.lastPt[0],o[1]-this.lastPt[1])<Y?(this.lastTap=0,this.apply(N(this.view,o[0],o[1],i,e),!0)):(this.lastTap=n,this.lastPt=o)},this.onKey=t=>{if(t.altKey||t.ctrlKey||t.metaKey)return;const[i,e]=this.size(),s=R(t.key,this.view,i,e);s&&(t.preventDefault(),t.stopPropagation(),this.apply(s,!1))},this.onMapDown=t=>{t.stopPropagation(),t.preventDefault();try{t.currentTarget.setPointerCapture(t.pointerId)}catch{}this.mapDrag=!0,this.mapGo(t)},this.onMapMove=t=>{this.mapDrag&&this.mapGo(t)},this.onMapUp=()=>{this.mapDrag=!1},this.onMapSlot=t=>{this.hasMapSlot=t.target.assignedElements().length>0,this.requestUpdate()}}connectedCallback(){super.connectedCallback(),this.toggleAttribute("page-rtl",(document.documentElement.getAttribute("dir")||document.dir)==="rtl")}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.hintTimer),this.stopThumb()}firstUpdated(){this.box.addEventListener("wheel",this.onWheel,{passive:!1})}updated(t){(t.has("view")||t.has("thumb"))&&(l(this.view)&&!this.hasMapSlot&&this.thumb?this.startThumb():this.stopThumb())}get level(){return this.view.z}zoomBy(t){const[i,e]=this.size();this.apply(d(this.view,this.view.z*t,i,e),!0)}reset(t=!0){const[i,e]=this.size();this.apply(d(this.view,1,i,e),t)}size(){const t=this.box;return[t?.clientWidth||1,t?.clientHeight||1]}point(t){const i=this.box.getBoundingClientRect(),[e,s]=this.size();return[(t.clientX-i.left)/(i.width||1)*e,(t.clientY-i.top)/(i.height||1)*s]}scale(){return(this.box.getBoundingClientRect().width||1)/(this.box.clientWidth||1)}apply(t,i){const e=this.view.z;this.instant=!i,this.view=t,Math.abs(e-t.z)>1e-6&&this.dispatchEvent(new CustomEvent("zoom-change",{detail:{z:t.z},bubbles:!0,composed:!0}))}mapGo(t){const i=t.currentTarget.getBoundingClientRect(),[e,s]=this.size();this.apply(L(this.view,(t.clientX-i.left)/(i.width||1),(t.clientY-i.top)/(i.height||1),e,s),!1)}startThumb(){this.thumbTimer||(this.drawThumb(),this.thumbTimer=window.setInterval(()=>this.drawThumb(),H))}stopThumb(){window.clearInterval(this.thumbTimer),this.thumbTimer=0}drawThumb(){const t=this.canvas,i=this.thumb;if(!t||!i||document.hidden||!(i instanceof HTMLVideoElement?i.readyState>=2&&i.videoWidth>0:i.complete&&i.naturalWidth>0))return;const s=t.getContext("2d");if(s)try{s.drawImage(i,0,0,t.width,t.height)}catch{}}render(){const t=l(this.view),[i,e]=this.size(),s=B(this.view,i,e),n=`${this.label?`${this.label}. `:""}${v("הגדלה: לחיצה כפולה, Ctrl וגלגלת, או המקשים פלוס ומינוס")}`;return P`<div
        class="box ${t?"zoomed":""} ${this.grabbing?"grabbing":""}"
        tabindex="0"
        role="group"
        aria-label=${n}
        data-zoom-box
        data-zoom=${this.view.z.toFixed(2)}
        @pointerdown=${this.onDown}
        @pointermove=${this.onMove}
        @pointerup=${this.onUp}
        @pointercancel=${this.onUp}
        @keydown=${this.onKey}
      >
        <div class="pic ${this.instant?"instant":""}" style="transform:${j(this.view)}" data-zoom-pic><slot></slot></div>
      </div>
      <div
        class="minimap ${t?"show":""}"
        data-minimap
        aria-hidden="true"
        @pointerdown=${this.onMapDown}
        @pointermove=${this.onMapMove}
        @pointerup=${this.onMapUp}
        @pointercancel=${this.onMapUp}
      >
<div class="face">
          <slot name="map" @slotchange=${this.onMapSlot}><canvas width="160" height="90"></canvas></slot>
          <span class="view" data-minimap-view style="left:${s.left}%;top:${s.top}%;width:${s.width}%;height:${s.height}%"></span>
          <span class="zl">${W(this.view.z)}</span>
        </div>
      </div>
      <div class="zhint ${this.hint?"show":""}" data-zoom-hint aria-hidden=${this.hint?"false":"true"}>${v("להגדלה: Ctrl + גלגלת, או לחיצה כפולה")}</div>`}};r.styles=O`
    :host {
      position: absolute;
      inset: 0;
      display: block;
      overflow: hidden;
      /* video and map geometry are never mirrored by RTL */
      direction: ltr;
    }
    .box {
      position: absolute;
      inset: 0;
      overflow: hidden;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
      outline: none;
    }
    .box:focus-visible {
      box-shadow: inset 0 0 0 var(--sw-focus-w) var(--sw-on-video);
    }
    .box.zoomed {
      cursor: grab;
    }
    .box.zoomed.grabbing {
      cursor: grabbing;
    }
    .pic {
      position: absolute;
      inset: 0;
      transform-origin: 0 0;
      will-change: transform;
      transition: transform 260ms var(--sw-ease-out, cubic-bezier(0.23, 1, 0.32, 1));
    }
    .pic.instant {
      transition: none;
    }
    /* the mini-map: on the picture, at the inline-end bottom corner, only while zoomed (owner decision 1).
       PLAYER-MINIMAP-2600: .minimap is the press area - square, unclipped, with the finger-sized margin of ::before - and .face inside it
       is the drawn, rounded map. The rounded clip used to sit on the press area itself: a press in a corner (outside the 12 px curve)
       fell through to whatever lay under it (the <video>, the demo's time stamp), and the margin was clipped away. */
    .minimap {
      position: absolute;
      inset-block-end: var(--sw-s-2);
      right: var(--sw-s-2);
      inline-size: calc(var(--sw-s-1) * 33);
      aspect-ratio: 16 / 9;
      opacity: 0;
      transform: scale(0.94);
      transform-origin: 100% 100%;
      transition: opacity 180ms ease, transform 180ms var(--sw-ease-out, ease);
      pointer-events: none;
      touch-action: none;
      cursor: pointer;
      z-index: 1;
    }
    :host([page-rtl]) .minimap {
      right: auto;
      left: var(--sw-s-2);
      transform-origin: 0 100%;
    }
    /* the entrance moves only (its own transition has no opacity: the zoom level it holds never fades in); the exit fades */
    .minimap.show {
      opacity: 1;
      transform: none;
      transition: transform 180ms var(--sw-ease-out, ease);
      pointer-events: auto;
    }
    /* a finger-sized area around the small map (a press there goes to the nearest edge) */
    .minimap::before {
      content: '';
      position: absolute;
      inset: calc(-1 * var(--sw-s-1h));
    }
    .minimap .face {
      position: absolute;
      inset: 0;
      border-radius: var(--sw-r-sm);
      overflow: hidden;
      background: var(--sw-video-bg);
      box-shadow: 0 0 0 calc(var(--sw-s-1) * 0.25) color-mix(in srgb, var(--sw-on-video) 55%, transparent), 0 var(--sw-s-1h) var(--sw-s-4) color-mix(in srgb, var(--sw-video-shadow-ink) 50%, transparent);
      pointer-events: none;
    }
    .minimap canvas,
    .minimap ::slotted(*) {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      display: block;
      opacity: 0.72;
      pointer-events: none;
    }
    .minimap .view {
      position: absolute;
      border: calc(var(--sw-s-1) * 0.5) solid var(--sw-on-video);
      border-radius: calc(var(--sw-s-1) * 0.75);
      box-shadow: 0 0 0 calc(var(--sw-s-1) * 249.75) color-mix(in srgb, var(--sw-video-shadow-ink) 38%, transparent);
      pointer-events: none;
    }
    .minimap .zl {
      position: absolute;
      left: calc(var(--sw-s-1) * 1.25);
      top: var(--sw-s-1);
      font-size: calc(var(--sw-s-1) * 2.625);
      font-weight: 700;
      color: var(--sw-on-video);
      text-shadow: 0 calc(var(--sw-s-1) * 0.25) calc(var(--sw-s-1) * 0.5) var(--sw-video-shadow-ink);
      pointer-events: none;
      font-variant-numeric: tabular-nums;
    }
    @media (max-width: 37.4375em) {
      .minimap {
        inline-size: calc(var(--sw-s-1) * 26);
      }
    }
    .zhint {
      position: absolute;
      inset-block-start: 50%;
      left: 50%;
      translate: -50% -50%;
      background: var(--sw-video-scrim-strong);
      color: var(--sw-on-video);
      border-radius: var(--sw-r-pill);
      padding: var(--sw-s-2) var(--sw-s-4);
      font-size: var(--sw-fs-sm);
      font-weight: 600;
      opacity: 0;
      transition: opacity 200ms ease;
      pointer-events: none;
      white-space: nowrap;
      z-index: 1;
    }
    /* the hint text appears at once and fades only on its way out */
    .zhint.show {
      opacity: 1;
      transition: none;
    }
    @media (prefers-reduced-motion: reduce) {
      .pic,
      .minimap,
      .minimap.show,
      .zhint {
        transition: none;
      }
    }
  `;h([y({attribute:!1})],r.prototype,"thumb",2);h([y()],r.prototype,"label",2);h([f()],r.prototype,"view",2);h([f()],r.prototype,"hint",2);h([f()],r.prototype,"instant",2);h([f()],r.prototype,"grabbing",2);h([x(".box")],r.prototype,"box",2);h([x("canvas")],r.prototype,"canvas",2);r=h([S("sw-zoom-surface")],r);const J=Object.freeze(Object.defineProperty({__proto__:null,get SwZoomSurface(){return r}},Symbol.toStringTag,{value:"Module"}));export{q as Z,E as a,l as i,J as s,W as z};
