// The new tab page: your open tabs as a tree. This file knows what there is, and what to show when.
//   yard.js draws the tree, pile.js the tabs made of paper, ground.js the pile for later and the trash can, and now.js says what to do
//   hi.js is the first run and sort.js every sort, cards.js is what opens when you press something, woods.js is the forest
// It never changes the tree itself. That's what the messages to the background are for.
import './fresh.js';
import { $, tell, letItLook, openPanel } from './small.js';
import { getForest, getTree } from './store.js';
import { talk, quiet } from './talk.js';
import { yard as makeYard } from './yard.js';
import { pile as makePile, throwAway } from './pile.js';
import { face as makeFace } from './face.js';
import { makeGround } from './ground.js';
import { bloomed, flowerOf } from './bloomed.js';
import { areSorted, makeNow } from './now.js';
import { makeCards } from './cards.js';
import { close } from './card.js';
import { search } from './search.js';
import { onPanel, panelHere } from './panel.js';
import { leave } from './flow.js';
import { still, wait } from './move.js';
import * as hi from './hi.js';
import { boom, sift } from './sort.js';
import { BLIND } from './tabs.js';
import * as T from './tree.js';

const me = await chrome.tabs.getCurrent();   // this tab
const asked = new URLSearchParams(location.search);
const some = (n, what = 'tab') => `${n} ${what}${n === 1 ? '' : 's'}`;
const pause = ms => wait(still ? 0 : ms);

// ---- what there is ----
let state = { fresh: [], later: [] };
let tree = { nodes: [] };
let forest = [];
let trash = [];
let panel = false;   // the side panel is open next to this page
let reads = 0;
let newest = 0;
async function read() {
  const mine = ++reads;
  const [now, t, f, bin, open] = await Promise.all([tell('state'), getTree(), getForest(), tell('trash'), panelHere(me)]);
  if (mine < newest) return;   // one that started later was faster, so this is old news
  newest = mine;
  panel = open;
  state = { fresh: [], later: [], ...now };
  tree = t;
  forest = f;
  trash = Array.isArray(bin) ? bin : [];
  if (!state.undo) sorted = null;   // that sort is over, or somebody took it back
}

// ---- the parts of the page ----
const words = talk($('#say'));
const face = makeFace($('#face'));
const ground = makeGround();
const yard = makeYard($('#tree'), { pickLeaf: (id, by) => cards.leaf(id, by), pickBranch: (id, by) => cards.branch(id, by) });
const bloom = bloomed($('#bloom'), { ground: ground.middle });
const pile = makePile($('#pile'), { ground: underTheTree });
// the pile lies around the trunk, or in the middle when there is no tree
function underTheTree() {
  const middle = ground.middle();
  return yard.empty ? middle : { ...middle, x: yard.base().x };
}

// ---- how the page looks ----
// 'tree': the normal one. 'hi', 'boom' and 'calm': the first run or a sort has it to itself, see flow.js
let look = 'tree';
let busy = false;    // something is in the air, so nothing gets drawn
let sorted = null;   // what the last sort did, in words: { head, closed }
let touring = false; // the walk on their own tree says what to do, so nothing else does
function setLook(next) {
  look = next;
  document.body.dataset.look = next;
  if (next !== 'tree') $('#fresh').hidden = true;
  reading(false);
  sitDown();
}
// the words are big, and the face is over them
const isBig = () => look === 'hi' || look === 'boom';
function sitDown(now = false) {
  $('#spot').hidden = !isBig();
  face.sit($(isBig() ? '#spot' : '#home'), now);
}
// they unfolded everything that sift reads, so that gets the whole page
function reading(yes) {
  $('#yard').classList.toggle('reading', yes);
  if (!yes) $('#face').style.translate = '';
}
$('#top').addEventListener('scroll', e => { $('#face').style.translate = `0 ${-e.target.scrollTop}px`; });
// there isn't much room next to the tree, or it scrolls
const isPacked = () => innerWidth < 620 || yard.over;

