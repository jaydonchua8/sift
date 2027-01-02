// What you see instead of a distraction while you're locked in. The background keeps which site it was, and `held` asks for it:
// { name: 'instagram', host, url, over }. over: their break just ended. {}: chrome started again, and nobody knows any more.
import { $, el, button, tell, still, swap, cut, breakButton, breakLengths, countdown, timer, openPage, wrong } from './small.js';
import { spring } from './spring.js';
import { getTree } from './store.js';
import { branchOf, node } from './tree.js';

const held = await tell('held');
const site = cut(held.name || 'this', 26);
const face = $('#face'), talk = $('#talk');

// ---- what it says ----
const waiting = (leaf, lengths) => say(
  held.over ? 'your break is over.' : `${site} can wait.`,
  [held.over ? 'you were on ' : "you're still on ", el('b', '', `${leaf}.`)],
  button('btn main', 'back to it', () => leave('holdBack')),
  held.over ? button('btn', '5 more minutes', () => leave('breakStart', { minutes: 5 })) : breakButton(lengths, minutes => leave('breakStart', { minutes })),
  held.host && needIt(),
);

// the break started somewhere else, like in the side panel
function onBreak(until, branch) {
  const left = timer('span');
  stop = countdown(until, time => { left.textContent = time; }, draw);
  return say(`${site} is open again.`, ["you're on a break for another ", left, '.'],
    held.url && button('btn main', `go to ${site}`, () => location.replace(held.url)),
    button('btn', `back to ${cut(branch, 20)} now`, () => leave('breakEnd', {}, 'holdBack')));
}

const nothingStarted = () => say(held.url ? `${site} is open again.` : 'you can close this tab.', ["you're not on a leaf right now."],
  held.url && button('btn main', `go to ${site}`, () => location.replace(held.url)),
  button(held.url ? 'btn' : 'btn main', 'open my tree', () => openPage('newtab.html?open')));

function needIt() {
  const b = button('link', `i need ${/^this( site)?$/.test(site) ? 'it' : site} for this`, () => leave('allow', { host: held.host }));
  const doubt = on => () => face.classList.toggle('doubt', on);   // it squints at you
  b.onpointerenter = b.onfocus = doubt(true);
  b.onpointerleave = b.onblur = doubt(false);
  return b;
}

function say(title, line, ...acts) {
  document.title = title.replace(/\.$/, '');
  return [el('h1', title.length > 30 ? 'long' : '', title), el('p', '', ...line), el('div', 'acts', ...acts.filter(Boolean))];
}

// ---- what the buttons do. the background moves this tab along, so the face only has to get out of the way ----
async function leave(type, more = {}, then = '') {
  talk.querySelector('.wrong')?.remove();
  await duck();
  let { error } = await tell(type, more);
  if (!error && then) ({ error } = await tell(then));
  if (!error) return;
  face.classList.remove('duck');
  talk.append(wrong(error));
}
async function duck() {
  if (still) return;
  face.classList.add('duck');
  await new Promise(done => setTimeout(done, 240));
}

// enter goes back to work, wherever you are on the page
addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.target.closest?.('button')) $('.btn.main')?.click();
});

// ---- drawing it, and again when something changes somewhere else ----
let shown = '', stop = () => {};
async function draw() {
  const [tree, lengths] = await Promise.all([getTree(), breakLengths()]);
  const leaf = tree.now && node(tree, tree.now), until = tree.brk?.until > Date.now() ? tree.brk.until : 0;
  const branch = leaf && branchOf(tree, leaf.id).name, view = `${leaf?.name} ${until}`;
  if (view === shown) return;
  const first = !shown;
  shown = view;
  stop();
  const parts = !leaf ? nothingStarted() : until ? onBreak(until, branch) : waiting(leaf.name, lengths);
  if (first) talk.replaceChildren(...parts);
  else swap(talk, ...parts);
}
// it waits a little, because on a break the background usually opens the real page right here, and then there's nothing to say
chrome.storage.onChanged.addListener((changed, area) => { if (area === 'local' && changed.tree) setTimeout(draw, 600); });
await draw();

// ---- the face. its eyes follow the mouse, or the button the keyboard is on ----
const x = spring(0, { stiff: 170, damp: 19 }), y = spring(0, { stiff: 170, damp: 19 });
let before = 0;   // when the last frame was. 0 while the eyes are resting

function frame(now) {
  const seconds = (now - before) / 1000, moving = [x.step(seconds), y.step(seconds)].includes(true);
  $('#eyes').setAttribute('transform', `translate(${x.at.toFixed(2)} ${y.at.toFixed(2)})`);
  before = moving ? now : 0;
  if (moving) requestAnimationFrame(frame);
}
function lookAt(px, py) {
  if (still) return;
  const box = face.firstElementChild.getBoundingClientRect(), dx = px - box.left - box.width / 2, dy = py - box.top - box.height * .6;
  const far = Math.hypot(dx, dy) || 1, pull = Math.min(1, far / 260);
  x.to = dx / far * pull * 8;
  y.to = dy / far * pull * 5;
  if (!before) { before = performance.now(); requestAnimationFrame(frame); }
}
const lookAtYou = () => { x.to = y.to = 0; if (!before) { before = performance.now(); requestAnimationFrame(frame); } };
const lookOver = e => { const box = e.getBoundingClientRect(); lookAt(box.left + box.width / 2, box.top + box.height / 2); };

addEventListener('pointermove', e => { clearTimeout(hint); lookAt(e.clientX, e.clientY); });
document.documentElement.addEventListener('pointerleave', lookAtYou);
addEventListener('focusin', e => { if (e.target.matches?.(':focus-visible')) lookOver(e.target); });

// when it has just come up it looks at the orange button, and then at you
let hint = setTimeout(() => {
  const main = $('.btn.main');
  if (main) lookOver(main);
  hint = setTimeout(lookAtYou, 1100);
}, 1000);
