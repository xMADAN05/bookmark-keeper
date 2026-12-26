import { getCfg, setCfg } from './core.js';
import { token } from './remote.js';
export const $ = s => document.querySelector(s);
export const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
export const report = e => alert(e.message || e);
addEventListener('unhandledrejection', e => { const s = $('#status'); if (s) s.textContent = 'Error: ' + (e.reason?.message || e.reason); });
const dark = cfg => cfg.theme ? cfg.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
const paint = async () => {
  const on = dark(await getCfg()); document.documentElement.dataset.theme = on ? 'dark' : 'light';
  const box = $('#theme'); if (box) box.checked = on;
};
chrome.storage.onChanged.addListener(c => { if (c.cfg) paint(); });
export async function start(run) {
  await paint();
  const box = $('#theme'); if (box) box.onchange = () => setCfg({ theme: box.checked ? 'dark' : 'light' });
  if ((await getCfg()).signedIn) return run();
  const msg = el('p'), btn = el('button', { className: 'primary', textContent: 'Sign in with Google' });
  btn.onclick = async () => {
    // Chrome closes the popup when the consent window opens, so sign in from a full tab.
    if (location.pathname.endsWith('popup.html')) return chrome.tabs.create({ url: 'manager.html' });
    try { await token(true); await setCfg({ signedIn: true }); location.reload(); } catch (e) { msg.textContent = 'Sign-in failed: ' + e.message; }
  };
  document.body.replaceChildren(el('div', { className: 'gate' }, el('h1', { textContent: 'Bookmark Keeper' }),
    el('p', { textContent: 'Sign in to use your bookmarks and sync them to your Drive.' }), btn, msg));
}
