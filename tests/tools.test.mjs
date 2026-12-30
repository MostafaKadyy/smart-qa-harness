// Offline: every request goes to a pretend server on this machine.
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const seen = [], roots = [];
let server, host;

before(async () => {
  server = createServer((request, response) => {
    let body = '';
    request.on('data', (part) => { body += part; });
    request.on('end', () => {
      seen.push({ method: request.method, url: request.url, headers: request.headers, body });
      if (request.url.includes('/hang')) return;
      if (request.url.includes('/busy')) response.statusCode = 429;
      if (request.url.includes('/away')) { response.statusCode = 302; response.setHeader('location', 'https://www.example.com/'); }
      if (request.url.includes('/shapes')) {
        response.setHeader('location', 'https://staging.example.com/reset?token=hide-me-0&page=2');
        response.end('{"otp":123456,"tokens":["hide-me-1","hide-me-2"],"token":{"value":"hide-me-3","deep":{"a":"]}"}},"user_pin":4821,"password" : "hide-\\"me-4","otp_required":true,"code":422,"shipping":"keep-me","total":12345678901234567890,"lotPrice":100,"hotProducts":[1,2],"max_tokens":6,"userPin":4821}');
        return;
      }
      if (request.url.includes('/large')) { response.end(JSON.stringify({ html: '<a href="/x" class="b">hello</a>'.repeat(30_000), image: 'A'.repeat(9_000_000), token: 'hide-me', last: 'keep-me' })); return; }
      if (request.url.includes('/broken')) { response.end('oops " {"token":"hide-me-5","a":[{"password":"hide-me-six"}],"secret":["hide-me-7'); return; }
      response.end(JSON.stringify({ ok: true, access_token: 'server-side-token-value' }));
    });
  });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  host = `127.0.0.1:${server.address().port}`;
});
after(() => { server.closeAllConnections(); server.close(); for (const dir of roots) rmSync(dir, { recursive: true, force: true }); });

function clone(change = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'smart-qe-'));
  roots.push(dir);
  for (const sub of ['secrets/actors', 'work', 'knowledge']) mkdirSync(join(dir, sub), { recursive: true });
  const config = {
    project: { name: 'Test', cardPrefix: 'APP' }, languages: ['en', 'ar'], mainLanguage: 'en',
    environment: { hosts: [{ host, kind: 'api', paths: ['/api/'], adminPaths: ['/admin/api/'] }, { host: 'staging.example.com', kind: 'web' }], productionHosts: ['www.example.com'] },
    api: { idempotencyHeader: 'Idempotency-Key' }, pacing: { gapMs: 1, cooldownSeconds: 1, lockWaitSeconds: 20 },
    protectedRecords: [{ type: 'record', ids: ['1001'] }], claims: { sameAs: { balance: 'account' } }, ...change,
  };
  writeFileSync(join(dir, 'qe.config.json'), JSON.stringify(config));
  writeFileSync(join(dir, 'secrets/actors/customer.json'), JSON.stringify({ actorId: 501, email: 'qa.customer@example.com', token: 'customer-token-0123456789' }));
  writeFileSync(join(dir, 'secrets/actors/admin.json'), JSON.stringify({ actorId: 1, role: 'admin', token: 'admin-token-0123456789' }));
  return dir;
}
const run = (dir, tool, ...args) => new Promise((done) => {
  execFile(process.execPath, [join(repo, 'tools', `${tool}.mjs`), ...args], { env: { ...process.env, QE_ROOT: dir } }, (error, stdout, stderr) => done({ code: error ? error.code : 0, out: stdout, err: stderr }));
});
const gate = (dir, path, ...args) => run(dir, 'gate', '--card', 'APP-1', '--case-id', 'H1', ...(args.includes('--as') ? [] : ['--as', 'customer']), ...args, path.startsWith('http') ? path : `http://${host}${path}`);

