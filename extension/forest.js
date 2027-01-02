// Your forest: every tree you finished, standing on a field that goes back to a horizon, with a path down the middle.
// You look into it. The newest trees are in front, and walking in takes you back to your first one.
// The trees are flat pictures. What makes it deep is only where they stand: further away is smaller, higher up, closer together and paler.
//
//   const f = forest(el, { trees, onPick, still, night, steer })
//     trees              [{ id, name, line, kind, nodes, at }], newest last, the way storage has them. name and line (the small text
//                        under it) are made from the tree when they're left out
//     onPick(tree, rect) somebody picked one. rect is where it is on the screen
//     still              no gliding. left out: whatever the computer is set to
//     night              dark. left out: the same
//     steer              whether scrolling, dragging and the arrow keys walk. left out: yes, unless the page itself scrolls. then the page
//                        keeps its scrolling, can walk you with walk(), and "scroll to walk in" doesn't show
//     below              something of yours that lies over the forest, like a heading. the trees stay below it
//   f.set(trees, focusId)  other trees. the one called focusId was just planted, so it grows in at the front
//   f.walk(z)            0 is the front, 1 is your first tree. f.z says how far in you are, f.moving whether something still moves
//   f.where(id)          where that tree is on the screen right now, or null when you can't see it
//   f.stop()
//
//   planted(el, tree, { actions: { back, putBack, remove }, home })   one tree, big. see further down
//
// No chrome in here, the website uses it too. It needs an element with a height, and forest.css next to this file.
import { shape, put, putFallen, paint, snapshot, read } from './paint.js';
import { spring } from './spring.js';

// its styles come with it, unless the page already has them
if (globalThis.document && ![...document.querySelectorAll('link[rel=stylesheet]')].some(l => /\/forest\.css$/.test(l.href))) {
  const styles = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('forest.css', import.meta.url).href });
  await new Promise(ok => { styles.onload = styles.onerror = ok; document.head.append(styles); });
}

// wood: the line of trees at the end. plain: the trees that aren't yours. fallen: how strong the petals on the ground are
const DAY = {
  sky: '#a9d4f5', sun: '#ffdfcb', cloud: '#bbddf8', hills: ['#bddef8', '#d2e8fb'], wood: '#b7dbf7', plain: '#c0dff8',
  ground: '#ffffff', dot: '#c4bdb6', path: '#ffe9dc', fallen: 0.2,
};
const NIGHT = {
  sky: '#0f0e0d', sun: '#ece5dc', star: '#57504a', hills: ['#171513', '#1d1a18'], wood: '#24201d', plain: '#26221f',
  ground: '#0f0e0d', dot: '#4a443e', path: '#1f1b18', fallen: 0.16,
};

// clouds: across from the middle, down, and how big. aside: when there are words in the middle
const CLOUDS = [[-0.34, 0.5, 1], [0.38, 0.3, 1.25], [0.72, 0.58, 0.8]], ASIDE = [[-0.76, 0.46, 1], [0.74, 0.34, 1.1]];

const rnd = i => { const x = Math.sin(i * 91.7 + 4.1) * 43758.5453; return x - Math.floor(x); };   // always the same for the same number
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const mix = (a, b, f) => a + (b - a) * f;
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const asks = what => globalThis.matchMedia?.(`(prefers-${what})`);
const K = 1000;   // the springs count in thousandths, so they don't stop too early

// ---- what a tree is called ----
function day(at) {
  const d = new Date(at), far = Math.abs(Date.now() - d) > 300 * 864e5;   // the year only when it could be another one
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', ...(far && { year: 'numeric' }) }).toLowerCase();
}
const leavesIn = tree => { const n = shape(tree).n; return `${n} ${n === 1 ? 'leaf' : 'leaves'}`; };
function nameOf(tree) {
  if (tree.name) return tree.name;
  const all = read(tree).kids(null).map(n => n.name);
  if (all.length < 3) return all.join(' and ') || 'a tree';
  return all.length < 5 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : `${all.slice(0, 3).join(', ')} and ${all.length - 3} more`;
}
const lineOf = tree => tree.line ?? [leavesIn(tree), tree.at && day(tree.at)].filter(Boolean).join(', ');

// ---- where the trees stand. across: 1 is as far as a big tree is tall. deep: 0 is the front, and at 1 everything is half as big ----
const PATH = 0.15;   // half of how wide the path is
const bend = z => 0.34 * Math.sin(z * 0.85 + 0.6) + 0.16 * Math.sin(z * 0.37 + 2);   // the path winds a little

// how far back the tree with this many newer ones is. the newest few have some room around them, and behind them it gets thicker
const back = rank => { const few = Math.min(rank, 10); return few * 0.17 - few * few * 0.0052 + Math.max(0, rank - 10) * 0.066; };
// i counts from your first tree, so a tree keeps its side of the path. rank counts from the newest one
function spotOf(i, rank, n) {
  const side = i % 2 ? 1 : -1, u = ((i >> 1) * 0.618 + (side > 0 ? 0.52 : 0.4)) % 1;
  const alone = i ? 0 : clamp((rank - 4) / 10, 0, 1);   // your first tree stands on its own at the end, next to the path
  const own = mix(0.54 + 3.6 * u ** 1.65, 0.56, alone), deep = back(rank) + (rank ? (rnd(i + 7) - 0.5) * 0.07 : 0) + alone * 0.55;
  // the newest two stand on both sides like a gate, and you look through between them. with only a few trees they're closer to the middle
  const gate = mix(rank ? 0.62 : 0.52, rank ? 0.92 : 0.8, clamp((n - 3) / 5, 0, 1)), near = mix(gate, own, [0, 0.12, 0.7][rank] ?? 1);
  const most = (0.86 + rnd(i + 3) * 0.24) * (1 + deep);   // nobody stands where you can't see them from the front
  return { across: side * Math.min(near, most), deep, rank };
}
// how tall a tree is next to the others. one leaf makes a small one, twelve make a big one
const tallness = s => { const h = -s.box.top / 340; return h < 1 ? h ** 0.75 : Math.min(1.5, 1 + (h - 1) * 0.5); };
// trees that aren't yours: pale, no flowers, along the edges and behind your first one. they only say that it goes on
function strangers(last) {
  const side = i => i % 2 ? 1 : -1;
  const behind = Array.from({ length: 44 }, (_, i) => ({
    plain: 0.5 + rnd(i) * 0.45, deep: last + 1.9 + (i / 44) ** 1.5 * 15 + rnd(i + 9) * 0.5, across: side(i) * (0.9 + rnd(i + 20) * 8),
  }));
  const beside = Array.from({ length: Math.ceil(last / 0.28) }, (_, i) => ({
    plain: 0.55 + rnd(i * 9) * 0.5, deep: 1.6 + i * 0.28, across: side(i) * (4.6 + rnd(i * 5) * 4),
  }));
  return [...behind, ...beside];
}

