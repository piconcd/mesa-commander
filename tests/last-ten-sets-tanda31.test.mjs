import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 31: the cards of the last ten sets (beam me up, web-slinging, dilemmas, strange new worlds, vivid…) and some old errors
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));

test('«target opponent loses N life» is one loss, not two', () => {
  const pe = run({}, 'let parseEffects = t => /loses/.test(t) ? [{ k: "oppPunish", lose: 2 }, { k: "gain", n: 2 }, { k: "loseTarget", n: 2 }] : [{ k: "draw" }];\n' + slice('{ const _pe31d = parseEffects;', '// counter target spell with mana value') + '\nreturn parseEffects;');
  assert.deepEqual(pe('target opponent loses 2 life and you gain 2 life').map(o => o.k), ['oppPunish', 'gain']);
  assert.deepEqual(pe('target player loses 2 life').map(o => o.k), ['oppPunish', 'gain', 'loseTarget'], 'other sentences do not change');
});

test('«counter target spell with mana value 2 or less» looks at the mana value', () => {
  const D = c => c.d; const f = run({ D }, 'let l27Counter = () => "before";\n' + slice('{ const _ct31 = l27Counter;', '{ const _ao31c = applyOp;') + '\nreturn l27Counter;');
  const spell = (cmc, x) => ({ d: { cmc, mana_cost: x ? '{X}{U}' : '{U}' }, xVal: x });
  assert.equal(f({ l27: 'mv<2' }, 0, spell(2), {}), true); assert.equal(f({ l27: 'mv<2' }, 0, spell(3), {}), false); assert.equal(f({ l27: 'mv=2' }, 0, spell(1), {}), false);
  assert.equal(f({ l27: 'mv<2' }, 0, spell(1, 3), {}), false, 'X counts'); assert.equal(f({ l27: 'artifact' }, 0, spell(1), {}), 'before');
});

test('he, she, him and her are the creature itself', () => {
  const pron = run({}, slice('const l31Pron =', '\nconst l31PE =') + '\nreturn l31Pron;');
  assert.equal(pron('put a +1/+1 counter on him'), 'put a +1/+1 counter on ~'); assert.equal(pron('he deals 2 damage to any target'), '~ deals 2 damage to any target'); assert.equal(pron('draw a card'), 'draw a card');
});

test('emblems «whenever you cast a spell» work every time, and only for their player', () => {
  const ran = []; const G = { p: [{ l31Emb: [{ ops: [{ k: 'draw' }], name: 'Chandra' }] }, {}] };
  const fx = run({ G, l31Run: (ops, ctx) => ran.push([ops[0].k, ctx.seat]), l31Is: () => true }, 'let fxEv = () => {};\n' + slice('{ const _fe31m = fxEv;', '/* ---------- permissions that') + '\nreturn fxEv;');
  fx('cast', { s: 0, c: {} }); fx('cast', { s: 0, c: {} }); fx('cast', { s: 1, c: {} }); assert.deepEqual(ran, [['draw', 0], ['draw', 0]]);
});

test('beam me up: it needs a creature to return, also after the creature has been returned', () => {
  const G = { defs: { a: 1 } }; let cre = []; const noc = run({ G, abOf: () => ({ l31Beam: true }), D: c => c, l31BeamL: () => cre }, 'let l27NoCast = () => false;\n' + slice('{ const _nc31 = l27NoCast;', '{ const _cs31 = castSpell;') + '\nreturn l27NoCast;');
  const c = { zone: 'gy', n: 'a' }; assert.equal(noc(0, c), true); cre = [{}]; assert.equal(noc(0, c), false); cre = []; c.l31Beam2 = true; assert.equal(noc(0, c), false, 'while it is being cast');
});

