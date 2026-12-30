// The first thing people see. Everything in it is made up: it never reads tabs and never touches their real tree. The website uses the same file as its demo.
const $ = s => document.querySelector(s), here = !!globalThis.chrome?.runtime?.id, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, still ? Math.min(ms, 60) : ms)), ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const pill = (text, cls = '') => { const b = el('button', 'pill ' + cls, text); b.type = 'button'; return b; };

// ---- the tree. two goals, four steps each ----
const PLAN = [['get an internship', ['tailor resume', 'apply to 5 places', 'message a recruiter', 'practice interviews']], ['do well in school', ['finish hw 4', 'go to office hours', 'review notes', 'study for the midterm']]], STEPS = PLAN.flatMap(([why, list]) => list.map(name => ({ why, name })));
const FORK = [310, 455], ARMS = [[200, 335], [415, 345]], TIPS = [[52, 322, -70], [66, 205, -42], [150, 118, -15], [250, 140, 14], [362, 132, -14], [462, 106, 12], [553, 196, 42], [572, 318, 70]];
const bend = ([a, b], [x, y]) => `M${a} ${b}C${a + (x - a) * .15} ${b + (y - b) * .6} ${x - (x - a) * .2} ${y + (b - y) * .4} ${x} ${y}`, NS = 'http://www.w3.org/2000/svg', tree = $('#tree');
const put = (into, tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); into.append(e); return e; };
const sap = []; const limb = (d, w, late) => { const a = put(tree, 'path', { class: 'w', d, 'stroke-width': w, pathLength: 1 }); a.style.transitionDelay = late + 's'; sap.push(put(tree, 'path', { class: 's', d, 'stroke-width': w, pathLength: 1 })); };
limb(`M310 580C312 530 306 500 ${FORK}`, 20, 0); ARMS.forEach(p => limb(bend(FORK, p), 13, .35)); TIPS.forEach((p, i) => limb(bend(ARMS[i >> 2], p), 6, .8));
const leaves = TIPS.map(([x, y, r], i) => { const g = put(tree, 'g', { transform: `translate(${x} ${y + 6}) rotate(${r})` }), l = put(g, 'g', { class: 'lf' }); l.style.transitionDelay = 1.4 + i * .07 + 's'; put(l, 'path', { d: 'M0 4C-36 -16 -34 -58 0 -84C34 -58 36 -16 0 4Z' }); return l; });
const light = n => { leaves.forEach((l, i) => { if (i < n) l.style.transitionDelay = '0s'; l.classList.toggle('on', i < n); }); sap.forEach((p, i) => p.classList.toggle('on', i > 2 ? i - 3 < n : i === 0 ? n >= 8 : n >= i * 4)); };

