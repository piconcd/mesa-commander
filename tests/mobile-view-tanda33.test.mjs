import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 33: the phone view (one table at a time, hand at the bottom, follows the turn, played sideways)
const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const begin = html.indexOf(from);
  const end = html.indexOf(to, begin + from.length);
  assert.ok(begin >= 0 && end > begin, `no encuentro ${from}`);
  return html.slice(begin, end);
}
const run = (env, code) => new Function(...Object.keys(env), code)(...Object.values(env));

test('it turns itself on in a phone, and remembers what the player chose', () => {
  const f = (stored, w, h, coarse) => run({ localStorage: { getItem: () => stored }, screen: { width: w, height: h }, matchMedia: () => ({ matches: coarse }) }, slice('function mobAuto()', '\ntry { mobBuild();') + '\nreturn mobAuto();');
  assert.equal(f(null, 844, 390, true), true, 'phone');
  assert.equal(f(null, 1920, 1080, false), false, 'computer');
  assert.equal(f(null, 1024, 768, true), false, 'tablet: the normal view');
  assert.equal(f('0', 844, 390, true), false, 'the player turned it off');
  assert.equal(f('1', 1920, 1080, false), true, 'the player turned it on');
});

test('the phone view only changes the screen: everything is under body.mob and the computer view stays as it was', () => {
  const css = slice('const MOB_CSS = `', '`;');
  for (const rule of css.split('\n').filter(l => /\{/.test(l) && !/^@|^#mob|^\.mob|^@keyframes|^\s*\d|^}/.test(l.trim()))) assert.match(rule, /body\.mob/, rule);
  assert.match(css, /@media \(orientation:portrait\)\{body\.mob #mobrot\{display:flex/, 'in portrait it asks to turn the phone');
  assert.match(css, /body\.mob #menu \.mprev\{grid-column:1/, 'the card menu: the card on the left, the buttons on the right');
});

test('the tabs and buttons of the phone view are not sent to the server as plays', () => {
  assert.match(html, /netIsLocal = function \(t\) \{ return _nl33\.apply\(this, arguments\) \|\| !!\(t && t\.closest && t\.closest\('\.mob-ui,#mobbtn,#mobfull'\)\); \};/);
});

test('with the server, the player of seat 0 also gets the touch menus when playing with a finger', () => {
  const src = 'return () => ' + slice('const fineFor = () => ', ';\n').slice('const fineFor = () => '.length) + ';';
  const f = (ME, PSET, FINE) => run({ ME, PSET, FINE }, src)();
  assert.equal(f(0, {}, true), true, 'alone on a computer');
  assert.equal(f(0, { 0: { fine: false } }, true), false, 'seat 0 on a phone, through the server');
  assert.equal(f(2, { 2: { fine: false } }, true), false);
  assert.equal(f(2, { 2: {} }, false), false, 'no preference: the screen of this computer');
});

test('it follows the turn, goes back to your table when something is asked of you, and lets you look at another one', () => {
  const r = slice('function mobRefresh()', '\nfunction mobNeedsMe()');
  assert.match(r, /if \(actS !== MOB\.lastAct\) \{ MOB\.lastAct = actS; if \(MOB\.follow\) \{ MOB\.manual = false; MOB\.view = actS; \} \}/);
  assert.match(r, /if \(!MOB\.manual && \(mobNeedsMe\(\) \|\| document\.querySelector\('#hand \.mull'\)\)\) MOB\.view = me \? me\.s : MOB\.view;/);
  const c = slice('function mobTabClick(e)', '\n// these buttons belong');
  assert.match(c, /MOB\.manual = !\(me && me\.s === s\)/, 'a tab of another player keeps that table until the turn changes');
});

test('cards are dragged with the finger: upwards picks them up, sideways scrolls the hand, and they drop where the computer drops them', () => {
  const d = slice("document.addEventListener('pointermove', e => {", "}, { capture: true, passive: false });");
  assert.match(d, /if \(Math\.abs\(dx\) > 14 && Math\.abs\(dx\) > Math\.abs\(dy\)\) \{ MOBD\.st = null; return; \}/, 'sideways: the hand scrolls');
  assert.match(d, /if \(dy > -14 \|\| Math\.abs\(dy\) < Math\.abs\(dx\)\) return;/, 'only upwards picks the card up');
  const drop = slice('function mobDDrop(z, cid, x) {', '\ndocument.addEventListener(\'pointerdown\'');
  assert.match(drop, /if \(netClientOn\(\)\) \{[^]*m\.type = 'drop'; m\.cid = cid;[^]*netSend\(m\); return;/, 'with the server: the same drop the computer sends');
  assert.match(drop, /dragId = cid;[^]*z\.dispatchEvent\(ev\); dragId = null;/, 'alone: the same drop as with the mouse');
  const label = run({}, slice('function mobDLabel(z)', '\nfunction mobDEnd()') + '\nreturn mobDLabel;');
  assert.equal(label({ dataset: { drop: 'bf' } }), 'Suelta: jugar la carta'); assert.equal(label({ dataset: { drop: 'gy' } }), 'Suelta: al cementerio'); assert.equal(label(null), 'Suelta en tu mesa para jugarla');
  assert.match(html, /body\.mob #hand \.handcards,body\.mob #hand \.handcards \.card\{touch-action:pan-x\}/);
});

test('one tap shows only the card; holding it opens its menu; choosing a target, an attacker or the mulligan cards is still a tap', () => {
  const cls = (c, inside) => ({ classList: { contains: k => c.includes(k) }, closest: s => (s === inside ? {} : null) });
  const mk = dom => run({ document: { getElementById: id => (id === 'tbanner' ? { hidden: !dom.tb } : null), querySelector: s => (/atkto/.test(s) ? dom.atk : /mull/.test(s) ? dom.mull : null) } }, slice('function mobTapIsChoice(ce) {', '\nfunction mobZoom(ce)') + '\nreturn mobTapIsChoice;');
  assert.equal(mk({})(cls([], '#hand')), false, 'a normal tap: show the card');
  assert.equal(mk({})(cls(['tgt'], '#me')), true, 'a target');
  assert.equal(mk({ tb: true })(cls([], '#opps')), true, 'choosing a target');
  assert.equal(mk({ atk: {} })(cls([], '#me')), true, 'choosing attackers');
  assert.equal(mk({ mull: {} })(cls([], '#hand')), true, 'the mulligan');
  const t = slice('const MOBT = {', '{ const st = document.createElement(\'style\'); st.id = \'mobtapcss\'');
  assert.match(t, /\}, 480\);/, 'holding it about half a second');
  assert.match(t, /if \(netClientOn\(\)\) \{ const m = netDescribe\(ce\) \|\| \{\}; m\.type = 'contextmenu';/, 'with the server, the menu comes from the server');
  assert.match(t, /if \(!MOB\.on \|\| e\.pointerType === 'mouse'/, 'with the mouse nothing changes');
});

test('the «Menú» button opens over the table in the phone view (the top bar cut it before)', () => {
  const css = slice('const MOB_CSS = `', '`;');
  assert.match(css, /body\.mob \.tmenu-pop\{position:fixed;top:var\(--mobtb,40px\);right:8px;left:auto;z-index:150;max-height:calc\(100dvh - var\(--mobtb,40px\) - 8px\);overflow-y:auto/);
  assert.match(slice('function mobRefresh()', '\nfunction mobNeedsMe()'), /setProperty\('--mobtb', Math\.round\(tb\.getBoundingClientRect\(\)\.bottom \+ 4\) \+ 'px'\)/);
});

test('the window of a play (step by step): in the phone the card is big on the left and one tap enlarges it', () => {
  const t = slice('const MOBT_CSS = `', '`;');
  assert.match(t, /body\.mob #reveal \.rv\{display:grid;grid-template-columns:auto minmax\(200px,1fr\)/);
  assert.match(t, /body\.mob #reveal \.rvcards\{grid-column:1;grid-row:1\/span 12;[^}]*--cw:min\(250px, calc\(\(96dvh - 34px\) \* \.716\)\)\}/);
  assert.match(html, /const mobTCard = t => \(t && t\.closest \? t\.closest\('#opps \[data-cid\], #me \[data-cid\], #hand \[data-cid\], #reveal \.rvc \[data-cid\]'\) : null\);/);
  assert.match(html, /if \(!st \|\| st\.rv \|\| MOBD\.st && MOBD\.st\.drag\) return;/, 'holding it there opens no menu');
  assert.match(slice('const MOB_CSS = `', '`;'), /body\.mob #toasts\{[^}]*z-index:70\}/, 'the notices go under the window');
});

test('choosing a target: the table with the targets is shown (yours first), the tab you touch stays, and the notice does not cover the tabs', () => {
  const r = slice('function mobRefresh()', '\nfunction mobNeedsMe()');
  assert.match(r, /if \(tbOn && !MOB\.tgtOn\) MOB\.manual = false;/, 'when the choice starts, it looks for the targets');
  assert.match(r, /if \(tbOn && !MOB\.manual && tgt\.size && !tgt\.has\(MOB\.view\)\) MOB\.view = me && tgt\.has\(me\.s\) \? me\.s : \[\.\.\.tgt\]\[0\];/);
  assert.match(r, /tbOn && tgt\.has\(x\.s\) && x\.s !== MOB\.view \? ' hastgt' : ''/, 'the other tabs with targets are marked');
  const f = run({}, slice('function mobTgtSeats(seats)', '\nfunction mobTgtOn()') + '\nreturn mobTgtSeats;');
  const el = (ok, card) => ({ classList: { contains: k => k === 'tgt-ok' && ok }, querySelector: () => (card ? {} : null) });
  assert.deepEqual([...f([{ s: 0, el: el(false, true) }, { s: 1, el: el(false, false) }, { s: 2, el: el(true, false) }])], [0, 2]);
  // touching your own tab while another player is playing keeps your table (before, the next refresh went back to theirs)
  const c = slice('function mobTabClick(e)', '\n// the visible table');
  const click = (s, follow, myTurn) => {
    const MOB = { follow, view: null, manual: null };
    run({ MOB, mobSeats: () => [{ s: 0, me: true }], mobRefresh: () => {}, document: { body: { classList: { toggle() {} } }, querySelector: () => (myTurn ? null : {}) } },
      c + `\nmobTabClick({ target: { closest: () => ({ dataset: { mobseat: '${s}' } }) }, stopPropagation() {} });`);
    return MOB;
  };
  assert.equal(click(0, true, false).manual, true, 'your table, during the turn of another');
  assert.equal(click(0, true, true).manual, false, 'your table, in your turn: it keeps following the turn');
  assert.equal(click(2, true, true).manual, true, 'the table of another');
  assert.match(slice('const MOB_CSS = `', '`;'), /body\.mob #tbanner\{[^}]*max-height:calc\(var\(--mobtabt,34px\) - 2px\)/);
});
