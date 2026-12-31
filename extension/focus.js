// One step at a time. Keeps the tree, opens a step's tabs, tucks the rest away, and asks about tabs that don't fit.
import * as T from './tree.js';
import { finishTask } from './board.js';
import { closeTab } from './done.js';
import { busy, blank, everyTab, keep, ours } from './tabs.js';
import { closest } from './tasks.js';
import { readPages } from './read.js';
import { ask } from './ai.js';
import { load, save } from './vault.js';
import { getForest } from './focus-read.js';
import { KINDS } from './bloom.js';

const EMPTY = { nodes: [], now: null, parked: [] }, web = u => /^https?:/.test(u || ''), title = n => n.name.toLowerCase().slice(0, 40).trim();
export const getTree = async () => ({ ...EMPTY, ...await load('tree', EMPTY) });
let queue = Promise.resolve();   // one change at a time
export const editTree = f => { const run = queue.then(async () => { const was = await getTree(), t = await f(was); if (t !== was) await save('tree', t); return t; }); queue = run.catch(() => {}); return run; };
const must = (t, id) => { const n = T.node(t, id); if (!n) throw new Error('that one is gone'); return n; };

// ---- a step's tabs. groups get new numbers when chrome restarts, so a step also knows its group by name ----
async function groupOf(n) {
  if (n.group == null) return null; const all = (await chrome.tabGroups.query({})).filter(g => !busy(g));
  return all.find(g => g.id === n.group && g.title?.toLowerCase() === title(n)) || all.find(g => g.title?.toLowerCase() === title(n)) || null;
}
export async function stepGroup(id) { const n = T.node(await getTree(), id); return n ? (await groupOf(n))?.id ?? null : null; }
export async function nowGroup() { const t = await getTree(), n = t.now && T.node(t, t.now); return n ? (await groupOf(n))?.id ?? null : null; }
async function remember(id) {   // what's open for a step, so it can come back after a restart
  const n = T.node(await getTree(), id), g = n && await groupOf(n); if (!g) return; const tabs = (await chrome.tabs.query({ groupId: g.id })).filter(t => web(t.url) && !t.incognito).slice(0, 60).map(t => ({ url: keep(t.url), title: (t.title || '').slice(0, 160) }));
  if (tabs.length) await editTree(t => T.node(t, id) ? T.change(t, id, () => ({ tabs, group: g.id })) : t);
}
async function join(id, tabIds, windowId) {
  const t = await getTree(), n = must(t, id), g = await groupOf(n), group = await chrome.tabs.group(g ? { groupId: g.id, tabIds } : { tabIds, createProperties: { windowId } });
  if (!g) await chrome.tabGroups.update(group, { title: title(n), color: T.colorOf(t, id), collapsed: false });
  await editTree(t => T.node(t, id) ? T.change(t, id, () => ({ group })) : t); await remember(id); return group;
}
async function tuck(keep) { for (const g of await chrome.tabGroups.query({})) if (g.id !== keep && !g.collapsed && !busy(g)) await chrome.tabGroups.update(g.id, { collapsed: true }).catch(() => {}); }
const clearStrays = async () => { await chrome.storage.session.set({ strays: [], opened: [] }); mark(); };   // only tabs opened from here on can be drift

export async function focus(id, windowId) {
  let t = await getTree(), n = must(t, id); if (n.maybe) { t = await editTree(t => T.accept(t, id)); n = must(t, id); }
  if (!T.isLeaf(t, id)) { n = T.steps(t, id).find(x => !x.done); if (!n) throw new Error('every step in that branch is done'); }
  if (t.now && t.now !== n.id) await remember(t.now);
  const w = windowId ?? (await chrome.windows.getLastFocused({ windowTypes: ['normal'] })).id; let g = await groupOf(n), opened = 0;
  if (!g && n.tabs?.length) { const ids = []; for (const x of n.tabs) try { ids.push((await chrome.tabs.create({ windowId: w, url: x.url, active: false })).id); } catch {} if (ids.length) { opened = ids.length; g = { id: await join(n.id, ids, w) }; } }
  await editTree(t => ({ ...T.change(t, n.id, () => ({ done: 0 })), now: n.id })); await clearStrays();
  if (g) { await chrome.tabGroups.update(g.id, { collapsed: false }).catch(() => {}); const [first] = await chrome.tabs.query({ groupId: g.id }); if (first) { await chrome.tabs.update(first.id, { active: true }); await chrome.windows.update(first.windowId, { focused: true }); } }
  await tuck(g?.id); return { id: n.id, name: n.name, opened };
}
// done: its tabs close into the trash, the branch fills in, and the next one in the same branch starts by itself. a new branch waits for you
export async function finishStep(id, here, windowId) {
  let t = await getTree(); const n = must(t, id); if (!T.isLeaf(t, id)) throw new Error('that one still has steps under it');
  await remember(id); const g = await groupOf(n), was = T.path(t, id).filter(x => T.finished(t, x.id)).map(x => x.id);
  t = await editTree(t => ({ ...T.change(t, id, () => ({ done: Date.now(), group: null })), now: t.now === id ? null : t.now }));
  const branches = T.path(t, id).slice(0, -1).filter(x => T.finished(t, x.id) && !was.includes(x.id)).reverse().map(x => x.name), after = T.next(t, id);
  let closed = 0; if (g) closed = (await finishTask(g.id, 0, here)).closed; let started = null;
  if (after && after.in === n.in && after.in !== null) started = await focus(after.id, windowId).catch(() => null); else await clearStrays();
  return { name: n.name, closed, branches, all: T.finished(t, null), next: after && { id: after.id, name: after.name, path: T.path(t, after.id).slice(0, -1).map(x => x.name) }, started };
}

