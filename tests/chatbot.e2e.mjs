// A chatbot sorts the tabs: everything it can ask for, what it gets to see, and how far it can go. Sift's server is a pretend one that says what the real one does.
// xvfb-run -a -s "-screen 0 1400x1000x24" node tests/chatbot.e2e.mjs
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { rig, w } from './rig.mjs';

const ok = what => console.log('ok', what), { tabs: TITLES, outlines } = JSON.parse(readFileSync(new URL('./chatbots.json', import.meta.url)));

// ---- the pretend server ----
const server = { full: false, off: false, on: 0, jobs: [], results: new Map(), bodies: [], lines: new Set() };
async function answer(request, response) {
  if (!request.headers.host.endsWith('.supabase.co')) return false;
  const headers = { 'content-type': 'application/json', 'access-control-allow-origin': request.headers.origin || '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
  const say = (status, body) => { response.writeHead(status, headers).end(JSON.stringify(body)); return true; };
  if (request.method === 'OPTIONS') return say(204, {});
  let text = '';
  for await (const part of request) text += part;
  const path = request.url.replace('/functions/v1/sift', ''), body = JSON.parse(text || '{}');
  server.bodies.push([path, text]);
  if (!/^[\w-]{43}$/.test(request.headers['x-sift'] || '')) return say(404, { error: 'not found' });
  if (path === '/on') return server.full ? say(500, { error: 'full' }) : say(200, { on: ++server.on });
  if (path === '/off') return say(200, { off: true });
  if (path === '/pull') return server.off ? say(410, { error: 'off' }) : say(200, { jobs: server.jobs.splice(0) });
  if (path === '/done') { server.results.set(body.id, body.result); return say(200, { ok: true }); }
  return say(404, { error: 'not found' });
}
// just enough of a websocket for the doorbell
function doorbell(request, socket) {
  socket.write(['HTTP/1.1 101 Switching Protocols', 'Upgrade: websocket', 'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${createHash('sha1').update(request.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}`, '', ''].join('\r\n'));
  const line = { topic: '', send(x) { const b = Buffer.from(JSON.stringify(x)); socket.write(Buffer.concat([b.length < 126 ? Buffer.from([129, b.length]) : Buffer.from([129, 126, b.length >> 8, b.length & 255]), b])); } };
  socket.on('data', d => {
    if ((d[0] & 15) !== 1) return;
    let n = d[1] & 127, at = 2;
    if (n === 126) { n = d.readUInt16BE(2); at = 4; }
    const mask = d.subarray(at, at + 4), m = JSON.parse(Buffer.from(d.subarray(at + 4, at + 4 + n)).map((x, i) => x ^ mask[i % 4]).toString());
    if (m.event === 'phx_join') { line.topic = m.topic; server.lines.add(line); }
    line.send({ topic: m.topic, event: 'phx_reply', ref: m.ref, payload: { status: 'ok', response: {} } });
  });
  for (const over of ['close', 'error']) socket.on(over, () => server.lines.delete(line));
}
const ring = () => { for (const l of server.lines) l.send({ topic: l.topic, event: 'broadcast', payload: { event: 'wake' } }); };
async function call(name, args = {}) {
  const id = randomUUID();
  server.jobs.push({ id, name, args });
  ring();
  await until(() => server.results.has(id), `${name} gets an answer`, 20000);
  return server.results.get(id);
}
async function until(f, what, ms = 8000) { const end = Date.now() + ms; for (;;) { if (await f()) return; if (Date.now() > end) assert.fail(what); await w(50); } }

// ---- chrome, with the 24 tabs the two models were asked about ----
const ADDRESS = { 1843: 'canvas.school.edu/257/5', 1841: 'www.reddit.com/r/mk', 1852: 'www.chase.com/accounts/44', 1864: 'www.google.com/travel/flights', 1871: 'www.netflix.com/browse' };
const sites = Object.fromEntries(Object.entries(TITLES).map(([n, title]) => [ADDRESS[n] || `site${n}.example.com/page`, [title === 'private tab' ? 'Chase: $1,204.33' : title, 'x', '#456', title, 'SECRET PAGE TEXT']]));
const r = await rig({ port: 9114, sites, answer }), p = await r.page('manifest.json');
r.web.on('upgrade', doorbell);
const cdp = await r.c.newCDPSession(p); await cdp.send('ServiceWorker.enable');
const ask = m => p.evaluate(m => chrome.runtime.sendMessage(m), m);
const tree = () => p.evaluate(async () => (await import('/store.js')).getTree());
const looks = async () => { const t = await tree(); return t.nodes.filter(n => !n.in).map(b => [b.name, ...t.nodes.filter(n => n.in === b.id).map(l => l.name + (l.done ? ' (done)' : ''))]); };
const node = async name => (await tree()).nodes.find(n => n.name === name);
const at = async id => (await r.tabs()).find(t => t.id === id);

// ---- connecting ----
assert.match((await ask({ type: 'chatOn' })).error, /say ok first/);
await r.store.set({ agreed: 2, hey: true, ai: 'claude' });
server.full = true; assert.equal((await ask({ type: 'chatOn' })).error, "sift can't connect more chatbots right now. try again later, or use chrome's own ai.");
server.full = false; const c = await ask({ type: 'chatOn' });
assert(c.on && /^https:\/\/\w+\.supabase\.co\/functions\/v1\/sift\/u\/[\w-]{43}$/.test(c.link)); assert(server.bodies.filter(b => b[0] === '/on').every(b => b[1] === '{}'), 'nothing is sent along');
await until(() => server.lines.size, 'the doorbell is there'); assert.deepEqual((({ linked, used }) => [linked, used])(await ask({ type: 'state' })), [true, 0]);
ok('connecting takes no code, and it says so when the server is full');

// ---- what it sees ----
const ids = {};
for (const [n] of Object.entries(TITLES)) ids[n] = await r.visit(ADDRESS[n] || `site${n}.example.com/page`);
await until(async () => (await r.tabs()).every(t => t.title), 'the pages load'); await w(800);
let board = await call('get_board');
assert.deepEqual(Object.keys(board), ['note', 'how_to_sort', 'tree', 'open_tabs', 'done_today']);
assert.deepEqual(board.open_tabs.map(t => t.title).sort(), Object.values(TITLES).map(t => t.replaceAll(' |', '')).sort());   // a line in a title could look like one of ours
const sees = JSON.stringify(board); for (const no of ['http', 'example.com', 'chase', '.edu', 'SECRET', 'Chase', '1,204']) assert(!sees.includes(no), no);
assert.match(board.how_to_sort, /there is nothing to accept, even if the tool's description says so\. undo_grouping takes it back\./);
ok('it sees titles, and nothing else');

// ---- both real answers ----
const real = text => text.replace(/\b1[89]\d\d\b(?=[,\]])/g, n => ids[n]);
for (const [who, outline] of Object.entries(outlines)) {
  const a = await call('grow_tree', { outline: real(outline) }), used = new Set(outline.match(/\b1[89]\d\d\b(?=[,\]])/g));
  assert(!a.error, a.error); assert.deepEqual([a.tabs_sorted, a.tabs_for_later], [24, 24 - used.size], who);
  for (const t of (await r.tabs()).filter(t => t.url.startsWith('https:'))) assert(t.group && t.folded, `${who}: ${t.title}`);
  for (const n of Object.keys(TITLES)) assert.equal((await at(ids[n])).group === 'later', !used.has(n), `${who}: ${TITLES[n]}`);
  assert((await ask({ type: 'state' })).used > 0);
  const back = await call('undo_grouping'); assert(back.tabs_put_back >= 24); assert.deepEqual([await looks(), (await r.tabs()).filter(t => t.group).length], [[], 0]);
  assert.match((await call('undo_grouping')).error, /nothing to put back/);
  ok(`what ${who} answered sorts every tab, and undo takes it back`);
}

// ---- a few tries in a row ----
await call('grow_tree', { outline: `- math homework\n  - submit homework 5 [${ids[1843]}]` });
assert.equal((await at(ids[1842])).group, 'later', 'the ones it left out');
let a = await call('grow_tree', { outline: `- math homework\n  - finish the module [${ids[1842]}, ${ids[1845]}]\n  - submit homework 5 [${ids[1843]}, 999]\n- club fair\n  - order the shirts [customink.com]\n  - make the poster` });
assert.deepEqual([a.branches, a.leaves, a.tabs_not_found], [2, 3, 1]);
assert.deepEqual(await looks(), [['math homework', 'submit homework 5', 'finish the module'], ['club fair', 'order the shirts', 'make the poster']]);
assert.deepEqual([(await at(ids[1842])).group, (await node('order the shirts')).tabs[0].url], ['math homework', 'https://customink.com/'], 'out of later and onto the tree');
await call('grow_tree', { outline: '- make a zine\n- find a printer', under: (await node('club fair')).id });
assert.equal((await at(ids[1846])).group, 'later'); assert.deepEqual((await looks())[1], ['club fair', 'order the shirts', 'make the poster', 'make a zine', 'find a printer'], 'an outline without tabs leaves the tabs alone');
assert.match((await call('grow_tree', { outline: '```\n```' })).error, /needs to be a "- " list/); assert.match((await call('grow_tree', { outline: '- a\n  - b [5]' })).error, /none of those tabs are open/); assert.match((await call('grow_tree', { outline: '- a', under: 'zzz' })).error, /gone/);
await call('undo_grouping'); assert.deepEqual([await looks(), (await r.tabs()).filter(t => t.group).length], [[], 0], 'undo goes back to before the first try');
ok('a few tries in a row are one sort');

// ---- private tabs, and names the built-in ai made up from them ----
await call('group_tabs', { groups: [{ name: 'Money', tab_ids: [ids[1852]] }, { name: 'later', tab_ids: [ids[1871]] }, { name: 'rome', tab_ids: [ids[1857], ids[1858], 12345] }] });
assert.deepEqual(await looks(), [['money', 'private tab'], ['rome', TITLES[1857].toLowerCase(), 'livy, the history of rome, book 1 perseus']]); assert.equal((await at(ids[1871])).group, 'later');
await ask({ type: 'sift', branches: [{ name: 'bank stuff', leaves: [{ do: 'pay the chase bill', tabs: [ids[1852]] }] }], later: [], copies: [] });
await call('undo_grouping'); await ask({ type: 'sift', branches: [{ name: 'bank stuff', leaves: [{ do: 'pay the chase bill', tabs: [ids[1852]] }] }, { name: 'rome', leaves: [{ do: 'read livy', tabs: [ids[1858]] }] }], later: [], copies: [] });
board = await call('get_board'); assert.deepEqual(board.tree.map(b => [b.branch, ...b.leaves.map(l => l.leaf)]), [['private', 'private'], ['rome', 'read livy']]); assert(!/chase/i.test(JSON.stringify(board)));
let d = await call('finish_step', { id: (await node('pay the chase bill')).id }); assert.deepEqual([d.finished, d.branches_finished, d.next_leaf.name], ['private', ['private'], 'read livy']);
board = await call('get_board'); assert(!/chase/i.test(JSON.stringify(board)), 'not in what was done today either'); assert.deepEqual((await ask({ type: 'trash' })).map(x => x.name), ['pay the chase bill'], 'your own trash does say it');
await call('edit_task', { id: (await node('pay the chase bill')).id, name: 'money things' }); assert.equal((await call('get_board')).tree[0].leaves[0].leaf, 'money things');
ok('nothing from a private tab gets out, not even what its leaf is called');

// ---- the other tools ----
const fresh = async () => { await ask({ type: 'forget' }); server.lines.clear(); await r.store.set({ agreed: 2, hey: true }); await ask({ type: 'chatOn' }); await until(() => server.lines.size, 'connected again'); };
await fresh(); a = await call('add_tasks', { tasks: ['email my advisor', 'call mom'] }); assert.deepEqual([a.added.length, await looks()], [2, [['to do', 'email my advisor', 'call mom']]]);
await call('order_tasks', { ids: [a.added[1].id] }); assert.deepEqual((await looks())[0], ['to do', 'call mom', 'email my advisor']);
assert.deepEqual(await call('edit_task', { id: a.added[0].id, name: 'email prof smith' }), { changed: true, was: 'email my advisor' }); assert.deepEqual(await call('complete_task', { id: a.added[1].id }), { done: true });
assert((await call('remove_task', { id: a.added[0].id })).removed); assert.deepEqual((await looks())[0], ['to do', 'call mom (done)']); const [gone] = await ask({ type: 'trash' }); assert.equal(gone.put.name, 'email prof smith'); await ask({ type: 'restore', id: gone.id }); assert.deepEqual((await looks())[0], ['to do', 'call mom (done)', 'email prof smith']);
for (const [name, args] of [['edit_task', { id: 'x', name: 'y' }], ['complete_task', { id: 'x' }], ['remove_task', { id: 'x' }], ['finish_step', { id: 'x' }], ['finish_group', { group_id: 5 }]]) assert.match((await call(name, args)).error, /look at the board again/, name);
assert.match((await call('launch_rockets')).error, /update sift/); assert.match((await call('constructor')).error, /update sift/); assert.match((await call('finish_step', { id: (await node('to do')).id })).error, /one at a time/); assert.match((await call('add_tasks', { tasks: [' \u200b '] })).error, /no words/);
ok('the older tools do the closest thing');

await call('grow_tree', { outline: `- rome\n  - read livy [${ids[1857]}, ${ids[1858]}]\n  - write the post [${ids[1860]}]\n- sf trip\n  - book flights [${ids[1864]}]\n  - book the airbnb [${ids[1865]}]` });
board = await call('get_board'); const sf = board.tree.find(b => b.branch === 'sf trip'); assert(Number.isInteger(sf.group_id)); assert.deepEqual(sf.leaves[0].tab_ids, [ids[1864]]); assert(board.open_tabs.find(t => t.tab_id === ids[1864]).on_tree && board.open_tabs.find(t => t.tab_id === ids[1846]).for_later);
assert.deepEqual(await call('finish_group', { group_id: sf.group_id }), { finished: 'sf trip', tabs_closed: 2 }); assert(!await at(ids[1865]));
await ask({ type: 'start', id: (await node('read livy')).id }); assert((await call('get_board')).tree.find(b => b.branch === 'rome').leaves[0].working_on_now);
const post = r.c.pages().find(x => x.url().includes('site1860')); await post.evaluate(() => { document.body.innerHTML += '<textarea></textarea>'; document.querySelector('textarea').value = 'i think romulus'; });
assert.match((await call('finish_step', { id: (await node('write the post')).id })).error, /something is typed/); assert(await at(ids[1860]));
d = await call('finish_step', { id: (await node('read livy')).id }); assert.deepEqual([d.tabs_closed, d.next_leaf.name, d.next_leaf.started], [2, 'write the post', true]);
ok('it can finish things, but never closes what somebody is typing in');

await ask({ type: 'back' }); const pile = []; for (let i = 0; i < 27; i++) pile.push(await r.visit(`pile${i}.example.com/`)); await w(900); await call('grow_tree', { outline: `- pile\n${pile.map((id, i) => `  - read part ${i} [${id}]`).join('\n')}` });
const group = (await call('get_board')).tree.find(b => b.branch === 'pile').group_id, no = await call('finish_group', { group_id: group }); assert.match(no.error, /up to (25 tabs|30 leaves) in 10 minutes/); assert((await r.tabs()).filter(t => t.url.includes('pile')).length === 27, 'nothing closed');
ok('and not too much at once');

// ---- when it goes quiet ----
await cdp.send('ServiceWorker.stopAllWorkers'); await until(() => !server.lines.size, 'the line is down'); server.jobs.push({ id: 'waited', name: 'add_tasks', args: { tasks: ['water the plants'] } }); await ask({ type: 'state' });
await until(() => server.results.has('waited'), 'what waited happens when it wakes up'); assert(await node('water the plants'));
await r.store.set({ agreed: 0 }); assert.match((await call('get_board')).error, /say ok first/); await r.store.set({ agreed: 2 });
server.off = true; ring(); await until(async () => !(await ask({ type: 'state' })).linked, 'the link was turned off on the other side'); assert.equal((await ask({ type: 'chatState' })).link, null);
ok('it survives the background stopping, and notices when the link is turned off');

assert.deepEqual(r.errs.filter(e => /^worker:|manifest\.json/.test(e) && !/status of (500|410)/.test(e)), []);
await r.close();

// ---- from sift's own page. it's a normal new tab, and the chatbot's tab is in front of it when the tree comes in ----
Object.assign(server, { off: false, jobs: [] }); server.lines.clear();
const s = await rig({ port: 9115, answer }); s.web.on('upgrade', doorbell); await s.store.set({ agreed: 2, hey: true, toured: true });
for (const x of s.c.pages()) if (x.url().includes('?hi')) await x.close();
const my = []; for (const x of ['www.khanacademy.org/math/linear-algebra/eigen', 'canvas.school.edu/courses/257/assignments/5', 'www.allrecipes.com/recipe/79543/fried-rice', 'www.reddit.com/r/mechanicalkeyboards/', 'www.allrecipes.com/recipe/79543/fried-rice']) my.push(await s.visit(x));
const newTab = active => s.sw.evaluate(active => chrome.tabs.create({ active }).then(t => t.id), active), spare = await newTab(false); await w(700);
const before = new Set(s.c.pages()), mine = await newTab(true); let q; await until(() => (q = s.c.pages().find(x => !before.has(x) && /newtab/.test(x.url()))), 'sift opens');
const tab = async id => (await s.tabs()).find(t => t.id === id), chats = async () => (await s.tabs()).filter(t => t.url.startsWith('https://claude.ai/')), says = (page, words) => until(async () => words.test(await page.evaluate(() => document.body.innerText)), String(words));
await says(q, /which ai should sort them/); await q.click('[data-ai=chatgpt]'); await q.locator('.btn.main', { hasText: 'connect chatgpt' }).click(); await says(q, /go to the chatgpt tab\.\s+connect chatgpt, 1 of 4\s+in the chatgpt tab, press add/);
{ const p = await s.page('sidepanel.html'); await says(p, /in the chatgpt tab, press add/); await p.locator('.guide .btn.main').click(); await says(p, /2 of 4\s+in the chatgpt tab, name it sift/); await says(q, /2 of 4\s+in the chatgpt tab, name it sift/); await p.click('text=use another ai'); await says(q, /which ai should sort them/); await until(() => p.locator('#guide').isHidden(), 'the guide to go'); await p.close(); ok('what to press says in which tab, and there is a way out'); }
for (const t of await s.tabs()) if (t.url.includes('chatgpt.com')) await s.sw.evaluate(id => chrome.tabs.remove(id), t.id); await q.bringToFront(); await q.click('[data-ai=claude]'); await q.locator('.btn.main', { hasText: 'connect claude' }).click();
await until(async () => (await chats())[0]?.active, "claude's page opens"); await until(() => server.lines.size, 'the doorbell is there');
const panel = await s.page('sidepanel.html'); for (const words of ['i added it']) await panel.locator('.guide .btn.main', { hasText: words }).click();
await until(async () => { const [chat] = await chats(); return chat?.active && chat.url.includes('/new?q=sift%20my%20tabs'); }, 'the chat is in front, with the words in it'); assert.equal((await chats()).length, 1);
await says(panel, /press send in claude\.\s+if claude asks to use sift, press allow\. your tree shows up by itself/); const popup = await s.page('popup.html'); await says(popup, /press send in claude/); await popup.close();
ok('connecting and asking happen in one tab, and the side panel and the popup say what to do there');
const open = (await call('get_board')).open_tabs.map(t => t.tab_id); assert.equal(open.length, 4); assert(open.every(id => my.includes(id)), "sift and the chatbot's own tab aren't in it");
await call('grow_tree', { outline: `- math homework\n  - finish the module [${my[0]}]\n  - submit homework 5 [${my[1]}]\n- make dinner\n  - pick a recipe [${my[2]}]` });
await until(async () => (await tab(mine))?.active, "sift's page is still there, and comes to the front"); await says(q, /your 7 tabs are sorted/); assert(!await tab(spare), 'the other new tab closed'); await says(panel, /this leaf is next/);
const [chat] = await chats(); assert.equal(chat.group, ''); assert(!/claude/i.test(await q.evaluate(() => document.querySelector('#yard').innerText + document.querySelector('#later')?.innerText)));
ok("the tree grows on sift's page, and the tab of the chatbot isn't counted");
await s.visit('www.instacart.com/store/cart'); await says(q, /sort 1 new tab/); await q.click('text=sort 1 new tab'); await until(async () => (await chats()).length === 2, 'another chat'); assert.equal((await tab(chat.id)).url, chat.url);
ok('the next sort starts a new chat, and leaves the old one alone');
assert.deepEqual(s.errs.filter(e => !/favicon/.test(e)), []); await s.close(); console.log('all good'); process.exit(0);
