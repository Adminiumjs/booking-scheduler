/**
 * Selling memberships: a plan, paid every period until it ends (Adminium 0.4.0-rc.13 and later).
 *
 * Adminium keeps each membership in its own record and mirrors it into the studio's tables named here: the plans the
 * studio sells, one member row per membership, and one row per period paid or owed. Every column named here on a
 * member row or a period is written by Adminium alone; no role and no page writes one (`roles.ts`). A period is paid
 * through the period payable in `payments.ts`.
 *
 * It arrives switched off. Whoever manages payments in Adminium switches it on, once a payment service is live and
 * they have chosen what happens when a renewal fails: nothing here chooses that.
 *
 * What a member gets comes from the plan: credits each paid period, as a pack in their name (the periods' postings in
 * `tables.ts`), the services that are members-only (`plan_services`, read by the members' door in `public.ts`), and a
 * member price through an Offers group (the members' posting).
 */
import { MEMBER_STATUSES } from "./tables.ts";

/** Where a member comes back to on the studio's pages, after paying or managing their card. */
export const MEMBERSHIP_RETURN = "/membership";

/** Adminium's word for each status, and the member row's value for it. */
const STATUS_VALUES = { pending: "pending", trialing: "trial", active: "active", pastDue: "past_due", lapsed: "lapsed", paused: "paused", cancelling: "ending", ended: "ended" } as const;

// Every value Adminium writes is one the column holds, and each only once.
for (const value of Object.values(STATUS_VALUES)) if (!(value in MEMBER_STATUSES)) throw new Error(`memberships.status has no "${value}"`);

export const MEMBERSHIPS = [
  {
    members: "memberships",
    plans: {
      table: "membership_plans",
      name: "name",
      amount: "price",
      currency: { connection: true },
      period: "period",
      periodCount: "period_count",
      trialDays: "trial_days",
      active: "active",
      // One place per membership: no family plans.
      quantity: null,
      joiningFee: "joining_fee",
      maxPeriods: "max_periods",
      minimumPeriods: "minimum_periods",
    },
    member: {
      customer: "customer_id",
      email: "email",
      plan: "plan_id",
      nextPlan: "next_plan_id",
      status: { column: "status", values: STATUS_VALUES },
      paidThrough: "paid_through",
      renewsAt: "renews_at",
      trialEndsAt: "trial_ends_at",
      // For the e-mails that tell a member a pause or a new price is coming.
      pausesAt: "pauses_at",
      priceMovesAt: "price_moves_at",
      way: "way",
      legal: { version: "legal_version", acceptedAt: "terms_accepted_at", earlyStart: "early_start" },
    },
    periods: {
      table: "membership_periods",
      membership: "membership_id",
      kind: "kind",
      trials: true,
      start: "starts_on",
      end: "ends_on",
      amount: "amount",
      due: "due",
      plan: "plan_id",
      state: { column: "state", due: "due", paid: "paid", refunded: "refunded", disputed: "disputed", void: "void" },
    },
    returnTo: MEMBERSHIP_RETURN,
  },
];
