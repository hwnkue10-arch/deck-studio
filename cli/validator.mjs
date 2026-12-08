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

function parsePathSegments(d) {
  const tokens = String(d || '').match(/[a-zA-Z]|[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/g) || [];
  const segs = [];
  const pts = [];
  let cmd = '';
  let i = 0;
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  const num = () => (i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]) ? parseFloat(tokens[i++]) : null);
  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) cmd = tokens[i++];
    if (cmd === 'Z' || cmd === 'z') {
      segs.push([cx, cy, sx, sy]);
      cx = sx;
      cy = sy;
      cmd = '';
      continue;
    }
    if (cmd === 'M' || cmd === 'L') {
      const x = num();
      const y = num();
      if (x === null || y === null) break;
      if (cmd === 'M') { sx = x; sy = y; cmd = 'L'; }
      else segs.push([cx, cy, x, y]);
      pts.push([x, y]);
      cx = x;
      cy = y;
    } else if (cmd === 'm' || cmd === 'l') {
      const dx = num();
      const dy = num();
      if (dx === null || dy === null) break;
      const nx = cx + dx;
      const ny = cy + dy;
      if (cmd === 'm') { sx = nx; sy = ny; cmd = 'l'; }
      else segs.push([cx, cy, nx, ny]);
      pts.push([nx, ny]);
      cx = nx;
      cy = ny;
    } else if (cmd === 'H' || cmd === 'h') {
      const v = num();
      if (v === null) break;
      const nx = cmd === 'H' ? v : cx + v;
      segs.push([cx, cy, nx, cy]);
      pts.push([nx, cy]);
      cx = nx;
    } else if (cmd === 'V' || cmd === 'v') {
      const v = num();
      if (v === null) break;
      const ny = cmd === 'V' ? v : cy + v;
      segs.push([cx, cy, cx, ny]);
      pts.push([cx, ny]);
      cy = ny;
    } else {
      const v = num();
      if (v === null) i++;
    }
  }
  return { segs, pts };
}

function pointNearSegment(px, py, x1, y1, x2, y2, padX, padY) {
  const minX = Math.min(x1, x2) - padX;
  const maxX = Math.max(x1, x2) + padX;
  const minY = Math.min(y1, y2) - padY;
  const maxY = Math.max(y1, y2) + padY;
  if (px < minX || px > maxX || py < minY || py > maxY) return false;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.abs(px - x1) <= padX && Math.abs(py - y1) <= padY;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  const qx = x1 + t * dx;
  const qy = y1 + t * dy;
  return Math.abs(px - qx) <= padX && Math.abs(py - qy) <= padY;
}

function scanSvgLabelOcclusion(inner, baseOffset, slide, toLineCol, warnings) {
  const svgRe = /<svg\b[^>]*>([\s\S]*?)<\/svg>/gi;
  let sm;
  while ((sm = svgRe.exec(inner)) !== null) {
    const svgBody = sm[1];
    const svgBodyStart = baseOffset + sm.index + sm[0].indexOf('>') + 1;
    const texts = [];
    const strokes = [];

    for (const tag of iterateTags(svgBody)) {
      if (tag.isEnd) continue;
      const attrs = parseAttrs(svgBody, tag.attrsStart, tag.attrsEnd);
      const map = new Map(attrs.map((a) => [a.name, a.value]));

      if (tag.name === 'text') {
        const x = parseFloat(map.get('x'));
        const yRaw = parseFloat(map.get('y'));
        if (Number.isNaN(x) || Number.isNaN(yRaw)) continue;
        const style = map.get('style') || '';
        const valYM = style.match(/--val-y\s*:\s*([-+]?\d+(?:\.\d+)?)px/i);
        const y = valYM ? yRaw + parseFloat(valYM[1]) : yRaw;
        texts.push({ x, y, offset: svgBodyStart + tag.start, tagStart: tag.start });
      } else if (tag.name === 'path' || tag.name === 'polyline' || tag.name === 'line') {
        const strokeAttr = map.get('stroke');
        if (strokeAttr && strokeAttr.trim().toLowerCase() === 'none') continue;
        const sw = parseFloat(map.get('stroke-width') || '2') || 2;
        if (tag.name === 'line') {
          const x1 = parseFloat(map.get('x1'));
          const y1 = parseFloat(map.get('y1'));
          const x2 = parseFloat(map.get('x2'));
          const y2 = parseFloat(map.get('y2'));
          if ([x1, y1, x2, y2].every((v) => !Number.isNaN(v))) {
            strokes.push({
              tagStart: tag.start,
              sw,
              isLine: true,
              segs: [[x1, y1, x2, y2]],
              pts: [[x1, y1], [x2, y2]],
            });
          }
        } else if (tag.name === 'polyline') {
          const nums = (map.get('points') || '').match(/[-+]?\d*\.?\d+/g) || [];
          const pts = [];
          const segs = [];
          for (let i = 0; i + 1 < nums.length; i += 2) {
            pts.push([parseFloat(nums[i]), parseFloat(nums[i + 1])]);
            if (pts.length >= 2) {
              const p0 = pts[pts.length - 2];
              const p1 = pts[pts.length - 1];
              segs.push([p0[0], p0[1], p1[0], p1[1]]);
            }
          }
          if (pts.length > 0) strokes.push({ tagStart: tag.start, sw, isLine: false, segs, pts });
        } else {
          const parsedPath = parsePathSegments(map.get('d'));
          if (parsedPath.pts.length > 0) {
            strokes.push({ tagStart: tag.start, sw, isLine: false, segs: parsedPath.segs, pts: parsedPath.pts });
          }
        }
      }
    }

    for (let i = 0; i < texts.length; i++) {
      const t = texts[i];
      const cy = t.y - 7;
      let hitReason = '';

      for (let j = i + 1; j < texts.length; j++) {
        const t2 = texts[j];
        if (Math.abs(t.x - t2.x) < 40 && Math.abs(t.y - t2.y) < 16) {
          hitReason = '인접한 SVG <text> 라벨끼리 겹칠 수 있습니다.';
          break;
        }
      }

      if (!hitReason) {
        for (const st of strokes) {
          const paintedAfter = st.tagStart > t.tagStart;
          if (paintedAfter) {
            for (const s of st.segs) {
              if (pointNearSegment(t.x, cy, s[0], s[1], s[2], s[3], 30, 12)) {
                hitReason = 'SVG <text> 뒤에 그려진 선이 수치 라벨 위를 덮어 가립니다(그리기 순서 또는 여백 조정 권장).';
                break;
              }
            }
          } else if (!st.isLine && st.sw >= 3) {
            for (const p of st.pts) {
              if (Math.abs(t.x - p[0]) <= 24 && Math.abs(cy - p[1]) <= 12) {
                hitReason = 'SVG 차트 선/꼭짓점이 수치 라벨과 너무 가깝습니다(24px 이상 이격 및 .svg-label 권장).';
                break;
              }
            }
          }
          if (hitReason) break;
        }
      }

      if (hitReason) {
        const { line, col } = toLineCol(t.offset);
        warnings.push(makeDiag('W19_SVG_LABEL_OCCLUSION', 'warning', slide.file, line, col, hitReason));
      }
    }
  }
}

