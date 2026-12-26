import { start, $, el } from './ui.js';
import { save, addNew, live, getCfg } from './core.js';
start(async () => {
  const f = $('#f'), [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  f.elements.title.value = tab?.title || ''; f.url.value = tab?.url || '';
  $('#folders').append(...[...new Set((await live()).map(r => r.folder))].filter(Boolean).map(value => el('option', { value })));
  $('#status').textContent = (await getCfg()).status || '';
  f.onsubmit = async e => { e.preventDefault(); await save([Object.fromEntries(new FormData(f))]); $('#status').textContent = 'Saved'; };
  $('#all').onclick = async () => {
    const tabs = await chrome.tabs.query({ currentWindow: true });
    const n = await addNew(tabs.filter(t => /^https?:/.test(t.url)).map(t => ({ url: t.url, title: t.title, folder: f.folder.value })));
    $('#status').textContent = `Saved ${n} new tabs`;
  };
  $('#open').onclick = () => chrome.tabs.create({ url: 'manager.html' });
});
