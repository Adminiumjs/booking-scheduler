/**
 * The demo's memberships, as Adminium keeps them: its own record of each one
 * (the panel's facts, the actions it gives), mirrored into the studio's member
 * and period rows the way Adminium writes them (a status through the row's
 * words, a period's last day on the studio's calendar), and each paid period's
 * classes as a pack in the member's name, as Offers makes it.
 *
 * The sample's plans (Movement Four, Movement Eight, Glow Year), and fourteen
 * members on them in every state the desk shows on Tuesday 15 September 2026
 * at 10:40: paid, a booked change, past due under the studio's seven-day
 * grace, two trials (with and without a card), ending, a pay-link year, lapsed,
 * pausing, a dispute, a sign-up still open, ended, a pay-link month paid at the
 * desk, and paused.
 *
 * MOVING THE CLOCK MOVES THEM, as Adminium's hourly run does: a renewal is
 * charged at its moment (the next period paid, its pack made), a booked change
 * comes in with it, a pay-link member's next period is written due three days
 * ahead, a trial ends or turns into its first charge, a pause starts, a
 * cancelled membership ends, and Owen's card is declined again on its retry and
 * lapses when his grace ends.
 *
 * DEMO BUILD ONLY: nothing in a real build imports it.
 */
import type { PublicMembership, PublicMembershipAction, PublicMembershipPlan, PublicMembershipWays } from "../customer/memberships/api.ts";
import type { MemberAction, MemberActionInput, MemberPanel, MemberPeriod, MemberPlanLine, MemberRecord, MemberRows, MemberSettings, UpgradePreview } from "../desk/door.ts";
import { addDays } from "../desk/time.ts";
import { same, type Id, type Row } from "../desk/wire.ts";
import { instantAt } from "./sample.ts";
import { DemoRefusal, type LumenWorld } from "./world.ts";

const DAY_MS = 86_400_000;

type Status = MemberRecord["status"];
type Way = MemberRecord["way"];

/** A period as Adminium keeps it, with the app's row it is mirrored into and the pack its money made. */
interface Period {
  id: string;
  row: number;
  kind: MemberPeriod["kind"];
  state: MemberPeriod["state"];
  amount: number;
  startsAt: number;
  endsAt: number;
  plan: string;
  /** The credits the member held while it was written: what an upgrade's difference adds to. */
  heldCredits: number | null;
  attemptId: string | null;
  /** Charged by the payment service (a card membership's renewal), not paid by link or at the desk. */
  charged: boolean;
  failureMessage: string | null;
  disputedAt: number | null;
  madeAt: number;
  pack: Id | null;
}

/** One membership as Adminium keeps it. */
interface Membership {
  id: string;
  row: number;
  customer: Id;
  way: Way;
  provider: string | null;
  status: Status;
  plan: string;
  nextPlan: string | null;
  price: number;
  paidThrough: number | null;
  renewsOn: number | null;
  cancelAtPeriodEnd: boolean;
  trialEndsAt: number | null;
  pauseFrom: number | null;
  priceMoveFrom: number | null;
  graceEndsAt: number | null;
  signupExpiresAt: number | null;
  needsLookReason: string | null;
  createdAt: number;
  endedAt: number | null;
  /** The payment service's retries still to come of a declined renewal. */
  retries: number[];
  /** The card is declined at every charge (the sample's failed renewal). */
  declines: boolean;
  periods: Period[];
}

/** The studio's memberships settings, as Studio › Payments › Memberships keeps them for Lumen. */
const SETTINGS: MemberSettings = {
  id: "mset_lumen",
  version: 1,
  enabled: true,
  upgradesAtOnce: true,
  trialsOn: true,
  trialsNeedCard: false,
  trialCredits: false,
  failedRule: "grace",
  graceDays: 7,
  linkGraceDays: 7,
  renewDaysBefore: 3,
  ways: ["provider", "link", "trial"],
};

const DECLINED = "Your card was declined.";
const STRIPE = "payments-stripe";
const PAYPAL = "payments-paypal";

/** A moment on the studio's clock: "2026-07-13T09:15". */
const at = (local: string): number => instantAt(local.slice(0, 10), local.slice(11, 16));
const money = (n: number): string => n.toFixed(2);
const iso = (t: number | null): string | null => (t === null ? null : new Date(t).toISOString());
const n = (value: unknown): number => (value === null || value === undefined || value === "" ? 0 : Number(value));

/**
 * The sample's members, by the customer they are and what happened to them. `periods` are the starts of the periods
 * paid; `used` the classes used of the period running now; the rest says how each stands today.
 */
interface Seed {
  customer: number;
  plan: string;
  way: Way;
  provider?: string;
  status: Status;
  joined: string;
  periods: string[];
  used?: number;
  renews?: string;
  trialEnds?: string;
  nextPlan?: string;
  failed?: { start: string; retries: string[]; graceEnds: string | null; lapsed?: boolean };
  disputed?: { start: string; opened: string };
  pauseFrom?: string;
  cancelled?: boolean;
  signupUntil?: string;
  endedAt?: string;
  /** Paid at the desk, in cash: no online payment to give back. */
  atDesk?: boolean;
}

