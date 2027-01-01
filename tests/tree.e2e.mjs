// The tree page, the side panel and the popup, the way someone uses them. The windows really open: on a server, run it with xvfb-run -a.
import { chromium } from 'playwright'; import { fileURLToPath } from 'url'; const here = p => fileURLToPath(new URL(p, import.meta.url)).replace(/\/$/, '');
import assert from 'assert';import http from 'http';import {rmSync} from 'fs';
const srv=http.createServer((q,s)=>{s.setHeader('content-type','text/html');s.end(`<title>${decodeURIComponent(q.url.slice(1))}</title><h1>${decodeURIComponent(q.url.slice(1))}</h1>hi`)}).listen(8790);
rmSync('/tmp/t1',{recursive:true,force:true});const X=here('../extension'),P='http://localhost:8790/';const go=()=>chromium.launchPersistentContext('/tmp/t1',{headless:false,colorScheme:'dark',viewport:{width:1280,height:760},args:['--no-sandbox',`--disable-extensions-except=${X}`,`--load-extension=${X}`]});
let c=await go(),sw=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker');const id=sw.url().split('/')[2],w=ms=>new Promise(r=>setTimeout(r,ms)),errs=[],ok=s=>console.log('ok',s);c.on('page',p=>p.on('pageerror',e=>errs.push(e.message)));
await sw.evaluate(()=>chrome.storage.local.set({agreed:2}));
const board=async()=>{const p=await c.newPage();await p.goto(`chrome-extension://${id}/newtab.html`);await w(700);return p};let p=await board();
assert(await p.isVisible('#treeview'));await p.screenshot({path:'/tmp/s0.png'});ok('empty tree');
if(await p.isVisible('#setup'))await p.click('text="i don\'t use one"');await p.fill('#wants',`Here you go:
\`\`\`
- make money
  - library application
    - tailor resume
    - fill out the form
    - submit by friday
  - summer jobs
    - list 20 openings
    - write a short intro
    - send 10 applications
    - send 10 more
  - weekend jobs
    - ask at the bakery
    - fill out the cafe form
- build things people use
  - my app
    - test it for 3 days
    - fix what annoys me
    - put it in a store
  - hackathon
    - pick an idea
    - find a team
    - apply
- do well in school
  - math 101
    - review chapter 4
    - read the syllabus
\`\`\``);await p.click('#fill');await w(700);
assert(await p.isVisible('#maybe'));await p.screenshot({path:'/tmp/s1.png'});await p.click('#yes');await w(1200);assert(!await p.isVisible('#maybe'));await p.screenshot({path:'/tmp/s2.png'});ok('pasted plan shows faded, then added');
const pic=()=>p.evaluate(()=>{const svg=document.querySelector('#picture svg'),F=svg.getBoundingClientRect(),leaves=[...svg.querySelectorAll('.leaf')],ends=[...svg.querySelectorAll('.wood')].flatMap(e=>[0,e.getTotalLength()].map(d=>e.getPointAtLength(d)));
 return{leaves:leaves.length,loose:leaves.filter(g=>{const m=g.transform.baseVal.consolidate().matrix,q=g.firstChild.getPointAtLength(0),x=m.a*q.x+m.c*q.y+m.e,y=m.b*q.x+m.d*q.y+m.f;return!ends.some(e=>Math.hypot(e.x-x,e.y-y)<.5)}).length,names:svg.querySelectorAll('text').length,covered:[...svg.querySelectorAll('text')].filter(t=>{const a=t.getBoundingClientRect(),on=l=>{const n=l.getTotalLength(),m=l.getAttribute('stroke-width')/2,b=t.getBBox();for(let d=0;d<=n;d+=4){const q=l.getPointAtLength(d);if(q.x>b.x-m&&q.x<b.x+b.width+m&&q.y>b.y+3-m&&q.y<b.y+b.height-3+m)return true}};return a.left<F.left||a.right>F.right||getComputedStyle(t).stroke!=='none'||!t.previousElementSibling?.matches('.tag')&&[...svg.querySelectorAll('.wood')].some(on)||leaves.some(g=>{const b=g.getBoundingClientRect();return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top})}).map(t=>t.textContent)}});
