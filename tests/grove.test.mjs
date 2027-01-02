// The tree of tabs: everything fits, nothing overlaps, for any number of branches and leaves.
import assert from 'assert'; import { layout, grown, along } from '../extension/grove.js';
const make = counts => counts.map((n, i) => ({ id: 'b' + i, leaves: Array.from({ length: n }, (_, k) => ({ id: `l${i}-${k}` })) })), ok = m => console.log('ok', m);
const hits = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
function check(counts, w, h, more) {
  const L = layout(make(counts), { w, h, ...more }), what = `${counts} at ${w}x${h}`, boxes = [];
  assert.equal(L.leaves.length, counts.reduce((a, b) => a + b, 0), what); assert.equal(L.pills.length, counts.filter(Boolean).length, what);
  for (const l of L.leaves) {
    const from = l.side > 0 ? l.tx : l.tx - l.room; boxes.push({ id: l.id, x0: from, x1: from + l.room, y0: l.cy - 15, y1: l.cy + 15 }, { id: l.id, x0: l.cx - 16 * L.size, x1: l.cx + 16 * L.size, y0: l.cy - 15 * L.size, y1: l.cy + 15 * L.size });
  }
  for (const b of boxes) { assert(b.x0 >= -1 && b.x1 <= L.w + 1, `${what}: ${b.id} sticks out sideways`); assert(b.y0 >= 0 && b.y1 <= L.h, `${what}: ${b.id} sticks out`); }
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) assert(a.id === b.id || !hits(a, b), `${what}: ${a.id} is on top of ${b.id}`);
  for (const l of L.limbs) assert(l.p.length === 8 && l.p.every(Number.isFinite), what);
  return L;
}
for (const w of [340, 390, 700, 900, 1100, 1400, 1800]) for (const h of [360, 480, 620, 800]) for (const c of [[1], [4], [2, 2, 2], [1, 1], [5, 1, 3], [3, 2, 4, 2], [3, 2, 3, 4, 2], [7, 3, 5, 7, 2, 4], [1, 12, 1]]) check(c, w, h);
ok('252 trees, and nothing overlaps or sticks out');
for (const n of [8, 12]) assert(check(Array(n).fill(3), 1200, 600).w > 1200); ok('too many branches make it wider, so the page can scroll');
assert.equal(layout([], { w: 500, h: 400 }).leaves.length, 0); assert.equal(layout(make([0, 2]), { w: 500, h: 400 }).pills.length, 1); ok('empty trees and empty branches are fine');
const L = check([2, 2, 2], 1100, 500); for (const l of L.limbs) { assert.equal(grown(l, 0), 0); assert.equal(grown(l, 1), 1); } const trunk = L.limbs[0], twig = L.limbs.at(-1); assert(grown(trunk, .4) === 1 && grown(twig, .4) === 0); ok('it grows from the ground up');
for (const l of L.leaves) { const t = L.limbs.find(x => x.leaf === l.id), e = along(t.p, 1); assert(Math.hypot(e.x - l.x, e.y - l.y) < .5); } ok('every leaf sits on the end of its twig');
