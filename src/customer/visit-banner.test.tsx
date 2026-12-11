// @vitest-environment happy-dom
/**
 * THE VISIT BANNER (the skin kit's, Adminium 0.3.98):
 *
 *   - mounted once in the page's layout, outside every slot, and "Visit counting" in the legal band beside the legal
 *     links, both on the door's public client, asked once, in the page's language;
 *   - nothing at all where the server says nothing is counted here, where the read fails, or in the demo (no client);
 *   - in a frame, "Visit counting" sits with the legal links in the frame's own small foot.
 */
import { visitBannerWords } from "@adminiumjs/legal-kit";
import type { FrameLink } from "@adminiumjs/public-client/frame";
import type { VisitChoiceClient, VisitChoiceHere, VisitChoiceRead } from "@adminiumjs/skin-kit/visits";
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { makeDemo } from "../demo/adminium.ts";
import { I18nProvider } from "../i18n/index.tsx";
import type { CustomerDoor } from "./door.ts";
import { Root } from "./Root.tsx";
import { at } from "./skin/testing.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BASE = "/apps/bookings/customer";
const WORDS = visitBannerWords("en-US");
let root: ReactRoot | null = null;

async function settle(): Promise<void> {
  for (let i = 0; i < 8; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

/** A server that asks this visitor about measuring and linking, and shows "Visit counting". */
const asking = (over: Partial<VisitChoiceHere> = {}): VisitChoiceHere => ({
  state: "ok",
  ask: ["measure"],
  groups: ["measure"],
  said: {},
  optOut: false,
  footer: true,
  notice: false,
  held: false,
  since: {},
  words: WORDS,
  privacyNotice: "https://lumen.example/privacy",
  ...over,
});

/** A public client whose server holds `read`: what it was asked, by language. */
function fakeClient(read: VisitChoiceRead): VisitChoiceClient & { asked: string[] } {
  const fake = {
    asked: [] as string[],
    visitChoice: async (options?: { language?: string }) => {
      fake.asked.push(options?.language ?? "");
      return read;
    },
    answerVisitChoice: async () => read,
    dontMeasureMyVisits: async () => read,
    deleteMyHistory: async () => true,
  };
  return fake;
}

async function draw(path: string, client: VisitChoiceClient | null, frame: FrameLink | null = null): Promise<void> {
  at(`${BASE}${path}`);
  const demo = makeDemo();
  const door = (client === null ? demo.guest : Object.assign(demo.guest, { client })) as CustomerDoor;
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <Root door={door} rows={demo.guest.rows()} base={BASE} frame={frame} clockNow={() => demo.world.now} />
      </I18nProvider>,
    );
  });
  await settle();
}

const bands = () => document.querySelectorAll('[data-kit-visits="band"]');
const drawnAtAll = () => document.querySelector("[data-kit-visits]");

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

describe("the visit banner", () => {
  it("is drawn once where the server asks, in the page's language, outside every slot, with \"Visit counting\" in the legal band", async () => {
    const client = fakeClient(asking());
    await draw("/", client);
    expect(bands().length).toBe(1);
    const band = bands()[0]!;
    expect(band.querySelector("h2")?.textContent).toBe(WORDS.title);
    expect([...band.querySelectorAll("button")].map((b) => b.textContent)).toEqual([WORDS.acceptAll, WORDS.rejectAll, WORDS.choose]);
    // Outside every slot, the header, the footer and the legal band: a child of the page's root.
    expect(band.closest("[data-slot], header, footer, [data-legal-band], main")).toBeNull();
    expect(band.closest(".lm-root")).not.toBeNull();
    // "Visit counting" in the legal band, beside the legal links, and not drawn again under the page.
    const link = document.querySelector("[data-legal-band] [data-kit-visits-link]");
    expect(link?.textContent).toBe(WORDS.footerLink);
    expect(link?.closest('[data-kit-visits="foot"]')?.classList.contains("lm-band-link")).toBe(true);
    expect(document.querySelectorAll("[data-kit-visits-link]").length).toBe(1);
    // Banner and link read one choice, in the page's language.
    expect(client.asked).toEqual(["en-US"]);
  });

  it("is drawn on every screen, the legal pages too", async () => {
    await draw("/privacy", fakeClient(asking()));
    expect(bands().length).toBe(1);
    expect(document.querySelector("[data-legal-band] [data-kit-visits-link]")).not.toBeNull();
  });

  it("draws nothing at all where the server counts nothing here, where the read fails, or where nothing is to be said", async () => {
    for (const read of [{ state: "not-counted", reason: "no-door" } as const, { state: "not-counted", reason: "not-served" } as const, { state: "failed" } as const, asking({ ask: [], footer: false, held: false, notice: false })]) {
      const client = fakeClient(read);
      await draw("/", client);
      expect(client.asked, JSON.stringify(read)).toEqual(["en-US"]);
      expect(drawnAtAll(), JSON.stringify(read)).toBeNull();
      act(() => root?.unmount());
      document.body.innerHTML = "";
    }
  });

  it("draws nothing in the demo, which has no public client", async () => {
    await draw("/", null);
    expect(drawnAtAll()).toBeNull();
    expect(document.querySelector("[data-legal-band]")).not.toBeNull();
  });

  it("puts \"Visit counting\" in a frame's own small foot, with the legal links", async () => {
    const frame = { mode: "inline", linkProps: (to: string) => ({ href: to }), size: () => undefined, openSheet: () => undefined, closeSheet: () => undefined } as unknown as FrameLink;
    await draw("/", fakeClient(asking({ ask: [] })), frame);
    expect(bands().length).toBe(0);
    expect(document.querySelector(".lm-frame-foot [data-legal-band] [data-kit-visits-link]")?.textContent).toBe(WORDS.footerLink);
  });
});
