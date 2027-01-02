// The browser window on the home page. It plays what sift does to your tabs, one scene for each part of the page.
// Every tab is one thing that moves from the strip to the pile to the tree and back, so you can follow it with your eyes.
import { layout, path, grown, LEAF, HEX } from './lib/grove.js';
import { spring, springs } from './lib/spring.js';
import { bloom } from './lib/bloom.js';

// ---- the example: somebody's friday ----
const BRANCHES = [
  { id: 'math', name: 'math homework', color: 'blue', leaves: [{ id: 'khan', do: 'finish the module', at: 'khanacademy.org' }, { id: 'canvas', do: 'submit homework 5', at: 'canvas.com' }] },
  { id: 'dinner', name: 'make dinner', color: 'orange', leaves: [{ id: 'rice', do: 'pick a recipe', at: 'allrecipes.com' }, { id: 'cart', do: 'order the groceries', at: 'instacart.com' }] },
  { id: 'job', name: 'summer job', color: 'green', leaves: [{ id: 'resume', do: 'update my resume', at: 'docs.google.com' }, { id: 'intern', do: 'apply to the internship', at: 'linkedin.com' }] },
];
const LEAVES = BRANCHES.flatMap(b => b.leaves.map(l => ({ ...l, branch: b })));
// title, letter and color of its icon, and where it ends up: a leaf, the pile for later, or the trash because it's a copy
const TABS = [
  ['r/MechanicalKeyboards', 'r', '#f0560d', 'later'], ['Eigenvectors | Khan Academy', 'k', '#14a085', 'khan'], ['New Tab', '', '#b9b3ac', 'copy'],
  ['Easy Fried Rice Recipe', 'a', '#e8702a', 'rice'], ['lofi beats to study to', 'y', '#e02f2f', 'later'], ['Resume - Google Docs', 'd', '#3b78e7', 'resume'],
  ['Shoes on sale', 's', '#26211d', 'later'], ['Homework 5: Eigenvalues', 'c', '#d64027', 'canvas'], ['Resume - Google Docs', 'd', '#3b78e7', 'copy'],
  ['LED Desk Lamp', 'a', '#333d47', 'later'], ['Software Engineer Intern', 'l', '#1f62b5', 'intern'], ['Capybara - Wikipedia', 'w', '#6b6b6b', 'later'],
  ['Your cart - Instacart', 'i', '#0a8f3c', 'cart'], ['New Tab', '', '#b9b3ac', 'copy'], ['Morning news', 'n', '#8a4b2a', 'later'], ['Cheap flights in March', 'f', '#4a7fe0', 'later'],
  ['how to get a stain out', 'g', '#3f8f5a', 'later'], ['Homework 5: Eigenvalues', 'c', '#d64027', 'copy'], ['best pho near me', 'm', '#2f8f83', 'later'], ['Untitled spreadsheet', 's', '#1d8a4a', 'later'],
];
const SITE = { r: 'reddit.com', k: 'khanacademy.org', y: 'youtube.com', d: 'docs.google.com', s: 'zappos.com', c: 'canvas.com', l: 'linkedin.com', w: 'en.wikipedia.org', i: 'instacart.com', n: 'apnews.com', f: 'google.com', g: 'google.com', m: 'google.com' };
const GRAM = ['Instagram', 'i', '#c13584', 'gram'], MANY = to => TABS.filter(t => t[3] === to).length, copies = TABS.filter(t => t[3] === 'copy' && t[1]).length;   // opened later on, in the middle of homework
const FACE = '<svg viewBox="0 0 92 92"><rect width="92" height="92" rx="24" fill="#141210"/><path d="M0 68V60C14 60 12 28 32 28H60C80 28 78 60 92 60V68A24 24 0 0 1 68 92H24A24 24 0 0 1 0 68Z" fill="#fff"/><ellipse cx="38" cy="48" rx="4.8" ry="7.6" fill="#141210"/><ellipse cx="55" cy="48" rx="4.8" ry="7.6" fill="#141210"/></svg>';
const icon = ([, letter, color]) => `<i class="ic" style="background:${color}">${letter}</i>`;
const spread = i => { const x = Math.sin(i * 127.1 + 3.3) * 43758.5453; return x - Math.floor(x); };   // the same mess every time
const paint = (e, color) => { e.style.setProperty('--c', color); if (color === HEX.orange) e.style.color = '#141210'; };   // white on orange is hard to read, and chrome writes it dark too
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

