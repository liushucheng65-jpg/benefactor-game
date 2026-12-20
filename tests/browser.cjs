const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
try {
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errors=[];
page.on('pageerror',err=>{console.log(err);errors.push(err.message)});
await page.goto(pathToFileURL(path.resolve('恩人来了-三人试玩.html')).href);
await page.evaluate(()=>document.fonts.ready);

const click=async action=>page.locator('[data-action="'+action+'"]').first().click({timeout:3000});
const get=key=>page.evaluate(key);
page.setDefaultTimeout(4000);
await page.click('#help');
await page.frameLocator('iframe').locator('.ranks').waitFor({state:'attached'});
assert.equal(await page.frameLocator('iframe').locator('.sheet').count(),4);
await click('close');
await page.click('#speed');
await page.click('#reset');await page.keyboard.press('Escape');
assert.equal(await get('game.round'),1);
await click('inspect:0');await click('close');
for(const k of ['chance','freeze','triple','steal','swap','give','drop','discover','double','half','add']) {
  await page.evaluate(kind=>{
    newGame();
    const c=game.aids.find(c=>c.kind===kind)||game.market.find(c=>c.kind===kind);
    if(game.aids.includes(c)) game.aids[game.aids.indexOf(c)]=game.market[0];
    else game.market[game.market.indexOf(c)]=game.market[0];
    game.market[0]=c;fast=false;render();
  },k);
  await click('aid:0');
  const targets=page.locator('[data-action^="target:"]');
  if(k==='swap'){
    await targets.last().click();await click('undo');
    await targets.last().click();
  }
  while(await targets.count()) await targets.first().click();
  await click('confirm');
  if(k==='discover')await click('pick:0');
  assert.ok(await get('game.phase==="draw"||game.turn!==0'));
}
console.log('功能牌选择、撤销及规则阅读通过');
await page.click('#reset');await click('new');
if(!await get('fast'))await page.click('#speed');
await click('single');
await page.click('#help');
const frozen=await get('game.events.length');
await page.waitForTimeout(400);
assert.equal(await get('game.events.length'),frozen);
await click('close');
let steps=0;
while(steps++<120){
  await page.waitForFunction(()=>modal.open||human());
  const phase=await get('game.phase');
  if(phase==='over')break;
  if(phase==='round'){
    if(await get('game.round===2')){await click('close');await click('review')}
    await click('next');
  }else if(phase==='discover'){
    await click('pick:1');
  }else if(await get('score(game.people[0])>=18')){
    await click('stop');
  }else if(await get('game.targets(game.market[0]).length>0')){
    await click('aid:0');
    const targets=page.locator('[data-action^="target:"]');
    while(await targets.count())await targets.first().click();
    await click('confirm');
  }else await click('single');
}
assert.equal(await get('game.history.length'),6);
assert.equal(await get('game.phase'),'over');
console.log('完整真人座位六轮通过，得分',await get('game.totals()'));
await click('new');
assert.equal(await get('game.history.length'),0);
assert.equal(await get('game.turn'),0);
for (const [width,height] of [[360,800],[390,844],[768,800],[1152,720],[1280,720]]) {
  await page.setViewportSize({width,height});
  await page.evaluate(()=>{
    const r=decks().cast;
    game.people.forEach((p,i)=>p.row=[...r.slice(i*8,i*8+8),...game.aids.slice(i*3,i*3+3)]);
    render();
  });
  assert.equal(await get('document.documentElement.scrollWidth'),width);
  assert.ok(await get('Array.from(document.querySelectorAll(".row")).every(el=>el.scrollWidth<=el.clientWidth+2)'));
}
console.log('五种屏宽压力检查通过');
assert.deepEqual(errors,[]);
} finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
