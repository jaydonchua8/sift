// The part of sift that's always there. Pages and chatbots ask it for things with messages, and it's the only one that changes the tree or moves tabs.
import * as T from './tree.js';
import { editTree, getForest, getTree } from './store.js';
import { addressOf, everyTab, freshTabs, laterTabs, ours, pageKey } from './tabs.js';
import { arrange, dress, foldAll, groupTabs, inTurn, patiently, putBack, snapshot, title } from './groups.js';
import { liveTabs, record, relink } from './links.js';
import { allow, back, breakEnd, breakStart, countStrays, done, hasAgreed, held, holdBack, showSift, start, wakeLock, watchTabs } from './lock.js';
import { closeCopies } from './extras.js';
import { dropOld, editTrash, getTrash, reopen } from './done.js';
import { chatOn, chatOff, chatState, connectChat } from './connect.js';
import { bringOver } from './update.js';
import { save, wipe } from './vault.js';

for (const area of ['local', 'session']) chrome.storage[area].setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });   // only sift's own pages, never a script inside a website
const note = async key => (await chrome.storage.session.get(key))[key];

// ---- how things are ----
const AIS = ['', 'claude', 'chatgpt', 'gemini', 'chrome', 'key'], small = t => ({ id: t.id, title: t.title || '', url: addressOf(t) });
const UNDO_FOR = 30 * 60e3;   // after half an hour, putting tabs back would only make a mess

async function state() {
  await ready;
  const [ok, t, chat, { ai = '' }, undo] = await Promise.all([hasAgreed(), getTree(), chatState(), chrome.storage.local.get('ai'), note('undo')]);
  const open = ok ? await everyTab() : [], parked = t.parked.map(({ url, title }) => ({ url, title }));   // nothing about your tabs is read before you say ok
  return {
    ok, ai, linked: chat.on, used: chat.used, tabs: open.length,
    fresh: ok ? (await freshTabs(t)).map(small) : [], later: [...ok ? (await laterTabs(t)).map(small) : [], ...parked],
    now: T.node(t, t.now) || null, brk: t.brk, undo: !!undo && Date.now() - undo.at < UNDO_FOR,
  };
}
async function setAI({ ai }) {
  if (!AIS.includes(ai)) throw new Error("sift doesn't know that ai.");
  await chrome.storage.local.set({ ai });
  return {};
}

