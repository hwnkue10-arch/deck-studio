# deck-studio

![Node.js >= 20](https://img.shields.io/badge/Node.js-%3E%3D20-339933?style=flat-square&logo=node.js&logoColor=white)
![ESM Pure JS](https://img.shields.io/badge/Module-Pure%20ESM-F7DF1E?style=flat-square&logo=javascript&logoColor=111111)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-0%20(Zero%20npm)-0EA5E9?style=flat-square)
![HTML5 CSS3 SVG](https://img.shields.io/badge/Renderer-HTML5%20%2F%20CSS3%20%2F%20SVG-1D4FBF?style=flat-square&logo=html5&logoColor=white)
![SSE Live Reload](https://img.shields.io/badge/Live%20Reload-SSE%20Stream-15803D?style=flat-square)
![Playwright Optional](https://img.shields.io/badge/Visual%20QA-Playwright%20(Optional)-2EAD33?style=flat-square)
![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

**기존 PowerPoint의 한계를 뛰어넘는 AI 특화 인터랙티브 HTML 발표자료 제작 스튜디오**입니다.  
움직이는 SVG 경로·실시간 차트·클릭형 위젯 등 정적인 PPT에서는 불가능했던 연출을 AI 에이전트와 함께 만들고, 복잡한 설치 없이 **단일 오프라인 HTML 파일(`dist/deck.html`)** 하나로 어디서든 바로 발표할 수 있습니다.

> 브라우저에서는 **실시간 1920×1080 미리보기 · 테마 색 변환 · 핀 위치 지정 · 210종 애니메이션/표현 카드 지시 복사**를 직관적으로 고르고, 실제 슬라이드 코드 편집은 AI 에이전트가 안전하게 처리합니다. *(외부 npm 의존성 0개 · Node.js v20+만으로 즉시 실행)*

| 실시간 차트·인터랙션 *(HTML 단독 구동)* | 210종 애니메이션 스튜디오 *(항목 선택 → 지시 조합)* |
| :---: | :---: |
| ![실시간 차트·모션 데모](docs/demo-chart.gif) | ![AI 수정 지시 스튜디오 모션 카드](docs/demo-studio.gif) |
| 슬라이드 안 탭·슬라이더에 반응해 SVG 막대와 추세선이 실시간 변환됩니다. | 스튜디오에서 살아 움직이는 모션·도식 항목을 고르면 지시문으로 조합됩니다. |

---

## 처음 실행하기 전에 필요한 것

| 항목 | 필수 여부 | 설명 |
| :--- | :--- | :--- |
| **Node.js v20 이상** | **필수** | [nodejs.org](https://nodejs.org)에서 LTS 버전 설치 (`npm install` 불필요 — 외부 패키지 의존성 0개) |
| **최신 웹 브라우저** | **필수** | Chrome, Edge 등 모던 브라우저 (1920×1080 스케일 프리뷰 및 이미지 색상 추출용) |
| **Playwright** | 선택 | `node cli/deck.mjs capture` 헤드리스 스크린샷 및 DOM 오버플로 자동 검증 시에만 설치 |

---

## 빠른 시작 (처음 실행하는 법)

### 1) 스튜디오 실행
- **Windows (명령어 없이 원클릭):** 루트 폴더의 **`deck-studio.bat`** 를 더블클릭하면 로컬 허브 서버(`http://127.0.0.1:3000/`)와 브라우저가 자동으로 열립니다.
- **macOS / Linux / 터미널:**
  ```bash
  node cli/deck.mjs studio --open
  ```
- 이미 만든 덱 폴더 안에는 **`열기.bat`** 이 자동 생성되므로 해당 덱만 바로 열어볼 수도 있습니다.

### 2) 새 발표자료 & 테마 만들기 (홈 화면)
1. **발표 제목**을 입력합니다.
2. **외부 팔레트 · 이미지 테마 어댑터**에서 원하는 분위기를 맞춥니다:
   - Color Hunt / Coolors 링크, HEX(`#...`), CSS 변수 텍스트 붙여넣기
   - 웹사이트·포스터 스크린샷 드래그 앤 드롭(로컬 캔버스 색상 추출)
   - `무한 새 팔레트 뽑기` · `라이트 ↔ 다크` · `역할 섞기`로 16:9 미리보기 즉시 확인 (WCAG 가독성 대비 자동 보정)
3. **만들기 및 열기**를 클릭하면 `decks/<폴더명>/`이 생성되고 뷰어로 이동합니다. (`기존 덱에 적용` 및 사용자 덱 `삭제` 지원)

### 3) AI 에이전트와 협업해 슬라이드 고치기 (뷰어)
1. **좌측 썸네일 레일**에서 수정할 페이지를 고르거나 `+ 페이지 추가`, 카드 **드래그 앤 드롭** 또는 호버 시 **`↑`/`↓` 순서 변경 · `✎` 제목·챕터 수정 · `⧉` 복제(동반 `.js` 포함) · `×` 삭제**를 바로 수행합니다.
2. 상단 **`수정 지시 복사`**를 누르면 우측에 **호버 애니메이션「AI 수정 지시 스튜디오」**가 열립니다.
   - **3가지 페이지 지정 범위:** **`현재 페이지`**(지정 슬라이드 1장 고정) · **`페이지 선택`**(특정 N장 다중 선택) · **`전체 덱 구성`**(주제 기반 N장 초안 일괄 생성·스토리라인 감사·전체 톤 통일·발표 시간 맞춤 장수 조절·청중별 변환 등 9종) 중 선택해 AI가 수정할 정확한 파일명(`#N -> slides/*.html`)을 프롬프트 상단에 자동 잠급니다.
   - **핀 위치 → 스튜디오 직접 연동:** 서랍 상단의 **`핀 찍기`**로 화면 요소를 클릭하면 사람이 읽기 쉬운 위치 라벨이 자동 지정되며, 원하는 카드를 고른 뒤 **`코멘트 저장`**으로 기록해 두고 AI 채팅창에서 **`AI 일괄 반영 명령 복사`**(또는 `"코멘트 반영해"`) 한 마디로 바로 수정을 맡길 수 있습니다. (페이지 이동 시 임시 핀 자동 정리)
   - **`★ 즐겨찾기` · `빠른 의도 (36)` · `세부 도감 (165)` · `코멘트 (N)` · `추천 조합 4종`:** 1클릭 추천 조합(`투자·전략 피치`, `기술 아키텍처`, `실적 대시보드`, `제품·비교 시연`)으로 빠르게 조합하거나 `기본 차트·그래프(16)` · `고급데이터(16)` · `구조·도식·UML(17)` · `목차·내비게이션(11)` · `배경·분위기(9)` · `타이포·글자모션(14)` · `이미지·갤러리(8)` · `모션·지속연출(25)` · `인터랙션 도구(16)` 등 총 **210종** 카드를 고릅니다.
   - **엔진 내장 선언형 인터랙션 & 실제 수치 첨부:** 3D 틸트(`data-tilt`), 마우스 스포트라이트(`data-spotlight`), 전후 비교 슬라이더(`data-compare`), 탭 전환(`data-tabs`), 진행 트랙(`data-progress-track`), 스크램블 해독(`data-scramble`), 클릭 리플(`data-ripple`), 라이트박스(`data-lightbox`), 컨페티(`data-confetti`)가 `runtime/engine.js`에 기본 내장되어 별도 JS 없이 동작하며, 하단 **`+ 수치`** 버튼으로 차트·표용 실제 수치를 함께 전달할 수 있습니다.
   - **자유 창작 모드 · 무드보드 참고 · `slides/<slug>.js` 자동 바인딩 *(API 키 불필요)*:** 스튜디오의 **`자유 창작`** 토글을 켜면 카드 틀을 벗어나 헤더 스타일 4종(`band` / `minimal` / `floating` / `canvas`), Canvas/물리 인터랙션용 `slides/<slug>.js` 자동 바인딩(`api.onCleanup`), **`+ 참고`** 무드보드 이미지 첨부(`.deck/refs/`, `Ctrl+V` 지원), **`2-Pass 시각 자가 비평 루프`**(`⋯ → 화면 캡처 (PNG)`)가 한 번에 지시문에 포함됩니다.
   - **로컬 고급 폰트 번들러:** 홈 화면의 **`폰트 번들 설치`** 또는 `node cli/deck.mjs fonts <pretendard|suit|paperlogy|pretendard-mono>`로 `.woff2` 폰트를 오프라인 번들링할 수 있습니다.
   - 하단 **`미리보기`** 버튼으로 복사될 프롬프트 전문을 확인한 뒤 **`지시문 복사`**를 누릅니다. (덱 경로·지정 페이지·핀 위치/`Alt+클릭` 요소·선택 코멘트·커스텀 플러그인 필요 시 예외 허용 조항 자동 포함)
3. 복사한 지시문을 **AI 에이전트(Antigravity / Claude Code 등) 채팅**에 붙여 넣거나 코멘트 저장 후 반영을 지시하면 해당 `slides/*.html`만 안전하게 수정되고 화면이 자동 갱신됩니다.
4. 기본 탑재된 **`deck-studio 사용 설명서 & 데모` (8장)**에는 **드래그 전후 비교 슬라이더(2장), 클릭 테마 스위처(3장), 미니 스튜디오 체험(4장), 실시간 차트 위젯(5장), 라이트박스(6장), 스포트라이트 단축키(7장), 3D 틸트+컨페티(1·8장)**이 실물로 구현되어 있습니다.

### 4) 오프라인 단일 HTML 저장
- 상단 파란색 **`HTML 저장`** 버튼을 누르면 개발 도구 스크립트를 완전히 제거하고 이미지·폰트를 Base64 인라인한 **`dist/deck.html`** 이 생성·다운로드됩니다.

---

## 주요 화면 구성 & 단축키

### 뷰어 상단 바 (`dev-inspector`)
- **`← 홈`:** 허브 홈으로 복귀 (열려 있는 덱 전환·새 덱 생성·삭제)
- **`코멘트` / `코멘트 N`:** 상단 바에서 코멘트 목록 열기(`Shift+C`) 및 슬라이드 요소 핀 코멘트 등록(`C`)
- **`수정 지시 복사`:** AI 수정 지시 스튜디오 서랍 열기/닫기 (`Esc`로 닫기, `C` 키 핀 찍기 연동)
- **`HTML 저장`:** 검증 후 `dist/deck.html` 단일 파일 빌드 및 다운로드
- **`발표`:** 편집 UI를 숨긴 전체 프리뷰 모드 (`편집으로 돌아가기` 또는 `Esc`로 복귀)
- **`⋯` 메뉴:** 코멘트 목록(`Shift+C`), **덱 설정(헤더·테마·폰트·아트)**, **이미지 에셋 업로드**(드래그·`Ctrl+V` → `assets/images/`), **버전 복원(히스토리)**, 슬라이드 그리드(`G`), 발표자 창(`P`), 발표자 노트(`N`), 문법·에셋 검사, 화면 캡처(PNG), 오버플로 표시(`O`), PDF 인쇄, 폴더 열기

### 키보드 단축키
- **발표 내비게이션:** `→` / `Space` / `Enter` / 클릭(다음), `←` / `Backspace`(이전), `Home` / `End`, `숫자 + Enter`(페이지 점프)
- **발표 보조:** `N`(노트 패널), `G`(썸네일 점프 그리드), `P`(발표자 보기 별도 창), `Z`(커서 중심 2× 확대 돋보기 줌), `B`/`.`(암전), `F`(전체화면)
- **개발 인스펙터 (`dev` 전용):** `Alt+Click`(요소 셀렉터·좌표 복사 + 지시 스튜디오 첨부), `Alt+Drag`(이동 델타 측정, `Esc` 원복), `O`(오버플로 경계 표시), `K` / `?pick`(SVG 경로 좌표 피커), `C`(코멘트 모드), `Shift+C`(코멘트 목록 패널)

---

## CLI 명령어 (터미널 직접 실행)

```bash
# 통합 프로젝트 홈 서버 시작 + 브라우저 자동 열기
node cli/deck.mjs studio --open

# 새 독립 실행형 덱 프로젝트 생성 (열기.bat 포함)
node cli/deck.mjs init my-deck

# 새 슬라이드 추가
node cli/deck.mjs new overview --root examples/demo --after cover --title "개요"

# 특정 덱 로컬 개발 프리뷰 서버 실행 (http://127.0.0.1:3000)
npm run dev

# 전체 정적 린트 실행 (E01~E14, W01~W19)
node cli/deck.mjs validate --root examples/demo

# Playwright 1920×1080 캡처 및 DOM 감사 (선택: playwright 설치 필요)
node cli/deck.mjs capture --root examples/demo --all-steps

# 오프라인 단일 HTML 빌드 (examples/demo/dist/deck.html)
npm run build

# 단위 및 통합 테스트 실행
npm test
```

---

## 디렉터리 구조 및 문서

```text
editer/
├── deck-studio.bat           # Windows 원클릭 스튜디오 실행기
├── cli/
│   ├── deck.mjs              # CLI 엔트리포인트 (studio/init/new/dev/validate/capture/build)
│   ├── studio.mjs            # 허브 서버 & 외부 팔레트/이미지 테마 어댑터
│   ├── compiler.mjs          # CSS 스코핑, 파생 테마 토큰, 챕터 크롬, Base64 번들러
│   ├── server.mjs            # HTTP 정적/조립 서버 + SSE 라이브 리로드 + 플러그인 생성 API
│   ├── validator.mjs         # 정적 린터 & 디자인 감사 (E01~E14, W01~W19)
│   ├── capture.mjs           # 선택적 Playwright 헤드리스 캡처 & DOM 감사
│   ├── lib/history.mjs       # 슬라이드 자동 백업 · SHA-256 중복 제거 · 원클릭 복원
│   └── lib/palette.mjs       # 공용 팔레트 파서 · 대비 보정 · 파생 토큰 생성 엔진
├── runtime/
│   ├── base.css              # 1920×1080 스테이지 · 파생 토큰 · 배경/타이포/이징/모션 프리미티브
│   ├── engine.js             # 클릭-빌드 · 8종 선언형 인터랙션 · Z 돋보기 줌 · 발표자 창 엔진
│   ├── dev-client.js         # SSE 리로드 & 컴파일 오류 오버레이 (dev 전용)
│   ├── dev-inspector.js      # PPT 스타일 툴바 · 반응형 레일 · 핀 코멘트 · 피커 (dev 전용)
│   └── prompt-studio.js      # 210종 호버 애니메이션 · 핀 연동 · 코멘트 관리 스튜디오 (dev 전용)
├── templates/                # 새 덱 생성 시 복사되는 기본 덱/슬라이드/AGENTS.md 템플릿
├── docs/
│   ├── DESIGN_SPEC.md        # 아키텍처 & 컴파일러 구현 명세
│   └── SLIDE_DESIGN_GUIDE.md # AI 에이전트용 슬라이드 시각·레이아웃·모션·배색 규약
├── examples/demo/            # 사용 설명서 & 키네틱 HTML 모션 데모 (8장)
└── tests/                    # Node 내장 test runner 단위·통합 테스트
```

---

## 라이선스

이 프로젝트는 [MIT 라이선스](LICENSE)에 따라 배포됩니다.
