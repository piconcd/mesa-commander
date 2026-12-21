import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 56: the deck «Planeswalkers (Commodore Guff)» of Picón, card by card
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const start = html.indexOf('   Tanda 56: ');
assert.ok(start > 0, 'the block of tanda 56 is in the app');
const block = html.slice(start, html.indexOf('</script>', start));

function slice(from, to) {
  const begin = block.indexOf(from);
  const end = block.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return block.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));
const kinds = r => (r || []).map(o => o.k).join();

const FX = slice('const L56_FX = [', '\n{ const _pe56');
const { l56Fx, l56Norm } = run({}, FX + '\nreturn { l56Fx, l56Norm };');

test('the effects are read whole, with the long name (~) and with the short one', () => {
  const T = {
    'until end of turn, ~ becomes a 5/5 human soldier ally creature with indestructible that\'s still a planeswalker. prevent all damage that would be dealt to him this turn.': 'l56GideonAlly',
    'Until end of turn, Gideon becomes a 5/5 Human Soldier Ally creature with indestructible that\'s still a planeswalker. Prevent all damage that would be dealt to him this turn.': 'l56GideonAlly',
    'during target opponent\'s next turn, creatures that player controls attack gideon if able': 'l48Lure',
    '~ deals damage to target creature equal to the total number of instant and sorcery cards you own in exile and in your graveyard': 'l56RalDmg',
    'draw a card. at the beginning of the next end step, untap up to two lands': 'draw,l56EndUntap',
    'Target creature you don\'t control phases out. (Treat it and anything attached to it as though they don\'t exist until its controller\'s next turn.)': 'l56Phase',
    'discard your hand, then draw a card for each creature you control': 'l56AjaniDraw',
    'ajani deals 4 damage to each creature except for tokens you control': 'l56AjaniDmg',
    'for each opponent, return up to one target artifact or creature that player controls to its owner\'s hand': 'l56EachBounce',
    'exile target enchantment, tapped artifact, or tapped creature': 'l56NahiriEx',
    '~ deals 1 damage to each creature and planeswalker your opponents control': 'l56DmgOpps',
    'search your library for up to two basic land cards that share a land type, put them onto the battlefield tapped, then shuffle': 'l56Myriad'
  };
  for (const [t, k] of Object.entries(T)) assert.equal(kinds(l56Fx(t)), k, t);
  assert.equal(l56Fx('draw a card'), null, 'the rest of the sentences are left as they were');
  assert.equal(l56Fx('destroy target creature'), null);
});

test('the emblems of Teferi and Ral stay: they are not resolved when they are created', () => {
  const tef = l56Fx('you get an emblem with "whenever you draw a card, exile target permanent an opponent controls."');
  assert.equal(tef.length, 1); assert.equal(tef[0].k, 'l56Emb'); assert.equal(tef[0].on, 'draw'); assert.equal(kinds(tef[0].ops), 'exile');
  const ral = l56Fx('you get an emblem with "whenever you cast an instant or sorcery spell, this emblem deals 4 damage to any target and you draw two cards."');
  assert.equal(ral[0].k, 'l56Emb'); assert.equal(ral[0].on, 'is'); assert.equal(kinds(ral[0].ops), 'dmg,draw');
});

const l56Fix = (a, d) => { run({ l56Fx, l56Norm }, slice('function l56Fix(a, d) {', '\n{ const _ab56') + '\nreturn l56Fix;')(a, d); return a; };

test('loyalty abilities are only activated at sorcery speed, and the manual ones stop being manual', () => {
  const a = l56Fix({ acts: [{ loy: -3, cond: {}, ops: [], manual: true, text: '−3: target creature you don\'t control phases out.' }, { loy: 0, cond: { x: 1 }, ops: [{ k: 'x26JaceMill' }], text: '0: x' }, { tap: true, cond: {}, ops: [{ k: 'draw' }], text: '{t}: draw a card' }], manual: ['Habilidad −3 de lealtad: resuélvela a mano.', 'otra'], emptyOps: ['target creature you don\'t control phases out.'] }, { oracle_text: '' });
  assert.equal(a.acts[0].cond.sorcery, true); assert.equal(a.acts[0].manual, false); assert.equal(kinds(a.acts[0].ops), 'l56Phase');
  assert.deepEqual(a.acts[1].cond, { x: 1, sorcery: true }); assert.equal(kinds(a.acts[1].ops), 'x26JaceMill');
  assert.deepEqual(a.acts[2].cond, {}, 'the other abilities do not change');
  assert.deepEqual(a.manual, ['otra']); assert.deepEqual(a.emptyOps, []);
});

