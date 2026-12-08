# `deck-studio` 구현 설계서 (`DESIGN_SPEC.md`)

이 문서는 **단방향 파일 분할 프리뷰 + 단일 HTML 컴파일러(`deck-studio`)**의 전체 구현 명세입니다.  
코어 서버, 컴파일러, CLI, 런타임은 **Node.js v20+ 순수 ESM(외부 npm 의존성 0개)**으로 구현하며, 헤드리스 시각 자동 검증(`capture`) 단계에서만 선택적으로 Playwright를 연결합니다.  
개별 장표의 시각 디자인·레이아웃·모션 규약은 [SLIDE_DESIGN_GUIDE.md](SLIDE_DESIGN_GUIDE.md)를 따릅니다.

---

## 1. 아키텍처 개요 및 핵심 불변식

### 1.1 설계 철학
- **단방향 파일 쓰기:** 브라우저에서 직접 텍스트를 편집·역저장하는 양방향 GUI는 런타임 애니메이션 상태(`.in`, `.dim`, 인라인 `style`)가 원본 소스를 오염시키므로 채택하지 않습니다.
- **역할 분리:** 슬라이드 소스(`slides/*.html`, `deck.json`, `runtime/`)의 쓰기 권한은 **CLI 에이전트 / 코드 에디터** 한쪽에만 두고, **브라우저는 실시간 프리뷰 + 좌표·셀렉터 추출 + 코멘트 기록기(`dev-inspector`)** 역할만 수행합니다.
- **제로 의존성 코어:** 외부 패키지 없이 어떤 로컬 환경에서도 즉시 실행·빌드할 수 있으며, 최종 산출물은 오프라인 단일 HTML(`dist/deck.html`)로 배포합니다.

```text
[CLI Agent / Editor]
   │  (slides/<slug>.html 1개만 읽기·수정, ~100줄)
   ▼
[Local Disk: deck.json + slides/*.html + assets/ + runtime/ + .deck/comments.json]
   │
   ├──▶ (1) deck dev (127.0.0.1:3000)
   │        ├─ 요청 시 메모리 조립 (슬롯 헤더·푸터 + CSS/SVG 스코프 격리 + dev-inspector 주입)
   │        ├─ /assets/* 디스크 직접 스트리밍 (개발 중 Base64 미사용)
   │        ├─ fs.watch(recursive) / --poll → SSE(/__events) → 상태 보존 리로드
   │        └─ 브라우저 코멘트(C 키) → POST /__api/comments → .deck/comments.json 기록
   │
   ├──▶ (2) deck validate & deck capture (선택: Playwright)
   │        ├─ 정적 린트 (에셋, ID 충돌, 스코프, 스텝 범위, 슬롯, 접근성/가독성 검사)
   │        └─ ?still&step=K#N 헤드리스 1920×1080 캡처 + DOM 감사 JSON 출력
   │
   └──▶ (3) deck build (dist/deck.html)
            ├─ validate 선행 통과 필수 (에러 1건 이상 시 즉시 중단)
            ├─ dev-inspector 완전 제거 (산출물 내 0바이트)
            ├─ 모든 슬라이드·노트·런타임 병합 + CSS/SVG 격리 + 중복 제거 Base64 인라인
            └─ 오프라인 단일 HTML 출력 (file:// 실행 및 @media print 지원)
```

### 1.2 시스템 불변식 (위반 시 빌드 차단)
1. **원본·산출물 분리:** 개발 소스(`slides/*.html`)에는 `data:image/`·`data:font/` Base64 문자열을 넣지 않으며, `dist/` 내부 파일은 수동 편집하지 않습니다.
2. **단방향 예외 범위 제한:** 브라우저가 디스크에 쓸 수 있는 유일한 파일은 `.deck/comments.json`입니다. 브라우저는 슬라이드 HTML, `deck.json`, `runtime/`을 절대 수정하지 않습니다.
3. **슬라이드 완전 독립성:** 특정 장표의 `<style>`과 요소 `id`는 타 장표에 영향을 주지 않도록 컴파일러가 자동 격리합니다.
4. **고정 스테이지 & 가시성 규칙:** `#stage`는 `1920×1080` `transform: scale()`을 유지하며, 비활성 슬라이드는 SVG `getTotalLength()` 보호를 위해 `opacity: 0; visibility: hidden;`만 허용하고 `display: none;`을 금지합니다.

---

## 2. 저장소·덱 구조 및 배포 방식 (`init` / `upgrade`)

### 2.1 배포 방식
`deck init`이 `cli/`와 `runtime/`을 각 덱 폴더에 복사하는 **독립 실행형(Self-Contained)** 구조를 채택합니다. 덱 폴더를 통째로 복사·공유해도 도구 버전과 런타임이 함께 이동합니다.

- 도구 버전 상수는 `cli/version.mjs`에 `export const VERSION = '0.1.0';`으로 정의합니다.
- `node <도구경로>/cli/deck.mjs init <dir>` 실행 시 `cli/`, `runtime/`, 템플릿을 `<dir>`에 복사하고 `.deck/tool.json`을 기록합니다.
  ```json
  {
    "version": "0.1.0",
    "initializedAt": "2026-12-08T10:00:00.000Z"
  }
  ```
- `node cli/deck.mjs upgrade --from <도구경로>` 실행 시 덱 폴더의 기존 `cli/`·`runtime/` 버전과 `<도구경로>`의 `VERSION` 차이를 터미널에 출력한 뒤 `cli/`와 `runtime/`만 덮어씁니다. (`slides/`, `assets/`, `deck.json`, `.deck/comments.json`, `runtime/plugins/`는 건드리지 않습니다.)

### 2.2 도구 저장소 구조 (`editer/`)
```text
editer/
├── deck-studio.bat           # Windows 원클릭 스튜디오 홈 런처
├── cli/                      # CLI · 컴파일러 · 서버 · 린터 · 캡처
│   ├── version.mjs           # VERSION 상수
│   ├── deck.mjs              # CLI 엔트리포인트
│   ├── studio.mjs            # 프로젝트 홈 허브 서버 (덱 목록·생성·덱별 서버 풀)
│   ├── compiler.mjs          # 파서, CSS 스코퍼, ID 네임스페이서, 슬롯 조립, Base64 번들러
│   ├── server.mjs            # HTTP 정적/조립 서버 + SSE + 코멘트/스튜디오 API
│   ├── validator.mjs         # 정적 린터 (E01~E13, W01~W15)
│   ├── capture.mjs           # 선택적 Playwright 헤드리스 캡처 + DOM 감사기
│   └── lib/                  # diagnostics, util, html-scanner, css-scoper, ids, slots, assets, manifest, comments, scaffold, open-browser
├── runtime/
│   ├── base.css              # 1920×1080 스테이지, 프리셋 테마, 모션 프리미티브, @media print
│   ├── engine.js             # 스텝 상태 모델, 길이 정규화, 단축키, 노트, 발표자 보기
│   ├── dev-client.js         # 개발 서버 전용 (SSE 리로드 클라이언트, 에러 오버레이)
│   ├── dev-inspector.js      # 개발 서버 전용 (상단 스튜디오 툴바, Alt+클릭/드래그, O, K, C 코멘트)
│   └── plugins/              # 특수 인터랙션 플러그인 디렉터리
├── templates/
│   ├── deck.json             # 초기 deck.json 템플릿
│   ├── AGENTS.md             # 덱 루트용 에이전트 작업 규약 템플릿
│   ├── SLIDE_DESIGN_GUIDE.md # 장표 제작 규약 사본
│   └── slides/               # 샘플 슬라이드 3종 (cover, standard, bleed)
├── docs/
│   ├── DESIGN_SPEC.md
│   └── SLIDE_DESIGN_GUIDE.md
└── tests/                    # node --test 기반 단위/통합 테스트
```