const SEEDS: Seed[] = [
  // Ava, the guest persona: three months paid by card, one class used of this one.
  { customer: 1, plan: "movement-four", way: "provider", provider: STRIPE, status: "active", joined: "2026-07-13T09:15", periods: ["2026-07-13T09:15", "2026-08-13T09:15", "2026-09-13T09:15"], used: 1 },
  // Priya booked Movement Eight from her next renewal.
  { customer: 2, plan: "movement-four", way: "provider", provider: PAYPAL, status: "active", joined: "2026-08-01T07:40", periods: ["2026-08-01T07:40", "2026-09-01T07:40"], used: 2, nextPlan: "movement-eight" },
  // Owen's renewal was declined on Sat 12 Sep: Stripe tries again Thu 17 Sep, and his seven days' grace end Sat 19 Sep.
  { customer: 3, plan: "movement-eight", way: "provider", provider: STRIPE, status: "past_due", joined: "2026-06-12T08:00", periods: ["2026-06-12T08:00", "2026-07-12T08:00", "2026-08-12T08:00"], failed: { start: "2026-09-12T08:00", retries: ["2026-09-17T08:00"], graceEnds: "2026-09-19T08:00" } },
  // Jonah tries Movement Four without a card, until Mon 21 Sep.
  { customer: 4, plan: "movement-four", way: "trial", status: "trialing", joined: "2026-09-14T16:00", periods: [], trialEnds: "2026-09-21T16:00" },
  // Hana Okafor tries Movement Eight with a card: the first month is charged Fri 18 Sep.
  { customer: 12, plan: "movement-eight", way: "provider", provider: STRIPE, status: "trialing", joined: "2026-09-11T12:00", periods: [], trialEnds: "2026-09-18T12:00" },
  // Hannah cancelled: her Movement Four ends Thu 1 Oct.
  { customer: 5, plan: "movement-four", way: "provider", provider: STRIPE, status: "cancelling", joined: "2026-06-01T18:05", periods: ["2026-06-01T18:05", "2026-07-01T18:05", "2026-08-01T18:05", "2026-09-01T18:05"], used: 2, cancelled: true },
  // Marcus pays his Glow Year by link: the next year's link goes out Tue 29 Sep, three days before Fri 2 Oct.
  { customer: 6, plan: "glow-year", way: "link", status: "active", joined: "2025-10-02T10:30", periods: ["2025-10-02T10:30"], used: 11 },
  // Dana's renewal was declined on Tue 1 Sep and never came in: she lapsed when her grace ended.
  { customer: 7, plan: "movement-eight", way: "provider", provider: STRIPE, status: "lapsed", joined: "2026-07-01T12:10", periods: ["2026-07-01T12:10", "2026-08-01T12:10"], failed: { start: "2026-09-01T12:10", retries: [], graceEnds: null, lapsed: true } },
  // Lucia pauses from Thu 1 Oct, at the end of the month she paid for.
  { customer: 8, plan: "movement-four", way: "provider", provider: STRIPE, status: "active", joined: "2026-08-01T19:20", periods: ["2026-08-01T19:20", "2026-09-01T19:20"], used: 3, pauseFrom: "2026-10-01T19:20" },
  // Robin's bank opened a dispute on Thu 10 Sep over the August payment.
  { customer: 9, plan: "movement-eight", way: "provider", provider: STRIPE, status: "active", joined: "2026-07-13T14:30", periods: ["2026-07-13T14:30", "2026-08-13T14:30", "2026-09-13T14:30"], used: 2, disputed: { start: "2026-08-13T14:30", opened: "2026-09-10T11:20" } },
  // Theo left Stripe's page this morning: it stays open until tomorrow, 9:12.
  { customer: 10, plan: "movement-four", way: "provider", provider: STRIPE, status: "pending", joined: "2026-09-15T09:12", periods: [], signupUntil: "2026-09-16T09:12" },
  // Sam's Movement Eight ended Tue 1 Sep.
  { customer: 11, plan: "movement-eight", way: "provider", provider: PAYPAL, status: "ended", joined: "2026-07-01T08:45", periods: ["2026-07-01T08:45", "2026-08-01T08:45"], endedAt: "2026-09-01T08:45" },
  // Hana Costa pays by link, and paid her first month at the desk in cash: the one the desk may upgrade at once.
  { customer: 18, plan: "movement-four", way: "link", status: "active", joined: "2026-09-08T11:00", periods: ["2026-09-08T11:00"], used: 1, atDesk: true },
  // Tariq paused at the end of August.
  { customer: 13, plan: "movement-four", way: "provider", provider: STRIPE, status: "paused", joined: "2026-07-01T17:00", periods: ["2026-07-01T17:00", "2026-08-01T17:00"], pauseFrom: "2026-09-01T17:00" },
];

/** The row's word for each of Adminium's statuses (`src/manifest/memberships.ts`). */
const ROW_STATUS: Record<Status, string> = { pending: "pending", trialing: "trial", active: "active", past_due: "past_due", lapsed: "lapsed", paused: "paused", cancelling: "ending", ended: "ended" };
/** The statuses a membership still runs in. */
const RUNNING: readonly Status[] = ["trialing", "active", "past_due", "paused"];

export class DemoMemberships {
  private readonly world: LumenWorld;
  private readonly list: Membership[] = [];
  settings: MemberSettings = { ...SETTINGS, ways: [...SETTINGS.ways] };
  private serial = 0;
  private periodNumber = 1000;

  constructor(world: LumenWorld) {
    this.world = world;
    for (const seed of SEEDS) this.plant(seed);
    this.mirror();
  }

  // ── the plans ─────────────────────────────────────────────────────────────

  plan(key: string): Row | undefined {
    return this.world.get("membership_plans", key);
  }

  private line(row: Row): MemberPlanLine {
    return { key: String(row.id), name: String(row["name"]), amount: money(n(row["price"])), currency: this.world.currency, interval: String(row["period"] ?? "month"), intervalCount: n(row["period_count"]) || 1, active: row["active"] !== false };
  }

