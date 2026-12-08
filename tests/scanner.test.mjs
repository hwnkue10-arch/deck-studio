import test from 'node:test';
import assert from 'node:assert/strict';
import { scanTopLevel } from '../cli/lib/html-scanner.mjs';
import { makeLineIndex } from '../cli/lib/diagnostics.mjs';

test('nested <section> and comment <section> are handled correctly', () => {
  const src = `
    <!-- <section>ignored in comment</section> -->
    <style>.a { color: red; }</style>
    <section data-steps="1">
      <div class="wrap">
        <section class="inner">nested content</section>
      </div>
    </section>
    <template class="slide-note">note line</template>
  `;
  const res = scanTopLevel(src);
  assert.equal(res.errors.length, 0);
  assert.equal(res.styles.length, 1);
  assert.ok(res.section);
  assert.ok(src.slice(res.section.innerStart, res.section.innerEnd).includes('<section class="inner">nested content</section>'));
  assert.equal(res.note.text, 'note line');
});

test('0 sections, 2 sections, and top-level <div> emit E06_FRAGMENT_SHAPE', () => {
  const zero = scanTopLevel('<style>.a{}</style>');
  assert.ok(zero.errors.some((e) => e.code === 'E06_FRAGMENT_SHAPE'));

  const two = scanTopLevel('<section>1</section><section>2</section>');
  assert.ok(two.errors.some((e) => e.code === 'E06_FRAGMENT_SHAPE'));

  const div = scanTopLevel('<div>bad</div><section>ok</section>');
  assert.ok(div.errors.some((e) => e.code === 'E06_FRAGMENT_SHAPE'));
});

test('CRLF line:col calculation is accurate', () => {
  const src = '<!-- ok -->\r\n<style>.a{}</style>\r\n   <div>bad</div>\r\n<section>ok</section>';
  const res = scanTopLevel(src);
  const toLC = makeLineIndex(src);
  const divErr = res.errors.find((e) => e.code === 'E06_FRAGMENT_SHAPE');
  assert.ok(divErr);
  const lc = toLC(divErr.offset);
  assert.equal(lc.line, 3);
  assert.equal(lc.col, 4);
});
