// 검색: 일상어를 규정 낱말로 넓힌 뒤 낱말 + 두 글자 조각으로 점수를 매긴다.
(function (root) {
  // 질문에 이 말이 들어 있으면 → 이 낱말들도 같이 찾는다
  const SYN = {
    팝콘: ['과자'], 젤리: ['과자'], 초콜릿: ['과자'], 사탕: ['과자'], 쿠키: ['과자'], 스낵: ['과자'],
    라면: ['식사 대용', '라면'], 햇반: ['식사 대용'], 즉석: ['식사 대용'],
    콜라: ['탄산'], 사이다: ['탄산'], 환타: ['탄산'],
    배달: ['음식물', '반입'], 치킨: ['음식물', '반입'], 피자: ['음식물', '반입'], 택배: ['반입'],
    핸드폰: ['스마트폰', '휴대전화'], 휴대폰: ['스마트폰', '휴대전화'],
    아이폰: ['스마트폰'], 갤럭시: ['스마트폰'], 아이패드: ['태블릿', '노트북'], 태블릿: ['태블릿'], 랩탑: ['노트북'],
    에어팟: ['이어폰'], 버즈: ['이어폰'], 워치: ['스마트워치'],
    유튜브: ['영상'], 넷플릭스: ['영상'], 롤: ['게임'],
    연애: ['남녀관계', '교우 이상'], 사귀: ['남녀관계'], 커플: ['남녀관계'], 남친: ['남녀관계'], 여친: ['남녀관계'],
    스킨십: ['신체적'], 손잡: ['신체적'],
    담배: ['흡연'], 전자담배: ['흡연'], 
    커닝: ['부정행위'], 컨닝: ['부정행위'],
    늦잠: ['지각'], 늦게: ['지각'], 늦으: ['지각'],
    모자: ['복장', '드레스코드'], 후드: ['복장', '드레스코드'], 잠옷: ['잠옷'], 슬리퍼: ['슬리퍼'],
    머리: ['두발'], 염색: ['두발'], 파마: ['두발'], 화장: ['용의'],
    기숙사: ['생활관'], 호실: ['생활관'],
    외박: ['외박'], 외출: ['외출'],
    아프: ['보건', '질병'], 아파: ['보건', '질병'], 감기: ['보건', '질병'], 열나: ['보건', '질병'],
    벌점: ['상벌점', '벌점'], 상점: ['상점'], 장학금: ['장학'],
    중간고사: ['시험', '고사'], 기말고사: ['시험', '고사'], 시험: ['시험', '고사'],
    성적: ['성적', '학사'], 점수: ['점수'], 유급: ['진급'], 낙제: ['학사경고'],
    아침운동: ['심신수련'], 체조: ['심신수련'],
  };
  // 한 글자 낱말은 따로 떨어져 있을 때만 넓힌다 ('방송', '물품' 같은 말에 안 걸리게)
  const SINGLE = { 물: ['음료', '식음료'], 술: ['음주'], 방: ['호실', '생활관'], 집: ['귀가', '외박'], 옷: ['복장'], 폰: ['스마트폰', '휴대전화'] };
  const FILLER = /해도\s*돼|해도|돼요|되나요|되나|되냐|되는지|되는가|될까|돼|가능해|가능|할\s*수\s*있어|수\s*있어|있어|있나|있냐|어떻게|언제|뭐야|뭐|얼마나|얼마|괜찮아|괜찮|[?!.,~]/g;
  const PARTICLE = /(으로|중에|중|에서|에게|한테|이랑|랑|하고|까지|부터|은|는|이|가|을|를|에|도|만|의|로)$/;

  const compact = s => (s || '').replace(/\s+/g, '').toLowerCase();

  function parse(q) {
    const cleaned = (q || '').toLowerCase().replace(FILLER, ' ');
    const all = cleaned.split(/\s+/).map(t => t.replace(PARTICLE, ''));
    const toks = all.filter(t => t.length >= 2);
    const whole = compact(q);
    const exp = new Set();
    for (const k in SYN) if (whole.includes(k)) SYN[k].forEach(x => exp.add(compact(x)));
    for (const t of all) {
      const one = SINGLE[t] || (t.length === 2 && SINGLE[t[1]] && /[중에]/.test(t[0]) ? SINGLE[t[1]] : null);
      if (one) one.forEach(x => exp.add(x));
    }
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

  // 정리본 줄들 중 맞는 것 + (보조로) 조항
  function search(q, sections, articles, docs) {
    const T = parse(q);
    if (!T.toks.length && !T.exp.length && !T.bi.length) return { rows: [], arts: [] };
    const docName = Object.fromEntries((docs || []).map(d => [d.id, d.name]));
    const asksWhen = /언제|몇\s*시|시간/.test(q);

    const rows = [];
    for (const sec of sections) for (const b of sec.blocks) for (const it of (b.items || [])) {
      let sc = score(compact(it.t) + '|' + compact(it.n) + '|' + compact(it.k) + '|' + compact(b.h) + '|' + compact(sec.n), T);
      if (sc > 0 && asksWhen && it.m === 'info') sc += 1.5;
      if (sc > 0) rows.push({ sec, h: b.h, it, s: sc });
    }
    rows.sort((a, b) => b.s - a.s);
    const top = rows.length ? rows[0].s : 0;
    const keep = rows.filter(x => x.s >= Math.max(2.4, top * 0.45)).slice(0, 15);

    const arts = articles.map(a => {
      const head = compact(a.t) + '|' + compact(docName[a.doc]);
      return { a, s: score(head, T) * 1.5 + Math.min(score(compact(a.body.join(' ')), T), 12) };
    }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
    const topA = arts.length ? arts[0].s : 0;
    return { rows: keep, arts: arts.filter(x => x.s >= Math.max(3, topA * 0.5)).slice(0, 6).map(x => x.a) };
  }

  const api = { search, parse, compact };
  if (typeof module !== 'undefined') module.exports = api; else root.RuleSearch = api;
})(this);
