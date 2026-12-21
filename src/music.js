'use strict';
// 《灯下再来一手》· D 小调，轻摇摆，32 小节。节拍由音频时钟驱动。
const tavern=(()=>{
  const beat=60/94;
  // 每个和弦由低音和三颗拨弦音组成，转位让中声部平滑衔接。
  const chords=[
    [38,57,62,65],[34,58,62,65],[41,57,60,65],[36,55,60,64],
    [31,55,58,62],[33,55,61,64],[33,57,60,64],[40,55,60,64]
  ];
  const form=[0,1,2,3, 4,0,1,5, 0,1,2,7, 4,6,5,0,
              1,3,2,6, 4,0,1,5, 0,3,1,2, 4,0,5,0];
  // 八分音符的后半拍略向后放，空格留给低音与分解和弦。
  const tune=[
    [69,0,72,74,0,0,69,0], [65,0,0,62,0,0,0,0],
    [0,0,65,67,69,0,72,0], [67,0,64,0,0,0,0,0],
    [62,0,67,0,0,69,70,0], [69,0,65,0,62],
    [0,0,65,0,70,0,69,67], [64,0,61,0,0,0,0,0],
    [62,0,65,69,0,0,74,0], [72,70,0,0,65],
    [],[0,0,0,0,67,0,64],
    [62,0,0,65,67,0,70], [69,0,0,0,64,0,60],
    [61,0,64,67,69,0,61], [62],
    [0,0,70,72,74,0,77], [76,0,72,0,67],
    [69,0,0,72,0,0,69], [64,0,0,0,0,0,0,0],
    [70,0,69,67,0,0,62], [65,0,62],
    [0,0,62,65,70,0,74], [73,0,69,0,64,0,61],
    [62,0,0,0,69,0,74], [72,0,67,0,0,0,64],
    [65,0,70,69,0,67,65], [60,0,0,0,0,0,0,0],
    [0,0,58,62,67,0,70], [69,0,0,0,65,0,62],
    [64,0,61,0,0,0,57], [62]
  ];
  const hz=n=>440*2**((n-69)/12);
  function play(inst,n,time){
    const bar=Math.floor(n/4)%form.length,b=n%4;
    const [bass,low,mid,high]=chords[form[bar]],{voice}=inst;
    const up=time+beat*.58,quiet=bar%8===7;
    const string=(key,t,level,pan,len)=>{
      const f=hz(key);
      voice('sine',f*1.004,f,t,len,level,pan,.009);
      voice('triangle',f*.999,f,t,len*.66,level*.44,pan,.005);
      voice('sine',f*2.006,f*2,t,len*.37,level*.37,pan);
      voice('sine',f*3,f*3,t,len*.15,level*.22,pan);
      voice('hiss',f*4,f*1.2,t,.092,level*.25,pan);
    };
    if(b%2===0&&(!quiet||!b)){
      const root=hz(b&&bar%4!==2?bass+7:bass);
      voice('sine',root*1.015,root,time,1.76,.32,0,.022);
      voice('triangle',root,root,time,.85,.13,-.08,.012);
      voice('sine',105,56,time,.22,.15,0,.013);
    }
    if(!(quiet&&b>=2)){
      const alt=bar%2;
      string([low,high,mid,alt?low:high][b],time,.107,-.42,1.02);
      if(b!==3||!alt)string([mid,low,high,mid][b],up,.084,.35,.82);
      if(b%2){
        voice('hiss',1800,530,time,.28,.07,.2,.018);
        voice('sine',332,261,time,.096,.055,.23);
      }
      if(bar>=4)voice('hiss',6100,2900,up,.13,.043,-.3,.012);
    }
    for(let i=0;i<2;i++){
      const key=tune[bar][b*2+i];
      if(!key)continue;
      const t=i?up:time;
      string(key,t,i?.143:.185,.16,i?.83:1.63);
      if(bar>=16&&bar<24)voice('sine',hz(key)/2,hz(key)/2,t,.9,.071,-.26,.055);
    }
  }
  return {beat,play};
})();
