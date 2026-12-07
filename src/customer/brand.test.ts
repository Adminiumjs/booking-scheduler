/**
 * THE STUDIO'S THEME OVER EVERY SKIN, HELD.
 *
 * Whatever the owner types, over each built-in skin (Studio, Soft, Editorial,
 * Arch) and over a studio's own skin package, in both themes, the page draws
 * what reads: every text token at 4.5:1 and every control edge at 3:1 on every
 * ground, the accent as words on every ground and on its soft fill and under
 * its own words, the second accent under its own words. The rules are measured
 * as the page would apply them: the sheet `brandCss` writes, over the skin's
 * own colours (`skins/looks.ts`, held equal to each `tokens.css` elsewhere).
 * Faces come from the worn skin's own list only, never a script face as text;
 * the corners are the kit's. A team member's tint is held so the initials read.
 */
import { contrast, HOLD_GROUNDS, HOLD_TEXTS, mix, SHAPE_RADII, type HoldLook, type OwnerTheme, type ResolvedTokens } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import { brandCss, brandOf, heldTint, initialsContrast, NO_THEME, packageLook } from "./brand.ts";
import { FACES, LOOKS, SKIN_IDS, type SkinId } from "./skins/looks.ts";

type Theme = "light" | "dark";
const THEMES = ["light", "dark"] as const;

