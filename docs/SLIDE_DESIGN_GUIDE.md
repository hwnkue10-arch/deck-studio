# `SLIDE_DESIGN_GUIDE.md` — 로컬 HTML 슬라이드 제작 및 에이전트 작업 규약

이 문서는 `deck-studio` 프로젝트에서 개별 슬라이드 조각(`slides/*.html`)을 제작·수정할 때 CLI 에이전트와 작업자가 반드시 지켜야 하는 **시각 디자인·레이아웃·모션·검증 규약**입니다.  
빌드 도구(`cli/`, `runtime/`) 자체의 구현 명세는 [DESIGN_SPEC.md](DESIGN_SPEC.md)를 따르며, 이 문서의 규칙을 위해 런타임 코어나 타 슬라이드 파일을 임의로 변경하지 않습니다.

---

## 1. 에이전트 필수 작업 계약 (Workspace Rules)

1. **수정 반경 격리:** 사용자가 지정한 슬라이드 파일(`slides/<slug>.html`)만 읽고 수정합니다. 요청 없이 `runtime/` 코어(`base.css`, `engine.js` 등), `cli/`, `dist/`, 다른 슬라이드 파일을 건드리지 않습니다. (`runtime/plugins/*.js` 작성 및 `deck.json` `plugins[]` 등록은 명시적 요청이나 `[플러그인 예외 허용]` 지시가 있을 때만 허용됩니다.)
2. **에셋 단일 경로 규칙:** 이미지·폰트·영상은 `assets/images/`, `assets/fonts/`에 두고 HTML/CSS에서 `assets/images/파일명`(또는 `/assets/images/파일명`) 경로로만 참조합니다(`E10_BAD_ASSET_PATH`). 개발 소스(`slides/*.html`) 안에 `data:image/` 또는 `data:font/` Base64 문자열을 직접 삽입하지 않습니다(`W02_BASE64_IN_SRC`).
3. **스크립트 금지 & 노트 규격:**
   - 슬라이드 조각 안에 `<script>` 태그나 `on*=` 인라인 이벤트 핸들러를 넣지 않습니다(`E02_FORBIDDEN_TAG`). 모든 스텝 전환·강조·카운트업은 런타임의 선언형 속성(`data-s`, `data-dim`, `data-hi`, `data-go`, `.only`, `data-count`)으로 구현합니다.
   - 발표자 노트는 `<template class="slide-note">` 블록 안에 일반 텍스트(`말할 것` / `질문 대비`)로 작성합니다.
4. **수정 직후 검증 루프:**
   - 1단계: `node cli/deck.mjs validate`를 실행해 에러 `0`건을 확인합니다.
   - 2단계: Playwright가 설치된 환경에서는 `node cli/deck.mjs capture --slide <id> --all-steps`를 실행해 `.deck-cache/captures/`의 PNG와 `<id>-audit.json`(`overflowElements`, `clippedTextElements`, `brokenImages`, `missingFonts`, `consoleErrors`)을 확인하고, 1건이라도 발견되면 보정 후 재검증합니다.
5. **사실·출처 분리 원칙:** 실측값, 시뮬레이션 값, 가정값(설계 기준)을 섞어 쓰지 않습니다. 모든 `standard` 장표의 `<p slot="source">`에 수치의 근거와 조건을 1줄로 명시합니다(`W05_MISSING_SOURCE`).

---

## 2. 비주얼 아트 디렉션

### 2.1 비주얼 언어 및 커스텀 팔레트 원칙 (60-30-10 + 의미 4색 리듬)
`deck.json`의 `theme`에 정의된 **CSS 토큰(`--canvas`, `--surface`, `--ink`, `--muted`, `--line`, `--accent`, `--accent-2`, `--header-bg`, `--header-ink`, `--ok`, `--warn`, `--hot`, `--bad`)**과 컴파일러가 자동 파생해 주는 **확장 토큰(`--surface-dark`, `--surface-dark-2`, `--line-dark`, `--ink-on-dark`, `--muted-on-dark`, `--surface-tint`, `--accent-soft`)**이 최우선 기준입니다. 어두운 배경이나 연한 강조 카드에도 `#0B1222` 같은 고정 HEX 대신 파생 토큰을 사용해야 테마 전환 시 전체 덱이 일관되게 따라갑니다(`W16_HARDCODED_COLORS`).

