/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON ARCH'S OWN TOKENS.
 *
 * Arch's tokens are scoped to the skin (`tokens.css` beside this file), over
 * the page's own (`src/styles/tokens.css`, `src/customer/tokens.css`): what
 * Arch leaves alone is Studio's. So the table here is the cascade a guest gets
 * (`../measure.ts`): the page's blocks, then Arch's, light and dark. On it,
 * the pairs Maker Shop's skins are held to (the cases of its
 * `looks/soft/tokens.test.ts`; the comp's Tokens screen measured 56 per theme), the kit's own pairs (`aaPairs`), and Bookings' own:
 *
 *   - the text tokens on the four grounds, 4.5:1;
 *   - a control's border and the focus ring (the accent) on the four grounds, 3:1;
 *   - the accents' own text on them, 4.5:1;
 *   - each status tone on the kit's 12% chip and on Arch's own --*-soft, 4.5:1;
 *   - white on the photo scrim, over a white photo, 4.5:1, the scrim at .60
 *     or more;
 *   - the accent on --accent-soft, 4.5:1 (the chosen pick, the deposit pill);
 *   - Bookings' own: the danger button's words, the stars beside their number
 *     (3:1), a team member's initials on their avatar;
 *
 * and the owner's accent, held by `brand.ts` to Arch's grounds rather than
 * Studio's, reads on every one of them in both themes.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { aaPairs, appAaPairs, contrast, holdOwnerTheme, type AppAaPair } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import { facesOf, flatten, hexOf, measure, ratio, resolve, skinBlocks, topLevel, WHITE, type Rgba } from "../measure.ts";
import { ARCH_LOOK } from "./index.tsx";

const ID = "arch";
const SKIN = skinBlocks(ID);

const GROUNDS = ["--bg", "--surface", "--surface-2", "--surface-3"];
const TEXTS = ["--fg", "--fg-muted", "--fg-subtle", "--accent", "--pos", "--warn", "--danger", "--info"];
const STATUSES = ["--pos", "--warn", "--danger", "--info"];

/** The colours Arch sets itself: every one must be its own, not Studio's left showing through. */
const OWN = ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent-light", "--accent-dark", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info", "--shadow-color", "--shadow", "--shadow-md", "--shadow-lg", "--scrim-photo", "--radius-card", "--radius-control", "--radius-chip", "--radius-pill", "--font-display", "--font-heading", "--font-text"];

/** The colours Arch sets again for dark. */
const DARK_OWN = ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info", "--shadow-color"];

/** Bookings' own pairs on the skin: the danger button's words, the stars (a graphic beside its number: 3:1). */
const BOOKINGS_PAIRS: AppAaPair[] = [
  { fg: "--lm-on-danger", on: "--danger", need: 4.5 },
  { fg: "--lm-star", on: "--surface", need: 3 },
];

/** Studio's team tints (the sample's), and the default a new person gets (`tables.ts`). */
const TINTS = [...(JSON.parse(readFileSync(join(process.cwd(), "src/sample/lumen-sample.json"), "utf8")) as { team: { tint: string }[] }).team.map((t) => t.tint), "#6f8bb0"];

/** The worst ratio a run of pairs measured, for the report. */
const worst: { theme: string; pair: string; ratio: number }[] = [];

