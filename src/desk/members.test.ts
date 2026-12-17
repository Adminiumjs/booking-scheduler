/** Which members a filter holds, their classes left, and what needs a look: all from the app's own rows. */
import { describe, expect, it } from "vitest";

import type { MemberRows } from "./door.ts";
import { chipOfRecord, chipOfRow, classesLeft, inFilter, lookOf, membershipOf, paymentDue, trialEnding } from "./members.ts";
import type { Row } from "./wire.ts";

const NOW = Date.parse("2026-12-14T10:00:00Z");
const ZONE = "UTC";

function rows(members: Row[], extra: Partial<MemberRows> = {}): MemberRows {
  return { on: true, plans: [], planServices: [], members, periods: [], vouchers: [], groups: null, settings: null, canManage: false, looks: {}, ...extra };
}

const ada = { id: 1, customer_id: 11, email: "ada@example.test", plan_name: "Ten classes", credits: 10, status: "active", way: "provider", renews_at: "2027-01-02T00:00:00Z", paid_through: "2027-01-01", joined_at: "2026-10-01T00:00:00Z" };
const ben = { id: 2, customer_id: 12, email: "ben@example.test", plan_name: "Unlimited", credits: null, status: "trial", way: "provider", trial_ends_at: "2026-12-17T00:00:00Z" };
const cleo = { id: 3, customer_id: 13, email: "cleo@example.test", plan_name: "Unlimited", credits: null, status: "past_due", way: "provider", renews_at: "2026-12-16T00:00:00Z" };
const dan = { id: 4, customer_id: 14, email: "dan@example.test", plan_name: "Ten classes", credits: 10, status: "active", way: "link", pauses_at: "2027-01-01T00:00:00Z" };
const eve = { id: 5, customer_id: 15, email: "eve@example.test", plan_name: "Ten classes", credits: 10, status: "ended", way: "provider" };
const fay = { id: 6, customer_id: 16, email: "fay@example.test", plan_name: "Unlimited", credits: null, status: "trial", way: "trial", trial_ends_at: "2027-01-20T00:00:00Z" };

describe("the members list's filters", () => {
  const all = rows([ada, ben, cleo, dan, eve, fay], { periods: [{ id: 90, membership_id: 4, state: "due", starts_on: "2026-12-19" }] });
  const holds = (filter: Parameters<typeof inFilter>[2]) => all.members.filter((m) => inFilter(all, m, filter, NOW, ZONE)).map((m) => m.id);

  it("sorts each member by the row's status, a booked pause reading as pausing", () => {
    expect(holds("all")).toEqual([1, 2, 3, 4, 5, 6]);
    expect(holds("current")).toEqual([1]);
    expect(holds("trial")).toEqual([2, 6]);
    expect(holds("pastDue")).toEqual([3]);
    expect(holds("paused")).toEqual([4]);
    expect(holds("ended")).toEqual([5]);
    expect(holds("lapsed")).toEqual([]);
    expect(chipOfRow(dan)).toBe("pausing");
  });

  it("finds this week's payments: a retry, a first charge after a card trial, a pay-link period due; never a trial without a card", () => {
    expect(holds("dueSoon")).toEqual([2, 3, 4]);
    expect(paymentDue(all, dan, NOW, ZONE)).toBe("2026-12-19");
    expect(paymentDue(all, fay, NOW, ZONE)).toBeNull();
  });

  it("holds the trials whose last day falls in the coming seven days", () => {
    expect(holds("trialsEnding")).toEqual([2]);
    expect(trialEnding(fay, NOW, ZONE)).toBe(false);
  });

  it("needs a look for past due, a disputed period, and what Adminium flagged", () => {
    const flagged = rows([ada, cleo, dan], { periods: [{ id: 1, membership_id: 1, state: "disputed" }], looks: { "4": "second" } });
    expect(lookOf(flagged, cleo)).toBe("pastDue");
    expect(lookOf(flagged, ada)).toBe("dispute");
    expect(lookOf(flagged, dan)).toBe("second");
    expect(lookOf(rows([dan], { looks: { "4": "something-new" } }), dan)).toBe("other");
    expect(lookOf(rows([ada]), ada)).toBeNull();
  });
});

describe("classes left", () => {
  const pack = (over: Partial<Row>) => ({ id: 70, holder_email: "ADA@example.test", public_name: "Ten classes", status: "issued", uses_total: 10, uses_left: 7, expires_on: "2027-01-01", issued_at: "2026-12-02T00:00:00Z", ...over });

  it("reads the newest pack of the plan in the member's name", () => {
    const r = rows([ada], { vouchers: [pack({ id: 71, uses_left: 2, issued_at: "2026-11-02T00:00:00Z" }), pack({})] });
    expect(classesLeft(r, ada, "2026-12-14")).toEqual({ kind: "count", left: 7, total: 10, until: "2027-01-01" });
  });

  it("is unlimited for a plan without credits, and nothing for an ended member or a pack run out of days", () => {
    expect(classesLeft(rows([ben]), ben, "2026-12-14")).toEqual({ kind: "unlimited" });
    expect(classesLeft(rows([eve]), eve, "2026-12-14")).toBeNull();
    expect(classesLeft(rows([ada], { vouchers: [pack({ expires_on: "2026-12-01" })] }), ada, "2026-12-14")).toBeNull();
  });
});

describe("a client's membership and the record's chip", () => {
  it("is the client's newest membership still running, an ended one only when nothing runs", () => {
    const older = { ...ada, id: 8, status: "ended", joined_at: "2027-01-01T00:00:00Z" };
    expect(membershipOf(rows([older, ada]), 11)?.id).toBe(1);
    expect(membershipOf(rows([older]), 11)?.id).toBe(8);
    expect(membershipOf(null, 11)).toBeUndefined();
  });

  it("says pausing for a pause still to come and ending for a cancel at the end", () => {
    expect(chipOfRecord({ status: "active", pauseFrom: "2027-01-01T00:00:00Z", cancelAtPeriodEnd: false }, NOW)).toBe("pausing");
    expect(chipOfRecord({ status: "active", pauseFrom: null, cancelAtPeriodEnd: true }, NOW)).toBe("ending");
    expect(chipOfRecord({ status: "trialing", pauseFrom: null, cancelAtPeriodEnd: false }, NOW)).toBe("trial");
  });
});
