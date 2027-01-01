// the example tasks: never the same three twice in a row, everything gets a turn, and sift has steps for each one
import assert from 'node:assert/strict';
globalThis.localStorage = {}; const { EXAMPLES, examples } = await import('../extension/examples.js'), { stepsFor } = await import('../extension/starter.js');
const none = EXAMPLES.flat().filter(x => stepsFor(x).length < 2); assert.deepEqual(none, [], 'no steps for these');
let was = []; const seen = new Set();
for (let i = 0; i < 3000; i++) { const now = examples().split('\n'); assert.equal(now.length, 3); now.forEach((x, k) => { assert(EXAMPLES[k].includes(x)); assert.notEqual(x, was[k]); if (i < 15) seen.add(x); }); was = now; }
assert.equal(seen.size, EXAMPLES.flat().length); localStorage.examples = '{broken'; assert.equal(examples().split('\n').length, 3); console.log('examples ok');
