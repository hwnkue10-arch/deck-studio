import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileDeck } from '../cli/compiler.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pluginFixture = path.join(__dirname, 'fixtures', 'plugins');

test('registered plugins are bundled in both dev and build modes', async () => {
  for (const mode of ['dev', 'build']) {
    const res = await compileDeck(pluginFixture, { mode });
    assert.equal(res.errors.length, 0);
    assert.ok(res.html.includes("window.DeckPlugins['counter-widget']"));
    assert.ok(res.html.includes('data-plugin="counter-widget"'));
  }
});

test('missing plugin file reports E01 and unregistered data-plugin reports E11', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-plug-'));
  fs.mkdirSync(path.join(dir, 'slides'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'deck.json'),
    JSON.stringify({
      title: 'Plugin Errors',
      plugins: ['nope-plugin'],
      slides: [{ id: 's1', file: 'slides/s1.html', chapter: 'P', title: 'S1' }],
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dir, 'slides', 's1.html'),
    '<!-- LAYOUT: test -->\n<section data-plugin="unregistered"><h1 slot="title">T</h1></section>\n',
    'utf8'
  );

  try {
    const res = await compileDeck(dir, { mode: 'dev' });
    const codes = new Set(res.errors.map((e) => e.code));
    assert.ok(codes.has('E01_MISSING_ASSET'));
    assert.ok(codes.has('E11_INVALID_MANIFEST'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
