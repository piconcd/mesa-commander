import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 24: Secret of Bloodbending (controlling another player) and the review of every card of the decks
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}

test('controlling a player: whose seat a screen shows', () => {
  const G = { p: [{}, {}, {}, {}], l24: { pend: [], on: { o: 1, by: 2, ai: false } } }; const UIS = [0, 1, 2, 3].map(() => ({ prompts: [] }));
  const view = new Function('G', 'UIS', slice('const l24On = ', 'const l24Pend =') + slice('function l24View(k) {', 'function l24Begin(q) {') + '\nreturn l24View;')(G, UIS);
  assert.equal(view(2), 1, 'the controller sees the controlled seat'); assert.equal(view(0), 0); assert.equal(view(1), 1);
  UIS[2].targeting = {}; assert.equal(view(2), 2, 'asked something: their own screen'); UIS[2].targeting = null;
  G.l24.on.ai = true; assert.equal(view(2), 2, 'a bot that controls has no screen'); G.l24.on = null; assert.equal(view(2), 2);
});

test('controlling a player: the events of the controlled person are ignored and the controller acts as that seat', () => {
  const G = { p: [{}, {}, {}, {}], l24: { pend: [], on: { o: 1, by: 2, ai: false } } }; const UIS = [0, 1, 2, 3].map(() => ({ prompts: [] })); const ev = [];
  const NET = { lobby: [], remoteSeats: () => [0, 2], mode: 'host', inGame: true };
  const env = new Function('G', 'UIS', 'NET', 'SHADOW', 'netHostTickSeat', 'netHostEvent', 'asSeat', slice('const l24On = ', 'const l24Pend =') + slice('function l24View(k) {', 'function l24Begin(q) {') + slice('function l24NetHooks() {', '// playing alone on this computer') + '\nl24NetHooks(); return { NET, fire: (k, m) => netHostEvent(k, m) };')(
    G, UIS, NET, [null, {}, {}, null], () => {}, (k, m) => ev.push([k, m]), (k, f) => f());
  env.fire(1, 'x'); assert.deepEqual(ev, [], 'the controlled person only watches'); env.fire(2, 'y'); assert.deepEqual(ev, [[1, 'y']]); env.fire(0, 'z'); assert.deepEqual(ev[1], [0, 'z']);
  assert.deepEqual(NET.remoteSeats(), [0, 2, 1], 'the controlled seat is drawn too');
  assert.match(html, /you control target opponent during their next combat phase/);
  assert.match(html, /if \(s === on\.by\) l24Abort\(\)/, 'the controller leaves the game');
});

test('amounts «for each …»', () => {
  const G = { p: [{}, { gy: [1, 2] }, {}], cards: { 1: { d: 'Creature' }, 2: { d: 'Land' } } }; const perms = [{ ctl: 1, t: ['elf', 'creature'] }, { ctl: 2, t: ['elf', 'creature'] }, { ctl: 2, t: ['creature'] }];
  const env = new Function('G', 'permsAll', 'permsOf', 'fxIs', 'isCreature', 'isLand', 'D', 'oppsOf', 'alive', slice('function l24Spec(t) {', '{ const _ao24 = applyOp;') + '\nreturn { l24Spec, l24Count };')(
    G, () => perms, s => perms.filter(x => x.ctl === s), (x, ts) => ts.some(t => x.t.includes(t)), x => x.t.includes('creature'), () => false, c => ({ type_line: c.d }), () => [0, 2], () => true);
  const n = t => env.l24Count(env.l24Spec(t), 1);
  assert.equal(n('elf on the battlefield'), 2); assert.equal(n('elf you control'), 1); assert.equal(n('creature card in your graveyard'), 1); assert.equal(n('opponent you have'), 2); assert.equal(n('creature your opponents control'), 2); assert.equal(n('opponent who controls fewer creatures than you'), 1);
  assert.equal(env.l24Spec('something nobody counts'), null);
});

