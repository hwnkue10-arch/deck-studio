import fs from 'node:fs';
import path from 'node:path';
import { compileDeck } from './compiler.mjs';
import { startServer } from './server.mjs';
import { loadManifest } from './lib/manifest.mjs';
import { toPosix } from './lib/util.mjs';

function auditInPage({ step, fontFamilies }) {
  const sec = document.querySelector('#stage > section.active');
  const stage = document.getElementById('stage');
  const overflowElements = [];
  const clippedTextElements = [];
  const brokenImages = [];
  const missingFonts = [];

  if (sec && stage) {
    const sr = stage.getBoundingClientRect();
    const k = sr.width / 1920 || 1;
    const isBleed = sec.getAttribute('data-layout') === 'bleed';

    const hasDirectText = (el) => {
      for (const n of el.childNodes) {
        if (n.nodeType === 3 && n.nodeValue.trim()) return true;
      }
      return false;
    };

    const describeEl = (el) => {
      const tag = el.tagName.toLowerCase();
      const cls =
        typeof el.className === 'string' && el.className.trim()
          ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.')
          : '';
      const id = el.id ? '#' + el.id : '';
      return `${tag}${id}${cls}`;
    };

    for (const el of sec.querySelectorAll('*')) {
      if (el.closest('svg')) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.opacity === '0') continue;

      const dr = el.getBoundingClientRect();
      const x = (dr.left - sr.left) / k;
      const y = (dr.top - sr.top) / k;
      const w = dr.width / k;
      const h = dr.height / k;
      if (w === 0 && h === 0) continue;

      const skipBoundary =
        el.hasAttribute('data-allow-overflow') ||
        (isBleed && (el.tagName === 'IMG' || el.tagName === 'VIDEO'));

      if (!skipBoundary) {
        const edges = [];
        if (x < -1) edges.push(`left:${Math.round(x)}`);
        if (y < -1) edges.push(`top:${Math.round(y)}`);
        if (x + w > 1921) edges.push(`right:+${Math.round(x + w - 1920)}`);
        if (y + h > 1081) edges.push(`bottom:+${Math.round(y + h - 1080)}`);
        if (edges.length > 0) {
          overflowElements.push({
            step,
            selector: describeEl(el),
            edges,
            rect: { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) },
          });
        }
      }

      if (hasDirectText(el) && cs.overflow !== 'visible') {
        if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) {
          clippedTextElements.push({
            step,
            selector: describeEl(el),
            text: (el.textContent || '').trim().slice(0, 60),
            scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight,
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
          });
        }
      }

      if (el.tagName === 'IMG') {
        if (!el.complete || el.naturalWidth === 0) {
          brokenImages.push({
            step,
            src: el.getAttribute('src') || el.getAttribute('data-asset') || '',
            alt: el.getAttribute('alt') || '',
          });
        }
      }
    }
  }

  if (document.fonts && typeof document.fonts.check === 'function') {
    for (const fam of fontFamilies || []) {
      try {
        if (!document.fonts.check(`16px "${fam}"`)) {
          missingFonts.push({ step, family: fam });
        }
      } catch {
        missingFonts.push({ step, family: fam });
      }
    }
  }

  return { overflowElements, clippedTextElements, brokenImages, missingFonts };
}

