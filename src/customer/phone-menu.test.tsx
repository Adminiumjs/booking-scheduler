// @vitest-environment happy-dom
/**
 * The phone menu can be used. While a dialog is open the focus trap (`useTrap`) marks the page (`.lm-shell`) inert,
 * so the menu is drawn beside the page and not inside it: its links and its close button can be pressed and focused,
 * the focus moves into it, and its scrim is not held inside the sticky header.
 */
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { makeDemo } from "../demo/adminium.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { Root } from "./Root.tsx";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BASE = "/apps/bookings/customer";
let root: ReactRoot | null = null;

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

async function drawHome(): Promise<void> {
  (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(`http://studio.test${BASE}/`);
  const demo = makeDemo();
  const host = document.createElement("div");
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

const opener = () => document.querySelector<HTMLButtonElement>('button.lm-narrow[aria-expanded="false"]');
const menu = () => document.querySelector<HTMLElement>(".lm-menu");

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

describe("the phone menu", () => {
  it("opens outside the inert page, with the focus on its close button", async () => {
    await drawHome();
    expect(opener()).not.toBeNull();
    await act(async () => opener()!.click());
    await settle();

    const open = menu();
    expect(open).not.toBeNull();
    // The page behind is out of reach while the menu is open...
    expect(document.querySelector(".lm-shell")!.hasAttribute("inert")).toBe(true);
    // ...and the menu is not part of it: nothing above it is inert, and it sits in the app's root, not the header.
    expect(open!.closest("[inert]")).toBeNull();
    expect(open!.closest(".lm-shell")).toBeNull();
    expect(open!.closest(".lm-header")).toBeNull();
    expect(open!.closest(".lm-root")).not.toBeNull();
    // The scrim is the menu's own parent, and it too is outside the header.
    expect(open!.parentElement!.classList.contains("lm-scrim")).toBe(true);
    // The focus went into it: the close button is the first thing it holds.
    expect(document.activeElement).toBe(open!.querySelector("button[aria-label]"));
    expect(open!.querySelectorAll("a[href]").length).toBeGreaterThan(0);
  });

  it("closes from its close button and gives the page back", async () => {
    await drawHome();
    await act(async () => opener()!.click());
    await settle();
    await act(async () => menu()!.querySelector<HTMLButtonElement>("button[aria-label]")!.click());
    await settle();
    expect(menu()).toBeNull();
    expect(document.querySelector(".lm-shell")!.hasAttribute("inert")).toBe(false);
  });
});
