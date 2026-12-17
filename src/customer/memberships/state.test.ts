/**
 * What the member's pages work out from a membership: the plans an upgrade may go to, the actions shown and their
 * order, the classes left from the pack Offers holds, the minimum term's last day, a trial's last two days, and what
 * a return from the payment service's page means.
 */
import { describe, expect, it } from "vitest";

import type { PublicMembership, PublicMembershipPlan } from "./api.ts";
import { actionsOf, addPeriods, backFrom, classesOf, inTrialsLastDays, minimumTermEnd, packsInOrder, stateLineOf, sumMoney, upgradesFor, type Sent } from "./state.ts";

const plan = (key: string, amount: string, more: Partial<PublicMembershipPlan> = {}): PublicMembershipPlan => ({ key, name: `Plan ${key}`, amount, currency: "USD", period: "month", periodCount: 1, trialDays: 0, joiningFee: null, minimumPeriods: null, maxPeriods: null, maxQuantity: 1, ...more });
const member = (more: Partial<PublicMembership> = {}): PublicMembership => ({ id: "m1", status: "active", current: true, plan: "a", nextPlan: null, quantity: 1, way: "provider", paidThrough: null, renewsAt: null, trialEndsAt: null, endsAt: null, actions: ["upgrade", "change", "manage", "cancel", "withdraw"], ...more });

describe("upgrades", () => {
  const plans = [plan("a", "160.00"), plan("b", "280.00"), plan("c", "99.00"), plan("d", "1500.00", { period: "year" }), plan("e", "200.00")];

  it("go only to dearer plans on the same rhythm, cheapest first", () => {
    expect(upgradesFor(plans, { plan: "a" }).map((p) => p.key)).toEqual(["e", "b"]);
    expect(upgradesFor(plans, { plan: "b" })).toEqual([]);
    expect(upgradesFor(plans, { plan: "gone" })).toEqual([]);
  });

  it("are left out of the actions when there is no dearer plan; the order stays upgrade, change, card, cancel, withdraw", () => {
    expect(actionsOf(member(), plans)).toEqual(["upgrade", "change", "card", "cancel", "withdraw"]);
    expect(actionsOf(member({ plan: "b" }), plans)).toEqual(["change", "card", "cancel", "withdraw"]);
    expect(actionsOf(member({ actions: ["cancel"] }), plans)).toEqual(["cancel"]);
  });
});

describe("the classes left", () => {
  const today = "2026-09-20";
  const packs = [
    { id: 1, worth: "pack", public_name: "Movement 4", uses_total: 4, uses_left: 4, expires_on: "2026-11-12" },
    { id: 2, worth: "pack", public_name: "Movement 4", uses_total: 4, uses_left: 2, expires_on: "2026-10-12" },
    { id: 3, worth: "pack", public_name: "Movement 4", uses_total: 4, uses_left: 1, expires_on: "2026-09-12" },
    { id: 4, worth: "pack", public_name: "10 classes", uses_total: 10, uses_left: 7, expires_on: null },
  ];

  it("read this period's pack: the one named after the plan that ends soonest and still counts", () => {
    expect(classesOf(packs, { name: "Movement 4", credits: 4 }, today)).toEqual({ left: 2, total: 4, until: "2026-10-12", id: "2" });
  });

  it("are none for a plan that gives no classes, or with no pack held", () => {
    expect(classesOf(packs, { name: "Mat Unlimited", credits: null }, today)).toBeNull();
    expect(classesOf([], { name: "Movement 4", credits: 4 }, today)).toBeNull();
  });

  it("put the pack that ends sooner first in the pay step, one with no end last", () => {
    expect(packsInOrder(packs).map((p) => p.id)).toEqual([3, 2, 1, 4]);
  });
});

