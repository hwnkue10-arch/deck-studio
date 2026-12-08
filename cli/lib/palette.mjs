/**
 * Zero-dependency palette & slide theme adapter.
 * Shared by Node CLI/Studio server and Studio Hub browser UI (/__hub/palette.mjs).
 */

export const BUILTIN_VISUAL_THEMES = {
  'executive-cool-corporate': {
    visualLanguage: 'executive-cool-corporate',
    mode: 'light',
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
  },
  'swiss-editorial': {
    visualLanguage: 'swiss-editorial',
    mode: 'light',
    stageBg: '#111111',
    canvasBg: '#F8F7F4',
    surface: '#FFFFFF',
    ink: '#141414',
    muted: '#5C5C5C',
    line: '#D4D2CC',
    accent: '#D92B2B',
    accentBright: '#F05252',
    headerBg: '#141414',
    headerInk: '#F8F7F4',
  },
  'technical-blueprint': {
    visualLanguage: 'technical-blueprint',
    mode: 'dark',
    stageBg: '#050B14',
    canvasBg: '#0D1726',
    surface: '#132238',
    ink: '#E2E8F0',
    muted: '#94A3B8',
    line: '#1E3A5F',
    accent: '#0EA5E9',
    accentBright: '#38BDF8',
    headerBg: '#09121F',
    headerInk: '#E0F2FE',
  },
  'warm-consulting': {
    visualLanguage: 'warm-consulting',
    mode: 'light',
    stageBg: '#1F1D1B',
    canvasBg: '#F7F4EE',
    surface: '#FFFFFF',
    ink: '#23201D',
    muted: '#666057',
    line: '#DCD5C9',
    accent: '#7C1D2E',
    accentBright: '#B45309',
    headerBg: '#2B2520',
    headerInk: '#FAF8F5',
  },
  'product-keynote': {
    visualLanguage: 'product-keynote',
    mode: 'dark',
    stageBg: '#000000',
    canvasBg: '#090D16',
    surface: '#131B2E',
    ink: '#F8FAFC',
    muted: '#94A3B8',
    line: '#232C3D',
    accent: '#3B82F6',
    accentBright: '#60A5FA',
    headerBg: '#0F172A',
    headerInk: '#F8FAFC',
  },
  'data-first-minimal': {
    visualLanguage: 'data-first-minimal',
    mode: 'light',
    stageBg: '#18181B',
    canvasBg: '#FFFFFF',
    surface: '#F4F4F5',
    ink: '#18181B',
    muted: '#71717A',
    line: '#E4E4E7',
    accent: '#2563EB',
    accentBright: '#0284C7',
    headerBg: '#18181B',
    headerInk: '#FAFAFA',
  },
  'industrial-hmi': {
    visualLanguage: 'industrial-hmi',
    mode: 'dark',
    stageBg: '#080C10',
    canvasBg: '#111821',
    surface: '#192433',
    ink: '#E5ECF4',
    muted: '#8FA1B8',
    line: '#263547',
    accent: '#0284C7',
    accentBright: '#38BDF8',
    headerBg: '#0B1017',
    headerInk: '#F1F5F9',
  },
};

const HEX_COLOR_KEYS = [
  'stageBg',
  'canvasBg',
  'surface',
  'ink',
  'muted',
  'line',
  'accent',
  'accentBright',
  'headerBg',
  'headerInk',
];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function normalizeHex(str) {
  if (typeof str !== 'string') return null;
  let s = str.trim();
  if (s.startsWith('#')) s = s.slice(1);
  if (/^[0-9a-fA-F]{3}$/.test(s)) {
    s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  } else if (!/^[0-9a-fA-F]{6}$/.test(s)) {
    return null;
  }
  return '#' + s.toUpperCase();
}

