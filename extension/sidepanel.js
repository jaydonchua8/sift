// Beside every page: the step you're on, why, and the tabs that don't fit it.
import './fresh.js';
import * as T from './tree.js';
import { getTree } from './focus-read.js';
import { $, el, icon, HEX } from './toss.js';
const W = (await chrome.windows.getCurrent()).id, say = x => { $('#say').textContent = x || ''; };
const act = async (type, more = {}) => { say(''); const r = await chrome.runtime.sendMessage({ type: 'tree:' + type, windowId: W, ...more }).catch(e => ({ error: e.message })); if (r?.error) say(r.error); await draw(); return r; };
const button = (cls, text, run) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; }, bar = (...b) => { const d = el('div', 'bar'); d.append(...b); return d; }, tab = (x, run) => { const b = button('tab', '', run); b.title = x.title; b.append(icon(x.url), el('span', '', x.title)); return b; };
let won = '';
async function done(id) { const r = await act('done', { id }); if (r?.error) return; won = r.all ? '' : r.branches?.length ? `you finished ${r.branches.at(-1)}.` : ''; draw(); }
let turn = 0; const sigs = new Map(), put = (box, sig, make) => { sig = JSON.stringify(sig); if (sigs.get(box) === sig) return; sigs.set(box, sig); box.replaceChildren(...make()); };   // only what changed is drawn, so a button never moves out from under a click
async function draw() {
  const me = ++turn, [t, { strays = [] }] = await Promise.all([getTree(), chrome.storage.session.get('strays')]), n = t.now && T.node(t, t.now), box = $('#step'), c = T.count(t), group = n?.group != null && await chrome.tabGroups.get(n.group).catch(() => null), open = group ? await chrome.tabs.query({ groupId: group.id }) : []; if (me !== turn) return;
  const why = id => T.path(t, id).slice(0, -1).map(x => x.name).join('  ›  '), parts = [];
  if (n) {
    const p = n.in ? T.count(t, n.in) : null, after = T.next(t, n.id); box.style.setProperty('--c', HEX[T.colorOf(t, n.id)]); parts.push(el('p', 'why', why(n.id) || 'right now'), el('h1', '', n.name));
    if (p?.all > 1) { const k = el('div', 'track'), i = el('i'); i.style.width = p.done / p.all * 100 + '%'; k.title = `${p.done} of ${p.all} steps done`; k.append(i); parts.push(k); }
    parts.push(bar(button('btn main', 'done', () => { won = ''; done(n.id); }), button('link', 'take a break', () => act('pause')))); if (after) parts.push(el('p', 'then', `then: ${after.name}`));
  } else { const next = T.next(t, null); if (next) parts.push(el('p', 'why', won || why(next.id) || 'next up'), el('h1', '', next.name), bar(button('btn main', 'start', () => { won = ''; act('focus', { id: next.id }); }))); else parts.push(el('h1', '', c.all ? 'you grew the whole tree.' : 'no steps yet'), bar(button('btn', c.all ? 'look at it' : 'plan something', () => chrome.runtime.sendMessage({ type: 'openBoard' })))); }
  put(box, [t.nodes, t.now, won], () => parts);
  put($('#strays'), [!!n, strays], () => (n ? strays : []).slice(-3).reverse().map(x => { const d = el('div', 'stray'); d.append(tab(x, () => chrome.tabs.update(x.id, { active: true })), el('p', '', 'do you need this right now?'), bar(button('btn main', 'no, save it for later', () => act('park', { tabId: x.id })), button('btn', 'yes', () => act('keep', { tabId: x.id })))); return d; }));
  $('#open').hidden = !open.length; put($('#open ul'), open.map(x => [x.id, x.url, x.title]), () => open.map(x => { const li = el('li'); li.append(tab({ url: x.url || '', title: x.title || 'new tab' }, () => chrome.tabs.update(x.id, { active: true }))); return li; }));
  $('#parked').hidden = !t.parked.length; $('#parked h2 span').textContent = t.parked.length; put($('#parked ul'), t.parked, () => t.parked.slice(0, 30).map(x => { const li = el('li'); li.append(tab(x, () => act('unpark', { url: x.url, open: true })), button('link', 'drop', () => act('unpark', { url: x.url }))); return li; }));
}
let soon = 0; const later = () => { soon ||= setTimeout(() => { soon = 0; draw(); }, 80); }; chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' ? c.tree : c.strays) later(); }); for (const e of ['onUpdated', 'onRemoved', 'onAttached']) chrome.tabs[e].addListener(later); draw();
