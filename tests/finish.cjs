const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const app=path.resolve(process.argv[2]||'.');
const {createServer}=require(path.join(app,'online/server.cjs'));
(async()=>{
  const server=createServer({interval:4,delay:.01,roundPause:100});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
    // 在浏览器内加快测试时钟，服务器仍校验所有操作和座位。
    await page.addInitScript(()=>{
      const later=window.setTimeout;
      window.setTimeout=(callback,ms,...args)=>later(callback,[420,850].includes(ms)?30:ms,...args);
    });
    await page.goto('http://127.0.0.1:'+server.address().port+'/');await require("./dismiss-news.cjs")(page);
    await page.fill('#nickname','测试房主');
    await page.click('[data-net="create"]');
    await page.click('[data-net="add"]');
    await page.click('[data-net="start"]');
    await page.waitForFunction(()=>game?.people?.length===2);
    const code=await page.evaluate(()=>room.code);
    const result=await page.evaluate(async()=>{
      const sleep=ms=>new Promise(done=>setTimeout(done,ms));
      const action=key=>{
        const el=document.querySelector('[data-action="'+key+'"]');
        if(!el||el.disabled)throw Error('不可操作 '+key+' '+game.phase);
        el.click();
      };
      let seen=0,moves=0,flips=0;
      for(let i=0;i<3200;i++){
        if(room.rev>seen) {
          seen=room.rev;
          if(game.phase==='over')return {round:game.round,scores:game.totals(),moves,flips,
            title:document.querySelector('.reward')?.textContent};
          if(game.turn===mySeat&&['turn','target','discover'].includes(game.phase)) {
            const move=decide(game);
            if(move.kind==='aid'){
              for(const key of move.args)action('target:'+key);
              action('confirm');
            }else if(move.kind==='pick')action('pick:'+move.index);
            else {action(move.kind);if(move.kind==='single')flips++}
            moves++;
          }
        }
        await sleep(20);
      }
      throw Error('未结束 '+game.phase+' '+game.round+' '+document.getElementById('toast').innerText);
    });
    assert.ok(Math.max(...result.scores)>=200&&result.moves>0);
    assert.ok(result.title);
    await page.click('[data-action="lobby"]');
    await page.waitForFunction(()=>!game&&room.players.length===2);
    assert.equal(await page.evaluate(()=>room.code),code);
    assert.deepEqual(errors,[]);
    console.log('双人房浏览器实战和原房间再开通过',result);
  }finally {await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
