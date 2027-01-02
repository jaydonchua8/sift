// What the page says over the tree: what to do now, and the one button that does it.
import { button, siteIcon, hostOf, breakLengths, breakButton, countdown, countOpen, doneWords } from './small.js';
import { title, line, main, plain, quiet, acts, result } from './talk.js';
import { BOTS } from './link.js';
import { talkFirst } from './hi.js';
import { bringPile, sift } from './sort.js';
import * as T from './tree.js';

const some = n => `${n} tab${n === 1 ? '' : 's'}`;
// kind: 'new ', or nothing
export const areSorted = (n, kind = '') => (n === 1 ? `your ${kind}tab is sorted.` : `your ${n} ${kind}tabs are sorted.`);

// page: see newtab.js
export function makeNow(page) {
  const { words, act } = page;
  let turn = 0;
  let clock = null;        // the break that's being counted down: { until, time: where it shows, stop }
  let doneButton = null;

  // leaf: the one you're on. onBreak: you're taking a break from it. said: what the last sort did, if that's still news.
  // quick: the page just opened, so nothing falls or moves.
  // touring: somebody is being shown around, and the walk says what to press.
  // page.panel: the side panel is open next to this page. it has the buttons for the leaf already, so they're not here too
  function speak({ leaf, onBreak, said, quick, touring }) {
    turn++;
    const { all, done } = T.count(page.tree);
    if (clock && clock.until !== (onBreak && page.tree.brk.until)) {
      clock.stop();
      clock = null;
    }
    if (onBreak) return resting(leaf);
    if (leaf) return working(leaf);
    if (!all) return nothingYet(quick);
    return done === all ? allDone() : pickOne(said, done, touring);
  }

  // nothing is started. right after a sort it says what it did, with the way back next to it. after that it says what's next
  function pickOne(said, done, touring) {
    const next = T.next(page.tree);
    if (said || !next) {
      const head = said || 'your tree is ready.';
      return words.say(`pick ${head} ${page.state.undo} ${touring}`, page.state.undo ? result(head, undo()) : title(head), !touring && line('click a leaf to start it.'));
    }
    return words.say(
      `next ${next.id} ${next.name} ${page.state.undo}`,
      title(`next is ${next.name}.`, next.name.length > 36 ? 'long' : ''),
      acts(main('start', () => page.startLeaf(next.id)), page.state.undo && !done && quiet('undo the last sort', page.undoSort)),
      line('or click another leaf.'),
    );
  }
  function undo() {
    const b = plain('undo', page.undoSort);
    b.title = 'put every tab back where it was';
    b.setAttribute('aria-label', `undo, ${b.title}`);
    return b;
  }

  async function working(leaf) {
    const long = leaf.name.length > 44 ? 'long' : '';
    if (page.panel) return words.say(`on ${leaf.id} ${leaf.name}, next to the panel`, title(leaf.name, long));
    const mine = turn;
    const [lengths, open] = await Promise.all([breakLengths(), countOpen(leaf)]);
    if (mine !== turn) return null;   // something else happened meanwhile
    const what = `on ${leaf.id} ${leaf.name}`;
    if (words.saying === what) {   // only how many tabs it closes can be different
      doneButton.textContent = doneWords(open);
      return null;
    }
    doneButton = button('btn ink', doneWords(open), () => page.done(leaf.id));
    const stop = quiet('stop for now', () => act('back'));
    stop.title = "its tabs stay open";
    return words.say(
      what,
      title(leaf.name, long),
      line(leaf.tabs?.length ? siteOf(leaf.tabs[0]) : "it doesn't have a tab yet."),
      acts(doneButton, breakButton(lengths, minutes => act('breakStart', { minutes })), stop),
    );
  }
  function siteOf(tab) {
    const b = button('at', '', () => page.goTo(tab));
    b.append(siteIcon(tab.url), hostOf(tab.url));
    b.title = 'go to this tab';
    return b;
  }

  function resting(leaf) {
    const { until } = page.tree.brk;
    const then = leaf ? `then it's back to ${leaf.name}.` : '';
    if (page.panel) return words.say('a break, next to the panel', title("you're on a break."), line(then));
    if (!clock) {   // one clock for the whole break, or it would start over every time something changes
      const time = title('', 'time');
      time.setAttribute('role', 'timer');
      time.setAttribute('aria-live', 'off');
      clock = { until, time, stop: countdown(until, left => { time.textContent = left; }, () => page.again(900)) };
    }
    return words.say(
      `break ${until}`,
      clock.time,
      line(`you're on a break. ${then}`),
      acts(main('back to it now', () => act('breakEnd'))),
    );
  }

  // the tree is empty. when there's a forest already, they just planted the last one
  function nothingYet(quick) {
    const n = page.state.fresh.length;
    const again = page.forest.length > 0;
    if (n) {
      bringPile(page, quick);
      return words.say(
        `untouched ${n} ${again}`,
        title(again ? 'ready for a new tree.' : `you have ${some(n)} open.`),
        line(again ? `open the tabs you need, or sort the ${n === 1 ? 'one' : n} you have.` : "i'll sort them by what you're working on."),
        acts(main('sort my tabs', () => sift(page))),
      );
    }
    const bot = Object.hasOwn(BOTS, page.state.ai) ? page.state.ai : 'claude';
    const talk = acts(quiet(`talk it through with ${bot}`, () => talkFirst(page, bot)));
    if (again) return words.say('new tree', title('ready for a new tree.'), line('open the tabs you need, and they show up here.'), talk);
    if (!page.state.later.length) {
      return words.say('empty', title('there is nothing to sort right now.'), line('open the tabs you need, and they show up here.'), talk);
    }
    return words.say(
      'only later',
      title('nothing is on your tree right now.'),
      line("what you have open is in the pile for later. open the tabs you need, and i'll put them on your tree."),
      talk,
    );
  }
  const allDone = () => words.say(
    'all done',
    title('you finished every leaf.'),
    line('plant it, and it stays in your forest. then you start a new tree with the tabs you open next.'),
    acts(main('plant it in your forest', () => page.plant())),
  );
  return speak;
}
