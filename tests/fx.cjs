const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
try {
const page=await browser.newPage();
await page.setViewportSize({width:1100,height:690});
await page.addInitScript(()=>{
  window.sounds=0;
  window.slamStarts=[];
  const start=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(t,...args){
    if(Math.abs(this.buffer?.duration-1.3)<.01)window.slamStarts.push(t-this.context.currentTime);
    return start.call(this,t,...args);
  };
  const osc=AudioContext.prototype.createOscillator;
  AudioContext.prototype.createOscillator=function(){window.sounds++;return osc.call(this)};
});
const errors=[];
page.on('pageerror',err=>{console.log(err);errors.push(err.message)});
await page.goto(pathToFileURL(path.resolve('恩人来了-三人试玩.html')).href);
await page.evaluate(()=>document.fonts.ready);

const snap=async name=>{if(process.env.PREVIEW)await page.screenshot({path:'tmp/pdfs/'+name+'.png'})};
// 固定首张为「发现」，从必选弹窗点「查看牌桌」后再打开教程。
await page.evaluate(()=>{
  const {deck}=game;
  deck.push(...deck.splice(deck.findIndex(c=>c.kind==='discover'),1));
});
await page.click('[data-action=skipSpin]');
await page.click('#modal [data-action=pause]');
await page.click('#learn');
const original=await page.evaluate(()=>JSON.stringify(game));
for(let i=1;i<8;i++)await page.click('[data-action="lesson:'+i+'"]');
assert.equal(await page.evaluate(()=>JSON.stringify(game)),original);
await page.click('[data-action="lesson:8"]');
await page.click('#mix');await page.click('#audio');await page.click('#audio');await page.click('#mix');
const demo=async(first,second,shield=false,won=false)=>page.evaluate(({first,second,shield,won})=>{
  if(modal.open)closeDialog();
  effects.reset();clearTimeout(timer);
  game=new Table();game.patrons=[10,7,2];
  const choose=value=>game.deck.splice(game.deck.findIndex(c=>c.kind==='cast'&&c.value===value),1)[0];
  game.tasks=[];game.turn=0;game.phase='turn';
  game.people[0].row=[choose(first)];
  if(shield)game.people[0].row.push(game.deck.find(c=>c.kind==='chance'));
  game.people[1].state=game.people[2].state='stop';
  if(won){game.history=[[199,109,131]];game.round=2;game.play({kind:'stop'})}
  else game.receive(game.people[0],choose(second));
  if(!shield&&!won)game.advance();
  update();clearTimeout(timer);
},{first,second,shield,won});
await page.evaluate(()=>slamStarts.length=0);
await demo(13,10);await page.waitForSelector('#fx.meeting .duel b',{state:'attached',strict:false});
assert.deepEqual(await page.locator('.duel b').allTextContents(),['13','10']);
const media=await page.evaluate(()=>!!window.gameMedia?.poses);
if(media){
  await page.waitForFunction(()=>slamStarts.length>0,null,{timeout:2000});
  assert.equal(await page.locator('.slamActor').count(),1);
  assert.ok(await page.evaluate(()=>slamStarts[0]>=0&&slamStarts[0]<=.31));
}
await page.waitForTimeout(220);await snap('impact1');
await page.waitForTimeout(370);await snap('impact2');
assert.match(await page.innerText('.impact'),/恩人相遇/);
assert.ok(await page.evaluate(()=>sounds>0));
await demo(7,13,true);assert.match(await page.innerText('.impact'),/救场成功/);
if(media)await page.waitForFunction(()=>slamStarts.length===2,null,{timeout:2000});
await demo(9,9);
assert.equal(await page.locator('.slamActor').count(),0);
assert.match(await page.innerText('.impact'),/同名爆炸/);
await demo(11,11,false,true);await page.waitForSelector('.champion');
assert.ok(await page.locator('.win .sparks i').count()>50);
await page.waitForTimeout(750);await snap('win');
await page.evaluate(()=>{closeDialog();effects.reset()});
await page.click('#mix');await page.click('#audio');await page.click('#mix');
const count=await page.evaluate(()=>sounds);
await page.emulateMedia({reducedMotion:'reduce'});
await demo(13,2);
assert.equal(await page.isVisible('.duel'),false);
assert.equal(await page.evaluate(()=>sounds),count);
if(media){
  assert.equal(await page.evaluate(()=>slamStarts.length),2);
  assert.equal(await page.locator('.slamActor i').evaluate(el=>el.getAnimations().length),0);
  console.log('异灵术拍桌音频触发两次，同名及静音时未触发');
}
console.log('验证恩人双向相撞、救场、同名、胜利、合成音效、静音与减少动态效果');
assert.deepEqual(errors,[]);
} finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
