// @vitest-environment happy-dom
/**
 * WHAT THE "HOW WAS IT?" PAGE TELLS THE GUEST (Adminium 0.4.0-rc.5), from the studio's settings as it is shown,
 * and what its thanks say, from Adminium's answer:
 *
 *   - "publish at once" (with or without the filter): it goes on the site now, as the name shown; the thanks say it
 *     is on the site now when Adminium published it;
 *   - "check each one first": every review is read first; the thanks say it is checked before it goes up;
 *   - the site showing no reviews: only the team reads it, and the name it is sent as is said apart;
 *   - every page ends with how to have it taken down: the studio's address.
 */
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { makeDemo } from "../demo/adminium.ts";
import { reviewAsks } from "../demo/world.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { Root } from "./Root.tsx";
import { at } from "./skin/testing.ts";
import en from "../../translations/customer/en-US.json" with { type: "json" };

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

/** The review mail's own page for a visit that may be reviewed, over a demo studio with these settings. */
async function draw(settings: Record<string, unknown>) {
  const demo = makeDemo();
  Object.assign(demo.world.settings(), settings);
  const visit = demo.world.all("bookings").find((b) => reviewAsks(b) && b["reviewed_at"] === null && Date.parse(String(b["link_expires"])) > demo.world.now && String(b["name"] ?? "").includes(" "))!;
  at(`${BASE}/review#${demo.guest.reviewToken(visit.id)}`);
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
  const parts = String(visit["name"]).split(" ");
  return { demo, host, visit, shown: `${parts[0]!} ${parts[parts.length - 1]![0]!}.`, email: String(demo.world.settings()["email"] ?? "") };
}

async function send(host: HTMLElement): Promise<void> {
  await act(async () => host.querySelector<HTMLButtonElement>('[data-star="5"]')!.click());
  await act(async () => host.querySelector("form")!.requestSubmit());
  await settle();
}

const fill = (words: string, values: Record<string, string>) => words.replace(/\{(\w+)\}/g, (_w, name: string) => values[name] ?? "");

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

describe("the review page's promise and its thanks", () => {
  it("publish at once: it goes up now, as the name shown, and the thanks say it is on the site", async () => {
    const { demo, host, visit, shown, email } = await draw({ reviews_public: true, reviews_publish: "hold" });
    expect(host.textContent).toContain(fill(en.promiseNow, { name: shown }));
    expect(host.textContent).toContain(fill(en.takeDown, { email }));
    expect(host.textContent).not.toContain(en.shownAs);
    await send(host);
    expect(host.textContent).toContain(en.thanksTitle);
    expect(host.textContent).toContain(en.thanksPublished);
    expect(demo.world.all("reviews").find((r) => r["subject_key"] === String(visit.id))?.["state"]).toBe("published");
  });

  it("check each one first: every review is read first, and the thanks say it is checked before it goes up", async () => {
    const { demo, host, visit, shown } = await draw({ reviews_public: true, reviews_publish: "check" });
    expect(host.textContent).toContain(fill(en.promiseChecked, { name: shown }));
    await send(host);
    expect(host.textContent).toContain(en.thanksWaiting);
    expect(demo.world.all("reviews").find((r) => r["subject_key"] === String(visit.id))?.["state"]).toBe("waiting");
  });

  it("the site showing no reviews: only the team reads it, and the name it is sent as is said apart", async () => {
    const { host, shown } = await draw({ reviews_public: false, reviews_publish: "open" });
    expect(host.textContent).toContain(en.promisePrivate);
    expect(host.textContent).toContain(`${en.shownAs} ${shown}`);
    await send(host);
    expect(host.textContent).toContain(en.promisePrivate);
    expect(host.textContent).not.toContain(en.thanksPublished);
  });
});
