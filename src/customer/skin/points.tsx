/**
 * THE SLOT POINTS: the studio as the page has it, turned into each slot's props.
 *
 * This is the one place that reads the studio's rows for a slot. A slot is
 * given plain values (words, figures already formatted, route ids, checked
 * links, pictures as `{ url, alt }`) and never a row, the door or the clock, so
 * what a skin can show is exactly what is built here.
 */
import { checkTarget, type Rich } from "@adminiumjs/skin-kit";

import { useApp, type Service, type Studio } from "../app.tsx";
import type { ReviewPage, Row } from "../door.ts";
import { dayOf, fmtDay, fmtMoney, fmtTime, hhmm, initials, type Clock, type Weekday } from "../format.ts";
import { bandLinks, sellsMemberships, useLegal } from "../legal.tsx";
import { doorFor } from "../rules.ts";
import type { T } from "../words/index.ts";
import { iconName } from "../parts.tsx";
import type { Image, Link, ReviewItem, ServiceItem, SlotProps, StarCount } from "./props.ts";
import { useOwnerPages } from "./pages.ts";
import { OPEN_PAST_GATE, type Gate } from "../gate.ts";
import { bookRoute, FIXED, FIXED_ROUTES, pageRoute } from "./routes.ts";
import { Slot } from "./slot.tsx";
import { announcementOf, contactLinesOf, footerLinksOf } from "../theme.ts";
import { useTint } from "../worn.ts";

