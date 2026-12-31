// Does a tab have anything to do with the step you're on? What you open goes with your step, unless it looks like something else. Then sift asks.
// All of it happens on your computer, from the title, the address and the words on the page. Three answers:
//   fits  - it goes in with the step's tabs
//   ask   - a feed, a show, a store, or something for another part of your life
//   quiet - your inbox, your calendar, music. it stays where it is, and nobody asks
import { closest, cleanTitle } from './tasks.js';
import { isSearch } from './read.js';
import { SUBJECTS, WAYS, FUN, low, say, place, spots } from './kinds.js';

const KINDS = { ...SUBJECTS, ...WAYS, ...FUN };
// a video, a thread or a post can be about anything, so on these only the title counts. their front pages and feeds are never part of a step
const FEED = spots(`youtube youtu.be instagram bereal tiktok facebook x.com twitter snapchat pinterest reddit tumblr threads bsky discord whatsapp messenger telegram 4chan yikyak`);
const FRONT = /^[^/]+\/?(feed(\/.*)?|home|explore(\/.*)?|foryou|following|shorts(\/.*)?|reels?(\/.*)?|browse|trending|marketplace.*|channels(\/.*)?|messages.*|direct\/.*|@[\w.-]+|r\/(memes|funny|dankmemes|askreddit|all|popular|pics|gaming|nba|nfl|soccer|teenagers|tifu|aita|amitheasshole|interestingasfuck|publicfreakout|relationships|casualconversation)\b.*)?\/?$/i;
// words that only turn up in titles made to be clicked. plain ones like "reaction" and "highlights" are left out, because chemistry and history have those too
const SILLY = say(`meme memes prank* try_not_to_laugh compilation(?!_(?:error*|unit*|flag*|fail*|target*|time|step*|process)) (?:trailer|video)_(?:\\d+_)?reaction reaction_video* reacts_to reacting_to gameplay no_commentary let'?s_play (?:game|match|season|nba|nfl|goal|extended)_highlights official_trailer teaser_trailer trailer_\\d vlog* mukbang asmr tier_list i_survived i_spent_\\d+ last_to_leave \\d+_hour_challenge (?:food|eating|spicy)_challenge funny_moments funny_cat* funny_dog* funny_animal* funny_video* funny_clip* funny_fails cat_video* cute_cat* cute_dog* viral_video* oddly_satisfying for_\\d+_minutes_straight full_movie full_episode iceberg_explained`);
// open next to anything: your inbox, your calendar, a call, music, a sign-in page
const ALONE = spots(`mail.google.com calendar.google.com meet.google.com accounts.google.com messages.google.com outlook.live.com outlook.office.com outlook.office365.com mail.yahoo.com proton.me zoom teams.microsoft.com teams.live.com slack spotify music.apple.com music.youtube.com pandora soundcloud tidal pomofocus 1password bitwarden lastpass okta duosecurity ~shibboleth ~sso ~login`);
const LOBBY = spots(`docs.google.com drive.google.com photos.google.com dropbox notion onedrive.live.com office.com evernote claude chatgpt gemini.google.com perplexity copilot.microsoft.com google bing duckduckgo`), LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|10\.|192\.168\.|[^./]+\/)/;
const HUM = say(`lo-?fi rain_sounds white_noise brown_noise study_music focus_music ambient_music study_with_me pomodoro background_music`), SIGNIN = /\b(sign|log)[ -]?(in|on)\b|single sign-?on|authenticat|captcha|just a moment|redirecting/i;
const BUYING = say(`buy buying order shop shopping gift gifts present presents ingredients groceries missing supplies materials pick_the_parts broken replace replacing repair won'?t keeps doesn'?t_work`), THING = /\b(?:new|get|need|find|pick out|upgrade|better)\b.*\b(?:laptop|computer|pc|phone|tablet|ipad|desk|chair|couch|bed|mattress|lamp|fridge|camera|headphones|earbuds|monitor|keyboard|mouse|charger|printer|tv|speaker|shoes|suit|dress|glasses|backpack|luggage|jacket|coat|clothes|costume|bike)\b/, GET = /\bget (?!my (?:life|act)|better|good|someone|help|started|done|rid|the tests|through|(?:to|in|into|out|up|back|over|an? [ab]|\d+|page \d+)\b)/, STORE = spots(`amazon walmart target ebay etsy costco samsclub`), SHOP = spots(`amazon walmart target bestbuy costco samsclub`);
const STUFF = new Set('food gift trip fitness health music home wheels housing people pets art slides clothes games'.split(' '));   // steps that can need a thing from a store. homework and job hunting don't

