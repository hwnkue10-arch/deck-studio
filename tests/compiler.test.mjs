import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileDeck } from '../cli/compiler.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixture = (name) => path.join(__dirname, 'fixtures', name);

test('collide fixture isolates CSS, IDs, slots, and strips dev scripts in build', async () => {
  const root = fixture('collide');

  for (const mode of ['dev', 'build']) {
    const res = await compileDeck(root, { mode });
    assert.equal(res.errors.length, 0, `${mode} should have 0 errors`);
    assert.ok(res.html.includes('section[data-slide-id="a"] .card'));
    assert.ok(res.html.includes('section[data-slide-id="b"] .card'));
    assert.ok(res.html.includes('id="s_a__bus"'));
    assert.ok(res.html.includes('id="s_b__bus"'));
    assert.ok(res.html.includes('href="#s_a__bus"'));
    assert.ok(res.html.includes('section[data-slide-id="b"] #s_b__bus'));
    assert.equal(res.html.includes('id="bus"'), false);
    assert.ok(res.html.includes('<header class="deck-header">'));
    assert.ok(res.html.includes('<footer class="deck-footer">'));
    assert.ok(res.html.includes('data-no="2"'));
  }

  const devRes = await compileDeck(root, { mode: 'dev' });
  assert.ok(devRes.html.includes('deck-inspector-root'));
  assert.ok(devRes.html.includes('DeckPromptStudio'));

  const buildRes = await compileDeck(root, { mode: 'build' });
  assert.equal(buildRes.html.includes('EventSource'), false);
  assert.equal(buildRes.html.includes('dev-inspector'), false);
  assert.equal(buildRes.html.includes('deck-inspector-root'), false);
  assert.equal(buildRes.html.includes('DeckPromptStudio'), false);
  assert.equal(buildRes.html.includes('__DECK_DIAGNOSTICS__'), false);
});

test('assets fixture deduplicates shared image across <img> and CSS url()', async () => {
  const root = fixture('assets');

  const devRes = await compileDeck(root, { mode: 'dev' });
  assert.equal(devRes.errors.length, 0);
  assert.ok(devRes.html.includes('/assets/images/dot.svg'));

  const buildRes = await compileDeck(root, { mode: 'build' });
  assert.equal(buildRes.errors.length, 0);

  const b64Count = (buildRes.html.match(/data:image\/svg\+xml;base64,/g) || []).length;
  const dataAssetCount = (buildRes.html.match(/data-asset=/g) || []).length;
  const cssVarCount = (buildRes.html.match(/var\(--a\d+\)/g) || []).length;

  assert.equal(b64Count, 1);
  assert.equal(dataAssetCount, 2);
  assert.equal(cssVarCount, 1);
});

test('broken fixture reports E01, E10, E07, E06 and dev isolates broken slides', async () => {
  const root = fixture('broken');

  const devRes = await compileDeck(root, { mode: 'dev' });
  const codes = new Set(devRes.errors.map((e) => e.code));
  assert.ok(codes.has('E01_MISSING_ASSET'));
  assert.ok(codes.has('E10_BAD_ASSET_PATH'));
  assert.ok(codes.has('E07_MISSING_TITLE'));
  assert.ok(codes.has('E06_FRAGMENT_SHAPE'));
  assert.ok(devRes.html && devRes.html.includes('deck-error-slide'));

  const buildRes = await compileDeck(root, { mode: 'build' });
  assert.ok(buildRes.errors.length >= 4);
});
