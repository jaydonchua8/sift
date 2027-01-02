// Flowers, and the leaves they sit in. When everything on a tree is done it turns to wood, and every leaf on it opens into a flower.
// A flower is a list of flat shapes around 0 0, so the same one can go in an svg (the big tree) or on a canvas (the forest).
// No page and no chrome in here.

const rnd = i => { const x = Math.sin(i * 91.7 + 4.1) * 43758.5453; return x - Math.floor(x); };   // always the same for the same number

// ---- the shapes. a shape is a path or a circle, turned around the middle: { d or r, x, y, turn, fill, line, wide } ----
const around = (n, make, from = 0) => Array.from({ length: n }, (_, i) => [make(i)].flat().map(s => ({ ...s, turn: from + i * 360 / n }))).flat();
const petal = (d, fill, line, wide = 0.9) => ({ d, fill, line, wide });
const dot = (y, r, fill, x = 0) => ({ r, x, y, fill });
const rod = (y, line, wide = 1.1) => ({ d: `M0 -3V${y}`, line, wide });

const ROUND = 'M0 0C-7 -3 -15.5 -10 -14.5 -19.5C-13.5 -28 -5.5 -31 0 -29.5C5.5 -31 13.5 -28 14.5 -19.5C15.5 -10 7 -3 0 0Z';
const NOTCHED = 'M0 0C-6 -3 -15.5 -13 -14 -21.5C-12.8 -28.5 -6 -32 -1.5 -30.5L0 -28.5L1.5 -30.5C6 -32 12.8 -28.5 14 -21.5C15.5 -13 6 -3 0 0Z';
const LONG = 'M0 0C-5 -5 -10 -13 -9 -21C-8 -28 -3.5 -33 0 -37C3.5 -33 8 -28 9 -21C10 -13 5 -5 0 0Z';
const THIN = 'M0 -4C-4 -9 -5.2 -25 0 -31C5.2 -25 4 -9 0 -4Z';
const HEART = 'M0 0C-4.5 -4 -4 -10 0 -16C4 -10 4.5 -4 0 0Z';
const STRIPE = 'M0 -3C-2.6 -11 -2.4 -20 0 -30C2.4 -20 2.6 -11 0 -3Z';
const STAR = 'M0 0C-3.5 -4 -3.2 -9 0 -11.5C3.2 -9 3.5 -4 0 0Z';
const GREEN = '#7f9f4f';

const bud = (fill, light, line, stem) => [
  { d: 'M0 0V-10', line: stem, wide: 2.4 },
  { r: 9.5, x: 0, y: -17, fill, line, wide: 0.9 },
  { d: 'M1 -26.5C-6 -22 -6 -12 1.5 -7.6A9.5 9.5 0 0 0 1 -26.5Z', fill: light },
  { d: 'M-3 -25.5C1 -21 6 -19 9.3 -18.5', line, wide: 1 },
  { d: 'M-7.5 -11.5C-6 -6.5 6 -6.5 7.5 -11.5C6.5 -4.5 -6.5 -4.5 -7.5 -11.5Z', fill: stem, line: stem, wide: 1.6 },
];