// ---- the eye: how big the window is, where you stand, and what that does to a place in the forest ----
const LOOK = 0.05, LIFT = 0.035;   // how much the land tips when you look up and down, and how much bigger a tree gets when you point at it
// many: 0 with a few trees, 1 with a lot. with more trees you stand a bit further back and higher up, so you can see how far it goes
// free: how much at the top has to stay free of trees. tallest: how tall the biggest one is
function eyeFor(w, h, many = 0, free = 0, tallest = 1) {
  const base = h - clamp(h * 0.14, 84, 130); let horizon = h * mix(0.46, 0.38, many), tree = Math.min(h * mix(0.62, 0.5, many), w * 0.8);
  if (free) {
    horizon = Math.max(horizon, Math.min(free + h * 0.15, h * 0.56));
    // the worst case has to fit: you walk past the biggest one (1.7 times as big), you look down (LOOK) and point at it (LIFT)
    tree = Math.min(tree, ((base - horizon) * (1 - LOOK / 2) + Math.max(0, horizon - free) / 1.7) / tallest / (1 + LIFT));
  }
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const lanes = clamp(w / 2 / tree / 1.25, 0.5, 1.15);   // on a narrow screen everything stands closer to the path
  return { w, h, dpr, tree, base, horizon, free, lanes, in: 0, side: 0, up: 0, land: 0, aside: 0 };
}
// where the middle of the path is at that depth, seen from where you stand. far away it hardly winds, or it would be a zigzag up there
function way(eye, deep) {
  const z = Math.max(0, deep - eye.in), here = bend(eye.in + eye.land);
  return (bend(deep + eye.land) - here) / (1 + (z / 5) ** 2);
}
// a place in the forest, on the screen. size: 1 in front, smaller further back
function at(eye, across, deep) {
  const z = deep - eye.in, size = 1 / (1 + z), x = (across + way(eye, deep)) * size + eye.side * (size - 0.25);
  return { z, size, x: eye.w / 2 + x * eye.tree, y: eye.horizon + (eye.base - eye.horizon) * (1 + eye.up) * size };
}
const fog = z => z < 0.1 ? 0 : 0.88 * (1 - Math.exp(-(z - 0.1) * 0.2));   // how much of the sky's color is mixed into what's that far away

