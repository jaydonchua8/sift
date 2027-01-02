// Every sort, the first one and all the ones after it: the tabs lie on the ground as a pile, an ai looks at them, and then they fly up
// into the tree. With a chatbot the thinking happens in its own window, and the tree changes here by itself.
import { BOTS, openBot, SORT, TALK } from './link.js';
import { looseTabs, sortTabs } from './sift.js';
import { title, line, main, quiet, acts } from './talk.js';
import { tell } from './small.js';
import { begin } from './flow.js';
import { choose, connect, hello } from './hi.js';
import { still, wait } from './move.js';
import { isWeb, mayLook, pageKey } from './tabs.js';
import * as T from './tree.js';

const EARLY = 330;        // a tab takes off this long before its twig is done growing. it's in the air for longer, so it never gets there first
const PATIENCE = 60000;   // after this long without an answer from a chatbot, it says what could be wrong
const pause = ms => wait(still ? 0 : ms);

// everything that would be sorted, copies too, in the order it's open. never this page itself
export async function openTabs({ me }) {
  const { tabs, copies } = await looseTabs();
  const ids = new Set([...tabs.map(t => t.id), ...copies]);
  const open = (await chrome.tabs.query({})).filter(t => ids.has(t.id) && t.id !== me.id);
  open.sort((a, b) => a.windowId - b.windowId || a.index - b.index);
  return open.map(t => ({ id: t.id, title: t.title || 'new tab', url: t.url || t.pendingUrl || '' }));
}
// puts what's open on the ground, or only what changed when it lies there already. calm: it's just there, instead of falling in
let asking = 0;
export async function bringPile(page, calm = false) {
  const mine = ++asking;
  const list = await openTabs(page);
  if (mine === asking) await page.pile.lay(list, calm);
}

export async function sift(page) {
  const { ok, ai, linked } = page.state;
  if (!page.big) await page.words.hush();   // the words go before the page changes around them
  if (!ok) return hello(page);
  if (!ai) return choose(page);
  const { tabs, copies } = await looseTabs();
  if (!tabs.length && !copies.length) return page.home('there is nothing new to sort.');
  if (!tabs.length) return onlyCopies(page, copies);
  if (Object.hasOwn(BOTS, ai)) return linked ? ask(page, ai) : connect(page, ai);
  return think(page, ai, new Set(copies));
}
// nothing in here needs an ai
async function onlyCopies(page, copies) {
  const me = begin(page, 'hi');
  await bringPile(page);
  if (me.on()) putOnTree(page, me, { branches: [], later: [], copies });
}

// While somebody is over at the chatbot, this page waits for the tree. It's a new tab behind other tabs then, and nobody should close it for being empty.
// asking: what to do there, for the side panel and the popup to say
export async function keepPage({ me }, asking) {
  await chrome.storage.session.set({ waiting: me.id, ...(asking && { asking }) });
  return () => chrome.storage.session.remove(['waiting', 'asking']);
}

// ---- a chatbot sorts them in its own window. the words are in its box already ----
// same: they just connected it, so this goes on in the tab it's in
export async function ask(page, bot, words = SORT, same = false) {
  const me = begin(page, 'hi');
  const before = page.tree;
  const { fills, ask: address } = BOTS[bot];
  const open = same => openBot(address(words), same);
  const head = words === TALK ? `tell ${bot} what you're working on.` : fills ? `press send in ${bot}.` : `paste into ${bot} and press send.`;
  const first = `${fills ? '' : 'the words are copied already. '}if ${bot} asks to use sift, press allow. `;
  const letGo = await keepPage(page, { head, line: `${first}your tree shows up by itself.` });
  if (!fills) await navigator.clipboard.writeText(words).catch(() => {});
  if (!me.on()) return letGo();

  const then = line(`${first}your tree shows up here by itself.`);
  page.words.say(
    `ask ${bot}`,
    title(head),
    then,
    acts(quiet(`open ${bot} again`, () => open(true)), quiet('use another ai', () => choose(page))),
  );
  bringPile(page);

  const late = setTimeout(() => {   // the side panel says it too, because they're probably looking at the chatbot
    then.textContent = `nothing yet. check that you pressed send, and if ${bot} asks whether it can use sift, say yes.`;
    chrome.storage.session.set({ asking: { head, line: then.textContent } });
  }, PATIENCE);
  // every sort leaves a way back, so that's how you can tell it happened, also when all of the tabs went in "later"
  let settled = 0;
  const changed = (c, area) => {
    if (area !== 'session' || !c.undo?.newValue) return;
    clearTimeout(settled);
    settled = setTimeout(sorted, 500);   // it can take a few changes in a row before it's all there
  };
  async function sorted() {
    await page.read();
    if (!me.on()) return;
    await comeBack(page);
    if (me.on()) boom(page, { before });
  }
  chrome.storage.onChanged.addListener(changed);
  me.after(() => {
    clearTimeout(late);
    clearTimeout(settled);
    chrome.storage.onChanged.removeListener(changed);
    letGo();
  });
  open(same);
}
// they're still looking at the chatbot, so this tab comes to the front
async function comeBack({ me }) {
  await chrome.tabs.update(me.id, { active: true }).catch(() => {});
  await chrome.windows.update(me.windowId, { focused: true }).catch(() => {});
  await pause(350);
}