test('web-slinging: only with a tapped creature, and only the legendary spells with colour get it from Amazing Spider-Man', () => {
  const perms = [{ cre: true, tapped: false }]; const env = { permsOf: () => perms, isCreature: x => x.cre, abOf: d => d.ab || {}, D: c => c, AB: c => c.ab || {} };
  const f = run(env, slice('const l31WebL =', '{ const _al31 = l29Alts;') + '\nreturn { l31WebL, l31WebCost };');
  assert.equal(f.l31WebL(0).length, 0); perms[0].tapped = true; assert.equal(f.l31WebL(0).length, 1);
  assert.deepEqual(f.l31WebCost(0, { ab: { l31Web: 'W' } }), 'W'); perms.push({ ab: { l31WebAll: 'GWU' } });
  assert.equal(f.l31WebCost(0, { type_line: 'Legendary Creature', colors: ['R'] }), 'GWU'); assert.equal(f.l31WebCost(0, { type_line: 'Creature', colors: ['R'] }), null);
});

test('differently named lands: the power is the number of names, not of lands', () => {
  const cs = run({ G: {}, l28Where: t => (/differently named/.test(t) ? { l31: 'names' } : null), l28Amt: () => 2 }, 'let countSpec = () => 3;\n' + slice('const L31_SPEC =', '\n// «whenever you attack with two or more X»') + '\nreturn countSpec;');
  assert.equal(cs('the number of differently named lands you control', { ctl: 0 }), 2); assert.equal(cs('the number of lands you control', { ctl: 0 }), 3);
});

test('maximum hand size and abilities «as though they had haste»', () => {
  let perms = []; const f = run({ l29Any: () => true, permsOf: () => perms, AB: c => c.ab }, slice('const l31ActH =', '{ const _vt31n = validTarget;') + '\nreturn { l31ActH, l31Max };');
  assert.equal(f.l31Max(0), 7); perms = [{ ab: { l31HandMax: 8, l31ActHaste: true } }]; assert.equal(f.l31Max(0), 8); assert.equal(f.l31ActH({ ctl: 0 }), true);
  assert.match(html, /p\.hand\.length > l31Max\(s\) &&/); assert.match(html, /\? 99 : l31Max\(s\);/); assert.match(html, /c\.sick && !hasKw\(c, 'haste'\) && !l31ActH\(c\)/);
});

test('modes not chosen yet: each one once', () => {
  const G = { turnsTaken: 4 }; const env = { G, log: () => {}, cn: () => '', esc: x => x };
  const src = html.slice(html.indexOf('const l31Left ='), html.indexOf("l31Op('l31Hist'")); const f = run(env, src + '\nreturn { l31Left, l31Used };');
  const op = { turn: true, md: { modes: [{ text: 'a' }, { text: 'b' }] } }, c = {}; assert.deepEqual(f.l31Left(op, c), [0, 1]); f.l31Used(op, c, 1); assert.deepEqual(f.l31Left(op, c), [0]); G.turnsTaken = 5; assert.deepEqual(f.l31Left(op, c), [0, 1], 'a new turn');
});

test('what the review found is read whole', () => {
  for (const t of ['discard a card, then draw a card', 'gain control of target nonland permanent an opponent controls. that opponent draws three cards', 'exile up to one target nonland permanent and up to one target nonland permanent card from a graveyard']) assert.ok(html.includes(t), t);
  assert.match(html, /if \(a\.l29Conspire \|\| l31Cons\(s, c\)\)/); assert.match(html, /if \(alt\.web\) \{ const w = __R\(ME, G, await pickFromList\(l31WebL\(ME\)/);
});

test('«only once each turn» after «as a sorcery» is kept; Vengeance Mission asks for one target', () => {
  const pa = run({}, 'let X26_ACTKEY = 0; let parseAct = l => ({ ops: [{ k: "untapT" }], cond: /sorcery/.test(l) ? { sorcery: true } : {}, t: l });\n' + slice('{ const _pa31 = parseAct;', '// «target opponent loses 1 life; 2 instead') + '\nreturn parseAct;');
  const r = pa('{1}{w}: untap target creature. activate only as a sorcery and only once each turn');
  assert.equal(r.x26c.once, 'turn'); assert.equal(r.cond.sorcery, true); assert.match(r.t, /activate only as a sorcery\.$/);
  assert.equal(pa('{1}: draw a card').x26c, undefined);
  assert.ok(html.includes("that player loses 2 life instead if there are seven or more quest counters on ~'] = vm;"));
});
