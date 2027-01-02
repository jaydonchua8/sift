// What install.html and invite.html share: what somebody is reading this on, and sending the page from a phone to a computer.
// It's a plain script in the head, so the right words are there from the first moment.
document.documentElement.classList.add('js');

const agent = navigator.userAgent, platform = navigator.userAgentData?.platform || navigator.platform || '';

// chrome extensions only run on a computer. an ipad says it's a mac, but there is no mac with a touch screen
const onPhone = matchMedia('(hover: none) and (max-width: 820px)').matches
  || /android|iphone|ipad|ipod/i.test(agent)
  || (/mac/i.test(platform) && navigator.maxTouchPoints > 1);

// edge, brave, opera, vivaldi and arc all say chrome in there too. safari and firefox don't
const isChromium = /chrom(e|ium)\/\d/i.test(agent);

const computer = /cros/i.test(agent) ? 'chromebook' : /mac/i.test(platform) ? 'mac' : /win/i.test(platform) ? 'windows' : 'linux';

// copies some text and says so on the button for a moment. gives back whether it worked
async function copy(button, text, { yes = 'copied', no }) {
  const words = button.dataset.words ??= button.textContent;
  const copied = await Promise.resolve().then(() => navigator.clipboard.writeText(text)).then(() => true, () => false);
  button.textContent = copied ? yes : no;
  clearTimeout(button.timer);
  button.timer = setTimeout(() => { button.textContent = words; }, 4000);
  return copied;
}

// on a phone the button opens whatever it has for sending things. a phone without that copies the link
function sendFrom(button) {
  button.href = location.href;   // so holding the button gives the right link too, names and all
  button.onclick = async event => {
    event.preventDefault();
    const copyInstead = () => copy(button, location.href, { yes: 'link copied', no: 'hold this to copy the link' });
    if (!navigator.share) return copyInstead();
    try { await navigator.share({ title: document.title, url: location.href }); } catch (error) { if (error.name !== 'AbortError') copyInstead(); }
  };
}
