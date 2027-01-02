// The small card that opens next to something you press: a leaf, a branch, the pile for later, the trash can. One at a time.
// It grows out of what you pressed, and goes back into it.
import { beside, boxOf } from './beside.js';
import { thing, still } from './move.js';
import { el } from './small.js';

const ROOM = { air: 12, edge: 12, slide: 0.9 };
const BUSY = '.leaf, .tag, #say > *, #fresh, #later, #trash, #bar > *';   // what it shouldn't cover
let open = null;

// by: the thing it belongs to. name: for people who can't see it. inside: what's in it
export function card(by, name, inside, { cls = '' } = {}) {
  const same = open?.by === by;
  close(false);
  if (same) {
    by.focus({ preventScroll: true });
    return null;
  }
  const box = el('div', `card ${cls}`.trim(), ...inside);
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', name);
  box.tabIndex = -1;
  document.body.append(box);

  const off = new AbortController();
  const on = (type, then, to = window) => to.addEventListener(type, then, { capture: true, signal: off.signal });
  const outside = e => e && !box.contains(e) && !by.contains(e) && !e.closest?.('.tip');
  on('pointerdown', e => { if (outside(e.target)) close(false); });
  on('focusout', e => { if (outside(e.relatedTarget)) close(false); }, box);
  on('resize', () => place(box, by));
  on('keydown', e => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    close();
  });
  by.setAttribute('aria-expanded', 'true');
  // grown: 0 is when it's still in what you pressed, 1 is the whole card
  const size = thing({ grown: 0 }, ({ grown }) => {
    box.style.opacity = Math.max(0, Math.min(1, grown * 2.2));
    box.style.scale = (0.1 + 0.9 * grown).toFixed(4);
  });
  open = { by, box, off, size, at: place(box, by) };
  size.go({ grown: 1 }, { stiff: 190, damp: 23 });
  (box.querySelector('[data-first]') || box.querySelector('button, input, a') || box).focus({ preventScroll: true });
  return box;
}

// where there's the most room for it. gives back { side, x, y }
function place(box, by) {
  const there = [...document.querySelectorAll(BUSY)].filter(e => e !== by && e.getClientRects().length);
  const busy = there.map(e => ({ box: boxOf(e), worth: e.closest('#bar') ? 5 : e.closest('#say') ? 2 : 1 }));
  return put(box, by, beside(boxOf(by), box.offsetWidth, box.offsetHeight, busy, ROOM));
}
function put(box, by, at) {
  const from = (by.querySelector('.site, .can, .heap') || by).getBoundingClientRect();
  box.style.left = `${at.x}px`;
  box.style.top = `${at.y}px`;
  box.style.transformOrigin = `${from.left + from.width / 2 - at.x}px ${from.top + from.height / 2 - at.y}px`;
  return at;
}
// something in it changed, so it's higher or lower now. it stays on the side it's on
export function fit() {
  if (!open) return;
  const { box, by, at } = open;
  const high = box.offsetHeight;
  const y = at.side === 'over' ? boxOf(by).top - ROOM.air - high : at.y;
  open.at = put(box, by, { ...at, y: Math.max(ROOM.edge, Math.min(innerHeight - ROOM.edge - high, y)) });
}

// back: whoever used the keyboard goes back to what it belongs to
export function close(back = true) {
  if (!open) return;
  const { by, box, off, size } = open;
  const had = box.contains(document.activeElement);
  open = null;
  off.abort();
  by.removeAttribute('aria-expanded');
  box.inert = true;
  if (back && had) by.focus({ preventScroll: true });
  size.go({ grown: 0 }, { stiff: 300, damp: 34 });
  setTimeout(() => box.remove(), still ? 0 : 260);
}
export const opened = () => open;
