// One step at a time. Keeps the tree, opens a step's tabs, tucks the rest away, and asks about tabs that don't fit.
import * as T from './tree.js';
import { finishTask, typedOnes, letGo } from './board.js';
import { closeTab, restore } from './done.js';
import { busy, blank, everyTab, keep, ours, pageKey } from './tabs.js';
import { judge } from './fit.js';
import { place, spots } from './kinds.js';
import { typedIn } from './typed.js';
import { starter, stepsFor, CARE } from './starter.js';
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
const clearStrays = async () => { await chrome.storage.session.set({ strays: [], opened: [], born: [], old: [], kept: [], good: {}, out: {} }); mark(); };   // only tabs opened from here on can be drift

export async function focus(id, windowId) {
  let t = await getTree(), n = must(t, id); if (n.maybe) { t = await editTree(t => T.accept(t, id)); n = must(t, id); }
  if (!T.isLeaf(t, id)) { n = T.steps(t, id).find(x => !x.done); if (!n) throw new Error('every step in that branch is done'); }
  if (t.now && t.now !== n.id) await remember(t.now);
  const w = windowId ?? (await chrome.windows.getLastFocused({ windowTypes: ['normal'] })).id; let g = await groupOf(n), opened = 0;
  if (!g && n.tabs?.length) {   // what's still open comes along as it is. only what's gone is opened again
    const ids = [], loose = (await everyTab()).filter(x => x.groupId === -1 && (x.windowId === w || !x.active)); for (const x of n.tabs) { const at = loose.findIndex(y => pageKey(y.url) === pageKey(x.url)); if (at >= 0) ids.push(loose.splice(at, 1)[0].id); else try { ids.push((await chrome.tabs.create({ windowId: w, url: x.url, active: false })).id); opened++; } catch {} }
    if (ids.length) g = { id: await join(n.id, ids, w) };
  }
  await editTree(t => ({ ...T.change(t, n.id, () => ({ done: 0 })), now: n.id, paused: null })); await clearStrays();
  if (g) { await chrome.tabGroups.update(g.id, { collapsed: false }).catch(() => {}); const [first] = await chrome.tabs.query({ groupId: g.id }); if (first) { await chrome.tabs.update(first.id, { active: true }); await chrome.windows.update(first.windowId, { focused: true }); } }
  await tuck(g?.id); return { id: n.id, name: n.name, opened };
}
// where you make the thing, or hand it in. the next step of the same goal needs it too, so it comes along
const DESK = spots(`docs.google.com/document docs.google.com/spreadsheets docs.google.com/presentation notion coda airtable overleaf figma canva miro lucid office sharepoint onedrive.live.com github gitlab replit codesandbox stackblitz codepen colab.research.google.com kaggle deepnote vscode.dev ~canvas gradescope ~prairielearn ~prairietest ~moodle blackboard brightspace ~d2l classroom.google.com webassign zybooks mheducation turnitin commonapp`);
// done: its tabs close into the trash, the branch fills in, and the next one in the same branch starts by itself. a new branch waits for you
export async function finishStep(id, here, windowId) {
  let t = await getTree(); const n = must(t, id); if (!T.isLeaf(t, id)) throw new Error('that one still has steps under it');
  await remember(id); const g = await groupOf(n), was = T.path(t, id).filter(x => T.finished(t, x.id)).map(x => x.id);
  t = await editTree(t => ({ ...T.change(t, id, () => ({ done: Date.now(), group: null })), now: t.now === id ? null : t.now, paused: t.paused === id ? null : t.paused }));
  const branches = T.path(t, id).slice(0, -1).filter(x => T.finished(t, x.id) && !was.includes(x.id)).reverse().map(x => x.name), after = T.next(t, id), on = after && after.in === n.in && after.in !== null, tabs = g ? await chrome.tabs.query({ groupId: g.id }) : [], typed = await typedIn(tabs), along = on ? tabs.filter(x => typed.has(x.id) || DESK(place(x.url || ''))) : [];
  let started = null, put = { closed: 0 }; await chrome.storage.session.remove('putaway'); if (on) started = await focus(after.id, windowId).catch(() => null);
  if (started && along.length) { await join(after.id, along.map(x => x.id), along[0].windowId).catch(() => {}); const now = along.find(x => x.active) || along[0]; if (!here) await chrome.tabs.update(now.id, { active: true }).catch(() => {}); }
  if (g && (await chrome.tabs.query({ groupId: g.id })).length) put = await finishTask(g.id, 0, here).catch(() => put); if (!on) await clearStrays();
  if (put.closed) await chrome.storage.session.set({ putaway: { id: put.id, n: put.closed, at: Date.now() } });   // in case one of them was still needed
  return { name: n.name, closed: put.closed, along: along.length, typed: typed.size, blind: typed.blind, branches, all: T.finished(t, null), next: after && { id: after.id, name: after.name, path: T.path(t, after.id).slice(0, -1).map(x => x.name) }, started };
}

