/**
 * WHAT THE MEMBERSHIP PAGES SAY OF A MEMBERSHIP: its chip, the one sentence and action a membership not in use shows,
 * the actions in their order, the plans an upgrade may go to, the classes left, and where a person stands on coming
 * back from the payment service's page. Plain functions of Adminium's answers, the studio's rows and the clock.
 */
import { keyOf } from "../../browser-keys.ts";
import type { Clock } from "../format.ts";
import { addDays, dayOf } from "../format.ts";
import type { Word } from "../words/index.ts";
import type { PublicMembership, PublicMembershipPlan, PublicPriceOffer } from "./api.ts";
import type { Payment, Plan } from "./door.ts";

export type Tone = "pos" | "warn" | "danger" | "mute" | "info";

/** A membership's chip: Current, Trial, Past due, Lapsed, Paused, Ending, Ended, or a sign-up still open. */
export function chipOf(m: Pick<PublicMembership, "status">): { word: Word; tone: Tone } {
  switch (m.status) {
    case "active":
      return { word: "mb.chip.current", tone: "pos" };
    case "trialing":
      return { word: "mb.chip.trial", tone: "info" };
    case "past_due":
      return { word: "mb.chip.pastDue", tone: "warn" };
    case "lapsed":
      return { word: "mb.chip.lapsed", tone: "danger" };
    case "paused":
      return { word: "mb.chip.paused", tone: "mute" };
    case "cancelling":
      return { word: "mb.chip.ending", tone: "warn" };
    case "ended":
      return { word: "mb.chip.ended", tone: "mute" };
    case "pending":
      return { word: "mb.chip.pending", tone: "mute" };
  }
}

/** The membership the pages speak of: the one in use, else the newest one not ended, else the newest ended. */
export function shownMembership(list: readonly PublicMembership[]): PublicMembership | null {
  return list.find((m) => m.current && m.status !== "pending") ?? list.find((m) => m.status !== "ended" && m.status !== "pending") ?? list.find((m) => m.status === "pending") ?? list[0] ?? null;
}

/** A sign-up started and not finished: the plans page offers to continue it. */
export const openSignUp = (list: readonly PublicMembership[]): PublicMembership | null => list.find((m) => m.status === "pending") ?? null;

/** Whether the person holds a membership that stands in the way of joining again. */
export const holdsOne = (list: readonly PublicMembership[]): boolean => list.some((m) => m.status !== "ended" && m.status !== "pending");

export type MemberAction = "upgrade" | "change" | "card" | "cancel" | "withdraw";

/**
 * The actions of a membership in use, in the order the page draws them, each only where Adminium allows it: Upgrade
 * (with a dearer plan to go to), Change plan from your next renewal (with another plan to go to), Change card, Cancel,
 * Withdraw.
 */
export function actionsOf(m: PublicMembership, plans: readonly PublicMembershipPlan[]): MemberAction[] {
  const has = (a: PublicMembership["actions"][number]) => m.actions.includes(a);
  const out: MemberAction[] = [];
  if (has("upgrade") && upgradesFor(plans, m).length > 0) out.push("upgrade");
  if (has("change") && changesFor(plans, m).length > 0) out.push("change");
  if (has("manage")) out.push("card");
  if (has("cancel")) out.push("cancel");
  if (has("withdraw")) out.push("withdraw");
  return out;
}

const sameRhythm = (a: PublicMembershipPlan, b: PublicMembershipPlan) => a.period === b.period && a.periodCount === b.periodCount && a.currency === b.currency;

/** The plans an upgrade at once may go to: dearer ones that renew on the same rhythm, cheapest first. */
export function upgradesFor<P extends PublicMembershipPlan>(plans: readonly P[], m: Pick<PublicMembership, "plan">): P[] {
  const now = plans.find((p) => p.key === m.plan);
  if (now === undefined) return [];
  return plans.filter((p) => p.key !== now.key && sameRhythm(p, now) && Number(p.amount) > Number(now.amount)).sort((a, b) => Number(a.amount) - Number(b.amount));
}

/** The plans a change from the next renewal may go to: any other plan on sale. */
export const changesFor = <P extends PublicMembershipPlan>(plans: readonly P[], m: Pick<PublicMembership, "plan" | "nextPlan">): P[] => plans.filter((p) => p.key !== m.plan && p.key !== m.nextPlan);

/**
 * What a membership not in use shows in place of its classes: one sentence and one action. Null for one in use, whose
 * classes and actions show instead.
 */
export type StateLine =
  | { kind: "pastDue"; action: "card" | "pay" | null }
  | { kind: "lapsed"; action: "pay" | "card" | null }
  | { kind: "ending"; action: "keep" | null }
  | { kind: "paused"; action: null }
  | { kind: "trial"; action: "join" | null }
  | { kind: "due"; action: "pay" }
  | { kind: "ended"; action: "again" }
  | { kind: "pending"; action: "again" | "pay" };

