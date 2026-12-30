#!/usr/bin/env node
// Who is touching what on the shared test environment. How to use it: qa/shared/backend.md#claims
import { appendFileSync } from 'node:fs';
import { at, cardOk, ensureDir, loadConfig, main, parseArgs, readActor, Refusal } from './lib/config.mjs';
import { board, clash, openClaims } from './lib/state.mjs';
import { sleep, withLock } from './lib/lock.mjs';

const MODES = ['read', 'write', 'wide'];
const USAGE = `node tools/claims.mjs claim <CARD> --type <type> [--id <id>] --mode read|write|wide [--ttl 60] [--note "…"]
node tools/claims.mjs release <CARD> --type <type> [--id <id>] | --all [--note "…"]
node tools/claims.mjs renew <CARD> [--ttl 60]
node tools/claims.mjs check <CARD>       exit 4 = it still holds claims
node tools/claims.mjs open
node tools/claims.mjs watch [--interval 30]
node tools/claims.mjs sweep --older-than <hours> [--apply]`;
const show = (claim) => `${claim.card} ${claim.mode} ${claim.type}${claim.id ? ` ${claim.id}` : ' (every record)'}`;

function resource(type, id, config) {
  const { types, sameAs } = config.claims;
  if (!types.includes(type) && !Object.hasOwn(sameAs, type)) throw new Refusal(2, `--type must be one of ${[...types, ...Object.keys(sameAs)].join(', ')} (claims.types in qe.config.json)`);
  const real = Object.hasOwn(sameAs, type) ? sameAs[type] : type;
  if (real !== 'account' || !id) return { type: real, id: id ?? '' };
  try {
    const { actorId } = readActor(id);
    console.log(`NOTE: ${id} is account ${actorId}`);
    return { type: real, id: actorId };
  } catch { return { type: real, id }; }
}

await main('claims', async (argv) => {
  const config = loadConfig();
  const { flags, rest: [command, card, ...extra] } = parseArgs(argv, { values: ['--type', '--id', '--mode', '--ttl', '--note', '--interval', '--older-than'], switches: ['--all', '--apply'] });
  if (extra.length) throw new Refusal(2, USAGE);
  const file = at('state', 'claims.jsonl');
  const add = (line) => { ensureDir(at('state')); appendFileSync(file, `${JSON.stringify({ time: new Date().toISOString(), ...line })}\n`); };
  const locked = (work) => withLock('claims', 20_000, 44, async () => work());
  const ttl = Number(flags['--ttl'] ?? 60);
  if (!(ttl >= 1 && ttl <= 720)) throw new Refusal(2, '--ttl is 1 to 720 minutes');

  if (command === 'open') {
    const claims = openClaims();
    for (const claim of claims) console.log(`${show(claim)}  ${Math.round((Date.now() - Date.parse(claim.since)) / 60000)} min${claim.expired ? '  EXPIRED' : ''}${claim.note ? `  ${claim.note}` : ''}`);
    if (!claims.length) console.log('no open claims');
    return 0;
  }
  if (command === 'watch') {
    const interval = Number(flags['--interval'] ?? 0);
    if (interval && !(interval >= 1)) throw new Refusal(2, '--interval is at least 1 second');
    let before = new Set();
    for (;;) {
      const events = board();
      for (const event of events) if (!before.has(event)) console.log(interval ? `${new Date().toISOString()} ${event}` : event);
      if (!interval) { if (!events.length) console.log('nothing to report'); return 0; }
      before = new Set(events);
      await sleep(interval * 1000);
    }
  }
  if (command === 'sweep') {
    const hours = Number(flags['--older-than']);
    if (!(hours > 0)) throw new Refusal(2, 'sweep needs --older-than <hours>');
    return locked(() => {
      for (const claim of openClaims().filter((c) => c.expired && Date.now() - Date.parse(c.since) > hours * 3_600_000)) {
        if (flags['--apply']) add({ event: 'release', card: claim.card, type: claim.type, id: claim.id, note: 'swept' });
        console.log(`${flags['--apply'] ? 'released' : 'stale'}: ${show(claim)}`);
      }
      return 0;
    });
  }
  if (!['claim', 'release', 'renew', 'check'].includes(command)) throw new Refusal(2, `\n${USAGE}`);
  if (!cardOk(card, config)) throw new Refusal(2, `"${card}" is not a card id`);
  const mine = () => openClaims().filter((claim) => claim.card === card);

  if (command === 'check') {
    for (const claim of mine()) console.log(`${show(claim)}${claim.expired ? '  EXPIRED' : ''}`);
    if (!mine().length) console.log(`${card} holds nothing`);
    return mine().length ? 4 : 0;
  }
  if (command === 'claim') {
    if (!flags['--type'] || !MODES.includes(flags['--mode'])) throw new Refusal(2, `\n${USAGE}`);
    const wanted = { card, mode: flags['--mode'], ...resource(flags['--type'], flags['--id'], config) };
    return locked(() => {
      const others = openClaims().filter((claim) => claim.card !== card && !claim.expired).map((claim) => [claim, clash(wanted, claim)]);
      const blocker = others.find(([, result]) => result === 'refused');
      if (blocker) throw new Refusal(3, `${show(blocker[0])} is open. Do not touch it; claim again later`);
      for (const [claim, result] of others) if (result === 'watch') console.log(`WATCH: ${show(claim)} is open; do not assert exact numbers yet`);
      add({ event: 'claim', ...wanted, ttl, ...(flags['--note'] && { note: flags['--note'] }) });
      console.log(`claimed: ${show(wanted)} for ${ttl} min`);
      return 0;
    });
  }
  if (command === 'renew') return locked(() => {
    const held = mine();
    if (!held.length) throw new Refusal(2, `${card} holds nothing to renew`);
    for (const claim of held) for (const other of openClaims()) {
      if (other.card !== card && !other.expired && clash(claim, other) === 'refused') throw new Refusal(3, `${show(other)} was taken meanwhile. Stop, read the state back, then claim again`);
    }
    for (const { type, id } of held) add({ event: 'renew', card, type, id, ttl });
    console.log(`renewed ${held.length} for ${ttl} min`);
    return 0;
  });
  if (!flags['--all'] && !flags['--type']) throw new Refusal(2, `\n${USAGE}`);
  const wanted = flags['--all'] ? null : resource(flags['--type'], flags['--id'], config);
  return locked(() => {
    const held = mine().filter((claim) => !wanted || (claim.type === wanted.type && claim.id === wanted.id));
    if (!held.length) throw new Refusal(2, `${card} does not hold that`);
    for (const claim of held) { add({ event: 'release', card, type: claim.type, id: claim.id, ...(flags['--note'] && { note: flags['--note'] }) }); console.log(`released: ${show(claim)}`); }
    return 0;
  });
});
