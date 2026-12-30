#!/usr/bin/env node
// Refuses to let secrets or local files into git. It names the file and the key, never the value.
// It is a net, not a proof: it knows the values in secrets/ and common token shapes, nothing else.
//   node tools/leak.mjs --staged   what is about to be committed (the pre-commit hook)
//   node tools/leak.mjs --all      every file git would track
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { main, parseArgs, Refusal, root } from './lib/config.mjs';

const git = (...args) => execFileSync('git', ['-C', root, ...args], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
const names = (...args) => git(...args).toString('utf8').split('\0').filter(Boolean);
const LOCAL = new RegExp([
  /^(work|results|briefs|designs|state|screenshots)\/(?!\.gitkeep$)/, /(^|\/)(secrets|\.auth|\.playwright-mcp|node_modules)\//,
  /(^|\/)[^/]*\.env(\.(?!example$)[^/]*)?$/, /(^|\/)(\.envrc|\.netrc|id_(rsa|dsa|ecdsa|ed25519)|google-services\.json|GoogleService-Info\.plist|storage-?state\.json)$/,
  /\.(apks?|aab|ipa|keystore|jks|p8|p12|pfx|pem|key|mobileprovision|har)$/,
].map((part) => part.source).join('|'), 'i');
const SHAPES = [
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY( BLOCK)?-----/], ['a GitHub token', /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/],
  ['a GitLab token', /\bglpat-[A-Za-z0-9_-]{20,}/], ['an AWS key', /\b(AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['an AWS secret key', /aws_?secret_?(access_?)?key["'`\s:=]+[A-Za-z0-9/+]{40}(?![A-Za-z0-9/+])/i],
  ['a Slack token', /\b(xox[abeprs]|xapp)-[A-Za-z0-9-]{10,}/], ['a Slack webhook', /hooks\.slack\.com\/(services|workflows|triggers)\/(?!T0+\/)[A-Za-z0-9_/]{20,}/],
  ['an API key', /\bsk-[A-Za-z0-9_-]{24,}/], ['a payment key', /\b(sk|rk)_(live|test)_[A-Za-z0-9]{16,}/], ['a ClickUp token', /\bpk_\d+_[A-Z0-9]{20,}\b/],
  ['a Google key', /\bAIza[A-Za-z0-9_-]{35}|\bGOCSPX-[A-Za-z0-9_-]{20,}|\bya29\.[A-Za-z0-9_-]{20,}/], ['an Atlassian token', /\bAT(ATT|CTT)3[A-Za-z0-9_=-]{20,}/],
  ['an Azure DevOps token', /\b[A-Za-z0-9]{76}AZDO[A-Za-z0-9]{4}\b|\b(azure|azdo|devops|ado|pat)\b[^\n]{0,40}\b[a-z2-7]{52}\b/i], ['a Linear key', /\blin_(api|oauth)_[A-Za-z0-9]{20,}/],
  ['an npm token', /\bnpm_[A-Za-z0-9]{36}\b|_authToken\s*=\s*(?![$<])[^\s]{8,}/], ['a signed token (JWT)', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['a Bearer token', /\bBearer\s+(?=\S*\d)[A-Za-z0-9._~+/=-]{30,}/], ['a session cookie', /\b(set-)?cookie["'`]?\s*:\s*["'`]?[^\s=;]+=[^\s;"'`<>${}()]{16,}/i],
  // Placeholders (<password>, ${pass}, $TOKEN, user:pass) are not passwords.
  ['a password in an address', /\bhttps?:\/\/[^\s/:@"'`<>${}*]+:(?!(pass|password|pwd|secret|token|x+)@)[^\s/@"'`<>${}*]+@/i],
  ['a written password', { test: writtenPassword }],
];
// A value with a letter and a digit after "password". The NAME of a value (CUSTOMER_2_PASSWORD) is what the rules ask people to write,
// and without quotes a variable or an expression (customerPassword2, user1.password) is code.
function writtenPassword(text) {
  for (const [, , quoted, bare] of text.matchAll(/(password|passwd|pwd|client_secret)["'`]?\s*[:=]\s*(?:["'`]([^\s"'`<>{}]{8,})["'`]|(?![A-Za-z_$][\w$]*[.([])([^\s"'`<>${}()[\]|,;]{8,}))/gi)) {
    const value = quoted ?? bare;
    if (!/\d/.test(value) || !/[A-Za-z]/.test(value) || /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(value)) continue;
    if (bare && /^[A-Za-z_]\w*$/.test(bare) && /pass|pwd|secret/i.test(bare)) continue;
    return true;
  }
  return false;
}
// Keys that describe an account and are not private; their values are ordinary words and numbers.
const PLAIN = /^(name|role|language|state|note|actorId|country.*|.*_LANGUAGE|domain|origin|path|sameSite|expires)$/i;
const PRIVATE = /pass|pwd|secret|token|key|otp|code|pin|mail|phone|user|login|cookie|auth/i;

const decode = (bytes) => (bytes[0] === 0xff && bytes[1] === 0xfe ? bytes.toString('utf16le') : bytes.toString('utf8')).replace(/^\uFEFF/, '');
// What a file says, also when it is UTF-16 (Windows PowerShell writes that with ">").
const readable = (bytes) => bytes.includes(0) ? `${bytes.toString('utf8')}\n${bytes.toString('latin1').replaceAll('\0', '')}` : bytes.toString('utf8');

// Every value of a JSON value, with the key it stands under.
function* leaves(value, key = '') {
  if (value && typeof value === 'object') for (const [name, child] of Object.entries(value)) yield* leaves(child, Array.isArray(value) ? key : name);
  else if (['string', 'number'].includes(typeof value)) yield [key, String(value)];
}

function secretValues() {
  // A linked worktree may have no secrets, or an empty folder; the real ones live in the main checkout. Both are read.
  const checkout = dirname(resolve(root, git('rev-parse', '--git-common-dir').toString().trim()));
  const folders = [...new Set([join(root, 'secrets'), join(checkout, 'secrets')])].filter((folder) => existsSync(folder));
  const sample = join(root, 'templates', 'actor.example.json'), samples = new Set(existsSync(sample) ? [...leaves(JSON.parse(readFileSync(sample, 'utf8')))].map(([, value]) => value) : []);
  const found = [], unchecked = [];
  for (const folder of folders) for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || /^(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(entry.name)) continue;
    const file = join(entry.parentPath ?? entry.path, entry.name), label = `secrets/${file.slice(folder.length + 1).replaceAll('\\', '/')}`;
    const add = (key, value) => {
      if (!value || PLAIN.test(key) || samples.has(value)) return;
      if (value.length < 4) { if (PRIVATE.test(key)) unchecked.push(`${key} in ${label} is too short`); } else found.push([`${key} in ${label}`, pattern(key, value)]);
    };
    const bytes = readFileSync(file), text = decode(bytes);
    if (/\.json$/i.test(entry.name)) {
      let json;
      try { json = JSON.parse(text); } catch { throw new Refusal(1, `${label} is not valid JSON, so its values cannot be checked`); }
      for (const [key, value] of leaves(json)) add(key, value);
      continue;
    }
    if (text.includes('\0') || bytes.length > 65_536) { unchecked.push(`${label} is not a small text file`); continue; }
    const env = /(^|\.)env(\.|$)/i.test(entry.name);
    for (const line of text.split(/\r?\n/)) {
      const match = (env ? /^\s*(?:export\s+)?([A-Za-z_][\w.-]*)\s*=\s*(.*?)\s*$/ : /^[\s-]*["']?([A-Za-z_][\w.-]*)["']?\s*[:=]\s*(.*?)[\s,]*$/).exec(line);
      if (match) {
        const quoted = /^(["'])(.*?)\1/.exec(match[2]);
        for (const value of new Set(quoted ? [quoted[2]] : [match[2], match[2].replace(/\s+#.*$/, '')])) if (env || PRIVATE.test(match[1]) || /^\S{12,}$/.test(value)) add(match[1], value);
      } else if (!env) for (const word of line.trim().split(/[\s"'`,;]+/)) {
        // In free text a value is a line of its own, or a long word with a letter and a digit.
        if (/\d/.test(word) && /[A-Za-z]/.test(word) && !word.includes('://') && (word.length >= 16 || (word === line.trim() && word.length >= 6))) add('a value', word);
      }
    }
    if (!env) unchecked.push(`${label} is free text: only what looks like a value in it is known`);
  }
  return { found, unchecked };
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function pattern(key, value) {
  if (/^\S+@\S+\.\S+$/.test(value)) return new RegExp(escape(value).replace('@', '(@|%40)'), 'i');
  // A phone number is the same number with spaces, dashes or brackets in it.
  if (/^\+?\d{8,15}$/.test(value)) return new RegExp(`(?<!\\d)${value.replace('+', '').split('').join('[ ().-]{0,2}')}(?!\\d)`);
  const spellings = [...new Set([value, encodeURIComponent(value), JSON.stringify(value).slice(1, -1)])].map(escape).join('|');
  if (value.length >= 12) return new RegExp(spellings);
  // A short plain word is normal text; it counts only where a credential is written, and a password also alone in a table cell. A short code counts as a whole word.
  if (/^[A-Za-z]+$/.test(value)) {
    const cell = /pass|pwd|secret|token|pin|otp/i.test(key) ? `|\\|\\s*\`?${value}\`?\\s*\\|` : '';
    return new RegExp(`(pass(word|wd)?|pwd|secret|token)["'\`]?\\s*([:=|]|is)\\s*["'\`]?${value}(?![A-Za-z0-9_])${cell}`, 'i');
  }
  return new RegExp(`(?<![A-Za-z0-9_])(${spellings})(?![A-Za-z0-9_])`);
}

await main('leak', async (argv) => {
  const { flags } = parseArgs(argv, { switches: ['--staged', '--all'] });
  if (!flags['--staged'] === !flags['--all']) throw new Refusal(2, 'choose --staged or --all');
  const files = flags['--staged'] ? names('diff', '--cached', '--name-only', '--no-renames', '--diff-filter=d', '-z') : names('ls-files', '-z', '--cached', '--others', '--exclude-standard');
  const { found, unchecked } = secretValues();
  const checks = [...SHAPES, ...found.map(([label, test]) => [`the value of ${label}`, test])];
  let refused = 0;
  const refuse = (message) => { refused += 1; console.error(`refused: ${message}`); };
  for (const file of new Set(files)) {
    if (LOCAL.test(file)) { refuse(`${file} is local only`); continue; }
    if (!flags['--staged'] && !existsSync(join(root, file))) continue;
    const text = readable(flags['--staged'] ? git('show', `:${file}`) : readFileSync(join(root, file)));
    for (const [label, test] of checks) if (test.test(text)) refuse(`${file} holds ${label}`);
  }
  for (const item of unchecked) console.error(`not checked: ${item}`);
  if (refused) { console.error('Unstage the file (git restore --staged <file>) or remove the value.'); return 1; }
  console.log(`leak check: ${files.length} files, nothing found`);
  return 0;
});
