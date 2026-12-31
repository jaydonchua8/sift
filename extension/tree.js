import { bare } from './read.js';
// The tree: why you're doing something at the top, what you can actually do at the ends. A plain list of nodes, no storage and no chrome in here, so it can be tested.
// node: { id, in: parent id or null, name, color (top ones), done: when, maybe: suggested and not accepted yet, tabs: what was open for it, group: its tab group while it's open }
export const MAX = 1000, DEEP = 12, LONG = 120;
const COLORS = ['green', 'blue', 'orange', 'pink', 'cyan', 'red', 'yellow', 'purple'];
const FITS = [['green', /\b(jobs?|interns?|internships?|appl(y|ication|ications)|money|career|recruit\w*|interviews?|resume)\b/], ['blue', /\b(class(es)?|school|homework|hw|exams?|midterms?|finals?|study|course\w*|gpa|(cs|math|stat|phys|eng|econ|chem)\s?\d{3})\b/], ['orange', /\b(build|project\w*|app|hackathons?|startup|ship|launch|website)\b/]];
export const tidy = s => bare(s).slice(0, LONG).trim();
// who's under who, worked out once for each version of the list. a change always makes a new list, so this never goes stale
const made = new WeakMap(), index = t => {
  let x = made.get(t.nodes); if (x?.size === t.nodes.length) return x; x = { size: t.nodes.length, by: new Map(), under: new Map(), real: t.nodes.some(n => n.maybe) ? t.nodes.filter(n => !n.maybe) : t.nodes };
  for (const n of t.nodes) { if (!x.by.has(n.id)) x.by.set(n.id, n); const row = x.under.get(n.in); row ? row.push(n) : x.under.set(n.in, [n]); } made.set(t.nodes, x); return x;
};
export const kids = (t, id) => [...index(t).under.get(id) || []], node = (t, id) => index(t).by.get(id);
export const real = t => ({ ...t, nodes: index(t).real });   // without suggestions
export function path(t, id) { const out = [], seen = new Set(); for (let n = node(t, id); n && !seen.has(n.id); n = node(t, n.in)) { seen.add(n.id); out.unshift(n); } return out; }
export const isLeaf = (t, id) => !index(t).under.get(id)?.some(n => !n.maybe);
export function under(t, id) { const out = []; const go = p => { for (const n of kids(t, p)) { out.push(n); go(n.id); } }; go(id); return out; }   // everything below, in order
export const steps = (t, id = null) => { const r = real(t), all = under(r, id), me = id && node(r, id); return (me ? [me, ...all] : all).filter(n => isLeaf(r, n.id)); };
export const count = (t, id = null) => { const all = steps(t, id); return { done: all.filter(n => n.done).length, all: all.length }; };
export const finished = (t, id) => { const c = count(t, id); return c.all > 0 && c.done === c.all; };
export const colorOf = (t, id) => path(t, id)[0]?.color || 'grey';
const pickColor = (t, name) => { const used = new Set(t.nodes.filter(n => n.in === null).map(n => n.color)); return FITS.find(([c, r]) => !used.has(c) && r.test(name.toLowerCase()))?.[0] || COLORS.find(c => !used.has(c)) || COLORS[used.size % COLORS.length]; };

