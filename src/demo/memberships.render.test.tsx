// @vitest-environment happy-dom
/**
 * The demo's memberships on the screens, over the demo studio as it boots:
 *
 *   - the desk's Members list draws the sample's members, and a pay-link member's page upgrades her at once: the
 *     figure before the confirm, the difference taken at the desk, the new plan in force with its extra classes;
 *   - the guest pages: Memberships in the header, the three plans, and Ava's membership with the classes she has left.
 */
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { Root } from "../customer/Root.tsx";
import { at } from "../customer/skin/testing.ts";
import { EN } from "../customer/words/index.ts";
import { DeskApp } from "../desk/DeskApp.tsx";
import { DeskProvider, reload } from "../desk/env.tsx";
import { en } from "../desk/i18n/index.ts";
import { go, openMember, openSheet, useDesk } from "../desk/store.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { MembershipsUnread } from "../customer/memberships/state.ts";
import { makeDemo } from "./adminium.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReactRoot | null = null;
let host: HTMLElement;

async function settle(rounds = 8): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

const text = () => document.body.textContent ?? "";
const button = (word: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === word);

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  document.body.innerHTML = "";
  useDesk.setState({ overlay: null, memberId: null, memberPanel: null });
});

describe("the desk's members on the demo", () => {
  async function drawDesk() {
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

  it("lists the sample's members", async () => {
    await drawDesk();
    act(() => go("members"));
    await settle();
    for (const name of ["Ava Reyes", "Owen Byrne", "Hana Okafor", "Marcus Lund", "Hana Costa"]) expect(text()).toContain(name);
  });

  it("upgrades a pay-link member now: the figure first, then the difference at the desk, then the new plan", async () => {
    const demo = await drawDesk();
    const member = demo.world.all("memberships").find((r) => r["email"] === "hana.costa@example.com")!;
    act(() => openMember(member.id));
    await settle();
    expect(useDesk.getState().memberPanel?.panel.actions).toContain("upgrade");
    act(() => openSheet({ kind: "member", sheet: "upgrade", memberId: member.id }));
    await settle();
    // The one dearer plan on the same period is chosen already, and its figure read before anything is confirmed.
    expect(text()).toContain("Hana pays $99.72 now for the rest of this period, then $280 a month from Thu 8 Oct.");
    await act(async () => button(en["member.act.upgrade"])!.click());
    await settle();
    expect(text()).toContain(en["ms.up.step2"]);
    const cash = [...document.querySelectorAll<HTMLInputElement>('input[name="lm-ms-way"]')].find((r) => r.closest("label")?.textContent?.includes(en["ms.desk.cash"]))!;
    await act(async () => cash.click());
    await act(async () => button(en["ms.desk.go"].replace("{amt}", "$99.72"))!.click());
    await settle();
    const after = demo.world.all("memberships").find((r) => r.id === member.id)!;
    expect(after).toMatchObject({ plan_name: "Movement Eight", next_plan_id: null });
    expect(demo.world.all("vouchers").find((v) => v["holder_email"] === "hana.costa@example.com" && v["public_name"] === "Movement Eight")).toMatchObject({ uses_left: 4 });
  });

  it("gives back only what is left of a period a part went back of already", async () => {
    const demo = await drawDesk();
    const pay = demo.world.all("payments").find((p) => p["period_id"] != null && Number(p["refunded"]) === 60)!;
    const member = demo.world.all("memberships").find((r) => r.id === demo.world.get("membership_periods", pay["period_id"])!["membership_id"])!;
    act(() => openMember(member.id));
    await settle();
    act(() => openSheet({ kind: "member", sheet: "refund", memberId: member.id }));
    await settle();
    const period = document.querySelector<HTMLSelectElement>("#lm-ms-rf-period");
    if (period !== null) {
      const at = useDesk.getState().memberPanel!.panel.periods.find((p) => p.attemptId === pay["payment_ref"])!;
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(period, at.id);
        period.dispatchEvent(new Event("change", { bubbles: true }));
      });
    }
    expect(text()).toContain("The remaining $220 goes back, so the period ends");
    // A part with a comma is a part, not a hundred times as much.
    await act(async () => button(en["ms.refund.part"])!.click());
    const field = document.querySelector<HTMLInputElement>("#lm-ms-rf-amt")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, "1,50");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => button(en["refund.continue"])!.click());
    expect(text()).toContain("Refund $1.50 of the period");
    await act(async () => button(en["common.back"])!.click());
    await act(async () => button(en["ms.refund.whole"])!.click());
    await act(async () => button(en["refund.continue"])!.click());
    expect(text()).toContain("Refund $220 to Owen Byrne");
    await act(async () => button("Refund $220")!.click());
    await settle();
    expect(demo.world.all("purchase_refunds").map((r) => Number(r["amount"]))).toEqual([60, 220]);
    expect(demo.world.get("membership_periods", pay["period_id"])!["state"]).toBe("refunded");
  });
});

