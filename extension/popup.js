import './fresh.js';
import { chromeAIStatus, downloadChromeAI } from './ai.js';
import { everyTab, extras, why, PAGES } from './tabs.js';
import { toldExtras } from './extras.js';
import * as vault from './vault.js';
import { $, el, icon, s, wait, still, HEX, BALL, REST, perform, fold } from './toss.js';
const send = msg => chrome.runtime.sendMessage(msg);
const say = text => { $('#note').textContent = text || ''; };
const KEYS = ['provider', 'auto', 'collapseOthers', 'ask', 'extras'];
let proposal = null, win = null;

// the board. both work before the ok too, and the button works even when new tabs open google
$('#openBoard').onclick = async () => { await send({ type: 'openBoard' }); window.close(); };
$('#openPanel').onclick = async () => { await chrome.sidePanel.open({ windowId: here }); window.close(); }; let here; chrome.windows.getCurrent().then(w => { here = w.id; });
$('#newtab').onchange = e => chrome.storage.local.set({ newtab: e.target.checked });
async function init() {
  $('#newtab').checked = (await chrome.storage.local.get('newtab')).newtab !== false;
  const name = chrome.runtime.getManifest().short_name, { agreed } = await chrome.storage.local.get('agreed'), ok = agreed === 2;
  $('#name').textContent = document.title = name;
  if (agreed === true) $('#hello h2').textContent = 'new: it reads your pages now';
  $('#hello').hidden = ok; $('main').hidden = $('#settings').hidden = $('#chat').hidden = !ok;
  if (!ok) return;
  win = (await chrome.windows.getCurrent()).id;
  $('#apiKey').value = await vault.load('apiKey', '').catch(() => ''); $('#apiKey').onchange = save;
  const cfg = { provider: 'auto', auto: false, collapseOthers: false, ask: true, extras: false, ...(await chrome.storage.local.get(KEYS)) };
  for (const k of KEYS) { const x = $('#' + k); x.type === 'checkbox' ? (x.checked = !!cfg[k]) : (x.value = cfg[k]); x.onchange = save; }
  $('#pages').hidden = await chrome.permissions.contains(PAGES);
  const c = await send({ type: 'chatState' }); $('#chat').hidden = !c.live; showChat(c); await describe(); refresh();
  const now = await send({ type: 'state' });
  const { show: which } = await chrome.storage.session.get('show'); if (which) { chrome.storage.session.remove('show'); $('#useKey').onclick(); }   // the board sent you here for this
  if (now.thinking) watch(send({ type: 'answer' })); else if (now.ready) render(now.ready);   // it kept going while the popup was closed
}
async function save() {
  const out = {}; for (const k of KEYS) { const x = $('#' + k); out[k] = x.type === 'checkbox' ? x.checked : x.value.trim(); }
  await chrome.storage.local.set(out);
  const key = $('#apiKey').value.trim(); if (key) await vault.save('apiKey', key); else await chrome.storage.local.remove('apiKey');
  describe();
}

// ---- which ai is doing the sorting, and turning one on ----
let nano = 'unavailable', loading = false, view = 'home', again = 0;
async function describe() {
  const p = $('#provider').value, claude = $('#apiKey').value.trim() && (p === 'claude' || p === 'auto'); await aiCard();
  say(claude ? 'titles, addresses and page text go to claude to be sorted.' : linked ? 'your connected chatbot can see your to-dos, groups and tab titles.' : 'nothing leaves this computer.');
  $('#provNote').textContent = claude ? 'claude works out what each tab is for.' : p === 'claude' ? 'add your api key below. until then it goes by matching words.' : p === 'rules' ? 'tabs that share the same words go together. it can miss what a tab is for.' : nano === 'available' ? "chrome's ai works out what each tab is for." : "there's no ai on yet, so it goes by matching words.";
}
async function aiCard() {
  const p = $('#provider').value, key = $('#apiKey').value.trim(); nano = await chromeAIStatus();
  const need = p === 'chrome' || (p === 'auto' && !key), small = !!$('#open .card:not(.extra)'), soon = nano === 'downloading';
  $('#ai').hidden = !need || nano === 'available' || view !== 'home'; $('#ai').classList.toggle('small', small);
  clearTimeout(again); if (soon) again = setTimeout(aiCard, 4000);
  if (loading) return;
  $('#aiHead').textContent = soon ? "chrome's ai is downloading" : "turn on chrome's ai";
  $('#aiText').textContent = small ? (soon ? "chrome's ai is downloading. it'll be ready in a few minutes." : 'right now it only goes by matching words.')
    : soon ? "you can close this. it'll be ready in a few minutes, and then it can work out what each tab is for."
    : `right now it only goes by matching words. with the ai on, it works out what each tab is for. ${nano === 'unavailable' ? 'switch on "on-device ai" in chrome\'s settings. it\'s free, stays on this computer, and needs about 20 gb of free space.' : "it's free and stays on this computer."}`;
  $('#aiGo').hidden = soon; $('#aiGo').disabled = false; $('#aiGo').textContent = small ? 'turn on the ai' : nano === 'unavailable' ? "open chrome's ai settings" : 'download it, about 4 gb';
}
$('#aiGo').onclick = async () => {
  if (nano === 'unavailable') return void chrome.tabs.create({ url: 'chrome://settings/ai' });
  loading = true; $('#aiGo').disabled = true; $('#aiGo').textContent = 'starting...';
  try { await downloadChromeAI(f => { $('#aiGo').textContent = `downloading ${Math.round(f * 100)}%`; }); loading = false; await describe(); say("chrome's ai is ready. try grouping again."); }
  catch (e) { loading = false; await aiCard(); $('#aiText').textContent = `that didn't work: ${e.message}`; }
};
$('#around').onclick = async () => { await chrome.tabs.create({ url: 'welcome.html' }); window.close(); };
$('#useKey').onclick = () => { $('#settings').open = true; $('#apiKey').focus(); };

