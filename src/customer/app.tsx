/**
 * What every customer page shares: the door, the studio as Adminium has it, the
 * clock, the words, where we are, and whether someone is signed in.
 */
import type { FrameLink } from "@adminiumjs/public-client/frame";
import { onVisibleAgain } from "@adminiumjs/skin-kit/loader";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type AnchorHTMLAttributes, type MouseEvent, type ReactNode } from "react";

import { useI18n } from "../i18n/index.tsx";
import type { LocaleTag } from "../i18n/locales.ts";
import type { CustomerDoor, PageEntry, Row, StudioRows } from "./door.ts";
import { dayOf, type Clock } from "./format.ts";
import { drawnScreen, type Gate } from "./gate.ts";
import { FRAMED_SCREENS, routeOf, type Route, type Screen } from "./route.ts";
import type { PayMode } from "./rules.ts";
import { EN, loadWords, say, type Params, type T, type Word, type Words } from "./words/index.ts";
import { webLink } from "../safeLink.ts";
import { brandOf, type Brand } from "./brand.ts";
import { shownTexts, type LegalIdentity, type LegalTexts } from "./legal-texts.ts";
import { useMembersState, type Members } from "./memberships/members.tsx";
import { usePointsState, type Points } from "./points/state.ts";
import { previewed, usePreview } from "./preview.tsx";
import { withServedLook } from "./skins/served.ts";

export interface Service {
  id: string;
  name: string;
  categoryId: string;
  blurb: string;
  minutes: number;
  price: number;
  online: PayMode;
  deposit: number | null;
  bring: string | null;
  /** The owner's word: leisure on a set date, no right of withdrawal. */
  leisure: boolean;
  /** Booked only by a member whose plan covers it, through the members' door. */
  membersOnly: boolean;
}

export interface Person {
  id: string;
  name: string;
  role: string;
  tint: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
}

export interface Studio {
  rows: StudioRows;
  name: string;
  email: string;
  noticeMin: number;
  windowDays: number;
  cancelHours: number;
  holdMin: number;
  onlineBooking: boolean;
  ownerSwitch: "on" | "off";
  reviewsOn: boolean;
  /** "Show reviews on our site": an install a release behind serves no such column, and showed them. */
  reviewsPublic: boolean;
  /** How a new review goes out (`check`, `hold`, `open`): what the review page promises. Empty reads as "check". */
  reviewsMode: string;
  googleLink: string | null;
  categories: Category[];
  services: Service[];
  team: Person[];
  /** Who does what: service id → team ids. */
  doers: Map<string, string[]>;
  /**
   * The studio's own legal pages, each null until written: Adminium's newest published version where it holds a text
   * of that kind (0.3.86, Studio › Legal texts), else the text 0.2.2 kept in the settings (`legal-texts.ts`).
   */
  legal: { legalNotice: string | null; privacy: string | null; terms: string | null; withdrawalInfo: string | null };
  /** The version of the legal texts shown, as Adminium numbers it; null while it keeps none published for the studio. */
  legalVersion: number | null;
  /** The business named on them, as Adminium keeps it for this install; null where it names none (the settings speak). */
  business: LegalIdentity | null;
  /** One line of the studio's address, for the model withdrawal form. */
  address: string;
  /** Its logo and its accent, each null where Studio's own stands (`brand.ts`). */
  brand: Brand;
}

/** A text the studio wrote, or null while it is empty. */
const written = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);

const num = (v: unknown, or = 0) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? or : Number(v));
export const yes = (v: unknown) => v === true || v === 1 || v === "1" || v === "true";

