import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 49: precons, first big batch (Thriving lands, curses and the cards that appear in the most precons)
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const start = html.indexOf('   Tanda 49:');
const block = html.slice(start, html.indexOf('</script>', start));

function slice(from, to) {
  const begin = html.indexOf(from, start);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}

test('the block is at the end of the script, after tanda 48', () => {
  assert.ok(start > html.indexOf('   Tanda 48:') && html.indexOf('   Tanda 48:') > 0);
  assert.ok(html.indexOf('<script src="/config.js">') > start);
});

test('the lines of the cards are read', () => {
  const code = slice('function l49Line(', '\n{ const _el49');
  const trig = [];
  const env = {
    l29T: l => l.toLowerCase().replace(/\.$/, ''),
    l31Flag: (a, k, v) => { a[k] = v; return true; },
    x26Trig: (a, tr) => { trig.push(tr); return true; },
    L49_CW: { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }
  };
  const f = new Function(...Object.keys(env), code + '\nreturn l49Line;')(...Object.values(env));
  const a = {};
  assert.equal(f(a, '~ enters tapped. As it enters, choose a color other than blue.'), true);
  assert.equal(a.entersTapped, true, 'a Thriving land enters tapped');
  assert.equal(a.l49Thrive, 'U', 'and remembers its own colour');
  for (const l of ['Whenever enchanted player is attacked, create a Gold token. Each opponent attacking that player does the same.',
    'Whenever enchanted player is attacked, you draw a card. Each opponent attacking that player does the same.',
    'Whenever enchanted player is attacked, untap all nonland permanents you control. Each opponent attacking that player untaps all nonland permanents they control.',
    'Whenever a player attacks enchanted player with one or more creatures, that attacking player may create a tapped 2/2 black Zombie creature token.',
    'Whenever a creature attacks enchanted player, its controller gains 1 life.',
    'Whenever a creature attacks enchanted player, put a +1/+1 counter on it.',
    'Whenever an opponent casts an instant or sorcery spell, create a 1/2 green Spider creature token with reach.',
    'Whenever one or more creatures attack, you may have target attacking creature gain double strike until end of turn.']) {
    assert.equal(f({}, l), true, l);
  }
  assert.ok(trig.every(t => t.ev === 'attack' || t.ev === 'cast'));
  const b = {};
  assert.equal(f(b, 'Each player may play an additional land on each of their turns.'), true);
  assert.equal(b.l49Rites, true);
  assert.equal(f({}, 'Whenever enchanted land is tapped for mana, its controller adds an additional one mana of any color.'), true);
  assert.equal(f({}, 'Flying'), false, 'other lines are left to the engine');
});

test('the bots choose the colour of a Thriving land from their commander', () => {
  const code = slice('function l49Ident(', '\nl49Ch(');
  const cards = {
    1: { owner: 0, isCmd: true, d: { ci: ['U', 'R'] } },
    2: { owner: 0, d: { mana_cost: '{1}{R}{R}' } }, 3: { owner: 0, d: { mana_cost: '{U}' } }
  };
  const env = {
    G: { cards: cards, p: [{ hand: [2], lib: [3] }] }, D: c => c.d, L49_COLS: ['W', 'U', 'B', 'R', 'G']
  };
  const { l49Ident, l49BotCol } = new Function(...Object.keys(env), code + '\nreturn { l49Ident, l49BotCol };')(...Object.values(env));
  assert.deepEqual(l49Ident(0).sort(), ['R', 'U']);
  assert.equal(l49BotCol(0, 'U'), 'R', 'a colour of its commander other than the land\'s own');
  assert.equal(l49BotCol(0, 'R'), 'U');
});

