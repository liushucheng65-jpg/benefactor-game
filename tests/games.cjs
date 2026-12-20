const {Table,live,score,clash,distinct}=require('../src/table.js');
const decide=require('../src/bots.js');
const assert=require('node:assert/strict');
const played={};
let actions=0;
const games=Number(process.argv[2]||400);
for(let seed=1;seed<=games;seed++) {
  let s=seed;
  const random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
  const g=new Table(random);
  const visible=new Proxy(g,{get(t,k) {
    if(k==='deck'||k==='random') throw Error('策略读取了暗牌');
    return t[k];
  }});
  let n=0;
  while(g.phase!=='over') {
    if(g.phase==='round') g.begin();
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
    assert.equal(cards.length,117);
    assert.equal(new Set(cards.map(c=>c.id)).size,117);
    assert.ok(++n<3000);
    for(const p of g.people) {
      assert.ok(Number.isInteger(score(p))&&score(p)>=0);
      assert.ok(['live','stop','freeze','bust'].includes(p.state));
      p.row.forEach((c,i)=>assert.equal(clash(p.row.slice(0,i),c),''));
    }
    if(['turn','target','discover'].includes(g.phase)) assert.ok(live(g.people[g.turn]));
  }
  assert.ok(Math.max(...g.totals())>=200);
  assert.ok(g.totals().every((s,i)=>s-g.history.at(-1)[i]<200));
  assert.ok(!g.people.some(live));
  assert.equal(g.bestRounds()[0].points,Math.max(...g.history.flat()));
}
if(games>=100)assert.deepEqual(Object.keys(played).sort(),'add drop freeze give half pick single steal stop swap triple'.split(' ').sort());
console.log(games+' 局完成，'+actions+' 次决策，117 张牌每步守恒。',played);
