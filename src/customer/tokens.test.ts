/**
 * EVERY COLOUR PAIR A SKIN IS HELD TO, MEASURED ON STUDIO'S OWN TOKENS.
 *
 * The guest's pages are on the shared token set the skin kit uses, and the kit
 * refuses a skin whose pairs read under AA. Studio is Bookings' built-in look,
 * so it is held to the same pairs here, in both themes, with the kit's own
 * arithmetic (`aaPairs`, `appAaPairs`):
 *
 *   - the text tokens on the four grounds, 4.5:1;
 *   - a control's edge and the focus ring on the four grounds, 3:1;
 *   - the accents' own words on them, 4.5:1;
 *   - each status tone on the kit's chip (the tone at 12% over --surface) and
 *     on Studio's own --*-soft, 4.5:1;
 *   - white on the photo scrim, over a white photo, 4.5:1;
 *   - Studio's own pairs (`STUDIO_PAIRS`): the accent on its soft fill, the
 *     words on the danger button, the stars beside their number.
 *
 * The values are read from the sheets themselves: `src/styles/tokens.css` (the
 * canonical mirror), then `src/customer/tokens.css` (Studio's), resolved as the
 * cascade resolves them (var, color-mix, rgba flattened onto the ground under
 * it). What it asserts is the number a guest sees.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { aaPairs, APP_TOKENS, appAaPairs, appFaceProblem, contrast, SKIN_TOKENS, type AppAaPair, type ResolvedTokens } from "@adminiumjs/skin-kit";
import { describe, expect, it } from "vitest";

import { STUDIO_LOOK } from "./brand.ts";

const FILES = ["src/styles/tokens.css", "src/customer/tokens.css"];
const SOURCE = FILES.map((f) => readFileSync(join(process.cwd(), f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "")).join("\n");

function declarationsIn(block: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1]!, m[2]!.replace(/\s+/g, " ").trim());
  return out;
}

/** Light: every top-level `:root` block, in order. Dark: those, then every `:root[data-theme="dark"]` block. */
function tokensFor(theme: "light" | "dark"): Map<string, string> {
  const table = new Map<string, string>();
  for (const m of SOURCE.matchAll(/(^|\n):root\s*\{([^}]*)\}/g)) for (const [k, v] of declarationsIn(m[2]!)) table.set(k, v);
  if (theme === "dark") for (const m of SOURCE.matchAll(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/g)) for (const [k, v] of declarationsIn(m[1]!)) table.set(k, v);
  return table;
}

