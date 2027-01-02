// Which tabs sift looks at: every one in every normal window. These are left alone: pinned and incognito tabs, empty new tabs, sift's own pages,
// the chatbot that's sorting them, and a group Claude is working in.
import { onTree } from './tree.js';
import { botTab } from './link.js';

// Claude in Chrome works inside its own tab group, with an hourglass in the name while it works and a check when it's done.
// Moving a tab out of that group halfway breaks what it's doing, so the group is left alone until the check shows up
export const isClaudes = g => /^[^\p{L}]*claude(\s*\(mcp\))?[^\p{L}]*$/iu.test(g.title || '');
export const busy = g => /[⌛⏳]/u.test(g.title || '') || (isClaudes(g) && !g.title.includes('✅'));
// the folded grey group for tabs that aren't for anything
export const LATER = 'later';
export const isLater = g => (g.title || '').trim().toLowerCase() === LATER && !busy(g);

const newTab = url => /^(chrome|edge|brave):\/\/(newtab|new-tab-page)/.test(url);
export const blank = url => !url || /^about:blank/.test(url) || newTab(url);
export const isWeb = url => /^https?:\/\//i.test(url || '');
export const own = url => String(url || '').startsWith(chrome.runtime.getURL(''));
export const addressOf = tab => tab.url || tab.pendingUrl || '';
// messages only count from sift's own pages. a script inside a website's page also carries sift's id, but its address is the website's
export const ours = from => !from?.tab || own(from.url);
// what chrome asks for before sift may read pages
export const PAGES = { origins: ['http://*/*', 'https://*/*'] };
// May sift look inside this page? From the chrome store it can only once they've allowed it, and chrome lets anybody switch it off again, for every site or for one.
// Without it there are still titles and addresses, so everything works except reading pages and noticing that something is typed
export async function mayLook(url) {
  try {
    const u = new URL(url);
    return await chrome.permissions.contains({ origins: [`${u.protocol}//${u.hostname}/*`] });
  } catch { return true; }
}
export const BLIND = "i'm not allowed to look inside your tabs, so i can't tell if you typed something.";

export async function everyTab() {
  const [tabs, groups, bot] = await Promise.all([chrome.tabs.query({ windowType: 'normal' }), chrome.tabGroups.query({}), botTab()]);
  const off = new Set(groups.filter(busy).map(g => g.id));
  return tabs.filter(t => !t.incognito && !t.pinned && t.id !== bot && !blank(addressOf(t)) && !own(addressOf(t)) && !off.has(t.groupId));
}
// open tabs that aren't on the tree and aren't for later. these are what "sort my tabs" sorts
export async function freshTabs(tree) {
  const [tabs, later] = await Promise.all([everyTab(), laterGroups()]), mine = onTree(tree);
  return tabs.filter(t => !mine.has(t.id) && !later.has(t.groupId));
}
export async function laterTabs(tree) {
  const [tabs, later] = await Promise.all([everyTab(), laterGroups()]), mine = onTree(tree);
  return tabs.filter(t => later.has(t.groupId) && !mine.has(t.id));
}
const laterGroups = async () => new Set((await chrome.tabGroups.query({})).filter(isLater).map(g => g.id));

// ---- addresses ----
// an address on its way into storage: sign-in codes and passwords come out, and a huge one is cut, since a few of those would fill the storage
const KEYS = new RegExp('([?&#;])(?:(?:access|id|refresh|auth|oauth|reset|session|login|csrf)?[_-]?token|oauth_verifier|otp|password|passwd|pwd'
  + '|(?:client_?)?secret|api_?key|session_?id|samlresponse|ticket|jwt)=[^&#]*&?', 'gi');