// the next domino: the rest of this branch first, then the branch around it, and so on up
export function next(t, id) {
  const all = steps(t), at = all.findIndex(n => n.id === id), chain = id ? path(t, id).slice(0, -1).reverse().map(n => n.id) : [];
  for (const up of [...chain, null]) {
    const here = new Set(steps(t, up).filter(n => !n.done && n.id !== id).map(n => n.id)), left = all.filter(n => here.has(n.id));
    if (left.length) return left.find(n => all.indexOf(n) > at) || left[0];
  }
  return null;
}
export function add(t, name, parent = null, more = {}) {
  name = tidy(name); if (!name) throw new Error('give it a name'); if (t.nodes.length >= MAX) throw new Error('the tree is full. finish or remove something first.');
  if (parent !== null && !node(t, parent)) throw new Error('that branch is gone'); if (parent !== null && path(t, parent).length >= DEEP) throw new Error("that's as deep as a branch goes");
  const n = { id: more.id || crypto.randomUUID(), in: parent, name, done: 0, ...(parent === null ? { color: pickColor(t, name) } : {}), ...(more.maybe ? { maybe: true } : {}) };
  const p = parent && node(t, parent), nodes = p?.done && !more.maybe ? t.nodes.map(x => x.id === parent ? { ...x, done: 0 } : x) : t.nodes;   // a step that gets split isn't done any more
  return { ...t, nodes: [...nodes, n] };
}
export function remove(t, id) { const gone = new Set([id, ...under(t, id).map(n => n.id)]); return { ...t, nodes: t.nodes.filter(n => !gone.has(n.id)), now: gone.has(t.now) ? null : t.now }; }
export const change = (t, id, f) => ({ ...t, nodes: t.nodes.map(n => n.id === id ? { ...n, ...f(n) } : n) });
export function move(t, id, by) {   // up or down among its brothers and sisters
  const me = node(t, id); if (!me) return t; const row = kids(t, me.in), other = row[row.findIndex(n => n.id === id) + by]; if (!other) return t;
  const nodes = [...t.nodes], a = nodes.indexOf(me), b = nodes.indexOf(other); [nodes[a], nodes[b]] = [other, me]; return { ...t, nodes };
}
export const accept = (t, id) => { const yes = new Set([...path(t, id), ...(node(t, id) ? under(t, id) : [])].map(n => n.id)); return { ...t, nodes: t.nodes.map(n => { if (!n.maybe || !yes.has(n.id)) return n; const { maybe, ...rest } = n; return rest; }) }; };
export const acceptAll = t => ({ ...t, nodes: t.nodes.map(({ maybe, ...n }) => n) });
export const reject = (t, id) => { const gone = t.nodes.filter(n => n.maybe && (!id || n.id === id)); return gone.reduce((x, n) => remove(x, n.id), t); };

// ---- your forest: what's finished comes out of the tree and is kept as a tree of its own ----
// id: one finished goal, or nothing for all of it. gives back what's left, and the one to plant: { id, at, kind, nodes }
export function plant(t, id = null, kind = 'cherry') {
  const goal = id === null ? null : node(t, id); if (id !== null && goal?.in !== null) throw new Error('only a whole goal can be planted'); if (!finished(t, id)) throw new Error("it isn't finished yet");
  const all = real(t), mine = goal ? [goal, ...under(all, id)] : all.nodes, gone = new Set([...mine, ...(goal ? under(t, id) : [])].map(n => n.id));
  return { tree: { ...t, ...(goal ? {} : { kind: undefined }), nodes: t.nodes.filter(n => !gone.has(n.id)), now: gone.has(t.now) ? null : t.now }, planted: { id: crypto.randomUUID(), at: Date.now(), kind: (!goal && t.kind) || kind, nodes: mine.map(n => ({ id: n.id, in: n.in, name: n.name, done: n.done || 0, ...(n.color ? { color: n.color } : {}) })) } };
}
export function dig(t, x) { if (t.nodes.length + x.nodes.length > MAX) throw new Error('the tree is full. finish or remove something first.'); const here = new Set(t.nodes.map(n => n.id)); return { ...t, ...(t.nodes.length ? {} : { kind: x.kind }), nodes: [...t.nodes, ...x.nodes.filter(n => !here.has(n.id))] }; }   // alone, it keeps its flower
export const called = x => { const g = kids(x, null).map(n => n.name); return g.length < 3 ? g.join(' and ') : g.length < 5 ? `${g.slice(0, -1).join(', ')} and ${g.at(-1)}` : `${g.slice(0, 3).join(', ')} and ${g.length - 3} more`; };

