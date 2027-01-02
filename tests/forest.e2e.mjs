// Your forest: trees that go back into the distance, walking, picking, planting, and the one tree you picked.
// node tests/forest.e2e.mjs   the page here has the extension's own security rules, and nothing else of the extension
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { readFileSync, existsSync } from 'fs';
import http from 'http';
import assert from 'assert';

const need = createRequire(existsSync('/opt/npm-tools') ? '/opt/npm-tools/node_modules/' : import.meta.url), { chromium } = need('playwright');
const root = fileURLToPath(new URL('..', import.meta.url)), PORT = 9142, wait = ms => new Promise(r => setTimeout(r, ms)), ok = m => console.log('ok', m);
const RULES = JSON.parse(readFileSync(root + 'extension/manifest.json')).content_security_policy.extension_pages;

// ---- a page with a forest on it. /long is one that scrolls and has a heading over the forest, like the website ----
const page = (styles, over = '') => `<!doctype html><html lang="en"><meta charset="utf-8"><title>forest</title>
<meta name="color-scheme" content="light dark"><meta name="viewport" content="width=device-width">
<style>html,body{margin:0;height:100%}#one{position:fixed;inset:0}#box{position:fixed;z-index:9;top:0;right:0;width:40px}${styles}</style>
<input id="box" aria-label="somewhere to type">${over}<div id="woods"></div><div id="one" hidden></div><script type="module" src="/page.js"></script></html>`;
const PAGES = {
  '/': page('#woods{position:fixed;inset:0}'),
  '/long': page('body{height:3000px}#woods{position:sticky;top:0;height:100vh}#words{position:fixed;top:0;margin:0;z-index:2;font:40px/1.2 sans-serif}',
    '<p id="words">every tree you finish<br>goes in your forest.<br>keep scrolling.</p>'),
};

// what runs on that page: made-up trees, and short ways to start, pick and look
function inPage(forest, planted, shape) {
  const KINDS = ['cherry', 'lily', 'daisy', 'forget-me-not', 'camellia', 'buttercup'], DAY = 864e5, NOW = Date.UTC(2027, 0, 1, 18);
  const BRANCHES = [['math homework', 'blue'], ['make dinner', 'orange'], ['summer job', 'green']], $ = s => document.querySelector(s);
  const tree = (i, n) => {
    const at = NOW - (n - 1 - i) * DAY, leaves = 1 + i * 5 % 9;
    const nodes = BRANCHES.slice(0, i % 3 + 1).flatMap(([name, color], b) => [
      { id: `${i}b${b}`, in: null, name, color, done: 0 },
      ...Array.from({ length: leaves }, (_, l) => ({ id: `${i}b${b}l${l}`, in: `${i}b${b}`, name: `leaf ${b}${l}`, done: at - (l * 7 % leaves) * 36e5 })),
    ]);
    return { id: `t${i}`, name: `tree ${i}`, line: `day ${i}`, kind: KINDS[i % 6], nodes, at };
  };
  window.make = n => Array.from({ length: n }, (_, i) => tree(i, n));
  // one from before there were only two levels
  const OLD = [['a', null, 'get good grades'], ['b', 'a', 'cs 128'], ['c', 'b', 'finish the lab'], ['d', 'b', 'do the quiz'],
    ['e', 'a', 'math 257'], ['f', 'e', 'problem set 4'], ['g', 'e', 'go to office hours'], ['h', 'g', 'ask about 3']];
  window.deep = { id: 'old', kind: 'lily', at: NOW, nodes: OLD.map(([id, up, name], i) => ({ id, in: up, name, color: up ? undefined : 'blue', done: NOW - i * 36e5 })) };
  window.start = (n, more = {}) => {
    window.f?.stop(); window.picked = []; window.trees = typeof n === 'number' ? window.make(n) : n;
    window.f = forest($('#woods'), { trees: window.trees, onPick: (t, r) => window.picked.push([t.id, r && [r.left, r.top, r.width, r.height]]), ...more });
  };
  window.pick = (t, more = {}) => { $('#one').hidden = false; window.said = []; window.p = planted($('#one'), t, { home: () => window.f.where(t.id), ...more }); };
  window.unpick = () => { window.p.stop(); $('#one').hidden = true; return $('#one').childElementCount; };
  window.shape = shape;
  // every tree, the newest first: where it is, how tall, and the box of its name when that shows
  window.see = () => [...document.querySelectorAll('.forest-tree')].map(b => {
    const r = b.getBoundingClientRect(), w = b.querySelector('.forest-words').getBoundingClientRect(), named = b.classList.contains('forest-named');
    const words = named ? [w.left, w.top, w.right, w.bottom] : null;
    return { name: b.textContent, off: b.classList.contains('forest-off'), left: r.left, right: r.right, top: r.top, foot: r.bottom, tall: r.height, words };
  });
  window.ready = true;
}
const SCRIPT = `import { forest, planted } from '/extension/forest.js'; import { shape } from '/extension/paint.js'; (${inPage})(forest, planted, shape);`;

