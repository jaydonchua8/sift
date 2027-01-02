// The new tab page in a real chrome: the first run from "hi" to a sorted tree, and everything somebody does on the tree after that.
//   xvfb-run -a -s "-screen 0 1400x1000x24" node tests/page.e2e.mjs       all of it, about two minutes
//   ... node tests/page.e2e.mjs first | day | keys | still | outside | wrong         one part
import assert from 'node:assert/strict';
import { rig, w } from './rig.mjs';

const only = process.argv[2];
const ok = text => console.log('ok', text);
const TABS = [
  'www.khanacademy.org/math/linear-algebra/eigen',
  'www.reddit.com/r/mechanicalkeyboards/',
  'canvas.school.edu/courses/257/assignments/5',
  'www.allrecipes.com/recipe/79543/fried-rice',
  'www.youtube.com/watch?v=lofi12345ab',
  'docs.google.com/document/d/1resumeresumeresume/edit',
  'www.amazon.com/dp/B0DESKLAMP',
  'www.linkedin.com/jobs/view/4051234567',
  'www.instacart.com/store/cart',
  'www.khanacademy.org/math/linear-algebra/eigen',
  'en.wikipedia.org/wiki/Capybara',
  'www.allrecipes.com/recipe/79543/fried-rice',
];

// ---- chrome's own ai, made up. it reads the real question and writes a real answer, a few letters at a time ----
function fakeAI({ fail = 0 }) {
  const WANT = [
    ['math homework', 'finish the eigenvectors module', /khanacademy/i],
    ['math homework', 'submit homework 5', /homework 5/i],
    ['make dinner', 'pick a recipe', /fried rice/i],
    ['make dinner', 'order the groceries', /instacart/i],
    ['summer job', 'update my resume', /resume - google/i],
    ['summer job', 'apply to the internship', /intern/i],
  ];
  function answer(question) {
    const tabs = question.split('Tabs:\n').pop().split('\n').filter(l => /^\d+\. /.test(l))
      .map(l => ({ n: parseInt(l), leaf: WANT.find(([, , is]) => is.test(l)) }));
    const branches = [];
    for (const leaf of WANT) {
      const mine = tabs.filter(t => t.leaf === leaf).map(t => t.n);
      if (!mine.length) continue;
      if (!branches.some(b => b.name === leaf[0])) branches.push({ name: leaf[0], leaves: [] });
      branches.find(b => b.name === leaf[0]).leaves.push({ do: leaf[1], tabs: mine });
    }
    return JSON.stringify({
      tabs: tabs.map(t => ({ n: t.n, for: t.leaf?.[1] || 'nothing' })),
      branches,
      later: tabs.filter(t => !t.leaf).map(t => t.n),
    });
  }
  window.asked = [];
  let left = fail;
  window.LanguageModel = {
    availability: async () => 'available',
    create: async () => ({
      destroy() {},
      async *promptStreaming(question) {
        window.asked.push(question);
        if (left-- > 0) throw new Error('Something went wrong');
        const text = answer(question);
        for (let i = 0; i < text.length; i += 40) {
          await new Promise(r => setTimeout(r, 12));
          yield text.slice(i, i + 40);
        }
      },
    }),
  };
}

// a browser with sift just installed, the tabs open, and its "hi" page in front.
// fail: how often the ai fails first. before: what to do with the page before it starts
async function installed(port, { fail, before } = {}) {
  const r = await rig({ port, width: 1280, height: 860 });
  await r.c.addInitScript(fakeAI, { fail });
  for (const t of TABS) await r.visit(t);
  const p = r.c.pages().find(x => x.url().endsWith('newtab.html?hi'));
  assert(p, 'it says hi by itself after installing');
  p.on('pageerror', e => r.errs.push(e.message));
  p.on('console', m => m.type() === 'error' && r.errs.push(m.text()));
  await before?.(p);
  await p.reload();
  await p.bringToFront();
  await p.locator('.btn.main').waitFor();
  return { ...r, p };
}