describe("the guest pages on the demo", () => {
  async function drawGuest(path: string, email: string | null) {
    const demo = makeDemo();
    if (email !== null) demo.guest.signInAs(email);
    at(`/apps/bookings/customer${path}`);
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root!.render(
        <I18nProvider>
          <Root door={demo.guest} rows={demo.guest.rows()} base="/apps/bookings/customer" frame={null} clockNow={() => demo.world.now} gate={null} />
        </I18nProvider>,
      );
    });
    await settle();
    return demo;
  }

  const press = async (label: string) => {
    const button = [...document.querySelectorAll("button")].find((b) => b.textContent === label);
    expect(button, label).toBeTruthy();
    await act(async () => button!.click());
    await settle();
  };

  it("does not delete Ava's details while her membership runs: says so, and leads to where she cancels it", async () => {
    const demo = await drawGuest("/account", "ava.reyes@example.com");
    const before = JSON.stringify([demo.world.all("bookings"), demo.world.all("waitlist"), demo.world.all("customers")]);
    await press(EN.deleteDetails);
    expect(text()).toContain(EN.delRunning);
    expect(text()).not.toContain(EN.delTitle);
    expect(document.querySelector('[role="alert"] a')?.getAttribute("href")).toMatch(/\/membership$/);
    await expect(demo.guest.forgetMe()).rejects.toMatchObject({ paying: { reason: "running" } });
    expect(JSON.stringify([demo.world.all("bookings"), demo.world.all("waitlist"), demo.world.all("customers")])).toBe(before);
  });

  it.each([
    [{ reason: "ends-later", until: "2027-04-03T10:00:00.000Z" }, "Your membership is cancelled and paid until Sat 3 Apr 2027. You can delete your details after that."],
    [{ reason: "starting", until: null }, EN.delStarting],
  ] as const)("says why the details stay: %o", async (paying, words) => {
    const demo = await drawGuest("/account", "ava.reyes@example.com");
    demo.guest.stillPaying = async () => paying;
    await press(EN.deleteDetails);
    expect(text()).toContain(words);
  });

  it("says when the memberships cannot be read, and asks again on Try again", async () => {
    const demo = await drawGuest("/account", "ava.reyes@example.com");
    demo.guest.stillPaying = async () => Promise.reject(new MembershipsUnread(new Error("offline")));
    await press(EN.deleteDetails);
    expect(text()).toContain(EN.delUnread);
    demo.guest.stillPaying = async () => null;
    await press(EN.tryAgain);
    expect(text()).toContain(EN.delTitle);
    expect(text()).not.toContain(EN.delUnread);
  });

  it("sells the three plans", async () => {
    await drawGuest("/plans", null);
    expect([...document.querySelectorAll("nav a")].map((a) => a.textContent)).toContain(EN.navMemberships);
    for (const name of ["Movement Four", "Movement Eight", "Glow Year"]) expect(text()).toContain(name);
  });

  it("shows Ava her membership: paid through, the renewal, the classes she has left", async () => {
    await drawGuest("/membership", "ava.reyes@example.com");
    expect(text()).toContain("Movement Four");
    expect(text()).toContain(EN["mb.chip.current"]);
    // The renewal, the paid-through day and the pack's last day are one day.
    expect(text()).toContain("Paid through Tue 13 Oct");
    expect(text()).toContain("Renews Tue 13 Oct · $150");
    expect(text()).toContain("3 of 4 classes left this month, until Tue 13 Oct");
  });
});
