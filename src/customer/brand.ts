/**
 * THE STUDIO'S OWN LOOK ON THE GUEST PAGES, from its settings row: its logo,
 * the built-in skin it wears, and its theme over that skin (`theme.ts`: the
 * accent, the second accent, the page background and the surface, each in
 * both themes; the faces; the corners). Whatever is left empty is the skin's.
 *
 * EVERY COLOUR IS HELD TO AA IN BOTH THEMES, WHATEVER IS TYPED, by the skin
 * kit's `holdOwnerTheme` over the worn skin's own colours (`skins/looks.ts`,
 * held equal to each skin's `tokens.css` by its `tokens.test.ts`): a ground
 * moves toward the skin's own until every text token and control edge reads on
 * it, the accent darkens (light) or lightens (dark) until it reads as words on
 * every ground and under its own words, the second accent until its words read
 * on it. A colour that is no hex is no colour; a face off the skin's own list
 * is no face. Nothing typed reaches the page: only the values worked out here,
 * as CSS custom properties in a sheet of their own, never a `style`.
 *
 * OVER A STUDIO'S OWN SKIN PACKAGE (A4's ruling, plan 83 CD30): the owner's
 * colours and corners apply over a package too. The colours are held to the
 * package's own (its tokens, over the built-in skin's where it leaves one
 * empty), so the accent's words, the grounds and the text the package draws
 * still read. The faces do not: a package declares no list of faces an owner
 * may choose from (kit vocabulary 1.1), so its own faces stand. A colour the
 * owner left empty stays the package's.
 */
import { contrast, holdOwnerTheme, mix, parseHex, type HoldLook, type OwnerTheme, type ResolvedTokens } from "@adminiumjs/skin-kit";

import { FACE_CATALOGUE, STUDIO_LOOK, type SkinId } from "./skins/looks.ts";
import { ownerThemeOf } from "./theme.ts";

export { STUDIO_LOOK };

/** What the studio's settings say of its look; each null where the skin's own stands. */
export interface Brand {
  /** The built-in skin it chose (`skins/`: soft, editorial, arch); null or anything else is Studio. */
  skin: string | null;
  /** The logo's address, as the public API serves it. */
  logo: string | null;
  /** Its theme over the skin: colours, faces, corners (`theme.ts`). */
  theme: OwnerTheme;
}

const text = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

/** The look's part of the settings row. */
export function brandOf(settings: Readonly<Record<string, unknown>>, logo: string | null): Brand {
  return { skin: text(settings["skin"]), logo, theme: ownerThemeOf(settings) };
}

/** No colour, no face, no corners: the skin's own. */
export const NO_THEME: OwnerTheme = ownerThemeOf({});

/**
 * The colours the owner's theme is held to while a studio's own skin package is worn: the package's tokens (as
 * the kit applied them), over the built-in skin's for any it leaves out or sets as no hex. Its accent is its own.
 */
export function packageLook(look: HoldLook, tokens: ResolvedTokens | null): HoldLook {
  if (tokens === null) return look;
  const over = (theme: "light" | "dark") => Object.fromEntries(Object.entries(look.tokens[theme]).map(([name, own]) => [name, parseHex(tokens[theme][name]) ?? own]));
  return {
    ...look,
    tokens: { light: over("light"), dark: over("dark") },
    accent: { light: parseHex(tokens.light["--accent"]) ?? look.accent.light, dark: parseHex(tokens.dark["--accent"]) ?? look.accent.dark },
  };
}

const rule = (selector: string, vars: Record<string, string>) => `${selector} { ${Object.entries(vars).map(([name, value]) => `${name}: ${value};`).join(" ")} }`;

/** Four `:root`s: outweighs `tokens.css`'s `:root`, a built-in skin's `:root[data-skin]` and a package's `:root[data-kit-skin][data-theme]`. */
const ROOT = ":root:root:root:root";

/**
 * The studio's theme as rules on the page's root, or null while the skin's own stands whole. Each theme's colours on
 * the theme the page says it is in, and on the device's preference while it says neither; the faces and the corners
 * whatever the theme. Held to the worn skin's colours (`look`, Studio's by default; `packageLook` while a package is
 * worn, whose faces are its own).
 */
