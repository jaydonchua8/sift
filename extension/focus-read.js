// just reading the tree, for pages. every change goes through focus.js in the background, one at a time
import { load } from './vault.js';
export const getForest = () => load('forest', []);   // the trees you finished, oldest first
export const getTree = async () => ({ nodes: [], now: null, parked: [], ...await load('tree', {}) });
