"""규정집 PDF에서 학생 관련 규정만 조항 단위로 뽑아 data/articles.js 를 만든다.

사용: python tools/build_articles.py [규정집.pdf]
(경로를 안 주면 Downloads 에서 KMLA*20260901*.pdf 를 찾는다)
"""
import glob
import json
import os
import re
import sys

import pymupdf

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'articles.js')
OFFSET = 4  # 문서 쪽 번호 p → PDF 0-based 인덱스 p+4

# (id, 이름, 묶음, 시작 쪽, 끝 쪽) — 쪽은 규정집 아래 적힌 번호
SECTIONS = [
    ('life', '학교생활규정', '생활', 200, 221),
    ('ict', '정보통신 학생 윤리 규정', '생활', 308, 311),
    ('sh', '성희롱·성폭력 예방과 처리에 관한 규정', '생활', 313, 317),
    ('grade', '학업성적관리규정', '학업', 151, 178),
    ('class', '수업운영규정', '학업', 142, 148),
    ('season', '계절학기 운영규정', '학업', 149, 150),
    ('promo', '졸업 및 진급 규정', '학업', 194, 196),
    ('early', '조기졸업 규정', '학업', 197, 199),
    ('after', '방과후수업 운영 규정', '학업', 282, 288),
    ('research', '학생연구윤리규정', '학업', 222, 226),
    ('six', '민족6품제 규정', '학교', 182, 193),
    ('rule', '민족사관고등학교 학칙', '학교', 46, 56),
    ('scholar', '장학규정', '학교', 270, 281),
    ('award', '국제대회 수상자 입비 규정', '학교', 318, 318),
]

