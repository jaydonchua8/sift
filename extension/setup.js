// Connecting a chatbot, one step at a time with a little picture of what to press. The new tab page shows it, and the side panel shows it right next to the chatbot's own page.
import { BOTS } from './link.js';
import { el } from './toss.js';
// what's on the screen at each step, and the thing to press. drawn from plain boxes, so it still makes sense when they move a button
const SHOW = {
  claude: [['add custom connector', ['name: sift', 'link: filled in'], 'add'], ['sign-in', ['automatic'], 'no sign-in']],
  chatgpt: [['plugins', ['+'], 'add custom mcp server'], ['new server', ['name: sift'], 'paste the link'], ['sign-in', ['no authentication', 'create'], 'install']],
  gemini: [['your account', ['work or school'], 'personal'], ['custom apps', [], 'paste the link'], ['add sift?', ['next'], 'yes']],
};
function drawing([title, rows, press]) { const d = el('div', 'drawn'); d.setAttribute('aria-hidden', 'true'); d.append(el('b', '', title), ...rows.map(r => el('span', '', r)), el('i', '', press)); return d; }
// done: they pressed the last one. again: opens the chatbot's page again
export function guide(bot, { done, again }) {
  const box = el('div', 'guide'), steps = BOTS[bot].steps; let at = 0;
  const button = (cls, text, run) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; };
  const draw = focus => { const last = at === steps.length - 1, bar = el('div', 'bar'), next = button('btn main', last ? 'i added it' : 'did that', () => { if (last) return done(); at++; draw(true); });
    bar.append(next, at ? button('link', 'back', () => { at--; draw(true); }) : button('link', `open ${bot} again`, again)); box.replaceChildren(el('p', 'why', `connect ${bot}, ${at + 1} of ${steps.length}`), drawing(SHOW[bot][at]), el('p', 'do1', steps[at]), bar); if (focus) next.focus({ preventScroll: true }); };
  draw(); return box;
}
export const LOOK = `.guide{display:grid;gap:14px;justify-items:start}.guide p{margin:0}.guide .do1{font-size:17px;line-height:1.4;max-width:34ch;text-wrap:pretty}.drawn{display:grid;gap:7px;width:min(300px,100%);padding:16px;border:1px solid var(--line);border-radius:16px;background:var(--bg);font-size:13px;color:var(--mute)}.drawn b{margin-bottom:3px;color:var(--ink);font-size:14px;font-weight:650}.drawn span{padding:7px 11px;border:1px solid var(--line);border-radius:9px}.drawn i{justify-self:end;margin-top:3px;padding:8px 15px;border-radius:99px;background:#ff6a26;color:#141210;font-style:normal;font-weight:650;animation:press 1.8s ease-in-out infinite}@keyframes press{0%,60%,100%{scale:1}75%{scale:.92}}@media(prefers-reduced-motion:reduce){.drawn i{animation:none}}`;
export const look = () => { if (!document.querySelector('#guideLook')) document.head.append(Object.assign(document.createElement('style'), { id: 'guideLook', textContent: LOOK })); };