const HTML = `
<div class="strip"><svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7"/></svg></div>
<div class="bar"><svg viewBox="0 0 24 24"><path d="M19 12H6M11 6l-6 6 6 6"/></svg><svg viewBox="0 0 24 24" class="dim"><path d="M5 12h13M13 6l6 6-6 6"/></svg><svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.1-5M19 4v4h-4"/></svg><span class="url"></span><span class="ext">${FACE}</span></div>
<div class="page">
  <p class="top"><span></span><em>undo</em></p>
  <svg class="wood"><g class="limbs"></g><g class="bed"></g></svg>
  <div class="words"></div>
  <div class="pile"><span></span></div>
  <svg class="can" viewBox="0 0 100 104"><path class="w" d="M21 21 29 99M36 22.6 40 100M50 23v77M64 22.6 60 100M79 21 71 99M9.4 40Q50 49 90.6 40M12.2 61Q50 70 87.8 61M15 82Q50 90 85 82"/><path d="M6 14 17 94q1 7 8 7h50q7 0 8-7L94 14"/><ellipse cx="50" cy="14" rx="44" ry="9"/></svg>
  <p class="binned"></p>
  <div class="p pick"><b>which ai should sort them?</b><div><span data-ai="claude">claude</span><span data-ai="chatgpt">chatgpt</span><span data-ai="gemini">gemini</span><span data-ai="chrome">chrome's own<small>no account</small></span></div></div>
  <div class="p add"><b>add sift to claude</b><small>it gets the titles of your tabs, and nothing else.</small><em class="main yes">add</em></div>
  <div class="p site lesson"><b>Eigenvalues and eigenvectors</b><ul><li class="ok">What is an eigenvector?</li><li class="ok">Finding eigenvalues</li><li>Practice: 2 x 2 matrices</li></ul></div>
  <div class="p site feed"><i></i><i></i><i></i><i></i><i></i><i></i></div>
  <div class="p site shop"><b>Shoes on sale</b><i></i><i></i><i></i><i></i><i></i><i></i></div>
  <div class="p hold">${FACE.replace('<rect width="92" height="92" rx="24" fill="#141210"/>', '')}<b></b><span></span><div><em class="main back">back to it</em><em class="brk">take a break</em></div><div class="mins"><em>5 min</em><em>10 min</em><em>15 min</em></div><u>i need instagram for this</u></div>
  <div class="p side"><span class="tag" style="--c:${HEX.blue}">math homework</span><b></b><small></small><div><em class="main done">done, close the tab</em><em class="rest">take a break</em></div></div>
  <div class="p card"><b></b><small></small><em class="main start">start</em></div>
</div>
<div class="tabs"></div>
<div class="ask"><b></b><button type="button" tabindex="-1" class="go">sort my tabs</button></div>
<div class="tip"><b></b><small></small></div><p class="cap"></p>
<svg class="hand" viewBox="0 0 24 24"><path d="M4 2.5v17l4.6-4.1 3 6.400 3-1.400-3-6.300 6.200-.5z"/></svg>`;

