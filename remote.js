import { getCfg, setCfg, deviceId, deviceName, load, merge, toJSONL, parse, gzip, gunzip } from './core.js';
const ok = async r => { if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`); return r; };

// Google Drive (private app data folder)
export const token = async interactive => (await chrome.identity.getAuthToken({ interactive })).token;
async function g(url, opt = {}, retry = true) {
  const t = await token(false);
  const r = await fetch('https://www.googleapis.com' + url, { ...opt, headers: { ...opt.headers, Authorization: 'Bearer ' + t } });
  if (r.status === 401 && retry) { await chrome.identity.removeCachedAuthToken({ token: t }); return g(url, opt, false); }
  return ok(r);
}
const drive = {
  async list() {
    let out = [], page = '';
    do {
      const j = await (await g(`/drive/v3/files?spaces=appDataFolder&pageSize=1000&fields=nextPageToken,files(id,name)&pageToken=${page}`)).json();
      out = out.concat(j.files); page = j.nextPageToken;
    } while (page);
    return out;
  },
  get: async id => (await g(`/drive/v3/files/${id}?alt=media`)).arrayBuffer(),
  async put(name, bytes, id) {
    if (id) return g(`/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', body: bytes });
    const b = 'bk' + crypto.randomUUID();
    const body = new Blob([`--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify({ name, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/gzip\r\n\r\n`, bytes, `\r\n--${b}--`]);
    return g('/upload/drive/v3/files?uploadType=multipart', { method: 'POST', body, headers: { 'Content-Type': 'multipart/related; boundary=' + b } });
  },
  del: id => g(`/drive/v3/files/${id}`, { method: 'DELETE' })
};

export const read = async id => parse(await gunzip(await drive.get(id)));

// Each device writes only its own files and reads everyone else's, so no write can clobber another device.
export const sync = () => navigator.locks.request('sync', async () => {
  const cfg = await getCfg();
  if (!cfg.signedIn || cfg.drive === false) return 'Drive sync is off';
  let status;
  try {
    const dev = await deviceId(), files = await drive.list(), others = [];
    const put = (name, bytes) => drive.put(name, bytes, files.find(f => f.name === name)?.id);
    for (const f of files) {
      if (f.name.startsWith('device-') && f.name !== `device-${dev}.jsonl.gz`) await merge(await read(f.id));
      if (f.name.startsWith('tabs-') && f.name !== `tabs-${dev}.json.gz`) others.push(JSON.parse(await gunzip(await drive.get(f.id))));
    }
    await chrome.storage.local.set({ remoteTabs: others });
    const bytes = await gzip(toJSONL(Object.values(await load())));
    await put(`device-${dev}.jsonl.gz`, bytes);
    const { tabs } = await chrome.storage.local.get('tabs');
    if (tabs) await put(`tabs-${dev}.json.gz`, await gzip(JSON.stringify({ ...tabs, id: dev, name: await deviceName() })));
    const today = `backup-${new Date().toISOString().slice(0, 10)}-${dev}.jsonl.gz`;
    await put(today, bytes);
    const old = files.filter(f => f.name.startsWith('backup-') && f.name.endsWith(`-${dev}.jsonl.gz`) && f.name !== today)
      .sort((a, b) => b.name.localeCompare(a.name)).slice(29);
    for (const f of old) await drive.del(f.id);
    status = 'Drive synced';
  } catch (e) { status = 'Drive failed: ' + e.message; }
  status += ` (${new Date().toLocaleTimeString()})`;
  await setCfg({ status }); return status;
});
export const listBackups = async () => (await drive.list()).filter(f => f.name.startsWith('backup-')).sort((a, b) => b.name.localeCompare(a.name));
