"""2027 제·개정안 초안(docx 4개)을 조항 단위로 뽑아 data/drafts.js 를 만든다.

사용: python tools/build_drafts.py [초안 폴더]
(폴더를 안 주면 Downloads 에서 이름에 20261124 가 든 docx 를 찾는다)
표는 행마다 '칸 | 칸 | 칸' 한 문단으로 넣는다.
"""
import glob
import json
import os
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'drafts.js')
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'

# 파일 이름 앞 번호 → (id, 이름)
FILES = {
    '1 ': ('d-life', '학교생활규정 (개정안)'),
    '1-1': ('d-gen', '학교생활 일반 및 상벌점 수칙 (개정안)'),
    '2 ': ('d-dorm', '덕고관 운영규정 (제정안)'),
    '2-2': ('d-dormpt', '덕고관 생활지도 및 상벌점 수칙 (제정안)'),
}
ST = '2027 시행 예정 초안 (2026.11.24.), 바뀔 수 있음'

CHAPTER = re.compile(r'^\s*제\s*(\d+)\s*장\s+(.{1,30})$')
ARTICLE = re.compile(r'^\s*제\s*(\d+)\s*조\s*(의\s*\d+)?\s*[\(（]\s*([^)）]{1,40}?)\s*[\)）]\s*(.*)$')
TOC_LINE = re.compile(r'제\s*\d+\s*조\s*~\s*제\s*\d+\s*조')


def text_of(el):
    out = []
    for node in el.iter():
        if node.tag == W + 't' and node.text:
            out.append(node.text)
        elif node.tag == W + 'tab':
            out.append(' ')
        elif node.tag == W + 'br':
            out.append(' ')
    return re.sub(r'\s+', ' ', ''.join(out)).strip()


def blocks(path):
    """문서 본문을 순서대로: ('p', 글) 또는 ('tbl', [[칸들], ...])
    세로로 합쳐진 칸(vMerge)은 위 칸 글을 이어 받는다."""
    root = ET.fromstring(zipfile.ZipFile(path).read('word/document.xml'))
    body = root.find(W + 'body')
    for el in body:
        if el.tag == W + 'p':
            t = text_of(el)
            if t:
                yield ('p', t)
        elif el.tag == W + 'tbl':
            rows, above = [], []
            for tr in el.findall(W + 'tr'):
                row = []
                for i, tc in enumerate(tr.findall(W + 'tc')):
                    t = text_of(tc)
                    vm = tc.find(W + 'tcPr/' + W + 'vMerge')
                    if vm is not None and vm.get(W + 'val') != 'restart' and not t and i < len(above):
                        t = above[i]
                    row.append(t)
                above = row
                if any(row):
                    rows.append(row)
            if rows:
                yield ('tbl', rows)


# 표 첫 줄(머리)로 알아보는 별표들: (문서 id, 머리 시작, 별표 이름)
ANNEX = [
    ('d-gen', '영역 | 번호 | 위반 행위', '별표1', '벌점 기준'),
    ('d-gen', '연번 | 구분 | 부여 기준 | 상점', '별표2', '상점 기준'),
    ('d-dormpt', '연번 | 구분 | 위반 행위 | 벌점', '별표1', '기숙사 벌점 기준'),
    ('d-dormpt', '연번 | 구분 | 부여 기준 | 상점', '별표2', '기숙사 상점 기준'),
    ('d-dormpt', '항목 | 세부 내용 | 생활지도 방법', '별표3', '사안별 생활지도 (1호 중대 사안, 2호 안전 수칙)'),
    ('d-dorm', '담당 | 점검 항목', '별표', '청소 점검 항목'),
    ('d-life', '연번 | 요건 | 분리 기간', '별표1', '물품 분리 보관'),
    ('d-life', '방법 | 요건 | 분리 장소', '별표2', '개별학생교육지원 절차'),
    ('d-life', '시간 | 일과 | 장소', '별표3', '하루일과표'),
    ('d-life', '영역 | 벌점 단계', '별표4', '징계 양정 기준'),
    ('d-life', '영역 | 연번 | 위반 행위 | 교내봉사', '별표4', '징계 양정 기준'),
]


ANNEX_TITLE = re.compile(r'^\s*\[\s*(별표\s*(\d*)|별첨)\s*\]\s*(.*)$')


