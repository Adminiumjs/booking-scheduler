/**
 * The words `surface.json` carries, in the eight languages: the desk's section
 * names from its own words (`translations/staff/`), and the two that belong to
 * the app as a whole.
 * Read by the Vite config, so it imports nothing that needs a browser.
 */
import ar from "../translations/staff/ar-EG.json" with { type: "json" };
import cs from "../translations/staff/cs-CZ.json" with { type: "json" };
import da from "../translations/staff/da-DK.json" with { type: "json" };
import de from "../translations/staff/de-DE.json" with { type: "json" };
import en from "../translations/staff/en-US.json" with { type: "json" };
import fr from "../translations/staff/fr-FR.json" with { type: "json" };
import zhCN from "../translations/staff/zh-CN.json" with { type: "json" };
import zhTW from "../translations/staff/zh-TW.json" with { type: "json" };

const own: Record<string, { "app.name": string; "nav.site": string }> = {
  "en-US": { "app.name": "Bookings", "nav.site": "Booking site" },
  "de-DE": { "app.name": "Buchungen", "nav.site": "Buchungsseite" },
  "fr-FR": { "app.name": "Réservations", "nav.site": "Site de réservation" },
  "da-DK": { "app.name": "Bookinger", "nav.site": "Bookingside" },
  "cs-CZ": { "app.name": "Rezervace", "nav.site": "Rezervační stránka" },
  "ar-EG": { "app.name": "الحجوزات", "nav.site": "موقع الحجز" },
  "zh-CN": { "app.name": "预约", "nav.site": "预约网站" },
  "zh-TW": { "app.name": "預約", "nav.site": "預約網站" },
};

const desk: Record<string, Readonly<Record<string, string>>> = { "en-US": en, "de-DE": de, "fr-FR": fr, "da-DK": da, "cs-CZ": cs, "ar-EG": ar, "zh-CN": zhCN, "zh-TW": zhTW };

export const SURFACE_MESSAGES: Record<string, Record<string, string>> = Object.fromEntries(
  Object.keys(own).map((tag) => [tag, { ...(desk[tag] as Record<string, string>), ...own[tag] }]),
);
