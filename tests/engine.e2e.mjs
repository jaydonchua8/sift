// The part of sift without a page, in a real chrome: sorting the real tabs, undo, being locked in, breaks, done, and everything that can go wrong in between.
// xvfb-run -a -s "-screen 0 1400x1000x24" node tests/engine.e2e.mjs [names of the tests to run]
import assert from 'node:assert/strict';
import { rig, w } from './rig.mjs';

const only = process.argv.slice(2), tests = [], test = (name, f) => tests.push([name, f]);
const r = await rig({ port: 9111 }), p = await r.page('manifest.json');   // any page of sift's with nothing on it
const cdp = await r.c.newCDPSession(p);
await cdp.send('ServiceWorker.enable');

const ask = m => p.evaluate(m => chrome.runtime.sendMessage(m), m);
const tree = () => p.evaluate(async () => (await import('/store.js')).getTree());
const node = async name => (await tree()).nodes.find(n => n.name === name);
const id = async name => (await node(name)).id;
const store = o => p.evaluate(o => chrome.storage.local.set(o), o);
const session = k => p.evaluate(async k => (await chrome.storage.session.get(k))[k], k);
const visit = (url, more = {}) => p.evaluate(([url, more]) => chrome.tabs.create({ url: 'https://' + url, active: false, ...more }).then(t => t.id), [url, more]);
const go = (tabId, o) => p.evaluate(([id, o]) => chrome.tabs.update(id, o).then(() => {}), [tabId, o]);
const tabs = () => p.evaluate(async () => {
  const g = new Map((await chrome.tabGroups.query({})).map(x => [x.id, x]));
  return (await chrome.tabs.query({})).sort((a, b) => a.windowId - b.windowId || a.index - b.index).map(t => ({
    id: t.id, url: t.url || t.pendingUrl, title: t.title, active: t.active, windowId: t.windowId, pinned: t.pinned,
    group: g.get(t.groupId)?.title ?? '', color: g.get(t.groupId)?.color ?? '', folded: !!g.get(t.groupId)?.collapsed,
  }));
});
const at = async tabId => (await tabs()).find(t => t.id === tabId);
const isHeld = async tabId => /\/hold\.html$/.test((await at(tabId))?.url || '');
const pageOf = url => r.c.pages().find(x => x.url().includes(url));
async function until(f, what, ms = 6000) {
  const end = Date.now() + ms;
  for (;;) { if (await f()) return; if (Date.now() > end) assert.fail(what); await w(60); }
}
async function stopWorker() {
  await cdp.send('ServiceWorker.stopAllWorkers');
  await until(() => p.evaluate(async () => !(await chrome.runtime.getContexts({ contextTypes: ['BACKGROUND'] })).length), 'the worker stops');
}
// presses something on the block page, which may still be opening. name: the one that waits there
async function onHold(type, name) {
  let answer;
  await until(async () => {
    for (const page of r.c.pages().filter(x => x.url().endsWith('hold.html'))) try {
      const held = await page.evaluate(() => chrome.runtime.sendMessage({ type: 'held' }));
      if (held.name !== name) continue;
      answer = type === 'held' ? held : await page.evaluate(type => { chrome.runtime.sendMessage({ type }); }, type);
      return true;
    } catch {}
  }, `${name} is on the block page`);
  return answer;
}
// back to an empty chrome. everything that's still going on finishes first
async function clean() {
  const settle = async () => { await w(150); await ask({ type: 'rename', id: 'nothing', name: 'x' }); };   // it waits for its turn, like everything that moves tabs
  await settle();
  await p.evaluate(async () => {
    const me = await chrome.tabs.getCurrent();
    await chrome.tabs.update(me.id, { active: true });
    await chrome.tabs.remove((await chrome.tabs.query({})).filter(t => t.id !== me.id).map(t => t.id)).catch(() => {});
  });
  await settle();
  await p.evaluate(async () => {
    await chrome.storage.local.clear(); await chrome.storage.session.clear();
    await chrome.storage.session.set({ awake: true }); await chrome.storage.local.set({ agreed: 2, hey: true, ai: 'chrome' });
  });
  await w(150);
}
const S = {
  khan: 'www.khanacademy.org/math/linear-algebra/eigen', canvas: 'canvas.school.edu/courses/257/assignments/5', video: 'www.youtube.com/watch?v=PFDu9oVAE', rice: 'www.allrecipes.com/recipe/79543/fried-rice',
  cart: 'www.instacart.com/store/cart', resume: 'docs.google.com/document/d/1resumeresumeresume/edit', job: 'www.linkedin.com/jobs/view/4051234567', reddit: 'www.reddit.com/r/mechanicalkeyboards/', insta: 'www.instagram.com/',
  lamp: 'www.amazon.com/dp/B0DESKLAMP', capy: 'en.wikipedia.org/wiki/Capybara', lofi: 'www.youtube.com/watch?v=lofi12345ab', mail: 'mail.google.com/mail/u/0/', search: 'www.google.com/search?q=what+is+an+eigenvector', news: 'news.example.com/',
};
async function openAll(names) {
  const ids = {};
  for (const n of names) ids[n] = await visit(S[n]);
  await until(async () => (await tabs()).filter(t => Object.values(ids).includes(t.id)).every(t => t.title && !/^https?:|\.\w+\//.test(t.title)), 'the pages load');
  return ids;
}
const EIGHT = ['khan', 'canvas', 'rice', 'cart', 'resume', 'job', 'reddit', 'lamp'];
const answer = ids => ({
  branches: [
    { name: 'math homework', leaves: [{ do: 'finish the eigenvectors module', tabs: [ids.khan] }, { do: 'submit homework 5', tabs: [ids.canvas] }] },
    { name: 'make dinner', leaves: [{ do: 'pick a recipe', tabs: [ids.rice] }, { do: 'order the groceries', tabs: [ids.cart] }] },
    { name: 'summer job', leaves: [{ do: 'update my resume', tabs: [ids.resume] }, { do: 'apply to the internship', tabs: [ids.job] }] },
  ], later: [ids.reddit, ids.lamp], copies: [],
});
const sifted = async () => { const ids = await openAll(EIGHT); await ask({ type: 'sift', ...answer(ids) }); return ids; };
// every website in the strip, as "group: title", and all of it folded
const strip = async () => (await tabs()).filter(t => /^https:/.test(t.url)).map(t => `${t.group}${t.folded ? '' : ' (open)'}: ${t.title}`);
const nothingLoose = async but => { for (const t of await tabs()) if (/^https:/.test(t.url) && !but?.includes(t.id)) assert(t.group && t.folded, `${t.title} is ${t.group ? 'in an open group' : 'loose'}`); };

// ---- sorting ----
// chrome's own model, made up: it answers from this list, for the tabs it was asked about
const fakeModel = () => p.evaluate(() => {
  const KNOWS = [['khanacademy', 'math homework', 'finish the eigenvectors module'], ['PFDu9', 'math homework', 'finish the eigenvectors module'], ['Eigenvectors explained', 'math homework', 'finish the eigenvectors module'], ['canvas.', 'math homework', 'submit homework 5'],
    ['allrecipes', 'make dinner', 'pick a recipe'], ['instacart', 'make dinner', 'order the groceries'], ['docs.google', 'summer job', 'update my resume'], ['linkedin', 'summer job', 'apply to the internship']];
  window.asked = [];
  globalThis.LanguageModel = {
    availability: async () => 'available',
    create: async o => ({
      destroy() {},
      async * promptStreaming(question, options) {
        window.asked.push({ question, shape: !!options.responseConstraint, system: o.initialPrompts[0].content.length, heat: [o.temperature, o.topK] });
        const lines = question.split('\n').filter(l => /^\d+\. /.test(l)), out = { tabs: lines.map((_, n) => ({ n, for: 'a reason' })), branches: [], later: [] };
        lines.forEach((l, n) => {
          const k = KNOWS.find(k => l.includes(k[0])); if (!k) return out.later.push(n);
          let b = out.branches.find(x => x.name === k[1]); if (!b) out.branches.push(b = { name: k[1], leaves: [] });
          const leaf = b.leaves.find(x => x.do === k[2]); if (leaf) leaf.tabs.push(n); else b.leaves.push({ do: k[2], tabs: [n] });
        });
        const text = JSON.stringify(out); for (let i = 0; i < text.length; i += 40) { yield text.slice(i, i + 40); await new Promise(r => setTimeout(r, window.slow || 0)); }
      },
    }),
  };
});
const sort = more => p.evaluate(async more => {
  const { sortTabs } = await import('/sift.js'), heard = [];
  try { return { ...await sortTabs({ ai: 'chrome', say: x => heard.push(x.done), ...more }), heard }; } catch (e) { return { error: e.message, name: e.name }; }
}, more);

test('sift', async () => {
  const ids = await openAll([...EIGHT, 'video', 'capy']), twice = await visit(S.capy), pinned = await visit(S.mail, { pinned: true }), blank = await p.evaluate(() => chrome.tabs.create({ active: false, url: 'about:blank' }).then(t => t.id));
  await w(500); await fakeModel();
  let s = await ask({ type: 'state' });
  assert.deepEqual([s.ok, s.ai, s.tabs, s.fresh.length, s.later.length, s.now, s.undo], [true, 'chrome', 11, 11, 0, null, false]);
  const a = await sort();
  assert.deepEqual(a.branches.map(b => [b.name, ...b.leaves.map(l => `${l.do}: ${l.tabs.length}`)]), [
    ['math homework', 'finish the eigenvectors module: 2', 'submit homework 5: 1'], ['make dinner', 'pick a recipe: 1', 'order the groceries: 1'], ['summer job', 'update my resume: 1', 'apply to the internship: 1'],
  ]);
  assert.deepEqual([a.later.length, a.copies.length, a.tabs.length, a.heard[0], a.heard.at(-1)], [3, 2, 10, 0, 10]);
  const said = await p.evaluate(() => window.asked);
  assert.deepEqual([said.length, said[0].shape, said[0].heat], [1, true, [.2, 3]]);
  assert(!said[0].question.includes('Gmail'), 'pinned tabs are left out');
  const done = await ask({ type: 'sift', branches: a.branches, later: a.later, copies: a.copies, windowId: (await at(ids.khan)).windowId });
  assert.deepEqual(done, { branches: 3, leaves: 6, later: 3, tabs: 10, failed: 0, copies: 2, empty: 1, typed: 0, blind: 0 });

  assert.deepEqual(await strip(), [
    ': Inbox (12) - Gmail (open)', ...['Eigenvalues and eigenvectors | Khan Academy', 'Homework 5: Eigenvalues', 'Eigenvectors explained in 10 minutes - YouTube'].map(x => 'math homework: ' + x),
    'make dinner: Easy Fried Rice Recipe', 'make dinner: Your cart - Instacart', 'summer job: Resume - Google Docs', 'summer job: Software Engineer Intern, Summer 2027 | LinkedIn',
    'later: r/MechanicalKeyboards', 'later: LED Desk Lamp : Amazon.com', 'later: Capybara - Wikipedia',
  ].map(x => x.replace(': Inbox (12) - Gmail (open)', ' (open): Inbox (12) - Gmail')));
  await nothingLoose([pinned]);
  const all = await tabs(), color = name => all.find(t => t.group === name).color;
  assert.deepEqual(['math homework', 'make dinner', 'summer job', 'later'].map(color), ['blue', 'orange', 'green', 'grey']);
  assert(all.find(t => t.active).url.endsWith('manifest.json'), 'the page you were on is still in front');
  assert(!all.some(t => t.id === blank) && [ids.capy, twice].filter(x => all.some(t => t.id === x)).length === 1, 'the copy and the empty tab are closed');
  const trash = await ask({ type: 'trash' });
  assert.deepEqual(trash.map(x => [x.name, x.extra, x.tabs.map(t => t.title)]), [['copies', true, ['Capybara - Wikipedia']]]);
  s = await ask({ type: 'state' });
  assert.deepEqual([s.fresh.length, s.later.length, s.undo], [0, 3, true]);
  await until(async () => (await session('strays')).length === 0, 'nothing is waiting to be sifted');

  // the same again changes nothing, and undo still goes back to before the first one
  const again = await ask({ type: 'sift', branches: a.branches, later: a.later, copies: a.copies });
  assert.deepEqual([again.leaves, again.copies, (await tree()).nodes.length], [0, 0, 9]);
  // more tabs later: they go where their branch already is
  const more = await visit('www.khanacademy.org/math/linear-algebra/bases'); await w(400);
  assert.deepEqual((await ask({ type: 'state' })).fresh.map(t => t.id), [more]);
  const b = await sort(); assert.deepEqual(b.tabs.map(t => t.id), [more]);
  assert.match((await p.evaluate(() => window.asked)).at(-1).question, /- math homework: finish the eigenvectors module, submit homework 5/);
  await ask({ type: 'sift', ...b });
  assert.equal((await at(more)).group, 'math homework'); assert.equal((await node('finish the eigenvectors module')).tabs.length, 3); await nothingLoose([pinned]);
});

test('copies can stay', async () => {
  await store({ closeCopies: false });
  const ids = await openAll(['capy', 'khan']), twice = await visit(S.capy); await p.evaluate(() => chrome.tabs.create({ active: false, url: 'about:blank' })); await w(500); await fakeModel();
  const a = await sort(); assert.deepEqual([a.tabs.length, a.copies.length], [3, 1]);
  assert.deepEqual(await ask({ type: 'sift', ...a }), { branches: 1, leaves: 1, later: 2, tabs: 3, failed: 0, copies: 1, empty: 1, typed: 0, blind: 0 });
  assert.deepEqual([(await at(ids.capy)).group, (await at(twice)).group], ['later', 'later']);
  assert.deepEqual(await ask({ type: 'sift', branches: [], later: [], copies: [twice] }), { branches: 0, leaves: 0, later: 0, tabs: 0, failed: 0, copies: 0, empty: 0, typed: 0, blind: 0 });
  assert(await at(twice)); assert.deepEqual(await ask({ type: 'trash' }), []);
});

test('no ai', async () => {
  await openAll(['khan', 'rice']); await p.evaluate(() => { delete globalThis.LanguageModel; globalThis.LanguageModel = undefined; });
  assert.match((await sort()).error, /^chrome's ai isn't in this browser/);
  await p.evaluate(() => { globalThis.LanguageModel = { availability: async () => 'downloadable' }; }); assert.match((await sort()).error, /^chrome's ai isn't downloaded yet/);
  await p.evaluate(() => { globalThis.LanguageModel = { availability: async () => 'available', create: async () => { throw new DOMException('The model process crashed.', 'UnknownError'); } }; }); assert.match((await sort()).error, /^chrome's ai stopped halfway/);
  assert.match((await sort({ ai: 'key' })).error, /^add your anthropic key/); assert.match((await sort({ ai: 'claude' })).error, /^connect an ai first/);
  await fakeModel(); await p.evaluate(() => { window.slow = 50; });
  const halfway = await p.evaluate(async () => { const { sortTabs } = await import('/sift.js'), stop = new AbortController(); setTimeout(() => stop.abort(), 120); return sortTabs({ ai: 'chrome', signal: stop.signal }).then(() => 'done', e => e.name); });
  assert.equal(halfway, 'AbortError'); await p.evaluate(() => { window.slow = 0; });
  assert.equal((await tree()).nodes.length, 0); assert((await strip()).every(x => x.startsWith(' (open): ')), 'nothing moved');
});

// ---- undo ----
const layout = async () => { const windows = new Map(); for (const t of await tabs()) if (/^https:/.test(t.url)) windows.set(t.windowId, [...windows.get(t.windowId) || [], `${t.pinned ? 'pinned ' : ''}${t.group && `${t.group}/${t.color}${t.folded ? '/folded' : ''} `}${t.title}${t.active ? ' *' : ''}`]); return [...windows.values()]; };
test('undo', async () => {
  const ids = await openAll(['khan', 'rice', 'reddit']); await visit(S.mail, { pinned: true });
  const w2 = await p.evaluate(urls => chrome.windows.create({ url: urls.map(u => 'https://' + u), focused: false, left: 80, top: 60, width: 900, height: 640 }).then(w => w.id), [S.canvas, S.cart, S.resume, S.job, S.capy]); await w(900);
  const two = (await tabs()).filter(t => t.windowId === w2), by = s => two.find(t => t.url.includes(s)).id;
  await p.evaluate(async ([a, b, w2]) => { const g = await chrome.tabs.group({ tabIds: a, createProperties: { windowId: w2 } }); await chrome.tabGroups.update(g, { title: 'Job Stuff', color: 'pink', collapsed: true }); const h = await chrome.tabs.group({ tabIds: b }); await chrome.tabGroups.update(h, { title: '', color: 'purple' }); await chrome.tabs.move(b[1], { index: 1 }).catch(() => {}); }, [[by('linkedin'), by('docs.google')], [ids.rice, ids.reddit], w2]);
  const copy = await visit(S.khan, { windowId: w2 }); await w(500);
  const before = await layout(), nodes = (await tree()).nodes;
  const all = { khan: ids.khan, rice: ids.rice, reddit: ids.reddit, canvas: by('canvas'), cart: by('instacart'), resume: by('docs.google'), job: by('linkedin'), lamp: by('wikipedia') };
  const back = async () => { const u = await ask({ type: 'siftUndo' }); await w(300); return u; };

  assert.deepEqual(await ask({ type: 'sift', ...answer(all), copies: [copy] }), { branches: 3, leaves: 6, later: 2, tabs: 8, failed: 0, copies: 1, empty: 0, typed: 0, blind: 0 });
  await nothingLoose([...(await tabs()).filter(t => t.pinned || t.active || t.group && t.windowId === w2).map(t => t.id)]);
  assert.notDeepEqual(await layout(), before);
  await back(); assert.deepEqual(await layout(), before, 'every tab, group and window is back'); assert.deepEqual((await tree()).nodes, nodes); assert.deepEqual([(await ask({ type: 'state' })).undo, (await ask({ type: 'trash' })).length], [false, 0]);

  // everything ends up in one window, so the other one closes. it opens again
  const one = await p.evaluate(async ids => { await chrome.tabs.move(ids, { windowId: (await chrome.tabs.getCurrent()).windowId, index: -1 }); }, [all.resume, all.job]); await w(300);
  const split = await layout(); assert.equal(split.length, 2);
  await ask({ type: 'sift', branches: [{ name: 'everything', leaves: [{ do: 'do it all', tabs: Object.values(all) }] }], later: [], copies: [] });
  const merged = (await tabs()).filter(t => t.group === 'everything'); assert.equal(new Set(merged.map(t => t.windowId)).size, 1);
  await back(); assert.deepEqual(await layout(), split, 'two windows again');
  assert.equal((await ask({ type: 'siftUndo' })).back, 0);
});

// ---- locked in ----
test('lock in', async () => {
  const ids = await sifted(), insta = await visit(S.insta); await w(400);
  const started = await ask({ type: 'start', id: await id('finish the eigenvectors module') });
  assert.deepEqual([started.name, started.opened], ['finish the eigenvectors module', 0]);
  let t = await at(ids.khan); assert.deepEqual([t.group, t.color, t.folded, t.active], ['finish the eigenvectors module', 'blue', false, true]);
  assert.deepEqual([(await at(ids.canvas)).group, (await at(ids.canvas)).folded], ['math homework', true]); await nothingLoose([ids.khan, insta]);
  assert.equal((await ask({ type: 'state' })).now.name, 'finish the eigenvectors module');

  // one that was already open is only blocked once you go there
  await w(300); assert(!await isHeld(insta)); await go(insta, { active: true }); await until(() => isHeld(insta), 'instagram waits');
  assert.deepEqual(await onHold('held', 'instagram'), { url: 'https://www.instagram.com/', name: 'instagram', host: 'instagram.com', over: false, leaf: 'finish the eigenvectors module', branch: 'math homework' });
  await onHold('holdBack', 'instagram'); await until(async () => (await at(insta)).url === 'https://www.instagram.com/', 'it was there before, so it stays open'); assert((await at(ids.khan)).active, 'and you are back'); await w(400); assert(!await isHeld(insta), 'in the background it can be');
  const keep = await visit('x.com/home', { pinned: true }); await until(() => isHeld(keep), 'x waits'); await go(keep, { active: true }); await onHold('holdBack', 'x'); await until(async () => (await at(ids.khan)).active && !await isHeld(keep), 'back'); assert((await at(keep)).pinned, 'a pinned tab never closes');

  // new ones
  const fresh = await visit('www.tiktok.com/@someone'); await until(() => isHeld(fresh), 'a new one is blocked right away');
  await onHold('holdBack', 'tiktok'); await until(async () => !await at(fresh), 'and it closes when you go back');
  const video = await visit(S.video), search = await visit(S.search), news = await visit(S.news), mail = await visit(S.mail), pinned = await visit(S.capy, { pinned: true });
  await until(async () => (await node('finish the eigenvectors module')).tabs.length === 4, 'what you open goes with the leaf');
  for (const x of [video, search, news]) assert.deepEqual([(await at(x)).group, await isHeld(x)], ['finish the eigenvectors module', false]);
  await w(300); assert.deepEqual([(await at(mail)).group, (await at(pinned)).pinned], ['', true], 'email and pinned tabs stay out of it');

  // youtube is fine, and its shorts aren't. the page doesn't load again when you get there
  await pageOf('PFDu9oVAE').evaluate(() => history.pushState({}, '', '/shorts/abc')); await until(() => isHeld(video), 'shorts wait');
  assert.equal((await node('finish the eigenvectors module')).tabs.find(x => x.id === video).url, 'https://www.youtube.com/watch?v=PFDu9oVAE', 'the leaf remembers the video');
  await go(video, { active: true }); await onHold('holdBack', 'youtube shorts');
  await until(async () => (await at(video))?.url.includes('watch?v='), 'its own tab goes back to the video instead of closing');

  // signing in with facebook isn't a distraction
  const login = await visit('www.facebook.com/v19.0/dialog/oauth?client_id=1'); await w(500); assert(!await isHeld(login));

  // fine for this leaf, and only for this one
  const red = await visit('old.reddit.com/r/learnmath'); await until(() => isHeld(red), 'reddit waits'); await ask({ type: 'allow', host: 'old.reddit.com' });
  await until(async () => (await at(red)).url === 'https://old.reddit.com/r/learnmath' && (await at(red)).group === 'finish the eigenvectors module', 'it opens, and belongs to the leaf now');
  assert.deepEqual((await node('finish the eigenvectors module')).fine, ['old.reddit.com']);
  await ask({ type: 'start', id: await id('pick a recipe') }); await until(async () => (await at(ids.rice)).group === 'pick a recipe', 'another leaf'); assert.deepEqual([(await at(red)).group, (await at(red)).folded], ['math homework', true], 'what was with the first leaf waits in its branch');
  await go(red, { active: true }); await until(() => isHeld(red), 'on another leaf it waits again');

  // the list is yours to change
  await store({ distract: { add: ['news.example.com'], allow: ['tiktok.com'] } });
  const n = await visit(S.news), tt = await visit('www.tiktok.com/'); await until(() => isHeld(n), 'one you added'); await w(300); assert(!await isHeld(tt), 'one you took off');

  await ask({ type: 'back' }); await until(async () => !(await tabs()).some(t => t.url.endsWith('hold.html')), 'nothing waits once you stop');
  const s = await ask({ type: 'state' }); assert.equal(s.now, null); assert.deepEqual([(await at(ids.rice)).group, (await at(ids.rice)).folded], ['make dinner', true]); assert(!(await at(ids.rice)).active);
  const ig = await visit(S.insta); await w(500); assert(!await isHeld(ig), 'and nothing is blocked');
});

test('a leaf on a site', async () => {
  const ids = await openAll(['insta', 'khan']); await ask({ type: 'sift', branches: [{ name: 'club posts', leaves: [{ do: 'post the flyer', tabs: [ids.insta] }] }], later: [ids.khan], copies: [] });
  await ask({ type: 'start', id: await id('post the flyer') }); await w(400); assert.deepEqual([(await at(ids.insta)).active, await isHeld(ids.insta)], [true, false]);
  const more = await visit('www.instagram.com/explore'), x = await visit('x.com/home'); await until(() => isHeld(x), 'x waits'); assert(!await isHeld(more)); await until(async () => (await at(more)).group === 'post the flyer', 'it goes with the leaf');
});

test('typed words', async () => {
  const ids = await sifted(), red = await visit('www.reddit.com/submit'); await w(500);
  const write = async (url, words) => { const q = pageOf(url); await q.evaluate(words => { document.body.innerHTML += '<textarea style="width:400px;height:200px"></textarea>'; document.querySelector('textarea').value = words; }, words); };
  await write('reddit.com/submit', 'does anybody else'); await ask({ type: 'start', id: await id('finish the eigenvectors module') }); await go(red, { active: true });
  await until(async () => (await at(ids.khan)).active, 'you go back to the leaf'); await w(300); assert(!await isHeld(red)); assert.equal(await pageOf('reddit.com/submit').evaluate(() => document.querySelector('textarea').value), 'does anybody else', 'and it is left alone');
  const post = await visit('forum.example.org/new'); await until(async () => (await at(post)).group === 'finish the eigenvectors module', 'joins'); await write('forum.example.org/new', 'i think that');
  const d = await ask({ type: 'done', id: await id('finish the eigenvectors module') }); assert.deepEqual([d.closed, d.typed, d.next.name, d.started], [1, 1, 'submit homework 5', true]);
  assert.equal(await at(ids.khan), undefined); assert.equal((await at(post)).group, '', 'what you were typing stays open, next to everything'); assert.equal(await pageOf('forum.example.org/new').evaluate(() => document.querySelector('textarea').value), 'i think that');
  // a break that ends while you're typing in a distraction
  await ask({ type: 'breakStart', minutes: 5 }); await go(red, { active: true }); await w(200); await p.evaluate(async () => { const { editTree } = await import('/store.js'); await editTree(t => ({ ...t, brk: { until: Date.now() - 1 } })); await chrome.alarms.create('break', { when: Date.now() }); });
  await until(async () => (await at(ids.canvas)).active, 'back to the leaf'); assert(!await isHeld(red), 'and the words are still there');
  // copies with words in them
  await ask({ type: 'back' });
  const one = await visit('forum.example.org/a'), two = await visit('forum.example.org/a'); await w(500); for (const q of r.c.pages().filter(x => x.url().endsWith('/a'))) await q.evaluate(() => { document.body.innerHTML += '<textarea></textarea>'; document.querySelector('textarea').value = 'mine'; });
  const left = await ask({ type: 'sift', branches: [], later: [], copies: [one, two] }); assert.deepEqual([left.copies, left.typed, left.blind], [0, 1, 0]); assert(await at(one) && await at(two)); assert.equal([await at(one), await at(two)].filter(t => t.group === 'later').length, 1, 'the one that could not close is out of the way');
});

test('small things', async () => {
  const ids = await sifted(), writes = () => p.evaluate(() => window.writes); await p.evaluate(() => { window.writes = 0; chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.tree) window.writes++; }); });
  // a timer in the title, and a map that changes its address all the time
  await pageOf('khanacademy').evaluate(() => { let n = 0; setInterval(() => { document.title = `${n++} seconds left`; history.replaceState({}, '', '?at=' + n); }, 40); }); await w(3200); const many = await writes(); assert(many > 0 && many < 6, `${many} writes in 3 seconds`);
  // you rename or color a group by hand, and the tree follows
  const group = await p.evaluate(id => chrome.tabs.get(id).then(t => t.groupId), ids.rice); await p.evaluate(g => chrome.tabGroups.update(g, { title: 'Taco Tuesday', color: 'cyan' }).then(() => {}), group); await until(async () => (await node('Taco Tuesday'))?.color === 'cyan', 'the branch has the new name and color');
  await p.evaluate(g => chrome.tabGroups.update(g, { title: '' }).then(() => {}), group); await w(200); assert(await node('Taco Tuesday'), 'an empty name is not a name');
  await ask({ type: 'start', id: await id('pick a recipe') }); assert.equal((await at(ids.rice)).color, 'cyan'); const own = await p.evaluate(id => chrome.tabs.get(id).then(t => t.groupId), ids.rice); await p.evaluate(g => chrome.tabGroups.update(g, { title: 'find tacos' }).then(() => {}), own); await until(() => node('find tacos'), 'the leaf too');
  // an empty new tab in its group doesn't keep the group around
  const empty = await p.evaluate(async g => { const t = await chrome.tabs.create({ active: false, url: 'about:blank' }); await chrome.tabs.group({ tabIds: [t.id], groupId: g }); return t.id; }, own); await ask({ type: 'done', id: await id('find tacos') }); assert.equal((await at(empty)).group, ''); assert(!(await tabs()).some(t => t.group === 'find tacos'));
  // putting a tab in another group means it isn't for this leaf
  const wiki = await visit(S.capy); await until(async () => (await node('order the groceries')).tabs.length === 2, 'joins'); await p.evaluate(async ([id, to]) => { const t = await chrome.tabs.get(to); await chrome.tabs.group({ tabIds: [id], groupId: t.groupId }); }, [wiki, ids.lamp]); await until(async () => (await node('order the groceries')).tabs.length === 1, 'it is for later now'); assert.equal((await at(wiki)).group, 'later');
  // getting something back doesn't push away what the leaf has now
  const leaf = await id('order the groceries'); await ask({ type: 'done', id: leaf }); const more = await visit('www.instacart.com/store/eggs'); await w(300); await ask({ type: 'sift', branches: [{ name: 'taco tuesday', leaves: [{ do: 'order the groceries', tabs: [more] }] }], later: [], copies: [] }); await ask({ type: 'restore', id: (await ask({ type: 'trash' }))[0].id }); assert.deepEqual((await node('order the groceries')).tabs.map(x => x.url.split('/').at(-1)), ['eggs', 'cart']);
  // starting a leaf without a website while you're looking at a distraction
  const red = await visit('www.reddit.com/r/all'); await w(300); await go(red, { active: true }); const b = await ask({ type: 'addBranch', name: 'club' }), l = await ask({ type: 'addLeaf', in: b.id, name: 'make a flyer' }); await ask({ type: 'start', id: l.id }); await until(() => isHeld(red), 'reddit waits');
});

