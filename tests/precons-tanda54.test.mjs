import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const i = html.indexOf('   Tanda 54: precons, fifth big batch');
const block = i >= 0 ? html.slice(i, html.indexOf('</script>', i)) : '';

test('tanda 54 block exists after tanda 53 and before config.js', () => {
  assert.ok(i > html.indexOf('   Tanda 53'));
  assert.ok(i < html.indexOf('<script src="/config.js">'));
});

test('new costs and operations are defined', () => {
  for (const s of ['l54Rm:', 'l54Put:', 'l54Hand:', 'l54SacN:', 'l54GyTwo:', 'l54Heart:', "'l54PayX'", "'l54Do'", "'l54Pick'", "'l54Do2'", "'l54Pick2'", "'l54Do3'", "'l54Pick3'", "'l54Pick4'", "'l54Spite'", "'l54Lulu'", "'l54Neheb'", "'l54Genesis'"]) assert.ok(block.includes(s), s);
});

test('events are wrapped', () => {
  for (const s of ['_cp54 = l29CostP', '_mc54 = moveCard', '_ac54 = addCounters', '_xe54 = xEndStep', '_dc54 = drawCards', '_fe54 = fxEv', '_bt54 = beginTurn', '_sba54 = sba', '_dp54 = damagePlayer', '_dd54 = dealDamage', '_fa54 = fxAttackers', '_bs54 = botScry', '_ps54 = pickScry', '_co54 = actCondOk']) assert.ok(block.includes(s), s);
});

test('X costs that are not mana are recognised', () => {
  const src = block.slice(block.indexOf('const L54_XC'), block.indexOf('const l54XList'));
  const L = new Function(`const isCreature = () => true, isType = () => true, l42Typ = () => true, D = () => ({}); ${src}; return L54_XC;`)();
  const hit = p => L.some(([re]) => re.test(p));
  for (const p of ['sacrifice x treasures', 'exile x cards from your graveyard', 'tap x untapped knights you control', 'remove all +1/+1 counters from ~', 'sacrifice x other creatures']) assert.ok(hit(p), p);
  assert.ok(!hit('sacrifice a creature'));
});

test('the bot X replaces x in target filters (Aryel only destroys power X or less)', () => {
  const src = block.slice(block.indexOf('const l54XOps'), block.indexOf('\n', block.indexOf('const l54XOps')));
  const f = new Function(`${src}; return l54XOps;`)();
  assert.deepEqual(f([{ k: 'destroy', f: 'creature with power x or less' }], 2), [{ k: 'destroy', f: 'creature with power 2 or less' }]);
});

test('tanda 52 graveyard return honours a total power of 0 and «up to»', () => {
  assert.ok(html.includes('if (op.totalPow != null) { let tot = 0;'));
  assert.ok(html.includes("may: !!op.upTo, title: op.title,"));
});

test('block uses CRLF only', () => {
  assert.ok(!/[^\r]\n/.test(block));
});
