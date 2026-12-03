/**
 * THE LOOK THE PAGE WEARS NOW, in one place: the built-in skin the studio
 * chose, a studio's own skin package over it while one is loaded, and the
 * owner's theme held over both (`brand.ts`). The shell puts it on the page;
 * the parts that draw a colour of the studio's own (a team member's tint)
 * read it here, so they are held to the same grounds.
 */
import { holdOwnerTheme, type HoldLook } from "@adminiumjs/skin-kit";
import { useMemo } from "react";

import { useApp } from "./app.tsx";
import { heldTint, packageLook } from "./brand.ts";
import { useLoadedSkin } from "./skin/kit.tsx";
import { skinFor, skinOf } from "./skins/index.ts";
import { FACE_CATALOGUE, type SkinId } from "./skins/looks.ts";

export interface WornLook {
  skin: SkinId;
  /** The colours the owner's theme is held to: the built-in skin's, or a worn package's over them. */
  look: HoldLook;
  packageWorn: boolean;
  /** Each theme's colours as the page draws them, the owner's held over the look's. */
  held: Record<"light" | "dark", Record<string, string>>;
}

export function useWornLook(): WornLook {
  const { studio } = useApp();
  const loaded = useLoadedSkin();
  const skin = skinOf(studio.brand.skin);
  // By its values: the studio is worked out afresh on every change of the page (a toast, a sign-in).
  const themeKey = JSON.stringify(studio.brand.theme);
  return useMemo(() => {
    const theme = JSON.parse(themeKey) as typeof studio.brand.theme;
    const look = packageLook(skinFor(skin).look, loaded?.tokens ?? null);
    const packageWorn = loaded !== null;
    const owner = packageWorn ? { ...theme, headingFace: null, textFace: null } : theme;
    return { skin, look, packageWorn, held: holdOwnerTheme(look, owner, { faces: FACE_CATALOGUE }).tokens };
  }, [skin, loaded, themeKey]);
}

/** A team member's tint as the page draws it (`heldTint`), or undefined for the accent. */
export function useTint(): (typed: string) => string | undefined {
  const worn = useWornLook();
  return useMemo(() => {
    const kept = new Map<string, string | undefined>();
    return (typed: string) => {
      if (!kept.has(typed)) kept.set(typed, heldTint(typed, worn.skin, worn.held) ?? undefined);
      return kept.get(typed);
    };
  }, [worn]);
}
