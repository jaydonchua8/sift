// The best place for something small that belongs to something on the page, like a card to its leaf, or a hint to what it's about:
// right next to it, never on top of it, and over as little as possible of everything else.

// the box around two boxes
export const around = (a, b) => ({
  left: Math.min(a.left, b.left),
  right: Math.max(a.right, b.right),
  top: Math.min(a.top, b.top),
  bottom: Math.max(a.bottom, b.bottom),
});
// where something is in the window. a leaf has room for long words, but only the words that are there count
export function boxOf(e) {
  if (!e.matches('.leaf')) return e.getBoundingClientRect();
  const words = e.querySelector('.words');
  const text = document.createRange();
  text.selectNodeContents(words);
  const room = words.getBoundingClientRect();
  const { left, right, top, bottom } = text.getBoundingClientRect();
  const said = { left: Math.max(left, room.left), right: Math.min(right, room.right), top, bottom };
  return around(said, e.querySelector('.edge').getBoundingClientRect());
}
// how much of one is on top of the other, in square pixels
function shared(a, b) {
  const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const high = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return Math.max(0, wide) * Math.max(0, high);
}

// next: the box it goes next to. w, h: how big it is. busy: [{ box, worth }], what it shouldn't cover, and how bad that would be.
// air: how far it stays from `next`. edge: and from the edge of the window. slide: how far it may move along a side, as a part of its own size
// -> { side: 'under' | 'over' | 'right' | 'left', x, y }
export function beside(next, w, h, busy, { air, edge, slide }) {
  const keep = (v, most) => Math.max(edge, Math.min(most - edge, v));
  const fits = (from, long, most) => from >= edge - 1 && from + long <= most - edge + 1;
  const x0 = (next.left + next.right - w) / 2;
  const y0 = (next.top + next.bottom - h) / 2;
  const all = [];
  for (let k = -8; k <= 8; k++) {
    const x = keep(x0 + (k / 8) * slide * w, innerWidth - w);
    const y = keep(y0 + (k / 8) * slide * h, innerHeight - h);
    const off = Math.abs(k);
    all.push({ side: 'under', x, y: next.bottom + air, off }, { side: 'over', x, y: next.top - air - h, off });
    all.push({ side: 'right', x: next.right + air, y, off }, { side: 'left', x: next.left - air - w, y, off });
  }
  const cost = ({ x, y, off }) => {
    const mine = { left: x - 6, top: y - 6, right: x + w + 6, bottom: y + h + 6 };
    return busy.reduce((sum, { box, worth = 1 }) => sum + shared(box, mine) * worth, off * 20);   // the straighter the better
  };
  const good = all.filter(p => fits(p.x, w, innerWidth) && fits(p.y, h, innerHeight)).map(p => ({ ...p, cost: cost(p) }));
  const { side, x, y } = good.sort((a, b) => a.cost - b.cost)[0]
    || { side: 'under', x: keep(x0, innerWidth - w), y: keep(next.bottom + air, innerHeight - h) };   // a tiny window
  return { side, x, y };
}
