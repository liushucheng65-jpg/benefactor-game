'use strict';
// file: 保留离线试玩。通过站点访问时，由服务器分配座位并推进游戏。
const network=(()=>{
  const hall=$('hall'),main=document.querySelector('main');
  let auth=null,poll,notice,waiting=false,lost=false,epoch=0,lastPoll,asleep=false;
  const store=(k,value)=>{
    try {
      const db=k==='seat'||k==='watch'?sessionStorage:localStorage;
      const key='enren:'+k;
      if(value===undefined)return JSON.parse(db.getItem(key));
      if(value===null)db.removeItem(key);
      else db.setItem(key,JSON.stringify(value));
    } catch {return null}
  };
  const invite=()=>new URLSearchParams(location.search).get('room')||'';
  function toast(text,hold=false) {
    clearTimeout(notice);
    const el=$('toast');
    el.hidden=!text;
    el.textContent=text;
    if(!hold)notice=setTimeout(()=>el.hidden=true,3200);
  }
  function layout(mode) {
    const playing=mode==='play',local=mode==='local';
    document.body.dataset.mode=mode;
    main.hidden=!local&&!playing;
    hall.hidden=!main.hidden;
    $('round').hidden=main.hidden;
    $('learn').hidden=playing;
    $('reset').hidden=main.hidden;
    $('reset').textContent=room?.spectating?'退出观战':playing?'离开房间':'重新开局';
    $('speed').hidden=$('home').hidden=!local;
    if(!playing) document.body.removeAttribute('data-seats');
    if(!main.hidden)hall.replaceChildren();
  }
  function tableSeats(n) {
    document.body.dataset.seats=n;
    // 观众按座次看桌面，底部是 1 号位，不代入任何玩家身份。
    const rivals=document.querySelector('.rivals'),bottom=room?.spectating?0:mySeat;
    rivals.innerHTML=Array.from({length:n-1},(_,i)=>'<section id="seat'+((bottom+i+1)%n)+'"></section>').join('');
    document.querySelector('.felt>section:last-child').id='seat'+bottom;
  }
  function reset() {
    clearTimeout(timer);clearTimeout(poll);epoch++;
    if(modal.open)closeDialog();
    effects.reset();
    if(!auth?.spectating){
      if(auth&&store('recent')===auth.code)store('recent',null);
      store('seat',null);
    }
    store('watch',null);
    lastPoll?.abort();lastPoll=null;
    $('requests').hidden=true;$('requests').replaceChildren();
    auth=room=game=null;
    mySeat=0;lastIds.clear();
    waiting=false;lost=false;needFull=false;shortPollUntil=0;
    history.replaceState(null,'',location.pathname);
    toast('');home();
  }
  function leaveWatch(message=''){
    const code=auth.code;
    reset();
    $('code').value=code;
    if(message)toast(message);
  }
  function offerWatch(code){
    openDialog('对局已经开始','<p>房间 '+code+' 正在游戏中。观战可以看到公开牌列和分数，不占玩家座位。</p>'+
      '<p class="hint">原玩家请用原浏览器回座。</p><div class="footer">'+action('close','取消','minor')+
      '<button id="watchNow" class="primary">开始观战</button></div>');
    $('watchNow').onclick=()=>{closeDialog();send('watch',{code})};
  }
  const version=document.querySelector('meta[name="application-version"]').content;
  const newsEdition=version+'-tavern';
  function updates(){
    openDialog('5.8 酒馆公告',
      '<section><h3>戴神还要翻，吹哥已经收了</h3><p>人机练习来了两位新牌友。激进流戴神：「就一张，真就一张！」稳健流吹哥：「你先翻，我先把分揣兜里。」</p></section>'+
      '<section><h3>三位恩人坐一桌，额外 ＋10 分！</h3><p>锁分时集齐本局三位不同恩人，触发「恩人齐聚」。每人每轮一次，能叠加其他羁绊。手一抖翻爆了？这轮还是零分。</p></section>'+
      '<section><h3>外卖到了？这把 AI 接着打</h3><p>联机时点「AI 托管」留座，回来点「自己玩」就能接手。刷新也不丢托管，打完这局自动解除。</p></section>'+
      '<section><h3>今晚换张桌子，试试手气</h3><p>点顶栏双色圆钮，翡翠酒馆、深海星港、赤焰壁炉、暮色秘境随你挑。只换你的配色，下次来还记得。</p></section>'+
      '<section><h3>手速跟上了，牌桌也得跟上</h3><p>手机翻牌、停牌按钮更大，分数更醒目。手动翻牌更快，进大厅少等一会儿。联机和观战只同步新记录，断线回来自动补齐。</p></section>'+
      action('close','懂了，再翻一张！','primary'),false,'updates');
    modal.addEventListener('close',()=>store('updates',newsEdition),{once:true});
  }
  function home() {
    layout('home');
    hall.innerHTML='<div class="welcome">'+
      '<section class="poster"><div class="kicker">2 – 6 人　 /　 200 分决胜</div>'+
      '<h1>再翻一张？</h1><p>同名会爆，异灵术除外。<br>开局转盘抽出三位恩人。</p>'+
      '<div class="fan" aria-hidden="true">'+[11,13,6].map(value=>face({kind:'cast',name:CAST[value],value})).join('')+'</div></section>'+
      '<form id="entry" class="panel"><div class="entryHead"><h2>联机大厅</h2><button type="button" data-net="teach">第一次玩？<b>先看教程 →</b></button></div>'+
      '<label for="nickname">你的昵称</label><input id="nickname" placeholder="取个名字吧" maxlength="8" autocomplete="nickname" required>'+
      '<button type="button" class="primary" data-net="create">创建房间</button>'+
      '<div class="or">加入房间 · 同网同名可申请回座</div>'+
      '<div class="join"><input id="code" aria-label="房间码" inputmode="numeric" placeholder="6 位房间码" maxlength="6" autocomplete="off"><button type="button" data-net="join" class="secondary">加入</button>'+
      '<button type="button" data-net="watch" class="minor" title="已开局的房间可直接观战，无需昵称">观战</button></div>'+
      '<button type="button" class="practice" data-net="practice"><span>一个人玩？</span>人机练习 · 对战两位电脑 →</button></form></div>'+
      '<footer><button id="news">酒馆公告 · v'+version+'</button><a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener">苏ICP备2026094307号-2</a></footer>';
    $('news').onclick=updates;
    $('nickname').value=store('name')||'';
    if(/^\d{6}$/.test(invite()))$('code').value=invite();
    $('entry').onsubmit=e=>{e.preventDefault();enter($('code').value?'join':'create')};
  }
  function enter(op) {
    const name=$('nickname').value.trim(),code=$('code').value.trim();
    if(op!=='watch'&&!name){$('nickname').focus();return toast('先填一个昵称')}
    if(op!=='create'&&!/^\d{6}$/.test(code)){$('code').focus();return toast('请填写 6 位房间码')}
    send(op,op==='watch'?{code}:{name,code});
  }
  function lobby() {
    layout('lobby');
    const {host,players,code}=room;
    const owner=host===mySeat,ready=players[mySeat].ready;
    const canStart=players.length>=2&&players.every((p,i)=>i===host||(!p.away&&p.ready));
    const slots=Array.from({length:6},(_,i)=>{
      const p=players[i];
      if(!p)return '<div class="spot vacant"><i>+</i>等待加入</div>';
      return '<div class="spot"><span class="badge" style="background:'+dots[i]+'">'+(i+1)+'</span><b>'+p.name+(i===mySeat?'（你）':'')+'</b>'+
        (owner&&p.bot?'<button data-net="remove" data-index="'+i+'">移除电脑</button>':
          '<small>'+(i===host?'房主':p.bot?'电脑':p.away?'暂离':p.ready?'已准备':'未准备')+'</small>'+kickButton(i))+'</div>';
    }).join('');
    hall.innerHTML='<section class="panel waiting"><div class="roomHead"><div><div class="kicker">房间码</div><strong>'+code+'</strong></div>'+
      '<button class="minor" data-net="copy">复制房间码</button><button class="secondary" data-net="invite">复制邀请链接</button></div>'+
      '<h2>房间成员 <span>'+players.length+' / 6</span></h2><div class="slots">'+slots+'</div>'+
      '<p>至少 2 人，所有人准备后由房主开局。用原浏览器重新打开可找回座位。</p>'+
      '<div class="footer"><button class="minor" data-net="leave">离开房间</button>'+
      (owner?'<button class="minor" data-net="add" '+(players.length>=6?'disabled':'')+'>添加电脑</button>'+
        '<button class="primary" data-net="start" '+(!canStart?'disabled':'')+'>开始游戏</button>':
        '<button class="'+(ready?'secondary':'primary')+'" data-net="ready">'+(ready?'取消准备':'准备')+'</button>')+'</div></section>';
  }
  function claims(items=[]){
    $('requests').hidden=!items.length;
    $('requests').innerHTML=items.map(x=>'<div><strong>「'+x.name+'」申请从同一网络的新浏览器回座</strong>'+
      '<span>请核实本人后再同意</span><button class="minor" data-no="'+x.id+'">拒绝</button>'+
      '<button class="minor" data-yes="'+x.id+'">同意回座</button></div>').join('');
  }
  $('requests').onclick=e=>{
    const {yes,no}=e.target.dataset;
    if(yes||no)send('reviewClaim',{id:yes||no,approve:!!yes});
  };
  let needFull=false,shortPollUntil=0;
  function cursor(){
    return !needFull&&room?.game?{seenMatch:room.match,after:room.game.eventCount}:{};
  }
  function applyState(next) {
    if(next.same||room&&next.rev<=room.rev){
      if(game?.phase==='round'&&next.nextIn!=null){room.nextIn=next.nextIn;roundClock()}
      return;
    }
    const g=next.game;
    if(g?.eventFrom!=null){
      const old=room?.game,overlap=old?.eventCount-g.eventFrom;
      if(!old||room.match!==next.match||overlap<0||overlap>g.events.length){
        needFull=true;return;
      }
      g.events=old.events.concat(g.events.slice(overlap)).slice(-120);
    }
    needFull=false;
    const prev=room;
    room=next;mySeat=room.self;claims(room.claims);
    if(!next.game) {
      if(game&&modal.open)closeDialog();
      game=null;effects.reset();lastIds.clear();
      lobby();sharing.refresh();return;
    }
    const fresh=!game||prev?.match!==room.match;
    const toggled=!fresh&&prev.players[mySeat]?.auto!==room.players[mySeat]?.auto;
    const changed=fresh||game.eventCount!==next.game.eventCount||game.phase!==next.game.phase;
    if(fresh) {
      effects.reset(prev?0:next.game.eventCount);
      lastIds.clear();
      layout('play');tableSeats(next.players.length);
    }
    game=Object.assign(Object.create(Table.prototype),next.game).bindPlayers();
    const ended=['over','round'].includes(game.phase);
    if(changed) {
      if(modal.open&&(fresh||modal.dataset.required==='true'||prev?.game?.round!==game.round||ended))closeDialog();
      update();
      if(fresh&&room.spinIn>0)wheel.start(room.spinIn);
    } else {
      if(game.phase==='round')roundClock();
      render();
      if(toggled&&!(modal.open&&modal.classList.contains('oracle'))){
        if(modal.open&&modal.dataset.required==='true')closeDialog();
        deferred=false;
        if(!managed())schedule();
      }
      if(ended&&(prev.host!==room.host||toggled&&modal.open&&modal.classList.contains('settlement')))review();
    }
  }
  async function send(op,extra={}) {
    const sync=op==='sync';
    if(auth?.spectating&&!sync)return;
    if(sync&&asleep)return;
    if(waiting)return;
    if(!sync)waiting=true;
    const id=++epoch;
    clearTimeout(poll);
    const wait=sync&&!!room&&!needFull&&extra.rev!==null&&Date.now()>=shortPollUntil;
    const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),wait?18000:6000);
    lastPoll?.abort();lastPoll=sync?abort:null;
    let soon=false,subscribed=false;
    try {
      const payload=auth?.spectating?{op:'watch',code:auth.code,rev:room?.rev,...extra}:{op,...auth,rev:room?.rev,...extra};
      if(auth&&payload.rev!=null)Object.assign(payload,cursor());
      if(needFull)payload.rev=null;
      if(wait)payload.wait=true;
      const result=await fetch('./api',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload),signal:abort.signal});
      const next=await result.json();
      if(id!==epoch)return;
      if(!result.ok) {
        if(op==='join'&&next.canWatch){toast('');offerWatch(extra.code);return}
        if(auth?.spectating&&result.status===409){
          leaveWatch('对局已结束，房间有空位时可加入');return;
        }
        if(auth&&(result.status===410||result.status===404||sync&&result.status===403)){
          const code=auth.code;
          reset();
          if(result.status===403)$('code').value=code;
        }
        if(result.status===429||result.status>=500){
          shortPollUntil=Date.now()+30000;
          lost=true;
        }else soon=true;
        toast(next.error);return;
      }
      subscribed=wait&&result.headers.get('X-Enren-Wait')==='1';
      if(next.left){reset();return}
      if(next.waiting){
        if(next.claim){
          auth={claim:next.claim,code:next.code};store('seat',auth);
          store('name',extra.name);
        }
        if(!$('cancelClaim')){
          hall.innerHTML='<section class="panel waiting"><h2>等待房主确认回座</h2>'+
            '<p>房间 '+auth.code+' 内的同名玩家已离线。请告诉房主是你本人在换浏览器。申请 90 秒内有效。</p>'+
            '<button class="minor" id="cancelClaim" data-net="cancelClaim">取消申请</button></section>';
        }
        lost=false;toast('');return;
      }
      if(next.spectating&&!auth){
        const name=$('nickname')?.value.trim();
        if(name)store('name',name);
        auth={code:next.code,spectating:true};
        store('watch',auth.code);
        history.replaceState(null,'',location.pathname+'?room='+auth.code);
      }
      if(next.token) {
        store('watch',null);
        auth={code:next.code,token:next.token};delete next.token;
        store('seat',auth);store('recent',auth.code);store('name',next.players[next.self].name);
        history.replaceState(null,'',location.pathname+'?room='+auth.code);
      }
      if(lost||!sync)toast('');
      lost=false;
      applyState(next);
    } catch(err) {
      if(id!==epoch)return;
      if(err instanceof TypeError||err.name==='AbortError'||err instanceof SyntaxError) {
        if(wait)shortPollUntil=Date.now()+30000;
        lost=true;
        toast(auth?'连接中断，正在重连…':'连接失败，请稍后重试',!!auth);
      } else throw err;
    } finally {
      clearTimeout(timeout);
      if(id===epoch) {
        waiting=false;
        if(lastPoll===abort)lastPoll=null;
        // 只有服务器确认支持等待才立即订阅下一次，防止旧版服务器空转。
        const subscribe=subscribed||(!wait&&room&&!lost&&Date.now()>=shortPollUntil);
        const delay=lost?1500:soon||needFull?40:subscribe?10:game?420:850;
        if(auth&&!asleep)poll=setTimeout(()=>send('sync'),delay);
      }
    }
  }
  function kickButton(i){
    if(!room||room.spectating||room.host!==mySeat||i===mySeat||room.players[i].bot)return '';
    const p=room.players[i];
    return '<button class="kick" data-action="kick:'+p.id+'" aria-label="踢出'+p.name+'">踢出</button>';
  }
  let removal;
  function confirmKick(id){
    const target=room?.players.find(x=>x.id===id);
    if(!target||room.spectating||room.host!==mySeat||target.bot||target===room.players[mySeat])return;
    removal={id,match:room.match,playing:!!game};
    const note=!game?'该玩家会回到大厅，空位可供其他人加入。':game.phase==='over'?
      '该玩家会回到大厅，本局成绩保留。':'电脑将接手该座位，保留现有手牌和得分。';
    openDialog('踢出「'+target.name+'」？','<p>'+note+'</p><div class="footer">'+
      action('close','取消','minor')+action('kickNow','确认踢出','secondary removeNow')+'</div>',false,'removeSeat');
  }
  function kick(){
    closeDialog();
    send('kick',removal);
    removal=null;
  }
  function confirmExit() {
    if(room.spectating)return leaveWatch();
    openDialog('离开房间？','<p>离开后将放弃这个座位，未结束的对局由电脑接手。切到后台或用原浏览器重新打开都能保留座位。</p><div class="footer">'+
      action('close','留下','minor')+action('exit','离开房间')+'</div>');
  }
  async function copy(link) {
    const value=link?location.origin+location.pathname+'?room='+room.code:room.code;
    try {await navigator.clipboard.writeText(value);toast(link?'已复制邀请链接':'已复制房间码')}
    catch {openDialog('请复制'+(link?'邀请链接':'房间码'),'<input id="share" readonly>');$('share').value=value;$('share').select()}
  }
  function init() {
    $('home').onclick=()=>openDialog('结束练习？','<p>离开后，本局练习记录会清空。</p><div class="footer">'+action('close','继续练习','minor')+action('exit','回大厅')+'</div>');
    hall.onclick=e=>{
      const btn=e.target.closest('[data-net]');
      if(!btn||btn.disabled)return;
      const op=btn.dataset.net;
      if(op==='teach')lesson();
      else if(op==='practice'){tableSeats(3);layout('local');newGame()}
      else if(op==='create'||op==='join'||op==='watch')enter(op);
      else if(op==='copy'||op==='invite')copy(op==='invite');
      else if(op==='ready')send(op,{ready:!room.players[mySeat].ready});
      else if(op==='remove')send(op,{index:+btn.dataset.index});
      else send(op);
    };
    const pause=()=>{
      asleep=true;clearTimeout(poll);
      if(lastPoll){epoch++;lastPoll.abort();lastPoll=null}
    };
    const resume=()=>{
      if(document.hidden)return;
      asleep=false;
      if(!auth||waiting)return;
      clearTimeout(poll);
      poll=setTimeout(()=>send('sync',{rev:null}),40);
    };
    document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
    window.addEventListener('pagehide',pause);
    window.addEventListener('pageshow',e=>{if(e.persisted)resume()});
    window.addEventListener('offline',()=>{
      if(!auth)return;
      lost=true;lastPoll?.abort();toast('连接中断，正在重连…',true);
    });
    window.addEventListener('online',resume);
    const saved=store('seat'),recent=store('recent'),watch=store('watch');
    const previous=saved?.token&&(!invite()||invite()===saved.code)?saved:
      watch&&invite()===watch?{code:watch,spectating:true}:
      recent&&(!invite()||invite()===recent)?{code:recent}:null;
    if(previous) {
      auth=previous;layout('lobby');
      hall.innerHTML='<p>'+(auth.spectating?'正在恢复观战…':'正在找回座位…')+'</p><button class="minor" id="forget">回大厅</button>';
      $('forget').onclick=reset;
      send('sync');
    } else {
      home();
      if(!invite()&&store('updates')!==newsEdition)updates();
    }
  }
  return {init,send,confirmExit,kickButton,confirmKick,kick,exit:()=>auth?.spectating?leaveWatch():auth?send('leave'):reset()};
})();
if(webMode)network.init();
