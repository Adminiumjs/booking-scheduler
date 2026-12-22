/**
 * The customer pages' door to memberships: Adminium's calls (`api.ts`), with what the studio's own rows add to them.
 *
 *   - A plan's own line ("4 private Reformer Pilates sessions a month") and its classes come from the studio's plans
 *     (`membership_plans`, open to anyone while on sale); the services it covers from `plan_services`. Adminium's
 *     `available` says which plans are on sale, at what price, and which ways of joining are open: a plan only the
 *     studio's rows name is never shown.
 *   - A member's last payments come from the periods Adminium writes (`membership_periods`), read through the member's
 *     own rows: never anyone else's.
 */
import type { Row } from "@adminiumjs/public-client";

import { MembershipsUnread, stillPaying, type StillPaying } from "./state.ts";
import type { PublicCancelFormInput, PublicMembership, PublicMembershipPlan, PublicMemberships, PublicMembershipWays } from "./api.ts";

export interface Plan extends PublicMembershipPlan {
  /** The studio's own line for what it gives; null where it wrote none. */
  gives: string | null;
  /** Classes each period, as a pack in the member's name; null: unlimited, or none. */
  credits: number | null;
  /** The services it covers: a members-only one books through the members' door. */
  services: string[];
}

/** What is on sale, and how one may join now. */
export interface Offer {
  plans: Plan[];
  ways: PublicMembershipWays;
  /** Whether the UK subscription rules apply to what is joined here now: the join shows the key information. */
  ukRules?: boolean;
  /** The services each plan covers, by its key: those no longer on sale too, which their members keep. */
  coverOf?: Record<string, string[]>;
}

export interface Mine {
  member: boolean;
  memberships: PublicMembership[];
}

/** One period paid or owed, newest first. Amounts as Adminium wrote them. */
export interface Payment {
  code: string;
  kind: "period" | "difference" | "fee" | string;
  startsOn: string;
  endsOn: string;
  amount: string;
  state: "due" | "paid" | "refunded" | "disputed" | "void" | string;
}

export interface MembershipDoor extends Omit<PublicMemberships, "available"> {
  /** The plans on sale, with the studio's words, and the ways open. */
  offer(signal?: AbortSignal): Promise<Offer>;
  /** A membership's payments, newest first: none where the install serves no read of them. */
  payments(membership: PublicMembership): Promise<Payment[]>;
}

/** The studio's rows the door adds to Adminium's answers; each null where the install's key reads none. */
export interface MembershipRows {
  plans: (() => Promise<Row[]>) | null;
  planServices: (() => Promise<Row[]>) | null;
  members: (() => Promise<Row[]>) | null;
  periods: (() => Promise<Row[]>) | null;
}

const text = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
const count = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

/** Adminium's word for a status, as the studio's member row holds it (`src/manifest/memberships.ts`). */
const ROW_STATUS: Record<PublicMembership["status"], string> = { pending: "pending", trialing: "trial", active: "active", past_due: "past_due", lapsed: "lapsed", paused: "paused", cancelling: "ending", ended: "ended" };

/**
 * The studio's member row for one of the person's memberships: of its plan, and of its status where two are of the
 * same plan (an ended one beside a live one). Adminium names its own record, not the row, so the plan is the link.
 */
export function rowOf(rows: readonly Row[], membership: Pick<PublicMembership, "plan" | "status">): Row | null {
  const ofPlan = rows.filter((row) => String(row["plan_id"] ?? "") === membership.plan);
  return ofPlan.find((row) => row["status"] === ROW_STATUS[membership.status]) ?? ofPlan.find((row) => row["status"] !== "ended") ?? ofPlan[0] ?? null;
}

export function membershipDoor(calls: PublicMemberships, rows: MembershipRows): MembershipDoor {
  const quiet = async (read: (() => Promise<Row[]>) | null): Promise<Row[]> => {
    if (read === null) return [];
    try {
      return await read();
    } catch {
      return [];
    }
  };
  return {
    async offer(signal) {
      const [answer, own, covers] = await Promise.all([calls.available(signal === undefined ? {} : { signal }), quiet(rows.plans), quiet(rows.planServices)]);
      const byKey = new Map(own.map((row) => [String(row["id"]), row]));
      const sort = (key: string) => count(byKey.get(key)?.["sort"]) ?? 0;
      const plans = answer.plans
        .map((plan) => {
          const row = byKey.get(plan.key);
          return {
            ...plan,
            gives: text(row?.["description"]),
            credits: count(row?.["credits"]),
            services: covers.filter((c) => String(c["plan_id"]) === plan.key).map((c) => String(c["service_id"])),
          };
        })
        .sort((a, b) => sort(a.key) - sort(b.key));
      const coverOf: Record<string, string[]> = {};
      for (const c of covers) (coverOf[String(c["plan_id"])] ??= []).push(String(c["service_id"]));
      return { plans, ways: answer.ways, coverOf, ...(answer.ukRules === true ? { ukRules: true } : {}) };
    },
    async payments(membership) {
      const members = await quiet(rows.members);
      const row = rowOf(members, membership);
      if (row === null) return [];
      const id = String(row["id"]);
      return (await quiet(rows.periods))
        .filter((p) => String(p["membership_id"]) === id)
        .map((p) => ({ code: String(p["code"] ?? ""), kind: String(p["kind"] ?? "period"), startsOn: String(p["starts_on"] ?? "").slice(0, 10), endsOn: String(p["ends_on"] ?? "").slice(0, 10), amount: String(p["amount"] ?? "0"), state: String(p["state"] ?? "") }))
        .sort((a, b) => b.startsOn.localeCompare(a.startsOn) || b.code.localeCompare(a.code));
    },
    start: (input) => calls.start(input),
    mine: (options) => calls.mine(options),
    pay: (id) => calls.pay(id),
    cancel: (id, options) => calls.cancel(id, options),
    undoCancel: (id) => calls.undoCancel(id),
    manage: (id, options) => calls.manage(id, options),
    change: (id, plan, when) => calls.change(id, plan, when),
    preview: (id, plan) => calls.preview(id, plan),
    join: (id, options) => calls.join(id, options),
    withdraw: (id) => calls.withdraw(id),
    ...(calls.withdrawPreview === undefined ? {} : { withdrawPreview: (id: string) => calls.withdrawPreview!(id) }),
    ...(calls.cancelForm === undefined ? {} : { cancelForm: (input: PublicCancelFormInput) => calls.cancelForm!(input) }),
    ...(calls.acceptPrice === undefined ? {} : { acceptPrice: (id: string) => calls.acceptPrice!(id) }),
  };
}

/**
 * What stands in the way of deleting one's details: a membership this person still pays for (`state.ts`), or null. A
 * failed read throws `MembershipsUnread`: not knowing is no reason to delete.
 */
export async function readStillPaying(calls: MembershipDoor | null, now: number): Promise<StillPaying | null> {
  if (calls === null) return null;
  try {
    const { memberships } = await calls.mine();
    // The plans say how long a cancelled membership is bound: read only for one.
    const bound = memberships.some((m) => m.way === "provider" && m.status !== "ended" && m.endsAt !== null);
    return stillPaying(memberships, bound ? (await calls.offer()).plans : [], now);
  } catch (error) {
    // The answer of an install that has no memberships at all.
    if ((error as { code?: unknown } | null)?.code === "PUBLIC_REF_NOT_FOUND") return null;
    throw new MembershipsUnread(error);
  }
}