// what a removal took off, back where it was. was: { gone: nodes, order: every id in the order it had, now }
export function putBack(t, was) {
  const have = new Map(t.nodes.map(n => [n.id, n])), gone = new Map(was.gone.filter(n => !have.has(n.id)).map(n => [n.id, n])), first = was.order.flatMap(id => have.has(id) ? [have.get(id)] : gone.has(id) ? [gone.get(id)] : []), here = new Set(first.map(n => n.id)), nodes = [...first, ...t.nodes.filter(n => !here.has(n.id))], ids = new Set(nodes.map(n => n.id));
  return { ...t, nodes: nodes.map(n => n.in !== null && !ids.has(n.in) ? { ...n, in: null } : n), now: t.now ?? (gone.has(was.now) ? was.now : null) };
}
// "- make money\n  - library application\n    - tailor resume" -> nested. takes bullets, numbers, checkboxes, headings, tabs or spaces, and ignores the talking around it
export function parse(text, long = LONG) {
  text = String(text ?? '').slice(0, 40000); const block = [...text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map(m => m[1]).sort((a, b) => b.length - a.length)[0], lines = (block ?? text).split(/\r?\n/).map(l => l.slice(0, Math.max(500, long)));
  const rows = [], bullet = /^(\s*)(?:[-*+•◦▪–]|\d{1,3}[.)])\s+(?:\[( |x|X)?\]\s*)?(.+)$/, head = /^(#{1,6})\s+(.+)$/, some = lines.some(l => bullet.test(l)); let base = 0;
  for (const l of lines) {
    const h = l.match(head), b = l.match(bullet); let deep, name, done = false;
    if (h) { deep = h[1].length - 10; name = h[2]; base = 1; } else if (b) { deep = b[1].replace(/\t/g, '    ').length; name = b[3]; done = /x/i.test(b[2] || ''); } else if ((block != null || !some) && l.trim()) { deep = l.match(/^\s*/)[0].replace(/\t/g, '    ').length; name = l; } else continue;
    name = bare(name.replace(/\*\*|__|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[:,]\s*$/, '')).slice(0, long).trim(); if (name) rows.push({ deep, name, done });
    if (rows.length >= 400) break;
  }
  const top = [], stack = [];
  for (const r of rows) { const n = { name: r.name, done: r.done, steps: [] }; while (stack.length && stack.at(-1).deep >= r.deep) stack.pop(); (stack.at(-1)?.n.steps || top).push(n); if (stack.length < DEEP - 1) stack.push({ deep: r.deep, n }); }
  return top;
}
// puts an outline in the tree. a branch that's already there by that name gets the new steps instead of a twin
export function grow(t, list, parent = null, maybe = false) {
  for (const x of Array.isArray(list) ? list : []) {
    const name = tidy(x?.name); if (!name) continue; if (t.nodes.length >= MAX) break; if (parent !== null && path(t, parent).length >= DEEP) break;
    let n = kids(t, parent).find(k => k.name.toLowerCase() === name.toLowerCase());
    if (!n) { t = add(t, name, parent, { maybe }); n = t.nodes.at(-1); if (x.done && !x.steps?.length) t = change(t, n.id, () => ({ done: Date.now() })); }
    t = grow(t, x.steps, n.id, maybe);
  }
  return t;
}
export const outline = (t, id = null, deep = 0) => kids(t, id).map(n => `${'  '.repeat(deep)}- ${n.name}${n.done ? ' (done)' : ''}${n.maybe ? ' (suggested)' : ''}\n${outline(t, n.id, deep + 1)}`).join('');
export const ASK = goals => `Help me plan what I need to get done.\n\nHere's what I want:\n${goals.split('\n').map(l => l.trim()).filter(Boolean).map(l => `- ${l}`).join('\n')}\n\nUse what you already know about me, like my classes, deadlines and projects. If something important is missing, ask me up to 3 short questions first.\n\nThen write it as one tree in a code block, as a "- " list indented with 2 spaces:\n- the top level is why I'm doing it, like "make money" or "get better at building"\n- under that, the things to do, like "apply to 20 internships"\n- keep splitting until each step at the end takes one sitting and starts with a verb\n- put steps in the order I should do them, with deadlines in the name, like "submit library application by dec 31"\n- keep names under 8 words, and only add steps I'd really need`;
