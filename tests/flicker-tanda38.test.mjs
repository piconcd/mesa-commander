import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Tanda 38: «exile target creature you control, then return it to the battlefield under its owner's control» (Ephemerate, Momentary Blink…)
// did not see «you control»: the expression had a control character (backspace) instead of \b
const raw = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');

test('no control characters left in the code', () => {
  assert.equal(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(raw), false);
});

test('a flicker of your own creature is not harm and it is a flicker', () => {
  const line = raw.split('\n').find(l => l.includes("then return (?:that card|it) to the battlefield (tapped )?under its owner's control$/"));
  assert.ok(line);
  const own = line.match(/const own = (\/[^/]+\/)\.test\(m\[3\]\)/);
  assert.ok(own, 'own');
  const re = new Function('return ' + own[1])();
  assert.equal(re.test('creature you control'), true);
  assert.equal(re.test('creature'), false);
  assert.match(line, /l12Tgt\(\{ k: 'l12Blink'[^;]+, !own, [^;]+\{ blink: own/);
});
