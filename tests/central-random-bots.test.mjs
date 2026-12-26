import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const central = readFileSync(new URL('../server/central.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');

const DECKS = [
  { id: 's-tatyova', name: 'Tatyova · Simic' }, { id: 's-ruric', name: 'Ruric Thar · Gruul' },
  { id: 's-karlov', name: 'Karlov · Orzhov' }, { id: 's-niv', name: 'Niv-Mizzet · Izzet' }];
const NAMES = { 's-tatyova': 'Bot Simic', 's-ruric': 'Bot Gruul', 's-karlov': 'Bot Orzhov', 's-niv': 'Bot Izzet' };
const human = k => ({ kind: 'friend', pid: 'p' + k, online: true });

// Runs centralRandomBots() from server/central.js with a fake lobby.
function draw(lobby, shuffle) {
  const begin = central.indexOf('function centralRandomBots()');
  const end = central.indexOf('async function mcStartWithOracle(link)', begin);
  assert.ok(begin >= 0 && end > begin);
  const SEATS = [0, 1, 2, 3].map(k => ({ name: 'Asiento ' + k, deck: 'antes-' + k }));
  const saved = [];
  new Function('NET', 'SEATS', 'SEAT_IDS', 'SAMPLE_DECKS', 'shuffle', 'store', central.slice(begin, end) + '\ncentralRandomBots();')(
    { lobby }, SEATS, [0, 1, 2, 3], DECKS, shuffle, { set: (k, v) => saved.push([k, v]) });
  assert.deepEqual(saved, [['mpc.seats', SEATS]]);
  return SEATS;
}
const rotate = n => a => [...a.slice(n), ...a.slice(0, n)];

test('three players: the only bot can get any of the four decks, with its name', () => {
  for (const empty of [{ kind: 'friend' }, { kind: 'bot' }, { kind: 'friend', pid: 'p3', online: false }]) {
    const seen = DECKS.map((_, n) => {
      const seats = draw([human(0), human(1), human(2), empty], rotate(n));
      assert.deepEqual(seats.slice(0, 3).map(s => s.deck), ['antes-0', 'antes-1', 'antes-2'], 'the players keep theirs');
      assert.equal(seats[3].name, NAMES[seats[3].deck]);
      return seats[3].deck;
    });
    assert.deepEqual(new Set(seen), new Set(Object.keys(NAMES)));
  }
});

test('two players: the two bots never share a deck', () => {
  for (let n = 0; n < 4; n++) {
    const seats = draw([human(0), { kind: 'bot' }, human(2), { kind: 'bot' }], rotate(n));
    assert.notEqual(seats[1].deck, seats[3].deck);
    assert.deepEqual([seats[0].deck, seats[2].deck], ['antes-0', 'antes-2']);
  }
});

test('the draw happens once per match, before the seats are read', () => {
  const start = central.slice(central.indexOf('async function mcStartWithOracle(link)'), central.indexOf('NET.gameSeats = function ()'));
  const at = start.indexOf('centralRandomBots();');
  assert.ok(at > 0 && at < start.indexOf('NET.gameSeats()'));
  assert.equal(central.split('centralRandomBots();').length, 2);
  for (const d of DECKS) assert.ok(html.includes(`{ id: '${d.id}', name: '${d.name}'`), d.name);
});
