// Which open tab is which tab on the tree. A leaf remembers the address of its tabs, and while a tab is open also its id.
// Ids are new every time chrome starts, so then the tabs are found again by their address.
import { addressOf, everyTab, isWeb, keep, own, pageKey } from './tabs.js';
import { change, hostOf, node, steps } from './tree.js';
import { editTree, getTree } from './store.js';
import { isSearch, offLimits } from './read.js';

export const record = tab => ({ id: tab.id, url: keep(addressOf(tab)), title: (tab.title || '').slice(0, 160) });
const closed = ({ id, ...x }) => x;
// this tab is no longer open anywhere on the tree, but its address stays
export const withoutIds = tabs => (tabs || []).map(closed);

// the open tabs of a leaf
export async function liveTabs(leaf) {
  const ids = new Set((leaf?.tabs || []).map(x => x.id)), open = await chrome.tabs.query({});
  return open.filter(t => ids.has(t.id)).sort((a, b) => a.index - b.index);
}

// after chrome started, or sift itself: none of the ids are right any more. the leaf you're on gets to pick first
export async function relink() {
  const open = await everyTab(), taken = new Set();
  const find = url => {
    const loose = open.filter(t => !taken.has(t.id)), tab = loose.find(t => keep(addressOf(t)) === url) || loose.find(t => pageKey(addressOf(t)) === pageKey(url));
    if (tab) taken.add(tab.id);
    return tab;
  };
  await editTree(t => {
    const mine = new Map(), leaves = steps(t).filter(n => !n.done);
    for (const leaf of leaves.sort((a, b) => (b.id === t.now) - (a.id === t.now)))
      mine.set(leaf.id, withoutIds(leaf.tabs).map(x => { const tab = find(x.url); return tab ? { ...x, id: tab.id } : x; }));
    return { ...t, nodes: t.nodes.map(n => { const { group, ...rest } = n; return n.in ? { ...rest, tabs: mine.get(n.id) || withoutIds(n.tabs) } : rest; }) };
  });
}

// A tab went somewhere else, or its title changed. Its leaf keeps up as long as it's the same site: the next module is where you left off,
// but a sign-in page or a link to somewhere else isn't what the leaf is about
export async function follow(tab) {
  const t = await getTree(), url = addressOf(tab);
  if (!isWeb(url) || own(url)) return;
  const on = steps(t).filter(n => !n.done && n.tabs?.some(x => x.id === tab.id)), leaf = on.find(n => n.id === t.now) || on[0];
  if (!leaf) return link(t, tab);
  const was = leaf.tabs.find(x => x.id === tab.id), now = record(tab);
  if (offLimits(url) && !offLimits(was.url)) return;
  if (hostOf(was.url) !== hostOf(url) && !isSearch(was.url)) return;
  if (was.url === now.url && (was.title === now.title || tab.status !== 'complete')) return;
  await editTree(t => change(t, leaf.id, n => ({ tabs: n.tabs.map(x => x.id === tab.id ? now : x) })));
}
// a page that a leaf is waiting for got opened again, like when chrome brings back the tabs from last time
async function link(t, tab) {
  if (tab.pinned || tab.incognito) return;
  const open = new Set((await chrome.tabs.query({})).map(x => x.id)), key = pageKey(addressOf(tab));
  const waits = x => !open.has(x.id) && pageKey(x.url) === key;
  const leaf = steps(t).find(n => !n.done && n.tabs?.some(waits));
  if (!leaf) return;
  const one = leaf.tabs.findIndex(waits);
  await editTree(t => change(t, leaf.id, n => ({ tabs: n.tabs.map((x, i) => i === one && waits(x) ? record(tab) : x) })));
}

// a tab closed. if its leaf has others open, you don't need that one any more. the last one keeps its address, so the leaf still knows its website
export async function gone(id, windowClosing) {
  const t = await getTree(), on = steps(t).filter(n => !n.done && n.tabs?.some(x => x.id === id));
  if (!on.length) return;
  const open = new Set((await chrome.tabs.query({})).map(x => x.id));
  await editTree(t => on.reduce((t, { id: leaf }) => node(t, leaf) ? change(t, leaf, n => ({
    tabs: !windowClosing && n.tabs.some(x => open.has(x.id)) ? n.tabs.filter(x => x.id !== id) : n.tabs.map(x => x.id === id ? closed(x) : x),
  })) : t, t));
}

// chrome sometimes swaps a tab for another one with a new id
export const swap = (from, to) => editTree(t => steps(t).some(n => n.tabs?.some(x => x.id === from))
  ? { ...t, nodes: t.nodes.map(n => n.tabs?.some(x => x.id === from) ? { ...n, tabs: n.tabs.map(x => x.id === from ? { ...x, id: to } : x) } : n) } : t);
