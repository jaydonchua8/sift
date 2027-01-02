// Locked in: you're on one leaf. Its tabs are in front of you, everything else is folded away, and distractions wait on hold.html.
// What has to last is in storage, because chrome stops the background whenever it's quiet:
//   the tree (on this computer)  now: the leaf you're on. brk: { until } while you're on a break
//   session (until chrome closes)  held: { tab id: { url, name, host, over, old } }, the distractions that are waiting. hold.html asks for its own with a `held` message.
//                                  old: it was open before you started. opened: tabs where the next page you go to counts as opened for this leaf.
//                                  before: the tabs that were open when you started it
import { branchOf, change, COLORS, colorOf, finished, hostOf, next, node, steps, tidy } from './tree.js';
import { editTree, getTree } from './store.js';
import { addressOf, blank, busy, freshTabs, isWeb, own, pageKey } from './tabs.js';
import { arrange, dress, foldAll, groupTabs, inTurn, title } from './groups.js';
import { follow, gone, liveTabs, record, swap, withoutIds } from './links.js';
import { closeTabs, saved, toTrash } from './done.js';
import { distraction } from './distract.js';
import { offLimits, signsIn } from './read.js';
import { typedIn } from './typed.js';

const HOLD = 'hold.html', onBreak = t => t.brk?.until > Date.now();
export const hasAgreed = async () => (await chrome.storage.local.get('agreed')).agreed === 2;

// ---- small notes for this session. only used in turn, so two changes never cross ----
const note = async (key, none) => (await chrome.storage.session.get(key))[key] ?? none;
const jot = (key, value) => chrome.storage.session.set({ [key]: value });

// ---- sift's own page ----
// brings it to the front in this window, or opens it. ?open means somebody asked for it, so it stays even when new tabs are chrome's own page
export async function showSift(windowId, hash = '') {
  const url = chrome.runtime.getURL('newtab.html?open'), tabs = await chrome.tabs.query(windowId != null ? { windowId } : { lastFocusedWindow: true });
  const isSift = t => t.url?.startsWith(chrome.runtime.getURL('newtab.html')) || /^(chrome|edge|brave):\/\/newtab\/?$/.test(t.url || '');
  const waiting = await note('waiting');   // the one that's in the middle of something with a chatbot goes first
  const old = tabs.find(t => t.id === waiting) || tabs.find(t => t.url?.startsWith(url)) || tabs.find(t => t.active && isSift(t)) || tabs.find(isSift);
  if (!old) return void await chrome.tabs.create({ url: url + hash, active: true, ...(windowId != null && { windowId }) });
  await chrome.tabs.update(old.id, { active: true, ...(hash && { url: url + hash }) });
}
async function normalWindow(windowId) {
  const w = windowId != null && await chrome.windows.get(windowId).catch(() => null);
  if (w && w.type === 'normal' && !w.incognito) return w.id;
  const last = await chrome.windows.getLastFocused({ windowTypes: ['normal'] }).catch(() => null);
  return last?.id ?? (await chrome.windows.create({})).id;
}

