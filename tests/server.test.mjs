import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../cli/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsRoot = path.join(__dirname, 'fixtures', 'assets');

test('dev server serves compiled HTML, assets, status JSON, and blocks traversal', async () => {
  const srv = await startServer({ root: assetsRoot, port: 0 });
  const base = `http://127.0.0.1:${srv.port}`;

  try {
    const resRoot = await fetch(`${base}/`);
    assert.equal(resRoot.status, 200);
    const html = await resRoot.text();
    assert.ok(html.includes('<div id="stage">'));
    assert.ok(html.includes('EventSource'));

    const resAsset = await fetch(`${base}/assets/images/dot.svg`);
    assert.equal(resAsset.status, 200);
    assert.ok((resAsset.headers.get('content-type') || '').includes('image/svg+xml'));

    const resTrav = await fetch(`${base}/assets/..%2fdeck.json`);
    assert.ok(resTrav.status === 403 || resTrav.status === 404);

    const resStatus = await fetch(`${base}/__api/status`);
    assert.equal(resStatus.status, 200);
    const statusJson = await resStatus.json();
    assert.ok(Array.isArray(statusJson.slides));
    assert.equal(statusJson.slides.length, 1);
  } finally {
    await srv.close();
  }
});
