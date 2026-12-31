import './fresh.js';
import { readSaved, readOpen, split } from './board.js';
import { getTree } from './focus-read.js';
import { $, el, icon, s, wait, still, HEX, BALL, REST, perform, fold } from './toss.js';
import { why } from './tabs.js';
import { toldExtras } from './extras.js';
import { chromeAIStatus, downloadChromeAI } from './ai.js';
const send = msg => chrome.runtime.sendMessage(msg).catch(e => ({ error: e.message })), say = text => { $('#note').textContent = text || ''; clearTimeout(say.t); say.t = setTimeout(() => { $('#note').textContent = ''; }, 14000); };
const today = at => new Date(at).toDateString() === new Date().toDateString(), many = (n, w = 'tab') => `${n} ${w}${s(n)}`, me = () => chrome.tabs.getCurrent();
const saved = { list: [], trash: [], undo: false }, tabs = { ok: false, groups: [], tabs: 0, loose: 0, extra: [] };   // what's in storage, and what's open
const held = new Set(), gone = new Set(), hush = new Set(), folds = new Map(), peeked = new Set();   // cards in the middle of a move, groups on their way out, finished ones still in the air, dropdowns you opened or closed, saved groups showing their tabs
let drag = null, editing = null, first = true, sorting = false, roomy = true, tip = null, grown = false;   // grown: there's a tree, so what you type goes on it instead of on a second list

// ---- reading, and keeping up with changes ----
const isGrown = async () => { grown = (await getTree().catch(() => ({ nodes: [] }))).nodes.length > 0; };
const turn = { saved: 0, tabs: 0 }, waiting = new Set();   // waiting: your changes on their way to storage. they go back on top of anything read meanwhile, so nothing blinks
async function refresh(what) {
  const read = async (k, get, into) => { const n = ++turn[k], r = await get(); if (n !== turn[k]) return; Object.assign(into, r); if (k === 'saved') for (const edit of waiting) edit(); };
  await Promise.all([what === 'tabs' || read('saved', readSaved, saved), what === 'saved' || read('tabs', async () => readOpen((await me()).windowId), tabs)]); render();
}
async function change(edit, msg) { waiting.add(edit); edit(); render(); const r = await send(msg); waiting.delete(edit); if (r.error) { say(r.error); refresh(); } return r; }
const quietly = (what, ms) => { let t = 0, stale = false; const run = () => { t = 0; stale = document.hidden || !!drag; if (!stale) refresh(what); }; return { go: () => { t ||= setTimeout(run, ms); }, wake: () => stale && run() }; };   // a board nobody is looking at waits
const onSaved = quietly('saved', 25), onTabs = quietly('tabs', 110), wake = () => { onSaved.wake(); onTabs.wake(); };
chrome.storage.onChanged.addListener((c, area) => {
  if (area === 'session' ? c.before : c.board || c.trash) onSaved.go();
  if (area === 'local' && c.agreed) { onTabs.go(); sites(); }
  if (area === 'local' && c.newtab) showOff(c.newtab.newValue !== false);
  if (area === 'local' && c.tree) isGrown().then(render);
});
const pics = new Map(), pic = url => { const i = icon(url), v = pics.get(url); if (v) i.src += '&v=' + v; i.draggable = false; return i; };   // a site's icon can turn up after its tab does
chrome.tabs.onUpdated.addListener((id, c, t) => { if (c.favIconUrl) pics.set(t.url, (pics.get(t.url) || 0) + 1); onTabs.go(); });
for (const e of ['onCreated', 'onRemoved', 'onMoved', 'onAttached', 'onReplaced']) chrome.tabs[e].addListener(onTabs.go);
for (const e of ['onCreated', 'onUpdated', 'onRemoved', 'onMoved']) chrome.tabGroups[e].addListener(onTabs.go);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { wake(); showDate(); } });
function showDate() {
  const d = new Date(), f = o => d.toLocaleDateString('en-US', o).toLowerCase(), was = $('#date').textContent; $('#day').textContent = f({ weekday: 'long' }); $('#date').textContent = f({ month: 'long', day: 'numeric' });
  if (was && was !== $('#date').textContent) render(); clearTimeout(showDate.t); showDate.t = setTimeout(showDate, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d + 500);   // a new day starts with nothing done
}

// ---- the three kinds of card ----
const button = (cls, text, act, label, run) => { const b = el('button', cls, text); b.type = 'button'; b.dataset.act = act; if (label) b.setAttribute('aria-label', label); b.onclick = () => run(b.closest('li')); return b; };
const label = (tag, name, color) => { const b = el(tag, 'name', name); b.style.setProperty('--c', HEX[color] || HEX.grey); return b; };