// ---- drawing it ----
function draw({ quick = false } = {}) {
  if (look !== 'tree' || busy) return;
  const leaf = T.node(tree, tree.now);
  const onBreak = tree.brk?.until > Date.now();
  if (leaf) sorted = null;   // that's old news once they started one
  const { all, done } = T.count(tree);
  const first = sorted && !leaf && !done && !touring && T.next(tree);   // right after a sort. later there's a button for it
  drawTree({ now: leaf && !onBreak ? leaf.id : null, first: first ? first.id : null, quick });

  ground.pack(isPacked());
  ground.show({ can: all > 0 || trash.length > 0, later: state.later.length > 0 }, quick);
  ground.later(state.later);
  ground.closed(trash, sorted?.closed);
  ground.fill(trash);

  const n = state.fresh.length;
  $('#fresh').hidden = !n || !all || !!leaf || done === all;
  $('#fresh').textContent = `sort ${some(n, 'new tab')}`;
  $('#views').hidden = !forest.length && !(all && done === all);
  if (all || !n) pile.clear();
  speak({ leaf, onBreak, said: sorted?.head, quick, touring });
}
// the tree, or the big one in bloom when everything on it is done
function drawTree(how) {
  if (!T.finished(tree)) {
    if (!bloom.on) return yard.set(tree, how);
    bloom.clear();
    yard.clear();
    return yard.set(tree, { ...how, quick: true });
  }
  if (bloom.on) return;
  const kind = flowerOf(tree, forest);
  if (yard.empty || how.quick || still) return bloom.show(tree, kind);
  yard.set(tree, how);
  bloom.open(yard, tree, kind).then(() => { if (bloom.on) yard.clear(); });
}

// ---- doing things. everything goes through a message, and then it's all drawn again ----
// stay: the card that's open stays open
async function act(type, more = {}, { stay = false } = {}) {
  if (!stay) close(false);
  const r = await tell(type, { windowId: me.windowId, ...more });
  if (r.error) say(r.error);
  await read();
  draw();
  return r;
}
// one line over the ground. undo: [words, what it does], for a button next to it
let noteTimer = 0;
function say(text, undo) {
  const note = $('#note');
  const hide = () => note.classList.remove('on');
  note.replaceChildren(text);
  if (undo) note.append(' ', quiet(undo[0], () => { hide(); undo[1](); }));
  note.classList.add('on');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(hide, undo ? 12000 : 7000);
}
async function goTo({ id, url }) {
  const open = await chrome.tabs.query({});
  const tab = open.find(t => t.id === id) || open.find(t => t.url === url);
  if (!tab) return chrome.tabs.create({ url });
  await chrome.tabs.update(tab.id, { active: true });
  return chrome.windows.update(tab.windowId, { focused: true });
}

// done: the leaf fills in, and its tab comes off the tree, crumples up and lands in the can. the background hears about it just before
// it lands, because the next leaf's tab comes to the front then
async function done(id) {
  const leaf = T.node(tree, id);
  const at = yard.spot(id);
  if (!leaf || busy) return;
  busy = true;
  sorted = null;
  close(false);
  yard.fill(id);
  const throws = at && !still && leaf.tabs?.length > 0;
  const thrown = throws && throwAway($('#pile'), leaf.tabs, at, ground.can);
  if (throws) await wait(1350);
  const r = await tell('done', { id, windowId: me.windowId });
  if (r.error) yard.fill(id, 0);
  await thrown;
  busy = false;
  await read();
  draw();
  if (r.error) say(r.error);
  else stayedOpen(r);
}
// some tabs didn't close. typed: you typed something in them. blind: sift isn't allowed to look inside, so it can't tell
function stayedOpen({ typed = 0, blind = 0 }) {
  if (blind) {
    say(`${some(blind)} stayed open. ${BLIND}`, ['let it look', async () => {
      if (await letItLook()) say('ok. from now on i can tell, and tabs with nothing typed in them close.');
    }]);
  } else if (typed) say(`you typed something in ${some(typed)}, so ${typed === 1 ? 'it' : 'they'} stayed open.`);
}
function undoSort() {
  sorted = null;
  act('siftUndo');
}
// one finished branch, or the whole tree. the whole tree walks over to the forest by itself
async function plant(id) {
  if (id) {
    const r = await act('plant', { id });
    if (!r.error) say(`${T.called(forest.at(-1))} is in your forest now.`, ['look at it', () => show('forest')]);
    return;
  }
  const { lift } = await import('./woods.js');
  const held = bloom.svg && lift(bloom.svg);
  const r = await act('plant');
  if (!r.error) return show('forest', { id: forest.at(-1).id, ...held });
  held?.svg.remove();
  bloom.clear();
  draw({ quick: true });
}

