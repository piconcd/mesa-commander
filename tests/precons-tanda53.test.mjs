import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const i = html.indexOf('   Tanda 53: precons, fourth big batch');
const block = i >= 0 ? html.slice(i, html.indexOf('</script>', i)) : '';

test('tanda 53 block exists after tanda 52 and before config.js', () => {
  assert.ok(i > html.indexOf('   Tanda 52'));
  assert.ok(i < html.indexOf('<script src="/config.js">'));
});

test('new effects are mapped to operations', () => {
  for (const s of ["'l53Any'", "'l53Do'", "'l53Pick'", "'l53Do2'", "'l53Pick2'", "'l53Pick3'", "'l53Lurk'", "'l53CtrOne'", "'l53MonarchOpp'"]) assert.ok(block.includes(s), s);
});

test('upkeep, end step, zone changes, costs, damage and combat are wrapped', () => {
  for (const s of ['_bt53 = beginTurn', '_xe53 = xEndStep', '_mc53 = moveCard', '_mc53c = moveCard', '_mc53d = moveCard', '_fc53 = fullCost', '_dm53 = l46DmgMod', '_dc53 = doCombat']) assert.ok(block.includes(s), s);
});

test('prime check used by Zimone', () => {
  const src = block.slice(block.indexOf('const l53Prime'), block.indexOf('\n', block.indexOf('const l53Prime')));
  const f = new Function(`${src}; return l53Prime;`)();
  assert.deepEqual([1, 2, 3, 4, 5, 9, 11, 12].map(f), [false, true, true, false, true, false, true, false]);
});

test('tanda 52 reads the monarch from each player (Queen Marchesa)', () => {
  const j = html.indexOf('   Tanda 52');
  const b52 = html.slice(j, html.indexOf('   Tanda 53'));
  assert.ok(!/G\.monarch\b/.test(b52));
  assert.ok(b52.includes('q.monarch && i !== s'));
});

test('block uses CRLF only', () => {
  assert.ok(!/[^\r]\n/.test(block));
});
