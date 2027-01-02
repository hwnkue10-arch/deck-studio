import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { startServer } from './server.mjs';
import { initDeck, slugifyTitle } from './lib/scaffold.mjs';
import { BUILTIN_VISUAL_THEMES, sanitizeThemePatch } from './lib/palette.mjs';
import { installFontPreset, listFontPresets } from './lib/fonts.mjs';
import { openFolder } from './lib/open-browser.mjs';
import { escapeHtml, stripBom, toPosix } from './lib/util.mjs';
import { VERSION } from './version.mjs';

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1048576) reject(new Error('요청 본문이 너무 큽니다.'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(new Error(`잘못된 JSON: ${err.message}`));
      }
    });
    req.on('error', reject);
  });
}

function readDeckSummary(dir, isDemo) {
  const deckJsonPath = path.join(dir, 'deck.json');
  if (!fs.existsSync(deckJsonPath)) return null;
  try {
    const raw = JSON.parse(stripBom(fs.readFileSync(deckJsonPath, 'utf8')));
    const visualLanguage = (raw.theme && raw.theme.visualLanguage) || 'executive-cool-corporate';
    const baseTheme =
      BUILTIN_VISUAL_THEMES[visualLanguage] || BUILTIN_VISUAL_THEMES['executive-cool-corporate'];
    const merged = { ...baseTheme, ...(raw.theme || {}) };
    return {
      key: toPosix(dir),
      name: path.basename(dir),
      title: raw.title || path.basename(dir),
      visualLanguage,
      themePreview: {
        headerBg: merged.headerBg,
        canvasBg: merged.canvasBg,
        surface: merged.surface,
        ink: merged.ink,
        accent: merged.accent,
        accentBright: merged.accentBright,
      },
      slideCount: Array.isArray(raw.slides) ? raw.slides.filter((s) => s && s.hidden !== true).length : 0,
      dir: toPosix(dir),
      isDemo,
    };
  } catch {
    return null;
  }
}

