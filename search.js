// 검색: 일상어를 규정 낱말로 넓힌 뒤 낱말 + 두 글자 조각으로 점수를 매긴다.
(function (root) {
  // 질문에 이 말이 들어 있으면 → 이 낱말들도 같이 찾는다
  const SYN = {
    팝콘: ['과자'], 젤리: ['과자'], 초콜릿: ['과자'], 사탕: ['과자'], 쿠키: ['과자'], 스낵: ['과자'],
    라면: ['식사 대용', '라면'], 햇반: ['식사 대용'], 즉석: ['식사 대용'],
    콜라: ['탄산'], 사이다: ['탄산'], 환타: ['탄산'],
    배달: ['음식물', '반입'], 치킨: ['음식물', '반입'], 피자: ['음식물', '반입'], 택배: ['반입'],
    폰: ['스마트폰', '휴대전화', '스마트기기'], 핸드폰: ['스마트폰', '휴대전화'], 휴대폰: ['스마트폰', '휴대전화'],
    아이폰: ['스마트폰'], 갤럭시: ['스마트폰'], 아이패드: ['태블릿', '노트북'], 태블릿: ['태블릿'], 랩탑: ['노트북'],
    에어팟: ['이어폰'], 버즈: ['이어폰'], 워치: ['스마트워치'],
    유튜브: ['영상'], 넷플릭스: ['영상'], 롤: ['게임'],
    연애: ['남녀관계', '교우 이상'], 사귀: ['남녀관계'], 커플: ['남녀관계'], 남친: ['남녀관계'], 여친: ['남녀관계'],
    스킨십: ['신체적'], 손잡: ['신체적'],
    담배: ['흡연'], 전자담배: ['흡연'], 술: ['음주'],
    커닝: ['부정행위'], 컨닝: ['부정행위'],
    늦잠: ['지각'], 늦게: ['지각'], 늦으: ['지각'],
    모자: ['복장', '드레스코드'], 후드: ['복장', '드레스코드'], 옷: ['복장'], 잠옷: ['잠옷'], 슬리퍼: ['슬리퍼'],
    머리: ['두발'], 염색: ['두발'], 파마: ['두발'], 화장: ['용의'],
    기숙사: ['생활관'], 호실: ['생활관'], 방: ['생활관', '호실'],
    집: ['귀가', '외박'], 외박: ['외박'], 외출: ['외출'],
    아프: ['보건', '질병'], 아파: ['보건', '질병'], 감기: ['보건', '질병'], 열나: ['보건', '질병'],
    벌점: ['상벌점', '벌점'], 상점: ['상점'], 장학금: ['장학'],
    중간고사: ['시험', '고사'], 기말고사: ['시험', '고사'], 시험: ['시험', '고사'],
    성적: ['성적', '학사'], 점수: ['점수'], 유급: ['진급'], 낙제: ['학사경고'],
    아침운동: ['심신수련'], 체조: ['심신수련'],
  };
  const FILLER = /해도\s*돼|해도|돼요|되나요|되나|되냐|되는지|되는가|될까|돼|가능해|가능|할\s*수\s*있어|수\s*있어|있어|있나|있냐|어떻게|언제|뭐야|뭐|얼마나|얼마|괜찮아|괜찮|[?!.,~]/g;
  const PARTICLE = /(으로|에서|에게|한테|이랑|랑|하고|까지|부터|은|는|이|가|을|를|에|도|만|의|로)$/;

  const compact = s => (s || '').replace(/\s+/g, '').toLowerCase();

  function parse(q) {
    const cleaned = (q || '').toLowerCase().replace(FILLER, ' ');
    const toks = cleaned.split(/\s+/).map(t => t.replace(PARTICLE, '')).filter(t => t.length >= 2);
    const whole = compact(q);
    const exp = new Set();
    for (const k in SYN) if (whole.includes(k)) SYN[k].forEach(x => exp.add(compact(x)));
    const c = compact(cleaned);
    const bi = new Set();
    for (let i = 0; i < c.length - 1; i++) bi.add(c.slice(i, i + 2));
    return { toks, exp: [...exp], bi: [...bi] };
  }

  function score(text, T) {
    let s = 0;
    for (const t of T.toks) if (text.includes(t)) s += 3;
    for (const e of T.exp) if (text.includes(e)) s += 2;
    let b = 0;
    for (const g of T.bi) if (text.includes(g)) b++;
    return s + b * 0.6;
  }

  function search(q, faq, articles, cats, docs) {
    const T = parse(q);
    if (!T.toks.length && !T.exp.length && T.bi.length < 1) return { cards: [], arts: [], terms: [] };
    const catName = Object.fromEntries((cats || []).map(c => [c.id, c.n]));
    const docName = Object.fromEntries((docs || []).map(d => [d.id, d.name]));

    // '언제, 몇 시, 시간' 을 물으면 정보 카드를 조금 올린다
    const asksWhen = /언제|몇\s*시|시간/.test(q);
    const cards = faq.map(f => {
      let s = score(compact(f.q) + '|' + compact(f.a) + '|' + compact(f.k) + '|' + compact(catName[f.cat]), T);
      if (s > 0 && asksWhen && f.v === 'info') s += 1.5;
      return { f, s };
    })
      .filter(x => x.s > 0).sort((a, b) => b.s - a.s);
    const topC = cards.length ? cards[0].s : 0;
    const keepC = cards.filter(x => x.s >= Math.max(2.4, topC * 0.45)).slice(0, 12).map(x => x.f);

    const arts = articles.map(a => {
      const head = compact(a.t) + '|' + compact(docName[a.doc]);
      const body = compact(a.body.join(' '));
      return { a, s: score(head, T) * 1.5 + Math.min(score(body, T), 12) };
    }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
    const topA = arts.length ? arts[0].s : 0;
    const keepA = arts.filter(x => x.s >= Math.max(3, topA * 0.5)).slice(0, 8).map(x => x.a);

    return { cards: keepC, arts: keepA, terms: [...T.toks, ...T.exp] };
  }

  const api = { search, parse, compact };
  if (typeof module !== 'undefined') module.exports = api; else root.RuleSearch = api;
})(this);
