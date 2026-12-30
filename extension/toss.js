// The toss: a finished card crosses off its tabs, crumples into a ball and drops in the trash can.
// The popup and the board both use it. The page needs a #can with a #balls inside, and .card, .in and .rows styles.
export const $ = q => document.querySelector(q), s = n => n === 1 ? '' : 's';
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
export const icon = url => { const i = new Image(16, 16); i.alt = ''; i.src = chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`); return i; };   // from chrome's own cache, no network
export const HEX = { grey: '#5f6368', blue: '#1a73e8', red: '#d93025', yellow: '#946200', green: '#188038', pink: '#c2177a', purple: '#8430ce', cyan: '#007b83', orange: '#b25e00' };
export const BALL = `<svg viewBox="0 0 40 40"><path d="M18 3l6-.6 3.2 3 5.6 1.3 2 5.8 3.4 4.8-2.6 6 .8 5.6-6.2 3.2-3.6 4.9-6.2-2.2-6.6 1.7-3.4-5.1-5.7-2.9 1-6.4L2.6 17l4-4.6.5-5.5 6-.4z" fill="#fff"/><path d="M24 2.4l3.2 3 5.6 1.3-4.6 5.1-6-2.6z" fill="var(--c)"/><path d="M36.8 28.1l-6.2 3.2-3.6 4.9-3-7.4 6.4-4.6z" fill="#c9c9c9"/><path d="M5.7 22.1l6.5 1.6 1.6 7.4-2.4 0-5.7-2.9z" fill="#d9d9d9"/><path d="M34.8 12.5l3.4 4.8-2.6 6-6-3.6z" fill="#e4e4e4"/><path d="M7.1 6.9l6-.4 3.4 6.7-6.6 1.8-3.3-2.6z" fill="#ebebeb"/><path d="M16.5 13.2l5.2 3.6-1.6 5.4M29.6 19.7l-5.4-1.2M12.2 23.7l5.4 1.4 1.2 6.2M24 28.8l-2.6-3.4M9.9 15l2.6 4.2" fill="none" stroke="#8d8d8d" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 3l6-.6 3.2 3 5.6 1.3 2 5.8 3.4 4.8-2.6 6 .8 5.6-6.2 3.2-3.6 4.9-6.2-2.2-6.6 1.7-3.4-5.1-5.7-2.9 1-6.4L2.6 17l4-4.6.5-5.5 6-.4z" fill="none" stroke="#222" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
export const REST = [[.35, .81], [.65, .82], [.44, .57], [.68, .56], [.36, .36], [.62, .33]];   // where balls settle in the can
export const still = matchMedia('(prefers-reduced-motion:reduce)').matches, wait = ms => new Promise(r => setTimeout(r, ms));

// the arrow on a group. fold: the button that shows or hides its tabs
export const fold = (n, open, label) => { const b = el('button', 'fold', n); b.type = 'button'; b.setAttribute('aria-expanded', open); b.setAttribute('aria-label', label); b.title = label; b.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2.500 4.500 3.500 3.500 3.500-3.500"/></svg>'); return b; };

// cross the tabs off, crumple the card into a ball, toss it in the can
export async function perform(li, g, shown, step, crossed) {
  const rows = el('ol', 'rows'); shown.forEach((t, i) => { const r = el('li'); r.append(icon(t.url), el('u', '', t.title)); r.style.setProperty('--d', `${Math.round(i * step)}ms`); rows.append(r); });
  if (g.tabs.length > shown.length) rows.append(el('li', '', `and ${g.tabs.length - shown.length} more`));
  li.firstChild.append(rows); li.scrollIntoView({ block: 'nearest' }); rows.offsetHeight; for (const r of rows.children) r.classList.add('x');
  rows.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 140 });
  await wait(crossed);
  const box = li.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2, N = 16, edge = [], mid = [], end = [];
  for (let i = 0; i < N; i++) {
    const side = i >> 2, k = (i % 4) / 4, [px, py] = [[k, 0], [1, k], [1 - k, 1], [0, 1 - k]][side], a = Math.atan2(py - .5, px - .5), wob = [.5, .86, .62, .95, .55, .8][i % 6], r = 22 + (i % 2) * 4;
    edge.push(`${px * 100}% ${py * 100}%`); mid.push(`${50 + (px - .5) * 100 * wob}% ${50 + (py - .5) * 100 * wob}%`); end.push(`calc(50% + ${(Math.cos(a) * r).toFixed(1)}px) calc(50% + ${(Math.sin(a) * r).toFixed(1)}px)`);
  }
  const poly = q => `polygon(${q.join(',')})`, paper = { duration: 460, easing: 'ease-in', fill: 'forwards' };
  li.style.background = 'light-dark(#ededed,#e6e6e6)';
  li.firstChild.animate([{ transform: 'none' }, { transform: 'rotate(5deg) scale(.7,.8)', offset: .5 }, { transform: 'rotate(-14deg) scale(.22,.4)' }], paper);
  li.animate([{ clipPath: poly(edge), transform: 'none' }, { clipPath: poly(mid), transform: 'rotate(-3deg)', offset: .5 }, { clipPath: poly(end), transform: 'rotate(8deg)' }], paper);
  const ball = el('div', 'ball'); ball.innerHTML = BALL; ball.style.setProperty('--c', HEX[g.color] || HEX.grey); ball.style.visibility = 'hidden'; document.body.append(ball);
  await wait(400); ball.style.visibility = ''; const at = (px, py, k, r, sx = 1, sy = 1) => `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) rotate(${r.toFixed(1)}deg) scale(${(k * sx).toFixed(3)},${(k * sy).toFixed(3)})`;
  await ball.animate([{ transform: at(x, y, .8, 0) }, { transform: at(x, y, 1.1, 8), offset: .45 }, { transform: at(x, y + 7, 1, 0, 1.15, .78), offset: .8 }, { transform: at(x, y, 1, 0) }], { duration: 330, easing: 'ease-out', fill: 'forwards' }).finished;
  li.style.visibility = 'hidden';
  const can = $('#can').getBoundingClientRect(), slot = REST[Math.min($('#balls').children.length, REST.length - 1)], mx = can.left + can.width * .5, my = can.top + can.height * .08, lift = Math.max(24, (my - y) / 4 + 46), small = 19 / 52, path = [];
  for (let i = 0; i <= 24; i++) { const k = i / 24; path.push({ transform: at(x + (mx - x) * k, y + (my - y) * k - 4 * lift * k * (1 - k), 1 + (small - 1) * k, -420 * k) }); }
  await ball.animate(path, { duration: 560, fill: 'forwards' }).finished;
  ball.remove(); const b = el('i'); b.innerHTML = BALL; b.style.cssText = `left:${slot[0] * 100}%;top:${slot[1] * 100}%;--c:${HEX[g.color] || HEX.grey}`; $('#balls').append(b);
  b.animate([{ transform: `translate(${(mx - can.left - slot[0] * can.width).toFixed(1)}px,${(-(slot[1] - .08) * can.height).toFixed(1)}px)`, easing: 'ease-in' }, { transform: 'none', offset: .6, easing: 'ease-out' }, { transform: 'translateY(-4px)', offset: .8, easing: 'ease-in' }, { transform: 'none' }], { duration: 300 });
  $('#can').animate([{ rotate: '0deg' }, { rotate: '5deg' }, { rotate: '-4deg' }, { rotate: '2deg' }, { rotate: '0deg' }], { duration: 340, delay: 60 });
  await wait(120);
}
