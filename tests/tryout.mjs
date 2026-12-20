// node tests/tryout.mjs [每组轮数]。只作规则检查和同牌序对照，不模拟真实玩家胜率。
import assert from 'node:assert/strict';

const isGuest = n => n >= 1 && n <= 4;
const countGuests = row => row.filter(isGuest).length;
function conflict(row, card) {
  if (row.includes(card)) return 'duplicate';
  if (card === 13 && row.some(isGuest) || isGuest(card) && row.includes(13)) return 'meeting';
}
function score(row) {
  return row.reduce((a,b) => a + b, 0) + (countGuests(row) >= 3 ? 13 : 0) + (row.length === 7 ? 7 : 0);
}
function receive(player, draw, count) {
  for (let i = 0; i < count; i++) {
    const card = draw();
    const bust = conflict(player.row, card);
    player.row.push(card);
    if (bust || player.row.length === 7) {
      player.end = bust || 'full';
      return;
    }
  }
}
function resolve(active, picks, guest, draw, penalty) {
  const grabs = picks.filter(x => x === 2).length;
  for (const [i,p] of active.entries()) {
    if (picks[i] === 0) p.end = 'bank';
    else if (picks[i] === 1) receive(p, draw, 1);
    else if (grabs === 1) receive(p, () => guest, 1);
    else receive(p, draw, penalty);
  }
  return grabs >= 2;
}
const earned = p => ['full','bank'].includes(p.end) ? score(p.row) : 0;

// 穷举所有有序两张牌，另测第七张、撞麦中止、下播与不同玩家各自判定。
for (let a=1; a<=13; a++) for (let b=1; b<=13; b++) {
  const expected = a === b ? 'duplicate' :
    Math.max(a,b) === 13 && Math.min(a,b) <= 4 ? 'meeting' : undefined;
  assert.equal(conflict([a], b), expected);
}
assert.equal(score([4,3,1]),21);
assert.equal(score([1,2,3,4]),23);
assert.equal(score([1,2,3,5,6,7,8]),52);
assert.equal(score([13,8]),21);
const players = [[13,8],[3],[1,2,3,5,6,7],[4,3,1],[9]].map(row => ({row}));
const cards = [3,8,13,11];
resolve(players,[2,0,2,2,1],12,() => cards.shift(),2);
assert.deepEqual(players.map(p=>p.end), ['meeting','bank','full','meeting',undefined]);
assert.deepEqual(players.map(earned), [0,3,52,0,0]);
assert.equal(cards.length,0);
const solo = [{row:[13]},{row:[4]}];
resolve(solo,[2,0],4,() => assert.fail('独抢不摸暗牌'),2);
assert.deepEqual(solo.map(earned),[0,4]);
console.log('通过 169 对有序牌及计分、撞麦、下播、独抢断言');

function shuffle(seed) {
  const cards = Array.from({length:52}, (_,i) => i%13+1);
  for (let i=51; i>0; i--) {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    const j = Math.floor((seed/4294967296) * (i+1));
    [cards[i],cards[j]] = [cards[j],cards[i]];
  }
  return cards;
}
function trial(size, penalty, limit, rounds) {
  let bust=0, meetings=0, full=0, bonus=0, clashes=0, points=0, steps=0, maxDrawn=0;
  for (let seed=1; seed<=rounds; seed++) {
    const deck=shuffle(seed);
    const draw=() => { assert.ok(deck.length); return deck.pop(); };
    const table=Array.from({length:size}, () => ({row:[draw()]}));
    let active=table;
    let beat=0;
    while (active.length) {
      assert.ok(++beat <= 6);
      const guest = active.length >= 2 ? draw() : null;
      const picks=active.map(({row}) => {
        if (score(row) >= limit) return 0;
        if (guest && !conflict(row,guest) && (limit===Infinity || guest >= 9 || isGuest(guest) && countGuests(row) === 2)) return 2;
        return 1;
      });
      if (resolve(active,picks,guest,draw,penalty)) clashes++;
      active=active.filter(p => !p.end);
    }
    steps+=beat;
    maxDrawn=Math.max(maxDrawn,52-deck.length);
    for (const p of table) {
      assert.ok(p.row.length<=7);
      points+=earned(p);
      if (!earned(p)) bust++;
      if (p.end==='meeting') meetings++;
      if (p.end==='full') full++;
      if (earned(p) && countGuests(p.row)>=3) bonus++;
    }
  }
  assert.ok(maxDrawn<=7*size+6);
  const avg = x=>(x/(size*rounds)).toFixed(2);
  const pct = x=>avg(x*100)+'%';
  return [size,limit===Infinity?'冲七':limit,penalty,pct(bust),pct(meetings),pct(full),pct(bonus),avg(points),
    (clashes/rounds).toFixed(2),(steps/rounds).toFixed(2),maxDrawn].join(' | ');
}
const rounds=Number(process.argv[2]??20000);
assert.ok(Number.isSafeInteger(rounds) && rounds>0);
console.log('人数 | 停分 | 撞麦抽数 | 爆炸 | 其中相遇(占全体) | 满场 | 恩人奖励 | 均分 | 每轮撞麦次数 | 每轮选择次数 | 最多用牌');
for (const size of [2,3,4,5,6]) for (const limit of [21,30,Infinity]) for (const penalty of [1,2])
  console.log(trial(size,penalty,limit,rounds));
