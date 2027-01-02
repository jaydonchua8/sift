// Draws a finished tree, in full bloom. One trunk, a bough for every branch, and a puff of leaves with a flower in it for every leaf.
// The same tree is drawn three ways: as an svg (the big one you picked, it can move), straight onto a canvas (the forest, it's fast),
// and as a picture to keep. No chrome in here, the website uses it too. The styles are in forest.css.
import { inBloom, markup, falling, draw, shapes, along, curve, leavesOf, FLOWERS, KINDS, WOOD, GRAIN } from './bloom.js';

// chrome's group colors, a bit lighter, so they can be read on black as well as on white
export const LIGHT = {
  blue: '#4a90f0', orange: '#e08328', green: '#2ea55a', red: '#ea5a4f', cyan: '#1fa9b3', yellow: '#cfa117', pink: '#e2529d', purple: '#a566e6', grey: '#8a8d92',
};
const NS = 'http://www.w3.org/2000/svg';
const LEAF = 'M0 0C-20 -6 -22 -30 0 -44C22 -30 20 -6 0 0Z';   // the same leaf as on the tree you're growing, see grove.js
const rnd = i => { const x = Math.sin(i * 91.7 + 4.1) * 43758.5453; return x - Math.floor(x); };   // always the same for the same number
const seedOf = id => [...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7);   // so every tree has its own shape, and keeps it
const noMoving = () => globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;

// ---- who's under who. trees planted now have two levels, old ones can have more ----
export function read(tree) {
  const by = new Map(tree.nodes.map(n => [n.id, n])), under = new Map();
  for (const n of tree.nodes) {
    const up = by.has(n.in) ? n.in : null, row = under.get(up);
    row ? row.push(n) : under.set(up, [n]);
  }
  const kids = id => under.get(id) || [];
  const leaves = id => kids(id).flatMap(n => kids(n.id).length ? leaves(n.id) : [n]);
  const path = id => { const out = []; for (let n = by.get(id); n && !out.includes(n); n = by.get(n.in)) out.unshift(n); return out; };
  return { kids, leaves, path, color: id => LIGHT[path(id)[0]?.color] || LIGHT.grey };
}