test('gate sends an allowed request with the identity, and leaves two equal receipts without a secret', async () => {
  const dir = clone();
  const result = await gate(dir, '/api/orders?email=x', '--lang', 'ar', '--data', '{"amount":1}');
  assert.equal(result.code, 0, result.err);
  const sent = seen.at(-1);
  assert.equal(sent.headers.authorization, 'Bearer customer-token-0123456789');
  assert.equal(sent.headers['accept-language'], 'ar');
  assert.equal(sent.headers['content-type'], 'application/json');
  assert.ok(sent.headers['idempotency-key']);
  assert.doesNotMatch(result.out, /server-side-token-value/);
  const receipt = readFileSync(join(dir, 'work/APP-1/requests.jsonl'), 'utf8');
  assert.equal(receipt, readFileSync(join(dir, 'state/receipts/APP-1.jsonl'), 'utf8'));
  assert.doesNotMatch(receipt, /token|email=x/);
  assert.equal((await run(dir, 'gate', '--verify', 'APP-1')).code, 0);
  writeFileSync(join(dir, 'work/APP-1/requests.jsonl'), `${receipt}{"id":"made up"}\n`);
  assert.equal((await run(dir, 'gate', '--verify', 'APP-1')).code, 1);
});

test('gate refuses, and sends nothing', async () => {
  const dir = clone(), before_ = seen.length;
  writeFileSync(join(dir, 'outside.json'), '{}');
  writeFileSync(join(dir, 'secrets/actors/chief.json'), JSON.stringify({ actorId: 2, role: 'Admin', token: 'chief-token-0123456789' }));
  writeFileSync(join(dir, 'secrets/actors/wrapped.json'), JSON.stringify({ actorId: 3, token: 'wrapped-token\n0123456789' }));
  const cases = [
    [41, 'https://www.example.com/api/x'], [41, 'https://evil.example.org/api/x'], [41, 'https://staging.example.com.evil.org/'], [41, 'https://staging.example.com:8443/'], [41, 'https://staging.example.com./'],
    [40, 'http://staging.example.com/', '--as', 'guest'], [41, '/other/x'], [41, '/api/../other/x'], [40, '/api/%2e%2e%2fother/x'], [48, `http://user:pass@${host}/api/x`],
    [48, 'https://staging.example.com/'], [48, '/api/x', '--as', 'nobody'], [48, '/api/x', '--as', '../customer'],
    [48, '/admin/api/x'], [48, '/ADMIN/api/x'], [48, '/api/x', '--as', 'admin'], [40, '/admin/api/x', '--as', 'admin', '--probe', 'wrong-role'], [40, '/api/x', '--probe', 'wrong-role'],
    [48, '/api/x', '-H', 'Authorization: Bearer x'], [48, '/api/x', '-H', 'Host: www.example.com'], [48, '/api/x', '-H', 'X-HTTP-Method-Override: DELETE'], [48, '/api/x', '-H', 'accept-language: fr'], [40, '/api/x?_method=DELETE'],
    [48, '/api/x', '-H', 'X-HTTP-Method: DELETE'], [48, '/api/x', '-H', 'X-Method: DELETE'], [48, '/api/x', '-H', 'X-Signature: abc'], [48, '/api/x', '-H', 'X-Api-Key: abc'], [40, '/api/x?X-HTTP-Method-Override=DELETE'],
    [40, '//admin/api/x'], [40, '/api//x'], [43, '/api/records/current', '-X', 'DELETE', '-H', 'X-Record-Id: 1001'], [43, '/api/x', '--form', 'data={"id":"\\u0031001"}'], [43, '/api/x', '--data', '{"id":"\\u0031001","id":"5"}'],
    [49, '/api/x', '--data', '{}', '-o', 'work'], [49, '/api/x', '-o', 'work/APP-9/REQUESTS.jsonl'], [48, '/api/x', '--as', 'chief'], [48, '/api/x', '--as', 'wrapped'],
    [43, '/api/records/1001', '-X', 'DELETE'], [43, '/api/records/100%31', '-X', 'DELETE'], [43, '/api/x?id=1001', '-X', 'POST'], [43, '/api/x', '--data', '{"records":[{"id":1001}]}'],
    [43, '/api/x', '--data', '{"id":"\\u0031001"}'], [43, '/api/x', '--data', 'id=100%31'], [43, '/api/x', '--form', 'id=1001'],
    [40, '/api/x', '-X', 'GET', '--data', '{}'], [40, '/api/x', '--lang', 'fr'], [49, '/api/x', '--data-file', 'outside.json'], [49, '/api/x', '--data-file', 'secrets/actors/customer.json'], [49, '/api/x', '-o', '../out.json'], [49, '/api/x', '-L'],
  ];
  const results = await Promise.all(cases.map(([, path, ...args]) => gate(dir, path, ...args)));
  results.forEach((result, index) => assert.equal(result.code, cases[index][0], `${cases[index].join(' ')}\n${result.err}`));
  assert.equal((await run(dir, 'gate', '--card', 'OTHER-1', '--case-id', 'H1', '--as', 'guest', `http://${host}/api/x`)).code, 47);
  for (const result of results) assert.doesNotMatch(result.out + result.err, /wrapped-token|chief-token/);
  assert.equal(seen.length, before_);
  assert.ok(!existsSync(join(dir, 'work/APP-1')));
});

