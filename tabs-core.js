// Keeps the current tab list plus earlier snapshots, so closed tabs can be reopened.
export const capture = () => navigator.locks.request('tabs', async () => {
  const open = (await chrome.tabs.query({})).filter(t => !t.incognito && /^(https?|file):/.test(t.url || t.pendingUrl || ''))
    .map(t => ({ url: t.url || t.pendingUrl, title: t.title || t.url, window: t.windowId }));
  const { tabs = { at: 0, current: [], history: [] } } = await chrome.storage.local.get('tabs');
  const { started, pushed = 0 } = await chrome.storage.session.get(['started', 'pushed']);
  const urls = list => JSON.stringify(list.map(t => t.url));
  if (started && urls(open) === urls(tabs.current)) return;
  const have = new Set(open.map(t => t.url)), lost = tabs.current.some(t => !have.has(t.url)), now = Date.now();
  // Snapshot before tabs disappear; the 2 minute gap stops a mass close from filling the history.
  if (tabs.current.length && (!started || (lost && now - pushed > 120000))) {
    if (urls(tabs.history[0]?.tabs || []) !== urls(tabs.current)) tabs.history = [{ at: tabs.at, tabs: tabs.current }, ...tabs.history].slice(0, 30);
    await chrome.storage.session.set({ pushed: now });
  }
  await chrome.storage.local.set({ tabs: { ...tabs, at: now, current: open } });
  await chrome.storage.session.set({ started: true });
});
