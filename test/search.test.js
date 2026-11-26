// node test/search.test.js — 대표 질문이 기대한 카드를 1~2위로 찾는지 본다
global.window = {};
require('../data/articles.js'); require('../data/extra.js'); require('../data/faq.js');
const { search } = require('../search.js');
const W = global.window;
const cases = [
  ['식당 전자레인지에 팝콘 돌려먹어도 돼?', 'popcorn'],
  ['혼정때 모자 써도 되나', 'hat'],
  ['컵라면 먹어도 돼', 'ramen'],
  ['콜라 사와도 됨?', 'soda'],
  ['치킨 시켜먹기', 'delivery'],
  ['수업시간에 핸드폰', 'phone'],
  ['에어팟 껴도 돼?', 'watch'],
  ['여친 사귀어도 돼?', 'dating'],
  ['시험 늦잠 자서 늦으면', 'examlate'],
  ['시험중 물', 'examwater'],
  ['벌점 몇점부터 위험', 'points'],
  ['담배 걸리면', 'smoke'],
  ['12시 넘어서 방 나가기', 'midnight'],
  ['아침운동 빠지고 싶어', 'morning'],
  ['교복 안에 잠옷', 'pajama'],
  ['주말에 집 가도 돼?', 'sleepout'],
  ['염색 해도 됨?', 'hair'],
  ['학사경고 기준', 'warning'],
  ['혼정 언제야', 'honjeong'],
  ['면접 때문에 결석', 'contest'],
  ['식당 음식 방으로 가져가기', 'takeout'],
  ['과자 반입', 'snack'],
];
let fail = 0;
for (const [q, want] of cases) {
  const r = search(q, W.FAQ, W.ARTICLES, W.CATS, W.DOCS);
  const ids = r.cards.map(c => c.id);
  const rank = ids.indexOf(want);
  const ok = rank === 0 || rank === 1;
  if (!ok) fail++;
  console.log((ok ? 'ok  ' : 'FAIL') + ' ' + q + ' → ' + ids.slice(0, 3).join(', ') + ' | 조항 ' + r.arts.slice(0, 2).map(a => a.id).join(', '));
}
console.log(fail ? fail + '개 실패' : '전부 통과');
process.exit(fail ? 1 : 0);
