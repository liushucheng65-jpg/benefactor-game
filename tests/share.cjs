const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const {createServer}=require(path.resolve(process.argv[2]||'.','online/server.cjs'));
(async()=>{
  const server=createServer();
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const root='http://127.0.0.1:'+server.address().port+'/';
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const errors=[];
  try{
    const p=await browser.newPage({viewport:{width:375,height:812}});
    p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5500);
    await p.addInitScript(()=>{
      window.sends=[];window.copied='';
      Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{
        if(window.fail)throw new DOMException('test',window.fail);
        window.sends.push(data);
      }});
      Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>!window.blockNative});
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{
        if(window.blockCopy)throw new Error('测试手动复制');
        window.copied=text;
      }}});
    });
    const snap=async name=>{if(process.env.PREVIEW)await p.screenshot({path:'tmp/pdfs/'+name+'55.png'})};
    const open=()=>p.click('#shareGame'),close=()=>p.click('.shareSheet .close');
    const send=k=>p.click('[data-send='+k+']');
    async function checkHeader(){
      for(const width of [320,360,375,390,430,701,768,821,1100,1440]){
        await p.setViewportSize({width,height:812});
        const ok=await p.evaluate(()=>{
          const nav=document.querySelector('header.nav').getBoundingClientRect();
          const nodes=[...document.querySelectorAll('header .brand,header #round,header .tools button')].filter(el=>el.offsetWidth);
          const rects=nodes.map(el=>el.getBoundingClientRect());
          return rects.every((r,i)=>r.left>=0&&r.right<=innerWidth+1&&r.bottom<=nav.bottom+1&&
            rects.slice(i+1).every(b=>r.right<=b.left+.5||b.right<=r.left+.5||r.bottom<=b.top+.5||b.bottom<=r.top+.5));
        });
        if(!ok){await snap('bad'+width);throw Error('导航栏碰撞 '+width+' '+await p.evaluate(()=>document.body.dataset.mode))}
      }
      await p.setViewportSize({width:375,height:812});
    }
    await p.goto(root+'?room=999999&token=ignore-test');
    await checkHeader();await snap('hall');await open();
    const home='https://enren.gamexliu.top/';
    await send('native');assert.equal(await p.evaluate(()=>sends[0].url),home);
    assert.match(await p.evaluate(()=>sends[0].text),/2–6 人联机/);
    await send('message');const msg=await p.evaluate(()=>copied);
    assert.ok(msg.endsWith(home)&&!msg.includes('999999')&&!msg.includes('ignore-test'));
    await send('url');assert.equal(await p.evaluate(()=>copied),home);
    await p.evaluate(()=>window.fail='AbortError');await send('native');
    assert.equal(await p.evaluate(()=>sends.length),1);
    await p.evaluate(()=>window.fail='NotAllowedError');await send('native');
    assert.match(await p.locator('.shareHint').innerText(),/请复制/);
    await p.evaluate(()=>{window.fail='';window.blockCopy=true});
    await send('message');assert.equal(await p.inputValue('.shareSheet textarea'),msg);
    await p.evaluate(()=>window.blockCopy=false);
    await close();await open();
    const media=await p.evaluate(()=>!!window.gameMedia?.poster);
    if(media)await p.locator('.sharePoster').evaluate(el=>el.decode());
    await snap('share');await close();
    await p.fill('#nickname','小麦');await p.click('[data-net=create]');await p.waitForSelector('.roomHead');
    const code=await p.locator('.roomHead strong').innerText();
    await checkHeader();await open();await send('native');
    const data=await p.evaluate(()=>sends.at(-1));
    assert.equal(data.url,root+'?room='+code);
    assert.ok(data.text.includes(code)&&!data.text.includes('小麦'));
    await send('message');assert.equal(await p.evaluate(()=>copied),data.text+'\n'+data.url);
    if(media){
      await p.waitForFunction(()=>document.querySelector('.sharePoster').naturalHeight===788);
      const download=p.waitForEvent('download');await p.click('.shareLinks a');
      assert.ok((await download).suggestedFilename().includes(code));
    }
    await snap('roomShare');
    await p.click('[data-mode-choice=game]');await send('url');assert.equal(await p.evaluate(()=>copied),home);
    await p.click('[data-mode-choice=room]');await send('url');assert.equal(await p.evaluate(()=>copied),data.url);
    const b=await browser.newPage();
    await b.goto(data.url);assert.equal(await b.inputValue('#code'),code);
    await b.fill('#nickname','受邀人');await b.click('[data-net=join]');await b.click('[data-net=ready]');
    await close();await p.waitForSelector('[data-net=start]:enabled');await p.click('[data-net=start]');
    await p.click('[data-action=skipSpin]');await checkHeader();
    await open();await send('url');assert.equal(await p.evaluate(()=>copied),home);
    await p.click('[data-mode-choice=room]');await send('message');
    const invite=await p.evaluate(()=>copied);
    assert.ok(invite.includes('观战')&&invite.includes('无需昵称')&&invite.endsWith(data.url)&&!invite.includes('小麦'));
    if(media)await p.waitForFunction(()=>document.querySelector('.sharePoster').naturalHeight===788);
    await snap('watchInvite');
    const viewer=await browser.newPage();
    viewer.setDefaultTimeout(5500);
    await viewer.goto(data.url);await viewer.click('[data-net=watch]');
    await viewer.waitForFunction(()=>room?.spectating&&game.people.length===2);
    await viewer.close();
    // Git 工作区不含素材，仍核对开发版的离线分享和各屏宽导航。带海报时必须验证独立发布包。
    const offline=media?'release/enren-v0.5.7.html':'恩人来了-三人试玩.html';
    await p.goto(pathToFileURL(offline).href);await p.click('[data-action=skipSpin]');
    await p.evaluate(()=>{clearTimeout(timer);window.blockNative=true});await checkHeader();await open();
    assert.equal(await p.locator('[data-send=native]').count(),0);
    await send('url');assert.equal(await p.evaluate(()=>copied),home);
    assert.deepEqual(errors,[]);
    console.log('分享入口、模拟系统分享和取消、复制与手动降级、房间邀请和游戏链接隔离、离线和多屏排版通过',media?'已验证海报下载':'无本地海报，使用开发入口');
  }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