// ---- start ----
// its tabs come from wherever they are, and the ones that are gone are opened again
export async function start(id, windowId) {
  const t = await getTree(), one = node(t, id);
  if (!one) throw new Error('that one is gone.');
  const leaf = one.in ? one : steps(t, id).find(n => !n.done);
  if (!leaf) throw new Error('everything in that branch is done.');
  const home = await normalWindow(windowId), { tabs, opened } = await bring(t, leaf, home), ids = tabs.map(x => x.id).filter(Boolean);
  await editTree(t => ({ ...change(t, leaf.id, () => ({ done: 0, tabs })), now: leaf.id, brk: null }));
  const all = await chrome.tabs.query({}), waiting = await note('held', {}), empty = x => blank(addressOf(x)) || own(addressOf(x));
  await jot('opened', all.filter(empty).map(x => x.id));
  await jot('before', all.filter(x => !empty(x) || waiting[x.id]?.old).map(x => x.id));
  await clearBreak();
  const group = await ownGroup(leaf, ids, home, colorOf(t, leaf.id));
  const [first] = (await liveTabs({ tabs })).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  if (first) await goTo(first); else await holdFronts(leaf);   // it has no website yet, so what you're looking at stays, unless it's a distraction
  await arrange(await getTree(), { windowId: home });
  await foldAll(group == null ? [] : [group]);
  return { id: leaf.id, name: leaf.name, opened };
}
async function bring(t, leaf, windowId) {
  const open = (await chrome.tabs.query({ windowType: 'normal' })).filter(x => !x.incognito), taken = new Set(), tabs = [];
  const elsewhere = new Set(steps(t).filter(n => !n.done && n.id !== leaf.id).flatMap(n => n.tabs || []).map(x => x.id));
  let opened = 0;
  for (const x of leaf.tabs || []) {
    let tab = open.find(y => y.id === x.id)
      || open.find(y => !taken.has(y.id) && !y.pinned && !elsewhere.has(y.id) && !own(addressOf(y)) && pageKey(addressOf(y)) === pageKey(x.url));
    if (tab && own(addressOf(tab))) await chrome.tabs.update(tab.id, { url: x.url });   // it was waiting on hold.html
    if (!tab) {
      tab = await chrome.tabs.create({ windowId, url: x.url, active: false }).catch(() => null);
      if (tab) opened++;
    }
    if (tab) taken.add(tab.id);
    tabs.push({ url: x.url, title: x.title || '', ...(tab && { id: tab.id }) });
  }
  return { tabs, opened };
}
// the open group of the leaf you're on, with its name and its branch's color
async function ownGroup(leaf, ids, windowId, color) {
  const pinned = new Set((await chrome.tabs.query({ pinned: true })).map(x => x.id)), mine = ids.filter(id => !pinned.has(id));
  if (!mine.length) return null;
  const old = leaf.group != null && await chrome.tabGroups.get(leaf.group).catch(() => null);
  const group = await groupTabs(mine, old && old.windowId === windowId ? { groupId: old.id, windowId } : { windowId });
  if (group == null) return null;
  await dress(group, { title: title(leaf.name), color, collapsed: false });
  await editTree(t => node(t, leaf.id) ? change(t, leaf.id, () => ({ group })) : t);
  return group;
}
async function goTo(tab) {
  await chrome.tabs.update(tab.id, { active: true }).catch(() => {});
  await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
}
// back to the leaf: the tab of it that you used last
async function toLeaf(leaf, windowId) {
  const tabs = (await liveTabs(leaf)).filter(x => !own(addressOf(x))).sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  if (tabs.length) await goTo(tabs[0]); else await showSift(windowId);
}

