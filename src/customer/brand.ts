/**
 * THE STUDIO'S OWN LOOK ON THE GUEST PAGES, from its settings row: its name,
 * the line under it, its logo, and its accent in each theme. The owner sets
 * them on the dashboard (the studio's settings); whatever is left empty stays
 * Studio's own (the sun mark, the teal).
 *
 * THE ACCENT IS HELD TO AA IN BOTH THEMES, WHATEVER IS TYPED, by the skin kit's
 * `holdOwnerTheme` over Studio's own tokens (`STUDIO_LOOK`, held equal to
 * `tokens.css` by `tokens.test.ts`): it is words on every ground and on its own
 * soft fill, and a fill under its own words (white, or near-black where that
 * reads better), so the light accent is darkened and the dark one (the one the
 * owner entered, or else the light one) lightened until each reads at 4.5:1. A
 * colour that is no hex is no colour. Nothing typed reaches the page: only the
 * values worked out here, as CSS rules in a sheet of their own, never a `style`.
 */
import { holdOwnerTheme, type HoldLook } from "@adminiumjs/skin-kit";

/** Studio's colours in each theme, as the theme layer reads them: the grounds, the words and edges, the accents' words. */
export const STUDIO_LOOK: HoldLook = {
  accent: { light: "#007167", dark: "#49bbae" },
  tokens: {
    light: {
      "--bg": "#f6f6f8",
      "--surface": "#ffffff",
      "--surface-2": "#fafafa",
      "--surface-3": "#f1f1f4",
      "--fg": "#191920",
      "--fg-muted": "#4a4a54",
      "--fg-subtle": "#5a5a65",
      "--pos": "#0b7956",
      "--warn": "#a45500",
      "--danger": "#c8263a",
      "--info": "#1c59e0",
      "--border-control": "#84848f",
      "--accent-fg": "#ffffff",
      "--accent-2-fg": "#ffffff",
    },
    dark: {
      "--bg": "#0a0a0d",
      "--surface": "#141419",
      "--surface-2": "#1a1a20",
      "--surface-3": "#24242c",
      "--fg": "#f4f4f6",
      "--fg-muted": "#b7b7c3",
      "--fg-subtle": "#a1a1ad",
      "--pos": "#3ecf8e",
      "--warn": "#e0a458",
      "--danger": "#ff6b6b",
      "--info": "#6ea8ff",
      "--border-control": "#7a7a86",
      "--accent-fg": "#0f0f14",
      "--accent-2-fg": "#0f0f14",
    },
  },
};

/** What the studio's settings say of its look; each null where Studio's own stands. */
export interface Brand {
  /** The built-in skin it chose (`skins/`: soft, editorial, arch); null or anything else is Studio. */
  skin: string | null;
  /** The logo's address, as the public API serves it. */
  logo: string | null;
  accent: string | null;
  accentDark: string | null;
}

const text = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

/** The look's part of the settings row. */
export function brandOf(settings: Record<string, unknown>, logo: string | null): Brand {
  return { skin: text(settings["skin"]), logo, accent: text(settings["accent"]), accentDark: text(settings["accent_dark"]) };
}

const rule = (selector: string, vars: Record<string, string>) => `${selector} { ${Object.entries(vars).map(([name, value]) => `${name}: ${value};`).join(" ")} }`;

/**
 * The studio's accent as rules on the page's root, or null while it keeps the skin's. The pair sits on `:root:root`,
 * doubled so it outweighs `tokens.css`'s own `:root` and a built-in skin's `:root[data-skin]` (the sheet is adopted
 * after every other); the accent's words per theme on the theme the page says it is in, and on the device's
 * preference while it says neither. It is held to the worn skin's colours (`look`, Studio's by default).
 */
export function brandCss(brand: Pick<Brand, "accent" | "accentDark">, look: HoldLook = STUDIO_LOOK): string | null {
  const held = holdOwnerTheme(look, { accent: brand.accent, accentDark: brand.accentDark });
  if (held.accentPair === null) return null;
  const rules = [rule(":root:root", { "--accent-light": held.accentPair.light, "--accent-dark": held.accentPair.dark })];
  for (const theme of ["light", "dark"] as const) {
    const words = held.vars[theme]["--accent-fg"];
    if (words === undefined) continue;
    rules.push(rule(`:root:root:root[data-theme="${theme}"]`, { "--accent-fg": words }));
    rules.push(`@media (prefers-color-scheme: ${theme}) { ${rule(":root:root:root:not([data-theme])", { "--accent-fg": words })} }`);
  }
  return rules.join("\n");
}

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
 * Put the studio's look on the page: its accent, and, when the page has the tab to itself (not in a frame), its
 * logo as the tab's icon. Gives back what puts the page as it was.
 */
export function applyBrand(brand: Pick<Brand, "logo" | "accent" | "accentDark">, options: { tab: boolean; look?: HoldLook }): () => void {
  if (typeof document === "undefined") return () => {};
  const css = brandCss(brand, options.look);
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