test('gate hides secret values of every shape, and leaves the rest as it came', async () => {
  const { out } = await gate(clone(), '/api/shapes', '-i');
  assert.doesNotMatch(out, /hide-|123456,|4821/);
  assert.match(out, /"otp":"<redacted>","tokens":"<redacted>","token":"<redacted>","user_pin":"<redacted>","password" : "<redacted>","otp_required":true,"code":422,"shipping":"keep-me","total":12345678901234567890,"lotPrice":100,"hotProducts":\[1,2\],"max_tokens":6,"userPin":"<redacted>"}/);
  assert.match(out, /reset\?token=<redacted>&page=2/);
  assert.doesNotMatch((await gate(clone(), '/api/broken')).out, /hide-me-(5|six)/);
});

test('gate prints a very large answer quickly', { timeout: 20_000 }, async () => {
  const result = await new Promise((done) => {
    execFile(process.execPath, [join(repo, 'tools/gate.mjs'), '--card', 'APP-1', '--case-id', 'H1', '--as', 'guest', `http://${host}/api/large`], { env: { ...process.env, QE_ROOT: clone() }, maxBuffer: 1 << 26, timeout: 15_000 }, (error, out, err) => done({ error, out, err }));
  });
  assert.equal(result.error, null, result.err);
  assert.ok(result.out.length > 9_900_000);
  assert.match(result.out.slice(-60), /"token":"<redacted>","last":"keep-me"}$/);
});

test('gate makes the output folder before it sends', async () => {
  const dir = clone(), count = seen.length;
  assert.equal((await gate(dir, '/api/x', '--data', '{}', '-o', 'work/APP-1/new/out.json')).code, 0);
  assert.match(readFileSync(join(dir, 'work/APP-1/new/out.json'), 'utf8'), /server-side-token-value/);
  writeFileSync(join(dir, 'work/file'), '');
  assert.equal((await gate(dir, '/api/x', '--data', '{}', '-o', 'work/file/out.json')).code, 49);
  assert.equal(seen.length, count + 1);
});

test('production hosts written badly are named, and stop the gate', async () => {
  for (const name of ['https://www.example.com', 'WWW.example.com', 'www.example.com:443']) {
    const dir = clone({ environment: { hosts: [{ host, kind: 'api' }], productionHosts: [name] } });
    assert.match((await run(dir, 'doctor')).out, /WRONG {2}(environment\.productionHosts|"www\.example\.com:443")/);
    assert.equal((await gate(dir, '/api/x')).code, 2);
  }
  const both = clone({ environment: { hosts: [{ host, kind: 'api' }], productionHosts: ['127.0.0.1'] } });
  assert.match((await run(both, 'doctor')).out, /as a test host and as a production host/);
});

