'use strict';
// 声音由振荡器和滤波噪声实时合成，音量只影响本游戏。
const effects=(()=>{
  const toggle=document.getElementById('audio'),layer=document.getElementById('fx');
  let audio,bus,on=true,cursor=0,busy=false,end,queue=[];
  try {on=localStorage.getItem('enren:audio')!=='off'}catch {}
  function label() {
    toggle.textContent=on?'音效开':'音效关';
    toggle.setAttribute('aria-pressed',String(on));
    if(bus)bus.gain.value=on?.45:0;
  }
  function unlock() {
    if(!on||!window.AudioContext)return;
    if(!audio) {
      audio=new AudioContext();
      bus=audio.createGain();bus.connect(audio.destination);label();
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }
  label();
  window.addEventListener('pointerdown',unlock);
  window.addEventListener('keydown',unlock);
  toggle.onclick=()=>{
    on=!on;label();unlock();
    try {localStorage.setItem('enren:audio',on?'on':'off')}catch {}
    cue('saved');
  };
  function cue(kind,delay=0) {
    if(!on||!audio||audio.state!=='running')return;
    const base=audio.currentTime+delay;
    function note(freq,to,at,duration,level,type='sine') {
      const time=base+at,env=audio.createGain();
      let src;
      if(type==='noise') {
        src=audio.createBufferSource();
        src.buffer=audio.createBuffer(1,Math.ceil(duration*audio.sampleRate),audio.sampleRate);
        const a=src.buffer.getChannelData(0);
        // 音效不消耗发牌的随机数。
        for(let i=0;i<a.length;i++)a[i]=Math.sin((i+63)*(i+17)*46.215);
        const filter=audio.createBiquadFilter();
        filter.type='lowpass';filter.frequency.setValueAtTime(freq,time);
        filter.frequency.exponentialRampToValueAtTime(to,time+duration);
        src.connect(filter).connect(env);
      } else {
        src=audio.createOscillator();src.type=type;
        src.frequency.setValueAtTime(freq,time);
        src.frequency.exponentialRampToValueAtTime(to,time+duration);
        src.connect(env);
      }
      env.gain.setValueAtTime(.0001,time);
      env.gain.exponentialRampToValueAtTime(level,time+.009);
      env.gain.exponentialRampToValueAtTime(.0001,time+duration);
      env.connect(bus);src.start(time);src.stop(time+duration+.02);
    }
    if(kind==='draw') {
      note(4200,550,0,.095,.18,'noise');note(310,100,.04,.1,.15,'triangle');
    } else if(kind==='meeting') {
      note(180,670,0,.37,.29,'triangle');note(660,160,.08,.3,.25);
      note(620,4600,0,.36,.22,'noise');
    } else if(kind==='saved') {
      [659,988,1318].forEach((f,i)=>note(f,f,i*.075,.44,.26));
    } else if(kind==='win') {
      [523,659,784,1047,988,1175,1568].forEach((f,i)=>{
        const at=[0,.12,.24,.38,.62,.76,.92][i];
        note(f,f,at,i===6?1.15:.45,.26,'triangle');note(f/2,f/2,at,.57,.18);
      });
    } else {
      note(192,34,0,.67,.78);note(3250,85,0,.83,.64,'noise');
      note(130,36,.07,.48,.37,'triangle');
    }
  }
  function hide() {
    if(layer.hidePopover&&layer.matches(':popover-open'))layer.hidePopover();
    layer.hidden=true;layer.replaceChildren();
  }
  function reset(index=0) {
    clearTimeout(end);busy=false;queue=[];cursor=index;hide();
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
  function run() {
    if(busy||!queue.length)return;
    busy=true;
    const {kind,first,second,saved,who}=queue.shift();
    const win=kind==='win',meet=kind==='meeting';
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const delay=reduced?0:meet?410:120;
    layer.className=kind+(saved?' saved':'');
    layer.style.setProperty('--impact',delay+'ms');
    layer.hidden=false;
    if(win) {
      cue('win');
      layer.innerHTML=reduced?'':particles(true);
      const title=document.querySelector('#modal .reward');
      if(title)title.classList.add('champion');
    } else {
      if(meet)cue('meeting');
      cue(saved?'saved':'boom',delay/1000);
      const cards=meet?'<div class="duel"><b>'+first+'</b><b>'+second+'</b></div>':'';
      const title=saved?'救场成功':meet?'恩人相遇！':'同名爆炸！';
      const subtitle=CAST[first]+' × '+CAST[second];
      const outcome=who+(saved?' · 消耗第二次机会':' · 本轮 0 分');
      layer.innerHTML=cards+'<div class="shock"><div class="ring"></div>'+particles(false,saved)+
        '<div class="impact"><span>'+subtitle+'</span><strong>'+title+'</strong><small>'+outcome+'</small></div></div>';
    }
    if(layer.showPopover)layer.showPopover();
    end=setTimeout(()=>{hide();busy=false;run()},win?2900:delay+1230);
  }
  function read(table) {
    const count=table.eventCount??table.events.length;
    const diff=count-cursor;
    cursor=count;
    if(diff<=0)return;
    for(const {fx,seat} of table.events.slice(-diff)) {
      if(!fx)continue;
      if(fx.kind==='draw') {if(!busy)cue('draw');continue}
      if(['win','meeting','repeat'].includes(fx.kind))queue.push({...fx,who:table.names[seat]});
    }
    run();
  }
  function sample(fx) {
    if(busy){if(!document.querySelector('.tutorial[open]'))return;reset(cursor)}
    queue.push({...fx,who:'你'});run();
  }
  return {reset,read,sample,endSample:()=>reset(cursor)};
})();