export function stateLineOf(m: PublicMembership): StateLine | null {
  const has = (a: PublicMembership["actions"][number]) => m.actions.includes(a);
  switch (m.status) {
    case "past_due":
      return { kind: "pastDue", action: has("manage") ? "card" : has("pay") ? "pay" : null };
    case "lapsed":
      return { kind: "lapsed", action: has("pay") ? "pay" : has("manage") ? "card" : null };
    case "cancelling":
      return { kind: "ending", action: has("undo-cancel") ? "keep" : null };
    case "paused":
      return { kind: "paused", action: null };
    case "trialing":
      // A trial the guest cancelled runs to its last day and ends there: they may still keep it until then.
      if (has("undo-cancel")) return { kind: "ending", action: "keep" };
      return { kind: "trial", action: has("join") ? "join" : null };
    case "ended":
      return { kind: "ended", action: "again" };
    case "pending":
      // A pay-link sign-up not paid yet: its pay page. Starting again is refused while it waits.
      return { kind: "pending", action: has("pay") ? "pay" : "again" };
    case "active":
      // A membership paid by pay link with its next period due: pay it.
      return m.way === "link" && has("pay") ? { kind: "due", action: "pay" } : null;
  }
}

/** A day of the studio's calendar for one of Adminium's moments. */
export const dayAt = (clock: Clock, iso: string | null): string | null => (iso === null || iso === "" ? null : dayOf(clock, iso));

/**
 * The last day a paid period covers, for "classes until <last day>": the day before the moment it is paid through.
 * Adminium's moment is the start of the next period; the classes end the day before.
 */
/**
 * The dearer price a membership waits for the member's yes on: only where Adminium offers `accept-price` and the
 * client can send it. Null otherwise: no offer, one already answered, or an Adminium before 0.4.4.
 */
export function priceOfferOf(m: Pick<PublicMembership, "actions" | "priceOffer">, canAccept: boolean): PublicPriceOffer | null {
  if (!canAccept || !m.actions.includes("accept-price")) return null;
  return m.priceOffer ?? null;
}

/** What a membership's next renewal charges for one place: the member's own price while a dearer one waits for their yes. */
export const renewalPriceOf = (m: Pick<PublicMembership, "priceOffer">, plan: Pick<PublicMembershipPlan, "amount" | "currency">): string =>
  m.priceOffer !== undefined && m.priceOffer !== null && m.priceOffer.currency === plan.currency ? m.priceOffer.previous : plan.amount;

/** Whether a membership is paid through PayPal, which changes a price only once the member approves it there. */
export const paidByPaypal = (membership: { service?: string | null }): boolean => typeof membership.service === "string" && membership.service.includes("paypal");

export const lastDayOf = (clock: Clock, iso: string | null): string | null => {
  const day = dayAt(clock, iso);
  return day === null ? null : addDays(day, -1);
};

/** A trial in its last two days: joining now starts the paid period at once, and the trial's rest is included. */
export function inTrialsLastDays(m: Pick<PublicMembership, "status" | "trialEndsAt">, now: number): boolean {
  if (m.status !== "trialing" || m.trialEndsAt === null) return false;
  const left = Date.parse(m.trialEndsAt) - now;
  return left >= 0 && left <= 2 * 24 * 60 * 60 * 1000;
}

// ── the classes a membership gives ────────────────────────────────────────

/**
 * The classes left of a membership this period, from the pack Offers holds for the member: Adminium posts each period's
 * classes as a pack named after the plan, valid to the period's last day. The one ending soonest that still counts is
 * this period's. Null where the plan gives no classes, or no such pack is held.
 */
export function classesOf(packs: readonly Record<string, unknown>[], plan: Pick<Plan, "name" | "credits">, today: string): { left: number; total: number; until: string | null; id: string } | null {
  if (plan.credits === null || plan.credits <= 0) return null;
  const mine = packs
    .filter((p) => p["worth"] === "pack" && String(p["public_name"] ?? "") === plan.name)
    .filter((p) => p["expires_on"] === null || p["expires_on"] === undefined || String(p["expires_on"]).slice(0, 10) >= today)
    .sort((a, b) => String(a["expires_on"] ?? "9999").localeCompare(String(b["expires_on"] ?? "9999")));
  const pack = mine[0];
  if (pack === undefined) return null;
  const total = Number(pack["uses_total"] ?? plan.credits);
  const raw = pack["uses_left"];
  const left = raw === null || raw === undefined || raw === "" ? total : Number(raw);
  return { left, total, until: pack["expires_on"] ? String(pack["expires_on"]).slice(0, 10) : null, id: String(pack["id"]) };
}

