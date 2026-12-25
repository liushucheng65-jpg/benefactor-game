'use strict';
const assert=require('node:assert/strict');
const {createServer}=require('../online/server.cjs');
(async()=>{
  const server=createServer({waitMs:650});
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const url='http://127.0.0.1:'+server.address().port+'/api';
  const post=async(data,status=200,signal)=>{
    const res=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data),signal});
    assert.equal(res.status,status,JSON.stringify(data));
    return res.json();
  };
  // 等待请求进入服务器，避免用固定网络时延推测是否已订阅。
  async function pending(data,status,signal){
    const arrived=new Promise(resolve=>server.once('request',resolve));
    let done=false;
    const result=post({...data,wait:true},status,signal).finally(()=>{done=true});
    await arrived;
    await new Promise(ok=>setTimeout(ok,40));
    assert.equal(done,false,'牌桌没有变化时应挂起请求');
    return {result};
  }
  try{
    const a=await post({op:'create',name:'主'});
    const {code,token}=a, sync={op:'sync',code,token,rev:a.rev};
    assert.deepEqual(await post(sync),{same:true});
    const lobby=await pending(sync);
    const b=await post({op:'join',code,name:'客'});
    assert.equal((await lobby.result).rev,b.rev);
    const r=await post({op:'ready',code,token:b.token,ready:true});
    const start=await post({op:'start',code,token,rev:r.rev});
    const cursor={rev:start.rev,seenMatch:start.match,after:start.game.eventCount};
    const watch={op:'watch',code,...cursor};
    const guest=await pending({...sync,...cursor,token:b.token},410);
    const viewer=await pending(watch);
    const host=await pending({...sync,...cursor});
    const kicked=await post({op:'kick',code,token,playing:true,match:start.match,id:b.players[1].id});
    assert.match((await guest.result).error,/移出/);
    const next=await viewer.result;
    assert.equal(next.rev,kicked.rev);
    assert.equal(next.spectating,true);
    assert.deepEqual(next.game.options,[]);
    assert.equal(next.game.eventFrom,cursor.after);
    assert.equal((await host.result).rev,next.rev);
    const controller=new AbortController();
    const aborted=await pending({...watch,rev:next.rev},200,controller.signal);
    controller.abort();
    await assert.rejects(aborted.result,{name:'AbortError'});
    const idle=await pending({...sync,rev:next.rev});
    assert.deepEqual(await idle.result,{same:true});
    await post({op:'leave',code,token});
    await post(watch,404);
    console.log('兼容轮询、入房唤醒、观战增量、踢人、取消请求和空闲心跳通过');
  }finally{server.closeAllConnections();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
