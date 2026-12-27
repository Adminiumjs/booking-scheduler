// @vitest-environment happy-dom
/**
 * Points at the desk, over the demo studio: a client's points in their panel, a reward named as one and never counted
 * as classes, what a refund after the visit leaves to a person, and where the settings send the owner.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";

import { makeDemo } from "../../demo/adminium.ts";
import { I18nProvider } from "../../i18n/index.tsx";
import { DeskApp } from "../DeskApp.tsx";
import { DeskProvider, reload } from "../env.tsx";
import { en } from "../i18n/index.ts";
import { closeSheet, go, openClient, openSheet, useDesk } from "../store.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
const settle = async () => {
  for (let i = 0; i < 8; i += 1) await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 20))));
};
async function draw(change: (demo: ReturnType<typeof makeDemo>) => void = () => undefined) {
  const demo = makeDemo();
  change(demo);
  const host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  await act(async () => root!.render(<I18nProvider><DeskProvider env={{ door: demo.desk }}><DeskApp /></DeskProvider></I18nProvider>));
  await act(async () => reload(demo.desk));
  await settle();
  return demo;
}
const text = () => document.body.textContent ?? "";

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  useDesk.setState({ overlay: null, panel: null });
});

it("shows a client's points and their rewards in the panel, and nothing for one who does not collect", async () => {
  const demo = await draw((d) => void d.world.points.act("ava.reyes@example.com", { kind: "swap", reward: d.world.points.program.rewards.find((r) => r.points === 250)!.id }));
  const client = (email: string) => demo.world.all("customers").find((c) => c["email"] === email)!.id;
  act(() => openClient(client("ava.reyes@example.com")));
  await settle();
  expect(text()).toContain(`${en["client.points"]}6 points`);
  expect(text()).toContain(en["client.rewardUntil"].split("{")[0]!);
  act(() => openClient(client("marcus.lund@example.com")));
  await settle();
  expect(text()).not.toContain(en["client.pointsWhere"]);
});

it("says at a refund after the visit that its points stay, and says nothing before it is done", async () => {
  const demo = await draw();
  const paid = demo.world.all("bookings").filter((b) => demo.world.all("payments").some((p) => String(p["booking_id"]) === String(b.id) && Number(p["amount"]) > 0));
  const done = paid.find((b) => b["state"] === "done")!;
  await act(async () => {
    Object.assign(demo.world.all("bookings").find((b) => b.id === done.id)!, { points_due: 1, points_base: 60 });
    await reload(demo.desk);
  });
  act(() => openSheet({ kind: "refund", bookingId: done.id }));
  await settle();
  expect(text()).toContain(en["refund.points"]);
  // Not done yet, it has brought none: what the visit comes to after the refund is what will count.
  await act(async () => {
    closeSheet();
    demo.world.all("bookings").find((b) => b.id === done.id)!["state"] = "arrived";
    await reload(demo.desk);
  });
  act(() => openSheet({ kind: "refund", bookingId: done.id }));
  await settle();
  expect([useDesk.getState().overlay?.kind, text().includes(en["refund.points"])]).toEqual(["refund", false]);
});

it("the payments settings say where points are switched on, and to open the desk once after", async () => {
  await draw();
  act(() => go("settings", { settingsTab: "payments" }));
  await settle();
  expect(text()).toContain(en["payments.pointsOn"]);
  expect(text()).toContain(en["payments.pointsHow"]);
});
