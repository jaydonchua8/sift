// The first thing people see. Everything in it is made up: it never reads tabs and never touches their real tree. The website uses the same file as its demo.
const $ = s => document.querySelector(s), here = !!globalThis.chrome?.runtime?.id, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms)), ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const pill = (text, cls = '') => { const b = el('button', 'pill ' + cls, text); b.type = 'button'; return b; };

// ---- three goals, four steps each. all of them are on the tree, and the one they pick goes first ----
const GOALS = [
  { goal: 'homework', typed: 'math hw due friday', steps: ['watch the lecture', 'do problems 1 to 5', 'check my answers', 'turn it in'], tab: 'math lecture', board: ['2x + 6 = 14', '2x = 8', 'x = 4'], doing: 'you open your math lecture.', thing: 'your homework', back: 'your lecture', did: 'lecture over?' },
  { goal: 'cooking', typed: 'cook something besides ramen', steps: ['pick a recipe', 'write a shopping list', 'buy the ingredients', 'cook it'], tab: 'easy dinner recipes', page: [['', 'fried rice', ', 15 min'], ['', 'tomato pasta', ', 20 min'], ['', 'chicken tacos', ', 25 min'], ['', 'veggie curry', ', 30 min']], doing: 'you open some recipes.', thing: 'dinner', back: 'your recipes', did: 'picked one?' },
  { goal: 'job search', typed: 'find a summer job', steps: ['update my resume', 'find 5 openings', 'apply to all 5', 'practice interviews'], tab: 'my resume', doing: 'you open your resume.', thing: 'your resume', back: 'your resume', did: 'resume done?' },
], AWAY = 'instagram';

// ---- the tree. a branch is a goal and a leaf is a step. each spot is x, y and the way it points, in degrees from straight up ----
const FORK = [310, 462], ARMS = [[139, 346, -56], [298, 264, -4], [481, 346, 56]], NAMES = [[136, 435, 'middle'], [320, 328, 'start'], [484, 435, 'middle']];
const TIPS = [[42, 370, -92], [38, 286, -74], [72, 210, -50], [128, 152, -21], [208, 122, -19], [270, 90, -6], [342, 90, 8], [404, 122, 21], [492, 152, 21], [548, 210, 50], [582, 286, 74], [578, 370, 92]];
const NS = 'http://www.w3.org/2000/svg', tree = $('#tree'), put = (into, tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); into.append(e); return e; };
const toward = (r, k) => [Math.sin(r * Math.PI / 180) * k, -Math.cos(r * Math.PI / 180) * k];
const bend = ([a, b], [x, y, r], out = Math.atan2(x - a, b - y) * 180 / Math.PI) => { const k = Math.hypot(x - a, y - b) * .4, [c, d] = toward(out, k), [e, f] = toward(r, k); return `M${a} ${b}C${[a + c, b + d, x - e, y - f].map(n => n.toFixed(1)).join(' ')} ${x} ${y}`; };   // ends pointing the way its leaf points, so the two line up
const wood = put(tree, 'g', {}), sap = put(tree, 'g', {}), limb = (d, w, late) => { put(wood, 'path', { class: 'w', d, 'stroke-width': w, pathLength: 1 }).style.transitionDelay = late + 's'; put(sap, 'path', { class: 's', d, 'stroke-width': w, pathLength: 1 }); };
limb(`M310 580C313 540 307 505 ${FORK}`, 20, 0); ARMS.forEach(p => limb(bend(FORK, p, p[2] / 2), 13, .35)); TIPS.forEach((p, i) => limb(bend(ARMS[i >> 2], p), 6, .8)); put(tree, 'circle', { class: 'seed', cx: 310, cy: 580, r: 11 });
put(tree, 'text', { class: 'soon', x: 310, y: 536, 'text-anchor': 'middle' }).textContent = 'your tree grows here';
const leaves = TIPS.map(([x, y, r], i) => { const l = put(put(tree, 'g', { transform: `translate(${x} ${y}) rotate(${r})` }), 'g', { class: 'lf' }); l.style.transitionDelay = 1.4 + i * .05 + 's'; put(l, 'path', { d: 'M0 -1C-32 -19 -30 -57 0 -81C30 -57 32 -19 0 -1Z' }); return l; });   // starts just inside the round end of its stem: no gap, and nothing pokes in
const names = NAMES.map(([x, y, side], i) => { const t = put(tree, 'text', { class: 'nm', x, y, 'text-anchor': side }); t.style.setProperty('--late', 1.2 + i * .12 + 's'); return t; });
const light = n => { leaves.forEach((l, i) => { if (i < n) l.style.transitionDelay = '0s'; l.classList.toggle('on', i < n); }); [...sap.children].forEach((p, i) => p.classList.toggle('on', i > 3 ? i - 4 < n : n >= (i ? i * 4 : 12))); };   // sap is the trunk, 3 branches, 12 stems. a branch fills in when its 4 leaves are lit
let me, PLAN, STEPS, heads; const choose = g => { me = g; PLAN = [g, ...GOALS.filter(x => x !== g)]; STEPS = PLAN.flatMap(p => p.steps.map(name => ({ why: p.goal, name }))); heads = []; $('#work').textContent = g.tab; names.forEach((t, i) => { t.textContent = PLAN[i].goal; }); }; choose(GOALS[0]);

