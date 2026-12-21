// 直接离线渲染游戏音效。每种音效占两秒，保留立体声。
const fs=require('node:fs'),{chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const names='draw shuffle pick start turn choose stop round plus double chance seven freeze triple steal swap give drop minus half meeting saved win boom wheelTick wheelOne wheelTwo wheelThree bond'.split(' ');
(async()=>{
  fs.mkdirSync('tmp/trailer',{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const p=await browser.newPage();
    await p.goto(pathToFileURL('release/enren-v0.5.4.html').href);
    await p.evaluate(async list=>{
      closeDialog();clearTimeout(timer);
      const c=new OfflineAudioContext(2,48000*2*list.length,48000);
      const kit=instruments(c,c.destination);
      list.forEach((n,i)=>playCue(kit,n,2*i+.001));
      window.bank=await c.startRendering();
    },names);
    for(const [i,name] of names.entries()){
      const raw=await p.evaluate(i=>{
        const a=bank.getChannelData(0),b=bank.getChannelData(1);
        const d=new Int16Array(192000);
        for(let j=0;j<96000;j++){
          d[2*j]=Math.round(18000*a[96000*i+j]);d[2*j+1]=Math.round(18000*b[96000*i+j]);
        }
        let s='';const v=new Uint8Array(d.buffer);
        for(let n=0;n<v.length;n+=8192)s+=String.fromCharCode(...v.subarray(n,n+8192));
        return btoa(s);
      },i);
      const buf=Buffer.from(raw,'base64');
      if(buf.length!==384000||!buf.some(x=>x))throw Error(name);
      fs.writeFileSync('tmp/trailer/'+name+'.pcm',buf);
    }
    console.log(names.length,'种游戏音效已生成');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
