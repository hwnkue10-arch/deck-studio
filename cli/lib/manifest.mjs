import fs from 'node:fs';
import path from 'node:path';
import { makeDiag } from './diagnostics.mjs';
import { stripBom, toPosix } from './util.mjs';

export const DEFAULT_FONT_STACK =
  '"Pretendard", "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

const VALID_TRANSITIONS = new Set(['fade', 'slide', 'lift', 'zoom', 'wipe', 'blur', 'none']);
export const VALID_HEADER_STYLES = new Set(['band', 'minimal', 'floating', 'canvas']);

const DEFAULT_CONFIG = {
  title: 'Untitled Deck',
  lang: 'ko',
  transition: 'fade',
  viewport: { width: 1920, height: 1080 },
  theme: {
    visualLanguage: 'executive-cool-corporate',
    stageBg: '#0B1222',
    canvasBg: '#EDF1F6',
    surface: '#FFFFFF',
    ink: '#0F1B33',
    muted: '#4B5B76',
    line: '#C3CEDC',
    accent: '#1D4FBF',
    accentBright: '#38BDF8',
    headerBg: '#0B1D4A',
    headerInk: '#F8FAFC',
    ok: '#15803D',
    warn: '#D99A06',
    hot: '#E8590C',
    bad: '#D62828',
    font: DEFAULT_FONT_STACK,
    disp: 'var(--font)',
    mono: '"JetBrains Mono", "D2Coding", Consolas, monospace',
  },
  fonts: [],
  chrome: {
    header: true,
    headerStyle: 'band',
    footer: true,
    footerLeft: '',
    logo: null,
    pageNumber: '{no} / {total}',
  },
  artDirection: null,
  presenter: {
    timerMinutes: 20,
  },
  plugins: [],
  slides: [],
  build: {
    inlineAssets: true,
    externalAssets: false,
    warnAssetBytes: 1572864,
    warnTotalBytes: 15728640,
    output: 'dist/deck.html',
  },
};

const SLIDE_ID_RE = /^[a-z][a-z0-9-]*$/;

/**
 * Load and validate deck.json from `root`.
 */
