const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-background-networking']});
try {
const page=await browser.newPage();
const errors=[];
page.on('pageerror',err=>{console.log(err);errors.push(err.message)});
await page.goto(pathToFileURL(path.resolve('恩人来了-三人试玩.html')).href);
await page.evaluate(()=>document.fonts.ready);

const rendered=await page.evaluate(async()=>{
  const cues='draw shuffle pick start turn choose stop round plus double chance seven freeze triple steal swap give drop minus half meeting saved win boom'.split(' ');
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
assert.deepEqual(errors,[]);
} finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