// ---- done ----
// its tabs close into the trash and the next leaf of the same branch starts by itself. at: when the button was pressed.
// a tab stays open when something is typed in it, when another leaf needs it too, or when sift isn't allowed to look inside and can't tell.
// -> { name, closed, typed, blind, next, started, all }. typed and blind: how many stayed open, and why
let cameNext = { id: null, until: 0 };   // the leaf that started by itself, and when that was over
export async function done(id, windowId, at = Date.now()) {
  let t = await getTree();
  const leaf = node(t, id), mine = t.now === id;
  if (!leaf) throw new Error('that one is gone.');
  if (!leaf.in) throw new Error('finish its leaves one at a time.');
  const answer = (more = {}) => ({ name: leaf.name, closed: 0, typed: 0, blind: 0, next: next(t, id), started: false, all: finished(t), ...more });
  if (leaf.done) return answer({ next: node(t, t.now) || next(t, id), started: !!t.now });   // pressed twice
  // a double click: the second press was for the next leaf's button, before it was even there
  if (cameNext.id === id && at < cameNext.until) return answer({ next: leaf, started: true });

  const after = next(t, id), onward = mine && after?.in === leaf.in, open = (await liveTabs(leaf)).filter(x => !x.pinned && !x.incognito);
  const needed = await neededElsewhere(t, leaf, open), mayGo = open.filter(x => !needed.has(x.id)), stay = await typedIn(mayGo);
  const going = mayGo.filter(x => !stay.has(x.id)), blind = mayGo.filter(x => stay.blind.has(x.id));
  const typed = mayGo.filter(x => stay.has(x.id) && !stay.blind.has(x.id));
  if (going.length) await toTrash({ name: leaf.name, color: colorOf(t, id), leaf: id, tabs: going.map(saved), ...(leaf.told && { told: true }) });
  await editTree(t => ({
    ...change(t, id, n => ({ done: Date.now(), group: undefined, tabs: withoutIds(n.tabs) })), ...(mine ? { now: null, brk: null } : {}),
  }));
  await chrome.storage.session.remove('undo');   // from here on, putting the tabs back how they were would only make a mess
  if (onward) await start(after.id, windowId);
  else if (mine) await unlock();
  for (const x of onward ? going : [...going, ...blind]) await stepAside(x);
  const closed = (await closeTabs(going)).length;
  await emptyGroup(leaf.group);   // what you were typing is next to everything now, where you see it
  t = await getTree();
  await arrange(t, { windowId, later: blind.map(x => x.id) });
  if (!onward) await foldAll();
  if (onward) cameNext = { id: after.id, until: Date.now() };
  return answer({ closed, typed: typed.length, blind: blind.length, next: next(t, id), started: !!onward });
}
// what's left in the group of a leaf that's over, like an empty new tab, comes out of it. so no group is ever named after something that's done
async function emptyGroup(group) {
  const ids = group == null ? [] : (await chrome.tabs.query({ groupId: group }).catch(() => [])).map(x => x.id);
  if (ids.length) await chrome.tabs.ungroup(ids).catch(() => {});
}
// A tab that's about to go is in front of you. Your tree comes to the front first, or chrome would unfold whatever group is next to it.
// A window with nothing else in it can just close, if there's another one
async function stepAside(tab) {
  if (!(await chrome.tabs.get(tab.id).catch(() => null))?.active) return;
  const [tabs, windows] = await Promise.all([chrome.tabs.query({ windowId: tab.windowId }), chrome.windows.getAll({ windowTypes: ['normal'] })]);
  if (tabs.length > 1 || windows.length < 2) await showSift(tab.windowId);
}
// tabs that an unfinished leaf somewhere else still has to do something on
async function neededElsewhere(t, leaf, open) {
  const others = steps(t).filter(n => !n.done && n.id !== leaf.id).flatMap(n => n.tabs || []), ids = new Set(others.map(x => x.id));
  const live = new Set((await chrome.tabs.query({})).map(x => x.id)), waiting = new Set(others.filter(x => !live.has(x.id)).map(x => pageKey(x.url)));
  const needed = new Set(open.filter(x => ids.has(x.id) || waiting.has(pageKey(addressOf(x)))).map(x => x.id));
  for (const tab of open) if (needed.has(tab.id) && !ids.has(tab.id)) await editTree(t => {   // it waits under its own leaf from now on
    const to = steps(t).find(n => !n.done && n.id !== leaf.id && n.tabs?.some(x => !live.has(x.id) && pageKey(x.url) === pageKey(addressOf(tab))));
    return to ? change(t, to.id, n => ({ tabs: n.tabs.map(x => !live.has(x.id) && pageKey(x.url) === pageKey(addressOf(tab)) ? record(tab) : x) })) : t;
  });
  return needed;
}

// ---- not now ----
export async function back(windowId) {
  const t = await getTree(), leaf = node(t, t.now);
  if (!leaf) return {};
  await editTree(t => ({ ...change(t, leaf.id, () => ({ group: undefined })), now: null, brk: null }));
  await unlock();
  for (const x of await liveTabs(leaf)) if (x.active) await showSift(x.windowId);
  await arrange(await getTree(), { windowId });
  await emptyGroup(leaf.group);
  await foldAll();
  return {};
}
// nothing is a distraction any more, so what was waiting gets its page back
async function unlock() {
  await clearBreak();
  await release();
  await jot('opened', []);
}

