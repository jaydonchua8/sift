// Connecting somebody's own chatbot in as few clicks as it allows, and the words it gets to sort their tabs.

// claude has its own "add connector" window, and it opens with everything filled in
export const addToClaude = link => 'https://claude.ai/customize/connectors?' + new URLSearchParams({ modal: 'add-custom-connector', connectorName: 'Sift', connectorUrl: link });
const q = (page, words) => `${page}?q=${encodeURIComponent(words)}`;

// add: the page where the link goes in. ask: opens a chat with the words already in it. fills: if that works. gemini's address can't hold any words,
// so there they're copied first and pasted
export const BOTS = {
  claude: {
    add: addToClaude,
    ask: words => q('https://claude.ai/new', words),
    fills: true,
    steps: ["press continue, then add. it's all filled in for you. if it asks how to sign in, pick no sign-in first"],
  },
  chatgpt: {
    add: () => 'https://chatgpt.com/plugins',
    ask: words => q('https://chatgpt.com/', words),
    fills: true,
    steps: [   // tried for real on january 1, 2027, on the free plan
      "press add in the top right, then add custom mcp server. if it isn't there, turn on developer mode in chatgpt's settings",
      "name it sift and paste the link under connection. it's already copied",
      'set authentication to no authentication, tick the box, and press create as a plugin',
      'press connect sift',
    ],
  },
  gemini: {
    add: () => 'https://gemini.google.com/apps',
    ask: () => 'https://gemini.google.com/app',
    fills: false,
    steps: [   // the same
      "press custom in the top right. if it isn't there, switch to your personal google account",
      "paste the link and press next. it's already copied",
      'scroll down, tick the box, and press connect',
      'press connect one more time',
    ],
  },
};
export async function theBot() {
  const { ai, bot } = await chrome.storage.local.get(['ai', 'bot']);
  return [ai, bot].find(name => Object.hasOwn(BOTS, name)) || 'claude';
}
export const useBot = bot => chrome.storage.local.set({ bot });

// ---- its tab ----
// connecting and asking happen in the same tab, so sift never opens more than one. that tab isn't one of theirs, so it doesn't get sorted or counted.
// after half an hour, or when they went somewhere else in it, it's a tab like any other
const HOSTS = /^https:\/\/(claude\.ai|chatgpt\.com|gemini\.google\.com)\//, FOR = 30 * 60e3;
export async function botTab() {
  const { botTab: mine } = await chrome.storage.session.get('botTab');
  const tab = mine && Date.now() - mine.at < FOR && await chrome.tabs.get(mine.id).catch(() => null);
  return tab && HOSTS.test(tab.pendingUrl || tab.url || '') ? tab.id : null;
}
// same: go on in the tab that's there already, if it still is
export async function openBot(url, same) {
  const old = same && await botTab(), tab = old ? await chrome.tabs.update(old, { url, active: true }) : await chrome.tabs.create({ url });
  await chrome.storage.session.set({ botTab: { id: tab.id, at: Date.now() } });
}

// ---- what to say to it ----
// They see these words and send them themselves, so it's written the way they'd ask
const HOW = `branches are things i'm trying to get done, in 1 to 3 words. leaves are what i need to finish on each tab, in 2 to 6 words, with the tab ids in brackets. like this:

- math homework
  - finish the eigenvectors module [12, 15]
  - submit homework 5 [13]

`;
export const SORT = `sift my tabs. read my sift board, then use grow_tree to put every open tab on my tree. ${HOW}`
  + "use what you know about me, like my classes and deadlines. most urgent first. leave out tabs that aren't for anything, and sift puts them in a group called later.";
export const TALK = `help me sift my tabs. read my sift board, ask me up to 3 short questions about what i'm working on, then use grow_tree to put every open tab on my tree. ${HOW}`
  + "use what you know about me. most urgent first. leave out tabs that aren't for anything. sift keeps those for later.";
