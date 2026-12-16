import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 47: overload (every overloaded spell used to resolve as Cyclonic Rift)
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const start = html.indexOf('   Tanda 47:');
const block = html.slice(start, html.indexOf('</script>', start));

function slice(from, to) {
  const begin = html.indexOf(from, start);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}

test('the block is at the end of the script, after tanda 46', () => {
  assert.ok(start > html.indexOf('   Tanda 46:') && html.indexOf('   Tanda 46:') > 0);
  assert.ok(html.indexOf('<script src="/config.js">') > start);
});

test('the overloaded effect is the card text with «target» changed to «each»', () => {
  const code = slice('function l47Body(', '\n{ const _ab47');
  const parsed = [];
  const env = {
    L47_ALT: { "destroy each creature. a creature destroyed this way can't be regenerated.": () => [{ k: 'wipe' }] },
    L47_RIFT: /^return target nonland permanent you don't control to its owner's hand\.?$/,
    abOf: d => { parsed.push(d.oracle_text); return { spell: /Destroy each artifact you don't control/.test(d.oracle_text) ? [{ k: 'l28M' }] : [] }; },
    auditDef: d => ({ issues: /Destroy each artifact/.test(d.oracle_text) ? [] : ['?'] })
  };
  const f = new Function(...Object.keys(env), code + '\nreturn l47OverOps;')(...Object.values(env));
  const card = (name, text) => ({ name, oracle_text: text + '\nOverload {1} (You may cast this spell for its overload cost. If you do, change "target" in its text to "each.")' });
  assert.deepEqual(f(card('Vandalblast', "Destroy target artifact you don't control."), {}), [{ k: 'l28M' }]);
  assert.equal(parsed.pop(), "Destroy each artifact you don't control.", 'the overload line is left out and «target» becomes «each»');
  assert.deepEqual(f(card('Damn', 'Destroy target creature. A creature destroyed this way can\'t be regenerated.'), {}), [{ k: 'wipe' }]);
  assert.equal(f(card('Cyclonic Rift', "Return target nonland permanent you don't control to its owner's hand."), {}), null, 'Cyclonic Rift keeps the engine\'s own bounce');
  assert.equal(f(card('Winds of Abandon', "Exile target creature you don't control."), { l24Winds: true }), null, 'Winds of Abandon keeps tanda 24');
  assert.equal(f(card('Teleportal', 'Target creature you control gets +1/+0 until end of turn and can\'t be blocked this turn.'), {})[0].k, 'l47OvNone', 'what the engine cannot read is not done, and says so');
});

test('at resolution the overloaded effect replaces the bounce of everything', () => {
  assert.match(block, /if \(op && op\.k === 'massBounce' && ctx && ctx\.src\) \{[^\n]*abOf\(D\(c\)\)\.l47Over; if \(ov\) \{ for \(const o of ov\) applyOp\(o, ctx, null\); return; \}/);
  // «Comprobar cartas» lists the overloads that are not done
  assert.match(block, /\(r\.issues \|\|= \[\]\)\.push\('sobrecarga: '/);
});

test('the bots choose the overload only when it is worth it', () => {
  assert.ok(html.includes('const worth = l47OvWorth(s, pick.c, false);'), 'main phase');
  assert.ok(html.includes('find(x => AB(x).overload && isInstantSpeed(x) && l47OvWorth(n, x, true));'), 'end of another player\'s turn');
  const code = slice('function l47OvWorth(', '\n}\n') + '\n}';
  const perms = { 0: [], 1: [] }; let kind = 'wipe';
  const env = {
    l47OvKind: () => kind, oppsOf: () => [1], alive: () => true, permsOf: s => perms[s], isLand: c => !!c.land, isCreature: c => !!c.cre,
    isType: (c, t) => t === 'artifact' && !!c.art, value: c => c.v, G: { p: [{ hand: [] }, { hand: [] }] }
  };
  const f = new Function(...Object.keys(env), code + '\nreturn l47OvWorth;')(...Object.values(env));
  perms[1] = [{ cre: true, v: 10 }, { cre: true, v: 10 }];
  assert.equal(f(0, {}, false), true, 'Damn: the opponents have much more');
  perms[0] = [{ cre: true, v: 10 }, { cre: true, v: 10 }];
  assert.equal(f(0, {}, false), false, 'Damn: it would destroy its own creatures too');
  assert.equal(f(0, {}, true), false, 'a wipe is not cast at the end of another turn');
  kind = 'none'; assert.equal(f(0, {}, false), false, 'never an overload the engine cannot do');
});

test('Fangs of Kalonia overloaded: one counter, then double', () => {
  assert.match(block, /addCounters\(c, 1, 'p1', true\); const k = \(c\.cnt && c\.cnt\.p1\) \|\| 0; if \(k > 0 && c\.zone === 'bf'\) addCounters\(c, k, 'p1', true\);/);
});