export function studioOf(rows: StudioRows): Studio {
  const s = rows.settings;
  const doers = new Map<string, string[]>();
  for (const row of rows.teamServices) {
    const key = String(row["service_id"]);
    doers.set(key, [...(doers.get(key) ?? []), String(row["team_id"])]);
  }
  const team = rows.team.map((t) => ({ id: String(t["id"]), name: String(t["name"] ?? ""), role: String(t["role_title"] ?? ""), tint: String(t["tint"] ?? "#6f8bb0") }));
  const known = new Set(team.map((t) => t.id));
  for (const [k, v] of doers) doers.set(k, v.filter((id) => known.has(id)));
  return {
    rows,
    name: String(s["studio_name"] ?? ""),
    email: String(s["email"] ?? ""),
    noticeMin: num(s["notice_min"], 120),
    windowDays: num(s["window_days"], 30),
    cancelHours: num(s["cancel_hours"], 24),
    holdMin: num(s["hold_min"], 15),
    onlineBooking: s["online_booking"] === undefined ? true : yes(s["online_booking"]),
    ownerSwitch: s["online_payments"] === "on" ? "on" : "off",
    reviewsOn: s["reviews_on"] === undefined ? true : yes(s["reviews_on"]),
    reviewsPublic: s["reviews_public"] === undefined || s["reviews_public"] === null ? true : yes(s["reviews_public"]),
    reviewsMode: typeof s["reviews_publish"] === "string" ? s["reviews_publish"] : "check",
    googleLink: webLink(s["google_review_link"]),
    categories: rows.categories.map((c) => ({ id: String(c["id"]), name: String(c["name"] ?? ""), icon: String(c["icon"] ?? "sparkles") })),
    services: rows.services.map((v) => ({
      id: String(v["id"]),
      name: String(v["name"] ?? ""),
      categoryId: String(v["category_id"] ?? ""),
      blurb: String(v["blurb"] ?? ""),
      minutes: num(v["minutes"], 60),
      price: num(v["price"]),
      online: v["online"] === "deposit" || v["online"] === "full" ? v["online"] : "none",
      deposit: v["deposit"] === null || v["deposit"] === undefined ? null : num(v["deposit"]),
      bring: typeof v["bring"] === "string" && v["bring"] !== "" ? v["bring"] : null,
      leisure: yes(v["leisure"]),
      membersOnly: yes(v["members_only"]),
    })),
    team,
    doers,
    legal: shownTexts({ legalNotice: written(s["legal_notice"]), privacy: written(s["privacy"]), terms: written(s["terms"]), withdrawalInfo: written(s["withdrawal_info"]) }, rows.legal ?? null),
    legalVersion: rows.legal?.version ?? null,
    business: rows.legal?.identity ?? null,
    address: [s["address_line1"], [s["zip"], s["city"]].filter((p) => typeof p === "string" && p !== "").join(" ")].filter((p) => typeof p === "string" && p !== "").join(", "),
    brand: brandOf(s, rows.logo ?? null),
  };
}

export interface SheetSpec {
  icon: string;
  title: string;
  lines: string[];
  keep: string;
  go: string;
  /** A question about nothing that is lost for good: its button is the page's own, not the red one. */
  calm?: boolean;
  onGo: () => void | Promise<void>;
}

export interface AppValue {
  door: CustomerDoor;
  studio: Studio;
  clock: Clock;
  locale: LocaleTag;
  /** A word of the customer pages, in the page's language, with what people changed for it in Adminium laid over. */
  t: T;
  /**
   * The legal kit's words written in Adminium for this language (by the kit's ids), for `kitSetIn`: empty in the kit's
   * own languages, where its words are locked, and wherever nobody wrote any.
   */
  kitWritten: Readonly<Record<string, string>>;
  route: Route;
  base: string;
  frame: FrameLink | null;
  /** The server's clock now. */
  now: () => number;
  go: (path: string, options?: { replace?: boolean }) => void;
  me: Row | null;
  refreshMe: () => Promise<Row | null>;
  setMe: (row: Row | null) => void;
  toast: (text: string) => void;
  announce: (text: string) => void;
  openSheet: (sheet: SheetSpec) => void;
  closeSheet: () => void;
  sheet: SheetSpec | null;
  toastText: string | null;
  liveText: string;
  /**
   * The legal texts read again (Adminium said a newer version was published while the customer booked or bought): the
   * pages show them, and the next press sends their version.
   */
  rereadLegal: () => Promise<void>;
  /** The studio's live Landing pages, by address (the nav and the footer name them): none where Adminium serves none. */
  landingPages: readonly PageEntry[];
  /** Why Adminium keeps the guest pages from this visitor, while it does (`gate.ts`): null on an open surface. */
  gate: Gate | null;
  /** The screen drawn: the one the address names, or the gate in its place (`drawnScreen`). */
  drawn: Screen;
  /** Memberships: what is on sale, and the signed-in person's own (`memberships/members.tsx`). */
  members: Members;
  /** The points of Offers & gift cards: the studio's program, and the signed-in person's own (`points/state.ts`). */
  points: Points;
  /** Signed in, and who it is not read yet: what they hold is not known either. */
  meComing: boolean;
}

