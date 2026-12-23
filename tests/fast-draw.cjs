const assert=require('node:assert/strict');
const {roomsService}=require('../online/server.cjs');
const {Table}=require('../src/table.js');
const decide=require('../src/bots.js');
let draws=0;
for(let i=0;i<5;i++){
  const {request,tick}=roomsService({delay:0,roundPause:0});
  const a=request({op:'create',name:'甲'}),code=a.code;
  const b=request({op:'join',code,name:'乙'});
  const act=(p,op,more)=>request({code,token:p.token,op,...more});
  let state=act(a,'start',{rev:act(b,'ready',{ready:true}).rev});
  assert.equal(state.game.deck.length,114);
  for(let j=0;j<500&&state.game.phase!=='over';j++){
    const {rev,game}=state;
    if(['draw','round'].includes(game.phase)){tick();state=act(a,'sync');continue}
    const seat=[a,b][game.turn];
    const table=Object.assign(Object.create(Table.prototype),act(seat,'sync').game);
    const move=decide(table);
    state=act(seat,'move',{move,rev});
    if(move.kind!=='single')continue;
    draws++;
    assert(state.game.eventCount>game.eventCount);
    assert.notEqual(state.game.tasks[0]?.source,'single');
    assert.throws(()=>act(seat,'move',{move,rev}),/同步/);
    assert.equal(act(a,'sync').rev,rev+1);
  }
}
assert(draws>20);
console.log('手动翻牌同请求返回，重复点击不重复结算',draws);
