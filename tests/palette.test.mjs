import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildThemeFromColors,
  contrastRatio,
  deriveExtendedTokens,
  extractColorsFromPixels,
  generateHarmoniousPalette,
  parsePaletteInput,
  sanitizeThemePatch,
} from '../cli/lib/palette.mjs';

test('parsePaletteInput parses Coolors URL, Color Hunt URL, CSS/RGB snippets, and ignores invalid text', () => {
  const coolors = parsePaletteInput('https://coolors.co/palette/264653-2a9d8f-e9c46a-f4a261-e76f51');
  assert.equal(coolors.source, 'coolors');
  assert.deepEqual(coolors.colors, ['#264653', '#2A9D8F', '#E9C46A', '#F4A261', '#E76F51']);

  const colorHunt = parsePaletteInput('https://colorhunt.co/palette/222831393e4600adb5eeeeee');
  assert.equal(colorHunt.source, 'colorhunt');
  assert.deepEqual(colorHunt.colors, ['#222831', '#393E46', '#00ADB5', '#EEEEEE']);

  const cssSnippet = parsePaletteInput('--bg: #f0a; --fg: rgb(10, 20, 30); border: #123456;');
  assert.equal(cssSnippet.source, 'hex');
  assert.deepEqual(cssSnippet.colors, ['#FF00AA', '#0A141E', '#123456']);

  const invalid = parsePaletteInput('no colors here at all!');
  assert.deepEqual(invalid.colors, []);
});

test('buildThemeFromColors adapts light/dark/auto, cycles variants, and guarantees WCAG contrast across extreme inputs', () => {
  const basePalette = ['#264653', '#2A9D8F', '#E9C46A', '#F4A261', '#E76F51'];
  const lightTheme = buildThemeFromColors(basePalette, { mode: 'light', variant: 0 });
  const darkTheme = buildThemeFromColors(basePalette, { mode: 'dark', variant: 0 });
  assert.equal(lightTheme.mode, 'light');
  assert.equal(darkTheme.mode, 'dark');
  assert.notEqual(lightTheme.canvasBg, darkTheme.canvasBg);

  const autoDark = buildThemeFromColors(['#0B1120', '#111827', '#1E293B', '#38BDF8'], { mode: 'auto' });
  assert.equal(autoDark.mode, 'dark');

  const v0 = buildThemeFromColors(basePalette, { mode: 'light', variant: 0 });
  const v1 = buildThemeFromColors(basePalette, { mode: 'light', variant: 1 });
  assert.ok(v0.accent !== v1.accent || v0.headerBg !== v1.headerBg);

  const extremes = [
    ['#FCE7F3', '#EDE9FE', '#DCFCE7', '#FEF9C3'], // all pastel
    ['#09090B', '#18181B', '#1E1B4B', '#111827'], // all dark
    ['#39FF14'],                                  // single neon
    ['#111111', '#555555', '#999999', '#EEEEEE'], // monochrome gray
  ];
  for (let i = 0; i < 20; i++) {
    extremes.push(generateHarmoniousPalette());
  }

  for (const pal of extremes) {
    for (const mode of ['light', 'dark']) {
      const theme = buildThemeFromColors(pal, { mode, variant: mode === 'dark' ? 1 : 0 });
      assert.ok(
        contrastRatio(theme.ink, theme.canvasBg) >= 4.5,
        `ink/canvas contrast failed for ${pal.join(',')}`
      );
      assert.ok(
        contrastRatio(theme.muted, theme.canvasBg) >= 4.5,
        `muted/canvas contrast failed for ${pal.join(',')}`
      );
      assert.ok(
        contrastRatio(theme.headerInk, theme.headerBg) >= 4.5,
        `headerInk/headerBg contrast failed for ${pal.join(',')}`
      );
      assert.notEqual(theme.surface, theme.canvasBg);
    }
  }
});

test('extractColorsFromPixels extracts dominant neutral and vivid accent colors from RGBA buffer', () => {
  const totalPixels = 200;
  const rgba = new Uint8ClampedArray(totalPixels * 4);
  const fillRange = (start, count, r, g, b) => {
    for (let i = start; i < start + count; i++) {
      rgba[i * 4] = r;
      rgba[i * 4 + 1] = g;
      rgba[i * 4 + 2] = b;
      rgba[i * 4 + 3] = 255;
    }
  };
  fillRange(0, 140, 15, 23, 42);    // 70% dark navy (#0F172A)
  fillRange(140, 40, 241, 245, 249); // 20% off-white (#F1F5F9)
  fillRange(180, 20, 255, 90, 95);   // 10% vivid coral (#FF5A5F)

  const extracted = extractColorsFromPixels(rgba, 5);
  assert.ok(extracted.includes('#0F172A'));
  assert.ok(extracted.includes('#F1F5F9'));
  assert.ok(extracted.includes('#FF5A5F'));
});

test('sanitizeThemePatch rejects CSS injection strings and invalid keys', () => {
  const dirty = sanitizeThemePatch({
    visualLanguage: 'Custom-Dark_!!invalid',
    mode: 'neon',
    canvasBg: 'red; background: url(evil)',
    accent: '#2a9d8f',
    surface: '#fff',
    palette: ['#112233', 'not-a-color'],
    injected: 'expression(alert(1))',
  });

  assert.equal('visualLanguage' in dirty, false);
  assert.equal('mode' in dirty, false);
  assert.equal('canvasBg' in dirty, false);
  assert.equal('injected' in dirty, false);
  assert.equal(dirty.accent, '#2A9D8F');
  assert.equal(dirty.surface, '#FFFFFF');
  assert.deepEqual(dirty.palette, ['#112233']);
});

test('deriveExtendedTokens synthesizes dark surfaces and tint tokens matching base theme', () => {
  const darkTokens = deriveExtendedTokens({ headerBg: '#7C1D2E', accent: '#7C1D2E', canvasBg: '#F7F4EE' });
  assert.match(darkTokens.surfaceDark, /^#[0-9A-F]{6}$/);
  assert.match(darkTokens.surfaceDark2, /^#[0-9A-F]{6}$/);
  assert.match(darkTokens.lineDark, /^#[0-9A-F]{6}$/);
  assert.match(darkTokens.surfaceTint, /^#[0-9A-F]{6}$/);
  assert.ok(darkTokens.accentSoft.startsWith('rgba('));
  assert.equal(darkTokens.inkOnDark, '#F8FAFC');
});
