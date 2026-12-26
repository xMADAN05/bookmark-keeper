import { start, $, el, report } from './ui.js';
import { getCfg, setCfg, live, everything, deviceName, parse, gunzip, toJSONL, toHTML, restore, localBackup } from './core.js';
import { sync, listBackups, read, token } from './remote.js';
const say = t => $('#status').textContent = t;
const run = fn => async e => { e?.preventDefault?.(); try { await fn(e); } catch (x) { report(x); } };
async function apply(records) {
  const replace = $('#replace').checked, c = await restore(records, replace, true);
  if (!confirm(`${c.added} to add, ${c.changed} to change, ${c.removed} to delete. A safety backup is saved first. Continue?`)) return;
  await localBackupSafe(); await restore(records, replace); say('Restored');
}
async function localBackupSafe() {
  const url = URL.createObjectURL(new Blob([toJSONL(await everything())]));
  await chrome.downloads.download({ url, filename: `bookmarks-backup/before-restore-${Date.now()}.jsonl` });
}
start(async () => {
  const cfg = await getCfg();
  say(cfg.status || '');
  $('#drive').checked = cfg.drive !== false; $('#drive').onchange = e => setCfg({ drive: e.target.checked });
  $('#auto').checked = cfg.autoBackup !== false; $('#auto').onchange = e => setCfg({ autoBackup: e.target.checked });
  $('#name').value = await deviceName(); $('#name').onchange = async e => { await setCfg({ deviceName: e.target.value.trim() }); await sync(); };
  $('#sync').onclick = run(async () => { say('Syncing...'); say(await sync()); });
  $('#backup').onclick = run(async () => { await localBackup(); say('Backup saved to Downloads/bookmarks-backup'); });
  document.querySelectorAll('[data-x]').forEach(b => b.onclick = run(async () => {
    const x = b.dataset.x, list = x === 'html' ? await live() : await everything(), text = x === 'html' ? toHTML(list) : x === 'json' ? JSON.stringify(list, null, 2) : toJSONL(list);
    await chrome.downloads.download({ url: URL.createObjectURL(new Blob([text])), filename: `bookmarks.${x}`, saveAs: true });
  }));
  $('#file').onchange = run(async e => {
    const file = e.target.files[0]; if (!file) return;
    await apply(parse(file.name.endsWith('.gz') ? await gunzip(await file.arrayBuffer()) : await file.text())); e.target.value = '';
  });
  $('#list').onclick = run(async () => {
    const found = await listBackups(), sel = $('#remote');
    if (!found.length) return say('No remote backups yet');
    sel.replaceChildren(el('option', { textContent: 'Choose a backup', value: '' }), ...found.map(f => el('option', { value: f.id, textContent: f.name })));
    sel.hidden = false;
    sel.onchange = run(async () => { if (sel.value) await apply(await read(sel.value)); sel.value = ''; });
  });
  $('#out').onclick = run(async () => {
    const wipe = confirm('Also erase bookmarks and settings from this computer? OK erases, Cancel keeps them.');
    try { const t = await token(false); await fetch('https://oauth2.googleapis.com/revoke?token=' + t, { method: 'POST' }); } catch {}
    await chrome.identity.clearAllCachedAuthTokens(); await chrome.storage.session.clear();
    if (wipe) await chrome.storage.local.clear(); else await setCfg({ signedIn: false });
    location.reload();
  });
});
