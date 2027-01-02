// The sites that wait while you're locked in on a leaf: the ones nobody opens to get something done. Put together from the lists that freedom, focus and
// blocksite publish, plus what's popular right now.
// Google, youtube videos, news, music, email, docs, ai chats, messages and stores like amazon are not on here, because people need those for real work.
// A place is a host and everything under it. With a path it's only that part of the site, like youtube's shorts.
export const KINDS = {
  'social media': {
    instagram: ['instagram.com'], tiktok: ['tiktok.com'], 'youtube shorts': ['youtube.com/shorts'], facebook: ['facebook.com', 'fb.com'], x: ['x.com', 'twitter.com'],
    reddit: ['reddit.com'], snapchat: ['snapchat.com'], threads: ['threads.net', 'threads.com'], bluesky: ['bsky.app'], pinterest: ['pinterest.com', 'pinterest.co.uk', 'pinterest.ca'],
    tumblr: ['tumblr.com'], bereal: ['bereal.com'], lemon8: ['lemon8-app.com'], yikyak: ['yikyak.com'], fizz: ['fizzsocial.app'], sidechat: ['sidechat.lol'], ngl: ['ngl.link'],
    vsco: ['vsco.co'], 'we heart it': ['weheartit.com'], 'ask.fm': ['ask.fm'], nextdoor: ['nextdoor.com'], clubhouse: ['clubhouse.com'], mastodon: ['mastodon.social'],
    'truth social': ['truthsocial.com'], weibo: ['weibo.com'], rednote: ['xiaohongshu.com', 'rednote.com'], douyin: ['douyin.com'], kuaishou: ['kuaishou.com', 'kwai.com'],
    likee: ['likee.video'], triller: ['triller.co'], vk: ['vk.com'], odnoklassniki: ['ok.ru'], 'ome.tv': ['ome.tv'], chatroulette: ['chatroulette.com'], 'emerald chat': ['emeraldchat.com'],
    'character.ai': ['character.ai'],
  },
  'shows and streams': {
    netflix: ['netflix.com'], hulu: ['hulu.com'], 'disney+': ['disneyplus.com'], 'hbo max': ['hbomax.com', 'max.com'],
    'prime video': ['primevideo.com', 'amazon.com/gp/video', 'amazon.com/Amazon-Video'], 'apple tv': ['tv.apple.com'], peacock: ['peacocktv.com'], 'paramount+': ['paramountplus.com'],
    'youtube tv': ['tv.youtube.com'], twitch: ['twitch.tv'], kick: ['kick.com'], rumble: ['rumble.com'], crunchyroll: ['crunchyroll.com'], tubi: ['tubitv.com'], 'pluto tv': ['pluto.tv'],
    'roku channel': ['therokuchannel.roku.com', 'therokuchannel.com'], plex: ['watch.plex.tv', 'app.plex.tv'], sling: ['sling.com'], fubo: ['fubo.tv'], philo: ['philo.com'], starz: ['starz.com'],
    'amc+': ['amcplus.com'], 'mgm+': ['mgmplus.com'], 'discovery+': ['discoveryplus.com'], britbox: ['britbox.com'], mubi: ['mubi.com'], shudder: ['shudder.com'], dropout: ['dropout.tv'],
    crackle: ['crackle.com'], 'fandango at home': ['athome.fandango.com', 'vudu.com'], 'movies anywhere': ['moviesanywhere.com'], viki: ['viki.com'], hidive: ['hidive.com'],
    iqiyi: ['iq.com', 'iqiyi.com'], youku: ['youku.tv', 'youku.com'], wetv: ['wetv.vip'], viu: ['viu.com'], bilibili: ['bilibili.com', 'bilibili.tv'], niconico: ['nicovideo.jp'],
    dailymotion: ['dailymotion.com'], trovo: ['trovo.live'], dlive: ['dlive.tv'], hotstar: ['hotstar.com'], sonyliv: ['sonyliv.com'], zee5: ['zee5.com'], crave: ['crave.ca'],
    'bbc iplayer': ['bbc.co.uk/iplayer'], itvx: ['itv.com'], 'channel 4': ['channel4.com'], stan: ['stan.com.au'], binge: ['binge.com.au'],
  },
  games: {
    roblox: ['roblox.com'], minecraft: ['minecraft.net'], fortnite: ['fortnite.com'], steam: ['store.steampowered.com', 'steamcommunity.com'], 'epic games': ['store.epicgames.com'],
    xbox: ['xbox.com'], playstation: ['playstation.com'], nintendo: ['nintendo.com'], ea: ['ea.com'], ubisoft: ['ubisoft.com'], 'battle.net': ['battle.net', 'blizzard.com'],
    'riot games': ['riotgames.com', 'leagueoflegends.com', 'playvalorant.com'], hoyoverse: ['hoyoverse.com', 'hoyolab.com'], supercell: ['supercell.com'], gog: ['gog.com'],
    'op.gg': ['op.gg'], 'u.gg': ['u.gg'], 'tracker.gg': ['tracker.gg'], ign: ['ign.com'], gamespot: ['gamespot.com'], kotaku: ['kotaku.com'], polygon: ['polygon.com'], 'pc gamer': ['pcgamer.com'],
    poki: ['poki.com'], crazygames: ['crazygames.com'], 'coolmath games': ['coolmathgames.com'], miniclip: ['miniclip.com'], 'armor games': ['armorgames.com'], kongregate: ['kongregate.com'],
    newgrounds: ['newgrounds.com'], 'addicting games': ['addictinggames.com'], friv: ['friv.com'], y8: ['y8.com'], kizi: ['kizi.com'], agame: ['agame.com'], pogo: ['pogo.com'], lagged: ['lagged.com'],
    silvergames: ['silvergames.com'], gamepix: ['gamepix.com'], playhop: ['playhop.com'], 'now.gg': ['now.gg'], geoguessr: ['geoguessr.com'], krunker: ['krunker.io'], 'agar.io': ['agar.io'],
    'slither.io': ['slither.io'], 'diep.io': ['diep.io'], 'paper.io': ['paper-io.com'], skribbl: ['skribbl.io'], gartic: ['gartic.io', 'garticphone.com'], 'shell shockers': ['shellshock.io'],
    '1v1.lol': ['1v1.lol'], 'smash karts': ['smashkarts.io'], bloxd: ['bloxd.io'], 'bonk.io': ['bonk.io'], 'moomoo.io': ['moomoo.io'], 'zombs royale': ['zombsroyale.io'], 'buildnow gg': ['buildnow.gg'],
    'chess.com': ['chess.com'], lichess: ['lichess.org'], 'new york times games': ['nytimes.com/games', 'nytimes.com/crosswords'], worldle: ['worldle.teuteuf.fr'], sporcle: ['sporcle.com'],
    jetpunk: ['jetpunk.com'], 'neal.fun': ['neal.fun'], tetris: ['tetris.com'], 2048: ['play2048.co'], 'cookie clicker': ['orteil.dashnet.org'], akinator: ['akinator.com'],
  },
  sports: {
    espn: ['espn.com'], 'bleacher report': ['bleacherreport.com'], nba: ['nba.com'], nfl: ['nfl.com'], mlb: ['mlb.com'], nhl: ['nhl.com'], wnba: ['wnba.com'], ncaa: ['ncaa.com'],
    'yahoo sports': ['sports.yahoo.com'], 'cbs sports': ['cbssports.com'], 'fox sports': ['foxsports.com'], 'nbc sports': ['nbcsports.com'], 'sky sports': ['skysports.com'],
    'the athletic': ['theathletic.com', 'nytimes.com/athletic'], thescore: ['thescore.com'], sofascore: ['sofascore.com'], flashscore: ['flashscore.com'], livescore: ['livescore.com'],
    fotmob: ['fotmob.com'], onefootball: ['onefootball.com'], goal: ['goal.com'], 'premier league': ['premierleague.com'], fifa: ['fifa.com'], uefa: ['uefa.com'], mls: ['mlssoccer.com'],
    'formula 1': ['formula1.com'], ufc: ['ufc.com'], wwe: ['wwe.com'], dazn: ['dazn.com'], 'sb nation': ['sbnation.com'], barstool: ['barstoolsports.com'], overtime: ['overtime.tv'],
    sleeper: ['sleeper.com', 'sleeper.app'],
  },
  'memes and gossip': {
    '9gag': ['9gag.com'], ifunny: ['ifunny.co'], imgur: ['imgur.com'], '4chan': ['4chan.org', '4channel.org'], buzzfeed: ['buzzfeed.com'], 'bored panda': ['boredpanda.com'],
    cheezburger: ['cheezburger.com'], 'know your meme': ['knowyourmeme.com'], memedroid: ['memedroid.com'], 'the chive': ['thechive.com'], ebaumsworld: ['ebaumsworld.com'],
    'the onion': ['theonion.com'], cracked: ['cracked.com'], collegehumor: ['collegehumor.com'], 'funny or die': ['funnyordie.com'], digg: ['digg.com'], fark: ['fark.com'],
    ladbible: ['ladbible.com'], unilad: ['unilad.com'], ranker: ['ranker.com'], uquiz: ['uquiz.com'], 'the useless web': ['theuselessweb.com'], tmz: ['tmz.com'], 'e! online': ['eonline.com'],
    'people magazine': ['people.com'], 'us weekly': ['usmagazine.com'], 'page six': ['pagesix.com'], 'perez hilton': ['perezhilton.com'], 'just jared': ['justjared.com'],
    'hollywood life': ['hollywoodlife.com'], popsugar: ['popsugar.com'], distractify: ['distractify.com'], 'daily mail': ['dailymail.co.uk', 'dailymail.com'], 'the sun': ['thesun.co.uk', 'the-sun.com'],
    'screen rant': ['screenrant.com'], letterboxd: ['letterboxd.com'],
  },
  'comics, anime and fan fiction': {
    webtoon: ['webtoons.com'], tapas: ['tapas.io'], mangadex: ['mangadex.org'], 'manga plus': ['mangaplus.shueisha.co.jp'], viz: ['viz.com'], myanimelist: ['myanimelist.net'], anilist: ['anilist.co'],
    wattpad: ['wattpad.com'], ao3: ['archiveofourown.org'], 'fanfiction.net': ['fanfiction.net'], 'royal road': ['royalroad.com'], webnovel: ['webnovel.com'], quotev: ['quotev.com'],
  },
  'shopping for fun': {
    shein: ['shein.com'], temu: ['temu.com'], aliexpress: ['aliexpress.com', 'aliexpress.us'], wish: ['wish.com'], asos: ['asos.com'], 'fashion nova': ['fashionnova.com'],
    'princess polly': ['princesspolly.com'], depop: ['depop.com'], vinted: ['vinted.com', 'vinted.co.uk'], poshmark: ['poshmark.com'], grailed: ['grailed.com'], stockx: ['stockx.com'], goat: ['goat.com'],
  },
  betting: {
    draftkings: ['draftkings.com'], fanduel: ['fanduel.com'], prizepicks: ['prizepicks.com'], 'underdog fantasy': ['underdogfantasy.com'], bet365: ['bet365.com'], betmgm: ['betmgm.com'],
    'caesars sportsbook': ['caesars.com/sportsbook-and-casino'], 'fanatics sportsbook': ['sportsbook.fanatics.com'], 'thescore bet': ['thescore.bet', 'espnbet.com'], betrivers: ['betrivers.com'],
    'hard rock bet': ['hardrock.bet'], fliff: ['getfliff.com'], bovada: ['bovada.lv'], betonline: ['betonline.ag'], mybookie: ['mybookie.ag'], 'william hill': ['williamhill.com'],
    stake: ['stake.com', 'stake.us'], roobet: ['roobet.com'], rollbit: ['rollbit.com'], csgoempire: ['csgoempire.com'], 'chumba casino': ['chumbacasino.com'], '888casino': ['888casino.com'],
    pokerstars: ['pokerstars.com'], ggpoker: ['ggpoker.com'], partypoker: ['partypoker.com'],
  },
  dating: {
    tinder: ['tinder.com'], bumble: ['bumble.com'], hinge: ['hinge.co'], okcupid: ['okcupid.com'], match: ['match.com'], 'plenty of fish': ['pof.com'], grindr: ['grindr.com'], badoo: ['badoo.com'],
    eharmony: ['eharmony.com'], 'coffee meets bagel': ['coffeemeetsbagel.com'], zoosk: ['zoosk.com'], feeld: ['feeld.co'], happn: ['happn.com'], hily: ['hily.com'], boo: ['boo.world'],
  },
};
export const SITES = Object.assign({}, ...Object.values(KINDS));

