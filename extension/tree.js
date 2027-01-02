// The tree, as a plain list. No storage and no chrome in here, so it can be tested.
//   a branch: { id, in: null, name, color, group? }   something you're trying to get done. group: its chrome tab group
//   a leaf:   { id, in: the branch, name, done: 0 or when, tabs: [{ url, title, id? }], group?, fine? }   what's left to finish on a website.
//             a tab's id is only there while it's open. fine: sites you said are ok while you're on this leaf
//   told, on both:   a chatbot wrote this name, or you typed it yourself. see nameOutside
import { bare, offLimits } from './read.js';

export const MAX = 1000, LONG = 120;
export const COLORS = ['blue', 'orange', 'green', 'red', 'cyan', 'yellow'];   // chrome's names, in the order branches get them
const TO_DO = 'to do';
export const tidy = name => bare(name).slice(0, LONG).trim();
const same = (a, b) => tidy(a).toLowerCase() === tidy(b).toLowerCase();

// ---- looking ----
// who's under who, worked out once for each version of the list. a change always makes a new list, so this never goes stale
const seen = new WeakMap();
function index(t) {
  const old = seen.get(t.nodes);
  if (old?.size === t.nodes.length) return old;
  const made = { size: t.nodes.length, by: new Map(), under: new Map() };
  for (const n of t.nodes) {
    if (!made.by.has(n.id)) made.by.set(n.id, n);
    const row = made.under.get(n.in ?? null);
    if (row) row.push(n); else made.under.set(n.in ?? null, [n]);
  }
  seen.set(t.nodes, made);
  return made;
}
export const node = (t, id) => index(t).by.get(id);
export const kids = (t, id = null) => [...index(t).under.get(id ?? null) || []];
export const branches = t => kids(t, null);
export const isLeaf = (t, id) => !!node(t, id)?.in;
// the branch a leaf is on. for a branch, itself
export function branchOf(t, id) { const n = node(t, id); return n?.in ? node(t, n.in) : n; }
export const colorOf = (t, id) => branchOf(t, id)?.color || 'grey';

// the leaves: of one branch, or of the whole tree, in order
export function steps(t, id = null) {
  if (id === null) return branches(t).flatMap(b => kids(t, b.id));
  const n = node(t, id);
  return !n ? [] : n.in ? [n] : kids(t, id);
}
export function count(t, id = null) {
  const all = steps(t, id);
  return { done: all.filter(n => n.done).length, all: all.length };
}
export function finished(t, id = null) {
  const c = count(t, id);
  return c.all > 0 && c.done === c.all;
}
// what comes after this leaf: the rest of its branch first, and then the other branches
export function next(t, id = null) {
  const all = steps(t), at = all.findIndex(n => n.id === id), me = all[at];
  const left = all.filter(n => !n.done && n.id !== id), later = n => all.indexOf(n) > at;
  const mine = left.filter(n => me && n.in === me.in);
  return mine.find(later) || mine[0] || left.find(later) || left[0] || null;
}

// the open tabs of every leaf that isn't done yet, as ids
export const onTree = t => new Set(steps(t).filter(n => !n.done).flatMap(n => n.tabs || []).map(x => x.id).filter(Boolean));

// Nothing from email, banks, health or sign-in pages ever leaves the computer. Chrome's own ai can read those titles, since it runs here,
// but then it may call a leaf "pay the chase bill". so a name like that stays here too, unless it came from outside or you typed it
export const givesAway = n => !n.told && (n.tabs || []).some(x => offLimits(x.url));
export function nameOutside(t, n) {
  const leaves = n.in ? [n] : kids(t, n.id);
  return !n.told && leaves.length && leaves.every(givesAway) ? 'private' : n.name;
}

