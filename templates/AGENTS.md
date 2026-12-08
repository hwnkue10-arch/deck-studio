# `AGENTS.md` — `deck-studio` 에이전트 작업 규약

상세한 시각 디자인·레이아웃·모션·슬롯 규약은 [SLIDE_DESIGN_GUIDE.md](SLIDE_DESIGN_GUIDE.md)를 따릅니다.

## 1. 수정 반경 및 금지 사항
- 사용자가 지정한 슬라이드 파일(`slides/<slug>.html`)만 읽고 수정합니다. (지시문에 `[수정 대상 범위 — 전체 덱]`이 명시된 경우에만 전체 슬라이드 및 `deck.json`을 다룹니다.)
- `runtime/`, `cli/`, `dist/`, 다른 슬라이드 파일은 요청 없이 수정하지 않습니다.
- 슬라이드 내부에 `<script>`, `on*=` 인라인 핸들러, `data:image/`·`data:font/` Base64 문자열, `<section>`의 `display: none`을 넣지 않습니다.
- `runtime/plugins/` 파일은 사용자의 명시적 요청 없이 생성·수정하지 않습니다.

## 2. 에셋, 색상 리듬 및 HTML 전용 모션
- 이미지·폰트·영상은 `assets/images/`, `assets/fonts/`에 두고 `assets/images/파일명` 경로로만 참조합니다.
- **60-30-10 + 의미 4색 원칙:** 메인 색만 반복하지 말고 `var(--canvas)`, `var(--surface)`, `var(--ink)`, `var(--muted)`, `var(--line)`과 포인트 `var(--accent)`, `var(--accent-2)`, 의미 4색(`var(--ok)`, `var(--warn)`, `var(--hot)`, `var(--bad)`)을 역할에 맞게 배분합니다.
- **PPT 불가 HTML 모션 적극 활용:** 단순 사각 카드 나열 대신 `.dr`, `.cm-loop`, `.flow-dash`, `.pulse-ring`, `.scan-beam`, `.float-y`, `data-count`, `<animateMotion data-go="K" begin="indefinite">` 중 장표 목적에 맞는 모션을 1~2종 적용합니다(`.dr`/`.cm`/`.cm-loop`에는 `pathLength="1"` 필수).
- `standard` 레이아웃 장표에는 `<h1 slot="title">`과 `<p slot="source">`를 작성해 공통 헤더·푸터가 자동 조립되게 합니다.
- 발표자 노트는 `<template class="slide-note">`에 일반 텍스트로 작성합니다.

## 3. 수정 직후 검증 루프
1. 슬라이드 수정 직후 `node cli/deck.mjs validate`를 실행해 에러 `0`건을 확인합니다.
2. Playwright가 설치된 환경에서는 `node cli/deck.mjs capture --slide <id> --all-steps`를 실행해 PNG와 `audit.json`의 오버플로·잘림·콘솔 에러를 확인하고 보정합니다.

## 4. 브라우저 코멘트 처리 워크플로
1. `node cli/deck.mjs comments`로 미해결 코멘트(`status: open`)를 조회합니다.
2. 코멘트가 가리키는 `file`의 슬라이드만 수정합니다.
3. `node cli/deck.mjs validate` 통과 후 `node cli/deck.mjs comments resolve <id...>`로 해결 처리합니다.
