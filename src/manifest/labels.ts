/**
 * Every word the manifest shows a person, in the eight languages the app
 * ships.
 *
 * The manifest is written in English (`tables.ts`, `pages.ts` …) and each
 * English label is looked up in the folder Adminium reads, the `manifest`
 * part of `translations/` (one file per language, keyed by the English
 * label), when `manifest.json` is written: the build writes it, and
 * `manifest-drift.test.ts` fails when the two differ. A word is changed in the
 * folder. A label with no entry there is written in English alone and listed
 * by `untranslated()`; the drift test holds that list to what it was, so a new
 * label cannot slip in untranslated once the words are in.
 *
 * One English may need a different word where it sits: the folder keys that
 * one `English#place` (`From the waiting list#table:bookings.shown_from_list`),
 * as Adminium reads a label that differs by place, and the manifest asks for
 * it there (`l(english, place)`). Each place gets its own word.
 */
import ar from "../../translations/manifest/ar-EG.json" with { type: "json" };
import cs from "../../translations/manifest/cs-CZ.json" with { type: "json" };
import da from "../../translations/manifest/da-DK.json" with { type: "json" };
import de from "../../translations/manifest/de-DE.json" with { type: "json" };
import en from "../../translations/manifest/en-US.json" with { type: "json" };
import fr from "../../translations/manifest/fr-FR.json" with { type: "json" };
import zhCn from "../../translations/manifest/zh-CN.json" with { type: "json" };
import zhTw from "../../translations/manifest/zh-TW.json" with { type: "json" };

export const LOCALES = ["en-US", "de-DE", "fr-FR", "da-DK", "cs-CZ", "ar-EG", "zh-CN", "zh-TW"] as const;
export type Tag = (typeof LOCALES)[number];
export type Labels = { "en-US": string } & Partial<Record<Exclude<Tag, "en-US">, string>>;

/** The seven languages beside English, as a translation carries them. */
export type Translation = Record<Exclude<Tag, "en-US">, string>;

type Words = Readonly<Record<string, string>>;

/** The English labels the folder has, and each other language's words for them, in `LOCALES`' order. */
const ENGLISH: Words = en;
const WORDS: Readonly<Record<Exclude<Tag, "en-US">, Words>> = { "de-DE": de, "fr-FR": fr, "da-DK": da, "cs-CZ": cs, "ar-EG": ar, "zh-CN": zhCn, "zh-TW": zhTw };

/** English labels asked for while writing that have no translation yet. */
const missing = new Set<string>();

/** The places the manifest asked for a label at, by the folder's key (`English#place`). */
const placed = new Set<string>();

/**
 * One label in every language it has; at `place` (`table:bookings.shown_from_list`), the words the folder keys
 * `English#place`, which must be there.
 */
export function l(label: string, place?: string): Labels {
  const key = place === undefined ? label : `${label}#${place}`;
  if (place !== undefined) {
    if (ENGLISH[key] !== label) throw new Error(`translations/manifest has no "${key}" for "${label}".`);
    placed.add(key);
  }
  if (ENGLISH[key] === undefined) {
    missing.add(label);
    return { "en-US": label };
  }
  const out: Labels = { "en-US": label };
  for (const tag of LOCALES) {
    if (tag === "en-US") continue;
    const word = WORDS[tag][key];
    if (word !== undefined) out[tag] = word;
  }
  return out;
}

/** The folder's place-keyed labels the manifest never asked for at their place, sorted: each is a word nobody sees. */
export function unplaced(): string[] {
  return Object.keys(ENGLISH).filter((key) => ENGLISH[key] !== key && !placed.has(key)).sort();
}

/** A page's other seven titles, keyed as `titles` wants them. */
export function titles(en: string): Partial<Translation> {
  const { "en-US": _en, ...rest } = l(en);
  return rest;
}

/** Every English label asked for that has no translation, sorted. */
export function untranslated(): string[] {
  return [...missing].sort();
}
