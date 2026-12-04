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
