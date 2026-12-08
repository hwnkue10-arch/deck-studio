/**
 * Create a structured diagnostic object.
 */
export function makeDiag(code, severity, file, line, col, message) {
  return {
    code,
    severity,
    file: file || '',
    line: line ?? 1,
    col: col ?? 1,
    message,
  };
}

/**
 * Format a diagnostic for CLI output: "file:line:col CODE message".
 */
export function formatDiag(d) {
  const loc = d.file ? `${d.file}:${d.line}:${d.col} ` : '';
  return `${loc}${d.code} ${d.message}`;
}

/**
 * Build a line start offset index (\n-based, CRLF safe) returning 1-based { line, col }.
 */
export function makeLineIndex(src) {
  const lineStarts = [0];
  for (let i = 0; i < src.length; i++) {
    if (src.charCodeAt(i) === 10 /* \n */) {
      lineStarts.push(i + 1);
    }
  }
  return function offsetToLineCol(offset) {
    const clamped = Math.max(0, Math.min(offset ?? 0, src.length));
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (lineStarts[mid] <= clamped) lo = mid + 1;
      else hi = mid - 1;
    }
    const lineIdx = Math.max(0, hi);
    const col = clamped - lineStarts[lineIdx] + 1;
    return { line: lineIdx + 1, col };
  };
}
