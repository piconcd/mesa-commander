import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 40: the tabletop view (optional, like the phone view): the battlefields around a table with zoom and moving
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));
const block = slice('Tanda 40: tabletop view', '</script>');
const geo = run({}, slice('const TT_MW =', '/* tt-dom */') + '\nreturn { TT_MW, TT_MH, TT_CZW, TT_CZGAP, TT_MATS, ttLayout, ttBox, ttZoomAt, ttCenterOn, ttMatBox, ttKeyTarget, ttCardsRules, ttFreshRules };');
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} != ${b}`);
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
// the command zone of a mat, outside it on its outer side
const czOf = m => ({ x: m.cz === 'l' ? m.x - geo.TT_CZGAP - geo.TT_CZW : m.x + m.w + geo.TT_CZGAP, y: m.y, w: geo.TT_CZW, h: m.h });

test('four equal mats, two and a half times wider than tall: you at the bottom right, then bottom left, top left and top right in turn order', () => {
  const four = geo.ttLayout([1, 2, 3], 0);
  assert.deepEqual(four.map(m => [m.s, m.at]), [[1, 'bl'], [2, 'tl'], [3, 'tr'], [0, 'br']]);
  assert.deepEqual(geo.ttLayout([3, 0, 1], 2).map(m => m.at), ['bl', 'tl', 'tr', 'br'], 'the same from any seat');
  assert.deepEqual(geo.ttLayout([2], 1).map(m => m.at), ['tr', 'br'], 'a duel: the opponent in front of you');
  assert.deepEqual(geo.ttLayout([2, 3], 1).map(m => m.at), ['bl', 'tl', 'br'], 'three players: each keeps their chair');
  for (const m of four) { assert.equal(m.w, 2.5 * m.h, 'two and a half times wider than tall'); assert.deepEqual([m.w, m.h], [four[0].w, four[0].h], 'all the same size'); }
  const at = k => four.find(m => m.at === k);
  assert.ok(at('br').x > at('bl').x && at('br').y > at('tr').y, 'you at the bottom right');
  assert.ok(at('tl').x === at('bl').x && at('tl').y < at('bl').y && at('tr').x === at('br').x, 'a grid of two by two');
  assert.deepEqual(four.map(m => [m.at, m.cz]), [['bl', 'l'], ['tl', 'l'], ['tr', 'r'], ['br', 'r']], 'commanders on the outer side');
  const boxes = [...four, ...four.map(czOf)];
  for (const a of boxes) for (const b of boxes) if (a !== b) assert.ok(!overlap(a, b), 'nothing overlaps: the command zones are outside the battlefields');
  const box = geo.ttBox(four);
  for (const m of boxes) assert.ok(m.x > box.x && m.y > box.y && m.x + m.w < box.x + box.w && m.y + m.h < box.y + box.h, 'the table is under every mat and command zone');
  assert.equal(geo.ttBox([]), null);
});

test('the commanders in the command zone are drawn outside the battlefield; once cast they are on it as always', () => {
  const env = {
    G: { p: [{ cmdz: [7], cmdCasts: {} }, { cmdz: [8, 9], cmdCasts: { 8: 1 } }, { cmdz: [], cmdCasts: {} }], cards: { 7: { id: 7 }, 8: { id: 8 }, 9: { id: 9 } } },
    esc: x => x, D: c => ({ name: 'Cmd ' + c.id + ', Title' }), cardHTML: c => `<i data-cid="${c.id}"></i>`,
  };
  const row = run(env, slice('function ttCmdRow(s, me)', '\n{ const _sh40') + '\nreturn ttCmdRow;');
  assert.equal(row(0, true), '<div class="cmdrow ttcz ttme"><span class="lbl">Zona de mando</span><i data-cid="7"></i></div>');
  assert.equal(row(1, false), '<div class="cmdrow ttcz"><span class="lbl">Zona de mando · impuesto Cmd 8 +2 · Cmd 9 +0</span><i data-cid="8"></i><i data-cid="9"></i></div>');
  assert.equal(row(2, true), '', 'cast: nothing outside');
  // the opponents' row is only marked; yours is added at the start of your battlefield
  const wrap = run({ seatHTML: () => '<div class="seat-b">\n<div class="cmdrow"><span class="lbl">Zona de mando</span>X</div><div class="cmdrow"><span class="lbl">Suspendidas</span></div>', meHTML: () => '<div class="seat me"><div class="seat-b"><p>campo</p></div></div>', ttCmdRow: () => '<b>Z</b>', ME: 0, console },
    slice('{ const _sh40 = seatHTML;', '\n// the phone view and the tabletop') + '\nreturn [seatHTML(1), meHTML()];');
  assert.match(wrap[0], /<div class="cmdrow ttcz"><span class="lbl">Zona de mando<\/span>X/);
  assert.match(wrap[0], /<div class="cmdrow"><span class="lbl">Suspendidas/, 'suspended cards stay on the battlefield');
  assert.equal(wrap[1], '<div class="seat me"><div class="seat-b"><b>Z</b><p>campo</p></div></div>');
  const css = slice('const TT_CSS = `', '`;\nfunction ttStyle');
  assert.match(css, /\n\.seat-b>\.ttme\{display:none\}/, 'your row is not seen in the normal and phone views');
  assert.match(css, /body\.tt #ttview \.seat-b>\.ttcz\{display:flex;position:absolute/);
  assert.match(css, /body\.tt\.tt-fit #ttview \.seat-b>\.ttcz\{display:none!important\}/, 'it does not count when fitting the cards');
  assert.match(block, /\$\{sel\}>\.ttcz\{\$\{m\.cz === 'l' \? 'right' : 'left'\}:calc\(100% \+ \$\{TT_CZGAP\}px\)\}/);
});

test('the mouse wheel zooms where the pointer is, within limits', () => {
  const v = { z: 0.5, px: 100, py: 40 };
  const at = (s, mx, my) => [(mx - s.px) / s.z, (my - s.py) / s.z];
  const before = at(v, 640, 300);
  const after = geo.ttZoomAt(v, 640, 300, 1.6);
  near(after.z, 0.8, 'zoom');
  const p = at(after, 640, 300); near(p[0], before[0], 'x under the pointer'); near(p[1], before[1], 'y under the pointer');
  assert.equal(geo.ttZoomAt(v, 0, 0, 100).z, 4, 'it does not go closer than 400%');
  assert.equal(geo.ttZoomAt(v, 0, 0, 0.001).z, 0.12, 'nor further than 12%');
});

test('«Centrar» shows the whole table under the headers', () => {
  const box = { x: -40, y: -40, w: 5180, h: 1920 };
  for (const [W, H, top] of [[1580, 630, 70], [1200, 900, 140], [800, 400, 60]]) {
    const c = geo.ttCenterOn(box, W, H, top, 10);
    const left = c.px + box.x * c.z, right = left + box.w * c.z, up = c.py + box.y * c.z, down = up + box.h * c.z;
    assert.ok(left >= 10 - 1e-6 && right <= W - 10 + 1e-6, 'it fits across');
    assert.ok(up >= top + 10 - 1e-6 && down <= H - 10 + 1e-6, 'it fits between the headers and the bottom');
    assert.ok(Math.abs((left + right) / 2 - W / 2) < 1e-6 || Math.abs((up + down) / 2 - (top + H) / 2) < 1e-6, 'it is centred');
  }
});

test('it is off unless this screen turns it on, and never in the server engine', () => {
  const auto = (stored, mob) => run({ localStorage: { getItem: () => stored }, MOB: { on: mob } }, slice('function ttAuto()', '\n// after each drawing') + '\nreturn ttAuto();');
  assert.equal(auto(null, false), false, 'by default: the normal view');
  assert.equal(auto('0', false), false);
  assert.equal(auto('1', false), true, 'it remembers the choice of this screen');
  assert.equal(auto('1', true), false, 'not together with the phone view');
  assert.match(block, /get\('engine'\) === '1'/);
  assert.match(block, /function ttBuild\(\) \{\n  if \(TT_ENGINE\) return;/, 'the server engine does not build it');
  assert.match(block, /on = !!on && !TT_ENGINE/);
  assert.match(block, /b\.textContent = 'Vista tabletop'/, 'the button at the top, like «Vista móvil»');
  assert.match(block, /if \(on && MOB\.on\) mobSet\(false/, 'turning it on leaves the phone view');
  assert.match(block, /mobSet = function \(on, user\) \{ if \(on && TT\.on\) ttSet\(false/, 'the phone view leaves it');
});

test('the normal view stays as it was: every rule is under body.tt (or hides the new parts)', () => {
  const css = slice('const TT_CSS = `', '`;\nfunction ttStyle');
  const rules = css.split('\n').slice(1).filter(l => /\{/.test(l));
  assert.ok(rules.length > 10);
  for (const r of rules) assert.match(r, /^(body\.tt|#ttview\{display:none\}|\.seat-b>\.ttme\{display:none\}|#ttbtn\.on|body\.mob #ttbtn)/, r);
});

test('the battlefields keep their ids and their insides, so the server and the clicks work as before', () => {
  assert.match(block, /if \(on\) \{ v\.appendChild\(opps\); v\.appendChild\(me\); \} else \{ tbl\.insertBefore\(opps, hand\); tbl\.insertBefore\(me, hand\); \}/);
  assert.doesNotMatch(block, /\b(opps|me|hand)\.(innerHTML|className)\s*=|getElementById\('(opps|me|hand)'\)\.(innerHTML|className)/, 'it does not redraw the battlefields');
  // the card sizes are set again after each update from the server (it takes the style away)
  assert.match(block, /fitSeats = function \(\) \{ if \(TT\.on\) \{ if \(ME === 0\) \{ try \{ ttRefresh\(\);/);
});

test('moving the table: only from its background, and the click that ends the move does nothing', () => {
  const nopan = run({}, slice('const TT_NOPAN =', '\nfunction ttBuild') + '\nreturn TT_NOPAN;');
  for (const s of ['[data-cid]', '[draggable="true"]', 'button', '[data-act]', '[data-life]', '[data-pile]', '.seat-h', '#ttctl']) assert.ok(nopan.split(',').includes(s), s);
  // the click after a move is not sent to the server and does not reach the game
  const fake = (eat, sel) => run({ TT: { eat }, netIsLocal: () => false }, slice('{ const _nl40 = netIsLocal;', '\n{ const _fs40') + '\nreturn netIsLocal;')({ closest: q => (sel && q.split(',').includes(sel) ? {} : null) });
  assert.equal(fake(Date.now() + 500, null), true, 'right after moving the table');
  assert.equal(fake(0, null), false, 'an ordinary click is a play');
  assert.equal(fake(0, '#ttctl'), true, 'the zoom buttons belong to this screen');
  assert.match(block, /window\.addEventListener\('click', e => \{ if \(TT\.eat && Date\.now\(\) < TT\.eat\) \{ TT\.eat = 0; e\.stopImmediatePropagation\(\); e\.preventDefault\(\); \} \}, true\);/);
  assert.match(block, /if \(Math\.hypot\(dx, dy\) < 6\) return;/, 'a press that does not move is a click');
  assert.match(block, /v\.addEventListener\('wheel', ttWheel, \{ passive: false \}\)/);
});

test('double click or the keys 1-4 go to a player; 0 (or the same again) shows the whole table', () => {
  const four = geo.ttLayout([1, 2, 3], 0);
  assert.equal(geo.ttKeyTarget(four, '1'), 0, '1: you');
  assert.equal(geo.ttKeyTarget(four, '2'), 1, '2: the next player, bottom left');
  assert.equal(geo.ttKeyTarget(four, '3'), 2, '3: top left');
  assert.equal(geo.ttKeyTarget(four, '4'), 3, '4: top right');
  assert.equal(geo.ttKeyTarget(four, '0'), null, '0: the whole table');
  assert.equal(geo.ttKeyTarget(geo.ttLayout([2], 0), '3'), undefined, 'nobody there: nothing happens');
  for (const m of four) {
    const b = geo.ttMatBox(m), cz = czOf(m);
    assert.ok(b.x < m.x && b.y < m.y && b.x + b.w > m.x + m.w && b.y + b.h > m.y + m.h, 'the whole mat is seen');
    assert.ok(b.x < cz.x && b.x + b.w > cz.x + cz.w, 'and its commanders');
  }
  assert.match(block, /function ttDbl\(e\) \{\n  if \(!TT\.on \|\| !\(e\.target instanceof Element\) \|\| e\.target\.closest\(TT_NOPAN\)\) return;/, 'not on cards or buttons');
  assert.match(block, /t\.closest\('input,textarea,select,\[contenteditable="true"\]'\)\) return;/, 'the keys do nothing while writing');
});

test('the battlefield is sorted by itself (creatures, others, lands at the bottom) and your cards can be moved by hand', () => {
  const css = slice('const TT_CSS = `', '`;\nfunction ttStyle');
  assert.match(css, /body\.tt #ttview \.seat-b>\.lanes\{flex:1 0 auto;flex-direction:column/);
  assert.match(css, /body\.tt #ttview \.seat-b>\.lanes>\.lane:last-child\{margin-top:auto\}/, 'the lands go to the bottom');
  const rules = geo.ttCardsRules(new Map([[12, { x: 100.4, y: 50.6, kind: 'slot' }], [30, { x: 5, y: 7, kind: 'att' }], ['x"]', { x: 1, y: 1, kind: 'slot' }]]));
  assert.equal(rules, '#ttview .seat-b .lanes .slot:has(> [data-cid="12"]){position:absolute;left:100px;top:51px;z-index:2;margin:0!important}\n'
    + '#ttview .seat-b .lanes .stack.att:has(> .slot:last-child > [data-cid="30"]){position:absolute;left:5px;top:7px;z-index:2;margin:0!important}', 'an equipped creature moves with its equipment; nothing odd gets in');
  // only your cards; on your own mat they stay there, anywhere else they are dropped as always
  assert.match(block, /e\.target\.closest\('#ttview \.seat-b \[data-cid\]\[draggable="true"\]'\)/);
  assert.match(block, /if \(st\.onBf && z\.dataset\.drop === 'bf' && z\.dataset\.seat === st\.seat\) \{/);
  assert.match(block, /try \{ mobDDrop\(z, st\.cid, e\.clientX\); \}/);
  assert.match(block, /window\.addEventListener\('dragstart', e => \{ if \(TT\.on && e\.target instanceof Element && e\.target\.closest\('#ttview \.seat-b'\)\) \{ e\.preventDefault\(\); e\.stopImmediatePropagation\(\); \} \}, true\);/);
  assert.match(block, /if \(!st\.drag \|\| !e\) return;\n  TT\.eat = Date\.now\(\) \+ 600;/, 'the click that ends the move does not tap the card');
  assert.match(block, /if \(b\.dataset\.tt === 'sort'\) \{ TT\.pos\.clear\(\); ttCardsCss\(\); return; \}/, '«Ordenar» puts them back');
});

test('the mats light up: red when the player loses life, green when they gain it, and the one whose turn it is', () => {
  const anims = [];
  const fl = { style: { setProperty: (k, v) => { fl.fc = v; } }, animate: (k, o) => anims.push([fl.fc, o.duration]) };
  const seat = life => ({ dataset: { seat: '2' }, querySelector: () => ({ textContent: String(life) }) });
  const TT = { life: new Map() };
  const fx = run({ TT, document: { querySelector: () => fl } }, slice('function ttLifeFx(seats)', '\n// the cards moved by hand') + '\nreturn ttLifeFx;');
  fx([seat(40)]); assert.equal(anims.length, 0, 'not when the game starts');
  fx([seat(37)]); fx([seat(37)]); fx([seat(39)]);
  assert.deepEqual(anims, [['#ff4d4d', 1300], ['#5fd38a', 1300]]);
  assert.match(block, /body\.tt #ttview \.seat\.active>\.seat-b\{border-color:var\(--brass\);background:#252d3ce6;box-shadow:0 0 0 3px var\(--brass\),0 0 70px/);
});

test('the table style can be chosen (and is remembered) and there is a full screen button', () => {
  const css = slice('const TT_CSS = `', '`;\nfunction ttStyle');
  for (const sk of ['madera', 'azul', 'negro']) assert.match(css, new RegExp(`body\\.tt #ttview\\[data-skin="${sk}"\\] #ttboard\\{background:`), sk);
  assert.match(block, /<option value="verde">Mesa: verde<\/option><option value="madera">Mesa: madera<\/option><option value="azul">Mesa: azul<\/option><option value="negro">Mesa: negra<\/option>/);
  const store = {}; const el = { dataset: {} };
  const skin = run({ TT: {}, document: { getElementById: id => (id === 'ttview' ? el : null) }, localStorage: { setItem: (k, v) => { store[k] = v; } } }, slice('function ttSkin(v, user)', '\n// each battlefield') + '\nreturn ttSkin;');
  skin('madera', true); assert.equal(el.dataset.skin, 'madera'); assert.equal(store['mpc.ttskin'], 'madera');
  skin('rosa', false); assert.equal(el.dataset.skin, 'verde', 'an unknown style: the green one');
  assert.match(block, /data-tt="full" id="ttfull"/);
  assert.match(block, /document\.documentElement\.requestFullscreen\(\)\.catch/);
});

