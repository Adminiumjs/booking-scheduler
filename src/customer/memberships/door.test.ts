/**
 * THE MEMBERSHIPS DOOR: Adminium's answers, with what the studio's rows add.
 *
 *   - a client without `memberships` (the one the page is built with today, or an Adminium before them) gives none;
 *   - the plans on sale are Adminium's, in the studio's order, each with its own line, its classes and what it covers;
 *     a plan only the studio's rows name is never shown;
 *   - a member's payments are their membership's periods, newest first, found by its plan;
 *   - a refusal reads as one of the four lines the page says, or "sign in".
 */
import { PublicApiError, type PublicClient, type Row } from "@adminiumjs/public-client";
import { describe, expect, it } from "vitest";

import { membershipsOf, refusalOfMembership, type PublicMembership, type PublicMemberships } from "./api.ts";
import { membershipDoor, rowOf } from "./door.ts";

const plan = (key: string, name: string, amount: string) => ({ key, name, amount, currency: "USD", period: "month" as const, periodCount: 1, trialDays: 0, joiningFee: null, minimumPeriods: null, maxPeriods: null, maxQuantity: 1 });

function calls(over: Partial<PublicMemberships> = {}): PublicMemberships {
  const none = async () => ({ url: null });
  return {
    available: async () => ({ plans: [plan("2", "Movement 8", "280.00"), plan("1", "Movement 4", "160.00")], ways: { provider: true, trial: false, trialWithCard: false, link: true } }),
    start: async () => ({ id: "m1", next: "page", url: "https://pay.example/x" }),
    mine: async () => ({ member: false, memberships: [] }),
    pay: none,
    cancel: none,
    undoCancel: none,
    manage: none,
    change: none,
    preview: async () => ({ amount: "121.08", currency: "USD", until: null, then: "280.00" }),
    join: none,
    withdraw: none,
    ...over,
  };
}

const ava: PublicMembership = { id: "m1", status: "active", current: true, plan: "1", nextPlan: null, quantity: 1, way: "provider", paidThrough: "2026-10-13T07:00:00Z", renewsAt: "2026-10-13T07:00:00Z", trialEndsAt: null, endsAt: null, actions: ["cancel", "manage", "change", "upgrade"] };

describe("the memberships door", () => {
  it("is none where the client has no memberships", () => {
    expect(membershipsOf({} as PublicClient)).toBeNull();
    expect(membershipsOf(null)).toBeNull();
    expect(membershipsOf({ memberships: { available: () => 0 } } as unknown as PublicClient)).toBeNull();
    const own = calls();
    expect(membershipsOf({ memberships: own } as unknown as PublicClient)).toBe(own);
  });

  it("shows Adminium's plans in the studio's order, with the studio's words, classes and services", async () => {
    const rows: Row[] = [
      { id: 1, name: "Movement 4", description: "4 private Reformer Pilates sessions a month", credits: 4, sort: 1 },
      { id: 2, name: "Movement 8", description: "  ", credits: 8, sort: 2 },
      { id: 9, name: "Not on sale here", sort: 0 },
    ];
    const door = membershipDoor(calls(), { plans: async () => rows, planServices: async () => [{ id: 1, plan_id: 2, service_id: 7 }], members: null, periods: null });
    const offer = await door.offer();
    expect(offer.plans.map((p) => [p.key, p.gives, p.credits, p.services])).toEqual([
      ["1", "4 private Reformer Pilates sessions a month", 4, []],
      ["2", null, 8, ["7"]],
    ]);
    expect(offer.ways.link).toBe(true);
  });

  it("still shows the plans when the studio's rows can't be read", async () => {
    const door = membershipDoor(calls(), { plans: async () => Promise.reject(new Error("down")), planServices: null, members: null, periods: null });
    expect((await door.offer()).plans.map((p) => [p.name, p.gives])).toEqual([
      ["Movement 8", null],
      ["Movement 4", null],
    ]);
  });

  it("reads a member's payments by their membership's plan, newest first", async () => {
    const members: Row[] = [
      { id: 40, plan_id: 1, status: "ended" },
      { id: 41, plan_id: 1, status: "active" },
    ];
    const periods: Row[] = [
      { code: "MP-1001", membership_id: 41, kind: "period", starts_on: "2026-07-13", ends_on: "2026-08-12", amount: "150.00", state: "paid" },
      { code: "MP-1003", membership_id: 41, kind: "period", starts_on: "2026-09-13", ends_on: "2026-10-12", amount: "150.00", state: "paid" },
      { code: "MP-0999", membership_id: 40, kind: "period", starts_on: "2026-01-01", ends_on: "2026-01-31", amount: "150.00", state: "paid" },
      { code: "MP-1002", membership_id: 41, kind: "period", starts_on: "2026-08-13", ends_on: "2026-09-12", amount: "150.00", state: "paid" },
    ];
    const door = membershipDoor(calls(), { plans: null, planServices: null, members: async () => members, periods: async () => periods });
    expect((await door.payments(ava)).map((p) => p.code)).toEqual(["MP-1003", "MP-1002", "MP-1001"]);
    expect(rowOf(members, { plan: "1", status: "ended" })?.["id"]).toBe(40);
    expect(rowOf(members, { plan: "2", status: "active" })).toBeNull();
    // An install that serves no read of them: none, never a failure.
    expect(await membershipDoor(calls(), { plans: null, planServices: null, members: null, periods: null }).payments(ava)).toEqual([]);
  });

  it("names each refusal by the line the page says", () => {
    const refused = (reason: string) => new PublicApiError("PUBLIC_MEMBERSHIP_REFUSED" as never, 409, "no", undefined, { reason });
    expect(refusalOfMembership(refused("already-a-member"))).toBe("already-a-member");
    expect(refusalOfMembership(refused("trial-used"))).toBe("trial-used");
    expect(refusalOfMembership(refused("service-away"))).toBe("paused");
    expect(refusalOfMembership(refused("way-off"))).toBe("plan-closed");
    expect(refusalOfMembership(new PublicApiError("PUBLIC_REF_NOT_FOUND", 404, "no"))).toBe("plan-closed");
    expect(refusalOfMembership(new PublicApiError("PUBLIC_CLAIM_LEVEL", 403, "no"))).toBe("sign-in");
    expect(refusalOfMembership(new Error("offline"))).toBe("other");
  });
});
