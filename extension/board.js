// The board on the new tab page. "to do" is one encrypted list on this computer: things you typed, and groups you put away for later with their tabs.
// "doing" isn't saved, it's the tab groups that are open right now. "done" is the trash.
import { listGroups, getTrash, editTrash, closeTab, closeTabs, finish, restore } from './done.js';
import { everyTab, blank, extras, keep, ours } from './tabs.js';
import { load, save } from './vault.js';
import { bare } from './read.js';
import { typedIn } from './typed.js';

const COLORS = ['blue', 'red', 'green', 'orange', 'pink', 'cyan', 'yellow', 'purple', 'grey'], KEEP = 500, clean = s => bare(s).slice(0, 300).trim();
const agreed = async () => (await chrome.storage.local.get('agreed')).agreed === 2, title = name => name.toLowerCase().slice(0, 40).trim(), empty = t => blank(t.url || t.pendingUrl);
const getTodo = () => load('board', []), find = groupId => chrome.tabGroups.get(groupId).catch(() => { throw new Error('that group is already gone'); });
let queue = Promise.resolve();   // one change at a time, so two boards typing at once never lose anything
const editTodo = change => { const run = queue.then(async () => { const list = change(await getTodo()).slice(0, KEEP); await save('board', list); return list; }); queue = run.catch(() => {}); return run; };
const put = (list, x, before) => { const rest = list.filter(y => y.id !== x.id), at = before ? rest.findIndex(y => y.id === before) : -1; return before === null ? [...rest, x] : at < 0 ? [x, ...rest] : [...rest.slice(0, at), x, ...rest.slice(at)]; };   // before: an id, null for the end, nothing for the top

// something you started stays on the list until it's done. while its group is open it shows under "doing". close the group by hand and it's back in "to do"
const isFor = (x, g) => x.group != null && (x.group === g.id || title(x.name) === (g.title ?? g.name ?? '').toLowerCase());

export async function readSaved() {
  const [todo, trash, { before }] = await Promise.all([getTodo(), getTrash(), chrome.storage.session.get('before')]);
  return { list: todo, trash, undo: !!before && Date.now() - (before.at ?? Date.now()) < 30 * 60e3 };   // half an hour later, putting old tabs back would only make a mess
}
export async function readOpen(windowId) {   // nothing about your tabs is read before you say ok in the popup
  if (!(await agreed())) return { ok: false, groups: [], tabs: 0, loose: 0, extra: [] };
  const [groups, tabs, extra] = await Promise.all([listGroups(windowId), everyTab(), extras()]), ids = new Set(extra.map(t => t.id));
  return { ok: true, tabs: tabs.length, loose: tabs.filter(t => t.groupId === -1).length, extra, groups: groups.map(g => ({ ...g, tabs: g.tabs.filter(t => !blank(t.url)).map(t => ids.has(t.id) ? { ...t, extra: true } : t) })) };
}
export const split = (list, groups) => ({ todo: list.filter(x => !groups.some(g => isFor(x, g))), doing: groups.map(g => ({ ...g, task: list.find(x => isFor(x, g))?.id })) });

// a new tab in the group has nothing on it to save. the one in front, or the board you pressed the button on, steps out of the group and stays open
async function stepOut(tabs, here) { for (const t of tabs.filter(empty)) await (t.active || t.id === here ? chrome.tabs.ungroup(t.id) : closeTab(t.id)); }

// to do -> doing. saved tabs open again as a group. something you typed turns this new tab into its group, so what you open next goes with it
async function start({ id, windowId, tabId }) {
  const x = (await getTodo()).find(y => y.id === id); if (!x) throw new Error('that one is gone');
  const used = (await chrome.tabGroups.query({})).map(g => g.color), color = x.color || COLORS.find(c => !used.includes(c)) || 'grey', here = await chrome.tabs.get(tabId).catch(() => null), ids = []; let failed = 0;
  for (const t of x.tabs || []) {
    if (await chrome.tabs.get(t.id).then(y => keep(y.url) === t.url, () => false)) { ids.push(t.id); continue; }   // it never closed
    try { ids.push((await chrome.tabs.create({ windowId, url: t.url, active: false })).id); } catch { failed++; }
  }
  const saved = ids.length; if (x.tabs?.length && !saved) throw new Error("chrome wouldn't open its tabs again");
  if (!saved) ids.push(here?.groupId === -1 && !here.pinned ? here.id : (await chrome.tabs.create({ windowId })).id);
  const group = await chrome.tabs.group({ tabIds: ids, createProperties: { windowId } });
  await chrome.tabGroups.update(group, { title: title(x.name), color, collapsed: false });
  await editTodo(list => list.map(y => y.id === id ? { ...y, color, group } : y));
  if (saved) { await chrome.tabs.update(ids[0], { active: true }); await chrome.windows.update(windowId, { focused: true }); }
  return { group, name: x.name, opened: saved, failed };
}

