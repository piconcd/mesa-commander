import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 16: face-down permanents (morph, megamorph, disguise, manifest, manifest dread)
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}

test('turning a card face down and back keeps the real card', () => {
  const G = { defs: {} };
  const mkDef = o => Object.assign({}, o);
  const env = new Function('G', 'mkDef', slice("const L16_FD = 'Carta boca abajo'", '// turning face up: what it costs') + '\nreturn { l16TurnDown, l16Restore, l16FD };')(G, mkDef);
  const c = { n: 'Stratus Dancer' };
  assert.equal(env.l16TurnDown(c, 'morph', { mega: true }), true);
  assert.deepEqual([c.n, c.l16Real, c.l16How, c.l16Mega], ['Carta boca abajo', 'Stratus Dancer', 'morph', true]);
  assert.deepEqual([G.defs['Carta boca abajo'].power, G.defs['Carta boca abajo'].toughness, G.defs['Carta boca abajo'].colors, G.defs['Carta boca abajo'].oracle_text], ['2', '2', [], '']);
  assert.equal(env.l16TurnDown(c, 'morph'), false, 'a face-down card is not turned down again');
  env.l16Restore(c); assert.deepEqual([c.n, c.l16Real], ['Stratus Dancer', null]);
  const d = { n: 'Greenbelt Radical' }; env.l16TurnDown(d, 'disguise', { disguise: true }); assert.equal(G.defs[d.n].oracle_text, 'Ward {2}', 'disguise: ward {2}');
  const f = { n: 'Grizzly Bears' }; env.l16TurnDown(f, 'forest', { forest: true }); assert.match(G.defs[f.n].type_line, /^Land — Forest$/, 'Yedora: a face-down Forest land');
  assert.equal(env.l16TurnDown({ n: 'Soldier', token: true }, 'manifest'), false, 'tokens are never face down');
});

test('the cost to turn it face up', () => {
  const cards = { morph: { cmc: 2, type_line: 'Creature', mana_cost: '{1}{U}' }, bolt: { type_line: 'Instant', mana_cost: '{R}' }, bear: { type_line: 'Creature — Bear', mana_cost: '{1}{G}' } };
  const G = { defs: cards };
  const abs = { morph: { l16Morph: { generic: 1, pips: [['U']], text: '{1}{U}', mega: true } }, bolt: {}, bear: {} };
  const abOf = d => abs[Object.keys(cards).find(k => cards[k] === d)];
  const parseCost = s => ({ generic: (s.match(/\{(\d+)\}/) || [0, 0])[1] | 0, pips: (s.match(/\{[WUBRG]\}/g) || []).map(x => [x[1]]) });
  const fns = new Function('G', 'abOf', 'parseCost', 'const l16Real = c => (c && c.l16Real ? G.defs[c.l16Real] : null);\n' + slice('function l16UpCost(c) {', 'function l16UpAct(c)') + '\nreturn l16UpCost;')(G, abOf, parseCost);
  assert.deepEqual(fns({ l16Real: 'morph', l16How: 'morph' }).mega, true, 'megamorph: a +1/+1 counter');
  assert.equal(fns({ l16Real: 'bolt', l16How: 'manifest' }), null, 'a manifested instant cannot be turned face up');
  assert.deepEqual(fns({ l16Real: 'bear', l16How: 'manifest' }).generic, 1, 'a manifested creature card: for its mana cost');
  assert.equal(fns({ l16Real: 'bear', l16How: 'ixidron' }), null, 'turned down by Ixidron and without morph: it stays face down');
  assert.equal(fns({ l16Real: 'bear', l16How: 'forest' }), null);
});

test('the face-up sentences only apply inside «turned face up» abilities', () => {
  const body = slice('function l16Sentence(s) {', '// only inside «when ~ is turned face up»');
  assert.doesNotMatch(body, /counter target/, 'normal counterspells are not read in a new way');
  assert.doesNotMatch(body, /counter on it\$/, '«put a +1/+1 counter on it» keeps its usual reading');
  const up = new Function(slice('function l16UpSentence(s0, PE) {', '{ const _pe16 = parseEffects;') + '\nreturn l16UpSentence;')();
  const PE = () => [];
  assert.deepEqual(up('counter target instant or sorcery spell', PE), [{ k: 'l16CounterStack', is: true }]);
  assert.equal(up('counter all abilities your opponents control', PE), null, 'Kadena\'s Silencer: not invented');
  assert.match(html, /if \(\/is turned face up\|turn a permanent face up\/\.test\(t\) && !\/: add \|spend this mana\/\.test\(t\)\) \{ a\.unparsed\.push\(l\); return true; \}/, 'what is not understood is reported, not skipped in silence (mana abilities keep their reading)');
});

test('hidden from the other players, the real card when it leaves', () => {
  assert.match(html, /if \(G && c && c\.l16Real && c\.zone === 'bf' && \(c\.ctl === ME \|\| c\.owner === ME\)\)/, 'only its controller or owner sees the real name');
  assert.match(html, /if \(fd && was === 'bf' && c\.zone !== 'bf'\) l16Restore\(c\);/, 'after it leaves the battlefield (so the real card\'s «dies» abilities do not trigger)');
  assert.match(html, /if \(c && c\.l16Real && c\.zone !== 'bf' && c\.zone !== 'stack'\) l16Restore\(c\);/, 'a face-down spell that is countered goes to the graveyard as the real card');
  assert.match(html, /x26NoBot: true, x26c: \{\}, x26key: 0, l16Up: true/, 'turning face up is an ability people can use any time; bots have their own routine');
});