test('the popup closes too early', async () => {
  const ids = await sifted(), popup = await r.page('popup.html'), side = await r.page('sidepanel.html'); const write = () => pageOf('khanacademy').evaluate(() => { document.body.innerHTML += '<textarea style="width:400px;height:200px"></textarea>'; document.querySelector('textarea').value = 'half an answer'; });
  await write(); await ask({ type: 'start', id: await id('finish the eigenvectors module') }); const d = await popup.evaluate(id => chrome.runtime.sendMessage({ type: 'done', id }), await id('finish the eigenvectors module')); assert.equal(d.typed, 1);
  await until(async () => /you typed something in 1 tab/.test(await side.textContent('#say')), 'the side panel says it instead'); assert.equal(await session('stayed'), undefined);
  const again = await ask({ type: 'done', id: await id('submit homework 5') }); assert(!again.error); assert.equal(await session('stayed'), undefined, 'there is no note when somebody else pressed it'); assert(await at(ids.khan)); await popup.close(); await side.close();
});

// ---- breaks ----
const badge = () => p.evaluate(() => chrome.action.getBadgeText({}));
test('breaks', async () => {
  const ids = await sifted(); assert.match((await ask({ type: 'breakStart', minutes: 5 })).error, /^start a leaf first/);
  await ask({ type: 'start', id: await id('finish the eigenvectors module') }); const ig = await visit(S.insta); await until(() => isHeld(ig), 'blocked');
  for (const minutes of [0, 61, 'x', null, -5]) assert.match((await ask({ type: 'breakStart', minutes })).error, /1 to 60/);
  await ask({ type: 'breakStart', minutes: 10 }); assert.equal(await badge(), '10m'); const s = await ask({ type: 'state' }); assert(Math.abs(s.brk.until - Date.now() - 600e3) < 3000); assert.equal(s.now.name, 'finish the eigenvectors module');
  await until(async () => (await at(ig)).url === 'https://www.instagram.com/', 'it opens'); await go(ig, { active: true }); const x = await visit('x.com/home'), wiki = await visit(S.capy); await w(500); assert.deepEqual([await isHeld(ig), await isHeld(x), (await at(wiki)).group], [false, false, ''], 'for as long as it lasts, and nothing joins the leaf');
  // eight minutes later
  const later = ms => p.evaluate(async ms => { const { editTree } = await import('/store.js'); await editTree(t => ({ ...t, brk: { until: Date.now() + ms } })); }, ms);
  await later(119e3); await p.evaluate(() => chrome.alarms.create('minute', { when: Date.now() })); await until(async () => await badge() === '2m', 'the badge counts');
  await later(200); await w(250); await p.evaluate(() => chrome.alarms.create('break', { when: Date.now() })); await until(() => isHeld(ig), 'the break is over');
  assert.deepEqual([await badge(), await isHeld(x), (await tree()).brk], ['', false, null], 'only the one in front'); assert.equal((await onHold('held', 'instagram')).over, true);
  await go(x, { active: true }); await until(() => isHeld(x), 'and the other one when you go there');
  // ending one early
  await ask({ type: 'breakStart', minutes: 5 }); await until(async () => !await isHeld(x), 'open'); await go(x, { active: true }); await ask({ type: 'breakEnd' }); await until(async () => !await at(x) && (await at(ids.khan)).active, 'straight back'); assert.equal(await badge(), ''); assert.deepEqual(await p.evaluate(async () => (await chrome.alarms.getAll()).map(a => a.name).filter(n => n !== 'chat')), []);
});

