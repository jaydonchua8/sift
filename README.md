# Sift

**The Chrome extension that gives your tabs purpose.**

[![Sift](share.png)](https://jaydonchua8.github.io/sift/)

Stay on one task, and Sift handles the tabs. Tell it what you need to get done. It keeps the tabs for that together and puts the rest away for later.

[Website](https://jaydonchua8.github.io/sift/) · [Try it in your browser](https://jaydonchua8.github.io/sift/play.html) · [Watch the demo](https://jaydonchua8.github.io/sift/tour.html) · [Install it](https://jaydonchua8.github.io/sift/install.html) · [Invite a friend](https://jaydonchua8.github.io/sift/invite.html) · [Privacy](https://jaydonchua8.github.io/sift/privacy.html)

## How it works

1. **Say what you need to do.** Type it however you want, and Sift gives you steps to start from. Tabs you already have open go with the goal they're for. Connect Claude, ChatGPT or Gemini and it plans them around you. Or let Sift start from the tabs you have open.
2. **Your plan is a tree.** Branches are goals and leaves are steps. Each leaf lights up when you finish its step.
3. **One step at a time.** The step you're on stays beside every page you open, along with why you're doing it.
4. **Clutter gets put away.** What you open goes with your step. If it looks like something else, Sift asks if you need it right now. If you don't, it saves it for later, or for the goal it belongs to. Finishing a step closes its tabs, except the doc you're writing in and anything half typed.
5. **Finish everything and it blooms.** The tree turns to wood and every leaf turns into a flower. Plant it in your forest and start another one. Each tree blooms into a different flower, and you can watch any of them grow again.

Your goals and tabs stay on your computer unless you connect a chatbot or add your own Claude API key. The [privacy page](https://jaydonchua8.github.io/sift/privacy.html) says exactly what gets sent.

## Run it from the code

1. `git clone https://github.com/jaydonchua8/sift`
2. Open `chrome://extensions` and turn on developer mode.
3. Press **Load unpacked** and pick the `extension` folder.

To update, run `git pull` and open a new tab. Sift sees the new files and restarts itself.

## How well it knows what belongs

Two sets of everyday tabs were written separately from the code: 80 steps, the 407 tabs those steps needed, and 120 distractions. On both sets Sift caught 96.6% of the distractions. It stopped people on 3.4% and 2.5% of the tabs they needed. It used to just match words. That caught over 99% of distractions, but it also stopped people on 67.2% and 31.5% of the tabs they needed.

Both sets showed me things to fix, so they aren't untouched test data, and real tabs will be messier. It's still bad at telling your own goals apart. A tab for a different goal got into the step 35% and 24% of the time.

To get the numbers yourself, run `node tests/fit/score.mjs ./tabs2.mjs` and the same with `./tabs3.mjs`. The first block is the old word matching and the second is what ships now.

## What's in here

| Where | What |
|---|---|
| `extension/` | Sift itself. Plain JavaScript, no dependencies and no build step. |
| `tests/` | Real Chrome windows, clicked through with Playwright, and hundreds of everyday tabs, to-do lists and long rambles that keep Sift honest about what belongs to a step and what you meant. |
| `play.js` | A pretend Chrome, so the real extension runs in a normal web page. |
| `build.py` | Makes `sift.zip`, turns the first-run tour into the website's demo, and makes the two pages inside `play.html`. |
| everything else | The website, served by GitHub Pages. |

To run the tests: `npm install`, `npx playwright install chromium`, then `npm test`. The windows really open, so on a server run it with `xvfb-run -a npm test`.

The small server that carries messages between Sift and a connected chatbot isn't in this repo.
