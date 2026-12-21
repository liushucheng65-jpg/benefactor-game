// node build.cjs 生成可离线直接打开的单文件。
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').trimEnd();
const book=read('docs/恩人来了-炉石主播局规则书.html');
let page=read('src/page.html');
for(const [key,value] of Object.entries({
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
