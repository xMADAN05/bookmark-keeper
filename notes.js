import { start, $, el } from './ui.js';
import { save, remove, notes } from './core.js';
let list = [], id = null, timer;
async function draw() {
  list = (await notes()).sort((a, b) => b.updatedAt - a.updatedAt);
  id ||= list[0]?.id || crypto.randomUUID();
  const n = list.find(x => x.id === id);
  $('#pick').replaceChildren(...(n ? [] : [el('option', { value: id, textContent: 'New note' })]), ...list.map(x => el('option', { value: x.id, textContent: x.title })));
  $('#pick').value = id;
  if (!['title', 'text'].includes(document.activeElement.id) && !timer) { $('#title').value = n?.title || ''; $('#text').value = n?.text || ''; }
}
async function flush() {
  if (!timer) return;
  clearTimeout(timer); timer = null;
  await save([{ id, type: 'note', title: $('#title').value, text: $('#text').value, createdAt: list.find(x => x.id === id)?.createdAt }]);
  $('#status').textContent = 'Saved';
}
const open = async next => { await flush(); id = next; document.activeElement.blur(); await draw(); };
start(async () => {
  $('#title').oninput = $('#text').oninput = () => { clearTimeout(timer); timer = setTimeout(flush, 500); $('#status').textContent = ''; };
  $('#title').onblur = $('#text').onblur = flush;
  $('#pick').onchange = e => open(e.target.value);
  $('#new').onclick = () => open(crypto.randomUUID());
  $('#del').onclick = async () => { if (confirm('Delete this note?')) { clearTimeout(timer); timer = null; await remove([id]); await open(null); } };
  $('#txt').onclick = async () => { await flush(); el('a', { href: URL.createObjectURL(new Blob([$('#text').value], { type: 'text/plain' })), download: ($('#title').value || 'note').replace(/[^\w -]+/g, '_') + '.txt' }).click(); };
  chrome.storage.onChanged.addListener(c => { if (c.items) draw(); });
  await draw();
});