**단색 도배 방지(60-30-10 + 의미 4색) 규약:**
- **비율 배분:** 중립 배경/여백(`--canvas`, `--line`) **60%** + 구조 카드/서피스(`--surface`, `--surface-dark`, `--surface-tint`) **30%** + 포인트 컬러(`--accent` + `--accent-2`) **10%**.
- **보조색 적극 분화:** 모든 강조 요소를 메인 `--accent` 하나로만 칠하지 말고, 흐름 보조에는 `--accent-2`, 정상·완료에는 `--ok`, 주의·지표 포인트에는 `--warn`, 병목·핫스팟에는 `--hot`, 오류·차단에는 `--bad`를 적극 배분합니다.
- **리듬 브레이크 & 입체 헬퍼:** 연속 4~5장의 밝은 장표 흐름에서는 핵심 전환 장표를 `var(--surface-dark)`로 반전시키거나, `.hero-wedge`(사선 표지), `.float-callout`(모서리 부유 카드), `.morph-card`(스텝 연동 카드 변형)를 활용해 평면적 박스 배치를 탈피합니다.

아래 7종은 `theme.visualLanguage`에서 바로 시작할 수 있는 **참고용 출발점 예시**이며, 이 목록에 얽매이지 않고 커스텀 테마(`custom`)와 조합해 자유롭게 변주합니다.

| 비주얼 언어 *(참고용 출발점)* | 적합한 발표 | 기본 팔레트 방향 |
| :--- | :--- | :--- |
| **`executive-cool-corporate`** *(기본)* | 기술·엔지니어링·프로젝트 결과 보고 | 딥 네이비 헤더(`#0B1D4A`), 쿨 그레이 캔버스(`#EDF1F6`), 로열 블루 액센트(`#1D4FBF`), 시안 하이라이트(`#38BDF8`) |
| **`swiss-editorial`** | 전략·아키텍처·논리 구조 중심 | 화이트/오프화이트 캔버스, 엄격한 헤어라인 그리드, 단일 원색 포인트 |
| **`technical-blueprint`** | 시스템 내부 구조·통신·하드웨어 제어 | 다크 슬레이트 캔버스, 모노스페이스 주소/수치, 시안·앰버 상태 색 |
| **`warm-consulting`** | 기획안·의사결정·비즈니스 제안 | 아이보리/웜그레이 배경, 차콜 잉크, 딥 버건디 또는 포레스트 액센트 |
| **`product-keynote`** | 제품 시연·비전·임팩트 중심 | 다크 풀블리드 배경, 대형 디스플레이 타이포, 시각 미디어 극대화 |
| **`data-first-minimal`** | 실험 결과·성능 벤치마크·통계 보고 | 중립 무채색 배경, 비교 대상 데이터 시리즈에만 의미 색상 배정 |
| **`industrial-hmi`** | 공정 관제·PLC/HMI·안전 시스템 | 다크 베젤 프레임, 상태 4색 고정(정상 녹색 `#15803D`, 주의 황색 `#D99A06`, 발열/경고 주황 `#E8590C`, 불량/위험 적색 `#D62828`) |

