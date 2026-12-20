const assert=require('node:assert/strict');
const {Table,points,decks,distinct,clash,score,CAST}=require('../src/table.js');
const {cast,aids}=decks();
assert.equal(cast.length,85);
assert.deepEqual(CAST,["谭涛","赤小兔","王师傅","瓦莉拉","春哥","方丈","墨衣","狗贼","啦啦啦","安德罗妮","神棍老师","驴哥","衣锦夜行","戴佳伟"]);
assert.deepEqual(CAST.map((_,v)=>cast.filter(c=>c.value===v).length),[1,1,2,3,4,5,6,7,8,9,10,11,12,6]);
assert.equal(aids.length,32);
assert.equal(new Set(aids.filter(c=>['add','half','double'].includes(c.kind)).map(c=>c.name)).size,12);
for(const [key,count] of [["chance",3],["freeze",2],["triple",2],["steal",3],["swap",3],["drop",3],["give",2],["discover",2]]) assert.equal(aids.filter(c=>c.kind===key).length,count);
for(const a of cast) for(const b of cast) {
  if(a.id===b.id) continue;
  const pair=[a.value,b.value];
  const hit=a.value===b.value && a.value!==13 || pair.includes(13) && [10,7,2].some(x=>pair.includes(x));
  assert.equal(!!clash([a],b),hit);
}
let counter=300;
function card(type) {
  const source=typeof type==='number'?cast.find(c=>c.value===type):aids.find(c=>c.kind===type||c.name===type);
  assert.ok(source,String(type));
  return {...source,id:counter++};
}
const row=(...r)=>r.map(card);
assert.equal(points(row(13,12,'half','+6','−4')),14);
assert.equal(points(row(13,12,'half','double','+2')),27);
assert.equal(points(row(0,'−8')),0);
assert.equal(points(row(13,13,12,11,9,8,4,0)),85);
assert.equal(distinct(row(13,13,13,13,13,13)),1);
function setup(kind,rows,stream=[4,3,1,8,9]) {
  const g=new Table();
  g.market=[card(kind),card('chance')];
  g.people.forEach((p,i)=>p.row=row(...(rows[i]||[6])));
  g.cast=row(...stream).reverse();
  return g;
}
const use=(g,...targets)=>{
  const args=targets.map(x=>typeof x==='number'?'p'+x:'c'+x.id);
  g.play({kind:'aid',slot:0,args});
};
function finish(g) {while(g.phase==='draw') g.draw()}
let g=setup('chance',[[13,13]],[7,12]);
use(g);finish(g);
assert.equal(score(g.people[0]),38);
assert.equal(g.trash.length,2);
g=setup('swap',[[5],[13,4],[7,8]]);
use(g,g.people[1].row[1],g.people[2].row[1]);
assert.equal(g.people[1].state,'live');
assert.equal(g.people[2].state,'live');
// 两家各有 11 和 12，互换后同时触发同名。
g=setup('swap',[[5],[12,11],[11,12]]);
use(g,g.people[1].row[0],g.people[2].row[0]);
assert.deepEqual(g.people.map(p=>p.state),['live','bust','bust']);
g=setup('swap',[[13,5,'chance'],[7,8]]);
use(g,g.people[0].row[1],g.people[1].row[0]);
assert.equal(score(g.people[0]),13);
assert.equal(score(g.people[1]),13);
g=setup('freeze',[[9],[12]]);
use(g,1);finish(g);
assert.equal(g.people[1].state,'freeze');
assert.equal(g.turn,2);
for(const k of ['half','steal','swap','give','drop','triple','freeze','−8']) {
  assert.ok(g.targets(card(k)).every(args=>args.every(c=>g.ref(c).p.i!==1)));
}
g=setup('triple',[[2],[10,7,'chance']],[13,7,12,11]);
use(g,1);finish(g);
assert.equal(g.people[1].state,'bust');
assert.equal(score(g.people[0]),25);
g=setup('steal',[[13],[7]]);
use(g,g.people[1].row[0]);
assert.equal(g.people[0].state,'bust');
assert.equal(g.people[1].row.length,0);
assert.equal(g.tasks.length,0);
g=setup('give',[[13],[2]]);
use(g,g.people[0].row[0],1);
assert.equal(g.people[1].state,'bust');
g=setup('drop',[[12,'half']]);
use(g,g.people[0].row[1]);assert.equal(score(g.people[0]),12);
g=setup('discover',[[13,13,12,11,9,8,4]],[7,0,4]);
use(g);assert.equal(g.phase,'discover');
g.play({kind:'pick',index:1});
assert.equal(g.people[0].state,'live');
assert.equal(g.tasks.length,1);
assert.equal(score(g.people[0]),85);
finish(g);
assert.equal(g.people[0].state,'bust');
assert.equal(score(g.people[0]),0);
assert.equal(g.turn,1);
g=setup('−6',[[9],[12]]);
use(g,1);assert.equal(score(g.people[1]),6);
assert.throws(()=>g.play({kind:'stop'}));
g=new Table();
for(let i=0;i<8;i++) {
  if(i) g.begin();
  assert.equal(g.turn,i%3);
  for(let j=0;j<3;j++)g.play({kind:'stop'});
}
assert.equal(g.phase,'round');
assert.equal(g.history.length,8);
g.history=[[90,80,90],[90,21,84]];
g.begin();
g.turn=0;
g.people[0].row=row(13,12);
g.people[1].row=row(13,13,12,11,9,8,4,0,6);
g.people[2].row=row(13,13,12);
g.play({kind:'stop'});
assert.equal(g.phase,'turn');
g.play({kind:'stop'});
assert.equal(g.phase,'turn');
g.play({kind:'stop'});
assert.equal(g.phase,'over');
assert.deepEqual(g.totals(),[205,192,212]);
assert.deepEqual(g.bestRounds(),[{round:3,seat:1,points:91}]);
assert.throws(()=>g.begin());
console.log('通过牌量、7140 对实体牌、算术、八种功能、目标范围、连翻中止和整局记分检查。');