// ---- drift: a new tab that isn't in any group while you're on a step. it never blocks or moves anything it isn't sure about ----
async function mark() { const { strays = [] } = await chrome.storage.session.get('strays'), t = await getTree(), n = t.now ? strays.length : 0; await chrome.action.setBadgeBackgroundColor({ color: '#111' }); await chrome.action.setBadgeText({ text: n ? String(n) : '' }); }
// what it has to remember until the step is over, or chrome closes. one change at a time
//   strays: the questions that are open. opened: tabs opened since the step started. born: the ones chrome put in a group by itself, because a link in there opened them. old: ones that were already there, and you went to
//   kept: sites you said yes to. out: tabs you took out of the step. good: the last page each of the step's tabs was on that belonged there
let line = Promise.resolve(); const jot = (key, none, f) => line = line.then(async () => { const was = (await chrome.storage.session.get(key))[key] ?? none; await chrome.storage.session.set({ [key]: f(was) }); }).catch(() => {}), plus = (key, x, n) => jot(key, [], l => [...l.filter(y => y !== x), x].slice(-n)), fine = (id, url) => jot('good', {}, m => Object.fromEntries([...Object.entries(m).filter(([k]) => k !== String(id)), [id, keep(url)]].slice(-200)));
const editStrays = f => { const run = jot('strays', [], l => f(l).slice(-20)); line = run.then(mark).catch(() => {}); return line; };
const timers = new Map(); chrome.tabs.onCreated.addListener(tab => { plus('opened', tab.id, 300); if (tab.groupId !== -1) plus('born', tab.id, 300); });
async function look(id) {
  const t = await getTree(), n = t.now && T.node(t, t.now); if (!n || (await chrome.storage.local.get('agreed')).agreed !== 2) return;
  const all = await everyTab(), tab = all.find(x => x.id === id), drop = () => editStrays(l => l.filter(x => x.id !== id)); if (!tab || !web(tab.url)) return drop();
  const g = await groupOf(n), inside = !!g && tab.groupId === g.id; if (tab.groupId !== -1 && !inside) return drop();   // it has a group of its own
  const { opened = [], born = [], old = [], kept = [], good = {}, out = {} } = await chrome.storage.session.get(['opened', 'born', 'old', 'kept', 'good', 'out']), host = place(tab.url).host, url = keep(tab.url), was = good[id]; if (!inside && (out[id] === url || !opened.includes(id)) || inside && was === url) return inside ? drop() : undefined;
  if (kept.includes(host)) { if (!inside) await join(n.id, [id], tab.windowId).catch(() => {}); await fine(id, url); return drop(); }
  const mine = g ? all.filter(x => x.groupId === g.id && x.id !== id) : [], [me, ...rest] = await readPages([tab, ...mine]), kin = T.steps(t, n.in ?? n.id).filter(x => x.id !== n.id && x.tabs?.length).flatMap(x => x.tabs).slice(-40).map((x, i) => ({ id: `kin ${i}`, url: x.url, title: x.title })),   // kin: what the steps next to this one had open
    names = id => T.path(t, id).map(x => x.name), top = T.path(t, n.id)[0].id, others = T.kids(t, null).filter(g => g.id !== top).flatMap(g => T.steps(t, g.id).filter(x => !x.done)).slice(0, 60).map(x => ({ id: x.id, path: names(x.id), tabs: (x.tabs || []).slice(0, 6).map((y, i) => ({ id: `${x.id} ${i}`, url: y.url, title: y.title })) })), { is, to, guess } = judge(names(n.id), me, [...rest, ...kin], others);
  if ((await getTree()).now !== n.id) return;
  if (inside && !was && !born.includes(id)) { if (is === 'ask') await plus('kept', host, 50); await fine(id, url); return drop(); }   // whoever put it in this group meant it
  if (is === 'quiet' && !inside || is === 'fits' && guess && old.includes(id)) return drop();   // it was there before you started, and nothing says it's for this
  if (is !== 'ask') { if (!inside) await join(n.id, [id], tab.windowId).catch(() => {}); await fine(id, url); return drop(); }
  await editStrays(l => [...l.filter(x => x.id !== id), { id, title: (tab.title || tab.url).slice(0, 160), url, ...(to != null ? { to: others[to].id, goal: others[to].path[0] } : {}) }]);
}
// a tab that was already open is left alone until you go there and stay for a bit
let visit = 0; chrome.tabs.onActivated.addListener(({ tabId }) => { clearTimeout(visit); visit = setTimeout(async () => { const tab = await chrome.tabs.get(tabId).catch(() => null); if (!tab?.active || tab.groupId !== -1 || !web(tab.url) || !(await getTree()).now || ((await chrome.storage.session.get('opened')).opened || []).includes(tabId)) return; await plus('old', tabId, 300); await plus('opened', tabId, 300); look(tabId).catch(() => {}); }, 4000); });
// saved for somewhere else. a tab that was on the step's own page before goes back to it, and any other one closes
async function putAway(tab) { const { good = {} } = await chrome.storage.session.get('good'), was = good[tab.id], n = T.node(await getTree(), (await getTree()).now), g = n && await groupOf(n); if (was && was !== keep(tab.url) && g?.id === tab.groupId) return void await chrome.tabs.update(tab.id, { url: was }); if ((await chrome.tabs.query({ windowId: tab.windowId })).length < 2) await chrome.tabs.create({ windowId: tab.windowId }); await closeTab(tab.id); }
// halfway through typing something in it: it isn't closed, only folded away
async function half(tab) { const t = await typedIn([tab]); if (!t.size) return null; await jot('out', {}, o => ({ ...o, [tab.id]: keep(tab.url) })); if ((await chrome.tabs.query({ windowId: tab.windowId })).length < 2) await chrome.tabs.create({ windowId: tab.windowId }); await putLater([tab.id], tab.windowId); return { typed: true, blind: !!t.blind }; }
chrome.tabs.onUpdated.addListener((id, c) => { if (c.status !== 'complete' && c.groupId === undefined) return; if (!timers.has(id)) timers.set(id, setTimeout(() => { timers.delete(id); look(id).catch(() => {}); keepUp(); }, 1800)); });   // the wait isn't started over, or a page that changes all the time would never be looked at
chrome.tabs.onRemoved.addListener((id, x) => { clearTimeout(timers.get(id)); timers.delete(id); editStrays(l => l.filter(y => y.id !== id)); if (!x.isWindowClosing) keepUp(); });
let soon = 0; const keepUp = () => { soon ||= setTimeout(async () => { soon = 0; const { now } = await getTree(); if (now) await remember(now).catch(() => {}); }, 900); };

