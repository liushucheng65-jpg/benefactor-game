'use strict';
// 三人主播局。纯逻辑与网页共用相同的结算函数。
const NAMES = ['你', '小麦', '阿焰'];
const CAST = ["谭涛","赤小兔","王师傅","瓦莉拉","春哥","方丈","墨衣","狗贼","啦啦啦","安德罗妮","神棍老师","驴哥","衣锦夜行","戴佳伟"];
const GOAL=200;
const PATRONS = [10, 7, 2];
const ACTIONS = [
  ['chance', '第二次机会', 3, '留在自己面前。自动挡一次爆炸，弃掉它和引爆的那张新牌。'],
  ['freeze', '冻结', 2, '指定一名对手立即停牌，锁定其当前得分。'],
  ['triple', '连翻三张', 2, '指定一名对手连续翻 3 张主播，逐张判定，离场即停。'],
  ['steal', '窃取', 3, '从一名对手面前拿走 1 张牌，放入自己面前。'],
  ['swap', '交换', 3, '选两名不同玩家，各拿 1 张牌互换。可以交换两名对手的牌。'],
  ['drop', '弃牌', 3, '弃掉任意玩家面前的 1 张牌，也可以去掉自己的减分牌。'],
  ['give', '转赠', 2, '把自己面前的 1 张牌交给一名对手。'],
  ['discover', '发现', 2, '翻开 2 张主播，选 1 张收下，另一张弃掉。这算加播的第一张，仍在场就再翻 1 张。'],
];
function shuffle(cards, random) {
  for (let i=cards.length-1; i>0; --i) {
    const j = Math.floor(random()*(i+1));
    [cards[i],cards[j]] = [cards[j],cards[i]];
  }
  return cards;
}
function decks(random=Math.random) {
  const cast=[], aids=[];
  let id=0;
  CAST.forEach((name,value)=>{
    const count=value===13?6:(value||1);
    for (let i=0;i<count;i++) cast.push({id:id++,kind:'cast',name,value});
  });
  for (const [kind,name,count,desc] of ACTIONS) {
    for(let i=0;i<count;i++) aids.push({id:id++,kind,name,desc});
  }
  for (const sign of [1,-1]) {
    for(const n of [2,4,6,8,10]) {
      const name=(sign===1?'+':'−')+n;
      aids.push({id:id++,kind:'add',value:sign*n,name,
        desc:sign===1?'给自己加 '+n+' 分。':'给一名对手减 '+n+' 分。'});
    }
  }
  aids.push({id:id++,kind:'double',name:'×2',desc:'自己的主播点数翻倍。'},
            {id:id++,kind:'half',name:'÷2',desc:'一名对手的主播点数减半，向下取整。'});
  return {cast:shuffle(cast, random),aids:shuffle(aids, random)};
}
const actors = row => row.filter(c=>c.kind==='cast');
const distinct = row => new Set(actors(row).map(c=>c.value)).size;
const describe = c => c.kind==='cast' ? c.name+'（'+c.value+'）' : c.name;
function clash(row,card) {
  if(card.kind!=='cast') return '';
  const v=card.value, values=actors(row).map(x=>x.value);
  if(v!==13 && values.includes(v)) return '同名';
  if(v===13 && values.some(n=>PATRONS.includes(n)) || PATRONS.includes(v) && values.includes(13)) return '恩人相遇';
  return '';
}
function points(row) {
  let raw=0, delta=0, rate=1;
  for (const c of row) {
    if(c.kind==='cast') raw+=c.value;
    if(c.kind==='add') delta+=c.value;
    if(c.kind==='double') rate*=2;
    if(c.kind==='half') rate/=2;
  }
  return Math.max(0, Math.floor(raw*rate)+delta)+(distinct(row)>=7?15:0);
}
const live = p => p.state==='live';
const score = p => p.state==='bust'?0:points(p.row);