// ---- where everything goes, in numbers. the foot of the trunk is at 0 0, and a flower is about 37 wide ----
const FLOWER = 0.62, HALF = [0, 0, 0.72, 1.06, 1.26, 1.42, 1.6, 1.7];   // how far around the crown goes, on each side, for 1 leaf, 2 leaves and so on
const known = new WeakMap();
export function shape(tree) {
  if (known.has(tree.nodes)) return known.get(tree.nodes);
  const t = read(tree), tops = t.kids(null), seed = seedOf(tree.id);
  const core = tops.length === 1 && t.kids(tops[0].id).length ? tops[0].id : null;   // a tree with one branch is that branch, so it's the trunk
  const all = t.leaves(core), n = Math.max(1, all.length), root = Math.sqrt(n);
  const wide = n === 1 ? 0 : 44 * root - 14, half = HALF[n] ?? 1.85, trunk = 60 + 9 * root + rnd(seed) * 14;
  const middle = -(trunk + (n === 1 ? 40 : wide * 0.5)), lean = (rnd(seed + 1) - 0.5) * 12;

  // the leaves go around the crown in order, from left to right. with more of them, some sit further in, so it fills up
  const aside = i => Math.floor(Math.abs(i - (n - 1) / 2));   // counted from the middle, so both sides are the same and there's always one on top
  const ring = i => (n < 6 ? 0.94 : n < 15 ? [1, 0.56][aside(i) % 2] : [1, 0.5, 0.84, 0.24][aside(i) % 4]) + rnd(seed + i) * 0.1;
  const spot = new Map(all.map((leaf, i) => {
    const turn = (n > 1 ? i / (n - 1) * 2 - 1 : 0) * half + (rnd(seed + i * 3) - 0.5) * 0.14, far = wide * ring(i);
    return [leaf.id, [lean + Math.sin(turn) * far * 0.95, middle - Math.cos(turn) * far]];
  }));

  // the trunk goes up into the crown
  const top = n === 1 ? middle : middle - wide * (n < 6 ? 0.02 : 0.2), axis = [0, 0, 2, top * 0.35, lean * 1.2 - 2, top * 0.7, lean, top], fat = 6.2 * root + 7;
  const limbs = [{ key: 'trunk', p: axis, width: fat, level: 0, end: '' }];
  // where a limb on its way there leaves the trunk. what's further out leaves lower down
  const onTrunk = (x, y) => { const q = along(axis, clamp(1 - Math.abs(Math.atan2(x - lean, top - y)) * 0.24, 0.52, 1)); return [q.x, q.y]; };
  const big = n === 1 ? 1.25 : n === 2 ? 1.12 : 1;
  const grow = (id, from, level) => {
    for (const k of t.kids(id)) {
      const mine = t.leaves(k.id), leaf = !mine.length;
      const to = leaf ? spot.get(k.id) : fork(mine.map(x => spot.get(x.id)), from || onTrunk(0, middle));
      const width = leaf ? 6 + 3 / root : 4.6 * Math.sqrt(mine.length) + 3.4;
      limbs.push({ key: k.id, node: k, p: bend(from || onTrunk(...to), to), width, level: level + 1, end: leaf ? 'leaf' : 'fork', big });
      if (!leaf) grow(k.id, to, level + 1);
    }
  };
  grow(core, null, 0);

  const plan = inBloom(limbs, FLOWER, { crown: true });
  plan.trunk = tapered(axis, fat); plan.wood.shift();
  limbs.filter(l => l.end === 'leaf').forEach((l, i) => { l.late = plan.late[i]; });
  if (n > 3) plan.puffs.unshift({ x: lean, y: middle - wide * 0.16, r: wide * 0.6, tone: 0, late: Math.max(...plan.late) });   // the shade inside the crown. it opens last, behind the others
  const edge = (way, side) => Math.max(...plan.puffs.map(b => b[way] * side + b.r), fat);
  const s = { read: t, core, n, limbs, plan, fat, middle, wide, box: { left: -edge('x', -1), right: edge('x', 1), top: -edge('y', -1) } };
  known.set(tree.nodes, s);
  return s;
}
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
// a limb leaves early, then goes nearly straight up, so it doesn't run behind the leaf next to it
function bend([x0, y0], [x1, y1]) {
  const across = x1 - x0, up = y1 - y0;
  return [x0, y0, x0 + across * 0.42, y0 + up * 0.18 - 4, x1 - across * 0.06, y1 + Math.max(16, Math.abs(up) * 0.55), x1, y1];
}
// where a bough splits: halfway to the middle of what's on it
function fork(spots, [x, y]) {
  const middle = i => spots.reduce((a, p) => a + p[i], 0) / spots.length;
  return [x + (middle(0) - x) * 0.56, y + (middle(1) - y) * 0.5 + 12];
}
// the trunk as one shape: wide where it stands on the ground, and thinner on its way up
function tapered(axis, fat) {
  const left = [], right = [];
  for (let k = 0; k <= 12; k++) {
    const f = k / 12, q = along(axis, f), half = fat / 2 * (1 - 0.62 * f + 0.95 * Math.max(0, 1 - f * 7) ** 2);
    const nx = -Math.sin(q.angle) * half, ny = Math.cos(q.angle) * half;
    left.unshift([q.x + nx, k ? q.y + ny : 1]); right.push([q.x - nx, k ? q.y - ny : 1]);
  }
  const line = list => list.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
  return `M${line(right)}L${line(left)}Q0 ${(fat * 0.16).toFixed(1)} ${line(right.slice(0, 1))}Z`;
}

