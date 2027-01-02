// The popup, the side panel, the block page and the settings, in a real chrome with the real background.
// xvfb-run -a -s "-screen 0 1400x1000x24" node tests/small.e2e.mjs [names of the tests to run]
// SIFT=/some/folder tries a copy of the extension, so nobody can change a file halfway through
import assert from 'node:assert/strict';
import { rig, w } from './rig.mjs';

const only = process.argv.slice(2), tests = [], test = (name, f) => tests.push([name, f]);
const r = await rig({ port: 9130, ...(process.env.SIFT && { ext: process.env.SIFT }) });
const home = await r.page('manifest.json');   // a page of sift's with nothing on it, to ask things from

// ---- asking the real background ----
const ask = (type, more = {}) => home.evaluate(m => chrome.runtime.sendMessage(m), { type, ...more });
const tree = () => home.evaluate(async () => (await import('/store.js')).getTree());
const local = k => home.evaluate(async k => (await chrome.storage.local.get(k))[k], k);
const visit = (url, more = {}) => home.evaluate(async o => (await chrome.tabs.create(o)).id, { url: 'https://' + url, active: false, ...more });
const inFront = () => home.evaluate(async () => (await chrome.tabs.query({ active: true, currentWindow: true }))[0]?.url || '');
const tabsOf = url => home.evaluate(async url => (await chrome.tabs.query({})).filter(t => (t.url || t.pendingUrl).includes(url)).length, url);
const idOf = async name => (await tree()).nodes.find(n => n.name === name).id;
const nowOn = async () => { const t = await tree(); return t.nodes.find(n => n.id === t.now)?.name || ''; };

async function until(f, what, ms = 8000) {
  const end = Date.now() + ms;
  for (;;) {
    if (await f()) return;
    if (Date.now() > end) assert.fail(what);
    await w(60);
  }
}
// back to an empty chrome. the background still writes down which tabs closed, so it gets to finish that before everything is cleared
async function clean(has = { agreed: 2, hey: true, ai: 'chrome', toured: true }) {
  await home.evaluate(async () => {
    const me = await chrome.tabs.getCurrent();
    await chrome.tabs.update(me.id, { active: true });
    await chrome.tabs.remove((await chrome.tabs.query({})).filter(t => t.id !== me.id).map(t => t.id)).catch(() => {});
  });
  await w(250);
  await ask('undo');   // it waits for its turn, after everything that's still going on
  await home.evaluate(async has => {
    await chrome.storage.local.clear();
    await chrome.storage.session.clear();
    await chrome.storage.session.set({ awake: true });
    await chrome.storage.local.set(has);
  }, has);
  await w(150);
}
const KHAN = 'www.khanacademy.org/math/linear-algebra/eigen', CANVAS = 'canvas.school.edu/courses/257/assignments/5';
const RICE = 'www.allrecipes.com/recipe/79543/fried-rice', INSTAGRAM = 'www.instagram.com/';
async function sifted() {
  const khan = await visit(KHAN), canvas = await visit(CANVAS), rice = await visit(RICE);
  await until(() => home.evaluate(async () => (await chrome.tabs.query({ status: 'complete' })).length > 3), 'the pages load');
  await ask('sift', { branches: [
    { name: 'math homework', leaves: [{ do: 'finish the eigenvectors module', tabs: [khan] }, { do: 'submit homework 5', tabs: [canvas] }] },
    { name: 'make dinner', leaves: [{ do: 'pick a recipe', tabs: [rice] }] },
  ] });
}

// ---- looking at a page the way a person does ----
const words = p => p.evaluate(() => document.body.innerText.toLowerCase().replace(/\s+/g, ' ').trim());
async function says(p, text) {
  let said = '';
  const look = async () => { said = await words(p).catch(() => said); return said.includes(text); };   // a page that's just being opened can't be asked yet
  await until(look, '').catch(() => assert.fail(`it never says "${text}". it says: ${said}`));
}
const press = (p, name) => p.getByRole('button', { name, exact: true }).click({ timeout: 5000 });
const buttons = p => p.evaluate(() => [...document.querySelectorAll('main button')].map(b => b.textContent));
async function holdPage() {
  const find = () => r.c.pages().find(p => p.url().endsWith('/hold.html'));
  await until(find, 'the block page shows up');
  return find();
}

