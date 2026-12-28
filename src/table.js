'use strict';
// 2 至 6 人主播局。纯逻辑与网页共用相同的结算函数。
const NAMES = ['你', '吹哥', '戴神'];
const CAST = ["谭涛","赤小兔","王师傅","瓦莉拉","春哥","方丈","墨衣","狗贼","啦啦啦","安德罗妮","神棍老师","驴鸽","衣锦夜行","异灵术"];
const GOAL=200;
// 一局只转三次。服务端在完整名单展示结束后才发牌。
const SPIN_TURN_MS=1200, SPIN_PAUSE_MS=250, SPIN_HOLD_MS=3200;
const SPIN_MS=3*SPIN_TURN_MS+2*SPIN_PAUSE_MS+SPIN_HOLD_MS;
// 按人名等概率抽取，不消耗牌堆。数组顺序即转盘的三次落点。
function drawPatrons(random) {
  const pool=CAST.slice(0,13).map((_,value)=>value);
  return Array.from({length:3},()=>pool.splice(Math.floor(random()*pool.length),1)[0]);
}
const ACTIONS = [
  ['chance', '第二次机会', 2, '留在自己面前。自动挡一次爆炸，弃掉它和引爆的那张新牌。'],
  ['freeze', '冻结', 2, '指定一名在场玩家立即锁分，可以选自己。'],
  ['triple', '连翻三张', 2, '指定一名在场玩家连翻 3 张，可以选自己。主播和辅助牌都算。'],
  ['steal', '窃取', 2, '从一名对手面前拿走 1 张牌，放入自己面前。'],
  ['swap', '交换', 2, '选两名不同玩家，各拿 1 张牌互换。可以交换两名对手的牌。'],
  ['drop', '弃牌', 2, '弃掉任意玩家面前的 1 张牌，也可以去掉自己的减分牌。'],
  ['give', '转赠', 2, '把自己面前的 1 张牌交给一名对手。'],
  ['discover', '发现', 2, '翻开牌顶 2 张，选 1 张照常执行，另一张弃掉。'],
];
function shuffle(cards, random) {
  for (let i=cards.length-1; i>0; --i) {
    const j = Math.floor(random()*(i+1));
    [cards[i],cards[j]] = [cards[j],cards[i]];
  }
  return cards;
}
function makeDeck(random=Math.random) {
  const cards=[];
  let id=0;
  CAST.forEach((name,value)=>{
    const count=value===13?7:(value||1);
    for (let i=0;i<count;i++) cards.push({id:id++,kind:'cast',name,value});
  });
  for (const [kind,name,count,desc] of ACTIONS) {
    for(let i=0;i<count;i++) cards.push({id:id++,kind,name,desc});
  }
  for (const sign of [1,-1]) {
    for(const n of [2,4,6,8,10]) {
      const name=(sign===1?'+':'−')+n;
      cards.push({id:id++,kind:'add',value:sign*n,name,
        desc:sign===1?'给自己加 '+n+' 分。':'给一名对手减 '+n+' 分。'});
    }
  }
  cards.push({id:id++,kind:'double',name:'×2',desc:'自己的主播点数翻倍。'},
            {id:id++,kind:'half',name:'÷2',desc:'一名对手的主播点数减半，向下取整。'});
  return shuffle(cards,random);
}
const actors = row => row.filter(c=>c.kind==='cast');
const distinct = row => new Set(actors(row).map(c=>c.value)).size;
const describe = c => c.kind==='cast' ? c.name+'（'+c.value+'）' : c.name;
function clash(row,card,patrons) {
  if(card.kind!=='cast') return '';
  const v=card.value, values=actors(row).map(x=>x.value);
  if(v!==13 && values.includes(v)) return '同名';
  if(v===13 && values.some(n=>patrons.includes(n)) || patrons.includes(v) && values.includes(13)) return '恩人相遇';
  return '';
}
// 条件只依赖当前持牌。锁分、预览和电脑估值复用同一份羁绊表。
const BONDS=[
  {id:'seven',name:'炉山聚义',bonus:15,count:7},
  {id:'patrons',name:'恩人齐聚',bonus:10},
  {id:'mentor',name:'师徒',bonus:2,pair:[12,6]},
  {id:'dogs',name:'大狗小狗',bonus:8,pair:[8,0]},
  {id:'six',name:'6的',bonus:6,pair:[10,2]},
  {id:'luck',name:'运瓦技安',bonus:4,pair:[9,3]}
];
function bonds(row,patrons=[]){
  const held=new Set(actors(row).map(c=>c.value));
  return BONDS.filter(b=>{
    if(b.id==='patrons')return patrons.filter(v=>held.has(v)).length>=3;
    return b.pair?b.pair.every(v=>held.has(v)):held.size>=b.count;
  });
}
const bonusTotal=list=>list.reduce((sum,b)=>sum+b.bonus,0);
const bondText=list=>list.map(b=>b.name+' +'+b.bonus).join('、');
function points(row,patrons) {
  let raw=0, delta=0, rate=1;
  for (const c of row) {
    if(c.kind==='cast') raw+=c.value;
    if(c.kind==='add') delta+=c.value;
    if(c.kind==='double') rate*=2;
    if(c.kind==='half') rate/=2;
  }
  return Math.max(0, Math.floor(raw*rate)+delta)+bonusTotal(bonds(row,patrons));
}
const live = p => p.state==='live';
const score = p => p.state==='bust'?0:points(p.row,p.patrons);