const Ctx = createContext<AppValue | null>(null);

export function useApp(): AppValue {
  const v = useContext(Ctx);
  if (v === null) throw new Error("useApp outside the customer app");
  return v;
}

const screenOfPath = (path: string, base: string): Screen => routeOf(path.split("?")[0]!.split("#")[0]!, "", base).screen;

export function AppProvider({ door, rows, base, frame, clockNow, gate: startGate = null, children }: { door: CustomerDoor; rows: StudioRows; base: string; frame: FrameLink | null; clockNow?: () => number; gate?: Gate | null; children: ReactNode }) {
  const { locale, changed } = useI18n();
  const [words, setWords] = useState<Words>(EN);
  const [route, setRoute] = useState<Route>(() => routeOf(window.location.pathname, window.location.search, base));
  // The surface's gate: as the start found it, and whenever Adminium refuses a request for the surface's own reason
  // later (a session that ended on a members' surface). A closed surface stays closed.
  const [gate, setGate] = useState<Gate | null>(startGate);
  useEffect(() => {
    door.onSurfaceRefused?.((heard) => setGate((now) => (now === "closed" ? now : heard)));
    return () => door.onSurfaceRefused?.(null);
  }, [door]);
  const [me, setMe] = useState<Row | null>(null);
  const skew = useRef(rows.now.getTime() - Date.now());
  const [meComing, setMeComing] = useState(() => door.signedIn());
  const members = useMembersState(door, me, gate === null);
  const points = usePointsState(door, me, gate === null, () => dayOf({ locale, timezone: rows.timezone, currency: rows.currency }, new Date(clockNow?.() ?? Date.now() + skew.current).toISOString()));
  const [sheet, setSheet] = useState<SheetSpec | null>(null);
  const [toastText, setToast] = useState<string | null>(null);
  const [liveText, setLive] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const preview = usePreview();
  // The legal texts as last read: the rows' own at first, read again after a refusal for a version moved on.
  const [legal, setLegal] = useState<LegalTexts | null | undefined>(rows.legal);
  const rereadLegal = useCallback(async () => {
    if (door.rereadLegal === undefined) return;
    const fresh = await door.rereadLegal().catch(() => null);
    if (fresh !== null) setLegal(fresh);
  }, [door]);

  useEffect(() => {
    let on = true;
    void loadWords(locale).then((w) => {
      if (on) setWords(w);
    });
    return () => {
      on = false;
    };
  }, [locale]);

  useEffect(() => {
    const onPop = () => setRoute(routeOf(window.location.pathname, window.location.search, base));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [base]);

  const refreshMe = useCallback(async () => {
    try {
      const row = await door.me();
      setMe(row);
      return row;
    } catch {
      setMe(null);
      return null;
    }
  }, [door]);

  useEffect(() => {
    if (door.signedIn()) void refreshMe().finally(() => setMeComing(false));
  }, [door, refreshMe]);

  // The studio's live Landing pages: read at the start, and again when the tab is shown again (a page switched off
  // drops out of the nav). A frame shows none, nor a page the surface's gate keeps from the visitor.
  const [landingPages, setLandingPages] = useState<readonly PageEntry[]>([]);
  useEffect(() => {
    const pages = frame === null && gate === null ? (door.pages?.() ?? null) : null;
    if (pages === null) {
      setLandingPages([]);
      return;
    }
    let on = true;
    const read = () => void pages.list().then((list) => on && setLandingPages(list));
    read();
    const stop = onVisibleAgain(read);
    return () => {
      on = false;
      stop();
    };
  }, [door, frame, gate]);

  const go = useCallback(
    (path: string, options: { replace?: boolean } = {}) => {
      const screen = screenOfPath(path, "");
      // A frame shows only its own screens; anything else opens in a new tab (cQ7).
      if (frame !== null && !FRAMED_SCREENS.includes(screen)) {
        frame.go(screen, path);
        return;
      }
      const url = `${base}${path}`;
      // In a frame the host's Back button must not fill up with our steps.
      if (options.replace === true || frame !== null) window.history.replaceState(null, "", frame === null ? url : `${url}${url.includes("?") ? "&" : "?"}${window.location.search.replace(/^\?/, "")}`);
      else window.history.pushState(null, "", url);
      setRoute(routeOf(`${base}${path.split("?")[0]!}`, path.includes("?") ? `?${path.split("?")[1]!}` : "", base));
      if (frame !== null) frame.scrollIntoView();
      else window.scrollTo({ top: 0 });
    },
    [base, frame],
  );

  const value = useMemo<AppValue>(() => {
    const t: T = (word: Word, params?: Params) => say(words, locale, word, params, changed.screens);
    // A preview the desk opened shows its unsaved skin over the live rows, read as a saved row is (`preview.tsx`); a
    // served config's look (a preview or throwaway server's) stands in for the saved skin, under the preview's.
    const live = withServedLook(rows.settings);
    const shown = preview === null ? (live === rows.settings ? rows : { ...rows, settings: live }) : { ...rows, settings: previewed(live, preview) };
    const built = studioOf(legal === shown.legal ? shown : { ...shown, legal });
    // Memberships off: a members-only service is not shown, but to a member whose plan still covers it.
    const studio = members.state !== "off" || !built.services.some((s) => s.membersOnly) ? built : { ...built, services: built.services.filter((s) => !s.membersOnly || members.covers(s.id)) };
    return {
      door,
      studio,
      clock: { locale, timezone: rows.timezone, currency: rows.currency },
      locale,
      t,
      kitWritten: changed.legal,
      route,
      base,
      frame,
      now: clockNow ?? (() => Date.now() + skew.current),
      go,
      me,
      refreshMe,
      setMe,
      toast: (text) => {
        setToast(text);
        setLive(text);
        if (toastTimer.current !== null) clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 3200);
      },
      announce: setLive,
      openSheet: setSheet,
      closeSheet: () => setSheet(null),
      sheet,
      toastText,
      liveText,
      rereadLegal,
      landingPages,
      gate,
      drawn: drawnScreen(route.screen, gate),
      members,
      points,
      meComing,
    };
  }, [door, rows, preview, legal, words, changed, locale, route, base, frame, go, me, refreshMe, sheet, toastText, liveText, clockNow, rereadLegal, landingPages, gate, members, points, meComing]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** A real link to one of the app's pages. In a frame, a page that isn't framed opens in a new tab. */
export function A({ to, children, onClick, ...rest }: { to: string; children: ReactNode } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const { base, go, frame } = useApp();
  const screen = screenOfPath(to, "");
  if (frame !== null && !FRAMED_SCREENS.includes(screen)) {
    return (
      <a {...rest} {...frame.linkProps(to)}>
        {children}
      </a>
    );
  }
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    go(to);
  };
  return (
    <a {...rest} href={`${base}${to}`} onClick={click}>
      {children}
    </a>
  );
}
