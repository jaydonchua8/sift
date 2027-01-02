// Beside your pages while you're on a leaf: what you're doing, the tabs for it, and the ways out.
import './fresh.js';
import {
  $, el, button, tell, still, swap, cut, hostOf, siteIcon, openPage,
  atChat, breakButton, breakLengths, countdown, timer, countOpen, doneWords, stayedOpen, wrong,
} from './small.js';
import { HEX, LEAF } from './grove.js';
import { openBot } from './link.js';
import { guide, look } from './setup.js';
import { getForest, getTree } from './store.js';
import { keep, pageKey } from './tabs.js';
import { branchOf, count, next, node } from './tree.js';

const windowId = (await chrome.windows.getCurrent()).id;
const main = $('#main');
const acts = (...buttons) => el('div', 'acts', ...buttons);
const big = name => el('h1', name.length > 44 ? 'long' : '', name);
const some = n => n === 1 ? '1 tab' : `${n} tabs`;

// what to say about the last press, under the buttons. only words go away by themselves, something to press stays
let forget = 0;
function say(what = '') {
  clearTimeout(forget);
  $('#say').replaceChildren(what);
  if (what && typeof what === 'string') forget = setTimeout(say, 15000);
}

// ---- what it shows, for each way things can be ----
const notSetUp = () => [
  big("sift sorts your open tabs by what you're working on."),
  acts(button('btn main', 'set it up', openTree)),
];

const sortThem = () => acts(button('btn main', 'sort my tabs', () => openPage('newtab.html?open#sift')));
// fresh: how many tabs there are to sort
const emptyTree = fresh => [
  big('your tree is empty.'),
  el('p', 'quiet', fresh ? 'sift looks at the tabs you have open and puts them on it.' : 'open the tabs you need, and sift can put them on it.'),
  fresh > 0 && sortThem(),
];

// next to the chatbot, with the words in its box already
const inChat = ({ head, line }) => [big(head), el('p', 'quiet', line), acts(button('link', 'use another ai', () => openPage('newtab.html?ai')))];

// they planted the last one. without these words it looked like everything was gone
const newTree = fresh => [
  big('ready for a new tree.'),
  el('p', 'quiet', `the last one is in your forest. ${fresh ? "i'll put the tabs you have open on a new one." : "open the tabs you need, and i'll put them on a new one."}`),
  fresh > 0 && sortThem(),
];

const allDone = () => [
  big('every leaf on your tree is done.'),
  acts(button('btn ink', 'open my tree', openTree)),
];

const notStarted = (tree, leaf) => [
  chip(tree, leaf),
  big(leaf.name),
  el('p', 'quiet', 'this leaf is next. press start and its tabs come to the front.'),
  acts(button('btn main', 'start', () => act('start', { id: leaf.id })), button('link', 'open my tree', openTree)),
];

const onLeaf = (tree, leaf, lengths, open, fresh) => [
  chip(tree, leaf),
  big(leaf.name),
  el('ul', 'tabs'),   // filled in by showTabs
  acts(
    button('btn ink done', doneWords(open), () => finish(leaf)),
    breakButton(lengths, minutes => act('breakStart', { minutes })),
    Object.assign(button('link', 'stop for now', () => act('back')), { title: "its tabs stay open" }),
  ),
  fresh && el('p', 'quiet', 'open a new tab whenever you want to see your tree.'),
];

function onBreak(until, branch) {
  const time = timer('p', 'time');
  stop = countdown(until, now => { time.textContent = now; }, () => setTimeout(draw, 1200));
  return [
    el('p', 'quiet', 'your break ends in'),
    time,
    acts(button('btn main', `back to ${cut(branch, 22)} now`, () => act('breakEnd'))),
  ];
}

function chip(tree, leaf) {
  const branch = node(tree, leaf.in);
  if (!branch) return null;
  const p = el('p', 'chip', drawLeaf(), el('span', '', branch.name));
  p.style.setProperty('--c', HEX[branch.color] || HEX.grey);
  p.dataset.color = branch.color;
  return p;
}

