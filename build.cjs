// node build.cjs 生成可离线直接打开的单文件。
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trimEnd();
const book=read('docs/恩人来了-炉石主播局规则书.html');
let page=read('src/page.html');
for(const [key,value] of Object.entries({
  SKINS:read('src/skins.js'), SKINCSS:read('src/skins.css'),
  SHARE:read('src/share.js'), SHARECSS:read('src/share.css'),
  WHEEL:read('src/wheel.js'), WHEELCSS:read('src/wheel.css'),
  SIGNALS:read('src/signals.js'), SIGNALCSS:read('src/signals.css'),
  MUSIC:read('src/music.js'), AUDIO:read('src/audio.js'), FX:read('src/fx.js'), EFFECTS:read('src/fx.css'),
  STYLE:read('src/style.css'), LOBBY:read('src/lobby.css'), ONLINE:read('src/online.js'), RULEBOOK:'const BOOK='+JSON.stringify(book).replace(/</g,'\\u003c')+';',
  TABLE:read('src/table.js'), BOTS:read('src/bots.js'), UI:read('src/ui.js')
})) {
  const tag='/*'+key+'*/';
  if(!page.includes(tag)) throw Error('缺少模板位置 '+key);
  page=page.replace(tag,()=>value);
}
fs.writeFileSync(path.join(__dirname,'恩人来了-三人试玩.html'),page+'\n');

// 仓库入口不写入媒体。独立试玩和上传版本在本地构建时嵌入图片，复制一份即可运行。
const mediaRoot=path.join(__dirname,'assets');
const source=path.join(mediaRoot,'game-media.js');
const portraits=Array.from({length:14},(_,i)=>i+'.webp');
const complete=[...portraits,'slam.webp','slam.wav'].every(file=>fs.existsSync(path.join(mediaRoot,file)));
const readAsset=file=>fs.readFileSync(path.join(mediaRoot,file)).toString('base64');
const media=complete?{
  faces:portraits.map(file=>'data:image/webp;base64,'+readAsset(file)),
  poses:'data:image/webp;base64,'+readAsset('slam.webp'),
  slam:readAsset('slam.wav')
}:{};
if(fs.existsSync(path.join(mediaRoot,'share.jpg')))media.poster='data:image/jpeg;base64,'+readAsset('share.jpg');
const data='window.gameMedia='+JSON.stringify(media)+';';
if(fs.existsSync(mediaRoot))fs.writeFileSync(source,data);
const embedded=page.replace('<script src="assets/game-media.js"></script>',()=>'<script>'+data+'</script>');
if(complete){
  fs.mkdirSync(path.join(__dirname,'release'),{recursive:true});
  fs.writeFileSync(path.join(__dirname,'release/enren-v0.5.7.html'),embedded+'\n');
}
module.exports={embedded,complete,hasPoster:!!media.poster};
