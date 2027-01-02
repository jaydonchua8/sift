// The pages around the home page: install.html, invite.html, privacy.html, and the old links that lead to the home page now.
//   node tests/pages.e2e.mjs
import assert from 'assert/strict';
import http from 'http';
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { fileURLToPath } from 'url';

// playwright from `npm install`, or the one this machine already has
const { chromium, devices } = await import('playwright').catch(() => createRequire('/opt/npm-tools/node_modules/')('playwright'));
const ROOT = fileURLToPath(new URL('../', import.meta.url)), PORT = 9155, AT = `http://localhost:${PORT}/`;
const wait = ms => new Promise(done => setTimeout(done, ms));
const ok = text => console.log('ok', text);

// ---- the website, as github serves it ----
const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', png: 'image/png', jpg: 'image/jpeg', woff: 'font/woff', zip: 'application/zip', mp4: 'video/mp4', webm: 'video/webm' };
const server = http.createServer((ask, answer) => {
  const path = decodeURIComponent(ask.url.split('?')[0]), file = path.endsWith('/') ? path + 'index.html' : path;
  try {
    const body = readFileSync(ROOT + file.slice(1));
    answer.writeHead(200, { 'content-type': TYPES[file.split('.').pop()] || 'application/octet-stream' }).end(body);
  } catch { answer.writeHead(404).end(); }
}).listen(PORT);