test('curses stay on the battlefield and remember the player they enchant', () => {
  assert.match(block, /if \(a\.enchant === 'player'\) \{ a\.enchant = null; a\.l49Curse = true; \}/);
  assert.match(block, /if \(a\.l49Curse\) \{ c\.l49Pl = bestBy\(oppsOf\(c\.ctl\)\.filter\(alive\)/);
  // a curse acts once per combat, only when its player is the one attacked
  assert.match(block, /l49Pl\(info\.def\) !== pl \|\| !x26ActOnce\(x, 'cu' \+ \(G\.combatId \|\| 0\)\)/);
  // the Gold token gives mana like a Treasure
  assert.match(block, /name: 'Gold'[^\n]*Add one mana of any color/);
});

test('the sentences and the conditions the engine did not know', () => {
  for (const k of ['exile target artifact or enchantment. if you cast this spell during your main phase',
    'create a 0/1 red kobold creature token named kobolds of ~', '~ deals x damage to each creature without flying and each planeswalker',
    "return six target nonland permanents to their owners' hands", 'destroy each nonland permanent with mana value x or less',
    'each player loses a third of their life, rounded up', 'choose up to one creature. destroy the rest',
    'double the number of +1/+1 counters on each creature you control', 'attach ~ to target creature an opponent controls']) {
    assert.ok(block.includes(`'${k}`) || block.includes(`"${k}`), k);
  }
  assert.match(block, /\[\/\^you cast this spell during your main phase\$\/, \(m, s\) => G\.active === s && \(G\.phase === 'main' \|\| G\.phase === 'post'\)\]/);
  assert.match(block, /\[\/\^you control your commander\$\/, \(m, s\) => permsOf\(s\)\.some\(x => x\.isCmd && x\.owner === s\)\]/);
  // counters of any kind can be removed as a cost (Hoofprints of the Stag)
  assert.match(block, /X26_COST\.unshift\(\[\/\^remove \(four\|five\|six\|seven\|eight\|nine\|ten\) \(\[a-z\]\+\) counters from ~\$\//);
});

test('the static effects', () => {
  assert.match(block, /manaOf = function \(c\) \{\n[^\n]*\n[^\n]*c\.l49Col && AB\(c\)\.l49Thrive/);
  assert.match(block, /bonusMana = function \(c, s\) \{[^\n]*AB\(x\)\.l49Fertile\) out\.push\(L49_COLS\.slice\(\)\)/);
  assert.match(block, /landLimit = function \(s\) \{[^\n]*AB\(x\)\.l49Rites/);
  assert.match(block, /ewForbidden = function \(s, to, c\) \{[^\n]*return 'Orzhov Advokist'/);
});

test('Myr Battlesphere taps Myr of its controller that are not attacking', () => {
  const code = slice("l49Ch('l49Myr'", '\n});') + '\n});';
  const ch = {};
  const env = {
    l49Ch: (k, t, gen) => { ch[k] = gen; }, G: { cards: {} }, permsOf: () => myr, isCreature: () => true, l42Typ: (c, t) => t === 'myr' && c.myr,
    D: () => ({ name: 'Myr Battlesphere' }), value: () => 1, tapPerm: c => { c.tapped = true; }, log: () => {}, cn: () => '', pn: () => '',
    l49Pl: d => d, alive: () => true, damagePlayer: (o, n) => { dmg.push([o, n]); }, dealDamage: () => {}
  };
  const x = { id: 9, zone: 'bf', atk: 2 }; env.G.cards[9] = x; const dmg = [];
  const myr = [x, { myr: true }, { myr: true }, { myr: true, tapped: true }, { myr: false }];
  new Function(...Object.keys(env), code)(...Object.values(env));
  const g = ch.l49Myr(1, {}, { src: x });
  let r = g.next(); assert.equal(r.value.t, 'ask');
  r = g.next(r.value.ai()); // the bot taps all it can
  if (!r.done && r.value.t === 'pickN') r = g.next(r.value.ai(r.value.list));
  assert.equal(x.tp, 2, '+2/+0 for the two untapped Myr');
  assert.deepEqual(dmg, [[2, 2]], 'and 2 damage to the player it attacks');
});
