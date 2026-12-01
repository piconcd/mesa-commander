import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 29: keyword mechanics of every era, damage prevention, general triggers and costs, abilities between quotes, clipped readings
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const COMMON = {
  isCreature: c => c.t.includes('creature'), isType: (c, t) => c.t.includes(t), isLand: c => c.t.includes('land'), isPW: c => c.t.includes('planeswalker'), hasKw: (c, k) => (c.kw || []).includes(k), P: c => c.p || 0, T: c => c.to || 0,
  D: c => ({ type_line: c.tl || '', colors: c.col || [], cmc: c.mv || 0, oracle_text: c.txt || '' }), l27Is: (c, s) => (c.sub || []).includes(s), L28_COL: { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }
};
const NPCODE = slice('const L28_SUB = new Set(', '/* ---------- amounts ---------- */') + slice('const l28Card = ', '/* ---------- triggers ---------- */');
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));
const cre = (o = {}) => Object.assign({ zone: 'bf', ctl: 1, owner: 1, t: ['creature'], cnt: {}, id: 1 }, o);

test('damage prevention: shields, sources and permanents that prevent', () => {
  const G = { turnsTaken: 5, l29Sh: [], cards: {}, fxInCombat: false }; const perms = [];
  const env = Object.assign({}, COMMON, { G, permsAll: () => perms, AB: c => c.ab || {}, log: () => {}, cn: c => c.id, pn: s => s, ctrName: k => k, setTimeout0: () => {}, recomputeMods: () => {}, sba: () => {}, l28Src: ctx => ctx.src });
  const { prev, all, shield } = run(env, NPCODE + slice('const l29CantPrev = ', '{ const _dd29 = dealDamage;') + slice('const l29Shield = ', 'EOE_TGT.l29Pv = ') + '\nreturn { prev: l29Prev, all: l29PvAll, shield: l29Shield };');
  const red = cre({ id: 9, ctl: 2, col: ['R'] }); const me = cre({ id: 3 });
  shield({ seat: 1 }, { on: { pl: 1 }, n: 2 }); assert.equal(prev(3, red, { pl: 1 }), 1); assert.equal(prev(3, red, { pl: 1 }), 3, 'the shield is used up');
  shield({ seat: 1 }, { text: 'prevent all damage that would be dealt to you and creatures you control this turn by creatures' }); assert.equal(prev(4, red, { pl: 1 }), 0); assert.equal(prev(4, red, { c: me }), 0); assert.equal(prev(4, cre({ t: ['artifact'], id: 8 }), { pl: 1 }), 4); assert.equal(prev(4, red, { pl: 2 }), 4);
  assert.doesNotThrow(() => JSON.stringify(G.l29Sh)); assert.ok(!Object.values(G.l29Sh[0]).some(v => typeof v === 'function'), 'the shields survive saving the game');
  G.turnsTaken++; assert.equal(prev(4, red, { pl: 1 }), 4, 'only this turn');
  shield({ seat: 1 }, { srcId: 9, pl: true }); assert.equal(prev(2, red, { pl: 1 }), 0); assert.equal(prev(2, red, { pl: 1 }), 2, 'only the next time');
  const ph = cre({ id: 4, cnt: { p1: 1 }, ab: { l29Pv: [{ ctr: 'p1', always: true }] } }); perms.push(ph); assert.equal(prev(5, red, { c: ph }), 0); assert.equal(ph.cnt.p1, 0);
  perms.push(cre({ id: 5, txt: "Damage can't be prevented.", t: ['enchantment'] })); assert.equal(prev(5, red, { c: ph }), 5);
  for (const t of ['prevent all combat damage that would be dealt by enchanted creature', 'prevent all damage that would be dealt to and dealt by enchanted creature', 'prevent all noncombat damage that would be dealt to other creatures you control', 'prevent all combat damage that would be dealt to players this turn']) assert.ok(all(t), t);
  for (const t of ['prevent all damage', 'prevent all damage that would be dealt to the chosen player', 'prevent all but 1 of that damage']) assert.equal(all(t), null, t);
});

test('a reading that ignores part of the sentence is detected', () => {
  const pe = t => (/^draw/.test(t) ? [{ k: 'draw' }] : /^create/.test(t) ? [{ k: 'tokens' }] : []);
  const loose = run({ parseEffects: pe }, slice('const L29_CUT = ', '// reads the effect; «it»') + '\nreturn l29Loose;');
  assert.equal(loose('draw a card. each player loses 1 life', [{ k: 'draw' }]), true); assert.equal(loose('draw a card for each creature you control', [{ k: 'draw' }]), true); assert.equal(loose('create a token, then tap it', [{ k: 'tokens' }]), true);
  assert.equal(loose('draw a card', [{ k: 'draw' }]), false); assert.equal(loose('draw a card. each player loses 1 life', [{ k: 'draw' }, { k: 'lose' }]), false); assert.equal(loose('draw a card. activate only once each turn', [{ k: 'draw' }]), false); assert.equal(loose('create a token with "draw a card. then discard it"', [{ k: 'tokens' }]), false, 'what is between quotes does not count');
  assert.match(slice('{ const _pe29l', 'finally'), /l28Gram/, 'the grammar is tried instead');
});