const browser = await chromium.launch(), problems = [];
async function open(path, { without, ...more } = {}) {   // without: files that don't arrive
  const context = await browser.newContext({ viewport: { width: 1395, height: 868 }, acceptDownloads: true, ...more }), page = await context.newPage();
  page.setDefaultTimeout(6000);
  if (without) { await page.route(without, r => r.abort()); await page.goto(AT + path); return page; }
  page.on('pageerror', e => problems.push(`${path}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') problems.push(`${path}: ${m.text()}`); });
  page.on('response', r => { if (r.status() >= 400) problems.push(`${path}: ${r.status()} ${r.url()}`); });
  await page.goto(AT + path);
  return page;
}
const close = page => page.context().close();
const on = (os, more = {}) => ({ userAgent: OS[os], ...more });
const OS = {
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36',
  edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36 Edg/145.0.0.0',
  opera: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36 OPR/130.0.0.0',
  chromebook: 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36',
  linux: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36',
  safari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15',
  firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0',
};
const phone = name => ({ ...devices[name], deviceScaleFactor: 1 });

// ---- every page loads, with its own title, the icon, the picture for chats and the same bar on top ----
const LINKS = ['./#why', './#how', './#ai', './#questions'];
for (const [path, title] of [['install.html', 'sift - get it'], ['invite.html', "sift - you're invited"], ['privacy.html', 'sift - privacy policy']]) {
  const page = await open(path);
  assert.equal(await page.title(), title);
  const seen = await page.evaluate(async () => {
    await document.fonts.ready;
    const status = url => fetch(url).then(r => r.status);
    return {
      icon: await status(document.querySelector('link[rel=icon]').href),
      picture: await status(document.querySelector('meta[property="og:image"]').content.split('/').pop()),
      font: document.fonts.check('600 20px "Host Grotesk"') && [...document.fonts].some(f => f.status === 'loaded'),
      links: [...document.querySelectorAll('header nav a')].map(a => a.getAttribute('href')),
      home: document.querySelector('#logo').getAttribute('href'),
      get: [...document.querySelectorAll('header .btn')].map(a => a.textContent),
      outside: performance.getEntriesByType('resource').map(r => r.name).filter(url => !url.startsWith(location.origin) && !url.startsWith('data:')),
    };
  });
  assert.deepEqual(seen, { icon: 200, picture: 200, font: true, links: LINKS, home: './', get: path === 'install.html' ? [] : ['get sift'], outside: [] });
  await close(page);
}
ok('every page loads, looks like one site, and asks nobody else for anything');

// ---- install.html: one thing to do on each screen, and back and next ----
// chrome takes the zip when it's dropped on its page. i tried that by hand in chrome 159, because a test can't drag something out of chrome's own
// download list. edge, opera and chromebooks get the longer way, with a folder
const heading = page => page.innerText('.screen.at h1');
const black = page => page.$$eval('main .btn:not(.line)', all => all.filter(b => b.checkVisibility({ visibilityProperty: true })).map(b => b.textContent));
const whereIs = (page, what) => page.$eval(what, e => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)].join(); });
const FIRST = 'download the zip', LAST = 'sift opens by itself', SCREENS = {
  drop: [FIRST, 'go to chrome://extensions', 'turn on developer mode', 'drag the zip onto the extensions page', LAST],
  folder: [FIRST, 'open the zip', 'go to chrome://extensions', 'turn on developer mode', 'press "load unpacked" and pick the folder', LAST],
};
const PRESS = { [FIRST]: ['download sift.zip'], 'go to chrome://extensions': ['copy chrome://extensions'], [LAST]: [] };
for (const [os, way] of [['mac', 'drop'], ['edge', 'folder']]) {
  const page = await open('install.html', on(os)), next = () => page.click('#next'), titles = SCREENS[way], spots = new Set(), last = titles.length - 1;
  for (let i = 0; i <= last; i++) {
    await page.waitForFunction(text => document.querySelector('.screen.at .count').textContent === text, `${i + 1} of ${last + 1}`);
    assert.equal(await heading(page), titles[i]);
    await page.mouse.move(5, 5);
    await wait(400);   // the last screen is gone by then, and a button only moves up a little while the mouse is on it
    assert.deepEqual(await black(page), PRESS[titles[i]] || ['next'], 'one black button at a time');
    if (i < last) { spots.add(await whereIs(page, '#next')); await next(); }
  }
  assert.equal(spots.size, 1, 'next stays in the same place');
  assert(!await page.isVisible('#next') && await page.isVisible('#back'));
  await page.reload();
  assert.equal(await heading(page), LAST, 'a reload stays on the same screen');
  for (let i = last - 1; i >= 0; i--) { if (i % 2) await page.click('#back'); else await page.goBack(); await page.waitForFunction(t => document.querySelector('.screen.at h1').innerText === t, titles[i]); }
  assert(!await page.isVisible('#back'));

  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#get')]);
  assert.equal(file.suggestedFilename(), 'sift.zip');
  await page.waitForFunction(t => document.querySelector('.screen.at h1').innerText === t, titles[1]);   // it goes on by itself
  if (way === 'folder') { await wait(400); assert.deepEqual(await black(page), ['next']); await next(); }

  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await wait(400); await page.click('#copy');
  await page.waitForFunction(() => document.querySelector('#copy').textContent === 'copied');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'chrome://extensions');
  assert.deepEqual(await black(page), ['next'], 'after copying, next is the one to press');
  await page.click('.screen.at summary');
  assert(await page.isVisible('.screen.at details p'));
  await next(); await page.click('#back'); await wait(200);
  assert(!await page.isVisible('#open details p'), 'an answer closes again when you go on');

  // only with the keyboard
  const now = titles.indexOf(await heading(page));
  await page.reload(); await page.focus('#next'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  assert.equal(await heading(page), titles[now + 2]);
  await close(page);
  ok(`${last + 1} screens in ${os === 'mac' ? 'chrome' : os}: next, back, chrome's own back, a reload, the download, copying the address, and only the keyboard`);
}

{
  const page = await open('install.html', on('mac', { viewport: { width: 390, height: 700 } })), top = () => page.evaluate(() => scrollY);
  await page.mouse.move(200, 400); await page.mouse.wheel(0, 900); await wait(300);
  assert(await top() > 50, 'there is something to scroll');
  await page.evaluate(() => document.querySelector('#next').click()); await page.waitForFunction(() => scrollY === 0);
  await page.mouse.wheel(0, 900); await wait(300); await page.evaluate(() => history.back()); await page.waitForFunction(() => scrollY === 0);
  await close(page);
  ok('in a small window, every screen starts at the top');
}

// ---- the drawing ends on the thing to press ----
const lit = async (page, end, name) => {
  await page.waitForFunction(n => document.querySelectorAll('.press.lit').length === n, end.length).catch(() => {});
  assert.deepEqual((await page.$$eval('.press.lit', all => all.map(e => (e.dataset.n || '') + e.id))).sort(), end.sort(), name);
};
const ENDS = { download: ['file'], unzip: ['1zip', '2extract'], open: ['url'], developer: ['1tabNew', '2switch'], drop: ['1tabNew', '2downloads', '3file', '4target'], load: ['1tabNew', '2loadUnpacked', '3siftFolder', '4select'], pin: ['1puzzle', '2pinIt'] };
for (const [os, buttons] of [['mac', '.dots'], ['windows', '.caption'], ['linux', null], ['edge', '.caption'], ['opera', '.caption'], ['chromebook', null]]) {
  const page = await open('install.html', on(os, { reducedMotion: 'reduce', without: '**/media/first.*' })), names = [];   // no recording, so the last screen draws too
  for (let i = 0; ; i++) {
    const name = await page.evaluate(() => document.querySelector('.screen.at').id);
    names.push(name); await lit(page, ENDS[name], `${os}, ${name}`);
    if (!await page.isVisible('#next')) break;
    await page.click('#next');
  }
  assert.equal(names.join(), ['mac', 'windows', 'linux'].includes(os) ? 'download,open,developer,drop,pin' : 'download,unzip,open,developer,load,pin', os);
  for (const kind of ['.dots', '.caption']) assert.equal(await page.isVisible('#browser ' + kind), kind === buttons, `${os}: the window has its own buttons`);
  assert.equal(await page.$$eval('#sift svg text', all => all.length), 6, "sift's page in the drawing has its tree");
  await close(page);
}
ok('the drawing points at what to press, also without any movement, and its window looks like the one on that computer');

// ---- the last screen shows a real recording, where there's room for it ----
{
  const page = await open('install.html', on('mac')), film = what => page.$eval('#film video', (v, what) => v[what], what), shown = () => page.isVisible('#film');
  for (let i = 0; i < 4; i++) { assert(!await shown()); await page.click('#next'); }
  await page.waitForFunction(() => document.querySelector('#film video').currentTime > .3);
  assert(await shown() && await film('muted') && await film('loop'));
  assert.equal(await page.$$eval('.press.lit', all => all.length), 0);
  await page.click('#pause'); assert.equal(await page.innerText('#pause'), 'play'); assert(await film('paused'));
  await page.click('#pause'); await wait(200); assert(!await film('paused'));
  await page.click('#back'); await wait(500);
  assert(!await shown() && await film('paused') && !await page.isVisible('#pause'));
  await page.click('#next'); await page.setViewportSize({ width: 700, height: 800 }); await wait(500);
  assert(!await shown() && !await page.isVisible('#pause'), 'in a narrow window its words are too small, so the drawing plays');
  await lit(page, [...ENDS.pin], 'narrow');
  await close(page);
  const calm = await open('install.html', on('mac', { reducedMotion: 'reduce' }));
  for (let i = 0; i < 4; i++) await calm.click('#next');
  await wait(300); assert(await calm.isVisible('#film') && await calm.$eval('#film video', v => v.paused && !!v.poster) && !await calm.isVisible('#pause'));
  await close(calm);
  ok('the last screen plays the recording, it can be paused, and the drawing is there when it has no room or won\'t load');
}

// ---- every computer gets its own words, and all of them ----
for (const [os, more] of Object.entries({
  mac: ['double-click sift.zip in your downloads folder. then press load unpacked', 'pick the sift folder and press select.'],
  windows: ['right-click sift.zip in your downloads folder, pick extract all and press extract. then press load unpacked', 'pick the sift folder and press select folder.'],
  linux: ['pick extract here. then press load unpacked', 'pick the sift folder and press open.'],
  edge: ['pick extract all. then press extract, and you get', 'press control and j in chrome', 'then press select folder.', 'the switch is on the left side of that page.', 'lets edge add extensions', 'edge runs sift from it'],
  opera: ['pick extract all. then press extract, and you get', 'then press select folder.'],
  chromebook: ['open the files app', 'press control and j in chrome', 'then press open.', 'the switch is in the top right of that page.'],
})) {
  const page = await open('install.html', on(os, { reducedMotion: 'reduce' })); let all = '';
  for (;;) {
    for (const q of await page.locator('.screen.at summary').all()) await q.click();
    all += (await page.innerText('.screen.at')).replace(/\s+/g, ' ') + ' ';
    if (!await page.isVisible('#next')) break;
    await page.click('#next');
  }
  const drop = ['mac', 'windows', 'linux'].includes(os);
  for (const words of [...more, drop ? 'turn on developer mode and drag the zip into chrome.' : 'turn on developer mode and load the folder.', drop ? 'go back and drag the zip in again.' : 'go back and load the folder again.', 'leave it on, because sift only works while it\'s on.']) assert(all.includes(words), `${os} doesn't say "${words}": ${all}`);
  assert.doesNotMatch(all, / [.,]/, `${os}: a word is missing`);
  await close(page);
}
ok('mac, windows, linux, edge, opera and chromebooks each get the right words');

// ---- the zip gets dropped on this page instead of the extensions page ----
{
  const page = await open('install.html', on('mac'));
  const drop = (type, files) => page.evaluate(([type, files]) => { const data = new DataTransfer(); if (files) data.items.add(new File(['x'], 'sift.zip')); else data.setData('text/plain', 'some words'); const e = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data }); document.body.dispatchEvent(e); return e.defaultPrevented; }, [type, files]);
  assert.equal(await drop('dragover', false), false, 'dragging words is none of its business'); assert(!await page.isVisible('#wrong'));
  assert.equal(await drop('dragover', true), true); assert.match(await page.innerText('#wrong'), /not on this page\.\s+drop it on your extensions tab\./); await page.waitForFunction(() => document.querySelector('#wrong').hidden);
  assert.equal(await drop('drop', true), true, "chrome doesn't download it again"); assert(await page.isVisible('#wrong'));
  await close(page);
  ok('a zip that gets dropped here instead of on the extensions page');
}

