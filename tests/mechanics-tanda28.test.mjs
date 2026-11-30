import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 28: mechanics of 2009–2012 and 2019–2022, the general grammar and the conditions of «at the beginning of …, if …»
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const COMMON = {
  isCreature: c => c.t.includes('creature'), isType: (c, t) => c.t.includes(t), isLand: c => c.t.includes('land'), isPW: c => c.t.includes('planeswalker'), hasKw: (c, k) => (c.kw || []).includes(k), P: c => c.p || 0, T: c => c.to || 0,
  D: c => ({ type_line: c.tl || '', colors: c.col || [], cmc: c.mv || 0 }), l27Is: (c, s) => (c.sub || []).includes(s), L28_COL: { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }
};
const NPCODE = slice('const L28_SUB = new Set(', '/* ---------- amounts ---------- */');
function np() { return new Function(...Object.keys(COMMON), NPCODE + '\nreturn l28NP;')(...Object.values(COMMON)); }

test('noun phrases: who they match', () => {
  const N = np(); const c = (o = {}) => Object.assign({ zone: 'bf', ctl: 1, owner: 1, t: ['creature'], cnt: {}, id: 1 }, o); const ok = (t, x, src) => N(t).f(x, 1, src);
  assert.equal(ok('creature you control', c()), true); assert.equal(ok('creature an opponent controls', c()), false); assert.equal(ok("creature you don't control", c({ ctl: 2 })), true);
  assert.equal(ok('attacking creature with flying', c({ atk: 2, kw: ['flying'] })), true); assert.equal(ok('attacking creature with flying', c({ atk: 2 })), false);
  assert.equal(ok('other humans you control', c({ sub: ['human'] }), { id: 1 }), false); assert.equal(ok('other humans you control', c({ sub: ['human'], id: 2 }), { id: 1 }), true);
  assert.equal(ok('creature with mana value 3 or less', c({ mv: 3 })), true); assert.equal(ok('creature with power 4 or greater', c({ p: 3 })), false); assert.equal(ok('non-human creature', c({ sub: ['human'] })), false);
  assert.equal(ok('artifact, creature, or land', c({ t: ['land'] })), true); assert.equal(ok('nonland permanent', c({ t: ['land'] })), false); assert.equal(ok('red creature', c({ col: ['R'] })), true); assert.equal(ok('zombies', c({ sub: ['zombie'] })), true);
  assert.equal(ok('creature', c({ zone: 'gy' })), false, 'only on the battlefield'); for (const t of ['player', 'card from a graveyard', 'spell', 'creature you enchant']) assert.equal(N(t), null, t);
});

test('the grammar reads whole sentences or nothing', () => {
  const code = NPCODE + slice('function l28Num(t)', 'function l28Amt(q, ctx)') + slice('const L28_CTR = ', 'function l28Do(act') + slice('function l28Pl(v) {', '{ const _pe28b = parseEffects;');
  const names = [...Object.keys(COMMON), 'L27_N', 'cdNum', 'l27KW', 'cdCond']; const PE = t => (t === 'draw a card' ? [{ k: 'draw' }] : []);
  const g = new Function(...names, code + '\nreturn s => l28Gram(s, arguments[arguments.length - 1]);')(...Object.values(COMMON), { a: 1, an: 1, one: 1, two: 2, three: 3 }, w => ({ four: 4 })[w] || 0, t => (['flying', 'trample', 'haste'].includes(t) ? [t] : null), c => (c === "it's night" ? { k: 'n' } : null), PE);
  const k = t => (g(t) || []).map(o => o.k).join();
  assert.equal(k('destroy target nonland permanent'), 'l28T'); assert.equal(k('tap up to two target creatures'), 'l28TN'); assert.equal(k('destroy all artifacts'), 'l28M'); assert.equal(k('target creature you control gets +2/+0 and gains trample until end of turn'), 'l28T');
  assert.equal(k('gain control of target creature until end of turn. untap that creature. it gains haste until end of turn'), 'l28T,l28It,l28It'); assert.equal(k('target player gains 4 life'), 'l28P'); assert.equal(k('each opponent loses x life'), 'l28PA');
  assert.equal(k('destroy target creature. draw a card'), 'l28T,draw'); assert.equal(k('destroy target creature. do something strange'), '', 'one unknown sentence: nothing'); assert.equal(k('target creature gets bigger'), '');
  assert.deepEqual(g("if it's night, destroy target creature")[0].cnd, { k: 'n' }); assert.equal(k('if the moon is full, destroy target creature'), '');
});

test('the grammar is only used for what nothing else reads', () => {
  assert.match(slice('{ const _pe28b = parseEffects;', '\n}; }'), /if \(typeof s !== 'string' \|\| \(r && r\.length\) \|\| L28_IN > 2\) return r;/);
});