const TYPE = { js: 'text/javascript', css: 'text/css', woff: 'font/woff' };
const server = http.createServer((q, s) => {
  const f = q.url.split('?')[0], send = (type, body) => { s.setHeader('content-type', type); s.end(body); };
  s.setHeader('cache-control', 'no-store');
  if (PAGES[f]) { s.setHeader('content-security-policy', RULES); return send('text/html', PAGES[f]); }
  if (f === '/page.js') return send('text/javascript', SCRIPT);
  try { send(TYPE[f.split('.').pop()] || 'text/plain', readFileSync(root + f.slice(1))); } catch { s.writeHead(404); s.end(); }
}).listen(PORT);

const browser = await chromium.launch({ args: ['--no-sandbox'] }), errors = [], W = 1280, H = 760;
async function open(path = '/', more = {}) {
  const c = await browser.newContext({ viewport: { width: W, height: H }, acceptDownloads: true, ...more }), p = await c.newPage();
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && !/favicon/.test(m.text()) && errors.push(m.text()));
  await p.goto(`http://localhost:${PORT}${path}`); await p.waitForFunction(() => window.ready); return p;
}
let p = await open();
const see = () => p.evaluate(() => see()), z = () => p.evaluate(() => f.z), text = s => p.textContent(s);
// until everything stands still
async function settled() {
  const quiet = () => p.evaluate(async () => { if (f.moving) return false; await new Promise(r => setTimeout(r, 120)); return !f.moving; });
  for (let i = 0; i < 200; i++) { if (await quiet()) return; await wait(60); }
  assert.fail('it never stands still');
}
const start = async (n, more) => { await p.evaluate(([n, more]) => window.start(n, more), [n, more]); await settled(); };
const walk = async to => { await p.evaluate(z => f.walk(z), to); await settled(); };
// no name is cut off, and none lies on another
function tidyNames(list, w, h, when) {
  const named = list.filter(t => t.words), cross = (a, b) => a[0] < b[2] - 1 && a[2] > b[0] + 1 && a[1] < b[3] - 1 && a[3] > b[1] + 1;
  for (const t of named) assert(t.words[0] >= 0 && t.words[2] <= w && t.words[3] <= h, `${when}: the name of ${t.name} is cut off`);
  for (const a of named) for (const b of named) if (a !== b) assert(!cross(a.words, b.words), `${when}: ${a.name} and ${b.name} are on top of each other`);
}

