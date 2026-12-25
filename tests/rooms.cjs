const assert=require('node:assert/strict');
const {createServer,roomsService}=require('../online/server.cjs');
const {Table}=require('../src/table.js');
const decide=require('../src/bots.js');
// 抽签倒计时不因同步而改变，第一次发牌不能抢在转盘前。
{
  let t=0;
  const {request,tick}=roomsService({clock:()=>t});
  const a=request({op:'create',name:'甲'});
  const b=request({op:'join',name:'乙',code:a.code});
  const send=(seat,op='sync',opts={})=>request({code:a.code,token:seat.token,op,...opts});
  const start=send(a,'start',{rev:send(b,'ready',{ready:true}).rev});
  assert.equal(start.spinIn,7300);
  t=4100;tick();
  const reveal=send(b);
  assert.equal(reveal.spinIn,3200);
  assert.deepEqual(reveal.game.patrons,start.game.patrons);
  assert.equal(reveal.game.deck.length,114);
  t=start.spinIn-1;tick();
  const back=send(b);
  assert.equal(back.spinIn,1);
  assert.deepEqual(back.game.patrons,start.game.patrons);
  assert.equal(back.game.deck.length,114);
  t++;tick();
  assert.equal(send(b).spinIn,undefined);
  const first=send(a).game;
  // 首张为「发现」时立即取出两张候选，只有行动者可见。
  const discover=first.last.card.kind==='discover';
  assert.equal(first.deck.length,discover?111:113);
  if(discover){
    assert.equal(first.phase,'discover');
    assert.equal(first.options.length,2);
    assert.deepEqual(send(b).game.options,[]);
  }
}
// 结算中房主离线，剩余玩家无须确认，也不会重置 5 秒倒计时。
{
  let now=0;
  const service=roomsService({clock:()=>now,delay:0,grace:2400});
  const owner=service.request({op:'create',name:'主'});
  const code=owner.code;
  const guest=service.request({op:'join',name:'客',code});
  const send=(seat,op='sync',extra={})=>service.request({op,token:seat.token,code,...extra});
  const ready=send(guest,'ready',{ready:true});
  let state=send(owner,'start',{rev:ready.rev});
  for(let i=0;i<80&&state.game.phase!=='round';i++){
    const current=state.game.turn?guest:owner;
    const g=Object.assign(Object.create(Table.prototype),send(current).game);
    if(g.phase==='draw')service.tick();
    else send(current,'move',{rev:state.rev,move:g.phase==='turn'?{kind:'stop'}:g.moves()[0]});
    state=send(guest);
  }
  assert.equal(state.nextIn,5000);
  // 让本例中房主的认定掉线时间恰好落在这五秒内。
  now=2000;send(guest);now=2500;service.tick();
  assert.equal(send(guest).nextIn,2500);
  const after=send(guest);
  assert.equal(after.host,1);
  now=4000;send(guest);now=4999;service.tick();assert.equal(send(guest).game.round,1);
  now=5000;service.tick();
  const next=send(guest).game;
  assert.equal(next.round,2);assert.equal(next.phase,'draw');
  assert.equal(next.deck.length,state.game.deck.length);
  console.log('房主在结算期间离线，仍按原定 5 秒自动开轮');
}
let t=0;
const {request,tick}=roomsService({clock:()=>t,delay:0,roundPause:10,grace:100,ttl:5000});
const host=request({op:'create',name:'林'});
const code=host.code;
const send=(p,op='sync',args={})=>request({code,op,token:p.token,...args});
assert.match(code,/^\d{6}$/);
assert.throws(()=>send(host,'start',{rev:1}));
assert.throws(()=>request({op:'join',code,name:'<img>'}));
assert.throws(()=>request({op:'join',code,name:'林'}));
const players=[host,...[1,2,3,4,5].map(i=>request({op:'join',code,name:'来客'+i}))];
const watch=rev=>request({op:'watch',code,rev});
assert.throws(()=>watch(),/等待开局/);
assert.equal(new Set(players.map(x=>x.token)).size,6);
assert.throws(()=>request({op:'join',code,name:'第七人'}),/满/);
assert.throws(()=>send(host,'start',{rev:6}),/准备/);
assert.throws(()=>send(players[1],'add',{rev:6}),/房主/);
assert.throws(()=>send({token:null}),/座位/);
for(const p of players.slice(1))send(p,'ready',{ready:true});
let state=send(host,'start',{rev:send(host).rev});
assert.deepEqual(state.game.deck,{length:114});
const roster=[...state.game.patrons];
assert.equal(new Set(roster).size,3);
for(const p of players)assert.deepEqual(send(p).game.patrons,roster);
assert.ok(!JSON.stringify(state).includes('token'));
assert.throws(()=>request({op:'join',code,name:'路人'}),e=>e.canWatch&&e.status===409&&/已经开始/.test(e.message));
const audience=watch();
assert.equal(audience.spectating,true);
assert.equal(audience.self,-1);
assert.equal(audience.players.length,6);
assert.ok(!audience.players.some(p=>'id' in p||'token' in p||'device' in p||'ip' in p));
assert.ok(!('token' in audience||'claims' in audience));
assert.deepEqual(watch(state.rev),{same:true});
for(const op of ['move','kick','ready','lobby','start','leave','reviewClaim']){
  assert.throws(()=>request({op,code,rev:state.rev,spectating:true,move:{kind:'stop'}}),e=>e.status===403);
}
assert.equal(send(host).rev,state.rev);
let steps=0;
while(state.game.phase!=='over') {
  const {rev,game}=state;
  if(game.phase==='draw')tick();
  else if(game.phase==='round') {
    assert.equal(state.nextIn,10);
    assert.throws(()=>send(host,'next',{rev}));
    t+=9;tick();assert.equal(send(host).rev,rev);
    ++t;tick();const next=send(host);
    assert.equal(next.game.round,game.round+1);
    assert.deepEqual(next.game.deck,game.deck);
  } else {
    const p=players[game.turn];
    const other=players[(game.turn+1)%6];
    assert.deepEqual(send(other).game.options,[]);
    const table=Object.assign(Object.create(Table.prototype),send(p).game);
    const move=decide(table);
    assert.throws(()=>send(other,'move',{rev,move}),/轮到/);
    assert.throws(()=>send(p,'move',{rev,move:{kind:'cheat'}}),/不可用/);
    send(p,'move',{rev,move});
    assert.throws(()=>send(p,'move',{rev,move}),/同步/);
  }
  state=send(host);
  const spectator=watch(rev);
  assert.deepEqual(spectator.game.options,[]);
  assert.deepEqual(spectator.game.deck,{length:state.game.deck.length});
  assert.deepEqual(spectator.game.history,state.game.history);
  assert.deepEqual(spectator.game.people,state.game.people);
  assert.equal(spectator.nextIn,state.nextIn);
  assert.equal(spectator.game.phase,state.game.phase);
  assert.deepEqual(state.game.patrons,roster);
  assert.equal(state.rev,rev+1);
  for(const p of players.slice(1))assert.deepEqual(send(p).game.history,state.game.history);
  assert.ok(++steps<4000);
}
assert.ok(Math.max(...Table.prototype.totals.call(state.game))>=200);
t+=20;tick();assert.equal(send(host).game.phase,'over');
state=send(host,'lobby',{rev:state.rev});
assert.throws(()=>watch(),/等待开局/);
for(const p of players.slice(2))send(p,'leave');
state=send(players[1],'ready',{ready:true});
state=send(host,'start',{rev:state.rev});
t+=60;send(players[1]);t+=60;tick();
state=send(players[1]);
assert.equal(state.host,1);assert.equal(state.players[0].away,true);
assert.equal(send(host).players[0].away,false);
send(host,'leave');assert.equal(send(players[1]).players[0].bot,true);
assert.throws(()=>send(host),/座位/);
t+=4999;tick();
const quietRoom=watch();
assert.equal(quietRoom.host,-1);
assert.ok(!('claims' in quietRoom));
t+=2;tick();assert.throws(()=>send(players[1]),/过期/);
assert.throws(()=>watch(),/过期/);
console.log('六人整局 '+steps+' 步、回房、断线托管、房主转移、过期通过');
(async()=>{
 const server=createServer();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try {
   const root='http://127.0.0.1:'+server.address().port;
   const post=(data,origin=root)=>fetch(root+'/api',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data)});
   assert.deepEqual(await fetch(root+'/health').then(r=>r.json()),{app:'enren',version:'0.5.7',ok:true});
   const home=await fetch(root+'/').then(r=>r.text());
   assert.match(home,/name="application-version" content="0\.5\.7"/);
   assert.ok(home.includes('异灵术一遇恩人'));
   assert.ok(home.includes('property="og:title" content="恩人来了！'));
   const invite=await fetch(root+'/?room=012345&token=private-placeholder').then(r=>r.text());
   assert.ok(invite.includes('房间 012345')&&invite.includes('https://enren.gamexliu.top/?room=012345"'));
   assert.ok(!invite.includes('private-placeholder'));
   assert.ok((await fetch(root+'/?room=abc').then(r=>r.text()))===home);
   const asset=home.match(/<script src="(\/media-[a-f0-9]+\.js)"/);
   const media=asset?await fetch(root+asset[1]).then(r=>r.text()):'';
   if(media.includes('"poster":"data:image/jpeg;base64,')){
     const image=await fetch(root+'/share-v056.jpg');
     assert.equal(image.headers.get('Content-Type'),'image/jpeg');
     assert.equal(Buffer.from(await image.arrayBuffer()).readUInt16BE(0),0xffd8);
     assert.equal((await fetch(root+'/share-v056.jpg',{method:'HEAD'})).status,200);
   }
   assert.equal((await fetch(root+'/src/table.js')).status,404);
   assert.equal((await post({},'https://example.com')).status,403);
   assert.equal((await post('x'.repeat(3000))).status,413);
   const a=await post({op:'create',name:'阿一'}).then(r=>r.json());
   const b=await post({op:'join',code:a.code,name:'阿二'}).then(r=>r.json());
   assert.equal(b.players.length,2);
   assert.deepEqual(await post({op:'sync',code:b.code,token:b.token,rev:b.rev}).then(r=>r.json()),{same:true});
   console.log('HTTP 建房、加房、同步与请求边界通过');
 } finally {server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
