'use strict';
// 出牌提示使用服务端记录的原始目标，即使牌已经移走，也能还原这一步。
const signals=(()=>{
  const layer=document.getElementById('signal');
  const ink={
    freeze:['#87e5ff','M16 2V30M4 9L28 23M4 23L28 9M12 5L16 9L20 5M12 27L16 23L20 27M5 14L10 13L9 8M23 24L22 19L27 18M5 18L10 19L9 24M23 8L22 13L27 14'],
    triple:['#ffb068','M5 21L2 8L12 5M9 25L7 6L18 4L19 7M13 10L26 8L29 26L16 28ZM19 15Q24 12 23 17L21 18Q27 18 24 22Q22 24 20 22'],
    steal:['#e1b4ff','M12 8V4H27V22H23M5 12L18 9L22 26L9 29ZM9 20L17 18M13 15L9 20L15 23'],
    swap:['#aeceff','M4 10H27L21 4M28 22H5L11 28M21 16L27 10M11 16L5 22'],
    give:['#83edb8','M4 12H28V17H4ZM6 17V28H26V17M16 12V28M16 12C0 12 8 -6 16 12C24 -6 32 12 16 12'],
    drop:['#ffa28d','M7 10L9 28H23L25 10M4 8H28M12 8V4H20V8M13 15L19 22M19 15L13 22'],
    minus:['#ff9084','M10 16H22M29 16A13 13 0 1 1 3 16A13 13 0 1 1 29 16Z'],
    half:['#e6b6ff','M4 16H28M14 7A2 2 0 1 1 18 7A2 2 0 1 1 14 7M14 25A2 2 0 1 1 18 25A2 2 0 1 1 14 25']
  };
  const icon=action=>'<svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+ink[action][1]+'"/></svg>';
  const color=action=>ink[action]?.[0];
  let timer,active=null;
  function clear(){
    clearTimeout(timer);active=null;
    if(layer.hidePopover&&layer.matches(':popover-open'))layer.hidePopover();
    layer.hidden=true;layer.replaceChildren();
  }
  function details(fx,seat,table,self){
    const who=i=>i===self?'你':table.names[i];
    const [a,b]=fx.targets;
    const mine=fx.targets.includes(self)&&seat!==self;
    const actor=who(seat),target=who(a);
    const [first,second]=fx.cards;
    const title=fx.action==='minus'?'减分':fx.action==='half'?'除二':fx.name;
    const result={
      freeze:'立即停牌，锁定 '+score(table.people[a])+' 分',
      triple:'强制连翻 3 张，逐张结算',
      minus:'得分 '+fx.name+' 分',
      half:'主播点数 ÷2，向下取整',
      drop:'弃掉 '+first,
      give:'送出 '+first,
      steal:'拿走 '+first,
      swap:target+'的'+first+' ↔ '+who(b)+'的'+second
    }[fx.action];
    const route=fx.action==='swap'?actor+' 发起交换':actor+' → '+(seat===a?'自己':target);
    const badge=mine?'<em>目标是你</em>':'';
    return '<div class="castSeal">'+icon(fx.action)+'</div><div class="castText"><div><b>'+title+'</b>'+badge+
      '</div><strong>'+route+'</strong><small>'+result+'</small></div>';
  }
  function box(i){
    const node=document.getElementById('seat'+i);
    const r=node.getBoundingClientRect(),who=node.querySelector('.who').getBoundingClientRect();
    return {x:r.x+r.width/2,y:who.y+who.height/2,r};
  }
  function route(src,dst,curve,delay,back=false){
    const {x,y}=src,dx=dst.x-x,dy=dst.y-y;
    const mx=x+dx*.5-dy*curve,my=y+dy*.5+dx*curve;
    const d='M'+x+' '+y+' Q'+mx+' '+my+' '+dst.x+' '+dst.y;
    return '<g '+(back?'class="returning"':'')+' style="--lag:'+delay+'ms"><path d="'+d+'" class="track"/><path d="'+d+'" pathLength="1" class="pulse"/></g>';
  }
  function mark(p,kind) {
    const {r}=p,w=Math.min(r.width-5,kind==='source'?215:475),h=Math.min(r.height-2,200);
    const tag=kind==='target'?'<div class="hitFlare">'+Array.from({length:14},(_,i)=>
      '<i style="--a:'+i*360/14+'deg;--dist:'+(36+i*23%45)+'px"></i>').join('')+'</div>':'';
    return '<div class="seatMark '+kind+'" style="left:'+p.x+'px;top:'+(r.top+r.height*.5)+'px;width:'+w+'px;height:'+h+'px">'+tag+'</div>';
  }
  function draw(){
    if(!active)return;
    const {seat,fx,table,self,above}=active;
    const from=box(seat),to=fx.targets.map(box);
    const panel=document.getElementById('center').getBoundingClientRect();
    const mid=panel.x+panel.width/2;
    const y=above||document.getElementById('modal').open?68:Math.min(innerHeight-78,Math.max(70,panel.y+panel.height/2));
    let paths='';
    for(const p of to) {
      if(p.x===from.x&&p.y===from.y)continue;
      paths+=route(from,p,.24,0);
      if(fx.action==='steal')paths+=route(p,from,.24,295,true);
    }
    if(fx.action==='swap'){
      paths+=route(to[0],to[1],.27,260,true)+route(to[1],to[0],.27,260,true);
    }
    if(fx.action==='triple')paths+=route(from,to[0],.24,155)+route(from,to[0],.24,310);
    const lines='<svg class="signalPaths" aria-hidden="true">'+paths+'</svg>';
    const marks=(fx.targets.includes(seat)?'':mark(from,'source'))+to.map(p=>mark(p,'target')).join('');
    layer.innerHTML=lines+marks+'<div class="castNote" style="left:'+mid+'px;top:'+y+'px">'+details(fx,seat,table,self)+'</div>';
  }
  function show(fx,seat,table,self,above=false) {
    if(!ink[fx.action]||document.hidden)return;
    clear();active={seat,fx,table,self,above};
    layer.style.setProperty('--spell',color(fx.action));
    layer.className='signal-'+fx.action;
    layer.hidden=false;draw();
    if(layer.showPopover)layer.showPopover();
    timer=setTimeout(clear,fx.action==='swap'?2500:1950);
  }
  window.addEventListener('resize',draw);
  window.addEventListener('scroll',clear,{passive:true});
  document.addEventListener('visibilitychange',clear);
  return {show,clear,color,icon};
})();
