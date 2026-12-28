'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {createServer}=require('../online/server.cjs');
const {Table}=require('../src/table.js');
const begin=Table.prototype.begin;
Table.prototype.begin=function(){
  begin.call(this);
  this.patrons=[12,10,9];
  for(const value of [8,5,7,4,3,12]){
    this.deck.push(this.deck.splice(this.deck.findIndex(c=>c.kind==='cast'&&c.value===value),1)[0]);
  }
};
(async()=>{
  const server=createServer({delay:.04,interval:10});
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(6000);
    await p.addInitScript(()=>localStorage.setItem('enren:audio','off'));
    await p.goto('http://127.0.0.1:'+server.address().port+'/');await require("./dismiss-news.cjs")(p);
    await p.fill('#nickname','小麦');
    await p.click('[data-net=create]');
    for(let n=2;n<=6;n++){
      await p.click('[data-net=add]');
      await p.waitForFunction(n=>room.players.length===n,n);
    }
    await p.click('[data-net=start]');
    await p.waitForFunction(()=>game&&human()&&!modal.open);
    const results=await p.evaluate(()=>{
      // 固定六人持牌及大量历史记录，避免测试结果受到牌序影响。
      const deck=makeDeck();
      const card=v=>deck.splice(deck.findIndex(c=>c.kind==='cast'&&c.value===v),1)[0];
      [[12,6,9,3],[5,8],[4,7,10],[7,5],[11,9],[8,3,4]].forEach((row,i)=>game.people[i].row=row.map(card));
      game.last={card:game.people[0].row[3],seat:0,source:'single'};
      game.eventCount=160;
      game.events=Array.from({length:120},(_,i)=>({text:'第 '+(i+41)+' 条记录',seat:1}));
      render();
      const log=$('log'),cardNode=document.querySelector('#seat1 .card'),previous=log.firstElementChild;
      const start=performance.now();
      for(let i=0;i<60;i++){
        game.eventCount++;
        game.events=game.events.slice(1).concat({text:'第 '+game.eventCount+' 条记录',seat:1});
        render();
      }
      const ms=performance.now()-start;
      log.scrollTop=260;
      const anchor=log.children[10];
      const top=anchor.getBoundingClientRect().top;
      game.eventCount++;
      game.events=game.events.slice(1).concat({text:'第 221 条记录',seat:1});
      render();
      const stable=anchor.isConnected&&Math.abs(top-anchor.getBoundingClientRect().top)<2;
      const kept=previous.isConnected&&cardNode.isConnected;
      const count=log.children.length;
      const newest=log.firstElementChild.textContent;
      game.events=[{text:'新的一局',seat:0}];game.eventCount=1;render();
      return {ms:Math.round(ms),kept,stable,count,newest,reset:log.textContent==='新的一局'};
    });
    console.log('连续 60 次新记录与节点复用检查',results);
    const dimensions=[];
    for(const [width,height] of [[320,568],[360,720],[375,812],[390,844],[430,932],[768,900],[1280,800]]){
      await p.setViewportSize({width,height});
      await p.evaluate(()=>fit());
      const size=await p.evaluate(()=>{
        const buttons=[...document.querySelectorAll('#bar .buttons button')];
        const bar=$('bar').getBoundingClientRect();
        const toggle=document.querySelector('#round .autoToggle').getBoundingClientRect();
        const tools=document.querySelector('.tools').getBoundingClientRect();
        return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,
          heights:buttons.map(b=>b.offsetHeight),text:parseFloat(getComputedStyle(buttons[0]).fontSize),
          fits:buttons.every(b=>b.scrollWidth<=b.clientWidth+1)&&toggle.right<=innerWidth&&
            (toggle.right<=tools.left+1||toggle.top>=tools.bottom-1),
          bottom:Math.round(bar.bottom-innerHeight)};
      });
      dimensions.push(size);
      if(process.env.PREVIEW)await p.screenshot({path:'tmp/browser-tests/'+process.env.PREVIEW+width+'.png'});
    }
    console.table(dimensions);
    assert(results.kept&&results.stable&&results.reset);
    assert.equal(results.count,120);
    assert.equal(results.newest,'第 221 条记录');
    for(const d of dimensions){
      assert.equal(d.overflow,0);
      assert(d.fits&&d.heights.every(h=>h>=52)&&d.text>=17,'按钮排版 '+d.width);
      if(d.width<700)assert(d.bottom<=1,'操作区需出现在首屏 '+d.width);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