test('popup', async () => {
  await clean({ hey: true });
  let p = await r.page('popup.html');
  await says(p, "sift sorts your open tabs by what you're working on.");
  assert.deepEqual(await buttons(p), ['set it up']);
  await press(p, 'set it up');
  await until(async () => await tabsOf('newtab.html') === 1, 'set it up opens sift');

  await clean();
  await visit(KHAN); await visit(CANVAS); await visit(RICE);
  p = await r.page('popup.html');
  await says(p, "3 tabs aren't on your tree");
  assert.deepEqual(await buttons(p), ['sort my tabs', 'open my tree']);

  await clean();
  await sifted();
  p = await r.page('popup.html');
  await says(p, 'your tabs are sorted. next is finish the eigenvectors module');
  assert.deepEqual(await buttons(p), ['start', 'open my tree']);
  await press(p, 'start');
  await until(async () => await nowOn() === 'finish the eigenvectors module', 'start works from here too');
  await until(async () => p.isClosed(), 'and then the popup is gone');
  p = await r.page('popup.html');
  await says(p, 'finish the eigenvectors module khanacademy.org done, close the tab take a break');
  await p.bringToFront();
  await press(p, 'take a break');
  assert.deepEqual(await buttons(p), ['done, close the tab', '5 min', '10 min', '15 min']);
  await p.keyboard.press('Escape');
  assert.deepEqual(await buttons(p), ['done, close the tab', 'take a break'], 'escape goes back');
  await press(p, 'take a break');
  await press(p, 'take a 10 minute break');
  await says(p, 'back to math homework now');
  assert.match(await p.locator('.time').textContent(), /^(10:00|9:5\d)$/);
  await press(p, 'back to math homework now');
  await until(async () => !(await tree()).brk, 'the break is over');
});

test('panel', async () => {
  await clean();
  await sifted();
  const p = await r.page('sidepanel.html');
  await says(p, 'math homework finish the eigenvectors module this leaf is next.');
  await press(p, 'start');
  await until(async () => await nowOn() === 'finish the eigenvectors module', 'it starts');
  await until(async () => (await inFront()).includes('khanacademy'), 'its tab is in front');
  await says(p, 'eigenvalues and eigenvectors | khan academy done, close the tab take a break stop for now');
  assert.equal(await p.getByRole('button', { name: 'stop for now' }).getAttribute('title'), "its tabs stay open");
  await p.bringToFront();
  await p.locator('.tab').first().click();
  await until(async () => (await inFront()).includes('khanacademy'), 'pressing a tab goes to it');

  await p.bringToFront();
  await press(p, 'take a break');
  await press(p, 'take a 5 minute break');
  await says(p, 'your break ends in');
  await press(p, 'back to math homework now');
  await says(p, 'finish the eigenvectors module');

  // the done button says how many tabs it closes, and keeps up
  const video = await visit('www.youtube.com/watch?v=PFDu9oVAE');
  await says(p, 'done, close 2 tabs');
  await home.evaluate(id => chrome.tabs.remove(id), video);
  await says(p, 'done, close the tab');

  await p.bringToFront();
  await press(p, 'done, close the tab');
  await says(p, 'done: finish the eigenvectors module undo math homework submit homework 5');
  assert.equal(await nowOn(), 'submit homework 5', 'the next one in the branch starts by itself');
  await p.bringToFront();
  await press(p, 'undo');
  await until(async () => await nowOn() === 'finish the eigenvectors module' && await tabsOf('khanacademy') === 1, 'undo opens its tab again, and you are back on it');
  assert(!/done:/.test(await p.innerText('body')));
  await p.bringToFront();
  await press(p, 'done, close the tab');
  await says(p, 'done: finish the eigenvectors module undo math homework submit homework 5');
  await p.bringToFront();
  await press(p, 'stop for now');
  await says(p, 'this leaf is next.');
  assert.equal(await nowOn(), '');
  assert.equal(await tabsOf('canvas.school.edu'), 1, 'its tab stays open');

  // a leaf whose tab is closed has nothing to close
  await ask('start', { id: await idOf('submit homework 5') });
  await home.evaluate(async () => {
    const [tab] = (await chrome.tabs.query({})).filter(t => t.url.includes('canvas.school.edu'));
    await chrome.tabs.remove(tab.id);
  });
  await until(async () => (await buttons(p)).includes('done'), 'just done, without a tab');
});

// an empty tree looks like everything is gone, unless it says where the last one went
test('new tree', async () => {
  await clean();
  const p = await r.page('sidepanel.html');
  await says(p, 'your tree is empty.');
  await sifted();
  await says(p, 'this leaf is next.');
  for (const leaf of ['finish the eigenvectors module', 'submit homework 5', 'pick a recipe']) await ask('done', { id: await idOf(leaf) });
  await says(p, 'every leaf on your tree is done.');
  await ask('plant');
  await says(p, "ready for a new tree. the last one is in your forest. open the tabs you need, and i'll put them on a new one.");
  assert.deepEqual(await buttons(p), [], "there's nothing to sort yet, so there's no button for it");
  const READY = "ready for a new tree. the last one is in your forest. i'll put the tabs you have open on a new one. sort my tabs";
  await visit(KHAN);
  await says(p, READY);
  await says(await r.page('popup.html'), READY);
});

