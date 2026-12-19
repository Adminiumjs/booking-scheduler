// @vitest-environment happy-dom
/**
 * THE CANCEL PAGE (§ 312k BGB), drawn over the demo studio: "Cancel contracts here" stands on every page where
 * memberships are sold and opens the page at once, with no sign-in. The page holds only the law's fields — the type
 * (ordinary unless chosen) and an extraordinary one's reason, the name, the e-mail, the end (the earliest possible
 * unless a date is named) — and "Cancel now"; never a pause or an offer. A serious reason left out is said on its field.
 * Once sent, the declaration is shown with the moment it arrived and a print button.
 */
import { CANCEL_PAGE_WORDS } from "@adminiumjs/legal-kit";
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { makeDemo } from "../demo/adminium.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { Root } from "./Root.tsx";
import { at } from "./skin/testing.ts";
import { EN } from "./words/index.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BASE = "/apps/bookings/customer";
const WORDS = CANCEL_PAGE_WORDS["en-US"];
let root: ReactRoot | null = null;

async function settle(): Promise<void> {
  for (let i = 0; i < 8; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

async function draw(path: string): Promise<void> {
  const demo = makeDemo();
  at(`${BASE}${path}`);
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <Root door={demo.guest} rows={demo.guest.rows()} base={BASE} frame={null} clockNow={() => demo.world.now} gate={null} />
      </I18nProvider>,
    );
  });
  await settle();
}

function type(id: string, value: string): void {
  const input = document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement;
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

const main = () => document.getElementById("lm-main")!;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

describe("the cancel page", () => {
  it("is linked from every page where memberships are sold", async () => {
    await draw("/");
    const links = [...document.querySelectorAll<HTMLAnchorElement>("[data-band-terminate]")];
    expect(links.length).toBeGreaterThan(0);
    expect(links[0]!.textContent).toContain(WORDS.start);
    expect(links[0]!.getAttribute("href")).toMatch(/\/cancel$/);
  });

  it("asks only the law's fields, ordinary and the earliest end unless chosen, and no pause or offer", async () => {
    await draw("/cancel");
    expect(main().querySelector("h1")!.textContent).toBe(WORDS.start);
    const checked = [...main().querySelectorAll<HTMLInputElement>("input[type=radio]:checked")].map((one) => one.value);
    expect(checked).toEqual(["ordinary", "earliest"]);
    expect(main().querySelector("button[type=submit]")!.textContent).toBe(WORDS.confirm);
    expect(main().textContent!.toLowerCase()).not.toMatch(/pause|discount|offer|instead/);
    // The fields: name and e-mail; the reason and the date only once asked for.
    expect(document.getElementById("lm-cx-name")).not.toBeNull();
    expect(document.getElementById("lm-cx-email")).not.toBeNull();
    expect(document.getElementById("lm-cx-reason")).toBeNull();
    expect(document.getElementById("lm-cx-day")).toBeNull();
  });

  it("says a serious reason left out on its field, then sends and shows the declaration to print", async () => {
    await draw("/cancel");
    await act(async () => (main().querySelector<HTMLInputElement>("input[value=extraordinary]")!).click());
    type("lm-cx-name", "Mia Weber");
    type("lm-cx-email", "mia@example.com");
    await act(async () => (main().querySelector<HTMLButtonElement>("button[type=submit]")!).click());
    await settle();
    expect(document.getElementById("lm-cx-reason")!.getAttribute("aria-invalid")).toBe("true");
    expect(main().textContent).toContain(EN["law.cxErrReason"]);
    type("lm-cx-reason", "A long illness: I cannot train any more.");
    await act(async () => (main().querySelector<HTMLButtonElement>("button[type=submit]")!).click());
    await settle();
    expect(main().querySelector("h1")!.textContent).toBe(EN["law.cxDone"]);
    const text = main().textContent!;
    expect(text).toContain(WORDS.extraordinary);
    expect(text).toContain("A long illness: I cannot train any more.");
    expect(text).toContain(WORDS.earliest);
    expect(text).toContain("Mia Weber");
    expect(text).toContain(EN["law.wdPrint"]);
  });
});
