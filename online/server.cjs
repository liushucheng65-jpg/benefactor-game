'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {randomBytes,randomInt,createHash}=require('node:crypto');
const {gzipSync,gzip}=require('node:zlib');
const zipInvite=require('node:util').promisify(gzip);
const {Table,SPIN_MS}=require('../src/table.js');
const decide=require('../src/bots.js');

function check(ok,message,status=400) {
  if(!ok) throw Object.assign(Error(message),{status});
}
function nickname(value) {
  const name=typeof value==='string'?value.trim():'';
  check(/^[\p{L}\p{N}_-]{1,8}$/u.test(name),'昵称请用 1 至 8 个汉字、字母、数字、下划线或短横线');
  return name;
}
const seat=(name,now,bot=false)=>({
  name,id:randomBytes(9).toString('hex'),token:bot?null:randomBytes(24).toString('hex'),bot,away:false,auto:false,ready:bot,seen:now
});
const unavailable=p=>p.bot||p.away;
const autoplay=p=>unavailable(p)||p.auto;
const random=()=>randomInt(0x100000000)/0x100000000;

function view(r,me,now,cursor) {
  const g=r.game;
  const self=r.players.indexOf(me);
  const players=r.players.map(({id,name,ready,bot,away,auto})=>me?{id,name,ready,bot,away,auto}:{name,ready,bot,away,auto});
  const data={code:r.code,rev:r.rev,match:r.match,self,host:r.players.indexOf(r.host),players};
  if(!me)data.spectating=true;
  else if(r.host===me)data.claims=r.players.filter(p=>p.claim&&!p.claim.approved).map(p=>({id:p.claim.id,name:p.name}));
  // 只发送可见的牌和数量。选择「发现」前只有行动者知道候选。
  if(g) {
    if(now<r.spinUntil)data.spinIn=r.spinUntil-now;
    if(g.phase==='round')data.nextIn=Math.max(0,r.nextAt-now);
    const {phase,round,turn,history,people,last,pending,tasks,deckSize,names,patrons}=g;
    const after=cursor?.after;
    const partial=cursor?.seenMatch===r.match&&Number.isSafeInteger(after)&&after>=0&&
      after<=g.events.length&&g.events.length-after<120;
    data.game={phase,round,turn,history,people,last,pending,tasks,deckSize,names,patrons,
      deck:{length:g.deck.length},trash:{length:g.trash.length},
      options:me&&turn===self?g.options:[],events:g.events.slice(partial?after:-120),eventCount:g.events.length};
    if(partial)data.game.eventFrom=after;
  }
  return data;
}
function roomsService({clock=Date.now,delay=1,roundPause=5000,grace=45000,lobbyGrace=180000,ttl=1800000,notify=()=>{}}={}) {
  const rooms=new Map();
  const changed=(r,now,reschedule=true)=>{
    if(r.game?.phase==='over')for(const p of r.players)p.auto=false;
    r.rev++;
    notify(r.code);
    // 离线、重连和换房主不能重置下一轮的期限。
    r.nextAt=r.game?.phase==='round'?(r.nextAt??now+roundPause):null;
    if(reschedule)r.due=r.nextAt??now+(r.game?.phase==='draw'?380:780)*delay;
  };
  const elect=r=>{
    if(!r.players.includes(r.host)||unavailable(r.host)) r.host=r.players.find(p=>!unavailable(p))||null;
  };
  function depart(r,p) {
    p.claim=null;
    if(!r.game) r.players.splice(r.players.indexOf(p),1);
    else {p.bot=true;p.auto=false;p.token=null;p.away=false;p.retired=true;p.device=null;p.ip=null}
    elect(r);
    if(r.players.every(x=>x.bot)) rooms.delete(r.code);
  }
  function tick() {
    const now=clock();
    for(const r of rooms.values()) {
      if(now-r.seen>=ttl){rooms.delete(r.code);notify(r.code);continue}
      for(const p of [...r.players]) {
        if(p.claim&&p.claim.until<=now){p.claim=null;changed(r,now)}
        if(p.bot||now-p.seen<grace)continue;
        if(!r.game&&now-p.seen>=lobbyGrace)depart(r,p);
        else if(!p.away){
          p.away=true;
          if(!r.game)p.ready=false;
          elect(r);
        } else continue;
        changed(r,now);
      }
      const g=r.game;
      if(!g||g.phase==='over'||now<r.due||now<r.spinUntil)continue;
      if(!r.host&&!r.players.every(p=>p.bot||p.auto))continue;
      if(g.phase==='round')g.begin();
      else if(g.phase==='draw')g.draw();
      else if(autoplay(r.players[g.turn])&&['turn','target','discover'].includes(g.phase))g.play(decide(g));
      else continue;
      changed(r,now);
    }
  }
  function request(data,{device,ip}={}) {
    check(data && typeof data==='object','请求无效');
    const {op,token,code,rev,move}=data;
    const now=clock();
    if(op==='create') {
      check(rooms.size<600,'房间已满，请稍后重试',503);
      let id;
      do {id=String(randomInt(100000,1000000))} while(rooms.has(id));
      const host={...seat(nickname(data.name),now),device,ip};
      const r={players:[host],host,code:id,removed:new Set(),game:null,match:0,seen:now,rev:1};
      rooms.set(id,r);
      return {...view(r,host,now),token:host.token};
    }
    const r=rooms.get(code);
    check(r,'房间不存在或已过期',404);
    // 观战只读取公开快照，不分配座位、续期、确认设备或推进游戏。
    if(op==='watch'){
      check(r.game,'房间正在等待开局，开始后可观战',409);
      return rev===r.rev?{same:true}:view(r,null,now,data);
    }
    // 新标签页只凭本机应用的私有凭证找回本人的座位。IP 改变不影响回座。
    if(data.claim&&['sync','cancelClaim'].includes(op)) {
      const owner=r.players.find(x=>x.claim&&x.claim.id===data.claim&&x.claim.device===device);
      check(owner&&owner.away&&owner.claim.until>now,'回座申请已结束，请重新加入',410);
      if(op==='cancelClaim'){
        owner.claim=null;changed(r,now);return {left:true};
      }
      check(ip&&ip===owner.ip,'网络已切换，请用原浏览器回座',410);
      if(!owner.claim.approved)return {waiting:true};
      // 房主确认和申请设备核验同时通过后再转移，原浏览器失去控制权。
      owner.token=randomBytes(24).toString('hex');
      owner.device=device;
    }
    const known=device&&r.players.find(x=>!x.bot&&x.device===device);
    if(known&&(op==='join'||op==='sync'&&!token)){
      r.seen=known.seen=now;
      known.ip=ip;
      if(known.away){known.claim=null;known.away=false;elect(r);changed(r,now)}
      return {...view(r,known,now),token:known.token};
    }
    if(op==='join') {
      const name=nickname(data.name),former=r.players.find(x=>x.name===name);
      if(former&&!former.bot&&ip&&device&&former.ip===ip){
        check(former.away,'同名玩家仍在线。换浏览器回座请先关闭原页面，等 45 秒再试。',409);
        check(r.host,'房主离线，请使用原浏览器回座',409);
        check(!former.claim||former.claim.device===device,'这个座位已有人申请回座',409);
        if(!former.claim){
          former.claim={id:randomBytes(16).toString('hex'),until:now+90000,device};
          changed(r,now);
        }
        return {code,claim:former.claim.id,waiting:true};
      }
      if(r.game)throw Object.assign(Error('对局已经开始，可选择观战或用原浏览器回座'),{status:409,canWatch:true});
      check(r.players.length<6,'房间已满，最多 6 人',409);
      check(!former,'房间里已有同名玩家，请换个昵称',409);
      const p={...seat(name,now),device,ip};
      r.players.push(p);elect(r);
      r.seen=now;changed(r,now);
      return {...view(r,p,now),token:p.token};
    }
    check(!r.removed.has(token),'你已被房主移出房间',410);
    const p=r.players.find(x=>token&&x.token===token);
    check(p,'座位已失效，请重新加入',403);
    r.seen=p.seen=now;
    if(ip)p.ip=ip;
    if(device&&!p.device)p.device=device;
    if(p.away) {p.claim=null;p.away=false;elect(r);changed(r,now)}
    if(op==='sync')return rev===r.rev?{same:true}:view(r,p,now,data);
    if(op==='leave') {depart(r,p);changed(r,now);return {left:true}}
    const g=r.game;
    if(op==='autoplay'){
      // 只允许控制本人当前这局的座位。接管时即使电脑刚走了一步，也应立即停止。
      check(g&&g.phase!=='over'&&data.match===r.match,'对局已变化，请重新同步',409);
      check(typeof data.auto==='boolean','托管设置无效');
      if(p.auto!==data.auto){
        p.auto=data.auto;
        const deciding=g.turn===r.players.indexOf(p)&&['turn','target','discover'].includes(g.phase);
        changed(r,now,deciding);
      }
      return view(r,p,now,data);
    }
    if(op==='reviewClaim'){
      check(p===r.host,'仅房主可以操作',403);
      const owner=r.players.find(x=>x.claim&&x.claim.id===data.id);
      check(owner?.away&&owner.claim.until>now,'原玩家已回来或申请已过期',409);
      if(data.approve===true)owner.claim.approved=true;
      else owner.claim=null;
    } else if(op==='kick') {
      check(p===r.host,'仅房主可以操作',403);
      // 按不可复用的座位标识执行，避免确认期间有人退出造成下标错位。
      const target=r.players.find(x=>x.id===data.id);
      check(target&&target!==p&&!target.bot,'只能移出其他真人玩家');
      check(data.match===r.match&&data.playing===!!g,'房间状态已变化，请重新确认',409);
      r.removed.add(target.token);
      if(r.removed.size>48)r.removed.delete(r.removed.values().next().value);
      depart(r,target);
    } else if(op==='ready') {
      check(!g&&p!==r.host&&typeof data.ready==='boolean','当前不能准备');
      p.ready=data.ready;
    } else {
      check(rev===r.rev,'牌桌有变化，已重新同步',409);
      if(op==='move') {
        check(g&&r.players[g.turn]===p,'还没轮到你',403);
        check(!p.auto,'请先结束 AI 托管',409);
        check(move&&g.moves().some(m=>m.kind===move.kind&&m.index===move.index&&
          JSON.stringify(m.args)===JSON.stringify(move.args)),'该操作不可用');
        g.play(move);
        // 主动翻一张和点击在同一次请求里结算。开场、连翻及托管仍按原节奏。
        if(move.kind==='single'&&g.phase==='draw'&&g.tasks[0]?.source==='single')g.draw();
      } else {
        check(p===r.host,'仅房主可以操作',403);
        if(op==='add'&&!g) {
          check(r.players.length<6,'房间已满',409);
          let n=1;
          while(r.players.some(x=>x.name==='陪练'+n))n++;
          r.players.push(seat('陪练'+n,now,true));
        } else if(op==='remove'&&!g) {
          check(Number.isInteger(data.index)&&r.players[data.index]?.bot,'只能移除电脑');
          r.players.splice(data.index,1);
        } else if(op==='start'&&!g) {
          check(r.players.length>=2&&r.players.every(x=>x===p||x.ready),'至少 2 人，且全员准备后才能开局');
          r.game=new Table(random,r.players.map(x=>x.name));
          // 同桌只用一个截止时间，刷新、换房主、回座都不会延长转盘。
          r.spinUntil=now+SPIN_MS*Math.min(1,delay);
          r.match++;
        } else if(op==='lobby'&&g?.phase==='over') {
          r.game=null;
          r.players=r.players.filter(x=>!x.away&&!x.retired);
          r.players.forEach(x=>x.ready=x.bot);
          r.players.splice(r.players.indexOf(p),1);
          r.players.unshift(p);
        } else check(false,'当前不能执行此操作');
      }
    }
    changed(r,now);
    return view(r,p,now,data);
  }
  return {request,tick};
}

