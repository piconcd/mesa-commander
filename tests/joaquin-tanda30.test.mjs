import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 30: the decks of Joaquín (group «joaquin») and the cards of them that did nothing or only part of their text
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));
const PRESET_DECKS = new Function(slice('const PRESET_DECKS = [', '\n];') + '\n];\nreturn PRESET_DECKS;')();

test('the five decks of Joaquín are in the group «joaquin», each with 100 cards', () => {
  const l = PRESET_DECKS.filter(p => p.group === 'joaquin');
  assert.deepEqual(l.map(p => p.id), ['p-saruman', 'p-frodosam', 'p-joaquin-dain', 'p-joaquin-elfos', 'p-joaquin-sauron']);
  for (const p of l) {
    const [cmd, deck] = p.text.split('\n\nDeck\n'); const count = s => s.split('\n').filter(x => /^\d+ /.test(x)).reduce((a, x) => a + +x.split(' ')[0], 0);
    assert.equal(count(cmd) + count(deck), 100, p.name);
  }
  assert.match(l[2].text, /1 Herald's Horn/); assert.match(l[4].text, /1 The Ozolith/); assert.ok(l.every(p => !/\([A-Z0-9]{3,4}\) \d|\*F\*/.test(p.text)), 'no set codes in the lists');
  assert.equal(PRESET_DECKS.filter(p => p.group === 'piconcd').length, 12, 'the decks of Picón CD are the same');
});

test('the sentences of these decks are read whole', () => {
  const pe = t => [{ k: t.split(' ')[0] }];
  const S = run({ parseEffects: pe, l28NP: t => /^creature/.test(t), cdNum: w => ({ four: 4 })[w] || 0, l28CardNP: () => true, L28_SUB: new Set(['dwarf']), L29_CSET: { red: 'R' }, cap: s => s[0].toUpperCase() + s.slice(1), l28Cost: t => ({ text: t }) }, slice('function l30Sent(t) {', '{ const _pe30 = parseEffects;') + '\nreturn l30Sent;');
  const k = t => (S(t) || []).map(o => o.k).join();
  assert.equal(k('amass orcs 5, mill five cards, then return a creature card from your graveyard to the battlefield'), 'amass,mill,reanimate');
  assert.equal(k('gain control of each noncommander creature with mana value 3 or less'), 'l30Subj');
  assert.deepEqual(S('~ deals 3 damage divided as you choose among one, two, or three targets')[0], { k: 'l30Div', n: 3, max: 3, np: null });
  assert.deepEqual(S('look at the top four cards of your library. put one of them into your hand and the rest into your graveyard')[0], { k: 'dig', n: 4, rest: 'gy' });
  const g = S('target creature gets -5/-5 until end of turn. if that creature would die this turn, exile it instead'); assert.equal(g[0].acts.length, 2); assert.equal(g[0].acts[1].ps, '-');
  assert.deepEqual(S('create a 2/2 red dwarf creature token, then attach ~ to it')[0].tok.colors, ['R']);
  assert.equal(S('draw a card'), null, 'the rest is left to the engine');
});

test('a player who skips a turn skips only one', () => {
  const G = { p: [{ l30Skip: 1 }] }; const skips = run({ G, log: () => {}, pn: () => '' }, slice('function l30Skips(s) {', '\n// Roads') + '\nreturn l30Skips;');
  assert.equal(skips(0), true); assert.equal(skips(0), false); assert.match(html, /if \(alive\(s\) && !l30Skips\(s\)\) \{/);
});

test('mana: two of any combination is two, and «legendary spells only» is kept', () => {
  const pm = run({ L27_N: { two: 2, three: 3 } }, 'let parseManaAdd = () => ({ cols: ["U", "B", "R"], amt: 3 });\n' + slice('{ const _pm30 = parseManaAdd;', '{ const _ab30 = abOf;') + '\nreturn parseManaAdd;');
  assert.equal(pm('two mana in any combination of {u}, {b}, and/or {r}').amt, 2); assert.equal(pm('{u}{b}{r}').amt, 3);
  const G = { p: [{ pool: [{ l30Leg: true }, {}] }] }; const mu = run({ G }, 'let manaUnits = () => [{ pool: 0 }, { pool: 1 }, { c: {} }];\n' + slice('{ const _mu30 = manaUnits;', '{ const _fc30 = fullCost;') + '\nreturn manaUnits;');
  assert.equal(mu(0, null, {}).length, 2); assert.equal(mu(0, null, { l30Leg: true }).length, 3);
});

test('the Aura that goads stops when it goes; Anger asks for the Mountain', () => {
  const aura = { id: 2, zone: 'bf', att: 1, ctl: 3, ab: { l30Goad: true } }, ogre = { id: 1, zone: 'bf', ctl: 0, goad: null, cre: true, land: false }; const G = { cards: { 1: ogre, 2: aura, 9: { ab: { l30GyKw: { land: 'mountain', kw: ['haste'] } } } }, p: [{ gy: [9] }, { gy: [] }, { gy: [] }, { gy: [] }] }; let perms = [ogre, aura];
  const env = { G, l29Any: () => true, permsAll: () => perms, AB: c => c.ab || {}, aliveSeats: () => [0], abOf: d => d, D: c => c.ab || {}, permsOf: () => perms.filter(x => x.ctl === 0), isLand: x => x.land, isType: (x, t) => x.ty === t, isCreature: x => x.cre, newMods: () => ({ kw: [] }) };
  const rm = run(env, 'let recomputeMods = () => {};\n' + slice('{ const _rm30 = recomputeMods;', '// mana\n') + '\nreturn recomputeMods;');
  rm(); assert.deepEqual(ogre.goad, { by: 3, l30: 2 }); assert.equal(ogre.mods, undefined, 'no Mountain'); aura.zone = 'gy'; perms = [ogre, { id: 5, ctl: 0, land: true, ty: 'mountain' }]; rm(); assert.equal(ogre.goad, null); assert.deepEqual(ogre.mods.kw, ['haste']);
});
