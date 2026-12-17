// @vitest-environment happy-dom
/**
 * A membership plan's form says its rules before the write: credits 1 to 50 or empty for unlimited, a target for
 * them, a price of at least 1. A plan with members keeps its price read-only, pointing to where members are moved.
 * Settings › Memberships is a list with one line for someone who may not change it, and a form for whoever may.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import type { MemberRows, MemberSettings } from "../door.ts";
import { en } from "../i18n/index.ts";
import { MemberSettingsTab, settingsErrors } from "./MemberSettings.tsx";
import { PlanSheet, PlansTab, planErrors, planValues, type PlanForm } from "./Plans.tsx";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const held = vi.hoisted(() => ({ members: null as unknown }));

vi.mock("../env.tsx", () => ({
  useEnv: () => ({ door: { who: () => ({ id: "kim", can: () => true }), facts: () => ({ zone: "UTC", currency: "USD" }), now: () => Date.parse("2026-12-14T10:00:00Z") } }),
  useData: () => ({ customers: [], services: [{ id: 5, name: "Reformer" }], categories: [{ id: 9, name: "Classes" }], members: held.members }),
  useRun: () => ({ busy: false, run: () => undefined }),
}));

const FORM: PlanForm = { name: "Ten classes", description: "", price: "160", period: "month", periodCount: "1", credits: "10", creditsFor: "s:5", joiningFee: "", minimum: "", trial: "", active: true, group: "" };

const SETTINGS: MemberSettings = {
  id: "set_1",
  version: 3,
  enabled: true,
  upgradesAtOnce: true,
  trialsOn: true,
  trialsNeedCard: false,
  trialCredits: true,
  failedRule: "grace",
  graceDays: 7,
  linkGraceDays: null,
  renewDaysBefore: 5,
  ways: ["provider", "link"],
};

const plan = { id: 1, name: "Ten classes", price: "160.00", period: "month", period_count: 1, credits: 10, credits_for: "item", credits_service_id: 5, active: true };

function rows(over: Partial<MemberRows> = {}): MemberRows {
  return { on: true, plans: [plan], planServices: [{ id: 1, plan_id: 1, service_id: 5 }], members: [{ id: 1, plan_id: 1, status: "active" }], periods: [], vouchers: [], groups: null, settings: null, canManage: false, looks: {}, ...over };
}

function draw(node: React.ReactNode, members: MemberRows): string {
  held.members = members;
  const box = document.createElement("div");
  const root = createRoot(box);
  act(() => root.render(<I18nProvider>{node}</I18nProvider>));
  const html = box.innerHTML;
  act(() => root.unmount());
  return html;
}

describe("a plan's rules", () => {
  it("takes a plan as the table allows it", () => {
    expect(planErrors(FORM)).toEqual({});
    expect(planErrors({ ...FORM, credits: "", creditsFor: "" })).toEqual({});
  });

  it("takes 1 to 50 credits, or none for unlimited, and wants a target for them", () => {
    expect(planErrors({ ...FORM, credits: "51" })["credits"]).toBe("plan.errCredits");
    expect(planErrors({ ...FORM, credits: "0" })["credits"]).toBe("plan.errCredits");
    expect(planErrors({ ...FORM, credits: "50" })["credits"]).toBeUndefined();
    expect(planErrors({ ...FORM, creditsFor: "" })["creditsFor"]).toBe("plan.errCreditsFor");
  });

  it("wants a name, a price of at least 1, a period of 1 to 12, and the optional terms in their ranges", () => {
    const bad = planErrors({ ...FORM, name: " ", price: "0.5", periodCount: "13", joiningFee: "0", minimum: "61", trial: "91" });
    expect(Object.keys(bad).sort()).toEqual(["joiningFee", "minimum", "name", "periodCount", "price", "trial"]);
  });

  it("writes empty credits as unlimited, a category target by its id, and leaves a locked price out", () => {
    expect(planValues({ ...FORM, credits: "" }, false)).toMatchObject({ credits: null, credits_for: null, credits_service_id: null, credits_category_id: null, price: "160" });
    expect(planValues({ ...FORM, creditsFor: "c:9" }, false)).toMatchObject({ credits: 10, credits_for: "category", credits_service_id: null, credits_category_id: "9" });
    expect(planValues(FORM, true)).not.toHaveProperty("price");
  });
});

describe("the plans tab and a plan's form", () => {
  it("says to add a plan while there is none", () => {
    const html = draw(<PlansTab />, rows({ plans: [], members: [] }));
    expect(html).toContain(en["plan.noneYet"]);
    expect(html).toContain(en["plan.add"]);
  });

  it("lists each plan with what it covers and its members", () => {
    const html = draw(<PlansTab />, rows());
    expect(html).toContain("Ten classes");
    expect(html).toContain("Reformer");
    expect(html).toContain(en["plan.onSale"]);
  });

  it("keeps the price of a plan with members read-only, saying where members are moved", () => {
    const html = draw(<PlanSheet planId={1} />, rows());
    expect(html).toMatch(/id="lm-pf-price"[^>]*readonly/);
    expect(html).toContain(en["plan.priceLocked"]);
    expect(html).toContain(en["plan.newPrice"]);
  });

  it("lets the price of a plan nobody holds be changed, and says the credits' rule", () => {
    const html = draw(<PlanSheet planId={1} />, rows({ members: [] }));
    expect(html).not.toMatch(/id="lm-pf-price"[^>]*readonly/);
    expect(html).toContain(en["plan.creditsHint"]);
    expect(html).toContain(en["plan.offersUnread"]);
  });
});

describe("Settings › Memberships", () => {
  it("shows the values as a list with one line to whoever may not change them, and no switch", () => {
    const html = draw(<MemberSettingsTab />, rows({ settings: SETTINGS, canManage: false }));
    expect(html).toContain(en["mset.readOnly"]);
    expect(html).toContain(en["mset.rule.grace"]);
    expect(html).not.toContain('role="switch"');
    expect(html).not.toContain(en["mset.save"]);
  });

  it("is the form for a payment manager", () => {
    const html = draw(<MemberSettingsTab />, rows({ settings: SETTINGS, canManage: true }));
    expect(html).not.toContain(en["mset.readOnly"]);
    expect(html).toContain('role="switch"');
    expect(html).toContain(en["mset.firstLocks"]);
  });

  it("says only the line where the settings can't be read", () => {
    const html = draw(<MemberSettingsTab />, rows());
    expect(html).toContain(en["mset.readOnly"]);
    expect(html).not.toContain(en["mset.failed"]);
  });

  it("wants a rule, days in range, and a way to renew", () => {
    expect(settingsErrors(SETTINGS)).toEqual({});
    expect(settingsErrors({ ...SETTINGS, failedRule: null })["failedRule"]).toBe("mset.errRule");
    expect(settingsErrors({ ...SETTINGS, graceDays: 0 })["graceDays"]).toBe("mset.errDays");
    expect(settingsErrors({ ...SETTINGS, failedRule: "provider", linkGraceDays: null })["linkGraceDays"]).toBe("mset.errDays");
    expect(settingsErrors({ ...SETTINGS, ways: [] })["ways"]).toBe("mset.errWays");
  });
});
