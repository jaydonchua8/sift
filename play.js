// Try sift without installing it. This is the real extension, file for file, running on a pretend chrome that lives in this page: pretend tabs, pretend groups, pretend claude.
// Nothing gets sent anywhere. What you make stays in this browser until you press start over.
const EXT = new URL('extension/', import.meta.url).href, ID = 'pretend', $ = s => document.querySelector(s), copy = x => x === undefined ? x : structuredClone(x), wait = ms => new Promise(r => setTimeout(r, ms));
const HEX = { grey: '#5f6368', blue: '#1a73e8', red: '#d93025', yellow: '#946200', green: '#188038', pink: '#c2177a', purple: '#8430ce', cyan: '#007b83', orange: '#b25e00' };
const event = () => { const all = new Set(); return { all, addListener: f => all.add(f), removeListener: f => all.delete(f), hasListener: f => all.has(f), fire: (...a) => { for (const f of [...all]) try { f(...a); } catch (e) { console.error(e); } } }; };

const full = o => new Proxy(o, { get: (t, k) => k in t || typeof k !== 'string' || !/^on[A-Z]/.test(k) ? t[k] : t[k] = event() });   // events that never happen here can still be listened to

// ---- what it remembers ----
const changed = event();
function area(name, kept) {
  let all = {}; if (kept) try { all = JSON.parse(localStorage.getItem('sift-play') || '{}'); } catch {}
  const write = was => { if (kept) try { localStorage.setItem('sift-play', JSON.stringify(all)); } catch {} if (Object.keys(was).length) setTimeout(() => changed.fire(was, name)); };
  const list = q => q == null ? Object.keys(all) : typeof q === 'string' ? [q] : Array.isArray(q) ? q : Object.keys(q);
  return {
    get: async q => copy(Object.fromEntries(list(q).map(k => [k, k in all ? all[k] : typeof q === 'object' && !Array.isArray(q) ? q?.[k] : undefined]).filter(x => x[1] !== undefined))),
    set: async o => { const was = {}; for (const k in o) if (o[k] !== undefined) { was[k] = { oldValue: all[k], newValue: copy(o[k]) }; all[k] = copy(o[k]); } write(was); },
    remove: async q => { const was = {}; for (const k of list(q)) if (k in all) { was[k] = { oldValue: all[k] }; delete all[k]; } write(was); },
    clear: async () => { const was = Object.fromEntries(Object.keys(all).map(k => [k, { oldValue: all[k] }])); all = {}; write(was); }, setAccessLevel: async () => {},
  };
}
const local = area('local', true), session = area('session', false);

