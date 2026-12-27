import fs from 'node:fs';
import path from 'node:path';
import { VERSION } from './version.mjs';
import { formatDiag, makeDiag, makeLineIndex } from './lib/diagnostics.mjs';
import { applyEdits, escapeAttr, escapeHtml, stripBom, toPosix } from './lib/util.mjs';
import { iterateTags, parseAttrs, scanTopLevel } from './lib/html-scanner.mjs';
import { scopeCss } from './lib/css-scoper.mjs';
import { namespaceIds } from './lib/ids.mjs';
import { applySlots } from './lib/slots.mjs';
import { AssetRegistry, resolvePath, rewriteCssAssets, rewriteHtmlAssets } from './lib/assets.mjs';
import { DEFAULT_FONT_STACK, VALID_HEADER_STYLES, loadManifest } from './lib/manifest.mjs';
import { BUILTIN_VISUAL_THEMES, deriveExtendedTokens } from './lib/palette.mjs';

const THEME_VAR_MAP = {
  stageBg: '--stage-bg',
  canvasBg: '--canvas',
  surface: '--surface',
  ink: '--ink',
  muted: '--muted',
  line: '--line',
  accent: '--accent',
  accentBright: '--accent-2',
  headerBg: '--header-bg',
  headerInk: '--header-ink',
  ok: '--ok',
  warn: '--warn',
  hot: '--hot',
  bad: '--bad',
  font: '--font',
  disp: '--disp',
  mono: '--mono',
};

const PLUGIN_NAME_RE = /^[a-z][a-z0-9-]*$/;

function readPluginFile(root, name) {
  const localPath = path.join(root, 'runtime', 'plugins', `${name}.js`);
  if (fs.existsSync(localPath) && fs.statSync(localPath).isFile()) {
    return stripBom(fs.readFileSync(localPath, 'utf8'));
  }
  const builtinUrl = new URL(`../runtime/plugins/${name}.js`, import.meta.url);
  if (fs.existsSync(builtinUrl) && fs.statSync(builtinUrl).isFile()) {
    return stripBom(fs.readFileSync(builtinUrl, 'utf8'));
  }
  return null;
}

function readRuntimeFile(root, filename) {
  const localPath = path.join(root, 'runtime', filename);
  if (fs.existsSync(localPath)) {
    return stripBom(fs.readFileSync(localPath, 'utf8'));
  }
  const builtinUrl = new URL(`../runtime/${filename}`, import.meta.url);
  return stripBom(fs.readFileSync(builtinUrl, 'utf8'));
}

function dedentNote(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let minIndent = Infinity;
  for (const line of lines) {
    if (!line.trim()) continue;
    const m = line.match(/^[ \t]*/);
    if (m && m[0].length < minIndent) minIndent = m[0].length;
  }
  if (!Number.isFinite(minIndent) || minIndent === 0) {
    return lines.join('\n').trim();
  }
  return lines.map((l) => (l.trim() ? l.slice(minIndent) : '')).join('\n').trim();
}

function escapeScriptContent(str) {
  return str.replace(/<\/script/gi, '<\\/script');
}

function safeJsonForScript(obj) {
  return JSON.stringify(obj)
    .replace(/<\/script/gi, '<\\/script')
    .replace(/<!--/g, '<\\!--');
}

function makeErrorSlideSection(slide, no, diags) {
  const msg = diags.map(formatDiag).join('\n');
  return (
    `<section class="deck-error-slide" data-layout="bleed" data-slide-id="${escapeAttr(slide.id)}" data-no="${no}" data-chapter="${escapeAttr(slide.chapter)}" data-steps="0">\n` +
    `  <div class="deck-error-box">\n` +
    `    <h2>슬라이드 컴파일 오류: ${escapeHtml(slide.file)}</h2>\n` +
    `    <pre>${escapeHtml(msg)}</pre>\n` +
    `  </div>\n` +
    `</section>`
  );
}

/**
 * Compile an entire deck at `root`.
 */