// ---- chrome's own ai or a key: it happens right here, and you can watch it look at every tab ----
// copies: their ids. the ai doesn't have to look at those
async function think(page, ai, copies) {
  const me = begin(page, 'hi');
  await bringPile(page);
  if (!me.on()) return;
  const head = title('reading your tabs.');
  page.words.say(
    'thinking',
    head,
    line(ai === 'chrome' ? 'this can take a few minutes the first time, and it all happens on your computer.' : 'claude is working out what each one is for.'),
    acts(quiet('stop', () => page.home())),
  );
  const halt = new AbortController();
  const seen = watchIt(page, head, copies);
  me.after(() => {
    halt.abort();
    seen.stop();
  });
  const say = progress => { if (me.on()) seen.upTo(progress); };
  const plan = await sortTabs({ ai, signal: halt.signal, say }).catch(e => ({ error: e.message }));
  if (!me.on()) return;
  if (plan.error) return wrong(page, plan.error);
  if (!plan.tabs.length && !plan.copies.length) return page.home('there is nothing new to sort.');   // they closed them meanwhile
  putOnTree(page, me, plan);
}
// one tab after the other gets looked at, also when the answer comes in bursts. the copies go first, because sift knows those already
function watchIt(page, head, copies) {
  const isCopy = i => copies.has(page.pile.cards[i].tab.id);
  const all = page.pile.cards.map((_, i) => i);
  const order = [...all.filter(isCopy), ...all.filter(i => !isCopy(i))];
  let at = 0;
  const fidget = setInterval(() => {   // nothing came back yet. a tab moves now and then, so it doesn't look stuck
    if (!at) page.pile.wiggle(Math.floor(Math.random() * page.pile.cards.length));
  }, 700);
  head.setAttribute('aria-live', 'off');
  return {
    upTo({ done }) {
      if (!done) return;
      const now = Math.min(done + copies.size, page.pile.total);
      head.textContent = `looking at tab ${now} of ${page.pile.total}.`;
      for (; at < now; at++) {
        const spot = page.pile.look(order[at]);
        if (spot) page.face.at(spot.x, spot.y);
      }
    },
    stop() {
      clearInterval(fidget);
      page.face.free();
    },
  };
}
// the plan goes to the background, and the real tabs start folding into their groups at the same moment as the ones on the page
async function putOnTree(page, me, plan) {
  const before = page.tree;
  const grew = treeChanged();
  const put = tell('sift', { branches: plan.branches, later: plan.later, copies: plan.copies, windowId: page.me.windowId });
  page.pile.lift();
  const first = await Promise.race([put, grew]);
  if (!me.on()) return;
  if (first?.error) return wrong(page, first.error);
  await page.read();
  if (me.on()) boom(page, { before, plan, put });
}
const treeChanged = () => new Promise(done => {
  const changed = (c, area) => {
    if (area !== 'local' || !c.tree) return;
    chrome.storage.onChanged.removeListener(changed);
    done();
  };
  chrome.storage.onChanged.addListener(changed);
});
// it says what went wrong and what they can do. it never sorts in some other way instead
function wrong(page, why) {
  begin(page, 'hi');
  page.pile.rest();
  page.words.say(
    `wrong ${why}`,
    title("that didn't work."),
    line(why),
    acts(main('try again', () => sift(page)), quiet('use another ai', () => choose(page))),
  );
}

