#!/usr/bin/env node
// Finds traps earlier cards hit, in knowledge/LESSONS.md. Read-only.
import { readFileSync } from 'node:fs';
import { at, main, parseArgs, Refusal } from './lib/config.mjs';

const words = (text) => text.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu) ?? [];

await main('lessons', async (argv) => {
  const { flags, rest: [command, ...query] } = parseArgs(argv, { values: ['--limit'], switches: ['--all'] });
  const wanted = [...new Set(words(query.join(' ')))];
  if (command !== 'search' || !wanted.length) throw new Refusal(2, 'node tools/lessons.mjs search "<words or a route>" [--limit 10] [--all]');
  const limit = Number(flags['--limit'] ?? 10);
  if (!(Number.isInteger(limit) && limit >= 1)) throw new Refusal(2, '--limit is a whole number, 1 or more');
  const text = readFileSync(at('knowledge', 'LESSONS.md'), 'utf8').replaceAll('\r\n', '\n').replace(/<!--[\s\S]*?-->/g, '');
  const lessons = text.split(/^(?=## )/m).filter((part) => part.startsWith('## ')).filter((part) => flags['--all'] || !/^Status: *superseded/im.test(part));
  const found = lessons.map((lesson) => {
    const all = words(lesson);
    return { lesson, score: wanted.filter((word) => all.some((other) => other === word || (word.length > 3 && other.startsWith(word)))).length };
  }).filter(({ score }) => score).sort((a, b) => b.score - a.score).slice(0, limit);
  console.log(found.length ? found.map(({ lesson }) => lesson.trim()).join('\n\n') : 'no lesson found; try other words');
  return 0;
});
