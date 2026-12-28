'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {createServer}=require('../online/server.cjs');
// 强制玩家先处理目标选择，验证弹窗中可直接交给 AI。
const {Table}=require('../src/table.js');
const begin=Table.prototype.begin;
Table.prototype.begin=function(){
  begin.call(this);
  if(this.round===1)this.deck.push(this.deck.splice(this.deck.findIndex(c=>c.kind==='freeze'),1)[0]);
};
(async()=>{
  const server=createServer({delay:.35,roundPause:600,interval:20});
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const root='http://127.0.0.1:'+server.address().port+'/';
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  try{
    const errors=[];
    const p=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
    const watch=await browser.newPage();
    for(const page of [p,watch]){
      page.setDefaultTimeout(12000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>localStorage.setItem('enren:audio','off'));
    }
    await p.goto(root);await require("./dismiss-news.cjs")(p);
    await p.fill('#nickname','房主');await p.tap('[data-net=create]');
    await p.tap('[data-net=add]');await p.tap('[data-net=start]');
    await p.waitForFunction(()=>game&&(human()||mustChoose()));
    const before=await p.evaluate(()=>({code:room.code,id:room.players[0].id,count:game.eventCount}));
    const toggle='[data-action=autoplay]';
    const clickAuto=async()=>{
      const selector=await p.evaluate(()=>modal.open)?'#modal ':'#round ';
      await p.tap(selector+toggle);
    };
    await clickAuto();
    await p.waitForFunction(count=>managed()&&game.eventCount>count,before.count);
    assert.equal(await p.evaluate(()=>room.host),0);
    assert.equal(await p.locator('[data-action=single]:enabled,[data-action=stop]:enabled').count(),0);
    await watch.goto(root+'?room='+before.code);await watch.click('[data-net=watch]');
    await watch.waitForFunction(()=>room?.players[0].auto);
    assert.equal(await watch.locator(toggle).count(),0);
    await p.reload();
    await p.waitForFunction(()=>game&&managed()&&game.phase!=='round');
    assert.equal(await p.evaluate(()=>room.players[mySeat].id),before.id);
    await clickAuto();
    await p.waitForFunction(()=>!managed()&&(human()||mustChoose()));
    await watch.waitForFunction(()=>!room.players[0].auto);
    const rev=await p.evaluate(()=>room.rev);
    await p.waitForTimeout(450);
    assert.equal(await p.evaluate(()=>room.rev),rev);
    assert.equal(await p.evaluate(()=>human()?!!document.querySelector('#bar [data-action=single]:enabled'):modal.open),true);
    assert.deepEqual(errors,[]);
    console.log('手机托管、AI 实际出牌、观众只读、刷新保座及恢复手动操作通过');
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
