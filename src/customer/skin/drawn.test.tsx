// @vitest-environment happy-dom
/**
 * THE GUEST PAGES DRAWN WITH A SKIN ON, held by the kit's own checks
 * (`@adminiumjs/skin-kit/testing`) over the demo's studio:
 *
 *   - on the home page (a free screen) the skin draws its own slots, the
 *     reused review card for each of the three reviews among them;
 *   - on a rules screen (booking) no slot of the home page draws, the main
 *     content carries the kit's mark and no slot inside it, every contract
 *     button sits outside every slot, and no kit token is set in a `style`;
 *   - with the skin dropped, Studio draws every slot again;
 *   - in an embedded frame no slot draws at all, the skin worn or not.
 *
 * Whether a skin's header keeps the page's hosts readable is measured in a
 * real browser (the contract's Chromium run): happy-dom lays nothing out, so
 * the kit draws Studio's header here, as it must for a host it can't see.
 */
import type { FrameLink } from "@adminiumjs/public-client/frame";
import { contractButtonProblems, inlineTokenProblems, rulesScreenProblems } from "@adminiumjs/skin-kit/testing";
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { makeDemo } from "../../demo/adminium.ts";
import { I18nProvider } from "../../i18n/index.tsx";
import { Root } from "../Root.tsx";
import { partOf } from "./hosts.tsx";
import { SKIN } from "./kit.tsx";
import { at, likeABrowser, SMALL_BASE, smallEntry, smallSkin } from "./testing.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;


let root: ReactRoot | null = null;
let host: HTMLElement;

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
  }
}

/** The guest pages at `path` over a fresh demo studio, in a frame when given one. */
async function draw(path: string, frame: FrameLink | null = null): Promise<void> {
  at(path);
  const demo = makeDemo();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <Root door={demo.guest} rows={demo.guest.rows()} base="/apps/bookings/customer" frame={frame} clockNow={() => demo.world.now} />
      </I18nProvider>,
    );
  });
  await settle();
}

const slots = () => [...document.querySelectorAll("[data-kit-slot]")].map((el) => el.getAttribute("data-kit-slot"));

beforeAll(async () => {
  at("/apps/bookings/customer/");
  likeABrowser();
  const served = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => (String(input) === `${SMALL_BASE}skin.json` ? new Response(JSON.stringify(smallSkin())) : new Response("", { status: 404 }))) as typeof fetch;
  try {
    // The page's own start-up, as the hosted start runs it with the config's entry.
    await SKIN.boot(smallEntry());
  } finally {
    globalThis.fetch = served;
  }
  expect(SKIN.getState().skin?.config.key).toBe("local-small-skin");
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
});

/** An inline frame on a listed website, as `startFrame` hands it: its own screens shown, every other opened outside. */
const inlineFrame = (): FrameLink => ({
  mode: "inline",
  parentOrigin: () => "https://studio-site.test",
  allows: (screen) => ["home", "book", "reviews"].includes(screen),
  outside: (path) => `${ORIGIN_PAGE}${path}`,
  linkProps: (path) => ({ href: `${ORIGIN_PAGE}${path}`, target: "_blank", rel: "noopener" }),
  go: () => false,
  postHeight: () => undefined,
  size: () => undefined,
  openSheet: () => undefined,
  closeSheet: () => undefined,
  scrollIntoView: () => undefined,
  done: () => undefined,
  stop: () => undefined,
});
const ORIGIN_PAGE = "http://studio.test/apps/bookings/customer";

/** What no skin may reach on the page as drawn, by the kit's own checks. */
const unreached = () => [...rulesScreenProblems(document), ...contractButtonProblems(document), ...inlineTokenProblems(document)];

