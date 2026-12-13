import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 35: the decks «Pirate argg» (Admiral Beckett Brass) and «Crabs like to mill» (Homer, the Hermit),
// the group «miguel» and the cards of both decks
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));
const PRESETS = run({}, 'return ' + slice('const PRESET_DECKS = [', '\n];').replace('const PRESET_DECKS = ', '') + '\n];');

test('the two new decks: commander and 100 cards', () => {
  const count = t => t.split('\n').map(l => l.match(/^(\d+)\s+\S/)).filter(Boolean).reduce((a, m) => a + +m[1], 0);
  for (const [id, cmd] of [['p-miguel-pirate', 'Admiral Beckett Brass'], ['p-miguel-crabs', 'Homer, the Hermit']]) {
    const d = PRESETS.find(x => x && x.id === id);
    assert.ok(d, id);
    assert.equal(d.group, 'miguel', id);
    assert.match(d.text, new RegExp('^Commander\\n1 ' + cmd + '\\n\\nDeck\\n'), id);
    assert.equal(count(d.text), 100, id + ': 100 cards with the commander');
    assert.doesNotMatch(d.text, /\(\w{3,5}\)\s*\d/, id + ': without set codes');
  }
});

test('every deck that is not from Picón, Joaquín, CDH or the first sample decks is in «miguel»', () => {
  for (const d of PRESETS.filter(Boolean)) {
    const want = /^p-cdh-/.test(d.id) ? 'CDH' : /^p-picon|^p-eowyn/.test(d.id) ? 'piconcd' : /\(Joaquin\)$/.test(d.name) ? 'joaquin' : 'miguel';
    assert.equal(d.group, want, d.id);
  }
  const keyName = run({}, slice('const keyName =', '\n') + '\nreturn keyName;');
  const deckGroup = run({ PRESET_DECKS: PRESETS, keyName }, slice('const presetCmdKey =', '\nfunction deckOptions') + '\nreturn deckGroup;');
  assert.equal(deckGroup({ id: 'izzet', sample: true }), '', 'the first decks stay apart');
  assert.equal(deckGroup({ id: 'mine-123' }), 'miguel', 'a saved deck without a group');
  assert.equal(deckGroup({ id: 'p-picon-ally' }), 'piconcd', 'a preset saved before it had a group');
  assert.equal(deckGroup({ id: 'x', group: 'joaquin' }), 'joaquin');
});

test('the sentences of the cards of both decks are recognised', () => {
  const two = slice('const L35_TWO = {', '\n};');
  for (const s of [
    'gain control of target nonland permanent controlled by a player who was dealt combat damage by three or more pirates this turn',
    'target creature you control gains myriad until end of turn',
    "if it's the first combat phase of the turn, untap all attacking creatures",
    'put a chorus counter on it. draw a card, then discard a card',
    'untap all creatures that attacked this turn. after this main phase',
    'exile all synth tokens you control',
    'sacrifice all reflections you control',
    'for each player, choose friend or foe',
    'any number of target players each mill x cards, where x is twice the number of crabs',
    "search your library for a creature or land card and reveal it. put it onto the battlefield tapped if it's a land card",
    'each other creature you control becomes a copy of it until end of turn',
    'sacrifice any number of lands. search your library for up to that many land cards'
  ]) assert.ok(html.includes(s), s);
  assert.ok(two.length > 1000);
  for (const l of ['treasures you control are equipment in addition to their other types', "~ can't attack a player it has already attacked this turn",
    'whenever one or more land cards are put into your graveyard from your library, put them onto the battlefield tapped',
    'at the beginning of your draw step, you may draw two additional cards', 'enter as a copy of a creature or planeswalker you control',
    "except it has ~'s other abilities", 'if a triggered ability of another creature you control of the chosen type triggers, it triggers an additional time'])
    assert.ok(html.includes(l), l);
});