export function stage(el, { still = false } = {}) {
  el.innerHTML = HTML;
  const $ = s => el.querySelector(s), on = (s, yes) => $(s).classList.toggle('on', yes), put = (s, text) => { $(s).textContent = text; };
  const S = { w: 0, h: 0, strip: 40, bar: 38, tree: null, words: true };
  const grow = spring(0, { stiff: 26, damp: 11 }), air = spring(0, { stiff: 16, damp: 8 }), shade = spring(1, { stiff: 60, damp: 16 }), hand = springs({ x: 0, y: 0, o: 0 }, { stiff: 46, damp: 13.5 });

  // ---- the things that move ----
  const tabs = [...TABS, GRAM].map((t, i) => {
    const e = document.createElement('div'); e.className = 'tb'; const leaf = LEAVES.find(l => l.id === t[3]), color = leaf ? HEX[leaf.branch.color] : '';
    e.innerHTML = `<div class="fr">${icon(t)}<span>${t[0]}</span><b>×</b></div>${leaf ? `<div class="lf"><svg viewBox="-30 -52 60 60"><path d="${LEAF}" style="--c:${color}"/></svg>${icon(t)}</div>` : ''}`;
    $('.tabs').append(e);
    return { i, e, to: t[3], leaf, front: e.firstChild, back: e.children[1], s: springs({ x: 0, y: 0, w: 40, h: 30, r: 0, f: 0, o: 1, k: 1 }, { stiff: 70, damp: 14.5 }) };
  });
  const me = document.createElement('div'); me.className = 'tb me'; me.innerHTML = `<div class="fr">${FACE}<span>sift</span></div>`; $('.tabs').append(me);
  const OPEN = LEAVES[0].do, groups = [...BRANCHES.map(b => [b.name, HEX[b.color]]), ['later', HEX.grey], [OPEN, HEX.blue]].map(([name, color]) => { const e = document.createElement('span'); e.className = 'tag'; e.textContent = name; paint(e, color); $('.tabs').append(e); return { e, name, s: springs({ x: 0, o: 0, k: .6 }, { stiff: 90, damp: 15 }), w: 0 }; });
  const minis = TABS.map((t, i) => { const e = document.createElement('i'); e.className = 'ic mini'; e.style.background = t[2]; e.textContent = t[1]; e.style.transitionDelay = `${i * 14}ms`; $('.tabs').append(e); return e; });   // the strip's own little icons, while the tabs themselves lie in the page
  const opened = groups.pop(), all5 = [...groups, opened];   // opened: the group of the leaf you started
  const words = new Map(LEAVES.map(l => { const e = document.createElement('div'); e.className = 'tx'; e.innerHTML = `<b>${l.do}</b><small>${l.at}</small>`; $('.words').append(e); return [l.id, { e, o: spring(0, { stiff: 60, damp: 15 }) }]; }));
  const names = new Map(BRANCHES.map(b => { const e = document.createElement('span'); e.className = 'tag'; e.textContent = b.name; paint(e, HEX[b.color]); $('.words').append(e); return [b.id, { e, o: spring(0, { stiff: 60, damp: 13 }) }]; }));
  let limbs = [], lit = new Set(), dim = '';   // dim: what to look at right now. a branch, a leaf, or nothing

  // ---- where things go ----
  const P = () => ({ x: 0, y: S.strip + S.bar, w: S.w, h: S.h - S.strip - S.bar });
  const small = () => S.w < 560, low = () => !small() && S.h < 545, left = () => small() ? 42 : 46, mine = () => small() ? 34 : 78;
  function measure() {
    S.w = el.clientWidth; S.h = el.clientHeight; S.strip = small() ? 34 : 40; S.bar = small() ? 32 : 38; el.style.setProperty('--strip', S.strip + 'px'); el.style.setProperty('--bar', S.bar + 'px');
    el.classList.toggle('small', small()); el.classList.toggle('low', low()); S.words = S.w >= 600;
    const p = P(), head = small() ? 38 : 52; S.tree = layout(BRANCHES, { w: p.w, h: p.h - head, ...(S.words ? { most: 168, least: 96, tight: S.w < 900 } : S.w < 440 ? { most: 0, least: 0 } : { most: 40, least: small() ? 14 : 28 }) }); S.head = head;
    const g = $('.limbs'); g.innerHTML = S.tree.limbs.map(l => `<path d="${path(l.p)}" stroke-width="${l.width.toFixed(1)}" pathLength="1" data-b="${l.branch || ''}"/>`).join(''); g.setAttribute('transform', `translate(0 ${head})`); $('.bed').setAttribute('transform', `translate(0 ${head})`); limbs = [...g.children];
    for (const l of S.tree.leaves) { const x = words.get(l.id); x.e.style.cssText = `top:${l.cy + head}px;width:${l.room}px;${l.side > 0 ? `left:${l.tx}px` : `left:${l.tx - l.room}px;text-align:right`}`; x.e.hidden = !S.words; }
    for (const q of S.tree.pills) { const x = names.get(q.id); x.e.style.left = q.x + 'px'; x.e.style.top = q.y + head + 'px'; x.shift = q.side === 0 || !S.words ? '-50%' : q.side > 0 ? '-14px' : 'calc(-100% + 14px)'; }
    $('.bed').innerHTML = ''; for (const q of all5) q.w = q.e.offsetWidth;
  }
  // the little icons: in the strip, or folded into their groups
  function small20(where) {
    for (const [i, e] of minis.entries()) { const t = tabs[i], g = groups.find(g => g.name === (t.leaf?.branch.name || 'later')), p = at.strip(t); e.style.opacity = where === 'strip' ? 1 : 0; e.style.transform = `translate(${where === 'groups' ? g.s.all.x.to + (small() ? 7 : g.w / 2) : p.x}px,${p.y}px) translate(-50%,-50%) scale(${where === 'strip' ? (small() ? .6 : 1) : .3})`; }
  }
  const leafOf = t => S.tree.leaves.find(l => l.id === t.to), count = TABS.length;
  // at the very beginning there are too many tabs for the window, so some of them float half outside of it. in parts of its width and height, around the card in the middle
  const LOOSE = [[.085, .2], [.3, .215], [.6, .2], [1.0, .17], [.83, .245], [.17, .335], [.42, .3], [.7, .345], [1.01, .4], [.075, .475], [.19, .6], [.865, .5], [1.0, .655], [.085, .745], [.275, .79],
    [.52, .775], [.78, .74], [.42, .925], [.13, .925], [.68, .915]];
  const at = {
    strip: t => { const from = left() + mine() + 6, each = (S.w - from - 14) / count; return { x: from + each * (t.i + .5), y: S.strip / 2 + 3, w: each - 2, h: S.strip - 12, r: 0, f: 0, o: 1, k: 1 }; },
    mess: t => { const from = left() + 2, each = (S.w - from - 14) / count; return { x: from + each * (t.i + .5), y: S.strip / 2 + 3, w: each - 2, h: S.strip - 12, r: 0, f: 0, o: 1, k: 1 }; },
    pile: t => { const p = P(), cols = small() ? 2 : 4, rows = Math.ceil(count / cols), c = t.i % cols, r = Math.floor(t.i / cols), w = small() ? 148 : Math.min(190, p.w / cols - 14); return { x: p.w * (c + .5) / cols + (spread(t.i + 3) - .5) * 40, y: p.y + p.h * (.14 + .74 * (r + .5) / rows) + (spread(t.i + 9) - .5) * 26, w, h: small() ? 28 : 34, r: (spread(t.i + 20) - .5) * 26, f: 0, o: 1, k: 1 }; },
    loose: t => {
      if (small()) return at.pile(t);
      const [u, v] = LOOSE[t.i], w = clamp(S.w * .205, 128, 196), c = $('.ask'), x = S.w * u, mid = (S.h + S.strip + S.bar) / 2; let y = S.h * v;
      if (Math.abs(x - S.w / 2) < (c.offsetWidth + w) / 2 - 6) { const far = c.offsetHeight / 2 + 32; if (Math.abs(y - mid) < far) y = mid + (y < mid ? -far : far); }   // not behind the card
      return { x, y, w, h: 36, r: (spread(t.i + 20) - .5) * 22, f: 0, o: 1, k: 1 };
    },
    leaf: t => { const l = leafOf(t); return { x: l.cx, y: l.cy + S.head + P().y, w: 44, h: 34, r: 0, f: 1, o: 1, k: S.tree.size }; },
    later: t => { const j = tabs.filter(x => x.to === 'later').indexOf(t), b = small(), l = low(), row = j < 4 ? 0 : j < 7 ? 1 : 2, c = j - [0, 4, 7][row], z = b ? 20 : l ? 22 : 29; return { x: (b ? 16 : l ? 32 : 36) + (c + row * .5) * (z + 2), y: S.h - (b ? 15 : l ? 20 : 27) - row * (z - 1), w: z, h: z, r: (spread(t.i + 40) - .5) * 20, f: 0, o: 1, k: 1 }; },
    gone: () => ({ x: S.w - (small() ? 30 : 48), y: S.h - (small() ? 30 : 42), w: 30, h: 26, r: 220, f: 0, o: 0, k: .3 }),
    front: () => { const w = small() ? 84 : S.w < 900 ? 118 : 176, g = small() ? 34 : groups[0].w + opened.w; return { x: left() + mine() + 20 + g + w / 2, y: S.strip / 2 + 3, w, h: S.strip - 10, r: 0, f: 0, o: 1, k: 1 }; },
  };
  // right next to the tab that's open, where a new one shows up
  at.next = () => { const f = at.front(), w = small() ? 34 : 112; return { ...f, x: f.x + f.w / 2 + 5 + w / 2, w }; };
  const send = (t, where, more) => t.s.go(at[where](t), more), all = (where, more) => { for (const t of tabs) t.to === 'gram' ? t.s.go({ o: 0 }) : send(t, where, more); };
  const home = (t, more) => t.to === 'gram' ? t.s.go({ o: 0 }) : send(t, t.leaf ? 'leaf' : t.to === 'later' ? 'later' : 'gone', more);
  const byBranch = id => tabs.filter(t => t.leaf?.branch.id === id);
  function strip(show, open = '', extra = 0) {   // the folded groups up in the strip, and the one that's open
    let x = left() + mine() + 8; const put = (g, yes) => { const w = small() ? 14 : g.w, fits = x + w < S.w - 6; g.s.go({ x, o: yes && fits ? 1 : 0, k: yes ? 1 : .6 }); x += w + 6; };
    for (const g of groups) { put(g, show); if (g.name === open) { put(opened, true); x += at.front().w + 8 + extra; } } if (!open) opened.s.go({ o: 0, k: .6 });
  }

  // ---- little things scenes do ----
  const clear = keep => { air.to = 0; el.classList.remove('loose'); binned(); for (const t of tabs) t.e.classList.remove('front'); cap(); point(); small20(); el.classList.remove('bare'); for (const s of ['.ask', '.pick', '.add', '.lesson', '.feed', '.shop', '.hold', '.side', '.card', '.mins']) if (!keep?.includes(s)) on(s, false); el.classList.remove('night', 'flowers'); for (const e of el.querySelectorAll('.hit,.sel')) e.classList.remove('hit', 'sel'); };
  const url = text => put('.url', text), top = (text, undo) => { put('.top span', text || ''); on('.top', !!text); $('.top em').hidden = !undo; }, binned = text => { put('.binned', text || ''); on('.binned', !!text); };
  const cap = text => { if (text) put('.cap', text); on('.cap', !!text); };
  function point(i) {   // the mouse stops on a tab, and chrome says what it is
    on('.tip', i >= 0); for (const t of tabs) { const hit = t.i === i; t.e.classList.toggle('hover', hit); if (scene === 'mess' && t.to !== 'gram') t.s.go({ k: hit ? 1.22 : 1 }); } if (!(i >= 0)) return;
    const [title, letter] = TABS[i], x = at.mess(tabs[i]).x; put('.tip b', title); put('.tip small', SITE[letter] || ''); const w = $('.tip').offsetWidth; $('.tip').style.left = clamp(x - w / 2, 8, S.w - w - 8) + 'px';
  }
  const over = i => reach({ x: at.mess(tabs[i]).x, y: S.strip / 2 + 6 }, { stiff: 60, damp: 14.5 });
  const look = what => { dim = what || ''; };
  const sorted = yes => { grow.to = yes ? 1 : 0; for (const [, x] of words) x.o.to = yes ? 1 : 0; for (const [, x] of names) x.o.to = yes ? 1 : 0; on('.pile', yes); on('.can', yes); };
  const tree = () => { clear(); me.classList.add('cur'); url('sift'); shade.to = 1; for (const t of tabs) home(t); sorted(true); strip(true); };
  const fill = (...ids) => { lit = new Set(ids); for (const t of tabs) t.e.classList.toggle('lit', !!t.leaf && lit.has(t.to)); };
  const spot = s => { const a = el.getBoundingClientRect(), b = $(s).getBoundingClientRect(), z = a.width / el.offsetWidth || 1; return { x: (b.left - a.left + b.width * .62) / z, y: (b.top - a.top + b.height * .62) / z }; };
  const reach = (where, more) => hand.go({ ...(typeof where === 'string' ? spot(where) : where), o: 1 }, more), rest = () => hand.go({ o: 0 });
  const tap = s => { $('.hand').classList.remove('tap'); void $('.hand').getBoundingClientRect(); $('.hand').classList.add('tap'); if (s) $(s).classList.add('hit'); };
  const tabTo = (id, where, more) => { for (const t of tabs) if (t.to === id) send(t, where, more); }, leafAt = id => { const l = S.tree.leaves.find(x => x.id === id); return { x: l.cx + 8, y: l.cy + S.head + P().y + 10 }; };
  function card(id, plain = false) { const l = S.tree.leaves.find(x => x.id === id), d = LEAVES.find(x => x.id === id), c = $('.card'), w = c.offsetWidth, x = small() ? (S.w - w) / 2 : clamp(l.cx - w / 2 + 40, 10, S.w - w - 10); put('.card b', d.do); put('.card small', d.at); $('.start').hidden = plain; c.style.left = x + 'px'; c.style.top = clamp(l.cy + S.head + 32, 10, P().h - c.offsetHeight - 10) + 'px'; on('.card', true); }
  const front = id => { for (const t of tabs) t.e.classList.toggle('front', t.to === id); };
  const beside = (id, more = '') => { const d = LEAVES.find(x => x.id === id); put('.side b', d.do); put('.side small', more || d.at); on('.side', true); };
  function flowers() {
    const bed = $('.bed'), paths = S.tree.limbs.map((l, i) => [limbs[i], l.kind === 'trunk' ? 0 : l.part === 'stem' ? 2 : l.kind === 'twig' ? 3 : 1, l.kind === 'twig' ? 'leaf' : l.part === 'stem' ? 'fork' : '']);
    bed.innerHTML = bloom(paths, S.tree.size * (S.words ? .82 : .62), 'cherry').html; void bed.getBoundingClientRect(); el.classList.add('flowers');
  }

  // ---- the scenes. start: how everything stands when it begins, from wherever things were. then what happens, in milliseconds ----
  const TIDY = `your ${count} tabs are sorted.`;
  const SCENES = {
    sort: { len: 13400, say: `${count} messy tabs fly onto a tree with three branches: math homework, make dinner and summer job.`, start() { clear(); fill(); look(); top(''); url('sift'); me.classList.add('cur'); sorted(false); strip(false); small20('strip'); el.classList.toggle('loose', !small()); air.to = 1; put('.ask b', `you have ${count} tabs open.`); for (const t of tabs) t.to === 'gram' ? t.s.go({ o: 0 }) : send(t, 'loose', { stiff: 30, damp: 10.5 }); on('.ask', true); hand.go({ x: S.w * .78, y: S.h * .92, o: 0 }); }, then: [
      [1800, () => reach('.go')], [2950, () => tap('.go')],
      [3200, () => { on('.ask', false); rest(); air.to = 0; grow.to = 1; on('.can', true); binned(`${MANY('copy')} closed: ${copies} copies, ${MANY('copy') - copies} empty`); for (const t of tabs) if (t.to === 'copy') send(t, 'gone', { stiff: 44, damp: 13 }); }],
      [3400, () => { on('.pile', true); tabs.filter(t => t.to === 'later').forEach((t, i) => later(i * 70, () => send(t, 'later'))); }],
      ...BRANCHES.map((b, i) => [3900 + i * 600, () => { names.get(b.id).o.to = 1; byBranch(b.id).forEach((t, j) => later(j * 170, () => { send(t, 'leaf', { stiff: 46, damp: 12 }); later(520, () => { words.get(t.to).o.to = 1; }); })); }]),
      [5400, () => { strip(true); small20('groups'); }], [5900, () => { top(TIDY, true); el.classList.remove('loose'); }],
    ] },
    mess: { len: 11500, say: `the same ${count} tabs, squeezed into the tab strip. the mouse goes from tab to tab looking for homework 5, and it turns out to be open twice.`, start() { clear(); fill(); look(); top(''); url('zappos.com/sale'); el.classList.add('bare'); sorted(false); strip(false); all('mess'); on('.shop', true); hand.go({ x: S.w * .6, y: S.h * .7, o: 0 }); }, then: [
      [700, () => cap("where's homework 5?")], ...[[1300, 2], [2400, 4], [3400, 11], [4400, 15], [5600, 7], [7300, 17]].flatMap(([ms, i]) => [[ms, () => over(i)], [ms + 420, () => point(i)]]),
      [6100, () => cap('there it is.')], [7800, () => cap("and it's open twice.")], [10400, () => { point(); rest(); }],
    ] },
    connect: { len: 9800, say: 'you pick claude, chatgpt, gemini or the ai built into chrome, and connect it once.', start() { clear(); fill(); look(); top(''); url('sift'); me.classList.add('cur'); sorted(false); strip(false); all('strip'); on('.pick', true); hand.go({ x: S.w * .8, y: S.h * .88, o: 0 }); }, then: [
      [300, () => cap('pick the one you already use.')], [2300, () => reach('[data-ai=claude]')], [3400, () => { tap('[data-ai=claude]'); $('[data-ai=claude]').classList.add('sel'); }],
      [4300, () => { cap(); on('.pick', false); rest(); url('claude.ai'); put('.add b', 'add sift to claude'); put('.add small', 'it gets the titles of your tabs, and nothing else.'); $('.yes').hidden = false; on('.add', true); }], [5300, () => reach('.yes')], [6400, () => tap('.yes')],
      [6900, () => { rest(); $('.yes').hidden = true; put('.add b', 'claude is connected.'); put('.add small', 'you only do this once.'); }],
    ] },
    tree: { len: 11000, say: 'the finished tree. a branch is something to get done, like math homework. a leaf is one website and what to finish there.', start() { tree(); fill(); look(); top(TIDY); rest(); }, then: [
      [1500, () => { look('math'); top('a branch is something to get done.'); }], [4400, () => { look('khan'); top('a leaf is one website, and what to finish there.'); if (!S.words) card('khan', true); }], [7600, () => { on('.card', false); look('later'); top(`the other ${MANY('later')} wait here for later.`); }], [10100, () => { look(); top(TIDY); }],
    ] },
    lock: { len: 11000, say: 'you press start on a leaf. its website opens, the other tabs fold up into their groups, and a panel beside the page shows what to finish.', start() { tree(); fill(); look(); top(''); hand.go({ x: S.w * .8, y: S.h * .9, o: 0 }); }, then: [
      [700, () => reach(leafAt('khan'))], [1700, () => { tap(); card('khan'); look('khan'); }], [2350, () => reach('.start')], [3200, () => tap('.start')],
      [3450, () => { on('.card', false); look(); sorted(false); shade.to = 0; me.classList.remove('cur'); strip(true, 'math homework'); tabTo('khan', 'front', { stiff: 48, damp: 12.5 }); front('khan'); for (const t of tabs) if (t.to !== 'khan') t.s.go({ o: 0, k: .6 }); url('khanacademy.org/math/linear-algebra'); on('.lesson', true); beside('khan'); }], [4300, rest],
    ] },
    hold: { len: 12500, say: 'you open instagram in the middle of homework. sift shows a page that says instagram can wait, and you can take a break of 5, 10 or 15 minutes.', start() { clear(); fill(); look(); top(''); sorted(false); shade.to = 0; me.classList.remove('cur'); strip(true, 'math homework'); for (const t of tabs) t.to === 'khan' ? send(t, 'front') : t.to === 'gram' ? t.s.go({ ...at.next(), y: S.strip / 2 + 16, o: 0, k: .8 }) : t.s.go({ ...at.leaf(tabs[1]), o: 0, k: .6 }); front('khan'); url('khanacademy.org/math/linear-algebra'); on('.lesson', true); beside('khan'); rest(); }, then: [
      [1300, () => { strip(true, 'math homework', at.next().w + 8); tabTo('gram', 'next'); front('gram'); url('instagram.com'); on('.lesson', false); }], [2000, () => { el.classList.add('night'); put('.hold b', 'instagram can wait.'); put('.hold>span', "you're still on finish the module."); on('.hold', true); }],
      [4300, () => reach('.brk')], [5200, () => { tap('.brk'); on('.mins', true); }], [5900, () => reach('.mins em')], [6700, () => tap('.mins em')],
      [7000, () => { el.classList.remove('night'); on('.hold', false); on('.feed', true); beside('khan', 'on a break, 4:59 left'); rest(); }], [9300, () => { on('.feed', false); on('.lesson', true); url('khanacademy.org/math/linear-algebra'); beside('khan'); front('khan'); strip(true, 'math homework'); for (const t of tabs) if (t.to === 'gram') t.s.go({ o: 0, k: .7 }); }],
    ] },
    done: { len: 14500, say: 'every time you press done, the tab lands in the trash can and its leaf fills in. when all of them are done, the tree gets flowers.', start() { tree(); fill(); look(); top('press done, and the tab closes.'); binned('closed tabs'); rest(); }, then: [
      ...LEAVES.map((l, i) => [1300 + i * (i < 2 ? 1300 : 700) + (i > 1 ? 1200 : 0), () => { toss(l.id); later(420, () => fill(...LEAVES.slice(0, i + 1).map(x => x.id))); top(`${i + 1} of ${LEAVES.length} done`); }]),
      [7600, () => { top('everything is done, so it gets flowers.'); for (const [, x] of words) x.o.to = 0; for (const [, x] of names) x.o.to = 0; flowers(); for (const t of tabs) if (t.leaf) t.s.go({ k: 0 }, { stiff: 60, damp: 15 }); }],
    ] },
  };
  // the leaf's tab comes off the tree as a ball of paper and lands in the trash can
  function toss(id) {
    const l = S.tree.leaves.find(x => x.id === id), b = document.createElement('i'); b.className = 'ball'; el.append(b); const x0 = l.cx, y0 = l.cy + S.head + P().y, x1 = S.w - (small() ? 30 : 48), y1 = S.h - (small() ? 44 : 62), high = Math.min(y0, y1) - 70;
    b.animate(Array.from({ length: 21 }, (_, i) => { const t = i / 20, u = 1 - t; return { transform: `translate(${u * u * x0 + 2 * u * t * (x0 + x1) / 2 + t * t * x1}px,${u * u * y0 + 2 * u * t * high + t * t * y1}px) rotate(${t * 540}deg) scale(${.5 + Math.min(1, t * 6) * .5})`, opacity: t > .96 ? 0 : 1 }; }), { duration: 780, easing: 'cubic-bezier(.35,.1,.6,1)' }).finished.then(() => b.remove(), () => b.remove());
  }

  // ---- the clock. everything a scene plans is dropped the moment another one starts ----
  let age = 0;   // how long it's been moving, for the drifting
  let scene = '', clock = 0, next = 0, soon = [], paused = false, seen = false, last = 0, frame = 0;
  const later = (ms, run) => { soon.push({ at: clock + ms, run }); };
  function show(name, again = false) {
    if (!SCENES[name] || (name === scene && !again)) return; const first = !scene; scene = name; clock = 0; next = 0; soon = []; el.setAttribute('aria-label', SCENES[name].say); SCENES[name].start(); if (first) settle(); if (still) { for (const [, run] of SCENES[name].then) run(); while (soon.length) soon.shift().run(); settle(); } if (paused) { for (let i = 0; i < 90; i++) step(.016); draw(); } wake();
  }
  function settle() { for (const t of tabs) for (const k in t.s.all) t.s.all[k].jump(t.s.all[k].to); for (const g of all5) for (const k in g.s.all) g.s.all[k].jump(g.s.all[k].to); for (const [, x] of [...words, ...names]) x.o.jump(x.o.to); grow.jump(grow.to); air.jump(still ? 0 : air.to); shade.jump(shade.to); hand.jump({ o: 0 }); draw(); }
  function draw() {
    const g = grow.at, see = shade.at; S.tree.limbs.forEach((l, i) => { const v = grown(l, g), p = limbs[i]; p.style.strokeDashoffset = (1 - v).toFixed(4); p.style.opacity = v < .004 ? 0 : see * (dim && dim !== 'later' && l.branch && l.branch !== dim && !BRANCHES.find(b => b.id === l.branch).leaves.some(x => x.id === dim) ? .18 : 1); });
    const faint = (branch, leaf) => !dim ? 1 : dim === 'later' ? .18 : dim === branch || dim === leaf ? 1 : .18;
    const f = air.at, far = small() ? 6 : 14;
    for (const t of tabs) {
      const was = t.s.at, n = t.i, q = f < .002 ? was : { ...was, x: was.x + f * far * Math.sin(age / 1150 + n * 1.7), y: was.y + f * far * Math.cos(age / 1400 + n * 2.3), r: was.r + f * 3 * Math.sin(age / 1700 + n) };   // they drift a bit, each one on its own
      const front = q.f < .5, k = Math.abs(Math.cos(Math.PI * clamp(q.f))), o = clamp(q.o) * (t.leaf ? faint(t.leaf.branch.id, t.to) : t.to === 'later' && dim && dim !== 'later' ? .18 : 1);
      t.e.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; t.e.style.opacity = o.toFixed(3); t.e.style.visibility = o < .01 ? 'hidden' : '';
      t.front.hidden = !front; if (t.back) t.back.hidden = front;
      if (front) { t.front.style.cssText = `width:${q.w.toFixed(1)}px;height:${q.h.toFixed(1)}px;transform:translate(-50%,-50%) rotate(${q.r.toFixed(1)}deg) scale(${(q.k * k).toFixed(3)},${q.k.toFixed(3)})`; t.front.classList.toggle('tiny', q.w < 74); }
      else if (t.back) { t.back.style.transform = `scale(${(q.k * k).toFixed(3)},${q.k.toFixed(3)})`; if (t.turn !== (t.turn = leafOf(t).turn)) { const r = t.turn * Math.PI / 180; t.back.firstChild.style.transform = `translate(${-23 * Math.sin(r)}px,${23 * Math.cos(r)}px) rotate(${t.turn}deg)`; } }
    }
    for (const q of all5) { const v = q.s.at; q.e.style.transform = `translate(${v.x.toFixed(1)}px,${S.strip / 2 + 3}px) translateY(-50%) scale(${v.k.toFixed(3)})`; q.e.style.opacity = clamp(v.o).toFixed(3); }
    for (const l of LEAVES) { const x = words.get(l.id), v = clamp(x.o.at); x.e.style.opacity = (v * see * faint(l.branch.id, l.id)).toFixed(3); x.e.style.transform = `translateY(-50%) translateY(${((1 - v) * 8).toFixed(1)}px)`; x.e.classList.toggle('done', lit.has(l.id)); }
    for (const b of BRANCHES) { const x = names.get(b.id), v = clamp(x.o.at, 0, 1.2), d = faint(b.id, b.leaves.find(l => l.id === dim)?.id); x.e.style.opacity = (Math.min(1, v) * see * d).toFixed(3); x.e.style.transform = `translate(${x.shift},-50%) scale(${(.7 + .3 * v).toFixed(3)})`; }
    const m = hand.at; $('.hand').style.transform = `translate(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px)`; $('.hand').style.opacity = clamp(m.o).toFixed(2);
    me.style.transform = `translate(${left() + mine() / 2}px,${S.strip / 2 + 3}px)`; me.firstChild.style.cssText = `width:${mine()}px;height:${S.strip - 6}px;transform:translate(-50%,-50%)`; put('.pile span', dim === 'later' || !small() ? 'for later' : '');
  }
  const step = s => { for (const t of tabs) t.s.step(s); for (const g of all5) g.s.step(s); for (const [, x] of [...words, ...names]) x.o.step(s); grow.step(s); shade.step(s); air.step(s); hand.step(s); };
  function tick(now) {
    frame = 0; if (!seen || still) return; const ms = Math.min(50, now - last); last = now;
    if (paused) return; { clock += ms; age += ms; const s = SCENES[scene]; while (next < s.then.length && s.then[next][0] <= clock) s.then[next++][1](); if (soon.length) { const due = soon.filter(x => x.at <= clock); if (due.length) { soon = soon.filter(x => x.at > clock); for (const x of due) x.run(); } } if (clock > s.len) show(scene, true); }
    step(ms / 1000); draw(); frame = requestAnimationFrame(tick);
  }
  const wake = () => { if (!frame && seen && !still) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  for (const s of Object.values(SCENES)) s.then.sort((a, b) => a[0] - b[0]);
  measure(); new ResizeObserver(() => { const w = S.w; if (!el.clientWidth || (w === el.clientWidth && S.h === el.clientHeight)) return; measure(); if (scene) { show(scene, true); settle(); } }).observe(el);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!paused) wake(); }, { threshold: .05 }).observe(el);
  $('.go').onclick = () => { if (scene === 'sort' && clock < 2900) clock = 2945; };
  return { show, pause(yes) { paused = yes; if (!yes) wake(); }, get paused() { return paused; }, get scene() { return scene; }, say: name => SCENES[name].say, again() { paused = false; show(scene, true); }, jump(ms) { for (let i = 0; i < ms / 16; i++) { clock += 16; const s = SCENES[scene]; while (next < s.then.length && s.then[next][0] <= clock) s.then[next++][1](); const due = soon.filter(x => x.at <= clock); soon = soon.filter(x => x.at > clock); for (const x of due) x.run(); step(.016); } draw(); }, count };
}