/** Each file's dark values for the device's preference, and for the guest's choice. */
function darkBlocks(file: string): { media: Record<string, string>; chosen: Record<string, string> } {
  const css = readFileSync(join(process.cwd(), file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const media: Record<string, string> = {};
  const chosen: Record<string, string> = {};
  for (const m of css.matchAll(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/g)) for (const [k, v] of declarationsIn(m[1]!)) media[k] = v;
  for (const m of css.matchAll(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/g)) for (const [k, v] of declarationsIn(m[1]!)) chosen[k] = v;
  return { media, chosen };
}

type Rgba = { r: number; g: number; b: number; a: number };

function resolve(expr: string, tokens: Map<string, string>, seen = new Set<string>()): Rgba {
  const value = expr.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex !== null) {
    const h = hex[1]!.length === 3 ? [...hex[1]!].map((c) => c + c).join("") : hex[1]!;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  if (value === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const rgba = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(value);
  if (rgba !== null) return { r: Number(rgba[1]), g: Number(rgba[2]), b: Number(rgba[3]), a: rgba[4] === undefined ? 1 : Number(rgba[4]) };
  const mix = /^color-mix\(\s*in\s+srgb\s*,\s*(.+?)\s+([\d.]+)%\s*,\s*(.+?)\s*\)$/i.exec(value);
  if (mix !== null) {
    // Premultiplied, as CSS mixes: the hue of a colour mixed toward transparent stays.
    const a = resolve(mix[1]!, tokens, seen);
    const p = Number(mix[2]) / 100;
    const b = resolve(mix[3]!, tokens, seen);
    const alpha = a.a * p + b.a * (1 - p);
    if (alpha === 0) return { r: 0, g: 0, b: 0, a: 0 };
    const ch = (x: number, y: number) => (x * a.a * p + y * b.a * (1 - p)) / alpha;
    return { r: ch(a.r, b.r), g: ch(a.g, b.g), b: ch(a.b, b.b), a: alpha };
  }
  const ref = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(value);
  if (ref !== null) {
    const name = ref[1]!;
    if (seen.has(name)) throw new Error(`${name} refers to itself`);
    const next = tokens.get(name);
    if (next !== undefined) return resolve(next, tokens, new Set([...seen, name]));
    if (ref[2] !== undefined) return resolve(ref[2], tokens, seen);
    throw new Error(`no value for ${name}`);
  }
  throw new Error(`this test cannot resolve the colour “${value}”`);
}

function flatten(over: Rgba, under: Rgba): Rgba {
  return { r: over.r * over.a + under.r * (1 - over.a), g: over.g * over.a + under.g * (1 - over.a), b: over.b * over.a + under.b * (1 - over.a), a: 1 };
}

const hexOf = (c: Rgba): string => `#${[c.r, c.g, c.b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;

/** A list's items at the top level: a comma inside parentheses does not split. */
function topLevel(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let item = "";
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(item.trim());
      item = "";
    } else item += ch;
  }
  return [...out, item.trim()];
}

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const COLOURS = ["--bg", "--surface", "--surface-2", "--surface-3", "--border", "--border-strong", "--border-control", "--fg", "--fg-muted", "--fg-subtle", "--accent", "--accent-fg", "--accent-2", "--accent-2-fg", "--pos", "--warn", "--danger", "--info"];

/** A theme's colours as the page draws them: each flattened onto the page (a ground onto --bg, --bg onto white). */
function studioColours(theme: "light" | "dark"): { tokens: Map<string, string>; hex: Record<string, string>; color: (name: string) => Rgba; ground: (name: string) => Rgba } {
  const tokens = tokensFor(theme);
  const color = (name: string) => resolve(`var(${name})`, tokens);
  const page = flatten(color("--bg"), WHITE);
  const ground = (name: string) => flatten(color(name), name === "--bg" ? WHITE : page);
  const hex: Record<string, string> = {};
  for (const name of COLOURS) hex[name] = hexOf(ground(name));
  hex["--scrim-photo"] = tokens.get("--scrim-photo")!;
  return { tokens, hex, color, ground };
}

/**
 * Studio's own pairs, beyond the kit's, on Studio's own soft fills (`--accent-soft`, and the status softs, each
 * flattened onto --surface, named `studio --…-soft` apart from the kit's derived chips). `--accent` on `--accent-soft` is the selected pick, the "Deposit online" pill, a pack's
 * left sessions; the danger button's words; the stars beside their number (a graphic: 3:1).
 */
const STUDIO_PAIRS: AppAaPair[] = [
  { fg: "--accent", on: "studio --accent-soft", need: 4.5 },
  { fg: "--pos", on: "studio --pos-soft", need: 4.5 },
  { fg: "--warn", on: "studio --warn-soft", need: 4.5 },
  { fg: "--danger", on: "studio --danger-soft", need: 4.5 },
  { fg: "--info", on: "studio --info-soft", need: 4.5 },
  { fg: "--lm-on-danger", on: "--danger", need: 4.5 },
  { fg: "--lm-star", on: "--surface", need: 3 },
];

function resolved(): ResolvedTokens {
  const light = studioColours("light");
  const dark = studioColours("dark");
  const extra = (c: ReturnType<typeof studioColours>) => {
    const out: Record<string, string> = {};
    const surface = c.ground("--surface");
    // Named apart from the kit's derived chips (`--pos-soft` …), which `appAaPairs` works out over these.
    for (const n of ["--accent-soft", "--pos-soft", "--warn-soft", "--danger-soft", "--info-soft"]) out[`studio ${n}`] = hexOf(flatten(c.color(n), surface));
    for (const n of ["--lm-on-danger", "--lm-star"]) out[n] = hexOf(flatten(c.color(n), surface));
    return out;
  };
  return { light: { ...light.hex, ...extra(light) }, dark: { ...dark.hex, ...extra(dark) } };
}

describe("Studio's tokens, held to the kit's pairs", () => {
  const tokens = resolved();
  it("reads every pair the kit holds a skin to, in light and dark", () => {
    const low = aaPairs(tokens).filter((p) => p.ratio < p.need);
    expect(low.map((p) => `${p.theme} ${p.fg} on ${p.on} ${p.ratio.toFixed(2)} < ${String(p.need)}`)).toEqual([]);
  });
  it("reads Studio's own pairs, in light and dark", () => {
    const low = appAaPairs(tokens, STUDIO_PAIRS).filter((p) => p.ratio < p.need);
    expect(low.map((p) => `${p.theme} ${p.fg} on ${p.on} ${p.ratio.toFixed(2)} < ${String(p.need)}`)).toEqual([]);
    // Every pair was measured: none dropped for an unresolved colour.
    expect(appAaPairs(tokens, STUDIO_PAIRS)).toHaveLength(STUDIO_PAIRS.length * 2);
  });
  it("measured every pair: no colour token was left unresolved", () => {
    for (const theme of ["light", "dark"] as const) for (const n of COLOURS) expect(tokens[theme][n], `${theme} ${n}`).toMatch(/^#[0-9a-f]{6}$/);
  });
  it("draws white on the accent, as Studio's buttons and the contract button do", () => {
    expect(contrast(tokens.light["--accent-fg"]!, tokens.light["--accent"]!)).toBeGreaterThanOrEqual(4.5);
  });
});

/** Studio's team tints (the sample's), and the default a new person gets (`tables.ts`). */
const TINTS = [...(JSON.parse(readFileSync(join(process.cwd(), "src/sample/lumen-sample.json"), "utf8")) as { team: { tint: string }[] }).team.map((t) => t.tint), "#6f8bb0"];

for (const theme of ["light", "dark"] as const) {
  describe(`a team member's initials, ${theme}`, () => {
    const { tokens, color, ground } = studioColours(theme);
    const share = Number(/^(\d+)%$/.exec(tokens.get("--lm-ink-share")!)![1]);
    const tint = (hex: string): Rgba => resolve(hex, tokens);
    const mixed = (a: Rgba, b: Rgba, p: number): Rgba => ({ r: a.r * p + b.r * (1 - p), g: a.g * p + b.g * (1 - p), b: a.b * p + b.b * (1 - p), a: 1 });
    it.each(TINTS)("reads %s's initials at 4.5:1 on its avatar", (hex) => {
      // `.lm-avatar`: the tint at --lm-ink-share over --fg, on the tint at 18% over --surface.
      const ink = mixed(tint(hex), color("--fg"), share / 100);
      const on = mixed(tint(hex), ground("--surface"), 0.18);
      expect(contrast(hexOf(ink), hexOf(on))).toBeGreaterThanOrEqual(4.5);
    });
  });

  describe(`the shadows and the scrims, ${theme}`, () => {
    const { tokens, color } = studioColours(theme);
    it("keeps the shadow colour at .6 or under and draws every shadow in it", () => {
      expect(color("--shadow-color").a).toBeLessThanOrEqual(0.6);
      for (const s of ["--shadow", "--shadow-md", "--shadow-lg", "--lm-shadow-launcher"]) for (const layer of topLevel(tokens.get(s)!)) expect(layer, `${s}: ${layer}`).toMatch(/var\(--shadow-color\)/);
    });
    it("keeps the photo scrim at .6 or over", () => {
      expect(color("--scrim-photo").a).toBeGreaterThanOrEqual(0.6);
    });
  });
}

