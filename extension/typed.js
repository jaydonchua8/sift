// Closing a tab throws away whatever you were typing in it. So before sift closes one, it checks if there's something typed.
// Only yes or no comes back, never what it says.
import { isPrivate, isSearch, offLimits } from './read.js';
import { within } from './distract.js';
import { mayLook } from './tabs.js';

// these save what you type as you go
const SAVES = `docs.google.com drive.google.com notion.so notion.site notion.com coda.io airtable.com overleaf.com figma.com canva.com miro.com lucid.app office.com
  sharepoint.com onedrive.live.com officeapps.live.com evernote.com trello.com asana.com linear.app quip.com leetcode.com replit.com colab.research.google.com`.split(/\s+/);

// runs inside the page, so it can't use anything from this file
function typing() {
  const all = q => [...document.querySelectorAll(q)], letters = e => String(e.value ?? e.innerText ?? '').trim().length;
  const shown = e => {
    const box = e.getBoundingClientRect();
    return box.width > 40 && box.height > 12 && (e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) ?? true);
  };
  const says = e => [e.type, e.name, e.id, e.placeholder, e.getAttribute('aria-label'), e.getAttribute('role')].join(' ');
  const finds = e => /search|query|filter|combobox/i.test(says(e)) || e.name === 'q' || !!e.closest('[role="search"],form[action*="search" i],header,nav');
  const yours = e => !e.disabled && !e.readOnly && shown(e) && !finds(e);
  if (all('textarea,[contenteditable]:not([contenteditable="false"]),[role="textbox"]').some(e => letters(e) > 2 && yours(e))) return true;
  if (document.body?.isContentEditable && letters(document.body) > 2) return true;
  const boxes = ['text', 'email', 'tel', 'url', 'number', 'date'].map(type => `input[type="${type}"]`);
  return all(['input:not([type])', ...boxes].join()).filter(e => letters(e) && yours(e)).length > 1;   // one box could be filled in already. two is a form somebody is in the middle of
}
const late = (ms, answer) => new Promise(r => setTimeout(r, ms, answer));
const awake = t => /^https?:/.test(t.url || '') && !t.discarded && t.status !== 'unloaded';

// Asks every one of these tabs, and gives back the ids of the ones that have to stay open.
// A tab sift isn't allowed to look inside is one of them, because nobody can tell. .blind: the ids of just those
async function whichStay(tabs, script, { ms, noAnswer }) {
  const blind = new Set();
  const ask = t => chrome.scripting.executeScript({ injectImmediately: true, ...script, target: { ...script.target, tabId: t.id } })
    .then(r => r.some(x => x.result === true), async () => { if (await mayLook(t.url)) return false; blind.add(t.id); return true; });
  const yes = await Promise.all(tabs.map(t => Promise.race([ask(t), late(ms, noAnswer)])));
  return Object.assign(new Set(tabs.filter((_, i) => yes[i]).map(t => t.id)), { blind });
}

// tabs -> the ids of the ones with something typed in them, see whichStay
export function typedIn(tabs) {
  const worth = tabs.filter(t => awake(t) && !offLimits(t.url) && !isSearch(t.url) && !SAVES.some(place => within(place, t.url)));
  return whichStay(worth, { func: typing, target: { allFrames: true } }, { ms: 700, noAnswer: false });
}

// Runs inside a page too. This one is for copies, and for what a chatbot closes: nobody looked at those tabs, so it's stricter.
// It also says yes to a chat that has no address of its own yet
function inUse() {
  const all = q => [...document.querySelectorAll(q)];
  const box = e => !e.disabled && !e.readOnly && !/^(hidden|submit|button|reset|image|search)$/.test(e.type) && !/^(q|query|search\w*|keywords?|s)$/i.test(e.name || '')
    && !/search/i.test(`${e.id} ${e.placeholder || ''} ${e.getAttribute('aria-label') || ''} ${e.getAttribute('role') || ''}`);
  const changed = e => /^(checkbox|radio)$/.test(e.type) ? e.checked !== e.defaultChecked : e.value !== e.defaultValue;
  if (all('input,textarea').some(e => box(e) && changed(e))) return true;
  const chat = all('[data-testid="user-message"],[data-message-author-role="user"],user-query').length;
  if (chat && /^\/(new|app|chat|c)?\/?$/.test(location.pathname)) return true;
  const drafts = all('[contenteditable="true"]').filter(e => !e.parentElement?.closest('[contenteditable="true"]'));
  return drafts.length < 4 && drafts.some(e => e.textContent.trim());
}
export function losing(tabs) {
  const worth = tabs.filter(t => awake(t) && !isPrivate(t.url));
  return whichStay(worth, { func: inUse, injectImmediately: false }, { ms: 1500, noAnswer: true });
}
