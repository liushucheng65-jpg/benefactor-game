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
  const art=await p.evaluate(()=>!!window.gameMedia?.faces);
  if(art)assert.ok(await p.evaluate(async()=>{
    const hub=document.querySelector('.hub img');
    await hub.decode();
    return hub.src===window.gameMedia.faces[13]&&!hub.closest('.rotor');
  }));
  const arrivals=[];
  for(let i=1;i<=3;i++){
    await p.waitForFunction(n=>document.querySelectorAll('.chosen').length===n,i);
    arrivals.push(await p.evaluate(()=>performance.now()));
    assert.equal(await p.evaluate(()=>game.deck.length),114);
    assert.equal(await p.locator('.lit').count(),i);
    assert.deepEqual(await p.locator('.chosen b').allTextContents(),roster.slice(0,i).map(String));
    const pos=await p.locator('.sector .digit').nth(roster[i-1]).boundingBox();
    const dial=await p.locator('.dial').boundingBox();
    assert.ok(Math.abs(pos.x+pos.width/2-dial.x-dial.width/2)<3&&pos.y<dial.y+50);
    if(i===3){
      assert.equal(await p.locator('.revealedAll .chosen').count(),3);
      assert.deepEqual(await p.locator('.chosen strong').allTextContents(),await p.evaluate(()=>game.patrons.map(v=>CAST[v])));
      if(art)assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.chosen img')].map(i=>gameMedia.faces.indexOf(i.src))),roster);
      if(process.env.PREVIEW){
        await p.waitForTimeout(1100);
        await p.screenshot({path:'tmp/pdfs/spin54.png'});
      }
    }
  }
  await p.waitForFunction(()=>!modal.open);
  const hold=await p.evaluate(()=>performance.now())-arrivals[2];
  assert.ok(hold>2900&&hold<3550,'揭晓停留 '+hold);
  assert.ok(arrivals.slice(1).every((t,i)=>Math.abs(t-arrivals[i]-1450)<200));
  console.log('三次落点间隔与展示时长（毫秒）',Math.round(arrivals[1]-arrivals[0]),Math.round(arrivals[2]-arrivals[1]),Math.round(hold));
  await p.waitForFunction(()=>game.deck.length<114);
  assert.equal(await p.locator('.oracle[open]').count(),0);
  assert.deepEqual(await p.locator('.quickPatrons b').allTextContents(),roster.map(String));
  if(process.env.PREVIEW)await p.screenshot({path:'tmp/pdfs/table54.png'});
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.evaluate(()=>newGame());
  assert.equal(await p.locator('.lit').count(),3);
  assert.notDeepEqual(await p.evaluate(()=>game.patrons),roster);
  for(const [width,height] of [[320,568],[568,320],[1280,720]]){
    await p.setViewportSize({width,height});
    assert.ok(await p.evaluate(()=>{
      const h=document.querySelector('#title');
      return h.clientHeight<=parseFloat(getComputedStyle(h).lineHeight)+1&&
        modal.scrollWidth<=modal.clientWidth&&modal.scrollHeight<=modal.clientHeight&&
        !modal.getAnimations({subtree:true}).length;
    }),'转盘排版和减少动态效果 '+width);
  }
  await p.click('[data-action=skipSpin]');
  assert.equal(await p.locator('.oracle[open]').count(),0);
  await p.waitForFunction(()=>game.deck.length<114);
  // 三个最长姓名、两位数点数和紧凑的侧栏均要完整显示。
  await p.evaluate(()=>{clearTimeout(timer);game.patrons=[12,10,9];render()});
  for(const [width,height] of [[320,568],[375,812],[768,960],[1051,800],[1366,768]]){
    await p.setViewportSize({width,height});
    const ok=await p.evaluate(()=>{
      const list=document.querySelector(innerWidth<=1050?'.quickPatrons':'#patrons');
      const rect=list.getBoundingClientRect();
      return list.clientWidth>=list.scrollWidth&&rect.bottom<=innerHeight&&
        [...list.children].every((e,i)=>e.textContent.trim()===game.patrons[i]+' '+CAST[game.patrons[i]]&&
          e.scrollWidth<=e.clientWidth&&e.getBoundingClientRect().bottom<=rect.bottom+1&&
          getComputedStyle(e).backgroundColor!=='rgba(0, 0, 0, 0)');
    });
    assert.ok(ok,'常驻名单排版 '+width);
  }
  assert.deepEqual(errors,[]);
  console.log('三次转盘实际落点、首发、常驻名单、重开、减少动画及跳过通过');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
