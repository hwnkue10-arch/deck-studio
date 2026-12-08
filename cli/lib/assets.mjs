import fs from 'node:fs';
import path from 'node:path';
import { applyEdits, toPosix } from './util.mjs';
import { iterateTags, parseAttrs } from './html-scanner.mjs';

const MIME_MAP = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

export function getMime(ext) {
  return MIME_MAP[ext.toLowerCase()] || 'application/octet-stream';
}

/**
 * Resolve a URL/path referenced from HTML, CSS, or deck.json.
 */
export function resolvePath(root, rawUrl) {
  const url = String(rawUrl ?? '').trim();
  if (!url || url.startsWith('data:') || url.startsWith('#') || url.startsWith('var(')) {
    return { kind: 'skip' };
  }
  if (/^(?:https?:)?\/\//i.test(url)) {
    return {
      kind: 'remote',
      url,
      code: 'W09_REMOTE_ASSET',
      message: `외부 URL 에셋("${url}")은 오프라인 배포 시 깨질 수 있습니다.`,
    };
  }

  const posixUrl = toPosix(url).split(/[?#]/)[0];
  let rel = posixUrl;
  if (rel.startsWith('/assets/')) {
    rel = rel.slice(1);
  }
  if (!rel.startsWith('assets/')) {
    return {
      kind: 'error',
      code: 'E10_BAD_ASSET_PATH',
      message: `에셋 경로("${url}")는 반드시 assets/ 또는 /assets/로 시작해야 합니다.`,
    };
  }

  const segments = rel.split('/');
  if (segments.includes('..') || segments.some((s) => s === '')) {
    return {
      kind: 'error',
      code: 'E10_BAD_ASSET_PATH',
      message: `잘못된 에셋 경로("${url}")입니다.`,
    };
  }

  const assetsRoot = path.resolve(root, 'assets');
  const absPath = path.resolve(root, rel);
  if (!absPath.startsWith(assetsRoot + path.sep)) {
    return {
      kind: 'error',
      code: 'E10_BAD_ASSET_PATH',
      message: `에셋 경로("${url}")가 assets/ 디렉터리를 벗어납니다.`,
    };
  }

  let stat = null;
  try {
    stat = fs.statSync(absPath);
  } catch {
    stat = null;
  }
  if (!stat || !stat.isFile()) {
    return {
      kind: 'error',
      code: 'E01_MISSING_ASSET',
      message: `에셋 파일을 찾을 수 없습니다: ${rel}`,
    };
  }

  const ext = path.extname(absPath).toLowerCase();
  return {
    kind: 'local',
    rel,
    absPath,
    ext,
    mime: getMime(ext),
  };
}

/**
 * Registry caching asset bytes and managing inline/external deduplication.
 */
export class AssetRegistry {
  constructor(root, mode, external = false) {
    this.root = root;
    this.mode = mode;
    this.external = external;
    this.entries = new Map(); // rel -> entry
    this.counter = 0;
  }

  ref(resolved) {
    let entry = this.entries.get(resolved.rel);
    if (!entry) {
      const buf = fs.readFileSync(resolved.absPath);
      const key = `a${this.counter++}`;
      const isVideo = resolved.mime.startsWith('video/');
      const isExternal = this.external || (this.mode === 'build' && isVideo);
      const dataUri =
        this.mode === 'build' && !isExternal
          ? `data:${resolved.mime};base64,${buf.toString('base64')}`
          : null;
      entry = {
        key,
        rel: resolved.rel,
        absPath: resolved.absPath,
        mime: resolved.mime,
        bytes: buf.length,
        refs: 0,
        isVideo,
        isExternal,
        dataUri,
        usedInHtmlMap: false,
        usedInCssVar: false,
      };
      this.entries.set(resolved.rel, entry);
    }
    entry.refs++;
    return entry;
  }

  /**
   * JSON map for <script type="application/json" id="deck-assets">.
   */
  getHtmlAssetMap() {
    const map = {};
    for (const entry of this.entries.values()) {
      if (!entry.isExternal && entry.usedInHtmlMap && entry.dataUri) {
        map[entry.key] = entry.dataUri;
      }
    }
    return map;
  }

  /**
   * CSS :root { --aK: url("data:..."); } for assets ONLY referenced via CSS var (not already in #deck-assets).
   */
  getCssVarsBlock() {
    if (this.mode !== 'build') return '';
    const decls = [];
    for (const entry of this.entries.values()) {
      if (!entry.isExternal && entry.usedInCssVar && !entry.usedInHtmlMap && entry.dataUri) {
        decls.push(`--${entry.key}: url("${entry.dataUri}");`);
      }
    }
    return decls.length ? `:root { ${decls.join(' ')} }` : '';
  }

  get copies() {
    const list = [];
    for (const entry of this.entries.values()) {
      if (this.mode === 'build' && entry.isExternal) {
        list.push({ from: entry.absPath, toRel: entry.rel });
      }
    }
    return list;
  }

  report() {
    const list = [];
    for (const entry of this.entries.values()) {
      list.push({
        rel: entry.rel,
        bytes: entry.bytes,
        refs: entry.refs,
        mode: entry.isExternal ? 'external' : 'inline',
      });
    }
    return list;
  }
}

function devUrlForRel(rel) {
  return '/' + rel; // rel already starts with 'assets/'
}

/**
 * Rewrite url(...) inside CSS text.
 */
export function rewriteCssAssets(css, { root, registry, baseOffset = 0, warnAssetBytes = 1572864 }) {
  const errors = [];
  const warnings = [];
  const edits = [];

  const re = /url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi;
  let m;
  while ((m = re.exec(css)) !== null) {
    const rawUrl = m[2].trim();
    const res = resolvePath(root, rawUrl);
    if (res.kind === 'skip') continue;
    if (res.kind === 'remote') {
      warnings.push({ code: res.code, offset: baseOffset + m.index, message: res.message });
      continue;
    }
    if (res.kind === 'error') {
      errors.push({ code: res.code, offset: baseOffset + m.index, message: res.message });
      continue;
    }

    const entry = registry.ref(res);
    if (entry.bytes > warnAssetBytes && entry.refs === 1) {
      warnings.push({
        code: 'W03_ASSET_HEAVY',
        offset: baseOffset + m.index,
        message: `에셋 용량이 큽니다(${(entry.bytes / 1048576).toFixed(2)}MB): ${entry.rel}`,
      });
    }

    let replacement;
    if (registry.mode === 'dev') {
      replacement = `url("${devUrlForRel(entry.rel)}")`;
    } else if (entry.isExternal) {
      replacement = `url("${entry.rel}")`;
    } else {
      entry.usedInCssVar = true;
      replacement = `var(--${entry.key})`;
    }

    edits.push({
      start: m.index,
      end: m.index + m[0].length,
      text: replacement,
    });
  }

  return {
    css: applyEdits(css, edits),
    errors,
    warnings,
  };
}

/**
 * Rewrite HTML asset attributes and inline style url(...) inside slide section inner HTML.
 */
export function rewriteHtmlAssets(html, { root, registry, baseOffset = 0, warnAssetBytes = 1572864 }) {
  const errors = [];
  const warnings = [];
  const edits = [];

  for (const tag of iterateTags(html)) {
    if (tag.isEnd) continue;
    const attrs = parseAttrs(html, tag.attrsStart, tag.attrsEnd);

    for (const attr of attrs) {
      if (attr.name === 'srcset') {
        warnings.push({
          code: 'W09_REMOTE_ASSET',
          offset: baseOffset + attr.start,
          message: 'srcset 속성은 오프라인 번들에서 인라인 대상이 아닙니다.',
        });
        continue;
      }

      if (attr.valueStart === -1) continue;

      if (attr.name === 'style') {
        const res = rewriteCssAssets(attr.value, {
          root,
          registry,
          baseOffset: baseOffset + attr.valueStart,
          warnAssetBytes,
        });
        errors.push(...res.errors);
        warnings.push(...res.warnings);
        if (res.css !== attr.value) {
          // If inline style has url(), build inline puts data URI directly rather than var(--aK) if preferred,
          // or var(--aK) also works in inline style! Wait: plan says "poster와 style 속성의 url은 data URI를 직접 넣는다."
          let directVal = attr.value;
          const styleEdits = [];
          const re = /url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi;
          let mm;
          while ((mm = re.exec(attr.value)) !== null) {
            const rr = resolvePath(root, mm[2].trim());
            if (rr.kind === 'local') {
              const e = registry.entries.get(rr.rel);
              if (e) {
                const txt =
                  registry.mode === 'dev'
                    ? `url("${devUrlForRel(e.rel)}")`
                    : e.isExternal
                    ? `url("${e.rel}")`
                    : `url("${e.dataUri}")`;
                styleEdits.push({ start: mm.index, end: mm.index + mm[0].length, text: txt });
              }
            }
          }
          directVal = applyEdits(directVal, styleEdits);
          if (directVal !== attr.value) {
            edits.push({ start: attr.valueStart, end: attr.valueEnd, text: directVal });
          }
        }
        continue;
      }

      const isImgSrc = tag.name === 'img' && attr.name === 'src';
      const isSvgImageHref =
        tag.name === 'image' && (attr.name === 'href' || attr.name === 'xlink:href');
      const isVideoSrc = tag.name === 'video' && attr.name === 'src';
      const isVideoPoster = tag.name === 'video' && attr.name === 'poster';
      const isSourceSrc = tag.name === 'source' && attr.name === 'src';

      if (!(isImgSrc || isSvgImageHref || isVideoSrc || isVideoPoster || isSourceSrc)) {
        continue;
      }

      const resolved = resolvePath(root, attr.value);
      if (resolved.kind === 'skip') continue;
      if (resolved.kind === 'remote') {
        warnings.push({
          code: resolved.code,
          offset: baseOffset + attr.valueStart,
          message: resolved.message,
        });
        continue;
      }
      if (resolved.kind === 'error') {
        errors.push({
          code: resolved.code,
          offset: baseOffset + attr.valueStart,
          message: resolved.message,
        });
        continue;
      }

      const entry = registry.ref(resolved);
      if (entry.bytes > warnAssetBytes && entry.refs === 1) {
        warnings.push({
          code: 'W03_ASSET_HEAVY',
          offset: baseOffset + attr.valueStart,
          message: `에셋 용량이 큽니다(${(entry.bytes / 1048576).toFixed(2)}MB): ${entry.rel}`,
        });
      }
      if (registry.mode === 'build' && entry.isVideo && entry.refs === 1) {
        warnings.push({
          code: 'W08_EXTERNAL_VIDEO',
          offset: baseOffset + attr.valueStart,
          message: `영상 에셋은 인라인하지 않고 dist/${entry.rel}로 외부 복사됩니다: ${entry.rel}`,
        });
      }

      if (registry.mode === 'dev') {
        edits.push({
          start: attr.valueStart,
          end: attr.valueEnd,
          text: devUrlForRel(entry.rel),
        });
      } else if (entry.isExternal) {
        edits.push({
          start: attr.valueStart,
          end: attr.valueEnd,
          text: entry.rel,
        });
      } else if (isImgSrc || isSvgImageHref) {
        entry.usedInHtmlMap = true;
        edits.push({
          start: attr.start,
          end: attr.end,
          text: `data-asset="${entry.key}"`,
        });
      } else {
        // poster
        edits.push({
          start: attr.valueStart,
          end: attr.valueEnd,
          text: entry.dataUri,
        });
      }
    }
  }

  return {
    html: applyEdits(html, edits),
    errors,
    warnings,
  };
}
