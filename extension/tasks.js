// Sorting with no AI. It looks at the same things the AI does (title, address, the start of the page, what was asked in a chat)
// and joins tabs that are about the same thing, whatever site they're on. A chat goes with what the chat is about.
import { isSearch } from './read.js';
export const host = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

const STOP = new Set(`a an the and or but if every another else while until since because though of to in on at by for from with without into over under about as is are was were be been being do does did done doing have has had having i me my we our you your he she it its they them their this that these those there here what which who whom whose when where why how all any both each few more most other some such no nor not only own same so than too very can could will would should may might must just now then once also get gets got getting go goes going gone make makes made making want wants need needs use uses used using like really actually know think see look help give take tell say ask let lets keep put try tried new old good best better great top free easy first last next one two three four five per via etc vs ok okay yes im ive dont cant wont youre thats whats
home page pages site website web app apps online official menu search login log sign signup account accounts profile settings share save saved download subscribe follow following followers comment comments reply like likes view views show hide more less open close back next previous sort filter edit add remove delete copy print email mail message messages notification notifications inbox help support contact privacy terms cookie cookies policy copyright rights reserved skip main content navigation toggle loading please click here read watch play video videos image images photo photos news blog post posts article articles topic topics category categories tag tags version update updated latest today yesterday tomorrow day days week weeks month months year years hour hours minute minutes ago time date daily weekly monthly morning evening night
review reviews dashboard library recents project projects chat chats create join start started learn learning guide overview introduction intro tutorial explained explain example examples docs documentation reference api question questions answer answers people person user users student students beginner everyone anyone someone something anything everything thing things way ways lot lots
january february march april may june july august september october november december monday tuesday wednesday thursday friday saturday sunday jan feb mar apr jun jul aug sep sept oct nov dec mon tue wed thu fri sat sun am pm
claude chatgpt gemini perplexity copilot youtube reddit github gitlab google linkedin facebook instagram twitter amazon wikipedia medium notion canvas gradescope stack overflow untitled document doc sheet slides drive http https www com org net edu html index php utm`.split(/\s+/));
const PLURAL = w => w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + 'y' : w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w;
const stem = w => { w = PLURAL(w); return (w.length > 7 && w.endsWith('ship') ? w.slice(0, -4) : w.length > 6 && w.endsWith('ing') ? w.slice(0, -3).replace(/([^aeiouls])\1$/, '$1') : w).slice(0, 8); };   // 8 letters is enough to make "diagonalize" and "diagonalization" the same word