for (const theme of ["light", "dark"] as const) {
  describe(`Arch's tokens, ${theme}`, () => {
    const { tokens, color, ground, on, hex } = measure(ID, theme);
    const held = (pair: string, r: number) => {
      worst.push({ theme, pair, ratio: r });
      return r;
    };

    it("sets every token of its own, in its own blocks", () => {
      const own = new Map<string, string>();
      for (const m of SKIN.light) m.forEach((v, k) => own.set(k, v));
      expect(OWN.filter((n) => !own.has(n))).toEqual([]);
      if (theme === "dark") {
        const dark = new Map<string, string>();
        for (const m of SKIN.dark) m.forEach((v, k) => dark.set(k, v));
        expect(DARK_OWN.filter((n) => !dark.has(n))).toEqual([]);
      }
    });

    for (const g of GROUNDS) {
      it(`reads every text token on ${g} at 4.5:1`, () => {
        const low = TEXTS.map((t) => [t, held(`${t} on ${g}`, on(t, ground(g)))] as const).filter(([, r]) => r < 4.5);
        expect(low.map(([t, r]) => `${t} ${r.toFixed(2)}`)).toEqual([]);
      });
      it(`draws a control's border and the focus ring on ${g} at 3:1`, () => {
        expect(held(`--border-control on ${g}`, on("--border-control", ground(g)))).toBeGreaterThanOrEqual(3);
        expect(held(`--accent (the ring) on ${g}`, on("--accent", ground(g)))).toBeGreaterThanOrEqual(3);
      });
    }

    it("reads each accent's own text on it at 4.5:1", () => {
      expect(held("--accent-fg on --accent", on("--accent-fg", ground("--accent")))).toBeGreaterThanOrEqual(4.5);
      expect(held("--accent-2-fg on --accent-2", on("--accent-2-fg", ground("--accent-2")))).toBeGreaterThanOrEqual(4.5);
    });

    for (const s of STATUSES) {
      it(`reads ${s} on its chip at 4.5:1: the kit's 12% chip and Arch's own ${s}-soft`, () => {
        const surface = ground("--surface");
        const derived = flatten({ ...color(s), a: 0.12 }, surface);
        expect(held(`${s} on its 12% chip`, ratio(color(s), derived))).toBeGreaterThanOrEqual(4.5);
        expect(held(`${s} on ${s}-soft`, on(s, flatten(color(`${s}-soft`), surface)))).toBeGreaterThanOrEqual(4.5);
      });
    }

    it("reads white on the photo scrim over a white photo at 4.5:1, and the scrim is at least .60", () => {
      const scrim = color("--scrim-photo");
      expect(scrim.a).toBeGreaterThanOrEqual(0.6);
      expect(held("--scrim-fg on --scrim-photo over white", ratio(color("--scrim-fg"), flatten(scrim, WHITE)))).toBeGreaterThanOrEqual(4.5);
    });

    it("reads the accent on --accent-soft at 4.5:1", () => {
      expect(held("--accent on --accent-soft", on("--accent", flatten(color("--accent-soft"), ground("--surface"))))).toBeGreaterThanOrEqual(4.5);
    });

    it("reads every pair the kit holds a skin to, and Bookings' own", () => {
      const resolved = { light: measure(ID, "light").hex, dark: measure(ID, "dark").hex };
      const own = (t: typeof theme) => {
        const m = measure(ID, t);
        return Object.fromEntries(["--lm-on-danger", "--lm-star"].map((n) => [n, hexOf(flatten(m.color(n), m.ground("--surface")))]));
      };
      const all = { light: { ...resolved.light, ...own("light") }, dark: { ...resolved.dark, ...own("dark") } };
      const pairs = [...aaPairs(all), ...appAaPairs(all, BOOKINGS_PAIRS)].filter((p) => p.theme === theme);
      // Every pair measured: the kit's 47 per theme and Bookings' own, none dropped for a colour left unresolved.
      expect(pairs.length).toBe(47 + BOOKINGS_PAIRS.length);
      expect(pairs.filter((p) => p.ratio < p.need).map((p) => `${p.fg} on ${p.on} ${p.ratio.toFixed(2)} < ${String(p.need)}`)).toEqual([]);
    });

    it.each(TINTS)("reads %s's initials at 4.5:1 on its avatar", (tint) => {
      // `.lm-avatar`: the tint at --lm-ink-share over --fg, on the tint at 18% over --surface.
      const share = Number(/^(\d+)%$/.exec(tokens.get("--lm-ink-share")!)![1]) / 100;
      const t: Rgba = resolve(tint, tokens);
      const mixed = (a: Rgba, b: Rgba, p: number): Rgba => ({ r: a.r * p + b.r * (1 - p), g: a.g * p + b.g * (1 - p), b: a.b * p + b.b * (1 - p), a: 1 });
      expect(ratio(mixed(t, color("--fg"), share), mixed(t, ground("--surface"), 0.18))).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps the shadow colour at .6 or under and every shadow on it, or none", () => {
      expect(color("--shadow-color").a).toBeLessThanOrEqual(0.6);
      // A card and a raised part draw no shadow at all: only the hero's arch and an overlay cast one.
      expect([tokens.get("--shadow"), tokens.get("--shadow-md")]).toEqual(["none", "none"]);
      for (const s of ["--shadow-lg", "--lm-shadow-launcher"]) {
        for (const layer of topLevel(tokens.get(s)!)) expect(layer, `${s}: ${layer}`).toMatch(/var\(--shadow-color\)/);
      }
    });

    it("writes its colours as #rrggbb and its radii in the kit's grammar", () => {
      for (const t of ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info", "--scrim-fg"]) expect(tokens.get(t), t).toMatch(/^#[0-9a-f]{6}$/);
      for (const r of ["--radius-card", "--radius-control", "--radius-chip", "--radius-pill"]) expect(tokens.get(r), r).toMatch(/^(\d{1,2}px|999px)$/);
    });

    it("names its own faces, and never the app's mono face", () => {
      expect(tokens.get("--font-display")).toMatch(/^"Instrument Serif", "Readex Pro"/);
      expect(tokens.get("--font-heading")).toMatch(/^"Instrument Serif", "Readex Pro"/);
      expect(tokens.get("--font-text")).toMatch(/^"Figtree", "Readex Pro"/);
      expect([...SKIN.light, ...SKIN.dark].some((m) => m.has("--app-font-mono") || m.has("--font-mono") || m.has("--app-font-text"))).toBe(false);
    });

    it("holds the owner's accent to Arch's grounds: whatever is typed reads on them", () => {
      for (const typed of ["#ffcc00", "#3366ff", "#a83c62", "#f0f0f0", "#111111", "#7fd1b9"]) {
        const pair = holdOwnerTheme(ARCH_LOOK, { accent: typed }).accentPair!;
        const accent = pair[theme];
        for (const g of ["--accent-fg", "--bg", "--surface", "--surface-2", "--surface-3"]) {
          expect(contrast(accent, hex[g]!), `${typed} → ${accent} on ${g}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    });

    it("is the colours the theme layer holds an owner's accent to (`ARCH_LOOK`)", () => {
      for (const [name, value] of Object.entries(ARCH_LOOK.tokens[theme])) expect(value, `${theme} ${name}`).toBe(hex[name]);
      expect(ARCH_LOOK.accent[theme]).toBe(hex["--accent"]);
    });
  });
}

describe("Arch's dark theme", () => {
  it("gives the same values for the device's preference as for the guest's choice", () => {
    expect(SKIN.media.length).toBe(1);
    expect(SKIN.dark.length).toBe(1);
    expect(Object.fromEntries(SKIN.media[0]!)).toEqual(Object.fromEntries(SKIN.dark[0]!));
  });

  it("sets in dark every colour the light block sets, so no light value reaches a dark page", () => {
    const light = [...SKIN.light[0]!.keys()].filter((k) => !/^--(radius|font)-|^--scrim-|^--accent-(light|dark)$|^--lm-hero-|^--lm-ink-share$/.test(k));
    expect(light.filter((k) => !SKIN.dark[0]!.has(k))).toEqual([]);
  });
});

describe("Arch's faces", () => {
  const faces = facesOf(ID);

  it("names only families its own sheet serves, and generic keywords", () => {
    const served = new Set(faces.map((f) => `"${f.family}"`));
    const generic = new Set(["Georgia", "serif", "sans-serif", "system-ui"]);
    const light = measure(ID, "light").tokens;
    for (const t of ["--font-display", "--font-heading", "--font-text"]) {
      const stray = light.get(t)!.split(",").map((f) => f.trim()).filter((f) => !served.has(f) && !generic.has(f));
      expect(stray, t).toEqual([]);
    }
  });

  it("serves each face from its own file, swapped in, with its licence beside it", () => {
    expect(faces.length).toBe(7);
    for (const face of faces) {
      expect(face.url).toMatch(/^\/fonts\/arch\/[a-z0-9-]+\.woff2$/);
      expect(existsSync(join(process.cwd(), "public", face.url)), face.url).toBe(true);
      expect(face.display, face.url).toBe("swap");
    }
    for (const licence of ["OFL-InstrumentSerif.txt", "OFL-Figtree.txt", "OFL-ReadexPro.txt"]) {
      const text = readFileSync(join(process.cwd(), "public/fonts/arch", licence), "utf8");
      expect(text, licence).toContain("SIL Open Font License, Version 1.1");
    }
  });

  it("serves Readex Pro for Arabic letters only", () => {
    const arabic = faces.filter((f) => f.family === "Readex Pro");
    expect(arabic.length).toBe(1);
    expect(arabic[0]!.range).toMatch(/^U\+0600-06FF/);
    expect(arabic[0]!.range).not.toMatch(/U\+00|U\+01|U\+02/);
  });
});

describe("Arch's shape and faces", () => {
  it("keeps a card 20, a control 12, a chip 8 and the pill round", () => {
    const light = measure(ID, "light").tokens;
    expect(["--radius-card", "--radius-control", "--radius-chip", "--radius-pill"].map((r) => light.get(r))).toEqual(["20px", "12px", "8px", "999px"]);
  });

  it("sets its own accent pair, sage, with terracotta second", () => {
    expect(measure(ID, "light").hex["--accent"]).toBe("#3e5c49");
    expect(measure(ID, "dark").hex["--accent"]).toBe("#a8c6ae");
    expect(measure(ID, "light").hex["--accent-2"]).toBe("#d0835f");
    expect(measure(ID, "dark").hex["--accent-2"]).toBe("#e09a78");
  });

  it("serves Instrument Serif's one weight upright and italic (the word set apart), Latin and Latin Extended", () => {
    const serif = facesOf(ID).filter((f) => f.family === "Instrument Serif");
    expect(serif.map((f) => `${f.style} ${f.url.includes("-latin-ext-") ? "ext" : "latin"}`).sort()).toEqual(["italic ext", "italic latin", "normal ext", "normal latin"]);
  });

  it("wears faces no other app's skins wear", () => {
    for (const other of ["soft", "editorial"]) {
      const theirs = new Set(facesOf(other).map((f) => f.family));
      expect(facesOf(ID).filter((f) => theirs.has(f.family)).map((f) => f.family), other).toEqual([]);
    }
  });
});

describe("the worst pairs", () => {
  it("are printed, both themes", () => {
    const sorted = [...worst].sort((a, b) => a.ratio - b.ratio);
    const lines = (w: (typeof worst)[number]) => /border-control|ring/.test(w.pair);
    // The 3:1 pairs (a border, the ring) and the 4.5:1 pairs (words), each at its lowest.
    const lowest = [...sorted.filter(lines).slice(0, 3), ...sorted.filter((w) => !lines(w)).slice(0, 4)];
    // eslint-disable-next-line no-console
    console.log(lowest.map((w) => `arch ${w.theme} ${w.pair}: ${w.ratio.toFixed(2)}`).join("\n"));
    expect(lowest.length).toBeGreaterThan(0);
  });
});
