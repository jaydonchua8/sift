// The toss: a tab you're done with crumples into a ball of paper and lands in the trash can.
// No chrome in here, and the only html it writes is its own drawings.
import { HEX } from './grove.js';
import { run, out, mix } from './move.js';

function make(tag, cls = '') {
  const e = document.createElement(tag);
  e.className = cls;
  return e;
}

// ---- the ball ----
// its outline, and then the folds in the paper. one of them has the color of the branch it came from
const EDGE =
  'M18 3l6-.6 3.2 3 5.6 1.3 2 5.8 3.4 4.8-2.6 6 .8 5.6-6.2 3.2-3.6 4.9-6.2-2.2-6.6 1.7-3.4-5.1-5.7-2.9 1-6.4L2.6 17l4-4.6.5-5.5 6-.4z';
const FOLDS = [
  ['M24 2.4l3.2 3 5.6 1.3-4.6 5.1-6-2.6z', 'var(--c)'],
  ['M36.8 28.1l-6.2 3.2-3.6 4.9-3-7.4 6.4-4.6z', '#c9c9c9'],
  ['M5.7 22.1l6.5 1.6 1.6 7.4-2.4 0-5.7-2.9z', '#d9d9d9'],
  ['M34.8 12.5l3.4 4.8-2.6 6-6-3.6z', '#e4e4e4'],
  ['M7.1 6.9l6-.4 3.4 6.7-6.6 1.8-3.3-2.6z', '#ebebeb'],
];
const CREASES = 'M16.5 13.2l5.2 3.6-1.6 5.4M29.6 19.7l-5.4-1.2M12.2 23.7l5.4 1.4 1.2 6.2M24 28.8l-2.6-3.4M9.9 15l2.6 4.2';
const filled = (d, color) => `<path d="${d}" fill="${color}"/>`;
const drawn = (d, color, wide) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round"/>`;
const BALL = `<svg viewBox="0 0 40 40">${[
  filled(EDGE, '#fff'),
  ...FOLDS.map(([d, color]) => filled(d, color)),
  drawn(CREASES, '#8d8d8d', 1.1),
  drawn(EDGE, '#222', 1.5),
].join('')}</svg>`;

// ---- the can. the balls go between its back and its front ----
const BACK = '<svg viewBox="0 0 100 104"><ellipse cx="50" cy="14" rx="44" ry="9"/></svg>';
const WIRES = 'M21 21 29 99M36 22.6 40 100M50 23v77M64 22.6 60 100M79 21 71 99M9.4 40Q50 49 90.6 40M12.2 61Q50 70 87.8 61M15 82Q50 90 85 82';
const FRONT = `<svg viewBox="0 0 100 104">
  <path class="w" d="${WIRES}"/>
  <path d="M6 14 17 94q1 7 8 7h50q7 0 8-7L94 14"/>
  <path d="M6 14a44 9 0 0 0 88 0"/>
</svg>`;
// where balls settle in it, as a part of its width and its height
const PLACES = [[0.35, 0.81], [0.65, 0.82], [0.44, 0.57], [0.68, 0.56], [0.36, 0.36], [0.62, 0.33]];

export function trashCan() {
  const can = make('span', 'can');
  can.setAttribute('aria-hidden', 'true');
  can.innerHTML = BACK;
  can.append(make('span', 'balls'));
  can.insertAdjacentHTML('beforeend', FRONT);
  return can;
}
const ballsOf = can => can.querySelector('.balls');

// a ball that's lying in the can. i: how many were there before it
function lying(color, i) {
  const ball = make('i');
  const [x, y] = PLACES[Math.min(i, PLACES.length - 1)];
  ball.innerHTML = BALL;
  ball.style.cssText = `left:${x * 100}%;top:${y * 100}%;rotate:${i * 67}deg;--c:${HEX[color] || HEX.grey}`;
  return ball;
}
// colors: one for each thing in the trash, the newest first
export function fillCan(can, colors) {
  ballsOf(can).replaceChildren(...colors.slice(0, PLACES.length).reverse().map(lying));
}

// ---- paper turns into a ball ----
// the edge of a piece of paper as 16 points, each as a part of its width and its height
const POINTS = Array.from({ length: 16 }, (_, i) => {
  const k = (i % 4) / 4;
  return [[k, 0], [1, k], [1 - k, 1], [0, 1 - k]][i >> 2];
});
const WOBBLE = [0.5, 0.86, 0.62, 0.95, 0.55, 0.8];

