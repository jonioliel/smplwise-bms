import{c as o,A as t,b as l,n as c}from"./index-BnthiMMC.js";import{e as d,h as e}from"./wall-alarm-B_Sfj_JW.js";const m=6e4,w=5e3,u=15e3;function h(a,i,s){return a&&s-i>u?{...a,state:"offline"}:a}class f{constructor(i,s=()=>!0){this.host=i,this.isDisplay=s,this.last=null,this.at=0,this.timer=0,this.turn=0,i.addController(this)}hostConnected(){this.refresh()}hostDisconnected(){this.turn+=1,window.clearTimeout(this.timer)}get now(){return h(this.last,this.at,Date.now())}get ringing(){return this.now?.state==="alarm"}async refresh(){const i=++this.turn;window.clearTimeout(this.timer);let s=m;if(this.isDisplay())try{const r=await d();if(i!==this.turn)return;this.last=r.alarm,this.at=Date.now(),r.poll_s>0&&(s=r.poll_s*1e3)}catch(r){if(i!==this.turn)return;r instanceof o&&(r.status===401||r.status===403||r.status===404)?this.last=null:s=w}else this.last=null;this.host.requestUpdate(),this.timer=window.setTimeout(()=>void this.refresh(),s)}}const n={armed:"lock",partial:"shield",disarmed:"unlock",alarm:"warning",offline:"offline"},b=a=>a?.show!=="chip"?t:l`<span class="al" data-wall-alarm="chip" data-al=${a.state} role="status"><sw-icon name=${n[a.state]}></sw-icon><span class="nm" dir="auto">${a.name||e("noName")}</span><b>${e(a.state)}</b></span>`,g=a=>a?.show!=="bar"?t:l`<div class="albar" data-wall-alarm="bar" data-al=${a.state} role="status"><sw-icon name=${n[a.state]}></sw-icon><span class="alw"><b>${e(a.state)}</b><span class="nm"><bdi>${a.name||e("noName")}</bdi>${a.state==="offline"?l`<span class="unsure"> · ${e("offlineMore")}</span>`:t}</span></span></div>`,x=c`
  .al,
  .albar {
    --u: calc(0.0625rem * var(--s, 1));
    box-sizing: border-box;
    border: calc(2 * var(--u)) solid color-mix(in srgb, var(--t) 70%, transparent);
    background: color-mix(in srgb, var(--t) 30%, var(--sw-video-bg));
    color: var(--sw-on-video);
  }
  [data-al='armed'] {
    --t: var(--sw-alarm-armed);
  }
  [data-al='partial'] {
    --t: var(--sw-alarm-partial);
  }
  [data-al='disarmed'] {
    --t: var(--sw-alarm-disarmed);
  }
  [data-al='alarm'] {
    --t: var(--sw-alarm-ringing-line);
    background: var(--sw-alarm-ringing);
    border-color: var(--t);
  }
  [data-al='offline'] {
    --t: var(--sw-alarm-offline);
    border-style: dashed;
    border-color: var(--t);
    background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--t) 20%, transparent) 0 calc(8 * var(--u)), transparent calc(8 * var(--u)) calc(18 * var(--u))), var(--sw-video-bg);
  }
  .al {
    display: inline-flex;
    align-items: center;
    flex: none;
    gap: calc(8 * var(--u));
    block-size: calc(44 * var(--u));
    max-inline-size: 100%;
    padding: 0 calc(16 * var(--u));
    border-radius: var(--sw-r-pill);
    font-size: calc(17 * var(--u));
    white-space: nowrap;
  }
  .al sw-icon,
  .albar sw-icon {
    flex: none;
    inline-size: calc(20 * var(--u));
    block-size: calc(20 * var(--u));
    color: color-mix(in srgb, var(--t) 60%, white);
  }
  .albar sw-icon {
    inline-size: calc(38 * var(--u));
    block-size: calc(38 * var(--u));
  }
  [data-al='alarm'] sw-icon {
    color: var(--sw-on-video);
  }
  .al b {
    flex: none;
    font-size: calc(19 * var(--u));
    font-weight: var(--sw-fw-bold);
  }
  /* a long name is cut, the word never is */
  .al .nm {
    min-inline-size: 0;
    max-inline-size: 16ch;
    overflow: hidden;
    text-overflow: ellipsis;
    opacity: 0.85;
  }
  .albar {
    display: flex;
    align-items: center;
    gap: calc(16 * var(--u));
    min-inline-size: 0;
    padding: calc(8 * var(--u)) calc(20 * var(--u));
    border-radius: var(--sw-r-lg);
  }
  .alw {
    display: grid;
    min-inline-size: 0;
  }
  .alw b {
    font-size: calc(32 * var(--u));
    font-weight: var(--sw-fw-bold);
    line-height: 1.1;
    white-space: nowrap;
  }
  .alw .nm {
    display: flex;
    min-inline-size: 0;
    font-size: calc(15 * var(--u));
    white-space: pre;
    opacity: 0.9;
  }
  .alw bdi {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .alw .unsure {
    flex: none;
  }
`;export{f as W,b as a,g as b,x as c};