test('protection is read from the keyword line', () => {
  const env = new Function('KW_LIST', 'D', 'isType', slice('const L24_PROT = ', '{ const _pf24 = l15ProtFrom;') + '\nreturn { l24ProtOf, l24ProtHit };')(['flying', 'trample'], c => c, (c, t) => c.type_line.toLowerCase().includes(t));
  assert.deepEqual(env.l24ProtOf({ oracle_text: 'Flying, first strike, lifelink, protection from Demons and from Dragons' }), ['demons', 'dragons']);
  assert.deepEqual(env.l24ProtOf({ oracle_text: 'Protection from white (reminder.)\nWhenever a creature dies, you gain 2 life.' }), ['white']);
  assert.deepEqual(env.l24ProtOf({ oracle_text: 'Target creature gains protection from red until end of turn.' }), [], 'an effect, not a keyword');
  assert.deepEqual(env.l24ProtOf({ oracle_text: 'Equipped creature has protection from black.' }), []);
  assert.equal(env.l24ProtHit(['white'], { colors: ['W'], type_line: '' }), true); assert.equal(env.l24ProtHit(['white'], { colors: ['R'], type_line: '' }), false); assert.equal(env.l24ProtHit(['demons'], { colors: [], type_line: 'Creature — Demon' }), true);
});

test('«spend this mana only to …»', () => {
  const allow = new Function('isType', 'D', 'abOf', 'creTypes', slice('function l24Allow(txt, cost, src) {', 'const L24_FREE =') + '\nreturn l24Allow;')((c, t) => c.t.includes(t), c => ({ type_line: c.tl || '' }), () => ({}), () => ['Elf']);
  const ally = 'cast an ally spell or activate an ability of an ally source';
  assert.equal(allow(ally, { l24c: { t: ['ally'] } }, {}), true); assert.equal(allow(ally, { l24c: { t: ['elf'] } }, {}), false); assert.equal(allow(ally, { l24a: { t: ['ally'] } }, {}), true); assert.equal(allow(ally, {}, {}), false, 'unknown purpose');
  assert.equal(allow("cast a legendary spell, and that spell can't be countered", { l24c: { t: [], tl: 'Legendary Creature' } }, {}), true);
  assert.equal(allow('cast a lesson or shrine spell', { l24c: { t: ['shrine'] } }, {}), true);
  const ch = 'cast a creature spell of the chosen type or activate an ability of a creature source of the chosen type'; assert.equal(allow(ch, { l24c: { t: ['creature'] } }, { chosenType: 'Elf' }), true); assert.ok(!allow(ch, { l24c: { t: ['creature'] } }, { chosenType: 'Goblin' }));
});

test('sentences that were read by halves', () => {
  const PE = t => (t.startsWith('destroy target') ? [{ k: 'destroy', f: 'x' }] : t === 'destroy all creatures' ? [{ k: 'wipe' }] : t.startsWith('draw') ? [{ k: 'draw', n: 1 }] : t.startsWith('create a 3/3') ? [{ k: 'tokens', kw: t.split(' ').pop() }] : t.startsWith('exile target') ? [{ k: 'exile' }] : []);
  const s = new Function('cdNum', slice('function l24Sent(t, PE) {', 'const l24Known =') + '\nreturn l24Sent;')(w => ({ two: 2, three: 3 })[w] || 0);
  assert.deepEqual(s('target player draws two cards and loses 2 life', PE), [{ k: 'l24DrawT', n: 2, lose: 2 }]);
  assert.equal(s('you may draw a card', PE)[0].k, 'l24May');
  assert.deepEqual(s('destroy target permanent an opponent controls. its controller may search their library for a basic land card, put it onto the battlefield, then shuffle', PE).map(o => o.k), ['destroy', 'l24Basic']);
  assert.deepEqual(s("return a creature you control to its owner's hand, then destroy all creatures", PE).map(o => o.k), ['l24ReturnOwn', 'wipe']);
  assert.deepEqual(s('create a 3/3 colorless golem artifact creature token with flying, a 3/3 colorless golem artifact creature token with vigilance, and a 3/3 colorless golem artifact creature token with trample', PE).map(o => o.kw), ['flying', 'vigilance', 'trample']);
  assert.deepEqual(s("choose a creature type. destroy all creatures that aren't of the chosen type", PE), [{ k: 'l24Kindred' }]);
  assert.equal(s('draw a card', PE), null);
});
