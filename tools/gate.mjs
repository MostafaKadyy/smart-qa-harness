#!/usr/bin/env node
// The one door to the backend: checks a request against qe.config.json, adds the identity, paces it, writes a receipt.
// How to use it: qa/shared/backend.md#gate
import { appendFileSync, closeSync, existsSync, openSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { basename, dirname, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { actorNames, at, cardOk, cardPrefixes, checkConfig, ensureDir, isLocal, loadConfig, main, parseArgs, readActor, Refusal, root } from './lib/config.mjs';
import { sleep, withLock } from './lib/lock.mjs';

const READS = ['GET', 'HEAD', 'OPTIONS'], METHODS = [...READS, 'POST', 'PUT', 'PATCH', 'DELETE'];
const OPTIONS = {
  values: ['--card', '--case-id', '--as', '--lang', '--max-time', '-X', '--data', '--data-file', '--idempotency-key', '--probe', '-o', '--verify'],
  many: ['-H', '--form'], switches: ['--actors', '-i', '--dry-run'],
};
const FORBIDDEN_HEADERS = /^(host|cookie|authorization|proxy-.*|content-length|transfer-encoding|content-encoding|connection|te|trailer|upgrade|forwarded|x-forwarded-.*|x-original-.*|x-rewrite-.*|.*method-override|x-(http-)?method|.*(signature|nonce|timestamp|api-?key).*)$/i;
// Tested on names written with _ (userPin is user_pin), so that lotPrice is not an otp. Token counters stay visible.
const SECRET_NAME = /(?<!(max|min|total|input|output|prompt|completion|used|remaining)_)token|secret|passw(or)?d|passcode|otp(_|$)|^otp|authorization|cookie|signature|jwt|api_?key|private_?key|session_?id|(^|_)pin(_?code)?$|(verification|sms|auth|access|reset|login)_?code/;
const isSecret = (name) => SECRET_NAME.test(name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replaceAll('-', '_').toLowerCase());

const decodeAll = (text) => {
  let value = text;
  for (let i = 0; i < 5; i += 1) {
    let next;
    try { next = decodeURIComponent(value); } catch { if (i) return value; throw new Refusal(40, 'the URL or body holds a malformed % escape (write % as %25)'); }
    if (next === value) return value;
    value = next;
  }
  throw new Refusal(40, 'a value is encoded more than four times over');
};

function target(address, config) {
  let url;
  try { url = new URL(address); } catch { throw new Refusal(40, 'the address is not a full URL'); }
  if (url.username || url.password) throw new Refusal(48, 'credentials in the URL');
  if ([url.host, url.hostname].some((name) => config.environment.productionHosts.includes(name))) throw new Refusal(41, `${url.hostname} is a production host`);
  const host = config.environment.hosts.find((entry) => entry.host === url.host);
  if (!host) throw new Refusal(41, `${url.host} is not in environment.hosts of qe.config.json`);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocal(url.host))) throw new Refusal(40, 'only https (http is for localhost)');
  if (/%2f|%5c|%25/i.test(url.pathname)) throw new Refusal(40, 'an encoded slash or % in the path');
  if (url.pathname.includes('//')) throw new Refusal(40, 'two slashes in a row in the path');
  url.hash = '';
  const path = `${decodeAll(url.pathname)}/`.toLowerCase();
  const under = (list) => (list ?? []).some((prefix) => path.startsWith(prefix.toLowerCase()));
  const admin = under(host.adminPaths);
  if (host.paths?.length && !admin && !under(host.paths)) throw new Refusal(41, `${url.pathname} is outside the allowed paths of ${url.host}`);
  return { url, host, admin };
}

