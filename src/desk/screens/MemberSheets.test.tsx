// @vitest-environment happy-dom
/**
 * Move to the plan's new price, by where the shop is: a dearer price that needs the member's yes (a German shop, or
 * the switch) is offered, never moved, and the sheet says the member keeps their price unless they accept; elsewhere,
 * and for a cheaper price, it is moved as before.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import type { MemberPanel } from "../door.ts";
import { en } from "../i18n/index.ts";
import { useDesk } from "../store.ts";
import { MemberSheetFor } from "./MemberSheets.tsx";

const ada = { id: 1, customer_id: 11, email: "ada@example.test", plan_name: "Ten classes", credits: null, status: "active", way: "provider" };

vi.mock("../env.tsx", async (actual) => ({
  ...(await actual<typeof import("../env.tsx")>()),
  useEnv: () => ({
    door: {
      who: () => ({ id: "jun", can: () => true }),
      facts: () => ({ zone: "UTC", currency: "USD" }),
      now: () => Date.parse("2026-12-14T10:00:00Z"),
    },
  }),
  useData: () => ({ customers: [{ id: 11, name: "Ada Brook" }], bookings: [], payments: [], services: [], members: { members: [ada] } }),
  useRun: () => ({ busy: false, run: () => undefined }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function panel(amount: string, over: Partial<MemberPanel> = {}): MemberPanel {
  return {
    membership: {
      id: "ms_1",
      memberKey: "1",
      customerKey: "11",
      way: "provider",
      provider: "payments-stripe",
      mode: "live",
      status: "active",
      planKey: "p1",
      nextPlanKey: null,
      priceAmount: "140.00",
      currency: "USD",
      paidThrough: "2027-01-01",
      renewsOn: "2027-01-02",
      cancelAtPeriodEnd: false,
      trialEndsAt: null,
      pauseFrom: null,
      priceMoveFrom: null,
      needsLook: false,
      needsLookReason: null,
      signupOpen: false,
      createdAt: "2026-10-01T00:00:00Z",
      endedAt: null,
    },
    periods: [],
    actions: ["move-price"],
    unused: null,
    plan: { key: "p1", name: "Ten classes", amount, currency: "USD", interval: "month", intervalCount: 1, active: true },
    plans: [],
    mayRefund: false,
    ...over,
  };
}

function sheet(p: MemberPanel): string {
  useDesk.setState({ memberPanel: { memberId: 1, panel: p } } as never);
  const box = document.createElement("div");
  document.body.append(box);
  const root = createRoot(box);
  act(() =>
    root.render(
      <I18nProvider>
        <MemberSheetFor sheet="move-price" memberId={1} />
      </I18nProvider>,
    ),
  );
  const text = document.body.textContent ?? "";
  act(() => root.unmount());
  box.remove();
  return text;
}

const head = (word: string) => word.split("{")[0]!;

describe("move to the plan's new price", () => {
  it("offers a dearer price where the member's yes is needed, and says they keep theirs otherwise", () => {
    const text = sheet(panel("160.00", { priceConsent: true }));
    expect(text).toContain(head(en["ms.offer.title"]));
    expect(text).toContain("Ada is e-mailed today with the new price and how to accept it.");
    expect(text).toContain("otherwise they keep $140");
    expect(text).toContain("Offer $160");
    expect(text).not.toContain(head(en["ms.move.title"]));
  });

  it("moves it as before without the switch, before Adminium 0.4.4, and for a cheaper price", () => {
    for (const p of [panel("160.00", { priceConsent: false }), panel("160.00"), panel("120.00", { priceConsent: true })]) {
      const text = sheet(p);
      expect(text).toContain(head(en["ms.move.title"]));
      expect(text).not.toContain(head(en["ms.offer.title"]));
    }
  });
});
