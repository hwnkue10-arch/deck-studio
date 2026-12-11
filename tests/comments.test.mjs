import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startServer } from '../cli/server.mjs';
import { loadComments } from '../cli/lib/comments.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toolRoot = path.resolve(__dirname, '..');
const deckCli = path.join(toolRoot, 'cli', 'deck.mjs');

test('comments API (GET/POST/PATCH) persists to .deck/comments.json and CLI comments/resolve works', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-cmt-'));
  fs.mkdirSync(path.join(dir, 'slides'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'deck.json'),
    JSON.stringify({
      title: 'Comments Test',
      slides: [{ id: 's1', file: 'slides/s1.html', chapter: 'C', title: 'S1' }],
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dir, 'slides', 's1.html'),
    '<!-- LAYOUT: test -->\n<section><h1 slot="title">제목</h1><p slot="source">출처</p></section>\n',
    'utf8'
  );

  const srv = await startServer({ root: dir, port: 0 });
  const base = `http://127.0.0.1:${srv.port}`;

  try {
    const resGet0 = await fetch(`${base}/__api/comments`);
    assert.equal(resGet0.status, 200);
    const data0 = await resGet0.json();
    assert.deepEqual(data0.comments, []);

    const resPost = await fetch(`${base}/__api/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slideId: 's1',
        file: 'slides/s1.html',
        step: 0,
        selector: 'h1',
        label: '상단 제목 "제목"',
        rect: { x: 96, y: 40, w: 600, h: 60 },
        text: '제목',
        note: '강조색 추가',
        studioCards: ['type-highlight'],
      }),
    });
    assert.equal(resPost.status, 201);
    const created = await resPost.json();
    assert.equal(created.id, 'c_0001');
    assert.equal(created.status, 'open');
    assert.equal(created.label, '상단 제목 "제목"');
    assert.deepEqual(created.studioCards, ['type-highlight']);

    // Verify persisted on disk
    const disk1 = loadComments(dir);
    assert.equal(disk1.comments.length, 1);
    assert.equal(disk1.comments[0].note, '강조색 추가');
    assert.equal(disk1.comments[0].label, '상단 제목 "제목"');

    // CLI comments list
    const listOut = execFileSync(process.execPath, [deckCli, 'comments', '--root', dir], {
      encoding: 'utf8',
    });
    assert.ok(listOut.includes('c_0001'));
    assert.ok(listOut.includes('강조색 추가'));
    assert.ok(listOut.includes('상단 제목 "제목"'));

    // PATCH note while preserving open status
    const resPatchNote = await fetch(`${base}/__api/comments`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'c_0001',
        note: '강조색 추가\n[형광펜 하이라이트] 적용',
        studioCards: ['type-highlight', 'intent-headline'],
      }),
    });
    assert.equal(resPatchNote.status, 200);
    const patchedNote = await resPatchNote.json();
    assert.equal(patchedNote.status, 'open');
    assert.ok(patchedNote.note.includes('[형광펜 하이라이트] 적용'));
    assert.deepEqual(patchedNote.studioCards, ['type-highlight', 'intent-headline']);

    // PATCH to resolved
    const resPatch = await fetch(`${base}/__api/comments`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'c_0001', status: 'resolved' }),
    });
    assert.equal(resPatch.status, 200);
    const patched = await resPatch.json();
    assert.equal(patched.status, 'resolved');

    // Reopen and resolve via CLI
    await fetch(`${base}/__api/comments`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'c_0001', status: 'open' }),
    });
    const resolveOut = execFileSync(
      process.execPath,
      [deckCli, 'comments', 'resolve', 'c_0001', '--root', dir],
      { encoding: 'utf8' }
    );
    assert.ok(resolveOut.includes('c_0001'));
    assert.equal(loadComments(dir).comments[0].status, 'resolved');

    // DELETE comment and verify removal + 404 on nonexistent ID
    const resDel = await fetch(`${base}/__api/comments`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'c_0001' }),
    });
    assert.equal(resDel.status, 200);
    const delJson = await resDel.json();
    assert.equal(delJson.ok, true);
    assert.equal(loadComments(dir).comments.length, 0);

    const resDelMissing = await fetch(`${base}/__api/comments`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'c_9999' }),
    });
    assert.equal(resDelMissing.status, 404);
  } finally {
    await srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
