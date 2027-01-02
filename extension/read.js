// What a tab is for is usually on the page, not in its address. This reads the start of each page: its description, its headings,
// the first part of the text, and in a chat with an AI, what the person asked. The text is used to sort and then dropped. It's never saved.

// Everything a website wrote goes through here before an ai or a chatbot sees it: no line breaks, no letters you can't see,
// and nothing that looks like our own " | " and quotes, or like json or tags
export const bare = s => String(s ?? '').replace(/[\p{C}\p{Z}\p{Variation_Selector}\s\u034f\u115f\u1160\u3164\uffa0\u2800]+/gu, ' ').trim();
export function clean(s, most) {
  const plain = bare(String(s ?? '').slice(0, most * 8)).replace(/["\u201c\u201d]/g, "'").replace(/[<>{}|`\\\s]+/g, ' ').trim();
  return [...plain].slice(0, most).join('').trim();
}

// ---- private sites: email, messages, money, health, passwords, and sign-in pages ----
// Their text is never read. Only chrome's own ai and you ever see their titles, and for everybody else they're "private tab".
// No list knows every bank, so this also goes by what such a site calls itself
const any = (...parts) => new RegExp(parts.join('|'), 'i');

// by the name of the site
const PRIVATE_HOST = any(
  '(^|\\.)(mail|e-?mail|webmail|outlook|messages|chat|voice|pay|wallet|bank|banking|secure|log-?in|sign-?in|auth|sso|shib|idp|id|appleid|accounts?|myaccount|passwords?|vault|health|patient|mychart)\\.',
  '(^|\\.)(proton\\.me|protonmail|fastmail|zoho|messenger|whatsapp|telegram|discord|slack|snapchat|teams\\.microsoft|teams\\.live|signal|tinder|bumble|hinge)',
  '(?<!data|world|food|quest|question|test|word|blood|seed|power)bank', '^[^/]*cu\\.(org|com)$', 'creditunion|shibboleth',
  '(^|\\.)(chase|citi|discover|td|53|bmo|key|regions|huntington|synchrony|barclays|santander|hsbc|ally|pnc|truist|sofi|chime|wise|affirm|klarna|experian|equifax|transunion|ynab|monarchmoney)\\.(com|co\\.uk)$',
  'wellsfargo|capitalone|americanexpress|navyfederal|usaa|paypal|venmo|cash\\.app|zelle|robinhood|fidelity|schwab|vanguard|etrade|tdameritrade|webull|coinbase|binance|kraken|revolut|monzo',
  '(^|\\.)mint\\.|turbotax|irs\\.gov|ssa\\.gov|studentaid|fafsa|creditkarma|dashboard\\.stripe',
  'mychart|patient|healthcare|athena(health|net)|onemedical|carefirst|kaiser|bluecross|bcbs|aetna|cigna|uhc\\.com|anthem\\.|humana|webmd|zocdoc|betterhelp|talkspace|planned|pharmacy|cvs\\.com|walgreens',
  '(^|\\.)(carle|clevelandclinic|labcorp|questdiagnostics|goodrx|hims|forhers|mayoclinic|teladoc|headway|psychologytoday|healthline|kp|nhs|mckinley\\.illinois|23andme)\\.(com|org|co|edu|uk)',
  '1password|bitwarden|lastpass|dashlane|keeper|okta|duosecurity|onelogin|nordpass|roboform|enpass',
  '(^|\\.)(hey|icloud|tuta|tutanota|stash|acorns|betterment|wealthfront)\\.com$', '^[^/]*(selfservice|banner|bursar|paymybill|finaid|osfa)[^/]*\\.edu$',
);
// by where you are on it
const PRIVATE_PATH = any(
  '(^|\\.)(instagram|linkedin|facebook|x|twitter|reddit|tiktok)\\.com/(direct|messag|chat)',
  '\\.edu/(.*/)?(selfservice|bursar|financial-?aid)(/|$)',
);
const AI_CHAT = /^chat\.(openai|deepseek|mistral|qwen|z)\./;   // "chat." is a private name everywhere else

// signing in and changing passwords, on any site
const SIGNIN = /\/(log-?in|sign-?in|sso|saml2?|oauth2?|authorize|2fa|mfa|otp|magic-?link|(reset|forgot|change|new)[-_]?password|password[-_/]?(reset|change|new|edit|forgot)|settings\/(security|billing|tokens|keys))(\/|\.|$)/i;
// things on your own network
const LOCAL = new RegExp('^(localhost|[^.]+|.+\\.(local|localhost|lan|home|internal|intranet|corp|arpa)|\\[.*\\]|(127|10)\\.[\\d.]+|192\\.168\\.[\\d.]+|169\\.254\\.[\\d.]+'
  + '|172\\.(1[6-9]|2\\d|3[01])\\.[\\d.]+|100\\.(6[4-9]|[7-9]\\d|1[01]\\d|12[0-7])\\.[\\d.]+)\\.?$', 'i');

export function isPrivate(url) {
  try {
    const { hostname: host, pathname: path } = new URL(url);
    return SIGNIN.test(path) || (!AI_CHAT.test(host) && PRIVATE_HOST.test(host)) || PRIVATE_PATH.test(host + path);
  } catch { return true; }
}
// private, or on your own network. the text of these is never read
export function offLimits(url) {
  try { return isPrivate(url) || LOCAL.test(new URL(url).hostname); } catch { return true; }
}
export const signsIn = url => { try { return SIGNIN.test(new URL(url).pathname); } catch { return false; } };   // "log in with facebook" isn't a distraction

// ---- pages of search results ----
// one says what was searched for and nothing else about you. the results, and the boxes around them, are about other pages
const ENGINE = /^(.+\.)?(google|bing|duckduckgo|ecosia|startpage|qwant|kagi|baidu|yandex|yahoo|search\.brave)\.[a-z]{2,3}(\.[a-z]{2})?$/;
const FINDS = /^(.+\.)?(youtube|github|reddit|amazon|ebay|linkedin|x|twitter|facebook|pinterest|tiktok|instagram)\.[a-z]{2,3}(\.[a-z]{2})?$/;
export function isSearch(url) {
  try {
    const u = new URL(url), host = u.hostname, path = u.pathname;
    if (ENGINE.test(host)) {
      if (/^\/((do|sp|web|images|videos)\/)?search(\/|$)/.test(path)) return true;
      return /^\/(s|scholar|webhp)?$/.test(path) && ['q', 'p', 'text', 'wd', 'query'].some(k => u.searchParams.has(k));
    }
    return FINDS.test(host) && /^\/(r\/\w+\/)?(search|results|s|sch)(\/|$)/.test(path) && u.search.length > 1;
  } catch { return false; }
}

// ---- reading ----
// this one runs inside the page. it can't use anything from this file
function gist() {
  const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n), all = q => [...document.querySelectorAll(q)];
  const around = 'nav,[role="navigation"],footer,[role="contentinfo"],aside,[role="complementary"],dialog,[role="dialog"],[role="alertdialog"],[aria-modal="true"],[aria-hidden="true"],[hidden]';
  const typing = '[contenteditable]:not([contenteditable="false"]),[role="textbox"],textarea';   // a heading you're typing in an editor is still something you typed
  const ours = e => !e.closest(`${typing},${around}`), ready = innerWidth > 99;
  // sites keep headings only a screen reader gets ("navigation menu", "search results"). they're squeezed into one pixel, clipped, pushed off the page or see-through
  const seen = e => {
    if (e.checkVisibility && !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    for (let n = e, i = 0; n && n !== document.body && i < 7; n = n.parentElement, i++) {
      const c = getComputedStyle(n), r = n.getBoundingClientRect();
      if (/^rect\(|inset\((50|[6-9]\d|100)%/.test(`${c.clip} ${c.clipPath}`.replace('auto ', ''))) return false;
      if (c.overflow !== 'visible' && (parseFloat(c.width) < 3 || parseFloat(c.height) < 3) && (ready || c.position === 'absolute')) return false;
      if (ready && !i && (r.width < 3 || r.height < 3 || r.right < 0 || r.bottom + scrollY < 0 || parseFloat(c.fontSize) < 2)) return false;
    }
    return true;
  };
  if (all('input[type="password"],input[autocomplete="one-time-code"],input[autocomplete^="cc-"]').some(seen)) return null;   // signing in or paying, on any site

  const said = all('[data-testid="user-message"],[data-message-author-role="user"],user-query,[class*="user-query"]').filter(ours).map(e => clip(e.textContent, 220)).filter(Boolean);
  const asked = [...new Set(said.length > 4 ? [...said.slice(0, 2), ...said.slice(-2)] : said)], heads = [];
  for (const e of all('h1,h2').slice(0, 60)) {
    const h = heads.length < 6 && ours(e) && clip(e.textContent, 90);
    if (h && h.length > 3 && !heads.includes(h) && seen(e)) heads.push(h);
  }
  const skip = ['h1,h2,nav,header,footer,aside,script,style,noscript,template,svg,button,input,textarea,select,option,label,dialog,[contenteditable],[aria-hidden="true"],[hidden]',
    ...['navigation', 'menu', 'menubar', 'dialog', 'search', 'banner', 'textbox'].map(r => `[role="${r}"]`), '[id*="cookie" i]',
    ...['cookie', 'sidebar', 'sr-only', 'visually-hidden', 'visuallyhidden', 'screen-reader'].map(c => `[class*="${c}" i]`)].join();
  const root = document.querySelector('main,[role="main"],article') || document.body;
  let text = '';
  if (root) {
    const walk = document.createTreeWalker(root, 5, n => n.nodeType === 1 ? (n.matches(skip) ? 2 : 3) : n.data.trim().length > 1 ? 1 : 2);
    for (let i = 0; text.length < 1500 && i < 1500 && walk.nextNode(); i++) text += walk.currentNode.data.replace(/\s+/g, ' ').trim() + ' ';
  }
  const desc = document.querySelector('meta[name="description" i],meta[property="og:description" i]')?.content;
  return { at: location.href.slice(0, 2000), desc: clip(desc, 260), heads, asked, text: clip(text, 1500) };
}

// only a chat with an ai can say what you asked. any other page could dress its own words up as yours, and so could somebody else's shared chat
const CHAT = /^(.+\.)?(claude\.ai|chatgpt\.com|chat\.openai\.com|gemini\.google\.com|perplexity\.ai|deepseek\.com|mistral\.ai|qwen\.ai|z\.ai|grok\.com|copilot\.microsoft\.com)$/;
const yours = url => { try { const u = new URL(url); return CHAT.test(u.hostname) && !/^\/(share|s)\//.test(u.pathname); } catch { return false; } };
const late = ms => new Promise(r => setTimeout(r, ms, null));
const LONGEST = 2000;   // plenty to sort by. a site can make its address millions of letters long

// tabs -> the same tabs, each with .page when its page could be read. sleeping tabs aren't woken up for this, and without permission there's only the title and address
export async function readPages(tabs) {
  const mayRead = t => /^https?:/.test(t.url || '') && !t.discarded && t.status !== 'unloaded' && !offLimits(t.url) && !isSearch(t.url);
  const read = t => chrome.scripting.executeScript({ target: { tabId: t.id }, func: gist, injectImmediately: true }).then(r => r[0]?.result || null, () => null);
  return Promise.all(tabs.map(async t => {
    let page = mayRead(t) ? await Promise.race([read(t), late(1500)]) : null;
    if (page) { const { at, ...rest } = page; page = offLimits(at) ? null : rest; }   // it went somewhere else meanwhile
    if (page && !yours(t.url)) page.asked = [];
    return { id: t.id, title: t.title || '', url: (t.url || t.pendingUrl || '').slice(0, LONGEST), openerTabId: t.openerTabId, page };
  }));
}

// the most useful few hundred letters of a page, for the AI
export function brief(t, most) {
  const p = t.page;
  if (!p) return '';
  if (p.asked?.length) return `they asked: ${p.asked.map(a => `"${clean(a, 220)}"`).join(' ')}`.slice(0, most);
  const heads = (p.heads || []).filter(h => !t.title.includes(h)).join('; '), text = clean([p.desc, heads, p.text].filter(Boolean).join(' / '), most);
  return text && `the page says: "${text}"`;
}
// the address for the AI. nothing after ? or #, and only the site's name when it's private.
// an invite, a reset link or a private share is a secret, and says nothing about the page
const SECRET = /[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}|(?=[a-z_]*\d)\w{16,}(\.[\w-]+)*|eyJ[\w.-]+/gi;
export function site(url) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return `${u.protocol}//${u.host}`;
    return u.hostname.replace(/^www\./, '') + (offLimits(url) ? '' : u.pathname.replace(SECRET, '*').slice(0, 60));
  } catch { return ''; }
}
