# Sift

**The Chrome extension that gives your tabs purpose.**

[![Sift](share.png)](https://jaydonchua8.github.io/sift/)

Say what you want to get done. Sift breaks it into small steps, shows you one at a time, and clears away the tabs you don't need.

[Website](https://jaydonchua8.github.io/sift/) · [Watch the demo](https://jaydonchua8.github.io/sift/tour.html) · [Install it](https://jaydonchua8.github.io/sift/install.html) · [Invite a friend](https://jaydonchua8.github.io/sift/invite.html) · [Privacy](https://jaydonchua8.github.io/sift/privacy.html)

## How it works

1. **Say what you need to do.** Connect Claude, ChatGPT or Gemini and it plans the steps for you. You can also type them yourself, or let Sift start from the tabs you have open.
2. **Your plan is a tree.** Branches are goals and leaves are steps. Each leaf lights up when you finish its step.
3. **One step at a time.** The step you're on stays beside every page you open, along with why you're doing it.
4. **Clutter gets put away.** If you open something that doesn't fit your step, Sift asks if you need it right now. If you don't, it saves it for later. Finishing a step closes its tabs.

Your goals and tabs stay on your computer unless you connect a chatbot or add your own Claude API key. The [privacy page](https://jaydonchua8.github.io/sift/privacy.html) says exactly what gets sent.

## Run it from the code

1. `git clone https://github.com/jaydonchua8/sift`
2. Open `chrome://extensions` and turn on developer mode.
3. Press **Load unpacked** and pick the `extension` folder.

To update, run `git pull` and open a new tab. Sift sees the new files and restarts itself.

## What's in here

| Where | What |
|---|---|
| `extension/` | Sift itself. Plain JavaScript, no dependencies and no build step. |
| `tests/` | Real Chrome windows, clicked through with Playwright. |
| `build.py` | Makes `sift.zip` and turns the first-run tour into the website's demo. |
| everything else | The website, served by GitHub Pages. |

To run the tests: `npm install`, `npx playwright install chromium`, then `npm test`. The windows really open, so on a server run it with `xvfb-run -a npm test`.

The small server that carries messages between Sift and a connected chatbot isn't in this repo.
