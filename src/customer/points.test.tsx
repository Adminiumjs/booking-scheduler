// @vitest-environment happy-dom
/**
 * A customer's points on the guest pages, over the demo's Adminium: joining with a press, the card's figures, a swap
 * and its undoing, leaving; while booking, the reward used and what the visit brings; and nothing at all where the
 * studio has no program. And the button that books: it waits while what the person holds is still being asked after.
 */
import { PublicApiError } from "@adminiumjs/public-client";
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { makeDemo } from "../demo/adminium.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { brings, carriedRules, isReward, myPointsOf, rulesOf, toCarry } from "../points.ts";
import { Root } from "./Root.tsx";
import { refusalOf } from "./rules.ts";
import { at, likeABrowser } from "./skin/testing.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const AVA = "ava.reyes@example.com";
const NEW = "nadia.new@example.com";
const BASE = "/apps/bookings/customer";
type Demo = ReturnType<typeof makeDemo>;

let demo: Demo;
let root: ReactRoot | null = null;
let host: HTMLElement;

const settle = async (rounds = 6) => {
  for (let i = 0; i < rounds; i += 1) await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 25))));
};
async function draw(path: string, who: string | null, change: (demo: Demo) => void = () => undefined): Promise<void> {
  at(`${BASE}${path}`);
  demo = makeDemo();
  if (who !== null) demo.guest.signInAs(who);
  change(demo);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <Root door={demo.guest} rows={demo.guest.rows()} base={BASE} frame={null} clockNow={() => demo.world.now} />
      </I18nProvider>,
    );
  });
  await settle();
}
const text = () => document.body.textContent ?? "";
const named = (el: Element) => (el.getAttribute("aria-label") ?? el.textContent ?? "").trim();
const buttons = (name: string, within: ParentNode = document) => [...within.querySelectorAll<HTMLButtonElement>("button")].filter((b) => named(b) === name);
const press = async (name: string, within?: ParentNode) => {
  const found = buttons(name, within);
  if (found.length !== 1) throw new Error(`${String(found.length)} buttons "${name}": ${[...document.querySelectorAll("button")].map(named).join(" | ")}`);
  await act(async () => found[0]!.click());
  await settle();
};
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')!;
const card = () => document.querySelector<HTMLElement>('section[aria-labelledby="lm-h-points"]');
const summary = () => document.querySelector<HTMLElement>(".lm-summary")!;
const book = () => summary().querySelector<HTMLButtonElement>(".lm-contract")!;
const held = () => book().getAttribute("aria-disabled") === "true" || book().disabled;

/** To the last step for a service, at the first free time. */
async function toDetails(service: string, who: string | null, change?: (demo: Demo) => void, more = ""): Promise<void> {
  await draw(`/book?service=${service}&with=any${more}`, who, change);
  const free = document.querySelector<HTMLButtonElement>("button.lm-slot:not(:disabled)");
  if (free === null) throw new Error("no free time drawn");
  await act(async () => free.click());
  await act(async () => [...document.querySelectorAll<HTMLButtonElement>(".lm-foot-bar button.primary")][0]!.click());
}
const tick = async () => {
  const early = document.getElementById("lm-early") as HTMLInputElement | null;
  if (early !== null && !early.checked) await act(async () => early.click());
};
const bookings = () => demo.world.all("bookings");

