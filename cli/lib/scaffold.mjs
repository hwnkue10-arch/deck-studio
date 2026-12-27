import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION } from '../version.mjs';
import { sanitizeThemePatch } from './palette.mjs';
import { VALID_HEADER_STYLES } from './manifest.mjs';
import { stripBom } from './util.mjs';

const TOOL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SLUG_RE = /^[a-z][a-z0-9-]*$/;

function readJson(file) {
  return JSON.parse(stripBom(fs.readFileSync(file, 'utf8')));
}

function buildDeckBat() {
  const lines = [
    '@echo off',
    'cd /d "%~dp0"',
    'where node >nul 2>nul',
    'if not errorlevel 1 goto :run_path',
    'if exist "%ProgramFiles%\\nodejs\\node.exe" goto :run_pf',
    'echo [ERROR] Node.js v20+ is required: https://nodejs.org',
    'pause',
    'exit /b 1',
    ':run_path',
    'node cli\\deck.mjs dev --open',
    'if errorlevel 1 pause',
    'exit /b %errorlevel%',
    ':run_pf',
    '"%ProgramFiles%\\nodejs\\node.exe" cli\\deck.mjs dev --open',
    'if errorlevel 1 pause',
    'exit /b %errorlevel%',
    '',
  ];
  return lines.join('\r\n');
}

/**
 * Generate a valid slide/folder slug from a title string, avoiding existingIds.
 */