test('a signer that is missing or fails sends nothing and quotes no key', async () => {
  const missing = await gate(clone({ api: { signer: 'nope.mjs' } }), '/api/x');
  assert.equal(missing.code, 2);
  assert.match(missing.err, /nope\.mjs does not exist/);
  const dir = clone({ api: { signer: 'sign.mjs' } }), count = seen.length;
  writeFileSync(join(dir, 'sign.mjs'), 'export const sign = () => JSON.parse("fake-signing-key-000");');
  const failed = await gate(dir, '/api/x');
  assert.equal(failed.code, 2);
  assert.doesNotMatch(failed.err, /fake-sign/);
  cpSync(join(repo, 'adapters/sign.example.mjs'), join(dir, 'sign.mjs'));
  writeFileSync(join(dir, 'secrets/signing.json'), '{"signingKey": fake-signing-key-000}');
  const malformed = await gate(dir, '/api/x');
  assert.match(malformed.err, /signing\.json is missing or not valid JSON/);
  assert.doesNotMatch(malformed.err, /fake-sign/);
  assert.equal(seen.length, count);
  writeFileSync(join(dir, 'secrets/signing.json'), '{"signingKey": "fake-signing-key-000"}');
  assert.equal((await gate(dir, '/api/x', '--data', '{}')).code, 0);
  assert.match(seen.at(-1).headers['x-signature'], /^[0-9a-f]{64}$/);
});

test('gate refuses everything until hosts are configured', async () => {
  const result = await gate(clone({ environment: {} }), '/api/x');
  assert.equal(result.code, 41);
});

test('card ids: several prefixes and an underscore are accepted, anything else is refused', async () => {
  const dir = clone({ project: { name: 'Test', cardPrefix: ['WEB', 'MY_PROJ'] } });
  const claim = (card) => run(dir, 'claims', 'claim', card, '--type', 'record', '--id', card, '--mode', 'write');
  for (const card of ['WEB-1', 'MY_PROJ-12', 'WEB-12345', 'WEB-86c1abcde', 'EX-1']) assert.equal((await claim(card)).code, 0, card);
  for (const card of ['APP-1', '12345', '#12345', 'MY-PROJ-12', 'web-1', '../WEB-1']) assert.equal((await claim(card)).code, 2, card);
  const refused = await run(dir, 'gate', '--card', 'APP-1', '--case-id', 'H1', '--as', 'guest', `http://${host}/api/x`);
  assert.equal(refused.code, 47);
  assert.match(refused.err, /WEB-123, MY_PROJ-123 or EX-1/);
});

test('doctor accepts the tracker settings and names the wrong ones', async () => {
  const doctor = async (tracker, cardPrefix = 'APP') => (await run(clone({ project: { name: 'Test', cardPrefix }, tracker }), 'doctor')).out;
  for (const bugAs of ['comment', 'linked', 'subtask']) assert.doesNotMatch(await doctor({ readyStatus: ['Ready for QA', 'Resolved'], bugAs }), /WRONG/);
  assert.doesNotMatch(await doctor({}), /WRONG/, 'older settings files keep working');
  assert.match(await doctor({ bugAs: 'email' }), /WRONG {2}tracker\.bugAs/);
  assert.match(await doctor({ readyStatus: [] }), /WRONG {2}tracker\.readyStatus/);
  assert.match(await doctor({}, ['APP', 'bad-one']), /WRONG {2}project\.cardPrefix "bad-one"/);
  assert.match(await doctor({}, 'EX'), /WRONG {2}project\.cardPrefix "EX"/);
  assert.doesNotMatch(await doctor({}, 'REG'), /WRONG/);
  for (const readyStatus of ['', null]) {
    const out = await doctor({ readyStatus });
    assert.doesNotMatch(out, /WRONG/, 'a team that pastes its cards has no ready status');
    assert.match(out, /fill {3}tracker\.readyStatus/);
  }
});

test('gate reads a protected record, follows no redirect, and lets another id through', async () => {
  const dir = clone();
  assert.equal((await gate(dir, '/api/records/1001')).code, 0);
  assert.equal((await gate(dir, '/api/records/10010', '-X', 'DELETE')).code, 0);
  assert.match((await gate(dir, '/api/away')).err, /HTTP 302/);
  assert.equal((await gate(dir, '/admin/api/x', '--probe', 'wrong-role')).code, 0);
  assert.equal(seen.at(-1).headers.authorization, 'Bearer customer-token-0123456789');
  assert.equal((await gate(dir, '/api/q', '--data', 'text=50%25')).code, 0);
});

