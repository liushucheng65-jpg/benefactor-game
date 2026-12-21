const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
try {
const page=await browser.newPage();
const errors=[];
page.on('pageerror',err=>{console.log(err);errors.push(err.message)});
await page.addInitScript(()=>{
  window.ramps=[];
  const original=AudioParam.prototype.setTargetAtTime;
  AudioParam.prototype.setTargetAtTime=function(...args){window.ramps.push(args.slice(0,3));return original.apply(this,args)};
});
await page.goto(pathToFileURL(path.resolve('恩人来了-三人试玩.html')).href);
await page.evaluate(()=>document.fonts.ready);

const rendered=await page.evaluate(async()=>{
  const cues='draw shuffle pick start turn choose stop round plus double chance seven freeze triple steal swap give drop minus half meeting saved win boom wheelTick wheelOne wheelTwo wheelThree bond'.split(' ');
  const ctx=new OfflineAudioContext(2,24000*cues.length*3,24000);
  const inst=instruments(ctx,ctx.destination);
  cues.forEach((name,i)=>playCue(inst,name,i*3+.02,i>=12&&i<20));
  const audio=await ctx.startRendering(),a=audio.getChannelData(0),b=audio.getChannelData(1);
  return cues.map((name,i)=>{
    let max=0,power=0,side=0;
    for(let j=i*72000;j<(i+1)*72000;j++){
      max=Math.max(max,Math.abs(a[j]),Math.abs(b[j]));
      power+=a[j]*a[j]+b[j]*b[j];side+=Math.abs(a[j]-b[j]);
    }
    return {name,max,power,side};
  });
});
for(const r of rendered){
  assert.ok(r.power>1&&r.max<1.7,JSON.stringify(r));
  if(['swap','freeze','steal','meeting'].includes(r.name))assert.ok(r.side>5);
}
assert.equal(new Set(rendered.slice(12,20).map(r=>r.power.toFixed(3))).size,8);
console.log('离线渲染 '+rendered.length+' 种提示，针对牌音色区分、动态范围及立体声定位通过');

const music=await page.evaluate(async()=>{
  const rate=24000,size=Math.ceil(128*tavern.beat*rate);
  const context=new OfflineAudioContext(2,size+2*rate,rate);
  const inst=instruments(context,context.destination);
  for(let b=0;b<128;b++)tavern.play(inst,b,tavern.beat*b);
  const track=await context.startRendering(),a=track.getChannelData(0),b=track.getChannelData(1);
  const bars=[];
  for(let i=0;i<32;i++) {
    let power=0,peak=0;
    for(let j=Math.floor(i*size/32);j<(i+1)*size/32;j++) {
      peak=Math.max(peak,Math.abs(a[j]),Math.abs(b[j]));
      power+=a[j]*a[j]+b[j]*b[j];
    }
    bars.push({power,peak});
  }
  return bars;
});
assert.ok(music.every(m=>m.peak<1&&m.power>5));
console.log('32 小节完整渲染通过，峰值',Math.max(...music.map(m=>m.peak)));
await page.evaluate(()=>{clearTimeout(timer);window.beats=0;const play=tavern.play;tavern.play=(...args)=>{window.beats++;play(...args)}});
await page.evaluate(()=>{if(modal.open)closeDialog()});
await page.click('#mix');
await page.waitForFunction(()=>window.beats>1);
const setLevel=(key,n)=>page.locator('#'+key).evaluate((input,n)=>{
  input.value=n;input.dispatchEvent(new Event('input'));
},n);
const ramps=await page.evaluate(()=>{window.ramps=[];sound.cue('freeze',0,true);return window.ramps});
assert.deepEqual(ramps.map(r=>r[0]),[.31,1]);
assert.ok(ramps[1][1]-ramps[0][1]>.5);
const visibility=value=>page.evaluate(value=>{
  Object.defineProperty(document,'hidden',{configurable:true,value});document.dispatchEvent(new Event('visibilitychange'));
  return [window.beats,window.ramps.findLast(r=>r[2]===.016)?.[0]];
},value);
const paused=await visibility(true);
assert.equal(paused[1],0);await page.waitForTimeout(800);
assert.equal(await page.evaluate(()=>window.beats),paused[0]);
assert.equal((await visibility(false))[1],1);
await setLevel('musicLevel',0);
const mark=await page.evaluate(()=>window.beats);
await page.waitForTimeout(930);
assert.equal(await page.evaluate(()=>window.beats),mark);
await setLevel('musicLevel',25);await setLevel('fxLevel',59);
await page.waitForFunction(n=>window.beats>n,mark);
const before=await page.evaluate(()=>JSON.stringify(game));
assert.equal(await page.locator('#samples,#soundStatus,[data-listen],.audition').count(),0);
assert.equal(await page.locator('#mixer button').count(),1);
assert.equal(await page.locator('#mixer input[type=range]').count(),2);
await page.evaluate(()=>{
  window.settingsCues=[];
  const original=playCue;
  playCue=(kit,name,...args)=>{settingsCues.push(name);return original(kit,name,...args)};
});
await page.press('#fxLevel','ArrowRight');
await page.press('#fxLevel','ArrowLeft');
await page.click('#audio');
await page.click('#audio');
assert.equal(await page.textContent('#audio'),'全部静音');
assert.deepEqual(await page.evaluate(()=>settingsCues),[]);
assert.equal(await page.evaluate(()=>JSON.stringify(game)),before);
if(process.env.PREVIEW)await page.screenshot({path:'tmp/pdfs/mix54.png'});
await page.click('#audio');
assert.equal(await page.textContent('#audio'),'恢复声音');
assert.equal(await page.getAttribute('#audio','aria-pressed'),'true');
await page.reload();
assert.deepEqual(await page.evaluate(()=>['musicLevel','fxLevel','audio'].map(k=>localStorage.getItem('enren:'+k))),['25','59','off']);
assert.equal(await page.locator('#mix span').innerText(),'静音');
await page.evaluate(()=>{clearTimeout(timer);if(modal.open)closeDialog()});
await page.setViewportSize({width:360,height:780});
await page.click('#mix');
const bounds=await page.locator('#mixer').boundingBox();
assert.ok(bounds.x>=0&&bounds.x+bounds.width<=360);
assert.equal(await page.inputValue('#fxLevel'),'59');
console.log('声音面板无试听、调节无提示音、首击播放、单独关闭音乐、恢复、音量记忆、静音和移动端设置通过');
assert.deepEqual(errors,[]);
} finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
