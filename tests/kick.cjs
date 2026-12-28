const assert=require('node:assert/strict');
const {createServer,roomsService}=require('../online/server.cjs');
const {chromium}=require('playwright');
const {request}=roomsService();
const host=request({op:'create',name:'房主'});
const code=host.code;
const join=name=>request({op:'join',code,name});
const one=join('甲'),two=join('乙'),three=join('丙');
const action=(p,op,d={})=>request({op,code,token:p.token,...d});
const kick=(actor,id,playing=false)=>action(actor,'kick',{id,playing,match:playing?1:0});
const id=i=>three.players[i].id;
assert.throws(()=>kick(one,id(2)),/房主/);
assert.throws(()=>kick(host,id(0)),/其他真人/);
action(one,'leave');
let state=kick(host,id(2));
assert.deepEqual(state.players.map(p=>p.name),['房主','丙']);
assert.throws(()=>action(two,'sync'),/移出/);
const again=join('乙');
assert.throws(()=>kick(host,id(2)),/其他真人/);
action(again,'ready',{ready:true});
state=action(three,'ready',{ready:true});
state=action(host,'start',{rev:state.rev});
assert.throws(()=>kick(host,id(3)),/变化/);
const after=kick(host,id(3),true);
assert.deepEqual(after.game,state.game);
assert.equal(after.players[1].bot,true);
assert.throws(()=>action(three,'sync'),/移出/);
assert.throws(()=>kick(host,id(3),true),/其他真人/);
console.log('权限、本人保护、座位变化、旧凭证、开局前后与电脑接手通过');
(async()=>{
 const server=createServer({delay:2});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const root='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
 try{
   const [a,b]=await Promise.all([0,1].map(()=>browser.newPage({viewport:{width:375,height:812}})));
   for(const p of [a,b]){p.setDefaultTimeout(5500);await p.goto(root);await require("./dismiss-news.cjs")(p);}
   await a.fill('#nickname','房主');
   await a.click('[data-net=create]');
   const key=await a.innerText('.roomHead strong');
   const enter=async()=>{
     await b.fill('#nickname','来客');
     await b.fill('#code',key);await b.click('[data-net=join]');
     await a.waitForSelector('.spot .kick');await b.waitForSelector('[data-net=ready]');
     assert.equal(await b.locator('.kick').count(),0);
   };
   await enter();await a.click('.spot .kick');await a.click('.removeSeat .minor');
   await a.waitForSelector('.spot .kick');
   for(const selector of ['.spot .kick','.scores .kick']){
     if(selector.includes('scores')){
       await enter();await b.click('[data-net=ready]');await a.click('[data-net=start]');
       await b.waitForSelector('.scores');
       await a.click('[data-action=skipSpin]');
     }
     await a.click(selector);
     assert.match(await a.innerText('#title'),/来客/);
     await a.click('[data-action=kickNow]');
     await b.waitForSelector('#entry');
     assert.match(await b.innerText('#toast'),/移出/);
   }
   await a.waitForFunction(()=>room.players[1].bot&&game.people.length===2);
   assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth),375);
   console.log('手机端踢出、取消、回大厅和局内总分榜操作通过');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
