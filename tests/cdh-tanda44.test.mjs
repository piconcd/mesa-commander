import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 44: the second batch of cards of the «CDH» decks
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const start = html.indexOf('   Tanda 44:');
const block = html.slice(start, html.indexOf('</script>', start));

function slice(from, to) {
  const begin = html.indexOf(from, start);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));

test('the block is at the end of the script, after tanda 43', () => {
  assert.ok(start > html.indexOf('   Tanda 43:') && html.indexOf('   Tanda 43:') > 0);
  assert.ok(html.indexOf('<script src="/config.js">') > start);
  assert.doesNotMatch(block, /\bl43[A-Z]/, 'the names of tanda 43 belong to the precons block');
});

test('additional costs: Demand Answers, Savage Order and New Blood', () => {
  for (const re of [
    /as an additional cost to cast this spell, sacrifice an artifact or discard a card\$\/\.test\(t\)\) return l31Flag\(a, 'l44Cost', 'artDisc'\)/,
    /as an additional cost to cast this spell, sacrifice a creature with power 4 or greater\$\/\.test\(t\)\) return l31Flag\(a, 'l44Cost', 'pow4'\)/,
    /as an additional cost to cast this spell, tap an untapped vampire you control\$\/\.test\(t\)\) return l31Flag\(a, 'l44Cost', 'tapVamp'\)/
  ]) assert.match(block, re);
  // the cost is the first thing the spell does, and a human chooses what to pay with
  assert.match(block, /r\.spell = \[\{ k: 'l44Cost', kind: r\.l44Cost \}, \.\.\.\(r\.spell \|\| \[\]\)\]/);
  assert.match(block, /CHWHO\.l44Cost = s => \[s\];/);
  const P = c => c.p, isCreature = c => c.cre, isType = (c, t) => c.t === t, l42Typ = (c, t) => c.t === t;
  const mine = [{ id: 1, cre: true, p: 5 }, { id: 2, cre: true, p: 2, t: 'vampire' }, { id: 3, cre: true, p: 1, t: 'vampire', tapped: true }, { id: 4, t: 'artifact' }];
  const f = run({ permsOf: () => mine, P, isCreature, isType, l42Typ, l41Hand: () => [{ id: 9 }, { id: 10 }] }, slice('const l44CostList =', ';\n') + ';\nreturn l44CostList;');
  assert.deepEqual(f(0, 'pow4').map(c => c.id), [1]);
  assert.deepEqual(f(0, 'tapVamp').map(c => c.id), [2], 'only untapped Vampires');
  assert.deepEqual(f(0, 'artDisc', { id: 10 }).map(c => c.id), [4, 9], 'an artifact or another card in hand');
});

test('Lyse Hext only counts the noncreature spells of this turn', () => {
  const G = { turnsTaken: 7, p: [{ fxCastT: 7, fxNcN: 2 }, { fxCastT: 6, fxNcN: 3 }] };
  const f = run({ G }, slice('const l44NcThisTurn =', ';\n') + ';\nreturn l44NcThisTurn;');
  assert.equal(f(0), 2); assert.equal(f(1), 0, 'the count of another turn does not matter');
});

test('Scion of Draco: the colours give the keywords', () => {
  assert.match(block, /const L44_COLKW = \{ W: 'vigilance', U: 'hexproof', B: 'lifelink', R: 'first strike', G: 'trample' \};/);
  assert.match(block, /less \+= 2 \* L44_BASICS\.filter\(b => lands\.some\(x => isType\(x, b\)\)\)\.length/);
});

test('combat damage, end steps and the other sentences are read', () => {
  for (const s of [
    'it deals that much damage to each creature that player controls',
    'you and that player each gain that much life',
    'each opponent loses x life and you scry x, where x is the number of zombies you control',
    "return that card to the battlefield under your control at the beginning of the next end step",
    'put two +1/+1 counters and a flying counter on target creature',
    'search your library for any number of god cards, put them onto the battlefield, then shuffle',
    'each player exiles cards from the top of their library until they exile a nonland card. you may cast any number of spells from among the nonland cards exiled this way without paying their mana costs',
    'you may cast a spell with mana value 5 or less from your hand without paying its mana cost',
    "return it to the battlefield transformed under its owner\\'s control"
  ]) assert.ok(block.includes(`'${s}'`), s);
});

test('Call the Spirit Dragons wins only with five different Dragons', () => {
  const code = slice("l31Op('l44SpiritDragons'", '\n});');
  assert.match(code, /if \(pairs\.length >= 5\)/);
  assert.match(code, /eliminate\(o, 'Call the Spirit Dragons'\)/);
});

test('the bot functions do not wait for anything (they act at once)', () => {
  for (const name of ['l44SavageRun', 'l44MerenRun', 'l44RubbleRun', 'l44ScarabRun', 'l44AfterRun', 'l44EtaliRun', 'l44DescRun']) {
    const code = slice(`async function ${name}(`, '\n');
    for (const m of code.matchAll(/await /g)) {
      const before = code.slice(0, m.index);
      assert.ok(/pr \? __R\(ME, G, $/.test(before) || /if \(pr\) \{[^}]*$/.test(before) || /pr \? __R\(ME, G, await l15FreeHuman/.test(code.slice(m.index - 25, m.index + 30)), `${name}: an await only for humans`);
    }
  }
});