describe("the guest pages with a skin on", () => {
  it("draws the skin's own slots on the home page, its review card for each of the three reviews", async () => {
    await draw("/apps/bookings/customer/");
    expect(document.documentElement.getAttribute("data-kit-skin")).toBe("local-small-skin");
    expect(slots().filter((s) => s !== "review.card")).toContain("home.hero");
    expect(slots().filter((s) => s === "review.card")).toHaveLength(3);
    // The hero's words are the studio's, the emphasis its last word; its link is the page's own, under its mount.
    const hero = document.querySelector('[data-kit-slot="home.hero"]')!;
    expect(hero.querySelector("h1")?.textContent).toBe("Lumen Studio");
    expect(hero.querySelector("a")?.getAttribute("href")).toBe("/apps/bookings/customer/book");
    // The nav's parts still find their sections: Studio's own, or the skin's frame where it draws the slot.
    expect(partOf("services")?.id).toBe("lm-services");
    expect(partOf("team")?.getAttribute("data-kit-slot")).toBe("home.team");
    expect(partOf("nowhere")).toBeNull();
    // The home page is free: no rules mark, and nothing a skin may not reach.
    expect(document.querySelector("[data-kit-rules-main]")).toBeNull();
    expect(unreached()).toEqual([]);
    // The legal band is the page's own, outside every slot, after the footer's.
    const band = document.querySelector("[data-kit-band]")!;
    expect(band.closest("[data-slot], [data-kit-slot]")).toBeNull();
    expect(document.querySelector('[data-slot="footer"]')!.compareDocumentPosition(band) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("keeps a rules screen the page's own: no home slot, the kit's mark on its main content, the contract button outside every slot", async () => {
    await draw("/apps/bookings/customer/gift-cards");
    expect(slots().filter((s) => s !== "header" && s !== "footer")).toEqual([]);
    const marked = document.querySelector("[data-kit-rules-main]");
    expect(marked?.querySelector("main#lm-main")).not.toBeNull();
    expect(document.querySelectorAll(".kit-contract").length).toBeGreaterThan(0);
    expect(unreached()).toEqual([]);
    // The booking steps and a legal page are rules screens too.
    for (const path of ["book", "legal-notice", "withdraw"]) {
      act(() => root?.unmount());
      host.remove();
      await draw(`/apps/bookings/customer/${path}`);
      expect(document.querySelector("[data-kit-rules-main] main#lm-main"), path).not.toBeNull();
      expect(slots().filter((s) => s !== "header" && s !== "footer"), path).toEqual([]);
      expect(unreached(), path).toEqual([]);
    }
  });

  it("draws the reviews and help as free screens, the reviews page's cards the skin's", async () => {
    await draw("/apps/bookings/customer/reviews");
    expect(document.querySelector("[data-kit-rules-main]")).toBeNull();
    expect(slots().filter((s) => s === "review.card").length).toBeGreaterThan(0);
    expect(unreached()).toEqual([]);
  });

  it("draws no slot in an embedded frame, the skin worn or not", async () => {
    await draw("/apps/bookings/customer/", inlineFrame());
    expect(document.querySelector(".lm-root")?.getAttribute("data-embed")).toBe("inline");
    expect(document.querySelectorAll("[data-slot], [data-kit-slot]")).toHaveLength(0);
    // Studio's home structure, straight, in the tokens only, and the frame's own foot with the legal links.
    expect(document.querySelector(".lm-frame-foot [data-legal-band]")).not.toBeNull();
    expect(unreached()).toEqual([]);
  });

  it("draws Studio in every slot again once the skin is dropped", async () => {
    SKIN.drop();
    await draw("/apps/bookings/customer/");
    expect(document.documentElement.hasAttribute("data-kit-skin")).toBe(false);
    expect(slots()).toEqual([]);
    expect([...document.querySelectorAll("[data-slot]")].map((el) => el.getAttribute("data-slot"))).toEqual(expect.arrayContaining(["header", "footer", "home.hero", "home.services", "home.team", "home.visit", "home.reviews"]));
    expect(unreached()).toEqual([]);
  });
});