test('back before the break is over', async () => {
  const ids = await sifted(), old = await visit(S.insta); await w(400); await ask({ type: 'start', id: await id('finish the eigenvectors module') });
  const x = await visit('x.com/home'); await until(() => isHeld(x), 'x waits'); await ask({ type: 'breakStart', minutes: 5 }); await until(async () => (await at(x)).url === 'https://x.com/home', 'x is open');
  const [tok, tok2, wiki, pin, post, dm, twitch] = [await visit('www.tiktok.com/@a'), await visit('www.tiktok.com/@b'), await visit(S.capy), await visit('www.netflix.com/browse', { pinned: true }), await visit('www.reddit.com/submit'), await visit('www.instagram.com/direct/inbox/'), await visit('www.twitch.tv/')];
  const two = await p.evaluate(() => chrome.windows.create({ url: 'https://www.instagram.com/explore', focused: false }).then(w => w.tabs[0].id)); await w(900);
  await pageOf('reddit.com/submit').evaluate(() => { document.body.innerHTML += '<textarea style="width:400px;height:200px"></textarea>'; document.querySelector('textarea').value = 'does anybody else'; });
  await ask({ type: 'sift', branches: [], later: [twitch], copies: [] }); await go(x, { active: true }); await ask({ type: 'breakEnd' });
  for (const gone of [x, tok, tok2, two]) assert.equal(await at(gone), undefined, 'opened since the leaf started, so it closes'); assert((await at(ids.khan)).active, 'you are back'); assert.equal(await p.evaluate(async () => (await chrome.windows.getAll()).length), 1);
  assert.deepEqual((await ask({ type: 'trash' })).map(t => [t.name, t.tabs.length]).sort(), [['instagram', 1], ['tiktok', 2], ['x', 1]], 'and you can get it back');
  const urls = async list => Promise.all(list.map(async t => (await at(t)).url)); assert.deepEqual(await urls([old, wiki, pin, post, dm, twitch]), ['https://www.instagram.com/', 'https://' + S.capy, 'https://www.netflix.com/browse', 'https://www.reddit.com/submit', 'https://www.instagram.com/direct/inbox/', 'https://www.twitch.tv/'], 'an older one, no distraction, pinned, typed in, a private chat, and one for later all stay');
  assert.equal(await pageOf('reddit.com/submit').evaluate(() => document.querySelector('textarea').value), 'does anybody else');
  // a half written message in a chat sift can't look inside, right in front of you
  await ask({ type: 'breakStart', minutes: 5 }); await go(dm, { active: true }); await ask({ type: 'breakEnd' }); await w(300); assert.deepEqual([(await at(ids.khan)).active, await isHeld(dm)], [true, false]); await go(dm, { active: true }); await until(async () => (await at(ids.khan)).active, 'you go back'); assert(!await isHeld(dm));
  // an older one stays older, on the block page too
  await ask({ type: 'breakStart', minutes: 5 }); await go(old, { active: true }); await ask({ type: 'breakEnd' }); assert(await at(old)); await ask({ type: 'back' }); await ask({ type: 'start', id: await id('pick a recipe') }); await go(old, { active: true }); await onHold('holdBack', 'instagram'); await until(async () => (await at(old)).url === 'https://www.instagram.com/' && (await at(ids.rice)).active, 'it stays');
  // without a break there's nothing to end
  const many = (await tabs()).length; await ask({ type: 'breakEnd' }); assert.equal((await tabs()).length, many);
});

