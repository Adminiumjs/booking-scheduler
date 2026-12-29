// @vitest-environment happy-dom
/**
 * The Sales screen, over the demo studio: every sale with money taken, found by name; an unused gift card given back whole,
 * which cancels it; a part of one, which leaves it; a used one, which says what works instead; a cancelled sale whose
 * refund is owed; and the row is not there for somebody who may not refund.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { makeDemo, type DemoAdminium } from "../../demo/adminium.ts";
import { I18nProvider } from "../../i18n/index.tsx";
import { DeskApp } from "../DeskApp.tsx";
import { DeskProvider, reload } from "../env.tsx";
import { go, useDesk } from "../store.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement;
let demo: DemoAdminium;

async function settle(): Promise<void> {
  for (let i = 0; i < 8; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
  }
}

async function draw(change: (demo: DemoAdminium) => void = () => undefined): Promise<void> {
  demo = makeDemo();
  change(demo);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <DeskProvider env={{ door: demo.desk }}>
          <DeskApp />
        </DeskProvider>
      </I18nProvider>,
    );
  });
  await act(async () => reload(demo.desk));
  await act(async () => go("sales"));
  await settle();
}

const sheet = () => document.querySelector<HTMLElement>(".lm-sheet")!;
const button = (word: string, within: ParentNode = document) => [...within.querySelectorAll("button")].find((b) => b.textContent?.trim() === word)!;
const press = async (b: HTMLElement) => {
  await act(async () => b.click());
  await settle();
};
const type = async (el: HTMLInputElement | HTMLSelectElement, value: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
};
/** A gift card sale of the demo's, unused or used in part. */
const cardSale = (used: boolean) => {
  const card = demo.world.all("gift_cards").find((c) => Number(c["taken"]) > 0 === used)!;
  const line = demo.world.get("purchase_lines", card["source_row"])!;
  return { card, line, sale: demo.world.get("purchases", line["purchase_id"])! };
};
const lineOf = (code: unknown) => [...document.querySelectorAll<HTMLElement>(".lm-sale")].find((l) => l.textContent!.includes(String(code)))!;

beforeEach(() => useDesk.setState({ saleFilter: "all", overlay: null }));
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.replaceChildren();
  useDesk.setState({ data: null, overlay: null, view: "today" });
});

