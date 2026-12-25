'use strict';
const botRules=typeof module!=='undefined'?require('./table.js'):Rules;
// 两种风格使用同一份公开信息。只在发现已经翻开时才查看候选。
function decide(game,random=Math.random) {
  const {GOAL,points,clash,score,distinct}=botRules;
  const {turn,people,pending,options}=game;
  const self=people[turn];
  const careful=turn===1;
  const stopAt=careful?22:29;
  const value=cards=>points(cards,game.patrons)+cards.filter(c=>c.kind==='chance').length*11;
  function benefit(p,adding,removing) {
    const left=p.row.filter(c=>c!==removing);
    if(adding) {
      if(clash(left,adding,game.patrons)) {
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
  const hosts=self.row.filter(c=>c.kind==='cast').map(c=>c.value);
  const conflict=hosts.includes(13)?game.patrons.reduce((n,v)=>n+(v||1),0):
    hosts.some(v=>game.patrons.includes(v))?7:0;
  const danger=distinct(self.row)+conflict/14;
  const risk=protectedNow?0.1:Math.min(.72,danger*.09);
  function utility(m) {
    if(m.kind==='pick') {
      const card=options[m.index];
      if(['chance','cast','double'].includes(card.kind) || (card.kind==='add'&&card.value>0)) return benefit(self,card);
      if(!game.targets(card).length) return 0;
      return {discover:6,freeze:4,steal:8,triple:5,swap:5,drop:4,give:3,half:7}[card.kind]||4;
    }
    if(m.kind==='stop') {
      if(lead) return 1000;
      if(chase) return -1000;
      return bank>=stopAt ? 11+(bank-stopAt)*1.4:bank>12?0:-100;
    }
    if(m.kind==='single') return 7-risk*bank+(careful?0:3);
    const c=pending;
    const [a,b]=m.args.map(k=>game.ref(k));
    let u=0;
    switch(c.kind) {
      case 'steal':u=benefit(self,a.c)+net(a.p,benefit(a.p,null,a.c));break;
      case 'swap':u=net(a.p,benefit(a.p,b.c,a.c))+net(b.p,benefit(b.p,a.c,b.c));break;
      case 'drop':u=net(a.p,benefit(a.p,null,a.c));break;
      case 'give':u=benefit(self,null,a.c)+net(b.p,benefit(b.p,a.c));break;
      case 'discover':u=5;break;
      case 'freeze':u=a.p===self?(lead?100:bank>=stopAt?12:-8):12-score(a.p)*.58;break;
      case 'triple':u=a.p===self?(chase||protectedNow&&bank<10?10:-risk*bank):score(a.p)*.7-6-(a.p.row.some(x=>x.kind==='chance')?9:0);break;
      case 'chance':u=13;break;
      default: {
        const p=a?a.p:self;
        u=net(p,benefit(p,c));
        if(c.kind==='double') u+=8;
      }
    }
    return u;
  }
  let best=-Infinity,action;
  for(const m of game.moves()) {
    const rank=utility(m)+random()*3;
    if(rank>best) {best=rank;action=m}
  }
  return action;
}
if(typeof module!=='undefined') module.exports=decide;
