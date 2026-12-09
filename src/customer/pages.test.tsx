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
 *   - the config is asked for the pages in the site format (`?pages=2`), and
 *     its `pages` is taken only as two paths on this site (the list's may name
 *     that format, `?v=2`); the door reads the list and a page (`?v=2`) only
 *     from this site's own paths, and keeps only what reads as a page: the
 *     site format, or version 1 from a server that still sends it;
 *   - a version 1 page is still drawn; a page the kit refuses is the 404;
 *   - a Landing page wins an address the worn skin's own page also has.
 */
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { readShopPage } from "@adminiumjs/skin-kit";
import { afterEach, describe, expect, it, vi } from "vitest";

import { makeDemo } from "../demo/adminium.ts";
import { demoPage, demoPageList } from "../demo/pages.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { resolveServed } from "./CustomerApp.tsx";
import { LumenDoor, pagesOf, servedPage, type ServedPage, type ServedPageV1, type ServedSitePage, type StudioPages } from "./door.ts";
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

/** The demo's own pages, as a door serves them: "Our story" live (in the site format), anything else none. */
const served = (): StudioPages => ({ list: async () => demoPageList(), page: async (address) => demoPage(address) });

/** "Our story" as a server without sites (or an Adminium before 0.3.96) serves it: version 1. */
const STORY_V1: ServedPageV1 = {
  v: 1,
  title: "Our story",
  description: "How a stylist, a therapist and a Pilates teacher ended up under one roof on Alder Lane.",
  language: "en-US",
  blocks: [
    { id: "hero", kind: "hero", heading: "Our story", text: "Three people under one calm roof on Alder Lane." },
    { id: "start", kind: "heading", text: "It started with one chair" },
    { id: "start-text", kind: "text", text: "Elin rented a single chair in the Mission for six years." },
  ],
};