### 2.2 대비 및 타이포그래피
- **명도 대비:** 본문 텍스트와 UI 라벨은 WCAG AA **`4.5:1` 이상**, 대형 헤드라인(`36px+` 굵은 글씨)은 **`3:1` 이상**을 유지합니다. 밝은 노랑(`#F5B800`) 위에는 흰색 대신 짙은 네이비/다크 잉크(`#0B1D4A`, `#1B1400`)를 사용합니다.
- **한국어 조판:** `word-break: keep-all`, `font-synthesis: none`을 유지합니다.
- **수치 정렬:** KPI 숫자·표·타이머·계측값에는 `.num` 클래스(`font-variant-numeric: tabular-nums lining-nums`)와 모노스페이스(`var(--mono)`) 또는 디스플레이 폰트(`var(--disp)`)를 적용해 자릿수가 흔들리지 않게 합니다.
- **SVG 한글 폰트 & 라벨 가림 방지:** `runtime/base.css`가 `svg, svg text, svg tspan { font-family: var(--font); }`로 기본 잠금을 제공합니다(`W01_SVG_FONT`). SVG 차트에서 선/곡선이 수치 `<text>` 위를 덮어 가리지 않도록 **배경 그리드 → 막대 → 추세선(`.dr`/`.cm-loop`) → 노드 → 수치 `<text class="svg-label">`** 순서(마지막에 그리기)와 **선과 최소 `24px` 이상 이격**을 반드시 지킵니다(`W19_SVG_LABEL_OCCLUSION`). `.svg-label`은 런타임(`initSvgLabels()`)이 실제 배경색·글자 크기 비례 두께(`2~3.5px`)·선 근접 여부를 자동 계산해 필요한 곳에만 헤일로를 씌웁니다(`data-halo="on"|"none"`으로 수동 제어 가능).

### 2.3 안티-슬롭(Anti-Slop) 금지 목록
- **유니코드 이모지 금지:** 본문·배지·제목에 유니코드 이모지를 쓰지 않습니다(`W07_EMOJI_IN_SLIDE`). 아이콘이 필요하면 단색 인라인 SVG(`fill="none"`, `stroke="currentColor"`, `stroke-width="1.7~2.3"`)만 사용합니다.
- **장식 과잉 금지:** 의미 없는 네온 블러(`box-shadow` 과다 발광), 무지개 그라데이션, 모든 카드에 동일한 둥근 아이콘 배지를 기계적으로 복제하는 구성을 피합니다.
- **단조 설계도 박스 & "정적 PPT 복제" 금지:** 텍스트만 채운 균등 3열·4열 사각 카드를 반복하거나, PowerPoint로 그대로 옮겨도 똑같이 보일 정적인 장표를 만들지 마세요. HTML 덱의 존재 이유인 **실시간 SVG 경로 드로잉(`.dr`), 코멧 순환(`.cm-loop`), 지속 데이터 흐름(`.flow-dash`), 맥박 비콘(`.pulse-ring`), 스캔 빔(`.scan-beam`), 스포트라이트(`.spot`), SMIL 궤도 주행(`<animateMotion data-go>`), 숫자 카운트업(`data-count`)**을 시각 증거(도면·캡처·차트)와 결합해 **살아 움직이는 스위스 에디토리얼**로 설계합니다.

---

## 3. 1920×1080 레이아웃 규약

### 3.1 사전 1줄 배치 게이트 (작성 전 필수)
슬라이드 HTML 코드를 작성하기 전에 파일 최상단에 **1줄 레이아웃 주석**으로 구조와 스텝을 먼저 고정합니다(`W04_MISSING_LAYOUT_COMMENT`).

```html
<!-- LAYOUT: 60:40 비대칭 | 좌: Factory I/O 메인 검사 캡처 + 3-마커 SVG 경로 / 우: 3단계 카드(data-hi 0..2) | 하단: 출처 슬롯 -->
```

### 3.2 안전선과 풀블리드(`bleed`) 분리
- **표준 안전 영역 (`standard` 레이아웃, `1920×1080` 논리 픽셀 기준):**
  - 좌우 여백: `96px` (콘텐츠 폭 `1728px`)
  - 상단 헤더 밴드: `top: 0 ~ 168px` (구분선 `4px` 포함 `172px`) — 컴파일러가 `<h1 slot="title">`로부터 자동 조립
  - 본문 작업 영역: `top: 196px ~ 990px` (실사용 높이 `794px`, `.safe` 유틸리티 클래스 제공)
  - 하단 푸터 밴드: 구분선 `top: 1010px`, 출처/페이지 번호 `top: 1024px` — 컴파일러가 `<p slot="source">`와 `deck.json`으로부터 자동 조립
