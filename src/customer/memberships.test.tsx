// @vitest-environment happy-dom
/**
 * MEMBERSHIPS ON THE GUEST PAGES, drawn over the demo studio with a memberships door of the test's own.
 *
 *   - off (the demo's switched off in Studio): no Memberships in the header, no plans page, no Membership tab;
 *   - the plans: each card's price, fee, minimum term and trial, "Sign in to join" signed out, loading, one refusal
 *     line where the button was;
 *   - joining: three steps in the stepper, the early-start tick required above "Join and pay", the start sent with the
 *     plan and the way, a refusal said in one line;
 *   - coming back: welcome, didn't finish;
 *   - Your membership: the chip, paid through, renews, the classes left, the actions in their order; a membership not
 *     in use says one sentence and one action; the upgrade's figure before it is confirmed; cancel in two steps, Undo;
 *   - join to book: a members-only service shows "Members only" and Join to book, and Included for a member;
 *   - Arabic: the page right to left, amounts kept left to right.
 */
import { PublicApiError } from "@adminiumjs/public-client";
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { makeDemo } from "../demo/adminium.ts";
import { I18nProvider } from "../i18n/index.tsx";
import type { Row } from "./door.ts";
import type { PublicMembership, PublicMembershipPlan, PublicMembershipWays } from "./memberships/api.ts";
import type { MembershipDoor, Payment } from "./memberships/door.ts";
import { keepSent } from "./memberships/state.ts";
import { Root } from "./Root.tsx";
import { at } from "./skin/testing.ts";
import { EN } from "./words/index.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BASE = "/apps/bookings/customer";
let root: ReactRoot | null = null;

async function settle(rounds = 8): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

const base = (key: string, name: string, amount: string, more: Partial<PublicMembershipPlan> = {}): PublicMembershipPlan => ({ key, name, amount, currency: "USD", period: "month", periodCount: 1, trialDays: 0, joiningFee: null, minimumPeriods: null, maxPeriods: null, maxQuantity: 1, ...more });
const PLANS = [
  { ...base("1", "Movement 4", "160.00", { joiningFee: "25.00", minimumPeriods: 3, trialDays: 7 }), gives: "4 private Reformer Pilates sessions a month", credits: 4, services: [] as string[] },
  { ...base("2", "Movement 8", "280.00"), gives: "8 private Reformer Pilates sessions a month", credits: 8, services: [] as string[] },
  { ...base("3", "Mat Unlimited", "99.00"), gives: "Unlimited Members' Mat Class", credits: null, services: ["mat"] },
];
const WAYS: PublicMembershipWays = { provider: true, trial: true, trialWithCard: false, link: true };

const ava = (more: Partial<PublicMembership> = {}): PublicMembership => ({
  id: "m1",
  status: "active",
  current: true,
  plan: "1",
  nextPlan: null,
  quantity: 1,
  way: "provider",
  paidThrough: "2026-10-13T07:00:00.000Z",
  renewsAt: "2026-10-13T07:00:00.000Z",
  trialEndsAt: null,
  endsAt: null,
  actions: ["cancel", "manage", "change", "upgrade", "withdraw"],
  ...more,
});

interface Fake extends MembershipDoor {
  mineList: PublicMembership[];
}