function createServer(opts={}) {
  const root=opts.root??path.join(__dirname,'..');
  const source=fs.readFileSync(path.join(root,'恩人来了-三人试玩.html'),'utf8');
  const file=path.join(root,'assets/game-media.js');
  // 开发入口引用本地素材，安装包内嵌相同数据。只在提供 HTTP 服务时拆分。
  const external='<script src="assets/game-media.js"></script>';
  const embedded=source.match(/<script>(window\.gameMedia=\{[\s\S]*?\};)<\/script>/);
  const media=embedded?.[1]??(fs.existsSync(file)?fs.readFileSync(file,'utf8'):'');
  const assetPath=media?'/media-'+createHash('sha256').update(media).digest('hex').slice(0,20)+'.js':null;
  const html=source.replace(embedded?.[0]??external,assetPath?'<script src="'+assetPath+'"></script>':'');
  const page=Buffer.from(html);
  const packed=gzipSync(page),asset=media?Buffer.from(media):null;
  const packedAsset=asset?gzipSync(asset):null;
  const encoded=media.match(/"poster":"data:image\/jpeg;base64,([A-Za-z0-9+/=]+)"/);
  const cover=encoded?Buffer.from(encoded[1],'base64'):null;
  function invitation(code){
    // 仅将六位房间码写入邀请元数据，不反射昵称、主机头或额外参数。
    return html.replaceAll('恩人来了！ · 炉石主播局｜2–6 人在线翻牌','恩人来了！ · 邀你加入房间 '+code+'｜2–6 人翻牌桌游')
      .replace('property="og:url" content="https://enren.gamexliu.top/"','property="og:url" content="https://enren.gamexliu.top/?room='+code+'"');
  }
  // 等待者只接收变更通知，唤醒后重新检查座位，生成各自可见的快照。
  const waits=new Map();
  const notify=code=>{
    const group=waits.get(code);
    if(group)for(const wake of group)wake();
  };
  const service=roomsService({...opts,notify});
  const waitMs=Math.min(opts.waitMs??12000,Math.floor((opts.grace??45000)/3));
  function waitForChange(code,res){
    return new Promise(resolve=>{
      const group=waits.get(code)??new Set();
      waits.set(code,group);
      const finish=changed=>{
        clearTimeout(timeout);
        res.off('close',cancel);
        group.delete(wake);
        if(!group.size)waits.delete(code);
        resolve(changed);
      };
      const wake=()=>finish(true),cancel=()=>finish(false);
      const timeout=setTimeout(cancel,waitMs);
      group.add(wake);
      res.once('close',cancel);
    });
  }
  const timer=setInterval(service.tick,opts.interval||80);
  timer.unref();
  const budgets=new Map();
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'self'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; frame-src 'self' about:; connect-src 'self'; base-uri 'none'; form-action 'none'");
    const send=(body,status=200,type='application/json')=>{
      res.writeHead(status,{'Content-Type':type.startsWith('image/')?type:type+'; charset=utf-8'});
      res.end(typeof body==='string'||Buffer.isBuffer(body)?body:JSON.stringify(body));
    };
    try {
      const route=req.url.split('?')[0];
      const read=req.method==='GET'||req.method==='HEAD';
      if(read&&(route==='/'||route===assetPath)){
        const compress=/(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding']||'');
        res.setHeader('Vary','Accept-Encoding');
        const script=route===assetPath;
        let body;
        if(script){
          res.setHeader('Cache-Control','public, max-age=31536000, immutable');
          body=compress?packedAsset:asset;
        }else{
          const code=new URLSearchParams(req.url.slice(1)).get('room');
          if(/^\d{6}$/.test(code)){
            const invite=Buffer.from(invitation(code));
            body=compress?await zipInvite(invite,{level:1}):invite;
          }else body=compress?packed:page;
        }
        if(compress)res.setHeader('Content-Encoding','gzip');
        res.setHeader('Content-Length',body.length);
        return send(body,200,script?'text/javascript':'text/html');
      }
      if(read&&(route==='/share-v056.jpg'||route==='/share-v055.jpg')&&cover){
        res.setHeader('Cache-Control','public, max-age=86400');
        res.setHeader('Content-Length',cover.length);
        return send(cover,200,'image/jpeg');
      }
      if(req.method==='GET'&&route==='/health')return send({ok:true,app:'enren',version:'0.5.8'});
      check(req.method==='POST'&&route==='/api','找不到页面',404);
      check(req.headers['content-type']?.split(';')[0]==='application/json','请求格式不正确',415);
      if(req.headers.origin)check(['http://','https://'].some(s=>req.headers.origin===s+req.headers.host),'来源无效',403);
      let body='';
      req.setEncoding('utf8');
      for await(const chunk of req) {body+=chunk;check(body.length<=2048,'请求过长',413)}
      let data;
      try {data=JSON.parse(body)}catch {check(false,'请求无效')}
      const addr=req.socket.remoteAddress;
      const ip=addr==='127.0.0.1'&&req.headers['x-forwarded-for']?
        req.headers['x-forwarded-for'].split(',').at(-1).trim():addr;
      const time=Date.now();
      let limit=budgets.get(ip);
      if(!limit||time>limit.until) {
        if(budgets.size>=4096)budgets.delete(budgets.keys().next().value);
        limit={until:time+60000,create:0,requests:0};budgets.set(ip,limit);
      }
      check(++limit.requests<=3600&&(data?.op!=='create'||++limit.create<=20),'操作频繁，请稍后再试',429);
      // 不在邀请链接或 localStorage 中保存登录凭证。只把短期设备标识发给原浏览器。
      const secure=req.socket.encrypted||addr==='127.0.0.1'&&req.headers['x-forwarded-proto']==='https';
      const cookieName=secure?'__Host-enren':'enrenLocal';
      const cookie=(req.headers.cookie||'').split(';').map(v=>v.trim()).find(c=>c.startsWith(cookieName+'='));
      let device=cookie?.slice(cookieName.length+1);
      if(!/^[a-f0-9]{48}$/.test(device||''))device=randomBytes(24).toString('hex');
      let result=service.request(data,{device,ip});
      // 旧客户端仍即时返回。只挂起已验证且版本未变的读请求，不阻塞操作。
      if(data.wait===true&&(data.op==='sync'||data.op==='watch')&&waitMs>0&&
         (waits.get(data.code)?.size??0)<96){
        res.setHeader('X-Enren-Wait','1');
        if(result.same&&!res.destroyed){
          const changed=await waitForChange(data.code,res);
          if(res.destroyed)return;
          if(changed)result=service.request(data,{device,ip});
        }
      }
      if(result.token||!cookie)res.setHeader('Set-Cookie',
        cookieName+'='+device+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400'+(secure?'; Secure':''));
      send(result);
    } catch(error) {
      if(!error.status)console.error(error.message);
      send({error:error.status?error.message:'服务暂时不可用',canWatch:error.canWatch},error.status||500);
    }
  });
  server.requestTimeout=10000;
  server.on('close',()=>clearInterval(timer));
  return server;
}
module.exports={createServer,roomsService};
if(require.main===module) {
  const port=Number(process.env.PORT||3217),host=process.env.HOST||'127.0.0.1';
  createServer().listen(port,host,()=>console.log('恩人来了！ http://'+host+':'+port+'/'));
}
