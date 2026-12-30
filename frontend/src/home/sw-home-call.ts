// HOME-SIMPLE-2420 slice 7: the home interface's full-screen incoming call (the round-25 mockup's call sheet). It IS the existing
// incoming-call element (components/sw-incoming-call: the same active-calls signalling, ring, answer + two-way talk, reject, door
// release with its confirmation, hide) with the mockup's look: the calling station's live picture (the station's own relay path
// through the camera tile, the refreshed still without video.live), "ענה ודבר" only where the station offers talk from Arx, "פתח
// דלת" with the confirmation step, "התעלם" (hide; the strip then shows "מחכים בדלת"). It never sends the person to another screen.
import { html, nothing, type CSSResultGroup, type TemplateResult } from 'lit';
import { customElement } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { SwIncomingCall } from '../components/sw-incoming-call';
import { answerPlan, callDoor, clockText, doorQuestion, elapsedNow, frontCall, offeredDoors } from '../components/incoming-call-logic';
import { capsNoteAt } from '../access-control/station-caps-logic';
import { ict } from '../i18n/incoming-calls';
import { intercomSnapshotUrl } from '../api/intercom';
import type { IncomingCall } from '../api/intercom-calls';
import type { StationMedia } from '../api/station-media';
import type { TalkSession } from '../wiskey/talk-session';
import { smt } from '../i18n/wiskey-station-media';
import { homeMockupStyles } from './home-styles';
import { homeExtraStyles } from './home-styles-extra';
import { srOnlyStyles } from '../styles/fragments';
import { hi } from './home-icons';
import { sendingWord } from './home-sending';
import '../components/sw-camera-tile';
import { tr } from '../i18n/msg/home';
import { HandModal } from '../components/hand-modal';

export interface HomeCallsState { ringing: number; waiting: number }

@customElement('sw-home-call')
export class SwHomeCall extends SwIncomingCall {
  static styles: CSSResultGroup = [homeMockupStyles, homeExtraStyles, srOnlyStyles];
  protected moves = false;

  /** Show again every ringing call this person ignored (the strip's "מחכים בדלת"). */
  unhideRinging(): void {
    for (const c of this.active?.calls ?? []) if (c.state === 'ringing') this.hiddenCalls.delete(c.call_id);
    this.requestUpdate();
    this.sync();
  }

