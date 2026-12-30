// Reads the claim lines and the live lines, and judges them.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { at } from './config.mjs';

const lines = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : '').split('\n').filter(Boolean).map((line, index) => {
  try { return JSON.parse(line); } catch { throw new Error(`${file}:${index + 1} is not valid JSON; the file is written by the tools only`); }
});

export function openClaims(now = Date.now()) {
  const open = new Map();
  for (const { event, time, ...line } of lines(at('state', 'claims.jsonl'))) {
    const key = JSON.stringify([line.card, line.type, line.id]);
    if (event === 'release') open.delete(key);
    else if (event === 'renew' && open.has(key)) Object.assign(open.get(key), { until: Date.parse(time) + line.ttl * 60_000 });
    else if (event === 'claim') {
      // Claiming the same record again never weakens what the card still holds. An expired claim is not held any more.
      const before = open.get(key), held = before && before.until >= Date.parse(time) ? before : undefined, rank = ['read', 'write', 'wide'];
      const mode = held && rank.indexOf(held.mode) > rank.indexOf(line.mode) ? held.mode : line.mode;
      open.set(key, { ...line, mode, since: held?.since ?? time, until: Date.parse(time) + line.ttl * 60_000 });
    }
  }
  return [...open.values()].map((claim) => ({ ...claim, expired: claim.until < now }));
}

// 'refused', 'watch' (one writes what the other reads) or null.
export function clash(a, b) {
  if (a.type !== b.type) return null;
  const wide = a.mode === 'wide' || b.mode === 'wide', same = !a.id || !b.id || a.id === b.id;
  if (!wide && !same) return null;
  if (a.mode === 'read' && b.mode === 'read') return null;
  return a.mode === 'read' || b.mode === 'read' ? 'watch' : 'refused';
}

// The latest session of every card: { card, surface, title, last, verdict, running, done, failed }
export function sessions() {
  const dir = at('state', 'live');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((file) => file.endsWith('.jsonl')).map((file) => {
    const all = lines(at('state', 'live', file)), start = all.findLastIndex((line) => line.event === 'start');
    const session = all.slice(Math.max(start, 0)), cases = new Map(session.filter((l) => l.event === 'tc').map((l) => [l.case, l.state]));
    const count = (state) => [...cases.values()].filter((value) => value === state).length;
    return { card: file.slice(0, -6), surface: session[0]?.surface, title: session[0]?.title, last: session.at(-1)?.time, verdict: session.findLast((l) => l.event === 'end')?.verdict, running: [...cases].find(([, state]) => state === 'running')?.[0], done: count('done'), failed: count('failed') };
  });
}

export function board(now = Date.now()) {
  const claims = openClaims(now), events = [];
  const name = (claim) => `${claim.card} (${claim.mode} ${claim.type}${claim.id ? ` ${claim.id}` : ''})`;
  claims.forEach((a, index) => {
    if (a.expired) { events.push(`EXPIRED ${name(a)}: renew or release it`); return; }
    for (const b of claims.slice(index + 1)) {
      const result = b.expired || a.card === b.card ? null : clash(a, b);
      if (result) events.push(`${result === 'refused' ? 'OVERLAP' : 'WATCH'} ${name(a)} and ${name(b)}`);
    }
  });
  for (const session of sessions()) {
    if (session.verdict && claims.some((claim) => claim.card === session.card)) events.push(`ENDED-WITH-CLAIMS ${session.card}: clean up and release`);
    if (!session.verdict && now - Date.parse(session.last) > 20 * 60_000) events.push(`SILENT ${session.card}: no live line for 20 minutes`);
  }
  return events;
}
