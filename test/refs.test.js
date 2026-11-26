// node test/refs.test.js — 정리본(현행, 2027 개정안)의 근거 문구가 원문에 글자 그대로 있는지 확인
global.window = {};
require('../data/articles.js'); require('../data/extra.js'); require('../data/drafts.js');
require('../data/rules.js'); require('../data/rules2027.js');
const A = Object.fromEntries(window.ARTICLES.map(a => [a.id, a]));
let bad = 0, n = 0;
const check = (where, [id, hl]) => {
  n++;
  if (!A[id]) { bad++; return console.log('조항 없음', where, id); }
  if (!A[id].body.join(' ').includes(hl)) { bad++; console.log('문구 없음', where, id, '|', hl); }
};
for (const [name, list] of [['현행', window.SECTIONS], ['2027', window.SECTIONS27]]) {
  const ids = new Set();
  let rows = 0;
  for (const s of list) {
    if (s.ref) { if (!window.SECTIONS.some(x => x.id === s.ref)) { bad++; console.log('ref 없음', s.id); } continue; }
    for (const b of s.blocks) {
      (b.r || []).forEach(r => check(name + ' ' + s.id + ' ' + b.h, r));
      (b.ladder || []).forEach(l => check(name + ' ' + s.id + ' ' + l[0], l[2]));
      (b.items || []).forEach(it => {
        rows++;
        if (ids.has(it.id)) { bad++; console.log('id 중복', it.id); }
        ids.add(it.id);
        if (it.c && !['new', 'chg', 'del'].includes(it.c)) { bad++; console.log('c 값?', it.id); }
        it.r.forEach(r => check(it.id, r));
      });
    }
  }
  console.log(name, '줄', rows);
}
console.log('근거', n, bad ? '문제 ' + bad : '전부 맞음');
process.exit(bad ? 1 : 0);
