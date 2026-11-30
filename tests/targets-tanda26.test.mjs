import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 26: everybody sees the modes and the targets of a spell before deciding whether to respond
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const PLAIN = slice('const unescNames = ', 'const plainNames') + slice('const l26Plain = ', 'EOE_TGT.l26T');

function info(st, card, extra = {}) {
  const PRE = new WeakMap(); if (st) PRE.set(card, st); const BM = new WeakMap(); if (extra.bm) BM.set(card, extra.bm);
  const f = new Function('L23_PRE', 'L26_BM', 'D', 'AB', 'l26IS', 'opText', 'parseCost', 'G', 'L26_ONSTACK', 'l23TopSpell', 'esc', 'cap', 'pn', 'cn',
    PLAIN + slice('function l26Info(c) {', '// the window of responses') + '\nreturn c => l26Lines(l26Info(c)).map(l26Plain);');
  return f(PRE, BM, c => c.d, c => c.ab, () => true, o => o.txt, () => ({ x: card.d.x }), { cards: {} }, new Set(), () => null, x => x, t => t[0].toUpperCase() + t.slice(1), s => `<b>J${s}</b>`, c => `<i>${c.name}</i>`)(card);
}

test('a person: mode, target and X are told', () => {
  const ogre = { id: 1, name: 'Ogro', zone: 'bf', ctl: 2 }; const card = { d: { name: 'Charm', x: true }, ab: { spell: [] }, xVal: 3 };
  const st = { human: true, modes: [{ text: '~ deals 4 damage', ops: [] }], list: [{ op: { txt: '4 de daño' }, t: { card: ogre } }, { op: { txt: 'nada' }, t: null }] };
  assert.deepEqual(info(st, card), ['Modo elegido: Charm deals 4 damage', '4 de daño → Ogro (J2)', 'X = 3']);
});

test('a person: the card discarded as a cost is not told, players and cards in graveyards are', () => {
  const card = { d: { name: 'Charm' }, ab: { spell: [] }, xVal: 2 };
  const st = { human: true, modes: null, list: [{ op: { k: 'discard', txt: 'Descartar' }, t: { card: { name: 'Secreta', zone: 'hand', owner: 0 } } }, { op: { txt: '3 de daño' }, t: { pl: 1 } }, { op: { k: 'l26T', txt: '' }, fx: { txt: 'Reanimar' }, t: { card: { name: 'Muerta', zone: 'gy', owner: 3 } } }, { op: { k: 'l26T' }, fx: { txt: 'Jugador' }, t: null, txt: 'Bot' }] };
  assert.deepEqual(info(st, card), ['3 de daño → J1', 'Reanimar → Muerta (cementerio de J3)', 'Jugador → Bot']);
});

test('a bot: its modes and targets too', () => {
  const m = { text: 'destroy target creature', ops: [{ k: 'destroy', txt: 'Destruir' }] }, other = { text: 'x', ops: [{}] };
  const card = { d: { name: 'Charm' }, ab: { spell: [], modal: { modes: [m, other] } } };
  assert.deepEqual(info({ pre: [{ id: 5, name: 'Ángel', zone: 'bf', ctl: 0 }], rops: m.ops }, card, { bm: [m] }), ['Modo elegido: Destroy target creature', 'Destruir → Ángel (J0)']);
  assert.deepEqual(info(null, card), [], 'nothing chosen, nothing told');
});

test('choices made when casting are used when the spell resolves, even if the name changed (adventures)', async () => {
  const src = { id: 9, zone: 'gy' }; const a = { id: 1 }, b = { id: 2 }; const st = { human: true, list: [] }; const PRE = new WeakMap([[src, st]]); let asked = 0;
  const code = PLAIN + slice('const l26St = ', '{ const _ac26 = askChoice;');
  const env = new Function('G', 'L23_PRE', 'cn', 'log', 'ME', '__R', 'state', 'let pickFromList = async l => { state.n++; return l[0]; };\n' + code + '\nreturn { pick: (l, t) => pickFromList(l, t), REC: L26_REC, CUR: L26_CUR };')({ cards: { 9: src } }, PRE, () => '', () => {}, 0, (m, g, v) => v, { get n() { return asked; }, set n(v) { asked = v; } });
  src.zone = 'stack'; env.REC[0] = { list: st.list, fx: {} }; await env.pick([b, a], 'Aventura: elige una'); env.REC[0] = null; assert.equal(asked, 1);
  src.zone = 'gy'; env.CUR[0] = { ctx: { src, respTo: null } };
  assert.equal(await env.pick([a, b], 'Criatura: elige una'), b, 'the recorded card'); assert.equal(asked, 1, 'not asked again');
  assert.equal(await env.pick([a], 'Criatura: otra cosa'), a); assert.equal(asked, 2, 'choices of the resolution are still asked');
  st.list[0].used = false; assert.equal(await env.pick([a], 'Criatura: elige una'), null, 'no longer legal'); assert.equal(await env.pick([a], 'Criatura: elige una'), null, 'and no new target is chosen'); assert.equal(asked, 2);
});

test('where it is shown', () => {
  const b = slice('Tanda 26:', '</script>');
  assert.match(b, /askResponse = async function/); assert.match(b, /l26Tell\(s, c\)/); assert.match(b, /stackOvHTML = function/); assert.match(html, /\.stackov\[data-l26t\]/);
  for (const k of ['regrowth', 'reanimate', 'victimize', 'l23Bite', 'l14Rite', 'counterMulti', 'l20Agni', 'l24Rean', 'plunder']) assert.ok(b.includes(`async ${k}(op, pr)`), k);
});

test('damage: «target player or planeswalker» is not a creature', () => {
  const vt = new Function('isCreature', 'isPW', 'let validTarget = () => true;\n' + slice('{ const _vt26 = validTarget;', '/* ---------- the box') + '\nreturn validTarget;')(c => c.cre, c => c.pw);
  const cre = { card: { cre: true } }, pw = { card: { pw: true } }, ok = (f, x, s = 0) => vt({ k: 'dmg', f }, { seat: s }, x);
  assert.equal(ok('target player or planeswalker', cre), false); assert.equal(ok('target player or planeswalker', pw), true); assert.equal(ok('target creature', cre), true); assert.equal(ok('target creature', pw), false); assert.equal(ok('any target', pw), true); assert.equal(ok('target creature or player', cre), true);
  assert.equal(ok('target opponent', { pl: 0 }), false); assert.equal(ok('target opponent', { pl: 1 }), true);
});

test('names of players and cards are plain text in buttons and titles', () => {
  const { esc } = new Function(slice('const unescNames = ', 'const NUMW') + '\nreturn { esc };')();
  assert.equal(esc('<span class="pn" style="color:#8fc7f0">José</span> (40 vidas)'), 'José (40 vidas)');
  assert.equal(esc('mano de <span class="pn" style="color:red">D&#39;Or &amp; Co</span>'), 'mano de D&#39;Or &amp; Co', 'escaped only once');
  assert.equal(esc('<span class="lc" data-def="Gray Ogre">Gray Ogre</span>'), 'Gray Ogre');
  assert.equal(esc('<img src=x>'), '&lt;img src=x&gt;', 'anything else is still escaped'); assert.equal(esc('<span class="pn">&lt;img src=x&gt;</span>'), '&lt;img src=x&gt;'); assert.equal(esc(null), '');
});
