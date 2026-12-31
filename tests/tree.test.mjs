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
assert.equal(T.colorOf(t,id('submit by friday')),'green');assert.equal(T.colorOf(t,id('my app')),'orange');
assert.equal(T.next(t,null).name,'tailor resume');fin('fill out the form');assert.equal(T.next(t,id('fill out the form')).name,'submit by friday');fin('submit by friday');assert.equal(T.next(t,id('submit by friday')).name,'tailor resume');fin('tailor resume');assert(T.finished(t,id('library application')));assert(!T.finished(t,id('make money')));assert.equal(T.next(t,id('tailor resume')).name,'ask at the bakery');fin('ask at the bakery');assert(T.finished(t,id('make money')));assert.equal(T.next(t,id('ask at the bakery')).name,'my app');fin('my app');assert.equal(T.next(t,id('my app')),null);assert(T.finished(t,null));
let u=T.grow(t,T.parse('- Make Money\n  - interview prep\n    - 20 mock questions'),null,true);assert.equal(u.nodes.filter(n=>n.in===null).length,2);assert(T.finished(u,null),'suggestions do not count');assert.equal(u.nodes.filter(n=>n.maybe).length,2);const q=u.nodes.find(n=>n.name==='20 mock questions').id;let v=T.accept(u,q);assert.equal(v.nodes.filter(n=>n.maybe).length,0);assert(!T.finished(v,null));assert.equal(T.reject(u).nodes.length,t.nodes.length);
v=T.add(t,'polish it',id('my app'));assert(!v.nodes.find(n=>n.name==='my app').done);
assert.deepEqual(T.parse('# school\n- math\n  - lab\n# money\n- jobs').map(n=>[n.name,n.steps.length]),[['school',1],['money',1]]);assert.deepEqual(T.parse('apply to 20 internships\nbuild my app').map(n=>n.name),['apply to 20 internships','build my app']);assert.equal(T.parse('- [x] a\n- [ ] b')[0].done,true);
let deep='';for(let i=0;i<60;i++)deep+=' '.repeat(i*2)+'- n'+i+'\n';let d=T.grow(E,T.parse(deep));assert(Math.max(...d.nodes.map(n=>T.path(d,n.id).length))<=T.DEEP);
let big=T.grow(E,Array.from({length:3000},(_,i)=>({name:'x'+i})));assert.equal(big.nodes.length,T.MAX);
assert.equal(T.tidy('a\u202e<b>\n c'),'a <b> c');const loop={nodes:[{id:'a',in:'b',name:'a'},{id:'b',in:'a',name:'b'}]};T.path(loop,'a');
let m=T.move(t,id('build projects'),-1);assert.equal(T.kids(m,null)[0].name,'build projects');let r=T.remove(t,id('make money'));assert.equal(r.nodes.length,2);
// the forest: a finished goal, or everything, comes out as a tree of its own and can go back in
let f=T.grow(E,T.parse('- homework\n  - read it\n  - do it\n- cooking\n  - eggs'));const at=n=>f.nodes.find(x=>x.name===n).id;assert.throws(()=>T.plant(f,at('homework')),/finished/);for(const [i,n] of ['do it','read it'].entries())f=T.change(f,at(n),()=>({done:100+i,tabs:[{url:'https://a.b'}],group:7}));
assert.throws(()=>T.plant(f),/finished/);assert.throws(()=>T.plant(f,at('do it')),/whole goal/);const one=T.plant(f,at('homework'),'lily');assert.deepEqual(one.tree.nodes.map(n=>n.name),['cooking','eggs']);assert.deepEqual(one.planted.nodes.map(n=>[n.name,n.done]),[['homework',0],['read it',101],['do it',100]]);assert.equal(one.planted.kind,'lily');assert(!JSON.stringify(one.planted).includes('a.b'),'no addresses in the forest');assert.equal(T.called(one.planted),'homework');
const again=T.dig(one.tree,one.planted);assert.equal(again.nodes.length,5);assert(T.finished(again,at('homework')));assert.equal(T.dig(again,one.planted).nodes.length,5,'never twice');f=T.change(f,at('eggs'),()=>({done:102}));const allOf=T.plant(f,null,'daisy');assert.deepEqual([allOf.tree.nodes.length,allOf.planted.nodes.length,T.called(allOf.planted)],[0,5,'homework and cooking']);assert.equal(T.plant(T.dig(allOf.tree,allOf.planted),null,'camellia').planted.kind,'daisy','it keeps its flower');
assert.equal(T.called(T.plant({nodes:'abcdef'.split('').map(n=>({id:n,in:null,name:n,done:1}))}).planted),'a, b, c and 3 more');
// removed by accident: only that comes back, where it was, and whatever happened since then stays
{const was=T.grow(E,T.parse('- a\n  - a1\n  - a2\n- b\n  - b1')),n=x=>was.nodes.find(y=>y.name===x),less=T.remove({...was,now:n('a1').id},n('a').id),left=new Set(less.nodes.map(x=>x.id)),info={gone:was.nodes.filter(x=>!left.has(x.id)),order:was.nodes.map(x=>x.id),now:n('a1').id};let since=T.change(less,n('b1').id,()=>({done:5}));since=T.add(since,'c',null);const back=T.putBack(since,info);assert.deepEqual(back.nodes.map(x=>[x.name,x.done||0]),[['a',0],['a1',0],['a2',0],['b',0],['b1',5],['c',0]]);assert.equal(back.now,n('a1').id);assert.equal(T.putBack(back,info).nodes.length,6,'never twice');assert.equal(T.putBack({...since,now:n('b1').id},info).now,n('b1').id);const orphan=T.putBack(T.remove(less,n('b').id),{...info,gone:info.gone.filter(x=>x.name==='a1')});assert.deepEqual(orphan.nodes.map(x=>[x.name,x.in]),[['a1',null]]);}
console.log('tree ok');
