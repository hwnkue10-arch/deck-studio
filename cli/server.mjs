import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileDeck } from './compiler.mjs';
import { validateDeck } from './validator.mjs';
import { captureDeck } from './capture.mjs';
import { installFontPreset, listFontPresets } from './lib/fonts.mjs';
import { formatDiag } from './lib/diagnostics.mjs';
import { getMime } from './lib/assets.mjs';
import { addComment, deleteComment, loadComments, updateComment, updateCommentStatus } from './lib/comments.mjs';
import { loadManifest, VALID_HEADER_STYLES } from './lib/manifest.mjs';
import {
  BUILTIN_VISUAL_THEMES,
  buildThemeFromColors,
  generateHarmoniousPalette,
  parsePaletteInput,
  sanitizeThemePatch,
} from './lib/palette.mjs';
import {
  deleteSlide,
  duplicateSlide,
  newSlide,
  reorderSlides,
  scaffoldPlugin,
  slugifyTitle,
  updateSlideMeta,
} from './lib/scaffold.mjs';
import {
  listSlideSnapshots,
  restoreSlideSnapshot,
  snapshotAllSlides,
  snapshotSlide,
} from './lib/history.mjs';
import { openFolder } from './lib/open-browser.mjs';
import { escapeHtml, stripBom, toPosix } from './lib/util.mjs';
import { VERSION } from './version.mjs';

function readJsonBody(req, maxBytes = 1048576) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > maxBytes) {
        reject(new Error('요청 본문이 너무 큽니다.'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(new Error(`잘못된 JSON 본문: ${err.message}`));
      }
    });
    req.on('error', reject);
  });
}

function readDevClient(root) {
  const localPath = path.join(root, 'runtime', 'dev-client.js');
  if (fs.existsSync(localPath)) {
    return stripBom(fs.readFileSync(localPath, 'utf8'));
  }
  const builtinUrl = new URL('../runtime/dev-client.js', import.meta.url);
  return stripBom(fs.readFileSync(builtinUrl, 'utf8'));
}

function makeMinimalErrorPage(root, errors) {
  const devClient = readDevClient(root).replace(/<\/script/gi, '<\\/script');
  const diagJson = JSON.stringify({ errors, warnings: [] }).replace(/<\/script/gi, '<\\/script');
  const list = errors.map((e) => escapeHtml(formatDiag(e))).join('\n');
  return (
    `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>deck-studio 오류</title>` +
    `<style>body{margin:0;background:#0b1222;color:#f8fafc;font-family:sans-serif;padding:40px}pre{background:#1e293b;padding:20px;border-radius:8px;white-space:pre-wrap}</style>` +
    `</head><body><h1>컴파일 오류</h1><pre>${list}</pre>` +
    `<script>window.__DECK_FATAL__=${diagJson};</script>` +
    `<script>${devClient}</script></body></html>`
  );
}

