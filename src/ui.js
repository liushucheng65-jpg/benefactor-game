'use strict';
const $=id=>document.getElementById(id);
const modal=$('modal');
const dots=['#68dabb','#aac6f3','#fab497','#dac2ff','#e9df98','#97ecfa'];
const tags=['玩家','稳健流','激进流'];
const brief={
  chance:'抵消一次爆炸',freeze:'任一在场玩家立即锁分',triple:'任一在场玩家连翻 3 张',steal:'拿走对手的 1 张牌',
  swap:'交换两人各 1 张牌',drop:'弃掉场上 1 张牌',give:'送对手自己的 1 张牌',discover:'翻开两张，任选一张'
};
const states={bust:'爆炸',freeze:'已冻结',stop:'已停牌'};
const webMode=/^https?:$/.test(location.protocol);
let room=null, mySeat=0;
let game, timer, fast=false, deferred=false, lastIds=new Set();
function action(key,text,style='primary',disabled=false) {
  return '<button class="'+style+'" data-action="'+key+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
}
function marked(c) {
  return c.kind==='cast'&&game?.patrons.includes(c.value);
}
function cardLabel(c) {
  return describe(c)+(marked(c)?' · 恩人':'');
}
function tone(c,patrons) {
  if(c.kind==='cast') return c.value===13?'dai':patrons.includes(c.value)?'patron':'';
  if(c.kind==='half'||c.value<0) return 'bad';
  return c.kind==='chance'?'mod chance':'mod';
}
function face(c,patrons=game?.patrons||[]) {
  if(brief[c.kind] && c.kind!=='chance'){
    return '<div class="card function"><b>'+c.name+'</b><span>功能牌</span></div>';
  }
  const main=c.kind==='cast'?c.value:c.kind==='chance'?'救场':c.name;
  const sub=c.kind==='cast'||c.kind==='chance'?c.name:'算术牌';
  const note=c.kind==='cast'?(c.value===13?'同名免爆':patrons.includes(c.value)?'恩人':''):'';
  if(c.kind==='cast'&&window.gameMedia?.faces?.[c.value]){
    const badge=c.value===13?'免爆':note;
    return '<div title="'+describe(c)+(note?' · '+note:'')+'" class="card art '+tone(c,patrons)+(lastIds.has(c.id)?'':' fresh')+'">'+
      '<img alt="" draggable="false" src="'+window.gameMedia.faces[c.value]+'"><b>'+main+'</b><span>'+sub+'</span>'+
      (note?'<em aria-label="'+note+'">'+badge+'</em>':'')+'</div>';
  }
  return '<div title="'+describe(c)+'" class="card '+tone(c,patrons)+(lastIds.has(c.id)?'':' fresh')+'"><b>'+main+'</b><span>'+sub+'</span>'+(note?'<em>'+note+'</em>':'')+'</div>';
}
function moveSeat() {
  return game.turn;
}
function managed() {return !!room?.players[mySeat]?.auto}
function autoButton(){
  if(!room||room.spectating||game.phase==='over')return '';
  return '<button class="autoToggle" data-action="autoplay" aria-pressed="'+managed()+'">'+
    (managed()?'自己玩':'AI 托管')+'</button>';
}
function mustChoose() {return !managed()&&game.turn===mySeat && ['target','discover'].includes(game.phase)}
function human() {return !managed()&&game.phase==='turn' && game.turn===mySeat}
function playerName(p) {
  const ai=room?room.players[p.i].bot||room.players[p.i].away||room.players[p.i].auto:p.i!==mySeat;
  const icon=p.i===mySeat?'我':room?p.i+1:['我','麦','焰'][p.i];
  return '<span class="name"><span class="badge s'+p.i+'" style="background:'+dots[p.i]+'">'+icon+'</span><span class="nick">'+p.name+'</span>'+(ai?'<small class="ai">AI</small>':'')+'</span>';
}
const activeBonds=p=>p.state==='bust'?[]:bonds(p.row,game.patrons);
// 用上次写入的内容比较，避免读取 DOM 中已经序列化的长图片地址。
const rendered=new WeakMap();
function setContent(el,html){
  if(rendered.get(el)===html)return;
  el.innerHTML=html;
  rendered.set(el,html);
}
function seat(p,dirty) {
  const current=activeBonds(p);
  const active=live(p)&&moveSeat()===p.i;
  const text=!live(p)?states[p.state]:active?(game.phase==='draw'?'翻牌中':p.i!==mySeat?'思考中':'行动中'):'';
  const el=$('seat'+p.i);
  const style=(!live(p)?'dim ':active?'current ':'')+'seat';
  if(el.className!==style)el.className=style;
  if(!el.firstElementChild)el.innerHTML='<div class="who"></div><div role="button" tabindex="0" class="row"></div>';
  setContent(el.firstElementChild,playerName(p)+'<span class="stat"><strong>'+score(p)+'</strong>分</span>'+
    '<span class="label count">'+distinct(p.row)+' 位主播</span>'+
    (current.length?'<span class="bonus" title="'+bondText(current)+'" aria-label="'+bondText(current)+'">+'+bonusTotal(current)+'</span>':'')+
    (text?'<span class="label '+(active?'playing':p.state==='bust'?'boom':'stopped')+'">'+text+'</span>':''));
  const row=el.lastElementChild;
  const key=[p.i,p.name,game.patrons,p.row.map(c=>c.id)].join('|');
  if(rendered.get(row)===key)return;
  row.dataset.action='inspect:'+p.i;
  row.setAttribute('aria-label','查看'+p.name+'的牌列');
  row.innerHTML=p.row.map(c=>face(c)).join('')||'<span class="empty">暂无牌</span>';
  rendered.set(row,key);
  dirty.push(row);
}
function fit(lines=document.querySelectorAll('.row')) {
  // 先统一读取尺寸，再批量写回重叠距离，避免每行触发一次布局。
  const shifts=[];
  for(const line of lines) {
    const one=line.querySelector('.card');
    if(!one)continue;
    const n=line.children.length;
    const w=one.offsetWidth;
    const shift=Math.min(8,Math.floor((line.clientWidth-6-n*w)/Math.max(1,n-1)));
    shifts.push([line,shift]);
  }
  for(const [line,shift] of shifts)line.style.setProperty('--shift',shift+'px');
}
function center() {
  const sound='<i class="sound"><b></b><b></b><b></b><b></b><b></b></i>';
  const last=game.last;
  const key=[last?.card.id,last?.seat,game.names[last?.seat],game.deck.length,game.patrons,human(),room?.spectating].join('|');
  if(rendered.get($('center'))===key)return;
  rendered.set($('center'),key);
  const deckAction=room?.spectating?'disabled aria-label="混合牌堆余量"':
    'data-action="single" aria-label="从混合牌堆翻牌" '+(human()?'':'disabled');
  const draw='<button class="deck" '+deckAction+'>'+
    '<span class="deckText"><small>混合牌堆</small><b>余 '+game.deck.length+' 张</b><small>'+(human()?'点击翻牌':'共 '+game.deckSize+' 张')+'</small></span>'+
    '<span class="back">'+sound+'</span></button>';
  const shown=last?face(last.card):'<div class="slot">?</div>';
  const info=last?'<small>上一张 · '+game.names[last.seat]+'</small><b>'+describe(last.card)+'</b><small>'+
    (brief[last.card.kind]||last.card.desc||(last.card.value===13?'同名免爆':marked(last.card)?'异灵术的恩人':'主播牌'))+'</small>':
    '<small>本轮开局</small><b>正在发牌</b><small>从先手依次翻一张</small>';
  $('center').innerHTML=draw+'<span class="divider"></span><div class="revealed">'+shown+'<div class="deckText">'+info+'</div></div>';
}
const drawIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 19H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2"/><rect x="8" y="7" width="13" height="15" rx="2"/><path d="m14.5 11 2.5 3.5-2.5 3.5-2.5-3.5z"/></svg>';
const lockIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/></svg>';
function bar(roster) {
  const p=game.people[mySeat];
  const playing=human();
  const finished=['round','over'].includes(game.phase);
  let title=playing?'轮到你了':finished?'本轮已结束':game.phase==='draw'?game.names[moveSeat()]+'正在翻牌':game.names[game.turn]+'正在选择';
  let sub=playing?'继续翻一张，或者停牌锁定本轮分数。':game.events.at(-1).text;
  if(playing&&p.row.some(c=>c.kind==='chance'))sub='已持有第二次机会，遇到爆炸会自动救场。';
  else if(playing&&p.row.some(c=>c.kind==='cast'&&c.value===13))sub='留意恩人牌 '+game.patrons.join('、')+'。再翻到异灵术不会爆炸。';
  else if(playing&&p.row.some(marked))sub='你已有恩人牌，遇到异灵术（13）会触发爆炸。';
  if(playing&&distinct(p.row)===6)sub='还差一位不同主播就能凑七，额外拿 15 分。';
  if(playing){
    const earned=activeBonds(p);
    if(earned.length)sub='已含羁绊 '+bonusTotal(earned)+' 分，点牌列查看明细。';
    const missing=game.patrons.filter(v=>!p.row.some(c=>c.kind==='cast'&&c.value===v));
    if(missing.length===1)sub='再得'+CAST[missing[0]]+'，恩人齐聚 +10。';
    if(!missing.length)sub='恩人齐聚 +10，已计入本轮分数。';
  }
  if(game.phase==='draw' && game.tasks[0].source==='deal')title='正在发起始牌';
  if(mustChoose())title='请处理'+(game.pending?.name||'发现');
  if(room?.spectating)title='观战中 · '+(game.phase==='over'?'全局结束':title);
  else if(managed()&&!finished){
    title='AI 托管中';
    sub='已保留你的座位，点「自己玩」随时接管。';
  }else if(!live(p)&&!finished)title='你已'+(p.state==='bust'?'爆炸':'锁分')+' · 正在观战';
  if(game.phase==='round')sub='<span class="nextIn">'+countText()+'</span>';
  const buttons=finished?action('review','本轮结算'):room?.spectating||managed()?action('ledger','得分记录','secondary'):
    mustChoose()?action('resume','继续选牌'):action('single',drawIcon+'翻一张','primary',!playing)+action('stop',lockIcon+'停牌 · '+score(p)+' 分','secondary',!playing);
  setContent($('quickPatrons'),'本局恩人'+roster);
  setContent($('turnText'),'<b>'+title+'</b><p>'+sub+'</p>');
  setContent($('turnActions'),buttons);
}
function render() {
  setContent($('round'),'第 '+game.round+' 轮 <span>'+(room?'房间 '+room.code+' · ':'')+'目标 '+GOAL+' 分</span>'+autoButton());
  const roster=game.patrons.map(v=>'<span><b>'+v+'</b> '+CAST[v]+'</span>').join('');
  setContent($('patrons'),roster);
  const dirty=[]; // 只重新测量手牌有变化的座位。
  for(const p of game.people)seat(p,dirty);
  center();
  bar(roster);
  const totals=game.totals();
  setContent($('played'),'已结算 '+game.history.length+' 轮');
  setContent($('totals'),game.people.slice().sort((a,b)=>totals[b.i]-totals[a.i]).map(p=>
    '<div class="scores '+(p.i===mySeat?'you':'')+'">'+playerName(p)+'<small>'+(room?(room.players[p.i].auto?'AI 托管':room.players[p.i].away?'托管':p.i===room.host?'房主':''):tags[p.i])+'</small><b>'+totals[p.i]+'</b>'+(room?network.kickButton(p.i):'')+'</div>').join(''));
  const top=game.bestRounds();
  setContent($('peak'),'<span>单轮最高</span>'+(top.length?
    '<b>'+game.names[top[0].seat]+(top.length>1?'等':'')+' · '+top[0].points+' 分</b>':'<small>等待首轮结算</small>'));
  renderLog();
  lastIds=new Set(game.people.flatMap(p=>p.row.map(c=>c.id)));
  if(dirty.length)fit(dirty);
}
let logCount=0,logTail;
function renderLog(){
  const log=$('log'),events=game.events,count=game.eventCount??events.length;
  const delta=count-logCount;
  // 仅当上一条仍在同一事件序列中时追加。重连、跨局或缺失时用快照重建。
  const append=!!logTail&&delta>=0&&delta<120&&events.at(-1-delta)===logTail;
  if(append&&!delta)return;
  const additions=events.slice(append?-delta:-120).reverse().map(e=>{
    const aid=e.fx?.kind==='aid',mine=aid&&e.fx.targets.includes(mySeat)&&e.seat!==mySeat;
    const badge=aid?'<span class="logAid" style="color:'+signals.color(e.fx.action)+'">'+(mine?'目标是你':e.fx.name)+'</span>':'';
    return '<div class="logline '+(e.seat<0?'notice':'')+'" style="--dot:'+(dots[e.seat]||'#ffce79')+'"><div>'+badge+e.text+'</div></div>';
  }).join('');
  if(append){
    const anchor=log.scrollTop>0?log.firstElementChild:null;
    const top=anchor?.getBoundingClientRect().top;
    log.insertAdjacentHTML('afterbegin',additions);
    while(log.childElementCount>120)log.lastElementChild.remove();
    if(anchor)log.scrollTop+=anchor.getBoundingClientRect().top-top;
  }else{
    log.innerHTML=additions;
    log.scrollTop=0;
  }
  logCount=count;
  logTail=events.at(-1);
}
function openDialog(title,body,required=false,type='') {
  clearTimeout(timer);
  modal.className=type;
  modal.dataset.required=String(required);
  modal.innerHTML='<div class="titlebar"><h2 id="title">'+title+'</h2>'+
    (required?'':action('close','×','close'))+'</div>'+body;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
function closeDialog() {
  if(modal.classList.contains('tutorial'))effects.endSample();
  if(modal.classList.contains('oracle'))wheel.stop();
  modal.close();modal.replaceChildren();
}
function inspect(i) {
  const p=game.people[i];
  const current=activeBonds(p);
  const checklist=BONDS.map(b=>'<li class="'+(current.includes(b)?'earned':'')+'"><b>'+b.name+'</b><span>'+
    (b.id==='patrons'?'本局恩人 · '+game.patrons.map(v=>CAST[v]).join('、'):b.pair?b.pair.map(v=>CAST[v]+' '+v).join(' ＋ '):'至少 7 位不同主播')+'</span><strong>'+
    (current.includes(b)?'✓ ':'')+'+'+b.bonus+'</strong></li>').join('');
  const summary=actors(p.row).reduce((v,c)=>v+c.value,0);
  openDialog(p.name+'的牌列','<p>不同主播 '+distinct(p.row)+' 位，主播合计 '+summary+' 分，本轮'+(live(p)?'暂计':'记')+' '+score(p)+' 分。</p>'+
    '<div class="choice">'+(p.row.map(c=>'<span class="pick">'+cardLabel(c)+'</span>').join('')||'暂无牌')+'</div>'+
    '<h3>羁绊加分　+'+bonusTotal(current)+'</h3><ul class="bondList">'+checklist+'</ul>'+
    '<p class="hint">先乘除再加减，最低 0 分，最后加羁绊分。锁分时条件仍满足才算，每种一次，爆炸归零。异灵术凑七只占一位。</p>');
}
function choiceName(key) {
  const {p,c}=game.ref(key);
  return p.name+(c?'的'+cardLabel(c):'');
}
function aidMenu(chosen=[]) {
  const c=game.pending;
  const choices=game.targets(c);
  // 交换时，两张牌的点击顺序不影响结算。
  const variants=c.kind==='swap'?[...choices,...choices.map(x=>x.slice().reverse())]:choices;
  const filtered=variants.filter(v=>chosen.every((k,i)=>v[i]===k));
  const keys=[...new Set(filtered.map(v=>v[chosen.length]).filter(Boolean))];
  const ready=keys.length===0;
  const foot='<p class="hint">你已翻到这张牌，选择完成后立即生效。</p>';
  let content='<p>'+c.desc+'</p>';
  if(chosen.length)content+='<h3>已选　'+chosen.map(choiceName).join('　↔　')+'</h3>';
  if(!ready) {
    const canSelf=keys.includes('p'+mySeat);
    const soloDrop=c.kind==='drop'&&game.people.filter(live).length===1;
    const instruction=keys[0][0]==='p'?(canSelf?'选择玩家，可以选自己':'请选择一名对手'):soloDrop?'只剩你在场，请弃掉自己的一张牌':chosen.length?'再选另一人的一张牌':'请选择一张牌';
    content+='<h3>'+instruction+'</h3>';
    for(const p of game.people){
      const list=keys.filter(key=>game.ref(key).p===p);
      if(!list.length)continue;
      content+='<div class="choice">'+(list[0][0]==='c'?'<b>'+p.name+'</b>':'')+
        list.map(key=>{
          const item=game.ref(key);
          return action('target:'+key,item.c?cardLabel(item.c):(item.p.i===mySeat?'自己':item.p.name)+' · '+score(item.p)+' 分','pick');
        }).join('')+'</div>';
    }
  } else {
    const effects=chosen.map(key=>game.ref(key));
    const [a,b]=effects;
    const warn=(p,card,out)=>{
      const row=p.row.filter(x=>x!==out);
      const why=clash(row,card,game.patrons);
      if(why) content+='<p class="hint">'+p.name+'将触发'+why+'，'+(row.some(x=>x.kind==='chance')?'消耗一次机会。':'本轮爆炸！')+'</p>';
    };
    if(c.kind==='swap') {warn(a.p,b.c,a.c);warn(b.p,a.c,b.c)}
    if(c.kind==='steal')warn(game.people[mySeat],a.c);
    if(c.kind==='give')warn(b.p,a.c);
  }
  content+=foot+'<div class="footer">'+autoButton()+(chosen.length?action('undo','上一步','minor'):action('pause','查看牌桌','minor'))+
    (ready?action('confirm','确认使用'):'')+'</div>';
  targeting={chosen,move:{kind:'aid',args:choices.find(v=>chosen.length===v.length&&chosen.every(x=>v.includes(x)))}};
  openDialog('翻到「'+c.name+'」',content,true);
}
let targeting;
function discovery() {
  openDialog('发现 · 留下哪一张？','<p>任选一张，照常执行其效果。另一张弃掉。</p><div class="choice">'+game.options.map((c,i)=>
    action('pick:'+i,cardLabel(c)+(clash(game.people[mySeat].row,c,game.patrons)?' · 有冲突':''),'secondary')).join('')+'</div><div class="footer">'+autoButton()+action('pause','查看牌桌','minor')+'</div>',true);
}
let countTimer,deadline=0;
function countText(){
  const seconds=Math.max(0,Math.ceil((deadline-performance.now())/1000));
  return seconds?seconds+' 秒后自动开下一轮':'正在开下一轮…';
}
function roundClock(){
  clearTimeout(countTimer);
  if(game.phase!=='round')return;
  const current=game,number=game.round;
  deadline=performance.now()+(room?room.nextIn:(fast?1400:5000));
  function count(){
    if(current!==game||number!==game.round||game.phase!=='round')return;
    const text=countText();
    document.querySelectorAll('.nextIn').forEach(el=>{if(el.textContent!==text)el.textContent=text});
    const remaining=deadline-performance.now();
    if(remaining>0)countTimer=setTimeout(count,remaining%1000+1);
    else if(!room){
      if(modal.open&&modal.classList.contains('settlement'))closeDialog();
      game.begin();update();
    }
  }
  count();
}
function review(historyOnly=false) {
  const over=game.phase==='over';
  const totals=game.totals();
  const names=game.names.filter((n,i)=>totals[i]===Math.max(...totals));
  const title=historyOnly?'本局得分记录':over?'第 '+game.round+' 轮 · 全局结束':'第 '+game.round+' 轮结算';
  const head=historyOnly?'<p>只统计已结算的轮次，达到 200 分的轮末决胜。</p>':over?'<p class="reward">'+names.join('、')+(names.length>1?'并列第一':'获胜')+'</p>':
    '<p>下一轮由'+game.names[game.round%game.names.length]+'先手。余 '+game.deck.length+' 张，抽完才洗回弃牌。</p>';
  const line=(label,list,tag='td')=>'<tr><'+tag+'>'+label+'</'+tag+'>'+list.map(x=>'<'+tag+' class="'+(tag==='td'&&x===Math.max(...list)?'wins':'')+'">'+x+'</'+tag+'>').join('')+'</tr>';
  const highs=game.bestRounds();
  const peak=highs.length?'<p class="hint">本局单轮最高　<b>'+highs[0].points+' 分</b><br>'+
    highs.map(h=>game.names[h.seat]+' · 第 '+h.round+' 轮').join('　')+'</p>':'';
  const board=peak+'<div class="scrollTable"><table>'+line('轮次',game.names,'th')+line('总分',totals)+
    game.history.map((h,i)=>line(i+1,h)).reverse().join('')+'</table></div>';
  const next=!over?'<strong class="nextIn">'+countText()+'</strong>':!room?action('new','再玩一局'):
    room.spectating?action('exit','退出观战'):mySeat===room.host?action('lobby','返回房间'):'<small>等待房主返回房间</small>';
  openDialog(title,head+board+'<div class="footer">'+action('close','查看牌桌','minor')+
    (historyOnly?'':autoButton()+next)+'</div>',false,historyOnly?'':'settlement');
}
function schedule() {
  clearTimeout(timer);
  if(!game||modal.open||human())return;
  if(mustChoose()) {
    if(!deferred) {
      if(game.phase==='discover') discovery();
      else aidMenu();
    }
    return;
  }
  if(room||['round','over'].includes(game.phase))return;
  const automatic=game.phase==='draw';
  timer=setTimeout(()=>{
    if(modal.open)return;
    if(game.phase==='draw')game.draw();
    else game.play(decide(game));
    update();
  },fast?80:automatic?(game.tasks[0].source==='deal'?285:420):710);
}
function update() {
  deferred=false;
  roundClock();
  render();
  if(['round','over'].includes(game.phase)) review();
  else schedule();
  effects.read(game);
}
function play(move) {
  if(room)return network.send('move',{move});
  if(modal.open)closeDialog();
  game.play(move);
  update();
}
function newGame() {
  if(room)return;
  clearTimeout(timer);lastIds.clear();
  if(modal.open)closeDialog();
  effects.reset();
  game=new Table();
  update();
  wheel.start(fast?3000:SPIN_MS);
}
function dismiss() {
  if(modal.classList.contains('oracle'))return wheel.finish();
  if(modal.dataset.required==='true')return;
  closeDialog();
  schedule();
}
modal.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
modal.addEventListener('click',e=>{
  if(e.target!==modal)return;
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();
});
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-action]');
  if(!btn||btn.disabled)return;
  const [cmd,val]=btn.dataset.action.split(':');
  if(modal.open&&!modal.contains(btn))return;
  switch(cmd) {
    case 'skipSpin':wheel.finish();break;
    case 'lesson':lesson(+val);break;
    case 'stop':case 'single':if(human())play({kind:cmd});break;
    case 'inspect':inspect(+val);break;
    case 'pause':deferred=true;closeDialog();break;
    case 'resume':deferred=false;schedule();break;
    case 'ledger':review(true);break;
    case 'target':aidMenu([...targeting.chosen,val]);break;
    case 'undo':aidMenu(targeting.chosen.slice(0,-1));break;
    case 'confirm':play(targeting.move);break;
    case 'pick':play({kind:'pick',index:+val});break;
    case 'close':dismiss();break;
    case 'review':review();break;
    case 'new':newGame();break;
    case 'lobby':network.send('lobby');break;
    case 'autoplay':
      if(room&&!room.spectating)network.send('autoplay',{auto:!managed(),match:room.match});
      break;
    case 'kick':network.confirmKick(val);break;
    case 'kickNow':network.kick();break;
    case 'exit':network.exit();break;
  }
});
document.addEventListener('keydown',e=>{
  if(e.target.classList.contains('row')&&['Enter',' '].includes(e.key)){e.preventDefault();e.target.click()}
});
// 教程只用例牌，不调用实际对局的翻牌或结算。
function lesson(step=0) {
  effects.endSample();
  // 大厅教学使用明确标出的示例牌，局内教学直接使用本局名单。
  const roster=game?.patrons||[11,0,6],hit=roster[0];
  const intro=(game?'本局':'示例局')+'的三位恩人是'+roster.map(v=>CAST[v]+'（'+v+'）').join('、')+'。';
  const seven=[12,11,9,8,6,4,0];
  const trio=roster.every(v=>seven.includes(v));
  const total=trio?85:75;
  const examples=[
    [[13],'翻一张，还是停牌？','每局开始，尤格萨隆转盘从异灵术以外的 13 位主播中抽出 3 位恩人，整局不变。轮到你时可以翻牌争分，或停牌保分。','翻一张'],
    [[13,13],'两张 13，得到 26 分','通常同名就会爆炸，本轮归零。异灵术是例外，每张都得 13 分，凑七只算一位。'+intro,'翻到'+CAST[hit]],
    [[13,13,hit],'恩人相遇，本轮 0 分',CAST[hit]+'是这一局的恩人。异灵术遇到任一恩人，谁先到都会爆。集齐三位恩人并保留到锁分，可得「恩人齐聚」+10。','试试第二次机会'],
    [[8,'chance'],'有机会牌时再翻','假设你已有啦啦啦和第二次机会。再翻到啦啦啦会触发同名爆炸，看看机会牌怎么保护你。','再翻一张 8'],
    [[8],'救场成功，保住 8 分','自动弃掉第二次机会和刚收到的牌，原来的牌还在。恩人相遇也能这样救。再来一次就没有保护了。','再翻一张 8'],
    [[8,8],'同名爆炸，本轮 0 分','没有机会牌，第二张啦啦啦让你退出本轮。其他人继续翻，等大家都离场再结算。','试试凑七'],
    [seven,'炉山聚义，七位不同主播 +15','谭涛 0 分也算一位，还和啦啦啦组成大狗小狗（+8）。衣锦夜行和墨衣组成师徒（+2）。'+(trio?'还有恩人齐聚（+10）。':'')+'合计 '+total+' 分。锁分时保留的羁绊才算。','停牌锁定 '+total+' 分'],
    [seven,'你以 '+(140+total)+' 分获胜！','假设此前你有 140 分，本轮拿到 '+total+' 分，排在第一。全桌结算后有人达到 200 分，最高分获胜，同分并列。新一轮接着抽余牌，抽完再洗弃牌。','完成教程']
  ];
  if(step===examples.length){dismiss();return}
  const [cards,headline,copy,button]=examples[step];
  const pack=cards.map(v=>v==='chance'?{kind:v,name:'第二次机会'}:{kind:'cast',value:v,name:CAST[v]});
  openDialog('新手教程　'+(step+1)+' / '+examples.length,
    '<div class="example '+(cards.length>4?'many':'')+'">'+pack.map(c=>face(c,roster)).join('')+'</div><h3>'+headline+'</h3><p>'+copy+
    '</p><div class="footer">'+(step?action('lesson:0','重学','minor'):'')+action('lesson:'+(step+1),button)+'</div>',false,'tutorial');
  if(step===2)effects.sample({kind:'meeting',first:13,second:hit});
  if(step===4||step===5)effects.sample({kind:'repeat',first:8,second:8,saved:step===4});
  if(step===6)effects.sample({kind:'bond',ids:bonds(pack,roster).map(b=>b.id),values:cards});
  if(step===7)effects.sample({kind:'win'});
}
$('learn').onclick=()=>lesson();
$('help').onclick=()=>{
  openDialog('玩法与牌表','<iframe title="规则书"></iframe>',false,'book');
  modal.querySelector('iframe').srcdoc=BOOK;
};
$('reset').onclick=()=>room?network.confirmExit():openDialog('重新开局？','<p>本局得分和对局记录会清空，转盘会重新抽取三位恩人。</p><div class="footer">'+
  action('close','继续本局','minor')+action('new','重新开局')+'</div>');
$('speed').onclick=()=>{
  fast=!fast;
  $('speed').textContent=(fast?'快速':'1× 速度');
  schedule();
};
$('mixer').addEventListener('beforetoggle',e=>{
  // 单人练习打开声音设置时暂停电脑，联机牌桌仍由服务器推进。
  if(room||!game)return;
  if(e.newState==='open')clearTimeout(timer);
  else schedule();
});
window.addEventListener('resize',()=>fit());
if(!webMode)newGame();
