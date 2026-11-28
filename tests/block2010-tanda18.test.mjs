import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 18 (block 2009–2012): landwalk, level up, Innistrad werewolves
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}

test('landwalk: no blocks while the defender controls a land of that type', () => {
  const lands = { 2: [{ type: 'Basic Land — Island' }], 3: [{ type: 'Basic Land — Forest' }] };
  const env = new Function('hasKw', 'permsOf', 'isLand', 'isType', slice('const L18_WALK =', 'for (const k of Object.keys(L18_WALK))') + slice('function l18Walked(b, a) {', '{ const _cb18 = canBlock;') + '\nreturn l18Walked;')(
    (c, k) => (c.kw || []).includes(k), s => lands[s] || [], () => true, (c, t) => new RegExp('\\b' + t + '\\b', 'i').test(c.type));
  const boa = { kw: ['islandwalk'] };
  assert.equal(env({ ctl: 2 }, boa), 'islandwalk');
  assert.equal(env({ ctl: 3 }, boa), null);
  assert.equal(env({ ctl: 2 }, { kw: [] }), null);
  assert.match(html, /for \(const k of Object\.keys\(L18_WALK\)\) if \(!KW_LIST\.includes\(k\)\) KW_LIST\.push\(k\);/);
});

const ESCORT = { name: 'Caravan Escort', oracle_text: 'Level up {2} ({2}: Put a level counter on this. Level up only as a sorcery.)\nLEVEL 1-4\n2/2\nLEVEL 5+\n5/5\nFirst strike', power: '1', toughness: '1', kw: ['Level up', 'First strike'] };
const levelEnv = () => new Function(slice('const L18_SPLIT = new WeakMap()', '// the card at level 0 reads') + '\nreturn { l18Split, l18BaseDef, l18MkLv, l18LvName, l18Kw };')();

test('level up: the level blocks of the card text', () => {
  const env = levelEnv();
  const sp = env.l18Split(ESCORT);
  assert.deepEqual(sp.br.map(b => [b.min, b.max, b.pt.join('/'), b.lines.join('|')]), [[1, 4, '2/2', ''], [5, 999, '5/5', 'First strike']]);
  assert.equal(env.l18Split({ name: 'Grizzly Bears', oracle_text: '' }), null);
  assert.equal(env.l18Split({ name: 'Bear', oracle_text: 'LEVEL 1-2\n2/2', l18Of: 'X' }), null, 'the versions are not split again');
});

test('level up: each version has its own power, toughness and keywords', () => {
  const env = levelEnv(); const sp = env.l18Split(ESCORT);
  const base = env.l18BaseDef(ESCORT, sp);
  assert.equal(base.oracle_text, 'Level up {2} ({2}: Put a level counter on this. Level up only as a sorcery.)');
  assert.deepEqual(base.kw, ['Level up'], 'no first strike at level 0');
  const top = env.l18MkLv(ESCORT, sp.br[1]);
  assert.deepEqual([top.name, top.power, top.toughness, top.l18Of], ['Caravan Escort (nivel 5+)', '5', '5', 'Caravan Escort']);
  assert.deepEqual(top.kw, ['Level up', 'First strike']);
  assert.deepEqual(env.l18MkLv(ESCORT, sp.br[0]).kw, ['Level up']);
  assert.equal(env.l18LvName('X', { min: 2, max: 4 }), 'X (nivel 2-4)');
});

test('the level up, werewolf and Mayor of Avabruck lines are read', () => {
  const flags = [];
  const env = new Function('parseCost', 'x26Trig', 'const l18Flag = (a, k, v = true) => { a[k] = v; return x26Trig(a, { ev: "l18flag" }); };\n' + slice('function l18Line(a, l) {', '{ const _el18 = eoeLine;') + '\nreturn l18Line;')(
    () => ({ generic: 2, pips: [['W']] }), (a, t) => { flags.push(t.ev); return true; });
  const a = { acts: [], anthems: [] };
  assert.equal(env(a, 'level up {2}{w}'), true);
  assert.deepEqual([a.acts[0].generic, a.acts[0].cond, a.acts[0].ops], [2, { sorcery: true, l18Lv: true }, [{ k: 'l18LvlUp' }]]);
  env(a, 'at the beginning of each upkeep, if no spells were cast last turn, transform ~.'); assert.equal(a.l18WolfF, true);
  env(a, 'at the beginning of each upkeep, if a player cast two or more spells last turn, transform ~.'); assert.equal(a.l18WolfB, true);
  env(a, "each other creature you control that's a werewolf or a wolf gets +1/+1."); assert.deepEqual(a.anthems[0], { p: 1, t: 1, other: true, f: 'werewolf or wolf', kw: [] });
  assert.equal(env(a, 'flying'), false);
  assert.deepEqual(flags, ['l18flag', 'l18flag']);
});

test('werewolves count the spells of the previous turn', () => {
  const src = slice('{ const _bt18 = beginTurn;', '/* ---------- lines ---------- */');
  assert.match(src, /G\.l18Had/, 'not on the first turn of the game');
  assert.match(src, /AB\(c\)\.l18WolfF && st\.total === 0/);
  assert.match(src, /AB\(c\)\.l18WolfB && st\.max >= 2/);
  assert.ok(src.indexOf('q.castThisTurn') < src.indexOf('_bt18.apply'), 'counted before the new turn resets the counters');
});