def parse(path, did):
    """state: body(본문) → buchik(부칙) → annex(별표/별첨). 부칙 뒤의 별표 제목, 표, 비고를 모두 살린다."""
    arts, cur, chapter, seen_body = [], None, '', False
    intro = []  # 첫 조항 앞 (취지, 주요 변경 등)
    annex = {}  # 번호 → 별표 조항 (순서 유지)
    state, cur_annex = 'body', None
    buchik = {'no': '부칙', 't': '시행일과 경과조치', 'ch': '부칙', 'body': []}

    def start_buchik():
        nonlocal cur, state
        if cur:
            arts.append(cur)
        cur = None
        state = 'buchik'

    for kind, val in blocks(path):
        if kind == 'tbl':
            lines = [' | '.join(r) for r in val]
            if state == 'annex':
                cur_annex['body'].extend(lines)
                continue
            hit = next((a for a in ANNEX if a[0] == did and lines[0].startswith(a[1])), None)
            if hit and state == 'buchik':
                key = hit[2]
                cur_annex = annex.setdefault(key, {'no': key, 't': hit[3], 'ch': '별표', 'body': []})
                cur_annex['body'].extend(lines)
                state = 'annex'
            else:
                (cur['body'] if cur else (buchik['body'] if state == 'buchik' else intro)).extend(lines)
            continue
        if TOC_LINE.search(val):
            continue  # 목차 줄
        m = ANNEX_TITLE.match(val)
        if m and (state != 'body' or (seen_body and arts)):
            if state == 'body':
                start_buchik()
            key = '별첨' if m.group(1).startswith('별첨') else '별표' + m.group(2)
            title = re.sub(r'\s*\([^)]*관련\)\s*$', '', m.group(3)).strip()
            cur_annex = annex.setdefault(key, {'no': key, 't': title, 'ch': '별표', 'body': []})
            if title and not cur_annex['t']:
                cur_annex['t'] = title
            state = 'annex'
            continue
        if state == 'annex':
            cur_annex['body'].append(val)
            continue
        if state == 'buchik':
            buchik['body'].append(val)
            continue
        m = CHAPTER.match(val)
        if m and len(val) < 34:
            chapter = '제%s장 %s' % (m.group(1), m.group(2).strip())
            seen_body = True
            continue
        m = ARTICLE.match(val)
        # 조 번호가 1로 되돌아가면 부칙이 시작된 것
        if m and m.group(1) == '1' and arts and not m.group(2):
            start_buchik()
            buchik['body'].append(val)
            continue
        if re.match(r'^\s*부\s*칙', val):
            if arts or cur:  # 목차의 '부칙' 줄은 건너뛴다
                start_buchik()
            continue
        if m and (seen_body or m.group(1) == '1'):
            seen_body = True
            if cur:
                arts.append(cur)
            no = '제%s조%s' % (m.group(1), (m.group(2) or '').replace(' ', ''))
            cur = {'no': no, 't': m.group(3).strip(), 'ch': chapter, 'body': [m.group(4).strip()] if m.group(4).strip() else []}
            continue
        (cur['body'] if cur else intro).append(val)
    if cur:
        arts.append(cur)
    if buchik['body']:
        arts.append(buchik)
    arts.extend(annex.values())

    out, seen = [], set()
    if intro:
        out.append({'id': did + '-intro', 'doc': did, 'ch': '', 'no': '', 't': '제·개정 취지와 주요 내용', 'p': None, 'body': intro})
    for a in arts:
        aid = '%s-%s' % (did, a['no'].replace('제', '').replace('조', '').replace('의', '-').replace('별표', 'b').replace('별첨', 'att').replace('부칙', 'buchik'))
        while aid in seen:
            aid += 'b'
        seen.add(aid)
        out.append({'id': aid, 'doc': did, 'ch': a['ch'], 'no': a['no'], 't': a['t'], 'p': None, 'body': a['body']})
    return out


def main():
    folder = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/Downloads')
    files = sorted(f for f in glob.glob(os.path.join(folder, '*.docx')) if '20261124' in f)
    docs, arts = [], []
    for f in files:
        base = os.path.basename(f)
        key = next((k for k in FILES if base.startswith(k)), None)
        if not key:
            continue
        did, name = FILES[key]
        a = parse(f, did)
        docs.append({'id': did, 'name': name, 'group': '2027 개정안', 'p': None, 'n': len(a), 'st': ST})
        arts.extend(a)
        print(did, len(a))
    order = [v[0] for v in FILES.values()]
    docs.sort(key=lambda d: order.index(d['id']))
    with open(OUT, 'w', encoding='utf-8') as fo:
        fo.write('// tools/build_drafts.py 가 만든 파일. 직접 고치지 말 것.\n')
        fo.write('window.DOCS.push(...' + json.dumps(docs, ensure_ascii=False) + ');\n')
        fo.write('window.ARTICLES.push(...' + json.dumps(arts, ensure_ascii=False, indent=0) + ');\n')
    print('total', len(arts))


if __name__ == '__main__':
    main()