// ---- drift: a new tab that isn't in any group while you're on a step. it never blocks or moves anything it isn't sure about ----
async function mark() { const { strays = [] } = await chrome.storage.session.get('strays'), t = await getTree(), n = t.now ? strays.length : 0; await chrome.action.setBadgeBackgroundColor({ color: '#111' }); await chrome.action.setBadgeText({ text: n ? String(n) : '' }); }
let line = Promise.resolve(); const editStrays = f => line = line.then(async () => { const { strays = [] } = await chrome.storage.session.get('strays'); await chrome.storage.session.set({ strays: f(strays).slice(-20) }); await mark(); }).catch(() => {});
const timers = new Map(), fresh = async id => ((await chrome.storage.session.get('opened')).opened || []).includes(id);
chrome.tabs.onCreated.addListener(async tab => { const { opened = [] } = await chrome.storage.session.get('opened'); await chrome.storage.session.set({ opened: [...opened, tab.id].slice(-300) }); });
async function look(id) {
  const t = await getTree(), n = t.now && T.node(t, t.now); if (!n || (await chrome.storage.local.get('agreed')).agreed !== 2 || !await fresh(id)) return;
  const tab = (await everyTab()).find(x => x.id === id); if (!tab || tab.groupId !== -1 || !web(tab.url)) return editStrays(l => l.filter(x => x.id !== id));
  const g = await groupOf(n), mine = g ? (await everyTab()).filter(x => x.groupId === g.id) : [], [me, ...rest] = await readPages([tab, ...mine]), hint = { id: 0, url: '', title: T.path(t, n.id).map(x => x.name).join(' ') };
  if (closest(me, [{ name: 'step', tabs: [hint, ...rest] }]) === 'step') { if ((await getTree()).now === n.id) await join(n.id, [id], tab.windowId).catch(() => {}); return editStrays(l => l.filter(x => x.id !== id)); }
  if ((await getTree()).now === n.id) await editStrays(l => [...l.filter(x => x.id !== id), { id, title: (tab.title || tab.url).slice(0, 160), url: keep(tab.url) }]);
}
chrome.tabs.onUpdated.addListener((id, c) => { if (c.status !== 'complete' && c.groupId === undefined) return; if (!timers.has(id)) timers.set(id, setTimeout(() => { timers.delete(id); look(id).catch(() => {}); keepUp(); }, 1800)); });   // the wait isn't started over, or a page that changes all the time would never be looked at
chrome.tabs.onRemoved.addListener((id, x) => { clearTimeout(timers.get(id)); timers.delete(id); editStrays(l => l.filter(y => y.id !== id)); if (!x.isWindowClosing) keepUp(); });
let soon = 0; const keepUp = () => { soon ||= setTimeout(async () => { soon = 0; const { now } = await getTree(); if (now) await remember(now).catch(() => {}); }, 900); };

// ---- filling in the tree with chrome's ai or your own key ----
const PLAN = `You turn what somebody wants to get done into a tree of steps.
- The top is why they're doing it, 2 to 4 words, like "make money" or "do well in school". Put wants with the same reason together.
- Under it, the things to do, close to their own words.
- Under each, 2 to 6 steps in the order to do them. Each takes one sitting and starts with a verb. Under 8 words. Only what's really needed.
- Never make up facts, names or dates they didn't give.
Reply with JSON only: {"goals":[{"why":"...","tasks":[{"name":"...","steps":["..."]}]}]}`;
const str = { type: 'string' }, list = items => ({ type: 'array', items }), obj = p => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false }), SHAPE = obj({ goals: list(obj({ why: str, tasks: list(obj({ name: str, steps: list(str) })) })) });
export async function plan(text) {
  text = String(text || '').trim().slice(0, 4000); if (!text) throw new Error('write what you want to get done first'); const cfg = { provider: 'auto', model: 'claude-haiku-5-5', ...await chrome.storage.local.get(['provider', 'model']), apiKey: await load('apiKey', '').catch(() => '') };
  const r = await ask(PLAN, async (who, say) => { const got = JSON.parse((await say([{ role: 'user', content: `What they want to get done:\n${text}` }], 60)).match(/\{[\s\S]*\}/)?.[0] || 'null'); if (!Array.isArray(got?.goals) || !got.goals.length) throw new Error("the ai's answer didn't make sense. try again."); return { goals: got.goals }; }, cfg, SHAPE);
  const each = x => Array.isArray(x) ? x : []; await editTree(t => T.grow(t, r.goals.map(g => ({ name: g?.why, steps: each(g?.tasks).map(k => ({ name: k?.name, steps: each(k?.steps).map(name => ({ name })) })) })), null, true)); return { by: r.provider };
}

