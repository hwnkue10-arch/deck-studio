(function () {
  'use strict';

  var FAV_STORAGE_KEY = 'deck-studio:prompt-favorites';
  var PIN_SVG =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">' +
    '<path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/>' +
    '<circle cx="12" cy="11" r="2.2"/>' +
    '</svg>';
  var SPARKLE_SVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;color:#38BDF8;">' +
    '<path d="M12 3l1.9 5.3L19 10.2l-5.1 1.9L12 17.4l-1.9-5.3L5 10.2l5.1-1.9z"/>' +
    '<path d="M19 3v3M20.5 4.5h-3"/>' +
    '</svg>';

  var DECK_PLANS = [
    {
      id: 'deck-full-draft',
      category: 'deck',
      title: '주제 기반 N장 초안 일괄 생성',
      tag: 'Whole Deck',
      desc: '목차·표지·본론·마무리 장표와 대본까지 전체 덱(deck.json + slides)을 한 번에 기획·생성',
      thumbHtml:
        '<div class="ps-scn ps-anim-draft">' +
        '  <div class="ps-bx dr1">1</div><div class="ps-bx dr2">2</div><div class="ps-bx dr3">3</div><div class="ps-bx dr4">4</div>' +
        '</div>',
      prompt: '아래 주제/목적에 맞춰 전체 프레젠테이션 목차를 먼저 기획하고, deck.json과 slides/*.html(표지·본론 장표들·마무리·발표자 노트 포함)을 한 번에 생성·구성해줘. 연속된 두 장표는 레이아웃이 겹치지 않게 교차 배치해줘.',
    },
    {
      id: 'deck-story-audit',
      category: 'deck',
      title: '전체 스토리라인 · 흐름 재구성',
      tag: 'Whole Deck',
      desc: '모든 슬라이드의 논리 전개, 중복 장표 통합, 순서 재배치 일괄 점검',
      thumbHtml:
        '<div class="ps-scn ps-anim-flow">' +
        '  <div class="ps-fl s1"></div><div class="ps-fl-a">→</div><div class="ps-fl s2"></div><div class="ps-fl-a">→</div><div class="ps-fl s3"></div>' +
        '</div>',
      prompt: '현재 덱의 모든 슬라이드를 읽고 전체 스토리라인을 감사해줘. 논리 비약이나 중복 장표를 통합·분할하고, deck.json의 slides 순서를 청중 설득 흐름에 맞게 재정렬해줘.',
    },
    {
      id: 'deck-tone-unify',
      category: 'deck',
      title: '전체 덱 디자인 · 톤 일괄 통일',
      tag: 'Whole Deck',
      desc: '모든 장표의 색상 토큰(var(--surface) 등)·폰트 위계·간격을 일관되게 맞춤',
      thumbHtml:
        '<div class="ps-scn ps-anim-fourcol">' +
        '  <div class="ps-bx fc1"></div><div class="ps-bx fc2"></div><div class="ps-bx fc3"></div><div class="ps-bx fc4"></div>' +
        '</div>',
      prompt: '전체 slides/*.html이 deck.json의 테마 CSS 변수(--canvas, --surface, --ink, --accent 등)를 일관되게 사용하도록 통일하고, 헤더·여백·폰트 위계를 전체 장표 기준으로 맞춰줘.',
    },
    {
      id: 'deck-compress-all',
      category: 'deck',
      title: '전체 슬라이드 텍스트 압축 & 시각화',
      tag: 'Whole Deck',
      desc: '글이 빽빽한 모든 장표를 핵심 도식·수치 위주로 다이어트하고 상세는 노트로 이동',
      thumbHtml:
        '<div class="ps-scn ps-anim-cut">' +
        '  <div class="ps-ct-lines"><div></div><div></div><div></div><div></div></div>' +
        '  <div class="ps-ct-cards"><div class="ps-bx"></div><div class="ps-bx"></div></div>' +
        '</div>',
      prompt: '모든 슬라이드를 순회하며 본문 텍스트가 과도한 장표를 찾아 50% 이상 압축하고 도식·차트·KPI 카드로 시각화해줘. 생략된 세부 설명은 각 슬라이드의 <template class="slide-note">로 옮겨줘.',
    },
    {
      id: 'deck-notes-all',
      category: 'deck',
      title: '발표 시간 맞춤 전체 대본 · Q&A 작성',
      tag: 'Whole Deck',
      desc: 'deck.json 발표 시간(presenter.timerMinutes)에 맞춘 전 장표 구어체 대본 생성',
      thumbHtml:
        '<div class="ps-scn ps-anim-notes">' +
        '  <div class="ps-nt-top"></div><div class="ps-nt-sheet"><div class="ps-ln"></div><div class="ps-ln sm"></div></div>' +
        '</div>',
      prompt: 'deck.json의 presenter.timerMinutes 발표 시간에 맞춰 장표 전환이 자연스럽게 이어지는 구어체 "말할 것" 대본과 핵심 "질문 대비" Q&A를 모든 슬라이드의 <template class="slide-note">에 작성해줘.',
    },
    {
      id: 'deck-final-qa',
      category: 'deck',
      title: '전체 덱 검사 · 오버플로 · PDF 일괄 마감',
      tag: 'Whole Deck',
      desc: 'validate/capture로 모든 장표의 오버플로·대비·인쇄 규칙 일괄 보정',
      thumbHtml:
        '<div class="ps-scn ps-anim-check">' +
        '  <div class="ps-ck-row"><i class="ok">✓</i><span></span></div>' +
        '  <div class="ps-ck-row"><i class="ok">✓</i><span></span></div>' +
        '</div>',
      prompt: '전체 덱에 대해 node cli/deck.mjs validate(및 capture 가능 시 전체 장표 스텝 감사)를 실행해 오류·오버플로·텍스트 잘림·WCAG 대비(4.5:1)·data-print-show 누락을 전수 수정하고 완벽히 마감해줘.',
    },
    {
      id: 'deck-thematic-toc-track',
      category: 'deck',
      title: '주제 맞춤 창의적 목차 · 진행 트랙',
      tag: 'Creative TOC',
      desc: '발표 주제에 어울리는 시각 메타포로 전 장표 목차·진행 트랙과 이동 마커 설계',
      thumbHtml:
        '<div class="ps-scn ps-anim-toc-track">' +
        '  <div class="ps-toc-rail"><div class="ps-toc-fill"></div></div>' +
        '  <div class="ps-toc-nodes"><i class="n1"></i><i class="n2"></i><i class="n3"></i></div>' +
        '  <div class="ps-toc-runner"></div>' +
        '</div>',
      prompt: '현재 덱의 주제·산업·분위기에 맞춰 정형화된 네모 목차 대신 창의적인 시각 메타포(예: 신호·회로 노드, 상승 곡선 트랙, 노선도, 타임라인 레일, 분야 특화 아이콘 주행 트랙 등 주제에 가장 어울리는 형태를 자율 발상)로 목차와 전체 진행 트랙을 설계해줘. deck.json의 slides[].chapter를 흐름에 맞게 정리하고, 각 슬라이드에 runtime/engine.js 내장 data-progress-track="chapter"(또는 슬라이드 기준), [data-track-fill], [data-track-marker](주제 맞춤 SVG 마커), [data-track-stop="챕터명"]을 배치해 장표가 바뀔 때마다 마커가 이전 위치에서 현재 위치로 부드럽게 이동하며 클릭 점프도 동작하게 구성해줘.',
    },
    {
      id: 'deck-time-pacing',
      category: 'deck',
      title: '발표 시간 맞춤 장수 확장 · 압축',
      tag: 'Time Pacing',
      desc: '5분 요약본 압축 또는 20분 심층 확장 등 발표 시간에 맞춰 장수·대본 일괄 재설계',
      thumbHtml:
        '<div class="ps-scn ps-anim-cut">' +
        '  <div class="ps-ct-lines"><div></div><div></div><div></div><div></div></div>' +
        '  <div class="ps-ct-cards"><div class="ps-bx"></div><div class="ps-bx"></div></div>' +
        '</div>',
      prompt: '목표 발표 시간(예: 5분 요약본 / 10분 표준 / 20분 심층)에 맞춰 전체 슬라이드 수와 밀도를 재설계해줘. deck.json presenter.timerMinutes를 갱신하고, 시간이 짧으면 핵심 결론 장표 중심으로 병합·압축(세부 근거는 노트로 이동), 길면 사례·근거·시각화 장표를 분할 확장해 장당 호흡을 맞춰줘.',
    },
    {
      id: 'deck-audience-adapt',
      category: 'deck',
      title: '청중별 톤 · 수준 일괄 변환',
      tag: 'Audience Fit',
      desc: '경영진·투자자용(결론·ROI 중심) 또는 실무·기술용(구조·근거 중심)으로 전체 덱 전환',
      thumbHtml:
        '<div class="ps-scn ps-anim-invert">' +
        '  <div class="ps-iv-l"></div><div class="ps-iv-r"></div>' +
        '</div>',
      prompt: '대상 청중(경영진·임원·투자자 / 실무·기술 엔지니어 / 일반 비전공자)에 맞춰 전체 슬라이드의 용어 수준, 헤드라인 초점(ROI·의사결정 vs 구조·재현 근거), 강조 수치, 발표자 노트를 일관된 톤으로 일괄 전환해줘.',
    },
  ];

  var INTENT_CATEGORIES = [
    { id: 'all', label: '전체' },
    { id: 'vis', label: '시각화·콘텐츠' },
    { id: 'lay', label: '레이아웃·연출' },
    { id: 'edit', label: '다듬기·편집' },
    { id: 'story', label: '스토리·근거' },
  ];

  var INTENTS = [
    // vis (6)
    {
      id: 'intent-smart-chart',
      category: 'vis',
      title: '맞춤형 데이터 차트 추가',
      tag: 'Auto Chart',
      desc: '데이터 성격에 가장 알맞은 SVG 차트(막대·선·레이더·히트맵·생키 등) 자율 설계',
      thumbHtml:
        '<div class="ps-scn ps-anim-smartchart">' +
        '  <div class="ps-sc-bar"><i class="a"></i><i class="b"></i><i class="c"></i></div>' +
        '  <svg class="ps-sc-line" viewBox="0 0 40 28"><path d="M4 22 L15 12 L26 16 L36 6"/></svg>' +
        '  <div class="ps-sc-ring"></div>' +
        '</div>',
      prompt: '이 페이지의 데이터와 비교 목적에 가장 적합한 인라인 SVG 차트(막대·라인·도넛·레이더·산점도·히트맵·생키·워터폴·콤보 등)를 직접 설계해 그려줘. 반드시 배경 격자 → 데이터 막대/곡선(.dr/.cm-loop) → 수치 <text class="svg-label"> 순서로 마지막에 그리고 선과 24px 이상 띄워 가림(W19)을 방지해줘.',
    },
    {
      id: 'intent-smart-diagram',
      category: 'vis',
      title: '구조 · 흐름 도식화',
      tag: 'Auto Diagram',
      desc: '아키텍처·순서도·시퀀스·타임라인·의사결정 트리 중 최적 도식 적용',
      thumbHtml:
        '<svg class="ps-scn ps-svg-smartdiag" viewBox="0 0 120 64">' +
        '  <rect class="ps-sd-n" x="10" y="22" width="24" height="20" rx="4"/>' +
        '  <rect class="ps-sd-n hi" x="48" y="10" width="24" height="18" rx="4"/>' +
        '  <rect class="ps-sd-n" x="48" y="36" width="24" height="18" rx="4"/>' +
        '  <rect class="ps-sd-n" x="86" y="22" width="24" height="20" rx="4"/>' +
        '  <path class="ps-sd-p" pathLength="1" d="M34 32 L48 19 M34 32 L48 45 M72 19 L86 32"/>' +
        '</svg>',
      prompt: '이 페이지의 개념/시스템/프로세스를 글 대신 가장 이해하기 쉬운 도식(아키텍처·플로우차트·시퀀스·타임라인·의사결정 트리·피라미드·벤다이어그램 등)으로 직접 구조화해줘.',
    },
    {
      id: 'intent-geo-infographic',
      category: 'vis',
      title: '맞춤형 기하학 인포그래픽',
      tag: 'Auto Infographic',
      desc: '게이지·아이소타입·비례 도형·단색 아이콘 등 스위스 기하학 인포그래픽으로 시각화',
      thumbHtml:
        '<div class="ps-scn ps-anim-geo">' +
        '  <svg class="ps-geo-arc" viewBox="0 0 44 28"><path class="bg" d="M6 24 A16 16 0 0 1 38 24"/><path class="fg" pathLength="1" d="M6 24 A16 16 0 0 1 34 11"/></svg>' +
        '  <div class="ps-geo-dots"><i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i><i></i><i></i><i></i></div>' +
        '</div>',
      prompt: '이 페이지의 핵심 수치·비율·단계·구성을 기하학 인포그래픽(반원 게이지·아이소타입 도트 그리드·비례 원/바·단색 벡터 아이콘·와플 차트 등)으로 직접 설계·시각화해줘. 복잡한 손그림·만화형 일러스트 SVG는 금지하고, 2~3개 테마 토큰(--accent·--ok·--warn·--hot)과 얇은 1.5px~2px 선 기반의 깔끔한 스위스 스타일 기하학 도형으로만 구성하고, SVG 내 수치 라벨(<text class="svg-label">)은 선보다 뒤에 배치해 가림을 방지해줘.',
    },
    {
      id: 'intent-smart-compare',
      category: 'vis',
      title: '비교 · 대조 구성',
      tag: 'Compare',
      desc: 'Before/After, 대안 비교표, 장단점 대조 등 차이점 부각',
      thumbHtml:
        '<div class="ps-scn ps-anim-ba">' +
        '  <div class="ps-bx ps-ba-l"><span>A</span></div>' +
        '  <div class="ps-ba-arr">⇄</div>' +
        '  <div class="ps-bx ps-ba-r"><span>B</span></div>' +
        '</div>',
      prompt: '비교 대상 간의 차이·우위·트레이드오프가 한눈에 드러나도록 Before/After, 비교 매트릭스 표, 또는 장단점 대조 구조 중 가장 알맞은 형태로 재구성해줘.',
    },
    {
      id: 'intent-smart-kpi',
      category: 'vis',
      title: '핵심 수치(KPI) · 카운트업',
      tag: 'KPI',
      desc: '큰 .num 지표 숫자 + 증감 배지 + 진입 카운트업 강조',
      thumbHtml:
        '<div class="ps-scn ps-anim-count">' +
        '  <div class="ps-cnt-bar"><div class="ps-cnt-fill"></div></div>' +
        '  <div class="ps-cnt-val">+42.8%</div>' +
        '</div>',
      prompt: '가장 중요한 정량 수치를 대형 KPI 숫자(.num, 필요 시 data-count 카운트업)와 기준 대비 증감 배지로 큼직하게 부각하고, 산출 조건을 하단 출처에 명시해줘.',
    },
    {
      id: 'intent-smart-media',
      category: 'vis',
      title: '이미지 · 캡처 주석 / 목업',
      tag: 'Media',
      desc: '스크린샷·도면 위 번호 핀, 콜아웃, 단말/HMI 베젤 연출',
      thumbHtml:
        '<div class="ps-scn ps-anim-callout">' +
        '  <div class="ps-bx ps-co-img"></div>' +
        '  <div class="ps-co-pin p1">1</div><div class="ps-co-pin p2">2</div>' +
        '</div>',
      prompt: '관련 화면 캡처·사진·도면을 중심에 배치하고, 번호 핀 주석이나 깔끔한 디바이스/HMI 베젤 프레임, 또는 스포트라이트 확대 해석으로 시각적 증거를 살려줘.',
    },
    {
      id: 'intent-live-simulator',
      category: 'vis',
      title: '슬라이드 내 인터랙션 도구 제작',
      tag: 'Interactive',
      desc: '내장 탭(data-tabs)·비교 슬라이더(data-compare)·실시간 계산기 등 청중 조작 위젯',
      thumbHtml:
        '<div class="ps-scn ps-anim-slider">' +
        '  <div class="ps-sl-trk"><div class="ps-sl-fil"></div><div class="ps-sl-knb"></div></div>' +
        '  <div class="ps-sl-res"></div>' +
        '</div>',
      prompt: '발표 슬라이드 안에서 청중이 직접 조작할 수 있는 인터랙션 도구를 만들어줘: 탭 전환은 engine.js 내장 data-tabs/data-tab-btn/data-tab-panel, 전후 비교는 data-compare, 라이트박스는 data-lightbox를 우선 사용하고, 실시간 수식 계산기나 슬라이더 차트 연동처럼 커스텀 JS가 필요할 때만 runtime/plugins/<slug>.js(window.DeckPlugins 등록 + data-interactive)를 구현해줘(슬라이드 <script> 금지).',
    },
    {
      id: 'intent-smart-typography',
      category: 'lay',
      title: '맞춤형 키네틱 타이포 연출',
      tag: 'Auto Type',
      desc: '표지·헤드라인·핵심 키워드에 어울리는 글자 리빌·하이라이트·플랩 모션 자율 선정',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-mask">' +
        '  <div class="ps-ty-line"><span>KINETIC</span></div>' +
        '  <div class="ps-ty-hl"></div>' +
        '</div>',
      prompt: '이 장표의 표지·헤드라인·핵심 키워드 성격에 맞춰 가장 세련된 키네틱 타이포 모션(runtime/base.css 내장 .txt-mask, .txt-blur, .txt-highlight, .txt-track, .txt-shimmer, .txt-typewriter, .txt-flip, .txt-wave, .txt-flap, .txt-glitch)을 1~2곳에 절제되게 적용해줘. 인쇄(@media print)와 ?still 모드에서도 모든 글자가 가독성 있게 최종 상태로 표시되어야 해.',
    },
    {
      id: 'intent-smart-backdrop',
      category: 'lay',
      title: '맞춤형 배경 · 분위기 레이어',
      tag: 'Auto Backdrop',
      desc: '표지·챕터·다크 전환 장표에 메시·오로라·도트 그리드·그레인 등 테마 연동 배경 배치',
      thumbHtml:
        '<div class="ps-scn ps-anim-mesh">' +
        '  <div class="ps-bm-blob a"></div><div class="ps-bm-blob b"></div><div class="ps-bm-blob c"></div>' +
        '</div>',
      prompt: '이 슬라이드의 분위기에 맞춰 본문 가독성을 해치지 않는 배경 레이어(runtime/base.css 내장 .bg-mesh, .bg-aurora, .bg-dot-grid, .bg-grain, .bg-beams, .bg-blob, .bg-glow-orb, .bg-particles, .bg-starfield)를 z-index:0 배경에 배치해줘. 반드시 deck.json 테마 토큰(--accent, --accent-2, --line 등)을 쓰고 WCAG 명도 대비 4.5:1 이상을 유지해줘.',
    },
    {
      id: 'intent-smart-gallery',
      category: 'vis',
      title: '맞춤형 이미지 · 갤러리 연출',
      tag: 'Auto Gallery',
      desc: '사진·도면 수량과 목적에 맞춰 메이슨리·켄 번스·핫스팟·라이트박스·아코디언 적용',
      thumbHtml:
        '<div class="ps-scn ps-anim-hotspot">' +
        '  <div class="ps-bx ps-hs-img">' +
        '    <span class="ps-hs-pin p1"><i class="ring"></i><i class="dot"></i></span>' +
        '    <span class="ps-hs-pin p2"><i class="ring"></i><i class="dot"></i></span>' +
        '    <div class="ps-hs-card"></div>' +
        '  </div>' +
        '</div>',
      prompt: '이 장표에 들어가는 이미지·화면 캡처·현장 사진의 개수와 목적에 맞게 최적의 갤러리/미디어 연출(메이슨리 다단, .img-kenburns 미세 줌패닝, .img-halftone 망점, 좌표 핫스팟 핀, 클릭 확대 data-lightbox, 이미지 아코디언 중 택1)으로 구성해줘.',
    },
    {
      id: 'intent-micro-polish',
      category: 'lay',
      title: '마이크로 인터랙션 · 모션 질감',
      tag: 'Micro Polish',
      desc: '카드·위젯에 3D 틸트·스포트라이트·스프링/엑스포 이징·리퀴드 글라스 손맛 부여',
      thumbHtml:
        '<div class="ps-scn ps-anim-tilt">' +
        '  <div class="ps-bx ps-tl-card"><div class="ps-tl-bar"></div><div class="ps-tl-shine"></div></div>' +
        '</div>',
      prompt: '이 장표의 카드·컨트롤·CTA에 세련된 물리 질감과 마이크로 인터랙션을 더해줘: runtime/base.css의 --ease-expo / --ease-spring(.ease-expo, .ease-spring), .glass-card/.glass-btn/.btn-roll, 그리고 runtime/engine.js 내장 속성인 data-tilt(카드), data-spotlight + data-spot-card(격자), data-ripple(클릭 물결)을 과하지 않게 조합해줘.',
    },

    // lay (6)
    {
      id: 'intent-redesign-layout',
      category: 'lay',
      title: '레이아웃 전면 재설계',
      tag: 'Layout',
      desc: '단조로운 균등 카드 탈피 → 비대칭·벤토·에디토리얼 등 최적화',
      thumbHtml:
        '<div class="ps-scn ps-anim-bento">' +
        '  <div class="ps-bx b1"></div><div class="ps-bx b2"></div>' +
        '  <div class="ps-bx b3"></div><div class="ps-bx b4"></div>' +
        '</div>',
      prompt: '기계적인 균등 3열·4열 박스 나열을 피하고, 이 장표 내용에 가장 어울리는 적응형 셸(60:40 비대칭, 벤토 그리드, 상단 구조+하단 KPI, 에디토리얼, 풀블리드 등)로 레이아웃을 전면 재설계해줘.',
    },
    {
      id: 'intent-step-motion',
      category: 'lay',
      title: '클릭 단계 연출 추가',
      tag: 'Steps',
      desc: '발표 클릭(2~3스텝)에 맞춰 순차 등장·흐리게·강조 이동 구성',
      thumbHtml:
        '<div class="ps-scn ps-anim-reveal">' +
        '  <div class="ps-bx rv1"></div><div class="ps-bx rv2"></div><div class="ps-bx rv3"></div>' +
        '</div>',
      prompt: '발표 호흡에 맞춰 data-steps="2~3" 범위로 논리적 클릭 스텝을 설계하고, data-s 순차 등장 · data-dim 이전 흐리게 · data-hi 강조 이동을 적절히 조합해줘.',
    },
    {
      id: 'intent-smart-transition',
      category: 'lay',
      title: '스토리 맞춤 페이지 전환 설계',
      tag: 'Auto Transition',
      desc: '표지 진입·챕터 전환·결론 등 흐름에 맞춰 data-transition을 AI가 자동 설계',
      thumbHtml:
        '<div class="ps-scn ps-anim-tr ps-anim-trauto">' +
        '  <div class="ps-tr-a">01</div><div class="ps-tr-b">02</div>' +
        '</div>',
      prompt: '표지→본론 진입(zoom), 같은 챕터 내 전개(slide·lift), 챕터 전환·강조 반전(wipe), 결론·마무리(blur) 등 각 슬라이드의 스토리 역할에 맞춰 <section data-transition="fade|slide|lift|zoom|wipe|blur|none"> 또는 deck.json transition을 과하지 않고 리듬감 있게 설계해줘.',
    },
    {
      id: 'intent-swap-view',
      category: 'lay',
      title: '같은 자리 화면 / 내용 교체',
      tag: '.only',
      desc: '동일 위치에서 클릭마다 상세 설명·캡처가 바뀌는 드릴다운',
      thumbHtml:
        '<div class="ps-scn ps-anim-swap">' +
        '  <div class="ps-bx sw sw1">VIEW A</div><div class="ps-bx sw sw2">VIEW B</div>' +
        '</div>',
      prompt: '화면이 복잡해지지 않도록 같은 위치에서 클릭 스텝마다 내용/뷰가 전환되는 .only + data-hi 교체를 적용하고, PDF 인쇄용 대표 1개에 data-print-show="1"을 지정해줘.',
    },
    {
      id: 'intent-focus-guide',
      category: 'lay',
      title: '시선 집중 (스포트라이트/경로)',
      tag: 'Focus',
      desc: '주변 암막(.spot) 또는 동선 경로 드로잉(.dr)으로 시선 유도',
      thumbHtml:
        '<div class="ps-scn ps-anim-spotmask">' +
        '  <div class="ps-sm-dark"></div><div class="ps-sm-hole"></div>' +
        '</div>',
      prompt: '청중 시선이 핵심 지점에 바로 꽂히도록 .spot 암막 스포트라이트 또는 선택적 SVG 경로 드로잉(.dr, pathLength="1") 연출을 자연스럽게 적용해줘.',
    },
    {
      id: 'intent-accent-block',
      category: 'lay',
      title: '강조 장치 (인용구·배너·코드)',
      tag: 'Accent',
      desc: '핵심 선언문, 결론 콜아웃 배너, 하이라이트된 코드/로그 박스',
      thumbHtml:
        '<div class="ps-scn ps-anim-banner">' +
        '  <div class="ps-bn-box"><div class="ps-bn-bar"></div><div class="ps-bn-txt"></div></div>' +
        '</div>',
      prompt: '장표의 기억 포인트를 만들기 위해 핵심 결론 콜아웃 배너, 대형 인용구, 또는 핵심 줄만 강조된 코드/터미널 블록 중 어울리는 강조 장치를 넣어줘.',
    },
    {
      id: 'intent-tone-shift',
      category: 'lay',
      title: '이 장표 톤 · 강조색 변주',
      tag: 'Tone',
      desc: '현재 덱 팔레트 안에서 다크 전환·배경 대비·포인트 비중 조절',
      thumbHtml:
        '<div class="ps-scn ps-anim-invert">' +
        '  <div class="ps-iv-l"></div><div class="ps-iv-r"></div>' +
        '</div>',
      prompt: '현재 덱의 CSS 테마 변수(--canvas, --surface, --header-bg, --accent 등)를 유지한 채, 이 장표만 다크 강조 섹션 또는 고대비 포인트 중심으로 분위기 리듬을 변주해줘(색상 대비 WCAG 4.5:1 이상 준수).',
    },
    {
      id: 'intent-creative-toc',
      category: 'lay',
      title: '주제 맞춤 목차 · 진행 연출 (AI 자율 설계)',
      tag: 'Auto TOC',
      desc: 'AI가 발표 성격에 맞춰 벤토·에디토리얼·노선도·궤도·진행 트랙 중 최적의 목차 디자인을 자율 선택·설계',
      thumbHtml:
        '<div class="ps-scn ps-anim-toc-track">' +
        '  <div class="ps-toc-rail"><div class="ps-toc-fill"></div></div>' +
        '  <div class="ps-toc-nodes"><i class="n1"></i><i class="n2"></i><i class="n3"></i></div>' +
        '  <div class="ps-toc-runner"></div>' +
        '</div>',
      prompt: '이 목차·내비게이션 영역을 뻔한 텍스트 목록으로 두지 말고, 발표 주제와 목적에 가장 어울리는 목차 스타일(벤토 모듈 보드, 에디토리얼 숫자 목차, 노선도·분기 맵, 방사형 궤도 허브, 도메인 메타포 진행 트랙, 챕터 포커스 디바이더, 플로팅 유리 독, 계층 브레드크럼, 클릭 펼침 아젠다 등)을 스스로 판단해 세련되게 설계해줘. 장표 간 이동이나 진행 연동이 필요하면 runtime/engine.js의 data-progress-track, [data-track-fill], [data-track-marker], [data-track-stop]으로 부드러운 이동과 클릭 점프까지 구현해줘.',
    },

    // edit (6)
    {
      id: 'intent-less-text',
      category: 'edit',
      title: '글 줄이고 시각화',
      tag: 'Cut Copy',
      desc: '긴 설명을 50% 이상 압축하고 핵심은 도형·수치로, 상세는 노트로',
      thumbHtml:
        '<div class="ps-scn ps-anim-cut">' +
        '  <div class="ps-ct-lines"><div></div><div></div><div></div><div></div></div>' +
        '  <div class="ps-ct-cards"><div class="ps-bx"></div><div class="ps-bx"></div></div>' +
        '</div>',
      prompt: '슬라이드 본문 텍스트를 절반 이하로 줄이고 키워드·수치·도식 중심으로 압축해줘. 생략된 부연 설명과 예외 조건은 <template class="slide-note">로 옮겨줘.',
    },
    {
      id: 'intent-fix-layout',
      category: 'edit',
      title: '여백 · 오버플로 정리',
      tag: 'Safe Area',
      desc: '1920×1080 안전선(96px) 교정 및 텍스트 잘림·박스 겹침 해소',
      thumbHtml:
        '<div class="ps-scn ps-anim-safe">' +
        '  <div class="ps-sf-frame"></div><div class="ps-sf-box"></div>' +
        '</div>',
      prompt: '1920×1080 스테이지 안전 영역(.safe, 좌우 96px 여백)을 벗어나는 요소, 텍스트 잘림(clipped), 불균형한 여백을 모두 정비하고 validate/capture 기준으로 오버플로 0건을 맞춰줘.',
    },
    {
      id: 'intent-headline',
      category: 'edit',
      title: '헤드라인 1줄 결론화',
      tag: 'Headline',
      desc: '제목만 읽어도 핵심 메시지가 잡히게 다듬고 <em> 1곳 강조',
      thumbHtml:
        '<div class="ps-scn ps-anim-head">' +
        '  <div class="ps-hd-txt"></div><div class="ps-hd-em"></div>' +
        '</div>',
      prompt: '<h1 slot="title">을 단순 명사형 제목에서 "그래서 결론이 무엇인가"가 바로 읽히는 1줄(24~34자) 결론 문장으로 고치고, 가장 중요한 구절 1곳만 <em>으로 강조해줘.',
    },
    {
      id: 'intent-clean-table',
      category: 'edit',
      title: '표 · 목록 가독성 정돈',
      tag: 'Structure',
      desc: '난잡한 불릿/표를 정렬된 구조·고정폭 숫자·배지로 재정비',
      thumbHtml:
        '<div class="ps-scn ps-anim-matrix">' +
        '  <div class="ps-mx-col"></div><div class="ps-mx-col hi"></div><div class="ps-mx-col"></div>' +
        '</div>',
      prompt: '산만한 목록이나 표를 스캔하기 쉽게 열 정렬·고정폭 숫자(.num)·핵심 행/열 강조 배지로 정리해 가독성을 높여줘(본문 폰트 20px 이상 유지).',
    },
    {
      id: 'intent-hierarchy',
      category: 'edit',
      title: '시선 위계 · 타이포 보정',
      tag: 'Hierarchy',
      desc: '주 정보는 크고 선명하게, 보조 정보는 작고 차분하게 강약 분리',
      thumbHtml:
        '<div class="ps-scn ps-anim-hier">' +
        '  <div class="ps-hi-big"></div><div class="ps-hi-sm1"></div><div class="ps-hi-sm2"></div>' +
        '</div>',
      prompt: '모든 텍스트와 박스가 비슷한 비중으로 평평해 보이지 않도록 핵심 결론·주 수치는 크게, 보조 설명·라벨은 차분하게 눌러 명확한 시각 위계를 잡아줘.',
    },
    {
      id: 'intent-split-merge',
      category: 'edit',
      title: '내용 분할(2장) 또는 1장 압축',
      tag: 'Density',
      desc: '밀도가 과하면 다음 슬라이드로 분할, 비어 보이면 밀도 균형 조정',
      thumbHtml:
        '<div class="ps-scn ps-anim-split">' +
        '  <div class="ps-bx sp1"></div><div class="ps-sp-arr">⇄</div><div class="ps-bx sp2"></div>' +
        '</div>',
      prompt: '현재 슬라이드 정보량이 한 장에 너무 많다면 논리적으로 2장으로 분할(deck.json 및 신규 슬라이드 생성 포함)하거나, 반대로 너무 헐겁다면 핵심 요소를 1장에 밀도 있게 재구성해줘.',
    },

    // story (6)
    {
      id: 'intent-evidence-source',
      category: 'story',
      title: '근거 · 출처 · 조건 보강',
      tag: 'Source',
      desc: '실측·시뮬레이션·가정 수치 구분 및 <p slot="source"> 명시',
      thumbHtml:
        '<div class="ps-scn ps-anim-source">' +
        '  <div class="ps-bx sr-main"></div><div class="ps-sr-foot"></div>' +
        '</div>',
      prompt: '본문 수치 중 실측값/시뮬레이션값/설계 가정값을 혼동 없이 구분해 표기하고, 하단 <p slot="source">에 측정 일자·환경·조건을 1줄로 명확히 적어줘.',
    },
    {
      id: 'intent-speaker-notes',
      category: 'story',
      title: '발표 대본 · 예상 Q&A 작성',
      tag: 'Notes',
      desc: '<template class="slide-note">에 구어체 대본과 질문 대비 보강',
      thumbHtml:
        '<div class="ps-scn ps-anim-notes">' +
        '  <div class="ps-nt-top"></div><div class="ps-nt-sheet"><div class="ps-ln"></div><div class="ps-ln sm"></div></div>' +
        '</div>',
      prompt: '슬라이드 본문 내용을 청중에게 자연스럽게 설명할 구어체 "말할 것" 대본과 까다로운 후속 질문에 답할 수치·근거 "질문 대비"를 <template class="slide-note">에 알차게 작성해줘.',
    },
    {
      id: 'intent-audience-tone',
      category: 'story',
      title: '청중 맞춤 톤 변경',
      tag: 'Audience',
      desc: '경영진(ROI·의사결정) / 엔지니어(아키텍처·수치) / 고객(가치) 맞춤',
      thumbHtml:
        '<div class="ps-scn ps-anim-persona">' +
        '  <div class="ps-ps-av"></div><div class="ps-ps-info"><div class="ps-ln"></div><div class="ps-ln sm"></div></div>' +
        '</div>',
      prompt: '이 슬라이드의 어조·용어·강조 포인트를 대상 청중(경영진 의사결정 / 기술 실무 검증 / 고객 제안 중 적절한 방향 또는 아래 지정 청중)에 맞게 설득력 있게 다듬어줘.',
    },
    {
      id: 'intent-story-flow',
      category: 'story',
      title: '앞뒤 장표 흐름 연결',
      tag: 'Flow',
      desc: '인접 슬라이드와 레이아웃 중복을 피하고 서사적 브리지 강화',
      thumbHtml:
        '<div class="ps-scn ps-anim-flow">' +
        '  <div class="ps-fl s1"></div><div class="ps-fl-a">→</div><div class="ps-fl s2"></div><div class="ps-fl-a">→</div><div class="ps-fl s3"></div>' +
        '</div>',
      prompt: '앞뒤 슬라이드를 함께 확인해서 이전 장표와 레이아웃·열 분할이 연속 중복되지 않게 차별화하고, 발표 서사가 매끄럽게 이어지도록 도입·결론 문구를 조정해줘.',
    },
    {
      id: 'intent-html-motion',
      category: 'lay',
      title: 'HTML 전용 지속 모션 주입',
      tag: 'HTML Motion',
      desc: 'PPT 불가 모션(.flow-dash·.cm-loop·.pulse-ring·SMIL·스캔빔) 적용',
      thumbHtml:
        '<svg class="ps-scn ps-svg-draw" viewBox="0 0 120 64">' +
        '  <path class="ps-dr-bg" d="M12 44 C42 44, 42 18, 72 18 L108 18"/>' +
        '  <path class="ps-hm-flow" d="M12 44 C42 44, 42 18, 72 18 L108 18"/>' +
        '  <circle class="ps-hm-pulse" cx="104" cy="18" r="5"/>' +
        '</svg>',
      prompt: '정적 PPT처럼 보이지 않도록 HTML/SVG 전용 모션(.flow-dash 흐름 점선, .dr+.cm-loop 광선 코멧, .pulse-ring 비콘, .scan-beam, .float-y, <animateMotion data-go="K" begin="indefinite"> 등) 중 장표 성격에 맞는 움직임을 1~2종 효과적으로 삽입해줘.',
    },
    {
      id: 'intent-color-rhythm',
      category: 'lay',
      title: '보조 · 의미 색상 확장',
      tag: 'Color Rhythm',
      desc: '단색 도배를 깨는 60-30-10 보조 포인트 & 의미 4색(--ok/warn/hot/bad) 배치',
      thumbHtml:
        '<div class="ps-scn ps-anim-sem4">' +
        '  <i class="s-ok"></i><i class="s-warn"></i><i class="s-hot"></i><i class="s-bad"></i>' +
        '</div>',
      prompt: '메인 액센트 한 색만 반복되는 단조로움을 깨고, 60-30-10 배색 원칙에 따라 보조색(--accent-2)·다크 포인트 서피스·의미 4색(--ok 정상, --warn 주의, --hot 경고, --bad 위험)을 적재적소에 분배해 시각 리듬을 살려줘(WCAG 대비 4.5:1+ 준수).',
    },
    {
      id: 'intent-art-direction',
      category: 'edit',
      title: '스위스 에디토리얼 · 창의성 강화',
      tag: 'Art Direction',
      desc: '균등 3열 카드 나열 탈피, 과감한 타이포·그리드·시각 증거 중심 재구성',
      thumbHtml:
        '<div class="ps-scn ps-anim-edit">' +
        '  <div class="ps-ed-line"></div><div class="ps-ed-title"></div>' +
        '  <div class="ps-ed-cols"><div class="ps-bx"></div><div class="ps-bx"></div></div>' +
        '</div>',
      prompt: '무난한 3열/4열 요약 카드 나열을 피하고, 과감한 디스플레이 타이포 대비·헤어라인 그리드·비대칭 여백·도면/차트 오버레이 등 스위스 에디토리얼 아트 디렉션으로 디자인 완성도와 창의성을 한 단계 끌어올려줘.',
    },
    {
      id: 'intent-boost-legibility',
      category: 'edit',
      title: '원거리 가독성 · 폰트 상향',
      tag: 'Legibility',
      desc: '18px 미만 작은 글씨와 희미한 대비를 발표장 원거리용 크기·명도로 상향',
      thumbHtml:
        '<div class="ps-scn ps-anim-legible">' +
        '  <span class="lg-sm">Aa</span><span class="lg-ar">→</span><span class="lg-bg">Aa</span>' +
        '</div>',
      prompt: '발표장 뒷자리에서도 막힘없이 읽히도록 본문 20px~24px+, 라벨 18px+ 이상으로 폰트 크기를 상향하고 행간과 명도 대비(4.5:1+)를 보정해줘.',
    },
    {
      id: 'intent-normalize-metrics',
      category: 'edit',
      title: '수치 · 단위 · 출처 통일',
      tag: 'Metrics',
      desc: '소수점 자릿수, %, ms 단위 표기와 고정폭 숫자(.num) · 출처 표기를 일관화',
      thumbHtml:
        '<div class="ps-scn ps-anim-norm">' +
        '  <div class="ps-nm-r"><i>12.4</i><span>%</span></div>' +
        '  <div class="ps-nm-r"><i>08.2</i><span>%</span></div>' +
        '</div>',
      prompt: '장표 내 모든 수치에 .num 고정폭 클래스를 적용하고 소수점 자릿수·단위 표기·기준 시점과 하단 <p slot="source">를 일관되게 통일해줘.',
    },
    {
      id: 'intent-concrete-case',
      category: 'story',
      title: '구체 사례 · 시나리오 추가',
      tag: 'Use Case',
      desc: '추상적 주장 대신 실제 적용 시나리오·워크플로 예시 제시',
      thumbHtml:
        '<div class="ps-scn ps-anim-zigzag">' +
        '  <div class="ps-bx z1"></div><div class="ps-bx z2"></div><div class="ps-bx z3"></div>' +
        '</div>',
      prompt: '추상적인 장점 나열 대신 "상황 → 적용 → 결과"가 구체적으로 그려지는 실제 시나리오 또는 적용 사례를 보강해 설득력을 높여줘.',
    },
    {
      id: 'intent-print-a11y',
      category: 'story',
      title: '인쇄(PDF) · 접근성 최적화',
      tag: 'Print/A11y',
      desc: 'WCAG 대비, .only 대표 지정(data-print-show), 정적 가독성 보장',
      thumbHtml:
        '<div class="ps-scn ps-anim-check">' +
        '  <div class="ps-ck-row"><i class="ok">✓</i><span></span></div>' +
        '  <div class="ps-ck-row"><i class="ok">✓</i><span></span></div>' +
        '</div>',
      prompt: 'PDF 인쇄와 원거리 가독성까지 문제없도록 텍스트 20px+/출처 18px+, 명도 대비 4.5:1+, .only 사용 시 data-print-show="1" 지정, 이모지 미사용 및 SVG 폰트 규칙을 완벽히 점검해줘.',
    },
  ];

  var CATALOG_CATEGORIES = [
    { id: 'all', label: '전체' },
    { id: 'chartjs', label: '기본 차트·그래프' },
    { id: 'advdata', label: '고급데이터·표' },
    { id: 'diagram', label: '구조·도식·UML' },
    { id: 'framework', label: '전략·프레임워크' },
    { id: 'layout', label: '레이아웃' },
    { id: 'toc', label: '목차·내비게이션' },
    { id: 'backdrop', label: '배경·분위기' },
    { id: 'typography', label: '타이포·글자모션' },
    { id: 'gallery', label: '이미지·갤러리' },
    { id: 'motion', label: '모션·지속연출' },
    { id: 'interactive', label: '인터랙션 도구' },
    { id: 'visual', label: '비주얼·컴포넌트' },
  ];

  var CATALOG = [
    // 1. layout (12)
    {
      id: 'asymmetric-60-40',
      category: 'layout',
      title: '비대칭 60:40 분할',
      tag: 'Layout',
      desc: '좌측 대형 시각자료와 우측 핵심 요약 카드 배치',
      thumbHtml:
        '<div class="ps-scn ps-anim-asym">' +
        '  <div class="ps-bx ps-asym-l"><div class="ps-dot"></div></div>' +
        '  <div class="ps-asym-r"><div class="ps-ln"></div><div class="ps-ln"></div><div class="ps-ln sm"></div></div>' +
        '</div>',
      prompt: '현재 슬라이드를 60:40 비대칭 레이아웃으로 재구성해서, 왼쪽 넓은 영역에는 핵심 시각 자료(도표/캡처)를, 오른쪽에는 번호가 매겨진 요약 카드 2~3개를 배치해줘.',
    },
    {
      id: 'before-after',
      category: 'layout',
      title: 'Before / After 비교',
      tag: 'Layout',
      desc: '기존 방식과 개선안을 좌우로 나란히 대조',
      thumbHtml:
        '<div class="ps-scn ps-anim-ba">' +
        '  <div class="ps-bx ps-ba-l"><span>BEFORE</span></div>' +
        '  <div class="ps-ba-arr">→</div>' +
        '  <div class="ps-bx ps-ba-r"><span>AFTER</span></div>' +
        '</div>',
      prompt: '기존 방식(Before)과 개선안(After)을 좌우 2단 대조 구조로 만들고, 기존 쪽은 차분하게 낮추고 개선안 쪽 핵심 수치와 장점을 강조해줘.',
    },
    {
      id: 'bento-grid',
      category: 'layout',
      title: '벤토 그리드',
      tag: 'Layout',
      desc: '크기가 다른 모듈형 카드를 격자로 리듬감 있게 배치',
      thumbHtml:
        '<div class="ps-scn ps-anim-bento">' +
        '  <div class="ps-bx b1"></div><div class="ps-bx b2"></div>' +
        '  <div class="ps-bx b3"></div><div class="ps-bx b4"></div>' +
        '</div>',
      prompt: '여러 요소를 중요도에 따라 크기가 다른 벤토(Bento) 그리드 카드로 리듬감 있게 배치해줘.',
    },
    {
      id: 'kpi-strip',
      category: 'layout',
      title: '상단 흐름 + 하단 KPI',
      tag: 'Layout',
      desc: '위에는 전체 구조도, 아래에는 정량 지표 3~4개 스트립',
      thumbHtml:
        '<div class="ps-scn ps-anim-kpistrip">' +
        '  <div class="ps-bx ks-top"></div>' +
        '  <div class="ps-ks-bot"><div class="ps-bx k1"></div><div class="ps-bx k2"></div><div class="ps-bx k3"></div></div>' +
        '</div>',
      prompt: '상단에는 전체 흐름이나 시스템 구조도를 배치하고, 하단에는 핵심 정량 KPI 3~4개를 요약 스트립으로 배치해줘.',
    },
    {
      id: 'three-pillars',
      category: 'layout',
      title: '3대 핵심 기둥',
      tag: 'Layout',
      desc: '전략·원칙·특징 3가지를 수직 3열 기둥으로 정리',
      thumbHtml:
        '<div class="ps-scn ps-anim-pillars">' +
        '  <div class="ps-bx p1"></div><div class="ps-bx p2"></div><div class="ps-bx p3"></div>' +
        '</div>',
      prompt: '핵심 내용 3가지를 균형 잡힌 3열 기둥(Pillar) 레이아웃으로 구성하고, 단순 텍스트 나열 대신 각 기둥마다 상단 아이콘/핵심 수치를 넣어줘.',
    },
    {
      id: 'magazine-editorial',
      category: 'layout',
      title: '에디토리얼 타이포 분할',
      tag: 'Layout',
      desc: '잡지형 헤어라인 구분선과 큰 제목 중심 여백 구성',
      thumbHtml:
        '<div class="ps-scn ps-anim-edit">' +
        '  <div class="ps-ed-line"></div>' +
        '  <div class="ps-ed-title"></div>' +
        '  <div class="ps-ed-cols"><div class="ps-bx"></div><div class="ps-bx"></div></div>' +
        '</div>',
      prompt: '얇은 헤어라인 구분선과 큰 타이포그래피 위계가 살아나는 매거진 에디토리얼 스타일로 여백을 살려 구성해줘.',
    },
    {
      id: 'spotlight-split',
      category: 'layout',
      title: '스포트라이트 확대 분할',
      tag: 'Layout',
      desc: '좌측 전체 화면 위치 표기 + 우측 확대 설명 연동',
      thumbHtml:
        '<div class="ps-scn ps-anim-spotsplit">' +
        '  <div class="ps-bx ss-l"><div class="ps-ss-ring"></div></div>' +
        '  <div class="ps-bx ss-r"><div class="ps-ln"></div><div class="ps-ln sm"></div></div>' +
        '</div>',
      prompt: '좌측에는 전체 화면/도면을 두고 우측에는 특정 영역을 확대한 해석 패널을 배치해 시선이 바로 연결되게 해줘.',
    },
    {
      id: 'fullbleed-hero',
      category: 'layout',
      title: '풀블리드 전환 메시지',
      tag: 'Layout',
      desc: '여백 없이 꽉 찬 배경 위 한 문장 핵심 임팩트',
      thumbHtml:
        '<div class="ps-scn ps-anim-hero">' +
        '  <div class="ps-hr-t"></div><div class="ps-hr-u"></div><div class="ps-hr-s"></div>' +
        '</div>',
      prompt: 'data-layout="bleed" 풀블리드 장표로 전환해 군더더기 없이 임팩트 있는 한 문장 핵심 메시지를 크게 배치해줘.',
    },
    {
      id: 'zigzag-story',
      category: 'layout',
      title: '지그재그 S자 스토리',
      tag: 'Layout',
      desc: '시선 흐름에 따라 좌→우→좌 지그재그 단계 연결',
      thumbHtml:
        '<div class="ps-scn ps-anim-zigzag">' +
        '  <div class="ps-bx z1"></div><div class="ps-bx z2"></div><div class="ps-bx z3"></div>' +
        '</div>',
      prompt: '문제 → 원인 → 해결 또는 3~4단계 전개가 시선을 따라 자연스럽게 이어지는 지그재그 스토리 레이아웃으로 배치해줘.',
    },
    {
      id: 'chapter-divider',
      category: 'layout',
      title: '표지 · 챕터 디바이더',
      tag: 'Bleed',
      desc: '섹션 전환을 알리는 대형 챕터 번호 + 풀블리드 타이틀',
      thumbHtml:
        '<div class="ps-scn ps-anim-divider">' +
        '  <div class="ps-dv-num">02</div><div class="ps-dv-bar"></div>' +
        '</div>',
      prompt: 'data-layout="bleed" 챕터 구분 장표로 큼직한 파트 번호, 장식 구분선, 섹션 핵심 질문 1문장을 세련되게 배치해줘.',
    },
    {
      id: 'four-column-grid',
      category: 'layout',
      title: '4열 균형 그리드',
      tag: 'Layout',
      desc: '4가지 핵심 모듈·원칙을 번호 배지와 함께 수평 정렬',
      thumbHtml:
        '<div class="ps-scn ps-anim-fourcol">' +
        '  <div class="ps-bx fc1"></div><div class="ps-bx fc2"></div><div class="ps-bx fc3"></div><div class="ps-bx fc4"></div>' +
        '</div>',
      prompt: '4개 핵심 항목을 번호 배지와 상단 포인트 라인이 있는 4열 균형 카드로 정돈해줘(단순 텍스트 나열 대신 수치·아이콘 동반).',
    },
    {
      id: 'sidebar-toc-layout',
      category: 'toc',
      title: '좌측 목차 + 우측 본문',
      tag: 'TOC Layout',
      desc: '왼쪽 좁은 목차/단계 레일로 현재 위치를 짚고 오른쪽 본문 전개',
      thumbHtml:
        '<div class="ps-scn ps-anim-sidebar">' +
        '  <div class="ps-sb-nav"><i class="on"></i><i></i><i></i></div>' +
        '  <div class="ps-bx ps-sb-main"></div>' +
        '</div>',
      prompt: '좌측 25% 영역에 목차·진행 단계 인디케이터를 고정하고 우측 75% 본문 영역에 상세 내용을 배치해 현재 맥락이 한눈에 보이게 해줘.',
    },

    // 1.5. toc (10)
    {
      id: 'toc-metaphor-track',
      category: 'toc',
      title: '도메인 메타포 진행 트랙',
      tag: 'data-progress-track',
      desc: '발표 주제에 맞춘 트랙 위를 전용 SVG 마커가 장표 전환마다 부드럽게 이동',
      thumbHtml:
        '<div class="ps-scn ps-anim-toc-track">' +
        '  <div class="ps-toc-rail"><div class="ps-toc-fill"></div></div>' +
        '  <div class="ps-toc-nodes"><i class="n1"></i><i class="n2"></i><i class="n3"></i></div>' +
        '  <div class="ps-toc-runner"></div>' +
        '</div>',
      prompt: '발표 주제에 어울리는 시각적 트랙(예: 도로·노선·회로·상승 곡선·공정 레일 등 주제 맞춤 자유 디자인) 안에 runtime/engine.js 내장 data-progress-track="chapter"(또는 "slide"), [data-track-fill], [data-track-marker](주제를 상징하는 인라인 SVG 마커), [data-track-stop="챕터명"]을 배치해 장표가 바뀔 때마다 마커가 부드럽게 이동하고 클릭 점프도 되게 해줘.',
    },
    {
      id: 'toc-bento-index',
      category: 'toc',
      title: '벤토 모듈형 목차 보드',
      tag: 'Bento TOC',
      desc: '비중이 다른 모듈 카드 격자에 대형 번호(01~04)·부제·클릭 점프 배치',
      thumbHtml:
        '<div class="ps-scn ps-anim-toc-bento">' +
        '  <div class="ps-tb big"><i>01</i><span></span></div>' +
        '  <div class="ps-tb sm a"><i>02</i></div>' +
        '  <div class="ps-tb sm b"><i>03</i></div>' +
        '</div>',
      prompt: '전체 목차를 균등 리스트 대신 비중별 크기가 다른 벤토(Bento) 카드 격자로 구성해줘. 핵심 챕터 카드는 넓게, 보조 챕터는 컴팩트하게 배치하고 대형 숫자(01, 02...), 1줄 요약, [data-track-stop="챕터명"] 클릭 점프를 연결해줘.',
    },
    {
      id: 'toc-editorial-index',
      category: 'toc',
      title: '매거진 에디토리얼 숫자 목차',
      tag: 'Editorial Index',
      desc: '대형 세리프/디스플레이 번호와 헤어라인 구분선 중심의 여백 미학 목차',
      thumbHtml:
        '<div class="ps-scn ps-anim-toc-ed">' +
        '  <div class="ps-te-row hi"><b>01</b><span></span></div>' +
        '  <div class="ps-te-row"><b>02</b><span></span></div>' +
        '  <div class="ps-te-row"><b>03</b><span></span></div>' +
        '</div>',
      prompt: '화보집·매거진 인덱스처럼 얇은 1px 헤어라인 구분선과 좌측 대형 번호(01~05), 넉넉한 여백으로 구성된 에디토리얼 목차 장표를 설계해줘. hover 및 활성 항목에는 --accent 하이라이트 선과 챕터 이동([data-track-stop])을 넣어줘.',
    },
    {
      id: 'toc-route-map',
      category: 'toc',
      title: '노선도 · 분기 맵 목차',
      tag: 'Route Map',
      desc: '지하철 노선도처럼 정거장 노드와 꺾임 선이 챕터 흐름·분기 관계를 연결',
      thumbHtml:
        '<svg class="ps-scn ps-anim-toc-route" viewBox="0 0 120 64">' +
        '  <path class="ps-tr-line" pathLength="1" d="M16 44 H48 L64 20 H104" />' +
        '  <path class="ps-tr-sub" pathLength="1" d="M48 44 H96" />' +
        '  <circle class="ps-tr-nd on" cx="16" cy="44" r="4.5" />' +
        '  <circle class="ps-tr-nd" cx="48" cy="44" r="4.5" />' +
        '  <circle class="ps-tr-nd" cx="64" cy="20" r="4.5" />' +
        '  <circle class="ps-tr-nd hi" cx="104" cy="20" r="4.5" />' +
        '</svg>',
      prompt: '메트로 노선도나 흐름 지도처럼 꺾임 선(.dr/.flow-dash)과 정거장 노드 원형 배지로 챕터 간 선후 및 분기 구조를 시각화한 목차를 그려줘. 각 정거장 노드에 [data-track-stop] 클릭 점프를 달아 탐색할 수 있게 해줘.',
    },
    {
      id: 'toc-orbital-hub',
      category: 'toc',
      title: '방사형 · 궤도 허브 목차',
      tag: 'Orbital TOC',
      desc: '중앙 핵심 비전 주위로 각 챕터 노드가 궤도·방사형으로 펼쳐진 구조',
      thumbHtml:
        '<div class="ps-scn ps-anim-toc-orb">' +
        '  <div class="ps-to-ring"></div>' +
        '  <div class="ps-to-orbit"><i class="ps-to-sat a"></i><i class="ps-to-sat b"></i><i class="ps-to-sat c"></i></div>' +
        '  <div class="ps-to-core"></div>' +
        '</div>',
      prompt: '가운데 원형 허브에 전체 핵심 주제를 두고, 동심원 궤도 라인을 따라 각 챕터 노드가 방사형으로 연결되는 목차 장표를 설계해줘. SVG 연결선은 .flow-dash로 은은히 흐르고 각 노드는 [data-track-stop]으로 바로 이동하게 해줘.',
    },
    {
      id: 'toc-divider-focus',
      category: 'toc',
      title: '챕터 전환 포커스 디바이더',
      tag: 'Section Focus',
      desc: '전체 목차 중 지금 들어가는 현재 챕터만 선명히 밝히고 나머지는 흐리게 처리',
      thumbHtml:
        '<div class="ps-scn ps-anim-toc-focus">' +
        '  <div class="ps-tf-item f1 on"></div>' +
        '  <div class="ps-tf-item f2"></div>' +
        '  <div class="ps-tf-item f3"></div>' +
        '</div>',
      prompt: '컨설팅 덱의 섹션 디바이더(bleed)처럼 전체 목차 목록을 동일 구조로 유지하되, 현재 진입한 챕터만 var(--accent) 배지·밝은 카드(.hi)로 선명하게 돋보이고 나머지 지나간/예정 챕터는 data-dim 또는 낮은 투명도로 정리해 청중에게 현재 위치를 각인시켜줘.',
    },
    {
      id: 'toc-floating-dock',
      category: 'toc',
      title: '플로팅 글래스 챕터 독',
      tag: 'Floating Dock',
      desc: '하단·상단 반투명 유리 알약 바 안에서 현재 챕터가 강조되고 클릭 점프',
      thumbHtml:
        '<div class="ps-scn ps-anim-toc-dock">' +
        '  <div class="ps-tdk-bar"><span class="ps-tdk-pill"></span><i></i><i></i><i></i><i></i></div>' +
        '</div>',
      prompt: '슬라이드 하단 또는 측면 여백에 반투명 유리 알약 바(.glass-card) 형태의 플로팅 챕터 독을 배치하고, 현재 활성 챕터 알약만 var(--accent)로 강조하며 각 알약에 [data-track-stop] 클릭 이동을 연결해 깔끔한 앱형 내비게이션을 만들어줘.',
    },
    {
      id: 'toc-breadcrumb-stepper',
      category: 'toc',
      title: '계층 브레드크럼 · 스텝 바',
      tag: 'Breadcrumb',
      desc: '상위 파트 > 현재 챕터 > 세부 단계 경로를 수평 스텝퍼로 명확히 표시',
      thumbHtml:
        '<div class="ps-scn ps-anim-toc-crumb">' +
        '  <span class="ps-tcr c1 done"></span><b>›</b><span class="ps-tcr c2 now"></span><b>›</b><span class="ps-tcr c3"></span>' +
        '</div>',
      prompt: '슬라이드 상단이나 본문 상단에 "전체 > 현재 챕터 > 세부 주제" 또는 번호 원형 스텝퍼(완료·진행중·대기) 형태의 브레드크럼 경로 바를 넣어 깊은 구조 발표에서도 청중이 길을 잃지 않게 해줘.',
    },
    {
      id: 'toc-summary-grid',
      category: 'toc',
      title: '미니 프리뷰 요약 목차 그리드',
      tag: 'Summary Grid',
      desc: '각 섹션의 대표 미니 와이어프레임·핵심 지표를 카드 썸네일로 모아 점프',
      thumbHtml:
        '<div class="ps-scn ps-anim-toc-grid">' +
        '  <div class="ps-tg-card g1 hi"><span class="m"></span></div>' +
        '  <div class="ps-tg-card g2"><span class="m"></span></div>' +
        '  <div class="ps-tg-card g3"><span class="m"></span></div>' +
        '  <div class="ps-tg-card g4"><span class="m"></span></div>' +
        '</div>',
      prompt: '각 챕터 카드 안에 제목뿐 아니라 그 챕터가 다룰 그래프·구조·수치를 상징하는 미니 와이어프레임/스파크라인 미리보기를 함께 담은 Summary Grid 목차를 만들고, 카드 클릭([data-track-stop])으로 해당 섹션으로 바로 점프하게 해줘.',
    },
    {
      id: 'toc-accordion-agenda',
      category: 'toc',
      title: '클릭 펼침형 아젠다 목차',
      tag: 'data-tabs TOC',
      desc: '챕터를 클릭하면 세부 소주제·발표 시간·핵심 질문이 우측/하단에 즉시 전환',
      thumbHtml:
        '<div class="ps-scn ps-anim-toc-acc">' +
        '  <div class="ps-ta-list"><i class="a1 on"></i><i class="a2"></i><i class="a3"></i></div>' +
        '  <div class="ps-ta-detail"><span></span><span class="s"></span></div>' +
        '</div>',
      prompt: 'runtime/engine.js 내장 data-tabs / [data-tab-btn] / [data-tab-panel]을 활용해 좌측 챕터 목차를 누를 때마다 우측 상세 패널에 해당 챕터의 핵심 질문, 포함 장표, 예상 소요 시간이 즉시 전환되는 인터랙티브 아젠다 슬라이드를 만들어줘(바로 이동 버튼에는 [data-track-stop] 병행 가능).',
    },

    // 2. chartjs (16)
    {
      id: 'bar-chart',
      category: 'chartjs',
      title: '막대 비교 차트',
      tag: 'SVG Chart',
      desc: '항목별 크기/성과 차이를 직관적 막대로 시각화',
      thumbHtml:
        '<div class="ps-scn ps-anim-bar">' +
        '  <div class="ps-bar b1"></div><div class="ps-bar b2"></div><div class="ps-bar b3"></div><div class="ps-bar b4"></div>' +
        '</div>',
      prompt: '수치 비교 데이터를 인라인 SVG 세로 막대 차트(배경 격자 먼저, 막대 높이 애니메이션 + 수치 <text class="svg-label num">은 마지막에 그려 겹침 방지)로 시각화하고, 1등/목표 막대만 var(--accent) 또는 var(--ok)로 강조해줘.',
    },
    {
      id: 'horizontal-bar',
      category: 'chartjs',
      title: '가로 막대 · 순위 차트',
      tag: 'SVG Chart',
      desc: '긴 항목명을 좌측에 두고 크기 순위를 가로 막대로 비교',
      thumbHtml:
        '<div class="ps-scn ps-anim-hbar">' +
        '  <div class="ps-hb h1"></div><div class="ps-hb h2"></div><div class="ps-hb h3"></div>' +
        '</div>',
      prompt: '항목명이 길거나 순위 비교가 핵심일 때 좌측 항목 라벨(>=20px)과 우측 가로 막대(.sx) + 우측 끝 수치(.num)로 가독성 높은 가로 막대 차트를 그려 상위 항목을 강조해줘.',
    },
    {
      id: 'grouped-bar',
      category: 'chartjs',
      title: '그룹 비교 막대',
      tag: 'SVG Chart',
      desc: '구간마다 여러 계열(예: 기존 vs 신규) 막대를 쌍으로 비교',
      thumbHtml:
        '<div class="ps-scn ps-anim-gbar">' +
        '  <div class="ps-gb-pair"><i class="a"></i><i class="b"></i></div>' +
        '  <div class="ps-gb-pair"><i class="a"></i><i class="b hi"></i></div>' +
        '  <div class="ps-gb-pair"><i class="a"></i><i class="b"></i></div>' +
        '</div>',
      prompt: '카테고리별로 2~3개 계열 수치를 나란히 대조하는 인라인 SVG 그룹 비교 막대 차트와 상단 색상 범례, 막대 상단 수치 라벨(.svg-label)을 그려줘.',
    },
    {
      id: 'stacked-area',
      category: 'chartjs',
      title: '누적 막대 · 영역 차트',
      tag: 'SVG Chart',
      desc: '전체 합계 추이와 내부 구성 요소별 비중 변화를 동시 표현',
      thumbHtml:
        '<div class="ps-scn ps-anim-stacked">' +
        '  <div class="ps-skb"><span class="t"></span><span class="b"></span></div>' +
        '  <div class="ps-skb"><span class="t"></span><span class="b"></span></div>' +
        '  <div class="ps-skb hi"><span class="t"></span><span class="b"></span></div>' +
        '</div>',
      prompt: '전체 총량과 세부 구성 항목의 비중 변화를 함께 보여주기 위해 인라인 SVG 누적 막대 또는 누적 영역 차트(영역 fill opacity + 상단 경계선 + 마지막 <text class="svg-label">)로 표현해줘.',
    },
    {
      id: 'floating-bar',
      category: 'chartjs',
      title: '플로팅 · 구간 범위 막대',
      tag: 'SVG Chart',
      desc: '최소~최대 허용 구간이나 기간 범위를 떠 있는 막대로 표시',
      thumbHtml:
        '<div class="ps-scn ps-anim-fbar">' +
        '  <div class="ps-fb f1"></div><div class="ps-fb f2"></div><div class="ps-fb f3"></div>' +
        '</div>',
      prompt: '단일 값이 아닌 [최솟값~최댓값] 범위나 허용 오차 구간을 인라인 SVG 플로팅 막대 차트(양끝 수치 라벨 포함)로 시각화해줘.',
    },
    {
      id: 'line-trend',
      category: 'chartjs',
      title: '추이 · 라인 그래프',
      tag: 'SVG Chart',
      desc: '시간/구간에 따른 변화 추세와 변곡점 마커 표시',
      thumbHtml:
        '<svg class="ps-scn ps-svg-line" viewBox="0 0 120 64">' +
        '  <path class="ps-l-grid" d="M12 52 H108 M12 34 H108 M12 16 H108"/>' +
        '  <path class="ps-l-path" pathLength="1" d="M14 48 L40 38 L66 42 L94 18 L108 14"/>' +
        '  <circle class="ps-l-dot" cx="94" cy="18" r="3.5"/>' +
        '</svg>',
      prompt: '시간/구간별 추이를 SVG 라인 그래프(.dr + pathLength="1" + .cm-loop)로 그리고, 선과 최소 24px 떨어진 위치에 <text class="svg-label"> 수치 콜아웃을 마지막 DOM 순서로 그려줘.',
    },
    {
      id: 'stepped-line',
      category: 'chartjs',
      title: '계단형 스텝 라인',
      tag: 'SVG Chart',
      desc: '특정 시점마다 계단식으로 값이 도약하는 제어/요금 변화',
      thumbHtml:
        '<svg class="ps-scn ps-svg-step" viewBox="0 0 120 64">' +
        '  <path class="ps-l-grid" d="M12 52 H108 M12 20 H108"/>' +
        '  <path class="ps-st-path" pathLength="1" d="M14 48 H42 V36 H72 V24 H94 V16 H108"/>' +
        '</svg>',
      prompt: 'PLC 상태 전이, 단계별 단가/임계치처럼 이산적으로 값이 바뀌는 데이터를 수직·수평 직각 연결 SVG 스텝 라인 차트(.dr pathLength="1")로 그려줘.',
    },
    {
      id: 'multi-axis-line',
      category: 'chartjs',
      title: '이중 Y축 멀티 라인',
      tag: 'SVG Chart',
      desc: '단위가 다른 두 지표(예: 온도 vs 수율)의 추세를 좌/우 축으로 동시 비교',
      thumbHtml:
        '<svg class="ps-scn ps-svg-multi" viewBox="0 0 120 64">' +
        '  <path class="ps-l-path" pathLength="1" d="M14 48 L44 36 L74 26 L106 16"/>' +
        '  <path class="ps-ml-2" pathLength="1" d="M14 20 L44 28 L74 42 L106 48"/>' +
        '</svg>',
      prompt: '단위나 스케일이 다른 두 핵심 지표를 좌측 Y축(--accent-2)과 우측 Y축(--warn)으로 색상을 분리한 인라인 SVG 이중 Y축 멀티 라인 차트로 그려줘.',
    },
    {
      id: 'combo-bar-line',
      category: 'chartjs',
      title: '콤보 차트 (막대 + 라인)',
      tag: 'SVG Chart',
      desc: '거래량/생산량 막대 위에 성장률/효율 추세선을 겹쳐 비교',
      thumbHtml:
        '<div class="ps-scn ps-anim-combo">' +
        '  <div class="ps-cb-bars"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i></div>' +
        '  <svg class="ps-cb-svg" viewBox="0 0 120 64"><path class="ps-cb-ln" pathLength="1" d="M22 44 L48 34 L74 26 L98 14"/></svg>' +
        '</div>',
      prompt: '절대량(막대)과 비율/추세(꺾은선 .dr)를 한 SVG 캔버스에 겹쳐 그리되, 격자 → 막대 → 추세선 → 마지막 <text class="svg-label"> 순서를 지켜 수치 가림(W19)이 없게 구성해줘.',
    },
    {
      id: 'pie-chart',
      category: 'chartjs',
      title: '파이 차트 (원형 비율)',
      tag: 'SVG Chart',
      desc: '전체 100% 중 항목별 점유 비중을 조각 원형으로 표현',
      thumbHtml:
        '<svg class="ps-scn ps-svg-pie" viewBox="0 0 120 64">' +
        '  <circle class="ps-pi-base" cx="60" cy="32" r="20"/>' +
        '  <path class="ps-pi-slice" d="M60 32 L60 12 A20 20 0 0 1 79 38 Z"/>' +
        '</svg>',
      prompt: '구성 비율 100%를 SVG 원형 <path d="M cx cy L ... A ... Z"> 부채꼴 조각 파이 차트(가장 중요한 조각 강조 분리 + 바깥쪽 리드선 범례)로 정확히 작도해줘.',
    },
    {
      id: 'donut-gauge',
      category: 'chartjs',
      title: '도넛 · 달성률 게이지',
      tag: 'SVG Chart',
      desc: '목표 달성률이나 구성 비율을 중앙 수치가 있는 원형 링으로 표시',
      thumbHtml:
        '<svg class="ps-scn ps-svg-donut" viewBox="0 0 120 64">' +
        '  <circle class="ps-d-bg" cx="60" cy="32" r="20"/>' +
        '  <circle class="ps-d-fg" cx="60" cy="32" r="20" pathLength="100"/>' +
        '</svg>',
      prompt: '비중 또는 목표 달성률을 stroke-dasharray="100" 기반 SVG 원형 도넛 링(transform: rotate(-90deg))으로 만들고, 원 중앙에 큰 .num 숫자와 짧은 상태 라벨을 배치해줘.',
    },
    {
      id: 'polar-area',
      category: 'chartjs',
      title: '폴라 에어리어 (극좌표)',
      tag: 'SVG Chart',
      desc: '동일 각도 부채꼴의 반지름 길이로 항목별 강도·비중 비교',
      thumbHtml:
        '<svg class="ps-scn ps-svg-polar" viewBox="0 0 120 64">' +
        '  <circle class="ps-pl-g" cx="60" cy="32" r="22"/>' +
        '  <path class="ps-pl-1" d="M60 32 L60 10 A22 22 0 0 1 82 32 Z"/>' +
        '  <path class="ps-pl-2" d="M60 32 L76 32 A16 16 0 0 1 60 48 Z"/>' +
        '  <path class="ps-pl-3" d="M60 32 L60 44 A12 12 0 0 1 48 32 Z"/>' +
        '</svg>',
      prompt: '동심원 눈금(r=40/80/120) 위에 동일 각도(예: 45도/60도) 부채꼴 <path>의 반지름을 값 비례로 계산한 SVG 폴라 에어리어 차트와 바깥쪽 라벨(<text class="svg-label">)을 그려줘.',
    },
    {
      id: 'radar-chart',
      category: 'chartjs',
      title: '레이더 · 스파이더 차트',
      tag: 'SVG Chart',
      desc: '5~6개 평가 축의 균형도와 AS-IS vs TO-BE 면적 비교',
      thumbHtml:
        '<svg class="ps-scn ps-svg-radar" viewBox="0 0 120 64">' +
        '  <polygon class="ps-rd-bg" points="60,8 84,24 75,52 45,52 36,24"/>' +
        '  <polygon class="ps-rd-fg" points="60,13 78,26 70,47 47,46 42,27"/>' +
        '</svg>',
      prompt: '정오각형/정육각형 동심원 축선 먼저 그린 뒤 기존(회색 점선 polygon)과 개선(accent 반투명 polygon) 면적을 겹치고, 각 꼭짓점 바깥 28px 위치에 축 이름(<text class="svg-label">)을 마지막에 그려줘.',
    },
    {
      id: 'scatter-plot',
      category: 'chartjs',
      title: '산점도 · 상관 분포',
      tag: 'SVG Chart',
      desc: 'X/Y 좌표 점 군집과 추세 회귀선으로 상관관계 입증',
      thumbHtml:
        '<svg class="ps-scn ps-svg-scatter" viewBox="0 0 120 64">' +
        '  <line class="ps-sc-reg" pathLength="1" x1="18" y1="50" x2="102" y2="14"/>' +
        '  <circle class="ps-sc-pt" cx="28" cy="44" r="2.6"/><circle class="ps-sc-pt" cx="44" cy="40" r="2.6"/>' +
        '  <circle class="ps-sc-pt hi" cx="66" cy="28" r="3"/><circle class="ps-sc-pt" cx="84" cy="22" r="2.6"/>' +
        '</svg>',
      prompt: 'X/Y 격자 위에 각 데이터 <circle> 군집, 추세 회귀선(.dr), 이상치 강조 마커, 그리고 마지막 순서 <text class="svg-label">로 인라인 SVG 산점도 차트를 그려줘.',
    },
    {
      id: 'scatter-bubble',
      category: 'chartjs',
      title: '버블 차트 (3차원 변수)',
      tag: 'SVG Chart',
      desc: 'X/Y 위치와 제3의 크기(버블 면적) 변수를 동시에 표현',
      thumbHtml:
        '<div class="ps-scn ps-anim-scatter">' +
        '  <div class="ps-sc-b sb1"></div><div class="ps-sc-b sb2"></div><div class="ps-sc-b sb3"></div><div class="ps-sc-b sb4"></div>' +
        '</div>',
      prompt: '사분면 격자 위에 두 평가 축(X/Y)과 규모(반지름 r) 3개 변수를 반투명 SVG <circle> 버블로 그리고, 원 내부/바깥에 겹치지 않는 라벨(<text class="svg-label">)을 달아줘.',
    },
    {
      id: 'semicircle-gauge',
      category: 'chartjs',
      title: '반원 계기판 게이지',
      tag: 'SVG Chart',
      desc: '임계치 구간(정상·주의·위험)과 현재 계측 바늘을 직관적으로 표시',
      thumbHtml:
        '<svg class="ps-scn ps-svg-semi" viewBox="0 0 120 64">' +
        '  <path class="ps-sm-arc" d="M26 50 A34 34 0 0 1 94 50"/>' +
        '  <line class="ps-sm-ndl" x1="60" y1="50" x2="84" y2="26"/>' +
        '  <circle cx="60" cy="50" r="4" fill="#38BDF8"/>' +
        '</svg>',
      prompt: '반원 아크 <path d="M ... A r r 0 0 1 ..."> 위에 정상(--ok)/주의(--warn)/위험(--bad) 구간과 회전 바늘, 그리고 하단 중앙 큰 수치(.num)가 들어간 SVG 계기판을 그려줘.',
    },

    // 3. advdata (16)
    {
      id: 'kpi-dashboard',
      category: 'advdata',
      title: 'KPI 지표 대시보드',
      tag: 'Data',
      desc: '핵심 숫자(.num), 증감 배지, 미니 스파크바 조합',
      thumbHtml:
        '<div class="ps-scn ps-anim-kpidash">' +
        '  <div class="ps-bx kd1"><div class="ps-kd-num"></div><div class="ps-kd-sub"></div></div>' +
        '  <div class="ps-bx kd2"><div class="ps-kd-num"></div><div class="ps-kd-sub"></div></div>' +
        '</div>',
      prompt: '핵심 성과 지표(KPI)를 큰 숫자(.num), 전월/기준 대비 증감률, 미니 보조 바가 함께 보이는 대시보드 카드들로 구성해줘.',
    },
    {
      id: 'comparison-matrix',
      category: 'advdata',
      title: '비교 매트릭스 표',
      tag: 'Table',
      desc: '여러 대안의 기준별 스펙 비교 및 추천 열 하이라이트',
      thumbHtml:
        '<div class="ps-scn ps-anim-matrix">' +
        '  <div class="ps-mx-col"></div><div class="ps-mx-col hi"></div><div class="ps-mx-col"></div>' +
        '</div>',
      prompt: '여러 대안/모델을 기준별로 비교하는 표를 깔끔하게 만들고, 우리가 권장하는 열(Column)에만 강조 테두리와 배경 톤을 넣어줘.',
    },
    {
      id: 'sparkline-table',
      category: 'advdata',
      title: '스파크라인 요약 표',
      tag: 'Data',
      desc: '표 행마다 최근 추세 미니 선 그래프(Sparkline)를 내장',
      thumbHtml:
        '<div class="ps-scn ps-anim-sparktbl">' +
        '  <div class="ps-spt-r"><span></span><svg viewBox="0 0 40 14"><path d="M2 11 L14 8 L26 9 L38 3"/></svg></div>' +
        '  <div class="ps-spt-r"><span></span><svg viewBox="0 0 40 14"><path d="M2 5 L14 9 L26 6 L38 11"/></svg></div>' +
        '</div>',
      prompt: '정적 숫자만 나열된 표 대신, 각 행 우측에 최근 추세를 한눈에 읽을 수 있는 미니 인라인 SVG 스파크라인과 상태 배지를 넣어줘.',
    },
    {
      id: 'heatmap-grid',
      category: 'advdata',
      title: '히트맵 강도 매트릭스',
      tag: 'Data',
      desc: '행×열 교차 지점의 빈도·위험도·성능을 색상 농도로 시각화',
      thumbHtml:
        '<div class="ps-scn ps-anim-heatmap">' +
        '  <i class="h1"></i><i class="h2"></i><i class="h4"></i><i class="h2"></i>' +
        '  <i class="h3"></i><i class="h4"></i><i class="h1"></i><i class="h3"></i>' +
        '</div>',
      prompt: '시간대×구간 또는 항목×지표별 밀도·성능 차이를 색상 농도와 수치로 즉시 구분할 수 있는 히트맵 매트릭스로 시각화해줘.',
    },
    {
      id: 'treemap-chart',
      category: 'advdata',
      title: '트리맵 · 면적 비중',
      tag: 'Data',
      desc: '계층 카테고리의 크기 비중을 중첩 사각형 면적으로 분할',
      thumbHtml:
        '<div class="ps-scn ps-anim-treemap">' +
        '  <div class="ps-bx tm1"></div><div class="ps-tm-r"><div class="ps-bx tm2"></div><div class="ps-bx tm3"></div></div>' +
        '</div>',
      prompt: '비용·예산·용량 등 여러 세부 항목이 전체에서 차지하는 비율을 면적 크기 순 사각형 트리맵(Treemap)으로 한눈에 비교해줘.',
    },
    {
      id: 'sunburst-chart',
      category: 'advdata',
      title: '선버스트 · 다계층 링',
      tag: 'Data',
      desc: '대분류(안쪽 링)에서 소분류(바깥 링)로 뻗어나가는 계층 비중',
      thumbHtml:
        '<svg class="ps-scn ps-svg-sunburst" viewBox="0 0 120 64">' +
        '  <circle class="ps-sb-in" cx="60" cy="32" r="11"/>' +
        '  <circle class="ps-sb-out" cx="60" cy="32" r="21"/>' +
        '</svg>',
      prompt: '대분류(안쪽 240/360 호) → 중·소분류(바깥쪽 동심원 아크 <path>)가 같은 중심점(cx, cy)을 공유하는 선버스트 링 SVG로 그리고, 각 조각에 바깥쪽 지시선과 라벨(<text class="svg-label">)을 마지막에 배치해줘.',
    },
    {
      id: 'sankey-flow',
      category: 'advdata',
      title: '생키 · 흐름 비중도',
      tag: 'Flow',
      desc: '입력 자원이 여러 단계로 분배·합류되는 양을 리본 굵기로 표현',
      thumbHtml:
        '<svg class="ps-scn ps-svg-sankey" viewBox="0 0 120 64">' +
        '  <path class="ps-sk-1" d="M16 18 C48 18, 72 14, 104 14"/>' +
        '  <path class="ps-sk-2" d="M16 32 C48 32, 72 48, 104 48"/>' +
        '  <path class="ps-sk-3" d="M16 46 C48 46, 72 32, 104 32"/>' +
        '</svg>',
      prompt: '좌측 노드 세로 막대(총량 비례 높이)에서 우측 단계 노드들로 이어지는 3차 베지어 곡선 리본(M x1 y1 C mx y1, mx y2, x2 y2, stroke-width 비례 설정) SVG 생키 다이어그램을 그리고 노드 양옆에 <text class="svg-label">을 마지막 순서로 배치해줘.',
    },
    {
      id: 'waterfall-bridge',
      category: 'advdata',
      title: '워터폴 · 증감 브리지',
      tag: 'Data',
      desc: '기준값에서 플러스/마이너스 요인을 거쳐 최종값 도출',
      thumbHtml:
        '<div class="ps-scn ps-anim-water">' +
        '  <div class="ps-w w1"></div><div class="ps-w w2"></div><div class="ps-w w3"></div><div class="ps-w w4"></div>' +
        '</div>',
      prompt: '초기 수치에서 증가/감소 요인이 누적되어 최종 수치에 도달하는 과정을 워터폴(Waterfall) 막대 차트로 그려줘.',
    },
    {
      id: 'funnel-stage',
      category: 'advdata',
      title: '퍼널 · 단계별 전환율',
      tag: 'Data',
      desc: '유입에서 최종 전환까지 단계별 감소·효율 시각화',
      thumbHtml:
        '<div class="ps-scn ps-anim-funnel">' +
        '  <div class="ps-fn f1"></div><div class="ps-fn f2"></div><div class="ps-fn f3"></div><div class="ps-fn f4"></div>' +
        '</div>',
      prompt: '단계가 내려갈수록 폭이 좁아지는 퍼널(Funnel) 구조로 각 단계 수치와 전환율을 함께 표현해줘.',
    },
    {
      id: 'bullet-chart',
      category: 'advdata',
      title: '불릿 · 목표 달성 차트',
      tag: 'Data',
      desc: '배경 구간(나쁨/보통/좋음) 위 실적 막대와 목표선(Target) 표시',
      thumbHtml:
        '<div class="ps-scn ps-anim-bullet">' +
        '  <div class="ps-bl-bg"><div class="ps-bl-fg"></div><div class="ps-bl-mk"></div></div>' +
        '  <div class="ps-bl-bg"><div class="ps-bl-fg b2"></div><div class="ps-bl-mk m2"></div></div>' +
        '</div>',
      prompt: 'KPI마다 목표 기준선(수직 마커) 대비 현재 실적 도달 수준을 좁고 밀도 있게 보여주는 불릿(Bullet) 차트 리스트를 그려줘.',
    },
    {
      id: 'dumbbell-slope',
      category: 'advdata',
      title: '슬로프 · 덤벨 전후 변화',
      tag: 'Data',
      desc: '개선 전(회색 점)에서 개선 후(강조 점)까지의 이동 폭 강조',
      thumbHtml:
        '<div class="ps-scn ps-anim-dumbbell">' +
        '  <div class="ps-db-r"><i class="a"></i><b></b><i class="b"></i></div>' +
        '  <div class="ps-db-r r2"><i class="a"></i><b></b><i class="b"></i></div>' +
        '</div>',
      prompt: '각 지표의 Before → After 변화 폭을 연결된 두 점의 거리/기울기로 한눈에 보여주는 덤벨(Dumbbell) 또는 슬로프 차트를 그려줘.',
    },
    {
      id: 'boxplot-range',
      category: 'advdata',
      title: '박스플롯 · 사분위 분포',
      tag: 'Data',
      desc: '실험/측정 데이터의 중앙값, 25~75% 범위, 최소·최대 편차 표시',
      thumbHtml:
        '<div class="ps-scn ps-anim-boxplot">' +
        '  <div class="ps-bp"><i class="wk"></i><i class="bx"></i><i class="md"></i></div>' +
        '  <div class="ps-bp p2"><i class="wk"></i><i class="bx"></i><i class="md"></i></div>' +
        '</div>',
      prompt: '단순 평균값만 쓰지 말고 데이터의 분산과 편차(최소/사분위/중앙값/최대)까지 신뢰감 있게 보여주는 박스플롯(Box Plot) SVG를 그려줘.',
    },
    {
      id: 'candlestick-range',
      category: 'advdata',
      title: '캔들스틱 · 변동 범위',
      tag: 'Data',
      desc: '구간별 시작/종료와 고점/저점 변동 폭을 상하 봉으로 시각화',
      thumbHtml:
        '<div class="ps-scn ps-anim-candle">' +
        '  <div class="ps-cdl up"><i class="wk"></i><i class="bd"></i></div>' +
        '  <div class="ps-cdl dn"><i class="wk"></i><i class="bd"></i></div>' +
        '  <div class="ps-cdl up hi"><i class="wk"></i><i class="bd"></i></div>' +
        '</div>',
      prompt: '시계열 구간별 시가/종가(또는 진입/종료)와 최고/최저 변동 폭을 캔들스틱(Candlestick) 봉 형태로 시각화해줘.',
    },
    {
      id: 'quadrant-2x2',
      category: 'advdata',
      title: '2×2 포지셔닝 사분면',
      tag: 'Data',
      desc: '두 평가 축을 기준으로 대안 위치를 4사분면에 매핑',
      thumbHtml:
        '<div class="ps-scn ps-anim-quad">' +
        '  <div class="ps-q-ax"></div><div class="ps-q-ay"></div>' +
        '  <div class="ps-q-dot d1"></div><div class="ps-q-dot d2"></div><div class="ps-q-dot target"></div>' +
        '</div>',
      prompt: '두 가지 핵심 평가 축(X/Y축)을 가진 2×2 사분면 포지셔닝 맵을 그려 각 항목과 목표 영역을 표시해줘.',
    },
    {
      id: 'geo-map-viz',
      category: 'advdata',
      title: '지도 · 거점 분포 맵',
      tag: 'Map',
      desc: '국내/글로벌 거점·공장·시장별 수치와 연결선을 지도 위 표시',
      thumbHtml:
        '<div class="ps-scn ps-anim-geomap">' +
        '  <div class="ps-gm-land"></div><div class="ps-gm-pin p1"></div><div class="ps-gm-pin p2"></div>' +
        '</div>',
      prompt: '거점/지역별 분포와 연결 관계를 깔끔한 단색 벡터 지도 SVG와 맥박 핀/수치 콜아웃으로 시각화해줘.',
    },
    {
      id: 'calendar-heatmap',
      category: 'advdata',
      title: '캘린더 활동 히트맵',
      tag: 'Data',
      desc: '주차×요일 격자 위 일일 빈도·가동률 밀도를 잔디 그래프로 표시',
      thumbHtml:
        '<div class="ps-scn ps-anim-calmap">' +
        '  <i class="c1"></i><i class="c3"></i><i class="c2"></i><i class="c4"></i><i class="c1"></i><i class="c3"></i>' +
        '  <i class="c2"></i><i class="c4"></i><i class="c3"></i><i class="c1"></i><i class="c4"></i><i class="c2"></i>' +
        '</div>',
      prompt: '일간/주간 가동 빈도, 점검 이력, 커밋·활동 추이를 캘린더 잔디 히트맵 격자로 시각화해 밀도를 보여줘.',
    },
    {
      id: 'bar-chart-race',
      category: 'advdata',
      title: '시계열 레이싱 막대 차트',
      tag: 'slides/*.js',
      desc: '연도·분기별로 순위가 실시간 뒤집히는 역동적 랭킹 막대 애니메이션',
      thumbHtml:
        '<div class="ps-scn ps-anim-race">' +
        '  <div class="ps-rc-row r1"><b>A</b><i></i></div>' +
        '  <div class="ps-rc-row r2"><b>B</b><i></i></div>' +
        '  <div class="ps-rc-row r3"><b>C</b><i></i></div>' +
        '</div>',
      prompt: '연도/분기별 순위 변화를 동적으로 보여주는 바 차트 레이스(Bar Chart Race)를 HTML 옆 slides/<slug>.js(return { mount(sec, api) {}, unmount(sec) {} })로 구현해줘. 재생/일시정지 버튼과 시점 슬라이더를 제공하고, 모든 타이머/RAF는 api.onCleanup(fn)에 등록하며 api.isStill 시 최종 시점 순위를 정적으로 깔끔히 그려줘(수치는 .num 고정폭 사용).',
    },

    // 4. diagram (18)
    {
      id: 'system-arch',
      category: 'diagram',
      title: '시스템 아키텍처',
      tag: 'Diagram',
      desc: '계층/노드 간 데이터·신호 연결 관계를 SVG로 도식화',
      thumbHtml:
        '<svg class="ps-scn ps-svg-arch" viewBox="0 0 120 64">' +
        '  <rect class="ps-ar-n" x="10" y="20" width="24" height="24" rx="4"/>' +
        '  <rect class="ps-ar-n" x="48" y="20" width="24" height="24" rx="4"/>' +
        '  <rect class="ps-ar-n hi" x="86" y="20" width="24" height="24" rx="4"/>' +
        '  <path class="ps-ar-l" d="M34 32 H48 M72 32 H86"/>' +
        '  <circle class="ps-ar-pkt" cx="34" cy="32" r="2.8"/>' +
        '</svg>',
      prompt: '시스템 구성 노드와 통신/데이터 흐름을 깔끔한 SVG 아키텍처 다이어그램으로 그려주고, 각 연결선에 프로토콜·역할 라벨을 붙여줘.',
    },
    {
      id: 'flowchart-process',
      category: 'diagram',
      title: '공정 · 분기 플로우차트',
      tag: 'Diagram',
      desc: '조건 판단, 정상/예외 분기를 화살표 순서도로 표현',
      thumbHtml:
        '<div class="ps-scn ps-anim-flow">' +
        '  <div class="ps-fl s1"></div><div class="ps-fl-a">→</div><div class="ps-fl s2"></div><div class="ps-fl-a">→</div><div class="ps-fl s3"></div>' +
        '</div>',
      prompt: '입력 → 판단/분기 → 처리 → 출력이 명확히 구분되는 플로우차트(정상 경로와 예외/알람 분기 구분)로 표현해줘.',
    },
    {
      id: 'timeline-roadmap',
      category: 'diagram',
      title: '타임라인 · 로드맵',
      tag: 'Diagram',
      desc: '시간축 위 마일스톤과 단계별 산출물을 일렬 정렬',
      thumbHtml:
        '<div class="ps-scn ps-anim-time">' +
        '  <div class="ps-tm-track"><div class="ps-tm-fill"></div></div>' +
        '  <div class="ps-tm-dots"><div class="ps-td d1"></div><div class="ps-td d2"></div><div class="ps-td d3"></div></div>' +
        '</div>',
      prompt: '추진 일정 또는 마일스톤을 가로 타임라인/로드맵으로 배치하고, 각 시점 노드마다 핵심 산출물과 완료 기준을 짧게 적어줘.',
    },
    {
      id: 'cycle-loop',
      category: 'diagram',
      title: '순환 피드백 루프',
      tag: 'Diagram',
      desc: '계측 → 분석 → 보정처럼 반복 순환하는 구조 표현',
      thumbHtml:
        '<svg class="ps-scn ps-svg-cycle" viewBox="0 0 120 64">' +
        '  <g class="ps-cy-rot" style="transform-origin:60px 32px">' +
        '    <circle class="ps-cy-ring" cx="60" cy="32" r="18" stroke-dasharray="28 10"/>' +
        '    <circle class="ps-cy-dot" cx="60" cy="14" r="3.5"/>' +
        '  </g>' +
        '</svg>',
      prompt: '단계들이 순환하며 개선되는 피드백 루프(Cycle) 다이어그램을 SVG 원형 경로와 3~4개 단계 노드로 만들어줘.',
    },
    {
      id: 'layer-stack',
      category: 'diagram',
      title: '계층 스택 구조',
      tag: 'Diagram',
      desc: '인프라 → 미들웨어 → 앱 같은 수직 레이어 아키텍처',
      thumbHtml:
        '<div class="ps-scn ps-anim-stack">' +
        '  <div class="ps-st l1"></div><div class="ps-st l2"></div><div class="ps-st l3"></div>' +
        '</div>',
      prompt: '하단 기반 계층부터 상단 서비스/UI 계층까지 위계와 책임이 명확한 수직 레이어 스택(Layer Stack) 구조로 그려줘.',
    },
    {
      id: 'code-terminal',
      category: 'diagram',
      title: '코드 · 터미널 로그',
      tag: 'Tech',
      desc: '다크 터미널/코드 블록에서 핵심 줄만 하이라이트',
      thumbHtml:
        '<div class="ps-scn ps-anim-code">' +
        '  <div class="ps-cd-bar"></div>' +
        '  <div class="ps-cd-ln"></div><div class="ps-cd-ln"></div><div class="ps-cd-ln"></div>' +
        '</div>',
      prompt: '코드 스니펫 또는 실제 터미널/API 로그를 모노스페이스 다크 박스로 배치하고, 핵심이 되는 1~2줄만 강조 하이라이트와 설명 콜아웃을 붙여줘.',
    },
    {
      id: 'gantt-schedule',
      category: 'diagram',
      title: '간트 차트 · 일정 막대',
      tag: 'Diagram',
      desc: '주차/월별 작업 기간 병렬 진행과 마일스톤 중첩 시각화',
      thumbHtml:
        '<div class="ps-scn ps-anim-gantt">' +
        '  <div class="ps-gt g1"></div><div class="ps-gt g2"></div><div class="ps-gt g3"></div>' +
        '</div>',
      prompt: '여러 작업 트랙의 시작·종료 시점과 병렬 기간, 오늘 기준선/마일스톤을 한눈에 볼 수 있는 간트(Gantt) 일정표로 그려줘.',
    },
    {
      id: 'decision-tree',
      category: 'diagram',
      title: '의사결정 분기 트리',
      tag: 'Diagram',
      desc: '조건 판단(Yes/No)에 따라 결과가 갈라지는 트리 다이어그램',
      thumbHtml:
        '<svg class="ps-scn ps-svg-tree" viewBox="0 0 120 64">' +
        '  <path class="ps-tr-l" d="M26 32 L54 18 M26 32 L54 46 M70 18 L96 12 M70 18 L96 26"/>' +
        '  <rect class="ps-tr-n hi" x="10" y="25" width="18" height="14" rx="3"/>' +
        '  <rect class="ps-tr-n" x="54" y="11" width="18" height="14" rx="3"/>' +
        '  <rect class="ps-tr-n" x="54" y="39" width="18" height="14" rx="3"/>' +
        '  <rect class="ps-tr-n hi" x="96" y="6" width="16" height="12" rx="3"/>' +
        '  <rect class="ps-tr-n" x="96" y="20" width="16" height="12" rx="3"/>' +
        '</svg>',
      prompt: '조건 기준(Yes/No 또는 임계값)에 따라 처리 경로가 나뉘는 의사결정 분기 트리(Decision Tree)를 SVG로 명확히 그려줘.',
    },
    {
      id: 'venn-diagram',
      category: 'diagram',
      title: '벤 다이어그램 · 교집합',
      tag: 'Diagram',
      desc: '2~3개 영역의 겹침과 교차 가치(Sweet Spot) 강조',
      thumbHtml:
        '<div class="ps-scn ps-anim-venn">' +
        '  <div class="ps-vn c1"></div><div class="ps-vn c2"></div>' +
        '</div>',
      prompt: '2~3개 핵심 영역이 겹쳐 만들어지는 교차 가치와 차별점을 반투명 SVG 벤 다이어그램으로 시각화하고 교집합 중심을 강조해줘.',
    },
    {
      id: 'pyramid-hierarchy',
      category: 'diagram',
      title: '피라미드 · 계층 중요도',
      tag: 'Diagram',
      desc: '넓은 기반에서 핵심 정점으로 좁아지는 위계·우선순위 구조',
      thumbHtml:
        '<div class="ps-scn ps-anim-pyramid">' +
        '  <div class="ps-py p1"></div><div class="ps-py p2"></div><div class="ps-py p3"></div>' +
        '</div>',
      prompt: '기반 요소부터 최상위 핵심 목표까지 위계와 비중 차이를 보여주는 피라미드 계층 다이어그램과 각 층 설명을 배치해줘.',
    },
    {
      id: 'sequence-diagram',
      category: 'diagram',
      title: '시퀀스 통신 다이어그램',
      tag: 'Diagram',
      desc: '클라이언트↔서버↔장비 간 시간순 요청·응답 왕복 화살표',
      thumbHtml:
        '<div class="ps-scn ps-anim-seq">' +
        '  <div class="ps-sq-cols"><i></i><i></i><i></i></div>' +
        '  <div class="ps-sq-a a1">→</div><div class="ps-sq-a a2">←</div>' +
        '</div>',
      prompt: '주체(예: 브라우저 ↔ 서버 ↔ PLC/DB) 간 시간순 요청과 응답 왕복 지연을 수직 생명선 기반 시퀀스 다이어그램으로 그려줘.',
    },
    {
      id: 'swimlane-flow',
      category: 'diagram',
      title: '스윔레인 (역할별 흐름)',
      tag: 'UML',
      desc: '팀·시스템별 수평 레인을 나누고 책임 전환 핸드오프 표시',
      thumbHtml:
        '<div class="ps-scn ps-anim-swim">' +
        '  <div class="ps-sw-ln"><span class="n"></span></div>' +
        '  <div class="ps-sw-ln"><span class="n hi"></span></div>' +
        '</div>',
      prompt: '담당 주체/부서/레이어별 수평 레인(Swimlane)을 나누어 각 단계의 책임과 부서 간 핸드오프 지점을 명확히 그려줘.',
    },
    {
      id: 'state-machine',
      category: 'diagram',
      title: '상태 머신 (FSM 전이도)',
      tag: 'UML',
      desc: '대기→실행→예외→복구 등 상태 노드와 전이 조건 화살표',
      thumbHtml:
        '<svg class="ps-scn ps-svg-fsm" viewBox="0 0 120 64">' +
        '  <path class="ps-fs-arc" pathLength="1" d="M36 22 Q60 6 84 22 M84 42 Q60 56 36 42"/>' +
        '  <circle class="ps-fs-nd" cx="30" cy="32" r="9"/><circle class="ps-fs-nd hi" cx="90" cy="32" r="9"/>' +
        '</svg>',
      prompt: '시스템/설비의 상태(Idle/Run/Fault/Reset)와 전이 이벤트 조건을 원형 노드와 곡선 화살표 기반 상태 머신(FSM) 다이어그램으로 그려줘.',
    },
    {
      id: 'er-diagram',
      category: 'diagram',
      title: 'ER · 데이터 모델 관계도',
      tag: 'UML',
      desc: '엔티티 테이블 박스와 1:N / N:M 데이터 관계 연결선',
      thumbHtml:
        '<div class="ps-scn ps-anim-er">' +
        '  <div class="ps-bx ps-er-t"><div class="hd"></div><div class="ln"></div></div>' +
        '  <div class="ps-er-rel">1:N</div>' +
        '  <div class="ps-bx ps-er-t"><div class="hd hi"></div><div class="ln"></div></div>' +
        '</div>',
      prompt: '데이터베이스 테이블/엔티티 간 키 관계(1:1, 1:N)와 핵심 컬럼 구성을 깔끔한 ER 다이어그램(ERD)으로 도식화해줘.',
    },
    {
      id: 'network-graph',
      category: 'diagram',
      title: '네트워크 · 노드 토폴로지',
      tag: 'Graph',
      desc: '중앙 허브와 연결된 다수 노드 간 통신/의존 관계 망 표현',
      thumbHtml:
        '<svg class="ps-scn ps-svg-net" viewBox="0 0 120 64">' +
        '  <path class="ps-nt-e" d="M60 32 L28 18 M60 32 L92 18 M60 32 L32 50 M60 32 L88 50"/>' +
        '  <circle class="ps-nt-c" cx="60" cy="32" r="6"/>' +
        '  <circle class="ps-nt-p" cx="28" cy="18" r="3.5"/><circle class="ps-nt-p" cx="92" cy="18" r="3.5"/>' +
        '  <circle class="ps-nt-p" cx="32" cy="50" r="3.5"/><circle class="ps-nt-p" cx="88" cy="50" r="3.5"/>' +
        '</svg>',
      prompt: '설비/마이크로서비스/지식 그래프처럼 여러 노드가 그물처럼 연결된 네트워크 토폴로지 다이어그램과 중심 허브 노드를 그려줘.',
    },
    {
      id: 'mindmap-radial',
      category: 'diagram',
      title: '마인드맵 · 방사형 확장',
      tag: 'Diagram',
      desc: '중심 주제를 기준으로 대분류와 세부 아이디어가 사방으로 분기',
      thumbHtml:
        '<svg class="ps-scn ps-svg-mind" viewBox="0 0 120 64">' +
        '  <path class="ps-mm-b" pathLength="1" d="M60 32 C42 32, 36 16, 22 16 M60 32 C78 32, 84 16, 98 16 M60 32 C42 32, 36 48, 22 48 M60 32 C78 32, 84 48, 98 48"/>' +
        '  <rect class="ps-mm-hub" x="48" y="24" width="24" height="16" rx="8"/>' +
        '</svg>',
      prompt: '핵심 주제 하나에서 주요 영역과 하위 아이디어들이 대칭 가지로 뻗어 나가는 깔끔한 방사형 마인드맵을 SVG로 그려줘.',
    },
    {
      id: 'org-chart',
      category: 'diagram',
      title: '조직도 · 계층 트리',
      tag: 'Diagram',
      desc: '상위 총괄에서 하위 팀/담당자까지 위계와 보고 체계 정리',
      thumbHtml:
        '<div class="ps-scn ps-anim-org">' +
        '  <div class="ps-bx og-top"></div>' +
        '  <div class="ps-og-row"><div class="ps-bx"></div><div class="ps-bx"></div><div class="ps-bx"></div></div>' +
        '</div>',
      prompt: '리더/총괄부터 하위 파트·역할별 R&R까지 직관적으로 읽히는 계층형 조직도(Org Chart)를 구성해줘.',
    },

    // 5. framework (10)
    {
      id: 'swot-grid',
      category: 'framework',
      title: 'SWOT 4분할 분석',
      tag: 'Strategy',
      desc: '강점(S)·약점(W)·기회(O)·위협(T) 4대 전략 요인 매트릭스',
      thumbHtml:
        '<div class="ps-scn ps-anim-swot">' +
        '  <div class="ps-bx sw1">S</div><div class="ps-bx sw2">W</div>' +
        '  <div class="ps-bx sw3">O</div><div class="ps-bx sw4">T</div>' +
        '</div>',
      prompt: '내부 요인(강점 S/약점 W)과 외부 요인(기회 O/위협 T)을 대비되는 4분할 SWOT 매트릭스로 정리하고 실행 전략 시사점을 강조해줘.',
    },
    {
      id: 'customer-journey',
      category: 'framework',
      title: '고객 여정 지도',
      tag: 'UX',
      desc: '단계별 사용자 행동, 접점(Touchpoint), 감정 곡선·페인 포인트',
      thumbHtml:
        '<svg class="ps-scn ps-svg-journey" viewBox="0 0 120 64">' +
        '  <path class="ps-jr-cv" pathLength="1" d="M12 28 Q34 12 56 34 T108 18"/>' +
        '  <circle class="ps-jr-dip" cx="56" cy="34" r="3.5"/>' +
        '</svg>',
      prompt: '인지→탐색→사용→유지 단계별 사용자 행동과 만족도 곡선, 핵심 페인 포인트 및 개선 기회를 고객 여정 지도(Customer Journey Map)로 그려줘.',
    },
    {
      id: 'kanban-board',
      category: 'framework',
      title: '칸반 · 상태 보드',
      tag: 'Agile',
      desc: '할 일 / 진행 중 / 완료 열에 카드별 담당·상태를 배치',
      thumbHtml:
        '<div class="ps-scn ps-anim-kanban">' +
        '  <div class="ps-kb-c"><i></i><i></i></div>' +
        '  <div class="ps-kb-c hi"><i class="mv"></i><i></i></div>' +
        '  <div class="ps-kb-c"><i></i></div>' +
        '</div>',
      prompt: '백로그(예정) / 진행 중 / 완료 3~4개 칼럼과 우선순위 상태 태그가 붙은 카드로 구성된 칸반(Kanban) 보드 레이아웃을 만들어줘.',
    },
    {
      id: 'value-chain',
      category: 'framework',
      title: '밸류 체인 · 가치 사슬',
      tag: 'Strategy',
      desc: '원재료/입력부터 최종 고객 가치 창출까지 연쇄 쉐브론 화살표',
      thumbHtml:
        '<div class="ps-scn ps-anim-vchain">' +
        '  <div class="ps-vc"></div><div class="ps-vc hi"></div><div class="ps-vc"></div>' +
        '</div>',
      prompt: '연속된 쉐브론(>) 화살표 블록과 하단 지원 인프라 바를 배치해 단계별 부가가치 창출 구조를 보여주는 밸류 체인(Value Chain)을 만들어줘.',
    },
    {
      id: 'root-cause-fishbone',
      category: 'framework',
      title: '원인 분석 (피시본 / RCA)',
      tag: 'Analysis',
      desc: '핵심 문제에 얽힌 4M/다각도 원인을 생선 뼈대 도식으로 분해',
      thumbHtml:
        '<svg class="ps-scn ps-svg-fish" viewBox="0 0 120 64">' +
        '  <path class="ps-fb-sp" pathLength="1" d="M16 32 H96 M36 32 L24 14 M62 32 L50 14 M48 32 L36 50 M74 32 L62 50"/>' +
        '  <circle class="ps-fb-hd" cx="98" cy="32" r="5"/>' +
        '</svg>',
      prompt: '장애·불량·지연의 근본 원인(RCA)을 설비/SW/프로세스/운영 관점별로 분해하는 피시본(Fishbone) 다이어그램을 SVG로 그려줘.',
    },
    {
      id: 'priority-matrix',
      category: 'framework',
      title: '우선순위 매트릭스',
      tag: 'Strategy',
      desc: '기대 효과(Impact) vs 투입 비용(Effort) 기준 Quick Win 도출',
      thumbHtml:
        '<div class="ps-scn ps-anim-prio">' +
        '  <div class="ps-bx"></div><div class="ps-bx qw">QUICK WIN</div>' +
        '  <div class="ps-bx"></div><div class="ps-bx"></div>' +
        '</div>',
      prompt: '기대 효과(Impact) × 구현 난이도(Effort) 2×2 우선순위 매트릭스를 그려 우상단 Quick Win 과제들을 강조해줘.',
    },
    {
      id: 'okr-alignment',
      category: 'framework',
      title: 'OKR 목표 · 핵심 결과',
      tag: 'Strategy',
      desc: '상위 목표(Objective) 아래 정량 KR 달성률 바 연결',
      thumbHtml:
        '<div class="ps-scn ps-anim-okr">' +
        '  <div class="ps-bx ok-o"></div>' +
        '  <div class="ps-ok-krs"><i></i><i></i></div>' +
        '</div>',
      prompt: '핵심 목표(Objective) 아래 측정 가능한 핵심 결과(KR 1~3)와 현재 달성률 게이지 바가 한눈에 정렬되는 OKR 뷰로 구성해줘.',
    },
    {
      id: 'risk-register',
      category: 'framework',
      title: '리스크 매트릭스 · 대응표',
      tag: 'Risk',
      desc: '발생 확률×영향도 히트맵과 완화(Mitigation) 액션 연결',
      thumbHtml:
        '<div class="ps-scn ps-anim-risk">' +
        '  <i class="g"></i><i class="y"></i><i class="r"></i>' +
        '  <i class="g"></i><i class="y"></i><i class="r"></i>' +
        '</div>',
      prompt: '발생 가능성×영향도 기준 리스크 등급 배지(고/중/저)와 각 위험별 사전 완화(Mitigation) 대책을 표로 체계화해줘.',
    },
    {
      id: 'bmc-canvas',
      category: 'framework',
      title: '비즈니스 모델 캔버스',
      tag: 'Strategy',
      desc: '파트너·핵심활동·가치제안·고객·수익구조 9블록 전체 조감',
      thumbHtml:
        '<div class="ps-scn ps-anim-bmc">' +
        '  <div class="ps-bx b1"></div><div class="ps-bx b2"></div><div class="ps-bx vp"></div><div class="ps-bx b4"></div><div class="ps-bx b5"></div>' +
        '</div>',
      prompt: '가치 제안(Value Proposition)을 중심으로 파트너, 핵심 자원, 채널, 고객군, 비용·수익 구조가 한눈에 들어오는 비즈니스 모델 캔버스(BMC) 그리드를 구성해줘.',
    },
    {
      id: 'action-plan',
      category: 'framework',
      title: '실행 계획 (Action Plan)',
      tag: 'Plan',
      desc: 'Who / When / What / Done 기준이 명확한 후속 액션 시트',
      thumbHtml:
        '<div class="ps-scn ps-anim-action">' +
        '  <div class="ps-ac-r"><i class="d"></i><span></span><em class="st"></em></div>' +
        '  <div class="ps-ac-r"><i class="d"></i><span></span><em class="st on"></em></div>' +
        '</div>',
      prompt: '논의가 실행으로 이어지도록 과제명, 담당 주체, 목표 기한, 완료 기준(KPI)이 일목요연한 실행 계획표(Action Plan)를 만들어줘.',
    },

    // 6. motion (14)
    {
      id: 'step-reveal',
      category: 'motion',
      title: '클릭 순차 등장',
      tag: 'data-s',
      desc: '발표 클릭마다 핵심 논리 블록이 순서대로 떠오름',
      thumbHtml:
        '<div class="ps-scn ps-anim-reveal">' +
        '  <div class="ps-bx rv1"></div><div class="ps-bx rv2"></div><div class="ps-bx rv3"></div>' +
        '</div>',
      prompt: '클릭 스텝(data-steps="2~3")에 맞춰 핵심 블록이 data-s="0", "1", "2" 순서로 자연스럽게 순차 등장하게 구성해줘.',
    },
    {
      id: 'dim-and-hold',
      category: 'motion',
      title: '이전 흐리게 (Dim & Hold)',
      tag: 'data-dim',
      desc: '지나간 단계는 45%로 낮춰 현재 단계에 시선 집중',
      thumbHtml:
        '<div class="ps-scn ps-anim-dim">' +
        '  <div class="ps-bx dm1"></div><div class="ps-bx dm2"></div>' +
        '</div>',
      prompt: '이전 단계 블록은 data-dim으로 45% 투명도로 낮추고, 현재 설명 단계만 또렷하게 유지하는 Dim & Hold 모션을 넣어줘.',
    },
    {
      id: 'border-ring',
      category: 'motion',
      title: '테두리 포커스 이동',
      tag: 'data-hi',
      desc: '클릭할 때마다 액센트 테두리·링이 다음 카드로 이동',
      thumbHtml:
        '<div class="ps-scn ps-anim-ring">' +
        '  <div class="ps-bx rg1"></div><div class="ps-bx rg2"></div><div class="ps-bx rg3"></div>' +
        '</div>',
      prompt: '스텝이 넘어갈 때마다 data-hi 강조 테두리와 링이 현재 설명하는 카드/노드로 차례로 이동하도록 구성해줘.',
    },
    {
      id: 'exclusive-swap',
      category: 'motion',
      title: '같은 자리 화면 교체',
      tag: '.only',
      desc: '동일 좌표에서 클릭할 때마다 화면·상세 설명 전환',
      thumbHtml:
        '<div class="ps-scn ps-anim-swap">' +
        '  <div class="ps-bx sw sw1">STEP 1</div><div class="ps-bx sw sw2">STEP 2</div>' +
        '</div>',
      prompt: '같은 위치의 패널 내용이 클릭 스텝마다 교체되는 .only + data-hi 전환을 쓰고, PDF 인쇄용 대표 1개에 data-print-show="1"을 지정해줘.',
    },
    {
      id: 'number-countup',
      category: 'motion',
      title: '숫자 카운트업',
      tag: 'data-count',
      desc: '슬라이드 진입 시 KPI 숫자가 0부터 목표값까지 상승',
      thumbHtml:
        '<div class="ps-scn ps-anim-count">' +
        '  <div class="ps-cnt-bar"><div class="ps-cnt-fill"></div></div>' +
        '  <div class="ps-cnt-val">98.4%</div>' +
        '</div>',
      prompt: '핵심 성과 숫자에 data-count(및 필요시 data-decimals, data-suffix)를 적용해 장표가 열릴 때 목표치까지 부드럽게 카운트업되게 해줘.',
    },
    {
      id: 'path-draw',
      category: 'motion',
      title: 'SVG 경로 드로잉',
      tag: '.dr',
      desc: '동선·신호 흐름선이 길이에 맞춰 직접 그려짐',
      thumbHtml:
        '<svg class="ps-scn ps-svg-draw" viewBox="0 0 120 64">' +
        '  <path class="ps-dr-bg" d="M14 48 C42 48, 42 18, 72 18 L104 18"/>' +
        '  <path class="ps-dr-fg" pathLength="1" d="M14 48 C42 48, 42 18, 72 18 L104 18"/>' +
        '  <circle class="ps-dr-tip" cx="104" cy="18" r="3"/>' +
        '</svg>',
      prompt: '연결/동선 SVG path(pathLength="1")에 .dr 클래스를 적용하고, 끝점 화살표(.arr)나 라벨(.after-dr)이 그려진 직후 이어서 나타나게 해줘.',
    },
    {
      id: 'spotlight-mask',
      category: 'motion',
      title: '암막 스포트라이트',
      tag: '.spot',
      desc: '배경을 어둡게 덮고 특정 영역만 밝게 비추며 이동',
      thumbHtml:
        '<div class="ps-scn ps-anim-spotmask">' +
        '  <div class="ps-sm-dark"></div><div class="ps-sm-hole"></div>' +
        '</div>',
      prompt: 'section[data-step]과 .spot 마스크를 연동해서 스텝을 넘길 때마다 화면의 나머지 부분을 어둡게 누르고 주목할 영역만 밝게 비추게 해줘.',
    },
    {
      id: 'stagger-cascade',
      category: 'motion',
      title: '시차 캐스케이드',
      tag: '--d',
      desc: '목록/격자 요소들이 짧은 간격(--d)으로 물결처럼 등장',
      thumbHtml:
        '<div class="ps-scn ps-anim-stagger">' +
        '  <div class="ps-sg g1"></div><div class="ps-sg g2"></div><div class="ps-sg g3"></div><div class="ps-sg g4"></div>' +
        '</div>',
      prompt: '한 스텝 안에서 여러 카드/항목이 70ms~90ms 간격(style="--d: ...")의 시차 캐스케이드로 자연스럽게 이어서 등장하도록 해줘.',
    },
    {
      id: 'hover-detail-popover',
      category: 'interactive',
      title: '호버 · 클릭 상세 팝오버',
      tag: 'Plugin',
      desc: '노드나 지표에 마우스를 올리면 상세 설명·근거 카드가 팝업',
      thumbHtml:
        '<div class="ps-scn ps-anim-pop">' +
        '  <div class="ps-bx pp-nd"></div><div class="ps-pp-tip"></div>' +
        '</div>',
      prompt: '평소에는 깔끔한 요약만 보이다가 특정 노드나 카드에 마우스를 올리거나 클릭하면 상세 스펙 팝오버가 뜨는 인터랙션(CSS 또는 runtime/plugins/ + data-interactive)을 넣어줘.',
    },
    {
      id: 'zoom-focus-step',
      category: 'motion',
      title: '영역 확대 · 줌인 전환',
      tag: 'Motion',
      desc: '클릭 스텝 시 핵심 카드가 살짝 확대되며 나머지보다 돋보임',
      thumbHtml:
        '<div class="ps-scn ps-anim-zoom">' +
        '  <div class="ps-bx zm1"></div><div class="ps-bx zm2"></div>' +
        '</div>',
      prompt: '스텝이 진행될 때 현재 강조하는 카드/도표가 미세하게 확대(scale)되고 외곽 그림자가 살아나는 줌인 포커스 모션을 적용해줘.',
    },
    {
      id: 'accordion-steps',
      category: 'motion',
      title: '단계별 펼침 아코디언',
      tag: 'Motion',
      desc: '한 번에 한 항목만 상세 내용이 펼쳐지고 나머지는 제목만 유지',
      thumbHtml:
        '<div class="ps-scn ps-anim-accord">' +
        '  <div class="ps-ac-item on"></div><div class="ps-ac-item"></div><div class="ps-ac-item"></div>' +
        '</div>',
      prompt: '목록 항목들이 스텝에 따라 차례로 펼쳐지고 접히는 아코디언 형태로 화면 공간을 효율적으로 쓰면서 단계별 설명을 보여줘.',
    },
    {
      id: 'flow-dash-loop',
      category: 'motion',
      title: '지속 흐름선 (Flow Dash)',
      tag: '.flow-dash',
      desc: '데이터 파이프라인·통신망 선 위로 점선 흐름이 끊임없이 이동',
      thumbHtml:
        '<svg class="ps-scn ps-svg-draw" viewBox="0 0 120 64">' +
        '  <path class="ps-hm-flow" d="M12 32 L108 32"/>' +
        '  <circle class="ps-ar-n hi" cx="18" cy="32" r="5"/><circle class="ps-ar-n hi" cx="102" cy="32" r="5"/>' +
        '</svg>',
      prompt: '연결 파이프라인·버스 선(SVG path/line)에 .flow-dash(또는 반대 방향 .flow-dash-rev) 클래스를 적용해 데이터가 실시간 흐르는 듯한 지속 애니메이션을 넣어줘.',
    },
    {
      id: 'comet-loop',
      category: 'motion',
      title: '반복 코멧 광선 (.cm-loop)',
      tag: '.cm-loop',
      desc: '본선(.dr) 위를 밝은 빛 꼬리가 주기적으로 순환하며 신호 방향 강조',
      thumbHtml:
        '<svg class="ps-scn ps-svg-draw" viewBox="0 0 120 64">' +
        '  <path class="ps-dr-bg" d="M14 44 L54 20 L106 20"/>' +
        '  <path class="ps-cm-beam" pathLength="1" d="M14 44 L54 20 L106 20"/>' +
        '</svg>',
      prompt: '핵심 경로(<path class="dr" id="route-1" pathLength="1">) 위에 <path class="cm-loop" pathLength="1" data-for-dr="route-1" ...>를 겹쳐 신호가 경로를 따라 주기적으로 순환하도록 연출해줘.',
    },
    {
      id: 'smil-move-packet',
      category: 'motion',
      title: '경로 이동 패킷 (SMIL)',
      tag: 'animateMotion',
      desc: '스텝 진입 시 <animateMotion data-go>로 패킷·차량·커서가 궤도 주행',
      thumbHtml:
        '<svg class="ps-scn ps-svg-arch" viewBox="0 0 120 64">' +
        '  <line class="ps-ar-l" x1="16" y1="32" x2="104" y2="32"/>' +
        '  <rect class="ps-ar-n hi" x="10" y="20" width="22" height="24" rx="4"/>' +
        '  <rect class="ps-ar-n" x="88" y="20" width="22" height="24" rx="4"/>' +
        '  <circle class="ps-ar-pkt" cx="34" cy="32" r="3.5"/>' +
        '</svg>',
      prompt: 'SVG 내부에 <mpath href="#경로id"/>와 <animateMotion data-go="0" begin="indefinite" dur="2.4s" repeatCount="indefinite"/>를 적용해 패킷·제품·신호점이 실제 궤적을 따라 움직이게 해줘(E05 규칙: begin="indefinite" 필수).',
    },
    {
      id: 'beacon-pulse-ring',
      category: 'motion',
      title: '비콘 · 레이더 펄스 링',
      tag: '.pulse-ring',
      desc: '라이브 거점·병목 지점·경보 포인트에 동심원 맥박 링 추가',
      thumbHtml:
        '<div class="ps-scn ps-anim-pulsebeacon">' +
        '  <span class="ps-pb-ring"></span><span class="ps-pb-core"></span>' +
        '</div>',
      prompt: '주목해야 할 상태 점·지도 핀·경고 마커에 .pulse-ring 클래스를 적용해 잔잔한 동심원 맥박 효과가 살아 숨쉬듯 표시되게 해줘.',
    },
    {
      id: 'scan-beam-hud',
      category: 'motion',
      title: '스캔 빔 · 라이브 HUD',
      tag: '.scan-beam',
      desc: '화면 목업·도면·코드 패널 위를 은은한 스캔 광선이 훑고 지나감',
      thumbHtml:
        '<div class="ps-scn ps-anim-scan">' +
        '  <div class="ps-bx ps-sn-box"><div class="ps-sn-beam"></div></div>' +
        '</div>',
      prompt: '어두운 시스템 모니터·HMI·코드 프레임 내부에 <div class="scan-beam"></div> 또는 .shimmer 광택을 얹어 정적인 캡처가 아니라 살아있는 관제 화면처럼 연출해줘.',
    },
    {
      id: 'halo-route-pins',
      category: 'motion',
      title: '할로 화살표 + 번호 핀',
      tag: '.dr-halo',
      desc: '복잡한 캡처·사진 위에 .dr-halo 밑선과 번호 배지(.mk-pin)로 동선 주석',
      thumbHtml:
        '<div class="ps-scn ps-anim-callout">' +
        '  <div class="ps-bx ps-co-img"></div>' +
        '  <div class="ps-co-pin p1">1</div><div class="ps-co-pin p2">2</div>' +
        '</div>',
      prompt: '스크린샷·도면·사진 위 경로 선 아래에 .dr-halo(배경 분리 밑선)를 깔고, 각 거점에 .mk-pin 1·2·3 원형 번호 핀과 .after-dr 설명 라벨을 연동해줘.',
    },
    {
      id: 'trans-slide',
      category: 'motion',
      title: '방향 슬라이드 전환',
      tag: 'Transition',
      desc: '앞/뒤 진행 방향에 연동해 다음 장표가 수평으로 부드럽게 미끄러져 진입',
      thumbHtml:
        '<div class="ps-scn ps-anim-tr tr-slide">' +
        '  <div class="ps-tr-a">A</div><div class="ps-tr-b">B</div>' +
        '</div>',
      prompt: '지정 슬라이드(<section data-transition="slide"> 또는 deck.json slides[].transition)에 앞·뒤 방향 연동 수평 슬라이드 전환을 적용해 연속된 전개 흐름을 자연스럽게 이어줘.',
    },
    {
      id: 'trans-lift',
      category: 'motion',
      title: '수직 시트 상승 전환',
      tag: 'Transition',
      desc: '새 슬라이드가 아래에서 묵직한 종이 시트처럼 올라오며 교체됨',
      thumbHtml:
        '<div class="ps-scn ps-anim-tr tr-lift">' +
        '  <div class="ps-tr-a">A</div><div class="ps-tr-b">B</div>' +
        '</div>',
      prompt: '지정 슬라이드(<section data-transition="lift"> 또는 deck.json slides[].transition)에 위아래 방향으로 시트가 겹쳐 올라오는 상승 전환을 적용해줘.',
    },
    {
      id: 'trans-zoom',
      category: 'motion',
      title: '심도 줌 인·아웃 전환',
      tag: 'Transition',
      desc: '핵심 문제 제기·실증 사례 장표로 깊이 있게 빨려 들어가듯 전환',
      thumbHtml:
        '<div class="ps-scn ps-anim-tr tr-zoom">' +
        '  <div class="ps-tr-a">A</div><div class="ps-tr-b">B</div>' +
        '</div>',
      prompt: '지정 슬라이드(<section data-transition="zoom"> 또는 deck.json slides[].transition)에 원근감 있는 심도 줌 전환을 적용해 장표 전환 몰입감을 높여줘.',
    },
    {
      id: 'trans-wipe',
      category: 'motion',
      title: '스위스 커튼 와이프 전환',
      tag: 'Transition',
      desc: '이전 장표를 얇은 커튼처럼 가로지르며 새 장표가 극적으로 컷 전환',
      thumbHtml:
        '<div class="ps-scn ps-anim-tr tr-wipe">' +
        '  <div class="ps-tr-a">A</div><div class="ps-tr-b">B</div>' +
        '</div>',
      prompt: '챕터가 바뀌거나 시각적 반전이 필요한 지정 슬라이드(<section data-transition="wipe">)에 수평 커튼 와이프 전환을 적용해 스위스 에디토리얼 컷 감각을 살려줘.',
    },
    {
      id: 'trans-blur',
      category: 'motion',
      title: '시네마틱 포커스 전환',
      tag: 'Transition',
      desc: '렌즈 아웃포커스와 함께 은은히 녹아들며 결론·비전 장표로 전환',
      thumbHtml:
        '<div class="ps-scn ps-anim-tr tr-blur">' +
        '  <div class="ps-tr-a">A</div><div class="ps-tr-b">B</div>' +
        '</div>',
      prompt: '지정 슬라이드(<section data-transition="blur"> 또는 deck.json slides[].transition)에 시네마틱 초점 전환을 적용해 오프닝·마무리 장표의 여운을 살려줘.',
    },
    // Interactive Widget Studio (8 additional + 4 moved above = 12)
    {
      id: 'interactive-roi-calc',
      category: 'interactive',
      title: '실시간 ROI · 변수 슬라이더',
      tag: 'Calculator',
      desc: '인원·단가·가동률 등 변수 슬라이더 조절 즉시 성과·그래프 계산',
      thumbHtml:
        '<div class="ps-scn ps-anim-slider">' +
        '  <div class="ps-sl-trk"><div class="ps-sl-fil"></div><div class="ps-sl-knb"></div></div>' +
        '  <div class="ps-cnt-val">ROI +240%</div>' +
        '</div>',
      prompt: 'runtime/plugins/ 플러그인과 range/stepper 입력(data-interactive)을 사용해 슬라이더 값에 따라 비용·절감액·ROI·그래프 높이가 실시간 계산되는 시뮬레이터를 구현해줘.',
    },
    {
      id: 'interactive-scenario-tabs',
      category: 'interactive',
      title: '슬라이딩 탭 · 시나리오 스위처',
      tag: 'data-tabs',
      desc: '탭 버튼 클릭으로 차트·수치·해설 패널을 즉시 전환 (JS 작성 불필요)',
      thumbHtml:
        '<div class="ps-scn ps-anim-widget">' +
        '  <div class="ps-wg-tabs"><i class="on"></i><i></i><i></i></div>' +
        '  <div class="ps-bx ps-wg-body"><div class="ps-ln"></div></div>' +
        '</div>',
      prompt: 'runtime/engine.js 내장 data-tabs 컨테이너 안에 [data-tab-btn="key" data-ripple] 버튼들과 대응되는 [data-tab-panel="key"] 패널들을 배치해 별도 JS 플러그인 없이 시나리오·차트·설명이 즉시 전환되게 구현해줘.',
    },
    {
      id: 'interactive-ba-slider',
      category: 'interactive',
      title: '드래그 · 토글 전후 비교 슬라이더',
      tag: 'data-compare',
      desc: '손잡이를 좌우로 밀어 개선 전/후 도면과 결과를 겹쳐 비교 (엔진 내장)',
      thumbHtml:
        '<div class="ps-scn ps-anim-batoggle">' +
        '  <div class="ps-bt-base"><div class="ps-bt-over"></div><div class="ps-bt-bar"></div></div>' +
        '</div>',
      prompt: 'runtime/engine.js & base.css 내장 전후 비교 위젯(<div class="ds-compare" data-compare="50"><div class="ds-compare-before">...</div><div class="ds-compare-after">...</div><div class="ds-compare-handle"><span class="ds-compare-knob"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="9 7 4 12 9 17"/><polyline points="15 7 20 12 15 17"/><line x1="4" y1="12" x2="20" y2="12"/></svg></span></div><input type="range" class="ds-compare-range" min="5" max="95" value="50" /></div>)을 사용해 별도 JS 없이 드래그 전후 비교 슬라이더를 구현해줘.',
    },
    {
      id: 'interactive-filter-table',
      category: 'interactive',
      title: '필터 · 정렬 데이터 탐색기',
      tag: 'Filter',
      desc: '카테고리 필터 칩 클릭 시 표·카드 항목이 즉시 걸러지고 강조됨',
      thumbHtml:
        '<div class="ps-scn ps-anim-action">' +
        '  <div class="ps-ac-r"><i class="d"></i><span></span><i class="st on"></i></div>' +
        '  <div class="ps-ac-r"><i class="d"></i><span></span><i class="st"></i></div>' +
        '</div>',
      prompt: '상태/카테고리 필터 버튼(data-interactive) 클릭으로 데이터 행을 즉시 필터링하거나 정렬할 수 있는 runtime/plugins/ 인터랙티브 테이블을 만들어줘.',
    },
    {
      id: 'interactive-live-quiz',
      category: 'interactive',
      title: '청중 라이브 체크 · 진단 도구',
      tag: 'Checklist',
      desc: '발표 중 항목을 직접 체크하면 실시간 점수·등급 배지가 즉시 계산됨',
      thumbHtml:
        '<div class="ps-scn ps-anim-check">' +
        '  <div class="ps-ck-row"><i class="ok">✓</i><span></span></div>' +
        '  <div class="ps-ck-row"><i class="warn">!</i><span></span></div>' +
        '</div>',
      prompt: '현장 점검이나 도입 적합도 체크박스(data-interactive)를 클릭할 때마다 총점과 권장 등급 배지가 실시간 업데이트되는 인터랙티브 진단 위젯을 만들어줘.',
    },
    {
      id: 'interactive-step-timeline',
      category: 'interactive',
      title: '클릭 탐색형 타임라인 · 맵',
      tag: 'Explore',
      desc: '노드·마일스톤 점을 클릭할 때마다 우측 상세 패널이 자유 순서로 전환',
      thumbHtml:
        '<div class="ps-scn ps-anim-time">' +
        '  <div class="ps-tm-track"><div class="ps-tm-fill"></div></div>' +
        '  <div class="ps-tm-dots"><i class="ps-td"></i><i class="ps-td"></i><i class="ps-td"></i></div>' +
        '</div>',
      prompt: '스텝 순서에 묶이지 않고 타임라인 거점이나 아키텍처 노드(data-interactive)를 자유롭게 클릭해 해당 노드의 상세 지표를 탐색하는 플러그인을 구현해줘.',
    },
    {
      id: 'interactive-code-playground',
      category: 'interactive',
      title: '파라미터 토글 설정 비교기',
      tag: 'Config',
      desc: '플래그·옵션 스위치를 켜고 끄면 예상 지연시간과 설정 코드가 동시 갱신',
      thumbHtml:
        '<div class="ps-scn ps-anim-code">' +
        '  <div class="ps-cd-bar"></div><div class="ps-cd-ln"></div><div class="ps-cd-ln"></div><div class="ps-cd-ln"></div>' +
        '</div>',
      prompt: '주요 옵션 토글 버튼(data-interactive)을 전환할 때마다 설정 스니펫 하이라이트와 예상 성능 지표가 즉시 연동되는 인터랙티브 설정 비교기를 만들어줘.',
    },
    {
      id: 'interactive-chart-switcher',
      category: 'interactive',
      title: '다중 지표 차트 스위처',
      tag: 'Multi-Chart',
      desc: '지표 버튼 전환 시 동일 SVG 차트 막대·추세선이 부드럽게 리스케일',
      thumbHtml:
        '<div class="ps-scn ps-anim-chsw">' +
        '  <div class="ps-chsw-tabs"><i class="t1"></i><i class="t2"></i></div>' +
        '  <div class="ps-chsw-bars"><i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i></div>' +
        '</div>',
      prompt: '매출/비용/처리량 등 지표 선택 버튼(data-interactive)을 누르면 SVG 막대 높이와 추세선 path·라벨이 CSS transition으로 부드럽게 바뀌는 플러그인을 구현해줘.',
    },

    // 7. visual (12)
    {
      id: 'big-quote',
      category: 'visual',
      title: '대형 인용 · 핵심 문구',
      tag: 'Visual',
      desc: '큰 따옴표와 굵은 문장으로 발표 철학/고객 목소리 강조',
      thumbHtml:
        '<div class="ps-scn ps-anim-quote">' +
        '  <div class="ps-qt-mark">“</div><div class="ps-qt-ln1"></div><div class="ps-qt-ln2"></div>' +
        '</div>',
      prompt: '핵심 통찰이나 고객 인용구 한 문장을 대형 타이포와 여백 중심으로 묵직하게 강조하고 화자·출처를 아래에 깔끔히 표기해줘.',
    },
    {
      id: 'callout-banner',
      category: 'visual',
      title: '결론 콜아웃 배너',
      tag: 'Visual',
      desc: '장표 하단·상단에 시선이 멈추는 한 줄 결론 박스 배치',
      thumbHtml:
        '<div class="ps-scn ps-anim-banner">' +
        '  <div class="ps-bn-box"><div class="ps-bn-bar"></div><div class="ps-bn-txt"></div></div>' +
        '</div>',
      prompt: '장표의 최종 시사점을 바로 읽을 수 있도록 왼쪽 액센트 바가 있는 결론 콜아웃 배너를 눈에 띄게 배치해줘.',
    },
    {
      id: 'device-mockup',
      category: 'visual',
      title: 'HMI · 앱 화면 베젤',
      tag: 'Visual',
      desc: '단말/브라우저/HMI 프레임 안에 화면을 담아 현실감 강화',
      thumbHtml:
        '<div class="ps-scn ps-anim-device">' +
        '  <div class="ps-dv-frame"><div class="ps-dv-top"><span></span><span></span></div><div class="ps-dv-gloss"></div></div>' +
        '</div>',
      prompt: '화면 캡처나 대시보드 UI를 깔끔한 모니터/브라우저/HMI 베젤 프레임 안에 담아 실제 구동 화면처럼 입체감 있게 보여줘.',
    },
    {
      id: 'pros-cons',
      category: 'visual',
      title: '장단점 · 리스크 대조',
      tag: 'Visual',
      desc: '기대 효과/강점과 주의/리스크·대응책을 한 쌍으로 정리',
      thumbHtml:
        '<div class="ps-scn ps-anim-pros">' +
        '  <div class="ps-bx pr-ok">+</div><div class="ps-bx pr-no">!</div>' +
        '</div>',
      prompt: '장점/기대효과와 리스크/제약 및 대응 방안을 균형 있는 2단 대조 배지로 정리해 의사결정자가 한눈에 판단하게 해줘.',
    },
    {
      id: 'icon-feature-grid',
      category: 'visual',
      title: '단색 SVG 아이콘 카드',
      tag: 'Visual',
      desc: '이모지 대신 선명한 단색 라인 SVG 아이콘으로 기능 요약',
      thumbHtml:
        '<div class="ps-scn ps-anim-icons">' +
        '  <div class="ps-ic"><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="6"/></svg></div>' +
        '  <div class="ps-ic"><svg viewBox="0 0 20 20"><polygon points="10,3 17,16 3,16"/></svg></div>' +
        '  <div class="ps-ic"><svg viewBox="0 0 20 20"><rect x="4" y="4" width="12" height="12" rx="2"/></svg></div>' +
        '</div>',
      prompt: '유니코드 이모지 대신 단색 라인 인라인 SVG 아이콘(stroke="currentColor")을 넣은 깔끔한 기능 요약 카드들로 구성해줘.',
    },
    {
      id: 'status-checklist',
      category: 'visual',
      title: '체크리스트 · 상태 배지',
      tag: 'Visual',
      desc: '완료/진행중/차단 상태를 명확한 색 배지와 체크 아이콘으로 표시',
      thumbHtml:
        '<div class="ps-scn ps-anim-check">' +
        '  <div class="ps-ck-row"><i class="ok">✓</i><span></span></div>' +
        '  <div class="ps-ck-row"><i class="warn">•</i><span></span></div>' +
        '</div>',
      prompt: '검증 항목이나 과제 현황을 완료/진행중/보류 상태 배지(OK/WARN)와 단색 체크 SVG 아이콘이 있는 구조적 체크리스트로 정리해줘.',
    },
    {
      id: 'persona-card',
      category: 'visual',
      title: '페르소나 · 사용자 프로필',
      tag: 'Visual',
      desc: '핵심 타깃 사용자의 역할, 페인 포인트, 기대 가치를 카드화',
      thumbHtml:
        '<div class="ps-scn ps-anim-persona">' +
        '  <div class="ps-ps-av"></div><div class="ps-ps-info"><div class="ps-ln"></div><div class="ps-ln sm"></div></div>' +
        '</div>',
      prompt: '대상 사용자(페르소나)의 역할, 핵심 문제(Pain Point), 해결 가치를 아바타 실루엣 SVG와 태그 배지가 있는 프로필 카드로 구성해줘.',
    },
    {
      id: 'pricing-tiers',
      category: 'visual',
      title: '옵션 · 플랜 티어 비교',
      tag: 'Visual',
      desc: '3가지 대안/단계(예: Basic / Pro / Enterprise) 중 추천안 강조',
      thumbHtml:
        '<div class="ps-scn ps-anim-tiers">' +
        '  <div class="ps-bx tr1"></div><div class="ps-bx tr2"></div><div class="ps-bx tr3"></div>' +
        '</div>',
      prompt: '선택 가능한 2~3개 옵션(또는 도입 단계별 스펙)을 나란히 비교하고 가장 권장하는 추천 옵션을 크기와 테두리 강조로 띄워줘.',
    },
    {
      id: 'math-formula-block',
      category: 'visual',
      title: '수식 · 알고리즘 공식 박스',
      tag: 'Math',
      desc: '산출 공식·손실 함수·KPI 계산식을 수식 블록과 변수 설명으로 정리',
      thumbHtml:
        '<div class="ps-scn ps-anim-math">' +
        '  <div class="ps-mt-box"><span>∑ f(x)</span></div>' +
        '</div>',
      prompt: '핵심 산출식이나 알고리즘 수식을 시선이 가는 중앙 공식 박스로 깔끔히 조판하고 아래에 각 기호/변수의 의미를 1줄씩 풀어줘.',
    },
    {
      id: 'code-diff-view',
      category: 'visual',
      title: '코드 Diff (개선 전/후)',
      tag: 'Tech',
      desc: '삭제(- 적색)와 추가(+ 녹색) 줄 대비로 구조 개선을 명확히 입증',
      thumbHtml:
        '<div class="ps-scn ps-anim-diff">' +
        '  <div class="ps-df-rm">- old</div><div class="ps-df-ad">+ new</div>' +
        '</div>',
      prompt: '설정/코드/프롬프트가 개선된 지점을 적색(-)과 녹색(+) 하이라이트 줄이 대비되는 코드 Diff 박스로 명확하게 보여줘.',
    },
    {
      id: 'team-profile-grid',
      category: 'visual',
      title: '팀 · 역할 소개 그리드',
      tag: 'Visual',
      desc: '담당자/파트별 역할, 전문 영역, 연락/책임 범위를 카드화',
      thumbHtml:
        '<div class="ps-scn ps-anim-team">' +
        '  <div class="ps-bx tm-c"><i></i><span></span></div>' +
        '  <div class="ps-bx tm-c"><i></i><span></span></div>' +
        '  <div class="ps-bx tm-c"><i></i><span></span></div>' +
        '</div>',
      prompt: '프로젝트 참여 팀원 또는 유관 조직의 역할·전문 분야·담당 마일스톤을 단색 아바타 SVG와 3열/4열 프로필 카드로 깔끔히 구성해줘.',
    },
    {
      id: 'closing-summary',
      category: 'visual',
      title: '마무리 요약 · Next Steps',
      tag: 'Visual',
      desc: '핵심 결론 3가지(Takeaways) + 다음 실행 요청(Call to Action)',
      thumbHtml:
        '<div class="ps-scn ps-anim-closing">' +
        '  <div class="ps-cl-b"></div><div class="ps-cl-cta">NEXT →</div>' +
        '</div>',
      prompt: '발표의 마지막을 장식할 "오늘의 핵심 결론 3가지(Key Takeaways)"와 바로 이어질 후속 액션(Next Steps) 배너를 설득력 있게 배치해줘.',
    },
    {
      id: 'vs-battle-card',
      category: 'visual',
      title: '1:1 스펙 배틀 · VS 대결 카드',
      tag: 'VS Battle',
      desc: '자사 vs 경쟁사, 구형 vs 신형을 강렬한 중앙 VS 배지와 승패 지표로 대조',
      thumbHtml:
        '<div class="ps-scn ps-anim-vs">' +
        '  <div class="ps-bx ps-vs-l"><i></i><i class="sm"></i></div>' +
        '  <span class="ps-vs-badge">VS</span>' +
        '  <div class="ps-bx ps-vs-r"><i></i><i class="ok"></i></div>' +
        '</div>',
      prompt: '두 대안(자사 vs 경쟁사, AS-IS vs TO-BE, 구형 vs 신형)을 정면 대결시키는 1:1 VS 스펙 배틀 카드를 구성해줘. 중앙에 임팩트 있는 VS 배지, 승리 측 다크/액센트 강조 카드(--accent, --ok), 핵심 우위 지표 3~4개와 하단 한 줄 결론으로 설득력을 극대화해줘.',
    },

    // 9. backdrop (9)
    {
      id: 'bg-mesh-gradient',
      category: 'backdrop',
      title: '메시 그라데이션',
      tag: '.bg-mesh',
      desc: '테마 액센트 색상이 몽글하게 퍼지는 다중 레이어 메시 배경',
      thumbHtml:
        '<div class="ps-scn ps-anim-mesh">' +
        '  <div class="ps-bm-blob a"></div><div class="ps-bm-blob b"></div><div class="ps-bm-blob c"></div>' +
        '</div>',
      prompt: '슬라이드 배경 레이어(z-index:0)에 runtime/base.css의 <div class="bg-mesh"></div>(또는 테마 토큰 기반 다중 radial-gradient)를 깔아 깊이감을 주고, 본문 카드·타이포 대비(4.5:1+)를 유지해줘.',
    },
    {
      id: 'bg-aurora',
      category: 'backdrop',
      title: '오로라 흐름 배경',
      tag: '.bg-aurora',
      desc: '표지·다크 장표 상단을 은은하게 훑고 흐르는 오로라 빛 띠',
      thumbHtml:
        '<div class="ps-scn ps-anim-aurora">' +
        '  <div class="ps-au-band a"></div><div class="ps-au-band b"></div>' +
        '</div>',
      prompt: '배경에 runtime/base.css의 <div class="bg-aurora"></div>를 배치해 부드러운 오로라 광채가 흐르게 하고, ?still/인쇄 시에도 깔끔히 정지되도록 구성해줘.',
    },
    {
      id: 'bg-grain',
      category: 'backdrop',
      title: '아날로그 그레인 질감',
      tag: '.bg-grain',
      desc: '단색·그라데이션 평면에 인쇄물 같은 미세 필름 노이즈 텍스처 부여',
      thumbHtml:
        '<div class="ps-scn ps-anim-grain">' +
        '  <div class="ps-gr-grad"></div><div class="ps-gr-noise"></div>' +
        '</div>',
      prompt: '배경 위 오버레이로 runtime/base.css의 <div class="bg-grain"></div>를 얹어 단조로운 디지털 단색 배경에 종이/필름 같은 고급 질감을 더해줘.',
    },
    {
      id: 'bg-dot-grid',
      category: 'backdrop',
      title: '도트 그리드 패턴',
      tag: '.bg-dot-grid',
      desc: '기술 설계도·아키텍처 장표에 어울리는 정교한 미세 점 격자 배경',
      thumbHtml:
        '<div class="ps-scn ps-anim-dotgrid">' +
        '  <div class="ps-dg-dots"></div><div class="ps-dg-glow"></div>' +
        '</div>',
      prompt: '도면·아키텍처·데이터 장표의 배경 레이어에 runtime/base.css의 <div class="bg-dot-grid"></div>를 배치해 엔지니어링 블루프린트 감각을 살려줘.',
    },
    {
      id: 'bg-beams',
      category: 'backdrop',
      title: '그리드 빛 빔 배경',
      tag: '.bg-beams',
      desc: '어두운 격자 선을 따라 가로·세로로 스치는 네온 빛 빔(Beams) 배경',
      thumbHtml:
        '<div class="ps-scn ps-anim-beams">' +
        '  <div class="ps-bm-ray h1"></div><div class="ps-bm-ray h2"></div><div class="ps-bm-ray v1"></div>' +
        '</div>',
      prompt: '표지나 핵심 메시지 장표 배경에 runtime/base.css의 <div class="bg-beams"></div>를 배치해 어두운 격자 선 위를 가르는 네온 빛줄기로 세련된 깊이감을 만들어줘.',
    },
    {
      id: 'bg-blob',
      category: 'backdrop',
      title: '유기적 블롭 형태',
      tag: '.bg-blob',
      desc: '부드럽게 일렁이는 2중 반투명 유기체 실루엣이 여백을 채움',
      thumbHtml:
        '<div class="ps-scn ps-anim-blob">' +
        '  <div class="ps-blb-shape a"></div><div class="ps-blb-shape b"></div>' +
        '</div>',
      prompt: '빈 여백이나 우측 상단 코너 배경에 runtime/base.css의 <div class="bg-blob"></div>를 배치해 부드럽게 형태가 변하는 2중 유기적 포인트를 더해줘.',
    },
    {
      id: 'bg-glow-orb',
      category: 'backdrop',
      title: '글로우 오브 포인트',
      tag: '.bg-glow-orb',
      desc: '핵심 시각 자료 뒤에서 은은히 발광하는 듀얼 라이트 오브',
      thumbHtml:
        '<div class="ps-scn ps-anim-orb">' +
        '  <div class="ps-orb-core a"></div><div class="ps-orb-core b"></div>' +
        '</div>',
      prompt: '강조 카드나 제품/다이어그램 뒤 배경에 runtime/base.css의 <div class="bg-glow-orb"></div>를 배치해 듀얼 집중 조명 효과를 만들어줘.',
    },
    {
      id: 'bg-particles',
      category: 'backdrop',
      title: '파티클 부유 배경',
      tag: '.bg-particles',
      desc: '밝은·컬러 장표 위에 은은한 다색 보케 입자가 부드럽게 부유',
      thumbHtml:
        '<div class="ps-scn ps-anim-particles">' +
        '  <i class="p1"></i><i class="p2"></i><i class="p3"></i><i class="p4"></i><i class="p5"></i><i class="p6"></i><i class="p7"></i>' +
        '</div>',
      prompt: '밝거나 부드러운 장표 배경 레이어에 runtime/base.css의 <div class="bg-particles"></div>를 깔아 가독성을 해치지 않는 은은한 다색 입자 깊이감을 더해줘.',
    },
    {
      id: 'bg-starfield',
      category: 'backdrop',
      title: '스타필드 우주 배경',
      tag: '.bg-starfield',
      desc: '다크 표지·비전·AI 장표에 어울리는 반짝이는 심연의 별빛 필드',
      thumbHtml:
        '<div class="ps-scn ps-anim-stars">' +
        '  <i class="s1"></i><i class="s2"></i><i class="s3"></i><i class="s4"></i><i class="s5"></i><i class="s6"></i><i class="s7"></i><i class="s8"></i>' +
        '</div>',
      prompt: '다크 표지나 미래 비전 장표 배경에 runtime/base.css의 <div class="bg-starfield"></div>를 배치해 ?still/인쇄 시에도 깔끔한 별빛 스타필드를 연출해줘.',
    },
    {
      id: 'canvas-generative-art',
      category: 'backdrop',
      title: 'Canvas 인터랙티브 그래픽 · 파형',
      tag: 'slides/*.js',
      desc: '마우스에 반응하는 Canvas 2D 파형·네트워크·파티클 그래픽 (slides/<slug>.js)',
      thumbHtml:
        '<svg class="ps-scn ps-anim-cgen" viewBox="0 0 120 64">' +
        '  <path class="ps-cg-w1" d="M0 36 Q30 14, 60 36 T120 36"/>' +
        '  <path class="ps-cg-w2" d="M0 40 Q30 56, 60 40 T120 40"/>' +
        '  <circle class="ps-cg-d" cx="30" cy="25" r="3"/><circle class="ps-cg-d hi" cx="90" cy="25" r="3.5"/>' +
        '</svg>',
      prompt: '정적 배경 대신 마우스 위치와 시간에 부드럽게 반응하는 Canvas 2D 제너레이티브 그래픽(파형·네트워크 입자·자기장 라인 등)을 HTML 옆 slides/<slug>.js(return { mount(sec, api) {}, unmount(sec) {} })로 구현해줘. deck.json 테마 토큰(--accent, --accent-2) 색상을 읽고, 본문 가독성(4.5:1+)을 유지하며, RAF/이벤트는 api.onCleanup(fn)에 등록하고 api.isStill 시 완성된 정적 1프레임을 그려줘.',
    },

    // 10. typography (14)
    {
      id: 'type-mask-reveal',
      category: 'typography',
      title: '텍스트 마스크 리빌',
      tag: '.txt-mask',
      desc: '보이지 않는 기준선 아래에서 글자가 매끄럽게 잘려 올라오며 등장',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-mask">' +
        '  <div class="ps-ty-line"><span>MASK REVEAL</span></div>' +
        '  <div class="ps-ty-hl"></div>' +
        '</div>',
      prompt: '헤드라인이나 핵심 문구에 runtime/base.css의 class="txt-mask"와 data-s="0"을 적용해 선명한 클립 마스크 리빌 모션으로 등장하게 해줘.',
    },
    {
      id: 'type-stagger',
      category: 'typography',
      title: '스태거 텍스트',
      tag: 'Stagger',
      desc: '글자·단어가 시차를 두고 물결치듯 매끄럽게 차례로 떠오름',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-stagger">' +
        '  <span class="w1">S</span><span class="w2">T</span><span class="w3">A</span><span class="w4">G</span><span class="w5">G</span><span class="w6">E</span><span class="w7">R</span>' +
        '</div>',
      prompt: '주요 제목이나 문장을 단어·구절 단위로 나누고 각각 .fu + data-s="0" + style="--d: 0ms/70ms/140ms..." 시차 스태거로 리듬감 있게 등장시켜줘.',
    },
    {
      id: 'type-blur-in',
      category: 'typography',
      title: '글자 블러 인',
      tag: '.txt-blur',
      desc: '초점이 흐릿하게 번진 상태에서 또렷하게 포커스가 맞으며 등장',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-blur">' +
        '  <span>FOCUS IN</span>' +
        '</div>',
      prompt: '핵심 선언문이나 슬로건에 runtime/base.css의 class="txt-blur"와 data-s="0"을 적용해 시네마틱 포커스 인 효과를 연출해줘.',
    },
    {
      id: 'type-highlight',
      category: 'typography',
      title: '형광펜 하이라이트',
      tag: '.txt-highlight',
      desc: '핵심 구절 아래로 형광펜 밑줄이 왼쪽에서 오른쪽으로 칠해짐',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-high">' +
        '  <span>KEY POINT</span>' +
        '</div>',
      prompt: '제목·결론 문장 내 가장 중요한 구절에 runtime/base.css의 <span class="txt-highlight" data-s="1">...</span>를 적용해 스텝 진입 시 형광펜 하이라이트가 칠해지게 해줘.',
    },
    {
      id: 'type-shimmer',
      category: 'typography',
      title: '샤이니 · 쉬머 텍스트',
      tag: '.txt-shimmer',
      desc: '글자 표면을 따라 은은한 메탈릭 광택이 주기적으로 스쳐 지나감',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-shimmer">' +
        '  <span>SHIMMER</span>' +
        '</div>',
      prompt: '표지 키워드나 대형 KPI 라벨에 runtime/base.css의 class="txt-shimmer"를 적용해 은은한 광택이 흐르게 해줘(?still/인쇄 시 자동으로 일반 단색 글자로 복원됨).',
    },
    {
      id: 'type-tracking-in',
      category: 'typography',
      title: '트래킹 인 (자간 수축)',
      tag: '.txt-track',
      desc: '넓게 벌어졌던 자간이 중심을 향해 묵직하게 조여들며 정렬',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-track">' +
        '  <span>TRACKING</span>' +
        '</div>',
      prompt: '챕터 번호·영문 아이브로우·핵심 키워드에 runtime/base.css의 class="txt-track"와 data-s="0"을 적용해 자간이 안정적으로 모이는 에디토리얼 모션을 넣어줘.',
    },
    {
      id: 'type-typewriter',
      category: 'typography',
      title: '타자기 효과 (Typewriter)',
      tag: '.txt-typewriter',
      desc: '터미널 명령어나 프롬프트 문장이 타자 치듯 한 글자씩 입력',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-writer">' +
        '  <span class="ps-tw-txt">$ deck build</span>' +
        '</div>',
      prompt: '짧은 CLI 명령어나 AI 프롬프트 예시 1줄에 runtime/base.css의 class="txt-typewriter" + data-s="0"을 적용해 타자기 입력 효과를 연출해줘(긴 본문 적용 금지).',
    },
    {
      id: 'type-scramble',
      category: 'typography',
      title: '스크램블 디코딩 텍스트',
      tag: 'data-scramble',
      desc: '무작위 기호/문자가 빠르게 뒤섞이다가 목표 단어로 해독 (엔진 내장)',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-scram">' +
        '  <div class="ps-scram-box">' +
        '    <span class="f1"><i class="g">#9@X%Q</i></span>' +
        '    <span class="f2">D<i class="g">4$K!T</i></span>' +
        '    <span class="f3">DE<i class="g">8@!E</i></span>' +
        '    <span class="f4">DEC<i class="g">0#E</i></span>' +
        '    <span class="f5">DECODE</span>' +
        '  </div>' +
        '</div>',
      prompt: '핵심 키워드나 배지 텍스트에 runtime/engine.js 내장 속성인 data-scramble(또는 클릭 재실행 시 data-scramble="click")을 붙여 슬라이드 진입 시 자동 해독 모션이 실행되게 해줘(초기 HTML에는 최종 단어 기재해 ?still 가독성 보장).',
    },
    {
      id: 'type-split-flap',
      category: 'typography',
      title: '스플릿 플랩 보드',
      tag: '.txt-flap',
      desc: '공항 안내판처럼 위아래 플랩이 꺾이며 다른 숫자·글자로 전환',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-flap">' +
        '  <div class="ps-flp t1"><span class="va">0</span><span class="vb">7</span><i class="leaf"></i></div>' +
        '  <div class="ps-flp t2"><span class="va">4</span><span class="vb">9</span><i class="leaf"></i></div>' +
        '  <div class="ps-flp t3"><span class="va">2</span><span class="vb">5</span><i class="leaf"></i></div>' +
        '</div>',
      prompt: '핵심 카운터·상태판·도착 지표에 runtime/base.css의 class="txt-flap"과 data-s="0"을 적용해 공항 스플릿 플랩 타일 스타일로 입체 플랩 등장 연출을 만들어줘.',
    },
    {
      id: 'type-word-rotator',
      category: 'typography',
      title: '단어 로테이터',
      tag: 'Rotator',
      desc: '고정 문장 속 핵심 단어 슬롯만 여러 키워드로 순환 교체',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-rotate">' +
        '  <span class="fx">더</span>' +
        '  <span class="drum"><span class="track"><i>빠르게</i><i>선명하게</i><i>입체적으로</i><i>빠르게</i></span></span>' +
        '</div>',
      prompt: '한 문장의 틀은 고정하고 핵심 형용사/명사 슬롯만 세로 슬라이드 또는 스텝(.only)으로 순환 교체되는 단어 로테이터를 구성해줘(인쇄용 대표 1개 data-print-show="1" 지정).',
    },
    {
      id: 'type-glitch',
      category: 'typography',
      title: '글리치 텍스트',
      tag: '.txt-glitch',
      desc: '오류·병목·위험 경고 키워드에 짧은 RGB 색분리 글리치 임팩트',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-glitch">' +
        '  <span data-txt="ERROR!">ERROR!</span>' +
        '</div>',
      prompt: '문제 제기·장애·위험 경보 장표의 핵심 키워드 1곳에 runtime/base.css의 class="txt-glitch"를 적용해 절제된 색분리 긴장감을 살려줘(?still/인쇄 시 정상 텍스트로 고정).',
    },
    {
      id: 'type-3d-flip',
      category: 'typography',
      title: '글자 3D 플립',
      tag: '.txt-flip',
      desc: '글자마다 원근 X축으로 차례로 회전하며 입체적으로 세워져 등장',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-flip">' +
        '  <span class="f1">F</span><span class="f2">L</span><span class="f3">I</span><span class="f4">P</span>' +
        '</div>',
      prompt: '핵심 키워드나 강조 문구에 runtime/base.css의 class="txt-flip"과 data-s="0"(글자별 --d 시차 포함 가능)을 적용해 입체 X축 플립 등장 모션을 만들어줘.',
    },
    {
      id: 'type-wave',
      category: 'typography',
      title: '글자 웨이브 물결',
      tag: '.txt-wave',
      desc: '글자들이 시차 리듬을 타며 부드러운 파도처럼 오르내리는 생동감 연출',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-wave">' +
        '  <span class="w1">W</span><span class="w2">A</span><span class="w3">V</span><span class="w4">E</span>' +
        '</div>',
      prompt: '환영 표지나 리듬감 있는 강조 단어에 runtime/base.css의 <span class="txt-wave"><span style="--d:0ms">...</span>...</span>을 적용해 부드러운 파동 모션을 연출해줘.',
    },
    {
      id: 'type-marquee',
      category: 'typography',
      title: '텍스트 마키 티커',
      tag: '.txt-marquee',
      desc: '키워드·파트너·지표 띠가 화면을 가로질러 끊김 없이 연속 흐름',
      thumbHtml:
        '<div class="ps-scn ps-anim-type ps-ty-marquee">' +
        '  <div class="ps-mq-track"><span>AI • LIVE • HTML • DECK •</span><span>AI • LIVE • HTML • DECK •</span></div>' +
        '</div>',
      prompt: '하단 띠나 배경 장식 스트립에 runtime/base.css의 .txt-marquee + .txt-marquee-track(동일 내용 2회 반복)을 적용해 매끄러운 무한 텍스트 티커를 넣어줘.',
    },

    // 11. gallery (8)
    {
      id: 'img-masonry',
      category: 'gallery',
      title: '메이슨리 갤러리',
      tag: 'Masonry',
      desc: '비율이 다른 여러 장의 이미지·캡처를 빈틈없이 벽돌 격자로 배치',
      thumbHtml:
        '<div class="ps-scn ps-anim-masonry">' +
        '  <div class="ps-ms-c"><i class="a"><svg viewBox="0 0 40 30"><circle cx="29" cy="9" r="3.5" fill="#FACC15"/><polygon points="0,30 14,12 26,22 34,15 40,30" fill="#38BDF8" opacity=".6"/></svg></i><i class="b"><svg viewBox="0 0 40 20"><polygon points="0,20 18,6 40,20" fill="#60A5FA" opacity=".55"/></svg></i></div>' +
        '  <div class="ps-ms-c"><i class="b c2"><svg viewBox="0 0 40 20"><circle cx="12" cy="8" r="3" fill="#4ADE80"/></svg></i><i class="a c2"><svg viewBox="0 0 40 30"><polygon points="0,30 12,14 28,24 40,10 40,30" fill="#818CF8" opacity=".65"/></svg></i></div>' +
        '  <div class="ps-ms-c"><i class="a c3"><svg viewBox="0 0 40 30"><circle cx="14" cy="10" r="3.5" fill="#38BDF8"/><polygon points="0,30 22,12 40,30" fill="#22C55E" opacity=".55"/></svg></i><i class="b c3"></i></div>' +
        '</div>',
      prompt: '비율이 제각각인 참고 화면·사진 4~6장을 CSS columns 또는 그리드 스팬 기반 메이슨리(Masonry) 레이아웃으로 균형감 있게 배치하고 캡션을 달아줘.',
    },
    {
      id: 'img-ken-burns',
      category: 'gallery',
      title: '켄 번스 효과 (줌·패닝)',
      tag: '.img-kenburns',
      desc: '정지 사진이 다큐멘터리처럼 아주 천천히 확대·이동하며 생동감 부여',
      thumbHtml:
        '<div class="ps-scn ps-anim-kenburns">' +
        '  <div class="ps-kb-frame"><div class="ps-kb-pic">' +
        '    <svg viewBox="0 0 100 56"><circle cx="72" cy="18" r="7" fill="#FACC15"/><polygon points="0,56 30,22 58,42 78,24 100,56" fill="#1D4FBF" opacity=".85"/><polygon points="20,56 54,28 96,56" fill="#38BDF8" opacity=".45"/></svg>' +
        '  </div></div>' +
        '</div>',
      prompt: '배경 사진이나 풀블리드 이미지 컨테이너(overflow:hidden) 내부 이미지에 runtime/base.css의 class="img-kenburns"를 적용해 잔잔한 시네마틱 줌·패닝을 넣어줘.',
    },
    {
      id: 'img-accordion',
      category: 'gallery',
      title: '이미지 아코디언',
      tag: 'Accordion',
      desc: '접힌 세로 이미지 스트립 중 선택·호버한 항목만 넓게 펼쳐지며 상세 노출',
      thumbHtml:
        '<div class="ps-scn ps-anim-imgacc">' +
        '  <div class="ps-ia s1"><svg viewBox="0 0 40 50" preserveAspectRatio="none"><polygon points="0,50 18,18 40,50" fill="#38BDF8" opacity=".5"/></svg></div>' +
        '  <div class="ps-ia s2"><svg viewBox="0 0 60 50" preserveAspectRatio="none"><circle cx="42" cy="14" r="5" fill="#FACC15"/><polygon points="0,50 22,16 44,36 60,22 60,50" fill="#38BDF8" opacity=".65"/></svg></div>' +
        '  <div class="ps-ia s3"><svg viewBox="0 0 40 50" preserveAspectRatio="none"><polygon points="0,50 22,22 40,50" fill="#818CF8" opacity=".55"/></svg></div>' +
        '  <div class="ps-ia s4"><svg viewBox="0 0 40 50" preserveAspectRatio="none"><polygon points="0,50 16,24 40,50" fill="#4ADE80" opacity=".5"/></svg></div>' +
        '  <svg class="ps-cur-svg ps-cur-acc" viewBox="0 0 18 18"><polygon points="2,1 14,10 8,11 10,16 7,17 5,12 2,15" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.4" stroke-linejoin="round"/></svg>' +
        '</div>',
      prompt: '3~5개 사례 이미지나 화면을 가로 flex 아코디언 스트립으로 배치해 호버 또는 클릭(runtime/plugins/ + data-interactive) 시 선택한 패널만 flex-grow로 넓어지며 상세 설명이 뜨게 해줘.',
    },
    {
      id: 'img-hotspot',
      category: 'gallery',
      title: '이미지 핫스팟 주석',
      tag: 'Hotspot',
      desc: '제품 사진·설비 도면 위 특정 좌표에 맥박 핀을 찍고 클릭 시 설명 표시',
      thumbHtml:
        '<div class="ps-scn ps-anim-hotspot">' +
        '  <div class="ps-bx ps-hs-img">' +
        '    <svg class="ps-hs-scene" viewBox="0 0 100 50"><rect x="10" y="14" width="38" height="28" rx="4" fill="#1E3A5F"/><polygon points="48,42 74,16 96,42" fill="#253658"/></svg>' +
        '    <span class="ps-hs-pin p1"><i class="ring"></i><i class="dot"></i></span>' +
        '    <span class="ps-hs-pin p2"><i class="ring"></i><i class="dot"></i></span>' +
        '    <div class="ps-hs-card"></div>' +
        '  </div>' +
        '</div>',
      prompt: '사진이나 UI 캡처 위 주요 지점 좌표에 .pulse-ring 핫스팟 핀(.mk-pin)을 배치하고, 스텝(.only) 또는 클릭(runtime/plugins/ + data-interactive)마다 해당 부위 상세 설명 카드가 연결되게 해줘.',
    },
    {
      id: 'img-lightbox',
      category: 'gallery',
      title: '이미지 라이트박스 확대',
      tag: 'data-lightbox',
      desc: '도표나 캡처를 클릭하면 화면 전체로 크게 확대해 세부 시연 (엔진 내장)',
      thumbHtml:
        '<div class="ps-scn ps-anim-lightbox">' +
        '  <div class="ps-lb-grid"><i></i><i></i><i></i></div>' +
        '  <div class="ps-lb-bg"></div>' +
        '  <div class="ps-bx ps-lb-pop"><svg viewBox="0 0 80 44"><circle cx="60" cy="13" r="5" fill="#FACC15"/><polygon points="0,44 26,15 48,32 64,18 80,44" fill="#38BDF8" opacity=".7"/></svg></div>' +
        '  <svg class="ps-cur-svg ps-cur-lb" viewBox="0 0 18 18"><polygon points="2,1 14,10 8,11 10,16 7,17 5,12 2,15" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.4" stroke-linejoin="round"/></svg>' +
        '</div>',
      prompt: '확대 시연이 필요한 이미지·도면·차트 카드에 runtime/engine.js 내장 속성인 data-lightbox(선택적으로 data-lightbox-src="assets/images/..." 및 data-lightbox-caption="설명")를 붙여 별도 JS 없이 클릭 확대/Esc 닫기가 작동하게 해줘.',
    },
    {
      id: 'img-carousel',
      category: 'gallery',
      title: '이미지 캐러셀 스위처',
      tag: 'Plugin',
      desc: '좌우 화살표와 점 인디케이터로 여러 화면/사진을 한 자리에서 넘김',
      thumbHtml:
        '<div class="ps-scn ps-anim-carousel">' +
        '  <span class="ps-cr-arr">‹</span>' +
        '  <div class="ps-cr-win"><div class="ps-cr-track">' +
        '    <i class="c1"><svg viewBox="0 0 76 40"><circle cx="56" cy="12" r="4.5" fill="#FACC15"/><polygon points="0,40 28,14 54,32 76,18 76,40" fill="#38BDF8" opacity=".65"/></svg></i>' +
        '    <i class="c2"><svg viewBox="0 0 76 40"><rect x="12" y="18" width="12" height="16" rx="2" fill="#38BDF8"/><rect x="31" y="10" width="12" height="24" rx="2" fill="#4ADE80"/><rect x="50" y="14" width="12" height="20" rx="2" fill="#818CF8"/></svg></i>' +
        '    <i class="c3"><svg viewBox="0 0 76 40"><polygon points="0,40 24,18 46,28 64,10 76,40" fill="#4ADE80" opacity=".65"/></svg></i>' +
        '  </div></div>' +
        '  <span class="ps-cr-arr next">›</span>' +
        '  <svg class="ps-cur-svg ps-cur-car" viewBox="0 0 18 18"><polygon points="2,1 14,10 8,11 10,16 7,17 5,12 2,15" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.4" stroke-linejoin="round"/></svg>' +
        '</div>',
      prompt: '슬라이드 한 자리에서 여러 스크린샷이나 시제품 사진을 좌우 버튼과 인디케이터로 넘겨볼 수 있는 캐러셀 플러그인(runtime/plugins/ + data-interactive)을 구현해줘.',
    },
    {
      id: 'img-magnifier',
      category: 'gallery',
      title: '이미지 매그니파이어 (돋보기)',
      tag: 'Plugin',
      desc: '고해상도 도면·PCB·UI 위를 마우스로 훑으면 커서 위치가 부분 확대됨',
      thumbHtml:
        '<div class="ps-scn ps-anim-magnify">' +
        '  <div class="ps-bx ps-mg-base"><svg class="ps-mg-scene" viewBox="0 0 100 50"><polygon points="0,50 28,20 56,36 78,14 100,50" fill="#1D4FBF" opacity=".6"/><circle cx="72" cy="14" r="5" fill="#FACC15" opacity=".7"/></svg><div class="ps-mg-grid"></div><div class="ps-mg-lens"><div class="ps-mg-zoom"></div></div></div>' +
        '</div>',
      prompt: '세밀한 회로도·설계도·UI 캡처 위를 마우스로 움직이면 원형 돋보기 렌즈(runtime/plugins/ + data-interactive)가 해당 영역을 2배 확대해 보여주는 인터랙션을 구현해줘.',
    },
    {
      id: 'img-halftone',
      category: 'gallery',
      title: '하프톤 망점 그래픽',
      tag: '.img-halftone',
      desc: '사진·도표 위에 에디토리얼 인쇄 감각의 하프톤 점 패턴 오버레이',
      thumbHtml:
        '<div class="ps-scn ps-anim-halftone">' +
        '  <div class="ps-ht-box"><svg viewBox="0 0 100 50"><polygon points="0,50 32,14 60,32 82,16 100,50" fill="#38BDF8" opacity=".6"/></svg><div class="ps-ht-dots"></div></div>' +
        '</div>',
      prompt: '히어로 사진이나 비주얼 프레임에 runtime/base.css의 class="img-halftone"을 적용해 세련된 인쇄물 망점 질감을 입혀줘.',
    },

    // 12. Easing Presets (added to motion -> 25 total)
    {
      id: 'ease-swiss-expo',
      category: 'motion',
      title: '정밀 스위스 (Expo) 이징',
      tag: '--ease-expo',
      desc: '초반에 빠르게 치고 나와 끝에 매끄럽게 안착하는 고급스러운 감속 질감',
      thumbHtml:
        '<div class="ps-scn ps-anim-ease ps-ez-expo">' +
        '  <svg class="ps-ez-svg" viewBox="0 0 86 42"><path class="ps-ez-grid" d="M10 36 H76 M10 36 V6"/><path class="ps-ez-cv" pathLength="1" d="M10 36 C16 10, 34 6, 76 6"/></svg>' +
        '  <div class="ps-ez-vrail"><i class="ps-ez-vball"></i></div>' +
        '</div>',
      prompt: '이 장표의 카드·모션 전환에 runtime/base.css의 var(--ease-expo)(.ease-expo) 감속 커브를 적용해 초반은 경쾌하고 마무리는 정밀하게 멈추는 스위스 모션 질감을 줘.',
    },
    {
      id: 'ease-spring-overshoot',
      category: 'motion',
      title: '탄성 스프링 · 오버슈트 이징',
      tag: '--ease-spring',
      desc: '목표 지점을 살짝 넘겼다가 탱글하게 제자리로 복귀하는 경쾌한 탄성',
      thumbHtml:
        '<div class="ps-scn ps-anim-ease ps-ez-spring">' +
        '  <svg class="ps-ez-svg" viewBox="0 0 86 42"><path class="ps-ez-grid" d="M10 36 H76 M10 36 V6"/><path class="ps-ez-cv" pathLength="1" d="M10 36 C24 3, 38 2, 52 14 C64 22, 70 8, 76 8"/></svg>' +
        '  <div class="ps-ez-vrail"><i class="ps-ez-vball"></i></div>' +
        '</div>',
      prompt: '강조 배지·팝업·아이콘 카드의 진입/호버 모션에 runtime/base.css의 var(--ease-spring)(.ease-spring)을 적용해 손맛 있는 오버슈트 탄성을 부여해줘.',
    },
    {
      id: 'ease-bounce-steps',
      category: 'motion',
      title: '바운스 · 스텝 리듬 이징',
      tag: '--ease-bounce',
      desc: '바닥을 튕기거나 기계식 스텝으로 딱딱 끊어지는 역동적 리듬감',
      thumbHtml:
        '<div class="ps-scn ps-anim-ease ps-ez-bounce">' +
        '  <svg class="ps-ez-svg" viewBox="0 0 86 42"><path class="ps-ez-grid" d="M10 36 H76 M10 36 V6"/><path class="ps-ez-cv" pathLength="1" d="M10 36 L34 8 L46 24 L60 8 L69 16 L76 8"/></svg>' +
        '  <div class="ps-ez-vrail"><i class="ps-ez-vball"></i></div>' +
        '</div>',
      prompt: '강조 숫자·도약 지표 또는 기계 제어 단계 연출에 var(--ease-bounce)(.ease-bounce) 또는 steps() 이징을 적용해 역동적인 리듬감을 살려줘.',
    },
    {
      id: 'ease-anticipation',
      category: 'motion',
      title: '안티시페이션 (당겼다 튕김) 이징',
      tag: '--ease-back-in',
      desc: '출발 전 반대로 살짝 움츠렸다가 힘차게 발사되는 입체 도약 모션',
      thumbHtml:
        '<div class="ps-scn ps-anim-ease ps-ez-backin">' +
        '  <svg class="ps-ez-svg" viewBox="0 0 86 42"><path class="ps-ez-grid" d="M10 36 H76 M10 36 V6"/><path class="ps-ez-cv" pathLength="1" d="M10 32 C28 42, 54 40, 76 6"/></svg>' +
        '  <div class="ps-ez-vrail"><i class="ps-ez-vball"></i></div>' +
        '</div>',
      prompt: '전환 퇴장이나 도약 애니메이션에 runtime/base.css의 var(--ease-back-in)(.ease-back-in)을 적용해 시작 전 반동을 주는 역동적인 감각을 살려줘.',
    },

    // 13. Curated Cursor, Micro-interaction & Button Effects (added to interactive -> 16 total)
    {
      id: 'cursor-tilt-card',
      category: 'interactive',
      title: '3D 틸트 카드',
      tag: 'data-tilt',
      desc: '마우스 포인터 위치에 따라 카드가 3D 원근 회전하고 광택 반사 이동 (엔진 내장)',
      thumbHtml:
        '<div class="ps-scn ps-anim-tilt">' +
        '  <div class="ps-bx ps-tl-card"><div class="ps-tl-bar"></div><div class="ps-tl-shine"></div></div>' +
        '  <svg class="ps-cur-svg ps-cur-tilt" viewBox="0 0 18 18"><polygon points="2,1 14,10 8,11 10,16 7,17 5,12 2,15" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.4" stroke-linejoin="round"/></svg>' +
        '</div>',
      prompt: '핵심 카드나 HUD 패널에 runtime/engine.js 내장 속성 data-tilt(선택적으로 data-tilt-deg="7")를 붙여 별도 JS 없이 마우스 연동 3D 기울기와 광택이 작동하게 해줘.',
    },
    {
      id: 'cursor-spotlight',
      category: 'interactive',
      title: '마우스 스포트라이트 그리드',
      tag: 'data-spotlight',
      desc: '벤토 카드 격자 위를 지나는 마우스 주변 카드 표면만 은은히 발광 (엔진 내장)',
      thumbHtml:
        '<div class="ps-scn ps-anim-cspot">' +
        '  <div class="ps-cs-grid"><div class="ps-bx"></div><div class="ps-bx hi"></div><div class="ps-bx"></div><div class="ps-bx"></div></div>' +
        '  <div class="ps-cs-glow"></div>' +
        '  <svg class="ps-cur-svg ps-cur-cspot" viewBox="0 0 18 18"><polygon points="2,1 14,10 8,11 10,16 7,17 5,12 2,15" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.4" stroke-linejoin="round"/></svg>' +
        '</div>',
      prompt: '카드 그리드 부모에 data-spotlight를, 각 자식 카드에 data-spot-card를 붙여 runtime/engine.js 내장 마우스 스포트라이트 효과가 별도 JS 없이 작동하게 해줘.',
    },
    {
      id: 'cursor-hover-reveal',
      category: 'interactive',
      title: '호버 리빌 · 상세 슬라이드',
      tag: 'Hover Reveal',
      desc: '목록/카드에 마우스를 올리면 숨겨져 있던 미리보기 이미지·수치가 부드럽게 열림',
      thumbHtml:
        '<div class="ps-scn ps-anim-hrev">' +
        '  <div class="ps-hr-row"><span></span><i class="ps-hr-cur"></i></div>' +
        '  <div class="ps-bx ps-hr-pop"></div>' +
        '  <svg class="ps-cur-svg ps-cur-hrev" viewBox="0 0 18 18"><polygon points="2,1 14,10 8,11 10,16 7,17 5,12 2,15" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.4" stroke-linejoin="round"/></svg>' +
        '</div>',
      prompt: '평소에는 간결한 항목명만 보이다가 마우스 호버 시 순수 CSS :hover/:focus-within 전환으로 부가 이미지·세부 근거가 부드럽게 드러나는 호버 리빌을 구현해줘(?still/인쇄 시 핵심 내용이 가려지지 않게 구성).',
    },
    {
      id: 'cursor-magnetic-ripple',
      category: 'interactive',
      title: '마그네틱 버튼 · 클릭 리플',
      tag: 'data-ripple',
      desc: '커서가 다가가면 버튼이 자석처럼 끌리고 클릭 지점에서 파동이 퍼짐 (엔진 내장)',
      thumbHtml:
        '<div class="ps-scn ps-anim-magrip">' +
        '  <div class="ps-mg-btn">ACTION<i class="ps-rp-wave"></i></div>' +
        '  <svg class="ps-cur-svg ps-cur-mag" viewBox="0 0 18 18"><polygon points="2,1 14,10 8,11 10,16 7,17 5,12 2,15" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.4" stroke-linejoin="round"/></svg>' +
        '</div>',
      prompt: '주요 버튼·배지에 runtime/engine.js 내장 속성인 data-magnetic과 data-ripple을 붙여 마우스 근접 자석 효과와 클릭 물결 파동이 별도 JS 없이 작동하게 해줘.',
    },
    {
      id: 'btn-liquid-glass',
      category: 'interactive',
      title: '리퀴드 글라스 카드 · 버튼',
      tag: '.glass-card',
      desc: '배경 메시/이미지가 비치는 반투명 유리 질감(backdrop-filter) 패널·CTA',
      thumbHtml:
        '<div class="ps-scn ps-anim-glass">' +
        '  <div class="ps-gl-bg a"></div><div class="ps-gl-bg b"></div><div class="ps-gl-btn">GLASS</div>' +
        '</div>',
      prompt: '배경 이미지·메시 그라데이션 위에 runtime/base.css의 .glass-card 및 .glass-btn 클래스를 적용해 투명감과 테두리 빛 반사가 살아있는 리퀴드 글라스 UI로 구성해줘.',
    },
    {
      id: 'btn-cta-motion',
      category: 'interactive',
      title: '롤링 · 필 호버 CTA 버튼',
      tag: '.btn-roll',
      desc: '마무리 버튼 호버 시 글자가 구르듯 올라오고 배경 색상이 아래에서 채워짐',
      thumbHtml:
        '<div class="ps-scn ps-anim-ctabtn">' +
        '  <div class="ps-ct-pill"><span class="ps-ct-win"><span><b>START</b><b>START</b></span></span><i>→</i></div>' +
        '  <svg class="ps-cur-svg ps-cur-cta" viewBox="0 0 18 18"><polygon points="2,1 14,10 8,11 10,16 7,17 5,12 2,15" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.4" stroke-linejoin="round"/></svg>' +
        '</div>',
      prompt: '마무리 CTA 버튼이나 시나리오 전환 버튼에 runtime/base.css의 .btn-roll(글자 롤링) 또는 .btn-fill(색 채움 호버) + data-interactive를 적용해 세련된 버튼 손맛을 줘.',
    },
    {
      id: 'btn-confetti-confirm',
      category: 'interactive',
      title: '컨페티 달성 연출 버튼',
      tag: 'data-confetti',
      desc: '마무리·달성 버튼 클릭 시 화면에 경쾌한 축포 파티클 분출 (엔진 내장)',
      thumbHtml:
        '<div class="ps-scn ps-anim-confetti">' +
        '  <div class="ps-cf-btn">DONE!</div><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i><i class="c5"></i><i class="c6"></i>' +
        '</div>',
      prompt: '발표 피날레 또는 완료 CTA 버튼에 runtime/engine.js 내장 속성인 data-confetti data-ripple을 붙여 클릭 시 별도 JS 없이 경쾌한 축하 컨페티가 터지게 해줘.',
    },
    {
      id: 'interactive-node-explorer',
      category: 'interactive',
      title: '클릭 탐색형 노드 · 생태계 맵',
      tag: 'slides/*.js',
      desc: '아키텍처·조직도 노드를 클릭하면 연결 경로와 상세 설명이 실시간 하이라이트',
      thumbHtml:
        '<div class="ps-scn ps-anim-nexp">' +
        '  <svg class="ps-ne-svg" viewBox="0 0 72 52">' +
        '    <path class="ps-ne-e" d="M18 26 L44 13 M18 26 L44 39 M44 13 L60 26"/>' +
        '    <circle class="ps-ne-n a" cx="18" cy="26" r="5"/><circle class="ps-ne-n b" cx="44" cy="13" r="5"/>' +
        '    <circle class="ps-ne-n" cx="44" cy="39" r="4.5"/><circle class="ps-ne-n c" cx="60" cy="26" r="4.5"/>' +
        '  </svg>' +
        '  <div class="ps-bx ps-ne-card"><i></i><i class="sm"></i></div>' +
        '</div>',
      prompt: '좌측 SVG 노드·생태계 그래프의 각 노드를 클릭하면 연결된 간선과 인접 노드가 하이라이트되고 우측 상세 패널이 실시간 전환되는 탐색형 인터랙션을 slides/<slug>.js(api.onCleanup 등록, api.isStill 시 기본 노드 1개 선택 상태 유지)로 구현해줘.',
    },
  ];

  var QUICK_RECIPES = [
    {
      id: 'recipe-pitch',
      label: '투자·전략 피치',
      ids: ['intent-redesign-layout', 'intent-smart-typography', 'cursor-tilt-card'],
    },
    {
      id: 'recipe-arch',
      label: '기술 아키텍처',
      ids: ['intent-smart-diagram', 'intent-html-motion', 'bg-dot-grid'],
    },
    {
      id: 'recipe-kpi',
      label: '실적 대시보드',
      ids: ['intent-smart-chart', 'intent-step-motion', 'type-highlight'],
    },
    {
      id: 'recipe-demo',
      label: '제품·비교 시연',
      ids: ['interactive-ba-slider', 'interactive-scenario-tabs', 'img-lightbox'],
    },
  ];

  var drawerEl = null;
  var activeScope = 'slide'; // 'slide' | 'select' | 'deck'
  var selectedSlideIds = [];
  var commentScopeFilter = 'scoped'; // 'scoped' | 'all'
  var excludedCommentIds = [];
  var activeMode = 'intents';
  var activeCategory = 'all';
  var searchQuery = '';
  var selectedIds = [];
  var favoriteIds = loadFavorites();
  var previewOpen = false;
  var dataOpen = false;
  var creativeMode = false;
  var attachedRefs = [];
  var pickedElementSpec = null;
  var pinTarget = null;
  var editingComment = null;
  var includeComments = true;
  var optsRef = null;
  var stylesInjected = false;

  function loadFavorites() {
    try {
      var raw = window.localStorage && window.localStorage.getItem(FAV_STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(function (x) { return typeof x === 'string'; }) : [];
    } catch (_) {
      return [];
    }
  }

  function saveFavorites() {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favoriteIds));
      }
    } catch (_) {}
  }

  function injectStyles() {
    if (stylesInjected || document.getElementById('ds-prompt-studio-css')) {
      stylesInjected = true;
      return;
    }
    var style = document.createElement('style');
    style.id = 'ds-prompt-studio-css';
    style.textContent = [
      '#ds-prompt-drawer{position:fixed;top:56px;right:12px;bottom:16px;width:452px;max-width:calc(100vw - 24px);z-index:9924;background:rgba(11,18,32,0.98);color:#F1F5F9;border:1px solid #24324D;border-radius:14px;box-shadow:0 24px 56px rgba(0,0,0,0.58);display:none;flex-direction:column;overflow:hidden;font-family:"Pretendard","Noto Sans KR",sans-serif;box-sizing:border-box;color-scheme:dark;}',
      '#ds-prompt-drawer *,#ds-prompt-drawer *::before,#ds-prompt-drawer *::after{box-sizing:border-box;scrollbar-width:thin;scrollbar-color:#334155 transparent;}',
      '#ds-prompt-drawer *::-webkit-scrollbar{width:6px;height:6px;}',
      '#ds-prompt-drawer *::-webkit-scrollbar-track{background:transparent;}',
      '#ds-prompt-drawer *::-webkit-scrollbar-thumb{background:#334155;border-radius:999px;}',
      '#ds-prompt-drawer *::-webkit-scrollbar-thumb:hover{background:#475569;}',
      '#ds-prompt-drawer input::placeholder,#ds-prompt-drawer textarea::placeholder{color:#7C8EA8;}',
      '.ps-head{padding:11px 14px;border-bottom:1px solid #1E293B;display:flex;align-items:center;justify-content:space-between;gap:8px;background:#0F172A;flex-shrink:0;}',
      '.ps-head-l{display:flex;align-items:center;gap:7px;min-width:0;}',
      '.ps-head strong{font-size:13.5px;font-weight:700;color:#F8FAFC;white-space:nowrap;}',
      '.ps-head-r{display:flex;align-items:center;gap:6px;flex-shrink:0;min-width:0;}',
      '#ds-ps-scope-select{background:#11233F;color:#E0F2FE;border:1px solid #1E3A5F;border-radius:7px;padding:4px 8px;font-size:11.5px;font-weight:600;cursor:pointer;max-width:170px;outline:none;}',
      '#ds-ps-scope-select:focus{border-color:#38BDF8;}',
      '.ps-close{background:transparent;color:#94A3B8;border:1px solid #2B394F;border-radius:7px;padding:4px 9px;font-size:11.5px;font-weight:600;cursor:pointer;white-space:nowrap;}',
      '.ps-close:hover{background:#1E293B;color:#F8FAFC;}',
      '.ps-ctx{padding:7px 14px;background:#0B1325;border-bottom:1px solid #1E293B;display:flex;flex-direction:column;gap:6px;font-size:11px;color:#94A3B8;flex-shrink:0;}',
      '.ps-ctx:empty{display:none;padding:0;border-bottom:none;}',
      '.ps-page-picker{display:flex;gap:4px;flex-wrap:wrap;max-height:60px;overflow-y:auto;}',
      '.ps-page-pill{background:#111C33;color:#CBD5E1;border:1px solid #24324D;border-radius:6px;padding:3px 8px;font-size:10.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:4px;max-width:170px;}',
      '.ps-page-pill span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.ps-page-pill.active{background:#1D4FBF;color:#FFFFFF;border-color:#38BDF8;}',
      '.ps-page-pill.cur{box-shadow:0 0 0 1px rgba(56,189,248,0.5) inset;}',
      '.ps-ctx-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:space-between;}',
      '.ps-ctx-left{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;flex:1;}',
      '.ps-ctx-pill{display:inline-flex;align-items:center;gap:5px;background:#172554;border:1px solid #38BDF8;color:#E0F2FE;padding:2px 8px;border-radius:999px;font-size:11px;}',
      '.ps-ctx-pill button{background:none;border:none;color:#93C5FD;cursor:pointer;padding:0;font-size:12px;line-height:1;}',
      '.ps-pin-banner{display:flex;align-items:center;justify-content:space-between;gap:6px;background:rgba(14,165,233,0.14);border:1px solid #38BDF8;border-radius:8px;padding:5px 9px;color:#E0F2FE;font-size:11px;}',
      '.ps-pin-txt{display:inline-flex;align-items:center;gap:5px;min-width:0;flex:1;overflow:hidden;white-space:nowrap;}',
      '.ps-pin-txt strong{color:#38BDF8;font-weight:700;flex-shrink:0;}',
      '.ps-pin-txt span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.ps-pin-banner button{background:#1E293B;color:#CBD5E1;border:1px solid #475569;border-radius:5px;padding:2px 7px;font-size:10px;cursor:pointer;flex-shrink:0;}',
      '.ps-controls{padding:9px 14px 8px;border-bottom:1px solid #1E293B;display:flex;flex-direction:column;gap:8px;flex-shrink:0;}',
      '.ps-mode-bar{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;background:#09101E;padding:3px;border-radius:9px;border:1px solid #1E293B;}',
      '.ps-mode-btn{background:transparent;color:#94A3B8;border:none;border-radius:6px;padding:6px 4px;font-size:11.5px;font-weight:700;cursor:pointer;transition:background .15s ease,color .15s ease;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:4px;}',
      '.ps-mode-btn:hover{color:#E2E8F0;}',
      '.ps-mode-btn.active{background:#1D4FBF;color:#FFFFFF;}',
      '.ps-mode-badge{background:rgba(56,189,248,0.22);color:#7DD3FC;border-radius:999px;padding:0 5px;font-size:10px;font-weight:800;line-height:15px;}',
      '.ps-mode-btn.active .ps-mode-badge{background:rgba(255,255,255,0.24);color:#FFFFFF;}',
      '#ds-ps-search{width:100%;background:#131C2E;color:#F8FAFC;border:1px solid #273549;border-radius:8px;padding:7px 11px;font-size:12px;outline:none;transition:border-color .15s ease;}',
      '#ds-ps-search:focus{border-color:#38BDF8;background:#172236;}',
      '.ps-tabs{display:flex;gap:5px;flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;padding-bottom:3px;}',
      '.ps-tab{background:transparent;color:#94A3B8;border:1px solid #24324D;border-radius:999px;padding:3px 10px;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap;flex-shrink:0;transition:background .15s ease,color .15s ease,border-color .15s ease;}',
      '.ps-tab:hover{color:#E2E8F0;border-color:#3B4F6B;}',
      '.ps-tab.active{background:#16335B;color:#E0F2FE;border-color:#38BDF8;}',
      '.ps-body{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden;}',
      '.ps-recipes{grid-column:span 2;display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:2px 0 4px;}',
      '.ps-recipes-lbl{font-size:10.5px;font-weight:700;color:#7C8EA8;white-space:nowrap;margin-right:2px;}',
      '.ps-recipe-btn{background:#111C33;color:#CBD5E1;border:1px solid #24324D;border-radius:999px;padding:3px 9px;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap;}',
      '.ps-recipe-btn:hover{border-color:#38BDF8;color:#F8FAFC;}',
      '.ps-recipe-btn.active{background:#0F2942;border-color:#38BDF8;color:#7DD3FC;}',
      '#ds-ps-grid{flex:1;min-height:0;overflow-y:auto;padding:10px 14px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;align-content:start;}',
      '#ds-ps-preview-overlay{position:absolute;inset:0;z-index:20;background:rgba(9,16,30,0.98);display:none;flex-direction:column;border-top:1px solid #1E293B;}',
      '.ps-pv-head{padding:9px 14px;border-bottom:1px solid #1E293B;display:flex;align-items:center;justify-content:space-between;background:#0F172A;font-size:12px;color:#E2E8F0;font-weight:700;}',
      '.ps-pv-head button{background:transparent;color:#94A3B8;border:1px solid #2B394F;border-radius:6px;padding:3px 8px;font-size:11px;cursor:pointer;}',
      '.ps-pv-head button:hover{background:#1E293B;color:#F8FAFC;}',
      '#ds-ps-preview-box{flex:1;margin:0;overflow:auto;background:#080F1D;padding:12px 14px;font-size:11.5px;line-height:1.5;color:#CBD5E1;font-family:ui-monospace,Consolas,monospace;white-space:pre-wrap;word-break:break-word;}',
      '.ps-card{position:relative;background:#101A2F;border:1px solid #202E47;border-radius:11px;padding:9px;text-align:left;color:#E2E8F0;cursor:pointer;display:flex;flex-direction:column;gap:7px;transition:border-color .15s ease,background .15s ease;outline:none;}',
      '.ps-card:hover,.ps-card:focus-visible{border-color:#38BDF8;background:#152340;}',
      '.ps-card.selected{border-color:#38BDF8;background:#162A4E;box-shadow:0 0 0 1px #38BDF8 inset;}',
      '.ps-fav{position:absolute;top:12px;left:12px;width:22px;height:22px;border-radius:6px;background:rgba(9,16,30,0.72);border:1px solid rgba(148,163,184,0.2);color:#94A3B8;font-size:12px;line-height:1;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:4;padding:0;opacity:.75;transition:opacity .15s ease,color .15s ease;}',
      '.ps-card:hover .ps-fav,.ps-fav.on{opacity:1;}',
      '.ps-fav:hover{color:#FACC15;border-color:#FACC15;}',
      '.ps-fav.on{color:#FACC15;border-color:rgba(250,204,21,0.55);background:rgba(15,23,42,0.92);}',
      '.ps-chk{position:absolute;top:12px;right:12px;width:19px;height:19px;border-radius:50%;background:#0EA5E9;color:#0F172A;font-size:11px;font-weight:800;display:none;align-items:center;justify-content:center;z-index:3;}',
      '.ps-card.selected .ps-chk{display:flex;}',
      '.ps-thumb{width:100%;height:74px;background:#080F1D;border:1px solid #1B273D;border-radius:8px;overflow:hidden;position:relative;}',
      '.ps-meta{display:flex;align-items:center;justify-content:space-between;gap:4px;}',
      '.ps-title{font-size:12.5px;font-weight:700;color:#F8FAFC;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;}',
      '.ps-tag{display:none;}',
      '.ps-desc{font-size:11px;color:#94A3B8;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}',
      '.ps-foot{border-top:1px solid #1E293B;background:#0B1325;padding:9px 14px 12px;display:flex;flex-direction:column;gap:7px;flex-shrink:0;}',
      '#ds-ps-selected{display:flex;gap:5px;flex-wrap:wrap;max-height:50px;overflow-y:auto;}',
      '#ds-ps-selected:empty{display:none;}',
      '.ps-sel-pill{display:inline-flex;align-items:center;gap:4px;background:#16335B;color:#E0F2FE;border:1px solid #38BDF8;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:600;}',
      '.ps-sel-pill button{background:none;border:none;color:#93C5FD;cursor:pointer;padding:0;font-size:12px;line-height:1;}',
      '#ds-ps-cmt-note{display:none;font-size:11px;color:#FDE68A;padding:1px 2px;}',
      '#ds-ps-custom{width:100%;resize:vertical;min-height:36px;max-height:84px;background:#131C2E;color:#F8FAFC;border:1px solid #273549;border-radius:8px;padding:7px 10px;font-size:12px;font-family:inherit;outline:none;line-height:1.4;}',
      '#ds-ps-custom:focus{border-color:#38BDF8;background:#172236;}',
      '#ds-ps-data-wrap{display:none;}',
      '#ds-ps-data{width:100%;resize:vertical;min-height:44px;max-height:82px;background:#0F172A;color:#E0F2FE;border:1px solid #0284C7;border-radius:8px;padding:6px 10px;font-size:11px;font-family:ui-monospace,Consolas,monospace;outline:none;box-sizing:border-box;}',
      '.ps-opt-row{display:flex;align-items:center;gap:5px;flex-wrap:wrap;}',
      '.ps-opt-chip{display:inline-flex;align-items:center;gap:3px;background:transparent;color:#94A3B8;border:1px solid #24324D;border-radius:6px;padding:4px 8px;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap;transition:background .15s ease,color .15s ease,border-color .15s ease;}',
      '.ps-opt-chip:hover{color:#E2E8F0;border-color:#3B4F6B;background:#131F35;}',
      '#ds-ps-data-toggle.active,#ds-ps-preview-toggle.active{background:#0F2942;border-color:#38BDF8;color:#7DD3FC;}',
      '#ds-ps-creative-btn{color:#C4B5FD;border-color:#3B2764;}',
      '#ds-ps-creative-btn:hover,#ds-ps-creative-btn.on{background:#3B0764;border-color:#A78BFA;color:#F5F3FF;}',
      '#ds-ps-clear{margin-left:auto;border-color:rgba(148,163,184,0.22);color:#94A3B8;}',
      '#ds-ps-clear:hover{color:#F87171;background:rgba(127,29,29,0.22);border-color:rgba(248,113,113,0.35);}',
      '#ds-ps-refs-bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;}',
      '#ds-ps-refs-bar:empty{display:none;}',
      '.ps-ref-chip{position:relative;display:inline-flex;align-items:center;gap:4px;background:#0F172A;border:1px solid #334155;border-radius:6px;padding:2px 6px 2px 2px;font-size:10px;color:#CBD5E1;max-width:150px;}',
      '.ps-ref-chip img{width:28px;height:20px;object-fit:cover;border-radius:4px;flex-shrink:0;}',
      '.ps-ref-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.ps-ref-chip button{background:none;border:none;color:#94A3B8;cursor:pointer;padding:0 2px;font-size:12px;line-height:1;}',
      '.ps-ref-chip button:hover{color:#F87171;}',
      '.ps-foot-btns{display:flex;gap:6px;align-items:stretch;}',
      '#ds-ps-copy{flex:1;background:linear-gradient(135deg,#0284C7,#1D4FBF);color:#FFFFFF;border:1px solid #38BDF8;border-radius:8px;padding:9px 12px;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;box-shadow:0 3px 12px rgba(2,132,199,0.25);}',
      '#ds-ps-copy:hover{filter:brightness(1.08);}',
      '#ds-ps-copy.is-secondary{flex:0 0 auto;background:#1E293B;border-color:#334155;color:#E2E8F0;box-shadow:none;padding:9px 14px;}',
      '#ds-ps-save-pin{flex:1;background:linear-gradient(135deg,#0284C7,#1D4FBF);color:#FFFFFF;border:1px solid #38BDF8;border-radius:8px;padding:9px 12px;font-size:12.5px;font-weight:700;cursor:pointer;display:none;align-items:center;justify-content:center;gap:5px;white-space:nowrap;}',
      '#ds-ps-save-pin:hover{filter:brightness(1.08);}',

      /* Shared Mini Thumbnail Primitives */
      '.ps-scn{width:100%;height:100%;position:relative;padding:8px;display:flex;align-items:center;justify-content:center;gap:5px;}',
      '.ps-bx{background:#17253D;border:1px solid #2D4366;border-radius:4px;}',
      '.ps-ln{height:4px;border-radius:2px;background:#475569;width:100%;}',
      '.ps-ln.sm{width:65%;background:#334155;}',
      '.ps-dot{width:14px;height:14px;border-radius:50%;background:#38BDF8;opacity:0.85;}',

      /* Layout Thumbnails */
      '.ps-anim-asym{justify-content:space-between;align-items:stretch;}',
      '.ps-asym-l{width:58%;display:flex;align-items:center;justify-content:center;border-color:#38BDF8;}',
      '.ps-asym-r{width:37%;display:flex;flex-direction:column;justify-content:center;gap:5px;}',
      '.ps-card:hover .ps-asym-l,.ps-card.selected .ps-asym-l{animation:dsPsSlideR 1.2s ease infinite alternate;}',
      '.ps-card:hover .ps-asym-r .ps-ln,.ps-card.selected .ps-asym-r .ps-ln{animation:dsPsPulseBar 1.2s ease infinite alternate;}',

      '.ps-anim-ba{gap:4px;align-items:stretch;}',
      '.ps-ba-l,.ps-ba-r{flex:1;display:flex;align-items:center;justify-content:center;font-size:8px;font-weight:700;letter-spacing:.04em;}',
      '.ps-ba-l{color:#94A3B8;} .ps-ba-r{color:#38BDF8;border-color:#38BDF8;}',
      '.ps-ba-arr{display:flex;align-items:center;font-size:11px;color:#38BDF8;}',
      '.ps-card:hover .ps-ba-l,.ps-card.selected .ps-ba-l{opacity:0.45;}',
      '.ps-card:hover .ps-ba-r,.ps-card.selected .ps-ba-r{animation:dsPsPop 1s ease infinite alternate;background:#1B3459;}',

      '.ps-anim-bento{display:grid;grid-template-columns:1.3fr 1fr 1fr;grid-template-rows:1fr 1fr;gap:4px;}',
      '.ps-anim-bento .b1{grid-row:span 2;border-color:#38BDF8;}',
      '.ps-anim-bento .b4{grid-column:span 2;}',
      '.ps-card:hover .ps-anim-bento .ps-bx,.ps-card.selected .ps-anim-bento .ps-bx{animation:dsPsPop 1.2s ease infinite alternate;}',
      '.ps-card:hover .ps-anim-bento .b2{animation-delay:.15s}.ps-card:hover .ps-anim-bento .b3{animation-delay:.3s}.ps-card:hover .ps-anim-bento .b4{animation-delay:.45s}',

      '.ps-anim-kpistrip{flex-direction:column;align-items:stretch;gap:4px;}',
      '.ks-top{flex:1.2;border-color:#38BDF8;}',
      '.ps-ks-bot{flex:1;display:grid;grid-template-columns:repeat(3,1fr);gap:4px;}',
      '.ps-card:hover .ps-ks-bot .ps-bx,.ps-card.selected .ps-ks-bot .ps-bx{animation:dsPsLift 1.1s ease infinite alternate;}',
      '.ps-card:hover .ps-ks-bot .k2{animation-delay:.15s}.ps-card:hover .ps-ks-bot .k3{animation-delay:.3s}',

      '.ps-anim-pillars{align-items:stretch;gap:5px;}',
      '.ps-anim-pillars .ps-bx{flex:1;}',
      '.ps-card:hover .ps-anim-pillars .ps-bx,.ps-card.selected .ps-anim-pillars .ps-bx{animation:dsPsLift 1.1s ease infinite alternate;border-color:#38BDF8;}',
      '.ps-card:hover .ps-anim-pillars .p2{animation-delay:.2s}.ps-card:hover .ps-anim-pillars .p3{animation-delay:.4s}',

      '.ps-anim-edit{flex-direction:column;align-items:stretch;gap:4px;}',
      '.ps-ed-line{height:2px;width:45%;background:#38BDF8;transition:width .4s ease;}',
      '.ps-ed-title{height:10px;width:72%;background:#E2E8F0;border-radius:2px;}',
      '.ps-ed-cols{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:5px;}',
      '.ps-card:hover .ps-ed-line,.ps-card.selected .ps-ed-line{width:100%;}',
      '.ps-card:hover .ps-ed-title,.ps-card.selected .ps-ed-title{animation:dsPsSlideR 1.1s ease infinite alternate;}',

      '.ps-anim-spotsplit{align-items:stretch;gap:5px;}',
      '.ss-l{flex:1.1;position:relative;overflow:hidden;}',
      '.ps-ss-ring{position:absolute;width:18px;height:18px;border:2px solid #38BDF8;border-radius:50%;left:14px;top:16px;}',
      '.ss-r{flex:1;padding:6px;display:flex;flex-direction:column;justify-content:center;gap:5px;border-color:#38BDF8;}',
      '.ps-card:hover .ps-ss-ring,.ps-card.selected .ps-ss-ring{animation:dsPsSpotMove 1.6s ease-in-out infinite alternate;}',
      '.ps-card:hover .ss-r,.ps-card.selected .ss-r{animation:dsPsPop 1.6s ease-in-out infinite alternate;}',

      '.ps-anim-hero{flex-direction:column;gap:5px;background:linear-gradient(135deg,#0F254A,#09101E);}',
      '.ps-hr-t{width:68%;height:11px;border-radius:3px;background:#F8FAFC;}',
      '.ps-hr-u{width:28%;height:3px;border-radius:2px;background:#38BDF8;transition:width .35s ease;}',
      '.ps-hr-s{width:46%;height:5px;border-radius:2px;background:#94A3B8;}',
      '.ps-card:hover .ps-hr-u,.ps-card.selected .ps-hr-u{width:64%;}',
      '.ps-card:hover .ps-hr-t,.ps-card.selected .ps-hr-t{animation:dsPsPop 1.2s ease infinite alternate;}',

      '.ps-anim-zigzag{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(3,1fr);gap:3px;}',
      '.ps-anim-zigzag .z1{grid-column:1;grid-row:1}.ps-anim-zigzag .z2{grid-column:2;grid-row:2;border-color:#38BDF8}.ps-anim-zigzag .z3{grid-column:1;grid-row:3}',
      '.ps-card:hover .ps-anim-zigzag .ps-bx,.ps-card.selected .ps-anim-zigzag .ps-bx{animation:dsPsStepGlow 1.5s infinite;}',
      '.ps-card:hover .ps-anim-zigzag .z2{animation-delay:.4s}.ps-card:hover .ps-anim-zigzag .z3{animation-delay:.8s}',

      /* Data Thumbnails */
      '.ps-anim-bar{align-items:flex-end;gap:7px;padding-bottom:10px;}',
      '.ps-bar{width:14px;border-radius:3px 3px 0 0;background:#334155;transform-origin:bottom;}',
      '.ps-bar.b1{height:24px}.ps-bar.b2{height:38px}.ps-bar.b3{height:48px;background:#38BDF8}.ps-bar.b4{height:30px}',
      '.ps-card:hover .ps-bar,.ps-card.selected .ps-bar{animation:dsPsBarGrow 1.3s ease infinite alternate;}',
      '.ps-card:hover .ps-bar.b2{animation-delay:.1s}.ps-card:hover .ps-bar.b3{animation-delay:.2s}.ps-card:hover .ps-bar.b4{animation-delay:.3s}',

      '.ps-svg-line,.ps-svg-donut,.ps-svg-arch,.ps-svg-cycle,.ps-svg-draw{width:100%;height:100%;padding:0;}',
      '.ps-l-grid{stroke:#1E293B;stroke-width:1;}',
      '.ps-l-path{fill:none;stroke:#38BDF8;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:0;}',
      '.ps-l-dot{fill:#FACC15;transform-box:fill-box;transform-origin:center;}',
      '.ps-card:hover .ps-l-path,.ps-card.selected .ps-l-path{animation:dsPsStrokeDraw 1.6s ease infinite;}',
      '.ps-card:hover .ps-l-dot,.ps-card.selected .ps-l-dot{animation:dsPsPop 1.6s ease infinite;}',

      '.ps-d-bg{fill:none;stroke:#1E293B;stroke-width:7;}',
      '.ps-d-fg{fill:none;stroke:#38BDF8;stroke-width:7;stroke-linecap:round;transform:rotate(-90deg);transform-origin:60px 32px;stroke-dasharray:100;stroke-dashoffset:28;}',
      '.ps-card:hover .ps-d-fg,.ps-card.selected .ps-d-fg{animation:dsPsDonutSweep 1.6s ease infinite;}',

      '.ps-anim-kpidash{gap:6px;align-items:stretch;}',
      '.kd1,.kd2{flex:1;padding:7px;display:flex;flex-direction:column;justify-content:center;gap:6px;}',
      '.ps-kd-num{height:12px;width:62%;border-radius:3px;background:#38BDF8;}',
      '.ps-kd-sub{height:5px;width:85%;border-radius:2px;background:#475569;}',
      '.ps-card:hover .ps-kd-num,.ps-card.selected .ps-kd-num{animation:dsPsPulseBar 1s ease infinite alternate;}',

      '.ps-anim-matrix{gap:4px;align-items:stretch;}',
      '.ps-mx-col{flex:1;background:#17253D;border:1px solid #2D4366;border-radius:4px;}',
      '.ps-mx-col.hi{border-color:#38BDF8;background:#1B3459;}',
      '.ps-card:hover .ps-mx-col.hi,.ps-card.selected .ps-mx-col.hi{animation:dsPsPop 1.1s ease infinite alternate;}',

      '.ps-anim-funnel{flex-direction:column;gap:3px;}',
      '.ps-fn{height:9px;border-radius:3px;background:#1E3A5F;}',
      '.ps-fn.f1{width:92%}.ps-fn.f2{width:70%}.ps-fn.f3{width:48%}.ps-fn.f4{width:28%;background:#38BDF8;}',
      '.ps-card:hover .ps-fn,.ps-card.selected .ps-fn{animation:dsPsStepGlow 1.4s infinite;}',
      '.ps-card:hover .ps-fn.f2{animation-delay:.2s}.ps-card:hover .ps-fn.f3{animation-delay:.4s}.ps-card:hover .ps-fn.f4{animation-delay:.6s}',

      '.ps-anim-quad{position:relative;}',
      '.ps-q-ax{position:absolute;left:16px;right:16px;top:50%;height:1px;background:#334155;}',
      '.ps-q-ay{position:absolute;top:10px;bottom:10px;left:50%;width:1px;background:#334155;}',
      '.ps-q-dot{position:absolute;width:8px;height:8px;border-radius:50%;background:#64748B;}',
      '.ps-q-dot.d1{left:28%;top:62%}.ps-q-dot.d2{left:36%;top:32%}.ps-q-dot.target{left:72%;top:24%;background:#38BDF8;box-shadow:0 0 0 3px rgba(56,189,248,.25);}',
      '.ps-card:hover .ps-q-dot.target,.ps-card.selected .ps-q-dot.target{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-water{align-items:flex-end;gap:7px;padding-bottom:10px;}',
      '.ps-w{width:15px;border-radius:2px;background:#334155;}',
      '.ps-w.w1{height:22px}.ps-w.w2{height:16px;margin-bottom:22px;background:#22C55E}.ps-w.w3{height:10px;margin-bottom:28px;background:#F59E0B}.ps-w.w4{height:38px;background:#38BDF8}',
      '.ps-card:hover .ps-w,.ps-card.selected .ps-w{animation:dsPsLift 1.2s ease infinite alternate;}',
      '.ps-card:hover .ps-w.w2{animation-delay:.15s}.ps-card:hover .ps-w.w3{animation-delay:.3s}.ps-card:hover .ps-w.w4{animation-delay:.45s}',

      /* Diagram Thumbnails */
      '.ps-ar-n{fill:#17253D;stroke:#334155;stroke-width:1.4;} .ps-ar-n.hi{stroke:#38BDF8;}',
      '.ps-ar-l{stroke:#475569;stroke-width:1.6;} .ps-ar-pkt{fill:#38BDF8;}',
      '.ps-card:hover .ps-ar-pkt,.ps-card.selected .ps-ar-pkt{animation:dsPsPacket 1.5s linear infinite;}',

      '.ps-anim-flow{gap:4px;}',
      '.ps-fl{width:22px;height:20px;border-radius:4px;background:#17253D;border:1px solid #334155;}',
      '.ps-fl-a{font-size:10px;color:#64748B;}',
      '.ps-card:hover .ps-fl,.ps-card.selected .ps-fl{animation:dsPsStepGlow 1.5s infinite;}',
      '.ps-card:hover .ps-fl.s2{animation-delay:.35s}.ps-card:hover .ps-fl.s3{animation-delay:.7s}',

      '.ps-anim-time{position:relative;}',
      '.ps-tm-track{position:absolute;left:18px;right:18px;top:50%;height:3px;background:#1E293B;transform:translateY(-50%);border-radius:2px;overflow:hidden;}',
      '.ps-tm-fill{height:100%;width:50%;background:#38BDF8;}',
      '.ps-tm-dots{position:relative;width:100%;display:flex;justify-content:space-around;padding:0 10px;}',
      '.ps-td{width:11px;height:11px;border-radius:50%;background:#0F172A;border:2px solid #38BDF8;}',
      '.ps-card:hover .ps-tm-fill,.ps-card.selected .ps-tm-fill{animation:dsPsWidthSweep 1.6s ease infinite;}',
      '.ps-card:hover .ps-td,.ps-card.selected .ps-td{animation:dsPsPop 1.6s ease infinite;}',

      '.ps-anim-toc-track{position:relative;}',
      '.ps-toc-rail{position:absolute;left:16px;right:16px;top:52%;height:4px;border-radius:999px;background:#1E293B;transform:translateY(-50%);overflow:hidden;}',
      '.ps-toc-fill{height:100%;width:22%;border-radius:999px;background:linear-gradient(90deg,#0284C7,#38BDF8,#34D399);}',
      '.ps-toc-nodes{position:relative;width:100%;display:flex;justify-content:space-between;padding:0 16px;z-index:1;}',
      '.ps-toc-nodes i{display:block;width:8px;height:8px;border-radius:50%;background:#0F172A;border:2px solid #475569;}',
      '.ps-toc-nodes i.n1{border-color:#38BDF8;}',
      '.ps-toc-runner{position:absolute;left:18px;top:52%;width:12px;height:12px;border-radius:3px;background:#38BDF8;border:2px solid #F8FAFC;box-shadow:0 0 10px rgba(56,189,248,0.8);transform:translate(-50%,-50%) rotate(45deg);z-index:2;}',
      '@keyframes dsPsTocFill{0%{width:12%;}50%{width:50%;}85%,100%{width:86%;}}',
      '@keyframes dsPsTocRun{0%{left:20px;}50%{left:50%;}85%,100%{left:calc(100% - 20px);}}',
      '@keyframes dsPsTocNode1{0%,28%{border-color:#38BDF8;background:#38BDF8;transform:scale(1.25);}35%,100%{border-color:#0284C7;background:#0F172A;transform:scale(1);}}',
      '@keyframes dsPsTocNode2{0%,32%{border-color:#475569;background:#0F172A;transform:scale(1);}42%,64%{border-color:#38BDF8;background:#38BDF8;transform:scale(1.25);}72%,100%{border-color:#0284C7;background:#0F172A;transform:scale(1);}}',
      '@keyframes dsPsTocNode3{0%,66%{border-color:#475569;background:#0F172A;transform:scale(1);}78%,100%{border-color:#34D399;background:#34D399;transform:scale(1.28);}}',
      '.ps-card:hover .ps-toc-fill,.ps-card.selected .ps-toc-fill{animation:dsPsTocFill 2.1s cubic-bezier(0.22,1,0.36,1) infinite alternate;}',
      '.ps-card:hover .ps-toc-runner,.ps-card.selected .ps-toc-runner{animation:dsPsTocRun 2.1s cubic-bezier(0.22,1,0.36,1) infinite alternate;}',
      '.ps-card:hover .ps-toc-nodes .n1,.ps-card.selected .ps-toc-nodes .n1{animation:dsPsTocNode1 2.1s ease infinite alternate;}',
      '.ps-card:hover .ps-toc-nodes .n2,.ps-card.selected .ps-toc-nodes .n2{animation:dsPsTocNode2 2.1s ease infinite alternate;}',
      '.ps-card:hover .ps-toc-nodes .n3,.ps-card.selected .ps-toc-nodes .n3{animation:dsPsTocNode3 2.1s ease infinite alternate;}',

      /* 2. Bento TOC */
      '.ps-anim-toc-bento{display:grid;grid-template-columns:1.3fr 1fr;grid-template-rows:1fr 1fr;gap:4px;padding:8px 10px;}',
      '.ps-tb{border-radius:4px;background:#17253D;border:1px solid #334155;padding:4px 5px;display:flex;align-items:center;justify-content:space-between;}',
      '.ps-tb.big{grid-row:span 2;flex-direction:column;align-items:flex-start;justify-content:space-between;border-color:#38BDF8;}',
      '.ps-tb i{font-style:normal;font-size:8px;font-weight:800;color:#38BDF8;font-family:ui-monospace,Consolas,monospace;}',
      '.ps-tb.big span{display:block;width:100%;height:4px;border-radius:2px;background:#475569;}',
      '@keyframes dsPsTocBento1{0%,30%{border-color:#38BDF8;background:#1B3459;transform:scale(1.03);}36%,100%{border-color:#334155;background:#17253D;transform:scale(1);}}',
      '@keyframes dsPsTocBento2{0%,30%{border-color:#334155;background:#17253D;transform:scale(1);}36%,64%{border-color:#38BDF8;background:#1B3459;transform:scale(1.04);}70%,100%{border-color:#334155;background:#17253D;transform:scale(1);}}',
      '@keyframes dsPsTocBento3{0%,64%{border-color:#334155;background:#17253D;transform:scale(1);}70%,100%{border-color:#34D399;background:#13382E;transform:scale(1.04);}}',
      '.ps-card:hover .ps-tb.big,.ps-card.selected .ps-tb.big{animation:dsPsTocBento1 2.2s ease infinite;}',
      '.ps-card:hover .ps-tb.sm.a,.ps-card.selected .ps-tb.sm.a{animation:dsPsTocBento2 2.2s ease infinite;}',
      '.ps-card:hover .ps-tb.sm.b,.ps-card.selected .ps-tb.sm.b{animation:dsPsTocBento3 2.2s ease infinite;}',

      /* 3. Editorial Index */
      '.ps-anim-toc-ed{flex-direction:column;gap:5px;padding:9px 14px;}',
      '.ps-te-row{width:100%;display:flex;align-items:center;gap:6px;padding-bottom:3px;border-bottom:1px solid #1E293B;}',
      '.ps-te-row b{font-size:9px;color:#64748B;font-family:ui-monospace,Consolas,monospace;}',
      '.ps-te-row.hi b{color:#38BDF8;}',
      '.ps-te-row span{flex:1;height:4px;border-radius:2px;background:#334155;}',
      '.ps-te-row.hi span{background:#38BDF8;}',
      '@keyframes dsPsTocEd1{0%,30%{transform:translateX(4px);border-bottom-color:#38BDF8;opacity:1;}38%,100%{transform:translateX(0);border-bottom-color:#1E293B;opacity:.45;}}',
      '@keyframes dsPsTocEd2{0%,32%{transform:translateX(0);border-bottom-color:#1E293B;opacity:.45;}38%,64%{transform:translateX(4px);border-bottom-color:#38BDF8;opacity:1;}72%,100%{transform:translateX(0);border-bottom-color:#1E293B;opacity:.45;}}',
      '@keyframes dsPsTocEd3{0%,66%{transform:translateX(0);border-bottom-color:#1E293B;opacity:.45;}72%,100%{transform:translateX(4px);border-bottom-color:#34D399;opacity:1;}}',
      '.ps-card:hover .ps-te-row:nth-child(1),.ps-card.selected .ps-te-row:nth-child(1){animation:dsPsTocEd1 2.2s ease infinite;}',
      '.ps-card:hover .ps-te-row:nth-child(2),.ps-card.selected .ps-te-row:nth-child(2){animation:dsPsTocEd2 2.2s ease infinite;}',
      '.ps-card:hover .ps-te-row:nth-child(3),.ps-card.selected .ps-te-row:nth-child(3){animation:dsPsTocEd3 2.2s ease infinite;}',

      /* 4. Route Map */
      '.ps-anim-toc-route .ps-tr-line{fill:none;stroke:#38BDF8;stroke-width:2.4;stroke-dasharray:1;stroke-dashoffset:0;}',
      '.ps-anim-toc-route .ps-tr-sub{fill:none;stroke:#34D399;stroke-width:2;stroke-dasharray:4 4;stroke-dashoffset:28;}',
      '.ps-tr-nd{fill:#0F172A;stroke:#38BDF8;stroke-width:2;transform-box:fill-box;transform-origin:center;}',
      '.ps-tr-nd.on{fill:#38BDF8;} .ps-tr-nd.hi{stroke:#34D399;fill:#34D399;}',
      '@keyframes dsPsTocRouteNd{0%,100%{transform:scale(1);}50%{transform:scale(1.38);}}',
      '.ps-card:hover .ps-tr-line,.ps-card.selected .ps-tr-line{animation:dsPsStrokeDraw 1.8s ease infinite;}',
      '.ps-card:hover .ps-tr-sub,.ps-card.selected .ps-tr-sub{animation:dsPsFlowDash 1.4s linear infinite;}',
      '.ps-card:hover .ps-tr-nd,.ps-card.selected .ps-tr-nd{animation:dsPsTocRouteNd 1.8s ease infinite;}',

      /* 5. Orbital Hub */
      '.ps-anim-toc-orb{position:relative;}',
      '.ps-to-ring{width:46px;height:46px;border-radius:50%;border:1.5px dashed #38BDF8;opacity:.72;}',
      '.ps-to-orbit{position:absolute;width:46px;height:46px;}',
      '.ps-to-core{position:absolute;width:14px;height:14px;border-radius:50%;background:#1D4FBF;border:2px solid #38BDF8;}',
      '.ps-to-sat{position:absolute;display:block;width:7px;height:7px;border-radius:50%;background:#34D399;box-shadow:0 0 8px rgba(52,211,153,.9);}',
      '.ps-to-sat.a{top:-3px;left:50%;transform:translateX(-50%);}',
      '.ps-to-sat.b{bottom:4px;left:2px;background:#38BDF8;box-shadow:0 0 8px rgba(56,189,248,.9);}',
      '.ps-to-sat.c{bottom:4px;right:2px;background:#FBBF24;box-shadow:0 0 8px rgba(251,191,36,.9);}',
      '@keyframes dsPsTocCore{0%,100%{transform:scale(1);box-shadow:0 0 4px rgba(56,189,248,.4);}50%{transform:scale(1.18);box-shadow:0 0 12px rgba(56,189,248,.9);}}',
      '.ps-card:hover .ps-to-orbit,.ps-card.selected .ps-to-orbit{animation:dsPsSpin 3.4s linear infinite;}',
      '.ps-card:hover .ps-to-ring,.ps-card.selected .ps-to-ring{animation:dsPsSpin 5s linear infinite reverse;}',
      '.ps-card:hover .ps-to-core,.ps-card.selected .ps-to-core{animation:dsPsTocCore 1.5s ease infinite;}',

      /* 6. Section Focus Divider */
      '.ps-anim-toc-focus{flex-direction:column;gap:5px;padding:9px 16px;}',
      '.ps-tf-item{width:100%;height:10px;border-radius:4px;background:#17253D;border:1px solid #334155;opacity:.32;}',
      '.ps-tf-item.on{background:#1D4FBF;border-color:#38BDF8;opacity:1;transform:scale(1.04);box-shadow:0 0 8px rgba(56,189,248,.45);}',
      '@keyframes dsPsTocFocus1{0%,30%{opacity:1;transform:scale(1.06);background:#1D4FBF;border-color:#38BDF8;box-shadow:0 0 10px rgba(56,189,248,.6);}36%,100%{opacity:.28;transform:scale(.98);background:#17253D;border-color:#334155;box-shadow:none;}}',
      '@keyframes dsPsTocFocus2{0%,30%{opacity:.28;transform:scale(.98);background:#17253D;border-color:#334155;box-shadow:none;}36%,64%{opacity:1;transform:scale(1.06);background:#1D4FBF;border-color:#38BDF8;box-shadow:0 0 10px rgba(56,189,248,.6);}70%,100%{opacity:.28;transform:scale(.98);background:#17253D;border-color:#334155;box-shadow:none;}}',
      '@keyframes dsPsTocFocus3{0%,64%{opacity:.28;transform:scale(.98);background:#17253D;border-color:#334155;box-shadow:none;}70%,100%{opacity:1;transform:scale(1.06);background:#13382E;border-color:#34D399;box-shadow:0 0 10px rgba(52,211,153,.6);}}',
      '.ps-card:hover .ps-tf-item.f1,.ps-card.selected .ps-tf-item.f1{animation:dsPsTocFocus1 2.2s ease infinite;}',
      '.ps-card:hover .ps-tf-item.f2,.ps-card.selected .ps-tf-item.f2{animation:dsPsTocFocus2 2.2s ease infinite;}',
      '.ps-card:hover .ps-tf-item.f3,.ps-card.selected .ps-tf-item.f3{animation:dsPsTocFocus3 2.2s ease infinite;}',

      /* 7. Floating Glass Dock */
      '.ps-anim-toc-dock{align-items:flex-end;padding-bottom:11px;}',
      '.ps-tdk-bar{position:relative;display:flex;align-items:center;gap:6px;padding:5px 8px;border-radius:999px;background:rgba(15,23,42,.9);border:1px solid #38BDF8;box-shadow:0 4px 12px rgba(0,0,0,.35);}',
      '.ps-tdk-pill{position:absolute;left:7px;top:3px;bottom:3px;width:18px;border-radius:999px;background:rgba(56,189,248,.35);border:1px solid #38BDF8;box-shadow:0 0 8px rgba(56,189,248,.6);}',
      '.ps-tdk-bar i{position:relative;z-index:1;display:block;width:14px;height:5px;border-radius:999px;background:#64748B;}',
      '@keyframes dsPsTocDockSlide{0%,18%{left:6px;}35%,55%{left:26px;}72%,100%{left:66px;}}',
      '.ps-card:hover .ps-tdk-pill,.ps-card.selected .ps-tdk-pill{animation:dsPsTocDockSlide 2.2s cubic-bezier(0.22,1,0.36,1) infinite alternate;}',

      /* 8. Breadcrumb Stepper */
      '.ps-anim-toc-crumb{gap:4px;padding:0 12px;}',
      '.ps-tcr{height:10px;flex:1;border-radius:999px;background:#1E293B;border:1px solid #334155;}',
      '.ps-tcr.done{background:#0F2942;border-color:#0284C7;}',
      '.ps-tcr.now{background:#1D4FBF;border-color:#38BDF8;flex:1.4;}',
      '.ps-anim-toc-crumb b{font-size:11px;color:#64748B;}',
      '@keyframes dsPsTocCrumb1{0%,28%{background:#1D4FBF;border-color:#38BDF8;box-shadow:0 0 8px rgba(56,189,248,.6);}35%,100%{background:#0F2942;border-color:#0284C7;box-shadow:none;}}',
      '@keyframes dsPsTocCrumb2{0%,32%{background:#1E293B;border-color:#334155;box-shadow:none;}38%,66%{background:#1D4FBF;border-color:#38BDF8;box-shadow:0 0 8px rgba(56,189,248,.6);}72%,100%{background:#0F2942;border-color:#0284C7;box-shadow:none;}}',
      '@keyframes dsPsTocCrumb3{0%,68%{background:#1E293B;border-color:#334155;box-shadow:none;}74%,100%{background:#13382E;border-color:#34D399;box-shadow:0 0 8px rgba(52,211,153,.6);}}',
      '.ps-card:hover .ps-tcr.c1,.ps-card.selected .ps-tcr.c1{animation:dsPsTocCrumb1 2.1s ease infinite;}',
      '.ps-card:hover .ps-tcr.c2,.ps-card.selected .ps-tcr.c2{animation:dsPsTocCrumb2 2.1s ease infinite;}',
      '.ps-card:hover .ps-tcr.c3,.ps-card.selected .ps-tcr.c3{animation:dsPsTocCrumb3 2.1s ease infinite;}',

      /* 9. Summary Grid */
      '.ps-anim-toc-grid{display:grid;grid-template-columns:1fr 1fr;gap:5px;padding:8px 12px;}',
      '.ps-tg-card{border-radius:4px;background:#17253D;border:1px solid #334155;padding:4px;display:flex;align-items:flex-end;}',
      '.ps-tg-card.hi{border-color:#38BDF8;background:#0F2942;}',
      '.ps-tg-card .m{display:block;width:65%;height:4px;border-radius:2px;background:#475569;}',
      '.ps-tg-card.hi .m{background:#38BDF8;width:85%;}',
      '@keyframes dsPsTocGridStep{0%,100%{transform:scale(1);border-color:#334155;background:#17253D;box-shadow:none;}25%{transform:scale(1.08);border-color:#38BDF8;background:#1B3459;box-shadow:0 0 8px rgba(56,189,248,.55);}50%{transform:scale(1);border-color:#334155;background:#17253D;box-shadow:none;}}',
      '.ps-card:hover .ps-tg-card.g1,.ps-card.selected .ps-tg-card.g1{animation:dsPsTocGridStep 2.4s ease 0s infinite;}',
      '.ps-card:hover .ps-tg-card.g2,.ps-card.selected .ps-tg-card.g2{animation:dsPsTocGridStep 2.4s ease .6s infinite;}',
      '.ps-card:hover .ps-tg-card.g3,.ps-card.selected .ps-tg-card.g3{animation:dsPsTocGridStep 2.4s ease 1.2s infinite;}',
      '.ps-card:hover .ps-tg-card.g4,.ps-card.selected .ps-tg-card.g4{animation:dsPsTocGridStep 2.4s ease 1.8s infinite;}',

      /* 10. Accordion Agenda */
      '.ps-anim-toc-acc{gap:6px;padding:8px 10px;}',
      '.ps-ta-list{width:42%;display:flex;flex-direction:column;gap:4px;}',
      '.ps-ta-list i{display:block;height:10px;border-radius:3px;background:#1E293B;border:1px solid #334155;}',
      '.ps-ta-list i.on{background:#1D4FBF;border-color:#38BDF8;}',
      '.ps-ta-detail{flex:1;height:42px;border-radius:4px;background:#17253D;border:1px solid #38BDF8;padding:6px;display:flex;flex-direction:column;gap:5px;justify-content:center;}',
      '.ps-ta-detail span{display:block;height:4px;width:90%;border-radius:2px;background:#38BDF8;}',
      '.ps-ta-detail span.s{width:62%;background:#64748B;}',
      '@keyframes dsPsTocAccDetail{0%,100%{transform:translateX(0);opacity:1;border-color:#38BDF8;}48%{transform:translateX(5px);opacity:.45;}55%{transform:translateX(0);opacity:1;border-color:#34D399;}}',
      '.ps-card:hover .ps-ta-list .a1,.ps-card.selected .ps-ta-list .a1{animation:dsPsTocFocus1 2.2s ease infinite;}',
      '.ps-card:hover .ps-ta-list .a2,.ps-card.selected .ps-ta-list .a2{animation:dsPsTocFocus2 2.2s ease infinite;}',
      '.ps-card:hover .ps-ta-list .a3,.ps-card.selected .ps-ta-list .a3{animation:dsPsTocFocus3 2.2s ease infinite;}',
      '.ps-card:hover .ps-ta-detail,.ps-card.selected .ps-ta-detail{animation:dsPsTocAccDetail 2.2s ease infinite;}',

      '.ps-cy-ring{fill:none;stroke:#38BDF8;stroke-width:2.8;} .ps-cy-dot{fill:#FACC15;}',
      '.ps-card:hover .ps-cy-rot,.ps-card.selected .ps-cy-rot{animation:dsPsSpin 2.4s linear infinite;}',

      '.ps-anim-stack{flex-direction:column;gap:4px;}',
      '.ps-st{width:76%;height:11px;border-radius:3px;background:#17253D;border:1px solid #334155;}',
      '.ps-st.l1{border-color:#38BDF8;}',
      '.ps-card:hover .ps-st,.ps-card.selected .ps-st{animation:dsPsLift 1.2s ease infinite alternate;}',
      '.ps-card:hover .ps-st.l2{animation-delay:.2s}.ps-card:hover .ps-st.l3{animation-delay:.4s}',

      '.ps-anim-code{flex-direction:column;align-items:flex-start;justify-content:center;gap:5px;padding:10px 14px;position:relative;}',
      '.ps-cd-bar{position:absolute;left:8px;right:8px;top:22px;height:11px;background:rgba(56,189,248,0.22);border-left:2px solid #38BDF8;border-radius:2px;}',
      '.ps-cd-ln{height:4px;border-radius:2px;background:#475569;width:85%;position:relative;z-index:1;}',
      '.ps-cd-ln:nth-child(3){width:62%}.ps-cd-ln:nth-child(4){width:74%}',
      '.ps-card:hover .ps-cd-bar,.ps-card.selected .ps-cd-bar{animation:dsPsCodeScan 1.8s ease-in-out infinite alternate;}',

      '.ps-anim-callout{position:relative;}',
      '.ps-co-img{width:82%;height:46px;}',
      '.ps-co-pin{position:absolute;width:14px;height:14px;border-radius:50%;background:#38BDF8;color:#0F172A;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center;}',
      '.ps-co-pin.p1{left:28%;top:24%}.ps-co-pin.p2{right:26%;bottom:20%;background:#FACC15;}',
      '.ps-card:hover .ps-co-pin,.ps-card.selected .ps-co-pin{animation:dsPsPop 1s ease infinite alternate;}',
      '.ps-card:hover .ps-co-pin.p2{animation-delay:.35s}',

      /* Motion Thumbnails */
      '.ps-anim-reveal{gap:5px;}',
      '.ps-anim-reveal .ps-bx{width:26px;height:34px;}',
      '.ps-card:hover .ps-anim-reveal .ps-bx,.ps-card.selected .ps-anim-reveal .ps-bx{animation:dsPsFadeUp 1.5s ease infinite;}',
      '.ps-card:hover .ps-anim-reveal .rv2{animation-delay:.25s}.ps-card:hover .ps-anim-reveal .rv3{animation-delay:.5s}',

      '.ps-anim-dim{gap:8px;}',
      '.ps-anim-dim .ps-bx{width:38px;height:36px;}',
      '.ps-anim-dim .dm1{opacity:0.4;}.ps-anim-dim .dm2{border-color:#38BDF8;background:#1B3459;}',
      '.ps-card:hover .ps-anim-dim .dm1,.ps-card.selected .ps-anim-dim .dm1{animation:dsPsDimSwap 1.6s ease infinite alternate;}',
      '.ps-card:hover .ps-anim-dim .dm2,.ps-card.selected .ps-anim-dim .dm2{animation:dsPsPop 1.6s ease infinite alternate;}',

      '.ps-anim-ring{gap:5px;}',
      '.ps-anim-ring .ps-bx{width:26px;height:34px;}',
      '.ps-card:hover .ps-anim-ring .ps-bx,.ps-card.selected .ps-anim-ring .ps-bx{animation:dsPsStepGlow 1.6s infinite;}',
      '.ps-card:hover .ps-anim-ring .rg2{animation-delay:.5s}.ps-card:hover .ps-anim-ring .rg3{animation-delay:1s}',

      '.ps-anim-swap{position:relative;}',
      '.ps-anim-swap .sw{position:absolute;width:64px;height:36px;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;color:#38BDF8;border-color:#38BDF8;}',
      '.ps-anim-swap .sw2{opacity:0;color:#FACC15;border-color:#FACC15;}',
      '.ps-card:hover .ps-anim-swap .sw1,.ps-card.selected .ps-anim-swap .sw1{animation:dsPsSwapA 1.8s infinite;}',
      '.ps-card:hover .ps-anim-swap .sw2,.ps-card.selected .ps-anim-swap .sw2{animation:dsPsSwapB 1.8s infinite;}',

      '.ps-anim-count{flex-direction:column;gap:6px;}',
      '.ps-cnt-bar{width:76%;height:8px;border-radius:999px;background:#1E293B;overflow:hidden;}',
      '.ps-cnt-fill{height:100%;width:72%;background:#38BDF8;}',
      '.ps-cnt-val{font-size:12px;font-weight:800;font-family:ui-monospace,Consolas,monospace;color:#38BDF8;}',
      '.ps-card:hover .ps-cnt-fill,.ps-card.selected .ps-cnt-fill{animation:dsPsWidthSweep 1.5s ease infinite;}',
      '.ps-card:hover .ps-cnt-val,.ps-card.selected .ps-cnt-val{animation:dsPsPop 1.5s ease infinite;}',

      '.ps-dr-bg{fill:none;stroke:#1E293B;stroke-width:3;stroke-linecap:round;}',
      '.ps-dr-fg{fill:none;stroke:#38BDF8;stroke-width:3;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:0;}',
      '.ps-dr-tip{fill:#FACC15;transform-box:fill-box;transform-origin:center;}',
      '.ps-card:hover .ps-dr-fg,.ps-card.selected .ps-dr-fg{animation:dsPsStrokeDraw 1.6s ease infinite;}',
      '.ps-card:hover .ps-dr-tip,.ps-card.selected .ps-dr-tip{animation:dsPsPop 1.6s ease infinite;}',

      '.ps-anim-spotmask{background:#17253D;position:relative;overflow:hidden;}',
      '.ps-sm-dark{position:absolute;inset:0;background:rgba(5,9,18,0.72);}',
      '.ps-sm-hole{position:relative;width:28px;height:28px;border-radius:50%;border:2px solid #38BDF8;background:rgba(56,189,248,0.22);box-shadow:0 0 0 8px rgba(56,189,248,0.08);}',
      '.ps-card:hover .ps-sm-hole,.ps-card.selected .ps-sm-hole{animation:dsPsSpotMove 1.6s ease-in-out infinite alternate;}',

      '.ps-anim-stagger{flex-direction:column;align-items:stretch;gap:4px;padding:10px 18px;}',
      '.ps-sg{height:7px;border-radius:3px;background:#38BDF8;opacity:.85;}',
      '.ps-sg.g2{width:88%}.ps-sg.g3{width:76%}.ps-sg.g4{width:64%}',
      '.ps-card:hover .ps-sg,.ps-card.selected .ps-sg{animation:dsPsSlideR 1.3s ease infinite alternate;}',
      '.ps-card:hover .ps-sg.g2{animation-delay:.12s}.ps-card:hover .ps-sg.g3{animation-delay:.24s}.ps-card:hover .ps-sg.g4{animation-delay:.36s}',

      /* Visual Thumbnails */
      '.ps-anim-quote{flex-direction:column;align-items:flex-start;padding:10px 16px;gap:4px;}',
      '.ps-qt-mark{font-size:20px;line-height:.8;font-weight:800;color:#38BDF8;}',
      '.ps-qt-ln1{height:5px;width:85%;border-radius:2px;background:#E2E8F0;}.ps-qt-ln2{height:5px;width:60%;border-radius:2px;background:#94A3B8;}',
      '.ps-card:hover .ps-qt-mark,.ps-card.selected .ps-qt-mark{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-banner{padding:12px;}',
      '.ps-bn-box{width:100%;height:30px;background:#17253D;border-radius:5px;display:flex;align-items:center;gap:8px;padding:0 8px;border:1px solid #334155;}',
      '.ps-bn-bar{width:4px;height:18px;border-radius:2px;background:#38BDF8;}.ps-bn-txt{height:5px;flex:1;border-radius:2px;background:#CBD5E1;}',
      '.ps-card:hover .ps-bn-box,.ps-card.selected .ps-bn-box{animation:dsPsSlideR 1.2s ease infinite alternate;border-color:#38BDF8;}',

      '.ps-anim-device{padding:9px 18px;}',
      '.ps-dv-frame{width:100%;height:100%;border:2px solid #475569;border-radius:6px;background:#111C33;position:relative;overflow:hidden;padding:4px;}',
      '.ps-dv-top{display:flex;gap:3px;}.ps-dv-top span{width:4px;height:4px;border-radius:50%;background:#64748B;}',
      '.ps-dv-gloss{position:absolute;inset:0;background:linear-gradient(120deg,transparent 25%,rgba(56,189,248,0.22) 50%,transparent 75%);transform:translateX(-100%);}',
      '.ps-card:hover .ps-dv-gloss,.ps-card.selected .ps-dv-gloss{animation:dsPsGloss 1.4s ease infinite;}',

      '.ps-anim-pros{gap:8px;}',
      '.ps-anim-pros .ps-bx{width:34px;height:34px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;}',
      '.pr-ok{color:#4ADE80;border-color:#22C55E;}.pr-no{color:#FBBF24;border-color:#F59E0B;}',
      '.ps-card:hover .pr-ok,.ps-card.selected .pr-ok{animation:dsPsPop 1s ease infinite alternate;}',
      '.ps-card:hover .pr-no,.ps-card.selected .pr-no{animation:dsPsPop 1s ease .45s infinite alternate;}',

      '.ps-anim-icons{gap:8px;}',
      '.ps-ic{width:24px;height:24px;border-radius:6px;background:#17253D;border:1px solid #334155;display:flex;align-items:center;justify-content:center;}',
      '.ps-ic svg{width:14px;height:14px;fill:none;stroke:#38BDF8;stroke-width:1.8;}',
      '.ps-card:hover .ps-ic,.ps-card.selected .ps-ic{animation:dsPsPop 1.2s ease infinite alternate;border-color:#38BDF8;}',
      '.ps-card:hover .ps-ic:nth-child(2){animation-delay:.18s}.ps-card:hover .ps-ic:nth-child(3){animation-delay:.36s}',

      /* Polish Thumbnails */
      '.ps-anim-cut{gap:8px;}',
      '.ps-ct-lines{width:44%;display:flex;flex-direction:column;gap:4px;}',
      '.ps-ct-lines div{height:3px;background:#475569;border-radius:2px;}',
      '.ps-ct-cards{width:44%;display:flex;gap:4px;height:34px;}',
      '.ps-ct-cards .ps-bx{flex:1;border-color:#38BDF8;}',
      '.ps-card:hover .ps-ct-lines,.ps-card.selected .ps-ct-lines{opacity:.35;transform:scale(.92);transition:all .3s ease;}',
      '.ps-card:hover .ps-ct-cards .ps-bx,.ps-card.selected .ps-ct-cards .ps-bx{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-safe{position:relative;}',
      '.ps-sf-frame{position:absolute;inset:8px 14px;border:1px dashed #38BDF8;border-radius:4px;}',
      '.ps-sf-box{width:48px;height:28px;border-radius:4px;background:#1E3A5F;border:1px solid #EF4444;transform:translateX(14px);}',
      '.ps-card:hover .ps-sf-box,.ps-card.selected .ps-sf-box{animation:dsPsSnapSafe 1.4s ease infinite alternate;}',

      '.ps-anim-head{flex-direction:column;gap:6px;padding:12px 16px;align-items:flex-start;}',
      '.ps-hd-txt{height:7px;width:90%;border-radius:3px;background:#94A3B8;}',
      '.ps-hd-em{height:8px;width:48%;border-radius:3px;background:#38BDF8;}',
      '.ps-card:hover .ps-hd-em,.ps-card.selected .ps-hd-em{animation:dsPsPop 1s ease infinite alternate;box-shadow:0 0 10px rgba(56,189,248,0.4);}',

      '.ps-anim-hier{gap:6px;align-items:center;}',
      '.ps-hi-big{width:42px;height:38px;border-radius:5px;background:#38BDF8;opacity:.85;}',
      '.ps-hi-sm1,.ps-hi-sm2{width:18px;height:18px;border-radius:4px;background:#334155;}',
      '.ps-card:hover .ps-hi-big,.ps-card.selected .ps-hi-big{animation:dsPsPop 1.1s ease infinite alternate;}',

      '.ps-anim-notes{position:relative;overflow:hidden;}',
      '.ps-nt-top{width:76%;height:32px;border-radius:4px;background:#17253D;margin-bottom:10px;}',
      '.ps-nt-sheet{position:absolute;left:14px;right:14px;bottom:4px;height:24px;background:#1E293B;border:1px solid #38BDF8;border-radius:4px 4px 0 0;padding:4px 6px;display:flex;flex-direction:column;gap:3px;transform:translateY(8px);}',
      '.ps-card:hover .ps-nt-sheet,.ps-card.selected .ps-nt-sheet{animation:dsPsSheetUp 1.3s ease infinite alternate;}',

      /* Intent & Expanded Catalog Thumbnails */
      '.ps-anim-smartchart{gap:8px;}',
      '.ps-sc-bar{display:flex;align-items:flex-end;gap:2px;height:26px;}',
      '.ps-sc-bar i{display:block;width:6px;border-radius:2px 2px 0 0;background:#38BDF8;transform-origin:bottom;}',
      '.ps-sc-bar .a{height:12px}.ps-sc-bar .b{height:24px}.ps-sc-bar .c{height:18px;opacity:.75}',
      '.ps-sc-line{width:34px;height:26px;fill:none;stroke:#FACC15;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round;}',
      '.ps-sc-ring{width:22px;height:22px;border-radius:50%;border:4px solid #1E3A5F;border-top-color:#38BDF8;border-right-color:#38BDF8;}',
      '.ps-card:hover .ps-sc-bar i,.ps-card.selected .ps-sc-bar i{animation:dsPsBarGrow 1.1s ease infinite alternate;}',
      '.ps-card:hover .ps-sc-bar .b,.ps-card.selected .ps-sc-bar .b{animation-delay:.18s}',
      '.ps-card:hover .ps-sc-ring,.ps-card.selected .ps-sc-ring{animation:dsPsSpin 2s linear infinite;}',

      '.ps-svg-smartdiag{width:100%;height:100%;padding:0;}',
      '.ps-sd-n{fill:#17253D;stroke:#334155;stroke-width:1.4;}.ps-sd-n.hi{stroke:#38BDF8;fill:#1B3459;}',
      '.ps-sd-p{fill:none;stroke:#38BDF8;stroke-width:1.6;stroke-dasharray:1;stroke-dashoffset:0;}',
      '.ps-card:hover .ps-sd-p,.ps-card.selected .ps-sd-p{animation:dsPsStrokeDraw 1.5s ease infinite;}',

      '.ps-anim-widget{flex-direction:column;align-items:stretch;gap:4px;}',
      '.ps-wg-tabs{display:flex;gap:4px;}',
      '.ps-wg-tabs i{display:block;height:6px;width:22px;border-radius:3px;background:#334155;}',
      '.ps-wg-tabs i.on{background:#38BDF8;width:30px;}',
      '.ps-wg-body{flex:1;display:flex;align-items:center;padding:0 10px;}',
      '.ps-wg-knb{width:14px;height:14px;border-radius:50%;background:#38BDF8;box-shadow:0 0 0 3px rgba(56,189,248,.22);}',
      '.ps-card:hover .ps-wg-knb,.ps-card.selected .ps-wg-knb{animation:dsPsPacket 1.4s ease-in-out infinite alternate;}',

      '.ps-anim-split{gap:6px;}',
      '.ps-anim-split .ps-bx{width:34px;height:36px;}',
      '.ps-sp-arr{color:#38BDF8;font-size:12px;font-weight:700;}',
      '.ps-card:hover .ps-anim-split .sp1,.ps-card.selected .ps-anim-split .sp1{animation:dsPsSlideR 1.1s ease infinite alternate;}',
      '.ps-card:hover .ps-anim-split .sp2,.ps-card.selected .ps-anim-split .sp2{animation:dsPsPop 1.1s ease infinite alternate;border-color:#38BDF8;}',

      '.ps-anim-source{flex-direction:column;align-items:stretch;gap:5px;}',
      '.sr-main{flex:1;}',
      '.ps-sr-foot{height:6px;width:72%;border-radius:3px;background:#38BDF8;opacity:.7;}',
      '.ps-card:hover .ps-sr-foot,.ps-card.selected .ps-sr-foot{animation:dsPsPulseBar 1.1s ease infinite alternate;opacity:1;}',

      '.ps-anim-divider{flex-direction:column;gap:5px;background:linear-gradient(135deg,#0F254A,#09101E);}',
      '.ps-dv-num{font-size:20px;font-weight:800;color:#38BDF8;line-height:1;}',
      '.ps-dv-bar{width:36%;height:3px;border-radius:2px;background:#F8FAFC;transition:width .3s ease;}',
      '.ps-card:hover .ps-dv-bar,.ps-card.selected .ps-dv-bar{width:68%;}',

      '.ps-svg-radar,.ps-svg-semi,.ps-svg-sankey,.ps-svg-tree{width:100%;height:100%;padding:0;}',
      '.ps-rd-bg{fill:none;stroke:#334155;stroke-width:1.4;}',
      '.ps-rd-fg{fill:rgba(56,189,248,0.28);stroke:#38BDF8;stroke-width:2;transform-origin:60px 32px;}',
      '.ps-card:hover .ps-rd-fg,.ps-card.selected .ps-rd-fg{animation:dsPsPop 1.3s ease infinite alternate;}',

      '.ps-anim-scatter{position:relative;}',
      '.ps-sc-b{position:absolute;border-radius:50%;background:#38BDF8;opacity:.8;}',
      '.sb1{width:10px;height:10px;left:22%;top:58%}.sb2{width:16px;height:16px;left:42%;top:36%;opacity:.55}.sb3{width:14px;height:14px;left:64%;top:20%;background:#FACC15}.sb4{width:8px;height:8px;left:76%;top:54%}',
      '.ps-card:hover .ps-sc-b,.ps-card.selected .ps-sc-b{animation:dsPsPop 1.2s ease infinite alternate;}',
      '.ps-card:hover .sb3,.ps-card.selected .sb3{animation-delay:.25s}',

      '.ps-anim-heatmap{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:12px 18px;}',
      '.ps-anim-heatmap i{display:block;height:16px;border-radius:3px;background:#1E3A5F;}',
      '.ps-anim-heatmap .h1{opacity:.35}.ps-anim-heatmap .h2{opacity:.6}.ps-anim-heatmap .h3{background:#0284C7}.ps-anim-heatmap .h4{background:#38BDF8}',
      '.ps-card:hover .ps-anim-heatmap .h4,.ps-card.selected .ps-anim-heatmap .h4{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-stacked{align-items:flex-end;gap:10px;padding-bottom:10px;}',
      '.ps-skb{width:18px;display:flex;flex-direction:column;gap:1px;}',
      '.ps-skb span{display:block;border-radius:2px;}',
      '.ps-skb .t{height:12px;background:#38BDF8}.ps-skb .b{height:16px;background:#334155}',
      '.ps-skb.hi .t{height:18px}.ps-skb.hi .b{height:22px;background:#1D4FBF}',
      '.ps-card:hover .ps-skb,.ps-card.selected .ps-skb{animation:dsPsBarGrow 1.2s ease infinite alternate;transform-origin:bottom;}',

      '.ps-sm-arc{fill:none;stroke:#334155;stroke-width:7;stroke-linecap:round;}',
      '.ps-sm-ndl{stroke:#FACC15;stroke-width:2.6;stroke-linecap:round;transform-origin:60px 50px;}',
      '.ps-card:hover .ps-sm-ndl,.ps-card.selected .ps-sm-ndl{animation:dsPsNeedle 1.4s ease infinite alternate;}',

      '.ps-sk-1,.ps-sk-2,.ps-sk-3{fill:none;stroke:#38BDF8;stroke-linecap:round;opacity:.8;}',
      '.ps-sk-1{stroke-width:6;}.ps-sk-2{stroke-width:3;stroke:#FACC15;}.ps-sk-3{stroke-width:4;opacity:.55;}',
      '.ps-card:hover .ps-sk-1,.ps-card.selected .ps-sk-1{animation:dsPsSankeyPulse 1.5s ease-in-out infinite;}',
      '.ps-card:hover .ps-sk-2,.ps-card.selected .ps-sk-2{animation:dsPsOpacityPulse 1.3s ease-in-out .25s infinite alternate;}',
      '.ps-card:hover .ps-sk-3,.ps-card.selected .ps-sk-3{animation:dsPsOpacityPulse 1.3s ease-in-out .5s infinite alternate;}',

      '.ps-anim-gantt{flex-direction:column;align-items:flex-start;justify-content:center;gap:6px;padding:10px 14px;}',
      '.ps-gt{height:8px;border-radius:4px;background:#38BDF8;}',
      '.ps-gt.g1{width:46%}.ps-gt.g2{width:54%;margin-left:20%;background:#1D4FBF}.ps-gt.g3{width:42%;margin-left:45%;background:#FACC15}',
      '.ps-card:hover .ps-gt,.ps-card.selected .ps-gt{animation:dsPsSlideR 1.2s ease infinite alternate;}',

      '.ps-tr-l{fill:none;stroke:#475569;stroke-width:1.6;}.ps-tr-n{fill:#17253D;stroke:#334155;stroke-width:1.4;}.ps-tr-n.hi{stroke:#38BDF8;}',
      '.ps-card:hover .ps-tr-n,.ps-card.selected .ps-tr-n{animation:dsPsStepGlow 1.5s infinite;}',

      '.ps-anim-venn{position:relative;}',
      '.ps-vn{position:absolute;width:36px;height:36px;border-radius:50%;border:2px solid #38BDF8;background:rgba(56,189,248,0.18);}',
      '.ps-vn.c1{left:30%;}.ps-vn.c2{right:30%;border-color:#FACC15;background:rgba(250,204,21,0.16);}',
      '.ps-card:hover .ps-vn.c1,.ps-card.selected .ps-vn.c1{animation:dsPsSlideR 1.3s ease infinite alternate;}',
      '.ps-card:hover .ps-vn.c2,.ps-card.selected .ps-vn.c2{animation:dsPsSlideL 1.3s ease infinite alternate;}',

      '.ps-anim-pyramid{flex-direction:column;gap:4px;}',
      '.ps-py{height:10px;border-radius:3px;background:#1E3A5F;border:1px solid #334155;}',
      '.ps-py.p1{width:30%;background:#38BDF8;border-color:#38BDF8}.ps-py.p2{width:56%}.ps-py.p3{width:82%}',
      '.ps-card:hover .ps-py,.ps-card.selected .ps-py{animation:dsPsLift 1.2s ease infinite alternate;}',
      '.ps-card:hover .ps-py.p2{animation-delay:.2s}.ps-card:hover .ps-py.p3{animation-delay:.4s}',

      '.ps-anim-seq{position:relative;}',
      '.ps-sq-cols{position:absolute;inset:10px 22px;display:flex;justify-content:space-between;}',
      '.ps-sq-cols i{display:block;width:2px;height:100%;background:#334155;}',
      '.ps-sq-a{position:relative;font-size:13px;font-weight:800;color:#38BDF8;margin:0 4px;}',
      '.ps-sq-a.a2{color:#FACC15;}',
      '.ps-card:hover .ps-sq-a.a1,.ps-card.selected .ps-sq-a.a1{animation:dsPsSlideR 1s ease infinite alternate;}',
      '.ps-card:hover .ps-sq-a.a2,.ps-card.selected .ps-sq-a.a2{animation:dsPsSlideL 1s ease infinite alternate;}',

      '.ps-anim-batoggle{padding:10px 18px;}',
      '.ps-bt-base{width:100%;height:100%;background:#17253D;border:1px solid #334155;border-radius:5px;position:relative;overflow:hidden;}',
      '.ps-bt-over{position:absolute;inset:0 45% 0 0;background:rgba(56,189,248,0.28);}',
      '.ps-bt-bar{position:absolute;top:0;bottom:0;left:55%;width:2px;background:#38BDF8;}',
      '.ps-card:hover .ps-bt-over,.ps-card.selected .ps-bt-over{animation:dsPsWipe 1.5s ease-in-out infinite alternate;}',
      '.ps-card:hover .ps-bt-bar,.ps-card.selected .ps-bt-bar{animation:dsPsSlideR 1.5s ease-in-out infinite alternate;}',

      '.ps-anim-check{flex-direction:column;gap:6px;padding:12px 18px;align-items:stretch;}',
      '.ps-ck-row{display:flex;align-items:center;gap:6px;}',
      '.ps-ck-row i{width:14px;height:14px;border-radius:50%;font-style:normal;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0;}',
      '.ps-ck-row i.ok{background:#15803D;color:#DCFCE7}.ps-ck-row i.warn{background:#D97706;color:#FEF3C7}',
      '.ps-ck-row span{height:5px;flex:1;border-radius:2px;background:#475569;}',
      '.ps-card:hover .ps-ck-row i,.ps-card.selected .ps-ck-row i{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-persona{gap:10px;padding:12px 16px;}',
      '.ps-ps-av{width:26px;height:26px;border-radius:50%;background:#38BDF8;opacity:.85;flex-shrink:0;}',
      '.ps-ps-info{flex:1;display:flex;flex-direction:column;gap:5px;}',
      '.ps-card:hover .ps-ps-av,.ps-card.selected .ps-ps-av{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-tiers{align-items:center;gap:5px;}',
      '.ps-anim-tiers .ps-bx{width:26px;height:32px;}',
      '.ps-anim-tiers .tr2{height:42px;border-color:#38BDF8;background:#1B3459;}',
      '.ps-card:hover .ps-anim-tiers .tr2,.ps-card.selected .ps-anim-tiers .tr2{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-invert{padding:10px 18px;gap:0;}',
      '.ps-iv-l,.ps-iv-r{flex:1;height:100%;border:1px solid #334155;}',
      '.ps-iv-l{background:#F8FAFC;border-radius:5px 0 0 5px;}.ps-iv-r{background:#0F172A;border-radius:0 5px 5px 0;}',
      '.ps-card:hover .ps-iv-l,.ps-card.selected .ps-iv-l,.ps-card:hover .ps-iv-r,.ps-card.selected .ps-iv-r{animation:dsPsPulseBar 1.2s ease infinite alternate;}',

      /* Encyclopedic Catalog Thumbnails */
      '.ps-anim-fourcol{gap:4px;align-items:stretch;}',
      '.ps-anim-fourcol .ps-bx{flex:1;}',
      '.ps-card:hover .ps-anim-fourcol .ps-bx,.ps-card.selected .ps-anim-fourcol .ps-bx{animation:dsPsLift 1.1s ease infinite alternate;border-color:#38BDF8;}',
      '.ps-card:hover .ps-anim-fourcol .fc2{animation-delay:.12s}.ps-card:hover .ps-anim-fourcol .fc3{animation-delay:.24s}.ps-card:hover .ps-anim-fourcol .fc4{animation-delay:.36s}',

      '.ps-anim-sidebar{gap:5px;align-items:stretch;}',
      '.ps-sb-nav{width:28%;display:flex;flex-direction:column;justify-content:center;gap:4px;}',
      '.ps-sb-nav i{display:block;height:6px;border-radius:3px;background:#334155;}',
      '.ps-sb-nav i.on{background:#38BDF8;}',
      '.ps-sb-main{flex:1;border-color:#38BDF8;}',
      '.ps-card:hover .ps-sb-nav i.on,.ps-card.selected .ps-sb-nav i.on{animation:dsPsSlideR 1s ease infinite alternate;}',

      '.ps-anim-hbar{flex-direction:column;align-items:flex-start;justify-content:center;gap:6px;padding:10px 16px;}',
      '.ps-hb{height:8px;border-radius:0 4px 4px 0;background:#334155;transform-origin:left;}',
      '.ps-hb.h1{width:88%;background:#38BDF8}.ps-hb.h2{width:64%}.ps-hb.h3{width:44%}',
      '.ps-card:hover .ps-hb,.ps-card.selected .ps-hb{animation:dsPsPulseBar 1.1s ease infinite alternate;}',

      '.ps-anim-gbar{align-items:flex-end;gap:10px;padding-bottom:10px;}',
      '.ps-gb-pair{display:flex;align-items:flex-end;gap:2px;}',
      '.ps-gb-pair i{display:block;width:8px;border-radius:2px 2px 0 0;background:#475569;transform-origin:bottom;}',
      '.ps-gb-pair .a{height:22px}.ps-gb-pair .b{height:32px;background:#38BDF8}.ps-gb-pair .b.hi{height:44px;background:#FACC15}',
      '.ps-card:hover .ps-gb-pair i,.ps-card.selected .ps-gb-pair i{animation:dsPsBarGrow 1.2s ease infinite alternate;}',

      '.ps-anim-fbar{gap:10px;align-items:center;}',
      '.ps-fb{width:14px;height:20px;border-radius:3px;background:#38BDF8;}',
      '.ps-fb.f1{transform:translateY(8px)}.ps-fb.f2{transform:translateY(-6px);background:#FACC15}.ps-fb.f3{transform:translateY(2px)}',
      '.ps-card:hover .ps-fb,.ps-card.selected .ps-fb{animation:dsPsLift 1.1s ease infinite alternate;}',

      '.ps-svg-step,.ps-svg-multi,.ps-svg-pie,.ps-svg-polar,.ps-svg-scatter,.ps-svg-sunburst,.ps-svg-fsm,.ps-svg-net,.ps-svg-mind,.ps-svg-journey,.ps-svg-fish{width:100%;height:100%;padding:0;}',
      '.ps-st-path{fill:none;stroke:#38BDF8;stroke-width:2.5;stroke-dasharray:1;stroke-dashoffset:0;}',
      '.ps-card:hover .ps-st-path,.ps-card.selected .ps-st-path{animation:dsPsStrokeDraw 1.5s ease infinite;}',

      '.ps-ml-2{fill:none;stroke:#FACC15;stroke-width:2.4;stroke-dasharray:1;stroke-dashoffset:0;}',
      '.ps-card:hover .ps-ml-2,.ps-card.selected .ps-ml-2{animation:dsPsStrokeDraw 1.6s ease .2s infinite;}',

      '.ps-anim-combo{position:relative;}',
      '.ps-cb-bars{display:flex;align-items:flex-end;gap:8px;height:40px;}',
      '.ps-cb-bars i{display:block;width:10px;border-radius:2px 2px 0 0;background:#1E3A5F;}',
      '.ps-cb-bars .a{height:18px}.ps-cb-bars .b{height:26px}.ps-cb-bars .c{height:32px}.ps-cb-bars .d{height:38px}',
      '.ps-cb-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;}',
      '.ps-cb-ln{fill:none;stroke:#38BDF8;stroke-width:2.5;stroke-dasharray:1;stroke-dashoffset:0;}',
      '.ps-card:hover .ps-cb-ln,.ps-card.selected .ps-cb-ln{animation:dsPsStrokeDraw 1.4s ease infinite;}',

      '.ps-pi-base{fill:#1E3A5F;stroke:#334155;stroke-width:1.4;}',
      '.ps-pi-slice{fill:#38BDF8;transform-origin:60px 32px;}',
      '.ps-card:hover .ps-pi-slice,.ps-card.selected .ps-pi-slice{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-pl-g{fill:none;stroke:#1E293B;stroke-width:1;}',
      '.ps-pl-1{fill:rgba(56,189,248,0.8);transform-origin:60px 32px;}.ps-pl-2{fill:rgba(250,204,21,0.75);transform-origin:60px 32px;}.ps-pl-3{fill:rgba(37,99,235,0.8);transform-origin:60px 32px;}',
      '.ps-card:hover .ps-pl-1,.ps-card.selected .ps-pl-1{animation:dsPsPop 1.1s ease infinite alternate;}',
      '.ps-card:hover .ps-pl-2,.ps-card.selected .ps-pl-2{animation:dsPsPop 1.1s ease .2s infinite alternate;}',
      '.ps-card:hover .ps-pl-3,.ps-card.selected .ps-pl-3{animation:dsPsPop 1.1s ease .4s infinite alternate;}',

      '.ps-sc-reg{stroke:#38BDF8;stroke-width:1.8;stroke-dasharray:1;stroke-dashoffset:0;}',
      '.ps-sc-pt{fill:#94A3B8;}.ps-sc-pt.hi{fill:#FACC15;}',
      '.ps-card:hover .ps-sc-reg,.ps-card.selected .ps-sc-reg{animation:dsPsStrokeDraw 1.5s ease infinite;}',

      '.ps-anim-sparktbl{flex-direction:column;gap:6px;padding:12px 16px;align-items:stretch;}',
      '.ps-spt-r{display:flex;align-items:center;gap:8px;}',
      '.ps-spt-r span{height:5px;width:42%;border-radius:2px;background:#475569;}',
      '.ps-spt-r svg{flex:1;height:14px;fill:none;stroke:#38BDF8;stroke-width:2;stroke-linecap:round;}',
      '.ps-card:hover .ps-spt-r svg,.ps-card.selected .ps-spt-r svg{animation:dsPsPulseBar 1s ease infinite alternate;}',

      '.ps-anim-treemap{gap:4px;align-items:stretch;}',
      '.ps-anim-treemap .tm1{flex:1.4;border-color:#38BDF8;background:#1B3459;}',
      '.ps-tm-r{flex:1;display:flex;flex-direction:column;gap:4px;}',
      '.ps-tm-r .ps-bx{flex:1;}',
      '.ps-card:hover .ps-anim-treemap .ps-bx,.ps-card.selected .ps-anim-treemap .ps-bx{animation:dsPsPop 1.1s ease infinite alternate;}',

      '.ps-sb-in{fill:none;stroke:#38BDF8;stroke-width:7;stroke-dasharray:40 28;}',
      '.ps-sb-out{fill:none;stroke:#FACC15;stroke-width:6;stroke-dasharray:30 14 22 14;transform-origin:60px 32px;}',
      '.ps-card:hover .ps-sb-out,.ps-card.selected .ps-sb-out{animation:dsPsSpin 4s linear infinite;}',

      '.ps-anim-bullet{flex-direction:column;gap:8px;padding:14px;align-items:stretch;}',
      '.ps-bl-bg{position:relative;height:10px;border-radius:3px;background:#1E293B;}',
      '.ps-bl-fg{height:100%;width:68%;border-radius:3px;background:#38BDF8;}.ps-bl-fg.b2{width:84%;}',
      '.ps-bl-mk{position:absolute;top:-2px;bottom:-2px;left:76%;width:3px;background:#FACC15;}',
      '.ps-bl-mk.m2{left:70%;}',
      '.ps-card:hover .ps-bl-fg,.ps-card.selected .ps-bl-fg{animation:dsPsWidthSweep 1.5s ease infinite;}',

      '.ps-anim-dumbbell{flex-direction:column;gap:10px;padding:16px 20px;align-items:stretch;}',
      '.ps-db-r{position:relative;display:flex;align-items:center;justify-content:space-between;}',
      '.ps-db-r b{flex:1;height:2px;background:#475569;}',
      '.ps-db-r i{width:9px;height:9px;border-radius:50%;display:block;}',
      '.ps-db-r .a{background:#64748B}.ps-db-r .b{background:#38BDF8}.ps-db-r.r2 .b{background:#FACC15}',
      '.ps-card:hover .ps-db-r .b,.ps-card.selected .ps-db-r .b{animation:dsPsSlideR 1s ease infinite alternate;}',

      '.ps-anim-boxplot{gap:18px;}',
      '.ps-bp{position:relative;width:16px;height:42px;display:flex;align-items:center;justify-content:center;}',
      '.ps-bp .wk{position:absolute;top:2px;bottom:2px;width:2px;background:#475569;}',
      '.ps-bp .bx{position:relative;width:14px;height:22px;background:#1B3459;border:1.5px solid #38BDF8;border-radius:2px;}',
      '.ps-bp .md{position:absolute;left:1px;right:1px;height:2px;background:#FACC15;}',
      '.ps-card:hover .ps-bp,.ps-card.selected .ps-bp{animation:dsPsPop 1.1s ease infinite alternate;}',

      '.ps-anim-candle{gap:12px;}',
      '.ps-cdl{position:relative;width:10px;height:40px;display:flex;align-items:center;justify-content:center;}',
      '.ps-cdl .wk{position:absolute;top:2px;bottom:2px;width:2px;background:#64748B;}',
      '.ps-cdl .bd{position:relative;width:9px;height:18px;border-radius:2px;background:#22C55E;}',
      '.ps-cdl.dn .bd{height:14px;background:#EF4444;}.ps-cdl.hi .bd{height:24px;background:#38BDF8;}',
      '.ps-card:hover .ps-cdl .bd,.ps-card.selected .ps-cdl .bd{animation:dsPsLift 1s ease infinite alternate;}',

      '.ps-anim-geomap{position:relative;}',
      '.ps-gm-land{width:78%;height:42px;border-radius:16px 8px 18px 6px;background:#17253D;border:1px solid #334155;}',
      '.ps-gm-pin{position:absolute;width:10px;height:10px;border-radius:50%;background:#38BDF8;box-shadow:0 0 0 4px rgba(56,189,248,.22);}',
      '.ps-gm-pin.p1{left:34%;top:28%}.ps-gm-pin.p2{right:30%;bottom:24%;background:#FACC15;}',
      '.ps-card:hover .ps-gm-pin,.ps-card.selected .ps-gm-pin{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-calmap{display:grid;grid-template-columns:repeat(6,1fr);gap:3px;padding:14px;}',
      '.ps-anim-calmap i{display:block;height:12px;border-radius:2px;background:#1E3A5F;}',
      '.ps-anim-calmap .c1{opacity:.3}.ps-anim-calmap .c2{opacity:.6}.ps-anim-calmap .c3{background:#0284C7}.ps-anim-calmap .c4{background:#38BDF8}',
      '.ps-card:hover .ps-anim-calmap .c4,.ps-card.selected .ps-anim-calmap .c4{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-swim{flex-direction:column;gap:6px;padding:10px 14px;align-items:stretch;}',
      '.ps-sw-ln{height:18px;border-radius:4px;background:#111C33;border:1px dashed #334155;display:flex;align-items:center;padding:0 8px;}',
      '.ps-sw-ln .n{width:24px;height:10px;border-radius:3px;background:#475569;}.ps-sw-ln .n.hi{margin-left:auto;background:#38BDF8;}',
      '.ps-card:hover .ps-sw-ln .n,.ps-card.selected .ps-sw-ln .n{animation:dsPsSlideR 1.2s ease infinite alternate;}',

      '.ps-fs-arc{fill:none;stroke:#475569;stroke-width:1.6;stroke-dasharray:1;stroke-dashoffset:0;}',
      '.ps-fs-nd{fill:#17253D;stroke:#334155;stroke-width:1.6;}.ps-fs-nd.hi{stroke:#38BDF8;fill:#1B3459;}',
      '.ps-card:hover .ps-fs-arc,.ps-card.selected .ps-fs-arc{animation:dsPsStrokeDraw 1.5s ease infinite;}',

      '.ps-anim-er{gap:5px;}',
      '.ps-er-t{width:34px;height:36px;padding:4px;display:flex;flex-direction:column;gap:4px;}',
      '.ps-er-t .hd{height:7px;border-radius:2px;background:#475569;}.ps-er-t .hd.hi{background:#38BDF8;}.ps-er-t .ln{height:4px;background:#334155;}',
      '.ps-er-rel{font-size:9px;font-weight:700;color:#38BDF8;font-family:ui-monospace,Consolas,monospace;}',
      '.ps-card:hover .ps-er-rel,.ps-card.selected .ps-er-rel{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-nt-e{stroke:#334155;stroke-width:1.5;}.ps-nt-c{fill:#38BDF8;}.ps-nt-p{fill:#FACC15;transform-box:fill-box;transform-origin:center;}',
      '.ps-card:hover .ps-nt-p,.ps-card.selected .ps-nt-p{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-mm-b{fill:none;stroke:#38BDF8;stroke-width:1.6;stroke-dasharray:1;stroke-dashoffset:0;}',
      '.ps-mm-hub{fill:#1B3459;stroke:#38BDF8;stroke-width:1.5;}',
      '.ps-card:hover .ps-mm-b,.ps-card.selected .ps-mm-b{animation:dsPsStrokeDraw 1.5s ease infinite;}',

      '.ps-anim-org{flex-direction:column;gap:6px;}',
      '.og-top{width:34px;height:14px;border-color:#38BDF8;}',
      '.ps-og-row{display:flex;gap:6px;}.ps-og-row .ps-bx{width:22px;height:14px;}',
      '.ps-card:hover .ps-og-row .ps-bx,.ps-card.selected .ps-og-row .ps-bx{animation:dsPsLift 1.1s ease infinite alternate;}',

      '.ps-anim-swot{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:8px 18px;}',
      '.ps-anim-swot .ps-bx{display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;color:#94A3B8;}',
      '.ps-anim-swot .sw1{color:#38BDF8;border-color:#38BDF8;}',
      '.ps-card:hover .ps-anim-swot .ps-bx,.ps-card.selected .ps-anim-swot .ps-bx{animation:dsPsStepGlow 1.5s infinite;}',
      '.ps-card:hover .ps-anim-swot .sw2{animation-delay:.25s}.ps-card:hover .ps-anim-swot .sw3{animation-delay:.5s}',

      '.ps-jr-cv{fill:none;stroke:#38BDF8;stroke-width:2.4;stroke-dasharray:1;stroke-dashoffset:0;}',
      '.ps-jr-dip{fill:#EF4444;}',
      '.ps-card:hover .ps-jr-cv,.ps-card.selected .ps-jr-cv{animation:dsPsStrokeDraw 1.5s ease infinite;}',

      '.ps-anim-kanban{gap:5px;align-items:stretch;}',
      '.ps-kb-c{flex:1;background:#111C33;border-radius:4px;padding:4px;display:flex;flex-direction:column;gap:3px;}',
      '.ps-kb-c i{display:block;height:8px;border-radius:2px;background:#334155;}',
      '.ps-kb-c.hi i.mv{background:#38BDF8;}',
      '.ps-card:hover .ps-kb-c.hi i.mv,.ps-card.selected .ps-kb-c.hi i.mv{animation:dsPsSlideR 1s ease infinite alternate;}',

      '.ps-anim-vchain{gap:4px;}',
      '.ps-vc{width:28px;height:26px;background:#17253D;clip-path:polygon(0 0,78% 0,100% 50%,78% 100%,0 100%,22% 50%);}',
      '.ps-vc.hi{background:#38BDF8;}',
      '.ps-card:hover .ps-vc,.ps-card.selected .ps-vc{animation:dsPsSlideR 1.1s ease infinite alternate;}',

      '.ps-fb-sp{fill:none;stroke:#38BDF8;stroke-width:1.8;stroke-dasharray:1;stroke-dashoffset:0;}.ps-fb-hd{fill:#FACC15;}',
      '.ps-card:hover .ps-fb-sp,.ps-card.selected .ps-fb-sp{animation:dsPsStrokeDraw 1.5s ease infinite;}',

      '.ps-anim-prio{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:8px 18px;}',
      '.ps-anim-prio .qw{border-color:#38BDF8;background:#1B3459;color:#38BDF8;font-size:7px;font-weight:800;display:flex;align-items:center;justify-content:center;}',
      '.ps-card:hover .ps-anim-prio .qw,.ps-card.selected .ps-anim-prio .qw{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-okr{flex-direction:column;gap:5px;align-items:stretch;padding:10px 18px;}',
      '.ok-o{height:12px;border-color:#38BDF8;}.ps-ok-krs{display:flex;flex-direction:column;gap:4px;}',
      '.ps-ok-krs i{display:block;height:6px;border-radius:3px;background:#38BDF8;width:78%;}.ps-ok-krs i:last-child{width:54%;background:#22C55E;}',
      '.ps-card:hover .ps-ok-krs i,.ps-card.selected .ps-ok-krs i{animation:dsPsWidthSweep 1.4s ease infinite;}',

      '.ps-anim-geo{gap:8px;padding:8px 14px;}',
      '.ps-geo-arc{width:44px;height:28px;flex-shrink:0;}',
      '.ps-geo-arc path{fill:none;stroke-width:4;stroke-linecap:round;}',
      '.ps-geo-arc .bg{stroke:#1E293B;}',
      '.ps-geo-arc .fg{stroke:#38BDF8;stroke-dasharray:1;stroke-dashoffset:0;}',
      '.ps-card:hover .ps-geo-arc .fg,.ps-card.selected .ps-geo-arc .fg{animation:dsPsStrokeDraw 1.5s ease infinite;}',
      '.ps-geo-dots{display:grid;grid-template-columns:repeat(4,7px);gap:3px;}',
      '.ps-geo-dots i{width:7px;height:7px;border-radius:2px;background:#1E293B;}',
      '.ps-geo-dots i.on{background:#38BDF8;}',
      '.ps-geo-dots i.on:nth-child(4),.ps-geo-dots i.on:nth-child(5){background:#22C55E;}',
      '.ps-card:hover .ps-geo-dots i.on,.ps-card.selected .ps-geo-dots i.on{animation:dsPsPop 1.2s ease infinite alternate;}',

      '.ps-anim-risk{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:12px 24px;}',
      '.ps-anim-risk i{display:block;height:16px;border-radius:3px;}',
      '.ps-anim-risk .g{background:#15803D}.ps-anim-risk .y{background:#D97706}.ps-anim-risk .r{background:#DC2626}',
      '.ps-card:hover .ps-anim-risk .r,.ps-card.selected .ps-anim-risk .r{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-bmc{display:grid;grid-template-columns:repeat(5,1fr);gap:3px;padding:10px;}',
      '.ps-anim-bmc .vp{border-color:#38BDF8;background:#1B3459;}',
      '.ps-card:hover .ps-anim-bmc .vp,.ps-card.selected .ps-anim-bmc .vp{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-action{flex-direction:column;gap:7px;padding:12px 16px;align-items:stretch;}',
      '.ps-ac-r{display:flex;align-items:center;gap:6px;}.ps-ac-r .d{width:8px;height:8px;border-radius:50%;background:#38BDF8;display:block;}',
      '.ps-ac-r span{flex:1;height:4px;border-radius:2px;background:#475569;}',
      '.ps-ac-r .st{width:16px;height:6px;border-radius:3px;background:#334155;}.ps-ac-r .st.on{background:#22C55E;}',
      '.ps-card:hover .ps-ac-r .st.on,.ps-card.selected .ps-ac-r .st.on{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-slider{flex-direction:column;gap:8px;padding:14px 18px;align-items:stretch;}',
      '.ps-sl-trk{position:relative;height:6px;border-radius:999px;background:#1E293B;}',
      '.ps-sl-fil{height:100%;width:58%;border-radius:999px;background:#38BDF8;}',
      '.ps-sl-knb{position:absolute;top:-4px;left:54%;width:14px;height:14px;border-radius:50%;background:#FACC15;}',
      '.ps-sl-res{height:8px;width:45%;border-radius:3px;background:#38BDF8;opacity:.75;}',
      '.ps-card:hover .ps-sl-knb,.ps-card.selected .ps-sl-knb{animation:dsPsSlideR 1.2s ease infinite alternate;}',

      '.ps-anim-pop{flex-direction:column;gap:4px;}',
      '.pp-nd{width:46px;height:16px;}.ps-pp-tip{width:62px;height:20px;border-radius:4px;background:#1B3459;border:1px solid #38BDF8;}',
      '.ps-card:hover .ps-pp-tip,.ps-card.selected .ps-pp-tip{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-zoom{gap:8px;}',
      '.ps-anim-zoom .zm1{width:28px;height:28px;opacity:.45;}.ps-anim-zoom .zm2{width:38px;height:36px;border-color:#38BDF8;background:#1B3459;}',
      '.ps-card:hover .ps-anim-zoom .zm2,.ps-card.selected .ps-anim-zoom .zm2{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-accord{flex-direction:column;gap:4px;padding:10px 18px;align-items:stretch;}',
      '.ps-ac-item{height:8px;border-radius:3px;background:#17253D;border:1px solid #334155;}',
      '.ps-ac-item.on{height:20px;border-color:#38BDF8;background:#1B3459;}',
      '.ps-card:hover .ps-ac-item.on,.ps-card.selected .ps-ac-item.on{animation:dsPsPulseBar 1.1s ease infinite alternate;}',

      '.ps-anim-math .ps-mt-box{padding:8px 16px;border-radius:6px;background:#17253D;border:1px solid #38BDF8;color:#38BDF8;font-family:ui-monospace,Consolas,monospace;font-size:13px;font-weight:700;}',
      '.ps-card:hover .ps-mt-box,.ps-card.selected .ps-mt-box{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-diff{flex-direction:column;gap:4px;padding:12px 18px;align-items:stretch;font-family:ui-monospace,Consolas,monospace;font-size:10px;font-weight:700;}',
      '.ps-df-rm{padding:3px 7px;border-radius:3px;background:rgba(239,68,68,0.2);color:#FCA5A5;}',
      '.ps-df-ad{padding:3px 7px;border-radius:3px;background:rgba(34,197,94,0.2);color:#86EFAC;}',
      '.ps-card:hover .ps-df-ad,.ps-card.selected .ps-df-ad{animation:dsPsSlideR 1.1s ease infinite alternate;}',

      '.ps-anim-team{gap:6px;}',
      '.tm-c{width:28px;height:38px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;}',
      '.tm-c i{width:12px;height:12px;border-radius:50%;background:#38BDF8;display:block;}.tm-c span{width:18px;height:4px;border-radius:2px;background:#475569;}',
      '.ps-card:hover .tm-c,.ps-card.selected .tm-c{animation:dsPsLift 1.1s ease infinite alternate;}',

      '.ps-anim-closing{flex-direction:column;gap:6px;padding:12px 18px;align-items:stretch;}',
      '.ps-cl-b{height:14px;border-radius:4px;background:#17253D;border:1px solid #334155;}',
      '.ps-cl-cta{align-self:flex-end;padding:3px 9px;border-radius:999px;background:#1D4FBF;color:#FFFFFF;font-size:9px;font-weight:800;}',
      '.ps-card:hover .ps-cl-cta,.ps-card.selected .ps-cl-cta{animation:dsPsSlideR 1s ease infinite alternate;}',

      '.ps-anim-legible{gap:8px;font-weight:800;}',
      '.lg-sm{font-size:11px;color:#64748B}.lg-ar{font-size:12px;color:#38BDF8}.lg-bg{font-size:20px;color:#F8FAFC;}',
      '.ps-card:hover .lg-bg,.ps-card.selected .lg-bg{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-norm{flex-direction:column;gap:6px;font-family:ui-monospace,Consolas,monospace;font-size:11px;font-weight:700;}',
      '.ps-nm-r{display:flex;gap:4px;align-items:center;}.ps-nm-r i{font-style:normal;color:#F8FAFC;}.ps-nm-r span{color:#38BDF8;font-size:9px;background:#0F2942;padding:1px 4px;border-radius:3px;}',
      '.ps-card:hover .ps-nm-r,.ps-card.selected .ps-nm-r{animation:dsPsPulseBar 1s ease infinite alternate;}',

      '.ps-anim-draft{gap:4px;}',
      '.ps-anim-draft .ps-bx{width:22px;height:32px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;color:#38BDF8;}',
      '.ps-card:hover .ps-anim-draft .ps-bx,.ps-card.selected .ps-anim-draft .ps-bx{animation:dsPsFadeUp 1.5s ease infinite;border-color:#38BDF8;}',
      '.ps-card:hover .ps-anim-draft .dr2{animation-delay:.18s}.ps-card:hover .ps-anim-draft .dr3{animation-delay:.36s}.ps-card:hover .ps-anim-draft .dr4{animation-delay:.54s}',

      '.ps-hm-flow{fill:none;stroke:#38BDF8;stroke-width:2.6;stroke-dasharray:8 6;}',
      '.ps-card:hover .ps-hm-flow,.ps-card.selected .ps-hm-flow{animation:dsPsFlowDash 1.2s linear infinite;}',
      '.ps-hm-pulse{fill:#FACC15;transform-box:fill-box;transform-origin:center;}',
      '.ps-card:hover .ps-hm-pulse,.ps-card.selected .ps-hm-pulse{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-pulsebeacon{position:relative;}',
      '.ps-pb-core{width:14px;height:14px;border-radius:50%;background:#38BDF8;position:relative;z-index:2;}',
      '.ps-pb-ring{position:absolute;width:28px;height:28px;border-radius:50%;border:2px solid #38BDF8;opacity:.65;}',
      '.ps-card:hover .ps-pb-ring,.ps-card.selected .ps-pb-ring{animation:dsPsPop 1.1s ease infinite alternate;}',

      '.ps-anim-scan{padding:10px 18px;}',
      '.ps-sn-box{width:100%;height:100%;position:relative;overflow:hidden;}',
      '.ps-sn-beam{position:absolute;left:0;right:0;top:0;height:12px;background:linear-gradient(180deg,transparent,rgba(56,189,248,0.45),transparent);}',
      '.ps-card:hover .ps-sn-beam,.ps-card.selected .ps-sn-beam{animation:dsPsCodeScan 1.4s ease-in-out infinite alternate;}',

      '.ps-anim-sem4{gap:8px;}',
      '.ps-anim-sem4 i{display:block;width:18px;height:28px;border-radius:5px;}',
      '.s-ok{background:#15803D}.s-warn{background:#D99A06}.s-hot{background:#E8590C}.s-bad{background:#D62828}',
      '.ps-card:hover .ps-anim-sem4 i,.ps-card.selected .ps-anim-sem4 i{animation:dsPsLift 1.1s ease infinite alternate;}',
      '.ps-card:hover .ps-anim-sem4 .s-warn{animation-delay:.12s}.ps-card:hover .ps-anim-sem4 .s-hot{animation-delay:.24s}.ps-card:hover .ps-anim-sem4 .s-bad{animation-delay:.36s}',

      '.ps-anim-palette631{gap:4px;padding:12px 16px;align-items:stretch;}',
      '.ps-anim-palette631 .p6{flex:6;background:#334155;border-radius:4px;}',
      '.ps-anim-palette631 .p3{flex:3;background:#0F2942;border:1px solid #38BDF8;border-radius:4px;}',
      '.ps-anim-palette631 .p1{flex:1;background:#FACC15;border-radius:4px;}',
      '.ps-card:hover .ps-anim-palette631 .p1,.ps-card.selected .ps-anim-palette631 .p1{animation:dsPsPop 1s ease infinite alternate;}',

      '.ps-anim-tr{position:relative;overflow:hidden;padding:8px 18px;}',
      '.ps-tr-a,.ps-tr-b{position:absolute;inset:10px 20px;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;}',
      '.ps-tr-a{background:#17253D;border:1px solid #334155;color:#94A3B8;}',
      '.ps-tr-b{background:#1B3459;border:1.5px solid #38BDF8;color:#38BDF8;}',
      '.ps-anim-trauto .ps-tr-b{clip-path:inset(0 0 0 42%);}',
      '.ps-card:hover .ps-anim-trauto .ps-tr-b,.ps-card.selected .ps-anim-trauto .ps-tr-b{animation:dsPsTrWipe 1.5s ease-in-out infinite alternate;}',
      '.tr-slide .ps-tr-b{transform:translateX(22px);}',
      '.ps-card:hover .tr-slide .ps-tr-b,.ps-card.selected .tr-slide .ps-tr-b{animation:dsPsTrSlide 1.4s ease-in-out infinite alternate;}',
      '.tr-lift .ps-tr-b{transform:translateY(16px);}',
      '.ps-card:hover .tr-lift .ps-tr-b,.ps-card.selected .tr-lift .ps-tr-b{animation:dsPsTrLift 1.4s ease-in-out infinite alternate;}',
      '.tr-zoom .ps-tr-b{transform:scale(0.84);opacity:.85;}',
      '.ps-card:hover .tr-zoom .ps-tr-b,.ps-card.selected .tr-zoom .ps-tr-b{animation:dsPsTrZoom 1.4s ease-in-out infinite alternate;}',
      '.tr-wipe .ps-tr-b{clip-path:inset(0 0 0 48%);}',
      '.ps-card:hover .tr-wipe .ps-tr-b,.ps-card.selected .tr-wipe .ps-tr-b{animation:dsPsTrWipe 1.4s ease-in-out infinite alternate;}',
      '.tr-blur .ps-tr-b{filter:blur(2px);opacity:.7;}',
      '.ps-card:hover .tr-blur .ps-tr-b,.ps-card.selected .tr-blur .ps-tr-b{animation:dsPsTrBlur 1.5s ease-in-out infinite alternate;}',
      '@keyframes dsPsTrSlide{from{transform:translateX(36px);opacity:.25}to{transform:translateX(0);opacity:1}}',
      '@keyframes dsPsTrLift{from{transform:translateY(26px);opacity:.25}to{transform:translateY(0);opacity:1}}',
      '@keyframes dsPsTrZoom{from{transform:scale(0.75);opacity:.25}to{transform:scale(1);opacity:1}}',
      '@keyframes dsPsTrWipe{from{clip-path:inset(0 0 0 92%)}to{clip-path:inset(0 0 0 0%)}}',
      '@keyframes dsPsTrBlur{from{filter:blur(5px);opacity:.25}to{filter:blur(0);opacity:1}}',

      '@keyframes dsPsFlowDash{from{stroke-dashoffset:28}to{stroke-dashoffset:0}}',

      /* Keyframes */
      '@keyframes dsPsPop{from{transform:scale(0.96)}to{transform:scale(1.05)}}',
      '@keyframes dsPsLift{from{transform:translateY(3px);opacity:.75}to{transform:translateY(-2px);opacity:1}}',
      '@keyframes dsPsFloat{from{transform:translate3d(-3px,4px,0) scale(.92);opacity:.68}to{transform:translate3d(4px,-5px,0) scale(1.12);opacity:1}}',
      '@keyframes dsPsSlideR{from{transform:translateX(-3px)}to{transform:translateX(3px)}}',
      '@keyframes dsPsPulseBar{from{opacity:.55;transform:scaleX(.94)}to{opacity:1;transform:scaleX(1)}}',
      '@keyframes dsPsStepGlow{0%,100%{border-color:#334155;box-shadow:none}45%{border-color:#38BDF8;box-shadow:0 0 8px rgba(56,189,248,.45)}}',
      '@keyframes dsPsSpotMove{0%{transform:translate(-14px,4px)}100%{transform:translate(18px,-4px)}}',
      '@keyframes dsPsBarGrow{from{transform:scaleY(0.35)}to{transform:scaleY(1)}}',
      '@keyframes dsPsStrokeDraw{0%{stroke-dashoffset:1}70%,100%{stroke-dashoffset:0}}',
      '@keyframes dsPsDonutSweep{0%{stroke-dashoffset:95}70%,100%{stroke-dashoffset:24}}',
      '@keyframes dsPsPacket{0%{transform:translateX(0)}100%{transform:translateX(52px)}}',
      '@keyframes dsPsWidthSweep{0%{width:12%}75%,100%{width:88%}}',
      '@keyframes dsPsSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}',
      '@keyframes dsPsCodeScan{0%{top:14px}100%{top:38px}}',
      '@keyframes dsPsFadeUp{0%{opacity:.25;transform:translateY(7px)}45%,100%{opacity:1;transform:translateY(0)}}',
      '@keyframes dsPsDimSwap{from{opacity:.8}to{opacity:.3}}',
      '@keyframes dsPsSwapA{0%,45%{opacity:1;transform:scale(1)}50%,95%{opacity:0;transform:scale(.95)}100%{opacity:1}}',
      '@keyframes dsPsSwapB{0%,45%{opacity:0;transform:scale(.95)}50%,95%{opacity:1;transform:scale(1)}100%{opacity:0}}',
      '@keyframes dsPsGloss{from{transform:translateX(-110%)}to{transform:translateX(120%)}}',
      '@keyframes dsPsSnapSafe{from{transform:translateX(18px);border-color:#EF4444}to{transform:translateX(0);border-color:#22C55E}}',
      '@keyframes dsPsSheetUp{from{transform:translateY(10px)}to{transform:translateY(0)}}',
      '@keyframes dsPsSlideL{from{transform:translateX(3px)}to{transform:translateX(-3px)}}',
      '@keyframes dsPsNeedle{from{transform:rotate(-28deg)}to{transform:rotate(14deg)}}',
      '.ps-ty-marquee{width:100%;overflow:hidden;padding:0 6px;display:flex;align-items:center;justify-content:flex-start;}',
      '.ps-mq-track{display:inline-flex;align-items:center;gap:14px;white-space:nowrap;font-size:11px;font-weight:800;letter-spacing:.08em;color:#38BDF8;will-change:transform;}',
      '.ps-card:hover .ps-mq-track,.ps-card.selected .ps-mq-track{animation:dsPsMarquee 3.2s linear infinite;}',
      '@keyframes dsPsMarquee{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}',
      '.ps-cm-beam{fill:none;stroke:#38BDF8;stroke-width:3.2;stroke-linecap:round;stroke-dasharray:0.26 0.74;stroke-dashoffset:0.26;filter:drop-shadow(0 0 4px rgba(56,189,248,0.85));}',
      '.ps-card:hover .ps-cm-beam,.ps-card.selected .ps-cm-beam{animation:dsPsCometRun 1.5s linear infinite;}',
      '@keyframes dsPsCometRun{0%{stroke-dashoffset:0.26}100%{stroke-dashoffset:-1.0}}',
      '@keyframes dsPsSankeyPulse{0%,100%{opacity:.48;stroke-width:4.5}50%{opacity:1;stroke-width:6.5}}',
      '@keyframes dsPsOpacityPulse{from{opacity:.4}to{opacity:1}}',
      '.ps-anim-chsw{flex-direction:column;gap:7px;padding:8px 14px;}',
      '.ps-chsw-tabs{display:flex;gap:6px;}',
      '.ps-chsw-tabs i{display:block;width:24px;height:6px;border-radius:99px;background:#334155;}',
      '.ps-chsw-tabs .t1{background:#38BDF8;}',
      '.ps-chsw-bars{display:flex;align-items:flex-end;gap:7px;height:32px;}',
      '.ps-chsw-bars i{display:block;width:12px;border-radius:2px 2px 0 0;background:#38BDF8;transform-origin:bottom;}',
      '.ps-chsw-bars .b1{height:16px}.ps-chsw-bars .b2{height:28px}.ps-chsw-bars .b3{height:20px;background:#818CF8}.ps-chsw-bars .b4{height:26px;background:#34D399}',
      '.ps-card:hover .ps-chsw-tabs .t1,.ps-card.selected .ps-chsw-tabs .t1{animation:dsPsTabAlt1 2s steps(1) infinite;}',
      '.ps-card:hover .ps-chsw-tabs .t2,.ps-card.selected .ps-chsw-tabs .t2{animation:dsPsTabAlt2 2s steps(1) infinite;}',
      '.ps-card:hover .ps-chsw-bars .b1,.ps-card.selected .ps-chsw-bars .b1,.ps-card:hover .ps-chsw-bars .b3,.ps-card.selected .ps-chsw-bars .b3{animation:dsPsBarAltA 2s ease infinite;}',
      '.ps-card:hover .ps-chsw-bars .b2,.ps-card.selected .ps-chsw-bars .b2,.ps-card:hover .ps-chsw-bars .b4,.ps-card.selected .ps-chsw-bars .b4{animation:dsPsBarAltB 2s ease infinite;}',
      '@keyframes dsPsTabAlt1{0%,49%{background:#38BDF8}50%,100%{background:#334155}}',
      '@keyframes dsPsTabAlt2{0%,49%{background:#334155}50%,100%{background:#38BDF8}}',
      '@keyframes dsPsBarAltA{0%,45%{transform:scaleY(1)}55%,95%{transform:scaleY(1.45)}100%{transform:scaleY(1)}}',
      '@keyframes dsPsBarAltB{0%,45%{transform:scaleY(1)}55%,95%{transform:scaleY(.52)}100%{transform:scaleY(1)}}',
      '.ps-anim-cgen{width:100%;height:100%;padding:0;}',
      '.ps-cg-w1{fill:none;stroke:#38BDF8;stroke-width:2.2;opacity:.9;}',
      '.ps-cg-w2{fill:none;stroke:#818CF8;stroke-width:1.8;opacity:.7;}',
      '.ps-cg-d{fill:#FACC15;transform-box:fill-box;transform-origin:center;}.ps-cg-d.hi{fill:#34D399;}',
      '.ps-card:hover .ps-cg-w1,.ps-card.selected .ps-cg-w1{animation:dsPsWaveShift 2.4s ease-in-out infinite alternate;}',
      '.ps-card:hover .ps-cg-w2,.ps-card.selected .ps-cg-w2{animation:dsPsWaveShift 2.4s ease-in-out infinite alternate-reverse;}',
      '.ps-card:hover .ps-cg-d,.ps-card.selected .ps-cg-d{animation:dsPsPop 1.1s ease infinite alternate;}',
      '@keyframes dsPsWaveShift{0%{transform:translateX(-4px) scaleY(.85)}100%{transform:translateX(4px) scaleY(1.25)}}',
      '.ps-anim-race{flex-direction:column;align-items:stretch;gap:6px;padding:10px 14px;}',
      '.ps-rc-row{display:flex;align-items:center;gap:6px;transition:transform .4s ease;}',
      '.ps-rc-row b{font-size:9px;color:#94A3B8;width:10px;}',
      '.ps-rc-row i{display:block;height:8px;border-radius:99px;}',
      '.ps-rc-row.r1 i{width:76%;background:#38BDF8;}',
      '.ps-rc-row.r2 i{width:54%;background:#34D399;}',
      '.ps-rc-row.r3 i{width:38%;background:#FACC15;}',
      '.ps-card:hover .ps-rc-row.r1,.ps-card.selected .ps-rc-row.r1{animation:dsPsRaceDown 2.2s ease-in-out infinite;}',
      '.ps-card:hover .ps-rc-row.r2,.ps-card.selected .ps-rc-row.r2{animation:dsPsRaceUp 2.2s ease-in-out infinite;}',
      '.ps-card:hover .ps-rc-row.r2 i,.ps-card.selected .ps-rc-row.r2 i{animation:dsPsRaceGrow 2.2s ease-in-out infinite;}',
      '@keyframes dsPsRaceDown{0%,35%{transform:translateY(0)}55%,85%{transform:translateY(14px)}100%{transform:translateY(0)}}',
      '@keyframes dsPsRaceUp{0%,35%{transform:translateY(0)}55%,85%{transform:translateY(-14px)}100%{transform:translateY(0)}}',
      '@keyframes dsPsRaceGrow{0%,35%{width:54%}55%,85%{width:84%}100%{width:54%}}',
      '.ps-anim-vs{position:relative;gap:8px;align-items:stretch;padding:10px 12px;}',
      '.ps-vs-l,.ps-vs-r{flex:1;padding:8px 6px;display:flex;flex-direction:column;justify-content:center;gap:5px;}',
      '.ps-vs-l{opacity:.72;}.ps-vs-r{border-color:#38BDF8;background:#162D50;}',
      '.ps-vs-l i,.ps-vs-r i{display:block;height:4px;border-radius:2px;background:#475569;width:85%;}',
      '.ps-vs-l i.sm{width:55%;}.ps-vs-r i{background:#38BDF8;}.ps-vs-r i.ok{width:68%;background:#34D399;}',
      '.ps-vs-badge{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:22px;height:22px;border-radius:50%;background:#F59E0B;color:#0F172A;font-size:8.5px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px #09101E;}',
      '.ps-card:hover .ps-vs-badge,.ps-card.selected .ps-vs-badge{animation:dsPsVsPulse 1.1s ease infinite alternate;}',
      '@keyframes dsPsVsPulse{from{transform:translate(-50%,-50%) scale(.94)}to{transform:translate(-50%,-50%) scale(1.12)}}',
      '.ps-anim-nexp{gap:6px;padding:6px 10px;align-items:center;}',
      '.ps-ne-svg{width:74px;height:52px;flex-shrink:0;}',
      '.ps-ne-e{fill:none;stroke:#475569;stroke-width:1.6;}',
      '.ps-ne-n{fill:#1E293B;stroke:#64748B;stroke-width:1.6;transform-box:fill-box;transform-origin:center;}',
      '.ps-ne-n.a{stroke:#38BDF8;fill:#0F2942;}.ps-ne-n.b{stroke:#34D399;}.ps-ne-n.c{stroke:#FACC15;}',
      '.ps-ne-card{flex:1;height:38px;padding:7px 6px;display:flex;flex-direction:column;justify-content:center;gap:5px;border-color:#38BDF8;}',
      '.ps-ne-card i{display:block;height:4px;border-radius:2px;background:#38BDF8;width:85%;}',
      '.ps-ne-card i.sm{background:#64748B;width:58%;}',
      '.ps-card:hover .ps-ne-n.a,.ps-card.selected .ps-ne-n.a{animation:dsPsPop 1s ease infinite alternate;}',
      '.ps-card:hover .ps-ne-n.b,.ps-card.selected .ps-ne-n.b{animation:dsPsPop 1s ease .3s infinite alternate;}',
      '.ps-card:hover .ps-ne-card,.ps-card.selected .ps-ne-card{animation:dsPsOpacityPulse 1.2s ease infinite alternate;}',
      '@keyframes dsPsWipe{from{inset:0 65% 0 0}to{inset:0 25% 0 0}}',

      /* Backdrop, Typography, Gallery, Easing & Micro-interaction Thumbnails */
      '.ps-anim-mesh,.ps-anim-aurora,.ps-anim-grain,.ps-anim-dotgrid,.ps-anim-beams,.ps-anim-blob,.ps-anim-orb,.ps-anim-stars{overflow:hidden;}',
      '.ps-bm-blob{position:absolute;width:54px;height:54px;border-radius:50%;filter:blur(9px);opacity:.78;}',
      '.ps-bm-blob.a{left:12%;top:4%;background:#1D4FBF;}.ps-bm-blob.b{right:10%;bottom:4%;background:#38BDF8;}.ps-bm-blob.c{left:42%;top:26%;width:38px;height:38px;background:#8B5CF6;opacity:.62;}',
      '.ps-card:hover .ps-bm-blob.a,.ps-card.selected .ps-bm-blob.a{animation:dsPsMeshA 2.2s ease-in-out infinite alternate;}',
      '.ps-card:hover .ps-bm-blob.b,.ps-card.selected .ps-bm-blob.b{animation:dsPsMeshB 2.2s ease-in-out infinite alternate;}',
      '.ps-card:hover .ps-bm-blob.c,.ps-card.selected .ps-bm-blob.c{animation:dsPsPop 1.6s ease-in-out infinite alternate;}',
      '@keyframes dsPsMeshA{from{transform:translate(0,0) scale(.95)}to{transform:translate(30px,14px) scale(1.18)}}',
      '@keyframes dsPsMeshB{from{transform:translate(0,0) scale(1.05)}to{transform:translate(-28px,-14px) scale(.92)}}',

      '.ps-au-band{position:absolute;inset:2px -12px 16px;border-radius:999px;filter:blur(9px);opacity:.72;}',
      '.ps-au-band.a{background:linear-gradient(105deg,transparent 8%,#22C55E 28%,#38BDF8 52%,transparent 76%);transform:skewY(-6deg);}',
      '.ps-au-band.b{inset:8px -12px 10px;background:linear-gradient(75deg,transparent 24%,#8B5CF6 48%,#38BDF8 74%,transparent 92%);opacity:.56;transform:skewY(5deg);}',
      '.ps-card:hover .ps-au-band.a,.ps-card.selected .ps-au-band.a{animation:dsPsAuroraA 2s ease-in-out infinite alternate;}',
      '.ps-card:hover .ps-au-band.b,.ps-card.selected .ps-au-band.b{animation:dsPsAuroraB 2.2s ease-in-out infinite alternate;}',
      '@keyframes dsPsAuroraA{from{transform:translateX(-12px) skewY(-6deg) scaleY(.92)}to{transform:translateX(12px) skewY(-2deg) scaleY(1.14)}}',
      '@keyframes dsPsAuroraB{from{transform:translateX(10px) skewY(5deg)}to{transform:translateX(-10px) skewY(2deg)}}',

      '.ps-anim-grain{position:relative;}',
      '.ps-gr-grad{position:absolute;inset:0;background:radial-gradient(65% 65% at 24% 32%,#6366F1,transparent 70%),radial-gradient(60% 60% at 80% 72%,#FACC15 0%,transparent 65%),#0F172A;opacity:.82;}',
      '.ps-gr-noise{position:absolute;inset:-12px;background-image:radial-gradient(rgba(248,250,252,0.75) 1px,transparent 1px),radial-gradient(rgba(15,23,42,0.85) 1px,transparent 1px);background-size:5px 5px,7px 7px;background-position:0 0,2px 3px;opacity:.32;mix-blend-mode:overlay;}',
      '.ps-card:hover .ps-gr-noise,.ps-card.selected .ps-gr-noise{animation:dsPsGrainStep .4s steps(4,end) infinite;}',
      '@keyframes dsPsGrainStep{0%{transform:translate(0,0)}25%{transform:translate(-3px,2px)}50%{transform:translate(2px,-3px)}75%{transform:translate(3px,2px)}100%{transform:translate(-2px,-1px)}}',

      '.ps-dg-dots{position:absolute;inset:6px;background-image:radial-gradient(#38BDF8 1.35px,transparent 1.35px);background-size:11px 11px;opacity:.48;}',
      '.ps-dg-glow{position:absolute;width:44px;height:44px;border-radius:50%;background:radial-gradient(circle,rgba(56,189,248,0.48),transparent 70%);left:24%;top:18%;pointer-events:none;}',
      '.ps-card:hover .ps-dg-glow,.ps-card.selected .ps-dg-glow{animation:dsPsSpotMove 1.6s ease-in-out infinite alternate;}',

      '.ps-anim-beams{background-color:#070E1C;background-image:linear-gradient(to right,rgba(56,189,248,0.12) 1px,transparent 1px),linear-gradient(to bottom,rgba(56,189,248,0.12) 1px,transparent 1px);background-size:18px 18px;}',
      '.ps-bm-ray{position:absolute;border-radius:999px;}',
      '.ps-bm-ray.h1{left:0;top:18px;width:44px;height:2px;background:linear-gradient(90deg,transparent,#38BDF8,#FFFFFF);box-shadow:0 0 6px #38BDF8;}',
      '.ps-bm-ray.h2{left:20px;top:36px;width:38px;height:2px;background:linear-gradient(90deg,transparent,#818CF8,#E0F2FE);box-shadow:0 0 6px #818CF8;}',
      '.ps-bm-ray.v1{left:54px;top:0;width:2px;height:30px;background:linear-gradient(180deg,transparent,#38BDF8,#FFFFFF);box-shadow:0 0 6px #38BDF8;}',
      '.ps-card:hover .ps-bm-ray.h1,.ps-card.selected .ps-bm-ray.h1{animation:dsPsBeamH 1.5s linear infinite;}',
      '.ps-card:hover .ps-bm-ray.h2,.ps-card.selected .ps-bm-ray.h2{animation:dsPsBeamH 1.8s linear infinite .45s;}',
      '.ps-card:hover .ps-bm-ray.v1,.ps-card.selected .ps-bm-ray.v1{animation:dsPsBeamV 1.6s linear infinite .2s;}',
      '@keyframes dsPsBeamH{0%{transform:translateX(-46px);opacity:0}15%,85%{opacity:1}100%{transform:translateX(145px);opacity:0}}',
      '@keyframes dsPsBeamV{0%{transform:translateY(-32px);opacity:0}15%,85%{opacity:1}100%{transform:translateY(68px);opacity:0}}',

      '.ps-anim-blob{position:relative;}',
      '.ps-blb-shape{position:absolute;border-radius:44% 56% 58% 42%/46% 40% 60% 54%;}',
      '.ps-blb-shape.a{width:46px;height:36px;left:22%;top:10%;background:#6366F1;opacity:.82;}',
      '.ps-blb-shape.b{width:34px;height:28px;right:20%;bottom:10%;background:#38BDF8;opacity:.76;border-radius:58% 42% 46% 54%/38% 58% 42% 62%;}',
      '.ps-card:hover .ps-blb-shape.a,.ps-card.selected .ps-blb-shape.a{animation:dsPsBlobMorph 2s ease-in-out infinite alternate;}',
      '.ps-card:hover .ps-blb-shape.b,.ps-card.selected .ps-blb-shape.b{animation:dsPsBlobMorph 1.8s ease-in-out infinite alternate-reverse;}',
      '@keyframes dsPsBlobMorph{0%{border-radius:42% 58% 60% 40%/46% 40% 60% 54%;transform:rotate(0deg) scale(1)}50%{border-radius:60% 40% 44% 56%/36% 62% 38% 64%;transform:rotate(10deg) scale(1.07)}100%{border-radius:36% 64% 52% 48%/58% 36% 64% 42%;transform:rotate(-8deg) scale(.97)}}',

      '.ps-anim-orb{position:relative;background:#070E1C;}',
      '.ps-orb-core{position:absolute;border-radius:50%;filter:blur(1px);}',
      '.ps-orb-core.a{width:42px;height:42px;left:22%;top:8%;background:radial-gradient(circle,#E0F2FE 0%,#6366F1 42%,transparent 74%);}',
      '.ps-orb-core.b{width:32px;height:32px;right:22%;bottom:8%;background:radial-gradient(circle,#FFFFFF 0%,#38BDF8 44%,transparent 74%);opacity:.88;}',
      '.ps-card:hover .ps-orb-core.a,.ps-card.selected .ps-orb-core.a{animation:dsPsPop 1.6s ease-in-out infinite alternate;}',
      '.ps-card:hover .ps-orb-core.b,.ps-card.selected .ps-orb-core.b{animation:dsPsPop 1.6s ease-in-out infinite alternate .35s;}',

      '.ps-anim-particles{position:relative;background:#0F172A;}',
      '.ps-anim-particles i{position:absolute;border-radius:50%;display:block;}',
      '.ps-anim-particles .p1{width:6px;height:6px;left:18%;top:22%;background:#818CF8;opacity:.8;}',
      '.ps-anim-particles .p2{width:8px;height:8px;left:38%;top:64%;background:#38BDF8;opacity:.75;}',
      '.ps-anim-particles .p3{width:5px;height:5px;left:58%;top:20%;background:#FACC15;opacity:.8;}',
      '.ps-anim-particles .p4{width:7px;height:7px;left:78%;top:54%;background:#4ADE80;opacity:.72;}',
      '.ps-anim-particles .p5{width:5px;height:5px;left:28%;top:74%;background:#F472B6;opacity:.7;}',
      '.ps-anim-particles .p6{width:6px;height:6px;left:68%;top:76%;background:#38BDF8;opacity:.65;}',
      '.ps-anim-particles .p7{width:4px;height:4px;left:84%;top:24%;background:#E2E8F0;opacity:.85;}',
      '.ps-card:hover .ps-anim-particles i,.ps-card.selected .ps-anim-particles i{animation:dsPsFloat 1.8s ease-in-out infinite alternate;}',
      '.ps-card:hover .ps-anim-particles .p2,.ps-card.selected .ps-anim-particles .p2,.ps-card:hover .ps-anim-particles .p5,.ps-card.selected .ps-anim-particles .p5{animation-delay:.35s;animation-direction:alternate-reverse;}',
      '.ps-card:hover .ps-anim-particles .p3,.ps-card.selected .ps-anim-particles .p3,.ps-card:hover .ps-anim-particles .p6,.ps-card.selected .ps-anim-particles .p6{animation-delay:.7s;}',

      '.ps-anim-stars{background:#050B16;}',
      '.ps-anim-stars i{position:absolute;width:3px;height:3px;border-radius:50%;background:#E0F2FE;display:block;}',
      '.ps-anim-stars .s1{left:14%;top:22%}.ps-anim-stars .s2{left:34%;top:62%;width:4px;height:4px;background:#38BDF8}.ps-anim-stars .s3{left:54%;top:18%}.ps-anim-stars .s4{left:78%;top:54%;background:#FACC15;width:4px;height:4px;}.ps-anim-stars .s5{left:26%;top:76%}.ps-anim-stars .s6{left:66%;top:74%;width:2.5px;height:2.5px;}.ps-anim-stars .s7{left:86%;top:24%;width:2.5px;height:2.5px;background:#38BDF8}.ps-anim-stars .s8{left:46%;top:46%;width:2px;height:2px;}',
      '.ps-card:hover .ps-anim-stars i,.ps-card.selected .ps-anim-stars i{animation:dsPsStarTwinkle 1.1s ease-in-out infinite alternate;}',
      '.ps-card:hover .ps-anim-stars .s2,.ps-card.selected .ps-anim-stars .s2,.ps-card:hover .ps-anim-stars .s6,.ps-card.selected .ps-anim-stars .s6{animation-delay:.3s;}',
      '.ps-card:hover .ps-anim-stars .s4,.ps-card.selected .ps-anim-stars .s4,.ps-card:hover .ps-anim-stars .s7,.ps-card.selected .ps-anim-stars .s7{animation-delay:.6s;}',
      '@keyframes dsPsStarTwinkle{from{opacity:.18;transform:scale(.5)}to{opacity:1;transform:scale(1.4)}}',

      '.ps-anim-type{flex-direction:column;gap:4px;font-weight:800;font-size:12px;color:#F8FAFC;}',
      '.ps-ty-line{overflow:hidden;padding:1px 0;}.ps-ty-line span{display:inline-block;}',
      '.ps-ty-hl{width:64%;height:3px;border-radius:2px;background:#38BDF8;}',
      '.ps-card:hover .ps-ty-mask .ps-ty-line span,.ps-card.selected .ps-ty-mask .ps-ty-line span{animation:dsPsMaskUp 1.5s cubic-bezier(0.16,1,0.3,1) infinite;}',
      '@keyframes dsPsMaskUp{0%{transform:translateY(120%);opacity:0}30%,75%{transform:translateY(0);opacity:1}100%{transform:translateY(-110%);opacity:0}}',

      '.ps-ty-stagger{flex-direction:row;gap:2px;font-size:13px;letter-spacing:.04em;}.ps-ty-stagger span{display:inline-block;color:#E2E8F0;}',
      '.ps-card:hover .ps-ty-stagger span,.ps-card.selected .ps-ty-stagger span{animation:dsPsStagWave 1.4s cubic-bezier(0.16,1,0.3,1) infinite;}',
      '.ps-card:hover .ps-ty-stagger .w2,.ps-card.selected .ps-ty-stagger .w2{animation-delay:.07s}.ps-card:hover .ps-ty-stagger .w3,.ps-card.selected .ps-ty-stagger .w3{animation-delay:.14s}.ps-card:hover .ps-ty-stagger .w4,.ps-card.selected .ps-ty-stagger .w4{animation-delay:.21s}.ps-card:hover .ps-ty-stagger .w5,.ps-card.selected .ps-ty-stagger .w5{animation-delay:.28s}.ps-card:hover .ps-ty-stagger .w6,.ps-card.selected .ps-ty-stagger .w6{animation-delay:.35s}.ps-card:hover .ps-ty-stagger .w7,.ps-card.selected .ps-ty-stagger .w7{animation-delay:.42s}',
      '@keyframes dsPsStagWave{0%,15%{transform:translateY(8px);opacity:.2;color:#64748B}45%,80%{transform:translateY(0);opacity:1;color:#38BDF8}100%{transform:translateY(8px);opacity:.2}}',

      '.ps-ty-blur span{display:inline-block;letter-spacing:.05em;}',
      '.ps-card:hover .ps-ty-blur span,.ps-card.selected .ps-ty-blur span{animation:dsPsBlurIn 1.6s ease-in-out infinite alternate;}',
      '@keyframes dsPsBlurIn{0%{filter:blur(7px);opacity:.15;transform:scale(1.12)}65%,100%{filter:blur(0);opacity:1;transform:scale(1)}}',

      '.ps-ty-high span{position:relative;display:inline-block;padding:1px 8px;z-index:1;}',
      '.ps-ty-high span::before{content:"";position:absolute;left:-2px;right:-2px;bottom:1px;height:40%;background:linear-gradient(95deg,rgba(245,158,11,0.52),rgba(250,204,21,0.72));border-radius:2px 5px 2px 4px;z-index:-1;transform-origin:left center;transform:skewX(-12deg) rotate(-0.6deg) scaleX(1);}',
      '.ps-card:hover .ps-ty-high span::before,.ps-card.selected .ps-ty-high span::before{animation:dsPsHlSweep 1.5s cubic-bezier(0.16,1,0.3,1) infinite;}',
      '@keyframes dsPsHlSweep{0%{transform:skewX(-12deg) rotate(-0.6deg) scaleX(0)}45%,80%{transform:skewX(-12deg) rotate(-0.6deg) scaleX(1)}100%{transform:skewX(-12deg) rotate(-0.6deg) scaleX(0)}}',

      '.ps-ty-shimmer span{letter-spacing:.08em;background:linear-gradient(110deg,#64748B 0%,#64748B 36%,#FFFFFF 50%,#38BDF8 56%,#64748B 72%,#64748B 100%);background-size:240% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;background-position:50% 0;}',
      '.ps-card:hover .ps-ty-shimmer span,.ps-card.selected .ps-ty-shimmer span{animation:dsPsTextShimmer 1.5s linear infinite;}',
      '@keyframes dsPsTextShimmer{0%{background-position:150% 0}100%{background-position:-50% 0}}',

      '.ps-ty-track span{letter-spacing:.08em;color:#E2E8F0;font-size:11px;display:inline-block;}',
      '.ps-card:hover .ps-ty-track span,.ps-card.selected .ps-ty-track span{animation:dsPsTrackIn 1.6s cubic-bezier(0.16,1,0.3,1) infinite alternate;}',
      '@keyframes dsPsTrackIn{0%{letter-spacing:.42em;opacity:.22}65%,100%{letter-spacing:.04em;opacity:1}}',

      '.ps-tw-txt{display:inline-block;overflow:hidden;white-space:nowrap;width:12ch;font-family:ui-monospace,Consolas,monospace;font-size:11px;color:#38BDF8;border-right:2px solid #FACC15;padding-right:2px;}',
      '.ps-card:hover .ps-tw-txt,.ps-card.selected .ps-tw-txt{animation:dsPsTypeWrite 1.9s steps(12,end) infinite,dsPsCaretBlink .55s step-end infinite;}',
      '@keyframes dsPsTypeWrite{0%{width:0ch}65%,90%{width:12ch}100%{width:0ch}}',
      '@keyframes dsPsCaretBlink{0%,100%{border-right-color:#FACC15}50%{border-right-color:transparent}}',

      '.ps-scram-box{position:relative;width:96px;height:24px;font-family:ui-monospace,Consolas,monospace;font-size:13px;font-weight:800;letter-spacing:.12em;}',
      '.ps-scram-box span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#38BDF8;opacity:0;}',
      '.ps-scram-box i.g{font-style:normal;color:#FACC15;}',
      '.ps-scram-box .f5{opacity:1;}',
      '.ps-card:hover .ps-scram-box .f1,.ps-card.selected .ps-scram-box .f1{animation:dsPsScram1 1.7s steps(1,end) infinite;}',
      '.ps-card:hover .ps-scram-box .f2,.ps-card.selected .ps-scram-box .f2{animation:dsPsScram2 1.7s steps(1,end) infinite;}',
      '.ps-card:hover .ps-scram-box .f3,.ps-card.selected .ps-scram-box .f3{animation:dsPsScram3 1.7s steps(1,end) infinite;}',
      '.ps-card:hover .ps-scram-box .f4,.ps-card.selected .ps-scram-box .f4{animation:dsPsScram4 1.7s steps(1,end) infinite;}',
      '.ps-card:hover .ps-scram-box .f5,.ps-card.selected .ps-scram-box .f5{animation:dsPsScram5 1.7s steps(1,end) infinite;}',
      '@keyframes dsPsScram1{0%,14%{opacity:1}15%,100%{opacity:0}}',
      '@keyframes dsPsScram2{0%,14%{opacity:0}15%,29%{opacity:1}30%,100%{opacity:0}}',
      '@keyframes dsPsScram3{0%,29%{opacity:0}30%,44%{opacity:1}45%,100%{opacity:0}}',
      '@keyframes dsPsScram4{0%,44%{opacity:0}45%,59%{opacity:1}60%,100%{opacity:0}}',
      '@keyframes dsPsScram5{0%,59%{opacity:0}60%,100%{opacity:1}}',

      '.ps-ty-flap{flex-direction:row;gap:5px;perspective:180px;}',
      '.ps-flp{position:relative;width:22px;height:28px;background:#17253D;border:1px solid #38BDF8;border-radius:4px;display:flex;align-items:center;justify-content:center;font-family:ui-monospace,Consolas,monospace;font-size:13px;color:#38BDF8;overflow:hidden;}',
      '.ps-flp::after{content:"";position:absolute;left:0;right:0;top:50%;height:1px;background:#09101E;z-index:3;}',
      '.ps-flp .va,.ps-flp .vb{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;}',
      '.ps-flp .vb{opacity:0;color:#FACC15;}',
      '.ps-flp .leaf{position:absolute;left:0;right:0;top:0;height:50%;background:rgba(56,189,248,0.34);transform-origin:bottom center;backface-visibility:hidden;z-index:2;}',
      '.ps-card:hover .ps-flp .va,.ps-card.selected .ps-flp .va{animation:dsPsFlapCharA 1.4s steps(1,end) infinite;}',
      '.ps-card:hover .ps-flp .vb,.ps-card.selected .ps-flp .vb{animation:dsPsFlapCharB 1.4s steps(1,end) infinite;}',
      '.ps-card:hover .ps-flp .leaf,.ps-card.selected .ps-flp .leaf{animation:dsPsFlapDown 1.4s ease-in-out infinite;}',
      '.ps-card:hover .ps-flp.t2 .va,.ps-card.selected .ps-flp.t2 .va,.ps-card:hover .ps-flp.t2 .vb,.ps-card.selected .ps-flp.t2 .vb,.ps-card:hover .ps-flp.t2 .leaf,.ps-card.selected .ps-flp.t2 .leaf{animation-delay:.18s;}',
      '.ps-card:hover .ps-flp.t3 .va,.ps-card.selected .ps-flp.t3 .va,.ps-card:hover .ps-flp.t3 .vb,.ps-card.selected .ps-flp.t3 .vb,.ps-card:hover .ps-flp.t3 .leaf,.ps-card.selected .ps-flp.t3 .leaf{animation-delay:.36s;}',
      '@keyframes dsPsFlapCharA{0%,45%{opacity:1}46%,95%{opacity:0}96%,100%{opacity:1}}',
      '@keyframes dsPsFlapCharB{0%,45%{opacity:0}46%,95%{opacity:1}96%,100%{opacity:0}}',
      '@keyframes dsPsFlapDown{0%{transform:rotateX(0deg);opacity:.95}24%{transform:rotateX(-175deg);opacity:.3}25%,49%{transform:rotateX(0deg);opacity:0}50%{transform:rotateX(0deg);opacity:.95}74%{transform:rotateX(-175deg);opacity:.3}75%,100%{transform:rotateX(0deg);opacity:0}}',

      '.ps-ty-rotate{flex-direction:row;gap:5px;font-size:12px;align-items:center;}',
      '.ps-ty-rotate .fx{color:#94A3B8;}',
      '.ps-ty-rotate .drum{display:inline-block;height:18px;overflow:hidden;border-bottom:2px solid #38BDF8;}',
      '.ps-ty-rotate .track{display:flex;flex-direction:column;}',
      '.ps-ty-rotate .track i{font-style:normal;height:18px;line-height:18px;color:#38BDF8;display:block;white-space:nowrap;}',
      '.ps-card:hover .ps-ty-rotate .track,.ps-card.selected .ps-ty-rotate .track{animation:dsPsWordRoll 2.4s cubic-bezier(0.16,1,0.3,1) infinite;}',
      '@keyframes dsPsWordRoll{0%,22%{transform:translateY(0)}33%,55%{transform:translateY(-18px)}66%,88%{transform:translateY(-36px)}100%{transform:translateY(-54px)}}',

      '.ps-ty-glitch span{position:relative;display:inline-block;color:#F8FAFC;letter-spacing:.06em;}',
      '.ps-ty-glitch span::before,.ps-ty-glitch span::after{content:attr(data-txt);position:absolute;inset:0;opacity:.85;}',
      '.ps-ty-glitch span::before{color:#EF4444;transform:translate(-1.5px,0);clip-path:inset(0 0 55% 0);}',
      '.ps-ty-glitch span::after{color:#38BDF8;transform:translate(1.5px,0);clip-path:inset(55% 0 0 0);}',
      '.ps-card:hover .ps-ty-glitch span::before,.ps-card.selected .ps-ty-glitch span::before{animation:dsPsGlitchA .45s steps(2,end) infinite;}',
      '.ps-card:hover .ps-ty-glitch span::after,.ps-card.selected .ps-ty-glitch span::after{animation:dsPsGlitchB .45s steps(2,end) infinite;}',
      '@keyframes dsPsGlitchA{0%{transform:translate(-3px,-1px);clip-path:inset(10% 0 60% 0)}50%{transform:translate(3px,1px);clip-path:inset(40% 0 25% 0)}100%{transform:translate(-1px,0);clip-path:inset(5% 0 70% 0)}}',
      '@keyframes dsPsGlitchB{0%{transform:translate(3px,1px);clip-path:inset(60% 0 10% 0)}50%{transform:translate(-3px,-1px);clip-path:inset(20% 0 50% 0)}100%{transform:translate(1px,0);clip-path:inset(70% 0 5% 0)}}',

      '.ps-ty-flip{perspective:180px;flex-direction:row;gap:4px;}',
      '.ps-ty-flip span{display:inline-block;padding:3px 6px;background:#17253D;border:1px solid #38BDF8;border-radius:4px;transform-origin:center bottom;font-size:12px;}',
      '.ps-card:hover .ps-ty-flip span,.ps-card.selected .ps-ty-flip span{animation:dsPsFlip3D 1.6s cubic-bezier(0.34,1.56,0.64,1) infinite;}',
      '.ps-card:hover .ps-ty-flip .f2,.ps-card.selected .ps-ty-flip .f2{animation-delay:.1s;}.ps-card:hover .ps-ty-flip .f3,.ps-card.selected .ps-ty-flip .f3{animation-delay:.2s;}.ps-card:hover .ps-ty-flip .f4,.ps-card.selected .ps-ty-flip .f4{animation-delay:.3s;}',
      '@keyframes dsPsFlip3D{0%{transform:rotateX(-88deg);opacity:.15}40%,82%{transform:rotateX(0deg);opacity:1}100%{transform:rotateX(88deg);opacity:.15}}',

      '.ps-ty-wave{flex-direction:row;gap:3px;font-size:14px;color:#38BDF8;}',
      '.ps-ty-wave span{display:inline-block;}',
      '.ps-card:hover .ps-ty-wave span,.ps-card.selected .ps-ty-wave span{animation:dsPsWaveChar 1.1s ease-in-out infinite;}',
      '.ps-card:hover .ps-ty-wave .w2,.ps-card.selected .ps-ty-wave .w2{animation-delay:.12s;}.ps-card:hover .ps-ty-wave .w3,.ps-card.selected .ps-ty-wave .w3{animation-delay:.24s;}.ps-card:hover .ps-ty-wave .w4,.ps-card.selected .ps-ty-wave .w4{animation-delay:.36s;}',
      '@keyframes dsPsWaveChar{0%,100%{transform:translateY(2px);color:#94A3B8}50%{transform:translateY(-6px);color:#38BDF8}}',

      '.ps-cur-svg{position:absolute;width:15px;height:15px;pointer-events:none;z-index:5;filter:drop-shadow(0 2px 3px rgba(0,0,0,0.65));}',

      '.ps-anim-masonry{gap:4px;align-items:stretch;}',
      '.ps-ms-c{flex:1;display:flex;flex-direction:column;gap:4px;}',
      '.ps-ms-c i{display:block;border-radius:3px;background:#17253D;border:1px solid #334155;overflow:hidden;position:relative;}',
      '.ps-ms-c i svg{width:100%;height:100%;display:block;}',
      '.ps-ms-c .a{flex:1.4;border-color:#38BDF8;}.ps-ms-c .b{flex:.85;}',
      '.ps-card:hover .ps-ms-c i,.ps-card.selected .ps-ms-c i{animation:dsPsFadeUp 1.5s ease infinite;}',
      '.ps-card:hover .ps-ms-c .c2,.ps-card.selected .ps-ms-c .c2{animation-delay:.18s}.ps-card:hover .ps-ms-c .c3,.ps-card.selected .ps-ms-c .c3{animation-delay:.36s}',

      '.ps-anim-kenburns{padding:8px 16px;}',
      '.ps-kb-frame{width:100%;height:100%;border-radius:5px;border:1px solid #38BDF8;overflow:hidden;position:relative;background:#0F172A;}',
      '.ps-kb-pic{width:100%;height:100%;transform-origin:center center;}',
      '.ps-kb-pic svg{width:100%;height:100%;display:block;}',
      '.ps-card:hover .ps-kb-pic,.ps-card.selected .ps-kb-pic{animation:dsPsKenBurns 2.4s ease-in-out infinite alternate;}',
      '@keyframes dsPsKenBurns{from{transform:scale(1) translate(0,0)}to{transform:scale(1.26) translate(-6px,-4px)}}',

      '.ps-anim-imgacc{gap:4px;align-items:stretch;position:relative;}',
      '.ps-ia{flex:1;border-radius:4px;background:#17253D;border:1px solid #334155;overflow:hidden;}',
      '.ps-ia svg{width:100%;height:100%;display:block;}',
      '.ps-ia.s2{flex:2.4;border-color:#38BDF8;background:#1B3459;}',
      '.ps-cur-acc{left:48%;top:54%;}',
      '.ps-card:hover .ps-ia,.ps-card.selected .ps-ia{animation:dsPsAccGrow 2.4s ease-in-out infinite;}',
      '.ps-card:hover .ps-ia.s2,.ps-card.selected .ps-ia.s2{animation-delay:.6s;}',
      '.ps-card:hover .ps-ia.s3,.ps-card.selected .ps-ia.s3{animation-delay:1.2s;}',
      '.ps-card:hover .ps-ia.s4,.ps-card.selected .ps-ia.s4{animation-delay:1.8s;}',
      '.ps-card:hover .ps-cur-acc,.ps-card.selected .ps-cur-acc{animation:dsPsCurSweepX 2.4s ease-in-out infinite;}',
      '@keyframes dsPsAccGrow{0%,100%{flex:1;border-color:#334155;background:#17253D}25%{flex:3.2;border-color:#38BDF8;background:#1B3459}50%{flex:1;border-color:#334155;background:#17253D}}',
      '@keyframes dsPsCurSweepX{0%,100%{left:16%}33%{left:42%}66%{left:68%}}',

      '.ps-anim-hotspot{padding:9px 18px;}',
      '.ps-hs-img{width:100%;height:100%;position:relative;overflow:hidden;}',
      '.ps-hs-scene{width:100%;height:100%;display:block;}',
      '.ps-hs-pin{position:absolute;width:12px;height:12px;display:flex;align-items:center;justify-content:center;}',
      '.ps-hs-pin.p1{left:22%;top:28%;}.ps-hs-pin.p2{right:24%;bottom:22%;}',
      '.ps-hs-pin .dot{width:8px;height:8px;border-radius:50%;background:#38BDF8;display:block;position:relative;z-index:2;}',
      '.ps-hs-pin.p2 .dot{background:#FACC15;}',
      '.ps-hs-pin .ring{position:absolute;width:20px;height:20px;border-radius:50%;border:2px solid #38BDF8;opacity:0;}',
      '.ps-hs-pin.p2 .ring{border-color:#FACC15;}',
      '.ps-hs-card{position:absolute;left:38%;top:20%;width:42%;height:18px;border-radius:3px;background:#1B3459;border:1px solid #38BDF8;}',
      '.ps-card:hover .ps-hs-pin .ring,.ps-card.selected .ps-hs-pin .ring{animation:dsPsPinRipple 1.4s ease-out infinite;}',
      '.ps-card:hover .ps-hs-card,.ps-card.selected .ps-hs-card{animation:dsPsPop 1.4s ease infinite alternate;}',
      '@keyframes dsPsPinRipple{0%{transform:scale(.4);opacity:.9}100%{transform:scale(1.6);opacity:0}}',

      '.ps-anim-lightbox{position:relative;}',
      '.ps-lb-grid{display:flex;gap:4px;opacity:.45;}.ps-lb-grid i{display:block;width:20px;height:24px;border-radius:3px;background:#1E3A5F;}',
      '.ps-lb-bg{position:absolute;inset:0;background:rgba(5,9,18,0.62);}',
      '.ps-lb-pop{position:absolute;width:76px;height:44px;border-color:#38BDF8;background:#0F172A;box-shadow:0 6px 16px rgba(0,0,0,0.55);overflow:hidden;}',
      '.ps-lb-pop svg{width:100%;height:100%;display:block;}',
      '.ps-cur-lb{right:26px;bottom:8px;}',
      '.ps-card:hover .ps-lb-pop,.ps-card.selected .ps-lb-pop{animation:dsPsLightboxPop 1.6s cubic-bezier(0.16,1,0.3,1) infinite alternate;}',
      '.ps-card:hover .ps-cur-lb,.ps-card.selected .ps-cur-lb{animation:dsPsCurClick 1.6s ease-in-out infinite alternate;}',
      '@keyframes dsPsLightboxPop{from{transform:scale(.45);opacity:.2}to{transform:scale(1.04);opacity:1}}',
      '@keyframes dsPsCurClick{0%{transform:translate(8px,6px) scale(1)}50%{transform:translate(0,0) scale(.86)}100%{transform:translate(0,0) scale(1)}}',

      '.ps-anim-carousel{gap:6px;position:relative;}.ps-cr-arr{color:#38BDF8;font-size:15px;font-weight:800;}',
      '.ps-cr-win{width:76px;height:40px;overflow:hidden;border-radius:5px;border:1px solid #38BDF8;}',
      '.ps-cr-track{display:flex;width:228px;height:100%;}',
      '.ps-cr-track i{display:block;width:76px;height:100%;flex-shrink:0;overflow:hidden;}',
      '.ps-cr-track i svg{width:100%;height:100%;display:block;}',
      '.ps-cr-track .c1{background:#17253D;}.ps-cr-track .c2{background:#1B3459;}.ps-cr-track .c3{background:#0F2942;}',
      '.ps-cur-car{right:18px;bottom:8px;}',
      '.ps-card:hover .ps-cr-track,.ps-card.selected .ps-cr-track{animation:dsPsCarouselSlide 2.2s ease-in-out infinite;}',
      '.ps-card:hover .ps-cur-car,.ps-card.selected .ps-cur-car{animation:dsPsCurClick 1.1s ease-in-out infinite;}',
      '@keyframes dsPsCarouselSlide{0%,28%{transform:translateX(0)}36%,64%{transform:translateX(-76px)}72%,96%{transform:translateX(-152px)}100%{transform:translateX(0)}}',

      '.ps-anim-magnify{padding:9px 18px;}',
      '.ps-mg-base{width:100%;height:100%;position:relative;overflow:hidden;}',
      '.ps-mg-scene{position:absolute;inset:0;width:100%;height:100%;display:block;}',
      '.ps-mg-grid{position:absolute;inset:0;background-image:linear-gradient(#24324D 1px,transparent 1px),linear-gradient(90deg,#24324D 1px,transparent 1px);background-size:10px 10px;opacity:.45;}',
      '.ps-mg-lens{position:absolute;left:22%;top:12%;width:28px;height:28px;border-radius:50%;border:2px solid #38BDF8;background:#0F2942;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.5);}',
      '.ps-mg-zoom{position:absolute;inset:-6px;background-image:linear-gradient(#38BDF8 1.5px,transparent 1.5px),linear-gradient(90deg,#38BDF8 1.5px,transparent 1.5px);background-size:14px 14px;opacity:.75;}',
      '.ps-card:hover .ps-mg-lens,.ps-card.selected .ps-mg-lens{animation:dsPsSpotMove 1.6s ease-in-out infinite alternate;}',

      '.ps-anim-halftone{padding:9px 18px;}',
      '.ps-ht-box{width:100%;height:100%;border-radius:5px;border:1px solid #38BDF8;background:#0F172A;position:relative;overflow:hidden;}',
      '.ps-ht-box svg{width:100%;height:100%;display:block;}',
      '.ps-ht-dots{position:absolute;inset:0;background-image:radial-gradient(#E0F2FE 1.2px,transparent 1.4px);background-size:5px 5px;opacity:.48;}',
      '.ps-card:hover .ps-ht-dots,.ps-card.selected .ps-ht-dots{animation:dsPsGrainStep 1.2s ease-in-out infinite alternate;}',

      '.ps-anim-ease{flex-direction:row;gap:10px;padding:6px 14px;align-items:center;justify-content:center;}',
      '.ps-ez-svg{width:86px;height:40px;display:block;flex-shrink:0;}',
      '.ps-ez-grid{stroke:#334155;stroke-width:1.2;}',
      '.ps-ez-cv{fill:none;stroke:#38BDF8;stroke-width:2.4;stroke-dasharray:1;stroke-dashoffset:0;}',
      '.ps-ez-vrail{position:relative;width:4px;height:36px;border-radius:999px;background:#1E293B;flex-shrink:0;}',
      '.ps-ez-vball{position:absolute;left:-3px;bottom:0;width:10px;height:10px;border-radius:50%;background:#FACC15;box-shadow:0 0 6px rgba(250,204,21,0.7);}',
      '.ps-card:hover .ps-ez-cv,.ps-card.selected .ps-ez-cv{animation:dsPsStrokeDraw 1.6s ease infinite;}',
      '.ps-card:hover .ps-ez-expo .ps-ez-vball,.ps-card.selected .ps-ez-expo .ps-ez-vball{animation:dsPsEaseV 1.6s cubic-bezier(0.16,1,0.3,1) infinite;}',
      '.ps-card:hover .ps-ez-spring .ps-ez-vball,.ps-card.selected .ps-ez-spring .ps-ez-vball{animation:dsPsEaseSpringV 1.6s linear infinite;}',
      '.ps-card:hover .ps-ez-bounce .ps-ez-vball,.ps-card.selected .ps-ez-bounce .ps-ez-vball{animation:dsPsEaseBounceV 1.6s linear infinite;}',
      '.ps-card:hover .ps-ez-backin .ps-ez-vball,.ps-card.selected .ps-ez-backin .ps-ez-vball{animation:dsPsEaseBackInV 1.6s cubic-bezier(0.6,-0.28,0.735,0.045) infinite;}',
      '@keyframes dsPsEaseV{0%{bottom:0}65%,100%{bottom:26px}}',
      '@keyframes dsPsEaseSpringV{0%{bottom:0}30%{bottom:31px}48%{bottom:21px}64%{bottom:27px}80%,100%{bottom:26px}}',
      '@keyframes dsPsEaseBounceV{0%{bottom:0}38%{bottom:26px}54%{bottom:14px}68%{bottom:26px}78%{bottom:21px}88%,100%{bottom:26px}}',
      '@keyframes dsPsEaseBackInV{0%{bottom:4px}70%,100%{bottom:28px}}',

      '.ps-anim-tilt{perspective:160px;position:relative;}',
      '.ps-tl-card{width:74px;height:42px;border-color:#38BDF8;position:relative;overflow:hidden;padding:6px;display:flex;align-items:flex-end;}',
      '.ps-tl-bar{width:60%;height:5px;border-radius:2px;background:#38BDF8;}',
      '.ps-tl-shine{position:absolute;inset:0;background:linear-gradient(125deg,rgba(56,189,248,0.34),transparent 62%);transform:translateX(-100%);}',
      '.ps-cur-tilt{left:54%;top:48%;}',
      '.ps-card:hover .ps-tl-card,.ps-card.selected .ps-tl-card{animation:dsPsTilt3D 1.8s ease-in-out infinite alternate;}',
      '.ps-card:hover .ps-tl-shine,.ps-card.selected .ps-tl-shine{animation:dsPsGloss 1.8s ease-in-out infinite;}',
      '.ps-card:hover .ps-cur-tilt,.ps-card.selected .ps-cur-tilt{animation:dsPsCurRoam 1.8s ease-in-out infinite alternate;}',
      '@keyframes dsPsTilt3D{0%{transform:rotateY(-18deg) rotateX(12deg)}100%{transform:rotateY(18deg) rotateX(-10deg)}}',
      '@keyframes dsPsCurRoam{0%{transform:translate(-14px,-8px)}100%{transform:translate(14px,6px)}}',

      '.ps-anim-cspot{position:relative;overflow:hidden;padding:8px 18px;}',
      '.ps-cs-grid{display:grid;grid-template-columns:1fr 1fr;gap:4px;width:100%;height:100%;position:relative;z-index:1;}',
      '.ps-cs-grid .hi{border-color:#38BDF8;}',
      '.ps-cs-glow{position:absolute;width:44px;height:44px;border-radius:50%;background:radial-gradient(circle,rgba(56,189,248,0.52),transparent 72%);z-index:2;pointer-events:none;}',
      '.ps-cur-cspot{left:36%;top:36%;}',
      '.ps-card:hover .ps-cs-glow,.ps-card.selected .ps-cs-glow{animation:dsPsSpotMove 1.5s ease-in-out infinite alternate;}',
      '.ps-card:hover .ps-cur-cspot,.ps-card.selected .ps-cur-cspot{animation:dsPsCurRoam 1.5s ease-in-out infinite alternate;}',

      '.ps-anim-hrev{flex-direction:column;gap:4px;padding:10px 18px;align-items:stretch;position:relative;}',
      '.ps-hr-row{width:100%;height:18px;background:#17253D;border:1px solid #334155;border-radius:4px;display:flex;align-items:center;justify-content:space-between;padding:0 7px;}',
      '.ps-hr-row span{width:56%;height:4px;border-radius:2px;background:#94A3B8;}',
      '.ps-hr-cur{width:7px;height:7px;border-radius:50%;background:#38BDF8;display:block;}',
      '.ps-hr-pop{height:20px;border-color:#38BDF8;background:#1B3459;}',
      '.ps-cur-hrev{right:26px;top:16px;}',
      '.ps-card:hover .ps-hr-pop,.ps-card.selected .ps-hr-pop{animation:dsPsFadeUp 1.4s ease infinite;}',
      '.ps-card:hover .ps-cur-hrev,.ps-card.selected .ps-cur-hrev{animation:dsPsCurClick 1.4s ease-in-out infinite;}',

      '.ps-anim-magrip{position:relative;}',
      '.ps-mg-btn{position:relative;padding:5px 15px;border-radius:999px;background:#1D4FBF;border:1px solid #38BDF8;color:#FFF;font-size:10px;font-weight:800;overflow:visible;}',
      '.ps-rp-wave{position:absolute;left:50%;top:50%;width:12px;height:12px;border-radius:50%;border:2px solid #FACC15;opacity:0;transform:translate(-50%,-50%) scale(.4);pointer-events:none;}',
      '.ps-cur-mag{right:32px;bottom:10px;}',
      '.ps-card:hover .ps-mg-btn,.ps-card.selected .ps-mg-btn{animation:dsPsMagPull 1.5s cubic-bezier(0.34,1.56,0.64,1) infinite alternate;}',
      '.ps-card:hover .ps-rp-wave,.ps-card.selected .ps-rp-wave{animation:dsPsRipOut 1.5s ease-out infinite;}',
      '.ps-card:hover .ps-cur-mag,.ps-card.selected .ps-cur-mag{animation:dsPsCurClick 1.5s ease-in-out infinite;}',
      '@keyframes dsPsMagPull{from{transform:translate(-2px,-1px)}to{transform:translate(5px,2px)}}',
      '@keyframes dsPsRipOut{0%{transform:translate(-50%,-50%) scale(.4);opacity:.95}100%{transform:translate(-50%,-50%) scale(2.8);opacity:0}}',

      '.ps-anim-glass{position:relative;overflow:hidden;}',
      '.ps-gl-bg{position:absolute;width:36px;height:36px;border-radius:50%;filter:blur(4px);}',
      '.ps-gl-bg.a{left:22px;background:#1D4FBF;}.ps-gl-bg.b{right:24px;background:#38BDF8;opacity:.75;}',
      '.ps-gl-btn{position:relative;z-index:1;padding:5px 15px;border-radius:999px;background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.42);color:#F8FAFC;font-size:10px;font-weight:800;backdrop-filter:blur(6px);}',
      '.ps-card:hover .ps-gl-bg.a,.ps-card.selected .ps-gl-bg.a{animation:dsPsSlideR 1.4s ease-in-out infinite alternate;}',
      '.ps-card:hover .ps-gl-bg.b,.ps-card.selected .ps-gl-bg.b{animation:dsPsSlideL 1.4s ease-in-out infinite alternate;}',

      '.ps-anim-ctabtn{position:relative;}',
      '.ps-ct-pill{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;background:#1D4FBF;color:#FFF;font-size:10px;font-weight:800;}',
      '.ps-ct-win{display:inline-block;height:13px;overflow:hidden;line-height:13px;}',
      '.ps-ct-win > span{display:flex;flex-direction:column;}',
      '.ps-ct-win b{display:block;height:13px;line-height:13px;font-weight:800;}',
      '.ps-cur-cta{right:34px;bottom:10px;}',
      '.ps-card:hover .ps-ct-win > span,.ps-card.selected .ps-ct-win > span{animation:dsPsCtaRoll 1.2s cubic-bezier(0.16,1,0.3,1) infinite;}',
      '.ps-card:hover .ps-ct-pill i,.ps-card.selected .ps-ct-pill i{display:inline-block;animation:dsPsSlideR .7s ease infinite alternate;}',
      '.ps-card:hover .ps-cur-cta,.ps-card.selected .ps-cur-cta{animation:dsPsCurClick 1.2s ease-in-out infinite;}',
      '@keyframes dsPsCtaRoll{0%,20%{transform:translateY(0)}55%,100%{transform:translateY(-13px)}}',

      '.ps-anim-confetti{position:relative;}.ps-cf-btn{position:relative;z-index:1;padding:4px 12px;border-radius:6px;background:#15803D;color:#FFF;font-size:10px;font-weight:800;}',
      '.ps-anim-confetti i{position:absolute;width:5px;height:5px;border-radius:1px;display:block;left:50%;top:50%;opacity:0;}',
      '.ps-anim-confetti .c1{background:#FACC15;--cx:-32px;--cy:-18px;}.ps-anim-confetti .c2{background:#38BDF8;--cx:30px;--cy:-20px;}.ps-anim-confetti .c3{background:#F472B6;--cx:-36px;--cy:12px;}.ps-anim-confetti .c4{background:#4ADE80;--cx:34px;--cy:14px;}.ps-anim-confetti .c5{background:#FB923C;--cx:-12px;--cy:-24px;}.ps-anim-confetti .c6{background:#A78BFA;--cx:14px;--cy:-24px;}',
      '.ps-card:hover .ps-anim-confetti i,.ps-card.selected .ps-anim-confetti i{animation:dsPsConfettiBurst 1.3s cubic-bezier(0.16,1,0.3,1) infinite;}',
      '@keyframes dsPsConfettiBurst{0%{transform:translate(-50%,-50%) scale(.4) rotate(0deg);opacity:0}20%{opacity:1}80%{transform:translate(calc(-50% + var(--cx)),calc(-50% + var(--cy))) scale(1) rotate(140deg);opacity:1}100%{transform:translate(calc(-50% + var(--cx)),calc(-50% + var(--cy) + 8px)) scale(.7) rotate(200deg);opacity:0}}',
      '@media (prefers-reduced-motion: reduce){#ds-prompt-drawer *{animation:none!important;transition:none!important;}}',
    ].join('\n');
    document.head.appendChild(style);
    stylesInjected = true;
  }

  function getCurrentDataset() {
    if (activeMode === 'favorites') {
      var allItems = DECK_PLANS.concat(INTENTS, CATALOG);
      var favItems = allItems.filter(function (it) {
        return favoriteIds.indexOf(it.id) !== -1;
      });
      return { categories: [{ id: 'all', label: '전체' }], items: favItems };
    }
    if (activeMode === 'intents') {
      var items = activeScope === 'deck' ? DECK_PLANS.concat(INTENTS) : INTENTS;
      return { categories: INTENT_CATEGORIES, items: items };
    }
    return { categories: CATALOG_CATEGORIES, items: CATALOG };
  }

  function matchesQuery(item, q, catLabelMap) {
    if (!q) return true;
    var catLbl = catLabelMap[item.category] || (item.category === 'deck' ? '전체 덱 구성' : '');
    return (
      item.title.toLowerCase().indexOf(q) !== -1 ||
      item.desc.toLowerCase().indexOf(q) !== -1 ||
      item.tag.toLowerCase().indexOf(q) !== -1 ||
      item.prompt.toLowerCase().indexOf(q) !== -1 ||
      catLbl.indexOf(q) !== -1
    );
  }

  function countForCategory(catId, items) {
    if (catId === 'all') return items.length;
    var n = 0;
    for (var i = 0; i < items.length; i++) {
      if (items[i].category === catId) n++;
    }
    return n;
  }

  function findItemById(id) {
    for (var d = 0; d < DECK_PLANS.length; d++) {
      if (DECK_PLANS[d].id === id) return DECK_PLANS[d];
    }
    for (var i = 0; i < INTENTS.length; i++) {
      if (INTENTS[i].id === id) return INTENTS[i];
    }
    for (var j = 0; j < CATALOG.length; j++) {
      if (CATALOG[j].id === id) return CATALOG[j];
    }
    return null;
  }

  function stopProp(el) {
    ['click', 'pointerdown', 'pointerup', 'mousedown', 'wheel'].forEach(function (ev) {
      el.addEventListener(ev, function (e) {
        e.stopPropagation();
      });
    });
  }

  function renderModes() {
    if (!drawerEl) return;
    var modesEl = drawerEl.querySelector('#ds-ps-modes');
    if (!modesEl) return;
    var q = searchQuery.trim().toLowerCase();
    var intentCats = {};
    INTENT_CATEGORIES.forEach(function (c) { intentCats[c.id] = c.label.toLowerCase(); });
    var catalogCats = {};
    CATALOG_CATEGORIES.forEach(function (c) { catalogCats[c.id] = c.label.toLowerCase(); });
    var allCats = Object.assign({}, intentCats, catalogCats);

    var favItems = DECK_PLANS.concat(INTENTS, CATALOG).filter(function (item) {
      return favoriteIds.indexOf(item.id) !== -1;
    });
    var favCount = q
      ? favItems.filter(function (item) { return matchesQuery(item, q, allCats); }).length
      : favItems.length;

    var intentPool = activeScope === 'deck' ? DECK_PLANS.concat(INTENTS) : INTENTS;
    var intentCount = q
      ? intentPool.filter(function (item) { return matchesQuery(item, q, intentCats); }).length
      : intentPool.length;
    var catalogCount = q
      ? CATALOG.filter(function (item) { return matchesQuery(item, q, catalogCats); }).length
      : CATALOG.length;

    var openCommentsCount = optsRef && optsRef.getOpenComments ? optsRef.getOpenComments().length : 0;

    modesEl.innerHTML = '';
    [
      { id: 'intents', label: '추천', badge: q && intentCount > 0 ? String(intentCount) : '' },
      { id: 'catalog', label: '전체 도감', badge: q && catalogCount > 0 ? String(catalogCount) : '' },
      { id: 'favorites', label: '★ 즐겨찾기', badge: favCount > 0 ? String(favCount) : '' },
    ].forEach(function (m) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ps-mode-btn' + (activeMode === m.id ? ' active' : '');
      btn.dataset.mode = m.id;
      var txt = document.createElement('span');
      txt.textContent = m.label;
      btn.appendChild(txt);
      if (m.badge) {
        var b = document.createElement('span');
        b.className = 'ps-mode-badge';
        b.textContent = m.badge;
        btn.appendChild(b);
      }
      btn.addEventListener('click', function () {
        if (activeMode === m.id) return;
        activeMode = m.id;
        activeCategory = 'all';
        renderModes();
        renderTabs();
        renderGrid();
        syncContext();
      });
      modesEl.appendChild(btn);
    });
  }

  function renderTabs() {
    if (!drawerEl) return;
    var tabsEl = drawerEl.querySelector('#ds-ps-tabs');
    tabsEl.innerHTML = '';
    var ds = getCurrentDataset();
    if (activeMode === 'favorites' || (activeMode === 'intents' && activeScope === 'deck')) {
      tabsEl.style.display = 'none';
      return;
    }
    tabsEl.style.display = 'flex';
    var activeBtnEl = null;
    ds.categories.forEach(function (cat) {
      var btn = document.createElement('button');
      btn.type = 'button';
      var isAct = activeCategory === cat.id;
      btn.className = 'ps-tab' + (isAct ? ' active' : '');
      btn.dataset.category = cat.id;
      btn.textContent = cat.label;
      btn.addEventListener('click', function () {
        activeCategory = cat.id;
        renderTabs();
        renderGrid();
      });
      if (isAct) activeBtnEl = btn;
      tabsEl.appendChild(btn);
    });
    if (activeBtnEl && activeBtnEl.scrollIntoView) {
      try {
        activeBtnEl.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      } catch (_) {}
    }
  }

  function updatePreview() {
    if (!drawerEl) return;
    var overlay = drawerEl.querySelector('#ds-ps-preview-overlay');
    var box = drawerEl.querySelector('#ds-ps-preview-box');
    var btn = drawerEl.querySelector('#ds-ps-preview-toggle');
    if (btn) btn.className = 'ps-opt-chip' + (previewOpen ? ' active' : '');
    if (overlay) overlay.style.display = previewOpen ? 'flex' : 'none';
    if (!previewOpen || !box) return;
    box.textContent = buildPromptText().text;
  }

  function toggleCardSelection(id) {
    var idx = selectedIds.indexOf(id);
    if (idx === -1) selectedIds.push(id);
    else selectedIds.splice(idx, 1);
    renderGrid();
    renderSelectedPills();
    updatePreview();
  }

  function renderGrid() {
    if (!drawerEl) return;
    var gridEl = drawerEl.querySelector('#ds-ps-grid');
    gridEl.innerHTML = '';
    gridEl.className = '';
    var ds = getCurrentDataset();
    var q = searchQuery.trim().toLowerCase();
    var catLabelMap = {};
    ds.categories.forEach(function (c) { catLabelMap[c.id] = c.label.toLowerCase(); });
    var filtered = ds.items.filter(function (item) {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      return matchesQuery(item, q, catLabelMap);
    });

    if (activeMode === 'intents' && activeScope !== 'deck' && !q) {
      var recWrap = document.createElement('div');
      recWrap.id = 'ds-ps-recipes';
      recWrap.className = 'ps-recipes';
      var recLbl = document.createElement('span');
      recLbl.className = 'ps-recipes-lbl';
      recLbl.textContent = '1클릭 조합';
      recWrap.appendChild(recLbl);
      QUICK_RECIPES.forEach(function (rec) {
        var isOn = rec.ids.every(function (rid) { return selectedIds.indexOf(rid) !== -1; });
        var rBtn = document.createElement('button');
        rBtn.type = 'button';
        rBtn.className = 'ps-recipe-btn' + (isOn ? ' active' : '');
        rBtn.dataset.recipeId = rec.id;
        rBtn.textContent = rec.label;
        rBtn.addEventListener('click', function () {
          if (isOn) {
            selectedIds = selectedIds.filter(function (id) { return rec.ids.indexOf(id) === -1; });
          } else {
            rec.ids.forEach(function (rid) {
              if (selectedIds.indexOf(rid) === -1) selectedIds.push(rid);
            });
          }
          renderGrid();
          renderSelectedPills();
          updatePreview();
        });
        recWrap.appendChild(rBtn);
      });
      gridEl.appendChild(recWrap);
    }

    if (filtered.length === 0) {
      var empty = document.createElement('div');
      empty.style.cssText = 'grid-column:span 2;text-align:center;padding:24px 12px;color:#94A3B8;font-size:12px;line-height:1.5;';
      empty.textContent =
        activeMode === 'favorites' && favoriteIds.length === 0
          ? '자주 쓰는 카드 왼쪽 상단의 ☆를 눌러 즐겨찾기에 모아 두세요.'
          : '검색 결과가 없습니다. 아래 입력칸에 원하는 표현을 직접 자유롭게 적어 지시할 수 있습니다.';
      gridEl.appendChild(empty);
      return;
    }

    filtered.forEach(function (item) {
      var card = document.createElement('div');
      card.setAttribute('role', 'button');
      card.tabIndex = 0;
      var isSel = selectedIds.indexOf(item.id) !== -1;
      var isFav = favoriteIds.indexOf(item.id) !== -1;
      card.className = 'ps-card' + (isSel ? ' selected' : '');
      card.dataset.id = item.id;
      card.title = item.title + (item.tag ? ' (' + item.tag + ')' : '') + ' — ' + item.desc;
      card.innerHTML =
        '<button type="button" class="ps-fav' + (isFav ? ' on' : '') + '" title="즐겨찾기">' + (isFav ? '★' : '☆') + '</button>' +
        '<span class="ps-chk">✓</span>' +
        '<div class="ps-thumb">' +
        item.thumbHtml +
        '</div>' +
        '<div class="ps-meta">' +
        '  <span class="ps-title"></span>' +
        '  <span class="ps-tag"></span>' +
        '</div>' +
        '<div class="ps-desc"></div>';
      card.querySelector('.ps-title').textContent = item.title;
      card.querySelector('.ps-tag').textContent = item.tag;
      card.querySelector('.ps-desc').textContent = item.desc;
      card.querySelector('.ps-fav').addEventListener('click', function (e) {
        e.stopPropagation();
        var fIdx = favoriteIds.indexOf(item.id);
        if (fIdx === -1) favoriteIds.push(item.id);
        else favoriteIds.splice(fIdx, 1);
        saveFavorites();
        renderModes();
        renderGrid();
      });
      card.addEventListener('click', function () {
        toggleCardSelection(item.id);
      });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleCardSelection(item.id);
        }
      });
      gridEl.appendChild(card);
    });
  }

  function updateFooterState() {
    if (!drawerEl) return;
    var savePinBtn = drawerEl.querySelector('#ds-ps-save-pin');
    var copyBtn = drawerEl.querySelector('#ds-ps-copy');
    var clearBtn = drawerEl.querySelector('#ds-ps-clear');
    var refBtn = drawerEl.querySelector('#ds-ps-ref-btn');
    var creativeBtn = drawerEl.querySelector('#ds-ps-creative-btn');
    var customEl = drawerEl.querySelector('#ds-ps-custom');
    var dataEl = drawerEl.querySelector('#ds-ps-data');

    if (refBtn) {
      refBtn.textContent = attachedRefs.length > 0 ? '참고 이미지 (' + attachedRefs.length + ')' : '+ 참고 이미지';
    }
    if (creativeBtn) {
      creativeBtn.className = 'ps-opt-chip' + (creativeMode ? ' on' : '');
      creativeBtn.textContent = creativeMode ? '고퀄 자유 연출 ON' : '고퀄 자유 연출';
    }

    var cmtNote = drawerEl.querySelector('#ds-ps-cmt-note');
    if (cmtNote) {
      var cData = getFilteredOpenComments();
      var activeCmtCount = includeComments
        ? cData.matching.filter(function (c) { return excludedCommentIds.indexOf(c.id) === -1; }).length
        : 0;
      if (activeCmtCount > 0) {
        cmtNote.textContent = '미해결 코멘트 ' + activeCmtCount + '건이 지시문에 자동 포함됩니다';
        cmtNote.style.display = 'block';
      } else {
        cmtNote.style.display = 'none';
      }
    }

    var n = selectedIds.length;
    if (savePinBtn && copyBtn) {
      if (pinTarget) {
        savePinBtn.style.display = 'inline-flex';
        savePinBtn.innerHTML = PIN_SVG + '<span>핀에 코멘트 저장</span>';
        copyBtn.textContent = '바로 복사';
        copyBtn.className = 'is-secondary';
      } else if (editingComment) {
        savePinBtn.style.display = 'inline-flex';
        savePinBtn.innerHTML = PIN_SVG + '<span>코멘트에 추가</span>';
        copyBtn.textContent = '바로 복사';
        copyBtn.className = 'is-secondary';
      } else {
        savePinBtn.style.display = 'none';
        copyBtn.className = '';
        copyBtn.textContent = n > 0 ? 'AI 지시문 복사 (' + n + '개 선택)' : 'AI 지시문 복사';
      }
    }

    if (clearBtn) {
      var hasAnything =
        n > 0 ||
        Boolean(pickedElementSpec) ||
        Boolean(pinTarget) ||
        Boolean(editingComment) ||
        creativeMode ||
        Boolean(customEl && customEl.value.trim()) ||
        Boolean(dataEl && dataEl.value.trim());
      clearBtn.style.display = hasAnything ? 'inline-flex' : 'none';
    }
  }

  function renderSelectedPills() {
    if (!drawerEl) return;
    var wrap = drawerEl.querySelector('#ds-ps-selected');
    wrap.innerHTML = '';
    selectedIds.forEach(function (id) {
      var item = findItemById(id);
      if (!item) return;
      var pill = document.createElement('span');
      pill.className = 'ps-sel-pill';
      var lbl = document.createElement('span');
      lbl.textContent = item.title;
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.textContent = '×';
      rm.title = '선택 해제';
      rm.addEventListener('click', function () {
        var idx = selectedIds.indexOf(id);
        if (idx !== -1) selectedIds.splice(idx, 1);
        renderGrid();
        renderSelectedPills();
        updatePreview();
      });
      pill.appendChild(lbl);
      pill.appendChild(rm);
      wrap.appendChild(pill);
    });
    updateFooterState();
  }

  function getTargetSlidesInfo() {
    var allSlides = optsRef && optsRef.getSlides ? optsRef.getSlides() : [];
    var info = optsRef && optsRef.getActiveSlideInfo ? optsRef.getActiveSlideInfo() : {};
    var curId = info.slideId || (allSlides[0] && allSlides[0].id) || '';
    if (activeScope === 'select') {
      var picked = [];
      for (var i = 0; i < allSlides.length; i++) {
        if (selectedSlideIds.indexOf(allSlides[i].id) !== -1) {
          picked.push({
            no: i + 1,
            id: allSlides[i].id,
            title: allSlides[i].title || allSlides[i].id,
            file: allSlides[i].file || 'slides/' + allSlides[i].id + '.html',
          });
        }
      }
      if (picked.length === 0 && curId) {
        return {
          allSlides: allSlides,
          targets: [
            {
              no: info.no || 1,
              id: curId,
              title: (allSlides[(info.no || 1) - 1] && allSlides[(info.no || 1) - 1].title) || curId,
              file: info.file || 'slides/' + curId + '.html',
            },
          ],
        };
      }
      return { allSlides: allSlides, targets: picked };
    }
    var curSlideMeta = null;
    for (var j = 0; j < allSlides.length; j++) {
      if (allSlides[j].id === curId) {
        curSlideMeta = allSlides[j];
        break;
      }
    }
    return {
      allSlides: allSlides,
      targets: [
        {
          no: info.no || 1,
          id: curId,
          title: (curSlideMeta && curSlideMeta.title) || curId || '현재 슬라이드',
          file: info.file || (curSlideMeta && curSlideMeta.file) || 'slides/',
          step: info.step || 0,
        },
      ],
    };
  }

  function getFilteredOpenComments() {
    var openComments = optsRef && optsRef.getOpenComments ? optsRef.getOpenComments() : [];
    var useAll = activeScope === 'deck' || commentScopeFilter === 'all';
    if (useAll) {
      return { all: openComments, matching: openComments.slice() };
    }
    var targetInfo = getTargetSlidesInfo();
    var targetIdSet = {};
    targetInfo.targets.forEach(function (t) {
      if (t.id) targetIdSet[t.id] = true;
    });
    var matching = openComments.filter(function (c) {
      return Boolean(targetIdSet[c.slideId]);
    });
    return { all: openComments, matching: matching };
  }

  function syncContext() {
    if (!drawerEl || !optsRef) return;
    var info = optsRef.getActiveSlideInfo ? optsRef.getActiveSlideInfo() : {};
    var slideNo = info.no || 1;
    var slideFile = info.file || 'slides/';
    var targetData = getTargetSlidesInfo();

    var curTarget = targetData.targets[0] || {};
    var rootPath = optsRef.studioCtx && optsRef.studioCtx.root ? optsRef.studioCtx.root + ' · ' : '';
    var scopeSel = drawerEl.querySelector('#ds-ps-scope-select');
    if (scopeSel) {
      var optSlide = scopeSel.querySelector('option[value="slide"]');
      var optSelect = scopeSel.querySelector('option[value="select"]');
      var optDeck = scopeSel.querySelector('option[value="deck"]');
      if (optSlide) optSlide.textContent = '#' + slideNo + ' 이 페이지';
      if (optSelect) optSelect.textContent = activeScope === 'select' ? '여러 장 (' + targetData.targets.length + '장)' : '여러 장 선택';
      if (optDeck) optDeck.textContent = '전체 덱 (' + (targetData.allSlides.length || 0) + '장)';
      scopeSel.value = activeScope;
      scopeSel.title =
        activeScope === 'deck'
          ? rootPath + '전체 덱 (' + (targetData.allSlides.length || 0) + '장 · deck.json + slides/*.html)'
          : activeScope === 'select'
          ? rootPath + targetData.targets.map(function (t) { return '#' + t.no + ' ' + t.file; }).join(', ')
          : rootPath + '#' + slideNo + ' ' + slideFile + ' (step ' + (info.step || 0) + ')';
    }

    var ctxEl = drawerEl.querySelector('#ds-ps-context');
    ctxEl.innerHTML = '';

    if (activeScope === 'select') {
      var pickerEl = document.createElement('div');
      pickerEl.id = 'ds-ps-page-picker';
      pickerEl.className = 'ps-page-picker';
      targetData.allSlides.forEach(function (s, idx) {
        var pill = document.createElement('button');
        pill.type = 'button';
        var isPicked = selectedSlideIds.indexOf(s.id) !== -1;
        var isCur = s.id === info.slideId;
        pill.className = 'ps-page-pill' + (isPicked ? ' active' : '') + (isCur ? ' cur' : '');
        pill.dataset.slideId = s.id;
        pill.title = '#' + (idx + 1) + ' ' + (s.title || s.id) + ' (' + s.file + ')';
        var span = document.createElement('span');
        span.textContent = '#' + (idx + 1) + ' ' + (s.title || s.id);
        pill.appendChild(span);
        pill.addEventListener('click', function () {
          var pIdx = selectedSlideIds.indexOf(s.id);
          if (pIdx === -1) selectedSlideIds.push(s.id);
          else if (selectedSlideIds.length > 1) selectedSlideIds.splice(pIdx, 1);
          if (optsRef.goToSlide) optsRef.goToSlide(idx, 0);
          syncContext();
        });
        pickerEl.appendChild(pill);
      });
      ctxEl.appendChild(pickerEl);
    }

    if (pinTarget) {
      var banner = document.createElement('div');
      banner.id = 'ds-ps-pin-banner';
      banner.className = 'ps-pin-banner';
      var pinFull = (pinTarget.label || '선택 영역') + ' (step ' + (pinTarget.step || 0) + ')';
      banner.title = '핀 위치 지정됨: ' + pinFull;
      var bTxt = document.createElement('div');
      bTxt.className = 'ps-pin-txt';
      bTxt.innerHTML = PIN_SVG + '<strong>핀 위치:</strong>';
      var bSpan = document.createElement('span');
      bSpan.textContent = pinFull;
      bTxt.appendChild(bSpan);
      var bCancel = document.createElement('button');
      bCancel.type = 'button';
      bCancel.textContent = '취소';
      bCancel.addEventListener('click', function () {
        pinTarget = null;
        if (optsRef.setPreviewPin) optsRef.setPreviewPin(null);
        syncContext();
      });
      banner.appendChild(bTxt);
      banner.appendChild(bCancel);
      ctxEl.appendChild(banner);
    } else if (editingComment) {
      var eBanner = document.createElement('div');
      eBanner.id = 'ds-ps-pin-banner';
      eBanner.className = 'ps-pin-banner';
      var editFull = (editingComment.label || editingComment.id) + ' — "' + (editingComment.note || '').slice(0, 28) + '"';
      eBanner.title = '코멘트 편집 중: ' + editFull;
      var eTxt = document.createElement('div');
      eTxt.className = 'ps-pin-txt';
      eTxt.innerHTML = PIN_SVG + '<strong>코멘트 편집:</strong>';
      var eSpan = document.createElement('span');
      eSpan.textContent = editFull;
      eTxt.appendChild(eSpan);
      var eCancel = document.createElement('button');
      eCancel.type = 'button';
      eCancel.textContent = '해제';
      eCancel.addEventListener('click', function () {
        editingComment = null;
        syncContext();
      });
      eBanner.appendChild(eTxt);
      eBanner.appendChild(eCancel);
      ctxEl.appendChild(eBanner);
    }

    if (activeScope === 'slide' && pickedElementSpec) {
      var extraRow = document.createElement('div');
      extraRow.className = 'ps-ctx-row';
      var extraLeft = document.createElement('div');
      extraLeft.className = 'ps-ctx-left';

      var elPill = document.createElement('span');
      elPill.className = 'ps-ctx-pill';
      var elTxt = document.createElement('span');
      elTxt.textContent = '선택 위치: ' + (pickedElementSpec.label || '선택 요소');
      var elClear = document.createElement('button');
      elClear.type = 'button';
      elClear.textContent = '×';
      elClear.title = '선택 요소 지우기';
      elClear.addEventListener('click', function () {
        pickedElementSpec = null;
        syncContext();
      });
      elPill.appendChild(elTxt);
      elPill.appendChild(elClear);
      extraLeft.appendChild(elPill);
      extraRow.appendChild(extraLeft);
      ctxEl.appendChild(extraRow);
    }

    updateFooterState();
    renderModes();
    if (activeMode === 'comments') renderGrid();
    updatePreview();
  }

  function buildPromptText() {
    var info = optsRef && optsRef.getActiveSlideInfo ? optsRef.getActiveSlideInfo() : {};
    var rootDir = optsRef && optsRef.studioCtx && optsRef.studioCtx.root ? optsRef.studioCtx.root : '';
    var targetData = getTargetSlidesInfo();
    var commentData = getFilteredOpenComments();
    var activeComments = includeComments
      ? commentData.matching.filter(function (c) {
          return excludedCommentIds.indexOf(c.id) === -1;
        })
      : [];
    var customText = drawerEl ? drawerEl.querySelector('#ds-ps-custom').value.trim() : '';
    var dataTextEl = drawerEl ? drawerEl.querySelector('#ds-ps-data') : null;
    var dataText = dataTextEl ? dataTextEl.value.trim() : '';

    var lines = [];
    if (rootDir) lines.push('발표자료 폴더: ' + rootDir);

    if (activeScope === 'deck') {
      lines.push('[수정 대상 범위 — 전체 덱 (총 ' + (targetData.allSlides.length || 0) + '장)]');
      lines.push('대상 파일: deck.json 및 slides/*.html 전체 구성/수정');
    } else if (activeScope === 'select') {
      lines.push('[수정 대상 페이지 (' + targetData.targets.length + '장) — 아래 지정 파일만 수정, 그 외 슬라이드 변경 금지]');
      targetData.targets.forEach(function (t) {
        lines.push('- #' + t.no + ' "' + t.title + '" -> ' + t.file);
      });
    } else {
      var cur = targetData.targets[0] || {
        no: info.no || 1,
        title: '현재 슬라이드',
        file: info.file || 'slides/',
        step: info.step || 0,
      };
      lines.push('[수정 대상 페이지 — 아래 지정 파일만 수정, 다른 슬라이드 변경 금지]');
      lines.push('- #' + cur.no + ' "' + cur.title + '" -> ' + cur.file + ' (현재 step ' + (cur.step || 0) + ')');
    }

    var activeSpec = activeScope === 'slide' ? (pinTarget || pickedElementSpec) : null;
    var hasSelected = selectedIds.length > 0;
    var hasCustom = Boolean(customText);
    var hasData = Boolean(dataText);
    var hasComments = activeComments.length > 0;
    var hasPicked = Boolean(activeSpec);
    var hasRefs = attachedRefs.length > 0;

    if (!hasSelected && !hasCustom && !hasData && !hasPicked && !hasComments && !hasRefs && !creativeMode) {
      lines.push('');
      lines.push(
        activeScope === 'deck'
          ? '위 발표자료 전체 구성을 기획·수정해 주세요: '
          : '위 지정 페이지(파일)만 수정해 주세요: '
      );
      return { text: lines.join('\n'), count: 0 };
    }

    var artDir = optsRef && optsRef.studioCtx ? optsRef.studioCtx.artDirection : null;
    if (artDir) {
      lines.push('');
      lines.push('[덱 아트 디렉션 기준]');
      if (typeof artDir === 'string') {
        lines.push(artDir);
      } else {
        if (artDir.persona) lines.push('- 페르소나/톤: ' + artDir.persona);
        if (artDir.visualMetaphor) lines.push('- 핵심 시각 메타포: ' + artDir.visualMetaphor);
        if (artDir.motionTempo) lines.push('- 모션 리듬: ' + artDir.motionTempo);
        if (artDir.avoid) lines.push('- 피할 요소: ' + artDir.avoid);
      }
    }

    if (creativeMode) {
      lines.push('');
      lines.push('[자유 창작 모드 — Creative Director Brief]');
      lines.push(
        '정형화된 카드 나열과 획일적 템플릿 틀에서 벗어나, 최고 수준의 아트 디렉터 관점으로 이 주제를 가장 인상적으로 보여줄 독창적인 HTML 전용 연출·레이아웃·모션을 직접 발명해 주세요.'
      );
      lines.push(
        '- 헤더 스타일 자유 전환 허용: <section data-header-style="band|minimal|floating|canvas"> 또는 data-layout="bleed"를 장표 성격에 맞게 자유롭게 선택하세요(canvas는 <h1 slot="title"> 생략 가능).'
      );
      lines.push(
        '- 슬라이드 전용 JS 자동 바인딩 허용: HTML 옆에 slides/<slug>.js(return { mount(sec, api) {}, onStep(sec, step, api) {}, unmount(sec) {} })를 두면 deck.json plugins[] 등록 없이 자동 번들·실행됩니다. Canvas 물리/파티클/제너레이티브 그래픽·고급 인터랙션에 적극 활용하세요(리스너/타이머/RAF는 api.onCleanup(fn)에 등록, api.isStill 시 정적 최종 프레임 렌더).'
      );
    }

    if (hasRefs) {
      lines.push('');
      lines.push('[참고 무드보드 이미지 — read_file로 직접 열어 시각 톤·레이아웃 리듬·여백 감각을 재해석하세요]');
      attachedRefs.forEach(function (ref) {
        lines.push('- ' + ref.relPath);
      });
    }

    if (hasPicked) {
      var r = activeSpec.rect || { x: 0, y: 0, w: 0, h: 0 };
      var isGoodPickedSel =
        optsRef && optsRef.isMeaningfulSelector && optsRef.isMeaningfulSelector(activeSpec.selector);
      lines.push(
        '선택 위치: ' +
          (activeSpec.label || '선택 영역') +
          (isGoodPickedSel ? ' | selector: ' + activeSpec.selector : '') +
          ' | 좌표(1920x1080): x=' +
          r.x +
          ', y=' +
          r.y +
          ', w=' +
          r.w +
          ', h=' +
          r.h +
          (activeSpec.text ? ' | text: "' + activeSpec.text + '"' : '')
      );
    }

    var needsCustomPlugin = false;
    if (hasSelected) {
      lines.push('');
      lines.push('[원하는 표현 / 수정 요청]');
      selectedIds.forEach(function (id, idx) {
        var item = findItemById(id);
        if (item) {
          lines.push(idx + 1 + '. [' + item.title + '] ' + item.prompt);
          if (item.prompt.indexOf('runtime/plugins/') !== -1) needsCustomPlugin = true;
        }
      });
    }
    if (customText.indexOf('runtime/plugins/') !== -1) needsCustomPlugin = true;

    if (hasData) {
      lines.push('');
      lines.push('[첨부 수치 데이터 — 아래 실제 수치·라벨로 정확히 시각화]');
      lines.push(dataText);
    }

    if (hasCustom) {
      lines.push('');
      lines.push('[추가 지시 사항]');
      lines.push(customText);
    }

    if (hasComments) {
      lines.push('');
      lines.push('[연동된 미해결 코멘트 (' + activeComments.length + '건)]');
      activeComments.forEach(function (c) {
        if ((c.note || '').indexOf('runtime/plugins/') !== -1) needsCustomPlugin = true;
        var cr = c.rect || { x: 0, y: 0, w: 0, h: 0 };
        var isGoodCmtSel = optsRef && optsRef.isMeaningfulSelector && optsRef.isMeaningfulSelector(c.selector);
        var locPart = c.label ? '위치: ' + c.label : 'rect(' + cr.x + ',' + cr.y + ',' + cr.w + ',' + cr.h + ')';
        lines.push(
          '- [' +
            c.id +
            '] ' +
            c.file +
            ' (step ' +
            c.step +
            ') | ' +
            locPart +
            ' | rect(' +
            cr.x +
            ',' +
            cr.y +
            ',' +
            cr.w +
            ',' +
            cr.h +
            ')' +
            (isGoodCmtSel ? ' | ' + c.selector : '') +
            ': ' +
            c.note
        );
      });
    }

    if (needsCustomPlugin && activeScope !== 'deck') {
      lines.push('');
      lines.push('[플러그인 예외 허용 — 커스텀 인터랙션 위젯 구현 시에만]');
      lines.push(
        '위젯 구현이 필요한 경우 runtime/plugins/<slug>.js 작성(window.DeckPlugins["<slug>"] = { mount(sec) {}, onStep(sec, step) {}, unmount(sec) {} })과 deck.json의 plugins[] 배열 및 해당 <section data-plugin="<slug>"> 등록만 추가로 허용됩니다(다른 슬라이드 파일 수정은 여전히 금지).'
      );
    }

    if (creativeMode) {
      lines.push('');
      lines.push('[2-Pass 시각 자가 비평 루프 — API 키 없이 최고 퀄리티 마감]');
      lines.push(
        '1차 작성 후 node cli/deck.mjs validate로 오류 0건을 통과하면, Playwright가 설치된 환경에서는 node cli/deck.mjs capture --slide <대상id> --all-steps를 실행하고 생성된 .deck-cache/captures/<id>-step*.png를 read_file로 직접 눈으로 확인하세요. 여백 균형·타이포 위계·대비·독창성(정적 PPT 같지 않은지)을 시니어 디자이너 눈으로 비평하고 1회 이상 폴리싱 후 다시 검증하세요.'
      );
    }

    lines.push('');
    lines.push(
      '공통 기준: deck.json 테마 CSS 변수(--canvas, --surface, --surface-dark, --ink, --accent, --ok, --warn, --hot)를 유지하고, 헤더 스타일(data-header-style="band|minimal|floating|canvas"), 배경·타이포·이징(runtime/base.css), 선언형 인터랙션(runtime/engine.js: data-tilt, data-spotlight, data-compare, data-tabs, data-progress-track, data-scramble, data-ripple, data-lightbox, data-confetti), 고급 Canvas/인터랙션용 slides/<slug>.js(return { mount(sec, api) {}, onStep, unmount })를 목적에 맞게 활용하세요. SVG 수치 라벨(.svg-label) 가림 방지와 ?still/인쇄 가독성 유지 후 validate로 오류 0건을 확인해 주세요.'
    );
    return { text: lines.join('\n'), count: selectedIds.length };
  }

  function createDrawer(opts) {
    optsRef = opts;
    injectStyles();

    drawerEl = document.createElement('aside');
    drawerEl.id = 'ds-prompt-drawer';
    drawerEl.innerHTML =
      '<div class="ps-head">' +
      '  <div class="ps-head-l">' +
      SPARKLE_SVG +
      '    <strong>AI 스튜디오</strong>' +
      '  </div>' +
      '  <div class="ps-head-r">' +
      '    <select id="ds-ps-scope-select" aria-label="수정 대상 범위">' +
      '      <option value="slide">이 페이지</option>' +
      '      <option value="select">여러 장 선택</option>' +
      '      <option value="deck">전체 덱</option>' +
      '    </select>' +
      '    <button type="button" id="ds-ps-close" class="ps-close">닫기</button>' +
      '  </div>' +
      '</div>' +
      '<div id="ds-ps-context" class="ps-ctx"></div>' +
      '<div class="ps-controls">' +
      '  <div id="ds-ps-modes" class="ps-mode-bar"></div>' +
      '  <input id="ds-ps-search" type="search" placeholder="원하는 효과·차트·레이아웃 검색..." />' +
      '  <div id="ds-ps-tabs" class="ps-tabs"></div>' +
      '</div>' +
      '<div class="ps-body">' +
      '  <div id="ds-ps-grid"></div>' +
      '  <div id="ds-ps-preview-overlay">' +
      '    <div class="ps-pv-head">' +
      '      <span>복사될 AI 지시문 전문</span>' +
      '      <button type="button" id="ds-ps-pv-close">닫기</button>' +
      '    </div>' +
      '    <pre id="ds-ps-preview-box"></pre>' +
      '  </div>' +
      '</div>' +
      '<div class="ps-foot">' +
      '  <div id="ds-ps-selected"></div>' +
      '  <div id="ds-ps-refs-bar"></div>' +
      '  <div id="ds-ps-cmt-note"></div>' +
      '  <input id="ds-ps-ref-file" type="file" accept="image/png,image/jpeg,image/webp" style="display:none;" />' +
      '  <div id="ds-ps-data-wrap"><textarea id="ds-ps-data" rows="2" placeholder="차트/표에 넣을 실제 수치나 CSV 데이터를 붙여넣으세요... (예: 1분기 120, 2분기 185)"></textarea></div>' +
      '  <textarea id="ds-ps-custom" rows="1" placeholder="바꾸고 싶은 내용을 편하게 적어주세요... (이미지 Ctrl+V 가능)"></textarea>' +
      '  <div class="ps-opt-row">' +
      '    <button type="button" id="ds-ps-ref-btn" class="ps-opt-chip" title="무드보드·레퍼런스 이미지 첨부 (+Ctrl+V)">+ 참고 이미지</button>' +
      '    <button type="button" id="ds-ps-data-toggle" class="ps-opt-chip" title="실제 차트/표 수치 붙여넣기">+ 수치</button>' +
      '    <button type="button" id="ds-ps-creative-btn" class="ps-opt-chip" title="고퀄 자유 연출: 템플릿 틀을 깨고 자유 헤더·slides/*.js·2-Pass 시각 점검 허용">고퀄 자유 연출</button>' +
      '    <button type="button" id="ds-ps-preview-toggle" class="ps-opt-chip" title="복사될 지시문 전문 확인">전문 보기</button>' +
      '    <button type="button" id="ds-ps-clear" class="ps-opt-chip" style="display:none;">비우기</button>' +
      '  </div>' +
      '  <div class="ps-foot-btns">' +
      '    <button type="button" id="ds-ps-save-pin" style="display:none;"></button>' +
      '    <button type="button" id="ds-ps-copy">AI 지시문 복사</button>' +
      '  </div>' +
      '</div>';

    stopProp(drawerEl);
    opts.rootUi.appendChild(drawerEl);

    drawerEl.querySelector('#ds-ps-close').addEventListener('click', close);

    var pvCloseBtn = drawerEl.querySelector('#ds-ps-pv-close');
    if (pvCloseBtn) {
      pvCloseBtn.addEventListener('click', function () {
        previewOpen = false;
        updatePreview();
      });
    }

    var scopeSelEl = drawerEl.querySelector('#ds-ps-scope-select');
    if (scopeSelEl) {
      scopeSelEl.addEventListener('change', function () {
        var nextScope = scopeSelEl.value;
        if (activeScope === nextScope) return;
        activeScope = nextScope;
        var curInfo = optsRef && optsRef.getActiveSlideInfo ? optsRef.getActiveSlideInfo() : {};
        if (activeScope === 'select' && selectedSlideIds.length === 0 && curInfo.slideId) {
          selectedSlideIds = [curInfo.slideId];
        }
        syncContext();
        renderModes();
        renderTabs();
        renderGrid();
      });
    }

    var creativeBtnEl = drawerEl.querySelector('#ds-ps-creative-btn');
    if (creativeBtnEl) {
      creativeBtnEl.addEventListener('click', function () {
        creativeMode = !creativeMode;
        if (creativeMode && optsRef && optsRef.showToast) {
          optsRef.showToast('고퀄 자유 연출 ON — 자유 헤더 + slides/*.js + 2-Pass 점검 포함');
        }
        updateFooterState();
        updatePreview();
      });
    }

    var tabsEl = drawerEl.querySelector('#ds-ps-tabs');
    if (tabsEl) {
      tabsEl.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          tabsEl.scrollLeft += e.deltaY;
          e.preventDefault();
        }
      }, { passive: false });
    }

    var searchInput = drawerEl.querySelector('#ds-ps-search');
    searchInput.addEventListener('input', function () {
      searchQuery = searchInput.value || '';
      renderModes();
      renderGrid();
    });

    var customInputEl = drawerEl.querySelector('#ds-ps-custom');
    customInputEl.addEventListener('input', function () {
      updateFooterState();
      updatePreview();
    });

    function renderRefsBar() {
      var bar = drawerEl.querySelector('#ds-ps-refs-bar');
      if (!bar) return;
      bar.innerHTML = '';
      attachedRefs.forEach(function (ref) {
        var chip = document.createElement('span');
        chip.className = 'ps-ref-chip';
        chip.title = ref.relPath;
        var img = document.createElement('img');
        img.src = ref.url;
        img.alt = ref.name;
        var lbl = document.createElement('span');
        lbl.textContent = ref.name;
        var del = document.createElement('button');
        del.type = 'button';
        del.textContent = '×';
        del.title = '참고 이미지 삭제';
        del.addEventListener('click', function () {
          fetch('/__api/refs', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: ref.name }),
          })
            .then(function (r) { return r.json(); })
            .then(function (d) {
              if (d && Array.isArray(d.refs)) attachedRefs = d.refs;
              renderRefsBar();
              updatePreview();
            })
            .catch(function () {});
        });
        chip.appendChild(img);
        chip.appendChild(lbl);
        chip.appendChild(del);
        bar.appendChild(chip);
      });
      updateFooterState();
    }

    function fetchRefs() {
      fetch('/__api/refs')
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d && Array.isArray(d.refs)) {
            attachedRefs = d.refs;
            renderRefsBar();
            updatePreview();
          }
        })
        .catch(function () {});
    }

    function uploadRefFile(file) {
      if (!file) return;
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
        if (optsRef && optsRef.showToast) optsRef.showToast('PNG / JPEG / WebP 이미지만 첨부할 수 있습니다.');
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        fetch('/__api/refs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: file.name || 'ref.png', dataUrl: reader.result }),
        })
          .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
          .then(function (res) {
            if (!res.ok) {
              if (optsRef && optsRef.showToast) optsRef.showToast(res.data.error || '참고 이미지 업로드 실패');
              return;
            }
            if (Array.isArray(res.data.refs)) attachedRefs = res.data.refs;
            renderRefsBar();
            updatePreview();
            if (optsRef && optsRef.showToast) optsRef.showToast('참고 이미지 첨부됨 (.deck/refs)');
          })
          .catch(function () {
            if (optsRef && optsRef.showToast) optsRef.showToast('참고 이미지 업로드 실패');
          });
      };
      reader.readAsDataURL(file);
    }

    var refBtnEl = drawerEl.querySelector('#ds-ps-ref-btn');
    var refFileEl = drawerEl.querySelector('#ds-ps-ref-file');
    if (refBtnEl && refFileEl) {
      refBtnEl.addEventListener('click', function () {
        refFileEl.value = '';
        refFileEl.click();
      });
      refFileEl.addEventListener('change', function () {
        if (refFileEl.files && refFileEl.files[0]) {
          uploadRefFile(refFileEl.files[0]);
        }
      });
    }
    customInputEl.addEventListener('paste', function (e) {
      var items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && /^image\/(png|jpeg|webp)$/.test(items[i].type)) {
          var imgFile = items[i].getAsFile();
          if (imgFile) uploadRefFile(imgFile);
          break;
        }
      }
    });
    fetchRefs();

    var dataToggleBtn = drawerEl.querySelector('#ds-ps-data-toggle');
    var dataWrapEl = drawerEl.querySelector('#ds-ps-data-wrap');
    var dataInputEl = drawerEl.querySelector('#ds-ps-data');
    if (dataInputEl) {
      dataInputEl.addEventListener('input', function () {
        updateFooterState();
        updatePreview();
      });
    }
    if (dataToggleBtn && dataWrapEl) {
      dataToggleBtn.addEventListener('click', function () {
        dataOpen = !dataOpen;
        if (dataOpen && previewOpen) {
          previewOpen = false;
          updatePreview();
        }
        dataWrapEl.style.display = dataOpen ? 'block' : 'none';
        dataToggleBtn.className = 'ps-opt-chip' + (dataOpen ? ' active' : '');
        if (dataOpen && dataInputEl) dataInputEl.focus();
      });
    }

    drawerEl.querySelector('#ds-ps-preview-toggle').addEventListener('click', function () {
      previewOpen = !previewOpen;
      if (previewOpen && dataOpen) {
        dataOpen = false;
        if (dataWrapEl) dataWrapEl.style.display = 'none';
        if (dataToggleBtn) dataToggleBtn.className = 'ps-opt-chip';
      }
      updatePreview();
    });

    function composePinNoteText() {
      var parts = [];
      selectedIds.forEach(function (id) {
        var item = findItemById(id);
        if (item) parts.push('[' + item.title + '] ' + item.prompt);
      });
      var customVal = drawerEl.querySelector('#ds-ps-custom').value.trim();
      if (customVal) parts.push(customVal);
      return parts.join('\n');
    }

    var savePinBtnEl = drawerEl.querySelector('#ds-ps-save-pin');
    if (savePinBtnEl) {
      savePinBtnEl.addEventListener('click', function () {
        var noteText = composePinNoteText();
        if (!noteText) {
          if (optsRef && optsRef.showToast) {
            optsRef.showToast('적용할 스튜디오 카드를 고르거나 메모를 입력해 주세요.');
          }
          return;
        }
        var cardsCopy = selectedIds.slice();
        if (pinTarget && optsRef && optsRef.createComment) {
          var targetCopy = pinTarget;
          optsRef
            .createComment({
              slideId: targetCopy.slideId,
              file: targetCopy.file,
              step: targetCopy.step || 0,
              selector: targetCopy.selector || '',
              label: targetCopy.label || '',
              rect: targetCopy.rect || { x: 0, y: 0, w: 0, h: 0 },
              text: targetCopy.text || '',
              note: noteText,
              studioCards: cardsCopy,
            })
            .then(function () {
              pinTarget = null;
              selectedIds = [];
              drawerEl.querySelector('#ds-ps-custom').value = '';
              if (optsRef.setPreviewPin) optsRef.setPreviewPin(null);
              includeComments = true;
              renderGrid();
              renderSelectedPills();
              syncContext();
              if (optsRef.showToast) optsRef.showToast('핀 코멘트에 스튜디오 지시 저장됨');
            })
            .catch(function (err) {
              if (optsRef.showToast) optsRef.showToast(err.message || '코멘트 저장 실패');
            });
          return;
        }
        if (editingComment && optsRef && optsRef.updateComment) {
          var prevNote = (editingComment.note || '').trim();
          var mergedNote = prevNote ? prevNote + '\n' + noteText : noteText;
          var prevCards = Array.isArray(editingComment.studioCards) ? editingComment.studioCards : [];
          var mergedCards = prevCards.concat(cardsCopy).filter(function (v, idx, arr) {
            return v && arr.indexOf(v) === idx;
          });
          optsRef
            .updateComment({
              id: editingComment.id,
              note: mergedNote,
              studioCards: mergedCards,
            })
            .then(function () {
              editingComment = null;
              selectedIds = [];
              drawerEl.querySelector('#ds-ps-custom').value = '';
              renderGrid();
              renderSelectedPills();
              syncContext();
              if (optsRef.showToast) optsRef.showToast('코멘트에 스튜디오 지시 추가됨');
            })
            .catch(function (err) {
              if (optsRef.showToast) optsRef.showToast(err.message || '코멘트 수정 실패');
            });
        }
      });
    }

    drawerEl.querySelector('#ds-ps-copy').addEventListener('click', function () {
      var built = buildPromptText();
      if (optsRef && optsRef.copyText) optsRef.copyText(built.text);
      if (optsRef && optsRef.showToast) {
        optsRef.showToast(
          built.count > 0
            ? '지시문 복사됨 (' + built.count + '개 표현 조합)'
            : activeScope === 'deck'
            ? '전체 덱 구성 지시문 복사됨'
            : '현재 슬라이드 수정 지시문 복사됨'
        );
      }
    });

    drawerEl.querySelector('#ds-ps-clear').addEventListener('click', function () {
      selectedIds = [];
      pickedElementSpec = null;
      pinTarget = null;
      editingComment = null;
      excludedCommentIds = [];
      dataOpen = false;
      previewOpen = false;
      if (dataWrapEl) dataWrapEl.style.display = 'none';
      if (dataToggleBtn) dataToggleBtn.className = 'ps-opt-chip';
      if (optsRef && optsRef.setPreviewPin) optsRef.setPreviewPin(null);
      drawerEl.querySelector('#ds-ps-custom').value = '';
      if (dataInputEl) dataInputEl.value = '';
      creativeMode = false;
      renderGrid();
      renderSelectedPills();
      syncContext();
      updatePreview();
    });

    renderModes();
    renderTabs();
    renderGrid();
    renderSelectedPills();
    syncContext();
  }

  function isOpen() {
    return Boolean(drawerEl && drawerEl.style.display === 'flex');
  }

  function open() {
    if (!drawerEl) return;
    if (optsRef && optsRef.onOpen) optsRef.onOpen();
    syncContext();
    drawerEl.style.display = 'flex';
  }

  function close() {
    if (!drawerEl) return;
    pinTarget = null;
    editingComment = null;
    if (optsRef && optsRef.setPreviewPin) optsRef.setPreviewPin(null);
    drawerEl.style.display = 'none';
    if (optsRef && optsRef.onClose) optsRef.onClose();
  }

  function toggle() {
    if (isOpen()) close();
    else open();
  }

  function setPickedElement(spec) {
    pickedElementSpec = spec || null;
    syncContext();
  }

  function onSlideChange(slideId) {
    if (pinTarget && pinTarget.slideId !== slideId) {
      pinTarget = null;
      if (optsRef && optsRef.setPreviewPin) optsRef.setPreviewPin(null);
      syncContext();
    }
  }

  function openForPin(targetInfo, draftNote) {
    if (!targetInfo) return;
    activeScope = 'slide';
    pinTarget = targetInfo;
    editingComment = null;
    pickedElementSpec = null;
    if (activeMode === 'comments') activeMode = 'intents';
    if (drawerEl && typeof draftNote === 'string' && draftNote.trim()) {
      drawerEl.querySelector('#ds-ps-custom').value = draftNote.trim();
    }
    if (optsRef && optsRef.setPreviewPin) optsRef.setPreviewPin(targetInfo);
    open();
    renderModes();
    renderTabs();
    renderGrid();
  }

  function openWithComment(comment) {
    includeComments = true;
    pinTarget = null;
    if (activeMode === 'comments') activeMode = 'intents';
    if (optsRef && optsRef.setPreviewPin) optsRef.setPreviewPin(null);
    if (comment && comment.id) {
      activeScope = 'slide';
      commentScopeFilter = 'scoped';
      editingComment = comment;
      var idx = excludedCommentIds.indexOf(comment.id);
      if (idx !== -1) excludedCommentIds.splice(idx, 1);
    } else {
      editingComment = null;
      commentScopeFilter = 'all';
    }
    previewOpen = true;
    open();
    renderModes();
    renderTabs();
    renderGrid();
  }

  window.DeckPromptStudio = {
    mount: function (opts) {
      if (drawerEl) return;
      createDrawer(opts || {});
    },
    open: open,
    openForPin: openForPin,
    openWithComment: openWithComment,
    onSlideChange: onSlideChange,
    close: close,
    toggle: toggle,
    isOpen: isOpen,
    syncContext: syncContext,
    setPickedElement: setPickedElement,
    getDeckPlans: function () {
      return DECK_PLANS.slice();
    },
    getIntents: function () {
      return INTENTS.slice();
    },
    getCatalog: function () {
      return CATALOG.slice();
    },
  };
})();
