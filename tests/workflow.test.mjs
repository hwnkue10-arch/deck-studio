import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initDeck, duplicateSlide, deleteSlide, updateSlideMeta } from '../cli/lib/scaffold.mjs';
import {
  listSlideSnapshots,
  restoreSlideSnapshot,
  snapshotSlide,
} from '../cli/lib/history.mjs';
import { startServer } from '../cli/server.mjs';

function makeTempDeck(prefix = 'deck-wf-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  initDeck(dir, {
    title: 'Workflow Test Deck',
    headerStyle: 'band',
    artDirection: 'Clean editorial layout',
  });
  return dir;
}

test('duplicateSlide copies sibling .js and deleteSlide removes both .html and .js', () => {
  const dir = makeTempDeck('deck-dupjs-');
  try {
    const srcJs = path.join(dir, 'slides', 'cover.js');
    fs.writeFileSync(srcJs, 'return { mount(sec) { sec.dataset.ok = "1"; } };\n', 'utf8');

    const dup = duplicateSlide(dir, 'cover');
    assert.equal(dup.hasJs, true);
    const dstHtml = path.join(dir, dup.file);
    const dstJs = dstHtml.replace(/\.html$/i, '.js');
    assert.ok(fs.existsSync(dstHtml));
    assert.ok(fs.existsSync(dstJs));
    assert.equal(fs.readFileSync(dstJs, 'utf8'), fs.readFileSync(srcJs, 'utf8'));

    const del = deleteSlide(dir, dup.id);
    assert.equal(del.deletedId, dup.id);
    assert.equal(fs.existsSync(dstHtml), false);
    assert.equal(fs.existsSync(dstJs), false);
    // Original cover.js remains untouched
    assert.equal(fs.existsSync(srcJs), true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('updateSlideMeta and PATCH /__api/slides update title and chapter with validation', async () => {
  const dir = makeTempDeck('deck-meta-');
  const srv = await startServer({ root: dir, port: 0 });
  const base = `http://127.0.0.1:${srv.port}`;
  try {
    const local = updateSlideMeta(dir, 'cover', { title: '새 표지 제목', chapter: '오프닝' });
    assert.equal(local.slide.title, '새 표지 제목');
    assert.equal(local.slide.chapter, '오프닝');

    assert.throws(() => updateSlideMeta(dir, 'cover', { title: '   ' }));
    assert.throws(() => updateSlideMeta(dir, 'missing-id', { title: 'X' }));

    const badRes = await fetch(`${base}/__api/slides`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'cover', title: '   ' }),
    });
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${base}/__api/slides`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'cover', title: 'API 수정 제목', chapter: '인트로' }),
    });
    assert.equal(okRes.status, 200);
    const data = await okRes.json();
    assert.equal(data.ok, true);
    assert.equal(data.slide.title, 'API 수정 제목');
    assert.equal(data.slide.chapter, '인트로');

    const deck = JSON.parse(fs.readFileSync(path.join(dir, 'deck.json'), 'utf8'));
    const cover = deck.slides.find((s) => s.id === 'cover');
    assert.equal(cover.title, 'API 수정 제목');
    assert.equal(cover.chapter, '인트로');
  } finally {
    await srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('GET and PATCH /__api/deck-config read, persist, and validate settings', async () => {
  const dir = makeTempDeck('deck-cfg-');
  const srv = await startServer({ root: dir, port: 0 });
  const base = `http://127.0.0.1:${srv.port}`;
  try {
    const getRes = await fetch(`${base}/__api/deck-config`);
    assert.equal(getRes.status, 200);
    const initial = await getRes.json();
    assert.equal(initial.title, 'Workflow Test Deck');
    assert.equal(initial.headerStyle, 'band');
    assert.equal(initial.artDirection, 'Clean editorial layout');
    assert.ok(Array.isArray(initial.fontPresets) && initial.fontPresets.length > 0);

    const badStyle = await fetch(`${base}/__api/deck-config`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ headerStyle: 'invalid-style' }),
    });
    assert.equal(badStyle.status, 400);

    const badTimer = await fetch(`${base}/__api/deck-config`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ timerMinutes: 999 }),
    });
    assert.equal(badTimer.status, 400);

    const patchRes = await fetch(`${base}/__api/deck-config`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Updated Deck Title',
        headerStyle: 'floating',
        artDirection: 'Swiss monochrome grid',
        timerMinutes: 35,
        footerLeft: 'Acme Corp · 2026',
      }),
    });
    assert.equal(patchRes.status, 200);
    const updated = await patchRes.json();
    assert.equal(updated.ok, true);
    assert.equal(updated.title, 'Updated Deck Title');
    assert.equal(updated.headerStyle, 'floating');
    assert.equal(updated.artDirection, 'Swiss monochrome grid');
    assert.equal(updated.timerMinutes, 35);
    assert.equal(updated.footerLeft, 'Acme Corp · 2026');

    // Clear artDirection with null
    const clearRes = await fetch(`${base}/__api/deck-config`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ artDirection: null }),
    });
    assert.equal(clearRes.status, 200);
    const cleared = await clearRes.json();
    assert.equal(cleared.artDirection, null);
  } finally {
    await srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('history engine deduplicates, prunes, restores .html/.js, and keeps before-restore backup', () => {
  const dir = makeTempDeck('deck-hist-');
  try {
    const htmlPath = path.join(dir, 'slides', 'cover.html');
    const jsPath = path.join(dir, 'slides', 'cover.js');
    const v1Html = fs.readFileSync(htmlPath, 'utf8');

    const s1 = snapshotSlide(dir, 'cover', { reason: 'initial', maxKeep: 3 });
    assert.equal(s1.skipped, false);
    assert.equal(s1.snapshot.hasJs, false);

    // Same content is deduplicated
    const s1Dup = snapshotSlide(dir, 'cover', { reason: 'auto', maxKeep: 3 });
    assert.equal(s1Dup.skipped, true);

    // Add v2 with sibling JS
    const v2Html = v1Html.replace('</h1>', ' v2</h1>');
    const v2Js = 'return { mount() { /* v2 */ } };\n';
    fs.writeFileSync(htmlPath, v2Html, 'utf8');
    fs.writeFileSync(jsPath, v2Js, 'utf8');
    const s2 = snapshotSlide(dir, 'cover', { reason: 'auto', maxKeep: 3 });
    assert.equal(s2.skipped, false);
    assert.equal(s2.snapshot.hasJs, true);

    // Unsaved v2b tweak right before restore should trigger a 'before-restore' safety backup
    const v2bHtml = v2Html.replace(' v2</h1>', ' v2b</h1>');
    fs.writeFileSync(htmlPath, v2bHtml, 'utf8');

    // Restore v1 (no JS): should create before-restore backup of v2b and remove cover.js
    const r1 = restoreSlideSnapshot(dir, 'cover', s1.snapshot.id);
    assert.equal(r1.ok, true);
    assert.equal(r1.restoredJs, false);
    assert.equal(fs.readFileSync(htmlPath, 'utf8'), v1Html);
    assert.equal(fs.existsSync(jsPath), false);

    const listAfterR1 = listSlideSnapshots(dir, 'cover');
    assert.equal(listAfterR1[0].reason, 'before-restore');
    assert.equal(listAfterR1[0].hasJs, true);

    // Restore v2b (before-restore snapshot): should restore both html and js
    const r2 = restoreSlideSnapshot(dir, 'cover', listAfterR1[0].id);
    assert.equal(r2.restoredJs, true);
    assert.equal(fs.readFileSync(htmlPath, 'utf8'), v2bHtml);
    assert.equal(fs.readFileSync(jsPath, 'utf8'), v2Js);

    // Verify maxKeep pruning
    for (let i = 3; i <= 6; i++) {
      fs.writeFileSync(htmlPath, `${v1Html}<!-- v${i} -->\n`, 'utf8');
      snapshotSlide(dir, 'cover', { reason: 'auto', maxKeep: 3 });
    }
    assert.equal(listSlideSnapshots(dir, 'cover').length, 3);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('server history API creates initial snapshots, manual snapshots, and restores cleanly', async () => {
  const dir = makeTempDeck('deck-histsrv-');
  const srv = await startServer({ root: dir, port: 0 });
  const base = `http://127.0.0.1:${srv.port}`;
  try {
    const initRes = await fetch(`${base}/__api/history?slide=cover`);
    assert.equal(initRes.status, 200);
    const initData = await initRes.json();
    assert.equal(initData.snapshots.length, 1);
    assert.equal(initData.snapshots[0].reason, 'initial');
    const origSnapId = initData.snapshots[0].id;

    const htmlPath = path.join(dir, 'slides', 'cover.html');
    const origHtml = fs.readFileSync(htmlPath, 'utf8');
    const editedHtml = origHtml + '<!-- edited -->\n';
    fs.writeFileSync(htmlPath, editedHtml, 'utf8');

    const snapRes = await fetch(`${base}/__api/history/snapshot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slideId: 'cover', reason: 'manual' }),
    });
    assert.equal(snapRes.status, 200);
    const snapData = await snapRes.json();
    assert.equal(snapData.skipped, false);
    assert.equal(snapData.snapshot.reason, 'manual');
    assert.equal(snapData.snapshots.length, 2);

    // Restoring while current content matches manual snapshot deduplicates cleanly
    const restoreRes = await fetch(`${base}/__api/history/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slideId: 'cover', snapshotId: origSnapId }),
    });
    assert.equal(restoreRes.status, 200);
    const restoreData = await restoreRes.json();
    assert.equal(restoreData.ok, true);
    assert.equal(fs.readFileSync(htmlPath, 'utf8'), origHtml);
    assert.equal(restoreData.snapshots[0].reason, 'manual');

    // Unsaved edit before restore creates a 'before-restore' snapshot
    fs.writeFileSync(htmlPath, origHtml + '<!-- unsaved -->\n', 'utf8');
    const restoreRes2 = await fetch(`${base}/__api/history/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slideId: 'cover', snapshotId: snapData.snapshot.id }),
    });
    assert.equal(restoreRes2.status, 200);
    const restoreData2 = await restoreRes2.json();
    assert.equal(fs.readFileSync(htmlPath, 'utf8'), editedHtml);
    assert.equal(restoreData2.snapshots[0].reason, 'before-restore');
  } finally {
    await srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('assets API uploads, deduplicates filenames, serves, blocks traversal, and deletes', async () => {
  const dir = makeTempDeck('deck-assets-');
  const srv = await startServer({ root: dir, port: 0 });
  const base = `http://127.0.0.1:${srv.port}`;
  try {
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
    const svgBase64 = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>').toString(
      'base64'
    );

    const up1 = await fetch(`${base}/__api/assets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Hero Shot.png', dataUrl: `data:image/png;base64,${pngBase64}` }),
    });
    assert.equal(up1.status, 201);
    const d1 = await up1.json();
    assert.equal(d1.ok, true);
    assert.equal(d1.asset.name, 'hero-shot.png');
    assert.equal(d1.asset.relPath, 'assets/images/hero-shot.png');

    // Duplicate name should not overwrite
    const up2 = await fetch(`${base}/__api/assets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Hero Shot.png', dataUrl: `data:image/png;base64,${pngBase64}` }),
    });
    assert.equal(up2.status, 201);
    const d2 = await up2.json();
    assert.notEqual(d2.asset.name, d1.asset.name);

    const upSvg = await fetch(`${base}/__api/assets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'badge.svg', dataUrl: `data:image/svg+xml;base64,${svgBase64}` }),
    });
    assert.equal(upSvg.status, 201);
    const dSvg = await upSvg.json();
    assert.equal(dSvg.asset.name, 'badge.svg');

    // Uploaded image is served statically
    const served = await fetch(`${base}${d1.asset.url}`);
    assert.equal(served.status, 200);
    assert.equal(served.headers.get('content-type'), 'image/png');

    // Path traversal blocked on delete
    const badDel = await fetch(`${base}/__api/assets`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '../deck.json' }),
    });
    assert.equal(badDel.status, 400);

    // Valid delete works
    const delRes = await fetch(`${base}/__api/assets`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: d1.asset.name }),
    });
    assert.equal(delRes.status, 200);
    const delData = await delRes.json();
    assert.equal(delData.ok, true);
    assert.equal(delData.assets.some((a) => a.name === d1.asset.name), false);
  } finally {
    await srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('theme API switches presets, parses palette URLs/HEX, toggles mode, and preserves font', async () => {
  const dir = makeTempDeck('deck-theme-');
  const deckPath = path.join(dir, 'deck.json');
  const deck = JSON.parse(fs.readFileSync(deckPath, 'utf8'));
  deck.theme = { ...(deck.theme || {}), font: '"CustomFont", sans-serif' };
  fs.writeFileSync(deckPath, JSON.stringify(deck, null, 2), 'utf8');

  const srv = await startServer({ root: dir, port: 0 });
  const base = `http://127.0.0.1:${srv.port}`;
  try {
    const rPreset = await fetch(`${base}/__api/theme`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visualLanguage: 'swiss-editorial' }),
    });
    assert.equal(rPreset.status, 200);
    const dPreset = await rPreset.json();
    assert.equal(dPreset.theme.visualLanguage, 'swiss-editorial');
    assert.equal(dPreset.theme.font, '"CustomFont", sans-serif');

    const rPal = await fetch(`${base}/__api/theme`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paletteText: 'https://coolors.co/0f172a-38bdf8-f8fafc-1d4fbf', mode: 'dark' }),
    });
    assert.equal(rPal.status, 200);
    const dPal = await rPal.json();
    assert.equal(dPal.theme.mode, 'dark');
    assert.equal(dPal.theme.font, '"CustomFont", sans-serif');

    const rBad = await fetch(`${base}/__api/theme`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paletteText: 'no colors here' }),
    });
    assert.equal(rBad.status, 400);

    const rToggle = await fetch(`${base}/__api/theme`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'light' }),
    });
    assert.equal(rToggle.status, 200);
    const dToggle = await rToggle.json();
    assert.equal(dToggle.theme.mode, 'light');

    const rRand = await fetch(`${base}/__api/theme`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ random: true, mode: 'dark' }),
    });
    assert.equal(rRand.status, 200);
    const dRand = await rRand.json();
    assert.equal(dRand.theme.mode, 'dark');
    assert.equal(dRand.theme.font, '"CustomFont", sans-serif');
  } finally {
    await srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('dev-inspector.js includes settings/history/meta/assets/theme/drag UI and zero pictorial emojis', () => {
  const src = fs.readFileSync(path.resolve('runtime/dev-inspector.js'), 'utf8');
  assert.ok(src.includes('deck-settings-panel'));
  assert.ok(src.includes('deck-assets-panel'));
  assert.ok(src.includes('deck-history-panel'));
  assert.ok(src.includes('ds-slide-meta-modal'));
  assert.ok(src.includes('ds-cfg-theme-preset'));
  assert.ok(src.includes('/__api/deck-config'));
  assert.ok(src.includes('/__api/assets'));
  assert.ok(src.includes('/__api/theme'));
  assert.ok(src.includes('/__api/history/restore'));
  assert.ok(src.includes('/__api/slides'));
  assert.ok(src.includes('draggable = true'));
  assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(src), false, 'dev-inspector.js must not contain pictorial emojis');
});