function fakeDoor(over: Partial<MembershipDoor> = {}, mine: PublicMembership[] = []): Fake {
  const none = vi.fn(async () => ({ url: null }));
  const fake = {
    mineList: mine,
    offer: vi.fn(async () => ({ plans: PLANS, ways: WAYS })),
    payments: vi.fn(async (): Promise<Payment[]> => [
      { code: "MP-1003", kind: "period", startsOn: "2026-09-13", endsOn: "2026-10-12", amount: "160.00", state: "paid" },
      { code: "MP-1002", kind: "period", startsOn: "2026-08-13", endsOn: "2026-09-12", amount: "160.00", state: "paid" },
      { code: "MP-1001", kind: "period", startsOn: "2026-07-13", endsOn: "2026-08-12", amount: "185.00", state: "paid" },
      { code: "MP-1000", kind: "period", startsOn: "2026-06-13", endsOn: "2026-07-12", amount: "160.00", state: "paid" },
    ]),
    start: vi.fn(async () => ({ id: "m9", next: "trialing" as const, url: null })),
    mine: vi.fn(async () => ({ member: fake.mineList.some((m) => m.current), memberships: fake.mineList })),
    pay: none,
    cancel: none,
    undoCancel: none,
    manage: none,
    change: none,
    preview: vi.fn(async () => ({ amount: "121.08", currency: "USD", until: "2026-10-13T07:00:00.000Z", then: "280.00" })),
    join: none,
    withdraw: none,
    ...over,
  } as Fake;
  return fake;
}

type Demo = ReturnType<typeof makeDemo>;

/** Memberships switched off in Studio, as a payment manager does it. */
function switchOff(demo: Demo): void {
  demo.world.members.settings = { ...demo.world.members.settings, enabled: false };
}

function withMemberships(demo: Demo, fake: MembershipDoor | null, memberDoor = true): void {
  Object.assign(demo.guest, { memberships: () => fake, hasMemberDoor: async () => memberDoor });
}

async function draw(demo: Demo, path: string, rows = demo.guest.rows()): Promise<void> {
  at(`${BASE}${path}`);
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <Root door={demo.guest} rows={rows} base={BASE} frame={null} clockNow={() => demo.world.now} gate={null} />
      </I18nProvider>,
    );
  });
  await settle();
}

const text = () => document.body.textContent ?? "";
const buttons = (word: string) => [...document.querySelectorAll<HTMLElement>("button, a")].filter((b) => (b.textContent ?? "").trim() === word);
const press = async (el: HTMLElement | undefined) => {
  expect(el).toBeDefined();
  await act(async () => {
    el!.click();
  });
  await settle(4);
};
/** An English word with its slots filled. */
const fill = (word: keyof typeof EN, params: Record<string, string | number>) => EN[word].split("|").at(-1)!.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k]));

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("memberships switched off", () => {
  it("leaves the pages as they were: no Memberships link, no plans page, no Membership tab", async () => {
    const demo = makeDemo();
    switchOff(demo);
    await draw(demo, "/");
    expect([...document.querySelectorAll("nav a")].map((a) => a.textContent)).not.toContain(EN.navMemberships);
    act(() => root?.unmount());
    document.body.innerHTML = "";
    await draw(demo, "/plans");
    expect(text()).toContain(EN.nfTitle);
    expect(text()).not.toContain(EN["mb.title"]);
  });

  it("is off too when no plan is on sale or no way is open", async () => {
    const demo = makeDemo();
    withMemberships(demo, fakeDoor({ offer: vi.fn(async () => ({ plans: PLANS, ways: { provider: false, trial: false, trialWithCard: false, link: false } })) }));
    await draw(demo, "/");
    expect([...document.querySelectorAll("nav a")].map((a) => a.textContent)).not.toContain(EN.navMemberships);
  });
});

