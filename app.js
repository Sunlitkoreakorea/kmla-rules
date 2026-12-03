(function () {
  const { SECTIONS, SECTIONS27, ARTICLES, DOCS, RuleSearch } = window;
  const ART = Object.fromEntries(ARTICLES.map(a => [a.id, a]));
  const DOC = Object.fromEntries(DOCS.map(d => [d.id, d]));
  const ROW = {};
  [SECTIONS, SECTIONS27].forEach(list => list.forEach(s => (s.blocks || []).forEach(b => (b.items || []).forEach(it => { ROW[it.id] = { sec: s, it }; }))));
  // 2027안에서 { ref } 분야는 현행 분야를 그대로 가져다 쓴다
  const S27 = SECTIONS27.map(s => s.ref ? Object.assign({}, SECTIONS.find(x => x.id === s.ref), { note: s.note, same: true }) : s);
  const TAG = { new: '새로', chg: '바뀜', del: '없어짐' };
  const KEY = 'kmla-rules:mode';
  let mode27 = false, onlyChg = false;
  try { mode27 = localStorage.getItem(KEY) === '27'; } catch (e) { /* 저장 못 해도 현행으로 */ }
  const secs = () => (mode27 ? S27 : SECTIONS);
  // 줄 왼쪽 글자 표시. 원문을 못 구한 줄은 '미확인'
  const MK = { ok: '허용', no: '금지', cond: '조건', info: '참고', none: '미확인' };
  const GROUPS = ['생활', '학업', '학교', '기타', '2027 개정안'];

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
    if (secs().some(s => s.id === h)) return { r: 'all', sec: h };
    const p = new URLSearchParams(location.hash.slice(1));
    if (p.has('q')) return { r: 'q', q: p.get('q') };
    if (p.has('d')) return { r: 'doc', id: p.get('d') };
    if (p.has('a')) return { r: 'art', id: p.get('a'), h: p.get('h') || '' };
    return { r: 'all' };
  }

  // ── 조각들
  const mark = m => `<span class="mk mk-${m}">${MK[m]}</span>`;
  const num = s => String(secs().findIndex(x => x.id === s.id) + 1).padStart(2, '0');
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
  const tag = c => (c ? `<span class="tag tag-${c}">${TAG[c]}</span>` : '');
  const row = (it, label) => `<li class="rule${it.c === 'del' ? ' del' : ''}" data-id="${it.id}">
      <button class="line" type="button" aria-expanded="false">${mark(it.m)}<span class="txt">${label ? `<span class="lab">${esc(label)}</span>` : ''}<span class="t">${esc(it.t)}</span>${tag(it.c)}${it.n ? `<span class="note">${esc(it.n)}</span>` : ''}</span></button>
      <div class="more" hidden></div></li>`;

  const srcline = r => `<div class="srcline">${r.map(([id]) => { const a = ART[id]; return `<a href="#a=${enc(id)}">${esc(DOC[a.doc].name)} ${esc(a.no)} ${esc(a.t)} →</a>`; }).join('')}</div>`;
  function block(b) {
    let html = `<h3>${esc(b.h)}${tag(b.c)}</h3>`;
    if (b.time) {
      html += `<table class="time">${b.time.map(([t, w, p]) => `<tr><td class="t">${t}</td><td>${esc(w)}</td><td class="p">${esc(p)}</td></tr>`).join('')}</table>`;
      if (b.r) html += srcline(b.r);
    } else if (b.pts) {
      html += `<table class="pts">${b.pts.map(([w, p]) => `<tr><td>${esc(w)}</td><td class="pt">${esc(p)}</td></tr>`).join('')}</table>`;
      if (b.r) html += srcline(b.r);
    } else if (b.ladder) {
      html += `<ol class="ladder">${b.ladder.map(([pt, w, ref], i) => `<li class="step s${i}"><a href="#a=${enc(ref[0])}&h=${enc(ref[1])}"><span class="pt">${esc(pt)}</span><span class="w">${esc(w)}</span></a></li>`).join('')}</ol>`;
    } else {
      html += `<ul class="rules">${b.items.map(it => row(it)).join('')}</ul>`;
    }
    return html;
  }

  // ── 화면
  function all() {
    document.title = mode27 ? '2027 개정안 | 민사고 규정 정리' : '민사고 규정 정리';
    let html = mode27 ? `<div class="draftbar"><span class="stamp">초안</span><span>2027 시행 예정 초안(11. 24.) 기준, 바뀔 수 있음</span><button id="onlychg" class="chip${onlyChg ? ' on' : ''}" type="button">바뀐 줄만</button></div>` : '';
    for (const s of secs()) {
      let blocks = s.blocks;
      if (mode27 && onlyChg) {
        if (s.same) continue;
        blocks = blocks.map(b => (b.items ? Object.assign({}, b, { items: b.items.filter(it => it.c) }) : (b.c ? b : null)))
          .filter(b => b && (!b.items || b.items.length));
        if (!blocks.length) continue;
      }
      html += `<section class="sec" id="s-${s.id}"><h2><span class="sn">${num(s)}</span>${esc(s.n)}</h2>${s.note ? `<div class="secnote">${esc(s.note)}</div>` : ''}${blocks.map(block).join('')}</section>`;
    }
    return html + `<a class="tolink" href="#docs">규정 원문 전체 보기 →</a>`;
  }

  function results(q) {
    document.title = q + ' | 규정 정리';
    const r = RuleSearch.search(q, secs(), ARTICLES, DOCS);
    let html = '';
    if (r.rows.length) html += `<ul class="rules">${r.rows.map(x => row(x.it, x.sec.n)).join('')}</ul>`;
    if (r.arts.length) {
      html += `<h3>원문에서</h3><ul class="plain">${r.arts.map(a => `<li><a href="#a=${enc(a.id)}"><b>${esc(a.no)} ${esc(a.t)}</b><span>${esc(DOC[a.doc].name)}</span></a></li>`).join('')}</ul>`;
    }
    return html || `<div class="empty">찾는 내용이 없어요</div>`;
  }

  function docs() {
    document.title = '원문 | 규정 정리';
    return `<a class="back" href="#">← 정리본</a><h2 class="page-h">규정 원문</h2>` + GROUPS.map(g => {
      const ds = DOCS.filter(d => d.group === g);
      return ds.length ? `<h3>${g}</h3><ul class="plain">${ds.map(d => `<li><a href="#d=${d.id}"><b>${esc(d.name)}</b><span>${ARTICLES.filter(a => a.doc === d.id).length}개 조항${d.p ? `, ${d.p}쪽` : ''}${d.st ? `, ${esc(d.st)}` : ''}</span></a></li>`).join('')}</ul>` : '';
    }).join('');
  }

  function doc(id) {
    const d = DOC[id];
    if (!d) return docs();
    document.title = d.name + ' | 규정 정리';
    let html = `<a class="back" href="#docs">← 규정 원문</a><h2 class="page-h">${esc(d.name)}</h2>`, ch = null, open = false;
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
      <h2 class="page-h"><span class="no">${esc(a.no)}</span>${esc(a.t)}</h2>
      <div class="meta"><a href="#d=${a.doc}">${esc(d.name)}</a>${a.ch ? ` ${esc(a.ch)}` : ''}${a.p ? `, ${a.p}쪽` : ''}</div>
      ${d.st ? `<div class="meta warn">${esc(d.st)}</div>` : ''}
      <div class="body">${a.body.map(p => { const on = hl && p.includes(hl); return `<p${on ? ' class="on"' : ''}>${on ? hlIn(p, hl) : esc(p)}</p>`; }).join('')}</div>
      ${used.length ? `<h3>이 조항으로 정리한 줄</h3><ul class="rules">${used.map(x => row(x.it, x.sec.n)).join('')}</ul>` : ''}`;
  }

  // ── 목차
  function buildNav() {
    nav.innerHTML = `<div class="modesw" role="group" aria-label="기준"><button type="button" data-m="now" class="${mode27 ? '' : 'on'}">현행</button><button type="button" data-m="27" class="${mode27 ? 'on' : ''}">2027안</button></div>`
      + `<div class="navlab">목차</div>`
      + secs().map(s => `<a href="#${s.id}" data-sec="${s.id}"><span class="sn">${num(s)}</span>${esc(s.n)}</a>`).join('')
      + `<a href="#docs" class="docs-link">규정 원문</a>`;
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
    id = id || secs()[0].id;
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
    if (e.target.closest('#onlychg')) {
      onlyChg = !onlyChg; lastMode = ''; render(); window.scrollTo(0, 0);
      return;
    }
    const line = e.target.closest('.line');
    if (line) toggle(line.closest('.rule'));
  });

  // 현행 ↔ 2027안: 보던 분야를 그대로 두고 바꾼다
  function setMode(is27) {
    if (is27 === mode27) return;
    const keep = current;
    mode27 = is27; onlyChg = false;
    try { localStorage.setItem(KEY, is27 ? '27' : 'now'); } catch (e) { /* 무시 */ }
    document.body.classList.toggle('m27', mode27);
    buildNav();
    lastMode = '';
    render();
    const el = route().r === 'all' && keep && document.getElementById('s-' + keep);
    if (el) { el.scrollIntoView(); current = keep; setActive(keep); }
  }
  nav.addEventListener('click', e => {
    const b = e.target.closest('.modesw button');
    if (b) setMode(b.dataset.m === '27');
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

  // 새로고침 때 브라우저가 예전 스크롤로 되돌리지 않게 (주소의 분야로 간다)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  document.body.classList.toggle('m27', mode27);
  buildNav();
  render();
  // 글꼴이 늦게 와서 높이가 바뀌면 주소의 분야로 한 번 더 맞춘다(그사이 사용자가 굴렸으면 그대로)
  const y0 = window.scrollY;
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
    const r = route();
    const el = r.r === 'all' && r.sec && document.getElementById('s-' + r.sec);
    if (el && Math.abs(window.scrollY - y0) < 2) el.scrollIntoView();
  });
})();
