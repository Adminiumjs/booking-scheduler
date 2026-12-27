/**
 * What the desk says about members, from the app's member rows (Adminium's
 * mirror of its own record) and the packs Offers keeps for their periods.
 * Every figure is a column Adminium or Offers wrote; this only sorts, filters
 * and counts the rows.
 */
import { isReward } from "../points.ts";
import type { MemberPanel, MemberPlanLine, MemberRecord, MemberRows, MemberStatus } from "./door.ts";
import type { DeskKey } from "./i18n/index.ts";
import type { MemberFilter } from "./store.ts";
import { addDays, dayIn } from "./time.ts";
import type { Tone } from "./ui.tsx";
import { dayOf, num, same, text, type Id, type Row } from "./wire.ts";

/** A member's state as a chip says it: the row's status, and "Pausing" for a pause booked from the end of the paid time. */
export type MemberChip = "pending" | "trial" | "active" | "past_due" | "lapsed" | "pausing" | "paused" | "ending" | "ended";

const CHIP: Record<MemberChip, { word: DeskKey; tone: Tone }> = {
  pending: { word: "member.status.pending", tone: "info" },
  trial: { word: "member.status.trial", tone: "info" },
  active: { word: "member.status.active", tone: "pos" },
  past_due: { word: "member.status.pastDue", tone: "warn" },
  lapsed: { word: "member.status.lapsed", tone: "danger" },
  pausing: { word: "member.status.pausing", tone: "neutral" },
  paused: { word: "member.status.paused", tone: "neutral" },
  ending: { word: "member.status.ending", tone: "warn" },
  ended: { word: "member.status.ended", tone: "neutral" },
};
export const chipWord = (chip: MemberChip): DeskKey => CHIP[chip].word;
export const chipTone = (chip: MemberChip): Tone => CHIP[chip].tone;

/** The chip of an app's member row. */
export function chipOfRow(row: Row): MemberChip {
  const status = String(row["status"] ?? "pending");
  if (status === "active" && text(row["pauses_at"]) !== null) return "pausing";
  return (["pending", "trial", "active", "past_due", "lapsed", "paused", "ending", "ended"] as const).find((one) => one === status) ?? "pending";
}

/** The chip of Adminium's record: a pause booked reads "Pausing", a cancel booked "Ending". */
export function chipOfRecord(record: Pick<MemberRecord, "status" | "pauseFrom" | "cancelAtPeriodEnd">, now: number): MemberChip {
  const status: MemberStatus = record.status;
  if (status === "active" && record.pauseFrom !== null && Date.parse(record.pauseFrom) > now) return "pausing";
  if ((status === "active" || status === "past_due") && record.cancelAtPeriodEnd) return "ending";
  const BY: Record<MemberStatus, MemberChip> = { pending: "pending", trialing: "trial", active: "active", past_due: "past_due", lapsed: "lapsed", paused: "paused", cancelling: "ending", ended: "ended" };
  return BY[status];
}

/** The app row's status in Adminium's words, to tell when the two disagree. */
export const RECORD_OF_ROW: Record<string, MemberStatus> = { pending: "pending", trial: "trialing", active: "active", past_due: "past_due", lapsed: "lapsed", paused: "paused", ending: "cancelling", ended: "ended" };

/** The member's name, from their client row; their e-mail when the client cannot be read. */
export function memberName(customers: readonly Row[], member: Row): string | null {
  const customer = customers.find((c) => same(c.id, member["customer_id"]));
  return text(customer?.["name"]) ?? text(member["email"]);
}

/** The newest membership of a client, as their panel's "Membership" line shows it. */
export function membershipOf(rows: MemberRows | null | undefined, customer: Id): Row | undefined {
  if (rows === null || rows === undefined) return undefined;
  const theirs = rows.members.filter((m) => same(m["customer_id"], customer));
  const live = theirs.filter((m) => m["status"] !== "ended");
  const pick = live.length > 0 ? live : theirs;
  return pick.reduce<Row | undefined>((best, m) => (best === undefined || String(m["joined_at"] ?? "") > String(best["joined_at"] ?? "") ? m : best), undefined);
}

/** The statuses whose classes are spent now: a paid time running. */
const USING = new Set(["active", "past_due", "ending", "paused", "trial"]);

export type ClassesLeft = { kind: "unlimited" } | { kind: "count"; left: number; total: number; until: string | null } | null;

/**
 * The classes left of a member's period: their newest pack from the plan (Offers keeps one per paid period, in their
 * name, until its last day). Unlimited for a plan without credits. Null when nothing is running or no pack is seen.
 */