describe("the plans", () => {
  it("puts Memberships after Services, and draws each plan with its price, fee, minimum term and trial", async () => {
    const demo = makeDemo();
    withMemberships(demo, fakeDoor());
    await draw(demo, "/plans");
    const nav = [...document.querySelectorAll(".lm-nav a")].map((a) => a.textContent);
    expect(nav.indexOf(EN.navMemberships)).toBe(nav.indexOf(EN.navServices) + 1);
    const cards = [...document.querySelectorAll("article.lm-plan")];
    expect(cards.map((c) => c.querySelector("h2")?.textContent)).toEqual(["Movement 4", "Movement 8", "Mat Unlimited"]);
    const m4 = cards[0]!;
    expect(m4.querySelector(".lm-plan-price bdi")?.getAttribute("dir")).toBe("ltr");
    expect(m4.querySelector(".lm-plan-price")?.textContent).toContain(EN["mb.per.month"]);
    expect(m4.textContent).toContain("joining fee, once");
    expect(m4.textContent).toContain(fill("mb.thenEach", { min: fill("mb.min.month", { n: 3 }), each: EN["mb.each.month"] }));
    expect(m4.textContent).toContain(fill("mb.tryFree", { n: 7 }));
    expect(text()).toContain(EN["mb.cancelLine"]);
    // Signed out: "Sign in to join", never "you're not a member".
    expect(buttons(EN["mb.signInToJoin"])).toHaveLength(3);
    expect(buttons(EN["mb.join"])).toHaveLength(0);
  });

  it("shows the cards' shapes while the plans are read", async () => {
    const demo = makeDemo();
    withMemberships(demo, fakeDoor({ offer: vi.fn(() => new Promise<never>(() => undefined)) }));
    await draw(demo, "/plans");
    expect(document.querySelectorAll(".lm-plans .lm-skel").length).toBeGreaterThan(0);
    expect(text()).toContain(EN["mb.loading"]);
  });

  it("signed in with a membership, says so in one line where the button was", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("ava@example.com");
    withMemberships(demo, fakeDoor({}, [ava()]));
    await draw(demo, "/plans");
    await press(buttons(EN["mb.join"])[1]);
    const line = document.querySelector('p[role="alert"].lm-note');
    expect(line?.textContent).toContain(EN["mb.yours"]);
  });

  it("offers to continue a sign-up left open", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("ava@example.com");
    withMemberships(demo, fakeDoor({}, [ava({ status: "pending", current: false, actions: [] })]));
    await draw(demo, "/plans");
    expect(text()).toContain(EN["mb.openTab"]);
    expect(buttons(EN["mb.continue"])).toHaveLength(1);
    expect(buttons(EN["mb.startAgain"])).toHaveLength(1);
  });
});

describe("joining", () => {
  it("goes through Plan, How to pay and Confirm, and asks for the tick before Join and pay", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("ava@example.com");
    const fake = fakeDoor();
    withMemberships(demo, fake);
    await draw(demo, "/plans?join=2");
    const steps = [...document.querySelectorAll(".lm-steps .lm-step-label")].map((s) => s.textContent);
    expect(steps).toEqual([EN["mb.st1"], EN["mb.st2"], EN["mb.st3"]]);
    expect(document.querySelector('.lm-steps [aria-current="step"]')?.textContent).toContain(EN["mb.st1"]);
    expect(text()).toContain(fill("mb.joinTitle", { plan: "Movement 8" }));
    // The last step can't be reached before the one before it.
    expect((document.querySelectorAll<HTMLButtonElement>(".lm-steps button")[2]!).disabled).toBe(true);

    await press(buttons(EN["mb.continue"])[0]);
    expect(text()).toContain(EN["mb.howPay"]);
    const auto = [...document.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) => r.textContent?.includes(fill("mb.wayAuto", { each: EN["mb.each.month"] })));
    await press(auto);
    expect(auto?.getAttribute("aria-checked")).toBe("true");
    await press(buttons(EN["mb.continue"])[0]);

    expect(text()).toContain(EN["mb.mainPoints"]);
    const join = buttons(EN["law.joinPay"])[0];
    expect(join).toBeDefined();
    // The tick sits above the button, unticked.
    const tick = document.getElementById("lm-early") as HTMLInputElement;
    expect(tick.checked).toBe(false);
    expect(tick.compareDocumentPosition(join!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await press(join);
    expect(fake.start).not.toHaveBeenCalled();
    expect(text()).toContain(EN["law.earlyRequiredJoin"]);

    await act(async () => tick.click());
    await press(buttons(EN["law.joinPay"])[0]);
    expect(fake.start).toHaveBeenCalledWith(expect.objectContaining({ plan: "2", way: "provider" }));
  });

  it("says a refusal in one line", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("ava@example.com");
    const fake = fakeDoor({ start: vi.fn(async () => Promise.reject(new PublicApiError("PUBLIC_MEMBERSHIP_REFUSED" as never, 409, "no", undefined, { reason: "service-away" }))) });
    withMemberships(demo, fake);
    await draw(demo, "/plans?join=2");
    await press(buttons(EN["mb.continue"])[0]);
    await press([...document.querySelectorAll<HTMLElement>('[role="radio"]')][0]);
    await press(buttons(EN["mb.continue"])[0]);
    await act(async () => (document.getElementById("lm-early") as HTMLInputElement).click());
    await press(buttons(EN["law.joinPay"])[0]);
    expect(document.querySelector('p[role="alert"]')?.textContent).toBe(EN["mb.ref.paused"]);
  });

  it("starts a trial without a card with no payment step, and says free classes aren't included", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("ava@example.com");
    const fake = fakeDoor();
    withMemberships(demo, fake);
    await draw(demo, "/plans?join=1&trial=1");
    expect(text()).toContain(fill("mb.tryTitle", { plan: "Movement 4", n: 7 }));
    expect(text()).toContain(EN["mb.noFreeClasses"]);
    await press([...document.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) => r.textContent?.includes(EN["mb.noCard"])));
    fake.mineList = [ava({ status: "trialing", way: "trial", trialEndsAt: "2026-09-21T07:00:00.000Z", actions: ["join"] })];
    await press(buttons(EN["mb.startMyTrial"])[0]);
    expect(fake.start).toHaveBeenCalledWith(expect.objectContaining({ plan: "1", way: "trial" }));
    await settle();
    expect(text()).toContain(EN["mb.trialStarted"]);
  });
});