// ---- straight onto a canvas, with its foot at 0 0. plain: no lines in the wood, for when it's too small to see them ----
export function put(c, tree, { kind = tree.kind, plain = false, petals = stampOf } = {}) {
  const { plan } = shape(tree), tones = leavesOf(kind);
  const balls = tone => {
    c.fillStyle = tones[tone]; c.beginPath();
    for (const b of plan.puffs) if (b.tone === tone) { c.moveTo(b.x + b.r, b.y); c.arc(b.x, b.y, b.r, 0, 7); }
    c.fill();
  };
  c.lineCap = 'round'; c.lineJoin = 'round';
  balls(0);
  c.strokeStyle = c.fillStyle = WOOD;
  for (const w of plan.wood) { c.lineWidth = w.width; c.stroke(new Path2D(curve(w.p))); }
  c.fill(new Path2D(plan.trunk));
  if (!plain) {
    c.strokeStyle = GRAIN;
    for (const g of plan.grain) { c.lineWidth = g.width; c.beginPath(); g.points.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.stroke(); }
  }
  balls(1); balls(2);
  for (const f of plan.flowers) {
    c.save(); c.translate(f.x, f.y); c.rotate(f.turn * Math.PI / 180); c.scale(f.size, f.size);
    petals(c, kind, f.what); c.restore();
  }
}
// the same flower hundreds of times, so each one is only drawn once and then copied
const stamps = new Map(), STAMP = 160;
function stampOf(c, kind, what) {
  const key = kind + what;
  if (!stamps.has(key)) {
    const s = Object.assign(document.createElement('canvas'), { width: STAMP, height: STAMP }), g = s.getContext('2d');
    g.translate(STAMP / 2, STAMP / 2); g.scale(STAMP / 80, STAMP / 80); draw(g, shapes(kind, what)); stamps.set(key, s);
  }
  c.drawImage(stamps.get(key), -40, -40, 80, 80);
}
const sharp = (c, kind, what) => draw(c, shapes(kind, what));   // for a picture to keep, where every petal counts

// ---- the big one, as an svg ----
const svgNode = (tag, at = {}) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; };
const group = (cls, html = '') => { const g = svgNode('g', { class: cls }); g.innerHTML = html; return g; };   // only ever our own shapes. names go in as text
const PAD = 14, MOST = 2.3;   // some air around it, and how big a small tree can get

// puts the tree in fig, as big as it fits, standing at the bottom. gives back { svg, film }
// again: it grows from the start, leaf by leaf, in the order they got done. film is when everything happens, in seconds
// small: nothing to point at. W and H: how much room there is
export function paint(fig, tree, more = {}) {
  const { W = fig.clientWidth || 600, H = fig.clientHeight || 600, kind = tree.kind, small = false, again = false, still = noMoving() } = more;
  const s = shape(tree), known = KINDS.includes(kind) ? kind : 'cherry', lies = Math.max(8, s.fat * 0.8);
  const wide = s.box.right - s.box.left + PAD * 2, high = PAD + lies - s.box.top, k = Math.min(W / wide, H / high, MOST);
  const svg = svgNode('svg', {
    viewBox: [s.box.left - PAD, s.box.top - PAD, wide, high].map(n => n.toFixed(1)).join(' '), width: wide * k, height: high * k,
    class: 'forest-picture', role: 'group', 'aria-label': `the tree, with ${s.n} ${s.n === 1 ? 'flower' : 'flowers'}`,
  });
  const film = again && !still ? filmOf(s) : null, tips = s.limbs.filter(l => l.end === 'leaf');
  svg.append(group('forest-fallen', fallenOn(s, known)));
  if (film) { svg.append(growing(s, film)); svg.classList.add('forest-again'); svg.style.setProperty('--from', `${film.over.toFixed(2)}s`); }
  svg.append(group('forest-blossom', markup(s.plan, known)));
  const some = tips.filter((_, i) => i % 3 === 0).map(l => [Math.round(l.p[6]), Math.round(l.p[7])]);
  if (film) svg.append(group('forest-falls', falling(some, [], 6, known)));
  fig.replaceChildren(svg);
  if (!small) svg.append(...tips.map(l => pointAt(fig, svg, l, known, still)));
  return { svg, film };
}
// the petals it dropped, lying flat around its foot
const carpetOf = s => Math.min(s.fat * 3.4, -s.box.left, s.box.right);
const fallenTone = kind => kind === 'cherry' || kind === 'lily' ? '#ff9dbc' : leavesOf(kind)[1];
function fallenOn(s, kind) {
  const wide = carpetOf(s), lying = q => `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) scale(.36 .17) rotate(${q.turn.toFixed(0)})`;
  const ground = `<ellipse rx="${wide.toFixed(1)}" ry="${(wide * 0.2).toFixed(1)}" fill="${fallenTone(kind)}" opacity=".2"/>`;
  return ground + petalsOn(s).map(q => `<g transform="${lying(q)}">${FLOWERS[kind].drop}</g>`).join('');
}
const petalsOn = s => Array.from({ length: 9 }, (_, i) => {
  const a = rnd(i * 3 + s.n) * 6.28, far = (0.35 + rnd(i + 60) * 0.6) * carpetOf(s);
  return { x: Math.cos(a) * far, y: Math.sin(a) * far * 0.2, turn: rnd(i + 5) * 360 };
});
// the same on a canvas. deep: how strong its color is, which is less at night. petals: whether anybody could see them
export function putFallen(c, tree, { kind = tree.kind, deep = 0.2, petals = true } = {}) {
  const s = shape(tree), wide = carpetOf(s);
  c.globalAlpha = deep; c.fillStyle = fallenTone(kind); c.beginPath(); c.ellipse(0, 0, wide, wide * 0.2, 0, 0, 7); c.fill(); c.globalAlpha = 1;
  if (petals) for (const q of petalsOn(s)) {
    c.save(); c.translate(q.x, q.y); c.scale(0.36, 0.17); c.rotate(q.turn * Math.PI / 180);
    draw(c, shapes(kind, 'drop')); c.restore();
  }
}

