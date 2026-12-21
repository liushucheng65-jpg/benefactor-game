'use strict';
// 原创合成音色。噪声源与牌局的随机数分离，离线单文件也能播放。
function instruments(ctx,out) {
  const noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
  let seed=17;
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    data[i]=seed/2147483648-1;
  }
  function voice(type,hz,to,when,len,gain,pan=0,attack=.005) {
    const amp=ctx.createGain(),t=Math.max(ctx.currentTime,when);
    let src,pitch;
    if(type==='noise'||type==='hiss'){
      src=ctx.createBufferSource();src.buffer=noise;
      const filter=ctx.createBiquadFilter();
      filter.type=type==='noise'?'lowpass':'bandpass';
      filter.Q.value=type==='noise'?.7:1.4;
      src.connect(filter).connect(amp);pitch=filter.frequency;
    } else {
      src=ctx.createOscillator();src.type=type;
      src.connect(amp);pitch=src.frequency;
    }
    pitch.setValueAtTime(hz,t);
    if(to!==hz)pitch.exponentialRampToValueAtTime(to,t+len);
    amp.gain.setValueAtTime(0,t);
    amp.gain.linearRampToValueAtTime(gain,t+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,t+len);
    if(pan&&ctx.createStereoPanner) {
      const p=ctx.createStereoPanner();p.pan.value=pan;amp.connect(p).connect(out);
    } else amp.connect(out);
    src.start(t);src.stop(t+len+.01);
  }
  function bell(hz,t,len,vol,pan=0) {
    voice('sine',hz,hz,t,len,vol,pan);
    voice('sine',hz*2.014,hz*2,t,len*.52,vol*.29,pan);
    voice('sine',hz*3.98,hz*3.98,t,len*.25,vol*.09,pan);
  }
  return {voice,bell};
}
function playCue(inst,kind,base,emphasis=false) {
  const {voice,bell}=inst;
  const v=(type,hz,to,at,dur,vol,pan,attack)=>voice(type,hz,to,base+at,dur,vol,pan,attack);
  const chime=(notes,step,len,vol,start=0)=>notes.forEach((hz,i)=>bell(hz,base+start+i*step,len,vol));
  const tap=(at,f=280,level=.22)=>{v('triangle',f,f*.44,at,.105,level);v('noise',2300,390,at,.054,level*.66)};
  const slip=(at,pan=0)=>{v('hiss',1350,5200,at,.082,.17,pan,.018);v('hiss',4600,780,at+.042,.128,.21,pan)};
  if(emphasis){v('sine',335,168,0,.24,.32);v('noise',490,103,0,.26,.21)}
  switch(kind) {
    case 'draw':slip(0,-.12);tap(.075,282,.14);break;
    case 'shuffle':for(let i=0;i<7;i++)slip(i*.051,i%2?.4:-.4);tap(.38);break;
    case 'pick':tap(0,510,.16);bell(880,base+.024,.19,.08);break;
    case 'wheelTick':tap(0,530,.095);break;
    case 'wheelOne':case 'wheelTwo':case 'wheelThree':{
      const hz={wheelOne:440,wheelTwo:554,wheelThree:659}[kind];
      tap(0,190,.2);bell(hz,base,.54,.17);bell(hz*2,base+.045,.42,.065);
      if(kind==='wheelThree')bell(880,base+.11,.6,.1);
      break;
    }
    case 'start':tap(0,230);chime([330,494,660],.068,.56,.16,.08);break;
    case 'turn':chime([587,880],.085,.42,.14);break;
    case 'choose':chime([660,784,988],.058,.32,.105);break;
    case 'stop':tap(0,232,.28);tap(.065,356);bell(494,base+.07,.32,.12);break;
    case 'round':chime([494,392,294],.13,.76,.16);break;
    case 'plus':chime([523,784],.07,.36,.125);break;
    case 'double':chime([392,587,784,1175],.07,.52,.18);break;
    case 'chance':chime([494,740,988],.065,.72,.15);break;
    case 'bond':tap(0,375,.16);chime([554,740,1109],.09,.53,.15);break;
    case 'seven':
      [330,392,494,587,660,784,988].forEach((f,i)=>bell(f,base+i*.078,.38,.115));
      tap(.54,145,.35);chime([392,494,587,784],.036,1.05,.165,.54);
      bell(1568,base+.82,.72,.08);break;
    case 'freeze':
      v('hiss',8100,1800,0,.6,.27,0,.05);
      [1568,2349,1976,1175,1318].forEach((hz,i)=>bell(hz,base+[.02,.06,.13,.2,.31][i],.75,.115,i%2?.36:-.36));
      v('noise',3300,720,.215,.12,.37);break;
    case 'triple':[0,.155,.31].forEach((at,i)=>{tap(at,245+85*i,.35);slip(at,i*.28-.28)});break;
    case 'steal':
      v('hiss',600,4800,0,.28,.35,-.45,.068);v('sine',285,790,0,.22,.2,.34);
      tap(.21,320);chime([988,1318],.052,.34,.12,.22);break;
    case 'swap':
      v('triangle',330,784,0,.34,.21,-.55,.05);
      v('triangle',784,330,.06,.34,.21,.55,.05);slip(0,-.45);slip(.1,.45);tap(.27);break;
    case 'give':slip(0,.35);chime([440,554,659],.092,.45,.16,.04);break;
    case 'drop':v('hiss',5600,360,.01,.35,.43,0,.022);tap(.21,167,.32);break;
    case 'minus':v('triangle',392,196,0,.35,.21);tap(.14,231);tap(.26,181);break;
    case 'half':v('hiss',3600,300,0,.26,.31);chime([494,247],.16,.48,.23);break;
    case 'meeting':
      v('triangle',130,630,0,.43,.26,-.6,.12);v('sine',780,100,.05,.38,.28,.6,.09);
      v('hiss',320,4100,0,.44,.34,0,.29);break;
    case 'saved':
      chime([659,988,1318],.08,.84,.205);
      v('hiss',4600,630,0,.52,.2);break;
    case 'win':
      [392,494,587,784,740,880,1175].forEach((f,i)=>{
        const at=[0,.12,.24,.38,.62,.76,.92][i];
        bell(f,base+at,i===6?1.5:.62,.19,i%2?.2:-.2);
        v('triangle',f/2,f/2,at,.6,.21);
      });
      [98,147,196].forEach((f,i)=>v('sine',f,f,i*.46,.92,.28));break;
    case 'boom':
      v('sine',182,35,0,.79,.53);v('noise',3550,84,0,.86,.56);
      v('triangle',130,34,.07,.58,.32);v('noise',920,108,.16,.8,.36);
      for(let i=0;i<6;i++)tap(.12+i*.043,170+85*i,.13-i*.012);break;
  }
}
const sound=(()=>{
  const $id=id=>document.getElementById(id);
  const toggle=$id('audio'),mix=$id('mix'),panel=$id('mixer');
  const music=$id('musicLevel'),sfx=$id('fxLevel');
  let clip,playingClip,requestId=0,softKit;
  let ctx,main,fxBus,bgm,duck,kit,band,enabled=true,clock=0,pulse=0,next=0;
  try{
    enabled=localStorage.getItem('enren:audio')!=='off';
    music.value=localStorage.getItem('enren:musicLevel')??'32';
    sfx.value=localStorage.getItem('enren:fxLevel')??'68';
  }catch {}
  // 同一浏览器同时打开多个游戏页，只让最近操作的页面编排背景音乐。
  const busKey='enren:music-owner';
  const pageId=crypto.getRandomValues(new Uint32Array(2)).join('-');
  let channel,ownsMusic=false,paused=false,lastOwner=0,lastId='';
  function relinquish(stamp){
    if(!stamp||stamp.id===pageId||stamp.time<lastOwner||
        stamp.time===lastOwner&&stamp.id<=lastId)return;
    lastOwner=stamp.time;lastId=stamp.id;
    ownsMusic=false;updateClock();
  }
  try{
    channel=new BroadcastChannel(busKey);
    channel.onmessage=e=>relinquish(e.data);
  }catch{
    window.addEventListener('storage',e=>{
      if(e.key===busKey&&e.newValue)try{relinquish(JSON.parse(e.newValue))}catch{}
    });
  }
  function claim(){
    if(ownsMusic||paused||document.hidden||!enabled||!+music.value||!ctx)return;
    ownsMusic=true;
    lastOwner=performance.timeOrigin+performance.now();lastId=pageId;
    const stamp={id:pageId,time:lastOwner};
    if(channel)channel.postMessage(stamp);
    else try{localStorage.setItem(busKey,JSON.stringify(stamp))}catch{}
  }
  function schedule(){
    if(!ctx||ctx.state!=='running'||!ownsMusic||paused||!enabled||!+music.value||document.hidden)return;
    if(next<ctx.currentTime)next=ctx.currentTime+.04;
    while(next<ctx.currentTime+.17){
      tavern.play(band,pulse++,next);
      next+=tavern.beat;
    }
  }
  function updateClock(){
    if(!enabled||!+music.value||paused||document.hidden)ownsMusic=false;
    if(!ownsMusic||ctx?.state!=='running'){
      clearInterval(clock);clock=0;
      // 隔离已排程但还未发声的旧音符，避免快速切页后重新听到。
      if(bgm){
        const old=bgm;
        old.gain.cancelScheduledValues(ctx.currentTime);
        old.gain.setTargetAtTime(0,ctx.currentTime,.008);
        setTimeout(()=>old.disconnect(),55);
        bgm=null;band=null;
      }
    }else if(!clock){
      bgm=ctx.createGain();bgm.gain.value=+music.value*.006;
      bgm.connect(duck);
      band=instruments(ctx,bgm);
      next=ctx.currentTime+.075;
      schedule();clock=setInterval(schedule,65);
    }
  }
  function label(){
    const ready=enabled&&+sfx.value>0;
    if(!ready||document.hidden)stopClip();
    for(const button of samples.children)button.disabled=!ready;
    status.textContent=ready?'点击即可试听':'音效已静音';
    const hear=enabled&&(+music.value||+sfx.value);
    mix.classList.toggle('muted',!hear);
    mix.querySelector('span').textContent=hear?'声音':'静音';
    toggle.textContent=enabled?'全部静音':'恢复声音';
    toggle.setAttribute('aria-pressed',String(!enabled));
    $id('musicValue').textContent=music.value+'%';
    $id('fxValue').textContent=sfx.value+'%';
    for(const el of [music,sfx])el.style.setProperty('--level',el.value+'%');
    if(main){
      main.gain.setTargetAtTime(enabled&&!document.hidden?1:0,ctx.currentTime,.016);
      fxBus.gain.setTargetAtTime(+sfx.value/100,ctx.currentTime,.018);
      if(bgm)bgm.gain.setTargetAtTime(+music.value*.006,ctx.currentTime,.05);
    }
    updateClock();
  }
  function unlock(){
    if(!enabled||!window.AudioContext||document.hidden)return;
    try{
      if(!ctx) {
        ctx=new AudioContext();
        main=ctx.createGain();
        const limit=ctx.createDynamicsCompressor();
        limit.threshold.value=-10;limit.knee.value=6;limit.ratio.value=7;limit.attack.value=.002;limit.release.value=.18;
        main.connect(limit).connect(ctx.destination);
        fxBus=ctx.createGain();fxBus.gain.value=+sfx.value/100;fxBus.connect(main);
        kit=instruments(ctx,fxBus);
        // 拍桌原声峰值约 -17 dB，保留喊话，压低叠加的合成爆炸。
        const soft=ctx.createGain();soft.gain.value=.28;soft.connect(fxBus);
        softKit=instruments(ctx,soft);
        if(window.gameMedia?.slam){
          const wav=Uint8Array.from(atob(window.gameMedia.slam),c=>c.charCodeAt(0));
          clip=ctx.decodeAudioData(wav.buffer).catch(()=>null);
        }
        duck=ctx.createGain();duck.connect(main);
        ctx.onstatechange=updateClock;
      }
      claim();
      if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().then(updateClock).catch(()=>{});
      updateClock();
    }catch{ return }
  }
  const emphasisTime={meeting:.8,boom:1,saved:.76,bond:.55,seven:1.3,win:2.2,turn:.4,choose:.43,round:.78};
  function cue(kind,delay=0,emphasis=false){
    if(!enabled||!+sfx.value||!kit||ctx.state!=='running'||document.hidden)return;
    const t=ctx.currentTime;
    playCue(kit,kind,t+delay,emphasis);
    if(emphasis||emphasisTime[kind]){
      duck.gain.cancelScheduledValues(t);
      duck.gain.setTargetAtTime(.31,t,.024);
      duck.gain.setTargetAtTime(1,t+delay+(emphasisTime[kind]||.66),.24);
    }
  }
  function stopClip(){
    requestId++;
    if(playingClip){playingClip.stop();playingClip=null}
  }
  function meeting(saved=false,impact=.41){
    stopClip();
    if(!clip){cue('meeting');cue(saved?'saved':'boom',impact);return}
    if(!enabled||!+sfx.value||ctx.state!=='running'||document.hidden)return;
    // 原片落掌在 0.12 秒。让原声的撞击与双牌相撞同拍。
    const id=requestId,t=ctx.currentTime,start=t+Math.max(0,impact-.12);
    duck.gain.cancelScheduledValues(t);
    duck.gain.setTargetAtTime(.23,t,.025);
    duck.gain.setTargetAtTime(1,start+1.29,.2);
    playCue(softKit,'meeting',t);
    playCue(softKit,saved?'saved':'boom',t+impact);
    clip.then(buffer=>{
      if(id!==requestId||document.hidden||!enabled||!+sfx.value)return;
      if(!buffer){cue('meeting');return}
      const skipped=Math.max(0,ctx.currentTime-start);
      if(skipped>=buffer.duration)return;
      const src=ctx.createBufferSource(),level=ctx.createGain();
      src.buffer=buffer;level.gain.value=1.65;
      src.connect(level).connect(fxBus);
      src.onended=()=>{if(playingClip===src)playingClip=null;level.disconnect()};
      playingClip=src;src.start(Math.max(start,ctx.currentTime),skipped);
    });
  }
  const samples=$id('samples'),status=$id('soundStatus');
  const clips={freeze:'冻结',triple:'连翻三张',steal:'窃取',swap:'交换',drop:'弃牌',give:'转赠',minus:'减分',half:'除二',
    meeting:'恩人相遇',boom:'同名爆炸',saved:'救场',win:'胜利'};
  samples.innerHTML=Object.entries(clips).map(([key,title])=>{
    const ink=signals.color(key);
    return '<button data-listen="'+key+'" style="--inkTone:'+(ink||'var(--gold)')+'">'+
      (ink?signals.icon(key):'')+title+'</button>';
  }).join('');
  let done;
  samples.onclick=e=>{
    const el=e.target.closest('button[data-listen]');
    if(!el||el.disabled)return;
    clearTimeout(done);
    const key=el.dataset.listen;
    samples.querySelector('.listening')?.classList.remove('listening');
    el.classList.add('listening');
    status.textContent='正在试听 · '+clips[key];
    if(key==='meeting')meeting();
    else {stopClip();cue(key,0,!!signals.color(key))}
    done=setTimeout(()=>{
      el.classList.remove('listening');
      status.textContent=enabled&&+sfx.value?'点击即可试听':'音效已静音';
    },key==='win'?1990:key==='meeting'?1680:900);
  };
  label();
  function save(){
    try{
      localStorage.setItem('enren:audio',enabled?'on':'off');
      localStorage.setItem('enren:musicLevel',music.value);
      localStorage.setItem('enren:fxLevel',sfx.value);
    }catch {}
    label();unlock();
  }
  toggle.onclick=()=>{
    enabled=!enabled;
    if(enabled&&!+sfx.value&&!+music.value){music.value=32;sfx.value=68}
    save();
    if(enabled)cue('turn');
  };
  for(const input of [music,sfx])input.oninput=()=>{if(+input.value)enabled=true;save()};
  sfx.onchange=()=>cue('pick');
  panel.addEventListener('beforetoggle',e=>{
    mix.setAttribute('aria-expanded',String(e.newState==='open'));
    panel.style.top=Math.max(6,mix.getBoundingClientRect().bottom+9)+'px';
    panel.style.right='clamp(9px,'+(innerWidth-mix.getBoundingClientRect().right)+'px,max(3vw,100vw - 328px))';
  });
  document.addEventListener('visibilitychange',()=>{label();if(ctx&&!document.hidden)unlock()});
  window.addEventListener('pagehide',()=>{paused=true;stopClip();updateClock()});
  window.addEventListener('pageshow',()=>{paused=false;if(ctx)unlock()});
  window.addEventListener('focus',()=>{if(ctx)unlock()});
  window.addEventListener('pointerdown',unlock);
  window.addEventListener('keydown',unlock);
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-action^="target:"],[data-action^="pick:"],[data-action="undo"],[data-net="ready"]'))cue('pick');
  });
  return {cue,meeting,stopClip};
})();