function collectPollSnapshot(root) {
  const snap = new Map();
  const deckJson = path.join(root, 'deck.json');
  try {
    const st = fs.statSync(deckJson);
    snap.set('deck.json', `${st.mtimeMs}:${st.size}`);
  } catch {
    snap.set('deck.json', 'missing');
  }

  for (const dirName of ['slides', 'runtime', 'assets']) {
    const dir = path.join(root, dirName);
    if (!fs.existsSync(dir)) continue;
    const stack = [dir];
    while (stack.length > 0) {
      const cur = stack.pop();
      let entries;
      try {
        entries = fs.readdirSync(cur, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const ent of entries) {
        const full = path.join(cur, ent.name);
        if (ent.isDirectory()) {
          stack.push(full);
        } else if (ent.isFile()) {
          try {
            const st = fs.statSync(full);
            snap.set(toPosix(path.relative(root, full)), `${st.mtimeMs}:${st.size}`);
          } catch {
            // ignore transient file
          }
        }
      }
    }
  }
  return snap;
}

/**
 * Start the local dev server with SSE live-reload and error isolation.
 */
export async function startServer({ root, port = 3000, poll = null, hubUrl = null } = {}) {
  const absRoot = path.resolve(root);
  const assetsDir = path.resolve(absRoot, 'assets');
  const assetsImagesDir = path.resolve(assetsDir, 'images');
  const refsDir = path.resolve(absRoot, '.deck', 'refs');

  function listAssets() {
    if (!fs.existsSync(assetsImagesDir)) return [];
    const out = [];
    for (const ent of fs.readdirSync(assetsImagesDir, { withFileTypes: true })) {
      if (!ent.isFile()) continue;
      const ext = path.extname(ent.name).toLowerCase();
      if (!['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext)) continue;
      const st = fs.statSync(path.join(assetsImagesDir, ent.name));
      out.push({
        name: ent.name,
        relPath: `assets/images/${ent.name}`,
        url: `/assets/images/${encodeURIComponent(ent.name)}`,
        bytes: st.size,
      });
    }
    out.sort((a, b) => a.name.localeCompare(b.name));
    return out;
  }

  try {
    snapshotAllSlides(absRoot, { reason: 'initial' });
  } catch {
    // ignore initial snapshot failures
  }

  function readDeckConfigPayload() {
    const deckJsonPath = path.join(absRoot, 'deck.json');
    let raw = {};
    try {
      raw = JSON.parse(stripBom(fs.readFileSync(deckJsonPath, 'utf8')));
    } catch {
      raw = {};
    }
    let cfg = null;
    try {
      const m = loadManifest(absRoot);
      cfg = m && m.config ? m.config : null;
    } catch {
      cfg = null;
    }
    const rawTheme = raw.theme && typeof raw.theme === 'object' ? raw.theme : {};
    const vl = rawTheme.visualLanguage || cfg?.theme?.visualLanguage || 'executive-cool-corporate';
    const baseTheme = BUILTIN_VISUAL_THEMES[vl] || BUILTIN_VISUAL_THEMES['executive-cool-corporate'];
    const mergedTheme = { ...baseTheme, ...(cfg?.theme || {}), ...rawTheme };
    return {
      title: cfg?.title ?? raw.title ?? 'Untitled Deck',
      headerStyle: cfg?.chrome?.headerStyle ?? raw.chrome?.headerStyle ?? 'band',
      artDirection: cfg?.artDirection ?? raw.artDirection ?? null,
      timerMinutes: cfg?.presenter?.timerMinutes ?? raw.presenter?.timerMinutes ?? 20,
      footerLeft: cfg?.chrome?.footerLeft ?? raw.chrome?.footerLeft ?? '',
      fonts: Array.isArray(cfg?.fonts) ? cfg.fonts : Array.isArray(raw.fonts) ? raw.fonts : [],
      fontPresets: listFontPresets(),
      theme: {
        visualLanguage: mergedTheme.visualLanguage || vl,
        mode: mergedTheme.mode || baseTheme.mode || 'light',
        headerBg: mergedTheme.headerBg,
        canvasBg: mergedTheme.canvasBg,
        accent: mergedTheme.accent,
        accentBright: mergedTheme.accentBright,
      },
      visualThemes: Object.keys(BUILTIN_VISUAL_THEMES),
    };
  }

  function listRefs() {
    if (!fs.existsSync(refsDir)) return [];
    const out = [];
    for (const ent of fs.readdirSync(refsDir, { withFileTypes: true })) {
      if (!ent.isFile()) continue;
      const ext = path.extname(ent.name).toLowerCase();
      if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) continue;
      const st = fs.statSync(path.join(refsDir, ent.name));
      out.push({
        name: ent.name,
        relPath: `.deck/refs/${ent.name}`,
        url: `/.deck/refs/${encodeURIComponent(ent.name)}`,
        bytes: st.size,
      });
    }
    out.sort((a, b) => a.name.localeCompare(b.name));
    return out;
  }

  function injectStudioContext(html) {
    let headerStyle = 'band';
    let artDirection = null;
    let hasFonts = false;
    try {
      const m = loadManifest(absRoot);
      if (m && m.config) {
        headerStyle = m.config.chrome?.headerStyle || 'band';
        artDirection = m.config.artDirection || null;
        hasFonts = Array.isArray(m.config.fonts) && m.config.fonts.length > 0;
      }
    } catch {
      // ignore
    }
    const payload = JSON.stringify({
      hubUrl: hubUrl || null,
      root: toPosix(absRoot),
      headerStyle,
      artDirection,
      hasFonts,
    }).replace(/<\/script/gi, '<\\/script');
    const tag = `<script>window.__DECK_STUDIO__=${payload};</script>`;
    if (html.includes('</head>')) {
      return html.replace('</head>', `${tag}\n</head>`);
    }
    return html.replace('</body>', `${tag}\n</body>`);
  }

  let dirty = true;
  let lastResult = null;
  let lastGoodHtml = null;
  let lastBuiltAt = null;
  let suppressReloadUntil = 0;
  let suppressSnapshotUntil = 0;
  const sseClients = new Set();

  function autoSnapshotChangedFiles(files) {
    if (Date.now() < suppressSnapshotUntil) return;
    if (!Array.isArray(files) || files.length === 0) return;
    const deckJsonPath = path.join(absRoot, 'deck.json');
    let deck;
    try {
      deck = JSON.parse(stripBom(fs.readFileSync(deckJsonPath, 'utf8')));
    } catch {
      return;
    }
    const slides = Array.isArray(deck.slides) ? deck.slides : [];
    const fileToSlideId = new Map();
    for (const s of slides) {
      if (!s || !s.id || !s.file) continue;
      const htmlPosix = toPosix(s.file);
      fileToSlideId.set(htmlPosix, s.id);
      const jsPosix = htmlPosix.replace(/\.html$/i, '.js');
      if (jsPosix !== htmlPosix) {
        fileToSlideId.set(jsPosix, s.id);
      }
    }
    const targets = new Set();
    for (const f of files) {
      const id = fileToSlideId.get(toPosix(f));
      if (id) targets.add(id);
    }
    for (const slideId of targets) {
      try {
        snapshotSlide(absRoot, slideId, { reason: 'auto' });
      } catch {
        // ignore transient read errors while editors save
      }
    }
  }

  async function ensureCompiled() {
    if (!dirty && lastResult) return lastResult;
    const res = await compileDeck(absRoot, { mode: 'dev' });
    dirty = false;
    lastResult = res;
    lastBuiltAt = new Date().toISOString();
    if (!res.fatal && res.html) {
      lastGoodHtml = res.html;
    }
    return res;
  }

  function broadcastEvent(eventName, data) {
    const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(payload);
      } catch {
        sseClients.delete(res);
      }
    }
  }

  function broadcastReload(files) {
    broadcastEvent('reload', { files });
  }

  // Watchers
  const watchers = [];
  let pollInterval = null;
  let debounceTimer = null;
  const changedFiles = new Set();

  function triggerChange(relFile) {
    if (relFile) changedFiles.add(toPosix(relFile));
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      dirty = true;
      const list = Array.from(changedFiles);
      changedFiles.clear();
      autoSnapshotChangedFiles(list);
      if (Date.now() >= suppressReloadUntil) {
        broadcastReload(list);
      }
    }, 120);
  }

  const isWslMount = /^\/mnt\/[a-z]\//i.test(absRoot);
  const usePoll = poll !== null && poll !== false ? Number(poll) || 300 : isWslMount ? 300 : 0;

  if (usePoll > 0) {
    let prevSnap = collectPollSnapshot(absRoot);
    pollInterval = setInterval(() => {
      const nextSnap = collectPollSnapshot(absRoot);
      const diffs = [];
      for (const [k, v] of nextSnap) {
        if (prevSnap.get(k) !== v) diffs.push(k);
      }
      for (const k of prevSnap.keys()) {
        if (!nextSnap.has(k)) diffs.push(k);
      }
      if (diffs.length > 0) {
        prevSnap = nextSnap;
        for (const d of diffs) changedFiles.add(d);
        dirty = true;
        const list = Array.from(changedFiles);
        changedFiles.clear();
        autoSnapshotChangedFiles(list);
        if (Date.now() >= suppressReloadUntil) {
          broadcastReload(list);
        }
      }
    }, usePoll);
  } else {
    for (const dirName of ['slides', 'runtime', 'assets']) {
      const dir = path.join(absRoot, dirName);
      if (!fs.existsSync(dir)) continue;
      try {
        const w = fs.watch(dir, { recursive: true }, (_event, filename) => {
          triggerChange(filename ? path.join(dirName, filename) : dirName);
        });
        watchers.push(w);
      } catch {
        // Fallback if recursive watch not supported
      }
    }
    const pkgRuntimeDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'runtime');
    if (fs.existsSync(pkgRuntimeDir) && path.resolve(absRoot, 'runtime') !== pkgRuntimeDir) {
      try {
        const pw = fs.watch(pkgRuntimeDir, { recursive: true }, (_event, filename) => {
          triggerChange(filename ? path.join('runtime', filename) : 'runtime');
        });
        watchers.push(pw);
      } catch {
        // ignore
      }
    }
    try {
      const rw = fs.watch(absRoot, { recursive: false }, (_event, filename) => {
        if (filename && path.basename(filename) === 'deck.json') {
          triggerChange('deck.json');
        }
      });
      watchers.push(rw);
    } catch {
      // ignore
    }
  }

  const keepaliveInterval = setInterval(() => {
    for (const res of sseClients) {
      try {
        res.write(': keepalive\n\n');
      } catch {
        sseClients.delete(res);
      }
    }
  }, 25000);

  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const pathname = reqUrl.pathname;

      if (pathname === '/' || pathname === '/index.html') {
        const compiled = await ensureCompiled();
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        if (!compiled.fatal && compiled.html) {
          res.end(injectStudioContext(compiled.html));
          return;
        }
        if (lastGoodHtml) {
          const fatalJson = JSON.stringify({ errors: compiled.errors, warnings: compiled.warnings }).replace(
            /<\/script/gi,
            '<\\/script'
          );
          const injected = injectStudioContext(lastGoodHtml).replace(
            '</body>',
            `<script>window.__DECK_FATAL__=${fatalJson};</script></body>`
          );
          res.end(injected);
          return;
        }
        res.end(makeMinimalErrorPage(absRoot, compiled.errors));
        return;
      }

      if (pathname === '/__events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-store',
          Connection: 'keep-alive',
        });
        res.write(': connected\n\n');
        sseClients.add(res);
        req.on('close', () => {
          sseClients.delete(res);
        });
        return;
      }

      if (pathname === '/__api/status') {
        const compiled = await ensureCompiled();
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(
          JSON.stringify({
            version: VERSION,
            root: toPosix(absRoot),
            slides: compiled.slides,
            errors: compiled.errors,
            warnings: compiled.warnings,
            lastBuiltAt,
          })
        );
        return;
      }

      if (pathname === '/__api/comments') {
        if (req.method === 'GET') {
          const data = loadComments(absRoot);
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify(data));
          return;
        }
        if (req.method === 'POST') {
          let body;
          try {
            body = await readJsonBody(req);
          } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
            return;
          }
          if (!body || typeof body.slideId !== 'string' || !body.slideId.trim() || typeof body.note !== 'string' || !body.note.trim()) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'slideId와 note는 필수입니다.' }));
            return;
          }
          const created = addComment(absRoot, body);
          const all = loadComments(absRoot);
          broadcastEvent('comments', { count: all.comments.length });
          res.writeHead(201, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify(created));
          return;
        }
        if (req.method === 'PATCH') {
          let body;
          try {
            body = await readJsonBody(req);
          } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
            return;
          }
          if (!body || typeof body.id !== 'string' || !body.id.trim()) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'id가 필요합니다.' }));
            return;
          }
          const hasStatus = body.status !== undefined;
          const hasNote = typeof body.note === 'string' && body.note.trim().length > 0;
          if (!hasStatus && !hasNote) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'status("open"|"resolved") 또는 note가 필요합니다.' }));
            return;
          }
          if (hasStatus && body.status !== 'open' && body.status !== 'resolved') {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'status는 "open" 또는 "resolved"여야 합니다.' }));
            return;
          }
          const patch = {};
          if (hasStatus) patch.status = body.status;
          if (hasNote) patch.note = body.note;
          if (typeof body.label === 'string') patch.label = body.label;
          if (Array.isArray(body.studioCards)) patch.studioCards = body.studioCards;
          const updated = updateComment(absRoot, body.id, patch);
          if (!updated) {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: `코멘트를 찾을 수 없습니다: ${body.id}` }));
            return;
          }
          const all = loadComments(absRoot);
          broadcastEvent('comments', { count: all.comments.length });
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify(updated));
          return;
        }
        if (req.method === 'DELETE') {
          let body;
          try {
            body = await readJsonBody(req);
          } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
            return;
          }
          if (!body || typeof body.id !== 'string' || !body.id.trim()) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: '삭제할 코멘트 id가 필요합니다.' }));
            return;
          }
          const deleted = deleteComment(absRoot, body.id.trim());
          if (!deleted) {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: `코멘트를 찾을 수 없습니다: ${body.id}` }));
            return;
          }
          const all = loadComments(absRoot);
          broadcastEvent('comments', { count: all.comments.length });
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: true, deleted }));
          return;
        }
        res.writeHead(405);
        res.end('Method Not Allowed');
        return;
      }

      if (pathname === '/__api/slides') {
        if (req.method === 'GET') {
          const deckJsonPath = path.join(absRoot, 'deck.json');
          const deck = JSON.parse(stripBom(fs.readFileSync(deckJsonPath, 'utf8')));
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ slides: Array.isArray(deck.slides) ? deck.slides : [] }));
          return;
        }
        if (req.method === 'POST') {
          const body = await readJsonBody(req);
          const title = String(body.title || '').trim() || '새 슬라이드';
          const chapter = String(body.chapter || '').trim() || '새 챕터';
          const layout = body.layout === 'bleed' ? 'bleed' : 'standard';
          const after = typeof body.after === 'string' && body.after.trim() ? body.after.trim() : null;
          const deck = JSON.parse(stripBom(fs.readFileSync(path.join(absRoot, 'deck.json'), 'utf8')));
          const existingIds = new Set((deck.slides || []).map((s) => s.id));
          let slug = String(body.slug || '').trim();
          if (!slug) {
            slug = slugifyTitle(title, existingIds);
          }
          const created = newSlide(absRoot, slug, { after, layout, chapter, title });
          const updatedDeck = JSON.parse(stripBom(fs.readFileSync(path.join(absRoot, 'deck.json'), 'utf8')));
          const no = (updatedDeck.slides || []).findIndex((s) => s.id === created.id) + 1;
          dirty = true;
          broadcastReload(['deck.json', created.file]);
          res.writeHead(201, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ id: created.id, file: created.file, no }));
          return;
        }
        if (req.method === 'PATCH') {
          let body;
          try {
            body = await readJsonBody(req);
          } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
            return;
          }
          const id = typeof body?.id === 'string' ? body.id.trim() : '';
          if (!id) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: '수정할 슬라이드 id가 필요합니다.' }));
            return;
          }
          try {
            const updated = updateSlideMeta(absRoot, id, {
              title: body.title,
              chapter: body.chapter,
            });
            dirty = true;
            broadcastReload(['deck.json']);
            res.writeHead(200, {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store',
            });
            res.end(JSON.stringify({ ok: true, slide: updated.slide }));
          } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
          }
          return;
        }
      }

      if (pathname === '/__api/deck-config') {
        if (req.method === 'GET') {
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify(readDeckConfigPayload()));
          return;
        }
        if (req.method === 'PATCH') {
          let body;
          try {
            body = await readJsonBody(req);
          } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
            return;
          }
          const deckJsonPath = path.join(absRoot, 'deck.json');
          if (!fs.existsSync(deckJsonPath)) {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'deck.json을 찾을 수 없습니다.' }));
            return;
          }
          const deck = JSON.parse(stripBom(fs.readFileSync(deckJsonPath, 'utf8')));

          if (body.title !== undefined) {
            if (typeof body.title !== 'string' || !body.title.trim()) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ error: '덱 제목을 입력하세요.' }));
              return;
            }
            deck.title = body.title.trim();
          }

          if (body.headerStyle !== undefined) {
            const hs = String(body.headerStyle || '').trim();
            if (!VALID_HEADER_STYLES.has(hs)) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ error: `유효하지 않은 headerStyle입니다: ${hs}` }));
              return;
            }
            deck.chrome = deck.chrome && typeof deck.chrome === 'object' ? deck.chrome : {};
            deck.chrome.headerStyle = hs;
          }

          if (body.artDirection !== undefined) {
            const ad = body.artDirection === null ? '' : String(body.artDirection).trim();
            if (!ad) {
              delete deck.artDirection;
            } else {
              deck.artDirection = ad;
            }
          }

          if (body.timerMinutes !== undefined) {
            const mins = Number(body.timerMinutes);
            if (!Number.isInteger(mins) || mins < 1 || mins > 240) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ error: '발표 시간(분)은 1~240 사이의 정수여야 합니다.' }));
              return;
            }
            deck.presenter = deck.presenter && typeof deck.presenter === 'object' ? deck.presenter : {};
            deck.presenter.timerMinutes = mins;
          }

          if (body.footerLeft !== undefined) {
            deck.chrome = deck.chrome && typeof deck.chrome === 'object' ? deck.chrome : {};
            deck.chrome.footerLeft = String(body.footerLeft).trim();
          }

          fs.writeFileSync(deckJsonPath, JSON.stringify(deck, null, 2) + '\n', 'utf8');
          dirty = true;
          broadcastReload(['deck.json']);
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: true, ...readDeckConfigPayload() }));
          return;
        }
        res.writeHead(405);
        res.end('Method Not Allowed');
        return;
      }

      if (pathname === '/__api/history' && req.method === 'GET') {
        const slideId = String(reqUrl.searchParams.get('slide') || '').trim();
        if (!slideId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: 'slide 쿼리 파라미터가 필요합니다.' }));
          return;
        }
        try {
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ slideId, snapshots: listSlideSnapshots(absRoot, slideId) }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: err.message }));
        }
        return;
      }

      if (pathname === '/__api/history/snapshot' && req.method === 'POST') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: err.message }));
          return;
        }
        const slideId = typeof body?.slideId === 'string' ? body.slideId.trim() : '';
        if (!slideId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: 'slideId가 필요합니다.' }));
          return;
        }
        try {
          const reason = typeof body.reason === 'string' && body.reason.trim() ? body.reason.trim() : 'manual';
          const resSnap = snapshotSlide(absRoot, slideId, { reason });
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(
            JSON.stringify({
              ok: true,
              skipped: resSnap.skipped,
              snapshot: resSnap.snapshot,
              snapshots: listSlideSnapshots(absRoot, slideId),
            })
          );
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: err.message }));
        }
        return;
      }

      if (pathname === '/__api/history/restore' && req.method === 'POST') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: err.message }));
          return;
        }
        const slideId = typeof body?.slideId === 'string' ? body.slideId.trim() : '';
        const snapshotId = typeof body?.snapshotId === 'string' ? body.snapshotId.trim() : '';
        if (!slideId || !snapshotId) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: 'slideId와 snapshotId가 필요합니다.' }));
          return;
        }
        try {
          suppressSnapshotUntil = Date.now() + 800;
          const restored = restoreSlideSnapshot(absRoot, slideId, snapshotId);
          dirty = true;
          broadcastReload([restored.file]);
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(
            JSON.stringify({
              ok: true,
              ...restored,
              snapshots: listSlideSnapshots(absRoot, slideId),
            })
          );
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: err.message }));
        }
        return;
      }

      if (pathname === '/__api/slides/reorder' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const slides = reorderSlides(absRoot, body.order);
        dirty = true;
        broadcastReload(['deck.json']);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(JSON.stringify({ ok: true, slides }));
        return;
      }

      if (pathname === '/__api/slides/duplicate' && req.method === 'POST') {
        const body = await readJsonBody(req);
        try {
          const created = duplicateSlide(absRoot, String(body.id || '').trim());
          dirty = true;
          broadcastReload(['deck.json', created.file]);
          res.writeHead(201, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify(created));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: err.message }));
        }
        return;
      }

      if (pathname === '/__api/slides/delete' && req.method === 'POST') {
        const body = await readJsonBody(req);
        try {
          const deleted = deleteSlide(absRoot, String(body.id || '').trim());
          dirty = true;
          broadcastReload(['deck.json']);
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: true, ...deleted }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: err.message }));
        }
        return;
      }

      if (pathname === '/__api/plugins/scaffold' && req.method === 'POST') {
        const body = await readJsonBody(req);
        try {
          suppressReloadUntil = Date.now() + 800;
          const created = scaffoldPlugin(absRoot, {
            name: String(body.name || '').trim(),
            preset: String(body.preset || 'tabs-chart').trim(),
          });
          dirty = true;
          res.writeHead(201, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify(created));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: err.message }));
        }
        return;
      }

      if (pathname === '/__api/validate' && req.method === 'POST') {
        const val = await validateDeck(absRoot);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(JSON.stringify({ errors: val.errors, warnings: val.warnings }));
        return;
      }

      if (pathname === '/__api/build' && req.method === 'POST') {
        const val = await validateDeck(absRoot);
        if (val.errors.length > 0) {
          res.writeHead(400, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: false, errors: val.errors, warnings: val.warnings }));
          return;
        }
        const manifest = loadManifest(absRoot);
        const compiled = await compileDeck(absRoot, { mode: 'build' });
        if (compiled.errors.length > 0 || compiled.fatal || !compiled.html) {
          res.writeHead(400, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: false, errors: compiled.errors, warnings: compiled.warnings }));
          return;
        }
        const outRel = manifest.config.build.output || 'dist/deck.html';
        const outAbs = path.resolve(absRoot, outRel);
        fs.mkdirSync(path.dirname(outAbs), { recursive: true });
        fs.writeFileSync(outAbs, compiled.html, 'utf8');
        for (const cp of compiled.copies) {
          const dest = path.resolve(path.dirname(outAbs), cp.toRel);
          fs.mkdirSync(path.dirname(dest), { recursive: true });
          fs.copyFileSync(cp.from, dest);
        }
        const bytes = Buffer.byteLength(compiled.html, 'utf8');
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(
          JSON.stringify({
            ok: true,
            output: toPosix(path.relative(absRoot, outAbs)),
            bytes,
            slidesCount: compiled.slides.length,
            assets: compiled.assets,
            warnings: val.warnings,
          })
        );
        return;
      }

      if (pathname === '/__api/download-build' && req.method === 'GET') {
        const manifest = loadManifest(absRoot);
        const outRel = manifest.config?.build?.output || 'dist/deck.html';
        const outAbs = path.resolve(absRoot, outRel);
        if (!fs.existsSync(outAbs)) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Disposition': `attachment; filename="${path.basename(outAbs)}"`,
          'Cache-Control': 'no-store',
        });
        fs.createReadStream(outAbs).pipe(res);
        return;
      }

      if (pathname === '/__api/open-folder' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const target = body.target || 'root';
        let targetDir;
        if (target === 'root') targetDir = absRoot;
        else if (target === 'assets') targetDir = path.join(absRoot, 'assets', 'images');
        else if (target === 'dist') targetDir = path.join(absRoot, 'dist');
        else {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: '허용되지 않은 대상 폴더입니다.' }));
          return;
        }
        fs.mkdirSync(targetDir, { recursive: true });
        openFolder(targetDir);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(JSON.stringify({ ok: true, path: toPosix(targetDir) }));
        return;
      }

      if (pathname === '/__api/assets') {
        if (req.method === 'GET') {
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ assets: listAssets() }));
          return;
        }
        if (req.method === 'POST') {
          let body;
          try {
            body = await readJsonBody(req, 12 * 1024 * 1024);
          } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
            return;
          }
          const dataUrl = String(body.dataUrl || '');
          const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp|gif|svg\+xml));base64,([A-Za-z0-9+/=\s]+)$/);
          if (!match) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'PNG/JPEG/WebP/GIF/SVG 이미지 데이터만 업로드할 수 있습니다.' }));
            return;
          }
          const mime = match[1];
          const extMap = {
            'image/png': '.png',
            'image/jpeg': '.jpg',
            'image/webp': '.webp',
            'image/gif': '.gif',
            'image/svg+xml': '.svg',
          };
          const ext = extMap[mime];
          const buf = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
          if (buf.length === 0 || buf.length > 8 * 1024 * 1024) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: '이미지 크기는 8MB 이하이어야 합니다.' }));
            return;
          }
          const rawName = String(body.name || 'image').replace(/\.[^.]+$/, '');
          const slug =
            rawName
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-+|-+$/g, '')
              .slice(0, 36) || 'image';
          fs.mkdirSync(assetsImagesDir, { recursive: true });
          let filename = `${slug}${ext}`;
          if (fs.existsSync(path.join(assetsImagesDir, filename))) {
            filename = `${slug}-${Date.now().toString().slice(-4)}${ext}`;
          }
          fs.writeFileSync(path.join(assetsImagesDir, filename), buf);
          const item = {
            name: filename,
            relPath: `assets/images/${filename}`,
            url: `/assets/images/${encodeURIComponent(filename)}`,
            bytes: buf.length,
          };
          res.writeHead(201, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: true, asset: item, assets: listAssets() }));
          return;
        }
        if (req.method === 'DELETE') {
          let body;
          try {
            body = await readJsonBody(req);
          } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
            return;
          }
          const rawName = String(body.name || '');
          const base = path.basename(rawName);
          if (!base || base !== rawName || rawName.includes('/') || rawName.includes('\\')) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: '유효하지 않은 파일명입니다.' }));
            return;
          }
          const target = path.resolve(assetsImagesDir, base);
          if (!target.startsWith(assetsImagesDir + path.sep) || !fs.existsSync(target)) {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: '에셋 이미지를 찾을 수 없습니다.' }));
            return;
          }
          fs.unlinkSync(target);
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: true, assets: listAssets() }));
          return;
        }
        res.writeHead(405);
        res.end('Method Not Allowed');
        return;
      }

      if (pathname === '/__api/theme' && req.method === 'POST') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: err.message }));
          return;
        }
        const deckJsonPath = path.join(absRoot, 'deck.json');
        if (!fs.existsSync(deckJsonPath)) {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: 'deck.json을 찾을 수 없습니다.' }));
          return;
        }
        const deck = JSON.parse(stripBom(fs.readFileSync(deckJsonPath, 'utf8')));
        const curTheme = deck.theme && typeof deck.theme === 'object' ? deck.theme : {};
        let nextTheme = null;

        if (body.random) {
          const pal = generateHarmoniousPalette();
          nextTheme = buildThemeFromColors(pal, {
            mode: body.mode || 'auto',
            variant: body.variant || 0,
            visualLanguage: 'custom',
          });
        } else if (
          (typeof body.paletteText === 'string' && body.paletteText.trim()) ||
          Array.isArray(body.colors)
        ) {
          const parsed = Array.isArray(body.colors)
            ? body.colors
            : parsePaletteInput(body.paletteText).colors;
          if (!Array.isArray(parsed) || parsed.length === 0) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: '유효한 색상 코드 또는 팔레트 링크를 찾을 수 없습니다.' }));
            return;
          }
          nextTheme = buildThemeFromColors(parsed, {
            mode: body.mode || 'auto',
            variant: body.variant || 0,
            visualLanguage: 'custom',
          });
        } else if (typeof body.visualLanguage === 'string' && BUILTIN_VISUAL_THEMES[body.visualLanguage]) {
          const preset = BUILTIN_VISUAL_THEMES[body.visualLanguage];
          if ((body.mode === 'light' || body.mode === 'dark') && body.mode !== preset.mode) {
            nextTheme = buildThemeFromColors(
              [preset.headerBg, preset.canvasBg, preset.accent, preset.accentBright, preset.ink],
              {
                mode: body.mode,
                variant: body.variant || 0,
                visualLanguage: body.visualLanguage,
              }
            );
          } else {
            nextTheme = { ...preset };
          }
        } else if (body.mode === 'light' || body.mode === 'dark') {
          const basePreset =
            BUILTIN_VISUAL_THEMES[curTheme.visualLanguage] ||
            BUILTIN_VISUAL_THEMES['executive-cool-corporate'];
          const seeds = [
            curTheme.headerBg || basePreset.headerBg,
            curTheme.canvasBg || basePreset.canvasBg,
            curTheme.accent || basePreset.accent,
            curTheme.accentBright || basePreset.accentBright,
            curTheme.ink || basePreset.ink,
          ];
          nextTheme = buildThemeFromColors(seeds, {
            mode: body.mode,
            variant: body.variant || 0,
            visualLanguage: curTheme.visualLanguage || 'custom',
          });
        } else if (body.theme && typeof body.theme === 'object') {
          nextTheme = body.theme;
        } else {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: '적용할 테마 또는 팔레트 정보가 필요합니다.' }));
          return;
        }

        const clean = sanitizeThemePatch(nextTheme);
        if (Object.keys(clean).length === 0) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: '유효한 테마 색상 값이 없습니다.' }));
          return;
        }
        deck.theme = { ...curTheme, ...clean };
        fs.writeFileSync(deckJsonPath, JSON.stringify(deck, null, 2) + '\n', 'utf8');
        dirty = true;
        broadcastReload(['deck.json']);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(JSON.stringify({ ok: true, theme: deck.theme }));
        return;
      }

      if (pathname === '/__api/refs') {
        if (req.method === 'GET') {
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ refs: listRefs() }));
          return;
        }
        if (req.method === 'POST') {
          let body;
          try {
            body = await readJsonBody(req, 12 * 1024 * 1024);
          } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
            return;
          }
          const dataUrl = String(body.dataUrl || '');
          const match = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/);
          if (!match) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'PNG/JPEG/WebP 이미지 데이터만 업로드할 수 있습니다.' }));
            return;
          }
          const mime = match[1];
          const ext = mime === 'image/png' ? '.png' : mime === 'image/webp' ? '.webp' : '.jpg';
          const buf = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
          if (buf.length === 0 || buf.length > 8 * 1024 * 1024) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: '이미지 크기는 8MB 이하이어야 합니다.' }));
            return;
          }
          const rawName = String(body.name || 'ref').replace(/\.[^.]+$/, '');
          const slug = rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || 'ref';
          const filename = `ref-${Date.now()}-${slug}${ext}`;
          fs.mkdirSync(refsDir, { recursive: true });
          fs.writeFileSync(path.join(refsDir, filename), buf);
          const item = {
            name: filename,
            relPath: `.deck/refs/${filename}`,
            url: `/.deck/refs/${encodeURIComponent(filename)}`,
            bytes: buf.length,
          };
          res.writeHead(201, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: true, ref: item, refs: listRefs() }));
          return;
        }
        if (req.method === 'DELETE') {
          let body;
          try {
            body = await readJsonBody(req);
          } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
            return;
          }
          const base = path.basename(String(body.name || ''));
          if (!base || base !== String(body.name || '')) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: '유효하지 않은 파일명입니다.' }));
            return;
          }
          const target = path.resolve(refsDir, base);
          if (!target.startsWith(refsDir + path.sep) || !fs.existsSync(target)) {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: '참고 이미지를 찾을 수 없습니다.' }));
            return;
          }
          fs.unlinkSync(target);
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: true, refs: listRefs() }));
          return;
        }
        res.writeHead(405);
        res.end('Method Not Allowed');
        return;
      }

      if (pathname === '/__api/capture' && req.method === 'POST') {
        let body = {};
        try {
          body = await readJsonBody(req);
        } catch {
          body = {};
        }
        try {
          const slide = typeof body.slide === 'string' && body.slide.trim() ? body.slide.trim() : null;
          const resCap = await captureDeck(absRoot, {
            slide,
            all: !slide,
            allSteps: body.allSteps !== false,
          });
          const files = (resCap.results || []).flatMap((r) => (r.screenshots || []).map((s) => toPosix(path.relative(absRoot, s.file))));
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: true, files, totalIssues: resCap.totalIssues || 0, results: resCap.results || [] }));
        } catch (err) {
          const isPw = /playwright/i.test(err.message || '');
          res.writeHead(isPw ? 501 : 500, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(
            JSON.stringify({
              ok: false,
              playwrightMissing: isPw,
              error: err.message || '캡처 실패',
            })
          );
        }
        return;
      }

      if (pathname === '/__api/fonts' && req.method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(JSON.stringify({ presets: listFontPresets() }));
        return;
      }

      if (pathname === '/__api/fonts/install' && req.method === 'POST') {
        const body = await readJsonBody(req);
        try {
          const installed = await installFontPreset(absRoot, String(body.preset || '').trim());
          dirty = true;
          broadcastReload(['deck.json']);
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          res.end(JSON.stringify({ ok: true, ...installed }));
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
        return;
      }

      if (pathname.startsWith('/.deck/refs/')) {
        let decoded;
        try {
          decoded = decodeURIComponent(pathname.slice('/.deck/refs/'.length));
        } catch {
          res.writeHead(400);
          res.end('Bad Request');
          return;
        }
        const resolved = path.resolve(refsDir, path.basename(decoded));
        if (!resolved.startsWith(refsDir + path.sep) || decoded.includes('/') || decoded.includes('\\')) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        const ext = path.extname(resolved).toLowerCase();
        res.writeHead(200, {
          'Content-Type': getMime(ext),
          'Cache-Control': 'no-store',
        });
        fs.createReadStream(resolved).pipe(res);
        return;
      }

      if (pathname.startsWith('/assets/')) {
        let decoded;
        try {
          decoded = decodeURIComponent(pathname.slice('/assets/'.length));
        } catch {
          res.writeHead(400);
          res.end('Bad Request');
          return;
        }
        const resolved = path.resolve(assetsDir, decoded);
        if (!resolved.startsWith(assetsDir + path.sep)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        let stat = null;
        try {
          stat = fs.statSync(resolved);
        } catch {
          stat = null;
        }
        if (!stat || !stat.isFile()) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        const ext = path.extname(resolved).toLowerCase();
        res.writeHead(200, {
          'Content-Type': getMime(ext),
          'Cache-Control': 'no-store',
        });
        fs.createReadStream(resolved).pipe(res);
        return;
      }

      res.writeHead(404);
      res.end('Not Found');
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`Internal Server Error: ${err.message}`);
    }
  });

  const maxAttempts = port === 0 ? 1 : 20;
  let boundPort = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const tryPort = port === 0 ? 0 : port + attempt;
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(tryPort, '127.0.0.1', () => {
          server.removeListener('error', reject);
          resolve();
        });
      });
      boundPort = server.address().port;
      break;
    } catch (err) {
      if (err.code === 'EADDRINUSE' && attempt < maxAttempts - 1) continue;
      throw err;
    }
  }

  return {
    port: boundPort,
    async close() {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (pollInterval) clearInterval(pollInterval);
      clearInterval(keepaliveInterval);
      for (const w of watchers) {
        try {
          w.close();
        } catch {
          // ignore
        }
      }
      for (const client of sseClients) {
        try {
          client.end();
        } catch {
          // ignore
        }
      }
      sseClients.clear();
      await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}
