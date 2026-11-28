import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 19 (block 2009–2012): soulbond, metalcraft and «… instead if …»
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}

test('soulbond: a pair lasts while you control both creatures', () => {
  const cards = {}; const logs = [];
  const mk = (id, o = {}) => (cards[id] = Object.assign({ id, zone: 'bf', ctl: 1, cre: true }, o));
  const G = { cards };
  const env = new Function('G', 'isCreature', 'log', 'cn', 'recomputeMods', 'AB', slice('function l19Partner(c) {', '// what the pair gets') + slice('function l19PairFx(c) {', '{ const _kw19 = eoeKw;') + '\nreturn { l19Partner, l19Unpaired, l19PairDo, l19PairFx };')(
    G, c => !!c.cre, m => logs.push(m), c => '#' + c.id, () => {}, c => c.ab || {});
  const a = mk(1, { ab: { l19Soul: true, l19PairKw: ['double strike'] } }), b = mk(2), c = mk(3);
  env.l19PairDo(a, b);
  assert.deepEqual([a.l19Pair, b.l19Pair], [2, 1]);
  assert.deepEqual(env.l19PairFx(b).kw, ['double strike'], 'both creatures get it');
  env.l19PairDo(a, c); assert.equal(c.l19Pair, undefined, 'a paired creature does not pair again');
  b.ctl = 2; assert.equal(env.l19Partner(a), null, 'another player gains control: no longer paired');
  assert.equal(a.l19Pair, null);
  b.ctl = 1; b.zone = 'bf'; env.l19PairDo(a, b); b.zone = 'gy'; assert.equal(env.l19Unpaired(a), true, 'it left the battlefield');
});

test('the soulbond and metalcraft lines are read', () => {
  const env = new Function('x26Trig', 'kwList', 'cdNum', 'FX_SING', 'parseAct', 'L15_TL', 'l19Instead',
    'const l19Flag = (a, k, v = true) => { a[k] = v; return x26Trig(a, { ev: "l19flag" }); };\n' + slice('function l19Self(a, n, type, p, t, kwTxt) {', '/* ---------- soulbond ---------- */') + slice('function l19Line(a, l) {', '{ const _el19 = eoeLine;') + '\nreturn l19Line;')(
    () => true, t => t.split(/,\s*| and /).filter(x => ['flying', 'double strike', 'lifelink', 'trample'].includes(x)), w => ({ three: 3, two: 2 })[w] || 0,
    w => w.replace(/s$/, ''), s => (/^\{2\}\{u\}: untap ~$/.test(s) ? { text: s, ops: [{ k: 'untapSelf' }] } : null), { v: 'creature' }, () => null);
  const a = { selfCond: [] };
  assert.equal(env(a, 'soulbond'), true); assert.equal(a.l19Soul, true);
  env(a, 'as long as ~ is paired with another creature, both creatures have double strike.'); assert.deepEqual(a.l19PairKw, ['double strike']);
  env(a, 'as long as ~ is paired with another creature, each of those creatures gets +1/+1.'); assert.deepEqual(a.l19PairPT, [1, 1]);
  env(a, 'as long as ~ is paired with another creature, each of those creatures has "{2}{u}: untap ~."'); assert.equal(a.l19PairActs.length, 1);
  env(a, '~ gets +2/+2 as long as you control three or more artifacts.');
  env(a, '~ has double strike as long as you control three or more artifacts.');
  env(a, 'as long as you control three or more artifacts, ~ gets +2/+2 and has flying.');
  env(a, '~ gets +1/+2 as long as you control a forest.');
  assert.deepEqual(a.selfCond.map(x => [x.cond, x.p, x.t, x.kw.join()]), [['l19n:3:artifact', 2, 2, ''], ['l19n:3:artifact', 0, 0, 'double strike'], ['l19n:3:artifact', 2, 2, 'flying'], ['l19n:1:forest', 1, 2, '']]);
  assert.equal(env(a, 'flying'), false);
});

test('«… instead if …»: one effect with two versions; the line before completes what is left out', () => {
  const same = new Function(slice('function l19SameShape(x, y) {', '// the two sentences arrive') + '\nreturn l19SameShape;')();
  assert.equal(same({ k: 'dmg', n: 2, f: 'any target' }, { k: 'dmg', n: 4, f: 'any target' }), true);
  assert.equal(same({ k: 'dmg', n: 2, f: 'any target' }, { k: 'dmg', n: 4, f: 'creature' }), false);
  assert.equal(same({ k: 'dmg', n: 2 }, { k: 'draw', n: 2 }), false);
  const prev = new Function(slice('function l19PrevLine(d, b) {', "{ const _ab19 = abOf;") + '\nreturn l19PrevLine;')();
  const d = { name: 'Galvanic Blast', oracle_text: 'Galvanic Blast deals 2 damage to any target.\nMetalcraft — Galvanic Blast deals 4 damage instead if you control three or more artifacts.' };
  assert.equal(prev(d, '~ deals 4 damage'), '~ deals 2 damage to any target');
  const ao = slice('{ const _ao19 = applyOp;', '/* ---------- lines ---------- */');
  assert.match(ao, /use = !!cdOk\(op\.l19Alt\.cnd, ctx\)/, 'the condition is checked when it resolves');
  assert.match(ao, /delete o\.l19Alt/, 'one target, chosen once');
});

test('«as long as you control N or more …» counts your permanents of that type', () => {
  const perms = [{ t: 'artifact' }, { t: 'artifact' }, { t: 'land' }];
  const env = new Function('permsOf', 'fxIs', 'fxCond', 'let r; { const _fc19 = fxCond; fxCond = function (cond, s, c) {\n' + slice("  if (typeof cond === 'string' && cond.startsWith('l19n:'))", '  return _fc19.apply(this, arguments);') + '  return _fc19.apply(this, arguments); }; r = fxCond; }\nreturn r;')(
    () => perms, (x, ts) => ts.includes(x.t), () => 'old');
  assert.equal(env('l19n:3:artifact', 1), false);
  perms.push({ t: 'artifact' }); assert.equal(env('l19n:3:artifact', 1), true);
  assert.equal(env('l19n:1:land', 1), true);
  assert.equal(env('lostLife', 1), 'old', 'other conditions go to the engine');
});
