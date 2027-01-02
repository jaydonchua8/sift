// What sift's pages share: making things, asking the background, sites, breaks, and one way of moving.
import { PAGES } from './tabs.js';

export const $ = query => document.querySelector(query);
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const MOVE = 'cubic-bezier(.3, .8, .25, 1)';

// words only ever go in as text, because names and titles can come from websites
export function el(tag, cls, ...inside) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...inside.filter(x => x != null && x !== '' && x !== false));
  return e;
}

export function button(cls, words, press) {
  const b = el('button', cls, words);
  b.type = 'button';
  b.onclick = press;
  return b;
}

// asks the background to do something. the answer is always an object, and an `error` in it is in words for people
export async function tell(type, more = {}) {
  try {
    return await chrome.runtime.sendMessage({ type, ...more }) ?? {};
  } catch {
    return { error: "sift didn't answer. try that again." };
  }
}

// "finish the linear algebra…". for buttons, because those never wrap. it ends after a whole word, unless it's all one word
const SMALL = /\s+(a|an|and|at|by|for|from|in|of|on|or|the|to|with)$/i;
export function cut(name, most = 24) {
  if (name.length <= most) return name;
  return `${name.slice(0, most).replace(/\s+\S*$/, '').replace(SMALL, '').replace(/[\s.,:;]+$/, '')}…`;
}

// something went wrong, in words
export const wrong = text => Object.assign(el('p', 'wrong', text), { role: 'alert' });

// ---- sites ----
export function hostOf(address) {
  try { return new URL(address).hostname.replace(/^www\./, ''); } catch { return ''; }
}

// a very long one keeps its end, because that's the part that says whose site it is
export function shortHost(host, most = 30) {
  const parts = host.split('.');
  while (parts.length > 2 && parts.join('.').length > most) parts.shift();
  return parts.join('.');
}

