import { start, $, el } from './ui.js';
import { save, addNew, remove, live, cleanFolder } from './core.js';
let all = [], shown = [], folder = null, tag = null, current = null;
const picked = new Set();
const inside = (r, f) => r.folder === f || r.folder.startsWith(f + '/');
function edit(r) {
  current = r; const f = $('#f'); f.hidden = false;
  for (const k of ['url', 'folder', 'note']) f.elements[k].value = r[k] || '';
  f.elements.title.value = r.title || ''; f.elements.tags.value = (r.tags || []).join(', ');
}
function nav() {
  const paths = new Set();
  for (const r of all) r.folder.split('/').forEach((_, i, p) => r.folder && paths.add(p.slice(0, i + 1).join('/')));
  const item = (label, on, click, depth = 0) => {
    const b = el('button', { textContent: label, onclick: () => { click(); picked.clear(); draw(); } });
    b.style.paddingLeft = 8 + depth * 14 + 'px'; b.setAttribute('aria-current', on); return b;
  };
  $('#nav').replaceChildren(el('h2', { textContent: 'Folders' }), item('All bookmarks', folder === null && !tag, () => { folder = tag = null; }),
    ...[...paths].sort().map(p => item(p.split('/').pop(), folder === p, () => { folder = p; tag = null; }, p.split('/').length - 1)),
    el('h2', { textContent: 'Tags' }), ...[...new Set(all.flatMap(r => r.tags))].sort().map(t => item('#' + t, tag === t, () => { tag = t; folder = null; })));
}
function draw() {
  const q = $('#q').value.toLowerCase();
  shown = all.filter(r => (folder === null || inside(r, folder)) && (!tag || r.tags.includes(tag)) &&
    [r.title, r.url, r.note, r.folder, ...r.tags].join(' ').toLowerCase().includes(q)).sort((a, b) => b.createdAt - a.createdAt);
  for (const id of picked) if (!shown.some(r => r.id === id)) picked.delete(id);
  nav();
  $('#list').replaceChildren(...(shown.length ? shown.map(r => {
    const box = el('input', { type: 'checkbox', checked: picked.has(r.id), ariaLabel: 'Select ' + r.title, onchange: () => box.checked ? picked.add(r.id) : picked.delete(r.id) });
    const link = el('a', { textContent: r.title, target: '_blank', rel: 'noreferrer' });
    if (/^(https?|ftp|file):/i.test(r.url)) link.href = r.url;
    return el('div', { className: 'item' }, box, el('div', {}, link, el('div', { className: 'muted', textContent: [r.url, r.folder, ...r.tags.map(t => '#' + t)].filter(Boolean).join('  ') })),
      el('button', { textContent: 'Edit', onclick: () => edit(r) }));
  }) : [el('p', { textContent: 'Nothing here yet. Add a bookmark or import from Chrome.' })]));
}
const refresh = async () => { all = await live(); draw(); };
const selected = () => all.filter(r => picked.has(r.id));
start(async () => {
  chrome.storage.onChanged.addListener(c => { if (c.items) refresh(); });
  $('#q').oninput = draw;
  $('#every').onchange = e => { picked.clear(); if (e.target.checked) shown.forEach(r => picked.add(r.id)); draw(); };
  $('#add').onclick = () => edit({ folder: folder || '', tags: tag ? [tag] : [] });
  $('#f').onsubmit = async e => {
    e.preventDefault(); const r = { id: current.id || crypto.randomUUID(), createdAt: current.createdAt, ...Object.fromEntries(new FormData(e.target)) };
    current = r; await save([r]);
  };
  $('#del').onclick = async () => { if (picked.size && confirm(`Delete ${picked.size} bookmarks?`)) { await remove([...picked]); picked.clear(); $('#f').hidden = true; } };
  $('#move').onclick = async () => {
    const to = picked.size ? prompt('Move to folder (use / for subfolders)', folder || '') : null;
    if (to !== null) await save(selected().map(r => ({ ...r, folder: to })));
  };
  $('#tag').onclick = async () => {
    const t = picked.size ? prompt('Add tags (comma separated)') : null;
    if (t) await save(selected().map(r => ({ ...r, tags: [...r.tags, ...t.split(',')] })));
  };
  $('#rename').onclick = async () => {
    const from = folder, to = from && cleanFolder(prompt('New folder path', from));
    if (!to) return;
    folder = to; await save(all.filter(r => inside(r, from)).map(r => ({ ...r, folder: to + r.folder.slice(from.length) })));
  };
  $('#import').onclick = async () => {
    const out = [];
    const walk = (n, path) => n.url ? out.push({ url: n.url, title: n.title, folder: path.join('/'), createdAt: n.dateAdded }) :
      n.children?.forEach(c => walk(c, n.title ? [...path, n.title.replaceAll('/', '-')] : path));
    (await chrome.bookmarks.getTree()).forEach(n => walk(n, []));
    alert(`Imported ${await addNew(out)} new bookmarks`);
  };
  await refresh();
});
