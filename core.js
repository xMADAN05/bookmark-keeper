const L = chrome.storage.local;
export const getCfg = async () => (await L.get('cfg')).cfg || {};
export const setCfg = patch => navigator.locks.request('cfg', async () => {
  const cfg = { ...await getCfg(), ...patch }; await L.set({ cfg }); return cfg;
});
export const deviceId = async () => (await getCfg()).deviceId || (await setCfg({ deviceId: crypto.randomUUID().slice(0, 8) })).deviceId;
export const deviceName = async () => (await getCfg()).deviceName || `${(await chrome.runtime.getPlatformInfo()).os} ${await deviceId()}`;
export const load = async () => (await L.get('items')).items || {};
export const everything = async () => Object.values(await load()).filter(r => !r.deleted);
export const live = async () => (await everything()).filter(r => !r.type);
export const notes = async () => (await everything()).filter(r => r.type === 'note');
const mutate = fn => navigator.locks.request('db', async () => {
  const items = await load(); if (fn(items) !== false) await L.set({ items });
});
export const cleanFolder = f => String(f || '').split('/').map(s => s.trim()).filter(Boolean).join('/');
export const cleanTags = t => [...new Set((Array.isArray(t) ? t : String(t || '').split(',')).map(s => String(s).trim()).filter(Boolean))];
function record(r, dev) {
  const now = Date.now();
  if (r.type === 'note') return { id: r.id || crypto.randomUUID(), type: 'note', title: String(r.title || 'Untitled'), text: String(r.text || ''), createdAt: r.createdAt || now, updatedAt: now, deviceId: dev, deleted: false };
  return { id: r.id || crypto.randomUUID(), url: String(r.url), title: String(r.title || r.url), folder: cleanFolder(r.folder),
    tags: cleanTags(r.tags), note: String(r.note || ''), createdAt: r.createdAt || now, updatedAt: now, deviceId: dev, deleted: false };
}
export async function save(list) {
  const dev = await deviceId();
  await mutate(items => list.forEach(r => { const n = record(r, dev); items[n.id] = n; }));
}
export async function addNew(list) {
  const seen = new Set((await live()).map(r => r.folder + '\n' + r.url));
  const fresh = list.filter(r => { const k = cleanFolder(r.folder) + '\n' + r.url; return !seen.has(k) && seen.add(k); });
  await save(fresh.map(r => ({ ...r, id: undefined }))); return fresh.length;
}
const tombstone = (id, dev) => ({ id, deleted: true, updatedAt: Date.now(), deviceId: dev });
export async function remove(ids) {
  const dev = await deviceId();
  await mutate(items => ids.forEach(id => items[id] = tombstone(id, dev)));
}
export const merge = incoming => mutate(items => {
  let changed = false;
  for (const r of incoming) {
    const c = items[r.id];
    if (!c || r.updatedAt > c.updatedAt || (r.updatedAt === c.updatedAt && r.deviceId > c.deviceId)) { items[r.id] = r; changed = true; }
  }
  return changed;
});
const sig = r => JSON.stringify([r.url, r.title, cleanFolder(r.folder), cleanTags(r.tags), r.note || '', r.type, r.text]);
export async function restore(records, replace, dryRun) {
  const dev = await deviceId(), count = { added: 0, changed: 0, removed: 0 };
  await mutate(items => {
    const ids = new Set();
    for (const r of records.filter(r => r && (r.url || r.type === 'note') && !r.deleted)) {
      const n = record(r, dev), c = items[n.id]; ids.add(n.id);
      if (!c || c.deleted) count.added++; else if (sig(c) !== sig(n)) count.changed++; else continue;
      items[n.id] = n;
    }
    if (replace) for (const c of Object.values(items)) if (!c.deleted && !ids.has(c.id) && records.some(r => r.type === c.type)) { items[c.id] = tombstone(c.id, dev); count.removed++; }
    return !dryRun;
  });
  return count;
}
export const toJSONL = list => list.map(r => JSON.stringify(r)).join('\n');
export function parse(text) {
  const t = text.trim();
  if (t.startsWith('[')) return JSON.parse(t);
  return t.split('\n').filter(Boolean).map(l => JSON.parse(l));
}
export const gzip = s => new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
export const gunzip = b => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export function toHTML(list) {
  const root = { kids: Object.create(null), links: [] };
  for (const r of list) {
    let n = root;
    for (const p of r.folder ? r.folder.split('/') : []) n = n.kids[p] ||= { kids: Object.create(null), links: [] };
    n.links.push(r);
  }
  const walk = n => '<DL><p>\n' + Object.entries(n.kids).map(([k, v]) => `<DT><H3>${esc(k)}</H3>\n${walk(v)}`).join('') +
    n.links.map(r => `<DT><A HREF="${esc(r.url)}">${esc(r.title)}</A>\n`).join('') + '</DL><p>\n';
  return '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META CHARSET="UTF-8">\n' + walk(root);
}
export async function localBackup() {
  const url = 'data:application/x-ndjson;charset=utf-8,' + encodeURIComponent(toJSONL(await everything()));
  await chrome.downloads.download({ url, filename: `bookmarks-backup/bookmarks-${new Date().toISOString().slice(0, 10)}.jsonl`, conflictAction: 'overwrite', saveAs: false });
}