// ---- done ----
test('done', async () => {
  const ids = await sifted(), a = await id('finish the eigenvectors module'), b = await id('submit homework 5'); await ask({ type: 'start', id: a });
  const extra = await visit(S.news); await until(async () => (await at(extra)).group, 'joins');
  let d = await ask({ type: 'done', id: a }); assert.deepEqual([d.name, d.closed, d.typed, d.next.id, d.started, d.all], ['finish the eigenvectors module', 2, 0, b, true, false]);
  assert.deepEqual([(await at(ids.canvas)).active, (await at(ids.canvas)).group], [true, 'submit homework 5']); assert((await node('finish the eigenvectors module')).done > 1e12); assert.equal((await tree()).now, b); assert(!(await tabs()).some(t => t.group === 'math homework'));
  assert.deepEqual((await ask({ type: 'trash' }))[0].tabs.map(t => t.title), ['Eigenvalues and eigenvectors | Khan Academy', 'Morning news']);
  // the end of the branch: it stops there, and only says what's next
  d = await ask({ type: 'done', id: b }); assert.deepEqual([d.next.name, d.started, d.all, (await tree()).now], ['pick a recipe', false, false, null]); await nothingLoose();
  const front = (await tabs()).find(t => t.active); assert(front.url.includes('newtab.html'), 'your tree is in front, and no group got unfolded: ' + front.url);
  // getting one back means it isn't done after all
  const back = await ask({ type: 'restore', id: (await ask({ type: 'trash' }))[0].id }); assert.deepEqual([back.restored, back.leaf], [1, b]); const n = await node('submit homework 5'); assert.equal(n.done, 0); assert.deepEqual([(await at(n.tabs[0].id)).group, (await at(n.tabs[0].id)).folded], ['math homework', true]); assert.equal((await ask({ type: 'trash' })).length, 1);
  // crossing one off without starting it doesn't lock you in on the next one
  d = await ask({ type: 'done', id: await id('pick a recipe') }); assert.deepEqual([d.closed, d.next.name, d.started, (await tree()).now], [1, 'order the groceries', false, null]);
  for (const name of ['order the groceries', 'update my resume', 'apply to the internship', 'submit homework 5']) d = await ask({ type: 'done', id: await id(name) });
  assert.deepEqual([d.all, d.next], [true, null]); assert.deepEqual((await strip()).map(x => x.split(':')[0]), ['later', 'later']);
  assert.match((await ask({ type: 'done', id: 'nope' })).error, /gone/); assert.match((await ask({ type: 'done', id: await id('make dinner') })).error, /one at a time/); assert.match((await ask({ type: 'start', id: await id('make dinner') })).error, /done/);
});

