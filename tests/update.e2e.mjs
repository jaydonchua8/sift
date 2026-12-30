// Updating never loses anything, and sift starts over by itself when its files change. OLD=<folder> tries a real older version.
import { chromium } from 'playwright'; import assert from 'assert'; import { cpSync, readFileSync, rmSync, writeFileSync } from 'fs'; import { tmpdir } from 'os'; import { join } from 'path'; import { fileURLToPath } from 'url';
const X = fileURLToPath(new URL('../extension', import.meta.url)), T = join(tmpdir(), 'sift-update'), wait = ms => new Promise(r => setTimeout(r, ms)), ok = t => console.log('ok', t), errs = []; rmSync(T, { recursive: true, force: true });
const version = (dir, v) => { const f = join(dir, 'manifest.json'), m = JSON.parse(readFileSync(f)); m.version = v; writeFileSync(f, JSON.stringify(m, null, 2)); }, now = JSON.parse(readFileSync(join(X, 'manifest.json'))).version;
const c = await chromium.launchPersistentContext(join(T, 'profile'), { headless: false, viewport: { width: 1280, height: 760 }, ignoreDefaultArgs: ['--disable-extensions'], args: ['--no-sandbox', '--enable-unsafe-extension-debugging'] });
c.on('page', p => p.on('pageerror', e => errs.push(`${p.url()}: ${e.message}`))); const cdp = await c.browser().newBrowserCDPSession();
const dev = await c.newPage(); await dev.goto('chrome://extensions'); await dev.evaluate(() => chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true })); await dev.close();   // chrome switches unpacked extensions off without it
const load = async path => (await cdp.send('Extensions.loadUnpacked', { path })).id;   // the same as pressing load unpacked, or dropping the folder on chrome://extensions
const page = async path => { const p = await c.newPage(); await p.goto(`chrome-extension://${id}/${path}`).catch(() => {}); await wait(900); return p; }, at = end => c.pages().find(p => p.url().endsWith(end));
const running = p => p.evaluate(() => chrome.runtime.getManifest().version), nodes = p => p.evaluate(async () => (await (await import('/focus-read.js')).getTree()).nodes.map(n => n.name)), todos = p => p.evaluate(async () => (await (await import('/board.js')).readSaved()).list.map(x => x.name));

// 1. someone with an older sift, a tree and a to-do, loads this one from another folder
const old = process.env.OLD || join(T, 'old'); if (!process.env.OLD) { cpSync(X, old, { recursive: true }); version(old, '0.9.1'); }
const id = await load(old); await wait(1500); let p = await page('newtab.html'); await p.evaluate(() => chrome.storage.local.set({ agreed: 2 })); assert(!at('#connect'));
for (const [name, into] of [['pass my classes'], ['math homework', 'pass my classes'], ['do problem 1', 'math homework']]) await p.evaluate(async ([name, into]) => { const t = await (await import('/focus-read.js')).getTree(); return chrome.runtime.sendMessage({ type: 'tree:add', name, in: into ? t.nodes.find(n => n.name === into).id : null }); }, [name, into]);
await p.evaluate(() => chrome.runtime.sendMessage({ type: 'add', name: 'call the dentist' })); await wait(400);
const had = [await nodes(p), await todos(p)]; console.log('  before', await running(p), JSON.stringify(had)); assert.equal(had[0].length, 3); assert.equal(had[1].length, 1);
const mine = join(T, 'mine'); cpSync(X, mine, { recursive: true }); assert.equal(await load(mine), id); await wait(2500);
const hey = at('welcome.html#connect'); assert(hey, 'opens the claude part'); await hey.waitForSelector('text=connect claude'); assert.equal(await running(hey), now); assert.equal(await hey.textContent('#say'), "let's grow your tree."); assert(!await hey.isVisible('#go')); await hey.screenshot({ path: join(T, 'connect.png') }); ok('an older sift goes straight to connecting claude');
p = await page('newtab.html'); assert.deepEqual([await nodes(p), await todos(p)], had); await p.screenshot({ path: join(T, 'tree.png') }); ok('the tree and the to-dos are still there');

// 2. new files land in the folder it runs from. the next sift page starts it over
await hey.close(); await p.close(); cpSync(X, mine, { recursive: true }); version(mine, '99.0'); await page('popup.html').catch(() => {}); await wait(3000);
p = at('newtab.html?open'); assert(p, 'the tree comes back'); assert.equal(await running(p), '99.0'); assert.deepEqual([await nodes(p), await todos(p)], had); ok('starts over with the new files, opens the tree again, and keeps everything');
assert.equal(await p.evaluate(async () => (await chrome.storage.local.get('restarted')).restarted), undefined); const q = await page('newtab.html'); await wait(1500); assert(!q.isClosed()); assert.equal(await running(q), '99.0'); assert.equal(c.pages().filter(p => p.url().endsWith('?open')).length, 1); ok('and only once');

// 3. the same files again, or a half-finished manifest, change nothing
cpSync(X, mine, { recursive: true }); version(mine, '99.0'); let r = await page('popup.html'); await wait(1200); assert(!r.isClosed()); await r.close(); writeFileSync(join(mine, 'manifest.json'), '{ "manifest_ver'); r = await page('newtab.html'); await wait(1200); assert(!r.isClosed()); assert.equal(await running(r), '99.0'); ok('nothing new means nothing happens');
console.log('errors', errs); await c.close(); process.exit(errs.length ? 1 : 0);