class Table {
  constructor(random=Math.random) {
    this.random=random;
    this.history=[];
    this.events=[];
    this.phase='round';
    this.begin();
  }
  log(text,seat=-1) {
    this.events.push({text,seat,round:this.round});
  }
  begin() {
    if(this.phase!=='round') throw Error('本轮尚未结束');
    this.round=this.history.length+1;
    this.turn=(this.round-1)%3;
    this.tasks=[];
    this.options=[];
    this.trash=[];
    this.phase='turn';
    const {cast,aids}=decks(this.random);
    this.cast=cast;
    this.aids=aids;
    this.market=[aids.pop(),aids.pop()];
    this.people=NAMES.map((name,i)=>({name,i,row:[],state:'live'}));
    for(let k=0;k<3;k++) this.people[(this.turn+k)%3].row.push(cast.pop());
    this.log('第 '+this.round+' 轮开局，'+NAMES[this.turn]+'先手。');
  }
  totals() {
    return NAMES.map((_,i)=>this.history.reduce((n,h)=>n+h[i],0));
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
      case 'freeze': case 'triple': case 'half': return seats;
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
    if (this.phase==='discover') return [{kind:'pick',index:0},{kind:'pick',index:1}];
    if (this.phase!=='turn') return [];
    return [{kind:'single'},{kind:'stop'},...this.market.flatMap((c,slot)=>
      c?this.targets(c).map(args=>({kind:'aid',slot,args})):[])];
  }
  lock(p,state) {
    p.state=state;
    const why={bust:'爆炸',stop:'停牌',freeze:'被冻结'}[state];
    this.log(p.name+why+'，本轮 '+score(p)+' 分。',p.i);
  }
  receive(p,c) {
    const cause=clash(p.row,c);
    if(cause) {
      this.trash.push(c);
      const pos=p.row.findIndex(x=>x.kind==='chance');
      if(pos>=0) {
        this.trash.push(p.row.splice(pos,1)[0]);
        this.log(p.name+'触发'+cause+'，用第二次机会弃掉'+c.name+'。',p.i);
      } else {
        this.log(p.name+'遇到'+c.name+'，'+cause+'！',p.i);
        this.lock(p,'bust');
      }
      return;
    }
    const before=distinct(p.row);
    p.row.push(c);
    if(before<7 && distinct(p.row)>=7) this.log(p.name+'集齐七位，暂加 15 分，可继续翻牌。',p.i);
  }
  applyAid(slot,args) {
    const me=this.people[this.turn], c=this.market[slot];
    const [a,b]=args.map(t=>this.ref(t));
    const remove=({p,c})=>p.row.splice(p.row.indexOf(c),1)[0];
    const label=t=>t.p.name+'的'+describe(t.c);
    const log=msg=>this.log(me.name+msg,me.i);
    this.market[slot]=this.aids.pop()||null;
    if(!['chance','add','half','double'].includes(c.kind)) this.trash.push(c);
    switch(c.kind) {
      case 'freeze':
        log('对'+a.p.name+'使用冻结。');
        this.lock(a.p,'freeze');
        break;
      case 'triple':
        log('让'+a.p.name+'连翻三张。');
        this.tasks.push(a.p.i,a.p.i,a.p.i);
        break;
      case 'steal':
        log('窃取了'+label(a)+'。');
        this.receive(me,remove(a));
        break;
      case 'swap':
        log('交换了'+label(a)+'和'+label(b)+'。');
        remove(a);
        remove(b);
        this.receive(a.p,b.c);
        this.receive(b.p,a.c);
        break;
      case 'drop':
        log('弃掉了'+label(a)+'。');
        this.trash.push(remove(a));
        break;
      case 'give':
        log('把'+describe(a.c)+'送给'+b.p.name+'。');
        this.receive(b.p,remove(a));
        break;
      case 'discover':
        this.options=[this.cast.pop(),this.cast.pop()];
        this.phase='discover';
        log('发动发现，二选一。');
        this.tasks.push(me.i);
        return;
      default:
        log(a?'给'+a.p.name+'一张 '+c.name+'。':'拿到'+c.name+'。');
        this.receive(a?a.p:me,c);
    }
    this.tasks.push(me.i,me.i);
  }
  play(move) {
    const ok=this.moves().some(m=>m.kind===move.kind && m.slot===move.slot &&
      m.index===move.index && JSON.stringify(m.args)===JSON.stringify(move.args));
    if(!ok) throw Error('当前不能执行此操作');
    const me=this.people[this.turn];
    if(move.kind==='pick') {
      const chosen=this.options[move.index];
      this.trash.push(this.options[1-move.index]);
      this.options=[];
      this.log(me.name+'选了'+describe(chosen)+'。',me.i);
      this.receive(me,chosen);
    } else if(move.kind==='stop') this.lock(me,'stop');
    else if(move.kind==='single') this.tasks.push(this.turn);
    else {
      this.applyAid(move.slot,move.args);
      if(this.phase==='discover') return;
    }
    this.advance();
  }
  // 网页逐张展示强制翻牌。每翻一张都先处理救场、爆炸和凑七。
  draw() {
    if(this.phase!=='draw') throw Error('当前无需翻牌');
    const p=this.people[this.tasks.shift()],c=this.cast.pop();
    this.log(p.name+'翻到'+describe(c)+'。',p.i);
    this.receive(p,c);
    this.advance();
  }
  advance() {
    this.tasks=this.tasks.filter(i=>live(this.people[i]));
    if(this.tasks.length) {
      this.phase='draw';
      return;
    }
    if(!this.people.some(live)) {
      this.history.push(this.people.map(score));
      this.phase=this.totals().some(n=>n>=GOAL)?'over':'round';
      this.log('第 '+this.round+' 轮结算完成。');
      return;
    }
    do { this.turn=(this.turn+1)%3; } while(!live(this.people[this.turn]));
    this.phase='turn';
  }
}
const Rules={GOAL,NAMES,CAST,PATRONS,ACTIONS,decks,actors,distinct,describe,clash,points,live,score,Table};
if(typeof module!=='undefined') module.exports=Rules;