- **풀블리드 예외 (`data-layout="bleed"`):** 표지, 챕터 구분 장표, 최종 정리 장표, 전면 배경 이미지만 `0..1920 × 0..1080` 전체 영역을 사용할 수 있습니다. 이 경우에도 텍스트 블록은 안전선(`96px` 여백) 안쪽에 배치합니다.
- **오버플로 차단:** CSS Grid/Flex 레이아웃을 쓰는 컨테이너의 자식은 항상 `min-width: 0; min-height: 0;`을 적용해 긴 문자열이나 코드 블록이 박스를 뚫고 나가지 않게 합니다. 의도적으로 1920×1080 경계를 넘는 장식 요소에는 `data-allow-overflow`를 지정합니다.

### 3.3 3대 적응형 셸 & 연속 중복 금지
**연속된 두 장표에 동일한 셸·동일한 열 분할을 반복하지 않습니다.** 정보 성격에 따라 아래 3대 셸과 변형을 교차 배치합니다.

1. **비대칭 증거 + 해석 셸 (`60:40` 또는 `65:35`)**
   - 한쪽에 실제 화면 캡처·3D 라인 도면·터미널 출력·계기판 SVG를 크게 배치하고, 반대쪽에 번호가 매겨진 단계 카드나 원인→해결 대응 목록을 둡니다.
2. **상단 구조/흐름 + 하단 정량 스트립 셸**
   - 상단에 공정 화살표·시스템 아키텍처·전체 지도 SVG를 배치하고, 하단에 3~5개 핵심 KPI 또는 요약 결론 배너를 배치합니다.
3. **스포트라이트 / 드릴다운 셸**
   - 좌측에 고정 화면(HMI 베젤, 대시보드 내비게이션 탭)을 두고, 스텝(`data-hi` + `.only`)을 넘길 때마다 관심 영역 하이라이트(`.spot`)와 우측 확대 크롭·답변 패널이 연동 전환되게 구성합니다.

### 3.4 Copy Budget (텍스트 밀도 상한)
- **헤드라인 (`<h1 slot="title">`):** 1줄(`24~34자` 이내)로 결론을 직접 서술하고, 가장 중요한 구절 **1곳만** `<em>`으로 강조합니다.
- **최소 폰트 크기:**
  - 본문·카드 설명·표 셀: **`20px` 이상** (`22~26px` 권장)
  - 출처·푸터·보조 배지: **`18~20px` 하한** (`18px` 미만 선언 시 `W12_SMALL_FONT_SIZE`)
  - 핵심 수치·헤드라인: `48~80px`로 명확한 시각 위계 확보
- **카드 밀도:** 카드 1개당 제목 1줄 + 본문 2~3줄 이내로 제한합니다. 세부 설명·예외 조건·질문 대비 수치는 슬라이드 본문이 아니라 `<template class="slide-note">`로 내립니다.

### 3.5 여백 균형과 빈 카드 보완 *(권장 · 강제 아님)*
- 텍스트를 압축하다 보면 큰 카드·패널 가운데에 불균형한 빈 공간(Dead Space)이 휑하게 남을 수 있습니다.
- 이때 본문 설명 문장을 억지로 늘리기보다는, 주제·맥락에 맞는 **가벼운 기하학 인포그래픽(미니 도식·게이지·좌표 다이어그램·아이소타입·비례 바)이나 단색 SVG 아이콘·보조 지표 칩** 등으로 자연스럽게 보완하는 것을 **권장**합니다.
- **창의성·자율성 우선:** 이 지침은 강제 규칙이 아닙니다. 표지, 대형 인용구, 단일 차트 집중 장표처럼 **의도적 여백(Intentional Negative Space)**이 시각적으로 더 세련된 경우에는 억지로 요소를 채우지 않고 AI가 자유롭게 판단합니다.

---

## 4. 모션, 클릭-빌드 및 시각 포커스 규약

