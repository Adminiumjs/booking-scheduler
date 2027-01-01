/**
 * How the desk writes money, days and times: in the reader's language, on the
 * studio's clock (the connection's zone, never the device's). Money is whole
 * dollars when it is whole (BN-06). Every value is one Adminium stored.
 */
import { useMemo } from "react";

import { useI18n } from "../i18n/index.tsx";
import { useEnv } from "./env.tsx";
import { instantOf } from "./time.ts";
import { num, text } from "./wire.ts";

export interface Fmt {
  money(value: unknown): string;
  /** "Tue 15 Sep", from a day or a moment on the studio's clock. */
  day(value: unknown): string;
  /** "10 AM", "1:30 PM", from a moment or an `HH:MM`. */
  time(value: unknown): string;
  /** "10–11 AM", "9 AM–5 PM". */
  range(from: unknown, to: unknown): string;
  dayTime(value: unknown): string;
  number(value: number): string;
}

const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^\d{2}:\d{2}$/;

/** The decimals of a currency's smallest coin: 2 for dollars, none for yen, 3 for Kuwaiti dinars. */
export const coinDigits = (currency: string): number => new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;

/**
 * A sum as somebody typed it, as Adminium takes it ("1250.5"); null for what is no sum in this currency. The comma and the
 * point both stand for either thing: the last of two kinds is the decimal one, and one alone is too, unless exactly three
 * digits follow it and the currency has no thousandths. Arabic and full-width digits count as digits.
 */
export const amountTyped = (value: string, currency: string): string | null => numberTyped(value, coinDigits(currency));

/** A tax rate as somebody typed it, in percent ("8,875" is 8.875); null for what is none: below 0, above 50, past three decimals. */
export function percentTyped(value: string): string | null {
  const typed = numberTyped(value, 3);
  return typed !== null && Number(typed) <= RATE_MAX ? typed : null;
}
export const RATE_MAX = 50;

/** A number with at most so many decimals, by the rules of `amountTyped`. */
function numberTyped(value: string, places: number): string | null {
  // A minus is a slip, not something to leave out: -7 is not 7.
  if (/[-\u2212\u2010-\u2013\uff0d]/.test(value)) return null;
  const plain = value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/[０-９]/g, (d) => String(d.charCodeAt(0) - 0xff10))
    .replace(/[٫．]/g, ".")
    .replace(/[٬،，]/g, ",")
    .replace(/[^0-9.,]/g, "");
  const marks = plain.replace(/[0-9]/g, "");
  const last = marks.at(-1);
  let point = -1;
  if (last !== undefined) {
    const at = plain.lastIndexOf(last);
    const after = plain.length - at - 1;
    const alone = marks.length === 1;
    if (alone ? after !== 3 || places === 3 || /^0*$/.test(plain.slice(0, at)) : marks.indexOf(last) === marks.length - 1) point = at;
  }
  const whole = point === -1 ? plain : plain.slice(0, point);
  const cents = point === -1 ? "" : plain.slice(point + 1);
  // A thousands mark stands before three digits, or it is a slip.
  if (/[.,]/.test(whole) && !/^\d{1,3}([.,]\d{3})+$/.test(whole)) return null;
  const digits = whole.replace(/[.,]/g, "");
  if (digits + cents === "" || cents.length > places) return null;
  return `${digits.replace(/^0+(?=\d)/, "") || "0"}${cents === "" ? "" : `.${cents}`}`;
}

/** What may stand in a field for a sum while it is typed: digits of any script, a comma, a point. */
export const amountKeys = (value: string): string => value.replace(/[^0-9٠-٩۰-۹０-９.,٫٬،．，]/g, "");

export function makeFmt(locale: string, zone: string, currency: string): Fmt {
  const whole = new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const digits = coinDigits(currency);
  const cents = new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits });
  const numF = new Intl.NumberFormat(locale);
  const dayF = (timeZone: string) => new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone });
  const isEn = locale.startsWith("en");
  const hourF = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: zone, ...(isEn ? { hour12: true } : {}) });
  const spellDay = (date: Date, timeZone: string): string => {
    const f = dayF(timeZone);
    if (!isEn) return f.format(date);
    const parts = f.formatToParts(date);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
    return `${get("weekday")} ${get("day")} ${get("month")}`;
  };
  const instant = (value: unknown): Date | null => {
    if (typeof value === "number") return new Date(value);
    const t = text(value);
    if (t === null) return null;
    if (CLOCK.test(t)) return new Date(instantOf("2026-01-15", t, zone));
    const at = Date.parse(t);
    return Number.isNaN(at) ? null : new Date(at);
  };
  /** English drops ":00" ("10 AM"); other languages keep their own form. */
  const time = (value: unknown): string => {
    const at = instant(value);
    if (at === null) return "";
    const spelled = hourF.format(at).replace(/ /g, " ");
    return isEn ? spelled.replace(":00", "") : spelled;
  };
  return {
    money(value) {
      const n = num(value);
      if (n === null) return "";
      return Number.isInteger(n) ? whole.format(n) : cents.format(n);
    },
    day(value) {
      const t = text(value);
      if (t === null && typeof value !== "number") return "";
      if (t !== null && DAY_ONLY.test(t)) return spellDay(new Date(`${t}T12:00:00Z`), "UTC");
      const at = instant(value);
      return at === null ? "" : spellDay(at, zone);
    },
    time,
    range(from, to) {
      const a = time(from);
      const b = time(to);
      if (!isEn) return `${a}–${b}`;
      const sameHalf = a.slice(-2) === b.slice(-2);
      return `${sameHalf ? a.slice(0, -3) : a}–${b}`;
    },
    dayTime(value) {
      const at = instant(value);
      return at === null ? "" : `${spellDay(at, zone)}, ${time(at.getTime())}`;
    },
    number: (value) => numF.format(value),
  };
}

export function useFmt(): Fmt {
  const { locale } = useI18n();
  const { door } = useEnv();
  const { zone, currency } = door.facts();
  return useMemo(() => makeFmt(locale, zone, currency), [locale, zone, currency]);
}