function identity(name, { host, admin }, probe) {
  if (!name) throw new Refusal(48, '--as is missing: guest, or the name of a prepared actor');
  if (probe && probe !== 'wrong-role') throw new Refusal(40, '--probe knows only wrong-role');
  const actor = name === 'guest' ? { name, actorId: 'guest' } : readActor(name);
  if (actor.role === 'admin' && probe) throw new Refusal(40, '--probe wrong-role is never sent as an Admin');
  if (probe && !admin) throw new Refusal(40, '--probe wrong-role is for Admin paths only');
  if (admin && actor.role !== 'admin' && !probe) throw new Refusal(48, 'an Admin path needs an Admin actor, or --probe wrong-role to prove the refusal');
  if (!admin && actor.role === 'admin') throw new Refusal(48, 'the Admin actor works on Admin paths only; it never stands in for a user');
  if (name !== 'guest' && host.kind !== 'api') throw new Refusal(48, 'a token is only sent to an api host; read the website as guest');
  if (name !== 'guest' && !actor.token) throw new Refusal(48, `secrets/actors/${name}.json has no token`);
  if (actor.token && !/^[\x20-\x7e]+$/.test(actor.token)) throw new Refusal(48, `the token in secrets/actors/${name}.json holds a line break or another character a header cannot carry`);
  return actor;
}

const inside = (file, ...folders) => {
  const full = resolve(root, file);
  const real = existsSync(full) ? realpathSync(full) : existsSync(dirname(full)) ? resolve(realpathSync(dirname(full)), basename(full)) : full;
  if (!folders.some((folder) => existsSync(at(folder)) && real.startsWith(realpathSync(at(folder)) + sep))) throw new Refusal(49, `${file} is outside ${folders.join('/ and ')}/`);
  return real;
};
const readBody = (file) => {
  const real = inside(file, 'work', 'fixtures');
  if (!existsSync(real)) throw new Refusal(40, `${file} does not exist`);
  return readFileSync(real);
};

function body(flags, method) {
  const kinds = ['--data', '--data-file', '--form'].filter((flag) => flag in flags);
  if (kinds.length > 1) throw new Refusal(40, 'two kinds of body');
  if (!kinds.length) return { text: '' };
  if (READS.includes(method)) throw new Refusal(40, `a body on ${method}`);
  if (flags['--form']) {
    const form = new FormData(), texts = [];
    for (const field of flags['--form']) {
      const cut = field.indexOf('=');
      if (cut < 1) throw new Refusal(40, '--form needs name=value or name=@file');
      const name = field.slice(0, cut), value = field.slice(cut + 1);
      if (value.startsWith('@')) form.append(name, new Blob([readBody(value.slice(1))]), basename(value));
      else { form.append(name, value); texts.push(`${name}=${value}`); }
    }
    return { payload: form, text: texts.join('\n') };
  }
  const text = flags['--data-file'] ? readBody(flags['--data-file']).toString('utf8').replace(/^\uFEFF/, '') : flags['--data'];
  let json;
  try { json = JSON.parse(text); } catch { return { payload: text, text: `${text}\n${decodeAll(text.replaceAll('+', ' '))}`, type: 'application/x-www-form-urlencoded' }; }
  return { payload: text, text: `${text}\n${JSON.stringify(json)}`, type: 'application/json' };
}

