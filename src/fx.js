'use strict';
const effects=(()=>{
  const layer=document.getElementById('fx'),{cue}=sound;
  let cursor=0,busy=false,end,queue=[];
  function hide() {
    if(layer.hidePopover&&layer.matches(':popover-open'))layer.hidePopover();
    layer.hidden=true;layer.replaceChildren();
  }
  function reset(index=0) {
    sound.stopClip();signals.clear();clearTimeout(end);busy=false;queue=[];cursor=index;hide();
  }
  function particles(win,saved) {
    const colors=win?['#fff2bf','#ffa955','#43edb2','#ffcf56','#f48473']:
      saved?['#aafff0','#37debd','#fff']:['#ffe8a4','#ffb132','#ff784b','#ffe3c1'];
    const n=win?88:38;
    let result='';
    for(let i=0;i<n;i++) {
      const angle=i*2.39996;
      const len=90+(i*37)%157;
      const x=win?(i*73%106)-3+'vw':Math.cos(angle)*len+'px';
      const y=win?'114vh':Math.sin(angle)*len+'px';
      result+='<i style="--x:'+x+';--y:'+y+';--tilt:'+i*29+'deg;--paint:'+colors[i%colors.length]+';--wait:'+(i*37%(win?670:110))+'ms;--span:'+(win?1400+i*17%760:520+i*13%370)+'ms"></i>';
    }
    return '<div class="sparks">'+result+'</div>';
  }
  function celebrate({ids,values,who,patrons},reduced){
    const awards=BONDS.filter(b=>ids.includes(b.id));
    const [main,...extra]=awards;
    if(!main)return 0;
    const seven=main.id==='seven';
    const cards=seven?values:main.pair||patrons||values;
    const caption=seven?'七位不同主播':cards.map(v=>CAST[v]).join(' × ');
    const fan=cards.map((v,i)=>{
      const offset=i-(cards.length-1)/2;
      return '<i style="--i:'+i+';--a:'+offset*(seven?12:19)+'deg;--dx:'+offset*(seven?67:98)+'%;--dy:'+offset*offset*4+'%"><b>'+v+'</b><span>'+CAST[v]+'</span></i>';
    }).join('');
    layer.className='bond '+main.id;
    layer.style.setProperty('--impact',seven?'.54s':'.24s');
    layer.innerHTML=(seven&&!reduced?'<div class="sunburst"></div><div class="ring"></div>'+particles(false,false):'')+
      '<div class="award"><div class="bondHand">'+fan+'</div>'+
      '<span>'+who+' · '+caption+'</span><div class="bondTitle"><strong>'+main.name+'</strong><b>+'+main.bonus+'</b></div>'+
      (extra.length?'<em>同时达成 '+bondText(extra)+'　共 +'+bonusTotal(awards)+'</em>':'')+'</div>';
    cue(seven?'seven':'bond');
    return seven?2280:1500;
  }
  function run() {
    if(busy||!queue.length)return;
    busy=true;
    const item=queue.shift();
    const {kind,first,second,saved,who}=item;
    const win=kind==='win',meet=kind==='meeting';
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const delay=reduced?0:meet?410:120;
    layer.className=kind+(saved?' saved':'');
    layer.style.setProperty('--impact',delay+'ms');
    layer.hidden=false;
    let duration=win?2900:delay+1230;
    if(kind==='bond') {
      duration=celebrate(item,reduced);
    } else if(win) {
      cue('win');
      layer.innerHTML=reduced?'':particles(true);
      const title=document.querySelector('#modal .reward');
      if(title)title.classList.add('champion');
    } else {
      if(meet)sound.meeting(saved,delay/1000);
      else cue(saved?'saved':'boom',delay/1000);
      const slam=meet&&window.gameMedia?.poses;
      if(slam){
        layer.classList.add('slamming');
        duration=delay+1570;
      }
      const cards=meet?'<div class="duel"><b>'+first+'</b><b>'+second+'</b></div>':'';
      const title=saved?'救场成功':meet?'恩人相遇！':'同名爆炸！';
      const subtitle=CAST[first]+' × '+CAST[second];
      const outcome=who+(saved?' · 消耗第二次机会':' · 本轮 0 分');
      const motion=slam?'<div class="slamActor"><i></i></div>':'';
      layer.innerHTML=motion+cards+'<div class="shock"><div class="ring"></div>'+particles(false,saved)+
        '<div class="impact"><span>'+subtitle+'</span><strong>'+title+'</strong><small>'+outcome+'</small></div></div>';
    }
    const pose=layer.querySelector('.slamActor i');
    if(pose)pose.style.backgroundImage='url("'+window.gameMedia.poses+'")';
    if(layer.showPopover)layer.showPopover();
    end=setTimeout(()=>{hide();busy=false;run()},duration);
  }
  function read(table) {
    const count=table.eventCount??table.events.length;
    const diff=count-cursor;
    cursor=count;
    if(diff<=0||document.hidden)return;
    // 网络重连不追播上一轮的声音，也不堆叠快速模式的一串翻牌声。
    const fresh=table.events.slice(-Math.min(diff,16)).filter(e=>e.round===table.round&&e.fx);
    if(fresh.some(e=>e.fx.kind==='start'))reset(count);
    const hasHit=fresh.some(e=>['win','meeting','repeat','bond'].includes(e.fx.kind));
    let offset=0;
    for(const {fx,seat} of fresh) {
      if(['win','meeting','repeat','bond'].includes(fx.kind)) {
        queue.push({...fx,who:table.names[seat]});continue;
      }
      if(fx.kind==='aid'){
        signals.show(fx,seat,table,mySeat,hasHit||busy);
        cue(fx.action,0,fx.targets.includes(mySeat)&&seat!==mySeat);
        offset=.34;
      } else if(!busy&&!hasHit) {
        if(fx.kind==='draw') {
          if(fx.source!=='pick')cue('draw');
          const type=fx.card==='add'&&fx.value>0?'plus':fx.card;
          if(['chance','plus','double'].includes(type))cue(type,.1);
          offset=.13;
        } else {
          cue(fx.kind,offset);
          offset+=.24;
        }
      }
    }
    if(!hasHit&&!busy&&table.turn===mySeat){
      if(table.phase==='turn')cue('turn',offset);
      if(['target','discover'].includes(table.phase))cue('choose',offset);
    }
    if(hasHit&&fresh.some(e=>e.fx.kind==='aid')&&!busy){
      busy=true;
      end=setTimeout(()=>{busy=false;run()},390);
    }else run();
  }
  function sample(fx) {
    if(busy){if(!document.querySelector('.tutorial[open]'))return;reset(cursor)}
    queue.push({...fx,who:'你'});run();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset(cursor)});
  return {reset,read,sample,endSample:()=>reset(cursor)};
})();