test('gate marks an unanswered write as unknown and does not repeat it', async () => {
  const dir = clone(), count = seen.length;
  const result = await gate(dir, '/api/hang', '--data', '{}', '--max-time', '1');
  assert.equal(result.code, 5);
  assert.equal(seen.length, count + 1);
  assert.match(readFileSync(join(dir, 'work/APP-1/requests.jsonl'), 'utf8'), /"outcome":"unknown"/);
});

test('gate starts a cooldown after a 429, and a signer can add headers', async () => {
  const dir = clone({ api: { signer: 'sign.mjs' } });
  writeFileSync(join(dir, 'sign.mjs'), 'export const sign = ({ method, body }) => ({ "x-signature": `${method}:${body.length}` });');
  await gate(dir, '/api/busy', '--data', '{}');
  assert.equal(seen.at(-1).headers['x-signature'], 'POST:2');
  assert.ok(JSON.parse(readFileSync(join(dir, 'state/pace.json'), 'utf8')).cooldownUntil > Date.now() - 1000);
});

test('parallel requests are all sent, one receipt each', async () => {
  const dir = clone();
  const results = await Promise.all(Array.from({ length: 6 }, () => gate(dir, '/api/x')));
  assert.deepEqual(results.map((r) => r.code), Array(6).fill(0));
  assert.equal(readFileSync(join(dir, 'work/APP-1/requests.jsonl'), 'utf8').trim().split('\n').length, 6);
});

test('claims: one card wins a race; reads, other records and expired claims do not block', async () => {
  const dir = clone(), claim = (card, ...args) => run(dir, 'claims', 'claim', card, ...args);
  const race = await Promise.all(['APP-1', 'APP-2', 'APP-3', 'APP-4', 'APP-5'].map((card) => claim(card, '--type', 'record', '--id', '9', '--mode', 'write')));
  assert.deepEqual(race.map((r) => r.code).sort(), [0, 3, 3, 3, 3], race.map((r) => r.err).join(''));
  assert.equal((await claim('APP-6', '--type', 'record', '--id', '10', '--mode', 'write')).code, 0);
  assert.match((await claim('APP-7', '--type', 'record', '--id', '9', '--mode', 'read')).out, /WATCH/);
  assert.equal((await claim('APP-7', '--type', 'record', '--mode', 'wide')).code, 3);
  assert.equal((await claim('APP-8', '--type', 'account', '--id', 'customer', '--mode', 'write')).code, 0);
  assert.equal((await claim('APP-9', '--type', 'balance', '--id', '501', '--mode', 'write')).code, 3, 'a name and a number are one account; a balance is its account');
  assert.equal((await run(dir, 'claims', 'check', 'APP-8')).code, 4);
  assert.equal((await run(dir, 'claims', 'release', 'APP-8', '--all')).code, 0);
  assert.equal((await run(dir, 'claims', 'check', 'APP-8')).code, 0);
  const file = join(dir, 'state/claims.jsonl');
  writeFileSync(file, `${readFileSync(file, 'utf8')}${JSON.stringify({ time: '2020-01-01T00:00:00Z', event: 'claim', card: 'APP-10', type: 'ios-device', id: '', mode: 'write', ttl: 5 })}\n`);
  assert.match((await run(dir, 'claims', 'watch')).out, /EXPIRED APP-10/);
  assert.equal((await claim('APP-11', '--type', 'ios-device', '--mode', 'write')).code, 0);
  assert.equal((await run(dir, 'claims', 'renew', 'APP-10')).code, 3);
  assert.equal((await claim('APP-10', '--type', 'ios-device', '--mode', 'read')).code, 0);
  assert.match((await run(dir, 'claims', 'open')).out, /APP-10 read ios-device/, 'an expired write does not come back');
  assert.doesNotMatch((await run(dir, 'claims', 'watch')).out, /OVERLAP/);
  assert.equal((await claim('APP-12', '--type', 'constructor', '--mode', 'read')).code, 2);
});

