// A real chrome with sift in it, and a pretend internet (web.mjs). Needs playwright and a screen: xvfb-run -a -s "-screen 0 1400x1000x24" node tests/<name>.e2e.mjs
//   const r = await rig({ port: 9101 })     every test that runs at the same time needs a port of its own
//   r.visit('www.instagram.com/')           opens a tab in the background and gives its id
//   r.page('newtab.html')                   opens one of sift's own pages, as a playwright page
//   r.sw   the background.   r.c   the browser.   r.web   the pretend internet.   r.store.get / set   chrome.storage.local.   r.errs   every error so far
//   await r.close()
import { createRequire } from 'node:module';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { web } from './web.mjs';

const EXTENSION = fileURLToPath(new URL('../extension', import.meta.url));
// the playwright of this folder, or the one that's installed next to npm
function findPlaywright() {
  for (const from of [import.meta.url, '/opt/npm-tools/node_modules/']) try { return createRequire(from)('playwright'); } catch {}
  throw new Error('install playwright first: npm install');
}
const { chromium } = findPlaywright();
export const w = ms => new Promise(r => setTimeout(r, ms));

// dir, keep: a profile to use again, instead of a new one. sites, answer: see web.mjs
// Every run has a profile folder of its own. Two runs on the same port used to share one, and the second one deleted it while the first was using it.
// Then sift's key was gone, its pages couldn't open the tree any more, and they said nobody was on a leaf.
const ownFolder = port => join(tmpdir(), `rig-${port}-${process.pid}`);
export async function rig({ port = 9100, ext = EXTENSION, width = 1280, height = 800, scale = 1, args = [], dir = ownFolder(port), keep = false, sites, answer } = {}) {
  if (!keep) rmSync(dir, { recursive: true, force: true });
  const server = await web(port, { sites, answer }), errs = [];
  const c = await chromium.launchPersistentContext(dir, {
    headless: false, viewport: null, ignoreDefaultArgs: ['--enable-automation'],
    args: [
      '--no-sandbox', '--no-first-run', '--no-proxy-server', `--host-resolver-rules=MAP * 127.0.0.1:${port}`, '--ignore-certificate-errors', '--test-type',
      `--window-size=${width},${height}`, '--window-position=0,0', `--force-device-scale-factor=${scale}`, `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, ...args,
    ],
  });
  const sw = c.serviceWorkers()[0] || await c.waitForEvent('serviceworker'), base = `chrome-extension://${sw.url().split('/')[2]}/`;
  sw.on?.('console', m => m.type() === 'error' && errs.push('worker: ' + m.text()));
  await w(1200);

  async function page(file) {
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(`${file}: ${e.message}`));
    p.on('console', m => m.type() === 'error' && errs.push(`${file}: ${m.text()}`));
    await p.goto(base + file);
    await w(600);
    return p;
  }
  const visit = (url, more = {}) => sw.evaluate(([url, more]) => chrome.tabs.create({ url: 'https://' + url, active: false, ...more }).then(t => t.id), [url, more]);
  const tabs = () => sw.evaluate(async () => {
    const groups = new Map((await chrome.tabGroups.query({})).map(g => [g.id, g]));
    return (await chrome.tabs.query({})).map(t => ({
      id: t.id, title: t.title, url: t.url, active: t.active, group: groups.get(t.groupId)?.title || '', folded: !!groups.get(t.groupId)?.collapsed,
    }));
  });
  const store = { get: key => sw.evaluate(async key => (await chrome.storage.local.get(key))[key], key), set: all => sw.evaluate(all => chrome.storage.local.set(all), all) };
  const close = async () => {
    await c.close();
    server.close();
    if (!keep) rmSync(dir, { recursive: true, force: true });
  };
  return { c, sw, base, page, errs, visit, tabs, store, close, web: server };
}
