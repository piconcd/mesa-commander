import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 32: cards that were read whole but did only part of their text
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));

test('a text whose sentences were lost is read sentence by sentence, but not when a sentence depends on the one before', () => {
  const seen = []; const base = s => { seen.push(s); if (/\. /.test(s)) return [{ k: 'only' }]; return [{ k: s.split(' ')[0] }]; };
  const f = run({ base }, 'let parseEffects = base;\n' + slice('const L32_LINK =', '\n/* ---------- Tanda 32: card by card') + '\nreturn parseEffects;');
  assert.deepEqual(f('destroy target creature. surveil 1').map(o => o.k), ['destroy', 'surveil']);
  assert.deepEqual(f('exile target creature. return it to the battlefield').map(o => o.k), ['only'], '«it» depends on the sentence before');
  assert.deepEqual(f('draw a card').map(o => o.k), ['draw']);
});

test('«can\'t be blocked by more than one creature» keeps only the first blocker', () => {
  const G = { cards: { 1: { id: 1, ab: { l32One: true }, ctl: 0 }, 2: { id: 2, ab: {}, ctl: 0 } } }; const toasts = [];
  const f = run({ G, AB: c => c.ab, permsOf: () => [], l28NP: () => null, isBotSeat: s => s === 1, toast: t => toasts.push(t), D: () => ({ name: 'Rocksteady' }) }, slice('const l32OneBlk =', '{ const _ab32 = aiBlocks;') + '\nreturn l32OneFix;');
  assert.deepEqual(f({ 10: 1, 11: 1, 12: 2, 13: 2 }, 1), { 10: 1, 12: 2, 13: 2 }); f({ 10: 1, 11: 1 }, 0); assert.equal(toasts.length, 1);
});

test('the cards that need rules the engine does not have say so', () => {
  for (const n of ['H.M.S. Bounty, Unlikely Timeship', "Warrior's Blades", 'Supper for Spiders', "Glen Elendra's Answer", 'Hama, the Bloodbender']) assert.ok(html.includes(`'${n.replace(/'/g, "\\'")}'`) || html.includes(`"${n}"`), n);
  assert.ok(!/L31_PEND\.add[^\n]*White Lotus Hideout/.test(html), 'White Lotus Hideout works (deck of Iroh)');
});

test('the sentences fixed one by one are in the table', () => {
  for (const t of ['exile target creature or spacecraft. its controller may search their library', 'double your life total. draw cards equal to the number of cards in your hand', 'target opponent sacrifices a creature or planeswalker with the greatest mana value', 'create a lander token. at the beginning of the end step on your next turn, sacrifice that token', 'tap target creature. put twice x stun counters on it']) assert.ok(html.includes(t), t);
  assert.match(html, /let l29CantPrev = /); assert.match(html, /let l31Max = /);
});

test('activated abilities that cost less for each counter or each permanent', () => {
  const lt = slice("  if ((m = t.match(/^(\\{[^:]+?): (.+?)\\. this ability costs \\{(\\d+)\\} less to activate for each", '\n');
  assert.match(lt, /l32: 'ctr', kind: ctr\[1\]/); assert.match(lt, /l32: 'np', np/);
});
