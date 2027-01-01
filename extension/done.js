// Finishing a task: save what was open, close it tab by tab, and keep it in the trash so it can come back.
import { busy, keep } from './tabs.js';
import { load, save } from './vault.js';
import { typedIn } from './typed.js';

const KEEP = 100, DAYS = 30, trim = list => { const n = [0, 0, 0]; return list.filter(x => n[x.extra ? 2 : x.todo ? 1 : 0]++ < KEEP); };   // finished to-dos and extra tabs are counted on their own, so they never push a group out
export const wait = ms => new Promise(r => setTimeout(r, ms));
const fresh = x => Date.now() - x.at < DAYS * 864e5;
export const getTrash = async () => (await load('trash', [])).filter(fresh);
let queue = Promise.resolve();   // one change at a time, so finishing two groups at once never loses one
export const editTrash = change => { const run = queue.then(async () => { const trash = trim(change(await getTrash())); await save('trash', trash); return trash; }); queue = run.catch(() => {}); return run; };
globalThis.document || load('trash', []).then(t => t.every(fresh) || editTrash(x => x)).catch(() => {});   // runs whenever chrome wakes this up: anything older than 30 days is deleted for good

// a page with unsaved work asks first, and chrome waits for the answer. don't wait with it.
export const closeTab = id => Promise.race([chrome.tabs.remove(id).catch(() => {}), wait(1200)]);

// every group in every window, this window's first
export async function listGroups(windowId) {
  const tabs = (await chrome.tabs.query({ windowType: 'normal' })).filter(t => t.groupId !== -1 && !t.incognito), groups = (await chrome.tabGroups.query({})).filter(g => !busy(g));
  return groups.map(g => ({ id: g.id, name: g.title || 'untitled', color: g.color, here: g.windowId === windowId, windowId: g.windowId, tabs: tabs.filter(t => t.groupId === g.id).map(t => ({ id: t.id, url: t.url || t.pendingUrl || '', title: t.title || t.url, active: t.active, index: t.index })) }))
    .filter(g => g.tabs.length).sort((a, b) => b.here - a.here || a.windowId - b.windowId || a.tabs[0].index - b.tabs[0].index);
}

export async function jump(groupId) {
  const [t] = await chrome.tabs.query({ groupId }); if (!t) throw new Error('that group is already gone');
  await chrome.tabGroups.update(groupId, { collapsed: false }); await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true });
  return {};
}

// hold: how long to wait before closing the tab you are looking at. closing it also closes the popup, so it goes last.
export async function finish(groupId, hold = 0) {
  const start = Date.now(), g = await chrome.tabGroups.get(groupId), tabs = await chrome.tabs.query({ groupId });
  if (!tabs.length) throw new Error('that group is already gone');
  if (tabs.some(t => t.incognito)) throw new Error('incognito tabs are left alone');
  const typed = await typedIn(tabs), going = tabs.filter(t => !typed.has(t.id)); if (!going.length) return { name: g.title || 'untitled', closed: 0, kept: tabs.length, typed: typed.size, blind: typed.blind };   // a half-written page stays open
  const item = { id: crypto.randomUUID(), name: g.title || 'untitled', color: g.color, at: start, tabs: going.map(t => ({ id: t.id, url: keep(t.url || t.pendingUrl), title: (t.title || '').slice(0, 300) })) };
  await editTrash(trash => [item, ...trash]);   // saved before anything closes
  const r = await closeTabs(g, going, start + hold); return { id: item.id, name: item.name, ...r, kept: r.kept + typed.size, typed: typed.size, blind: typed.blind };
}
// until: when the tab you are looking at may close
export async function closeTabs(g, tabs, until = 0) {
  if ((await chrome.tabs.query({ windowId: g.windowId })).length === tabs.length) await chrome.tabs.create({ windowId: g.windowId, active: false });   // never close the whole window
  const step = Math.min(140, 900 / tabs.length);
  for (const t of tabs.filter(t => !t.active)) { await closeTab(t.id); await wait(step); }
  const now = tabs.find(t => t.active);
  if (now) { await wait(Math.max(0, until - Date.now())); await closeTab(now.id); }
  await wait(150);
  const kept = (await Promise.all(tabs.map(t => chrome.tabs.get(t.id).then(() => 1, () => 0)))).reduce((a, b) => a + b, 0);
  return { closed: tabs.length - kept, kept };
}

export async function restore(id, windowId) {
  const item = (await getTrash()).find(x => x.id === id);
  if (!item) throw new Error('that one is not in the trash any more');
  const ids = [], failed = [], open = item.extra && new Set((await chrome.windows.getAll({ windowTypes: ['normal'] })).map(w => w.id));
  for (const t of item.tabs) {
    if (await chrome.tabs.get(t.id).then(x => keep(x.url) === t.url, () => false)) continue;   // it never closed
    try {
      const to = item.extra && open.has(t.windowId) ? t.windowId : windowId, tab = await chrome.tabs.create({ windowId: to, url: t.url, active: false }); ids.push(tab.id);
      if (item.extra && t.group) {   // an extra tab goes back to the group it was in, even if that was the group's last one
        const g = (await chrome.tabGroups.query({ windowId: to })).find(g => g.title === t.group), id = await chrome.tabs.group(g ? { groupId: g.id, tabIds: tab.id } : { tabIds: tab.id, createProperties: { windowId: to } }); if (!g) await chrome.tabGroups.update(id, { title: t.group, color: t.color, collapsed: true });
      }
    } catch { failed.push(t); }
  }
  if (ids.length && !item.extra) {
    const same = (await chrome.tabGroups.query({ windowId })).find(g => g.title === item.name);
    const groupId = await chrome.tabs.group(same ? { tabIds: ids, groupId: same.id } : { tabIds: ids, createProperties: { windowId } });
    if (!same) await chrome.tabGroups.update(groupId, { title: item.name, color: item.color, collapsed: false });
  }
  await editTrash(trash => trash.flatMap(x => x.id !== id ? [x] : failed.length ? [{ ...x, tabs: failed }] : []));
  return { name: item.name, restored: ids.length, failed: failed.length, ids };
}