/** A door serving one page at "our-story", in whichever format. */
const servedOne = (page: ServedPage): StudioPages => ({
  list: async () => demoPageList(),
  page: async (address) => (address === "our-story" ? structuredClone(page) : null),
});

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
    // In the site format, its sections drawn as the site renderer's.
    expect(document.querySelector("main#lm-main .kit-page")?.getAttribute("data-format")).toBe("2");
    expect(document.querySelectorAll("main#lm-main .kit-page .site-section").length).toBeGreaterThan(0);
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

  it("draws a version 1 page as before, from a server that still sends one", async () => {
    await draw("/pages/our-story", servedOne(STORY_V1));
    expect(document.querySelector("main#lm-main .kit-page")?.getAttribute("data-format")).toBe("1");
    expect(document.querySelector("main#lm-main .kit-page h1")?.textContent).toBe("Our story");
    expect(document.querySelector("main#lm-main .kit-page")?.textContent).toContain("It started with one chair");
    expect(document.title).toBe("Our story");
  });

  it("is the page's own 404 for a page the kit refuses, in either format", async () => {
    const site = demoPage("our-story") as ServedSitePage;
    const withForm: ServedSitePage = { ...site, pages: [{ id: "page", title: "page.title", sections: [{ id: "f", kind: "section", children: [{ id: "f-1", kind: "form", addOn: "forms", form: "contact" }] }] }] };
    await draw("/pages/our-story", servedOne(withForm));
    expect(document.querySelector("main#lm-main h1")?.textContent).toBe(EN.nfTitle);
    expect(document.querySelector(".kit-page")).toBeNull();
    act(() => root?.unmount());
    root = null;
    document.body.innerHTML = "";
    await draw("/pages/our-story", servedOne({ ...STORY_V1, blocks: [{ id: "x", kind: "form" }] }));
    expect(document.querySelector("main#lm-main h1")?.textContent).toBe(EN.nfTitle);
    expect(document.querySelector(".kit-page")).toBeNull();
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
  it("takes the config's pages entry only as two paths on this site, the list's naming the site format or not", () => {
    expect(pagesOf({ base: `${BASE}/_pages/`, list: `${BASE}/_pages/index.json?v=2` })).toEqual({ base: `${BASE}/_pages/`, list: `${BASE}/_pages/index.json?v=2` });
    // A server without sites names the list as it always did.
    expect(pagesOf({ base: `${BASE}/_pages/`, list: `${BASE}/_pages/index.json` })).toEqual({ base: `${BASE}/_pages/`, list: `${BASE}/_pages/index.json` });
    for (const bad of [null, "x", { base: "//evil.example/_pages/", list: "/x" }, { base: "https://evil.example/", list: "/x" }, { base: "/_pages", list: "/x" }, { base: "/_pages/", list: "//x" }, { base: "/_pages/", list: "/x?v=3" }, { base: "/_pages/?v=2", list: "/x" }]) expect(pagesOf(bad), JSON.stringify(bad)).toBeNull();
  });

  it("asks the config for the pages in the site format, and a frame asks only for itself", async () => {
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      asked.push(String(url));
      return Response.json({ publishableKey: "pk_test", baseUrl: "http://studio.test", pages: { base: `${BASE}/_pages/`, list: `${BASE}/_pages/index.json?v=2` } });
    });
    try {
      at(`${BASE}/`);
      const read = await resolveServed(false);
      expect(read !== null && read !== "closed" ? read.pages : null).toEqual({ base: `${BASE}/_pages/`, list: `${BASE}/_pages/index.json?v=2` });
      const framed = await resolveServed(true);
      expect(framed !== null && framed !== "closed" ? framed.pages : "none").toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
    expect(asked).toEqual([`${BASE}/surface-config.json?pages=2`, `${BASE}/surface-config.json?frame=1`]);
  });

  it("lists the live pages and reads one (`?v=2`), each from this site with its own cookies only, in either format", async () => {
    const asked: [string, RequestInit | undefined][] = [];
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      asked.push([String(input), init]);
      const url = String(input);
      if (url.endsWith("index.json?v=2")) return new Response(JSON.stringify({ pages: [{ address: "our-story", title: "Our story", language: "en-US" }, { address: "Bad Address", title: "x" }, { address: "no-title", title: " " }] }));
      if (url.endsWith("/our-story?v=2")) return new Response(JSON.stringify(demoPage("our-story")));
      if (url.endsWith("/as-before?v=2")) return new Response(JSON.stringify(STORY_V1));
      if (url.endsWith("/old-shape?v=2")) return new Response(JSON.stringify({ address: "old-shape", title: "Old", description: "x", blocks: [] }));
      return new Response(JSON.stringify({ error: { code: "PUBLIC_REF_NOT_FOUND" } }), { status: 404 });
    }) as typeof fetch;
    const door = new LumenDoor({ baseUrl: "https://studio.example", publishableKey: "adm_pub_x", pages: { base: `${BASE}/_pages/`, list: `${BASE}/_pages/index.json?v=2` } }, { fetch: fetchImpl });
    const pages = door.pages()!;
    expect(await pages.list()).toEqual([{ address: "our-story", title: "Our story", language: "en-US" }]);
    const page = await pages.page("our-story");
    expect(page).toEqual(demoPage("our-story"));
    expect(await pages.page("as-before")).toEqual(STORY_V1);
    expect(await pages.page("old-shape")).toBeNull();
    expect(await pages.page("a-draft")).toBeNull();
    expect(asked.map(([url]) => url)).toEqual([
      `${BASE}/_pages/index.json?v=2`,
      `${BASE}/_pages/our-story?v=2`,
      `${BASE}/_pages/as-before?v=2`,
      `${BASE}/_pages/old-shape?v=2`,
      `${BASE}/_pages/a-draft?v=2`,
    ]);
    const before = asked.length;
    expect(await pages.page("../config")).toBeNull();
    expect(asked.length).toBe(before);
    for (const [, init] of asked) expect(init).toMatchObject({ credentials: "same-origin", cache: "no-store" });
    // An install Adminium serves no pages to has none to read.
    expect(new LumenDoor({ baseUrl: "https://studio.example", publishableKey: "adm_pub_x" }, { fetch: fetchImpl }).pages()).toBeNull();
  });

  it("takes a served page as a one-page site document or the kit's version 1 document, and nothing else", () => {
    const site = demoPage("our-story")!;
    expect(servedPage(site)).toBe(site);
    expect(servedPage(STORY_V1)).toBe(STORY_V1);
    const doc = site as unknown as Record<string, unknown>;
    for (const bad of [{ ...doc, v: 3 }, { ...doc, pages: [] }, { ...doc, pages: [{}, {}] }, { ...doc, words: [] }, { ...doc, words: null }, { ...doc, defaultLanguage: 1 }, { ...doc, languages: "en-US" }]) expect(servedPage(bad), JSON.stringify(bad)).toBeNull();
    // Only the kit's document shapes are taken; the kit checks the rest again before drawing.
    for (const bad of [null, [], { v: 2, title: "x", description: "", blocks: [] }, { v: 1, title: "x", blocks: [] }, { v: 1, title: "x", description: "", blocks: {} }, { v: 1, title: "x", description: "", blocks: [], language: 3 }]) expect(servedPage(bad), JSON.stringify(bad)).toBeNull();
  });

  it("has a demo page the kit reads as a served site-format page, and a version 1 twin it still reads", () => {
    expect(readShopPage(demoPage("our-story"), { kind: "served" })).toMatchObject({ ok: true, format: 2 });
    expect(readShopPage(STORY_V1, { kind: "served" })).toMatchObject({ ok: true, format: 1 });
  });
});