// ---- tree or forest ----
let woods = null;
async function show(view, fresh) {
  close(false);
  leave();
  for (const b of document.querySelectorAll('#views button')) b.setAttribute('aria-pressed', b.dataset.view === view);
  if (view === 'forest') {
    const { makeWoods } = await import('./woods.js');
    woods ??= makeWoods(page, () => show('tree'));
    woods.open(fresh);
    $('#yard').hidden = true;
    return;
  }
  $('#yard').hidden = false;
  woods?.close();
  setLook('tree');
  await read();
  if (state.ok) draw({ quick: true });
  else hi.hello(page);
}

// ---- what the other files need from the page ----
const watchers = new Set();   // who wants to know when a tab opens or closes, or when somebody comes back to this page
const page = {
  me, asked, words, face, yard, pile, ground,
  read, act, say, goTo, done, plant, undoSort, again, reading,
  look: setLook,
  get state() { return state; },
  get tree() { return tree; },
  get trash() { return trash; },
  get forest() { return forest; },
  get panel() { return panel; },
  get big() { return isBig(); },
  get packed() { return isPacked(); },
  get isReading() { return $('#yard').classList.contains('reading'); },
  openLeaf: id => cards.leaf(id, yard.leaf(id)),
  startLeaf(id) {
    openPanel(me.windowId);   // first, because chrome only allows that inside the click
    return act('start', { id });
  },
  walked() { touring = false; },
  onTabs(f) {
    watchers.add(f);
    return () => watchers.delete(f);
  },
  // back to the normal page
  async home(note) {
    leave();
    pile.clear();
    setLook('tree');
    await read();
    draw();
    if (note) say(note);
  },
  // a sort is over: say what it did, and the first time, show them around on their own tree.
  // tabs: how many were sorted. branches: on how many of them. more: there was a tree already. closed: every tab that closed.
  // empty: how many of those were empty new tabs. typed and blind: see stayedOpen
  async sorted({ tabs, branches, more, closed, empty, typed, blind, error }) {
    const twice = closed - empty;
    const parts = [twice && `${twice} cop${twice === 1 ? 'y' : 'ies'}`, empty && `${empty} empty`].filter(Boolean);
    sorted = {
      head: areSorted(tabs, more ? 'new ' : ''),
      closed: closed ? `${closed} closed: ${parts.join(', ')}` : '',
    };
    leave();
    pile.clear();
    await words.hush();
    setLook('tree');
    const rest = () => (error ? say(error) : stayedOpen({ typed, blind }));
    const { toured } = await chrome.storage.local.get('toured');
    touring = !toured && branches > 0;
    await pause(320);
    draw();
    if (!touring) return rest();
    await pause(1100);
    if (look === 'tree' && !tree.now) return showAround(rest);
    touring = false;
    draw();
  },
};
const cards = makeCards(page);
const speak = makeNow(page);

// then: what comes after it
function showAround(then) {
  touring = true;
  draw();
  hi.walk(page, () => { again(260); then?.(); });   // not right away, because they may be in the middle of a click
}