export function loadManifest(root) {
  const errors = [];
  const manifestPath = path.join(root, 'deck.json');

  if (!fs.existsSync(manifestPath)) {
    errors.push(makeDiag('E11_INVALID_MANIFEST', 'error', 'deck.json', 1, 1, 'deck.json 파일을 찾을 수 없습니다.'));
    return { config: null, errors, fatal: true };
  }

  let raw;
  try {
    const text = stripBom(fs.readFileSync(manifestPath, 'utf8'));
    raw = JSON.parse(text);
  } catch (err) {
    errors.push(
      makeDiag(
        'E11_INVALID_MANIFEST',
        'error',
        'deck.json',
        1,
        1,
        `deck.json JSON 파싱 오류: ${err.message}`
      )
    );
    return { config: null, errors, fatal: true };
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    errors.push(makeDiag('E11_INVALID_MANIFEST', 'error', 'deck.json', 1, 1, 'deck.json 루트는 JSON 객체여야 합니다.'));
    return { config: null, errors, fatal: true };
  }

  if (!Array.isArray(raw.slides)) {
    errors.push(makeDiag('E11_INVALID_MANIFEST', 'error', 'deck.json', 1, 1, 'deck.json의 slides는 배열이어야 합니다.'));
    return { config: null, errors, fatal: true };
  }

  const userTheme = raw.theme && typeof raw.theme === 'object' ? { ...raw.theme } : {};
  const mergedChrome = { ...DEFAULT_CONFIG.chrome, ...(raw.chrome || {}) };
  mergedChrome.headerStyle =
    typeof mergedChrome.headerStyle === 'string' && VALID_HEADER_STYLES.has(mergedChrome.headerStyle)
      ? mergedChrome.headerStyle
      : 'band';
  let artDirection = null;
  if (typeof raw.artDirection === 'string' && raw.artDirection.trim()) {
    artDirection = raw.artDirection.trim();
  } else if (raw.artDirection && typeof raw.artDirection === 'object' && !Array.isArray(raw.artDirection)) {
    const clean = {};
    for (const key of ['persona', 'visualMetaphor', 'motionTempo', 'avoid']) {
      if (typeof raw.artDirection[key] === 'string' && raw.artDirection[key].trim()) {
        clean[key] = raw.artDirection[key].trim();
      }
    }
    if (Object.keys(clean).length > 0) artDirection = clean;
  }
  const config = {
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : DEFAULT_CONFIG.title,
    lang: typeof raw.lang === 'string' && raw.lang.trim() ? raw.lang : DEFAULT_CONFIG.lang,
    transition:
      typeof raw.transition === 'string' && VALID_TRANSITIONS.has(raw.transition)
        ? raw.transition
        : DEFAULT_CONFIG.transition,
    viewport: { ...DEFAULT_CONFIG.viewport, ...(raw.viewport || {}) },
    theme: { ...DEFAULT_CONFIG.theme, ...userTheme },
    userTheme,
    fonts: Array.isArray(raw.fonts) ? raw.fonts : [],
    chrome: mergedChrome,
    artDirection,
    presenter: { ...DEFAULT_CONFIG.presenter, ...(raw.presenter || {}) },
    plugins: Array.isArray(raw.plugins) ? raw.plugins : [],
    slides: [],
    build: { ...DEFAULT_CONFIG.build, ...(raw.build || {}) },
  };

  const seenIds = new Set();
  const slidesRoot = path.resolve(root, 'slides');

  for (let i = 0; i < raw.slides.length; i++) {
    const entry = raw.slides[i];
    if (!entry || typeof entry !== 'object') {
      errors.push(makeDiag('E11_INVALID_MANIFEST', 'error', 'deck.json', 1, 1, `slides[${i}] 항목이 객체가 아닙니다.`));
      continue;
    }
    if (entry.hidden === true) continue;

    const id = String(entry.id ?? '').trim();
    const fileRel = toPosix(String(entry.file ?? '').trim());
    let slideError = null;

    if (!SLIDE_ID_RE.test(id)) {
      slideError = makeDiag(
        'E11_INVALID_MANIFEST',
        'error',
        'deck.json',
        1,
        1,
        `slides[${i}].id("${id}")는 ^[a-z][a-z0-9-]*$ 형식이어야 합니다.`
      );
    } else if (seenIds.has(id)) {
      slideError = makeDiag(
        'E11_INVALID_MANIFEST',
        'error',
        'deck.json',
        1,
        1,
        `slides[${i}].id("${id}")가 중복되었습니다.`
      );
    }
    seenIds.add(id);

    const segments = fileRel.split('/');
    const absFile = path.resolve(root, fileRel);
    if (
      !fileRel.startsWith('slides/') ||
      segments.includes('..') ||
      !absFile.startsWith(slidesRoot + path.sep)
    ) {
      slideError =
        slideError ||
        makeDiag(
          'E11_INVALID_MANIFEST',
          'error',
          'deck.json',
          1,
          1,
          `slides[${i}].file("${fileRel}")는 반드시 slides/ 하위 경로여야 합니다.`
        );
    } else if (!fs.existsSync(absFile) || !fs.statSync(absFile).isFile()) {
      slideError =
        slideError ||
        makeDiag(
          'E11_INVALID_MANIFEST',
          'error',
          'deck.json',
          1,
          1,
          `슬라이드 파일을 찾을 수 없습니다: ${fileRel}`
        );
    }

    if (slideError) {
      errors.push(slideError);
    }

    config.slides.push({
      id: id || `invalid-${i}`,
      file: fileRel,
      absFile,
      chapter: typeof entry.chapter === 'string' ? entry.chapter : '',
      title: typeof entry.title === 'string' ? entry.title : id,
      transition:
        typeof entry.transition === 'string' && VALID_TRANSITIONS.has(entry.transition) ? entry.transition : '',
      manifestError: slideError,
    });
  }

  return { config, errors, fatal: false };
}
