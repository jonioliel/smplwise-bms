/**
 * CAMWALL-REDESIGN-2630 (owner decision 1, 10.12): who sees "הוסף מצלמה" in the user menu - an installation behind the app, and BOTH
 * `sources.configure` (the decision) and `system.configure` (what `POST /cameras/standalone` and `POST /cameras/source/test` require)
 * at installation scope. Pure: the shell element (shell/add-camera.ts) and the unit spec share it.
 */
export function mayAddCamera(api: boolean, has: (permission: string) => boolean): boolean {
  return api && has('sources.configure') && has('system.configure');
}