// ---- tabs and groups ----
const SITES = { 'youtube.com': ['youtube', '#d93025'], 'instagram.com': ['instagram', '#c2177a'], 'news.example': ['the news', '#1a73e8'], 'shoes.example': ['a sale on shoes', '#b25e00'], 'claude.ai': ['claude', '#c15f3c'], 'google.com': ['search', '#188038'] };
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } }, tabs = [], groups = [], made = event(), updated = event(), removed = event(), regrouped = event(); let ids = 1;
const tab = (url, title, more) => ({ id: ids++, windowId: 1, url, title, active: false, pinned: false, groupId: -1, incognito: false, audible: false, discarded: false, status: 'complete', lastAccessed: Date.now(), ...more }), pub = t => ({ ...t, index: tabs.indexOf(t), highlighted: t.active });
const find = id => { const t = tabs.find(t => t.id === id); if (!t) throw new Error(`No tab with id: ${id}.`); return t; }, group = id => { const g = groups.find(g => g.id === id); if (!g) throw new Error(`No group with id: ${id}.`); return g; }, some = x => Array.isArray(x) ? x : [x];
const fits = (o, q = {}) => Object.entries(q).every(([k, v]) => k === 'windowType' ? v === 'normal' : k === 'currentWindow' || k === 'lastFocusedWindow' ? v : k === 'url' ? some(v).some(u => o.url.startsWith(u.replace(/\*.*$/, ''))) : v === undefined || o[k] === v);
const tidyUp = () => { for (const g of [...groups]) if (!tabs.some(t => t.groupId === g.id)) groups.splice(groups.indexOf(g), 1); show(); };
function activate(t) { for (const x of tabs) x.active = x === t; t.lastAccessed = Date.now(); const g = groups.find(g => g.id === t.groupId); if (g) g.collapsed = false; show(); }
const me = tab(EXT + 'newtab.html?open', 'sift', { active: true }); tabs.push(me);
const T = {
  query: async q => tabs.filter(t => fits(t, q)).map(pub), get: async id => pub(find(id)),
  create: async ({ url = 'chrome://newtab/', active = true, index } = {}) => {
    if (/^https:\/\/(claude\.ai|chatgpt\.com|gemini\.google\.com)\//.test(url)) return chat(url);
    if (/newtab\.html/.test(url)) { activate(me); return pub(me); } if (/welcome\.html/.test(url)) return pub(me);
    const t = tab(url, SITES[host(url)]?.[0] || decodeURIComponent(url.split('#')[1] || '') || host(url) || 'new tab', { status: 'loading' }); tabs.splice(index ?? tabs.length, 0, t); made.fire(pub(t)); if (active) activate(t); else show();
    setTimeout(() => { if (!tabs.includes(t)) return; t.status = 'complete'; updated.fire(t.id, { status: 'complete', title: t.title }, pub(t)); }, 200); return pub(t);
  },
  update: async (id, x) => { const t = find(id); if (x.url && t === me) return T.create({ url: x.url }); if (x.active) activate(t); return pub(t); },
  remove: async list => { for (const id of some(list)) { const t = tabs.find(t => t.id === id); if (!t || t === me) continue; const at = tabs.indexOf(t); tabs.splice(at, 1); if (t.active) activate(tabs[at - 1] || me); removed.fire(id, { windowId: 1, isWindowClosing: false }); } tidyUp(); },
  group: async ({ tabIds, groupId }) => { const mine = some(tabIds).map(find).filter(t => t !== me); if (!mine.length) throw new Error('nothing to group'); let g = groupId == null ? null : group(groupId); if (!g) { g = { id: ids++, title: '', color: 'grey', collapsed: false, windowId: 1 }; groups.push(g); } for (const t of mine) { t.groupId = g.id; tabs.splice(tabs.indexOf(t), 1); const last = tabs.findLastIndex(x => x.groupId === g.id); tabs.splice(last < 0 ? tabs.length : last + 1, 0, t); updated.fire(t.id, { groupId: g.id }, pub(t)); } tidyUp(); return g.id; },
  ungroup: async list => { for (const id of some(list)) { const t = find(id); t.groupId = -1; updated.fire(id, { groupId: -1 }, pub(t)); } tidyUp(); }, move: async list => some(list).map(id => pub(find(id))),
  onCreated: made, onUpdated: updated, onRemoved: removed,
};
const G = { query: async q => groups.filter(g => fits(g, q)).map(g => ({ ...g })), get: async id => ({ ...group(id) }), update: async (id, x) => { const g = Object.assign(group(id), x); show(); regrouped.fire({ ...g }); return { ...g }; }, move: async id => ({ ...group(id) }), onUpdated: regrouped };
const win = { id: 1, type: 'normal', focused: true, state: 'normal' }, windows = { getCurrent: async () => win, getLastFocused: async () => win, getAll: async () => [win], get: async () => win, update: async () => win, create: async () => win, WINDOW_ID_NONE: -1 };

// ---- one chrome for each page. a message goes to every other page, and the first answer counts ----
const ears = [], manifest = await fetch(EXT + 'manifest.json').then(r => r.json()), dot = (letter, c) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${c}"/><text x="16" y="23" font-family="system-ui,sans-serif" font-size="20" font-weight="700" fill="#fff" text-anchor="middle">${letter}</text></svg>`)}`;
const mark = url => { const s = SITES[host(url)]; return dot((s?.[0] || decodeURIComponent(url.split('#')[1] || '') || host(url) || '?')[0].replace(/[<&]/, '?'), s?.[1] || '#5f6368'); };
function chromeFor(who, page) {
  const on = event(), from = { id: ID, url: EXT + page, ...(who === 'page' ? { tab: pub(me) } : {}) }; ears.push({ who, on });
  const sendMessage = m => new Promise((ok, no) => { if (m?.type === 'chatState') return ok({ on: true, used: true, live: true }); let hears = false, over = false; const answer = x => { if (!over) { over = true; ok(copy(x)); } }; for (const e of ears) if (e.who !== who) for (const f of [...e.on.all]) { hears = true; if (f(copy(m), from, answer) !== true && !over) continue; } if (!hears) no(new Error('nobody is listening')); });
  return {
    runtime: full({ id: ID, getURL: p => { p = p.replace(/^\//, ''); return p.startsWith('_favicon') ? mark(new URLSearchParams(p.split('?')[1]).get('pageUrl') || '') : EXT + p; }, getManifest: () => copy(manifest), getPlatformInfo: async () => ({ os: 'mac' }), reload: () => {}, sendMessage, onMessage: on, lastError: undefined }),
    storage: { local, session, onChanged: changed }, tabs: full({ ...T, getCurrent: async () => pub(me) }), tabGroups: full(G), windows: full(windows), sidePanel: { open: async () => { panel = true; show(); }, setOptions: async () => {}, setPanelBehavior: async () => {} },
    action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {}, openPopup: async () => {} }, alarms: full({ create: async () => {}, clear: async () => true }), commands: full({ getAll: async () => [] }), scripting: { executeScript: async () => { throw new Error('pretend pages have no words on them'); } },
    permissions: full({ contains: async () => true, request: async () => true }), topSites: { get: async () => [] }, search: { query: async ({ text }) => { await T.create({ url: `https://google.com/search?q=${encodeURIComponent(text)}` }); } },
  };
}
window.sift = chromeFor;

// ---- the pretend claude: it knows the same ready-made plans the real one falls back on without a chatbot ----
const { starter, stepsFor, CARE } = await import(EXT + 'starter.js');
let talking = null;
async function chat() {
  const vault = await import(EXT + 'vault.js'), wants = await vault.load('wants', ''), { list = [], care } = starter(wants), t = tab('https://claude.ai/new', 'claude'); tabs.push(t); activate(t); const chat = $('#chat'); chat.replaceChildren();
  const say = (cls, text) => { const p = document.createElement('p'); p.className = cls; p.textContent = text; chat.append(p); return p; }, here = () => tabs.includes(t); say('mine', `plan my sift:\n${String(wants).trim()}`); const dots = say('theirs dots', '...'); await wait(1700); if (!here()) return pub(t);
  if (care) { await local.remove('wants'); dots.className = 'theirs'; dots.textContent = CARE; return pub(t); }
  const text = list.map(g => `- ${g.name}\n${g.steps.map(s => `  - ${s.name}`).join('\n')}`).join('\n'); await tell({ type: 'tree:paste', text }); await local.remove('wants'); dots.className = 'theirs'; dots.textContent = `done. i put ${list.reduce((n, g) => n + (g.steps.length || 1), 0)} steps in your tree. go back and keep the ones you like.`; await wait(1500); if (here()) { activate(me); T.remove(t.id); } return pub(t);
}
const tell = m => pageChrome.runtime.sendMessage(m);

// ---- what you see: the tabs along the top, and the page you're on ----
let panel = false, menu = false; const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
function show() {
  const strip = $('#tabs'), now = tabs.find(t => t.active) || me, on = new Set(), items = []; for (const t of tabs) {
    const g = groups.find(g => g.id === t.groupId); if (g && !on.has(g)) { on.add(g); const b = el('button', 'pill', g.title || ' '); b.type = 'button'; b.style.setProperty('--c', HEX[g.color]); b.title = g.collapsed ? 'open the group' : 'fold the group'; b.onclick = () => G.update(g.id, { collapsed: !g.collapsed }); items.push(b); } if (g?.collapsed) continue;
    const d = el('div', 'tab' + (t === now ? ' cur' : '') + (t === me ? ' me' : '')), b = el('button', '', t.title); b.type = 'button'; b.onclick = () => activate(t); if (g) d.style.setProperty('--c', HEX[g.color]); const i = new Image(16, 16); i.alt = ''; i.src = t === me ? EXT + 'icons/32.png' : mark(t.url); b.prepend(i); d.append(b); if (t !== me) { const x = el('button', 'x', '×'); x.type = 'button'; x.setAttribute('aria-label', `close ${t.title}`); x.onclick = () => T.remove(t.id); d.append(x); } items.push(d);
  }
  strip.replaceChildren(...items); const cur = strip.querySelector('.cur'); if (cur && (cur.offsetLeft + cur.offsetWidth > strip.offsetLeft + strip.scrollLeft + strip.clientWidth || cur.offsetLeft < strip.offsetLeft + strip.scrollLeft)) strip.scrollLeft = cur.offsetLeft - strip.offsetLeft - 60; const mine = now === me, bot = host(now.url) === 'claude.ai'; $('#page').hidden = !mine; $('#other').hidden = mine; $('#chat').hidden = !bot; $('#fake').hidden = bot; $('#side').hidden = mine || bot || !panel; $('#fake').classList.toggle('own', host(now.url) === 'notes.example'); if (!mine && !bot) { $('#fake h1').textContent = now.title; $('#fake').style.setProperty('--c', SITES[host(now.url)]?.[1] || '#5f6368'); } $('#menu').hidden = !menu;
}
// on a step with nothing open for it yet: that's when the plus is worth pointing at
async function hint() { const t = await read(); document.body.classList.toggle('on', !!t.now && tabs.length === 1); }
const open = (url, title) => { menu = false; T.create({ url: title ? `${url}#${encodeURIComponent(title)}` : url }); };
$('#more').onclick = async () => { menu = !menu; const tree = await read(), n = tree.nodes.find(n => n.id === tree.now), own = $('#menu [data-own]'); own.hidden = !n; if (n) { own.textContent = `something for "${n.name}"`; const top = tree.nodes.find(x => x.id === n.in); own.onclick = () => open('https://notes.example/page', top ? `${n.name} - ${top.name}` : n.name); } show(); };
for (const b of document.querySelectorAll('#menu [data-url]')) b.onclick = () => open(b.dataset.url); addEventListener('click', e => { if (menu && !e.target.closest('#menu,#more')) { menu = false; show(); } });
// a forest takes weeks to grow, so here's one that's already there. it's the same planting code, only with made-up days
$('#grown').onclick = async () => {
  const tree = await import(EXT + 'tree.js'), vault = await import(EXT + 'vault.js'), { KINDS } = await import(EXT + 'bloom.js'), DAY = 864e5, all = await vault.load('forest', []), mine = ['essay for english', 'learn guitar\nget in shape', 'call the dentist', 'build a tiny game', 'midterm in chem\nmidterm in math\nfinal project', 'plan the spring trip\nclean my room']; let at = Date.now() - 74 * DAY; const grown = [];
  for (const wants of mine) { let t = { nodes: [], now: null, parked: [] }; t = tree.grow(t, wants.split('\n').map(name => ({ name, steps: stepsFor(name).map(s => ({ name: s })) }))); for (const n of tree.steps(t)) t = tree.change(t, n.id, () => ({ done: at += DAY * (.4 + Math.random() * 1.3) })); const x = tree.plant(t, null, KINDS[grown.length % KINDS.length]).planted; x.at = at; at += DAY * 2; grown.push(x); }
  await vault.save('forest', [...grown, ...all.filter(x => !grown.some(g => tree.called(g) === tree.called(x)))].slice(-40)); activate(me); $('#page').src = 'about:blank'; await wait(60); ears.splice(0, ears.length, ...ears.filter(e => e.who !== 'page')); for (const e of [changed, updated, removed, regrouped]) e.all.clear(); location.hash = '#forest'; location.reload();
};
$('#over').onclick = async () => { try { localStorage.removeItem('sift-play'); } catch {} await local.clear(); history.replaceState(null, '', location.pathname); location.reload(); };

// ---- start it: the background first, then the page and the panel, the same order chrome does it in ----
const background = window.chrome = chromeFor('background', 'background.js'); await local.set({ agreed: 2, provider: 'rules', newtab: true, chatUsed: 1, setup: 'claude' });
const pageChrome = chromeFor('page', 'newtab.html'), panelChrome = chromeFor('panel', 'sidepanel.html'); window.chromes = { page: pageChrome, panel: panelChrome };
await import(EXT + 'background.js'); const { getTree: read } = await import(EXT + 'focus-read.js'); panel = !!(await read()).now; show(); hint(); changed.addListener(c => c.tree && hint()); for (const e of [made, removed]) e.addListener(() => hint());
$('#page').src = 'play/newtab.html?open' + (location.hash === '#forest' ? '#forest' : ''); if (location.hash === '#forest') history.replaceState(null, '', location.pathname); $('#side').src = 'play/sidepanel.html'; document.body.dataset.ready = 1;
