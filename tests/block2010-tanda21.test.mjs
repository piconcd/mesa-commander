import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 21 (block 2009–2012): annihilator, rebound, unleash, bloodthirst, multikicker, scavenge, detain and quests
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}

test('the lines of the new mechanics are read', () => {
  const env = new Function('x26Trig', 'parseCost', 'parseAct', 'parseEffects', 'KW_LIST',
    'const l21Flag = (a, k, v = true) => { a[k] = v; return x26Trig(a, { ev: "l21flag" }); };\n' + slice('function l21Line(a, l) {', '{ const _el21 = eoeLine;') + '\nreturn l21Line;')(
    () => true, () => ({ generic: 2, pips: [['B']] }), t => ({ text: t, ops: [{ k: /elemental/.test(t) ? 'l21Zektar' : 'gain' }], rmCtr: {} }), () => [{ k: 'selfCtrKind' }], ['trample']);
  const a = { attack: [], gyActs: [], acts: [] };
  assert.equal(env(a, 'annihilator 2'), true); assert.deepEqual(a.attack, [{ k: 'l21Annih', n: 2 }]);
  assert.equal(env(a, 'bloodthirst 3'), true); assert.equal(a.l21Blood, 3);
  env(a, 'unleash'); env(a, 'rebound'); assert.ok(a.l21Unleash && a.l21Rebound);
  env(a, '~ has trample as long as it has a +1/+1 counter on it.'); assert.deepEqual(a.selfCond[0], { cond: 'l21p1', p: 0, t: 0, kw: ['trample'] });
  env(a, 'scavenge {2}{b}'); assert.equal(a.gyActs[0].x26cond.sorcery, true, 'only as a sorcery');
  env(a, '~ enters with a +1/+1 counter on it for each time it was kicked.'); assert.ok(a.l21KickP1);
  env(a, 'remove three quest counters from ~ and sacrifice it: you gain 8 life.');
  assert.match(a.acts[0].text, /^remove three quest counters from ~, sacrifice ~: /);
  assert.equal(env(a, 'flying'), false);
});

test('bloodthirst and multikicker counters when it enters', () => {
  const G = { turnsTaken: 5, l21Res: 9, p: [{ l21HurtT: 5 }, {}, {}] };
  const enter = new Function('G', 'AB', 'addCounters', 'log', 'cn', 'seatOps', 'D',
    slice('const l21OppHurt =', '/* ---------- entering') + slice('function l21Enter(c) {', '{ const _oe21 = onEnter;') + '\nreturn l21Enter;')(
    G, c => c.ab, (c, n) => { c.p1 = (c.p1 || 0) + n; return n; }, () => {}, () => '', () => {}, () => ({}));
  const mk = o => Object.assign({ id: 9, ctl: 1, ab: {} }, o);
  let c = mk({ ab: { l21Blood: 2 } }); enter(c); assert.equal(c.p1, 2, 'player 0 was dealt damage this turn');
  c = mk({ ctl: 0, ab: { l21Blood: 2 } }); enter(c); assert.equal(c.p1, undefined, 'damage dealt to you does not count');
  G.p[0].l21HurtT = 4; c = mk({ ab: { l21Blood: 2 } }); enter(c); assert.equal(c.p1, undefined, 'damage of another turn');
  c = mk({ kickN: 3, ab: { l21KickP1: true } }); enter(c); assert.equal(c.p1, 3);
  c = mk({ id: 8, kickN: 3, ab: { l21KickP1: true } }); enter(c); assert.equal(c.p1, undefined, 'it did not enter by resolving');
});

test('rebound only when it was cast from the hand; the card waits for the next upkeep of its controller', () => {
  const G = { cards: {} };
  const run = new Function('G', 'AB', 'D', 'L21_IS', 'permsOf', 'log', 'cn', 'pn', 'resolveSpell', slice('{ const _rs21 = resolveSpell;', '{ const _cs21 = castSpell;') + '\nreturn resolveSpell;')(
    G, c => c.ab, () => ({}), () => true, () => [], () => {}, () => '', () => '', (s, c) => { c.zone = c.fbExile ? 'exile' : 'gy'; c.fbExile = false; });
  const a = { id: 1, cdFrom: 'hand', ab: { l21Rebound: true } }; run(1, a);
  assert.equal(a.zone, 'exile'); assert.deepEqual(G.l21Reb, [{ id: 1, s: 1 }]);
  const b = { id: 2, cdFrom: 'exile', ab: { l21Rebound: true } }; run(1, b);
  assert.equal(b.zone, 'gy', 'cast from exile with rebound: no second rebound'); assert.equal(G.l21Reb.length, 1);
  const c = { id: 3, cdFrom: 'hand', ab: {} }; run(1, c); assert.equal(c.zone, 'gy');
});

