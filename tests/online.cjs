const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {createServer}=require('../online/server.cjs');
(async()=>{
const server=createServer({delay:.25,interval:30,roundPause:2400});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
try {
const errors=[];
const pages=await Promise.all(Array.from({length:6},async(_,i)=>{
  const p=await browser.newPage({viewport:i===5?{width:375,height:812}:{width:1280,height:740}});
  p.setDefaultTimeout(6500);
  p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  p.on('console',msg=>{if(msg.type()==='error'&&!msg.text().includes('404'))console.log(msg.text().slice(0,200))});
  return p;
}));
const [a]=pages;
const click=(p,id)=>p.locator('[data-net="'+id+'"]').click();
const snap=async(p,name)=>{if(process.env.PREVIEW)await p.screenshot({path:'tmp/pdfs/'+name+'.png',fullPage:true})};
await a.goto(url);await require("./dismiss-news.cjs")(a);
await snap(a,'home');
await a.click('#help');await a.frameLocator('iframe').locator('.ranks').waitFor({state:'attached'});
await a.click('[data-action="close"]');
const mobile=pages[5];
await mobile.goto(url);await require("./dismiss-news.cjs")(mobile);
await snap(mobile,'mobileHome');
await mobile.click('#learn');
for(let i=1;i<=8;i++){
  if(i===7)await snap(mobile,'tutorial');
  await mobile.locator('[data-action="lesson:'+i+'"]').click();
}
assert.equal(await mobile.locator('dialog').isVisible(),false);
assert.equal(await mobile.evaluate(()=>!!game),false);
await a.fill('#nickname','老朋友');
await click(a,'create');
await a.waitForSelector('.roomHead');
const code=await a.locator('.roomHead strong').innerText();
assert.match(code,/^\d{6}$/);
await click(a,'add');await click(a,'remove');
await a.waitForFunction(()=>room.players.length===1);
await Promise.all(pages.slice(1).map(async(p,i)=>{
  await p.goto(i?url+'?room='+code:url);await require("./dismiss-news.cjs")(p);
  if(!i)await p.fill('#code',code);
  assert.equal(await p.inputValue('#code'),code);
  await p.fill('#nickname','第'+(i+2)+'号朋友');
  await click(p,'join');await click(p,'ready');
  await p.waitForFunction(()=>room.players[mySeat].ready);
}));
await a.waitForFunction(()=>room.players.length===6&&room.players.slice(1).every(p=>p.ready));
await snap(a,'waiting');
await click(a,'start');
await Promise.all(pages.map(p=>p.waitForFunction(()=>!!game)));
assert.equal(new Set(await Promise.all(pages.map(p=>p.evaluate(()=>mySeat)))).size,6);
const before=await pages[2].evaluate(()=>mySeat);
await pages[2].reload();
await pages[2].waitForFunction(()=>!!game);
assert.equal(await pages[2].evaluate(()=>mySeat),before);
const lists=await Promise.all(pages.map(p=>p.evaluate(()=>game.patrons.join(','))));
assert.equal(new Set(lists).size,1);
await Promise.all(pages.map(p=>p.waitForSelector('.oracle[open]',{state:'hidden'})));
await snap(pages[5],'sixmobile');await snap(a,'six');
for(const p of pages) {
  assert.equal(await p.locator('.rivals section').count(),5);
  assert.ok(await p.evaluate(()=>{
    const seats=[...document.querySelectorAll('.rivals section')].map(el=>el.getBoundingClientRect().left);
    return new Set(seats).size>=3&&document.querySelector('.felt>section:last-child').getBoundingClientRect().bottom<=document.querySelector('.felt').getBoundingClientRect().bottom+1;
  }));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
  assert.equal(await p.locator('.felt>section:last-child').getAttribute('id'),'seat'+await p.evaluate(()=>mySeat));
}
for(let i=0;i<48;i++) {
  const state=await a.evaluate(()=>({phase:game.phase,turn:game.turn,rev:room.rev}));
  if(state.phase==='round')break;
  if(state.phase!=='draw') {
    const p=pages[(await Promise.all(pages.map(p=>p.evaluate(()=>mySeat)))).indexOf(state.turn)];
    await p.waitForFunction(rev=>room.rev>=rev,state.rev);
    if(state.phase==='target'){
      const choices=p.locator('[data-action^="target:"]');
      while(await choices.count())await choices.first().click();
      await p.locator('[data-action="confirm"]').click();
    }else if(state.phase==='discover')await p.locator('[data-action="pick:0"]').click();
    else await p.locator('[data-action="stop"]').click();
  }
  await a.waitForFunction(rev=>room.rev>rev,state.rev);
}
await Promise.all(pages.map(p=>p.waitForFunction(()=>game.phase==='round'&&modal.open)));
const summary=await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify([game.history,game.deck.length]))));
assert.equal(new Set(summary).size,1);
for(const p of pages){
  assert.equal(await p.locator('[data-action="next"]').count(),0);
  assert.match(await p.locator('#modal .nextIn').innerText(),/自动开下一轮/);
}
await Promise.all(pages.map(p=>p.waitForFunction(()=>game.round===2)));
await pages[3].click('#reset');await pages[3].click('[data-action="exit"]');
await pages[3].waitForSelector('#nickname');
await a.waitForFunction(()=>room.players.some(p=>p.bot));
await click(pages[3],'practice');await pages[3].waitForFunction(()=>game&&game.people.length===3&&!room);
await pages[3].click('[data-action=skipSpin]');await pages[3].click('#home');await pages[3].click('[data-action="exit"]');await pages[3].waitForSelector('#nickname');
assert.deepEqual(errors,[]);
console.log('六浏览器建房、邀请、准备、重连、跨轮同步、离开托管和离线练习通过',summary[0]);
}finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
