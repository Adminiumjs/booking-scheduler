/**
 * The demo's memberships: the sample's members on Tuesday 15 September 2026, their rows, periods and packs agreeing
 * with what Adminium's record says of them, and the clock moving them on as Adminium's run would.
 */
import { describe, expect, it } from "vitest";

import { LumenWorld } from "./world.ts";

const row = (w: LumenWorld, email: string) => w.all("memberships").find((r) => r["email"] === email)!;
const periods = (w: LumenWorld, member: ReturnType<typeof row>) => w.all("membership_periods").filter((p) => p["membership_id"] === member.id);
const packs = (w: LumenWorld, email: string) => w.all("vouchers").filter((v) => v["holder_email"] === email && v["status"] === "issued");
const panel = (w: LumenWorld, email: string) => w.members.panel(row(w, email))!;
const at = (iso: string) => Date.parse(iso);

describe("the sample's members", () => {
  it("are in every state the desk shows", () => {
    const w = new LumenWorld();
    const statuses = new Set(w.all("memberships").map((r) => r["status"]));
    for (const status of ["active", "trial", "past_due", "ending", "paused", "lapsed", "pending", "ended"]) expect(statuses, status).toContain(status);
    expect(w.all("membership_plans").map((p) => p["name"])).toEqual(["Movement Four", "Movement Eight", "Glow Year"]);
  });

  it("agree with themselves: the row's paid-through day is the last day of the last paid period, and of its pack", () => {
    const w = new LumenWorld();
    const ava = row(w, "ava.reyes@example.com");
    const last = periods(w, ava).filter((p) => p["state"] === "paid").at(-1)!;
    expect(ava["paid_through"]).toBe("2026-10-13");
    expect(last["ends_on"]).toBe("2026-10-13");
    expect(last["starts_on"]).toBe("2026-09-13");
    const pack = packs(w, "ava.reyes@example.com").find((v) => v["expires_on"] === "2026-10-13")!;
    expect(pack).toMatchObject({ public_name: "Movement Four", uses_total: 4, uses_left: 3, service_id: "reformer" });
    const record = panel(w, "ava.reyes@example.com").membership;
    expect(w.local(Date.parse(record.paidThrough!)).day).toBe("2026-10-13");
    expect(record.renewsOn).toBe(ava["renews_at"]);
  });

  it("show a renewal that failed under the studio's grace, with the card's own words", () => {
    const w = new LumenWorld();
    const owen = panel(w, "owen.byrne@example.com");
    expect(owen.membership.status).toBe("past_due");
    expect(w.local(Date.parse(owen.membership.graceEndsAt!)).day).toBe("2026-09-19");
    expect(owen.periods[0]).toMatchObject({ state: "failed", failureMessage: "Your card was declined.", provider: "payments-stripe" });
    expect(periods(w, row(w, "owen.byrne@example.com")).at(-1)).toMatchObject({ state: "due", starts_on: "2026-09-12" });
  });

  it("give the desk its facts: a dispute's day, an open sign-up's end, the upgrade a pay-link member may have", () => {
    const w = new LumenWorld();
    const robin = panel(w, "robin.alvarez@example.com");
    expect(robin.membership.needsLookReason).toBe("dispute");
    expect(robin.periods.find((p) => p.state === "disputed")!.disputedAt).not.toBeNull();
    const theo = panel(w, "theo.kim@example.com");
    expect(theo.membership.signupOpen).toBe(true);
    expect(w.local(Date.parse(theo.membership.signupExpiresAt!)).day).toBe("2026-09-16");
    const hana = panel(w, "hana.costa@example.com");
    expect(hana.actions).toContain("upgrade");
    expect(hana.actions).toContain("desk-payment");
    expect(w.members.rows().looks).toEqual({ [String(row(w, "robin.alvarez@example.com").id)]: "dispute" });
  });
});

