// @vitest-environment happy-dom
/**
 * The words people changed in Adminium, read over the app's own.
 *
 * A side's config names where the changed words are and which languages the
 * server offers. The page then offers those languages (a language the server
 * added included, which the dashboard's language may now name), reads the
 * changed words of this side's parts once per language, lays them over the
 * shipped ones, falls back to English for a word nobody wrote, and never shows
 * a key. Plural forms are the language's own, as `Intl` names them. The legal
 * kit's lines are the kit's in its languages, and in an added one the words
 * written for them on the server, over the kit's English. Nothing named,
 * nothing changes and nothing is asked.
 */
import { BUTTON_WORDS, MODEL_FORM } from "@adminiumjs/legal-kit";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stepsOf } from "../customer/legal.tsx";
import { EN, loadWords, say } from "../customer/words/index.ts";
import { useDeskT } from "../desk/i18n/index.ts";
import { LOCKED } from "../legal/locked.ts";
import { lockedIn, modelFormIn } from "../legal/texts.ts";
import { I18nProvider, useI18n } from "./index.tsx";
import { isLocaleTag, nativeName, offeredTags, resolveLocale } from "./locales.ts";
import { pluralForm, pluralOrder } from "./plural.ts";
import { changedWords, partsOfSide, servedLanguages, setServedWords } from "./served.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SWAHILI = { tag: "sw-KE", name: "Kiswahili", dir: "ltr", plurals: ["one", "other"] };
const SHIPPED = ["en-US", "de-DE", "fr-FR", "da-DK", "cs-CZ", "ar-EG", "zh-CN", "zh-TW"].map((tag) => ({ tag, name: tag, dir: tag === "ar-EG" ? "rtl" : "ltr", plurals: [] }));

/** A server answering `_words/<part>/<tag>.json` from a table, counting what it was asked. */
function server(table: Record<string, Record<string, string>>) {
  const asked: string[] = [];
  const fetchImpl = vi.fn(async (url: string | URL | Request) => {
    const at = String(url);
    asked.push(at);
    const m = /_words\/([a-z]+)\/([^/?]+)\.json/.exec(at);
    const words = m === null ? undefined : table[`${m[1]}/${decodeURIComponent(m[2]!)}`];
    return words === undefined ? new Response("<!doctype html>", { status: 404 }) : Response.json(words);
  }) as unknown as typeof fetch;
  return { fetchImpl, asked };
}

afterEach(() => {
  setServedWords(null);
  vi.unstubAllGlobals();
});

describe("the config", () => {
  it("names nothing on an older server: the app's own eight languages, no words asked", async () => {
    setServedWords({ appName: "Bookings" });
    expect(servedLanguages()).toBeNull();
    expect(offeredTags()).toEqual(["en-US", "de-DE", "fr-FR", "cs-CZ", "da-DK", "zh-CN", "zh-TW", "ar-EG"]);
    const { fetchImpl, asked } = server({});
    expect(await changedWords("de-DE", { side: "customer", fetchImpl })).toEqual({ screens: {}, legal: {} });
    expect(asked).toEqual([]);
  });

  it("offers the server's languages in its order, with its name and direction, and drops a broken entry", () => {
    setServedWords({ languages: [SHIPPED[0], { tag: "sw_KE", name: "Kiswahili", dir: "ltr", plurals: ["one", "other"] }, { tag: 7 }, { tag: "de-DE", name: "Deutsch" }, { tag: "sw-KE" }] });
    expect(offeredTags()).toEqual(["en-US", "sw-KE", "de-DE"]);
    expect(nativeName("sw-KE")).toBe("Kiswahili");
    expect(isLocaleTag("sw-KE")).toBe(true);
    expect(isLocaleTag("fr-FR")).toBe(false);
    // The dashboard's language, as the desk takes it (`resolveLocale([hostLocale])`): an added one is kept.
    expect(resolveLocale(["sw_KE"])).toBe("sw-KE");
    expect(resolveLocale(["sw"])).toBe("sw-KE");
    expect(resolveLocale(["fr-FR"])).toBe("en-US");
  });

  it("serves a staff side its staff and shared parts, a customer side its customer and shared parts", () => {
    expect(partsOfSide("staff")).toEqual(["staff", "shared"]);
    expect(partsOfSide("customer")).toEqual(["customer", "shared"]);
    expect(partsOfSide(null)).toEqual([]);
  });

  it("asks each part of a language once, with the version, and takes a failed ask as no change", async () => {
    setServedWords({ translations: { v: 4, base: "/apps/bookings/customer/_words" } });
    const { fetchImpl, asked } = server({ "customer/de-DE": { bookNow: "Termin buchen" }, "legal/de-DE": { "buttons.book": "ignored by the kit" } });
    const first = await changedWords("de-DE", { side: "customer", fetchImpl });
    const again = await changedWords("de-DE", { side: "customer", fetchImpl });
    expect(again).toBe(first);
    expect(first.screens).toEqual({ bookNow: "Termin buchen" });
    expect(asked.sort()).toEqual([
      "/apps/bookings/customer/_words/customer/de-DE.json?v=4",
      "/apps/bookings/customer/_words/legal/de-DE.json?v=4",
      "/apps/bookings/customer/_words/shared/de-DE.json?v=4",
    ]);
  });
});

