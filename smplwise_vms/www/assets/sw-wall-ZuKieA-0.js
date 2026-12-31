const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as ea}from"./sw-logo-art-PLtEZJxU.js";import{a as ta,e as M,r as sa,w as ia,v as na,p as ra,A as o,b as i,c as E,l as W,d as g,t as l,h as la,f as oa,u as I,g as da,s as ca,j as ha,k as pa,m as wa,n as ma,o as w,q as va}from"./index-CW9WyD-c.js";import{D as fa}from"./wall-shortage-DFhXE5pg.js";import{a as ua,g as ga,b as ba,w as ka,c as xa,d as $a,f as ya}from"./wall-alarm-DKdqS89D.js";import{h as U,r as za,s as F,f as Sa,n as R,a as _a,c as Aa,w as Ta,i as Da,b as B,d as La,e as Oa,p as H,g as j,j as Ca,l as Pa,t as Ma,k as Ea}from"./wall-logic-8LAADu1o.js";import{p as Wa,v as N,s as Ia,h as Ua,d as Fa,m as Ra,c as q,a as Ba}from"./screen-overlay-0pGzIZOP.js";import{P as Ha}from"./page-look-BBA97NIS.js";import{W as ja,a as J,b as Na,c as qa}from"./alarm-state-DTaEoSMu.js";import"./wall-paging-DJDGWMHq.js";var Ja=Object.defineProperty,Ka=Object.getOwnPropertyDescriptor,h=(a,e,t,s)=>{for(var n=s>1?void 0:s?Ka(e,t):e,p=a.length-1,d;p>=0;p--)(d=a[p])&&(n=(s?d(e,t,n):d(n))||n);return s&&n&&Ja(e,t,n),n};const K=[2,4,8,15,30,60,120,300],Va=3,Ya=30;let c=class extends ta{constructor(){super(...arguments),this.pageLook=new Ha(this),this.alarm=new ja(this),this.phase="loading",this.data=null,this.states=[],this.healthOk=null,this.newBuild=!1,this.now=Date.now(),this.vw=window.innerWidth,this.vh=window.innerHeight,this.panel=!1,this.chipUpdated=!1,this.touchedAt=Date.now(),this.wakeUntil=0,this.tick=0,this.alerts=[],this.announcement=null,this.annClosed="",this.annTimer=0,this.annSeen={id:"",at:0},this.tap=0,this.resolved=[],this.holdStart=null,this.frameIdx=0,this.photos=[],this.order=[],this.frameSwitchAt=0,this.frameListFor="",this.activityAt=Date.now(),this.shownAt=new Map,this.seenUntil=new Map,this.holdTimer=0,this.settings=null,this.ws=null,this.downSince=null,this.timer=0,this.retry=0,this.longPress=0,this.panelTimer=0,this.updatedTimer=0,this.lastStates=0,this.lastHealth=0,this.ok=new Map,this.drop=new Map,this.epoch=new Map,this.tries=new Map,this.nextTry=new Map,this.asking=new Set,this.played=new Map,this.recent=new Set,this.offline=new Set,this.planLoaded=!1,this.shed=new fa(this,{name:"wall display",transport:()=>M(this.settings)}),this.env=sa(),this.movedAt=Date.now(),this.onMove=a=>{a.pointerType==="mouse"&&(this.movedAt=Date.now(),this.hasAttribute("data-cursor-idle")&&this.removeAttribute("data-cursor-idle"))},this.onResize=()=>{this.vw=window.innerWidth,this.vh=window.innerHeight},this.onTouch=()=>{this.touchedAt=Date.now(),this.activityAt=this.touchedAt,this.data?.config.schedule.wake_on_touch&&(this.wakeUntil=Date.now()+10*6e4)},this.holdBegin=a=>{this.holdStart=Date.now(),window.clearInterval(this.holdTimer),this.holdTimer=window.setInterval(()=>{this.holdStart!==null&&(this.now=Date.now(),U(this.holdStart,this.now)>=1&&(this.holdEnd(),ua(a.id).then(()=>this.alerts=this.alerts.filter(e=>e.id!==a.id)).catch(()=>{})))},80)},this.holdEnd=()=>{this.holdStart=null,window.clearInterval(this.holdTimer)},this.lastEmit="",this.pressStart=()=>{window.clearTimeout(this.longPress),this.longPress=window.setTimeout(()=>{this.panel=!0,window.clearTimeout(this.panelTimer),this.panelTimer=window.setTimeout(()=>this.panel=!1,1e4)},1200)},this.pressEnd=()=>window.clearTimeout(this.longPress),this.taken=!1}connectedCallback(){super.connectedCallback(),window.addEventListener("resize",this.onResize),window.addEventListener("orientationchange",this.onResize),this.addEventListener("pointerdown",this.onTouch),window.addEventListener("pointermove",this.onMove),this.stopDevice=ia(a=>this.env=a),this.timer=window.setInterval(()=>this.onTick(),1e3),this.stopVideoWatch=na.subscribe(a=>{a||this.again(this.lostIds())}),ra().then(a=>this.settings=a).catch(()=>{}),this.load(),this.pollAnnouncement()}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("resize",this.onResize),window.removeEventListener("orientationchange",this.onResize),this.removeEventListener("pointerdown",this.onTouch),window.removeEventListener("pointermove",this.onMove),this.stopDevice?.(),this.stopVideoWatch?.(),window.clearInterval(this.timer),window.clearTimeout(this.retry),window.clearTimeout(this.longPress),window.clearTimeout(this.panelTimer),window.clearTimeout(this.updatedTimer),window.clearInterval(this.holdTimer),window.clearTimeout(this.annTimer),this.closeSocket()}async pollAnnouncement(){let a=6e4;try{const e=await ga();this.announcement=e.announcement,this.annCloseS=e.critical_close_s,e.announcement&&e.announcement.id!==this.annSeen.id&&(this.annSeen={id:e.announcement.id,at:Date.now()}),a=Wa(e.poll_s,6e4)}catch{}window.clearTimeout(this.annTimer),this.annTimer=window.setTimeout(()=>void this.pollAnnouncement(),a)}renderAnnouncement(a=!1){const e=this.announcement;return!e||!N(e,this.now,this.annClosed)||a&&!e.critical?o:i`<div class="announce" data-wall-announcement=${e.id} data-critical=${e.critical?"1":"0"} role="alert">
      <div class="ann-in" data-size=${Ia(e)}>
        <span class="ann-tag">${Ua(e,"he")}</span>
        <div class="ann-body">${e.texts.map(t=>i`<p class="ann-t" lang=${t.language} dir=${Fa(t.language)} data-machine=${t.machine?"1":o}>${t.text}${t.machine?i`<span class="ann-mt">${Ra(t.language)}</span>`:o}</p>`)}</div>
      </div>
      ${(()=>{const t=q(e,this.annSeen.id===e.id?this.annSeen.at:this.now,this.now,this.annCloseS);return i`<button class="ann-close" type="button" data-wall-announcement-close data-close-wait=${Math.ceil(t/1e3)} ?disabled=${t>0} aria-label=${Ba("he")}
          @click=${()=>{q(e,this.annSeen.at,Date.now(),this.annCloseS)===0&&(this.annClosed=e.id)}}>${t>0?i`<span class="ann-wait" aria-hidden="true">${Math.ceil(t/1e3)}</span>`:i`<sw-icon name="close"></sw-icon>`}</button>`})()}
    </div>`}async load(){try{const a=await ba(),e=!this.data;this.data=a,this.setAlerts(a.alerts??[]),this.loadFrame(),this.phase="ready",this.serverBack(),e||(this.flashUpdated(),this.alarm.refresh()),this.openSocket(),this.refreshStates(!0)}catch(a){if(a instanceof E&&a.status===401){this.phase="removed";return}if(a instanceof E&&a.status===403){a.body.code==="wall_user_remote_not_allowed"?this.phase="remote-refused":W();return}this.downSince??=Date.now(),this.data||(this.phase="no-connection"),this.scheduleRetry()}}serverBack(){this.downSince&&this.again(this.lostIds()),this.downSince=null}scheduleRetry(){window.clearTimeout(this.retry),this.retry=window.setTimeout(()=>void this.load(),za(this.downSince?Date.now()-this.downSince:0))}openSocket(){if(!(this.ws&&this.ws.readyState<=1))try{const a=new WebSocket(ka());this.ws=a,a.onopen=()=>a.send(JSON.stringify({type:"hello",payload:{class:g(this.env),screen:`${this.env.screenWidth}x${this.env.screenHeight}`}})),a.onmessage=e=>{try{const t=JSON.parse(String(e.data));t.type==="config"&&t.payload?.version!==this.data?.version?this.load():t.type==="alerts"?this.setAlerts(t.payload?.alerts??[]):t.type==="disabled"?W():t.type==="revoked"?this.phase="removed":t.type==="hello"&&this.serverBack()}catch{}},a.onclose=e=>{if(this.ws=null,e.code===4401&&this.phase==="ready"){this.load();return}this.downSince??=Date.now(),this.scheduleRetry()}}catch{this.downSince??=Date.now()}}closeSocket(){const a=this.ws;this.ws=null,a&&(a.onclose=null,a.close())}flashUpdated(){this.chipUpdated=!0,window.clearTimeout(this.updatedTimer),this.updatedTimer=window.setTimeout(()=>this.chipUpdated=!1,3e3)}setAlerts(a){const e=Date.now(),t=new Set(a.map(s=>s.id));for(const s of this.alerts)!t.has(s.id)&&s.severity!=="info"&&(this.resolved=[...this.resolved.filter(n=>n.id!==s.id),{id:s.id,text:`${l("נסגר")} · ${s.place||s.title}`,until:e+5e3}]);for(const s of a)this.shownAt.has(s.id)||this.shownAt.set(s.id,e);for(const s of[...this.shownAt.keys()])t.has(s)||(this.shownAt.delete(s),this.seenUntil.delete(s));this.alerts=a}alertsOn(){return this.data?.config.alerts.enabled?this.alerts:[]}markSeen(a){this.seenUntil.set(a.id,Date.now()+(this.data?.config.alerts.takeover_timeout_s??120)*1e3),this.requestUpdate()}async loadFrame(){const a=this.data?.config.frame,e=a&&a.enabled&&a.folder?`${a.folder}:${this.data?.version}`:"";if(e!==this.frameListFor){if(this.frameListFor=e,!e){this.photos=[];return}try{this.photos=(await xa()).photos,this.order=F(this.photos.length),this.frameIdx=0,this.frameSwitchAt=Date.now()}catch{this.photos=[],this.frameListFor=""}}}frameOn(){const a=this.data;return a?Sa({enabled:a.config.frame.enabled,photos:this.photos.length,idleMin:a.config.frame.idle_min,lastActivityMs:this.activityAt,nowMs:this.now,asleep:!this.awake(),attention:R(this.alertsOn())||this.alarm.ringing}):!1}async refreshStates(a=!1){const e=this.data?.config.state_entities??[],t=Date.now();if(e.length&&(a||t-this.lastStates>3e4)){this.lastStates=t;try{this.states=(await $a(e)).states}catch{}}if(a||t-this.lastHealth>6e4){this.lastHealth=t;try{const s=await la();this.healthOk=s.status==="ok",_a(s.version,"2.87.0")&&(this.newBuild=!0)}catch{this.healthOk=null}await this.lookForLost()}}lostIds(){const a=this.data?.config.offline.show_last_frame_s??60;return[...this.ok.keys()].filter(e=>this.healthOf(e,a)==="lost")}again(a){for(const e of a)this.tries.delete(e),this.nextTry.delete(e)}async lookForLost(){const a=this.lostIds();if(a.length)try{const e=new Map((await oa()).cameras.map(t=>[t.id,t.status]));for(const t of a)e.get(t)!=="online"?this.offline.add(t):this.offline.delete(t)&&this.again([t])}catch{}}back(a){for(const e of[this.drop,this.tries,this.nextTry,this.played,this.recent,this.offline])e.delete(a)}onTick(){if(this.now=Date.now(),this.tick+=1,this.toggleAttribute("data-cursor-idle",Aa(g(this.env),this.movedAt,this.now)),this.phase!=="ready"||!this.data)return;const a=this.data.config;for(const[t,s]of this.ok){if(s){const p=this.played.get(t);if(p===void 0)continue;p+1>=Ya?this.back(t):this.played.set(t,p+1);continue}const n=this.nextTry.get(t)??0;if(this.now>=n){const p=Math.min(this.tries.get(t)??0,this.healthOf(t,a.offline.show_last_frame_s)==="lost"?K.length-1:Va);this.epoch.set(t,(this.epoch.get(t)??0)+1),this.asking.add(t),this.tries.set(t,p+1),this.nextTry.set(t,this.now+K[p]*1e3)}}this.refreshStates(),(R(this.alertsOn())||this.alarm.ringing)&&(this.activityAt=this.now),this.resolved.length&&(this.resolved=this.resolved.filter(t=>t.until>this.now)),this.photos.length&&this.frameOn()&&this.now-this.frameSwitchAt>=a.frame.interval_s*1e3&&(this.frameSwitchAt=this.now,this.frameIdx+1>=this.order.length?(this.order=F(this.photos.length,Math.random,this.order[this.order.length-1]),this.frameIdx=0):this.frameIdx+=1),a.schedule.windows.length&&this.emitSleepState(!this.awake())}emitSleepState(a){const e=a?"sleep":"wake";if(e!==this.lastEmit){this.lastEmit=e,document.title=a?"SmplWise Arx - sleep":"SmplWise Arx";try{window.parent.postMessage({type:"arx-wall",state:e},"*")}catch{}}}awake(){return!this.data||this.now<this.wakeUntil||this.alarm.ringing||Ta(this.alertsOn(),this.data.config.schedule.wake_on_alert_severity)?!0:Da(this.data.config.schedule.windows,this.data.zone,new Date(this.now))}onPlayer(a,e){const t=e.detail?.status;t==="playing"?(this.asking.delete(a),this.lostIds().includes(a)&&this.recent.add(a),this.ok.set(a,!0)):(t==="error"||t==="ended")&&(this.asking.delete(a),this.drop.has(a)||this.drop.set(a,Date.now()),this.played.set(a,0),this.ok.set(a,!1)),this.requestUpdate()}clockParts(){const a=this.data?.zone||"Asia/Jerusalem",e=new Date(this.now);try{return{time:da(e,{timeZone:a}),date:new Intl.DateTimeFormat(I(),{timeZone:a,weekday:"long",day:"numeric",month:"long"}).format(e)}}catch{return{time:e.toTimeString().slice(0,5),date:""}}}hhmmss(a){return new Date(a).toTimeString().slice(0,8)}render(){this.taken=!1;const a=this.renderDisplay();return i`${a}${this.phase==="ready"&&this.awake()&&B(this.downSince,this.now)!=="clock"?i`<sw-incoming-call screen .held=${this.taken}></sw-incoming-call>`:o}`}dimmed({burn_in:a}){return!this.taken&&!this.alarm.ringing&&a.dim_after_min>0&&this.now-this.touchedAt>=a.dim_after_min*6e4}renderDisplay(){const a=La(g(this.env),this.env.screenWidth,this.env.screenHeight,this.vw,this.vh),e=`--s:${a}`;if(this.phase==="loading")return i`<div class="center" data-wall-state="loading" style=${e}><span class="mark" data-tone="live"><sw-icon name="camera" size="28"></sw-icon></span><p>${l("טוען…")}</p></div>`;if(this.phase==="no-connection")return i`<div class="center" data-wall-state="no-connection" style=${e}><span class="mark" data-tone="danger"><sw-icon name="warning" size="28"></sw-icon></span><h1>${l("אין חיבור לשרת")}</h1><p>${l("מנסה שוב אוטומטית")}</p></div>`;if(this.phase==="removed")return i`<div class="center" data-wall-state="access-removed" style=${e}><span class="mark"><sw-icon name="lock" size="28"></sw-icon></span><h1>${l("הגישה למסך הזה הוסרה")}</h1><p>${l("יש להתחבר מחדש עם משתמש מסך קיר")}</p></div>`;if(this.phase==="remote-refused")return i`<div class="center" data-wall-state="remote-refused" style=${e}><span class="mark"><sw-icon name="lock" size="28"></sw-icon></span><h1>${l("המסך הזה אינו מורשה להתחבר מרחוק")}</h1><p>${l("יש להתחבר מהרשת המקומית, או לאפשר גישה מרחוק בהגדרות מסכי קיר")}</p></div>`;const t=this.data;if(!t)return o;const s=t.config;this.setAttribute("data-wall-theme",s.theme==="light"?"light":"dark");const n=this.clockParts();if(!this.awake()){const[r,v]=[10+this.now/6e4%60*1.3,15+this.now/9e4%60*1.2];return i`<div class="wall sleep" data-wall-state="sleep" style=${`${e};display:block`}><div class="bigclock" style=${`inset-inline-start:${r}%;inset-block-start:${v}%`}>${n.time}${n.date?i`<small>${n.date}</small>`:o}</div>${this.renderAnnouncement(!0)}</div>`}const d=Oa({layout:s.layout,grid:s.grid,cameras:t.cameras.length,viewportW:this.vw,viewportH:this.vh,showMap:s.show_map,rotateS:s.rotate_s}),f=d.rotateS>0?Math.floor(this.now/(d.rotateS*1e3))%d.pages:0,u=s.burn_in.shuffle_h>0&&t.cameras.length>1&&d.preset!=="single"?Math.floor(this.now/(s.burn_in.shuffle_h*36e5)):0,z=H(t.cameras,f,d.perPage,u),[V,Y]=j(this.now,s.burn_in.shift),S=B(this.downSince,this.now);if(S==="clock"){const[r,v]=[20+this.now/6e4%60*.6,20+this.now/9e4%60*.7];return i`<div class="wall sleep" data-wall-state="server-offline-clock" style=${`${e};display:block`}><div class="bigclock" style=${`inset-inline-start:${r}%;inset-block-start:${v}%;opacity:.5`}>${n.time}${n.date?i`<small>${n.date}</small>`:o}</div><div class="banner" style="position:absolute;inset-block-end:var(--pad);inset-inline-start:var(--pad)">${l("אין חיבור למערכת · מנסה שוב")}</div></div>`}const x=M(this.settings),m=Ca(this.alertsOn(),this.shownAt,this.seenUntil,this.now,s.alerts.takeover_timeout_s,this.tap);this.taken=m.takeover.length>0||!!this.announcement?.critical&&N(this.announcement,this.now,this.annClosed);const _=this.dimmed(s),A=m.chips.filter(r=>r.severity!=="info"),T=[...this.resolved.map(r=>i`<span class="chip" data-wall-resolved>${r.text}</span>`),...m.chips.filter(r=>r.severity==="info").map(r=>i`<span class="chip" data-wall-info-chip><i></i>${r.title}${r.place?` · ${r.place}`:""}</span>`),...A.length?[i`<span class="chip" data-tone="danger" data-wall-alert-chip><i></i>${l("התראות · {n}",{n:A.length})}</span>`]:[]];if(this.frameOn()&&this.photos.length)return this.renderFrame(t,n,a,T);const Z=T.concat(s.strip.includes("health")?[this.healthChip()]:[]).concat(this.states.map(r=>i`<span class="chip" data-chip=${r.id}>${r.name} <b>${r.state??""}${r.unit?` ${r.unit}`:""}</b></span>`)),D=z.slice(m.tile?1:0),b=[...m.takeover.length?[this.alertCam(m.takeover[0],"takeover")]:[],...m.tile?[this.alertCam(m.tile,"alert")]:[]].filter(r=>r!==""),$=r=>this.healthOf(r,s.offline.show_last_frame_s)==="lost",G=new Set([m.takeover[0],m.tile].map(r=>r?.camera_id).filter(r=>!!r)),y=Pa(D.map(r=>r.id),this.alertsOn(),G,$,r=>this.recent.has(r)),X=Math.max(...Array.from({length:d.pages},(r,v)=>H(t.cameras,v,d.perPage,u).filter(aa=>!$(aa.id)).length)),L=this.shed.show({layout:`${d.preset}:${d.cols}x${d.rows}`,page:`${f}:${u}`,all:[...t.cameras.map(r=>r.id),...b],keep:b,order:y,largest:X}),O=this.shed.level(b.length+y.length),C=Ea(d.preset),P=S==="banner"?i`<span class="banner" data-wall-banner>${l("אין חיבור למערכת · מנסה שוב")}</span>`:Z,k=this.alarm.now,Q=i`<div class="strip" data-wall-strip>
      <span class="place" data-wall-title>${t.title}</span>
      ${s.strip.includes("clock")?i`<span class="clock" data-wall-clock @pointerdown=${this.pressStart} @pointerup=${this.pressEnd} @pointerleave=${this.pressEnd} @pointercancel=${this.pressEnd}>${n.time}${s.strip.includes("date")&&n.date?i`<span class="date">${n.date}</span>`:o}</span>`:i`<span style="margin-inline:auto"></span>`}
      ${C==="strip"?i`<span class="chips">${J(k)}${P}</span>`:o}
    </div>`;return i`<div class=${`wall ${_?"dim":""}`} data-wall-state="base" ?data-alarm-bar=${k?.show==="bar"} data-preset=${d.preset} ?data-map=${d.map} ?data-lean=${this.shed.state.lean} data-decode=${O||o} data-wall-class=${g(this.env)} style=${`${e};--cols:${d.cols};--rows:${d.rows};transform:translate(${V}px,${Y}px);opacity:${_?s.burn_in.dim_to:1}`}>
      ${Q}
      ${z.length||m.tile?i`<div class="grid" data-wall-grid>${m.tile?this.renderAlertTile(m.tile,m.more,s,x):o}${D.map(r=>L.has(r.id)||$(r.id)?this.renderTile(r,x,s.offline.show_last_frame_s):this.renderStill(r))}${d.pages>1?i`<div class="dots" data-wall-dots>${Array.from({length:d.pages},(r,v)=>i`<i ?data-on=${v===f}></i>`)}</div>`:o}</div>`:i`<div class="empty" data-wall-state="no-cameras">${l("לא הוגדרו מצלמות למסך הזה")}</div>`}
      ${d.map?this.renderMapPane():o}
      ${C==="band"?i`<div class="band" data-wall-band>${J(k)}${P}</div>`:o}
      ${Na(k)}
      ${m.takeover.length?this.renderTakeover(m.takeover,t,n,x):o}
      ${this.renderAnnouncement()}
      ${this.panel?this.renderPanel(t,O,L.size,b.length+y.length):o}
      ${this.chipUpdated?i`<span class="chip updated" data-wall-updated>${l("ההגדרות עודכנו")}</span>`:this.newBuild?i`<button type="button" class="chip updated newbuild" data-wall-new-build @click=${()=>location.reload()}>${l("גרסה חדשה של Arx זמינה")} · ${l("רענון")}</button>`:o}
    </div>`}ago(a){const e=Math.max(0,Math.round((this.now-new Date(a.first_at).getTime())/6e4)),t=new Date(a.last_at);let s="";try{s=new Intl.DateTimeFormat(I(),{timeZone:this.data?.zone||"Asia/Jerusalem",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(t)}catch{s=t.toTimeString().slice(0,5)}return`${e<1?l("עכשיו"):l("{n} דקות",{n:e})} · ${s}`}alertCam(a,e){return a.camera_id&&this.data?.cameras.some(t=>t.id===a.camera_id)?`${e}:${a.camera_id}`:""}alertCamera(a,e,t){const s=a.camera_id?this.data?.cameras.find(n=>n.id===a.camera_id):void 0;return s?i`<sw-camera-tile dark noDemo data-cam=${this.alertCam(a,t)} ?lean=${this.shed.state.lean} @player-status=${this.shed.onPlayerStatus} @player-decode=${this.shed.onPlayerDecode} name=${s.name} state="live" live cameraId=${s.id} profile="sub" autoProfile transport=${e}></sw-camera-tile>`:o}alertButtons(a,e){const t=U(this.holdStart,this.now);return i`<button class="btn" data-wall-seen=${a.id} @click=${()=>this.markSeen(a)}><sw-icon name="eye"></sw-icon><span>${l("ראיתי")}</span></button>
      ${e?i`<button class="btn" data-hold data-wall-ack=${a.id} style=${`--hold:${t}`} @pointerdown=${()=>this.holdBegin(a)} @pointerup=${this.holdEnd} @pointerleave=${this.holdEnd} @pointercancel=${this.holdEnd}><sw-icon name="check"></sw-icon><span>${l("אישור · החזק")}</span></button>`:i`<span class="note" data-wall-ack-off><sw-icon name="lock" size="14"></sw-icon> ${l("אישור מהמסך הזה לא מופעל")}</span>`}`}renderAlertTile(a,e,t,s){return i`<div class="atile" data-wall-alert-tile=${a.id} data-severity=${a.severity}>
      <div class="head"><span class="icon"><sw-icon name="warning"></sw-icon></span><div><b data-wall-alert-title>${a.title}${a.place?` · ${a.place}`:""}</b><span class="sub">${this.ago(a)}${a.count>1?` · ×${a.count}`:""}</span></div>
        ${e>0?i`<span class="more" data-wall-alert-more @click=${()=>this.tap++}>+${e}</span>`:o}</div>
      <div class="media">${this.alertCamera(a,s,"alert")}</div>
      <div class="foot">${this.alertButtons(a,t.alerts.ack_allowed)}</div>
    </div>`}renderTakeover(a,e,t,s){const n=a[0];return i`<div class="takeover" data-wall-state="takeover" data-wall-takeover=${n.id}>
      <div class="strip"><span class="place"><sw-icon name="warning"></sw-icon> ${l("התראה קריטית")} · ${e.title}</span><span class="clock">${t.time}</span>${a.length>1?i`<span class="chips"><span class="chip" data-tone="danger" data-wall-takeover-count>${l("{n} התראות",{n:a.length})}</span></span>`:o}</div>
      <div class="media">${this.alertCamera(n,s,"takeover")}
        <div class="titles"><span class="icon"><sw-icon name="warning"></sw-icon></span><div><b data-wall-alert-title>${n.title}</b><span class="sub">${n.place?`${n.place} · `:""}${this.ago(n)}</span></div></div>
      </div>
      ${a.length>1?i`<div class="foot" data-wall-takeover-stack>${a.slice(1,4).map(p=>i`<span class="chip" data-tone="danger">${p.title}${p.place?` · ${p.place}`:""}</span>`)}</div>`:o}
      <div class="foot">${this.alertButtons(n,e.config.alerts.ack_allowed)}</div>
    </div>`}renderFrame(a,e,t,s){const n=a.config.frame,[p,d]=j(this.now,a.config.burn_in.shift),f=this.photos[this.order[this.frameIdx]??0]?.id??this.photos[0].id,u=this.dimmed(a.config);return i`<div class="frame" data-wall-state="frame" data-motion=${n.motion} style=${`--s:${t};opacity:${u?a.config.burn_in.dim_to:1};transform:translate(${p}px,${d}px)`}>
      <img data-wall-photo=${f} alt="" src=${ya(f)} style=${`object-fit:${n.fit}`} />
      ${s.length?i`<span class="chips" data-wall-frame-chips>${s}</span>`:o}
      ${n.clock?i`<div class="fclock" data-wall-frame-clock><b>${e.time}</b><span>${e.date}${e.date?" · ":""}${a.title}</span></div>`:o}
      ${this.renderAnnouncement()}
    </div>`}renderMapPane(){const a=this.data;return a?.floor_id?(this.planLoaded||(this.planLoaded=!0,ea(()=>import("./sw-wall-plan-CAGpwydp.js"),__vite__mapDeps([0]),import.meta.url)),i`<div class="pane" data-wall-map-slot role="img" aria-label=${l("תוכנית הקומה")}><sw-wall-plan .floorId=${a.floor_id} .plan=${a.config.plan} .theme=${a.config.theme}></sw-wall-plan></div>`):i`<div class="pane" data-wall-map-slot aria-hidden="true"></div>`}healthChip(){return this.healthOk===null?i`<span class="chip" data-tone="stale" data-wall-health><i></i>${l("מצב המערכת")}</span>`:this.healthOk?i`<span class="chip" data-tone="live" data-wall-health><i></i>${l("המערכת תקינה")}</span>`:i`<span class="chip" data-tone="stale" data-wall-health><i></i>${l("יש תקלות")}</span>`}renderStill(a){for(const e of[this.ok,this.drop,this.tries,this.nextTry,this.asking])e.delete(a.id);return i`<div class="tile" data-wall-tile=${a.id} data-health="live" data-wall-still>
      <sw-camera-tile dark noDemo data-cam=${a.id} name=${a.name} state="live" cameraId=${a.id} poster=${ca(a.id)} .stillRefresh=${ha(Number(this.settings?.["snapshots.max_age_s"]??60))/1e3}></sw-camera-tile>
    </div>`}healthOf(a,e){return this.ok.get(a)===!1?Ma(this.drop.get(a)??null,this.now,0,e):"live"}renderTile(a,e,t){const s=this.drop.get(a.id)??null,n=this.healthOf(a.id,t);return i`<div class="tile" data-wall-tile=${a.id} data-health=${n} @player-status=${p=>this.onPlayer(a.id,p)}>
      ${pa(`${a.id}:${this.epoch.get(a.id)??0}`,i`<sw-camera-tile dark noDemo data-cam=${a.id} ?lean=${this.shed.state.lean} @player-status=${this.shed.onPlayerStatus} @player-decode=${this.shed.onPlayerDecode} name=${a.name} state=${n==="live"?"live":"stale"} ?live=${n!=="lost"||this.asking.has(a.id)} cameraId=${a.id} profile="sub" autoProfile transport=${e}></sw-camera-tile>`)}
      ${n==="stale"?i`<span class="badge" data-wall-badge>${l("אין וידאו")}${s?` · ${this.hhmmss(s)}`:""}</span>`:o}
      ${n==="lost"?i`<div class="lost" data-wall-lost><b>${a.name}</b><span>${l("אין וידאו")}</span></div>`:o}
    </div>`}renderPanel(a,e,t,s){const n=wa.me,p=g(this.env);return i`<div class="panel" data-wall-panel role="status"><dl>
      <dt>${l("משתמש")}</dt><dd>${n?.user.username??""}</dd>
      <dt>${l("מסך")}</dt><dd>${a.title}</dd>
      <dt>${l("סוג מכשיר")}</dt><dd>${p} · ${this.env.screenWidth}x${this.env.screenHeight}</dd>
      <dt>${l("ערוץ")}</dt><dd>${n?.channel??"local"}</dd>
      <dt>${l("חיבור")}</dt><dd>${this.downSince?l("מנותק"):l("מחובר")}</dd>
      <dt>${l("גרסת הגדרות")}</dt><dd>${a.version}</dd>
      <dt>${l("פענוח וידאו")}</dt><dd data-wall-decode=${e||"ok"}><bdi>${e==="fewer"?l("{live} מתוך {n} חיות · השאר תמונות",{live:t,n:s}):e==="plain"?l("מראה פשוט"):l("תקין")}</bdi></dd>
    </dl></div>`}};c.styles=[qa,ma`
    :host {
      position: fixed;
      inset: 0;
      display: block;
      direction: rtl;
      background: var(--wall-bg);
      color: var(--wall-text);
      font-family: var(--sw-font);
      line-height: 1.3;
      overflow: hidden;
      -webkit-font-smoothing: antialiased;
      /* the dark wall theme: the product's video canvas, white HUD text */
      --wall-bg: var(--sw-video-bg);
      --wall-text: var(--sw-on-video);
      --wall-text-2: var(--sw-on-video-2);
      --wall-tile: #060912;
      --wall-tile-border: var(--sw-video-line);
      --wall-strip: rgba(255, 255, 255, 0.06);
      --wall-chip: rgba(127, 140, 170, 0.18);
      --wall-chip-strong: rgba(127, 140, 170, 0.3);
      --wall-dot: rgba(255, 255, 255, 0.3);
      --wall-dot-on: rgba(255, 255, 255, 0.85);
      --wall-danger-soft: rgba(255, 107, 98, 0.22);
      --wall-danger-text: #ffb3ad;
      --wall-stale-soft: rgba(245, 176, 67, 0.22);
      --wall-stale-text: #ffd08a;
      --wall-panel: rgba(20, 24, 38, 0.96);
    }
    :host([data-wall-theme='light']) {
      --wall-bg: #dfe5f0;
      --wall-text: #1e2e47;
      --wall-text-2: #5b6a85;
      --wall-tile: #0f1729;
      --wall-tile-border: rgba(30, 46, 71, 0.12);
      --wall-strip: rgba(255, 255, 255, 0.85);
      --wall-chip: rgba(30, 46, 71, 0.08);
      --wall-chip-strong: rgba(30, 46, 71, 0.14);
      --wall-dot: rgba(30, 46, 71, 0.25);
      --wall-dot-on: rgba(30, 46, 71, 0.85);
      --wall-danger-soft: rgba(239, 68, 68, 0.14);
      --wall-danger-text: #b91c1c;
      --wall-stale-soft: rgba(245, 158, 11, 0.18);
      --wall-stale-text: #b45309;
      --wall-panel: rgba(255, 255, 255, 0.96);
    }
    .wall {
      position: absolute;
      inset: 0;
      display: grid;
      padding: var(--pad);
      gap: var(--gap);
      --pad: calc(16px * var(--s, 1));
      --gap: calc(12px * var(--s, 1));
      --strip-h: calc(64px * var(--s, 1));
      --chip-h: calc(44px * var(--s, 1));
      grid-template-rows: var(--strip-h) minmax(0, 1fr);
      /* the pixel shift glides and the dim fades: a burn-in move is never a visible jump */
      transition: opacity 3s ease, transform 2s ease-in-out;
    }
    .wall[data-preset='tablet-portrait'] {
      grid-template-rows: var(--strip-h) minmax(0, 1fr) auto;
    }
    .wall[data-preset='tablet-portrait'][data-map] {
      grid-template-rows: var(--strip-h) minmax(0, 1fr) minmax(0, 0.55fr) auto;
    }
    .wall[data-preset='single'] {
      grid-template-rows: minmax(0, 1fr);
    }
    /* WALL-ALARM-STATE-2870: the bar of the alarm is the last row; the cameras give it its height */
    .wall[data-alarm-bar] {
      grid-template-rows: var(--strip-h) minmax(0, 1fr) auto;
    }
    .wall[data-alarm-bar][data-preset='tablet-portrait'] {
      grid-template-rows: var(--strip-h) minmax(0, 1fr) auto auto;
    }
    .wall[data-alarm-bar][data-preset='tablet-portrait'][data-map] {
      grid-template-rows: var(--strip-h) minmax(0, 1fr) minmax(0, 0.55fr) auto auto;
    }
    .wall[data-alarm-bar][data-preset='single'] {
      grid-template-rows: minmax(0, 1fr) auto;
    }
    /* the wall's own strip only: a critical alert over a one-camera wall has a strip of its own, and out of its grid the alert's picture was
       laid in the strip's 64 px row (WALL-FOLLOWUPS-2660) */
    .wall[data-preset='single'] > .strip {
      position: absolute;
      inset: var(--pad) var(--pad) auto;
      z-index: 2;
      background: linear-gradient(var(--sw-video-scrim), transparent);
      color: var(--sw-on-video);
      --wall-text-2: var(--sw-on-video-2);
    }
    .strip {
      display: flex;
      align-items: center;
      gap: var(--gap);
      block-size: var(--strip-h);
      padding: 0 calc(var(--pad) * 0.75);
      background: var(--wall-strip);
      border-radius: var(--sw-r-lg);
      transition: background-color 3s ease;
    }
    /* data-page-skin: the page's data-skin, mirrored on the host by PageLookController (SW-TOGGLE-LTR-2640) */
    :host([data-page-skin='bubble']) .strip,
    :host([data-page-skin='bubble']) .panel {
      border-radius: var(--sw-r-pill);
    }
    .place {
      font-size: calc(19px * var(--s, 1));
      font-weight: var(--sw-fw-semibold);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      min-inline-size: 0;
    }
    .clock {
      margin-inline: auto;
      display: flex;
      align-items: baseline;
      gap: calc(12px * var(--s, 1));
      min-block-size: calc(44px * var(--s, 1));
      padding-inline: calc(8px * var(--s, 1));
      font-size: calc(34px * var(--s, 1));
      font-weight: var(--sw-fw-bold);
      letter-spacing: 0.02em;
      font-variant-numeric: tabular-nums;
      user-select: none;
      -webkit-user-select: none;
      touch-action: manipulation;
      transition: color 3s ease;
    }
    .clock .date {
      font-size: calc(15px * var(--s, 1));
      font-weight: var(--sw-fw-regular);
      color: var(--wall-text-2);
    }
    /* dimmed (burn-in): the strip's fill goes, the clock becomes an outline, the chips recede - nothing stays bright */
    .dim .clock {
      -webkit-text-stroke: 1px var(--wall-text);
      color: transparent;
    }
    .dim .strip {
      background-color: transparent;
    }
    .dim .chip,
    .dim [data-al]:not([data-al='alarm']),
    .dim .place,
    .dim .dots {
      opacity: 0.7;
    }
    .chips {
      display: flex;
      gap: calc(8px * var(--s, 1));
      align-items: center;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: calc(8px * var(--s, 1));
      block-size: var(--chip-h);
      padding: 0 calc(14px * var(--s, 1));
      border-radius: var(--sw-r-pill);
      background: var(--wall-chip);
      font-size: calc(16px * var(--s, 1));
      white-space: nowrap;
      transition: opacity 3s ease;
      animation: rise 0.5s var(--sw-ease) both;
    }
    .chip b {
      font-weight: var(--sw-fw-semibold);
      font-variant-numeric: tabular-nums;
    }
    .chip i {
      inline-size: calc(9px * var(--s, 1));
      block-size: calc(9px * var(--s, 1));
      border-radius: 50%;
      background: var(--sw-live);
      flex: none;
    }
    .chip[data-tone='stale'] i {
      background: var(--sw-stale);
    }
    .chip[data-tone='danger'] {
      background: var(--wall-danger-soft);
      color: var(--wall-danger-text);
      font-weight: var(--sw-fw-semibold);
    }
    .chip[data-tone='danger'] i {
      background: var(--sw-danger);
      animation: breathe 2.4s ease-in-out infinite;
    }
    .grid {
      display: grid;
      gap: var(--gap);
      min-block-size: 0;
      position: relative;
      grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr));
      grid-template-rows: repeat(var(--rows, 2), minmax(0, 1fr));
    }
    .wall[data-preset='tablet-portrait'] .grid {
      grid-template-columns: minmax(0, 1fr);
    }
    .tile {
      position: relative;
      display: grid;
      place-items: center;
      container-type: size;
      background: var(--wall-tile);
      border: 1px solid var(--wall-tile-border);
      border-radius: var(--sw-r-lg);
      overflow: hidden;
      min-block-size: 0;
      direction: ltr;
      animation: fade-in 0.6s var(--sw-ease) both;
    }
    /* the picture keeps its 16:9 and sits centred in the cell (a portrait cell is taller than wide: no dead band under the
       video, the letterbox is split above and below); where container units are missing the tile fills the width as before */
    .tile sw-camera-tile,
    :is(.atile, .takeover) .media sw-camera-tile {
      display: block;
      inline-size: 100%;
      inline-size: min(100%, calc(100cqh * 16 / 9));
      max-block-size: 100%;
      border-radius: 0;
      box-shadow: none;
    }
    /* KIOSK-WALL-2641: the plain look of a device short of decoding - a rounded clip around a playing picture is a drawing pass of its own */
    .wall[data-lean] :is(.tile, .atile, .takeover .media) {
      border-radius: 0;
    }
    .tile[data-health='stale'] sw-camera-tile {
      filter: brightness(0.55) saturate(0.7);
      transition: filter 1s ease;
    }
    .tile[data-health='stale']::after {
      content: '';
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(135deg, rgba(0, 0, 0, 0.28) 0 6px, transparent 6px 14px);
      pointer-events: none;
    }
    .tile[data-health='lost'] sw-camera-tile {
      visibility: hidden;
    }
    /* the map pane of a portrait wall (cfg.show_map): the tile material under the plan that sw-wall-plan draws (CR-029 S5-B); an
       empty surface until the floor loads, and for a profile with no floor */
    .pane {
      position: relative;
      min-block-size: 0;
      background: var(--wall-tile);
      border: 1px solid var(--wall-tile-border);
      border-radius: var(--sw-r-lg);
      overflow: hidden;
      animation: fade-in 0.6s var(--sw-ease) both;
    }
    .badge,
    .lost {
      position: absolute;
      z-index: 1;
      direction: rtl;
    }
    .badge {
      inset-block-start: calc(10px * var(--s, 1));
      inset-inline-start: calc(10px * var(--s, 1));
      display: inline-flex;
      align-items: center;
      gap: calc(8px * var(--s, 1));
      padding: 0 calc(12px * var(--s, 1));
      min-block-size: calc(32px * var(--s, 1));
      border-radius: var(--sw-r-pill);
      background: var(--sw-video-scrim);
      color: var(--sw-on-video);
      font-size: calc(15px * var(--s, 1));
      font-weight: var(--sw-fw-medium);
      font-variant-numeric: tabular-nums;
      animation: rise 0.5s var(--sw-ease) both;
    }
    .badge::before {
      content: '';
      inline-size: calc(9px * var(--s, 1));
      block-size: calc(9px * var(--s, 1));
      border-radius: 50%;
      background: var(--sw-stale);
    }
    .lost {
      inset: 0;
      display: grid;
      place-content: center;
      text-align: center;
      gap: calc(8px * var(--s, 1));
      font-size: calc(18px * var(--s, 1));
      color: var(--sw-on-video-2);
    }
    .lost b {
      font-size: calc(24px * var(--s, 1));
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-on-video);
    }
    .banner {
      background: var(--wall-danger-soft);
      color: var(--wall-danger-text);
      padding: 0 calc(16px * var(--s, 1));
      border-radius: var(--sw-r-pill);
      block-size: var(--chip-h);
      display: inline-flex;
      align-items: center;
      gap: calc(10px * var(--s, 1));
      font-size: calc(16px * var(--s, 1));
      font-weight: var(--sw-fw-semibold);
      animation: rise 0.5s var(--sw-ease) both;
    }
    .banner::before {
      content: '';
      inline-size: calc(9px * var(--s, 1));
      block-size: calc(9px * var(--s, 1));
      border-radius: 50%;
      background: var(--sw-danger);
      animation: breathe 2.4s ease-in-out infinite;
    }
    .band {
      display: flex;
      gap: var(--gap);
      flex-wrap: wrap;
      align-items: center;
      padding: calc(4px * var(--s, 1)) 0;
    }
    .dots {
      position: absolute;
      inset-block-end: calc(8px * var(--s, 1));
      inset-inline: 0;
      display: flex;
      justify-content: center;
      gap: calc(8px * var(--s, 1));
      pointer-events: none;
      transition: opacity 3s ease;
    }
    .dots i {
      inline-size: calc(8px * var(--s, 1));
      block-size: calc(8px * var(--s, 1));
      border-radius: 50%;
      background: var(--wall-dot);
      transition: background-color 0.4s ease, transform 0.4s var(--sw-ease);
    }
    .dots i[data-on] {
      background: var(--wall-dot-on);
      transform: scale(1.25);
    }
    .center {
      position: absolute;
      inset: 0;
      display: grid;
      place-content: center;
      text-align: center;
      gap: calc(12px * var(--s, 1));
      padding: calc(32px * var(--s, 1));
      animation: fade-in 0.25s var(--sw-ease) both;
    }
    .center h1 {
      margin: 0;
      font-size: calc(30px * var(--s, 1));
      font-weight: var(--sw-fw-bold);
      line-height: 1.2;
    }
    .center p {
      margin: 0;
      color: var(--wall-text-2);
      font-size: calc(18px * var(--s, 1));
      max-inline-size: 36ch;
      justify-self: center;
    }
    .center .mark {
      inline-size: calc(56px * var(--s, 1));
      block-size: calc(56px * var(--s, 1));
      margin: 0 auto calc(8px * var(--s, 1));
      display: grid;
      place-content: center;
      border-radius: 50%;
      background: var(--wall-chip);
      color: var(--wall-text-2);
    }
    .center .mark[data-tone='danger'] {
      background: var(--wall-danger-soft);
      color: var(--wall-danger-text);
    }
    .center .mark[data-tone='live'] {
      color: var(--sw-live);
    }
    .center .mark[data-tone='live'] sw-icon {
      animation: breathe 2.4s ease-in-out infinite;
    }
    .empty {
      display: grid;
      place-content: center;
      text-align: center;
      color: var(--wall-text-2);
      font-size: calc(20px * var(--s, 1));
    }
    .sleep .bigclock {
      position: absolute;
      font-size: calc(72px * var(--s, 1));
      font-weight: var(--sw-fw-bold);
      opacity: 0.2;
      letter-spacing: 0.02em;
      font-variant-numeric: tabular-nums;
      transition: inset 2s ease-in-out;
    }
    .sleep .bigclock small {
      display: block;
      font-size: calc(18px * var(--s, 1));
      font-weight: var(--sw-fw-regular);
      letter-spacing: 0;
      text-align: center;
    }
    .panel {
      position: absolute;
      inset-block-start: calc(var(--pad) + var(--strip-h) + 8px);
      inset-inline-start: 50%;
      transform: translateX(50%);
      z-index: 5;
      min-inline-size: calc(340px * var(--s, 1));
      padding: calc(16px * var(--s, 1)) calc(20px * var(--s, 1));
      border-radius: var(--sw-r-lg);
      background: var(--wall-panel);
      color: var(--wall-text);
      box-shadow: var(--sw-shadow-3);
      font-size: calc(16px * var(--s, 1));
      animation: rise 0.3s var(--sw-ease) both;
    }
    .panel dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: calc(6px * var(--s, 1)) calc(20px * var(--s, 1));
      margin: 0;
    }
    .panel dt {
      color: var(--wall-text-2);
    }
    .panel dd {
      margin: 0;
      direction: ltr;
      text-align: end;
      font-variant-numeric: tabular-nums;
    }
    .newbuild {
      border: 0;
      color: inherit;
      font-family: inherit;
      cursor: pointer;
    }
    .updated {
      position: absolute;
      inset-block-end: calc(var(--pad) + 6px);
      inset-inline-start: 50%;
      transform: translateX(50%);
      z-index: 4;
      background: var(--wall-chip-strong);
    }
    .atile {
      position: relative;
      display: grid;
      grid-template-rows: auto minmax(0, 1fr) auto;
      background: var(--wall-tile);
      border: 2px solid var(--sw-stale);
      border-radius: var(--sw-r-lg);
      overflow: hidden;
      min-block-size: 0;
      color: var(--sw-on-video);
      --wall-text-2: var(--sw-on-video-2);
      animation: fade-in 0.6s var(--sw-ease) both;
    }
    .atile .head {
      display: flex;
      align-items: center;
      gap: calc(14px * var(--s, 1));
      padding: calc(12px * var(--s, 1)) calc(16px * var(--s, 1));
      background: rgba(245, 176, 67, 0.14);
    }
    .atile .head > div {
      min-inline-size: 0;
    }
    .atile .head b {
      display: block;
      font-size: calc(24px * var(--s, 1));
      font-weight: var(--sw-fw-bold);
      line-height: 1.15;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .atile .head span.sub {
      font-size: calc(15px * var(--s, 1));
      color: var(--wall-text-2);
    }
    .atile .icon {
      inline-size: calc(44px * var(--s, 1));
      block-size: calc(44px * var(--s, 1));
      border-radius: 50%;
      display: grid;
      place-content: center;
      background: var(--sw-stale);
      color: #1b1403;
      flex: none;
    }
    .atile .media {
      position: relative;
      min-block-size: 0;
      direction: ltr;
    }
    /* WALL-FOLLOWUPS-2660: the alert's picture is sized as a tile's (above), from the width AND the height of its place. With both insets and
       nothing else its 16:9 followed the width alone: in a place wider than 16:9 it was taller than the place and lay over the foot -
       "ראיתי" and the note beside it - or, in the critical alert, which clips, lost its lower end. */
    :is(.atile, .takeover) .media {
      container-type: size;
    }
    :is(.atile, .takeover) .media sw-camera-tile {
      position: absolute;
      inset: 0;
      margin: auto;
    }
    .atile .foot,
    .takeover .foot {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: calc(12px * var(--s, 1));
      padding: calc(10px * var(--s, 1)) calc(16px * var(--s, 1));
    }
    .more {
      margin-inline-start: auto;
      display: inline-grid;
      place-content: center;
      min-inline-size: calc(44px * var(--s, 1));
      min-block-size: calc(44px * var(--s, 1));
      padding: 0 calc(12px * var(--s, 1));
      border-radius: var(--sw-r-pill);
      background: var(--sw-video-hover);
      font-size: calc(16px * var(--s, 1));
      font-weight: var(--sw-fw-semibold);
      font-variant-numeric: tabular-nums;
      cursor: pointer;
      user-select: none;
      -webkit-user-select: none;
    }
    .btn {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: calc(10px * var(--s, 1));
      min-block-size: calc(48px * var(--s, 1));
      min-inline-size: calc(120px * var(--s, 1));
      padding: 0 calc(22px * var(--s, 1));
      border: 0;
      border-radius: var(--sw-r-pill);
      background: var(--wall-chip-strong);
      color: inherit;
      font: inherit;
      font-weight: var(--sw-fw-semibold);
      font-size: calc(17px * var(--s, 1));
      overflow: hidden;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      cursor: pointer;
      transition: transform var(--sw-t-fast) var(--sw-ease), background-color var(--sw-t-fast) ease;
    }
    .btn:active {
      transform: scale(0.97);
    }
    .btn:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-on-video);
      outline-offset: var(--sw-focus-offset);
    }
    .btn[data-hold]::before {
      content: '';
      position: absolute;
      inset-block: 0;
      inset-inline-start: 0;
      inline-size: calc(var(--hold, 0) * 100%);
      background: rgba(255, 107, 98, 0.55);
    }
    .btn > * {
      position: relative;
    }
    .note {
      display: inline-flex;
      align-items: center;
      gap: calc(6px * var(--s, 1));
      font-size: calc(15px * var(--s, 1));
      color: var(--wall-text-2);
    }
    .announce {
      position: absolute;
      inset: 0;
      z-index: 8;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: calc(48px * var(--s, 1)) calc(64px * var(--s, 1));
      box-sizing: border-box;
      overflow: hidden;
      background: radial-gradient(120% 90% at 85% 10%, #1d2a44 0%, #121a2c 55%, #0a101d 100%);
      color: var(--sw-on-video);
    }
    .announce[data-critical='1'] {
      background: radial-gradient(120% 90% at 85% 10%, #5a1515 0%, #3a0d0d 50%, #220808 100%);
    }
    .announce .ann-in {
      display: flex;
      flex-direction: column;
      gap: calc(28px * var(--s, 1));
      max-inline-size: 100%;
      max-block-size: 100%;
      min-inline-size: 0;
    }
    .announce .ann-tag {
      align-self: flex-start;
      padding: calc(6px * var(--s, 1)) calc(20px * var(--s, 1));
      border-radius: 999px;
      font-size: calc(20px * var(--s, 1));
      font-weight: 600;
      background: rgba(255, 255, 255, 0.14);
    }
    .announce .ann-body {
      display: flex;
      flex-direction: column;
      gap: calc(24px * var(--s, 1));
      min-block-size: 0;
    }
    .announce .ann-t {
      margin: 0;
      font-weight: 500;
      line-height: 1.22;
      overflow-wrap: anywhere;
      text-wrap: balance;
    }
    .announce .ann-t + .ann-t {
      padding-block-start: calc(22px * var(--s, 1));
      border-block-start: 1px solid rgba(255, 255, 255, 0.22);
    }
    .announce [data-size='xl'] .ann-t { font-size: calc(104px * var(--s, 1)); font-weight: 600; }
    .announce [data-size='l'] .ann-t { font-size: calc(64px * var(--s, 1)); }
    .announce [data-size='m'] .ann-t { font-size: calc(44px * var(--s, 1)); }
    .announce [data-size='s'] .ann-t { font-size: calc(30px * var(--s, 1)); }
    .announce [data-size='xs'] .ann-t { font-size: calc(22px * var(--s, 1)); } /* ANNOUNCE-297: four full-length languages */
    .announce [data-size='xs'] .ann-body { gap: calc(14px * var(--s, 1)); }
    .announce [data-size='xs'] .ann-t + .ann-t { padding-block-start: calc(12px * var(--s, 1)); }
    .announce .ann-mt {
      display: block;
      margin-block-start: 0.35em;
      font-size: max(calc(14px * var(--s, 1)), 0.3em);
      font-weight: 500;
      opacity: 0.72;
    }
    .announce {
      animation: ann-in 0.24s cubic-bezier(0.23, 1, 0.32, 1) both;
    }
    .announce .ann-wait {
      font-size: calc(18px * var(--s, 1));
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    @keyframes ann-in {
      from {
        opacity: 0;
      }
    }
    .announce .ann-close[disabled] {
      opacity: 0.35;
      cursor: default;
    }
    .announce .ann-close {
      position: absolute;
      inset-block-start: calc(16px * var(--s, 1));
      inset-inline-end: calc(16px * var(--s, 1));
      inline-size: calc(48px * var(--s, 1));
      block-size: calc(48px * var(--s, 1));
      border: 0;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.16);
      color: inherit;
      cursor: pointer;
    }
    .takeover {
      position: absolute;
      inset: 0;
      z-index: 6;
      display: grid;
      grid-template-rows: var(--strip-h) minmax(0, 1fr) auto;
      gap: var(--gap);
      padding: var(--pad);
      background: #080506;
      color: var(--sw-on-video);
      --wall-text-2: var(--sw-on-video-2);
      --wall-chip: rgba(255, 255, 255, 0.1);
      --wall-chip-strong: rgba(255, 255, 255, 0.18);
      border: calc(8px * var(--s, 1)) solid var(--sw-danger);
      animation: pulse 2s ease-in-out 30, takeover-in 0.5s var(--sw-ease-dialog) both;
    }
    @keyframes pulse {
      50% {
        border-color: rgba(255, 107, 98, 0.35);
      }
    }
    .takeover .strip {
      background: rgba(255, 255, 255, 0.06);
    }
    .takeover .media {
      position: relative;
      border-radius: var(--sw-r-lg);
      overflow: hidden;
      background: #14100f;
      direction: ltr;
    }
    .takeover .titles {
      position: absolute;
      z-index: 1;
      inset-block-start: calc(18px * var(--s, 1));
      inset-inline-start: calc(22px * var(--s, 1));
      inset-inline-end: calc(22px * var(--s, 1));
      display: flex;
      gap: calc(18px * var(--s, 1));
      align-items: center;
      direction: rtl;
      text-shadow: 0 2px 14px color-mix(in srgb, var(--sw-video-shadow-ink) 75%, transparent);
    }
    .takeover .titles b {
      display: block;
      font-size: calc(46px * var(--s, 1));
      font-weight: var(--sw-fw-bold);
      line-height: 1.1;
    }
    .takeover .titles span.sub {
      font-size: calc(21px * var(--s, 1));
      color: var(--sw-on-video-2);
    }
    .takeover .icon {
      inline-size: calc(68px * var(--s, 1));
      block-size: calc(68px * var(--s, 1));
      border-radius: 50%;
      display: grid;
      place-content: center;
      background: var(--sw-danger);
      color: var(--sw-on-video);
      flex: none;
    }
    .takeover .foot {
      justify-content: center;
    }
    .frame {
      position: absolute;
      inset: 0;
      background: #000;
      overflow: hidden;
      transition: opacity 3s ease, transform 2s ease-in-out;
    }
    .frame img {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      animation: fade-in 0.8s ease both;
    }
    .frame[data-motion='slow'] img {
      animation: fade-in 0.8s ease both, kb 40s ease-in-out infinite alternate;
    }
    @keyframes kb {
      to {
        transform: scale(1.08);
      }
    }
    .frame .fclock {
      position: absolute;
      inset-block-end: calc(28px * var(--s, 1));
      inset-inline-end: calc(32px * var(--s, 1));
      text-align: end;
      text-shadow: 0 2px 14px color-mix(in srgb, var(--sw-video-shadow-ink) 75%, transparent);
      color: var(--sw-on-video);
      direction: rtl;
    }
    .frame .fclock b {
      display: block;
      font-size: calc(58px * var(--s, 1));
      font-weight: var(--sw-fw-bold);
      letter-spacing: 0.02em;
      font-variant-numeric: tabular-nums;
      line-height: 1.1;
    }
    .frame .fclock span {
      font-size: calc(17px * var(--s, 1));
      color: var(--sw-on-video-2);
    }
    .frame .chips {
      position: absolute;
      inset-block-start: calc(18px * var(--s, 1));
      inset-inline-start: calc(18px * var(--s, 1));
      --wall-chip: var(--sw-video-scrim);
      --wall-danger-soft: rgba(255, 107, 98, 0.3);
      --wall-danger-text: #ffb3ad;
      color: var(--sw-on-video);
    }
    @keyframes fade-in {
      from {
        opacity: 0;
      }
    }
    @keyframes rise {
      from {
        opacity: 0;
        transform: translateY(6px);
      }
    }
    @keyframes takeover-in {
      from {
        opacity: 0;
        transform: scale(1.02);
      }
    }
    @keyframes breathe {
      50% {
        opacity: 0.45;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      * {
        transition: none !important;
        animation: none !important;
      }
    }
    /* WALL-FOLLOWUPS-2390: a desktop wall (mouse, no touch) hides the parked pointer after 3 s without movement; any movement brings it back at once */
    :host([data-cursor-idle]),
    :host([data-cursor-idle]) * {
      cursor: none !important;
    }
  `];h([w()],c.prototype,"phase",2);h([w()],c.prototype,"data",2);h([w()],c.prototype,"states",2);h([w()],c.prototype,"healthOk",2);h([w()],c.prototype,"newBuild",2);h([w()],c.prototype,"now",2);h([w()],c.prototype,"vw",2);h([w()],c.prototype,"vh",2);h([w()],c.prototype,"panel",2);h([w()],c.prototype,"chipUpdated",2);h([w()],c.prototype,"touchedAt",2);h([w()],c.prototype,"wakeUntil",2);h([w()],c.prototype,"tick",2);h([w()],c.prototype,"alerts",2);h([w()],c.prototype,"announcement",2);h([w()],c.prototype,"annClosed",2);h([w()],c.prototype,"tap",2);h([w()],c.prototype,"resolved",2);h([w()],c.prototype,"holdStart",2);h([w()],c.prototype,"frameIdx",2);h([w()],c.prototype,"env",2);c=h([va("sw-wall")],c);export{c as SwWall};
