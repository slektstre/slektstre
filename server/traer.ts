// Lagrer slektstrærne som JSON-filer i mappen `data/`, én fil per tre.
// GET /data/ gir alle trærne, PUT /data/<id> lagrer ett, og DELETE /data/<id> flytter det til `data/slettet/`.
// GET og PUT /data/utgaver/<id> er utgavene som er delt med andre, og /data/sikkerhetskopi/<id> kopiene fra før en fletting.
// `rev` er en kontrollsum av filen. Den som lagrer eller sletter, må oppgi utgaven den bygger på (`If-Match`, tom for et nytt tre), ellers blir svaret 412. Slik overskriver to faner aldri hverandre.
import { mkdir, readdir, readFile, rename } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { body, end, put, route, sum } from './felles.ts';

const isTree = (s: string): boolean => { try { const T = JSON.parse(s); return !!T && typeof T.people === 'object' && !!T.people && typeof T.unions === 'object' && !!T.unions; } catch { return false; } };

export function traer(dir = process.env.SLEKT_DATA || 'data'): Plugin {
  const root = resolve(dir), bin = join(root, 'slettet');
  const read = (id: string): Promise<string | null> => readFile(join(root, `${id}.json`), 'utf8').catch(e => { if (e.code === 'ENOENT') return null; throw e; });
  const ids = async (d: string, re: RegExp): Promise<string[]> => (await readdir(d).catch(e => { if (e.code === 'ENOENT') return []; throw e; })).map(f => f.match(re)?.[1]).filter(x => x !== undefined);
  // Én om gangen, så ingen kan komme imellom kontrollen av utgaven og lagringen.
  let line: Promise<unknown> = Promise.resolve(); const inTurn = (f: () => Promise<void>): Promise<void> => { const p = line.then(f); line = p.catch(() => {}); return p; };
  return route('slekt-traer', '/data', async (q, r, id) => {
    if (!id && q.method === 'GET') return inTurn(async () => {
      const l: string[] = [], have = new Set<string>();
      for (const id of await ids(root, /^([a-z0-9]{1,40})\.json$/)) {
        const s = await read(id); if (s === null) continue;
        if (!isTree(s)) { console.error(`data/${id}.json er ikke et slektstre, og er gitt et annet navn.`); await rename(join(root, `${id}.json`), join(root, `${id}.${Date.now()}.odelagt`)); continue; }
        have.add(id); l.push(`${JSON.stringify(id)}:{"rev":"${sum(s)}","tree":${s}}`);
      }
      const gone = [...new Set(await ids(bin, /^([a-z0-9]{1,40})\.\d+\.json$/))].filter(id => !have.has(id));
      end(r, 200, `{"trees":{${l.join()}},"deleted":${JSON.stringify(gone)}}`, 'application/json');
    });
    // Utgavene som er delt med andre, og sikkerhetskopiene. De skrives én gang og endres aldri.
    const kept = id.match(/^(utgaver|sikkerhetskopi)\/([a-z0-9-]{1,80})$/);
    if (kept) {
      const dir = join(root, kept[1]), file = `${kept[2]}.json`, now = await readFile(join(dir, file), 'utf8').catch(e => { if (e.code === 'ENOENT') return null; throw e; });
      if (q.method === 'GET') return now === null ? end(r, 404, 'Finnes ikke') : end(r, 200, now, 'application/json'); if (q.method !== 'PUT') return end(r, 405, 'Ikke støttet');
      const b = await body(q); if (!b) return end(r, 413, 'Treet er for stort'); if (!isTree(b.toString())) return end(r, 400, 'Ikke et slektstre');
      if (now !== null) return now === b.toString() ? end(r, 200) : end(r, 409, 'Finnes fra før'); await put(dir, file, b); return end(r, 201);
    }
    if (!/^[a-z0-9]{1,40}$/.test(id)) return end(r, 404, 'Ukjent tre');
    if (q.method !== 'PUT' && q.method !== 'DELETE') return end(r, 405, 'Ikke støttet');
    const b = await body(q); if (!b) return end(r, 413, 'Treet er for stort'); if (q.method === 'PUT' && !isTree(b.toString())) return end(r, 400, 'Ikke et slektstre');
    return inTurn(async () => {
      const now = await read(id), rev = now === null ? '' : sum(now); if ((q.headers['if-match'] || '') !== rev) return end(r, 412, 'Treet er endret et annet sted');
      if (q.method === 'DELETE') { if (now !== null) { await mkdir(bin, { recursive: true }); await rename(join(root, `${id}.json`), join(bin, `${id}.${Date.now()}.json`)); } return end(r, 204); }
      if (sum(b) !== rev) await put(root, `${id}.json`, b); end(r, 200, sum(b));
    });
  });
}
