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

  it("gives a part back, never more than is left, and the card stays", async () => {
    await draw();
    const { sale, card } = cardSale(false);
    await press(button("Refund", lineOf(sale["code"])));
    await type(sheet().querySelector("select")!, "1");
    await type(sheet().querySelector("input")!, "5000");
    await press(button("Continue", sheet()));
    expect(sheet().textContent).toContain("Enter an amount above zero");
    await type(sheet().querySelector("input")!, "5,50");
    expect(sheet().textContent).toContain("stays valid with its full value");
    await press(button("Continue", sheet()));
    await press(button("Refund $5.50", sheet()));
    const kept = demo.world.all("payments").find((p) => p["purchase_id"] === sale.id)!["kept"];
    expect([demo.world.get("purchases", sale.id)!["state"], demo.world.get("gift_cards", card.id) !== undefined, kept]).toEqual(["paid", true, Number(sale["total"]) - 5.5]);
    expect(demo.world.all("purchase_refunds").map((r) => [Number(r["amount"]), r["reason"]])).toEqual([[5.5, "goodwill"]]);
    expect(lineOf(sale["code"]).textContent).toContain("Partly refunded");
  });

  it("refuses a used card in words, with what works instead and no button to press", async () => {
    await draw((d) => Object.assign(d.world.all("gift_cards").find((c) => Number(c["taken"]) > 0)!, { opening: 50, taken: 20, balance: 30 }));
    const { sale } = cardSale(true);
    await press(button("Refund", lineOf(sale["code"])));
    expect(sheet().textContent).toContain("$20 of $50 on this gift card is spent");
    expect(sheet().textContent).toContain("can't be refunded here yet");
    expect(sheet().textContent).toContain(`the payment of ${String(sale["code"])}`);
    expect(button("Continue", sheet())).toBeUndefined();
  });

  it("says of a card spent to the last cent that nothing is left to give back", async () => {
    await draw((d) => Object.assign(d.world.all("gift_cards").find((c) => Number(c["taken"]) > 0)!, { opening: 50, taken: 50, balance: 0 }));
    await press(button("Refund", lineOf(cardSale(true).sale["code"])));
    expect(sheet().textContent).toContain("Nothing is left on it");
    expect(sheet().textContent).not.toContain("What works");
    expect(button("Continue", sheet())).toBeUndefined();
  });

  it("shows a cancelled sale whose refund is owed under its own filter, and gives only the money back", async () => {
    await draw((d) => void Object.assign(d.world.all("purchases")[0]!, { state: "cancelled", cancelled_at: "2026-09-01T10:00:00.000Z" }));
    await press([...document.querySelectorAll<HTMLElement>(".lm-chip-row button")].find((b) => b.textContent!.startsWith("Refund owed"))!);
    expect([...document.querySelectorAll(".lm-sale")]).toHaveLength(1);
    await press(button("Refund", document.querySelector(".lm-sale")!));
    await type(sheet().querySelector("select")!, "2");
    expect(sheet().textContent).toContain("only the money goes back");
    await press(button("Continue", sheet()));
    await press([...sheet().querySelectorAll("button")].find((b) => b.textContent!.startsWith("Refund $"))!);
    expect(document.querySelector(".lm-page")!.textContent).toContain("No refund is owed");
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
