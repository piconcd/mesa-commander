import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// «Villanos» (piconcd) shares most of its cards with the precon «Doom Prevails»: having the precon must not hide it
const html = readFileSync(process.env.APP_HTML || new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const textOf = id => JSON.parse(html.slice(html.indexOf(`id: "${id}"`)).match(/text: ("(?:[^"\\]|\\.)*")/)[1]);
const VILLANOS = { id: 'p-picon-villanos', name: 'Villanos (Doctor Doom)', text: textOf('p-picon-villanos') };
const keyName = s => String(s).toLowerCase().trim();
function parseDecklist(text) {
  const rows = s => s.split('\n').filter(l => /^\d+ /.test(l)).map(l => ({ q: +l.split(' ')[0], name: l.replace(/^\d+ /, '') }));
  const [c, d] = text.split('\n\nDeck\n');
  return { cmds: rows(c).map(x => x.name), cards: rows(d) };
}
function savedDeck(id, text, extra) {
  const p = parseDecklist(text);
  return { id, name: id, cmd: p.cmds, list: p.cards.map(x => ({ n: x.name, q: x.q })), defs: {}, ...extra };
}
function app(decks, data = {}) {
  const store = { get: (k, d) => (k in data ? data[k] : d), set: (k, v) => { data[k] = v; } };
  const code = `let DECKS = decks, SEATS = [], ME = 0, G = null; const UI = {}, DB = { online: true };
    const __R = (a, b, v) => v, toast = () => {}, openDecks = () => {}, cacheDefs = () => {}, placeholderDef = n => ({ name: n });
    const resolveNames = async names => ({ defs: Object.fromEntries(names.map(n => [keyName(n), { name: n }])), missing: [] });
    ${slice('function dedupeDecks() {', '\ntry { dedupeDecks')}
    ${slice('let presetBusy = false;', '\nconst SAMPLE_DECKS')}
    return { install: installPresets, ids: () => DECKS.map(d => d.id) };`;
  return new Function('decks', 'store', 'PRESET_DECKS', 'keyName', 'parseDecklist', code)(decks, store, [VILLANOS], keyName, parseDecklist);
}
const precon = () => savedDeck('pc-doom', textOf('pc-marvel-super-heroes-doom-prevails'), { preset: true, group: 'x' });

test('«Villanos» is installed next to the precon «Doom Prevails», and both stay', async () => {
  const a = app([precon()]);
  await a.install(false);
  assert.deepEqual(a.ids(), ['pc-doom', 'p-picon-villanos']);
});

test('it also comes back where it had been skipped and noted as done, only once', async () => {
  const data = { 'mpc.presetsDone': ['p-picon-villanos'] };
  const first = app([precon()], data);
  await first.install(false);
  assert.deepEqual(first.ids(), ['pc-doom', 'p-picon-villanos']);
  const again = app([precon()], data); // the player deletes it afterwards
  await again.install(false);
  assert.deepEqual(again.ids(), ['pc-doom'], 'a deck deleted on purpose does not come back');
});

test('a copy imported by hand still counts as the same deck', async () => {
  const a = app([savedDeck('mine', VILLANOS.text)]);
  await a.install(false);
  assert.deepEqual(a.ids(), ['mine']);
});