describe("the Sales screen", () => {
  it("lists the gift cards, packs and membership payments, and finds one by its number", async () => {
    await draw();
    const text = document.querySelector(".lm-sales")!.textContent!;
    for (const word of ["Gift card $", "Pack: ", "Membership: "]) expect(text).toContain(word);
    const { sale } = cardSale(false);
    await type(document.querySelector<HTMLInputElement>(".lm-members-search input")!, String(sale["code"]));
    expect([...document.querySelectorAll(".lm-sale")]).toHaveLength(1);
  });

  it("gives an unused card back whole: a reason is asked, the sheet says the card goes, and the sale is cancelled", async () => {
    await draw();
    const { sale, card } = cardSale(false);
    await press(button("Refund", lineOf(sale["code"])));
    await press(button("Continue", sheet()));
    expect(sheet().textContent).toContain("Choose a reason.");
    await type(sheet().querySelector("select")!, "0");
    expect(sheet().textContent).toContain("the gift card can't be used any more");
    await press(button("Continue", sheet()));
    expect(sheet().getAttribute("role")).toBe("alertdialog");
    await press(button(`Refund $${String(sale["total"])}`, sheet()));
    expect([demo.world.get("purchases", sale.id)!["state"], demo.world.get("purchases", sale.id)!["refund_reason"], demo.world.get("gift_cards", card.id)]).toEqual(["cancelled", "mistake", undefined]);
    expect(lineOf(sale["code"]).textContent).toContain(`$${String(sale["total"])} refunded`);
    expect(button("Refund", lineOf(sale["code"]))).toBeUndefined();
  });

  it("offers no part of a card, and says after an earlier part that the rest goes back", async () => {
    await draw((d) => {
      const unused = d.world.all("gift_cards").find((c) => Number(c["taken"]) === 0)!;
      const id = d.world.get("purchase_lines", unused["source_row"])!["purchase_id"];
      const pay = d.world.all("payments").find((p) => String(p["purchase_id"]) === String(id))!;
      Object.assign(pay, { kept: Number(pay["amount"]) - 10, returned: 10, refunded: 10, refund_rows: 10 });
    });
    const { sale, card } = cardSale(false);
    const rest = `$${String(Number(sale["total"]) - 10)}`;
    await press(button("Refund", lineOf(sale["code"])));
    expect(sheet().querySelector("input")).toBeNull();
    expect(sheet().textContent).toContain("A part can't be given back here yet");
    expect(sheet().textContent).toContain(`The remaining ${rest} goes back, so the sale is cancelled`);
    expect(sheet().textContent).not.toContain("All of it");
    await type(sheet().querySelector("select")!, "1");
    await press(button("Continue", sheet()));
    await press(button(`Refund ${rest}`, sheet()));
    expect([demo.world.get("purchases", sale.id)!["state"], demo.world.get("gift_cards", card.id)]).toEqual(["cancelled", undefined]);
  });

  it("gives a part of a membership's payment back, never more than is left, and then the rest, which ends the period", async () => {
    await draw();
    const pay = demo.world.all("payments").find((p) => p["period_id"] != null && Number(p["refunded"]) === 60)!;
    const period = () => demo.world.get("membership_periods", pay["period_id"])!;
    const line = () => lineOf(period()["code"]);
    expect(line().textContent).toContain("Partly refunded");
    await press(button("Refund", line()));
    await type(sheet().querySelector("select")!, "1");
    await type(sheet().querySelector("input")!, "5000");
    await press(button("Continue", sheet()));
    expect(sheet().textContent).toContain("Enter an amount above zero");
    await type(sheet().querySelector("input")!, "5,50");
    expect(sheet().textContent).toContain("the membership goes on as it is");
    await press(button("Continue", sheet()));
    await press(button("Refund $5.50", sheet()));
    const now = demo.world.all("payments").find((p) => String(p.id) === String(pay.id))!;
    expect([Number(now["kept"]), demo.world.all("purchase_refunds").map((r) => Number(r["amount"])), period()["state"]]).toEqual([214.5, [60, 5.5], "paid"]);
    await press(button("Refund", line()));
    expect(sheet().textContent).toContain("The remaining $214.50 goes back, so the period ends");
    await type(sheet().querySelector("select")!, "1");
    await press(button("Continue", sheet()));
    await press(button("Refund $214.50", sheet()));
    expect(period()["state"]).toBe("refunded");
  });

  it("says of a joining fee that the membership goes on, whole or in part", async () => {
    await draw((d) => {
      const pay = d.world.all("payments").find((p) => p["period_id"] != null && Number(p["refunded"]) === 60)!;
      Object.assign(d.world.get("membership_periods", pay["period_id"])!, { kind: "fee", code: "MP-7777" });
    });
    await press(button("Refund", lineOf("MP-7777")));
    expect(sheet().textContent).toContain("Only the money goes back. The membership goes on as it is.");
    expect(sheet().textContent).not.toContain("the period ends");
  });

  it("refuses a used card in words, with what works instead and no button to press", async () => {
    await draw((d) => Object.assign(d.world.all("gift_cards").find((c) => Number(c["taken"]) > 0)!, { opening: 50, taken: 20, balance: 30 }));
    const { sale } = cardSale(true);
    await press(button("Refund", lineOf(sale["code"])));
    expect(sheet().textContent).toContain("$20 of $50 on this gift card is spent");
    expect(sheet().textContent).toContain("can't be refunded here yet");
    expect(sheet().textContent).toContain(`the payment of ${String(sale["code"])}`);
    expect(sheet().textContent).toContain("At most $30 can go back");
    expect(button("Continue", sheet())).toBeUndefined();
  });

  it.each([
    ["USD", 99.99, "$99.99 was paid. Less 3 of 10 visits, that is $69.99."],
    ["USD", 85.5, "$85.50 was paid. Less 3 of 10 visits, that is $59.85."],
    ["JPY", 9999, "¥9,999 was paid. Less 3 of 10 visits, that is ¥6,999."],
    ["KWD", 31.25, "KWD\u00a031.250 was paid. Less 3 of 10 visits, that is KWD\u00a021.875."],
  ])("shows for a used pack in %s what the unused visits come to, to the coin", async (currency, price, says) => {
    await draw((d) => {
      const facts = d.desk.facts.bind(d.desk);
      d.desk.facts = () => ({ ...facts(), currency });
      const pack = d.world.all("vouchers").find((v) => v["sale_table"] === "bookings:purchase_lines")!;
      Object.assign(pack, { uses_total: 10, uses_taken: 3 });
      const id = d.world.get("purchase_lines", pack["sale_row"])!["purchase_id"];
      Object.assign(d.world.all("payments").find((p) => String(p["purchase_id"]) === String(id))!, { amount: price, kept: price });
      Object.assign(d.world.get("purchases", id)!, { code: "LPO-7777", total: price });
    });
    await press(button("Refund", lineOf("LPO-7777")));
    expect(sheet().textContent).toContain("3 of 10 visits of this pack are used");
    expect(sheet().textContent).toContain(says);
  });

  it("says of a card spent to the last cent that nothing is left to give back", async () => {
    await draw((d) => Object.assign(d.world.all("gift_cards").find((c) => Number(c["taken"]) > 0)!, { opening: 50, taken: 50, balance: 0 }));
    await press(button("Refund", lineOf(cardSale(true).sale["code"])));
    expect(sheet().textContent).toContain("Nothing is left on it");
    expect(sheet().textContent).not.toContain("What works");
    expect(button("Continue", sheet())).toBeUndefined();
  });

  it("shows a cancelled sale whose refund is owed under its own filter, and gives only the money back", async () => {
    await draw();
    await press([...document.querySelectorAll<HTMLElement>(".lm-chip-row button")].find((b) => b.textContent!.startsWith("Refund owed"))!);
    expect([...document.querySelectorAll(".lm-sale")]).toHaveLength(1);
    await press(button("Refund", document.querySelector(".lm-sale")!));
    await type(sheet().querySelector("select")!, "2");
    expect(sheet().textContent).toContain("only the money goes back");
    await press(button("Continue", sheet()));
    await press([...sheet().querySelectorAll("button")].find((b) => b.textContent!.startsWith("Refund $"))!);
    expect(document.querySelector(".lm-page")!.textContent).toContain("No refund is owed");
  });

  it("stops before the card is cancelled when the bank disputes the payment", async () => {
    await draw((d) => {
      const panel = d.desk.salePanel.bind(d.desk);
      d.desk.salePanel = async (kind, id) => {
        const got = (await panel(kind, id))!;
        // As Adminium answers it: the whole sum still reads as refundable beside the refusal.
        return { ...got, payments: got.payments.map((p) => ({ ...p, refundRefusal: "This payment is disputed. Answer it in Stripe first.", refundRefusalCode: "DISPUTED" })) };
      };
    });
    const { sale, card } = cardSale(false);
    await press(button("Refund", lineOf(sale["code"])));
    expect(sheet().textContent).toContain("bank is disputing this payment");
    expect(sheet().querySelector("select")).toBeNull();
    expect([...sheet().querySelectorAll("button")].map((b) => b.textContent!.trim()).filter((word) => /Continue|Refund/.test(word))).toEqual([]);
    expect([demo.world.get("purchases", sale.id)!["state"], demo.world.get("gift_cards", card.id)?.id]).toEqual(["paid", card.id]);
  });

  it.each([["not loaded", () => Promise.reject(new Error("offline"))], ["not shown to this person", () => Promise.resolve(null)]] as const)("says when the payment is %s, never that nothing is left", async (_, panel) => {
    await draw((d) => {
      d.desk.salePanel = panel;
    });
    await press(button("Refund", lineOf(cardSale(false).sale["code"])));
    expect(sheet().textContent).toContain("couldn't be loaded");
    expect(sheet().textContent).not.toContain("nothing left");
  });

  it("reads again what was noted when the second of two payments is refused, and wants the sum typed anew", async () => {
    let id: unknown;
    const sent: { amount: string; key: string; payment: unknown }[] = [];
    await draw((d) => {
      const { sale } = ((world) => {
        const unused = world.all("gift_cards").find((c) => Number(c["taken"]) === 0)!;
        return { sale: world.get("purchases", world.get("purchase_lines", unused["source_row"])!["purchase_id"])! };
      })(d.world);
      id = sale.id;
      // Cancelled a while ago, and paid at the studio in two goes: 20 and 30.
      Object.assign(sale, { state: "cancelled", cancelled_at: "2020-01-01T10:00:00Z", total: 50 });
      const first = d.world.all("payments").find((p) => String(p["purchase_id"]) === String(id))!;
      const cash = { method: "cash", payment_ref: null, provider: null, returned: 0, refunded: 0, refund_rows: 0 };
      Object.assign(first, { ...cash, amount: 20, kept: 20 });
      const second = d.world.insert("payments", { ...first, ...cash, id: undefined, amount: 30, kept: 30 });
      d.desk.refundSale = async (input) => {
        sent.push({ amount: input.amount, key: input.key, payment: input.payment.id });
        if (sent.length > 1) return;
        Object.assign(first, { kept: 0, returned: 20, refunded: 20, refund_rows: 20 });
        d.world.insert("purchase_refunds", { payment_id: first.id, amount: 20, reason: input.reason, automatic: false, made_at: d.world.nowIso() });
        expect(second["kept"]).toBe(30);
        throw new Error("offline");
      };
    });
    const code = demo.world.get("purchases", id as never)!["code"];
    await press(button("Refund", lineOf(code)));
    await type(sheet().querySelector<HTMLInputElement>("#lm-sale-amount")!, "30");
    await type(sheet().querySelector<HTMLSelectElement>("#lm-sale-why")!, "0");
    await press(button("Continue", sheet()));
    await press(sheet().querySelector<HTMLElement>(".lm-btn--danger")!);
    // Back at the sum, which is empty, with what was noted and what is left.
    expect(sheet().querySelector<HTMLInputElement>("#lm-sale-amount")!.value).toBe("");
    expect(sheet().textContent).toContain("$20 given back at the studio");
    expect(sheet().textContent).toContain("$30");
    expect(sheet().querySelector(".lm-btn--danger")).toBeNull();
    // Pressing on without a sum sends nothing.
    await press(button("Continue", sheet()));
    expect(sheet().textContent).toContain("Enter an amount above zero");
    expect(sent).toHaveLength(1);
    await type(sheet().querySelector<HTMLInputElement>("#lm-sale-amount")!, "10");
    await press(button("Continue", sheet()));
    await press(sheet().querySelector<HTMLElement>(".lm-btn--danger")!);
    expect(sent.map((one) => one.amount)).toEqual(["30", "10"]);
    expect(sent[1]!.key).not.toBe(sent[0]!.key);
  });

  it("takes a sum with a comma, and refuses one above what is left", async () => {
    await draw();
    const period = demo.world.all("membership_periods").find((p) => demo.world.all("payments").some((pay) => String(pay["period_id"]) === String(p.id) && pay["method"] === "online" && Number(pay["kept"]) > 100))!;
    await press(button("Refund", lineOf(period["code"])));
    await type(sheet().querySelector("select")!, "0");
    await type(sheet().querySelector("input")!, "1,250");
    await press(button("Continue", sheet()));
    expect(sheet().textContent).toContain("Enter an amount above zero");
    await type(sheet().querySelector("input")!, "1,50");
    await press(button("Continue", sheet()));
    expect(button("Refund $1.50", sheet())).toBeDefined();
  });

  it("is not there for somebody who may not refund a sale", async () => {
    await draw((d) => {
      const load = d.desk.load.bind(d.desk);
      d.desk.load = async () => ({ ...(await load()), sales: null });
    });
    expect(button("Sales")).toBeUndefined();
    expect(document.querySelector(".lm-sales")).toBeNull();
  });
});
