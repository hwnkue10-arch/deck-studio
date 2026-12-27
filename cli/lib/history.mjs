import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { stripBom } from './util.mjs';

export const DEFAULT_MAX_SNAPSHOTS = 15;
const SLIDE_ID_SAFE_RE = /^[a-zA-Z0-9_-]+$/;
const SNAPSHOT_ID_RE = /^[0-9]+-[a-f0-9]{8}$/;

let lastSnapshotTs = 0;

function nextTimestamp() {
  const now = Date.now();
  lastSnapshotTs = now > lastSnapshotTs ? now : lastSnapshotTs + 1;
  return lastSnapshotTs;
}

function hashPayload(html, js) {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify([html, js ?? null]))
    .digest('hex');
}

function assertSafeSlideId(slideId) {
  const id = String(slideId || '').trim();
  if (!id || !SLIDE_ID_SAFE_RE.test(id)) {
    throw new Error(`유효하지 않은 슬라이드 ID입니다: ${slideId}`);
  }
  return id;
}

function historyDirFor(absRoot, slideId) {
  const safeId = assertSafeSlideId(slideId);
  const baseDir = path.resolve(absRoot, '.deck', 'history');
  const dir = path.resolve(baseDir, safeId);
  if (!dir.startsWith(baseDir + path.sep)) {
    throw new Error(`허용되지 않은 히스토리 경로입니다: ${slideId}`);
  }
  return dir;
}

function resolveSlideFiles(absRoot, slideId) {
  const safeId = assertSafeSlideId(slideId);
  const deckJsonPath = path.join(absRoot, 'deck.json');
  if (!fs.existsSync(deckJsonPath)) {
    throw new Error(`deck.json을 찾을 수 없습니다: ${deckJsonPath}`);
  }
  const deck = JSON.parse(stripBom(fs.readFileSync(deckJsonPath, 'utf8')));
  const slides = Array.isArray(deck.slides) ? deck.slides : [];
  const slide = slides.find((s) => s.id === safeId);
  if (!slide || !slide.file) {
    throw new Error(`슬라이드를 찾을 수 없습니다: ${safeId}`);
  }
  const absHtml = path.resolve(absRoot, slide.file);
  if (!absHtml.startsWith(absRoot + path.sep)) {
    throw new Error(`허용되지 않은 슬라이드 파일 경로입니다: ${slide.file}`);
  }
  const rawJs = absHtml.replace(/\.html$/i, '.js');
  const absJs = rawJs !== absHtml && rawJs.startsWith(absRoot + path.sep) ? rawJs : null;
  return { slide, absHtml, absJs };
}

function toSummary(data) {
  return {
    id: data.id,
    slideId: data.slideId,
    file: data.file,
    savedAt: data.savedAt,
    reason: data.reason,
    hash: data.hash,
    bytes: data.bytes,
    hasJs: Boolean(data.hasJs),
  };
}

/**
 * List saved snapshots for a slide, newest first.
 */
export function listSlideSnapshots(root, slideId) {
  const absRoot = path.resolve(root);
  const dir = historyDirFor(absRoot, slideId);
  if (!fs.existsSync(dir)) return [];

  const files = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.json') && SNAPSHOT_ID_RE.test(name.slice(0, -5)))
    .sort((a, b) => b.localeCompare(a));

  const out = [];
  for (const name of files) {
    try {
      const parsed = JSON.parse(stripBom(fs.readFileSync(path.join(dir, name), 'utf8')));
      if (parsed && parsed.id && parsed.slideId) {
        out.push(toSummary(parsed));
      }
    } catch {
      // skip corrupt snapshot
    }
  }
  return out;
}

/**
 * Capture a snapshot of a slide's HTML and optional co-located JS file.
 */
