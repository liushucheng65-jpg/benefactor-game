const {Table,live,score,clash,distinct}=require('../src/table.js');
const decide=require('../src/bots.js');
const assert=require('node:assert/strict');
assert.throws(()=>new Table(Math.random,['一']));
assert.throws(()=>new Table(Math.random,Array(7).fill('二')));
// 同样持有 23 分，验证练习对手的名字和真实决策一致。
{
  const practice=new Table();
  assert.deepEqual(practice.names,['你','吹哥','戴神']);
  practice.patrons=[1,2,3];
  practice.moves=()=>[{kind:'stop'},{kind:'single'}];
  for(const seat of [1,2]){
    practice.turn=seat;
    practice.people[seat].row=[11,12].map(value=>({kind:'cast',value}));
    assert.equal(score(practice.people[seat]),23);
    assert.equal(decide(practice,()=>0).kind,seat===1?'stop':'single');
  }
}
const played={};
let actions=0;
const games=Number(process.argv[2]||400);
for(let seed=1;seed<=games;seed++) {
  let s=seed;
  const random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
  const names=['你','小麦','阿焰','小满','木木','晴天'].slice(0,2+seed%5);
  const g=new Table(random,names);
  const roster=[...g.patrons];
  assert.equal(g.tasks.length,names.length);
  const visible=new Proxy(g,{get(t,k) {
    if(k==='deck'||k==='random') throw Error('策略读取了暗牌');
    return t[k];
  }});
  let n=0;
  while(g.phase!=='over') {
    if(g.phase==='round') {
      const remainder=g.deck.slice();
      g.begin();assert.deepEqual(g.patrons,roster);
      assert.deepEqual(g.deck,remainder);
      assert.equal(g.turn,(g.round-1)%names.length);
      assert.equal(new Set(g.tasks.map(t=>t.seat)).size,names.length);
    }
    else if(g.phase==='draw') g.draw();
    else {
      const moves=g.moves();
      const m=g.turn===0 && seed%2 ? moves[Math.floor(random()*moves.length)] : decide(visible,random);
      let key=m.kind==='aid'?g.pending.kind:m.kind;
      played[key]=(played[key]||0)+1;
      g.play(m);
      actions++;
    }
    const cards=[...g.deck,...(g.pending?[g.pending]:[]),...g.trash,...g.options,...g.people.flatMap(p=>p.row)];
    assert.equal(cards.length,114);
    assert.equal(new Set(cards.map(c=>c.id)).size,114);
    assert.ok(++n<3000);
    for(const p of g.people) {
      assert.ok(Number.isInteger(score(p))&&score(p)>=0);
      assert.ok(['live','stop','freeze','bust'].includes(p.state));
      p.row.forEach((c,i)=>assert.equal(clash(p.row.slice(0,i),c,g.patrons),''));
    }
    if(['turn','target','discover'].includes(g.phase)) assert.ok(live(g.people[g.turn]));
  }
  assert.ok(Math.max(...g.totals())>=200);
  assert.ok(g.totals().every((s,i)=>s-g.history.at(-1)[i]<200));
  assert.ok(!g.people.some(live));
  assert.equal(g.bestRounds()[0].points,Math.max(...g.history.flat()));
}
if(games>=100)assert.deepEqual(Object.keys(played).sort(),'add drop freeze give half pick single steal stop swap triple'.split(' ').sort());
console.log(games+' 局完成，'+actions+' 次决策，114 张牌每步守恒。',played);
