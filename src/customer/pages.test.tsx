// @vitest-environment happy-dom
/**
 * THE STUDIO'S PAGES AT `/pages/<address>` (kit 1.1), drawn over the demo's
 * studio with a door that serves Landing pages as Adminium does (`_pages/`):
 *
 *   - a live page draws inside the page's header and footer, by the kit's page
 *     renderer, its title in the tab; the nav and the footer name it, the nav
 *     saying it is the page showing;
 *   - a draft (any page that isn't live) is the page's own 404, and so is any
 *     page where Adminium serves none (no Landing pages add-on);
 *   - the door reads the list and a page only from this site's own paths, and
 *     keeps only what reads as a page;
 *   - a Landing page wins an address the worn skin's own page also has.
 */
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { makeDemo } from "../demo/adminium.ts";
import { demoPage, demoPageList } from "../demo/pages.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { LumenDoor, pagesOf, servedPage, type StudioPages } from "./door.ts";
import { Root } from "./Root.tsx";
import { at } from "./skin/testing.ts";
import { ownerPages } from "./skin/pages.ts";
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

/** The demo's own pages, as a door serves them: "Our story" live, anything else none. */
const served = (): StudioPages => ({ list: async () => demoPageList(), page: async (address) => demoPage(address) });

/** The guest pages at `path` over a fresh demo studio, its door serving `pages` (none: no Landing pages add-on). */
async function draw(path: string, pages: StudioPages | null): Promise<void> {
  at(`${BASE}${path}`);
  const demo = makeDemo();
  demo.guest.pages = () => pages;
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

const navLinks = () => [...document.querySelectorAll("nav.lm-nav a")].map((a) => [a.textContent, a.getAttribute("aria-current")]);
const footerLinks = () => [...document.querySelectorAll("footer nav a")].map((a) => [a.textContent, a.getAttribute("href")]);

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

describe("the studio's pages inside the guest pages", () => {
  it("draws a live page at /pages/<address> inside the header and footer, named in the nav and the footer", async () => {
    await draw("/pages/our-story", served());
    expect(document.querySelector("main#lm-main .kit-page h1")?.textContent).toBe("Our story");
    expect(document.querySelector("main#lm-main .kit-page")?.textContent).toContain("It started with one chair");
    expect(document.querySelectorAll("main#lm-main")).toHaveLength(1);
    expect(document.querySelector("[data-slot='header']")).not.toBeNull();
    expect(document.querySelector("[data-kit-band]")).not.toBeNull();
    expect(document.title).toBe("Our story");
    // The nav names it after its own places, and says it is the page showing; the footer names it first.
    expect(navLinks().at(-1)).toEqual(["Our story", "page"]);
    expect(footerLinks()[0]).toEqual(["Our story", `${BASE}/pages/our-story`]);
    // Nothing of the page is a script, a handler or a style.
    expect(document.querySelectorAll(".kit-page script, .kit-page [onclick], .kit-page [style]")).toHaveLength(0);
  });

  it("answers a draft, or any page that isn't live, with the page's own 404", async () => {
    await draw("/pages/visiting", served());
    expect(document.querySelector("main#lm-main h1")?.textContent).toBe(EN.nfTitle);
    expect(document.querySelector(".kit-page")).toBeNull();
    // The live page is still named, and not as the page showing.
    expect(navLinks().at(-1)).toEqual(["Our story", null]);
  });

  it("is the 404 where Adminium serves no pages to the install, and names none", async () => {
    await draw("/pages/our-story", null);
    expect(document.querySelector("main#lm-main h1")?.textContent).toBe(EN.nfTitle);
    expect(navLinks().map(([text]) => text)).not.toContain("Our story");
    expect(footerLinks().map(([text]) => text)).not.toContain("Our story");
  });

  it("names the studio's Landing pages first, then the skin's own at any other address", () => {
    const landing = [
      { address: "our-story", title: "Our story", language: "en-US" },
      { address: "prices", title: "Prices", language: "en-US" },
    ];
    expect(ownerPages(landing, [{ address: "prices", title: "Skin prices" }, { address: "gallery", title: "Gallery" }])).toEqual([
      { address: "our-story", title: "Our story" },
      { address: "prices", title: "Prices" },
      { address: "gallery", title: "Gallery" },
    ]);
  });
});

describe("the door's read of the studio's pages", () => {
  it("takes the config's pages entry only as two paths on this site", () => {
    expect(pagesOf({ base: `${BASE}/_pages/`, list: `${BASE}/_pages/index.json` })).toEqual({ base: `${BASE}/_pages/`, list: `${BASE}/_pages/index.json` });
    for (const bad of [null, "x", { base: "//evil.example/_pages/", list: "/x" }, { base: "https://evil.example/", list: "/x" }, { base: "/_pages", list: "/x" }, { base: "/_pages/", list: "//x" }]) expect(pagesOf(bad), JSON.stringify(bad)).toBeNull();
  });

  it("lists the live pages and reads one, each from this site with its own cookies only, and keeps only what reads as a page", async () => {
    const asked: [string, RequestInit | undefined][] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      asked.push([String(input), init]);
      const url = String(input);
      if (url.endsWith("index.json")) return new Response(JSON.stringify({ pages: [{ address: "our-story", title: "Our story", language: "en-US" }, { address: "Bad Address", title: "x" }, { address: "no-title", title: " " }] }));
      if (url.endsWith("/our-story")) return new Response(JSON.stringify(demoPage("our-story")));
      return new Response(JSON.stringify({ error: { code: "PUBLIC_REF_NOT_FOUND" } }), { status: 404 });
    }) as typeof fetch;
    const door = new LumenDoor({ baseUrl: "https://studio.example", publishableKey: "adm_pub_x", pages: { base: `${BASE}/_pages/`, list: `${BASE}/_pages/index.json` } }, { fetch: fetchImpl });
    const pages = door.pages()!;
    expect(await pages.list()).toEqual([{ address: "our-story", title: "Our story", language: "en-US" }]);
    const page = await pages.page("our-story");
    expect(page).toEqual(demoPage("our-story"));
    expect(await pages.page("a-draft")).toBeNull();
    const before = asked.length;
    expect(await pages.page("../config")).toBeNull();
    expect(asked.length).toBe(before);
    for (const [, init] of asked) expect(init).toMatchObject({ credentials: "same-origin", cache: "no-store" });
    // An install Adminium serves no pages to has none to read.
    expect(new LumenDoor({ baseUrl: "https://studio.example", publishableKey: "adm_pub_x" }, { fetch: fetchImpl }).pages()).toBeNull();
    // Only the kit's document shape is taken; the kit checks its blocks again before drawing.
    for (const bad of [null, [], { v: 2, title: "x", description: "", blocks: [] }, { v: 1, title: "x", blocks: [] }, { v: 1, title: "x", description: "", blocks: {} }, { v: 1, title: "x", description: "", blocks: [], language: 3 }]) expect(servedPage(bad), JSON.stringify(bad)).toBeNull();
  });
});