async function detectRunningServer(absRoot, port) {
  const url = `http://127.0.0.1:${port}/__api/status`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(500) });
    if (!res.ok) return null;
    const json = await res.json();
    if (json && toPosix(json.root) === toPosix(absRoot)) {
      return `http://127.0.0.1:${port}`;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Capture slide screenshots and run DOM audits using optional Playwright.
 */
export async function captureDeck(
  root,
  {
    slide = null,
    all = false,
    allSteps = false,
    offline = false,
    port = 3000,
    playwrightModule = null,
  } = {}
) {
  let pw = playwrightModule;
  if (!pw) {
    try {
      pw = await import('playwright');
    } catch {
      const err = new Error(
        'Playwright가 설치되어 있지 않습니다. 다음 명령으로 설치한 뒤 다시 실행하세요:\n' +
          '  npm i -D playwright && npx playwright install chromium'
      );
      err.exitCode = 2;
      throw err;
    }
  }

  const chromium = pw.chromium || (pw.default && pw.default.chromium);
  if (!chromium || typeof chromium.launch !== 'function') {
    const err = new Error('Playwright chromium 런처를 찾을 수 없습니다.');
    err.exitCode = 2;
    throw err;
  }

  const absRoot = path.resolve(root);
  const manifest = loadManifest(absRoot);
  if (manifest.fatal) {
    const err = new Error(manifest.errors.map((e) => e.message).join('\n'));
    err.exitCode = 1;
    throw err;
  }

  const compiled = await compileDeck(absRoot, { mode: 'dev' });
  if (compiled.fatal) {
    const err = new Error('덱 컴파일에 실패해 캡처를 진행할 수 없습니다.');
    err.exitCode = 1;
    throw err;
  }

  let targetSlides = compiled.slides;
  if (slide && !all) {
    targetSlides = compiled.slides.filter((s) => s.id === slide);
    if (targetSlides.length === 0) {
      const err = new Error(`슬라이드 ID를 찾을 수 없습니다: ${slide}`);
      err.exitCode = 1;
      throw err;
    }
  }

  const fontFamilies = Array.from(
    new Set((manifest.config.fonts || []).map((f) => f.family).filter(Boolean))
  );

  let srv = null;
  let baseUrl = await detectRunningServer(absRoot, port);
  if (!baseUrl) {
    srv = await startServer({ root: absRoot, port: 0 });
    baseUrl = `http://127.0.0.1:${srv.port}`;
  }

  const outDir = path.join(absRoot, '.deck-cache', 'captures');
  fs.mkdirSync(outDir, { recursive: true });

  let browser = null;
  const results = [];
  let totalIssues = 0;

  try {
    browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });

    if (offline) {
      await context.route('**/*', (route) => {
        const u = route.request().url();
        if (
          u.startsWith('http://127.0.0.1') ||
          u.startsWith('http://localhost') ||
          u.startsWith('data:') ||
          u.startsWith('about:') ||
          u.startsWith('blob:')
        ) {
          return route.continue();
        }
        return route.abort();
      });
    }

    for (const s of targetSlides) {
      const maxSteps = Math.max(0, Number(s.steps || 0));
      const stepsToRun = allSteps
        ? Array.from({ length: maxSteps + 1 }, (_, k) => k)
        : [maxSteps];

      const screenshots = [];
      const consoleErrors = [];
      const overflowElements = [];
      const clippedTextElements = [];
      const brokenImages = [];
      const missingFonts = [];

      for (const k of stepsToRun) {
        const page = await context.newPage();
        page.on('console', (msg) => {
          if (msg.type() === 'error') {
            consoleErrors.push({ step: k, text: msg.text() });
          }
        });
        page.on('pageerror', (err) => {
          consoleErrors.push({ step: k, text: err.message || String(err) });
        });

        const url = `${baseUrl}/?still&step=${allSteps ? k : 'final'}#${s.id}`;
        await page.goto(url, { waitUntil: 'networkidle' });
        await page.waitForSelector('html[data-deck-ready="1"]', { timeout: 10000 });

        const pngFile = `${s.id}-step${k}.png`;
        const pngAbs = path.join(outDir, pngFile);
        await page.screenshot({ path: pngAbs });
        screenshots.push(toPosix(path.relative(absRoot, pngAbs)));

        const audit = await page.evaluate(auditInPage, { step: k, fontFamilies });
        overflowElements.push(...(audit.overflowElements || []));
        clippedTextElements.push(...(audit.clippedTextElements || []));
        brokenImages.push(...(audit.brokenImages || []));
        missingFonts.push(...(audit.missingFonts || []));

        await page.close();
      }

      const issueCount =
        consoleErrors.length +
        overflowElements.length +
        clippedTextElements.length +
        brokenImages.length +
        missingFonts.length;
      totalIssues += issueCount;

      const auditObj = {
        slideId: s.id,
        file: s.file,
        capturedAt: new Date().toISOString(),
        steps: stepsToRun,
        screenshots,
        consoleErrors,
        overflowElements,
        clippedTextElements,
        brokenImages,
        missingFonts,
        issueCount,
      };

      const auditAbs = path.join(outDir, `${s.id}-audit.json`);
      fs.writeFileSync(auditAbs, JSON.stringify(auditObj, null, 2) + '\n', 'utf8');
      results.push({
        ...auditObj,
        auditFile: toPosix(path.relative(absRoot, auditAbs)),
      });
    }
  } finally {
    if (browser) {
      try {
        await browser.close();
      } catch {
        // ignore
      }
    }
    if (srv) {
      await srv.close();
    }
  }

  return {
    outDir: toPosix(path.relative(absRoot, outDir)),
    results,
    totalIssues,
  };
}
