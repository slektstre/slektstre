// Fargene i treet. Alt er nøytralt, unntatt det som er valgt: personen og rett linje, slektskap og koblinger.
export const BASE = '#8a2f62', STONE = '#7f7384';
/** Samme farge, men lysere i mørk modus. */
export const tone = (c: string): string => `light-dark(${c}, color-mix(in oklab, ${c} 58%, white))`;
