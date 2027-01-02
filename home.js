// The home page: which scene the browser window plays, the buttons under it, and the forest.
import { stage } from './stage.js';
import { CAPTIONS } from './captions.js';
const $ = s => document.querySelector(s), still = matchMedia('(prefers-reduced-motion:reduce)').matches;

// once sift is in the chrome web store, its link goes here and every button leads to it
const STORE = '';
if (STORE) for (const a of document.querySelectorAll('[data-add]')) a.href = STORE;

// ---- the window plays the part you're reading ----
const show = stage($('#stage'), { still }), parts = [...document.querySelectorAll('.part')], steps = parts.filter(p => p.dataset.name);
$('#marks').append(...steps.map((part, i) => {
  const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.append(String(i + 1)); const name = document.createElement('span'); name.textContent = ' ' + part.dataset.name; b.append(name);
  b.setAttribute('aria-label', `part ${i + 1}, ${part.dataset.name}`); b.onclick = () => part.scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); li.append(b); return li;
}));

// on a computer the five steps are recordings of sift in a real chrome window. on a phone their words would be too small to read, so the drawing plays
// there. it also plays when a recording won't load
const film = $('#film'), wide = matchMedia('(min-width:900px) and (min-height:561px)'), clips = new Map(), TYPES = { webm: 'video/webm', mp4: 'video/mp4' };
function clip(name) {
  if (!name || !wide.matches) return null;
  if (clips.has(name)) return clips.get(name);
  const v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: still ? 'none' : 'auto', ...(still && { poster: `media/${name}.jpg` }) });
  for (const ext in TYPES) { const s = document.createElement('source'); s.src = `media/${name}.${ext}`; s.type = TYPES[ext]; v.append(s); }
  v.lastChild.addEventListener('error', () => { clips.set(name, null); v.remove(); if (now?.dataset.clip === name) play(now); });
  clips.set(name, v); film.append(v); return v;
}
let now = null, paused = false, away = false;
function play(part) {
  const v = clip(part.dataset.clip), ready = v && (still || v.readyState > 1), run = () => paused || away || still ? v.pause() : v.play().catch(() => {});
  film.classList.toggle('on', !!ready); $('#stage').toggleAttribute('inert', !!ready); $('#note').textContent = ready && !still ? 'example tabs, sped up' : 'example tabs';
  for (const x of clips.values()) if (x && x !== v) { x.classList.remove('on'); x.pause(); }
  if (!ready) { show.pause(paused); show.show(part.dataset.scene); }   // the drawing, until the recording is there
  if (v && !ready) { v.addEventListener('loadeddata', () => now === part && play(part), { once: true }); run(); return; }
  if (!v) return;
  film.setAttribute('aria-label', show.say(part.dataset.scene)); show.pause(true); if (!v.classList.contains('on')) v.currentTime = 0; v.classList.add('on'); run();
  clip(steps[steps.indexOf(part) + 1]?.dataset.clip);   // the next one loads already
}
// a few words under what's happening, when it happens
const cap = document.createElement('p'); cap.className = 'cap'; film.append(cap); let said = '';
if (!still) setInterval(() => {
  const v = film.querySelector('video.on'), words = v && film.classList.contains('on') ? (CAPTIONS[now.dataset.clip] || []).findLast(([at]) => at <= v.currentTime)?.[1] || '' : '';
  if (words === said) return; said = words; if (words) cap.textContent = words; cap.classList.toggle('on', !!words);
}, 120);
new IntersectionObserver(([e]) => { away = !e.isIntersecting; if (now) play(now); }).observe($('#window'));
wide.addEventListener('change', () => now && play(now));
if (!still) setTimeout(() => clip(steps[0].dataset.clip), 2500);

const marks = [...document.querySelectorAll('#marks button')];
function read() {   // the part in the middle of the screen, or just under the window on a phone
  const short = innerHeight < 561, phone = innerWidth < 900 && !short, box = $('#stick').getBoundingClientRect(), line = phone ? box.bottom + innerHeight * .2 : innerHeight * .5, waiting = phone && box.top > $('header').offsetHeight + 40;
  const part = waiting ? parts[0] : parts.findLast(p => p.getBoundingClientRect().top <= line) || parts[0];   // waiting: on a phone, before the window reaches the top
  const below = $('#story').getBoundingClientRect().bottom < innerHeight * .35 && under(); document.body.dataset.bg = below === false ? part.dataset.bg : COLORS[below] || steps.at(-1).dataset.bg;
  const link = below === 'ai' || below === 'questions' ? below : below === 'get' || part === parts[0] ? '' : part.id === 'why' ? 'why' : 'how'; for (const a of document.querySelectorAll('header nav a')) a.hash === '#' + link ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  if (part === now) return; now = part; play(part); marks.forEach((b, i) => i === steps.indexOf(part) ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
}
const COLORS = { forest: 'sky', ai: 'white', questions: 'white', get: 'hot' };
const under = () => Object.keys(COLORS).findLast(id => document.getElementById(id).getBoundingClientRect().top <= $('header').offsetHeight + 1) || '';   // the section that's behind the bar at the top
let soon = 0; const later = () => { soon ||= requestAnimationFrame(() => { soon = 0; read(); walk(); }); };
addEventListener('scroll', later, { passive: true }); addEventListener('resize', later);
const pause = $('#pause'); pause.hidden = still; pause.onclick = () => { paused = !paused; pause.textContent = paused ? 'play' : 'pause'; play(now); };

// ---- the little guy looks at your mouse ----
addEventListener('pointermove', e => {
  for (const eyes of [$('#eyes'), $('#get .eyes')]) { const r = eyes.ownerSVGElement.getBoundingClientRect(), a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); eyes.setAttribute('transform', `translate(${(Math.cos(a) * 5).toFixed(1)} ${(Math.sin(a) * 4).toFixed(1)})`); }
}, { passive: true });

// ---- the forest. it's drawn when you get close, and scrolling walks you into it ----
let forest = null; const walk = () => { if (!forest) return; const r = $('#forest').getBoundingClientRect(); forest.walk(Math.max(0, Math.min(1, -r.top / (r.height - innerHeight))) * .7); };   // not all the way, because at the end there's only one left
new IntersectionObserver(async ([e], seen) => {
  if (!e.isIntersecting || forest) return; seen.disconnect();
  try { const [{ forest: make }, { TREES }] = await Promise.all([import('./lib/forest.js'), import('./trees.js')]); forest = make($('#trees'), { trees: TREES, still, onPick() {}, below: $('#land>p') }); walk(); } catch (err) { console.warn(err); }
}, { rootMargin: '900px' }).observe($('#forest'));
read();
globalThis.__sift = { show, read, get now() { return { scene: now?.dataset.scene, clip: film.querySelector('video.on')?.currentSrc.split('/').pop() || '' }; } };
