import { applyEdits } from './util.mjs';
import { iterateTags, parseAttrs } from './html-scanner.mjs';

const VALID_ID_RE = /^[A-Za-z_][\w-]*$/;
const SPACE_LIST_ATTRS = new Set(['aria-labelledby', 'aria-describedby', 'aria-controls']);
const DIRECT_REF_ATTRS = new Set(['for', 'data-for-dr', 'data-after-dr']);

function rewriteUrlFuncs(val, slideId, definedIds) {
  if (!val.includes('url(')) return val;
  return val.replace(/url\(\s*(['"]?)#([A-Za-z_][\w-]*)\1\s*\)/gi, (full, q, id) => {
    if (!definedIds.has(id)) return full;
    return `url(${q}#s_${slideId}__${id}${q})`;
  });
}

function rewriteSmilEventList(val, slideId, definedIds) {
  return val
    .split(';')
    .map((part) => {
      const m = part.match(/^(\s*)([A-Za-z_][\w-]*)(\.[A-Za-z]+.*)$/);
      if (m && definedIds.has(m[2])) {
        return `${m[1]}s_${slideId}__${m[2]}${m[3]}`;
      }
      return part;
    })
    .join(';');
}

/**
 * 2-Pass ID namespacing inside a slide's <section> inner HTML.
 * Returns { html, definedIds, errors } where error offsets are relative to `baseOffset`.
 */
export function namespaceIds(inner, slideId, baseOffset = 0) {
  const definedIds = new Set();
  const errors = [];

  // Pass 1: collect all id attributes on start tags
  for (const tag of iterateTags(inner)) {
    if (tag.isEnd) continue;
    const attrs = parseAttrs(inner, tag.attrsStart, tag.attrsEnd);
    for (const attr of attrs) {
      if (attr.name !== 'id' || attr.valueStart === -1) continue;
      const id = attr.value.trim();
      if (!VALID_ID_RE.test(id)) continue;
      if (definedIds.has(id)) {
        errors.push({
          code: 'E04_DUPLICATE_ID',
          offset: baseOffset + attr.valueStart,
          message: `슬라이드 내부에 중복 ID "${id}"가 있습니다.`,
        });
      } else {
        definedIds.add(id);
      }
    }
  }

  // Pass 2: rewrite references to definedIds
  const edits = [];
  for (const tag of iterateTags(inner)) {
    if (tag.isEnd) continue;
    const attrs = parseAttrs(inner, tag.attrsStart, tag.attrsEnd);
    for (const attr of attrs) {
      if (attr.valueStart === -1) continue;
      const orig = attr.value;
      let next = orig;

      if (attr.name === 'id') {
        const id = orig.trim();
        if (definedIds.has(id)) {
          next = `s_${slideId}__${id}`;
        }
      } else if (attr.name === 'href' || attr.name === 'xlink:href') {
        if (orig.startsWith('#')) {
          const refId = orig.slice(1);
          if (definedIds.has(refId)) {
            next = `#s_${slideId}__${refId}`;
          }
        }
      } else if (DIRECT_REF_ATTRS.has(attr.name)) {
        const refId = orig.trim();
        if ((attr.name === 'data-for-dr' || attr.name === 'data-after-dr') && refId && !definedIds.has(refId)) {
          errors.push({
            code: 'E13_DANGLING_REF',
            offset: baseOffset + attr.valueStart,
            message: `${attr.name}="${refId}"가 슬라이드 내에 없는 ID를 참조합니다.`,
          });
        } else if (definedIds.has(refId)) {
          next = `s_${slideId}__${refId}`;
        }
      } else if (SPACE_LIST_ATTRS.has(attr.name)) {
        next = orig.replace(/\S+/g, (tok) => (definedIds.has(tok) ? `s_${slideId}__${tok}` : tok));
      } else if (attr.name === 'begin' || attr.name === 'end') {
        next = rewriteSmilEventList(orig, slideId, definedIds);
      }

      next = rewriteUrlFuncs(next, slideId, definedIds);

      if (next !== orig) {
        edits.push({
          start: attr.valueStart,
          end: attr.valueEnd,
          text: next,
        });
      }
    }
  }

  const html = applyEdits(inner, edits);
  return { html, definedIds, errors };
}