test('day and night', () => {
  const G = { l28DN: null, l28Prev: null, p: [{ castThisTurn: 0 }, { castThisTurn: 0 }], active: 0 }; const ev = [];
  const env = new Function('G', 'log', 'l28Sync', 'fxEv', 'permsAll', 'let beginTurn = () => {};\n' + slice('function l28Set(to, why) {', 'function l28Sync()') + slice('{ const _bt28 = beginTurn;', '{ const _tb28 = turnbarHTML;') + '\nreturn { set: l28Set, turn: s => beginTurn(s) };')(G, () => {}, () => {}, (e, i) => ev.push(i.to), () => []);
  env.turn(0); assert.equal(G.l28DN, null, 'nothing cares: no day or night'); env.set('day'); assert.deepEqual(ev, [], 'it becoming day the first time is not a change from night');
  env.turn(1); assert.equal(G.l28DN, 'night', 'the player before cast nothing'); G.p[1].castThisTurn = 1; env.turn(0); assert.equal(G.l28DN, 'night'); G.p[0].castThisTurn = 2; env.turn(1); assert.equal(G.l28DN, 'day'); assert.deepEqual(ev, ['night', 'day']);
});

test('dungeons: every room leads to rooms that exist, and the last one to none', () => {
  const DG = new Function(slice('const L28_DG = {', 'const L28_ROOM =') + '\nreturn L28_DG;')();
  assert.equal(Object.keys(DG).length, 4);
  for (const [n, d] of Object.entries(DG)) { assert.ok(d.rooms[d.start], n); let end = 0; for (const r of Object.values(d.rooms)) { if (!r[1].length) end++; for (const x of r[1]) assert.ok(d.rooms[x], `${n}: ${x}`); } assert.equal(end, 1, n); }
});

test('party: at most one of each', () => {
  const party = new Function('permsOf', 'isCreature', 'creTypes', 'D', 'abOf', slice('const l28Party = ', '{ const _cl28 = eoeCostLess;') + '\nreturn l28Party;');
  const run = l => party(() => l, () => true, d => d.t, c => c, () => ({}))(0);
  assert.equal(run([{ t: ['Human', 'Cleric'] }, { t: ['Cleric'] }]), 1); assert.equal(run([{ t: ['Cleric', 'Rogue'] }, { t: ['Cleric'] }, { t: ['Wizard'] }]), 3); assert.equal(run([]), 0);
});

test('«if …» of the upkeep and the end step is checked: an unknown condition is not read as true', () => {
  const code = slice('const L28_KNOWN = ', '{ const _xp28 = xParseLine;') + 'let xParseLine = () => "before";\n' + slice('{ const _xp28 = xParseLine;', '/* ---------- «legendary creature»') + '\nreturn xParseLine;';
  const x = new Function('l28C', 'parseEffects', code)(t => (t === 'you have exactly 1 life' ? () => true : null), () => [{ k: 'win' }]);
  const a = { upkeep: [], endTrig: [], unparsed: [] };
  assert.equal(x(a, 'at the beginning of your upkeep, if you have exactly 1 life, you win the game'), true); assert.deepEqual(a.upkeep, [{ k: 'win', cnd: { k: 'l28c', text: 'you have exactly 1 life' } }]);
  x(a, 'at the beginning of your end step, if the moon is full, you win the game'); assert.equal(a.unparsed.length, 1); assert.deepEqual(a.endTrig, []);
  assert.equal(x(a, 'at the beginning of your upkeep, if you control five or more lands, do it'), 'before', 'the ones the engine already checks');
});

test('«Human creature», «legendary creature»: both words', () => {
  const G = {}; const code = NPCODE + 'let typeMatchDef = (d, phrase) => phrase.split(/ or | /).some(w => d.type_line.toLowerCase().includes(w));\n' + slice('const L28_TM = new Map();', '</script>').split('\n').slice(0, 14).join('\n') + '\nreturn typeMatchDef;';
  const tm = new Function('G', ...Object.keys(COMMON), code)(G, ...Object.values(COMMON)); const ogre = { type_line: 'Creature — Ogre' }, man = { type_line: 'Legendary Creature — Human' }, eq = { type_line: 'Artifact — Equipment' };
  assert.equal(tm(ogre, 'human creature'), false); assert.equal(tm(man, 'human creature'), true); assert.equal(tm(ogre, 'legendary creature'), false); assert.equal(tm(man, 'legendary creature'), true); assert.equal(tm(eq, 'artifact or human creature'), true); assert.equal(tm(ogre, 'artifact or creature'), true);
});