const WEEK: Weekday[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
/** A Monday, so a weekday's name comes from the language rather than from a list of ours. */
const DAY_OF: Record<Weekday, string> = { mon: "2026-01-05", tue: "2026-01-06", wed: "2026-01-07", thu: "2026-01-08", fri: "2026-01-09", sat: "2026-01-10", sun: "2026-01-11" };
const dayName = (c: Clock, d: Weekday) => new Intl.DateTimeFormat(c.locale, { weekday: "short", timeZone: "UTC" }).format(new Date(`${DAY_OF[d]}T12:00:00Z`));

interface HourRow {
  key: Weekday;
  day: string;
  time: string | null;
}

/** The week, in order, each day's opening hours as words. */
function useHours(): HourRow[] {
  const { studio, clock } = useApp();
  return WEEK.map((key) => {
    const row = studio.rows.hours.find((h) => h["weekday"] === key);
    const open = row !== undefined && row["open"] !== false && row["open"] !== 0;
    return { key, day: dayName(clock, key), time: open ? `${fmtTime(clock, hhmm(row["opens"]))} – ${fmtTime(clock, hhmm(row["closes"]))}` : null };
  });
}

/** Days with the same hours side by side: "Tue–Fri". */
function grouped(hours: HourRow[]): { day: string; time: string | null }[] {
  const out: { first: string; last: string; time: string | null }[] = [];
  for (const h of hours) {
    const prev = out[out.length - 1];
    if (prev !== undefined && prev.time === h.time) prev.last = h.day;
    else out.push({ first: h.day, last: h.day, time: h.time });
  }
  return out.map((g) => ({ day: g.first === g.last ? g.first : `${g.first}–${g.last}`, time: g.time }));
}

const addressLine2 = (s: Record<string, unknown>) => `${String(s["city"] ?? "")}${s["region"] ? `, ${String(s["region"])}` : ""} ${String(s["zip"] ?? "")}`.trim();

/** The studio's logo as a picture, named by the studio. Studio draws its sun while there is none. */
const logoOf = (studio: Studio): Image => (studio.brand.logo === null ? null : { url: studio.brand.logo, alt: studio.name });

/** The studio's e-mail as a link target, checked as an owner's link is: null when it is none. */
function mailOf(studio: Studio): string | null {
  return studio.email === "" ? null : checkTarget(`mailto:${studio.email}`, { routes: FIXED_ROUTES });
}

export function HeaderPoint() {
  const { studio } = useApp();
  const tagline = studio.rows.settings["tagline"];
  return <Slot id="header" props={{ brand: { name: studio.name, logo: logoOf(studio), tagline: typeof tagline === "string" && tagline !== "" ? tagline : null } }} />;
}

/** Whether a route id opens a screen the surface's gate leaves open. */
const openPastGate = (gate: Gate, to: string): boolean => {
  const screen = Object.hasOwn(FIXED, to) ? FIXED[to] : undefined;
  return screen !== undefined && OPEN_PAST_GATE[gate].includes(screen);
};

export function FooterPoint() {
  const { t, studio, gate, members } = useApp();
  const { l, locked } = useLegal();
  // The legal band's links, read-only: the band's own, in its order, then the cancel page where memberships are sold, "Cancel a contract" last (`LegalBand`).
  const legal: Link[] = [
    ...bandLinks(studio).map((link) => ({ label: l(link.word), to: link.route })),
    ...(sellsMemberships(members) ? [{ label: locked.cancelPage.start, to: "cancel" }] : []),
    { label: locked.cancelContract, to: "withdraw" },
  ];
  // Behind the surface's gate the hours were never read: no column of them, rather than a week of "Closed".
  const week = grouped(useHours());
  const hours = gate === null ? week : [];
  const s = studio.rows.settings;
  // The studio's pages first (`pages.ts`), then the page's own.
  const pages = useOwnerPages();
  const links: Link[] = [
    ...pages.map((page) => ({ label: page.title, to: pageRoute(page.address) })),
    { label: t("fHelp"), to: "help" },
    { label: t("fPolicy"), to: "policy" },
    { label: t("fPrivacy"), to: "privacy" },
    { label: t("fTerms"), to: "terms" },
    { label: t("fFind"), to: "find" },
    { label: t("navPacks"), to: "packs" },
  ].filter((link) => gate === null || openPastGate(gate, link.to));
  return (
    <Slot
      id="footer"
      props={{
        brand: { name: studio.name, logo: logoOf(studio) },
        address: [String(s["address_line1"] ?? ""), addressLine2(s)],
        hours,
        email: mailOf(studio),
        emailText: studio.email,
        links,
        legal,
        contact: contactLinesOf(s["footer_contact"]),
        social: footerLinksOf(s["footer_links"]).map((link) => ({ label: link.network, to: link.to })),
      }}
    />
  );
}

/** The studio's one line and its link (Settings › Skin), or nothing while it has none or it is switched off. */
export function AnnouncementPoint() {
  const { studio, gate } = useApp();
  const announcement = announcementOf(studio.rows.settings);
  // Behind the surface's gate its link would lead past it: none.
  return announcement === null || gate !== null ? null : <Slot id="announcement" props={announcement} />;
}

/** The studio's name split for a look that sets its last word apart: "Lumen" and "Studio". */
export function nameParts(name: string): { lead: string; emphasis: string | null } {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return { lead: name.trim(), emphasis: null };
  return { lead: words.slice(0, -1).join(" "), emphasis: words[words.length - 1]! };
}

/** The hero, with today as the studio's clock has it: its weekday and its date (a closure today closes it). */
export function HeroPoint({ todayKey, day }: { todayKey: Weekday; day: string }) {
  const { t, studio } = useApp();
  const hours = useHours();
  const s = studio.rows.settings;
  const todayRow = hours.find((h) => h.key === todayKey);
  const closedToday = studio.rows.closures.some((c) => String(c["from_date"]).slice(0, 10) <= day && String(c["to_date"]).slice(0, 10) >= day);
  const openLine = todayRow?.time == null || closedToday ? t("closedToday") : t("openToday", { hours: todayRow.time });
  return (
    <Slot
      id="home.hero"
      props={{
        name: studio.name,
        ...nameParts(studio.name),
        tagline: s["tagline"] ? String(s["tagline"]) : null,
        address: `${String(s["address_line1"] ?? "")}, ${String(s["city"] ?? "")}`,
        today: openLine,
      }}
    />
  );
}

/** One service as its card shows it. */
export function serviceItem(s: Service, icon: string, from: { studio: Studio; clock: Clock; t: T; covers?: (service: string) => boolean }): ServiceItem {
  // A members-only service says so where the pill goes. A member whose plan covers it books it, at no price; anyone
  // else is taken to the plans, the card's press named "Join to book" for a screen reader.
  if (s.membersOnly) {
    const covered = from.covers?.(s.id) === true;
    return {
      name: s.name,
      to: covered ? bookRoute(s.id) : "plans",
      label: from.t(covered ? "bookLabel" : "mb.joinToBookLabel", { service: s.name }),
      blurb: s.blurb === "" ? null : s.blurb,
      duration: from.t("minutes", { n: s.minutes }),
      price: covered ? from.t("mb.included") : "",
      online: from.t("mb.membersOnly"),
      icon,
    };
  }
  const door = doorFor(s, from.studio.ownerSwitch, from.studio.rows.paymentsOnline);
  const money = door === "money";
  const online = money && s.online === "deposit" ? from.t("depositOnline", { amt: fmtMoney(from.clock, s.deposit) }) : money && s.online === "full" ? from.t("fullOnline", { amt: fmtMoney(from.clock, s.price) }) : null;
  return {
    name: s.name,
    to: bookRoute(s.id),
    label: from.t("bookLabel", { service: s.name }),
    blurb: s.blurb === "" ? null : s.blurb,
    duration: from.t("minutes", { n: s.minutes }),
    price: fmtMoney(from.clock, s.price),
    online,
    icon,
  };
}

export function ServicesPoint() {
  const { t, clock, studio, members } = useApp();
  const iconOf = new Map(studio.categories.map((c) => [c.id, c.icon]));
  const groups = studio.categories
    .map((c) => ({ c, list: studio.services.filter((v) => v.categoryId === c.id) }))
    .filter((g) => g.list.length > 0)
    .map(({ c, list }) => ({ name: c.name, icon: iconName(c.icon), items: list.map((v) => serviceItem(v, iconName(iconOf.get(v.categoryId)), { studio, clock, t, covers: members.covers })) }));
  return <Slot id="home.services" props={{ groups, packs: studio.rows.packs.length > 0 ? { label: t("packsLink"), to: "packs" } : null }} />;
}

export function TeamPoint() {
  const { studio } = useApp();
  const tint = useTint();
  const doesOf = (id: string) => studio.services.filter((v) => studio.doers.get(v.id)?.includes(id)).map((v) => v.name).join(" · ");
  return <Slot id="home.team" props={{ people: studio.team.map((p) => ({ name: p.name, role: p.role, does: doesOf(p.id), initials: initials(p.name), tint: tint(p.tint) ?? null })) }} />;
}

export function VisitPoint({ todayKey }: { todayKey: Weekday }) {
  const { t, studio } = useApp();
  const hours = useHours();
  const s = studio.rows.settings;
  const address = String(s["address_line1"] ?? "");
  const line2 = addressLine2(s);
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${address}, ${line2}`)}`;
  const paysDeposit = studio.ownerSwitch === "on" && studio.services.some((v) => v.online !== "none");
  const notice = studio.noticeMin % 60 === 0 ? t("gtkNotice", { n: studio.noticeMin / 60 }) : t("gtkNoticeMinutes", { n: studio.noticeMin });
  const notes = [
    { icon: "calendar-check", text: t("gtkFree", { n: studio.cancelHours }) },
    { icon: "clock", text: notice },
    ...(paysDeposit ? [{ icon: "info", text: t("gtkDeposit") }] : []),
  ];
  return (
    <Slot
      id="home.visit"
      props={{
        name: studio.name,
        address: [address, line2],
        hours: hours.map((h) => ({ day: h.day, time: h.time, today: h.key === todayKey })),
        email: mailOf(studio),
        emailText: studio.email,
        directions: checkTarget(maps, { routes: FIXED_ROUTES }) ?? "https://www.google.com/maps",
        notes,
        policy: { label: t("policyLink"), to: "policy" },
      }}
    />
  );
}

/** A count of stars as its digit, held to 0–5. */
export const starCount = (n: number): StarCount => String(Math.min(5, Math.max(0, Math.round(n)))) as StarCount;

/** One review as its card shows it, on the home page or in the reviews page's list. */
export function reviewItem(row: Row, from: { clock: Clock; t: T; studio: Studio }, where: ReviewItem["where"]): ReviewItem {
  const stars = Number(row["stars"] ?? 0);
  const about = String(row["about_name"] ?? row["about"] ?? "");
  const detail = String(row["about_detail"] ?? row["detail"] ?? "");
  const who = detail.trim().split(/\s+/)[0] ?? "";
  return {
    name: String(row["shown_name"] ?? "") || from.t("aCustomer"),
    stars: starCount(stars),
    starsLabel: from.t("starsOf", { n: stars }),
    body: row["body"] ? String(row["body"]) : null,
    what: who === "" ? about : from.t("withWho", { svc: about, who }),
    when: row["submitted_at"] ? fmtDay(from.clock, dayOf(from.clock, String(row["submitted_at"]))) : "",
    reply: row["reply"] ? { from: from.t("replyFrom", { studio: from.studio.name }), text: String(row["reply"]) } : null,
    where,
  };
}

/** The bars of a page of reviews: five stars first, each count's share of the largest as a whole percentage. */
export function barsOf(page: ReviewPage): SlotProps["home.reviews"]["bars"] {
  const max = Math.max(...page.bars, 1);
  return page.bars.map((count, i) => ({ stars: starCount(5 - i), count: String(count), share: `${String(Math.round((count / max) * 100))}%` }));
}

export function ReviewsPoint({ page }: { page: ReviewPage }) {
  const { t, clock, studio } = useApp();
  const average = page.average.toFixed(1);
  return (
    <Slot
      id="home.reviews"
      props={{
        average,
        rating: starCount(page.average),
        ratingLabel: t("starsOf", { n: average }),
        count: t("fromReviews", { n: page.count }),
        bars: barsOf(page),
        items: page.list.slice(0, 3).map((r) => reviewItem(r, { clock, t, studio }, "home")),
        all: { label: t("readAll"), to: "reviews" },
      }}
    />
  );
}

export function ReviewCardPoint({ row }: { row: Row }) {
  const { t, clock, studio } = useApp();
  return <Slot id="review.card" props={{ item: reviewItem(row, { clock, t, studio }, "list") }} />;
}

/** The help page's text as rich text: each part's heading, then its paragraph as written. */
export function richParts(items: readonly (readonly [string, string])[]): Rich {
  return items.flatMap(([heading, text]) => [{ p: [{ text: heading }], heading: true as const }, { p: [{ text }] }]);
}

export function PageTextPoint({ title, intro, items }: { title: string; intro: string | null; items: readonly (readonly [string, string])[] }) {
  const { studio } = useApp();
  return <Slot id="page.text" props={{ title, intro, body: richParts(items), email: mailOf(studio), emailText: studio.email }} />;
}
