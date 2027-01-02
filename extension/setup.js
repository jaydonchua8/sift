// Connecting a chatbot, one thing to press at a time, with a small drawing of where it is.
// The new tab page shows it, and the side panel shows it right next to the chatbot's own page.
import { BOTS } from './link.js';
import { el, button } from './small.js';

// what's on the screen at each step, and the thing to press. plain boxes, so it still makes sense when they move a button
const SHOW = {
  claude: [
    { at: 'add custom connector', rows: ['name: sift', 'link: filled in', 'sign-in: no sign-in'], press: 'add' },
  ],
  chatgpt: [
    { at: 'plugins', rows: ['add'], press: 'add custom mcp server' },
    { at: 'add custom mcp server', rows: ['name: sift'], press: 'paste the link' },
    { at: 'authentication', rows: ['no authentication', '✓ i understand'], press: 'create as a plugin' },
    { at: 'sift', rows: [], press: 'connect sift' },
  ],
  gemini: [
    { at: 'connectors', rows: [], press: '+ custom' },
    { at: 'connect to an mcp server', rows: ['paste the link'], press: 'next' },
    { at: 'connect this mcp server', rows: ['✓ i understand'], press: 'connect' },
    { at: 'save your custom app', rows: ['sift'], press: 'connect' },
  ],
};

function drawing({ at, rows, press }) {
  const box = el('div', 'drawn', el('b', '', at), ...rows.map(row => el('span', '', row)), el('i', '', press));
  box.setAttribute('aria-hidden', 'true');
  return box;
}

// done: they pressed the last one. again: opens the chatbot's page again. other: they want another ai after all
// step: where to start. it's on two pages at once, so each one keeps it in `guide`, and box.step goes where the other one went
export function guide(bot, { done, again, other, step = 0 }) {
  const box = el('div', 'guide');
  const { steps } = BOTS[bot];
  let at = step;
  const go = async n => {
    at = n;
    draw(true);
    const { guide: now } = await chrome.storage.session.get('guide');
    if (now) await chrome.storage.session.set({ guide: { ...now, step: n } });
  };
  box.step = n => {
    if (n === at) return;
    at = n;
    draw();
  };
  function draw(focus) {
    const last = at === steps.length - 1;
    const next = button('btn main', last ? 'i added it' : 'did that', () => (last ? done() : go(at + 1)));
    const before = at ? button('link', 'back', () => go(at - 1)) : button('link', `open ${bot} again`, again);
    const many = steps.length > 1 ? `, ${at + 1} of ${steps.length}` : '';
    box.replaceChildren(
      el('p', 'why', `connect ${bot}${many}`),
      el('p', 'do1', el('b', '', `in the ${bot} tab, `), `${steps[at]}.`),
      drawing(SHOW[bot][at] || SHOW[bot].at(-1)),
      el('div', 'bar', next, before, button('link', 'use another ai', other)),
    );
    if (focus) next.focus({ preventScroll: true });
  }
  draw();
  return box;
}

const LOOK = `
.guide { display: grid; gap: 14px; justify-items: start }
.guide .do1 { max-width: 34ch; font-size: 17px; line-height: 1.4; text-wrap: pretty }
.guide .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px }
.drawn {
  display: grid;
  gap: 7px;
  width: min(300px, 100%);
  padding: 16px;
  border: 1.5px dashed var(--edge);
  border-radius: 16px;
  background: var(--soft);
  color: var(--mute);
  font-size: 14px;
  text-align: left;
}
.drawn b { margin-bottom: 3px; color: var(--ink); font-weight: 600 }
.drawn span { padding: 7px 11px; border: 1px solid var(--line); border-radius: 9px }
.drawn i {   /* the one to press has a ring around it. it's only a picture, so it can't look like a button of ours */
  justify-self: end;
  margin: 6px 5px 3px 0;
  padding: 7px 14px;
  border: 1px solid var(--edge);
  border-radius: 9px;
  box-shadow: 0 0 0 3px var(--soft), 0 0 0 5px #ff6a26;
  color: var(--ink);
  font-style: normal;
  font-weight: 600;
}`;
export function look() {
  if (document.querySelector('#guideLook')) return;
  document.head.append(Object.assign(document.createElement('style'), { id: 'guideLook', textContent: LOOK }));
}