describe("the minimum term", () => {
  const paid = (startsOn: string) => ({ code: "MP-1", kind: "period", startsOn, endsOn: "", amount: "160.00", state: "paid" });

  it("adds whole periods, keeping the day or the month's last", () => {
    expect(addPeriods("2026-01-31", "month", 1)).toBe("2026-02-28");
    expect(addPeriods("2026-09-13", "month", 3)).toBe("2026-12-13");
    expect(addPeriods("2026-09-13", "week", 2)).toBe("2026-09-27");
    expect(addPeriods("2024-02-29", "year", 1)).toBe("2025-02-28");
  });

  it("ends the day before the period after it, counted from the first paid period", () => {
    const p = plan("a", "160.00", { minimumPeriods: 3 });
    expect(minimumTermEnd(p, [paid("2026-10-13"), paid("2026-09-13")], "2026-10-12")).toBe("2026-12-12");
    expect(minimumTermEnd(p, [paid("2026-06-13")], "2026-10-12")).toBeNull();
    expect(minimumTermEnd(plan("a", "160.00"), [paid("2026-09-13")], "2026-10-12")).toBeNull();
  });
});

describe("a trial's last two days", () => {
  const now = Date.parse("2026-09-20T09:00:00.000Z");
  it("are the two days before it ends, while trialing", () => {
    expect(inTrialsLastDays({ status: "trialing", trialEndsAt: "2026-09-21T09:00:00.000Z" }, now)).toBe(true);
    expect(inTrialsLastDays({ status: "trialing", trialEndsAt: "2026-09-25T09:00:00.000Z" }, now)).toBe(false);
    expect(inTrialsLastDays({ status: "active", trialEndsAt: "2026-09-21T09:00:00.000Z" }, now)).toBe(false);
  });
});

describe("coming back from the payment page", () => {
  const sent = (kind: Sent["kind"], plan = "a"): Sent => ({ id: "m1", plan, kind, url: "https://pay.example/x", at: 0 });

  it("welcomes a membership in use, waits on one still pending, and says when the page was left or closed", () => {
    expect(backFrom(null, [member()], false)).toBeNull();
    expect(backFrom(sent("join"), [member()], false)).toBe("welcome");
    expect(backFrom(sent("join"), [member({ status: "pending", current: false })], false)).toBe("confirming");
    expect(backFrom(sent("join"), [member({ status: "pending", current: false })], true)).toBe("unfinished");
    expect(backFrom(sent("join"), [member({ status: "ended", current: false })], false)).toBe("closed");
    expect(backFrom(sent("join"), [], false)).toBe("closed");
  });

  it("says whether an upgrade went through", () => {
    expect(backFrom(sent("upgrade", "b"), [member({ plan: "b" })], false)).toBe("upgraded");
    expect(backFrom(sent("upgrade", "b"), [member({ plan: "a" })], false)).toBe("notThrough");
  });
});

describe("a sign-up not finished", () => {
  it("is paid on its pay page when Adminium offers one, since starting again is refused while it waits", () => {
    expect(stateLineOf(member({ status: "pending", current: false, way: "link", actions: ["pay"] }))).toEqual({ kind: "pending", action: "pay" });
    expect(stateLineOf(member({ status: "pending", current: false, actions: [] }))).toEqual({ kind: "pending", action: "again" });
  });
});

describe("a trial the guest cancelled", () => {
  it("says it ends, and offers to keep it, until its last day", () => {
    expect(stateLineOf(member({ status: "trialing", way: "trial", actions: ["undo-cancel", "withdraw"] }))).toEqual({ kind: "ending", action: "keep" });
    expect(stateLineOf(member({ status: "trialing", way: "trial", actions: ["cancel", "join"] }))).toEqual({ kind: "trial", action: "join" });
  });
});

describe("sums of money", () => {
  it("adds in cents, so a fee and a price never show a float error", () => {
    expect(sumMoney("150.10", "0.20")).toBe(150.3);
    expect(sumMoney(0.1, 0.2)).toBe(0.3);
    expect(sumMoney("19.99", null, "")).toBe(19.99);
  });
});
