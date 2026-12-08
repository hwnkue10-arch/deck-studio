import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { captureDeck } from '../cli/capture.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const toolRoot = path.resolve(__dirname, '..');
const deckCli = path.join(toolRoot, 'cli', 'deck.mjs');
const demoRoot = path.join(toolRoot, 'examples', 'demo');

test('capture CLI exits with code 2 and install instructions when playwright is absent', () => {
  const res = spawnSync(process.execPath, [deckCli, 'capture', '--root', demoRoot], {
    encoding: 'utf8',
  });
  assert.equal(res.status, 2);
  assert.ok((res.stderr + res.stdout).includes('npm i -D playwright'));
});

test('captureDeck creates step PNGs, audit.json, enforces offline route blocking, and reports DOM issues', async () => {
  const tmpDeck = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-cap-'));
  fs.cpSync(demoRoot, tmpDeck, { recursive: true });
  fs.rmSync(path.join(tmpDeck, 'dist'), { recursive: true, force: true });

  const visitedUrls = [];
  let routeHandler = null;
  let injectOverflow = false;

  const mockPlaywright = {
    chromium: {
      async launch() {
        return {
          async newContext() {
            return {
              async route(_pat, handler) {
                routeHandler = handler;
              },
              async newPage() {
                return {
                  on() {},
                  async goto(url) {
                    visitedUrls.push(url);
                    const res = await fetch(url);
                    assert.equal(res.status, 200);
                  },
                  async waitForSelector() {},
                  async screenshot({ path: outPath }) {
                    fs.writeFileSync(outPath, Buffer.from('PNG_MOCK'));
                  },
                  async evaluate() {
                    if (injectOverflow) {
                      return {
                        overflowElements: [
                          { step: 2, selector: 'div.overflow-box', edges: ['bottom:+24'], rect: { x: 100, y: 100, w: 500, h: 1004 } },
                        ],
                        clippedTextElements: [],
                        brokenImages: [],
                        missingFonts: [],
                      };
                    }
                    return {
                      overflowElements: [],
                      clippedTextElements: [],
                      brokenImages: [],
                      missingFonts: [],
                    };
                  },
                  async close() {},
                };
              },
            };
          },
          async close() {},
        };
      },
    },
  };

  try {
    const res1 = await captureDeck(tmpDeck, {
      slide: 'workflow',
      allSteps: true,
      offline: true,
      playwrightModule: mockPlaywright,
    });

    assert.equal(res1.totalIssues, 0);
    assert.equal(res1.results.length, 1);
    assert.deepEqual(res1.results[0].steps, [0, 1, 2]);
    assert.equal(visitedUrls.length, 3);
    assert.ok(visitedUrls[0].includes('?still&step=0#workflow'));
    assert.ok(visitedUrls[2].includes('?still&step=2#workflow'));

    for (const k of [0, 1, 2]) {
      assert.ok(fs.existsSync(path.join(tmpDeck, '.deck-cache', 'captures', `workflow-step${k}.png`)));
    }
    const auditPath = path.join(tmpDeck, '.deck-cache', 'captures', 'workflow-audit.json');
    assert.ok(fs.existsSync(auditPath));

    // Verify offline route handler blocks external hosts and permits localhost
    let aborted = false;
    let continued = false;
    await routeHandler({
      request: () => ({ url: () => 'https://example.com/font.woff2' }),
      abort: () => { aborted = true; },
      continue: () => { continued = true; },
    });
    assert.equal(aborted, true);
    assert.equal(continued, false);

    aborted = false;
    await routeHandler({
      request: () => ({ url: () => 'http://127.0.0.1:3000/assets/images/logo.svg' }),
      abort: () => { aborted = true; },
      continue: () => { continued = true; },
    });
    assert.equal(aborted, false);
    assert.equal(continued, true);

    // Verify DOM issue detection increments totalIssues
    injectOverflow = true;
    const res2 = await captureDeck(tmpDeck, {
      slide: 'workflow',
      allSteps: false,
      playwrightModule: mockPlaywright,
    });
    assert.equal(res2.totalIssues, 1);
    const audit2 = JSON.parse(fs.readFileSync(auditPath, 'utf8'));
    assert.equal(audit2.overflowElements.length, 1);
  } finally {
    fs.rmSync(tmpDeck, { recursive: true, force: true });
  }
});
