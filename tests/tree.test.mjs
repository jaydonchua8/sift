// How plans turn into a tree. No browser needed.
import assert from 'assert';import * as T from '../extension/tree.js';
const E={nodes:[],now:null};let t=T.grow(E,T.parse(`Sure! Here's your plan:
\`\`\`
- make money
  - library application
    - tailor resume
    - fill out the form
    - submit by friday
  - weekend jobs
    1. ask at the bakery
- build projects
  - my app
\`\`\`
Good luck!`));
const id=n=>t.nodes.find(x=>x.name===n)?.id,fin=n=>{t=T.change(t,id(n),()=>({done:1}))};
assert.deepEqual(T.steps(t).map(n=>n.name),['tailor resume','fill out the form','submit by friday','ask at the bakery','my app']);
assert.deepEqual(T.path(t,id('tailor resume')).map(n=>n.name),['make money','library application','tailor resume']);
assert.equal(T.colorOf(t,id('submit by friday')),'green');assert.equal(T.colorOf(t,id('my app')),'purple');
assert.equal(T.next(t,null).name,'tailor resume');fin('fill out the form');assert.equal(T.next(t,id('fill out the form')).name,'submit by friday');fin('submit by friday');assert.equal(T.next(t,id('submit by friday')).name,'tailor resume');fin('tailor resume');assert(T.finished(t,id('library application')));assert(!T.finished(t,id('make money')));assert.equal(T.next(t,id('tailor resume')).name,'ask at the bakery');fin('ask at the bakery');assert(T.finished(t,id('make money')));assert.equal(T.next(t,id('ask at the bakery')).name,'my app');fin('my app');assert.equal(T.next(t,id('my app')),null);assert(T.finished(t,null));
let u=T.grow(t,T.parse('- Make Money\n  - interview prep\n    - 20 mock questions'),null,true);assert.equal(u.nodes.filter(n=>n.in===null).length,2);assert(T.finished(u,null),'suggestions do not count');assert.equal(u.nodes.filter(n=>n.maybe).length,2);const q=u.nodes.find(n=>n.name==='20 mock questions').id;let v=T.accept(u,q);assert.equal(v.nodes.filter(n=>n.maybe).length,0);assert(!T.finished(v,null));assert.equal(T.reject(u).nodes.length,t.nodes.length);
v=T.add(t,'polish it',id('my app'));assert(!v.nodes.find(n=>n.name==='my app').done);
assert.deepEqual(T.parse('# school\n- math\n  - lab\n# money\n- jobs').map(n=>[n.name,n.steps.length]),[['school',1],['money',1]]);assert.deepEqual(T.parse('apply to 20 internships\nbuild my app').map(n=>n.name),['apply to 20 internships','build my app']);assert.equal(T.parse('- [x] a\n- [ ] b')[0].done,true);
let deep='';for(let i=0;i<60;i++)deep+=' '.repeat(i*2)+'- n'+i+'\n';let d=T.grow(E,T.parse(deep));assert(Math.max(...d.nodes.map(n=>T.path(d,n.id).length))<=T.DEEP);
let big=T.grow(E,Array.from({length:3000},(_,i)=>({name:'x'+i})));assert.equal(big.nodes.length,T.MAX);
assert.equal(T.tidy('a\u202e<b>\n c'),'a <b> c');const loop={nodes:[{id:'a',in:'b',name:'a'},{id:'b',in:'a',name:'b'}]};T.path(loop,'a');
let m=T.move(t,id('build projects'),-1);assert.equal(T.kids(m,null)[0].name,'build projects');let r=T.remove(t,id('make money'));assert.equal(r.nodes.length,2);console.log('tree ok');