// ---- filling in the tree with chrome's ai or your own key ----
const PLAN = `You turn what somebody wants to get done into a tree of steps.
- Each thing they want is a task, in their own words. Don't add tasks they didn't mention.
- "why" is what the tasks are for, 2 to 4 words, like "make money". Put tasks together only when they clearly share a reason. If a task stands alone, its why is its own name.
- Under each task, 2 to 5 steps in the order to do them. Each takes one sitting, starts with a verb and is under 8 words. Say exactly what to open, write, send or buy, like "open the assignment" or "email 3 professors". Never a vague one like "reflect", "identify goals" or "celebrate".
- Never make up facts, names or dates they didn't give.
Reply with JSON only: {"goals":[{"why":"...","tasks":[{"name":"...","steps":["..."]}]}]}`;
const str = { type: 'string' }, list = items => ({ type: 'array', items }), obj = p => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false }), SHAPE = obj({ goals: list(obj({ why: str, tasks: list(obj({ name: str, steps: list(str) })) })) });
const ids = async () => new Set((await getTree()).nodes.map(n => n.id));
// what's already open goes with the new goal it's clearly for. it waits with that goal's first step, and nothing moves until you start it
async function bringTabs(was) {
  if ((await chrome.storage.local.get('agreed')).agreed !== 2) return; const t = await getTree(), goals = T.kids(t, null).filter(g => !was.has(g.id)).slice(0, 20), taken = new Set(t.nodes.flatMap(n => n.tabs || []).map(x => pageKey(x.url))), loose = (await everyTab()).filter(x => x.groupId === -1 && web(x.url) && !x.incognito && !taken.has(pageKey(x.url))).slice(0, 80); if (!goals.length || !loose.length) return;
  const all = t.nodes, leaf = id => { const k = all.filter(n => n.in === id); return k.length ? leaf(k[0].id) : id; }, mine = new Map(); for (const x of await readPages(loose)) { const g = goals.find(g => { const r = judge(T.path(t, leaf(g.id)).map(n => n.name), x); return r.is === 'fits' && !r.guess; }); if (g) { const to = leaf(g.id); mine.set(to, [...mine.get(to) || [], { url: keep(x.url), title: String(x.title || '').slice(0, 160) }]); } }
  if (mine.size) await editTree(t => ({ ...t, nodes: t.nodes.map(n => mine.has(n.id) ? { ...n, tabs: [...n.tabs || [], ...mine.get(n.id)].slice(-60) } : n) }));
}
export async function plan(text) {
  text = String(text || '').trim().slice(0, 12000); if (!text) throw new Error('write what you want to get done first'); const cfg = { provider: 'auto', model: 'claude-haiku-5-5', ...await chrome.storage.local.get(['provider', 'model']), apiKey: await load('apiKey', '').catch(() => ''), signal: AbortSignal.timeout(25000) };   // the built-in model can take a minute on a slow computer, and nobody waits that long
  const r = await ask(PLAN, async (who, say) => { const got = JSON.parse((await say([{ role: 'user', content: `What they want to get done:\n${text}` }], 60)).match(/\{[\s\S]*\}/)?.[0] || 'null'); if (!Array.isArray(got?.goals) || !got.goals.length) throw new Error("the ai's answer didn't make sense. try again."); return { goals: got.goals }; }, cfg, SHAPE);
  const each = x => Array.isArray(x) ? x : []; const was = await ids(), step = k => ({ name: k?.name, steps: each(k?.steps).map(name => ({ name })) }); await editTree(t => T.grow(t, r.goals.map(g => { const tasks = each(g?.tasks); return tasks.length === 1 ? step(tasks[0]) : { name: g?.why, steps: tasks.map(step) }; }), null, true)); await bringTabs(was).catch(() => {}); return { by: r.provider };   // a reason with one thing under it is only one more name to read
}

