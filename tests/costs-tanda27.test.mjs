import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 27: additional costs, responding to abilities, must attack, a person who dies in their own turn, easy 2009–2012 cards
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}

test('additional costs are read as costs, not as part of the effect', () => {
  const line = new Function('parseCost', slice('const L27_N = ', '{ const _el27 = eoeLine;') + '\nreturn l27CostLine;')(t => ({ generic: +t.replace(/\D/g, ''), pips: [] }));
  const cost = t => { const a = {}; const ok = line(a, 'as an additional cost to cast this spell, ' + t); return ok ? a.x26Add || a.choiceCost : null; };
  assert.deepEqual(cost('sacrifice an artifact or creature'), { k: 'l27', what: 'sac', n: 1, f: 'artifact or creature' });
  assert.deepEqual(cost('discard two cards'), { k: 'l27', what: 'discard', n: 2 });
  assert.deepEqual(cost('exile three creature cards from your graveyard'), { k: 'l27', what: 'gy', n: 3, f: 'creature' });
  assert.deepEqual(cost('pay x life'), { k: 'l27', what: 'life', n: 'x' });
  assert.equal(cost('discard a card or pay {2}').orPay.generic, 2);
  assert.equal(cost('sacrifice a creature or pay {4}'), null, 'that one has its own code');
  assert.equal(cost('behold a goblin'), null); assert.equal(line({}, 'draw a card'), false);
  assert.match(html, /if \(abOf\(d\)\.choiceCost\) __R/, 'also when it is cast for free');
});

test('a spell whose additional cost cannot be paid is not cast', async () => {
  const add = { k: 'l27', what: 'sac', n: 1, f: 'creature' }; const mine = []; const logs = [];
  const env = new Function('D', 'abOf', 'x26CanPayAdd', 'G', 'isBotSeat', 'asSeat', 'toast', 'log', 'pn', 'cn', '__R', 'ME',
    'let castSpell = async () => "cast";\n' + slice('function l27NoCast(s, c) {', '// the cheapest things') + slice('const l27Why = ', '{ const _up27 = userPlay;') + '\nreturn { castSpell, l27NoCast };')(
    c => c, c => c.ab, () => mine.length > 0, {}, () => true, (s, f) => f(), () => {}, t => logs.push(t), () => 'J', () => 'C', (m, g, v) => v, 0);
  const c = { name: 'C', ab: { x26Add: add } };
  assert.equal(await env.castSpell(1, c), false); assert.equal(logs.length, 1); mine.push(1); assert.equal(await env.castSpell(1, c), 'cast');
  mine.length = 0; assert.equal(env.l27NoCast(1, { ab: { x26Add: Object.assign({ orPay: {} }, add) } }), false, 'it can be paid with mana'); assert.equal(env.l27NoCast(1, { ab: {} }), false);
});

