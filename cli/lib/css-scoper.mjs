/**
 * Replace CSS comments with spaces (preserving \r and \n for exact offsets and line numbers),
 * ignoring /* inside quoted strings.
 */
function stripCommentsPreserveOffsets(css) {
  let out = '';
  let i = 0;
  const len = css.length;
  let quote = 0;
  while (i < len) {
    const c = css.charCodeAt(i);
    if (quote) {
      out += css[i];
      if (c === 92 /* \ */ && i + 1 < len) {
        out += css[i + 1];
        i += 2;
        continue;
      }
      if (c === quote) quote = 0;
      i++;
      continue;
    }
    if (c === 34 /* " */ || c === 39 /* ' */) {
      quote = c;
      out += css[i];
      i++;
      continue;
    }
    if (c === 47 /* / */ && i + 1 < len && css.charCodeAt(i + 1) === 42 /* * */) {
      out += '  ';
      i += 2;
      while (i < len) {
        const cc = css.charCodeAt(i);
        if (cc === 42 /* * */ && i + 1 < len && css.charCodeAt(i + 1) === 47 /* / */) {
          out += '  ';
          i += 2;
          break;
        }
        out += cc === 10 || cc === 13 ? css[i] : ' ';
        i++;
      }
      continue;
    }
    out += css[i];
    i++;
  }
  return out;
}

/**
 * Split comment-stripped CSS into top-level statements:
 * - at-semi: { kind: 'at-semi', text, offset }
 * - at-block / rule: { kind: 'at-block'|'rule', header, headerOffset, body, bodyOffset }
 */
function splitStatements(css, baseOffset = 0) {
  const stmts = [];
  const len = css.length;
  let i = 0;

  while (i < len) {
    // Skip whitespace and stray semicolons
    while (i < len) {
      const c = css.charCodeAt(i);
      if (c === 32 || c === 9 || c === 10 || c === 13 || c === 12 || c === 59 /* ; */) i++;
      else break;
    }
    if (i >= len) break;

    const stmtStart = i;
    let quote = 0;
    let parenDepth = 0;
    let bracketDepth = 0;
    let foundSemi = -1;
    let foundBrace = -1;

    while (i < len) {
      const c = css.charCodeAt(i);
      if (quote) {
        if (c === 92 /* \ */ && i + 1 < len) {
          i += 2;
          continue;
        }
        if (c === quote) quote = 0;
        i++;
        continue;
      }
      if (c === 34 || c === 39) {
        quote = c;
        i++;
        continue;
      }
      if (c === 40 /* ( */) parenDepth++;
      else if (c === 41 /* ) */ && parenDepth > 0) parenDepth--;
      else if (c === 91 /* [ */) bracketDepth++;
      else if (c === 93 /* ] */ && bracketDepth > 0) bracketDepth--;
      else if (parenDepth === 0 && bracketDepth === 0) {
        if (c === 59 /* ; */ && css[stmtStart] === '@') {
          foundSemi = i;
          i++;
          break;
        }
        if (c === 123 /* { */) {
          foundBrace = i;
          i++;
          break;
        }
      }
      i++;
    }

    if (foundSemi !== -1) {
      stmts.push({
        kind: 'at-semi',
        text: css.slice(stmtStart, foundSemi + 1).trim(),
        offset: baseOffset + stmtStart,
      });
      continue;
    }

    if (foundBrace !== -1) {
      const header = css.slice(stmtStart, foundBrace).trim();
      const bodyStart = foundBrace + 1;
      let depth = 1;
      quote = 0;
      while (i < len && depth > 0) {
        const c = css.charCodeAt(i);
        if (quote) {
          if (c === 92 && i + 1 < len) {
            i += 2;
            continue;
          }
          if (c === quote) quote = 0;
          i++;
          continue;
        }
        if (c === 34 || c === 39) quote = c;
        else if (c === 123 /* { */) depth++;
        else if (c === 125 /* } */) depth--;
        i++;
      }
      const bodyEnd = depth === 0 ? i - 1 : len;
      const body = css.slice(bodyStart, bodyEnd);
      const kind = header.startsWith('@') ? 'at-block' : 'rule';
      stmts.push({
        kind,
        header,
        headerOffset: baseOffset + stmtStart,
        body,
        bodyOffset: baseOffset + bodyStart,
      });
      continue;
    }

    // Trailing fragment without brace or semicolon; ignore if whitespace-only
    const rest = css.slice(stmtStart).trim();
    if (rest) {
      stmts.push({
        kind: rest.startsWith('@') ? 'at-semi' : 'rule',
        header: rest,
        text: rest,
        headerOffset: baseOffset + stmtStart,
        offset: baseOffset + stmtStart,
        body: '',
        bodyOffset: baseOffset + len,
      });
    }
  }
  return stmts;
}

