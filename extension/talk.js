// The words above the tree: one line that says what to do now, and the one button that does it.
import { run, still, out } from './move.js';
import { el, button } from './small.js';

export const title = (words, cls = '') => el('h1', cls, words);
export const line = (...inside) => el('p', 'line', ...inside);
export const main = (words, press) => button('btn main', words, press);
export const plain = (words, press) => button('btn', words, press);
export const quiet = (words, press) => button('link', words, press);
export const acts = (...buttons) => el('div', 'acts', ...buttons.filter(Boolean));
export const small = (...inside) => el('p', 'small', ...inside);
// what just happened, and the way back right next to it
export const result = (words, button) => el('div', 'result', title(words), button);

export function talk(box) {
  let saying = '';
  let turn = 0;
  return {
    box,
    // the words go, and nothing comes in yet
    async hush() {
      saying = '';
      const me = ++turn;
      if (!still && !document.hidden && box.childElementCount) await leave(box);
      if (me === turn) box.replaceChildren();
    },
    get saying() {
      return saying;
    },
    // what: a name for what it's saying, so saying the same thing twice does nothing. the old words go up, and the new ones come in under them
    async say(what, ...parts) {
      if (what === saying) return;
      saying = what;
      const me = ++turn;
      const had = box.contains(document.activeElement);
      box.inert = true;
      if (!still && !document.hidden && box.childElementCount) await leave(box);
      if (me !== turn) return;
      box.replaceChildren(...parts.filter(Boolean));
      box.inert = false;
      enter(box);
      if (had) firstThing(box)?.focus({ preventScroll: true });   // somebody on the keyboard is still somewhere
    },
  };
}
const firstThing = box => box.querySelector('.btn.main') || box.querySelector('button, input, a');
const leave = box =>
  run(150, t => {
    box.style.opacity = 1 - t;
    box.style.translate = `0 ${(-10 * t * t).toFixed(1)}px`;
  });
function enter(box) {
  box.style.opacity = box.style.translate = '';
  [...box.children].forEach((x, i) => {
    x.style.opacity = 0;
    run(
      480,
      t => {
        x.style.opacity = t < 1 ? t.toFixed(3) : '';
        x.style.translate = t < 1 ? `0 ${(16 * (1 - t)).toFixed(1)}px` : '';
      },
      out,
      i * 45,
    );
  });
}
