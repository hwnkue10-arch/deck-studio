import fs from 'node:fs';
import path from 'node:path';
import { compileDeck } from './compiler.mjs';
import { makeDiag, makeLineIndex } from './lib/diagnostics.mjs';
import { findMatchingEnd, iterateTags, parseAttrs, scanTopLevel } from './lib/html-scanner.mjs';
import { stripBom, toPosix } from './lib/util.mjs';

const VOID_OR_SELF_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source',
  'track', 'wbr', 'path', 'rect', 'circle', 'line', 'polygon', 'polyline', 'ellipse', 'use',
  'stop', 'animate', 'animatemotion', 'animatetransform', 'set',
]);

const EMOJI_RE = /\p{Extended_Pictographic}/gu;

function parseStepSet(spec, maxSteps) {
  const parts = String(spec).split(',');
  if (parts.length === 0) return null;
  const set = new Set();
  for (const raw of parts) {
    const p = raw.trim();
    if (!p) return null;
    const single = p.match(/^(\d+)$/);
    if (single) {
      const n = parseInt(single[1], 10);
      if (n < 0 || n > maxSteps) return null;
      set.add(n);
      continue;
    }
    const range = p.match(/^(\d+)-(\d+)$/);
    if (range) {
      const a = parseInt(range[1], 10);
      const b = parseInt(range[2], 10);
      if (a > b || a < 0 || b > maxSteps) return null;
      for (let k = a; k <= b; k++) set.add(k);
      continue;
    }
    return null;
  }
  return set;
}

function collectHtmlFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const stack = [dir];
  while (stack.length > 0) {
    const cur = stack.pop();
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) stack.push(full);
      else if (ent.isFile() && ent.name.toLowerCase().endsWith('.html')) out.push(full);
    }
  }
  return out;
}

function scanSmallFontSizes(css, baseOffset, file, toLineCol, warnings) {
  const re = /font-size\s*:\s*(\d+(?:\.\d+)?)px/gi;
  let m;
  while ((m = re.exec(css)) !== null) {
    const size = parseFloat(m[1]);
    if (size < 18) {
      const { line, col } = toLineCol(baseOffset + m.index);
      warnings.push(
        makeDiag(
          'W12_SMALL_FONT_SIZE',
          'warning',
          file,
          line,
          col,
          `가독성 하한(18px)보다 작은 font-size(${size}px)가 선언되었습니다.`
        )
      );
    }
  }
}

function scanEmojisOutsideTags(inner, baseOffset, file, toLineCol, warnings) {
  const len = inner.length;
  let i = 0;
  let inStyle = false;
  let inScript = false;

  while (i < len) {
    const lt = inner.indexOf('<', i);
    const textEnd = lt === -1 ? len : lt;

    if (!inStyle && !inScript && textEnd > i) {
      const chunk = inner.slice(i, textEnd);
      EMOJI_RE.lastIndex = 0;
      let m;
      while ((m = EMOJI_RE.exec(chunk)) !== null) {
        const { line, col } = toLineCol(baseOffset + i + m.index);
        warnings.push(
          makeDiag(
            'W07_EMOJI_IN_SLIDE',
            'warning',
            file,
            line,
            col,
            `슬라이드 본문에 유니코드 이모지("${m[0]}")가 사용되었습니다. 인라인 SVG 아이콘을 권장합니다.`
          )
        );
      }
    }

    if (lt === -1) break;

    if (inner.startsWith('<!--', lt)) {
      const endC = inner.indexOf('-->', lt + 4);
      i = endC === -1 ? len : endC + 3;
      continue;
    }

    // Scan to closing '>' respecting quotes
    let quote = 0;
    let gt = -1;
    for (let j = lt + 1; j < len; j++) {
      const c = inner.charCodeAt(j);
      if (quote) {
        if (c === quote) quote = 0;
      } else if (c === 34 || c === 39) {
        quote = c;
      } else if (c === 62) {
        gt = j;
        break;
      }
    }
    if (gt === -1) break;

    const rawTag = inner.slice(lt + 1, gt).trim();
    const isEnd = rawTag.startsWith('/');
    const tagName = (isEnd ? rawTag.slice(1) : rawTag).split(/[\s/>]/)[0].toLowerCase();
    if (tagName === 'style') inStyle = !isEnd;
    else if (tagName === 'script') inScript = !isEnd;

    i = gt + 1;
  }
}

