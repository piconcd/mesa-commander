import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 48: the cards of the precon «Planeswalker Party» (Commander Masters, Commodore Guff)
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const block = html.slice(html.indexOf('   Tanda 48:'), html.indexOf('</script>', html.indexOf('   Tanda 48:')));
function piece(from, to) {
  const begin = block.indexOf(from); const end = block.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return block.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));
// the engine's normalisation of a line: lower case, no final period, the card's name becomes ~
const norm = (name, l) => l.toLowerCase().replace(new RegExp(name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '~').replace(/\.$/, '');

test('the block goes at the end of the script, after Tanda 47, and lists what is still to do', () => {
  assert.ok(html.indexOf('   Tanda 48:') > html.indexOf('   Tanda 47:'));
  assert.match(block, /Still to do[^]*Jaya's Phoenix \(copy part\), Leori, Repeated Reverberation and Vronos \+1/);
});

test('the lines of the cards are recognised (official Oracle texts)', () => {
  const lines = [
    ["Cartographer's Hawk", "When Cartographer's Hawk deals combat damage to a player who controls more lands than you, return it to its owner's hand. If you do, you may search your library for a Plains card, put it onto the battlefield tapped, then shuffle.", 'combatDmg'],
    ['Gatewatch Beacon', 'Gatewatch Beacon enters with three loyalty counters on it.', 'trig'],
    ['Gatewatch Beacon', 'Whenever a planeswalker you control enters, if Gatewatch Beacon has loyalty counters on it, you may move a loyalty counter from Gatewatch Beacon onto that planeswalker.', 'trig'],
    ['Guff Rewrites History', "For each player, choose target nonenchantment, nonland permanent that player controls. Those permanents' owners shuffle them into their libraries. Each player who controlled one of those permanents exiles cards from the top of their library until they exile a nonland card, then puts the rest on the bottom of their library in a random order. Each player may cast the nonland card they exiled without paying its mana cost.", 'l48Guff'],
    ['Promise of Loyalty', "Each player puts a vow counter on a creature they control and sacrifices the rest. Each of those creatures can't attack you or planeswalkers you control for as long as it has a vow counter on it.", 'l48Promise'],
    ['Deploy the Gatewatch', 'Look at the top seven cards of your library. Put up to two planeswalker cards from among them onto the battlefield. Put the rest on the bottom of your library in a random order.', 'l48Deploy'],
    ["Semester's End", "Exile any number of target creatures and/or planeswalkers you control. At the beginning of the next end step, return each of them to the battlefield under its owner's control. Each of them enters with an additional +1/+1 counter on it if it's a creature and an additional loyalty counter on it if it's a planeswalker.", 'l48Semester'],
    ['Onakke Oathkeeper', "Creatures can't attack planeswalkers you control unless their controller pays {1} for each creature they control that's attacking a planeswalker you control.", 'flag:l48Onakke'],
    ["Norn's Annex", "Creatures can't attack you or planeswalkers you control unless their controller pays {W/P} for each of those creatures.", 'flag:l48Annex'],
    ['Silent Arbiter', 'No more than one creature can attack each combat.', 'flag:l48ArbAtk'],
    ['Silent Arbiter', 'No more than one creature can block each combat.', 'flag:l48ArbBlk'],
    ["Jaya's Phoenix", "Whenever you cast a planeswalker spell, you may return Jaya's Phoenix from your graveyard to the battlefield.", 'flag:l48PhoenixGy'],
    ['Jace, Mirror Mage', "When Jace, Mirror Mage enters, if Jace was kicked, create a token that's a copy of Jace, Mirror Mage, except it's not legendary and its starting loyalty is 1.", 'trig'],
    ['Sarkhan the Masterless', 'Whenever a creature attacks you or a planeswalker you control, each Dragon you control deals 1 damage to that creature.', 'trig'],
    ['Oath of Gideon', 'Each planeswalker you control enters with an additional loyalty counter on it.', 'trig'],
    ['Kazuul, Tyrant of the Cliffs', "Whenever a creature an opponent controls attacks, if you're the defending player, create a 3/3 red Ogre creature token unless that creature's controller pays {3}.", 'trig'],
    ['Narset, Enlightened Master', 'Whenever Narset, Enlightened Master attacks, exile the top four cards of your library. Until end of turn, you may cast noncreature spells from among those cards without paying their mana costs.', 'trig'],
    ['Oath of Teferi', 'You may activate the loyalty abilities of planeswalkers you control twice each turn rather than only once.', 'flag:l48Twice'],
    ['The Chain Veil', "At the beginning of your end step, if you didn't activate a loyalty ability of a planeswalker this turn, you lose 2 life.", 'flag:l48VeilEnd']
  ];
  let name = '';
  const env = { l29T: l => norm(name, l), x26Trig: (a, tr) => { a.trig = (a.trig || 0) + 1; return true; }, l31Flag: (a, k, v) => { a[k] = v; return true; } };
  const l48Line = run(env, piece('function l48Line(a, l) {', '\n// spells: the whole text is one line') + '\nreturn l48Line;');
  for (const [n, l, want] of lines) {
    name = n; const a = { combatDmg: [] };
    assert.equal(l48Line(a, l.toLowerCase()), true, n);
    if (want === 'trig') assert.equal(a.trig, 1, n);
    else if (want === 'combatDmg') assert.deepEqual(a.combatDmg, [{ k: 'l48Hawk' }], n);
    else if (want.startsWith('flag:')) assert.equal(a[want.slice(5)], true, n);
    else assert.equal(a.l48Spell, want, n);
  }
  name = 'Sol Ring'; assert.equal(l48Line({ combatDmg: [] }, '{t}: add {c}{c}.'), false, 'other lines are left to the engine');
});

test('effects of loyalty abilities and triggers have their op', () => {
  for (const [phrase, k] of [
    ['put a loyalty counter on another target planeswalker you control', 'l48LoyOther'],
    ['add {r} for each planeswalker you control', 'l48ManaPW'],
    ['choose left or right. until your next turn, each player may attack only the nearest opponent in the last chosen direction and planeswalkers controlled by that opponent', 'l48Teyo'],
    ['until end of turn, each planeswalker you control becomes a 4/4 red dragon creature and gains flying', 'l48SarkAnim'],
    ["during target opponent\\'s next turn, creatures that player controls attack ~ if able", 'l48Lure'],
    ['reveal the top three cards of your library. an opponent separates those cards into two piles', 'l48Piles'],
    ['scry x, where x is the number of planeswalkers you control', 'l48ScryPW'],
    ["exile all nonland permanents that aren\\'t legendary", 'l48Urza'],
    ['you draw x cards and ~ deals x damage to each opponent', 'l48GuffUlt'],
    ['you and target opponent each draw a card', 'l48YouOppDraw'],
    ['each player draws a card', 'l48EachDraw'],
    ['put a +1/+1 counter on each creature you control and a loyalty counter on each other planeswalker you control', 'l48AjaniTwo'],
    ["for each opponent, return up to one target nonland permanent that player controls to its owner\\'s hand", 'l48VronosBounce'],
    ["exile another target permanent you control. return it to the battlefield under its owner\\'s control at the beginning of the next end step", 'l48Flicker']
  ]) {
    const i = block.indexOf(`'${phrase}`); assert.ok(i >= 0, phrase);
    assert.match(block.slice(i, i + 700), new RegExp(`k: '${k}'`), phrase);
    assert.match(block, new RegExp(`l31Op\\('${k}'`), `${k} is defined`);
  }
  assert.match(block, /prevent all but 1 of that damage[^\n]*\[\{ k: 'l48AjaniEmb' \}\]/);
  assert.match(block, /becomes a 9\\\/9 construct artifact creature[^\n]*\[\{ k: 'l48Vronos' \}\]/);
});

test('Teyo: the nearest opponent to the left and to the right', () => {
  const near = run({ alive: s => s !== 2, oppsOf: s => [0, 1, 2, 3].filter(x => x !== s) }, piece('function l48Nearest(s, dir)', '\n\n') + '\nreturn l48Nearest;');
  assert.equal(near(0, 'left'), 1); assert.equal(near(0, 'right'), 3);
  assert.equal(near(1, 'left'), 3, 'seat 2 is out of the game'); assert.equal(near(3, 'right'), 1);
});

test('loyalty abilities: once a turn, twice with Oath of Teferi, once more with The Chain Veil', () => {
  const G = { turnsTaken: 5, p: [{}] }; let oath = false;
  const env = { G, permsOf: () => (oath ? [{ oath: true }] : []), AB: x => ({ l48Twice: !!x.oath }), console };
  const code = piece('function l48LoyAllowed(c)', '\n{ const _ac48 = actCondOk;') + `
    const base = (act, c) => act.loy != null && c.loyTurn === G.turnsTaken ? 'ya usada' : '';
    let actCondOk = base;
    { const _ac48 = actCondOk; actCondOk = function (act, c, s) {
      try { if (act && act.loy != null && c && c.loyTurn === l48T() && l48LoyUsed(c) < l48LoyAllowed(c)) { const keep = c.loyTurn; c.loyTurn = -1; try { return _ac48.apply(this, arguments); } finally { c.loyTurn = keep; } } } catch (e) { console.error(e); }
      return _ac48.apply(this, arguments); }; }
    return { actCondOk, mark: c => { c.loyTurn = G.turnsTaken; c.l48Loy = { t: l48T(), n: c.l48Loy && c.l48Loy.t === l48T() ? c.l48Loy.n + 1 : 1 }; } };`;
  const { actCondOk, mark } = run(Object.assign({ l48T: () => G.turnsTaken }, env), code);
  const act = { loy: 1 }; const c = { ctl: 0 };
  assert.equal(actCondOk(act, c, 0), ''); mark(c); assert.equal(actCondOk(act, c, 0), 'ya usada');
  oath = true; assert.equal(actCondOk(act, c, 0), ''); mark(c); assert.equal(actCondOk(act, c, 0), 'ya usada');
  G.p[0].l48Veil = { t: 5, n: 1 }; assert.equal(actCondOk(act, c, 0), ''); mark(c); assert.equal(actCondOk(act, c, 0), 'ya usada');
  G.turnsTaken = 6; oath = false; G.p[0].l48Veil = null; assert.equal(actCondOk(act, c, 0), '', 'a new turn');
});

test('attack taxes: Onakke Oathkeeper ({1} per attacker of a planeswalker) and Norn\'s Annex ({W/P} per attacker)', () => {
  const cards = { 1: { id: 1, p: 3 }, 2: { id: 2, p: 2 } }; const paid = [], logs = []; let lifeLost = 0, whites = 6;
  const perms = { 1: [{ annex: true }, { onak: true }] };
  const env = {
    G: { cards, p: { 0: { life: 40 } } }, permsOf: s => perms[s] || [], AB: x => ({ l48Annex: !!x.annex, l48Onakke: !!x.onak }), P: c => c.p,
    solve: (s, cost) => (cost.pips.length <= whites && cost.generic + cost.pips.length <= 6 ? { cost } : null), pay: (s, sol) => paid.push(sol.cost),
    loseLife: (s, n) => { lifeLost += n; }, log: m => logs.push(m), pn: s => 'P' + s, isBotSeat: () => true, toastTo() {}
  };
  const taxes = run(env, piece('function l48Taxes(s, attacks)', '\n{ const _dc48 = doCombat;') + '\nreturn l48Taxes;');
  const out = taxes(0, [{ id: 1, to: 1, pw: 9 }, { id: 2, to: 1 }]);
  assert.equal(out.length, 2); assert.deepEqual(paid, [{ generic: 1, pips: [['W'], ['W']] }]); assert.equal(lifeLost, 0);
  // without white mana the {W/P} is paid with life
  paid.length = 0; whites = 0; const out2 = taxes(0, [{ id: 2, to: 1 }]);
  assert.equal(out2.length, 1); assert.equal(lifeLost, 2);
});

test('Silent Arbiter: one blocker in each combat', () => {
  const G = { combatId: 3, cards: { 10: { id: 10, p: 1 }, 11: { id: 11, p: 4 } } };
  const env = { G, permsAll: () => [{ arb: true }], AB: x => ({ l48ArbBlk: !!x.arb }), bestBy: (l, f) => l.reduce((b, x) => (b == null || f(x) > f(b) ? x : b), null), P: c => c.p, T: () => 1, log() {}, cn: () => '', toastTo() {} };
  const fix = run(env, piece('function l48FixBlocks(d, r, human)', '\n{ const _ab48 = aiBlocks;') + '\nreturn l48FixBlocks;');
  const r = { 10: 1, 11: 2 }; fix(1, r, false); assert.deepEqual(Object.keys(r), ['11'], 'the strongest blocker stays');
  const r2 = { 10: 1 }; fix(2, r2, false); assert.deepEqual(r2, {}, 'nobody else can block in that combat');
});

test('Ajani\'s emblem and Gideon Jura change the damage before it is dealt', () => {
  const G = { turnsTaken: 4, p: [{ l48Ajani: 1 }, {}] };
  const env = { G, l48T: () => G.turnsTaken, isPW: c => !!c.pw, console };
  const mod = run(env, `let l46DmgMod = (src, s2, n) => n;\n` + piece("{ const _dm48 = l46DmgMod;", "\n\n") + '\nreturn l46DmgMod;');
  assert.equal(mod(null, 0, 7, null), 1, 'to the player with the emblem');
  assert.equal(mod(null, 0, 5, { pw: true, ctl: 0 }), 1, 'to their planeswalker');
  assert.equal(mod(null, 0, 5, { pw: false, ctl: 0 }), 5, 'not to their creatures');
  assert.equal(mod(null, 1, 7, null), 7, 'not to other players');
  assert.equal(mod(null, 1, 6, { l48NoDmgT: 4 }), 0, 'Gideon Jura 0: all damage prevented this turn');
});

test('the engine functions are extended by wrapping them, not rewritten', () => {
  for (const f of ['eoeLine', 'abOf', 'l31Sent2', 'ewForbidden', 'resetPerm', 'canBlock', 'l46DmgMod', 'moveCard', 'actCondOk', 'x26MarkAct', 'fxEv', 'doCombat', 'xUpkeep', 'aiBlocks', 'userBlocks', 'xEndStep', 'spellScore', 'fullCost', 'manaUnits', 'ewCombatHit', 'l36Exempt'])
    assert.match(block, new RegExp(`\\{ const _[a-z0-9]+48[a-z]? = ${f}; ${f} = (?:async )?function`), f);
  assert.match(block, /if \(c && c\.x26NoLegend\) return true;/, 'non-legendary copies skip the legend rule');
});