// ---- it goes back into the distance ----
for (const n of [0, 1, 2, 3, 12, 60, 300]) {
  await start(n); const list = await see(), [first] = list;
  assert.equal(list.length, n); if (!n) continue;
  assert.equal(first.name, `tree ${n - 1}day ${n - 1}`, 'the newest one comes first');
  assert(first.left >= 0 && first.right <= W && first.foot < H && first.tall > 150 && first.words, `${n}: the newest tree is right in front, with its name`);
  tidyNames(list, W, H, `${n} trees`);
  if (n >= 12) {
    assert(list.at(-1).foot < first.foot - 100, `${n}: the oldest one is higher up`);
    for (let i = 6; i < Math.min(n, 100); i++) assert(list[i].foot < list[i - 6].foot, `${n}: and everything in between goes up bit by bit`);
  }
  assert(await p.evaluate(() => {
    const d = document.documentElement, fits = d.scrollWidth <= innerWidth && d.scrollHeight <= innerHeight;
    return fits && [...document.querySelectorAll('#woods, #woods *')].every(e => !/auto|scroll/.test(getComputedStyle(e).overflow));
  }), 'nothing has a scrollbar');
}
ok('1, 2, 3, 12, 60 and 300 trees go back into the distance, the newest in front, with names that fit');

for (const [width, height] of [[1440, 900], [1024, 700], [390, 844], [360, 640], [1920, 1080]]) for (const n of [1, 12]) {
  await p.setViewportSize({ width, height }); await start(n); const list = await see(), [a] = list, when = `${n} at ${width}x${height}`;
  assert(a.left >= 0 && a.right <= width && a.tall > height * 0.2 && a.words, `${when}: all of the newest tree is in the window, with its name`);
  tidyNames(list, width, height, when);
}
await p.setViewportSize({ width: W, height: H });
ok('the newest tree is right in front of you on every screen, all of it');

// ---- walking ----
// where you are in every frame while something happens
async function film(run, ms = 900) {
  await p.evaluate(() => { window.zs = []; (function go() { if (window.zs) { zs.push(f.z); requestAnimationFrame(go); } })(); });
  await run(); await wait(ms); return p.evaluate(() => { const a = zs; window.zs = null; return a; });
}
await start(40); await p.mouse.move(640, 400);
let zs = await film(() => p.mouse.wheel(0, 380)), steps = zs.map((z, i) => i ? z - zs[i - 1] : 0);
assert(zs.at(-1) > 0.1, 'scrolling walks in'); assert(Math.min(...steps) > -1e-9, 'and never wobbles back'); assert(Math.max(...steps) < zs.at(-1) * 0.5, 'it eases, it does not jump');
zs = await film(() => p.keyboard.press('End'), 3200); assert(Math.max(...zs) <= 1 && zs.at(-1) > 0.999, 'the end is the end'); await settled();
const there = await see(), oldest = there.at(-1);
assert(oldest.left >= 0 && oldest.right <= W && oldest.words && oldest.tall > 150, 'your very first tree stands at the end, right in front of you');
assert(there.filter(t => !t.off).length <= 2, 'and the ones you walked past are gone');
zs = await film(async () => { for (let i = 0; i < 5; i++) await p.mouse.wheel(0, 2000); }, 300); assert(Math.max(...zs) <= 1, 'and you can not go past it');
zs = await film(() => p.keyboard.press('Home'), 3200); assert(Math.min(...zs) >= 0 && zs.at(-1) < 0.001, 'and back to the front');
await p.keyboard.press('ArrowUp'); await settled(); const further = await z(); assert(further > 0);
await p.keyboard.press('ArrowDown'); await settled(); assert(await z() < further, 'the arrow keys walk both ways');
await p.focus('#box'); await p.keyboard.press('ArrowUp'); await wait(300); assert(await z() < 0.001, 'but not while you type somewhere'); await p.evaluate(() => document.activeElement.blur());
for (const to of [0.15, 0.3, 0.5, 0.8]) { await walk(to); tidyNames(await see(), W, H, `walked to ${to}`); }
ok('scrolling and the arrow keys walk, it eases, and it stops at both ends');