test('claims: a lock left by a dead process is taken over', async () => {
  const dir = clone();
  mkdirSync(join(dir, 'state/locks'), { recursive: true });
  writeFileSync(join(dir, 'state/locks/claims.lock'), '999999999 gone');
  assert.equal((await run(dir, 'claims', 'claim', 'APP-1', '--type', 'record', '--mode', 'write')).code, 0);
  assert.ok(!existsSync(join(dir, 'state/locks/claims.lock')));
});

test('live: the board shows the latest session, and end warns about open claims', async () => {
  const dir = clone();
  await run(dir, 'claims', 'claim', 'APP-1', '--type', 'record', '--mode', 'write');
  assert.equal((await run(dir, 'live', 'APP-1', 'start', 'model', 'A title', '--surface', 'api')).code, 0);
  assert.equal((await run(dir, 'live', 'APP-1', 'start', 'model', 'A title')).code, 2);
  await run(dir, 'live', 'APP-1', 'tc', 'H1-en', 'running');
  await run(dir, 'live', 'APP-1', 'tc', 'H1-en', 'done');
  assert.equal((await run(dir, 'live', 'APP-1', 'end', 'PASS')).code, 4);
  assert.match((await run(dir, 'live', 'board')).out, /APP-1\tapi\tPASS\t1 done, 0 failed\tA title/);
  assert.match((await run(dir, 'claims', 'watch')).out, /ENDED-WITH-CLAIMS APP-1/);
});

test('lessons: finds by route and hides superseded ones', async () => {
  const dir = clone();
  writeFileSync(join(dir, 'knowledge/LESSONS.md'), '# Lessons\n\n<!--\n## Sample\n/orders\n-->\n\n## Orders need an address\nRoute: /orders/:id\n\n## Old\nStatus: superseded\nRoute: /orders\n');
  const found = await run(dir, 'lessons', 'search', '/orders');
  assert.match(found.out, /need an address/);
  assert.doesNotMatch(found.out, /Old|Sample/);
  assert.match((await run(dir, 'lessons', 'search', '/orders', '--all')).out, /Old/);
  for (const limit of ['x', '0', '-1', '1.5']) assert.equal((await run(dir, 'lessons', 'search', '/orders', '--limit', limit)).code, 2, limit);
});

test('leak check: stops local files, known values and token shapes, and never prints the value', async () => {
  const dir = clone(), git = (...args) => execFileSync('git', ['-C', dir, ...args], { stdio: 'pipe' });
  git('init', '-q');
  writeFileSync(join(dir, 'ok.md'), 'plain text, order 501x');
  git('add', 'ok.md');
  const clean = await run(dir, 'leak', '--staged');
  assert.equal(clean.code, 0, clean.err);
  writeFileSync(join(dir, 'notes.md'), 'I used customer-token-0123456789 here');
  writeFileSync(join(dir, 'shape.md'), `token ghp_${'a'.repeat(36)}`);
  git('add', '-f', 'notes.md', 'shape.md', 'secrets/actors/customer.json');
  const result = await run(dir, 'leak', '--staged');
  assert.equal(result.code, 1);
  assert.match(result.err, /notes\.md holds the value of token in secrets\/actors\/customer\.json/);
  assert.match(result.err, /shape\.md holds a GitHub token/);
  assert.match(result.err, /secrets\/actors\/customer\.json is local only/);
  assert.doesNotMatch(result.err, /customer-token-0123456789/);
});