export function slugifyTitle(title, existingIds = new Set()) {
  const base = String(title ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  let candidate = /^[a-z][a-z0-9-]*$/.test(base) ? base : '';
  if (candidate && !existingIds.has(candidate)) {
    return candidate;
  }
  const prefix = candidate || 'slide';
  let n = 1;
  while (existingIds.has(`${prefix}-${n}`)) {
    n++;
  }
  return `${prefix}-${n}`;
}

/**
 * Initialize a new self-contained deck directory.
 */
export function initDeck(
  targetDir,
  { force = false, title = null, visualLanguage = null, theme = null, headerStyle = null, artDirection = null } = {}
) {
  const absTarget = path.resolve(targetDir);
  if (fs.existsSync(absTarget)) {
    const entries = fs.readdirSync(absTarget);
    if (entries.length > 0 && !force) {
      throw new Error(`대상 디렉터리가 비어 있지 않습니다: ${absTarget} (--force 옵션으로 덮어쓸 수 있습니다)`);
    }
  }

  fs.mkdirSync(absTarget, { recursive: true });

  // Copy cli/ and runtime/
  fs.cpSync(path.join(TOOL_ROOT, 'cli'), path.join(absTarget, 'cli'), { recursive: true });
  fs.cpSync(path.join(TOOL_ROOT, 'runtime'), path.join(absTarget, 'runtime'), { recursive: true });
  fs.mkdirSync(path.join(absTarget, 'runtime', 'plugins'), { recursive: true });

  // Copy templates
  fs.copyFileSync(path.join(TOOL_ROOT, 'templates', 'deck.json'), path.join(absTarget, 'deck.json'));
  const cleanTheme = theme ? sanitizeThemePatch(theme) : {};
  const hasHeaderStyle = headerStyle && VALID_HEADER_STYLES.has(String(headerStyle).trim());
  const hasArtDir =
    (typeof artDirection === 'string' && artDirection.trim()) ||
    (artDirection && typeof artDirection === 'object' && !Array.isArray(artDirection) && Object.keys(artDirection).length > 0);
  if (title || visualLanguage || Object.keys(cleanTheme).length > 0 || hasHeaderStyle || hasArtDir) {
    const deckJsonPath = path.join(absTarget, 'deck.json');
    const deck = readJson(deckJsonPath);
    if (title && String(title).trim()) deck.title = String(title).trim();
    deck.theme = { ...(deck.theme || {}), ...cleanTheme };
    if (visualLanguage && String(visualLanguage).trim()) {
      deck.theme.visualLanguage = String(visualLanguage).trim();
    }
    if (hasHeaderStyle) {
      deck.chrome = { ...(deck.chrome || {}), headerStyle: String(headerStyle).trim() };
    }
    if (hasArtDir) {
      deck.artDirection = typeof artDirection === 'string' ? artDirection.trim() : artDirection;
    }
    fs.writeFileSync(deckJsonPath, JSON.stringify(deck, null, 2) + '\n', 'utf8');
  }

  fs.writeFileSync(path.join(absTarget, '열기.bat'), buildDeckBat(), 'utf8');
  fs.copyFileSync(path.join(TOOL_ROOT, 'templates', 'AGENTS.md'), path.join(absTarget, 'AGENTS.md'));

  const guideSrc = fs.existsSync(path.join(TOOL_ROOT, 'docs', 'SLIDE_DESIGN_GUIDE.md'))
    ? path.join(TOOL_ROOT, 'docs', 'SLIDE_DESIGN_GUIDE.md')
    : path.join(TOOL_ROOT, 'templates', 'SLIDE_DESIGN_GUIDE.md');
  if (fs.existsSync(guideSrc)) {
    fs.copyFileSync(guideSrc, path.join(absTarget, 'SLIDE_DESIGN_GUIDE.md'));
  }

  fs.cpSync(path.join(TOOL_ROOT, 'templates', 'slides'), path.join(absTarget, 'slides'), {
    recursive: true,
  });

  // Assets & .deck metadata
  fs.mkdirSync(path.join(absTarget, 'assets', 'images'), { recursive: true });
  fs.mkdirSync(path.join(absTarget, 'assets', 'fonts'), { recursive: true });
  fs.mkdirSync(path.join(absTarget, '.deck'), { recursive: true });

  const toolMeta = {
    version: VERSION,
    initializedAt: new Date().toISOString(),
  };
  fs.writeFileSync(
    path.join(absTarget, '.deck', 'tool.json'),
    JSON.stringify(toolMeta, null, 2) + '\n',
    'utf8'
  );

  return { targetDir: absTarget, version: VERSION };
}

function buildStandardSlideTemplate(titleText) {
  return `<!-- LAYOUT: 1단 기본 레이아웃 | 상단 제목 + 본문 안전 영역(.safe) -->
<style>
  .panel {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 36px;
    font-size: 24px;
    line-height: 1.6;
  }
</style>

<section data-steps="0">
  <h1 slot="title">${titleText}</h1>
  <p slot="source">출처 또는 기준을 입력하세요</p>

  <div class="safe">
    <div class="panel fu" data-s="0">
      여기에 슬라이드 본문을 작성하세요.
    </div>
  </div>
</section>

<template class="slide-note">
말할 것
이 장표의 핵심 발표 대본을 적습니다.

질문 대비
세부 조건이나 근거 수치를 적습니다.
</template>
`;
}

function buildBleedSlideTemplate(titleText, chapterText) {
  return `<!-- LAYOUT: 풀블리드 장표 | 전면 다크 배경 + 안전선(96px) 타이포 -->
<style>
  .bleed-box {
    width: 100%;
    height: 100%;
    background: var(--header-bg);
    color: var(--header-ink);
    padding: 96px;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .bleed-kicker {
    font-size: 24px;
    color: var(--accent-2);
    font-weight: 700;
    margin-bottom: 16px;
  }
  .bleed-title {
    font-size: 68px;
    line-height: 1.2;
    margin: 0;
  }
</style>

<section data-layout="bleed" data-steps="0">
  <div class="bleed-box">
    <div class="bleed-kicker fu" data-s="0">${chapterText}</div>
    <h1 class="bleed-title fu" data-s="0" style="--d: 90ms">${titleText}</h1>
  </div>
</section>
`;
}

/**
 * Create a new slide fragment and register it in deck.json.
 */
export function newSlide(root, slug, { after = null, layout = 'standard', chapter = '새 챕터', title = null } = {}) {
  if (!SLUG_RE.test(slug)) {
    throw new Error(`슬라이드 슬러그("${slug}")는 ^[a-z][a-z0-9-]*$ 형식이어야 합니다.`);
  }
  if (layout !== 'standard' && layout !== 'bleed') {
    throw new Error(`--layout은 standard 또는 bleed여야 합니다: ${layout}`);
  }

  const deckJsonPath = path.join(root, 'deck.json');
  if (!fs.existsSync(deckJsonPath)) {
    throw new Error(`deck.json을 찾을 수 없습니다: ${deckJsonPath}`);
  }

  const deck = readJson(deckJsonPath);
  if (!Array.isArray(deck.slides)) {
    throw new Error('deck.json의 slides가 배열이 아닙니다.');
  }
  if (deck.slides.some((s) => s.id === slug)) {
    throw new Error(`이미 존재하는 슬라이드 ID입니다: ${slug}`);
  }

  const relFile = `slides/${slug}.html`;
  const absFile = path.join(root, relFile);
  if (fs.existsSync(absFile)) {
    throw new Error(`이미 존재하는 슬라이드 파일입니다: ${relFile}`);
  }

  const slideTitle = title || slug;
  const content =
    layout === 'bleed'
      ? buildBleedSlideTemplate(slideTitle, chapter)
      : buildStandardSlideTemplate(slideTitle);

  fs.mkdirSync(path.dirname(absFile), { recursive: true });
  fs.writeFileSync(absFile, content, 'utf8');

  const newEntry = {
    id: slug,
    file: relFile,
    chapter,
    title: slideTitle,
  };

  if (after) {
    const idx = deck.slides.findIndex((s) => s.id === after);
    if (idx === -1) {
      throw new Error(`--after 대상 슬라이드 ID를 찾을 수 없습니다: ${after}`);
    }
    deck.slides.splice(idx + 1, 0, newEntry);
  } else {
    deck.slides.push(newEntry);
  }

  fs.writeFileSync(deckJsonPath, JSON.stringify(deck, null, 2) + '\n', 'utf8');
  return { id: slug, file: relFile, entry: newEntry };
}

/**
 * Reorder deck.json slides array according to `orderIds` (must match exact ID set).
 */
export function reorderSlides(root, orderIds) {
  if (!Array.isArray(orderIds) || orderIds.length === 0) {
    throw new Error('정렬할 슬라이드 ID 목록이 비어 있습니다.');
  }
  const deckJsonPath = path.join(root, 'deck.json');
  if (!fs.existsSync(deckJsonPath)) {
    throw new Error(`deck.json을 찾을 수 없습니다: ${deckJsonPath}`);
  }
  const deck = readJson(deckJsonPath);
  if (!Array.isArray(deck.slides)) {
    throw new Error('deck.json의 slides가 배열이 아닙니다.');
  }

  const byId = new Map();
  for (const s of deck.slides) {
    byId.set(s.id, s);
  }
  if (orderIds.length !== deck.slides.length || new Set(orderIds).size !== deck.slides.length) {
    throw new Error('요청한 슬라이드 순서가 현재 deck.json의 슬라이드 목록과 일치하지 않습니다.');
  }
  const nextSlides = [];
  for (const id of orderIds) {
    const entry = byId.get(id);
    if (!entry) {
      throw new Error(`존재하지 않는 슬라이드 ID입니다: ${id}`);
    }
    nextSlides.push(entry);
  }
  deck.slides = nextSlides;
  fs.writeFileSync(deckJsonPath, JSON.stringify(deck, null, 2) + '\n', 'utf8');
  return deck.slides;
}

/**
 * Duplicate an existing slide in `root` and insert it right after `sourceId`.
 */
export function duplicateSlide(root, sourceId) {
  const deckJsonPath = path.join(root, 'deck.json');
  if (!fs.existsSync(deckJsonPath)) {
    throw new Error(`deck.json을 찾을 수 없습니다: ${deckJsonPath}`);
  }
  const deck = readJson(deckJsonPath);
  if (!Array.isArray(deck.slides)) {
    throw new Error('deck.json의 slides가 배열이 아닙니다.');
  }
  const idx = deck.slides.findIndex((s) => s.id === sourceId);
  if (idx === -1) {
    throw new Error(`복제할 슬라이드 ID를 찾을 수 없습니다: ${sourceId}`);
  }
  const src = deck.slides[idx];
  const srcAbs = path.resolve(root, src.file);
  if (!fs.existsSync(srcAbs)) {
    throw new Error(`복제할 원본 파일을 찾을 수 없습니다: ${src.file}`);
  }

  const existingIds = new Set(deck.slides.map((s) => s.id));
  const newSlug = slugifyTitle(`${sourceId}-copy`, existingIds);
  const relFile = `slides/${newSlug}.html`;
  const dstAbs = path.resolve(root, relFile);
  fs.mkdirSync(path.dirname(dstAbs), { recursive: true });
  fs.copyFileSync(srcAbs, dstAbs);

  let hasJs = false;
  const srcJsAbs = srcAbs.replace(/\.html$/i, '.js');
  if (srcJsAbs !== srcAbs && fs.existsSync(srcJsAbs)) {
    const dstJsAbs = dstAbs.replace(/\.html$/i, '.js');
    fs.copyFileSync(srcJsAbs, dstJsAbs);
    hasJs = true;
  }

  const nextEntry = {
    id: newSlug,
    file: relFile,
    chapter: src.chapter || '',
    title: `${src.title || src.id} (복사)`,
  };
  deck.slides.splice(idx + 1, 0, nextEntry);
  fs.writeFileSync(deckJsonPath, JSON.stringify(deck, null, 2) + '\n', 'utf8');
  return { id: newSlug, file: relFile, no: idx + 2, hasJs };
}

/**
 * Delete a slide entry from `deck.json` and remove its file inside `slides/`.
 */
export function deleteSlide(root, targetId) {
  const deckJsonPath = path.join(root, 'deck.json');
  if (!fs.existsSync(deckJsonPath)) {
    throw new Error(`deck.json을 찾을 수 없습니다: ${deckJsonPath}`);
  }
  const deck = readJson(deckJsonPath);
  if (!Array.isArray(deck.slides)) {
    throw new Error('deck.json의 slides가 배열이 아닙니다.');
  }
  if (deck.slides.length <= 1) {
    throw new Error('최소 1장의 슬라이드는 남아 있어야 합니다.');
  }
  const idx = deck.slides.findIndex((s) => s.id === targetId);
  if (idx === -1) {
    throw new Error(`삭제할 슬라이드 ID를 찾을 수 없습니다: ${targetId}`);
  }
  const removed = deck.slides.splice(idx, 1)[0];
  fs.writeFileSync(deckJsonPath, JSON.stringify(deck, null, 2) + '\n', 'utf8');

  const stillReferenced = deck.slides.some((s) => s.file === removed.file);
  const slidesRoot = path.resolve(root, 'slides');
  const absFile = path.resolve(root, removed.file || '');
  if (!stillReferenced && absFile.startsWith(slidesRoot + path.sep)) {
    if (fs.existsSync(absFile)) {
      fs.rmSync(absFile, { force: true });
    }
    const absJs = absFile.replace(/\.html$/i, '.js');
    if (absJs !== absFile && absJs.startsWith(slidesRoot + path.sep) && fs.existsSync(absJs)) {
      fs.rmSync(absJs, { force: true });
    }
  }
  return { deletedId: targetId, remaining: deck.slides.length };
}

/**
 * Update a slide's title and/or chapter in `deck.json`.
 */
export function updateSlideMeta(root, targetId, { title, chapter } = {}) {
  const deckJsonPath = path.join(root, 'deck.json');
  if (!fs.existsSync(deckJsonPath)) {
    throw new Error(`deck.json을 찾을 수 없습니다: ${deckJsonPath}`);
  }
  const deck = readJson(deckJsonPath);
  if (!Array.isArray(deck.slides)) {
    throw new Error('deck.json의 slides가 배열이 아닙니다.');
  }
  const slide = deck.slides.find((s) => s.id === targetId);
  if (!slide) {
    throw new Error(`수정할 슬라이드 ID를 찾을 수 없습니다: ${targetId}`);
  }
  if (title !== undefined) {
    if (typeof title !== 'string' || !title.trim()) {
      throw new Error('슬라이드 제목을 입력하세요.');
    }
    slide.title = title.trim();
  }
  if (chapter !== undefined) {
    slide.chapter = String(chapter).trim();
  }
  fs.writeFileSync(deckJsonPath, JSON.stringify(deck, null, 2) + '\n', 'utf8');
  return { slide, slides: deck.slides };
}

function buildPluginPresetSource(plugName, preset) {
  const safeName = JSON.stringify(plugName);
  if (preset === 'roi-slider') {
    return (
      `window.DeckPlugins = window.DeckPlugins || {};\n` +
      `window.DeckPlugins[${safeName}] = {\n` +
      `  mount(sec) {\n` +
      `    const range = sec.querySelector('[data-roi-input]');\n` +
      `    const out = sec.querySelector('[data-roi-out]');\n` +
      `    if (!range) return;\n` +
      `    const update = () => {\n` +
      `      const v = Number(range.value || 0);\n` +
      `      if (out) out.textContent = String(Math.round(v * 2.4));\n` +
      `    };\n` +
      `    update();\n` +
      `    range.addEventListener('input', update);\n` +
      `    sec.__deckPluginCleanups = [() => range.removeEventListener('input', update)];\n` +
      `  },\n` +
      `  unmount(sec) {\n` +
      `    (sec.__deckPluginCleanups || []).forEach((fn) => fn());\n` +
      `    sec.__deckPluginCleanups = [];\n` +
      `  },\n` +
      `};\n`
    );
  }
  if (preset === 'before-after') {
    return (
      `window.DeckPlugins = window.DeckPlugins || {};\n` +
      `window.DeckPlugins[${safeName}] = {\n` +
      `  mount(sec) {\n` +
      `    const range = sec.querySelector('[data-ba-range]');\n` +
      `    const over = sec.querySelector('[data-ba-overlay]');\n` +
      `    const handle = sec.querySelector('[data-ba-handle]');\n` +
      `    if (!range) return;\n` +
      `    const update = () => {\n` +
      `      const v = Math.max(0, Math.min(100, Number(range.value || 50)));\n` +
      `      if (over) over.style.clipPath = 'inset(0 ' + (100 - v) + '% 0 0)';\n` +
      `      if (handle) handle.style.left = v + '%';\n` +
      `    };\n` +
      `    update();\n` +
      `    range.addEventListener('input', update);\n` +
      `    sec.__deckPluginCleanups = [() => range.removeEventListener('input', update)];\n` +
      `  },\n` +
      `  unmount(sec) {\n` +
      `    (sec.__deckPluginCleanups || []).forEach((fn) => fn());\n` +
      `    sec.__deckPluginCleanups = [];\n` +
      `  },\n` +
      `};\n`
    );
  }
  // default: 'tabs-chart'
  return (
    `window.DeckPlugins = window.DeckPlugins || {};\n` +
    `window.DeckPlugins[${safeName}] = {\n` +
    `  mount(sec) {\n` +
    `    const btns = Array.from(sec.querySelectorAll('[data-tab]'));\n` +
    `    const panels = Array.from(sec.querySelectorAll('[data-tab-panel]'));\n` +
    `    if (btns.length === 0) return;\n` +
    `    const selectTab = (key) => {\n` +
    `      btns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === key));\n` +
    `      panels.forEach((p) => {\n` +
    `        const match = p.getAttribute('data-tab-panel') === key;\n` +
    `        p.style.display = match ? '' : 'none';\n` +
    `      });\n` +
    `    };\n` +
    `    const cleanups = btns.map((b) => {\n` +
    `      const fn = () => selectTab(b.getAttribute('data-tab'));\n` +
    `      b.addEventListener('click', fn);\n` +
    `      return () => b.removeEventListener('click', fn);\n` +
    `    });\n` +
    `    selectTab(btns[0].getAttribute('data-tab'));\n` +
    `    sec.__deckPluginCleanups = cleanups;\n` +
    `  },\n` +
    `  unmount(sec) {\n` +
    `    (sec.__deckPluginCleanups || []).forEach((fn) => fn());\n` +
    `    sec.__deckPluginCleanups = [];\n` +
    `  },\n` +
    `};\n`
  );
}

/**
 * Scaffold a new interactive plugin under runtime/plugins/<name>.js and register it in deck.json.
 */
export function scaffoldPlugin(root, { name = '', preset = 'tabs-chart' } = {}) {
  const deckJsonPath = path.join(root, 'deck.json');
  if (!fs.existsSync(deckJsonPath)) {
    throw new Error(`deck.json을 찾을 수 없습니다: ${deckJsonPath}`);
  }
  const deck = readJson(deckJsonPath);
  const pluginsDir = path.join(root, 'runtime', 'plugins');
  fs.mkdirSync(pluginsDir, { recursive: true });

  const used = new Set(Array.isArray(deck.plugins) ? deck.plugins.map((p) => String(p).trim()) : []);
  for (const ent of fs.readdirSync(pluginsDir, { withFileTypes: true })) {
    if (ent.isFile() && ent.name.endsWith('.js')) {
      used.add(ent.name.slice(0, -3));
    }
  }

  let base = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!/^[a-z]/.test(base)) base = base ? `widget-${base}` : '';
  let plugName = base && SLUG_RE.test(base) && !used.has(base) ? base : '';
  if (!plugName) {
    const prefix = base || 'widget';
    let n = 1;
    while (used.has(`${prefix}-${n}`)) n += 1;
    plugName = `${prefix}-${n}`;
  }

  const safePreset = ['tabs-chart', 'roi-slider', 'before-after'].includes(preset)
    ? preset
    : 'tabs-chart';
  const relFile = `runtime/plugins/${plugName}.js`;
  const absFile = path.join(root, relFile);
  fs.writeFileSync(absFile, buildPluginPresetSource(plugName, safePreset), 'utf8');

  if (!Array.isArray(deck.plugins)) deck.plugins = [];
  if (!deck.plugins.includes(plugName)) {
    deck.plugins.push(plugName);
  }
  fs.writeFileSync(deckJsonPath, JSON.stringify(deck, null, 2) + '\n', 'utf8');

  return {
    name: plugName,
    file: relFile,
    preset: safePreset,
    snippet: `<section data-steps="0" data-plugin="${plugName}">`,
  };
}

