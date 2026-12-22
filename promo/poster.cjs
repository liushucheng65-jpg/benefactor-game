// 仅打包海报时用本机的 QRCode 编码器，不向外部网站提交房间或玩家信息。
const {canvas,init,card,text,tag,logo,rays,bg,star,gold,paper,mint}=require('./stage.cjs');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const QRCode=require(process.env.QR_MODULE||path.resolve(path.dirname(process.execPath),'node_modules/npm/node_modules/qrcode-terminal/vendor/QRCode'));
const url='https://enren.gamexliu.top/';
(async()=>{
  await init({screens:false});
  bg('teal',2);rays(1450,551,.06,21,'#ffda8015');
  logo(535,230,.79);
  text('异灵术一遇恩人，这手就爆！',535,430,66,paper);
  tag('2–6 人联机',338,567,423,60,mint);text('网页翻牌桌游',751,567,60,gold);
  card(11,1140,362,281,-.127);
  card(7,1677,376,282,.128,1,true);
  card(13,1406,680,397,-.01);
  for(const [x,y] of [[994,145],[1820,142],[1145,861],[1682,813]])star(x,y,28,gold);
  text('扫码进大厅',690,753,65,paper);
  text('enren.gamexliu.top',690,855,50,mint,{font:'Num'});
  const c=createCanvas(1200,630),p=c.getContext('2d');
  p.drawImage(canvas,0,37,1920,1008,0,0,1200,630);
  const qr=new QRCode(3,0);qr.addData(url);qr.make();
  assert.equal(qr.getModuleCount(),29);
  const x=73,y=389,u=5;
  p.fillStyle='#fff';p.fillRect(x,y,u*37,u*37);p.fillStyle='#082022';
  for(let j=0;j<29;j++)for(let i=0;i<29;i++)if(qr.isDark(j,i))p.fillRect(x+(i+4)*u,y+(j+4)*u,u,u);
  const jpg=c.encodeSync('jpeg',93);
  // 压缩后逐模块检查，保证二维码及其四格留白没有被装饰覆盖。
  p.drawImage(await loadImage(jpg),0,0);
  const data=p.getImageData(x,y,185,185).data;
  for(let j=0;j<37;j++)for(let i=0;i<37;i++){
    const sample=data[((j*5+2)*185+i*5+2)*4];
    assert.equal(sample<128,i>=4&&i<33&&j>=4&&j<33&&qr.isDark(j-4,i-4));
  }
  fs.writeFileSync('assets/share.jpg',jpg);
  console.log('游戏介绍图 1200×630',jpg.length,url);
})().catch(e=>{console.error(e);process.exit(1)});