test('the cards that have just come onto the battlefield shine for a moment', () => {
  assert.equal(geo.ttFreshRules([]), '', 'nothing new: no rule');
  assert.equal(geo.ttFreshRules(['4', 9, 'x']), '#ttview .seat-b .lanes .card[data-cid="4"],#ttview .seat-b .lanes .card[data-cid="9"]{outline:3px solid #ffd36b;outline-offset:3px;filter:drop-shadow(0 0 14px #ffd36bcc)}');
  let ids = ['1', '2']; let css = '';
  const TT = { seen: null, fresh: new Map(), freshT: 0 };
  const env = { TT, ttFreshRules: geo.ttFreshRules, setTimeout: () => 1, clearTimeout: () => {},
    document: { querySelectorAll: () => ids.map(id => ({ dataset: { cid: id } })), getElementById: () => ({ set textContent(v) { css = v; } }) } };
  const fns = run(env, slice('function ttNewCards()', '\n// a player\'s mat lights up') + '\nreturn { ttNewCards, ttFreshCss };');
  fns.ttNewCards(); assert.equal(TT.fresh.size, 0, 'not the cards there when the view opens');
  ids = ['1', '2', '7']; fns.ttNewCards();
  assert.deepEqual([...TT.fresh.keys()], ['7']); assert.match(css, /data-cid="7"/);
  assert.ok(Math.abs(TT.fresh.get('7') - Date.now() - 1500) < 200, 'a second and a half');
  for (const k of TT.fresh.keys()) TT.fresh.set(k, Date.now() - 1); fns.ttFreshCss();
  assert.equal(css, '', 'after a moment it stops shining');
  assert.match(block, /TT\.key = key; TT\.fit\.clear\(\); TT\.life\.clear\(\); TT\.focus = null; TT\.seen = null;/, 'a new table starts again');
});

test('combat: the attackers in red and a little forward, the blockers in blue', () => {
  const css = slice('const TT_CSS = `', '`;\nfunction ttStyle');
  assert.match(css, /body\.tt #ttview \.lanes \.slot:has\(> \.card\[data-atkto\]\)\{translate:0 calc\(var\(--fwd,-1\) \* var\(--cw\) \* \.22\)/);
  assert.match(css, /body\.tt #ttview \.lanes \.card\[data-atkto\]\{box-shadow:0 0 0 3px #ff5a4e/);
  assert.match(css, /body\.tt #ttview \.lanes \.card\[data-blk\]\{box-shadow:0 0 0 3px #5aa9ff/);
  // forward is up for the two mats at the bottom, down for the two at the top
  assert.match(block, /--fwd:\$\{m\.at\[0\] === 'b' \? -1 : 1\}/);
  assert.match(block, /if \(v\.querySelector\('\.lanes \[data-atkto\]'\)\) setTimeout\(/, 'the arrows follow them');
});

test('the stack stays where it was and the cards do not grow under the pointer', () => {
  assert.doesNotMatch(block, /#ttview \.stackov|--tcx|\.card:hover/);
});