const RECURSIVE_AT_RULES = new Set(['media', 'supports', 'container', 'layer']);
const FORBIDDEN_AT_RULES = new Set(['import', 'font-face', 'page']);

/**
 * Pre-scan all @keyframes / @-webkit-keyframes names in cleaned CSS.
 */
function collectKeyframeNames(stmts) {
  const names = new Set();
  for (const s of stmts) {
    if (s.kind !== 'at-block') continue;
    const m = s.header.match(/^@(?:-[a-z]+-)?keyframes\s+([^\s{]+)/i);
    if (m) {
      names.add(m[1]);
      continue;
    }
    const atM = s.header.match(/^@([a-z-]+)\b/i);
    if (atM && RECURSIVE_AT_RULES.has(atM[1].toLowerCase())) {
      const innerStmts = splitStatements(s.body, s.bodyOffset);
      for (const n of collectKeyframeNames(innerStmts)) names.add(n);
    }
  }
  return names;
}

/**
 * Find an unquoted '{' inside declaration body (CSS Nesting check).
 * Returns relative index or -1.
 */
function findNestedBraceOffset(body) {
  let quote = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body.charCodeAt(i);
    if (quote) {
      if (c === 92 && i + 1 < body.length) {
        i++;
        continue;
      }
      if (c === quote) quote = 0;
      continue;
    }
    if (c === 34 || c === 39) quote = c;
    else if (c === 123 /* { */) return i;
  }
  return -1;
}

/**
 * Split selector list by commas outside (), [], and quoted strings.
 */
function splitSelectors(header) {
  const list = [];
  let start = 0;
  let quote = 0;
  let parenDepth = 0;
  let bracketDepth = 0;
  for (let i = 0; i < header.length; i++) {
    const c = header.charCodeAt(i);
    if (quote) {
      if (c === 92 && i + 1 < header.length) {
        i++;
        continue;
      }
      if (c === quote) quote = 0;
      continue;
    }
    if (c === 34 || c === 39) quote = c;
    else if (c === 40) parenDepth++;
    else if (c === 41 && parenDepth > 0) parenDepth--;
    else if (c === 91) bracketDepth++;
    else if (c === 93 && bracketDepth > 0) bracketDepth--;
    else if (c === 44 /* , */ && parenDepth === 0 && bracketDepth === 0) {
      list.push(header.slice(start, i).trim());
      start = i + 1;
    }
  }
  list.push(header.slice(start).trim());
  return list.filter(Boolean);
}

/**
 * Check whether selector contains `#stage` outside brackets and quotes.
 */
function hasStageIdSelector(sel) {
  let quote = 0;
  let bracketDepth = 0;
  for (let i = 0; i < sel.length; i++) {
    const c = sel.charCodeAt(i);
    if (quote) {
      if (c === 92 && i + 1 < sel.length) {
        i++;
        continue;
      }
      if (c === quote) quote = 0;
      continue;
    }
    if (c === 34 || c === 39) quote = c;
    else if (c === 91) bracketDepth++;
    else if (c === 93 && bracketDepth > 0) bracketDepth--;
    else if (c === 35 /* # */ && bracketDepth === 0) {
      const slice = sel.slice(i + 1);
      if (/^stage(?![\w-])/.test(slice)) return true;
    }
  }
  return false;
}

/**
 * Replace `#X` ID selectors outside [...] and quotes when X is in definedIds.
 */
function rewriteSelectorIds(sel, slideId, definedIds) {
  if (!definedIds || definedIds.size === 0) return sel;
  let out = '';
  let quote = 0;
  let bracketDepth = 0;
  let i = 0;
  while (i < sel.length) {
    const c = sel.charCodeAt(i);
    if (quote) {
      out += sel[i];
      if (c === 92 && i + 1 < sel.length) {
        out += sel[i + 1];
        i += 2;
        continue;
      }
      if (c === quote) quote = 0;
      i++;
      continue;
    }
    if (c === 34 || c === 39) {
      quote = c;
      out += sel[i];
      i++;
      continue;
    }
    if (c === 91) {
      bracketDepth++;
      out += sel[i];
      i++;
      continue;
    }
    if (c === 93 && bracketDepth > 0) {
      bracketDepth--;
      out += sel[i];
      i++;
      continue;
    }
    if (c === 35 /* # */ && bracketDepth === 0) {
      const m = sel.slice(i + 1).match(/^([A-Za-z_][\w-]*)/);
      if (m) {
        const id = m[1];
        if (definedIds.has(id)) {
          out += `#s_${slideId}__${id}`;
        } else {
          out += `#${id}`;
        }
        i += 1 + id.length;
        continue;
      }
    }
    out += sel[i];
    i++;
  }
  return out;
}

