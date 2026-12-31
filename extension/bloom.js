// a touch of grace: cherry blossoms, for a tree with every step done. the website, the tour and the real tree all draw them with this
const round = (n, inner, from = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${from + i * 360 / n})">${inner(i)}</g>`).join('');
// about 60 wide, with the middle at 0 0
const petal = c => `<path d="M0 0C-6 -3 -15.500 -13 -14 -21.500C-12.800 -28.500 -6 -32 -1.500 -30.500L0 -28.500L1.500 -30.500C6 -32 12.800 -28.500 14 -21.500C15.500 -13 6 -3 0 0Z" fill="${c}" stroke="#ffb0c7" stroke-width=".9" stroke-linejoin="round"/>`;
export const PETAL = petal('#ffd3e0');
export const BLOSSOM = round(5, i => petal(['#ffe9ef', '#ffd3e0', '#fff4f7', '#ffd9e4', '#ffe1ea'][i])) + round(5, () => '<path d="M0 0C-4.500 -4 -4 -10 0 -16C4 -10 4.500 -4 0 0Z" fill="#ff9dbc"/>') + round(10, i => `<path d="M0 -3V${i % 2 ? -11 : -15}" stroke="#c92a5e" stroke-width="1.100"/><circle cy="${i % 2 ? -12 : -16}" r="1.600" fill="#ff6a26"/>`, 18) + '<circle r="3.800" fill="#c92a5e"/>';
// a closed one, sitting on the branch at 0 0 and pointing up
export const BUD = '<path d="M0 0V-10" stroke="#c92a5e" stroke-width="2.400" stroke-linecap="round"/><circle cy="-17" r="9.500" fill="#ff9dbc"/><path d="M1 -26.500C-6 -22 -6 -12 1.500 -7.600A9.500 9.500 0 0 0 1 -26.500Z" fill="#ffc4d6"/><path d="M-3 -25.500C1 -21 6 -19 9.300 -18.500" fill="none" stroke="#f47fa5" stroke-width="1" stroke-linecap="round"/><path d="M-7.500 -11.500C-6 -6.500 6 -6.500 7.500 -11.500C6.500 -4.500 -6.500 -4.500 -7.500 -11.500Z" fill="#c92a5e" stroke="#c92a5e" stroke-width="1.600" stroke-linejoin="round"/>';
const rnd = i => { const x = Math.sin(i * 91.7 + 4.1) * 43758.5453; return x - Math.floor(x); };
// where they go: one at the foot of every leaf, a big one on every fork, and small ones and buds along the way. stems and forks are the paths they grow on.
// they open from the middle of the tree outwards, and late says when, in seconds
export function garden(stems, forks, size = 1) {
  const out = [], add = (path, f, s, late, bud = 0) => {
    const long = path.getTotalLength(), p = path.getPointAtLength(long * f), q = path.getPointAtLength(Math.max(0, long * f - 2)), way = Math.atan2(p.x - q.x, q.y - p.y) * 180 / Math.PI;
    out.push(`<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(bud ? way + bud * 62 : rnd(out.length) * 72).toFixed(0)}) scale(${(s * size).toFixed(2)})"><g class="fl" style="--late:${late.toFixed(2)}s">${bud ? BUD : BLOSSOM}</g></g>`);
  };
  stems.forEach((p, i) => i % 4 === 1 || i % 4 === 2 ? add(p, .46 + rnd(i) * .1, .56 + rnd(i + 9) * .14, .35 + rnd(i + 5) * .4) : add(p, .5 + rnd(i) * .16, .95, .15 + rnd(i + 5) * .4, i % 4 ? 1 : -1));
  forks.forEach((p, i) => add(p, 1, 1.12 + rnd(i + 30) * .12, i * .12)); stems.forEach((p, i) => add(p, 1, .84 + rnd(i + 20) * .3, .6 + rnd(i + 40) * .7)); return out.join('');
}
// a few petals let go and drift down, but only where they won't pass over a word. from: where they could start. words: each one's middle, half its width and half its height
export function falling(from, words = [], most = 5) {
  const out = []; for (const [i, [x, y]] of from.entries()) {
    const over = dx => { for (let t = 0; t <= 1; t += .04) if (words.some(([a, b, w, h]) => Math.abs(x + dx / 2 * t - a) < w + 13 && Math.abs(y + 310 * t - b) < h + 13)) return true; return false; }, dx = Array.from({ length: 10 }, (_, k) => Math.round((k % 2 ? -1 : 1) * (12 + rnd(i * 10 + k + 60) * 100))).find(d => !over(d));
    if (dx !== undefined && out.length < most) out.push(`<g transform="translate(${x} ${y}) scale(.5)"><g class="pt" style="--late:${(1.6 + out.length * 1.1).toFixed(1)}s;--dx:${dx}px">${PETAL}</g></g>`);
  } return out.join('');
}