### 2.3 생성된 덱 폴더 구조 (`my-deck/`)
```text
my-deck/
├── 열기.bat                  # Windows 원클릭 프리뷰 런처
├── deck.json                 # 덱 메타데이터, 슬라이드 순서(매니페스트), 테마·크롬·플러그인
├── AGENTS.md                 # CLI 에이전트용 작업 규약
├── SLIDE_DESIGN_GUIDE.md     # 장표 제작 규약
├── .deck/
│   ├── tool.json             # 도구 버전 및 초기화 시각
│   └── comments.json         # 브라우저 코멘트 데이터 (없으면 최초 코멘트 시 생성)
├── .deck-cache/
│   └── captures/             # Playwright 캡처 PNG 및 *-audit.json (gitignore 권장)
├── assets/
│   ├── fonts/                # 오프라인 번들용 .woff2 (선택)
│   └── images/               # 원본 .png / .jpg / .webp / .svg / .mp4 / .webm
├── runtime/
│   ├── base.css
│   ├── engine.js
│   ├── dev-inspector.js
│   └── plugins/              # 덱 전용 플러그인 <name>.js
├── slides/
│   ├── cover.html            # 장표별 독립 HTML 조각 (새 파일은 숫자 접두사 없이 <slug>.html)
│   ├── overview.html         # (기존 숫자 접두사 파일 01-cover.html 등도 동일하게 허용)
│   └── arch.html
├── cli/                      # 복사된 실행 CLI
└── dist/
    └── deck.html             # 최종 배포용 단일 HTML (gitignore 권장)
```

---

## 3. `deck.json` 전체 스키마

`slides` 배열 순서가 곧 실제 슬라이드 번호(`data-no="1..N"`)가 됩니다. 중간에 장표를 삽입·재배치할 때 파일명의 접두사를 바꿀 필요가 없습니다.

### 3.1 필드 명세 및 기본값

| 경로 | 타입 | 기본값 | 설명 |
| :--- | :--- | :--- | :--- |
| `title` | `string` | `"Untitled Deck"` | HTML `<title>` 및 발표자 창 `BroadcastChannel` 식별 키 기반 |
| `lang` | `string` | `"ko"` | `<html lang="...">` 속성 |
| `viewport` | `{ width, height }` | `{ width: 1920, height: 1080 }` | 논리 캔버스 크기 |
| `theme.visualLanguage` | `string` | `"executive-cool-corporate"` | `<html data-visual="...">`에 출력. 7종 프리셋 중 1종 선택 (`base.css`에 프리셋 기본 토큰 정의, `theme.*` 개별 값이 프리셋을 덮어씀) |
| `theme.stageBg` | `string` | 프리셋 값 (`#0B1222`) | `--stage-bg` (뷰포트 여백 배경) |
| `theme.canvasBg` | `string` | 프리셋 값 (`#EDF1F6`) | `--canvas` (슬라이드 캔버스 배경) |
| `theme.ink` | `string` | 프리셋 값 (`#0F1B33`) | `--ink` (기본 본문 잉크) |
| `theme.muted` | `string` | 프리셋 값 (`#4B5B76`) | `--muted` (보조 텍스트·출처) |
| `theme.line` | `string` | 프리셋 값 (`#C3CEDC`) | `--line` (구분선·테두리) |
| `theme.accent` | `string` | 프리셋 값 (`#1D4FBF`) | `--accent` (주 강조색) |
| `theme.accentBright` | `string` | 프리셋 값 (`#38BDF8`) | `--accent-2` (보조 하이라이트·펄스) |
| `theme.ok` | `string` | `#15803D` | `--ok` (정상 상태색) |
| `theme.warn` | `string` | `#D99A06` | `--warn` (주의 상태색) |
| `theme.hot` | `string` | `#E8590C` | `--hot` (발열/경고 상태색) |
| `theme.bad` | `string` | `#D62828` | `--bad` (불량/위험 상태색) |
| `theme.font` | `string` | 기본 폰트 스택 | `--font`. 폰트 미등록 시 기본 스택: `"Pretendard", "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif` |
| `theme.disp` | `string` | `var(--font)` | `--disp` (헤드라인·대형 수치) |
| `theme.mono` | `string` | `"JetBrains Mono", "D2Coding", Consolas, monospace` | `--mono` (코드·주소·고정폭) |
| `fonts` | `Array<{family, weight, style?, src}>` | `[]` | `@font-face`로 등록할 로컬 `.woff2` 목록. 비어 있으면 `W10_NO_BUNDLED_FONT` 경고 |
| `chrome.header` | `boolean` | `true` | `standard` 레이아웃에서 상단 헤더 자동 삽입 여부 |
| `chrome.footer` | `boolean` | `true` | `standard` 레이아웃에서 하단 푸터 자동 삽입 여부 |
| `chrome.footerLeft` | `string` | `""` | 푸터 좌측 보조 문구(예: 기밀 등급, 팀명) |
| `chrome.logo` | `string \| null` | `null` | 헤더 우측 로고 에셋 경로(`assets/...`) |
| `chrome.pageNumber` | `string` | `"{no} / {total}"` | 푸터 쪽번호 템플릿 (`{no}`, `{total}` 치환) |
| `presenter.timerMinutes` | `number` | `20` | 발표자 창 경과 타이머 목표 시간(분). 초과 시 타이머 색상 변경 |
| `plugins` | `string[]` | `[]` | 번들에 포함할 플러그인 이름 목록 (`runtime/plugins/<name>.js` 로드) |
| `slides` | `Array<SlideEntry>` | `[]` | 장표 매니페스트. `id`: `^[a-z][a-z0-9-]*$` (중복 금지), `file`: 반드시 `slides/` 하위, `chapter`: string, `title`: string, `hidden?`: boolean (`true`면 빌드·렌더 제외) |
| `build.inlineAssets` | `boolean` | `true` | 빌드 시 에셋 Base64 인라인 여부 |
| `build.externalAssets` | `boolean` | `false` | `true` 또는 `--external-assets` 시 모든 에셋을 `dist/assets/`로 복사 |
| `build.warnAssetBytes` | `number` | `1572864` | 단일 에셋 경고 임계치 (`1.5MB`) |
| `build.warnTotalBytes` | `number` | `15728640` | 전체 번들 경고 임계치 (`15MB`) |
| `build.output` | `string` | `"dist/deck.html"` | 기본 빌드 출력 경로 |

### 3.2 `deck.json` 예시
```json
{
  "title": "배터리 팩 후공정 디지털 트윈",
  "lang": "ko",
  "viewport": { "width": 1920, "height": 1080 },
  "theme": {
    "visualLanguage": "executive-cool-corporate",
    "stageBg": "#0B1222",
    "canvasBg": "#EDF1F6",
    "ink": "#0F1B33",
    "accent": "#1D4FBF",
    "accentBright": "#38BDF8"
  },
  "fonts": [
    { "family": "IBM Plex Sans KR", "weight": 400, "src": "assets/fonts/plex-400.woff2" },
    { "family": "IBM Plex Sans KR", "weight": 700, "src": "assets/fonts/plex-700.woff2" }
  ],
  "chrome": {
    "header": true,
    "footer": true,
    "footerLeft": "Smart Factory TF",
    "logo": null,
    "pageNumber": "{no} / {total}"
  },
  "presenter": { "timerMinutes": 20 },
  "plugins": [],
  "slides": [
    { "id": "cover", "file": "slides/cover.html", "chapter": "배경", "title": "표지" },
    { "id": "arch", "file": "slides/arch.html", "chapter": "구조", "title": "시스템 구조" }
  ],
  "build": {
    "inlineAssets": true,
    "externalAssets": false,
    "warnAssetBytes": 1572864,
    "warnTotalBytes": 15728640,
    "output": "dist/deck.html"
  }
}
```

---

## 4. 슬라이드 조각 문법, 공통 슬롯 및 플러그인

### 4.1 최상위 문법 및 스캐너 사양
슬라이드 파일(`slides/<slug>.html`) 최상위에 허용되는 요소는 다음과 같습니다.

1. 공백 문자 및 HTML 주석 (`<!-- ... -->`, 첫 주석으로 `<!-- LAYOUT: ... -->` 권장)
2. 최상위 `<style>...</style>` 블록 (0개 이상)
3. 최상위 `<section ...>...</section>` 요소 (**정확히 1개**)
4. 선택적 `<template class="slide-note">...</template>` 요소 (0~1개)

그 외 최상위 텍스트, `<div>`, `<script>`, 복수 `<section>` 등이 존재하면 `E06_FRAGMENT_SHAPE` 에러를 발생시킵니다.

