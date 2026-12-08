import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { initDeck, newSlide, upgradeDeck } from '../cli/lib/scaffold.mjs';
import { addComment, loadComments } from '../cli/lib/comments.mjs';
import { stripBom } from '../cli/lib/util.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toolRoot = path.resolve(__dirname, '..');

test('initDeck creates self-contained deck that validates and builds, newSlide registers after target, upgradeDeck preserves user files', () => {
  const tmpParent = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-init-'));
  const deckDir = path.join(tmpParent, 'my-deck');

  try {
    const initRes = initDeck(deckDir);
    assert.ok(fs.existsSync(path.join(deckDir, 'deck.json')));
    assert.ok(fs.existsSync(path.join(deckDir, 'AGENTS.md')));
    assert.ok(fs.existsSync(path.join(deckDir, 'SLIDE_DESIGN_GUIDE.md')));
    assert.ok(fs.existsSync(path.join(deckDir, '.deck', 'tool.json')));
    assert.ok(initRes.version);

    // Run copied CLI inside the newly initialized deck
    execFileSync(process.execPath, ['cli/deck.mjs', 'validate'], { cwd: deckDir, encoding: 'utf8' });
    execFileSync(process.execPath, ['cli/deck.mjs', 'build'], { cwd: deckDir, encoding: 'utf8' });
    assert.ok(fs.existsSync(path.join(deckDir, 'dist', 'deck.html')));

    // Add a new slide after 'cover'
    const slideRes = newSlide(deckDir, 'agenda', {
      after: 'cover',
      layout: 'standard',
      chapter: '개요',
      title: '발표 순서',
    });
    assert.ok(fs.existsSync(path.join(deckDir, slideRes.file)));
    const deckJson = JSON.parse(stripBom(fs.readFileSync(path.join(deckDir, 'deck.json'), 'utf8')));
    assert.equal(deckJson.slides[1].id, 'agenda');

    // Add user plugin & comment before upgrade
    const customPlugin = path.join(deckDir, 'runtime', 'plugins', 'custom.js');
    fs.writeFileSync(customPlugin, '// keep me\n', 'utf8');
    addComment(deckDir, { slideId: 'cover', file: 'slides/cover.html', note: '유지 테스트' });

    // Upgrade from toolRoot
    const upRes = upgradeDeck(deckDir, toolRoot);
    assert.equal(upRes.fromVersion, initRes.version);
    assert.equal(upRes.toVersion, initRes.version);
    assert.equal(fs.readFileSync(customPlugin, 'utf8'), '// keep me\n');
    assert.equal(loadComments(deckDir).comments.length, 1);
    assert.ok(fs.existsSync(path.join(deckDir, 'slides', 'agenda.html')));
  } finally {
    fs.rmSync(tmpParent, { recursive: true, force: true });
  }
});