export async function compileDeck(root, { mode = 'dev', externalAssets = false } = {}) {
  const manifest = loadManifest(root);
  if (manifest.fatal) {
    return {
      html: null,
      errors: manifest.errors,
      warnings: [],
      assets: [],
      copies: [],
      slides: [],
      fatal: true,
    };
  }

  const config = manifest.config;
  const errors = [...manifest.errors];
  const warnings = [];
  const useExternal = Boolean(externalAssets || config.build.externalAssets);
  const registry = new AssetRegistry(root, mode, useExternal);
  const warnAssetBytes = config.build.warnAssetBytes ?? 1572864;

  // Fonts
  const fontFaceRules = [];
  const registeredPlugins = new Set();
  const pluginScripts = [];
  const slideScriptTags = [];

  for (const pluginName of config.plugins || []) {
    const pName = String(pluginName ?? '').trim();
    if (!PLUGIN_NAME_RE.test(pName)) {
      errors.push(
        makeDiag(
          'E11_INVALID_MANIFEST',
          'error',
          'deck.json',
          1,
          1,
          `plugins[] 항목("${pName}")은 ^[a-z][a-z0-9-]*$ 형식이어야 합니다.`
        )
      );
      continue;
    }
    const pCode = readPluginFile(root, pName);
    if (pCode === null) {
      errors.push(
        makeDiag(
          'E01_MISSING_ASSET',
          'error',
          'deck.json',
          1,
          1,
          `플러그인 파일을 찾을 수 없습니다: runtime/plugins/${pName}.js`
        )
      );
      continue;
    }
    registeredPlugins.add(pName);
    pluginScripts.push(escapeScriptContent(pCode));
  }
  if (config.fonts.length === 0) {
    warnings.push(
      makeDiag(
        'W10_NO_BUNDLED_FONT',
        'warning',
        'deck.json',
        1,
        1,
        'fonts[]에 등록된 로컬 폰트가 없어 오프라인 환경에서 시스템 폰트로 대체될 수 있습니다.'
      )
    );
  } else {
    for (const font of config.fonts) {
      const res = resolvePath(root, font.src);
      if (res.kind === 'error') {
        errors.push(makeDiag(res.code, 'error', 'deck.json', 1, 1, res.message));
        continue;
      }
      if (res.kind === 'remote') {
        warnings.push(makeDiag(res.code, 'warning', 'deck.json', 1, 1, res.message));
        continue;
      }
      if (res.kind !== 'local') continue;

      const entry = registry.ref(res);
      if (entry.bytes > warnAssetBytes && entry.refs === 1) {
        warnings.push(
          makeDiag(
            'W03_ASSET_HEAVY',
            'warning',
            'deck.json',
            1,
            1,
            `폰트 용량이 큽니다(${(entry.bytes / 1048576).toFixed(2)}MB): ${entry.rel}`
          )
        );
      }

      const srcVal =
        mode === 'dev'
          ? `url("/${entry.rel}")`
          : entry.isExternal
          ? `url("${entry.rel}")`
          : `url("${entry.dataUri}")`;
      const fmt = entry.rel.endsWith('.woff2')
        ? 'woff2'
        : entry.rel.endsWith('.woff')
        ? 'woff'
        : 'truetype';
      fontFaceRules.push(
        `@font-face { font-family: "${font.family}"; font-weight: ${font.weight || 400}; font-style: ${font.style || 'normal'}; src: ${srcVal} format("${fmt}"); font-display: block; }`
      );
    }
  }

  const total = config.slides.length;
  const standardChapters = [];
  for (const s of config.slides) {
    const ch = String(s.chapter || '').trim();
    if (!ch || standardChapters.includes(ch)) continue;
    if (!s.manifestError && s.absFile && fs.existsSync(s.absFile)) {
      const raw = fs.readFileSync(s.absFile, 'utf8');
      if (/data-layout\s*=\s*["']bleed["']/i.test(raw)) continue;
    }
    standardChapters.push(ch);
  }
  const compiledSections = [];
  const slideCssChunks = [];
  const hoistedKeyframes = [];
  const slideMeta = [];
  const notes = [];

  for (let i = 0; i < total; i++) {
    const slide = config.slides[i];
    const no = i + 1;

    if (slide.manifestError) {
      slideMeta.push({ id: slide.id, title: slide.title, chapter: slide.chapter, no, steps: 0 });
      notes.push('');
      if (mode === 'dev') {
        compiledSections.push(makeErrorSlideSection(slide, no, [slide.manifestError]));
      }
      continue;
    }

    const rawSrc = fs.readFileSync(slide.absFile, 'utf8');
    const src = stripBom(rawSrc);
    const toLineCol = makeLineIndex(src);
    const parsed = scanTopLevel(src);

    if (parsed.errors.length > 0) {
      const slideErrs = parsed.errors.map((e) => {
        const { line, col } = toLineCol(e.offset);
        return makeDiag(e.code, 'error', slide.file, line, col, e.message);
      });
      errors.push(...slideErrs);
      slideMeta.push({ id: slide.id, title: slide.title, chapter: slide.chapter, no, steps: 0 });
      notes.push('');
      if (mode === 'dev') {
        compiledSections.push(makeErrorSlideSection(slide, no, slideErrs));
      }
      continue;
    }

    const sec = parsed.section;
    const secAttrs = parseAttrs(src, sec.openTagStart + '<section'.length, sec.openTagEnd - 1);
    const slideErrors = [];

    let layout = 'standard';
    let dataHeaderOff = false;
    let dataFooterOff = false;
    let dataHeaderStyle = '';
    let eyebrow = slide.chapter;
    let steps = 0;
    let hasDataTransition = false;
    const preservedAttrs = [];

    for (const a of secAttrs) {
      if (/^on[a-z]+$/i.test(a.name)) {
        const { line, col } = toLineCol(sec.openTagStart + '<section'.length + a.start);
        slideErrors.push(
          makeDiag('E02_FORBIDDEN_TAG', 'error', slide.file, line, col, `인라인 이벤트 핸들러(${a.name})는 허용되지 않습니다.`)
        );
        continue;
      }
      if (a.name === 'style' && /display\s*:\s*none/i.test(a.value)) {
        const { line, col } = toLineCol(sec.openTagStart + '<section'.length + a.start);
        slideErrors.push(
          makeDiag('E02_FORBIDDEN_TAG', 'error', slide.file, line, col, '<section>에는 display: none을 사용할 수 없습니다.')
        );
      }
      if (a.name === 'data-slide-id' || a.name === 'data-no' || a.name === 'data-chapter') {
        continue;
      }
      if (a.name === 'data-layout') layout = a.value.trim() || 'standard';
      else if (a.name === 'data-header' && a.value.trim() === 'off') dataHeaderOff = true;
      else if (a.name === 'data-header-style') {
        const hs = a.value.trim();
        if (VALID_HEADER_STYLES.has(hs)) dataHeaderStyle = hs;
        continue;
      }
      else if (a.name === 'data-footer' && a.value.trim() === 'off') dataFooterOff = true;
      else if (a.name === 'data-eyebrow') eyebrow = a.value;
      else if (a.name === 'data-steps') steps = Math.max(0, parseInt(a.value, 10) || 0);
      else if (a.name === 'data-transition') hasDataTransition = true;
      else if (a.name === 'data-plugin') {
        const pName = a.value.trim();
        if (pName && !registeredPlugins.has(pName)) {
          const { line, col } = toLineCol(sec.openTagStart + '<section'.length + a.start);
          slideErrors.push(
            makeDiag(
              'E11_INVALID_MANIFEST',
              'error',
              slide.file,
              line,
              col,
              `data-plugin="${pName}"가 deck.json의 plugins[]에 등록되어 있지 않습니다.`
            )
          );
        }
      }

      if (a.valueStart === -1) preservedAttrs.push(a.name);
      else preservedAttrs.push(`${a.name}="${escapeAttr(a.value)}"`);
    }

    if (!hasDataTransition) {
      const effTr = slide.transition || (config.transition && config.transition !== 'fade' ? config.transition : '');
      if (effTr) preservedAttrs.push(`data-transition="${escapeAttr(effTr)}"`);
    }

    let inner = src.slice(sec.innerStart, sec.innerEnd);

    // Check forbidden <script> / on*= inside section
    for (const tag of iterateTags(inner)) {
      if (tag.isEnd) continue;
      if (tag.name === 'script') {
        const { line, col } = toLineCol(sec.innerStart + tag.start);
        slideErrors.push(
          makeDiag('E02_FORBIDDEN_TAG', 'error', slide.file, line, col, '슬라이드 내부에 <script> 태그를 사용할 수 없습니다.')
        );
      }
      const attrs = parseAttrs(inner, tag.attrsStart, tag.attrsEnd);
      for (const a of attrs) {
        if (/^on[a-z]+$/i.test(a.name)) {
          const { line, col } = toLineCol(sec.innerStart + a.start);
          slideErrors.push(
            makeDiag('E02_FORBIDDEN_TAG', 'error', slide.file, line, col, `인라인 이벤트 핸들러(${a.name})는 허용되지 않습니다.`)
          );
        }
      }
    }

    // Step 1: ID namespacing
    const idRes = namespaceIds(inner, slide.id, sec.innerStart);
    for (const e of idRes.errors) {
      const { line, col } = toLineCol(e.offset);
      slideErrors.push(makeDiag(e.code, 'error', slide.file, line, col, e.message));
    }
    inner = idRes.html;
    const definedIds = idRes.definedIds;

    // Step 2: Top-level <style> scoping
    for (const st of parsed.styles) {
      const scoped = scopeCss(st.css, { slideId: slide.id, definedIds, inPlace: false });
      for (const e of scoped.errors) {
        const { line, col } = toLineCol(st.contentStart + e.offset);
        slideErrors.push(makeDiag(e.code, 'error', slide.file, line, col, e.message));
      }
      if (scoped.hoisted.trim()) {
        const rewrittenHoist = rewriteCssAssets(scoped.hoisted, {
          root,
          registry,
          warnAssetBytes,
        });
        for (const e of rewrittenHoist.errors) {
          const { line, col } = toLineCol(st.contentStart + e.offset);
          slideErrors.push(makeDiag(e.code, 'error', slide.file, line, col, e.message));
        }
        for (const w of rewrittenHoist.warnings) {
          const { line, col } = toLineCol(st.contentStart + w.offset);
          warnings.push(makeDiag(w.code, 'warning', slide.file, line, col, w.message));
        }
        hoistedKeyframes.push(rewrittenHoist.css);
      }
      if (scoped.css.trim()) {
        const rewrittenCss = rewriteCssAssets(scoped.css, {
          root,
          registry,
          warnAssetBytes,
        });
        for (const e of rewrittenCss.errors) {
          const { line, col } = toLineCol(st.contentStart + e.offset);
          slideErrors.push(makeDiag(e.code, 'error', slide.file, line, col, e.message));
        }
        for (const w of rewrittenCss.warnings) {
          const { line, col } = toLineCol(st.contentStart + w.offset);
          warnings.push(makeDiag(w.code, 'warning', slide.file, line, col, w.message));
        }
        slideCssChunks.push(rewrittenCss.css);
      }
    }

    // Step 3: In-place <style> inside <section> (including <svg><style>)
    const innerStyleEdits = [];
    const innerLineIdx = makeLineIndex(inner);
    for (const tag of iterateTags(inner)) {
      if (!tag.isEnd && tag.name === 'style' && tag.rawTextRange) {
        const rawCss = inner.slice(tag.rawTextRange.start, tag.rawTextRange.end);
        const scopedInPlace = scopeCss(rawCss, { slideId: slide.id, definedIds, inPlace: true });
        for (const e of scopedInPlace.errors) {
          const { line, col } = innerLineIdx(tag.rawTextRange.start + e.offset);
          slideErrors.push(makeDiag(e.code, 'error', slide.file, line, col, e.message));
        }
        const rewritten = rewriteCssAssets(scopedInPlace.css, {
          root,
          registry,
          warnAssetBytes,
        });
        for (const e of rewritten.errors) {
          const { line, col } = innerLineIdx(tag.rawTextRange.start + e.offset);
          slideErrors.push(makeDiag(e.code, 'error', slide.file, line, col, e.message));
        }
        for (const w of rewritten.warnings) {
          const { line, col } = innerLineIdx(tag.rawTextRange.start + w.offset);
          warnings.push(makeDiag(w.code, 'warning', slide.file, line, col, w.message));
        }
        innerStyleEdits.push({
          start: tag.rawTextRange.start,
          end: tag.rawTextRange.end,
          text: rewritten.css,
        });
      }
    }
    inner = applyEdits(inner, innerStyleEdits);

    // Step 4: Slots (header/footer)
    const headerOn = Boolean(config.chrome.header) && !dataHeaderOff;
    const footerOn = Boolean(config.chrome.footer) && !dataFooterOff;
    const effHeaderStyle = dataHeaderStyle || config.chrome.headerStyle || 'band';
    const slotRes = applySlots(inner, {
      layout,
      headerOn,
      headerStyle: effHeaderStyle,
      footerOn,
      dataFooterOff,
      eyebrow,
      chapters: standardChapters,
      activeChapter: slide.chapter,
      no,
      total,
      chrome: config.chrome,
    });
    for (const e of slotRes.errors) {
      slideErrors.push(makeDiag(e.code, 'error', slide.file, 1, 1, e.message));
    }
    for (const w of slotRes.warnings) {
      warnings.push(makeDiag(w.code, 'warning', slide.file, 1, 1, w.message));
    }
    inner = slotRes.html;

    if (layout !== 'bleed' && effHeaderStyle !== 'band') {
      preservedAttrs.push(`data-header-style="${escapeAttr(effHeaderStyle)}"`);
    }
    if (slotRes.headerBare) {
      preservedAttrs.push('data-header-bare="1"');
    }

    // Step 4.5: Co-located slide script (slides/<slug>.js)
    const coScriptAbs = slide.absFile.replace(/\.html$/i, '.js');
    if (coScriptAbs !== slide.absFile && fs.existsSync(coScriptAbs) && fs.statSync(coScriptAbs).isFile()) {
      const coRel = toPosix(path.relative(root, coScriptAbs));
      const rawJs = stripBom(fs.readFileSync(coScriptAbs, 'utf8'));
      let syntaxOk = true;
      try {
        // Validate syntax without executing user code
        new Function('slideId', 'section', rawJs);
      } catch (err) {
        syntaxOk = false;
        slideErrors.push(
          makeDiag('E14_SLIDE_SCRIPT_SYNTAX', 'error', coRel, 1, 1, `슬라이드 스크립트 구문 오류: ${err.message}`)
        );
      }
      if (syntaxOk) {
        preservedAttrs.push(`data-slide-script="${escapeAttr(slide.id)}"`);
        const wrapped =
          `(function(){\n` +
          `var __id=${JSON.stringify(slide.id)};\n` +
          `window.DeckSlideScripts=window.DeckSlideScripts||{};\n` +
          `var __ret=(function(slideId){\n${escapeScriptContent(rawJs)}\n})(__id);\n` +
          `if(__ret&&typeof __ret==='object'){window.DeckSlideScripts[__id]=__ret;}\n` +
          `else if(!window.DeckSlideScripts[__id]&&window.DeckPlugins&&window.DeckPlugins[__id]){window.DeckSlideScripts[__id]=window.DeckPlugins[__id];}\n` +
          `})();`;
        slideScriptTags.push(wrapped);
      }
    }

    // Step 5: HTML asset rewriting
    const htmlLineIdx = makeLineIndex(inner);
    const assetRes = rewriteHtmlAssets(inner, { root, registry, warnAssetBytes });
    for (const e of assetRes.errors) {
      const { line, col } = htmlLineIdx(e.offset);
      slideErrors.push(makeDiag(e.code, 'error', slide.file, line, col, e.message));
    }
    for (const w of assetRes.warnings) {
      const { line, col } = htmlLineIdx(w.offset);
      warnings.push(makeDiag(w.code, 'warning', slide.file, line, col, w.message));
    }
    inner = assetRes.html;

    errors.push(...slideErrors);
    slideMeta.push({
      id: slide.id,
      file: slide.file,
      title: slide.title,
      chapter: slide.chapter,
      no,
      steps,
    });
    notes.push(parsed.note ? dedentNote(parsed.note.text) : '');

    if (mode === 'dev' && slideErrors.length > 0) {
      compiledSections.push(makeErrorSlideSection(slide, no, slideErrors));
    } else {
      const attrStr = preservedAttrs.length ? ' ' + preservedAttrs.join(' ') : '';
      compiledSections.push(
        `<section${attrStr} data-slide-id="${escapeAttr(slide.id)}" data-no="${no}" data-chapter="${escapeAttr(slide.chapter)}">\n${inner}\n</section>`
      );
    }
  }

  const html = assembleDocument({
    root,
    mode,
    config,
    fontFaceRules,
    registry,
    hoistedKeyframes,
    slideCssChunks,
    compiledSections,
    slideMeta,
    notes,
    pluginScripts,
    slideScriptTags,
    errors,
    warnings,
  });

  return {
    html,
    errors,
    warnings,
    assets: registry.report(),
    copies: registry.copies,
    slides: config.slides.map((s, idx) => ({
      id: s.id,
      title: s.title,
      file: s.file,
      no: idx + 1,
      steps: slideMeta[idx]?.steps ?? 0,
    })),
    fatal: false,
  };
}

function assembleDocument({
  root,
  mode,
  config,
  fontFaceRules,
  registry,
  hoistedKeyframes,
  slideCssChunks,
  compiledSections,
  slideMeta,
  notes,
  pluginScripts,
  slideScriptTags,
  errors,
  warnings,
}) {
  const baseCss = readRuntimeFile(root, 'base.css');
  const engineJs = escapeScriptContent(readRuntimeFile(root, 'engine.js'));
  const devClientJs = mode === 'dev' ? escapeScriptContent(readRuntimeFile(root, 'dev-client.js')) : '';
  const promptStudioJs = mode === 'dev' ? escapeScriptContent(readRuntimeFile(root, 'prompt-studio.js')) : '';
  const devInspectorJs = mode === 'dev' ? escapeScriptContent(readRuntimeFile(root, 'dev-inspector.js')) : '';

  // Theme overrides + harmonized derived dark/tint tokens
  const overrideDecls = [];
  for (const [key, cssVar] of Object.entries(THEME_VAR_MAP)) {
    if (key in config.userTheme && config.userTheme[key] != null) {
      overrideDecls.push(`${cssVar}: ${config.userTheme[key]};`);
    }
  }
  const baseVisual =
    BUILTIN_VISUAL_THEMES[config.theme.visualLanguage] ||
    BUILTIN_VISUAL_THEMES['executive-cool-corporate'];
  const effectiveTheme = { ...baseVisual, ...config.theme, ...config.userTheme };
  const ext = deriveExtendedTokens(effectiveTheme);
  overrideDecls.push(
    `--surface-dark: ${ext.surfaceDark};`,
    `--surface-dark-2: ${ext.surfaceDark2};`,
    `--line-dark: ${ext.lineDark};`,
    `--ink-on-dark: ${ext.inkOnDark};`,
    `--muted-on-dark: ${ext.mutedOnDark};`,
    `--surface-tint: ${ext.surfaceTint};`,
    `--accent-soft: ${ext.accentSoft};`
  );
  if (config.fonts.length > 0 && !('font' in config.userTheme)) {
    const firstFamily = config.fonts[0].family;
    overrideDecls.push(`--font: "${firstFamily}", ${DEFAULT_FONT_STACK};`);
  }
  const themeOverrideCss = overrideDecls.length
    ? `html:root[data-visual] { ${overrideDecls.join(' ')} }`
    : '';

  const assetVarsCss = registry.getCssVarsBlock();
  const combinedCss = [
    baseCss,
    themeOverrideCss,
    fontFaceRules.join('\n'),
    assetVarsCss,
    hoistedKeyframes.join('\n'),
    slideCssChunks.join('\n'),
  ]
    .filter((s) => s && s.trim())
    .join('\n\n');

  const assetMap = mode === 'build' ? registry.getHtmlAssetMap() : {};
  const assetMapScript =
    mode === 'build' && Object.keys(assetMap).length > 0
      ? `\n<script type="application/json" id="deck-assets">${safeJsonForScript(assetMap)}</script>`
      : '';

  const deckMeta = {
    title: config.title,
    total: slideMeta.length,
    timerMinutes: config.presenter.timerMinutes ?? 20,
    slides: slideMeta,
    notes,
  };

  const diagScript =
    mode === 'dev'
      ? `\n<script>window.__DECK_DIAGNOSTICS__=${safeJsonForScript({ errors, warnings })};</script>`
      : '';
  const pluginScriptTags =
    pluginScripts && pluginScripts.length > 0
      ? pluginScripts.map((p) => `\n<script>${p}</script>`).join('')
      : '';
  const coSlideScriptTags =
    slideScriptTags && slideScriptTags.length > 0
      ? slideScriptTags.map((s) => `\n<script>${s}</script>`).join('')
      : '';
  const devClientScript = mode === 'dev' ? `\n<script>${devClientJs}</script>` : '';
  const promptStudioScript = mode === 'dev' ? `\n<script>${promptStudioJs}</script>` : '';
  const devInspectorScript = mode === 'dev' ? `\n<script>${devInspectorJs}</script>` : '';

  return (
    `<!doctype html>\n` +
    `<html lang="${escapeAttr(config.lang)}" data-visual="${escapeAttr(config.theme.visualLanguage)}" class="booting">\n` +
    `<head>\n` +
    `<meta charset="utf-8">\n` +
    `<meta name="viewport" content="width=device-width,initial-scale=1">\n` +
    `<meta name="generator" content="deck-studio ${escapeAttr(VERSION)}">\n` +
    `<title>${escapeHtml(config.title)}</title>\n` +
    `<style>\n${combinedCss}\n</style>\n` +
    `</head>\n` +
    `<body>\n` +
    `<div id="stage">\n${compiledSections.join('\n')}\n</div>` +
    `${assetMapScript}\n` +
    `<script>window.__DECK_META__=${safeJsonForScript(deckMeta)};</script>` +
    `${diagScript}` +
    `${pluginScriptTags}` +
    `${coSlideScriptTags}\n` +
    `<script>${engineJs}</script>` +
    `${devClientScript}` +
    `${promptStudioScript}` +
    `${devInspectorScript}\n` +
    `</body>\n` +
    `</html>\n`
  );
}