/** The values a rule sheet sets, by selector. */
function rules(css: string): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const m of css.matchAll(/([^{}]+?)\s*\{\s*([^{}]*?)\s*\}/g)) {
    const selector = m[1]!.replace(/^@media[^{]*\{\s*/, "").trim();
    out[selector] = { ...out[selector], ...Object.fromEntries([...m[2]!.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((d) => [d[1]!, d[2]!.trim()])) };
  }
  return out;
}

const ROOT = ":root:root:root:root";

/** A theme's colours as the page draws them: the skin's, the accent in force, and the sheet's rules over them. */
function drawn(css: string | null, look: HoldLook, theme: Theme): Record<string, string> {
  const r = rules(css ?? "");
  const own = { ...look.tokens[theme], "--accent": look.accent[theme] } as Record<string, string>;
  const pair = r[ROOT]?.[`--accent-${theme}`];
  const t = { ...own, ...(pair === undefined ? {} : { "--accent": pair }), ...r[`${ROOT}[data-theme="${theme}"]`] };
  return t;
}

/** Every pair the page draws, held: what fails, as `pair: ratio`. */
function failures(t: Record<string, string>, theme: Theme): string[] {
  const out: string[] = [];
  const need = (what: string, ratio: number, min: number) => {
    if (ratio < min) out.push(`${what} ${ratio.toFixed(2)}`);
  };
  for (const ground of HOLD_GROUNDS) {
    for (const text of HOLD_TEXTS) need(`${text} on ${ground}`, contrast(t[text]!, t[ground]!), 4.5);
    need(`--border-control on ${ground}`, contrast(t["--border-control"]!, t[ground]!), 3);
    need(`--accent on ${ground}`, contrast(t["--accent"]!, t[ground]!), 4.5);
  }
  need("--accent-fg on --accent", contrast(t["--accent-fg"]!, t["--accent"]!), 4.5);
  // The contract's own derived fill (`--accent-soft`: the accent over `--surface`, 10% light and 20% dark), as the page draws it.
  need("--accent on its soft fill", contrast(t["--accent"]!, mix(t["--accent"]!, t["--surface"]!, theme === "light" ? 10 : 20)), 4.5);
  if (t["--accent-2"] !== undefined) need("--accent-2-fg on --accent-2", contrast(t["--accent-2-fg"]!, t["--accent-2"]!), 4.5);
  return out;
}

/** What owners type: nothing, light and dark extremes, mid tones, and colours close to each skin's own text. */
const TYPED: [string, OwnerTheme][] = [
  ["nothing", NO_THEME],
  ["a white page", { ...NO_THEME, bg: "#ffffff", bgDark: "#ffffff", surface: "#ffffff", surfaceDark: "#ffffff" }],
  ["a black page", { ...NO_THEME, bg: "#000000", bgDark: "#000000", surface: "#000000", surfaceDark: "#000000" }],
  ["a grey page", { ...NO_THEME, bg: "#777777", surface: "#888888" }],
  ["a yellow accent", { ...NO_THEME, accent: "#ffe14d" }],
  ["a black accent and second accent", { ...NO_THEME, accent: "#000000", accent2: "#000000" }],
  ["a white accent and second accent", { ...NO_THEME, accent: "#ffffff", accentDark: "#ffffff", accent2: "#ffffff", accent2Dark: "#ffffff" }],
  ["a teal accent with its own dark", { ...NO_THEME, accent: "#0d9488", accentDark: "#5eead4" }],
  ["a purple accent on a cream page", { ...NO_THEME, accent: "#7c3aed", bg: "#fff8e6", surface: "#fffdf5", accent2: "#f59e0b" }],
  ["a red second accent on a navy dark page", { ...NO_THEME, accent2: "#e11d48", accent2Dark: "#e11d48", bgDark: "#0b1530", surfaceDark: "#13204a" }],
  ["everything at once", { accent: "#ff6600", accentDark: "#ffaa66", accent2: "#123456", accent2Dark: "#abcdef", bg: "#fafafa", bgDark: "#1a1a1a", surface: "#ffffff", surfaceDark: "#262626", headingFace: "serif", textFace: "system", shape: "round" }],
];

describe("the studio's theme over every built-in skin, in both themes", () => {
  for (const skin of SKIN_IDS) {
    for (const [what, owner] of TYPED) {
      it(`${skin}: ${what} reads everywhere`, () => {
        const look = LOOKS[skin];
        const css = brandCss(owner, look);
        if (what === "nothing") expect(css).toBeNull();
        for (const theme of THEMES) expect(failures(drawn(css, look, theme), theme), `${skin} ${theme}`).toEqual([]);
      });
    }
  }

  it("writes each theme on the page's word and on the device's preference alike", () => {
    const r = rules(brandCss({ ...NO_THEME, accent: "#ff6600", bgDark: "#000000" }, LOOKS.arch)!);
    for (const theme of THEMES) expect(r[`${ROOT}[data-theme="${theme}"]`]).toBeDefined();
    // The media rules repeat the same values under `:not([data-theme])`.
    const css = brandCss({ ...NO_THEME, accent: "#ff6600", bgDark: "#000000" }, LOOKS.arch)!;
    expect(css).toContain(`@media (prefers-color-scheme: dark) { ${ROOT}:not([data-theme])`);
    expect(css).toContain(`@media (prefers-color-scheme: light) { ${ROOT}:not([data-theme])`);
  });

  it("never writes what was typed where it would not read", () => {
    const r = rules(brandCss({ ...NO_THEME, bg: "#333333", accent: "#ffe14d" }, LOOKS.soft)!);
    // A dark grey page under Soft's dark words, a yellow accent on a light page: both moved until they read.
    expect(r[`${ROOT}[data-theme="light"]`]!["--bg"]).not.toBe("#333333");
    expect(r[`${ROOT}[data-theme="light"]`]!["--accent"]).not.toBe("#ffe14d");
    // In the dark the same yellow reads as it is.
    expect(r[`${ROOT}[data-theme="dark"]`]!["--accent"]).toBe("#ffe14d");
  });

  it("writes only the theme's own custom properties, never a property or a value of anyone else's", () => {
    const css = brandCss(TYPED.at(-1)![1], LOOKS.editorial)!;
    const declared = [...css.matchAll(/\{([^{}]*)\}/g)].flatMap((b) => [...b[1]!.matchAll(/([\w-]+)\s*:/g)].map((d) => d[1]!));
    expect(declared.length).toBeGreaterThan(0);
    for (const name of declared) expect(name).toMatch(/^--(accent(-light|-dark|-fg|-2|-2-fg)?|bg|surface(-2|-3)?|font-(display|heading|text)|radius-(card|control|chip|pill|block))$/);
    expect(css).not.toMatch(/url\(|expression|javascript|@import/i);
  });
});

describe("the faces and the corners", () => {
  it("takes a face only from the worn skin's own list, never a script face as text", () => {
    const head = (skin: SkinId, face: string) => rules(brandCss({ ...NO_THEME, headingFace: face, textFace: face }, LOOKS[skin]) ?? "")[ROOT] ?? {};
    expect(head("soft", "pacifico")["--font-heading"]).toBe(FACES.pacifico.stack);
    expect(head("soft", "pacifico")["--font-display"]).toBe(FACES.pacifico.stack);
    expect(head("soft", "pacifico")["--font-text"]).toBeUndefined();
    expect(head("arch", "instrument-serif")["--font-text"]).toBeUndefined();
    expect(head("studio", "fraunces")).toEqual({});
    expect(head("editorial", "fraunces")["--font-text"]).toBe(FACES.fraunces.stack);
    expect(head("studio", "not-a-face")).toEqual({});
    for (const skin of SKIN_IDS) for (const use of ["heading", "text"] as const) expect(LOOKS[skin].faces[use].every((f) => f in FACES), `${skin} ${use}`).toBe(true);
  });

  it("sets the corners as the kit's four radii", () => {
    for (const shape of ["square", "soft", "round"] as const) expect(rules(brandCss({ ...NO_THEME, shape }, LOOKS.studio)!)[ROOT]).toEqual(SHAPE_RADII[shape]);
    expect(brandCss({ ...NO_THEME, shape: "wobbly" }, LOOKS.studio)).toBeNull();
  });
});

describe("over a studio's own skin package", () => {
  /** A package's tokens as the kit applied them: a dark green page, its own accent. */
  const tokens: ResolvedTokens = {
    light: { "--bg": "#eef5ee", "--surface": "#ffffff", "--fg": "#10251a", "--accent": "#1b5e20", "--accent-fg": "#ffffff", "--radius-card": "6px" },
    dark: { "--bg": "#0c1a10", "--surface": "#12241a", "--fg": "#e6f2e8", "--accent": "#81c784", "--accent-fg": "#0c1a10" },
  };

  it("holds the owner's colours to the package's own and keeps its faces", () => {
    const look = packageLook(LOOKS.studio, tokens);
    expect(look.accent).toEqual({ light: "#1b5e20", dark: "#81c784" });
    expect(look.tokens.light["--bg"]).toBe("#eef5ee");
    // A token the package leaves out stays the built-in skin's.
    expect(look.tokens.light["--fg-muted"]).toBe(LOOKS.studio.tokens.light["--fg-muted"]);
    for (const [, owner] of TYPED) {
      const css = brandCss(owner, look, { packageWorn: true });
      for (const theme of THEMES) expect(failures(drawn(css, look, theme), theme), theme).toEqual([]);
      expect(css ?? "").not.toContain("--font-");
    }
  });

  it("leaves the package's accent alone while the owner sets none", () => {
    expect(brandCss(NO_THEME, packageLook(LOOKS.studio, tokens), { packageWorn: true })).toBeNull();
    const css = brandCss({ ...NO_THEME, accent: "#ff6600" }, packageLook(LOOKS.studio, tokens), { packageWorn: true })!;
    // The accent goes on the theme's own rule: a package sets `--accent` itself, never through `--accent-light`.
    expect(rules(css)[`${ROOT}[data-theme="light"]`]!["--accent"]).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("the settings row", () => {
  it("reads the look's part of it, and nothing from a row a release behind", () => {
    expect(brandOf({ accent: " #ff6600 ", accent_dark: "", logo: "x", page_bg: "#FFF", shape: "round", heading_face: "pacifico" }, "https://studio.example/p/1")).toEqual({
      skin: null,
      logo: "https://studio.example/p/1",
      theme: { ...NO_THEME, accent: "#ff6600", bg: "#ffffff", shape: "round", headingFace: "pacifico" },
    });
    expect(brandOf({ skin: "arch" }, null)).toEqual({ skin: "arch", logo: null, theme: NO_THEME });
    expect(Object.values(NO_THEME).every((v) => v === null)).toBe(true);
    expect(brandOf({ accent: "teal-ish", accent_2: "#12", shape: "wobbly" }, null).theme).toEqual(NO_THEME);
  });
});

describe("a team member's tint", () => {
  const heldOf = (skin: SkinId, owner: OwnerTheme = NO_THEME) => {
    const look = LOOKS[skin];
    return Object.fromEntries(THEMES.map((theme) => [theme, drawn(brandCss(owner, look), look, theme)])) as Record<Theme, Record<string, string>>;
  };
  const SHARE: Record<SkinId, Record<Theme, number>> = { studio: { light: 60, dark: 72 }, soft: { light: 60, dark: 72 }, editorial: { light: 60, dark: 72 }, arch: { light: 50, dark: 72 } };

  for (const skin of SKIN_IDS) {
    it(`${skin}: holds any tint an owner types so the initials read in both themes, or gives it up for the accent`, () => {
      for (const owner of [NO_THEME, TYPED[1]![1], TYPED[2]![1], TYPED.at(-1)![1]]) {
        const held = heldOf(skin, owner);
        for (const typed of ["#ffffaa", "#fff", "#000000", "#0000ff", "#ff0000", "#c08a6a", "#6f8bb0", "#7f7f7f", "#e0f2fe", "#111827"]) {
          const tint = heldTint(typed, skin, held);
          if (tint === null) continue;
          for (const theme of THEMES) expect(initialsContrast(tint, held[theme]["--fg"]!, held[theme]["--surface"]!, SHARE[skin][theme]), `${typed} → ${tint} ${theme}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  }

  it("keeps a tint that reads as it is, and is no colour for no hex", () => {
    const held = heldOf("studio");
    expect(heldTint("#6f8bb0", "studio", held)).toBe("#6f8bb0");
    expect(heldTint("red; background: url(x)", "studio", held)).toBeNull();
    expect(heldTint(undefined, "studio", held)).toBeNull();
    // A very light tint is moved, not dropped.
    expect(heldTint("#ffffaa", "studio", held)).not.toBe("#ffffaa");
    expect(heldTint("#ffffaa", "studio", held)).not.toBeNull();
  });
});
