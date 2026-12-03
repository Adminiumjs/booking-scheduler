/**
 * THE STUDIO'S PAGES, AS THE NAV AND THE FOOTER NAME THEM (kit 1.1).
 *
 * Two kinds of page show at `/pages/<address>` (`screens/Page.tsx`): the
 * studio's live Landing pages, which Adminium serves this install while the
 * Landing pages add-on is attached and switched on, and the worn skin
 * package's own pages. The nav, the phone menu and the footer name them all:
 * the Landing pages in Adminium's order, then the skin's own at any other
 * address (a Landing page wins an address both have, as it does on the page).
 */
import { createContext, useContext, useMemo } from "react";

import { useApp } from "../app.tsx";
import type { PageEntry } from "../door.ts";

/** A page the nav may name: its address and its title. */
export interface NamedPage {
  address: string;
  title: string;
}

/** The worn skin package's own pages (the kit's `usePages`, given below its provider in `kit.tsx`); none with no skin. */
export const SkinPagesContext = createContext<readonly NamedPage[]>([]);

/** The studio's live Landing pages in their order, then the skin's own at any other address. */
export function ownerPages(landing: readonly PageEntry[], skin: readonly NamedPage[]): NamedPage[] {
  const made = new Set(landing.map((p) => p.address));
  return [...landing.map(({ address, title }) => ({ address, title })), ...skin.filter((p) => !made.has(p.address))];
}

/** The pages the nav, the phone menu and the footer name, on this page: none behind the surface's gate. */
export function useOwnerPages(): NamedPage[] {
  const { landingPages, gate } = useApp();
  const skin = useContext(SkinPagesContext);
  return useMemo(() => (gate === null ? ownerPages(landingPages, skin) : []), [landingPages, skin, gate]);
}
