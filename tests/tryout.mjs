// 只检查本项目的主播牌表与补充判例。运行 node tests/tryout.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const spec = readFileSync(new URL('../docs/炉石主播局-总需求与更新日志.md', import.meta.url), 'utf8');
const rows = [...spec.matchAll(/^\| (\S+) \| (\d+) \| (\d+) \| (\S+) \|\r?$/gm)]
  .map(([,name,value,count,role]) => ({ name, value: +value, count: +count, role }));
const names = '戴佳伟 衣锦夜行 驴哥 神棍老师 安德罗妮 啦啦啦 狗贼 墨衣 方丈 春哥 瓦莉拉 王师傅 赤小兔 谭涛';
assert.deepEqual(rows.map(c => c.name), names.split(' '));
assert.deepEqual(rows.map(c => c.value), [13,12,11,10,9,8,7,6,5,4,3,2,1,0]);
assert.deepEqual(rows.map(c => c.count), [7,12,11,10,9,8,7,6,5,4,3,2,1,1]);
assert.equal(rows.reduce((n,c) => n + c.count, 0), 86);
const special = rows.filter(c => c.role === '同名免爆');
const patrons = rows.filter(c => c.role === '恩人');
assert.deepEqual(special.map(c => c.name), ['戴佳伟']);
assert.deepEqual(patrons.map(c => c.name), ['神棍老师','狗贼','王师傅']);
assert.equal(patrons.reduce((n,c) => n+c.count,0),19);
assert.equal(rows.filter(c => c.role === '普通').length,10);
const dai = special[0].value;
const isPatron = n => patrons.some(c => c.value === n);

// 给定合法旧牌列，只检查新主播牌能否留下，不模拟本体的发牌或回合。
function check(old, card, chance) {
  const duplicate = card !== dai && old.includes(card);
  const meeting = card === dai ? old.some(isPatron) : isPatron(card) && old.includes(dai);
  if (meeting || duplicate) return chance ? { kept:old, chance:false } : { bust:true };
  return { kept:[...old,card], chance };
}
const tally = cards => [cards.reduce((n,c) => n + c,0), new Set(cards).size];

let cases=0;
for (const a of rows) for (const b of rows) {
  // 谭涛和赤小兔各只有一张，不会在同一轮重复出现。
  if (a===b && a.count===1) continue;
  const pair=[a.value,b.value];
  const conflict = a===b && a.value!==13 || pair.includes(13) && pair.some(x=>[2,7,10].includes(x));
  for (const chance of [false,true]) {
    const expected = !conflict ? {kept:pair, chance} : chance ? {kept:[a.value], chance:false} : {bust:true};
    assert.deepEqual(check([a.value],b.value,chance),expected);
    cases++;
  }
}
let allDai = { kept: [], chance: true };
for (let i=1;i<=7;i++) {
  allDai=check(allDai.kept,13,allDai.chance);
  assert.equal(allDai.chance,true);
  assert.deepEqual(tally(allDai.kept),[13*i,1]);
}
assert.deepEqual(check([13,13],7,true),{kept:[13,13],chance:false});
assert.deepEqual(check([10,2],13,true),{kept:[10,2],chance:false});
assert.deepEqual(check([10,7,2],13,false),{bust:true});
assert.deepEqual(check([11,4],13,false),{kept:[11,4,13],chance:false});
const sevenCards=[13,13,12,11,9,8,4];
assert.deepEqual(tally(sevenCards),[70,6]);
const saved=check(sevenCards,2,true);
assert.deepEqual(saved,{kept:sevenCards,chance:false});
assert.deepEqual(check(saved.kept,10,saved.chance),{bust:true});
assert.deepEqual(tally(check(saved.kept,0,saved.chance).kept),[70,7]);
console.log('通过 14 位主播、86 张牌、19 张恩人牌核对。');
console.log('通过 '+cases+' 组有序双牌判定，另测七张戴佳伟、双向救场、弃牌和凑七。');
