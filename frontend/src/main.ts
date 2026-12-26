import './i18n/ui-lang-boot'; // I18N-EN-SWITCH-2438: <html lang dir> from the user's language before any module builds text (imports nothing)
// CR-I18N-LAZY-LANG-2443: a non-Hebrew page fetches its language pack here, and nothing after this line is evaluated before the
// words are in (top-level await; every catalogue imports this module too). Hebrew fetches nothing and waits for nothing.
import './i18n/lang-packs';
import './design/boot'; // design foundation: the token sheet, the skin sheet and data-skin / data-theme on <html> - before anything renders
import { bootMobilePolish } from './design/mobile-polish'; // POLISH-PHONE-297: the phone layer (after the skin sheet, before any component)
bootMobilePolish();
import './shell/closed-links'; // PAGE-ACCESS-2770: a link to a page that is closed to this person is drawn nowhere
import './styles/focus-policy'; // mobile audit 2026-09-30: one focus ring for every shadow root (never the browser's amber); must run before any component connects
import './components/first-fault'; // REQUIRED-FIELD-SEEN-2830: a form that is not saved because of a field goes to that field
// CR-008: the pre-gate runs first - on the remote channel (`/arx/`) it parks the shell until the Arx sign-in is done.
import { REMOTE } from './arx/pre-gate';
import './shell/sw-app';
import { installStepUp } from './shell/step-up';

installStepUp(); // MFA-STEPUP-TRAIN-2490: a 403 step_up_required opens the code dialog and retries the request once (both channels)
// MFA-T095-REST-2530: inside the Android app holding the phone key, approval requests of another screen open the approval sheet
// (nothing at all happens outside the app; a short wait lets the sign-in settle first)
setTimeout(() => void import('./shell/push-approval-watch').then((m) => m.installPushApprovalWatch()), 3000);
import { syncUiLang } from './i18n/ui-lang';
// CR-SHELL-LAZY-2436 (review 07:F4 c): the remote start-up (sign-in, welcome, local identity words) is a chunk of its own, fetched only on the remote channel
// The server's choice wins over this browser's copy (one reload when they differ). SUPPORT-WINDOW-2670: on the remote channel it is read
// once the session is known (arx/boot.ts startApp, which every remote start passes); the installer of a support window never reads it -
// that user may ask for the window's own routes only, and an early read would be a refused request in the window's record
if (REMOTE) void import('./arx/boot').then((m) => m.bootRemote());
else void syncUiLang();
import './pwa/arx-pwa-prompts'; // CR-008 P3: service worker, install prompt, iOS hint, update notice
import { installOverflowDebug } from './debug/overflow';

installOverflowDebug(); // review G: `?debug=overflow` installs window.__arxOverflow() (read-only diagnostics)
