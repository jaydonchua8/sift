// One clock for everything that moves on the new tab page. Whatever is moving gets a turn every frame, and when nothing is, it stops.
import { spring } from './spring.js';

export const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const wait = ms => new Promise(r => setTimeout(r, ms));

const moving = new Set();
let frame = 0;
let last = 0;
function tick(now) {
  const seconds = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  for (const step of [...moving]) if (step(seconds) === false) moving.delete(step);
  frame = moving.size ? requestAnimationFrame(tick) : 0;
}
// step gets the seconds since the last frame, until it says false
export function keep(step) {
  moving.add(step);
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  return () => moving.delete(step);
}

// draws from 0 to 1 over this many milliseconds. the promise is for when it's there
export function run(ms, draw, shape = t => t, late = 0) {
  if (still || document.hidden || ms <= 0) {   // nobody would see it
    draw(1);
    return Promise.resolve();
  }
  let t = -late / ms;
  draw(0);
  return new Promise(done =>
    keep(s => {
      t = Math.min(1, t + (s * 1000) / ms);
      if (t > 0) draw(shape(t));
      if (t < 1) return true;
      done();
      return false;
    }),
  );
}
export const out = t => 1 - (1 - t) ** 3;
export const both = t => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
export const mix = (a, b, t) => a + (b - a) * t;

// something with a place on the page: a few springs that belong together, and how to draw them. it only costs anything while it moves.
// go: it moves there. jump: it's just there. how: { stiff, damp }, for this trip and the ones after it
export function thing(start, draw, { stiff = 120, damp = 20 } = {}) {
  const all = Object.fromEntries(Object.entries(start).map(([k, v]) => [k, spring(v, { stiff, damp })]));
  let on = null;
  const now = () => Object.fromEntries(Object.entries(all).map(([k, s]) => [k, s.at]));
  const step = seconds => {
    let more = false;
    for (const k in all) more = all[k].step(seconds) || more;
    draw(now());
    if (!more) on = null;
    return more;
  };
  const wake = () => {
    on ??= keep(step);
  };
  draw(now());
  return {
    all,
    now,
    go(to, how) {
      if (still) return this.jump(to);
      for (const k in to) {
        all[k].to = to[k];
        if (how) Object.assign(all[k], how);
      }
      wake();
      return this;
    },
    jump(to) {
      for (const k in to) all[k].jump(to[k]);
      draw(now());
      return this;
    },
    // a shove: it gets faster, and the springs bring it home
    push(v) {
      if (still) return this;
      for (const k in v) all[k].v += v[k];
      wake();
      return this;
    },
    get moving() {
      return !!on;
    },
    stop() {
      on?.();
      on = null;
    },
  };
}