function readToolVersion(toolDir) {
  const versionFile = path.join(toolDir, 'cli', 'version.mjs');
  if (!fs.existsSync(versionFile)) {
    throw new Error(`도구 경로에 cli/version.mjs가 없습니다: ${toolDir}`);
  }
  const text = stripBom(fs.readFileSync(versionFile, 'utf8'));
  const m = text.match(/VERSION\s*=\s*['"]([^'"]+)['"]/);
  if (!m) {
    throw new Error(`VERSION 상수를 읽을 수 없습니다: ${versionFile}`);
  }
  return m[1];
}

/**
 * Upgrade cli/ and runtime/ in an existing deck from `fromToolDir`, preserving user files and runtime/plugins/.
 */
export function upgradeDeck(root, fromToolDir) {
  const absRoot = path.resolve(root);
  const absFrom = path.resolve(fromToolDir);

  const srcCli = path.join(absFrom, 'cli');
  const srcRuntime = path.join(absFrom, 'runtime');
  if (!fs.existsSync(srcCli) || !fs.existsSync(srcRuntime)) {
    throw new Error(`유효한 deck-studio 도구 경로가 아닙니다: ${absFrom}`);
  }

  const toVersion = readToolVersion(absFrom);
  const toolJsonPath = path.join(absRoot, '.deck', 'tool.json');
  let prevMeta = {};
  let fromVersion = 'unknown';
  if (fs.existsSync(toolJsonPath)) {
    try {
      prevMeta = readJson(toolJsonPath);
      if (prevMeta.version) fromVersion = prevMeta.version;
    } catch {
      // ignore invalid tool.json
    }
  }

  // Replace cli/
  const dstCli = path.join(absRoot, 'cli');
  fs.rmSync(dstCli, { recursive: true, force: true });
  fs.cpSync(srcCli, dstCli, { recursive: true });

  // Update runtime/ while preserving runtime/plugins/
  const dstRuntime = path.join(absRoot, 'runtime');
  fs.mkdirSync(dstRuntime, { recursive: true });
  fs.mkdirSync(path.join(dstRuntime, 'plugins'), { recursive: true });
  for (const ent of fs.readdirSync(srcRuntime, { withFileTypes: true })) {
    if (ent.name === 'plugins') continue;
    const s = path.join(srcRuntime, ent.name);
    const d = path.join(dstRuntime, ent.name);
    fs.rmSync(d, { recursive: true, force: true });
    fs.cpSync(s, d, { recursive: true });
  }

  fs.mkdirSync(path.dirname(toolJsonPath), { recursive: true });
  const nextMeta = {
    ...prevMeta,
    version: toVersion,
    upgradedAt: new Date().toISOString(),
  };
  fs.writeFileSync(toolJsonPath, JSON.stringify(nextMeta, null, 2) + '\n', 'utf8');

  return { fromVersion, toVersion };
}
