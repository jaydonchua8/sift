// Settings. Everything is saved the moment it changes. What the other parts of sift read from storage.local:
//   newtab, panel, closeCopies: on unless they're false.  breaks: [5, 10, 15].  distract: { add, allow }, see distract.js.
import './fresh.js';
import { $, el, button, tell, still, MOVE, breakLengths, canLook, letItLook, wrong } from './small.js';
import { KINDS, SITES, spot } from './distract.js';
import { readsList } from './ok.js';
import { save } from './vault.js';

const local = chrome.storage.local;
const link = (cls, words, href) => Object.assign(el('a', cls, words), { href });

// changes what's in a box. what's below it moves to its new place instead of jumping there
async function change(box, how) {
  const before = box.offsetHeight;
  await how();
  const after = box.offsetHeight;
  if (still || before === after) return;
  box.animate([{ height: `${before}px`, overflow: 'clip' }, { height: `${after}px`, overflow: 'clip' }], { duration: 380, easing: MOVE });
}

// ---- which ai sorts the tabs ----
const CHATBOTS = ['claude', 'chatgpt', 'gemini'];
const NAMES = { claude: 'claude', chatgpt: 'chatgpt', gemini: 'gemini', chrome: "chrome's own ai", key: 'claude, with your api key' };
const pickOne = (cls, words) => link(cls, words, 'newtab.html?open&ai');

function aboutAI({ ai = '', linked, used }) {
  const now = text => el('p', 'now', text), quiet = text => el('p', 'quiet', text), row = (...buttons) => el('div', 'row', ...buttons);
  if (!ai) return [now("you haven't picked one yet."), quiet("sift can't sort your tabs without an ai."), row(pickOne('btn main', 'pick an ai'))];
  if (CHATBOTS.includes(ai)) {
    if (!linked) return [now(`${NAMES[ai]}, but it isn't connected yet.`), row(pickOne('btn main', 'connect it'))];
    return [
      now(NAMES[ai]), quiet(used ? `it last looked at your tabs ${ago(used)}.` : "it hasn't looked at your tabs yet."),
      row(pickOne('btn', 'change it'), button('btn', 'disconnect it', () => stopUsing(ai))),
    ];
  }
  return [
    now(NAMES[ai]), row(pickOne('btn', 'change it'), button('btn', ai === 'key' ? 'take the key out' : 'stop using it', () => stopUsing(ai))),
    linked && quiet('the chatbot you used before is still connected, so it can see your tree and the titles of your tabs. '),
    linked && row(button('btn', 'disconnect that one', () => stopUsing('chatbot'))),
  ];
}
async function showAI() {
  const state = await tell('state');
  if (state.error) return void $('#ai').replaceChildren(wrong(state.error));
  await change($('#ai').parentElement, () => {
    $('#ai').replaceChildren(...aboutAI(state).filter(Boolean));
    $('#key').hidden = state.ai === 'key';
  });
}
async function stopUsing(ai) {
  const chatbot = ai === 'chatbot' || CHATBOTS.includes(ai), { error } = chatbot ? await tell('chatOff') : {};
  if (error) return void $('#ai').append(wrong(error));
  if (ai === 'key') await local.remove('apiKey');
  if (ai !== 'chatbot') await tell('setAI', { ai: '' });
  await showAI();
  $('#ai .btn').focus();
}
function ago(at) {
  const minutes = Math.round((Date.now() - at) / 60e3), hours = Math.round(minutes / 60), days = Math.round(hours / 24);
  if (minutes < 1) return 'just now';
  const [n, word] = minutes < 60 ? [minutes, 'minute'] : hours < 24 ? [hours, 'hour'] : [days, 'day'];
  return `${n} ${word}${n === 1 ? '' : 's'} ago`;
}

$('#key').onsubmit = async e => {
  e.preventDefault();
  const box = $('#keyBox'), key = box.value.trim();
  $('#key .wrong')?.remove();
  if (!/^sk-ant-/.test(key)) {
    $('#key').append(wrong("that doesn't look like a claude api key. they start with sk-ant-."));
    return box.focus();
  }
  await save('apiKey', key);
  const { error } = await tell('setAI', { ai: 'key' });
  if (error) return void $('#key').append(wrong(error));
  box.value = '';
  await showAI();
  $('#ai .btn').focus();
};

// ---- distractions ----
// a name in SITES can be a few places. it's off the list when all of them are allowed
// what shows before you ask for all of them, because everybody knows these
const FIRST = ['instagram', 'tiktok', 'youtube shorts', 'x', 'reddit', 'facebook', 'snapchat', 'netflix', 'twitch', 'roblox', 'steam', 'espn', 'buzzfeed', 'shein', 'draftkings', 'tinder'];
let all = false;
const rules = async () => ({ add: [], allow: [], ...(await local.get('distract')).distract });
const isOff = (name, { allow }) => SITES[name].every(place => allow.includes(place));

