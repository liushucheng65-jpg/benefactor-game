const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {createServer}=require(path.resolve(process.argv[2]||'.','online/server.cjs'));

(async()=>{
  const server=createServer({interval:10,delay:.025,roundPause:900});
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const url='http://127.0.0.1:'+server.address().port+'/';
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const errors=[];
  try{
    const [host,guest,phone]=await Promise.all([1280,1100,375].map(async width=>{
      const p=await browser.newPage({viewport:{width,height:812},reducedMotion:'reduce'});
      p.on('pageerror',err=>errors.push(err.message));
      p.setDefaultTimeout(6500);
      await p.addInitScript(()=>{
        const later=window.setTimeout;
        window.setTimeout=(fn,ms,...args)=>later(fn,[420,850].includes(ms)?70:ms,...args);
      });
      return p;
    }));
    const snap=async(p,name)=>{if(process.env.PREVIEW)await p.screenshot({path:'tmp/pdfs/watch-'+name+'.png'})};
    await host.goto(url);await require("./dismiss-news.cjs")(host);
    await host.fill('#nickname','桌主');await host.click('[data-net=create]');
    const code=await host.innerText('.roomHead strong');
    const invite=url+'?room='+code;
    await phone.goto(invite);await require("./dismiss-news.cjs")(phone);
    assert.equal(await phone.inputValue('#code'),code);
    await snap(phone,'home');
    await phone.click('[data-net=watch]');
    await phone.waitForFunction(()=>document.querySelector('#toast').innerText.includes('等待开局'));
    for(let i=2;i<=6;i++){
      await host.click('[data-net=add]');
      await host.waitForFunction(n=>room.players.length===n,i);
    }
    await host.click('[data-net=start]');
    await host.waitForFunction(()=>game?.people?.length===6);
    await guest.goto(url);await require("./dismiss-news.cjs")(guest);await guest.fill('#nickname','新朋友');await guest.fill('#code',code);
    await guest.click('[data-net=join]');await guest.waitForSelector('#watchNow');
    await snap(guest,'choice');await guest.click('#watchNow');
    await phone.click('[data-net=watch]');
    const watching=async p=>{
      await p.waitForFunction(()=>room?.spectating&&game?.people.length===6&&document.querySelector('#bar').innerText.includes('观战中'));
      assert.equal(await p.locator('.seat').count(),6);
      assert.equal(await p.locator('.kick,.you,[data-action=single],[data-action=stop],[data-action=resume],[data-action=lobby]').count(),0);
      assert.equal(await p.evaluate(()=>mySeat),-1);
      assert.equal(await p.evaluate(()=>sessionStorage.getItem('enren:seat')),null);
      assert.equal(await p.evaluate(()=>localStorage.getItem('enren:recent')),null);
      assert.equal(await p.innerText('#reset'),'退出观战');
    };
    await watching(guest);await watching(phone);
    await guest.waitForFunction(()=>game.phase!=='draw'&&!modal.open);
    await snap(guest,'desk');await snap(phone,'mobile');
    for(const width of [320,375,768,1100,1440]){
      await phone.setViewportSize({width,height:812});
      assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),width);
    }
    await phone.setViewportSize({width:375,height:812});
    await phone.reload();await watching(phone);
    await phone.click('[data-action="inspect:0"]');await phone.waitForSelector('.bondList');
    await phone.click('.close');await phone.click('#reset');
    await phone.waitForSelector('#code');
    assert.equal(await phone.inputValue('#code'),code);
    assert.equal(await phone.evaluate(()=>sessionStorage.getItem('enren:watch')),null);
    await phone.click('[data-net=watch]');await watching(phone);
    assert.equal(await host.evaluate(()=>room.players.length),6);
    // 房主决策，电脑由服务器推进。两个观众持续同步至终局。
    await host.evaluate(async()=>{
      for(let i=0;i<1200;i++){
        if(game.phase==='over')return;
        if(game.turn===mySeat&&['turn','target','discover'].includes(game.phase))await network.send('move',{move:decide(game)});
        await new Promise(done=>setTimeout(done,45));
      }
      throw Error('房主未打完整局');
    });
    const totals=await host.evaluate(()=>game.totals());
    for(const p of [guest,phone]){
      await p.waitForFunction(()=>game?.phase==='over'&&!!document.querySelector('.reward'));
      assert.deepEqual(await p.evaluate(()=>game.totals()),totals);
      assert.equal(await p.locator('[data-action=lobby]').count(),0);
    }
    await phone.click('[data-action=exit]');await phone.waitForSelector('#code');
    await host.click('[data-action=lobby]');
    await guest.waitForSelector('#code');
    assert.equal(await guest.inputValue('#code'),code);
    await host.locator('[data-net=remove]').first().click();
    await host.waitForFunction(()=>room.players.length===5);
    await guest.click('[data-net=join]');await guest.waitForSelector('[data-net=ready]');
    assert.equal(await guest.evaluate(()=>room.players[mySeat].name),'新朋友');
    assert.deepEqual(errors,[]);
    console.log('六人满桌、两位观众、加入提示、直接观战、刷新、跨轮、退出、终局和回房入座通过',totals);
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
