// Valg som huskes i nettleseren. Er lageret sperret, gjelder standardvalgene.
export const pref = {
  get(k: string, d: string): string { try { return localStorage.getItem('slekt.' + k) ?? d; } catch { return d; } },
  set(k: string, v: string): void { try { localStorage.setItem('slekt.' + k, v); } catch { /* Valget gjelder bare til siden lukkes. */ } },
};
