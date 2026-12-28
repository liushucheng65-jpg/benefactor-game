const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
try {
const page=await browser.newPage();
const errors=[];
page.on('pageerror',err=>{console.log(err);errors.push(err.message)});
await page.goto(pathToFileURL(path.resolve('恩人来了-三人试玩.html')).href);
await page.evaluate(()=>document.fonts.ready);

page.setDefaultTimeout(3200);
await page.evaluate(()=>{clearTimeout(timer);if(modal.open)closeDialog()});
await page.click('#mix');await page.click('#mix');
const sample=async(kind,self=0)=>page.evaluate(({kind,self})=>{
  clearTimeout(timer);effects.reset();
  if(modal.open)closeDialog();
  game=new Table();mySeat=self;
  game.turn=1;game.phase='turn';game.tasks=[];
  const get=k=>game.deck.splice(game.deck.findIndex(c=>typeof k==='number'?c.kind==='cast'&&c.value===k:c.kind===k||c.name===k),1)[0];
  const [a,b,c]=game.people;
  a.row=[get(12),get(8)];b.row=[get(13)];c.row=[get(2),get(3)];
  const card=get(kind);
  game.deck.push(card);game.play({kind:'single'});game.draw();
  const picks={give:['c'+b.row[0].id,'p0'],steal:['c'+a.row[0].id],swap:['c'+a.row[0].id,'c'+c.row[1].id],drop:['c'+a.row[1].id]};
  game.play({kind:'aid',args:picks[kind]||['p0']});
  update();clearTimeout(timer);
  return JSON.stringify(game);
},{kind,self});
const snap=async name=>{if(process.env.PREVIEW)await page.screenshot({path:'tmp/pdfs/'+name+'.png'})};
for(const [key,word] of Object.entries({freeze:'锁定 20 分',triple:'连翻 3 张',give:'异灵术',drop:'啦啦啦',steal:'衣锦夜行',half:'÷2','−8':'−8',swap:'瓦莉拉'})) {
  const before=await sample(key);
  const msg=await page.locator('#signal').innerText();
  assert.ok(msg.includes('目标是你')&&msg.includes('吹哥')&&msg.includes(word),msg);
  assert.equal(await page.locator('.seatMark.target').count(),key==='swap'?2:1);
  assert.equal(await page.locator('.logAid').first().textContent(),'目标是你');
  assert.equal(await page.evaluate(()=>JSON.stringify(game)),before);
  if(key==='freeze'){await page.waitForTimeout(355);await snap('frozen')}
}
await page.waitForTimeout(430);await snap('swap');
await sample('freeze',2);
assert.equal(await page.locator('.castNote em').count(),0);
await page.setViewportSize({width:360,height:780});
await page.emulateMedia({reducedMotion:'reduce'});
await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
await sample('swap');
assert.equal(await page.isVisible('.signalPaths'),false);
const rect=await page.locator('.castNote').boundingBox();
assert.ok(rect.x>=0&&rect.x+rect.width<=360);
await snap('swapMobile');
await page.waitForSelector('#signal',{state:'hidden',timeout:3400});
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),360);
console.log('八种指定效果的出牌人、目标、牌名、双方换牌、旁观视角、日志、手机与减少动画通过');
assert.deepEqual(errors,[]);
} finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
