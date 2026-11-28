import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 17: the «easy» and «medium» cards of The Lord of the Rings and The Hobbit
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const typeOf = c => (c.type || '') + ' ' + (c.addTypes || []).join(' ');

test('amass with any creature type: a new Army of that type, or the old one becomes that type too', () => {
  const perms = [], logs = [];
  const G = { p: [{ dead: false }] };
  const env = new Function('G', 'permsOf', 'D', 'isType', 'makeToken', 'addCounters', 'log', 'pn',
    slice('const l17Army = s =>', 'const l17Flag') + slice('function l17Amass(s, X, kind, by) {', '// excess damage') + '\nreturn { l17Amass, l17Army };')(
    G, () => perms, c => ({ type_line: c.type }), (c, t) => new RegExp('\\b' + t + '\\b', 'i').test(typeOf(c)),
    (s, spec) => { const c = { type: spec.type, name: spec.name, cnt: {} }; perms.push(c); return c; }, (c, n) => { c.cnt.p1 = (c.cnt.p1 || 0) + n; }, m => logs.push(m), () => 'Ana');
  env.l17Amass(0, 0, 'Goblin'); assert.equal(perms.length, 0, 'amass 0 does nothing');
  env.l17Amass(0, 3, 'Goblin');
  assert.deepEqual([perms.length, perms[0].name, perms[0].type, perms[0].cnt.p1], [1, 'Goblin Army', 'Token Creature — Goblin Army', 3]);
  env.l17Amass(0, 2, 'Orc');
  assert.deepEqual([perms.length, perms[0].cnt.p1, perms[0].addTypes], [1, 5, ['Orc']], 'the same Army, now also an Orc');
  assert.match(logs.join(' '), /amasa Trasgos 3/);
});

test('blocks: «must be blocked if able» and «can\'t be blocked by more than one creature»', () => {
  const cards = { 1: { id: 1, zone: 'bf', p: 3, v: 3 }, 2: { id: 2, zone: 'bf', p: 2, v: 2 }, 3: { id: 3, zone: 'bf', p: 1, v: 1 } };
  const G = { turnsTaken: 7, cards };
  const atk = { id: 9, zone: 'bf', l17OneBlkT: 7 }, frodo = { id: 8, zone: 'bf', frodo: true };
  const env = new Function('G', 'AB', 'fxIsRB', 'bestBy', 'P', 'log', 'cn', 'permsOf', 'isCreature', 'canBlock', 'value',
    slice('const l17MustBlk = a =>', '{ const _ab17 = aiBlocks;') + '\nreturn { l17FixBlocks, l17MustBlk, l17OneBlk };')(
    G, c => ({ l17Frodo: !!c.frodo }), c => c === frodo, (l, f) => l.slice().sort((a, b) => f(b) - f(a))[0] || null, c => c.p, () => {}, c => '#' + c.id,
    () => Object.values(cards), () => true, () => true, c => c.v);
  const r = { 1: 9, 2: 9 }; env.l17FixBlocks(1, [atk], r);
  assert.deepEqual(Object.keys(r), ['1'], 'only one blocker stays: the strongest');
  assert.equal(env.l17MustBlk(frodo), true, 'Frodo, the Ring-bearer, must be blocked');
  const r2 = { 1: 9 }; env.l17FixBlocks(1, [frodo], r2);
  assert.equal(r2[3], 8, 'the cheapest free creature blocks Frodo');
  assert.equal(env.l17MustBlk({ id: 5, zone: 'bf', l17MustT: 6 }), false, 'Glorfindel\'s mode lasts only this turn');
  assert.equal(env.l17MustBlk({ id: 5, zone: 'bf', l17MustT: 7 }), true);
});

test('a creature removed from combat leaves the attacks', () => {
  const G = { combatId: 4, cards: { 1: { l17Rm: 4 }, 2: {}, 3: { l17Rm: 3 } } };
  const env = new Function('G', slice('const l17IsRm = c =>', '/* ---------- blocks:') + '\nreturn l17SpliceRm;')(G);
  const attacks = [{ id: 1, to: 2 }, { id: 2, to: 2 }, { id: 3, to: 3 }]; const byDef = { 2: [1, 2], 3: [3] };
  env(attacks, byDef);
  assert.deepEqual(attacks.map(a => a.id), [2, 3], 'removed in this combat (not in an earlier one)');
  assert.deepEqual(byDef, { 2: [2], 3: [3] });
});

test('the card texts are read', () => {
  const env = new Function(slice('function l17Sentence(t) {', '{ const _pe17 = parseEffects;') + '\nreturn l17Sentence;')();
  assert.deepEqual(env("destroy up to one other target creature. its controller amasses goblins x, where x is that creature's power. if you controlled that creature, draw a card"), [{ k: 'l17Azog', tg: 'cre', harm: true }]);
  assert.deepEqual(env('scry 2, then you may reveal the top card of your library. if a creature card is revealed this way, put it onto the battlefield tapped and attacking. until your next turn, it gains trample if you control a dwarf and hexproof if you control an elf').map(o => o.k), ['scry', 'l17Doors']);
  assert.deepEqual(env('you may cast an instant or sorcery spell from your hand with mana value less than or equal to that damage without paying its mana cost'), [{ k: 'l15Free', f: 'is', mvCnt: 'x' }]);
  assert.deepEqual(env("put an influence counter on ~ and scry 2. then target opponent may have you draw a card. if that player doesn't, you mill x cards, where x is the number of influence counters on ~, and that player loses life equal to the total mana value of those cards").map(o => o.k), ['l17PalCtr', 'scry', 'l17Palantir']);
  assert.equal(env('destroy target creature'), null);
});

