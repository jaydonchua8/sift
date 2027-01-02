// Updating never loses anything: the real version 0.18 (out of git) with things in it turns into this one. Then chrome closes and opens again, and new files land in the folder.
// xvfb-run -a -s "-screen 0 1400x1000x24" node tests/update.e2e.mjs
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rig, w } from './rig.mjs';

const REPO = fileURLToPath(new URL('..', import.meta.url)), OLD = '02718de', HOME = join(tmpdir(), 'sift-update'), EXT = join(HOME, 'extension');
const ok = what => console.log('ok', what);
rmSync(HOME, { recursive: true, force: true });
mkdirSync(HOME);
execSync(`git -C "${REPO}" archive ${OLD} extension | tar -x -C "${HOME}"`);

let r, p;
async function open() {
  r = await rig({ port: 9112, ext: EXT, dir: join(HOME, 'profile'), keep: true, args: ['--restore-last-session', '--hide-crash-restore-bubble'] });
  const dev = await r.c.newPage();   // chrome switches an unpacked extension off when it starts over, unless developer mode is on
  await dev.goto('chrome://extensions');
  await dev.evaluate(() => chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }));
  await dev.close();
  await page();
}
async function page() {
  p = await r.c.newPage();
  await p.goto(r.base + 'manifest.json');
}
const ask = m => p.evaluate(m => chrome.runtime.sendMessage(m), m);
const tree = () => p.evaluate(async () => (await import('/store.js')).getTree());
const looks = t => t.nodes.filter(n => !n.in).map(b => [b.name, ...t.nodes.filter(n => n.in === b.id).map(l => `${l.name}${l.done ? ' (done)' : ''}${(l.tabs || []).map(x => ` [${new URL(x.url).hostname}]`).join('')}`)]);
const version = () => p.evaluate(() => chrome.runtime.getManifest().version);
const tabs = () => p.evaluate(async () => { const g = new Map((await chrome.tabGroups.query({})).map(x => [x.id, x])); return (await chrome.tabs.query({})).map(t => ({ id: t.id, url: t.url, active: t.active, group: g.get(t.groupId)?.title || '' })); });
async function until(f, what, ms = 8000) { const end = Date.now() + ms; for (;;) { if (await f().catch(() => false)) return; if (Date.now() > end) assert.fail(what); await w(80); } }
// sift starts over, and its pages close with it
async function restart() { await p.evaluate(() => { chrome.runtime.reload(); }).catch(() => {}); await w(2500); await page(); }

// ---- version 0.18, with a bit of everything in it ----
await open();
assert.equal(await version(), '0.18.0');
await p.evaluate(() => chrome.storage.local.set({ agreed: 2, hey: true, provider: 'chrome', bot: 'chatgpt', newtab: false }));
await ask({ type: 'tree:paste', text: '- make money\n  - library application\n    - tailor resume\n    - fill out the form\n  - ask at the bakery\n- zoo essay\n  - read about zoos\n  - write a draft\n- laundry' });
await ask({ type: 'tree:accept' });
await ask({ type: 'tree:paste', text: '- zoo essay\n  - check the sources' });   // a suggestion nobody looked at yet
const old = async name => (await p.evaluate(async () => (await import('/focus-read.js')).getTree())).nodes.find(n => n.name === name).id;
await ask({ type: 'tree:done', id: await old('tailor resume') });
await ask({ type: 'tree:focus', id: await old('read about zoos') });
await p.evaluate(() => chrome.tabs.create({ url: 'https://en.wikipedia.org/wiki/Capybara', active: false }));
await until(async () => (await tabs()).some(t => t.url.includes('Capybara') && t.group === 'read about zoos'), 'the old one puts it in the group');
await w(1200);
await ask({ type: 'add', id: 'todo1', name: 'call the dentist' });
await ask({ type: 'add', id: 'todo2', name: 'Finish CS 233 lab' });
const trip = await p.evaluate(async () => { const ids = []; for (const u of ['www.instacart.com/store/cart', 'www.allrecipes.com/recipe/79543/fried-rice']) ids.push((await chrome.tabs.create({ url: 'https://' + u, active: false })).id); const g = await chrome.tabs.group({ tabIds: ids }); await chrome.tabGroups.update(g, { title: 'dinner for six', color: 'red' }); await new Promise(r => setTimeout(r, 900)); return g; });
await ask({ type: 'later', groupId: trip });
await p.evaluate(async () => { const { save, load } = await import('/vault.js'), t = await load('tree'); await save('tree', { ...t, parked: [{ url: 'https://www.reddit.com/r/mechanicalkeyboards/', title: 'keyboards', at: 1 }] }); await save('forest', [{ id: 'f1', at: 5, kind: 'daisy', nodes: [{ id: 'a', in: null, name: 'school', done: 0, color: 'blue' }, { id: 'b', in: 'a', name: 'math', done: 0 }, { id: 'c', in: 'b', name: 'lab 1', done: 4 }, { id: 'd', in: null, name: 'groceries', done: 3, color: 'pink' }] }]); });
const before = { tree: await p.evaluate(async () => (await import('/focus-read.js')).getTree()), trash: await ask({ type: 'trash' }) };
console.log('   0.18 had', before.tree.nodes.length, 'things on the tree, 2 to-dos, 1 group put away, 1 saved page, and', before.trash.length, 'in the trash');

