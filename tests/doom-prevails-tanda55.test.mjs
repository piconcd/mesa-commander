import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 55: the cards of the precon «Doom Prevails» (Marvel Super Heroes Commander, Doctor Doom)
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const block = html.slice(html.indexOf('   Tanda 55:'), html.indexOf('</script>', html.indexOf('   Tanda 55:')));
function piece(from, to) {
  const begin = block.indexOf(from); const end = block.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return block.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));
const norm = (name, l) => l.toLowerCase().replace(new RegExp(name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '~').replace(/\.$/, '');

test('the block goes at the end of the script, after Tanda 54, and says what is still to do', () => {
  assert.ok(html.indexOf('   Tanda 55:') > html.indexOf('   Tanda 54:'));
  assert.match(block, /Still to do: Archnemesis \(an Aura that enchants a player\)/);
});

test('the lines of the cards are recognised (official Oracle texts)', () => {
  const lines = [
    ['Doctor Doom', 'Whenever you discard one or more land cards, each opponent loses 2 life.', 'trig'],
    ['Containment Construct', 'Whenever you discard a card, you may exile that card from your graveyard. If you do, you may play that card this turn.', 'trig'],
    ['Currency Converter', 'Whenever you discard a card, you may exile that card from your graveyard.', 'trig'],
    ['Currency Converter', "{T}: Put a card exiled with this artifact into its owner's graveyard. If it's a land card, create a Treasure token. If it's a nonland card, create a 2/2 black Rogue creature token.", 'act'],
    ["Progenitor's Icon", '{T}: The next spell of the chosen type you cast this turn can be cast as though it had flash.', 'act'],
    ['Lady Loki', "Whenever you cast your first instant, sorcery, or Villain spell each turn, exile it, then exile cards from the top of your library until you exile a nonland card. Lady Loki deals damage to each opponent equal to the difference between that spell's mana value and that nonland card's mana value. You may cast that card without paying its mana cost.", 'flag:l55LadyLoki'],
    ['Molecule Man', 'Nonland cards in your hand have miracle {0}.', 'flag:l55Miracle'],
    ['Puppet Master', 'Whenever one or more goaded creatures deal combat damage to one of your opponents, create a Treasure token.', 'flag:l55Puppet'],
    ['Glorious Purpose', 'Whenever a creature you control connives, put a +1/+1 counter on that creature and a plan counter on Glorious Purpose.', 'trig'],
    ['Iron Monger', 'Whenever a creature you control connives, put a +1/+1 counter on each Villain you control.', 'trig'],
    ['Ultron', 'Whenever a creature you control connives, you may pay {1}. If you do, create a 2/2 colorless Robot Villain artifact creature token.', 'trig'],
    ['Batroc', 'Batroc enters with a +1/+1 counter on him for each time he was kicked.', 'trig'],
    ['Batroc', 'When Batroc enters, he deals damage equal to his power to each of up to X targets, where X is the number of times he was kicked.', 'trig'],
    ['Titania', 'Other creatures you control have melee.', 'flag:l55MeleeAll'],
    ['Typhoid Mary', 'Whenever Typhoid Mary attacks, choose one at random. If you discarded a card this turn, you choose one instead.', 'attack'],
    ['Living Laser', "Whenever Living Laser attacks, for each card you've discarded this turn, create a token that's a copy of Living Laser, except the token isn't legendary. The tokens enter tapped and attacking. Exile the tokens at the beginning of the next end step.", 'trig'],
    ['Klaw', 'Whenever you play a card from exile, Klaw gains indestructible until end of turn.', 'flag:l55Klaw'],
    ['Endless Ranks of HYDRA', 'Whenever your commander enters or attacks, you may pay {1}{B}. If you do, return this card from your graveyard to your hand.', 'flag:l55RanksGy'],
    ['Extract Power', "Look at the top card of each player's library, then exile those cards face down. You may play them without paying their mana costs for as long as they remain exiled.", 'spell:l55Extract'],
    ['Endless Ranks of HYDRA', 'For each opponent, you create a 2/1 black Villain creature token with menace.', 'spell:l55Ranks']
  ];
  let name = '';
  const env = { l29T: l => norm(name, l), x26Trig: a => { a.trig = (a.trig || 0) + 1; return true; }, l31Flag: (a, k, v) => { a[k] = v; return true; }, x26PlainAct: o => o };
  const l55Line = run(env, piece('function l55Line(a, l) {', '\n{ const _el55 = eoeLine;') + '\nreturn l55Line;');
  for (const [n, l, want] of lines) {
    name = n; const a = { acts: [], attack: [] };
    assert.equal(l55Line(a, l.toLowerCase()), true, l);
    if (want === 'trig') assert.equal(a.trig, 1, l);
    else if (want === 'act') assert.equal(a.acts.length, 1, l);
    else if (want === 'attack') assert.deepEqual(a.attack, [{ k: 'l55Typhoid' }], l);
    else if (want.startsWith('flag:')) assert.equal(a[want.slice(5)], true, l);
    else assert.equal(a.l55Spell, want.slice(6), l);
  }
});

test('effect sentences the parser did not know get their op', () => {
  const sent = run({}, `let l31Sent2 = () => null;\n` + piece('{ const _s55 = l31Sent2;', '\n\n') + '\nreturn l31Sent2;');
  const cases = [
    ['target villain you control gains menace until end of turn. it connives', 'l55DoomCombat'],
    ['you may draw a card for each other creature you control that shares a creature type with it. if you do, discard a card', 'l55Titan'],
    ["exile cards from the top of your library until you exile a nonland card. put two time counters on that card. if it doesn't have suspend, it gains suspend", 'l55KangPrime'],
    ["create a tapped and attacking token that's a copy of another target villain you control, except it isn't legendary and it's an illusion in addition to its other types. sacrifice that token at the beginning of the next end step", 'l55LokiCopy'],
    ['you may cast target instant or sorcery card with mana value less than or equal to his power from your graveyard. if that spell would be put into your graveyard, exile it instead. if you cast a spell this way, put a +1/+1 counter on ~', 'l55Zemo'],
    ['gain control of target noncreature, nonland permanent that player controls until the end of your next turn. it gains "~ can\'t be sacrificed" until the end of your next turn', 'l55Stilt'],
    ["exile target nonland card from your graveyard with two time counters on it. if it doesn't have suspend, it gains suspend", 'l55TimePlat'],
    ["look at the top card of that player's library, then exile it face down. you may play it for as long as it remains exiled. mana of any type can be spent to cast a spell this way", 'l55KlawHit']
  ];
  for (const [t, k] of cases) assert.deepEqual(sent(t, true), [{ k }], t);
  assert.equal(sent('draw a card', true), null, 'the rest goes to the engine');
  for (const k of cases.map(c => c[1])) assert.match(block, new RegExp(`l31Op\\('${k}'`), `${k} is defined`);
});

test('the cards the engine read wrongly are corrected', () => {
  for (const [what, op] of [
    ['that player faces a villainous choice', "a.combatDmg = [{ k: 'l55Damocles' }]"],
    ['for each artifact defending player controls', "a.attack = [{ k: 'l55KillPump' }]"],
    ['that player sacrifices an artifact of their choice', "a.combatDmg = [{ k: 'l55KillSac' }, { k: 'treasure', n: 1 }]"],
    ['goad those creatures', "a.saga.ch[1] = [{ k: 'l55KangGoad' }]; a.saga.ch[2] = [{ k: 'l55KangGoad' }]; a.saga.ch[3] = [{ k: 'l55KangIII' }]"],
    ['destroy up to one target nonartifact creature that player controls', "a.saga.ch[1] = [{ k: 'l55AoU1' }]; a.saga.ch[2] = [{ k: 'l55AoU2' }]"],
    ["when loki's scepter enters, gain control of target creature until end of turn", "a.etb = [{ k: 'l55Scepter' }]"],
    ['each creature that convoked this spell connives', "{ k: 'l55ConvConnive' }"]
  ]) { const i = block.indexOf(what); assert.ok(i > 0, what); assert.ok(block.slice(i, i + 600).includes(op), what); }
});

test('connive is an event: the connive generator is wrapped and fires it', () => {
  assert.match(block, /const _cg55 = CHGEN\.fxConnive; CHGEN\.fxConnive = function\* \(s, op, ctx\) \{\n  yield\* _cg55\.call\(this, s, op, ctx\);/);
  assert.match(block, /fxEv\('l55connive', \{ c, ctl: c\.ctl, s: c\.ctl \}\)/);
});

test('Lady Loki exiles the spell once it is on the stack; Zemo\'s spell is exiled after resolving', () => {
  const G = { stack: 7 }; const moved = [];
  const mk = (lady) => ({ G, permsOf: () => (lady ? [{ lady: true }] : []), AB: x => ({ l55LadyLoki: !!x.lady }), moveCard: (c, z) => { moved.push(z); c.zone = z; }, log() {}, cn: () => '', fxReveal: () => ({ hit: null, seen: [] }), render() {}, l55Ask() {}, oppsOf: () => [], alive: () => true, damagePlayer() {}, sba() {}, D: () => ({}) });
  const code = `let responseWindow = async () => 'orig';\n` + piece('{ const _rw55 = responseWindow;', '\n// combat damage') + '\nreturn responseWindow;';
  const rw = run(mk(true), code);
  return rw(0, { zone: 'stack', l55Lady: true }).then(r => { assert.equal(r, null); assert.deepEqual(moved, ['exile']);
    return run(mk(true), code)(0, { zone: 'stack' }).then(r2 => assert.equal(r2, 'orig', 'other spells are answered as usual')); })
    .then(() => { const pz = run({}, `let out = []; let putZone = (c, z) => out.push(z);\n` + piece('{ const _pz55 = putZone;', '\n// Stilt-Man') + '\nreturn [putZone, out];');
      const c = { l55Exile: true }; pz[0](c, 'gy'); pz[0]({}, 'gy'); assert.deepEqual(pz[1], ['exile', 'gy']); assert.equal(c.l55Exile, false); });
});

test('the engine functions are extended by wrapping them, not rewritten', () => {
  for (const f of ['eoeLine', 'abOf', 'l31Sent2', 'xUpkeep', 'fxFlash', 'flushPendingCasts', 'putZone', 'sacrifice', 'resetPerm', 'drawCards', 'canBlock', 'fxEv', 'responseWindow', 'ewCombatHit', 'xEndStep', 'spellScore'])
    assert.match(block, new RegExp(`\\{ const _[a-z0-9]+55 = ${f}; ${f} = (?:async )?function`), f);
});
