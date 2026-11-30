import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 22 (block 2009–2012): families of sentences
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}

test('the sentences are read', () => {
  const s = new Function('parseEffects', 'kwList', 'L22_TUT', slice('function l22Sentence(t) {', '{ const _pe22 = parseEffects;') + '\nreturn l22Sentence;')(
    t => (t.startsWith('target creature gets') ? [{ k: 'shrinkT' }] : t === 'destroy target creature' ? [{ k: 'destroy', f: 'creature' }] : []), t => t.split(/ and |, /), { artifact: 'artifact', equipment: 'equipment' });
  assert.deepEqual(s('if it was kicked, destroy target creature'), [{ k: 'destroy', f: 'creature', cnd: { k: 'l22kick', text: 'it was kicked' } }]);
  assert.deepEqual(s('if it was kicked, something nobody understands'), [], 'the whole sentence stays unread');
  assert.deepEqual(s('you may search your library for an artifact card with mana value 1 or less, reveal that card, put it into your hand, then shuffle'), [{ k: 'l22Tutor', n: 1, t: 'artifact', max: 1, min: null }]);
  assert.deepEqual(s('target opponent reveals their hand. you choose a noncreature, nonland card from it. that player discards that card'), [{ k: 'l22Hand', opp: true, h: 'ncnl', max: null, min: null, to: 'disc' }]);
  assert.equal(s('target opponent reveals their hand. you choose a card from it with mana value 4 or greater and exile that card')[0].to, 'exile');
  assert.deepEqual(s("put target creature on top of its owner's library"), [{ k: 'l22Lib', f: 'creature', pos: 'top' }]);
  assert.deepEqual(s('you may have target creature get -1/-1 until end of turn'), [{ k: 'shrinkT' }]);
  assert.equal(s('draw a card'), null);
});

test('a spell of two lines keeps both', () => {
  const join = new Function(slice('const L22_SAME =', '{ const _sf22 = fxSpellFix;') + '\nreturn l22Join;')();
  const read = { 'detain target creature an opponent controls.': [{ k: 'l21Detain' }], 'draw a card.': [{ k: 'draw', n: 1 }], 'target creature gets -4/-0 until end of turn.': [{ k: 'pumpT', p: -4 }] };
  const PE = t => read[t] || [];
  assert.deepEqual(join([{ k: 'draw', n: 1 }], Object.keys(read).slice(0, 2), PE).map(o => o.k), ['l21Detain', 'draw'], 'the first line was being lost');
  assert.deepEqual(join([{ k: 'draw' }, { k: 'shrinkT', n: 0 }], ['target creature gets -4/-0 until end of turn.', 'draw a card.'], PE).map(o => o.k), ['pumpT', 'draw']);
  const same = [{ k: 'l21Detain' }, { k: 'draw' }]; assert.equal(join(same, Object.keys(read).slice(0, 2), PE), same, 'nothing lost: untouched');
  const own = [{ k: 'special' }]; assert.equal(join(own, Object.keys(read).slice(0, 2), PE), own, 'read as something else on purpose');
  assert.equal(join(own, ['draw a card.', 'if you do, something instead.'], PE), own);
});

test('attack conditions and combat damage that is prevented', () => {
  const perms = [{ t: ['island'] }, { t: ['island'] }, { t: ['knight'] }];
  const ok = new Function('permsAll', 'permsOf', 'isLand', 'isType', 'fxIs', 'l21OppHurt', slice('function l22AtkOk(q, c) {', '{ const _mv22 = moveCard;') + '\nreturn l22AtkOk;')(
    () => perms, () => perms, x => x.t[0] === 'island', (x, t) => x.t.includes(t), (x, ts) => ts.some(t => x.t.includes(t)), () => false);
  assert.equal(ok({ k: 'islands', type: 'island', n: 5 }, {}), false); assert.equal(ok({ k: 'islands', type: 'island', n: 2 }, {}), true);
  assert.equal(ok({ k: 'ctl', types: ['knight', 'soldier'] }, {}), true); assert.equal(ok({ k: 'hurt' }, {}), false);
  const aura = { att: 2, ab: { l22FogEnch: true } };
  const fog = new Function('AB', 'permsAll', slice('const l22Fog = ', 'const l22InCombat =') + '\nreturn l22Fog;')(c => c.ab || {}, () => [aura]);
  assert.equal(fog({ zone: 'bf', id: 1, ab: { l22Fog: 'to' } }, false), true, 'damage dealt to Guard Gomazoa'); assert.equal(fog({ zone: 'bf', id: 1, ab: { l22Fog: 'to' } }, true), false, 'damage dealt by it');
  assert.equal(fog({ zone: 'bf', id: 2 }, true), true, 'Ghostly Possession'); assert.equal(fog({ zone: 'bf', id: 3 }, false), false);
});

test('evoke: the cost is read from the card and the creature is sacrificed only when it was evoked', () => {
  const cost = new Function('D', 'parseCost', slice('function l22EvokeCost(c) {', '{ const _al22 = l15Alts;') + '\nreturn l22EvokeCost;')(c => c.d, t => ({ generic: 2, pips: [['U']], raw: t }));
  assert.equal(cost({ d: { oracle_text: 'Flying\nEvoke {2}{U} (You may cast this…)' } }).text, '{2}{U}');
  assert.equal(cost({ d: { oracle_text: 'Flying\nEvoke—Exile a blue card from your hand.' } }), null);
  assert.match(html, /ev = !!c\.l22Evoke && G\.l21Res === c\.id; c\.l22Evoke = false;/);
});
