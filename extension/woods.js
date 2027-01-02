// The forest side of the new tab page: every tree you finished, and one of them up close. forest.js draws both. This tells it what
// there is, does what its buttons say, and lets a tree you just finished walk over there by itself.
import { forest, planted } from './forest.js';
import { shape } from './paint.js';
import { run, still, both, mix } from './move.js';
import { $ } from './small.js';
import * as T from './tree.js';

const many = (n, what, all) => `${n} ${n === 1 ? what : all}`;

// takes the big tree out of the page and holds it on top of everything, right where it was
export function lift(svg) {
  const m = svg.getScreenCTM();
  const r = svg.getBoundingClientRect();
  const from = { x: m.e, y: m.f, size: m.a };
  const origin = `${m.e - r.left}px ${m.f - r.top}px`;   // it grows and shrinks from its foot
  svg.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;z-index:7;transform-origin:${origin};pointer-events:none`;
  document.body.append(svg);
  return { svg, from };
}

// page: what there is, and act() to change it. home: back to the tree
export function makeWoods(page, home) {
  const box = $('#woods');
  const land = $('#land');
  const one = $('#one');
  const count = $('#count');
  let trees = null;
  let up = null;

  function tell(list) {
    const leaves = list.reduce((n, t) => n + T.count(t).all, 0);
    count.querySelector('h1').textContent = list.length ? 'your forest' : 'nothing is growing here yet.';
    count.querySelector('p').textContent = list.length
      ? `${many(list.length, 'tree', 'trees')}, ${many(leaves, 'leaf', 'leaves')}`
      : 'finish every leaf on your tree, and it goes here.';
  }
  function pick(tree) {
    up?.stop();
    one.hidden = false;
    up = planted(one, tree, { still, home: () => trees?.where(tree.id), actions: { back: shut, putBack, remove } });
  }
  function shut() {
    up?.stop();
    up = null;
    one.hidden = true;
  }
  async function putBack(tree) {
    const r = await page.act('dig', { id: tree.id });
    if (r.error) return r;
    shut();
    home();
    return {};
  }
  async function remove(tree) {
    const r = await page.act('cut', { id: tree.id });
    if (r.error) return r;
    shut();
    tell(page.forest);
    trees.set(page.forest);
    return {};
  }

  return {
    // fresh: the id of the tree that was just planted, and the picture of it that's still on the page, from lift()
    open(fresh) {
      const all = page.forest;
      box.hidden = false;
      tell(all);
      trees ??= forest(land, { trees: fresh ? all.filter(t => t.id !== fresh.id) : all, onPick: pick, still, below: count });
      if (!fresh) return trees.set(all);
      trees.set(all, fresh.id);
      if (fresh.svg && !still) walkOver(fresh, all.find(t => t.id === fresh.id));
      return box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: still ? 0 : 450 });
    },
    // the forest changed somewhere else
    again() {
      if (!trees) return;
      tell(page.forest);
      trees.set(page.forest);
    },
    close() {
      shut();
      trees?.stop();
      trees = null;
      box.hidden = true;
    },
  };

  // the big tree goes to its place in the forest. it lands on the one that's growing there, so it's the same tree the whole time
  async function walkOver({ id, svg, from }, tree) {
    const { box } = shape(tree);
    const go = t => {
      const to = trees?.where(id);
      if (!to) return;
      const size = to.height / -box.top;
      const x = (to.left - box.left * size - from.x) * t;
      const y = (to.bottom - from.y) * t;
      svg.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${mix(1, size / from.size, t).toFixed(4)})`;
    };
    await run(950, go, both);
    svg.remove();
  }
}