export function hexToRgb(hex) {
  const norm = normalizeHex(hex);
  if (!norm) return { r: 0, g: 0, b: 0 };
  const n = parseInt(norm.slice(1), 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

export function rgbToHex(r, g, b) {
  const toHex = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToHsl(r, g, b) {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

export function hslToRgb(h, s, l) {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  if (sn === 0) {
    const gray = Math.round(ln * 255);
    return { r: gray, g: gray, b: gray };
  }
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hue2rgb = (t) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  const hFrac = hn / 360;
  return {
    r: Math.round(hue2rgb(hFrac + 1 / 3) * 255),
    g: Math.round(hue2rgb(hFrac) * 255),
    b: Math.round(hue2rgb(hFrac - 1 / 3) * 255),
  };
}

function hslToHex(h, s, l) {
  const { r, g, b } = hslToRgb(h, s, l);
  return rgbToHex(r, g, b);
}

export function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const chan = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
}

export function contrastRatio(hex1, hex2) {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function mixHex(hex1, hex2, t) {
  const a = hexToRgb(hex1);
  const b = hexToRgb(hex2);
  const ratio = clamp(t, 0, 1);
  return rgbToHex(
    a.r + (b.r - a.r) * ratio,
    a.g + (b.g - a.g) * ratio,
    a.b + (b.b - a.b) * ratio
  );
}

export function ensureContrast(fgHex, bgHex, minRatio = 4.5) {
  const fg = normalizeHex(fgHex) || '#0F172A';
  const bg = normalizeHex(bgHex) || '#FFFFFF';
  if (contrastRatio(fg, bg) >= minRatio) return fg;

  const { r, g, b } = hexToRgb(fg);
  const { h, s, l } = rgbToHsl(r, g, b);
  const bgLum = relativeLuminance(bg);
  // Threshold ~0.1791 guarantees higher theoretical max contrast in the chosen direction
  const goDarker = bgLum > 0.17912878;

  for (let step = 2; step <= 100; step += 2) {
    const nextL = goDarker ? clamp(l - step, 0, 100) : clamp(l + step, 0, 100);
    const candidate = hslToHex(h, s, nextL);
    if (contrastRatio(candidate, bg) >= minRatio) {
      return candidate;
    }
    if ((goDarker && nextL === 0) || (!goDarker && nextL === 100)) {
      break;
    }
  }

  // Try opposite direction if primary direction could not satisfy minRatio
  for (let step = 2; step <= 100; step += 2) {
    const nextL = goDarker ? clamp(l + step, 0, 100) : clamp(l - step, 0, 100);
    const candidate = hslToHex(h, s, nextL);
    if (contrastRatio(candidate, bg) >= minRatio) {
      return candidate;
    }
    if ((goDarker && nextL === 100) || (!goDarker && nextL === 0)) {
      break;
    }
  }

  const fallbacks = ['#0F172A', '#F8FAFC', '#000000', '#FFFFFF'];
  let best = fallbacks[0];
  let bestRatio = 0;
  for (const fb of fallbacks) {
    const ratio = contrastRatio(fb, bg);
    if (ratio >= minRatio) return fb;
    if (ratio > bestRatio) {
      bestRatio = ratio;
      best = fb;
    }
  }
  return best;
}

function dedupeColors(list, limit = 8) {
  const out = [];
  const seen = new Set();
  for (const c of list) {
    const norm = normalizeHex(c);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
    if (out.length >= limit) break;
  }
  return out;
}

export function parsePaletteInput(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { colors: [], source: 'hex' };
  }
  const input = text.trim();

  // 1. Coolors URL: e.g. https://coolors.co/palette/264653-2a9d8f-e9c46a-f4a261-e76f51
  const coolorsMatch = input.match(/coolors\.co\/(?:palette\/)?([0-9a-fA-F]{6}(?:-[0-9a-fA-F]{6})+)/i);
  if (coolorsMatch) {
    const colors = dedupeColors(coolorsMatch[1].split('-'));
    return { colors, source: 'coolors' };
  }

  // 2. Color Hunt URL: e.g. https://colorhunt.co/palette/222831393e4600adb5eeeeee
  const colorHuntMatch = input.match(/colorhunt\.co\/palette\/([0-9a-fA-F]{12,48})/i);
  if (colorHuntMatch) {
    const hexBlob = colorHuntMatch[1];
    const chunks = [];
    for (let i = 0; i + 6 <= hexBlob.length; i += 6) {
      chunks.push(hexBlob.slice(i, i + 6));
    }
    return { colors: dedupeColors(chunks), source: 'colorhunt' };
  }

  // 3. Generic CSS / HEX / RGB / bare 6-hex text
  const found = [];
  const tokenRe = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)|(?<![0-9a-fA-F])[0-9a-fA-F]{6}(?![0-9a-fA-F])/g;
  let m;
  while ((m = tokenRe.exec(input)) !== null) {
    if (m[1] !== undefined) {
      found.push(rgbToHex(Number(m[1]), Number(m[2]), Number(m[3])));
    } else {
      const norm = normalizeHex(m[0]);
      if (norm) found.push(norm);
    }
  }

  return { colors: dedupeColors(found), source: 'hex' };
}

export function generateHarmoniousPalette(rng = Math.random) {
  const rand = typeof rng === 'function' ? rng : Math.random;
  const baseHue = Math.floor(rand() * 360);
  const modes = [
    'analogous',
    'complementary',
    'split-complementary',
    'triadic',
    'monochrome-accent',
    'warm-editorial',
  ];
  const mode = modes[Math.floor(rand() * modes.length) % modes.length];

  let h1 = baseHue;
  let h2 = (baseHue + 35) % 360;
  let s1 = 68 + Math.floor(rand() * 20);
  let s2 = 62 + Math.floor(rand() * 24);
  let l1 = 44 + Math.floor(rand() * 14);
  let l2 = 54 + Math.floor(rand() * 16);

  if (mode === 'complementary') {
    h2 = (baseHue + 180) % 360;
  } else if (mode === 'split-complementary') {
    h2 = (baseHue + 150) % 360;
  } else if (mode === 'triadic') {
    h2 = (baseHue + 120) % 360;
  } else if (mode === 'monochrome-accent') {
    h2 = (baseHue + 12) % 360;
    s2 = clamp(s1 - 15, 25, 90);
    l2 = clamp(l1 + 16, 40, 74);
  } else if (mode === 'warm-editorial') {
    h1 = (10 + Math.floor(rand() * 38)) % 360;
    h2 = (h1 + 160 + Math.floor(rand() * 30)) % 360;
    s1 = 58 + Math.floor(rand() * 22);
    s2 = 42 + Math.floor(rand() * 26);
  }

  const darkAnchor = hslToHex(h1, 28 + Math.floor(rand() * 16), 9 + Math.floor(rand() * 6));
  const lightAnchor = hslToHex(h1, 14 + Math.floor(rand() * 16), 94 + Math.floor(rand() * 4));
  const primaryAccent = hslToHex(h1, s1, l1);
  const secondaryAccent = hslToHex(h2, s2, l2);
  const midTone = hslToHex((h1 + 15) % 360, 22 + Math.floor(rand() * 20), 48 + Math.floor(rand() * 12));

  return [darkAnchor, lightAnchor, primaryAccent, secondaryAccent, midTone];
}

export function buildThemeFromColors(
  rawColors,
  { mode = 'auto', variant = 0, visualLanguage = 'custom' } = {}
) {
  let normalized = dedupeColors(Array.isArray(rawColors) ? rawColors : [], 8);
  if (normalized.length === 0) {
    normalized = generateHarmoniousPalette();
  }

  const enriched = normalized.map((hex, index) => {
    const { r, g, b } = hexToRgb(hex);
    const hsl = rgbToHsl(r, g, b);
    const lum = relativeLuminance(hex);
    return { hex, index, ...hsl, lum };
  });

  const sortedByLum = [...enriched].sort((a, b) => a.lum - b.lum);
  const medianLum = sortedByLum[Math.floor(sortedByLum.length / 2)].lum;

  let effectiveMode = mode;
  if (effectiveMode !== 'light' && effectiveMode !== 'dark') {
    const allDim = enriched.every((c) => c.lum < 0.55);
    effectiveMode = allDim && medianLum < 0.25 ? 'dark' : 'light';
  }

  // Chromatic accents sorted by saturation * vibrancy away from extremes
  const bySat = [...enriched].sort((a, b) => {
    const scoreA = a.s * (1 - Math.abs(a.l - 52) / 65);
    const scoreB = b.s * (1 - Math.abs(b.l - 52) / 65);
    return scoreB - scoreA;
  });

  const v = Math.max(0, Math.floor(Number(variant) || 0));
  const accentPool = bySat.length > 0 ? bySat : enriched;
  const primarySeed = accentPool[v % accentPool.length];
  const secondarySeed =
    accentPool.length > 1
      ? accentPool[(v + 1) % accentPool.length]
      : {
          ...primarySeed,
          hex: hslToHex((primarySeed.h + 32) % 360, clamp(primarySeed.s, 45, 92), clamp(primarySeed.l + 12, 35, 76)),
        };

  const darkest = sortedByLum[0];
  const lightest = sortedByLum[sortedByLum.length - 1];
  const headerAccentMode = v % 2 === 1;

  let stageBg;
  let canvasBg;
  let surface;
  let ink;
  let muted;
  let line;
  let accent;
  let accentBright;
  let headerBg;
  let headerInk;

  if (effectiveMode === 'dark') {
    if (darkest.lum <= 0.08) {
      canvasBg = mixHex(darkest.hex, '#090D16', 0.25);
    } else {
      canvasBg = hslToHex(primarySeed.h, clamp(primarySeed.s * 0.35, 10, 28), 10);
    }
    stageBg = mixHex(canvasBg, '#000000', 0.45);
    surface = mixHex(canvasBg, '#FFFFFF', 0.08);
    ink = ensureContrast(
      lightest.lum >= 0.65 ? lightest.hex : '#F1F5F9',
      canvasBg,
      7.0
    );
    muted = ensureContrast(mixHex(ink, canvasBg, 0.35), canvasBg, 4.5);
    line = mixHex(canvasBg, ink, 0.2);

    if (headerAccentMode) {
      headerBg = mixHex(primarySeed.hex, '#090D16', 0.48);
    } else {
      headerBg = mixHex(canvasBg, '#000000', 0.3);
    }
    headerInk = ensureContrast('#F8FAFC', headerBg, 4.5);

    accent = ensureContrast(primarySeed.hex, canvasBg, 3.0);
    const brightCandidate =
      secondarySeed.lum > 0.3 ? secondarySeed.hex : hslToHex(secondarySeed.h, clamp(secondarySeed.s, 55, 95), 68);
    accentBright = ensureContrast(brightCandidate, headerBg, 3.5);
  } else {
    // Light mode
    if (lightest.lum >= 0.72) {
      canvasBg = mixHex(lightest.hex, '#FFFFFF', 0.35);
    } else {
      canvasBg = hslToHex(primarySeed.h, clamp(primarySeed.s * 0.22, 6, 18), 95);
    }
    const canvasLum = relativeLuminance(canvasBg);
    ink = ensureContrast(
      darkest.lum <= 0.14 ? darkest.hex : '#0F172A',
      canvasBg,
      7.0
    );
    surface = canvasLum > 0.96 ? mixHex(canvasBg, ink, 0.04) : '#FFFFFF';
    if (relativeLuminance(surface) === canvasLum) {
      surface = mixHex(canvasBg, ink, 0.05);
    }

    muted = ensureContrast(mixHex(ink, canvasBg, 0.38), canvasBg, 4.5);
    line = mixHex(canvasBg, ink, 0.18);

    if (headerAccentMode) {
      headerBg = primarySeed.lum < 0.38 ? primarySeed.hex : mixHex(primarySeed.hex, ink, 0.45);
    } else {
      headerBg = darkest.lum <= 0.14 ? mixHex(darkest.hex, primarySeed.hex, 0.15) : hslToHex(primarySeed.h, 42, 14);
    }
    stageBg = mixHex(headerBg, '#000000', 0.35);
    headerInk = ensureContrast('#F8FAFC', headerBg, 4.5);

    accent = ensureContrast(primarySeed.hex, canvasBg, 3.0);
    const brightCandidate =
      contrastRatio(secondarySeed.hex, headerBg) >= 3.5
        ? secondarySeed.hex
        : hslToHex(secondarySeed.h, clamp(secondarySeed.s, 58, 95), relativeLuminance(headerBg) < 0.2 ? 68 : 22);
    accentBright = ensureContrast(brightCandidate, headerBg, 3.5);
  }

  return {
    visualLanguage: typeof visualLanguage === 'string' && visualLanguage.trim() ? visualLanguage.trim() : 'custom',
    mode: effectiveMode,
    palette: normalized,
    stageBg,
    canvasBg,
    surface,
    ink,
    muted,
    line,
    accent,
    accentBright,
    headerBg,
    headerInk,
  };
}

function rgbDist(a, b) {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

export function extractColorsFromPixels(rgba, maxColors = 5) {
  if (!rgba || typeof rgba.length !== 'number' || rgba.length < 4) {
    return [];
  }

  const buckets = new Map();
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a < 128) continue;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let entry = buckets.get(key);
    if (!entry) {
      entry = { count: 0, sumR: 0, sumG: 0, sumB: 0 };
      buckets.set(key, entry);
    }
    entry.count += 1;
    entry.sumR += r;
    entry.sumG += g;
    entry.sumB += b;
  }

  if (buckets.size === 0) return [];

  const candidates = [];
  for (const entry of buckets.values()) {
    const r = entry.sumR / entry.count;
    const g = entry.sumG / entry.count;
    const b = entry.sumB / entry.count;
    const hsl = rgbToHsl(r, g, b);
    const satBoost = 1 + (hsl.s / 100) * 1.4;
    candidates.push({
      r,
      g,
      b,
      hex: rgbToHex(r, g, b),
      count: entry.count,
      sat: hsl.s,
      score: entry.count * satBoost,
    });
  }

  const picked = [];
  const byDominance = [...candidates].sort((a, b) => b.count - a.count);
  const byVividScore = [...candidates].sort((a, b) => b.score - a.score);

  // Pick top dominant bucket (background/anchor) first, then blend vivid and frequent buckets
  const interleaved = [];
  if (byDominance.length > 0) interleaved.push(byDominance[0]);
  const maxLen = Math.max(byDominance.length, byVividScore.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < byVividScore.length) interleaved.push(byVividScore[i]);
    if (i < byDominance.length) interleaved.push(byDominance[i]);
  }

  for (const cand of interleaved) {
    if (picked.length >= maxColors) break;
    if (picked.some((p) => rgbDist(p, cand) < 42)) continue;
    picked.push(cand);
  }

  // Relax distance threshold if fewer than maxColors were found and more buckets exist
  if (picked.length < maxColors) {
    for (const cand of byDominance) {
      if (picked.length >= maxColors) break;
      if (picked.some((p) => p.hex === cand.hex || rgbDist(p, cand) < 16)) continue;
      picked.push(cand);
    }
  }

  return picked.map((p) => p.hex);
}

