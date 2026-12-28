const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {roomsService,createServer}=require('../online/server.cjs');
let time=1;
const s=roomsService({clock:()=>time,grace:40});
const wifi=device=>({device,ip:'wifi'});
const host=s.request({op:'create',name:'桌主'},wifi('A'));
const code=host.code;
const join={op:'join',code,name:'乙'};
const old=s.request(join,wifi('B'));
const request=(p,op,extra={})=>s.request({op,code,token:p.token,...extra},wifi(p===host?'A':'B'));
const ready=request(old,'ready',{ready:true});
request(host,'start',{rev:ready.rev});
assert.throws(()=>s.request(join,wifi('C')),/仍在线/);
time=32;request(host,'sync');time=45;s.tick();
assert.throws(()=>s.request(join,{ip:'elsewhere',device:'C'}),/已经开始/);
let pending=s.request(join,wifi('C'));
assert.ok(pending.waiting&&!pending.token);
const sync=()=>s.request({...pending,op:'sync'},wifi('C'));
assert.throws(()=>s.request({...pending,op:'sync'},wifi('X')),/申请已结束/);
assert.equal(sync().waiting,true);
assert.equal(request(host,'sync').claims[0].id,pending.claim);
request(host,'reviewClaim',{id:pending.claim,approve:false});
assert.throws(sync,/申请已结束/);
pending=s.request(join,wifi('C'));
assert.equal(request(old,'sync').players[1].away,false);
assert.throws(sync,/申请已结束/);
time+=30;request(host,'sync');time+=14;s.tick();
pending=s.request(join,wifi('C'));
request(host,'reviewClaim',{id:pending.claim,approve:true});
const ok=sync();assert.equal(ok.self,1);assert.notEqual(ok.token,old.token);
assert.throws(()=>request(old,'sync'),/失效/);
assert.throws(()=>s.request({op:'sync',code},wifi('B')),/失效/);
assert.throws(()=>s.request({op:'reviewClaim',token:ok.token,id:'fake',code},wifi('C')),/房主/);
console.log('同网身份隔离、拒绝、原页优先、换端凭证轮换通过');
(async()=>{
  const server=createServer({grace:2600,delay:.15});
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const root='http://127.0.0.1:'+server.address().port+'/';
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
  try{
    const [a,b,c]=await Promise.all([1,2,3].map(()=>browser.newPage({viewport:{width:375,height:812}})));
    for(const p of [a,b,c]){p.setDefaultTimeout(7500);await p.goto(root);await require("./dismiss-news.cjs")(p);}
    await a.fill('#nickname','房主');await a.click('[data-net=create]');
    const code=await a.innerText('.roomHead strong');
    const enter=async p=>{await p.fill('#nickname','手机玩家');await p.fill('#code',code);await p.click('[data-net=join]')};
    await enter(b);await b.click('[data-net=ready]');await a.click('[data-net=start]');
    await b.waitForSelector('.scores');const id=await b.evaluate(()=>room.players[mySeat].id);
    await b.close();await a.waitForFunction(()=>room.players[1].away);
    await enter(c);await c.waitForSelector('#cancelClaim');
    await a.waitForSelector('[data-yes]');
    if(await a.isVisible('dialog')){
      const btn=a.locator('[data-action=pause], [data-action=close]').first();
      if(await btn.isVisible())await btn.click();
    }
    await a.click('[data-yes]');await c.waitForSelector('.scores');
    assert.equal(await c.evaluate(()=>room.players[mySeat].id),id);
    assert.equal(await c.evaluate(()=>document.documentElement.scrollWidth),375);
    console.log('三浏览器手机换端申请、房主批准、原座位恢复成功');
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