// ---- breaks ----
export async function breakStart(minutes) {
  const t = await getTree(), n = Math.round(Number(minutes));
  if (!node(t, t.now)) throw new Error('start a leaf first.');
  if (!(n >= 1 && n <= 60)) throw new Error('a break can be 1 to 60 minutes.');
  const until = Date.now() + n * 60e3;
  await editTree(t => ({ ...t, brk: { until } }));
  await setAlarms(until);
  await showBadge();
  await release();
  return { until };
}
// back before the time is up. distractions you opened since you started the leaf go in the trash and close, older ones stay
export async function breakEnd(windowId) {
  const t = await getTree(), leaf = node(t, t.now), going = leaf && t.brk ? await newDistractions(t, leaf) : [];
  await editTree(t => t.brk ? { ...t, brk: null } : t);
  await clearBreak();
  if (!leaf) return {};
  await holdFronts(leaf, { except: going.map(x => x.tab.id) });
  await toLeaf(leaf, windowId);
  for (const x of going) await stepAside(x.tab);
  for (const [name, list] of Map.groupBy(going, x => x.name)) await toTrash({ name, color: 'grey', extra: true, tabs: list.map(x => saved(x.tab)) });
  await closeTabs(going.map(x => x.tab));
  return {};
}
// -> [{ name, tab }]. not one that's sorted or pinned, that has something typed in it, or that sift can't look inside, because then nobody can tell
async function newDistractions(t, leaf) {
  const found = [];
  for (const tab of await freshTabs(t)) {
    const name = await isNew(tab.id) && !offLimits(addressOf(tab)) && await distracts(tab, leaf);
    if (name) found.push({ name, tab });
  }
  const stay = await typedIn(found.map(x => x.tab));
  return found.filter(x => !stay.has(x.tab.id));
}
// was this tab opened after you started the leaf? once chrome restarted nobody knows any more, and then none of them count
async function isNew(id) {
  const before = await note('before', null);
  return !!before && !before.includes(id);
}
// the time is up. if you're looking at a distraction, it goes back to waiting
async function breakOver() {
  const t = await getTree(), leaf = node(t, t.now);
  if (!t.brk || onBreak(t)) return;
  await editTree(t => ({ ...t, brk: null }));
  await clearBreak();
  if (leaf) await holdFronts(leaf, { over: true });
}
async function holdFronts(leaf, { over = false, except = [] } = {}) {
  for (const tab of await chrome.tabs.query({ active: true, windowType: 'normal' })) {
    const name = !except.includes(tab.id) && await distracts(tab, leaf);
    if (name) await hold(tab, name, leaf, { over });
  }
}
async function setAlarms(until) {
  await chrome.alarms.create('break', { when: until });
  await chrome.alarms.create('minute', { when: Date.now() + 60e3, periodInMinutes: 1 });
}
async function clearBreak() {
  await Promise.all([chrome.alarms.clear('break'), chrome.alarms.clear('minute')]);
  await showBadge();
}
// the minutes that are left, on sift's icon
async function showBadge() {
  const t = await getTree(), left = onBreak(t) ? Math.ceil((t.brk.until - Date.now()) / 60e3) : 0;
  await chrome.action.setBadgeBackgroundColor({ color: '#ff6a26' });
  await chrome.action.setBadgeTextColor?.({ color: '#141210' });
  await chrome.action.setBadgeText({ text: left ? `${left}m` : '' });
}

