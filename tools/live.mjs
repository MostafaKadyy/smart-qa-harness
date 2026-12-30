#!/usr/bin/env node
// A card session reports as it works. How to use it: qa/shared/backend.md#live-lines
import { appendFileSync } from 'node:fs';
import { at, cardOk, ensureDir, loadConfig, main, parseArgs, Refusal } from './lib/config.mjs';
import { openClaims, sessions } from './lib/state.mjs';

const SURFACES = ['api', 'web', 'android', 'ios'];
const VERDICTS = ['PASS', 'PARTIAL', 'FAIL', 'BLOCKED', 'NEEDS-DEV', 'NEEDS-TESTER', 'UNCLEAR', 'NON-TESTABLE'];
const USAGE = `node tools/live.mjs <CARD> start <model-id> "<card title>" --surface ${SURFACES.join('|')}
node tools/live.mjs <CARD> tc <TC-ID> running "<case title>"
node tools/live.mjs <CARD> tc <TC-ID> done|failed
node tools/live.mjs <CARD> end ${VERDICTS.join('|')}
node tools/live.mjs board`;

await main('live', async (argv) => {
  const { flags, rest: [card, event, ...rest] } = parseArgs(argv, { values: ['--surface'] });
  if (card === 'board') {
    const all = sessions();
    for (const s of all) console.log(`${s.card}\t${s.surface ?? '?'}\t${s.verdict ?? (s.running ? `running ${s.running}` : 'open')}\t${s.done} done, ${s.failed} failed\t${s.title ?? ''}`);
    if (!all.length) console.log('no sessions yet');
    return 0;
  }
  if (!cardOk(card, loadConfig())) throw new Refusal(2, `"${card ?? ''}" is not a card id\n${USAGE}`);
  let line;
  if (event === 'start' && rest.length === 2 && SURFACES.includes(flags['--surface'])) line = { model: rest[0], title: rest[1], surface: flags['--surface'] };
  else if (event === 'tc' && /^[A-Za-z0-9-]{1,40}$/.test(rest[0] ?? '') && ['running', 'done', 'failed'].includes(rest[1])) line = { case: rest[0], state: rest[1], ...(rest[2] && { title: rest[2] }) };
  else if (event === 'end' && VERDICTS.includes(rest.join('-').toUpperCase())) line = { verdict: rest.join('-').toUpperCase() };
  else throw new Refusal(2, `\n${USAGE}`);
  ensureDir(at('state', 'live'));
  appendFileSync(at('state', 'live', `${card}.jsonl`), `${JSON.stringify({ time: new Date().toISOString(), event, ...line })}\n`);
  if (event === 'end' && openClaims().some((claim) => claim.card === card)) { console.error(`WARNING: ${card} still holds claims. Clean up, then: node tools/claims.mjs release ${card} --all`); return 4; }
  return 0;
});
