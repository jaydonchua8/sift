// The search box people need on a new tab. An address opens, and anything else goes to the search engine you picked in chrome.
const ENDS = new Set((
  'com org net edu gov mil int io ai dev app co me tv gg us uk ca de fr jp in au eu info biz xyz so sh fm ly to be it nl es ch se no fi dk pl '
  + 'pt br mx cn kr tw hk sg nz ie at cz gr il za tech site online store shop blog cloud design page link live news wiki space world games '
  + 'studio club art test'
).split(' '));

// what somebody typed -> an address, or null when it's something to search for
export function address(typed) {
  if (/^(https?|chrome|chrome-extension|file|about|view-source):\S+$/i.test(typed)) return typed;
  const m = typed.match(/^([\w-]+(?:\.[\w-]+)*)(:\d{2,5})?([/?#]\S*)?$/);
  if (!m) return null;
  const [, host, port, rest] = m;
  const parts = host.split('.');
  const end = parts.at(-1).toLowerCase();
  const ip = parts.length === 4 && parts.every(p => /^\d{1,3}$/.test(p) && +p < 256);
  const known = parts.length > 1 && (ENDS.has(end) || port || (rest && /^[a-z]{2,}$/.test(end)));
  // chrome turns http into https by itself, and falls back when a site has none
  return host === 'localhost' || ip || known ? `http://${typed}` : null;
}
export function search(form, me, say) {
  const box = form.querySelector('input');
  form.onsubmit = e => {
    e.preventDefault();
    const typed = box.value.trim();
    const url = address(typed);
    if (!typed) return;
    if (url) chrome.tabs.update(me.id, { url }).catch(() => say("chrome can't open that address."));
    else chrome.search.query({ text: typed, disposition: 'CURRENT_TAB' });
  };
}