# 표가 깨지는 곳은 손으로 정리한 본문으로 바꾼다
OVERRIDE = {
    ('life', '제56조'): [
        '위반 정도가 중대한 경우 선도위원회(학생지원부, 학교)에서 줄 수 있는 징계는 다음과 같다. 행위마다 교내봉사, 사회봉사, 특별교육, 출석정지, 퇴학 중 해당 단계가 표로 정해져 있다.',
        '[준법] 1. 학교 공공 기물 및 차량을 고의로 훼손, 파손 2. 청소년유해업소 출입 또는 출입 권유 3. 사이버 공간에서 정보통신법에 저촉되는 행위 4. 절도 5. 학교 비품 및 시설을 고의로 절취 또는 반출 6. 학교 내 불장난, 방화 7. 인장 및 제증명 위조 8. 형법상 유죄 판결 9. 교사의 정당한 지도에 불응 10. 징계지도에 불응 11. 교육공동체의 인권 침해 12. 정당한 지도 및 징계 조치에 따른 교육 불이행 13. 남에게 고의로 피해를 준 행위 14. 도박(인터넷도박 포함), 인터넷 거래 사기, 불법 상행위 15. 음란물 소지, 탐독, 배포 16. 청소년유해물건 소지 또는 권유 17. 흉기 휴대 18. 국기와 조국에 대해 불손한 경우',
        '[수업 및 시험] 19. 시험부정행위 (답안지 보거나 보여주기, 신호, 종료령 후 계속 작성, 부정 휴대물이나 무선기기 이용, 대리시험, 감독교사 지시 불응, 문제 누설, 소지품 검사 거부, 성적 조작 등) 20. 합리적 이유 없이 수업 거부',
        '[생활] 21. 정당한 허가 없이 학교를 벗어난 경우 (외출 불허 시간 무단 이탈, 토요일과 공휴일 전날 신고 없이 외박) 22. 생활관 지도 규정을 중대하게 어긴 경우 (밤 12시 이후 무단으로 생활관을 벗어남, 이성의 층과 방 방문, 밤 12시 이후 자신의 호실을 벗어남) 23. 교우 이상의 남녀관계 24. 컴퓨터나 스마트폰으로 무단 게임 또는 과도한 영상 시청 25. 다른 사람 컴퓨터의 사적 정보 무단 유출 26. 온라인이나 전화로 무례한 비방이나 욕설 27. 교사에 대한 무례한 비방이나 욕설 28. 누계 상벌점 70점 초과 29. 누계 상벌점 80점 초과',
        '[약물] 30. 흡연 또는 음주 31. 흡연, 음주, 약물복용을 타인에게 강요 32. 청소년유해약물 소지, 복용, 흡입 또는 권유',
        '[기타] 33. 징계 기간에 또 다른 징계를 받거나 징계를 고의로 회피 (가중 처벌 가능) 34. 징계기준 이외의 것은 선도위원회 의결을 거쳐 실시',
    ],
    ('life', '별표1'): [
        '학교생활규정 제16조 5항의 물품 분리',
        '1. 2회 이상 주의를 줬는데도 계속 쓰는 스마트기기: 수업시간 동안 교실 지정 장소에 보관. 1회차 주의, 2회차 주의와 함께 분리보관 예고, 3회차 분리보관. 수업이 끝나면 돌려준다.',
        '2. 안전과 건강에 위해를 줄 우려가 있는 물품 (예: 흉기, 라이터, 레이저빔 기기) 3. 법령상 학생에게 팔 수 없는 물품 (예: 술, 담배) 4. 기타 학교생활규정으로 금지한 물품 (기숙사 내 소지 금지물품 포함): 3일 동안 학생지원부실 또는 사감실 등에 보관. 보호자에게 알리고, 요청하면 보관기간 뒤 보호자에게 돌려준다. 보관 기일 경과 후 3일이 지나도 찾아가지 않으면 폐기.',
    ],
    ('life', '별표2'): [
        '학교생활규정 제22조 개별학생교육지원',
        '1. 수업 중 2회 이상 주의를 줬는데도 문제행동을 반복하면: 교실 안 다른 좌석이나 지정된 위치로 이동해 수업 참여.',
        '2. 2회 이상 주의, 고성이나 폭언 등 소란, 학생 간 물리적 다툼, 교육활동 침해로 즉시 분리가 필요하면: 개별학생교육지원실(에듀센터)로 분리 → 학생지원부장 또는 복지상담팀장 상담 → 다시 수업에 참여할 수 있다고 판단되면 원래 학급으로. 행동성찰문과 학습 과제가 주어진다.',
    ],
    ('life', '별표3'): [
        '06:00 기상 (생활관)',
        '06:30~07:00 신성(아침문안인사) 및 심신수련 (체육관)',
        '07:00~08:00 아침식사 (식당)',
        '08:10~08:20 조회, 어드바이저 타임 (어드바이저 연구실)',
        '08:30~12:20 오전 수업 (일반교육관)',
        '12:30~13:20 점심식사 (식당)',
        '13:40~17:30 오후 수업 (일반교육관)',
        '17:40~18:30 저녁식사 (식당)',
        '19:00~21:00 제1자율학습: 보충수업, 경시대회준비, 실험, 도서관이용 (생활관, 각 연구실)',
        '21:00~21:30 혼정 (혼정실)',
        '21:30~22:00 간식 및 휴식, 3학년 혼정, 부서모임, 동아리 모임 등 (생활관)',
        '22:00~23:50 제2자율학습 (생활관)',
        '23:50~24:00 취침준비 (생활관)',
        '24:00 소등 및 취침, 통행금지 (생활관)',
        '02:00 전원차단, 인터넷차단, 강제취침 (생활관)',
    ],
}
TITLE_OVERRIDE = {
    ('life', '별표1'): '물품 분리 보관',
    ('life', '별표2'): '개별학생교육지원 절차',
    ('life', '별표3'): '하루일과표',
    ('life', '제47조'): '공수(拱手)',
}
# 본문 일부에 표 글자가 끼어든 곳 지우기 (정규식, 바꿀 글)
FIX = {
    ('grade', '제28조'): [(r'인원수교과최우수상.*?표\. 교과 수상자수', ' ')],
}