// ---- distractions ----
async function distracts(tab, leaf) {
  const url = addressOf(tab);
  if (!isWeb(url) || signsIn(url)) return '';
  const { distract = {} } = await chrome.storage.local.get('distract');
  const rules = { add: distract.add || [], allow: [...distract.allow || [], ...leaf.fine || []] };
  return distraction(url, rules, (leaf.tabs || []).map(x => x.url));
}
// Sends a tab to hold.html, and remembers where it was. If something is typed in it, it's left alone and you go back to your leaf.
// It's the same when nobody can tell, because sift can't look inside. fresh: the page just opened, so nothing can be typed in it yet
async function hold(tab, name, leaf, { over = false, fresh = false } = {}) {
  const url = addressOf(tab), typed = await typedIn([tab]), cantTell = typed.blind.size > 0 || offLimits(url);
  if (cantTell ? !fresh : typed.size) { if (tab.active) await toLeaf(leaf, tab.windowId); return; }
  const opened = await note('opened', []), all = await note('held', {});
  await jot('held', { ...all, [tab.id]: { url, name, host: hostOf(url), over, old: tab.pinned || !await isNew(tab.id) } });
  await jot('opened', [...new Set([...opened, tab.id])]);
  await chrome.tabs.update(tab.id, { url: chrome.runtime.getURL(HOLD) }).catch(() => {});
}
// what was waiting gets its page back
async function release(which = () => true) {
  const held = await note('held', {});
  for (const [id, x] of Object.entries(held)) {
    if (!which(x)) continue;
    delete held[id];
    const tab = await chrome.tabs.get(+id).catch(() => null);
    if (tab && isHold(tab)) await chrome.tabs.update(tab.id, { url: x.url }).catch(() => {});
  }
  await jot('held', held);
}
const isHold = tab => addressOf(tab).startsWith(chrome.runtime.getURL(HOLD));
// for hold.html: what's waiting in this tab, and what you're on. nothing is waiting any more after chrome restarted
export async function held(tabId) {
  const { old, ...x } = (await note('held', {}))[tabId] || {}, t = await getTree(), leaf = node(t, t.now);
  return { ...x, ...(leaf && { leaf: leaf.name, branch: branchOf(t, leaf.id).name }) };
}
// this site is fine while you're on this leaf
export async function allow(host) {
  const t = await getTree(), leaf = node(t, t.now), site = hostOf(`https://${String(host || '').replace(/^https?:\/\//i, '')}`);
  if (!leaf) return {};
  if (!site) throw new Error("that isn't a website.");
  await editTree(t => change(t, leaf.id, n => ({ fine: [...new Set([...n.fine || [], site])].slice(-50) })));
  await release(x => x.host === site || x.host.endsWith('.' + site));
  return {};
}
// From hold.html: back to the leaf, and the tab closes. One that was open before you started isn't ours to close,
// so that one gets its page back and waits in the background.
// If it's one of the leaf's own tabs, it goes back to the page the leaf is about
export async function holdBack(tabId, windowId) {
  const t = await getTree(), leaf = node(t, t.now), tab = tabId != null && await chrome.tabs.get(tabId).catch(() => null);
  const mine = leaf?.tabs?.find(x => x.id === tabId), all = await note('held', {}), was = all[tabId];
  delete all[tabId];
  await jot('held', all);
  if (tab && mine) { await chrome.tabs.update(tab.id, { url: mine.url, active: true }); return {}; }
  if (leaf) await toLeaf(leaf, windowId); else await showSift(windowId);
  const now = tab && await chrome.tabs.get(tab.id).catch(() => null);
  if (!now || !isHold(now) || now.active) return {};
  if (!was?.old) { await closeTabs([now]); return {}; }
  await jot('opened', (await note('opened', [])).filter(id => id !== tabId));
  await chrome.tabs.update(now.id, { url: was.url }).catch(() => {});
  return {};
}

