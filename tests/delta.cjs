const assert=require('node:assert/strict'),{roomsService}=require('../online/server.cjs');
const {Table}=require('../src/table.js'),decide=require('../src/bots.js');
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
let full=0,updated=0,samples=0;
for(let i=0;i<6;i++){
 const {request,tick}=roomsService({delay:0,roundPause:0});
 const a=request({op:'create',name:'甲'}),code=a.code;
 const send=(p,op='sync',args={})=>request({code,op,token:p.token,...args});
 const seats=[a,...[1,2,3,4,5].map(n=>request({op:'join',code,name:'来客'+n}))];
 for(const p of seats.slice(1))send(p,'ready',{ready:true});
 let r=send(a,'start',{rev:send(a).rev});
 for(let j=0;j<1200&&r.game.phase!=='over';j++){
   const {rev,game,match}=r;
   if(game.phase==='draw'||game.phase==='round')tick();
   else {
     const seat=seats[game.turn];
     const move=decide(Object.assign(Object.create(Table.prototype),send(seat).game));
     send(seat,'move',{move,rev});
   }
   const cursor={after:game.eventCount,seenMatch:match,rev};
   const delta=send(a,'sync',cursor);
   r=send(a);
   const view=request({op:'watch',code,...cursor});
   assert.deepEqual(view.game.options,[]);
   assert.deepEqual(view.game.events,delta.game.events);
   assert.equal(delta.game.eventFrom,game.eventCount);
   assert.deepEqual([...game.events,...delta.game.events].slice(-120),r.game.events);
   if(r.game.eventCount>120){
     full+=bytes(r);updated+=bytes(delta);samples++;
     assert.deepEqual(send(a,'sync',{after:0,seenMatch:match}),r);
     assert.deepEqual(send(a,'sync',{after:1,seenMatch:match-1}),r);
   }
   assert.deepEqual(send(a,'sync',{after:-1,seenMatch:match}),r);
 }
}
assert(samples&&updated/full<.35);
console.log('六人局历史增量核对通过',samples,'次，平均字节',Math.round(full/samples),'→',Math.round(updated/samples));