// ---- the arrow that shows you where to click ----
const cursor = $('#cursor'), at = { x: innerWidth / 2, y: innerHeight * .7 }; let mouse = null, chain = 0, unpoint = () => {};
addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; const r = $('#face').getBoundingClientRect(), a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); $('#eyes').setAttribute('transform', `translate(${(Math.cos(a) * 6).toFixed(1)} ${(Math.sin(a) * 5).toFixed(1)})`); });
const set = () => { cursor.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`; };
function fly(to, ms = 950) {   // leaves from your own mouse, in a curve, slow at both ends
  const me = ++chain; if (!cursor.classList.contains('on') && mouse) Object.assign(at, mouse); cursor.classList.add('on'); const from = { ...at }, t0 = performance.now(), dx = to.x - from.x, dy = to.y - from.y;
  if (still) { Object.assign(at, to); set(); return Promise.resolve(); }
  return new Promise(ok => { const go = now => { if (me !== chain) return ok(); const t = Math.min(1, Math.max(0, (now - t0) / ms)), k = ease(t), lift = Math.sin(k * Math.PI) * .12; at.x = from.x + dx * k - dy * lift; at.y = from.y + dy * k + dx * lift; set(); t < 1 ? requestAnimationFrame(go) : ok(); }; requestAnimationFrame(go); });
}
const spot = e => { const r = e.getBoundingClientRect(); return { x: r.right - 11, y: r.top + r.height * .7 }; };   // the round end of the button, so the arrow doesn't cover the words
const tap = async () => { cursor.classList.remove('tap'); void cursor.offsetWidth; cursor.classList.add('tap'); await wait(170); cursor.classList.remove('tap'); };
// waits for them to click it. if they'd rather watch, it clicks by itself after a while
function point(target, watch = 6000) {
  return new Promise(done => {
    let over = false, there = false, beat = 0; const timers = [], end = async byHand => { if (over) return; over = true; clearInterval(beat); timers.forEach(clearTimeout); removeEventListener('resize', move); removeEventListener('scroll', move); target.removeEventListener('click', click); if (!byHand) { target.classList.add('tap'); await tap(); target.classList.remove('tap'); } done(); };
    const click = () => end(true), move = () => { if (there) { Object.assign(at, spot(target)); set(); } }; unpoint = click; target.addEventListener('click', click); addEventListener('resize', move); addEventListener('scroll', move); target.focus({ preventScroll: true });
    const { top, bottom } = target.getBoundingClientRect(), off = top < 0 || bottom > innerHeight; if (off) target.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });   // only on very low windows
    wait(off ? 500 : 0).then(() => over || fly(spot(target))).then(() => { if (over) return; there = true; move(); tap(); beat = setInterval(tap, 1700); if (watch) { const later = () => document.hidden ? timers.push(setTimeout(later, 1500)) : end(false); timers.push(setTimeout(later, watch)); } });
  });
}
const rest = () => { unpoint(); cursor.classList.remove('on'); chain++; };
// a click counts right away, and the arrow only comes once they've had time to read. both of these say true when they've skipped the rest
const press = async (b, pause = 0, other) => { let hit = false; const by = new Promise(r => b.addEventListener('click', () => { hit = true; r(); })), shown = wait(pause).then(() => hit || gone || !b.isConnected ? 0 : point(b)); await Promise.race([by, shown, ...other ? [other] : []]); rest(); return gone; };
const read = async ms => { await wait(ms); return gone; };

// ---- what it says ----
const talk = (text, sub = '') => { $('#say').textContent = text; $('#sub').textContent = sub; const box = $('#say').parentElement; box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); };
const paint = (bg, fg = '#141210') => { document.body.style.setProperty('--bg', bg); document.body.style.setProperty('--fg', fg); }, bars = $('#bars'); for (let i = 0; i < 6; i++) bars.append(el('i')); const page = n => [...bars.children].forEach((b, i) => b.classList.toggle('on', i < n));
const side = (...x) => { const box = $('#side'), was = [...box.children]; for (const e of x) e.classList.toggle('new', !was.includes(e)); box.replaceChildren(...x); }, row = (...x) => { const r = el('div', 'row'); r.append(...x); return r; };   // what was already there stays where it is. only what's new moves in
const list = () => { const u = el('ul', 'steps'); PLAN.forEach((p, i) => { const t = el('li', 't', p.goal); if (i) t.append(el('span', '', `${p.steps.length} steps`)); u.append(t, ...i ? [] : p.steps.map(n => el('li', '', n))); }); return u; };
const card = (n, ...x) => side(...heads[n] ||= [el('p', '', STEPS[n].why), el('b', 'big', STEPS[n].name)], ...x), then = n => el('p', '', 'then: ' + STEPS[n].name);

// the fake browser: the tree, the page you're working on, or the app that distracted you
const line = (n, cls = '') => { const i = el('i', cls); if (n) i.style.width = n + '%'; return i; }, tabs = { tree: $('.tb.me'), work: $('#work'), stray: $('#stray') };
const shut = (t, to) => { const a = t.getBoundingClientRect(), b = to.getBoundingClientRect(); t.style.setProperty('--x', b.left + b.width / 2 - a.left - a.width / 2 + 'px'); t.style.setProperty('--y', b.top + b.height / 2 - a.top - a.height / 2 + 'px'); t.classList.add('bye'); wait(700).then(() => { t.hidden = true; }); };   // the tab flies to where it went
function show(what) {
  const t = tabs[what]; t.hidden = false; void t.offsetWidth; t.classList.add('on'); for (const n in tabs) tabs[n].classList.toggle('cur', n === what);
  const s = $('#site'); tree.style.display = what === 'tree' ? '' : 'none'; s.hidden = true; if (what === 'tree') return; void s.offsetWidth; s.hidden = false; s.replaceChildren();
  if (what === 'work' && me.board) {   // a lecture, playing
    const v = put(s, 'svg', { viewBox: '0 0 320 196' }); s.prepend(el('b', '', me.tab)); put(v, 'rect', { width: 320, height: 172, rx: 14, fill: '#141210' }); me.board.forEach((t, i) => { put(v, 'text', { class: 'chalk', x: 26, y: 54 + i * 42, style: `--late:${.3 + i * .7}s` }).textContent = t; });
    put(v, 'path', { d: 'M2 181V195L13 188Z', fill: '#141210' }); put(v, 'path', { d: 'M27 188H317', stroke: '#e1dbd4', 'stroke-width': 6, 'stroke-linecap': 'round' }); put(v, 'path', { class: 'seen', d: 'M27 188H190', stroke: '#ff6a26', 'stroke-width': 6, 'stroke-linecap': 'round', pathLength: 1 }); return;
  }
  if (what === 'work') {
    const u = el('ul', me.page ? '' : 'lines'); s.append(el('b', '', me.tab), u); if (!me.page) return u.append(line(62), line(48), line(0, 'h'), line(92), line(84), line(70), line(0, 'h'), line(88), line(76));
    for (const [a, b, c = ''] of me.page) { const li = el('li'); li.append(el('span', '', a), b, el('span', '', c)); u.append(li); } return;
  }
  const v = put(s, 'svg', { viewBox: '0 0 166 200' }); put(v, 'rect', { width: 116, height: 200, rx: 16, fill: '#141210' });   // any short video with a cat in it, drawn from plain shapes
  const cat = put(v, 'g', { class: 'cat' }), face = put(cat, 'g', { transform: 'translate(-46.8 42.8) scale(1.31)' }); put(face, 'path', { d: 'M48 120V52L52 34L64 42H96L108 34L112 52V120Z', fill: '#ff6a26' }); for (const x of [68, 92]) put(face, 'ellipse', { class: 'eye', cx: x, cy: 58, rx: 3, ry: 5, fill: '#141210' }); put(face, 'path', { d: 'M76 68Q80 73 84 68', fill: 'none', stroke: '#141210', 'stroke-width': 2.5, 'stroke-linecap': 'round' });
  for (const [y, cls, d] of [[112, 'heart', 'M12 20.5C5 15.5 2.5 12 2.5 8.6A4.9 4.9 0 0 1 12 6.8A4.9 4.9 0 0 1 21.5 8.6C21.5 12 19 15.5 12 20.5Z'], [154, '', 'M5 4H19A2.5 2.5 0 0 1 21.5 6.5V14A2.5 2.5 0 0 1 19 16.5H11L6.5 20.5V16.5H5A2.5 2.5 0 0 1 2.5 14V6.5A2.5 2.5 0 0 1 5 4Z']]) put(put(v, 'g', { transform: `translate(132 ${y}) scale(1.35)` }), 'path', { d, class: 'ic ' + cls });
}

let gone = false; const leave = () => { gone = true; finish(); };
async function tour() {
  $('#skip').hidden = $('#tip').hidden = bars.hidden = false; document.body.classList.remove('hey'); $('#go').hidden = true; $('#win').hidden = false; scrollTo(0, 0);
  // 1. pick something, then type it
  paint('#ffdfcb'); page(1); talk('what do you want to get done first?', 'pick one. in the real thing you type your own.');
  const picks = GOALS.map((g, i) => pill(g.goal, i ? 'soft' : '')), three = row(...picks), picked = new Promise(r => picks.forEach((b, i) => b.addEventListener('click', () => { choose(GOALS[i]); r(); }))); three.classList.add('three'); side(three); if (await press(picks[0], 0, picked)) return;
  const box = el('div', 'now'), plan = pill('plan it with my chatbot'), text = PLAN.map(p => p.typed).join('\n'); box.id = 'box'; plan.disabled = true; side(box, plan); talk('type it however you want.', "one goal or ten, it doesn't have to be neat. here are three.");
  if (still) box.textContent = text; else { if (await read(450)) return; for (const c of text) { box.textContent += c; if (await read(c === '\n' ? 260 : 34)) return; } } box.classList.remove('now'); plan.disabled = false; if (await press(plan, 700)) return;
  // 2. it becomes a tree
  page(2); talk('claude, chatgpt or gemini breaks it into steps.', 'each branch is a goal, each leaf is a step. nothing counts until you add it.'); tree.classList.add('grown'); const all = pill('add them all'); side(list(), all); if (await press(all, 2600)) return; tree.classList.add('sure');
  // 3. one step
  paint('#a9d4f5'); page(3); talk('now do one step at a time.', 'just this one. the rest can wait.'); const start = pill('start'); card(0, start); if (await press(start, 1200)) return;
  const done = pill('done'), doing = row(done, then(1)); done.disabled = true; card(0, doing); show('work'); talk(me.doing, 'your step stays next to it, so you remember what you came to do.'); if (await read(4200)) return;
  // 4. you get distracted. first what you did, then what sift does about it
  show('stray'); talk('then you get bored.', `so you open ${AWAY}. it has nothing to do with ${me.thing}.`); if (await read(3600)) return;
  paint('#141210', '#fff'); page(4); talk('sift notices, and asks.', "if you don't need it right now, it gets saved for later."); const no = pill('no, save it for later'), yes = pill('yes', 'soft'); let kept = false; const keep = new Promise(r => yes.addEventListener('click', () => { kept = true; r(); }));
  side(el('p', '', 'your step: ' + STEPS[0].name), el('b', 'big', 'do you need this right now?'), row(no, yes)); if (await press(no, 1600, keep)) return; const note = el('p', 'saved', (kept ? 'kept with this step: ' : 'saved for later: ') + AWAY); card(0, doing, note);
  if (kept) talk('ok, it stays open.', 'you decide what you need.'); else { shut(tabs.stray, note); show('work'); talk('saved for later, and out of the way.', `no clutter. you're back on ${me.back}.`); } if (await read(3600)) return;
  // 5. finish it. its tabs close, the same as in the real one
  paint('#a9d4f5'); page(5); show('tree'); done.disabled = false; talk(me.did + ' press done.', 'its tab closes and its leaf lights up.'); if (await press(done, 1000)) return;
  shut(tabs.work, leaves[0]); if (kept) shut(tabs.stray, leaves[0]); const done2 = pill('done'); done2.disabled = true; card(1, row(done2, then(2))); talk('one leaf lit. here comes the next step.'); if (await read(450)) return; light(1); if (await read(2400)) return;
  talk('keep going until the whole tree is lit.', 'one step at a time, and only the tabs you need.'); const run = [el('p'), el('b', 'big'), el('p')], fill = (...t) => t.forEach((x, i) => { run[i].textContent = x; });
  tree.classList.add('run'); for (let i = 2; i < 12; i++) { light(i); fill(STEPS[i].why, STEPS[i].name, `${i} of 12 done`); if (i === 2) side(...run); if (await read(i % 4 ? 310 - i * 10 : 420)) return; }
  light(12); if (await read(700)) return; run[0].style.visibility = 'hidden'; fill(STEPS[11].why, 'all done.', '12 of 12 steps'); if (await read(2100)) return;
  finish();
}
let ended = false;
async function finish() {
  if (ended) return; ended = true; rest(); page(6); $('#skip').hidden = $('#tip').hidden = $('#win').hidden = $('#go').hidden = true; bars.hidden = false; document.body.classList.remove('hey'); paint('#ff6a26'); const end = $('#end'); end.hidden = false;
  if (!here) { talk('your turn.', 'adding it to chrome takes about two minutes.'); const get = pill('get sift'), again = el('button', 'text', 'watch it again'); again.type = 'button'; get.onclick = () => { location.href = 'install.html'; }; again.onclick = () => location.reload(); end.append(row(get, again)); return; }
  const { agreed } = await chrome.storage.local.get('agreed'); if (agreed !== 2) await ok(end); last(end);
}
// the same words as the popup, and the same yes
function ok(end) {
  talk("your turn. here's what i do first.", ''); const dl = el('dl');
  for (const [t, d] of [['i read', 'the title, address and text of your open tabs, and what you asked in ai chats, to work out what each one is for. for email, messages, banking, health, sign-in pages and your own network i only use the title and the site\'s name.'], ['i remember', 'your to-do list, the groups you put away for later, and what you closed with me in the last 30 days, on this computer. i never save the text of a page.'], ['i replace', 'your new tab page, with your tree and the sites you open most. you can switch that off in the sift popup.'], ['i send', 'nothing, unless you add your own claude key or connect a chatbot. a key sends what i read to anthropic to be sorted. a chatbot gets your to-dos, group names and tab titles.']]) { const q = el('div'); q.append(el('dt', '', t), el('dd', '', d)); dl.append(q); }
  const yes = pill('ok, sounds good'), no = el('button', 'text', 'not now'); no.type = 'button'; end.replaceChildren(dl, row(yes, no));
  return new Promise(r => { yes.onclick = async () => { const asked = chrome.permissions.request({ origins: ['http://*/*', 'https://*/*'] }).catch(() => false); await chrome.storage.local.set({ agreed: 2 }); await asked; r(); }; no.onclick = r; });
}
// then straight to a tree. claude fills it in, or their open tabs do
async function last(end) {
  const { BOTS, theBot, useBot, FIRST, invite } = await import('./link.js'), send = m => chrome.runtime.sendMessage(m).catch(e => ({ error: e.message }));
  const me = await chrome.tabs.getCurrent(), home = () => { location.href = 'newtab.html?open'; }, words = (cls, t) => el('p', cls, t), link = (t, run) => { const b = el('button', 'text', t); b.type = 'button'; b.onclick = run; return b; };
  await chrome.storage.local.set({ view: 'tree', newtab: true }); const { agreed } = await chrome.storage.local.get('agreed');
  if (agreed !== 2) { talk('ok. come back whenever.', ''); const open = pill('open my tree'); open.onclick = home; return end.replaceChildren(open); }
  const note = words('bad', ''), oops = r => { note.textContent = r?.error || ''; return !!r?.error; }; note.setAttribute('role', 'status');
  let done = false; const grown = async () => { if (done) return; done = true; await chrome.tabs.update(me.id, { active: true }).catch(() => {}); home(); };
  const fromTabs = async e => { const b = e?.currentTarget; if (b) { b.disabled = true; b.textContent = 'reading your tabs...'; } const r = await send({ type: 'growTabs' }); if (!oops(r)) return grown(); talk('type it instead.', r.error); const go = pill('open my tree'); go.onclick = home; end.replaceChildren(go); };
  const watch = () => chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.tree) grown(); });
  let bot = await theBot(); const plan = async () => { watch(); if (!BOTS[bot].fills) await navigator.clipboard.writeText(FIRST).catch(() => {}); chrome.tabs.create({ url: BOTS[bot].ask(FIRST) }); talk(BOTS[bot].fills ? `press send in ${bot}.` : `paste into ${bot} and send.`, `${BOTS[bot].fills ? '' : 'the words are already copied. '}if it asks to use sift, say yes. your tree shows up here by itself.`); end.replaceChildren(row(link(`open ${bot} again`, () => chrome.tabs.create({ url: BOTS[bot].ask(FIRST) })), link('build it from my tabs instead', fromTabs)), note); };
  const was = await send({ type: 'chatState' }); if (was.used) return plan();
  talk("let's grow your tree.", 'pick the chatbot you already use. it fills in the steps from what you have open and what it knows about you.');
  const code = Object.assign(el('input'), { id: 'code', type: 'text', maxLength: 60, placeholder: 'invite code', autocomplete: 'off', spellcheck: false, value: await invite() }), go = pill('connect ' + bot), which = row(...Object.keys(BOTS).map(n => { const b = pill(n, n === bot ? '' : 'soft'); b.dataset.bot = n; b.setAttribute('aria-pressed', n === bot); b.onclick = async () => { bot = n; await useBot(n); for (const x of which.children) { x.classList.toggle('soft', x !== b); x.setAttribute('aria-pressed', x === b); } go.textContent = 'connect ' + n; }; return b; })); which.id = 'which'; which.setAttribute('role', 'group'); which.setAttribute('aria-label', 'pick your chatbot'); code.setAttribute('aria-label', 'invite code'); code.hidden = was.on || !!code.value;
  go.onclick = async () => {
    if (!code.hidden && !code.value.trim()) { oops({ error: 'paste the invite code you got with sift.' }); return code.focus(); }
    go.disabled = true; const c = await send({ type: 'chatOn', code: code.value }); go.disabled = false; if (oops(c)) { code.hidden = false; return; }
    const copied = await navigator.clipboard.writeText(c.link).then(() => true, () => false); const open = () => chrome.tabs.create({ url: BOTS[bot].add(c.link) }), ol = el('ol', 'how'); ol.append(...BOTS[bot].steps.map(x => el('li', '', x))); if (!copied) ol.append(el('li', '', `if it wasn't copied, your link is ${c.link}`)); open(); talk(`now in the ${bot} tab.`, 'do these, then come back here.'); const next = pill('added it, grow my tree'); next.onclick = plan; end.replaceChildren(ol, row(next, link('open that page again', open)), note);
  };
  end.replaceChildren(which, row(code, go, link('no chatbot? use my open tabs', fromTabs)), note, words('small', "your chatbot sees your goals, to-dos, group names and tab titles, through sift's server. never page text or addresses."));
}

$('#skip').onclick = leave; $('#nah').onclick = leave; $('#show').onclick = () => { rest(); tour(); };
$('#home').hidden = here;
if (!here) $('#nah').textContent = 'just get sift';
if (here && location.hash === '#connect') leave();   // straight to the part where claude fills in the tree
else { document.body.classList.add('hey'); talk('hey!', here ? "i'm sift. thanks for getting me." : "i'm sift. want to see how it works?"); wait(1500).then(() => { if ($('#go').hidden) return; fly(spot($('#show'))).then(() => tap()); }); }
