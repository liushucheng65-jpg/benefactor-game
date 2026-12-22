'use strict';
const S=require('./stage.cjs');
const {CAST}=require('../src/table.js');
const {g,PI,TAU,images,paper,gold,mint,ink,red,sat,lerp,ease,smooth,pop,rand,
  layer,box,circle,poly,star,text,punch,tag,fadeIn,rays,flares,burst,bg,logo,brand,card,deal,photo}=S;
function cross(x,y,r=50,color=gold){
  layer(x,y,0,1,()=>{box(-r,-10,r*2,20,10,color);box(-10,-r,20,r*2,10,color)});
}
function twinkle(t,x,y,r){
  for(let i=0;i<9;i++){
    const a=TAU*i/9+t*.32;
    star(x+r*Math.cos(a),y+r*.85*Math.sin(a),6+20*Math.sin(i+t*3)**2,paper);
  }
}
function hand(arr,cy,w,gap,t,focus=[],from=0){
  const length=arr.length;
  arr.forEach((v,i)=>{
    const a=i-(length-1)/2;
    const on=focus.includes(i);
    const u=t-from-i*.09;if(u<0)return;
    card(v,960+gap*a,cy+Math.pow(a,2)*5+80*(1-ease(u/.45))-(on?45:0),
      w*(.2+.8*pop(u/.38))*(on?1.12:1),a*.044,smooth(u/.37),false,on?(t%1.75)/.9:0);
  })
}
function click(x,y,t){
  if(t>0&&t<.4)circle(x,y,14+90*ease(t/.4),null,'rgba(255,221,138,'+(1-sat(t/.4))+')',8);
  layer(x+160*(1-ease((t+.55)/.55)),y+165*(1-ease((t+.55)/.55)),-.19,.89-.19*Math.exp(-t*t*250),()=>{
    poly([[0,0],[0,86],[21,67],[44,105],[61,95],[38,59],[67,53]],paper,ink,10)
  },smooth((t+.6)/.3))
}
// 按本次实机采集的按钮位置落下鼠标，保持原来的镜头和点击节拍。
function screen(key,x,y,w,clickTime){
  photo(images[key],x,y,w);
  const {dx,dy}=images.layout[key];
  if(clickTime>-.6)click(x+w*dx,y+w*dy,clickTime);
}
function flash(t,d=.19){
  if(t>=0&&t<d){g.fillStyle='rgba(255,230,161,'+(.81*(1-ease(t/d)))+')';g.fillRect(0,0,1920,1080)}
}
function hook(t){
  const hit=ease((t-1.72)/.28);
  if(t<2){
    bg(t>1.08?'red':'teal',t);rays(955,547,t*.09);brand();
    const appear=pop(t/.26);
    card(13,580+hit*338,556+50*(1-appear),535*(.66+.34*appear),-.12+hit*.16,1,false,t/.89);
    const spin=smooth((t-.72)/.48);
    card(7,1380-hit*375,545+Math.sin(t*5)*18,510+spin*33,.135-hit*.2,spin,true);
    layer(972,530,-.12,1-hit*.8,()=>{punch('×',0,0,176,paper)});
    if(t<.99){
      tag('13 分到手，再翻？',960,130,650,62);
    }else{
      layer(960,145,-.03,pop((t-.96)/.22),()=>punch('恩人来了！',34,0,149));
      if(t<1.8)fadeIn(t,1.03,960,943,()=>tag(CAST[13]+'  ×  本局恩人',0,0,765,59,paper),.22)
    }
    if(t>1.7){
      flares(t);const side=images.slam.width/2;
      layer(960,566,0,.5+.56*ease((t-1.71)/.29),()=>{
        g.drawImage(images.slam,0,0,side,side,-400,-400,800,800)
      },smooth((t-1.71)/.16));
    }
  }else{
    const a=t-2,k=1-sat(a/.36);
    bg('red',t);rays(685,570,t*.22,30,'#ffdb6933');
    layer(960+Math.sin(a*135)*48*k,540+Math.cos(a*95)*34*k,0,1+.13*k,()=>{
      const v=a+.12;
      const pose=v<.295?1:v<.442?2:v<.506?3:v<.664?2:v<.87?3:v<.99?2:v<1.11?3:1;
      const size=images.slam.width/2;
      star(-400,5,620,'#ffb132',14,.69);
      g.drawImage(images.slam,pose%2*size,Math.floor(pose/2)*size,size,size,-816,-391,798,798);
      layer(401,0,-.07,1,()=>{
        punch(CAST[13]+'遇恩人',0,-270,98,paper,830);
        punch('爆了！',55,-18,253,gold,814);
        tag('本轮 0 分',0,230,620,86,paper,'#ab2e19');
      })
    });
    burst(a,906,642,69,1.23);flash(a);brand()
  }
}
function title(t){
  bg('teal',t);rays(960,581,t*.13);flares(t);
  [4,10,6,13,12,11,1].forEach((v,i)=>{
    const d=i-3,k=pop((t-.035*Math.abs(d))/.49);
    card(v,960+d*204*k,745+d*d*14+600*(1-k)+12*Math.sin(i+t*4),277,.144*d*k,1,false,(t-.11*i-.41))
  });
  logo(963,262,.65+.48*pop(t/.4));
  if(t>.5)layer(960,490,-.03,1,()=>tag('玩法灵感来自《翻转7》',0,0,730,55,mint),smooth((t-.5)/.24));
  burst(t,960,497,27)
}
function spin(t){
  bg('navy',t);rays(500,537,t*.04);brand();
  const targets=[10,2,7],step=TAU/13,angles=[0];
  for(const v of targets){const a=angles.at(-1);angles.push(a+TAU+(TAU-(a+v*step)%TAU)%TAU)}
  const i=Math.min(2,Math.floor(t/1.5)),z=ease((t-1.5*i)/1.22);
  const angle=lerp(angles[i],angles[i+1],z);
  layer(518,566,0,.7+.3*pop(t/.48),()=>{
    photo(images.dial,0,0,841,angle);
    circle(0,0,100,gold,ink,7);photo(images[13],0,0,185);
    poly([[-40,-396],[0,-439],[40,-396],[0,-338]],gold,ink,6);
  });
  text('开局先转盘',1404,236,74,mint);
  punch('随机抽出 3 位恩人',1404,363,92,paper,848);
  targets.forEach((v,j)=>{
    const u=t-1.23-1.5*j;
    card(v,1137+j*267,630-18*Math.sin(sat((u+.22)/.47)*PI),231,0,smooth((u+.18)/.37),true,(u-.19)/.63);
    if(u>0&&u<.56)twinkle(t,1137+j*267,630,151)
  });
  if(t<4.36)text('这局，谁会被选中？',1400,887,58,paper);
  else fadeIn(t,4.36,1407,883,()=>tag('整局不换人',0,0,561,65),.24)
}
function tutorial(t){
  bg('teal',t);brand();
  const k=ease(t/.55),w=1070+34*t;
  screen('play',655-420*(1-k),554,w,t-3.48);
  fadeIn(t,0,1513,277,()=>punch('轮到你',0,0,125,paper));
  fadeIn(t,.38,1513,462,()=>tag('翻一张',0,0,454,78),.3);
  fadeIn(t,.72,1513,575,()=>text('多拿点数',0,0,52,paper),.29);
  fadeIn(t,1.37,1513,736,()=>tag('停牌',0,0,454,78,mint),.3);
  fadeIn(t,1.7,1513,850,()=>text('保住这轮的分',0,0,52,paper),.29);
}
function pair(t){
  bg('teal',t);brand();
  const k=ease((t-1.72)/.39);
  if(k)rays(704,551,t*.16);
  card(12,390+20*k,538,432,-.1);
  deal(t,.27,6,976-20*k,539,432,.095,false,1);
  if(t>.38)cross(683,527,43);
  text('牌上的数字就是分数',1485,248,59,paper,{limit:625});
  fadeIn(t,.73,1479,427,()=>punch('12 + 6 = 18',0,0,91,gold,610));
  fadeIn(t,1.94,1480,615,()=>tag('师徒羁绊  +2',0,0,581,67,mint));
  fadeIn(t,2.36,1484,797,()=>punch('20 分',0,0,140,paper));
  if(t>=1.97){twinkle(t,690,562,466);burst(t-1.98,693,535,24,.63)}
}
function choice(t){
  const alt=t>=2;
  bg(alt?'navy':'teal',t);rays(960,578,.035*t);brand();
  const k=smooth((t-1.81)/.52);
  layer(960,535,-.04,1,()=>{
    card(12,-159-515*k,6,426,-.095);
    card(6,159-465*k,6,426,.11);
  });
  if(!alt){
    punch('现在停牌',960,181,113,paper);
    layer(960,810,-.07,pop((t-.4)/.29),()=>tag('稳拿 20 分',0,0,775,102,mint));
    if(t>.45)burst(t-.48,920,685,44,.84)
  }else{
    card(5,1424+490*(1-k),511,462,.1,0);
    punch('再翻一张呢？',994,911,120,gold);
    circle(1424,514,103,ink,gold,5);text('?',1424,514,154,paper,{font:'Num'})
  }
}
function repeat(t){
  const crash=ease((t-1.75)/.25);
  if(t<2){
    bg('navy',t);brand();
    card(6,616,609,413,.07);
    card(12,320+615*crash,540,470,-.09);
    card(12,1430-452*crash,535,479,.08,smooth((t-.28)/.56));
    if(t>.61){
      punch('又是衣锦夜行？',960,174,114,paper);
      tag('12 撞 12',960,862,565,77,red,'#fff9e9');
    }
  }else{
    bg('red',t);rays(950,523,t*.1,30,'#ffda801f');
    const u=t-2;
    for(let i of [-1,1])card(12,960+i*(594+97*ease(u/.35)),540+127*u,331,i*(.23+u*.34));
    layer(960,532,-.05,.8+.2*pop(u/.21),()=>{
      punch('同名也会爆！',44,-114,157,paper,1150);
      tag('本轮 0 分',0,147,717,111);
    });
    burst(u,960,488);flash(u);brand()
  }
}
function special(t){
  bg('teal',t);rays(590,540,t*.11);brand();
  deal(t,-.15,13,397,550,494,-.11,false,-1);
  deal(t,.27,13,825,556,484,.136);
  text('有一个例外',1437,230,76,mint);
  punch(CAST[13]+'！',1488,390,135,paper);
  fadeIn(t,1.31,1449,606,()=>tag('13 + 13 = 26 分',0,0,698,75));
  fadeIn(t,1.85,1437,789,()=>text('同名不爆，算 1 位主播',0,0,59,paper));
  if(t>=1.4)twinkle(t,625,555,480)
}
function save(t){
  const p=ease((t-2.68)/.65),hit=ease((t-1.69)/.33),s=ease((t-3.15)/.58);
  bg('navy',t);brand();
  if(t<2) punch('这次有「第二次机会」',960,183,98,paper);
  else if(t<3.6)punch('又遇恩人？挡住！',974,176,117,mint);
  else punch('保住 26 分！',1000,188,135,gold);
  card(13,353+386*s,551,357+58*s,-.115);
  card(13,666+462*s,551,357+58*s,.09);
  layer(1075,554-640*p,PI*.46*p,1-p*.23,()=>{
    card('第二次机会',0,0,344+20*hit,.015);
  },1-p);
  if(t>1.04)card(7,1560-172*hit+823*p,554-425*p,352,.105+.9*p,smooth((t-1.04)/.51),true);
  if(t>=1.93&&t<3.43){burst(t-1.93,1242,542,45,.79);flash(t-1.93,.12)}
  if(t>2)fadeIn(t,2.04,960,913,()=>tag('消耗一次机会，弃掉刚翻到的牌',0,0,1175,57,mint));
  else text('抽到机会牌，先留在面前',960,900,58,paper)
}

