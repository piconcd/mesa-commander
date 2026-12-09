import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 39: Sunken Palace («when you spend this mana to cast a spell or activate an ability, copy that spell or ability»)
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));

test('it is no longer pending and its ability is read', () => {
  const block = slice("L31_PEND.delete('Sunken Palace');", '\n{ const _cs39 = castSpell;');
  assert.ok(html.indexOf("L31_PEND.delete('Sunken Palace')") > html.indexOf("for (const n of ['Sunken Palace']) L31_PEND.add(n);"), 'removed after it was added');
  assert.match(block, /exile seven cards from your graveyard: add \\\{u\\\}\\\. when you spend this mana to cast a spell or activate an ability, copy that spell or ability/);
  assert.match(block, /ops: \[\{ k: 'fxExileGy', n: 7 \}, \{ k: 'l39Sunken' \}\], cond: \{ fxGy: 7 \}/, 'cost: {1}{U}, {T} and seven cards of your graveyard');
});

test('the payment that spends the marked {U} marks only the spell or ability that comes right after it', () => {
  const G = { turnsTaken: 4, p: { 0: { pool: [{ cols: ['G'] }, { cols: ['U'], l39: true }] } } };
  let paid = null; const env = { G, pay: (s, sol) => { paid = sol; G.p[s].pool = []; } };
  const f = run(env, slice('{ const _py39 = pay;', '\n}; }') + '\n}; }\n' + slice('const l39Take =', '\n') + '\nreturn { pay, l39Take };');
  f.pay(0, { pool: [1] });
  assert.ok(paid, 'the real payment happens');
  assert.deepEqual(G.p[0].l39Pend, { n: 1, t: 4 });
  assert.equal(f.l39Take(0), 1, 'the next spell or ability is copied once');
  assert.equal(f.l39Take(0), 0, 'only once');
  G.p[0].pool = [{ cols: ['U'], l39: true }]; f.pay(0, { pool: [] });
  assert.equal(G.p[0].l39Pend, null, 'a payment that does not use it changes nothing');
  G.p[0].pool = [{ cols: ['U'], l39: true }]; f.pay(0, { pool: [0] }); G.turnsTaken = 5;
  assert.equal(f.l39Take(0), 0, 'not in another turn');
});

test('the copy: spells use the copies of Breeches, abilities run again; bots use it for spells worth copying', () => {
  assert.match(slice('{ const _fe39 = fxEv;', '\n}; }'), /info\.c\.l35Copy = \(info\.c\.l35Copy \|\| 0\) \+ n/);
  assert.match(slice('function l39ActCopies(ops, ctx) {', '\n}'), /allActs\(c\)\.some\(a => a\.ops === ops\)/, 'only the ability that was activated, not a trigger of the same card');
  const bot = slice('function l39BotPalace(s, c, opts) {', '\n}');
  assert.match(bot, /G\.p\[s\]\.gy\.length < 7/);
  assert.match(bot, /solve\(s, \{ generic: 1, pips: \[\] \}, pal\)/, 'one more mana, the Palace is tapped');
});
