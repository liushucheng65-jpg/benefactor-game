'use strict';
// 服务器只发名单和剩余时间。根据已过时间直接定位指针，重连不补播旧落点。
const wheel=(()=>{
  let frame,end,active=false;
  const step=360/13;
  function portrait(value){
    const src=window.gameMedia?.faces?.[value];
    return src?'<img alt="" draggable="false" src="'+src+'">':'';
  }
  function disc(){
    const a=Math.PI/13,x=149*Math.sin(a),y=149*Math.cos(a);
    const wedge='M0 0 L'+(-x)+' '+(-y)+' A149 149 0 0 1 '+x+' '+(-y)+' Z';
    const slices=CAST.slice(0,13).map((name,v)=>
      '<g class="sector" transform="rotate('+step*v+')"><path d="'+wedge+'"/>'+
      '<circle cy="-128" r="14"/><text y="-122" class="digit">'+v+'</text>'+
      [...name].map((ch,i)=>'<text y="'+(-96+(4-name.length)*8+i*16)+'">'+ch+'</text>').join('')+'</g>').join('');
    const dai=portrait(13);
    const studs=Array.from({length:26},(_,i)=>'<circle transform="rotate('+step*i/2+')" cy="-156" r="'+(i%2?2.6:1.4)+'" fill="#ffe5a7"/>').join('');
    return '<div class="dial" aria-hidden="true"><svg viewBox="-166 -166 332 332">'+
      '<g class="rotor"><circle r="162" fill="#163d3c" stroke="#e5b46a" stroke-width="3"/>'+studs+slices+
      '<circle r="149" fill="none" stroke="#daa862" stroke-width="2"/></g>'+
      '<circle r="41" fill="#103639" stroke="#fed489" stroke-width="2"/><circle r="36" stroke="#a98149" fill="#091f25"/>'+
      '<path d="M0 -29L7 -7 24 0 7 7 0 29 -7 7 -24 0 -7 -7Z" fill="#f4c275"/>'+
      '<path d="M0 -18L5 0 0 18 -5 0Z" fill="#174849"/><circle r="5" fill="#fff9c7"/></svg>'+
      (dai?'<div class="hub">'+dai+'</div>':'')+'<i></i></div>';
  }
  function stop(){
    active=false;
    cancelAnimationFrame(frame);clearTimeout(end);
  }
  function finish(){
    if(!active)return;
    closeDialog();
    schedule();
  }
  function start(remaining){
    stop();
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration=room?SPIN_MS:remaining;
    const stride=SPIN_TURN_MS+SPIN_PAUSE_MS;
    const startAt=performance.now()-(duration-remaining);
    const targets=game.patrons;
    const slots=targets.map((_,i)=>'<div>第 '+(i+1)+' 位</div>').join('');
    openDialog('尤格萨隆转盘',disc()+
      '<p class="spinLabel">本局恩人</p><div class="drawn" aria-live="polite">'+slots+'</div>'+
      '<div class="spinFoot"><span>任一位遇上异灵术就爆</span>'+
      action('skipSpin','跳过动画','minor')+'</div>',true,'oracle');
    active=true;
    const rotor=modal.querySelector('.rotor'),wedges=rotor.querySelectorAll('.sector');
    const slotsOut=modal.querySelectorAll('.drawn div');
    let lastTick=-Infinity,previous,landed=0;
    // 旋转方向一致，减速到选中扇区正中，短暂停留再起转。
    const angles=[0];
    for(const v of targets){
      const from=angles.at(-1);
      angles.push(from+360+(360-(from+v*step)%360)%360);
    }
    function paint(now,initial=false){
      if(!active)return;
      // 快速练习等比缩短各阶段。联机重连从服务端剩余时间还原当前进度。
      const elapsed=reduced?SPIN_MS:Math.max(0,now-startAt)*SPIN_MS/duration;
      const slot=Math.min(2,Math.floor(elapsed/stride));
      const pos=Math.min(1,(elapsed-slot*stride)/SPIN_TURN_MS);
      const angle=angles[slot]+(angles[slot+1]-angles[slot])*(1-(1-pos)**2.4);
      rotor.setAttribute('transform','rotate('+angle+')');
      const tick=Math.round(angle/step);
      if(previous!==undefined&&previous!==tick&&pos<.94&&now-lastTick>68){
        sound.cue('wheelTick');lastTick=now;
      }
      previous=tick;
      const n=slot+(pos===1?1:0);
      while(landed<n){
        const v=targets[landed],label=slotsOut[landed];
        wedges[v].classList.add('lit');
        label.innerHTML=portrait(v)+'<b>'+v+'</b> <strong>'+CAST[v]+'</strong>';
        label.className=initial?'chosen':'chosen reveal';
        if(!initial&&landed===n-1)sound.cue(['wheelOne','wheelTwo','wheelThree'][landed]);
        landed++;
      }
      if(landed===3){
        modal.classList.add('revealedAll');
        modal.querySelector('.spinFoot button').textContent='查看牌桌';
        return;
      }
      frame=requestAnimationFrame(t=>paint(t));
    }
    paint(performance.now(),true);
    end=setTimeout(finish,reduced&&!room?Math.min(remaining,SPIN_HOLD_MS):remaining);
  }
  return {start,stop,finish};
})();
