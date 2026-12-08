# `AGENTS.md` — `deck-studio` 에이전트 작업 규약

상세한 시각 디자인·레이아웃·모션·슬롯 규약은 [SLIDE_DESIGN_GUIDE.md](SLIDE_DESIGN_GUIDE.md)를 따릅니다.

## 1. 수정 반경 및 금지 사항
- 사용자가 지정한 슬라이드 파일(`slides/<slug>.html`)만 읽고 수정합니다.
- `runtime/`, `cli/`, `dist/`, 다른 슬라이드 파일은 요청 없이 수정하지 않습니다.
- 슬라이드 내부에 `<script>`, `on*=` 인라인 핸들러, `data:image/`·`data:font/` Base64 문자열, `<section>`의 `display: none`을 넣지 않습니다.
- `runtime/plugins/` 파일은 사용자의 명시적 요청 없이 생성·수정하지 않습니다.

## 2. 에셋 및 슬라이드 구조
- 이미지·폰트·영상은 `assets/images/`, `assets/fonts/`에 두고 `assets/images/파일명` 경로로만 참조합니다.
- 색상은 하드코딩 대신 `deck.json`에서 주입되는 CSS 변수(`var(--canvas)`, `var(--surface)`, `var(--ink)`, `var(--muted)`, `var(--line)`, `var(--accent)`, `var(--accent-2)`)를 우선 사용해 커스텀/다크 팔레트 일관성을 유지합니다.
- `standard` 레이아웃 장표에는 `<h1 slot="title">`과 `<p slot="source">`를 작성해 공통 헤더·푸터가 자동 조립되게 합니다.
- 발표자 노트는 `<template class="slide-note">`에 일반 텍스트로 작성합니다.

## 3. 수정 직후 검증 루프
1. 슬라이드 수정 직후 `node cli/deck.mjs validate`를 실행해 에러 `0`건을 확인합니다.
2. Playwright가 설치된 환경에서는 `node cli/deck.mjs capture --slide <id> --all-steps`를 실행해 PNG와 `audit.json`의 오버플로·잘림·콘솔 에러를 확인하고 보정합니다.

## 4. 브라우저 코멘트 처리 워크플로
1. `node cli/deck.mjs comments`로 미해결 코멘트(`status: open`)를 조회합니다.
2. 코멘트가 가리키는 `file`의 슬라이드만 수정합니다.
3. `node cli/deck.mjs validate` 통과 후 `node cli/deck.mjs comments resolve <id...>`로 해결 처리합니다.
