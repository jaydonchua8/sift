// What a tab is for is usually on the page, not in its address. This reads the start of each page: its description, its headings,
// the first part of the text, and in a chat with an AI, what the person asked. The text is used to sort and then dropped. It's never saved.

// everything a website wrote goes through here before an ai or a chatbot sees it: no line breaks, no letters you can't see, and nothing that looks like our own " | " and quotes, or like json or tags
export const bare = s => String(s ?? '').replace(/[\p{C}\p{Z}\p{Variation_Selector}\s\u034f\u115f\u1160\u3164\uffa0\u2800]+/gu, ' ').trim();
export const clean = (s, n) => [...bare(String(s ?? '').slice(0, n * 8)).replace(/["\u201c\u201d]/g, "'").replace(/[<>{}|`\\\s]+/g, ' ').trim()].slice(0, n).join('').trim();

// on sites like these only the title and address are used: email, messages, money, health, passwords and sign-in pages
const PRIVATE = new RegExp([
  '(^|\\.)(mail|webmail|outlook|messages|chat|voice|pay|wallet|bank|banking|secure|login|signin|auth|sso|id|accounts?|myaccount|passwords?|vault|health|patient|portal\\.health)\\.',
  '(^|\\.)(proton\\.me|protonmail|fastmail|zoho|messenger|whatsapp|telegram|discord|slack|snapchat|teams\\.microsoft|teams\\.live|signal|tinder|bumble|hinge)',
  '(^|\\.)(instagram|linkedin|facebook|x|twitter|reddit|tiktok)\\.com/(direct|messag|chat)',
  '(bank|creditunion|chase\\.com|wellsfargo|citi\\.com|capitalone|discover\\.com|americanexpress|paypal|venmo|cash\\.app|zelle|robinhood|fidelity|schwab|vanguard|etrade|coinbase|binance|kraken|mint\\.|turbotax|irs\\.gov|studentaid|fafsa|creditkarma)',
  '(mychart|patient|healthcare|kaiser|bluecross|bcbs|aetna|cigna|uhc\\.com|webmd|zocdoc|betterhelp|talkspace|planned|pharmacy|cvs\\.com|walgreens)',
  '(1password|bitwarden|lastpass|dashlane|keeper|okta|duosecurity|onelogin)',
  '(^|\\.)(hey|icloud|ally|pnc|truist|navyfederal|sofi|chime|regions|tdameritrade|webull|key|huntington|synchrony|monarchmoney|ynab|wise|affirm|klarna|experian|equifax|transunion|barclays|hsbc|dashboard\\.stripe|ssa)\\.(com|org|gov|co\\.uk)/', '^[^/]*cu\\.(org|com)/',
  '(^|\\.)(carle|clevelandclinic|labcorp|questdiagnostics|goodrx|hims|forhers|mayoclinic|teladoc|headway|psychologytoday|healthline|kp|anthem|humana|nhs|mckinley\\.illinois)\\.(com|org|co|edu|uk)/',
  '^[^/]*(shibboleth|selfservice|banner|bursar|paymybill|finaid|osfa)[^/]*\\.edu/', '\\.edu/(.*/)?(selfservice|bursar|financial-?aid)(/|$)',
  '/(log-?in|sign-?in|sso|saml2?|oauth2?|2fa|mfa|(reset|forgot|change)-?password|password-?reset)(/|\\.|$)'].join('|'), 'i');
export const isPrivate = url => { try { const u = new URL(url); return !/^chat\.(openai|deepseek|mistral|qwen|z)\./.test(u.hostname) && PRIVATE.test(u.hostname + u.pathname); } catch { return true; } };

// the text of these is never read either: things on your own network, sign-in and password pages, and more banks, health and email
const LOCAL = /^(localhost|[^.]+|.+\.(local|localhost|lan|home|internal|intranet|corp|arpa)|\[.*\]|(127|10)\.[\d.]+|192\.168\.[\d.]+|169\.254\.[\d.]+|172\.(1[6-9]|2\d|3[01])\.[\d.]+|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.[\d.]+)\.?$/i;
const SIGNIN = /\/(log-?in|sign-?in|sso|saml2?|oauth2?|authorize|2fa|mfa|otp|magic-?link|(reset|forgot|change|new)[-_]?password|password[-_/](reset|change|new|edit|forgot)|settings\/(security|billing|tokens|keys))(\/|\.|$)/i;
const MORE = /(^|\.)(ally|pnc|sofi|hsbc|barclays|santander|truist|navyfederal|usaa|td|wise|revolut|monzo|chime|klarna|affirm|stash|acorns|betterment|wealthfront|labcorp|questdiagnostics|goodrx|23andme|hims|forhers|hey|tuta|tutanota|nordpass|roboform|enpass)\.(com|co\.uk|io)$|(^|\.)icloud\.com$/i;
export const offLimits = url => { try { const u = new URL(url); return isPrivate(url) || LOCAL.test(u.hostname) || SIGNIN.test(u.pathname) || MORE.test(u.hostname); } catch { return true; } };
export const short = url => url.slice(0, 2000);   // plenty to sort by. a site can make its address millions of letters long

// a page of search results says what was searched for and nothing else about you. the results, and the boxes around them, are about other pages
const ENGINE = /^(.+\.)?(google|bing|duckduckgo|ecosia|startpage|qwant|kagi|baidu|yandex|yahoo|search\.brave)\.[a-z]{2,3}(\.[a-z]{2})?$/, FINDS = /^(.+\.)?(youtube|github|reddit|amazon|ebay|linkedin|x|twitter|facebook|pinterest|tiktok|instagram)\.[a-z]{2,3}(\.[a-z]{2})?$/;
export const isSearch = url => {
  try {
    const u = new URL(url), h = u.hostname, p = u.pathname;
    if (ENGINE.test(h)) return /^\/((do|sp|web|images|videos)\/)?search(\/|$)/.test(p) || /^\/(s|scholar|webhp)?$/.test(p) && ['q', 'p', 'text', 'wd', 'query'].some(k => u.searchParams.has(k));
    return FINDS.test(h) && /^\/(r\/\w+\/)?(search|results|s|sch)(\/|$)/.test(p) && u.search.length > 1;
  } catch { return false; }
};

// this one runs inside the page. it can't use anything from this file
function gist() {
  const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n), all = q => [...document.querySelectorAll(q)];
  const off = '[contenteditable]:not([contenteditable="false"]),[role="textbox"],textarea,nav,[role="navigation"],footer,[role="contentinfo"],aside,[role="complementary"],dialog,[role="dialog"],[role="alertdialog"],[aria-modal="true"],[aria-hidden="true"],[hidden]', ours = e => !e.closest(off);   // a heading you're typing in an editor is still something you typed
  // sites keep headings only a screen reader gets ("navigation menu", "search results"). they're squeezed into one pixel, clipped, pushed off the page or see-through
  const ready = innerWidth > 99, seen = e => {
    if (e.checkVisibility && !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    for (let n = e, i = 0; n && n !== document.body && i < 7; n = n.parentElement, i++) {
      const c = getComputedStyle(n), r = n.getBoundingClientRect(); if (/^rect\(|inset\((50|[6-9]\d|100)%/.test(`${c.clip} ${c.clipPath}`.replace('auto ', ''))) return false;
      if (c.overflow !== 'visible' && (parseFloat(c.width) < 3 || parseFloat(c.height) < 3) && (ready || c.position === 'absolute')) return false;
      if (ready && !i && (r.width < 3 || r.height < 3 || r.right < 0 || r.bottom + scrollY < 0 || parseFloat(c.fontSize) < 2)) return false;
    }
    return true;
  };
  if (all('input[type="password"],input[autocomplete="one-time-code"],input[autocomplete^="cc-"]').some(seen)) return null;   // signing in or paying, on any site
  const said = all('[data-testid="user-message"],[data-message-author-role="user"],user-query,[class*="user-query"]').filter(ours).map(e => clip(e.textContent, 220)).filter(Boolean);
  const asked = [...new Set(said.length > 4 ? [...said.slice(0, 2), ...said.slice(-2)] : said)], heads = [];
  for (const e of all('h1,h2').slice(0, 60)) { const h = heads.length < 6 && ours(e) && clip(e.textContent, 90); if (h && h.length > 3 && !heads.includes(h) && seen(e)) heads.push(h); }
  const skip = 'h1,h2,nav,header,footer,aside,script,style,noscript,template,svg,button,input,textarea,select,option,label,dialog,[contenteditable],[aria-hidden="true"],[hidden],[role="navigation"],[role="menu"],[role="menubar"],[role="dialog"],[role="search"],[role="banner"],[role="textbox"],[id*="cookie" i],[class*="cookie" i],[class*="sidebar" i],[class*="sr-only"],[class*="visually-hidden" i],[class*="visuallyhidden" i],[class*="screen-reader" i]';
  const root = document.querySelector('main,[role="main"],article') || document.body; let text = '', walked = 0;
  if (root) for (const w = document.createTreeWalker(root, 5, n => n.nodeType === 1 ? (n.matches(skip) ? 2 : 3) : n.data.trim().length > 1 ? 1 : 2); text.length < 1500 && walked++ < 1500 && w.nextNode();) text += w.currentNode.data.replace(/\s+/g, ' ').trim() + ' ';
  return { at: location.href.slice(0, 2000), desc: clip(document.querySelector('meta[name="description" i],meta[property="og:description" i]')?.content, 260), heads, asked, text: clip(text, 1500) };
}

// only a chat with an ai can say what you asked. any other page could dress its own words up as yours, and so could somebody else's shared chat
const CHAT = /^(.+\.)?(claude\.ai|chatgpt\.com|chat\.openai\.com|gemini\.google\.com|perplexity\.ai|deepseek\.com|mistral\.ai|qwen\.ai|z\.ai|grok\.com|copilot\.microsoft\.com)$/, yours = url => { try { const u = new URL(url); return CHAT.test(u.hostname) && !/^\/(share|s)\//.test(u.pathname); } catch { return false; } };
const late = ms => new Promise(r => setTimeout(r, ms, null));
// tabs -> the same tabs, each with .page when its page could be read. sleeping tabs aren't woken up for this
export async function readPages(tabs, onStep) {
  let done = 0;
  return Promise.all(tabs.map(async t => {
    let page = null;
    if (/^https?:/.test(t.url || '') && !t.discarded && t.status !== 'unloaded' && !offLimits(t.url) && !isSearch(t.url))
      page = await Promise.race([chrome.scripting.executeScript({ target: { tabId: t.id }, func: gist, injectImmediately: true }).then(r => r[0]?.result || null, () => null), late(1500)]);
    if (page) { const { at, ...rest } = page; page = offLimits(at) ? null : rest; }   // it went somewhere else meanwhile
    if (page && !yours(t.url)) page.asked = [];
    onStep?.(++done);
    return { id: t.id, title: t.title || '', url: short(t.url || t.pendingUrl || ''), openerTabId: t.openerTabId, page };
  }));
}

// the most useful few hundred letters of a page, for the AI
export function brief(t, n) {
  const p = t.page; if (!p) return '';
  if (p.asked?.length) return `they asked: ${p.asked.map(a => `"${clean(a, 220)}"`).join(' ')}`.slice(0, n);
  const parts = [p.desc, (p.heads || []).filter(h => !t.title.includes(h)).join('; '), p.text].filter(Boolean);
  const text = clean(parts.join(' / '), n); return text && `the page says: "${text}"`;
}
const CODE = /[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}|(?=[a-z_]*\d)\w{16,}(\.[\w-]+)*|eyJ[\w.-]+/gi;   // an invite, a reset link or a private share is a secret, and says nothing about the page
export const site = url => { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname.replace(/^www\./, '') + (offLimits(url) ? '' : u.pathname.replace(CODE, '*').slice(0, 60)) : u.protocol + '//' + u.host; } catch { return ''; } };   // nothing after ? or #, and only the site's name when it's off limits
