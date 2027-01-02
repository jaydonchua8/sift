// A number that moves the way things do: it speeds up, gets there, and settles. Change `to` whenever you like, even halfway,
// and it bends toward the new place instead of starting over.
export function spring(at = 0, { stiff = 120, damp = 20 } = {}) {
  return {
    at, to: at, v: 0, stiff, damp,
    // moves it on by this many seconds. says true while it's still moving
    step(seconds) {
      let left = Math.min(seconds, 0.1);
      while (left > 0) {   // small steps, so a slow frame never throws it off
        const h = Math.min(left, 1 / 120);
        this.v += ((this.to - this.at) * this.stiff - this.v * this.damp) * h;
        this.at += this.v * h;
        left -= h;
      }
      if (Math.abs(this.v) < 0.005 && Math.abs(this.to - this.at) < 0.005) { this.at = this.to; this.v = 0; return false; }
      return true;
    },
    jump(x) { this.at = this.to = x; this.v = 0; return this; },
  };
}
// several numbers that belong together, like { x, y, turn }
export function springs(start, more) {
  const all = Object.fromEntries(Object.entries(start).map(([k, v]) => [k, spring(v, more)]));
  return {
    all,
    get at() { return Object.fromEntries(Object.entries(all).map(([k, s]) => [k, s.at])); },
    go(to, more = {}) { for (const k in to) if (all[k]) { all[k].to = to[k]; Object.assign(all[k], more); } },
    jump(to) { for (const k in to) all[k]?.jump(to[k]); },
    step(seconds) { let moving = false; for (const k in all) moving = all[k].step(seconds) || moving; return moving; },
  };
}