describe("a trial with a card, and a payment behind", () => {
  it("can still be cancelled from Your membership, and a card changed once", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("ava@example.com");
    withMemberships(demo, fakeDoor({}, [ava({ status: "trialing", trialEndsAt: "2026-09-25T07:00:00.000Z", actions: ["cancel", "manage", "withdraw"] })]));
    await draw(demo, "/membership");
    expect(buttons(EN["mb.cancel"])).toHaveLength(1);
    expect(buttons(EN["mb.withdraw"])).toHaveLength(1);
  });

  it("past due, shows Cancel beside the state line's own Change card, which is not repeated", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("ava@example.com");
    withMemberships(demo, fakeDoor({}, [ava({ status: "past_due", actions: ["cancel", "manage"] })]));
    await draw(demo, "/membership");
    expect(buttons(EN["mb.cancel"])).toHaveLength(1);
    expect(buttons(EN["mb.changeCard"])).toHaveLength(1);
  });
});

describe("coming back from the payment page", () => {
  it("welcomes a member whose sign-up went through", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("ava@example.com");
    keepSent({ id: "m1", plan: "1", kind: "join", url: "https://pay.example/x", at: demo.world.now });
    withMemberships(demo, fakeDoor({}, [ava()]));
    await draw(demo, "/membership");
    expect(text()).toContain(EN["mb.welcome"]);
    expect(buttons(EN["mb.bookClass"])).toHaveLength(1);
  });

  it("says nothing was taken when the person left the page", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("ava@example.com");
    keepSent({ id: "m1", plan: "1", kind: "join", url: "https://pay.example/x", at: demo.world.now });
    withMemberships(demo, fakeDoor({}, [ava({ status: "pending", current: false, actions: [] })]));
    await draw(demo, "/membership?left=1");
    expect(text()).toContain(EN.failed);
    expect(buttons(EN.tryAgain)).toHaveLength(1);
  });
});