test('Arcane Denial draws later; Exotic Orchard looks at the lands of the opponents; Mobilized District costs less', () => {
  const den = l56Fix({ spell: [{ k: 'counter' }, { k: 'ctlDraw', n: 2 }, { k: 'draw', n: 1 }] }, { oracle_text: 'Counter target spell. Its controller may draw up to two cards at the beginning of the next turn\'s upkeep.\nYou draw a card at the beginning of the next turn\'s upkeep.' });
  assert.equal(kinds(den.spell), 'counter,l56Denial');
  assert.equal(l56Fix({ mana: { cols: ['ID'] } }, { oracle_text: '{T}: Add one mana of any color that a land an opponent controls could produce.' }).l56OppMana, true);
  assert.equal(l56Fix({ mana: { cols: ['ID'] } }, { oracle_text: '{T}: Add one mana of any color in your commander\'s color identity.' }).l56OppMana, undefined, 'Command Tower does not change');
  const md = l56Fix({ acts: [{ generic: 4, cond: {}, ops: [{ k: 'selfAnimate' }], text: '{4}: ~ becomes a 3/3 citizen creature with vigilance until end of turn. it\'s still a land. this ability costs {1} less to activate for each legendary creature and planeswalker you control.' }] }, { oracle_text: '' });
  assert.equal(md.acts[0].l56Less, true); assert.equal(kinds(md.acts[0].ops), 'selfAnimate');
});

test('Teferi, Time Raveler: the opponents only cast in their own main phases', () => {
  const G = { active: 0, phase: 'main', p: [{}, {}] };
  const perms = [[{ id: 1, tef: true }], []];
  const l56Locked = run({ G, oppsOf: s => [1 - s], alive: () => true, permsOf: s => perms[s], AB: c => ({ l56SorcOnly: c.tef }) }, slice('const l56Raveler', '\n{ const _uro56') + '\nreturn l56Locked;');
  assert.ok(l56Locked(1), 'not in the turn of another player'); assert.equal(l56Locked(0), null, 'its controller is free');
  G.active = 1; assert.equal(l56Locked(1), null, 'main phase'); G.phase = 'combat'; assert.ok(l56Locked(1), 'combat'); G.phase = 'post'; assert.equal(l56Locked(1), null, 'second main phase');
});

test('copies of a loyalty ability: only the ability just activated, once', () => {
  const ops = [{ k: 'tokens' }], other = [{ k: 'draw' }]; const c = { id: 7 };
  const G = { l56Act: { id: 7, s: 0, n: 2, t: 3 }, cards: { 7: c }, turnsTaken: 3 };
  const f = run({ G, l56T: () => G.turnsTaken, allActs: () => [{ ops }], log() {}, cn: () => 'x' }, slice('function l56Copies(ops, ctx) {', '\n{ const _ro56') + '\nreturn l56Copies;');
  assert.equal(f(other, { src: c, seat: 0 }), 0, 'another effect'); assert.equal(f(ops, { src: c, seat: 1 }), 0, 'another player');
  assert.equal(f(ops, { src: c, seat: 0 }), 2); assert.equal(f(ops, { src: c, seat: 0 }), 0, 'used');
});

test('Myriad Landscape: both lands share a land type', () => {
  const isType = (c, t) => c.t.includes(t);
  const share = run({ isType }, slice('const L56_BT', '\nconst l56Basics') + '\n' + slice('const l56Share', '\nfunction l56MyriadDo') + '\nreturn l56Share;');
  assert.equal(share({ t: ['island'] }, { t: ['island'] }), true); assert.equal(share({ t: ['island'] }, { t: ['mountain'] }), false);
});
