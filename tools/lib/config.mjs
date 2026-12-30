// Where the repo is, and what qe.config.json says. Every tool starts here.
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = process.env.QE_ROOT ? resolve(process.env.QE_ROOT) : resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const at = (...parts) => join(root, ...parts);

export class Refusal extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const DEFAULTS = {
  project: { name: '', cardPrefix: '', lead: 'QA lead' },
  replyLanguage: 'English', explainIn: 'en', languages: ['en'], mainLanguage: 'en', rtlLanguages: [], criticalFlows: [],
  environment: { name: 'Staging', hosts: [], productionHosts: [] },
  api: { contract: '', tokenHeader: 'Authorization', tokenPrefix: 'Bearer ', languageHeader: 'Accept-Language', idempotencyHeader: '', headers: {}, signer: '' },
  pacing: { gapMs: 350, cooldownSeconds: 90, lockWaitSeconds: 74 },
  protectedRecords: [], claims: { types: ['account', 'record', 'browser-identity', 'android-device', 'ios-device'], sameAs: {} },
  tracker: { name: '', readyStatus: 'Ready for QA', lists: [], bugAs: 'comment', bugType: 'Bug' },
  mobile: { androidAppId: '', iosAppId: '', profiles: [] },
};

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const merge = (base, extra) => {
  const out = { ...base };
  for (const [key, value] of Object.entries(extra)) out[key] = isObject(base[key]) && isObject(value) ? merge(base[key], value) : value;
  return out;
};

export function loadConfig() {
  const file = at('qe.config.json');
  if (!existsSync(file)) throw new Refusal(2, 'qe.config.json is missing');
  let raw;
  try { raw = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch (error) { throw new Refusal(2, `qe.config.json is not valid JSON: ${error.message}`); }
  return merge(DEFAULTS, raw);
}

const HOST = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/;
export const isLocal = (host) => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);

// One prefix, or a list when the tracker has several projects; the first is used for ids that have none.
export const cardPrefixes = (config) => [config.project.cardPrefix].flat().filter(Boolean);
const BUG_AS = ['comment', 'linked', 'subtask'];

// What stops the harness from working (problems) and what is only not filled in yet (todo).
export function checkConfig(config) {
  const problems = [], todo = [];
  const list = (value, name) => { if (Array.isArray(value)) return value; problems.push(`${name} must be a list`); return []; };
  if (!config.project.name) todo.push('project.name');
  if (!cardPrefixes(config).length) todo.push('project.cardPrefix');
  for (const prefix of cardPrefixes(config)) {
    if (!PREFIX.test(prefix)) problems.push(`project.cardPrefix "${prefix}" must be capital letters, digits and _, such as APP`);
    if (prefix === 'EX') problems.push('project.cardPrefix "EX" is kept for the explore runs');
  }
  const languages = list(config.languages, 'languages');
  if (!languages.includes(config.mainLanguage)) problems.push('mainLanguage must be one of languages');
  if (!list(config.criticalFlows, 'criticalFlows').length) todo.push('criticalFlows');
  const production = list(config.environment.productionHosts, 'environment.productionHosts');
  const hosts = list(config.environment.hosts, 'environment.hosts');
  if (!hosts.length) todo.push('environment.hosts');
  if (!production.length) todo.push('environment.productionHosts');
  for (const name of production) if (typeof name !== 'string' || !HOST.test(name)) problems.push(`environment.productionHosts: "${name}" must be one exact lower-case host, no https:// and no *`);
  for (const name of [...production, ...hosts.map((entry) => entry.host)]) if (String(name).endsWith(':443')) problems.push(`"${name}": leave out :443, it is what https means already`);
  for (const entry of hosts) {
    if (!HOST.test(entry.host ?? '')) problems.push(`environment.hosts: "${entry.host}" must be one exact lower-case host, no https:// and no *`);
    if (!['api', 'web'].includes(entry.kind)) problems.push(`environment.hosts: ${entry.host} needs kind "api" or "web"`);
    if (production.includes(entry.host) || production.includes(String(entry.host).replace(/:\d+$/, ''))) problems.push(`${entry.host} is listed as a test host and as a production host`);
    for (const key of ['paths', 'adminPaths']) for (const path of list(entry[key] ?? [], `${entry.host} ${key}`)) if (!/^\/.*\/$/.test(path)) problems.push(`${entry.host}: ${key} "${path}" must start and end with /`);
  }
  for (const entry of list(config.protectedRecords, 'protectedRecords')) if (!entry.type || !Array.isArray(entry.ids)) problems.push('each protectedRecords entry needs a type and a list of ids');
  if (!list(config.claims.types, 'claims.types').length) problems.push('claims.types is empty');
  if (config.api.signer && !existsSync(at(config.api.signer))) problems.push(`api.signer: ${config.api.signer} does not exist`);
  if (config.api.contract && !existsSync(at(config.api.contract))) todo.push(`api.contract (${config.api.contract} does not exist)`);
  if (!config.tracker.name) todo.push('tracker.name');
  const ready = [config.tracker.readyStatus].flat();
  if ([null, ''].includes(config.tracker.readyStatus)) todo.push('tracker.readyStatus');
  else if (!ready.length || ready.some((status) => typeof status !== 'string' || !status.trim())) problems.push('tracker.readyStatus must be a status name or a list of them');
  if (!BUG_AS.includes(config.tracker.bugAs)) problems.push(`tracker.bugAs must be one of: ${BUG_AS.join(', ')}`);
  return { problems, todo };
}

