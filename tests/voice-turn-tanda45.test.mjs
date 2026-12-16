import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crypto from 'node:crypto';

// Tanda 45: Cloudflare Realtime TURN for voice (players on mobile data)
const server = readFileSync(new URL('../server/index.mjs', import.meta.url), 'utf8');
const compose = readFileSync(new URL('../compose.yaml', import.meta.url), 'utf8');

const CF_ANSWER = { iceServers: [
  { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:53'] },
  { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turn:turn.cloudflare.com:53?transport=udp', 'turn:turn.cloudflare.com:3478?transport=tcp', 'turns:turn.cloudflare.com:5349?transport=tcp', 'turns:turn.cloudflare.com:443?transport=tcp', 'javascript:alert(1)'],
    username: 'u123', credential: 'p456' }
] };

// Builds the TURN functions of server/index.mjs with a fake environment.
function fixture(env = { CLOUDFLARE_TURN_KEY_ID: 'key-id', CLOUDFLARE_TURN_API_TOKEN: 'secret-token' }) {
  const begin = server.indexOf('const CF_TURN_KEY_ID =');
  const end = server.indexOf('scheduleCloudflareTurn();', server.indexOf('function voiceIceServers(id)'));
  assert.ok(begin >= 0 && end > begin);
  const errors = [];
  const fn = new Function('process', 'STUN_URLS', 'TURN_URLS', 'TURN_SHARED_SECRET', 'crypto', 'console',
    server.slice(begin, end) + '\nreturn { cleanCloudflareIce, refreshCloudflareTurn, voiceIceServers };');
  const api = fn({ env }, ['stun:stun.l.google.com:19302'], [], '', crypto, { error: (...a) => errors.push(a.join(' ')), log() {} });
  return { ...api, errors };
}
const okFetch = (body = CF_ANSWER, calls = []) => async (url, opts) => { calls.push({ url, opts }); return { ok: true, status: 201, json: async () => body }; };

test('the credentials are asked to Cloudflare with the key that stays on the server', async () => {
  const f = fixture(); const calls = [];
  assert.equal(await f.refreshCloudflareTurn(okFetch(CF_ANSWER, calls)), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://rtc.live.cloudflare.com/v1/turn/keys/key-id/credentials/generate-ice-servers');
  assert.equal(calls[0].opts.method, 'POST');
  assert.equal(calls[0].opts.headers.Authorization, 'Bearer secret-token');
  assert.deepEqual(JSON.parse(calls[0].opts.body), { ttl: 86400 });
  const ice = f.voiceIceServers('player-1');
  assert.deepEqual(ice[0], { urls: ['stun:stun.l.google.com:19302'] }, 'the usual STUN server is kept');
  const turn = ice.find(s => s.username);
  assert.equal(turn.username, 'u123'); assert.equal(turn.credential, 'p456');
  assert.ok(turn.urls.includes('turns:turn.cloudflare.com:443?transport=tcp'));
  assert.ok(!ice.flatMap(s => s.urls).some(u => /:53(\?|$)/.test(u)), 'port 53 is dropped: browsers refuse it');
  assert.ok(!ice.flatMap(s => s.urls).some(u => u.startsWith('javascript:')));
  assert.ok(!JSON.stringify(ice).includes('secret-token'), 'the TURN key never reaches the browser');
});

test('without the two variables nothing changes and Cloudflare is not called', async () => {
  const f = fixture({}); const calls = [];
  assert.equal(await f.refreshCloudflareTurn(okFetch(CF_ANSWER, calls)), false);
  assert.equal(calls.length, 0);
  assert.deepEqual(f.voiceIceServers('player-1'), [{ urls: ['stun:stun.l.google.com:19302'] }]);
});

test('if Cloudflare fails, voice keeps working with STUN only', async () => {
  for (const bad of [
    async () => ({ ok: false, status: 401, json: async () => ({}) }),
    async () => { throw new Error('network down'); },
    okFetch({ iceServers: [{ urls: ['stun:stun.cloudflare.com:3478'] }] }),
    okFetch({ iceServers: [{ urls: ['turn:turn.cloudflare.com:3478'] }] }), // TURN without password
    okFetch({ nothing: true })
  ]) {
    const f = fixture();
    assert.equal(await f.refreshCloudflareTurn(bad), false);
    assert.deepEqual(f.voiceIceServers('player-1'), [{ urls: ['stun:stun.l.google.com:19302'] }]);
    assert.equal(f.errors.length, 1);
    assert.ok(!f.errors[0].includes('secret-token'), 'the log never shows the key');
  }
});

test('expired credentials are not handed out', async () => {
  const f = fixture(); let t = 1_000_000;
  assert.equal(await f.refreshCloudflareTurn(okFetch(), () => t), true);
  const realNow = Date.now; Date.now = () => t + 22 * 3600 * 1000;
  try { assert.ok(f.voiceIceServers('a').some(s => s.username)); Date.now = () => t + 24 * 3600 * 1000; assert.ok(!f.voiceIceServers('a').some(s => s.username)); }
  finally { Date.now = realNow; }
});

test('credentials are only given to logged-in players and the settings reach the container', () => {
  const vm = server.slice(server.indexOf('function voiceMessage(id, m) {'));
  assert.match(vm, /if \(!VOICE_ENABLED \|\| !session\?\.authenticated \|\| !Number\.isInteger\(session\.seat\)\) return;[\s\S]*iceServers: voiceIceServers\(id\)/);
  assert.match(compose, /CLOUDFLARE_TURN_KEY_ID: \$\{CLOUDFLARE_TURN_KEY_ID:-\}/);
  assert.match(compose, /CLOUDFLARE_TURN_API_TOKEN: \$\{CLOUDFLARE_TURN_API_TOKEN:-\}/);
  assert.match(server, /setTimeout\(scheduleCloudflareTurn, ok \? CF_TURN_REFRESH_MS : CF_TURN_RETRY_MS\)\.unref\(\)/);
});