// ---- other browsers, and no computer ----
for (const [os, name] of [['safari', 'safari'], ['firefox', 'firefox']]) {
  const page = await open('install.html', on(os));
  assert.equal(await heading(page), 'sift needs chrome');
  const words = await page.innerText('.screen.at');
  assert.match(words, new RegExp(`you're in ${name} right now`));
  for (const other of ['chrome', 'edge', 'brave', 'chromium']) assert(words.includes(other));
  assert(!await page.isVisible('#move'));
  await close(page);
}
ok('safari and firefox are told that it needs chrome');
for (const [path, button] of [['install.html', '#send'], ['invite.html?from=jaydon&to=stefan', '#main']]) {
  for (const name of ['iPhone 13', 'Pixel 7']) {
    const page = await open(path, phone(name));
    assert.equal(await page.innerText(button), 'send it to my computer');
    await page.evaluate(() => { navigator.share = async what => { window.sent = what.url; }; });
    await page.click(button);
    assert.equal(await page.evaluate(() => window.sent), AT + path, 'the same link, with the names in it');
    if (path === 'install.html') assert(!await page.isVisible('#move') && !await page.isVisible('#get'));
    await close(page);
  }
}
ok('a phone sends the link to a computer');
{
  const page = await open('install.html', { javaScriptEnabled: false });
  assert.deepEqual(await page.locator('h1:visible').allInnerTexts(), SCREENS.drop);
  await close(page);
}
ok('without javascript all of them are there, one under the other');

