let held = false;
for (const [n, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]] as const) addEventListener(n, () => { held = v; }, true);
/** Holdes museknappen nede? */
export const isHeld = (): boolean => held;
/** Venter til fokus har flyttet seg og museknappen er sluppet. Ellers flytter knappen man er i ferd med å trykke på, seg vekk. */
export function whenReleased(run: () => void): void { if (held) addEventListener('pointerup', () => setTimeout(run), { once: true }); else setTimeout(run); }
