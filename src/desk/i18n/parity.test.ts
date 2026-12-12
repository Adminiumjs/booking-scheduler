/**
 * Every language carries every key of the desk, with the same blanks to fill and one form per plural category of that
 * language. A key missing here would show English on a translated screen.
 */
import { describe, expect, it } from "vitest";

import { pluralOrder } from "../../i18n/plural.ts";
import { DESK_WORDS, en, makeDeskT, type DeskKey } from "./index.ts";

const keys = Object.keys(en) as DeskKey[];
const blanks = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort();
const OTHERS = Object.keys(DESK_WORDS).filter((tag) => tag !== "en-US") as (keyof typeof DESK_WORDS)[];

describe.each(OTHERS)("the desk in %s", (tag) => {
  const bundle = DESK_WORDS[tag];

  it("has every key and no other", () => {
    expect(keys.filter((key) => bundle[key] === undefined || bundle[key] === "")).toEqual([]);
    expect(Object.keys(bundle).filter((key) => !(key in en))).toEqual([]);
  });

  it("keeps the same blanks", () => {
    const wrong = keys.filter((key) => bundle[key] !== undefined && blanks(bundle[key]).join() !== blanks(en[key]).join());
    expect(wrong).toEqual([]);
  });

  it("has one form per plural category, and only where English counts", () => {
    const wrong = keys.filter((key) => {
      const text = bundle[key];
      if (text === undefined) return false;
      const forms = text.split("|").length;
      return en[key].includes("|") ? forms !== pluralOrder(tag).length : forms !== 1;
    });
    expect(wrong).toEqual([]);
  });

  it("fills a sentence with a count", () => {
    const t = makeDeskT(tag);
    expect(t("today.count", {}, 3)).toContain("3");
  });
});

describe("the words people changed in Adminium", () => {
  it("are read over the shipped ones, and English stands under a language the server added", () => {
    expect(makeDeskT("de-DE", { "nav.today": "Tagesansicht" })("nav.today")).toBe("Tagesansicht");
    expect(makeDeskT("de-DE")("nav.today")).toBe(DESK_WORDS["de-DE"]["nav.today"]);
    const sw = makeDeskT("sw-KE", { "nav.calendar": "Kalenda" });
    expect([sw("nav.calendar"), sw("nav.today")]).toEqual(["Kalenda", en["nav.today"]]);
    // English's own plural forms for an English word, whatever the page's language.
    expect(sw("today.count", {}, 1)).toBe(makeDeskT("en-US")("today.count", {}, 1));
    expect(makeDeskT("sw-KE")("no.such.key" as DeskKey)).toBe("");
  });
});
