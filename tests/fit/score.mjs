// How often sift asks about a tab it shouldn't, and how often it lets a distraction through. node tests/fit/score.mjs [check | file.mjs] [-v]
// Tabs come one at a time, the way they really do: once you say yes to one, it helps with the next.
import { TUNE, CHECK, AWAY } from './tabs.mjs'; import * as old from '../../extension/tasks.js'; import { stepsFor } from '../../extension/starter.js';
const fit = await import('../../extension/fit.js').catch(() => null);
export const before = (path, tab, mates) => old.closest(tab, [{ name: 'step', tabs: [{ id: 0, url: '', title: path.join(' ') }, ...mates] }]) === 'step' ? 'fits' : 'ask';
export const after = fit && ((path, tab, mates, others) => fit.fits(path, tab, mates, others));
export function score(set, away, judge, say) {
  const n = { right: 0, rightAsk: 0, rightQuiet: 0, bad: 0, badIn: 0, badQuiet: 0, other: 0, otherIn: 0 }, a = [], b = [], c = [], d = [], e = [];
  let seed = 11; const any = (n, no) => { const out = []; while (out.length < n) { seed = seed * 48271 % 2147483647; const o = set[seed % set.length]; if (!no.includes(o.kind) && !out.includes(o)) out.push(o); } return out; }, goal = o => [{ path: o.path, tabs: o.tabs.slice(0, 2).map((x, i) => ({ id: `o${i}`, ...x })) }, ...stepsFor(o.path[0]).map(x => ({ path: [o.path[0], x], tabs: [] }))];   // three other goals are in the tree too, with their own steps, and two tabs each from before
  for (const s of set) {
    const others = any(3, [s.kind]).flatMap(goal), mates = [], at = s.path.join(' > '), line = x => `${at}: ${x.title}  [${x.url.slice(8, 60)}]`;
    s.tabs.forEach((x, k) => { const tab = { id: k + 1, ...x }, r = judge(s.path, tab, mates, others); n.right++; if (r === 'ask') { n.rightAsk++; a.push(line(x)); } else if (r === 'quiet') { n.rightQuiet++; d.push(line(x)); } mates.push(tab); });
    away.forEach((x, k) => { const r = judge(s.path, { id: 1000 + k, ...x }, mates, others); n.bad++; if (r === 'fits') { n.badIn++; b.push(line(x)); } else if (r === 'quiet') { n.badQuiet++; c.push(line(x)); } });
    for (const o of set.filter(o => o.kind !== s.kind)) { const with3 = [...goal(o), ...any(2, [s.kind, o.kind]).flatMap(goal)]; o.tabs.slice(2).forEach((x, k) => { n.other++; if (judge(s.path, { id: 5000 + k, ...x }, mates, with3) === 'fits') { n.otherIn++; e.push(`${line(x)}  (is for: ${o.path.join(' > ')})`); } }); }
  }
  if (say) for (const [t, l] of [['ASKED FOR NOTHING', a], ['LEFT ALONE, but part of the step', d], ['DISTRACTION LET IN', b], ['DISTRACTION LEFT ALONE', [...new Set(c.map(x => x.split(': ').slice(1).join(': ')))]]]) { console.log(`\n${t} (${l.length})`); for (const m of l.slice(0, 90)) console.log('  ' + m); }
  const pc = (x, y) => `${x} of ${y} (${(x / y * 100).toFixed(1)}%)`;
  return { 'useful tab, asked for nothing': pc(n.rightAsk, n.right), 'useful tab, left alone': pc(n.rightQuiet, n.right), 'distraction, caught': pc(n.bad - n.badIn - n.badQuiet, n.bad), 'distraction, let into the step': pc(n.badIn, n.bad), "tab for another of your goals, let in": pc(n.otherIn, n.other) };
}
if (process.argv[1].endsWith('score.mjs')) {
  const v = process.argv.includes('-v'), file = process.argv.slice(2).find(x => x.endsWith('.mjs')), other = file && await import(file), set = other ? other.STEPS : process.argv.includes('check') ? CHECK : TUNE, away = other ? other.AWAY : AWAY;
  console.log('word matching', score(set, away, before)); if (after) console.log('now', score(set, away, after, v));
}