// ---- looking at it ----
const tree = p => p.evaluate(async () => (await import('/store.js')).getTree());
const head = p => p.locator('#say h1').innerText();
const says = (p, words, ms = 9000) =>
  p.waitForFunction(x => new RegExp(x).test(document.querySelector('#say').innerText), words.source || words, { timeout: ms });
const box = (p, query) =>
  p.evaluate(q => {
    const r = document.querySelector(q).getBoundingClientRect();
    return [r.left, r.top, r.right, r.bottom];
  }, query);
const apart = (a, b) => a[2] <= b[0] + 1 || a[0] >= b[2] - 1 || a[3] <= b[1] + 1 || a[1] >= b[3] - 1;
async function until(test, what) {
  for (let i = 0; i < 80; i++) {
    if (await test()) return;
    await w(100);
  }
  throw new Error(`waited too long for ${what}`);
}
// all the way to a sorted tree
async function sorted(p) {
  await p.click('.btn.main');
  await p.locator('[data-ai=chrome]').click();
  await p.locator('.result').waitFor({ timeout: 20000 });
}

// ---- somebody who has nothing open yet ----
async function few() {
  const r = await rig({ port: 9130, width: 1280, height: 860 });
  await r.c.addInitScript(fakeAI, {});
  const p = r.c.pages().find(x => x.url().endsWith('newtab.html?hi'));
  await p.reload();
  await p.bringToFront();
  await says(p, /you only have 1 open\. open 3 or more and i'll sort them\./);
  await p.click('text=try it with example tabs');
  await says(p, /you have 8 tabs open/);
  const open = (await r.tabs()).map(t => new URL(t.url).hostname);
  for (const host of ['en.wikipedia.org', 'www.khanacademy.org', 'en.wikivoyage.org']) assert(open.includes(host), host);
  assert.equal(await p.locator('.slip').count(), 8);
  await p.click('text=sort my tabs');
  await p.locator('[data-ai=chrome]').click();
  await p.locator('.result').waitFor({ timeout: 20000 });
  ok('with hardly anything open it offers examples, and they get sorted like any other tabs');
  await r.close();
}

// ---- the first run ----
async function first() {
  const { p, sw, tabs, errs, close } = await installed(9121);
  await w(1500);
  assert.equal(
    await p.locator('.slip').count(),
    TABS.length + 1,
    'one tab made of paper for every open tab, and the empty one chrome starts with',
  );
  assert.equal(await p.locator('.slip[data-look=blank]').count(), TABS.length + 1);
  assert(!/khan|eigen|reddit/i.test(await p.innerHTML('#yard')));
  ok('before they say ok the tabs are blank, and only counted');
  await p.click('text=see exactly what i read');
  await w(600);
  assert(await p.locator('.reads').isVisible());
  assert.match(await p.innerText('.reads'), /chrome's own ai sends nothing/);
  await p.click('text=hide that');

  await p.click('text=not now');
  await says(p, /haven't read any/);
  await w(700);
  assert(await p.locator('#q').isVisible());
  assert.equal((await sw.evaluate(() => chrome.storage.local.get('agreed'))).agreed, undefined);
  await p.goto(p.url().replace('?hi', ''));
  await says(p, /haven't read any/);
  ok("not now leaves a normal new tab, and the next one doesn't start over");

  await p.click('text=see exactly what i read');
  await w(600);
  await p.click('text=sort my tabs');
  await says(p, /these are your/);
  await p.locator('[data-ai=claude]').waitFor();
  await w(500);
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#pile')).opacity), '1', 'the tabs are easy to see again');
  assert.equal(await p.locator('.slip[data-look=real]').count(), TABS.length + 1);
  assert.match(await p.innerText('#pile'), /Eigenvalues/);
  ok('the tabs turn over and have their real names');
  assert.deepEqual(await p.locator('.choice b').allInnerTexts(), ['claude', 'chatgpt', 'gemini', "chrome's own ai"]);
  assert.deepEqual(await p.locator('.choice small').allInnerTexts(), ['1 step to connect it, once.', '4 steps to connect it, once.', '4 steps to connect it, once.', 'nothing to connect.']);

  await p.click('text=not now');
  await says(p, /you have \d+ tabs open\.\s+i'll sort them/);
  assert(await p.isVisible('#q') && await p.isVisible('#gear'), 'there is a way out of picking an ai, and it is a normal new tab');
  await p.reload();
  await says(p, /you have \d+ tabs open\.\s+i'll sort them/);
  await p.click('text=sort my tabs');
  await p.locator('[data-ai=claude]').waitFor();
  ok('they can also pick an ai later');

  await p.click('[data-ai=chrome]');
  await says(p, /looking at tab \d+ of \d+/);
  ok("it says which tab it's looking at");
  await says(p, /here they go/);
  await p.locator('.result').waitFor({ timeout: 15000 });
  assert.match(await head(p), /^your \d+ tabs are sorted\.$/);
  assert(!/to do/.test(await p.innerText('body')));
  const t = await tree(p);
  const names = id => t.nodes.filter(n => n.in === id).map(n => n.name);
  assert.deepEqual(names(null), ['math homework', 'make dinner', 'summer job']);
  assert.equal(await p.locator('.leaf').count(), 6);
  assert.equal(await p.locator('.slip').count(), 0, 'nothing is left on the ground or in the air');
  assert.match(await p.innerText('#trash'), /^\d closed: 2 copies/);
  assert.match(await p.innerText('#later'), /for later, \d/);
  await until(async () => (await tabs()).some(x => x.group === 'math homework' && x.folded), 'the folded groups');
  const strip = await tabs();
  assert.deepEqual([...new Set(strip.map(x => x.group).filter(Boolean))].sort(), ['later', 'make dinner', 'math homework', 'summer job']);
  assert(strip.filter(x => x.group).every(x => x.folded));
  ok('boom: 3 branches, 6 leaves, and the real tabs are folded into the same groups');

  for (const [n, about] of [
    [1, '.tag.shown'],
    [2, '.leaf.shown'],
    [3, '.card .shown'],
  ]) {
    await p.locator('.tip', { hasText: `${n} of 3` }).waitFor({ timeout: 6000 });
    await w(800);
    assert(apart(await box(p, '.tip'), await box(p, about)), `hint ${n} covers what it's about`);
    const [left, top, right, bottom] = await box(p, '.tip');
    const size = await p.evaluate(() => [innerWidth, innerHeight]);
    assert(left > 15 && top > 15 && right < size[0] - 15 && bottom < size[1] - 15, `hint ${n} is at the edge`);
    if (n < 3) await p.click('.tip .btn');
  }
  assert(!/click a leaf/.test(await p.innerText('#say')) && !await p.isVisible('.here'), 'only one of them says what to do');
  await p.click('.tip >> text=not now');
  await w(400);
  assert.equal(await p.locator('.tip').count(), 0);
  await p.keyboard.press('Escape');
  await says(p, /click a leaf to start it/);
  await until(() => p.isVisible('.here'), 'start here');
  ok("three hints on their own tree, and none of them covers what it's about");

  await p.click('.result >> text=undo');
  await says(p, /tabs open/);
  await until(async () => (await tabs()).every(x => !x.group), 'the groups to go');
  assert.equal((await tree(p)).nodes.length, 0);
  assert((await tabs()).length >= TABS.length);
  ok('undo puts every tab back');
  await p.click('text=sort my tabs');
  await p.locator('.result').waitFor({ timeout: 20000 });
  assert.equal((await tree(p)).nodes.length, 9);
  await w(2000);
  assert.equal(await p.locator('.tip').count(), 0);
  ok('and sorting again works, without the hints this time');
  assert.deepEqual(errs, []);
  await close();
}

// ---- a day with the tree ----
async function day() {
  const { p, sw, tabs, store, errs, close } = await installed(9122);
  await store.set({ toured: true });
  await sorted(p);
  await w(600);
  const active = async () => (await tabs()).find(t => t.active)?.title || '';
  const leaf = name => p.locator('.leaf', { hasText: name });

  await leaf('submit homework 5').click();
  assert.match(await p.innerText('.card'), /Homework 5: Eigenvalues/);
  await p.click('.card .name');
  await p.fill('input.name', 'hand in homework 5');
  await p.keyboard.press('Enter');
  await leaf('hand in homework 5').waitFor();
  assert((await tree(p)).nodes.some(n => n.name === 'hand in homework 5'));
  ok('click the name of a leaf to change it');
  await p.click('.card [data-first]');
  await until(async () => /Homework 5/.test(await active()), 'its tab to come to the front');
  const strip = await tabs();
  assert(strip.filter(x => x.group && x.group !== 'hand in homework 5').every(x => x.folded));
  ok('start: its tab is in front, and the other groups are folded');

  await p.bringToFront();
  await says(p, /^hand in homework 5$/);   // start opens the side panel, and the buttons are in there
  assert.equal(await p.locator('.world.locked .leaf.on').count(), 1);
  await p.evaluate(async () => chrome.sidePanel.close({ windowId: (await chrome.tabs.getCurrent()).windowId }));
  await says(p, /canvas\.school\.edu\s+done, close the tab\s+take a break\s+stop for now/);
  ok('next to the side panel the page only shows the leaf, and without it the buttons are on the page');
  await p.click('text=take a break');
  assert.deepEqual(await p.locator('.rest .btn').allInnerTexts(), ['5 min', '10 min', '15 min']);
  await p.click('text=10 min');
  await p.locator('.time').waitFor();
  assert.match(await p.innerText('.time'), /^(10:00|9:5\d)$/);
  await w(1200);
  assert.match(await p.innerText('.time'), /^9:5\d$/);
  await p.click('text=back to it now');
  await until(async () => /Homework 5/.test(await active()), 'the leaf again');
  await p.bringToFront();
  await says(p, /hand in homework 5/);
  ok('a break counts down, and back to it now goes back to the leaf');

  await p.click('.btn.ink');
  await p.locator('.ball').first().waitFor({ timeout: 4000 });
  await until(async () => (await tree(p)).nodes.find(n => n.name === 'hand in homework 5').done, 'the leaf to be done');
  await until(async () => /Eigen/.test(await active()), 'the next leaf');
  await until(async () => !(await tabs()).some(t => /Homework 5/.test(t.title)), 'its tab to close');
  await p.bringToFront();
  await says(p, /finish the eigenvectors/);
  assert.equal(await p.locator('.leaf.done').count(), 1);
  assert(await p.locator('#trash .balls i').count());
  ok('done: the tab crumples up and lands in the can, and the next leaf of that branch is open');

  await p.click('text=stop for now');
  await says(p, /^next is finish the eigenvectors module\.\s+start\s+or click another leaf\.$/);
  await p.click('#trash');
  await p.locator('.card li', { hasText: 'hand in homework 5' }).locator('.link').click();
  await until(async () => (await tabs()).some(t => /Homework 5/.test(t.title)), 'the tab to be back');
  await says(p, /^next is hand in homework 5|^next is finish/);
  assert.equal(await p.locator('.leaf.done').count(), 0);
  ok('the trash can gives it back');
  await until(async () => !await p.locator('.card').count(), 'the other card to be gone');
  await p.click('#later');
  const rows = await p.locator('.card li').count();
  await p.locator('.card li', { hasText: 'Capybara' }).locator('.link').click();
  await p.click('.card .tag >> text=make dinner');
  await leaf('capybara').waitFor();
  await p.click('#later');
  assert.equal(await p.locator('.card li').count(), rows - 1);
  await p.keyboard.press('Escape');
  ok('something from the pile for later goes on a branch');
  await leaf('capybara').click();
  await p.click('text=take it off the tree');
  await until(async () => !(await leaf('capybara').count()), 'it to go');
  assert.match(await p.innerText('#note'), /^it's off the tree\. its tab is in later\./);
  await p.click('#note >> text=put it back');
  await leaf('capybara').waitFor();
  ok('take it off the tree, and put it back');
  await leaf('capybara').click();
  await p.click('text=move to another branch');
  await p.click('.card .tag >> text=summer job');
  await until(async () => {
    const t = await tree(p);
    const n = t.nodes.find(x => /capybara/.test(x.name));
    return t.nodes.find(x => x.id === n.in).name === 'summer job';
  }, 'the move');
  ok('move it to another branch');

  const open = url => sw.evaluate(url => chrome.tabs.create({ url: `https://${url}`, active: false }).then(() => {}), url);
  const carts = async () => (await tabs()).filter(t => /instacart/.test(t.url)).length;
  const asked = await p.evaluate(() => window.asked.length);
  await open('www.instacart.com/store/cart');
  await p.locator('#fresh', { hasText: 'sort 1 new tab' }).waitFor({ timeout: 6000 });
  ok("a tab that isn't on the tree gets a quiet button, and nothing pops up");
  await p.click('#fresh');
  await says(p, /your new tab is sorted\./);
  assert.match(await p.innerText('#trash'), /^1 closed: 1 copy$/);
  assert.equal(await carts(), 1);
  assert.equal(await p.evaluate(() => window.asked.length), asked);
  ok('a copy of a page that is on the tree closes, and no ai has to look at it');

  await open('news.example.com/');
  await p.locator('#fresh', { hasText: 'sort 1 new tab' }).waitFor({ timeout: 6000 });
  for (const n of (await tree(p)).nodes.filter(n => n.in)) {
    await p.evaluate(id => chrome.runtime.sendMessage({ type: 'done', id }), n.id);
  }
  await p.bringToFront();
  await says(p, /you finished every leaf/);
  await p.locator('#bloom svg .forest-flower').first().waitFor({ state: 'attached' });
  assert(await p.locator('#fresh').isHidden());
  ok('every leaf is done, and the tree blooms');
  await p.click('text=plant it in your forest');
  await p.locator('.forest-tree').waitFor({ state: 'attached', timeout: 6000 });
  await w(1400);
  assert.match(await p.innerText('#count'), /your forest\s+1 tree, 7 leaves/);
  await p.locator('.forest-tree').focus();
  await p.keyboard.press('Enter');
  await p.click('text=back to my forest');
  await w(900);
  await p.click('#views >> text=tree');
  await says(p, /ready for a new tree\./);
  assert(await p.locator('#yard').isVisible());
  ok('plant it, look at it up close, and go back to an empty tree');
  assert.deepEqual(errs, []);
  await close();
}

// ---- only the keyboard ----
async function keys() {
  const { p, tabs, store, errs, close } = await installed(9123);
  await store.set({ toured: true, panel: false });
  await p.bringToFront();
  await w(1500);
  const on = () =>
    p.evaluate(() => {
      const e = document.activeElement;
      return e === document.body ? '' : `${e.id || e.className} ${e.innerText || ''}`.trim();
    });
  const press = async (...all) => {
    for (const k of all) {
      await p.keyboard.press(k);
      await w(60);
    }
  };
  const tabTo = async what => {
    for (let i = 0; i < 30; i++) {
      if (what.test(await on())) return;
      await press('Tab');
    }
    throw new Error(`the tab key never gets to ${what}, it's on "${await on()}"`);
  };
  await tabTo(/sort my tabs/);
  await press('Enter');
  await p.locator('[data-ai=chrome]').waitFor();
  await w(900);
  await tabTo(/chrome's own ai/);
  await press('Enter');
  await p.locator('.result').waitFor({ timeout: 20000 });
  await w(700);
  await tabTo(/undo/);
  await tabTo(/submit homework 5|finish the eigen/);
  await press('ArrowDown');
  assert.match(await on(), /leaf|tag/);
  await press('ArrowUp', 'ArrowRight');
  assert.match(await on(), /make dinner|pick a recipe|order the groceries|summer job|resume|internship/);
  ok('tab and the arrow keys get you to every leaf');
  const ring = await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  assert.equal(ring, 'solid', 'you can see where you are');
  await p.locator('.leaf').first().focus();
  await press('Enter');
  await p.locator('.card').waitFor();
  assert.match(await on(), /start/);
  await press('Escape');
  await w(250);
  assert.match(await on(), /^leaf/);
  assert.equal(await p.locator('.card').count(), 0);
  ok("enter opens a leaf with start ready, escape closes it, and you're back on the leaf");
  await press('Enter');
  await w(200);
  await press('Enter');
  await until(async () => (await tree(p)).now, 'the leaf to start');
  await p.bringToFront();
  await says(p, /take a break/);
  await tabTo(/stop for now/);
  await press('Enter');
  await says(p, /^next is /);
  assert((await tabs()).length > 5);
  await p.click('#say >> text=start');
  await until(async () => (await tree(p)).now, 'the one over the tree to start');
  ok('start and stop for now work with enter, and so does the start over the tree');
  assert.deepEqual(errs, []);
  await close();
}

// ---- for people who don't want things to move ----
async function calmly() {
  const { p, store, errs, close } = await installed(9124, { before: p => p.emulateMedia({ reducedMotion: 'reduce' }) });
  await store.set({ toured: true, panel: false });
  await w(300);
  const places = () => p.evaluate(() => [...document.querySelectorAll('.slip, .leaf')].map(e => e.style.transform).join());
  let was = await places();
  await w(250);
  assert.equal(await places(), was);
  ok('the pile just lies there');
  await sorted(p);
  await w(150);
  was = await places();
  await w(400);
  assert.equal(await places(), was, 'nothing moves after the sort');
  assert.equal(await p.locator('.leaf').count(), 6);
  assert.equal(await p.locator('.slip').count(), 0);
  ok('the whole first run works without anything moving');
  await p.locator('.leaf').first().click();
  await p.click('.card [data-first]');
  await p.bringToFront();
  await p.click('.btn.ink');
  await until(async () => (await tree(p)).nodes.some(n => n.done), 'done');
  assert.equal(await p.locator('.ball').count(), 0);
  ok('done too');
  assert.deepEqual(errs, []);
  await close();
}

// ---- a tree that comes from somewhere else, like a chatbot somebody asked on their own ----
async function outside() {
  const r = await installed(9128);
  const { p, tabs, store, errs, close } = r;
  await store.set({ agreed: 2, ai: 'claude', toured: true });
  await p.goto(p.url().replace('?hi', '?open'));
  await says(p, /you have \d+ tabs open/);
  await until(async () => await p.locator('.slip').count() >= TABS.length, 'the pile');
  const other = await r.page('settings.html');   // it's in front now, and nobody sees the tree
  const ask = (type, more) => other.evaluate(([type, more]) => chrome.runtime.sendMessage({ type, ...more }), [type, more]);
  const id = async words => (await tabs()).find(t => words.test(t.title)).id;

  await ask('sift', { branches: [
    { name: 'math homework', leaves: [{ do: 'submit homework 5', tabs: [await id(/Homework 5/)] }] },
    { name: 'summer job', leaves: [{ do: 'update my resume', tabs: [await id(/Resume/)] }] },
  ], later: [await id(/Capybara/)] });
  await w(900);
  assert((await p.locator('.slip').count()) >= TABS.length, 'it waits until somebody is looking');
  await p.bringToFront();
  await says(p, /here they go/);
  await p.locator('.result').waitFor({ timeout: 12000 });
  assert.equal(await p.locator('.leaf').count(), 2);
  assert.equal(await p.locator('.slip').count(), 0, 'the pile is gone');
  ok('a tree from somewhere else: the tabs on the ground fly onto it, when you come back to the page');

  const leaf = (await tree(p)).nodes.find(n => n.name === 'update my resume');
  await ask('rename', { id: leaf.id, name: 'send my resume' });
  await p.locator('.leaf', { hasText: 'send my resume' }).waitFor();
  await ask('remove', { id: leaf.in });
  await until(async () => await p.locator('.leaf').count() === 1, 'the branch to go');
  ok('changes from somewhere else show up too');
  await ask('siftUndo');
  await says(p, /you have \d+ tabs open/);
  await until(async () => await p.locator('.slip').count() >= TABS.length, 'the pile to be back');
  assert.equal(await p.locator('.leaf').count(), 0);
  ok('and when it gets undone somewhere else, the tabs are back on the ground');
  assert.deepEqual(errs, []);
  await close();
}

// ---- when it goes wrong, and the other ways in ----
async function wrong() {
  const { p, base, store, errs, close } = await installed(9125, { fail: 1 });
  await store.set({ toured: true });
  await p.click('.btn.main');
  await p.locator('[data-ai=chrome]').click();
  await says(p, /that didn't work/);
  assert.match(await p.innerText('#say'), /stopped halfway/);
  assert.equal((await tree(p)).nodes.length, 0, 'it never sorts in some other way');
  assert.deepEqual(await p.locator('#say .acts button').allInnerTexts(), ['try again', 'use another ai']);
  await p.locator('#say button', { hasText: 'try again' }).click();
  await p.locator('.result').waitFor({ timeout: 20000 });
  ok('when the ai fails it says so, and trying again works');
  await p.goto(base + 'newtab.html?open&ai');
  await p.locator('.choice').first().waitFor();
  assert(!/invite|code/i.test(await p.innerText('#say')));
  await p.click('[data-ai=claude]');
  await says(p, /connect claude to sift/);
  assert.equal(await p.locator('#say input').count(), 0);
  await p.click('text=pick another ai');
  await p.locator('.choice').first().waitFor();
  ok('?ai asks which ai, and connecting one asks for nothing else');
  const tour = async () => {
    await p.goto(base + 'newtab.html?open&tour');
    await p.locator('.tip', { hasText: '1 of 3' }).waitFor();
    await w(300);
  };
  const gone = () => until(async () => !await p.locator('.tip').count(), 'the hint to go');
  await tour();
  await p.click('.tip >> text=skip');
  await gone();
  await tour();
  await p.locator('.leaf').nth(3).click();
  await gone();
  assert.equal(await p.locator('.card').count(), 1);
  ok('?tour shows them around again. skip ends it, and so does pressing something yourself');
  await p.goto(base + 'newtab.html');
  await p.locator('#q').waitFor();
  await p.evaluate(() => {
    window.went = [];
    chrome.tabs.update = async (id, to) => { went.push(to.url); };
    chrome.search.query = async x => { went.push(`search: ${x.text}`); };
  });
  const goes = {   // what somebody types -> where it goes
    'what is an eigenvector': 'search: what is an eigenvector',
    'news.example.com': 'http://news.example.com',
    'khanacademy.org/math': 'http://khanacademy.org/math',
    'https://a.test/b?c': 'https://a.test/b?c',
    'localhost:3000': 'http://localhost:3000',
    'node.js': 'search: node.js',
  };
  for (const typed of Object.keys(goes)) {
    await p.fill('#q', typed);
    await p.keyboard.press('Enter');
    await w(40);
  }
  assert.deepEqual(await p.evaluate(() => went), Object.values(goes));
  ok('the search box searches, and opens an address');
  assert.deepEqual(errs, []);
  await close();
}

const parts = { few, first, day, keys, still: calmly, outside, wrong };
for (const [name, run] of Object.entries(parts)) if (!only || only === name) {
  console.log(`-- ${name}`);
  await run();
}
process.exit(0);