// ---- your own chatbot ----
let linked = false, bot = null;
const BOTS = {
  claude: ['claude.ai/customize/connectors', ['press + add, then add custom connector', 'paste your link and press continue', 'for sign-in method pick no sign-in, then add', 'in a chat, ask it to "look at my sift board"']],
  chatgpt: ['chatgpt.com/plugins', ['press +, then add custom mcp server. if it isn\'t there, turn on developer mode in settings', 'name it sift and paste your link as the server url', 'pick no authentication, then create it', 'install it, and pick sift in a chat']],
  gemini: ['gemini.google.com/apps', ['under custom apps, press add a custom app', 'paste your link and press next', 'in a chat, ask it to "look at my sift board"']],
};
function showChat(r) {
  if (r.error) { $('#chatNote').textContent = r.error; return; }
  linked = r.on; $('#chatNote').textContent = ''; $('#chatOffBox').hidden = r.on; $('#chatOnBox').hidden = $('#chatOnTag').hidden = !r.on; $('#chatLink').value = r.link || '';
  $('#chatUsed').textContent = r.used ? `last used ${ago(r.used)}.` : "no chatbot has used it yet.";
}
const copyLink = () => navigator.clipboard.writeText($('#chatLink').value);
const flip = type => async e => { const b = e.currentTarget; b.disabled = true; $('#chatNote').textContent = 'one second...'; showChat(await send({ type, code: $('#chatCode').value })); b.disabled = false; describe(); };
$('#chatTurnOn').onclick = flip('chatOn'); $('#chatTurnOff').onclick = flip('chatOff'); $('#chatLink').onfocus = e => e.target.select();
$('#chatCopy').onclick = async () => { await copyLink(); $('#chatCopy').textContent = 'copied'; setTimeout(() => { $('#chatCopy').textContent = 'copy'; }, 1500); };
for (const b of document.querySelectorAll('#bots button')) b.onclick = () => {
  bot = b.dataset.bot; for (const x of document.querySelectorAll('#bots button')) x.setAttribute('aria-pressed', x === b);
  $('#how').hidden = false; $('#how ol').replaceChildren(...BOTS[bot][1].map(t => el('li', '', t))); $('#chatOpen').textContent = `copy my link and open ${bot}`;
};
$('#chatOpen').onclick = async () => { await copyLink(); chrome.tabs.create({ url: 'https://' + BOTS[bot][0] }); };

