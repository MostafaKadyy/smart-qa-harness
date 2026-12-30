// One lock file per shared thing, on any operating system. A lock whose process has ended is taken over.
import { closeSync, openSync, readFileSync, statSync, unlinkSync, writeSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { at, ensureDir, Refusal } from './config.mjs';

export const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });
const BUSY = new Set(['EEXIST', 'EPERM', 'EACCES', 'EBUSY']); // Windows answers EPERM while another process is deleting the file.

const create = (file) => {
  const token = `${process.pid} ${randomUUID()}`;
  let handle;
  try { handle = openSync(file, 'wx'); } catch (error) { if (BUSY.has(error.code)) return null; throw error; }
  try { writeSync(handle, token); } finally { closeSync(handle); }
  return token;
};
const read = (file) => { try { return readFileSync(file, 'utf8'); } catch { return null; } };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; } };

function abandoned(file) {
  const text = read(file);
  if (text === null) return false;
  const pid = Number(text.split(' ')[0]);
  if (pid) return !alive(pid);
  try { return Date.now() - statSync(file).mtimeMs > 10_000; } catch { return false; } // empty: its owner died between creating and writing it
}

const remove = async (file, token) => {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (read(file) !== token) return;
    try { unlinkSync(file); return; } catch (error) { if (error.code === 'ENOENT') return; await sleep(10); }
  }
};

export async function withLock(name, waitMs, code, work) {
  ensureDir(at('state', 'locks'));
  const file = at('state', 'locks', `${name}.lock`), guard = `${file}.takeover`;
  const until = Date.now() + waitMs;
  let token;
  while (!(token = create(file))) {
    if (abandoned(file)) {
      // Only the holder of the guard may remove an abandoned lock, and it looks again first.
      const mine = create(guard);
      if (mine) {
        try { if (abandoned(file)) try { unlinkSync(file); } catch { /* the next round tries again */ } } finally { await remove(guard, mine); }
        continue;
      }
    }
    if (Date.now() > until) throw new Refusal(code, abandoned(guard)
      ? `a process died while it was clearing a lock; nothing was done. When no other harness command is running, delete state/locks/${name}.lock.takeover, then run it again`
      : `state/locks/${name}.lock stayed busy; nothing was done. Look for a hung harness process, then run it again`);
    await sleep(25 + Math.random() * 25);
  }
  try { return await work(); } finally { await remove(file, token); }
}