export function sanitizeThemePatch(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const clean = {};

  if (typeof raw.visualLanguage === 'string') {
    const vl = raw.visualLanguage.trim().toLowerCase();
    if (/^[a-z0-9-]{1,48}$/.test(vl)) {
      clean.visualLanguage = vl;
    }
  }

  if (raw.mode === 'light' || raw.mode === 'dark') {
    clean.mode = raw.mode;
  }

  for (const key of HEX_COLOR_KEYS) {
    if (key in raw) {
      const norm = normalizeHex(raw[key]);
      if (norm) {
        clean[key] = norm;
      }
    }
  }

  if (Array.isArray(raw.palette)) {
    const pal = dedupeColors(raw.palette, 8);
    if (pal.length > 0) {
      clean.palette = pal;
    }
  }

  return clean;
}

/**
 * Derive harmonious dark/tinted/soft CSS tokens from any theme so dark hero panels
 * and subtle tints stay aligned when the user switches palettes.
 */
export function deriveExtendedTokens(theme = {}) {
  const baseBg = normalizeHex(theme.headerBg) || normalizeHex(theme.accent) || '#0B1D4A';
  const accentHex = normalizeHex(theme.accent) || '#1D4FBF';
  const canvasHex = normalizeHex(theme.canvasBg) || '#EDF1F6';
  const bgRgb = hexToRgb(baseBg);
  const bgHsl = rgbToHsl(bgRgb.r, bgRgb.g, bgRgb.b);
  const accRgb = hexToRgb(accentHex);
  const accHsl = rgbToHsl(accRgb.r, accRgb.g, accRgb.b);
  const hue = bgHsl.s >= 8 ? bgHsl.h : accHsl.h;
  const darkSat = bgHsl.s < 8 && accHsl.s < 8 ? 6 : clamp(Math.max(bgHsl.s, accHsl.s * 0.65), 14, 42);
  const canvasLum = relativeLuminance(canvasHex);

  return {
    surfaceDark: hslToHex(hue, darkSat, 11),
    surfaceDark2: hslToHex(hue, clamp(darkSat - 2, 4, 38), 17),
    lineDark: hslToHex(hue, clamp(darkSat - 6, 4, 30), 28),
    inkOnDark: '#F8FAFC',
    mutedOnDark: '#CBD5E1',
    surfaceTint: canvasLum > 0.5
      ? hslToHex(accHsl.h, accHsl.s < 8 ? 6 : clamp(accHsl.s * 0.45, 16, 36), 95)
      : hslToHex(hue, clamp(darkSat, 6, 34), 15),
    accentSoft: `rgba(${accRgb.r}, ${accRgb.g}, ${accRgb.b}, 0.14)`,
  };
}