beforeAll(() => {
  likeABrowser();
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  document.body.innerHTML = "";
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("the customer's own page", () => {
  it("shows a member what they have, what it gets them, what comes next and when it ends", async () => {
    await draw("/account", AVA);
    for (const words of ["256", "Regular", "Enough for $10 off today, with 6 points to spare.", "$25 off500 points · 244 to go", "Only with us in person", "Candle from the shop180 points · you have enough", "31 Mar 2029120", "We e-mail you 30 days before."])
      expect(card()!.textContent).toContain(words);
    // Only what can be had here and now is offered to swap.
    expect([...card()!.querySelectorAll("button")].map(named).filter((name) => name.startsWith("Swap"))).toEqual(["Swap 250 points for $10 off"]);
  });

  it("asks before a swap, says what is left, and undoes it", async () => {
    await draw("/account", AVA);
    await press("Swap 250 points for $10 off");
    expect(dialog().textContent).toContain("It costs 250 points. Left after that: 6 points.");
    await press("Swap", dialog());
    expect(card()!.textContent).toContain("Swapped. You have 6 points left.");
    expect(card()!.textContent).toContain("244 points more and you have $10 off.");
    // The reward is no pack: the packs' own list does not name it.
    expect(document.querySelector('section[aria-labelledby="lm-h-packs"]')!.textContent).not.toContain("$10 off");
    await press("Undo $10 off: 250 points come back");
    await press("Undo", dialog());
    expect(demo.world.points.mine(AVA)).toMatchObject({ member: { balance: 256 }, held: [] });
  });

  it("joins nobody by themselves: the press does, with the terms to read; and leaves with a press", async () => {
    await draw("/account", NEW);
    expect(demo.world.points.mine(NEW).member).toBeNull();
    expect(card()!.textContent).toContain("By joining you say yes to the terms of the program. Points end after 36 months. You can leave at any time.");
    expect(card()!.textContent).toContain("Packs and visits your membership includes bring no points: they are paid already.");
    await press("terms of the program");
    expect(dialog().textContent).toContain("You can leave at any time under Your visits");
    await press("Close", dialog());
    await press("Join");
    expect(card()!.textContent).toContain("You are in. Your next visit brings points once it is done.");
    expect(demo.world.points.mine(NEW).member?.balance).toBe(0);
    await press("Leave");
    await press("Leave the program", dialog());
    expect(card()!.textContent).toContain("You have left the program.");
    expect(demo.world.points.mine(NEW).member).toBeNull();
  });

  it("offers no joining while the owner has written no terms", async () => {
    await draw("/account", NEW, (d) => void (d.guest.pointsProgram = () => Promise.resolve({ ...d.world.points.program, rules: { ...d.world.points.program.rules, terms: null } })));
    expect(card()).toBeNull();
  });

  it("shows nothing where the studio has no program", async () => {
    await draw("/account", AVA, (d) => void (d.guest.pointsProgram = () => Promise.resolve(null)));
    expect([card(), buttons("Book session").length > 0 || text().includes("Movement Ten")]).toEqual([null, true]);
  });

  it("sends a press nobody answered once more under its own key, and says what came of it", async () => {
    const keys: string[] = [];
    await draw("/account", AVA, (d) => {
      const real = d.guest.pointsAct;
      d.guest.pointsAct = async (what, key) => {
        keys.push(key);
        if (keys.length === 1) {
          await real(what, key);
          throw new TypeError("the line went dead");
        }
      };
    });
    await press("Swap 250 points for $10 off");
    await press("Swap", dialog());
    expect([keys.length, new Set(keys).size, card()!.textContent!.includes("Swapped. You have 6 points left.")]).toEqual([2, 1, true]);
  });

  it("says before the details go that the program is left on its own", async () => {
    await draw("/account", AVA, (d) => Object.assign(d.guest, { mayForget: () => true, stillPaying: () => Promise.resolve(null) }));
    await press("Delete my details");
    expect(dialog().textContent).toContain("You also collect points. The program is separate");
  });
});

describe("while booking", () => {
  it("says what the visit brings, takes a reward off it, and takes it off again", async () => {
    await toDetails("facial", AVA);
    await settle();
    expect(summary().textContent).toContain("This visit brings 110 points once it is done.");
    await press("Swap and use now");
    await press("Swap", dialog());
    expect(summary().textContent).toContain("Reward: $10 off");
    expect(summary().textContent).toContain("-$10");
    expect(summary().textContent).toContain("This visit brings 100 points once it is done.");
    await press("Take off $10 off");
    expect(summary().textContent).toContain("You have a reward: $10 off");
    await press("Use it for this visit");
    await tick();
    const before = bookings().length;
    await act(async () => book().click());
    await settle();
    expect(bookings()).toHaveLength(before + 1);
    expect(bookings().at(-1)).toMatchObject({ price: 110, discount: 10 });
    expect(demo.world.points.mine(AVA).held).toEqual([]);
  });

  it("brings its points once it is done, for what it came to", async () => {
    await toDetails("facial", AVA);
    await settle();
    await tick();
    await act(async () => book().click());
    await settle();
    const row = bookings().at(-1)!;
    row["state"] = "done";
    expect(demo.world.points.mine(AVA).member?.balance).toBe(256 + 110);
    row["state"] = "arrived";
    expect(demo.world.points.mine(AVA).member?.balance).toBe(256);
  });

  it("a visit a pack pays brings none, and offers no reward for it", async () => {
    await toDetails("reformer", AVA, undefined, "&pack=1");
    await settle();
    expect(summary().textContent).toContain("Movement Ten");
    expect(summary().textContent).not.toContain("This visit brings");
    expect(buttons("Swap and use now")).toEqual([]);
  });

  it("a reward Adminium does not take comes off with its reason, and nothing is booked", async () => {
    await toDetails("facial", AVA, (d) => {
      d.guest.priceVisit = ((real) => async (...given: Parameters<typeof real>) => {
        if (given[2] !== null) throw new PublicApiError("PUBLIC_WRITE_REFUSED", 409, "no", undefined, { child: "booking_codes", reason: "needs-minimum", amount: "150.00" });
        return real(...given);
      })(d.guest.priceVisit);
    });
    await settle();
    await press("Swap and use now");
    await press("Swap", dialog());
    expect(summary().textContent).toContain("This reward needs a visit of $150 or more");
    expect(summary().textContent).toContain("You have a reward: $10 off");
    expect(held()).toBe(false);
  });
});

describe("the button that books", () => {
  /** A question answered when the test says so. */
  const later = <T,>() => {
    let answer!: (value: T) => void;
    return { asked: new Promise<T>((resolve) => (answer = resolve)), answer };
  };

  it("waits while the packs are being asked about, so a visit is never paid that a pack covers", async () => {
    const pack = later<boolean>();
    await toDetails("reformer", AVA, (d) => void (d.guest.packCovers = (_door, _values, id) => (String(id) === "1" ? pack.asked : Promise.resolve(false))), "&pack=1");
    await settle(2);
    await tick();
    const before = bookings().length;
    expect([held(), summary().textContent!.includes("Checking what you can use")]).toEqual([true, true]);
    await act(async () => book().click());
    await act(async () => document.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    await settle(2);
    expect(bookings()).toHaveLength(before);
    await act(async () => pack.answer(true));
    await settle(2);
    expect(held()).toBe(false);
    await tick();
    await act(async () => book().click());
    await settle();
    expect(bookings()).toHaveLength(before + 1);
    expect(String(bookings().at(-1)!["pack_id"])).toBe("1");
  });

  it("waits while what they hold is still being read, and goes on, saying so, where it cannot be read", async () => {
    let fail!: () => void;
    await toDetails("facial", AVA, (d) => void (d.guest.held = () => new Promise((_, reject) => (fail = () => reject(new Error("down"))))));
    await settle(2);
    expect(held()).toBe(true);
    await act(async () => fail());
    await settle(2);
    expect(held()).toBe(false);
    expect(summary().querySelector(".lm-note.warn")).not.toBeNull();
  });

  it("waits while a reward is being priced", async () => {
    const priced = later<{ price: number; discount: number; due: number }>();
    await toDetails("facial", AVA, (d) => {
      const real = d.guest.priceVisit;
      d.guest.priceVisit = (door, values, reward) => (reward === null ? real(door, values, null) : priced.asked);
    });
    await settle();
    await press("Swap and use now");
    await press("Swap", dialog());
    await tick();
    const before = bookings().length;
    expect(held()).toBe(true);
    await act(async () => book().click());
    await settle(2);
    expect(bookings()).toHaveLength(before);
    await act(async () => priced.answer({ price: 110, discount: 10, due: 0 }));
    await settle(2);
    expect(held()).toBe(false);
  });

  it("asks a visitor who is not signed in to wait for nothing", async () => {
    await toDetails("facial", null);
    await settle(1);
    expect(held()).toBe(false);
  });
});

describe("what Offers & gift cards says", () => {
  const refusal = (code: PublicApiError["code"], params: Record<string, unknown>) => refusalOf(new PublicApiError(code, 400, "no", undefined, params), true);
  it("names a switched-off add-on and a pack or card that is not good, and nothing else by them", () => {
    expect(refusal("PUBLIC_WRITE_REFUSED", { child: "booking_codes", reason: "add-on-off" })).toBe("offers-off");
    expect(refusal("PUBLIC_WRITE_REFUSED", { child: "booking_codes", reason: "add-on-unavailable" })).toBe("offers-off");
    expect(refusal("PUBLIC_WRITE_REFUSED", { child: "booking_codes", reason: "not-valid" })).toBe("offers-refused");
    expect(refusal("PUBLIC_CARD_REFUSED", {})).toBe("offers-refused");
    expect(refusal("PUBLIC_WRITE_REFUSED", { column: "service_id", reason: "not-offered" })).toBe("not-offered");
    expect(refusal("PUBLIC_WRITE_REFUSED", {})).toBe("unknown");
  });

  it("the program's rules are read while points are on, and carried over only when they changed", () => {
    const settings = { points_state: "on", points_by: "order", points_each: "5.00", points_from: "0", points_months: 24, points_warn_days: 14, points_terms: "Terms", points_terms_version: "1" };
    const kept = carriedRules(settings);
    expect(rulesOf(kept)).toEqual({ by: "order", each: 5, from: 0, months: 24, warnDays: 14, terms: "Terms" });
    expect(toCarry(undefined, kept)).toEqual(kept);
    expect(toCarry({ id: 1, ...kept }, kept)).toBeNull();
    expect(toCarry({ id: 1, ...kept }, carriedRules(null))).not.toBeNull();
    expect(rulesOf(carriedRules(null))).toBeNull();
    expect(brings(rulesOf(kept)!, 80)).toBe(5);
  });

  it("a reward counts its uses as a pack does, and is none", () => {
    expect([isReward({ points_spent: 250, uses_total: 1 }), isReward({ points_spent: null, uses_total: 8 }), isReward({ uses_total: 8 })]).toEqual([true, false, false]);
    const held = myPointsOf({ members: [], lots: [], entries: [], vouchers: [{ id: 1, worth: "pack", public_name: "Movement Ten", uses_left: 7 }] }, demo.world.points.program, "2026-09-15");
    expect(held).toEqual({ member: null, months: [], entries: [], held: [] });
  });
});