// what's left of it at t: the whole rectangle, then wobbly, then round. size: how big the ball is, across
function outline(t, w, h, size) {
  const wobbly = Math.min(1, t * 2);
  const round = Math.max(0, t * 2 - 1);
  const points = POINTS.map(([px, py], i) => {
    const wob = mix(1, WOBBLE[i % 6], wobbly);
    const angle = Math.atan2(py - 0.5, px - 0.5);
    const r = size * (0.42 + (i % 2) * 0.08);
    const x = mix(w / 2 + (px - 0.5) * w * wob, w / 2 + Math.cos(angle) * r, round);
    const y = mix(h / 2 + (py - 0.5) * h * wob, h / 2 + Math.sin(angle) * r, round);
    return `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  });
  return `polygon(${points.join(',')})`;
}

// sx and sy squash it
function place(ball, x, y, size, turn, sx = 1, sy = 1) {
  ball.style.transform =
    `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${turn.toFixed(1)}deg) ` +
    `scale(${(size * sx).toFixed(3)},${(size * sy).toFixed(3)})`;
}

// squeezes what's on the page into a ball, and hands you the ball, right where it was
export async function crumple(paper, { color, size = 52, ms = 430 } = {}) {
  const r = paper.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const w = paper.offsetWidth;
  const h = paper.offsetHeight;

  const ball = make('div', 'ball');
  ball.innerHTML = BALL;
  ball.style.cssText = `width:${size}px;height:${size}px;margin:${-size / 2}px;--c:${HEX[color] || HEX.grey};visibility:hidden`;
  document.body.append(ball);

  paper.classList.add('paper');
  const was = paper.style.transform;
  const inside = paper.firstElementChild;
  const squeeze = t => {
    const turn = t < 0.5 ? -6 * t : -3 + 22 * (t - 0.5);
    paper.style.clipPath = outline(t, w, h, size);
    paper.style.transform = `${was} rotate(${turn.toFixed(1)}deg)`;
    if (inside) {
      inside.style.transform = `rotate(${(t * -14).toFixed(1)}deg) scale(${mix(1, 0.25, t).toFixed(3)},${mix(1, 0.45, t).toFixed(3)})`;
    }
    if (t > 0.8) {
      ball.style.visibility = '';
      place(ball, x, y, mix(0.8, 1.08, (t - 0.8) * 5), 0);
    }
  };
  await run(ms, squeeze, t => t * t);
  paper.style.visibility = 'hidden';
  return { ball, x, y };
}

// the throw: up, over the rim and in, and the can gives a little
export async function throwIn({ ball, x, y }, can, color) {
  const r = can.getBoundingClientRect();
  const rim = { x: r.left + r.width / 2, y: r.top + r.height * 0.08 };
  const small = (r.width * 0.33) / ball.offsetWidth;
  const high = Math.max(24, (rim.y - y) / 4 + 46);
  const far = Math.hypot(rim.x - x, rim.y - y);
  const spin = 420 * Math.sign(rim.x - x || 1);

  // a crouch before the jump
  await run(150, t => {
    const down = Math.sin(t * Math.PI);
    place(ball, x, y + down * 7, 1, 0, 1 + down * 0.14, 1 - down * 0.2);
  });
  await run(Math.max(480, Math.min(820, 380 + far * 0.45)), t => {
    place(ball, mix(x, rim.x, t), mix(y, rim.y, t) - 4 * high * t * (1 - t), mix(1, small, t), spin * t);
  });
  ball.remove();
  await settle(can, color, r);
}
// it drops from the rim to its place, and bounces once
async function settle(can, color, { width, height }) {
  const balls = ballsOf(can);
  const slot = Math.min(balls.children.length, PLACES.length - 1);
  if (balls.children.length >= PLACES.length) balls.firstElementChild.remove();
  const ball = lying(color, slot);
  const dx = (0.5 - PLACES[slot][0]) * width;
  const dy = (0.08 - PLACES[slot][1]) * height;
  balls.append(ball);

  const fall = run(320, t => {
    const down = t < 0.6 ? (t / 0.6) ** 2 : 1 - Math.sin(((t - 0.6) / 0.4) * Math.PI) * 0.07;
    ball.style.translate = `${(dx * (1 - Math.min(1, t / 0.6))).toFixed(1)}px ${(dy * (1 - down)).toFixed(1)}px`;
  });
  const shake = t => { can.style.rotate = `${(Math.sin(t * 15) * 5 * (1 - t)).toFixed(2)}deg`; };
  await Promise.all([fall, run(420, shake, out)]);
  can.style.rotate = ball.style.translate = '';
}
