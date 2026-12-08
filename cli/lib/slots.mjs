import { applyEdits, escapeAttr, escapeHtml } from './util.mjs';
import { findMatchingEnd, iterateTags, parseAttrs } from './html-scanner.mjs';

/**
 * Extract slot="title" / slot="source" in standard layout and assemble header/footer chrome.
 */
export function applySlots(
  inner,
  {
    layout = 'standard',
    headerOn = true,
    footerOn = true,
    dataFooterOff = false,
    eyebrow = '',
    no = 1,
    total = 1,
    chrome = {},
  }
) {
  const errors = [];
  const warnings = [];
  const pageNumberTpl = chrome.pageNumber || '{no} / {total}';
  const pgText = String(pageNumberTpl)
    .replace(/\{no\}/g, String(no))
    .replace(/\{total\}/g, String(total));

  if (layout === 'bleed') {
    const bleedPg = dataFooterOff ? '' : `\n<span class="pg bleed-pg">${escapeHtml(pgText)}</span>`;
    return {
      html: inner + bleedPg,
      errors,
      warnings,
    };
  }

  // standard layout: find slot="title" and slot="source"
  let titleSlot = null;
  let sourceSlot = null;
  const removals = [];
  let skipUntil = 0;

  for (const tag of iterateTags(inner)) {
    if (tag.start < skipUntil) continue;
    if (tag.isEnd) continue;
    const attrs = parseAttrs(inner, tag.attrsStart, tag.attrsEnd);
    const slotAttr = attrs.find((a) => a.name === 'slot');
    if (!slotAttr) continue;

    const slotName = slotAttr.value.trim();
    if (slotName !== 'title' && slotName !== 'source') continue;

    const match = findMatchingEnd(inner, tag);
    if (!match) continue;

    const content = inner.slice(tag.end, match.closeStart).trim();
    removals.push({ start: tag.start, end: match.closeEnd, text: '' });
    skipUntil = match.closeEnd;

    if (slotName === 'title' && titleSlot === null) {
      titleSlot = { innerHtml: content, offset: tag.start };
    } else if (slotName === 'source' && sourceSlot === null) {
      sourceSlot = { innerHtml: content, offset: tag.start };
    }
  }

  let bodyHtml = applyEdits(inner, removals);
  let prefix = '';
  let suffix = '';

  if (headerOn) {
    if (!titleSlot) {
      errors.push({
        code: 'E07_MISSING_TITLE',
        offset: 0,
        message: 'standard 레이아웃 슬라이드에는 <h1 slot="title">가 필요합니다.',
      });
    } else {
      const logoHtml = chrome.logo
        ? `<img class="deck-logo" src="${escapeAttr(chrome.logo)}" alt="">`
        : '';
      prefix =
        `<header class="deck-header">` +
        `<div class="eyebrow">${escapeHtml(eyebrow)}</div>` +
        `<h1 class="hdt">${titleSlot.innerHtml}</h1>` +
        `${logoHtml}</header>\n`;
    }
  }

  if (footerOn) {
    let srcInner = '';
    if (!sourceSlot) {
      warnings.push({
        code: 'W05_MISSING_SOURCE',
        offset: 0,
        message: 'standard 레이아웃 슬라이드에 <p slot="source"> 출처 표기가 없습니다.',
      });
    } else {
      srcInner = `<b>출처</b> ${sourceSlot.innerHtml}`;
    }
    const leftHtml = chrome.footerLeft
      ? `<span class="left">${escapeHtml(chrome.footerLeft)}</span>`
      : '';
    suffix =
      `\n<footer class="deck-footer">` +
      `<span class="src">${srcInner}</span>` +
      `${leftHtml}` +
      `<span class="pg">${escapeHtml(pgText)}</span>` +
      `</footer>`;
  }

  return {
    html: prefix + bodyHtml + suffix,
    errors,
    warnings,
  };
}