/** Whether a pack held is a membership's classes (named after a plan the person holds). */
export const isMembershipPack = (pack: Record<string, unknown>, planNames: ReadonlySet<string>): boolean => planNames.has(String(pack["public_name"] ?? ""));

/**
 * The packs a visit may use, in the order the pay step offers them: the one that ends sooner first, so a membership's
 * classes come before a bought pack when they end sooner. A pack with no end goes last.
 */
export function packsInOrder<P extends Record<string, unknown>>(packs: readonly P[]): P[] {
  return [...packs].sort((a, b) => String(a["expires_on"] ?? "9999").localeCompare(String(b["expires_on"] ?? "9999")));
}

// ── the minimum term ──────────────────────────────────────────────────────

/** A day `n` periods after `day` (the day the next period starts). */
export function addPeriods(day: string, period: PublicMembershipPlan["period"], n: number): string {
  if (period === "day") return addDays(day, n);
  if (period === "week") return addDays(day, n * 7);
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const months = period === "year" ? n * 12 : n;
  const at = new Date(Date.UTC(y, m - 1 + months, 1, 12));
  const last = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 0, 12)).getUTCDate();
  at.setUTCDate(Math.min(d, last));
  return at.toISOString().slice(0, 10);
}

/**
 * The minimum term's last day, where it ends after `endsOn`: read from the first paid period, so a cancel names the day
 * it can take effect at the earliest. Null with no minimum term, or one already over by then.
 */
export function minimumTermEnd(plan: Pick<PublicMembershipPlan, "minimumPeriods" | "period" | "periodCount"> | undefined, payments: readonly Payment[], endsOn: string | null): string | null {
  if (plan === undefined || plan.minimumPeriods === null || plan.minimumPeriods <= 0) return null;
  const first = payments
    .filter((p) => p.kind === "period" && p.startsOn !== "")
    .map((p) => p.startsOn)
    .sort()[0];
  if (first === undefined) return null;
  const last = addDays(addPeriods(first, plan.period, plan.minimumPeriods * plan.periodCount), -1);
  return endsOn === null || last > endsOn ? last : null;
}

// ── still paying ──────────────────────────────────────────────────────────

/**
 * Why a person may not delete their details yet, in the words Adminium refuses with (`PUBLIC_MEMBERSHIP_RUNNING`):
 *   - `running`: a membership they pay for goes on; they cancel it first;
 *   - `ends-later`: it is cancelled and still charged until `until`;
 *   - `starting`: a sign-up left open at the payment service may still be paid, until `until` where Adminium says.
 */