// ---- boom ----
// page.tree has the new leaves on it already. they're just not there to see until their tab lands.
// before: the tree as it was. plan: what the ai said, if it was asked here. put: the answer from the background, once the real tabs are in place
export async function boom(page, { before, plan, put }) {
  const me = begin(page, 'boom');
  const pileSize = page.pile.total;
  try {
    const saw = await fly(page, me, { before, plan });
    const { copies = saw.copies, empty = saw.empty, typed = 0, blind = 0, error } = await put || {};
    await page.read();
    if (me.on()) page.sorted({ tabs: pileSize, branches: saw.branches, more: before.nodes.length > 0, closed: copies, empty, typed, blind, error });
  } catch (e) {   // the tree is fine, it's only the flying that went wrong
    console.warn('sift:', e);
    if (me.on()) page.home();
  }
}
// gives back how many branches got something, and how many copies and empty tabs went in the can. what really closed is what the background
// says, but a chatbot's sort was over before we got here, so then this is all we know
async function fly(page, me, { before, plan }) {
  const { tree, state, pile, yard, ground } = page;
  const fresh = new Set(tree.nodes.filter(n => !T.node(before, n.id)).map(n => n.id));
  const { leaf, later, copies } = await deal(page, plan);
  const mine = T.branches(tree).filter(b => T.kids(tree, b.id).some(l => leaf.has(l.id)));
  const saw = { branches: mine.length, copies: copies.length, empty: copies.filter(c => !isWeb(c.tab.url)).length };
  if (!me.on()) return saw;

  page.words.say('boom', title('here they go.'));
  page.face.free();
  yard.set(tree, { expect: [...fresh] });
  ground.pack(page.packed);
  ground.show({ can: true, later: later.length > 0 || state.later.length > 0 });
  pile.lift();
  await pause(420);

  const landed = copies.map(async (c, i) => {
    await pause(i * 80);
    await pile.toCan(c, ground.can);
  });
  landed.push(...toLater(page, later));
  await pause(260);
  yard.growTrunk();
  const gap = Math.min(620, 2000 / Math.max(1, mine.length));
  landed.push(...mine.map(async (branch, i) => {
    await pause(i * gap);
    await fillBranch(page, branch, leaf, fresh);
  }));
  await Promise.all(landed);
  yard.full();
  return saw;
}

// where every tab of the pile is going. leaf: leaf id -> its tabs
async function deal({ tree, state, pile }, plan) {
  const home = new Map();   // the id of a tab -> the leaf it's on, and the same for its page
  for (const l of T.steps(tree)) for (const t of l.tabs || []) {
    if (t.id) home.set(t.id, l.id);
    if (!home.has(pageKey(t.url))) home.set(pageKey(t.url), l.id);
  }
  const open = new Set((await chrome.tabs.query({})).map(t => t.id));
  const aside = new Set([...plan?.later || [], ...state.later.map(t => t.id)]);
  const twice = new Set(plan?.copies);
  const closes = async ({ id, url }) => {
    if (!twice.has(id)) return !open.has(id);
    return !isWeb(url) || mayLook(url);   // when sift can't look inside, it can't tell if something is typed there. then a copy stays open
  };

  const leaf = new Map();
  const later = [];
  const copies = [];
  const put = (id, card) => leaf.set(id, [...leaf.get(id) || [], card]);
  for (const c of pile.cards) {
    const { id, url } = c.tab;
    const same = home.get(pageKey(url));   // the leaf that has the same page
    if (home.has(id)) put(home.get(id), c);
    else if (await closes(c.tab)) copies.push(c);
    else if (same && !aside.has(id)) put(same, c);
    else later.push(c);
  }
  return { leaf, later, copies };
}
// they land on the pile for later one after the other, next to what was there already
function toLater({ state, pile, ground }, cards) {
  const had = state.later.filter(t => !cards.some(c => c.tab.id === t.id));
  const all = had.length + cards.length;
  let landed = 0;
  const show = () => ground.later([...had, ...cards.slice(0, landed).map(c => c.tab)], all);
  show();
  return cards.map(async (c, i) => {
    await pause(160 + i * 65);
    await pile.toPile(c, ground.spot(had.length + i, all), () => { landed++; show(); });
  });
}
// one branch grows from the trunk, and its tabs land on the twigs as they come out. the low ones first, the way wood grows.
// coming: leaf id -> its tabs. fresh: the branches and leaves that weren't there before
async function fillBranch({ yard, pile, tree }, branch, coming, fresh) {
  const leaves = T.kids(tree, branch.id).filter(l => coming.has(l.id)).reverse();
  const isNew = fresh.has(branch.id);
  const ready = isNew ? yard.growBranch(branch.id, 850 + leaves.length * 50) : {};
  const fill = async (l, i) => {
    const old = !fresh.has(l.id);   // a leaf that was there already just gets another tab
    await pause(isNew ? Math.max(0, ready[l.id] - EARLY) : i * 120);
    if (!isNew && !old) yard.growTwig(l.id);
    await Promise.all(coming.get(l.id).map(async (c, k) => {
      await pause(k * 90);
      const at = yard.spot(l.id);
      if (!at) return pile.drop(c);   // somebody took it off the tree meanwhile
      return pile.toLeaf(c, at, () => (k || old ? yard.shake(l.id) : yard.land(l.id)));
    }));
  };
  await Promise.all(leaves.map(fill));
}