// ---- dragging, pointing and picking ----
await walk(0); await p.mouse.move(640, 300); await p.mouse.down();
for (let y = 300; y <= 480; y += 20) { await p.mouse.move(640, y); await wait(16); }
await p.mouse.up(); await wait(500);
assert(await z() > 0.08, 'you can pull the ground toward you'); assert.equal(await p.evaluate(() => picked.length), 0, 'and a drag never picks a tree');
await walk(0); const near = (await see())[1];
await p.mouse.move((near.left + near.right) / 2, near.foot - near.tall * 0.7); await wait(350);
assert.equal(await text('.forest-pointed'), near.name, 'pointing at a tree finds that tree');
await p.mouse.down(); await p.mouse.up();
const [[id, [left, top, , tall]]] = await p.evaluate(() => picked); assert(near.name.startsWith(`tree ${id.slice(1)}day`));
assert(Math.abs(top + tall - near.foot) < 12 && Math.abs(tall - near.tall) < 12 && Math.abs(left - near.left) < 40, 'and you hear where it was on the screen');
assert.equal(await p.evaluate(() => f.where('nobody')), null);
ok('dragging walks, pointing finds the right tree, and picking says where it was');

// ---- with the keyboard ----
await start(25); await p.evaluate(() => { document.querySelector('#box').tabIndex = -1; }); await p.keyboard.press('Tab');
for (let i = 0; i < 25; i++) {
  const me = await p.evaluate(() => { const b = document.activeElement; return [b.tagName, b.textContent, getComputedStyle(b).outlineStyle]; });
  assert.deepEqual(me, ['BUTTON', `tree ${24 - i}day ${24 - i}`, 'solid']);
  if (i % 4 === 0) { await settled(); const r = (await see())[i]; assert(r.left > -2 && r.right < W + 2 && r.foot < H && r.words, `you can see all of the tree you're on (${r.name})`); }
  if (i < 24) await p.keyboard.press('Tab');
}
await p.keyboard.press('Enter'); assert.equal(await p.evaluate(() => picked[0][0]), 't0');
ok('tab goes from tree to tree, it walks there, and enter picks');

// ---- planting ----
await start(8); const before = await see(), name = before[0].name;
await p.evaluate(name => {
  window.track = []; (function go() { if (!window.track) return; const t = see().find(t => t.name === name); track.push([t.left, t.foot]); requestAnimationFrame(go); })();
  f.set([...trees, { ...make(9)[8], id: 'fresh', name: 'fresh' }], 'fresh');
}, name);
await wait(300); const early = await see(); await settled(); const after = await see(), track = await p.evaluate(() => { const t = window.track; window.track = null; return t; });
assert(after[0].name.startsWith('fresh') && after[0].words && !early[0].words, 'the new one comes up in front');
for (let i = 0; i < 6; i++) assert(after[i + 1].name === before[i].name && after[i + 1].foot < before[i].foot + 1, 'and the others step back');
const jump = Math.max(...track.map(([x, y], i) => i ? Math.hypot(x - track[i - 1][0], y - track[i - 1][1]) : 0)); assert(jump < 60, `nothing jumps (${jump.toFixed(0)}px)`);
await p.evaluate(() => f.set(trees.slice(0, 5))); await settled(); assert.equal((await see()).length, 5);
ok('a tree you plant grows in at the front, the others step back, and it can be taken out again');