// These move to a new address all the time, so a piece of the address gives them away: games that get around a school's filter, and free movies, anime, manga and porn
const MOVING = new RegExp('unblocked|classroom6x|123movies|fmovies|soap2day|putlocker|solarmovie|gomovies|flixhq|sflix|bflix|lookmovie|myflixer|hdtoday|primewire|9anime|gogoanime|kissanime'
  + '|hianime|aniwatch|aniwave|animepahe|animekai|animesuge|animeheaven|mangakakalot|manganato|manganelo|mangafire|mangapark|mangareader|asurascans|asuracomic|reaperscans'
  + '|porn|xvideos|xnxx|xhamster|redtube|hentai|rule34|chaturbate|stripchat|onlyfans|fansly|spankbang|brazzers|eporner|\\.(xxx|porn|adult|sex)$');
// and these belong to one of the sites above, but people build and run things there
const WORK = [
  'create.roblox.com', 'devforum.roblox.com', 'developer.riotgames.com', 'dev.twitch.tv', 'developers.facebook.com', 'business.facebook.com', 'adsmanager.facebook.com', 'engineering.fb.com',
  'developer.x.com', 'docs.x.com', 'ads.x.com', 'developers.reddit.com', 'ads.reddit.com', 'developers.tiktok.com', 'ads.tiktok.com', 'developers.pinterest.com', 'business.pinterest.com',
];

