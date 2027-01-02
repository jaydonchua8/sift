// The trash: what closed in the last 30 days, so it can come back. Only the title and address of each tab, encrypted, on this computer.
//   { id, name, color, at, tabs: [{ url, title }] }, and one of these: leaf: the finished leaf it came from. extra: nothing you finished, like copies and distractions.
//   put: a leaf a chatbot took off the tree
import { addressOf, keep } from './tabs.js';
import { load, save } from './vault.js';

const MOST = 100, DAYS = 30;
export const wait = ms => new Promise(r => setTimeout(r, ms));
const recent = item => Date.now() - item.at < DAYS * 864e5;

// extras are counted on their own, so they never push out something you finished
function trim(list) {
  const kept = { extra: 0, rest: 0 };
  return list.filter(x => kept[x.extra ? 'extra' : 'rest']++ < MOST);
}
export const getTrash = async () => (await load('trash', [])).filter(recent);

let line = Promise.resolve();   // one change at a time
export function editTrash(change) {
  const run = line.then(async () => {
    const trash = trim(change(await getTrash()));
    await save('trash', trash);
    return trash;
  });
  line = run.catch(() => {});
  return run;
}
// anything older than 30 days is deleted for good. this runs whenever chrome wakes the background up
export async function dropOld() {
  if (!(await load('trash', [])).every(recent)) await editTrash(list => list);
}

// what's kept of a tab
export const saved = tab => ({ url: keep(addressOf(tab)), title: (tab.title || '').slice(0, 300) });
export async function toTrash(item) {
  const all = { id: crypto.randomUUID(), at: Date.now(), ...item };
  await editTrash(trash => [all, ...trash]);
  return all.id;
}

// a page with unsaved work asks first, and chrome waits for the answer. don't wait with it
export const closeTab = id => Promise.race([chrome.tabs.remove(id).catch(() => {}), wait(1200)]);

// closes them one after another, so you can see them go. the one in front goes last. gives back the ones that really closed
export async function closeTabs(tabs) {
  const pause = Math.min(90, 700 / Math.max(1, tabs.length));
  for (const t of [...tabs].sort((a, b) => a.active - b.active)) { await closeTab(t.id); await wait(pause); }
  const open = new Set((await chrome.tabs.query({})).map(t => t.id));
  return tabs.filter(t => !open.has(t.id));
}

// opens these again in the background. gives back the ones that opened, with their new ids
export async function reopen(tabs, windowId) {
  const windows = new Set((await chrome.windows.getAll({ windowTypes: ['normal'] })).map(w => w.id)), back = [];
  for (const t of tabs) try {
    const to = windows.has(t.windowId) ? t.windowId : windowId;
    back.push({ ...t, id: (await chrome.tabs.create({ url: t.url, active: false, ...(to != null && { windowId: to }) })).id });
  } catch {}   // an address chrome won't open
  return back;
}
