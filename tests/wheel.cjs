const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
  const p=await browser.newPage({viewport:{width:375,height:812}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{let seed=12;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
  await p.goto(pathToFileURL('恩人来了-三人试玩.html').href);
  const roster=await p.evaluate(()=>game.patrons);
  assert.equal(await p.locator('.sector').count(),13);
  for(let i=1;i<=3;i++){
    await p.waitForFunction(n=>document.querySelectorAll('.chosen').length===n,i);
    assert.equal(await p.evaluate(()=>game.deck.length),114);
    assert.equal(await p.locator('.lit').count(),i);
    assert.deepEqual(await p.locator('.chosen b').allTextContents(),roster.slice(0,i).map(String));
    const pos=await p.locator('.sector .digit').nth(roster[i-1]).boundingBox();
    const dial=await p.locator('.dial').boundingBox();
    assert.ok(Math.abs(pos.x+pos.width/2-dial.x-dial.width/2)<3&&pos.y<dial.y+50);
    if(process.env.PREVIEW&&i===3)await p.screenshot({path:'tmp/pdfs/spin53.png'});
  }
  await p.waitForFunction(()=>game.deck.length<114);
  assert.equal(await p.locator('.oracle[open]').count(),0);
  assert.deepEqual(await p.locator('.quickPatrons b').allTextContents(),roster.map(String));
  if(process.env.PREVIEW)await p.screenshot({path:'tmp/pdfs/table53.png'});
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.evaluate(()=>newGame());
  assert.equal(await p.locator('.lit').count(),3);
  assert.notDeepEqual(await p.evaluate(()=>game.patrons),roster);
  await p.click('[data-action=skipSpin]');
  assert.equal(await p.locator('.oracle[open]').count(),0);
  await p.waitForFunction(()=>game.deck.length<114);
  assert.deepEqual(errors,[]);
  console.log('三次转盘实际落点、首发、常驻名单、重开、减少动画及跳过通过');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
