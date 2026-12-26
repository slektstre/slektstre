// Når alle dukker opp i tidslinjen.
import { index, other, since } from './modell.ts';
import type { Id, Times, Tree } from './typer.ts';

// Når hver person og hvert par dukker opp i tidslinjen. Manglende år anslås fra nær familie.
export function times(T: Tree): Times {
  const ix = index(T), est: Record<Id, number> = {}, ids = Object.keys(T.people);
  ids.forEach(p => { if (T.people[p].born) est[p] = T.people[p].born; });
  const missing = ids.filter(p => !est[p]); // Dåpen er et bedre anslag enn slektningene.
  missing.forEach(p => { const y = T.people[p].ev?.find(e => e.t === 'bapt' && e.date?.y)?.date?.y; if (y) est[p] = y; });
  for (let n = 0, go = true; go && n < 60; n++) {
    go = false;
    for (const p of missing) {
      if (est[p]) continue;
      const pu = ix.par[p], us = ix.un[p];
      const ch = us.flatMap(u => T.unions[u].children).map(c => est[c]).filter(Boolean);
      const sib = pu ? T.unions[pu].children.filter(c => c !== p).map(c => est[c]).filter(Boolean) : [];
      const pa = pu ? T.unions[pu].partners.map(c => est[c]).filter(Boolean) : [];
      const sp = us.map(u => est[other(T, u, p)!]).filter(Boolean);
      const v = sib.length ? Math.max(...sib) + 2 : pa.length ? Math.max(...pa) + 28 : ch.length ? Math.min(...ch) - 28 : sp[0];
      if (v) { est[p] = ch.length ? Math.min(v, Math.min(...ch) - 16) : v; if (T.people[p].died) est[p] = Math.min(est[p], T.people[p].died); go = true; }
    }
  }
  const un: Record<Id, number | null> = {};
  for (const [u, v] of Object.entries(T.unions)) {
    const first = Math.min(...v.children.map(c => est[c] || Infinity)), b = Math.max(...v.partners.map(p => est[p] || -Infinity));
    const y = v.partners.length < 2 ? first : Math.min(since(v), Number.isFinite(since(v)) ? first : first - 1);
    un[u] = Number.isFinite(y) ? y : v.divorced || (Number.isFinite(b) ? b + 25 : null);
  }
  return { est, un, missing };
}
