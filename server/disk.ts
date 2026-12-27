// Trærne på disken: det serverdelen (`traer.ts`) og AI-tilgangen (`mcp.ts`) har felles. De kan kjøre samtidig, hver for seg.
import { mkdir, open, readdir, readFile, rm, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

export const ID = /^[a-z0-9]{1,40}$/;
export const isTree = (s: string): boolean => { try { const T = JSON.parse(s); return !!T && typeof T.people === 'object' && !!T.people && typeof T.unions === 'object' && !!T.unions; } catch { return false; } };

const STALE = 10_000, WAIT = 15_000; // En lås som er eldre enn STALE, er etterlatt av et program som stoppet.
const BUSY = ['EEXIST', 'EPERM', 'EACCES', 'EBUSY']; // Windows svarer med de tre siste mens filen er i ferd med å slettes.

export interface Files {
  root: string;
  read(id: string): Promise<string | null>;
  /** Navnene i mappen `d` som passer med `re`. */
  ids(d: string, re: RegExp): Promise<string[]>;
  /** Én om gangen, også på tvers av programmer, så ingen kan komme imellom kontrollen av utgaven og lagringen. */
  inTurn<V>(f: () => Promise<V>): Promise<V>;
}
export function disk(dir: string): Files {
  const root = resolve(dir), lock = join(root, '.las');
  async function locked<V>(f: () => Promise<V>): Promise<V> {
    await mkdir(root, { recursive: true });
    for (const t0 = Date.now(); ;) {
      try { await (await open(lock, 'wx')).close(); break; } catch (e) {
        if (!BUSY.includes((e as NodeJS.ErrnoException).code!) || Date.now() - t0 > WAIT) throw e;
        const age = await stat(lock).then(s => Date.now() - s.mtimeMs, () => 0);
        if (age > STALE) await rm(lock, { force: true }).catch(() => {}); else await sleep(15);
      }
    }
    try { return await f(); } finally { await rm(lock, { force: true, recursive: true, maxRetries: 5 }).catch(() => {}); }
  }
  let line: Promise<unknown> = Promise.resolve();
  return {
    root,
    read: id => readFile(join(root, `${id}.json`), 'utf8').catch(e => { if (e.code === 'ENOENT') return null; throw e; }),
    ids: async (d, re) => (await readdir(d).catch(e => { if (e.code === 'ENOENT') return []; throw e; })).map(f => f.match(re)?.[1]).filter(x => x !== undefined),
    inTurn: f => { const p = line.then(() => locked(f)); line = p.catch(() => {}); return p; },
  };
}