// ---- changing. each one gives back a new tree ----
function pickColor(t) {
  const used = branches(t).map(n => n.color);
  return COLORS.find(c => !used.includes(c)) || COLORS[used.length % COLORS.length];
}
export function add(t, name, branch = null, more = {}) {
  name = tidy(name);
  if (!name) throw new Error('give it a name.');
  if (t.nodes.length >= MAX) throw new Error('the tree is full. finish or remove something first.');
  if (branch !== null && node(t, branch)?.in !== null) throw new Error('that branch is gone.');
  const made = { id: more.id || crypto.randomUUID(), in: branch, name, done: 0, ...(more.told && { told: true }) };
  if (branch === null) made.color = COLORS.includes(more.color) ? more.color : pickColor(t);
  else made.tabs = more.tabs || [];
  return { ...t, nodes: [...t.nodes, made] };
}
export const change = (t, id, f) => ({ ...t, nodes: t.nodes.map(n => n.id === id ? { ...n, ...f(n) } : n) });
export function remove(t, id) {
  const gone = new Set([id, ...kids(t, id).map(n => n.id)]);
  return { ...t, nodes: t.nodes.filter(n => !gone.has(n.id)), now: gone.has(t.now) ? null : t.now, brk: gone.has(t.now) ? null : t.brk };
}
// a leaf goes to the end of another branch
export function moveTo(t, id, to) {
  const leaf = node(t, id);
  if (!leaf?.in) throw new Error('only a leaf can move.');
  if (node(t, to)?.in !== null) throw new Error('that branch is gone.');
  return leaf.in === to ? t : { ...t, nodes: [...t.nodes.filter(n => n !== leaf), { ...leaf, in: to }] };
}
// these first, in this order. everything else stays after them, in the order it had
export function order(t, ids) {
  const first = [...new Set(ids)].map(id => node(t, id)).filter(Boolean), rest = new Set(first);
  return { ...t, nodes: [...first, ...t.nodes.filter(n => !rest.has(n))] };
}
// what a removal took off goes back where it was. was: { gone: nodes, order: every id in the order it had, now }
export function putBack(t, was) {
  const have = new Map(t.nodes.map(n => [n.id, n])), gone = new Map(was.gone.filter(n => !have.has(n.id)).map(n => [n.id, n]));
  const first = was.order.map(id => have.get(id) || gone.get(id)).filter(Boolean), placed = new Set(first);
  const nodes = [...first, ...t.nodes.filter(n => !placed.has(n))], ids = new Set(nodes.map(n => n.id));
  return { ...t, nodes: nodes.filter(n => n.in === null || ids.has(n.in)) };
}

// ---- sifting: an answer goes on the tree ----
// list: [{ name, leaves: [{ do, tabs: [{ id, url, title }] }] }]. the same branch name means the same branch, and so does the same leaf in it.
// told: the names come from a chatbot. a tab that's already on a leaf isn't added twice.
// made: the new ones. more: leaves that were there and got more tabs. both are for taking it off again
export function graft(t, list, told = false) {
  const made = [], more = [], taken = onTree(t);
  for (const b of list) {
    let branch = branches(t).find(n => same(n.name, b.name));
    for (const leaf of b.leaves) {
      const fresh = leaf.tabs.filter(x => !taken.has(x.id));
      if (leaf.tabs.length && !fresh.length) continue;
      if (!branch) { t = add(t, b.name, null, { told }); branch = t.nodes.at(-1); made.push(branch.id); }
      const old = kids(t, branch.id).find(n => same(n.name, leaf.do));
      if (old) {
        more.push({ id: old.id, done: old.done, tabs: old.tabs || [] });
        const waits = x => x.id || !fresh.some(y => y.url === x.url);   // a page it was waiting for is open again, so that's the same one
        t = change(t, old.id, n => ({ done: fresh.length ? 0 : n.done, tabs: [...n.done ? [] : (n.tabs || []).filter(waits), ...fresh] }));
      } else {
        t = add(t, leaf.do, branch.id, { tabs: fresh, told });
        made.push(t.nodes.at(-1).id);
      }
    }
  }
  return { tree: t, made, more };
}
// and off again. what you added to one of its branches since then stays
export function ungraft(t, { made, more }) {
  for (const { id, done, tabs } of more) if (node(t, id)) t = change(t, id, () => ({ done, tabs }));
  const gone = new Set(made);
  for (const n of branches(t)) if (kids(t, n.id).some(k => !gone.has(k.id))) gone.delete(n.id);
  return { ...t, nodes: t.nodes.filter(n => !gone.has(n.id)), ...(gone.has(t.now) ? { now: null, brk: null } : {}) };
}

// ---- your forest: what's finished comes out of the tree and is kept as a tree of its own ----
// id: one finished branch, or nothing for all of it. gives back what's left, and the one to plant: { id, at, kind, nodes }. no addresses go with it
export function plant(t, id = null, kind = 'cherry') {
  const one = id === null ? null : node(t, id);
  if (id !== null && one?.in !== null) throw new Error('only a whole branch can be planted.');
  if (!finished(t, id)) throw new Error("it isn't finished yet.");
  const mine = one ? [one, ...kids(t, id)] : t.nodes, gone = new Set(mine.map(n => n.id));
  const nodes = mine.map(n => ({ id: n.id, in: n.in, name: n.name, done: n.done || 0, ...(n.color ? { color: n.color } : {}) }));
  return {
    tree: { ...t, ...(one ? {} : { kind: undefined }), nodes: t.nodes.filter(n => !gone.has(n.id)), now: gone.has(t.now) ? null : t.now },
    planted: { id: crypto.randomUUID(), at: Date.now(), kind: (!one && t.kind) || kind, nodes },
  };
}
export function dig(t, tree) {
  const back = twoLevels(tree, true).nodes, here = new Set(t.nodes.map(n => n.id));
  if (t.nodes.length + back.length > MAX) throw new Error('the tree is full. finish or remove something first.');
  return { ...t, ...(t.nodes.length ? {} : { kind: tree.kind }), nodes: [...t.nodes, ...back.filter(n => !here.has(n.id))] };   // alone, it keeps its flower
}
// "math homework and make dinner"
export function called(tree) {
  const names = branches(tree).map(n => n.name);
  if (names.length < 3) return names.join(' and ');
  if (names.length < 5) return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  return `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`;
}