export function brandCss(theme: OwnerTheme, look: HoldLook = STUDIO_LOOK, options: { packageWorn?: boolean } = {}): string | null {
  const owner = options.packageWorn === true ? { ...theme, headingFace: null, textFace: null } : theme;
  const held = holdOwnerTheme(look, owner, { faces: FACE_CATALOGUE });
  const rules: string[] = [];
  for (const t of ["light", "dark"] as const) {
    const vars: Record<string, string> = { ...(held.accentPair === null ? {} : { "--accent": held.accentPair[t] }), ...held.vars[t] };
    if (Object.keys(vars).length === 0) continue;
    rules.push(rule(`${ROOT}[data-theme="${t}"]`, vars));
    rules.push(`@media (prefers-color-scheme: ${t}) { ${rule(`${ROOT}:not([data-theme])`, vars)} }`);
  }
  if (held.accentPair !== null) rules.unshift(rule(ROOT, { "--accent-light": held.accentPair.light, "--accent-dark": held.accentPair.dark }));
  if (Object.keys(held.common).length > 0) rules.push(rule(ROOT, held.common));
  return rules.length === 0 ? null : rules.join("\n");
}

// ── a team member's tint ────────────────────────────────────────────────────

/** How much of a person's tint their initials take over `--fg`, per skin and theme (`--lm-ink-share` in each `tokens.css`). */
const INK_SHARE: Readonly<Record<SkinId, Readonly<Record<"light" | "dark", number>>>> = {
  studio: { light: 60, dark: 72 },
  soft: { light: 60, dark: 72 },
  editorial: { light: 60, dark: 72 },
  arch: { light: 50, dark: 72 },
};

/** The ground of a person's initials (the tint at 18% over `--surface`) and the ink on it (`customer.css`, `.lm-avatar`). */
export function initialsContrast(tint: string, fg: string, surface: string, share: number): number {
  return contrast(mix(tint, fg, share), mix(tint, surface, 18));
}

/**
 * A team member's tint as the page draws it: a hex the owner typed for the person, held so the initials read at
 * 4.5:1 on their ground in both themes of the worn skin, with the owner's colours over it. A tint that is no hex,
 * or that no nearby shade holds in both themes, is null: the page draws the initials in the accent instead (held to
 * AA with the skin, `tokens.test.ts`). An owner's very light or very dark tint is moved toward the middle a step at a
 * time until it reads.
 */
export function heldTint(typed: unknown, skin: SkinId, held: Readonly<Record<"light" | "dark", Readonly<Record<string, string>>>>): string | null {
  const tint = typeof typed === "string" ? parseHex(typed.trim()) : null;
  if (tint === null) return null;
  const reads = (hex: string) => (["light", "dark"] as const).every((t) => initialsContrast(hex, held[t]["--fg"]!, held[t]["--surface"]!, INK_SHARE[skin][t]) >= 4.5);
  if (reads(tint)) return tint;
  for (let step = 5; step <= 60; step += 5) {
    for (const toward of ["#000000", "#ffffff", "#808080"]) {
      const moved = mix(toward, tint, step);
      if (reads(moved)) return moved;
    }
  }
  return null;
}

// ── on the page ─────────────────────────────────────────────────────────────

/** A sheet of its own on the page (no inline style): adopted where the browser can, a `<style>` element otherwise. */
function putCss(css: string): () => void {
  const doc = document as Document & { adoptedStyleSheets?: CSSStyleSheet[] };
  try {
    if (Array.isArray(doc.adoptedStyleSheets) && typeof CSSStyleSheet === "function" && "replaceSync" in CSSStyleSheet.prototype) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
      return () => {
        doc.adoptedStyleSheets = (doc.adoptedStyleSheets ?? []).filter((s) => s !== sheet);
      };
    }
  } catch {
    // an older browser: the element below
  }
  const el = document.createElement("style");
  el.dataset["lumenBrand"] = "";
  el.textContent = css;
  document.head.append(el);
  return () => el.remove();
}

/**
 * Put the studio's look on the page: its theme over the worn skin, and, when the page has the tab to itself (not in
 * a frame), its logo as the tab's icon. Gives back what puts the page as it was.
 */
export function applyBrand(brand: Pick<Brand, "logo" | "theme">, options: { tab: boolean; look?: HoldLook; packageWorn?: boolean }): () => void {
  if (typeof document === "undefined") return () => {};
  const css = brandCss(brand.theme, options.look, { packageWorn: options.packageWorn === true });
  const take = css === null ? () => {} : putCss(css);
  const icon = options.tab && brand.logo !== null ? document.querySelector<HTMLLinkElement>('link[rel~="icon"]') : null;
  const was = icon === null ? null : { href: icon.getAttribute("href"), type: icon.getAttribute("type") };
  if (icon !== null && brand.logo !== null) {
    icon.href = brand.logo;
    // Not the shipped SVG any more: the browser reads the picture's own type.
    icon.removeAttribute("type");
  }
  return () => {
    take();
    if (icon !== null && was !== null) {
      if (was.href === null) icon.removeAttribute("href");
      else icon.setAttribute("href", was.href);
      if (was.type !== null) icon.setAttribute("type", was.type);
    }
  };
}