function auditSlideDesign(src, parsed, secAttrs, inner, baseOffset, slide, toLineCol, warnings) {
  const layoutAttr = secAttrs.find((a) => a.name === 'data-layout');
  const isBleed = layoutAttr && layoutAttr.value.trim() === 'bleed';

  // W16_HARDCODED_COLORS: too many raw #HEX colors with scarce var(--...) tokens
  const cssAndInline =
    parsed.styles.map((s) => s.css).join('\n') +
    '\n' +
    inner;
  const hexSet = new Set((cssAndInline.match(/#[0-9a-fA-F]{6}\b/g) || []).map((h) => h.toUpperCase()));
  const varCount = (cssAndInline.match(/var\(--/g) || []).length;
  if (hexSet.size > 8 && varCount < 3) {
    warnings.push(
      makeDiag(
        'W16_HARDCODED_COLORS',
        'warning',
        slide.file,
        1,
        1,
        `고정 HEX 색상(${hexSet.size}종) 비중이 높고 테마 변수(var(--surface-dark), var(--accent) 등)가 ${varCount}회만 사용되어 테마 전환 시 색감이 어긋날 수 있습니다.`
      )
    );
  }

  if (isBleed) return;

  // W17_TEXT_HEAVY_SLIDE: dense bullet/table items without SVG, image, video, or interactive plugin
  const listOrCellCount = (inner.match(/<(?:li|td)\b/gi) || []).length;
  const hasPlugin = secAttrs.some((a) => a.name === 'data-plugin' && a.value.trim());
  const hasVisualMedia = hasPlugin || /<(?:svg|img|video)\b/i.test(inner);
  if (listOrCellCount >= 8 && !hasVisualMedia) {
    warnings.push(
      makeDiag(
        'W17_TEXT_HEAVY_SLIDE',
        'warning',
        slide.file,
        1,
        1,
        `목록/표 셀(${listOrCellCount}개)이 많고 시각 매체(SVG·이미지·플러그인)가 없어 정적 PPT처럼 보입니다. 도식·차트·위젯 결합을 권장합니다.`
      )
    );
  }

  // W18_COPY_BUDGET: visible slide body copy exceeds copy budget (520 chars)
  const visibleProse = inner
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<template[\s\S]*?<\/template>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<(h1|p)\b[^>]*\bslot\s*=\s*["'](?:title|source)["'][^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (visibleProse.length > 520) {
    warnings.push(
      makeDiag(
        'W18_COPY_BUDGET',
        'warning',
        slide.file,
        1,
        1,
        `슬라이드 본문 글자 수(${visibleProse.length}자)가 권장 상한(520자)을 넘습니다. 핵심만 남기고 상세 설명은 <template class="slide-note">로 옮기세요.`
      )
    );
  }

  // W19_SVG_LABEL_OCCLUSION: stroked path/polyline covering SVG <text> labels
  scanSvgLabelOcclusion(inner, baseOffset, slide, toLineCol, warnings);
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

    auditSlideDesign(src, parsed, secAttrs, inner, baseOffset, slide, toLineCol, warnings);
  }

  return {
    errors: dedupeAndSort(errors),
    warnings: dedupeAndSort(warnings),
    compiled,
  };
}