export function classesLeft(rows: MemberRows, member: Row, today: string): ClassesLeft {
  if (!USING.has(String(member["status"]))) return null;
  if (num(member["credits"]) === null) return { kind: "unlimited" };
  const email = text(member["email"])?.toLowerCase();
  const plan = text(member["plan_name"]);
  if (email === undefined || plan === null) return null;
  const packs = rows.vouchers.filter(
    (v) =>
      !isReward(v) &&
      text(v["holder_email"])?.toLowerCase() === email &&
      text(v["public_name"]) === plan &&
      (v["status"] === "issued" || v["status"] === "used") &&
      (dayOf(v["expires_on"]) === null || dayOf(v["expires_on"])! >= today),
  );
  const newest = packs.reduce<Row | undefined>((best, v) => (best === undefined || String(v["issued_at"] ?? "") > String(best["issued_at"] ?? "") ? v : best), undefined);
  if (newest === undefined) return null;
  return { kind: "count", left: num(newest["uses_left"]) ?? 0, total: num(newest["uses_total"]) ?? 0, until: dayOf(newest["expires_on"]) };
}

/** Why a member needs someone: past due, a payment disputed, or what Adminium flagged. */
export type LookReason = "pastDue" | "dispute" | "amount" | "price" | "second" | "other";

export function lookOf(rows: MemberRows, member: Row): LookReason | null {
  if (member["status"] === "past_due") return "pastDue";
  if (rows.periods.some((p) => same(p["membership_id"], member.id) && p["state"] === "disputed")) return "dispute";
  const flagged = rows.looks[String(member.id)];
  if (flagged === undefined) return null;
  return flagged === "dispute" || flagged === "amount" || flagged === "price" || flagged === "second" ? flagged : "other";
}

/** A moment or a day within the next seven days, from today on. */
function inWeek(value: unknown, now: number, zone: string): boolean {
  const day = typeof value === "string" && value.length === 10 ? value : text(value) === null ? null : dayIn(Date.parse(String(value)), zone);
  if (day === null) return false;
  const today = dayIn(now, zone);
  return day >= today && day <= addDays(today, 6);
}

/**
 * A payment due in the coming seven days: a renewal the payment service tries again, a first charge after a trial
 * with a card, or a pay-link period due. Its day, for Today's card.
 */
export function paymentDue(rows: MemberRows, member: Row, now: number, zone: string): string | null {
  const status = String(member["status"]);
  if (status === "past_due" && member["way"] === "provider" && inWeek(member["renews_at"], now, zone)) return text(member["renews_at"]);
  if (status === "trial" && member["way"] === "provider" && inWeek(member["trial_ends_at"], now, zone)) return text(member["trial_ends_at"]);
  if (member["way"] === "link") {
    const due = rows.periods.find((p) => same(p["membership_id"], member.id) && p["state"] === "due" && inWeek(dayOf(p["starts_on"]), now, zone));
    if (due !== undefined) return dayOf(due["starts_on"]);
  }
  return null;
}

/** A trial whose last day falls this week. */
export const trialEnding = (member: Row, now: number, zone: string): boolean => member["status"] === "trial" && inWeek(member["trial_ends_at"], now, zone);

/** Whether a member row is in a filter. */
export function inFilter(rows: MemberRows, member: Row, filter: MemberFilter, now: number, zone: string): boolean {
  const chip = chipOfRow(member);
  switch (filter) {
    case "all":
      return true;
    case "current":
      return chip === "active";
    case "trial":
      return chip === "trial";
    case "pastDue":
      return chip === "past_due";
    case "lapsed":
      return chip === "lapsed";
    case "paused":
      return chip === "paused" || chip === "pausing";
    case "ending":
      return chip === "ending";
    case "ended":
      return chip === "ended";
    case "dueSoon":
      return paymentDue(rows, member, now, zone) !== null;
    case "trialsEnding":
      return trialEnding(member, now, zone);
    case "look":
      return lookOf(rows, member) !== null;
  }
}

export const FILTER_WORD: Record<MemberFilter, DeskKey> = {
  all: "common.all",
  current: "member.filter.current",
  trial: "member.filter.trial",
  pastDue: "member.filter.pastDue",
  lapsed: "member.filter.lapsed",
  paused: "member.filter.paused",
  ending: "member.filter.ending",
  ended: "member.filter.ended",
  dueSoon: "member.filter.dueSoon",
  trialsEnding: "member.filter.trialsEnding",
  look: "member.filter.look",
};

/** The filters the list always offers, then the three Today's cards open (shown while they hold someone, or are chosen). */
export const STATUS_FILTERS: MemberFilter[] = ["all", "current", "trial", "pastDue", "lapsed", "paused", "ending", "ended"];
export const WATCH_FILTERS: MemberFilter[] = ["look", "dueSoon", "trialsEnding"];

/**
 * The plans an upgrade at once may go to, as Adminium allows one: dearer than the price the member keeps, on the same
 * cycle as their plan, in its currency. None while the plan they are on cannot be read.
 */
export function dearerPlans(panel: MemberPanel): MemberPlanLine[] {
  const now = panel.plan;
  if (now === null) return [];
  return panel.plans.filter((p) => p.key !== now.key && p.currency === panel.membership.currency && p.interval === now.interval && p.intervalCount === now.intervalCount && Number(p.amount) > Number(panel.membership.priceAmount));
}
