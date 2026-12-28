const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {createServer}=require('../online/server.cjs'),{pathToFileURL}=require('node:url');
(async()=>{
 const server=createServer();
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
  const p=await browser.newPage({viewport:{width:1200,height:760}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.text().includes('Content Security Policy'))errors.push(m.text().slice(0,100))});
  const snap=async n=>{if(process.env.PREVIEW)await p.screenshot({path:'tmp/pdfs/'+n+'.png',fullPage:true})};
  await p.goto('http://127.0.0.1:'+server.address().port+'/');await require("./dismiss-news.cjs")(p);
  await p.waitForSelector('.fan img');
  await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  await snap('hall53');
  await p.setViewportSize({width:375,height:812});
  await snap('hallMobile53');
  await p.click('[data-net=teach]');
  assert.equal(await p.locator('.tutorial[open]').count(),1);
  await p.click('[data-action="close"]');
  assert.equal(await p.inputValue('#nickname'),'');
  await p.click('[data-net=practice]');
  await p.click('[data-action=skipSpin]');
  await p.evaluate(()=>clearTimeout(timer));
  for(const url of [null,'恩人来了-三人试玩.html','release/enren-v0.5.8.html']){
    if(url){await p.goto(pathToFileURL(url).href);await require("./dismiss-news.cjs")(p);await p.click('[data-action=skipSpin]')}
    const count=await p.evaluate(async()=>{
      clearTimeout(timer);
      game.patrons=[0,10,7];
      game.people.forEach((p,i)=>p.row=CAST.map((name,value)=>({name,value,kind:'cast',id:value})).filter(c=>c.value%3===i));
      game.phase='turn';game.tasks=[];render();
      await Promise.all([...document.images].map(i=>i.decode()));
      return new Set([...document.querySelectorAll('.row img')].map(i=>i.src)).size;
    });
    assert.equal(count,14);
    assert.equal(await p.locator('.row .art.patron').count(),3);
    assert.equal(await p.locator('.row .art.dai span').innerText(),'异灵术');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
  }
  await p.evaluate(()=>{
    document.querySelector('body').innerHTML='<div id="proof" style="padding:26px;display:grid;grid-template-columns:repeat(7,1fr);gap:13px;--w:126px;background:#104640">'+
      CAST.map((name,value)=>face({kind:'cast',name,value,id:value})).reverse().join('')+'</div>';
    document.querySelectorAll('.card').forEach(c=>{c.style.margin='0';c.classList.remove('fresh')});
  });
  await p.setViewportSize({width:1012,height:424});
  await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  if(process.env.PREVIEW)await p.locator('#proof').screenshot({path:'release/主播牌一览.png'});
  assert.deepEqual(errors,[]);
  console.log('联机大厅、离线入口与独立包全部 14 张头像、恩人标记及移动端宽度通过');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
