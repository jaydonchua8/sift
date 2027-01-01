// The first thing people see. Everything in it is made up: it never reads tabs and never touches their real tree. The website uses the same file as its demo.
const $ = s => document.querySelector(s), here = !!globalThis.chrome?.runtime?.id, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, ms)), ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const pill = (text, cls = '') => { const b = el('button', 'pill ' + cls, text); b.type = 'button'; return b; };

// ---- three goals, four steps each. all of them are on the tree, and the one they pick goes first ----
const GOALS = [
  { goal: 'math hw', typed: 'math hw due friday', steps: ['watch the lecture', 'do problems 1 to 5', 'check my answers', 'turn it in'], tab: 'math lecture', board: ['2x + 6 = 14', '2x = 8', 'x = 4'], doing: 'you open your math lecture.', thing: 'your homework', back: 'your lecture', did: 'lecture over?' },
  { goal: 'cooking', typed: 'cook something besides ramen', steps: ['pick a recipe', 'write a shopping list', 'buy the ingredients', 'cook it'], tab: 'easy dinner recipes', page: [['', 'fried rice', ', 15 min'], ['', 'tomato pasta', ', 20 min'], ['', 'chicken tacos', ', 25 min'], ['', 'veggie curry', ', 30 min']], doing: 'you open some recipes.', thing: 'dinner', back: 'your recipes', did: 'picked one?' },
  { goal: 'job apps', typed: 'apply to 3 jobs', steps: ['update my resume', 'find 3 openings', 'apply to the first one', 'apply to the other 2'], tab: 'my resume', doing: 'you open your resume.', thing: 'your resume', back: 'your resume', did: 'resume done?' },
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
const bed = put(tree, 'g', { class: 'bed' }), names = NAMES.map(([x, y, side], i) => { const t = put(tree, 'text', { class: 'nm', x, y, 'text-anchor': side }); t.style.setProperty('--late', 1.2 + i * .12 + 's'); return t; });
const light = n => { leaves.forEach((l, i) => { if (i < n) l.style.transitionDelay = '0s'; l.classList.toggle('on', i < n); }); [...sap.children].forEach((p, i) => p.classList.toggle('on', i > 3 ? i - 4 < n : n >= (i ? i * 4 : 12))); };   // sap is the trunk, 3 branches, 12 stems. a branch fills in when its 4 leaves are lit
put(tree, 'text', { class: 'grace', x: 336, y: 576 }).textContent = 'a touch of grace';
let seen = '', me, PLAN, STEPS, kit; const choose = g => { me = g; PLAN = [g, ...GOALS.filter(x => x !== g)]; STEPS = PLAN.flatMap(p => p.steps.map(name => ({ why: p.goal, name }))); kit = {}; seen = ''; $('#work').textContent = g.tab; names.forEach((t, i) => { t.textContent = PLAN[i].goal; }); }; choose(GOALS[0]);

// ---- the arrow that shows you where to click ----
const cursor = $('#cursor'), at = { x: innerWidth / 2, y: innerHeight * .7 }; let mouse = null, chain = 0, beat = 0, aim = null;
addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; const r = $('#face').getBoundingClientRect(), a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); $('#eyes').setAttribute('transform', `translate(${(Math.cos(a) * 6).toFixed(1)} ${(Math.sin(a) * 5).toFixed(1)})`); });
const set = () => { cursor.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`; };
function fly(to, ms = 950) {   // leaves from your own mouse, in a curve, slow at both ends
  const me = ++chain; if (!cursor.classList.contains('on') && mouse && mode !== 'watch') Object.assign(at, mouse); cursor.classList.add('on'); const from = { ...at }, t0 = performance.now(), dx = to.x - from.x, dy = to.y - from.y;
  if (still) { Object.assign(at, to); set(); return Promise.resolve(); }
  return new Promise(ok => { const go = now => { if (me !== chain) return ok(); const t = Math.min(1, Math.max(0, (now - t0) / ms)), k = ease(t), lift = Math.sin(k * Math.PI) * .12; at.x = from.x + dx * k - dy * lift; at.y = from.y + dy * k + dx * lift; set(); t < 1 ? requestAnimationFrame(go) : ok(); }; requestAnimationFrame(go); });
}
const spot = e => { const r = e.getBoundingClientRect(); return { x: r.right - 11, y: r.top + r.height * .7 }; };   // the round end of the button, so the arrow doesn't cover the words
const tap = async () => { cursor.classList.remove('tap'); void cursor.offsetWidth; cursor.classList.add('tap'); await wait(170); cursor.classList.remove('tap'); };
const track = () => { if (aim) { Object.assign(at, spot(aim)); set(); } }; addEventListener('resize', track); addEventListener('scroll', track);
const rest = () => { aim = null; clearInterval(beat); chain++; cursor.classList.remove('on'); };
async function point(target) {   // flies there and keeps tapping until rest()
  clearInterval(beat); aim = null; let me = ++chain; const { top, bottom } = target.getBoundingClientRect(); if (top < 0 || bottom > innerHeight) { target.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' }); await wait(500); if (me !== chain) return false; }   // only on very low windows
  me = chain + 1; await fly(spot(target)); if (me !== chain) return false; aim = target; track(); if (mode === 'try') target.focus({ preventScroll: true }); tap(); beat = setInterval(tap, 1700); return true;
}

// ---- it's one or the other: you click through it yourself, or it plays like a video. every scene can be left at any time, and turn says which one is on ----
let mode = '', turn = 0, scene = 0, paused = false, left = () => {}; const next = $('#next');
const read = async ms => { const me = turn; let last = performance.now(); while (ms > 0 && me === turn) { await wait(Math.min(ms, 50)); const t = performance.now(); if (!paused && !document.hidden) ms -= t - last; last = t; } return me !== turn; };   // stops counting while it's paused. says true when they've gone somewhere else
let said = 0; const slow = () => Math.max(700, Math.min(6500, 1100 + ($('#say').textContent.length + $('#sub').textContent.length) * 42) - (performance.now() - said));   // long enough to read what it says
// waits until one of these is clicked and says which. in the video the arrow clicks the first one
async function press(target, pause = 900, any = [target]) {
  const me = turn; let hit = null, over; const clicked = new Promise(r => { over = r; }), on = e => { hit = e.currentTarget; over(); }; left = over; if (mode === 'try') for (const b of any) b.addEventListener('click', on);
  (async () => { if (await read(mode === 'watch' ? Math.max(pause, slow()) : pause) || hit || !await point(target) || mode === 'try') return; if (await read(650)) return; target.classList.add('tap'); await tap(); target.classList.remove('tap'); hit = target; over(); })();
  await clicked; for (const b of any) b.removeEventListener('click', on); if (me !== turn) return null; rest(); return hit;
}
// nothing to click in this one, so next takes you on. the video goes on by itself
const onward = async (pause = 1400, least = 0) => { if (mode === 'watch') return !await read(Math.max(least, slow())); next.classList.remove('off'); return !!await press(next, pause); };

// ---- what it says ----
const talk = (text, sub = '') => { said = performance.now(); $('#say').textContent = text; $('#sub').textContent = sub; const box = $('#say').parentElement; box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); };
const paint = bg => { const s = document.body.style, dark = bg === INK; s.setProperty('--bg', bg); s.setProperty('--fg', dark ? '#fff' : INK); document.body.classList.toggle('dark', dark); }, PEACH = '#ffdfcb', BLUE = '#a9d4f5', INK = '#141210', bars = $('#bars');
const page = n => [...bars.children].forEach((b, i) => { b.classList.toggle('on', i < n); b.disabled = !mode || i >= n && mode === 'try'; });
const side = (...x) => { const box = $('#side'), was = [...box.children]; for (const e of x) e.classList.toggle('new', !was.includes(e)); box.replaceChildren(...x); }, row = (...x) => { const r = el('div', 'row'); r.append(...x); return r; };   // what was already there stays where it is. only what's new moves in
const list = () => { const u = el('ul', 'steps'); PLAN.forEach((p, i) => { const t = el('li', 't', p.goal); if (i) t.append(el('span', '', `${p.steps.length} steps`)); u.append(t, ...i ? [] : p.steps.map(n => el('li', '', n))); }); return u; };
const card = (n, ...x) => side(...kit[n] ||= [el('p', '', STEPS[n].why), el('b', 'big', STEPS[n].name)], ...x), then = n => el('p', '', 'then: ' + STEPS[n].name), doing = on => { const r = kit.doing ||= row(pill('done'), then(1)); r.firstChild.disabled = !on; return r; };

// the fake browser: the tree, the page you're working on, or the app that distracted you
const line = (n, cls = '') => { const i = el('i', cls); if (n) i.style.width = n + '%'; return i; }, tabs = { tree: $('.tb.me'), work: $('#work'), stray: $('#stray') };
const bring = t => { clearTimeout(t.away); t.classList.remove('bye'); t.hidden = false; void t.offsetWidth; t.classList.add('on'); }, drop = t => { clearTimeout(t.away); t.classList.remove('bye', 'on'); t.hidden = true; };
const shut = (t, to) => { const a = t.getBoundingClientRect(), b = to.getBoundingClientRect(); t.style.setProperty('--x', b.left + b.width / 2 - a.left - a.width / 2 + 'px'); t.style.setProperty('--y', b.top + b.height / 2 - a.top - a.height / 2 + 'px'); t.classList.add('bye'); t.away = setTimeout(drop, 700, t); };   // the tab flies to where it went
function show(what) {
  for (const n in tabs) tabs[n].classList.toggle('cur', n === what); const s = $('#site'), key = what + me.goal; tree.style.display = what === 'tree' ? '' : 'none'; if (what === 'tree') { s.hidden = true; seen = key; return; } if (seen === key) return; seen = key; s.hidden = true; void s.offsetWidth; s.hidden = false; s.replaceChildren();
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

// ---- the story. every scene sets up all it needs, so you can walk into it from either side. again means you came back to it ----
const BOTH = ['work', 'stray']; let kept = false;   // kept: they said they need instagram right now
function stage(ch, { bg = BLUE, see = 'tree', up = [], lit = 0, grown = true, sure = grown, run = false, bloom = false } = {}) {
  paint(bg); page(ch); if (grown && !tree.classList.contains('grown')) leaves.forEach((l, i) => { l.style.transitionDelay = 1.4 + i * .05 + 's'; });
  for (const [name, on] of Object.entries({ grown, sure, run, bloom })) tree.classList.toggle(name, on); document.body.classList.toggle('night', bloom); light(lit); if (bloom) for (const l of leaves) l.style.transitionDelay = '';   // each leaf goes when its flower comes
  for (const n of BOTH) if (up.includes(n)) bring(tabs[n]); else if (!tabs[n].classList.contains('bye')) drop(tabs[n]); show(see);
}
const SCENES = [
  { ch: 1, async go() {   // pick something
    stage(1, { bg: PEACH, grown: false }); talk('what do you want to get done first?', 'pick one. in the real thing you type your own.');
    const picks = GOALS.map((g, i) => pill(g.goal, i ? 'soft' : '')), three = row(...picks); three.classList.add('three'); side(three); const hit = await press(picks[0], 900, picks); if (hit) choose(GOALS[picks.indexOf(hit)]); return hit;
  } },
  { ch: 1, async go(again) {   // then type it
    stage(1, { bg: PEACH, grown: false }); const box = el('div', 'now'), plan = pill('make my tree'), text = PLAN.map(p => p.typed).join('\n'); box.id = 'box'; plan.disabled = true; side(box, plan); talk('type it however you want.', "one goal or ten, it doesn't have to be neat. here are three.");
    if (still || again) box.textContent = text; else { if (await read(450)) return; for (const c of text) { box.textContent += c; if (await read(c === '\n' ? 260 : 34)) return; } } box.classList.remove('now'); plan.disabled = false; return press(plan, 700);
  } },
  { ch: 2, go(again) {   // it becomes a tree
    stage(2, { bg: PEACH, sure: false }); talk('it breaks into small steps.', 'each branch is something to get done, each leaf is a step. sift writes them, and you change what you want.'); const all = pill('add them all'); side(list(), all); return press(all, again ? 900 : 2600);
  } },
  { ch: 3, go() {   // one step
    stage(3); talk('now do one step at a time.', 'just this one. the rest can wait.'); const start = pill('start'); card(0, start); return press(start, 1200);
  } },
  { ch: 3, go() {
    stage(3, { see: 'work', up: ['work'] }); card(0, doing()); talk(me.doing, 'that tab goes with this step now. anything else you open for it does too.'); return onward(2600);
  } },
  { ch: 3, go() {   // you get distracted. first what you did, then what sift does about it
    stage(3, { see: 'stray', up: BOTH }); card(0, doing()); talk('then you get bored.', `so you open ${AWAY}. it has nothing to do with ${me.thing}.`); return onward(2400);
  } },
  { ch: 4, async go() {
    stage(4, { bg: INK, see: 'stray', up: BOTH }); talk('sift notices, and asks.', "if you don't need it right now, it gets saved for later."); const no = pill('no, save it for later'), yes = pill('yes', 'soft');
    side(el('p', '', 'your step: ' + STEPS[0].name), el('b', 'big', 'do you need this right now?'), row(no, yes)); const hit = await press(no, 1600, [no, yes]); kept = hit === yes; return hit;
  } },
  { ch: 4, go(again) {
    const away = !kept && !again; stage(4, { bg: INK, see: kept ? 'stray' : 'work', up: kept || away ? BOTH : ['work'] }); const note = el('p', 'saved', (kept ? 'kept with this step: ' : 'saved for later: ') + AWAY); card(0, doing(), note); if (away) shut(tabs.stray, note);
    talk(...kept ? ['ok, it stays open.', 'you decide what you need.'] : ['saved for later, and out of the way.', `no clutter. you're back on ${me.back}.`]); return onward(2200);
  } },
  { ch: 5, go() {   // finish it. its tabs close, the same as in the real one
    stage(5, { up: kept ? BOTH : ['work'] }); card(0, doing(true)); talk(me.did + ' press done.', 'its tab closes and its leaf lights up.'); return press(kit.doing.firstChild, 1000);
  } },
  { ch: 5, async go(again) {
    stage(5, { up: again ? [] : kept ? BOTH : ['work'], lit: +again }); const b = pill('done'); b.disabled = true; if (!again) { shut(tabs.work, leaves[0]); if (kept) shut(tabs.stray, leaves[0]); } card(1, row(b, then(2))); talk('one leaf lit. here comes the next step.'); if (!again && await read(450)) return; light(1); return onward(1800, 2600);
  } },
  { ch: 5, pass: true, async go() {   // the rest goes by quickly
    stage(5, { lit: 1, run: true }); talk('keep going until the whole tree is lit.', 'one step at a time, and only the tabs you need.'); const bits = [el('p'), el('b', 'big'), el('p')];
    for (let i = 2; i < 12; i++) { light(i); [STEPS[i].why, STEPS[i].name, `${i} of 12 done`].forEach((x, j) => { bits[j].textContent = x; }); if (i === 2) side(...bits); if (await read(i % 4 ? 330 - i * 10 : 460)) return; } light(12); return !await read(800);
  } },
  { ch: 5, go() {   // and then it blooms
    stage(5, { bg: INK, lit: 12, bloom: true }); side(); talk('finish your steps, and it blooms.', '12 of 12 done. then you grow another one.'); return onward(3400, 7000);
  } },
];
async function play(i, again = false) { const me = ++turn; left(); rest(); hold(false); scene = i; next.classList.toggle('off', mode === 'try'); if (await SCENES[i].go(again) && me === turn) i + 1 < SCENES.length ? play(i + 1) : finish(); }
const hold = on => { paused = on; next.textContent = mode === 'watch' ? on ? 'play' : 'pause' : 'next'; document.body.classList.toggle('held', on); };
const visible = on => { for (const x of ['#go', '#win', '#end', '#skip', '#nav']) $(x).hidden = !on.includes(x); };
let planted = false; const plant = async () => { if (planted) return; planted = true; const b = await import('./bloom.js'), limbs = [...wood.children], c = b.bloom(limbs.map((p, i) => [p, i ? i < 4 ? 1 : 2 : 0, i ? i < 4 ? 'fork' : 'leaf' : ''])); c.late.forEach((s, i) => leaves[i].style.setProperty('--late', s.toFixed(2) + 's')); bed.innerHTML = c.html + b.falling([4, 11, 0, 5, 10, 1, 9, 2].map(i => TIPS[i]), [[136, 425, 75, 20], [392, 318, 75, 20], [484, 425, 75, 20], [440, 568, 106, 18]]); };   // the boxes are the three names and the words at the bottom
function begin(how) { mode = how; ended = false; document.body.classList.remove('hey'); document.body.classList.toggle('watch', how === 'watch'); $('#back').classList.remove('off'); visible(['#win', '#skip', '#nav']); scrollTo(0, 0); plant().catch(() => {}); play(0); }
function hey() {
  turn++; left(); rest(); mode = ''; ended = false; hold(false); paint('#ff6a26'); document.body.classList.remove('night', 'watch'); document.body.classList.add('hey'); visible(['#go']); talk('hey!', here ? "i'm sift. tell me what you want to get done, and i'll keep you and your tabs on one small step at a time." : "i'm sift. want to see how it works?"); const me = turn;
  wait(1500).then(() => { if (me === turn) fly(spot($('#try'))).then(() => tap()); });
}
function back() { if (ended && mode) { ended = false; visible(['#win', '#skip', '#nav']); return play(SCENES.length - 1, true); } let i = scene - 1; if (!mode || i < 0) return hey(); while (SCENES[i].pass) i--; play(i, true); }
for (let i = 0; i < 6; i++) { const b = el('button'); b.type = 'button'; b.append(el('i')); b.setAttribute('aria-label', `part ${i + 1} of 6`); b.onclick = () => { const to = SCENES.findIndex(s => s.ch === i + 1); if (to < 0) return finish(); ended = false; visible(['#win', '#skip', '#nav']); play(to, true); }; bars.append(b); }
next.addEventListener('click', () => { if (mode === 'watch') hold(!paused); }); $('#back').onclick = back;
addEventListener('keydown', e => {
  if (!mode || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input,textarea')) return; const k = e.key;
  if (k === 'ArrowLeft' || k === 'Backspace') { e.preventDefault(); back(); } else if (ended) return; else if (k === 'ArrowRight') { e.preventDefault(); if (mode === 'watch') scene + 1 < SCENES.length ? play(scene + 1, true) : finish(); else aim?.click(); } else if (k === ' ' && mode === 'watch') { e.preventDefault(); hold(!paused); }
});
let ended = false;
async function finish() {
  if (ended) return; ended = true; const me = ++turn; left(); rest(); hold(false); next.classList.add('off'); $('#back').classList.toggle('off', here && !mode); page(6); document.body.classList.remove('hey', 'night'); paint('#ff6a26'); visible(['#end', '#nav']); const end = $('#end');
  if (!here) { talk('your turn.', 'play with it right here, or add it to chrome in about two minutes.'); const get = pill('get sift'), again = el('button', 'text', 'play with it'); again.type = 'button'; get.onclick = () => { location.href = 'install.html'; }; again.onclick = () => { location.href = 'play.html'; }; end.replaceChildren(row(get, again)); return; }
  const { agreed } = await chrome.storage.local.get('agreed'); if (me !== turn) return; if (agreed !== 2) await ok(end); last(end, () => me !== turn);   // gone: they went back into the tour while this was loading
}
// the same words as the popup, and the same yes
async function ok(end) {
  const { READS, allow, asks } = await import('./ok.js'), next = await asks(); talk("your turn. here's what i do first.", ''); const dl = el('dl');
  for (const [t, d] of READS) { const q = el('div'); q.append(el('dt', '', t), el('dd', '', d)); dl.append(q); }
  const yes = pill('ok, sounds good'), no = el('button', 'text', 'not now'); no.type = 'button'; end.replaceChildren(dl, ...(next ? [el('p', 'small', next)] : []), row(yes, no));
  return new Promise(r => { yes.onclick = async () => { await allow(); r(); }; no.onclick = r; });
}
// then straight to a tree. claude fills it in, or their open tabs do
async function last(end, gone) {
  const { BOTS, theBot, useBot, FIRST, invite } = await import('./link.js'), send = m => chrome.runtime.sendMessage(m).catch(e => ({ error: e.message }));
  const me = await chrome.tabs.getCurrent(), home = () => { location.href = 'newtab.html?open'; }, words = (cls, t) => el('p', cls, t), link = (t, run) => { const b = el('button', 'text', t); b.type = 'button'; b.onclick = run; return b; };
  await chrome.storage.local.set({ view: 'tree', newtab: true }); const set = setup => chrome.storage.local.set({ setup }); const { agreed } = await chrome.storage.local.get('agreed'); if (gone()) return;
  if (agreed !== 2) { talk('ok. come back whenever.', ''); const open = pill('open my tree'); open.onclick = home; return end.replaceChildren(open); }
  const note = words('bad', ''), oops = r => { note.textContent = r?.error || ''; return !!r?.error; }; note.setAttribute('role', 'status');
  let done = false; const grown = async () => { if (done) return; done = true; await chrome.tabs.update(me.id, { active: true }).catch(() => {}); home(); };
  const fromTabs = async e => { const b = e?.currentTarget; if (b) { b.disabled = true; b.textContent = 'reading your tabs...'; } const r = await send({ type: 'growTabs' }); if (!oops(r)) return grown(); if (gone()) return; type(r.error); };
  // no chatbot, no problem: they say what they want, and get steps to start from
  const type = why => { set('none');
    talk('what do you want to get done?', typeof why === 'string' ? why : "one thing or ten, however you want."); const box = Object.assign(el('textarea'), { id: 'wants', rows: 4, maxLength: 12000, placeholder: 'math hw due friday\ncook something besides ramen\napply to 3 jobs' }), go = pill('make my tree'); box.setAttribute('aria-label', 'what do you want to get done?');
    go.onclick = async () => { if (!box.value.trim()) return box.focus(); go.disabled = true; const r = await send({ type: 'tree:starter', text: box.value }); go.disabled = false; note.className = r?.care ? 'small' : 'bad'; if (r?.care) { note.textContent = r.care; return; } if (!oops(r)) grown(); }; box.onkeydown = e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); go.click(); } }; note.textContent = ''; end.replaceChildren(box, row(go, link('use my open tabs instead', fromTabs)), note); box.focus();
  };
  const watch = () => chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.tree) grown(); });
  let bot = await theBot(); const plan = async () => { set(bot); watch(); if (!BOTS[bot].fills) await navigator.clipboard.writeText(FIRST).catch(() => {}); chrome.tabs.create({ url: BOTS[bot].ask(FIRST) }); talk(BOTS[bot].fills ? `press send in ${bot}.` : `paste into ${bot} and send.`, `${BOTS[bot].fills ? '' : 'the words are already copied. '}if it asks to use sift, say yes. your tree shows up here by itself.`); end.replaceChildren(row(link(`open ${bot} again`, () => chrome.tabs.create({ url: BOTS[bot].ask(FIRST) })), link('do it without a chatbot', type)), note); };
  const was = await send({ type: 'chatState' }); if (gone()) return; if (was.used) return plan();
  talk("let's grow your tree.", 'pick the chatbot you already use. it fills in the steps from what you have open and what it knows about you.');
  const code = Object.assign(el('input'), { id: 'code', type: 'text', maxLength: 60, placeholder: 'invite code', autocomplete: 'off', spellcheck: false, value: await invite() }), go = pill('connect ' + bot), which = row(...Object.keys(BOTS).map(n => { const b = pill(n, n === bot ? '' : 'soft'); b.dataset.bot = n; b.setAttribute('aria-pressed', n === bot); b.onclick = async () => { bot = n; await useBot(n); for (const x of which.children) { x.classList.toggle('soft', x !== b); x.setAttribute('aria-pressed', x === b); } go.textContent = 'connect ' + n; }; return b; })); which.id = 'which'; which.setAttribute('role', 'group'); which.setAttribute('aria-label', 'pick your chatbot'); code.setAttribute('aria-label', 'invite code'); code.hidden = was.on || !!code.value;
  go.onclick = async () => {
    if (!code.hidden && !code.value.trim()) { oops({ error: 'paste the invite code you got with sift.' }); return code.focus(); }
    go.disabled = true; const c = await send({ type: 'chatOn', code: code.value }); go.disabled = false; if (oops(c)) { code.hidden = false; if (c.full) code.value = ''; return; }
    const copied = await navigator.clipboard.writeText(c.link).then(() => true, () => false); const open = () => chrome.tabs.create({ url: BOTS[bot].add(c.link) }), ol = el('ol', 'how'); ol.append(...BOTS[bot].steps.map(x => el('li', '', x))); if (!copied) ol.append(el('li', '', `if it wasn't copied, your link is ${c.link}`)); open(); talk(`now in the ${bot} tab.`, 'do these, then come back here.'); const next = pill('added it, grow my tree'); next.onclick = plan; end.replaceChildren(ol, row(next, link('open that page again', open)), note);
  };
  end.replaceChildren(which, row(code, go, link("i don't use a chatbot", type)), note, words('small', "your chatbot sees your goals, to-dos, group names and tab titles, through sift's server. never page text or addresses."));
}

$('#skip').onclick = $('#nah').onclick = finish; $('#try').onclick = () => begin('try'); $('#watch').onclick = () => begin('watch');
$('#home').hidden = here; if (!here) $('#nah').textContent = 'just get sift';
if (here && location.hash === '#connect') finish();   // straight to the part where claude fills in the tree
else if (['#try', '#watch'].includes(location.hash)) begin(location.hash.slice(1));
else hey();