test('Admiral Beckett Brass: only players dealt combat damage by three or more Pirates this turn', () => {
  const G = { turnsTaken: 5, l35Pir: { t: 5, by: { 1: [11, 12, 13], 2: [11, 12] } } };
  const l35PirHit = run({ G, l35T: () => G.turnsTaken }, slice('const l35PirHit =', '\n') + '\nreturn l35PirHit;');
  assert.equal(l35PirHit(1), true);
  assert.equal(l35PirHit(2), false, 'only two Pirates');
  G.turnsTaken = 6; assert.equal(l35PirHit(1), false, 'another turn');
});

test('Discreet Retreat: only the first outlaw spell of each turn', () => {
  const G = { turnsTaken: 3, p: { 0: {} } };
  const types = { 1: ['pirate'], 2: ['rogue'], 3: ['elf'] };
  const env = { G, isType: (c, t) => (types[c.id] || []).includes(t) };
  const f = run(env, "const L35_OUTLAW = ['assassin', 'mercenary', 'pirate', 'rogue', 'warlock'];\nconst l35T = () => G.turnsTaken;\n" + slice('const l35Outlaw =', '\n') + '\n' + slice('const l35FirstOutlaw =', '\n') + '\nreturn l35FirstOutlaw;');
  assert.equal(f(0, { id: 3 }), false, 'not an outlaw');
  assert.equal(f(0, { id: 1 }), true, 'the first one');
  assert.equal(f(0, { id: 2 }), false, 'the second one');
  G.turnsTaken = 4; assert.equal(f(0, { id: 2 }), true, 'next turn');
});

test("Zndrsplt's Judgment: all choices first, then the friends copy and then the foes return a creature", () => {
  const made = [], back = [];
  const cre = { 0: [{ id: 'a', v: 3 }], 1: [{ id: 'b', v: 5 }, { id: 'c', v: 1 }], 2: [], 3: [{ id: 'd', v: 2 }] };
  const env = { CHGEN: {}, chTitle: () => 'J', apnapFrom30: s => [0, 1, 2, 3].map(k => (s + k) % 4), G: { p: { 1: { name: 'B' }, 2: { name: 'C' }, 3: { name: 'D' } } }, log: () => {}, pn: s => 'P' + s, cn: c => c.id,
    permsOf: s => cre[s], isCreature: () => true, bestBy: (l, f) => l.slice().sort((x, y) => f(y) - f(x))[0], value: c => c.v, l23Copy: (o, c) => made.push(o + c.id), moveCard: c => back.push(c.id) };
  const gen = run(env, slice('CHGEN.l35Judg = function* (s, op, ctx) {', '\n};') + '\n};\nreturn CHGEN.l35Judg;');
  const it = gen(0, {}, {}); let r = it.next(); const order = [];
  while (!r.done) { const q = r.value; order.push(q.t); r = it.next(q.t === 'ask' ? q.ai() : q.ai(q.list)); }
  assert.deepEqual(order.slice(0, 4), ['ask', 'ask', 'ask', 'ask'], 'every choice before anything happens');
  assert.deepEqual(made, ['0a'], 'the bot is its own friend');
  assert.deepEqual(back, ['c', 'd'], 'each foe returns its worst creature');
});

test('the second half: Homer counts Crabs, Lobsters, Nautiluses, Starfish and Trilobites; Sunken Palace was pending (it works since tanda 39)', () => {
  const sea = run({}, slice('const L35_SEA =', '\n') + '\nreturn L35_SEA;');
  assert.deepEqual(sea, ['crab', 'lobster', 'nautilus', 'starfish', 'trilobite']);
  assert.match(html, /for \(const n of \['Sunken Palace'\]\) L31_PEND\.add\(n\);/);
  // an additional combat made after combat (Relentless Assault in the second main phase) is not lost for bots
  assert.match(slice('{ const _bm35 = botMain;', '\n}; }'), /phase === 2[^\n]+G\.phase === 'post'[^\n]+xCombat/);
});
