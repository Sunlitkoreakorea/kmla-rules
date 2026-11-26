// node test/refs.test.js — 정리본의 근거 문구가 원문에 글자 그대로 있는지 확인
global.window = {};
require('../data/articles.js'); require('../data/extra.js'); require('../data/rules.js');
const A = Object.fromEntries(window.ARTICLES.map(a => [a.id, a]));
let bad = 0, n = 0; const ids = new Set();
const check = (where, [id, hl]) => {
  n++;
  if (!A[id]) { bad++; return console.log('조항 없음', where, id); }
  if (!A[id].body.join(' ').includes(hl)) { bad++; console.log('문구 없음', where, id, '|', hl); }
};
for (const s of window.SECTIONS) for (const b of s.blocks) {
  (b.r || []).forEach(r => check(s.id + ' 시간표', r));
  (b.ladder || []).forEach(l => check(s.id + ' ' + l[0], l[2]));
  (b.items || []).forEach(it => {
    if (ids.has(it.id)) { bad++; console.log('id 중복', it.id); }
    ids.add(it.id);
    it.r.forEach(r => check(it.id, r));
  });
}
console.log('줄', ids.size, '근거', n, bad ? '문제 ' + bad : '전부 맞음');
process.exit(bad ? 1 : 0);