// ---- watching the tabs ----
// went: it has a new address. seen: you're looking at it now. a distraction that was already open can do what it wants in the background, until you go there
async function look(id, { went, seen }) {
  if (!await hasAgreed()) return;   // before they say ok, no tab is looked at
  const tab = await chrome.tabs.get(id).catch(() => null), url = tab && addressOf(tab);
  if (!tab || tab.incognito || !isWeb(url)) return;
  const t = await getTree(), leaf = node(t, t.now);
  if (!leaf || onBreak(t)) return soonFollow(id);
  const name = await distracts(tab, leaf);
  if (name) {
    const now = seen || (went && (tab.active || (await note('opened', [])).includes(id) || leaf.tabs?.some(x => x.id === id)));
    if (now && await inNormalWindow(tab)) await hold(tab, name, leaf, { fresh: went });
    return;
  }
  const held = await note('held', {});
  if (held[id]) { delete held[id]; await jot('held', held); }
  if (!await join(leaf, tab)) soonFollow(id);
}
const inNormalWindow = async tab => (await chrome.windows.get(tab.windowId).catch(() => null))?.type === 'normal';
// some pages change their address all the time, like a map you drag around. once a second is enough to keep up with them
const following = new Set();
function soonFollow(id) {
  if (following.has(id)) return;
  following.add(id);
  setTimeout(() => inTurn(async () => {
    following.delete(id);
    const tab = await chrome.tabs.get(id).catch(() => null);
    if (tab) await follow(tab);
  }).catch(() => {}), 1000);
}
// a tab you opened while you're on a leaf goes with it. pinned ones and private sites stay out of it, and so does a tab that's in another group
async function join(leaf, tab) {
  if (tab.pinned || leaf.tabs?.some(x => x.id === tab.id)) return false;
  const inside = leaf.group != null && tab.groupId === leaf.group;
  if (!inside && (tab.groupId !== -1 || !(await note('opened', [])).includes(tab.id))) return false;
  if (!await inNormalWindow(tab)) return false;
  if (offLimits(addressOf(tab))) {
    if (inside) await chrome.tabs.ungroup(tab.id).catch(() => {});
    return true;
  }
  await editTree(t => change(t, leaf.id, n => ({ tabs: [...n.tabs || [], record(tab)].slice(-60) })));
  if (!inside) await beside(leaf, tab);
  return true;
}
// next to the leaf's other tabs. in another window it gets a group of the same name there, so a window you opened yourself stays
async function beside(leaf, tab) {
  const color = colorOf(await getTree(), leaf.id), want = title(leaf.name);
  const here = (await chrome.tabGroups.query({ windowId: tab.windowId })).filter(g => !busy(g));
  const old = here.find(g => g.id === leaf.group) || here.find(g => g.title === want && g.color === color);
  const group = await groupTabs([tab.id], { groupId: old?.id, windowId: tab.windowId }).catch(() => null);
  if (group == null) return;
  if (!old) await dress(group, { title: want, color, collapsed: false });
  const first = leaf.group == null || !await chrome.tabGroups.get(leaf.group).catch(() => null);
  if (first) await editTree(t => node(t, leaf.id) ? change(t, leaf.id, () => ({ group })) : t);
}
// You took a tab out of the leaf's group, or put it in another one: it isn't for this leaf. If it was the only one, it still is
async function left(id) {
  const t = await getTree(), leaf = node(t, t.now), tab = await chrome.tabs.get(id).catch(() => null);
  if (!tab || leaf?.group == null || tab.groupId === leaf.group || !leaf.tabs?.some(x => x.id === id)) return;
  const group = tab.groupId !== -1 && await chrome.tabGroups.get(tab.groupId).catch(() => null);
  if (group && group.title === title(leaf.name)) return;   // the same leaf, in another window
  if (!(await chrome.tabs.query({ groupId: leaf.group }).catch(() => [])).length) return;
  await editTree(t => change(t, leaf.id, n => ({ tabs: n.tabs.filter(x => x.id !== id) })));
  await jot('opened', (await note('opened', [])).filter(x => x !== id));
}

