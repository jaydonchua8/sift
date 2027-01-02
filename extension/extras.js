// Closing copies: pages that are already open in another tab, and empty new tabs. What was open goes in the trash first, so it can come back.
import { addressOf, blank, busy, findExtras, samePages } from './tabs.js';
import { node, onTree } from './tree.js';
import { closeTabs, saved, toTrash } from './done.js';
import { losing } from './typed.js';

// the open tabs, and the groups nobody should touch: one claude works in, and the one of the leaf you're on.
// stay: the page where somebody is waiting for a chatbot to grow their tree
async function openTabs(tree) {
  const [tabs, groups, { waiting }] = await Promise.all([
    chrome.tabs.query({ windowType: 'normal' }), chrome.tabGroups.query({}), chrome.storage.session.get('waiting'),
  ]);
  const now = new Set(node(tree, tree.now)?.tabs?.map(x => x.id));
  const off = new Set([...groups.filter(busy).map(g => g.id), ...tabs.filter(t => now.has(t.id) && t.groupId !== -1).map(t => t.groupId)]);
  return { tabs, off, stay: new Set([waiting]) };
}
// "close copies of the same tab when it sorts" in the settings. if they turned it off, copies stay open and get sorted like any other tab.
// empty new tabs close either way, because there's nothing in them
const closesCopies = async () => (await chrome.storage.local.get('closeCopies')).closeCopies !== false;

// which tabs are copies right now, and which ones are empty. a tab that's on the tree never is
export async function findCopies(tree) {
  const [{ tabs, off, stay }, too] = await Promise.all([openTabs(tree), closesCopies()]), mine = onTree(tree);
  return findExtras(tabs, off, stay).filter(t => !mine.has(t.id) && (too || t.empty));
}

// ids: the copies to close. a lot can happen between finding them and closing them, so each one is looked at again: the same page still has to be open
// somewhere else, and nothing can be typed in this one.
// -> { id: where they are in the trash, closed: how many, empty: how many of those were empty new tabs, stayed: the copies that are still open, typed and blind: why }
export async function closeCopies(tree, ids) {
  const wanted = new Set(ids);
  if (!wanted.size) return { id: null, closed: 0, empty: 0, stayed: [], typed: 0, blind: 0 };
  const [{ tabs, off, stay }, too] = await Promise.all([openTabs(tree), closesCopies()]), mine = onTree(tree);
  const mayGo = t => wanted.has(t.id) && !mine.has(t.id) && !off.has(t.groupId) && !t.active && !t.pinned && !t.audible;
  const twice = !too ? [] : samePages(tabs, off).flatMap(set => {
    const going = set.filter(mayGo);
    return going.length < set.length ? going : going.slice(1);   // one of them always stays
  });
  const used = await losing(twice), pages = twice.filter(t => !used.has(t.id));
  const spare = new Set(findExtras(tabs, off, stay).filter(t => t.empty).map(t => t.id)), empty = tabs.filter(t => mayGo(t) && spare.has(t.id));
  const where = t => ({ ...saved(t), was: t.id, windowId: t.windowId });
  const id = pages.length ? await toTrash({ name: 'copies', color: 'grey', extra: true, tabs: pages.map(where) }) : null;
  const gone = await closeTabs([...pages, ...empty]);
  const closed = new Set(gone.map(t => t.id));
  return {
    id, closed: gone.length, empty: gone.filter(t => blank(addressOf(t))).length,
    stayed: twice.filter(t => !closed.has(t.id)), typed: used.size - used.blind.size, blind: used.blind.size,
  };
}