### 4.1 클릭-빌드 스텝 예산 및 상태 모델
- 장표당 `data-steps`는 **`0`~`3` 범위**를 권장합니다(`4` 초과 시 `W15_TOO_MANY_STEPS`).
- 클릭 1회당 청중이 따라가야 할 **논리적 변화 1가지**(예: 정상 경로 → 발열 격리 분기 → 재검사 분기)만 일으킵니다. 불릿 1줄마다 클릭을 강제하는 과도한 분절을 피합니다.
- 스텝 `0` 상태에서도 슬라이드의 기본 골격과 핵심 제목·배경 미디어는 바로 보여야 합니다(빈 화면에서 클릭해야 내용이 뜨는 구조 금지).
- **엔진 상태 평가 규칙 (요약):**
  - `data-s="k"`: `step >= k`일 때 `.in` 부여 (모션 클래스 요소에서 생략 시 `k = 0`).
  - `data-hi="0"`, `data-hi="1-2,4"`: 해당 스텝 범위에서 `.hi` 부여.
  - `data-dim="0-1"`, `data-dim="0,2"`: 해당 스텝 범위에서 `.dim`(`opacity: 0.45`) 부여.
  - **결합 우선순위:** `보임 = (data-s 충족) AND (NOT .only OR .hi)`. 요소가 보일 때만 `.dim`이 적용되며, 같은 스텝에 `data-hi`와 `data-dim`이 겹치면 `.hi`가 이깁니다(`W06_HI_DIM_OVERLAP` 경고이므로 겹치지 않게 작성하세요).

### 4.2 HTML/SVG 전용 모션 도구 (`.dr` / `.cm` / `.cm-loop` / `.flow-dash` / `.pulse-ring` / `.scan-beam` / `.float-y` / `.shimmer`)
HTML 덱이 정적 PPT와 차별화되는 핵심 수단입니다. 장표당 **과도한 산만함을 피하되 1~2종의 목적 있는 움직임**을 설계해 정보 흐름·상태·인과관계를 직관적으로 보여주세요.

- **`.dr` (경로 그리기):** `<path class="dr" pathLength="1" ...>` 형태로 지정(`E12_MISSING_PATH_LENGTH`)하면 `initRoutes()`가 실제 경로 길이에 맞춰 그리기 시간(`--draw-ms`, `420~900ms`)을 자동 계산합니다.
- **`.cm` / `.cm-loop` (흐름 코멧 광선):** `pathLength="1"`과 `data-for-dr="<본선 id>"`를 지정합니다(`.cm`은 1회 통과, `.cm-loop`은 주기적 무한 순환). `prefers-reduced-motion`, `?still`, `@media print`에서는 자동 숨김 처리됩니다.
- **`.flow-dash` / `.flow-dash-rev` (지속 점선 흐름):** 파이프라인·버스·네트워크 `<path>`나 `<line>`에 적용하면 데이터가 실시간 흐르는 듯 대시가 무한 이동합니다(`--flow-ms`, `--flow-dash` 커스터마이즈 가능).
- **`.pulse-ring` / `.breathe` / `.float-y` (상태 비콘·부유 연출):** 라이브 거점·경보 핀에 `.pulse-ring` 동심원 맥박을, 핵심 카드·베젤에 미세한 부유(`.float-y`)나 맥동(`.breathe`)을 부여할 수 있습니다.
- **`.scan-beam` / `.shimmer` (관제 스캔 빔·광택):** 다크 모니터/HMI 베젤 안에 `<div class="scan-beam"></div>`을 넣거나 강조 카드에 `.shimmer`를 얹어 라이브 화면감을 살립니다.
- **배경 분리 밑선(`.dr-halo`) & 번호 핀(`.mk-pin`):** 복잡한 사진·도면 위에 선이 묻힐 때 `.dr-halo`(`stroke-width = 본선 + 6px`)를 깔고, 주요 거점에 `<span class="mk-pin">1</span>` 또는 SVG `<circle>` 번호 마커를 연결합니다.
- **후속 요소 — `.arr` 및 `.after-dr`:**
  - `.arr`: 본선 끝에 붙는 화살촉 등에 사용하며, `data-for-dr="<본선 id>"`를 지정하면 본선 그리기가 끝난 직후(`--arr-ms = drawMs`) 페이드인합니다.
  - `.after-dr`: 특정 경로가 완전히 그려진 뒤 등장해야 하는 라벨·콜아웃에 `data-after-dr="<본선 id>"`를 지정합니다(`E13_DANGLING_REF`). 뒤로가기 시에는 지연 없이 즉시 복귀합니다.