// into the group called later, folded
async function putLater(ids, w) { const g = (await chrome.tabGroups.query({ windowId: w })).find(g => g.title === 'later' && !busy(g)), id = await chrome.tabs.group(g ? { groupId: g.id, tabIds: ids } : { tabIds: ids, createProperties: { windowId: w } }); await chrome.tabGroups.update(id, { title: 'later', color: 'grey', collapsed: true }); await jot('away', [], l => [...new Set([...l, ...ids])]); }
// loose tabs that aren't the one you're looking at, and aren't playing anything
const looseIn = async w => (await everyTab()).filter(x => x.windowId === w && x.groupId === -1 && !x.active && !x.audible);
// ---- messages from the new tab page, the side panel and the popup ----
export function treeMessages(m, from, send) {
  if (from.id !== chrome.runtime.id || !ours(from) || typeof m?.type !== 'string' || !m.type.startsWith('tree:')) return;
  const w = m.windowId ?? from.tab?.windowId, strayOut = id => editStrays(l => l.filter(x => x.id !== id));
  const run = {
    add: () => editTree(t => T.add(t, m.name, m.in ?? null, { id: m.id })), rename: () => editTree(t => T.tidy(m.name) ? T.change(t, m.id, () => ({ name: T.tidy(m.name) })) : T.remove(t, m.id)), remove: () => editTree(t => T.remove(t, m.id)), move: () => editTree(t => T.move(t, m.id, m.by)),
    accept: () => editTree(t => m.id ? T.accept(t, m.id) : T.acceptAll(t)), reject: () => editTree(t => T.reject(t, m.id)), paste: async () => { const got = T.parse(m.text); if (!got.length) throw new Error("i couldn't find a list in that"); await editTree(t => T.grow(t, got, null, true)); }, plan: () => plan(m.text),
    // a few quick things, just the way they typed them, have nothing to look over
    starter: async () => { const got = starter(m.text); if (got.care) return { care: CARE }; if (!got.list.length) throw new Error('write what you want to get done first'); const was = await ids(); await editTree(t => T.grow(t, got.list, null, got.made > 0 || got.list.some(g => g.steps.length))); await bringTabs(was).catch(() => {}); await chrome.storage.session.set({ unsure: got.said }); return { goals: got.list.length }; },
    // what you typed, piece by piece, for what it missed. i: add that one, nothing: you've seen it
    unsure: async () => { const { unsure = [] } = await chrome.storage.session.get('unsure'), x = unsure[m.i]; if (x?.name && !x.on) { const got = starter(x.name), some = got.list?.length ? got.list : [{ name: x.name, steps: [] }]; await editTree(t => T.grow(t, some, null, got.made > 0 || t.nodes.some(n => n.maybe))); x.on = true; } await chrome.storage.session.set({ unsure: x ? unsure : [] }); return {}; },
    // the forest is saved first, so a tree can't get lost on the way
    plant: () => editTree(async t => { const f = await getForest(), r = T.plant(t, m.id ?? null, KINDS[f.length % KINDS.length]); await save('forest', [...f, r.planted].slice(-300)); return r.tree; }), dig: () => editTree(async t => { const f = await getForest(), x = f.find(x => x.id === m.id); if (!x) throw new Error('that one is gone'); const r = T.dig(t, x); await save('tree', r); await save('forest', f.filter(y => y !== x)); return r; }), cut: () => editTree(async t => { await save('forest', (await getForest()).filter(x => x.id !== m.id)); return t; }),
    focus: () => focus(m.id, w), pause: async () => { const { now } = await getTree(); if (now) await remember(now); await editTree(t => ({ ...t, now: null, paused: t.now })); await clearStrays(); }, done: () => finishStep(m.id, from.tab?.id, w), undone: () => editTree(t => T.change(t, m.id, () => ({ done: 0 }))),
    keep: async () => { const { now } = await getTree(), tab = await chrome.tabs.get(m.tabId).catch(() => null); await strayOut(m.tabId); if (!now || !tab) return; await plus('kept', place(tab.url).host, 50); await fine(tab.id, tab.url); await join(now, [tab.id], tab.windowId); },
    park: async () => { const tab = await chrome.tabs.get(m.tabId).catch(() => null); await strayOut(m.tabId); if (!tab || tab.incognito || !web(tab.url)) return; const h = await half(tab); if (h) return h; const url = keep(tab.url); await editTree(t => ({ ...t, parked: [{ url, title: (tab.title || url).slice(0, 160), at: Date.now() }, ...t.parked.filter(p => p.url !== url)].slice(0, 200) })); await putAway(tab); },
    // it isn't for this step after all
    out: async () => { const tab = await chrome.tabs.get(m.tabId).catch(() => null); if (!tab) return; await jot('out', {}, o => ({ ...o, [tab.id]: keep(tab.url) })); await chrome.tabs.ungroup(tab.id); const { now } = await getTree(); if (now) await remember(now); },
    // the ones that closed with the last step, into the one you're on
    reopen: async () => { const { putaway } = await chrome.storage.session.get('putaway'); if (!putaway) return; await chrome.storage.session.remove('putaway'); const r = await restore(putaway.id, w), { now } = await getTree(); if (now && r.ids.length) await join(now, r.ids, w); return { back: r.restored }; },
    // the steps it usually takes, for one that's already on the tree
    break: async () => { const n = must(await getTree(), m.id), steps = T.isLeaf(await getTree(), n.id) ? stepsFor(n.name) : []; if (steps.length) await editTree(t => T.grow(t, steps.map(name => ({ name })), n.id, true)); return { made: steps.length }; },
    // the plain to-dos from the tabs page, each one a goal
    take: async () => { const list = await typedOnes(); if (list.length) { await editTree(t => list.reduce((t, x) => T.add(t, x.name, null), t)); await letGo(list.map(x => x.id)); } return { moved: list.length }; },
    // only what was taken off goes back, where it was. anything you did since then stays
    undo: async () => { const { treeWas: was } = await chrome.storage.session.get('treeWas'); if (!was) return; await chrome.storage.session.remove('treeWas'); return editTree(t => T.putBack(t, was)); },
    // it's for another goal: it goes in with that step's tabs, and comes back when you get there
    shelve: async () => {
      const tab = await chrome.tabs.get(m.tabId).catch(() => null), n = T.node(await getTree(), m.id); await strayOut(m.tabId); if (!tab || tab.incognito || !web(tab.url)) return; if (!n) throw new Error('that step is gone'); if (await groupOf(n) && tab.groupId === -1) return void await join(n.id, [tab.id], tab.windowId); const h = await half(tab); if (h) return h;
      const url = keep(tab.url); await editTree(t => T.change(t, m.id, x => ({ tabs: [...(x.tabs || []).filter(y => y.url !== url), { url, title: (tab.title || url).slice(0, 160) }].slice(-60) }))); await putAway(tab);
    },
    // every other loose tab in this window folds into one group, and comes back out when you ask
    fold: async () => { const ids = (await looseIn(w)).map(x => x.id); if (ids.length) await putLater(ids, w); return { folded: ids.length }; },
    unfold: async () => { const { away = [] } = await chrome.storage.session.get('away'), at = new Map((await chrome.tabGroups.query({})).map(g => [g.id, g.title])), ids = (await chrome.tabs.query({})).filter(x => away.includes(x.id) && at.get(x.groupId) === 'later').map(x => x.id); if (ids.length) await chrome.tabs.ungroup(ids); await chrome.storage.session.remove('away'); return { back: ids.length }; },
    unpark: async () => { const p = (await getTree()).parked.find(p => p.url === m.url); if (!p) return; if (m.open) await chrome.tabs.create({ windowId: w, url: p.url }); await editTree(t => ({ ...t, parked: t.parked.filter(x => x.url !== m.url) })); },
  }[m.type.slice(5)];
  if (!run) return; const does = m.type.slice(5), reads = ['focus', 'done', 'keep', 'park', 'shelve', 'plan', 'unpark'].includes(does);
  (async () => { if (reads && (await chrome.storage.local.get('agreed')).agreed !== 2) throw new Error('say ok first'); if (does === 'remove' || does === 'reject') { const { nodes, now } = await getTree(), r = await run(), left = new Set((await getTree()).nodes.map(n => n.id)), gone = nodes.filter(n => !left.has(n.id)); if (gone.length) await chrome.storage.session.set({ treeWas: { gone, order: nodes.map(n => n.id), now } }); return r?.nodes ? {} : r ?? {}; } const r = await run(); return r?.nodes ? {} : r ?? {}; })().then(send, e => send({ error: e.message })); return true;
}
// finishing its group on the board, in the popup or from a chatbot finishes the step too
export async function groupDone(groupId) { const t = await getTree(), n = t.nodes.find(n => n.group === groupId && !n.done && T.isLeaf(t, n.id)); if (n) await editTree(t => ({ ...T.change(t, n.id, () => ({ done: Date.now(), group: null })), now: t.now === n.id ? null : t.now })); }