  /** A moment some periods of a plan later, on the studio's calendar (the same day of the month, the same time). */
  private later(from: number, planKey: string, count = 1): number {
    const plan = this.plan(planKey);
    const period = String(plan?.["period"] ?? "month");
    const each = n(plan?.["period_count"]) || 1;
    const { day, minute } = this.world.local(from);
    const clock = `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
    if (period === "day" || period === "week") return this.exactly(addDays(day, (period === "week" ? 7 : 1) * each * count), clock);
    const months = (period === "year" ? 12 : 1) * each * count;
    const [y, m, d] = day.split("-").map(Number) as [number, number, number];
    const moved = new Date(Date.UTC(y, m - 1 + months, d));
    return this.exactly(moved.toISOString().slice(0, 10), clock);
  }

  /**
   * A day and time on the studio's clock, to the minute even on the day the clocks change (the sample's own helper
   * takes that day's offset at noon, an hour out at midnight).
   */
  private exactly(day: string, clock: string): number {
    const wanted = Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
    const first = instantAt(day, clock);
    const got = this.world.local(first);
    const off = (got.day === day ? 0 : got.day < day ? -1440 : 1440) + got.minute - wanted;
    return first - off * 60_000;
  }

  private credits(planKey: string): number | null {
    const value = this.plan(planKey)?.["credits"];
    return value === null || value === undefined ? null : n(value);
  }

  // ── the sample ────────────────────────────────────────────────────────────

  private plant(seed: Seed): void {
    const plan = this.plan(seed.plan)!;
    const m = this.make(seed.customer, seed.plan, seed.way, seed.provider ?? null, seed.status, at(seed.joined));
    m.price = n(plan["price"]);
    m.nextPlan = seed.nextPlan ?? null;
    seed.periods.forEach((start, i) => {
      const from = at(start);
      const period = this.period(m, "period", n(plan["price"]), from, this.later(from, seed.plan), seed.plan, from);
      period.state = "paid";
      period.charged = m.way === "provider";
      period.attemptId = seed.atDesk === true ? null : this.attempt();
      const last = i === seed.periods.length - 1;
      // Every class of a period gone by was used; the one running now has what the seed says.
      const credits = this.credits(seed.plan);
      const used = last && from <= this.world.now && this.world.now < period.endsAt ? (seed.used ?? 0) : (credits ?? 0);
      this.packFor(m, period, used);
      this.payRow(m, period, seed.atDesk === true ? "cash" : "online", from);
    });
    const lastPaid = m.periods[m.periods.length - 1];
    m.paidThrough = lastPaid?.endsAt ?? null;
    m.renewsOn = m.status === "active" ? m.paidThrough : null;
    if (seed.disputed !== undefined) {
      const p = m.periods.find((x) => x.startsAt === at(seed.disputed!.start))!;
      p.state = "disputed";
      p.disputedAt = at(seed.disputed.opened);
      m.needsLookReason = "dispute";
    }
    if (seed.failed !== undefined) {
      const from = at(seed.failed.start);
      const p = this.period(m, "period", m.price, from, this.later(from, seed.plan), seed.plan, from);
      p.state = "failed";
      p.charged = true;
      p.failureMessage = DECLINED;
      m.declines = true;
      m.retries = seed.failed.retries.map(at);
      m.renewsOn = m.retries[0] ?? null;
      m.graceEndsAt = seed.failed.graceEnds === null ? null : at(seed.failed.graceEnds);
      // Lapsed: the payment service gave up, and nothing more is tried.
      if (seed.failed.lapsed === true) m.renewsOn = null;
    }
    if (seed.trialEnds !== undefined) {
      m.trialEndsAt = at(seed.trialEnds);
      m.renewsOn = m.way === "provider" ? m.trialEndsAt : null;
    }
    if (seed.pauseFrom !== undefined) {
      m.pauseFrom = at(seed.pauseFrom);
      if (m.status === "paused") m.renewsOn = null;
    }
    if (seed.cancelled === true) m.cancelAtPeriodEnd = true;
    if (seed.signupUntil !== undefined) m.signupExpiresAt = at(seed.signupUntil);
    if (seed.endedAt !== undefined) {
      m.endedAt = at(seed.endedAt);
      m.renewsOn = null;
    }
    // A pay-link member whose next period is within the days before its renewal has it written due already.
    if (m.way === "link" && m.status === "active") this.writeLinkPeriod(m, this.world.now);
  }

  private make(customer: Id, plan: string, way: Way, provider: string | null, status: Status, createdAt: number): Membership {
    this.serial += 1;
    const ids = this.list.map((m) => m.row);
    const m: Membership = {
      id: `ms_demo_${String(this.serial).padStart(4, "0")}`,
      row: Math.max(0, ...ids) + 1,
      customer,
      way,
      provider,
      status,
      plan,
      nextPlan: null,
      price: n(this.plan(plan)?.["price"]),
      paidThrough: null,
      renewsOn: null,
      cancelAtPeriodEnd: false,
      trialEndsAt: null,
      pauseFrom: null,
      priceMoveFrom: null,
      graceEndsAt: null,
      signupExpiresAt: null,
      needsLookReason: null,
      createdAt,
      endedAt: null,
      retries: [],
      declines: false,
      periods: [],
    };
    this.list.push(m);
    return m;
  }

  private attempts = 0;

  /** An online payment's id, as the payment service would name one. */
  private attempt(): string {
    this.attempts += 1;
    return `mpa_demo_${String(this.attempts).padStart(6, "0")}`;
  }

  private period(m: Membership, kind: Period["kind"], amount: number, startsAt: number, endsAt: number, plan: string, madeAt = this.world.now): Period {
    this.periodNumber += 1;
    const rows = this.list.flatMap((x) => x.periods.map((p) => p.row));
    const period: Period = {
      id: `mp_demo_${String(this.periodNumber)}`,
      row: Math.max(0, ...rows) + 1,
      kind,
      state: "due",
      amount,
      startsAt,
      endsAt,
      plan,
      heldCredits: this.credits(m.plan),
      attemptId: null,
      charged: false,
      failureMessage: null,
      disputedAt: null,
      madeAt,
      pack: null,
    };
    m.periods.push(period);
    return period;
  }

  /**
   * The studio's payment row of a period paid: online when the payment service took it, cash or card at the desk. A
   * bank transfer has no word among the row's methods, so it writes none.
   */
  private payRow(m: Membership, period: Period, method: "online" | "cash" | "card", paidAt: number): void {
    const online = method === "online";
    this.world.insert("payments", { booking_id: null, purchase_id: null, period_id: period.row, kind: "taken", amount: period.amount, method, paid_at: new Date(paidAt).toISOString(), provider: online ? (m.provider === PAYPAL ? "paypal" : "stripe") : null, payment_ref: online ? period.attemptId : null, refunded: 0, returned: 0, kept: period.amount, card_part: 0 });
  }

  /** A paid period's classes, as Offers makes them: a pack in the member's name until the period's last day. */
  private packFor(m: Membership, period: Period, used = 0): void {
    if (period.pack !== null) return;
    const plan = this.plan(period.plan);
    const credits = this.credits(period.plan);
    const uses = period.kind === "period" ? credits : period.kind === "difference" && credits !== null && credits - (period.heldCredits ?? 0) > 0 ? credits - (period.heldCredits ?? 0) : null;
    if (uses === null || plan === undefined) return;
    const customer = this.world.get("customers", m.customer);
    const taken = Math.min(used, uses);
    const row = this.world.insert("vouchers", {
      worth: "pack",
      public_name: plan["name"],
      pack_id: null,
      service_id: plan["credits_service_id"],
      holder_name: customer?.["name"] ?? null,
      holder_email: customer?.["email"] ?? null,
      uses_total: uses,
      uses_taken: taken,
      uses_left: uses - taken,
      expires_on: this.lastDay(period.endsAt),
      status: "issued",
      issued_at: new Date(period.startsAt).toISOString(),
    });
    period.pack = row.id;
  }

  /** A period's money gone back: its pack's classes still unused are taken back. */
  private recallPack(period: Period): void {
    const pack = period.pack === null ? undefined : this.world.get("vouchers", period.pack);
    if (pack === undefined) return;
    Object.assign(pack, { uses_left: 0, status: "recalled" });
  }

  /** The day a period ends on: the day before the moment the next one starts. */
  private lastDay(endsAt: number): string {
    return this.world.local(endsAt - 1).day;
  }

  // ── what the studio's tables hold of them ───────────────────────────────────

  /** The app's member and period rows, written again from Adminium's record, as its mirror writes them. */
  mirror(): void {
    const plans = (key: string | null) => (key === null ? undefined : this.plan(key));
    this.world.tables["memberships"] = this.list.map((m) => {
      const plan = plans(m.plan);
      const next = plans(m.nextPlan);
      const customer = this.world.get("customers", m.customer);
      return {
        id: m.row,
        customer_id: m.customer,
        email: customer?.["email"] ?? null,
        plan_id: m.plan,
        next_plan_id: m.nextPlan,
        status: ROW_STATUS[m.status],
        paid_through: m.paidThrough === null ? null : this.lastDay(m.paidThrough),
        renews_at: iso(m.renewsOn),
        trial_ends_at: iso(m.trialEndsAt),
        pauses_at: iso(m.pauseFrom),
        price_moves_at: iso(m.priceMoveFrom),
        way: m.way,
        legal_version: null,
        terms_accepted_at: m.status === "pending" ? null : new Date(m.createdAt).toISOString(),
        early_start: false,
        staff_note: null,
        joined_at: new Date(m.createdAt).toISOString(),
        plan_name: plan?.["name"] ?? null,
        credits: plan?.["credits"] ?? null,
        credits_for: plan?.["credits_for"] ?? null,
        credits_service_id: plan?.["credits_service_id"] ?? null,
        credits_category_id: plan?.["credits_category_id"] ?? null,
        offers_group: null,
        next_plan_name: next?.["name"] ?? null,
        counts: ["trial", "active", "past_due", "ending"].includes(ROW_STATUS[m.status]) ? 1 : 0,
        language: customer?.["language"] ?? "en-US",
      };
    });
    this.world.tables["membership_periods"] = this.list
      .flatMap((m) => m.periods.map((p) => ({ m, p })))
      .sort((a, b) => a.p.row - b.p.row)
      .map(({ m, p }) => {
        const plan = plans(p.plan);
        const credits = this.credits(p.plan);
        const uses = p.kind === "period" ? credits : p.kind === "difference" && credits !== null && credits - (p.heldCredits ?? 0) > 0 ? credits - (p.heldCredits ?? 0) : null;
        const customer = this.world.get("customers", m.customer);
        // A charge the service could not take is still owed, as the row says it.
        const state = p.state === "failed" || p.state === "open" ? "due" : p.state;
        return {
          id: p.row,
          number: 1000 + p.row,
          code: `MP-${String(1000 + p.row)}`,
          membership_id: m.row,
          kind: p.kind,
          starts_on: this.world.local(p.startsAt).day,
          ends_on: p.kind === "fee" ? this.world.local(p.startsAt).day : this.lastDay(p.endsAt),
          amount: p.amount,
          due: state === "due" ? p.amount : 0,
          state,
          made_at: new Date(p.madeAt).toISOString(),
          holder_email: customer?.["email"] ?? null,
          plan_id: p.plan,
          plan_name: plan?.["name"] ?? null,
          credits,
          credits_for: plan?.["credits_for"] ?? null,
          credits_service_id: plan?.["credits_service_id"] ?? null,
          credits_category_id: plan?.["credits_category_id"] ?? null,
          held_credits: p.heldCredits,
          pack_uses: uses,
          pack_route: uses === null ? null : 1,
          credited: state === "paid" || state === "disputed" ? 1 : 0,
          way: m.way,
          member_status: ROW_STATUS[m.status],
          language: customer?.["language"] ?? "en-US",
        };
      });
  }

  // ── the clock ─────────────────────────────────────────────────────────────

  /** What fell due by `target`, each membership's moves in time order. */
  moveTo(target: number): void {
    for (const m of this.list) {
      for (let guard = 0; guard < 400; guard += 1) {
        const next = this.nextMove(m);
        if (next === null || next.at > target) break;
        next.run(next.at);
      }
    }
    this.mirror();
  }

  private nextMove(m: Membership): { at: number; run: (at: number) => void } | null {
    const soonest = (...moves: ({ at: number | null; run: (at: number) => void } | null)[]) =>
      moves.filter((x): x is { at: number; run: (at: number) => void } => x !== null && x.at !== null).sort((a, b) => a.at - b.at)[0] ?? null;
    switch (m.status) {
      case "pending":
        return m.signupExpiresAt === null ? null : { at: m.signupExpiresAt, run: (t) => this.end(m, t) };
      case "trialing":
        return m.trialEndsAt === null ? null : { at: m.trialEndsAt, run: (t) => (m.way === "provider" && !m.cancelAtPeriodEnd ? this.firstCharge(m, t) : this.end(m, t)) };
      case "cancelling": {
        const end = m.paidThrough ?? m.trialEndsAt;
        return end === null ? null : { at: end, run: (t) => this.end(m, t) };
      }
      case "active": {
        if (m.paidThrough === null) return null;
        const pause = m.pauseFrom === null ? null : { at: m.pauseFrom, run: () => this.pauseNow(m) };
        if (m.way === "link") {
          const due = this.linkPeriodDue(m);
          const write = due === undefined && !m.cancelAtPeriodEnd ? { at: m.paidThrough - (this.settings.renewDaysBefore ?? 3) * DAY_MS, run: (t: number) => this.writeLinkPeriod(m, t) } : null;
          const end = { at: m.paidThrough, run: (t: number) => (m.cancelAtPeriodEnd ? this.end(m, t) : this.linkUnpaid(m, t)) };
          return soonest(pause, write, end);
        }
        const renew = m.renewsOn === null ? null : { at: m.renewsOn, run: (t: number) => (m.cancelAtPeriodEnd ? this.end(m, t) : this.renew(m, t)) };
        return soonest(pause, renew);
      }
      case "past_due": {
        const retry = m.retries[0] === undefined ? null : { at: m.retries[0], run: () => this.retry(m) };
        const grace = m.graceEndsAt === null ? null : { at: m.graceEndsAt, run: (t: number) => (m.way === "provider" ? this.lapse(m) : this.end(m, t)) };
        return soonest(retry, grace);
      }
      default:
        return null;
    }
  }

  private end(m: Membership, t: number): void {
    m.status = "ended";
    m.endedAt = t;
    m.renewsOn = null;
    m.retries = [];
    // Its periods still owed are void, and their pay pages with them.
    for (const p of m.periods) if (p.state === "due" || p.state === "failed") p.state = "void";
  }

  private lapse(m: Membership): void {
    m.status = "lapsed";
    m.renewsOn = null;
    m.retries = [];
    m.graceEndsAt = null;
  }

  private pauseNow(m: Membership): void {
    m.status = "paused";
    m.renewsOn = null;
  }

  /** A card membership's renewal: charged at its moment, the plan booked for it coming in, unless the card is declined. */
  private renew(m: Membership, t: number): void {
    const planKey = m.nextPlan ?? m.plan;
    if (m.priceMoveFrom !== null && m.priceMoveFrom <= t) {
      m.price = n(this.plan(m.plan)?.["price"]);
      m.priceMoveFrom = null;
    }
    const price = m.nextPlan !== null ? n(this.plan(m.nextPlan)?.["price"]) : m.price;
    const period = this.period(m, "period", price, t, this.later(t, planKey), planKey, t);
    period.charged = true;
    if (m.declines) {
      period.state = "failed";
      period.failureMessage = DECLINED;
      m.status = "past_due";
      m.graceEndsAt = t + (this.settings.graceDays ?? 7) * DAY_MS;
      m.retries = [t + 5 * DAY_MS].filter((r) => r < m.graceEndsAt!);
      m.renewsOn = m.retries[0] ?? null;
      return;
    }
    this.paid(m, period, this.attempt());
  }

  private retry(m: Membership): void {
    m.retries.shift();
    m.renewsOn = m.retries[0] ?? null;
    const failed = m.periods.find((p) => p.state === "failed");
    if (failed === undefined) return;
    if (m.declines) {
      failed.failureMessage = DECLINED;
      return;
    }
    this.paid(m, failed, this.attempt());
  }

  /** A trial with a card turns into its first charge when it ends. */
  private firstCharge(m: Membership, t: number): void {
    m.trialEndsAt = m.trialEndsAt ?? t;
    const planKey = m.nextPlan ?? m.plan;
    const period = this.period(m, "period", n(this.plan(planKey)?.["price"]), t, this.later(t, planKey), planKey, t);
    period.charged = true;
    this.paid(m, period, this.attempt());
  }

  /** A pay-link member's next period, written due ahead of the renewal, with the plan booked for it. */
  private writeLinkPeriod(m: Membership, t: number): void {
    if (m.paidThrough === null || m.cancelAtPeriodEnd || this.linkPeriodDue(m) !== undefined) return;
    if (m.paidThrough - (this.settings.renewDaysBefore ?? 3) * DAY_MS > t) return;
    const planKey = m.nextPlan ?? m.plan;
    const price = m.nextPlan !== null ? n(this.plan(planKey)?.["price"]) : m.price;
    this.period(m, "period", price, m.paidThrough, this.later(m.paidThrough, planKey), planKey, Math.max(t, m.paidThrough - (this.settings.renewDaysBefore ?? 3) * DAY_MS));
  }

  private linkPeriodDue(m: Membership): Period | undefined {
    return m.periods.find((p) => p.kind === "period" && p.state === "due" && p.startsAt === m.paidThrough);
  }

  /** A pay-link renewal still unpaid when the paid time runs out: past due, under the studio's grace for pay links. */
  private linkUnpaid(m: Membership, t: number): void {
    this.writeLinkPeriod(m, t);
    m.status = "past_due";
    m.graceEndsAt = t + (this.settings.linkGraceDays ?? 7) * DAY_MS;
    m.renewsOn = null;
  }

  /**
   * A period's money in: the period paid, its pack made, and the membership moved on with it. A renewal paid moves the
   * paid time to its end and brings in the plan it pays for; an upgrade's difference brings in the new plan now.
   */
  private paid(m: Membership, period: Period, attemptId: string | null, atDesk: "cash" | "card" | null = null): void {
    period.state = "paid";
    period.attemptId = attemptId;
    period.failureMessage = null;
    if (attemptId !== null) this.payRow(m, period, "online", this.world.now);
    else if (atDesk !== null) this.payRow(m, period, atDesk, this.world.now);
    if (period.kind === "difference") {
      if (m.nextPlan !== null) {
        m.plan = m.nextPlan;
        m.price = n(this.plan(m.plan)?.["price"]);
        m.nextPlan = null;
      }
      this.packFor(m, period);
      return;
    }
    if (period.plan !== m.plan) {
      m.plan = period.plan;
      m.price = period.amount;
    }
    if (m.nextPlan === period.plan) m.nextPlan = null;
    this.packFor(m, period);
    if (m.paidThrough === null || period.endsAt > m.paidThrough) m.paidThrough = period.endsAt;
    m.status = m.cancelAtPeriodEnd ? "cancelling" : "active";
    m.graceEndsAt = null;
    m.retries = [];
    m.trialEndsAt = m.status === "active" ? null : m.trialEndsAt;
    m.renewsOn = m.way === "provider" && !m.cancelAtPeriodEnd ? m.paidThrough : m.way === "link" ? m.paidThrough : null;
    m.signupExpiresAt = null;
  }

  // ── Adminium's record, as the desk reads it ─────────────────────────────────

  private byId(id: string): Membership {
    const m = this.list.find((x) => x.id === id);
    if (m === undefined) throw new DemoRefusal(404, "NOT_FOUND", "No such membership.");
    return m;
  }

  record(m: Membership): MemberRecord {
    const now = this.world.now;
    return {
      id: m.id,
      memberKey: String(m.row),
      customerKey: String(m.customer),
      way: m.way,
      provider: m.provider,
      mode: "live",
      status: m.status,
      planKey: m.plan,
      nextPlanKey: m.nextPlan,
      priceAmount: money(m.price),
      currency: this.world.currency,
      paidThrough: iso(m.paidThrough),
      renewsOn: iso(m.renewsOn),
      cancelAtPeriodEnd: m.cancelAtPeriodEnd,
      trialEndsAt: iso(m.trialEndsAt),
      pauseFrom: iso(m.pauseFrom),
      priceMoveFrom: iso(m.priceMoveFrom),
      needsLook: m.needsLookReason !== null,
      needsLookReason: m.needsLookReason,
      signupOpen: m.status === "pending" && (m.signupExpiresAt === null || m.signupExpiresAt > now),
      signupExpiresAt: m.status === "pending" ? iso(m.signupExpiresAt) : null,
      graceEndsAt: m.status === "past_due" ? iso(m.graceEndsAt) : null,
      createdAt: new Date(m.createdAt).toISOString(),
      endedAt: iso(m.endedAt),
    };
  }

  /** The actions Adminium gives on a membership now, as its staff routes do: every one, to the owner the demo signs in as. */
  private actionsOf(m: Membership): MemberAction[] {
    const out: MemberAction[] = [];
    const running = RUNNING.includes(m.status);
    if (m.status === "active" && !m.cancelAtPeriodEnd && m.pauseFrom === null && m.way !== "trial") out.push("pause");
    if (m.status === "paused" || m.pauseFrom !== null) out.push("resume");
    if (running && !m.cancelAtPeriodEnd) out.push("cancel");
    if ((m.cancelAtPeriodEnd || (m.status === "cancelling" && m.way !== "provider")) && m.status !== "ended") out.push("undo-cancel");
    if (["active", "trialing"].includes(m.status) && !m.cancelAtPeriodEnd) out.push("change");
    if (this.settings.upgradesAtOnce && m.way === "link" && m.status === "active" && !m.cancelAtPeriodEnd) out.push("upgrade");
    if (m.way === "link" && m.status !== "ended") out.push("desk-payment");
    if (m.status !== "ended") out.push("cancel-now");
    if (running && !m.cancelAtPeriodEnd && m.way !== "trial") out.push("move-price");
    if (m.way === "trial" && m.status === "trialing") out.push("end-trial");
    return out;
  }

  /** The paid period running now, and what of it is unused (rounded down to the cent). */
  private running(m: Membership): Period | undefined {
    const now = this.world.now;
    return m.periods.find((p) => p.kind === "period" && (p.state === "paid" || p.state === "disputed") && p.startsAt <= now && now < p.endsAt);
  }

  private part(amount: number, left: number, span: number): number {
    return Math.floor((amount * 100 * Math.max(0, Math.min(left, span))) / Math.max(1, span)) / 100;
  }

  panel(memberRow: Row): MemberPanel | null {
    const m = this.list.find((x) => same(x.row, memberRow.id));
    if (m === undefined) return null;
    const running = this.running(m);
    const plan = this.plan(m.plan);
    return {
      membership: this.record(m),
      periods: [...m.periods]
        .sort((a, b) => b.startsAt - a.startsAt || b.row - a.row)
        .map((p) => ({
          id: p.id,
          kind: p.kind,
          state: p.state,
          amount: money(p.amount),
          currency: this.world.currency,
          startsAt: new Date(p.startsAt).toISOString(),
          endsAt: new Date(p.endsAt).toISOString(),
          attemptId: p.attemptId,
          periodKey: String(p.row),
          provider: p.charged ? m.provider : null,
          failureMessage: p.state === "failed" ? p.failureMessage : null,
          disputedAt: iso(p.disputedAt),
        })),
      actions: this.actionsOf(m),
      unused: running === undefined || running.attemptId === null ? null : { periodId: running.id, amount: money(this.part(running.amount, running.endsAt - this.world.now, running.endsAt - running.startsAt)) },
      plan: plan === undefined ? null : this.line(plan),
      plans: this.world
        .all("membership_plans")
        .filter((p) => p["active"] !== false && String(p.id) !== m.plan)
        .map((p) => this.line(p)),
      mayRefund: true,
    };
  }

  /** What the desk reads of memberships: the tables, and what Adminium tells the owner of them. */
  rows(): MemberRows {
    const copy = <T>(value: T): T => structuredClone(value);
    const looks: Record<string, string> = {};
    for (const m of this.list) if (m.needsLookReason !== null) looks[String(m.row)] = m.needsLookReason;
    return {
      on: this.settings.enabled,
      plans: copy(this.world.all("membership_plans")).sort((a, b) => n(a["sort"]) - n(b["sort"])),
      planServices: copy(this.world.all("plan_services")),
      members: copy(this.world.all("memberships")),
      periods: copy(this.world.all("membership_periods")).sort((a, b) => String(b["starts_on"]).localeCompare(String(a["starts_on"])) || n(b.id) - n(a.id)),
      vouchers: copy(this.world.all("vouchers")),
      groups: [],
      settings: { ...this.settings, ways: [...this.settings.ways] },
      canManage: true,
      looks,
    };
  }

  saveSettings(version: number, change: Partial<Omit<MemberSettings, "id" | "version">>): MemberSettings {
    if (version !== this.settings.version) throw new DemoRefusal(409, "WRITE_CONFLICT", "The settings changed meanwhile.", { reason: "stale" });
    this.settings = { ...this.settings, ...change, version: this.settings.version + 1 };
    return { ...this.settings, ways: [...this.settings.ways] };
  }

  // ── the staff's actions ───────────────────────────────────────────────────

  /** What an upgrade at once makes due now: the price's difference over what is left of the paid period running. */
  preview(id: string, planKey: string, staff = true): UpgradePreview {
    const m = this.byId(id);
    if (staff && !this.actionsOf(m).includes("upgrade")) throw new DemoRefusal(403, "FORBIDDEN", "This needs payments.manage.");
    const plan = this.plan(planKey);
    if (plan === undefined) throw new DemoRefusal(422, "VALIDATION_FAILED", "No such plan.", { field: "plan", reason: "plan" });
    this.mayUpgrade(m, plan);
    const then = n(plan["price"]);
    const running = this.running(m);
    if (running === undefined || m.status === "trialing") return { amount: money(0), currency: this.world.currency, until: null, then: money(then) };
    const amount = Math.min(then, this.part(then - m.price, running.endsAt - this.world.now, running.endsAt - running.startsAt));
    return { amount: money(amount), currency: this.world.currency, until: new Date(running.endsAt).toISOString(), then: money(then) };
  }

  private mayUpgrade(m: Membership, plan: Row): void {
    const current = this.plan(m.plan);
    const sameCycle = current !== undefined && current["period"] === plan["period"] && n(current["period_count"]) === n(plan["period_count"]);
    if (String(plan.id) === m.plan || !this.settings.upgradesAtOnce || !sameCycle || !(n(plan["price"]) > m.price)) {
      throw new DemoRefusal(409, "NOT_AN_UPGRADE", "This change takes effect at the next renewal.", { reason: "not-an-upgrade" });
    }
  }

  /** An upgrade at once: by link, its difference written due and the plan booked until it is paid; by card, charged now. */
  private upgrade(m: Membership, planKey: string): Period | null {
    const plan = this.plan(planKey);
    if (plan === undefined) throw new DemoRefusal(422, "VALIDATION_FAILED", "No such plan.", { field: "plan", reason: "plan" });
    this.mayUpgrade(m, plan);
    const told = this.preview(m.id, planKey, false);
    const running = this.running(m);
    m.nextPlan = planKey;
    if (running === undefined || Number(told.amount) <= 0) return null;
    const difference = this.period(m, "difference", Number(told.amount), this.world.now, running.endsAt, planKey);
    if (m.way === "provider") this.paid(m, difference, this.attempt());
    return difference;
  }

  act(id: string, input: MemberActionInput): void {
    const m = this.byId(id);
    if (!this.actionsOf(m).includes(input.action)) throw new DemoRefusal(422, "VALIDATION_FAILED", "This cannot be done to this membership now.", { reason: "not-now" });
    const now = this.world.now;
    switch (input.action) {
      case "pause":
        m.pauseFrom = m.paidThrough;
        break;
      case "resume":
        this.resume(m);
        break;
      case "cancel":
        this.cancel(m);
        break;
      case "undo-cancel":
        this.undoCancel(m);
        break;
      case "change":
        this.change(m, input.plan);
        break;
      case "upgrade":
        this.upgrade(m, input.plan);
        break;
      case "desk-payment": {
        const period = m.periods.find((p) => p.id === input.periodId && p.state === "due");
        if (period === undefined) throw new DemoRefusal(422, "VALIDATION_FAILED", "This period is not due.", { reason: "not-now" });
        this.paid(m, period, null, input.way === "bank-transfer" ? null : input.way);
        break;
      }
      case "cancel-now": {
        const running = this.running(m);
        if (input.refund !== null && running !== undefined) {
          const amount = Number(input.refund);
          if (amount >= running.amount) {
            running.state = "refunded";
            this.recallPack(running);
          }
        }
        this.end(m, now);
        m.paidThrough = m.paidThrough === null ? null : Math.min(m.paidThrough, now);
        break;
      }
      case "move-price":
        m.priceMoveFrom = this.firstRenewalFrom(m, now + 30 * DAY_MS);
        break;
      case "end-trial":
        m.trialEndsAt = Date.parse(input.endsAt);
        break;
    }
    this.mirror();
  }

  /** The first renewal at or after a moment: where a price rise may start, 30 days' notice given. */
  private firstRenewalFrom(m: Membership, from: number): number | null {
    let at = m.paidThrough;
    for (let guard = 0; at !== null && at < from && guard < 60; guard += 1) at = this.later(at, m.plan);
    return at;
  }

  private resume(m: Membership): void {
    const now = this.world.now;
    if (m.status === "active" && m.pauseFrom !== null && m.pauseFrom > now) {
      m.pauseFrom = null;
      return;
    }
    // A pause running ends: a new paid period starts today, charged by card, or due by link.
    m.pauseFrom = null;
    m.status = "active";
    const period = this.period(m, "period", m.price, now, this.later(now, m.plan), m.plan);
    if (m.way === "provider") {
      period.charged = true;
      this.paid(m, period, this.attempt());
    } else {
      m.status = "past_due";
      m.graceEndsAt = now + (this.settings.linkGraceDays ?? 7) * DAY_MS;
    }
  }

  private cancel(m: Membership): void {
    m.cancelAtPeriodEnd = true;
    m.status = "cancelling";
    m.renewsOn = null;
    m.pauseFrom = null;
    for (const p of m.periods) if (p.state === "due" && p.kind === "period" && m.paidThrough !== null && p.startsAt >= m.paidThrough) p.state = "void";
  }

  private undoCancel(m: Membership): void {
    m.cancelAtPeriodEnd = false;
    const trial = m.trialEndsAt !== null && m.trialEndsAt > this.world.now && m.periods.every((p) => p.state !== "paid");
    m.status = trial ? "trialing" : "active";
    m.renewsOn = trial ? (m.way === "provider" ? m.trialEndsAt : null) : m.paidThrough;
  }

  private change(m: Membership, planKey: string): void {
    if (this.plan(planKey) === undefined) throw new DemoRefusal(422, "VALIDATION_FAILED", "No such plan.", { field: "plan", reason: "plan" });
    m.nextPlan = planKey === m.plan ? null : planKey;
  }

  /** A period's payment given back through the refund flow: the whole of it ends it and takes its classes back. */
  refund(attemptId: string, amount: number): boolean {
    for (const m of this.list) {
      const period = m.periods.find((p) => p.attemptId === attemptId);
      if (period === undefined) continue;
      const pay = this.world.all("payments").find((p) => same(p["period_id"], period.row) && p["payment_ref"] === attemptId);
      if (amount > (pay === undefined ? period.amount : n(pay["kept"]))) throw new DemoRefusal(409, "BALANCE_EXCEEDED", "More than the payment keeps.");
      if (pay !== undefined) Object.assign(pay, { refunded: n(pay["refunded"]) + amount, returned: n(pay["returned"]) + amount, kept: Math.max(0, n(pay["kept"]) - amount) });
      if (pay === undefined ? amount >= period.amount : n(pay["kept"]) <= 0) {
        period.state = "refunded";
        this.recallPack(period);
        // The whole period running now given back ends the membership's paid time with it.
        if (period.kind === "period" && period.endsAt === m.paidThrough && period.startsAt <= this.world.now) {
          m.paidThrough = this.world.now;
          this.end(m, this.world.now);
        }
      }
      this.mirror();
      return true;
    }
    return false;
  }

  // ── the member's own, as the public door answers them ───────────────────────

  private ofCustomer(customer: Id | undefined): Membership[] {
    if (customer === undefined) return [];
    const now = this.world.now;
    return this.list.filter((m) => same(m.customer, customer) && (m.status !== "ended" || (m.endedAt !== null && now - m.endedAt < 90 * DAY_MS)));
  }

  private current(m: Membership): boolean {
    const now = this.world.now;
    switch (m.status) {
      case "trialing":
        return m.trialEndsAt !== null && now < m.trialEndsAt;
      case "active":
      case "paused":
        return m.paidThrough !== null && now < m.paidThrough;
      case "past_due":
        return m.graceEndsAt !== null && now < m.graceEndsAt;
      case "cancelling": {
        const end = m.paidThrough ?? m.trialEndsAt;
        return end !== null && now < end;
      }
      default:
        return false;
    }
  }

  private publicActions(m: Membership): PublicMembershipAction[] {
    const out: PublicMembershipAction[] = [];
    if (m.way === "link" && m.status !== "ended" && m.periods.some((p) => p.state === "due")) out.push("pay");
    const running = RUNNING.includes(m.status);
    if (running && !m.cancelAtPeriodEnd) out.push("cancel");
    if ((m.cancelAtPeriodEnd || (m.status === "cancelling" && m.way !== "provider")) && m.status !== "ended") out.push("undo-cancel");
    if (m.way === "provider" && m.status !== "pending" && m.status !== "ended") out.push("manage");
    if (["active", "trialing"].includes(m.status) && !m.cancelAtPeriodEnd) {
      out.push("change");
      if (this.settings.upgradesAtOnce) out.push("upgrade");
    }
    if (m.way === "trial" && m.status === "trialing" && this.settings.ways.includes("provider")) out.push("join");
    if (m.status !== "ended" && this.world.now <= m.createdAt + 14 * DAY_MS) out.push("withdraw");
    return out;
  }

  /** The plans on sale and the ways open, as `memberships.available` answers them. */
  available(): { plans: PublicMembershipPlan[]; ways: PublicMembershipWays } {
    const on = this.settings.enabled;
    const ways = this.settings.ways;
    return {
      plans: on
        ? this.world
            .all("membership_plans")
            .filter((p) => p["active"] !== false)
            .map((p) => ({
              key: String(p.id),
              name: String(p["name"]),
              amount: money(n(p["price"])),
              currency: this.world.currency,
              period: String(p["period"] ?? "month") as PublicMembershipPlan["period"],
              periodCount: n(p["period_count"]) || 1,
              trialDays: this.settings.trialsOn ? n(p["trial_days"]) : 0,
              joiningFee: p["joining_fee"] === null || p["joining_fee"] === undefined ? null : money(n(p["joining_fee"])),
              minimumPeriods: p["minimum_periods"] === null || p["minimum_periods"] === undefined ? null : n(p["minimum_periods"]),
              maxPeriods: p["max_periods"] === null || p["max_periods"] === undefined ? null : n(p["max_periods"]),
              maxQuantity: 1,
            }))
        : [],
      ways: {
        provider: on && ways.includes("provider"),
        trial: on && this.settings.trialsOn && !this.settings.trialsNeedCard && ways.includes("trial"),
        trialWithCard: on && this.settings.trialsOn && ways.includes("provider"),
        link: on && ways.includes("link"),
        trialCredits: this.settings.trialCredits,
      },
    };
  }

  mine(customer: Id | undefined): { member: boolean; memberships: PublicMembership[] } {
    const shown = this.ofCustomer(customer);
    return {
      member: shown.some((m) => this.current(m)),
      memberships: shown.map((m) => ({
        id: m.id,
        status: m.status,
        current: this.current(m),
        plan: m.plan,
        nextPlan: m.nextPlan,
        quantity: 1,
        way: m.way,
        paidThrough: iso(m.paidThrough),
        renewsAt: iso(m.cancelAtPeriodEnd ? null : m.renewsOn),
        trialEndsAt: iso(m.trialEndsAt),
        endsAt: iso(m.cancelAtPeriodEnd || m.status === "cancelling" ? (m.paidThrough ?? m.trialEndsAt) : m.endedAt),
        actions: this.publicActions(m),
        service: m.provider === STRIPE ? "stripe" : m.provider === PAYPAL ? "paypal" : null,
      })),
    };
  }

  /**
   * The cancel page, as Adminium's job does it: the one live membership of the person with that address (of the plan
   * named, where they hold two) is cancelled at its period's end; anything else is left for the studio to look at.
   * The answer says nothing of what matched.
   */
  cancelByForm(email: string, plan: string | undefined): void {
    const customer = this.world.customerByEmail(email);
    if (customer === undefined) return;
    const live = this.ofCustomer(customer.id as Id).filter((m) => m.status !== "ended" && m.status !== "pending" && (plan === undefined || m.plan === plan));
    if (live.length === 1 && live[0]!.status !== "cancelling") this.memberAct(live[0]!, "cancel");
  }

  /** One of the person's own, or the refusal the public door gives for anyone else's. */
  theirs(id: string, customer: Id | undefined): Membership {
    const m = this.list.find((x) => x.id === id);
    if (m === undefined || customer === undefined || !same(m.customer, customer)) throw new DemoRefusal(404, "PUBLIC_REF_NOT_FOUND", "No such resource.");
    return m;
  }

  /** A start: a trial without a card begins now; by card or by link, the sign-up waits for the payment page. */
  start(customer: Id, planKey: string, way: Way): Membership {
    const plan = this.plan(planKey);
    if (plan === undefined || plan["active"] === false || !this.settings.enabled) throw new DemoRefusal(404, "PUBLIC_REF_NOT_FOUND", "No such resource.");
    const theirs = this.ofCustomer(customer);
    if (theirs.some((m) => m.status !== "ended")) throw new DemoRefusal(409, "PUBLIC_MEMBERSHIP_REFUSED", "You are a member already.", { reason: "already-a-member" });
    const trialDays = this.settings.trialsOn ? n(plan["trial_days"]) : 0;
    const hadTrial = this.list.some((m) => same(m.customer, customer) && (m.trialEndsAt !== null || m.way === "trial"));
    const now = this.world.now;
    if (way === "trial") {
      if (trialDays <= 0) throw new DemoRefusal(409, "PUBLIC_MEMBERSHIP_REFUSED", "This plan has no free trial.", { reason: "way-off" });
      if (hadTrial) throw new DemoRefusal(409, "PUBLIC_MEMBERSHIP_REFUSED", "A free trial was used already.", { reason: "trial-used" });
      const m = this.make(customer, planKey, "trial", null, "trialing", now);
      m.trialEndsAt = now + trialDays * DAY_MS;
      this.mirror();
      return m;
    }
    const m = this.make(customer, planKey, way, way === "provider" ? STRIPE : null, "pending", now);
    m.signupExpiresAt = now + DAY_MS;
    // A plan with a free trial starts with one when paid by card, unless the person had one here already.
    if (way === "provider" && trialDays > 0 && !hadTrial) m.trialEndsAt = now + trialDays * DAY_MS;
    this.mirror();
    return m;
  }

  /** Back from the payment page, paid: a sign-up finished, a due period paid, a trial turned into a card membership. */
  settlePage(id: string, kind: "start" | "pay" | "join"): void {
    const m = this.list.find((x) => x.id === id);
    if (m === undefined) return;
    const now = this.world.now;
    if (kind === "start" && m.status === "pending") {
      m.signupExpiresAt = null;
      if (m.trialEndsAt !== null && m.trialEndsAt > now) {
        m.status = "trialing";
        m.renewsOn = m.trialEndsAt;
      } else {
        const period = this.period(m, "period", m.price, now, this.later(now, m.plan), m.plan);
        period.charged = m.way === "provider";
        this.paid(m, period, this.attempt());
      }
    } else if (kind === "join" && m.status === "trialing" && m.way === "trial") {
      m.way = "provider";
      m.provider = STRIPE;
      // In the trial's last two days the paid month starts today; before, the card is charged when the trial ends.
      if (m.trialEndsAt === null || m.trialEndsAt - now <= 2 * DAY_MS) this.firstCharge(m, now);
      else m.renewsOn = m.trialEndsAt;
    } else if (kind === "pay") {
      const due = m.periods.filter((p) => p.state === "due" || p.state === "failed").sort((a, b) => a.startsAt - b.startsAt)[0];
      if (due !== undefined) this.paid(m, due, this.attempt());
      else if (m.status === "lapsed") {
        const period = this.period(m, "period", m.price, now, this.later(now, m.plan), m.plan);
        period.charged = m.way === "provider";
        this.paid(m, period, this.attempt());
      }
    }
    this.mirror();
  }

  /** The member's own action; a page to go to, or null when it is done here. */
  memberAct(m: Membership, action: "cancel" | "undo-cancel" | "change" | "upgrade" | "withdraw", plan?: string): "page" | null {
    const actions = this.publicActions(m);
    if (!actions.includes(action)) throw new DemoRefusal(409, "PUBLIC_MEMBERSHIP_REFUSED", "This cannot be done now.", { reason: "not-now" });
    let page: "page" | null = null;
    switch (action) {
      case "cancel":
        if (m.status === "trialing" && m.way === "trial") this.end(m, this.world.now);
        else this.cancel(m);
        break;
      case "undo-cancel":
        this.undoCancel(m);
        break;
      case "change":
        this.change(m, plan!);
        break;
      case "upgrade": {
        const difference = this.upgrade(m, plan!);
        // By link the difference is paid on its pay page; by card it was charged now.
        if (difference !== null && difference.state === "due") page = "page";
        break;
      }
      case "withdraw": {
        // Within the fourteen days: it ends now, and what was paid of the time not used goes back.
        const running = this.running(m);
        if (running !== undefined) {
          running.state = "refunded";
          this.recallPack(running);
        }
        m.paidThrough = m.paidThrough === null ? null : Math.min(m.paidThrough, this.world.now);
        this.end(m, this.world.now);
        break;
      }
    }
    this.mirror();
    return page;
  }

  /** The studio's member rows of one person, and their periods: what the public door lets a member read. */
  ownRows(customer: Id | undefined): { members: Row[]; periods: Row[] } {
    if (customer === undefined) return { members: [], periods: [] };
    const members = this.world.all("memberships").filter((r) => same(r["customer_id"], customer));
    const ids = new Set(members.map((r) => String(r.id)));
    return {
      members: structuredClone(members.map((r) => ({ id: r.id, plan_id: r["plan_id"], status: r["status"] }))),
      periods: structuredClone(this.world.all("membership_periods").filter((p) => ids.has(String(p["membership_id"]))).map((p) => ({ id: p.id, code: p["code"], membership_id: p["membership_id"], kind: p["kind"], starts_on: p["starts_on"], ends_on: p["ends_on"], amount: p["amount"], state: p["state"] }))),
    };
  }

  /** For the demo's own tests and card: a membership by its member row. */
  byRow(row: Id): MemberRecord | null {
    const m = this.list.find((x) => same(x.row, row));
    return m === undefined ? null : this.record(m);
  }
}
