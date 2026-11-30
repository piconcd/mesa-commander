import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 23 (the hard cards of the decks that come with the app)
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}

test('copies with exceptions: the sentence and the definition of the copy', () => {
  const G = { defs: { Dragon: { name: 'Dragon', type_line: 'Legendary Creature — Dragon', oracle_text: 'Flying', power: '6', toughness: '6', kw: ['Flying'] } } };
  const env = new Function('G', 'cap', 'kwList', slice('const l23BaseKey = ', '// create tokens that are copies;') + '\nreturn { l23CopyKey, l23Exc };')(G, s => s[0].toUpperCase() + s.slice(1), t => t.split(' and ').filter(k => k === 'haste'));
  assert.deepEqual(env.l23Exc("it's not legendary and it's a 4/4 hero in addition to its other types"), { nonleg: true, pt: [4, 4], subs: ['Hero'] });
  assert.deepEqual(env.l23Exc("it's a 5/5 artifact creature in addition to its other types and has haste"), { pt: [5, 5], types: ['Artifact', 'Creature'], kws: ['haste'] });
  assert.deepEqual(env.l23Exc("it's 1/1 and it's a nightmare in addition to its other types"), { pt: [1, 1], subs: ['Nightmare'] });
  assert.equal(env.l23Exc('it has something strange'), null, 'not understood: no half effects');
  const k = env.l23CopyKey({ n: 'Dragon' }, { nonleg: true, pt: [4, 4], types: ['Artifact'], subs: ['Hero'], kws: ['haste'] }); const d = G.defs[k];
  assert.equal(d.name, 'Dragon', 'same name'); assert.equal(d.type_line, 'Artifact Creature — Dragon Hero'); assert.deepEqual([d.power, d.toughness], ['4', '4']); assert.match(d.oracle_text, /Flying\nHaste/);
  assert.equal(G.defs.Dragon.type_line, 'Legendary Creature — Dragon', 'the original card does not change');
  assert.equal(env.l23CopyKey({ n: 'x', l23Real: 'Dragon' }, {}), 'Dragon');
});

test('tokens: one extra for each event, not for each token', () => {
  const G = { p: [{}, {}] }; const made = []; const post = [];
  const env = new Function('G', 'permsOf', 'AB', 'alive', 'tokenCap', 'makeToken', 'log', 'pn', 'TREASURE', 'isType', 'D', 'setTimeout0', slice('const l23TokInfo =', '{ const _oe23c = onEnter;') + '\nreturn { l23TokNote, l23TokExtra };')(
    G, () => [{ ab: { l23Xorn: true } }, { ab: { l23Thop: true } }], x => x.ab, () => true, () => false, (s, t) => made.push(t.name), () => {}, () => '', { name: 'Treasure' }, (c, t) => c.d.includes(t), c => ({ type_line: c.d }), f => post.push(f));
  const tre = { token: true, ctl: 1, d: 'artifact treasure' };
  G.l23Frame = [{}]; env.l23TokNote(tre); env.l23TokNote(tre); env.l23TokNote(tre); env.l23TokExtra(1, G.l23Frame[0][1]);
  assert.deepEqual(made, ['Treasure', 'Thopter'], 'three Treasures of one effect: one more Treasure and one Thopter');
  G.l23Frame = []; made.length = 0; env.l23TokNote(tre); env.l23TokNote(tre); assert.equal(post.length, 1); post[0](); assert.deepEqual(made, ['Treasure', 'Thopter']);
});

test('targets are chosen on casting and used when it resolves, if they are still legal', async () => {
  const card = { id: 7, zone: 'stack' }; const G = { cards: { 7: card } }; let legal = true;
  const L23_PRE = new WeakMap(), L23_CTX = new WeakMap(); const asked = [];
  const pick = new Function('G', 'L23_PRE', 'L23_CTX', 'alive', 'validTarget', 'log', 'cn', 'pickTarget', slice('const l23SameOp =', 'async function l23Gather') + slice('const l23Still =', '{ const _cs23 = castSpell;') + '\nreturn pickTarget;')(
    G, L23_PRE, L23_CTX, () => true, () => legal, () => {}, () => '', op => { asked.push(op.k); return Promise.resolve('asked'); });
  const op = { k: 'dmg', f: 'creature', n: 3 }; const t = { card: { id: 1 } }; const ctx = { seat: 1, src: card, respTo: null };
  L23_PRE.set(card, { human: true, list: [{ op, t }] });
  assert.equal(await pick(op, ctx), 'asked', 'still on the stack: it is asked'); card.zone = 'gy';
  assert.equal(await pick({ ...op }, ctx), t, 'resolving: the chosen target'); assert.equal(await pick(op, ctx), 'asked', 'used only once');
  L23_PRE.set(card, { human: true, list: [{ op, t }] }); legal = false; assert.equal(await pick(op, ctx), null, 'no longer legal');
  L23_PRE.set(card, { human: true, list: [{ op, t }] }); legal = true; assert.equal(await pick(op, { seat: 1, src: card, amount: 0 }), 'asked', 'a copy chooses new targets');
});

