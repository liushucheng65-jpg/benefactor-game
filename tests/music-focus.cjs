const {createServer}=require('../online/server.cjs');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
  const server=createServer();
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
  try{
    for(const url of ['http://127.0.0.1:'+server.address().port+'/',pathToFileURL(path.resolve('恩人来了-三人试玩.html')).href]){
      const context=await browser.newContext();
      await context.addInitScript(()=>{
        const Base=window.AudioContext;
        window.stats={clocks:0,max:0,contexts:0,delays:0,beats:[]};
        window.AudioContext=class extends Base{
          constructor(){super();stats.contexts++}
          createDelay(...args){stats.delays++;return super.createDelay(...args)}
        };
        const schedule=window.setInterval,stop=window.clearInterval,timers=new Set();
        window.setInterval=(fn,ms,...args)=>{
          const id=schedule(fn,ms,...args);
          if(ms===65){timers.add(id);stats.clocks=timers.size;stats.max=Math.max(stats.max,stats.clocks)}
          return id;
        };
        window.clearInterval=id=>{timers.delete(id);stats.clocks=timers.size;stop(id)};
      });
      const open=async()=>{
        const p=await context.newPage();p.setDefaultTimeout(4200);
        await p.goto(url);
        await p.evaluate(()=>{
          clearTimeout(timer);if(modal.open)closeDialog();
          const play=tavern.play;
          tavern.play=(inst,n,t)=>{stats.beats.push(n);play(inst,n,t)};
        });
        await p.click('#mix');
        await p.waitForFunction(()=>stats.beats.length>0);
        return p;
      };
      const a=await open();
      await a.evaluate(()=>{
        for(let i=0;i<10;i++){
          window.dispatchEvent(new Event('keydown'));
          document.dispatchEvent(new Event('visibilitychange'));
        }
      });
      const b=await open();await b.waitForTimeout(1050);
      const get=async p=>p.evaluate(()=>({...stats,hidden:document.hidden}));
      const snapshot=await Promise.all([get(a),get(b)]);
      console.log(url.slice(0,4),snapshot);
      assert.equal(snapshot[0].clocks,0);assert.equal(snapshot[1].clocks,1);
      for(const stats of snapshot){
        assert.equal(stats.contexts,1);assert.equal(stats.max,1);assert.equal(stats.delays,0);
        assert.equal(new Set(stats.beats).size,stats.beats.length);
      }
      await a.bringToFront();
      await a.click('#mix');
      await b.waitForFunction(()=>stats.clocks===0);
      await a.waitForFunction(()=>stats.clocks===1);
      await a.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
      assert.equal((await get(a)).clocks,0);
      await a.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
      await a.waitForFunction(()=>stats.clocks===1);
      assert.equal((await get(a)).max,1);
      await context.close();
    }
    console.log('双页只保留一份配乐、切回恢复、同页重复唤醒检查通过');
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
