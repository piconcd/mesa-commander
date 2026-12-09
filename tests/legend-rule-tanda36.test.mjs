import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 36: the legend rule (CR 704.5j)
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));

function world(perms, extra = {}) {
  const defs = { Beckett: { name: 'Admiral Beckett Brass', type_line: 'Legendary Creature — Human Pirate' }, Copy: { name: 'Admiral Beckett Brass', type_line: 'Creature — Human Pirate' }, Sol: { name: 'Sol Ring', type_line: 'Artifact' }, Gallery: { name: 'Mirror Gallery', type_line: 'Artifact' }, Spider: { name: 'Spider Hero', type_line: 'Legendary Creature — Spider' } };
  const G = { turnsTaken: 7, defs, p: { 0: {}, 1: {}, 2: {} } };
  const abs = extra.abs || {};
  const env = {
    G, D: c => defs[c.n], AB: c => abs[c.n] || {}, permsAll: () => perms, value: c => c.v || 1,
    typeMatchDef: (d, f) => new RegExp('\\b' + f.replace(/s$/, '') + '\\b', 'i').test(d.type_line), isType: (c, t) => new RegExp('\\b' + t + '\\b', 'i').test(defs[c.n].type_line)
  };
  const code = slice('const l36IsLeg =', '\nfunction l36Apply(') + '\nreturn { l36Groups, l36Keep, l36Exempt };';
  return run(env, code);
}
const card = (id, n, ctl, more = {}) => Object.assign({ id, n, ctl, zone: 'bf', cnt: {} }, more);

test('two legendary permanents with the same name and the same controller break the rule', () => {
  const a = card(1, 'Beckett', 0), b = card(2, 'Beckett', 0), c = card(3, 'Beckett', 1), d = card(4, 'Copy', 1), e = card(5, 'Sol', 0), f = card(6, 'Sol', 0);
  const { l36Groups } = world([a, b, c, d, e, f]);
  const g = l36Groups();
  assert.equal(g.length, 1, 'only player 0: player 1 has one legendary Beckett and a copy that is not legendary; Sol Ring is not legendary');
  assert.equal(g[0][0], 0);
  assert.deepEqual(g[0][1].map(x => x.id), [1, 2]);
});

test('what a bot keeps: its commander, then counters and Equipment', () => {
  const plain = card(1, 'Beckett', 0, { token: true }), withCtr = card(2, 'Beckett', 0, { cnt: { p1: 2 } }), cmd = card(3, 'Beckett', 0, { isCmd: true });
  assert.equal(world([plain, withCtr]).l36Keep([plain, withCtr]).id, 2);
  assert.equal(world([plain, withCtr, cmd]).l36Keep([plain, withCtr, cmd]).id, 3);
});

test('the cards that switch it off', () => {
  const a = card(1, 'Beckett', 0), b = card(2, 'Beckett', 0);
  // Mirror Gallery: for everyone
  assert.equal(world([a, b, card(3, 'Gallery', 2)], { abs: { Gallery: { l36NoLeg: { own: false, f: '' } } } }).l36Groups().length, 0);
  // Sakashima / Mirror Box: only for the one who controls it
  assert.equal(world([a, b, card(3, 'Gallery', 0)], { abs: { Gallery: { l35NoLegend: true } } }).l36Groups().length, 0);
  assert.equal(world([a, b, card(3, 'Gallery', 1)], { abs: { Gallery: { l35NoLegend: true } } }).l36Groups().length, 1);
  // «… to spiders you control»: only Spiders
  const s1 = card(4, 'Spider', 0), s2 = card(5, 'Spider', 0);
  const g = world([a, b, s1, s2, card(3, 'Gallery', 0)], { abs: { Gallery: { l36NoLeg: { own: true, f: 'spiders' } } } }).l36Groups();
  assert.deepEqual(g.map(x => x[1][0].n), ['Beckett']);
});

test('it is a state-based action and it is wired', () => {
  assert.match(html, /const _sba36 = sba; let busy = false; sba = function \(\)/);
  assert.match(slice('function l36Apply(', '\n}'), /moveCard\(c, 'gy'\)/, 'put into the graveyard: indestructible does not help');
  assert.match(slice('function l36Line(a, l) {', '\n}'), /legend rule/);
  assert.match(html, /seatOps\(s, \[\{ k: 'l36Legend'/, 'a human chooses which one stays');
});
