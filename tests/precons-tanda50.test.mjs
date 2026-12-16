import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const i = html.indexOf('   Tanda 50: precons, second big batch');
const block = i >= 0 ? html.slice(i, html.indexOf('</script>', i)) : '';

test('tanda 50 block exists after tanda 49 and before config.js', () => {
  assert.ok(i > html.indexOf('   Tanda 49'));
  assert.ok(i < html.indexOf('<script src="/config.js">'));
});

test('activated abilities with {X} are read and the bots choose X', () => {
  for (const s of ['_pa50 = parseAct', '_ac50 = actCost', '_ua50 = userActivate', 'l50TakeX', 'l50MaxX', "'Steel Hellkite': l50HellAi"]) assert.ok(block.includes(s), s);
});

test('new effects are mapped to operations', () => {
  for (const s of ["'l50OStone'", "'l50Home'", "'l50Keep'", "'l50One'", "'l50TF'", "'l50Dockside'", "'l50HandWipe'", "'l50Absent'", "'l50Harvest'", "'l50Windgrace'"]) assert.ok(block.includes(s), s);
});

test('Hooded Horror cannot be blocked by the player with the most creatures', () => {
  const canBlock = () => true; const permsOf = s => (s === 2 ? [1, 2] : [1]); const isCreature = () => true; const aliveSeats = () => [1, 2, 3];
  const AB = c => c.ab || {}; const P = c => c.p;
  const src = block.slice(block.indexOf('{ const _cb50 = canBlock;'), block.indexOf('}; }', block.indexOf('{ const _cb50 = canBlock;')) + 4);
  const f = new Function('canBlock', 'permsOf', 'isCreature', 'aliveSeats', 'AB', 'P', `let cb = canBlock; ${src.replace(/canBlock/g, 'cb')}; return cb;`)(canBlock, permsOf, isCreature, aliveSeats, AB, P);
  const a = { ab: { l50Hooded: true } };
  assert.equal(f({ ctl: 2 }, a), false);
  assert.equal(f({ ctl: 3 }, a), true);
});

test('block uses CRLF only', () => {
  assert.ok(!/[^\r]\n/.test(block));
});