const row=[13,13,12,11,9,8,4,0];
function press(t){
  bg('teal',t);brand();
  if(t<4){
    punch('对手让你连翻三张！',984,198,108,paper);
    const exit=ease((t-2.78)/.52);
    card('连翻三张',344-616*exit,577,359,-.1,1,false,t/.94);
    for(let j=0;j<5;j++){
      const u=t-(.76+(j-2)*.5);
      const x=707+j*237+exit*(-305+42*j);
      if(j<2)card(13,x,561,206+exit*48,0);
      else card(row[j],x,561-39*Math.sin(sat(u/.46)*PI),206+exit*48,0,smooth(u/.5));
    }
    const score=[26,38,49,58][Math.min(3,Math.max(0,Math.floor((t-.52)*2)))];
    tag('暂计 '+score+' 分',1056-96*exit,892,531,65);
  }else{
    const k=ease((t-4)/.55);
    for(let i=0;i<7;i++){
      let x=lerp(402+i*279,258+i*234,k);
      if(i<5)card(row[i],x,545,254-52*k,0);
      else deal(t,3.83+(i-5)*.5,row[i],x,545,202,0,false,1,.44);
    }
    if(t<6.17){
      punch(t<4.73?'再翻两张…':'7 张牌，才 6 个人',960,218,112,paper);
      tag('暂计 '+(t<4.16?58:t<4.58?66:70)+' 分',960,856,503,70);
    }else{
      punch('谁来凑第七位？',1000,228,123,gold);
      text('两张'+CAST[13]+'，只算一位',960,854,72,paper);
      box(134,377,481,336,35,null,gold,7)
    }
  }
}
function seven(t){
  bg(t<3?'purple':'teal',t);brand();
  if(t<3){
    rays(613,559,.11*t);
    const k=ease((t-1.07)/.38);
    card(0,600+210*k,568,500-130*k,.05,smooth(t/.5),false,(t-.46)/.7);
    if(t>1)deal(t,1,8,384,568,377,-.09,false,-1,.4);
    punch('0 分的谭涛？',1376,333,116,paper,855);
    if(t<1.42)text('这张，值多少？',1376,609,77,mint);
    else{
      fadeIn(t,1.42,1376,618,()=>tag('大狗小狗  +8',0,0,690,81));
      burst(t-1.5,591,554,24,.55)
    }
  }else{
    const a=t-3;
    rays(960,427,.16*t,24,'#ffde8621');
    hand(row,497,207,215,a,[], -.36);
    punch('炉山聚义  +15',960,192,129,gold);
    burst(a+.03,960,480,64,1.26);flares(t);
    text('集齐 7 位不同主播',960,742,58,paper);
    layer(960,891,0,.9+.1*pop((a-1.28)/.41),()=>tag('70 + 8 + 15 = 93 分',0,0,1030,83,mint));
    flash(a,.13)
  }
}
function push(t){
  const k=ease((t-1.18)/.68);
  bg('navy',t);brand();rays(960,506,t*.04);
  if(t<1.68){
    punch('凑齐七位，还能翻！',990,191,106,paper);
    hand(row,500,206,212,t,[], -2);
    tag('93 分，停不停？',960,862,902,82,gold);
  }
  if(t>=1.18){
    layer(960,540,0,1,()=>{
      if(t>=1.68){
        text('主播分翻倍，羁绊另加',341,-277,70,paper);
        punch('70 × 2 + 23',341,-78,112,mint);
        fadeIn(t,1.94,351,171,()=>punch('163 分！',54,0,192,gold,933));
        if(t>=3.05)layer(500,358,-.08,pop((t-3.05)/.23),()=>tag('停牌锁分',0,0,481,59,mint))
      }
      card('×2',-470*k,0,500*k,-.133,smooth((t-1.22)/.63),false,(t-1.92)/.77)
    });
    burst(t-2,586,429,42,.78)
  }
}
function win(t){
  bg('teal',t);rays(960,480,.1*t);brand();
  const k=ease((t-.32)/1.17);
  text('全员离场，结算本轮',960,174,79,paper);
  const data=[['小麦',142,49],['你',42,163],['阿焰',164,34]];
  for(const [i,[name,prior,earned]] of data.entries()){
    const x=405+555*i,a=i===1,y=556-(a?53*k:0),c=a?gold:paper;
    layer(x,y,0,pop((t+.1-i*.09)/.4),()=>{
      box(-237,-183,474,366,43,a?'#ffdd8b':'#0c3433',a?paper:'#bedbca',5);
      text(name,0,-112,61,a?ink:mint);
      text(prior+' + '+earned,0,-22,60,a?ink:paper,{font:'Num'});
      text(prior+Math.round(earned*k),0,87,123,a?'#8a321a':c,{font:'Num'})
    });
  }
  if(t>=1.5){
    burst(t-1.5,960,386,51,1.1);
    layer(960,290,-.065,pop((t-1.48)/.28),()=>tag('胜利！',12,0,301,58,red,paper))
  }
  tag('有人累计满 200 分，总分最高者赢',960,896,1480,69,mint)
}
function social(t){
  bg(t<2?'navy':'teal',t);brand();const u=t%2,k=ease(u/.44);
  if(t<2){
    punch('打开链接，创建房间',960,210,99,gold);
    screen('lobby',960+920*(1-k),626,1300+u*45,u-1.51);
  }else{
    const w=921+u*32;
    screen('full',649-539*(1-k),555,w,u-1.45);
    punch('发个房间码',1489,353,101,paper,673);
    punch('最多 6 人',1481,559,128,gold,681);
    text('点邀请链接就能进房',1480,725,58,mint,{limit:690});
  }
}
function end(t){
  bg('teal',t);const k=smooth((t-3.43)/.58);
  rays(960,485,.085*Math.min(t,4),24,'rgba(255,213,133,'+(.11-.085*k)+')');
  if(k<1){
    flares(t);layer(960,0,0,1,()=>{
      [9,2,7,13,11,10,1].forEach((v,i)=>{
        const a=i-3,p=pop((t-.06*Math.abs(a))/.45);
        card(v,a*184,415+a*a*6+570*(1-p)+595*k,224,.14*a,1,false,(t-i*.13-.4)/1.1);
      })
    },1-k);
    layer(960,0,0,1,()=>text('这把，你敢翻到几分？',0,663,72,paper),1-k)
  }
  logo(960,lerp(143,643,k),lerp(.75,.48,k));
  layer(960,lerp(824,816,k),0,1,()=>{
    box(-718,-83,1436,166,83,gold,paper,5);
    text('enren.gamexliu.top',0,-4,114,ink,{font:'Num'});
    text('网页直接玩     /     2–6 人联机',0,161,51,paper);
  },smooth((t-.24)/.36));
  if(t<1.7)burst(t,960,430,42)
}
const scenes=[[0,hook],[4,title],[6,spin],[12,tutorial],[16,pair],[20,choice],[24,repeat],[28,special],[32,save],[38,press],[46,seven],[52,push],[56,win],[60,social],[64,end]];
function draw(t){
  const [start,scene]=scenes.findLast(([a])=>t>=a);
  const zoom=1+.017*(1-Math.cos((t-start)*1.35))*(1-smooth((t-66)/2));
  layer(960,540,0,zoom,()=>{g.translate(-960,-540);scene(t-start)});
  for(const [idx,[at]] of scenes.entries()){
    if(!idx||Math.abs(t-at)>.18)continue;
    const x=lerp(-400,2370,(t-at+.18)/.36);
    for(const [off,width,c] of [[0,214,gold],[-143,38,paper],[134,28,mint]]){
      const a=x+off;
      poly([[a-width/2+214,0],[a+width/2+214,0],[a+width/2-214,1080],[a-width/2-214,1080]],c)
    }
  }
}
module.exports={draw};