  /** CR-MODAL-STACK-B-2442: the full-screen call is a layer of the shared modal stack. Escape never dismisses a call (as before), but
   * the call answers the key, so a sheet under it does not close behind it; Tab stays inside the call. */
  private modal = new HandModal({ box: () => this.renderRoot.querySelector('.ovl'), close: () => {}, escape: () => false });

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.modal.release();
  }

  protected updated(): void {
    super.updated();
    if (!this.started) return;
    this.modal.sync(!!this.renderRoot.querySelector('.ovl'));
    const calls = this.active?.calls ?? [];
    const ringing = calls.filter((c) => c.state === 'ringing').length;
    const waiting = calls.filter((c) => c.state === 'ringing' && this.hiddenCalls.has(c.call_id)).length;
    const key = `${ringing}/${waiting}`;
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.dispatchEvent(new CustomEvent<HomeCallsState>('home-calls', { detail: { ringing, waiting }, bubbles: true, composed: true }));
    }
  }

  private lastKey = '';

  private mediaNow(c: IncomingCall): StationMedia | null {
    const m = this.media.get(c.station_id);
    return m instanceof Promise || m === undefined ? null : m;
  }

  private video(c: IncomingCall): TemplateResult {
    const m = this.mediaNow(c);
    const path = m?.video?.allowed ? m.video.paths.sub ?? m.video.paths.main ?? Object.values(m.video.paths)[0] ?? '' : '';
    if (!c.online) return html`<div class="cam-off big">${hi('camoff')}<span>${tr('הכניסה לא מחוברת כרגע')}</span></div>`;
    if (path) return html`<sw-camera-tile class="scene-pic" dark noDemo fit="cover" state="live" live .livePath=${path} profile="sub" poster=${c.still ? intercomSnapshotUrl(c.station_id, this.picture) : ''}></sw-camera-tile>`;
    if (c.has_camera && c.still) return html`<img class="scene-pic call-still" src=${intercomSnapshotUrl(c.station_id, this.picture)} alt=${tr('מי שבכניסה: ') + c.station_name} decoding="async" />`;
    return html`<div class="cam-off big">${hi('camoff')}<span>${tr('אין תמונה מהכניסה הזו')}</span></div>`;
  }

  /** TALK-MIC-TRUTH-2811: whether the entrance hears this person. "They can hear you" only while the microphone is open and its sound
   * leaves (`talking`); without a talk here (the page
   * was loaded again, or the same person answered on another device) the sheet says only that: elsewhere they may well be heard. */
  private voice(s: TalkSession | undefined): string {
    if (!s) return tr('אין דיבור פתוח במכשיר הזה.');
    if (s.problem) return (smt().talk.problems as Record<string, string>)[s.problem] ?? smt().talk.problems.failed;
    if (s.phase === 'starting') return tr('פותחים את המיקרופון…');
    if (s.phase === 'talking') return tr('שומעים אותך בכניסה. אפשר לדבר.');
    if (s.phase === 'open' && s.muted) return tr('המיקרופון מושתק.');
    return tr('הדיבור נסגר. בכניסה לא שומעים אותך.');
  }

  /** What the person can do with a ringing call: only what this screen offers for it. */
  private choices(talk: boolean, door: boolean): string {
    if (talk) return door ? tr('אפשר לענות, לפתוח או להתעלם.') : tr('אפשר לענות או להתעלם.');
    return door ? tr('אפשר לפתוח או להתעלם. דיבור עם הכניסה הזו לא זמין מכאן.') : tr('אפשר להתעלם. דיבור עם הכניסה הזו לא זמין מכאן.');
  }

  render() {
    void this.tick;
    const shown = this.shown();
    if (!shown.length) return nothing;
    const c = frontCall(shown, this.frontId) ?? shown[0]; // PHYSICAL-CONFIRM-2540 (SCR-11): the front call by id, never swapped under the finger
    const mine = c.answered_by_me || this.talking.has(c.call_id);
    const busy = this.busy[c.call_id];
    const talkable = answerPlan(this.mediaNow(c)).kind === 'talk';
    const n = this.notes[c.call_id];
    const s = this.sessions.get(c.call_id);
    const ask = this.doorAsk?.startsWith(`${c.call_id}/`) ? Number(this.doorAsk.split('/')[1]) : null;
    const offered = offeredDoors(c, this.caps); // DOOR-NAMES-AND-STALE-2800: only what the station can open, as in the call banner
    // the capabilities could not be read, and the installation offers no door until they are: said in a resident's words
    const unread = c.can_open_door && c.locks.length > 0 && !this.caps.fallback && !!capsNoteAt(this.caps, c.station_id);
    const sec = elapsedNow(c, this.fetchedAt, Date.now());
    // HOME-SECOND-CALL-2820: what is behind the call in front lies on its picture, so no key of the side moves when a second entrance rings
    const more = this.moreCalls(shown, c);
    const mic = this.micBehind(c);
    let side: TemplateResult;
    if (ask !== null) {
      // the question stays in place (nothing moves under the finger), only its "yes" waits
      const askOffered = offered.some((l) => l.physical_index === ask);
      side = html`<h1>${doorQuestion(c, ask, ict())}</h1><p class="sub">${askOffered ? tr('הדלת תינעל שוב מעצמה אחרי כמה שניות.') : tr('אי אפשר לפתוח את הדלת הזו עכשיו.')}</p>
        <div class="call-acts"><button class="hbtn strong xl" data-call-door-yes aria-disabled=${this.doorYes.ready ? nothing : 'true'} ?disabled=${!askOffered || this.doorSending.has(SwIncomingCall.doorKey(c, ask))} @click=${() => { if (this.doorYes.ready && this.settled(c)) void this.openDoor(c, ask); }}>${hi('unlock')}${tr('כן, פתח')}</button><button class="hbtn xl" data-call-door-no @click=${() => (this.doorAsk = null)}>${tr('ביטול')}</button></div>`;
    } else {
      // PHYSICAL-CONFIRM-2540 (SCR-12): a door whose release is on its way, or held after an unknown outcome, waits (its own state per door)
      const doors = repeat(offered, (l) => SwIncomingCall.doorKey(c, l.physical_index), (l) => {
        const key = SwIncomingCall.doorKey(c, l.physical_index);
        const held = !this.doorSending.has(key) && this.isHeld(key);
        return html`<button class="hbtn xl${mine ? ' strong' : ''}" data-call-door=${l.physical_index} data-call-door-held=${held ? 'true' : 'false'} ?disabled=${!!busy || this.doorSending.has(key) || held} @click=${() => { if (this.settled(c)) this.doorAsk = `${c.call_id}/${l.physical_index}`; }}>${this.doorSending.has(key) ? sendingWord() : html`${hi('unlock')}${held ? ict().banner.doorHeld : c.locks.length > 1 ? tr('פתח: {name}', { name: callDoor(c.locks, l.physical_index, ict()) }) : tr('פתח דלת')}`}</button>`;
      });
      side = html`<p class="ring-line">${hi('bell')}${mine ? tr('בשיחה') : tr('מצלצלים עכשיו')} <span class="num">${clockText(sec)}</span></p><h1>${mine ? tr('מדברים עם ') + c.station_name : tr('מישהו ב') + c.station_name.replace(/^ה/, '')}</h1>
        <p class="sub">${mine ? this.voice(s) : this.choices(talkable, offered.length > 0)}</p>
        ${unread ? html`<p class="sub" role="note" data-call-caps-unread="strict">${tr('אי אפשר לפתוח את הדלת מכאן כרגע.')}</p>` : nothing}
        ${n ? html`<p class="sub" role="status" data-call-note=${n.tone} data-door-outcome=${n.door ?? nothing}>${n.text}</p>` : nothing}
        <div class="call-acts">
          ${mine
            ? html`<button class="hbtn xl" data-call-hangup aria-pressed="true" ?disabled=${busy === 'hangUp'} @click=${() => void this.signal(c, 'hangUp')}>${hi('mic')}${tr('סיים שיחה')}</button>${s && s.phase !== 'starting' && s.phase !== 'idle' ? html`<button class="hbtn xl" data-call-mute @click=${() => s.toggleMute()}>${hi('mic')}${s.muted ? tr('בטל השתקה') : tr('השתק')}</button>` : nothing}`
            : talkable ? html`<button class="hbtn strong xl" data-call-answer ?disabled=${!!busy || !c.online} @click=${() => void this.answer(c)}>${hi('phone')}${busy === 'answer' ? tr('עונה…') : tr('ענה ודבר')}</button>` : nothing}
          ${doors}
          ${mine ? nothing : html`<button class="hbtn quiet xl" data-call-ignore @click=${() => this.hide(c)}>${tr('התעלם')}</button>`}
        </div>`;
    }
    return html`<div class="ovl"><div class="hscrim solid"></div><section class="call" role="dialog" aria-modal="true" aria-label="${tr('אינטרקום')}" data-incoming-call=${c.call_id} data-state=${mine ? 'in_call' : 'ringing'}>
      <div class="call-video">${this.video(c)}${c.online ? html`<span class="live onpic"><i class="dot"></i>${tr('חי')}</span>` : nothing}
        <span class="sr" role="status" data-call-more-said>${more?.said ?? ''}</span>
        ${more ? html`<button class="hbtn call-next${more.rings ? ' strong' : ''}" data-call-next aria-label=${more.label} @click=${more.go}>${hi(more.rings ? 'bell' : 'phone')}${more.text}</button>` : nothing}
        ${mic ? html`<div class="call-mic" data-call-elsewhere=${mic.id}>${hi('mic')}<span role="status">${mic.text}</span><button class="hbtn call-cut" data-call-disconnect ?disabled=${mic.busy} @click=${mic.stop}>${mic.end}</button></div>` : nothing}
      </div><div class="call-side">${side}</div></section></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-home-call': SwHomeCall;
  }
}