// ---- the six kinds. petals and middle make an open flower, plain is its middle when it's too small to see more ----
const KIND = {
  cherry: {
    petals: [
      ...around(5, i => petal(NOTCHED, ['#ffe9ef', '#ffd3e0', '#fff4f7', '#ffd9e4', '#ffe1ea'][i], '#ffb0c7')),
      ...around(5, () => petal(HEART, '#ff9dbc', '')),
    ],
    middle: [...around(10, i => [rod(i % 2 ? -11 : -15, '#c92a5e'), dot(i % 2 ? -12 : -16, 1.6, '#ff6a26')], 18), dot(0, 3.8, '#c92a5e')],
    plain: dot(0, 6, '#c92a5e'), bud: bud('#ff9dbc', '#ffc4d6', '#f47fa5', '#c92a5e'), drop: petal(NOTCHED, '#ffd3e0', '#ffb0c7'),
  },
  lily: {
    petals: [...around(3, () => petal(LONG, '#fff1f3', '#f2a9bd'), 60), ...around(3, () => petal(LONG, '#fffafa', '#f2a9bd')),
      ...around(6, () => [petal(STRIPE, '#ff86ab', ''), dot(-11, 0.9, '#c92a5e', -4), dot(-14, 0.9, '#c92a5e', 4.2), dot(-17.5, 0.8, '#c92a5e', -4.4)])],
    middle: [...around(6, () => [rod(-15, '#a9c46c', 1.3), dot(-16.5, 2, '#b8431a')], 30), dot(0, 3.6, '#b9d27a')],
    plain: dot(0, 6, '#b9d27a'), bud: bud('#ffd9e2', '#fff1f3', '#f2a9bd', GREEN), drop: petal(LONG, '#fff1f3', '#f2a9bd'),
  },
  daisy: {
    petals: around(13, i => petal(THIN, i % 2 ? '#ffffff' : '#f4f7ff', '#9fb0d2', 0.8)),
    middle: [dot(0, 8.6, '#ffc53a'), ...around(9, () => dot(-5.6, 1.1, '#e99a17')), ...around(5, () => dot(-2.5, 1, '#e99a17'))],
    plain: dot(0, 8.6, '#ffc53a'), bud: bud('#ffffff', '#f4f7ff', '#9fb0d2', GREEN), drop: petal(THIN, '#ffffff', '#9fb0d2'),
  },
  'forget-me-not': {
    petals: around(5, i => petal(ROUND, i % 2 ? '#a9d4f5' : '#bfe1fb', '#79b4e6')),
    middle: [...around(5, () => petal(STAR, '#ffffff', '')), dot(0, 5, '#ffd34d'), dot(0, 2, '#d9801a')],
    plain: dot(0, 6, '#ffd34d'), bud: bud('#a9d4f5', '#cfe8fc', '#79b4e6', GREEN), drop: petal(ROUND, '#a9d4f5', '#79b4e6'),
  },
  camellia: {
    petals: [
      ...around(6, i => petal(ROUND, i % 2 ? '#ff6a26' : '#ff7d42', '#d94f12')),
      ...around(5, i => ({ ...petal(ROUND, i % 2 ? '#ff9566' : '#ff8a55', '#e2601f', 1.2), size: 0.66 }), 30),
    ],
    middle: [...around(9, i => dot(i % 2 ? -5 : -7.4, 1.7, '#ffd34d')), dot(0, 3, '#ffbf2e')],
    plain: dot(0, 6, '#ffd34d'), bud: bud('#ff6a26', '#ff8a55', '#d94f12', GREEN), drop: petal(ROUND, '#ff7d42', '#d94f12'),
  },
  buttercup: {
    petals: around(5, i => petal(ROUND, i % 2 ? '#ffd84f' : '#ffe27a', '#e3ae1c')),
    middle: [...around(12, i => [rod(i % 2 ? -9 : -12, '#e09a1a', 1), dot(i % 2 ? -10 : -13, 1.4, '#c97c0c')]), dot(0, 4.4, '#8fae4a')],
    plain: dot(0, 6, '#e09a1a'), bud: bud('#ffd84f', '#ffe99b', '#e3ae1c', GREEN), drop: petal(ROUND, '#ffd84f', '#e3ae1c'),
  },
};
export const KINDS = Object.keys(KIND);
const known = kind => KIND[kind] ? kind : 'cherry';
// what a flower looks like: 'full' (open), 'tiny' (open, but for when nobody could see more), 'bud' (closed), or 'drop' (one petal)
export function shapes(kind, what = 'full') {
  const k = KIND[known(kind)];
  return what === 'bud' ? k.bud : what === 'drop' ? [k.drop] : [...k.petals, ...(what === 'tiny' ? [k.plain] : k.middle)];
}

// the leaves behind the flowers: in the shade, in front, and where the light hits. cherry trees bloom before they get any, so theirs is all blossom
const LEAVES = {
  cherry: ['#ee8fae', '#f9b3c8', '#ffd0dd'], lily: ['#3f8a63', '#58a677', '#7cc092'], daisy: ['#6c9440', '#87af51', '#a6c873'],
  'forget-me-not': ['#2f7f86', '#469aa0', '#70b7ba'], camellia: ['#27664b', '#36805f', '#52997a'], buttercup: ['#8d9a31', '#aab544', '#c6cd6b'],
};
export const leavesOf = kind => LEAVES[known(kind)];
export const WOOD = '#9a5f3e', GRAIN = '#7d4a2f';

