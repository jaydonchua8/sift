// What sift remembers: your tree, and your forest of finished ones. Pages only read it.
// Every change is made in the background, one at a time, so two at once can never lose one.
import { load, save } from './vault.js';
import { twoLevels } from './tree.js';

const EMPTY = { nodes: [], now: null, brk: null, parked: [] };

// a tree from before version 0.20 could be deeper. it's made two levels here, and saved that way with the next change
export const getTree = async () => twoLevels({ ...EMPTY, ...await load('tree', {}) });

// the trees you finished, oldest first
export const getForest = async () => (await load('forest', [])).map(tree => ({ ...tree, nodes: twoLevels(tree, true).nodes }));

let line = Promise.resolve();

// only for the background. change: the tree -> the new tree, or the same one if there's nothing to change
export function editTree(change) {
  const run = line.then(async () => {
    const was = await getTree(), now = await change(was);
    if (now !== was) await save('tree', now);
    return now;
  });
  line = run.catch(() => {});
  return run;
}
