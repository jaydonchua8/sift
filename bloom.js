// a touch of grace: with every step done the tree turns to wood, and every leaf turns into a cherry blossom. the website, the tour and the real tree all draw it with this
const round = (n, inner, from = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${from + i * 360 / n})">${inner(i)}</g>`).join('');
// a flower is about 60 wide, with its middle at 0 0
const petal = c => `<path d="M0 0C-6 -3 -15.500 -13 -14 -21.500C-12.800 -28.500 -6 -32 -1.500 -30.500L0 -28.500L1.500 -30.500C6 -32 12.800 -28.500 14 -21.500C15.500 -13 6 -3 0 0Z" fill="${c}" stroke="#ffb0c7" stroke-width=".9" stroke-linejoin="round"/>`;
export const PETAL = petal('#ffd3e0');
const petals = round(5, i => petal(['#ffe9ef', '#ffd3e0', '#fff4f7', '#ffd9e4', '#ffe1ea'][i])) + round(5, () => '<path d="M0 0C-4.500 -4 -4 -10 0 -16C4 -10 4.500 -4 0 0Z" fill="#ff9dbc"/>');
export const BLOSSOM = petals + round(10, i => `<path d="M0 -3V${i % 2 ? -11 : -15}" stroke="#c92a5e" stroke-width="1.100"/><circle cy="${i % 2 ? -12 : -16}" r="1.600" fill="#ff6a26"/>`, 18) + '<circle r="3.800" fill="#c92a5e"/>';
const TINY = petals + '<circle r="6" fill="#c92a5e"/>';   // for trees with so many steps that nobody could see more
// a closed one, sitting on the branch at 0 0 and pointing up
export const BUD = '<path d="M0 0V-10" stroke="#c92a5e" stroke-width="2.400" stroke-linecap="round"/><circle cy="-17" r="9.500" fill="#ff9dbc"/><path d="M1 -26.500C-6 -22 -6 -12 1.500 -7.600A9.500 9.500 0 0 0 1 -26.500Z" fill="#ffc4d6"/><path d="M-3 -25.500C1 -21 6 -19 9.300 -18.500" fill="none" stroke="#f47fa5" stroke-width="1" stroke-linecap="round"/><path d="M-7.500 -11.500C-6 -6.500 6 -6.500 7.500 -11.500C6.500 -4.500 -6.500 -4.500 -7.500 -11.500Z" fill="#c92a5e" stroke="#c92a5e" stroke-width="1.600" stroke-linejoin="round"/>';
const rnd = i => { const x = Math.sin(i * 91.7 + 4.1) * 43758.5453; return x - Math.floor(x); };

// the lines in the wood: from, to, and how far off the middle, all as parts of the branch. thin branches have none
const GRAIN = w => w >= 13 ? [[.02, .4, -.27], [.52, .93, -.25], [.1, .72, .03], [.03, .3, .3], [.42, .95, .28]] : w >= 7 ? [[.12, .55, -.22], [.3, .86, .2]] : [];
const grain = (path, long, w, [a, b, off], seed) => Array.from({ length: 9 }, (_, k) => {
  const d = long * (a + (b - a) * k / 8), p = path.getPointAtLength(d), q = path.getPointAtLength(Math.min(long, d + 1)), r = path.getPointAtLength(Math.max(0, d - 1)), t = Math.atan2(q.y - r.y, q.x - r.x), o = w * (off + Math.sin(k * 1.3 + seed) * .04);
  return `${k ? 'L' : 'M'}${(p.x - Math.sin(t) * o).toFixed(1)} ${(p.y + Math.cos(t) * o).toFixed(1)}`;
}).join('');

// limbs: the trunk and every branch as [path, how many come before it, and 'leaf' or 'fork' for what's at its end]. size: 1 is a flower as big as above.
// gives back what to draw on top of the tree, and for each leaf the moment it turns into its flower, in seconds. that moment is also in --late, on everything
export function cherry(limbs, size = 1) {
  const wood = [], lines = [], small = [], forks = [], tips = [], late = [], many = limbs.filter(l => l[2] === 'leaf').length, full = many > 60 ? TINY : BLOSSOM;
  const flower = (path, f, s, when, out = 0, bud = 0) => {
    const long = path.getTotalLength(), p = path.getPointAtLength(long * f), q = path.getPointAtLength(Math.max(0, long * f - 2)), way = Math.atan2(p.y - q.y, p.x - q.x), turn = bud ? way * 180 / Math.PI + 90 + bud * 62 : rnd(when * 50) * 72;
    return `<g transform="translate(${(p.x + Math.cos(way) * out * size).toFixed(1)} ${(p.y + Math.sin(way) * out * size).toFixed(1)}) rotate(${turn.toFixed(0)}) scale(${(s * size).toFixed(2)})"><g class="fl" style="--late:${when.toFixed(2)}s">${bud ? BUD : full}</g></g>`;
  };
  limbs.forEach(([path, level, end], n) => {
    const w = +path.getAttribute('stroke-width'), start = Math.min(level, 5) * .42, long = path.getTotalLength(), i = late.length;
    wood.push(`<path class="bk" d="${path.getAttribute('d')}" stroke-width="${(w * 1.06 + 1).toFixed(1)}" pathLength="1" style="--late:${start.toFixed(2)}s"/>`);
    for (const [k, g] of GRAIN(w).entries()) lines.push(`<path class="gr" d="${grain(path, long, w, g, n * 3 + k)}" stroke-width="${Math.min(2, w * .13).toFixed(1)}" style="--late:${start.toFixed(2)}s"/>`);
    if (end === 'fork') forks.push(flower(path, 1, 1.12 + rnd(n + 30) * .12, start + .42 + forks.length % 5 * .08));
    if (end !== 'leaf') return;
    late.push(start + .42 + rnd(i + 40) * .7); tips.push(flower(path, 1, 1.28 + rnd(i + 20) * .3, late[i], 20));
    if (i % Math.ceil(many / 48) === 0) small.push(i % 4 === 1 || i % 4 === 2 ? flower(path, .46 + rnd(i) * .1, .56 + rnd(i + 9) * .14, start + .36 + rnd(i + 5) * .4) : flower(path, .5 + rnd(i) * .16, .95, start + .3 + rnd(i + 5) * .4, 0, i % 4 ? 1 : -1));
  });
  return { html: [wood, lines, small, forks, tips].flat().join(''), late };
}

// a few petals let go and drift down, but only where they won't pass over a word. from: where they could start. words: each one's middle, half its width and half its height
export function falling(from, words = [], most = 5) {
  const out = []; for (const [i, [x, y]] of from.entries()) {
    const over = dx => { for (let t = 0; t <= 1; t += .04) if (words.some(([a, b, w, h]) => Math.abs(x + dx / 2 * t - a) < w + 13 && Math.abs(y + 310 * t - b) < h + 13)) return true; return false; }, dx = Array.from({ length: 10 }, (_, k) => Math.round((k % 2 ? -1 : 1) * (12 + rnd(i * 10 + k + 60) * 100))).find(d => !over(d));
    if (dx !== undefined && out.length < most) out.push(`<g transform="translate(${x} ${y}) scale(.5)"><g class="pt" style="--late:${(2.4 + out.length * 1.1).toFixed(1)}s;--dx:${dx}px">${PETAL}</g></g>`);
  } return out.join('');
}
