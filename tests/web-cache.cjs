'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createServer}=require('../online/server.cjs');
const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'enren-test-'));
const file=path.join(root,'恩人来了-三人试玩.html');
const placeholder='<script src="assets/game-media.js"></script>';
const original=fs.readFileSync(path.join(__dirname,'../恩人来了-三人试玩.html'),'utf8');
async function verify(html,expected){
  fs.writeFileSync(file,html);
  const server=createServer({root});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  try{
    const get=(route,encoding='gzip')=>fetch(url+route,{headers:{'accept-encoding':encoding}});
    const page=await get('/');
    assert.equal(page.headers.get('cache-control'),'no-store');
    assert.equal(page.headers.get('content-encoding'),'gzip');
    const body=await page.text();
    const plain=await get('/','identity');
    assert.equal(plain.headers.get('content-encoding'),null);
    assert.equal(body,await plain.text());
    const tag=body.match(/<script src="(\/media-[a-f0-9]+\.js)"><\/script>/);
    if(!expected){
      assert(!tag&&!body.includes(placeholder));
      console.log('无素材入口字节',Buffer.byteLength(body),'→',page.headers.get('content-length'));
      return;
    }
    assert(tag&&!body.includes(expected));
    const media=await get(tag[1]);
    assert.equal(media.headers.get('content-encoding'),'gzip');
    assert.match(media.headers.get('cache-control'),/immutable/);
    assert.equal(await media.text(),expected);
    const invite=await get('/?room=123456');
    const invited=await invite.text();
    assert(invited.includes(tag[1])&&invited.includes('房间 123456'));
    assert.equal((await get('/assets/game-media.js')).status,404);
    assert.equal((await get('/media-deadbeef.js')).status,404);
    return tag[1];
  }finally{server.closeAllConnections();server.close()}
}
(async()=>{
  const dir=path.join(root,'assets'),js=path.join(dir,'game-media.js');
  try{
    await verify(original);
    fs.mkdirSync(dir);
    const value='window.gameMedia={"faces":[]};';
    fs.writeFileSync(js,value);
    const local=await verify(original,value);
    const embed=data=>original.replace(placeholder,'<script>'+data+'</script>');
    assert.equal(await verify(embed(value),value),local);
    const newer='window.gameMedia={"faces":[],"revision":2};';
    assert.notEqual(await verify(embed(newer),newer),local);
    console.log('开发素材、内嵌安装包、内容变更、邀请页和压缩兼容通过');
  }finally{
    for(const entry of [file,js])if(fs.existsSync(entry))fs.unlinkSync(entry);
    if(fs.existsSync(dir))fs.rmdirSync(dir);
    fs.rmdirSync(root);
  }
})().catch(e=>{console.error(e);process.exitCode=1});
