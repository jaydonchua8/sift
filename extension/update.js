// Coming from a version before 0.20. That one had a tree with any number of levels, a separate list of to-dos and groups you put away (`board`), and pages that were
// saved for later (`parked`). Everything moves onto the tree, once. Parked pages stay parked, and show up under later.
import { load, save } from './vault.js';
import { getForest, getTree } from './store.js';
import { addBoard } from './tree.js';

const GONE = ['hints', 'lastRun', 'wants', 'auto', 'collapseOthers', 'extras', 'provider', 'tip', 'toured', 'setup', 'board'];

export async function bringOver() {
  const had = await chrome.storage.local.get(null);
  if (!had.board && (!had.tree || (await load('tree', {})).v === 2)) return;
  const list = await load('board', []), tree = addBoard(await getTree(), list);
  await save('tree', { ...tree, nodes: [...tree.nodes] });   // saved before anything old is deleted
  if (had.forest) await save('forest', await getForest());
  if (had.ai === undefined) await chrome.storage.local.set({ ai: whichAI(had) });
  await chrome.storage.local.remove(GONE);
}
// what used to be a few settings is one now
function whichAI(had) {
  if (had.chat) return ['claude', 'chatgpt', 'gemini'].includes(had.bot) ? had.bot : 'claude';
  if (had.apiKey && had.provider !== 'chrome') return 'key';
  return had.provider === 'chrome' ? 'chrome' : '';
}
