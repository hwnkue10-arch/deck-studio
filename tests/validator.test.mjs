import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDeck } from '../cli/validator.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoRoot = path.resolve(__dirname, '../examples/demo');

function makeTempDeck(deckJson, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-val-'));
  fs.mkdirSync(path.join(dir, 'slides'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'deck.json'), JSON.stringify(deckJson, null, 2), 'utf8');
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, 'utf8');
  }
  return dir;
}

test('demo deck passes validateDeck with 0 errors', async () => {
  const res = await validateDeck(demoRoot);
  assert.equal(res.errors.length, 0);
});

test('validator detects E05, E08, E12 errors accurately', async () => {
  const dir = makeTempDeck(
    {
      title: 'Err Test',
      slides: [{ id: 's1', file: 'slides/s1.html', chapter: 'C', title: 'S1' }],
    },
    {
      'slides/s1.html': `<!-- LAYOUT: test -->
<section data-steps="1">
  <h1 slot="title">테스트</h1>
  <p slot="source">기준</p>
  <div class="only">missing data-hi</div>
  <div data-s="5">out of range</div>
  <svg viewBox="0 0 100 100">
    <path id="p1" class="dr" d="M0 0 H100" />
    <animate data-go="1" attributeName="opacity" from="0" to="1" dur="1s" />
  </svg>
</section>`,
    }
  );
  try {
    const res = await validateDeck(dir);
    const codes = res.errors.map((e) => e.code);
    assert.ok(codes.includes('E05_SMIL_AUTOPLAY'));
    assert.ok(codes.includes('E08_STEP_SYNTAX'));
    assert.ok(codes.includes('E12_MISSING_PATH_LENGTH'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('validator detects W01, W02, W04, W06, W07, W11, W12, W13, W14, W15 warnings', async () => {
  const dir = makeTempDeck(
    {
      title: 'Warn Test',
      slides: [{ id: 's1', file: 'slides/s1.html', chapter: 'C', title: 'S1' }],
    },
    {
      'slides/orphan.html': '<section><h1 slot="title">Orphan</h1></section>',
      'slides/s1.html': `<style>
  .tiny { font-size: 14px; }
</style>
<section data-steps="5">
  <h1 slot="title">경고 테스트 🔥</h1>
  <p slot="source">테스트</p>
  <div class="tiny" data-hi="1" data-dim="1-2">overlap</div>
  <span data-count="43.8" data-dec="1">99.9</span>
  <img src="data:image/png;base64,AAAA" alt="" />
  <div>
    <div class="only" data-hi="0">A</div>
    <div class="only" data-hi="1">B</div>
  </div>
  <svg viewBox="0 0 100 100">
    <text x="10" y="20" font-family="Arial">text</text>
  </svg>
</section>`,
    }
  );
  try {
    const res = await validateDeck(dir);
    assert.equal(res.errors.length, 0, 'should have 0 errors');
    const wCodes = new Set(res.warnings.map((w) => w.code));
    for (const expected of [
      'W01_SVG_FONT',
      'W02_BASE64_IN_SRC',
      'W04_MISSING_LAYOUT_COMMENT',
      'W06_HI_DIM_OVERLAP',
      'W07_EMOJI_IN_SLIDE',
      'W11_COUNT_MISMATCH',
      'W12_SMALL_FONT_SIZE',
      'W13_PRINT_SHOW_COUNT',
      'W14_ORPHAN_SLIDE',
      'W15_TOO_MANY_STEPS',
    ]) {
      assert.ok(wCodes.has(expected), `missing warning ${expected}`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