describe("Your membership", () => {
  const packs = (demo: Demo) =>
    vi.spyOn(demo.guest, "held").mockResolvedValue({ packs: [{ id: 70, worth: "pack", public_name: "Movement 4", uses_total: 4, uses_left: 3, expires_on: "2026-10-12" } as Row], cards: [] });

  it("shows the plan, its chip, what is paid, the classes left and the actions in their order", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("ava@example.com");
    packs(demo);
    withMemberships(demo, fakeDoor({}, [ava()]));
    await draw(demo, "/membership");
    expect(document.querySelector(".lm-tabs [aria-current='page']")?.textContent).toBe(EN["mb.tab"]);
    const card = document.querySelector(".lm-mb-card")!;
    expect(card.querySelector("h2")?.textContent).toBe("Movement 4");
    expect(card.querySelector(".lm-mb-chip")?.textContent).toBe(EN["mb.chip.current"]);
    expect(card.textContent).toContain(EN["mb.paidThrough"].split("{day}")[0]!.trim());
    expect(card.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow")).toBe("3");
    expect(card.textContent).toContain("3 of 4 classes left this month");
    const actions = [...document.querySelectorAll(".lm-mb-actions button")].map((b) => b.textContent);
    expect(actions).toEqual([EN["mb.upgrade"], EN["mb.changePlan"], EN["mb.changeCard"], EN["mb.cancel"], EN["mb.withdraw"]]);
    // The last three payments, newest first.
    expect([...document.querySelectorAll(".lm-mb-pays li")].map((li) => li.querySelector("bdi.lm-mono:not(.lm-mono6)")?.textContent)).toHaveLength(3);
    expect(document.querySelector(".lm-mb-pays")?.textContent).toContain("MP-1003");
    expect(document.querySelector(".lm-mb-pays")?.textContent).not.toContain("MP-1000");
  });

  it("puts one sentence and one action in place of the classes for a membership not in use", async () => {
    const cases: [Partial<PublicMembership>, string, string][] = [
      [{ status: "past_due", actions: ["manage"] }, EN["mb.st.pastDue"], EN["mb.changeCard"]],
      [{ status: "cancelling", endsAt: "2026-09-30T07:00:00.000Z", actions: ["undo-cancel"] }, EN["mb.st.ending"].split("{day}")[0]!, EN["mb.keep"]],
      [{ status: "ended", current: false, endsAt: "2026-09-01T07:00:00.000Z", actions: [] }, EN["mb.st.ended"].split("{day}")[0]!, EN["mb.joinAgain"]],
      [{ status: "trialing", way: "trial", trialEndsAt: "2026-09-21T07:00:00.000Z", actions: ["join"] }, EN["mb.st.trial"].split("{day}")[0]!, EN["mb.joinNow"]],
    ];
    for (const [over, line, action] of cases) {
      const demo = makeDemo();
      demo.guest.signInAs("ava@example.com");
      withMemberships(demo, fakeDoor({}, [ava(over)]));
      await draw(demo, "/membership");
      const card = document.querySelector(".lm-mb-card")!;
      expect(card.querySelector(".lm-note")?.textContent, String(over.status)).toContain(line.trim());
      expect([...card.querySelectorAll(".lm-row-actions button")].map((b) => b.textContent), String(over.status)).toEqual([action]);
      expect(card.querySelector('[role="progressbar"]')).toBeNull();
      expect(document.querySelector(".lm-mb-actions")).toBeNull();
      act(() => root?.unmount());
      document.body.innerHTML = "";
    }
  });

  it("shows the upgrade's figure before it is confirmed, and offers only dearer plans of the same period", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("ava@example.com");
    packs(demo);
    const fake = fakeDoor({}, [ava()]);
    withMemberships(demo, fake);
    await draw(demo, "/membership");
    await press(buttons(EN["mb.upgrade"])[0]);
    const sheet = document.querySelector('[role="dialog"]')!;
    expect([...sheet.querySelectorAll('[role="radio"]')].map((r) => r.querySelector(".lm-pick-title")?.textContent)).toEqual(["Movement 8"]);
    expect(fake.preview).toHaveBeenCalledWith("m1", "2");
    expect(sheet.textContent).toContain("$121.08");
    expect(sheet.textContent).toContain("You get 4 more classes now: 7 left until");
    expect(fake.change).not.toHaveBeenCalled();
    await press([...sheet.querySelectorAll<HTMLElement>("button")].find((b) => b.textContent?.includes(EN["mb.upGo"])));
    expect(fake.change).toHaveBeenCalledWith("m1", "2", "now");
  });

  it("cancels in two steps, and Undo keeps the membership", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("ava@example.com");
    // Joined on 13 Sep with a 3-month minimum term: it runs to 12 Dec, after the paid month's end.
    const fake = fakeDoor({ payments: vi.fn(async (): Promise<Payment[]> => [{ code: "MP-1003", kind: "period", startsOn: "2026-09-13", endsOn: "2026-10-12", amount: "185.00", state: "paid" }]) }, [ava()]);
    withMemberships(demo, fake);
    await draw(demo, "/membership");
    await press(buttons(EN["mb.cancel"])[0]);
    expect(document.querySelector('[role="dialog"] h2')?.textContent).toBe(EN["mb.cancelTitle"]);
    // A minimum term still running names the day it can end at the earliest.
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain(EN["mb.cancelMin"].split("{day}")[0]!.trim());
    await press([...document.querySelectorAll<HTMLElement>('[role="dialog"] button')].find((b) => b.classList.contains("danger")));
    expect(fake.cancel).toHaveBeenCalledWith("m1", expect.anything());
    expect(document.querySelector('[role="dialog"] h2')?.textContent).toBe(EN["mb.cancelledTitle"]);
    await press([...document.querySelectorAll<HTMLElement>('[role="dialog"] button')].find((b) => b.textContent?.includes(EN["mb.undo"])));
    expect(fake.undoCancel).toHaveBeenCalledWith("m1");
  });
});