test('leak check: more token shapes, more local files, and other spellings of a known value', async () => {
  const dir = clone(), git = (...args) => execFileSync('git', ['-C', dir, ...args], { stdio: 'pipe' }), a = 'aB3'.repeat(20);
  git('init', '-q');
  writeFileSync(join(dir, 'secrets/browser.env'), "export SHOP_KEY='quoted value/9 x'\nTEST_OTP=48213 # static code\nPHONE=+201000000001\nPIN=12\nCITY=Cairo\nLOGIN=Autumn#77x\nWORD_PASSWORD=sunflower\n");
  writeFileSync(join(dir, 'secrets/signing.key'), 'fake0signing0key0000\n');
  writeFileSync(join(dir, 'secrets/.env.staging.local'), 'STORE_KEY=Zx9Qw8Er7Ty6\n');
  writeFileSync(join(dir, 'secrets/more.yaml'), `version: 2.0.1\npass${'word'}: Summer!2030\n`);
  // Put together here, so that this file holds no token shape itself.
  const shapes = { google: `AI${'za'}${a.slice(0, 35)}`, atlassian: `ATA${'TT3'}${a}`, azure: `${a}${a.slice(0, 16)}AZ${'DO'}aB3c`, gitlab: `glp${'at-'}${a.slice(0, 20)}`, payment: `sk_${'live_'}${a.slice(0, 24)}`, npm: `np${'m_'}${a.slice(0, 36)}`,
    linear: `lin_${'api_'}${a}`, pgp: `-----BEGIN PGP PRIVATE ${'KEY BLOCK'}-----`, bearer: `Authorization: Bear${'er '}${a}`, address: `https://sam:${'pw123'}@staging.example.com/`, password: `pass${'word'}: hunter2hunter2`, cookie: `Cook${'ie'}: sid=${a}` };
  const values = { otp: 'the code was 48213.', phone: 'call +20 100 000-0001', email: 'QA.Customer@Example.com', encoded: encodeURIComponent('quoted value/9 x'), file: 'fake0signing0key0000', cell: '| sunflower |', suffixes: 'uses Zx9Qw8Er7Ty6 here', yaml: 'typed Summer!2030 there', quoted: `{ "pass${'word'}": "P@$$w0rd(1)" }`, prefixed: `DB_PASS${'WORD'}=hunter2hunter2`, short: 'login=Autumn%2377x&next' };
  const bad = { ...shapes, ...values };
  for (const [name, text] of Object.entries(bad)) writeFileSync(join(dir, `${name}.md`), text);
  writeFileSync(join(dir, 'wide.txt'), Buffer.from(`\uFEFF${shapes.payment}`, 'utf16le'));
  writeFileSync(join(dir, 'fine.md'), 'A sunflower field. Password: the password of the account. Order 482130, 2026-12-30. https://staging.example.com:8443/a@b, version 2.0.1\n'
    + ['| Cairo | yes |', 'password: CUSTOMER_2_PASSWORD (a name from secrets/browser.env)', '{ "password": "CUSTOMER_1_PASSWORD" }', 'login({ password: customerPassword2 })', 'password: process.env.QE_PASSWORD_1', 'const password = user1.password;', 'password: faker.internet.password(12)', 'password: basic[1]', 'client_secret: process.env.OAUTH2_SECRET', 'https://<user>:<password>@git.example.com/', 'https://${user}:${pass}@${host}/api', 'https://$USER:$TOKEN@git.example.com/x', 'https://username:password@host/', 'Cookie: `sid=${session.cookieValue}`', 'Set-Cookie: sid=<redacted-by-the-gate>; Path=/', '_authToken=<your-token-here>'].join('\n'));
  const local = ['app.p8', 'x.pfx', 'server.key', 'id_rsa', 'staging.env', 'prod.env.local', 'qa/secrets/a.json', 'run.har', 'storage-state.json', 'screenshots/a.png', 'google-services.json'];
  for (const file of [...local, 'browser.env.example']) { mkdirSync(dirname(join(dir, file)), { recursive: true }); writeFileSync(join(dir, file), 'x'); }
  git('add', '-f', ...Object.keys(bad).map((name) => `${name}.md`), 'wide.txt', 'fine.md', 'browser.env.example', ...local);
  const { code, err } = await run(dir, 'leak', '--staged');
  assert.equal(code, 1);
  for (const name of Object.keys(bad)) assert.ok(err.includes(`refused: ${name}.md holds`), `${name} was not found\n${err}`);
  assert.match(err, /refused: wide\.txt holds/);
  for (const file of local) assert.ok(err.includes(`refused: ${file} is local only`), file);
  assert.doesNotMatch(err, /fine\.md|browser\.env\.example/);
  assert.match(err, /not checked: PIN in secrets\/browser\.env is too short/);
  assert.match(err, /not checked: secrets\/more\.yaml is free text/);
  assert.doesNotMatch(err, /48213|sunflower|fake0|Zx9Q|Summer/);
});

