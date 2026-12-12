/**
 * The customer pages' words, from `translations/customer/`: English in the
 * bundle, every other language the app ships loaded when it is asked for. The
 * pages' own words, the legal band's and pages' (`law.*`) and the four text
 * pages' (`docs.*`, `docs.ts`) are all here.
 *
 * Where a word comes from, first to last:
 *   1. the word people changed in Adminium for this language (`../../i18n/served.ts`,
 *      from Adminium 0.3.99), unless the folder locks it and the app ships the
 *      language (the box for texts, and Bookings' own legal lines);
 *   2. the word this app ships in that language;
 *   3. English. A key is never shown.
 *
 * A message with `|` has one form per plural category of its language, in
 * CLDR's order (`../../i18n/plural.ts`); `{n}` picks the form.
 */
import EN from "../../../translations/customer/en-US.json" with { type: "json" };
import INDEX from "../../../translations/index.json" with { type: "json" };
import { isShippedTag, type LocaleTag, type ShippedTag } from "../../i18n/locales.ts";
import { pluralForm } from "../../i18n/plural.ts";

/** A key of the customer pages' words: typed off the English, so a typo is a compile error. */
export type Word = keyof typeof EN;
/** One language's words, by key. */
export type Words = Readonly<Record<string, string>>;

export { EN };

const LOADERS: Partial<Record<ShippedTag, () => Promise<Words>>> = {
  "de-DE": () => import("../../../translations/customer/de-DE.json").then((m) => m.default),
  "fr-FR": () => import("../../../translations/customer/fr-FR.json").then((m) => m.default),
  "da-DK": () => import("../../../translations/customer/da-DK.json").then((m) => m.default),
  "cs-CZ": () => import("../../../translations/customer/cs-CZ.json").then((m) => m.default),
  "ar-EG": () => import("../../../translations/customer/ar-EG.json").then((m) => m.default),
  "zh-CN": () => import("../../../translations/customer/zh-CN.json").then((m) => m.default),
  "zh-TW": () => import("../../../translations/customer/zh-TW.json").then((m) => m.default),
};

/** A language's shipped words; English for English and for a language the server added. */
export const loadWords = async (locale: LocaleTag): Promise<Words> => (isShippedTag(locale) ? await LOADERS[locale]?.() : undefined) ?? EN;

/** The keys nobody may change on a server in a language the app ships (`translations/index.json`). */
const LOCKED: ReadonlySet<string> = new Set(INDEX.locked);

export type Params = Record<string, string | number>;
export type T = (word: Word, params?: Params) => string;

/** A word as written, and the language it is written in (its plural forms are that language's); null for no word. */
export function lookUp(words: Words, locale: LocaleTag, word: string, changed: Words = {}): { raw: string; tag: LocaleTag } | null {
  const edited = changed[word];
  if (edited !== undefined && edited !== "" && !(LOCKED.has(word) && isShippedTag(locale))) return { raw: edited, tag: locale };
  const own = words === EN ? undefined : words[word];
  if (own !== undefined && own !== "") return { raw: own, tag: locale };
  const english = (EN as Words)[word];
  return english === undefined ? null : { raw: english, tag: "en-US" };
}

/**
 * A message in a language (`words` are its shipped words, `changed` what people wrote over them), with its values in
 * and its plural form picked by `n`.
 */
export function say(words: Words, locale: LocaleTag, word: Word, params: Params = {}, changed: Words = {}): string {
  const found = lookUp(words, locale, word, changed);
  if (found === null) return "";
  let text = found.raw;
  if (text.includes("|")) text = pluralForm(text, Number(params["n"] ?? 0), found.tag);
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}