describe("moving the clock", () => {
  it("charges a card trial at its end, and its first pack with it", () => {
    const w = new LumenWorld();
    w.moveTo(at("2026-09-18T20:00:00Z"));
    const hana = row(w, "hana.okafor@example.com");
    // Charged at noon on Fri 18 Sep: paid until noon on Sun 18 Oct.
    expect(hana).toMatchObject({ status: "active", paid_through: "2026-10-18" });
    expect(packs(w, "hana.okafor@example.com")).toEqual([expect.objectContaining({ uses_left: 8, expires_on: "2026-10-18" })]);
  });

  it("declines Owen's card again on its retry, and lapses him when his grace ends", () => {
    const w = new LumenWorld();
    w.moveTo(at("2026-09-17T18:00:00Z"));
    expect(row(w, "owen.byrne@example.com")["status"]).toBe("past_due");
    expect(row(w, "owen.byrne@example.com")["renews_at"]).toBeNull();
    w.moveTo(at("2026-09-19T16:00:00Z"));
    expect(row(w, "owen.byrne@example.com")["status"]).toBe("lapsed");
  });

  it("ends an open sign-up and a trial without a card at their time", () => {
    const w = new LumenWorld();
    w.moveTo(at("2026-09-22T08:00:00Z"));
    expect(row(w, "theo.kim@example.com")["status"]).toBe("ended");
    expect(row(w, "jonah.pike@example.com")["status"]).toBe("ended");
  });

  it("writes a pay-link renewal due three days ahead, and the first of the month brings the booked change, the pause and the end", () => {
    const w = new LumenWorld();
    w.moveTo(at("2026-09-29T18:00:00Z"));
    const marcus = row(w, "marcus.lund@example.com");
    expect(periods(w, marcus).at(-1)).toMatchObject({ state: "due", starts_on: "2026-10-02", ends_on: "2027-10-02", amount: 1140 });
    w.moveTo(at("2026-10-02T04:00:00Z"));
    expect(row(w, "priya.sharma@example.com")).toMatchObject({ plan_name: "Movement Eight", status: "active", paid_through: "2026-11-01", next_plan_id: null });
    expect(row(w, "lucia.moss@example.com")["status"]).toBe("paused");
    expect(row(w, "hannah.wills@example.com")["status"]).toBe("ended");
    w.moveTo(at("2026-10-02T18:00:00Z"));
    expect(row(w, "marcus.lund@example.com")["status"]).toBe("past_due");
    w.moveTo(at("2026-10-09T18:00:00Z"));
    expect(row(w, "marcus.lund@example.com")["status"]).toBe("ended");
  });

  it("keeps a renewal's time of day across the day the clocks go back", () => {
    const w = new LumenWorld();
    w.moveTo(at("2026-10-02T04:00:00Z"));
    expect(row(w, "priya.sharma@example.com")["renews_at"]).toBe("2026-11-01T15:40:00.000Z");
  });

  it("renews a paid card month at its moment, with a new pack until the next", () => {
    const w = new LumenWorld();
    w.moveTo(at("2026-10-13T17:00:00Z"));
    expect(row(w, "ava.reyes@example.com")).toMatchObject({ status: "active", paid_through: "2026-11-13" });
    expect(packs(w, "ava.reyes@example.com").some((v) => v["expires_on"] === "2026-11-13" && v["uses_left"] === 4)).toBe(true);
  });
});

describe("the desk's upgrade on the demo", () => {
  it("figures the difference, writes it due, and brings the plan in with its classes once paid at the desk", () => {
    const w = new LumenWorld();
    const before = panel(w, "hana.costa@example.com");
    const told = w.members.preview(before.membership.id, "movement-eight");
    expect(told).toMatchObject({ amount: "99.72", currency: "USD", then: "280.00" });
    expect(told.until).toBe(before.membership.paidThrough);
    w.members.act(before.membership.id, { action: "upgrade", plan: "movement-eight" });
    const booked = panel(w, "hana.costa@example.com");
    expect(booked.membership.nextPlanKey).toBe("movement-eight");
    const due = booked.periods.find((p) => p.kind === "difference")!;
    expect(due).toMatchObject({ state: "due", amount: "99.72" });
    w.members.act(before.membership.id, { action: "desk-payment", periodId: due.id, way: "cash", reference: null, key: "k1" });
    expect(row(w, "hana.costa@example.com")).toMatchObject({ plan_name: "Movement Eight", next_plan_id: null, paid_through: "2026-10-08" });
    expect(packs(w, "hana.costa@example.com").find((v) => v["public_name"] === "Movement Eight")).toMatchObject({ uses_total: 4, expires_on: "2026-10-08" });
    expect(w.all("payments").some((p) => p["amount"] === 99.72 && p["method"] === "cash")).toBe(true);
  });

  it("refuses a plan that is not dearer on the same cycle", () => {
    const w = new LumenWorld();
    const id = panel(w, "hana.costa@example.com").membership.id;
    expect(() => w.members.preview(id, "glow-year")).toThrow();
  });
});
