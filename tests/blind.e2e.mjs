// From the chrome web store, sift can't look inside pages until somebody allows it, and they can say no. Then it still has titles and addresses.
// Here it's only allowed on khanacademy.org. A tab it can't look inside is never closed, and everything else works.
// xvfb-run -a -s "-screen 0 1400x1000x24" node tests/blind.e2e.mjs
import assert from 'node:assert/strict';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rig, w } from './rig.mjs';

const EXT = join(tmpdir(), 'sift-blind'), ok = what => console.log('ok', what);
rmSync(EXT, { recursive: true, force: true });
cpSync(fileURLToPath(new URL('../extension', import.meta.url)), EXT, { recursive: true });
const manifest = JSON.parse(readFileSync(EXT + '/manifest.json'));
writeFileSync(EXT + '/manifest.json', JSON.stringify({ ...manifest, host_permissions: ['https://www.khanacademy.org/*'], optional_host_permissions: ['http://*/*', 'https://*/*'] }));

const r = await rig({ port: 9113, ext: EXT }), p = await r.page('manifest.json');
await r.store.set({ agreed: 2, hey: true, ai: 'chrome' });
const ask = m => p.evaluate(m => chrome.runtime.sendMessage(m), m);
const tree = () => p.evaluate(async () => (await import('/store.js')).getTree());
const id = async name => (await tree()).nodes.find(n => n.name === name).id;
const at = async tabId => (await r.tabs()).find(t => t.id === tabId);
async function until(f, what) { for (let i = 0; i < 100; i++) { if (await f()) return; await w(60); } assert.fail(what); }

const S = { khan: 'www.khanacademy.org/math/linear-algebra/eigen', canvas: 'canvas.school.edu/courses/257/assignments/5', rice: 'www.allrecipes.com/recipe/79543/fried-rice', capy: 'en.wikipedia.org/wiki/Capybara', insta: 'www.instagram.com/' }, ids = {};
for (const k of ['khan', 'canvas', 'rice', 'capy']) ids[k] = await r.visit(S[k]);
const khan2 = await r.visit(S.khan), capy2 = await r.visit(S.capy);
await w(900);

// the ai gets titles and addresses, and the text of the one page sift may read
const asked = await p.evaluate(async () => {
  let question = '';
  globalThis.LanguageModel = { availability: async () => 'available', create: async () => ({ destroy() {}, async * promptStreaming(q) { question = q; yield JSON.stringify({ branches: [], later: q.split('\n').filter(l => /^\d+\. /.test(l)).map((_, n) => n) }); } }) };
  const a = await (await import('/sift.js')).sortTabs({ ai: 'chrome' });
  return { question, copies: a.copies.length, tabs: a.tabs.length };
});
assert.deepEqual([asked.tabs, asked.copies], [4, 3], 'two copies, and the empty tab chrome started with');
assert.match(asked.question, /Homework 5: Eigenvalues \| canvas\.school\.edu\/courses\/257\/assignments\/5\n/, 'a title and an address, without the text');
assert.match(asked.question, /khanacademy\.org[^\n]*the page says/);
ok('sorting works by titles when it may not read the page');

const done = await ask({ type: 'sift', branches: [{ name: 'math homework', leaves: [{ do: 'finish the module', tabs: [ids.khan] }, { do: 'submit homework 5', tabs: [ids.canvas] }] }, { name: 'make dinner', leaves: [{ do: 'pick a recipe', tabs: [ids.rice] }, { do: 'read about capybaras', tabs: [ids.capy] }] }], later: [], copies: [khan2, capy2] });
assert.deepEqual(done, { branches: 2, leaves: 4, later: 0, tabs: 5, failed: 0, copies: 1, empty: 0, typed: 0, blind: 1 });
assert.equal(await at(khan2), undefined, 'it could look inside this copy');
assert.deepEqual([(await at(capy2)).group, (await at(capy2)).folded, (await tree()).nodes.find(n => n.name === 'read about capybaras').tabs.length], ['make dinner', true, 2], 'and the other one stays, next to the same page');
ok('a copy it can not look inside stays open');

// the blocking works. one that just opened can't have anything typed in it
await ask({ type: 'start', id: await id('finish the module') });
const insta = await r.visit(S.insta);
await until(async () => (await at(insta)).url.endsWith('hold.html'), 'instagram waits');
await ask({ type: 'back' }); await until(async () => (await at(insta)).url === 'https://www.instagram.com/', 'and it is back');
await ask({ type: 'start', id: await id('finish the module') }); await w(300);
await p.evaluate(id => chrome.tabs.update(id, { active: true }).then(() => {}), insta);
await until(async () => (await at(ids.khan)).active, 'you go back to your leaf');
assert.equal((await at(insta)).url, 'https://www.instagram.com/', 'but nobody can tell if something is typed in it, so it is left alone');
ok('distractions still wait');

// done
let d = await ask({ type: 'done', id: await id('finish the module') });
assert.deepEqual([d.closed, d.typed, d.blind, d.started], [1, 0, 0, true], 'this one it can look inside');
d = await ask({ type: 'done', id: await id('submit homework 5') });
assert.deepEqual([d.closed, d.typed, d.blind, d.next.name], [0, 0, 1, 'pick a recipe']);
assert.deepEqual([(await at(ids.canvas)).group, (await at(ids.canvas)).folded], ['later', true], 'finished, and still open, so it is out of the way');
assert.equal((await ask({ type: 'trash' })).filter(x => !x.extra).length, 1, 'what did not close is not in the trash');
assert.deepEqual((await ask({ type: 'state' })).fresh.map(t => t.title), ['Instagram'], 'and it is not sorted onto the tree again');
ok('done leaves open what it can not look inside, and says how many');

// with a yes it's the sift everybody knows. nobody can click chrome's own question in a test, so it's answered in chrome's settings first
const settings = await r.c.newPage();
await settings.goto('chrome://extensions');
await settings.evaluate(id => chrome.developerPrivate.addHostPermission(id, 'https://*/*'), r.base.split('/')[2]);
await settings.close();
assert.equal(await p.evaluate(() => chrome.permissions.request({ origins: ['https://*/*'] })), true);
d = await ask({ type: 'done', id: await id('pick a recipe') });
assert.deepEqual([d.closed, d.blind], [1, 0]);
ok('once they allow it, tabs close');

assert.deepEqual(r.errs.filter(e => /^worker:|manifest\.json/.test(e)), []);
await r.close(); console.log('all good'); process.exit(0);
