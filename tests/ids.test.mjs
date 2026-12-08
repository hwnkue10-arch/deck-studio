import test from 'node:test';
import assert from 'node:assert/strict';
import { namespaceIds } from '../cli/lib/ids.mjs';
import { makeLineIndex } from '../cli/lib/diagnostics.mjs';

test('SMIL begin, url(#g), aria-labelledby, href="#bus" are rewritten while text node is untouched', () => {
  const inner = `
    <svg viewBox="0 0 100 100">
      <defs><linearGradient id="g"></linearGradient><g id="a"></g><g id="b"></g></defs>
      <path id="bus" fill="url(#g)" style="clip-path: url(#g)" />
      <use href="#bus" aria-labelledby="a b" />
      <animate begin="bus.end+0.2s" />
      <text>id="foo"</text>
    </svg>
  `;
  const res = namespaceIds(inner, 'arch', 0);
  assert.equal(res.errors.length, 0);
  assert.ok(res.html.includes('id="s_arch__bus"'));
  assert.ok(res.html.includes('fill="url(#s_arch__g)"'));
  assert.ok(res.html.includes('style="clip-path: url(#s_arch__g)"'));
  assert.ok(res.html.includes('href="#s_arch__bus"'));
  assert.ok(res.html.includes('aria-labelledby="s_arch__a s_arch__b"'));
  assert.ok(res.html.includes('begin="s_arch__bus.end+0.2s"'));
  assert.ok(res.html.includes('<text>id="foo"</text>'));
});

test('duplicate id reports E04_DUPLICATE_ID with exact line and dangling ref reports E13_DANGLING_REF', () => {
  const inner = [
    '<div id="dup">1</div>',
    '<div id="dup">2</div>',
    '<path class="cm" data-for-dr="nope" pathLength="1" />',
  ].join('\n');
  const toLC = makeLineIndex(inner);
  const res = namespaceIds(inner, 's1', 0);

  const dup = res.errors.find((e) => e.code === 'E04_DUPLICATE_ID');
  assert.ok(dup);
  assert.equal(toLC(dup.offset).line, 2);

  const dangling = res.errors.find((e) => e.code === 'E13_DANGLING_REF');
  assert.ok(dangling);
  assert.equal(toLC(dangling.offset).line, 3);
});
