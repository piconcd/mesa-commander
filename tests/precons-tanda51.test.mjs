import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const i = html.indexOf('   Tanda 51: precons, the «easy» cards');
const block = i >= 0 ? html.slice(i, html.indexOf('</script>', i)) : '';

test('tanda 51 block exists after tanda 50 and before config.js', () => {
  assert.ok(i > html.indexOf('   Tanda 50'));
  assert.ok(i < html.indexOf('<script src="/config.js">'));
});

test('the sacrificed permanent is remembered for «equal to the sacrificed creature» effects', () => {
  for (const s of ['_sa51 = sacrifice', 'G.l51Sac = {', "\"~ deals damage equal to the sacrificed artifact's mana value to any target\"", "\"you gain life equal to the sacrificed creature's toughness\""]) assert.ok(block.includes(s), s);
});

test('new effects are mapped to operations', () => {
  for (const s of ["'l51Any'", "'l51RetAll'", "'l51Elspeth'", "'l51Dig'", "'l51GyExile'", "'l51Valk'", "'l51GyPick'", "'l51Requiem'", "'l51Squire'", "'l51CFT'", "'l51MayDraw'"]) assert.ok(block.includes(s), s);
});

test('cost changes: reductions on your spells and taxes on opponents', () => {
  const src = block.slice(block.indexOf('{ const _fc51 = fullCost;'), block.indexOf('}; }', block.indexOf('{ const _fc51 = fullCost;')) + 4);
  const cards = { w: { ab: { l51Less: 'flyCre' } }, a: { ab: { l51TaxAE: true } } };
  const G = { turnsTaken: 3 };
  const env = { G, isLand: () => false, D: c => c.d, AB: c => c.ab, permsOf: s => (s === 1 ? [cards.w] : [cards.a]), oppsOf: () => [2] };
  const f = new Function(...Object.keys(env), 'base', `let fullCost = base; ${src}; return fullCost;`)(...Object.values(env), () => ({ generic: 3 }));
  assert.equal(f({ d: { type_line: 'Creature — Angel', oracle_text: 'Flying' }, zone: 'hand' }, 1).generic, 2);
  assert.equal(f({ d: { type_line: 'Artifact', oracle_text: '' }, zone: 'hand' }, 1).generic, 5);
});

test('lord effects cannot loop on themselves', () => {
  assert.ok(block.includes('let l51Busy = false;'));
  assert.ok(block.includes('finally { l51Busy = false; }'));
});

test('block uses CRLF only', () => {
  assert.ok(!/[^\r]\n/.test(block));
});