// You gave the chrome group of a branch or a leaf another name or color. The tree follows, because they're the same thing
async function regrouped(group) {
  if (!group.title?.trim() || busy(group)) return;
  const n = (await getTree()).nodes.find(n => n.group === group.id);
  if (!n) return;
  const named = group.title !== title(n.name) && { name: tidy(group.title), told: true };
  const colored = !n.in && group.color !== n.color && COLORS.includes(group.color) && { color: group.color };
  if (named || colored) await editTree(t => node(t, n.id) ? change(t, n.id, () => ({ ...named, ...colored })) : t);
}

// pages listen to `strays` to know when there are new tabs to sift
let soon = 0;
export function countStrays() {
  soon ||= setTimeout(async () => {
    soon = 0;
    const ids = await hasAgreed() ? (await freshTabs(await getTree())).map(t => t.id) : [];
    if (String(ids) !== String(await note('strays', []))) await jot('strays', ids);
  }, 300);
}

// several things can happen to a tab before it gets its turn. they're looked at once, together
const waiting = new Map();
function soonLook(id, more) {
  const had = waiting.get(id);
  waiting.set(id, { ...had, ...more });
  if (!had) inTurn(async () => { const all = waiting.get(id); waiting.delete(id); await look(id, all); }).catch(e => console.warn('sift:', e.message));
  countStrays();
}
// every listener has to be there the moment the background starts, or chrome doesn't wake it up for them
export function watchTabs() {
  chrome.tabs.onCreated.addListener(tab => {
    inTurn(async () => {
      const t = await getTree();
      if (t.now && !onBreak(t)) await jot('opened', [...new Set([...await note('opened', []), tab.id])].slice(-400));
    });
    if (isWeb(addressOf(tab))) soonLook(tab.id, { went: true });
  });
  const titles = new Map();   // how often a page changed its title. a timer does that every second, and nobody needs to keep up with it
  chrome.tabs.onUpdated.addListener((id, now) => {
    if (now.url) { titles.delete(id); soonLook(id, { went: true }); }
    else if (now.status === 'complete') soonLook(id, {});
    else if (now.title && (titles.get(id) || 0) < 3) { titles.set(id, (titles.get(id) || 0) + 1); soonLook(id, {}); }
    if (now.groupId == null) return;
    inTurn(() => left(id)).catch(() => {});
    if (now.groupId !== -1) soonLook(id, {});
  });
  chrome.tabGroups.onUpdated.addListener(group => inTurn(() => regrouped(group)).catch(() => {}));
  chrome.tabs.onActivated.addListener(({ tabId }) => soonLook(tabId, { seen: true }));
  chrome.windows.onFocusChanged.addListener(async windowId => {
    if (windowId === chrome.windows.WINDOW_ID_NONE) return;
    const [tab] = await chrome.tabs.query({ active: true, windowId }).catch(() => []);
    if (tab) soonLook(tab.id, { seen: true });
  });
  chrome.tabs.onRemoved.addListener((id, { isWindowClosing }) => {
    titles.delete(id);
    inTurn(async () => {
      await gone(id, isWindowClosing);
      const held = await note('held', {});
      if (held[id]) { delete held[id]; await jot('held', held); }
    }).catch(() => {});
    countStrays();
  });
  chrome.tabs.onReplaced.addListener((to, from) => inTurn(async () => {
    await swap(from, to);
    const before = await note('before', null);
    if (before?.includes(from)) await jot('before', [...before, to]);
  }).catch(() => {}));
  chrome.alarms.onAlarm.addListener(({ name }) => {
    if (name === 'break') inTurn(breakOver).catch(() => {});
    if (name === 'minute') inTurn(showBadge).catch(() => {});
  });
}
// whenever the background wakes up: a break can have ended meanwhile, and chrome forgets alarms and the badge when it closes
export async function wakeLock() {
  const t = await getTree();
  if (!t.brk) return;
  if (!onBreak(t)) return breakOver();
  if (!await chrome.alarms.get('break')) await setAlarms(t.brk.until);
  await showBadge();
}