test('detain lasts until the next turn of the player who detained it', () => {
  const c = { id: 1, zone: 'bf', ctl: 2 }; const G = {};
  const env = new Function('G', 'permsAll', 'alive', 'recomputeMods', 'log', 'pn', 'cn', 'beginTurn',
    slice('const l21Detained =', 'const l21DetOk =') + slice('{ const _bt21 = beginTurn;', '/* ---------- moving cards: detain ends') + '\nreturn { l21Detained, l21DetainDo, beginTurn };')(
    G, () => [c], s => s !== 3, () => {}, () => {}, () => '', () => '', () => {});
  env.l21DetainDo(1, c); env.l21DetainDo(0, c); assert.equal(env.l21Detained(c), true);
  env.beginTurn(1); assert.equal(env.l21Detained(c), true, 'player 0 detained it too');
  env.beginTurn(2); assert.equal(env.l21Detained(c), true, 'the turn of its controller does not end it');
  env.beginTurn(0); assert.equal(env.l21Detained(c), false);
  assert.match(html, /const _mo21 = manaOf; manaOf = function \(c\) \{ if \(G && \(l21Detained\(c\)/, 'mana abilities are activated abilities');
});

test('annihilator: the defending player chooses, and only when there is a choice', () => {
  const CHGEN = {}, CHWHO = {}; const perms = { 2: [{ id: 1 }, { id: 2 }, { id: 3 }] }; const done = [];
  new Function('CHGEN', 'CHWHO', 'alive', 'permsOf', 'chTitle', 'chSacDo', 'l21AiSac', slice('CHGEN.l21Annih =', '/* ---------- Consuming Vapors'))(
    CHGEN, CHWHO, () => true, s => perms[s], () => 'x', (s, picks) => done.push(picks.length), () => l => l);
  assert.deepEqual(CHWHO.l21Annih(1, { n: 2 }, { def: 2 }), [2]);
  assert.deepEqual(CHWHO.l21Annih(1, { n: 3 }, { def: 2 }), [], 'everything is sacrificed');
  const g = CHGEN.l21Annih(1, { n: 2 }, { def: 2 }); const q = g.next().value;
  assert.deepEqual([q.o, q.n], [2, 2]); g.next(q.list.slice(0, 2)); assert.deepEqual(done, [2]);
});

test('«activate only if …» conditions are checked', () => {
  const G = { turnsTaken: 3, p: [{}, { fxDiedT: 2, fxDiedN: 1 }] }; let lands = 3;
  const only = new Function('G', 'P', 'cdNum', 'oppsOf', 'alive', 'permsOf', 'isLand', slice('function l21OnlyIf(text, c, s) {', '{ const _ac21 = actCondOk;') + '\nreturn l21OnlyIf;')(
    G, c => c.p, w => ({ four: 4 })[w] || 0, () => [1], () => true, () => Array(lands).fill(1), () => true);
  const quest = 'x: y. Activate only if this enchantment has four or more quest counters on it.';
  assert.equal(only(quest, { cnt: { quest: 3 } }, 0), false); assert.equal(only(quest, { cnt: { quest: 4 } }, 0), true);
  assert.equal(only("Activate only if this creature's power is 4 or greater.", { p: 3 }, 0), false);
  assert.equal(only('activate only if an opponent controls four or more lands.', {}, 0), false); lands = 4;
  assert.equal(only('activate only if an opponent controls four or more lands.', {}, 0), true);
  assert.equal(only('activate only if a creature died this turn.', {}, 0), false); G.p[1].fxDiedT = 3;
  assert.equal(only('activate only if a creature died this turn.', {}, 0), true);
  assert.equal(only('{t}: draw a card.', {}, 0), null); assert.equal(only('activate only if the moon is full.', {}, 0), null, 'unknown conditions are left to the engine');
});