// "CS 128" and "hw 5" say more than any other words on a page, so they become single words that count extra
const NOTCODE = /^(http|iso|rfc|usb|error|top|room|usd|est|pst|cst|gmt|utc|page|part|day|week|pr|no|ver|version|step|chapter|q|fy|route|suite|ste|apt)$/i;
const codes = s => [...String(s).matchAll(/\b([A-Z]{2,5}|cs|math|phys|chem|econ|ece|stat|bio|eng|hist|psych|clcv)[ -]?(\d{3})\b/g)].filter(m => !NOTCODE.test(m[1])).map(m => `${m[1].toLowerCase()} ${m[2]}`);
const works = s => [...String(s).toLowerCase().matchAll(/\b(homework|hw|assignment|problem set|pset|lab|mp|quiz|project|exam|midterm)\s*#?(\d{1,2})\b/g)].map(m => `${/^(homework|assignment|problem set|pset|hw)$/.test(m[1]) ? 'hw' : m[1]} ${m[2]}`);
const plain = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').toLowerCase().replace(/_/g, ' ').replace(/\b([a-z])[-\u2010](?=[a-z]{3})/g, '$1_');   // p-value and t-test are one word each, written p_value in here
export const words = s => plain(s).match(/[a-z][a-z0-9+#_]*/g)?.filter(w => (w.length > 2 || w === 'ai') && !STOP.has(w)).map(stem).filter(w => w.length > 1 && !STOP.has(w)) || [];

// words that turn up in titles about anything. two tabs sharing only one of these aren't about the same thing
export const COMMON = new Set(`design designer developer development engineer engineering software system data model product service team company business market school college university class course lecture teacher program programming code coding computer science tech technology application job work
career puzzle game music story book movie show season series channel review plan list note draft template script test practice study research report paper essay analysis summary idea option tip method process result issue problem solution fix error feature change order price cost
budget money sale store shop food health house room city world country state group social public private personal general special simple quick fast full stack big small high low long short final source live real power light car phone picture style color office event member community
customer support security account payment delivery location language build buy sell learning training tool kit pack set part level point rate score number size type kind case side line file folder report board card box pick choice piece place space area center local global national international american summer winter spring fall season
stuff random misc favorite awesome amazing perfect modern classic advanced basic complete ultimate essential important interesting original popular different difference black white red blue green pink purple yellow gold silver dark man woman men women girl boy kid family friend`.split(/\s+/).map(stem));

// ---- what kind of errand it is ----
// a goal can show up in different words on every page, or only in the address. these tie the usual ones together, and none of them is a website type
const GOALS = {
  job: /\b(intern(ship)?s?|co-?ops?|resume|cv|cover letter|recruit(er|ing)|hiring|careers?|new grad|job applications?|software (development )?engineer|swe|student (worker|employment)|campus jobs?|coding interview|leetcode|neetcode)\b/i,
  hackathon: /\b(hackathons?|devpost|mlh)\b/i,
  trip: /\b(itinerary|flights?|hotels?|airbnb|visa (for|waiver|requirements?)|passport|travel(ing|ers?)?|sightseeing|day trip)\b/i,
  apartment: /\b(apartments?|landlord|lease|sublease|roommate|moving (truck|costs?)|movers)\b/i,
};
const PLACES = {
  job: /^(.+\.)?(lever\.co|greenhouse\.io|ashbyhq\.com|myworkdayjobs\.com|joinhandshake\.com|workatastartup\.com|wellfound\.com|indeed\.com|glassdoor\.com|simplify\.jobs|smartrecruiters\.com|icims\.com|jobvite\.com|workable\.com|ripplematch\.com|levels\.fyi|amazon\.jobs|leetcode\.com|neetcode\.io|hackerrank\.com|codesignal\.com)\/|^(jobs|careers)\.|^(?!github\.)[^/]+\/([\w-]+\/){0,3}(jobs?|careers?|internships?)(\/|$)/,
  hackathon: /^(.+\.)?(devpost\.com|mlh\.io)\//,
  trip: /^(.+\.)?(airbnb|booking|expedia|kayak|tripadvisor|hostelworld|skyscanner)\.com\/|^google\.com\/travel/,
  apartment: /^(.+\.)?(zillow|apartments|redfin|trulia|hotpads|streeteasy|uhaul)\.com\//,
};
const NAMES = { job: 'job apps', hackathon: 'hackathon', trip: 'trip', apartment: 'apartment' };

// ---- whose page it is ----
// sites that hold a bit of everything, so two tabs being on the same one says nothing about them
const EVERYONE = new Set(`google youtube github gitlab bitbucket reddit wikipedia amazon ebay etsy apple microsoft live office claude anthropic chatgpt openai perplexity x twitter facebook instagram linkedin tiktok snapchat pinterest discord slack
notion medium substack stackoverflow stackexchange quora coursera udemy edx khanacademy quizlet chegg instructure gradescope prairielearn piazza campuswire overleaf dropbox figma canva miro vercel netlify atlassian trello asana zoom spotify netflix hulu disneyplus max twitch
nytimes theverge cnn bbc yelp walmart target bestbuy ycombinator greenhouse lever ashbyhq myworkdayjobs joinhandshake workatastartup indeed glassdoor devpost leetcode archive gmail yahoo outlook jstor researchgate arxiv imdb fandom craigslist`.split(/\s+/));
export const site = h => { const p = h.split('.'); if (p.length < 2 || /\.(edu|gov|mil)(\.[a-z]{2})?$|\.ac\.[a-z]{2}$/.test(h)) return ''; const n = p.length > 2 && /^(co|com|net|org)$/.test(p.at(-2)) && p.at(-1).length === 2 ? 3 : 2; return EVERYONE.has(p.at(-n)) ? '' : p.slice(-n).join('.'); };   // docs.ctgt.ai -> ctgt.ai
// a page on github or a job board belongs to whoever is in its address. so does a small site's own page
function owner(url) {
  let u; try { u = new URL(url); } catch { return []; } const h = u.hostname.replace(/^www\./, ''), p = u.pathname.split('/').filter(Boolean).map(x => { try { return decodeURIComponent(x); } catch { return x; } });
  if (/^(github|gitlab)\.com$/.test(h)) return p.length > 1 && !/^(settings|orgs|topics|explore|marketplace|notifications|login|sponsors|apps|features)$/.test(p[0]) ? p.slice(0, 2) : [];
  if (/(^|\.)(lever\.co|greenhouse\.io|ashbyhq\.com)$/.test(h)) return p.slice(0, 1); if (/\/compan(y|ies)\//.test(u.pathname)) return [p[p.findIndex(x => /^compan/.test(x)) + 1] || ''];
  if (/\.(devpost\.com|myworkdayjobs\.com|github\.io|vercel\.app|netlify\.app|notion\.site|substack\.com)$/.test(h)) return [h.split('.')[0]];
  return site(h) ? [site(h).split('.')[0]] : [];
}

// drop the site's own name from a title: "Two Sum - LeetCode" is about two sum
export function cleanTitle(title, url) {
  const h = host(url), t = String(title || '').replace(/^\(\d+\+?\)\s*/, '').trim(), parts = t.split(/\s+[-–—|·•:]\s+|\s*[|]\s*/).filter(Boolean);
  if (parts.length < 2) return t;
  const site = h.replace(/[^a-z0-9]/g, ''), brand = p => { const k = p.toLowerCase().replace(/[^a-z0-9]/g, ''), ws = words(p); return k.length > 1 && (site.includes(k) || (ws.length > 0 && ws.every(w => w.length > 3 && site.includes(w))) || /^(google(docs|sheets|slides|drive|search|flights|calendar|maps)|stackoverflow|khanacademy|schoolmail|gmail|outlook)$/.test(k)); };
  return parts.filter((p, i) => i === 0 && parts.every(brand) || !brand(p)).join(' - ') || t;
}

const FUN = /\b(lofi|memes?|highlights|playlist|discover weekly|season \d+|watch now|episode|ramen|blitz|reels|for you)\b/i;
const EVERYDAY = /^(inbox\b.*|(new tab|home|calendar|messages|notifications)( \/ .*)?)$/i, FRONT = /^calendar\.|^[^/]+\/(home|feed|browse|explore|new|dashboard)?\/?$/;   // the front page of a site that has everything isn't about anything yet
// two pages under /courses/61021 are for the same class, and /courses/70011 is another one
const CLASS = /^\/(?:pl\/)?(?:courses?|course_instance|class|learn)\/([\w-]{3,})/, TAUGHT = /(^|\.)(instructure\.com|gradescope\.com|prairielearn\.(com|org)|piazza\.com|campuswire\.com|coursera\.org|edx\.org|moodle\.[\w.]+|canvas\.[\w.]+|brightspace\.com|blackboard\.com|zybooks\.com|[\w-]+\.edu)$/;
const course = url => { try { const u = new URL(url), m = TAUGHT.test(u.hostname) && u.pathname.match(CLASS); return m ? [u.hostname, m[1].toLowerCase()] : null; } catch { return null; } };

// ---- one tab -> weighted words ----
// how much each word counts depends on where it was: 2 = the title or a question you asked, 3 = a name in the address, 1 = somewhere on the page
function profile(t, seen) {
  const p = isSearch(t.url) ? {} : t.page || {}, title = cleanTitle(t.title, t.url), whose = owner(t.url), asked = (p.asked || []).join(' . '), own = new Set(words(`${title} ${asked}`));
  // a heading counts when it's about the same thing as the title, or as the page's own text when the title says nothing.
  // "about the company" and "two-factor authentication" are furniture, and a site puts the same ones on every page
  const about = own.size ? own : new Set(words(`${p.desc || ''} ${p.text || ''}`)), all = (p.heads || []).filter(h => !(seen.get(host(t.url) + h.toLowerCase()) > 1) || words(h).every(w => own.has(w))), heads = all.filter(h => words(h).some(w => about.has(w))), rest = all.filter(h => !heads.includes(h));
  const strong = `${title} . ${asked} . ${heads.join(' . ')}`, body = `${p.desc || ''} . ${rest.join(' . ')} . ${p.text || ''}`;
  let where = '', path = ''; try { const u = new URL(t.url); where = u.hostname.replace(/^www\./, '') + u.pathname; path = isSearch(t.url) ? '' : decodeURIComponent(u.pathname).replace(/[^a-zA-Z]+/g, ' ').split(' ').filter(w => w.length > 3 && w.length < 18).join(' '); } catch {}
  const w = new Map(), level = new Map(), put = (list, n, l) => { for (const x of new Set(list)) { w.set(x, w.has(x) ? Math.max(w.get(x), n) + K.again : n); level.set(x, Math.max(level.get(x) || 0, l)); } };
  put(words(body), 1, 1); put(words(path), 1, 1); put(words(title), 3, 2); put(words(asked), K.asked, 2); put(words(heads.join(' . ')), 2, 2); put(words(whose.join(' ')), 3, 3);
  const code = [...new Set(codes(strong).length ? codes(strong) : codes(body))]; put(works(body).map(x => '%' + x), 2, 1); put(works(strong).map(x => '%' + x), 2, 2);
  const row = plain(`${title} . ${asked}`).split(/[^a-z0-9+#_]+/).map(stem), pairs = new Set(row.flatMap((x, i) => COMMON.has(x) && COMMON.has(row[i + 1]) ? [`${x} ${row[i + 1]}`] : []));   // "system design" says something, even if "system" and "design" don't
  const goals = Object.keys(GOALS).filter(g => GOALS[g].test(strong) || PLACES[g].test(where)), hints = Object.keys(GOALS).filter(g => !goals.includes(g) && new Set([...body.matchAll(new RegExp(GOALS[g], 'gi'))].map(m => m[0].toLowerCase())).size > 1);
  const bare = !own.size && !goals.length && !codes(strong).length;   // "google docs", "my drive", "dashboard": a list of everything you have, not one of the things
  return { t, title, asked, heads, w, level, pairs, code, strict: codes(strong), goals, hints, site: site(host(t.url)), course: course(t.url), fun: FUN.test(strong) && !goals.length, daily: whose.length ? false : EVERYDAY.test(title) || bare && (FRONT.test(where) || ![...level.values()].some(l => l > 1)) };
}

// how much each clue counts. found by trying values against test/score.mjs
const K = { base: 26, cut: .2, weak: .85, lone: .45, goal: 4.4, hint: 2, code: 11, same: 3, half: 10, again: 1, course: 6, asked: 2.5, common: .75, plain: .2, link: .2, solo: 1.2 };
// how strongly two tabs seem to be for the same thing, 0 to 1
function build(tabs) {
  const seen = new Map(); for (const t of tabs) for (const h of new Set((t.page?.heads || []).map(h => host(t.url) + h.toLowerCase()))) seen.set(h, (seen.get(h) || 0) + 1);
  const ps = tabs.map(t => profile(t, seen)), N = ps.length, df = new Map(), sites = new Map();
  for (const p of ps) { const h = host(p.t.url); sites.set(h, [...(sites.get(h) || []), p]); }
  // words that sit on every page of a site are its menu, not what the page is about
  for (const list of sites.values()) if (list.length > 1) { const n = new Map(); for (const p of list) for (const x of p.w.keys()) if (p.level.get(x) < 2) n.set(x, (n.get(x) || 0) + 1); for (const p of list) for (const [x, c] of n) if (c >= Math.max(2, list.length * .75) && p.level.get(x) < 2) { p.w.delete(x); p.level.delete(x); } }
  for (const p of ps) for (const x of p.w.keys()) df.set(x, (df.get(x) || 0) + 1);
  const idf = x => Math.max(.05, Math.log(1 + Math.max(N, K.base) / (df.get(x) || 1)) - K.cut);
  const sim = (a, b) => {
    if (a.daily || b.daily) return 0;
    let s = 0, strong = 0, weak = 0, n = 0, rare = 0; const [m, o] = a.w.size < b.w.size ? [a, b] : [b, a];
    for (const [x, v] of m.w) { const u = o.w.get(x); if (!u) continue; const l = m.level.get(x), k = o.level.get(x); if (l < 2 && k < 2) continue; const dull = COMMON.has(x), e = Math.sqrt(u * v) * idf(x) * (dull ? K.common : 1); n++; if (!dull) rare++; if (l > 1 && k > 1) strong += e; else weak += e; }
    s = (strong + weak * K.weak * (n > 1 ? 1 : K.lone / K.weak)) * (rare || n > 2 || [...a.pairs].some(x => b.pairs.has(x)) ? 1 : K.plain);   // one word that's in a title here and somewhere on a page there is a weak reason to join two tabs
    const goal = a.goals.some(g => b.goals.includes(g)), hint = a.goals.some(g => b.hints.includes(g)) || b.goals.some(g => a.hints.includes(g)); s += goal ? K.goal : hint ? K.hint : 0;
    if (a.code.some(c => b.code.includes(c))) s += K.code;
    if (a.site && a.site === b.site) s += K.same;
    if (a.course && b.course && a.course.join() === b.course.join()) s += K.course;
    if (a.t.openerTabId != null && a.t.openerTabId === b.t.id || b.t.openerTabId != null && b.t.openerTabId === a.t.id) s += 3;
    if (a.strict.length && b.strict.length && !a.strict.some(c => b.strict.includes(c)) || a.course && b.course && a.course[0] === b.course[0] && a.course[1] !== b.course[1]) s *= .15;   // two classes are two tasks
    if (a.fun !== b.fun) s *= .3;
    return s / (s + K.half);
  };
  return { ps, sim, idf, N };
}

export function guessTasks(tabs) {
  const { ps, sim, idf, N } = build(tabs), S = ps.map((a, i) => ps.map((b, j) => i === j ? 1 : 0));
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) S[i][j] = S[j][i] = sim(ps[i], ps[j]);
  let groups = ps.map((_, i) => [i]);
  const link = (a, b) => { let s = 0; for (const i of a) for (const j of b) s += S[i][j]; return s / (a.length * b.length); };
  for (;;) {   // keep joining the two groups that are most alike, until nothing is alike enough
    let best = K.link, at = null;
    for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) { const l = link(groups[i], groups[j]); if (l > best) { best = l; at = [i, j]; } }
    if (!at) break;
    groups[at[0]] = groups[at[0]].concat(groups[at[1]]); groups.splice(at[1], 1);
  }
  // looking for a job, or a place to live, is one errand even when its pages share no words
  for (const goal of ['job', 'apartment']) { const mine = groups.filter(g => g.filter(i => ps[i].goals.includes(goal)).length >= g.length / 2); if (mine.length > 1) groups = [mine.flat(), ...groups.filter(g => !mine.includes(g))]; }
  // a tab on its own joins the group it's closest to. if it isn't close to anything, it's for later
  const real = groups.filter(g => g.length > 1), later = [];
  for (const [i] of groups.filter(g => g.length === 1)) {
    const near = real.map(g => [Math.max(...g.map(j => S[i][j])) * .6 + link([i], g) * .4, g]).sort((a, b) => b[0] - a[0])[0];
    near && near[0] > K.link * K.solo && !ps[i].fun ? near[1].push(i) : later.push(i);
  }
  const used = new Set(), out = real.sort((a, b) => b.length - a.length).map(g => ({ name: label(g.map(i => ps[i]), ps, idf, used), tabIds: g.map(i => ps[i].t.id) }));
  if (later.length) out.push({ name: 'later', tabIds: later.map(i => ps[i].t.id) });
  return out;
}

// a name you'd write yourself: the words most of the group's titles share, and other titles don't. headings only help out when no title says anything
function label(group, all, idf, used) {
  const free = n => !used.has(n), take = n => { let k = n; for (let i = 2; !free(k); i++) k = `${n} ${i}`; used.add(k); return k; }, size = group.length;
  const tally = (list, min) => { const c = new Map(); for (const x of list) c.set(x, (c.get(x) || 0) + 1); return [...c].filter(([, n]) => n >= min).sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const code = tally(group.flatMap(p => p.strict), Math.max(1, size * .25)) || tally(group.flatMap(p => p.code), Math.max(2, size * .4)), goal = tally(group.flatMap(p => p.goals), size * .4);
  if (code && !(goal && size > 5 && !group.some(p => p.strict.includes(code)))) { const work = tally(group.flatMap(p => [...p.w.keys()].filter(x => x[0] === '%')), 2); const n = work ? `${code} ${work.slice(1)}` : code; if (free(n)) return take(n); }
  const own = p => new Set([...p.w.keys()].filter(x => p.level.get(x) > 1)), inside = group.map(own), outside = all.filter(p => !group.includes(p)).map(own), scores = new Map();
  const say = heads => { for (const p of group) {
    const raw = plain(heads ? p.heads.join(' . ') : `${p.title} . ${p.asked} . ${owner(p.t.url).join(' . ')}`);
    for (const piece of raw.split(/[^a-z0-9+#_ ]+/)) {
      const ws = piece.split(' ').filter(Boolean);
      for (let n = 1; n <= 3; n++) for (let i = 0; i + n <= ws.length; i++) {
        const gram = ws.slice(i, i + n), st = gram.map(w => STOP.has(w) || w.length < 3 ? '' : stem(w)); if (!st[0] || !st[n - 1] || STOP.has(st[0]) || STOP.has(st[n - 1])) continue;
        const key = st.join(' '), real = st.filter(Boolean), c = inside.filter(q => real.every(x => q.has(x))).length, o = outside.filter(q => real.every(x => q.has(x))).length;
        const score = c / size * (c > 1 ? 1 : .35) * real.reduce((a, x) => a + idf(x), 0) / real.length * [0, 1, 1.9, 1.7][n] * (1 - Math.min(.8, o / 5));
        if (score > (scores.get(key)?.[0] || 0)) scores.set(key, [score, gram.join(' ').replace(/_/g, '-')]);
      }
    }
  } };
  say(false); if (!scores.size) say(true);
  const top = [...scores.values()].sort((a, b) => b[0] - a[0]).map(x => x[1]);
  if (goal) {
    const places = goal === 'trip' || goal === 'apartment' ? group.flatMap(p => [...new Set([...`${p.title} . ${p.asked}`.toLowerCase().matchAll(goal === 'trip' ? /\b(?:in|to|near|around|for)\s+([a-z]{4,})/g : /\b(?:in|to|near|around)\s+([a-z]{4,})/g)].map(m => m[1]))]).filter(w => !STOP.has(w) && !GOALS[goal].test(w)) : [];
    const extra = [...new Set(places)].map(w => [group.filter(p => p.w.has(stem(w))).length, w]).filter(x => x[0] > 1).sort((a, b) => b[0] - a[0])[0]?.[1] || (goal === 'trip' && top.slice(0, 3).find(w => /^[a-z]{4,}$/.test(w) && !GOALS.trip.test(w) && inside.filter(q => q.has(stem(w))).length > size / 2));
    const n = goal === 'job' ? (group.some(p => /\bintern(ship)?s?\b/i.test(p.title)) ? 'internships' : NAMES.job) : extra ? `${extra} ${NAMES[goal]}` : NAMES[goal]; if (free(n)) return take(n);
  }
  const n = (top.find(free) || top[0] || group[0].title || 'tabs').toLowerCase(); return take((n.length > 28 ? n.slice(0, 29).replace(/\s+\S*$/, '') : n).slice(0, 28).trim());
}

// names for piles somebody else made. piles: lists of tab ids
export function nameAll(piles, tabs) { const { ps, idf } = build(tabs), by = new Map(ps.map(p => [p.t.id, p])), used = new Set(); return piles.map(ids => label(ids.map(i => by.get(i)), ps, idf, used)); }

// which of the groups a tab fits, or null. groups: [{name, tabs}]
export function closest(tab, groups, sure = K.link) {
  const flat = groups.flatMap((g, k) => g.tabs.map(t => ({ t, k }))), { ps, sim } = build([tab, ...flat.map(x => x.t)]);
  const score = groups.map((g, k) => { const s = flat.flatMap((x, i) => x.k === k ? [sim(ps[0], ps[i + 1])] : []).sort((a, b) => b - a).slice(0, 3); return s.length ? s.reduce((a, b) => a + b, 0) / s.length * .5 + s[0] * .5 : 0; });
  const best = score.indexOf(Math.max(...score));
  return score[best] > sure ? groups[best].name : null;
}