// ---- deeper lists ----
// a tree has two levels. anything deeper keeps the names in between: "math 257: finish homework 5". the last name is never cut
export function joined(names) {
  const own = tidy(names.at(-1)), before = names.slice(0, -1).map(tidy).filter(Boolean).join(': '), room = LONG - own.length - 2;
  return before && room > 0 ? `${before.slice(0, room).trim()}: ${own}` : own;
}
// a leaf on the branch for things that aren't part of anything bigger
export function toDo(t, leaf) {
  let branch = branches(t).find(n => same(n.name, TO_DO));
  if (!branch) { t = add(t, TO_DO, null, { id: node(t, 'to-do') ? undefined : 'to-do' }); branch = t.nodes.at(-1); }
  const id = !leaf.id || node(t, leaf.id) ? crypto.randomUUID() : leaf.id;
  const made = { id, in: branch.id, name: tidy(leaf.name) || 'something', done: leaf.done || 0, tabs: leaf.tabs || [], ...(leaf.told && { told: true }) };
  return { ...t, nodes: [...t.nodes, made] };
}

// Trees from before version 0.20 could be any number of levels deep, with suggestions in them. Nothing gets lost: names in between go in the leaf's name,
// and something with nothing under it is a leaf on "to do". own: it becomes a branch with itself as the leaf instead, so a tree in the forest keeps its name
export function twoLevels(t, own = false) {
  if (t.v === 2) return t;
  const { paused, ...rest } = t, placed = new Set(), alone = [];
  let made = { ...rest, v: 2, nodes: [] };
  // every end below this one, with what's between them
  const ends = (id, between = []) => kids(t, id).filter(n => !placed.has(n.id)).flatMap(n => {
    placed.add(n.id);
    const below = ends(n.id, [...between, n]);
    return below.length ? below : [{ leaf: n, between }];
  });
  for (const top of kids(t, null)) {
    placed.add(top.id);
    let below = ends(top.id);
    if (!below.length && !own) { alone.push(top); continue; }
    if (!below.length) below = [{ leaf: { ...top, id: top.id + ' leaf' }, between: [] }];
    const waiting = [top, ...below.flatMap(x => x.between)].flatMap(n => n.tabs || []);   // tabs that waited with a branch wait with its first leaf
    const leaves = below.map(({ leaf, between }) => ({
      id: leaf.id, in: top.id, name: joined([...between.map(n => n.name), leaf.name]), done: leaf.done || 0, tabs: leaf.tabs || [],
    }));
    const first = leaves.find(n => !n.done) || leaves[0];
    if (first.id !== top.id + ' leaf') first.tabs = onePerPage([...first.tabs, ...waiting]);
    made.nodes.push({ id: top.id, in: null, name: tidy(top.name), done: 0, color: COLORS.includes(top.color) ? top.color : pickColor(made) }, ...leaves);
    made = { ...made, nodes: [...made.nodes] };
  }
  for (const n of [...alone, ...t.nodes.filter(n => !placed.has(n.id))]) made = toDo(made, n);   // and whatever pointed at something that's gone
  const now = node(made, t.now);
  return { ...made, now: now?.in && !now.done ? now.id : null };
}
function onePerPage(tabs) {
  const urls = new Set();
  return tabs.filter(x => x.url && !urls.has(x.url) && urls.add(x.url));
}
// the list called "board" that older versions kept next to the tree: to-dos, and groups of tabs that were put away
export function addBoard(t, list) {
  for (const x of list) {
    if (!x.tabs?.length) { t = toDo(t, { name: x.name }); continue; }
    const leaves = x.tabs.map(tab => ({ do: tab.title || hostOf(tab.url), tabs: [{ url: tab.url, title: tab.title || '' }] }));
    t = graft(t, [{ name: x.name, leaves }]).tree;
  }
  return t;
}
export const hostOf = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