// every flower says which leaf it was, when you point at it or get to it with the keyboard. and it lets go of a petal
function pointAt(fig, svg, limb, kind, still) {
  const here = `translate(${limb.p[6].toFixed(1)} ${limb.p[7].toFixed(1)})`;
  const g = svgNode('g', { class: 'forest-leaf', tabindex: 0, role: 'img', 'aria-label': limb.node.name, transform: here });
  g.append(svgNode('circle', { cy: -8, r: 34 }));
  const hide = () => fig.querySelector('.forest-tip')?.remove();
  const show = () => {
    hide(); const tip = document.createElement('div'), me = g.getBoundingClientRect(), box = fig.getBoundingClientRect();
    tip.className = 'forest-tip'; tip.textContent = limb.node.name; fig.append(tip);
    const half = tip.offsetWidth / 2, x = me.left + me.width / 2 - box.left, y = me.top - box.top - tip.offsetHeight - 8;
    tip.style.left = `${clamp(x, half + 4, box.width - half - 4)}px`; tip.style.top = `${Math.max(4, y)}px`;
  };
  g.onpointerenter = () => { show(); if (!still) dropPetals(svg, limb, kind); };
  g.onfocus = show; g.onpointerleave = g.onblur = hide;
  return g;
}
function dropPetals(svg, limb, kind) {
  if (svg.querySelectorAll('.forest-brushed').length > 30) return;
  for (let i = Math.random() < 0.4 ? 2 : 1; i--;) {
    const at = svgNode('g', { transform: `translate(${limb.p[6].toFixed(0)} ${(limb.p[7] - 8).toFixed(0)}) scale(.5)` });
    const petal = group('forest-brushed', FLOWERS[kind].drop);
    petal.style.setProperty('--dx', `${Math.round(Math.random() * 240 - 120)}px`);
    petal.style.setProperty('--spin', `${Math.round(Math.random() * 700 - 350)}deg`);
    petal.onanimationend = () => at.remove(); at.append(petal); svg.append(at);
  }
}

// ---- watch it grow ----
// a limb grows when the first leaf on it got done, and never before the one it's on. then its leaf comes out, and when they're all there it blooms
function filmOf({ read: t, core, limbs }) {
  const order = limbs.filter(l => l.end === 'leaf').map(l => l.node).sort((a, b) => (a.done || 0) - (b.done || 0)), gap = clamp(4.6 / order.length, 0.04, 0.6);
  const first = new Map(), at = new Map(), ends = new Map();
  order.forEach((n, i) => { for (const up of t.path(n.id)) if (!first.has(up.id)) first.set(up.id, 0.55 + i * gap); });
  const grow = (id, from) => { for (const n of t.kids(id)) { const s = Math.max(first.get(n.id) ?? 0, from); at.set(n.id, s); grow(n.id, s + 0.24); } };
  grow(core, 0.45);
  for (const n of order) ends.set(n.id, at.get(n.id) + 0.28);
  return { at, ends, order, over: Math.max(...ends.values()) + 0.6 };
}
function growing({ read: t, limbs, plan }, film) {
  const g = svgNode('g', { class: 'forest-growing' });
  g.append(svgNode('path', { d: plan.trunk, class: 'forest-young' }));
  for (const l of limbs.slice(1)) {
    const limb = svgNode('path', { d: curve(l.p), 'stroke-width': l.width, pathLength: 1, class: 'forest-limb' });
    limb.style.setProperty('--at', `${(film.at.get(l.key) ?? 0.05).toFixed(2)}s`); if (l.node) limb.style.stroke = t.color(l.node.id); g.append(limb);
  }
  for (const l of limbs) if (l.end === 'leaf') {
    const end = along(l.p, 1), turn = end.angle * 180 / Math.PI + 90;   // it points the way its limb was going
    const at = svgNode('g', { transform: `translate(${end.x.toFixed(1)} ${end.y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(1.05)` });
    const leaf = svgNode('path', { d: LEAF, class: 'forest-sprout', fill: t.color(l.node.id) });
    leaf.style.setProperty('--at', `${film.ends.get(l.key).toFixed(2)}s`); leaf.style.setProperty('--late', `${(l.late || 0).toFixed(2)}s`);
    at.append(leaf); g.append(at);
  }
  return g;
}

