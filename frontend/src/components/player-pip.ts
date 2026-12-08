/**
 * PLAYER-HA2612-2590 (item 1 of the HA 2026.12 plan): picture-in-picture - the browser's own floating window (the standard
 * `requestPictureInPicture`). Where the browser has none (Firefox, iOS outside Safari's own video controls, a page that forbids it) the
 * camera screen does not draw the button at all: no dead control.
 */

export interface PipDocumentLike {
  readonly pictureInPictureEnabled?: boolean;
  readonly pictureInPictureElement?: Element | null;
  exitPictureInPicture?: () => Promise<void>;
}
export interface PipVideoLike {
  readonly disablePictureInPicture?: boolean;
  requestPictureInPicture?: () => Promise<unknown>;
}

/** The browser can float this video. */
export function pipAvailable(doc: PipDocumentLike | null | undefined, video: PipVideoLike | null | undefined): boolean {
  return !!doc && !!video && doc.pictureInPictureEnabled === true && typeof video.requestPictureInPicture === 'function' && video.disablePictureInPicture !== true;
}

/** This video is the one floating now. */
export function pipActive(doc: PipDocumentLike | null | undefined, video: unknown): boolean {
  return !!doc && !!video && doc.pictureInPictureElement === video;
}

/** Float the video, or bring it back when it floats. `failed` = the browser refused (no user gesture, no frame yet): nothing changes. */
export async function togglePip(doc: PipDocumentLike, video: PipVideoLike): Promise<'entered' | 'left' | 'failed'> {
  try {
    if (pipActive(doc, video)) {
      await doc.exitPictureInPicture?.();
      return 'left';
    }
    if (!pipAvailable(doc, video)) return 'failed';
    await video.requestPictureInPicture!();
    return 'entered';
  } catch {
    return 'failed';
  }
}