// ---- keeping up with what changes, here or somewhere else ----
let soon = 0;
function again(ms = 60) {
  clearTimeout(soon);
  soon = setTimeout(catchUp, ms);
}
async function catchUp() {
  if (look !== 'tree' || busy) return;
  if (pile.cards.length && !tree.nodes.length && (await getTree()).nodes.length) return fromOutside();
  await read();
  draw();
  woods?.again();
}
// A tree came while the tabs were still lying here: somebody asked claude for it on their own, or sorted in another window.
// The tabs fly onto it, as soon as somebody is looking. When the page shows up again it comes back here
async function fromOutside() {
  if (document.hidden) return;
  const before = tree;
  busy = true;
  await pause(500);   // the real tabs are still moving
  await read();
  busy = false;
  if (look === 'tree' && tree.nodes.length) boom(page, { before });
  else draw();
}
chrome.storage.onChanged.addListener((c, area) => {
  if (area === 'local' ? c.tree || c.forest || c.ai || c.trash || c.breaks : c.undo || c.strays) again();
});
function lookAgain() {
  for (const f of watchers) f();
  again(0);
}
let moved = 0;
function tabsChanged() {   // often a few at once
  clearTimeout(moved);
  moved = setTimeout(lookAgain, 180);
}
for (const e of ['onCreated', 'onRemoved', 'onUpdated', 'onAttached']) chrome.tabs[e].addListener(tabsChanged);
chrome.tabs.onAttached.addListener((id, { newWindowId }) => { if (id === me.id) me.windowId = newWindowId; });
document.addEventListener('visibilitychange', () => { if (!document.hidden) lookAgain(); });
onPanel(() => again(120));

// the pile gets the room that's left under the words. without any, it's gone until there is
function makeRoom() {
  const line = ground.middle();
  const room = line.y - $('#top').getBoundingClientRect().bottom - 26;
  pile.room(line.width - 48, room);
  $('#pile').classList.toggle('no-room', (look === 'hi' || look === 'calm') && (room < 40 || !pile.fits));
}
new ResizeObserver(() => {
  if (page.isReading) return;
  makeRoom();
  if (look === 'hi' || look === 'calm') pile.settle();
}).observe($('#top'));
addEventListener('resize', () => {
  makeRoom();
  sitDown(true);
  if ($('#yard').hidden) return;
  yard.fit();
  pile.fit();
  ground.pack(isPacked());
  if (bloom.on) bloom.show(tree, flowerOf(tree, forest));
});

// ---- what you can press ----
search($('#search'), me, say);
$('#fresh').onclick = () => sift(page);
$('#later').onclick = e => cards.later(e.currentTarget);
$('#trash').onclick = e => cards.closed(e.currentTarget);
$('#home').onclick = () => show('tree');
for (const b of document.querySelectorAll('#views button')) b.onclick = () => show(b.dataset.view);
addEventListener('keydown', e => {   // enter presses the orange one
  if (e.key === 'Enter' && e.target === document.body) $('#say .btn.main')?.click();
});

// ---- the ways in: ?hi after installing, ?ai and ?tour from the settings, ?sift and #sift from the popup and the keyboard ----
async function start() {
  const { waiting } = await chrome.storage.session.get('waiting');
  if (waiting === me.id) await chrome.storage.session.remove(['waiting', 'asking']);   // it was waiting for a chatbot, and then somebody reloaded it
  await read();
  document.body.hidden = false;
  setLook('tree');
  sitDown(true);
  makeRoom();
  const { getting, hi: answer } = await chrome.storage.local.get(['getting', 'hi']);
  if (!state.ok || (asked.has('hi') && !tree.nodes.length)) return hi.hello(page);
  if (getting && !state.ai) return hi.download(page);
  if (asked.has('ai') || (!state.ai && answer !== 'not now')) return hi.choose(page);
  draw({ quick: true });
  if (location.hash === '#sift' || asked.has('sift')) return siftNow();
  if (asked.has('tour')) showAround();
}
function siftNow() {
  history.replaceState(null, '', location.pathname + '?open');   // so going back to this page doesn't sort again
  sift(page);
}
addEventListener('hashchange', () => { if (location.hash === '#sift') siftNow(); });

// an extension can't switch its new tab page off. so when somebody turned it off in the settings, it hands the tab to chrome's own page
const { newtab } = await chrome.storage.local.get('newtab');
if (newtab === false && !location.search && !location.hash) {
  addEventListener('pageshow', e => e.persisted && location.reload());
  chrome.tabs.update(me.id, { url: 'chrome://new-tab-page/' });
} else await start();
