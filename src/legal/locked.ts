/**
 * The locked lines in the eight languages the app ships, for what is written
 * once for all of them: the e-mails' (`../manifest/emails-legal.ts`) and the
 * tests'. Bookings' own two lines come from `translations/customer/`, the kit's
 * from the kit (`./texts.ts`). The customer pages read theirs through their own
 * words instead, so their bundle carries one language at a time.
 */
import ar from "../../translations/customer/ar-EG.json" with { type: "json" };
import cs from "../../translations/customer/cs-CZ.json" with { type: "json" };
import da from "../../translations/customer/da-DK.json" with { type: "json" };
import de from "../../translations/customer/de-DE.json" with { type: "json" };
import en from "../../translations/customer/en-US.json" with { type: "json" };
import fr from "../../translations/customer/fr-FR.json" with { type: "json" };
import zhCN from "../../translations/customer/zh-CN.json" with { type: "json" };
import zhTW from "../../translations/customer/zh-TW.json" with { type: "json" };
import { LOCALES, type Tag } from "../manifest/labels.ts";
import { lockedIn, type Locked } from "./texts.ts";

const PAGES: Record<Tag, Readonly<Record<string, string>>> = { "en-US": en, "de-DE": de, "fr-FR": fr, "da-DK": da, "cs-CZ": cs, "ar-EG": ar, "zh-CN": zhCN, "zh-TW": zhTW };

export const LOCKED: Record<Tag, Locked> = Object.fromEntries(
  LOCALES.map((tag) => [tag, lockedIn(tag, { earlyRequired: PAGES[tag]["law.earlyRequired"]!, rightStays: PAGES[tag]["law.rightStays"]! })]),
) as Record<Tag, Locked>;
