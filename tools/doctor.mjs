#!/usr/bin/env node
// Offline check of this clone: the settings, the links between the pages, the local setup. It sends nothing.
//   node tools/doctor.mjs           everything
//   node tools/doctor.mjs --init    also create the local folders and turn the pre-commit hook on
import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { actorNames, at, checkConfig, ensureDir, loadConfig, main, parseArgs, readActor, root } from './lib/config.mjs';

const SKIP = new Set(['node_modules', '.git', 'secrets', 'work', 'results', 'briefs', 'designs', 'state']);
const pages = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  if (entry.isDirectory()) return dir === root && SKIP.has(entry.name) ? [] : pages(join(dir, entry.name));
  return entry.name.endsWith('.md') ? [join(dir, entry.name)] : [];
});
const withoutCode = (text) => text.replace(/^ *(`{3,})[^\n]*\n[\s\S]*?^ *\1 *$/gm, '');
const slug = (heading) => heading.trim().replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').toLowerCase().replace(/[^\p{L}\p{N}\p{M} _-]/gu, '').replaceAll(' ', '-');

export function brokenLinks() {
  const broken = [], text = new Map(), anchors = new Map();
  const read = (file) => { if (!text.has(file)) text.set(file, withoutCode(readFileSync(file, 'utf8').replaceAll('\r\n', '\n'))); return text.get(file); };
  const anchorsOf = (file) => {
    if (!anchors.has(file)) {
      const seen = new Map();
      anchors.set(file, new Set([...read(file).matchAll(/^#{1,6} +(.+?) *$/gm)].map(([, heading]) => { const s = slug(heading), n = seen.get(s) ?? 0; seen.set(s, n + 1); return n ? `${s}-${n}` : s; })));
    }
    return anchors.get(file);
  };
  for (const page of pages(root)) for (const [, link] of read(page).replace(/`[^`\n]*`/g, '').matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z]+:/i.test(link)) continue;
    const [path, anchor] = link.split('#'), target = path ? resolve(dirname(page), decodeURI(path)) : page;
    if (!existsSync(target)) broken.push(`${relative(root, page)} → ${link}`);
    else if (anchor && statSync(target).isFile() && !anchorsOf(target).has(decodeURI(anchor))) broken.push(`${relative(root, page)} → ${link} (no such heading)`);
  }
  // Paths written in `code` that name a page or a tool of this repo.
  for (const page of pages(root)) for (const [, path] of read(page).matchAll(/`(?:node )?((?:qa|tools|knowledge|fixtures|adapters)\/[\w./-]+\.(?:md|mjs|json))/g)) if (!existsSync(at(path))) broken.push(`${relative(root, page)} → ${path}`);
  return broken;
}

function init() {
  for (const dir of ['secrets/actors', 'work/screenshots', 'results', 'briefs', 'designs', 'state']) ensureDir(at(dir));
  if (!existsSync(at('secrets', 'browser.env'))) copyFileSync(at('templates', 'browser.env.example'), at('secrets', 'browser.env'));
  // In a folder of another repository the setting would switch off that repository's own hooks.
  if (insideOther()) return;
  try { execFileSync('git', ['-C', root, 'config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' }); } catch { console.log('note   not a git repository yet: run --init again after git init'); }
  if (process.platform !== 'win32' && existsSync(HOOK)) chmodSync(HOOK, 0o755);
}

const HOOK = at('.githooks', 'pre-commit');
const git = (...args) => { try { return execFileSync('git', ['-C', root, ...args], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const insideOther = () => git('rev-parse', '--show-prefix') !== '';

// Git skips a hook file it may not execute, and says so only in a hint.
function hookState() {
  if (insideOther()) return 'this folder is inside another git repository, so the leak check before each commit is off: give the harness its own repository';
  if (git('config', 'core.hooksPath') !== '.githooks') return 'the pre-commit hook is off: npm run setup';
  if (process.platform !== 'win32' && existsSync(HOOK) && !(statSync(HOOK).mode & 0o111)) return 'the pre-commit hook may not be executed: npm run setup';
  if (git('ls-files', '-s', '.githooks/pre-commit').startsWith('100644')) return 'git stores the pre-commit hook as not executable, so a clone on a Mac or Linux skips it: git update-index --chmod=+x .githooks/pre-commit, then commit';
  return '';
}

// Actors whose file still holds the sample text of the template.
function unfilled(actor) {
  const file = at('templates', 'actor.example.json');
  if (!existsSync(file)) return [];
  const sample = JSON.parse(readFileSync(file, 'utf8'));
  return ['token', 'password'].filter((key) => actor[key] && actor[key] === sample[key]);
}

await main('doctor', async (argv) => {
  const { flags } = parseArgs(argv, { switches: ['--init'] });
  if (flags['--init']) init();
  const config = loadConfig(), { problems, todo } = checkConfig(config);
  for (const page of brokenLinks()) problems.push(`broken link: ${page}`);
  for (const name of actorNames()) try {
    for (const key of unfilled(readActor(name))) problems.push(`secrets/actors/${name}.json still holds the sample text under "${key}"`);
  } catch (error) { problems.push(error.message); }
  const local = [], hook = hookState();
  if (hook) local.push(hook);
  if (!existsSync(at('node_modules', '@playwright', 'mcp'))) local.push('the browser and mobile tools are not installed: npm install');
  if (!actorNames().length) local.push('no actors yet: templates/actor.example.json shows the shape');
  for (const item of problems) console.log(`WRONG  ${item}`);
  for (const item of todo) console.log(`fill   ${item} in qe.config.json`);
  for (const item of local) console.log(`setup  ${item}`);
  console.log(problems.length ? `${problems.length} problem(s)` : todo.length || local.length ? 'no problems; the lines above are still to do' : 'ready');
  return problems.length ? 1 : 0;
});
