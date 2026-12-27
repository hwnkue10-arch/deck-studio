import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_FONT_STACK } from './manifest.mjs';
import { stripBom } from './util.mjs';

export const FONT_PRESETS = {
  pretendard: {
    id: 'pretendard',
    label: 'Pretendard (한글 기본 · 모던 산세리프)',
    desc: '가장 깔끔하고 범용적인 한국어/영문 발표용 서체 (400 / 700)',
    family: 'Pretendard',
    files: [
      {
        family: 'Pretendard',
        weight: 400,
        filename: 'Pretendard-Regular.woff2',
        url: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/woff2/Pretendard-Regular.woff2',
      },
      {
        family: 'Pretendard',
        weight: 700,
        filename: 'Pretendard-Bold.woff2',
        url: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/woff2/Pretendard-Bold.woff2',
      },
    ],
  },
  suit: {
    id: 'suit',
    label: 'SUIT (IT · 테크 · 키노트)',
    desc: '단단하고 기하학적인 테크·스타트업 피치용 서체 (400 / 800)',
    family: 'SUIT',
    files: [
      {
        family: 'SUIT',
        weight: 400,
        filename: 'SUIT-Regular.woff2',
        url: 'https://cdn.jsdelivr.net/gh/sun-typeface/SUIT@2/fonts/static/woff2/SUIT-Regular.woff2',
      },
      {
        family: 'SUIT',
        weight: 800,
        filename: 'SUIT-ExtraBold.woff2',
        url: 'https://cdn.jsdelivr.net/gh/sun-typeface/SUIT@2/fonts/static/woff2/SUIT-ExtraBold.woff2',
      },
    ],
  },
  paperlogy: {
    id: 'paperlogy',
    label: 'Paperlogy (대형 제목 · 임팩트)',
    desc: '키노트 헤드라인에 강렬하게 꽂히는 디스플레이 서체 (400 / 700)',
    family: 'Paperlogy',
    files: [
      {
        family: 'Paperlogy',
        weight: 400,
        filename: 'Paperlogy-4Regular.woff2',
        url: 'https://cdn.jsdelivr.net/gh/fonts-archive/Paperlogy@main/Paperlogy-4Regular.woff2',
      },
      {
        family: 'Paperlogy',
        weight: 700,
        filename: 'Paperlogy-7Bold.woff2',
        url: 'https://cdn.jsdelivr.net/gh/fonts-archive/Paperlogy@main/Paperlogy-7Bold.woff2',
      },
    ],
  },
  'pretendard-mono': {
    id: 'pretendard-mono',
    label: 'Pretendard + JetBrains Mono (코드·엔지니어링)',
    desc: '본문은 Pretendard, 수치·코드는 JetBrains Mono로 분리 번들',
    family: 'Pretendard',
    monoFamily: 'JetBrains Mono',
    files: [
      {
        family: 'Pretendard',
        weight: 400,
        filename: 'Pretendard-Regular.woff2',
        url: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/woff2/Pretendard-Regular.woff2',
      },
      {
        family: 'Pretendard',
        weight: 700,
        filename: 'Pretendard-Bold.woff2',
        url: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/woff2/Pretendard-Bold.woff2',
      },
      {
        family: 'JetBrains Mono',
        weight: 400,
        filename: 'JetBrainsMono-Regular.woff2',
        url: 'https://cdn.jsdelivr.net/gh/JetBrains/JetBrainsMono@v2.304/fonts/webfonts/JetBrainsMono-Regular.woff2',
      },
    ],
  },
};

export function listFontPresets() {
  return Object.values(FONT_PRESETS).map((p) => ({
    id: p.id,
    label: p.label,
    desc: p.desc,
    family: p.family,
    monoFamily: p.monoFamily || null,
    fileCount: p.files.length,
  }));
}

export function registerFontPresetInManifest(root, presetId, entries) {
  const preset = FONT_PRESETS[presetId];
  if (!preset) {
    throw new Error(`알 수 없는 폰트 프리셋입니다: ${presetId}`);
  }
  const deckJsonPath = path.join(root, 'deck.json');
  const deck = JSON.parse(stripBom(fs.readFileSync(deckJsonPath, 'utf8')));
  const existing = Array.isArray(deck.fonts) ? deck.fonts.slice() : [];
  const bySrc = new Map(existing.map((f) => [String(f.src || ''), f]));
  for (const e of entries) {
    bySrc.set(e.src, e);
  }
  deck.fonts = Array.from(bySrc.values());
  deck.theme = deck.theme && typeof deck.theme === 'object' ? { ...deck.theme } : {};
  deck.theme.font = `"${preset.family}", ${DEFAULT_FONT_STACK}`;
  if (preset.monoFamily) {
    deck.theme.mono = `"${preset.monoFamily}", "D2Coding", Consolas, monospace`;
  }
  fs.writeFileSync(deckJsonPath, JSON.stringify(deck, null, 2) + '\n', 'utf8');
  return deck.fonts;
}

export async function installFontPreset(root, presetId, { fetchImpl = globalThis.fetch } = {}) {
  const preset = FONT_PRESETS[presetId];
  if (!preset) {
    throw new Error(`알 수 없는 폰트 프리셋입니다: ${presetId} (가능: ${Object.keys(FONT_PRESETS).join(', ')})`);
  }
  if (typeof fetchImpl !== 'function') {
    throw new Error('이 Node.js 환경에서는 fetch를 사용할 수 없습니다.');
  }

  const fontsDir = path.join(root, 'assets', 'fonts');
  fs.mkdirSync(fontsDir, { recursive: true });

  const installed = [];
  let totalBytes = 0;

  for (const f of preset.files) {
    const dest = path.join(fontsDir, f.filename);
    const res = await fetchImpl(f.url);
    if (!res || !res.ok) {
      throw new Error(`폰트 다운로드 실패(${f.filename}): HTTP ${res ? res.status : 'unknown'}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0) {
      throw new Error(`빈 폰트 응답(${f.filename})`);
    }
    fs.writeFileSync(dest, buf);
    totalBytes += buf.length;
    installed.push({
      family: f.family,
      weight: f.weight,
      style: 'normal',
      src: `assets/fonts/${f.filename}`,
    });
  }

  const fonts = registerFontPresetInManifest(root, presetId, installed);
  return {
    preset: preset.id,
    label: preset.label,
    installed,
    totalBytes,
    fontsCount: fonts.length,
  };
}
