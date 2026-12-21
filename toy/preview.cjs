// 在 node build.cjs 生成的开发版上导出单独的人机预览，不碰公网分发文件。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const file=p=>path.resolve(__dirname,'..',p);
const read=p=>fs.readFileSync(file(p),'utf8').replace(/\r\n/g,'\n').trimEnd();
let html=read('恩人来了-三人试玩.html');
function replace(pattern,value){
  const next=html.replace(pattern,()=>value);
  assert.notEqual(next,html,'模板未匹配，检查是否需要重新构建或更新预览脚本');
  html=next;
}
for(const module of ['share','online'])replace('<script>'+read('src/'+module+'.js')+'</script>','');
replace('const webMode=/^https?:$/.test(location.protocol);','const webMode=false;');
replace(/<title>[\s\S]*?<\/title>/,'<title>恩人来了！ · 单人挑战两位电脑</title>');
replace(/^\s*<meta (?:property="og:|name="(?:description|twitter:))[^>]*>/gm,'');
replace(/<button id="shareGame"[^]*?<\/button>/,'');
const media=JSON.parse(read('assets/game-media.js').match(/^window\.gameMedia=(\{.*\});$/)[1]);
assert(media.faces.length===14 && media.poses && media.slam);
delete media.poster;
replace('<script src="assets/game-media.js"></script>','<script>window.gameMedia='+JSON.stringify(media)+'</script>');
// 规则书保留出处文字，移除站外 PDF 跳转。
const original=read('docs/恩人来了-炉石主播局规则书.html');
const encode=s=>JSON.stringify(s).replace(/</g,'\\u003c');
const noLinks=original.replace(/<a [^>]*href="https?:[^>]+>([^<]*)<\/a>/g,'$1');
replace(/const BOOK=".*?";<\/script>/, 'const BOOK='+encode(noLinks)+';</script>');
// 未接入 SDK 的预览版为手机顶部和底部控件保留空间，矮屏可滚动。
replace('</style>',read('toy/preview.css')+'\n</style>');
assert(!/https?:\/\/|fetch\(|navigator\.share|gamexliu\.top|<script src=/.test(html),'预览包包含外链或外部依赖');
const bytes=Buffer.byteLength(html);
assert(bytes<1000000,'超出单页预览预算');
const out=file('release/toy-practice/index.html');
fs.mkdirSync(path.dirname(out),{recursive:true});
fs.writeFileSync(out,html);
console.log(out,bytes,'bytes');
