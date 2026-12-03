/**
 * THE BUILT-IN SKINS: Studio, and the three a studio may wear instead
 * (Studio settings › Skin): Soft and Editorial, the family every shop app
 * wears, and Arch, Bookings' own.
 *
 * A built-in skin is ours, compiled into the page: its tokens and faces in a
 * stylesheet of its own, scoped to `:root[data-skin="<id>"]` and loaded only
 * while it is worn, and its own drawing of a slot where its layout is not
 * Studio's. Every skin draws the same screens with the same behaviour; a slot a
 * skin does not draw is Studio's.
 *
 * Which drawing a slot gets, in order: an install's own skin package (the
 * kit, `../skin/kit.tsx`), then the chosen built-in skin's, then Studio's.
 *
 * What no skin moves: the contract button ("Book and pay", "Buy and pay"), the
 * figures and totals, the legal band, "Cancel a contract" and the model form
 * (they keep the app's markup, faces and order; a skin's tokens colour them
 * as they colour the page). In an embedded frame no skin layout applies: its
 * rules are written for `.lm-root:not([data-embed])`, so a frame takes the
 * worn skin's tokens and nothing else (comp map CD48).
 */
import { useEffect, useLayoutEffect, type ComponentType } from "react";

import { DEMO } from "../../surface.ts";
import type { SlotId, SlotProps } from "../skin/props.ts";
import { ARCH } from "./arch/index.tsx";
import { EDITORIAL } from "./editorial/index.tsx";
import { isSkinId, LOOKS, SKIN_IDS, type SkinId, type SkinLook } from "./looks.ts";
import { SOFT } from "./soft/index.tsx";

export { isSkinId, SKIN_IDS, type SkinId };

export interface BuiltInSkin {
  /** Its own drawing of a slot, where its layout is not Studio's. */
  drawings: { [K in SlotId]?: ComponentType<SlotProps[K]> };
  /** Where it draws the studio's announcement: above the header (the default), or below it (Arch). */
  announcement?: "above" | "below";
  /** Its stylesheet (tokens, faces, rules), loaded while it is worn. Studio's is the page's own sheet. */
  sheet?: () => Promise<unknown>;
  /** Its colours and faces as the owner's theme is held to them (`looks.ts`, `brand.ts`): its `tokens.test.ts` holds them to its `tokens.css`. */
  look: SkinLook;
}

const SKINS: Record<SkinId, BuiltInSkin> = {
  studio: { drawings: {}, look: LOOKS.studio },
  soft: { drawings: SOFT, sheet: () => import("./soft/soft.css"), look: LOOKS.soft },
  editorial: { drawings: EDITORIAL, sheet: () => import("./editorial/editorial.css"), look: LOOKS.editorial },
  arch: { drawings: ARCH, sheet: () => import("./arch/arch.css"), look: LOOKS.arch, announcement: "below" },
};

/** The address as the page opened: the demo's start rewrites it to `/`, and its `?skin=` must outlive that. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

/**
 * The skin the page wears: the studio's choice, or Studio. The demo also takes `?skin=<id>`, read as the page opens,
 * so the visual run can show each (a hosted page reads only `?skin=off`, the kit's, which takes a skin package off).
 */
export function skinOf(chosen: unknown, search: string = OPENED_WITH): SkinId {
  if (DEMO) {
    const asked = new URLSearchParams(search).get("skin");
    if (isSkinId(asked)) return asked;
  }
  return isSkinId(chosen) ? chosen : "studio";
}

export function skinFor(id: SkinId): BuiltInSkin {
  return SKINS[id];
}

/** Name the skin on the page (its tokens and rules hang on it) and load its sheet. Resolves once the sheet is in. */
export async function wearSkin(id: SkinId): Promise<void> {
  if (typeof document === "undefined") return;
  document.documentElement.dataset["skin"] = id;
  await SKINS[id].sheet?.();
}

const useBeforePaint = typeof document === "undefined" ? useEffect : useLayoutEffect;

/**
 * Wear a skin while the guest's pages are drawn, and take it off when they go (the demo draws the studio's desk on the
 * same page, with class names of its own).
 */
export function useWornSkin(id: SkinId): void {
  useBeforePaint(() => {
    void wearSkin(id);
    return () => {
      if (document.documentElement.dataset["skin"] === id) delete document.documentElement.dataset["skin"];
    };
  }, [id]);
}
