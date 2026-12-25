/**
 * RING-DURING-READ-2820, TALK-OUT-THEN-RING-2820: the talks of this page, whoever opened them - a call that was answered (sw-incoming-call, sw-home-call) or
 * the talk button of a station (wk-talk-button). One person has one talk: the server refuses a second one, so the answer to a call ends the talk that is
 * open and waits until the server let go of it. A talk in another tab is not known here.
 */
import { ApiError } from '../api/client';
import { startTalk, stopTalk, type TalkStartReply } from '../api/station-media';
import type { TalkSession } from './talk-session';

/** The server lets go of a talk a moment after it was ended. The next talk waits for that, this long. */
const CLOSE_MS = 5_000;
const ASK_MS = 300;

/** The talks this page asked for and does not know to be over (the server's id; null: none was given). */
const asked = new Set<Promise<string | null>>();
const pause = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** The start request of every talk of this page. */
export function startPageTalk(stationId: string, requestId: string): Promise<TalkStartReply> {
  const reply = startTalk(stationId, requestId);
  const mine: Promise<string | null> = reply.then((r) => {
    for (const other of [...asked]) if (other !== mine) asked.delete(other); // the server gave this one: it holds no other of this person
    return r.session;
  }, () => null);
  asked.add(mine);
  return reply;
}

/** Whether the server let go of every one of them. Only its 404 says so: the 200 of a stop means "asked to", any other failure means nothing. */
export async function talksClosed(): Promise<boolean> {
  if (!asked.size) return true;
  const until = performance.now() + CLOSE_MS;
  const all = async () => {
    for (const talk of [...asked]) {
      const id = await talk;
      while (id && !(await stopTalk(id).then(() => false, (err) => err instanceof ApiError && err.code === 'intercom_talk_not_found'))) {
        if (performance.now() >= until) return false;
        await pause(ASK_MS);
      }
      asked.delete(talk);
    }
    return true;
  };
  return Promise.race([all(), pause(CLOSE_MS).then(() => false)]);
}

/** A talk that a person opened to a station, with no call of it: its session and the name of the station. */
interface OutgoingTalk { session: TalkSession; name: string }
const outgoing = new Map<object, OutgoingTalk>();
const watchers = new Set<() => void>();

/** The talk button says what its talk is now; one that is over (or null) is not kept. */
export function noteOutgoing(owner: object, talk: OutgoingTalk | null): void {
  if (talk && talk.session.phase !== 'idle') outgoing.set(owner, talk);
  else if (!outgoing.delete(owner)) return;
  watchers.forEach((w) => w());
}

/** The outgoing talk that is open now (null: none). */
export const outgoingTalk = (): OutgoingTalk | null => [...outgoing.values()][0] ?? null;

export function endOutgoing(): void {
  for (const t of [...outgoing.values()]) t.session.end();
}

export function watchOutgoing(fn: () => void): () => void {
  watchers.add(fn);
  return () => void watchers.delete(fn);
}
