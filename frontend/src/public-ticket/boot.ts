/**
 * REPORT-STICKER-2820: the first script of the public page - it only looks at the address. A fault sticker (`#s.<code>`) opens its own
 * small page: a person at a broken elevator, on a weak network, never downloads the vendor's page. Every other link opens the page it
 * always opened (main.ts).
 *
 * A tab that already shows something and is given another sticker (a second scan changes only the fragment) follows it: the report page
 * takes the new code itself, any other page starts over.
 */
import './styles.css';

const isSticker = () => window.location.hash.startsWith('#s.');

/** The script itself did not arrive: say so (the two languages every reader of the page may know) and offer the way back. */
function noScript(root: HTMLElement): void {
  const p = document.createElement('p');
  p.className = 'msg-body';
  p.textContent = 'אין חיבור. נסו שוב. No connection. Try again.';
  const again = document.createElement('button');
  again.type = 'button';
  again.className = 'btn primary block';
  again.textContent = 'ניסיון חוזר / Try again';
  again.addEventListener('click', () => window.location.reload());
  const card = document.createElement('section');
  card.className = 'card msg';
  card.setAttribute('role', 'alert');
  card.append(p, again);
  const main = document.createElement('main');
  main.className = 'center';
  main.append(card);
  root.replaceChildren(main);
}

const root = document.getElementById('app');
if (root) {
  let next: ((hash: string) => void) | null = null;
  const wait = document.createElement('div');
  wait.className = 'spinner';
  if (isSticker()) {
    const main = document.createElement('main');
    main.className = 'center page';
    main.append(wait);
    root.replaceChildren(main);
    import('./report/report-page').then((m) => { next = m.mountReport(root, window.location.hash); }, () => noScript(root));
  } else {
    import('./main').catch(() => noScript(root));
  }
  window.addEventListener('hashchange', () => {
    if (isSticker() && next) next(window.location.hash);
    else if (isSticker() || (next && window.location.hash.length > 1)) window.location.reload();
  });
}