function drawLeaf() {
  const draw = (tag, look) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const name in look) e.setAttribute(name, look[name]);
    return e;
  };
  const svg = draw('svg', { viewBox: '-18 -46 36 52', 'aria-hidden': 'true' });
  svg.append(draw('path', { class: 'blade', d: LEAF }), draw('path', { class: 'vein', d: 'M0 6V-22' }));
  return svg;
}

// ---- the tabs of this leaf ----
const keyOf = address => pageKey(keep(address || ''));

async function showTabs(leaf) {
  const list = main.querySelector('.tabs'), [front] = await chrome.tabs.query({ active: true, windowId });
  const tabs = leaf.tabs || [], isFront = tab => !!front && (tab.id === front.id || keyOf(front.url) === keyOf(tab.url));
  const sig = JSON.stringify(tabs.map(tab => [tab.url, tab.title, isFront(tab)]));
  if (!list || list.dataset.sig === sig) return;
  list.dataset.sig = sig;
  list.hidden = !tabs.length;
  const focused = [...list.querySelectorAll('.tab')].indexOf(document.activeElement);
  list.replaceChildren(...tabs.map((tab, i) => tabRow(tab, isFront(tab), i)));
  list.querySelectorAll('.tab')[focused]?.focus();
}
function tabRow(tab, isFront, i) {
  const title = tab.title || hostOf(tab.url), b = button('tab', '', () => goTo(tab)), row = el('li', '', b);
  b.append(siteIcon(tab.url, 18), el('span', '', title));
  b.title = title;
  if (isFront) b.setAttribute('aria-current', 'page');
  row.style.setProperty('--i', i);
  return row;
}
async function goTo(tab) {
  const all = await chrome.tabs.query({ windowType: 'normal' });
  const open = all.find(t => t.id === tab.id) || all.find(t => keyOf(t.url || t.pendingUrl) === keyOf(tab.url));
  if (!open) return void chrome.tabs.create({ windowId, url: tab.url });
  await chrome.tabs.update(open.id, { active: true });
  await chrome.windows.update(open.windowId, { focused: true });
}

// ---- what the buttons do ----
const openTree = () => tell('openBoard');
let busy = false;   // one thing at a time. a second press while it's working does nothing

async function act(type, more = {}) {
  if (busy) return;
  busy = true;
  say();
  didThat();
  const { error } = await tell(type, { windowId, ...more });
  if (error) say(wrong(error));
  await draw();
  busy = false;
}

// the leaf fills in like it does on the tree, and its tabs leave one by one. then the next leaf comes
async function finish(leaf) {
  if (busy) return;
  busy = true;
  say();
  main.classList.add('finishing');
  const [r] = await Promise.all([tell('done', { id: leaf.id, windowId }), still || new Promise(go => setTimeout(go, 700))]);
  busy = false;
  if (r.error) say(wrong(r.error));
  else {
    say(told(r));
    didThat(leaf);
    await chrome.storage.local.set({ finished: true });   // from now on they know how it goes
  }
  await draw();
}
// over the next leaf, until they press something else. undo opens its tabs again
let past = 0;
function didThat(leaf) {
  const undo = button('link', 'undo', async () => {
    didThat();
    const old = [].concat(await tell('trash')).find(x => x.leaf === leaf.id);
    if (old) await act('restore', { id: old.id });
    await act('start', { id: leaf.id });
  });
  clearTimeout(past);
  $('#did').replaceChildren(...(leaf ? [el('span', '', 'done: ', el('b', '', cut(leaf.name, 44))), undo] : []));
  if (leaf) past = setTimeout(didThat, 20000);
}
function told({ blind, typed }) {
  if (blind) return stayedOpen(blind);
  if (typed) return `you typed something in ${some(typed)}, so ${typed === 1 ? "it's" : "they're"} still open.`;
  return '';
}

// done was pressed in the popup, and chrome closed that before it could say what stayed open. so it's said here
async function sayWhatStayed() {
  const { stayed } = await chrome.storage.session.get('stayed');
  if (!stayed) return;
  await chrome.storage.session.remove('stayed');
  if (Date.now() - stayed.at < 60e3) say(told(stayed));
}

