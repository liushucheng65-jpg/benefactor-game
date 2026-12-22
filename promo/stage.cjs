'use strict';
// Original motion graphics for the 1920 × 1080 trailer. Assets stay in the local project.
const fs=require('node:fs');
const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas');
const {CAST}=require('../src/table.js');
const fonts=process.env.WINDIR+'/Fonts/';
for(const [name,file] of [['Han','SourceHanSansCN-Heavy.otf'],['Sans','SourceHanSansCN-Bold.otf'],['Num','arialbd.ttf']]){
  if(!GlobalFonts.registerFromPath(fonts+file,name))throw Error('Missing '+file);
}
const W=1920,H=1080,PI=Math.PI,TAU=2*PI,dir='tmp/trailer/v0.5.6/';
const canvas=createCanvas(W,H),g=canvas.getContext('2d');
const paper='#fff5d9',gold='#ffcd64',mint='#83f3d1',ink='#072824',red='#ff603d';
const sat=x=>Math.min(1,Math.max(0,x)),lerp=(a,b,k)=>a+(b-a)*k;
const ease=x=>1-(1-sat(x))**3, smooth=x=>sat(x)**2*(3-2*sat(x));
const pop=x=>1+2.47*(sat(x)-1)**3+1.47*(sat(x)-1)**2;
const rand=i=>{const x=Math.sin(i*94.329+1.392)*7191.239;return x-Math.floor(x)};
const images={},cards={},backs={},backgrounds={};
let ctx=g;
function layer(x,y,angle,scale,fn,opacity=1,ys=scale){
  if(opacity<=0||scale===0||ys===0)return;
  ctx.save();ctx.globalAlpha*=sat(opacity);ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,ys);
  fn();ctx.restore();
}
function texture(w,h,fn){
  const save=ctx,c=createCanvas(w,h);ctx=c.getContext('2d');fn();ctx=save;return c;
}
function fill(color){ctx.fillStyle=color;ctx.fill()}
function box(x,y,w,h,r,color,border,bw=2){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);
  if(color)fill(color);
  if(border){ctx.strokeStyle=border;ctx.lineWidth=bw;ctx.stroke()}
}
function circle(x,y,r,color,line,bw=1){
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);if(color)fill(color);
  if(line){ctx.strokeStyle=line;ctx.lineWidth=bw;ctx.stroke()}
}
function poly(points,color,stroke,w=1){
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.lineJoin='round';ctx.stroke()}
  fill(color);
}
function star(x,y,r,color,n=4,inner=.32){
  const pts=[];for(let i=0;i<n*2;i++){const a=i*PI/n,r1=i%2?r*inner:r;pts.push([x+Math.sin(a)*r1,y+Math.cos(a)*r1])}
  poly(pts,color);
}
function text(s,x,y,size,color=paper,style={}){
  const {align='center',font='Han',line=0,stroke=ink,limit=1790}=style;
  ctx.font=size+'px '+font;ctx.textAlign=align;ctx.textBaseline='middle';
  const str=String(s);ctx.lineJoin='round';
  const base=y+(font==='Num'?0:-.045*size);
  if(line){ctx.lineWidth=line;ctx.strokeStyle=stroke;ctx.strokeText(str,x,base,limit)}
  ctx.fillStyle=color;ctx.fillText(str,x,base,limit);
}
function punch(str,x,y,size,color=gold,limit=1710){
  text(str,x,y+size*.063,size,'#032321',{line:size*.126,stroke:'#032321',limit});
  text(str,x,y,size,color,{line:size*.078,stroke:'#032321',limit});
}
function tag(str,x,y,width,sz=48,bg=gold,fg=ink){
  const h=sz*1.68;box(x-width/2,y-h/2,width,h,h*.5,bg);
  text(str,x,y,sz,fg,{limit:width-18});
}
function fadeIn(t,at,x,y,fn,d=.34,drag=85){
  const k=(t-at)/d;if(k<=0)return;
  layer(x,y+(1-ease(k))*drag,0,.91+.09*pop(k),fn,smooth(k*1.8));
}
function rays(x,y,spin,n=24,color='#ffda8015'){
  layer(x,y,spin,1,()=>{
    for(let i=0;i<n;i++){
      ctx.rotate(TAU/n);poly([[0,0],[2340,-97],[2340,103]],color);
    }
  })
}
function flares(t,x=960,y=540,n=23){
  for(let i=0;i<n;i++){
    const a=i*2.135+t*.022, r=345+rand(i)*815;
    star(x+Math.cos(a)*r,y+Math.sin(a)*r*.7,6+9*Math.sin(i*21+t*3)**2,i%3?'#ffd579af':'#c9f7df94');
  }
}
function burst(t,x,y,count=58,velocity=1){
  if(t<0||t>1.85)return;
  for(let i=0;i<count;i++){
    const a=i*2.4,r=(150+rand(i)*1100)*velocity*(1-Math.exp(-3.8*t));
    const u=x+Math.cos(a)*r,v=y+Math.sin(a)*r*.78-190*t+370*t*t;
    layer(u,v,a+t*(rand(i+93)-.5)*19,1,()=>{
      let c=[paper,gold,red,mint,'#ff9740'][i%5];
      if(i%4)box(-9,-18,10+Math.abs(Math.sin(i+t*7))*16,34,2,c);
      else star(0,0,24,c);
    },1-smooth((t-.42)/1.17));
  }
  for(let i=0;i<2;i++)circle(x,y,60+ease(t/.63)*830+i*88,null,'rgba(255,238,155,'+(.75*(1-sat(t/.49)))+')',11-i*7);
}
function bg(theme,t){
  ctx.drawImage(backgrounds[theme],0,0);
  for(let i=0;i<28;i++){
    const x=rand(i)*W,y=((rand(i+46)*1250-t*(13+i%4*8))%1250+1250)%1250-80;
    layer(x,y,i,1,()=>star(0,0,(i%4+1)*3,paper),.13+.1*Math.sin(t*2+i))
  }
}
function mat(c1,c2){
  return texture(W,H,()=>{
    const r=ctx.createRadialGradient(976,430,0,960,520,1170);
    r.addColorStop(0,c1);r.addColorStop(1,c2);ctx.fillStyle=r;ctx.fillRect(0,0,W,H);
    for(let y=0;y<H;y+=9)for(let x=0;x<W;x+=9){
      const u=x+(y%2)*4.5;
      const a=(Math.abs(u-960)/950)**3+(Math.abs(y-540)/630)**3;
      if(a>.05)circle(u,y,Math.min(3.5,a*3.4),'#fff2ac12');
    }
    for(let i=-H;i<W;i+=22)poly([[i,0],[i+H,H],[i+H+1,H],[i+1,0]],'#ffffff06');
    box(35,33,1850,1014,46,null,'#ffdfa552',2);
    for(const x of [63,1857])for(const y of [59,1021])star(x,y,10,'#ffdf92a0');
  });
}
function logo(x,y,k=1,color=paper){
  layer(x,y,-.055,k,()=>{
    punch('恩人来了！',42,0,220,color,1290);
    star(-559,-105,38,gold);star(526,111,27,mint);
  })
}
function brand(){
  layer(104,92,-.045,1,()=>{
    for(let i=0;i<5;i++){const h=[24,44,61,43,22][i];box(i*14,-h/2,9,h,5,gold)}
    text('恩人来了！',84,-2,41,paper,{align:'left'});
  })
}
function cardTexture(v,patron){
  const helper=typeof v==='string',dai=v===13,accent=dai?'#904315':patron?'#9a3017':helper?'#214775':'#103d3a';
  const a=dai?['#fff6c6','#ffbc50']:patron?['#ffefd8','#ff9369']:helper?['#f5efff','#99dcfa']:['#fff9de','#eaddbc'];
  return texture(540,714,()=>{
    const grad=ctx.createLinearGradient(40,10,460,680);grad.addColorStop(0,a[0]);grad.addColorStop(1,a[1]);
    box(7,15,526,695,52,'#523123');box(6,6,528,691,52,grad,'#fff7dc',9);
    box(27,27,486,646,34,null,'#66381849',3);
    if(helper){
      if(v==='×2')text('×2',270,317,260,accent,{font:'Num',line:16,stroke:paper});
      else if(v==='连翻三张'){
        for(let i=-1;i<=1;i++)layer(270+i*95,307+Math.abs(i)*28,i*.24,.4,()=>ctx.drawImage(backs.main,-204,-275,408,550));
        text('3',270,313,132,paper,{font:'Num',line:12,stroke:accent})
      }else{
        poly([[270,110],[428,166],[408,355],[371,420],[270,488],[169,420],[132,355],[112,166]],'#247b81','#ffffff',16);
        star(270,289,124,'#ffdb74');star(270,289,66,'#fffbea');
      }
    }else{
      ctx.drawImage(images[v],12,119,516,516);
      text(v,27,107,161,accent,{font:'Num',align:'left',line:16,stroke:'#fff8dd'});
      if(patron||dai){
        box(348,40,150,85,18,accent);
        text(dai?'免爆':'恩人',423,82,57,'#fff4d4');
      }
    }
    box(11,562,518,131,[0,0,46,46],dai?'#ffdf91':patron?'#ffddbb':helper?'#dfedff':'#fff8e1');
    text(helper?v:CAST[v],270,620,helper?78:86,accent,{limit:475});
  })
}
function card(v,x,y,w,angle=0,turn=1,patron=false,shine=0){
  if(w<1)return;
  const image=turn<.5?backs.main:cards[patron?'p'+v:v];
  const h=w*714/540;
  const sx=Math.max(.025,Math.abs(Math.cos(PI*turn)));
  layer(x,y,angle,sx,()=>{
    box(-w*.493,-h*.462,w*.986,h*.99,w*.09,'#00141182');
    ctx.drawImage(image,-w/2,-h/2,w,h);
    if(shine>0&&shine<1){
      ctx.save();ctx.beginPath();ctx.roundRect(-w*.485,-h*.48,w*.97,h*.94,w*.08);ctx.clip();
      const l=lerp(-w*1.1,w*.85,shine);poly([[l,-h],[l+w*.22,-h],[l+w,h], [l+w*.78,h]],'#ffffff66');ctx.restore();
    }
  },1,1);
}
function deal(t,at,v,x,y,w,angle=0,patron=false,from=1,d=.5){
  const u=(t-at)/d;if(u<0)return;
  const k=pop(u);
  card(v,x+(1-ease(u))*330*from,y+110*(1-k)-Math.sin(PI*sat(u))*75,w*(.56+.44*k),angle+(1-ease(u))*.38*from,smooth(u),patron,(u-1)/.85)
}
function photo(im,x,y,w,angle=0){
  const h=w*im.height/im.width;
  layer(x,y,angle,1,()=>ctx.drawImage(im,-w/2,-h/2,w,h));
}
function dial(){
  return texture(1000,1000,()=>{
    ctx.translate(500,500);circle(0,0,493,'#0e3333',gold,10);circle(0,0,454,ink,paper,4);
    for(let i=0;i<13;i++){
      const a=PI/13,on=[10,2,7].includes(i);
      ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,451,-PI/2-a,-PI/2+a);ctx.closePath();
      fill(i%2?'#135651':'#123935');ctx.lineWidth=2;ctx.strokeStyle='#bc9c63';ctx.stroke();
      circle(0,-390,43,ink,gold,3);text(i,0,-390,54,gold,{font:'Num'});
      const name=CAST[i];[...name].forEach((ch,n)=>text(ch,0,-307+(4-name.length)*23+46*n,43,paper));
      circle(0,-474,6,gold);ctx.rotate(2*a)
    }
  })
}
async function init({screens=true}={}){
  for(let i=0;i<14;i++){
    const hd='output/imagegen/'+i+'.png';
    images[i]=await loadImage(fs.existsSync(hd)?hd:'assets/'+i+'.webp');
  }
  images.slam=await loadImage(fs.existsSync('output/imagegen/slam.png')?'output/imagegen/slam.png':'assets/slam.webp');
  if(screens){
    images.layout=JSON.parse(fs.readFileSync(dir+'layout.json','utf8'));
    if(images.layout.version!=='0.5.6'||images.layout.code!=='810975')throw Error('请重新运行 node promo/capture.cjs');
    for(const key of ['play','lobby','full'])images[key]=await loadImage(dir+key+'.png');
  }
  backgrounds.teal=mat('#227b65','#062629');backgrounds.red=mat('#d45320','#571525');
  backgrounds.navy=mat('#1f596b','#091a2f');backgrounds.purple=mat('#795393','#231c48');
  backs.main=texture(540,714,()=>{
    box(7,7,526,700,53,'#0b3738',paper,11);
    box(28,29,484,653,34,null,gold,4);
    for(let j=0;j<10;j++)box(52+j*14,52+j*17,436-j*28,606-j*34,30,null,'#ffd17736',3);
    circle(270,357,117,'#0b3639',gold,7);
    for(let j=0;j<5;j++){const h=[53,102,152,106,66][j];box(208+j*27,357-h/2,16,h,8,gold)}
  });
  for(let i=0;i<14;i++){
    cards[i]=cardTexture(i,false);
    if([10,2,7].includes(i))cards['p'+i]=cardTexture(i,true)
  }
  for(let v of ['×2','第二次机会','连翻三张'])cards[v]=cardTexture(v,false);
  images.dial=dial();
}
module.exports={canvas,g,init,PI,TAU,images,paper,gold,mint,ink,red,sat,lerp,ease,smooth,pop,rand,
  layer,box,circle,poly,star,text,punch,tag,fadeIn,rays,flares,burst,bg,logo,brand,card,deal,photo};