const LONGEST = 4000;
export function keep(url) {
  let u = String(url || '').replace(/^(https?:\/\/)[^/?#@]*@/i, '$1').replace(KEYS, '$1').replace(KEYS, '$1');
  if (/[?&#](session_)?state=/.test(u)) u = u.replace(/([?&#])code=[^&#]*&?/g, '$1');
  if (u !== url) u = u.replace(/[?&]+(?=#|$)/, '').replace(/#$/, '');
  if (u.length > LONGEST) u = u.split(/[?#]/)[0];
  if (u.length > LONGEST) u = u.match(/^https?:\/\/[^/]+\//)?.[0] || '';
  return u;
}

// addresses often differ only by tracking codes, the spot on the page, or where you came from. this boils one down to the page itself
const TRACK = new RegExp('^(utm_\\w+|g(cl|bra)id|wbraid|fbclid|msclkid|dclid|yclid|twclid|igsh(id)?|mc_[ce]id|_hs(enc|mi)|mkt_tok|ref|ref_src|ref_url|referrer|source|src'
  + '|trk|trkInfo|trackingId|refId|lipi|gh_src|lever-\\w+|rcm|originalSubdomain|spm|si)$', 'i');
export function pageKey(url) {
  let u;
  try { u = new URL(url); } catch { return url; }
  const host = u.hostname.replace(/^www\./, ''), path = u.pathname.replace(/\/(index\.html?)?$/, ''), q = u.searchParams;
  const part = pattern => path.match(pattern)?.[1];
  let id;
  if (/^(docs|drive)\.google\.com$/.test(host) && (id = part(/\/d\/(?:e\/)?([\w-]{15,})/))) return 'google file ' + id;
  if (/(^|\.)youtube\.com$/.test(host) && path === '/watch' && q.get('v')) return 'youtube ' + q.get('v');
  if (/^(google\.[a-z.]+|bing\.com|duckduckgo\.com|search\.brave\.com)$/.test(host) && q.get('q'))
    return ['search', host, q.get('q').trim().toLowerCase().replace(/\s+/g, ' '), q.get('udm') || q.get('tbm') || '', q.get('start') || ''].join(' ');
  if (/^amazon\./.test(host) && (id = part(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/))) return 'amazon ' + id;
  if (/^(stackoverflow|superuser|serverfault|askubuntu)\.com$|\.stackexchange\.com$/.test(host) && (id = part(/^\/questions\/(\d+)/))) return `${host} ${id}`;
  if (/(^|\.)linkedin\.com$/.test(host) && (id = part(/^\/jobs\/view\/(?:.*-)?(\d{6,})/))) return 'linkedin job ' + id;
  if (host === 'github.com' && q.get('tab') === 'readme-ov-file') q.delete('tab');
  const rest = [...q].filter(([k]) => !TRACK.test(k)).map(p => p.join('=')).sort().join('&');
  const spot = /[/=!]/.test(u.hash) ? u.hash : '';   // a hash like #/settings is a page of its own, one like #faq isn't
  return `${/^https?:$/.test(u.protocol) ? '' : u.protocol}${host}${u.port ? ':' + u.port : ''}${path}?${rest}${spot}`;
}

// ---- extra tabs: a page that's already open in another tab, and empty new tabs ----
const bareTitle = t => String(t || '').replace(/^\s*[([]\d+\+?[)\]]\s*/, '').replace(/\s+/g, ' ').trim().toLowerCase();   // "(3) Inbox" and "(4) Inbox" are the same page

// every page that's open more than once, as lists of its tabs. off: groups to leave alone
export function samePages(tabs, off = new Set()) {
  const pages = new Map();
  for (const t of tabs) {
    const url = addressOf(t);
    if (t.incognito || off.has(t.groupId) || blank(url)) continue;
    const key = pageKey(url), sets = pages.get(key) || pages.set(key, []).get(key);
    const same = sets.find(set => set.some(x => addressOf(x) === url || bareTitle(x.title) === bareTitle(t.title)));
    if (same) same.push(t); else sets.push([t]);
  }
  return [...pages.values()].flat().filter(set => set.length > 1);
}
// The copy that stays: one you typed in, the tab you're looking at, a pinned one, one playing sound, one that's in a group, then the one you used last.
// Nothing you're looking at, pinned or playing is ever extra. used: tabs that would lose something if they closed
const mustStay = (t, used) => used.has(t.id) || t.active || t.pinned || t.audible;
export function findExtras(tabs, off = new Set(), used = new Set()) {
  const small = t => ({ id: t.id, title: t.title || '', url: addressOf(t), windowId: t.windowId, groupId: t.groupId });
  const rank = t => 32 * used.has(t.id) + 16 * !!t.active + 8 * !!t.pinned + 4 * !!t.audible + 2 * (t.groupId !== -1) + (t.lastAccessed || 0) / 1e13;
  const copies = samePages(tabs, off).flatMap(set => {
    const [stays, ...rest] = [...set].sort((a, b) => rank(b) - rank(a));
    return rest.filter(t => !mustStay(t, used)).map(t => ({ ...small(t), keep: stays.id, times: set.length }));
  });
  const stays = treePage(tabs, used), empty = tabs.filter(t => blank(addressOf(t)) && !t.incognito && !off.has(t.groupId) && !t.active && !t.pinned && t !== stays);
  return [...copies, ...empty.map(t => ({ ...small(t), empty: true }))];
}
// A new tab is sift's own page, and the tree shows up there. So when they're looking at something else, like the chatbot that's sorting, one of them stays:
// the one that waits for the tree, or else the one they used last
function treePage(tabs, used) {
  const pages = tabs.filter(t => newTab(addressOf(t)) && !t.incognito);
  if (tabs.some(t => t.active && (pages.includes(t) || own(addressOf(t))))) return pages.find(t => used.has(t.id));
  return pages.sort((a, b) => used.has(b.id) - used.has(a.id) || (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];
}
