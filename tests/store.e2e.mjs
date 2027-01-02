// The zip that goes to the Chrome Web Store. There, chrome asks about reading pages when somebody says ok in sift, and not when they install it.
// Run python3 build.py first, this opens the same zip that gets uploaded. How sift does without that permission is in blind.e2e.mjs.
//   xvfb-run -a -s "-screen 0 1400x1000x24" node tests/store.e2e.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rig, w } from './rig.mjs';

const repo = path => fileURLToPath(new URL('../' + path, import.meta.url)), DIR = join(tmpdir(), 'sift-store'), SITES = ['http://*/*', 'https://*/*'];
const ok = text => console.log('ok', text);
rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR);
execFileSync('unzip', ['-q', repo('out/sift-store.zip'), '-d', DIR]);

const manifest = JSON.parse(readFileSync(DIR + '/manifest.json'));
assert(!('key' in manifest) && !('host_permissions' in manifest));
assert.deepEqual(manifest.optional_host_permissions, SITES);
assert.equal(manifest.version, JSON.parse(readFileSync(repo('package.json'))).version, 'the extension and package.json have the same version');
assert.match(readFileSync(DIR + '/font-license.txt', 'utf8'), /open font license/i);
ok('the zip has no key, and it asks for no websites up front');

const r = await rig({ port: 9156, ext: DIR }), mayRead = () => r.sw.evaluate(origins => chrome.permissions.contains({ origins }), SITES);
assert.equal(await mayRead(), false);
ok("right after installing it, it can't read any page");

// what chrome says sift can do has to be what the privacy page says it can do
const says = m => r.sw.evaluate(m => new Promise(done => chrome.management.getPermissionWarningsByManifest(m, done)), JSON.stringify(m));
const atFirst = await says(manifest), later = await says({ ...manifest, host_permissions: SITES, permissions: [], chrome_url_overrides: undefined });
const page = readFileSync(repo('privacy.html'), 'utf8');
assert.equal(atFirst.length, 3);
for (const line of [...atFirst, ...later]) assert(page.includes(`"${line.toLowerCase()}"`), `privacy.html doesn't explain "${line}"`);
ok('privacy.html explains everything chrome lists: ' + [...atFirst, ...later].join(', ').toLowerCase());

// the first screen. a test can't click chrome's own question, so this writes down what sift asks for, and says no
for (const site of ['www.khanacademy.org/math/linear-algebra/eigen', 'www.allrecipes.com/recipe/79543/fried-rice', 'en.wikipedia.org/wiki/Capybara']) await r.visit(site);
const hi = r.c.pages().find(p => p.url().includes('newtab.html'));
assert(hi, 'sift opens by itself');
await hi.evaluate(() => { chrome.permissions.request = async what => { window.asked = what; return false; }; });
await hi.bringToFront();
await hi.getByRole('button', { name: 'sort my tabs' }).waitFor();
assert.match(await hi.innerText('body'), /chrome asks if i can read your pages/);
assert.equal(await r.store.get('agreed'), undefined);
await hi.getByRole('button', { name: 'sort my tabs' }).click();
await w(600);
assert.deepEqual(await hi.evaluate(() => window.asked), { origins: SITES });
assert.equal(await r.store.get('agreed'), 2);
assert.equal(await mayRead(), false);
await hi.getByText('which ai should sort them?').waitFor();
ok('it says that chrome will ask, asks for exactly that, and goes on when the answer is no');

assert.deepEqual(r.errs, []);
await r.close();
