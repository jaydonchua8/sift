// The tree on the new tab page: the step you're on, the outline you edit, and the tree that lights up as you finish things.
import './fresh.js';
import * as T from './tree.js';
import { getTree } from './focus-read.js';
import { $, el, HEX, still } from './toss.js';
import { chromeAIStatus } from './ai.js';
import { load, save } from './vault.js';
import { BOTS, theBot, useBot, PLAN, invite } from './link.js';
import { cherry, falling } from './bloom.js';
const send = m => chrome.runtime.sendMessage(m).catch(e => ({ error: e.message })), LIGHT = { ...HEX, green: '#2ea55a', blue: '#4a90f0', purple: '#a566e6', orange: '#e08328', pink: '#e2529d', cyan: '#1fa9b3', red: '#ea5a4f', yellow: '#cfa117', grey: '#8a8d92' };
const mine = await chrome.tabs.getCurrent(), folded = new Set((await chrome.storage.local.get('folded')).folded || []); let t = { nodes: [], now: null, parked: [] }, last = null, typing = null;
const note = text => { $('#treeNote').textContent = text || ''; clearTimeout(note.t); note.t = setTimeout(() => { $('#treeNote').textContent = ''; }, 12000); };
async function act(type, more = {}) { const r = await send({ type: 'tree:' + type, windowId: mine.windowId, ...more }); if (r?.error) note(r.error); await draw(); return r; }
const button = (cls, text, run, label) => { const b = el('button', cls, text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = run; return b; };

// starting a step opens the side panel too. chrome only allows that right inside the click
async function start(id) { chrome.sidePanel?.open({ windowId: mine.windowId }).catch(() => {}); last = null; const r = await act('focus', { id }); if (!r?.error && !r?.opened) note(`you're on it. open what you need, and it goes with "${r.name}".`); }
async function done(id) { const r = await act('done', { id }); if (r?.error) return; last = r; await draw(); }

function drawNow() {
  const box = $('#now'), n = t.now && T.node(t, t.now), c = T.count(t); box.className = n ? 'on-step' : ''; box.style.setProperty('--c', LIGHT[n ? T.colorOf(t, n.id) : 'grey']); box.replaceChildren();
  const line = (up, head, ...rest) => box.append(el('span', 'why', up), el('h2', '', head), ...rest), bar = (...b) => { const d = el('div', 'bar'); d.append(...b); return d; };
  if (n) {
    const after = T.next(t, n.id); line(T.path(t, n.id).slice(0, -1).map(x => x.name).join('  ›  ') || 'right now', n.name, bar(button('btn main', 'done', () => done(n.id)), ...(n.tabs?.length ? [button('btn', 'open its tabs', () => start(n.id))] : []), button('link', 'take a break', () => act('pause'))));
    if (after) box.append(el('p', 'then', `then: ${after.name}`));
  } else if (!c.all) return;
  else if (c.done === c.all) line(c.all === 1 ? 'all done' : `all ${c.all} steps done`, 'you grew the whole tree.', el('p', 'then', 'add a goal whenever you want to grow another one.'));
  else {
    const n = last?.next && T.node(t, last.next.id) && !T.node(t, last.next.id).done ? T.node(t, last.next.id) : T.next(t, null), won = last?.branches?.length;
    line(won ? `you finished ${last.branches.at(-1)}. next up` : T.path(t, n.id).slice(0, -1).map(x => x.name).join('  ›  ') || 'next up', n.name, bar(button('btn main', 'start', () => start(n.id))));
    if (won) box.append(el('p', 'then', T.path(t, n.id).slice(0, -1).map(x => x.name).join('  ›  ')));
  }
}
function row(n, deep) {
  const li = el('li'), line = el('div', 'n1'), leaf = T.isLeaf(t, n.id), below = T.kids(t, n.id), c = T.count(t, n.id), whole = leaf ? !!n.done : T.finished(t, n.id), what = el('button', 'what', n.name), tools = el('span', 'do'); li.style.setProperty('--c', LIGHT[T.colorOf(t, n.id)]); li.dataset.id = n.id;
  li.className = [deep ? '' : 'top1', whole && 'isdone', n.id === t.now && 'isnow', n.maybe && 'guess'].filter(Boolean).join(' '); what.type = 'button'; what.title = 'click to change it'; what.onclick = () => edit(li, what, n);
  if (below.length) { const b = button('open', '', () => { folded.has(n.id) ? folded.delete(n.id) : folded.add(n.id); chrome.storage.local.set({ folded: [...folded].slice(-300) }); draw(); }, `${folded.has(n.id) ? 'show' : 'hide'} what's under ${n.name}`); b.setAttribute('aria-expanded', !folded.has(n.id)); b.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2.500 4.500 3.500 3.500 3.500-3.500"/></svg>'; line.append(b); }
  else if (!n.maybe) { const b = button('tick', '', () => n.done ? act('undone', { id: n.id }) : done(n.id), `done with ${n.name}`); b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', !!n.done); line.append(b); }
  line.append(what); if (n.maybe) tools.append(button('link', 'add', () => act('accept', { id: n.id }), `add ${n.name}`), button('link', 'no', () => act('reject', { id: n.id }), `don't add ${n.name}`));
  else { if (leaf && !n.done && n.id !== t.now) tools.append(button('link', 'start', () => start(n.id), `start ${n.name}`)); tools.append(button('link', '+ step', () => { folded.delete(n.id); typing = n.id; draw(); }, `add a step under ${n.name}`), button('link', '↑', () => act('move', { id: n.id, by: -1 }), `move ${n.name} up`)); if (!leaf) line.append(el('span', 'some', `${c.done}/${c.all}`)); }
  line.append(tools); li.append(line);
  if ((below.length && !folded.has(n.id)) || typing === n.id) { const ul = el('ul'); if (!folded.has(n.id)) ul.append(...below.map(k => row(k, deep + 1))); if (typing === n.id) ul.append(adder(n)); li.append(ul); } return li;
}
function adder(n) {
  const li = el('li'), box = Object.assign(el('input'), { type: 'text', maxLength: 120, placeholder: `a step for ${n.name}` }); box.setAttribute('aria-label', box.placeholder); li.append(box); let over = false; box.onfocus = () => { editing = true; };
  box.onkeydown = async e => { if (e.isComposing) return; if (e.key === 'Escape') { over = true; editing = false; typing = null; draw(); } if (e.key === 'Enter') { e.preventDefault(); const name = T.tidy(box.value); over = true; editing = false; if (!name) { typing = null; return draw(); } await act('add', { name, in: n.id }); } };
  box.onblur = async () => { if (over) return; over = true; editing = false; typing = null; const name = T.tidy(box.value); name ? await act('add', { name, in: n.id }) : draw(); }; setTimeout(() => box.isConnected && box.focus()); return li;
}
let editing = false;
function edit(li, what, n) {
  const box = Object.assign(el('input'), { type: 'text', value: n.name, maxLength: 120 }), out = button('link', 'remove', () => { over = true; editing = false; act('remove', { id: n.id }); }, `remove ${n.name}${T.isLeaf(t, n.id) ? '' : ' and everything under it'}`); let over = false; editing = true; box.setAttribute('aria-label', 'change it');
  what.replaceWith(box); li.querySelector('.do').replaceChildren(out); li.querySelector('.do').style.opacity = 1; box.focus(); box.select(); const end = keep => { if (over) return; over = true; editing = false; const name = T.tidy(box.value); keep && name && name !== n.name ? act('rename', { id: n.id, name }) : draw(); };
  box.onkeydown = e => { if (!e.isComposing && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); end(e.key === 'Enter'); } }; out.onpointerdown = e => e.preventDefault(); box.onblur = () => end(true);
}

// ---- the picture. leaves are spread along the top in order, and every branch grows out of the one it belongs to ----
const NS = 'http://www.w3.org/2000/svg', make = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); return e; }; let lit = new Map(), bloomed = false;
const cut = (s, n) => s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
const LEAF = 'M0 0C-10 -6 -10 -20 0 -29C10 -20 10 -6 0 0Z';   // its base is at 0 0, right where the stem stops. 29 long and 15 wide
function picture() {
  const fig = $('#picture'); $('#tipbox')?.remove(); if (!t.nodes.length) return fig.replaceChildren();
  const W = Math.max(320, fig.clientWidth), H = Math.max(320, fig.clientHeight), svg = make('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `your tree, ${T.count(t).done} of ${T.count(t).all} steps done` }), all = T.steps({ ...t, nodes: t.nodes.map(({ maybe, ...n }) => n) }), deep = Math.max(1, ...all.map(n => T.path(t, n.id).length)), spot = new Map(), big = Math.max(.62, Math.min(1.9, 26 / Math.sqrt(all.length) / 5)), side = Math.max(34, 30 * big + 4), top = side, base = H - 14, rise = (base - top) * .3;
  all.forEach((n, i) => { const f = all.length > 1 ? i / (all.length - 1) : .5, bow = Math.sin(f * Math.PI), far = T.path(t, n.id).length / deep; spot.set(n.id, [side + f * (W - side * 2), base - rise - (base - top - rise) * (.3 + .4 * bow + .3 * far) * (.86 + .14 * (i % 2)) * (.72 + .28 * bow)]); });
  const root = [W / 2, base - rise * .8], place = (id, level) => { const under = T.kids(t, id); for (const k of under) place(k.id, level + 1); if (id === null || spot.has(id)) return; const pts = under.map(k => spot.get(k.id)), x = pts.reduce((a, p) => a + p[0], 0) / pts.length, low = Math.max(...pts.map(p => p[1])), k = level / deep; spot.set(id, [root[0] + (x - root[0]) * (.45 + .5 * k), Math.min(low + (under.some(k => !T.kids(t, k.id).length) ? 80 : 30) + 10 / level, root[1] + (low - root[1]) * k * .9)]); }; place(null, 0);
  const wood = make('g', {}), sap = make('g', {}), leaves = make('g', {}), words = make('g', {}), whole = T.count(t), size = n => Math.min(18, 3 + Math.sqrt(n) * 2.6), seen = new Map(), names = [], full = [], limbs = [], petal = big * .38;
  // limbs leave their fork early and then go nearly straight up, and forks sit well under their leaves, so a stem doesn't run behind the leaf next to it
  const limb = (key, [x0, y0], [x1, y1], w, c, share, faded) => { const b0 = `${x0 + (x1 - x0) * .15} ${y0 + (y1 - y0) * .4}`, b1 = `${x1 - (x1 - x0) * .1} ${y0 + (y1 - y0) * .35}`, d = faded ? `M${x1} ${y1}C${b1} ${b0} ${x0} ${y0}` : `M${x0} ${y0}C${b0} ${b1} ${x1} ${y1}`; const a = make('path', { d, class: 'wood', 'stroke-width': w }); if (faded) a.setAttribute('stroke-dasharray', '4 6'); wood.append(a); if (faded) return a;   // a faded one is drawn from its far end, so a whole dash always meets the leaf
    const b = make('path', { d, class: 'sap' + (share === 1 ? ' full' : ''), 'stroke-width': w, pathLength: 1, 'stroke-dasharray': '1 2' }); b.style.setProperty('--c', c); const was = still ? share : lit.get(key) ?? 0; b.style.strokeDashoffset = -(1 - was); b.style.opacity = share ? 1 : 0; sap.append(b); seen.set(key, share); if (was !== share) requestAnimationFrame(() => requestAnimationFrame(() => { b.style.strokeDashoffset = -(1 - share); })); return a; };
  limbs.push([limb('trunk', [W / 2, base], root, size(all.length) + 3, 'var(--ink)', whole.all ? whole.done / whole.all : 0), 0]);
  const go = (id, from) => { for (const n of T.kids(t, id)) {
    const p = spot.get(n.id), c = LIGHT[T.colorOf(t, n.id)], k = T.count(t, n.id), leaf = !T.kids(t, n.id).length, stem = limb(n.id, from, p, size(leaf ? 1 : T.steps(t, n.id).length || 1), c, n.maybe || !k.all ? 0 : k.done / k.all, n.maybe);
    limbs.push([stem, T.path(t, n.id).length, leaf ? 'leaf' : 'fork']); if (!leaf) full.push([...p, petal * 36, petal * 36]);   // room for a flower, so nothing has to move when it blooms
    if (leaf) { const turn = Math.atan2((p[1] - from[1]) * .65, (p[0] - from[0]) * .1) + Math.PI / 2, up = [Math.sin(turn), -Math.cos(turn)], long = 14.5 * big, wide = 7.5 * big, g = make('g', { class: ['leaf', n.done && 'lit', n.id === t.now && 'at', n.maybe && 'new'].filter(Boolean).join(' '), transform: `translate(${p[0]} ${p[1]}) rotate(${(turn * 180 / Math.PI).toFixed(1)}) scale(${big.toFixed(2)})`, tabindex: 0, role: 'button', 'aria-label': `${n.name}${n.done ? ', done' : ''}` }); g.style.setProperty('--c', c); g.append(make('path', { d: LEAF, pathLength: 60 }));   // it points the way its stem is going when it stops
      full.push([p[0] + up[0] * petal * 20, p[1] + up[1] * petal * 20, petal * 47, petal * 47]); full.push([p[0] + up[0] * long, p[1] + up[1] * long, Math.abs(up[0]) * long + Math.abs(up[1]) * wide, Math.abs(up[1]) * long + Math.abs(up[0]) * wide]);
      const show = () => { $('#tipbox')?.remove(); const b = el('div', '', `${n.name}${n.done ? ' (done)' : n.maybe ? ' (suggested)' : ''}`); b.id = 'tipbox'; b.style.left = Math.max(110, Math.min(W - 110, p[0])) + 'px'; b.style.top = Math.max(50, p[1] - 14) + 'px'; fig.append(b); }, hide = () => $('#tipbox')?.remove(), pick = () => { if (n.maybe) return act('accept', { id: n.id }); if (!n.done && n.id !== t.now) start(n.id); }; g.onpointerenter = g.onfocus = show; g.onpointerleave = g.onblur = hide; g.onclick = pick; g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }; leaves.append(g); }
    else { const level = T.path(t, n.id).length; if (level <= (all.length > 24 ? 1 : 2)) { const w = make('text', { class: level === 1 ? 'why1' : 'dim' }); w.textContent = cut(n.name, 30); words.append(w); names.push([w, stem, level, n.maybe]); } go(n.id, p); } } }; go(null, root);
  svg.append(wood, sap, leaves, words); fig.replaceChildren(svg); lit = seen;
  // a name goes beside its branch, just under the fork, on the outer side if there's room. it never sits on a branch, a leaf or another name, and never leaves the picture
  for (const p of wood.children) for (let d = 0, long = p.getTotalLength(), fat = p.getAttribute('stroke-width') / 2 + 2; d <= long; d += 6) { const q = p.getPointAtLength(d); full.push([q.x, q.y, fat, fat, p]); }
  const said = [];
  for (const [w, stem, level, faded] of names.sort((a, b) => a[2] - b[2])) {
    const b = w.getBBox(), half = b.width / 2, high = b.height / 2 - 1, long = stem.getTotalLength(), fat = stem.getAttribute('stroke-width') / 2 + 7; let at = null;
    for (const room of [6, 0]) for (let d = 0; d <= long * .75 && !at; d += 6)   // first with some room around the branches next to it, then without
      { const q = stem.getPointAtLength(faded ? d : long - d), out = q.x < W / 2 - 2 ? -1 : 1; for (const side of [out, -out]) for (const down of [high + 4, 0, -high]) { const me = [Math.max(half, Math.min(W - half, q.x + side * (half + fat))), q.y + down, half, high]; if (!at && full.every(o => { const more = o[4] && o[4] !== stem ? room : 0; return Math.abs(o[0] - me[0]) >= o[2] + me[2] + more || Math.abs(o[1] - me[1]) >= o[3] + me[3] + more; })) at = me; } }
    if (!at && level === 1) {   // a goal always has its name. with no room beside the branch it hangs on it like a tag, further down if another name is in the way
      const hang = d => { const q = stem.getPointAtLength(faded ? d : long - d); return [Math.max(half + 9, Math.min(W - half - 9, q.x)), q.y + petal * 34 + high + 6]; }; for (let d = 0; d <= long * .8 && !at; d += 4) { const me = hang(d); if (said.every(o => Math.abs(o[0] - me[0]) >= o[2] + half + 12 || Math.abs(o[1] - me[1]) >= o[3] + high + 9)) at = me; } at ??= hang(0);
      words.insertBefore(make('rect', { class: 'tag', x: at[0] - half - 8, y: at[1] - high - 5, width: half * 2 + 16, height: high * 2 + 10, rx: high + 5 }), w);
    }
    if (at) { const me = [at[0], at[1], half + 6, high + 2]; full.push(me); said.push(me); w.setAttribute('x', at[0]); w.setAttribute('y', at[1] - b.y - b.height / 2); } else w.remove();
  }
  // everything done: it turns to wood, and every leaf turns into a flower. that only plays once, and after that it's just there
  if (whole.all && whole.done === whole.all && !t.nodes.some(n => n.maybe)) {
    const once = !bloomed && !still, ends = limbs.filter(l => l[2] === 'leaf').map(([p]) => p.getPointAtLength(p.getTotalLength())), { html, late } = cherry(limbs, petal), bed = make('g', { class: 'bed' }), name = make('text', { class: 'grace', x: W / 2 + 20, y: base }); name.textContent = 'a touch of grace';
    svg.classList.add('wooden'); svg.classList.toggle('opening', once); [...leaves.children].forEach((g, i) => { g.style.setProperty('--late', late[i].toFixed(2) + 's'); g.append(make('circle', { cy: -7.6, r: 17 })); });   // the circle is there to point at, now that the leaf is gone
    bed.innerHTML = html + (once ? falling([...ends.keys()].sort((a, b) => a * 7 % ends.length - b * 7 % ends.length).map(i => [Math.round(ends[i].x), Math.round(ends[i].y)]), [...said, [W / 2 + 74, base - 5, 60, 9]]) : ''); svg.insertBefore(bed, words); bed.append(name); bloomed = true;
  } else bloomed = false;
}
let listed = !!(await chrome.storage.local.get('listed')).listed; $('#all').onclick = () => { listed = !listed; chrome.storage.local.set({ listed }); draw(); };
async function draw() {
  t = await getTree(); if (editing) return; const at = $('#outline').scrollTop, guess = t.nodes.filter(n => n.maybe).length, ends = t.nodes.filter(n => n.maybe && !T.kids(t, n.id).length).length; drawNow(); if (typing && !T.node(t, typing)) typing = null;
  $('#branches').replaceChildren(...T.kids(t, null).map(n => row(n, 0))); $('#outline').scrollTop = at; $('#maybe').hidden = !guess; $('#maybe p').textContent = `${ends} suggested step${ends === 1 ? '' : 's'}. nothing counts until you add it.`;
  // one thing at a time here too: a question when it's empty, the plan when there's one to look at, and otherwise just your step. the whole list is one click away
  const mode = !t.nodes.length ? 'fresh' : guess ? 'maybe' : 'step', c = T.count(t); if ($('#treeview').dataset.mode !== mode) { $('#treeview').dataset.mode = mode; planOpen(mode === 'fresh'); } $('#all').textContent = listed ? 'hide the list' : c.all === 1 ? 'see the list' : `see all ${c.all} steps`; $('#all').setAttribute('aria-expanded', listed); $('#outline').hidden = mode === 'step' && !listed && !typing; if (!$('#treeview').hidden) picture();
}
$('#goal').onsubmit = async e => { e.preventDefault(); const box = $('#goal input'), name = T.tidy(box.value); if (!name) return; box.value = ''; await act('add', { name }); typing = t.nodes.findLast(n => n.in === null)?.id; editing = false; draw(); };
$('#yes').onclick = () => act('accept'); $('#no').onclick = () => act('reject');
const planSay = text => { $('#plan .say').textContent = text; };
function planOpen(on) { $('#plan').hidden = !on; $('#planner').setAttribute('aria-expanded', on); if (!on) $('#hook').hidden = true; }
$('#planner').onclick = () => { planOpen($('#plan').hidden); if (!$('#plan').hidden) $('#wants').focus(); };
const wanted = () => { const w = $('#wants').value.trim(); if (!w) { planSay('write what you want to get done first.'); $('#wants').focus(); } return w; };
let waiting = 0;
$('#askClaude').onclick = async () => {
  const w = wanted(); if (!w) return;
  const c = await send({ type: 'chatState' }); if (!c.used) { const has = $('#code').value || await invite(); $('#code').value = has; $('#hook').hidden = false; $('#codeBox').hidden = c.on || !!has; if (!c.on) return planSay(''); }
  await save('wants', w.slice(0, 4000)); waiting = Date.now(); await navigator.clipboard.writeText(PLAN).catch(() => {}); planSay(BOTS[bot].fills ? `press send in ${bot}. the steps show up here by themselves.` : `paste into ${bot} and press send. the words are copied, and the steps show up here by themselves.`); chrome.tabs.create({ url: BOTS[bot].ask(PLAN) });
};
$('#hookGo').onclick = async () => { const c = await send({ type: 'chatOn', code: $('#code').value }); if (c.error) { $('#codeBox').hidden = false; return planSay(c.error); } $('#codeBox').hidden = true; await navigator.clipboard.writeText(c.link).catch(() => {}); planSay(''); $('#hookSteps').replaceChildren(...[...BOTS[bot].steps, `come back here and press plan it with ${bot}`].map(x => el('li', '', x))); $('#hookSteps').hidden = false; chrome.tabs.create({ url: BOTS[bot].add(c.link) }); };
let bot = await theBot(); const nameBot = () => { $('#planner').textContent = `plan something with ${bot}`; $('#askClaude').textContent = `plan it with ${bot}`; $('#hook b').textContent = `connect ${bot} once`; $('#hookGo').textContent = `connect ${bot}`; $('#hook .then').textContent = `${bot} will see your goals, to-dos, group names and tab titles, through sift's server. never page text or addresses.`; $('#hookSteps').hidden = true; for (const b of document.querySelectorAll('#which button')) b.setAttribute('aria-pressed', b.dataset.bot === bot); };
for (const b of document.querySelectorAll('#which button')) b.onclick = async () => { bot = b.dataset.bot; await useBot(bot); nameBot(); }; nameBot();
// without claude: chrome's ai or their key fills in the steps if there is one. if not, every line goes in as it is
const smart = async () => !!(await load('apiKey', '').catch(() => '')) || await chromeAIStatus() === 'available';
$('#fill').onclick = async () => { const w = wanted(); if (!w) return; $('#fill').disabled = true; planSay('one second...'); let r = await smart() ? await act('plan', { text: w }) : { error: 'no ai' }; if (r?.error) r = await act('paste', { text: w }); $('#fill').disabled = false; planSay(r?.error || ''); if (!r?.error) { $('#wants').value = ''; planOpen(false); } };
$('#fromTabs').onclick = async e => { const b = e.currentTarget; b.disabled = true; planSay('reading your tabs...'); const r = await send({ type: 'growTabs' }); b.disabled = false; planSay(r?.error || ''); if (!r?.error) planOpen(false); };
function show(view) { for (const b of document.querySelectorAll('#views button')) b.setAttribute('aria-pressed', b.dataset.view === view); $('#treeview').hidden = view !== 'tree'; $('main').hidden = view === 'tree'; view === 'tree' ? draw() : dispatchEvent(new Event('resize')); }
for (const b of document.querySelectorAll('#views button')) b.onclick = () => { chrome.storage.local.set({ view: b.dataset.view }); show(b.dataset.view); };
let soon = 0; const later = () => { clearTimeout(soon); soon = setTimeout(draw, 60); }; chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.tree) later(); if (area === 'local' && c.wants && !c.wants.newValue && waiting) { waiting = 0; $('#wants').value = ''; planSay(''); planOpen(false); note(`${bot} planned it. keep what you like.`); } }); addEventListener('resize', () => { if (!$('#treeview').hidden) later(); });
show((await chrome.storage.local.get('view')).view === 'tabs' ? 'tabs' : 'tree');