// ---- old trees, odd names, no names ----
await p.evaluate(() => window.start([
  { ...make(1)[0], id: 'x', name: '<img src=x onerror=alert(1)>', line: '<b>hi</b>' }, deep,
  { id: 'y', kind: 'nope', at: Date.now(), nodes: [{ id: 'a', in: null, name: 'renew my library books', done: 5 }] },
])); await settled();
const [lone, old, odd] = (await see()).map(t => t.name);
assert.equal(odd, '<img src=x onerror=alert(1)><b>hi</b>', 'names are only ever words'); assert.equal(await p.locator('#woods img, #woods b b').count(), 0);
assert(old.startsWith('get good grades4 leaves'), old); assert(lone.startsWith('renew my library books1 leaf,'), lone);
assert(await p.evaluate(() => Array.from({ length: 60 }, (_, i) => i + 1).every(n => {
  const leaves = Array.from({ length: n }, (_, i) => ({ id: `l${i}`, in: i % 7 === 6 ? `l${i - 1}` : 'a', name: 'l', done: i + 1 }));
  const { box, limbs } = shape({ id: `n${n}`, nodes: [{ id: 'a', in: null, name: 'a', color: 'blue' }, ...leaves] });
  return [box.left, box.right, box.top, ...limbs.flatMap(l => l.p)].every(Number.isFinite) && box.top < -100;
})), 'every number of leaves makes a tree');
ok('old trees with more levels, and any name at all');

// ---- one tree, big ----
await start(6);
await p.evaluate(() => pick(trees[4], { actions: {
  back: () => said.push('back'), remove: t => { said.push(`remove ${t.id}`); },
  putBack: async t => { said.push(`put ${t.id}`); return { error: 'the tree is full. finish or remove something first.' }; },
} })); await wait(1100);
const button = name => p.click(`#one button:text("${name}")`), said = () => p.evaluate(() => said);
assert.equal(await text('#one h2'), 'tree 4'); assert.match(await text('#one p'), /^planted december 31\. 6 leaves(, from december \d+ to december 31)?\. it bloomed into camellias\.$/);
assert.deepEqual(await p.locator('#one button').allTextContents(), ['back to my forest', 'watch it grow', 'save as a picture', 'put it back on my tree', 'remove it']);
assert.equal(await p.locator('#one .forest-leaf').count(), 6); assert.equal(await p.evaluate(() => document.activeElement.tagName), 'H2');
await p.hover('#one .forest-leaf >> nth=2'); assert.match(await text('#one .forest-tip'), /^leaf \d\d$/);
assert(await p.locator('#one .forest-brushed').count() >= 1, 'a flower lets go of a petal when you touch it'); await p.mouse.move(5, 5);
await p.keyboard.press('ArrowUp'); await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('ArrowUp'); await wait(200); assert.equal(await z(), 0, 'the forest behind it stays where it is');
await button('put it back'); await wait(150); assert.equal(await text('#one .forest-say'), 'the tree is full. finish or remove something first.');
await button('remove it'); assert.deepEqual(await said(), ['put t4'], 'it asks first'); await button('really remove it?'); await wait(100); assert.deepEqual(await said(), ['put t4', 'remove t4']);
const saving = p.waitForEvent('download'); await button('save as a picture'); const file = await saving, png = readFileSync(await file.path());
assert.deepEqual([file.suggestedFilename(), png.readUInt32BE(16), png.readUInt32BE(20)], ['tree-4.png', 1080, 1350]); assert(png.length > 60000, 'there is something on it');
ok('a big tree with its words, its flowers say what they were, and a picture to keep');

await button('watch it grow'); const seen = [];
for (let i = 0; i < 90 && seen.at(-1) !== 'tree 4'; i++) { const t = await text('#one h2'); if (t.trim() && seen.at(-1) !== t) seen.push(t); await wait(70); }
const order = await p.evaluate(() => trees[4].nodes.filter(n => n.in).sort((a, b) => a.done - b.done).map(n => n.name)), places = seen.slice(0, -1).map(n => order.indexOf(n));
assert(seen.length >= 4 && seen.at(-1) === 'tree 4' && places.every((x, i) => x >= 0 && (!i || x > places[i - 1])), `it grows in the order it got done (${seen})`);
await p.keyboard.press('Escape'); assert(await p.isVisible('text=watch it grow'), 'escape skips the rest');
await p.keyboard.press('Escape'); await wait(1000); assert.equal((await said()).at(-1), 'back', 'and then goes back'); assert.equal(await p.evaluate(() => unpick()), 0);
await p.evaluate(() => pick(deep)); await wait(300); assert.equal(await p.locator('#one .forest-leaf').count(), 4);
assert.deepEqual(await p.locator('#one button').allTextContents(), ['watch it grow', 'save as a picture'], 'buttons nobody can answer are not there'); await p.evaluate(() => unpick());
ok('it grows again in the order you really did it, and goes back where it came from');

