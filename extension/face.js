// Sift's face. It sits in the corner, or big in the middle on the first day, and its eyes go to whatever matters right now.
import { thing, still } from './move.js';

// where something is when everything around it has stopped moving. the bar can still be sliding in, and that doesn't count
function restOf(e) {
  let x = 0;
  let y = 0;
  for (let n = e; n; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y, size: e.offsetWidth / 92 };
}

export function face(svg) {
  const eyes = svg.querySelector('.eyes');
  let held = false;   // it's looking at something, so the mouse doesn't get its eyes
  const look = thing(
    { x: 0, y: 0 },
    ({ x, y }) => eyes.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`),
    { stiff: 170, damp: 19 },
  );
  const spot = thing(
    { x: 0, y: 0, size: 1 },
    ({ x, y, size }) => {
      svg.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${size.toFixed(4)})`;
    },
    { stiff: 90, damp: 17 },
  );
  const middle = () => {
    const r = svg.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };

  function aim(px, py) {
    if (still) return;
    const [x, y] = middle();
    const dx = px - x;
    const dy = py - y;
    const far = Math.hypot(dx, dy) || 1;
    const pull = Math.min(1, far / 220);
    look.go({ x: (dx / far) * pull * 7, y: (dy / far) * pull * 6 });
  }
  addEventListener('pointermove', e => {
    if (!held) aim(e.clientX, e.clientY);
  });
  return {
    // where: what it should sit on, like the button in the corner. it moves there, or is just there when that's how the page starts
    sit(where, now = false) {
      const to = restOf(where);
      if (now) spot.jump(to);
      else spot.go(to);
    },
    at(px, py) {
      held = true;
      aim(px, py);
    },
    free() {
      held = false;
      look.go({ x: 0, y: 0 });
    },
  };
}
