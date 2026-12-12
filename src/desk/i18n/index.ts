/**
 * The desk's words, from `translations/staff/`, in the eight languages, kept
 * apart from the customer side's so the two never meet. English defines the
 * keys.
 *
 * Where a word comes from, first to last:
 *   1. the word people changed in Adminium for this language (`../../i18n/served.ts`,
 *      from Adminium 0.3.99);
 *   2. the word this app ships in that language;
 *   3. English. A key is never shown.
 *
 * A count picks its plural by `|`: one form per plural category of the word's
 * language, in CLDR's order (`../../i18n/plural.ts`). In a right-to-left page
 * a filled-in value is isolated, so a name or a figure keeps its own direction
 * inside the sentence.
 */
import { useMemo } from "react";

import ar from "../../../translations/staff/ar-EG.json" with { type: "json" };
import cs from "../../../translations/staff/cs-CZ.json" with { type: "json" };
import da from "../../../translations/staff/da-DK.json" with { type: "json" };
import de from "../../../translations/staff/de-DE.json" with { type: "json" };
import en from "../../../translations/staff/en-US.json" with { type: "json" };
import fr from "../../../translations/staff/fr-FR.json" with { type: "json" };
import zhCN from "../../../translations/staff/zh-CN.json" with { type: "json" };
import zhTW from "../../../translations/staff/zh-TW.json" with { type: "json" };
import { useI18n } from "../../i18n/index.tsx";
import { dirFor, isShippedTag, type LocaleTag, type ShippedTag } from "../../i18n/locales.ts";
import { pluralForm } from "../../i18n/plural.ts";

export { en };

export type DeskKey = keyof typeof en;
export type DeskT = (key: DeskKey, params?: Record<string, string | number>, count?: number) => string;

type Words = Readonly<Record<string, string>>;

/** The desk's words in every language the app ships. A language the server added has none here: it reads English under its changed words. */
export const DESK_WORDS: Record<ShippedTag, Words> = { "en-US": en, "de-DE": de, "fr-FR": fr, "da-DK": da, "cs-CZ": cs, "ar-EG": ar, "zh-CN": zhCN, "zh-TW": zhTW };

/** A word as written, and the language it is written in (its plural forms are that language's); null for no word. */
export function lookUpDesk(key: string, locale: LocaleTag, changed: Words = {}): { raw: string; tag: LocaleTag } | null {
  const edited = changed[key];
  if (edited !== undefined && edited !== "") return { raw: edited, tag: locale };
  const own = isShippedTag(locale) ? DESK_WORDS[locale][key] : undefined;
  if (own !== undefined && own !== "") return { raw: own, tag: locale };
  const english = (en as Words)[key];
  return english === undefined ? null : { raw: english, tag: "en-US" };
}

/** The desk's words in a language, with what people changed for it (`changed`, by key) laid over them. */
export function makeDeskT(locale: LocaleTag, changed: Words = {}): DeskT {
  const rtl = dirFor(locale) === "rtl";
  return (key, params, count) => {
    const found = lookUpDesk(key, locale, changed);
    let raw = found?.raw ?? "";
    if (count !== undefined && found !== null && raw.includes("|")) raw = pluralForm(raw, count, found.tag);
    const all = count === undefined ? params : { count, ...params };
    if (all === undefined) return raw;
    return raw.replace(/\{(\w+)\}/g, (whole: string, name: string) => {
      if (!(name in all)) return whole;
      const value = String(all[name]);
      return rtl ? `⁨${value}⁩` : value;
    });
  };
}

export function useDeskT(): DeskT {
  const { locale, changed } = useI18n();
  return useMemo(() => makeDeskT(locale, changed.screens), [locale, changed]);
}
