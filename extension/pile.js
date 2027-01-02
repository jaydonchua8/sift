// The tabs somebody has open, as a messy pile on the ground. They fall out of chrome's tab strip, turn over to show what they are,
// get looked at one by one, and then fly up into the tree.
import { thing, keep, still, wait } from './move.js';
import { el, siteIcon } from './small.js';
import { blade, draw } from './yard.js';
import { crumple, throwIn } from './toss.js';

const LONG = 190;     // how big a tab is
const TALL = 38;
const ROW = 30;       // how far apart the rows of the pile are
const MOST = 120;     // with more tabs than this you couldn't tell them apart in a pile anyway
const SMALL = 0.34;   // and they never get smaller than this
const PULL = 2900;    // gravity, in pixels per second per second

// chrome's own shape: round on top, and it spreads out where it meets the page
const SHAPE =
  'M.5 37.500C6 37.500 9 35 9 29V12C9 5.500 13.500 1 20 1H170C176.500 1 181 5.500 181 12V29C181 35 184 37.500 189.500 37.500Z';

// random, but the same every time
const noise = i => {
  const x = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

// one tab made of paper. it has three looks: nothing read yet, the real thing, and a leaf
function paperTab() {
  const e = el('div', 'slip');
  const skin = draw('svg', { viewBox: `0 0 ${LONG} ${TALL}`, class: 'skin' });
  const blank = el('span', 'blank');
  const real = el('span', 'real');
  draw('path', { d: SHAPE }, skin);
  blank.append(el('i'), el('i'));
  e.append(skin, blank, real);
  e.style.cssText = `width:${LONG}px;height:${TALL}px`;
  e.dataset.look = 'blank';
  let leaf = null;
  return {
    e,
    get leaf() {
      return leaf;
    },
    // of the grey line where the title goes
    length(part) {
      blank.lastChild.style.width = Math.round(part * 100) + '%';
    },
    tell(tab) {
      real.replaceChildren(siteIcon(tab.url), el('b', '', tab.title || tab.url));
    },
    leafy(color, url) {
      leaf?.remove();
      leaf = blade(color, url);
      e.append(leaf);
    },
    // just its icon, for the pile for later
    tiny(url) {
      leaf?.remove();
      leaf = el('span', 'tile', siteIcon(url));
      e.append(leaf);
    },
    wear(look) {
      if (e.dataset.look !== look) e.dataset.look = look;
    },
    // flip and roll: 0 is the side you see first, 180 is the other side. it changes looks at 90, when it's edge on and nobody can tell
    draw({ x, y, turn, flip = 0, roll = 0, size = 1 }) {
      const over = flip > 90 ? flip - 180 : flip;
      const around = roll > 90 ? roll - 180 : roll;
      e.style.transform =
        `translate(${(x - LONG / 2).toFixed(2)}px,${(y - TALL / 2).toFixed(2)}px) perspective(820px) rotate(${turn.toFixed(2)}deg) ` +
        `rotateX(${(-over).toFixed(2)}deg) rotateY(${around.toFixed(2)}deg) scale(${Math.max(0, size).toFixed(4)})`;
    },
  };
}

// where n tabs end up when you drop them in a heap. x is from the middle, y from the ground, and the first ones are at the bottom
function heap(n, width, height) {
  let size = 1;
  let rows = [];
  for (; size > SMALL; size -= 0.05) {
    rows = heapRows(n, Math.max(1, Math.floor((width - LONG * size) / (LONG * size * 0.74)) + 1));
    if (rows.length * ROW * size + 20 * size <= height) break;
  }
  const spots = [];
  let i = 0;
  rows.forEach((many, r) => {
    for (let k = 0; k < many; k++, i++) {
      const turn = (noise(i) - 0.5) * (r ? 25 : 9);
      const lean = (Math.abs(Math.sin((turn * Math.PI) / 180)) * LONG) / 2 + TALL / 2;
      const x = (k - (many - 1) / 2) * LONG * 0.78 + (noise(i + 400) - 0.5) * 30;
      const y = r ? 20 + r * ROW + (noise(i + 90) - 0.5) * 8 : lean;
      spots.push({ x: x * size, y: -y * size, turn });
    }
  });
  return { spots, size };
}
// how many in every row: wide at the bottom, and then fewer and fewer
function heapRows(n, most) {
  const rows = [];
  let row = Math.min(most, Math.max(1, Math.ceil(Math.sqrt(n * 2.1))));
  let left = n;
  while (left > 0) {
    const take = Math.min(row, left);
    rows.push(take);
    left -= take;
    if (left <= (row * (row - 1)) / 2) row = Math.max(1, row - 1);
  }
  return rows;
}

// ground(): { x, y }, the middle of where it lies, in the window
export function pile(box, { ground }) {
  let cards = [];
  let total = 0;   // how many tabs there really are. only the first ones get a card
  let size = 1;
  let serial = 0;
  let high = 0;    // which one is on top
  let room = { width: 900, height: 300 };
  const inBox = at => {
    const r = box.getBoundingClientRect();
    return { x: at.x - r.left, y: at.y - r.top };
  };

  function card(i) {
    const p = paperTab();
    const c = { p, i, tab: null, home: null, landed: false, gone: false };
    p.e.style.zIndex = ++high;
    p.length(0.42 + noise(i + 50) * 0.42);
    box.append(p.e);
    c.t = thing(
      { x: 0, y: -80, turn: 0, flip: 0, roll: 0, size: 1 },
      v => {
        p.wear(p.leaf && v.roll > 90 ? 'leaf' : c.tab && v.flip > 90 ? 'real' : 'blank');
        p.draw(v);
      },
      { stiff: 110, damp: 15 },
    );
    return c;
  }
  const onTop = c => {
    c.p.e.style.zIndex = ++high;
  };
  // what it is. it's showing that side already, unless it turns over
  function tell(c, tab, { turnsOver = false } = {}) {
    c.tab = tab;
    c.p.tell(tab);
    if (turnsOver) c.t.go({ flip: 180 }, { stiff: 96, damp: 14.5 });
    else c.t.jump({ flip: 180 });
  }
  function shrink(c) {
    c.gone = true;
    c.t.go({ size: 0 }, { stiff: 160, damp: 25 });
    setTimeout(() => c.p.e.remove(), still ? 0 : 400);
  }
  // everybody moves over, and the new ones fall in. calm: they're just there, and nothing falls
  async function spread(fresh, calm) {
    const spots = places(cards.length);
    cards.forEach((c, i) => {
      c.home = spots[i];
      if (c.landed) c.t.go({ ...c.home, size });
    });
    const gap = Math.min(0.045, 1.1 / Math.max(1, fresh.length));
    await Promise.all(fresh.map(async (c, i) => {
      if (calm) c.t.jump({ ...c.home, size });
      else await fall(c, i * gap);
      c.landed = true;
    }));
  }
  function add() {
    const c = card(serial++);
    cards.push(c);
    return c;
  }
  function places(n) {
    const g = inBox(ground());
    const h = heap(n, room.width, room.height);
    size = h.size;
    return h.spots.map(s => ({ x: g.x + s.x, y: g.y + s.y, turn: s.turn }));
  }
  // from the tab strip at the top, down onto the pile. it bounces a little, and the pile stops its turning
  function fall(c, late) {
    const to = c.home;
    if (still) {
      c.t.jump({ ...to, size });
      return Promise.resolve();
    }
    c.t.jump({
      x: to.x + (noise(c.i + 7) - 0.5) * 120,
      y: -60 - noise(c.i) * 60,
      turn: to.turn + (noise(c.i + 3) - 0.5) * 150,
      size,
    });
    const { x, y, turn } = c.t.all;
    let speed = 240;
    let time = -late;
    Object.assign(x, { to: to.x, stiff: 26, damp: 9 });
    Object.assign(turn, { to: to.turn, stiff: 26, damp: 9 });
    return new Promise(done =>
      keep(s => {
        time += s;
        if (time < 0) return true;
        if (c.gone) {
          done();
          return false;
        }
        speed += PULL * s;
        let at = y.at + speed * s;
        if (at >= c.home.y) {
          at = c.home.y;
          speed = speed > 260 ? -speed * 0.2 : 0;
          for (const q of [x, turn]) Object.assign(q, { stiff: 210, damp: 24 });
        }
        y.jump(at);
        x.step(s);
        turn.step(s);
        c.p.draw(c.t.now());
        if (speed || Math.abs(turn.v) > 2 || Math.abs(turn.to - turn.at) > 0.3) return true;
        c.t.go({ ...c.home, size }, { stiff: 110, damp: 15 });
        done();
        return false;
      }),
    );
  }

  return {
    box,
    get cards() {
      return cards;
    },
    get total() {
      return total;
    },
    room(width, height) {
      room = { width: Math.min(width, 1180), height };
    },
    get fits() {
      const h = heap(cards.length, room.width, room.height);
      return Math.max(0, ...h.spots.map(s => -s.y)) < room.height;
    },
    drop(c) {
      c.gone = true;
      c.t.stop();
      c.p.e.remove();
      cards = cards.filter(x => x !== c);
    },
    clear() {
      for (const c of [...cards]) this.drop(c);
    },

    // this many blank tabs. new ones fall in, and when one closes, one shrinks away
    async count(n) {
      total = n;
      const few = Math.min(n, MOST);
      cards.splice(few).forEach(shrink);
      await spread(Array.from({ length: few - cards.length }, add), false);
    },
    // exactly these tabs. new ones fall in, and the ones that closed shrink away
    async lay(tabs, calm = false) {
      const list = tabs.slice(0, MOST);
      const open = new Set(list.map(t => t.id));
      total = tabs.length;
      cards.filter(c => c.tab && !open.has(c.tab.id)).forEach(shrink);
      cards = cards.filter(c => !c.gone);
      const there = new Set(cards.map(c => c.tab?.id));
      const more = list.filter(t => !there.has(t.id));
      for (const c of cards) if (!c.tab && more.length) tell(c, more.shift(), { turnsOver: true });
      const fresh = more.map(tab => {
        const c = add();
        tell(c, tab);
        return c;
      });
      await spread(fresh, calm);
    },
    // the window changed
    fit() {
      const spots = places(cards.length);
      cards.forEach((c, i) => {
        c.home = spots[i];
        c.t.jump({ ...c.home, size });
      });
    },
    // the words above it need more room, or less: everybody slides over, and what was looked at stays straight
    settle() {
      const spots = places(cards.length);
      cards.forEach((c, i) => {
        c.home = { ...spots[i], turn: c.seen ? c.home.turn : spots[i].turn };
        if (c.landed) c.t.go({ ...c.home, size }, { stiff: 90, damp: 17 });   // the ones in the air find out when they land
      });
    },

    // ---- they turn over, one after the other, starting near the button you pressed ----
    async reveal(tabs, from) {
      const list = tabs.slice(0, MOST);
      if (total !== tabs.length) await this.count(tabs.length);
      cards.forEach((c, i) => {   // they know what they are now, and then they show it
        c.tab = list[i];
        c.p.tell(c.tab);
      });
      const start = inBox(from);
      const far = c => Math.hypot(c.home.x - start.x, (c.home.y - start.y) * 1.3);
      const order = [...cards].sort((a, b) => far(a) - far(b));
      const gap = Math.min(70, 1500 / order.length);
      await Promise.all(
        order.map(async (c, k) => {
          if (still) return c.t.jump({ flip: 180 });
          await wait(k * gap);
          onTop(c);
          c.t.go({ flip: 180 }, { stiff: 96, damp: 14.5 });
          c.t.push({ y: -640, size: 1.8, turn: (noise(k) - 0.5) * 40 });
          return wait(620);
        }),
      );
    },
    // it looks at this one: the tab gets up for a moment, and lies down straighter than it was. gives back where that is, in the window
    look(i) {
      const c = cards[i];
      if (!c) return null;
      const r = box.getBoundingClientRect();
      c.home.turn *= 0.12;
      c.seen = true;
      c.p.e.classList.add('seen');
      c.t.go({ turn: c.home.turn }, { stiff: 150, damp: 12 });
      c.t.push({ y: -210, turn: (i % 2 ? 1 : -1) * 90 });
      return { x: c.home.x + r.left, y: c.home.y + r.top };
    },
    // nobody is looking any more
    rest() {
      for (const c of cards) {
        c.seen = false;
        c.p.e.classList.remove('seen');
      }
    },
    wiggle(i) {
      cards[i]?.t.push({ turn: (i % 2 ? 1 : -1) * 70, y: -60 });
    },

    // ---- and off they go ----
    // the whole pile comes up off the ground first, the way you'd breathe in
    lift() {
      const g = inBox(ground());
      cards.forEach((c, i) =>
        c.t.go(
          {
            x: c.home.x + (c.home.x - g.x) * 0.1,
            y: c.home.y - 46 - noise(i) * 34,
            turn: c.home.turn * 0.6 + (noise(i + 9) - 0.5) * 14,
          },
          { stiff: 42, damp: 9 },
        ),
      );
    },
    // one tab turns over in the air and is a leaf when it gets there. to: { x, y, turn, size, color } in the window
    async toLeaf(c, to, land) {
      const at = inBox(to);
      onTop(c);
      c.p.leafy(to.color, c.tab.url);
      c.p.leaf.set({ turn: to.turn, size: 1 });
      if (!still) {
        c.t.go({ turn: 0, roll: 180, size: to.size }, { stiff: 62, damp: 13 });
        c.t.go(at, { stiff: 50, damp: 11.5 });
        c.t.push({ y: -520, x: (at.x - c.home.x) * 0.3 });
        await until(() => near(c, at) < 9 && c.t.all.roll.at > 150, 1600);
      }
      land?.();
      this.drop(c);
    },
    // one tab goes on the pile for later. it turns over too, and then it's only its icon
    async toPile(c, to, land) {
      const at = inBox(to);
      onTop(c);
      c.p.tiny(c.tab.url);
      if (!still) {
        c.t.go({ roll: 180, turn: to.turn, size: 1 }, { stiff: 70, damp: 14 });
        c.t.go(at, { stiff: 52, damp: 12.5 });
        c.t.push({ y: -360 });
        await until(() => near(c, at) < 3 && c.t.all.roll.at > 170, 1700);
      }
      land?.();
      this.drop(c);
    },
    async toCan(c, can) {
      onTop(c);
      if (still) return this.drop(c);
      c.t.stop();
      const made = await crumple(c.p.e, { color: 'grey', size: 40, ms: 300 });
      this.drop(c);
      await throwIn(made, can, 'grey');
    },
  };
}

// a leaf is done: its tabs come off the tree, land on top of each other, crumple into one ball and go in the can.
// at: where the leaf is, { x, y, turn, size, color } in the window
export async function throwAway(box, tabs, at, can) {
  const r = box.getBoundingClientRect();
  const x = at.x - r.left;
  const y = at.y - r.top;
  const toward = Math.sign(r.width / 2 - x) || 1;
  const few = tabs.slice(0, 3);
  const papers = few.map((tab, i) => {
    const p = paperTab();
    p.tell(tab);
    p.leafy(at.color, tab.url);
    p.leaf.set({ turn: at.turn, size: 1 });
    p.e.style.zIndex = 900 - i;
    box.append(p.e);
    const t = thing(
      { x, y, turn: 0, roll: 180, size: at.size },
      v => {
        p.wear(v.roll > 90 ? 'leaf' : 'real');
        p.draw(v);
      },
      { stiff: 82, damp: 14 },
    );
    return { p, t, i };
  });
  for (const { t, i } of papers) {
    t.go({ x: x + toward * (92 + i * 7), y: y - 24 - i * 9, roll: 0, size: 1.06, turn: toward * (i * 5 - 3) });
    t.push({ y: -260 });
  }
  await wait(520 + few.length * 60);
  for (const { t } of papers) t.stop();
  const [top, ...under] = papers;
  const made = crumple(top.p.e, { color: at.color, size: 46, ms: 380 });
  for (const { p, t } of under) {
    t.go({ ...top.t.now(), size: 0.1 }, { stiff: 160, damp: 24 });
    setTimeout(() => p.e.remove(), 300);
  }
  const ball = await made;
  top.p.e.remove();
  await throwIn(ball, can, at.color);
}

const near = (c, at) => Math.hypot(c.t.all.x.at - at.x, c.t.all.y.at - at.y);
// waits until it's true, looking once a frame, but never longer than this
function until(test, most) {
  let left = most / 1000;
  return new Promise(done =>
    keep(s => {
      left -= s;
      if (left > 0 && !test()) return true;
      done();
      return false;
    }),
  );
}