test('hold', async () => {
  await clean();
  await sifted();
  await ask('start', { id: await idOf('finish the eigenvectors module') });
  await visit(INSTAGRAM, { active: true });
  let p = await holdPage();
  await says(p, "instagram can wait. you're still on finish the eigenvectors module. back to it take a break i need instagram for this");
  await p.keyboard.press('Enter');
  await until(async () => (await inFront()).includes('khanacademy'), 'enter goes back to the leaf');
  await until(async () => await tabsOf('hold.html') === 0, 'and the block page closes');

  await visit(INSTAGRAM, { active: true });
  p = await holdPage();
  await press(p, 'take a break');
  await press(p, 'take a 5 minute break');
  await until(async () => (await inFront()).includes('instagram'), 'a break opens what they wanted');
  assert((await tree()).brk, "it's a real break");

  // the five minutes, a lot faster
  await home.evaluate(async () => {
    const { editTree } = await import('/store.js');
    await editTree(t => ({ ...t, brk: { until: Date.now() - 1 } }));
    await chrome.alarms.create('break', { when: Date.now() });
  });
  p = await holdPage();
  await says(p, 'your break is over. you were on finish the eigenvectors module. back to it 5 more minutes i need instagram for this');
  await press(p, '5 more minutes');
  await until(async () => (await inFront()).includes('instagram'), 'five more minutes');
  await ask('breakEnd');

  await visit(INSTAGRAM, { active: true });
  p = await holdPage();
  await press(p, 'i need instagram for this');
  await until(async () => (await inFront()).includes('instagram'), 'they need it');
  await w(600);
  assert((await inFront()).includes('instagram'), 'and it stays open');
});

test('settings', async () => {
  await clean();
  await sifted();
  const p = await r.page('settings.html'), on = name => p.getByRole('switch', { name });
  await says(p, "chrome's own ai");

  // on and off
  const SWITCHES = [
    ['show my tree on every new tab', 'newtab'],
    ["show the side panel while i'm working on a leaf", 'panel'],
    ['close copies of the same tab when it sorts', 'closeCopies'],
  ];
  for (const [name, key] of SWITCHES) {
    assert(await on(name).isChecked(), `${name} starts on`);
    await on(name).click();
    await until(async () => await local(key) === false, `${key} is off`);
    await on(name).click();
    await until(async () => await local(key) === true, `${key} is on again`);
  }

  // breaks
  const second = p.getByLabel('second break, in minutes');
  await second.fill('25'); await second.blur();
  await until(async () => String(await local('breaks')) === '5,25,15', 'the breaks are saved');
  await second.fill('900'); await second.blur();
  await until(async () => String(await local('breaks')) === '5,60,15', 'an hour is the most');

  // sites
  await press(p, 'take instagram off the list');
  await says(p, 'instagram stays open from now on.');
  await ask('start', { id: await idOf('finish the eigenvectors module') });
  await visit(INSTAGRAM, { active: true });
  await w(700);
  assert((await inFront()).includes('instagram'), 'it really stays open');
  await p.bringToFront();
  await press(p, 'put it back');
  await says(p, 'instagram waits again.');
  const box = p.getByLabel('add a site');
  await box.fill('cats'); await box.press('Enter');
  await says(p, "that isn't a website.");
  await box.fill('https://news.example.com/'); await box.press('Enter');
  await says(p, 'news.example.com waits too from now on.');
  await box.fill('reddit'); await box.press('Enter');
  await says(p, 'reddit is on the list already.');
  await visit('news.example.com/', { active: true });
  const held = await holdPage();
  await says(held, 'news.example.com can wait.');
  await ask('back');

  // a key
  await p.bringToFront();
  const key = p.getByLabel('or paste a claude api key');
  await key.fill('hello'); await key.press('Enter');
  await says(p, "that doesn't look like a claude api key.");
  await key.fill('sk-ant-test-123'); await key.press('Enter');
  await says(p, 'claude, with your api key');
  assert(!JSON.stringify(await local('apiKey')).includes('sk-ant'), 'the key is encrypted');
  assert.equal(await local('ai'), 'key');
  await press(p, 'take the key out');
  await says(p, "you haven't picked one yet.");
  assert.equal(await local('apiKey'), undefined);

  // forget everything
  await press(p, 'forget everything');
  await says(p, 'are you sure?');
  await press(p, 'no, keep it');
  assert((await tree()).nodes.length, 'nothing is gone yet');
  await press(p, 'forget everything');
  await press(p, 'yes, forget everything');
  await says(p, "sift doesn't remember anything now.");
  assert.equal((await tree()).nodes.length, 0);
  assert.equal(await local('agreed'), undefined);
});

