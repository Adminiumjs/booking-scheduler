/**
 * The owner's theme layer as the settings row keeps it: read the same way for a
 * saved row, a preview's values and a row a release behind (no column at all).
 */
import { describe, expect, it } from "vitest";

import { buildManifest } from "../manifest/build.ts";
import { SETTINGS_SELECT } from "../manifest/public.ts";
import { announcementOf, announcementTarget, contactLinesOf, footerLinksOf, footerLinksText, HOME_SECTIONS, NEW_THEME_COLUMNS, ownerThemeOf, sectionsOf, sectionsText, shownSections, socialTarget, THEME_COLUMNS } from "./theme.ts";

describe("the theme layer's columns", () => {
  it("are settings columns, every one empty by default and served to the guest pages", () => {
    const manifest = buildManifest() as { requiredSchema: { tables: { ref: string; columns: { ref: string; nullable?: boolean; default?: unknown; label?: Record<string, string> }[] }[] } };
    const settings = manifest.requiredSchema.tables.find((t) => t.ref === "settings")!.columns;
    for (const column of THEME_COLUMNS) {
      const col = settings.find((c) => c.ref === column);
      expect(col, column).toBeDefined();
      expect([col!.nullable, col!.default], column).toEqual([true, undefined]);
      // Readable in all eight languages.
      expect(Object.keys(col!.label ?? {}).sort(), column).toEqual(["ar-EG", "cs-CZ", "da-DK", "de-DE", "en-US", "fr-FR", "zh-CN", "zh-TW"]);
      expect(SETTINGS_SELECT, column).toContain(column);
    }
    expect(NEW_THEME_COLUMNS).not.toContain("accent");
  });
});

describe("a row a release behind", () => {
  it("reads as no theme at all", () => {
    expect(Object.values(ownerThemeOf({})).every((v) => v === null)).toBe(true);
    expect(shownSections(undefined)).toEqual([...HOME_SECTIONS]);
    expect(announcementOf({})).toBeNull();
    expect([contactLinesOf(undefined), footerLinksOf(undefined)]).toEqual([[], []]);
  });
});

describe("the home page's sections", () => {
  it("are every section once, in the owner's order, the rest after in Studio's", () => {
    expect(sectionsOf("reviews,-team,hero")).toEqual([
      { section: "reviews", shown: true },
      { section: "team", shown: false },
      { section: "hero", shown: true },
      { section: "services", shown: true },
      { section: "visit", shown: true },
    ]);
    expect(shownSections("reviews,-team,hero")).toEqual(["reviews", "hero", "services", "visit"]);
    // Junk, repeats and unknown sections are left out.
    expect(shownSections(" hero , hero, -nope, <b>, -visit,,")).toEqual(["hero", "services", "team", "reviews"]);
  });

  it("are kept as a short line, or nothing while they are Studio's own", () => {
    expect(sectionsText(sectionsOf(""))).toBeNull();
    expect(sectionsText(sectionsOf("hero,services,team,visit,reviews"))).toBeNull();
    expect(sectionsText(sectionsOf("reviews,-team"))).toBe("reviews,-team,hero,services,visit");
    expect(sectionsOf(sectionsText(sectionsOf("visit,-hero"))!)).toEqual(sectionsOf("visit,-hero"));
  });
});

describe("the announcement", () => {
  it("is one line of the owner's words while written and not switched off", () => {
    expect(announcementOf({ announcement_text: "  Gift cards\nfor any service  " })).toEqual({ text: "Gift cards for any service", link: null });
    expect(announcementOf({ announcement_text: "Closed Monday", announcement_on: false })).toBeNull();
    expect(announcementOf({ announcement_text: "Closed Monday", announcement_on: 0 })).toBeNull();
    expect(announcementOf({ announcement_text: "Closed Monday", announcement_on: 1 })).toEqual({ text: "Closed Monday", link: null });
    expect(announcementOf({ announcement_text: "   ", announcement_on: true })).toBeNull();
  });

  it("links one of the studio's pages, or an https: or mailto: address, with words, and nothing else", () => {
    const with_ = (link: string, label = "Gift cards") => announcementOf({ announcement_text: "Gift cards", announcement_link: link, announcement_link_label: label })?.link ?? null;
    expect(with_("gift-cards")).toEqual({ label: "Gift cards", to: "gift-cards" });
    expect(with_("https://lumen.example/gifts")).toEqual({ label: "Gift cards", to: "https://lumen.example/gifts" });
    expect(with_("mailto:hello@lumen.example")).toEqual({ label: "Gift cards", to: "mailto:hello@lumen.example" });
    for (const bad of ["javascript:alert(1)", "//evil.example", "http://lumen.example", "terms", "withdraw", "account", "/gift-cards", "data:text/html,x"]) expect(with_(bad), bad).toBeNull();
    expect(with_("gift-cards", "  ")).toBeNull();
    expect(announcementTarget("book")).toBe("book");
  });
});

describe("the footer's own lines", () => {
  it("keeps four contact lines, plain words each", () => {
    expect(contactLinesOf("Alder Lane 4\n\n  Portland   OR \nA\nB\nC")).toEqual(["Alder Lane 4", "Portland OR", "A", "B"]);
  });

  it("keeps a known network and an https: address per line, and nothing else", () => {
    const typed = ["Instagram https://instagram.com/lumen", "Mastodon https://mastodon.social/@lumen", "Facebook http://facebook.com/lumen", "MySpace https://myspace.com/lumen", "Pinterest javascript:alert(1)", "LinkedIn", "Instagram   https://instagram.com/second"].join("\n");
    expect(footerLinksOf(typed)).toEqual([
      { network: "Instagram", to: "https://instagram.com/lumen" },
      { network: "Mastodon", to: "https://mastodon.social/@lumen" },
      { network: "Instagram", to: "https://instagram.com/second" },
    ]);
    expect(socialTarget("mailto:a@b.example")).toBeNull();
    expect(footerLinksText([{ network: "Instagram", url: " https://instagram.com/lumen " }, { network: "Facebook", url: "" }])).toBe("Instagram https://instagram.com/lumen");
    expect(footerLinksText([])).toBeNull();
  });
});