// ---- this version lands in the same folder ----
rmSync(EXT, { recursive: true }); cpSync(REPO + '/extension', EXT, { recursive: true });
const NEW = JSON.parse(readFileSync(EXT + '/manifest.json')).version;
await restart();
assert.equal(await version(), NEW);
let t = await tree();
assert.deepEqual(looks(t), [
  ['make money', 'library application: tailor resume (done)', 'library application: fill out the form', 'ask at the bakery'],
  ['zoo essay', 'read about zoos [en.wikipedia.org]', 'write a draft', 'check the sources'],
  ['to do', 'laundry', ...['Finish CS 233 lab', 'call the dentist']],
  ['dinner for six', 'Your cart - Instacart [www.instacart.com]', 'Easy Fried Rice Recipe [www.allrecipes.com]'],
]);
ok('the tree has two levels, and the to-dos, the group and the suggestion are on it');
assert.equal(t.nodes.find(n => n.id === t.now).name, 'read about zoos');
const now = t.nodes.find(n => n.id === t.now), open1 = (await tabs()).find(x => x.url.includes('Capybara'));
assert.equal(now.tabs[0].id, open1.id, 'its open tab is found again');
let s = await ask({ type: 'state' });
assert.deepEqual([s.ok, s.ai, s.now.name, s.later.map(x => x.title)], [true, 'chrome', 'read about zoos', ['keyboards']]);
assert.equal((await ask({ type: 'trash' })).length, before.trash.length);
const forest = await p.evaluate(async () => (await import('/store.js')).getForest());
assert.deepEqual(looks(forest[0]), [['school', 'math: lab 1 (done)'], ['groceries', 'groceries (done)']]);
assert.deepEqual(Object.keys(await p.evaluate(() => chrome.storage.local.get(null))).filter(k => ['board', 'provider', 'wants', 'auto'].includes(k)), [], 'nothing old is left behind');
assert.equal((await p.evaluate(() => chrome.storage.local.get('newtab'))).newtab, false, 'and the settings stay');
ok('the leaf they were on, what was saved for later, the trash and the forest are all there');
assert.equal(await p.evaluate(() => chrome.tabs.query({}).then(l => l.filter(x => x.url.includes('?hi')).length)), 0, 'nobody gets the first run again');

// it happens once. starting over again changes nothing
await restart();
assert.deepEqual(looks(await tree()), looks(t)); assert.equal((await tree()).now, t.now);
ok('and only once');

// ---- chrome closes and opens again, in the middle of a leaf ----
await ask({ type: 'breakStart', minutes: 30 });
const was = await tree();
await p.close(); await w(1500);   // chrome saves what's open now and then
await r.close();
await open();
t = await tree();
assert.deepEqual([t.now, t.brk.until], [was.now, was.brk.until], 'still on the same leaf, and still on a break');
assert.match(await p.evaluate(() => chrome.action.getBadgeText({})), /^(29|30)m$/);
assert.deepEqual((await p.evaluate(() => chrome.alarms.getAll())).map(a => a.name).filter(n => n !== 'chat').sort(), ['break', 'minute']);
const brought = (await tabs()).find(x => x.url.includes('Capybara'));
console.log('   chrome brought the tabs back by itself:', !!brought);
const leaf = (await tree()).nodes.find(n => n.id === t.now);
if (brought) await until(async () => (await tree()).nodes.find(n => n.id === t.now).tabs[0].id === brought.id, 'the leaf finds its tab again');
else assert.equal(leaf.tabs[0].id, undefined);
await ask({ type: 'breakEnd' });
const insta = await p.evaluate(() => chrome.tabs.create({ url: 'https://www.instagram.com/', active: false }).then(t => t.id));
await until(async () => (await tabs()).find(x => x.id === insta).url.endsWith('hold.html'), 'distractions still wait');
const go = await ask({ type: 'start', id: t.now });
assert.equal(go.opened, brought ? 0 : 1);
ok('chrome can close in the middle of a leaf');

// the break ended while chrome was closed
await ask({ type: 'breakStart', minutes: 5 });
await p.evaluate(async () => { const { editTree } = await import('/store.js'); await editTree(t => ({ ...t, brk: { until: Date.now() + 500 } })); });
await p.close(); await w(1200); await r.close(); await open();
assert.deepEqual([(await tree()).brk, await p.evaluate(() => chrome.action.getBadgeText({}))], [null, '']);
ok('a break that ended meanwhile is over');

// ---- new files in the folder, and sift starts over with them by itself ----
await p.evaluate(() => chrome.storage.local.set({ newtab: true }));
const names = looks(await tree()), manifest = JSON.parse(readFileSync(EXT + '/manifest.json'));
writeFileSync(EXT + '/manifest.json', JSON.stringify({ ...manifest, version: '99.0' }));
await p.evaluate(() => { import('/fresh.js'); }).catch(() => {});
await w(3000); await page();
assert.equal(await version(), '99.0');
assert.deepEqual(looks(await tree()), names);
assert((await tabs()).some(x => x.url.includes('newtab.html')), 'and the tree is open again');
ok('new files start it over, and everything is still there');

await r.close();
console.log('all good'); process.exit(0);
