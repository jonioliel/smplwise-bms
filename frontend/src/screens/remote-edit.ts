/** LOST-EDITS-REST-C-2830: the layout of the remote as a form that another administrator may be saving too; the editor in the remote and the settings page share it. */
import type { RemoteConfig, RemoteSection } from '../api/media-screens';
import { SECTION_SHORT } from '../components/media-remote-keys';
import { SharedEdit, type EditFields } from '../components/shared-edit';
import { tr } from '../i18n/msg/media';

export interface RemoteItem { id: string; label: string; hidden: boolean }
export interface RemoteForm<I extends RemoteItem = RemoteItem> { sections: RemoteConfig['sections']; more: RemoteSection[]; sources: I[]; apps: I[] }
export type RemoteField = keyof RemoteForm;
export type RemoteEdit<I extends RemoteItem = RemoteItem> = SharedEdit<RemoteForm<I>, RemoteField>;

const FIELDS: EditFields<RemoteForm, RemoteField> = { sections: { of: ['sections'], ordered: true }, more: { of: ['more'] }, sources: { of: ['sources'], ordered: true }, apps: { of: ['apps'], ordered: true } };

export const layoutForm = (r: Pick<RemoteConfig, 'sections' | 'more'>): RemoteForm<never> => ({ sections: r.sections.map((s) => ({ ...s })), more: [...r.more], sources: [], apps: [] });
export const remoteLayout = (r: Pick<RemoteConfig, 'sections' | 'more'>): Pick<RemoteConfig, 'sections' | 'more'> => ({ sections: r.sections, more: r.more });

/** What is saved `now` under what this person did since `base`, after a save was refused. */
export function remoteEdit<I extends RemoteItem>(base: RemoteForm<I>, mine: RemoteForm<I>, now: RemoteForm<I>): RemoteEdit<I> {
  const e = new SharedEdit(FIELDS as unknown as EditFields<RemoteForm<I>, RemoteField>, base);
  e.set(mine);
  e.moved(now);
  return e;
}

export const remoteWords = {
  label: (f: RemoteField): string => ({ sections: tr('חלקי השלט'), more: tr('מאחורי "עוד מקשים"'), sources: tr('מקורות'), apps: tr('אפליקציות') })[f],
  /** In words and in their order: only what is shown. */
  value: (f: RemoteField, of: RemoteForm): string => (f === 'sections' ? of.sections.filter((s) => s.on).map((s) => SECTION_SHORT[s.id])
    : f === 'more' ? of.more.map((s) => SECTION_SHORT[s]) : of[f].filter((i) => !i.hidden).map((i) => i.label)).join(', '),
};
