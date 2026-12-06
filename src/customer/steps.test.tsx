// @vitest-environment happy-dom
/**
 * "HOW YOUR CONTRACT IS MADE" (legal-kit's `contractSteps`, owner ruling 2026-12-04), drawn over the demo's studio:
 * folded to its title above the total of a press that makes a duty to pay (a gift card here; a booking, a held time
 * paid, an offered time taken and a press again after a failed payment the same way), in the kit's words with the
 * press named by the button's own; open on the terms page after the terms, its title a heading of its own. Product
 * research, not legal advice.
 */
import { contractSteps, type Locale } from "@adminiumjs/legal-kit";
import { contractButtonProblems } from "@adminiumjs/skin-kit/testing";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { makeDemo } from "../demo/adminium.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { LOCALE_TAGS } from "../i18n/locales.ts";
import { stepsOf } from "./legal.tsx";
import { Root } from "./Root.tsx";
import { at, likeABrowser } from "./skin/testing.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReactRoot | null = null;
let host: HTMLElement;

async function draw(path: string): Promise<void> {
  at(path);
  const demo = makeDemo();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <Root door={demo.guest} rows={demo.guest.rows()} base="/apps/bookings/customer" frame={null} clockNow={() => demo.world.now} />
      </I18nProvider>,
    );
  });
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
  }
}

beforeAll(() => {
  likeABrowser();
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
});

describe("how your contract is made", () => {
  it("says what the studio stands behind, and leaves out nothing the kit asks", () => {
    for (const kind of ["book", "buy"] as const) {
      const steps = stepsOf(kind, "en-US");
      expect(steps).toEqual(contractSteps(kind, "en-US", { stored: true, email: true, languages: LOCALE_TAGS as Locale[], codes: [] }));
      expect(steps.missing).toEqual([]);
    }
    expect(stepsOf("book", "en-US").markdown).toContain("Press “Book and pay”.");
    expect(stepsOf("buy", "de-DE").markdown).toContain("„Zahlungspflichtig bestellen“");
  });

  it("is folded to its title above a gift card's total, the locked button below it", async () => {
    await draw("/apps/bookings/customer/gift-cards");
    const fold = document.querySelector<HTMLDetailsElement>('details[data-legal="contract-steps"]')!;
    expect(fold.open).toBe(false);
    expect(fold.querySelector("summary")?.textContent).toBe("How your contract is made");
    expect(fold.textContent).toContain("Press “Buy and pay”.");
    const total = document.querySelector(".lm-total")!;
    expect(fold.compareDocumentPosition(total) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(contractButtonProblems(document)).toEqual([]);
  });

  it("opens after the terms on the terms page, its title a heading", async () => {
    await draw("/apps/bookings/customer/terms");
    const block = document.querySelector('section[data-legal="contract-steps"]')!;
    expect(block.querySelector("h2")?.textContent).toBe("How your contract is made");
    expect(block.textContent).toContain("We keep the text of your contract after it is made.");
    expect(block.textContent).toContain("Press “Book and pay”.");
    expect(block.querySelectorAll("ol li").length).toBe(stepsOf("book", "en-US").steps.length);
  });

  it("keeps a legal text's numbers and bullets: the sheet gives its lists their markers back after the page's reset", () => {
    const css = readFileSync(join(process.cwd(), "src", "customer", "customer.css"), "utf8");
    expect(css).toMatch(/\.lm-owner-text ol \{\s*list-style: decimal;/);
    expect(css).toMatch(/\.lm-owner-text ul \{\s*list-style: disc;/);
  });
});
