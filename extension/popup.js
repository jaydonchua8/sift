// The little window behind sift's button. It says one thing, and the button on top is what to do about it.
import './fresh.js';
import {
  $, el, button, tell, cut, hostOf, shortHost, siteIcon, openPage, openPanel,
  atChat, breakButton, breakLengths, countdown, timer, countOpen, doneWords, stayedOpen, wrong,
} from './small.js';
import { getForest, getTree } from './store.js';
import { branchOf, count, next } from './tree.js';

const windowId = (await chrome.windows.getCurrent()).id;
const main = $('#main');
const words = (...inside) => el('div', 'words', ...inside);
const acts = (...buttons) => el('div', 'acts', ...buttons);
const big = name => el('h1', name.length > 60 ? 'long' : '', name);

// ---- what it says, for each way things can be ----
const noAnswer = why => [words(big(why)), acts(button('btn main', 'try again', draw))];

const notSetUp = () => [
  words(big("sift sorts your open tabs by what you're working on.")),
  acts(button('btn main', 'set it up', openTree)),
];

const notSorted = n => [
  words(big(n === 1 ? "1 tab isn't on your tree" : `${n} tabs aren't on your tree`)),
  acts(button('btn main', 'sort my tabs', () => leaveFor('newtab.html?open#sift')), button('btn', 'open my tree', openTree)),
];

// they're at the chatbot, and sift's page waits for the tree
const inChat = ({ head, line }) => [words(big(head), el('p', 'quiet', line)), acts(button('btn ink', 'open my tree', openTree))];

// they planted the last one. without these words it looked like everything was gone
const newTree = () => [
  words(big('ready for a new tree.'), el('p', 'quiet', "the last one is in your forest. i'll put the tabs you have open on a new one.")),
  acts(button('btn main', 'sort my tabs', () => leaveFor('newtab.html?open#sift')), button('btn', 'open my tree', openTree)),
];

function sorted(tree) {
  const after = next(tree, null);
  const none = count(tree).all ? 'every leaf on your tree is done.' : "there aren't any tabs to sort right now.";
  if (!after) return [words(big(none)), acts(button('btn ink', 'open my tree', openTree))];
  return [
    words(el('p', 'quiet', 'your tabs are sorted. next is'), big(after.name)),
    acts(button('btn main', 'start', () => startIt(after)), button('btn', 'open my tree', openTree)),
  ];
}

function onLeaf(leaf, lengths, open) {
  return [
    words(big(leaf.name), sites(leaf)),
    acts(button('btn ink', doneWords(open), () => act('done', { id: leaf.id })), breakButton(lengths, minutes => act('breakStart', { minutes }))),
  ];
}

function onBreak(until, branch) {
  const time = timer('p', 'time');
  stop = countdown(until, now => { time.textContent = now; }, () => setTimeout(draw, 1200));
  return [
    words(el('p', 'quiet', 'your break ends in'), time),
    acts(button('btn main', `back to ${cut(branch, 20)} now`, () => act('breakEnd'))),
  ];
}

// "khanacademy.org", or "khanacademy.org and 2 more"
function sites(leaf) {
  const hosts = [...new Set((leaf.tabs || []).map(t => hostOf(t.url)).filter(Boolean))];
  if (!hosts.length) return null;
  const more = hosts.length > 1 && el('span', '', `and ${hosts.length - 1} more`);
  return el('p', 'site quiet', siteIcon(leaf.tabs[0].url), el('span', 'host', shortHost(hosts[0])), more);
}

// ---- what the buttons do ----
async function leaveFor(page) { await openPage(page); window.close(); }
async function openTree() { await tell('openBoard'); window.close(); }
async function startIt(leaf) {
  openPanel(windowId);   // first, because chrome only allows that inside the click
  await act('start', { id: leaf.id });
  if (!note) window.close();
}

let busy = false, note = null;   // a second press while it's working does nothing. note: what to say under the buttons about the last press
async function act(type, more = {}) {
  if (busy) return;
  busy = true;
  const { error, blind } = await tell(type, { windowId, ...more });
  note = error ? wrong(error) : blind ? stayedOpen(blind) : null;
  await draw();
  busy = false;
}

$('#gear').onclick = () => leaveFor('settings.html');
addEventListener('keydown', e => {   // enter presses the main one, which is always on top
  if (e.key === 'Enter' && !e.target.closest?.('button')) main.querySelector('.btn')?.click();
});

// ---- drawing it ----
let stop = () => {};
async function draw() {
  const [state, tree, lengths, forest, chat] = await Promise.all([tell('state'), getTree(), breakLengths(), getForest(), atChat()]);
  const open = state.now ? await countOpen(state.now) : 0;
  stop();
  const until = state.brk?.until > Date.now() ? state.brk.until : 0;
  const parts = state.error ? noAnswer(state.error)
    : !state.ok || !state.ai ? notSetUp()
    : state.now && until ? onBreak(until, branchOf(tree, state.now.id)?.name || 'it')
    : state.now ? onLeaf(state.now, lengths, open)
    : chat ? inChat(chat)
    : state.fresh?.length && forest.length && !count(tree).all ? newTree()
    : state.fresh?.length ? notSorted(state.fresh.length)
    : sorted(tree);
  main.replaceChildren(...parts, ...(note ? [note] : []));
}
chrome.storage.onChanged.addListener((changed, area) => { if (area === 'local' && (changed.tree || changed.ai)) draw(); });
draw();