// from chrome's own cache, so nothing is fetched from the site
export function siteIcon(address, size = 16) {
  const i = new Image(size, size);
  i.alt = '';
  i.onload = () => { const look = lookOf(i); if (look) i.classList.add(look); };
  i.src = chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(address)}&size=${size * 2}`);
  return i;
}
// github's is white on nothing in dark mode, and black on nothing in light mode. those get a tile of the other color behind them, or you can't see them
function lookOf(image) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 16, height: 16 }), pen = canvas.getContext('2d');
  pen.drawImage(image, 0, 0, 16, 16);
  const { data } = pen.getImageData(0, 0, 16, 16);
  let light = 0, seen = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 100) { light += (data[i] + data[i + 1] + data[i + 2]) / 3; seen++; }
  if (!seen || seen > 235) return '';   // it has a background of its own
  return light / seen > 222 ? 'pale' : light / seen < 48 ? 'inky' : '';
}

// opens one of sift's own pages. an empty new tab, or the one sift already has in this window, is used again
export async function openPage(file) {
  const url = chrome.runtime.getURL(file), page = url.split(/[?#]/)[0];
  const tabs = await chrome.tabs.query({ currentWindow: true });
  const empty = tabs.find(t => t.active && /^(chrome:\/\/newtab\/?|about:blank)$/.test(t.url || ''));
  const old = empty || tabs.find(t => (t.url || '').split(/[?#]/)[0] === page);
  await (old ? chrome.tabs.update(old.id, { url, active: true }) : chrome.tabs.create({ url }));
}

// The side panel opens by itself when you start a leaf. Chrome only allows that inside the click, before anything is waited for,
// so whether they switched it off in settings is read ahead of time.
let panel = true;
chrome.storage.local.get('panel').then(now => { panel = now.panel !== false; });
chrome.storage.onChanged.addListener((changed, area) => { if (area === 'local' && changed.panel) panel = changed.panel.newValue !== false; });
export function openPanel(windowId) { if (panel) chrome.sidePanel?.open({ windowId }).catch(() => {}); }

// ---- done ----
// what the done button says, because nobody knew that it closes tabs. open: how many of the leaf's tabs are open
export const doneWords = open => !open ? 'done' : open === 1 ? 'done, close the tab' : `done, close ${open} tabs`;

// pinned tabs never close, so they don't count
export async function countOpen(leaf) {
  const ids = new Set((leaf.tabs || []).map(tab => tab.id));
  return (await chrome.tabs.query({})).filter(tab => ids.has(tab.id) && !tab.pinned).length;
}

// ---- at a chatbot ----
// sift's page waits for the tree, and somebody is over at the chatbot to send the words. { head, line }: what to do there. null when nobody is
export async function atChat() {
  const { waiting, asking } = await chrome.storage.session.get(['waiting', 'asking']);
  return asking && await chrome.tabs.get(waiting).catch(() => null) ? asking : null;
}

// ---- looking inside tabs ----
// In the chrome web store version people can say no to that. Chrome only asks them inside the click itself, before anything is waited for
export const canLook = () => chrome.permissions.contains(PAGES);
export const letItLook = () => chrome.permissions.request(PAGES).catch(() => false);

// done can't tell if they typed something in a tab it isn't allowed to look at, so those tabs stay open. this says so, with the button that changes it
export function stayedOpen(n) {
  const box = el('div', 'stayed', `${n === 1 ? '1 tab' : `${n} tabs`} stayed open. `,
    "i'm not allowed to look inside your tabs, so i can't tell if you typed something. ");
  box.append(button('btn little', 'let it look', async () => {
    if (await letItLook()) box.replaceChildren('ok. next time i can check that first.');
  }));
  return box;
}

// ---- breaks ----
export async function breakLengths() {
  const { breaks } = await chrome.storage.local.get('breaks');
  const fine = Array.isArray(breaks) ? breaks.filter(n => Number.isInteger(n) && n > 0) : [];
  return fine.length ? fine.slice(0, 3) : [5, 10, 15];
}

// "take a break". pressing it cuts that same button into how long it can be. go(minutes) is called with the one they pick
export function breakButton(lengths, go) {
  const box = el('div', 'rest'), ask = button('btn', 'take a break', open);
  box.append(ask);

  function open() {
    const choices = lengths.map(n => {
      const b = button('btn', `${n} min`, () => go(n));
      b.setAttribute('aria-label', `take a ${n} minute break`);
      return b;
    });
    box.classList.add('open');
    box.replaceChildren(...choices);
    choices[0].focus();
    document.addEventListener('pointerdown', pressedElsewhere);
  }
  function shut() {
    box.classList.remove('open');
    box.replaceChildren(ask);
    document.removeEventListener('pointerdown', pressedElsewhere);
  }
  function pressedElsewhere(e) { if (!box.contains(e.target)) shut(); }
  box.onkeydown = e => {
    if (e.key !== 'Escape' || !box.classList.contains('open')) return;
    e.preventDefault();   // or chrome closes the whole popup
    shut();
    ask.focus();
  };
  return box;
}

function clock(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// how long a break still is, counting down. a screen reader reads it when asked, and not every second
export const timer = (tag, cls) => Object.assign(el(tag, cls), { role: 'timer' });

// calls show('4:32') every second until the time is up, and then over(). gives back how to stop it
export function countdown(until, show, over) {
  let next = 0;
  const tick = () => {
    const left = until - Date.now();
    show(clock(left));
    if (left <= 0) over();
    else next = setTimeout(tick, left % 1000 || 1000);
  };
  tick();
  return () => clearTimeout(next);
}

// what somebody on the keyboard just pressed can be gone. this keeps them where they were, and a screen reader says what's there now
function standOn(words) {
  if (!words) return;
  words.tabIndex = -1;
  words.focus({ preventScroll: true });
}

// ---- moving ----
// trades what's in a box for something else: the old words go up and fade, and the new ones come in from under them
export async function swap(box, ...fresh) {
  const typing = box.contains(document.activeElement);
  if (!still && box.childElementCount) {
    await box.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 -10px' }], { duration: 150, easing: 'ease-in' }).finished;
  }
  box.replaceChildren(...fresh);
  if (typing) standOn(box.querySelector('h1, p'));
  if (!still) box.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 420, easing: MOVE });
}
