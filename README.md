# Sift

Sift is a Chrome extension that organizes your tabs. An AI sorts every tab you have open by what you're working on, and you finish them one at a time.

[![Messy tabs on the left, and the same tabs sorted on a small tree on the right](share.png)](https://jaydonchua8.github.io/sift/)

[Website](https://jaydonchua8.github.io/sift/) · [Get Sift](https://jaydonchua8.github.io/sift/install.html) · [Privacy](https://jaydonchua8.github.io/sift/privacy.html)

## How it works

1. **Pick an AI to sort them.** Claude, ChatGPT, Gemini, or the one built into Chrome.
2. **It puts your 20 tabs on a tree.** A branch is something you're trying to get done, and a leaf is one website and what you need to finish there.
3. **Pick one and press start.** That website opens, and your other tabs fold up into their groups.
4. **If you open Instagram, Sift stops you.** The same goes for about 290 other sites that are obviously a distraction. Google and YouTube still work. A break is 5, 10 or 15 minutes, and then it brings you back.
5. **Press done, and the tab closes.** When every leaf is done, the tree gets flowers and goes in your forest.

## What the AI gets

| The AI you pick | What leaves your computer |
|---|---|
| Chrome's own | Nothing, because it runs on your computer. That takes 22 GB of free space, and 16 GB of memory or a good graphics card. |
| Claude, ChatGPT or Gemini | The titles of your open tabs and the names on your tree, through Sift's server. |
| A Claude API key | The title, the address and the start of each page. They go straight to Anthropic, which charges you for it. |

When Sift recognizes a site as email, a bank, a health site or a sign-in page, an AI that isn't on your computer only gets the words "private tab". The [privacy page](https://jaydonchua8.github.io/sift/privacy.html) has all of it.

## Install it from this repo

1. `git clone https://github.com/jaydonchua8/sift`
2. Go to `chrome://extensions` and turn on developer mode.
3. Press **Load unpacked** and pick the `extension` folder.

To update, run `git pull` and open a new tab. Sift sees the new files and restarts itself.

## What's in here

| Where | What |
|---|---|
| `extension/` | Sift itself. Plain JavaScript, with no dependencies and nothing to compile. |
| `index.html`, `install.html`, `invite.html`, `privacy.html` | The website, served by GitHub Pages. `invite.html?from=jaydon&to=stefan` greets a friend by name. |
| `media/` | Recordings of Sift in a real Chrome window, for the website. |
| `build.py` | Makes `sift.zip` for the website and `out/sift-store.zip` for the Chrome Web Store. It also fills `lib/`, so the website draws the same tree as the extension. |
| `tests/` | Real Chrome windows, clicked through with Playwright. |

The small server that passes messages between Sift and a connected chatbot isn't in this repo.

## Tests

`npm install`, `npx playwright install chromium`, then `npm test`. Windows open while it runs, so on a server use `xvfb-run -a npm test`.

Sift is made by [Jaydon Chua](https://jaydonchua8.github.io/).
