// What's on the ground: the pile for later on the left, and the trash can on the right.
import { thing, still } from './move.js';
import { $, el, siteIcon } from './small.js';
import { trashCan, fillCan } from './toss.js';

const AWAY = 260;   // how far off the page they wait
const TILE = 30;    // how much room a small tab takes on the pile
const MOST = 15;    // how many of them you can see
const FEW = 3;      // and how many when there isn't much room, see pack

// where small tabs go on a pile of n: a wide row at the bottom, and a shorter one on top of it. x from its middle, y from the ground
function heap(n, flat = false) {
  if (flat) return Array.from({ length: n }, (_, k) => ({ x: (k - (n - 1) / 2) * TILE, y: -TILE / 2, turn: 0 }));
  let row = 1;
  while ((row * (row + 1)) / 2 < n) row++;
  const spots = [];
  for (let y = 0; spots.length < n; y++, row--) {
    for (let k = 0; k < row; k++) {
      const turn = (((spots.length * 37) % 13) - 6) * 1.1;   // a bit messy, but the same every time
      spots.push({ x: (k - (row - 1) / 2) * TILE, y: -(y + 0.5) * (TILE - 2), turn });
    }
  }
  return spots;
}

// a thing on the ground. it comes in from its side, and goes back out there. side: -1 is the left one
function prop(button, side) {
  const show = ({ x }) => { button.style.translate = `${x.toFixed(1)}px 0`; };
  const t = thing({ x: side * AWAY }, show, { stiff: 60, damp: 13 });
  let here = false;
  return {
    get off() { return t.now().x; },   // how far it still is from its place
    show(yes, calm) {
      if (yes === here) return;
      here = yes;
      button.inert = !yes;
      if (yes) button.hidden = false;
      const x = yes ? 0 : side * AWAY;
      if (calm) t.jump({ x });
      else t.go({ x });
      const hide = () => { if (!here) button.hidden = true; };
      if (!yes) setTimeout(hide, still || calm ? 0 : 500);
    },
  };
}

export function makeGround() {
  const line = $('#ground');
  const pile = $('#later');
  const trash = $('#trash');
  const heaped = pile.querySelector('.heap');
  const can = trashCan();
  trash.prepend(can);
  const later = prop(pile, -1);
  const bin = prop(trash, 1);
  let packed = false;
  let now = [[], 0];   // what's on the pile, see later
  const most = () => (packed ? FEW : MOST);
  const spotsFor = n => heap(Math.min(n, most()), packed);

  return {
    can,
    // where the line is, and the middle of the page on it, in the window
    middle() {
      const r = line.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + 1, width: r.width };
    },
    show(what, calm = false) {
      if ('later' in what) later.show(what.later, calm);
      if ('can' in what) bin.show(what.can, calm);
    },

    // when the tree needs the whole page, they get smaller and go under the line, next to their words
    pack(yes) {
      if (yes === packed) return;
      packed = yes;
      line.classList.toggle('packed', yes);
      this.later(...now);
    },
    // what's on the pile. of: how many there are going to be, when more are still on their way
    later(list, of = list.length) {
      now = [list, of];
      const shown = list.slice(0, most());
      const spots = spotsFor(of);
      const sig = [packed, of, ...shown.map(t => t.url)].join(' ');
      pile.querySelector('.label').textContent = of ? `for later, ${of}` : 'for later';
      pile.setAttribute('aria-label', of ? `for later, ${of} tab${of === 1 ? '' : 's'}` : 'for later');
      if (heaped.dataset.sig === sig) return;
      heaped.dataset.sig = sig;
      heaped.replaceChildren(...shown.map((tab, i) => tile(tab, spots[i])));
      const wide = Math.max(0, ...spots.map(s => s.x)) * 2 + TILE;
      const high = Math.max(0, ...spots.map(s => -s.y)) + TILE / 2;
      heaped.style.width = `${packed ? wide : Math.max(70, wide)}px`;
      heaped.style.height = `${high}px`;
    },
    // where number i of n lands on it, in the window
    spot(i, n) {
      const r = heaped.getBoundingClientRect();
      const s = spotsFor(n)[Math.min(i, most() - 1)];
      return { x: r.left + r.width / 2 - later.off + s.x, y: r.bottom + s.y, turn: s.turn };
    },

    // trash: what's in the can. words: what it says under it right after a sort
    closed(list, words) {
      const many = list.reduce((n, x) => n + (x.tabs?.length || 1), 0);
      trash.querySelector('.label').textContent = words || (many ? `closed tabs, ${many}` : 'closed tabs');
    },
    fill(list) {
      fillCan(can, list.map(x => x.color));
    },
  };
}

// a tab, so small that only its icon is left
function tile(tab, { x, y, turn }) {
  const e = el('span', 'tile', siteIcon(tab.url));
  e.style.transform = `translate(${x}px,${y}px) rotate(${turn}deg)`;
  return e;
}
