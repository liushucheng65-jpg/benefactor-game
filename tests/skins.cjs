const {chromium}=require('playwright'), assert=require('node:assert/strict');
const {createServer}=require('../online/server.cjs');
(async()=>{
  const server=createServer();
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const p=await browser.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(3000);
    await p.goto('http://127.0.0.1:'+server.address().port);
    await p.setViewportSize({width:320,height:568});
    const news=p.locator('#modal.updates[open]');
    const copy=await news.innerText();
    for(const word of ['5.8','戴神','吹哥','恩人齐聚','AI 托管','双色圆钮','观战'])assert.ok(copy.includes(word));
    assert.doesNotMatch(copy,/分支|5\.7/);
    await p.click('.updates .primary');
    await p.waitForFunction(()=>localStorage.getItem('enren:updates'));
    await p.reload();
    assert.equal(await news.count(),0);
    await p.click('#news');
    await p.click('.updates .close');
    const choose=async name=>{
      await p.click('#skin');
      await p.click('#skins [data-skin='+name+']');
      assert.equal(await p.getAttribute('html','data-skin'),name);
    };
    async function sizes(){
      for(const width of [320,375,390,701,820,1051,1280]){
        await p.setViewportSize({width,height:812});
        const bad=await p.evaluate(()=>Array.from(document.querySelectorAll('.tools button:not([hidden])')).filter(b=>{
          const r=b.getBoundingClientRect();
          return r.width&&(r.right>innerWidth+1||r.left<0||!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
        }).map(b=>b.id));
        assert.deepEqual(bad,[],width+' '+bad);
      }
    }
    await sizes();
    const colors=new Set();
    for(const id of ['jade','iris','wine','sea']){
      await choose(id);
      colors.add(await p.locator('.poster').evaluate(e=>getComputedStyle(e).background));
    }
    assert.equal(colors.size,4);
    await p.reload();
    assert.equal(await p.getAttribute('html','data-skin'),'sea');
    await p.click('[data-net=practice]');
    await p.evaluate(()=>{wheel.finish();clearTimeout(timer)});
    await p.waitForSelector('#modal',{state:'hidden',timeout:10000});
    await sizes();
    await choose('wine');
    assert.match(await p.locator('.felt').evaluate(e=>getComputedStyle(e).background),/168, 76, 53/);
    assert.deepEqual(errors,[]);
    console.log('skins OK');
  }finally{await browser.close();server.close()}
})();