test('done twice, and a tab two leaves need', async () => {
  const ids = await sifted(), a = await id('finish the eigenvectors module'), b = await id('submit homework 5'); await ask({ type: 'start', id: a });
  const both = await p.evaluate(a => Promise.all([chrome.runtime.sendMessage({ type: 'done', id: a }), chrome.runtime.sendMessage({ type: 'done', id: a })]), a); assert.deepEqual(both.map(d => [d.closed, d.started, d.next.id]), [[1, true, b], [0, true, b]]); assert.equal((await tree()).now, b); assert(await at(ids.canvas));
  // a double click where the second press lands on the next leaf's button
  await ask({ type: 'start', id: await id('pick a recipe') }); const [c, d] = [await id('pick a recipe'), await id('order the groceries')];
  const slip = await p.evaluate(([c, d]) => Promise.all([chrome.runtime.sendMessage({ type: 'done', id: c }), chrome.runtime.sendMessage({ type: 'done', id: d })]), [c, d]); assert.equal(slip[1].closed, 0); assert.equal((await tree()).now, d); assert.equal((await node('order the groceries')).done, 0); assert(await at(ids.cart));
  // the same page on two leaves
  await ask({ type: 'back' }); const page = await visit('canvas.school.edu/quiz'); await w(400); await ask({ type: 'sift', branches: [{ name: 'quiz', leaves: [{ do: 'read the rules', tabs: [page] }, { do: 'take the quiz', tabs: [page] }] }], later: [], copies: [] });
  await ask({ type: 'start', id: await id('read the rules') }); const r1 = await ask({ type: 'done', id: await id('read the rules') }); assert.deepEqual([r1.closed, r1.next.name, r1.started], [0, 'take the quiz', true]); assert.deepEqual([(await at(page)).active, (await at(page)).group], [true, 'take the quiz'], 'it comes along');
  const r2 = await ask({ type: 'done', id: await id('take the quiz') }); assert.equal(r2.closed, 1);
});

