import { sync } from './remote.js';
import { capture } from './tabs-core.js';
import { localBackup, getCfg, everything } from './core.js';
const setup = async () => {
  if (!await chrome.alarms.get('sync')) chrome.alarms.create('sync', { periodInMinutes: 15 });
  if (!await chrome.alarms.get('backup')) chrome.alarms.create('backup', { delayInMinutes: 5, periodInMinutes: 1440 });
};
chrome.runtime.onInstalled.addListener(setup);
chrome.runtime.onStartup.addListener(setup);
const soon = async () => { if (!await chrome.alarms.get('soon')) chrome.alarms.create('soon', { delayInMinutes: 0.5 }); };
chrome.storage.onChanged.addListener(c => { if (c.items || c.tabs) soon(); });
chrome.tabs.onUpdated.addListener((id, info) => { if (info.url || info.title) capture(); });
chrome.tabs.onRemoved.addListener(() => capture());
chrome.runtime.onStartup.addListener(capture);
chrome.runtime.onInstalled.addListener(capture);
chrome.alarms.onAlarm.addListener(async a => {
  if (a.name !== 'backup') return sync();
  const cfg = await getCfg();
  if (cfg.signedIn && cfg.autoBackup !== false && (await everything()).length) await localBackup();
});
