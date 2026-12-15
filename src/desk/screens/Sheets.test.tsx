// @vitest-environment happy-dom
/**
 * Two sheets, over the demo studio:
 *
 *   - New booking carries the "Told about the review e-mail" tick with the sentence to read out, the studio's address
 *     in it; the booking is asked after the visit only when it was ticked;
 *   - the waiting list's offer carries the same tick, and its booking is asked only when ticked;
 *   - Delete a review asks why from the list, says it can't be undone, and refuses to go without a reason; with one,
 *     the review is gone.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { makeDemo } from "../../demo/adminium.ts";
import { reviewAsks } from "../../demo/world.ts";
import { I18nProvider } from "../../i18n/index.tsx";
import { DeskApp } from "../DeskApp.tsx";
import { DeskProvider, reload } from "../env.tsx";
import { en } from "../i18n/index.ts";
import { openSheet, useDesk } from "../store.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement;

async function settle(): Promise<void> {
  for (let i = 0; i < 8; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

async function draw() {
  const demo = makeDemo();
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
  await settle();
  return demo;
}

const button = (word: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === word)!;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  document.body.innerHTML = "";
  useDesk.setState({ overlay: null });
});

describe("New booking's review tick", () => {
  it.each([true, false])("asks the visit after it only when ticked (%s)", async (tick) => {
    const demo = await draw();
    const service = demo.world.all("services").find((s) => s["active"] !== false && s["bookable_online"] !== false)!;
    const customer = demo.world.all("customers")[0]!;
    const before = new Set(demo.world.all("bookings").map((b) => String(b.id)));
    act(() => openSheet({ kind: "book", draft: { moving: null, service: service.id, person: null, day: "2026-09-17", clock: null, customer: customer.id } }));
    await settle();
    const studioEmail = String(demo.world.settings()["email"]);
    expect(document.body.textContent).toContain(en["book.told"]);
    expect(document.body.textContent).toContain(en["book.toldSay"].replace("{email}", studioEmail));
    const box = [...document.querySelectorAll("label.lm-check")].find((l) => l.textContent?.includes(en["book.told"]))!.querySelector("input")!;
    expect(box.checked).toBe(false);
    if (tick) await act(async () => box.click());
    const slot = document.querySelector<HTMLButtonElement>("button.lm-slot:not([disabled])");
    await act(async () => slot!.click());
    await act(async () => button(en["book.book"]).click());
    await settle();
    const made = demo.world.all("bookings").find((b) => !before.has(String(b.id)))!;
    expect([made["made_from"], made["told_reviews"]]).toEqual(["desk", tick]);
    expect(reviewAsks({ ...made, state: "done" })).toBe(tick);
  });
});

describe("The waiting list's offer carries the same tick", () => {
  it.each([true, false])("asks the offered visit after it only when ticked (%s)", async (tick) => {
    const demo = await draw();
    const entry = demo.world.all("waitlist").find((w) => w["state"] === "waiting")!;
    // A free time for the entry's service, a few days out: past the guests' notice.
    const from = new Date(demo.world.now + 3 * 86_400_000).toISOString().slice(0, 10);
    const day = (await demo.desk.days({ service: entry["service_id"] as string, person: null, from, days: 14 })).find((d) => d.open > 0)!.date;
    const slot = (await demo.desk.slots({ service: entry["service_id"] as string, person: null, day })).find((s) => s.state === "free" && s.resource !== undefined)!;
    const before = new Set(demo.world.all("bookings").map((b) => String(b.id)));
    act(() => openSheet({ kind: "offer", entryId: entry.id, person: slot.resource!, day, clock: slot.time, freedBy: null }));
    await settle();
    const studioEmail = String(demo.world.settings()["email"]);
    expect(document.body.textContent).toContain(en["book.toldSay"].replace("{email}", studioEmail));
    const box = [...document.querySelectorAll("label.lm-check")].find((l) => l.textContent?.includes(en["book.told"]))!.querySelector("input")!;
    expect(box.checked).toBe(false);
    if (tick) await act(async () => box.click());
    await act(async () => button(en["offer.send"]).click());
    await settle();
    const made = demo.world.all("bookings").find((b) => !before.has(String(b.id)))!;
    expect([made["state"], made["made_from"], made["told_reviews"]]).toEqual(["offered", "desk", tick]);
    expect(reviewAsks({ ...made, state: "done" })).toBe(tick);
  });
});

describe("Delete a review", () => {
  it("asks why from the list, says it can't be undone, and goes only with a reason", async () => {
    const demo = await draw();
    const review = demo.world.all("reviews")[0]!;
    act(() => openSheet({ kind: "deleteReview", reviewId: review.id }));
    await settle();
    expect(document.body.textContent).toContain(en["del.title"]);
    expect(document.body.textContent).toContain(en["del.cantUndo"]);
    const reasons = [...document.querySelectorAll<HTMLInputElement>('input[name="lm-del-why"]')];
    expect(reasons).toHaveLength(5);
    await act(async () => button(en["del.go"]).click());
    expect(document.body.textContent).toContain(en["del.err"]);
    expect(demo.world.all("reviews").some((r) => r.id === review.id)).toBe(true);
    await act(async () => reasons[1]!.click());
    await act(async () => button(en["del.go"]).click());
    await settle();
    expect(demo.world.all("reviews").some((r) => r.id === review.id)).toBe(false);
    expect(useDesk.getState().overlay).toBeNull();
  });
});