describe("the theme layer's copy of Studio", () => {
  it("holds an owner's accent over the same colours the sheets draw", () => {
    for (const theme of ["light", "dark"] as const) {
      const { hex, ground } = studioColours(theme);
      for (const [name, value] of Object.entries(STUDIO_LOOK.tokens[theme])) expect(value, `${theme} ${name}`).toBe(hex[name] ?? hexOf(ground(name)));
      expect(STUDIO_LOOK.accent[theme], `${theme} accent`).toBe(hex["--accent"]);
    }
  });
});

describe("the dark theme", () => {
  for (const file of FILES) {
    it(`${file} gives the same dark values for the device's preference as for the guest's choice`, () => {
      const { media, chosen } = darkBlocks(file);
      expect(media).toEqual(chosen);
    });
  }
});

describe("the shared names", () => {
  const light = tokensFor("light");
  it("defines every token a skin may set and every name the kit gives the app", () => {
    const names = [...SKIN_TOKENS, ...APP_TOKENS];
    expect(names.filter((n) => !light.has(n))).toEqual([]);
  });
  it("writes the colours a skin may set as #rrggbb where Studio adds them", () => {
    for (const t of ["--border-control", "--accent-2", "--accent-2-fg", "--scrim-fg"]) {
      expect(tokensFor("light").get(t), t).toMatch(/^#[0-9a-f]{6}$/);
      expect(tokensFor("dark").get(t), t).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
  it("names only served families, the Arabic faces a device may have and generic keywords in the app's own faces", () => {
    const allowed = new Set(['"Manrope"', '"JetBrains Mono"', '"IBM Plex Sans Arabic"', '"Noto Sans Arabic"', "system-ui", "sans-serif", "monospace"]);
    for (const t of ["--app-font-text", "--app-font-mono"]) {
      const value = light.get(t)!;
      expect(appFaceProblem(value), t).toBeNull();
      expect(value.split(",").map((f) => f.trim()).filter((f) => !allowed.has(f)), t).toEqual([]);
    }
  });
  it("keeps the type scale rising and the radii in the kit's grammar", () => {
    const px = (n: string) => Number(/^(\d+(?:\.\d+)?)px$/.exec(light.get(n)!)?.[1]);
    const scale = ["--text-2xs", "--text-xs", "--text-sm", "--text-md", "--text-base", "--text-lg", "--text-xl", "--text-2xl", "--text-3xl", "--text-4xl"].map(px);
    expect(scale.every((v, i) => i === 0 || v > scale[i - 1]!)).toBe(true);
    for (const r of ["--radius-card", "--radius-control", "--radius-chip", "--radius-pill"]) expect(light.get(r), r).toMatch(/^(\d{1,2}px|999px)$/);
  });
});
