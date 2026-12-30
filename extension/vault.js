// What this extension saves about you (your api key, and the trash: the name, color, titles and addresses of groups you finished) is encrypted with AES-GCM first.
// The encryption key is made on this computer, cannot be exported, and stays in this browser's own database.
const result = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let secret = null;
async function makeSecret() {
  const open = indexedDB.open('vault', 1); open.onupgradeneeded = () => open.result.createObjectStore('keys');
  const db = await result(open), read = () => result(db.transaction('keys').objectStore('keys').get('main'));
  let key = await read();
  if (!key) {
    const fresh = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await result(db.transaction('keys', 'readwrite').objectStore('keys').add(fresh, 'main')).catch(() => {});   // the popup and the background may both try. the first one wins
    key = await read();
  }
  db.close(); return key;
}
const getSecret = () => secret ??= makeSecret().catch(e => { secret = null; throw e; });
const toText = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
const toBytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

export async function save(name, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), plain = new TextEncoder().encode(JSON.stringify(value));
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await getSecret(), plain));
  await chrome.storage.local.set({ [name]: { iv: toText(iv), box: toText(box) } });
}
// the key goes too, so nothing left on the disk can be opened
export async function wipe() { await secret?.catch(() => {}); secret = null; await result(indexedDB.deleteDatabase('vault')); }
export async function load(name, fallback) {
  const x = (await chrome.storage.local.get(name))[name];
  if (x == null) return fallback;
  if (!x.box) return x;   // saved by version 0.2, before encryption
  const read = async () => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: toBytes(x.iv) }, await getSecret(), toBytes(x.box))));
  try { return await read(); } catch { secret = null; }   // "forget everything" makes a new key, and this page may still hold the old one
  try { return await read(); } catch { return fallback; }   // the encryption key was wiped, so this can't be opened again
}