- **라이브 돋보기 줌(`Z` 키):** 발표·프리뷰 중 어느 위치에서나 `Z` 키를 누르면 커서 좌표를 중심으로 슬라이드를 **2× 확대**해 세부 도면·코드를 설명할 수 있습니다.
- **방향 연동 페이지 전환 (`data-transition`):** `<section data-transition="fade|slide|lift|zoom|wipe|blur|none">` 또는 `deck.json`의 `transition` / `slides[].transition`으로 앞·뒤 이동 방향에 맞는 7종 슬라이드 전환을 지정할 수 있습니다. 모든 장표를 하나의 전환으로 통일하기보다 **표지 진입(`zoom`), 전개(`slide`·`lift`), 챕터 전환(`wipe`), 결론(`blur`)**처럼 2~3종을 스토리 리듬에 맞춰 절제되게 조합하는 것을 권장합니다.

### 4.2.1 내장 배경·타이포·선언형 인터랙션 (`base.css` & `engine.js`)
커스텀 `runtime/plugins/*.js`를 새로 작성하지 않고도 HTML 클래스·속성만으로 바로 작동하는 공식 내장 부품입니다(`?still`/인쇄 시 자동 정적 복원):
- **배경 레이어 (`position:absolute; inset:0; z-index:0`):** `.bg-mesh`, `.bg-aurora`, `.bg-dot-grid`, `.bg-grain`, `.bg-beams`, `.bg-blob`, `.bg-glow-orb`, `.bg-particles`, `.bg-starfield`
- **키네틱 타이포·미디어·버튼:** `.txt-mask`, `.txt-blur`, `.txt-track`, `.txt-highlight`, `.txt-shimmer`, `.txt-typewriter`, `.txt-flip`, `.txt-wave`, `.txt-glitch`, `.txt-flap`, `.txt-marquee`, `.img-kenburns`, `.img-halftone`, `.glass-card`, `.glass-btn`, `.btn-roll`, `.btn-fill`
- **이징 토큰:** `--ease-expo`, `--ease-spring`, `--ease-bounce`, `--ease-back-in` (클래스 `.ease-*`)
- **엔진 내장 선언형 인터랙션 (`data-*`):**
  - `data-tilt` / `data-spotlight`+`data-spot-card` (마우스 3D 틸트·스포트라이트)
  - `.ds-compare[data-compare="50"]` (`.ds-compare-before`, `.ds-compare-after`, `.ds-compare-handle`, `input.ds-compare-range` — 드래그 전후 비교)
  - `[data-tabs]` + `[data-tab-btn="key"]` / `[data-tab-panel="key"]` (클릭 탭 스위처)
  - `data-progress-track`(`data-track-fill`/`data-track-marker`/`data-track-stop` — 장표 전환 연동 진행 트랙)
  - `data-scramble` (진입/클릭 텍스트 디코딩) · `data-ripple` / `data-magnetic` (클릭 물결·자석) · `data-lightbox` (클릭 확대 모달) · `data-confetti` (축하 파티클)
- **헤더 스타일 4종 (`chrome.headerStyle` / `data-header-style`):** `band`(기본 네이비 바), `minimal`(투명+얇은 선 미니멀 잡지형), `floating`(둥근 유리 캡슐), `canvas`(상단 바 없는 자유 캔버스, `<h1 slot="title">` 생략 가능).
- **슬라이드 전용 JS 자동 바인딩 (`slides/<slug>.js`):** HTML과 같은 이름의 `.js` 파일을 두고 `return { mount(sec, api) {}, onStep(sec, step, api) {}, unmount(sec) {} }`를 반환하면 `deck.json` `plugins[]` 등록 없이 자동 번들·마운트됩니다(`api.onCleanup(fn)`으로 리스너/타이머 정리, `api.isStill` 정적 대응).
- **로컬 폰트 프리셋 번들러:** `node cli/deck.mjs fonts <pretendard|suit|paperlogy|pretendard-mono>`로 `.woff2`를 `assets/fonts/`에 내려받고 `deck.json` `fonts[]`에 자동 등록해 오프라인에서도 고품질 타이포를 유지합니다.
- **2-Pass 시각 자가 비평 루프:** `validate` 통과 후 Playwright가 있으면 `capture --slide <id> --all-steps` PNG를 직접 눈으로 확인하고 여백·위계·대비·독창성을 1회 이상 폴리싱합니다.