// ---- the land: sky, hills, the path and the notebook's dots. path: false leaves it out. dotsTo: no dots below that ----
function drawLand(c, eye, colors, far, { path = true, dotsTo = eye.h } = {}) {
  c.drawImage(far, -40 - eye.side * 30, Math.floor(eye.horizon) - far.tall, far.width / eye.dpr, far.tall);
  c.fillStyle = colors.ground; c.fillRect(0, Math.floor(eye.horizon), eye.w, eye.h - eye.horizon + 1);
  if (path) drawPath(c, eye, colors);
  drawDots(c, eye, colors, path, dotsTo);
}
// what's at the very end: the sun, two rows of hills, and a line of trees. it never gets closer, so it's one picture
function drawFar(eye, colors, sunAt = 0.5, clouds = eye.free ? ASIDE : CLOUDS) {
  const w = eye.w + 80, tall = Math.floor(eye.horizon), unit = eye.h / 900;
  const c = Object.assign(make('canvas'), { width: w * eye.dpr, height: tall * eye.dpr, tall }), g = c.getContext('2d', { alpha: false });
  const disc = (x, y, r) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); };
  const all = (color, draw) => { g.fillStyle = color; g.beginPath(); draw(); g.fill(); };
  g.scale(eye.dpr, eye.dpr); g.fillStyle = colors.sky; g.fillRect(0, 0, w, tall);
  if (colors.star) all(colors.star, () => { for (let i = 0; i < 46; i++) disc(rnd(i) * w, rnd(i + 70) * tall * 0.72, 0.7 + rnd(i + 9) * 0.7); });
  // with words above them, the hills are lower and the sun is too
  const low = eye.free ? clamp((tall - eye.free) / unit / 190, 0.5, 1) : 1, sun = (colors.star ? 30 : 74) * unit * (eye.free ? 0.8 : 1);
  all(colors.sun, () => disc(w * sunAt + 60 * unit, Math.max(tall - 128 * unit * low, eye.free && eye.free + sun + 8), sun));
  if (colors.cloud) for (const [x, y, k] of clouds) {
    const r = 30 * unit * k, cx = w / 2 + x * Math.max(720 * unit, w * 0.47), cy = tall * y;
    all(colors.cloud, () => {
      for (const [dx, dy, size] of [[-1.3, 0, 0.62], [-0.35, -0.42, 1], [0.85, -0.16, 0.78], [1.75, 0.1, 0.5]]) disc(cx + dx * r, cy + dy * r, size * r);
      g.rect(cx - r * 1.3, cy, r * 3.1, r * 0.6);
    });
  }
  const hill = (color, high, slow, seed) => all(color, () => {
    g.moveTo(0, tall);
    for (let x = 0; x <= w + 8; x += 8) {
      const f = (x - w / 2) / (900 * unit) * slow, up = 0.62 + 0.3 * Math.sin(f + seed) + 0.16 * Math.sin(f * 2.3 + seed * 2);
      g.lineTo(x, tall - high * unit * up);
    }
    g.lineTo(w + 8, tall);
  });
  hill(colors.hills[0], 120 * low, 3.1, 1.2); hill(colors.hills[1], 66 * low, 4.6, 4);
  g.fillStyle = colors.wood;
  for (let x = -10, i = 0; x < w + 20; i++) {
    const s = (9 + rnd(i) * 9) * unit;
    if (Math.abs(x - w / 2) > 26 * unit) drawPlain(g, x, tall + 1, s * 2.4);   // it's open where the path goes
    x += s * (0.9 + rnd(i + 40) * 1.3);
  }
  return c;
}
// a tree that isn't yours: one flat color, no flowers
function drawPlain(g, x, y, tall) {
  g.fillRect(x - tall * 0.035, y - tall * 0.4, tall * 0.07, tall * 0.4);
  g.beginPath();
  for (const [dx, dy, r] of [[0, 0.68, 0.3], [-0.2, 0.52, 0.2], [0.2, 0.54, 0.21], [-0.06, 0.8, 0.19]]) {
    g.moveTo(x + (dx + r) * tall, y - dy * tall); g.arc(x + dx * tall, y - dy * tall, r * tall, 0, 7);
  }
  g.fill();
}
function drawPath(c, eye, colors) {
  const left = [], right = [];
  for (let k = 0; k <= 46; k++) {
    const z = eye.in - 0.36 + 0.055 * k * (1 + k * 0.09) ** 1.6, a = at(eye, -PATH, z), b = at(eye, PATH, z);
    left.push([a.x, a.y]); right.unshift([b.x, b.y]);
  }
  c.fillStyle = colors.path; c.beginPath(); [...left, ...right].forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.fill();
}
// the dots, lying flat. every row is one dashed line, so thousands of dots cost as much as a hundred lines.
// far away they'd run together, so every second one fades out, and then every second one of those
const GAP = 0.042;
function drawDots(c, eye, colors, path, to) {
  const wide = 24 / 560 * eye.tree, high = eye.base - eye.horizon, here = bend(eye.in + eye.land);
  c.save(); c.strokeStyle = colors.dot;
  for (let i = Math.ceil((eye.in + eye.land - 0.36) / GAP); ; i++) {
    const z = i * GAP - eye.land, p = at(eye, -way(eye, z) - here, z), apart = high * GAP * p.size * p.size;
    if (apart < 0.16) break;
    if (p.y > to) continue;
    let twos = 0; while (twos < 5 && !(i >> twos & 1)) twos++;   // how many times the rows can be halved before this one goes
    const seen = clamp((apart * 2 ** twos - 2.6) / 2.4, 0, 1); if (!seen) continue;
    const r = clamp(1.5 * p.size, 0.5, 2.1), pale = clamp(p.size * 2.4, 0.3, 1) * seen, real = wide * p.size, round = r > 1;
    const gate = path ? [at(eye, -PATH, z).x - r * 2.5, at(eye, PATH, z).x + r * 2.5] : [0, 0];
    let space = real; while (space < 6) space *= 2;
    const dash = round ? 0 : r * 1.8;   // tiny dots are squares. nobody can tell, and it's quicker
    c.lineWidth = dash || r * 2; c.lineCap = round ? 'round' : 'butt';
    row(c, eye.w, p.x, p.y, space, dash, gate, pale);
    const between = space > real * 1.01 ? clamp((space / 2 - 3) / 3, 0, 1) : 0;
    if (between) row(c, eye.w, p.x + space / 2, p.y, space, dash, gate, pale * between);
  }
  c.restore();
}
// one row of dots, except for what's between gate[0] and gate[1]. there's always one exactly at x
function row(c, w, x, y, space, dash, gate, pale) {
  c.globalAlpha = pale; c.setLineDash([dash, space - dash]); c.beginPath(); x -= dash / 2;
  c.moveTo(x - Math.ceil(x / space) * space, y); c.lineTo(gate[0], y);
  c.moveTo(x + Math.ceil((gate[1] - x) / space) * space, y); c.lineTo(w + space, y);
  c.stroke();
}

// ---- pictures of trees. drawing one takes a moment, so it's drawn once for every size it's seen at, and after that only copied ----
const SIZES = [72, 144, 288, 576, 1152, 1728];   // how tall they are, in real pixels
const ROOM = 30e6;   // how many pixels all of them can have together. over that, the ones nobody saw for the longest go first
function pictures() {
  const have = new Map(); let pixels = 0, clock = 0;   // tree id -> size -> picture
  const canvas = (w, h) => globalThis.OffscreenCanvas ? new OffscreenCanvas(w, h) : Object.assign(make('canvas'), { width: w, height: h });
  const done = c => c.transferToImageBitmap ? c.transferToImageBitmap() : c;
  const fits = tall => SIZES.find(s => s >= tall * 0.9) || SIZES.at(-1);
  function drawn(tree, size, colors) {
    const s = shape(tree), pad = 6, under = s.fat * 0.9, k = size / -s.box.top, x = (pad - s.box.left) * k, y = size + pad * k;   // x and y: where its foot is
    const w = Math.ceil(x + (s.box.right + pad) * k), h = Math.ceil(y + under * k), c = canvas(w, h), g = c.getContext('2d');
    g.translate(x, y); g.scale(k, k);
    putFallen(g, tree, { deep: colors.fallen, petals: size > 200 });
    put(g, tree, { plain: size < 300 });
    return { img: done(c), w, h, x, y, k: 1 / size, pixels: w * h };
  }
  // the same outline in one color. a little of it over the tree makes it look far away
  function misty(p, color) {
    const w = Math.ceil(p.w / 2), h = Math.ceil(p.h / 2), c = canvas(w, h), g = c.getContext('2d');
    g.drawImage(p.img, 0, 0, w, h); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, w, h);
    pixels += w * h; p.pixels += w * h; return done(c);
  }
  const drop = (row, size) => { const p = row.get(size); p.img.close?.(); p.mist?.close?.(); pixels -= p.pixels; row.delete(size); };
  return {
    // the best one there is for a tree that's this tall on the screen, or nothing yet
    get(id, tall) {
      const row = have.get(id); if (!row?.size) return null;
      const p = row.get(fits(tall)) || [...row.values()].reduce((a, b) => b.h > a.h ? b : a);
      p.used = ++clock; return p;
    },
    mist: (p, color) => p.mist ??= misty(p, color),
    missing: (id, tall) => !have.get(id)?.has(fits(tall)),
    draw(tree, tall, colors) {
      const size = fits(tall), p = drawn(tree, size, colors), row = have.get(tree.id) || new Map();
      have.set(tree.id, row); row.set(size, p); p.used = ++clock; pixels += p.pixels;
    },
    // throws away what hasn't been seen for a while, and everything of trees that aren't in ids
    tidy(ids) {
      if (ids) for (const [id, row] of have) if (!ids.has(id)) { for (const size of [...row.keys()]) drop(row, size); have.delete(id); }
      if (pixels < ROOM) return;
      const all = [...have.values()].flatMap(row => [...row].map(([size, p]) => ({ row, size, used: p.used })));
      for (const { row, size } of all.filter(x => x.size > SIZES[1]).sort((a, b) => a.used - b.used)) { if (pixels < ROOM * 0.7) break; drop(row, size); }
    },
    clear() { this.tidy(new Set()); },
  };
}