PAGE_NO = re.compile(r'^\s*-\s*\d+\s*-\s*$')
CHAPTER = re.compile(r'^\s*제\s*(\d+)\s*장\s*(.{1,30})$')
SECTION = re.compile(r'^\s*제\s*(\d+)\s*절\s*(.{1,30})$')
ARTICLE = re.compile(r'^\s*제\s*(\d+)\s*조\s*(의\s*\d+)?\s*[\(（]\s*([^)）]{1,40}?)\s*[\)）]\s*(.*)$')
ANNEX = re.compile(r'^\s*[\(（]\s*별표\s*(\d+)\s*[\)）]')
APPENDIX = re.compile(r'^\s*부\s*칙\s*$')
PARA_START = re.compile(r'^\s*([①-⑳➀-➉]|\d+\.\s|[가-하]\.\s?|\d+\)|[가-하]\)|-\s|※|·|ㆍ|Ÿ)')


def find_pdf():
    if len(sys.argv) > 1:
        return sys.argv[1]
    c = sorted(glob.glob(os.path.expanduser('~/Downloads/KMLA*20260901*.pdf')))
    if not c:
        sys.exit('규정집 PDF를 못 찾았어요. 경로를 인자로 주세요.')
    return c[-1]


def join_lines(lines):
    """PDF 줄바꿈을 문단으로 합친다."""
    paras = []
    for raw in lines:
        line = raw.rstrip('\n')
        if not line.strip():
            continue
        if line.strip() in ('●', 'Ÿ'):
            continue
        # '한' + '다.' 처럼 줄이 끊긴 '다.'는 목록 번호가 아니라 앞 문장의 끝
        cont = bool(paras) and line.strip().startswith('다.') and re.search(r'[가-힣]\s*$', paras[-1])
        if paras and (cont or not PARA_START.match(line)):
            prev = paras[-1]
            sep = ' ' if prev.endswith(' ') or line.startswith(' ') else ''
            paras[-1] = (prev.rstrip() + (' ' if sep else '') + line.strip())
        else:
            paras.append(line.strip() + (' ' if line.endswith(' ') else ''))
    out = []
    for p in paras:
        p = re.sub(r'\s+', ' ', p).strip()
        # 줄 중간에 붙은 ②③… 항 번호는 새 문단으로
        for piece in re.split(r'(?<=[.다])\s*(?=[②-⑳])', p):
            if piece.strip():
                out.append(piece.strip())
    return out


# 시작/끝을 찾을 때 쓰는 규정 제목들 (판마다 쪽이 밀려서 제목으로 자른다)
OTHER_TITLES = ['취업규칙', '교과서 선정규정', '영문성적 작성지침', '교원업적평가규정', '위임전결 규정',
                '정보통신 교직원 윤리 규정', '민족사관고등학교 정보통신 윤리 강령', '민사고 행정서비스 헌장',
                '위기관리위원회 규정', '간행물 발행 규정', '납입금 관련 규정', '보안업무 규정']


def norm(s):
    return re.sub(r'[\s·∙ㆍ・]', '', s)


def is_title(line, title):
    a, b = norm(line), norm(title)
    return bool(a) and (a == b or (len(a) > len(b) and a.endswith(b)))


def all_lines(doc):
    """[(쪽 번호, 줄)] — 쪽 번호는 페이지 아래 '- N -' 에서 읽는다."""
    out = []
    for i, page in enumerate(doc):
        raw = page.get_text().splitlines()
        label = next((int(re.sub(r'\D', '', l)) for l in raw if PAGE_NO.match(l)), i - OFFSET)
        out.extend((label, l) for l in raw if not PAGE_NO.match(l))
    return out


