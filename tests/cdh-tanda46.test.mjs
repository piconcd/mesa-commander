import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 46: the third batch of cards of the «CDH» decks
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const start = html.indexOf('   Tanda 46:');
const block = html.slice(start, html.indexOf('</script>', start));

function slice(from, to) {
  const begin = html.indexOf(from, start);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}

test('the block is at the end of the script, after tanda 44', () => {
  assert.ok(start > html.indexOf('   Tanda 44:') && html.indexOf('   Tanda 44:') > 0);
  assert.ok(html.indexOf('<script src="/config.js">') > start);
});

test('damage that is doubled or halved: Twinflame Tyrant, Gisela and Temple Altisaur', () => {
  const code = slice('function l46DmgMod(', '\n}\n') + '\n}';
  const perms = { 0: [], 1: [], 2: [] };
  const env = {
    G: { p: [{}, {}, {}] },
    oppsOf: s => [0, 1, 2].filter(x => x !== s),
    permsOf: s => perms[s], permsAll: () => [...perms[0], ...perms[1], ...perms[2]],
    AB: y => y.ab, isCreature: c => !!c.cre, l42Typ: (c, t) => c.t === t
  };
  const f = new Function(...Object.keys(env), code + '\nreturn l46DmgMod;')(...Object.values(env));
  const src = { ctl: 0 };
  assert.equal(f(src, 1, 3, null), 3, 'nothing on the battlefield');
  perms[0] = [{ ctl: 0, ab: { l46Twin: true } }];
  assert.equal(f(src, 1, 3, null), 6, 'Twinflame Tyrant doubles the damage to an opponent');
  assert.equal(f({ ctl: 1 }, 0, 3, null), 3, 'but not the damage its controller is dealt');
  perms[1] = [{ ctl: 1, ab: { l46GiselaHalf: true } }];
  assert.equal(f(src, 1, 5, null), 4, 'doubled and halved: the player who is dealt the damage picks the order (min of 2*2 and half of 10)');
  perms[0] = []; perms[1] = [{ ctl: 1, ab: { l46GiselaX2: true } }];
  assert.equal(f(src, 1, 3, null), 3, 'Gisela does not double the damage its controller is dealt');
  assert.equal(f({ ctl: 1 }, 0, 3, null), 6, 'Gisela doubles the damage to its opponents');
  const dino = { zone: 'bf', cre: true, t: 'dinosaur', ctl: 2, ab: {} };
  perms[1] = []; perms[2] = [dino, { ctl: 2, ab: { l46Altisaur: true } }];
  assert.equal(f(src, 2, 7, dino), 1, 'Temple Altisaur leaves 1 of the damage to another Dinosaur');
});

test('the effects are applied before the damage is dealt (lifelink and commander damage see the real amount)', () => {
  assert.match(block, /\{ const _dd46 = dealDamage; dealDamage = function \(c, n, src\) \{/);
  assert.match(block, /\{ const _dp46 = damagePlayer; damagePlayer = function \(s, n, src\) \{/);
  assert.match(block, /ewCombatHit = function \(x\) \{\n  l46Ok\(\(\) => \{[^\n]*x\.n = v;[^\n]*G\.l46Skip = \{ src: x\.src, pl: x\.pl \}/);
  // Bloodletter: only during its controller's turn and only to opponents
  assert.match(block, /G\.active !== s\) \{ const k = permsOf\(G\.active\)\.filter\(y => AB\(y\)\.l46Bloodletter\)\.length; if \(k && oppsOf\(G\.active\)\.includes\(s\)\)/);
});

test('the lines of the new cards are read', () => {
  for (const flag of ['l46Twin', 'l46GiselaX2', 'l46GiselaHalf', 'l46Altisaur', 'l46Bloodletter', 'l46Mauhur', 'l46DelneyBlk', 'l46DelneyTrig', 'l46Rith', 'l46KeepRed', 'l46Veyran', 'l46Isshin', 'l46Prowl', 'l46Seph'])
    assert.match(block, new RegExp(`return l31Flag\\(a, '${flag}', true\\)`), flag);
  for (const s of [
    'you may cast target instant card from your graveyard without paying its mana cost. if that spell would be put into your graveyard, exile it instead',
    'you may pay {x}. when you do, he deals x damage to target player',
    'you get an emblem with "if you control a creature, damage that would reduce your life total to less than 1 reduces it to 1 instead."'
  ]) assert.ok(block.includes(`'${s}'`), s);
});

test('Veyran and Isshin only add triggers caused by casting or attacking', () => {
  const code = slice('function l46TrigPlus(', '\n}\n') + '\n}';
  const veyran = { ctl: 0, zone: 'bf', ab: { l46Veyran: true } }, isshin = { ctl: 0, zone: 'bf', ab: { l46Isshin: true } };
  let mine = [];
  const G = { p: [{}, {}], l46Cast: [] };
  const env = { G, permsOf: () => mine, AB: y => y.ab };
  const f = new Function(...Object.keys(env), code + '\nreturn l46TrigPlus;')(...Object.values(env));
  const ab = { castSelfIS: [{}], castSelfNC: [{ ops: [{}] }], castAnyIS: [], castNonCre: [], attack: [{}], allyAttacks: [], equipAttack: [], youAttack: [], draw: [{}] };
  const src = { ctl: 0, zone: 'bf', ab };
  mine = [veyran];
  assert.equal(f(src, ab.castSelfIS), 1, 'Veyran: «whenever you cast an instant or sorcery»');
  assert.equal(f(src, ab.castSelfNC[0].ops), 0, 'a noncreature spell that is not an instant or sorcery');
  G.l46Cast = [{ s: 0, is: true }];
  assert.equal(f(src, ab.castSelfNC[0].ops), 1, 'a noncreature spell that is an instant');
  assert.equal(f(src, ab.attack), 0, 'Veyran does not add attack triggers');
  mine = [isshin];
  assert.equal(f(src, ab.attack), 1, 'Isshin: «whenever this creature attacks»');
  assert.equal(f(src, ab.draw), 0, 'other triggers are not doubled');
});

test('Ashling and Electro keep their red mana (tanda 17 keeps the pool between turns)', () => {
  assert.match(block, /\{ const _kg46 = l17KeepGreen; l17KeepGreen = function \(s, before\) \{/);
  assert.match(block, /\.filter\(u => u && \(u\.cols \|\| \[\]\)\.includes\('R'\)/);
});