function todoRow(x) {
  const li = el('li', 'row'), n = x.tabs?.length;
  li.append(button('dot', '', 'done', `done with ${x.name}`, li => cross(li, x)));
  if (n) li.append(label('b', x.name, x.color)); else { const t = button('text', '', 'edit', '', li => edit(li, x)); t.append(el('span', '', x.name)); t.title = 'click to change it'; li.append(t); }
  li.append(button('link', 'start', 'start', n ? `start ${x.name}, open its ${many(n)}` : `start ${x.name}`, li => start(li, x)));
  if (n) { const b = peek(x, `${many(n)} saved`); b.classList.add('saved'); b.prepend(...x.tabs.slice(0, 5).map(t => pic(t.url))); li.append(b); if (peeked.has(x.id)) li.append(savedTabs(x)); }
  return li;
}
// the same dropdown for groups that are put away or done: what was in them. click one to open just that page
function peek(x, text) { const on = peeked.has(x.id), b = fold(text, on, `${on ? 'hide' : 'show'} the tabs in ${x.name}`); b.dataset.act = 'peek'; b.onclick = () => { on ? peeked.delete(x.id) : peeked.add(x.id); render(); }; return b; }
function savedTabs(x) { const list = el('div', 'tabs'); list.append(...x.tabs.map(t => { const a = el('a', 'tab'), text = t.title || t.url; a.href = t.url; a.target = '_blank'; a.title = text; a.draggable = false; a.append(pic(t.url), el('span', '', text)); return a; })); return list; }
const unfolded = g => folds.get(g.id) ?? roomy;
function toggle(g, on) {
  folds.set(g.id, on); render(); const li = find((g.extra ? '' : 'g') + g.id), list = li?.querySelector('.tabs'); if (!on || !list) return;
  if (!still) list.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0)' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.3,1)' });
  li.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
}
function groupCard(g) {
  if (!g) return el('li', 'other', 'in other windows');
  if (g.tip) return tipCard(g);
  const li = el('li', 'card'), box = el('div', 'in'), top = el('div', 'top'), icons = el('span', 'icons'), n = g.tabs.length, open = n > 0 && unfolded(g), name = g.extra ? el('b', 'name plain', g.name) : label('button', g.name, g.color); top.append(name);
  if (n) { const b = fold(n, open, `${open ? 'hide' : 'show'} ${g.extra ? 'them' : `the tabs in ${g.name}`}`); b.dataset.act = 'fold'; b.onclick = () => toggle(g, !open); top.append(b); if (!open) icons.append(...g.tabs.slice(0, 8).map(t => pic(t.url))); }
  top.append(icons);
  if (g.extra) { li.classList.add('extra'); li.title = 'pages you already have open in another tab, and empty new tabs'; top.append(button('mini', 'close them', 'done', `close ${n} extra tab${s(n)}`, li => finish(li, g))); }
  else {
    name.type = 'button'; name.dataset.act = 'go'; name.title = g.here ? 'go to this group' : 'go to this group, in another window'; name.onclick = () => go(g);
    top.append(button('link', 'put away', 'later', `put ${g.name} away for later, its tabs are saved`, li => later(li, g)), button('mini', 'done', 'done', n ? `done with ${g.name}, close its ${many(n)}` : `done with ${g.name}`, li => finish(li, g)));
  }
  box.append(top); top.onclick = e => { if (n && !e.target.closest('button')) toggle(g, !open); };
  if (open) { const list = el('div', 'tabs'); list.append(...g.tabs.map(t => tabLine(g, t))); box.append(list); }
  if (!n) box.append(el('p', 'none', 'nothing open in it yet'));
  li.append(box); return li;
}
function tabLine(g, t) {   // one tab in a dropdown: click it to go there, or close just that one
  const line = el('div', 'line'), text = t.empty ? 'new tab' : t.title || t.url, k = g.extra ? 'e' : 't', b = button('tab', '', k + t.id, '', () => go(g, t)), x = button('shut', '', 'x' + k + t.id, `close ${text}`, () => shut(t, x)); b.title = text; x.title = 'close this tab';
  b.append(pic(t.url), el('span', '', text)); if (g.extra || t.extra) b.append(el('small', '', g.extra ? why(t) : 'extra'));
  x.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 3 6 6M9 3 3 9"/></svg>'); line.append(b, x); return line;
}
function shut(t, x) {
  const key = x.closest('li').dataset.key, at = [...x.closest('.tabs').querySelectorAll('.shut')].indexOf(x), on = x === document.activeElement;
  tabs.groups = tabs.groups.map(g => ({ ...g, tabs: g.tabs.filter(y => y.id !== t.id) })).filter(g => g.tabs.length); tabs.extra = tabs.extra.filter(y => y.id !== t.id && y.keep !== t.id); render();
  if (on) { const left = [...find(key)?.querySelectorAll('.shut') || []]; (left[Math.min(at, left.length - 1)] || $('#new')).focus({ preventScroll: true }); }
  chrome.tabs.remove(t.id).catch(() => {}); setTimeout(() => refresh('tabs'), 1500);   // still there after a moment? then chrome is asking about unsaved work, and it comes back
}
function doneRow(x) {
  const li = el('li', 'old'), t = el('span', 'text'); t.append(x.tabs.length ? label('b', x.name, x.color) : el('span', '', x.name));
  if (x.tabs.length) t.append(peek(x, x.tabs.length));
  li.append(t, button('link', 'pull it back', 'back', `pull ${x.name} back`, li => back(li, x, x.from))); if (peeked.has(x.id) && x.tabs.length) li.append(savedTabs(x)); return li;
}