// ---- a list somebody else wrote ----
// A chatbot answers with an outline: "- math homework", and under it "  - finish the eigenvectors module [12, 15]". In the brackets are tab ids, or a site to open.
// It takes bullets, numbers, checkboxes, headings, tabs or spaces, and ignores the talking around the list.
// -> { branches: [{ name, leaves: [{ do, tabs: [ids], site }] }], later: [ids] }
const BULLET = /^(\s*)(?:[-*+•◦▪–]|\d{1,3}[.)])\s+(?:\[( |x|X)\]\s*)?(.+)$/, HEADING = /^(#{1,6})\s+(.+)$/;
// on: the name of a branch the whole list belongs under
export function readOutline(text, on = '') {
  const out = { branches: [], later: [] }, rows = readRows(String(text ?? '').slice(0, 40000)), stack = [];
  let top = [];
  for (const row of rows) {
    const item = { ...row, under: [] };
    while (stack.length && stack.at(-1).deep >= row.deep) stack.pop();
    (stack.at(-1)?.under || top).push(item);
    stack.push(item);
  }
  if (on && top.length) top = [{ name: on, tabs: [], site: '', under: top }];
  const ends = (item, names = []) => item.under.length ? item.under.flatMap(x => ends(x, [...names, item])) : [{ item, between: names }];
  for (const b of top) {
    if (/^(for )?later$/i.test(b.name)) { out.later.push(...[b, ...ends(b).flatMap(x => [...x.between, x.item])].flatMap(x => x.tabs)); continue; }
    const leaves = (b.under.length ? b.under.flatMap(x => ends(x)) : [{ item: b, between: [] }]).filter(x => !x.item.done).map(({ item, between }) => ({
      do: joined([...between.map(x => x.name), item.name]), tabs: item.tabs, site: item.site,
    }));
    // ids next to a branch belong to what's under it
    const spare = b.under.length ? [b, ...new Set(ends(b).flatMap(x => x.between.slice(1)))].flatMap(x => x.tabs) : [];
    if (leaves.length) leaves[0].tabs = [...new Set([...leaves[0].tabs, ...spare])];
    const lonely = !b.under.length && !b.tabs.length && !b.site;
    if (leaves.length) out.branches.push({ name: lonely ? TO_DO : b.name, leaves });
  }
  return out;
}
function readRows(text) {
  const block = [...text.matchAll(/```[^\n]*\n([\s\S]*?)(?:```|$)/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0];
  const lines = (block ?? text).split(/\r?\n/).map(l => l.slice(0, 600)), listed = lines.some(l => BULLET.test(l)), rows = [];
  for (const line of lines) {
    const h = line.match(HEADING), b = line.match(BULLET);
    if (h) rows.push({ deep: h[1].length - 10, ...readName(h[2]) });
    else if (b) rows.push({ deep: wide(b[1]), done: /x/i.test(b[2] || ''), ...readName(b[3]) });
    else if ((block != null || !listed) && line.trim()) rows.push({ deep: wide(line.match(/^\s*/)[0]), ...readName(line) });
    if (rows.length >= 400) break;
  }
  return rows.filter(r => r.name);
}
const wide = space => space.replace(/\t/g, '    ').length;
// "**finish it** [12, 15]" -> { name: 'finish it', tabs: [12, 15], site: '' }
function readName(text) {
  const tabs = []; let site = '';
  const took = inside => {
    const parts = inside.split(/[,;\s]+/).map(x => x.replace(/^#/, '')).filter(x => x && !/^(tabs?|ids?|tab_ids?|and)[:=]?$/i.test(x));
    if (!parts.length || !parts.every(x => /^\d{1,15}$/.test(x) || readSite(x))) return false;
    for (const x of parts) if (/^\d+$/.test(x)) tabs.push(+x); else site ||= readSite(x);
    return true;
  };
  const rest = text.replace(/\[([^\]]*)\]\(([^)\s]*)[^)]*\)/g, (all, words, link) => took(words) ? '' : (site ||= readSite(link), words))   // a markdown link
    .replace(/\[([^\]]*)\]/g, (all, inside) => took(inside) ? '' : all);
  const name = tidy(rest.replace(/\*\*|__|`/g, '').replace(/^\s*(branch|leaf)\s*:\s*/i, '').replace(/[\s:,–-]+$/, ''));
  return { name, tabs: [...new Set(tabs)], site };
}
// a site somebody else wrote down: https only, and never with a name and password in it. '' when it isn't one
export function readSite(text) {
  const s = String(text || '').trim();
  if (!/^(https:\/\/)?[a-z\d-]+(\.[a-z\d-]+)+(:\d+)?([/?#]\S*)?$/i.test(s) || /^[\d.]+$/.test(s)) return '';
  try {
    const url = new URL(/^https:/i.test(s) ? s : 'https://' + s);
    return url.protocol === 'https:' && !url.username && !url.password && /\.[a-z][a-z\d-]+$/i.test(url.hostname) ? url.href.slice(0, 2000) : '';
  } catch { return ''; }
}