// ---- invite.html: names, and nothing but names ----
for (const [link, says] of [
  ['', 'you got invited to sift.'],
  ['?from=jaydon', 'jaydon invited you to sift.'],
  ['?from=jaydon&to=stefan', 'stefan, jaydon invited you to sift.'],
  ['?from=%3Cb%3Ejaydon%3C%2Fb%3E99!&to=Zo%C3%AB%20O%27Neil-Smith', "zoë o'neil-smith, bjaydonb invited you to sift."],
  ['?from=call%20555-1234%20now%20or%20lose%20your%20account', 'call - now or lose invited you to sift.'],
]) {
  const page = await open('invite.html' + link);
  assert.equal(await page.innerText('#hi'), says);
  assert.equal(await page.getAttribute('#main', 'href'), 'install.html');
  await close(page);
}
{
  const page = await open('invite.html');
  await page.waitForFunction(() => document.querySelectorAll('#stage .tb').length > 10);
  const box = await page.locator('#stage').boundingBox();
  assert(box.width > 600 && box.height > 400, 'the window from the home page is there');
  await page.click('#pause');
  assert.equal(await page.innerText('#pause'), 'play');
  await close(page);
}
ok('invite.html says who invited you, only letters get through, and what moves can be paused');

// ---- old links ----
for (const old of ['tour.html', 'play.html', 'tour.html#try']) {
  const page = await open(old);
  await page.waitForURL(AT + '#how');
  await close(page);
}
ok('tour.html and play.html lead to how it works');