// ---- drawing it. only what changed is drawn, so a button never moves out from under a click ----
let shown = '', ready = null, stop = () => {};
let line = Promise.resolve();   // one drawing at a time, and each one looks at how things are right then
const draw = () => line = line.then(drawNow).catch(e => console.warn('sift:', e.message));

async function isSetUp() {
  const state = await tell('state');
  if (state.error) ready = null;   // no answer. it's asked again the next time
  return !!state.error || !!state.ok && !!state.ai;
}
async function drawNow() {
  ready ??= isSetUp();
  const [isReady, tree, lengths, chat, { finished }] = await Promise.all([ready, getTree(), breakLengths(), atChat(), chrome.storage.local.get('finished')]);
  if (busy && main.classList.contains('finishing')) return;   // not in the middle of that
  const leaf = tree.now && node(tree, tree.now), until = tree.brk?.until > Date.now() ? tree.brk.until : 0;
  const after = leaf ? null : next(tree, null), open = leaf ? await countOpen(leaf) : 0;
  const fresh = leaf || after || count(tree).all ? 0 : (await tell('state')).fresh?.length || 0;
  const [name, make] = !isReady ? ['setup', notSetUp]
    : leaf && until ? [`break ${until}`, () => onBreak(until, branchOf(tree, leaf.id).name)]
    : leaf ? [`leaf ${leaf.id} ${leaf.name}`, () => onLeaf(tree, leaf, lengths, open, !finished)]
    : chat ? [`chat ${chat.head} ${chat.line}`, () => inChat(chat)]
    : after ? [`next ${after.id} ${after.name}`, () => notStarted(tree, after)]
    : count(tree).all ? ['done', allDone]
    : (await getForest()).length ? [`new tree ${fresh > 0}`, () => newTree(fresh)] : [`empty ${fresh > 0}`, () => emptyTree(fresh)];
  if (name !== shown) {
    const first = !shown;
    shown = name;
    stop();
    const parts = make().filter(Boolean);
    if (first) main.replaceChildren(...parts);
    else await swap(main, ...parts);
  }
  main.classList.remove('finishing');
  if (!leaf || until) return;
  const done = main.querySelector('.done'), says = doneWords(open);   // tabs come and go while you're on it
  if (done.textContent !== says) done.textContent = says;
  await showTabs(leaf);
}

// ---- connecting a chatbot: its guide sits next to the chatbot's own page ----
async function drawGuide() {
  const { guide: g } = await chrome.storage.session.get('guide'), box = $('#guide');
  const on = !!g && Date.now() - g.at < 20 * 60e3;
  document.body.classList.toggle('guiding', on);
  box.hidden = !on;
  if (!on) return box.replaceChildren();
  if (box.dataset.at === String(g.at)) return void box.firstChild?.step(g.step);
  box.dataset.at = g.at;
  look();
  box.replaceChildren(guide(g.bot, {
    step: g.step,
    again: () => openBot(g.url, true),
    done: async () => {   // sift's page first, because that one goes on from here, and opens the chat
      await openTree();
      await chrome.storage.session.remove('guide');
    },
    other: async () => {   // the same, and that one asks which ai again
      await openTree();
      await chrome.storage.session.set({ guide: { gone: true, at: 0 } });
    },
  }));
}

// ---- keeping up with what happens everywhere else ----
let soon = 0;
const later = () => { soon ||= setTimeout(() => { soon = 0; draw(); }, 80); };
chrome.storage.onChanged.addListener((changed, area) => {
  if (area === 'session' && changed.guide) drawGuide();
  if (area === 'session' && changed.asking) later();
  if (area === 'session' && changed.stayed?.newValue) sayWhatStayed();
  if (area !== 'local') return;
  if (changed.ai || changed.agreed) ready = null;
  if (changed.ai || changed.agreed || changed.tree || changed.breaks) later();
});
for (const event of ['onUpdated', 'onActivated', 'onRemoved']) chrome.tabs[event].addListener(later);
drawGuide();
sayWhatStayed();
draw();
