const assert=require('node:assert/strict');
const {Table,points,makeDeck,distinct,clash,score,CAST,drawPatrons,bonds}=require('../src/table.js');
const deck=makeDeck();
const cast=deck.filter(c=>c.kind==='cast'), aids=deck.filter(c=>c.kind!=='cast');
assert.equal(cast.length,86);
assert.deepEqual(CAST,["谭涛","赤小兔","王师傅","瓦莉拉","春哥","方丈","墨衣","狗贼","啦啦啦","安德罗妮","神棍老师","驴鸽","衣锦夜行","异灵术"]);
assert.deepEqual(CAST.map((_,v)=>cast.filter(c=>c.value===v).length),[1,1,2,3,4,5,6,7,8,9,10,11,12,7]);
assert.equal(deck.length,114);
assert.equal(aids.length,28);
assert.equal(new Set(aids.filter(c=>['add','half','double'].includes(c.kind)).map(c=>c.name)).size,12);
for(const kind of ['chance','freeze','triple','steal','swap','drop','give','discover']) {
  assert.equal(aids.filter(c=>c.kind===kind).length,2,kind);
}
// 枚举 13×12×11 条等概率路径。每组三人恰有 6 种次序。
const groups=new Map();
for(let i=0;i<13;i++)for(let j=0;j<12;j++)for(let k=0;k<11;k++){
  const rolls=[(i+.5)/13,(j+.5)/12,(k+.5)/11];
  const trio=drawPatrons(()=>rolls.shift());
  assert.equal(new Set(trio).size,3);
  assert.ok(trio.every(v=>Number.isInteger(v)&&v>=0&&v<13));
  const key=trio.slice().sort((a,b)=>a-b).join(',');
  groups.set(key,(groups.get(key)||0)+1);
}
assert.equal(groups.size,286);
assert.ok([...groups.values()].every(n=>n===6));
for(const key of groups.keys()){
  const trio=key.split(',').map(Number);
  for(let n=0;n<13;n++){
    const host=cast.find(c=>c.value===n),dai=cast.find(c=>c.value===13);
    const expected=trio.includes(n)?'恩人相遇':'';
    assert.equal(clash([dai],host,trio),expected);
    assert.equal(clash([host],dai,trio),expected);
  }
}
const sample=[10,7,2];
for(const a of cast) for(const b of cast) {
  if(a.id===b.id) continue;
  const pair=[a.value,b.value];
  const hit=a.value===b.value && a.value!==13 || pair.includes(13) && [10,7,2].some(x=>pair.includes(x));
  assert.equal(!!clash([a],b,sample),hit);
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
assert.equal(points(row(13,13,12,11,9,8,4,0)),93);
assert.equal(distinct(row(13,13,13,13,13,13)),1);
function setup(rows,stream) {
  const g=new Table();
  g.patrons=sample;
  g.tasks=[];
  g.phase='turn';
  g.people.forEach((p,i)=>p.row=row(...(rows[i]||[6])));
  g.deck=row(...stream).reverse();
  return g;
}
// 驴鸽、谭涛都能被选中，旧名单没有保留关系。
{
  const a=new Table(()=>0),b=new Table(()=>.999);
  assert.deepEqual(a.patrons,[0,1,2]);
  assert.deepEqual(b.patrons,[12,11,10]);
  const p=a.people[0],q=b.people[0];
  p.row=row(7,10,11);
  a.receive(p,card(13));assert.equal(p.state,'live');
  a.receive(p,card(0));assert.equal(p.state,'bust');
  q.row=row(11,'chance');
  b.receive(q,card(13));assert.equal(score(q),11);
  assert.deepEqual(b.events.at(-1).fx,{kind:'meeting',first:11,second:13,saved:true});
}
const use=(g,...targets)=>{
  const args=targets.map(x=>typeof x==='number'?'p'+x:'c'+x.id);
  g.play({kind:'aid',args});
};
const flip=g=>{g.play({kind:'single'});g.draw()};
const pass=g=>g.play({kind:'stop'});
function finish(g) {while(g.phase==='draw')g.draw()}
// 只看本局三位不同恩人，算术倍率不影响加分，移牌后按实际持牌结算。
assert.equal(points(row(10,7,2,'double'),sample),38+6+10);
assert.equal(points(row(10,7,2),[10,7,3]),19+6);
assert.equal(points(row(8,1,0),[0,1,8]),9+8+10);
assert.equal(points(row(12,6,8,0,10,2,9,3),[0,2,3]),50+35+10);
assert.equal(points(row(7,7,2),sample),16);
{
  const h=setup([[10,2],[1],[4]],[7,'steal','freeze']);
  flip(h);
  assert.equal(score(h.people[0]),35);
  assert.deepEqual(h.events.at(-1).fx.ids,['patrons']);
  assert.deepEqual(h.events.at(-1).fx.patrons,sample);
  flip(h);use(h,h.people[0].row.at(-1));
  assert.equal(score(h.people[0]),18);
  h.receive(h.people[0],card(7));
  h.receive(h.people[0],card('chance'));
  h.receive(h.people[0],card(13));
  assert.equal(score(h.people[0]),35);
  flip(h);use(h,0);
  pass(h);pass(h);
  assert.equal(h.history[0][0],35);
}
{
  const h=setup([[10,7],[2],[5]],[2,1,3,13]);
  flip(h);assert.deepEqual(h.events.at(-1).fx.ids,['patrons','six']);
  h.receive(h.people[0],card(13));assert.equal(score(h.people[0]),0);
}
// 乘除只作用于主播分，减到零时羁绊仍保留。
for(const [name,a,b,bonus] of [['师徒',12,6,2],['大狗小狗',8,0,8],['6的',10,2,6],['运瓦技安',9,3,4]]){
  assert.equal(points(row(b,a,'double')),(a+b)*2+bonus);
  assert.equal(points(row(a,b,'half','−10')),bonus);
  assert.deepEqual(bonds(row(a,b)).map(x=>x.name),[name]);
}
assert.equal(points(row(12,6,8,0,10,2,9,3)),50+35);
assert.equal(points(row(13,13,1,2,3,4,5)),41);
{
  const h=setup([[12,1,3,4,5,7],[8],[0]],[6,'steal','give']);
  flip(h);
  assert.equal(score(h.people[0]),38+17);
  assert.deepEqual(h.events.at(-1).fx.ids,['seven','mentor']);
  flip(h);use(h,h.people[0].row.at(-1));
  assert.equal(score(h.people[0]),32);
  flip(h);use(h,h.people[2].row[0],1);
  assert.equal(score(h.people[1]),22);
  assert.deepEqual(h.events.at(-1).fx.ids,['dogs']);
  h.lock(h.people[1],'freeze');assert.equal(score(h.people[1]),22);
  h.receive(h.people[0],card(6));assert.equal(score(h.people[0]),55);
  h.receive(h.people[0],card(6));assert.equal(score(h.people[0]),0);
}
{
  const h=setup([[12,6],[6,12]],['swap']);
  flip(h);use(h,h.people[0].row[0],h.people[1].row[1]);
  assert.equal(h.events.filter(e=>e.fx?.kind==='bond').length,0);
  assert.equal(score(h.people[0]),20);
}
{
  const h=setup([[13,8,'chance']],[0]);
  h.patrons=[0,3,4];flip(h);
  assert.equal(score(h.people[0]),21);
  assert.equal(h.events.at(-1).fx.kind,'meeting');
  assert.equal(h.events.at(-1).fx.saved,true);
}
// 多人在场可选自己。单人在场自动冻结、连翻、弃唯一一张，多张则仍需本人选择。
{
  for(const kind of ['freeze','triple']){
    const h=setup([[4],[3],[2]],[kind,1,8,0]);
    flip(h);assert.deepEqual(h.targets(h.pending),[['p0'],['p1'],['p2']]);
    use(h,0);finish(h);
    assert.equal(h.people[0].state,kind==='freeze'?'freeze':'live');
    assert.equal(h.turn,1);
  }
  const solo=(r,stream)=>{
    const h=setup([r],stream);h.people[1].state=h.people[2].state='stop';
    flip(h);return h;
  };
  let h=solo([8,0],['freeze']);assert.equal(h.phase,'round');assert.equal(h.history[0][0],16);
  h=solo([1],['triple',3,5,7,9]);finish(h);
  assert.equal(h.deck.length,1);assert.equal(score(h.people[0]),16);
  h=solo([1],['triple',3,'freeze',5]);finish(h);
  assert.equal(h.history[0][0],4);assert.equal(h.deck.length,1);
  h=solo([12],['drop']);assert.equal(score(h.people[0]),0);assert.equal(h.phase,'turn');
  h=solo([8,0],['drop']);assert.equal(h.phase,'target');assert.equal(h.moves().length,2);
  use(h,h.people[0].row[1]);assert.equal(score(h.people[0]),8);
  h=solo([],['drop']);assert.equal(h.phase,'turn');assert.equal(h.trash.length,1);
  for(const key of ['half','−2','give'])assert.equal(h.targets(card(key)).length,0);
}
// 发牌时可以拿到辅助牌。弃掉没有目标的牌，绝不补抽。
let g=new Table();
g.deck=row('steal','chance',0,9).reverse();
finish(g);
assert.equal(g.deck.length,1);
assert.equal(g.trash[0].kind,'steal');
assert.equal(g.people[0].row.length,0);
assert.equal(g.people[1].row[0].kind,'chance');
assert.equal(g.turn,0);
assert.deepEqual(g.moves(),[{kind:'single'},{kind:'stop'}]);
g=setup([[5],[12,11],[11,12]],['swap']);
flip(g);use(g,g.people[1].row[0],g.people[2].row[0]);
assert.deepEqual(g.people.map(p=>p.state),['live','bust','bust']);
const incident=g.events.map(e=>e.fx).filter(Boolean).slice(-3);
assert.deepEqual(incident.map(x=>x.kind),['aid','repeat','repeat']);
assert.deepEqual(incident[0],{kind:'aid',action:'swap',name:'交换',targets:[1,2],cards:['衣锦夜行（12）','驴鸽（11）']});
g=setup([[13,5,'chance'],[7,8]],['swap']);
flip(g);use(g,g.people[0].row[1],g.people[1].row[0]);
assert.equal(score(g.people[0]),13);
assert.equal(score(g.people[1]),13);
g=setup([[9],[12]],['freeze']);
flip(g);use(g,1);
assert.equal(g.people[1].state,'freeze');
assert.equal(g.turn,2);
for(const k of ['half','steal','swap','give','drop','triple','freeze','−8']) {
  assert.ok(g.targets(card(k)).every(args=>args.every(c=>g.ref(c).p.i!==1)));
}
g=setup([[2],[10,7]],['triple','chance',13,7,12]);
flip(g);use(g,1);finish(g);
assert.equal(g.people[1].state,'bust');
assert.equal(g.deck.length,1);
assert.equal(g.turn,2);
g=setup([[13],[7]],['steal']);
flip(g);use(g,g.people[1].row[0]);
assert.equal(g.people[0].state,'bust');
assert.equal(g.people[1].row.length,0);
g=setup([[13],[2]],['give']);
flip(g);use(g,g.people[0].row[0],1);
assert.equal(g.people[1].state,'bust');
g=setup([[12,'half']],['drop']);
flip(g);use(g,g.people[0].row[1]);assert.equal(score(g.people[0]),12);
g=setup([[9],[12]],['−6','+8']);
flip(g);assert.throws(()=>pass(g));use(g,1);
assert.equal(score(g.people[1]),6);
flip(g);assert.equal(score(g.people[1]),14);
// 连翻中嵌套发现与连翻：额外效果先处理，返回正确的抽牌者与常规座位。
g=setup([[3],[4],[5]],['triple','discover','triple',13,'+2',0,'freeze',1,2]);
flip(g);use(g,1);g.draw();g.play({kind:'pick',index:0});use(g,2);
assert.deepEqual(g.tasks.map(t=>t.seat),[2,2,2,1,1]);
finish(g);assert.equal(g.pending.kind,'freeze');
use(g,1);assert.equal(g.turn,2);assert.equal(g.phase,'turn');
assert.equal(g.deck.length,2);
assert.equal(score(g.people[2]),7);
// 第二张发现、无目标时直接弃掉、牌堆洗回都使用同一条抽牌路径。
g=setup([[1]],['discover','discover',5,'half',3]);
g.people[1].state=g.people[2].state='stop';
flip(g);g.play({kind:'pick',index:0});g.play({kind:'pick',index:0});
assert.equal(g.turn,0);assert.equal(g.phase,'turn');assert.equal(g.trash.length,5);
g.trash=row(9);flip(g);assert.equal(score(g.people[0]),10);
// 七人不离场，八人不叠加，后来爆炸连奖励归零。
const six=[13,13,12,11,9,8,4];
g=setup([six],[0,6,'double',7]);
flip(g);assert.equal(score(g.people[0]),93);assert.equal(g.turn,1);
pass(g);pass(g);flip(g);assert.equal(score(g.people[0]),101);
flip(g);assert.equal(score(g.people[0]),177);
flip(g);assert.equal(g.history[0][0],0);
assert.equal(g.bestRounds()[0].points,6);
g=setup([six],['discover',7,0,'steal']);
flip(g);g.play({kind:'pick',index:1});
assert.equal(g.people[0].state,'live');assert.equal(score(g.people[0]),93);
flip(g);use(g,g.people[0].row.at(-1));assert.equal(score(g.people[0]),70);
g=setup([[1],six],['triple',0,'+6',6]);
flip(g);use(g,1);finish(g);
assert.equal(score(g.people[1]),107);assert.equal(g.turn,1);
g=new Table();
// 固定恩人，避免轮末决胜的预设手牌随机触发「恩人齐聚」。
g.patrons=sample;
for(let i=0;i<8;i++) {
  if(i) g.begin();
  g.deck=row(1,2,3);
  finish(g);
  assert.equal(g.turn,i%3);
  for(let j=0;j<3;j++)pass(g);
}
assert.equal(g.phase,'round');assert.equal(g.history.length,8);
assert.equal(g.bestRounds().length,8);
g.history=[[90,80,90],[90,21,84]];
g.begin();g.deck=row(1,2,3);finish(g);
g.turn=0;
g.people[0].row=row(13,12);
g.people[1].row=row(13,13,12,11,9,8,4,0,6);
g.people[2].row=row(13,13,12);
pass(g);assert.equal(g.phase,'turn');
pass(g);assert.equal(g.phase,'turn');
pass(g);assert.equal(g.phase,'over');
assert.deepEqual(g.totals(),[205,202,212]);
assert.deepEqual(g.bestRounds(),[{round:3,seat:1,points:101}]);
assert.throws(()=>g.begin());
g=setup([[0],[1],[1]],[]);
g.history=[[199,199,199]];
pass(g);pass(g);pass(g);
assert.equal(g.phase,'over');assert.deepEqual(g.totals(),[199,200,200]);
for(const [key,action,target] of [['freeze','freeze',1],['triple','triple',1],['steal','steal',1],
    ['give','give',1],['drop','drop',0],['−6','minus',1],['half','half',1]]) {
  const h=setup([[4],[6]],[key]);
  flip(h);
  const from=h.people[target].row[0];
  use(h,...(key==='give'?[h.people[0].row[0],1]:['steal','drop'].includes(key)?[from]:[target]));
  const hit=h.events.find(e=>e.fx?.kind==='aid');
  assert.equal(hit.seat,0);
  assert.equal(hit.fx.action,action);
  assert.deepEqual(hit.fx.targets,[target]);
  assert.deepEqual(hit.fx.cards,key==='steal'?['墨衣（6）']:['give','drop'].includes(key)?['春哥（4）']:[]);
}
const reveal=setup([[1],[4]],['discover',12,10]);flip(reveal);
assert.ok(!JSON.stringify(reveal.events.filter(e=>e.fx)).includes('衣锦夜行'));
// 上轮弃牌与牌列均留在弃牌堆。最后一张余牌照旧发给轮换先手。
g=setup([[13],[8],[2]],[9]);
g.trash=row(4);
const last=g.deck[0], discard=[...g.trash,...g.people.flatMap(p=>p.row)];
pass(g);pass(g);pass(g);g.begin();
assert.deepEqual(g.deck,[last]);assert.deepEqual(g.trash,discard);
g.draw();
assert.equal(g.people[1].row[0],last);assert.equal(g.trash.length,4);
g.draw();assert.equal(g.deck.length,3);assert.equal(g.trash.length,0);
assert.deepEqual(new Set([...g.deck,...g.people[2].row]),new Set(discard));
g=setup([[13],[8],[2]],['discover',9]);
g.trash=row(3,5);flip(g);
assert.equal(g.phase,'discover');assert.equal(g.options[0].value,9);
assert.equal(g.trash[0].kind,'discover');assert.equal(g.deck.length,1);
console.log('通过 286 组恩人、7310 对实体牌、混合发牌、连锁救场、八位冲分、轮末决胜与单轮最高分判例。');
