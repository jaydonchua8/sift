// Moving real tabs in Chrome. Every branch has one folded tab group with its name and color, the leaf you're on has an open one of its own,
// and tabs that aren't for anything are in a folded grey one called "later". Also remembers how everything was, so all of it can go back.
import { busy, everyTab, isLater, LATER } from './tabs.js';
import { branches, change, kids, node } from './tree.js';
import { editTree } from './store.js';
import { wait } from './done.js';

// one thing at a time. everything that moves tabs waits for its turn here, so two of them never pull at the same tab. something that hangs only blocks the rest for a while
let line = Promise.resolve();
export function inTurn(f) {
  const run = line.then(f), over = run.then(() => {}, () => {});
  line = Promise.race([over, line.then(() => wait(25000))]);
  return run;
}

// the name a chrome group gets
export const title = name => String(name || '').toLowerCase().slice(0, 40).trim();

// chrome refuses for a moment while you're dragging a tab. it's worth waiting for
export async function patiently(f) {
  for (let tries = 0; ; tries++) try { return await f(); } catch (e) {
    if (tries > 15 || !/right now|dragging/i.test(e.message)) throw e;
    await wait(250);
  }
}
// puts tabs in a group: in this one, or in a new one in that window. a tab, the group or the window can be gone by the time it gets there.
// gives back the group's id, or null if none of the tabs are left
export async function groupTabs(tabIds, { groupId, windowId } = {}) {
  for (let tries = 0; tabIds.length; tries++) try {
    const into = groupId != null ? { groupId } : windowId != null ? { createProperties: { windowId } } : {};
    return await patiently(() => chrome.tabs.group({ tabIds, ...into }));
  } catch (e) {
    if (tries > 4) throw e;
    if (/no group with id/i.test(e.message)) groupId = null;
    else if (/no window with id/i.test(e.message)) windowId = null;
    else if (/no tab with id/i.test(e.message)) {
      const open = new Set((await chrome.tabs.query({})).map(t => t.id));
      tabIds = tabIds.filter(id => open.has(id));
    } else throw e;
  }
  return null;
}
// a group's name, color, and if it's folded. a group with the tab you're looking at can't be folded
export async function dress(id, look) {
  const g = await chrome.tabGroups.get(id).catch(() => null);
  if (!g) return;
  if (look.collapsed && (await chrome.tabs.query({ groupId: id, active: true })).length) look = { ...look, collapsed: false };
  const change = Object.fromEntries(Object.entries(look).filter(([k, v]) => g[k] !== v));
  if (Object.keys(change).length) await patiently(() => chrome.tabGroups.update(id, change)).catch(() => {});
}
export async function foldAll(except = []) {
  for (const g of await chrome.tabGroups.query({})) if (!except.includes(g.id) && !g.collapsed && !busy(g)) await dress(g.id, { collapsed: true });
}

// Puts the open tabs of every unfinished leaf in the group of their branch. The leaf you're locked in on keeps its own group.
// later: tabs to put in "later". windowId: the window you're in, for when it could be either. gives back how many tabs wouldn't move
export async function arrange(t, { windowId, later = [] } = {}) {
  const tabs = new Map((await everyTab()).map(x => [x.id, x])), now = node(t, t.now), taken = new Set(now?.tabs?.map(x => x.id));
  const groups = (await chrome.tabGroups.query({})).filter(g => !busy(g) && g.id !== now?.group);
  const mine = ids => ids.filter(id => tabs.has(id) && !taken.has(id) && taken.add(id));
  const plan = branches(t).map(b => ({
    branch: b, look: { title: title(b.name), color: b.color, collapsed: true },
    old: groups.find(g => g.id === b.group) || groups.find(g => title(g.title) === title(b.name)),
    ids: mine(kids(t, b.id).filter(n => !n.done).flatMap(n => n.tabs || []).map(x => x.id)),
  }));
  plan.push({ look: { title: LATER, color: 'grey', collapsed: true }, old: groups.find(isLater), ids: mine(later) });

  const made = [], ids = new Map(); let failed = 0;
  for (const p of plan) if (p.ids.length) try {
    const home = p.old?.windowId ?? homeOf(p.ids.map(id => tabs.get(id)), windowId), strays = p.ids.filter(id => tabs.get(id).groupId !== p.old?.id);
    const order = id => (tabs.get(id).windowId === home ? 0 : 1e6) + tabs.get(id).index;
    const id = strays.length ? await groupTabs(strays.sort((a, b) => order(a) - order(b)), { groupId: p.old?.id, windowId: home }) : p.old.id;
    if (id == null) continue;
    await dress(id, p.look);
    made.push(id);
    if (p.branch && p.branch.group !== id) ids.set(p.branch.id, id);
  } catch { failed += p.ids.length; }
  await lineUp(made);
  if (ids.size) await editTree(t => [...ids].reduce((t, [id, group]) => node(t, id) ? change(t, id, () => ({ group })) : t, t));
  return failed;
}
// a new group goes in the window that has most of its tabs. the tab you're looking at stays in your window
function homeOf(tabs, windowId) {
  if (tabs.some(t => t.active && t.windowId === windowId)) return windowId;
  const count = new Map();
  for (const t of tabs) count.set(t.windowId, (count.get(t.windowId) || 0) + 1 + (t.windowId === windowId ? .5 : 0));
  return [...count].sort((a, b) => b[1] - a[1])[0][0];
}
// groups stand in the order of the tree, with "later" at the end. if they already do, nothing moves
async function lineUp(ids) {
  const at = new Map();
  for (const t of await chrome.tabs.query({ windowType: 'normal' })) if (!at.has(t.groupId)) at.set(t.groupId, { windowId: t.windowId, index: t.index });
  const windows = Map.groupBy(ids.filter(id => at.has(id)), id => at.get(id).windowId);
  for (const row of windows.values()) {
    if (row.every((id, i) => !i || at.get(row[i - 1]).index < at.get(id).index)) continue;
    for (const id of row) await patiently(() => chrome.tabGroups.move(id, { index: -1 })).catch(() => {});
  }
}