test('abilities: who is asked', () => {
  const aff = new Function('isCreature', slice('const l27Tg = ', 'const l27Ask = ') + '\nreturn l27Affects;')(c => !!c.cre);
  const ab = (t, ctx = {}) => ({ seat: 1, ctx, tg: [{ t }] });
  assert.equal(aff(0, ab({ pl: 0 })), true); assert.equal(aff(2, ab({ pl: 0 })), false);
  assert.equal(aff(0, ab({ id: 5, zone: 'bf', ctl: 0 })), true); assert.equal(aff(2, ab({ id: 5, zone: 'bf', ctl: 0 })), false);
  assert.equal(aff(0, ab({ id: 5, zone: 'gy', owner: 0 })), true);
  assert.equal(aff(2, ab({ id: 5, zone: 'bf', ctl: 1, cre: true }, { sacP: 0, src: { id: 9 } })), true, 'an activated ability on a creature of its own');
  assert.equal(aff(2, ab({ id: 5, zone: 'bf', ctl: 1, cre: true }, { src: { id: 9 } })), false, 'a trigger on its own creature: not asked');
  assert.equal(aff(0, ab(null)), false);
  assert.match(html, /respAb: true/); assert.match(html, /'pauseCounter', 'respAb'/); assert.match(html, /ck\('respAb'/);
});

test('abilities: after the responses, a target that left is not used', () => {
  const still = new Function('alive', 'log', 'cn', slice('const l27Tg = ', 'function l27Affects') + slice('function l27Still(ab) {', 'l23Flush = async') + '\nreturn l27Still;')(() => true, () => {}, () => '');
  const a = { zone: 'gy' }, b = { zone: 'bf' };
  assert.equal(still({ ops: ['x'], ctx: {}, tg: [{ t: a, z: 'bf' }] }), null);
  assert.deepEqual(still({ ops: ['x', 'y', 'z'], ctx: {}, tg: [{ t: a, z: 'bf' }, { t: b, z: 'bf' }, { t: null }] }), { ops: ['y', 'z'], pre: [b, null] });
});

test('creatures that must attack', () => {
  const G = { turnsTaken: 4, forceAttack: null }; const list = [{ n: 'must', ab: { mustAttack: true } }, { n: 'free', ab: {} }, { n: 'goad', ab: {}, goad: { by: 2 } }, { n: 'tapped', ab: { mustAttack: true }, tapped: true }, { n: 'token', ab: {}, l27MustT: 4 }, { n: 'held', ab: { mustAttack: true }, mods: { cantAtk: true } }];
  const must = new Function('G', 'permsOf', 'isCreature', 'hasKw', 'alive', 'AB', slice('function l27Must(s) {', 'const l27To = ') + '\nreturn l27Must;')(G, () => list, () => true, () => false, () => true, c => c.ab);
  assert.deepEqual(must(0).map(c => c.n), ['must', 'goad', 'token']);
  assert.equal(html.split('AB(c).mustAttack || c.l27MustT === G.turnsTaken || G.forceAttack === G.turnsTaken').length >= 3, true, 'bots too');
});

test('a person who dies does not stop the game', () => {
  const b = slice('Tanda 27, part 4', 'Tanda 27, part 5');
  assert.match(b, /modalPromise = function \(\) \{ return l27IsDead\(\) \? Promise\.resolve\(null\)/); assert.match(b, /const r = UI\.passRes; UI\.passRes = null; r\(\)/); assert.match(b, /if \(G && c && G\.stack === c\.id && c\.zone !== 'stack'\) G\.stack = null/);
});

test('easy sentences and static bonuses', () => {
  const PE = t => (t.startsWith('destroy target') ? [{ k: 'destroy' }] : t.startsWith('draw') ? [{ k: 'draw' }] : []);
  const kw = ['flying', 'lifelink', 'double strike', 'trample', 'first strike'];
  const s = new Function('KW_LIST', 'KW_ES', 'cdNum', slice('const l27F = ', '{ const _pe27d = parseEffects;') + '\nreturn l27Sent2;')(kw, {}, w => ({ three: 3, four: 4 })[w]);
  const k = t => (s(t, PE) || []).map(o => o.fn || o.k);
  assert.deepEqual(k('each player loses 3 life'), ['eachLose']); assert.deepEqual(k("destroy target creature with mana value 3 or less. it can't be regenerated"), ['destroy']); assert.deepEqual(k('you may destroy target creature with power 1 or less'), ['destroy']);
  assert.deepEqual(k('attacking creatures gain flying and lifelink until end of turn'), ['atkPump']); assert.deepEqual(k('you may sacrifice it. if you do, draw three cards'), ['l27May']); assert.deepEqual(k('tap all creatures target player controls'), ['l27Sleep']); assert.equal(s('draw a card', PE), null);
  const m = new Function('KW_LIST', slice('const l27KW = ', 'const L27_BLANK') + slice('function l27Mods(t) {', 'function l27Cond') + '\nreturn l27Mods;')(kw);
  assert.deepEqual(m('gets +1/+1 and has flying'), { p: 1, t: 1, kw: ['flying'] }); assert.deepEqual(m('has double strike'), { p: 0, t: 0, kw: ['double strike'] }); assert.equal(m('gets bigger'), null);
});
