import { describe, expect, it } from "vitest";

import { LOCALE_TAGS } from "../../i18n/locales.ts";
import { pluralOrder } from "../../i18n/plural.ts";
import { EN, loadWords, say, type Word } from "./index.ts";
import { docOf, type DocFacts, type DocPage } from "./text-pages.ts";

const slots = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();
const FACTS: DocFacts = { hours: 24, hold: 15, notice: 2, window: 30, deposits: "Root Color ($50)", hasDeposits: true, currency: "USD" };
const PAGES: DocPage[] = ["help", "policy", "privacy", "terms"];

describe.each(LOCALE_TAGS.filter((l) => l !== "en-US"))("the customer pages in %s", (locale) => {
  it("has every word, with the same values and one form per plural category of the language", async () => {
    const words = await loadWords(locale);
    expect(Object.keys(words).sort()).toEqual(Object.keys(EN).sort());
    for (const word of Object.keys(EN) as Word[]) {
      const forms = words[word]!.split("|");
      expect(forms.length, word).toBe(EN[word].includes("|") ? pluralOrder(locale).length : 1);
      for (const form of forms) expect(slots(form), `${word}: ${form}`).toEqual([...new Set(slots(EN[word].split("|")[0]!))].sort());
    }
  });

  it("is translated, not English with a new label", async () => {
    const words = await loadWords(locale);
    // "Book {service}" is also the Danish, and "{line}: {services}." (the policy's leisure line) is only punctuation.
    const same = (Object.keys(EN) as Word[]).filter((w) => words[w] === EN[w] && EN[w].length > 12 && w !== "bookLabel" && w !== "law.leisureServices");
    expect(same).toEqual([]);
  });

  it("writes the four text pages with the studio's own figures", async () => {
    const words = await loadWords(locale);
    const t = (word: Word, params?: Record<string, string | number>) => say(words, locale, word, params);
    const english = (word: Word, params?: Record<string, string | number>) => say(EN, "en-US", word, params);
    for (const page of PAGES) {
      const doc = docOf(t, page, FACTS);
      expect(doc.items.length, page).toBe(docOf(english, page, FACTS).items.length);
      expect(doc.title, page).not.toBe("");
      for (const [heading, text] of doc.items) expect([heading, text].every((w) => w !== "" && !/\{\w+\}/.test(w)), page).toBe(true);
    }
    expect(JSON.stringify(docOf(t, "help", FACTS))).toContain("Root Color ($50)");
    expect(JSON.stringify(docOf(t, "policy", FACTS))).toContain("24");
    expect(JSON.stringify(docOf(t, "help", { ...FACTS, hasDeposits: false }))).not.toContain("Root Color ($50)");
  });
});

describe("a message with a count", () => {
  it("picks the language's own plural form", () => {
    expect(say(EN, "en-US", "fromReviews", { n: 1 })).toBe("from 1 review");
    expect(say(EN, "en-US", "fromReviews", { n: 223 })).toBe("from 223 reviews");
  });
});

describe("the words people changed in Adminium", () => {
  it("are read over the shipped ones, never over a locked word in a shipped language, and English stands under a language the server added", async () => {
    const de = await loadWords("de-DE");
    expect(say(de, "de-DE", "bookNow", {}, { bookNow: "Termin buchen" })).toBe("Termin buchen");
    expect(say(de, "de-DE", "textBox", {}, { textBox: "Etwas anderes" })).toBe(de["textBox"]);
    const sw = await loadWords("sw-KE");
    expect(sw).toBe(EN);
    expect(say(sw, "sw-KE", "bookNow", {}, { bookNow: "Weka nafasi" })).toBe("Weka nafasi");
    expect(say(sw, "sw-KE", "textBox", {}, { textBox: "Nitumie ujumbe" })).toBe("Nitumie ujumbe");
    expect(say(sw, "sw-KE", "signIn")).toBe(EN.signIn);
    // A key built at run time that names no word says nothing rather than show itself.
    expect(say(sw, "sw-KE", "no.such.word" as Word)).toBe("");
  });
});
