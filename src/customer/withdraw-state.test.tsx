// @vitest-environment happy-dom
/**
 * "CANCEL A CONTRACT" WHEN IT CAN'T BE SENT FROM THE PAGE (§ 356a BGB keeps the button there for the whole period).
 * A slow or failed read of the studio is never "no online cancellation here": it says the studio can't be reached,
 * offers "Try again" and the e-mail way, and a second read that works draws the form. Only an install with no door
 * for it says the page can't take one, and that note also gives the e-mail way. Drawn over the demo studio.
 */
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

async function draw(demo: ReturnType<typeof makeDemo>): Promise<void> {
  at(`${BASE}/withdraw`);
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

/** The English line with its `{email}` left out, split where the address goes. */
const parts = (key: "law.wdUnreachable" | "law.wdUnavailable") => EN[key].split("{email}");

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("Cancel a contract, not sendable from the page", () => {
  it("says the studio can't be reached, never 'not open here', and Try again draws the form once a read works", async () => {
    const demo = makeDemo();
    const state = vi.spyOn(demo.guest, "withdrawState").mockResolvedValueOnce("unreachable").mockResolvedValue("open");
    await draw(demo);

    const note = document.querySelector('p[role="alert"].lm-note.warn');
    expect(note).not.toBeNull();
    for (const part of parts("law.wdUnreachable")) expect(note!.textContent).toContain(part.trim());
    expect(document.body.textContent).not.toContain(parts("law.wdUnavailable")[0]!.trim());
    expect(document.getElementById("lm-wd-name")).toBeNull();

    const retry = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes(EN["law.wdRetry"]));
    expect(retry).toBeDefined();
    await act(async () => {
      retry!.click();
    });
    await settle();

    expect(state).toHaveBeenCalledTimes(2);
    expect(document.getElementById("lm-wd-name")).not.toBeNull();
    expect(document.querySelector('p[role="alert"].lm-note.warn')).toBeNull();
  });

  it("on an install with no door for it, says the page can't take one and gives the e-mail way, with nothing to retry", async () => {
    const demo = makeDemo();
    vi.spyOn(demo.guest, "withdrawState").mockResolvedValue("none");
    await draw(demo);

    const note = document.querySelector("p.lm-note.info");
    expect(note).not.toBeNull();
    for (const part of parts("law.wdUnavailable")) expect(note!.textContent).toContain(part.trim());
    expect([...document.querySelectorAll("button")].some((b) => b.textContent?.includes(EN["law.wdRetry"]))).toBe(false);
    expect(document.getElementById("lm-wd-name")).toBeNull();
  });

  it("draws the form straight away when the page can send it", async () => {
    const demo = makeDemo();
    await draw(demo);
    expect(document.getElementById("lm-wd-name")).not.toBeNull();
    expect(document.querySelector(".lm-note.warn, .lm-note.info")).toBeNull();
  });
});
