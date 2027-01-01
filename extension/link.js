// Getting claude connected in as few clicks as claude allows. Its own "add connector" window opens with everything filled in.
export const addToClaude = link => 'https://claude.ai/customize/connectors?' + new URLSearchParams({ modal: 'add-custom-connector', connectorName: 'Sift', connectorUrl: link });
const askClaude = text => 'https://claude.ai/new?q=' + encodeURIComponent(text);
// the three chatbots sift can use. claude's own window fills itself in. the other two need the link pasted, so it's copied first
// ask: opens a chat with the words in it. gemini can't be handed words in its address, so they're copied and pasted
export const BOTS = {
  claude: { add: addToClaude, ask: askClaude, fills: true, steps: ['press continue, then add. it\'s all filled in for you', 'if it asks about sign-in, pick no sign-in'] },
  chatgpt: { add: () => 'https://chatgpt.com/plugins', ask: text => 'https://chatgpt.com/?q=' + encodeURIComponent(text), fills: true, steps: ['press +, then add custom mcp server. not there? turn on developer mode in settings, under security and login', 'name it sift and paste the link, it\'s already copied', 'pick no authentication, create it, then install it'] },
  gemini: { add: () => 'https://gemini.google.com/apps', ask: () => 'https://gemini.google.com/app', fills: false, steps: ['use a personal google account. school and work ones can\'t do this yet', 'under custom apps, paste the link. it\'s already copied', 'press next and say yes to sift'] },
};
export const theBot = async () => { const { bot } = await chrome.storage.local.get('bot'); return Object.hasOwn(BOTS, bot) ? bot : 'claude'; };
export const useBot = bot => chrome.storage.local.set({ bot });
export const FIRST = 'look at my sift board and my open tabs, use what you know about me, and grow my tree with what i should be working on. then tell me the first step.';
export const PLAN = 'plan my sift';   // what they typed stays out of the address. claude reads it from the board
// a friend's link looks like .../sift/#sift-abc123-abc123, so nobody has to type the code. only sift's own site is looked at, and only once they've said ok
const CODE = /^https:\/\/jaydonchua8\.github\.io\/sift\/[^#]*#(sift-[a-z0-9]{6}-[a-z0-9]{6})$/;
// nobody hands you a code in the chrome web store, so there sift brings its own. the server counts the people it lets in with it, and stops when it's full
export const STORE = 'sift-chrome-web27x';
export async function invite() { const own = 'update_url' in chrome.runtime.getManifest() ? STORE : ''; if ((await chrome.storage.local.get('agreed')).agreed !== 2) return own; for (const t of await chrome.tabs.query({}).catch(() => [])) { const m = (t.url || '').match(CODE); if (m) return m[1]; } return own; }
