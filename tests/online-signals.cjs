const {createServer}=require('../online/server.cjs');
const {Table}=require('../src/table.js');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
// 只在这个独立测试进程中预排首轮前三张牌，走完整的双端 HTTP 出牌流程。
const begin=Table.prototype.begin;
Table.prototype.begin=function(){
  begin.call(this);
  const deal=[5,8,'freeze'].map(v=>this.deck.splice(this.deck.findIndex(c=>typeof v==='number'?c.kind==='cast'&&c.value===v:c.kind===v),1)[0]);
  this.deck.push(...deal.reverse());
};
(async()=>{
 const srv=createServer({delay:.1});
 await new Promise(done=>srv.listen(0,'127.0.0.1',done));
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
 try{
   const a=await browser.newPage(),b=await browser.newPage({viewport:{width:375,height:812}});
   for(const page of [a,b]){
     page.setDefaultTimeout(6000);
     await page.goto('http://127.0.0.1:'+srv.address().port+'/');await require("./dismiss-news.cjs")(page);
   }
   await a.fill('#nickname','小白');
   await a.click('[data-net=create]');
   const code=await a.innerText('.roomHead strong');
   await b.fill('#nickname','小黑');await b.fill('#code',code);
   await b.click('[data-net=join]');await b.click('[data-net=ready]');
   await a.click('[data-net=start]');
   await a.click('#bar [data-action=single]');
   await a.click('[data-action="target:p1"]');
   await a.click('[data-action=confirm]');
   await b.waitForSelector('.castNote');
   const msgA=await a.innerText('.castNote'),msgB=await b.innerText('.castNote');
   assert.ok(msgA.includes('你 → 小黑')&&!msgA.includes('目标是你'));
   assert.ok(msgB.includes('目标是你')&&msgB.includes('小白 → 你')&&msgB.includes('锁定 8 分'));
   console.log('发起者',msgA,'另一联机客户端',msgB);
   await b.reload();await b.waitForSelector('.logAid');
   assert.equal(await b.locator('.castNote').count(),0);
   assert.equal(await b.innerText('.logAid'),'目标是你');
   console.log('重连后保留日志，未重放旧事件');
 }finally{Table.prototype.begin=begin;await browser.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