describe("a dearer price offered, which changes only with the member's yes", () => {
  const offered = (more: Partial<PublicMembership> = {}) =>
    ava({ priceOffer: { amount: "180.00", previous: "150.00", currency: "USD", from: "2026-11-13T07:00:00.000Z" }, actions: ["cancel", "manage", "change", "upgrade", "accept-price"], ...more });
  const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
  const go = () => [...dialog()!.querySelectorAll<HTMLElement>("button")].find((b) => b.classList.contains("primary"));

  it("says both prices and the day, keeps the member's price on the renewal, and accepts in a second step", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("ava@example.com");
    const fake = fakeDoor({ acceptPrice: vi.fn(async () => ({ url: null })) }, [offered()]);
    withMemberships(demo, fake);
    await draw(demo, "/membership");
    const card = document.querySelector(".lm-mb-card")!;
    const note = card.querySelector(".lm-mb-offer")!;
    expect(note.textContent).toContain("Movement 4 has a new price: $180 instead of $150, from");
    // Until the member says yes, the renewal is charged at their own price.
    expect([...card.querySelectorAll(".lm-mb-line")].map((l) => l.textContent).join(" ")).toContain("$150");
    await press(buttons(EN["mb.acceptPrice"])[0]);
    expect(dialog()?.querySelector("h2")?.textContent).toBe(EN["mb.priceTitle"]);
    expect(dialog()?.textContent).toContain(EN["mb.priceNoYes"]);
    expect(fake.acceptPrice).not.toHaveBeenCalled();
    fake.mineList = [ava({ priceOffer: null })];
    await press(go());
    expect(fake.acceptPrice).toHaveBeenCalledWith("m1");
    expect(dialog()).toBeNull();
    expect(text()).toContain(EN["mb.priceAccepted"].split("{day}")[0]!.trim());
    expect(document.querySelector(".lm-mb-offer")).toBeNull();
  });

  it("says the offer changed when Adminium refuses it, and reads the membership again", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("ava@example.com");
    const refused = new PublicApiError("PUBLIC_MEMBERSHIP_REFUSED" as never, 409, "There is no new price to accept.", undefined, { reason: "not-now" });
    const fake = fakeDoor({ acceptPrice: vi.fn(async () => Promise.reject(refused)) }, [offered()]);
    withMemberships(demo, fake);
    await draw(demo, "/membership");
    await press(buttons(EN["mb.acceptPrice"])[0]);
    const reads = vi.mocked(fake.mine).mock.calls.length;
    await press(go());
    expect(dialog()?.textContent).toContain(EN["mb.priceGone"]);
    expect(vi.mocked(fake.mine).mock.calls.length).toBeGreaterThan(reads);
  });

  it("shows no offer where the client cannot send the yes, or Adminium gives no accept-price", async () => {
    for (const [door, m] of [
      [fakeDoor({}, [offered()]), "no acceptPrice"],
      [fakeDoor({ acceptPrice: vi.fn(async () => ({ url: null })) }, [offered({ actions: ["cancel", "manage"] })]), "no accept-price action"],
    ] as const) {
      const demo = makeDemo();
      demo.guest.signInAs("ava@example.com");
      withMemberships(demo, door);
      await draw(demo, "/membership");
      expect(document.querySelector(".lm-mb-offer"), m).toBeNull();
      act(() => root?.unmount());
      document.body.innerHTML = "";
    }
  });
});

