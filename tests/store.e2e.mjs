// The version in the Chrome Web Store: chrome asks about reading pages when you say ok, not when you install, and nobody needs an invite code.
// Run python3 build.py first. This opens the same zip that gets uploaded.
import { chromium } from 'playwright'; import assert from 'assert'; import https from 'https'; import { execSync } from 'child_process'; import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs'; import { fileURLToPath } from 'url';
const ZIP = fileURLToPath(new URL('../out/sift-store.zip', import.meta.url)), T = '/tmp/sift-store', X = T + '/ext', w = ms => new Promise(r => setTimeout(r, ms)), ok = m => console.log('ok', m), errs = []; rmSync(T, { recursive: true, force: true }); mkdirSync(X, { recursive: true }); execSync(`unzip -q ${ZIP} -d ${X}`);
const m = JSON.parse(readFileSync(X + '/manifest.json')); assert(!m.key); assert(!m.host_permissions); assert.deepEqual(m.optional_host_permissions, ['http://*/*', 'https://*/*']); ok('the zip has no key, and asks for no sites up front');
writeFileSync(X + '/manifest.json', JSON.stringify({ ...m, update_url: 'https://clients2.google.com/service/update2/crx' }));   // what chrome adds when it comes from the store

// every site on the internet is this. sift's server is too, and it says what the real one does
let full = true; const calls = []; execSync(`openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=sift.test -keyout ${T}/k -out ${T}/c 2>/dev/null`);
const srv = https.createServer({ key: readFileSync(T + '/k'), cert: readFileSync(T + '/c') }, async (q, r) => {
  if (!q.headers.host.endsWith('supabase.co')) { r.setHeader('content-type', 'text/html'); const t = /form/.test(q.url) ? 'Math homework 5 answers' : /insta/.test(q.headers.host) ? 'Instagram' : 'Math homework 5: eigenvalues'; return r.end(`<title>${t}</title><h1>${t}</h1>${/form/.test(q.url) ? '<textarea></textarea>' : ''}`); }
  const from = q.headers.origin || ''; if (from.startsWith('chrome-extension://')) for (const [k, v] of Object.entries({ 'access-control-allow-origin': from, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' })) r.setHeader(k, v);
  if (q.method === 'OPTIONS') return r.writeHead(204).end(); let b = ''; for await (const x of q) b += x; calls.push([q.url, b]); r.setHeader('content-type', 'application/json');
  if (q.url.endsWith('/on')) return full ? r.writeHead(403).end('{"error":"invite"}') : r.end('{"on":true}'); r.end('{"jobs":[]}');
}); await new Promise(r => srv.listen(8447, r));
const c = await chromium.launchPersistentContext(T + '/profile', { headless: false, viewport: { width: 1280, height: 800 }, args: ['--no-sandbox', '--no-proxy-server', '--host-resolver-rules=MAP * 127.0.0.1:8447', '--ignore-certificate-errors', `--disable-extensions-except=${X}`, `--load-extension=${X}`] });
c.on('page', p => p.on('pageerror', e => errs.push(`${p.url()}: ${e.message}`))); const sw = c.serviceWorkers()[0] || await c.waitForEvent('serviceworker'); await w(1500);
const base = `chrome-extension://${sw.url().split('/')[2]}/`, may = () => sw.evaluate(() => chrome.permissions.contains({ origins: ['http://*/*', 'https://*/*'] })), got = k => sw.evaluate(async k => (await chrome.storage.local.get(k))[k], k);
assert.equal(await may(), false); ok('right after installing it, it can\'t read any page');

// the first screen. chrome's own question can't be clicked from a test, so this says no to it
let p = c.pages().find(p => p.url().endsWith('welcome.html')); assert(p, 'it says hey'); await p.bringToFront(); const no = p => p.evaluate(() => { chrome.permissions.request = async x => { window.asked = x; return false; }; }); await no(p);
await p.click('#nah'); await p.waitForSelector('#end dl'); assert.match(await p.innerText('#end .small'), /chrome asks if i can read your pages/i); await p.screenshot({ path: T + '/ok.png' }); await p.click('text=ok, sounds good'); await p.waitForSelector('#which');
assert.deepEqual(await p.evaluate(() => window.asked), { origins: ['http://*/*', 'https://*/*'] }); assert.equal(await got('agreed'), 2); ok('it says chrome will ask, and then asks for exactly that');

// connecting a chatbot without a code
assert(await p.isHidden('#code')); await p.click('text=connect claude'); await p.waitForSelector('text=can\'t connect more chatbots'); assert(await p.isVisible('#code')); assert.equal(await p.inputValue('#code'), ''); assert.equal(JSON.parse(calls[0][1]).code, 'sift-chrome-web27x'); ok('when it\'s full, it says so and takes a friend\'s code'); await p.screenshot({ path: T + '/full.png' });
await p.click("text=i don't use a chatbot"); await p.waitForSelector('#wants'); await p.fill('#wants', 'math homework due friday\nclean my room'); await p.click('text=make my tree'); await p.waitForURL(/newtab/); await w(900); ok('and it works without one');

// a step, a page that's half filled in, and a stray
await p.click('#yes').catch(() => {}); await w(600); await no(p); const step = () => p.evaluate(async () => { const t = await (await import('/focus-read.js')).getTree(); return t.nodes.find(n => n.id === t.now)?.name; }); await p.keyboard.press('Escape'); await p.mouse.click(5, 400); await p.click('#now >> text=start'); await w(1200); assert(await step());
const open = u => sw.evaluate(u => chrome.tabs.create({ url: u, active: false }).then(t => t.id), u), grouped = id => sw.evaluate(id => chrome.tabs.get(id).then(t => t.groupId !== -1, () => null), id);
const hw = await open('https://canvas.school.edu/math/homework'), form = await open('https://school.edu/form'); await open('https://www.instagram.com/'); await w(4200); assert(await grouped(hw)); assert(await grouped(form)); const side = await c.newPage(); await side.goto(base + 'sidepanel.html'); await side.waitForSelector('#strays .stray'); assert.match(await side.innerText('#strays'), /instagram/i); ok('titles are enough to keep the homework tabs with the step and ask about instagram');
await side.click('#strays >> text=no, save it'); await side.waitForSelector("text=i'm not allowed to look inside your tabs"); ok('a stray it can\'t check is put away, not closed');
await p.bringToFront(); await p.click('#now >> text=done'); await p.waitForSelector("text=i'm not allowed to look inside your tabs"); assert.equal(await sw.evaluate(async ids => (await Promise.all(ids.map(id => chrome.tabs.get(id).then(() => 1, () => 0)))).join(''), [hw, form]), '11'); await p.screenshot({ path: T + '/blind.png' }); await p.click('text=let it look'); await w(300); assert(await p.evaluate(() => !!window.asked)); ok('done leaves the tabs it can\'t check open, says why, and one click fixes it');

// with a yes from chrome it's the sift everybody knows
const dev = await c.newPage(); await dev.goto('chrome://extensions'); const gave = await dev.evaluate(async id => { try { await chrome.developerPrivate.addHostPermission(id, 'https://*/*'); return 'yes'; } catch (e) { return e.message; } }, base.split('/')[2]); console.log('   chrome said', gave, 'and reading pages is', await may()); await dev.close();
full = false; const q = await c.newPage(); await q.goto(base + 'popup.html'); await w(700); assert(await q.isVisible('#chat')); await q.evaluate(() => { document.querySelector('#chat').open = true; }); assert(await q.isHidden('#codeRow')); await q.click('#chatTurnOn'); await q.waitForFunction(() => document.querySelector('#chatLink').value.includes('supabase.co')); ok('in the popup there is no code to type either'); await q.evaluate(() => { document.querySelector('#settings').open = true; }); await q.screenshot({ path: T + '/popup.png', fullPage: true });
assert.deepEqual(errs, []); ok('no errors'); await c.close(); srv.close(); process.exit(0);