test('changing targets and countering abilities', () => {
  const pre = [{ id: 5 }, null]; const sp = { id: 9, castBy: 2 };
  const L23_PRE = new WeakMap([[sp, { pre, rops: [{ k: 'destroy' }, { k: 'draw' }] }]]);
  const env = new Function('G', 'L23_PRE', 'D', 'abOf', 'isCreature', slice('const l23SpellCtl =', 'const l23ObjCtl =') + slice('function l23CounterOk(op, s, o) {', 'function l23CounterDo') + '\nreturn { l23Targets, l23CounterOk };')(
    { cards: {} }, L23_PRE, c => ({ type_line: c.tl || 'Instant' }), () => ({}), () => true);
  const tg = env.l23Targets({ sp }); assert.equal(tg.length, 1); tg[0].set({ card: { id: 6 } }); assert.equal(pre[0].id, 6, 'the spell keeps the new target');
  const ab = { seat: 2, tg: [{ op: { k: 'dmg' }, t: { id: 1, ctl: 0 } }], ctx: {} };
  assert.equal(env.l23CounterOk({ mine: true }, 0, { ab }), true, 'it targets a creature of player 0'); assert.equal(env.l23CounterOk({ mine: true }, 1, { ab }), false);
  assert.equal(env.l23CounterOk({}, 2, { ab }), false, 'not your own'); assert.equal(env.l23CounterOk({ is: true }, 0, { sp: { castBy: 2, tl: 'Creature' } }), false);
});

test('abilities only wait in the queue when somebody could respond to them', () => {
  const src = slice('{ const _ro23 = runOpsAI;', '{ const _uo23 = userOps;');
  assert.match(src, /!L23_FLUSH && l23IsAb\(ops, ctx\) && l23AnyResp\(ctx\.seat\)/);
  assert.match(html, /function l23AnyResp\(s\) \{ if \(!l23Gate\(\)\) return false;/);
  assert.match(html, /if \(typeof l23Note === 'function'\) l23Note\(c, pre, rops\);/);
});

test('miracle reduced by {4}; types and flashback that come and go', () => {
  const less = new Function('parseCost', slice('const l23Less4 =', 'function l23GyWant') + '\nreturn l23Less4;')(t => ({ generic: +((t.match(/\{(\d+)\}/) || [0, 0])[1]) }));
  assert.equal(less('{4}{U}{U}'), '{U}{U}'); assert.equal(less('{6}{W}'), '{2}{W}'); assert.equal(less('{2}'), '{0}'); assert.equal(less('{X}{3}{B}'), '{X}{B}');
  const G = { defs: { Bolt: { name: 'Bolt', oracle_text: 'x', type_line: 'Instant' } } };
  const env = new Function('G', slice('const l23Unreal =', 'function l23Mountains') + slice('function l23Grant(c, txt) {', 'const l23Less4 =') + '\nreturn { l23Grant, l23Unreal };')(G);
  const c = { n: 'Bolt' }; env.l23Grant(c, 'Flashback {R}'); assert.equal(c.l23Real, 'Bolt'); assert.match(G.defs[c.n].oracle_text, /Flashback \{R\}$/); assert.equal(G.defs[c.n].name, 'Bolt');
  env.l23Unreal(c); assert.deepEqual([c.n, c.l23Real], ['Bolt', null]);
});

test('lose flying and the cards that stop losing the game are wired', () => {
  const no = new Function('G', slice('function l23NoKw(c, k) {', '{ const _ae23 = fxAnthemExtra;') + '\nreturn l23NoKw;');
  const G = { turnsTaken: 4, l23Arch: [1], l23Drill: [{ t: 4, s: 1 }] };
  assert.equal(no(G)({ zone: 'bf', ctl: 2 }, 'flying'), true); assert.equal(no(G)({ zone: 'bf', ctl: 1 }, 'flying'), false);
  assert.equal(no(G)({ zone: 'bf', ctl: 2 }, 'indestructible'), true); G.turnsTaken = 5; assert.equal(no(G)({ zone: 'bf', ctl: 2 }, 'hexproof'), false, 'only until end of turn');
  assert.match(html, /const hasKw = \(c, k\) => \(\(k === 'flying' \|\| k === 'hexproof' \|\| k === 'indestructible'\) && l23NoKw\(c, k\)\)/);
  assert.match(html, /why !== 'marcado a mano'/, 'conceding still works');
});