// doing -> to do. its tabs are saved first, then closed
async function later({ groupId, id, before }, here) {
  if (!(await agreed())) throw new Error('say ok in the popup first');
  const g = await find(groupId), all = await chrome.tabs.query({ groupId }), tabs = all.filter(t => !empty(t));
  if (all.some(t => t.incognito)) throw new Error('incognito tabs are left alone');
  const was = (await getTodo()).find(x => isFor(x, g)), item = { id: was?.id || id || crypto.randomUUID(), name: was?.name || g.title || 'untitled', at: was?.at || Date.now(), ...(was?.bot ? { bot: true } : {}), ...(tabs.length || !was ? { color: g.color, tabs: tabs.map(t => ({ id: t.id, url: keep(t.url || t.pendingUrl), title: (t.title || '').slice(0, 300) })) } : {}) };
  await editTodo(list => put(list, item, before)); await stepOut(all, here);
  const typed = await typedIn(tabs), going = tabs.filter(t => !typed.has(t.id)), r = going.length ? await closeTabs(g, going) : { closed: 0, kept: 0 };   // a half-written page stays open here too
  return { id: item.id, name: item.name, ...r, kept: r.kept + typed.size, typed: typed.size, blind: typed.blind };
}

// doing -> done, from the board or the popup
export async function finishTask(groupId, hold, here) {
  const g = await find(groupId), all = await chrome.tabs.query({ groupId }), off = async () => (await getTodo()).some(x => isFor(x, g)) && editTodo(list => list.filter(x => !isFor(x, g)));
  if (all.some(t => !empty(t))) { await stepOut(all, here); const [r] = await Promise.all([finish(groupId, hold), off()]); return r; }
  await editTrash(trash => [{ id: crypto.randomUUID(), name: g.title || 'untitled', color: g.color, at: Date.now(), tabs: [], todo: true }, ...trash]); await off(); await stepOut(all, here);   // nothing was ever opened for it
  return { name: g.title || 'untitled', closed: 0, kept: 0 };
}

// to do -> done
async function crossOff({ id }) {
  const x = (await getTodo()).find(y => y.id === id); if (!x) return {};
  await editTrash(trash => [{ id, name: x.name, color: x.color || 'grey', at: Date.now(), tabs: x.tabs || [], from: 'todo', ...(x.bot ? { bot: true } : {}), ...(x.tabs?.length ? {} : { todo: true }) }, ...trash.filter(y => y.id !== id)]);
  await editTodo(list => list.filter(y => y.id !== id)); return {};
}

// done -> doing, or back to to do when there are no tabs to open
export async function pullBack(id, windowId, to, before) {
  const x = (await getTrash()).find(y => y.id === id); if (!x) throw new Error('that one is not in the trash any more');
  if (x.tabs.length && to !== 'todo') return restore(id, windowId);
  await editTodo(list => put(list, { id, name: x.name, at: Date.now(), ...(x.bot ? { bot: true } : {}), ...(x.tabs.length ? { color: x.color, tabs: x.tabs } : {}) }, before));
  await editTrash(trash => trash.filter(y => y.id !== id)); return { name: x.name, restored: 0, failed: 0 };
}

// once there's a tree, what you typed here belongs on it. they stay on this list until they're safely there
export const typedOnes = async () => (await getTodo()).filter(x => !x.tabs?.length && x.group == null), letGo = ids => editTodo(list => list.filter(x => !ids.includes(x.id)));

// a chatbot's changes. they come from outside, so they never push your own to-dos off the list, they're marked as not your words, and what they delete goes in the trash
export const fromBot = {
  add: made => editTodo(list => { if (list.length + made.filter(x => !list.some(y => y.id === x.id)).length > KEEP) throw new Error('the list is full. they need to finish something first.'); return [...made.map(x => ({ id: x.id, name: x.name, at: Date.now(), bot: true })), ...list.filter(y => !made.some(x => x.id === y.id))]; }),
  edit: async (id, name) => { let was; await editTodo(list => list.map(x => { if (x.id !== id) return x; was = x.name; return { ...x, name, bot: true }; })); return was; },
  remove: async id => { const x = (await getTodo()).find(y => y.id === id); if (!x) return; await editTrash(trash => [{ id, name: x.name, color: x.color || 'grey', at: Date.now(), tabs: x.tabs || [], from: 'todo', removed: true, ...(x.bot ? { bot: true } : {}), ...(x.tabs?.length ? {} : { todo: true }) }, ...trash.filter(y => y.id !== id)]); await editTodo(list => list.filter(y => y.id !== id)); },
};

// your own list works before you've said ok to reading tabs, so these don't ask
export function boardMessages(msg, from, send) {
  if (!ours(from)) return;
  const run = { start: () => start(msg), later: () => later(msg, from.tab?.id), crossOff: () => crossOff(msg), backToDo: () => pullBack(msg.id, msg.windowId, 'todo', msg.before),
    add: () => clean(msg.name) ? editTodo(list => put(list, { id: msg.id, name: clean(msg.name), at: Date.now() })) : 0,
    edit: () => editTodo(list => list.flatMap(x => x.id !== msg.id ? [x] : clean(msg.name) ? [{ ...x, name: clean(msg.name), bot: undefined }] : [])),
    remove: () => editTodo(list => list.filter(x => x.id !== msg.id)),
    reorder: () => editTodo(list => { const x = list.find(y => y.id === msg.id); return x ? put(list, x, msg.before) : list; }) }[msg.type];
  if (!run) return;
  Promise.resolve().then(run).then(r => send(r ?? {}), e => send({ error: e.message })); return true;
}
