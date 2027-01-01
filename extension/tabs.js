// Which tabs get sorted: every one, in every normal window. These are left alone: pinned and incognito tabs, empty new tabs, and a group Claude is working in.

// Claude in Chrome works inside its own tab group, with an hourglass in the name while it works and a check when it's done.
// Moving a tab out of that group mid-task breaks the task, so the group is left alone until the check shows up. Then its tabs are sorted like any others.
export const isClaudes = g => /^[^\p{L}]*claude(\s*\(mcp\))?[^\p{L}]*$/iu.test(g.title || ''), busy = g => /[⌛⏳]/u.test(g.title || '') || (isClaudes(g) && !g.title.includes('✅'));
export const blank = u => !u || /^(about:blank|(chrome|edge|brave):\/\/(newtab|new-tab-page))/.test(u);
// messages only count from sift's own pages. a script inside a website's page also carries sift's id, but its address is the website's
export const ours = from => !from?.tab || (from.url || '').startsWith(chrome.runtime.getURL(''));
// an address on its way into storage: sign-in codes and passwords come out, and a huge one is cut, since a few of those would fill the storage and nothing would save any more
const KEYS = /([?&#;])(?:(?:access|id|refresh|auth|oauth|reset|session|login|csrf)?[_-]?token|oauth_verifier|otp|password|passwd|pwd|(?:client_?)?secret|api_?key|session_?id|samlresponse|ticket|jwt)=[^&#]*&?/gi, LONGEST = 4000;
export function keep(url) {
  let u = String(url || '').replace(/^(https?:\/\/)[^/?#@]*@/i, '$1').replace(KEYS, '$1').replace(KEYS, '$1'); if (/[?&#](session_)?state=/.test(u)) u = u.replace(/([?&#])code=[^&#]*&?/g, '$1');
  if (u !== url) u = u.replace(/[?&]+(?=#|$)/, '').replace(/#$/, '');
  if (u.length > LONGEST) u = u.split(/[?#]/)[0]; if (u.length > LONGEST) u = u.match(/^https?:\/\/[^/]+\//)?.[0] || ''; return u;
}
const own = u => u.startsWith(chrome.runtime.getURL(''));

export async function everyTab() {
  const [tabs, groups] = await Promise.all([chrome.tabs.query({ windowType: 'normal' }), chrome.tabGroups.query({})]), off = new Set(groups.filter(busy).map(g => g.id));
  return tabs.filter(t => { const u = t.url || t.pendingUrl; return !t.incognito && !t.pinned && !blank(u) && !own(u) && !off.has(t.groupId); });
}
export const PAGES = { origins: ['http://*/*', 'https://*/*'] };
// may sift look inside this page? from the chrome store it can only once they've allowed it, and chrome lets anybody switch it off again, for every site or for one
export const mayLook = url => { try { const u = new URL(url); return chrome.permissions.contains({ origins: [`${u.protocol}//${u.hostname}/*`] }).catch(() => true); } catch { return Promise.resolve(true); } };
export const BLIND = "i'm not allowed to look inside your tabs, so i can't tell if you typed something.", stayed = r => r.blind ? BLIND : r.typed ? 'you typed something there.' : 'chrome is asking about unsaved work there.';   // why a tab is still open

// ---- extra tabs: a page that's already open in another tab, and empty new tabs ----
// Addresses often differ only by tracking codes, the spot on the page, or where you came from. This boils one down to the page itself.
const TRACK = /^(utm_\w+|g(cl|bra)id|wbraid|fbclid|msclkid|dclid|yclid|twclid|igsh(id)?|mc_[ce]id|_hs(enc|mi)|mkt_tok|ref|ref_src|ref_url|referrer|source|src|trk|trkInfo|trackingId|refId|lipi|gh_src|lever-\w+|rcm|originalSubdomain|spm|si)$/i;
export function pageKey(url) {
  let u; try { u = new URL(url); } catch { return url; }
  const h = u.hostname.replace(/^www\./, ''), path = u.pathname.replace(/\/(index\.html?)?$/, ''), q = u.searchParams, id = (r, s) => s.match(r)?.[1]; let x;
  if (/^(docs|drive)\.google\.com$/.test(h) && (x = id(/\/d\/(?:e\/)?([\w-]{15,})/, path))) return 'google file ' + x;
  if (/(^|\.)youtube\.com$/.test(h) && path === '/watch' && q.get('v')) return 'youtube ' + q.get('v');
  if (/^(google\.[a-z.]+|bing\.com|duckduckgo\.com|search\.brave\.com)$/.test(h) && q.get('q')) return ['search', h, q.get('q').trim().toLowerCase().replace(/\s+/g, ' '), q.get('udm') || q.get('tbm') || '', q.get('start') || ''].join(' ');
  if (/^amazon\./.test(h) && (x = id(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/, path))) return 'amazon ' + x;
  if (/^(stackoverflow|superuser|serverfault|askubuntu)\.com$|\.stackexchange\.com$/.test(h) && (x = id(/^\/questions\/(\d+)/, path))) return h + ' ' + x;
  if (/(^|\.)linkedin\.com$/.test(h) && (x = id(/^\/jobs\/view\/(?:.*-)?(\d{6,})/, path))) return 'linkedin job ' + x;
  if (h === 'github.com' && q.get('tab') === 'readme-ov-file') q.delete('tab');
  const rest = [...q].filter(([k]) => !TRACK.test(k)).map(p => p.join('=')).sort().join('&');
  return `${/^https?:$/.test(u.protocol) ? '' : u.protocol}${h}${u.port ? ':' + u.port : ''}${path}?${rest}${/[/=!]/.test(u.hash) ? u.hash : ''}`;   // a hash like #/settings is a page of its own, one like #faq isn't
}
const bare = t => String(t || '').replace(/^\s*[([]\d+\+?[)\]]\s*/, '').replace(/\s+/g, ' ').trim().toLowerCase();   // "(3) Inbox" and "(4) Inbox" are the same page

// The copy that stays: one you typed in, the tab you're looking at, a pinned one, one playing sound, one that's in a group, then the one you used last.
// Nothing you're looking at, pinned or playing is ever extra. used: tabs that would lose something if they closed
export function findExtras(tabs, off = new Set(), used = new Set()) {
  const pages = new Map(), out = [], at = t => t.url || t.pendingUrl || '', small = t => ({ id: t.id, title: t.title || '', url: at(t), windowId: t.windowId, groupId: t.groupId });
  for (const t of tabs) {
    if (t.incognito || off.has(t.groupId)) continue;
    if (blank(at(t))) { if (!t.active && !t.pinned && t.groupId === -1) out.push({ ...small(t), empty: true }); continue; }   // in a group, an empty tab is a task you just started
    const k = pageKey(at(t)), list = pages.get(k) || pages.set(k, []).get(k), same = list.find(set => set.some(x => at(x) === at(t) || bare(x.title) === bare(t.title))); same ? same.push(t) : list.push([t]);
  }
  const rank = t => 32 * used.has(t.id) + 16 * !!t.active + 8 * !!t.pinned + 4 * !!t.audible + 2 * (t.groupId !== -1) + (t.lastAccessed || 0) / 1e13;
  for (const set of [...pages.values()].flat()) if (set.length > 1) {
    const [keep, ...rest] = [...set].sort((a, b) => rank(b) - rank(a));
    for (const t of rest) if (!used.has(t.id) && !t.active && !t.pinned && !t.audible) out.push({ ...small(t), keep: keep.id, times: set.length });
  }
  return [...out.filter(t => !t.empty), ...out.filter(t => t.empty)];
}
export async function extras(used) {
  const [tabs, groups] = await Promise.all([chrome.tabs.query({ windowType: 'normal' }), chrome.tabGroups.query({})]);
  return findExtras(tabs, new Set(groups.filter(busy).map(g => g.id)), used);
}
export const why = t => t.empty ? 'empty' : `open ${t.times} times`;
