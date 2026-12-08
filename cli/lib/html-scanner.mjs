import { stripBom } from './util.mjs';

const RAW_TEXT_TAGS = new Set(['style', 'script', 'textarea']);

function isAsciiLetter(code) {
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isTagNameChar(code) {
  return (
    isAsciiLetter(code) ||
    (code >= 48 && code <= 57) ||
    code === 45 || // -
    code === 58 || // :
    code === 95 // _
  );
}

/**
 * Scan from `gtSearchStart` (after `<tagName` or `</tagName`) to the closing `>` of a tag,
 * respecting single and double quoted attribute values.
 */
function findTagEnd(html, startAfterName, limit) {
  let quote = 0;
  for (let i = startAfterName; i < limit; i++) {
    const c = html.charCodeAt(i);
    if (quote) {
      if (c === quote) quote = 0;
    } else if (c === 34 /* " */ || c === 39 /* ' */) {
      quote = c;
    } else if (c === 62 /* > */) {
      return i;
    }
  }
  return -1;
}

/**
 * Find matching closing tag for a raw text element (style, script, textarea).
 */
function findRawTextClose(html, from, limit, tagName) {
  const lower = html.toLowerCase();
  const needle = '</' + tagName;
  let pos = from;
  while (pos < limit) {
    const idx = lower.indexOf(needle, pos);
    if (idx === -1 || idx >= limit) return null;
    const after = idx + needle.length;
    if (after < limit) {
      const ch = lower.charCodeAt(after);
      if (ch === 62 /* > */ || ch === 32 || ch === 9 || ch === 10 || ch === 13 || ch === 47) {
        const gt = lower.indexOf('>', after);
        if (gt !== -1 && gt < limit) {
          return { contentEnd: idx, tagEnd: gt + 1 };
        }
      }
    }
    pos = idx + 2;
  }
  return null;
}

/**
 * Parse attributes inside [attrsStart, attrsEnd).
 * Returns [{ name, value, valueStart, valueEnd, quote, start, end }].
 */
export function parseAttrs(html, attrsStart, attrsEnd) {
  const attrs = [];
  let i = attrsStart;
  while (i < attrsEnd) {
    // Skip whitespace and trailing '/'
    while (i < attrsEnd) {
      const c = html.charCodeAt(i);
      if (c === 32 || c === 9 || c === 10 || c === 13 || c === 12 || c === 47) i++;
      else break;
    }
    if (i >= attrsEnd) break;

    const attrStart = i;
    while (i < attrsEnd) {
      const c = html.charCodeAt(i);
      if (c === 32 || c === 9 || c === 10 || c === 13 || c === 12 || c === 61 /* = */ || c === 47) {
        break;
      }
      i++;
    }
    const rawName = html.slice(attrStart, i);
    const name = rawName.toLowerCase();
    if (!name) {
      i++;
      continue;
    }

    // Skip whitespace before '='
    let j = i;
    while (j < attrsEnd) {
      const c = html.charCodeAt(j);
      if (c === 32 || c === 9 || c === 10 || c === 13 || c === 12) j++;
      else break;
    }

    if (j < attrsEnd && html.charCodeAt(j) === 61 /* = */) {
      j++; // skip '='
      while (j < attrsEnd) {
        const c = html.charCodeAt(j);
        if (c === 32 || c === 9 || c === 10 || c === 13 || c === 12) j++;
        else break;
      }
      if (j >= attrsEnd) {
        attrs.push({
          name,
          value: '',
          valueStart: -1,
          valueEnd: -1,
          quote: '',
          start: attrStart,
          end: j,
        });
        i = j;
        continue;
      }
      const qc = html.charCodeAt(j);
      if (qc === 34 /* " */ || qc === 39 /* ' */) {
        const quote = html[j];
        const valueStart = j + 1;
        let valueEnd = html.indexOf(quote, valueStart);
        if (valueEnd === -1 || valueEnd > attrsEnd) {
          valueEnd = attrsEnd;
          i = attrsEnd;
        } else {
          i = valueEnd + 1;
        }
        attrs.push({
          name,
          value: html.slice(valueStart, valueEnd),
          valueStart,
          valueEnd,
          quote,
          start: attrStart,
          end: i,
        });
      } else {
        const valueStart = j;
        while (j < attrsEnd) {
          const c = html.charCodeAt(j);
          if (c === 32 || c === 9 || c === 10 || c === 13 || c === 12) break;
          j++;
        }
        const valueEnd = j;
        i = j;
        attrs.push({
          name,
          value: html.slice(valueStart, valueEnd),
          valueStart,
          valueEnd,
          quote: '',
          start: attrStart,
          end: i,
        });
      }
    } else {
      attrs.push({
        name,
        value: '',
        valueStart: -1,
        valueEnd: -1,
        quote: '',
        start: attrStart,
        end: i,
      });
    }
  }
  return attrs;
}

/**
 * Iterate over tags in html[from..to), skipping HTML comments and raw-text bodies.
 * Yields { name, isEnd, selfClosing, start, end, attrsStart, attrsEnd, rawTextRange? }.
 */
export function* iterateTags(html, from = 0, to = html.length) {
  let i = from;
  while (i < to) {
    const lt = html.indexOf('<', i);
    if (lt === -1 || lt >= to) break;

    // HTML comment <!-- ... -->
    if (html.startsWith('<!--', lt)) {
      const endComment = html.indexOf('-->', lt + 4);
      if (endComment === -1 || endComment >= to) break;
      i = endComment + 3;
      continue;
    }

    // Declaration / processing instruction / CDATA (<!DOCTYPE, <?, <![CDATA[)
    const next = lt + 1 < to ? html.charCodeAt(lt + 1) : 0;
    if (next === 33 /* ! */ || next === 63 /* ? */) {
      const gt = findTagEnd(html, lt + 2, to);
      if (gt === -1) break;
      i = gt + 1;
      continue;
    }

    let isEnd = false;
    let nameStart = lt + 1;
    if (next === 47 /* / */) {
      isEnd = true;
      nameStart = lt + 2;
    }

    if (nameStart >= to || !isAsciiLetter(html.charCodeAt(nameStart))) {
      i = lt + 1;
      continue;
    }

    let nameEnd = nameStart + 1;
    while (nameEnd < to && isTagNameChar(html.charCodeAt(nameEnd))) {
      nameEnd++;
    }
    const name = html.slice(nameStart, nameEnd).toLowerCase();

    const gt = findTagEnd(html, nameEnd, to);
    if (gt === -1) break;

    let selfClosing = false;
    let attrsEnd = gt;
    if (!isEnd) {
      let k = gt - 1;
      while (k >= nameEnd && (html.charCodeAt(k) === 32 || html.charCodeAt(k) === 9 || html.charCodeAt(k) === 10 || html.charCodeAt(k) === 13)) {
        k--;
      }
      if (k >= nameEnd && html.charCodeAt(k) === 47 /* / */) {
        selfClosing = true;
        attrsEnd = k;
      }
    }

    const tagEnd = gt + 1;
    if (!isEnd && !selfClosing && RAW_TEXT_TAGS.has(name)) {
      const closeInfo = findRawTextClose(html, tagEnd, to, name);
      if (closeInfo) {
        yield {
          name,
          isEnd: false,
          selfClosing: false,
          start: lt,
          end: tagEnd,
          attrsStart: nameEnd,
          attrsEnd,
          rawTextRange: { start: tagEnd, end: closeInfo.contentEnd },
        };
        i = closeInfo.tagEnd;
        continue;
      }
    }

    yield {
      name,
      isEnd,
      selfClosing,
      start: lt,
      end: tagEnd,
      attrsStart: nameEnd,
      attrsEnd,
    };
    i = tagEnd;
  }
}

/**
 * Find the matching closing tag for an opening tag using same-tag depth tracking.
 */
export function findMatchingEnd(html, openTag, limit = html.length) {
  if (openTag.selfClosing) {
    return { closeStart: openTag.end, closeEnd: openTag.end };
  }
  const target = openTag.name.toLowerCase();
  let depth = 1;
  for (const tag of iterateTags(html, openTag.end, limit)) {
    if (tag.name === target) {
      if (tag.isEnd) {
        depth--;
        if (depth === 0) {
          return { closeStart: tag.start, closeEnd: tag.end };
        }
      } else if (!tag.selfClosing) {
        depth++;
      }
    }
  }
  return null;
}

/**
 * Scan a slide HTML fragment at the top level.
 * Returns { comments, styles, section, note, errors }.
 */
export function scanTopLevel(rawSrc) {
  const src = stripBom(rawSrc);
  const len = src.length;
  const comments = [];
  const styles = [];
  const errors = [];
  let section = null;
  let note = null;

  let i = 0;
  while (i < len) {
    // Skip whitespace
    while (i < len) {
      const c = src.charCodeAt(i);
      if (c === 32 || c === 9 || c === 10 || c === 13 || c === 12) i++;
      else break;
    }
    if (i >= len) break;

    if (src.charCodeAt(i) !== 60 /* < */) {
      const nextLt = src.indexOf('<', i);
      const endPos = nextLt === -1 ? len : nextLt;
      const snippet = src.slice(i, endPos).trim();
      errors.push({
        code: 'E06_FRAGMENT_SHAPE',
        offset: i,
        message: `최상위에 허용되지 않는 텍스트가 있습니다: "${snippet.slice(0, 30)}"`,
      });
      i = endPos;
      continue;
    }

    // Comment
    if (src.startsWith('<!--', i)) {
      const endComment = src.indexOf('-->', i + 4);
      if (endComment === -1) {
        errors.push({
          code: 'E06_FRAGMENT_SHAPE',
          offset: i,
          message: '닫히지 않은 HTML 주석이 있습니다.',
        });
        break;
      }
      comments.push({
        text: src.slice(i + 4, endComment),
        start: i,
        end: endComment + 3,
      });
      i = endComment + 3;
      continue;
    }

    // Top-level tag
    const next = i + 1 < len ? src.charCodeAt(i + 1) : 0;
    if (next === 33 /* ! */ || next === 63 /* ? */) {
      const gt = findTagEnd(src, i + 2, len);
      errors.push({
        code: 'E06_FRAGMENT_SHAPE',
        offset: i,
        message: '최상위에 허용되지 않는 선언 태그가 있습니다.',
      });
      i = gt === -1 ? len : gt + 1;
      continue;
    }

    if (next === 47 /* / */ || !isAsciiLetter(next)) {
      const gt = findTagEnd(src, i + 1, len);
      errors.push({
        code: 'E06_FRAGMENT_SHAPE',
        offset: i,
        message: '최상위에 잘못된 태그가 있습니다.',
      });
      i = gt === -1 ? len : gt + 1;
      continue;
    }

    let nameEnd = i + 2;
    while (nameEnd < len && isTagNameChar(src.charCodeAt(nameEnd))) {
      nameEnd++;
    }
    const name = src.slice(i + 1, nameEnd).toLowerCase();
    const gt = findTagEnd(src, nameEnd, len);
    if (gt === -1) {
      errors.push({
        code: 'E06_FRAGMENT_SHAPE',
        offset: i,
        message: `닫히지 않은 <${name}> 시작 태그가 있습니다.`,
      });
      break;
    }

    const tagEnd = gt + 1;

    if (name === 'style') {
      const closeInfo = findRawTextClose(src, tagEnd, len, 'style');
      if (!closeInfo) {
        errors.push({
          code: 'E06_FRAGMENT_SHAPE',
          offset: i,
          message: '닫히지 않은 <style> 태그가 있습니다.',
        });
        break;
      }
      styles.push({
        css: src.slice(tagEnd, closeInfo.contentEnd),
        contentStart: tagEnd,
        start: i,
        end: closeInfo.tagEnd,
      });
      i = closeInfo.tagEnd;
      continue;
    }

    if (name === 'section') {
      const attrsRaw = src.slice(nameEnd, gt);
      const match = findMatchingEnd(src, { name: 'section', end: tagEnd, selfClosing: false }, len);
      if (!match) {
        errors.push({
          code: 'E06_FRAGMENT_SHAPE',
          offset: i,
          message: '닫히지 않은 <section> 태그가 있습니다.',
        });
        break;
      }
      if (section !== null) {
        errors.push({
          code: 'E06_FRAGMENT_SHAPE',
          offset: i,
          message: '슬라이드 조각에는 최상위 <section>이 1개만 있어야 합니다.',
        });
      } else {
        section = {
          openTagStart: i,
          openTagEnd: tagEnd,
          attrsRaw,
          innerStart: tagEnd,
          innerEnd: match.closeStart,
          closeStart: match.closeStart,
          end: match.closeEnd,
        };
      }
      i = match.closeEnd;
      continue;
    }

    if (name === 'template') {
      const attrs = parseAttrs(src, nameEnd, gt);
      const cls = attrs.find((a) => a.name === 'class')?.value || '';
      const hasSlideNote = cls.split(/\s+/).includes('slide-note');
      const match = findMatchingEnd(src, { name: 'template', end: tagEnd, selfClosing: false }, len);
      if (!match) {
        errors.push({
          code: 'E06_FRAGMENT_SHAPE',
          offset: i,
          message: '닫히지 않은 <template> 태그가 있습니다.',
        });
        break;
      }
      if (!hasSlideNote) {
        errors.push({
          code: 'E06_FRAGMENT_SHAPE',
          offset: i,
          message: '최상위 <template>에는 class="slide-note"가 필요합니다.',
        });
      } else if (note !== null) {
        errors.push({
          code: 'E06_FRAGMENT_SHAPE',
          offset: i,
          message: '<template class="slide-note">는 슬라이드당 최대 1개만 허용됩니다.',
        });
      } else {
        note = { text: src.slice(tagEnd, match.closeStart) };
      }
      i = match.closeEnd;
      continue;
    }

    // Any other top-level tag
    errors.push({
      code: 'E06_FRAGMENT_SHAPE',
      offset: i,
      message: `최상위에 허용되지 않는 <${name}> 태그가 있습니다.`,
    });
    const match = findMatchingEnd(src, { name, end: tagEnd, selfClosing: false }, len);
    i = match ? match.closeEnd : tagEnd;
  }

  if (section === null && !errors.some((e) => e.code === 'E06_FRAGMENT_SHAPE')) {
    errors.push({
      code: 'E06_FRAGMENT_SHAPE',
      offset: 0,
      message: '슬라이드 조각에 최상위 <section>이 없습니다.',
    });
  } else if (section === null) {
    // Also ensure section-missing is clear if errors only had text/other tags
    const hasMissingNote = errors.some((e) => e.message.includes('<section>'));
    if (!hasMissingNote) {
      errors.push({
        code: 'E06_FRAGMENT_SHAPE',
        offset: 0,
        message: '슬라이드 조각에 최상위 <section>이 없습니다.',
      });
    }
  }

  return { comments, styles, section, note, errors };
}