// ---- when things go wrong ----
test('tabs that are gone', async () => {
  const ids = await sifted(); await p.evaluate(ids => chrome.tabs.remove(ids), [ids.khan, ids.canvas]); await w(500); assert.deepEqual((await node('finish the eigenvectors module')).tabs, [{ url: 'https://www.khanacademy.org/math/linear-algebra/eigen', title: 'Eigenvalues and eigenvectors | Khan Academy' }], 'the leaf still knows its website');
  const s = await ask({ type: 'start', id: await id('math homework') }); assert.deepEqual([s.name, s.opened], ['finish the eigenvectors module', 1]); const now = (await tabs()).find(t => t.active); assert.deepEqual([now.url, now.group, now.color], ['https://www.khanacademy.org/math/linear-algebra/eigen', 'finish the eigenvectors module', 'blue']);
  // it was open again already, but nobody told sift
  await ask({ type: 'back' }); const again = await visit(S.canvas); await until(async () => (await node('submit homework 5')).tabs[0].id === again, 'it finds its leaf'); assert(!(await ask({ type: 'state' })).fresh.some(t => t.id === again)); assert.equal((await ask({ type: 'start', id: await id('submit homework 5') })).opened, 0);
  // all of them closed by hand while you're on it
  await p.evaluate(id => chrome.tabs.remove(id), again); await w(400); assert.equal((await tree()).now, await id('submit homework 5')); const d = await ask({ type: 'done', id: await id('submit homework 5') }); assert.deepEqual([d.closed, d.all], [0, false]); await ask({ type: 'back' });
  // closing one of two means you don't need that one
  const [x, y] = [await visit('a.example.com/1'), await visit('a.example.com/2')]; await w(400); await ask({ type: 'sift', branches: [{ name: 'two', leaves: [{ do: 'read both', tabs: [x, y] }] }], later: [], copies: [] }); await p.evaluate(x => chrome.tabs.remove(x), x); await until(async () => (await node('read both')).tabs.length === 1, 'one left');
});