// ---- as svg ----
const turned = s => [s.turn && `rotate(${+s.turn.toFixed(1)})`, s.size && `scale(${s.size})`].filter(Boolean).join(' ');
const mark = s => {
  const line = s.line ? ` stroke="${s.line}" stroke-width="${s.wide}" stroke-linejoin="round" stroke-linecap="round"` : '';
  const paint = `fill="${s.fill || 'none'}"${line}${turned(s) ? ` transform="${turned(s)}"` : ''}`;
  return s.d ? `<path d="${s.d}" ${paint}/>` : `<circle cx="${s.x || 0}" cy="${s.y || 0}" r="${s.r}" ${paint}/>`;
};
const svg = list => list.map(mark).join('');
export const FLOWERS = Object.fromEntries(KINDS.map(k => [k, Object.fromEntries(['full', 'tiny', 'bud', 'drop'].map(w => [w, svg(shapes(k, w))]))]));

// ---- on a canvas ----
const paths = new Map();   // the same few petals over and over, so each one is only read once
const pathOf = d => { if (!paths.has(d)) paths.set(d, new Path2D(d)); return paths.get(d); };
export function draw(c, list) {
  c.lineJoin = c.lineCap = 'round';
  for (const s of list) {
    c.save();
    if (s.turn) c.rotate(s.turn * Math.PI / 180);
    if (s.size) c.scale(s.size, s.size);
    let path = s.d && pathOf(s.d);
    if (!path) { path = new Path2D(); path.arc(s.x || 0, s.y || 0, s.r, 0, Math.PI * 2); }
    if (s.fill) { c.fillStyle = s.fill; c.fill(path); }
    if (s.line) { c.strokeStyle = s.line; c.lineWidth = s.wide; c.stroke(path); }
    c.restore();
  }
}

// ---- a whole tree in bloom, in numbers ----
// a point on a limb (one curve, 8 numbers), and which way it's going there. f: 0 is its start, 1 is its end
export function along(p, f) {
  const u = 1 - f, mix = i => u * u * u * p[i] + 3 * u * u * f * p[i + 2] + 3 * u * f * f * p[i + 4] + f * f * f * p[i + 6];
  const way = i => u * u * (p[i + 2] - p[i]) + 2 * u * f * (p[i + 4] - p[i + 2]) + f * f * (p[i + 6] - p[i + 4]);
  return { x: mix(0), y: mix(1), angle: Math.atan2(way(1), way(0)) };
}
export const curve = p => `M${p[0].toFixed(1)} ${p[1].toFixed(1)}C${p.slice(2).map(n => n.toFixed(1)).join(' ')}`;

// the lines in the wood: from, to, and how far off the middle, all as parts of the limb. thin limbs have none
const LINES = width => width >= 13 ? [[0.02, 0.4, -0.27], [0.52, 0.93, -0.25], [0.1, 0.72, 0.03], [0.03, 0.3, 0.3], [0.42, 0.95, 0.28]]
  : width >= 7 ? [[0.12, 0.55, -0.22], [0.3, 0.86, 0.2]] : [];
const FEW = [[0.1, 0.36, -0.24], [0.2, 0.62, 0.02], [0.08, 0.42, 0.27]];   // for a trunk with leaves above it
const line = (p, width, [from, to, off], seed) => Array.from({ length: 9 }, (_, k) => {
  const q = along(p, from + (to - from) * k / 8), o = width * (off + Math.sin(k * 1.3 + seed) * 0.04);
  return [q.x - Math.sin(q.angle) * o, q.y + Math.cos(q.angle) * o];
});