class Table {
  constructor(random=Math.random,names=NAMES) {
    if(names.length<2||names.length>6) throw Error('需要 2 至 6 人');
    this.names=[...names];
    this.random=random;
    this.patrons=drawPatrons(random);
    this.deck=makeDeck(random);
    this.deckSize=this.deck.length;
    this.trash=[];
    this.history=[];
    this.events=[];
    this.phase='round';
    this.begin();
  }
  // 计分读取所属牌桌的当局名单。网络快照只在牌桌上发送一次，避免每个座位重复传输。
  bindPlayers() {
    for(const p of this.people)Object.defineProperty(p,'patrons',{configurable:true,get:()=>this.patrons});
    return this;
  }
  log(text,seat=-1,fx) {
    this.events.push({text,seat,round:this.round,fx});
  }
  begin() {
    if(this.phase!=='round') throw Error('本轮尚未结束');
    this.round=this.history.length+1;
    this.nextSeat=(this.round-1)%this.names.length;
    this.tasks=this.names.map((_,i)=>({seat:(this.nextSeat+i)%this.names.length,source:'deal'}));
    // 跨轮只回收场上牌，保留余牌顺序。洗回的唯一入口是 take()。
    for(const p of this.people||[]) this.trash.push(...p.row);
    this.options=[];
    this.pending=null;
    this.last=null;
    this.people=this.names.map((name,i)=>({name,i,row:[],state:'live'}));
    this.bindPlayers();
    if(this.round===1)this.log('本局恩人：'+this.patrons.map(v=>CAST[v]+'（'+v+'）').join('、')+'。');
    this.log('第 '+this.round+' 轮开局，'+this.names[this.nextSeat]+'先手。',-1,{kind:'start'});
    this.advance();
  }
  take() {
    if(!this.deck.length && this.trash.length) {
      this.deck=shuffle(this.trash.splice(0),this.random);
      this.log('牌堆已用完，弃牌洗回。',-1,{kind:'shuffle'});
    }
    return this.deck.pop();
  }
  totals() {
    return this.names.map((_,i)=>this.history.reduce((n,h)=>n+h[i],0));
  }
  // 只在全桌结算后更新本局单轮纪录。并列时保留每次达成的玩家和轮次。
  bestRounds() {
    let best=0;
    const result=[];
    this.history.forEach((scores,r)=>scores.forEach((points,i)=>{
      if(points<=0||points<best) return;
      if(points>best) {best=points;result.length=0}
      result.push({round:r+1,seat:i,points});
    }));
    return result;
  }
  // 只有在场者能成为目标。用 p + 座位或 c + 实体牌号区分同名牌。
  targets(card) {
    const players=this.people.filter(live);
    const other=players.filter(p=>p.i!==this.turn);
    const seats=other.map(p=>['p'+p.i]);
    const cards=list=>list.flatMap(p=>p.row.map(c=>['c'+c.id]));
    switch(card.kind) {
      case 'freeze': case 'triple': return players.map(p=>['p'+p.i]);
      case 'half': return seats;
      case 'add': return card.value<0?seats:[[]];
      case 'steal': return cards(other);
      case 'drop': return cards(players);
      case 'give': return cards([this.people[this.turn]]).flatMap(a=>seats.map(b=>a.concat(b)));
      case 'swap': return players.flatMap((p,i)=>cards([p]).flatMap(a=>
        cards(players.slice(i+1)).map(b=>a.concat(b))));
      default: return [[]];
    }
  }
  ref(code) {
    const i=Number(code.slice(1));
    if(code[0]==='p') return {p:this.people[i]};
    for (const p of this.people) {
      const c=p.row.find(x=>x.id===i);
      if(c) return {p,c};
    }
    throw Error('牌不在场上');
  }
  moves() {
    if(this.phase==='discover') return this.options.map((_,index)=>({kind:'pick',index}));
    if(this.phase==='target') return this.targets(this.pending).map(args=>({kind:'aid',args}));
    if(this.phase==='turn') return [{kind:'single'},{kind:'stop'}];
    return [];
  }
  lock(p,state) {
    p.state=state;
    const why={bust:'爆炸',stop:'停牌',freeze:'被冻结'}[state];
    this.log(p.name+why+'，本轮 '+score(p)+' 分。',p.i,state==='stop'?{kind:'stop'}:undefined);
  }
  receive(p,c,previous) {
    const cause=clash(p.row,c,this.patrons);
    if(cause) {
      this.trash.push(c);
      const pos=p.row.findIndex(x=>x.kind==='chance');
      const meeting=cause==='恩人相遇';
      const prior=actors(p.row).find(x=>meeting?(c.value===13?this.patrons.includes(x.value):x.value===13):x.value===c.value);
      const fx={kind:meeting?'meeting':'repeat',first:prior.value,second:c.value,saved:pos>=0};
      if(pos>=0) {
        this.trash.push(p.row.splice(pos,1)[0]);
        this.log(p.name+'触发'+cause+'，用第二次机会弃掉'+c.name+'。',p.i,fx);
      } else {
        this.log(p.name+'遇到'+c.name+'，'+cause+'！',p.i,fx);
        this.lock(p,'bust');
      }
      return;
    }
    const before=previous??(c.kind==='cast'?bonds(p.row,this.patrons):[]);
    p.row.push(c);
    if(c.kind!=='cast')return;
    const gained=bonds(p.row,this.patrons).filter(b=>!before.includes(b));
    if(!gained.length)return;
    const values=[...new Set(actors(p.row).map(x=>x.value))];
    const patrons=gained.some(b=>b.id==='patrons')?this.patrons.filter(v=>values.includes(v)).slice(0,3):undefined;
    this.log(p.name+'达成「'+bondText(gained)+'」，暂加 '+bonusTotal(gained)+' 分。',p.i,
      {kind:'bond',ids:gained.map(b=>b.id),values,patrons});
  }
  applyAid(c,args) {
    const me=this.people[this.turn];
    const [a,b]=args.map(t=>this.ref(t));
    const remove=({p,c})=>p.row.splice(p.row.indexOf(c),1)[0];
    const label=t=>t.p.name+'的'+describe(t.c);
    // 在移牌、判爆之前记录公开目标。交换的两张牌按原持有者分别标注。
    const log=msg=>this.log(me.name+msg,me.i,{
      kind:'aid',action:c.kind==='add'?'minus':c.kind,name:c.name,
      targets:(c.kind==='give'?[b]:b?[a,b]:[a]).map(t=>t.p.i),
      cards:[a,b].filter(t=>t?.c).map(t=>describe(t.c))
    });
    if(!['chance','add','half','double'].includes(c.kind)) this.trash.push(c);
    switch(c.kind) {
      case 'freeze':
        log('对'+(a.p===me?'自己':a.p.name)+'使用冻结。');
        this.lock(a.p,'freeze');
        break;
      case 'triple':
        log('让'+(a.p===me?'自己':a.p.name)+'连翻三张。');
        this.tasks.unshift(...Array.from({length:3},()=>({seat:a.p.i,source:'triple'})));
        break;
      case 'steal':
        log('窃取了'+label(a)+'。');
        this.receive(me,remove(a));
        break;
      case 'swap':{
        // 两人同时交换。换入同名实体牌时，持续有效的羁绊不应再次弹出。
        const oldA=bonds(a.p.row,this.patrons),oldB=bonds(b.p.row,this.patrons);
        log('交换了'+label(a)+'和'+label(b)+'。');
        remove(a);
        remove(b);
        this.receive(a.p,b.c,oldA);
        this.receive(b.p,a.c,oldB);
        break;
      }
      case 'drop':
        log('弃掉了'+label(a)+'。');
        this.trash.push(remove(a));
        break;
      case 'give':
        log('把'+describe(a.c)+'送给'+b.p.name+'。');
        this.receive(b.p,remove(a));
        break;
      default:
        if(a) log('给'+a.p.name+'一张 '+c.name+'。');
        this.receive(a?a.p:me,c);
    }
  }
  // 初始发牌、主动翻牌、连翻和发现选中的牌用同一条结算路径。
  resolve(c,source) {
    const p=this.people[this.turn];
    this.last={seat:p.i,card:c,source};
    this.log(p.name+(source==='pick'?'选择了':'翻到')+describe(c)+'。',p.i,{kind:'draw',card:c.kind,value:c.value,source});
    if(c.kind==='cast') {
      this.receive(p,c);
    } else if(c.kind==='discover') {
      // 先取候选，再弃置发现，避免洗回刚翻出的发现牌。
      this.options=[this.take(),this.take()].filter(Boolean);
      this.trash.push(c);
      if(this.options.length) {
        this.phase='discover';
        return;
      }
    } else {
      const choices=this.targets(c);
      if(choices.length===0) {
        this.log(c.name+'没有可选目标，直接弃掉。',p.i);
        this.trash.push(c);
      } else if(choices.length===1&&['freeze','triple','drop'].includes(c.kind)&&
                this.people.filter(live).length===1) {
        this.applyAid(c,choices[0]);
      } else if(choices[0].length) {
        this.pending=c;
        this.phase='target';
        return;
      } else this.applyAid(c,[]);
    }
    this.advance();
  }
  play(move) {
    const ok=this.moves().some(m=>m.kind===move.kind && m.index===move.index &&
      JSON.stringify(m.args)===JSON.stringify(move.args));
    if(!ok) throw Error('当前不能执行此操作');
    if(move.kind==='pick') {
      const [chosen]=this.options.splice(move.index,1);
      this.trash.push(...this.options.splice(0));
      this.resolve(chosen,'pick');
      return;
    }
    if(move.kind==='aid') {
      const card=this.pending;
      this.pending=null;
      this.applyAid(card,move.args);
    } else {
      // 被连翻的玩家可以选目标，但不能改变原本的行动顺序。
      this.nextSeat=(this.turn+1)%this.names.length;
      if(move.kind==='stop') this.lock(this.people[this.turn],'stop');
      else this.tasks.push({seat:this.turn,source:'single'});
    }
    this.advance();
  }
  draw() {
    if(this.phase!=='draw') throw Error('当前无需翻牌');
    const task=this.tasks.shift();
    const c=this.take();
    if(c) this.resolve(c,task.source);
    else {
      this.log('没有可翻的牌，结算剩余玩家。');
      this.people.filter(live).forEach(p=>this.lock(p,'stop'));
      this.advance();
    }
  }
  advance() {
    this.tasks=this.tasks.filter(t=>live(this.people[t.seat]));
    if(this.tasks.length) {
      this.turn=this.tasks[0].seat;
      this.phase='draw';
      return;
    }
    if(!this.people.some(live)) {
      this.history.push(this.people.map(score));
      this.phase=this.totals().some(n=>n>=GOAL)?'over':'round';
      this.log('第 '+this.round+' 轮结算完成。',-1,this.phase==='over'?{kind:'win'}:{kind:'round'});
      return;
    }
    this.turn=this.nextSeat;
    while(!live(this.people[this.turn])) this.turn=(this.turn+1)%this.names.length;
    this.phase='turn';
  }
}
const Rules={GOAL,SPIN_MS,NAMES,CAST,drawPatrons,BONDS,bonds,bonusTotal,bondText,ACTIONS,makeDeck,actors,distinct,describe,clash,points,live,score,Table};
if(typeof module!=='undefined') module.exports=Rules;
