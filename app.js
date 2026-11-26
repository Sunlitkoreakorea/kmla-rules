(function () {
  const { FAQ, ARTICLES, DOCS, CATS, RuleSearch } = window;
  const ART = Object.fromEntries(ARTICLES.map(a => [a.id, a]));
  const DOC = Object.fromEntries(DOCS.map(d => [d.id, d]));
  const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
  const V = {
    ok: ['⭕', '가능'], no: ['❌', '안 됨'], cond: ['⚠️', '조건부'], info: ['ℹ️', '정보'], none: ['❓', '규정에 없음'],
  };
  const GROUPS = ['생활', '학업', '학교', '기타'];

  const view = document.getElementById('view');
  const input = document.getElementById('q');
  const clearBtn = document.getElementById('clear');

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enc = encodeURIComponent;

  function route() {
    const h = location.hash.slice(1);
    if (!h) return { r: 'home' };
    if (h === 'docs') return { r: 'docs' };
    const p = new URLSearchParams(h);
    if (p.has('q')) return { r: 'q', q: p.get('q') };
    if (p.has('c')) return { r: 'cat', id: p.get('c') };
    if (p.has('f')) return { r: 'card', id: p.get('f') };
    if (p.has('d')) return { r: 'doc', id: p.get('d') };
    if (p.has('a')) return { r: 'art', id: p.get('a'), h: p.get('h') || '' };
    return { r: 'home' };
  }

  const badge = v => `<span class="badge v-${v}">${V[v][1]}</span>`;
  const cardRow = f => `<li><a class="row" href="#f=${enc(f.id)}">${badge(f.v)}<div class="grow"><div class="t">${esc(f.q)}</div><div class="s">${esc(f.a)}</div></div></a></li>`;
  const srcLabel = a => {
    const d = DOC[a.doc];
    return `<span>${esc(d.name)}</span><span>${esc(a.no)} ${esc(a.t)}</span>${a.p ? `<span>${a.p}쪽</span>` : ''}`;
  };
  function markIn(text, hl) {
    if (!hl) return esc(text);
    const i = text.indexOf(hl);
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(hl) + '</mark>' + esc(text.slice(i + hl.length));
  }

  // 긴 문단은 형광펜 앞뒤만 남긴다
  function around(text, hl, pad = 70) {
    const i = text.indexOf(hl);
    if (text.length <= hl.length + pad * 2 + 20 || i < 0) return text;
    const s = Math.max(0, i - pad), e = Math.min(text.length, i + hl.length + pad);
    return (s > 0 ? '… ' : '') + text.slice(s, e) + (e < text.length ? ' …' : '');
  }

  function home() {
    document.title = '민사고 규정 찾기';
    const count = id => FAQ.filter(f => f.cat === id).length;
    return `<div class="cats">${CATS.map(c => `<a class="cat" href="#c=${c.id}"><span class="e">${c.e}</span><span class="n">${esc(c.n)}</span><span class="c">${count(c.id)}개</span></a>`).join('')}</div>`;
  }

  function cat(id) {
    const c = CAT[id];
    if (!c) return home();
    document.title = c.n + ' | 규정 찾기';
    return `<a class="back" href="#">← 처음</a><h1>${c.e} ${esc(c.n)}</h1><ul class="list">${FAQ.filter(f => f.cat === id).map(cardRow).join('')}</ul>`;
  }

  function results(q) {
    document.title = q + ' | 규정 찾기';
    const r = RuleSearch.search(q, FAQ, ARTICLES, CATS, DOCS);
    let html = '';
    if (r.cards.length) html += `<ul class="list">${r.cards.map(cardRow).join('')}</ul>`;
    if (r.arts.length) {
      html += `<h2>조항</h2><ul class="list">${r.arts.map(a => {
        const best = bestPara(a, q);
        return `<li><a class="row" href="#a=${enc(a.id)}"><div class="grow"><div class="t">${esc(a.t)}</div><div class="s">${esc(DOC[a.doc].name)} ${esc(a.no)}${best ? ' : ' + esc(best.slice(0, 70)) + (best.length > 70 ? '…' : '') : ''}</div></div></a></li>`;
      }).join('')}</ul>`;
    }
    if (!html) html = `<div class="empty">찾는 내용이 없어요<br><a href="#docs"><u>원문 직접 보기</u></a></div>`;
    return html;
  }

  // 검색어 조각이 가장 많이 들어 있는 문단
  function bestPara(a, q) {
    const c = RuleSearch.compact(q);
    const bi = [];
    for (let i = 0; i < c.length - 1; i++) bi.push(c.slice(i, i + 2));
    let best = '', top = 0;
    for (const p of a.body) {
      const pc = RuleSearch.compact(p);
      const s = bi.filter(b => pc.includes(b)).length;
      if (s > top) { top = s; best = p; }
    }
    return best;
  }

  function card(id) {
    const f = FAQ.find(x => x.id === id);
    if (!f) return home();
    document.title = f.q + ' | 규정 찾기';
    const quotes = f.refs.map(ref => {
      const a = ART[ref.id];
      if (!a) return '';
      const para = a.body.find(p => p.includes(ref.hl)) || a.body[0];
      const d = DOC[a.doc];
      return `<div class="quote"><p>${markIn(around(para, ref.hl), ref.hl)}</p>${d.st ? `<div class="warn">${esc(d.st)}</div>` : ''}<div class="src">${srcLabel(a)}<a href="#a=${enc(a.id)}&h=${enc(ref.hl)}">조항 전체 →</a></div></div>`;
    }).join('');
    const more = FAQ.filter(x => x.cat === f.cat && x.id !== f.id).slice(0, 4);
    return `<a class="back" href="#c=${f.cat}">← ${esc(CAT[f.cat].n)}</a>
      <h1>${esc(f.q)}</h1>
      <div class="verdict v-${f.v}">${V[f.v][0]} ${V[f.v][1]}</div>
      <p class="answer">${esc(f.a)}</p>
      ${quotes}
      ${more.length ? `<h2>같은 분야</h2><ul class="list">${more.map(cardRow).join('')}</ul>` : ''}`;
  }

  function docs() {
    document.title = '원문 | 규정 찾기';
    return `<a class="back" href="#">← 처음</a><h1>원문</h1>` + GROUPS.map(g => {
      const ds = DOCS.filter(d => d.group === g);
      if (!ds.length) return '';
      return `<h2>${g}</h2><ul class="list">${ds.map(d => `<li><a class="row" href="#d=${d.id}"><div class="grow"><div class="t">${esc(d.name)}</div><div class="s">${ARTICLES.filter(a => a.doc === d.id).length}개 조항${d.p ? `, ${d.p}쪽부터` : ''}${d.st ? `, ${esc(d.st)}` : ''}</div></div></a></li>`).join('')}</ul>`;
    }).join('');
  }

  function doc(id) {
    const d = DOC[id];
    if (!d) return docs();
    document.title = d.name + ' | 규정 찾기';
    let html = `<a class="back" href="#docs">← 원문</a><h1>${esc(d.name)}</h1>`;
    if (d.st) html += `<div class="meta">${esc(d.st)}</div>`;
    let ch = null, open = false;
    for (const a of ARTICLES.filter(x => x.doc === id)) {
      if (a.ch !== ch) {
        if (open) html += '</ul>';
        ch = a.ch;
        html += (ch ? `<div class="ch">${esc(ch)}</div>` : '') + '<ul class="list">';
        open = true;
      }
      html += `<li><a class="row" href="#a=${enc(a.id)}"><span class="no">${esc(a.no)}</span><div class="grow"><div class="t">${esc(a.t)}</div></div></a></li>`;
    }
    if (open) html += '</ul>';
    return html;
  }

  function art(id, hl) {
    const a = ART[id];
    if (!a) return docs();
    const d = DOC[a.doc];
    document.title = `${a.no} ${a.t} | 규정 찾기`;
    const cited = FAQ.filter(f => f.refs.some(r => r.id === id));
    const body = a.body.map(p => {
      const on = hl && p.includes(hl);
      return `<p${on ? ' class="on"' : ''}>${on ? markIn(p, hl) : esc(p)}</p>`;
    }).join('');
    return `<a class="back" href="#d=${a.doc}">← ${esc(d.name)}</a>
      <h1>${esc(a.no)} ${esc(a.t)}</h1>
      <div class="meta">${esc(d.name)}${a.ch ? ' ' + esc(a.ch) : ''}${a.p ? `, ${a.p}쪽` : ''}</div>
      ${d.st ? `<div class="meta" style="color:var(--cond)">${esc(d.st)}</div>` : ''}
      <div class="body" style="margin-top:14px">${body}</div>
      ${cited.length ? `<h2>이 조항으로 답한 질문</h2><ul class="list">${cited.map(cardRow).join('')}</ul>` : ''}`;
  }

  function render() {
    const r = route();
    if (r.r !== 'q' && document.activeElement !== input) input.value = '';
    if (r.r === 'q' && input.value !== r.q) input.value = r.q;
    clearBtn.hidden = !input.value;
    view.innerHTML =
      r.r === 'q' ? results(r.q) :
      r.r === 'cat' ? cat(r.id) :
      r.r === 'card' ? card(r.id) :
      r.r === 'docs' ? docs() :
      r.r === 'doc' ? doc(r.id) :
      r.r === 'art' ? art(r.id, r.h) : home();
    if (r.r === 'art' && r.h) {
      const on = view.querySelector('p.on');
      if (on) on.scrollIntoView({ block: 'center' });
      else window.scrollTo(0, 0);
    } else if (r.r !== 'q') window.scrollTo(0, 0);
  }

  let timer = 0;
  input.addEventListener('input', () => {
    clearBtn.hidden = !input.value;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const v = input.value.trim();
      const target = v ? '#q=' + enc(v) : location.pathname + location.search;
      if (route().r === 'q') history.replaceState(null, '', target); else history.pushState(null, '', target);
      render();
    }, 120);
  });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); });
  clearBtn.addEventListener('click', () => {
    input.value = '';
    history.replaceState(null, '', location.pathname + location.search);
    render();
    input.focus();
  });
  window.addEventListener('hashchange', render);
  window.addEventListener('popstate', render);
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement !== input) { e.preventDefault(); input.focus(); }
  });
  render();
})();
