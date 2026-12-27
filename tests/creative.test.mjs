import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { compileDeck } from '../cli/compiler.mjs';
import { validateDeck } from '../cli/validator.mjs';
import { startServer } from '../cli/server.mjs';
import { installFontPreset } from '../cli/lib/fonts.mjs';
import { initDeck } from '../cli/lib/scaffold.mjs';

function makeTempDeck(prefix = 'deck-creative-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  initDeck(dir, {
    title: 'Creative Test Deck',
    headerStyle: 'minimal',
    artDirection: 'Swiss keynote aesthetic, generous negative space, bold typography',
  });
  return dir;
}

test('headerStyle supports band, minimal, floating, and bare canvas without E07', async () => {
  const dir = makeTempDeck('deck-hdr-');
  try {
    fs.writeFileSync(
      path.join(dir, 'slides', 'cover.html'),
      '<!-- LAYOUT: minimal -->\n<section data-steps="0">\n<h1 slot="title">Minimal Header</h1>\n<p slot="source">src</p>\n<div class="safe">A</div>\n</section>\n',
      'utf8'
    );
    fs.writeFileSync(
      path.join(dir, 'slides', 'bare.html'),
      '<!-- LAYOUT: canvas bare -->\n<section data-header-style="canvas" data-steps="0">\n<p slot="source">src</p>\n<div class="safe">Bare canvas slide</div>\n</section>\n',
      'utf8'
    );
    fs.writeFileSync(
      path.join(dir, 'slides', 'flt.html'),
      '<!-- LAYOUT: floating -->\n<section data-header-style="floating" data-steps="0">\n<h1 slot="title">Floating Header</h1>\n<p slot="source">src</p>\n<div class="safe">Float</div>\n</section>\n',
      'utf8'
    );

    const deckPath = path.join(dir, 'deck.json');
    const deck = JSON.parse(fs.readFileSync(deckPath, 'utf8'));
    deck.slides = [
      { id: 'cover', file: 'slides/cover.html', chapter: 'Intro', title: 'Minimal' },
      { id: 'bare', file: 'slides/bare.html', chapter: 'Canvas', title: 'Bare' },
      { id: 'flt', file: 'slides/flt.html', chapter: 'Float', title: 'Floating' },
    ];
    fs.writeFileSync(deckPath, JSON.stringify(deck, null, 2), 'utf8');

    const res = await compileDeck(dir, { mode: 'build' });
    assert.equal(res.errors.length, 0, JSON.stringify(res.errors));
    assert.ok(res.html.includes('deck-header--minimal'));
    assert.ok(res.html.includes('deck-header--canvas-bare'));
    assert.ok(res.html.includes('data-header-bare="1"'));
    assert.ok(res.html.includes('deck-header--floating'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('co-located slides/<slug>.js auto-bundles in dev/build and catches syntax errors', async () => {
  const dir = makeTempDeck('deck-coscript-');
  try {
    fs.writeFileSync(
      path.join(dir, 'slides', 'cover.js'),
      'return { mount(sec, api) { sec.dataset.mounted = "yes"; api.onCleanup(() => {}); } };\n',
      'utf8'
    );

    const devRes = await compileDeck(dir, { mode: 'dev' });
    assert.equal(devRes.errors.length, 0, JSON.stringify(devRes.errors));
    assert.ok(devRes.html.includes('data-slide-script="cover"'));
    assert.ok(devRes.html.includes('window.DeckSlideScripts'));
    assert.ok(devRes.html.includes('sec.dataset.mounted = "yes"'));

    const buildRes = await compileDeck(dir, { mode: 'build' });
    assert.equal(buildRes.errors.length, 0);
    assert.ok(buildRes.html.includes('data-slide-script="cover"'));
    assert.ok(buildRes.html.includes('window.DeckSlideScripts'));

    // Syntax error emits E14_SLIDE_SCRIPT_SYNTAX
    fs.writeFileSync(path.join(dir, 'slides', 'cover.js'), 'return { broken( { ', 'utf8');
    const badRes = await compileDeck(dir, { mode: 'build' });
    assert.ok(badRes.errors.some((e) => e.code === 'E14_SLIDE_SCRIPT_SYNTAX'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('refs API stores, serves, and deletes moodboard images without leaking into build, and injects artDirection', async () => {
  const dir = makeTempDeck('deck-refs-');
  const srv = await startServer({ root: dir, port: 0 });
  const base = `http://127.0.0.1:${srv.port}`;
  try {
    const htmlRes = await fetch(`${base}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('Swiss keynote aesthetic'));
    assert.ok(html.includes('"headerStyle":"minimal"'));

    // 1x1 transparent PNG data URL
    const tinyPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

    const upRes = await fetch(`${base}/__api/refs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'moodboard.png', dataUrl: tinyPng }),
    });
    assert.equal(upRes.status, 201);
    const upJson = await upRes.json();
    assert.equal(upJson.ok, true);
    assert.ok(upJson.ref.relPath.startsWith('.deck/refs/'));

    const listRes = await fetch(`${base}/__api/refs`);
    const listJson = await listRes.json();
    assert.equal(listJson.refs.length, 1);

    const imgRes = await fetch(`${base}${upJson.ref.url}`);
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get('content-type'), 'image/png');

    // Ensure .deck/refs never enters production build
    const built = await compileDeck(dir, { mode: 'build' });
    assert.equal(built.html.includes('.deck/refs/'), false);

    // Fonts listing endpoint
    const fRes = await fetch(`${base}/__api/fonts`);
    assert.equal(fRes.status, 200);
    const fJson = await fRes.json();
    assert.ok(Array.isArray(fJson.presets) && fJson.presets.length >= 4);

    // Delete ref
    const delRes = await fetch(`${base}/__api/refs`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: upJson.ref.name }),
    });
    assert.equal(delRes.status, 200);
    const afterList = await (await fetch(`${base}/__api/refs`)).json();
    assert.equal(afterList.refs.length, 0);
  } finally {
    await srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('installFontPreset bundles local woff2 files offline-safely and clears W10_NO_BUNDLED_FONT', async () => {
  const dir = makeTempDeck('deck-fonts-');
  try {
    const fakeWoff2 = new Uint8Array([0x77, 0x4f, 0x46, 0x32, 0x00, 0x01, 0x02, 0x03]);
    const res = await installFontPreset(dir, 'suit', {
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        async arrayBuffer() {
          return fakeWoff2.buffer;
        },
      }),
    });
    assert.equal(res.preset, 'suit');
    assert.equal(res.installed.length, 2);
    assert.ok(fs.existsSync(path.join(dir, 'assets', 'fonts', 'SUIT-Regular.woff2')));
    assert.ok(fs.existsSync(path.join(dir, 'assets', 'fonts', 'SUIT-ExtraBold.woff2')));

    const val = await validateDeck(dir);
    assert.equal(val.errors.length, 0, JSON.stringify(val.errors));
    assert.equal(
      val.warnings.some((w) => w.code === 'W10_NO_BUNDLED_FONT'),
      false,
      'W10_NO_BUNDLED_FONT should be cleared after bundling fonts'
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
