// The first time somebody opens sift. One question on every screen: may i read your tabs, and which ai should sort them.
// Their tabs lie on the ground the whole time. The sort itself is in sort.js, and the walk on their own tree is at the end of this file.
import { allow, asks, readsList, SHORT } from './ok.js';
import { BOTS, openBot, SORT, TALK } from './link.js';
import { guide, look as guideLook } from './setup.js';
import { chromeAIStatus, downloadChromeAI } from './ai.js';
import { save } from './vault.js';
import { title, line, small, main, plain, quiet, acts } from './talk.js';
import { el, button, tell, openPanel, wrong as wrongWords } from './small.js';
import { begin } from './flow.js';
import { ask, bringPile, keepPage, openTabs, sift } from './sort.js';
import { makeTip } from './tip.js';
import { out, run, still, wait } from './move.js';
import * as T from './tree.js';

const FEW = 3;   // with fewer tabs than this there isn't much to sort
// for somebody who has nothing open yet and wants to see it work. three things to do, and one that's for later
const EXAMPLES = [
  'https://en.wikipedia.org/wiki/Eigenvalues_and_eigenvectors', 'https://www.khanacademy.org/math/linear-algebra/alternate-bases',
  'https://www.bbcgoodfood.com/recipes/egg-fried-rice', 'https://en.wikibooks.org/wiki/Cookbook:Fried_Rice',
  'https://en.wikivoyage.org/wiki/Tokyo', 'https://en.wikivoyage.org/wiki/Japan', 'https://en.wikipedia.org/wiki/Capybara',
];
const some = n => `${n} tab${n === 1 ? '' : 's'}`;
const pause = ms => wait(still ? 0 : ms);

// ---- hi. nothing is read yet, so the tabs are blank, and they're only counted ----
async function countTabs(page) {
  const all = await chrome.tabs.query({ windowType: 'normal' });
  return all.filter(t => t.id !== page.me.id && !t.pinned && !t.incognito).length;
}
// they did it in another window meanwhile, so there's nothing to ask any more
async function isOver(page, me) {
  await page.read();
  const over = me.on() && page.state.ok && page.tree.nodes.length > 0;
  if (over) page.home();
  return over;
}
export async function hello(page) {
  const { hi } = await chrome.storage.local.get('hi');
  if (hi === 'not now' && !page.asked.has('hi')) return calm(page);
  const me = begin(page, 'hi');
  const next = await asks();
  const draw = async () => {
    const n = await countTabs(page);
    if (await isOver(page, me) || !me.on() || page.isReading) return;
    page.pile.count(n);
    if (n < FEW) tooFew(page, n);
    else enough(page, n, next);
  };
  me.after(page.onTabs(draw));   // they can open some more while they look at it
  await draw();
}
const enough = (page, n, next) => page.words.say(
  `hello ${n}`,
  title("hi, i'm sift."),
  line(`you have ${n} tabs open. i'll sort them by what you're working on, and block sites like instagram while you work.`),
  acts(main('sort my tabs', e => yes(page, e.currentTarget)), quiet('not now', () => notNow(page))),
  reads(page, next),
);
const tooFew = (page, n) => page.words.say(
  `hello ${n}`,
  title("hi, i'm sift."),
  line(`i sort your open tabs by what you're working on, and you ${n ? `only have ${n}` : "don't have any"} open. open ${FEW} or more and i'll sort them.`),
  acts(main('try it with example tabs', e => examples(e.currentTarget)), quiet('not now', () => notNow(page))),
  small(`this opens ${EXAMPLES.length} normal pages, like wikipedia and khan academy.`),
);
// once they're open there's enough to sort, and the page sees that by itself
async function examples(pressed) {
  pressed.disabled = true;
  for (const url of EXAMPLES) await chrome.tabs.create({ url, active: false });
}

