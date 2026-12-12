/**
 * CAMWALL-REDESIGN-2630 (owner decision 1, 10.12): who sees "הוסף מצלמה" in the user menu - an installation behind the app, and BOTH
 * `sources.configure` (the decision) and `system.configure` at installation scope - the server's rule too since REVIEW-FIXES-2631 (review
 * 2630 L6: `POST /cameras/standalone` and a discovery scan's add require both; the stream test `POST /cameras/source/test` needs
 * `system.configure`). Pure: the shell element (shell/add-camera.ts) and the unit spec share it.
 */
export function mayAddCamera(api: boolean, has: (permission: string) => boolean): boolean {
  return api && has('sources.configure') && has('system.configure');
}
