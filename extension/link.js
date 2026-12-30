// Getting claude connected in as few clicks as claude allows. Its own "add connector" window opens with everything filled in.
export const addToClaude = link => 'https://claude.ai/customize/connectors?' + new URLSearchParams({ modal: 'add-custom-connector', connectorName: 'Sift', connectorUrl: link });
export const askClaude = text => 'https://claude.ai/new?q=' + encodeURIComponent(text);
export const FIRST = 'look at my sift board and my open tabs, use what you know about me, and grow my tree with what i should be working on. then tell me the first step.';
export const PLAN = 'plan my sift';   // what they typed stays out of the address. claude reads it from the board
// a friend's link looks like .../sift/#sift-abc123-abc123, so nobody has to type the code. only sift's own site is looked at, and only once they've said ok
const CODE = /^https:\/\/jaydonchua8\.github\.io\/sift\/[^#]*#(sift-[a-z0-9]{6}-[a-z0-9]{6})$/;
export async function invite() { if ((await chrome.storage.local.get('agreed')).agreed !== 2) return ''; for (const t of await chrome.tabs.query({}).catch(() => [])) { const m = (t.url || '').match(CODE); if (m) return m[1]; } return ''; }