### 4.3 눈이 편한 포커스 4종
강조를 위해 빠른 깜빡임(`blink`)이나 과도한 블러를 쓰지 않고 아래 4가지 패턴 중 하나를 선택합니다.

| 패턴 | 런타임 속성 / 클래스 | 사용 상황 |
| :--- | :--- | :--- |
| **Dim & Hold** | `data-dim="1-2"` | 이전/비활성 단계 경로·블록을 `opacity: 0.45`로 낮춰 현재 단계만 또렷하게 유지 |
| **Border & Ring** | `data-hi="1"` + `.hi` | 현재 설명 중인 단계 카드·마커에 액센트 테두리와 얕은 외곽 링 적용 |
| **Spotlight Frame** | `.spot` + `section[data-step="K"]` | HMI·대시보드 화면 내 특정 영역만 밝히고 나머지를 암막 처리하며 우측 확대 영역과 연결 |
| **Exclusive Swap** | `.only` + `data-hi="K"` | 동일 좌표에서 스텝별 캡처·답변 교체 (**인쇄용 대표 1개에 `data-print-show="1"` 필수**, `W13_PRINT_SHOW_COUNT`) |

### 4.4 SMIL 및 카운터 규칙
- SVG `<animate>` / `<animateMotion>`에 `data-go="K"`를 붙일 때는 페이지 로드 시 자동 재생되지 않도록 반드시 **`begin="indefinite"`**를 함께 적습니다(`E05_SMIL_AUTOPLAY`).
- 숫자 카운트업(`data-count="43.8" data-dec="1"`) 요소는 초기 HTML 텍스트에도 최종값(`43.8`)을 그대로 적어 `?still` 캡처·인쇄·스크린 리더에서 빈 값이 보이지 않게 합니다(`W11_COUNT_MISMATCH`).

---

## 5. 표준 슬라이드 조각 템플릿

새 슬라이드(`slides/<slug>.html`)를 작성할 때 아래 두 템플릿을 기본 골격으로 사용합니다.  
`standard` 레이아웃에서는 `<header>`와 `<footer>`를 직접 작성하지 않고 **`<h1 slot="title">`**과 **`<p slot="source">`**만 선언하면 컴파일러가 자동 조립합니다.

### 5.1 `standard` 레이아웃 템플릿 (중립 기본 골격)
```html
<!-- LAYOUT: 2단 중립 골격 | 주제에 맞게 비율·배치·색상을 자유롭게 재구성 -->
<style>
  /* 컴파일러가 section[data-slide-id="<id>"]로 자동 스코프 격리함 */
  .two-col {
    display: grid;
    grid-template-columns: 1.2fr 1fr;
    gap: 36px;
  }
  .panel {
    background: #FFFFFF;
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 32px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 16px;
  }
  .panel h2 { font-size: 28px; margin: 0; }
  .panel p { font-size: 22px; margin: 0; line-height: 1.55; color: var(--muted); }
</style>

<section data-steps="1">
  <h1 slot="title">한 줄 결론을 쓰고 <em>핵심어 한 곳만</em> 강조합니다</h1>
  <p slot="source">측정 일자 · 운전 조건 · 기준 명시</p>

  <!-- 본문 안전 영역 (.safe: left 96px, top 196px, 1728x794px) -->
  <div class="safe two-col">
    <div class="panel fu" data-s="0">
      <h2>핵심 시각 자료 영역</h2>
      <p>주제에 맞는 차트, 이미지, 표, 타임라인 등을 배치합니다.</p>
    </div>

    <div class="panel fu" data-s="1">
      <h2>핵심 인사이트 요약</h2>
      <p>수치는 <span class="num">24.5%</span>처럼 단위와 조건을 명확히 표기합니다.</p>
    </div>
  </div>
</section>

<template class="slide-note">
말할 것
이 장표에서 청중에게 전달할 3~4문장의 구어체 발표 대본을 적습니다.

질문 대비
본문에 생략한 상세 수치, 예외 조건, 측정 범위, 한계점을 적습니다.
</template>
```

