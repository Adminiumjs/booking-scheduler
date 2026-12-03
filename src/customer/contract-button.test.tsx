// @vitest-environment happy-dom
/**
 * THE CONTRACT BUTTON WHILE IT CAN'T BE PRESSED (the skin kit's `ContractButton`, Adminium 0.3.87): never natively
 * disabled. Pressed, it keeps focus and its place in the tab order while the order is under way, says so
 * (`aria-busy`, `aria-disabled`) and swallows a second press, form submission included; refused, it is pressable
 * again where it was, the refusal said above it. Drawn over the demo studio's gift card page.
 */
import { PublicApiError } from "@adminiumjs/public-client";
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { makeDemo } from "../demo/adminium.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { Root } from "./Root.tsx";
import { at } from "./skin/testing.ts";
import { EN } from "./words/index.ts";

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

function type(id: string, value: string): void {
  const input = document.getElementById(id) as HTMLInputElement;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("the contract button, pressed", () => {
  it("keeps focus while busy, takes no second press, and is pressable again where it was after a refusal", async () => {
    at(`${BASE}/gift-cards`);
    const demo = makeDemo();
    let refuse: (error: unknown) => void = () => undefined;
    const buy = vi.spyOn(demo.guest, "buyCard").mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          refuse = reject;
        }),
    );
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
    await act(async () => {
      type("lm-g-to", "Ana");
      type("lm-g-toEmail", "ana@example.com");
      type("lm-g-from", "Ben");
      type("lm-g-buyer", "ben@example.com");
    });
    const button = document.querySelector<HTMLButtonElement>("button.kit-contract")!;
    expect(button.hasAttribute("disabled")).toBe(false);
    expect(button.getAttribute("aria-disabled")).toBeNull();

    button.focus();
    await act(async () => {
      button.click();
    });
    await settle();
    expect(buy).toHaveBeenCalledTimes(1);
    // Under way: focused still, in the tab order, said busy and unavailable; a second press (or Enter) orders nothing.
    expect(document.activeElement).toBe(button);
    expect([button.hasAttribute("disabled"), button.getAttribute("aria-busy"), button.getAttribute("aria-disabled")]).toEqual([false, "true", "true"]);
    await act(async () => {
      button.click();
    });
    await settle();
    expect(buy).toHaveBeenCalledTimes(1);

    // Refused (new legal texts published meanwhile): said above it, and the same button pressable again, still focused.
    await act(async () => {
      refuse(new PublicApiError("LEGAL_VERSION_MOVED", 409, "moved", undefined, { latest: 2 }));
    });
    await settle();
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(EN.termsMoved);
    expect(document.activeElement).toBe(button);
    expect([button.getAttribute("aria-busy"), button.getAttribute("aria-disabled")]).toEqual([null, null]);
  });
});