// ---- gone is gone ----
assert.deepEqual(await p.evaluate(() => { const e = document.querySelector('#woods'); f.stop(); return [e.childElementCount, e.className]; }), [0, '']);
await p.mouse.wheel(0, 300); await p.keyboard.press('End'); await wait(200); await p.context().close();
ok('nothing is left when it stops');

// ---- night, and no moving around for people who don't want that ----
const sky = () => p.evaluate(() => [...document.querySelector('#woods .forest-view').getContext('2d').getImageData(3, 3, 1, 1).data]);
p = await open('/', { colorScheme: 'dark', reducedMotion: 'reduce' }); await start(30); assert.deepEqual(await sky(), [15, 14, 13, 255], 'night is dark');
await p.evaluate(() => f.walk(0.5)); await wait(60); assert(Math.abs(await z() - 0.5) < 0.001, 'without moving, you are just there');
await p.evaluate(() => pick(trees[3])); await wait(80); assert.equal(await p.locator('text=watch it grow').count(), 0);
assert.equal(await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length), 0);
await p.emulateMedia({ colorScheme: 'light' }); await wait(400); assert.deepEqual(await sky(), [169, 212, 245, 255], 'and it turns to day by itself'); await p.context().close();
ok('night, day, and standing still');

// ---- on a page that scrolls, like the website ----
p = await open('/long'); await p.evaluate(() => window.start(20, { below: document.querySelector('#words') })); await settled();
await p.mouse.move(640, 500); await p.mouse.wheel(0, 300); await wait(500); assert(await p.evaluate(() => scrollY) > 200, 'the page keeps its scrolling'); assert.equal(await z(), 0);
assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.forest-hint')).opacity), '0', 'and nobody says "scroll to walk in"');
for (const [width, height] of [[W, H], [1440, 900], [1024, 700], [390, 844]]) for (const to of [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1]) {
  // with the mouse at the bottom, where the trees are the highest
  await p.setViewportSize({ width, height }); await p.mouse.move(width / 2, height - 4); await walk(to); const words = await p.evaluate(() => document.querySelector('#words').getBoundingClientRect().bottom), highest = Math.min(...(await see()).filter(t => !t.off).map(t => t.top));
  assert(highest > words, `walked to ${to} at ${width}x${height}: a tree is in the heading (${highest.toFixed(0)} and ${words.toFixed(0)})`);
}
await p.setViewportSize({ width: W, height: H });
await start(20, { steer: true }); await p.mouse.move(640, 500); const y = await p.evaluate(() => scrollY); await p.mouse.wheel(0, 300); await wait(500);
assert.equal(await p.evaluate(() => scrollY), y); assert(await z() > 0, 'unless it says that the forest gets it'); await p.context().close();
ok('on a page that scrolls, the page walks you, and trees stay below its heading');

// ---- the website uses these files too, so there's no chrome in them ----
for (const f of ['forest', 'paint', 'bloom']) {
  const code = readFileSync(`${root}extension/${f}.js`, 'utf8').replace(/\/\/.*$/gm, ''), imports = code.match(/^import .*$/gm) || [];
  assert(!/\bchrome\b/.test(code), `${f}.js talks to chrome`); assert(imports.every(l => /'\.\/(paint|bloom|spring)\.js'/.test(l)), `${f}.js needs somebody else's file`);
}
console.log('errors', errors); await browser.close(); server.close(); process.exit(errors.length ? 1 : 0);