const PREFIX = /^[A-Z][A-Z0-9_]{0,19}$/, OWN = ['EX', 'REG'];
export const CARD = /^[A-Z][A-Z0-9_]{0,19}-[A-Za-z0-9]{1,20}$/;
export const cardOk = (card, config) => CARD.test(card ?? '') && [...cardPrefixes(config), ...OWN].includes(card.split('-')[0]);

const ACTOR = /^[a-z0-9][a-z0-9-]{0,39}$/;
export function readActor(name) {
  if (!ACTOR.test(name)) throw new Refusal(48, `"${name}" is not an actor name (lower-case letters, digits and dashes)`);
  const file = at('secrets', 'actors', `${name}.json`);
  if (!existsSync(file)) throw new Refusal(48, `actor "${name}" is not prepared: secrets/actors/${name}.json is missing`);
  let actor;
  try { actor = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch { throw new Refusal(48, `secrets/actors/${name}.json is not valid JSON`); }
  if (!actor.actorId) throw new Refusal(48, `secrets/actors/${name}.json has no actorId`);
  return { ...actor, name, actorId: String(actor.actorId), ...(actor.role && { role: String(actor.role).trim().toLowerCase() }) };
}
export const actorNames = () => existsSync(at('secrets', 'actors')) ? readdirSync(at('secrets', 'actors')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort() : [];

export const ensureDir = (dir) => { mkdirSync(dir, { recursive: true }); return dir; };

// --flag value pairs. Flags named in `switches` take no value; those in `many` may repeat.
export function parseArgs(argv, { values = [], switches = [], many = [] }, unknownCode = 2) {
  const flags = {}, rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('-') || arg === '-') { rest.push(arg); continue; }
    if (switches.includes(arg)) { flags[arg] = true; continue; }
    if (!values.includes(arg) && !many.includes(arg)) throw new Refusal(unknownCode, `unknown option ${arg}`);
    const value = argv[i += 1];
    if (value === undefined) throw new Refusal(unknownCode, `${arg} needs a value`);
    if (many.includes(arg)) (flags[arg] ??= []).push(value);
    else if (arg in flags) throw new Refusal(unknownCode, `${arg} was given twice`);
    else flags[arg] = value;
  }
  return { flags, rest };
}

export async function main(name, run) {
  try { process.exitCode = (await run(process.argv.slice(2))) ?? 0; } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    console.error(`${name}: REFUSED — ${error.message}`);
    process.exitCode = error.code;
  }
}
