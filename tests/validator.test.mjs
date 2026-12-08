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

test('validator detects W16_HARDCODED_COLORS, W17_TEXT_HEAVY_SLIDE, and W18_COPY_BUDGET', async () => {
  const longProse = '핵심 아키텍처 설명 텍스트입니다. '.repeat(35);
  const dir = makeTempDeck(
    {
      title: 'Design Audit Test',
      slides: [{ id: 's1', file: 'slides/s1.html', chapter: 'C', title: 'S1' }],
    },
    {
      'slides/s1.html': `<!-- LAYOUT: audit test -->
<style>
  .a { color: #112233; background: #223344; border-color: #334455; }
  .b { color: #445566; background: #556677; border-color: #667788; }
  .c { color: #778899; background: #8899AA; border-color: #99AABB; }
</style>
<section data-steps="0">
  <h1 slot="title">디자인 감사 테스트</h1>
  <p slot="source">기준</p>
  <ul class="a">
    <li>1</li><li>2</li><li>3</li><li>4</li><li>5</li><li>6</li><li>7</li><li>8</li>
  </ul>
  <p class="b">${longProse}</p>
</section>`,
    }
  );
  try {
    const res = await validateDeck(dir);
    assert.equal(res.errors.length, 0);
    const wCodes = new Set(res.warnings.map((w) => w.code));
    assert.ok(wCodes.has('W16_HARDCODED_COLORS'));
    assert.ok(wCodes.has('W17_TEXT_HEAVY_SLIDE'));
    assert.ok(wCodes.has('W18_COPY_BUDGET'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('validator detects W19_SVG_LABEL_OCCLUSION when stroked path is drawn over SVG text', async () => {
  const dir = makeTempDeck(
    {
      title: 'SVG Occlusion Test',
      slides: [{ id: 's1', file: 'slides/s1.html', chapter: 'C', title: 'S1' }],
    },
    {
      'slides/s1.html': `<!-- LAYOUT: svg occlusion -->
<section data-steps="0">
  <h1 slot="title">차트 라벨 가림 검사</h1>
  <p slot="source">기준</p>
  <svg viewBox="0 0 400 200">
    <text x="160" y="100" font-size="20">78%</text>
    <path d="M 80 120 L 160 95 L 260 60" stroke="var(--warn)" stroke-width="5" fill="none" />
  </svg>
</section>`,
    }
  );
  try {
    const res = await validateDeck(dir);
    assert.equal(res.errors.length, 0);
    const wCodes = new Set(res.warnings.map((w) => w.code));
    assert.ok(wCodes.has('W19_SVG_LABEL_OCCLUSION'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
