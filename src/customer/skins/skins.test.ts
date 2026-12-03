/**
 * THE BUILT-IN SKINS: which one the page wears, what each draws, and what
 * none of them may reach.
 *
 *   - the studio's choice, Studio when it chose none or something unknown; the
 *     demo's `?skin=` only in the demo build;
 *   - Studio keeps its id and draws every slot itself (N5); each other skin
 *     draws the slots its comp redraws, and never the help page's text;
 *   - no skin rule reaches an embedded frame (CD48): a rule on the page's own
 *     blocks is written for `.lm-root:not([data-embed])`, and a skin's own
 *     classes are drawn only by its slots, which no frame draws;
 *   - no skin rule touches the contract button, the legal band, "Cancel a
 *     contract", the model form or a frame's foot (CD32–34): they stay the app's;
 *   - the settings offer exactly these skins, Studio first.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { TABLES } from "../../manifest/tables.ts";
import { DEMO } from "../../surface.ts";
import { SLOT_IDS } from "../skin/props.ts";
import { isSkinId, SKIN_IDS, skinFor, skinOf } from "./index.ts";

const PREFIX: Record<string, string> = { soft: "sf-", editorial: "ed-", arch: "ar-" };
const css = (id: string) => readFileSync(join(process.cwd(), `src/customer/skins/${id}/${id}.css`), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Every rule's selectors in a sheet, `@font-face` and `@import` aside, each selector of a list apart. */
function selectors(id: string): string[] {
  const out: string[] = [];
  for (const m of css(id).matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    const head = m[1]!.trim().split("\n").at(-1)!.trim();
    if (head.startsWith("@") || head === "") continue;
    for (const one of head.split(/,(?![^(]*\))/)) out.push(one.trim());
  }
  return out;
}

describe("the skin the page wears", () => {
  it("is the studio's choice, or Studio", () => {
    expect(skinOf("arch", "")).toBe("arch");
    expect(skinOf("soft", "")).toBe("soft");
    expect(skinOf(null, "")).toBe("studio");
    expect(skinOf("poster", "")).toBe("studio");
    expect(skinOf(42, "")).toBe("studio");
  });

  it("takes the address's skin only in the demo, and only one the page has", () => {
    expect(skinOf("soft", "?skin=arch")).toBe(DEMO ? "arch" : "soft");
    expect(skinOf("soft", "?skin=off")).toBe("soft");
    expect(skinOf(null, "?skin=poster")).toBe("studio");
  });

  it("knows its ids", () => {
    expect(SKIN_IDS).toEqual(["studio", "soft", "editorial", "arch"]);
    expect(isSkinId("editorial")).toBe(true);
    expect(isSkinId("look")).toBe(false);
  });
});

describe("what each skin draws", () => {
  it("leaves Studio's own drawings and sheet as they are", () => {
    expect(skinFor("studio").drawings).toEqual({});
    expect(skinFor("studio").sheet).toBeUndefined();
  });

  for (const id of ["soft", "editorial", "arch"] as const) {
    it(`${id} draws every slot of the home page and the chrome, never the help page's text`, () => {
      const drawn = Object.keys(skinFor(id).drawings).sort();
      // Soft draws the announcement as Studio does, on the second accent; Editorial and Arch on the page's ground.
      expect(drawn).toEqual(SLOT_IDS.filter((s) => s !== "page.text" && (s !== "announcement" || id !== "soft")).sort());
      expect(skinFor(id).sheet).toBeTypeOf("function");
    });
  }

  it("draws the announcement above the header, but for Arch, below it (its comp)", () => {
    expect(SKIN_IDS.map((id) => skinFor(id).announcement ?? "above")).toEqual(["above", "above", "above", "below"]);
  });
});

describe("the skins' sheets", () => {
  for (const id of ["soft", "editorial", "arch"]) {
    const all = selectors(id);

    it(`${id}: scopes every rule to the skin`, () => {
      expect(all.length).toBeGreaterThan(50);
      expect(all.filter((s) => !s.startsWith(`:root[data-skin="${id}"] `))).toEqual([]);
    });

    it(`${id}: reaches the page's own blocks only outside a frame (CD48)`, () => {
      // A rule is on the skin's own classes (drawn by its slots only, and no frame draws a slot), or written for a page that is no frame.
      const own = new RegExp(`\\.${PREFIX[id]!}`);
      expect(all.filter((s) => !own.test(s) && !s.includes(".lm-root:not([data-embed])"))).toEqual([]);
      expect(all.some((s) => s.includes("[data-embed") && !s.includes(":not([data-embed])"))).toBe(false);
    });

    it(`${id}: never touches the contract button, the legal band, "Cancel a contract", the model form or a frame's foot`, () => {
      const locked = /kit-contract|lm-contract|data-kit-contract|lm-band|data-legal-band|data-kit-band|lm-model|data-model-form|lm-frame|lm-legal|lm-launcher|lm-sheet/;
      // A rule may say it leaves one out (`:not(.lm-contract)`); it may never name one.
      expect(all.filter((s) => locked.test(s.replace(/:not\([^)]*\)/g, "")))).toEqual([]);
    });

    it(`${id}: sets no token outside its tokens.css`, () => {
      expect(css(id).replace(/@font-face\s*\{[^}]*\}/g, "")).not.toMatch(/(^|[\s;{])--[\w-]+\s*:/);
    });
  }
});

describe("the settings' choice", () => {
  it("offers Studio and the three skins, each named, empty being Studio", () => {
    const settings = TABLES.find((t) => t.ref === "settings")!;
    const column = settings.columns.find((c) => c.ref === "skin")!;
    expect(column.type).toBe("enum");
    expect(column.enum).toEqual([...SKIN_IDS]);
    expect(column.nullable).toBe(true);
  });
});
