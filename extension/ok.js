// What sift reads, who gets it, what it keeps and what it changes, in the same words wherever it says so. Nothing gets looked at before you say ok.
import { PAGES } from './tabs.js';
import { el } from './small.js';

// the one that's always next to the button
export const SHORT = 'to sort them, i read the title, address and first lines of each tab. next you pick which ai does it, and nobody else gets any of '
  + 'that. extra copies of a tab get closed, and undo brings them back.';

// and all of it, for anyone who wants to know. this has to stay true: read.js reads, ai.js and connect.js send, done.js and extras.js close tabs.
// "sites i recognize", because no list knows every bank
const READS = [
  ['what i read', 'the title and address of every open tab, and the first lines of each page. in a chat with an ai, i read what you asked it. '
    + 'on sites i recognize as email, messages, banks, health or sign-in pages, and on your own network, i never read the page.'],
  ['who gets it', 'only the ai you pick. claude, chatgpt and gemini get the titles of your tabs and the names on your tree. that goes through '
    + "sift's own server, which doesn't keep it. a claude api key sends the titles, the addresses and the first lines straight to anthropic. "
    + "chrome's own ai sends nothing. an ai that isn't on your computer never hears about sites i recognize as email, messages, banks, health "
    + 'or sign-in pages. it only gets the words "private tab".'],
  ['what i keep', 'your tree, your forest, and the names and addresses of the tabs i closed for you, for 30 days. all of it stays on this '
    + 'computer, and the text of a page is never saved.'],
  ['what i change', "your new tab page and your tab groups. while you're on a leaf, distracting sites are blocked. when i sort, extra copies of a "
    + 'tab and empty new tabs close. when you press done on a leaf, its tabs close. when you come back from a break early, the distracting sites '
    + "you opened close. you can get them back from the trash can. if you don't want the new tab page, you can turn it off in settings."],
];
export const readsList = () => el('dl', 'reads', ...READS.map(([what, how]) => el('div', '', el('dt', '', what), el('dd', '', how))));

// from the chrome store, chrome asks about reading pages when you say ok, and this says so first. '' when it's allowed already
export async function asks() {
  const allowed = await chrome.permissions.contains(PAGES).catch(() => true);
  return allowed ? '' : 'next, chrome asks if i can read your pages. if you say no, i go by titles and addresses.';
}
// it has to be the click itself that asks chrome. call this first, before anything you have to wait for
export async function allow() {
  const asked = chrome.permissions.request(PAGES).catch(() => false);
  await chrome.storage.local.set({ agreed: 2 });
  await asked;
}
