(function () {
  const { SECTIONS, ARTICLES, DOCS, RuleSearch } = window;
  const ART = Object.fromEntries(ARTICLES.map(a => [a.id, a]));
  const DOC = Object.fromEntries(DOCS.map(d => [d.id, d]));
  const ROW = {};
  SECTIONS.forEach(s => s.blocks.forEach(b => (b.items || []).forEach(it => { ROW[it.id] = { sec: s, it }; })));
  const MK = { ok: ['○', '가능'], no: ['✕', '안 됨'], cond: ['△', '조건'], info: ['', '정보'], none: ['?', '원문 없음'] };
  const GROUPS = ['생활', '학업', '학교', '기타'];

  const view = document.getElementById('view');
  const nav = document.getElementById('nav');
  const input = document.getElementById('q');
  const clearBtn = document.getElementById('clear');

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enc = encodeURIComponent;

  function route() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (!h) return { r: 'all' };
    if (h === 'docs') return { r: 'docs' };
    if (SECTIONS.some(s => s.id === h)) return { r: 'all', sec: h };
    const p = new URLSearchParams(location.hash.slice(1));
    if (p.has('q')) return { r: 'q', q: p.get('q') };
    if (p.has('d')) return { r: 'doc', id: p.get('d') };
    if (p.has('a')) return { r: 'art', id: p.get('a'), h: p.get('h') || '' };
    return { r: 'all' };
  }

  // ── 조각들
  const mark = m => `<span class="mk mk-${m}" title="${MK[m][1]}">${MK[m][0]}</span>`;
  function hlIn(text, hl) {
    const i = hl ? text.indexOf(hl) : -1;
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(hl) + '</mark>' + esc(text.slice(i + hl.length));
  }
  function around(text, hl, pad = 70) {
    const i = text.indexOf(hl);
    if (i < 0 || text.length <= hl.length + pad * 2 + 20) return text;
    const s = Math.max(0, i - pad), e = Math.min(text.length, i + hl.length + pad);
    return (s > 0 ? '… ' : '') + text.slice(s, e) + (e < text.length ? ' …' : '');
  }
  function quote([id, hl]) {
    const a = ART[id];
    if (!a) return '';
    const d = DOC[a.doc];
    const para = a.body.find(p => p.includes(hl)) || a.body[0];
    return `<div class="quote"><p>${hlIn(around(para, hl), hl)}</p>
      <div class="src"><span>${esc(d.name)} ${esc(a.no)}${a.p ? `, ${a.p}쪽` : ''}</span>${d.st ? `<span class="warn">${esc(d.st)}</span>` : ''}<a href="#a=${enc(a.id)}&h=${enc(hl)}">원문 →</a></div></div>`;
  }
  const row = (it, label) => `<li class="rule" data-id="${it.id}">
      <button class="line" type="button" aria-expanded="false">${mark(it.m)}<span class="txt">${label ? `<span class="lab">${esc(label)}</span>` : ''}${esc(it.t)}${it.n ? `<span class="note">${esc(it.n)}</span>` : ''}</span></button>
      <div class="more" hidden></div></li>`;

  function block(b) {
    let html = `<h3>${esc(b.h)}</h3>`;
    if (b.time) {
      html += `<table class="time">${b.time.map(([t, w, p]) => `<tr><td class="t">${t}</td><td>${esc(w)}</td><td class="p">${esc(p)}</td></tr>`).join('')}</table>`;
      if (b.r) html += `<div class="srcline">${b.r.map(([id]) => { const a = ART[id]; return `<a href="#a=${enc(id)}">${esc(DOC[a.doc].name)} ${esc(a.no)} ${esc(a.t)} →</a>`; }).join('')}</div>`;
    } else if (b.ladder) {
      html += `<ol class="ladder">${b.ladder.map(([pt, w, ref], i) => `<li class="step s${i}"><a href="#a=${enc(ref[0])}&h=${enc(ref[1])}"><span class="pt">${esc(pt)}</span><span class="w">${esc(w)}</span></a></li>`).join('')}</ol>`;
    } else {
      html += `<ul class="rules">${b.items.map(it => row(it)).join('')}</ul>`;
    }
    return html;
  }

  // ── 화면
  function all() {
    document.title = '민사고 규정 정리';
    return SECTIONS.map(s => `<section class="sec" id="s-${s.id}"><h2><span class="e">${s.e}</span>${esc(s.n)}</h2>${s.blocks.map(block).join('')}</section>`).join('')
      + `<a class="tolink" href="#docs">규정 원문 전체 보기 →</a>`;
  }

  function results(q) {
    document.title = q + ' | 규정 정리';
    const r = RuleSearch.search(q, SECTIONS, ARTICLES, DOCS);
    let html = '';
    if (r.rows.length) html += `<ul class="rules">${r.rows.map(x => row(x.it, x.sec.n)).join('')}</ul>`;
    if (r.arts.length) {
      html += `<h3>원문에서</h3><ul class="plain">${r.arts.map(a => `<li><a href="#a=${enc(a.id)}"><b>${esc(a.no)} ${esc(a.t)}</b><span>${esc(DOC[a.doc].name)}</span></a></li>`).join('')}</ul>`;
    }
    return html || `<div class="empty">찾는 내용이 없어요</div>`;
  }

  function docs() {
    document.title = '원문 | 규정 정리';
    return `<a class="back" href="#">← 정리본</a><h2>원문</h2>` + GROUPS.map(g => {
      const ds = DOCS.filter(d => d.group === g);
      return ds.length ? `<h3>${g}</h3><ul class="plain">${ds.map(d => `<li><a href="#d=${d.id}"><b>${esc(d.name)}</b><span>${ARTICLES.filter(a => a.doc === d.id).length}개 조항${d.p ? `, ${d.p}쪽` : ''}${d.st ? `, ${esc(d.st)}` : ''}</span></a></li>`).join('')}</ul>` : '';
    }).join('');
  }

  function doc(id) {
    const d = DOC[id];
    if (!d) return docs();
    document.title = d.name + ' | 규정 정리';
    let html = `<a class="back" href="#docs">← 원문</a><h2>${esc(d.name)}</h2>`, ch = null, open = false;
    for (const a of ARTICLES.filter(x => x.doc === id)) {
      if (a.ch !== ch) {
        if (open) html += '</ul>';
        ch = a.ch; open = true;
        html += (ch ? `<h3>${esc(ch)}</h3>` : '') + '<ul class="plain">';
      }
      html += `<li><a href="#a=${enc(a.id)}"><b><span class="no">${esc(a.no)}</span>${esc(a.t)}</b></a></li>`;
    }
    return html + (open ? '</ul>' : '');
  }

  function art(id, hl) {
    const a = ART[id];
    if (!a) return docs();
    const d = DOC[a.doc];
    document.title = `${a.no} ${a.t} | 규정 정리`;
    const used = Object.values(ROW).filter(x => x.it.r.some(r => r[0] === id));
    return `<a class="back" href="javascript:history.back()">← 뒤로</a>
      <h2>${esc(a.no)} ${esc(a.t)}</h2>
      <div class="meta"><a href="#d=${a.doc}">${esc(d.name)}</a>${a.ch ? ` ${esc(a.ch)}` : ''}${a.p ? `, ${a.p}쪽` : ''}</div>
      ${d.st ? `<div class="meta warn">${esc(d.st)}</div>` : ''}
      <div class="body">${a.body.map(p => { const on = hl && p.includes(hl); return `<p${on ? ' class="on"' : ''}>${on ? hlIn(p, hl) : esc(p)}</p>`; }).join('')}</div>
      ${used.length ? `<h3>이 조항으로 정리한 줄</h3><ul class="rules">${used.map(x => row(x.it, x.sec.n)).join('')}</ul>` : ''}`;
  }

  // ── 목차
  function buildNav() {
    nav.innerHTML = SECTIONS.map(s => `<a href="#${s.id}" data-sec="${s.id}"><span class="e">${s.e}</span>${esc(s.n)}</a>`).join('')
      + `<a href="#docs" class="docs-link">원문</a>`;
  }
  function setActive(id) {
    nav.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.dataset.sec === id));
    const on = nav.querySelector('a.on');
    // 가로 탭일 때만 켜진 탭을 가운데로 (페이지는 안 움직이게 nav만 굴린다)
    if (on && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2 });
  }
  // 머리 바로 아래에 걸린 분야를 목차에 표시
  let spyOn = false, ticking = false, current = null;
  function spyCheck() {
    ticking = false;
    if (!spyOn) return;
    const lineY = document.querySelector('.head').offsetHeight + 40;
    let id = null;
    view.querySelectorAll('.sec').forEach(s => { if (s.getBoundingClientRect().top <= lineY) id = s.id.slice(2); });
    id = id || SECTIONS[0].id;
    if (id !== current) { current = id; setActive(id); }
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(spyCheck); } }, { passive: true });
  function watchSections() { spyOn = true; current = null; spyCheck(); }

  // ── 그리기
  let lastMode = '';
  function render() {
    const r = route();
    if (r.r !== 'q' && document.activeElement !== input) input.value = '';
    if (r.r === 'q' && input.value !== r.q) input.value = r.q;
    clearBtn.hidden = !input.value;
    document.body.classList.toggle('searching', r.r === 'q');

    const mode = r.r === 'all' ? 'all' : r.r + ':' + (r.id || r.q || '');
    if (mode !== lastMode || r.r === 'q') {
      view.innerHTML = r.r === 'q' ? results(r.q) : r.r === 'docs' ? docs() : r.r === 'doc' ? doc(r.id) : r.r === 'art' ? art(r.id, r.h) : all();
      lastMode = mode;
      if (r.r === 'all') watchSections(); else { spyOn = false; setActive(null); }
      if (r.r === 'q') { const first = view.querySelector('.rule'); if (first) toggle(first, true); }
    }
    if (r.r === 'all') {
      const target = r.sec ? document.getElementById('s-' + r.sec) : null;
      if (target) { target.scrollIntoView(); current = r.sec; setActive(r.sec); } else if (!r.sec) window.scrollTo(0, 0);
    } else if (r.r === 'art' && r.h) {
      const on = view.querySelector('p.on');
      if (on) on.scrollIntoView({ block: 'center' }); else window.scrollTo(0, 0);
    } else window.scrollTo(0, 0);
  }

  function toggle(li, force) {
    const more = li.querySelector('.more');
    const open = force != null ? force : more.hidden;
    if (open && !more.innerHTML) more.innerHTML = ROW[li.dataset.id].it.r.map(quote).join('');
    more.hidden = !open;
    li.classList.toggle('open', open);
    li.querySelector('.line').setAttribute('aria-expanded', open);
  }
  view.addEventListener('click', e => {
    const line = e.target.closest('.line');
    if (line) toggle(line.closest('.rule'));
  });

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

  buildNav();
  render();
})();
