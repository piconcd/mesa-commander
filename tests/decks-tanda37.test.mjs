import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 37: Life Tax (Liesa) and Hare Apparent (Baylen) leave the app; a deck of Picón or Joaquín saved by hand is not shown in «miguel»
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));
const PRESETS = run({}, 'return ' + slice('const PRESET_DECKS = [', '\n];').replace('const PRESET_DECKS = ', '') + '\n];');
const keyName = run({}, slice('const keyName =', '\n') + '\nreturn keyName;');

test('Life Tax and Hare Apparent are not in the app any more', () => {
  for (const id of ['p-liesa', 'p-hare']) assert.equal(PRESETS.some(d => d && d.id === id), false, id);
  assert.doesNotMatch(html, /name: "Life Tax \(Liesa\)"|name: "Hare Apparent \(Baylen\)"/);
  assert.ok(PRESETS.some(d => d && d.id === 'p-jeleva'), 'the other decks of Miguel stay');
});

test('browsers that had installed them lose them, and nothing else', () => {
  let saved = null;
  const store = { get: () => [
    { id: 'p-liesa', name: 'Life Tax (Liesa)' }, { id: 'p-jeleva', name: 'Jeleva', cmd: ["Jeleva, Nephalia's Scourge"] }, { id: 'mine-1', name: 'Mi Liesa', cmd: ['Liesa, Shroud of Dusk'] }, { id: 'p-hare', name: 'Hare Apparent (Baylen)' },
    { id: 'mine-ava', name: 'Avatar', cmd: ['Avatar Aang'] }, { id: 'p-picon-ally', name: 'Ally-bending (Avatar Aang)', cmd: ['Avatar Aang'] },
    { id: 'mine-ava2', name: 'Avatar Kyoshi', cmd: ['Avatar Kyoshi'] }, { id: 'mine-ava3', name: 'Avatar', cmd: ['Avatar Kyoshi'] }
  ], set: (k, v) => { saved = [k, v]; } };
  const code = slice("let DECKS = store.get('mpc.decks', []);", '\nlet SEATS') + '\nreturn DECKS;';
  const DECKS = run({ store, PRESET_DECKS: PRESETS, keyName }, code);
  assert.deepEqual(DECKS.map(d => d.id), ['p-jeleva', 'mine-1', 'p-picon-ally', 'mine-ava2', 'mine-ava3'], 'the two presets and the deck «Avatar» of Avatar Aang saved by hand; Ally-bending stays');
  assert.equal(saved[0], 'mpc.decks');
});

test('a deck saved by hand with the commander of a deck of Picón or Joaquín goes to their group', () => {
  const code = slice('const presetCmdKey =', '\nfunction deckOptions') + '\nreturn deckGroup;';
  const deckGroup = run({ PRESET_DECKS: PRESETS.map(p => p && Object.assign({}, p)), keyName }, code);
  assert.equal(deckGroup({ id: 'mine-1', cmd: ['Avatar Aang'] }), 'piconcd', 'the Avatar Aang deck of Picón saved by hand');
  assert.equal(deckGroup({ id: 'mine-2', cmd: ['Avatar Aang // Aang, Master of Elements'] }), 'piconcd');
  const sauron = PRESETS.find(d => d && d.id === 'p-joaquin-sauron').text.split('\n')[1].replace(/^1 /, '');
  assert.equal(deckGroup({ id: 'mine-3', cmd: [sauron] }), 'joaquin', 'a deck of Joaquín saved by hand: ' + sauron);
  assert.equal(deckGroup({ id: 'mine-4', cmd: ['Jeleva, Nephalia\'s Scourge'] }), 'miguel', 'a deck of Miguel');
  assert.equal(deckGroup({ id: 'mine-5', cmd: ['Somebody Else'] }), 'miguel', 'any other saved deck');
  assert.equal(deckGroup({ id: 's-niv', sample: true, cmd: ['Niv-Mizzet, Parun'] }), '', 'the first decks stay apart');
  assert.equal(deckGroup({ id: 'p-picon-goblins' }), 'piconcd');
});