// pressing the button is the yes, and chrome only takes it from inside the click
async function yes(page, pressed) {
  const asked = allow();
  const r = pressed.getBoundingClientRect();
  pressed.disabled = true;
  await asked;
  await page.read();
  turnOver(page, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
}
export async function talkFirst(page, bot = 'claude') {
  await allow();
  await page.read();
  connect(page, bot, TALK);
}

// not now: it's a normal new tab with a search box, and nothing has been read
async function notNow(page) {
  await chrome.storage.local.set({ hi: 'not now' });
  calm(page);
}
async function calm(page) {
  const me = begin(page, 'calm');
  const next = await asks();
  const draw = async () => {
    const n = await countTabs(page);
    if (await isOver(page, me) || !me.on() || page.isReading) return;
    page.pile.count(n);
    if (!n) return page.words.say('calm', title('nothing is open yet.'), line('open the tabs you need, and i can sort them for you.'));
    page.words.say(
      `calm ${n}`,
      title(`you have ${some(n)} open.`),
      line("i haven't read any of them. press the button whenever you want them sorted."),
      acts(plain('sort my tabs', e => yes(page, e.currentTarget))),
      reads(page, next),
    );
  };
  me.after(page.onTabs(draw));
  await draw();
}

// what it reads, in one sentence, and under that all of it for who wants to know. next: what chrome is about to ask, if it does
function reads(page, next) {
  const all = readsList();
  const box = el('div', 'unfold', all);
  const more = quiet('see exactly what i read', unfold);
  async function unfold() {
    const open = more.getAttribute('aria-expanded') !== 'true';
    const high = all.offsetHeight + 24;
    more.setAttribute('aria-expanded', open);
    more.textContent = open ? 'hide that' : 'see exactly what i read';
    box.inert = !open;
    page.reading(open);
    await run(420, t => {
      const part = open ? t : 1 - t;
      box.style.height = `${(part * high).toFixed(1)}px`;
      box.style.opacity = part;
    }, out);
  }
  more.setAttribute('aria-expanded', 'false');
  box.inert = true;
  return el('div', 'reads-too', small(SHORT, ' ', more), next && el('p', 'small next', next), box);
}

// the blank tabs turn over, starting next to the button, and they're yours
async function turnOver(page, from) {
  const me = begin(page, 'hi');
  const list = await openTabs(page);
  if (!me.on()) return;
  page.words.say('yours', title(`these are your ${some(list.length)}.`));
  await page.pile.reveal(list, from);
  await pause(450);
  if (!me.on()) return;
  if (page.state.ai) sift(page);
  else choose(page);
}

// ---- which ai ----
const ABOUT = {
  claude: 'it knows you already, and it only gets the titles of your tabs.',
  chatgpt: 'it knows you already, and it only gets the titles of your tabs.',
  gemini: 'the same, but it has to be a personal google account.',
};
const OWN = {
  available: 'no account, and nothing leaves your computer.',
  downloadable: "no account, and nothing leaves your computer. chrome downloads it first, and it's a few gigabytes.",
  downloading: 'no account, and nothing leaves your computer. chrome is downloading it right now.',
  unavailable: "this computer can't run it.",
};
function choice(ai, name, about, work, press) {
  const b = button('choice', '', press);
  b.append(el('b', '', name), el('span', '', about), work && el('small', '', work));
  b.dataset.ai = ai;
  return b;
}
export async function choose(page) {
  const me = begin(page, 'hi');
  const status = await chromeAIStatus();
  if (!me.on()) return;
  const steps = n => `${n} step${n === 1 ? '' : 's'} to connect it, once.`;
  const bots = Object.entries(ABOUT).map(([bot, about]) => choice(bot, bot, about, steps(BOTS[bot].steps.length), () => connect(page, bot)));
  const own = choice('chrome', "chrome's own ai", OWN[status], status === 'available' && 'nothing to connect.', () => ownAI(page, status));
  own.disabled = status === 'unavailable';
  page.words.say(
    'choose',
    title('which ai should sort them?'),
    el('div', 'choices', ...bots, own),
    acts(quiet('i have a claude api key', () => key(page)), quiet(page.state.ai ? 'never mind' : 'not now', () => notYet(page))),
  );
  bringPile(page);
  if (!page.tree.nodes.length) me.after(page.onTabs(() => isOver(page, me)));
}
// back to the normal page. it stays like that in every new tab, and "sort my tabs" asks again
async function notYet(page) {
  if (!page.state.ai) await chrome.storage.local.set({ hi: 'not now' });
  page.home();
}
async function use(page, ai) {
  await tell('setAI', { ai });
  await page.read();
}

// ---- chrome's own ai ----
async function ownAI(page, status) {
  if (status !== 'available') return download(page);   // right away, because chrome only allows that inside the click
  await use(page, 'chrome');
  sift(page);
}
// it's big, so this takes a while. they can leave, and it picks up here again
export async function download(page) {
  const me = begin(page, 'hi');
  const bar = el('progress');
  const much = el('span', '', 'starting');
  const job = downloadChromeAI(at => {
    bar.value = at;
    much.textContent = at >= 1 ? 'unpacking it' : `${Math.floor(at * 100)}%`;
  });
  bar.max = 1;
  bar.setAttribute('aria-label', "how much of chrome's ai is here");
  chrome.storage.local.set({ getting: 'chrome' });
  page.words.say(
    'download',
    title('chrome is getting its ai.'),
    line("it's a few gigabytes, and it only has to happen once. you can keep using chrome, or close this tab and come back to it later."),
    el('div', 'loading', bar, much),
    quiet('use another ai', () => otherAI(page)),
  );
  bringPile(page);

  const came = await job.then(() => true, () => false);
  if (!came) {
    if (me.on()) noDownload(page);
    return;
  }
  await chrome.storage.local.remove('getting');
  if (!me.on()) return;
  await use(page, 'chrome');
  sift(page);
}
function noDownload(page) {
  begin(page, 'hi');
  page.words.say(
    'no download',
    title("that didn't work."),
    line("chrome couldn't get its ai. it needs 22 gb of free space and a pretty fast computer."),
    acts(main('try again', () => download(page)), quiet('use another ai', () => otherAI(page))),
  );
}
function otherAI(page) {
  chrome.storage.local.remove('getting');
  choose(page);
}

// ---- a key ----
function key(page) {
  const me = begin(page, 'hi');
  const box = Object.assign(el('input'), { type: 'password', id: 'key', placeholder: 'sk-ant-...', autocomplete: 'off', spellcheck: false });
  const wrong = wrongWords('');
  wrong.hidden = true;
  async function go() {
    const typed = box.value.trim();
    wrong.hidden = /^sk-ant-/.test(typed);
    if (!wrong.hidden) {
      wrong.textContent = "that doesn't look like a claude api key. they start with sk-ant-.";
      return box.focus();
    }
    await save('apiKey', typed);
    if (!me.on()) return;
    await use(page, 'key');
    sift(page);
  }
  box.onkeydown = e => { if (e.key === 'Enter') go(); };
  page.words.say(
    'key',
    title('paste your key.'),
    line('it stays on this computer, locked. the titles, addresses and first lines of your tabs go straight to anthropic.'),
    el('label', 'field', 'your claude api key', box),
    wrong,
    acts(main('use this key', go), quiet('pick another ai', () => choose(page))),
  );
}

// ---- connecting a chatbot, once. after that, sorting goes straight to it ----
export async function connect(page, bot, words = SORT) {
  const me = begin(page, 'hi');
  const chat = await tell('chatState');
  if (!me.on()) return;
  if (chat.on && chat.used) {
    await use(page, bot);
    return ask(page, bot, words);
  }
  const wrong = wrongWords('');
  const go = main(`connect ${bot}`, press);
  wrong.hidden = true;
  async function press() {
    openPanel(page.me.windowId);   // what to press shows up next to the chatbot's own page. chrome only opens it inside the click
    go.disabled = wrong.hidden = true;
    const r = chat.on ? chat : await tell('chatOn');
    if (!me.on()) return;
    go.disabled = false;
    if (r.error || !r.link) {
      wrong.textContent = r.error || "that didn't work. try again.";
      wrong.hidden = false;
      return;
    }
    await use(page, bot);
    show(page, bot, r.link, words);
  }
  page.words.say(
    `connect ${bot}`,
    title(`connect ${bot} to sift.`),
    line(`you only do this once. i open ${bot} in a new tab and show you what to press.`),
    acts(go, quiet('pick another ai', () => choose(page))),
    wrong,
    small(`${bot} can then see the titles of your tabs and change your tree. it goes through sift's own server, which doesn't keep any of it.`),
  );
  bringPile(page);
}

// what to press in the chatbot, one thing at a time. the side panel shows the same, next to the chatbot's own page
async function show(page, bot, link, words) {
  const me = begin(page, 'hi');
  const url = BOTS[bot].add(link);
  const letGo = await keepPage(page);
  const done = async () => {
    await chrome.storage.session.remove('guide');
    if (me.on()) ask(page, bot, words, true);
  };
  const other = async () => {
    choose(page);
    await chrome.storage.session.remove('guide');
  };
  const watch = (changes, area) => {   // they finished it in the side panel, or went for another ai there
    if (area !== 'session' || !changes.guide) return;
    if (!changes.guide.newValue) done();
    else if (changes.guide.newValue.gone) other();
    else what.step(changes.guide.newValue.step);
  };
  guideLook();
  await navigator.clipboard.writeText(link).catch(() => {});
  const what = guide(bot, { done, again: () => openBot(url, true), other });
  await chrome.storage.session.set({ guide: { bot, url, at: Date.now(), step: 0 } });
  if (!me.on()) return letGo();
  page.words.say(`guide ${bot}`, title(`go to the ${bot} tab.`), what);
  chrome.storage.onChanged.addListener(watch);
  me.after(() => {
    chrome.storage.onChanged.removeListener(watch);
    letGo();
  });
  openBot(url);
}

// ---- a walk on their own tree: three things at most. it's over when they start a leaf, or press anything else ----
// then: runs when it's over
export async function walk(page, then) {
  const first = T.next(page.tree);
  if (!first) return page.home();
  const me = begin(page, 'tree');
  const tip = makeTip();
  const branch = T.branchOf(page.tree, first.id);
  const stops = [
    {
      at: () => page.yard.tag(branch.id),
      words: "this is a branch. it's something you're working on, and it's the same group you see up in your tab strip.",
    },
    {
      at: () => page.yard.leaf(first.id),
      words: "this is a leaf. it's a tab you have open, and what to finish there.",
    },
    {
      before: () => page.openLeaf(first.id),
      at: () => document.querySelector('.card [data-first]'),
      words: 'press start to work on this one. your other tabs fold up, and sites like instagram are blocked until you press done or take a break. a new tab always shows your tree.',
    },
  ];
  me.after(() => {
    tip.remove();
    page.walked();
    chrome.storage.local.set({ toured: true });
  });
  page.yard.see(first.id);

  const end = () => {
    if (!me.on()) return;
    begin(page, 'tree');
    then?.();
  };
  async function go(n) {
    const stop = stops[n];
    if (!me.on()) return;
    if (!stop) return end();
    if (stop.before) {
      stop.before();
      await pause(400);
    }
    const about = stop.at();
    if (!me.on()) return;
    if (!about) return end();
    tip.show(about, stop.words, { n: n + 1, all: stops.length, next: () => go(n + 1), skip: end });
  }
  go(0);
}