/**
 * Transform declaration body:
 * - rename animation / animation-name keyframe tokens
 * - rewrite url(#X) for X in definedIds
 */
function rewriteDeclarations(body, slideId, definedIds, keyframeNames) {
  let out = body;

  // Rewrite url(#X)
  if (definedIds && definedIds.size > 0) {
    out = out.replace(/url\(\s*(['"]?)#([A-Za-z_][\w-]*)\1\s*\)/gi, (full, q, id) => {
      if (!definedIds.has(id)) return full;
      return `url(${q}#s_${slideId}__${id}${q})`;
    });
  }

  // Rewrite animation / animation-name values
  if (keyframeNames.size > 0) {
    const parts = splitDeclarations(out);
    out = parts
      .map((decl) => {
        const colonIdx = findUnquotedChar(decl, ':');
        if (colonIdx === -1) return decl;
        const prop = decl.slice(0, colonIdx).trim().toLowerCase();
        if (
          prop === 'animation' ||
          prop === 'animation-name' ||
          prop === '-webkit-animation' ||
          prop === '-webkit-animation-name'
        ) {
          const val = decl.slice(colonIdx + 1);
          const newVal = replaceKeyframeTokensInValue(val, slideId, keyframeNames);
          return decl.slice(0, colonIdx + 1) + newVal;
        }
        return decl;
      })
      .join(';');
  }

  return out.trim();
}

function findUnquotedChar(str, targetChar) {
  let quote = 0;
  let paren = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (quote) {
      if (c === 92 && i + 1 < str.length) {
        i++;
        continue;
      }
      if (c === quote) quote = 0;
      continue;
    }
    if (c === 34 || c === 39) quote = c;
    else if (c === 40) paren++;
    else if (c === 41 && paren > 0) paren--;
    else if (str[i] === targetChar && paren === 0) return i;
  }
  return -1;
}

function splitDeclarations(body) {
  const parts = [];
  let start = 0;
  let quote = 0;
  let paren = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body.charCodeAt(i);
    if (quote) {
      if (c === 92 && i + 1 < body.length) {
        i++;
        continue;
      }
      if (c === quote) quote = 0;
      continue;
    }
    if (c === 34 || c === 39) quote = c;
    else if (c === 40) paren++;
    else if (c === 41 && paren > 0) paren--;
    else if (c === 59 /* ; */ && paren === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(body.slice(start));
  return parts;
}

function replaceKeyframeTokensInValue(val, slideId, keyframeNames) {
  let out = '';
  let i = 0;
  let quote = 0;
  let paren = 0;
  while (i < val.length) {
    const c = val.charCodeAt(i);
    if (quote) {
      out += val[i];
      if (c === 92 && i + 1 < val.length) {
        out += val[i + 1];
        i += 2;
        continue;
      }
      if (c === quote) quote = 0;
      i++;
      continue;
    }
    if (c === 34 || c === 39) {
      quote = c;
      out += val[i];
      i++;
      continue;
    }
    if (c === 40) {
      paren++;
      out += val[i];
      i++;
      continue;
    }
    if (c === 41 && paren > 0) {
      paren--;
      out += val[i];
      i++;
      continue;
    }
    if (paren === 0 && /[A-Za-z_-]/.test(val[i])) {
      const m = val.slice(i).match(/^[A-Za-z_][\w-]*/);
      if (m) {
        const tok = m[0];
        const prev = i > 0 ? val[i - 1] : '';
        const next = i + tok.length < val.length ? val[i + tok.length] : '';
        const prevWord = /[\w-]/.test(prev);
        const nextWord = /[\w-]/.test(next);
        if (!prevWord && !nextWord && keyframeNames.has(tok)) {
          out += `s_${slideId}__${tok}`;
        } else {
          out += tok;
        }
        i += tok.length;
        continue;
      }
    }
    out += val[i];
    i++;
  }
  return out;
}

/**
 * Scope a slide's CSS string to `section[data-slide-id="<slideId>"]`.
 */
export function scopeCss(css, { slideId, definedIds = new Set(), inPlace = false } = {}) {
  const cleaned = stripCommentsPreserveOffsets(css);
  const topStmts = splitStatements(cleaned, 0);
  const keyframeNames = collectKeyframeNames(topStmts);
  const errors = [];
  const hoistedChunks = [];

  function processStmts(stmts) {
    const chunks = [];
    for (const s of stmts) {
      if (s.kind === 'at-semi') {
        const m = s.text.match(/^@([a-z-]+)\b/i);
        const name = m ? m[1].toLowerCase() : '';
        if (FORBIDDEN_AT_RULES.has(name)) {
          errors.push({
            code: 'E03_GLOBAL_CSS',
            offset: s.offset,
            message: `슬라이드 <style>에서는 @${name} 규칙을 사용할 수 없습니다.`,
          });
          continue;
        }
        chunks.push(s.text);
        continue;
      }

      if (s.kind === 'at-block') {
        const m = s.header.match(/^@(-[a-z]+-)?([a-z-]+)\b/i);
        const rawName = m ? m[2].toLowerCase() : '';
        const fullPrefix = m && m[1] ? m[1].toLowerCase() : '';

        if (FORBIDDEN_AT_RULES.has(rawName)) {
          errors.push({
            code: 'E03_GLOBAL_CSS',
            offset: s.headerOffset,
            message: `슬라이드 <style>에서는 @${rawName} 규칙을 사용할 수 없습니다.`,
          });
          continue;
        }

        if (rawName === 'keyframes') {
          const km = s.header.match(/^(@(?:-[a-z]+-)?keyframes\s+)([^\s{]+)(.*)$/i);
          if (km) {
            const renamed = `${km[1]}s_${slideId}__${km[2]}${km[3]} { ${s.body.trim()} }`;
            if (inPlace) chunks.push(renamed);
            else hoistedChunks.push(renamed);
          } else {
            chunks.push(`${s.header} { ${s.body.trim()} }`);
          }
          continue;
        }

        if (!fullPrefix && RECURSIVE_AT_RULES.has(rawName)) {
          const innerStmts = splitStatements(s.body, s.bodyOffset);
          const innerCss = processStmts(innerStmts);
          if (innerCss.trim()) {
            chunks.push(`${s.header} {\n${innerCss}\n}`);
          }
          continue;
        }

        chunks.push(`${s.header} { ${s.body.trim()} }`);
        continue;
      }

      // Normal style rule
      const nestRel = findNestedBraceOffset(s.body);
      if (nestRel !== -1) {
        errors.push({
          code: 'E09_CSS_NESTING',
          offset: s.bodyOffset + nestRel,
          message: '슬라이드 CSS에서는 규칙 중첩(CSS Nesting)을 지원하지 않습니다.',
        });
        continue;
      }

      const prefix = `section[data-slide-id="${slideId}"]`;
      const selectors = splitSelectors(s.header);
      const scopedSelectors = [];

      for (const rawSel of selectors) {
        if (/^(?:html|body)(?![\w-])/i.test(rawSel) || hasStageIdSelector(rawSel)) {
          errors.push({
            code: 'E03_GLOBAL_CSS',
            offset: s.headerOffset,
            message: `슬라이드 <style>에서는 전역 셀렉터("${rawSel}")를 사용할 수 없습니다.`,
          });
          continue;
        }

        let sel = rewriteSelectorIds(rawSel, slideId, definedIds);
        if (/^:(?:root|scope)(?![\w-])/i.test(sel)) {
          sel = sel.replace(/^:(?:root|scope)/i, prefix);
        } else if (/^section(?![\w-])/i.test(sel)) {
          sel = sel.replace(/^section/i, prefix);
        } else {
          sel = `${prefix} ${sel}`;
        }
        scopedSelectors.push(sel);
      }

      if (scopedSelectors.length === 0) continue;
      const decls = rewriteDeclarations(s.body, slideId, definedIds, keyframeNames);
      chunks.push(`${scopedSelectors.join(', ')} { ${decls} }`);
    }
    return chunks.join('\n');
  }

  const scopedCss = processStmts(topStmts);
  return {
    css: scopedCss,
    hoisted: hoistedChunks.join('\n'),
    errors,
  };
}
