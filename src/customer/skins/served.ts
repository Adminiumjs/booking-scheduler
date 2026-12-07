/**
 * A SERVED LOOK (plan 86 K2): a preview or throwaway server may name one of
 * the built-in skins in the customer `surface-config.json` (`look`). The page
 * wears it for that load instead of the studio's chosen skin, and keeps it
 * here and nowhere else: no setting written, nothing in the browser's
 * storage, so the next load wears the studio's choice again.
 *
 * Which skin the page wears, in order: a preview tab's unsaved skin (the
 * desk's Settings › Skin), then the served look, then the studio's saved
 * choice. A studio's own skin package still draws over any of them.
 */
import { isSkinId, type SkinId } from "./looks.ts";

let served: SkinId | null = null;

/** One of the built-in skins' ids, or null: an unknown id, a non-string or "" is none. */
export const servedLookOf = (value: unknown): SkinId | null => (isSkinId(value) ? value : null);

/** Take the served config's look for this page load (anything else clears it). */
export function takeServedLook(value: unknown): void {
  served = servedLookOf(value);
}

/** The served config's look for this page load, or null: it stands in for the studio's saved choice. */
export const servedLook = (): SkinId | null => served;

/** The settings row as this load reads it: the served look, when there is one, in place of the saved skin. */
export function withServedLook<R extends Readonly<Record<string, unknown>>>(settings: R): R {
  return served === null ? settings : { ...settings, skin: served };
}