export function snapshotSlide(root, slideId, { reason = 'auto', maxKeep = DEFAULT_MAX_SNAPSHOTS, force = false } = {}) {
  const absRoot = path.resolve(root);
  const safeId = assertSafeSlideId(slideId);
  const { slide, absHtml, absJs } = resolveSlideFiles(absRoot, safeId);
  if (!fs.existsSync(absHtml)) {
    throw new Error(`슬라이드 파일을 찾을 수 없습니다: ${slide.file}`);
  }

  const html = fs.readFileSync(absHtml, 'utf8');
  const js = absJs && fs.existsSync(absJs) ? fs.readFileSync(absJs, 'utf8') : null;
  const hash = hashPayload(html, js);
  const bytes = Buffer.byteLength(html, 'utf8') + (js !== null ? Buffer.byteLength(js, 'utf8') : 0);

  const existing = listSlideSnapshots(absRoot, safeId);
  const latest = existing[0] || null;
  if (!force && latest && latest.hash === hash) {
    return { skipped: true, snapshot: latest };
  }

  const dir = historyDirFor(absRoot, safeId);
  fs.mkdirSync(dir, { recursive: true });

  const id = `${nextTimestamp()}-${hash.slice(0, 8)}`;
  const savedAt = new Date().toISOString();
  const record = {
    id,
    slideId: safeId,
    file: slide.file,
    savedAt,
    reason,
    hash,
    bytes,
    hasJs: js !== null,
    html,
    js,
  };

  const target = path.join(dir, `${id}.json`);
  const tmp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(record), 'utf8');
  fs.renameSync(tmp, target);

  const keep = Math.max(1, Number(maxKeep) || DEFAULT_MAX_SNAPSHOTS);
  const allNames = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.json') && SNAPSHOT_ID_RE.test(name.slice(0, -5)))
    .sort((a, b) => b.localeCompare(a));
  for (const stale of allNames.slice(keep)) {
    fs.rmSync(path.join(dir, stale), { force: true });
  }

  return { skipped: false, snapshot: toSummary(record) };
}

/**
 * Snapshot every valid slide declared in deck.json.
 */
export function snapshotAllSlides(root, opts = {}) {
  const absRoot = path.resolve(root);
  const deckJsonPath = path.join(absRoot, 'deck.json');
  if (!fs.existsSync(deckJsonPath)) return [];
  let deck;
  try {
    deck = JSON.parse(stripBom(fs.readFileSync(deckJsonPath, 'utf8')));
  } catch {
    return [];
  }
  const slides = Array.isArray(deck.slides) ? deck.slides : [];
  const results = [];
  for (const s of slides) {
    if (!s || !s.id) continue;
    try {
      results.push(snapshotSlide(absRoot, s.id, opts));
    } catch {
      // ignore missing/broken slide during bulk snapshot
    }
  }
  return results;
}

/**
 * Restore a slide's HTML and sibling JS from a snapshot.
 * Automatically saves a 'before-restore' snapshot first so rollback is reversible.
 */
export function restoreSlideSnapshot(root, slideId, snapshotId) {
  const absRoot = path.resolve(root);
  const safeId = assertSafeSlideId(slideId);
  const safeSnapId = String(snapshotId || '').trim();
  if (!SNAPSHOT_ID_RE.test(safeSnapId)) {
    throw new Error(`유효하지 않은 스냅샷 ID입니다: ${snapshotId}`);
  }

  const dir = historyDirFor(absRoot, safeId);
  const snapPath = path.resolve(dir, `${safeSnapId}.json`);
  if (!snapPath.startsWith(dir + path.sep) || !fs.existsSync(snapPath)) {
    throw new Error(`스냅샷을 찾을 수 없습니다: ${safeSnapId}`);
  }

  const snap = JSON.parse(stripBom(fs.readFileSync(snapPath, 'utf8')));
  if (typeof snap.html !== 'string') {
    throw new Error(`손상된 스냅샷 파일입니다: ${safeSnapId}`);
  }

  const { slide, absHtml, absJs } = resolveSlideFiles(absRoot, safeId);

  if (fs.existsSync(absHtml)) {
    snapshotSlide(absRoot, safeId, { reason: 'before-restore' });
  }

  fs.mkdirSync(path.dirname(absHtml), { recursive: true });
  fs.writeFileSync(absHtml, snap.html, 'utf8');

  const restoredJs = typeof snap.js === 'string';
  if (restoredJs && absJs) {
    fs.writeFileSync(absJs, snap.js, 'utf8');
  } else if (absJs && fs.existsSync(absJs)) {
    fs.rmSync(absJs, { force: true });
  }

  return {
    ok: true,
    slideId: safeId,
    snapshotId: safeSnapId,
    file: slide.file,
    restoredJs,
  };
}
