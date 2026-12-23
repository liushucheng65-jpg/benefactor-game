// 不带用户文件、配置、密钥或 node_modules。运行 node online/release.cjs 生成单文件安装包。
const fs=require('node:fs');
const path=require('node:path');
const {gzipSync}=require('node:zlib');
const {createHash}=require('node:crypto');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/\r\n/g,'\n');
const hash=data=>createHash('sha256').update(data).digest('hex');
const {embedded,complete,hasPoster}=require('../build.cjs');
if(!hasPoster)throw Error('请先运行 node promo/poster.cjs 生成本地分享海报');
if(!complete)throw Error('缺少本地插图，请核对 assets 目录');
const files=['online/server.cjs','src/table.js','src/bots.js','恩人来了-三人试玩.html','tests/table.cjs','tests/rooms.cjs'];
const pkg=gzipSync(JSON.stringify(Object.fromEntries(files.map(f=>[f,f.endsWith(".html")?embedded:read(f)]))),{level:9});
const script=read('online/install.sh.in').replace('@@HASH@@',hash(pkg))
  .replace('@@PAYLOAD@@',pkg.toString('base64').match(/.{1,100}/g).join('\n'));
const name='enren-v0.5.7.sh';
const output=path.join(root,'release',name);
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,script);
fs.writeFileSync(output+'.sha256',hash(script)+'  '+name+'\n');
console.log(output,Buffer.byteLength(script),hash(script));
