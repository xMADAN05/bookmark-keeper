import { start, $, el } from './ui.js';
import { deviceName } from './core.js';
import { sync } from './remote.js';
const shown = new Set();
async function reopen(list) {
  const windows = Object.groupBy(list, t => t.window);
  for (const group of Object.values(windows)) await chrome.windows.create({ url: group.map(t => t.url).filter(u => /^(https?|file):/.test(u)) });
}
function snapshot(key, label, list) {
  const d = el('details', { open: shown.has(key), ontoggle: () => d.open ? shown.add(key) : shown.delete(key) },
    el('summary', { textContent: `${label}: ${list.length} tabs` }),
    el('button', { textContent: 'Open all', disabled: !list.length, onclick: () => reopen(list) }),
    el('ul', {}, ...list.map(t => el('li', {}, el('a', { textContent: t.title, href: /^https?:/.test(t.url) ? t.url : '#', target: '_blank', rel: 'noreferrer' })))));
  return d;
}
async function draw() {
  const { tabs, remoteTabs = [] } = await chrome.storage.local.get(['tabs', 'remoteTabs']);
  const all = [{ ...tabs, id: 'me', name: `${await deviceName()} (this device)` }, ...remoteTabs];
  $('#devices').replaceChildren(...all.map(d => el('section', {}, el('h2', { textContent: d.name }),
    snapshot(d.id, `Last seen ${d.at ? new Date(d.at).toLocaleString() : 'never'}`, d.current || []),
    ...(d.history || []).map(h => snapshot(d.id + h.at, `Earlier, ${new Date(h.at).toLocaleString()}`, h.tabs)))));
}
start(async () => {
  $('#sync').onclick = async () => { $('#status').textContent = 'Syncing...'; $('#status').textContent = await sync(); };
  chrome.storage.onChanged.addListener(c => { if (c.tabs || c.remoteTabs) draw(); });
  await draw();
});