test('git ignores what the leak check refuses', () => {
  const dir = clone(), git = (...args) => execFileSync('git', ['-C', dir, ...args], { stdio: 'pipe' }).toString();
  cpSync(join(repo, '.gitignore'), join(dir, '.gitignore'));
  git('init', '-q');
  for (const file of ['app.p8', 'a.env', 'x.env.local', 'qa/secrets/a.json', 'run.har', 'id_rsa', 'screenshots/a.png', '.playwright-mcp/a.yml']) assert.match(git('check-ignore', file), /./, file);
  assert.throws(() => git('check-ignore', 'templates/browser.env.example'));
});

test('leak check: a linked worktree with its own empty secrets folder still knows the main ones', async () => {
  const dir = clone(), git = (at_, ...args) => execFileSync('git', ['-C', at_, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { stdio: 'pipe' });
  git(dir, 'init', '-q');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'start');
  const tree = `${dir}-tree`;
  roots.push(tree);
  git(dir, 'worktree', 'add', '-q', tree);
  mkdirSync(join(tree, 'secrets'));
  writeFileSync(join(tree, 'a.md'), 'customer-token-0123456789');
  git(tree, 'add', 'a.md');
  assert.equal((await run(tree, 'leak', '--staged')).code, 1);
});

test('doctor: a sample actor, a hook git would skip, and a folder of another repository', async () => {
  const dir = clone(), git = (at_, ...args) => execFileSync('git', ['-C', at_, ...args], { stdio: 'pipe' }).toString().trim();
  cpSync(join(repo, 'templates'), join(dir, 'templates'), { recursive: true });
  cpSync(join(repo, '.githooks'), join(dir, '.githooks'), { recursive: true });
  cpSync(join(repo, 'templates/actor.example.json'), join(dir, 'secrets/actors/new.json'));
  git(dir, 'init', '-q');
  git(dir, 'add', '.githooks');
  git(dir, 'update-index', '--chmod=-x', '.githooks/pre-commit');
  const first = await run(dir, 'doctor', '--init');
  assert.match(first.out, /WRONG {2}secrets\/actors\/new\.json still holds the sample text under "token"/);
  assert.match(first.out, /not executable/);
  git(dir, 'update-index', '--chmod=+x', '.githooks/pre-commit');
  assert.doesNotMatch((await run(dir, 'doctor')).out, /not executable|hook/);
  const outer = mkdtempSync(join(tmpdir(), 'smart-qe-'));
  roots.push(outer);
  git(outer, 'init', '-q');
  cpSync(dir, join(outer, 'qe'), { recursive: true, filter: (from) => !/[\\/]\.git$/.test(from) });
  assert.match((await run(join(outer, 'qe'), 'doctor', '--init')).out, /inside another git repository/);
  assert.throws(() => git(outer, 'config', '--local', 'core.hooksPath'));
});

test('the pre-commit hook may be executed, also in a clone on a Mac or Linux', { skip: !existsSync(join(repo, '.git')) }, () => {
  assert.match(execFileSync('git', ['-C', repo, 'ls-files', '-s', '.githooks/pre-commit']).toString(), /^100755 /);
});

test('the pre-commit hook runs the leak check', () => {
  const dir = clone(), git = (...args) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { stdio: 'pipe', env: { ...process.env, QE_ROOT: '' } });
  cpSync(join(repo, 'tools'), join(dir, 'tools'), { recursive: true });
  cpSync(join(repo, '.githooks'), join(dir, '.githooks'), { recursive: true });
  git('init', '-q');
  git('config', 'core.hooksPath', '.githooks');
  writeFileSync(join(dir, 'a.md'), 'fine');
  git('add', 'a.md');
  git('commit', '-qm', 'ok');
  writeFileSync(join(dir, 'b.md'), 'customer-token-0123456789');
  git('add', 'b.md');
  assert.throws(() => git('commit', '-qm', 'bad'), /b\.md holds the value/);
});

test('this repo: the pages link to things that exist, and the settings file is valid', async () => {
  const result = await run(repo, 'doctor');
  assert.equal(result.code, 0, result.out + result.err);
});
