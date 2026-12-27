# `AGENTS.md` — `deck-studio` 에이전트 작업 규약

상세한 시각 디자인·레이아웃·모션·슬롯 규약은 [SLIDE_DESIGN_GUIDE.md](SLIDE_DESIGN_GUIDE.md)를 따릅니다.

## 1. 수정 반경 및 금지 사항
- 사용자가 지정한 슬라이드 파일(`slides/<slug>.html`)만 읽고 수정합니다. (지시문에 `[수정 대상 범위 — 전체 덱]`이 명시된 경우에만 전체 슬라이드 및 `deck.json`을 다룹니다.)
- `runtime/` 코어 파일(`base.css`, `engine.js` 등), `cli/`, `dist/`, 다른 슬라이드 파일은 요청 없이 수정하지 않습니다.
- 슬라이드 내부에 `<script>`, `on*=` 인라인 핸들러, `data:image/`·`data:font/` Base64 문자열, `<section>`의 `display: none`을 넣지 않습니다.
- `runtime/plugins/` 생성 및 `deck.json` `plugins[]` 등록은 사용자의 명시적 요청 또는 `[플러그인 예외 허용]` 지시가 있을 때만 수행합니다. (단, 탭·전후 비교·3D 틸트·스포트라이트·진행 트랙·스크램블·리플·라이트박스·컨페티는 `engine.js` 내장 `data-*` 속성으로 우선 구현하며, 고급 `<canvas>`·물리·시뮬레이션은 **`slides/<slug>.js` 자동 바인딩**을 사용할 수 있습니다.)
- **헤더 스타일 4종 & 아트 디렉션:** `deck.json`의 `chrome.headerStyle` 또는 슬라이드별 `data-header-style="band|minimal|floating|canvas"`로 상단 바 틀에서 자유롭게 벗어날 수 있습니다(`canvas`는 `<h1 slot="title">` 생략 가능). `deck.json`의 `artDirection`과 `.deck/refs/` 참고 이미지가 있으면 먼저 읽고 덱 전체의 시각 언어를 통일합니다.

## 2. 에셋, 색상 리듬 및 HTML 전용 모션
- 이미지·폰트·영상은 `assets/images/`, `assets/fonts/`에 두고 `assets/images/파일명` 경로로만 참조합니다.
- **60-30-10 + 파생 테마 & 의미 4색 원칙:** 고정 `#HEX` 남용(`W16`)을 피하고 `var(--canvas)`, `var(--surface)`, `var(--surface-dark)`, `var(--surface-dark-2)`, `var(--surface-tint)`, `var(--accent-soft)`, `var(--ink)`, `var(--ink-on-dark)`, `var(--accent)`, `var(--accent-2)`, 의미 4색(`var(--ok)`, `var(--warn)`, `var(--hot)`, `var(--bad)`)을 역할에 맞게 배분합니다.
- **PPT 불가 HTML 모션 · 내장 배경/타이포 · 선언형 인터랙션:** 단순 목록 나열(`W17`/`W18`) 대신 아래 내장 프리미티브를 적극 활용합니다.
  - **SVG/레이어 모션:** `.dr`, `.cm-loop`, `.flow-dash`, `.pulse-ring`, `.scan-beam`, `.hero-wedge`, `.float-callout`, `.morph-card`, `<animateMotion data-go="K" begin="indefinite">`, `.svg-label`(항상 선보다 마지막에 그려 가림 방지 `W19`)
  - **배경 레이어 (`runtime/base.css`):** `.bg-mesh`, `.bg-aurora`, `.bg-dot-grid`, `.bg-grain`, `.bg-beams`, `.bg-blob`, `.bg-glow-orb`, `.bg-particles`, `.bg-starfield`
  - **타이포·미디어·이징 (`runtime/base.css`):** `.txt-mask`, `.txt-blur`, `.txt-track`, `.txt-highlight`, `.txt-shimmer`, `.txt-typewriter`, `.txt-flip`, `.txt-wave`, `.txt-glitch`, `.txt-flap`, `.txt-marquee`, `.img-kenburns`, `.img-halftone`, `.glass-card`, `.glass-btn`, `.btn-roll`, `.btn-fill`, `--ease-expo/spring/bounce/back-in`
  - **선언형 인터랙션 (`runtime/engine.js`, 별도 JS 불필요):** `data-tilt`, `data-spotlight`+`data-spot-card`, `data-compare`(`.ds-compare`), `data-tabs`+`data-tab-btn`/`data-tab-panel`, `data-progress-track`(`data-track-fill`/`data-track-marker`/`data-track-stop`), `data-scramble`, `data-ripple`, `data-magnetic`, `data-lightbox`, `data-confetti` (그 외 커스텀 제어에는 `data-interactive`)
  - **전환 효과:** `data-transition="fade|slide|lift|zoom|wipe|blur|none"` (또는 `deck.json` `transition`)
- **여백 균형 *(권장)*:** 카드·패널 내부가 텍스트 요약으로 과도하게 비어 보일 때는 문장을 늘리기보다 맥락에 맞는 기하학 인포그래픽·미니 도식·단색 SVG 아이콘 등으로 자연스럽게 보완하는 것을 권장합니다(단, 의도적 여백이 효과적인 표지·미니멀 장표에서는 자유롭게 판단).
- **슬라이드 전용 JS 자동 바인딩 (`slides/<slug>.js`, `plugins[]` 등록 불필요):** HTML 옆에 같은 이름의 `.js` 파일을 두고 `return { mount(sec, api) {}, onStep(sec, step, api) {}, unmount(sec) {} }` 객체를 반환하면 컴파일러가 `dev`·`build` 모두에 자동 번들합니다. 이벤트/RAF/타이머는 `api.onCleanup(fn)`에 등록하고, `api.isStill` / `api.reducedMotion()` 시 정적 최종 프레임을 렌더합니다.
- **2-Pass 시각 자가 비평 루프 *(자유 창작 · 권장)*:** `validate` 통과 후 Playwright가 설치된 환경에서는 `node cli/deck.mjs capture --slide <id> --all-steps`를 실행해 `.deck-cache/captures/<id>-step*.png`를 직접 열어 여백·타이포·대비·독창성을 1회 비평·폴리싱하고 재검증합니다.
- 발표자 노트는 `<template class="slide-note">`에 일반 텍스트로 작성합니다.

## 3. 수정 직후 검증 루프
1. 슬라이드 수정 직후 `node cli/deck.mjs validate`를 실행해 에러 `0`건을 확인합니다.
2. Playwright가 설치된 환경에서는 `node cli/deck.mjs capture --slide <id> --all-steps`를 실행해 PNG와 `audit.json`의 오버플로·잘림·콘솔 에러를 확인하고 보정합니다.

## 4. 브라우저 코멘트 처리 워크플로
1. `node cli/deck.mjs comments`로 미해결 코멘트(`status: open`)를 조회합니다.
2. 코멘트가 가리키는 `file`의 슬라이드만 수정합니다.
3. `node cli/deck.mjs validate` 통과 후 `node cli/deck.mjs comments resolve <id...>`로 해결 처리합니다.
