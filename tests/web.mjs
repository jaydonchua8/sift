// A pretend internet for trying sift in a real chrome. Every address below answers with a small plain page that has the right title and its own icon.
// No logos, just letters. An address that isn't here gets a page with its own name on it.
import https from 'node:https';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// host and path: [tab title, letter, color, heading, text]
export const SITES = {
  'www.khanacademy.org/math/linear-algebra/eigen': ['Eigenvalues and eigenvectors | Khan Academy', 'k', '#14a085', 'Eigenvalues and eigenvectors', 'Unit 3 of Linear Algebra. 4 of 7 skills done. Finish this module to unlock the unit test.'],
  'canvas.school.edu/courses/257/assignments/5': ['Homework 5: Eigenvalues', 'c', '#d64027', 'Homework 5: Eigenvalues', 'MATH 257. Due Friday at 11:59pm. Upload a PDF. Not submitted yet.'],
  'www.youtube.com/watch?v=PFDu9oVAE': ['Eigenvectors explained in 10 minutes - YouTube', 'y', '#e02f2f', 'Eigenvectors explained in 10 minutes', 'A visual introduction to eigenvectors and eigenvalues for a linear algebra class.'],
  'www.allrecipes.com/recipe/79543/fried-rice': ['Easy Fried Rice Recipe', 'a', '#e8702a', 'Easy fried rice', 'Ready in 15 minutes. Leftover rice, eggs, peas, carrots, soy sauce.'],
  'www.instacart.com/store/cart': ['Your cart - Instacart', 'i', '#0a8f3c', 'Your cart', '6 items. Jasmine rice, eggs, frozen peas, carrots, green onions, soy sauce. Checkout.'],
  'docs.google.com/document/d/1resumeresumeresume/edit': ['Resume - Google Docs', 'd', '#3b78e7', 'Resume', 'Education. Experience. Projects. Last edit was 3 days ago.'],
  'www.linkedin.com/jobs/view/4051234567': ['Software Engineer Intern, Summer 2027 | LinkedIn', 'l', '#1f62b5', 'Software Engineer Intern, Summer 2027', 'Apply by January 15. Resume required. 120 applicants.'],
  'jobs.example.com/swe-intern': ['SWE Intern application', 'j', '#5c4fd6', 'Apply: SWE Intern', 'Name, resume, and two short answers.'],
  'www.reddit.com/r/mechanicalkeyboards/': ['r/MechanicalKeyboards', 'r', '#f0560d', 'r/MechanicalKeyboards', 'Hot posts'],
  'www.instagram.com/': ['Instagram', 'i', '#c13584', 'Instagram', 'Your feed'],
  'www.netflix.com/browse': ['Netflix', 'n', '#b00610', 'Netflix', 'Who is watching?'],
  'www.amazon.com/dp/B0DESKLAMP': ['LED Desk Lamp : Amazon.com', 'a', '#333d47', 'LED desk lamp', '$24.99'],
  'en.wikipedia.org/wiki/Capybara': ['Capybara - Wikipedia', 'w', '#6b6b6b', 'Capybara', 'The largest living rodent.'],
  'www.youtube.com/watch?v=lofi12345ab': ['lofi beats to study to - YouTube', 'y', '#e02f2f', 'lofi beats to study to', 'Live now'],
  'news.example.com/': ['Morning news', 'n', '#444444', 'Morning news', 'Top stories'],
  'mail.google.com/mail/u/0/': ['Inbox (12) - Gmail', 'm', '#d9503f', 'Inbox', ''],
  'www.google.com/search?q=what+is+an+eigenvector': ['what is an eigenvector - Google Search', 'g', '#4a7fe0', 'what is an eigenvector', 'Results'],
};

const icon = (letter, color) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${color}"/>`
  + `<text x="16" y="23" font-family="Host Grotesk,Arial" font-weight="800" font-size="21" text-anchor="middle" fill="#fff">${letter}</text></svg>`)}`;
const LOOK = `body{margin:0;font:18px/1.5 "Host Grotesk",Arial,sans-serif;color:#1c1b1a;background:#fff}
  header{height:56px;display:flex;align-items:center;gap:12px;padding:0 28px;border-bottom:1px solid #e7e4e0;font-weight:700}
  header i{width:26px;height:26px;border-radius:7px;color:#fff;display:grid;place-items:center;font-style:normal;font-weight:800}
  main{max-width:720px;margin:48px auto;padding:0 28px}h1{font-size:38px;line-height:1.1;letter-spacing:-.03em}hr{border:0;height:14px;border-radius:7px;background:#efece8;margin:18px 0}`;

export function body(host, path, sites = SITES) {
  const site = sites[host + path] || sites[host + path.split('?')[0]];
  if (!site) return `<!doctype html><title>${host}</title><h1>${host}</h1>`;
  const [title, letter = title[0], color = '#6b6b6b', heading = title, text = ''] = site, lines = [92, 80, 86, 60].map(n => `<hr style="width:${n}%">`).join('');
  return `<!doctype html><meta charset="utf-8"><title>${title}</title><link rel="icon" href="${icon(letter, color)}"><style>${LOOK}</style>`
    + `<header><i style="background:${color}">${letter}</i>${host.replace('www.', '')}</header><main><h1>${heading}</h1><p>${text}</p>${lines}</main>`;
}

// sites: more of them, for one test. answer(request, response): gets every request first, and says true if it took care of it
export async function web(port, { sites = {}, answer } = {}) {
  const key = join(tmpdir(), 'sift-web.key'), cert = join(tmpdir(), 'sift-web.crt'), all = { ...SITES, ...sites };
  if (!existsSync(cert)) execSync(`openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj /CN=sift.test -keyout ${key} -out ${cert} 2>/dev/null`);
  const server = https.createServer({ key: readFileSync(key), cert: readFileSync(cert) }, async (request, response) => {
    if (await answer?.(request, response)) return;
    response.setHeader('content-type', 'text/html');
    response.end(body(request.headers.host, request.url, all));
  });
  await new Promise(up => server.listen(port, up));
  return server;
}