def parse_section(lines, sid, name, start, end):
    titles = OTHER_TITLES + [s[1] for s in SECTIONS if s[1] != name]
    i0 = next(i for i, (p, l) in enumerate(lines) if start - 6 <= p <= start + 6 and is_title(l, name))
    seg = []
    for p, l in lines[i0 + 1:]:
        if any(is_title(l, t) for t in titles) or p > end + 6:
            break
        seg.append((p, l))

    arts, chapter, cur = [], '', None
    for p, ln in seg:
        s = ln.strip()
        if APPENDIX.match(ln):
            if cur:
                arts.append(cur)
            cur = None
            # 부칙 다음에 별표가 올 수 있으니 계속 보되 본문은 버린다
            chapter = '__appendix__'
            continue
        m = ANNEX.match(ln)
        if m:
            if cur:
                arts.append(cur)
            cur = {'no': '별표%s' % m.group(1), 't': '', 'ch': '별표', 'p': p, 'lines': []}
            chapter = '별표'
            continue
        if chapter == '__appendix__':
            continue
        m = CHAPTER.match(ln)
        if m and len(s) < 30 and not ARTICLE.match(ln):
            if cur:
                arts.append(cur)
                cur = None
            chapter = '제%s장 %s' % (m.group(1), re.sub(r'\s+', ' ', m.group(2)).strip())
            continue
        if SECTION.match(ln) and len(s) < 30:
            continue
        m = ARTICLE.match(ln)
        if m and chapter != '별표':
            if cur:
                arts.append(cur)
            no = '제%s조%s' % (m.group(1), (m.group(2) or '').replace(' ', ''))
            cur = {'no': no, 't': re.sub(r'\s+', ' ', m.group(3)).strip(), 'ch': chapter, 'p': p,
                   'lines': [m.group(4) + (' ' if ln.endswith(' ') else '')] if m.group(4).strip() else []}
            continue
        if cur is not None:
            cur['lines'].append(ln)
    if cur:
        arts.append(cur)

    result, seen = [], set()
    for a in arts:
        key = (sid, a['no'])
        body = OVERRIDE.get(key) or join_lines(a['lines'])
        if key in FIX:  # 문단을 넘나드는 표 조각도 지우도록 합쳐서 고친다
            text = ''.join(body)
            for pat, rep in FIX[key]:
                text = re.sub(pat, rep, text, flags=re.S)
            body = [b.strip() for b in text.split('') if b.strip()]
        title = TITLE_OVERRIDE.get(key) or a['t']
        if a['no'].startswith('별표') and key not in OVERRIDE:
            continue  # 손질 안 한 표는 깨져 보이니 뺀다
        aid = '%s-%s' % (sid, a['no'].replace('제', '').replace('조', '').replace('의', '-'))
        if aid in seen:
            aid += 'b'
        seen.add(aid)
        result.append({'id': aid, 'doc': sid, 'ch': '' if a['ch'] in ('', '별표') else a['ch'],
                       'no': a['no'], 't': title, 'p': a['p'], 'body': body})
    return result


def main():
    lines = all_lines(pymupdf.open(find_pdf()))
    docs, articles = [], []
    for sid, name, group, start, end in SECTIONS:
        arts = parse_section(lines, sid, name, start, end)
        docs.append({'id': sid, 'name': name, 'group': group, 'p': start, 'n': len(arts)})
        articles.extend(arts)
        print('%-6s %3d조  %s' % (sid, len(arts), name))
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('// tools/build_articles.py 가 만든 파일. 직접 고치지 말 것.\n')
        f.write('window.SOURCE = "KMLA 규정집 (2026.9.1.)";\n')
        f.write('window.DOCS = ' + json.dumps(docs, ensure_ascii=False) + ';\n')
        f.write('window.ARTICLES = ' + json.dumps(articles, ensure_ascii=False, indent=0) + ';\n')
    print('총', len(articles), '개 →', os.path.normpath(OUT))


if __name__ == '__main__':
    main()