// limbs: [{ p, width, level: how many come before it, end: 'leaf', 'fork' or '' }]. size: 1 is a flower 60 wide. crown: with leaves behind the flowers
// late: the second each thing shows up at, for when the blooming is played. the wood goes first, from the ground up
export function inBloom(limbs, size = 1, { crown = false } = {}) {
  const many = limbs.filter(l => l.end === 'leaf').length, out = { wood: [], grain: [], puffs: [], flowers: [], late: [] };
  const flower = (what, x, y, scale, turn, late) => out.flowers.push({ what, x, y, size: scale * size, turn, late });
  const beyond = (q, far) => [q.x + Math.cos(q.angle) * far * size, q.y + Math.sin(q.angle) * far * size];
  let forks = 0;
  limbs.forEach((l, n) => {
    const start = Math.min(l.level, 5) * 0.42, end = along(l.p, 1), i = out.late.length;
    out.wood.push({ p: l.p, width: l.width * 1.06 + 1, late: start });
    const lines = !crown ? LINES(l.width) : l.level ? [] : FEW;
    lines.forEach((g, k) => out.grain.push({ points: line(l.p, l.width, g, n * 3 + k), width: Math.min(2, l.width * 0.13), late: start }));
    if (l.end === 'fork' && !crown) flower('full', end.x, end.y, 1.12 + rnd(n + 30) * 0.12, rnd(n) * 72, start + 0.42 + forks++ % 5 * 0.08);
    if (l.end !== 'leaf') return;
    const late = start + 0.42 + rnd(i + 40) * 0.7, [x, y] = beyond(end, crown ? 14 : 20);
    out.late.push(late);
    if (crown) puff(out, x, y, 71 * size * (l.big || 1), i, late - 0.25, many, flower);
    else if (i % Math.ceil(many / 48) === 0) alongTheLimb(l, i, start, flower);
    flower(many > 60 ? 'tiny' : 'full', x, y, crown ? 1.1 + rnd(i + 20) * 0.16 : 1.28 + rnd(i + 20) * 0.3, rnd(i * 7 + 3) * 72, late);
  });
  return out;
}
// one small flower or a bud somewhere on the way to a leaf
function alongTheLimb(l, i, start, flower) {
  const open = i % 4 === 1 || i % 4 === 2, q = along(l.p, open ? 0.46 + rnd(i) * 0.1 : 0.5 + rnd(i) * 0.16);
  if (open) flower('full', q.x, q.y, 0.56 + rnd(i + 9) * 0.14, rnd(i + 2) * 72, start + 0.36 + rnd(i + 5) * 0.4);
  else flower('bud', q.x, q.y, 0.95, q.angle * 180 / Math.PI + 90 + (i % 4 ? 62 : -62), start + 0.3 + rnd(i + 5) * 0.4);
}
// the leaves around one flower: a big round one, smaller ones at its edge, lighter ones on top, and a few more flowers
function puff(out, x, y, r, i, late, many, flower) {
  const ball = (dx, dy, k, tone) => out.puffs.push({ x: x + dx * r, y: y + dy * r, r: k * r, tone, late });
  const spin = rnd(i + 11) * 6.28;
  ball(0.05, 0.12, 1.06, 0);
  ball(0, 0, 0.9, 1);
  for (let k = 0; k < 5; k++) {
    const a = spin + k * 1.257, far = 0.62 + rnd(i * 5 + k) * 0.1;
    ball(Math.cos(a) * far, Math.sin(a) * far * 0.92, 0.42 + rnd(i * 9 + k) * 0.12, 1);
  }
  ball(-0.26, -0.34, 0.46, 2);
  ball(0.18, -0.52, 0.26, 2);
  const more = many > 200 ? 0 : many > 80 ? 1 : many > 30 ? 2 : 3;
  for (let k = 0; k < more; k++) {
    const a = spin + 0.5 + k * 6.28 / more + rnd(i * 2 + k) * 0.5, far = (0.64 + rnd(i * 3 + k) * 0.16) * r;
    flower('tiny', x + Math.cos(a) * far, y + Math.sin(a) * far, 0.46 + rnd(i * 4 + k) * 0.16, rnd(i + k * 3) * 72, late + 0.35 + rnd(i * 6 + k) * 0.4);
  }
}

