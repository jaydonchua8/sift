// a touch of grace: with every step done the tree turns to wood, and every leaf turns into a flower. the website, the tour and the real trees all draw it with this
const round = (n, inner, from = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${from + i * 360 / n})">${inner(i)}</g>`).join('');
// every flower is about 60 wide, with its middle at 0 0. full: the open one. tiny: for trees with so many steps that nobody could see more. bud: a closed one, sitting on the branch at 0 0 and pointing up. drop: a petal on its way down
const leafy = (d, fill, line, w = .9) => `<path d="${d}" fill="${fill}" stroke="${line}" stroke-width="${w}" stroke-linejoin="round"/>`, dot = (y, r, c, x = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`, rod = (y, c, w = 1.1) => `<path d="M0 -3V${y}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const round5 = 'M0 0C-7 -3 -15.500 -10 -14.500 -19.500C-13.500 -28 -5.500 -31 0 -29.500C5.500 -31 13.500 -28 14.500 -19.500C15.500 -10 7 -3 0 0Z';
const closed = (a, b, line, stem) => `<path d="M0 0V-10" stroke="${stem}" stroke-width="2.400" stroke-linecap="round"/><circle cy="-17" r="9.500" fill="${a}" stroke="${line}" stroke-width=".9"/><path d="M1 -26.500C-6 -22 -6 -12 1.500 -7.600A9.500 9.500 0 0 0 1 -26.500Z" fill="${b}"/><path d="M-3 -25.500C1 -21 6 -19 9.300 -18.500" fill="none" stroke="${line}" stroke-width="1" stroke-linecap="round"/><path d="M-7.500 -11.500C-6 -6.500 6 -6.500 7.500 -11.500C6.500 -4.500 -6.500 -4.500 -7.500 -11.500Z" fill="${stem}" stroke="${stem}" stroke-width="1.600" stroke-linejoin="round"/>`;
const NOTCHED = 'M0 0C-6 -3 -15.500 -13 -14 -21.500C-12.800 -28.500 -6 -32 -1.500 -30.500L0 -28.500L1.500 -30.500C6 -32 12.800 -28.500 14 -21.500C15.500 -13 6 -3 0 0Z', LONG = 'M0 0C-5 -5 -10 -13 -9 -21C-8 -28 -3.500 -33 0 -37C3.500 -33 8 -28 9 -21C10 -13 5 -5 0 0Z', THIN = 'M0 -4C-4 -9 -5.200 -25 0 -31C5.200 -25 4 -9 0 -4Z', GREEN = '#7f9f4f';
const kind = (petals, middle, small, bud, drop) => ({ full: petals + middle, tiny: petals + small, bud, drop });
export const FLOWERS = {
  cherry: kind(round(5, i => leafy(NOTCHED, ['#ffe9ef', '#ffd3e0', '#fff4f7', '#ffd9e4', '#ffe1ea'][i], '#ffb0c7')) + round(5, () => '<path d="M0 0C-4.500 -4 -4 -10 0 -16C4 -10 4.500 -4 0 0Z" fill="#ff9dbc"/>'), round(10, i => rod(i % 2 ? -11 : -15, '#c92a5e') + dot(i % 2 ? -12 : -16, 1.6, '#ff6a26'), 18) + dot(0, 3.8, '#c92a5e'), dot(0, 6, '#c92a5e'), closed('#ff9dbc', '#ffc4d6', '#f47fa5', '#c92a5e'), leafy(NOTCHED, '#ffd3e0', '#ffb0c7')),
  lily: kind(round(3, () => leafy(LONG, '#fff1f3', '#f2a9bd'), 60) + round(3, () => leafy(LONG, '#fffafa', '#f2a9bd')) + round(6, () => '<path d="M0 -3C-2.600 -11 -2.400 -20 0 -30C2.400 -20 2.600 -11 0 -3Z" fill="#ff86ab"/>' + dot(-11, .9, '#c92a5e', -4) + dot(-14, .9, '#c92a5e', 4.2) + dot(-17.5, .8, '#c92a5e', -4.4)), round(6, () => rod(-15, '#a9c46c', 1.3) + '<ellipse cy="-16.500" rx="3.200" ry="1.500" fill="#b8431a"/>', 30) + dot(0, 3.6, '#b9d27a'), dot(0, 6, '#b9d27a'), closed('#ffd9e2', '#fff1f3', '#f2a9bd', GREEN), leafy(LONG, '#fff1f3', '#f2a9bd')),
  daisy: kind(round(13, i => leafy(THIN, i % 2 ? '#ffffff' : '#f4f7ff', '#9fb0d2', .8)), dot(0, 8.6, '#ffc53a') + round(9, () => dot(-5.6, 1.1, '#e99a17')) + round(5, () => dot(-2.5, 1, '#e99a17')), dot(0, 8.6, '#ffc53a'), closed('#ffffff', '#f4f7ff', '#9fb0d2', GREEN), leafy(THIN, '#ffffff', '#9fb0d2')),
  'forget-me-not': kind(round(5, i => leafy(round5, i % 2 ? '#a9d4f5' : '#bfe1fb', '#79b4e6')), round(5, () => '<path d="M0 0C-3.500 -4 -3.200 -9 0 -11.500C3.200 -9 3.500 -4 0 0Z" fill="#fff"/>') + dot(0, 5, '#ffd34d') + dot(0, 2, '#d9801a'), dot(0, 6, '#ffd34d'), closed('#a9d4f5', '#cfe8fc', '#79b4e6', GREEN), leafy(round5, '#a9d4f5', '#79b4e6')),
  camellia: kind(round(6, i => leafy(round5, i % 2 ? '#ff6a26' : '#ff7d42', '#d94f12')) + `<g transform="scale(.66)">${round(5, i => leafy(round5, i % 2 ? '#ff9566' : '#ff8a55', '#e2601f', 1.2), 30)}</g>`, round(9, i => dot(i % 2 ? -5 : -7.4, 1.7, '#ffd34d')) + dot(0, 3, '#ffbf2e'), dot(0, 6, '#ffd34d'), closed('#ff6a26', '#ff8a55', '#d94f12', GREEN), leafy(round5, '#ff7d42', '#d94f12')),
  buttercup: kind(round(5, i => leafy(round5, i % 2 ? '#ffd84f' : '#ffe27a', '#e3ae1c')), round(12, i => rod(i % 2 ? -9 : -12, '#e09a1a', 1) + dot(i % 2 ? -10 : -13, 1.4, '#c97c0c')) + dot(0, 4.4, '#8fae4a'), dot(0, 6, '#e09a1a'), closed('#ffd84f', '#ffe99b', '#e3ae1c', GREEN), leafy(round5, '#ffd84f', '#e3ae1c')),
};
export const KINDS = Object.keys(FLOWERS);
const rnd = i => { const x = Math.sin(i * 91.7 + 4.1) * 43758.5453; return x - Math.floor(x); };

// the lines in the wood: from, to, and how far off the middle, all as parts of the branch. thin branches have none
const GRAIN = w => w >= 13 ? [[.02, .4, -.27], [.52, .93, -.25], [.1, .72, .03], [.03, .3, .3], [.42, .95, .28]] : w >= 7 ? [[.12, .55, -.22], [.3, .86, .2]] : [];
const grain = (path, long, w, [a, b, off], seed) => Array.from({ length: 9 }, (_, k) => {
  const d = long * (a + (b - a) * k / 8), p = path.getPointAtLength(d), q = path.getPointAtLength(Math.min(long, d + 1)), r = path.getPointAtLength(Math.max(0, d - 1)), t = Math.atan2(q.y - r.y, q.x - r.x), o = w * (off + Math.sin(k * 1.3 + seed) * .04);
  return `${k ? 'L' : 'M'}${(p.x - Math.sin(t) * o).toFixed(1)} ${(p.y + Math.cos(t) * o).toFixed(1)}`;
}).join('');

// limbs: the trunk and every branch as [path, how many come before it, and 'leaf' or 'fork' for what's at its end]. size: 1 is a flower as big as above.
// gives back what to draw on top of the tree, and for each leaf the moment it turns into its flower, in seconds. that moment is also in --late, on everything
export function bloom(limbs, size = 1, kind = 'cherry') {
  const wood = [], lines = [], small = [], forks = [], tips = [], late = [], many = limbs.filter(l => l[2] === 'leaf').length, { full, tiny, bud: shut } = FLOWERS[kind] || FLOWERS.cherry, open = many > 60 ? tiny : full;
  const flower = (path, f, s, when, out = 0, bud = 0) => {
    const long = path.getTotalLength(), p = path.getPointAtLength(long * f), q = path.getPointAtLength(Math.max(0, long * f - 2)), way = Math.atan2(p.y - q.y, p.x - q.x), turn = bud ? way * 180 / Math.PI + 90 + bud * 62 : rnd(when * 50) * 72;
    return `<g transform="translate(${(p.x + Math.cos(way) * out * size).toFixed(1)} ${(p.y + Math.sin(way) * out * size).toFixed(1)}) rotate(${turn.toFixed(0)}) scale(${(s * size).toFixed(2)})"><g class="fl" style="--late:${when.toFixed(2)}s">${bud ? shut : open}</g></g>`;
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
export function falling(from, words = [], most = 5, kind = 'cherry') {
  const out = []; for (const [i, [x, y]] of from.entries()) {
    const over = dx => { for (let t = 0; t <= 1; t += .04) if (words.some(([a, b, w, h]) => Math.abs(x + dx / 2 * t - a) < w + 13 && Math.abs(y + 310 * t - b) < h + 13)) return true; return false; }, dx = Array.from({ length: 10 }, (_, k) => Math.round((k % 2 ? -1 : 1) * (12 + rnd(i * 10 + k + 60) * 100))).find(d => !over(d));
    if (dx !== undefined && out.length < most) out.push(`<g transform="translate(${x} ${y}) scale(.5)"><g class="pt" style="--late:${(2.4 + out.length * 1.1).toFixed(1)}s;--dx:${dx}px">${(FLOWERS[kind] || FLOWERS.cherry).drop}</g></g>`);
  } return out.join('');
}