async function showSites() {
  const now = await rules(), on = names => names.filter(name => !isOff(name, now)), item = name => siteItem({ name, own: false });
  const kind = ([name, sites]) => { const left = on(Object.keys(sites)); return left.length ? [el('li', 'kind', el('h3', '', name)), ...left.map(item)] : []; };
  const first = on(FIRST), rest = on(Object.keys(SITES)).length - first.length, list = $('#sites'), before = places(list);
  await change(list, () => list.replaceChildren(
    ...now.add.map(name => siteItem({ name, own: true })),
    ...(all ? Object.entries(KINDS).flatMap(kind) : first.map(item)),
    ...(all || !rest ? [] : [el('li', '', button('link', `show ${rest} more`, showAll))]),
  ));
  if (before.size) glide(list, before);
}
function siteItem({ name, own }) {
  const b = button('site', '', () => takeOff(name, own)), item = el('li', '', b);
  b.append(el('span', '', name === 'x' ? 'x, twitter' : name), cross());
  b.setAttribute('aria-label', `take ${name} off the list`);
  item.dataset.name = name;
  return item;
}
function cross() {
  const SVG = 'http://www.w3.org/2000/svg', svg = document.createElementNS(SVG, 'svg'), path = document.createElementNS(SVG, 'path');
  svg.setAttribute('viewBox', '0 0 10 10');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', 'm1.5 1.5 7 7M8.5 1.5l-7 7');
  svg.append(path);
  return svg;
}
// what was there already moves to its new place, and what's new fades in
const places = list => new Map([...list.children].map(item => [item.dataset.name, item.getBoundingClientRect()]));
function glide(list, before) {
  if (still) return;
  for (const item of list.children) {
    const was = before.get(item.dataset.name), now = item.getBoundingClientRect(), moved = was && `${was.left - now.left}px ${was.top - now.top}px`;
    item.animate(was ? [{ translate: moved }, { translate: '0 0' }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: MOVE });
  }
}
async function showAll() {
  all = true;
  await showSites();
  document.querySelector('.site').focus({ preventScroll: true });
}

async function takeOff(name, own) {
  const now = await rules(), at = [...document.querySelectorAll('.site')].indexOf(document.activeElement);
  if (own) now.add = now.add.filter(place => place !== name);
  else now.allow = [...new Set([...now.allow, ...SITES[name]])];
  await local.set({ distract: now });
  await showSites();
  document.querySelectorAll('.site')[at]?.focus();
  saySites(`${name} stays open from now on. `, button('link', 'put it back', () => putBack(name, own)));
}
async function putBack(name, own) {
  const now = await rules();
  if (own) now.add = [...new Set([name, ...now.add])];
  else now.allow = now.allow.filter(place => !SITES[name].includes(place));
  await local.set({ distract: now });
  await showSites();
  saySites(`${name} waits again.`);
}
const saySites = (...words) => $('#sitesSaid').replaceChildren(...words);

$('#add').onsubmit = async e => {
  e.preventDefault();
  const box = $('#addBox'), typed = box.value.trim().toLowerCase(), at = spot(typed), place = at && at.host + at.path, now = await rules();
  if (!typed) return box.focus();
  const known = Object.keys(SITES).find(name => name === typed || SITES[name].includes(place));   // "instagram" and "instagram.com" are the same one
  if (!known && !at?.host.includes('.')) return saySites("that isn't a website. type its address, like espn.com.");
  box.value = '';
  if (known && isOff(known, now)) return putBack(known, false);
  if (known || now.add.includes(place)) return saySites(`${known || place} is on the list already.`);
  await local.set({ distract: { ...now, allow: now.allow.filter(x => x !== place), add: [place, ...now.add] } });
  await showSites();
  saySites(`${place} waits too from now on.`);
};

// ---- breaks ----
async function showBreaks() {
  const lengths = await breakLengths();
  $('#breaks').replaceChildren(...lengths.map((n, i) => {
    const box = Object.assign(el('input'), { type: 'number', min: 1, max: 60, value: n });
    box.setAttribute('aria-label', `${['first', 'second', 'third'][i]} break, in minutes`);
    box.onfocus = () => box.select();
    box.onchange = async () => {
      const typed = Math.round(Number(box.value));
      if (typed >= 1) lengths[i] = Math.min(60, typed);
      box.value = lengths[i];
      await local.set({ breaks: lengths });
    };
    return el('label', 'minutes', box, 'min');
  }));
}

// ---- on and off ----
async function showSwitches() {
  const names = ['newtab', 'panel', 'closeCopies'], now = await local.get(names);
  for (const name of names) {
    const box = document.getElementById(name);
    box.checked = now[name] !== false;
    box.onchange = () => local.set({ [name]: box.checked });
  }
}

// ---- looking inside tabs. there's only something to say about it when they said no to chrome ----
async function showPages() {
  const can = await canLook();
  await change($('#reads'), () => { $('#pages').hidden = can; });
}
$('#pages .btn').onclick = () => letItLook().then(showPages);
chrome.permissions.onAdded.addListener(showPages);
chrome.permissions.onRemoved.addListener(showPages);

// ---- forget everything. it asks once more first ----
const askForget = () => [
  el('p', '', 'forgetting everything erases your tree, your forest, the trash and every setting from this computer. the tabs you have open stay open.'),
  button('btn', 'forget everything', () => showForget(sure())),
];
const sure = () => [
  el('p', '', "are you sure? you can't get any of it back after this."),
  el('div', 'row', button('btn', 'no, keep it', () => showForget(askForget())), button('btn ink', 'yes, forget everything', forget)),
];
const forgotten = () => [
  el('p', '', "sift doesn't remember anything now. you can set it up again whenever you want."),
  link('btn', 'set it up again', 'newtab.html?open'),
];
async function showForget(parts) {
  await change($('#forget'), () => $('#forget').replaceChildren(...parts));
  $('#forget .btn').focus();
}
async function forget() {
  const { error } = await tell('forget');
  if (error) return void $('#forget').append(wrong(error));
  all = false;
  await showEverything();
  await showForget(forgotten());
}

const showEverything = () => Promise.all([showAI(), showSites(), showBreaks(), showSwitches(), showPages()]);
$('#reads').append(readsList());
$('#forget').append(...askForget());
await Promise.race([showEverything(), new Promise(go => setTimeout(go, 600))]);   // all of it at once, unless something takes too long
document.body.hidden = false;
chrome.storage.onChanged.addListener((changed, area) => { if (area === 'local' && (changed.ai || changed.chat || changed.chatUsed)) showAI(); });