// ---- messages from the new tab page, the side panel and the popup ----
export function treeMessages(m, from, send) {
  if (from.id !== chrome.runtime.id || !ours(from) || typeof m?.type !== 'string' || !m.type.startsWith('tree:')) return;
  const w = m.windowId ?? from.tab?.windowId, strayOut = id => editStrays(l => l.filter(x => x.id !== id));
  const run = {
    add: () => editTree(t => T.add(t, m.name, m.in ?? null, { id: m.id })), rename: () => editTree(t => T.tidy(m.name) ? T.change(t, m.id, () => ({ name: T.tidy(m.name) })) : T.remove(t, m.id)), remove: () => editTree(t => T.remove(t, m.id)), move: () => editTree(t => T.move(t, m.id, m.by)),
    accept: () => editTree(t => m.id ? T.accept(t, m.id) : T.acceptAll(t)), reject: () => editTree(t => T.reject(t, m.id)), paste: async () => { const got = T.parse(m.text); if (!got.length) throw new Error("i couldn't find a list in that"); await editTree(t => T.grow(t, got, null, true)); }, plan: () => plan(m.text),
    // the forest is saved first, so a tree can't get lost on the way
    plant: () => editTree(async t => { const f = await getForest(), r = T.plant(t, m.id ?? null, KINDS[f.length % KINDS.length]); await save('forest', [...f, r.planted].slice(-300)); return r.tree; }), dig: () => editTree(async t => { const f = await getForest(), x = f.find(x => x.id === m.id); if (!x) throw new Error('that one is gone'); const r = T.dig(t, x); await save('tree', r); await save('forest', f.filter(y => y !== x)); return r; }), cut: () => editTree(async t => { await save('forest', (await getForest()).filter(x => x.id !== m.id)); return t; }),
    focus: () => focus(m.id, w), pause: async () => { const { now } = await getTree(); if (now) await remember(now); await editTree(t => ({ ...t, now: null })); await clearStrays(); }, done: () => finishStep(m.id, from.tab?.id, w), undone: () => editTree(t => T.change(t, m.id, () => ({ done: 0 }))),
    keep: async () => { const { now } = await getTree(), tab = await chrome.tabs.get(m.tabId).catch(() => null); await strayOut(m.tabId); if (now && tab) await join(now, [tab.id], tab.windowId); },
    park: async () => { const tab = await chrome.tabs.get(m.tabId).catch(() => null); await strayOut(m.tabId); if (!tab || tab.incognito || !web(tab.url)) return; const url = keep(tab.url); await editTree(t => ({ ...t, parked: [{ url, title: (tab.title || url).slice(0, 160), at: Date.now() }, ...t.parked.filter(p => p.url !== url)].slice(0, 200) })); if ((await chrome.tabs.query({ windowId: tab.windowId })).length < 2) await chrome.tabs.create({ windowId: tab.windowId }); await closeTab(tab.id); },
    unpark: async () => { const p = (await getTree()).parked.find(p => p.url === m.url); if (!p) return; if (m.open) await chrome.tabs.create({ windowId: w, url: p.url }); await editTree(t => ({ ...t, parked: t.parked.filter(x => x.url !== m.url) })); },
  }[m.type.slice(5)];
  if (!run) return; const reads = ['focus', 'done', 'keep', 'park', 'plan', 'unpark'].includes(m.type.slice(5));
  (async () => { if (reads && (await chrome.storage.local.get('agreed')).agreed !== 2) throw new Error('click the sift icon and say ok first'); const r = await run(); return r?.nodes ? {} : r ?? {}; })().then(send, e => send({ error: e.message })); return true;
}
// finishing its group on the board, in the popup or from a chatbot finishes the step too
export async function groupDone(groupId) { const t = await getTree(), n = t.nodes.find(n => n.group === groupId && !n.done && T.isLeaf(t, n.id)); if (n) await editTree(t => ({ ...T.change(t, n.id, () => ({ done: Date.now(), group: null })), now: t.now === n.id ? null : t.now })); }
