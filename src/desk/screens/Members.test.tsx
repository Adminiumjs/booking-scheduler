// @vitest-environment happy-dom
/**
 * The member panel by role: the front desk's actions are buttons, a payment manager's more are under More, only the
 * ones that apply now and never a greyed one. The list's filters and its empty filter; memberships off in Studio says
 * one line and shows no member; in Arabic the page mirrors and the figures stay left to right.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import type { MemberAction, MemberPanel, MemberRows } from "../door.ts";
import { en, makeDeskT } from "../i18n/index.ts";
import { useDesk } from "../store.ts";
import { MembersScreen, MemberPanelView, MembershipLine, panelActions } from "./Members.tsx";

const held = vi.hoisted(() => ({ members: null as unknown, sales: null as unknown, locale: "en-US" }));

vi.mock("../env.tsx", () => ({
  useEnv: () => ({
    door: {
      who: () => ({ id: "jun", can: () => true }),
      facts: () => ({ zone: "UTC", currency: "USD" }),
      now: () => Date.parse("2026-12-14T10:00:00Z"),
    },
  }),
  useData: () => ({ customers: [{ id: 11, name: "Ada Brook" }, { id: 12, name: "Ben Ito" }], bookings: [], payments: [], services: [], members: held.members, sales: held.sales }),
  useRun: () => ({ busy: false, run: () => undefined }),
}));

vi.mock("../i18n/index.ts", async (actual) => {
  const real = await actual<typeof import("../i18n/index.ts")>();
  return { ...real, useDeskT: () => real.makeDeskT(held.locale as "en-US") };
});

const FRONT_DESK: MemberAction[] = ["pause", "cancel", "change", "desk-payment"];
const MANAGER: MemberAction[] = [...FRONT_DESK, "cancel-now", "move-price"];

function panel(actions: MemberAction[], over: Partial<MemberPanel> = {}): MemberPanel {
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
    periods: [
      { id: "pe2", kind: "period", state: "failed", amount: "140.00", currency: "USD", startsAt: "2026-12-02T00:00:00Z", endsAt: "2027-01-02T00:00:00Z", attemptId: null, periodKey: null },
      { id: "pe1", kind: "period", state: "paid", amount: "140.00", currency: "USD", startsAt: "2026-11-02T00:00:00Z", endsAt: "2026-12-02T00:00:00Z", attemptId: "at_1", periodKey: null },
      { id: "pe0", kind: "fee", state: "paid", amount: "25.00", currency: "USD", startsAt: "2026-11-02T00:00:00Z", endsAt: "2026-11-02T00:00:00Z", attemptId: "at_0", periodKey: null },
    ],
    actions,
    unused: null,
    plan: { key: "p1", name: "Ten classes", amount: "160.00", currency: "USD", interval: "month", intervalCount: 1, active: true },
    plans: [],
    mayRefund: false,
    ...over,
  };
}

const ada = { id: 1, customer_id: 11, email: "ada@example.test", plan_name: "Ten classes", credits: null, status: "active", way: "provider", renews_at: "2027-01-02T00:00:00Z", paid_through: "2027-01-01" };
const ben = { id: 2, customer_id: 12, email: "ben@example.test", plan_name: "Unlimited", credits: null, status: "trial", way: "trial", trial_ends_at: "2027-01-20T00:00:00Z" };

function rows(over: Partial<MemberRows> = {}): MemberRows {
  return { on: true, plans: [], planServices: [], members: [ada, ben], periods: [], vouchers: [], groups: null, settings: null, canManage: false, looks: {}, ...over };
}

function draw(node: React.ReactNode, members: MemberRows = rows(), locale = "en-US"): string {
  held.members = members;
  held.locale = locale;
  const box = document.createElement("div");
  const root = createRoot(box);
  act(() => root.render(<I18nProvider>{node}</I18nProvider>));
  const html = box.innerHTML;
  act(() => root.unmount());
  return html;
}

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the member panel's actions", () => {
  it("gives the front desk its actions as buttons, and only those that apply now", () => {
    const { front, more } = panelActions(panel(FRONT_DESK));
    // No period is due, so there is nothing for a desk payment to record.
    expect(front).toEqual(["pause", "cancel", "change"]);
    expect(more).toEqual([]);
    const html = draw(<MemberPanelView panel={panel(FRONT_DESK)} member={ada} />);
    for (const word of [en["member.act.pause"], en["member.act.cancel"], en["member.act.change"]]) expect(html).toContain(word);
    expect(html).not.toContain(en["member.more"]);
    expect(html).not.toContain(en["member.act.deskPayment"]);
    expect(html).not.toContain("disabled");
  });

  it("puts a payment manager's more under More, with the refund of a paid period", () => {
    const p = panel(MANAGER, { mayRefund: true, periods: [...panel(MANAGER).periods, { id: "pe3", kind: "period", state: "due", amount: "140.00", currency: "USD", startsAt: "2027-01-02T00:00:00Z", endsAt: "2027-02-02T00:00:00Z", attemptId: null, periodKey: null }] });
    const { front, more } = panelActions(p);
    expect(front).toEqual(["pause", "cancel", "change", "desk-payment"]);
    expect(more).toEqual(["cancel-now", "move-price", "refund"]);
    const html = draw(<MemberPanelView panel={p} member={ada} />);
    expect(html).toContain(en["member.more"]);
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).not.toContain("disabled");
  });

  it("offers the refund to whoever may refund a sale in Bookings, whatever Adminium says of its own refunds", () => {
    const only = (mayRefund: boolean) => <MemberPanelView panel={panel([], { mayRefund })} member={ada} />;
    expect(draw(only(true))).not.toContain(en["member.more"]);
    held.sales = { lines: [], purchases: [], payments: [], refunds: [], cards: [], vouchers: [] };
    try {
      expect(draw(only(false))).toContain(en["member.more"]);
    } finally {
      held.sales = null;
    }
  });

  it("leaves out an action it has no word for", () => {
    const { front, more } = panelActions(panel([...FRONT_DESK, "record-cancel" as MemberAction]));
    expect([...front, ...more]).toEqual(["pause", "cancel", "change"]);
  });

  it("offers no move to the new price while the member already pays it", () => {
    const same = panel(MANAGER, { plan: { key: "p1", name: "Ten classes", amount: "140.00", currency: "USD", interval: "month", intervalCount: 1, active: true } });
    expect(panelActions(same).more).toEqual(["cancel-now"]);
  });
});

describe("a dearer price that waits for the member's yes", () => {
  const offer = { amount: "160.00", previous: "140.00", currency: "USD", movesFrom: "2027-01-02T00:00:00Z", offeredAt: "2026-12-10T09:00:00Z", acceptedAt: null as string | null };

  it("offers the new price once: not again while it waits, nor once accepted", () => {
    expect(panelActions(panel(MANAGER, { priceConsent: true, priceOffer: offer })).more).toEqual(["cancel-now"]);
    const accepted = panel(MANAGER, { priceConsent: true, priceOffer: { ...offer, acceptedAt: "2026-12-12T09:00:00Z" } });
    accepted.membership.priceMoveFrom = "2027-01-02T00:00:00Z";
    expect(panelActions(accepted).more).toEqual(["cancel-now"]);
    // An offer of another price (the plan's price moved again) may be made.
    expect(panelActions(panel(MANAGER, { priceConsent: true, priceOffer: { ...offer, amount: "150.00" } })).more).toEqual(["cancel-now", "move-price"]);
  });

  it("says the offer waits for the member, then when it was accepted and charged from", () => {
    const waiting = draw(<MemberPanelView panel={panel(MANAGER, { priceConsent: true, priceOffer: offer })} member={ada} />);
    expect(waiting).toContain("waits for Ada");
    const accepted = panel(MANAGER, { priceConsent: true, priceOffer: { ...offer, acceptedAt: "2026-12-12T09:00:00Z" } });
    accepted.membership.priceMoveFrom = "2027-01-02T00:00:00Z";
    const html = draw(<MemberPanelView panel={accepted} member={ada} />);
    expect(html).toContain("accepted on");
    expect(html).toContain("charged from");
  });
});

describe("upgrade now", () => {
  const eight = { key: "p8", name: "Eight classes", amount: "280.00", currency: "USD", interval: "month", intervalCount: 1, active: true };
  const year = { key: "py", name: "A year", amount: "1140.00", currency: "USD", interval: "year", intervalCount: 1, active: true };
  const cheaper = { key: "p2", name: "Two classes", amount: "90.00", currency: "USD", interval: "month", intervalCount: 1, active: true };

  it("is a payment manager's, beside Change plan, while a dearer plan on the same cycle is on sale", () => {
    const p = panel(["pause", "cancel", "change", "upgrade", "desk-payment", "cancel-now", "move-price"], { plans: [eight, year, cheaper] });
    expect(panelActions(p).more).toEqual(["upgrade", "cancel-now", "move-price"]);
    const html = draw(<MemberPanelView panel={p} member={ada} />);
    expect(html).toContain(en["member.more"]);
  });

  it("is not offered when no plan on sale is dearer on the same cycle: it would only be refused", () => {
    expect(panelActions(panel([...MANAGER, "upgrade"], { plans: [year, cheaper] })).more).toEqual(["cancel-now", "move-price"]);
  });
});

describe("the panel's facts from Adminium", () => {
  it("says when a past-due member's grace ends, after the renewal that failed", () => {
    const p = panel(FRONT_DESK);
    const due = { ...p, membership: { ...p.membership, status: "past_due" as const, graceEndsAt: "2026-12-09T00:00:00Z" } };
    const html = draw(<MemberPanelView panel={due} member={{ ...ada, status: "past_due" }} />);
    expect(html).toContain("The Wed 2 Dec renewal failed. Grace ends Wed 9 Dec.");
    expect(html).not.toContain(en["member.pastDueLine"]);
  });

  it("gives the service's own words for a failed charge, and the day a dispute was opened", () => {
    const p = panel(FRONT_DESK);
    const periods = [
      { ...p.periods[0]!, provider: "payments-stripe", failureMessage: "Your card was declined." },
      { ...p.periods[1]!, state: "disputed" as const, disputedAt: "2026-12-10T18:00:00Z" },
    ];
    const html = draw(<MemberPanelView panel={{ ...p, periods }} member={ada} />);
    expect(html).toContain("The renewal failed · Stripe: Your card was declined.");
    expect(html).toContain("Open dispute, opened");
  });

  it("says until when an open sign-up's page lasts", () => {
    const p = panel(FRONT_DESK);
    const open = { ...p, membership: { ...p.membership, status: "pending" as const, signupOpen: true, signupExpiresAt: "2026-12-15T17:12:00Z" } };
    const html = draw(<MemberPanelView panel={open} member={{ ...ada, status: "pending" }} />);
    expect(html).toContain("sign-up page is open until");
    expect(html).not.toContain("is still open");
  });
});

describe("the member panel's head and periods", () => {
  const html = draw(<MemberPanelView panel={panel(FRONT_DESK)} member={ada} />);

  it("says paid through, renews with amount and way, and the kept price against the plan's price now", () => {
    expect(html).toContain(en["member.paidThrough"]);
    expect(html).toContain("Online · Stripe");
    expect(html).toContain("Keeps $140 (plan price now $160)");
  });

  it("lists periods newest first, the joining fee its own row, a failed renewal naming the service", () => {
    expect(html.indexOf("The renewal failed · Stripe")).toBeGreaterThan(-1);
    expect(html).toContain(en["member.kind.fee"]);
    expect(html.indexOf(en["member.period.failed"])).toBeLessThan(html.indexOf(en["member.kind.fee"]));
  });

  it("puts what needs a look above the head", () => {
    const flagged = draw(<MemberPanelView panel={panel(FRONT_DESK)} member={ada} />, rows({ looks: { "1": "dispute" } }));
    expect(flagged.indexOf(en["member.look.dispute"])).toBeLessThan(flagged.indexOf(en["member.paidThrough"]));
  });
});

describe("the members list", () => {
  it("draws the columns and every member, the trial without a card paying with no card", () => {
    useDesk.setState({ memberId: null, memberFilter: "all" });
    const html = draw(<MembersScreen />);
    for (const head of ["members.name", "members.plan", "members.status", "members.paidThrough", "members.renews", "members.way", "members.classesLeft"] as const) expect(html).toContain(en[head]);
    expect(html).toContain("Ada Brook");
    expect(html).toContain("Ben Ito");
    expect(html).toContain(en["member.way.trial"]);
  });

  it("says so when a filter holds nobody, and offers every member back", () => {
    useDesk.setState({ memberId: null, memberFilter: "lapsed" });
    const html = draw(<MembersScreen />);
    expect(html).toContain(en["members.noneIn"].replace("{filter}", en["member.filter.lapsed"]));
    expect(html).toContain(en["members.showAll"]);
    expect(html).not.toContain("Ada Brook");
    useDesk.setState({ memberFilter: "all" });
  });

  it("says memberships are off in one line and shows no member", () => {
    useDesk.setState({ memberId: null, memberFilter: "all" });
    const html = draw(<MembersScreen />, rows({ on: false }));
    expect(html).toContain(en["members.off"]);
    expect(html).not.toContain("Ada Brook");
    expect(html).not.toContain(en["members.name"]);
  });
});

describe("a client's membership line", () => {
  it("names the plan and the chip, and nothing when memberships are off", () => {
    expect(draw(<MembershipLine customer={{ id: 11 }} />)).toContain(en["member.status.active"]);
    expect(draw(<MembershipLine customer={{ id: 11 }} />, rows({ on: false }))).toBe("");
  });
});

describe("in Arabic", () => {
  it("reads in Arabic with every figure isolated left to right", () => {
    const ar = makeDeskT("ar-EG");
    const html = draw(<MemberPanelView panel={panel(FRONT_DESK)} member={ada} />, rows(), "ar-EG");
    expect(html).toContain(ar("member.act.pause"));
    expect(html).toContain(ar("member.status.active"));
    expect(html).toMatch(/<bdi class="lm-fig[^"]*" dir="ltr">[^<]*140/);
    expect(html).not.toContain(en["member.act.pause"]);
  });
});
