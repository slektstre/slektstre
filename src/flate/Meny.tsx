import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { useStore } from 'zustand';
import { lager, store, type Menu } from '../tilstand/lager.ts';

export const useMenu = (id: Menu): boolean => useStore(store, s => s.menu === id);
/** Åpner eller lukker en meny. Klikket stoppes her, fordi alle andre klikk på siden lukker menyene. */
export const toggle = (id: Menu) => (e: MouseEvent): void => { e.stopPropagation(); lager.menu = lager.menu === id ? null : id; };

/** Selve menyen. Et valg lukker den. Den som skal bli stående, stopper klikket selv. */
export function Meny({ id, navn, style, children }: { id: string; navn: Menu; style?: CSSProperties; children: ReactNode }) {
  const open = useMenu(navn);
  return <div className="menu" id={id} hidden={!open} style={style} onClick={e => { e.stopPropagation(); if (lager.menu === navn) lager.menu = null; }}>{open && children}</div>;
}