describe("a word", () => {
  it("takes the plural forms of the language it is written in, for any tag", () => {
    expect(pluralOrder("fr-FR")).toEqual(["one", "many", "other"]);
    expect(pluralOrder("cs-CZ")).toEqual(["one", "few", "many", "other"]);
    expect(pluralOrder("sw-KE")).toEqual(["one", "other"]);
    expect(pluralOrder("not a tag")).toEqual(["other"]);
    expect(pluralForm("{n} kitu|{n} vitu", 1, "sw-KE")).toBe("{n} kitu");
    expect(pluralForm("{n} kitu|{n} vitu", 3, "sw-KE")).toBe("{n} vitu");
    expect(pluralForm("{n} kus|{n} kusy|{n} kusu|{n} kusů", 1.5, "cs-CZ")).toBe("{n} kusu");
  });

  it("of a `|` English reads English's forms in a language the server added and nobody wrote", async () => {
    const sw = await loadWords("sw-KE");
    expect(say(sw, "sw-KE", "fromReviews", { n: 3 })).toBe("from 3 reviews");
    expect(say(sw, "sw-KE", "fromReviews", { n: 1 })).toBe("from 1 review");
  });
});

describe("the legal lines", () => {
  const own = { earlyRequired: EN["law.earlyRequired"], rightStays: EN["law.rightStays"] };

  it("are the kit's own in its languages, whatever was written on the server", () => {
    expect(lockedIn("de-DE", own, { "buttons.book": "Buchen und zahlen" }).bookPay).toBe("Zahlungspflichtig buchen");
    expect(lockedIn("de-DE", own).bookPay).toBe(BUTTON_WORDS["de-DE"].book);
    for (const tag of ["en-US", "de-DE", "fr-FR", "ar-EG"] as const) expect({ ...lockedIn(tag, { earlyRequired: LOCKED[tag].earlyRequired, rightStays: LOCKED[tag].rightStays }) }).toEqual(LOCKED[tag]);
  });

  it("read, in a language the server added, the words written there for the kit over its English", () => {
    const sw = lockedIn("sw-KE", own, { "buttons.book": "Weka nafasi na ulipe", "withdrawalButtons.start": "Ghairi mkataba" });
    expect([sw.bookPay, sw.buyPay, sw.cancelContract]).toEqual(["Weka nafasi na ulipe", BUTTON_WORDS["en-US"].buy, "Ghairi mkataba"]);
    expect(sw.earlyStart).toBe(LOCKED["en-US"].earlyStart);
    expect(modelFormIn("sw-KE").title).toBe(MODEL_FORM["en-US"].title);
    expect(modelFormIn("sw-KE", { "modelForm.title": "Fomu ya kujiondoa" }).title).toBe("Fomu ya kujiondoa");
    expect(modelFormIn("de-DE", { "modelForm.title": "Etwas" }).title).toBe(MODEL_FORM["de-DE"].title);
  });

  it("tell how the contract is made in English in a language the kit does not ship", () => {
    expect(stepsOf("book", "sw-KE")).toEqual(stepsOf("book", "en-US"));
  });
});

describe("the page", () => {
  let root: Root;
  let host: HTMLElement;
  let seen: ReturnType<typeof useI18n>;
  let desk: ReturnType<typeof useDeskT>;

  function Probe() {
    seen = useI18n();
    desk = useDeskT();
    return <p>{desk("nav.today")}</p>;
  }

  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it("opens in a language the server added, its changed words over English, and the legal kit's written words", async () => {
    const { fetchImpl } = server({ "staff/sw-KE": { "nav.today": "Leo" }, "legal/sw-KE": { "buttons.book": "Weka nafasi na ulipe" } });
    vi.stubGlobal("fetch", fetchImpl);
    vi.stubGlobal("navigator", { languages: ["sw-KE"], language: "sw-KE" });
    setServedWords({ translations: { v: 1, base: "/_words/" }, languages: [SHIPPED[0], SWAHILI] }, "staff");
    await changedWords("sw-KE");
    root = createRoot(host);
    await act(async () => root.render(<I18nProvider><Probe /></I18nProvider>));
    expect(seen.locale).toBe("sw-KE");
    expect(document.documentElement.getAttribute("lang")).toBe("sw-KE");
    expect(host.textContent).toBe("Leo");
    expect(seen.changed.legal).toEqual({ "buttons.book": "Weka nafasi na ulipe" });
    // A word nobody wrote in Swahili is the English, never its key.
    expect(desk("nav.calendar")).toBe("Calendar");
    expect(desk("today.count", {}, 2)).toBe("2 bookings today");
  });

  it("switches to a shipped language and back, each with its own words", async () => {
    const { fetchImpl } = server({ "staff/de-DE": { "nav.today": "Tagesansicht" } });
    vi.stubGlobal("fetch", fetchImpl);
    setServedWords({ translations: { v: 2, base: "/_words/" } }, "staff");
    root = createRoot(host);
    await act(async () => root.render(<I18nProvider><Probe /></I18nProvider>));
    await act(async () => seen.setLocale("de-DE"));
    expect(host.textContent).toBe("Tagesansicht");
    expect(desk("nav.calendar")).toBe("Kalender");
    await act(async () => seen.setLocale("en-US"));
    expect(host.textContent).toBe("Today");
  });
});
