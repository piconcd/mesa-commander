import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 34: errors seen in a game (shroud and hexproof, a player who leaves the game, an Equipment under its creature)
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));

test('shroud and hexproof stop «destroy / exile / return / tap target …»', () => {
  const kw = (c, k) => (c.kw || []).includes(k);
  const f = run({ hasKw: kw }, slice('const L34_HEX_KINDS =', '\n{ const _vt34 = validTarget;') + '\nreturn l34HexBlocks;');
  const shroud = { zone: 'bf', ctl: 1, kw: ['shroud'] }, hex = { zone: 'bf', ctl: 1, kw: ['hexproof'] }, myHex = { zone: 'bf', ctl: 0, kw: ['hexproof'] }, myShroud = { zone: 'bf', ctl: 0, kw: ['shroud'] }, plain = { zone: 'bf', ctl: 1, kw: [] };
  for (const k of ['bounce', 'destroy', 'exile', 'tap', 'dmg']) {
    assert.equal(f({ k }, { seat: 0 }, { card: shroud }), true, k + ': shroud (Lightning Greaves)');
    assert.equal(f({ k }, { seat: 0 }, { card: hex }), true, k + ': hexproof of an opponent (Swiftfoot Boots)');
    assert.equal(f({ k }, { seat: 0 }, { card: myHex }), false, k + ': your own hexproof creature can be targeted');
    assert.equal(f({ k }, { seat: 0 }, { card: myShroud }), true, k + ': shroud, even yours');
    assert.equal(f({ k }, { seat: 0 }, { card: plain }), false, k);
  }
  assert.equal(f({ k: 'bounce', ignoreHex: true }, { seat: 0 }, { card: shroud }), false, 'cards that ignore it');
  assert.equal(f({ k: 'draw' }, { seat: 0 }, { card: shroud }), false, 'not a target');
});

test('a player who leaves the game: what entered under their control is exiled, what they took goes back (CR 800.4a)', () => {
  const G = { p: { 0: {}, 1: {}, 2: {}, 3: { dead: true } } };
  const perms = [
    { id: 1, owner: 1, ctl: 0, inCtl: 0 }, // a card of another player that I cast (Jeleva, Thief of Sanity, Inevitable Betrayal)
    { id: 2, owner: 2, ctl: 0, inCtl: 2 }, // I gained control of it
    { id: 3, owner: 1, ctl: 0, inCtl: 2 }, // player 2 reanimated it and I took it
    { id: 4, owner: 0, ctl: 0, inCtl: 0 }, // mine: the engine already exiles it
    { id: 5, owner: 1, ctl: 1, inCtl: 1 }, // not mine
    { id: 6, owner: 1, ctl: 0 }, // unknown: as before (back to its owner)
    { id: 7, owner: 1, ctl: 0, inCtl: 3 } // the one who controlled it before is out too: as before
  ];
  const plan = run({ G, permsAll: () => perms, alive: s => !G.p[s].dead }, slice('function l34LeavePlan(s) {', '\n{ const _el34 = eliminate;') + '\nreturn l34LeavePlan(0);');
  assert.deepEqual(plan.map(x => [x.c.id, x.to, x.ctl]), [[1, 'exile', undefined], [3, 'ctl', 2]]);
  assert.match(html, /if \(c && to === 'bf' && from !== 'bf' && c\.zone === 'bf'\) c\.inCtl = c\.ctl;/, 'who it entered the battlefield under');
  assert.match(slice('{ const _el34 = eliminate;', '\n{ const st = document.createElement'), /if \(x\.to === 'exile'\) \{ moveCard\(c, 'exile'\);/);
});

test('choosing a target: an Equipment or Aura under its creature is spread out so it can be touched', () => {
  assert.match(html, /\.stack\.att:has\(\.card\.tgt\) \.slot\+\.slot\{margin-left:calc\(var\(--cw\)\*\.08\)\}/);
});