// ---- sift: the answer goes on the tree, and the real tabs follow ----
// what a page or a chatbot said, with the tabs as they are now. names are in lowercase, like everything else. a leaf goes when all of its tabs closed meanwhile
function readAnswer(branches, open, mine) {
  const readLeaf = l => {
    const wanted = l.tabs || [], site = T.readSite(l.site);
    const tabs = [...new Set(wanted)].filter(id => open.has(id) && !mine.has(id)).map(id => record(open.get(id)));
    if (wanted.length && !tabs.length && !site) return null;
    return { do: T.tidy(l.do).toLowerCase(), tabs: !tabs.length && site ? [{ url: site, title: T.hostOf(site) }] : tabs };
  };
  const readBranch = b => ({ name: T.tidy(b.name).toLowerCase(), leaves: (b.leaves || []).map(readLeaf).filter(l => l?.do) });
  return branches.map(readBranch).filter(b => b.name && b.leaves.length);
}
// bot: a chatbot asked. it can take a few tries in a row, and undo still goes back to before the first one
async function sift({ branches = [], later = [], copies = [], windowId } = {}, bot = false) {
  const before = await getTree(), open = new Map((await everyTab()).map(t => [t.id, t])), had = T.onTree(before);
  const list = readAnswer(branches, open, new Set(T.node(before, before.now)?.tabs?.map(x => x.id)));
  const old = await note('undo'), goesOn = bot && old?.bot && Date.now() - old.at < 10 * 60e3;
  const undo = goesOn ? old : { at: Date.now(), bot, ...await snapshot(), made: [], more: [], copies: [] };

  const made = [], more = [];
  const put = list => editTree(t => {
    const r = T.graft(t, list, bot);
    made.push(...r.made);
    more.push(...r.more);
    undo.made.push(...r.made);
    undo.more.push(...r.more.filter(x => !undo.made.includes(x.id) && !undo.more.some(y => y.id === x.id)));
    return r.made.length || r.more.length ? r.tree : t;
  });
  let t = await put(list);
  const aside = [...new Set(later)].filter(id => open.has(id) && !T.onTree(t).has(id));
  // pressing it twice changes nothing, and then undo still goes back to before the first time
  const changes = made.length || more.length || aside.length || copies.length;
  if (changes) await chrome.storage.session.set({ undo });   // before anything moves

  const shut = await closeCopies(t, copies);
  if (shut.id) undo.copies.push(shut.id);
  for (const copy of shut.stayed) {   // it couldn't close, so it goes wherever the same page went
    const twin = T.steps(t).find(n => !n.done && n.id !== t.now && n.tabs.some(x => pageKey(x.url) === pageKey(addressOf(copy))));
    if (twin) t = await put([{ name: T.node(t, twin.in).name, leaves: [{ do: twin.name, tabs: [record(copy)] }] }]); else aside.push(copy.id);
  }
  if (changes) await chrome.storage.session.set({ undo });
  const now = T.onTree(t), failed = await arrange(t, { windowId, later: aside });
  await foldAll(ownGroup(t));
  countStrays();
  const leaves = new Set([...made.filter(id => T.node(t, id)?.in), ...more.map(x => x.id)]), fresh = [...now].filter(id => open.has(id) && !had.has(id)).length;
  return {
    branches: list.length, leaves: leaves.size, later: aside.length, tabs: fresh + aside.length, failed,
    copies: shut.closed, empty: shut.empty,   // copies: every tab that closed. empty: how many of those were empty new tabs
    typed: shut.typed, blind: shut.blind,   // copies that stayed open: something is typed there, or sift isn't allowed to look
  };
}
// the group of the leaf you're locked in on stays open
const ownGroup = t => [T.node(t, t.now)?.group].filter(id => id != null);
async function siftUndo(windowId) {
  const undo = await note('undo');
  if (!undo) return { back: 0 };
  if (undo.made.includes((await getTree()).now)) await back(windowId);
  const fresh = new Map(), trash = await getTrash();
  for (const item of trash.filter(x => undo.copies.includes(x.id))) for (const t of item.tabs) {
    const [tab] = await reopen([t], windowId);
    if (tab) fresh.set(t.was, tab.id);
  }
  await editTrash(list => list.filter(x => !undo.copies.includes(x.id)));
  await editTree(t => T.ungraft(t, undo));
  const many = await putBack(undo, fresh);
  await chrome.storage.session.remove(['undo', 'last']);
  countStrays();
  return { back: many };
}

// ---- changing the tree by hand. `undo` takes the last one back ----
const remember = last => chrome.storage.session.set({ last });
async function follow(t, more) { if (await hasAgreed()) { await arrange(t, more); countStrays(); } }

async function rename({ id, name }) {
  const n = T.node(await getTree(), id), clean = T.tidy(name);
  if (!n) throw new Error('that one is gone.');
  if (!clean) throw new Error('give it a name.');
  await remember({ what: 'rename', id, name: n.name, told: !!n.told });
  await named(await editTree(t => T.change(t, id, () => ({ name: clean, told: true }))), id);
  return {};
}
const named = async (t, id) => { const n = T.node(t, id); if (n?.group != null) await dress(n.group, { title: title(n.name) }); };

// its tabs stay open. nothing says what they're for any more, so they go in "later"
async function remove({ id }, { windowId } = {}) {
  let t = await getTree();
  if (!T.node(t, id)) throw new Error('that one is gone.');
  if (T.steps(t, id).some(n => n.id === t.now)) await back(windowId);
  const tabs = (await Promise.all(T.steps(t, id).filter(n => !n.done).map(liveTabs))).flat().map(x => x.id), order = t.nodes.map(n => n.id);
  const gone = [T.node(t, id), ...T.kids(t, id)];
  t = await editTree(t => T.remove(t, id));
  await remember({ what: 'remove', gone, order });
  const still = T.onTree(t);
  await follow(t, { windowId, later: tabs.filter(x => !still.has(x)) });
  return {};
}
async function moveTo({ id, to }, { windowId } = {}) {
  const was = T.node(await getTree(), id), order = (await getTree()).nodes.map(n => n.id);
  const t = await editTree(t => T.moveTo(t, id, to));
  await remember({ what: 'move', id, from: was.in, order });
  if (t.now === id && T.node(t, id).group != null) await dress(T.node(t, id).group, { color: T.colorOf(t, id) });
  await follow(t, { windowId });
  return {};
}
async function undo(msg, { windowId } = {}) {
  const last = await note('last');
  if (!last) return {};
  await chrome.storage.session.remove('last');
  const t = await editTree(t => {
    if (last.what === 'remove') return T.putBack(t, last);
    if (!T.node(t, last.id)) return t;
    if (last.what === 'rename') return T.change(t, last.id, () => ({ name: last.name, told: last.told }));
    return T.node(t, last.from) ? T.order(T.moveTo(t, last.id, last.from), last.order) : t;
  });
  if (last.what === 'rename') await named(t, last.id);
  await follow(t, { windowId });
  return {};
}
async function addLeaf({ in: branch, name, site }) {
  const url = site ? T.readSite(site) : '';
  if (site && !url) throw new Error("that isn't a website. try something like khanacademy.org.");
  const t = await editTree(t => T.add(t, name, branch ?? null, { tabs: url ? [{ url, title: T.hostOf(url) }] : [], told: true }));
  return { id: t.nodes.at(-1).id };
}
const addBranch = async ({ name }) => ({ id: (await editTree(t => T.add(t, name, null, { told: true }))).nodes.at(-1).id });