// ---- it fits, and it can be read ----
// gives back what's wrong: things that stick out, letters under 14px, and too little contrast. the letter in a site's icon is a picture, and
// the browser window on the invite page is the home page's (home.e2e.mjs)
const look = page => page.evaluate(() => {
  const wrong = [], wide = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > innerWidth) wrong.push(`the page is ${document.documentElement.scrollWidth - innerWidth}px too wide`);
  const light = color => color.match(/[\d.]+/g).slice(0, 3).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const behind = e => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (!/, 0\)$|transparent/.test(c)) return c; } return 'rgb(255, 255, 255)'; };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement, text = n.data.trim();
    if (!text || e.closest('script, style, noscript, svg, #stage') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    const box = range.getBoundingClientRect(), style = getComputedStyle(e);
    if (!box.width || e.closest('thead')) continue;
    if (parseFloat(style.fontSize) < 14) wrong.push(`"${text}" is ${style.fontSize}`);
    if (e.closest('#desk')) continue;
    if (box.left < 0 || box.right > wide + 1) wrong.push(`"${text}" sticks out`);
    const [a, b] = [light(style.color), light(behind(e))].sort((x, y) => y - x), contrast = (a + .05) / (b + .05);
    if (contrast < 4.5) wrong.push(`"${text}" has a contrast of ${contrast.toFixed(1)}`);
  }
  return wrong;
});
for (const [width, height] of [[1920, 1000], [1395, 868], [1024, 640], [768, 1024], [390, 844], [360, 740], [320, 568]]) {
  for (const path of ['privacy.html', 'invite.html?from=Christopher%20Montgomery&to=Maximiliano%20Alexander', 'install.html']) {
    for (const os of path === 'install.html' ? ['mac', 'edge'] : ['mac']) {
      const page = await open(path, on(os, { viewport: { width, height }, reducedMotion: 'reduce' }));
      for (let i = 0; i < (path === 'install.html' ? SCREENS[os === 'mac' ? 'drop' : 'folder'].length : 1); i++) {
        if (i) await page.click('#next');
        if (path === 'install.html') { await wait(60); for (const q of await page.locator('.screen.at summary').all()) await q.click(); }
        assert.deepEqual(await look(page), [], `${path} at ${width}x${height}${i ? ', screen ' + (i + 1) : ''}`);
      }
      await close(page);
    }
  }
}
ok('nothing sticks out from 320 to 1920 wide, and all of it can be read');

// ---- the words ----
const NOT_OURS = /\b(step|goal|task|plan|board|drift|workflow|session|boost|seamless|locked in|folded away|your ai|back to it|the rest|the code|invite code)s?\b|[—–!]|\p{Extended_Pictographic}/iu;
for (const path of ['install.html', 'invite.html', 'privacy.html']) {
  const page = await open(path), words = await page.evaluate(() => [...document.querySelectorAll('header, main, footer')].map(e => e.textContent).join(' '));
  assert.equal(words.match(NOT_OURS)?.[0], undefined, `${path} says "${words.match(NOT_OURS)?.[0]}"`);
  await close(page);
}
ok('the pages only use our own words');

// ---- what build.py makes ----
const inside = (zip, file) => execFileSync('unzip', ['-p', ROOT + zip, file]).toString(), SITES = ['http://*/*', 'https://*/*'];
for (const zip of ['sift.zip', 'out/sift-store.zip'].filter(z => existsSync(ROOT + z) || console.log(`   no ${z} yet. run python3 build.py`))) {
  const m = JSON.parse(inside(zip, 'manifest.json')), store = zip !== 'sift.zip';
  assert.match(inside(zip, 'font-license.txt'), /open font license/i);
  assert.equal('key' in m, !store);
  assert.deepEqual([m.host_permissions, m.optional_host_permissions], store ? [undefined, SITES] : [SITES, undefined]);
}
ok('both zips come with the font license, and the store one asks about reading pages later');

assert.deepEqual(problems, []);
ok('no errors anywhere');
await browser.close();
server.close();
