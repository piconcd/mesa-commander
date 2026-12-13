import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 42: the group «CDH» (12 decks) and the cards of those decks
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const block = html.slice(html.indexOf('   Tanda 42:'), html.indexOf('</script>', html.indexOf('   Tanda 42:')));

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));
const PRESETS = run({}, 'return ' + slice('const PRESET_DECKS = [', '\n];').replace('const PRESET_DECKS = ', '') + '\n];');

test('twelve decks in the group «CDH», each with its commander and 100 cards', () => {
  const count = t => t.split('\n').map(l => l.match(/^(\d+)\s+\S/)).filter(Boolean).reduce((a, m) => a + +m[1], 0);
  const cdh = PRESETS.filter(d => d && d.group === 'CDH');
  assert.deepEqual(cdh.map(d => d.name), ["Y'shtola, Night's Blessed", 'Edgar Markov', 'The Ur-Dragon', "Atraxa, Praetors' Voice", 'Vivi Ornitier', 'Krenko, Mob Boss', 'Teval, the Balanced Scale', 'Sauron, the Dark Lord', 'Fire Lord Azula', 'Kaalia of the Vast', 'Giada, Font of Hope', 'Pantlaza, Sun-Favored']);
  for (const d of cdh) {
    assert.match(d.id, /^p-cdh-/);
    assert.match(d.text, new RegExp('^Commander\\n1 ' + d.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\n\\nDeck\\n'), d.id);
    assert.equal(count(d.text), 100, d.id);
  }
  assert.equal(new Set(PRESETS.filter(Boolean).map(d => d.id)).size, PRESETS.filter(Boolean).length, 'ids are unique');
  assert.match(PRESETS.find(d => d && d.id === 'p-cdh-vivi').text, /\n1 Birgi, God of Storytelling \/ Harnfel, Horn of Bounty\n/, 'double-faced cards are written like the other decks');
});

test('commanders: Kaalia, Edgar Markov, The Ur-Dragon, Vivi, Y\'shtola, Giada and Pantlaza are read', () => {
  for (const re of [
    /whenever ~ attacks an opponent, you may put an angel, demon, or dragon creature card from your hand onto the battlefield tapped and attacking that opponent/,
    /whenever you cast another vampire spell, if ~ is in the command zone or on the battlefield, create a 1\\\/1 black vampire creature token/,
    /as long as ~ is in the command zone or on the battlefield, other dragon spells you cast cost \\\{1\\\} less to cast/,
    /add x mana in any combination of \\\{u\\\} and\\\/or \\\{r\\\}, where x is ~'s power/,
    /at the beginning of each end step, if a player lost 4 or more life this turn, you draw a card/,
    /each other angel you control enters with an additional \\\+1\\\/\\\+1 counter on it for each angel you already control/,
    /whenever ~ or another dinosaur you control enters, you may discover x, where x is that creature's toughness/
  ]) assert.match(block, re);
  assert.match(slice("l31Op('l42Vivi'", '\n'), /x26TurnOnce\(src, 'vivi'\)/, 'only once each turn');
  assert.match(block, /ops: \[\{ k: 'l42Vivi' \}\], cond: \{ ewMyTurn: true \}, x26NoBot: true/, 'only in your turn; bots do not use it');
});

test('eminence: the cards in the command zone count too', () => {
  const c1 = { id: 1, d: { l42Edgar: true } }, c2 = { id: 2, d: {} }, c3 = { id: 3, d: { l42Edgar: true } };
  const env = { G: { p: { 0: { cmdz: [1] } }, cards: { 1: c1, 2: c2, 3: c3 } }, permsOf: () => [c2, c3], abOf: d => d, D: c => c.d };
  const f = run(env, slice('const l42Cmdz =', '\n') + '\n' + slice('const l42Emin =', '\n') + '\nreturn l42Emin;');
  assert.deepEqual(f(0, 'l42Edgar').map(c => c.id), [1, 3]);
});

test('Kaalia: a human chooses the card; it goes in tapped and attacking that opponent', () => {
  assert.match(slice('function l42KaaliaRun(x, def) {', '\n}'), /seatOps\(s, \[\{ k: 'l42Kaalia', def \}\]/);
  const put = slice('function l42KaaliaPut(s, c, def) {', '\n');
  assert.match(put, /moveCard\(c, 'bf', \{ ctl: s, tapped: true \}\)/);
  assert.match(put, /\(G\.fxAddAtk \|\|= \[\]\)\.push\(\{ id: c\.id, to: def \}\)/);
});

test('Coat of Arms and Righteous Valkyrie add to the anthems', () => {
  const sh = (a, b) => a.t.some(x => b.t.includes(x));
  const g1 = { zone: 'bf', ctl: 0, t: ['Goblin'] }, g2 = { zone: 'bf', ctl: 1, t: ['Goblin', 'Warrior'] }, e = { zone: 'bf', ctl: 0, t: ['Elf'] };
  const env = { G: { l42Coat: 1, l42Valk: [0], startLife: 40, p: { 0: { life: 47 } } }, anthemFor: () => [0, 0], permsAll: () => [g1, g2, e], permsOf: () => [{ v: true }], isCreature: () => true, shareType: sh, AB: x => ({ l42Valk: !!x.v }) };
  const f = run(env, slice('{ const _af42 = anthemFor;', '\n}; }').replace('{ const _af42 = anthemFor;', 'const _af42 = anthemFor;') + '\n};\nreturn anthemFor;');
  assert.deepEqual(f(g1), [3, 3], 'one other Goblin (+1) and the Valkyrie with 47 life (+2)');
  env.G.p[0].life = 46; assert.deepEqual(f(e), [0, 0], 'no shared type, and 46 life is not enough');
});

test('spells and abilities of the decks that are now read', () => {
  for (const s of [
    'add {r} for each creature you control',
    'add {r} for each goblin on the battlefield',
    '~ deals damage to any target equal to the number of creatures you control',
    'put a -1/-1 counter on each creature target player controls',
    'search your library for an instant card or a card with flash, reveal it, put it into your hand, then shuffle',
    '~ deals five times x damage to each of up to x targets',
    "create a token that\\'s a copy of target nonlegendary creature you control, except it has haste. sacrifice it at the beginning of the next end step"
  ]) assert.ok(block.includes(`'${s}'`), s);
});
