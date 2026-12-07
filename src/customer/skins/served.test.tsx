// @vitest-environment happy-dom
/**
 * A SERVED LOOK (plan 86 K2): a preview or throwaway server names one of the
 * built-in skins in the customer `surface-config.json` (`look`), and the guest
 * pages wear it for that load instead of the studio's chosen skin:
 *
 *   - each skin id is read from the config and worn (the page's `data-skin`);
 *   - an unknown id, a non-string or "" is ignored: the studio's choice stays;
 *   - nothing is stored: no setting written, nothing in local or session
 *     storage, and the next load (nothing served) wears the choice again;
 *   - a preview tab's unsaved skin still wins over it.
 */
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { makeDemo } from "../../demo/adminium.ts";
import { I18nProvider } from "../../i18n/index.tsx";
import { resolveServed } from "../CustomerApp.tsx";
import { showPreview, stopPreview } from "../preview.tsx";
import { Root } from "../Root.tsx";
import { at } from "../skin/testing.ts";
import { SKIN_IDS, type SkinId } from "./looks.ts";
import { servedLook, takeServedLook } from "./served.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BASE = "/apps/bookings/customer";

let root: ReactRoot | null = null;
let host: HTMLElement | null = null;
let demo: ReturnType<typeof makeDemo>;

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
  }
}

/** The customer config as a preview server serves it, with `look` as given, read as the page reads it. */
async function served(look: unknown) {
  at(`${BASE}/`);
  vi.stubGlobal("fetch", async (url: string) => {
    if (!String(url).startsWith(`${BASE}/surface-config.json`)) return new Response(null, { status: 404 });
    return Response.json({ publishableKey: "pk_test", baseUrl: "http://studio.test", look });
  });
  const read = await resolveServed(false);
  vi.unstubAllGlobals();
  if (read === null || read === "closed") throw new Error("no config read");
  return read;
}

/** A page load as `bootCustomer` does it: the config's look taken, then the pages drawn over the studio's choice. */
async function load(look: unknown, chosen: SkinId | null): Promise<void> {
  takeServedLook((await served(look)).look);
  const rows = demo.guest.rows();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <Root door={demo.guest} rows={{ ...rows, settings: { ...rows.settings, skin: chosen } }} base={BASE} frame={null} clockNow={() => demo.world.now} />
      </I18nProvider>,
    );
  });
  await settle();
}

async function unload(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  host?.remove();
  host = null;
}

const worn = () => document.documentElement.dataset["skin"];

beforeEach(() => {
  demo = makeDemo();
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(async () => {
  await unload();
  stopPreview();
  takeServedLook(undefined);
  localStorage.clear();
  sessionStorage.clear();
  delete document.documentElement.dataset["skin"];
});

describe("the served config's look", () => {
  for (const id of SKIN_IDS) {
    it(`wears ${id} when the config names it, over the studio's choice`, async () => {
      // The studio chose another skin, so wearing the served one shows.
      const chosen: SkinId = id === "arch" ? "soft" : "arch";
      expect((await served(id)).look).toBe(id);
      await load(id, chosen);
      expect(worn()).toBe(id);
    });
  }

  it("ignores an unknown id, a non-string and an empty string: the studio's choice stays", async () => {
    for (const look of ["glitter", "Soft", " arch", 3, "", null, true, { id: "soft" }, ["soft"]]) {
      expect((await served(look)).look, JSON.stringify(look)).toBeUndefined();
    }
    await load("glitter", "editorial");
    expect(servedLook()).toBeNull();
    expect(worn()).toBe("editorial");
  });

  it("stores nothing: no setting, no storage, and the next load wears the choice again", async () => {
    const before = demo.guest.rows().settings["skin"];
    await load("arch", "soft");
    expect(worn()).toBe("arch");
    // The studio's saved row is untouched: the look is read over it, never written to it.
    expect(demo.guest.rows().settings["skin"]).toBe(before);
    // Nothing the page kept for the tab or the browser names the served look.
    for (const store of [localStorage, sessionStorage]) {
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i)!;
        expect(`${key}=${store.getItem(key)}`).not.toMatch(/arch/i);
      }
    }
    // The next page load: a config with no look leaves nothing behind, and the choice is worn.
    await unload();
    await load(undefined, "soft");
    expect(servedLook()).toBeNull();
    expect(worn()).toBe("soft");
  });

  it("stands in for the saved choice only: a preview tab's unsaved skin still wins", async () => {
    await load("arch", "soft");
    expect(worn()).toBe("arch");
    await act(async () => showPreview({ skin: "editorial" }));
    await settle();
    expect(worn()).toBe("editorial");
    // A preview that carries no skin leaves the served look worn, not the saved choice.
    await act(async () => showPreview({ announcement_on: false }));
    await settle();
    expect(worn()).toBe("arch");
  });

  it("is worn under a skin package's layout, never instead of it: the config hands both through as they came", async () => {
    at(`${BASE}/`);
    vi.stubGlobal("fetch", async () => Response.json({ publishableKey: "pk_test", look: "soft", skin: { key: "k" } }));
    const read = await resolveServed(false);
    vi.unstubAllGlobals();
    expect(read).toMatchObject({ look: "soft", skin: { key: "k" } });
  });
});
