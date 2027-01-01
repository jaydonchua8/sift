// The tree on the new tab page: the step you're on, the outline you edit, and the tree that lights up as you finish things.
import './fresh.js';
import * as T from './tree.js';
import { getTree, getForest } from './focus-read.js';
import { $, el, icon, still } from './toss.js';
import { guide, look as guideLook } from './setup.js';
import { chromeAIStatus } from './ai.js';
import { load, save } from './vault.js';
import { BOTS, theBot, useBot, PLAN, invite } from './link.js';
import { paint, snapshot, LIGHT } from './paint.js';
import { KINDS } from './bloom.js';
import { needed, askOk, allow } from './ok.js';
import { BLIND } from './tabs.js';
const send = m => chrome.runtime.sendMessage(m).catch(e => ({ error: e.message }));
const mine = await chrome.tabs.getCurrent(), folded = new Set((await chrome.storage.local.get('folded')).folded || []); let t = { nodes: [], now: null, parked: [] }, last = null, typing = null, forest = [], old = null, asked = false;   // old: the finished tree you're looking back at
// one line under everything else, and a way back when there is one
const note = (text, undo, run) => { note.of = null; const b = undo && button('link', undo, async () => { note(''); await run(); }); $('#treeNote').replaceChildren(text || '', ...(b ? [' ', b] : [])); clearTimeout(note.t); note.t = setTimeout(() => { $('#treeNote').textContent = ''; }, undo ? 20000 : 12000); }, some = n => `${n} tab${n === 1 ? '' : 's'}`;
async function act(type, more = {}) { const r = await send({ type: 'tree:' + type, windowId: mine.windowId, ...more }); if (needed(r)) return await askOk() ? act(type, more) : r; if (r?.error) note(r.error); await draw(); return r; }
const drop = async (type, more, said) => { const r = await act(type, more); if (!r?.error) note(said, 'undo', () => act('undo')); };
const button = (cls, text, run, label) => { const b = el('button', cls, text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = run; return b; };

// starting a step opens the side panel too. chrome only allows that right inside the click
async function start(id) { chrome.sidePanel?.open({ windowId: mine.windowId }).catch(() => {}); last = null; const r = await act('focus', { id }); if (!r?.error) endTour(); }
async function done(id) { note(''); const r = await act('done', { id }); if (r?.error) return; last = r; await draw(); const said = [r.closed && `closed ${some(r.closed)}.`, r.blind ? `${some(r.typed)} stayed open. ${BLIND}` : r.along ? `${some(r.along)} came along to this step.` : r.typed ? `you typed something in ${some(r.typed)}, so ${r.typed === 1 ? 'it' : 'they'} stayed open.` : ''].filter(Boolean).join(' '); if (said) r.blind ? note(said, 'let it look', allow) : r.closed ? note(said, 'bring them back', () => act('reopen')) : note(said); }
// ready-made steps for one that's already there. with none for it, they type their own
async function breakDown(id) { const r = await act('break', { id }); if (r?.error || r?.made) return; folded.delete(id); typing = id; await draw(); if (!listed) $('#outline').scrollIntoView({ block: 'nearest' }); note("i don't know the steps for that one. type the first one."); }

// the tabs that go with a step, right under it. that's what a step is for
const sites = (n, most = 4) => { const s = el('span', 'sites'); s.append(...(n.tabs || []).slice(0, most).map(x => icon(x.url))); if (n.tabs?.length) s.title = n.tabs.map(x => x.title).join('\n'); return s; };
async function drawTabs(box, n) {
  const open = n.group == null ? [] : await chrome.tabs.query({ groupId: n.group }).catch(() => []), ul = el('ul'); if (!box.isConnected) return;
  box.replaceChildren(el('b', '', 'tabs for this step')); if (!open.length) return box.append(el('p', '', 'none yet. open what you need, and it shows up here.'));
  ul.append(...open.slice(0, 6).map(x => { const li = el('li'), b = button('', '', () => chrome.tabs.update(x.id, { active: true })); b.append(icon(x.url || ''), el('span', '', x.title || 'new tab')); li.append(b); return li; })); box.append(ul); if (open.length > 6) box.append(el('p', '', `and ${open.length - 6} more`));
}
function drawNow() {
  const box = $('#now'), n = t.now && T.node(t, t.now), c = T.count(t), had = box.contains(document.activeElement); queueMicrotask(() => { if (had && !box.contains(document.activeElement)) box.querySelector('.btn.main')?.focus({ preventScroll: true }); }); box.className = n ? 'on-step' : ''; box.style.setProperty('--c', LIGHT[n ? T.colorOf(t, n.id) : 'grey']); box.replaceChildren();
  const line = (up, head, ...rest) => box.append(el('span', 'why', up), el('h2', '', head), ...rest), bar = (...b) => { const d = el('div', 'bar'); d.append(...b); return d; };
  if (old) return drawOld(line, bar);
  if (n) {
    const after = T.next(t, n.id); line(T.path(t, n.id).slice(0, -1).map(x => x.name).join('  ›  ') || 'right now', n.name, bar(button('btn main', 'done', () => done(n.id)), ...(n.tabs?.length ? [button('btn', 'go to its tabs', () => start(n.id))] : []), button('link', 'take a break', () => act('pause'))));
    const has = el('div', 'has'); box.append(has); drawTabs(has, n); if (after) box.append(el('p', 'then', `then: ${after.name}`));
  } else if (!c.all) return;
  else if (c.done === c.all) line(c.all === 1 ? 'all done' : `all ${c.all} steps done`, 'you grew the whole tree.', bar(button('btn main', 'plant it', () => plant())), el('p', 'then', 'your forest keeps every tree you finish. then you start a new one here.'));
  else {
    const ok = id => { const x = id && T.node(t, id); return x && !x.done && T.isLeaf(t, id) ? x : null; }, rest = ok(t.paused), n = rest || ok(last?.next?.id) || T.next(t, null), won = !rest && last?.branches?.length, up = T.path(t, n.id).slice(0, -1).map(x => x.name).join('  ›  ');
    line(rest ? "you're on a break" : won ? `you finished ${last.branches.at(-1)}. next up` : up || 'next up', n.name, bar(button('btn main', rest ? 'keep going' : 'start', () => start(n.id)), ...(n.in === null && !rest ? [button('link', 'break it down', () => breakDown(n.id), `break ${n.name} down into steps`)] : [])));
    const k = n.tabs?.length, p = el('p', 'then', rest ? `open whatever you want, i won't ask about it.${k ? ` this step's ${k === 1 ? 'tab is' : `${k} tabs are`} waiting for you.` : ''}` : k ? `${some(k)} you have open ${k === 1 ? 'goes' : 'go'} with this step.` : 'press start, and the tabs you open stay with this step.'); if (k) p.prepend(sites(n)); box.append(p);
    if (won) box.append(el('p', 'then', T.path(t, n.id).slice(0, -1).map(x => x.name).join('  ›  ')));
    const when = k => Math.max(...T.steps(t, k.id).map(s => s.done)), goal = T.kids(t, null).filter(k => T.finished(t, k.id)).sort((a, b) => when(b) - when(a))[0]; if (goal) box.append(button('link plantlink', `"${goal.name}" is done. plant it in your forest`, () => plant(goal)), el('p', 'then tight', 'your forest keeps what you finish.'));
  }
}
const bin = (run, label) => { const b = button('bin', '', run, label); b.title = label; b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.500 4.500h11M6 4.500V2.800h4v1.700M4 4.500l.7 9h6.600l.7-9M6.700 7v4M9.300 7v4"/></svg>'; return b; };
function row(n, deep) {
  const li = el('li'), line = el('div', 'n1'), leaf = T.isLeaf(t, n.id), below = T.kids(t, n.id), c = T.count(t, n.id), whole = leaf ? !!n.done : T.finished(t, n.id), what = el('button', 'what', n.name), tools = el('span', 'do'); li.style.setProperty('--c', LIGHT[T.colorOf(t, n.id)]); li.dataset.id = n.id;
  li.className = [deep ? '' : 'top1', whole && 'isdone', n.id === t.now && 'isnow', n.maybe && 'guess'].filter(Boolean).join(' '); what.type = 'button'; what.title = 'click to change it'; what.onclick = () => edit(li, what, n);
  if (below.length) { const b = button('open', '', () => { folded.has(n.id) ? folded.delete(n.id) : folded.add(n.id); chrome.storage.local.set({ folded: [...folded].slice(-300) }); draw(); }, `${folded.has(n.id) ? 'show' : 'hide'} what's under ${n.name}`); b.setAttribute('aria-expanded', !folded.has(n.id)); b.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2.500 4.500 3.500 3.500 3.500-3.500"/></svg>'; line.append(b); }
  else if (!n.maybe) { const b = button('tick', '', () => n.done ? act('undone', { id: n.id }) : done(n.id), `done with ${n.name}`); b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', !!n.done); line.append(b); }
  line.append(what); if (n.maybe) tools.append(button('link', 'add', () => act('accept', { id: n.id }), `add ${n.name}`), bin(() => act('reject', { id: n.id }), `don't add ${n.name}`));
  else { if (leaf && !n.done && n.id !== t.now) tools.append(button('link', 'start', () => start(n.id), `start ${n.name}`)); if (leaf && !n.done && !deep) tools.append(button('link', 'break it down', () => breakDown(n.id), `break ${n.name} down into steps`)); tools.append(button('link', '+ step', () => { folded.delete(n.id); typing = n.id; draw(); }, `add a step under ${n.name}`), button('link', '↑', () => act('move', { id: n.id, by: -1 }), `move ${n.name} up`)); if (!deep && whole) tools.prepend(button('link', 'plant it', () => plant(n), `plant ${n.name} in your forest`)); if (!leaf) line.append(el('span', 'some', `${c.done}/${c.all}`)); }
  if (leaf && n.tabs?.length) line.append(sites(n)); line.append(tools); li.append(line);
  if ((below.length && !folded.has(n.id)) || typing === n.id) { const ul = el('ul'); if (!folded.has(n.id)) ul.append(...below.map(k => row(k, deep + 1))); if (typing === n.id) ul.append(adder(n)); li.append(ul); } return li;
}
function adder(n) {
  const li = el('li'), box = Object.assign(el('input'), { type: 'text', maxLength: 120, placeholder: `a step for ${n.name}` }); box.setAttribute('aria-label', box.placeholder); li.append(box); let over = false; box.onfocus = () => { editing = true; };
  box.onkeydown = async e => { if (e.isComposing) return; if (e.key === 'Escape') { over = true; editing = false; typing = null; draw(); } if (e.key === 'Enter') { e.preventDefault(); const name = T.tidy(box.value); over = true; editing = false; if (!name) { typing = null; return draw(); } await act('add', { name, in: n.id }); } };
  box.onblur = async () => { if (over) return; over = true; editing = false; typing = null; const name = T.tidy(box.value); name ? await act('add', { name, in: n.id }) : draw(); }; setTimeout(() => box.isConnected && box.focus()); return li;
}
let editing = false;
function edit(li, what, n) {
  const box = Object.assign(el('input'), { type: 'text', value: n.name, maxLength: 120 }), out = button('link', 'remove', () => { over = true; editing = false; const all = T.steps(t, n.id).length; drop('remove', { id: n.id }, `removed "${n.name}"${T.isLeaf(t, n.id) ? '' : ` and its ${all === 1 ? 'step' : `${all} steps`}`}.`); }, `remove ${n.name}${T.isLeaf(t, n.id) ? '' : ' and everything under it'}`); let over = false; editing = true; box.setAttribute('aria-label', 'change it');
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
let seer = null;   // a big forest would take seconds to draw, so only the trees you can see, and the ones right next to them, are there
async function drawForest() {
  t = await getTree(); forest = await getForest(); $('#views [data-view=forest]').hidden = false; const steps = forest.reduce((n, x) => n + T.steps(x).length, 0), c = T.count(t), room = Math.max(170, $('#forest').clientHeight - 170), row = $('#row'), jobs = new Map(); $('#forest .top p').textContent = `${forest.length} tree${forest.length === 1 ? '' : 's'}, ${steps} step${steps === 1 ? '' : 's'}`;
  const plot = (x, name, small, run, kind) => { const li = el('li', 'plot'), b = button('', '', run), fig = el('span', 'tree'), is = el('span', 'is'), n = T.steps(x).length, W = Math.round(Math.min(420, 112 + Math.sqrt(n) * 42)), H = Math.round(Math.min(room, 150 + Math.sqrt(n) * 62)); if (x.id) li.dataset.id = x.id; fig.style.cssText = `width:${W}px;height:${H}px`; is.style.maxWidth = W + 28 + 'px'; is.append(el('span', '', name), el('small', '', small)); b.append(fig, is); li.append(b); jobs.set(li, on => on ? fig.firstElementChild || paint(fig, x, { W, H, kind, small: true, planted: !!x.at }) : fig.replaceChildren()); return li; };
  const list = forest.map(x => plot(x, T.called(x), day(x.at), () => look(x), x.kind)); if (c.all) list.push(plot(T.real(t), 'growing now', `${c.done} of ${c.all} done`, () => glide($('#row li:nth-last-child(2) svg'), () => show('tree'), () => $('#picture svg')), flower()));
  else { const li = el('li', 'plot'), b = button('', '', () => { show('tree'); $('#wants').focus(); }), is = el('span', 'is'); is.append(el('span', '', 'start a new one')); b.append(el('span', 'seed', '+'), is); li.append(b); list.push(li); }
  const at = newest ? 1e6 : row.scrollLeft; newest = false; row.replaceChildren(el('li', 'rest'), ...list, el('li', 'rest')); row.scrollLeft = at; const box = row.getBoundingClientRect(); seer?.disconnect(); seer = new IntersectionObserver(all => { for (const e of all) jobs.get(e.target)?.(e.isIntersecting); }, { root: row, rootMargin: `0px ${Math.round(box.width)}px` });
  for (const [li, job] of jobs) { const r = li.getBoundingClientRect(); if (r.right > box.left - box.width && r.left < box.right + box.width) job(true); seer.observe(li); }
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
  t = await getTree(); forest = await getForest(); $('#views [data-view=forest]').hidden = !forest.length; if (note.of && note.of !== t.now) note(''); if (editing) return; if (old) { $('#treeview').dataset.mode = 'planted'; drawNow(); if (left !== true) picture(); return; } const at = $('#outline').scrollTop, guess = t.nodes.filter(n => n.maybe).length, ends = t.nodes.filter(n => n.maybe && !T.kids(t, n.id).length).length; drawNow(); if (typing && !T.node(t, typing)) typing = null;
  drawUnsure(); $('#branches').replaceChildren(...T.kids(t, null).map(n => row(n, 0))); $('#outline').scrollTop = at; $('#maybe').hidden = !guess; { const k = t.nodes.filter(n => n.maybe).reduce((a, n) => a + (n.tabs?.length || 0), 0); $('#maybe p').textContent = `${ends} step${ends === 1 ? '' : 's'}. click one to change it, or the trash can to drop it.${k ? ` ${some(k)} you have open already go${k === 1 ? 'es' : ''} with ${ends === 1 ? 'it' : 'them'}.` : ''}`; }
  // one thing at a time here too: a question when it's empty, the plan when there's one to look at, and otherwise just your step. the whole list is one click away
  if (setting === 'first' && t.nodes.length && !$('#setup .guide')) setting = false;   // a tree turned up in the meantime, so the question can wait
  const mode = setting || !t.nodes.length && !ready && !forest.length ? 'setup' : !t.nodes.length ? 'fresh' : guess ? 'maybe' : 'step', c = T.count(t); if (mode === 'setup' && !setting) setUp(true); $('#setup').hidden = mode !== 'setup'; if ($('#treeview').dataset.mode !== mode) { $('#treeview').dataset.mode = mode; planOpen(mode === 'fresh'); } $('#all').textContent = listed ? 'hide the list' : c.all === 1 ? 'see the list' : `see all ${c.all} steps`; $('#all').setAttribute('aria-expanded', listed); $('#outline').hidden = mode === 'step' && !listed && !typing; if (!$('#treeview').hidden) picture(); if (mode === 'step' && !toured && !t.now && c.all && !c.done) tour(); else if (mode !== 'step') hideTour();
}
$('#goal').onsubmit = async e => { e.preventDefault(); const box = $('#goal input'), name = T.tidy(box.value); if (!name) return; box.value = ''; await act('add', { name }); $('#goal input').focus(); };   // ready for the next one
// their own words, with what's in the plan in bold. nothing they typed just disappears, and what it missed is one click away
async function drawUnsure() {
  const { unsure = [] } = await chrome.storage.session.get('unsure'), box = $('#unsure'), more = !old && t.nodes.length && unsure.some(x => x.name && !x.on), plan = t.nodes.some(n => n.maybe), had = box.contains(document.activeElement);
  if (!more) asked = false; else if (!plan || unsure.some(x => x.likely)) asked = true; box.hidden = !asked; $('#leftout').hidden = !more || asked; if (!asked) return;   // only their feelings left over? then it's one click away, and out of the way
  $('#unsure .words').replaceChildren(...unsure.map((x, i) => { const s = el('span', x.on ? 'on' : x.name ? `add${x.likely ? ' likely' : ''}` : '', x.t); if (!x.name || x.on) return s; const add = () => act('unsure', { i }); s.role = 'button'; s.tabIndex = 0; s.setAttribute('aria-label', `add ${x.name}`); s.onclick = add; s.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); add(); } }; return s; })); if (had) box.querySelector('.add')?.focus();
}
$('#leftout').onclick = async () => { asked = true; await drawUnsure(); $('#unsure .add')?.focus(); }; $('#unsure .link').onclick = () => act('unsure');
$('#yes').onclick = async () => { await act('accept'); act('unsure'); }; $('#no').onclick = async () => { await drop('reject', {}, 'threw them out.'); act('unsure'); };
const planSay = text => { $('#plan .say').textContent = text; };
function planOpen(on) { $('#plan').hidden = !on; $('#planner').setAttribute('aria-expanded', on); }
$('#planner').onclick = () => { planOpen($('#plan').hidden); if (!$('#plan').hidden) $('#wants').focus(); };
const wanted = () => { const w = $('#wants').value.trim(); if (!w) { planSay('write what you want to get done first.'); $('#wants').focus(); } return w; };
let waiting = 0, bot = await theBot(), { setup: ready, chatUsed: used, toured } = await chrome.storage.local.get(['setup', 'chatUsed', 'toured']), setting = false, linked = false; ready ||= used ? bot : '';
// what's connected decides which button is the big one. with nothing connected, the one that works right away is
function nameBot() {
  const on = linked && (!!used || ready === bot), ask = $('#askClaude'), fill = $('#fill'); fill.textContent = on ? `make it without ${bot}` : 'make my tree'; $('#planner').textContent = on ? `plan something with ${bot}` : 'plan something new'; ask.textContent = `plan it with ${bot}`; fill.className = on ? 'link' : 'btn main'; ask.className = on ? 'btn main' : 'link'; fill.parentElement.prepend(on ? ask : fill);
  $('#bots').textContent = on ? used ? `${bot} is connected` : `planning with ${bot}` : 'connect claude, chatgpt or gemini';
}
const isLinked = async () => { const c = await send({ type: 'chatState' }); linked = !!c?.on; used = c?.used; nameBot(); return c; };
$('#askClaude').onclick = async () => {
  const w = wanted(); if (!w) return; await save('wants', w.slice(0, 12000)); if (!(await isLinked()).on) return setUp();
  waiting = Date.now(); await navigator.clipboard.writeText(PLAN).catch(() => {}); planSay(BOTS[bot].fills ? `press send in ${bot}. the steps show up here by themselves.` : `paste into ${bot} and press send. the words are copied, and the steps show up here by themselves.`); if (!used) $('#plan .say').append(' ', button('link', `${bot} can't find sift?`, () => setUp())); chrome.tabs.create({ url: BOTS[bot].ask(PLAN) });
};
// ---- the first thing anybody sees: which chatbot, or none. it's also where the link at the bottom goes ----
async function setUp(first = false) {
  setting = first ? 'first' : true; hideTour(); guideLook(); const box = $('#setup'), say = el('p', 'say'), code = Object.assign(el('input'), { id: 'code', type: 'text', maxLength: 60, placeholder: 'sift-xxxxxx-xxxxxx', autocomplete: 'off', spellcheck: false }), label = el('label', '', 'invite code'), which = el('div', 'which'), go = button('btn main', '', null), again = ready, finish = async to => { ready = to; await chrome.storage.local.set({ setup: to }); await chrome.storage.session.remove('guide'); setting = false; await isLinked(); await draw(); const had = await load('wants', ''); if (had && !$('#wants').value) $('#wants').value = had; if (!$('#plan').hidden) $('#wants').focus(); };
  label.append(code); label.id = 'codeBox'; say.setAttribute('role', 'status'); which.setAttribute('role', 'group'); which.setAttribute('aria-label', 'pick your chatbot'); const name = () => { go.textContent = `connect ${bot}`; for (const b of which.children) b.setAttribute('aria-pressed', b.dataset.bot === bot); };
  which.append(...Object.keys(BOTS).map(n => { const b = button('btn', n, async () => { bot = n; await useBot(n); name(); nameBot(); }); b.dataset.bot = n; return b; })); name();
  go.onclick = async () => {
    say.textContent = ''; if (!label.hidden && !code.value.trim()) { say.textContent = 'paste the code you got with sift first. no code? you can do this later.'; return code.focus(); }
    go.disabled = true; let c = await send({ type: 'chatOn', code: code.value }); if (needed(c)) c = await askOk() ? await send({ type: 'chatOn', code: code.value }) : {}; go.disabled = false; if (!c.link) { if (c.error) { say.textContent = c.error; label.hidden = false; if (c.full) code.value = ''; } return; }
    linked = true; await navigator.clipboard.writeText(c.link).catch(() => {}); const url = BOTS[bot].add(c.link), open = () => chrome.tabs.create({ url }), back = () => finish(bot); await chrome.storage.session.set({ guide: { bot, url, at: Date.now() } }); chrome.sidePanel?.open({ windowId: mine.windowId }).catch(() => {});
    box.replaceChildren(el('h2', '', `now in the ${bot} tab.`), guide(bot, { done: back, again: open })); open();
  };
  const bar = el('div', 'bar'); bar.append(go, button('link', again ? 'go back' : "i don't use one", () => finish(again || 'none')));
  box.replaceChildren(el('h2', '', 'which chatbot do you use?'), el('p', 'lede', 'it writes your steps using what it already knows about you. you can also skip this and use sift without one.'), which, label, bar, say, el('p', 'small', "it sees your goals, to-dos, group names and tab titles, through sift's server. never page text or addresses."));
  const c = await send({ type: 'chatState' }); code.value = await invite(); label.hidden = !!c.on || !!code.value; if ($('#treeview').dataset.mode !== 'setup') draw();
}
$('#bots').onclick = () => setUp(); chrome.storage.onChanged.addListener((c, area) => { if (area === 'session' && c.guide && !c.guide.newValue && setting && $('#setup .guide')) { ready = bot; setting = false; chrome.storage.local.set({ setup: bot }); isLinked().then(draw); } });   // they finished it in the side panel
// ---- a short walk around your own tree, once. it points at things and never covers them, and a click anywhere else ends it ----
const TOUR = [['#now', 'this is your step.', 'just do this one. the rest can wait.'], ['#picture', 'this is everything you said.', 'each branch is something to get done. each leaf is a step, and it fills in when you finish.'], ['#now .btn.main', 'press start.', "the tabs you open stay with this step. open something that doesn't fit, and i ask if you need it."]];
let stop = null; const hideTour = () => { stop?.(); stop = null; }, endTour = () => { hideTour(); if (!toured) { toured = true; chrome.storage.local.set({ toured }); } };
function tour(at = 0) {
  hideTour(); const [to, head, text] = TOUR[at], target = $(to); if (!target || $('#treeview').hidden) return; const card = el('div', 'coach'), bar = el('div', 'bar'), last = at === TOUR.length - 1; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', head);
  bar.append(button('btn', last ? 'got it' : 'next', () => last ? endTour() : tour(at + 1)), el('span', '', `${at + 1} of ${TOUR.length}`)); card.append(el('b', '', head), el('p', '', text), bar); document.body.append(card); target.classList.add('shown');
  const put = () => { const e = $(to); if (!e) return; e.classList.add('shown'); const r = e.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight, pic = to === '#picture', x = pic ? r.left + 8 : Math.min(r.left, innerWidth - w - 12), y = pic ? r.top + 8 : to === '#now' && r.top - h - 14 > 8 ? r.top - h - 14 : r.bottom + 14; card.style.left = Math.max(12, x) + 'px'; card.style.top = Math.max(8, Math.min(innerHeight - h - 8, y)) + 'px'; }; put(); addEventListener('resize', put); const keep = setInterval(put, 250);
  const off = e => { if (!card.contains(e.target)) endTour(); }; addEventListener('pointerdown', off, true); stop = () => { removeEventListener('pointerdown', off, true); removeEventListener('resize', put); clearInterval(keep); card.remove(); for (const x of document.querySelectorAll('.shown')) x.classList.remove('shown'); };
}
$('#around').onclick = () => T.count(t).all && !old ? tour() : chrome.tabs.create({ url: 'welcome.html' });
$('#wants').onkeydown = e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('#plan .btn.main').click(); } };
// without claude: chrome's ai or their key fills in the steps if there is one. if not, there are ready-made ones to start from
const smart = async () => !!(await load('apiKey', '').catch(() => '')) || await chromeAIStatus() === 'available';
$('#fill').onclick = async () => {
  const w = wanted(); if (!w) return; $('#fill').disabled = true; $('#plan').classList.add('busy'); planSay('writing your steps...'); const slow = setTimeout(() => planSay("still writing. if it takes too long, i'll use my own steps."), 5000);
  let r = await smart() && !(await import('./starter.js')).HURT.test(w) ? await act('plan', { text: w }) : { error: 'no ai' }; if (r?.error) { note(''); r = await act('starter', { text: w }); }
  clearTimeout(slow); $('#plan').classList.remove('busy'); $('#fill').disabled = false; planSay(r?.error || r?.care || ''); if (!r?.error && !r?.care) { $('#wants').value = ''; chrome.storage.local.remove('wants'); planOpen(false); }
};
$('#fromTabs').onclick = async e => { const b = e.currentTarget; b.disabled = true; planSay('reading your tabs...'); let r = await send({ type: 'growTabs' }); if (needed(r) && await askOk()) r = await send({ type: 'growTabs' }); b.disabled = false; planSay(needed(r) ? '' : r?.error || ''); if (!r?.error) planOpen(false); };
function show(view) { note(''); hideTour(); for (const b of document.querySelectorAll('#views button')) b.setAttribute('aria-pressed', b.dataset.view === (old ? 'forest' : view)); $('#treeview').hidden = view !== 'tree'; $('main').hidden = view !== 'tabs'; $('#forest').hidden = view !== 'forest'; if (view === 'tree') return draw(); if (view === 'forest') return drawForest(); dispatchEvent(new Event('resize')); }
await isLinked();
for (const b of document.querySelectorAll('#views button')) b.onclick = () => { const view = b.dataset.view; if (old && view === 'forest') return back(); old = null; if (view !== 'forest') chrome.storage.local.set({ view }); show(view); };
let soon = 0; const later = () => { clearTimeout(soon); soon = setTimeout(() => { if (gliding || film && old) return; $('#forest').hidden ? draw() : drawForest(); }, 60); }; addEventListener('keydown', e => { if (e.key === 'Escape' && old) back(); }); chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && (c.tree || c.forest)) later(); if (area === 'local' && c.wants && !c.wants.newValue && waiting) { waiting = 0; $('#wants').value = ''; planSay(''); planOpen(false); note(`${bot} planned it. keep what you like.`); } }); addEventListener('resize', () => { if (!$('#treeview').hidden || !$('#forest').hidden) later(); });
show(location.hash === '#forest' ? 'forest' : (await chrome.storage.local.get('view')).view === 'tabs' ? 'tabs' : 'tree');