### 5.2 `bleed` 레이아웃 예시 (표지 / 챕터 구분)
```html
<!-- LAYOUT: 풀블리드 표지 | 전면 다크 배경 + 좌측 안전선(96px) 타이포 블록 -->
<style>
  .cover {
    position: relative; width: 100%; height: 100%;
    background: #0B1222; color: #F8FAFC;
    padding: 168px 96px 120px;
    display: flex; flex-direction: column; justify-content: flex-end;
  }
  .cover h1 { font-size: 76px; line-height: 1.15; margin: 0 0 24px; }
  .cover p { font-size: 28px; color: #94A3B8; margin: 0; }
</style>

<section data-layout="bleed" data-footer="off" data-steps="0">
  <div class="cover">
    <h1 class="fu" data-s="0">배터리 팩 후공정 디지털 트윈</h1>
    <p class="fu" data-s="0" style="--d:120ms">실시간 제어 연동 및 열화상 격리 아키텍처</p>
  </div>
</section>
```

---

## 6. 브라우저 코멘트 처리 워크플로

사용자가 프리뷰 화면(`deck dev`)에서 `C` 키로 요소별 코멘트를 남기면 `.deck/comments.json`에 기록됩니다. 에이전트는 아래 순서로 처리합니다.

1. `node cli/deck.mjs comments`를 실행해 `open` 상태 코멘트 목록(`file`, `step`, `selector`, `rect`, `note`)을 확인합니다.
2. 각 코멘트의 `file`에 명시된 슬라이드 파일만 수정합니다.
3. `node cli/deck.mjs validate` (및 가능 시 `capture`)로 오류 `0`건을 확인합니다.
4. 수정이 반영된 항목만 `node cli/deck.mjs comments resolve <id...>`로 해결 처리합니다.

---

## 7. 완료 전 자가 점검 체크리스트

`deck validate`와 `deck capture`가 통과한 뒤에도 아래 항목을 최종 점검합니다.

- [ ] **레이아웃 다양성:** 직전 슬라이드와 동일한 셸·열 분할을 그대로 복제하지 않았는가?
- [ ] **시각 증거 우선:** 텍스트 박스 나열 대신 도면·캡처·차트·계기판·타임라인 중 하나가 중심에 있는가?
- [ ] **가독성 및 여백:** `1920×1080` 캡처 PNG를 축소해 봤을 때 본문(`20px+`)이 뭉개지거나 경계(`96px` 좌우, `1010px` 하단)에 닿지 않는가? (`W12_SMALL_FONT_SIZE`, `capture` 감사 확인)
- [ ] **인쇄 대표 상태:** `.only` 전환을 쓴 장표에 `data-print-show="1"`이 정확히 1개 지정되어 있는가? (`W13_PRINT_SHOW_COUNT`)
- [ ] **출처·사실 구분:** 실측값·시뮬레이션 값·기준값이 혼동 없이 `<p slot="source">`와 `<template class="slide-note">`에 구분되어 있는가? (`W05_MISSING_SOURCE`)
- [ ] **안티-슬롭 및 디자인 감사 규약 준수:** 유니코드 이모지(`W07`), 임의 `<script>`(`E02`), Base64 삽입(`W02`), 고정 HEX 과다 사용(`W16_HARDCODED_COLORS`), 시각 매체 없는 텍스트 과밀(`W17_TEXT_HEAVY_SLIDE`, `W18_COPY_BUDGET`)이 0건인가?
- [ ] **인터랙션 제어 분리:** 슬라이드 플러그인(`runtime/plugins/`) 내부의 클릭/입력 요소에 `data-interactive`를 붙여 발표 중 페이지가 넘어가지 않도록 처리했는가?
