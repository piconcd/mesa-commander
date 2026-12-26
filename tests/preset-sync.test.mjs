import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Changing the list of a deck in PRESET_DECKS must reach the copies already saved in the browsers: they are the ones played
const html = readFileSync(process.env.APP_HTML || new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const NEW = "Commander\n1 Commodore Guff\n\nDeck\n1 Fire / Ice\n1 Jaya's Phoenix\n1 Monologue Tax\n5 Island";
const oldDeck = extra => ({
  id: 'p-guff', name: 'Guff', preset: true, cmd: ['Commodore Guff'],
  list: [{ n: 'Fire // Ice', q: 1 }, { n: 'Smothering Tithe', q: 1 }, { n: 'Fulminous Forte', q: 1 }, { n: 'Island', q: 5 }],
  defs: Object.fromEntries(['Commodore Guff', 'Fire // Ice', 'Smothering Tithe', 'Fulminous Forte', 'Island'].map(n => [n, { name: n, saved: true }])), ...extra
});
function app(decks, { online = true, missing = [], net = {}, alias = {} } = {}) {
  const calls = { asked: [], sent: [], saved: 0, toasts: [] };
  const code = `let DECKS = decks, SEATS = [], ME = 0, G = null; const UI = {}, DB = { online };
    const PRESET_DECKS = [{ id: 'p-guff', name: 'Guff', text }], data = { 'mpc.presetsRetry1': true };
    const store = { get: (k, d) => (k in data ? data[k] : d), set: (k, v) => { data[k] = v; if (k === 'mpc.decks') calls.saved++; } };
    const __R = (a, b, v) => v, toast = t => calls.toasts.push(t), openDecks = () => {}, cacheDefs = () => {}, placeholderDef = n => ({ name: n }), esc = s => s;
    const netSendDeck = () => calls.sent.push(DECKS.find(d => d.id === NET.joinInfo.deckId).list.map(x => x.n));
    const resolveNames = async names => { calls.asked.push(...names); const ok = names.filter(n => !missing.includes(n)); return { defs: Object.fromEntries(ok.map(n => [keyName(n), { name: alias[n] || n }])), missing: names.filter(n => missing.includes(n)) }; };
    ${slice('const keyName = ', '\n')}
    ${slice('function parseDecklist(text) {', '\nasync function doImport')}
    ${slice('function dedupeDecks() {', '\ntry { dedupeDecks')}
    ${slice('let presetBusy = false;', '\nconst SAMPLE_DECKS')}
    return { install: installPresets, decks: () => DECKS };`;
  return { calls, ...new Function('decks', 'online', 'missing', 'NET', 'text', 'calls', 'alias', code)(decks, online, missing, net, NEW, calls, alias) };
}
const names = d => d.list.map(x => x.n);

test('a saved deck of the app gets the new list, and only the new cards are fetched', async () => {
  const a = app([oldDeck()]);
  await a.install(false);
  const [d] = a.decks();
  assert.equal(a.decks().length, 1);
  assert.deepEqual(names(d), ['Fire // Ice', "Jaya's Phoenix", 'Monologue Tax', 'Island']);
  assert.equal(d.list[3].q, 5);
  assert.deepEqual(Object.keys(d.defs).sort(), ['Commodore Guff', 'Fire // Ice', 'Island', "Jaya's Phoenix", 'Monologue Tax']);
  assert.deepEqual(a.calls.asked, ["Jaya's Phoenix", 'Monologue Tax']);
  await a.install(false);
  assert.equal(a.calls.saved, 1, 'nothing to do the second time');
  assert.equal(a.calls.toasts.length, 1);
});

test('without a connection, or if a new card is not found, the old list stays whole', async () => {
  for (const opts of [{ online: false }, { missing: ['Monologue Tax'] }]) {
    const a = app([oldDeck()], opts);
    await a.install(false);
    assert.deepEqual(a.decks(), [oldDeck()]);
  }
});

test('decks imported by hand are not touched', async () => {
  const mine = oldDeck({ id: 'd123', preset: undefined });
  const a = app([mine]);
  await a.install(false);
  assert.deepEqual(names(a.decks().find(d => d.id === 'd123')), names(oldDeck()));
});

test('a player who is already at the table sends the new list to the server', async () => {
  const net = { mode: 'client', joinInfo: { deckId: 'p-guff' }, link: { open: true } };
  const a = app([oldDeck()], { net });
  await a.install(false);
  assert.equal(a.calls.sent.length, 1);
  assert.ok(a.calls.sent[0].includes('Monologue Tax'));
  const late = { mode: 'client', joinInfo: { deckId: 'p-guff' }, link: null };
  const b = app([oldDeck()], { net: late });
  await b.install(false);
  assert.equal(late.deckStale, true, 'it is sent when the connection opens');
  assert.match(html, /if \(!m\.started \|\| NET\.deckStale\) \{ NET\.deckStale = false; netSendDeck\(\); \}/);
});

test('a card that Scryfall names in another way does not make the deck look old every time', async () => {
  const a = app([oldDeck()], { alias: { 'Monologue Tax': 'Another Name' } });
  await a.install(false);
  await a.install(false);
  assert.equal(a.calls.toasts.length, 1);
  assert.deepEqual(a.calls.asked, ["Jaya's Phoenix", 'Monologue Tax']);
});
