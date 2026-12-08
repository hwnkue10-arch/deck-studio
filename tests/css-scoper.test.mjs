import test from 'node:test';
import assert from 'node:assert/strict';
import { scopeCss } from '../cli/lib/css-scoper.mjs';

test('content: "}" and "}" inside comments do not break scoping of multiple rules', () => {
  const css = `
    /* comment with } brace */
    .a::after { content: "}"; color: red; }
    .b { color: blue; }
  `;
  const res = scopeCss(css, { slideId: 's1', definedIds: new Set() });
  assert.equal(res.errors.length, 0);
  assert.ok(res.css.includes('section[data-slide-id="s1"] .a::after'));
  assert.ok(res.css.includes('section[data-slide-id="s1"] .b'));
});

test('@media nested rules receive slide prefix', () => {
  const css = `@media (max-width: 1200px) { .box { padding: 10px; } }`;
  const res = scopeCss(css, { slideId: 'm1', definedIds: new Set() });
  assert.equal(res.errors.length, 0);
  assert.ok(res.css.includes('@media (max-width: 1200px)'));
  assert.ok(res.css.includes('section[data-slide-id="m1"] .box'));
});

test('@keyframes pulse is hoisted and animation references are renamed', () => {
  const css = `
    .dot { animation: pulse 1s infinite; }
    @keyframes pulse { from { opacity: 0; } to { opacity: 1; } }
  `;
  const res = scopeCss(css, { slideId: 'a', definedIds: new Set() });
  assert.equal(res.errors.length, 0);
  assert.ok(res.hoisted.includes('@keyframes s_a__pulse'));
  assert.ok(res.css.includes('s_a__pulse 1s infinite'));
  assert.ok(!res.css.includes('@keyframes'));
});

test(':root, section.dark, and section[data-step="2"] .x are scoped properly', () => {
  const css = `
    :root { --x: 1; }
    section.dark { background: #000; }
    section[data-step="2"] .x { opacity: 1; }
  `;
  const res = scopeCss(css, { slideId: 'arch', definedIds: new Set() });
  assert.equal(res.errors.length, 0);
  assert.ok(res.css.includes('section[data-slide-id="arch"] { --x: 1; }'));
  assert.ok(res.css.includes('section[data-slide-id="arch"].dark { background: #000; }'));
  assert.ok(res.css.includes('section[data-slide-id="arch"][data-step="2"] .x { opacity: 1; }'));
});

test('defined #id is rewritten, undefined #id and [href="#bus"] are preserved', () => {
  const css = `
    #bus { stroke: red; }
    #other { stroke: blue; }
    a[href="#bus"] { color: green; }
    .shape { fill: url(#bus); }
  `;
  const res = scopeCss(css, { slideId: 'a', definedIds: new Set(['bus']) });
  assert.equal(res.errors.length, 0);
  assert.ok(res.css.includes('section[data-slide-id="a"] #s_a__bus'));
  assert.ok(res.css.includes('section[data-slide-id="a"] #other'));
  assert.ok(res.css.includes('a[href="#bus"]'));
  assert.ok(res.css.includes('url(#s_a__bus)'));
});

test('forbidden global rules emit E03_GLOBAL_CSS and nesting emits E09_CSS_NESTING', () => {
  const resGlobal = scopeCss(`
    body { margin: 0; }
    @import url("x.css");
    @font-face { font-family: X; }
  `, { slideId: 'a', definedIds: new Set() });
  const codes = resGlobal.errors.map((e) => e.code);
  assert.equal(codes.filter((c) => c === 'E03_GLOBAL_CSS').length, 3);

  const resNest = scopeCss(`.parent { .child { color: red; } }`, { slideId: 'a', definedIds: new Set() });
  assert.ok(resNest.errors.some((e) => e.code === 'E09_CSS_NESTING'));
});
