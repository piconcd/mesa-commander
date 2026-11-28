import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 20: cards of the decks that come with the app
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}

test('the lines are read', () => {
  const flags = [];
  const env = new Function('x26Trig', 'x26PlainAct', 'X26_ACTKEY', 'L20_COL', 'const l20Flag = (a, k, v = true) => { a[k] = v; return x26Trig(a, { ev: "l20flag" }); };\n' + slice('function l20Line(a, l) {', '{ const _el20 = eoeLine;') + '\nreturn l20Line;')(
    (a, t) => { flags.push(t.ev); return true; }, o => Object.assign({ generic: 0, pips: [], ops: [], cond: {} }, o), 0, { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' });
  const a = () => ({ acts: [], combatDmg: [] });
  const g = a(); env(g, "as long as your devotion to black and red is less than seven, ~ isn't a creature."); assert.deepEqual(g.devotionNC, ['B', 'R']);
  const n = a(); env(n, 'whenever you discard a card, exile that card from your graveyard.'); assert.equal(n.necroDiscard, true);
  const c = a(); env(c, '{2}{g}{g}, {t}: add six {g}. spend this mana only to cast creature spells or activate abilities of creatures.'); assert.deepEqual(c.acts[0].ops[0], { k: 'x26Mana', n: 6, cols: ['G'], cre: true, note: 'solo para criaturas' });
  const t = a(); env(t, "as long as ~ is attacking, creatures can't block unless their controller pays {1} for each of those creatures."); assert.equal(t.l20Tithes, 1);
  const p = a(); env(p, 'pay {e}{e}{e}: target creature blocks this turn if able.'); assert.deepEqual(p.acts[0].xc, [{ k: 'energy', n: 3 }]);
  const q = a(); env(q, 'whenever ~ deals combat damage to an opponent, it deals that much damage to target planeswalker that player controls.'); assert.deepEqual(q.combatDmg, [{ k: 'l20QBpw' }]);
  assert.equal(env(a(), 'flying'), false);
  assert.ok(flags.length >= 1);
});

test('the sentences are read', () => {
  const env = new Function(slice('function l20Sentence(t) {', '{ const _pe20 = parseEffects;') + '\nreturn l20Sentence;')();
  assert.deepEqual(env('it deals 1 damage to you'), [{ k: 'l20DmgYou', n: 1 }]);
  assert.deepEqual(env('put a coin counter on another target creature'), [{ k: 'l20Coin' }]);
  assert.deepEqual(env("return all nonland permanents to their owners' hands. if you return four or more nontoken permanents you control this way, you may put a permanent card from your hand onto the battlefield"), [{ k: 'l20Flood' }]);
  assert.equal(env('draw a card'), null);
});

test('Archangel of Tithes: blockers cost {1} each; the ones you cannot pay for do not block', () => {
  const logs = [], paid = [];
  const G = { turnsTaken: 4 };
  const angel = { id: 9, zone: 'bf', atk: 2, ab: { l20Tithes: 1 } };
  let mana = 1;
  const env = new Function('G', 'AB', 'permsOf', 'isCreature', 'canBlock', 'log', 'cn', 'pn', 'solve', 'pay', 'toastTo', slice('function l20BlockTax(atks) {', '{ const _ab20 = aiBlocks;') + '\nreturn l20FixBlocks;')(
    G, c => c.ab || {}, () => [], () => true, () => true, m => logs.push(m), c => '#' + c.id, () => 'P2', (s, cost) => (cost.generic <= mana ? { n: cost.generic } : null), (s, sol) => paid.push(sol.n), () => {});
  const r = { 1: 9, 2: 9 }; env(2, [angel], r, false);
  assert.equal(Object.keys(r).length, 1, 'only one blocker can be paid for');
  assert.deepEqual(paid, [1]);
});

test('the new wrappers are installed', () => {
  for (const w of ['moveCard', 'recomputeMods', 'manaOf', 'l15ProtFrom', 'damagePlayer', 'aiBlocks', 'userBlocks', 'eoeLine', 'lotrActCond', 'parseEffects'])
    assert.match(html, new RegExp(`const _[a-z0-9]+20 = ${w}; ${w} = (?:async )?function`), w);
  assert.match(html, /CHGEN\.l20Neyam = function\*/);
});

test('an attacking token sacrificed when attackers are tapped does not break the combat log', () => {
  assert.ok(html.includes('const direct = byDef[d].filter(id => G.cards[id] && !attacks.some(a => a.id === id && a.pw != null)); /* a token can be sacrificed'));
});
