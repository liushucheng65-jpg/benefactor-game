const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL('恩人来了-三人试玩.html').href);
  await p.click('[data-action=skipSpin]');
  async function demo(hand){
    await p.evaluate(hand=>{
      clearTimeout(timer);if(modal.open)closeDialog();effects.reset();
      game=new Table();game.patrons=[10,7,2];game.tasks=[];game.phase='turn';game.turn=0;
      const pull=v=>game.deck.splice(game.deck.findIndex(c=>c.kind==='cast'&&c.value===v),1)[0];
      const tail=hand.pop();
      game.people[0].row=hand.map(pull);game.deck.push(pull(tail));
      game.play({kind:'single'});game.draw();update();clearTimeout(timer);
    },hand);
  }
  for(const [key,name,pair,total] of [['mentor','师徒',[12,6],20],['dogs','大狗小狗',[0,8],16],['six','6的',[2,10],18],['luck','运瓦技安',[9,3],16]]){
    await demo(pair);
    assert.equal(await p.innerText('#fx.'+key+' .bondTitle strong'),name);
    assert.deepEqual((await p.locator('.bondHand b').allTextContents()).sort(),pair.map(String).sort());
    assert.equal(await p.evaluate(()=>score(game.people[0])),total);
  }
  const shot=async(name,ms)=>{
    if(process.env.PREVIEW){await p.waitForTimeout(ms);await p.screenshot({path:'tmp/pdfs/'+name+'.png'})}
  };
  await p.waitForFunction(()=>parseFloat(getComputedStyle(document.querySelector('.bondTitle')).opacity)>.9);
  await shot('bond53',220);
  await demo([10,2,7]);
  assert.equal(await p.innerText('#fx.patrons .bondTitle strong'),'恩人齐聚');
  assert.deepEqual(await p.locator('.bondHand b').allTextContents(),['10','7','2']);
  assert.equal(await p.innerText('#seat0 .bonus'),'+16');
  await p.click('#seat0 .row');
  assert.match(await p.locator('.bondList .earned').first().innerText(),/恩人齐聚/);
  await demo([13,13,12,11,9,8,4,0]);
  assert.equal(await p.innerText('#fx.seven .bondTitle strong'),'炉山聚义');
  assert.match(await p.innerText('.award em'),/大狗小狗 \+8.*\+23/);
  assert.equal(await p.locator('.bondHand i').count(),7);
  assert.equal(await p.innerText('#seat0 .bonus'),'+23');
  await shot('seven53',1150);
  await p.click('#seat0 .row');
  assert.equal(await p.locator('.bondList .earned').count(),2);
  await p.waitForSelector('#fx',{state:'hidden'});
  await shot('checklist53',0);
  await p.emulateMedia({reducedMotion:'reduce'});
  await demo([12,1,3,4,5,7,6]);
  assert.equal(await p.locator('#fx .sparks').count(),0);
  assert.match(await p.innerText('.award em'),/师徒 \+2.*\+17/);
  assert.equal(await p.evaluate(()=>document.getElementById('fx').getAnimations({subtree:true}).length),0);
  await demo([13,13,12,11,9,8,4,0,7]);
  assert.equal(await p.locator('#seat0 .bonus').count(),0);
  assert.equal(await p.locator('#fx.meeting').count(),1);
  assert.deepEqual(errors,[]);
  console.log('四组双人、七位去重、同时达成、手机明细、减少动画和爆炸归零通过');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