for(const [width,height] of [[1024,640],[1280,760]]){await p.setViewportSize({width,height});await w(400);const r=await pic();assert(r.leaves===17&&r.names>=3,JSON.stringify(r));assert.equal(r.loose,0);assert.deepEqual(r.covered,[])}ok('every stem stops at its leaf, and no name covers a leaf or a branch');
const msg=(m)=>p.evaluate(m=>chrome.runtime.sendMessage(m),m),tree=()=>p.evaluate(async()=>(await import('/focus-read.js')).getTree()),node=async n=>(await tree()).nodes.find(x=>x.name===n);
const other=await c.newPage();await other.goto(P+'random youtube video');await w(400);
await p.bringToFront();await p.click('#now .btn.main');await w(700);let t=await tree();assert.equal(t.nodes.find(n=>n.id===t.now).name,'tailor resume');ok('start picks the first step');
const wid=await p.evaluate(async()=>(await chrome.tabs.getCurrent()).windowId);
const a=await c.newPage();await a.goto(P+'tailor resume for a library job');const b=await c.newPage();await b.goto(P+'lebron highlights 2026');await w(3500);
let st=await sw.evaluate(async()=>(await chrome.storage.session.get('strays')).strays);console.log('  strays',st.map(x=>x.title));assert(st.some(x=>x.title.includes('lebron'))&&!st.some(x=>x.title.includes('random')));ok('a new tab that does not fit is asked about, an old one is not');
const side=await c.newPage();await side.setViewportSize({width:360,height:760});await side.goto(`chrome-extension://${id}/sidepanel.html`);await w(500);await side.screenshot({path:'/tmp/s3.png'});
const ask=n=>side.locator('.stray',{hasText:n});assert((await ask('lebron').innerText()).includes('do you need this right now?'));
if(st.some(x=>x.title.includes('tailor'))){await ask('tailor').locator('button:text-is("yes")').click();await w(900)}else ok('the tab that fits joined by itself');
await ask('lebron').locator('.btn.main:text-is("no, save it for later")').click();await w(1200);t=await tree();assert.equal(t.parked.length,1);assert(b.isClosed());ok('no, save it for later saves it and closes it');
let gs=await sw.evaluate(async()=>(await chrome.tabGroups.query({})).map(g=>[g.title,g.color]));console.log('  groups',gs);assert.deepEqual(gs,[['tailor resume','green']]);assert.equal((await node('tailor resume')).tabs.length,1);ok('kept tab is in the step group and remembered');
await side.reload();await w(500);await side.screenshot({path:'/tmp/s4.png'});
await side.click('#step .btn.main');await w(2500);t=await tree();assert.equal(t.nodes.find(n=>n.id===t.now).name,'fill out the form');assert(a.isClosed());ok('done closes its tabs and starts the next domino');
await side.click('#step .btn.main');await w(1200);await side.click('#step .btn.main');await w(1500);t=await tree();assert.equal(t.now,null);console.log('  ',await side.innerText('#step'));ok('finished branch stops and offers the next one');
await p.bringToFront();await w(1500);await p.screenshot({path:'/tmp/s5.png'});
await p.click('#all');await w(300);await p.click('#branches .tick[aria-label="done with send 10 more"]');await w(700);assert((await node('send 10 more')).done);await p.click('#branches .tick[aria-label="done with send 10 more"]');await w(500);assert(!(await node('send 10 more')).done);ok('tick and untick');
await p.click('#branches .what:text-is("my app")');await p.keyboard.type('ship my app');await p.keyboard.press('Enter');await w(400);assert(await node('ship my app'));ok('rename');
await p.fill('#goal input','get fit');await p.press('#goal input','Enter');await w(500);await p.keyboard.type('pay rent');await p.keyboard.press('Enter');await w(500);assert.equal((await node('pay rent')).in,null);assert.equal((await node('get fit')).in,null);ok('goals one after another, from the keyboard');
await p.click('#branches [aria-label="add a step under get fit"]');await w(300);await p.keyboard.type('run 3 times');await p.keyboard.press('Enter');await w(500);assert.equal((await node('run 3 times')).in,(await node('get fit')).id);ok('and steps under one of them');await p.keyboard.press('Escape');
// tabs come back after a restart
await msg({type:'tree:focus',id:(await node('pick an idea')).id});const h=await c.newPage();await h.goto(P+'pick an idea hackathon ideas');await w(3500);st=await sw.evaluate(async()=>(await chrome.storage.session.get('strays')).strays);for(const x of st)await msg({type:'tree:keep',tabId:x.id});await w(1500);assert.equal((await node('pick an idea')).tabs.length,1);await c.close();
c=await go();sw=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker');c.on('page',p=>p.on('pageerror',e=>errs.push(e.message)));p=await board();assert((await p.innerText('#now')).includes('pick an idea'));await p.click('#now .btn:not(.main)');await w(1800);assert(c.pages().some(x=>x.url().includes('hackathon')));ok('after a restart the step is still there and one click opens its tabs');
await p.bringToFront();await p.click('[data-view=tabs]');await w(500);assert(await p.isVisible('#new'));await p.fill('#new','call the dentist');await p.press('#new','Enter');await w(400);assert(await node('call the dentist'),'it goes on the tree');await p.screenshot({path:'/tmp/s6.png'});await msg({type:'tree:remove',id:(await node('call the dentist')).id});ok('the tabs page still works, and what you type there goes on the tree');
for(const n of (await tree()).nodes)await msg({type:'tree:undone',id:n.id});const S=await p.evaluate(async()=>{const T=await import('/tree.js'),t=await(await import('/focus-read.js')).getTree();return T.steps(t).map(n=>n.id)});for(const s of S.slice(0,-1))await msg({type:'tree:done',id:s});await p.click('[data-view=tree]');await w(1200);const flowers=()=>p.evaluate(()=>[document.querySelectorAll('#picture .fl').length,document.querySelector('#picture .grace')?.textContent,!!document.querySelector('#picture .opening')]),left=()=>p.evaluate(()=>[...document.querySelectorAll('#picture .leaf path')].filter(l=>l.getBoundingClientRect().width>2).length);assert.equal(await left(),S.length);assert.deepEqual(await flowers(),[0,undefined,false]);
await msg({type:'tree:done',id:S.at(-1)});await w(5400);await p.screenshot({path:'/tmp/s7.png'});let fl=await flowers();assert(fl[0]>=20&&fl[2],JSON.stringify(fl));assert.equal(await left(),0);assert.equal(fl[1],'a touch of grace');ok(`whole tree: it's wood, and every leaf is one of ${fl[0]} flowers`);await p.setViewportSize({width:1200,height:720});await w(700);fl=await flowers();assert(fl[0]>=20&&!fl[2]);assert.equal(await left(),0);await p.hover('#picture .leaf:nth-child(2)');assert((await p.textContent('#tipbox')).endsWith('(done)'));await p.mouse.move(5,5);await msg({type:'tree:undone',id:S.at(-1)});await w(700);assert.deepEqual(await flowers(),[0,undefined,false]);assert.equal(await left(),S.length);await msg({type:'tree:done',id:S.at(-1)});await w(700);ok('it plays once, a flower still says which step it was, and undoing a step brings the leaves back');
{const q=await c.newPage();await q.setViewportSize({width:360,height:760});await q.goto(`chrome-extension://${id}/popup.html`);await w(900);assert(await q.isVisible('#go'));assert(await q.isVisible('#chat'));await q.screenshot({path:'/tmp/s8.png'});ok('popup');const z=await c.newPage();await z.goto('chrome://newtab/').catch(()=>{});await w(1200);if(!await z.isVisible('#goal input'))await z.click('#all');await z.fill('#goal input','from a real new tab');await z.press('#goal input','Enter');await w(700);assert(await node('from a real new tab'));ok('works on a real new tab')}assert.deepEqual(errs,[]);console.log('errors',errs);await c.close();srv.close();process.exit(0);
