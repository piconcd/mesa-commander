import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 41: the cards most played in Commander that did not work yet and the planeswalkers
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const block = html.slice(html.indexOf('   Tanda 41:'), html.indexOf('</script>', html.indexOf('   Tanda 41:')));

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));

test('the block goes after tanda 40 and before the end of the main script', () => {
  assert.ok(html.indexOf('   Tanda 41:') > html.indexOf('   Tanda 40:'));
  assert.ok(block.length > 10000);
  assert.ok(html.indexOf('<script src="/config.js">') > html.indexOf('   Tanda 41:'));
});

test('lines it reads: Seedborn Muse, Howling Mine, Laboratory Maniac, devotion gods and alternative costs', () => {
  assert.match(block, /untap all \(permanents\|artifacts\|creatures\) you control during each other player's untap step/);
  assert.match(block, /at the beginning of each player's draw step, if ~ is untapped, that player draws an additional card/);
  assert.match(block, /if you would draw a card while your library has no cards in it, you win the game instead/);
  assert.match(block, /as long as your devotion to/);
  assert.match(block, /if it's not your turn, you may exile an\? \(white\|blue\|black\|red\|green\) card from your hand rather than pay this spell's mana cost/);
  assert.match(block, /you may pay \(\\d\+\) life rather than pay this spell's mana cost/);
});

test('alternative costs: when they can be used', () => {
  const st = { hand: [], perms: [], swamp: false };
  const env = { G: { active: 1, p: { 0: { life: 20 } } }, D: c => c.d, abOf: d => d.ab, l41Hand: () => st.hand, permsOf: () => st.perms, isType: (x, t) => st.swamp && t === 'swamp', oppsOf: () => [] };
  const ok = run(env, slice('const l41AltOk = (s, c) => {', '\n};') + '\n};\nreturn l41AltOk;');
  const blueCard = { d: { colors: ['U'], ab: {} } };
  st.hand = [blueCard];
  const force = { d: { ab: { l41Alt: { kind: 'exile', col: 'U', notMine: true } } } };
  assert.equal(ok(0, force), true, 'not my turn and a blue card in hand');
  env.G.active = 0; assert.equal(ok(0, force), false, 'not in my own turn');
  env.G.active = 1; st.hand = [force]; assert.equal(ok(0, force), false, 'the spell itself does not count');
  const snuff = { d: { ab: { l41Alt: { kind: 'life', n: 4, need: 'swamp' } } } };
  assert.equal(ok(0, snuff), false, 'without a Swamp');
  st.perms = [{}]; st.swamp = true;
  assert.equal(ok(0, snuff), true);
  env.G.p[0].life = 4; assert.equal(ok(0, snuff), false, 'paying all your life is not allowed');
});

test('the human chooses the alternative cost and the mana of the spell goes to the pool', () => {
  const up = slice('{ const _upl41 = userPlay;', '\n}; }');
  assert.match(up, /askYesNo\(/);
  assert.match(up, /l41AltPay\(ME, c, true\)/);
  assert.match(up, /p\.pool\.push\(\{ src: -1, cols: \[\.\.\.COLORS, 'C'\], cre: false, l41Alt: true \}\)/);
});

test('emblems of planeswalkers', () => {
  const KW = ['flying', 'double strike', 'trample', 'hexproof', 'haste'];
  const env = { kwList: t => (t || '').split(/,\s*|\s+and\s+/).map(z => z.trim()).filter(z => KW.includes(z)) };
  const f = run(env, slice('const L41_EMB_PH = [', '\n];') + '\n];\n' + slice('function l41EmblemOps(t) {', '\n}\n') + '\n}\nreturn l41EmblemOps;');
  let r = f('you get an emblem with "creatures you control get +2/+2 and have flying."');
  assert.equal(r[0].k, 'l41Emblem'); assert.deepEqual(r[0].emb, { p: 2, t: 2, kws: ['flying'] }); assert.equal(r[0].opps, false);
  r = f('you get an emblem with "ninjas you control get +1/+1."');
  assert.equal(r[0].emb.chosen, 'Ninja');
  r = f('you get an emblem with "you have no maximum hand size."');
  assert.equal(r[0].flag, 'noMaxHand');
  r = f('each opponent gets an emblem with "at the beginning of your upkeep, this emblem deals 1 damage to you."');
  assert.equal(r[0].opps, true); assert.equal(r[0].ev, 'upkeep'); assert.equal(r[0].ops[0].n, 1);
  r = f('you get an emblem with "whenever a creature you control deals combat damage to a player, that player loses the game."');
  assert.equal(r[0].flag, 'l41Vraska');
  assert.equal(f('you get an emblem with "artifacts you control get +1/+1."'), null, 'artifacts are not a creature type');
  assert.equal(f('draw a card'), null);
});

test('Liliana, Dreadhorde General: each opponent keeps one permanent of each type', () => {
  const ty = { a: ['artifact'], c: ['creature'], ac: ['artifact', 'creature'], l: ['land'], l2: ['land'] };
  const mk = (n, v) => ({ n, v, t: ty[n.replace(/\d$/, '')] || ty[n] });
  const perms = [mk('ac', 9), mk('a', 1), mk('c', 5), mk('l', 2), mk('l2', 3)];
  const sacked = [];
  const env = { L41_TYPES: ['artifact', 'creature', 'enchantment', 'land', 'planeswalker', 'battle'], permsOf: () => perms, isLand: c => c.t.includes('land'), isType: (c, t) => c.t.includes(t), bestBy: (l, f) => l.reduce((a, b) => (f(b) > f(a) ? b : a)), value: c => c.v, sacrifice: c => sacked.push(c.n), log: () => {}, pn: () => '', cn: c => c.n, sba: () => {} };
  const f = run(env, slice('function l41KeepPool(o, op) {', '\n') + '\n' + slice('function l41KeepBot(o, op) {', '\n') + '\n' + slice('function l41KeepDo(o, op, keep) {', '\n') + '\nreturn { l41KeepBot, l41KeepDo };');
  const keep = f.l41KeepBot(1, {});
  assert.deepEqual([...keep].map(c => c.n).sort(), ['ac', 'l2'], 'the artifact creature counts as both types');
  f.l41KeepDo(1, {}, keep);
  assert.deepEqual(sacked.sort(), ['a', 'c', 'l']);
});

test('planeswalker sentences that are now read', () => {
  for (const s of [
    'each opponent chooses a permanent they control of each permanent type and sacrifices the rest',
    'draw seven cards. then if your library has no cards in it, you win the game',
    'until your next turn, you may cast sorcery spells as though they had flash',
    'target artifact or creature loses all abilities and becomes a green elk creature with base power and toughness 3/3',
    'exile all cards from target player\\\'s library, then that player shuffles their hand into their library',
    'each opponent who doesn\\\'t control a legendary creature or planeswalker loses the game',
    '~ deals x damage to each of up to two targets',
    'return target nonlegendary creature card with mana value x from your graveyard to the battlefield'
  ]) assert.ok(block.includes(`'${s}'`), s);
});

test('«until your next turn» keywords end when that player begins the turn', () => {
  const c = { id: 5, tkwPerm: ['reach', 'vigilance', 'flying'] };
  const G = { cards: { 5: c }, p: { 0: {}, 1: {} }, l41KwNext: [{ id: 5, kws: ['reach', 'vigilance'], s: 0 }] };
  let called = 0; const env = { G, beginTurn: () => { called++; }, l41Ok: fn => fn() };
  const bt = run(env, slice('{ const _bt41n = beginTurn;', '\n}; }').replace('{ const _bt41n = beginTurn;', 'const _bt41n = beginTurn;') + '\n};\nreturn beginTurn;');
  bt(1); assert.deepEqual(c.tkwPerm, ['reach', 'vigilance', 'flying'], 'not in another player\'s turn');
  bt(0); assert.deepEqual(c.tkwPerm, ['flying']); assert.equal(G.l41KwNext.length, 0); assert.equal(called, 2);
});

test('pacts: next upkeep, pay or lose the game', () => {
  assert.match(block, /l31Op\('l41Pact'/);
  const up = slice("l31Op('l41Pact'", '\n}; }');
  assert.match(up, /z\.t < l41T\(\)/, 'only from the next turn');
  assert.match(up, /eliminate\(/);
});

test('the tutor log says «las pone» when it finds several cards', () => {
  assert.match(block, /\(got\.length > 1 \? 'las pone' : 'la pone'\)/);
});

test('Liliana of the Veil: the bot makes two piles of similar value and the other player sacrifices one', () => {
  const env = { value: c => c.v };
  const split = run(env, slice('function l41PilesBot(l) {', '\n') + '\nreturn l41PilesBot;');
  const [a, b] = split([{ v: 9 }, { v: 1 }, { v: 5 }, { v: 4 }]);
  assert.deepEqual(a.map(c => c.v), [9, 1]); assert.deepEqual(b.map(c => c.v), [5, 4]);
  assert.match(slice("l31Op('l41Piles'", '\n'), /if \(!isBotSeat\(ctx\.seat\)\) \{ seatOps\(ctx\.seat, \[\{ k: 'l41PilesH'/, 'a human makes the piles');
  assert.match(slice('function l41PilesChoose(', '\n}'), /seatOps\(o, \[\{ k: 'l41PileChoose'/, 'a human chooses the pile');
});

test('a human chooses +X or -X (Liliana of the Dark Realms) and whether Jace puts the card on the bottom', () => {
  assert.match(slice("l31Op('l41LiliX'", '\n'), /seatOps\(ctx\.seat, \[\{ k: 'l41LiliXH'/);
  assert.match(slice("l31Op('l41JaceTop'", '\n'), /seatOps\(ctx\.seat, \[\{ k: 'l41JaceTopH'/);
});

test('creatures that transform into planeswalkers: «return ~ / him / her … transformed»', () => {
  const w = slice('{ const _pe41t = parseEffects;', '\n');
  const calls = []; const env = { parseEffects: s => { calls.push(s); return []; } };
  const pe = run(env, w + '\nreturn parseEffects;');
  pe("exile ~, then return him to the battlefield transformed under his owner's control");
  pe('exile ~, then return ~ to the battlefield transformed');
  assert.ok(calls.every(s => s.startsWith('exile ~, then return it to the battlefield transformed')));
});
