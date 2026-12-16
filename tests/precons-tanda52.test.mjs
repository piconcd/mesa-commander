import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const i = html.indexOf('   Tanda 52: precons, third big batch');
const block = i >= 0 ? html.slice(i, html.indexOf('</script>', i)) : '';

test('tanda 52 block exists after tanda 51 and before config.js', () => {
  assert.ok(i > html.indexOf('   Tanda 51'));
  assert.ok(i < html.indexOf('<script src="/config.js">'));
});

test('new effects are mapped to operations', () => {
  for (const s of ["'l52N'", "'l52Each'", "'l52Dig'", "'l52GyRet'", "'l52GyToLib'", "'l52MostLandsSac'", "'l52Explorer'", "'l52LoseOrSac'", "'l52Party'", "'l52Top'", "'l52PerOpp'", "'l52Mode'", "'l52Act'"]) assert.ok(block.includes(s), s);
});

test('gates choose a color like the Thriving lands', () => {
  assert.ok(block.includes("as ~ enters, choose a color other than (white|blue|black|red|green)"));
  assert.ok(block.includes("l31Flag(a, 'l49Thrive', L49_CW[m[1]])"));
});

test('party size counts each role with a different creature', () => {
  const src = block.slice(block.indexOf('const L52_ROLES'), block.indexOf('const l52Delirium'));
  const types = { a: ['cleric', 'rogue'], b: ['cleric'], c: ['wizard'] };
  const f = new Function('permsOf', 'isCreature', 'l42Typ', `${src}; return l52Party;`)(s => s.map(id => ({ id })), () => true, (c, t) => types[c.id].includes(t));
  assert.equal(f(['a', 'b', 'c']), 3);
  assert.equal(f(['a']), 1);
  assert.equal(f(['a', 'b']), 2);
});

test('upkeep, end step, zone changes, costs and blocks are wrapped', () => {
  for (const s of ['_bt52 = beginTurn', '_xe52 = xEndStep', '_mc52 = moveCard', '_mc52c = moveCard', '_sa52 = sacrifice', '_fc52 = fullCost', '_cb52 = canBlock', '_ef52 = ewForbidden', '_kw52 = eoeKw', '_ac52 = addCounters']) assert.ok(block.includes(s), s);
});

test('block uses CRLF only', () => {
  assert.ok(!/[^\r]\n/.test(block));
});