test('closing and dragging in the middle of it', async () => {
  const ids = await openAll(EIGHT), a = answer(ids); await p.evaluate(ids => chrome.tabs.remove(ids), [ids.khan, ids.lamp]);
  const both = p.evaluate(async ([a, gone]) => { const s = chrome.runtime.sendMessage({ type: 'sift', ...a }); await new Promise(r => setTimeout(r, 25)); await chrome.tabs.remove(gone).catch(() => {}); return s; }, [a, [ids.rice, ids.job]]); const done = await both;
  assert(!done.error, done.error); await w(500); assert(!await node('finish the eigenvectors module'), 'a leaf without its tab never starts'); await nothingLoose(); const live = new Set((await tabs()).map(t => t.id)); for (const n of (await tree()).nodes) for (const x of n.tabs || []) assert(x.id == null || live.has(x.id), 'no ids of closed tabs');
  // chrome says no while a tab is being dragged
  await clean(); const more = await openAll(EIGHT);
  await r.c.serviceWorkers()[0].evaluate(() => { const real = chrome.tabs.group.bind(chrome.tabs); let n = 0; chrome.tabs.group = o => n++ < 3 ? Promise.reject(new Error('Tabs cannot be edited right now (user may be dragging a tab).')) : real(o); });
  assert.deepEqual((({ failed, tabs }) => [failed, tabs])(await ask({ type: 'sift', ...answer(more) })), [0, 8]); await nothingLoose();
  // dragging a tab out of the leaf's group takes it off the leaf, dragging one in puts it on
  await ask({ type: 'start', id: await id('finish the eigenvectors module') }); const wiki = await visit(S.capy); await until(async () => (await at(wiki)).group === 'finish the eigenvectors module', 'joins'); await p.evaluate(id => chrome.tabs.ungroup(id), wiki); await until(async () => (await node('finish the eigenvectors module')).tabs.length === 1, 'out');
  await p.evaluate(async ([id, to]) => { const t = await chrome.tabs.get(to); await chrome.tabs.group({ tabIds: [id], groupId: t.groupId }); }, [wiki, more.khan]); await until(async () => (await node('finish the eigenvectors module')).tabs.length === 2, 'and in again');
});

test('the background stops in the middle', async () => {
  const ids = await sifted(); await stopWorker(); assert.equal((await ask({ type: 'state' })).undo, true); await stopWorker(); await ask({ type: 'siftUndo' }); assert((await strip()).every(x => x.startsWith(' (open)')), 'undo works after it stopped'); assert.equal((await tree()).nodes.length, 0);
  await ask({ type: 'sift', ...answer(ids) }); await ask({ type: 'start', id: await id('finish the eigenvectors module') });
  await stopWorker(); const ig = await visit(S.insta); await until(() => isHeld(ig), 'instagram still waits'); await stopWorker(); const wiki = await visit(S.capy); await until(async () => (await at(wiki)).group === 'finish the eigenvectors module', 'and what you open still goes with the leaf');
  await stopWorker(); await go(ig, { active: true }); assert.equal((await onHold('held', 'instagram')).url, 'https://www.instagram.com/');
  await ask({ type: 'breakStart', minutes: 5 }); await until(async () => !await isHeld(ig), 'on a break'); await p.evaluate(async () => { const { editTree } = await import('/store.js'); await editTree(t => ({ ...t, brk: { until: Date.now() + 300 } })); await chrome.alarms.create('break', { when: Date.now() + 600 }); }); await stopWorker(); await until(() => isHeld(ig), 'the alarm wakes it up', 9000); assert.equal(await badge(), '');
  await stopWorker(); const d = await ask({ type: 'done', id: await id('finish the eigenvectors module') }); assert.deepEqual([d.closed, d.next.name], [2, 'submit homework 5']);
});

test('60 tabs', async () => {
  const ids = await p.evaluate(() => Promise.all(Array.from({ length: 60 }, (_, i) => chrome.tabs.create({ url: `https://site${i}.example.com/page/${i}`, active: false }).then(t => t.id)))); await w(2500);
  await p.evaluate(() => { globalThis.LanguageModel = { availability: async () => 'available', create: async () => ({ destroy() {}, async * promptStreaming(q) { const n = q.split('\n').filter(l => /^\d+\. /.test(l)).length, five = Array.from({ length: 5 }, (_, b) => ({ name: 'goal ' + 'abcde'[b], leaves: Array.from({ length: n }, (_, i) => i).filter(i => i % 6 === b).map(i => ({ do: `finish part ${q.match(/site(\d+)\./)[1]} ${i}`, tabs: [i] })) })); yield JSON.stringify({ tabs: [], branches: five, later: Array.from({ length: n }, (_, i) => i).filter(i => i % 6 === 5) }); } }) }; });
  const a = await sort(); assert.equal(a.tabs.length, 60); const from = Date.now(), done = await ask({ type: 'sift', ...a }); console.log(`   60 tabs in ${Date.now() - from}ms`); assert.deepEqual([done.branches, done.leaves, done.later, done.tabs, done.failed], [5, 50, 10, 60, 0]); await nothingLoose(); assert.equal(new Set((await tabs()).filter(t => t.group).map(t => t.group)).size, 6);
  const first = (await tree()).nodes.find(n => n.in), at0 = Date.now(); await ask({ type: 'start', id: first.id }); console.log(`   start in ${Date.now() - at0}ms`); assert((await at(first.tabs[0].id)).active);
  const u = Date.now(); await ask({ type: 'siftUndo' }); console.log(`   undo in ${Date.now() - u}ms`); const all = (await tabs()).filter(t => /^https/.test(t.url)); assert.deepEqual(all.map(t => t.id), ids, 'in the order they had'); assert(all.every(t => !t.group)); assert.equal((await tree()).now, null);
});

