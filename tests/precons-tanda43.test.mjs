import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 43: catalogue of the official Commander precons, installed one by one from «Mazos e importar»
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));
const CATALOG = run({}, 'return ' + slice('const PRECON_CATALOG = [', '\n];').replace('const PRECON_CATALOG = ', '') + '\n];');
const PRESETS = run({}, 'return ' + slice('const PRESET_DECKS = [', '\n];').replace('const PRESET_DECKS = ', '') + '\n];');
const keyName = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const parseDecklist = run({}, slice('function parseDecklist(text) {', '\nfunction ') + '\nreturn parseDecklist;');

test('178 precons, one per real product, each with its commander(s) and 100 cards', () => {
  assert.equal(CATALOG.length, 178);
  assert.equal(new Set(CATALOG.map(p => p.id)).size, CATALOG.length, 'ids are unique');
  const presetIds = new Set(PRESETS.filter(Boolean).map(p => p.id));
  for (const p of CATALOG) {
    assert.match(p.id, /^pc-/, p.id);
    assert.ok(!presetIds.has(p.id), `${p.id} clashes with a deck that is installed automatically`);
    assert.ok(p.set && p.year >= 2011 && p.year <= 2026, p.id);
    assert.doesNotMatch(p.set, /Collector|Anthology|Magic Online/, p.id);
    const d = parseDecklist(p.text);
    assert.ok(d.cmds.length >= 1 && d.cmds.length <= 2, p.id);
    assert.equal(d.cards.reduce((a, x) => a + x.q, 0) + d.cmds.length, 100, p.id);
  }
  const sets = CATALOG.map(p => p.set).filter((s, i, a) => s !== a[i - 1]);
  assert.equal(sets.length, new Set(sets).size, 'the decks of each product are together');
  const firstYear = sets.map(s => CATALOG.find(p => p.set === s).year);
  assert.deepEqual(firstYear, [...firstYear].sort((a, b) => a - b), 'products ordered by release');
});

test('known lists: first and last products, partner commanders and double-faced cards', () => {
  const byName = n => CATALOG.find(p => p.name === n);
  assert.equal(CATALOG[0].set, 'Commander 2011');
  assert.ok(byName('Mind Seize (Jeleva, Nephalia\'s Scourge)'));
  assert.deepEqual(parseDecklist(byName('Food and Fellowship (Frodo, Adventurous Hobbit + Sam, Loyal Attendant)').text).cmds, ['Frodo, Adventurous Hobbit', 'Sam, Loyal Attendant']);
  assert.match(byName('From Cute to Brute (Esika, God of the Tree)').text, /^Commander\n1 Esika, God of the Tree \/ The Prismatic Bridge\n/);
  assert.ok(CATALOG.some(p => p.set === 'Star Trek Commander'));
});

test('a precon is installed only when the player asks for it, in its own group', async () => {
  const p = CATALOG[0]; const toasts = []; const stored = {};
  const env = {
    PRECON_CATALOG: CATALOG, DECKS: [], presetBusy: false, DB: { online: true }, ME: 0, G: null, UI: { modalKind: null },
    parseDecklist, keyName, esc: s => s, toast: t => toasts.push(t), openDecks: () => {}, cacheDefs: () => {},
    placeholderDef: n => ({ name: n }), store: { set: (k, v) => { stored[k] = v; } }, dedupeDecks: () => 0, __R: (a, b, v) => v,
    resolveNames: async names => ({ defs: Object.fromEntries(names.map(n => [keyName(n), { name: n }])), missing: [] })
  };
  const code = slice('const preconGroup = p =>', '\nfunction preconPicker()');
  // `presetBusy` lives in the app; here it is a property of the fake environment
  const install = run({ ...env, env }, code.replace(/\bpresetBusy\b/g, 'env.presetBusy') + '\nreturn installPrecon;');
  assert.equal(await install(p.id), true);
  assert.equal(env.DECKS.length, 1);
  assert.equal(env.DECKS[0].group, 'Precons · Commander 2011');
  assert.equal(env.DECKS[0].list.reduce((a, x) => a + x.q, 0) + env.DECKS[0].cmd.length, 100);
  assert.equal(stored['mpc.decks'], env.DECKS);
  assert.equal(await install(p.id), false, 'not installed twice');
  assert.equal(env.DECKS.length, 1);
  assert.equal(env.presetBusy, false);
});

test('the decks window offers the catalogue and the button works only in the player\'s own browser', () => {
  const block = slice('   Tanda 43:', '</script>');
  assert.match(block, /<h3>Precons oficiales de Commander<\/h3>/);
  assert.match(block, /\$\{preconPicker\(\)\}<button class="btn" data-act="precon">Añadir a mis mazos<\/button>/);
  assert.match(block, /\{ const _od43 = openDecks; openDecks = function \(\) \{\n  const r = _od43\.apply\(this, arguments\);/, 'openDecks is wrapped, not rewritten');
  assert.match(block, /REMOTE_BLOCKED\.push\('precon'\);/);
  assert.match(block, /\{ const _da43 = doAct; doAct = async function \(a, el\) \{\n  if \(a !== 'precon'\) return _da43\.apply\(this, arguments\);\n  if \(ME !== 0\) return;/);
  assert.match(block, /await installPrecon\(id\)/);
  assert.doesNotMatch(slice('async function installPresets(force) {', '\n}\n'), /PRECON_CATALOG/, 'precons are not installed automatically');
  assert.ok(html.indexOf('   Tanda 43:') > html.indexOf('   Tanda 42:'), 'the block goes after Tanda 42, at the end of the script');
});