// ---- sorting ----
const show = v => { view = v; $('#go').hidden = v !== 'home'; $('#busy').hidden = v !== 'busy'; $('#preview').hidden = v !== 'preview'; $('#mine').hidden = v === 'preview'; aiCard(); };
chrome.runtime.onMessage.addListener(m => {
  if (m.type !== 'progress') return;
  $('#step').textContent = m.text; const at = m.text.match(/(\d+) of (\d+)/); if (at) { $('#bar').max = +at[2]; $('#bar').value = +at[1]; } else $('#bar').removeAttribute('value');
});
async function watch(job) {
  show('busy'); say(''); $('#step').textContent ||= 'reading your tabs...';
  const r = await job; $('#step').textContent = '';
  if (r?.groups?.length && r.made == null) return render(r);
  show('home'); if (!r || r.stopped) return describe();
  say(r.error || (r.made ? told(r) : r.note)); refresh();
}
const told = r => (r.shut?.closed || r.shut?.typed ? toldExtras(r.shut) + ' ' : '') + (r.same ? 'your tabs are already sorted.' : `made ${r.made} group${s(r.made)}.${r.moved ? ` ${r.moved} tab${s(r.moved)} changed windows.` : ''}${r.failed ? ` ${r.failed} couldn't be moved. try again.` : ''}`);
$('#go').onclick = () => watch(send({ type: $('#ask').checked ? 'propose' : 'groupNow' }));
$('#stop').onclick = () => { $('#step').textContent = 'stopping...'; send({ type: 'stop' }); };

function render(p) {
  proposal = p; show('preview');
  const by = { claude: 'sorted by claude.', chrome: "sorted by chrome's ai.", rules: 'sorted by matching words.' }[p.provider];
  say([p.note || by, p.moving ? `${p.moving} tab${s(p.moving)} will change windows.` : ''].filter(Boolean).join(' '));
  $('#groups').replaceChildren(...p.groups.map((g, i) => {
    const li = el('li'), top = el('div', 'gh'), cb = Object.assign(el('input'), { type: 'checkbox', checked: true, id: 'g' + i }), name = Object.assign(el('input'), { type: 'text', value: g.name, id: 'n' + i, maxLength: 40 });
    cb.setAttribute('aria-label', 'include ' + g.name); name.setAttribute('aria-label', 'group name');
    top.append(cb, name, el('span', '', g.tabs.length)); li.append(top);
    if (g.goal) li.append(el('p', 'goal', g.goal));
    const row = t => { const d = el('div', 'tab'); d.append(icon(t.url), el('span', '', t.title || t.url)); return d; }, few = g.tabs.length > 5 ? 4 : 5;
    li.append(...g.tabs.slice(0, few).map(row));
    if (g.tabs.length > few) { const more = el('button', 'link', `${g.tabs.length - few} more`); more.type = 'button'; more.onclick = () => more.replaceWith(...g.tabs.slice(few).map(row)); li.append(more); }
    return li;
  }));
  if (p.extra?.length) {   // switched on in settings: say which ones will close
    const li = el('li'), top = el('div', 'gh'), cb = Object.assign(el('input'), { type: 'checkbox', checked: true, id: 'gx' }), name = el('label', '', `close ${p.extra.length} extra tab${s(p.extra.length)}`); name.htmlFor = 'gx'; top.append(cb, name); li.append(top);
    li.append(...p.extra.map(t => { const d = el('div', 'tab'); d.append(icon(t.url), el('span', '', t.empty ? 'new tab' : t.title || t.url), el('small', '', why(t))); return d; })); $('#groups').append(li);
  }
}
$('#notnow').onclick = async () => { await send({ type: 'notNow' }); show('home'); describe(); refresh(); };
$('#preview').onsubmit = async e => {
  e.preventDefault(); $('#apply').disabled = true;
  const groups = proposal.groups.map((g, i) => ({ on: $('#g' + i).checked, was: g.name, name: $('#n' + i).value.trim().toLowerCase() || g.name, tabIds: g.tabs.map(t => t.id) })).filter(g => g.on);
  const r = await send({ type: 'apply', groups, close: !!$('#gx')?.checked });
  $('#apply').disabled = false; show('home'); await describe(); say(r?.error || told(r)); refresh();
};
$('#undo').onclick = async e => {
  const back = e.currentTarget.dataset.back, r = await send({ type: back ? 'putBack' : 'ungroup' });
  say(r.error || (back ? 'everything is back where it was.' : `ungrouped ${r.ungrouped} tab${s(r.ungrouped)}.`)); refresh();
};

// ---- your groups, and the ritual for finishing one ----
let trash = [], tossing = 0; const unfolded = new Set();

function card(g) {
  const li = el('li', 'card'), inner = el('div', 'in'), top = el('div', 'top'), icons = el('span', 'icons'), done = el('button', 'mini', 'done');
  li.style.setProperty('--c', HEX[g.color] || HEX.grey);
  const n = g.tabs.length, open = unfolded.has(g.id), arrow = fold(n, open, `${open ? 'hide' : 'show'} ${g.extra ? 'them' : `the tabs in ${g.name}`}`), name = el(g.extra ? 'b' : 'button', g.extra ? 'name plain' : 'name', g.name);
  icons.append(...g.tabs.slice(0, 8).map(t => icon(t.url))); done.type = 'button'; done.onclick = () => toss(li, g);
  if (g.extra) { li.classList.add('extra'); done.textContent = 'close'; done.setAttribute('aria-label', `close ${n} extra tab${s(n)}`); li.title = "pages you already have open in another tab, and empty new tabs"; }
  else { done.setAttribute('aria-label', `done with ${g.name}, close its ${n} tab${s(n)}`); name.type = 'button'; name.title = g.here ? 'go to this group' : 'go to this group, in another window'; name.onclick = () => send({ type: 'jump', groupId: g.id }); }
  arrow.onclick = () => { open ? unfolded.delete(g.id) : unfolded.add(g.id); const next = card(g); li.replaceWith(next); next.querySelector('.fold').focus(); more(); const list = next.querySelector('.list'); if (list && !still) list.animate([{ height: 0, opacity: 0 }, { height: list.offsetHeight + 'px', opacity: 1 }], { duration: 150, easing: 'ease-out' }).finished.then(() => { next.scrollIntoView({ block: 'nearest' }); more(); }); };
  top.append(name, icons, arrow, done); inner.append(top); if (open) inner.append(list(g)); li.append(inner); return li;
}
// the dropdown: every tab in the group. click one to go to it, or close just that one
function list(g) {
  const ul = el('ul', 'list');
  ul.append(...g.tabs.map(t => {
    const li = el('li'), go = el('button', 'go'), x = el('button', 'shut'), title = t.empty ? 'new tab' : t.title || t.url; go.type = x.type = 'button'; go.title = title; go.append(icon(t.url), el('span', '', title)); if (t.times || t.empty) go.append(el('small', '', why(t))); else if (t.extra) go.append(el('small', '', 'extra'));
    go.onclick = async () => { if (g.id > 0) await chrome.tabGroups.update(g.id, { collapsed: false }).catch(() => {}); await chrome.tabs.update(t.id, { active: true }).catch(() => {}); chrome.windows.update(t.windowId ?? g.windowId, { focused: true }).catch(() => {}); };
    x.setAttribute('aria-label', `close ${title}`); x.title = 'close this tab'; x.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 3 6 6M9 3 3 9"/></svg>'); x.onclick = async () => { li.remove(); await chrome.tabs.remove(t.id).catch(() => {}); refresh(); };
    li.append(go, x); return li;
  }));
  return ul;
}
const more = () => $('#open').classList.toggle('more', $('#open').scrollHeight - $('#open').clientHeight - $('#open').scrollTop > 6);
$('#open').onscroll = more; new ResizeObserver(more).observe($('#open'));
async function refresh() {
  if (tossing) return;
  const [groups, t, now, tabs, extra] = await Promise.all([send({ type: 'groups', windowId: win }), send({ type: 'trash' }), send({ type: 'state' }), everyTab(), extras()]), ids = new Set(extra.map(t => t.id)); for (const g of groups) for (const t of g.tabs) t.extra = ids.has(t.id);
  if (tossing) return;
  trash = t; $('#open').replaceChildren(...(extra.length ? [card({ id: 'extras', name: 'extra tabs', extra: true, color: 'grey', tabs: extra })] : []), ...groups.flatMap((g, i) => [...(i && !g.here && groups[i - 1].here || !i && !g.here ? [el('li', 'other', 'in other windows')] : []), card(g)])); showTrash(groups.length);
  const wins = new Set(tabs.map(t => t.windowId)).size; $('#count').textContent = `${tabs.length} tab${s(tabs.length)}${wins > 1 ? ` in ${wins} windows` : ''}`;
  $('#undo').hidden = !now.undo && !groups.length; $('#undo').dataset.back = now.undo ? 1 : ''; $('#undo').textContent = now.undo ? 'put my tabs back how they were' : 'ungroup everything'; await aiCard(); more();
}
const ago = at => { const m = Math.round((Date.now() - at) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} day${s(Math.round(m / 1440))} ago`; };
function showTrash(groups) {
  const today = trash.filter(x => !x.extra && new Date(x.at).toDateString() === new Date().toDateString()).length;
  $('#trash').hidden = !groups && !trash.length;
  $('#tally').textContent = today ? `${today} done today` : trash.length ? 'nothing finished yet today' : 'click done when you finish a group.'; $('#tally').style.fontWeight = trash.length ? 600 : 400;
  $('#pull').hidden = !trash.length; if (!trash.length) openTrash(false);
  $('#balls').replaceChildren(...trash.slice(0, 6).reverse().map((x, i) => { const b = el('i'); b.innerHTML = BALL; b.style.cssText = `left:${REST[i][0] * 100}%;top:${REST[i][1] * 100}%;rotate:${i * 67}deg;--c:${HEX[x.color] || HEX.grey}`; return b; }));
  $('#old ul').replaceChildren(...trash.map(x => { const li = el('li'), name = el('b', 'name', x.name), b = el('button', 'link', 'pull out'); name.style.setProperty('--c', HEX[x.color] || HEX.grey); b.type = 'button'; b.setAttribute('aria-label', `pull ${x.name} out of the trash`); b.onclick = () => pull(x.id); const n = x.tabs.length, on = unfolded.has(x.id), text = `${n ? `${n} tab${s(n)}, ` : ''}${ago(x.at)}`, more = n ? fold(text, on, `${on ? 'hide' : 'show'} the tabs in ${x.name}`) : el('span', '', text); if (n) more.onclick = () => { on ? unfolded.delete(x.id) : unfolded.add(x.id); showTrash(groups); }; li.append(name, more, b);
    if (on) { const ul = el('ul', 'list'); ul.append(...x.tabs.map(t => { const row = el('li'), go = el('button', 'go'); go.type = 'button'; go.title = t.title || t.url; go.append(icon(t.url), el('span', '', t.title || t.url)); go.onclick = () => chrome.tabs.create({ url: t.url }); row.append(go); return row; })); li.append(ul); }
    return li; }));
}
function openTrash(on) { $('#old').hidden = !on; $('#can').setAttribute('aria-expanded', on); }
$('#can').onclick = () => openTrash($('#old').hidden && trash.length > 0);
$('#pull').onclick = () => trash[0] && pull(trash[0].id);
$('#empty').onclick = async () => { trash = await send({ type: 'emptyTrash' }); showTrash($('#open').querySelectorAll('.card:not(.extra)').length); say('the trash is empty.'); };
async function pull(id) {
  const r = await send({ type: 'restore', id, windowId: win });
  const x = trash.find(x => x.id === id);
  $('#note').textContent = r.error || `${x?.extra ? `${r.restored} extra tab${s(r.restored)} ${r.restored === 1 ? 'is' : 'are'} back` : `${r.name} is back${r.restored ? `, ${r.restored} tab${s(r.restored)}` : ''}`}.${r.failed ? ` ${r.failed} could not be reopened.` : ''}`;
  await wait(200); refresh();
}

async function toss(li, g) {
  const n = g.tabs.length, step = Math.min(140, 900 / n), shown = g.tabs.slice(0, 6), crossed = step * n + 220, land = still ? 0 : crossed + 1450;
  tossing++; li.querySelector('.list')?.remove(); li.querySelector('.fold').ariaExpanded = 'false'; li.querySelector('.mini').disabled = true; li.querySelector('.mini').classList.add('hit'); say('');
  const closing = send(g.extra ? { type: 'closeExtras' } : { type: 'finish', groupId: g.id, hold: land });   // the tabs close for real while this plays
  if (!still) await perform(li, g, shown, step * n / shown.length, crossed);
  const r = await closing; tossing--;
  if (r.error) { $('#note').textContent = r.error; return refresh(); }
  $('#note').textContent = g.extra ? toldExtras(r) : r.kept ? `${g.name}: ${r.closed} closed. ${r.kept} still open, chrome is asking about unsaved work there.` : `${g.name} is done, ${r.closed} tab${s(r.closed)} closed.`;
  if (!still) await li.animate([{ height: li.offsetHeight + 'px', opacity: 0 }, { height: 0, opacity: 0 }], { duration: 200, easing: 'ease-out' }).finished;
  li.remove(); refresh();
}
// ---- first run, and starting over ----
const allow = () => chrome.permissions.request(PAGES).catch(() => false);   // chrome shows its own prompt, unless it was allowed at install
$('#agree').onclick = async () => { const asked = allow(); await chrome.storage.local.set({ agreed: 2 }); await asked; init(); };
$('#pages').onclick = async () => { $('#pages').hidden = await allow(); };
$('#forget').onclick = async e => {
  const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'sure? this deletes your key, settings, tree, saved tabs, to-do list and the trash'; return; }
  await send({ type: 'chatOff' }).catch(() => {}); const r = await send({ type: 'forget' }).catch(e => ({ error: e.message })); if (r?.error) return say(r.error); location.reload();
};
init();