// "https://www.Instagram.com/reels/?x=1" -> { host: 'instagram.com', path: '/reels' }. takes a plain "instagram.com/reels" too
export function spot(address) {
  const text = String(address || '').trim();
  let url;
  try { url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : 'https://' + text); } catch { return null; }
  if (!/^https?:$/.test(url.protocol) || !url.hostname) return null;
  return { host: url.hostname.toLowerCase().replace(/^www\d?\./, '').replace(/\.$/, ''), path: url.pathname.replace(/\/+$/, '') };
}

// is this address in that place? m.instagram.com is in instagram.com, and youtube.com/shorts/abc is in youtube.com/shorts
function inside(place, at) {
  const p = spot(place);
  if (!p || !at) return false;
  const host = at.host === p.host || at.host.endsWith('.' + p.host);
  const path = !p.path || (at.path + '/').toLowerCase().startsWith(p.path.toLowerCase() + '/');
  return host && path;
}

export const within = (place, url) => inside(place, spot(url));

// -> the name to show, like "instagram", or '' when it's fine to open.
// rules: { add, allow }, the places they put on the list or took off it themselves.
// leafHosts: where the leaf they're on is, as hosts or addresses. a leaf on instagram makes instagram fine. one on a youtube video doesn't make shorts fine
export function distraction(url, rules, leafHosts = []) {
  const at = spot(url);
  if (!at || !at.host.includes('.')) return '';
  if (rules?.allow?.some(place => inside(place, at))) return '';
  const leafIsIn = place => leafHosts.some(h => inside(place, spot(h)));
  const added = rules?.add?.find(place => inside(place, at) && !leafIsIn(place));
  if (added) return spot(added).host;
  if (WORK.some(place => inside(place, at))) return '';
  const found = Object.entries(SITES).find(([, places]) => places.some(place => inside(place, at)) && !places.some(leafIsIn));
  return found ? found[0] : MOVING.test(at.host) && !leafIsIn(at.host) ? 'this site' : '';
}