**최상위 스캐너 구현 규약 (`parseSlideFragment`):**
- 정규식 일괄 매칭 대신 상태 머신 스캐너를 사용합니다: `TEXT` / `COMMENT` (`<!-- -->`) / `TAG` (따옴표 `'`/`"` 속성값 인식) / `RAW_TEXT` (`<style>`, `<script>`, `<textarea>` 내부는 종료 태그까지 평문 소비).
- `<section>`의 짝은 **동일 태그명 중첩 카운트(`depth`)**로 판별합니다. 따라서 슬라이드 내부 본문에 보조 `<section>`을 중첩해도 최상위 `<section>`의 종료 경계를 정확히 찾습니다.
- HTML 주석 내부의 `<section>`, `<style>` 등은 무시합니다.
- 스캐너는 소스 문자열의 문자 오프셋 → `(line, column)` 매핑 테이블을 유지해 모든 에러·경고에 `파일:줄:열` 위치를 반환합니다.
- `<section>` 내부에 포함된 `<svg><style>...</style></svg>`는 HTML 파싱 시 문서 전체에 적용되는 전역 CSS이므로, 컴파일러가 호이스팅하지 않고 **제자리에서 동일한 `scopeSlideCss`로 격리**합니다.

### 4.2 `<section>` 허용 속성
- **작성자 지정 속성:**
  - `data-steps="N"`: 총 클릭 스텝 수 (기본 `0`)
  - `data-layout="standard|bleed"`: 레이아웃 모드 (기본 `"standard"`)
  - `data-header="off"` / `data-footer="off"`: 장표 단위로 공통 헤더/푸터 비활성화
  - `data-eyebrow="..."`: 헤더 아이브로 문구 재정의 (기본값은 `deck.json`의 `chapter`)
  - `data-plugin="name"`: `runtime/plugins/<name>.js` 훅 연결
  - `class="..."`: 슬라이드 전용 상태 클래스 (예: `dark`)
- **컴파일러 자동 주입 속성:** `data-slide-id="<id>"`, `data-no="<index+1>"`, `data-chapter="<chapter>"`.

### 4.3 공통 헤더·푸터 자동 삽입 (슬롯 계약)
컴파일러가 일관된 공통 크롬을 자동 조립하므로 장표마다 헤더/푸터 마크업을 복제할 필요가 없습니다.

- **`standard` 레이아웃 (기본):**
  - 작성자는 `<section>` 직속 또는 내부에 `<h1 slot="title">...</h1>`(필수, 누락 시 `E07_MISSING_TITLE`)과 `<p slot="source">...</p>`(권장, 누락 시 `W05_MISSING_SOURCE`)만 작성합니다.
  - 컴파일러는 두 슬롯 요소를 추출한 뒤(`chrome.header`/`data-header` 및 `chrome.footer`/`data-footer`가 꺼지지 않은 경우) 아래 마크업으로 자동 조립합니다.
    ```html
    <header class="deck-header">
      <div class="eyebrow">{eyebrow}</div>
      <h1 class="hdt">{title slot innerHTML}</h1>
      <!-- chrome.logo가 있으면 <img class="deck-logo" src="..." alt="" /> 추가 -->
    </header>
    ```
    ```html
    <footer class="deck-footer">
      <span class="src"><b>출처</b> {source slot innerHTML}</span>
      <span class="left">{chrome.footerLeft}</span>
      <span class="pg">{no} / {total}</span>
    </footer>
    ```
- **`bleed` 레이아웃 (`data-layout="bleed"`):**
  - 표지, 챕터 구분, 전면 미디어 장표에 사용합니다. 헤더와 출처 푸터를 삽입하지 않으며, `data-footer="off"`가 아닐 때만 우측 하단에 작은 쪽번호(`<span class="pg bleed-pg">{no} / {total}</span>`)만 표시합니다.
- **고정 좌표 기준 (`runtime/base.css`):**
  - 캔버스 크기: `1920 × 1080`
  - 좌우 여백: `96px` (안전 콘텐츠 폭 `1728px`)
  - 상단 헤더 밴드: `top: 0 ~ 168px` (하단 `4px` 구분선 포함 `172px`)
  - 본문 작업 영역: `top: 196px ~ 990px` (실사용 높이 `794px`). `.safe` 유틸리티 클래스가 `position: absolute; left: 96px; top: 196px; width: 1728px; height: 794px;`를 제공합니다.
  - 하단 푸터 밴드: 구분선 `top: 1010px`, 텍스트 `top: 1024px`

### 4.4 스크립트 금지 및 플러그인 확장 규약
- 슬라이드 조각 내 `<script>` 태그와 `on*=` 인라인 이벤트 핸들러(`onclick="..."` 등)는 전면 금지합니다 (`E02_FORBIDDEN_TAG`).
- 캔버스 차트·웹GL·고급 인터랙션처럼 선언형 속성으로 해결되지 않는 경우에만 `runtime/plugins/<name>.js`를 작성합니다.
  ```js
  window.DeckPlugins = window.DeckPlugins || {};
  window.DeckPlugins['my-chart'] = {
    mount(sectionEl, api) { /* 초기화 */ },
    onStep(sectionEl, step) { /* 스텝 변경 시 호출 */ },
    unmount(sectionEl) { /* 정리 */ }
  };
  ```
- 사용하려면 `<section data-plugin="my-chart">`를 지정하고 `deck.json`의 `plugins` 배열에 `"my-chart"`를 등록합니다.
- **에이전트 제약:** AI 에이전트는 사용자의 명시적 요청 없이 `runtime/plugins/` 파일을 생성하거나 수정하지 않습니다.

---

## 5. 컴파일러 파이프라인 (`cli/compiler.mjs`)

`dev` 서버와 `build` 커맨드, `validate` 린터는 모두 동일한 진입 함수 `compileDeck(rootDir, { mode: 'dev' | 'build' })`를 호출합니다.

```ts
compileDeck(rootDir: string, options: { mode: 'dev' | 'build', externalAssets?: boolean })
  => Promise<{
       html: string,
       errors: Diagnostic[],
       warnings: Diagnostic[],
       assets: AssetReport[]
     }>
```

### 5.1 단계별 처리 명세

1. **매니페스트 로드 & 조각 파싱 (`parseSlideFragment`)**
   - `deck.json`을 검증하고 `hidden: true`인 슬라이드를 제외합니다.
   - 각 슬라이드 파일에서 주석·`<style>`·`<section>`·`<template class="slide-note">`를 분리하고 줄:열 위치를 기록합니다.
   - 슬롯(`<h1 slot="title">`, `<p slot="source">`)을 추출해 공통 `<header class="deck-header">` / `<footer class="deck-footer">`를 생성합니다.

