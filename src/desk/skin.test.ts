/**
 * The skin pane's draft, without drawing: read from the row, every field a
 * change, what can't be saved named, what "Make it live" writes (only what
 * changed, only what the install's row has), what Preview hands a guest tab.
 */
import { describe, expect, it } from "vitest";

import { THEME_COLUMNS } from "../customer/theme.ts";
import { changedParts, columnsOf, draftOf, hasProblems, previewOf, problemsOf, saveOf, takes, withSkin, type SkinDraft } from "./skin.ts";

/** A settings row as an updated install has it: every column there, empty. */
const ROW: Record<string, unknown> = { id: 1, studio_name: "Lumen Studio", skin: null, logo: null, ...Object.fromEntries(THEME_COLUMNS.map((c) => [c, null])) };
const ALL = takes(ROW);

const edit = (patch: Partial<SkinDraft>, from = draftOf(ROW)): SkinDraft => ({ ...from, ...patch });

describe("the draft", () => {
  it("reads an empty row as the skin's own, nothing changed and nothing to fix", () => {
    const d = draftOf(ROW);
    expect([d.skin, d.shape, d.headingFace, d.annOn, d.annLinkKind, d.contact, d.links]).toEqual(["studio", "", "", true, "", [], []]);
    expect(d.sections.map((s) => s.section)).toEqual(["hero", "services", "team", "visit", "reviews"]);
    expect(changedParts(d, d)).toEqual([]);
    expect(hasProblems(problemsOf(d))).toBe(false);
    expect(saveOf(d, d, ALL)).toEqual({});
  });

  it("reads what was saved back as it was typed", () => {
    const row = { ...ROW, skin: "arch", accent: "#3e5c49", shape: "round", heading_face: "figtree", home_sections: "visit,-team", announcement_on: false, announcement_text: "Closed Monday", announcement_link: "https://lumen.example/x", announcement_link_label: "Why", footer_contact: "A\nB", footer_links: "Instagram https://instagram.com/lumen" };
    const d = draftOf(row);
    expect([d.skin, d.colours.accent.light, d.shape, d.headingFace, d.annOn, d.annLinkKind, d.annAddress, d.contact, d.links]).toEqual(["arch", "#3e5c49", "round", "figtree", false, "address", "https://lumen.example/x", ["A", "B"], [{ network: "Instagram", url: "https://instagram.com/lumen" }]]);
    expect(d.sections.filter((s) => !s.shown).map((s) => s.section)).toEqual(["team"]);
    expect(draftOf({ ...ROW, announcement_link: "gift-cards" }).annLinkKind).toBe("gift-cards");
    // The draft writes back exactly what was saved: nothing changes on a save of nothing.
    expect(saveOf(d, draftOf(row), ALL)).toEqual({});
  });
});

describe("every field marks the pane changed (comp map CD55)", () => {
  const base = draftOf(ROW);
  const cases: [string, Partial<SkinDraft>][] = [
    ["skin", { skin: "soft" }],
    ["colours", { colours: { ...base.colours, bg: { light: "#fff8e6", dark: "" } } }],
    ["colours", { colours: { ...base.colours, accent: { light: "not a colour", dark: "" } } }],
    ["faces", { headingFace: "serif" }],
    ["shape", { shape: "square" }],
    ["sections", { sections: [...base.sections].reverse() }],
    ["sections", { sections: base.sections.map((s) => (s.section === "team" ? { ...s, shown: false } : s)) }],
    ["announcement", { annOn: false }],
    ["announcement", { annText: "Hello" }],
    ["announcement", { annLinkKind: "address", annAddress: "javascript:x" }],
    ["announcement", { annLabel: "Words" }],
    ["footer", { contact: ["Ring twice"] }],
    ["footer", { links: [{ network: "Instagram", url: "" }] }],
  ];
  for (const [part, patch] of cases) it(`${part}: ${JSON.stringify(patch).slice(0, 60)}`, () => expect(changedParts(edit(patch), base)).toEqual([part]));
});

