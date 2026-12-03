/**
 * The studio's own accent on the guest pages: held to AA in both themes,
 * whatever is typed, and nothing at all while the studio keeps Studio's.
 */
import { contrast, mix } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import { brandCss, brandOf, STUDIO_LOOK } from "./brand.ts";

const none = { logo: null, accent: null, accentDark: null };

/** The values a rule sheet sets, by selector. */
function rules(css: string): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const m of css.matchAll(/([^{}]+?)\s*\{\s*([^{}]*?)\s*\}/g)) {
    const selector = m[1]!.replace(/^@media[^{]*\{\s*/, "").trim();
    out[selector] = Object.fromEntries([...m[2]!.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((d) => [d[1]!, d[2]!.trim()]));
  }
  return out;
}

describe("the studio's accent", () => {
  it("keeps Studio's own while the studio sets none, or sets no colour", () => {
    expect(brandCss(none)).toBeNull();
    expect(brandCss({ ...none, accent: "teal-ish" })).toBeNull();
    expect(brandCss({ ...none, accent: "#12" })).toBeNull();
  });

  it("reads the look's part of the settings row", () => {
    expect(brandOf({ accent: " #ff6600 ", accent_dark: "", logo: "x" }, "https://studio.example/p/1")).toEqual({ skin: null, logo: "https://studio.example/p/1", accent: "#ff6600", accentDark: null });
    expect(brandOf({ skin: "arch" }, null).skin).toBe("arch");
  });

  for (const typed of ["#ff6600", "#ffe14d", "#0d9488", "#000000", "#ffffff", "#7c3aed"]) {
    it(`holds ${typed} to AA in both themes: as words on every ground and its soft fill, and under its own words`, () => {
      const css = brandCss({ ...none, accent: typed });
      expect(css).not.toBeNull();
      const r = rules(css!);
      const pair = r[":root:root"]!;
      for (const theme of ["light", "dark"] as const) {
        const accent = pair[`--accent-${theme}`]!;
        const t = STUDIO_LOOK.tokens[theme];
        const words = r[`:root:root:root[data-theme="${theme}"]`]?.["--accent-fg"] ?? t["--accent-fg"]!;
        expect(contrast(words, accent), `${theme} words on the accent`).toBeGreaterThanOrEqual(4.5);
        for (const g of ["--bg", "--surface", "--surface-2", "--surface-3"]) expect(contrast(accent, t[g]!), `${theme} on ${g}`).toBeGreaterThanOrEqual(4.5);
        const soft = mix(accent, t["--surface-3"]!, theme === "light" ? 10 : 20);
        expect(contrast(accent, soft), `${theme} on its soft fill`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it("gives the dark theme its own accent when the studio sets one", () => {
    const r = rules(brandCss({ ...none, accent: "#0d9488", accentDark: "#5eead4" })!);
    expect(r[":root:root"]!["--accent-dark"]).toBe("#5eead4");
  });

  it("writes nothing but the accent's custom properties", () => {
    const css = brandCss({ ...none, accent: "#ffe14d" })!;
    const declared = [...css.matchAll(/\{([^{}]*)\}/g)].flatMap((b) => [...b[1]!.matchAll(/([\w-]+)\s*:/g)].map((d) => d[1]!));
    expect(declared.length).toBeGreaterThan(0);
    for (const name of declared) expect(name).toMatch(/^--accent-(light|dark|fg)$/);
  });
});
