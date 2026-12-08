/**
 * Escape HTML special characters for text nodes.
 */
export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Escape HTML special characters for double-quoted attribute values.
 */
export function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, '&quot;');
}

/**
 * Apply non-overlapping text edits [{start, end, text}] sorted in reverse order.
 */
export function applyEdits(str, edits) {
  if (!edits || edits.length === 0) return str;
  const sorted = [...edits].sort((a, b) => b.start - a.start || b.end - a.end);
  let out = str;
  let lastStart = Infinity;
  for (const edit of sorted) {
    if (edit.end > lastStart) {
      throw new Error(`Overlapping edit at ${edit.start}..${edit.end}`);
    }
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
    lastStart = edit.start;
  }
  return out;
}

/**
 * Convert Windows backslashes to POSIX forward slashes.
 */
export function toPosix(p) {
  return String(p ?? '').replace(/\\/g, '/');
}

/**
 * Strip UTF-8 BOM if present.
 */
export function stripBom(str) {
  return str.charCodeAt(0) === 0xfeff ? str.slice(1) : str;
}