export interface StillPaying {
  reason: "running" | "ends-later" | "starting";
  until: string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Whether a membership this person pays for, their own or one for a child, would go on asking them for money after they
 * deleted their details: read from what Adminium answers of each, so the page asks before it deletes anything, on an
 * Adminium that does not refuse by itself too. A trial without a card ends by itself, what somebody else pays for is
 * theirs to end, and a membership cancelled for the end of its paid days charges nothing more.
 */
export function stillPaying(list: readonly PublicMembership[], plans: readonly PublicMembershipPlan[], now: number): StillPaying | null {
  const found: StillPaying[] = [];
  const later = (until: string) => {
    if (Date.parse(until) > now) found.push({ reason: "ends-later", until });
  };
  for (const m of list) {
    if (m.status === "ended" || m.status === "lapsed" || m.way === "trial" || m.paidByOther === true) continue;
    if (m.status === "pending") {
      // An unpaid pay link charges nobody.
      if (m.way === "provider") found.push({ reason: "starting", until: null });
      continue;
    }
    if (m.endsAt === null) {
      found.push({ reason: "running", until: null });
      continue;
    }
    const paid = Math.max(...[m.paidThrough, m.trialEndsAt].map((at) => (at === null ? 0 : Date.parse(at))));
    // Cancelled for a later day than it is paid to: charged at each renewal until then.
    if (m.status !== "cancelling" && Date.parse(m.endsAt) > paid) later(m.endsAt);
    else if (m.way === "provider") {
      // Cancelled inside a minimum term. Adminium names the paid days alone, so the term is worked out from the plan.
      const plan = plans.find((p) => p.key === m.plan);
      const start = m.startsAt ?? m.startedAt;
      if (plan === undefined || plan.minimumPeriods === null || plan.minimumPeriods <= 0 || start === undefined || start === null) continue;
      const until = `${addPeriods(start.slice(0, 10), plan.period, plan.minimumPeriods * plan.periodCount)}${start.slice(10)}`;
      if (Date.parse(until) - paid > DAY_MS) later(until);
    }
  }
  // What they can act on now is said first.
  return found.find((one) => one.reason === "running") ?? found.find((one) => one.reason === "starting") ?? found[0] ?? null;
}

/** The delete was not made: a membership they pay for goes on. */
export class StillPays extends Error {
  readonly paying: StillPaying;
  constructor(paying: StillPaying) {
    super(`still paying for a membership: ${paying.reason}`);
    this.name = "StillPays";
    this.paying = paying;
  }
}

/** The delete was not made: the person's memberships could not be read just now. */
export class MembershipsUnread extends Error {
  constructor(cause: unknown) {
    super("the memberships could not be read", { cause });
    this.name = "MembershipsUnread";
  }
}

/** The same, as Adminium's own refusal of the delete says it; null for any other error. */
export function refusedStillPaying(error: unknown): StillPaying | null {
  const e = error as { code?: unknown; status?: unknown; params?: Record<string, unknown> } | null;
  if (e === null || typeof e !== "object") return null;
  const { reason, until } = e.params ?? {};
  const known = reason === "running" || reason === "ends-later" || reason === "starting";
  // A public client before 0.4.10 does not know the code and reports an unavailable server (a passing fault, by its
  // `isTransient`): the status and the reason come through as Adminium sent them, so they decide.
  if (e.code !== "PUBLIC_MEMBERSHIP_RUNNING" && !(e.status === 409 && known)) return null;
  // A reason this page does not know: a membership stands in the way, and the membership page says which.
  return { reason: known ? reason : "running", until: typeof until === "string" && !Number.isNaN(Date.parse(until)) ? until : null };
}

// ── coming back from the payment service's page ───────────────────────────

/** What this browser remembers of a sign-up or a change sent to the payment service's page. */
export interface Sent {
  /** The membership, where Adminium named it. */
  id: string | null;
  plan: string;
  kind: "join" | "trial" | "upgrade" | "keep" | "change" | "pay" | "card";
  /** The payment service's page, to continue a sign-up from another tab. */
  url: string | null;
  at: number;
  /** An upgrade's plan before it, and what it charged, for the way back. */
  from?: string;
  paid?: string;
}

const SENT = (): string => keyOf("membership");
/** A sign-up page is kept for a day at most: Adminium's own lets it go well before. */
const SENT_FOR_MS = 24 * 60 * 60 * 1000;

export function keepSent(sent: Sent): void {
  try {
    localStorage.setItem(SENT(), JSON.stringify(sent));
  } catch {
    // not kept: coming back reads the membership as it is
  }
}

export function sentOf(now: number): Sent | null {
  try {
    const raw = localStorage.getItem(SENT());
    if (raw === null) return null;
    const sent = JSON.parse(raw) as Partial<Sent>;
    if (typeof sent.plan !== "string" || typeof sent.at !== "number" || now - sent.at > SENT_FOR_MS) return null;
    return sent as Sent;
  } catch {
    return null;
  }
}

export function forgetSent(): void {
  try {
    localStorage.removeItem(SENT());
  } catch {
    // nothing kept
  }
}

/**
 * Where a person stands on coming back from the payment service's page, as `mine` answers it after:
 *   - `welcome`: the membership is on (or its trial started);
 *   - `confirming`: still waiting for the bank (some ways to pay take days);
 *   - `unfinished`: they left the page without paying (`?left=1`);
 *   - `closed`: the sign-up page closed before it was finished (the sign-up is gone);
 *   - `upgraded` / `notThrough`: an upgrade, done or not;
 *   - null: nothing was sent from this browser, and the page shows the membership as it is.
 */
export type Back = "welcome" | "confirming" | "unfinished" | "closed" | "upgraded" | "notThrough" | null;

export function backFrom(sent: Sent | null, list: readonly PublicMembership[], left: boolean): Back {
  if (sent === null) return null;
  const m = (sent.id === null ? null : list.find((one) => one.id === sent.id)) ?? list.find((one) => one.plan === sent.plan && one.status !== "ended") ?? null;
  if (sent.kind === "upgrade") {
    if (m === null) return null;
    return m.plan === sent.plan && !left ? "upgraded" : "notThrough";
  }
  if (sent.kind !== "join" && sent.kind !== "trial") return null;
  if (m === null || m.status === "ended") return "closed";
  if (m.status === "pending") return left ? "unfinished" : "confirming";
  return "welcome";
}

/** A sum of amounts as Adminium keeps them (decimal strings or numbers), added in cents so no float error reaches the page. */
export const sumMoney = (...amounts: unknown[]): number => amounts.reduce<number>((total, v) => total + (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? 0 : Math.round(Number(v) * 100)), 0) / 100;
