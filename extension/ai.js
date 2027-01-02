// The AI that runs from inside sift. There are two:
//   key     your own Anthropic key. titles, addresses and the start of each page go to Anthropic
//   chrome  the model that's built into Chrome. nothing leaves the computer
// A chatbot you connected (claude, chatgpt, gemini) does the sorting in its own window instead. That's in connect.js.
import { load } from './vault.js';

const MODEL = 'claude-haiku-5-5';

// asks the model and gives back what it wrote. onText(everything so far) is called while it writes, if it can do that.
// turns: [{ role, content }], the last one is the question. size: how many tabs it's about
export const askAI = (ai, question) => ai === 'key' ? claude(question) : chromeAI(question);

// how much of each page fits next to everything else, and how many tabs go in one question
export const ROOM = {
  key: tabs => Math.max(160, Math.min(700, Math.floor(90000 / tabs))),
  chrome: tabs => Math.max(60, Math.min(260, Math.floor(6200 / tabs))),
};
export const BATCH = { key: 150, chrome: 30 };

// ---- your own key ----
async function claude({ system, turns, size, signal }) {
  const key = await load('apiKey', '').catch(() => '');
  if (!key) throw new Error('add your anthropic key first.');
  const { model = MODEL } = await chrome.storage.local.get('model');
  const answer = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ model, max_tokens: Math.min(8000, 900 + size * 55), system, messages: turns }),
    signal: AbortSignal.any([AbortSignal.timeout(75000), ...(signal ? [signal] : [])]),
  }).catch(e => {
    if (signal?.aborted) throw e;
    throw new Error(e.name === 'TimeoutError' ? 'claude took too long. try again.' : "couldn't reach claude. check your internet and try again.");
  });
  if (answer.status === 401) throw new Error("that api key didn't work. check it in sift's settings.");
  if (!answer.ok) {
    const why = (await answer.json().catch(() => ({}))).error?.message || answer.status;
    throw new Error(`claude had a problem: ${String(why).replace(/\.$/, '').slice(0, 200)}.`);
  }
  return (await answer.json()).content?.map(part => part.text || '').join('') || '';
}

// ---- chrome's built-in model ----
// Chrome wants to know the languages, older versions refuse to be told, and only some take a temperature. so each call tries again with less
const ENGLISH = { expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] };
const STEADY = { temperature: .2, topK: 3 };
async function firstThatWorks(tries) {
  let problem;
  for (const attempt of tries) try { return await attempt(); } catch (e) { problem = e; if (e.name === 'AbortError' || e.name === 'QuotaExceededError') break; }
  throw problem;
}

// 'available', 'downloadable', 'downloading' or 'unavailable'
export async function chromeAIStatus() {
  const model = globalThis.LanguageModel;
  if (!model) return 'unavailable';
  return firstThatWorks([() => model.availability(ENGLISH), () => model.availability()]).catch(() => 'unavailable');
}

async function chromeAI({ system, turns, shape, signal, onText }) {
  const model = globalThis.LanguageModel;
  if (!model) throw new Error("chrome's ai isn't in this browser. connect a chatbot instead.");
  if (await chromeAIStatus() !== 'available') throw new Error("chrome's ai isn't downloaded yet.");
  const start = { signal, initialPrompts: [{ role: 'system', content: system }, ...turns.slice(0, -1)] };
  const talk = await firstThatWorks([
    () => model.create({ ...start, ...ENGLISH, ...STEADY }), () => model.create({ ...start, ...ENGLISH }), () => model.create(start),
  ]);
  const question = turns.at(-1).content;
  const write = async options => {
    let text = '';
    for await (const piece of talk.promptStreaming(question, { signal, ...options })) {
      text = text && piece.startsWith(text) ? piece : text + piece;   // older versions send everything so far each time
      onText?.(text);
    }
    return text;
  };
  try {
    return await write({ responseConstraint: shape, omitResponseConstraintInput: true });
  } catch (e) {
    if (e.name !== 'NotSupportedError' && e.name !== 'TypeError') throw e;
    return await write({});   // it can't be held to a shape, so it only has the example to go by
  } finally { talk.destroy?.(); }
}

// the one-time download. chrome only allows it right after a click. onProgress gets a number from 0 to 1
export async function downloadChromeAI(onProgress) {
  const model = globalThis.LanguageModel;
  if (!model) throw new Error("chrome's ai isn't in this browser. connect a chatbot instead.");
  const monitor = m => m.addEventListener('downloadprogress', e => onProgress?.(e.loaded));
  (await firstThatWorks([() => model.create({ ...ENGLISH, monitor }), () => model.create({ monitor })])).destroy?.();
}