describe("join to book", () => {
  const withMat = (demo: Demo) => {
    const rows = demo.guest.rows();
    const first = rows.services[0]!;
    return { ...rows, services: [...rows.services, { ...first, id: "mat", name: "Members' Mat Class", members_only: 1 }] };
  };

  it("shows Members only and Join to book to someone the service isn't covered for", async () => {
    const demo = makeDemo();
    withMemberships(demo, fakeDoor());
    await draw(demo, "/book", withMat(demo));
    const tile = [...document.querySelectorAll(".lm-pick-join")].find((p) => p.textContent?.includes("Members' Mat Class"));
    expect(tile?.textContent).toContain(EN["mb.membersOnly"]);
    expect(tile?.querySelector("a")?.getAttribute("href")).toBe(`${BASE}/plans`);
    expect(tile?.querySelector("a")?.textContent).toBe(EN["mb.joinToBook"]);
  });

  it("lets a member whose plan covers it pick it, Included in place of a price", async () => {
    const demo = makeDemo();
    demo.guest.signInAs("hannah@example.com");
    withMemberships(demo, fakeDoor({}, [ava({ plan: "3" })]));
    await draw(demo, "/book", withMat(demo));
    const pick = [...document.querySelectorAll("button.lm-pick")].find((p) => p.textContent?.includes("Members' Mat Class"));
    expect(pick?.textContent).toContain(EN["mb.included"]);
    expect(pick?.textContent).toContain(EN["mb.membersOnly"]);
  });

  it("hides a members-only service while memberships are off", async () => {
    const demo = makeDemo();
    switchOff(demo);
    await draw(demo, "/book", withMat(demo));
    expect(text()).not.toContain("Members' Mat Class");
  });
});

describe("in Arabic", () => {
  it("draws the plans right to left, the amounts left to right", async () => {
    localStorage.setItem("bookings-locale", "ar-EG");
    const demo = makeDemo();
    withMemberships(demo, fakeDoor());
    await draw(demo, "/plans");
    expect(document.documentElement.getAttribute("dir")).toBe("rtl");
    const price = document.querySelector(".lm-plan-price bdi");
    expect(price?.getAttribute("dir")).toBe("ltr");
    // The page's own money format: the language's digits, kept whole.
    expect(price?.textContent).toMatch(/160|١٦٠/);
    expect(document.querySelector("h1")?.textContent).toBe("العضويات");
  });
});