// ---- the forest ----
export function forest(el, { trees = [], onPick = () => {}, still, night, steer, below } = {}) {
  const calm = asks('reduced-motion:reduce'), dark = asks('color-scheme:dark');
  const isStill = () => still ?? calm?.matches ?? false, isNight = () => night ?? dark?.matches ?? false;
  const canvas = make('canvas', 'forest-view'), list = make('ul', 'forest-trees'), pen = canvas.getContext('2d', { alpha: false }), shots = pictures();
  const finger = globalThis.matchMedia?.('(pointer:coarse)').matches;
  const hint = make('p', 'forest-hint', finger ? 'pull the path toward you to walk in' : 'scroll to walk in');
  canvas.setAttribute('aria-hidden', 'true'); hint.setAttribute('aria-hidden', 'true'); list.setAttribute('role', 'list');
  el.classList.add('forest'); el.replaceChildren(canvas, list, hint);

  // how far in you are, where you lean to, and how far everybody is with moving over for a new tree
  const walked = spring(0, { stiff: 70, damp: 17 }), side = spring(0, { stiff: 60, damp: 15 }), up = spring(0, { stiff: 60, damp: 15 });
  const moved = spring(K, { stiff: 60, damp: 14 });
  let eye = null, far = null, colors = isNight() ? NIGHT : DAY;
  let mine = [], all = [];   // mine: your trees, newest first. all: with the plain ones, from the back to the front
  let goal = 0, end = 0, land = [0, 0], pointed = null, drag = null, over = false;
  let raf = 0, last = 0, turn = 0, began = false, pace = 16, slow = false;
  let hinted = 0;   // how wide "scroll to walk in" is, or 0 when there's nothing to say

  // ---- drawing, and only while something moves ----
  function measure() {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return false;
    const free = below ? Math.max(0, below.getBoundingClientRect().bottom - el.getBoundingClientRect().top + 10) : 0;
    eye = eyeFor(w, h, clamp((mine.length - 3) / 24, 0, 1), free, Math.max(1, ...mine.map(s => s.tall))); far = null;
    for (const s of mine) { s.wide = s.words.offsetWidth; s.high = s.words.offsetHeight; }
    if (mine[0]) eye.aside = standAside(mine[0]);
    const mineToWalk = steers(); el.classList.toggle('forest-steer', mineToWalk); hinted = mineToWalk && end > 0.6 ? hint.offsetWidth : 0;
    return true;
  }
  // on a phone the newest tree might not fit next to the path. then you stand a bit to the side, so all of it is in the window
  function standAside(s) {
    const x = s.across * eye.lanes * eye.tree, half = Math.min(s.half * s.tall * eye.tree + 12, eye.w / 2), out = Math.abs(x) + half - eye.w / 2;
    return out > 0 ? -Math.sign(x) * out / eye.tree / 0.75 : 0;
  }
  const wake = () => { if (!raf && !over && eye) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function frame(now) {
    raf = 0; const gap = now - last, seconds = clamp(gap / 1000, 0.001, 0.05); last = now;
    if (began && gap > 0) { pace = mix(pace, Math.min(gap, 100), 0.06); slow ||= pace > 24; }   // this computer can't paint it all in time
    walked.to = walked.at + clamp(goal * K - walked.at, -2200, 2200);   // so a long way takes a moment, and isn't a blur
    let busy = [walked, side, up, moved].map(s => s.step(seconds)).some(Boolean);
    for (const s of mine) busy = alive(s, seconds) || busy;
    place(); busy = prepare() || busy; draw(slow && Math.abs(walked.v) > 60 ? 0.66 : 1); buttons(!busy);
    if (busy) raf = requestAnimationFrame(frame); else shots.tidy();
  }
  // growing in, and lifting a little when you point at it
  function alive(s, seconds) {
    const lifts = s.lift.step(seconds);
    if (s.wait > 0) { s.wait -= seconds; return true; }
    if (!s.ready && s.p && !s.seen) s.grow.jump(K);   // nobody's looking, so it's just there
    return s.ready && s.grow.step(seconds) || lifts;
  }
  // where everything is on the screen right now
  function place() {
    const f = moved.at / K; eye.in = walked.at / K; eye.up = up.at / K; eye.land = mix(land[0], land[1], f);
    eye.side = side.at / K + eye.aside * clamp(1 - eye.in * 1.5, 0, 1);
    for (const s of all) {
      const deep = s.was ? mix(s.was.deep, s.deep, f) : s.deep, across = (s.was ? mix(s.was.across, s.across, f) : s.across) * eye.lanes;
      const p = s.p = at(eye, across, deep); s.seen = p.z > -0.72; if (!s.seen) continue;
      if (p.size > 1.25) p.x += across * eye.tree * p.size * 2.2 * (p.size - 1.25) ** 1.3;   // you're walking past it, so it gets out of your way
      s.full = (s.plain || s.tall) * eye.tree * p.size; s.now = s.plain ? s.full : s.full * Math.max(0, s.grow.at / K) * (1 + s.lift.at / K * LIFT);
      const half = s.full * (s.half || 0.5); s.seen = p.x + half > 0 && p.x - half < eye.w && s.full > 1.5;
    }
  }
  // draws the pictures that are missing, the closest ones first. it stops after a few milliseconds, so walking stays smooth, and goes on in the next frame
  function prepare() {
    const from = performance.now(), tall = s => s.full * eye.dpr, need = mine.filter(s => s.seen && shots.missing(s.tree.id, tall(s)));
    need.sort((a, b) => a.ready - b.ready || a.p.z - b.p.z);
    for (const s of need) { if (performance.now() - from > (began ? 4 : 14)) break; shots.draw(s.tree, tall(s), colors); s.ready = true; }
    began ||= !need.length; return need.length > 0;
  }
  // part: fewer pixels than the screen has. only while you walk on a slow computer. it's sharp again when you stop
  function draw(part = 1) {
    const k = eye.dpr * part, w = Math.round(eye.w * k), h = Math.round(eye.h * k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    pen.setTransform(k, 0, 0, k, 0, 0); far ??= drawFar(eye, colors);
    drawLand(pen, eye, colors, far);
    for (const s of all) {
      if (!s.seen) continue;
      if (s.plain) { pen.fillStyle = colors.plain; drawPlain(pen, s.p.x, s.p.y, s.now); continue; }
      const p = shots.get(s.tree.id, s.full * eye.dpr); if (!p || s.now < 1) continue;
      const k = s.now * p.k, x = s.p.x - p.x * k, y = s.p.y - p.y * k, haze = fog(s.p.z); pen.drawImage(p.img, x, y, p.w * k, p.h * k);
      if (haze > 0.03) { pen.globalAlpha = haze; pen.drawImage(shots.mist(p, colors.sky), x, y, p.w * k, p.h * k); pen.globalAlpha = 1; }
    }
  }

  // ---- a real button for every tree, lying on its picture ----
  function button(tree) {
    const b = make('button', 'forest-tree forest-off'), crown = make('i', 'forest-crown'), trunk = make('i', 'forest-stem'), words = make('span', 'forest-words');
    b.type = 'button'; words.append(make('b', '', nameOf(tree)), make('small', '', lineOf(tree))); b.append(crown, trunk, words);
    const s = shape(tree), { left, right } = s.box, high = -s.box.top, wide = right - left;
    const px = n => `${(n * 100 / high).toFixed(1)}px`, part = n => `${(n * 100).toFixed(1)}%`;   // a button is 100 tall, and its parts are parts of that
    const low = Math.min(...s.plan.puffs.map(o => -o.y - o.r));   // where the lowest leaves are
    b.style.setProperty('--wide', px(wide)); b.style.setProperty('--foot', px(-left));
    crown.style.clipPath = `polygon(${outline(s).map(([x, y]) => `${part((x - left) / wide)} ${part(1 + y / high)}`).join(',')})`;
    trunk.style.width = px(s.fat * 1.8); trunk.style.height = px(low + 20);
    const me = {
      tree, button: b, words, tall: tallness(s), half: Math.max(-left, right) / high, petals: Math.min(s.fat * 3.4, -left, right) * 0.2 / high,
      // what hides the things behind it: the crown's left and right, where it starts, and half the trunk
      body: [left * 0.86, right * 0.86, low, s.fat * 0.6].map(n => n / high),
      grow: spring(0, { stiff: 110, damp: 15 }), lift: spring(0, { stiff: 260, damp: 16 }), ready: false, on: false, named: false,
    };
    b.onclick = () => onPick(me.tree, where(me.tree.id));
    b.onpointerenter = e => { if (e.pointerType !== 'touch') point(me); }; b.onpointerleave = () => point(null);
    b.onfocus = () => { if (b.matches(':focus-visible') && eye) { point(me); goSee(me); } }; b.onblur = () => { point(null); side.to = 0; };
    return me;
  }
  // walks to where you can see all of this tree, as close as possible. one at the edge needs a step to the side as well
  function goSee(s) {
    const from = { ...eye, side: 0, up: 0 }, across = s.across * eye.lanes; let p, over;
    for (let z = 0.1; z < 8; z += 0.1) {
      from.in = clamp(s.deep - z, 0, end); p = at(from, across, s.deep);
      over = Math.abs(p.x - eye.w / 2) + s.half * s.tall * eye.tree * p.size - eye.w / 2 + 12;
      if (over <= 0 || !from.in) break;
    }
    if (over > 0) side.to = clamp(-Math.sign(across) * over / eye.tree / Math.max(0.1, p.size - 0.25), -1.5, 1.5) * K;
    go(from.in - goal);
  }
  function point(s) {
    if (pointed === s || drag?.far) return;
    if (pointed) { pointed.lift.to = 0; pointed.button.classList.remove('forest-pointed'); }
    pointed = s; if (s) { s.lift.to = isStill() ? 0 : K; s.button.classList.add('forest-pointed'); }
    wake();
  }
  // all: move every one of them. while you walk, the small ones in the back only follow every few frames
  function buttons(all) {
    const taken = [], bodies = [], every = all || ++turn % 8 === 0;
    if (pointed?.seen) { taken.push(room(pointed, 0)); named(pointed, true); }   // the one you point at always has its name. then from the front to the back
    for (const s of mine) {
      const on = s.seen && s.full > 26, near = on && s.full > 120, { x, y } = s.p, k = s.full / 100;
      if (on !== s.on) { s.button.classList.toggle('forest-off', !on); s.on = on; }
      if (on && (near || every || s === pointed)) s.button.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${k.toFixed(4)})`;
      if (near || s === pointed) {   // its name stays the same size, however far the tree is
        s.words.style.transform = `scale(${(1 / k).toFixed(4)}) translate(${(slide(s) - s.wide / 2).toFixed(1)}px,${under(s).toFixed(1)}px)`;
      }
      if (s === pointed) s.button.style.setProperty('--k', k.toFixed(4));
      if (s !== pointed) named(s, near && s.grow.at > K * 0.6 && fits(s, taken, bodies));
      if (s.rank === 0) leaveRoom(taken);
      if (!on) continue;
      const [left, right, low, trunk] = s.body.map(n => n * s.full);
      bodies.push([x + left, y - s.full, x + right, y - low], [x - trunk, y - s.full / 2, x + trunk, y + s.petals * s.full]);
    }
  }
  // "scroll to walk in" comes after the name of the newest tree, and before all the others. it isn't there when it would be on a name
  function leaveRoom(taken) {
    if (!hinted || el.classList.contains('forest-walked')) return;
    const half = hinted / 2 + 6, me = [eye.w / 2 - half, eye.h - 44, eye.w / 2 + half, eye.h], full = taken.some(o => crosses(o, me));
    el.classList.toggle('forest-crowded', full); if (!full) taken.push(me);
  }
  const crosses = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  const under = s => 6 + s.petals * s.full;   // its name goes below the petals on the ground
  const slide = s => clamp(s.p.x, s.wide / 2 + 8, eye.w - s.wide / 2 - 8) - s.p.x;   // and moves over a bit at the edge of the window
  const named = (s, yes) => { if (yes !== s.named) { s.named = yes; s.button.classList.toggle('forest-named', yes); } };
  // what its name takes up: left, top, right, bottom
  function room(s, more) { const x = s.p.x + slide(s), y = s.p.y + under(s), half = s.wide / 2 + more; return [x - half, y - more, x + half, y + s.high + more]; }
  // a name is there when it fits: its trunk and all of it in the window, not on another name, and not on a tree that's closer
  function fits(s, taken, bodies) {
    const me = room(s, s.named ? 0 : 8), hits = o => crosses(o, me);
    if (s.p.x < 0 || s.p.x > eye.w || s.p.y + under(s) + s.high > eye.h - 4 || taken.some(hits) || bodies.some(hits)) return false;
    taken.push(me); return true;
  }
  function where(id) {
    const s = mine.find(s => s.tree.id === id); if (!s?.seen || !eye || !el.clientHeight) return null;
    const b = shape(s.tree).box, k = s.full / -b.top, r = el.getBoundingClientRect();
    return new DOMRect(r.left + s.p.x + b.left * k, r.top + s.p.y - s.full, (b.right - b.left) * k, s.full);
  }

  // ---- what stands in it ----
  function set(next = [], focusId) {
    const were = new Map(mine.map(s => [s.tree.id, s])), n = next.length, f = moved.at / K;
    const same = n === mine.length && next.every((t, i) => mine[n - 1 - i].tree.id === t.id);
    const now = s => s.was ? { across: mix(s.was.across, s.across, f), deep: mix(s.was.deep, s.deep, f) } : { across: s.across, deep: s.deep };
    if (!same) {
      mine = next.map((tree, i) => {
        const old = were.get(tree.id), was = old ? now(old) : null, rank = n - 1 - i;
        return Object.assign(old || button(tree), { was, wait: old ? 0 : Math.min(0.7, back(rank) * 0.16) }, spotOf(i, rank, n));
      }).reverse();
      if (pointed && !mine.includes(pointed)) pointed = null;
      land = [were.size ? mix(land[0], land[1], f) : -back(n), -back(n)]; moved.jump(were.size && !isStill() ? 0 : K); moved.to = K;
      end = Math.max(0, mine.at(-1)?.deep || 0); all = [...mine, ...strangers(end)].sort((a, b) => b.deep - a.deep);
      list.replaceChildren(...mine.map((s, i) => { const li = make('li'); li.append(s.button); s.button.style.zIndex = n - i; return li; }));
      list.setAttribute('aria-label', `your forest, ${n} ${n === 1 ? 'tree' : 'trees'}, the newest one first`);
      el.classList.toggle('forest-far', end > 0.6); shots.tidy(new Set(next.map(t => t.id)));
    }
    mine.forEach((s, i) => {
      s.tree = next[n - 1 - i]; s.words.firstChild.textContent = nameOf(s.tree); s.words.lastChild.textContent = lineOf(s.tree);
      s.grow.to = K; if (isStill()) { s.wait = 0; s.grow.jump(K); }
    });
    const fresh = focusId != null && mine.find(s => s.tree.id === focusId);
    if (fresh && !isStill()) { fresh.grow.jump(0); fresh.grow.to = K; fresh.wait = 0.45; }
    goal = fresh ? clamp(fresh.deep - 0.1, 0, end) : clamp(goal, 0, end); if (isStill()) walked.jump(goal * K);
    measure(); wake();
  }

  // ---- walking ----
  const walkTo = place => { goal = clamp(place, 0, end); if (isStill()) walked.jump(goal * K); wake(); };
  const walk = z => walkTo(clamp(z, 0, 1) * end);
  const go = by => { if (Math.abs(by) > 0.02) el.classList.add('forest-walked'); walkTo(goal + by); };
  const off = new AbortController(), on = (to, type, run, more) => to?.addEventListener(type, run, { signal: off.signal, ...more });
  // when the page around it scrolls, scrolling stays the page's
  function steers() { if (steer != null) return steer; const page = document.scrollingElement; return !page || page.scrollHeight <= page.clientHeight + 2; }
  on(el, 'wheel', e => {
    if (e.ctrlKey || !steers()) return; e.preventDefault();
    const by = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX; go(by * [1, 30, 400][e.deltaMode] / 380);
  }, { passive: false });
  // whether something else lies over it right now, like the tree you picked, or it isn't there at all
  function covered() { const r = el.getBoundingClientRect(); return !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height * 0.7)); }
  // up is into the forest
  const KEYS = { ArrowUp: 0.3, ArrowRight: 0.3, ArrowDown: -0.3, ArrowLeft: -0.3, PageUp: 1.2, PageDown: -1.2, End: 1e4, Home: -1e4 };
  on(document, 'keydown', e => {
    const typing = e.target.closest?.('input,textarea,select,[contenteditable]'), other = e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented;
    if (!KEYS[e.key] || typing || other || covered() || !steers()) return;
    e.preventDefault(); go(KEYS[e.key]);
  });
  // you grab the ground and pull it toward you
  on(el, 'pointerdown', e => {
    if (e.button === 0 && steers()) drag = { id: e.pointerId, y: e.clientY, from: goal, far: false, last: e.clientY, at: performance.now(), speed: 0 };
  });
  on(globalThis, 'pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const by = e.clientY - drag.y, t = performance.now(); if (!drag.far && Math.abs(by) < 6) return;
    if (!drag.far) { point(null); drag.far = true; el.classList.add('forest-dragged'); }
    drag.speed = mix(drag.speed, (e.clientY - drag.last) / Math.max(1, t - drag.at), 0.5); drag.last = e.clientY; drag.at = t;
    go(drag.from + by / 260 - goal);
  });
  const drop = e => {
    if (drag?.id !== e.pointerId) return;
    const was = drag; drag = null; if (!was.far) return;
    el.classList.remove('forest-dragged');
    if (performance.now() - was.at < 80 && !isStill()) go(was.speed * 220 / 260);   // it glides on a little when you let go
    const no = c => { c.stopPropagation(); c.preventDefault(); };   // that was a drag, so it doesn't pick a tree
    el.addEventListener('click', no, { capture: true, once: true }); setTimeout(() => el.removeEventListener('click', no, true));
  };
  on(globalThis, 'pointerup', drop); on(globalThis, 'pointercancel', drop);
  // closer trees move more than the ones behind them when you look around
  on(el, 'pointermove', e => {
    if (isStill() || e.pointerType === 'touch') return;
    const r = el.getBoundingClientRect();
    side.to = (0.5 - (e.clientX - r.left) / r.width) * 0.09 * K; up.to = (0.5 - (e.clientY - r.top) / r.height) * LOOK * K; wake();
  });
  on(el, 'pointerleave', () => { side.to = up.to = 0; wake(); });
  const theme = () => el.classList.toggle('forest-night', colors === NIGHT);
  on(dark, 'change', () => {
    const next = isNight() ? NIGHT : DAY; if (next === colors) return;
    colors = next; far = null; shots.clear(); theme(); wake();
  });
  theme();

  set(trees);
  const size = new ResizeObserver(() => {
    if (eye && eye.w === el.clientWidth && eye.h === el.clientHeight || !measure()) return;
    place(); prepare(); draw(); buttons(true); wake();   // right away, or it would be empty for a moment
  });
  size.observe(el);
  document.fonts?.ready.then(() => { if (!over && eye) { measure(); wake(); } });
  return {
    set, walk, where,
    get z() { return end ? clamp(walked.at / K / end, 0, 1) : 0; },
    get moving() { return raf > 0; },
    stop() {
      over = true; cancelAnimationFrame(raf); off.abort(); size.disconnect(); shots.clear(); el.replaceChildren();
      el.classList.remove('forest', ...['steer', 'night', 'far', 'walked', 'dragged', 'crowded'].map(c => `forest-${c}`));
    },
  };
}
// the outline of a crown: the smallest shape around all its leaves, so you point at the tree and not at the air next to it
function outline(s) {
  const ring = b => Array.from({ length: 10 }, (_, k) => [b.x + Math.cos(k * 0.628) * b.r, b.y + Math.sin(k * 0.628) * b.r]);
  const dots = s.plan.puffs.filter(b => b.tone === 0).flatMap(ring).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  function half(list) {
    const out = [];
    for (const p of list) { while (out.length > 1 && turn(out.at(-2), out.at(-1), p) <= 0) out.pop(); out.push(p); }
    out.pop(); return out;
  }
  return [...half(dots), ...half([...dots].reverse())];
}

// ---- one tree, big: the one you picked, standing in the same land ----
//   const p = planted(el, tree, { actions, home, still, night })
//     actions   what its buttons do. a button is only there when you say what it does
//       back()          back to the forest (escape does it too)
//       putBack(tree)   it goes back on the tree you're growing. may give back { error: 'words' }
//       remove(tree)    it's gone. it asks twice first. may give back { error: 'words' }
//     home()    where the tree is on the screen in the forest: () => f.where(tree.id). then it comes from there, and goes back there.
//               for that, el lies on top of the forest, and the forest stays where it is behind it
//   p.stop()    away with it
const BLOOMED = {
  cherry: 'cherry blossoms', lily: 'lilies', daisy: 'daisies', 'forget-me-not': 'forget-me-nots', camellia: 'camellias', buttercup: 'buttercups',
};
export function planted(el, tree, { actions = {}, home, still, night } = {}) {
  const dark = asks('color-scheme:dark'), isStill = still ?? asks('reduced-motion:reduce')?.matches ?? false, isNight = () => night ?? dark?.matches ?? false;
  const canvas = make('canvas', 'forest-view'), fig = make('div', 'forest-figure'), about = make('section', 'forest-about'), say = make('p', 'forest-say');
  const name = nameOf(tree), off = new AbortController();
  canvas.setAttribute('aria-hidden', 'true'); say.setAttribute('role', 'status'); about.setAttribute('aria-label', name);
  el.classList.add('forest', 'forest-one'); el.classList.toggle('forest-night', isNight()); el.replaceChildren(canvas, fig, about);
  let film = 0, over = false, leaving = false;

  // the words and the buttons
  const button = (cls, text, run) => { const b = make('button', cls, text); b.type = 'button'; b.onclick = () => run(b); return b; };
  async function ask(run, b) {
    b.disabled = true; say.textContent = '';
    const r = await Promise.resolve(run(tree)).catch(e => ({ error: e.message }));
    b.disabled = false; if (r?.error) say.textContent = r.error;
  }
  // "planted december 31. 7 leaves, from december 30 to december 31. it bloomed into buttercups."
  function story() {
    const times = read(tree).leaves(null).map(n => n.done).filter(Boolean);
    const [first, done] = times.length ? [day(Math.min(...times)), day(Math.max(...times))] : [];
    const took = first === done ? '' : `, from ${first} to ${done}`, when = tree.at ? `planted ${day(tree.at)}. ` : '';
    return `${when}${leavesIn(tree)}${took}. it bloomed into ${BLOOMED[tree.kind] || BLOOMED.cherry}.`;
  }
  function words() {
    const top = make('div', 'forest-bar'), more = make('div', 'forest-more');
    if (!isStill) top.append(button('forest-main', 'watch it grow', grow));
    top.append(button('forest-btn', 'save as a picture', save));
    if (actions.putBack) more.append(button('forest-link', 'put it back on my tree', b => ask(actions.putBack, b)));
    if (actions.remove) more.append(button('forest-link', 'remove it', sure));
    const back = actions.back && button('forest-link forest-back', 'back to my forest', leave);
    about.replaceChildren(...[back, title(), make('p', '', story()), top, more, say].filter(Boolean));
  }
  const title = () => { const h = make('h2', '', name); h.tabIndex = -1; return h; };
  function sure(b) {
    if (b.dataset.sure) { delete b.dataset.sure; return ask(actions.remove, b); }
    b.dataset.sure = 1; b.textContent = "really remove it? you can't get it back";
    setTimeout(() => { delete b.dataset.sure; b.textContent = 'remove it'; }, 5000);
  }
  async function save(b) {
    await ask(async () => {
      const url = URL.createObjectURL(await snapshot(tree, { name, line: `planted ${day(tree.at)}, ${leavesIn(tree)}` }));
      const file = name.replace(/[^\w ]+/g, '').trim().replace(/ +/g, '-').slice(0, 50) || 'tree';
      Object.assign(make('a'), { href: url, download: `${file}.png` }).click(); setTimeout(() => URL.revokeObjectURL(url), 9000);
    }, b);
  }

  // the land it stands in, and the tree as big as it fits
  let size = '';
  function draw(again) {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h || leaving || !again && size === `${w} ${h}`) return;
    size = `${w} ${h}`; const tall = w < 700, base = Math.round(tall ? h * 0.5 : h * 0.86);   // on a phone the words go under it
    const eye = { ...eyeFor(w, h), base, horizon: base - h * (tall ? 0.06 : 0.17) }, colors = isNight() ? NIGHT : DAY, c = canvas.getContext('2d', { alpha: false });
    canvas.width = w * eye.dpr; canvas.height = h * eye.dpr; c.setTransform(eye.dpr, 0, 0, eye.dpr, 0, 0);
    drawLand(c, eye, colors, drawFar(eye, colors, tall ? 0.5 : 0.68, [[-0.06, 0.13, 0.9], [0.95, 0.4, 0.8]]), { path: false, dotsTo: tall ? base + 26 : h });
    el.style.setProperty('--base', `${base}px`); if (!film) paint(fig, tree, { still: isStill });
  }

  // leaf by leaf, in the order they got done, with the day each one was
  function grow() {
    const { film: f } = paint(fig, tree, { again: true, still: isStill }); if (!f) return;
    const from = performance.now(), when = make('p', '', day(f.order[0].done)), what = make('h2', '', ' ');
    about.replaceChildren(when, what, button('forest-link', 'skip', stopFilm)); about.querySelector('button').focus({ preventScroll: true });
    clearInterval(film);
    film = setInterval(() => {
      const s = (performance.now() - from) / 1000, n = f.order.findLast(n => f.ends.get(n.id) <= s + 0.1);
      if (n && what.textContent !== n.name) { when.textContent = day(n.done); what.textContent = n.name; }
      if (s > f.over) { when.textContent = 'and it bloomed.'; what.textContent = name; }
      if (s > f.over + 3.6) stopFilm(false);
    }, 90);
  }
  // now: cut it short, and show the finished tree right away
  function stopFilm(now = true) {
    clearInterval(film); film = 0; if (over) return;
    words(); if (now) paint(fig, tree, { still: isStill });
    about.querySelector('.forest-main')?.focus({ preventScroll: true });
  }

  // from its place in the forest to here, or the other way
  function fly(to) {
    const svg = fig.querySelector('svg'), spot = home?.(); if (isStill || !svg || !spot) return null;
    const box = shape(tree).box, m = svg.getScreenCTM(), r = svg.getBoundingClientRect(), big = m.a, small = spot.height / -box.top;   // m.e, m.f: where its foot is
    const x = spot.left - box.left * small - m.e, y = spot.bottom - m.f;
    svg.style.transformOrigin = `${(m.e - r.left).toFixed(1)}px ${(m.f - r.top).toFixed(1)}px`;
    const there = { transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(small / big).toFixed(4)})` }, here = { transform: 'none' };
    return svg.animate(to ? [here, there] : [there, here], { duration: 650, easing: 'cubic-bezier(.3,.8,.25,1)', fill: to ? 'forwards' : 'none' });
  }
  async function leave() {
    if (leaving) return; leaving = true; clearInterval(film); if (film) { film = 0; paint(fig, tree, { still: isStill }); }
    el.classList.add('forest-leaving'); const way = fly(true); if (way) await way.finished.catch(() => {}); if (!over) actions.back?.();
  }

  words(); draw(); if (!isStill) { fly(false); el.classList.add('forest-coming'); }
  const on = (to, type, run) => to?.addEventListener(type, run, { signal: off.signal });
  on(el, 'wheel', e => e.stopPropagation()); on(dark, 'change', () => { el.classList.toggle('forest-night', isNight()); draw(true); });
  on(el, 'keydown', e => { if (/^(Arrow|Page|Home|End)/.test(e.key)) e.stopPropagation(); });   // the forest behind it stays where it is
  on(document, 'keydown', e => {
    if (e.key !== 'Escape' || !actions.back || !el.clientHeight) return;
    e.preventDefault(); film ? stopFilm() : leave();
  });
  const sizes = new ResizeObserver(() => draw()); sizes.observe(el); about.querySelector('h2').focus({ preventScroll: true });
  return {
    leave,
    stop() {
      over = true; clearInterval(film); off.abort(); sizes.disconnect(); el.replaceChildren(); el.style.removeProperty('--base');
      el.classList.remove('forest', ...['one', 'night', 'coming', 'leaving'].map(c => `forest-${c}`));
    },
  };
}
