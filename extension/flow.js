// The first run and a sort have the page to themselves until they're over. They go from one screen to the next, and only the newest
// screen counts: whatever an older one was still waiting for doesn't matter any more.
import { close } from './card.js';

let turn = 0;
let tidy = () => {};

export function leave() {
  const last = tidy;
  turn++;
  tidy = () => {};
  last();
}

// starts a screen. mode is how the page looks: 'hi' has the face in the middle, 'boom' has the tree in front, 'calm' is a normal new tab.
// on(): is this still the screen we're on? after(f): what to clean up when it isn't
export function begin(page, mode) {
  leave();
  close(false);
  page.look(mode);
  const mine = turn;
  return {
    on: () => mine === turn,
    after(f) {
      if (mine === turn) tidy = f;
      else f();
    },
  };
}