// ---- how everything was ----
export async function snapshot() {
  const [tabs, groups, windows] = await Promise.all([
    chrome.tabs.query({ windowType: 'normal' }), chrome.tabGroups.query({}), chrome.windows.getAll({ windowTypes: ['normal'] }),
  ]);
  const rows = tabs.filter(t => !t.incognito && !t.pinned).sort((a, b) => a.windowId - b.windowId || a.index - b.index);
  return {
    tabs: rows.map(t => [t.id, t.windowId, t.groupId, t.active]),
    groups: groups.map(g => [g.id, g.title, g.color, g.collapsed]),
    windows: windows.filter(w => !w.incognito).map(w => [w.id, w.state === 'normal' ? { left: w.left, top: w.top, width: w.width, height: w.height } : {}]),
  };
}
// every tab that's still open goes back to the window, the place and the group it had. fresh: tabs that closed and were opened again, old id -> new id.
// gives back how many tabs that were
export async function putBack(was, fresh = new Map()) {
  const open = new Map((await chrome.tabs.query({})).map(t => [t.id, t])), off = new Set((await chrome.tabGroups.query({})).filter(busy).map(g => g.id));
  const rows = was.tabs.map(([id, windowId, groupId, active]) => ({ id: fresh.get(id) ?? id, windowId, groupId, active }))
    .filter(r => open.has(r.id) && !open.get(r.id).pinned && !off.has(open.get(r.id).groupId));
  const grouped = rows.filter(r => open.get(r.id).groupId !== -1).map(r => r.id);
  if (grouped.length) await patiently(() => chrome.tabs.ungroup(grouped));
  const windows = new Set((await chrome.windows.getAll({ windowTypes: ['normal'] })).map(w => w.id));
  const front = (await chrome.windows.getLastFocused({ windowTypes: ['normal'] }).catch(() => null))?.id;
  for (const [old, box] of was.windows) {
    const mine = rows.filter(r => r.windowId === old), ids = mine.map(r => r.id);
    if (!ids.length) continue;
    let to = old;
    if (!windows.has(old)) {   // that window closed when its last tab left
      const make = more => chrome.windows.create({ tabId: ids[0], focused: false, ...more });
      to = (await patiently(() => make(box).catch(() => make({})))).id;
    }
    const pinned = (await chrome.tabs.query({ windowId: to, pinned: true })).length;
    await patiently(() => chrome.tabs.move(ids, { windowId: to, index: pinned }));
    const folded = [];
    for (const [gid, title, color, collapsed] of was.groups) {
      const id = await groupTabs(mine.filter(r => r.groupId === gid).map(r => r.id), { windowId: to });
      if (id == null) continue;
      await dress(id, { title, color });
      if (collapsed) folded.push(id);
    }
    const looking = mine.find(r => r.active);
    if (looking && to !== front) await chrome.tabs.update(looking.id, { active: true }).catch(() => {});
    for (const id of folded) await dress(id, { collapsed: true });
  }
  return rows.length;
}