// A write is refused when a protected id appears anywhere in it as a whole word. That can refuse an innocent number: on purpose.
function protect(method, url, text, headerLines, config) {
  if (READS.includes(method)) return;
  const written = [text, ...headerLines].join('\n'), unescaped = written.replace(/\\u([0-9a-f]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  const all = `${decodeAll(url.pathname)}\n${decodeAll(url.search.replaceAll('+', ' '))}\n${written}\n${unescaped}`.toLowerCase();
  for (const { type, ids } of config.protectedRecords) for (const id of ids) {
    const word = String(id).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(^|[^a-z0-9])${word}($|[^a-z0-9])`).test(all)) throw new Refusal(43, `this write names the protected ${type} ${id}`);
  }
}

function headersFor(flags, actor, config, method, bodyType) {
  const { api } = config, headers = new Headers({ accept: 'application/json', ...api.headers });
  const owned = [api.tokenHeader, api.languageHeader, api.idempotencyHeader].filter(Boolean).map((name) => name.toLowerCase());
  if (bodyType) headers.set('content-type', bodyType);
  for (const line of flags['-H'] ?? []) {
    const match = /^([A-Za-z0-9-]+):[ \t]*([^\r\n\0]+)$/.exec(line);
    if (!match) throw new Refusal(40, '-H needs one line, "Name: value"');
    const name = match[1].toLowerCase();
    if (FORBIDDEN_HEADERS.test(name) || owned.includes(name)) throw new Refusal(48, `${match[1]} is not written by hand; the gate adds what is needed`);
    headers.set(name, match[2]);
  }
  if (flags['--lang']) {
    if (!config.languages.includes(flags['--lang'])) throw new Refusal(40, `--lang must be one of ${config.languages.join(', ')}`);
    headers.set(api.languageHeader, flags['--lang']);
  }
  if (actor.token) headers.set(api.tokenHeader, `${api.tokenPrefix}${actor.token}`);
  const key = flags['--idempotency-key'];
  if (key && !api.idempotencyHeader) throw new Refusal(40, 'api.idempotencyHeader is not set in qe.config.json');
  if (api.idempotencyHeader && key !== 'none' && (key || method === 'POST')) headers.set(api.idempotencyHeader, key ?? randomUUID());
  return headers;
}

// Requests of all sessions are spaced start to start; a 429 slows everyone down for a while.
const paceFile = () => at('state', 'pace.json');
const readPace = () => { try { return JSON.parse(readFileSync(paceFile(), 'utf8')); } catch { return { last: 0, cooldownUntil: 0 }; } };
const turn = (config) => withLock('pace', config.pacing.lockWaitSeconds * 1000, 44, async () => {
  const pace = readPace(), now = Date.now(), gap = config.pacing.gapMs * (now < pace.cooldownUntil ? 4 : 1);
  const wait = Math.min(pace.last + gap - now, gap);
  if (wait > 0) await sleep(wait + Math.random() * gap * 0.2);
  writeFileSync(paceFile(), JSON.stringify({ ...pace, last: Date.now() }));
});
const coolDown = (config) => withLock('pace', config.pacing.lockWaitSeconds * 1000, 44, async () => {
  writeFileSync(paceFile(), JSON.stringify({ ...readPace(), cooldownUntil: Date.now() + config.pacing.cooldownSeconds * 1000 }));
});

const receiptFiles = (card) => [at('work', card, 'requests.jsonl'), at('state', 'receipts', `${card}.jsonl`)];
function saveReceipt(receipt) {
  for (const file of receiptFiles(receipt.card)) { ensureDir(dirname(file)); appendFileSync(file, `${JSON.stringify(receipt)}\n`); }
}
function verify(card) {
  const [visible, kept] = receiptFiles(card).map((file) => existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : []);
  const strange = visible.filter((line) => !kept.includes(line)).length, missing = kept.filter((line) => !visible.includes(line)).length;
  console.log(`${card}: ${visible.length} receipts, ${strange} not written by the gate, ${missing} removed`);
  return strange || missing ? 1 : 0;
}

// A walk over the text, not one regular expression: answers can be many megabytes, cut, or not JSON at all.
// Each function gives the position after what starts at `from`; the end of the text when it is cut.
function stringEnd(text, from) {
  let i = from + 1;
  while (i < text.length && text[i] !== '"' && text[i] !== '\n') i += text[i] === '\\' ? 2 : 1;
  return Math.min(i + 1, text.length);
}
function spaceEnd(text, from) {
  let i = from;
  while (i < text.length && ' \t\r\n'.includes(text[i])) i += 1;
  return i;
}
function valueEnd(text, from) {
  let depth = 0, i = from;
  do {
    if (text[i] === '"') { i = stringEnd(text, i); continue; }
    if ('{['.includes(text[i])) depth += 1;
    else if ('}]'.includes(text[i])) depth -= 1;
    else if (!depth) while (i + 1 < text.length && !' \t\r\n,}]'.includes(text[i + 1])) i += 1;
    i += 1;
  } while (depth > 0 && i < text.length);
  return i;
}
// The answer as it came, without the values of secret names: strings, numbers, lists and objects. true, false and null stay.
function printable(text) {
  let out = '', done = 0, next = 0;
  for (let at_ = text.indexOf('"'); at_ !== -1; at_ = text.indexOf('"', next)) {
    const end = stringEnd(text, at_), colon = spaceEnd(text, end);
    next = end;
    if (text[colon] !== ':') continue;
    const start = spaceEnd(text, colon + 1);
    next = start;
    if (start >= text.length || !isSecret(text.slice(at_ + 1, end - 1))) continue;
    next = valueEnd(text, start);
    if (!/^(true|false|null)$/.test(text.slice(start, Math.min(next, start + 6)))) { out += `${text.slice(done, start)}"<redacted>"`; done = next; }
  }
  out += text.slice(done);
  try { JSON.parse(text); return out; } catch { /* not JSON: a stray quote may have shifted the walk, so look once more, plainly */ }
  return out.replace(/("[^"\\\n]*(?:token|secret|password|authorization|api_?key)[^"\\\n]*"\s*:\s*)"[^"\\]*(?:\\.[^"\\]*)*"/gi, '$1"<redacted>"');
}
// Headers: a secret name hides the value; in an address (a redirect) the secret query fields are hidden.
const printableHeader = (name, value) => isSecret(name) ? '<redacted>'
  : value.replace(/([?&#;]([^=&#;?\s]+)=)[^&#;\s"'>]+/g, (all, start, field) => isSecret(field) || /^(code|state)$/i.test(field) ? `${start}<redacted>` : all);

// The signing module. Its own error text is not shown when it could quote a key file.
async function loadSigner(config) {
  if (!config.api.signer) return null;
  const failed = (error) => new Refusal(2, `${config.api.signer}: ${error instanceof SyntaxError ? 'a file it reads, or the module itself, is not valid' : error.message.split('\n')[0]}`);
  let sign;
  try { ({ sign } = await import(pathToFileURL(at(config.api.signer)).href)); } catch (error) { throw failed(error); }
  if (typeof sign !== 'function') throw new Refusal(2, `${config.api.signer} does not export sign()`);
  return async (request) => { try { return await sign(request); } catch (error) { throw failed(error); } };
}

await main('gate', async (argv) => {
  const config = loadConfig();
  const { flags, rest } = parseArgs(argv, OPTIONS, 49);
  if (flags['--actors']) { for (const name of actorNames()) { const { actorId, role } = readActor(name); console.log(`${name}\t${actorId}${role ? `\t${role}` : ''}`); } return 0; }
  const { problems } = checkConfig(config);
  if (problems.length) throw new Refusal(2, `qe.config.json: ${problems[0]}`);
  const card = flags['--verify'] ?? flags['--card'];
  if (!cardOk(card, config)) throw new Refusal(47, `--card must look like ${(cardPrefixes(config)[0] ? cardPrefixes(config) : ['APP']).map((prefix) => `${prefix}-123`).join(', ')} or EX-1`);
  if (flags['--verify']) return verify(card);
  const caseId = flags['--case-id'];
  if (!/^[A-Za-z0-9-]{1,40}$/.test(caseId ?? '')) throw new Refusal(47, '--case-id is missing: a case id, setup or cleanup');
  if (rest.length !== 1) throw new Refusal(40, 'give exactly one URL');
  const seconds = Number(flags['--max-time'] ?? 60);
  if (!(seconds >= 1 && seconds <= 300)) throw new Refusal(40, '--max-time is 1 to 300 seconds');

  const where = target(rest[0], config);
  const hasBody = ['--data', '--data-file', '--form'].some((flag) => flag in flags);
  const method = (flags['-X'] ?? (hasBody ? 'POST' : 'GET')).toUpperCase();
  if (!METHODS.includes(method)) throw new Refusal(40, `method ${method}`);
  if ([...where.url.searchParams.keys()].some((key) => /^_?method$|method-override$|^x-(http-)?method$/i.test(key))) throw new Refusal(40, 'a method override in the query');
  const actor = identity(flags['--as'], where, flags['--probe']);
  const { payload, text, type } = body(flags, method);
  protect(method, where.url, text, flags['-H'] ?? [], config);
  const headers = headersFor(flags, actor, config, method, type);
  let output = flags['-o'] && inside(flags['-o'], 'work');
  if (output && /^requests\.jsonl[. ]*(:.*)?$/i.test(basename(output))) throw new Refusal(49, 'a receipt file is not an output file');
  if (output && existsSync(output) && statSync(output).isDirectory()) throw new Refusal(49, `${flags['-o']} is a folder, not a file`);
  const signer = where.host.kind === 'api' ? await loadSigner(config) : null;
  const addSignature = async () => {
    if (!signer) return;
    const form = payload instanceof FormData;
    for (const [name, value] of Object.entries(await signer({ method, url: where.url, headers, body: typeof payload === 'string' ? payload : '', form, actor, root }))) headers.set(name, value);
  };
  if (flags['--dry-run']) { await addSignature(); console.log(`ALLOWED ${method} ${where.url.origin}${where.url.pathname} as ${actor.name}; nothing was sent`); return 0; }
  if (output) {
    // Everything that can go wrong with the file goes wrong before the request is sent.
    try { ensureDir(dirname(output)); } catch { throw new Refusal(49, `the folder of ${flags['-o']} cannot be created`); }
    output = inside(flags['-o'], 'work');
    if (existsSync(output)) try { closeSync(openSync(output, 'r+')); } catch { throw new Refusal(49, `${flags['-o']} exists and cannot be written`); }
  }

  await turn(config);
  await addSignature(); // after the wait, so that its timestamp is fresh
  const receipt = {
    id: randomUUID(), card, case: caseId, time: new Date().toISOString(), method, host: where.url.host, path: where.url.pathname,
    query: [...new Set(where.url.searchParams.keys())], actor: actor.name, actorId: actor.actorId, ...(flags['--lang'] && { lang: flags['--lang'] }),
    ...(flags['--probe'] && { probe: flags['--probe'] }), ...(text && { bodySha256: createHash('sha256').update(text).digest('hex') }),
  };
  let answer;
  try {
    const response = await fetch(where.url, { method, headers, body: payload, redirect: 'manual', signal: AbortSignal.timeout(seconds * 1000) });
    receipt.status = response.status;
    answer = { response, bytes: Buffer.from(await response.arrayBuffer()) };
  } catch (error) {
    receipt.outcome = 'unknown';
    saveReceipt(receipt);
    console.error(`gate: the outcome of this ${method} is unknown (${error.cause?.code ?? error.name}). Read the state back before you send anything again. receipt ${receipt.id}`);
    return 5;
  }
  saveReceipt(receipt);
  if (answer.response.status === 429) await coolDown(config);
  console.error(`HTTP ${answer.response.status}  receipt ${receipt.id}`);
  if (flags['-i']) for (const [name, value] of answer.response.headers) console.log(`${name}: ${printableHeader(name, value)}`);
  let saved = false;
  if (output) try { writeFileSync(output, answer.bytes); saved = true; console.error(`saved ${relative(root, output)}`); } catch (error) { console.error(`gate: the request WAS sent, but its answer could not be saved (${error.code}); it is printed here instead`); }
  if (!saved) process.stdout.write(printable(answer.bytes.toString('utf8')));
  return 0;
});