function dedupeAndSort(diags) {
  const seen = new Set();
  const out = [];
  for (const d of diags) {
    const key = `${d.file}|${d.line}|${d.col}|${d.code}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(d);
  }
  out.sort((a, b) => {
    if (a.file !== b.file) return a.file.localeCompare(b.file);
    if (a.line !== b.line) return a.line - b.line;
    if (a.col !== b.col) return a.col - b.col;
    return a.code.localeCompare(b.code);
  });
  return out;
}

/**
 * Run full static validation (E01~E13, W01~W15) against a deck root.
 */
export async function validateDeck(root) {
  const absRoot = path.resolve(root);
  const compiled = await compileDeck(absRoot, { mode: 'dev' });
  const errors = [...compiled.errors];
  const warnings = [...compiled.warnings];

  if (compiled.fatal) {
    return {
      errors: dedupeAndSort(errors),
      warnings: dedupeAndSort(warnings),
      compiled,
    };
  }

  // W14_ORPHAN_SLIDE: check all .html files under slides/ against raw deck.json (including hidden: true)
  let rawDeck = null;
  try {
    rawDeck = JSON.parse(stripBom(fs.readFileSync(path.join(absRoot, 'deck.json'), 'utf8')));
  } catch {
    rawDeck = null;
  }

  const registeredFiles = new Set();
  const activeSlides = [];
  if (rawDeck && Array.isArray(rawDeck.slides)) {
    for (const s of rawDeck.slides) {
      if (s && typeof s.file === 'string') {
        const posixFile = toPosix(s.file.trim());
        registeredFiles.add(posixFile);
        if (s.hidden !== true) {
          activeSlides.push({ id: s.id, file: posixFile, absFile: path.resolve(absRoot, posixFile) });
        }
      }
    }
  }

  for (const absHtml of collectHtmlFiles(path.join(absRoot, 'slides'))) {
    const rel = toPosix(path.relative(absRoot, absHtml));
    if (!registeredFiles.has(rel)) {
      warnings.push(
        makeDiag(
          'W14_ORPHAN_SLIDE',
          'warning',
          rel,
          1,
          1,
          `slides/ 디렉터리에 있지만 deck.json에 등록되지 않은 고아 슬라이드 파일입니다: ${rel}`
        )
      );
    }
  }

  // Per-slide static checks
  for (const slide of activeSlides) {
    if (!fs.existsSync(slide.absFile) || !fs.statSync(slide.absFile).isFile()) continue;
    const src = stripBom(fs.readFileSync(slide.absFile, 'utf8'));
    const toLineCol = makeLineIndex(src);
    const parsed = scanTopLevel(src);

    // W04_MISSING_LAYOUT_COMMENT
    if (!parsed.comments.some((c) => c.text.trim().startsWith('LAYOUT:'))) {
      warnings.push(
        makeDiag(
          'W04_MISSING_LAYOUT_COMMENT',
          'warning',
          slide.file,
          1,
          1,
          '슬라이드 상단에 <!-- LAYOUT: ... --> 사전 배치 주석이 없습니다.'
        )
      );
    }

    // W02_BASE64_IN_SRC
    const b64Re = /data:(?:image|font)\//gi;
    let b64m;
    while ((b64m = b64Re.exec(src)) !== null) {
      const { line, col } = toLineCol(b64m.index);
      warnings.push(
        makeDiag(
          'W02_BASE64_IN_SRC',
          'warning',
          slide.file,
          line,
          col,
          '개발 소스(slides/*.html)에 Base64 문자열을 직접 삽입하지 마세요.'
        )
      );
    }

    // W12_SMALL_FONT_SIZE on top-level styles
    for (const st of parsed.styles) {
      scanSmallFontSizes(st.css, st.contentStart, slide.file, toLineCol, warnings);
    }

    if (!parsed.section) continue;

    const sec = parsed.section;
    const secAttrs = parseAttrs(src, sec.openTagStart + '<section'.length, sec.openTagEnd - 1);
    const stepsAttr = secAttrs.find((a) => a.name === 'data-steps');
    let maxSteps = 0;

    if (stepsAttr && stepsAttr.valueStart !== -1) {
      const rawSteps = stepsAttr.value.trim();
      if (!/^\d+$/.test(rawSteps)) {
        const { line, col } = toLineCol(sec.openTagStart + '<section'.length + stepsAttr.start);
        errors.push(
          makeDiag(
            'E08_STEP_SYNTAX',
            'error',
            slide.file,
            line,
            col,
            `data-steps="${rawSteps}"는 0 이상의 정수여야 합니다.`
          )
        );
      } else {
        maxSteps = parseInt(rawSteps, 10);
        if (maxSteps > 4) {
          const { line, col } = toLineCol(sec.openTagStart + '<section'.length + stepsAttr.start);
          warnings.push(
            makeDiag(
              'W15_TOO_MANY_STEPS',
              'warning',
              slide.file,
              line,
              col,
              `data-steps(${maxSteps})가 권장 상한(4)을 초과합니다.`
            )
          );
        }
      }
    }

    const inner = src.slice(sec.innerStart, sec.innerEnd);
    const baseOffset = sec.innerStart;

    // W07_EMOJI_IN_SLIDE
    scanEmojisOutsideTags(inner, baseOffset, slide.file, toLineCol, warnings);

    const tagStack = [];
    const onlyGroups = new Map(); // parentOffset -> [{ offset, hasPrintShowOne }]

    for (const tag of iterateTags(inner)) {
      if (tag.isEnd) {
        for (let idx = tagStack.length - 1; idx >= 0; idx--) {
          if (tagStack[idx].name === tag.name) {
            tagStack.length = idx;
            break;
          }
        }
        continue;
      }

      const parentKey = tagStack.length > 0 ? tagStack[tagStack.length - 1].start : -1;
      const inSvg = tagStack.some((t) => t.name === 'svg');

      if (!tag.isEnd && tag.name === 'style' && tag.rawTextRange) {
        const styleCss = inner.slice(tag.rawTextRange.start, tag.rawTextRange.end);
        scanSmallFontSizes(styleCss, baseOffset + tag.rawTextRange.start, slide.file, toLineCol, warnings);
      }

      const attrs = parseAttrs(inner, tag.attrsStart, tag.attrsEnd);
      const attrMap = new Map(attrs.map((a) => [a.name, a]));

      // Inline style small font check
      const styleAttr = attrMap.get('style');
      if (styleAttr && styleAttr.valueStart !== -1) {
        scanSmallFontSizes(styleAttr.value, baseOffset + styleAttr.valueStart, slide.file, toLineCol, warnings);
      }

      // E05_SMIL_AUTOPLAY
      if (tag.name === 'animate' || tag.name === 'animatemotion') {
        const goAttr = attrMap.get('data-go');
        if (goAttr) {
          const beginAttr = attrMap.get('begin');
          if (!beginAttr || beginAttr.value.trim().toLowerCase() !== 'indefinite') {
            const { line, col } = toLineCol(baseOffset + goAttr.start);
            errors.push(
              makeDiag(
                'E05_SMIL_AUTOPLAY',
                'error',
                slide.file,
                line,
                col,
                'data-go가 지정된 SMIL 요소에는 begin="indefinite"가 필수입니다.'
              )
            );
          }
        }
      }

      const classAttr = attrMap.get('class');
      const classTokens = classAttr ? classAttr.value.trim().split(/\s+/).filter(Boolean) : [];

      // E12_MISSING_PATH_LENGTH
      if (classTokens.includes('dr') || classTokens.includes('cm') || classTokens.includes('cm-loop')) {
        const plAttr = attrMap.get('pathlength');
        if (!plAttr || plAttr.value.trim() !== '1') {
          const { line, col } = toLineCol(baseOffset + tag.start);
          errors.push(
            makeDiag(
              'E12_MISSING_PATH_LENGTH',
              'error',
              slide.file,
              line,
              col,
              '.dr 또는 .cm 요소에는 pathLength="1" 속성이 필요합니다.'
            )
          );
        }
      }

      // E08_STEP_SYNTAX: data-s, data-go
      for (const singleName of ['data-s', 'data-go']) {
        const a = attrMap.get(singleName);
        if (!a) continue;
        const val = a.value.trim();
        if (!/^\d+$/.test(val) || parseInt(val, 10) > maxSteps) {
          const { line, col } = toLineCol(baseOffset + a.start);
          errors.push(
            makeDiag(
              'E08_STEP_SYNTAX',
              'error',
              slide.file,
              line,
              col,
              `${singleName}="${val}"가 잘못되었거나 data-steps(${maxSteps}) 범위를 초과합니다.`
            )
          );
        }
      }

      // E08_STEP_SYNTAX & W06_HI_DIM_OVERLAP: data-hi, data-dim, .only
      const hiAttr = attrMap.get('data-hi');
      const dimAttr = attrMap.get('data-dim');
      let hiSet = null;
      let dimSet = null;

      if (hiAttr) {
        hiSet = parseStepSet(hiAttr.value, maxSteps);
        if (!hiSet) {
          const { line, col } = toLineCol(baseOffset + hiAttr.start);
          errors.push(
            makeDiag(
              'E08_STEP_SYNTAX',
              'error',
              slide.file,
              line,
              col,
              `data-hi="${hiAttr.value}" 구문이 잘못되었거나 data-steps(${maxSteps}) 범위를 초과합니다.`
            )
          );
        }
      }
      if (dimAttr) {
        dimSet = parseStepSet(dimAttr.value, maxSteps);
        if (!dimSet) {
          const { line, col } = toLineCol(baseOffset + dimAttr.start);
          errors.push(
            makeDiag(
              'E08_STEP_SYNTAX',
              'error',
              slide.file,
              line,
              col,
              `data-dim="${dimAttr.value}" 구문이 잘못되었거나 data-steps(${maxSteps}) 범위를 초과합니다.`
            )
          );
        }
      }

      if (hiSet && dimSet) {
        const overlap = [...hiSet].some((k) => dimSet.has(k));
        if (overlap) {
          const { line, col } = toLineCol(baseOffset + dimAttr.start);
          warnings.push(
            makeDiag(
              'W06_HI_DIM_OVERLAP',
              'warning',
              slide.file,
              line,
              col,
              '동일 요소의 data-hi와 data-dim 스텝이 겹칩니다(.hi가 우선 적용됨).'
            )
          );
        }
      }

      if (classTokens.includes('only')) {
        if (!hiAttr) {
          const { line, col } = toLineCol(baseOffset + tag.start);
          errors.push(
            makeDiag(
              'E08_STEP_SYNTAX',
              'error',
              slide.file,
              line,
              col,
              '.only 요소에는 data-hi 속성이 반드시 필요합니다.'
            )
          );
        }
        const printShowAttr = attrMap.get('data-print-show');
        const hasPrintShowOne = Boolean(printShowAttr && printShowAttr.value.trim() === '1');
        if (!onlyGroups.has(parentKey)) onlyGroups.set(parentKey, []);
        onlyGroups.get(parentKey).push({ offset: baseOffset + tag.start, hasPrintShowOne });
      }

      // W01_SVG_FONT
      if (inSvg && (tag.name === 'text' || tag.name === 'tspan')) {
        const ffAttr = attrMap.get('font-family');
        const styleFf = styleAttr ? styleAttr.value.match(/font-family\s*:\s*([^;]+)/i) : null;
        if ((ffAttr && !ffAttr.value.includes('var(--')) || (styleFf && !styleFf[1].includes('var(--'))) {
          const { line, col } = toLineCol(baseOffset + tag.start);
          warnings.push(
            makeDiag(
              'W01_SVG_FONT',
              'warning',
              slide.file,
              line,
              col,
              'SVG <text>/<tspan>에 고정 font-family를 지정하면 시스템 폰트로 폴백될 수 있습니다(var(--font) 권장).'
            )
          );
        }
      }

      // W11_COUNT_MISMATCH
      const countAttr = attrMap.get('data-count');
      if (countAttr && !tag.selfClosing) {
        const match = findMatchingEnd(inner, tag);
        if (match) {
          const rawText = inner.slice(tag.end, match.closeStart).replace(/<[^>]*>/g, '');
          const cleanText = rawText.replace(/[\s,]/g, '');
          const target = Number(countAttr.value);
          const decAttr = attrMap.get('data-dec');
          const dec = decAttr ? parseInt(decAttr.value, 10) || 0 : 0;
          if (!Number.isNaN(target)) {
            const expected = target.toFixed(dec);
            if (cleanText !== expected) {
              const { line, col } = toLineCol(baseOffset + countAttr.start);
              warnings.push(
                makeDiag(
                  'W11_COUNT_MISMATCH',
                  'warning',
                  slide.file,
                  line,
                  col,
                  `[data-count] 초기 텍스트("${rawText.trim()}")가 최종 목표값("${expected}")과 다릅니다.`
                )
              );
            }
          }
        }
      }

      if (!tag.selfClosing && !VOID_OR_SELF_TAGS.has(tag.name)) {
        tagStack.push({ name: tag.name, start: tag.start });
      }
    }

    // W13_PRINT_SHOW_COUNT per .only group
    for (const items of onlyGroups.values()) {
      const count = items.filter((it) => it.hasPrintShowOne).length;
      if (count !== 1) {
        const { line, col } = toLineCol(items[0].offset);
        warnings.push(
          makeDiag(
            'W13_PRINT_SHOW_COUNT',
            'warning',
            slide.file,
            line,
            col,
            `.only 전환 그룹에 data-print-show="1"이 정확히 1개 지정되어야 합니다(현재 ${count}개).`
          )
        );
      }
    }
  }

  return {
    errors: dedupeAndSort(errors),
    warnings: dedupeAndSort(warnings),
    compiled,
  };
}
