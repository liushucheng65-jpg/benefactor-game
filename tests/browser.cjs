const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
try {
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errors=[];
page.on('pageerror',err=>{console.log(err);errors.push(err.message)});
await page.addInitScript(()=>{let seed=103;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
await page.goto(pathToFileURL(path.resolve('恩人来了-三人试玩.html')).href);
await page.evaluate(()=>document.fonts.ready);

const click=async action=>page.locator('[data-action="'+action+'"]').first().click({timeout:3000});
const get=key=>page.evaluate(key);
page.setDefaultTimeout(4000);

const setup=async(rows,order,history=[])=>page.evaluate(({rows,order,history})=>{
  clearTimeout(timer);if(modal.open)closeDialog();
  game=new Table();game.patrons=[10,7,2];
  const choose=k=>{
    const i=game.deck.findIndex(c=>typeof k==='number'?c.kind==='cast'&&c.value===k:c.kind===k||c.name===k);
    if(i===-1)throw Error('incorrect fixture '+k);
    return game.deck.splice(i,1)[0];
  };
  game.history=history;
  game.round=history.length+1;game.turn=0;
  game.tasks=[];game.phase='turn';fast=false;
  rows.forEach((r,i)=>game.people[i].row=r.map(choose));
  game.deck.push(...order.map(choose).reverse());
  update();
},{rows,order,history});
const waitChoice=()=>page.waitForFunction(()=>modal.open||human(),null,{timeout:10000});
const targets=page.locator('[data-action^="target:"]');
await setup([[13],[3],[8]],[1]);
await page.click('#help');
await page.frameLocator('iframe').locator('.ranks').waitFor({state:'attached'});
assert.equal(await page.frameLocator('iframe').locator('.sheet').count(),4);
assert.match(await page.frameLocator('iframe').locator('body').innerText(),/200 分/);
assert.match(await page.frameLocator('iframe').locator('body').innerText(),/114 张牌/);
assert.equal(await get('game.deckSize'),114);
assert.deepEqual(await page.frameLocator('iframe').locator('.acts tbody tr td:nth-child(2)').allTextContents(),Array(8).fill('2'));
await click('close');
await page.click('#reset');await page.keyboard.press('Escape');
await click('inspect:0');await click('close');
assert.equal(await get('game.round'),1);
await page.click('.deck');
await page.click('#help');
const frozen=await get('game.events.length');
await page.waitForTimeout(500);
assert.equal(await get('game.events.length'),frozen);
await click('close');
for(const k of ['chance','freeze','triple','steal','swap','give','drop','discover','double','half','−4','+8']) {
  await setup([[1],[4],[6]],[k,12,3]);
  await page.click('#bar [data-action="single"]');
  await page.waitForFunction(()=>game.last!==null);
  if(k==='discover') {
    await click('pause');await click('resume');
    await click('pick:0');
    assert.equal(await get('score(game.people[0])'),13);
  }else if(await get('game.phase==="target"')) {
    assert.equal(await get('modal.open'),true);
    if(k==='swap'){
      await targets.last().click();await click('undo');
      await targets.last().click();
    }
    while(await targets.count()) await targets.first().click();
    await click('confirm');
  }
  assert.equal(await get('game.pending'),null);
}
console.log('规则书、暂停与全部混合辅助牌交互通过。');
await setup([[13,13,12,11,9,8,4],[1],[5]],[0,6,'double',7]);
await page.evaluate(()=>{game.people[1].state=game.people[2].state='stop';render()});
for(const [i,value] of [93,101,177].entries()){
  await page.click('.deck');
  await page.waitForFunction(()=>human());
  assert.equal(await page.locator('#seat0 .bonus').innerText(),i?'+25':'+23');
  assert.match(await page.locator('#seat0 .label.count').innerText(),new RegExp((i?8:7)+' 位'));
  assert.equal(await get('score(game.people[0])'),value);
}
await click('single');
await waitChoice();
assert.deepEqual(await get('game.history'),[[0,1,5]]);
assert.ok(!(await page.locator('#peak').innerText()).includes('177'));
await click('close');await click('review');
assert.match(await page.locator('#modal .nextIn').innerText(),/自动开下一轮/);
await page.waitForFunction(()=>game.round===2,null,{timeout:6500});
await setup([[13,12],[13,13,12,11,9,8,4,0,6],[13,13,12]],[],[[90,80,90],[90,21,84]]);
// 小麦在此判例中已经锁分，否则电脑会继续追赶 205 分。
await page.evaluate(()=>{game.lock(game.people[1],'stop');render()});
await click('stop');
assert.equal(await get('game.phase'),'turn');
await waitChoice();
assert.equal(await get('game.phase'),'over');
assert.match(await page.locator('dialog').innerText(),/阿焰获胜/);
assert.match(await page.locator('dialog').innerText(),/101 分/);
await click('close');await click('ledger');
assert.match(await page.locator('dialog').innerText(),/小麦 · 第 3 轮/);
await click('close');await click('review');await click('new');
console.log('打破七张限制、奖励与反超验证通过。');
await click('skipSpin');
await page.click('#speed');
let steps=0;
while(steps++<400){
  await waitChoice();
  const phase=await get('game.phase');
  if(phase==='over')break;
  if(phase==='round')await page.waitForFunction(()=>game.phase!=='round',null,{timeout:6500});
  else if(phase==='discover')await click('pick:1');
  else if(phase==='target'){
    while(await targets.count())await targets.first().click();
    await click('confirm');
  }else if(await get('score(game.people[0])>=21'))await click('stop');
  else await page.click('#bar [data-action="single"]');
}
assert.equal(await get('game.phase'),'over');
assert.ok(await get('Math.max(...game.totals())>=200'));
console.log('浏览器实战通过，轮数与得分',await get('[game.round,game.totals(),game.bestRounds()]'));
await click('new');
assert.equal(await get('game.history.length'),0);
await setup([[1],[2],[3]],[4]);
for (const [width,height] of [[360,800],[390,844],[768,800],[1152,720],[1280,720]]) {
  await page.setViewportSize({width,height});
  await page.evaluate(()=>{
    const pack=makeDeck(),r=actors(pack);
    const aux=pack.filter(c=>['add','double','half','chance'].includes(c.kind));
    game.people.forEach((p,i)=>p.row=[...r.slice(i*11,i*11+11),...aux.slice(i*4,i*4+4)]);
    render();
  });
  assert.equal(await get('document.documentElement.scrollWidth'),width);
  assert.ok(await get('Array.from(document.querySelectorAll(".row")).every(el=>el.scrollWidth<=el.clientWidth+2)'));
}
console.log('五种屏宽，15 张牌列通过');
assert.deepEqual(errors,[]);
} finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
