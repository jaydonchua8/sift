// New files in sift's folder? Start over with them, so an update never needs a trip to chrome://extensions.
// Installed from the chrome store, this never does anything: chrome swaps the whole folder itself.
const mine = chrome.runtime.getManifest().version, there = await fetch('/manifest.json', { cache: 'no-store' }).then(r => r.json()).then(m => m.version).catch(() => mine);
if (there !== mine && (await chrome.storage.local.get('restarted')).restarted !== there) {   // once for each version, so it can't go round in circles
  await chrome.storage.local.set({ restarted: there }); chrome.runtime.reload(); await new Promise(() => {});
}
