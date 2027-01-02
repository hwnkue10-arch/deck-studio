import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startStudio } from '../cli/studio.mjs';
import { startServer } from '../cli/server.mjs';
import { stripBom } from '../cli/lib/util.mjs';

test('Studio Hub creates deck with 열기.bat, starts pooled dev server, and shuts down cleanly', async () => {
  const tmpTool = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-hub-'));
  fs.mkdirSync(path.join(tmpTool, 'decks'), { recursive: true });

  const hub = await startStudio({ toolRoot: tmpTool, port: 0 });
  const hubBase = `http://127.0.0.1:${hub.port}`;

  try {
    const resHome = await fetch(`${hubBase}/`);
    assert.equal(resHome.status, 200);
    const homeHtml = await resHome.text();
    assert.ok(homeHtml.includes('새 발표자료 만들기'));
    assert.ok(homeHtml.includes('/__hub/palette.mjs'));
    assert.equal(homeHtml.includes('expression-menu'), false);

    const resPalette = await fetch(`${hubBase}/__hub/palette.mjs`);
    assert.equal(resPalette.status, 200);
    assert.ok((resPalette.headers.get('content-type') || '').includes('javascript'));

    const customTheme = {
      visualLanguage: 'custom',
      mode: 'dark',
      stageBg: '#060911',
      canvasBg: '#0E1726',
      surface: '#19273D',
      ink: '#F8FAFC',
      muted: '#94A3B8',
      line: '#2A3B55',
      accent: '#FF6B4A',
      accentBright: '#FFD166',
      headerBg: '#121E33',
      headerInk: '#F8FAFC',
    };

    const resCreate = await fetch(`${hubBase}/__hub/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '배터리 공정 보고',
        slug: '',
        visualLanguage: 'custom',
        theme: customTheme,
      }),
    });
    assert.equal(resCreate.status, 201);
    const created = await resCreate.json();
    assert.ok(created.url.startsWith('http://127.0.0.1:'));
    assert.ok(fs.existsSync(path.join(tmpTool, 'decks', 'slide-1', '열기.bat')));
    assert.ok(fs.existsSync(path.join(tmpTool, 'decks', 'slide-1', 'deck.json')));

    const savedDeck = JSON.parse(
      stripBom(fs.readFileSync(path.join(tmpTool, 'decks', 'slide-1', 'deck.json'), 'utf8'))
    );
    assert.equal(savedDeck.theme.surface, '#19273D');
    assert.equal(savedDeck.theme.headerBg, '#121E33');
    assert.equal(savedDeck.theme.accent, '#FF6B4A');

    const resDeck = await fetch(created.url);
    assert.equal(resDeck.status, 200);
    const deckHtml = await resDeck.text();
    assert.ok(deckHtml.includes('deck-studio-bar'));
    assert.ok(deckHtml.includes('DeckPromptStudio'));
    assert.ok(deckHtml.includes('ds-prompt-drawer'));
    assert.ok(deckHtml.includes('intent-smart-chart'));
    assert.ok(deckHtml.includes('radar-chart'));
    assert.ok(deckHtml.includes('polar-area'));
    assert.ok(deckHtml.includes('combo-bar-line'));
    assert.ok(deckHtml.includes('swot-grid'));
    assert.ok(deckHtml.includes('swimlane-flow'));
    assert.ok(deckHtml.includes('deck-full-draft'));
    assert.ok(deckHtml.includes('ds-ps-preview-toggle'));
    assert.ok(deckHtml.includes('ds-ps-preview-overlay'));
    assert.ok(deckHtml.includes('ds-ps-page-picker'));
    assert.ok(deckHtml.includes('ds-ps-scope-select'));
    assert.ok(deckHtml.includes('[수정 대상 페이지'));
    assert.ok(deckHtml.includes('openWithComment'));
    assert.ok(deckHtml.includes('intent-html-motion'));
    assert.ok(deckHtml.includes('intent-color-rhythm'));
    assert.ok(deckHtml.includes('flow-dash-loop'));
    assert.ok(deckHtml.includes('deck-time-pacing'));
    assert.ok(deckHtml.includes('deck-audience-adapt'));
    assert.ok(deckHtml.includes('fitRailThumbs'));
    assert.ok(deckHtml.includes('aspect-ratio:16/9'));
    assert.ok(deckHtml.includes('.flow-dash'));
    assert.ok(deckHtml.includes('.cm-loop'));
    assert.ok(deckHtml.includes('.pulse-ring'));
    assert.ok(deckHtml.includes('.scan-beam'));
    assert.ok(deckHtml.includes('toggleLoupeZoom'));
    assert.equal(deckHtml.includes('ds-ps-plugin-bar'), false);
    assert.ok(deckHtml.includes('interactive-roi-calc'));
    assert.ok(deckHtml.includes('intent-live-simulator'));
    assert.ok(deckHtml.includes('intent-geo-infographic'));
    assert.ok(deckHtml.includes('intent-smart-transition'));
    assert.ok(deckHtml.includes('intent-smart-typography'));
    assert.ok(deckHtml.includes('intent-smart-backdrop'));
    assert.ok(deckHtml.includes('intent-smart-gallery'));
    assert.ok(deckHtml.includes('intent-micro-polish'));
    assert.ok(deckHtml.includes('bg-mesh-gradient'));
    assert.ok(deckHtml.includes('bg-aurora'));
    assert.ok(deckHtml.includes('type-mask-reveal'));
    assert.ok(deckHtml.includes('type-split-flap'));
    assert.ok(deckHtml.includes('img-masonry'));
    assert.ok(deckHtml.includes('img-hotspot'));
    assert.ok(deckHtml.includes('ease-spring-overshoot'));
    assert.ok(deckHtml.includes('cursor-tilt-card'));
    assert.ok(deckHtml.includes('btn-liquid-glass'));
    assert.ok(deckHtml.includes('.bg-mesh'));
    assert.ok(deckHtml.includes('.bg-aurora'));
    assert.ok(deckHtml.includes('.txt-mask'));
    assert.ok(deckHtml.includes('.txt-highlight'));
    assert.ok(deckHtml.includes('.img-kenburns'));
    assert.ok(deckHtml.includes('.glass-card'));
    assert.ok(deckHtml.includes('--ease-spring'));
    assert.ok(deckHtml.includes('openForPin'));
    assert.ok(deckHtml.includes('onSlideChange'));
    assert.ok(deckHtml.includes('ds-btn-comments-list'));
    assert.ok(deckHtml.includes('ds-cp-apply-cmd'));
    assert.ok(deckHtml.includes('ds-checker-bg'));
    assert.ok(deckHtml.includes('deleteComment'));
    assert.ok(deckHtml.includes('describeElement'));
    assert.ok(deckHtml.includes('PIN_SVG'));
    assert.ok(deckHtml.includes('ps-scram-box'));
    assert.ok(deckHtml.includes('ps-flp'));
    assert.ok(deckHtml.includes('ps-ty-rotate'));
    assert.ok(deckHtml.includes('ps-ez-vrail'));
    assert.ok(deckHtml.includes('고퀄 자유 연출'));
    assert.ok(deckHtml.includes('trans-wipe'));
    assert.ok(deckHtml.includes('initSvgLabels'));
    assert.ok(deckHtml.includes('data-transition'));
    assert.ok(deckHtml.includes('--surface-dark:'));
    assert.ok(deckHtml.includes('.hero-wedge'));
    assert.ok(deckHtml.includes('data-interactive'));
    assert.ok(deckHtml.includes('ds-rail-counter'));
    assert.ok(deckHtml.includes('ds-btn-grid'));
    assert.ok(deckHtml.includes('deck-grid-close'));
    assert.ok(deckHtml.includes(hubBase));
    assert.ok(deckHtml.indexOf('window.__DECK_STUDIO__') < deckHtml.indexOf('deck-studio-bar'));
    assert.ok(deckHtml.includes('--surface: #19273D;'));
    assert.ok(deckHtml.includes('--header-bg: #121E33;'));

    const resThemeDenied = await fetch(`${hubBase}/__hub/theme`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dir: tmpTool, theme: customTheme }),
    });
    assert.equal(resThemeDenied.status, 403);

    const createdDir = path.join(tmpTool, 'decks', 'slide-1');
    const updatedTheme = {
      ...customTheme,
      canvasBg: '#FAF8F5',
      surface: '#FFFFFF',
      ink: '#1F1D1B',
      headerBg: '#2B2520',
      accent: '#7C1D2E',
    };
    const resThemeUpdate = await fetch(`${hubBase}/__hub/theme`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dir: createdDir, theme: updatedTheme }),
    });
    assert.equal(resThemeUpdate.status, 200);
    const resDeckAfterTheme = await fetch(created.url);
    const deckHtmlAfterTheme = await resDeckAfterTheme.text();
    assert.ok(deckHtmlAfterTheme.includes('--surface: #FFFFFF;'));
    assert.ok(deckHtmlAfterTheme.includes('--header-bg: #2B2520;'));

    const resDenied = await fetch(`${hubBase}/__hub/open`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dir: tmpTool }),
    });
    assert.equal(resDenied.status, 403);

    const resDelDenied = await fetch(`${hubBase}/__hub/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dir: tmpTool }),
    });
    assert.equal(resDelDenied.status, 403);

    const resDel = await fetch(`${hubBase}/__hub/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dir: createdDir }),
    });
    assert.equal(resDel.status, 200);
    assert.equal(fs.existsSync(createdDir), false);
  } finally {
    await hub.close();
    fs.rmSync(tmpTool, { recursive: true, force: true });
  }
});

test('Dev Studio APIs support slide creation, reorder, validate, build, and download without leaking dev scripts', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-api-'));
  fs.mkdirSync(path.join(dir, 'slides'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'deck.json'),
    JSON.stringify({
      title: 'Studio API Test',
      slides: [
        { id: 'cover', file: 'slides/cover.html', chapter: 'Intro', title: '표지' },
      ],
    }, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dir, 'slides', 'cover.html'),
    '<!-- LAYOUT: bleed cover -->\n<section data-layout="bleed"><h1 class="fu" data-s="0">Cover</h1></section>\n',
    'utf8'
  );

  const srv = await startServer({ root: dir, port: 0, hubUrl: 'http://127.0.0.1:3999/' });
  const base = `http://127.0.0.1:${srv.port}`;

  try {
    // Add Korean-only titled slide (auto slug)
    const resAdd = await fetch(`${base}/__api/slides`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '성능 비교', chapter: '결과', layout: 'standard' }),
    });
    assert.equal(resAdd.status, 201);
    const added = await resAdd.json();
    assert.equal(added.id, 'slide-1');
    assert.equal(added.no, 2);
    assert.ok(fs.existsSync(path.join(dir, 'slides', 'slide-1.html')));

    // Reorder slides
    const resReorder = await fetch(`${base}/__api/slides/reorder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order: ['slide-1', 'cover'] }),
    });
    assert.equal(resReorder.status, 200);
    const deckAfter = JSON.parse(stripBom(fs.readFileSync(path.join(dir, 'deck.json'), 'utf8')));
    assert.deepEqual(deckAfter.slides.map((s) => s.id), ['slide-1', 'cover']);

    // Duplicate slide
    const resDup = await fetch(`${base}/__api/slides/duplicate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'slide-1' }),
    });
    assert.equal(resDup.status, 201);
    const duped = await resDup.json();
    assert.equal(duped.no, 2);
    assert.ok(fs.existsSync(path.join(dir, duped.file)));

    // Delete duplicated slide
    const resDelSlide = await fetch(`${base}/__api/slides/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: duped.id }),
    });
    assert.equal(resDelSlide.status, 200);
    assert.equal(fs.existsSync(path.join(dir, duped.file)), false);

    // Delete down to 1 slide, then verify deleting the last remaining slide returns 400
    const resDelSecond = await fetch(`${base}/__api/slides/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'slide-1' }),
    });
    assert.equal(resDelSecond.status, 200);
    const resDelLast = await fetch(`${base}/__api/slides/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'cover' }),
    });
    assert.equal(resDelLast.status, 400);

    // Scaffold interactive plugin API
    const resPlug = await fetch(`${base}/__api/plugins/scaffold`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'roi-widget', preset: 'roi-slider' }),
    });
    assert.equal(resPlug.status, 201);
    const plugJson = await resPlug.json();
    assert.equal(plugJson.name, 'roi-widget');
    assert.equal(plugJson.file, 'runtime/plugins/roi-widget.js');
    assert.ok(fs.existsSync(path.join(dir, plugJson.file)));

    // Restore a second slide before build assertion
    const resAddAgain = await fetch(`${base}/__api/slides`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '복구 슬라이드', chapter: '결과', layout: 'standard' }),
    });
    assert.equal(resAddAgain.status, 201);

    // Validate
    const resVal = await fetch(`${base}/__api/validate`, { method: 'POST' });
    assert.equal(resVal.status, 200);
    const valJson = await resVal.json();
    assert.equal(valJson.errors.length, 0);

    // Build
    const resBuild = await fetch(`${base}/__api/build`, { method: 'POST' });
    assert.equal(resBuild.status, 200);
    const buildJson = await resBuild.json();
    assert.equal(buildJson.ok, true);
    assert.equal(buildJson.slidesCount, 2);

    const builtHtml = fs.readFileSync(path.join(dir, 'dist', 'deck.html'), 'utf8');
    assert.equal(builtHtml.includes('dev-inspector'), false);
    assert.equal(builtHtml.includes('deck-studio-bar'), false);
    assert.equal(builtHtml.includes('EventSource'), false);
    assert.equal(builtHtml.includes('__DECK_STUDIO__'), false);
    assert.ok(builtHtml.includes('roi-widget'));
    assert.ok(builtHtml.includes('deck-chapters'));

    // Download build
    const resDl = await fetch(`${base}/__api/download-build`);
    assert.equal(resDl.status, 200);
    assert.ok((resDl.headers.get('content-disposition') || '').includes('attachment'));
  } finally {
    await srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Prompt Studio catalog has zero duplicate card IDs and removes redundant duplicates', () => {
  const studioSrc = fs.readFileSync(
    path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', 'runtime', 'prompt-studio.js'),
    'utf8'
  );
  const matches = [...studioSrc.matchAll(/id:\s*'([^']+)',\s*\r?\n\s*category:\s*'([^']+)'/g)];
  assert.ok(matches.length >= 200);
  const seen = new Set();
  for (const m of matches) {
    assert.equal(seen.has(m[1]), false, `Duplicate card id: ${m[1]}`);
    seen.add(m[1]);
  }
  for (const required of [
    'bg-particles',
    'bg-starfield',
    'type-wave',
    'img-halftone',
    'ease-anticipation',
    'cursor-magnetic-ripple',
    'deck-time-pacing',
    'deck-audience-adapt',
    'intent-boost-legibility',
    'intent-normalize-metrics',
    'canvas-generative-art',
    'bar-chart-race',
    'vs-battle-card',
    'interactive-node-explorer',
  ]) {
    assert.ok(seen.has(required), `Expected curated card should exist: ${required}`);
  }
  for (const removed of [
    'interactive-tabs',
    'before-after-toggle',
    'live-slider-plugin',
    'dark-rhythm-break',
    'intent-interactive-widget',
    'bg-starfield-particles',
    'cut-text-visual',
    'fix-overflow',
    'sharpen-headline',
    'image-callout',
  ]) {
    assert.equal(seen.has(removed), false, `Removed duplicate should not exist: ${removed}`);
  }
  assert.equal(matches.some((m) => m[2] === 'polish'), false, 'Redundant polish category should be removed');
  assert.equal(
    matches.find((m) => m[1] === 'sidebar-toc-layout')?.[2],
    'toc',
    'sidebar-toc-layout should live under toc category'
  );
});

test('Studio and Inspector runtime scripts contain zero Unicode pictorial emojis', () => {
  const baseDir = path.resolve(
    path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')),
    '..'
  );
  for (const rel of ['runtime/engine.js', 'runtime/prompt-studio.js', 'runtime/dev-inspector.js']) {
    const src = fs.readFileSync(path.join(baseDir, rel), 'utf8');
    assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(src), false, `Unexpected pictorial emoji in ${rel}`);
  }
});

test('Engine native declarative widgets and Studio UX helpers are wired', () => {
  const baseDir = path.resolve(
    path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')),
    '..'
  );
  const engineSrc = fs.readFileSync(path.join(baseDir, 'runtime', 'engine.js'), 'utf8');
  const baseCssSrc = fs.readFileSync(path.join(baseDir, 'runtime', 'base.css'), 'utf8');
  const studioSrc = fs.readFileSync(path.join(baseDir, 'runtime', 'prompt-studio.js'), 'utf8');
  assert.match(engineSrc, /function\s+reducedMotion\s*\(\)/);
  assert.match(engineSrc, /function\s+runAutoConfettiIn\s*\(/);
  assert.match(engineSrc, /function\s+animateChapterPill\s*\(/);
  assert.match(engineSrc, /function\s+initChapterNav\s*\(/);
  assert.match(engineSrc, /function\s+animateProgressTracks\s*\(/);
  assert.match(engineSrc, /function\s+initProgressTracks\s*\(/);
  assert.ok(baseCssSrc.includes('.ch-pill'));
  assert.ok(baseCssSrc.includes('[data-progress-track]'));
  assert.ok(engineSrc.includes('data-confetti="auto"'));
  assert.ok(engineSrc.includes('data-progress-track'));
  for (const attr of [
    'data-tilt',
    'data-spotlight',
    'data-compare',
    'data-tabs',
    'data-scramble',
    'data-ripple',
    'data-lightbox',
    'data-confetti',
  ]) {
    assert.ok(engineSrc.includes(attr), `engine.js should support ${attr}`);
  }
  assert.ok(studioSrc.includes('ds-ps-recipes'));
  assert.ok(studioSrc.includes('ds-ps-data'));
  assert.ok(studioSrc.includes('ds-ps-preview-overlay'));
  assert.ok(studioSrc.includes('ds-ps-creative-btn'));
  assert.ok(studioSrc.includes('ds-ps-ref-btn'));
  assert.ok(engineSrc.includes('DeckSlideScripts'));
  assert.ok(baseCssSrc.includes('.deck-header--minimal'));
  assert.ok(baseCssSrc.includes('.deck-header--floating'));
  assert.ok(baseCssSrc.includes('.deck-header--canvas'));
  assert.ok(studioSrc.includes('플러그인 예외 허용'));
  assert.ok(studioSrc.includes('deck-thematic-toc-track'));
  assert.ok(studioSrc.includes('intent-creative-toc'));
  assert.ok(studioSrc.includes('목차·내비게이션'));
  for (const tocId of [
    'toc-metaphor-track',
    'toc-bento-index',
    'toc-editorial-index',
    'toc-route-map',
    'toc-orbital-hub',
    'toc-divider-focus',
    'toc-floating-dock',
    'toc-breadcrumb-stepper',
    'toc-summary-grid',
    'toc-accordion-agenda',
  ]) {
    assert.ok(studioSrc.includes(tocId), `prompt-studio.js should include ${tocId}`);
  }
  const defs = new Set([...studioSrc.matchAll(/@keyframes\s+(dsPs[A-Za-z0-9_]+)/g)].map((m) => m[1]));
  const refs = new Set([...studioSrc.matchAll(/animation\s*:\s*(dsPs[A-Za-z0-9_]+)/g)].map((m) => m[1]));
  assert.ok(refs.size > 0);
  for (const r of refs) {
    assert.ok(defs.has(r), `Missing @keyframes definition for ${r} in prompt-studio.js`);
  }
  // Regression guards for audited card animation fixes & dead code removal
  assert.ok(studioSrc.includes('.ps-ty-marquee'));
  assert.ok(studioSrc.includes('.ps-mq-track'));
  assert.ok(studioSrc.includes('dsPsMarquee'));
  assert.ok(studioSrc.includes('.ps-cm-beam'));
  assert.ok(studioSrc.includes('dsPsCometRun'));
  assert.ok(studioSrc.includes('.ps-l-dot{fill:#FACC15;transform-box:fill-box;transform-origin:center;}'));
  assert.ok(studioSrc.includes('.ps-dr-tip{fill:#FACC15;transform-box:fill-box;transform-origin:center;}'));
  assert.ok(studioSrc.includes('.ps-hm-pulse{fill:#FACC15;transform-box:fill-box;transform-origin:center;}'));
  assert.ok(studioSrc.includes('.ps-nt-p{fill:#FACC15;transform-box:fill-box;transform-origin:center;}'));
  assert.ok(studioSrc.includes('.ps-card:hover .ps-pl-3'));
  assert.ok(studioSrc.includes('.ps-anim-chsw'));
  assert.equal(studioSrc.includes('function renderCommentsView'), false);
  assert.equal(studioSrc.includes('function renderRecipes'), false);
  assert.equal(studioSrc.includes('function openCommentTab'), false);
  assert.equal(studioSrc.includes('Chart.js·기본차트'), false);
});