test('«it» of the second sentence', () => {
  const whose = run({ EOE_TGT: { l28T: 1 } }, slice('const L29_TKOPS = ', '{ const _mt29 = makeToken;') + '\nreturn l29Whose;');
  const g = (...k) => { const l = k.map(o => (typeof o === 'string' ? { k: o } : o)); const ok = whose(l); return ok && l.map(o => o.k + (o.on ? ':' + o.on : '')).join(); };
  assert.equal(g('tokens', 'l28It'), 'tokens,l29TokIt'); assert.equal(g('selfCounters', 'l28It'), 'selfCounters,l28S:self'); assert.equal(g('l28T', 'l28It', 'l28It'), 'l28T,l28It,l28It'); assert.equal(g('draw', 'l28It'), false, 'nothing it can refer to'); assert.equal(g('l28It'), false);
});

test('costs of «you may X. if you do…» and «unless you X»', () => {
  const env = Object.assign({}, COMMON, { L27_N: { a: 1, an: 1, another: 1, two: 2, three: 3 }, l28Cost: t => ({ text: t }), l28CtrK: k => (k === '+1/+1' ? 'p1' : k) });
  const c = run(env, NPCODE + slice('function l29CostP(t) {', 'const l29CostEs = ') + '\nreturn l29CostP;');
  assert.equal(c('pay {2}{g}').k, 'mana'); assert.deepEqual(c('pay 3 life'), { k: 'life', n: 3 }); assert.equal(c('discard a card').n, 1); assert.equal(c('discard a card at random').rnd, true); assert.equal(c('sacrifice ~').a, 'sacrifice');
  const s = c('sacrifice another creature'); assert.equal(s.other, true); assert.equal(s.np, 'creature'); assert.equal(c('return an untapped forest you control to its owner\'s hand').unt, true); assert.equal(c('return a creature you control'), null, 'it must say where'); assert.deepEqual(c('remove a +1/+1 counter from ~'), { k: 'ctr', n: 1, kind: 'p1' }); assert.equal(c('win the game'), null);
});

test('mill and keep', () => {
  const p = run({ l28Num: t => (({ three: 3, four: 4 })[t] ? { n: ({ three: 3, four: 4 })[t] } : null), l28CardNP: f => !/strange/.test(f) }, slice('function l29MillP(t) {', 'const l29MillGo = ') + '\nreturn l29MillP;');
  let r = p('mill four cards, then put all elf cards from among them into your hand'); assert.equal(r[0].all, true); assert.equal(r[0].f, 'elf'); r = p('mill three cards. you may put a land card from among them into your hand'); assert.deepEqual([r[0].max, r[0].may, r[0].to], [1, true, 'hand']);
  assert.equal(p('mill four cards, then put a strange card from among them into your hand'), null); assert.equal(p('mill four cards'), null);
});

test('abilities between quotes: given while the source lasts, and never copied', () => {
  const G = { defs: { Ogre: { name: 'Ogre', oracle_text: 'Trample' } }, cards: {}, turnsTaken: 1 }; const ogre = { id: 1, n: 'Ogre', zone: 'bf' }, eq = { id: 2, n: 'Ogre', zone: 'bf', att: 1, ab: { l29Gr: [{ att: true, txt: ['Whenever this creature attacks, draw a card.'] }] } }; let perms = [ogre, eq];
  const env = { G, permsAll: () => perms, AB: c => c.ab || {}, l28NP: () => ({ f: () => false }) };
  const sync = run(env, slice('function l29GrKey(', '{ const _rm29c = recomputeMods;') + '\nreturn l29GrSync;');
  assert.equal(sync(), true); assert.match(G.defs[ogre.n].oracle_text, /^Trample\nWhenever this creature attacks/); assert.equal(G.defs[ogre.n].l29Base, 'Ogre'); assert.equal(eq.n, 'Ogre'); assert.equal(sync(), false, 'nothing else to do');
  perms = [ogre]; assert.equal(sync(), true); assert.equal(ogre.n, 'Ogre');
  assert.match(slice('{ const _nc29c = newCard;', '}; }'), /l29Base \? d\.l29Base : key/, 'a copy does not copy what was given'); assert.ok(html.includes('c.l29GrT = null; const d = G.defs[c.n]; if (d && d.l29Base) c.n = d.l29Base'), 'it is lost when it leaves');
});

test('optional costs, freerunning and prowl', () => {
  const G = { turnsTaken: 3, l29Cmb: { t: 3, l: [[1, ['rogue', '§cmd']]] } };
  const x = run({ G }, slice('const l29Add = ', '/* ---------- optional costs') + slice('const l29CmbT = ', '// alternative costs') + '\nreturn { add: l29Add, cmb: l29CmbT };');
  const a = { generic: 1, pips: [['R']] }; assert.deepEqual(x.add(a, { generic: 2, pips: [['U']] }), { generic: 3, pips: [['R'], ['U']] }); assert.equal(a.generic, 1);
  assert.equal(x.cmb(1, ['rogue']), true); assert.equal(x.cmb(1, ['assassin']), false); assert.equal(x.cmb(2, ['rogue']), false); G.turnsTaken = 4; assert.equal(x.cmb(1, ['rogue']), false, 'only this turn');
});

test('small corrections', () => {
  assert.match(html, /l\.match\(\/\^equip\(\?! abilities\)/, '«Equip abilities you activate cost…» is not an equip cost');
  assert.ok(html.includes('const wg = /(?:^| )as long as /.test(l) ? null'), 'ward with a condition is not given always');
  assert.match(html, /return k === 1 && !n \? \[\{ k: 'l28T'/, '«up to one target» can be none');
});
