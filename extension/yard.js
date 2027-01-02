// The tree of tabs, drawn: the wood, a leaf for every website with its words next to it, and every branch's name on a tag like the
// one chrome puts on a tab group. grove.js says where everything goes. This moves it there, so nothing ever jumps.
import { layout, LEAF, HEX } from './grove.js';
import { thing, run, still, out } from './move.js';
import { el, button, siteIcon, hostOf } from './small.js';
import * as T from './tree.js';

const ROOT = 34;       // the trunk goes on this far under the lowest branch, so the pile and the trash can have room on the ground
const WIDEST = 1320;   // a wider window gets more air around the tree, not a wider tree
const LINE = 18;       // how high a line of words is
const HERE = 26;       // and "start here" under them
const SMALLER = 7;     // the same for the site under it
const LETTER = 8;      // about how wide one letter of a name is, with what gets lost at the end of a line
const BLADE = 42;      // how wide a leaf is, without its words

const clamp = t => Math.max(0, Math.min(1, t));
const px = n => `${n.toFixed(2)}px`;

export function draw(tag, at = {}, into) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in at) e.setAttribute(k, at[k]);
  into?.append(e);
  return e;
}

// white or black, whichever reads better on this color. chrome picks the same way for its own tags
export function inkOn(hex) {
  const light = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [1, 3, 5].map(i => light(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.22 ? '#141210' : '#fff';
}

// ---- a limb, for while it's growing ----
// the first part of a curve, up to t
function cut(p, t) {
  if (t >= 1) return p;
  const mid = (a, b) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const [a, b, c, d] = [0, 2, 4, 6].map(i => [p[i], p[i + 1]]);
  const ab = mid(a, b);
  const bc = mid(b, c);
  const abc = mid(ab, bc);
  const bcd = mid(bc, mid(c, d));
  return [...a, ...ab, ...abc, ...mid(abc, bcd)];
}
function asPath(p) {
  const n = p.map(v => v.toFixed(1));
  return `M${n[0]} ${n[1]}C${n.slice(2).join(' ')}`;
}

// ---- the leaf itself: its shape, what's filled in, and the site's icon ----
// its middle is at 0 0. a tab that flies up turns into the same thing
export function blade(color, url) {
  const box = el('span', 'blade');
  const g = draw('g', {}, draw('svg', { 'aria-hidden': 'true' }, box));
  draw('path', { class: 'back', d: LEAF }, g);
  const fill = draw('path', { class: 'fill', d: LEAF }, g);
  draw('path', { class: 'edge', d: LEAF }, g);
  const site = url && el('span', 'site', siteIcon(url));
  if (site) box.append(site);
  box.style.setProperty('--c', HEX[color] || HEX.grey);

  // full: how much of it is filled in. grown: how big it got, from its stem
  box.set = ({ turn = 0, size = 1, full = 0, grown = 1 }) => {
    const big = Math.max(0, grown);
    g.setAttribute('transform', `rotate(${turn.toFixed(2)}) scale(${size.toFixed(3)}) translate(0 23) scale(${big.toFixed(3)})`);
    fill.setAttribute('transform', `scale(${Math.max(0, full).toFixed(3)})`);
    if (site) site.style.transform = `scale(${(big * size).toFixed(3)})`;
  };
  return box;
}

// box: where it goes. pickLeaf and pickBranch(id, button): somebody pressed one
export function yard(box, { pickLeaf, pickBranch }) {
  const world = el('div', 'world');
  const wood = draw('svg', { 'aria-hidden': 'true', class: 'wood' }, world);
  const limbs = new Map();   // everything that's on the page right now, by its key or its id
  const leaves = new Map();
  const tags = new Map();
  const lists = new Map();

  let tree = { nodes: [] };
  let plan = null;          // what grove.js said about it
  let at = { x: 0, y: 0 };  // and where that is in the world
  let first = true;         // nothing was drawn yet, so it's just there
  let coming = new Set();   // leaves and branches that are on the tree already, but nobody sees them until their tab lands
  let mark = {};            // now: the leaf you're on. first: the one that says "start here"
  box.append(world);

  const branches = () => T.branches(tree)
    .map(b => ({ id: b.id, name: b.name, leaves: T.kids(tree, b.id).map(l => ({ id: l.id })) }))
    .filter(b => b.leaves.length);
  const colorOf = id => T.node(tree, T.node(tree, id).in).color;

  // where it all goes in a box this big. everything is measured from the top left of the world, which can be bigger than the window
  function measure() {
    const list = branches();
    const wide = Math.max(200, box.clientWidth);
    const high = Math.max(200, box.clientHeight - ROOT);
    const all = layout(list, { w: Math.min(wide, WIDEST), h: high });
    if (list.length === 1) all.limbs[0].width = all.limbs[1].width * 1.1;   // one branch is one line, so it shouldn't get thinner all at once

    const w = Math.max(box.clientWidth, all.w);
    const h = Math.max(box.clientHeight, all.h + ROOT);
    at = { x: (w - all.w) / 2, y: h - ROOT - all.h };
    world.style.width = `${w}px`;
    world.style.height = `${h}px`;
    return all;
  }

  // ---- wood ----
  // a limb is a curve of four points. p0 and p1 are where it starts, p6 and p7 where it ends
  const POINTS = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'];
  const points = p => Object.fromEntries(p.map((v, i) => [POINTS[i], v]));
  function placeOf(l) {
    const p = l.p.map((v, i) => v + (i % 2 ? at.y : at.x));
    if (l.kind === 'trunk') {
      p[1] += ROOT;
      p[3] += ROOT * 0.6;
    }
    return { ...points(p), w: l.width };
  }
  // g: how much of it has grown
  function makeLimb(l) {
    const line = draw('path', { class: 'limb' }, wood);
    const show = v => {
      const g = Math.min(1, v.g);
      line.style.visibility = g > 0.004 ? '' : 'hidden';
      line.setAttribute('d', asPath(cut(POINTS.map(k => v[k]), g)));
      line.setAttribute('stroke-width', (v.w * (0.4 + 0.6 * g)).toFixed(2));
    };
    const t = thing({ ...placeOf(l), g: 0 }, show, { stiff: 90, damp: 19 });
    return { t, line, kind: l.part || l.kind, branch: l.branch, leaf: l.leaf };
  }
  function setLimbs(calm) {
    for (const l of plan.limbs) {
      const old = limbs.get(l.key);
      if (old) {
        move(old.t, placeOf(l), calm);
        continue;
      }
      const limb = makeLimb(l);
      limbs.set(l.key, limb);
      const waits = coming.has(l.leaf) || coming.has(l.branch) || (l.kind === 'trunk' && allComing());
      if (!waits) move(limb.t, { g: 1 }, calm, { stiff: 60, damp: 15 });
    }
    const here = new Set(plan.limbs.map(l => l.key));
    for (const [key, { t, line }] of limbs) if (!here.has(key)) {
      limbs.delete(key);
      t.go({ g: 0 }, { stiff: 110, damp: 21 });
      later(700, () => line.remove());
    }
  }
  const allComing = () => plan.leaves.length > 0 && plan.leaves.every(l => coming.has(l.id));
  const move = (t, to, calm, how) => (calm ? t.jump(to) : t.go(to, how));
  const later = (ms, then) => setTimeout(then, still ? 0 : ms);

  // ---- leaves ----
  // side: which side its words are on. room: how wide they can be. wide: how wide the leaf is. to: where it's going.
  // turning: the timer for when its words go to the other side
  function makeLeaf(n, color) {
    const b = button('leaf', '', () => pickLeaf(n.id, b));
    const words = el('span', 'words');
    const name = el('b');
    const site = el('small');
    words.append(name, site, el('i', 'here', 'start here'));
    b.append(words);
    b.dataset.id = n.id;
    b.onpointerenter = () => {   // the whole name, when there was no room for it
      const cutOff = name.scrollWidth > name.clientWidth || name.scrollHeight > name.clientHeight + 2;
      b.title = cutOff ? name.textContent : '';
    };

    const leaf = { b, name, site, blade: null, looks: '', side: 0, room: 0, wide: 0, to: null, turning: 0 };
    dress(leaf, n, color);
    const show = v => {
      const half = leaf.wide / 2;
      const left = leaf.side < 0 ? v.x + half - leaf.wide - leaf.room : v.x - half;
      leaf.blade.set(v);
      b.style.transform = `translate(${px(left)},${px(v.y)}) translateY(-50%)`;
      b.style.visibility = v.grown > 0.01 ? '' : 'hidden';
      words.style.opacity = clamp(v.said).toFixed(3);
      words.style.transform = `translateX(${px((v.said - 1) * 12 * leaf.side)})`;
    };
    leaf.t = thing({ x: 0, y: 0, turn: 0, size: 1, full: 0, grown: 0, said: 0 }, show, { stiff: 90, damp: 17 });
    return leaf;
  }
  // its color and its icon, which change when it moves to another branch, or when its first tab is a different one
  function dress(leaf, n, color) {
    const url = n.tabs?.[0]?.url || '';
    if (leaf.looks === color + url) return;
    const next = blade(color, url);
    if (leaf.t) next.set(leaf.t.now());
    if (leaf.blade) leaf.blade.replaceWith(next); else leaf.b.prepend(next);
    leaf.blade = next;
    leaf.looks = color + url;
  }
  function setLeaves(calm) {
    const high = roomUp();
    for (const l of plan.leaves) {
      const n = T.node(tree, l.id);
      const color = colorOf(l.id);
      const fresh = !leaves.has(l.id);
      if (fresh) leaves.set(l.id, makeLeaf(n, color));
      const leaf = leaves.get(l.id);
      dress(leaf, n, color);
      sitOn(leaf, l, calm);
      tell(leaf, n, high.get(l.id));
      leaf.b.classList.toggle('done', !!n.done);
      leaf.to = { x: l.cx + at.x, y: l.cy + at.y, turn: l.turn, size: plan.size };
      move(leaf.t, { ...leaf.to, full: n.done ? 1 : 0 }, calm || fresh);
      if (!fresh || coming.has(l.id)) continue;
      if (calm) leaf.t.jump({ grown: 1, said: 1 });
      else setTimeout(() => leaf.t.go({ grown: 1, said: 1 }, { stiff: 70, damp: 12 }), 380);   // its twig comes first
    }
    const here = new Set(plan.leaves.map(l => l.id));
    for (const [id, leaf] of leaves) if (!here.has(id)) {
      leaves.delete(id);
      leaf.b.inert = true;
      leaf.t.go({ said: 0, grown: 0 }, { stiff: 140, damp: 22 });
      later(600, () => leaf.b.remove());
    }
  }
  // which side of the twig its words go on. when that changes, they go away for a moment and come back on the other side
  function sitOn(leaf, { side, room }, calm) {
    const wasTurning = leaf.turning;
    const turns = leaf.side && leaf.side !== side && !calm;
    clearTimeout(leaf.turning);
    leaf.turning = 0;
    const sit = () => {
      leaf.side = side;
      leaf.room = Math.floor(room);
      leaf.wide = BLADE * plan.size;
      leaf.b.classList.toggle('left', side < 0);
      leaf.b.style.width = `${(leaf.wide + leaf.room).toFixed(1)}px`;
      leaf.b.style.setProperty('--wide', `${leaf.wide.toFixed(1)}px`);
    };
    if (!turns) {
      sit();
      if (wasTurning) move(leaf.t, { said: 1 }, calm);
      return;
    }
    leaf.t.go({ said: 0 }, { stiff: 300, damp: 34 });
    leaf.turning = setTimeout(() => {
      leaf.turning = 0;
      sit();
      leaf.t.go({ said: 1 }, { stiff: 90, damp: 17 });
    }, 160);
  }
  // what it says, in as many lines as there's room for. high: how high its words can be
  function tell(leaf, n, high) {
    const host = n.tabs?.length ? hostOf(n.tabs[0].url) : '';
    const many = n.tabs?.length || 0;
    const here = n.id === mark.first ? HERE : 0;
    const fits = site => Math.max(1, Math.min(3, Math.floor((high - here - site) / LINE)));
    const cramped = n.name.length * LETTER > fits(LINE) * leaf.room && fits(0) > fits(LINE);   // the name says more than the site, and its icon is right there
    const tight = cramped || high < LINE * 2 + here;   // then "start here" goes where the site would be, or the rest of the name
    const lines = fits(tight ? 0 : LINE);
    leaf.name.textContent = n.name;
    leaf.name.style.webkitLineClamp = lines;
    leaf.name.classList.toggle('one', lines === 1);
    const both = (host.length + 8) * SMALLER < leaf.room;   // is there room for the site and how many tabs there are?
    leaf.site.replaceChildren(el('span', '', many > 1 && !both ? `${many} tabs` : host || 'no tab yet'), many > 1 && both ? el('span', 'more', `, ${many} tabs`) : '');
    leaf.b.classList.toggle('tight', tight && (cramped || !!here));
    const label = [n.name, host, many > 1 && `${many} tabs`, n.done && 'done', n.id === tree.now && "you're on this one"];
    leaf.b.setAttribute('aria-label', label.filter(Boolean).join(', '));
  }
  // how high every leaf's words can be before they touch something: the next leaf on the same side is above or below it, and the name of the
  // branch is under the lowest one. on a phone all the branches are on one trunk, so there the other names count too
  function roomUp() {
    const high = new Map();
    for (const a of plan.leaves) {
      const own = plan.pills.find(p => p.id === a.branch);
      const names = plan.pills.filter(p => Math.abs(p.x - own.x) < 40).map(p => 2 * (Math.abs(p.y - a.cy) - 17));
      const near = plan.leaves.filter(b => b !== a && b.branch === a.branch && b.side === a.side).map(b => Math.abs(b.cy - a.cy) - 3);
      high.set(a.id, Math.min(84, ...near, ...names));
    }
    return high;
  }

  // ---- tags: the name of every branch ----
  // off: how far it's moved from where the branch is. show: how much of it there is to see
  function makeTag(b) {
    const e = button('tag', b.name, () => pickBranch(b.id, e));
    e.dataset.id = b.id;
    const tag = { e, side: 0, wide: 0 };
    const show = v => {
      const hidden = (1 - Math.min(1, v.show)) * 100;   // it unrolls from the wood
      const [left, right] = tag.side > 0 ? [0, hidden] : tag.side < 0 ? [hidden, 0] : [hidden / 2, hidden / 2];
      e.style.transform = `translate(${px(v.x + v.off)},${px(v.y)}) translateY(-50%)`;
      e.style.visibility = v.show > 0.01 ? '' : 'hidden';
      e.style.clipPath = hidden > 0.1 ? `inset(0 ${right.toFixed(1)}% 0 ${left.toFixed(1)}% round 8px)` : '';
    };
    tag.t = thing({ x: 0, y: 0, off: 0, show: 0 }, show, { stiff: 90, damp: 18 });
    return tag;
  }
  function setTags(calm) {
    for (const p of plan.pills) {
      const fresh = !tags.has(p.id);
      const branch = T.node(tree, p.id);
      if (fresh) tags.set(p.id, makeTag(branch));
      const tag = tags.get(p.id);
      write(tag, branch, p);
      const off = tag.side === 0 ? -tag.wide / 2 : tag.side > 0 ? -14 : 14 - tag.wide;
      move(tag.t, { x: p.x + at.x, y: p.y + at.y, off }, calm || fresh);
      if (!fresh || coming.has(p.id)) continue;
      if (calm) tag.t.jump({ show: 1 });
      else setTimeout(() => tag.t.go({ show: 1 }), 300);
    }
    const here = new Set(plan.pills.map(p => p.id));
    for (const [id, tag] of tags) if (!here.has(id)) {
      tags.delete(id);
      tag.e.inert = true;
      tag.t.go({ show: 0 }, { stiff: 160, damp: 25 });
      later(500, () => tag.e.remove());
    }
    keepApart(calm);
  }
  function write(tag, branch, { id, side }) {
    const room = plan.leaves.find(l => l.branch === id)?.room || 200;
    const most = side ? room + 62 * plan.size : Math.min(box.clientWidth - 40, room * 2 + 60);
    const hex = HEX[branch.color] || HEX.grey;
    tag.e.textContent = tag.e.title = branch.name;
    tag.e.style.setProperty('--c', hex);
    tag.e.style.color = inkOn(hex);
    tag.e.style.maxWidth = `${Math.round(most)}px`;
    if (!tag.e.isConnected) world.append(tag.e);
    tag.side = side;
    tag.wide = tag.e.offsetWidth;
  }
  // two names next to each other that would touch move apart
  function keepApart(calm) {
    const row = [...tags.values()].map(tag => {
      const { x, y, off } = tag.t.all;
      return { tag, left: x.to + off.to, y: y.to };
    }).sort((a, b) => a.left - b.left);
    const push = (one, by) => {
      one.left += by;
      move(one.tag.t, { off: one.tag.t.all.off.to + by }, calm);
    };
    for (let i = 1; i < row.length; i++) {
      const [a, b] = [row[i - 1], row[i]];
      const over = a.left + a.tag.wide + 8 - b.left;
      if (Math.abs(a.y - b.y) > 28 || over <= 0) continue;
      push(a, -over / 2);
      push(b, over / 2);
    }
  }

  // ---- putting it all there ----
  function arrange(quick = false) {
    const calm = first || quick || still;
    plan = measure();
    setLimbs(calm);
    setLeaves(calm);
    setTags(calm);
    shelve();
    light();
    if (plan.leaves.length) first = false;
  }
  // every branch is a list with its name on top, in the order you'd read them out
  function shelve() {
    const order = branches();
    for (const [id, list] of lists) if (!order.some(b => b.id === id)) {
      list.remove();
      lists.delete(id);
    }
    for (const b of order) {
      if (!lists.has(b.id)) lists.set(b.id, el('ul', 'branch'));
      const list = lists.get(b.id);
      const want = b.leaves.map(l => leaves.get(l.id).b);
      const tag = tags.get(b.id).e;
      list.setAttribute('aria-label', b.name);
      if (want.some((leaf, i) => list.children[i]?.firstChild !== leaf)) list.replaceChildren(...want.map(leaf => el('li', '', leaf)));
      if (tag.nextSibling !== list) world.append(tag, list);
    }
  }
  // which ones matter right now
  function light() {
    const now = leaves.has(mark.now) ? mark.now : null;
    const home = now && T.node(tree, now).in;
    world.classList.toggle('locked', !!now);
    for (const [id, { b }] of leaves) {
      b.classList.toggle('on', id === now);
      b.classList.toggle('first', id === mark.first);
      if (id === now) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    }
    for (const [id, { e }] of tags) e.classList.toggle('on', id === home);
    for (const { line, kind, branch, leaf } of limbs.values()) {
      const on = kind === 'trunk' || (leaf ? leaf === now : branch === home);
      line.classList.toggle('on', on);
      if (on && now) toTop(line);   // or the faded twigs would cut into it
    }
  }
  // moveBefore is new. unlike append, it lets a fade go on
  const toTop = line => (wood.moveBefore ? wood.moveBefore(line, null) : wood.append(line));

  // ---- the arrow keys go to the next leaf or name that way ----
  const WAYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  function middleOf(e) {
    const r = (e.querySelector('.site') || e).getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }
  // on: how far it is that way. off: how far it is to the side of that. what's mostly to the side doesn't count
  function nextOne(from, [dx, dy]) {
    const [x, y] = middleOf(from);
    const all = [...world.querySelectorAll('.leaf, .tag')].filter(e => e !== from).map(e => {
      const [a, b] = middleOf(e);
      return { e, on: (a - x) * dx + (b - y) * dy, off: Math.abs((a - x) * dy) + Math.abs((b - y) * dx) };
    });
    const cost = one => one.on + one.off * 2;
    return all.filter(one => one.on > 4 && one.off < one.on * 1.8).sort((a, b) => cost(a) - cost(b))[0]?.e;
  }
  world.onkeydown = e => {
    const from = e.target.closest?.('.leaf, .tag');
    const way = WAYS[e.key];
    if (!from || !way || e.altKey || e.ctrlKey || e.metaKey) return;
    const next = nextOne(from, way);
    if (!next) return;
    e.preventDefault();
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: still ? 'auto' : 'smooth' });
  };

  return {
    get empty() { return !leaves.size; },
    // there's more of it than fits, so it scrolls
    get over() { return !!plan && (plan.h + ROOT > box.clientHeight + 1 || plan.w > box.clientWidth + 1); },

    // now and first: see mark. quick: it's just there, and nothing moves. expect: see coming
    set(next, { now = null, first = null, quick = false, expect = [] } = {}) {
      tree = next;
      mark = { now, first };
      coming = new Set([...coming, ...expect]);
      arrange(quick);
    },
    // the window changed
    fit() { arrange(true); },
    clear() {
      for (const { line } of limbs.values()) line.remove();
      for (const { b } of leaves.values()) b.remove();
      for (const { e } of tags.values()) e.remove();
      for (const list of lists.values()) list.remove();
      for (const all of [limbs, leaves, tags, lists, coming]) all.clear();
      tree = { nodes: [] };
      mark = {};
      plan = null;
      first = true;
      world.inert = false;
    },

    leaf: id => leaves.get(id)?.b,
    tag: id => tags.get(id)?.e,
    // where a leaf's middle will be once everything has settled, in the window
    spot(id) {
      const to = leaves.get(id)?.to;
      if (!to) return null;
      const r = world.getBoundingClientRect();
      return { ...to, x: to.x + r.left, y: to.y + r.top, color: colorOf(id) };
    },
    // where the trunk comes out of the ground
    base() {
      const r = world.getBoundingClientRect();
      if (!plan) return { x: r.left + r.width / 2, y: r.bottom };
      return { x: plan.base[0] + at.x + r.left, y: plan.base[1] + at.y + ROOT + r.top };
    },
    see(id) {
      const to = leaves.get(id)?.to;
      if (to) box.scrollTo({ left: to.x - box.clientWidth / 2, top: to.y - box.clientHeight / 2, behavior: still ? 'auto' : 'smooth' });
    },

    // ---- for when tabs come flying in: the wood grows first, and a leaf is there from the moment its tab lands ----
    growTrunk() { limbs.get('trunk')?.t.go({ g: 1 }, { stiff: 46, damp: 12 }); },
    growTwig(id) { limbs.get(`t:${id}`)?.t.go({ g: 1 }, { stiff: 200, damp: 24 }); },
    // one branch, from the trunk to its last twig, in this many milliseconds. the low twigs come first.
    // gives back when each of its leaves has a twig to land on
    growBranch(id, ms) {
      const mine = [...limbs.values()].filter(x => x.branch === id);
      const twigs = mine.filter(x => x.leaf).sort((a, b) => b.t.now().p1 - a.t.now().p1);
      const part = x => {   // from when to when it grows
        if (x.kind === 'bough') return [0, 0.5];
        if (x.kind === 'stem') return [0.44, 0.84];
        const out = 0.5 + (0.34 * (twigs.indexOf(x) + 1)) / twigs.length;
        return [out - 0.04, out + 0.14];
      };
      const when = mine.map(x => ({ x, from: part(x)[0], to: part(x)[1] }));
      run(ms, t => { for (const { x, from, to } of when) x.t.jump({ g: clamp((t - from) / (to - from)) }); });
      later(ms * 0.46, () => {
        coming.delete(id);
        tags.get(id)?.t.go({ show: 1 });
      });
      return Object.fromEntries(when.filter(({ x }) => x.leaf).map(({ x, to }) => [x.leaf, ms * to]));
    },
    // the tab is here, and from now on it's this leaf
    land(id) {
      const leaf = leaves.get(id);
      coming.delete(id);
      if (!leaf) return;
      if (leaf.t.all.grown.at < 0.5) {
        leaf.t.jump({ grown: 1 });
        leaf.t.go({ said: 1 }, { stiff: 80, damp: 17 });
      }
      leaf.t.push({ y: 46, turn: Math.random() < 0.5 ? -46 : 46 });
    },
    // everybody is here. whatever didn't grow yet does it now
    full() {
      const late = [...coming];
      coming.clear();
      for (const id of late) {
        this.land(id);
        tags.get(id)?.t.go({ show: 1 });
      }
      for (const { t } of limbs.values()) if (t.all.g.to < 1) t.go({ g: 1 }, { stiff: 50, damp: 12 });
    },
    shake(id) { leaves.get(id)?.t.push({ turn: 190, y: 30 }); },
    fill(id, full = 1) { leaves.get(id)?.t.go({ full }, { stiff: 34, damp: 12 }); },

    // everything goes somewhere else at once, and the words and the names go away. for when it turns into the big tree.
    // wood: limb -> { p, w }. spots: leaf -> { x, y, turn, size }. both in the window
    become(wood, spots) {
      const r = world.getBoundingClientRect();
      const slow = { stiff: 30, damp: 9.5 };
      world.inert = true;
      for (const [key, { t }] of limbs) {
        const to = wood.get(key);
        if (to) t.go({ ...points(to.p.map((v, i) => v - (i % 2 ? r.top : r.left))), w: to.w }, slow);
      }
      for (const [id, { t }] of leaves) {
        const to = spots.get(id);
        t.go({ said: 0 }, { stiff: 160, damp: 24 });
        if (to) t.go({ x: to.x - r.left, y: to.y - r.top, turn: to.turn, size: to.size, full: 1 }, slow);
      }
      for (const { t } of tags.values()) t.go({ show: 0 }, { stiff: 120, damp: 22 });
    },
  };
}
