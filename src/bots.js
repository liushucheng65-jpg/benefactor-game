'use strict';
const botRules=typeof module!=='undefined'?require('./table.js'):Rules;
// 两种风格使用同一份公开信息。只在发现已经翻开时才查看候选。
function decide(game,random=Math.random) {
  const {GOAL,points,clash,score,distinct,live}=botRules;
  const {turn,people,market,options}=game;
  const self=people[turn];
  const careful=turn===1;
  const stopAt=careful?22:29;
  const value=cards=>points(cards)+cards.filter(c=>c.kind==='chance').length*11;
  function benefit(p,adding,removing) {
    const left=p.row.filter(c=>c!==removing);
    if(adding) {
      if(clash(left,adding)) {
        const safe=left.findIndex(c=>c.kind==='chance');
        if(safe<0) return -value(p.row)-8;
        left.splice(safe,1);
      } else left.push(adding);
    }
    return value(left)-value(p.row);
  }
  const net=(p,gain)=>p===self?gain:-gain*(careful?0.42:0.68);
  const totals=game.totals();
  const bank=score(self);
  const protectedNow=self.row.some(c=>c.kind==='chance');
  const rivals=people.filter(p=>p!==self);
  const chasing=Math.max(...rivals.map(p=>totals[p.i]+score(p)));
  const chase=chasing>=GOAL && chasing>totals[turn]+bank;
  const lead=totals[turn]+bank>=GOAL && !chase;
  const danger=distinct(self.row)+(self.row.some(c=>c.kind==='cast'&&c.value===13)?1.3:0);
  const risk=protectedNow?0.1:Math.min(.72,danger*.09);
  function utility(m) {
    if(m.kind==='pick') return benefit(self,options[m.index]);
    if(m.kind==='stop') {
      if(lead) return 1000;
      if(chase) return -1000;
      return bank>=stopAt ? 11+(bank-stopAt)*1.4:bank>12?0:-100;
    }
    if(m.kind==='single') return 7-risk*bank;
    const c=market[m.slot];
    const [a,b]=m.args.map(k=>game.ref(k));
    let u=0;
    switch(c.kind) {
      case 'steal':u=benefit(self,a.c)+net(a.p,benefit(a.p,null,a.c));break;
      case 'swap':u=net(a.p,benefit(a.p,b.c,a.c))+net(b.p,benefit(b.p,a.c,b.c));break;
      case 'drop':u=net(a.p,benefit(a.p,null,a.c));break;
      case 'give':u=benefit(self,null,a.c)+net(b.p,benefit(b.p,a.c));break;
      case 'discover':u=5;break;
      case 'freeze':u=12-score(a.p)*.58;break;
      case 'triple':u=score(a.p)*.7-6-(a.p.row.some(x=>x.kind==='chance')?9:0);break;
      case 'chance':u=13;break;
      default: {
        const p=a?a.p:self;
        u=net(p,benefit(p,c));
        if(c.kind==='double') u+=8;
      }
    }
    return u+7-risk*(bank+6)*(careful?2.15:1.55);
  }
  let best=-Infinity,action;
  for(const m of game.moves()) {
    const rank=utility(m)+random()*3;
    if(rank>best) {best=rank;action=m}
  }
  return action;
}
if(typeof module!=='undefined') module.exports=decide;
