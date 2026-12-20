'use strict';
const $=id=>document.getElementById(id);
const modal=$('modal');
const dots=['#68dabb','#aac6f3','#fab497'];
const tags=['玩家','稳健','冒险'];
const brief={
  chance:'抵消一次爆炸',freeze:'让对手立即停牌',triple:'让对手连翻 3 张',steal:'拿走对手的 1 张牌',
  swap:'交换两人各 1 张牌',drop:'弃掉场上 1 张牌',give:'送对手自己的 1 张牌',discover:'第一张可二选一'
};
const states={bust:'爆炸',freeze:'已冻结',stop:'已停牌',seven:'凑七 +15'};
let game, timer, fast=false, lastIds=new Set();
function action(key,text,style='primary',disabled=false) {
  return '<button class="'+style+'" data-action="'+key+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
}
function tone(c) {
  if(c.kind==='cast') return c.value===13?'dai':PATRONS.includes(c.value)?'patron':'';
  if(c.kind==='half'||c.value<0) return 'bad';
  return c.kind==='chance'?'mod chance':'mod';
}
function face(c) {
  const main=c.kind==='cast'?c.value:c.kind==='chance'?'救场':c.name;
  const sub=c.kind==='cast'||c.kind==='chance'?c.name:'算术牌';
  const note=c.kind==='cast'?(c.value===13?'同名免爆':PATRONS.includes(c.value)?'恩人':''):'';
  return '<div title="'+describe(c)+'" class="card '+tone(c)+(lastIds.has(c.id)?'':' fresh')+'"><b>'+main+'</b><span>'+sub+'</span>'+(note?'<em>'+note+'</em>':'')+'</div>';
}
function moveSeat() {
  return game.phase==='draw'?game.tasks[0]:game.turn;
}
function human() {return game.phase==='turn' && game.turn===0}
function playerName(p) {
  return '<span class="name"><span class="badge s'+p.i+'">'+['我','麦','焰'][p.i]+'</span>'+p.name+(p.i?'<small class="ai">AI</small>':'')+'</span>';
}
function seat(p) {
  const active=live(p)&&moveSeat()===p.i;
  const text=!live(p)?states[p.state]:active?(game.phase==='draw'?'翻牌中':p.i?'思考中':'行动中'):'';
  const el=$('seat'+p.i);
  el.className=(!live(p)?'dim ':active?'current ':'')+'seat';
  el.innerHTML='<div class="who">'+playerName(p)+'<span class="stat"><strong>'+score(p)+'</strong>分</span>'+
    '<span class="label count">'+distinct(p.row)+' / 7 位</span>'+
    (text?'<span class="label '+(active?'playing':p.state==='bust'?'boom':'stopped')+'">'+text+'</span>':'')+'</div>'+
    '<div role="button" tabindex="0" aria-label="查看'+p.name+'的牌列" class="row" data-action="inspect:'+p.i+'">'+
    (p.row.map(face).join('')||'<span class="empty">暂无手牌</span>')+'</div>';
}
function fit() {
  for(const line of document.querySelectorAll('.row')) {
    const one=line.querySelector('.card');
    if(!one) continue;
    const n=line.children.length;
    const w=one.offsetWidth;
    const shift=Math.min(8,Math.floor((line.clientWidth-6-n*w)/Math.max(1,n-1)));
    line.style.setProperty('--shift',shift+'px');
  }
}
function market() {
  const sound='<i class="sound"><b></b><b></b><b></b><b></b><b></b></i>';
  const cards=game.market.map((c,slot)=>{
    if(!c)return '<div class="aid">辅助牌已用完</div>';
    const yes=game.targets(c).length>0;
    const theme=tone(c)==='bad'?'neg':c.kind==='cast'||['add','double','chance'].includes(c.kind)?'ok':'';
    return '<button class="aid '+theme+(yes?'':' unavailable')+'" data-action="aid:'+slot+'" '+(!human()||!yes?'disabled':'')+'>'+
      '<span class="top"><strong>'+c.name+'</strong><span>'+(yes?'加播 ↗':'无目标')+'</span></span><p>'+(brief[c.kind]||c.desc)+'</p></button>';
  }).join('');
  $('center').innerHTML='<div class="pile"><div class="back">'+sound+'</div><span>主播堆 · '+game.cast.length+'</span></div>'+
    '<div class="market"><h3>公共辅助牌<span>任选 1 张，再翻 2 张主播</span></h3><div class="belt">'+cards+'</div></div>';
}
function bar() {
  const p=game.people[0];
  const playing=human();
  const finished=['round','over'].includes(game.phase);
  let title=playing?'轮到你了':finished?'本轮已结束':game.phase==='draw'?NAMES[moveSeat()]+'正在翻牌':NAMES[game.turn]+'正在选择';
  let sub=playing?'点单翻拿一张，或点桌上的辅助牌加播。':game.events.at(-1).text;
  if(playing&&p.row.some(c=>c.kind==='chance'))sub='已持有第二次机会，遇到爆炸会自动救场。';
  else if(playing&&p.row.some(c=>c.kind==='cast'&&c.value===13))sub='留意恩人牌 10、7、2。再翻到戴佳伟不会爆炸。';
  else if(playing&&p.row.some(c=>c.kind==='cast'&&PATRONS.includes(c.value)))sub='你已有恩人牌，遇到戴佳伟（13）会触发爆炸。';
  if(playing&&distinct(p.row)===6)sub='还差一位不同主播就能凑七，额外拿 15 分。';
  if(!live(p)&&!finished)title='你已'+(p.state==='bust'?'爆炸':'锁分')+' · 正在观战';
  const buttons=finished?action('review','本轮结算'):
    action('single','单翻 1 张','primary',!playing)+action('stop','停牌 · '+score(p)+' 分','secondary',!playing);
  $('bar').innerHTML='<div class="msg"><i></i><div><b>'+title+'</b><p>'+sub+'</p></div></div><div class="buttons">'+buttons+'</div>';
}
function render() {
  $('round').innerHTML='第 '+game.round+' / 6 轮 <span class="pips">'+Array.from({length:6},(_,i)=>'<i class="'+(i<game.round?'on':'')+'"></i>').join('')+'</span>';
  game.people.forEach(seat);
  market();
  bar();
  const totals=game.totals();
  $('played').textContent='已结算 '+game.history.length+' 轮';
  $('totals').innerHTML=game.people.slice().sort((a,b)=>totals[b.i]-totals[a.i]).map(p=>
    '<div class="scores '+(p.i===0?'you':'')+'">'+playerName(p)+'<small>'+tags[p.i]+'</small><b>'+totals[p.i]+'</b></div>').join('');
  $('log').innerHTML=game.events.slice().reverse().map(e=>'<div class="logline '+(e.seat<0?'notice':'')+'" style="--dot:'+(dots[e.seat]||'#ffce79')+'">'+e.text+'</div>').join('');
  $('log').scrollTop=0;
  lastIds=new Set(game.people.flatMap(p=>p.row.map(c=>c.id)));
  fit();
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
function closeDialog() {modal.close();modal.replaceChildren()}
function inspect(i) {
  const p=game.people[i];
  const summary=actors(p.row).reduce((v,c)=>v+c.value,0);
  openDialog(p.name+'的牌列','<p>不同主播 '+distinct(p.row)+' 位，主播合计 '+summary+' 分，本轮'+(live(p)?'暂计':'记')+' '+score(p)+' 分。</p>'+
    '<div class="choice">'+(p.row.map(c=>'<span class="pick">'+describe(c)+'</span>').join('')||'暂无牌')+'</div>'+
    '<p class="hint">每张戴佳伟都计分，凑七只占一位。算术牌先乘除再加减，最低 0 分。凑七另加 15 分。</p>');
}
function choiceName(key) {
  const {p,c}=game.ref(key);
  return p.name+(c?'的'+describe(c):'');
}
function aidMenu(slot,chosen=[]) {
  const c=game.market[slot];
  const choices=game.targets(c);
  // 交换时，两张牌的点击顺序不影响结算。
  const variants=c.kind==='swap'?[...choices,...choices.map(x=>x.slice().reverse())]:choices;
  const filtered=variants.filter(v=>chosen.every((k,i)=>v[i]===k));
  const keys=[...new Set(filtered.map(v=>v[chosen.length]).filter(Boolean))];
  const ready=keys.length===0;
  const foot='<p class="hint">使用后，你还要连翻 2 张主播。离场即停。</p>';
  let content='<p>'+c.desc+'</p>';
  if(chosen.length)content+='<h3>已选　'+chosen.map(choiceName).join('　↔　')+'</h3>';
  if(!ready) {
    const instruction=keys[0][0]==='p'?'请选择一名对手':chosen.length?'再选另一人的一张牌':'请选择一张牌';
    content+='<h3>'+instruction+'</h3>';
    for(const p of game.people){
      const list=keys.filter(key=>game.ref(key).p===p);
      if(!list.length)continue;
      content+='<div class="choice">'+(list[0][0]==='c'?'<b>'+p.name+'</b>':'')+
        list.map(key=>{
          const item=game.ref(key);
          return action('target:'+key,item.c?describe(item.c):item.p.name,'pick');
        }).join('')+'</div>';
    }
  } else {
    const effects=chosen.map(key=>game.ref(key));
    const [a,b]=effects;
    const warn=(p,card,out)=>{
      const row=p.row.filter(x=>x!==out);
      const why=clash(row,card);
      if(why) content+='<p class="hint">'+p.name+'将触发'+why+'，'+(row.some(x=>x.kind==='chance')?'消耗一次机会。':'本轮爆炸！')+'</p>';
    };
    if(c.kind==='swap') {warn(a.p,b.c,a.c);warn(b.p,a.c,b.c)}
    if(c.kind==='steal')warn(game.people[0],a.c);
    if(c.kind==='give')warn(b.p,a.c);
  }
  content+=foot+'<div class="footer">'+(chosen.length?action('undo','上一步','minor'):action('close','取消','minor'))+
    (ready?action('confirm','确认加播'):'')+'</div>';
  targeting={slot,chosen,move:{kind:'aid',slot,args:choices.find(v=>chosen.length===v.length&&chosen.every(x=>v.includes(x)))}};
  openDialog('加播 · '+c.name,content);
}
let targeting;
function discovery() {
  openDialog('发现 · 留下哪一张？','<p>选择一张作为加播的第一张，另一张弃掉。仍在场就继续翻第二张。</p><div class="choice">'+game.options.map((c,i)=>
    action('pick:'+i,describe(c)+(clash(game.people[0].row,c)?' · 有冲突':''),'secondary')).join('')+'</div>',true);
}
function review() {
  const over=game.phase==='over';
  const totals=game.totals();
  const names=NAMES.filter((n,i)=>totals[i]===Math.max(...totals));
  const title=over?'六轮结束':'第 '+game.round+' 轮结算';
  const head=over?'<p class="reward">'+names.join('、')+(names.length>1?'并列第一':'获胜')+'</p>':
    '<p>下一轮由'+NAMES[game.round%3]+'先手，两堆牌重新洗匀。</p>';
  const line=(label,list,tag='td')=>'<tr><'+tag+'>'+label+'</'+tag+'>'+list.map(x=>'<'+tag+' class="'+(tag==='td'&&x===Math.max(...list)?'wins':'')+'">'+x+'</'+tag+'>').join('')+'</tr>';
  const board='<table>'+line('轮次',NAMES,'th')+game.history.map((h,i)=>line(i+1,h)).join('')+line('总分',totals)+'</table>';
  openDialog(title,head+board+'<div class="footer">'+action('close','查看牌桌','minor')+
    (over?action('new','再玩一局'):action('next','下一轮'))+'</div>');
}
function schedule() {
  clearTimeout(timer);
  if(modal.open||human())return;
  if(game.phase==='discover'&&game.turn===0) {discovery();return}
  if(['round','over'].includes(game.phase))return;
  const automatic=game.phase==='draw';
  timer=setTimeout(()=>{
    if(modal.open)return;
    if(game.phase==='draw')game.draw();
    else game.play(decide(game));
    update();
  },fast?100:automatic?510:900);
}
function update() {
  render();
  if(['round','over'].includes(game.phase)) review();
  else schedule();
}
function play(move) {
  if(modal.open)closeDialog();
  game.play(move);
  update();
}
function newGame() {
  clearTimeout(timer);lastIds.clear();
  if(modal.open)closeDialog();
  game=new Table();
  update();
}
function dismiss() {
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
    case 'stop':case 'single':if(human())play({kind:cmd});break;
    case 'inspect':inspect(+val);break;
    case 'aid':if(human())aidMenu(+val);break;
    case 'target':aidMenu(targeting.slot,[...targeting.chosen,val]);break;
    case 'undo':aidMenu(targeting.slot,targeting.chosen.slice(0,-1));break;
    case 'confirm':play(targeting.move);break;
    case 'pick':play({kind:'pick',index:+val});break;
    case 'close':dismiss();break;
    case 'review':review();break;
    case 'next':closeDialog();game.begin();update();break;
    case 'new':newGame();break;
  }
});
document.addEventListener('keydown',e=>{
  if(e.target.classList.contains('row')&&['Enter',' '].includes(e.key)){e.preventDefault();e.target.click()}
});
$('help').onclick=()=>{
  openDialog('玩法与牌表','<iframe title="规则书"></iframe>',false,'book');
  modal.querySelector('iframe').srcdoc=BOOK;
};
$('reset').onclick=()=>openDialog('重新开局？','<p>本局得分和对局记录会清空。</p><div class="footer">'+
  action('close','继续本局','minor')+action('new','重新开局')+'</div>');
$('speed').onclick=()=>{
  fast=!fast;
  $('speed').textContent=(fast?'快速':'1× 速度');
  schedule();
};
window.addEventListener('resize',fit);
newGame();