describe("what can't be saved", () => {
  it("names a colour that is no hex, an announcement address or words that are missing, a footer link that is no https:", () => {
    const base = draftOf(ROW);
    const p = problemsOf(edit({ colours: { ...base.colours, surface: { light: "#ffffff", dark: "blue" } }, annLinkKind: "address", annAddress: "http://lumen.example", links: [{ network: "Instagram", url: "instagram.com/lumen" }, { network: "Facebook", url: "https://facebook.com/lumen" }] }));
    expect(p).toEqual({ colours: [{ colour: "surface", theme: "dark" }], annAddress: true, annLabel: false, links: [0] });
    expect(problemsOf(edit({ annLinkKind: "gift-cards" })).annLabel).toBe(true);
    expect(problemsOf(edit({ annLinkKind: "gift-cards", annLabel: "Gift cards" })).annLabel).toBe(false);
    expect(problemsOf(edit({ annLinkKind: "address", annAddress: "mailto:hello@lumen.example", annLabel: "Write" }))).toEqual({ colours: [], annAddress: false, annLabel: false, links: [] });
    // A short hex is a colour; an empty dark value is the skin's own.
    expect(problemsOf(edit({ colours: { ...base.colours, accent: { light: "#0a0", dark: "" } } })).colours).toEqual([]);
  });
});

describe("Make it live", () => {
  it("writes only what changed, as the columns keep it", () => {
    const base = draftOf(ROW);
    const d = edit({ skin: "editorial", colours: { ...base.colours, accent: { light: "#0D9488", dark: "" } }, shape: "round", sections: [...base.sections].reverse(), annText: " Gift  cards ", annLinkKind: "gift-cards", annLabel: "Gift cards", contact: ["  +1 503 555 0142 ", ""], links: [{ network: "Instagram", url: "https://instagram.com/lumen" }] });
    expect(saveOf(d, base, ALL)).toEqual({
      skin: "editorial",
      accent: "#0d9488",
      shape: "round",
      home_sections: "reviews,visit,team,services,hero",
      announcement_text: "Gift cards",
      announcement_link: "gift-cards",
      announcement_link_label: "Gift cards",
      footer_contact: "+1 503 555 0142",
      footer_links: "Instagram https://instagram.com/lumen",
    });
  });

  it("writes nothing the install's row does not have (V9)", () => {
    const old = { id: 1, studio_name: "Lumen Studio", skin: null, accent: null, accent_dark: null };
    const cols = takes(old);
    expect([...cols].sort()).toEqual(["accent", "accent_dark", "skin"]);
    const base = draftOf(old);
    expect(saveOf(edit({ skin: "arch", shape: "round", annText: "Hi", colours: { ...base.colours, accent: { light: "#ff6600", dark: "" } } }, base), base, cols)).toEqual({ skin: "arch", accent: "#ff6600" });
    expect(takes({ id: 1, studio_name: "Lumen Studio" }).size).toBe(0);
  });

  it("switches a face the new skin doesn't offer back to its own", () => {
    const d = withSkin(edit({ skin: "soft", headingFace: "pacifico", textFace: "nunito" }), "arch");
    expect([d.headingFace, d.textFace]).toEqual(["", ""]);
    expect(withSkin(edit({ headingFace: "serif" }), "editorial").headingFace).toBe("serif");
  });
});

describe("Preview", () => {
  it("hands the guest tab every column the install has, as the draft stands", () => {
    const base = draftOf(ROW);
    const values = previewOf(edit({ skin: "arch", annText: "Open late Thursday" }), ALL);
    expect(Object.keys(values.settings).sort()).toEqual(["skin", ...THEME_COLUMNS].sort());
    expect(values.settings["skin"]).toBe("arch");
    expect(values.settings["announcement_text"]).toBe("Open late Thursday");
    expect(values.lists).toEqual({});
    expect(Object.keys(previewOf(base, takes({ skin: null })).settings)).toEqual(["skin"]);
    expect(columnsOf(base)["skin"]).toBeNull();
  });
});
