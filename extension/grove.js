// Where everything goes on the tree of tabs: one trunk, a bough for every branch, and a leaf for every website, with room next to
// each leaf to say what it is. Only numbers in here, no page and no chrome, so the website and the extension draw the same tree.

export const HEX = { blue: '#1a73e8', orange: '#e8710a', green: '#188038', red: '#d93025', cyan: '#007b83', yellow: '#b06000', pink: '#d01884', purple: '#8430ce', grey: '#5f6368' };
export const COLORS = ['blue', 'orange', 'green', 'red', 'cyan', 'yellow'];   // the order branches get them in
export const LEAF = 'M0 0C-20 -6 -22 -30 0 -44C22 -30 20 -6 0 0Z';   // 44 long, about 31 wide, its base at 0 0, pointing up

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const round = n => Math.round(n * 10) / 10;
export const path = p => `M${round(p[0])} ${round(p[1])}C${p.slice(2).map(round).join(' ')}`;

// a point on a limb, and which way it's going there. t: 0 is its start, 1 is its end
export function along(p, t) {
  const u = 1 - t, mix = (a, b, c, d) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  const way = (a, b, c, d) => 3 * u * u * (b - a) + 6 * u * t * (c - b) + 3 * t * t * (d - c);
  return { x: mix(p[0], p[2], p[4], p[6]), y: mix(p[1], p[3], p[5], p[7]), angle: Math.atan2(way(p[1], p[3], p[5], p[7]), way(p[0], p[2], p[4], p[6])) };
}

// how much of a limb is there when the whole tree is g grown. 0 is a seed, 1 is all of it. the wood grows from the ground up
const WHEN = { trunk: [0, 0.34], bough: [0.26, 0.62], stem: [0.5, 0.84], twig: [0.72, 1] };
export function grown(limb, g) {
  const [from, to] = WHEN[limb.part || limb.kind];
  return clamp((g - from) / (to - from), 0, 1);
}

const TURN = 62, REACH = 18;   // how far a leaf leans out, in degrees, and how far its base is from the stem
const MOST = 216, LEAST = 104;   // room for the words next to a leaf, in pixels
const EMPTY = (w, h) => ({ w, h, size: 1, limbs: [], leaves: [], pills: [], base: [w / 2, h], fork: [w / 2, h * 0.7] });

// branches: [{ id, leaves: [{ id }] }], left to right. gives back a size bigger than w or h when it can't fit, so the page can scroll
// most and least: how much room each leaf gets for its words. 0 for both draws only the leaves. tight: less air between branches
export function layout(branches, { w, h, most = MOST, least = LEAST, tight = false } = {}) {
  const list = branches.filter(b => b.leaves.length); if (!list.length) return EMPTY(w, h);
  const spread = wideTree(list, w, h, most, least, tight);
  return spread.w > w + 1 && w < 760 && least ? tallTree(list, w, h, most) : spread;
}

// one leaf, on a stem at the point `from`. s: 1 is to the right, -1 to the left
function hang(out, leaf, branch, from, y, s, size, room) {
  const x = from.x + s * REACH * size, by = y + 9 * size, turn = s * TURN, rad = turn * Math.PI / 180;
  out.limbs.push({ key: 't:' + leaf.id, kind: 'twig', branch, leaf: leaf.id, width: 3.6 * size,
    p: [from.x, from.y, from.x + s * 3, from.y - 6 * size, x - s * 9 * size, by + 5 * size, x, by] });
  out.leaves.push({ id: leaf.id, branch, x, y: by, turn, side: s, room,
    cx: x + 23 * size * Math.sin(rad), cy: by - 23 * size * Math.cos(rad),   // the middle of the leaf, where the site's icon goes
    tx: x + 44 * size * Math.sin(rad) + s * 9 });   // where its words start
}

