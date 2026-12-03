/**
 * THE STUDIO'S LEGAL TEXTS, AS ADMINIUM KEEPS THEM (0.3.86, Studio › Legal texts).
 *
 * Adminium keeps the legal notice, the privacy notice, the terms and the withdrawal information for each install,
 * numbered as versions, with the business named on them. The pages read the newest published version from the public
 * API (`GET /api/v1/public/legal`, open on every customer surface) and show it. Kind by kind, while Adminium holds no
 * text of that kind (nothing published yet, an install not yet updated, the read failed), they show the text 0.2.2 kept
 * in the studio's settings; and the privacy notice and the terms the app's own words after that, so they stay readable.
 *
 * WHAT A BOOKING OR A SALE SENDS. One customer build serves every install of the app on a server, and an install not
 * yet updated takes no version: its doors refuse a column they don't know. So the page never decides from its own
 * build whether to send one. It sends the version it SHOWED only where the install's own config says that install
 * takes one (`legal.legalVersion`: by table in `surface-config.json`, by the door's ref in `/public/config`), only
 * through a door that writes the column, and only while a version was shown. Otherwise it sends nothing, and the
 * booking is taken as it always was.
 *
 * The texts are a small Markdown (legal-kit's `parse`), drawn as text, never as HTML.
 */
import { written } from "@adminiumjs/legal-kit";

/** The four kinds Adminium keeps. */
export const LEGAL_KINDS = ["legal_notice", "privacy", "terms", "withdrawal_info"] as const;
export type LegalKind = (typeof LEGAL_KINDS)[number];

/** The business named on the texts: the owner's in Studio, else the studio's settings, read live. */
export interface LegalIdentity {
  name: string;
  /** Its lines, as Adminium joins them (one a line). */
  address: string | null;
  email: string | null;
  phone: string | null;
}

/** What `GET /api/v1/public/legal` answers, as the pages read it. */
export interface LegalTexts {
  /** The newest published version; null while nothing is published. */
  version: number | null;
  texts: Partial<Record<LegalKind, string>>;
  identity: LegalIdentity | null;
}

/** What the install's config says of its legal texts (Adminium 0.3.86): where a create sends the version it showed. */
export interface ServedLegal {
  /** The install the texts are this install's own. */
  scope: string;
  /** By table ref (`surface-config.json`) or by the key's ref (`/public/config`): the column the version goes in. */
  legalVersion: Record<string, string>;
}

const words = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value : null);
const record = (value: unknown): Record<string, unknown> | null => (value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);
/** A column name as Adminium writes one. */
const COLUMN = /^[a-z][a-z0-9_]{0,62}$/;

/** The config's `legal` entry, checked: null unless it names where a create sends the version (`legalVersion`). */
export function servedLegalOf(value: unknown): ServedLegal | null {
  const entry = record(value);
  const scope = words(entry?.["scope"]);
  const where = record(entry?.["legalVersion"]);
  if (scope === null || where === null) return null;
  const legalVersion: Record<string, string> = {};
  for (const [ref, column] of Object.entries(where)) if (typeof column === "string" && COLUMN.test(column)) legalVersion[ref] = column;
  return Object.keys(legalVersion).length === 0 ? null : { scope, legalVersion };
}

/** The public legal read's answer, checked; null for anything else (an install that keeps no texts answers 404). */
export function legalTextsOf(body: unknown): LegalTexts | null {
  const data = record(record(body)?.["data"]);
  if (data === null) return null;
  const n = data["version"];
  const version = typeof n === "number" && Number.isSafeInteger(n) && n > 0 ? n : null;
  const texts: Partial<Record<LegalKind, string>> = {};
  const given = record(data["texts"]) ?? {};
  for (const kind of LEGAL_KINDS) {
    const body = words(record(given[kind])?.["body"]);
    if (body !== null && written(body)) texts[kind] = body;
  }
  const who = record(data["identity"]);
  const name = words(who?.["name"]);
  const identity = who === null || name === null ? null : { name, address: words(who["address"]), email: words(who["email"]), phone: words(who["phone"]) };
  return { version, texts, identity };
}

/** The settings' own texts, as 0.2.2 kept them. */
export interface SettingsTexts {
  legalNotice: string | null;
  privacy: string | null;
  terms: string | null;
  withdrawalInfo: string | null;
}

const FIELD: Record<LegalKind, keyof SettingsTexts> = { legal_notice: "legalNotice", privacy: "privacy", terms: "terms", withdrawal_info: "withdrawalInfo" };

/**
 * The text each page shows: Adminium's, where its newest published version holds one of that kind; the settings'
 * own otherwise (null where neither has one: the privacy notice and the terms then draw the app's own words).
 */
export function shownTexts(settings: SettingsTexts, kept: LegalTexts | null): SettingsTexts {
  const out = { ...settings };
  if (kept === null || kept.version === null) return out;
  for (const kind of LEGAL_KINDS) {
    const text = kept.texts[kind];
    if (text !== undefined) out[FIELD[kind]] = text;
  }
  return out;
}

/**
 * The column a create sends its version in, and the version: only where the install takes one, the door writes that
 * column, and a version was shown. `byTable` is `surface-config.json`'s (by the table's ref); `byRef` the key's
 * `/public/config`, by the door's ref (a build with its own keys has no `surface-config.json`).
 */
export function versionToSend(
  shown: number | null,
  where: { table: string; ref: string; writable: readonly string[] },
  byTable: ServedLegal | null,
  byRef: Record<string, string> | null,
): { column: string; value: string } | null {
  if (shown === null) return null;
  const column = byTable !== null ? (byTable.legalVersion[where.table] ?? null) : (byRef?.[where.ref] ?? null);
  if (column === null || !where.writable.includes(column)) return null;
  return { column, value: String(shown) };
}
