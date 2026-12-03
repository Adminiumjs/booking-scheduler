/** The desk's words in the seven other languages. A key left out falls back to English, and the parity test lists it. */
import type { LocaleTag } from "../../i18n/index.tsx";
import type { en } from "./en.ts";
import { ar } from "./locales/ar-EG.ts";
import { cs } from "./locales/cs-CZ.ts";
import { da } from "./locales/da-DK.ts";
import { de } from "./locales/de-DE.ts";
import { fr } from "./locales/fr-FR.ts";
import { zhCN } from "./locales/zh-CN.ts";
import { zhTW } from "./locales/zh-TW.ts";
import { SKIN_WORDS } from "./skin.ts";

export const TRANSLATIONS: Partial<Record<LocaleTag, Partial<Record<keyof typeof en, string>>>> = {
  "de-DE": { ...de, ...SKIN_WORDS["de-DE"] },
  "fr-FR": { ...fr, ...SKIN_WORDS["fr-FR"] },
  "da-DK": { ...da, ...SKIN_WORDS["da-DK"] },
  "cs-CZ": { ...cs, ...SKIN_WORDS["cs-CZ"] },
  "ar-EG": { ...ar, ...SKIN_WORDS["ar-EG"] },
  "zh-CN": { ...zhCN, ...SKIN_WORDS["zh-CN"] },
  "zh-TW": { ...zhTW, ...SKIN_WORDS["zh-TW"] },
};
