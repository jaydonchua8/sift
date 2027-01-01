// Closing a tab throws away whatever you were typing in it. So before sift closes one, it checks if there's something typed. Only yes or no comes back, never what it says.
import { offLimits, isSearch } from './read.js';
import { place, spots } from './kinds.js';
import { mayLook } from './tabs.js';
const SAVES = spots(`docs.google.com drive.google.com notion coda airtable overleaf figma canva miro lucid office sharepoint onedrive.live.com evernote trello asana linear quip leetcode replit colab.research.google.com`);   // these save as you go
// this one runs inside the page. it can't use anything from this file
function typing() {
  const all = q => [...document.querySelectorAll(q)], text = e => String(e.value ?? e.innerText ?? '').trim().length, seen = e => { const r = e.getBoundingClientRect(); return r.width > 40 && r.height > 12 && (e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) ?? true); };
  const finds = e => /search|query|filter|combobox/i.test([e.type, e.name, e.id, e.placeholder, e.getAttribute('aria-label'), e.getAttribute('role')].join(' ')) || e.name === 'q' || !!e.closest('[role="search"],form[action*="search" i],header,nav'), mine = e => !e.disabled && !e.readOnly && seen(e) && !finds(e);
  if (all('textarea,[contenteditable]:not([contenteditable="false"]),[role="textbox"]').some(e => text(e) > 2 && mine(e)) || document.body?.isContentEditable && text(document.body) > 2) return true;
  return all('input:not([type]),input[type="text"],input[type="email"],input[type="tel"],input[type="url"],input[type="number"],input[type="date"]').filter(e => text(e) && mine(e)).length > 1;   // one box could be filled in already. two is a form somebody is in the middle of
}
const late = ms => new Promise(r => setTimeout(r, ms, null));
// tabs -> the ids of the ones with something typed in them. one it isn't allowed to look inside counts too, because nobody can tell, and .blind says how many of those there were
export async function typedIn(tabs) {
  let blind = 0; const yes = await Promise.all(tabs.map(t => !/^https?:/.test(t.url || '') || t.discarded || t.status === 'unloaded' || offLimits(t.url) || isSearch(t.url) || SAVES(place(t.url)) ? false : Promise.race([chrome.scripting.executeScript({ target: { tabId: t.id, allFrames: true }, func: typing, injectImmediately: true }).then(r => r.some(x => x.result === true), async () => { const no = !await mayLook(t.url); blind += no; return no; }), late(700)])));
  return Object.assign(new Set(tabs.filter((_, i) => yes[i]).map(t => t.id)), { blind });
}
