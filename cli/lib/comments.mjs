import fs from 'node:fs';
import path from 'node:path';
import { stripBom } from './util.mjs';

function commentsPath(root) {
  return path.join(root, '.deck', 'comments.json');
}

/**
 * Load .deck/comments.json (returns empty list if absent).
 */
export function loadComments(root) {
  const file = commentsPath(root);
  if (!fs.existsSync(file)) {
    return { version: 1, comments: [] };
  }
  const raw = stripBom(fs.readFileSync(file, 'utf8'));
  const parsed = JSON.parse(raw);
  return {
    version: parsed.version || 1,
    comments: Array.isArray(parsed.comments) ? parsed.comments : [],
  };
}

/**
 * Atomically save .deck/comments.json.
 */
export function saveComments(root, data) {
  const file = commentsPath(root);
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const payload = JSON.stringify(
    { version: 1, comments: Array.isArray(data.comments) ? data.comments : [] },
    null,
    2
  ) + '\n';
  const tmp = path.join(dir, `.comments.${process.pid}.${Date.now()}.tmp`);
  try {
    fs.writeFileSync(tmp, payload, 'utf8');
    fs.renameSync(tmp, file);
  } catch {
    try {
      fs.unlinkSync(tmp);
    } catch {
      // ignore
    }
    fs.writeFileSync(file, payload, 'utf8');
  }
}

function nextCommentId(comments) {
  let max = 0;
  for (const c of comments) {
    const m = String(c.id || '').match(/^c_(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > max) max = n;
    }
  }
  return `c_${String(max + 1).padStart(4, '0')}`;
}

/**
 * Add a new open comment and persist it.
 */
export function addComment(root, input) {
  const data = loadComments(root);
  const id = nextCommentId(data.comments);
  const rect = input.rect && typeof input.rect === 'object' ? input.rect : { x: 0, y: 0, w: 0, h: 0 };
  const entry = {
    id,
    slideId: String(input.slideId || ''),
    file: String(input.file || ''),
    step: Number.isFinite(Number(input.step)) ? Number(input.step) : 0,
    selector: String(input.selector || ''),
    rect: {
      x: Math.round(Number(rect.x) || 0),
      y: Math.round(Number(rect.y) || 0),
      w: Math.round(Number(rect.w) || 0),
      h: Math.round(Number(rect.h) || 0),
    },
    text: String(input.text || ''),
    label: String(input.label || '').trim(),
    note: String(input.note || '').trim(),
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  if (Array.isArray(input.studioCards) && input.studioCards.length > 0) {
    entry.studioCards = input.studioCards.map((x) => String(x)).filter(Boolean);
  }
  data.comments.push(entry);
  saveComments(root, data);
  return entry;
}

/**
 * Update a comment's fields ('status', 'note', 'label', 'studioCards').
 */
export function updateComment(root, id, patch = {}) {
  if (patch.status !== undefined && patch.status !== 'open' && patch.status !== 'resolved') {
    throw new Error(`유효하지 않은 코멘트 상태입니다: ${patch.status}`);
  }
  const data = loadComments(root);
  const target = data.comments.find((c) => c.id === id);
  if (!target) return null;
  if (patch.status !== undefined) {
    target.status = patch.status;
  }
  if (typeof patch.note === 'string' && patch.note.trim()) {
    target.note = patch.note.trim();
  }
  if (typeof patch.label === 'string') {
    target.label = patch.label.trim();
  }
  if (Array.isArray(patch.studioCards)) {
    const cards = patch.studioCards.map((x) => String(x)).filter(Boolean);
    if (cards.length > 0) target.studioCards = cards;
    else delete target.studioCards;
  }
  saveComments(root, data);
  return target;
}

/**
 * Update a comment's status ('open' | 'resolved').
 */
export function updateCommentStatus(root, id, status) {
  return updateComment(root, id, { status });
}

/**
 * Delete a comment by ID and persist .deck/comments.json.
 */
export function deleteComment(root, id) {
  const data = loadComments(root);
  const idx = data.comments.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const [removed] = data.comments.splice(idx, 1);
  saveComments(root, data);
  return removed;
}

/**
 * Mark multiple comment IDs as resolved.
 */
export function resolveComments(root, ids) {
  const data = loadComments(root);
  const resolved = [];
  const notFound = [];
  for (const id of ids) {
    const target = data.comments.find((c) => c.id === id);
    if (!target) {
      notFound.push(id);
    } else {
      target.status = 'resolved';
      resolved.push(id);
    }
  }
  if (resolved.length > 0) {
    saveComments(root, data);
  }
  return { resolved, notFound };
}

/**
 * Format comments in an agent-friendly CLI layout.
 */
export function formatCommentsForCli(comments) {
  if (!comments || comments.length === 0) {
    return '표시할 코멘트가 없습니다.';
  }
  return comments
    .map((c) => {
      const r = c.rect || { x: 0, y: 0, w: 0, h: 0 };
      const lines = [
        `[${c.id}] (${c.status}) ${c.file} · slideId=${c.slideId} · step=${c.step}`,
        `  selector: ${c.selector} | rect: x=${r.x}, y=${r.y}, w=${r.w}, h=${r.h}`,
      ];
      if (c.label) {
        lines.push(`  target: ${c.label}`);
      }
      if (c.text) {
        lines.push(`  text: "${c.text}"`);
      }
      lines.push(`  note: ${c.note}`);
      return lines.join('\n');
    })
    .join('\n\n');
}