// with only a few groups, every dropdown starts open. once they don't all fit they start closed, and they never fold or unfold by themselves while you're looking
const fits = list => innerWidth > 700 && list.reduce((h, g) => h + 58 + (g.tabs.length ? g.tabs.length * 28 + 8 : 24), 0) <= ($('#doing').clientHeight || innerHeight - 290);
let sized = 0; addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => { roomy = true; render(); }, 120); });

// put a list on the page with as few changes as possible, so nothing you're using jumps or loses its place
const find = key => document.querySelector(`li[data-key="${key}"]`), focusOn = (li, act) => li?.querySelector(`[data-act="${act}"]`)?.focus({ preventScroll: true });
function paint(ul, list, make) {
  const had = new Map([...ul.children].map(li => [li.dataset.key, li])), wanted = new Set(list.map(x => x.key)); let at = ul.firstElementChild;
  for (const x of list) {
    let li = had.get(x.key); while (at && !wanted.has(at.dataset.key)) at = at.nextElementSibling;
    if (!li || (li.dataset.sig !== x.sig && !held.has(x.key) && editing !== x.key)) {
      const next = make(x.of), act = li?.contains(document.activeElement) && document.activeElement.dataset.act; next.dataset.key = x.key; next.dataset.sig = x.sig;
      if (li) { if (at === li) at = next; li.replaceWith(next); if (act) focusOn(next, act); } else if (!first && !still) next.animate([{ opacity: 0, translate: '0 -12px' }, { opacity: 1, translate: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.3,1)' }); li = next;
    }
    if (li === at) at = at.nextElementSibling; else ul.insertBefore(li, at);
  }
  for (const [k, li] of had) if (!wanted.has(k) && !held.has(k)) li.remove();
}
function render() {
  if (drag) return;
  const spots = first || still ? null : new Map([...document.querySelectorAll('main li[data-key]')].map(li => [li, li.getBoundingClientRect()]));
  const { todo, doing } = split(saved.list, tabs.groups), over = new Set(saved.trash.map(x => x.id)), list = todo.filter(x => !over.has(x.id)), open = doing.filter(g => !gone.has(g.id)), quiet = x => held.has('d' + x.id) || [...hush].some(h => h.name === x.name && x.at >= h.at);
  const now = saved.trash.filter(x => today(x.at) && !quiet(x)), old = saved.trash.filter(x => !today(x.at)), row = (k, x, ...sig) => ({ key: k + x.id, sig: JSON.stringify([x.name, x.color, ...sig]), of: x }), look = t => [t.url, pics.get(t.url)];
  const extra = tabs.extra.length && !gone.has('extras') ? [{ id: 'extras', name: 'extra tabs', extra: true, color: 'grey', tabs: tabs.extra }] : [];
  roomy = roomy && fits([...extra, ...open]);
  paint($('#todo'), list.map(x => row('t', x, x.tabs?.map(look), peeked.has(x.id))), todoRow);
  const cards = open.map(g => row('g', g, g.here, unfolded(g), g.tabs.map(t => [t.id, ...look(t), t.extra]))), away = open.findIndex(g => !g.here); if (away >= 0) cards.splice(away, 0, { key: 'other', sig: '' });
  cards.unshift(...(tip && tabs.ok && tabs.tabs > 1 ? [{ key: 'tip', sig: JSON.stringify(tip), of: { tip: true, ...tip } }] : []), ...extra.map(x => ({ key: 'extras', sig: JSON.stringify([unfolded(x), x.tabs]), of: x })));
  paint($('#doing'), cards, groupCard);
  for (const g of open) for (const t of g.tabs) { const b = $(`[data-act="t${t.id}"]`), text = t.title || t.url; if (b && b.title !== text) { b.title = text; b.querySelector('span').textContent = text; } }
  const was = x => row('d', x, x.tabs.map(look), peeked.has(x.id)); paint($('#done'), now.map(was), doneRow); paint($('#old'), old.map(was), doneRow);
  $('#hTodo .n').textContent = list.length || ''; $('#hDoing .n').textContent = open.length || ''; $('#hDone .n').textContent = now.filter(x => !x.extra).length || '';
  const typed = list.filter(x => !x.tabs?.length).length; $('#new').placeholder = grown ? 'add a goal to your tree' : 'add something to do'; $('#new').setAttribute('aria-label', $('#new').placeholder); $('#toTree').hidden = !grown || !typed; $('#toTree').textContent = `move ${typed === 1 ? 'it' : `these ${typed}`} to my tree`; $('#todoEmpty span').textContent = grown ? 'groups you put away for later wait here.' : 'type something above and press enter. groups you put away for later wait here too.';
  $('#todoEmpty').hidden = list.length > 0; $('#ask').hidden = tabs.ok; $('#loose').hidden = !tabs.ok; $('#doingWrap').hidden = !tabs.ok || cards.length > 0; $('#doingEmpty').textContent = tabs.tabs > 1 ? 'nothing is grouped yet.' : 'open a few tabs and they show up here.';
  if (!sorting) { $('#looseText').textContent = tabs.loose ? `${many(tabs.loose)} ${tabs.loose === 1 ? "isn't" : "aren't"} in a group` : tabs.tabs ? 'all in groups' : ''; $('#sort').hidden = tabs.tabs < 2; $('#sort').textContent = tabs.loose ? 'group my tabs' : 'sort again'; $('#back').hidden = !saved.undo; $('#stop').hidden = true; }
  $('#tally').hidden = now.length + old.length > 0; $('#days').hidden = !old.length; if (!old.length) $('#old').hidden = true; $('#days').textContent = `${$('#old').hidden ? 'show' : 'hide'} ${old.length} from other days`; $('#days').setAttribute('aria-expanded', !$('#old').hidden);
  if (!hush.size && ![...held].some(k => k[0] === 'd')) $('#balls').replaceChildren(...saved.trash.slice(0, 6).reverse().map((x, i) => { const b = el('i'); b.innerHTML = BALL; b.style.cssText = `left:${REST[i][0] * 100}%;top:${REST[i][1] * 100}%;rotate:${i * 67}deg;--c:${HEX[x.color] || HEX.grey}`; return b; }));
  if (spots) for (const [li, a] of spots) if (li.isConnected && !held.has(li.dataset.key)) { const b = li.getBoundingClientRect(), y = a.top - b.top; if (y && Math.abs(y) < 900 && Math.abs(a.left - b.left) < 2) li.animate([{ translate: `0 ${y}px` }, { translate: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.3,1)' }); }
  first = false;
}

// ---- moves. the buttons and dragging both end up here. li is the card, wherever it was dropped ----
const place = (list, x, before) => { const rest = list.filter(y => y.id !== x.id), at = before ? rest.findIndex(y => y.id === before) : -1; return before === null ? [...rest, x] : at < 0 ? [x, ...rest] : [...rest.slice(0, at), x, ...rest.slice(at)]; };   // before: an id, null for the end, nothing for the top
const pick = li => { held.add(li.dataset.key); li.inert = true; }, letGo = li => { held.delete(li.dataset.key); li.remove(); };
// if you were on the keyboard, the next card down gets the focus once this one is gone
const after = li => { const on = li.contains(document.activeElement), act = document.activeElement?.dataset.act, next = li.nextElementSibling || li.previousElementSibling, col = li.closest('.col'); return () => { if (!on || (document.activeElement && document.activeElement !== document.body)) return; const b = next?.isConnected && next.querySelector(`[data-act="${act}"]`); (b || col?.querySelector('li button') || $('#new')).focus({ preventScroll: true }); }; };
// a copy flies from where the card was to where it is now, over the columns
function fly(from, key) {
  const li = find(key); if (!li) return; for (const a of li.getAnimations()) a.cancel(); li.scrollIntoView({ block: 'nearest' }); if (still || !from) return;
  const to = li.getBoundingClientRect(), copy = li.cloneNode(true); copy.removeAttribute('data-key'); copy.inert = true; Object.assign(copy.style, { position: 'fixed', left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: to.height + 'px', margin: 0, zIndex: 9 }); document.body.append(copy); li.style.opacity = 0;
  copy.animate([{ translate: `${from.left - to.left}px ${from.top - to.top}px` }, { translate: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.25,1)' }).finished.finally(() => { copy.remove(); li.style.opacity = ''; });
}
function add(name) { if (grown) return void send({ type: 'tree:add', name }).then(r => say(r.error || `"${name}" is on your tree.`)); const x = { id: crypto.randomUUID(), name, at: Date.now() }; say(''); change(() => { saved.list = place(saved.list, x); }, { type: 'add', id: x.id, name }); $('#todo').scrollTop = 0; }
function remove(li, x) { const next = after(li); editing = null; change(() => { saved.list = saved.list.filter(y => y.id !== x.id); }, { type: 'remove', id: x.id }); next(); }
function edit(li, x) {
  const box = Object.assign(el('input'), { type: 'text', value: x.name, maxLength: 300 }), out = button('link', 'remove', 'remove', `remove ${x.name}`, li => { over = true; remove(li, x); }); let over = false; box.setAttribute('aria-label', 'change it'); editing = li.dataset.key;
  li.querySelector('.text').replaceWith(box); li.querySelector('[data-act="start"]').replaceWith(out); box.focus(); box.select();
  const end = (keep, stay) => {
    if (over) return; over = true; editing = null; li.dataset.sig = ''; const name = box.value.replace(/\s+/g, ' ').trim();
    if (keep && !name) remove(li, x); else if (keep && name !== x.name) change(() => { saved.list = saved.list.map(y => y.id === x.id ? { ...y, name } : y); }, { type: 'edit', id: x.id, name }); else render();
    if (stay) focusOn(find('t' + x.id), 'edit');
  };
  box.onkeydown = e => { if (!e.isComposing && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); end(e.key === 'Enter', true); } }; out.onpointerdown = e => e.preventDefault();   // so pressing it doesn't close the box first
  for (const b of [box, out]) b.onblur = e => li.contains(e.relatedTarget) || end(true);
}
async function cross(li, x) {   // to do -> done
  const next = after(li), key = 'd' + x.id; pick(li); held.add(key); li.classList.add('x'); say('');
  const job = send({ type: 'crossOff', id: x.id }); if (!still) await wait(330); const r = await job, from = li.getBoundingClientRect(); held.delete(key); letGo(li); await refresh('saved'); fly(from, key); next(); if (r.error) say(r.error);
}
async function start(li, x) {   // to do -> doing
  const t = await me(), from = li.getBoundingClientRect(); pick(li); say('');
  const r = await send({ type: 'start', id: x.id, windowId: t.windowId, tabId: t.id }); await refresh(); letGo(li); render(); if (r.error) return say(r.error); fly(from, 'g' + r.group);
  if (r.opened) { if (r.failed) say(`${many(r.failed)} couldn't be opened again.`); else return leave(); } else { say(`started. whatever you open from this tab goes with ${x.name}.`); $('#q').focus(); }
}
async function later(li, g, before) {   // doing -> to do
  const next = after(li), from = li.getBoundingClientRect(), was = saved.list.find(y => y.id === g.task), id = g.task || crypto.randomUUID(), x = { id, name: was?.name || g.name, at: Date.now(), ...(g.tabs.length || !was ? { color: g.color, tabs: g.tabs } : {}) };
  gone.add(g.id); li.remove(); say(''); const job = change(() => { saved.list = place(saved.list, x, before); }, { type: 'later', groupId: g.id, id, before }); fly(from, 't' + id); next();
  const r = await job; gone.delete(g.id); await refresh(); if (!r.error) say(r.kept ? `${r.closed} saved and closed. ${r.kept} still open, chrome is asking about unsaved work there.` : r.closed ? `${g.name} is saved for later, ${many(r.closed)} closed.` : '');
}
async function finish(li, g) {   // doing -> done, the same toss as in the popup
  const n = g.tabs.length, step = n ? Math.min(140, 900 / n) : 0, shown = g.tabs.slice(0, 6), next = after(li), air = { name: g.name, at: Date.now() };
  pick(li); gone.add(g.id); hush.add(air); li.querySelector('.mini').classList.add('hit'); say(''); li.style.minHeight = li.offsetHeight + 'px'; li.querySelector('.tabs,.none')?.remove();
  const closing = send(g.extra ? { type: 'closeExtras' } : { type: 'finish', groupId: g.id });   // the tabs close for real while this plays
  if (li.classList.contains('up')) await tuck(li);
  if (!still) await perform(li, g, shown, n ? step * n / shown.length : 0, step * n + 220);
  const r = await closing; if (!still && li.closest('ul')) await li.animate([{ height: li.offsetHeight + 'px', minHeight: 0, marginBottom: '10px' }, { height: 0, minHeight: 0, marginBottom: 0 }], { duration: 180, easing: 'ease-out' }).finished;
  letGo(li); gone.delete(g.id); hush.delete(air); await refresh(); next();
  say(r.error || (g.extra ? toldExtras(r) : r.kept ? `${g.name}: ${r.closed} closed. ${r.kept} still open, chrome is asking about unsaved work there.` : r.closed ? `${g.name} is done, ${many(r.closed)} closed.` : ''));
}
async function tuck(li) {   // a card dropped on "done" lines up with the column before it's tossed
  const c = $('[data-col="done"]').getBoundingClientRect(), a = li.getBoundingClientRect(), top = Math.max(c.top + 100, Math.min(a.top, innerHeight - 260));
  Object.assign(li.style, { translate: '', height: 'auto', minHeight: a.height + 'px', left: c.left + 'px', top: top + 'px', width: c.width + 'px' });
  if (!still) await li.animate([{ translate: `${a.left - c.left}px ${a.top - top}px`, width: a.width + 'px' }, { translate: 'none', width: c.width + 'px' }], { duration: 170, easing: 'cubic-bezier(.2,.9,.25,1)' }).finished;
}
async function back(li, x, to, before) {   // done -> where it came from, or where you dropped it
  const next = after(li), from = li.getBoundingClientRect(), { windowId } = await me(); say('');
  if (to === 'todo' || !x.tabs.length) {
    const item = { id: x.id, name: x.name, at: Date.now(), ...(x.tabs.length ? { color: x.color, tabs: x.tabs } : {}) }; li.remove();
    const job = change(() => { saved.trash = saved.trash.filter(y => y.id !== x.id); saved.list = place(saved.list, item, before); }, { type: 'backToDo', id: x.id, windowId, before }); fly(from, 't' + x.id); next();
    return to === 'doing' && !(await job).error ? start(find('t' + x.id), item) : undefined;
  }
  pick(li); const r = await send({ type: 'restore', id: x.id, windowId }); await refresh(); letGo(li); render(); next();
  say(r.error || `${x.extra ? `${many(r.restored, 'extra tab')} ${r.restored === 1 ? 'is' : 'are'} back` : `${x.name} is back${r.restored ? `, ${many(r.restored)}` : ''}`}.${r.failed ? ` ${r.failed} couldn't be opened again.` : ''}`);
  const g = tabs.groups.find(g => g.here && g.name.toLowerCase() === x.name.toLowerCase()); if (g) fly(from, 'g' + g.id);
}
async function go(g, t) {
  if (!t && !g.tabs.length) return $('#q').focus();
  if (t) { if (!g.extra) await chrome.tabGroups.update(g.id, { collapsed: false }).catch(() => {}); if (!await chrome.tabs.update(t.id, { active: true }).catch(() => null)) return refresh(); await chrome.windows.update(t.windowId ?? g.windowId, { focused: true }); }
  else { const r = await send({ type: 'jump', groupId: g.id }); if (r.error) return say(r.error); }
  leave();
}
// going to a tab from here closes this new tab, the way chrome's own "switch to this tab" does. unless it's all that's left in the window
async function leave() { const t = await me(); if (history.length < 2 && t.groupId === -1 && !t.pinned && (await chrome.tabs.query({ windowId: t.windowId })).length > 1) chrome.tabs.remove(t.id); }

// ---- dragging a card to another column does what the button does. 6 pixels in, so a click stays a click ----
const DROPS = { todo: { todo: () => '', doing: x => x.tabs?.length ? 'drop to open it again' : 'drop to start it', done: () => 'drop to cross it off' }, doing: { todo: () => 'drop to save it for later', done: () => 'drop to toss it' }, done: { todo: () => 'drop to put it back', doing: x => x.tabs.length ? 'drop to open it again' : 'drop to start it' } };
const thing = key => key[0] === 'g' ? split(saved.list, tabs.groups).doing.find(g => 'g' + g.id === key) : (key[0] === 't' ? saved.list : saved.trash).find(x => 't' + x.id === key || 'd' + x.id === key), cols = () => [...document.querySelectorAll('.col')];
addEventListener('pointerdown', e => {
  const li = e.target.closest?.('main li[data-key]'), x0 = e.clientX, y0 = e.clientY, off = new AbortController(), on = (type, run) => addEventListener(type, run, { signal: off.signal, capture: true });
  if (!li || e.button || e.pointerType === 'touch' || drag || held.has(li.dataset.key) || li.dataset.key === 'other' || editing === li.dataset.key) return;
  const end = ok => { off.abort(); if (!drag) return; const stop = e => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', stop, true); setTimeout(() => removeEventListener('click', stop, true), 0); land(ok); };
  on('pointermove', e => { if (!drag && Math.hypot(e.clientX - x0, e.clientY - y0) > 6) lift(li, x0, y0); if (drag) carry(e.clientX, e.clientY); });
  on('pointerup', () => end(true)); on('pointercancel', () => end(false)); on('blur', e => e.target === window && end(false)); on('keydown', e => { if (e.key === 'Escape' && drag) { e.stopPropagation(); end(false); } });
});
function lift(li, x, y) {
  const item = thing(li.dataset.key); if (!item || !li.isConnected) return;
  const r = li.getBoundingClientRect(), from = li.closest('.col').dataset.col, gap = el('li', 'gap'); gap.style.height = r.height + 'px'; if (from === 'doing') gap.style.marginBottom = '10px';
  li.replaceWith(gap); Object.assign(li.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); li.classList.add('up'); document.body.append(li); document.body.dataset.drag = from; getSelection().removeAllRanges();
  drag = { li, item, from, gap, line: from === 'todo' ? gap : el('li', 'gap line'), home: gap.nextElementSibling, x, y, py: y, last: x, tilt: 0, to: from };
  for (const c of cols()) { const hint = c.dataset.col !== from && DROPS[from][c.dataset.col]; c.classList.toggle('can-drop', !!hint); if (hint) c.querySelector('.hint').textContent = hint(item); }
  drag.timer = setInterval(() => { const ul = drag.to === 'todo' ? $('#todo') : drag.to === 'doing' ? $('#doing') : null; if (!ul) return; const b = ul.getBoundingClientRect(), by = drag.py < b.top + 36 ? -9 : drag.py > b.bottom - 36 ? 9 : 0; if (by) { ul.scrollTop += by; if (drag.to === 'todo') slot(drag.py); } }, 16);   // near an edge, the list scrolls
}
function carry(x, y) {
  const d = drag, c = cols().find(c => { const r = c.getBoundingClientRect(); return x >= r.left - 24 && x < r.right + 24 && (innerWidth > 700 || (y >= r.top && y < r.bottom)); }), to = c && DROPS[d.from][c.dataset.col] ? c.dataset.col : null;
  d.py = y; d.tilt = d.tilt * .8 + Math.max(-5, Math.min(5, (x - d.last) * .5)) * .2; d.last = x; d.li.style.translate = `${x - d.x}px ${y - d.y}px`; if (!still) d.li.style.rotate = `${d.tilt.toFixed(2)}deg`;
  if (to !== d.to) { d.to = to; for (const q of cols()) q.classList.toggle('over', q === c && !!to && to !== d.from); if (to !== 'todo' && d.line !== d.gap) d.line.remove(); }
  if (to === 'todo') slot(y);
}
function slot(y) {   // where in "to do" it would land
  const ul = $('#todo'), { line } = drag, next = [...ul.children].find(q => { const r = q.getBoundingClientRect(); return q !== line && y < r.top + r.height / 2; }) || null; if (line.parentNode === ul && line.nextElementSibling === next) return;
  const was = new Map([...ul.children].map(q => [q, q.getBoundingClientRect().top])); ul.insertBefore(line, next);
  if (!still) for (const [q, top] of was) { const by = top - q.getBoundingClientRect().top; if (by && q !== line) q.animate([{ translate: `0 ${by}px` }, { translate: 'none' }], { duration: 130, easing: 'ease-out' }); }
}
function land(ok) {
  const { li, item, from, gap, line, home, to, timer } = drag, stays = !ok || !to || to === from; clearInterval(timer); drag = null; delete document.body.dataset.drag; li.style.rotate = '';
  if (stays && !(ok && to === 'todo')) { if (home?.isConnected) home.before(gap); else $('#' + from).append(gap); }   // back where it came from
  const before = to === 'todo' ? line.nextElementSibling?.dataset.key?.slice(1) ?? null : undefined; for (const c of cols()) { c.classList.remove('can-drop', 'over'); c.querySelector('.hint').textContent = ''; }
  if (stays) {
    const b = gap.getBoundingClientRect(), a = li.getBoundingClientRect(); gap.replaceWith(li); li.classList.remove('up'); li.style.cssText = '';
    if (!still) { li.style.cssText = 'position:relative;z-index:9'; li.animate([{ translate: `${a.left - b.left}px ${a.top - b.top}px` }, { translate: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.9,.25,1)' }).finished.finally(() => { li.style.cssText = ''; }); }
    if (ok && to === 'todo' && home !== li.nextElementSibling) change(() => { saved.list = place(saved.list, item, before); }, { type: 'reorder', id: item.id, before });
    return wake();
  }
  line.remove(); gap.remove();
  from === 'doing' ? to === 'done' ? finish(li, item) : later(li, item, before) : from === 'todo' ? to === 'done' ? cross(li, item) : start(li, item) : back(li, item, to, before); wake();
}
// the same thing from the keyboard: alt and an arrow moves a line up or down
$('#todo').addEventListener('keydown', e => {
  const li = e.target.closest('li'), up = e.key === 'ArrowUp'; if (!e.altKey || !li || !(up || e.key === 'ArrowDown') || e.target.matches('input')) return; e.preventDefault();
  const rows = [...$('#todo').children], k = rows.indexOf(li), act = e.target.dataset.act, x = thing(li.dataset.key); if (!x || !rows[k + (up ? -1 : 1)]) return; const before = rows[k + (up ? -1 : 2)]?.dataset.key.slice(1) ?? null;
  change(() => { saved.list = place(saved.list, x, before); }, { type: 'reorder', id: x.id, before }); focusOn(find(li.dataset.key), act); find(li.dataset.key).scrollIntoView({ block: 'nearest' });
});

// ---- tabs that aren't in a group ----
chrome.runtime.onMessage.addListener(m => { if (m.type === 'progress' && sorting) $('#looseText').textContent = m.text; });
$('#sort').onclick = async () => {
  sorting = true; $('#sort').hidden = $('#back').hidden = true; $('#stop').hidden = false; $('#stop').focus(); $('#looseText').textContent = 'reading your tabs...'; say('');
  const r = await send({ type: 'groupNow' }), on = document.activeElement === $('#stop'); sorting = false; await refresh(); if (on) [$('#sort'), $('#back'), $('#new')].find(b => !b.hidden).focus();
  checkAI(); say(r.error || (r.made ? `${r.shut?.closed || r.shut?.typed ? toldExtras(r.shut) + ' ' : ''}${r.same ? 'your tabs are already sorted.' : `made ${many(r.made, 'group')}.`}${r.note ? ` ${r.note}` : ''}` : r.stopped ? '' : r.note));
};
$('#stop').onclick = () => { $('#looseText').textContent = 'stopping...'; send({ type: 'stop' }); };
$('#toTree').onclick = async () => { const r = await send({ type: 'tree:take' }); await refresh('saved'); say(r.error || `${r.moved === 1 ? 'it is' : `${r.moved} goals are`} on your tree now.`); };
$('#back').onclick = async () => { const r = await send({ type: 'putBack' }); await refresh(); say(r.error || 'your tabs are back how they were.'); };
$('#open').onclick = async () => { try { await chrome.action.openPopup(); } catch { say('click the sift icon next to the address bar.'); } };

// ---- turning on chrome's ai, right here. without it, groups come from matching words ----
let nano = null, busyAI = false, been = false, asked = 0;
async function checkAI() {
  const c = await chrome.storage.local.get(['agreed', 'provider', 'apiKey', 'tip']), was = nano, wants = c.agreed === 2 && c.tip !== false && (c.provider === 'chrome' || ((c.provider || 'auto') === 'auto' && !c.apiKey)); clearTimeout(asked); if (busyAI) return;
  nano = wants ? await chromeAIStatus() : null;
  tip = nano === 'unavailable' ? been ? { text: 'it\'s still off. switch on "on-device ai" in chrome\'s settings. if it isn\'t there, this computer may not have room for it (about 20 gb), and a claude key works too.', go: "open chrome's ai settings", key: true } : { text: "groups are named by the words in your tabs, so a name can be off. chrome has an ai of its own that's better at it.", go: 'turn on the ai' }
    : nano === 'downloadable' ? { text: "chrome's ai is free and stays on this computer. it downloads once, about 4 gb.", go: 'download it' } : nano === 'downloading' ? { text: "chrome's ai is downloading. it'll be ready in a few minutes." } : null;
  if (nano === 'downloading') asked = setTimeout(checkAI, 4000); render();
  if (nano === 'available' && was && was !== 'available') say("chrome's ai is ready. press sort again.");
}
async function turnOn() {
  if (nano === 'unavailable') { been = true; return void chrome.tabs.create({ url: 'chrome://settings/ai' }); }
  busyAI = true; const show = text => { tip = { text }; render(); }; show("downloading chrome's ai...");
  try { await downloadChromeAI(f => show(`downloading chrome's ai... ${Math.round(f * 100)}%`)); busyAI = false; await checkAI(); } catch (e) { busyAI = false; await checkAI(); say(`that didn't work: ${e.message}`); }
}
function tipCard(t) {
  const li = el('li', 'card tip'), box = el('div', 'in'), row = el('div', 'top'); box.append(el('p', '', t.text));
  if (t.go) { row.append(button('btn', t.go, 'ai', '', turnOn)); if (t.key) row.append(button('link', 'use a claude key', 'key', '', async () => { await chrome.storage.session.set({ show: 'key' }); $('#open').click(); })); row.append(el('span', 'icons'), button('link', 'hide', 'hide', 'hide this', async () => { await chrome.storage.local.set({ tip: false }); checkAI(); })); box.append(row); }
  li.append(box); return li;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkAI(); });
chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && (c.agreed || c.provider || c.apiKey || c.tip)) checkAI(); });

// ---- the rest of the page ----
$('#add').onsubmit = e => { e.preventDefault(); const name = $('#new').value.replace(/\s+/g, ' ').trim(); $('#new').value = ''; if (name) add(name); };
$('#new').onpaste = e => {   // a pasted list becomes one line each
  const lines = e.clipboardData.getData('text').split(/\r?\n/).map(t => t.replace(/^\s*([-*•]|\d+[.)]|\[[ x]?\])\s+/i, '').trim()).filter(Boolean); if (lines.length > 1) { e.preventDefault(); lines.reverse().slice(-50).forEach(add); }
};
$('#days').onclick = () => { $('#old').hidden = !$('#old').hidden; render(); };

// an address opens, anything else goes to the search engine you picked in chrome
const ENDS = new Set('com org net edu gov mil int io ai dev app co me tv gg us uk ca de fr jp in au eu info biz xyz so sh fm ly to be it nl es ch se no fi dk pl pt br mx cn kr tw hk sg nz ie at cz gr il za tech site online store shop blog cloud design page link live news wiki space world games studio club art test'.split(' '));
function address(q) {
  if (/^(https?|chrome|chrome-extension|file|about|view-source):\S+$/i.test(q)) return q;
  const m = q.match(/^([\w-]+(?:\.[\w-]+)*)(:\d{2,5})?([/?#]\S*)?$/); if (!m) return null;
  const parts = m[1].split('.'), end = parts.at(-1).toLowerCase(), ip = parts.length === 4 && parts.every(p => /^\d{1,3}$/.test(p) && +p < 256);
  return m[1] === 'localhost' || ip || parts.length > 1 && (ENDS.has(end) || m[2] || (m[3] && /^[a-z]{2,}$/.test(end))) ? 'http://' + q : null;   // chrome turns this into https by itself, and falls back when a site has none
}
$('#search').onsubmit = async e => {
  e.preventDefault(); const q = $('#q').value.trim(), url = address(q); if (!q) return;
  if (url) chrome.tabs.update((await me()).id, { url }).catch(() => say("chrome can't open that address.")); else chrome.search.query({ text: q, disposition: 'CURRENT_TAB' });
};
async function sites() {   // the same list chrome's own page uses. it isn't saved or sent anywhere
  if ((await chrome.storage.local.get('agreed')).agreed !== 2) return $('#sites').replaceChildren();
  $('#sites').replaceChildren(...(await chrome.topSites.get()).filter(x => /^https?:/.test(x.url)).slice(0, 8).map(x => { const a = el('a'), name = x.title.replace(/^\(\d+\+?\)\s*/, '') || new URL(x.url).hostname; a.href = x.url; a.title = name; a.setAttribute('aria-label', name); a.draggable = false; a.append(pic(x.url)); return a; }));
}
function showOff(on) { $('#off').textContent = on ? "use chrome's own new tab page" : 'bring the board back'; $('#off').dataset.on = on ? 1 : ''; $('#off').className = on ? 'link' : 'btn'; }
$('#off').onclick = async e => { const on = !!e.currentTarget.dataset.on; await chrome.storage.local.set({ newtab: !on }); say(on ? "new tabs open chrome's own page from now on. to get the board back, click the sift icon, then open my board." : 'the board is back on new tabs.'); };

// an extension can't switch its new tab page off, so when the board is off it hands the tab to chrome's own page
const wanted = (await chrome.storage.local.get('newtab')).newtab !== false;
if (!wanted && location.search !== '?open') { addEventListener('pageshow', e => e.persisted && location.reload()); chrome.tabs.update((await me()).id, { url: 'chrome://new-tab-page/' }); }
else { showDate(); showOff(wanted); document.body.hidden = false; await isGrown(); await refresh(); sites(); checkAI(); }