2. **브레이스 인식 CSS 스코프 격리 (`scopeSlideCss`)**
   - 문자열(`'`, `"`), 주석(`/* */`), 이스케이프(`\`) 상태를 추적하는 1-Pass 문자 스캐너로 블록 경계를 판별합니다.
   - **금지 규칙 (`E03_GLOBAL_CSS`):** `html`, `body`, `#stage`, `@font-face`, `@import`, `@page` 선언 차단.
   - **CSS Nesting 금지 (`E09_CSS_NESTING`):** 일반 스타일 규칙 블록 내부에 `{`가 다시 나타나면 에러 반환.
   - **`@keyframes` / `@-webkit-keyframes`:** `@keyframes foo`를 `s_<id>__foo`로 개명해 최상위로 호이스팅하고, 동일 슬라이드 CSS의 `animation` / `animation-name` 선언 내 `foo` 토큰도 함께 치환합니다.
   - **`@media` / `@supports` / `@container`:** 조건부 블록은 유지하고 내부 규칙에 재귀 진입합니다.
   - **셀렉터 프리픽싱 (쉼표로 분리된 각 셀렉터 `sel`):**
     - `:scope` 또는 `:root` → `section[data-slide-id="<id>"]`
     - 첫 compound가 `section` 타입 셀렉터로 시작하는 경우(예: `section.dark`, `section[data-step="2"] .box`) → 시작 `section`을 `section[data-slide-id="<id>"]`로 치환
     - 그 외 일반 셀렉터 → `section[data-slide-id="<id>"] ${sel}`
   - **`#id` 및 `url(#id)` 동기 치환:** 셀렉터 내 `#X`(단, `X`가 해당 슬라이드 `definedIds`에 포함되고 `#X` 뒤가 CSS 식별자 문자 `[A-Za-z0-9_-]`가 아닐 때)와 속성값 내 `url(#X)`도 `s_<id>__X`로 치환합니다.

3. **슬라이드 단위 ID 자동 네임스페이싱 (`namespaceIds`)**
   - **Pass 1 (수집):** `<section>` 내부 모든 **시작 태그의 속성 영역**에서 `id="([A-Za-z_][\w-]*)"`를 수집해 `definedIds` Set을 만듭니다(`template.slide-note` 제외). 동일 슬라이드 내 중복 `id`는 `E04_DUPLICATE_ID`를 반환합니다.
   - **Pass 2 (치환):** `definedIds`에 존재하는 `X`에 한해 `s_<slideId>__X`로 치환합니다.
     - 정의: `id="X"`
     - SVG/HTML 참조: `href="#X"`, `xlink:href="#X"`, `for="X"`
     - 모든 속성값 내 `url(#X)` (`fill`, `stroke`, `clip-path`, `mask`, `marker-start`, `marker-mid`, `marker-end`, `filter`, `style` 포함)
     - 런타임 참조: `data-for-dr="X"`, `data-after-dr="X"`
     - 공백 구분 ID 목록: `aria-labelledby`, `aria-describedby`, `aria-controls`
     - SMIL 이벤트 참조: `begin="X.end"`, `begin="X.begin+0.2s"`, `end="X.click"` 등 `X.(begin|end|click|repeat...)` 형태
     - 슬라이드 CSS 내 `#X`, `url(#X)` (2단계와 연계)
   - `data-for-dr`, `data-after-dr`가 `definedIds`에 없는 ID를 가리키면 `E13_DANGLING_REF` 에러를 발생시킵니다.

4. **에셋 경로 정규화, 중복 제거 및 인라인 (`resolveAssets`)**
   - **검사 대상:** `<img src>`, `<image href>`, `<image xlink:href>`, `<video src>`, `<video poster>`, `<source src>`, CSS `url(...)`, 인라인 `style="..."` 내 `url(...)`, `deck.json`의 `fonts[].src`, `chrome.logo`.
   - **경로 규칙:** `assets/...` 또는 `/assets/...`만 정상 경로로 허용합니다. `..` 경로 탈출은 차단하며, `http(s)://` URL 및 `srcset`은 `W09_REMOTE_ASSET` 경고, 그 외 상대경로는 `E10_BAD_ASSET_PATH` 에러, 디스크 미존재 시 `E01_MISSING_ASSET` 에러를 반환합니다.
   - **MIME 매핑 표:**
     | 확장자 | MIME | 확장자 | MIME |
     | :--- | :--- | :--- | :--- |
     | `.png` | `image/png` | `.woff2` | `font/woff2` |
     | `.jpg`, `.jpeg` | `image/jpeg` | `.woff` | `font/woff` |
     | `.webp` | `image/webp` | `.ttf` | `font/ttf` |
     | `.gif` | `image/gif` | `.mp4` | `video/mp4` |
     | `.svg` | `image/svg+xml` | `.webm` | `video/webm` |
     | `.avif` | `image/avif` | | |
   - **`dev` 모드:** 모든 정상 에셋 경로를 `/assets/<relative>`로 통일해 디스크에서 직접 스트리밍합니다.
   - **`build` 모드 (중복 제거 인라인):**
     - 파일당 1회만 읽어 메모리에 캐시합니다.
     - **2회 이상 참조되는 이미지 에셋**은 각 태그마다 Base64를 복제하지 않습니다. HTML의 `<img>`/`<image>`는 `data-asset="asset_k"` 속성으로 치환하고 문서 하단 `<script type="application/json" id="deck-assets">{ "asset_k": "data:..." }</script>` 맵에 1회만 수록한 뒤, `engine.js`가 부팅 시 `src`/`href`를 채운다. CSS `url(...)` 참조는 `:root { --asset-k: url("data:..."); }`로 호이스팅하고 참조부를 `var(--asset-k)`로 치환합니다. (1회만 참조된 에셋도 일관성을 위해 동일 맵을 사용하거나 직접 인라인을 선택할 수 있습니다.)
     - **영상(`.mp4`, `.webm`)은 절대 Base64 인라인하지 않습니다.** `dist/assets/`로 복사하고 `W08_EXTERNAL_VIDEO` 경고를 출력합니다(빌드 리포트에 "영상 포함으로 완전 단일 파일이 아님" 명시).
     - `build.externalAssets: true` 또는 `--external-assets` 플래그 지정 시 모든 에셋을 인라인 대신 `dist/assets/`로 복사합니다.
   - **한글 폰트 서브셋 안내:** 도구가 직접 폰트를 서브셋팅하지 않습니다. 번들 용량(`W03_ASSET_HEAVY`, `1.5MB` 초과 경고)을 낮추기 위해 필요 시 사전에 `pyftsubset` 등으로 KS X 1001 2,350자 + ASCII 서브셋 `.woff2`를 생성해 `assets/fonts/`에 배치하는 것을 권장합니다.

5. **HTML 최종 조립 (`assembleDocument`)**
   - `<html lang="..." data-visual="...">`에 `class="booting"`을 부여해 초기 폰트·에셋 하이드레이션 전 깜빡임을 차단합니다.
   - `<meta name="generator" content="deck-studio 0.1.0">`를 삽입합니다.
   - `runtime/base.css` + `deck.json` 테마 CSS 변수 + `@font-face` + 중복 제거 에셋 변수 + 모든 슬라이드 스코프 CSS를 단일 `<style>`로 병합합니다.
   - `<div id="stage">` 내부에 모든 `<section>`을 순서대로 배치합니다.
   - `<template class="slide-note">`에서 추출한 노트와 메타데이터를 `window.__DECK_META__` JSON 스크립트로 직렬화합니다(`</script>` → `<\/script>` 이스케이프).
   - `runtime/engine.js`와 등록된 `runtime/plugins/*.js`를 인라인하고, `mode === 'dev'`일 때만 `runtime/dev-inspector.js`와 SSE 리로드 클라이언트를 주입합니다.

---

## 6. 공용 런타임 엔진 (`runtime/base.css` & `runtime/engine.js`)

### 6.1 `runtime/base.css` 계약
- **스테이지 & 가시성:** `#stage`는 `1920×1080` 고정 해상도에 뷰포트 맞춤 중앙 `transform: scale()`을 적용합니다. 비활성 슬라이드는 `opacity: 0; visibility: hidden; pointer-events: none;`, 활성 슬라이드(`section.active`)만 `opacity: 1; visibility: visible; pointer-events: auto;`로 제어합니다(`display: none` 미사용).
- **프리셋 테마 7종:** `[data-visual="..."]` 선택자로 `executive-cool-corporate`, `swiss-editorial`, `technical-blueprint`, `warm-consulting`, `product-keynote`, `data-first-minimal`, `industrial-hmi` 각각의 기본 CSS 변수를 제공합니다.
- **타이포그래피 & 안전 규약:**
  - `word-break: keep-all; font-synthesis: none;` 기본 적용
  - `.num`: `font-variant-numeric: tabular-nums lining-nums;`
  - `svg, svg text, svg tspan { font-family: var(--font); }`로 SVG 한글 폰트 잠금
  - Grid/Flex 자식에 `min-width: 0; min-height: 0;` 기본 적용
  - `.safe`: `position: absolute; left: 96px; top: 196px; width: 1728px; height: 794px;`
- **모션 프리미티브 클래스:**
  - `.fu` (아래→위 페이드인), `.fi` (페이드인), `.wl` (좌→우 와이프), `.wd` (상→하 와이프), `.sx` (가로 스케일), `.dn` (도넛·게이지 `stroke-dasharray`)
  - `.dr`: 경로 드로잉 본선 (`pathLength="1"` 필수, `stroke-dasharray: 1 1.08; stroke-dashoffset: 1.04; opacity: 0` → `.in` 시 `stroke-dashoffset: 0; opacity: 1`)
  - `.cm`: 동일 계열 1회 통과 펄스 (`data-for-dr="<본선 id>"`, `stroke-dasharray: .16 3; stroke-dashoffset: .20; opacity: 0` → `-1.05`, `--cm-ms = drawMs + 150ms`). `prefers-reduced-motion` 및 `@media print`에서 숨김
  - `.arr`: 경로 끝 화살촉 (`data-for-dr="<본선 id>"`, 본선 그리기가 끝난 뒤 지연 `--arr-ms = drawMs` 후 페이드인)
  - `.after-dr`: 특정 경로가 완전히 그려진 뒤 등장하는 요소 (`data-after-dr="<본선 id>"`, `engine.js`가 `--after-ms` 계산 주입, 뒤로가기 시 즉시 복귀)
  - `.only`: `data-hi`와 결합해 해당 스텝에서만 단독 노출
  - `.spot`: `section[data-step="K"]`와 연동하는 스포트라이트 하이라이트 프레임

### 6.2 스텝 상태 모델 (`engine.js`)
모든 슬라이드는 `step ∈ [0, maxSteps]` 범위를 가집니다(`maxSteps = Number(section.dataset.steps || 0)`).

| 속성 / 클래스 | 문법 | 평가 규칙 |
| :--- | :--- | :--- |
| `data-s` | `"k"` (단일 정수, 생략 시 모션 클래스 요소는 `0`) | `step >= k`이면 `.in` 부여. `k = 0`이면 장표 진입 시 즉시 등장 애니메이션 실행 |
| `data-hi` | `"0"`, `"1-2,4"` (구간·열거) | 현재 `step`이 범위에 속하면 `.hi` 부여 |
| `data-dim` | `"0-1"`, `"0,2"` (구간·열거) | 현재 `step`이 범위에 속하면 `.dim`(`opacity: 0.45`) 부여 |
| `.only` | 클래스 (`data-hi` 필수, 누락 시 `E08_STEP_SYNTAX`) | `.hi`일 때만 가시, 그 외 스텝에서는 숨김 |
| `data-go` | `"k"` (SMIL 요소, `begin="indefinite"` 필수) | 전진으로 `step >= k` 진입 시 `beginElement()`, `step < k`로 후퇴 시 `endElement()`. `?still`에서는 `beginElement()` 후 `svg.setCurrentTime(1e4); svg.pauseAnimations()` |
| `data-count` | `data-count="43.8" data-dec="1"` | 전진 시 `0 → 최종값` 카운트업. 후퇴 및 `?still`에서는 즉시 최종값 표시. 진행 중 다음 입력 시 `finish()`가 `cancelAnimationFrame` 후 최종값 확정 |
| `data-print-show` | `"1"` | `.only` 그룹 중 인쇄 시 노출할 대표 상태 1개 지정 |
| `data-allow-overflow` | 속성 존재 여부 | 의도적으로 1920×1080 경계를 넘는 장식 요소에 지정해 `capture` 오버플로 감사에서 제외 |

**상태 결합 우선순위:**
1. **가시성:** `보임 = (data-s 조건 충족) AND (NOT .only OR .hi)`
2. **흐림(Dim):** 요소가 **보일 때만** `.dim`을 적용하며, 동일 스텝에서 `.hi`와 `.dim`이 동시에 성립하면 **`.hi`가 우선**합니다(정적 린트에서는 `W06_HI_DIM_OVERLAP` 경고).
3. **경로 길이 정규화 (`initRoutes`):** 각 `.dr`의 `getTotalLength()`를 측정해 `--draw-ms`를 `420~900ms` 구간으로 선형 정규화하고, 연결된 `.cm`에 `--cm-ms = drawMs + 150ms`, `.arr`에 `--arr-ms = drawMs`, `[data-after-dr]`에 `--after-ms = drawMs`를 설정합니다.
4. **내비게이션 방향 규칙:**
   - **다음:** 진행 중인 카운트업이 있으면 먼저 `finish()` 실행; 아니면 `step < maxSteps`면 `step + 1`, 아니면 다음 슬라이드 `step = 0`.
   - **이전:** `step > 0`이면 `step - 1` (한 프레임 동안 `html.no-anim` 클래스를 부여해 트랜지션 없이 즉시 복귀), `step === 0`이면 이전 슬라이드의 `maxSteps` 최종 상태.

### 6.3 URL·해시·부팅 시퀀스 및 단축키
- **URL 해시:** `#3` (슬라이드 번호), `#3.2` (슬라이드 번호.스텝), `#arch` (`slideId`).
- **쿼리 파라미터:** `?still` (또는 `?still&step=K`, `?still&step=final`, 기본 `final`), `?handout`, `?presenter`.
- **부팅 시퀀스:**
  1. `html.booting`으로 `#stage`를 숨긴 상태에서 시작
  2. `#deck-assets` 맵으로 `[data-asset]` `<img>`/`<image>` 하이드레이션
  3. `document.fonts.ready` 대기 (최대 `2500ms` 타임아웃 폴백)
  4. `initRoutes()` 실행
  5. URL 해시 또는 `sessionStorage.__deck_state__` 위치 복원
  6. `apply()` 실행 후 `html.classList.remove('booting')` 및 `html.dataset.deckReady = '1'` 설정 (`capture`는 이 속성을 대기)
- **리로드 상태 복원 (`__deck_state__`):** `{ slideId, step, hashAtSave, notesOpen, gridOpen }`. 현재 `location.hash`가 `hashAtSave`와 다르면 URL 해시가 우선하고, 같으면 `slideId`로 복원하되 `step = Math.min(saved.step, maxSteps)`로 클램프합니다.
- **단축키 및 UI:**
  - 다음: `ArrowRight`, `Space`, `Enter`, `PageDown`, 스테이지 좌클릭
  - 이전: `ArrowLeft`, `Backspace`, `PageUp`, `Shift + 클릭`
  - 이동: `Home` / `End`, `숫자 + Enter` (슬라이드 번호 점프)
  - 보조 UI: `N` (인라인 발표자 노트 토글), `G` (썸네일 점프 그리드 — 최초 열기 시 지연 생성, 각 `<section>`을 최종 상태·애니메이션 없이 복제 축소), `B` / `.` (암전), `F` (전체화면), `P` (발표자 보기 창 열기)
  - `input`, `textarea`, `[contenteditable]`에 포커스가 있을 때는 모든 발표 단축키를 무시합니다.
  - 하단 HUD(진행 바 + 쪽번호)는 일반 발표 모드에서만 보이며 `?still` 및 `@media print`에서는 숨깁니다.

---

## 7. 로컬 개발 서버 & 상태 보존 리로드 (`cli/server.mjs`)

### 7.1 바인딩 및 HTTP 엔드포인트
- 보안을 위해 기본 **`127.0.0.1:3000`** 에만 바인딩하며, 포트가 이미 사용 중이면 `3001`, `3002` 순으로 빈 포트를 자동 탐색합니다.
- **엔드포인트:**
  | 엔드포인트 | 메서드 | 역할 |
  | :--- | :--- | :--- |
  | `/` | `GET` | `compileDeck(root, { mode: 'dev' })` 결과 HTML 반환 (`Cache-Control: no-store`) |
  | `/assets/*` | `GET` | 디스크 에셋 스트리밍 (MIME 자동 지정, `..` Path Traversal 차단) |
  | `/__events` | `GET` | SSE (`text/event-stream`). `event: reload` (`{ files }`), `event: comments` (`{ count }`) 푸시 |
  | `/__api/status` | `GET` | CLI/에이전트/`capture`용 JSON (`version`, `slides`, `errors`, `warnings`, `lastBuiltAt`) |
  | `/__api/comments` | `GET` | `.deck/comments.json` 전체 목록 반환 |
  | `/__api/comments` | `POST` | 새 코멘트 추가 (`{ slideId, file, step, selector, rect, text, note }`) → `id` 발급 후 저장 + `event: comments` 브로드캐스트 |
  | `/__api/comments` | `PATCH` | 코멘트 상태 변경 (`{ id, status: "open" | "resolved" }`) → 저장 + `event: comments` 브로드캐스트 |
  | `/__api/slides` | `GET` / `POST` | `deck.json` 슬라이드 목록 조회 및 새 슬라이드 생성·등록 |
  | `/__api/slides/reorder` | `POST` | `deck.json` `slides[]` 순서 변경 |
  | `/__api/validate` | `POST` | 정적 린트 실행 결과 JSON 반환 |
  | `/__api/build` | `POST` | `validate` 통과 시 단일 HTML 빌드 실행 |
  | `/__api/download-build` | `GET` | `dist/deck.html` 다운로드 스트리밍 |
  | `/__api/open-folder` | `POST` | 화이트리스트 폴더(`root`/`assets`/`dist`) OS 탐색기 열기 |

### 7.2 크로스 플랫폼 파일 감시
- **감시 대상:** `slides/`, `runtime/`, `assets/`, `deck.json`. (`dist/`, `.deck-cache/`, `.deck/`는 감시에서 제외)
- **감시 방식:** Windows·macOS·Linux 모두 Node.js v20+의 `fs.watch(dir, { recursive: true })`를 기본 사용하고 **`120ms` 디바운스**로 Atomic Save 및 중복 이벤트를 1회 SSE로 병합합니다.
- **폴링 전환:** WSL2 마운트 경로(`/mnt/[a-z]/`)가 감지되거나 `--poll [ms]` 옵션이 주어지면 `mtime + size` 스냅샷 기반 폴링(기본 `300ms`)으로 자동 전환합니다.

### 7.3 에러 격리
- **단일 슬라이드 파싱/린트 실패:** `dev` 모드에서는 오류가 난 슬라이드만 1920×1080 에러 플레이스홀더 `<section>`(파일명·줄:열·메시지 표시)으로 대체하고 나머지 슬라이드는 정상 렌더링합니다.
- **덱 전체 실패(`deck.json` 문법 오류 등):** 직전 정상 HTML이 메모리에 있으면 그 위에 반투명 에러 오버레이를 덧씌워 보내고, 최초 실행부터 실패한 경우에도 SSE 리스너가 내장된 최소 에러 HTML을 반환해 파일 수정 시 자동 복구되도록 합니다.
- **`build` 모드:** 에러가 1건이라도 있으면 예외 없이 즉시 `exit 1`로 중단합니다.

---

## 8. Dev-Only 인스펙터 & 코멘트 모드 (`runtime/dev-inspector.js`)

`dev-inspector.js`는 `deck build` 시 **1바이트도 포함되지 않는 개발 전용 모듈**입니다 (`build` 결과물에 `"dev-inspector"` 문자열 0건 검증). 캡처 단계(`addEventListener(..., true)`)에서 단축키·`e.altKey` 이벤트를 가로채 `engine.js`의 발표 클릭과 충돌하지 않게 합니다.

### 8.1 인스펙터 기능표
모든 좌표는 `stage.getBoundingClientRect()` 기준 `(clientX - rect.left) / scale`로 역산해 항상 **`1920×1080` 논리 픽셀**을 출력합니다. 클립보드 복사는 `navigator.clipboard.writeText()`를 우선 시도하고 실패 시 임시 `<textarea>` + `document.execCommand('copy')`로 폴백합니다.

| 단축키 / 동작 | 기능 | 동작 및 출력 포맷 |
| :--- | :--- | :--- |
| **`Alt + Click`** | 요소 정밀 식별 | `file: slides/arch.html \| selector: .node-opc \| rect(1920x1080): x=980, y=244, w=360, h=128 \| text: "MX OPC Server"` |
| **`Alt + Drag`** | 비파괴 이동 측정 (`Esc` 원복) | 임시 `translate(dx, dy)` 적용 후 `dx: +28px, dy: -16px (new x=1008, y=228)` 복사 |
| **`O` 키 토글** | 실시간 오버플로 감지기 | 현재 슬라이드 자식의 `#stage` 경계 이탈 및 텍스트 잘림을 빨간 점선 + 배지(`+18px bottom`)로 표시 |
| **`?pick` 또는 `K` 키** | SVG 경로·영역 피커 | SVG `viewBox` 좌표계 기준 `points="x1,y1 ..."` (`Shift` 0/45/90° 스냅, `Ctrl+Z` 취소) 복사 |
| **`C` 키 토글** | **코멘트 모드** | 요소 클릭 시 화면 내 입력 팝업 표시 → `POST /__api/comments`. `rect` 위치에 번호 핀 표시 |
| **`Shift + C`** | 코멘트 목록 패널 | 현재 덱/슬라이드의 `open`/`resolved` 코멘트 사이드 패널 토글 및 상태 전환 |

**셀렉터 생성 우선순위:**
1. 원래 `id` (`s_<slideId>__` 네임스페이스 접두사를 제거한 `#id`)
2. 현재 `<section>` 범위에서 유일하게 매칭되는 클래스 조합 (예: `.step-card.node-opc`)
3. `<section>` 기준 `nth-of-type` 경로 (최대 4단계)

### 8.2 `.deck/comments.json` 스키마 및 CLI
```json
{
  "version": 1,
  "comments": [
    {
      "id": "c_0001",
      "slideId": "arch",
      "file": "slides/arch.html",
      "step": 1,
      "selector": ".node-opc",
      "rect": { "x": 980, "y": 244, "w": 360, "h": 128 },
      "text": "MX OPC Server",
      "note": "오른쪽으로 12px 이동하고 배경 대비 높이기",
      "status": "open",
      "createdAt": "2026-12-08T10:15:00.000Z"
    }
  ]
}
```
- `node cli/deck.mjs comments [--slide <id>] [--all]`: 기본은 `status === "open"` 항목만 에이전트가 바로 읽고 작업하기 좋은 텍스트 블록으로 출력합니다.
- `node cli/deck.mjs comments resolve <id...>`: 지정한 코멘트 ID의 `status`를 `"resolved"`로 갱신합니다.

---

## 9. 발표자 보기 (`P` / `?presenter`)

`P` 키를 누르면 `window.open(현재URL + '?presenter' + location.hash, 'deck-presenter', ...)`로 별도 창을 엽니다. 별도 HTML을 만들지 않고 동일한 덱 HTML이 `?presenter` 모드로 부팅해 전용 레이아웃을 렌더링합니다.

- **화면 구성:**
  1. **현재 슬라이드 (좌측, 크게):** 실시간 스텝 애니메이션 포함 렌더
  2. **다음 상태 미리보기 (우상단):** 현재 슬라이드 다음 스텝(`step < maxSteps`) 또는 다음 슬라이드(`step === 0`)를 정적 복제 표시
  3. **발표자 노트 (우하단):** `말할 것` / `질문 대비` 헤더 줄을 소제목으로 구분 렌더링
  4. **상단 바:** 경과 타이머(시작/일시정지/리셋 버튼, `presenter.timerMinutes` 초과 시 경고색), 현재 벽시계 시각, 현재 쪽번호(`{no} / {total}`), 이전/다음 버튼
- **양방향 동기화:**
  - **1순위:** `window.opener` / 팝업 핸들 간 `postMessage` (`file://` 오프라인 단일 HTML에서도 정상 동작)
  - **보조:** `BroadcastChannel('deck:' + titleHash)` (발표자 창 새로고침 후 재연결용)
  - **메시지 규약:** `{ type: 'hello' }`, `{ type: 'goto', slideId, step }`. 메인 창과 발표자 창 어느 쪽에서 넘겨도 양쪽이 즉시 동기화됩니다.

---

## 10. 인쇄 및 핸드아웃 (`@media print` & `?handout`)

- `@page { size: 1920px 1080px; margin: 0; }` 규칙을 적용합니다.
- `beforeprint` 이벤트에서 모든 슬라이드를 `maxSteps` 최종 상태로 펼치고 `#stage`의 `transform: scale()`을 해제하며, `afterprint` 이벤트에서 원래 슬라이드·스텝·스케일로 복원합니다.
- `.cm` 펄스, 하단 HUD, 스포트라이트 암막은 인쇄 시 숨깁니다.
- `.only` 요소는 `data-print-show="1"`이 지정된 대표 상태 1개만 노출합니다(`W13_PRINT_SHOW_COUNT`).
- `?handout` 쿼리 시 각 슬라이드 `<section>` 바로 뒤에 해당 슬라이드의 발표자 노트를 담은 인쇄용 노트 페이지(`.print-note`)를 1장씩 배치합니다.

---

## 11. CLI 전체 명령 체계 (`node cli/deck.mjs <cmd>`)

공통 옵션: `--root <dir>` (대상 덱 루트 지정, 기본값 현재 작업 디렉터리)

| 명령 | 옵션 | 동작 |
| :--- | :--- | :--- |
| `deck studio` | `--port 3000`, `--open` | 프로젝트 홈 허브 서버(`decks/`·`examples/demo` 관리) 시작 |
| `deck init <dir>` | `--force` | `cli/`, `runtime/`, `열기.bat`, 템플릿(`deck.json`, `AGENTS.md`, `SLIDE_DESIGN_GUIDE.md`, 샘플 3장) 복사 및 `.deck/tool.json` 생성 |
| `deck new <slug>` | `--after <id>`, `--layout standard\|bleed`, `--chapter <name>`, `--title <text>` | `slides/<slug>.html` 조각 생성 및 `deck.json` `slides[]` 자동 등록 |
| `deck dev` | `--port 3000`, `--poll [ms]`, `--open` | `127.0.0.1` 프리뷰 서버 + SSE 라이브 리로드 + 코멘트/스튜디오 API 시작 |
| `deck validate` | `--json`, `--strict` | 정적 린트 실행. `--strict` 시 경고(`W*`)도 실패(`exit 1`) 처리 |
| `deck capture` | `--slide <id>`, `--all`, `--all-steps`, `--offline` | Playwright 1920×1080 PNG + `*-audit.json` 생성 및 DOM 감사 |
| `deck build` | `--out <path>`, `--external-assets` | `validate` 통과 후 단일(또는 외부 에셋) HTML 번들 생성 + 용량 Top 5 리포트 |
| `deck comments` | `[resolve <id...>]`, `--slide <id>`, `--all` | 미해결 코멘트 출력 또는 해결 처리 |
| `deck upgrade` | `--from <도구경로>` | 버전 비교 출력 후 덱의 `cli/`와 `runtime/`만 최신 도구 버전으로 갱신 |

---

## 12. `deck validate` 정적 린터 코드표

출력 형식은 `slides/arch.html:42:7 E04_DUPLICATE_ID 중복 ID "bus-1" 발견` 형태를 따르며(`--json` 시 구조화 배열 출력), 에러(`E*`) 1건 이상이면 `exit 1`(`--strict` 시 경고 포함)을 반환합니다.

### 12.1 에러 코드 (`E01` ~ `E13`, 빌드 차단)
| 코드 | 탐지 대상 |
| :--- | :--- |
| `E01_MISSING_ASSET` | `assets/` 참조 중 디스크에 파일이 존재하지 않는 이미지·폰트·영상·로고 |
| `E02_FORBIDDEN_TAG` | 슬라이드 조각 내 `<script>`, `on*=` 인라인 이벤트 핸들러, 또는 `<section>`의 `display: none` |
| `E03_GLOBAL_CSS` | 슬라이드 `<style>` 내 `html`, `body`, `#stage`, `@font-face`, `@import`, `@page` 선언 |
| `E04_DUPLICATE_ID` | 동일 슬라이드 `<section>` 내부의 중복 `id` 속성 |
| `E05_SMIL_AUTOPLAY` | `data-go`가 붙은 `<animate>` / `<animateMotion>`에 `begin="indefinite"` 누락 |
| `E06_FRAGMENT_SHAPE` | 최상위 `<section>`이 0개 또는 2개 이상이거나, 허용되지 않은 최상위 요소 존재 |
| `E07_MISSING_TITLE` | `standard` 레이아웃 슬라이드에 `<h1 slot="title">` 누락 |
| `E08_STEP_SYNTAX` | `data-s`/`data-hi`/`data-dim`/`data-go` 문법 오류, `data-steps` 범위 초과, 또는 `.only` 요소에 `data-hi` 누락 |
| `E09_CSS_NESTING` | 슬라이드 `<style>`의 일반 규칙 블록 안에 중첩 `{ ... }` 존재 |
| `E10_BAD_ASSET_PATH` | `assets/` 또는 `/assets/`로 시작하지 않는 로컬 상대경로, 또는 `..` 경로 탈출 시도 |
| `E11_INVALID_MANIFEST` | `deck.json` 파싱 오류, 존재하지 않는 슬라이드 파일, `id` 형식(`^[a-z][a-z0-9-]*$`) 위반·중복, `slides/` 밖 경로 |
| `E12_MISSING_PATH_LENGTH` | `.dr` 또는 `.cm` 요소에 `pathLength="1"` 속성 누락 |
| `E13_DANGLING_REF` | `data-for-dr` 또는 `data-after-dr`가 동일 슬라이드 내 존재하지 않는 `id`를 참조 |

### 12.2 경고 코드 (`W01` ~ `W15`, 권고 및 `--strict` 차단)
| 코드 | 탐지 대상 |
| :--- | :--- |
| `W01_SVG_FONT` | `<svg>` 내 `<text>`/`<tspan>`에 명시적 `font-family`를 덮어써 시스템 폰트 폴백 위험 |
| `W02_BASE64_IN_SRC` | 개발 소스(`slides/*.html`) 내부에 `data:image/` 또는 `data:font/` 직접 삽입 |
| `W03_ASSET_HEAVY` | 단일 이미지 또는 폰트 파일이 `build.warnAssetBytes`(기본 `1.5MB`) 초과 |
| `W04_MISSING_LAYOUT_COMMENT` | 슬라이드 최상단에 `<!-- LAYOUT: ... -->` 사전 배치 주석 누락 |
| `W05_MISSING_SOURCE` | `standard` 레이아웃 슬라이드에 `<p slot="source">` 누락 |
| `W06_HI_DIM_OVERLAP` | 동일 요소의 `data-hi`와 `data-dim`에 같은 스텝 번호가 겹침 (`.hi`가 우선 적용됨) |
| `W07_EMOJI_IN_SLIDE` | 슬라이드 본문·제목·배지에 유니코드 이모지(`\p{Extended_Pictographic}`) 사용 |
| `W08_EXTERNAL_VIDEO` | `<video>`/`<source>` 참조로 인해 빌드 시 `dist/assets/` 외부 복사가 발생함 |
| `W09_REMOTE_ASSET` | `http(s)://` 외부 URL 에셋 또는 `srcset` 사용 (오프라인 배포 시 깨질 위험) |
| `W10_NO_BUNDLED_FONT` | `deck.json`의 `fonts[]`가 비어 있어 오프라인 환경에서 시스템 폰트로 대체될 위험 |
| `W11_COUNT_MISMATCH` | `[data-count]` 요소의 초기 HTML 텍스트가 `data-count` 목표값과 다름 |
| `W12_SMALL_FONT_SIZE` | 슬라이드 `<style>` 또는 인라인 스타일에 `18px` 미만의 `font-size` 선언 |
| `W13_PRINT_SHOW_COUNT` | `.only` 요소가 있는 슬라이드에서 `data-print-show="1"` 개수가 정확히 1개가 아님 (동일 그룹 기준) |
| `W14_ORPHAN_SLIDE` | `slides/` 폴더에는 있으나 `deck.json`에 등록되지 않은 고아 슬라이드 파일 |
| `W15_TOO_MANY_STEPS` | 슬라이드 `data-steps`가 `4`를 초과함 |

---

## 13. `deck capture` 및 AI 에이전트 시각 검증 루프 (`cli/capture.mjs`)

1. **동적 로드:** `await import('playwright')`로 Playwright를 불러옵니다. 패키지가 없으면 설치 안내(`npm i -D playwright && npx playwright install chromium`)를 출력하고 **`exit 2`**로 종료합니다.
2. **서버 연결:** 실행 중인 `localhost` dev 서버의 `/__api/status`를 탐색해 연결하고, 없으면 프로세스 내부에서 임시 포트로 서버를 기동합니다.
3. **캡처 옵션:**
   - `--slide <id>` 또는 `--all` (기본 전체)
   - `--all-steps` (`0..maxSteps` 전부 캡처; 생략 시 `final` 스텝만 캡처)
   - `--offline` (Playwright `route`로 `127.0.0.1`/`localhost` 외 외부 네트워크 요청 차단해 오프라인 폰트·에셋 폴백 검증)
4. **렌더링 대기:** `viewport: { width: 1920, height: 1080 }`으로 `/?still&step=K#<id>`를 열고 `html[data-deck-ready="1"]` 신호가 설 때까지 대기합니다.
5. **산출물 및 DOM 감사:** `.deck-cache/captures/<id>-step<K>.png`와 `<id>-audit.json`을 저장합니다.
   - `consoleErrors[]`: 페이지 에러 및 console.error 메시지
   - `overflowElements[]`: `0..1920 × 0..1080` 경계 이탈 요소 (`data-allow-overflow` 지정 요소 및 `bleed` 레이아웃의 배경 미디어는 제외)
   - `clippedTextElements[]`: 직접 텍스트 노드가 있고 `computedStyle.overflow !== 'visible'`이며 `scrollHeight > clientHeight + 2` 또는 `scrollWidth > clientWidth + 2`인 요소
   - `brokenImages[]`: `img.complete && img.naturalWidth === 0`
   - `missingFonts[]`: `deck.json`에 등록된 폰트 패밀리에 대해 `document.fonts.check(...)` 실패 목록
6. **종료 코드:** 감사 항목 중 문제가 1건이라도 발견되면 요약을 출력하고 **`exit 1`**을 반환합니다.

---

## 14. 예상 실패 시나리오 및 방어 매트릭스

| 잠재적 결함 | 발생 조건 | 방어 설계 |
| :--- | :--- | :--- |
| **CSS 스코퍼 오파싱** | `content: "a } b"` 문자열이나 주석 `/* } */` 안 중괄호 | 정규식 치환 금지, 문자열·주석·이스케이프 상태를 추적하는 1-Pass 문자 스캐너 |
| **CSS `#id` 셀렉터 누락** | HTML `id`는 `s_arch__bus`로 바뀌고 CSS `#bus`가 그대로 남음 | `scopeSlideCss`가 `definedIds`를 전달받아 `#X`와 `url(#X)`를 함께 치환 |
| **SVG `id` 과잉 치환** | `<text>id="foo"</text>` 본문 텍스트 오인 | Pass 1은 시작 태그 속성 영역만 수집, Pass 2는 명시적 참조 속성·SMIL 이벤트만 치환 |
| **중첩 `<section>` 오파싱** | 슬라이드 본문 안에 보조 `<section>` 태그 사용 | 최상위 태그 깊이 카운터로 최상위 `<section>` 짝 매칭 |
| **단일 HTML 번들 비대화** | 다수 고해상도 이미지 중복 사용 및 대용량 한글 폰트 | 동일 에셋 중복 제거(`#deck-assets` + `--asset-k`), Top 5 용량 리포트, 영상 외부 복사(`W08_EXTERNAL_VIDEO`), `--external-assets` |
| **스텝 축소 후 리로드 오류** | `data-steps="3"` → `"1"` 수정 시 `sessionStorage` 잔존 | 복원 시 `step = Math.min(saved.step, maxSteps)` 클램프 |
| **한 장 파싱 실패로 프리뷰 마비** | 에이전트가 작업 중인 1장 문법 오류 | `dev`에서는 해당 장표만 에러 플레이스홀더로 격리해 나머지 장표 유지 |
| **`file://` 발표자 창 동기화 실패** | `file://` origin 제한으로 `BroadcastChannel` 미공유 | `window.opener` / 팝업 참조 `postMessage`를 1순위 채널로 사용 |
| **`dev-inspector` 클릭 충돌** | `Alt+Click`/`C` 키가 발표 내비게이션과 동시 실행 | 캡처 단계(`useCapture: true`) 가로채기 + `stopImmediatePropagation()` |

---

## 15. 테스트 계획 (`node --test tests/`)

외부 테스트 프레임워크 없이 Node.js 내장 `node:test` 및 `node:assert/strict`로 검증합니다.

- **CSS 스코퍼:** `content: "}"`, 주석 내 중괄호, `@media` 중첩, `@keyframes` 리네이밍 및 `animation` 치환, `section[data-step="2"]` 치환, `#id` 및 `url(#id)` 치환, 중첩 CSS `E09_CSS_NESTING` 차단
- **최상위 파서:** 내부 중첩 `<section>`, 주석 속 `<section>`, `0`개 / `2`개 최상위 `<section>` 에러(`E06_FRAGMENT_SHAPE`), `줄:열` 매핑 정확도, `<svg><style>` 제자리 스코프 격리
- **ID 네임스페이서:** SMIL `X.end` / `X.begin`, `url(#X)`, `aria-labelledby`, 본문 텍스트 `id="foo"` 미치환, 끊긴 참조 `E13_DANGLING_REF`
- **슬롯 & 에셋:** `slot="title"` / `slot="source"` 추출·조립, 중복 참조 이미지의 `#deck-assets` 단일 인라인 중복 제거, 영상 외부 복사
- **번들 격리:** `deck build` 산출물 내 `"dev-inspector"` 문자열 `0`건 확인
- **Fixture 통합 테스트:** 동일 `.card` 클래스와 `id="bus"`를 가진 2개 슬라이드 덱을 `dev`·`build`로 컴파일해 충돌 `0`건 검증

---

## 16. 단계별 구현 로드맵

| 단계 | 구현 범위 | 완료 검증 기준 |
| :--- | :--- | :--- |
| **Phase 1: Core Build & Dev Loop** | `deck.json` 로더, `compiler.mjs`(파서·CSS 스코퍼·ID 네임스페이서·슬롯 헤더·푸터·중복 제거 에셋), `runtime/base.css` & `engine.js`(스텝 모델·내비게이션·해시·부팅 게이트) & `dev-client.js`, `server.mjs`(SSE·상태 보존·에러 격리), `build`, `validate`*(Phase 1에서는 컴파일러 진단만 지원)*, 단위 테스트 | 2개 슬라이드에 동일 `.card`와 `id="bus"` 사용 시 `dev`·`build` 충돌 `0`건, 수정 후 현재 슬라이드·스텝 유지 리로드, `file://` 단일 HTML 정상 동작, 단위 테스트 전부 통과 |
| **Phase 2: Validator, Inspector, Comments & Presenter** | `validator.mjs`(`E01~E13`, `W01~W15`), `init` / `new` / `upgrade`, `dev-inspector.js`(`Alt+Click`/`Drag`, `O`, `K`), `C` 코멘트 모드 + `.deck/comments.json` + `deck comments`, 발표자 보기 창(`P`/`?presenter`), `@media print` & `?handout` | 오류 주입 시 정확한 `파일:줄:열` 코드 반환, `dev-inspector` 빌드 산출물 `0`바이트, 코멘트 추가·해결 왕복, 발표자 창 양방향 동기화 |
| **Phase 3: Agent Visual Loop & Plugins** | `capture.mjs`(Playwright `?still&step=K`, `audit.json`, `--offline`, 미설치 시 `exit 2`), `runtime/plugins/` 훅 연결 | `--all-steps` PNG + `audit.json` 생성, 의도적 넘침 요소 `overflowElements` 탐지 및 `exit 1` 반환 |
| **향후 과제 (범위 밖)** | 캡처 이미지 기반 PPTX 내보내기(Playwright 활용), HTML 조각 재사용 `<include src="...">` | 추후 별도 마일스톤으로 검토 |

---

## 17. 결정 로그 (Decision Log)

원안 설계에서 보완·확정된 주요 설계 결정 목록입니다.

| 항목 | 변경 전 / 미정 | 확정 결정 | 이유 |
| :--- | :--- | :--- | :--- |
| 정의 없는 용어 정리 | 불명확 용어·미정의 클래스 혼재 | 미정의 용어 제거, `.after-dr`·`--arr-ms`·`runtime/plugins/` 정식 정의 | 구현자와 에이전트 간 용어 혼선 제거 |
| 배포 방식 | 미정 | `deck init`이 `cli/`·`runtime/`을 덱마다 복사 (`cli/version.mjs`, `deck upgrade`) | 덱 폴더 단위 이식성 및 버전 고정 보장 |
| CSS `#id` 격리 | HTML/SVG `id`만 치환 목록에 존재 | 슬라이드 CSS 내 `#X`와 `url(#X)`도 `definedIds` 기준으로 함께 치환 | ID 네임스페이싱 후 CSS 스타일 무효화 버그 방지 |
| 최상위 `<section>` 파싱 | 단순 `<section>` 카운트 | 동일 태그 중첩 깊이 카운터 + 주석 무시 + `줄:열` 위치 추적 | 본문 내 보조 `<section>` 사용 허용 및 정확한 오류 위치 보고 |
| `<svg><style>` 처리 | 제외만 명시 | 전역 적용 방지를 위해 제자리에서 동일 스코퍼로 격리 | SVG 내부 스타일의 타 장표 누수 차단 |
| 공통 헤더·푸터 | 매 장표에 HTML 마크업 반복 | `<h1 slot="title">`, `<p slot="source">` 기반 컴파일러 자동 조립 | 에이전트 반복 코드 제거 및 디자인 일관성 강제 |
| 양방향 코멘트 보완 | 인스펙터 클립보드 복사만 제공 | `C` 키 코멘트 모드 → `.deck/comments.json` → `deck comments` | 원본 소스 비오염 원칙을 지키면서 open-slide 2.0 수정 피드백 경험 제공 |
| 발표자 보기 | `N` 키 인라인 노트만 제공 | `P` / `?presenter` 별도 창 (`postMessage` 1순위 + `BroadcastChannel`) | `file://` 단일 HTML에서도 듀얼 스크린 발표 지원 |
| 중복 에셋 인라인 | `<img src>` Base64 중복 경고만 출력 | `#deck-assets` JSON 맵 + `--asset-k` CSS 변수로 자동 중복 제거 | 다수 장표 배경·로고 반복 시 번들 용량 폭증 방지 |
| 스텝 상태 우선순위 | 속성별 개별 설명만 존재 | 가시성 공식 + `.hi` > `.dim` 우선순위 표 및 상태 전이 규칙 확정 | 복합 스텝 속성 해석 모호성 제거 |
| 한글 폰트 서브셋 | 미정 | 도구는 서브셋하지 않고 `pyftsubset` 사전 준비 권장 + `W03`/`W10` 경고 | 외부 의존성 0개 유지와 오프라인 가독성 균형 |