test('nothing there yet', async () => {
  await store({ agreed: 0 }); await openAll(['khan']); const s = await ask({ type: 'state' }); assert.deepEqual([s.ok, s.tabs, s.fresh, s.later], [false, 0, [], []], 'nothing is read before they say ok'); assert.match((await ask({ type: 'sift', branches: [] })).error, /say ok/); assert.deepEqual(await session('strays') ?? [], []);
  await store({ agreed: 2 }); for (const type of ['back', 'siftUndo', 'undo', 'holdBack', 'allow', 'breakEnd']) assert(!(await ask({ type })).error, type); assert.match((await ask({ type: 'start', id: 'x' })).error, /gone/); assert.match((await ask({ type: 'start' })).error, /gone/); assert.equal((await ask({ type: 'sift' })).tabs, 0);
  for (const type of ['constructor', 'tree:add', '', null, 7]) assert.equal(await p.evaluate(type => chrome.runtime.sendMessage({ type }).then(x => x ?? 'nobody', () => 'nobody'), type), 'nobody'); assert.match((await ask({ type: 'setAI', ai: 'hal' })).error, /doesn't know/); await ask({ type: 'setAI', ai: 'gemini' }); assert.equal((await ask({ type: 'state' })).ai, 'gemini');
  // a leaf without a website: you're on it, and what you open goes with it
  const b = (await ask({ type: 'addBranch', name: 'club fair' })).id, l = (await ask({ type: 'addLeaf', in: b, name: 'make the poster' })).id; await ask({ type: 'start', id: l }); const wiki = await visit(S.capy); await until(async () => (await at(wiki)).group === 'make the poster', 'it goes with it'); assert.equal((await at(wiki)).color, 'blue'); assert.equal((await ask({ type: 'done', id: l })).closed, 1);
  const q = await ask({ type: 'addLeaf', in: b, name: 'order the shirts', site: 'customink.com/cart' }); assert(q.id); await ask({ type: 'start', id: q.id }); await until(async () => (await tabs()).some(t => t.url === 'https://customink.com/cart' && t.active), 'its site opens'); for (const site of ['nope', 'javascript:alert(1)', 'http://a.b/']) assert.match((await ask({ type: 'addLeaf', in: b, name: 'x', site })).error, /isn't a website/); assert.match((await ask({ type: 'addLeaf', in: 'zzz', name: 'x' })).error, /gone/);
});

// ---- by hand ----
test('changing the tree', async () => {
  const ids = await sifted(); const math = await id('math homework'), dinner = await id('make dinner'), leaf = await id('submit homework 5'), before = (await tree()).nodes.map(n => [n.id, n.name, n.in]);
  const now = async () => (await tree()).nodes.map(n => [n.id, n.name, n.in]);
  await ask({ type: 'rename', id: math, name: '  Linear Algebra ' }); assert.equal((await at(ids.khan)).group, 'linear algebra'); await ask({ type: 'undo' }); assert.deepEqual([(await at(ids.khan)).group, await now()], ['math homework', before]); assert.match((await ask({ type: 'rename', id: math, name: ' ' })).error, /name/);
  await ask({ type: 'moveTo', id: leaf, to: dinner }); assert.deepEqual([(await at(ids.canvas)).group, (await at(ids.canvas)).folded], ['make dinner', true]); await ask({ type: 'undo' }); assert.deepEqual([(await at(ids.canvas)).group, await now()], ['math homework', before]);
  await ask({ type: 'remove', id: leaf }); assert.deepEqual([(await at(ids.canvas)).group, await node('submit homework 5')], ['later', undefined], 'its tab is for nothing now'); await ask({ type: 'undo' }); assert.deepEqual([(await at(ids.canvas)).group, await now()], ['math homework', before]);
  await ask({ type: 'start', id: leaf }); await ask({ type: 'remove', id: math }); assert.equal((await tree()).now, null); assert.deepEqual([(await at(ids.khan)).group, (await at(ids.canvas)).group], ['later', 'later']); await nothingLoose(); await ask({ type: 'undo' }); assert.deepEqual([(await at(ids.khan)).group, (await at(ids.canvas)).group, await now()], ['math homework', 'math homework', before]); await nothingLoose();
  // for later
  const s = await ask({ type: 'state' }); assert.deepEqual(s.later.map(t => t.id), [ids.reddit, ids.lamp]); await ask({ type: 'openLater', tabId: ids.lamp }); assert.deepEqual([(await at(ids.lamp)).active, (await at(ids.lamp)).group], [true, '']); await p.evaluate(async () => { const { editTree } = await import('/store.js'); await editTree(t => ({ ...t, parked: [{ url: 'https://parked.example.com/', title: 'a page', at: 1 }] })); });
  assert.deepEqual((await ask({ type: 'state' })).later.at(-1), { url: 'https://parked.example.com/', title: 'a page' }); await ask({ type: 'openLater', url: 'https://parked.example.com/' }); assert((await tabs()).some(t => t.url === 'https://parked.example.com/')); assert.equal((await tree()).parked.length, 0); assert.match((await ask({ type: 'openLater', url: 'https://x.y/' })).error, /gone/);
  // the forest
  assert.match((await ask({ type: 'plant', id: math })).error, /finished/); await ask({ type: 'done', id: await id('finish the eigenvectors module') }); await ask({ type: 'done', id: leaf }); await ask({ type: 'plant', id: math }); const forest = () => p.evaluate(async () => (await import('/store.js')).getForest()); let f = await forest(); assert.deepEqual([f.length, f[0].nodes.map(n => n.name), f[0].kind, await node('math homework')], [1, ['math homework', 'finish the eigenvectors module', 'submit homework 5'], 'cherry', undefined]); assert(!JSON.stringify(f).includes('http'));
  await ask({ type: 'dig', id: f[0].id }); assert.equal((await forest()).length, 0); assert((await node('submit homework 5')).done); await ask({ type: 'plant', id: math }); f = await forest(); await ask({ type: 'cut', id: f[0].id }); assert.equal((await forest()).length, 0);
  assert.equal((await ask({ type: 'trash' })).length, 2); await ask({ type: 'emptyTrash' }); assert.deepEqual(await ask({ type: 'trash' }), []);
  await ask({ type: 'openBoard' }); assert((await tabs()).find(t => t.active).url.includes('newtab.html')); await ask({ type: 'openBoard' }); assert.equal((await tabs()).filter(t => t.url.includes('newtab.html')).length, 1);
  await ask({ type: 'forget' }); assert.deepEqual([await p.evaluate(async () => Object.keys(await chrome.storage.local.get(null))), (await tree()).nodes], [[], []]);
});

// ---- running them ----
let bad = 0;
for (const [name, f] of tests) {
  if (only.length && !only.some(o => name.includes(o))) continue;
  const from = Date.now();
  try { await clean(); await f(); console.log(`ok ${name} (${((Date.now() - from) / 1000).toFixed(1)}s)`); } catch (e) { bad++; console.log(`NOT OK ${name}\n${e.stack.split('\n').slice(0, 24).join('\n')}`); }
}
const errs = r.errs.filter(e => /^worker:|manifest\.json/.test(e));
if (errs.length) { bad++; console.log('errors:', errs); }
await r.close();
console.log(bad ? `${bad} went wrong` : 'all good');
process.exit(bad ? 1 : 0);