// In the chrome web store version people can say no to sift looking inside their tabs. This copy always may, so that part is made up here
test('blind', async () => {
  await r.c.addInitScript(() => {
    if (location.search !== '?blind') return;
    const send = chrome.runtime.sendMessage.bind(chrome.runtime);
    let may = false;
    chrome.runtime.sendMessage = async m => ({ ...await send(m), ...(m.type === 'done' && { closed: 0, blind: 2 }) });
    chrome.permissions.contains = async () => may;
    chrome.permissions.request = async () => { may = true; return true; };
  });
  const STAYED = "2 tabs stayed open. i'm not allowed to look inside your tabs, so i can't tell if you typed something. let it look";
  for (const file of ['sidepanel.html?blind', 'popup.html?blind']) {
    await clean();
    await sifted();
    await ask('start', { id: await idOf('finish the eigenvectors module') });
    const p = await r.page(file);
    await press(p, 'done, close the tab');
    await says(p, STAYED);
    await says(p, 'submit homework 5');
    await press(p, 'let it look');
    await says(p, 'next time i can check that first.');
  }
  const p = await r.page('settings.html?blind');
  await press(p, 'let sift read your pages');
  await until(async () => !await p.getByRole('button', { name: 'let sift read your pages' }).isVisible(), 'the row goes away');
  const normal = await r.page('settings.html');
  assert(!await normal.getByRole('button', { name: 'let sift read your pages' }).isVisible(), 'nobody sees it when sift may look already');
});

// nothing is cut off or wider than the window, and nothing small is too small to press
test('fits', async () => {
  const LONG = 'finish the linear algebra module about eigenvalues, eigenvectors and diagonalization, and then do the practice quiz';
  await clean();
  const khan = await visit(KHAN);
  await until(() => home.evaluate(async id => (await chrome.tabs.get(id)).status === 'complete', khan), 'the page loads');
  await ask('sift', { branches: [{ name: 'math homework for linear algebra, section 257', leaves: [{ do: LONG, tabs: [khan] }] }] });
  await ask('start', { id: await idOf(LONG) });
  for (const [file, widths] of [['popup.html', [300]], ['sidepanel.html', [320, 480]], ['settings.html', [360, 1600]], ['hold.html', [360, 1600]]]) {
    const p = await r.page(file);
    for (const width of widths) {
      await p.setViewportSize({ width, height: 800 });
      await w(120);
      const wrong = await p.evaluate(() => {
        const out = document.documentElement.scrollWidth > innerWidth ? [`scrolls sideways, ${document.documentElement.scrollWidth}`] : [];
        for (const e of document.querySelectorAll('button, a, input')) {
          const box = e.getBoundingClientRect();
          if (!box.width) continue;
          const tooSmall = box.height < 24, cutOff = box.left < 0 || box.right > innerWidth + 1;
          if (tooSmall || cutOff) out.push(`${e.textContent || e.id}: ${Math.round(box.left)} to ${Math.round(box.right)}, ${Math.round(box.height)} high`);
          if (!(e.textContent.trim() || e.getAttribute('aria-label') || e.labels?.length)) out.push(`${e.id} has no name`);
        }
        return out;
      });
      assert.deepEqual(wrong, [], `${file} at ${width}`);
    }
    await p.close();
  }
});

let bad = 0;
for (const [name, run] of tests) {
  if (only.length && !only.includes(name)) continue;
  const start = Date.now();
  try {
    await run();
    console.log(`ok   ${name}, ${((Date.now() - start) / 1000).toFixed(1)}s`);
  } catch (e) {
    bad++;
    console.log(`bad  ${name}: ${e.message}`);
    const t = await tree().catch(() => null);
    const nodes = t?.nodes.map(n => [n.id.slice(0, 8), n.name, !!n.done, (n.tabs || []).map(x => x.id)]);
    if (t) console.log('     the tree then:', JSON.stringify({ now: t.now, brk: t.brk, nodes }));
  }
}
const errs = r.errs.filter(e => !/favicon|Failed to load resource/.test(e));
if (errs.length) { bad++; console.log('errors on the pages:', errs); }
await r.close();
process.exit(bad ? 1 : 0);