// ---- a picture to keep or send: the tree in full bloom at night, 1080 by 1350 ----
export async function snapshot(tree, { kind = tree.kind, name = '', line = '' } = {}) {
  const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 }), g = c.getContext('2d');
  const s = shape(tree), font = '"Host Grotesk", system-ui, sans-serif';
  await document.fonts?.load?.(`700 84px ${font}`).catch(() => {});
  g.fillStyle = '#0f0e0d'; g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = '#322f2c'; for (let y = 18; y < 1350; y += 36) for (let x = 18; x < 1080; x += 36) { g.beginPath(); g.arc(x, y, 1.3, 0, 7); g.fill(); }
  // its name, in up to three rows, as big as it fits
  let rows = [], size = 84;
  for (size of [84, 72, 60, 50]) { g.font = `700 ${size}px ${font}`; rows = wrap(g, name, 960); if (rows.length < 3) break; }
  g.fillStyle = '#ffffff'; g.letterSpacing = `${(-size * 0.04).toFixed(1)}px`;
  rows.slice(0, 3).forEach((r, i) => g.fillText(r, 60, 60 + size * 0.8 + i * size * 1.04));
  const below = 60 + size * 0.8 + (Math.min(3, rows.length) - 1) * size * 1.04 + 54;
  g.letterSpacing = '0px'; g.fillStyle = '#a8a5a1'; g.font = `400 30px ${font}`; g.fillText(line, 62, below, 950);
  // the tree, in what's left
  const room = 1236 - below - 60, k = Math.min(room / (s.fat * 0.8 - s.box.top), 940 / (s.box.right - s.box.left), 3.4);
  g.save(); g.translate(540 - (s.box.right + s.box.left) / 2 * k, 1236 - s.fat * 0.8 * k); g.scale(k, k);
  putFallen(g, tree, { kind, deep: 0.18 }); put(g, tree, { kind, petals: sharp }); g.restore();
  mascot(g, 60, 1256, 0.62); g.fillStyle = '#ffffff'; g.font = `700 34px ${font}`; g.letterSpacing = '-1.2px'; g.fillText('sift', 132, 1296);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("couldn't make the picture")), 'image/png'));
}
function wrap(g, text, wide) {
  const rows = []; let row = '';
  for (const w of text.split(/\s+/)) {
    const more = row ? `${row} ${w}` : w;
    if (row && g.measureText(more).width > wide) { rows.push(row); row = w; } else row = more;
  }
  return [...rows, row];
}
function mascot(g, x, y, k) {
  g.save(); g.translate(x, y); g.scale(k, k);
  const body = new Path2D(); body.roundRect(1, 1, 90, 90, 23);
  g.fillStyle = '#141210'; g.fill(body); g.strokeStyle = '#5a5652'; g.lineWidth = 2; g.stroke(body);
  g.fillStyle = '#ffffff'; g.fill(new Path2D('M0 68V60C14 60 12 28 32 28H60C80 28 78 60 92 60V68A24 24 0 0 1 68 92H24A24 24 0 0 1 0 68Z'));
  g.fillStyle = '#141210'; for (const ex of [38, 55]) { g.beginPath(); g.ellipse(ex, 48, 4.8, 7.6, 0, 0, 7); g.fill(); }
  g.restore();
}
