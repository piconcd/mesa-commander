import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The owner chooses whether the commander goes to the command zone (CR 903.9a and 903.9b)
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}

test('a new preference «ask me every time», on by default, that each player sets on their own computer', () => {
  assert.match(html, /cmdToZone: true, cmdAsk: true/);
  assert.match(html, /const PREF_KEYS = \[[^\]]*'cmdAsk'\]/);
  assert.match(html, /ck\('cmdAsk', 'Preguntarme cada vez si mi comandante va a la zona de mando'/);
});

test('hand or library (903.9b) and graveyard or exile (903.9a) ask the owner instead of moving it', () => {
  const mv = slice('function moveCard(c, to, opts = {}) {', "if (from === 'bf' && to !== 'bf' && to !== 'exile' && c.unearthed)");
  assert.match(mv, /isBotSeat\(c\.owner\) \|\| \(!pref\(c\.owner, 'cmdAsk'\) && pref\(c\.owner, 'cmdToZone'\)\)\) to = 'cmdz'/);
  assert.match(mv, /else if \(pref\(c\.owner, 'cmdAsk'\)\) \{ const cc = c, toZ = to; setTimeout0\(\(\) => l19CmdAsk\(cc, toZ\)\); \}/);
  const sb = slice('function sba() {', 'for (const id of [...G.bf])');
  assert.match(sb, /isBotSeat\(c\.owner\) \? l19BotCmd\(c\) : \(!pref\(c\.owner, 'cmdAsk'\) && pref\(c\.owner, 'cmdToZone'\)\)/);
  assert.match(sb, /else if \([^)]*\) && alive\(c\.owner\) && !isBotSeat\(c\.owner\) && pref\(c\.owner, 'cmdAsk'\)\) l19CmdAsk\(c, c\.zone\)/);
});

function env(state) {
  const logs = [], prompts = [];
  const fns = new Function('G', 'permsAll', 'AB', 'log', 'pn', 'cn', 'alive', 'seatOps', 'D',
    slice('function l19UntilSrc(c) {', 'function l19ToCmd(c)') + '\nreturn { l19UntilSrc, l19BotCmd, l19CmdAsk };')(
    state.G, () => state.perms, x => x.ab || {}, m => logs.push(m), () => 'Bot', c => c.name, () => true, (s, ops) => prompts.push([s, ops]), c => ({ name: c.name }));
  return { ...fns, logs, prompts };
}

test('bots: command zone, unless a Banishing Light will bring it back and its tax is already high', () => {
  const cmd = { id: 5, name: 'Grizzly Bears', owner: 1, zone: 'exile', isCmd: true };
  const bl = { id: 9, name: 'Banishing Light', grasped: [5], oring: true };
  const G = { p: { 1: { cmdCasts: { 5: 1 } } } };
  let e = env({ G, perms: [bl] });
  assert.equal(e.l19UntilSrc(cmd), bl);
  assert.equal(e.l19BotCmd(cmd), true, 'cast once: back to the command zone');
  G.p[1].cmdCasts[5] = 2; e = env({ G, perms: [bl] });
  assert.equal(e.l19BotCmd(cmd), false, 'cast twice: it waits in exile for Banishing Light to leave');
  e = env({ G, perms: [] });
  assert.equal(e.l19BotCmd(cmd), true, 'a plain exile: command zone');
  assert.equal(e.l19BotCmd(Object.assign({}, cmd, { zone: 'gy' })), true);
});

test('people get one question per move, only while the card is still there', () => {
  const G = { p: {} };
  const e = env({ G, perms: [] });
  const cmd = { id: 5, name: 'Grizzly Bears', owner: 0, zone: 'gy', isCmd: true };
  e.l19CmdAsk(cmd, 'gy'); e.l19CmdAsk(cmd, 'gy');
  assert.equal(e.prompts.length, 1, 'no second question while the first is open');
  assert.deepEqual(e.prompts[0][1], [{ k: 'l19Cmd', id: 5, from: 'gy' }]);
  const gone = { id: 6, name: 'X', owner: 0, zone: 'bf', isCmd: true }; e.l19CmdAsk(gone, 'hand');
  assert.equal(e.prompts.length, 1, 'it already left that zone');
});