export function listDecks(toolRoot) {
  const absTool = path.resolve(toolRoot);
  const decks = [];
  const decksDir = path.join(absTool, 'decks');
  if (fs.existsSync(decksDir)) {
    for (const ent of fs.readdirSync(decksDir, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      const summary = readDeckSummary(path.join(decksDir, ent.name), false);
      if (summary) decks.push(summary);
    }
  }
  const demoDir = path.join(absTool, 'examples', 'demo');
  const demoSummary = readDeckSummary(demoDir, true);
  if (demoSummary) decks.push(demoSummary);
  return decks;
}

function renderHubHtml(initialDecks) {
  const safeDecksJson = JSON.stringify(initialDecks).replace(/<\/script/gi, '<\\/script');
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>deck-studio v${escapeHtml(VERSION)}</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; scrollbar-width: thin; scrollbar-color: #334155 transparent; }
  *::-webkit-scrollbar { width: 7px; height: 7px; }
  *::-webkit-scrollbar-track { background: transparent; }
  *::-webkit-scrollbar-thumb { background: #334155; border-radius: 999px; }
  *::-webkit-scrollbar-thumb:hover { background: #475569; }
  html { scroll-behavior: smooth; }
  body {
    margin: 0;
    min-height: 100vh;
    background: #0B1222;
    color: #F8FAFC;
    font-family: "Pretendard", "Noto Sans KR", "Malgun Gothic", sans-serif;
    word-break: keep-all;
  }
  header {
    padding: 16px 36px;
    background: #0F172A;
    border-bottom: 1px solid #1E293B;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .hdr-left { display: flex; align-items: center; gap: 14px; }
  header h1 { margin: 0; font-size: 20px; display: flex; align-items: center; gap: 9px; }
  .hdr-sub { font-size: 13px; color: #94A3B8; }
  .ver { font-size: 11px; padding: 2px 8px; border-radius: 999px; background: #1D4FBF; color: #FFF; font-weight: 700; }
  main { max-width: 1120px; margin: 0 auto; padding: 28px 24px 72px; display: grid; gap: 24px; }
  .card {
    background: #0F172A;
    border: 1px solid #1E293B;
    border-radius: 14px;
    padding: 22px 24px;
  }
  .sec-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
  h2 { margin: 0; font-size: 17px; color: #E2E8F0; letter-spacing: -0.01em; }
  .sec-count { font-size: 12px; color: #94A3B8; }
  .create-grid {
    display: grid;
    grid-template-columns: 1.6fr 1fr 1fr;
    gap: 12px;
    align-items: end;
  }
  label { display: flex; flex-direction: column; gap: 6px; font-size: 12.5px; color: #94A3B8; font-weight: 600; }
  input, select {
    background: #131C2E;
    color: #F8FAFC;
    border: 1px solid #2B394F;
    border-radius: 8px;
    padding: 9px 12px;
    font-size: 13.5px;
    outline: none;
  }
  input::placeholder { color: #7C8EA8; }
  input:focus, select:focus { border-color: #38BDF8; }
  button {
    background: #1D4FBF;
    color: #FFFFFF;
    border: 1px solid transparent;
    border-radius: 8px;
    padding: 9px 15px;
    font-size: 13.5px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }
  button:hover { background: #2563EB; }
  button.secondary { background: #1E293B; color: #E2E8F0; border: 1px solid #334155; }
  button.secondary:hover { background: #283548; }
  button.danger { background: #7F1D1D; color: #FEE2E2; border: 1px solid #991B1B; }
  button.danger:hover { background: #991B1B; }
  .theme-studio {
    margin-top: 16px;
    padding: 16px;
    border: 1px solid #1E293B;
    border-radius: 12px;
    background: #0B1325;
    display: grid;
    grid-template-columns: 1.2fr 1fr;
    gap: 18px;
    align-items: stretch;
  }
  .theme-col { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  .theme-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
  .theme-head strong { font-size: 13px; color: #E2E8F0; }
  .ext-links { display: flex; gap: 10px; font-size: 12px; }
  .ext-links a { color: #38BDF8; text-decoration: none; }
  .ext-links a:hover { text-decoration: underline; }
  .dropzone {
    border: 1px dashed #334155;
    border-radius: 8px;
    padding: 10px 12px;
    font-size: 12.5px;
    color: #94A3B8;
    text-align: center;
    cursor: pointer;
    background: #0F172A;
    transition: border-color 0.15s ease, color 0.15s ease;
  }
  .dropzone.dragover, .dropzone:hover { border-color: #38BDF8; color: #E2E8F0; }
  .btn-row { display: flex; gap: 8px; flex-wrap: wrap; }
  .btn-row button { padding: 7px 12px; font-size: 12.5px; }
  .swatches { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; min-height: 24px; }
  .swatch {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 8px;
    border-radius: 999px;
    background: #1E293B;
    border: 1px solid #334155;
    font-size: 11px;
    color: #CBD5E1;
  }
  .swatch-dot { width: 11px; height: 11px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.25); flex-shrink: 0; }
  details.adv-box {
    margin-top: 14px;
    background: #0B1325;
    border: 1px solid #1E293B;
    border-radius: 10px;
    padding: 10px 14px;
  }
  details.adv-box summary {
    cursor: pointer;
    font-size: 13px;
    font-weight: 600;
    color: #94A3B8;
    list-style: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  details.adv-box summary::-webkit-details-marker { display: none; }
  details.adv-box summary::after { content: '펼치기 ▾'; font-size: 11.5px; color: #64748B; }
  details.adv-box[open] summary::after { content: '접기 ▴'; }
  details.adv-box[open] summary { color: #E2E8F0; margin-bottom: 12px; }
  .adv-grid { display: grid; grid-template-columns: 1fr 1.8fr; gap: 12px; }
  .apply-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-top: 10px; padding-top: 10px; border-top: 1px solid #1E293B; }
  .apply-row select { flex: 1; min-width: 180px; padding: 7px 10px; font-size: 13px; }
  .apply-row button { padding: 7px 12px; font-size: 13px; }
  .create-foot {
    margin-top: 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }
  .create-submit {
    padding: 11px 22px;
    font-size: 14px;
    font-weight: 700;
    background: linear-gradient(135deg, #0284C7, #1D4FBF);
    border: 1px solid #38BDF8;
    box-shadow: 0 4px 16px rgba(2, 132, 199, 0.3);
  }
  .create-submit:hover { filter: brightness(1.08); background: linear-gradient(135deg, #0284C7, #1D4FBF); }
  .preview-wrap { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
  .preview-label { font-size: 12px; color: #94A3B8; display: flex; justify-content: space-between; }
  .preview-box {
    aspect-ratio: 16 / 9;
    width: 100%;
    border-radius: 10px;
    overflow: hidden;
    border: 1px solid #334155;
    display: flex;
    flex-direction: column;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  }
  .pv-header {
    padding: 10px 14px;
    border-bottom: 3px solid #1D4FBF;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 13px;
    font-weight: 700;
  }
  .pv-accent-tag { font-size: 11px; font-weight: 700; }
  .pv-body {
    flex: 1;
    padding: 12px 14px;
    display: grid;
    grid-template-columns: 1.15fr 1fr;
    gap: 10px;
  }
  .pv-card {
    border-radius: 7px;
    padding: 10px;
    border: 1px solid #C3CEDC;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 6px;
  }
  .pv-card-title { font-size: 12px; font-weight: 700; }
  .pv-card-sub { font-size: 11px; line-height: 1.35; }
  .pv-pill {
    display: inline-block;
    align-self: flex-start;
    font-size: 10px;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 999px;
    color: #FFFFFF;
  }
  .deck-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
    gap: 16px;
  }
  .deck-item {
    background: #111C33;
    border: 1px solid #1E293B;
    border-radius: 12px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transition: border-color 0.15s ease, transform 0.15s ease;
  }
  .deck-item:hover { border-color: #38BDF8; transform: translateY(-1px); }
  .deck-banner {
    height: 68px;
    width: 100%;
    display: flex;
    flex-direction: column;
    border-bottom: 1px solid #1E293B;
    cursor: pointer;
  }
  .deck-banner-bar { height: 20px; display: flex; align-items: center; justify-content: space-between; padding: 0 12px; font-size: 9px; font-weight: 700; letter-spacing: 0.04em; }
  .deck-banner-body { flex: 1; padding: 8px 12px; display: grid; grid-template-columns: 1.2fr 1fr; gap: 8px; }
  .deck-banner-tile { border-radius: 4px; opacity: 0.92; display: flex; align-items: center; padding: 0 8px; }
  .deck-banner-line { height: 4px; border-radius: 99px; width: 65%; }
  .deck-item-inner { padding: 14px 16px 16px; display: flex; flex-direction: column; gap: 10px; flex: 1; }
  .deck-title { font-size: 16px; font-weight: 700; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .deck-title-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0; }
  .badge { font-size: 11px; padding: 2px 8px; border-radius: 999px; background: #1E293B; color: #38BDF8; white-space: nowrap; flex-shrink: 0; font-weight: 700; }
  .meta { font-size: 12.5px; color: #94A3B8; line-height: 1.4; display: flex; align-items: center; justify-content: space-between; gap: 6px; }
  .card-swatches { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; }
  .card-dot { width: 10px; height: 10px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.28); display: inline-block; }
  .actions { display: flex; gap: 6px; margin-top: auto; flex-wrap: nowrap; }
  .actions button { padding: 7px 11px; font-size: 12.5px; }
  .actions .btn-open { flex: 1; }
  .status-msg { font-size: 13px; color: #F87171; min-height: 18px; }
  @media (max-width: 900px) {
    .create-grid, .adv-grid, .theme-studio { grid-template-columns: 1fr; }
    .hdr-sub { display: none; }
  }
</style>
</head>
<body>
<header>
  <div class="hdr-left">
    <h1>deck-studio <span class="ver">v${escapeHtml(VERSION)}</span></h1>
    <span class="hdr-sub">브라우저로 만들고 HTML 한 파일로 발표</span>
  </div>
  <a href="#create-section" style="text-decoration:none;"><button type="button">+ 새 발표자료</button></a>
</header>
<main>
  <section class="card">
    <div class="sec-head">
      <h2>내 발표자료</h2>
      <span id="deck-count-label" class="sec-count"></span>
    </div>
    <div id="deck-list" class="deck-grid"></div>
  </section>

  <section id="create-section" class="card">
    <div class="sec-head">
      <h2>새 발표자료 만들기</h2>
      <span class="sec-count">색을 고르거나 이미지를 떨어뜨리면 바로 테마가 맞춰집니다</span>
    </div>
    <form id="create-form">
      <div class="create-grid">
        <label>발표 제목
          <input id="new-title" type="text" placeholder="예: Q3 제품 전략 보고" required />
        </label>
        <label>비주얼 스타일
          <select id="new-visual">
            <option value="executive-cool-corporate">Executive Cool (기본)</option>
            <option value="swiss-editorial">Swiss Editorial</option>
            <option value="technical-blueprint">Technical Blueprint</option>
            <option value="warm-consulting">Warm Consulting</option>
            <option value="product-keynote">Product Keynote</option>
            <option value="data-first-minimal">Data-First Minimal</option>
            <option value="industrial-hmi">Industrial HMI</option>
            <option value="custom">직접 만든 팔레트 (Custom)</option>
          </select>
        </label>
        <label>헤더 스타일
          <select id="new-header-style">
            <option value="band">기본 네이비 바 (Band)</option>
            <option value="minimal">미니멀 잡지형 (Minimal)</option>
            <option value="floating">플로팅 캡슐 (Floating)</option>
            <option value="canvas">자유 캔버스 (바 없음)</option>
          </select>
        </label>
      </div>

      <div class="theme-studio">
        <div class="theme-col">
          <div class="theme-head">
            <strong>외부 팔레트 · 이미지 테마 어댑터</strong>
            <div class="ext-links">
              <a href="https://colorhunt.co/" target="_blank" rel="noopener noreferrer">Color Hunt ↗</a>
              <a href="https://coolors.co/palettes/trending" target="_blank" rel="noopener noreferrer">Coolors ↗</a>
            </div>
          </div>
          <input id="palette-input" type="text" placeholder="Color Hunt / Coolors URL, HEX(#...), CSS 변수 붙여넣기" />
          <div id="image-drop" class="dropzone" tabindex="0">스크린샷·레퍼런스 이미지 드롭 또는 클릭 (로컬 색상 추출)</div>
          <input id="image-file" type="file" accept="image/*" style="display:none" />
          <div class="btn-row">
            <button type="button" id="btn-random-palette" class="secondary">무한 새 팔레트 뽑기</button>
            <button type="button" id="btn-toggle-mode" class="secondary">라이트 ↔ 다크</button>
            <button type="button" id="btn-shuffle-roles" class="secondary">역할 섞기</button>
          </div>
          <div id="palette-swatches" class="swatches"></div>
        </div>

        <div class="preview-wrap">
          <div class="preview-label">
            <span>슬라이드 실시간 테마 미리보기</span>
            <span id="preview-mode-text"></span>
          </div>
          <div id="theme-preview" class="preview-box">
            <div id="pv-header" class="pv-header">
              <span id="pv-header-title">핵심 결론 헤드라인</span>
              <span id="pv-accent-tag" class="pv-accent-tag">KEY POINT</span>
            </div>
            <div id="pv-body" class="pv-body">
              <div id="pv-card-1" class="pv-card">
                <div>
                  <div id="pv-c1-title" class="pv-card-title">시각 증거 영역</div>
                  <div id="pv-c1-sub" class="pv-card-sub">차트·캡처·구조도 배치</div>
                </div>
                <span id="pv-pill" class="pv-pill">핵심 수치 24.5%</span>
              </div>
              <div id="pv-card-2" class="pv-card">
                <div>
                  <div id="pv-c2-title" class="pv-card-title">인사이트 요약</div>
                  <div id="pv-c2-sub" class="pv-card-sub">배경 대비 4.5:1 이상 자동 보정</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <details class="adv-box">
        <summary>고급 옵션 (폴더명 · 아트 디렉션 · 기존 덱 적용 · 폰트 설치)</summary>
        <div class="adv-grid">
          <label>폴더명 (선택, 영문 소문자/숫자/-)
            <input id="new-slug" type="text" placeholder="미입력 시 자동 생성" />
          </label>
          <label>아트 디렉션 한 줄 (선택 · AI가 전 장표에 반영)
            <input id="new-art-dir" type="text" placeholder="예: 애플 키노트 다크 톤, 광학 렌즈 메타포, 뻔한 3열 카드 금지" />
          </label>
        </div>
        <div id="apply-deck-wrap" class="apply-row" style="display:none">
          <select id="apply-deck-select"></select>
          <button type="button" id="btn-apply-theme" class="secondary">기존 덱에 적용</button>
        </div>
        <div id="font-install-wrap" class="apply-row" style="display:none">
          <select id="font-preset-select">
            ${listFontPresets()
              .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.label)}</option>`)
              .join('')}
          </select>
          <button type="button" id="btn-install-font" class="secondary">폰트 번들 설치</button>
        </div>
      </details>

      <div class="create-foot">
        <div id="create-err" class="status-msg"></div>
        <button type="submit" class="create-submit">만들기 및 열기</button>
      </div>
    </form>
  </section>
</main>
<script type="module">
  import {
    BUILTIN_VISUAL_THEMES,
    parsePaletteInput,
    buildThemeFromColors,
    generateHarmoniousPalette,
    extractColorsFromPixels
  } from '/__hub/palette.mjs';

  var initialDecks = ${safeDecksJson};
  var listEl = document.getElementById('deck-list');
  var errEl = document.getElementById('create-err');
  var visualSelect = document.getElementById('new-visual');
  var paletteInput = document.getElementById('palette-input');
  var imageDrop = document.getElementById('image-drop');
  var imageFile = document.getElementById('image-file');
  var swatchesEl = document.getElementById('palette-swatches');
  var applyWrap = document.getElementById('apply-deck-wrap');
  var applySelect = document.getElementById('apply-deck-select');
  var fontWrap = document.getElementById('font-install-wrap');
  var fontPresetSelect = document.getElementById('font-preset-select');
  var headerStyleSelect = document.getElementById('new-header-style');
  var artDirInput = document.getElementById('new-art-dir');

  var currentDecks = initialDecks.slice();
  var currentVariant = 0;
  var currentTheme = Object.assign({}, BUILTIN_VISUAL_THEMES['executive-cool-corporate']);
  var currentPaletteColors = [
    currentTheme.headerBg,
    currentTheme.canvasBg,
    currentTheme.accent,
    currentTheme.accentBright,
    currentTheme.ink
  ];

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    var ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    return Promise.resolve();
  }

  function renderThemePreview() {
    var pvHeader = document.getElementById('pv-header');
    var pvHeaderTitle = document.getElementById('pv-header-title');
    var pvAccentTag = document.getElementById('pv-accent-tag');
    var pvBody = document.getElementById('pv-body');
    var pvCard1 = document.getElementById('pv-card-1');
    var pvCard2 = document.getElementById('pv-card-2');
    var pvC1Title = document.getElementById('pv-c1-title');
    var pvC1Sub = document.getElementById('pv-c1-sub');
    var pvC2Title = document.getElementById('pv-c2-title');
    var pvC2Sub = document.getElementById('pv-c2-sub');
    var pvPill = document.getElementById('pv-pill');
    var modeText = document.getElementById('preview-mode-text');

    var hs = headerStyleSelect ? headerStyleSelect.value : 'band';
    pvHeader.style.margin = hs === 'floating' ? '8px 10px 0' : '0';
    pvHeader.style.borderRadius = hs === 'floating' ? '8px' : '0';
    if (hs === 'minimal' || hs === 'canvas') {
      pvHeader.style.background = currentTheme.canvasBg;
      pvHeader.style.color = currentTheme.ink;
      pvHeader.style.borderBottom = hs === 'canvas' ? 'none' : '1px solid ' + currentTheme.line;
      pvHeaderTitle.style.color = currentTheme.ink;
      pvAccentTag.style.color = currentTheme.accent;
    } else {
      pvHeader.style.background = currentTheme.headerBg;
      pvHeader.style.color = currentTheme.headerInk;
      pvHeader.style.borderBottom = '3px solid ' + currentTheme.accent;
      pvHeaderTitle.style.color = currentTheme.headerInk;
      pvAccentTag.style.color = currentTheme.accentBright;
    }
    pvBody.style.background = currentTheme.canvasBg;
    [pvCard1, pvCard2].forEach(function (card) {
      card.style.background = currentTheme.surface;
      card.style.borderColor = currentTheme.line;
    });
    pvC1Title.style.color = currentTheme.ink;
    pvC2Title.style.color = currentTheme.ink;
    pvC1Sub.style.color = currentTheme.muted;
    pvC2Sub.style.color = currentTheme.muted;
    pvPill.style.background = currentTheme.accent;
    modeText.textContent = (currentTheme.mode === 'dark' ? '다크 모드' : '라이트 모드') + ' · ' + currentTheme.visualLanguage;

    swatchesEl.innerHTML = '';
    var showColors = (currentPaletteColors && currentPaletteColors.length)
      ? currentPaletteColors
      : [currentTheme.headerBg, currentTheme.canvasBg, currentTheme.accent, currentTheme.accentBright];
    showColors.forEach(function (hex) {
      var chip = document.createElement('span');
      chip.className = 'swatch';
      var dot = document.createElement('span');
      dot.className = 'swatch-dot';
      dot.style.background = hex;
      var txt = document.createElement('span');
      txt.textContent = hex;
      chip.appendChild(dot);
      chip.appendChild(txt);
      swatchesEl.appendChild(chip);
    });
  }

  function applyCustomColors(colors, mode, variant) {
    currentPaletteColors = colors;
    currentVariant = variant;
    visualSelect.value = 'custom';
    currentTheme = buildThemeFromColors(colors, {
      mode: mode,
      variant: variant,
      visualLanguage: 'custom'
    });
    renderThemePreview();
  }

  function refreshDeckSelectors(decks) {
    var userDecks = (decks || []).filter(function (d) { return !d.isDemo; });
    applySelect.innerHTML = '';
    if (userDecks.length > 0) {
      applyWrap.style.display = 'flex';
      if (fontWrap) fontWrap.style.display = 'flex';
      userDecks.forEach(function (d) {
        var opt = document.createElement('option');
        opt.value = d.dir;
        opt.textContent = d.title + ' (' + d.name + ')';
        applySelect.appendChild(opt);
      });
    } else {
      applyWrap.style.display = 'none';
      if (fontWrap) fontWrap.style.display = 'none';
    }
  }

  function renderDecks(decks) {
    currentDecks = decks || [];
    refreshDeckSelectors(currentDecks);
    var countEl = document.getElementById('deck-count-label');
    if (countEl) countEl.textContent = currentDecks.length + '개';
    listEl.innerHTML = '';
    if (!currentDecks || currentDecks.length === 0) {
      listEl.textContent = '아직 발표자료가 없습니다. 아래에서 새 발표자료를 만들어 보세요.';
      return;
    }
    currentDecks.forEach(function (d) {
      var tp = d.themePreview || {
        headerBg: '#0B1D4A',
        canvasBg: '#EDF1F6',
        surface: '#FFFFFF',
        ink: '#0F1B33',
        accent: '#1D4FBF',
        accentBright: '#38BDF8',
      };
      var card = document.createElement('div');
      card.className = 'deck-item';
      card.title = d.dir;

      function openThisDeck() {
        fetch('/__hub/open', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dir: d.dir })
        })
          .then(function (r) { return r.json(); })
          .then(function (res) {
            if (res.url) window.location.href = res.url;
            else errEl.textContent = res.error || '열기 실패';
          });
      }

      var banner = document.createElement('div');
      banner.className = 'deck-banner';
      banner.style.background = tp.canvasBg;
      banner.addEventListener('click', openThisDeck);
      var bBar = document.createElement('div');
      bBar.className = 'deck-banner-bar';
      bBar.style.background = tp.headerBg;
      bBar.style.borderBottom = '2px solid ' + tp.accent;
      bBar.innerHTML =
        '<span style="color:' + (tp.accentBright || '#38BDF8') + ';">SLIDE</span>' +
        '<span style="width:28px;height:4px;border-radius:99px;background:' + tp.accent + ';opacity:0.9;"></span>';
      var bBody = document.createElement('div');
      bBody.className = 'deck-banner-body';
      var t1 = document.createElement('div');
      t1.className = 'deck-banner-tile';
      t1.style.background = tp.surface;
      t1.innerHTML = '<span class="deck-banner-line" style="background:' + tp.accent + ';"></span>';
      var t2 = document.createElement('div');
      t2.className = 'deck-banner-tile';
      t2.style.background = tp.surface;
      t2.innerHTML = '<span class="deck-banner-line" style="width:48%;background:' + (tp.ink || '#64748B') + ';opacity:0.35;"></span>';
      bBody.appendChild(t1);
      bBody.appendChild(t2);
      banner.appendChild(bBar);
      banner.appendChild(bBody);

      var inner = document.createElement('div');
      inner.className = 'deck-item-inner';

      var head = document.createElement('div');
      head.className = 'deck-title';
      var t = document.createElement('span');
      t.className = 'deck-title-text';
      t.textContent = d.title;
      t.title = d.title;
      var b = document.createElement('span');
      b.className = 'badge';
      b.textContent = d.isDemo ? '데모 · ' + d.slideCount + '장' : d.slideCount + '장';
      head.appendChild(t);
      head.appendChild(b);

      var meta = document.createElement('div');
      meta.className = 'meta';
      var themeTxt = document.createElement('span');
      themeTxt.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      themeTxt.textContent = d.visualLanguage;
      var dotWrap = document.createElement('span');
      dotWrap.className = 'card-swatches';
      [tp.headerBg, tp.canvasBg, tp.accent, tp.accentBright].forEach(function (hex) {
        if (!hex) return;
        var dot = document.createElement('span');
        dot.className = 'card-dot';
        dot.style.background = hex;
        dot.title = hex;
        dotWrap.appendChild(dot);
      });
      meta.appendChild(themeTxt);
      meta.appendChild(dotWrap);

      var actions = document.createElement('div');
      actions.className = 'actions';

      var openBtn = document.createElement('button');
      openBtn.className = 'btn-open';
      openBtn.textContent = '열기';
      openBtn.addEventListener('click', openThisDeck);

      var folderBtn = document.createElement('button');
      folderBtn.className = 'secondary';
      folderBtn.textContent = '폴더';
      folderBtn.title = d.dir;
      folderBtn.addEventListener('click', function () {
        fetch('/__hub/open-folder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dir: d.dir })
        });
      });

      var copyBtn = document.createElement('button');
      copyBtn.className = 'secondary';
      copyBtn.textContent = '경로 복사';
      copyBtn.title = d.dir;
      copyBtn.addEventListener('click', function () {
        copyText(d.dir).then(function () {
          copyBtn.textContent = '복사됨';
          setTimeout(function () { copyBtn.textContent = '경로 복사'; }, 1200);
        });
      });

      actions.appendChild(openBtn);
      actions.appendChild(folderBtn);
      actions.appendChild(copyBtn);

      if (!d.isDemo) {
        var delBtn = document.createElement('button');
        delBtn.className = 'danger';
        delBtn.textContent = '삭제';
        delBtn.addEventListener('click', function () {
          if (!window.confirm('"' + d.title + '" 발표자료 폴더를 삭제할까요? (되돌릴 수 없습니다)')) {
            return;
          }
          fetch('/__hub/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ dir: d.dir })
          })
            .then(function (r) { return r.json().then(function (res) { return { ok: r.ok, data: res }; }); })
            .then(function (res) {
              if (!res.ok) {
                errEl.textContent = res.data.error || '삭제에 실패했습니다.';
                return;
              }
              return fetch('/__hub/decks')
                .then(function (r) { return r.json(); })
                .then(function (listData) { renderDecks(listData.decks || []); });
            });
        });
        actions.appendChild(delBtn);
      }

      inner.appendChild(head);
      inner.appendChild(meta);
      inner.appendChild(actions);
      card.appendChild(banner);
      card.appendChild(inner);
      listEl.appendChild(card);
    });
  }

  function handleImageFile(file) {
    if (!file || !file.type || !file.type.startsWith('image/')) return;
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      try {
        var canvas = document.createElement('canvas');
        var size = 96;
        canvas.width = size;
        canvas.height = size;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, size, size);
        var data = ctx.getImageData(0, 0, size, size).data;
        var extracted = extractColorsFromPixels(data, 5);
        if (extracted.length > 0) {
          errEl.textContent = '';
          paletteInput.value = extracted.join(' ');
          applyCustomColors(extracted, 'auto', 0);
        }
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      errEl.textContent = '이미지에서 색상을 읽지 못했습니다.';
    };
    img.src = url;
  }

  visualSelect.addEventListener('change', function () {
    var val = visualSelect.value;
    if (val === 'custom') {
      applyCustomColors(currentPaletteColors, currentTheme.mode || 'auto', currentVariant);
      return;
    }
    var preset = BUILTIN_VISUAL_THEMES[val];
    if (preset) {
      currentVariant = 0;
      currentTheme = Object.assign({}, preset);
      currentPaletteColors = [
        preset.headerBg,
        preset.canvasBg,
        preset.accent,
        preset.accentBright,
        preset.ink
      ];
      renderThemePreview();
    }
  });

  paletteInput.addEventListener('input', function () {
    var parsed = parsePaletteInput(paletteInput.value);
    if (parsed.colors.length > 0) {
      errEl.textContent = '';
      applyCustomColors(parsed.colors, 'auto', 0);
    }
  });

  imageDrop.addEventListener('click', function () { imageFile.click(); });
  imageDrop.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      imageFile.click();
    }
  });
  imageFile.addEventListener('change', function () {
    if (imageFile.files && imageFile.files[0]) {
      handleImageFile(imageFile.files[0]);
      imageFile.value = '';
    }
  });
  imageDrop.addEventListener('dragover', function (e) {
    e.preventDefault();
    imageDrop.classList.add('dragover');
  });
  imageDrop.addEventListener('dragleave', function () {
    imageDrop.classList.remove('dragover');
  });
  imageDrop.addEventListener('drop', function (e) {
    e.preventDefault();
    imageDrop.classList.remove('dragover');
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageFile(e.dataTransfer.files[0]);
    }
  });

  document.getElementById('btn-random-palette').addEventListener('click', function () {
    errEl.textContent = '';
    var generated = generateHarmoniousPalette();
    paletteInput.value = generated.join(' ');
    applyCustomColors(generated, currentTheme.mode === 'dark' ? 'dark' : 'auto', 0);
  });

  document.getElementById('btn-toggle-mode').addEventListener('click', function () {
    var nextMode = currentTheme.mode === 'dark' ? 'light' : 'dark';
    applyCustomColors(currentPaletteColors, nextMode, currentVariant);
  });

  document.getElementById('btn-shuffle-roles').addEventListener('click', function () {
    var nextVariant = currentVariant + 1;
    applyCustomColors(currentPaletteColors, currentTheme.mode || 'auto', nextVariant);
  });

  document.getElementById('btn-apply-theme').addEventListener('click', function () {
    var targetDir = applySelect.value;
    if (!targetDir) return;
    errEl.textContent = '';
    var btn = document.getElementById('btn-apply-theme');
    fetch('/__hub/theme', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dir: targetDir, theme: currentTheme })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          errEl.textContent = res.data.error || '테마 적용 실패';
          return;
        }
        btn.textContent = '적용됨!';
        setTimeout(function () { btn.textContent = '기존 덱에 적용'; }, 1200);
        return fetch('/__hub/decks')
          .then(function (r) { return r.json(); })
          .then(function (listData) { renderDecks(listData.decks || []); });
      });
  });

  if (headerStyleSelect) {
    headerStyleSelect.addEventListener('change', function () {
      renderThemePreview();
    });
  }

  var btnInstallFont = document.getElementById('btn-install-font');
  if (btnInstallFont) {
    btnInstallFont.addEventListener('click', function () {
      var targetDir = applySelect.value;
      var preset = fontPresetSelect.value;
      if (!targetDir || !preset) return;
      errEl.textContent = '';
      btnInstallFont.disabled = true;
      btnInstallFont.textContent = '설치 중...';
      fetch('/__hub/fonts/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dir: targetDir, preset: preset })
      })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
        .then(function (res) {
          btnInstallFont.disabled = false;
          if (!res.ok) {
            btnInstallFont.textContent = '폰트 번들 설치';
            errEl.textContent = res.data.error || '폰트 설치 실패';
            return;
          }
          btnInstallFont.textContent = '설치 완료!';
          setTimeout(function () { btnInstallFont.textContent = '폰트 번들 설치'; }, 1600);
        })
        .catch(function () {
          btnInstallFont.disabled = false;
          btnInstallFont.textContent = '폰트 번들 설치';
          errEl.textContent = '폰트 설치 요청 실패';
        });
    });
  }

  renderThemePreview();
  renderDecks(initialDecks);

  document.getElementById('create-form').addEventListener('submit', function (e) {
    e.preventDefault();
    errEl.textContent = '';
    var title = document.getElementById('new-title').value.trim();
    var slug = document.getElementById('new-slug').value.trim();
    var visualLanguage = visualSelect.value;
    var headerStyle = headerStyleSelect ? headerStyleSelect.value : 'band';
    var artDirection = artDirInput ? artDirInput.value.trim() : '';
    fetch('/__hub/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: title,
        slug: slug,
        visualLanguage: visualLanguage,
        headerStyle: headerStyle,
        artDirection: artDirection || null,
        theme: currentTheme
      })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          errEl.textContent = res.data.error || '생성에 실패했습니다.';
          return;
        }
        window.location.href = res.data.url;
      })
      .catch(function (err) {
        errEl.textContent = err.message;
      });
  });
</script>
</body>
</html>`;
}

/**
 * Start the Studio Hub server managing multiple deck dev servers.
 */
export async function startStudio({ toolRoot, port = 3000 } = {}) {
  const absTool = path.resolve(toolRoot);
  const pool = new Map(); // posixAbsDir -> { port, close }
  let boundPort = null;

  function isAllowedDeckDir(candidateAbs) {
    const posix = toPosix(candidateAbs);
    return listDecks(absTool).some((d) => d.dir === posix);
  }

  async function openDeckServer(absDir) {
    const key = toPosix(path.resolve(absDir));
    if (pool.has(key)) {
      return pool.get(key);
    }
    const hubUrl = `http://127.0.0.1:${boundPort}/`;
    const srv = await startServer({ root: absDir, port: 0, hubUrl });
    pool.set(key, srv);
    return srv;
  }

  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const pathname = reqUrl.pathname;

      if (pathname === '/' && req.method === 'GET') {
        const decks = listDecks(absTool);
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(renderHubHtml(decks));
        return;
      }

      if (pathname === '/__hub/palette.mjs' && req.method === 'GET') {
        const paletteCode = fs.readFileSync(new URL('./lib/palette.mjs', import.meta.url), 'utf8');
        res.writeHead(200, {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(paletteCode);
        return;
      }

      if (pathname === '/__hub/decks' && req.method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(JSON.stringify({ decks: listDecks(absTool) }));
        return;
      }

      if (pathname === '/__hub/create' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const title = String(body.title || '').trim();
        if (!title) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: '발표 제목을 입력해 주세요.' }));
          return;
        }
        const decksRoot = path.join(absTool, 'decks');
        fs.mkdirSync(decksRoot, { recursive: true });
        const existingNames = new Set(fs.readdirSync(decksRoot));
        let slug = String(body.slug || '').trim();
        if (!slug) {
          slug = slugifyTitle(title, existingNames);
        } else if (!/^[a-z][a-z0-9-]*$/.test(slug)) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: '폴더명은 영문 소문자로 시작하는 소문자·숫자·하이픈만 허용됩니다.' }));
          return;
        }
        const targetDir = path.join(decksRoot, slug);
        if (fs.existsSync(targetDir)) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: `이미 존재하는 폴더입니다: decks/${slug}` }));
          return;
        }
        initDeck(targetDir, {
          title,
          visualLanguage: body.visualLanguage || 'executive-cool-corporate',
          headerStyle: body.headerStyle || null,
          artDirection: body.artDirection || null,
          theme: body.theme || null,
        });
        const srv = await openDeckServer(targetDir);
        const deck = readDeckSummary(targetDir, false);
        res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ deck, url: `http://127.0.0.1:${srv.port}/` }));
        return;
      }

      if (pathname === '/__hub/open' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const targetAbs = path.resolve(String(body.dir || ''));
        if (!isAllowedDeckDir(targetAbs)) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: '허용되지 않은 덱 경로입니다.' }));
          return;
        }
        const srv = await openDeckServer(targetAbs);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ url: `http://127.0.0.1:${srv.port}/` }));
        return;
      }

      if (pathname === '/__hub/open-folder' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const targetAbs = path.resolve(String(body.dir || ''));
        if (!isAllowedDeckDir(targetAbs)) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: '허용되지 않은 덱 경로입니다.' }));
          return;
        }
        openFolder(targetAbs);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (pathname === '/__hub/fonts/install' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const targetAbs = path.resolve(String(body.dir || ''));
        const decksRoot = path.resolve(absTool, 'decks');
        const isUserDeck =
          path.dirname(targetAbs) === decksRoot &&
          fs.existsSync(path.join(targetAbs, 'deck.json')) &&
          isAllowedDeckDir(targetAbs);
        if (!isUserDeck) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: '폰트를 설치할 수 없는 덱 경로입니다(decks/ 하위 사용자 덱만 가능).' }));
          return;
        }
        try {
          const installed = await installFontPreset(targetAbs, String(body.preset || '').trim());
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: true, ...installed }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
        return;
      }

      if (pathname === '/__hub/theme' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const targetAbs = path.resolve(String(body.dir || ''));
        const decksRoot = path.resolve(absTool, 'decks');
        const isUserDeck =
          path.dirname(targetAbs) === decksRoot &&
          fs.existsSync(path.join(targetAbs, 'deck.json')) &&
          isAllowedDeckDir(targetAbs);
        if (!isUserDeck) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: '테마를 수정할 수 없는 덱 경로입니다(decks/ 하위 사용자 덱만 가능).' }));
          return;
        }
        const cleanTheme = sanitizeThemePatch(body.theme);
        const hasColorToken = [
          'stageBg',
          'canvasBg',
          'surface',
          'ink',
          'muted',
          'line',
          'accent',
          'accentBright',
          'headerBg',
          'headerInk',
        ].some((k) => k in cleanTheme);
        if (!hasColorToken) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: '유효한 색상 토큰이 포함된 theme 객체가 필요합니다.' }));
          return;
        }
        const deckJsonPath = path.join(targetAbs, 'deck.json');
        const raw = JSON.parse(stripBom(fs.readFileSync(deckJsonPath, 'utf8')));
        const preserved = raw.theme && typeof raw.theme === 'object' ? { ...raw.theme } : {};
        for (const key of [
          'stageBg',
          'canvasBg',
          'surface',
          'ink',
          'muted',
          'line',
          'accent',
          'accentBright',
          'headerBg',
          'headerInk',
          'mode',
          'palette',
          'visualLanguage',
        ]) {
          delete preserved[key];
        }
        raw.theme = { ...preserved, ...cleanTheme };
        fs.writeFileSync(deckJsonPath, JSON.stringify(raw, null, 2) + '\n', 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, deck: readDeckSummary(targetAbs, false) }));
        return;
      }

      if (pathname === '/__hub/delete' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const targetAbs = path.resolve(String(body.dir || ''));
        const decksRoot = path.resolve(absTool, 'decks');
        const isUserDeck =
          path.dirname(targetAbs) === decksRoot &&
          fs.existsSync(path.join(targetAbs, 'deck.json')) &&
          isAllowedDeckDir(targetAbs);
        if (!isUserDeck) {
          res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: '삭제할 수 없는 덱 경로입니다(decks/ 하위 사용자 덱만 삭제 가능).' }));
          return;
        }
        const key = toPosix(targetAbs);
        if (pool.has(key)) {
          await pool.get(key).close();
          pool.delete(key);
        }
        try {
          fs.rmSync(targetAbs, { recursive: true, force: true });
        } catch (err) {
          await new Promise((r) => setTimeout(r, 150));
          fs.rmSync(targetAbs, { recursive: true, force: true });
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      res.writeHead(404);
      res.end('Not Found');
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  const maxAttempts = port === 0 ? 1 : 20;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const tryPort = port === 0 ? 0 : port + attempt;
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(tryPort, '127.0.0.1', () => {
          server.removeListener('error', reject);
          resolve();
        });
      });
      boundPort = server.address().port;
      break;
    } catch (err) {
      if (err.code === 'EADDRINUSE' && attempt < maxAttempts - 1) continue;
      throw err;
    }
  }

  return {
    port: boundPort,
    async close() {
      const closers = Array.from(pool.values()).map((s) => s.close());
      pool.clear();
      await Promise.all(closers);
      await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}
