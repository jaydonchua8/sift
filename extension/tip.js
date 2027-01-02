// A few words with an arrow, for the walk on somebody's own tree. It points at something, and it never covers it.
import { thing, still } from './move.js';
import { el, button } from './small.js';
import { around, beside, boxOf } from './beside.js';
import { opened } from './card.js';

const ROOM = { air: 18, edge: 24, slide: 0.45 };   // with more than this the arrow wouldn't reach any more
const BUSY = '.leaf, .tag, .card, #say > *, #later, #trash, #note.on';   // what it shouldn't cover

export function makeTip() {
  const text = el('p');
  const bar = el('div', 'bar');
  const box = el('div', 'tip', el('i'), text, bar);   // the i is its arrow
  let about = null;       // what it points at
  let over = () => {};    // ends the walk
  let timer = 0;
  const off = new AbortController();
  box.onkeydown = e => { if (e.key === 'Escape') over(); };
  addEventListener('pointerdown', e => {   // they pressed something themselves, so they don't need this any more
    if (!box.contains(e.target) && !opened()?.box.contains(e.target)) over();
  }, { capture: true, signal: off.signal });
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'a short walk');
  document.body.append(box);
  const t = thing(
    { x: 0, y: 0, seen: 0 },
    v => {
      box.style.transform = `translate(${v.x.toFixed(1)}px,${v.y.toFixed(1)}px)`;
      box.style.opacity = Math.max(0, Math.min(1, v.seen)).toFixed(3);
    },
    { stiff: 110, damp: 18 },
  );
  function place(now) {
    const { box: card, by } = opened() || {};
    if (!about.isConnected || (card && by !== about && !card.contains(about))) return over();
    const a = about.getBoundingClientRect();
    const w = box.offsetWidth;
    const h = box.offsetHeight;
    const busy = [...document.querySelectorAll(BUSY)]
      .filter(e => e !== about && !e.contains(about) && (e === card || !card?.contains(e)) && e.getClientRects().length)
      .map(e => ({ box: boxOf(e) }));
    const next = card?.contains(about) ? around(a, card.getBoundingClientRect()) : a;
    const { side, x, y } = beside(next, w, h, busy, ROOM);
    const along = side === 'left' || side === 'right' ? [(a.top + a.bottom) / 2 - y, h] : [(a.left + a.right) / 2 - x, w];
    box.dataset.side = side;
    box.style.setProperty('--at', `${Math.max(22, Math.min(along[1] - 22, along[0]))}px`);   // where the arrow is
    if (now) t.jump({ x, y });
    else t.go({ x, y });
  }

  return {
    // n of all: which one this is. next: goes on, skip: ends it
    show(e, words, { n, all, next, skip }) {
      const fresh = !about;
      const last = n === all;
      about?.classList.remove('shown');
      about = e;
      over = skip;
      e.classList.add('shown');
      text.textContent = words;
      const go = last ? button('link', 'not now', next) : button('btn', 'next', next);   // the last one is about a button, so that's the one to press
      bar.replaceChildren(go, ...(last ? [] : [button('link', 'skip', skip)]), el('span', '', `${n} of ${all}`));
      place(fresh);
      t.go({ seen: 1 });
      clearInterval(timer);
      timer = setInterval(place, 300);   // the tree can still be moving
      if (!last) go.focus({ preventScroll: true });
    },
    remove() {
      off.abort();
      clearInterval(timer);
      about?.classList.remove('shown');
      about = null;
      box.inert = true;
      t.go({ seen: 0 });
      setTimeout(() => box.remove(), still ? 0 : 300);
    },
  };
}
