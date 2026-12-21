// 在本机捕获游戏自己的 UI，所有测试房间随进程结束释放。
const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const {createServer}=require('../online/server.cjs');
const {points,distinct,makeDeck,clash}=require('../src/table.js');
const dir='tmp/trailer/';
fs.mkdirSync(dir,{recursive:true});
const hand=values=>values.map(value=>({kind:'cast',value}));
for(const [values,total] of [[[12,6],20],[[13,13],26],[[13,13,12,11,9,8,4],70],[[13,13,12,11,9,8,4,0],93]]){
  assert.equal(points(hand(values)),total);
}
const final=hand([13,13,12,11,9,8,4,0]);
assert.equal(distinct(final),7);
assert.equal(points([...final,makeDeck().find(c=>c.kind==='double')]),163);
assert.equal(clash(hand([13,13]),hand([7])[0],[10,2,7]),'恩人相遇');
(async()=>{
  const server=createServer();
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const p=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:2,reducedMotion:'reduce'});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto('http://127.0.0.1:'+server.address().port+'/');
    const shot=async(selector,name,button)=>{
      await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))});
      const el=p.locator(selector);
      if(button){
        const b=await p.locator(button).boundingBox(),r=await el.boundingBox();
        console.log(name,(b.x+b.width/2-r.x)/r.width,(b.y+b.height/2-r.y)/r.height);
      }
      await el.screenshot({path:dir+name+'.png'});
    };
    await p.fill('#nickname','再翻一张');
    await shot('.welcome','lobby','[data-net=create]');
    await p.click('[data-net=create]');
    await p.waitForSelector('.roomHead');
    const code=await p.locator('.roomHead strong').innerText();
    const post=data=>fetch(new URL('/api',p.url()),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}).then(r=>r.json());
    for(const name of ['不许停','手气王','稳住','最后一张','我先跑了']){
      const guest=await post({op:'join',name,code});
      if(guest.error)throw Error(guest.error);
      await post({op:'ready',ready:true,token:guest.token,code,rev:guest.rev});
    }
    await p.waitForFunction(()=>room.players.length===6&&room.players.slice(1).every(p=>p.ready),null,{timeout:4500});
    await shot('.waiting','full','[data-net=invite]');
    await p.click('[data-net=leave]');
    if(await p.locator('[data-action=exit]').count()) await p.click('[data-action=exit]');
    await p.click('[data-net=practice]');
    await p.click('[data-action=skipSpin]');
    await p.evaluate(()=>{
      clearTimeout(timer);effects.reset();if(modal.open)closeDialog();
      game=new Table();
      game.patrons=[10,2,7];game.events.length=0;game.phase='round';game.begin();
      const pull=v=>game.deck.splice(game.deck.findIndex(c=>c.kind==='cast'&&c.value===v),1)[0];
      game.deck.push(...[12,11,5].map(pull).reverse());
      while(game.phase==='draw')game.draw();
      render();
    });
    await shot('.game','play','button.primary[data-action=single]');
    assert.deepEqual(errors,[]);
    console.log('牌例、房间、首页及实机牌桌通过。');
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