// ---- the arrow that shows you where to click ----
const cursor = $('#cursor'), at = { x: innerWidth / 2, y: innerHeight * .7 }; let mouse = null, chain = 0;
addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; const r = $('#face').getBoundingClientRect(), a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); $('#eyes').setAttribute('transform', `translate(${(Math.cos(a) * 6).toFixed(1)} ${(Math.sin(a) * 5).toFixed(1)})`); });
const set = () => { cursor.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`; };
function fly(to, ms = 950) {   // leaves from your own mouse, in a curve, slow at both ends
  const me = ++chain; if (!cursor.classList.contains('on') && mouse) Object.assign(at, mouse); cursor.classList.add('on'); const from = { ...at }, t0 = performance.now(), dx = to.x - from.x, dy = to.y - from.y;
  if (still) { Object.assign(at, to); set(); return Promise.resolve(); }
  return new Promise(ok => { const go = now => { if (me !== chain) return ok(); const t = Math.min(1, Math.max(0, (now - t0) / ms)), k = ease(t), lift = Math.sin(k * Math.PI) * .12; at.x = from.x + dx * k - dy * lift; at.y = from.y + dy * k + dx * lift; set(); t < 1 ? requestAnimationFrame(go) : ok(); }; requestAnimationFrame(go); });
}
const middle = e => { const r = e.getBoundingClientRect(); return { x: r.left + Math.min(r.width * .6, r.width - 14), y: r.top + r.height * .58 }; };
const tap = async () => { cursor.classList.remove('tap'); void cursor.offsetWidth; cursor.classList.add('tap'); await wait(170); cursor.classList.remove('tap'); };
// waits for them to click it. if they'd rather watch, it clicks by itself after a while
function point(target, watch = 4500) {
  return new Promise(done => {
    let over = false, beat = 0; const timers = [], end = async byHand => { if (over) return; over = true; clearInterval(beat); timers.forEach(clearTimeout); removeEventListener('resize', move); target.removeEventListener('click', click); if (!byHand) { target.classList.add('tap'); await tap(); target.classList.remove('tap'); } done(); };
    const click = () => end(true), move = () => { Object.assign(at, middle(target)); set(); }; target.addEventListener('click', click); addEventListener('resize', move); target.focus({ preventScroll: true });
    fly(middle(target)).then(() => { if (over) return; move(); tap(); beat = setInterval(tap, 1700); if (watch && !still) { const later = () => document.hidden ? timers.push(setTimeout(later, 1500)) : end(false); timers.push(setTimeout(later, watch)); } });
  });
}
const rest = () => { cursor.classList.remove('on'); chain++; };

// ---- what it says ----
const talk = (text, sub = '') => { $('#say').textContent = text; $('#sub').textContent = sub; const box = $('#say').parentElement; box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); };
const paint = (bg, fg = '#141210') => { document.body.style.setProperty('--bg', bg); document.body.style.setProperty('--fg', fg); }, bars = $('#bars'); for (let i = 0; i < 6; i++) bars.append(el('i')); const page = n => [...bars.children].forEach((b, i) => b.classList.toggle('on', i < n));
const side = (...x) => { $('#side').replaceChildren(...x); $('#side').classList.remove('in'); void $('#side').offsetWidth; $('#side').classList.add('in'); }, row = (...x) => { const r = el('div', 'row'); r.append(...x); return r; };
const list = maybe => { const u = el('ul', 'steps' + (maybe ? ' maybe' : '')); PLAN.forEach(([why, l]) => u.append(el('li', 't', why), ...l.slice(0, 2).map(n => el('li', '', n)), el('li', '', `and ${l.length - 2} more`))); return u; };
const card = (n, ...x) => side(el('p', '', STEPS[n].why), el('b', 'big', STEPS[n].name), ...x);

let gone = false; const leave = () => { gone = true; finish(); };
async function tour() {
  $('#skip').hidden = $('#tip').hidden = bars.hidden = false; document.body.classList.remove('hey'); $('#go').hidden = true; $('#win').hidden = false;
  // 1. type it
  paint('#ffdfcb'); page(1); talk('type what you want to get done.', 'as messy as you want.');
  const box = el('button', 'idle', 'what do you want to get done?'), plan = pill('plan it with claude'); box.id = 'box'; box.type = 'button'; side(box, plan); plan.disabled = true;
  await point(box); if (gone) return; rest(); box.classList.replace('idle', 'now'); const text = 'get an internship\ndo well in school'; if (still) box.textContent = text; else { box.textContent = ''; for (const c of text) { box.textContent += c; await wait(38); if (gone) return; } } box.classList.remove('now'); plan.disabled = false; await wait(250);
  await point(plan); if (gone) return; rest();
  // 2. it becomes a tree
  paint('#ffdfcb'); page(2); talk('claude breaks it into steps.', "they start out faded. keep the ones you like."); tree.classList.add('grown'); const all = pill('add them all'); side(list(true), all); await wait(2000); if (gone) return;
  await point(all); if (gone) return; rest(); tree.classList.add('sure');
  // 3. one step
  paint('#a9d4f5'); page(3); talk('every leaf is one step.', 'you only do one at a time.'); const start = pill('start'); card(0, start); await wait(900); if (gone) return;
  await point(start); if (gone) return; rest(); const done = pill('done'); card(0, row(done, el('p', '', 'then: ' + STEPS[1].name))); done.disabled = true; talk('it stays next to every page you open.', "so you don't lose track of what you were doing."); await wait(2600); if (gone) return;
  // 4. wander off
  paint('#141210', '#fff'); page(4); talk('open something random and it asks.', ''); $('#stray').classList.add('on'); await wait(700); const later = pill('later'), part = pill('part of this', 'soft'); side(el('p', '', 'best ramen near campus'), el('b', 'big', 'part of this, or later?'), row(later, part)); await wait(700); if (gone) return;
  await Promise.race([point(later), new Promise(r => part.addEventListener('click', r))]); if (gone) return; rest(); $('#stray').classList.replace('on', 'bye'); talk('saved for later. back to work.', ''); await wait(1300); if (gone) return;
  // 5. finish it
  paint('#a9d4f5'); page(5); talk('finish a step and its leaf lights up.', ''); const done2 = pill('done'); card(0, row(done2, el('p', '', 'then: ' + STEPS[1].name))); await wait(500); if (gone) return;
  await point(done2); if (gone) return; rest(); light(1); card(1, row(pill('done'), el('p', '', 'then: ' + STEPS[2].name))); await wait(1300); if (gone) return;
  talk('keep going until the whole tree is lit.', ''); for (let i = 2; i <= 8; i++) { light(i); if (i < 8) card(i, el('p', '', `${i} of 8 done`)); await wait(i === 4 ? 700 : 380); if (gone) return; } side(el('b', 'big', 'all done.'), el('p', '', '8 of 8 steps')); await wait(1900); if (gone) return;
  finish();
}
let ended = false;
async function finish() {
  if (ended) return; ended = true; rest(); page(6); $('#skip').hidden = $('#tip').hidden = $('#win').hidden = $('#go').hidden = true; bars.hidden = false; document.body.classList.remove('hey'); paint('#ff6a26'); const end = $('#end'); end.hidden = false;
  if (!here) { talk('your turn.', 'it takes about two minutes to set up.'); const get = pill('get sift'), again = el('button', 'text', 'watch it again'); again.type = 'button'; get.onclick = () => { location.href = 'install.html'; }; again.onclick = () => location.reload(); end.append(row(get, again)); return; }
  const { agreed } = await chrome.storage.local.get('agreed'); if (agreed !== 2) await ok(end); last(end);
}
// the same words as the popup, and the same yes
function ok(end) {
  talk("your turn. here's what i do first.", ''); const dl = el('dl');
  for (const [t, d] of [['i read', 'the title, address and text of your open tabs, and what you asked in ai chats, to work out what each one is for. for email, messages, banking, health, sign-in pages and your own network i only use the title and the site\'s name.'], ['i remember', 'your to-do list, the groups you put away for later, and what you closed with me in the last 30 days, on this computer. i never save the text of a page.'], ['i replace', 'your new tab page, with your tree and the sites you open most. you can switch that off in the sift popup.'], ['i send', 'nothing, unless you add your own claude key or connect a chatbot. a key sends what i read to anthropic to be sorted. a chatbot gets your to-dos, group names and tab titles.']]) { const q = el('div'); q.append(el('dt', '', t), el('dd', '', d)); dl.append(q); }
  const yes = pill('ok, sounds good'), no = el('button', 'text', 'not now'); no.type = 'button'; end.replaceChildren(dl, row(yes, no));
  return new Promise(r => { yes.onclick = async () => { const asked = chrome.permissions.request({ origins: ['http://*/*', 'https://*/*'] }).catch(() => false); await chrome.storage.local.set({ agreed: 2 }); await asked; r(); }; no.onclick = r; });
}
async function last(end) {
  talk('last thing. pin me.', ''); const ol = el('ol'), pin = el('li', '', 'click the puzzle piece at the top right of chrome, then the pin next to sift'); ol.append(pin, el('li', '', 'open a new tab. if chrome asks about it, press "keep it"')); const open = pill('open my tree'); open.onclick = () => { chrome.storage.local.set({ view: 'tree', newtab: true }); chrome.tabs.create({}); }; end.replaceChildren(ol, open);
  const pinned = async () => !!(await chrome.action.getUserSettings?.().catch(() => null))?.isOnToolbar; const good = () => { rest(); pin.classList.add('ok'); talk("you're all set.", ''); point(open, 0); };
  if (await pinned()) return good(); fly({ x: innerWidth - 70, y: 14 }).then(() => { const t = setInterval(async () => { tap(); if (await pinned()) { clearInterval(t); good(); } }, 1500); });
}

$('#skip').onclick = leave; $('#nah').onclick = leave; $('#show').onclick = () => { rest(); tour(); };
if (!here) $('#nah').textContent = 'just get sift';
document.body.classList.add('hey'); talk('hey!', here ? "i'm sift. thanks for getting me." : "i'm sift. want to see how it works?"); wait(1500).then(() => { if ($('#go').hidden) return; fly(middle($('#show'))).then(() => tap()); });
