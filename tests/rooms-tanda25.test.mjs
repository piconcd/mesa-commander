import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 25: Rooms (either door first, sideways zoom) and choices people were not asked about
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}

test('Rooms: the second door becomes the one being cast and the first one can be unlocked', () => {
  const G = { defs: {} };
  const swap = new Function('G', slice('function l25Swap(d) {', 'const l25IsRoom =') + '\nreturn l25Swap;')(G);
  const d = { name: 'Bottomless Pool', mana_cost: '{U}', type_line: 'Enchantment — Room', img: 'x', oracle_text: 'a', l15Door2: { name: 'Locker Room', cost: '{4}{U}', text: 'Whenever one or more creatures you control deal combat damage to a player, draw a card.', front: 'When you unlock this door, return up to one target creature to its owner\'s hand.' } };
  const key = swap(d); const n = G.defs[key];
  assert.equal(n.name, 'Locker Room'); assert.equal(n.mana_cost, '{4}{U}'); assert.equal(n.img, 'x'); assert.equal(n.type_line, d.type_line);
  assert.match(n.oracle_text, /^Whenever one or more creatures .*\nUnlock Bottomless Pool \{U\} — When you unlock this door/);
  assert.equal(n.l15Door2.name, 'Bottomless Pool'); assert.equal(n.l15Door2.text, d.l15Door2.front); assert.equal(n.l15Door2.front, d.l15Door2.text);
  assert.equal(d.mana_cost, '{U}', 'the card itself does not change'); assert.equal(swap(d), key, 'made only once'); assert.equal(swap({ name: 'x' }), null);
});

test('Rooms: it is the whole card again when it leaves the battlefield', () => {
  const moved = [];
  const mv = new Function('moved', 'let moveCard = (c, to) => { moved.push(to); c.zone = to; };\n' + slice('{ const _mv25 = moveCard;', '// bots: the more expensive door') + '\nreturn moveCard;')(moved);
  const c = { zone: 'bf', n: 'A § B', l25Room: 'A' }; mv(c, 'hand'); assert.equal(c.n, 'A'); assert.equal(c.l25Room, null);
  const t = { zone: 'bf', n: 'A § B', l25Room: 'A', token: true }; mv(t, 'gy'); assert.equal(t.n, 'A § B');
  const h = { zone: 'stack', n: 'A § B', l25Room: 'A' }; mv(h, 'bf'); assert.equal(h.n, 'A § B', 'still the chosen door when it enters'); assert.equal(moved.length, 3);
});

test('Rooms: the player chooses the door before paying and cancelling changes nothing', () => {
  const b = slice('{ const _up25 = userPlay;', '{ const _cs25 = castSpell;');
  assert.match(b, /¿qué puerta lanzas\?/); assert.match(b, /'Cancelar'/); assert.match(b, /finally \{ if \(c && c\.l25Room && c\.zone !== 'bf' && c\.zone !== 'stack'\)/);
});

test('the enlarged card of a Room or a split card is shown sideways', () => {
  const side = new Function(slice('const l25Side = ', 'function l25Turn') + '\nreturn l25Side;')();
  assert.equal(side({ type_line: 'Enchantment — Room' }), true); assert.equal(side({ type_line: 'Instant', side: true }), true); assert.equal(side({ type_line: 'Creature — Mushroom' }), false); assert.equal(side(null), false);
  assert.match(html, /#preview\.side\{width:calc\(var\(--cw\) \* 1\.4\);height:var\(--cw\)\}/);
  assert.match(html, /#preview\.side \.card\{[^}]*rotate\(90deg\)/);
});

test('choices that people were not asked about', async () => {
  const b = slice('Tanda 25:', '</script>');
  for (const k of ['bounceOwnLand', 'loseWeakest', 'populate', 'hallcreeper', 'x26Loot', 'glissa', 'x26RetChosen', 'fxUntapCost', 'tekuthal']) assert.ok(b.includes('async ' + k + '(op, pr)'), k);
  assert.match(b, /XOPS\.defExile = function \(op, ctx\) \{ chGo\('l25DefExile'/);
  // bounce lands: one of your lands, no way out
  const lands = [{ id: 1 }, { id: 2 }]; const moved = []; let asks = 0;
  const x = new Function('XPROMPT', 'permsOf', 'isLand', 'pickFromList', 'log', 'cn', 'pn', 'moveCard', '__R', 'ME', 'G', slice('const l25Must = ', '  async loseWeakest').replace(/,\s*$/, '') + '});\nreturn XPROMPT;')(
    {}, () => lands, () => true, async l => (++asks === 1 ? null : l[1]), () => {}, () => '', () => '', (c, z) => moved.push([c.id, z]), (a, g, v) => v, 0, {});
  await x.bounceOwnLand({}, { ctx: { seat: 0 }, title: 'Orzhov Basilica' });
  assert.equal(asks, 2, 'asked again when nothing is chosen'); assert.deepEqual(moved, [[2, 'hand']]);
});
