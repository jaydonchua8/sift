// The tree on the new tab page: the step you're on, the outline you edit, and the tree that lights up as you finish things.
import './fresh.js';
import * as T from './tree.js';
import { getTree, getForest } from './focus-read.js';
import { $, el, still } from './toss.js';
import { chromeAIStatus } from './ai.js';
import { load, save } from './vault.js';
import { BOTS, theBot, useBot, PLAN, invite } from './link.js';
import { paint, snapshot, LIGHT } from './paint.js';
import { KINDS } from './bloom.js';
const send = m => chrome.runtime.sendMessage(m).catch(e => ({ error: e.message }));
const mine = await chrome.tabs.getCurrent(), folded = new Set((await chrome.storage.local.get('folded')).folded || []); let t = { nodes: [], now: null, parked: [] }, last = null, typing = null, forest = [], old = null;   // old: the finished tree you're looking back at
const note = text => { $('#treeNote').textContent = text || ''; clearTimeout(note.t); note.t = setTimeout(() => { $('#treeNote').textContent = ''; }, 12000); };
async function act(type, more = {}) { const r = await send({ type: 'tree:' + type, windowId: mine.windowId, ...more }); if (r?.error) note(r.error); await draw(); return r; }
const button = (cls, text, run, label) => { const b = el('button', cls, text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = run; return b; };

// starting a step opens the side panel too. chrome only allows that right inside the click
async function start(id) { chrome.sidePanel?.open({ windowId: mine.windowId }).catch(() => {}); last = null; const r = await act('focus', { id }); if (!r?.error && !r?.opened) note(`you're on it. open what you need, and it goes with "${r.name}".`); }
async function done(id) { note(''); const r = await act('done', { id }); if (r?.error) return; last = r; await draw(); }

function drawNow() {
  const box = $('#now'), n = t.now && T.node(t, t.now), c = T.count(t); box.className = n ? 'on-step' : ''; box.style.setProperty('--c', LIGHT[n ? T.colorOf(t, n.id) : 'grey']); box.replaceChildren();
  const line = (up, head, ...rest) => box.append(el('span', 'why', up), el('h2', '', head), ...rest), bar = (...b) => { const d = el('div', 'bar'); d.append(...b); return d; };
  if (old) return drawOld(line, bar);
  if (n) {
    const after = T.next(t, n.id); line(T.path(t, n.id).slice(0, -1).map(x => x.name).join('  ›  ') || 'right now', n.name, bar(button('btn main', 'done', () => done(n.id)), ...(n.tabs?.length ? [button('btn', 'open its tabs', () => start(n.id))] : []), button('link', 'take a break', () => act('pause'))));
    if (after) box.append(el('p', 'then', `then: ${after.name}`));
  } else if (!c.all) return;
  else if (c.done === c.all) line(c.all === 1 ? 'all done' : `all ${c.all} steps done`, 'you grew the whole tree.', bar(button('btn main', 'plant it', () => plant())), el('p', 'then', 'it goes in your forest, and you start a new one.'));
  else {
    const n = last?.next && T.node(t, last.next.id) && !T.node(t, last.next.id).done ? T.node(t, last.next.id) : T.next(t, null), won = last?.branches?.length;
    line(won ? `you finished ${last.branches.at(-1)}. next up` : T.path(t, n.id).slice(0, -1).map(x => x.name).join('  ›  ') || 'next up', n.name, bar(button('btn main', 'start', () => start(n.id))));
    if (won) box.append(el('p', 'then', T.path(t, n.id).slice(0, -1).map(x => x.name).join('  ›  ')));
    const when = k => Math.max(...T.steps(t, k.id).map(s => s.done)), goal = T.kids(t, null).filter(k => T.finished(t, k.id)).sort((a, b) => when(b) - when(a))[0]; if (goal) box.append(button('link plantlink', `plant "${goal.name}" in your forest`, () => plant(goal)));
  }
}
function row(n, deep) {
  const li = el('li'), line = el('div', 'n1'), leaf = T.isLeaf(t, n.id), below = T.kids(t, n.id), c = T.count(t, n.id), whole = leaf ? !!n.done : T.finished(t, n.id), what = el('button', 'what', n.name), tools = el('span', 'do'); li.style.setProperty('--c', LIGHT[T.colorOf(t, n.id)]); li.dataset.id = n.id;
  li.className = [deep ? '' : 'top1', whole && 'isdone', n.id === t.now && 'isnow', n.maybe && 'guess'].filter(Boolean).join(' '); what.type = 'button'; what.title = 'click to change it'; what.onclick = () => edit(li, what, n);
  if (below.length) { const b = button('open', '', () => { folded.has(n.id) ? folded.delete(n.id) : folded.add(n.id); chrome.storage.local.set({ folded: [...folded].slice(-300) }); draw(); }, `${folded.has(n.id) ? 'show' : 'hide'} what's under ${n.name}`); b.setAttribute('aria-expanded', !folded.has(n.id)); b.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2.500 4.500 3.500 3.500 3.500-3.500"/></svg>'; line.append(b); }
  else if (!n.maybe) { const b = button('tick', '', () => n.done ? act('undone', { id: n.id }) : done(n.id), `done with ${n.name}`); b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', !!n.done); line.append(b); }
  line.append(what); if (n.maybe) tools.append(button('link', 'add', () => act('accept', { id: n.id }), `add ${n.name}`), button('link', 'no', () => act('reject', { id: n.id }), `don't add ${n.name}`));
  else { if (leaf && !n.done && n.id !== t.now) tools.append(button('link', 'start', () => start(n.id), `start ${n.name}`)); tools.append(button('link', '+ step', () => { folded.delete(n.id); typing = n.id; draw(); }, `add a step under ${n.name}`), button('link', '↑', () => act('move', { id: n.id, by: -1 }), `move ${n.name} up`)); if (!deep && whole) tools.prepend(button('link', 'plant it', () => plant(n), `plant ${n.name} in your forest`)); if (!leaf) line.append(el('span', 'some', `${c.done}/${c.all}`)); }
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

// ---- the picture, and your forest ----
const mem = { lit: new Map(), bloomed: false }, day = at => new Date(at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }).toLowerCase(), MANY = { cherry: 'cherry blossoms', lily: 'lilies', daisy: 'daisies', 'forget-me-not': 'forget-me-nots', camellia: 'camellias', buttercup: 'buttercups' };
const span = x => { const all = T.steps(x).map(n => n.done), a = Math.min(...all), b = Math.max(...all), days = Math.max(1, Math.round((b - a) / 864e5)); return { n: all.length, words: `${all.length} step${all.length === 1 ? '' : 's'}, ${day(a) === day(b) ? day(b) : `${day(a)} to ${day(b)}`}`, days }; };
const flower = () => t.kind || KINDS[forest.length % KINDS.length];   // a different one each time, until you've seen them all
let drawn = '';
function picture() {
  const fig = $('#picture'), sig = JSON.stringify([fig.clientWidth, fig.clientHeight, old?.id, old ? 0 : [t.now, flower()], (old || t).nodes.map(n => [n.id, n.in, n.name, !!n.done, n.maybe, n.color])]); if (sig === drawn && fig.firstElementChild) return; drawn = sig;   // nothing to see changed, so whatever is moving gets to finish
  if (old) return paint(fig, old, { kind: old.kind, planted: true }); if (!t.nodes.length) return fig.replaceChildren(); paint(fig, t, { mem, kind: flower(), pick: n => { if (n.maybe) return act('accept', { id: n.id }); if (!n.done && n.id !== t.now) start(n.id); } }); }
// the same tree on both sides of a change glides from one place to the other
let gliding = false;
async function glide(from, change, to) {
  if (still || !document.startViewTransition || document.hidden) return change(); gliding = true; if (from) from.style.viewTransitionName = 'tree';
  const v = document.startViewTransition(async () => { await change(); if (from) from.style.viewTransitionName = ''; const e = to(); if (e) e.style.viewTransitionName = 'tree'; }); await v.finished.catch(() => {}); const e = to(); if (e) e.style.viewTransitionName = ''; gliding = false;
}
async function plant(goal = null) {
  const svg = $('#picture svg'); gliding = true; const r = await send({ type: 'tree:plant', id: goal?.id }); gliding = false; if (r?.error) return note(r.error); last = null; forest = await getForest(); const x = forest.at(-1);
  if (goal) { await draw(); return note(`${goal.name} is in your forest now, and it bloomed into ${MANY[x.kind]}.`); }
  newest = true; await glide(svg, () => show('forest'), () => $(`#row [data-id="${x.id}"] svg`));
}
let newest = true;   // the row starts at its newest tree, and goes back there when you plant one
async function drawForest() {
  t = await getTree(); forest = await getForest(); $('#views [data-view=forest]').hidden = false; const steps = forest.reduce((n, x) => n + T.steps(x).length, 0), c = T.count(t), room = Math.max(170, $('#forest').clientHeight - 170), row = $('#row'), jobs = []; $('#forest .top p').textContent = `${forest.length} tree${forest.length === 1 ? '' : 's'}, ${steps} step${steps === 1 ? '' : 's'}`;
  const plot = (x, name, small, run, kind) => { const li = el('li', 'plot'), b = button('', '', run), fig = el('span', 'tree'), is = el('span', 'is'), n = T.steps(x).length, W = Math.round(Math.min(420, 112 + Math.sqrt(n) * 42)), H = Math.round(Math.min(room, 150 + Math.sqrt(n) * 62)); if (x.id) li.dataset.id = x.id; fig.style.cssText = `width:${W}px;height:${H}px`; is.style.maxWidth = W + 28 + 'px'; is.append(el('span', '', name), el('small', '', small)); b.append(fig, is); li.append(b); jobs.push(() => paint(fig, x, { W, H, kind, small: true, planted: !!x.at })); return li; };
  const list = forest.map(x => plot(x, T.called(x), day(x.at), () => look(x), x.kind)); if (c.all) list.push(plot(T.real(t), 'growing now', `${c.done} of ${c.all} done`, () => glide($('#row li:nth-last-child(2) svg'), () => show('tree'), () => $('#picture svg')), flower()));
  else { const li = el('li', 'plot'), b = button('', '', () => { show('tree'); $('#wants').focus(); }), is = el('span', 'is'); is.append(el('span', '', 'start a new one')); b.append(el('span', 'seed', '+'), is); li.append(b); list.push(li); }
  const at = newest ? 1e6 : row.scrollLeft; newest = false; row.replaceChildren(el('li', 'rest'), ...list, el('li', 'rest')); for (const job of jobs) job(); row.scrollLeft = at;
}
const look = x => glide($(`#row [data-id="${x.id}"] svg`), () => { old = x; return show('tree'); }, () => $('#picture svg'));
const back = () => { const x = old; old = null; clearTimeout(film); film = 0; return glide($('#picture svg'), () => show('forest'), () => $(`#row [data-id="${x.id}"] svg`)); };
function drawOld(line, bar) {
  const x = old, s = span(x), more = el('div', 'more'), pic = button('btn', 'save as a picture', async () => { pic.disabled = true; try { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await snapshot(x, { kind: x.kind, name: T.called(x), line: s.words })), download: `${T.called(x).replace(/[^\w ]+/g, '').trim().replace(/ +/g, '-').slice(0, 50) || 'tree'}.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); } catch (e) { note(e.message); } pic.disabled = false; });
  line(`planted ${day(x.at)}`, T.called(x), bar(button('btn main', 'watch it grow', () => replay(x)), pic), el('p', 'then', `${s.words}. it bloomed into ${MANY[x.kind]}.`)); more.append(button('link', 'back to your forest', back), button('link', 'put it back in my tree', async () => { const r = await send({ type: 'tree:dig', id: x.id }); if (r?.error) return note(r.error); old = null; show('tree'); })); const gone = button('link', 'remove it', async () => { if (gone.dataset.sure) { await send({ type: 'tree:cut', id: x.id }); return back(); } gone.dataset.sure = 1; gone.textContent = 'really remove it? this can\'t be undone'; setTimeout(() => { delete gone.dataset.sure; gone.textContent = 'remove it'; }, 5000); }); more.append(gone); $('#now').append(more);
}
// from the first step to the last, in the order you really did them, with the day each one got done
let film = 0;
function replay(x) {
  drawn = ''; const { film: f } = paint($('#picture'), x, { kind: x.kind, planted: true, again: true }); if (!f) return; clearTimeout(film); const from = performance.now(), why = el('span', 'why', day(f.order[0].done)), what = el('h2', '', ' '); $('#now').replaceChildren(why, what, button('link', 'skip', () => { clearTimeout(film); film = 0; draw(); })); let shown = null;
  (function tick() { const s = (performance.now() - from) / 1000; if (old !== x) return; const n = f.order.findLast(n => f.ends.get(n.id) <= s + .1); if (n && n !== shown) { shown = n; why.textContent = day(n.done); what.textContent = n.name; } if (s > f.over + 3.4) { film = 0; return draw(true); } film = setTimeout(tick, 120); })();
}
let listed = !!(await chrome.storage.local.get('listed')).listed; $('#all').onclick = () => { listed = !listed; chrome.storage.local.set({ listed }); draw(); };
async function draw(left = false) {   // left: only the words, the picture is already right
  t = await getTree(); forest = await getForest(); $('#views [data-view=forest]').hidden = !forest.length; if (editing) return; if (old) { $('#treeview').dataset.mode = 'planted'; drawNow(); if (left !== true) picture(); return; } const at = $('#outline').scrollTop, guess = t.nodes.filter(n => n.maybe).length, ends = t.nodes.filter(n => n.maybe && !T.kids(t, n.id).length).length; drawNow(); if (typing && !T.node(t, typing)) typing = null;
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
function show(view) { note(''); for (const b of document.querySelectorAll('#views button')) b.setAttribute('aria-pressed', b.dataset.view === (old ? 'forest' : view)); $('#treeview').hidden = view !== 'tree'; $('main').hidden = view !== 'tabs'; $('#forest').hidden = view !== 'forest'; if (view === 'tree') return draw(); if (view === 'forest') return drawForest(); dispatchEvent(new Event('resize')); }
for (const b of document.querySelectorAll('#views button')) b.onclick = () => { const view = b.dataset.view; if (old && view === 'forest') return back(); old = null; if (view !== 'forest') chrome.storage.local.set({ view }); show(view); };
let soon = 0; const later = () => { clearTimeout(soon); soon = setTimeout(() => { if (gliding || film && old) return; $('#forest').hidden ? draw() : drawForest(); }, 60); }; addEventListener('keydown', e => { if (e.key === 'Escape' && old) back(); }); chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && (c.tree || c.forest)) later(); if (area === 'local' && c.wants && !c.wants.newValue && waiting) { waiting = 0; $('#wants').value = ''; planSay(''); planOpen(false); note(`${bot} planned it. keep what you like.`); } }); addEventListener('resize', () => { if (!$('#treeview').hidden || !$('#forest').hidden) later(); });
show(location.hash === '#forest' ? 'forest' : (await chrome.storage.local.get('view')).view === 'tabs' ? 'tabs' : 'tree');