const DOING = say(`find pick choose get make do write call send start finish set up plan practice buy book try look compare decide sign use work go one two three four five first new best next minutes week today friday ask message read watch learn update fix put`, 'g');
const top = (m, part = 1) => { const best = Math.max(0, ...m.values()); return [...m].filter(([, n]) => n && n >= best * part).map(([k]) => k); }, count = (re, s) => new Set(s.match(re)).size;
// a step's own words can mean many things ("fix the tests", "apply", "practice"). what it's under settles which
const named = said => { const text = low(said); return new Map(Object.entries(KINDS).map(([k, x]) => [k, 2 * count(x.page, text) + count(x.step, text)]).filter(x => x[1])); };
export function stepKinds(path) {
  const own = named(path.at(-1)), over = named(path.at(-2) || ''), up = top(over, .5), both = [...own.keys()].filter(k => up.includes(k));
  const kinds = [...up, ...(both.length ? [...own].filter(([k, n]) => n > 2 || k in WAYS).map(([k]) => k) : own.keys())]; return new Set(kinds.length ? kinds : top(named(path.slice(0, -2).join(' . '))));   // "make money" at the very top says why, so it only counts when nothing else does
}
// some of what a page is about is only in its address: the name of a subreddit, or what was searched for
function extra(t) { try { const u = new URL(t.url), sub = /(^|\.)reddit\.com$/.test(u.hostname) && u.pathname.match(/^\/r\/(\w+)/)?.[1]; return sub ? sub.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\d]+/g, ' ') : isSearch(t.url) ? u.searchParams.get('q') || u.searchParams.get('search_query') || '' : ''; } catch { return ''; } }
// what a page is about, and how sure that is: a word in its title is 2, a place is 3
export function tabKinds(t) {
  const at = place(t.url), p = isSearch(t.url) ? {} : t.page || {}, feed = FEED(at), n = new Map(), add = (k, x) => n.set(k, (n.get(k) || 0) + x);
  const text = low([t.title, extra(t), ...(p.asked || []), ...(p.heads || []).slice(0, 3), p.desc || ''].join(' . ')); for (const [k, x] of Object.entries(KINDS)) add(k, 2 * count(x.page, text) + (!feed && x.at(at) ? 3 : 0));
  if (/\.edu$|\.ac\.[a-z]{2}$|\.k12\.[a-z]{2}\.us$/.test(at.host)) add('school', 1); if (/^(docs|developers?|devdocs)\.(?!google\.com$)|\.dev$|\.github\.io$/.test(at.host)) add('code', 3); if (/\.gov$/.test(at.host)) add('civic', 2);
  const what = new Map([...n].filter(([k]) => !(k in WAYS))), best = Math.max(0, ...what.values()); return { what: new Set(top(what, .5)), how: new Set([...n].filter(([k, x]) => x && k in WAYS).map(([k]) => k)), sure: best };
}

const PLAIN = new Set('shop store home news people time target discover simple monster spirit delta united bold render lever indeed unity swift nature rover chase goal goat deadline variety collider sleeper converse history medium notion slack zoom fender tide simplify levels gamma'.split(' '));   // a site's name that's also just a word
const near = (tab, path, tabs, need) => closest({ ...tab, title: `${tab.title} ${extra(tab)}` }, [{ name: 'step', tabs: [{ id: 0, url: '', title: low(path.join(' ')).replace(DOING, ' ') }, ...tabs] }], need) === 'step';
// which of your other steps a tab is for, if it's for one of them
function whose(tab, goals) {
  const { what } = tabKinds(tab), by = f => { const i = goals.findIndex(f); return i < 0 ? null : i; }; return by(g => near(tab, g.path, g.tabs || [], .3)) ?? by(g => { const k = stepKinds(g.path); return [...what].some(x => k.has(x)); });
}
// path: the step's name and what it's under. mates: the tabs it already has. others: the steps of your other goals, [{ path, tabs }]
// { is: 'fits', 'ask' or 'quiet', to: which of the others it's for, guess: nothing says it belongs, only that it could }
export function judge(path, tab, mates = [], others = []) {
  const fits = { is: 'fits' }, ask = { is: 'ask' }, quiet = { is: 'quiet' };
  const at = place(tab.url), name = low(path.join(' ')), title = low(cleanTitle(tab.title, tab.url)), feed = FEED(at), silly = SILLY.test(title), step = stepKinds(path);
  const said = at.site.length > 3 && !PLAIN.has(at.site) && new RegExp(`(?<![a-z])${at.site.replace(/[^a-z0-9]/g, '.')}(?![a-z])`).test(name);   // "post it on instagram" makes instagram part of the step
  if (feed && FRONT.test(at.where)) return said ? quiet : ask;
  if (HUM.test(title) || ALONE(at)) return quiet;
  if (said) return silly ? ask : fits;
  const { what, how, sure } = tabKinds(tab), fun = Object.keys(FUN).filter(k => what.has(k)), sink = fun.some(k => FUN[k].at(at));
  if (!(silly && feed) && [...what].some(k => step.has(k) && (!sink || KINDS[k].at(at)))) return fits;
  if (near(tab, path, silly || sink ? [] : mates, silly || sink ? .5 : feed ? .34 : undefined)) return fits;   // one word in common can be luck, so a place like this needs more
  const buys = BUYING.test(name) || THING.test(name) || GET.test(low(path.at(-1))); if (buys && !sink && (STORE(at) || step.has('gift') && !feed && /\/(dp|gp\/product|p|products?|item|itm|listing|shop|w|ip)\//.test(at.where))) return fits;
  if (SHOP(at) && step.size && !buys && ![...step].some(k => STUFF.has(k))) return ask;
  if (silly || sink || feed || fun.length && !(fun.every(k => k === 'news') && step.has('school'))) return ask;
  if (!what.size && [...how].some(k => step.has(k))) return fits;
  if (SIGNIN.test(tab.title) || LOBBY(at) && !isSearch(tab.url) && /^[^/]+\/?((document|spreadsheets|presentation|drive|new|home|chats|recents)\/?(u\/\d\/?)?(my-drive|home)?)?\/?$/.test(at.where) || LOCAL.test(at.where) && !step.has('code')) return quiet;
  if (tab.openerTabId != null && mates.some(m => m.id === tab.openerTabId)) return fits;   // you got here from one of the step's own tabs
  const to = whose(tab, others); return to != null ? { is: 'ask', to } : sure >= 3 && [...step].some(k => k in SUBJECTS) ? ask : { is: 'fits', guess: true };   // for another of your goals, or clearly for another part of life
}
export const fits = (...a) => judge(...a).is;