// every branch is a stem of its own, side by side
function wideTree(list, w, h, most, least, tight) {
  const n = list.length, middle = n % 2 ? (n - 1) / 2 : -1, pad = w < 600 || tight ? 10 : 24, gap = tight ? 14 : n > 4 ? 22 : 34, inner = middle < 0 ? 62 : 0;   // inner: between the two in the middle, so their names don't touch
  const spare = w - pad * 2 - gap * (n - 1) - inner;
  // the one in the middle can have leaves on both sides, if there's room for the words
  const both = i => i === middle && twoSided, twoSided = middle >= 0 && list[middle].leaves.length > 1 && spare / (n + 1) > least + 58;

  // how tall it can be decides how big a leaf is, and how high it stands
  const rows = i => both(i) ? list[i].leaves.length * 0.62 + 0.38 : list[i].leaves.length, tallest = Math.max(...list.map((_, i) => rows(i)));
  const step = clamp((h - 54 - 62 - 48) / tallest, 44, 84), slots = n + (twoSided ? 1 : 0), size = clamp(Math.min(step / 62, (spare / slots - least - 8) / (REACH + 42)), 0.78, 1.18), left = Math.max(0, h - 54 - 62 - 48 - step * tallest);
  const trunk = 54 + Math.min(64, left * 0.3), rise = 62 + Math.min(72, left * 0.36), high = Math.max(h, 54 + 62 + 48 + step * tallest);

  const leafWide = (REACH + 42) * size + 8, room = clamp(spare / slots - leafWide, least, most);
  const widths = list.map((_, i) => (leafWide + room) * (both(i) ? 2 : 1)), total = widths.reduce((a, b) => a + b, 0) + gap * (n - 1) + inner, wide = Math.max(w, total + pad * 2);

  // the stem of a branch on the left is on the right of its words, and the other way around
  let x = (wide - total) / 2; const stems = list.map((_, i) => {
    const side = i === middle || i >= n / 2 ? 1 : -1; if (middle < 0 && i === n / 2) x += inner;
    const at = both(i) ? x + widths[i] / 2 : side < 0 ? x + widths[i] : x; x += widths[i] + gap; return { side, x: at };
  });
  const trunkX = middle >= 0 ? stems[middle].x : (stems[n / 2 - 1].x + stems[n / 2].x) / 2, fork = [trunkX, high - trunk], foot = fork[1] - rise;
  const out = { w: wide, h: high, size, base: [trunkX, high], fork, leaves: [], pills: [],
    limbs: [{ key: 'trunk', kind: 'trunk', width: 17 * size, p: [trunkX, high, trunkX + 4, high - trunk * 0.35, trunkX - 4, high - trunk * 0.7, ...fork] }] };

  list.forEach((b, i) => {
    const { side, x: sx } = stems[i], far = i === middle ? 0 : i < n / 2 ? Math.floor(n / 2) - i : i - Math.ceil(n / 2) + 1;
    // the ones further out leave the trunk lower and run flatter, so they pass under the ones closer in
    const from = fork[1] + Math.max(0, far - 1) * 14, over = sx - trunkX, count = b.leaves.length;
    out.limbs.push({ key: 'b:' + b.id, kind: 'bough', branch: b.id, width: 10.5 * size, p: i === middle
      ? [trunkX, from, trunkX + 2, from - rise * 0.3, sx - 2, foot + rise * 0.3, sx, foot]
      : [trunkX, from, trunkX + over * 0.42, from - rise * 0.16, sx - over * 0.02, from - rise * 0.12, sx, foot] });

    const gapY = both(i) ? step * 0.62 : step, top = foot - 46 * size - gapY * (count - 1), long = foot - top - 10 * size, lean = i === middle ? 0 : side * Math.min(14, count * 4);
    const stem = [sx, foot, sx, foot - long * 0.35, sx + lean * 0.3, foot - long * 0.7, sx + lean, foot - long];
    out.limbs.push({ key: 's:' + b.id, kind: 'bough', part: 'stem', branch: b.id, width: 7 * size, p: stem });
    b.leaves.forEach((leaf, k) => {   // the first one is on top, where people start reading
      const y = top + k * gapY; hang(out, leaf, b.id, along(stem, clamp((foot - y - 12 * size) / long, 0.02, 1)), y, both(i) && k % 2 ? -1 : side, size, room);
    });
    out.pills.push({ id: b.id, x: sx, y: foot + 2, side: both(i) ? 0 : side });
  });
  return out;
}

// for phones: one long trunk, and the branches sit on it one above the other
function tallTree(list, w, h, most) {
  const size = 1, step = 58, x = w / 2, room = Math.min(most, w / 2 - (REACH + 42) * size - 20), tag = 44, block = b => tag + 26 + step * (b.leaves.length - 1) + 30;
  const high = Math.max(h, list.reduce((sum, b) => sum + block(b), 0) + 66), out = { w, h: high, size, base: [x, high], fork: [x, high - 50], leaves: [], pills: [], limbs: [] };
  let y = high - 50; out.limbs.push({ key: 'trunk', kind: 'trunk', width: 14, p: [x, high, x + 3, high - 18, x - 3, high - 34, x, y] });
  [...list].reverse().forEach((b, i) => {   // from the ground up, so the first one ends up on top
    const up = y - block(b), sway = i % 2 ? 3 : -3, last = i === list.length - 1, end = last ? up + 34 : up, stem = [x, y, x + sway, y - (y - end) * 0.35, x - sway, y - (y - end) * 0.7, x, end];
    out.limbs.push({ key: 's:' + b.id, kind: 'bough', part: 'stem', branch: b.id, width: 11 - Math.min(5, i), p: stem });
    const top = y - tag - 20 - step * (b.leaves.length - 1);
    b.leaves.forEach((leaf, k) => { const ly = top + k * step; hang(out, leaf, b.id, along(stem, clamp((y - ly - 12) / (y - end), 0.02, 1)), ly, k % 2 ? -1 : 1, size, room); });
    out.pills.push({ id: b.id, x, y: y - 12, side: 0 }); y = up;
  });
  return out;
}
