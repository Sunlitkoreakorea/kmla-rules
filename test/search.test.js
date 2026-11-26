// node test/search.test.js — 대표 질문이 기대한 카드를 3위 안에 찾는지 본다
global.window = {};
require('../data/articles.js'); require('../data/extra.js'); require('../data/drafts.js'); require('../data/rules.js'); require('../data/rules2027.js');
const { search } = require('../search.js');
const W = global.window;
const cases = [
  ['식당 전자레인지에 팝콘 돌려먹어도 돼?', 'food-snack'],
  ['혼정때 모자 써도 되나', 'dress-hat'],
  ['컵라면 먹어도 돼', 'food-meal'],
  ['콜라 사와도 됨?', 'food-soda'],
  ['치킨 시켜먹기', 'food-delivery'],
  ['수업시간에 핸드폰', 'dev-phone'],
  ['에어팟 껴도 돼?', 'dev-wear'],
  ['여친 사귀어도 돼?', 'love-dating'],
  ['시험 늦잠 자서 늦으면', 'exam-late'],
  ['시험중 물', 'exam-water'],
  ['벌점 몇점부터 위험', '@penalty'],
  ['담배 걸리면', 'dorm-alcohol'],
  ['12시 넘어서 방 나가기', 'dorm-room'],
  ['아침운동 빠지고 싶어', 'sick-morning'],
  ['교복 안에 잠옷', 'dress-pajama'],
  ['주말에 집 가도 돼?', 'out-weekend'],
  ['염색 해도 됨?', 'dress-hair'],
  ['학사경고 기준', 'grade-warning'],
  ['혼정 언제야', 'day-honjeong'],
  ['면접 때문에 결석', 'att-contest'],
  ['식당 음식 방으로 가져가기', 'food-takeout'],
  ['과자 반입', 'food-snack'],
];
let fail = 0;
for (const [q, want] of cases) {
  const r = search(q, W.SECTIONS, W.ARTICLES, W.DOCS);
  const ids = r.rows.map(x => x.it.id);
  // '@분야' 는 그 분야 줄이 3위 안에 있으면 통과
  const ok = want[0] === '@' ? r.rows.slice(0, 3).some(x => x.sec.id === want.slice(1)) : ids.slice(0, 3).includes(want);
  if (!ok) fail++;
  console.log((ok ? 'ok  ' : 'FAIL') + ' ' + q + ' → ' + ids.slice(0, 3).join(', ') + ' | 조항 ' + r.arts.slice(0, 2).map(a => a.id).join(', '));
}
// 2027안 기준 ({ ref } 분야는 현행을 가져다 씀)
const S27 = W.SECTIONS27.map(s => s.ref ? W.SECTIONS.find(x => x.id === s.ref) : s);
for (const [q, want] of [
  ['방에 전자레인지 둬도 돼?', 'dm-appl'], ['염색 해도 돼', 'dr-dye'], ['여친 사귀어도 돼?', 'l27-dating'],
  ['배달 음식 걸리면 몇점', 'f27-delivery'], ['혼정 때 뭐 입어', 'dr-hon'], ['선배가 심부름 시키면', 'r-senior'],
  ['드라이기 써도 돼?', 'dm-applok'], ['새벽에 폰 해도 돼?', 'v27-night'], ['시험중 물', 'exam-water'],
]) {
  const r = search(q, S27, W.ARTICLES, W.DOCS);
  const ids = r.rows.map(x => x.it.id);
  const ok = ids.slice(0, 3).includes(want);
  if (!ok) fail++;
  console.log((ok ? 'ok  ' : 'FAIL') + ' [2027] ' + q + ' → ' + ids.slice(0, 3).join(', '));
}
console.log(fail ? fail + '개 실패' : '전부 통과');
process.exit(fail ? 1 : 0);