// the same as markup, for a tree somebody else drew: put it in the svg on top of its limbs.
// limbs: [[path element, how many come before it, 'leaf' | 'fork' | '']]
// it only says what there is. bk is wood, gr the lines in it, fl a flower, lf its leaves, and --late on each of them is its turn.
// how they move is up to your page
export function bloom(limbs, size = 1, kind = 'cherry', more) {
  const all = inBloom(limbs.map(([path, level, end]) => ({ p: eight(path), width: +path.getAttribute('stroke-width'), level, end })), size, more);
  all.wood.forEach((w, i) => { w.d = limbs[i][0].getAttribute('d'); });   // exactly the limb that's already there
  return { html: markup(all, kind, { wood: 'bk', grain: 'gr', flower: 'fl', puff: 'lf' }), late: all.late };
}
// an svg path as one curve. most are one already. if not, it goes through the same four points
function eight(path) {
  const said = path.getAttribute('d'), numbers = (said.match(/-?\d*\.?\d+/g) || []).map(Number);
  if (/^M[^A-Za-z]+C[^A-Za-z]+$/.test(said) && numbers.length === 8) return numbers;
  const long = path.getTotalLength(), [a, b, c, d] = [0, 1, 2, 3].map(i => path.getPointAtLength(long * i / 3));
  const mid = (k, l, m, n) => (-5 * k + 18 * l - 9 * m + 2 * n) / 6;
  return [a.x, a.y, mid(a.x, b.x, c.x, d.x), mid(a.y, b.y, c.y, d.y), mid(d.x, c.x, b.x, a.x), mid(d.y, c.y, b.y, a.y), d.x, d.y];
}
// trunk: one filled shape, for a tree that has its own instead of a plain line
const NAMES = { wood: 'forest-wood', grain: 'forest-grain', flower: 'forest-flower', puff: 'forest-puff' };
export function markup({ trunk, wood, grain, puffs, flowers }, kind = 'cherry', names = NAMES) {
  const tones = leavesOf(kind), flower = FLOWERS[known(kind)], put = s => `translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})`;
  const part = (cls, late) => `class="${cls}" style="--late:${late.toFixed(2)}s"`;
  const stroke = (color, width) => `fill="none" stroke-linecap="round" stroke="${color}" stroke-width="${width.toFixed(1)}"`;
  const through = points => `M${points.map(q => q.map(n => n.toFixed(1)).join(' ')).join('L')}`;
  const ball = b => `<g transform="${put(b)}"><circle ${part(names.puff, b.late)} r="${b.r.toFixed(1)}" fill="${tones[b.tone]}"/></g>`;
  const balls = tone => puffs.filter(b => b.tone === tone).map(ball);
  const limbs = wood.map(w => `<path ${part(names.wood, w.late)} d="${w.d || curve(w.p)}" ${stroke(WOOD, w.width)} pathLength="1"/>`);
  const lines = grain.map(g => `<path ${part(names.grain, g.late)} d="${through(g.points)}" ${stroke(GRAIN, g.width)}/>`);
  const turned = f => `${put(f)} rotate(${f.turn.toFixed(0)}) scale(${f.size.toFixed(3)})`;
  const open = flowers.map(f => `<g transform="${turned(f)}"><g ${part(names.flower, f.late)}>${flower[f.what]}</g></g>`);
  return [...balls(0), trunk ? `<path class="forest-trunk" d="${trunk}" fill="${WOOD}"/>` : '', ...limbs, ...lines, ...balls(1), ...balls(2), ...open].join('');
}

// a few petals let go and drift down, but only where they won't pass over a word. forest.css makes them fall
// from: where they could start. words: each one's middle, half its width and half its height
export function falling(from, words = [], most = 5, kind = 'cherry') {
  const hits = (x, y) => words.some(([a, b, w, h]) => Math.abs(x - a) < w + 13 && Math.abs(y - b) < h + 13);
  const over = (x, y, dx) => Array.from({ length: 26 }, (_, k) => k / 25).some(t => hits(x + dx / 2 * t, y + 310 * t));
  const out = [];
  from.forEach(([x, y], i) => {
    const dx = Array.from({ length: 10 }, (_, k) => Math.round((k % 2 ? -1 : 1) * (12 + rnd(i * 10 + k + 60) * 100))).find(d => !over(x, y, d));
    if (dx === undefined || out.length >= most) return;
    const turn = `--late:${(2.4 + out.length * 1.1).toFixed(1)}s;--dx:${dx}px`;
    out.push(`<g transform="translate(${x} ${y}) scale(.5)"><g class="forest-petal" style="${turn}">${FLOWERS[known(kind)].drop}</g></g>`);
  });
  return out.join('');
}
