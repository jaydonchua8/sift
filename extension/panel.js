// Is sift's side panel open next to this page? It has the buttons for the leaf you're on, so then the page doesn't show them too.

// me: this tab
export async function panelHere(me) {
  const panels = await chrome.runtime.getContexts({ contextTypes: ['SIDE_PANEL'] }).catch(() => []);
  if (!panels.length) return false;
  const windows = await chrome.windows.getAll({ windowTypes: ['normal'] });
  if (windows.length < 2) return true;
  // chrome doesn't say which window a panel is in, it always gives -1. but you can tell by the room it takes next to the page
  const zoom = await chrome.tabs.getZoom(me.id).catch(() => 1);
  return outerWidth - innerWidth * zoom > 200;
}
// runs then() whenever it could have opened or closed. older chromes have no events for it, but the page gets narrower or wider
export function onPanel(then) {
  for (const event of ['onOpened', 'onClosed']) chrome.sidePanel?.[event]?.addListener(then);
  for (const event of ['focus', 'resize']) addEventListener(event, then);
}