// ---- for later ----
async function openLater({ url, tabId }, { windowId } = {}) {
  if (tabId != null) {
    const tab = await chrome.tabs.get(tabId).catch(() => { throw new Error('that tab is closed.'); });
    if (tab.groupId !== -1) await patiently(() => chrome.tabs.ungroup(tabId));
    await chrome.tabs.update(tabId, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
    return {};
  }
  const page = (await getTree()).parked.find(p => p.url === url);
  if (!page) throw new Error('that page is gone.');
  await chrome.tabs.create({ url: page.url, ...(windowId != null && { windowId }) });
  await editTree(t => ({ ...t, parked: t.parked.filter(p => p.url !== url) }));
  return {};
}

// ---- the trash ----
// what you get back opens again. if it came from a leaf, that leaf isn't done after all
async function restore({ id }, { windowId } = {}) {
  const item = (await getTrash()).find(x => x.id === id);
  if (!item) throw new Error("that one isn't in the trash any more.");
  const tabs = await reopen(item.tabs.map(({ url, title }) => ({ url, title })), windowId), failed = item.tabs.filter(x => !tabs.some(y => y.url === x.url));
  if (item.tabs.length && !tabs.length) throw new Error("chrome wouldn't open that again.");
  const t = await getTree(), leaf = T.node(t, item.leaf) || null;
  if (leaf) await editTree(t => T.change(t, leaf.id, n => ({ done: 0, tabs: [...n.done ? [] : n.tabs, ...tabs] })));
  else if (item.put) await editTree(t => T.graft(t, [{ name: item.put.branch, leaves: [{ do: item.put.name, tabs }] }]).tree);
  else if (tabs.length && !item.extra) {
    const group = await groupTabs(tabs.map(x => x.id), { windowId });
    if (group != null) await dress(group, { title: title(item.name), color: item.color, collapsed: false });
  }
  await editTrash(list => list.flatMap(x => x.id !== id ? [x] : failed.length ? [{ ...x, tabs: failed }] : []));
  await follow(await getTree(), { windowId });
  return { name: item.name, restored: tabs.length, failed: failed.length, leaf: leaf?.id || null };
}

// ---- the forest ----
const KINDS = ['cherry', 'lily', 'daisy', 'forget-me-not', 'camellia', 'buttercup'];   // the flowers in bloom.js
// the forest is saved first, so a tree can't get lost on the way
const plant = ({ id }) => editTree(async t => {
  const forest = await getForest(), { tree, planted } = T.plant(t, id ?? null, KINDS[forest.length % KINDS.length]);
  await save('forest', [...forest, planted].slice(-300));
  return tree;
}).then(() => ({}));
const dig = ({ id }) => editTree(async t => {
  const forest = await getForest(), tree = forest.find(x => x.id === id);
  if (!tree) throw new Error('that tree is gone.');
  const back = T.dig(t, tree);
  await save('tree', back);
  await save('forest', forest.filter(x => x !== tree));
  return back;
}).then(() => ({}));
const cut = ({ id }) => editTree(async t => { await save('forest', (await getForest()).filter(x => x.id !== id)); return t; }).then(() => ({}));

// ---- forget everything ----
async function forget() {
  await chatOff().catch(() => {});
  await chrome.alarms.clearAll();
  await editTree(async t => t);
  await chrome.storage.local.clear();
  await chrome.storage.session.clear();
  await wipe();
  await chrome.action.setBadgeText({ text: '' });
  return {};
}

// done, for a page. when it's pressed in the popup, chrome closes that before it can say what stayed open. so there's a note, and the side panel says it
async function finish({ id }, { windowId, at, page }) {
  const r = await done(id, windowId, at);
  if (page === 'popup.html' && (r.typed || r.blind)) await chrome.storage.session.set({ stayed: { at: Date.now(), typed: r.typed, blind: r.blind } });
  return r;
}

// ---- who can ask for what ----
// `where` is the window, the tab and the page the message came from
const DO = {
  state, setAI, sift: m => sift(m), siftUndo: (m, where) => siftUndo(where.windowId),
  start: (m, where) => start(m.id, where.windowId), done: finish, back: (m, where) => back(where.windowId),
  breakStart: m => breakStart(m.minutes), breakEnd: (m, where) => breakEnd(where.windowId),
  held: (m, where) => held(where.tabId), allow: m => allow(m.host), holdBack: (m, where) => holdBack(where.tabId, where.windowId),
  rename, remove, moveTo, addLeaf, addBranch, undo, openLater, restore, plant, dig, cut, forget, chatState, chatOn, chatOff,
  trash: getTrash, emptyTrash: () => editTrash(() => []).then(() => ({})), openBoard: (m, where) => showSift(where.windowId).then(() => ({})),
};
const ANY_TIME = new Set(['state', 'held', 'trash', 'chatState', 'chatOn', 'chatOff', 'setAI', 'openBoard']);   // these only look, so they don't wait for their turn
const NEEDS_OK = new Set(['sift', 'siftUndo', 'start', 'done', 'back', 'breakStart', 'breakEnd', 'allow', 'holdBack', 'openLater', 'restore']);

chrome.runtime.onMessage.addListener((msg, from, reply) => {
  const run = typeof msg?.type === 'string' && Object.hasOwn(DO, msg.type) && DO[msg.type];
  if (!run || from.id !== chrome.runtime.id || !ours(from)) return;
  const where = { at: Date.now(), tabId: from.tab?.id, windowId: msg.windowId ?? from.tab?.windowId, page: new URL(from.url || 'x:').pathname.slice(1) };
  const go = async () => {
    await ready;
    if (NEEDS_OK.has(msg.type) && !await hasAgreed()) throw new Error('say ok first.');
    return run(msg, where);
  };
  (ANY_TIME.has(msg.type) ? go() : inTurn(go)).then(r => reply(r ?? {}), e => reply({ error: inWords(e) }));
  return true;
});
// our own errors are written for people, in lowercase. chrome's start with a capital letter, and say nothing to anybody
function inWords(e) {
  if (/^[a-z]/.test(e?.message || '')) return e.message;
  console.warn('sift:', e);
  return "that didn't work. try it again.";
}

watchTabs();
connectChat({
  agreed: hasAgreed, ready: () => ready,
  sift: m => inTurn(() => sift(m, true)), siftUndo: () => inTurn(() => siftUndo()),
  done: id => inTurn(() => done(id)), remove: id => inTurn(() => remove({ id })), rename: (id, name) => inTurn(() => rename({ id, name })),
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  const w = tab?.windowId;
  if (command === 'sift-tabs') await showSift(w, '#sift');
  if (command === 'open-sift') await showSift(w);
  if (command === 'undo' && await hasAgreed()) await inTurn(async () => await note('undo') ? siftUndo(w) : undo({}, { windowId: w }));
});

// every time chrome starts this up again
const ready = inTurn(async () => {
  await bringOver();
  if (!await note('awake')) {
    if (await hasAgreed()) await relink();
    await chrome.storage.session.set({ awake: true });
  }
  await wakeLock();
  await dropOld();
  countStrays();
}).catch(e => console.warn('sift:', e));

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  const { restarted, newtab, hey } = await chrome.storage.local.get(['restarted', 'newtab', 'hey']);
  if (restarted === chrome.runtime.getManifest().version) await chrome.storage.local.remove('restarted');
  if (reason === 'install') {   // says hi and shows them around, once
    await chrome.storage.local.set({ hey: true });
    if (!hey) await chrome.tabs.create({ url: 'newtab.html?hi' });
  } else if (restarted && newtab !== false) await showSift();   // starting over with new files closed its pages. see fresh.js
});