test('lines with costs: Barad-dûr, Wizard\'s Rockets, Ent-Draught Basin, Haunt of the Dead Marshes, Lash of the Balrog', () => {
  let key = 0; const flags = [];
  const env = new Function('PENDING_MODAL', 'x26PlainAct', 'X26_ACTKEY', 'x26Trig', 'fxIs', 'permsOf', 'permsAll', 'P', 'T', 'trigger',
    'const l17Flag = (a, k, v = true) => { a[k] = v; return x26Trig(a, { ev: "l17flag" }); };\n' + slice('function l17Act(o) {', '{ const _el17 = eoeLine;') + '\nreturn l17Line;')(
    null, o => Object.assign({ generic: 0, pips: [], tap: false, sac: false, ops: [], cond: {} }, o), key, (a, t) => { flags.push(t.ev); return true; }, () => false, () => [], () => [], () => 0, () => 0, () => {});
  const a = () => ({ acts: [], gyActs: [] });
  const bd = a(); assert.equal(env(bd, '{x}{x}{b}, {t}: amass orcs x. activate only if a creature died this turn.'), true);
  assert.deepEqual([bd.acts[0].pips, bd.acts[0].xc, bd.acts[0].cond, bd.acts[0].ops[0].k], [[['B']], [{ k: 'xMana', mul: 2 }], { l17Died: true }, 'l17AmassN']);
  const wr = a(); env(wr, '{x}, {t}, sacrifice ~: add x mana in any combination of colors.'); assert.deepEqual([wr.acts[0].tap, wr.acts[0].sac, wr.acts[0].x26NoBot], [true, true, true]);
  const eb = a(); env(eb, '{x}, {t}: put a +1/+1 counter on target creature with power x. activate only as a sorcery.'); assert.equal(eb.acts[0].cond.sorcery, true);
  const hd = a(); env(hd, '{2}{b}: return ~ from your graveyard to the battlefield tapped. activate only if you control a legendary creature.'); assert.deepEqual([hd.gyActs[0].generic, hd.gyActs[0].xc[0].k, hd.gyActs[0].ops[0].tapped], [2, 'l17LegCtl', true]);
  const lb = a(); env(lb, 'as an additional cost to cast this spell, sacrifice a creature or pay {4}.'); assert.equal(lb.choiceCost.l17Mana, 4);
  const fr = a(); env(fr, 'as long as ~ is your ring-bearer, it must be blocked if able.'); assert.equal(fr.l17Frodo, true);
  assert.ok(flags.includes('l17flag'), 'flags are registered so the card checker sees them');
  assert.equal(env(a(), 'flying'), false);
});

test('Radagast: does a card share a creature type with your creatures?', () => {
  const perms = [{ type: 'Creature — Human Wizard' }, { type: 'Artifact' }];
  const env = new Function('permsOf', 'isCreature', 'creTypes', 'D', 'abOf', slice('function l17Shares(def, s) {', 'function l17RadaList(ctx)') + '\nreturn l17Shares;')(
    () => perms, c => /creature/i.test(c.type), d => (d.type_line.split('—')[1] || '').trim().split(/\s+/).filter(Boolean), c => ({ type_line: c.type }), d => ({ kw: new Set(d.chg ? ['changeling'] : []) }));
  assert.equal(env({ type_line: 'Creature — Bird' }, 0), false);
  assert.equal(env({ type_line: 'Creature — Human Soldier' }, 0), true);
  assert.equal(env({ type_line: 'Creature — Shapeshifter', chg: true }, 0), true, 'a changeling shares every type');
});

test('Thranduil: only simple mana abilities of Elf cards are added', () => {
  const env = new Function(slice('const l17SimpleMana = m =>', '{ const _mo17 = manaOf;') + '\nreturn l17SimpleMana;')();
  assert.equal(env({ cols: ['G'], amt: 1, sac: false }), true);
  assert.equal(env({ cols: ['G'], amt: 2 }), false, 'two mana at once is not simple');
  assert.equal(env({ cols: ['G'], amt: 1, tapCre: true }), false);
  assert.equal(env(null), false);
});

test('the new wrappers are installed', () => {
  for (const w of ['aiBlocks', 'userBlocks', 'fxAttackers', 'fxMergeAttackers', 'lotrBlocks', 'combatDamage', 'damagePlayer', 'dealDamage', 'applyOp', 'l15ProtFrom', 'eoeKw', 'recomputeMods', 'moveCard', 'grantedActs', 'manaOf', 'undoClear', 'beginTurn', 'xEndStep', 'payChoiceCost', 'lotrActCond', 'x26XcCheck', 'botModes', 'eoeLine', 'parseEffects'])
    assert.match(html, new RegExp(`const _[a-z0-9]+17[a-z]? = ${w}; ${w} = (?:async )?function`), w);
  assert.match(html, /L15_FREE_F\.is = c =>/);
});
