// Closing extra tabs: copies of a page that's already open, and empty new tabs. What was open is saved in the trash first, so it can come back.
import { extras, keep, mayLook, BLIND } from './tabs.js';
import { isPrivate } from './read.js';
import { editTrash, closeTab, wait } from './done.js';

// Runs inside a page and only answers yes or no: would closing this lose something? That's text you typed, or a chat that has no address of its own yet.
function inUse() {
  const box = e => !e.disabled && !e.readOnly && !/^(hidden|submit|button|reset|image|search)$/.test(e.type) && !/^(q|query|search\w*|keywords?|s)$/i.test(e.name || '') && !/search/i.test(`${e.id} ${e.placeholder || ''} ${e.getAttribute('aria-label') || ''} ${e.getAttribute('role') || ''}`);
  const typed = [...document.querySelectorAll('input,textarea')].some(e => box(e) && (/^(checkbox|radio)$/.test(e.type) ? e.checked !== e.defaultChecked : e.value !== e.defaultValue));
  const drafts = [...document.querySelectorAll('[contenteditable="true"]')].filter(e => !e.parentElement?.closest('[contenteditable="true"]'));
  const chat = /^\/(new|app|chat|c)?\/?$/.test(location.pathname) && !!document.querySelector('[data-testid="user-message"],[data-message-author-role="user"],user-query');
  return typed || chat || (drafts.length < 4 && drafts.some(e => e.textContent.trim()));
}
// .blind: how many it isn't allowed to look inside. those are kept, because nobody can tell
export async function losing(tabs) {
  let blind = 0; const ask = t => Promise.race([chrome.scripting.executeScript({ target: { tabId: t.id }, func: inUse }).then(r => r[0]?.result === true, async () => { const no = !await mayLook(t.url); blind += no; return no; }), wait(1500).then(() => true)]);   // no answer counts as yes
  const yes = await Promise.all(tabs.map(async t => /^https?:/.test(t.url || '') && !t.discarded && t.status !== 'unloaded' && !isPrivate(t.url) && await ask(t) ? t.id : 0));
  return Object.assign(new Set(yes.filter(Boolean)), { blind });
}

export async function closeExtras() {
  const first = await extras(), ids = new Set(first.flatMap(t => t.empty ? [] : [t.id, t.keep])), used = await losing((await chrome.tabs.query({})).filter(t => ids.has(t.id))), list = used.size ? await extras(used) : first;
  const typed = first.length - list.length, copies = list.filter(t => !t.empty), id = crypto.randomUUID(), was = new Map((await chrome.tabGroups.query({})).map(g => [g.id, { group: g.title, color: g.color }]));
  if (copies.length) await editTrash(trash => [{ id, name: 'extra tabs', color: 'grey', at: Date.now(), extra: true, tabs: copies.map(t => ({ id: t.id, url: keep(t.url), title: (t.title || '').slice(0, 300), windowId: t.windowId, ...was.get(t.groupId) })) }, ...trash]);
  const step = Math.min(140, 900 / Math.max(1, list.length));
  for (const t of list) { const now = await chrome.tabs.get(t.id).catch(() => null); if (now && !now.active && (now.url || now.pendingUrl || '') === t.url) await closeTab(t.id); await wait(step); }   // you may have clicked on it meanwhile
  if (list.length) await wait(150);
  const kept = (await Promise.all(list.map(t => chrome.tabs.get(t.id).then(() => 1, () => 0)))).reduce((a, b) => a + b, 0);
  return { id: copies.length ? id : null, name: 'extra tabs', closed: list.length - kept, kept, typed, blind: used.blind };
}
export const toldExtras = r => [r.closed ? `${r.closed} extra tab${r.closed === 1 ? '' : 's'} closed.` : '', r.typed ? r.blind ? `${r.typed} left open. ${BLIND}` : `${r.typed} left open, since closing ${r.typed === 1 ? 'it' : 'them'} would lose something you typed.` : '', r.kept ? `${r.kept} still open, chrome is asking about unsaved work there.` : ''].filter(Boolean).join(' ') || 'nothing extra is open.';
