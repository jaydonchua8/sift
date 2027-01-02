// Every leaf is done. They all travel to their place in the big tree, the wood turns brown from the ground up, and it blooms.
// paint.js draws the big tree. This gets everybody there, so it's the same tree the whole time.
import { paint, shape } from './paint.js';
import { KINDS, along, falling } from './bloom.js';
import { draw } from './yard.js';
import { still, wait } from './move.js';

// the flower it's going to be: a different one each time, until you've seen them all. the background picks the same way when you plant it
export const flowerOf = (tree, forest) => tree.kind || KINDS[forest.length % KINDS.length];

// a few petals let go while it blooms. only numbers and our own drawings go in here
function petals({ limbs }, kind) {
  const from = limbs.filter((l, i) => l.end === 'leaf' && i % 2).map(l => [Math.round(l.p[6]), Math.round(l.p[7])]);
  const g = draw('g');
  g.innerHTML = falling(from, [], 5, kind);
  return g;
}
// a part of a curve, as a curve of its own
function piece(p, from, to) {
  const third = (to - from) / 3;
  const speed = t => {   // which way it goes at t, and how fast
    const u = 1 - t;
    return [0, 1].map(i => 3 * (u * u * (p[i + 2] - p[i]) + 2 * u * t * (p[i + 4] - p[i + 2]) + t * t * (p[i + 6] - p[i + 4])));
  };
  const a = along(p, from);
  const b = along(p, to);
  const [ax, ay] = speed(from);
  const [bx, by] = speed(to);
  return [a.x, a.y, a.x + ax * third, a.y + ay * third, b.x - bx * third, b.y - by * third, b.x, b.y];
}

// where everything on the small tree goes: wood has the limbs and leaves the leaves, both in the window, for yard.become().
// size, x and y: how the big tree's own numbers turn into places in the window
function destinations(tree, { limbs }, { size, x, y }) {
  const at = p => p.map((v, i) => v * size + (i % 2 ? y : x));
  const big = new Map(limbs.map(l => [l.key, l]));
  const trunk = big.get('trunk');
  const wood = new Map([['trunk', { p: at(trunk.p), w: trunk.width * size * 0.8 }]]);
  const leaves = new Map();

  // a branch is one bough there, and two pieces here: its bough and its stem. the one in the middle is the top half of the trunk
  for (const branch of tree.nodes.filter(n => !n.in)) {
    const bough = big.get(branch.id);
    const p = bough ? bough.p : piece(trunk.p, 0.5, 1);
    const w = (bough ? bough.width : trunk.width * 0.5) * size;
    wood.set(`b:${branch.id}`, { p: at(piece(p, 0, 0.5)), w });
    wood.set(`s:${branch.id}`, { p: at(piece(p, 0.5, 1)), w: w * 0.9 });
  }
  for (const l of limbs.filter(l => l.end === 'leaf')) {
    const tip = along(l.p, 1);
    wood.set(`t:${l.key}`, { p: at(l.p), w: l.width * size });
    leaves.set(l.key, {
      x: x + (tip.x + Math.cos(tip.angle) * 20) * size,
      y: y + (tip.y + Math.sin(tip.angle) * 20) * size,
      turn: (tip.angle * 180) / Math.PI + 90,
      size: 0.9 * size,
    });
  }
  return { wood, leaves };
}

// box: where it goes, over the tree. ground(): { x, y }, where its foot is, in the window
export function bloomed(box, { ground }) {
  let now = null;   // { tree, svg }
  function put(tree, kind) {
    const all = { ...tree, id: tree.id || 'now', kind };
    const { svg } = paint(box, all, { W: box.clientWidth, H: box.clientHeight, kind, still });
    svg.style.cssText = 'position:absolute;left:0;top:0';
    const m = svg.getScreenCTM();
    const { x, y } = ground();
    svg.style.translate = `${x - m.e}px ${y - m.f}px`;
    now = { tree, svg };
    return { all, svg, place: { size: m.a, x, y } };
  }
  return {
    get on() { return !!now; },
    get svg() { return now?.svg; },
    // it's just there, in bloom
    show(tree, kind) {
      box.hidden = false;
      put(tree, kind);
    },
    clear() {
      now = null;
      box.replaceChildren();
      box.hidden = true;
    },
    // the small tree turns into it
    async open(yard, tree, kind) {
      box.hidden = false;
      const { all, svg, place } = put(tree, kind);
      if (still) return;
      const big = shape(all);
      const { wood, leaves } = destinations(tree, big, place);
      box.style.visibility = 'hidden';
      yard.become(wood, leaves);
      await wait(1150);
      if (now?.tree !== tree) return;
      // forest.css knows how to play it: the wood from the ground up, and then the flowers, one after the other
      svg.classList.add('forest-again');
      svg.style.setProperty('--from', '0s');
      svg.append(petals(big, kind));
      box.style.visibility = '';
      await wait(Math.max(...big.plan.late) * 1000 + 1200);
    },
  };
}
