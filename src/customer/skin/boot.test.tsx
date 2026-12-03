// @vitest-environment happy-dom
/**
 * THE SKIN START-UP, AS THE GUEST PAGES RUN IT (the kit's `createSkinBoot` with
 * Bookings' hosts, icons, links and free screens):
 *
 *   - no skin in the config, or `?skin=off`: nothing is fetched, Studio draws;
 *   - a skin that fits the contract is loaded and put on the page, and taken
 *     off again at once;
 *   - a skin that breaks the contract, an entry that isn't one, a file that
 *     can't be read, a skin past the budget: Studio, and the reason said;
 *   - a tab shown again asks the config again: a skin taken away drops at
 *     once, a new one waits for the next screen;
 *   - every screen but home, the reviews and help is a rules screen, and one
 *     nobody names is too;
 *   - the start-up is wired where it must be, and nowhere else: the hosted
 *     start boots the config's skin before the first paint and never in a
 *     frame; the demo never boots one; the config is read for it.
 *
 * The CSS filter needs a real browser's parser: the contract's Chromium run
 * (`src/contract/skins.contract.test.ts`) draws a whole package.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { checkSkin } from "@adminiumjs/skin-kit/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SCREENS } from "../route.ts";
import { CONTRACT, isRulesScreen, makeSkinBoot } from "./kit.tsx";
import { at, SMALL_BASE, smallEntry, smallSkin, standInForLayers } from "./testing.ts";

standInForLayers();

const BASE = SMALL_BASE;
const entryOf = smallEntry;

/** A fetch that serves the package's files under its base, and counts what it was asked. */
function serve(files: Record<string, string>): typeof fetch & { asked: string[] } {
  const asked: string[] = [];
  const impl = (async (input: RequestInfo | URL) => {
    const url = String(input);
    asked.push(url);
    const path = url.startsWith(BASE) ? url.slice(BASE.length) : null;
    const body = path === null ? undefined : files[path];
    return body === undefined ? new Response("", { status: 404 }) : new Response(body, { status: 200 });
  }) as typeof fetch & { asked: string[] };
  impl.asked = asked;
  return impl;
}

let said: string[] = [];
const log = (message: string) => said.push(message);


beforeEach(() => {
  said = [];
  at("/apps/bookings/customer/");
});
afterEach(() => {
  document.documentElement.removeAttribute("data-kit-skin");
  vi.useRealTimers();
});

describe("the skin start-up", () => {
  it("fetches nothing and draws Studio when the config hands no skin", async () => {
    const fetchImpl = serve({});
    const boot = makeSkinBoot({ log, loadOptions: { fetchImpl, assumeBrowser: true } });
    await boot.boot(undefined);
    await boot.boot(null);
    expect(fetchImpl.asked).toEqual([]);
    expect(boot.getState().skin).toBeNull();
  });

  it("never loads one with ?skin=off, for an owner who needs to see past it", async () => {
    at("/apps/bookings/customer/?skin=off");
    const fetchImpl = serve({ "skin.json": JSON.stringify(smallSkin()) });
    const boot = makeSkinBoot({ log, loadOptions: { fetchImpl, assumeBrowser: true } });
    await boot.boot(entryOf());
    expect(fetchImpl.asked).toEqual([]);
    expect(boot.getState().skin).toBeNull();
    expect(document.documentElement.hasAttribute("data-kit-skin")).toBe(false);
  });

  it("loads a skin that fits the contract, puts it on the page, and takes it off at once", async () => {
    const fetchImpl = serve({ "skin.json": JSON.stringify(smallSkin()) });
    const boot = makeSkinBoot({ log, loadOptions: { fetchImpl, assumeBrowser: true } });
    await boot.boot(entryOf());
    expect(said).toEqual([]);
    expect(boot.getState().skin?.config.key).toBe("local-small-skin");
    expect(document.documentElement.getAttribute("data-kit-skin")).toBe("local-small-skin");
    // Its colours are on the page, and the page's own derived accent fill with them (the contract's `derived`).
    const sheets = document.adoptedStyleSheets.map((s) => Array.from(s.cssRules, (r) => r.cssText).join("\n")).join("\n");
    expect(sheets).toContain("#1f4b36");
    expect(sheets).toContain("--accent-soft");
    boot.drop();
    expect(boot.getState().skin).toBeNull();
    expect(document.documentElement.hasAttribute("data-kit-skin")).toBe(false);
    expect(document.adoptedStyleSheets.map((s) => Array.from(s.cssRules, (r) => r.cssText).join("")).join("")).not.toContain("#1f4b36");
  });

  it("draws Studio for a skin that breaks the contract, and says where", async () => {
    // A prop no slot is given, a host the hero may not place, a review's stars compared with a number it never is.
    const broken = smallSkin((s) => {
      const slots = s["slots"] as Record<string, { c: unknown[] }>;
      slots["home.hero"]!.c.push({ t: "text", text: "{badge}" }, { t: "host", name: "book" });
    });
    expect(checkSkin(CONTRACT, broken, []).ok).toBe(false);
    const fetchImpl = serve({ "skin.json": JSON.stringify(broken) });
    const boot = makeSkinBoot({ log, loadOptions: { fetchImpl, assumeBrowser: true } });
    await boot.boot(entryOf());
    expect(boot.getState().skin).toBeNull();
    expect(document.documentElement.hasAttribute("data-kit-skin")).toBe(false);
    expect(said.join(" ")).toContain("does not fit");
    // A skin written for another app, or another major of this one, is refused the same way.
    for (const of of [{ app: "maker", contract: "1.0" }, { app: "bookings", contract: "2.0" }]) {
      expect(checkSkin(CONTRACT, smallSkin((s) => (s["of"] = of)), []).ok, JSON.stringify(of)).toBe(false);
    }
  });

  it("draws Studio for an entry that isn't one, a file that can't be read, or a skin past the budget", async () => {
    const fetchImpl = serve({});
    const boot = makeSkinBoot({ log, loadOptions: { fetchImpl, assumeBrowser: true } });
    // Another origin's folder, and a folder outside the page's skin folders: not an entry at all.
    await boot.boot({ ...entryOf(), base: "https://evil.example/apps/bookings/customer/_skin/x/" });
    await boot.boot({ ...entryOf(), base: "/apps/bookings/customer/../../x/" });
    await boot.boot({ ...entryOf(), data: { path: "skin.json", integrity: "none" } });
    expect(said.filter((m) => m.includes("not well-formed"))).toHaveLength(3);
    expect(fetchImpl.asked).toEqual([]);
    await boot.boot(entryOf());
    expect(boot.getState().skin).toBeNull();
    expect(said.join(" ")).toContain("could not be read");
    // A sheet the package names and the server doesn't serve: the whole skin, not a part of it.
    const styled = serve({ "skin.json": JSON.stringify(smallSkin((s) => (s["styles"] = { "home.hero": "css/hero.css" }))) });
    const partial = makeSkinBoot({ log, loadOptions: { fetchImpl: styled, assumeBrowser: true } });
    await partial.boot(entryOf({ "css/hero.css": "sha256-BBBB" }));
    expect(partial.getState().skin).toBeNull();
    expect(said.join(" ")).toContain("css/hero.css could not be read");
    // …and one it doesn't list among its files at all: not this skin.
    await partial.boot(entryOf());
    expect(said.at(-1)).toContain("does not fit");
    // Slower than its budget: never swapped in later.
    const slow = (async () => new Promise<Response>(() => undefined)) as unknown as typeof fetch;
    const late = makeSkinBoot({ log, loadOptions: { fetchImpl: slow, assumeBrowser: true, budgetMs: 20 } });
    await late.boot(entryOf());
    expect(late.getState().skin).toBeNull();
    expect(said.join(" ")).toContain("not ready within 20 ms");
  });

  it("asks the config again when the tab is shown: a skin taken away drops at once, a new one waits for the next screen", async () => {
    const fetchImpl = serve({ "skin.json": JSON.stringify(smallSkin()) });
    let next: unknown = entryOf();
    const boot = makeSkinBoot({ log, rereadMs: 0, loadOptions: { fetchImpl, assumeBrowser: true } });
    await boot.boot(entryOf(), async () => next);
    const shown = async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await new Promise((resolve) => setTimeout(resolve, 0));
    };
    // The same skin: nothing moves.
    await shown();
    expect([boot.getState().skin?.config.key, boot.getState().newer]).toEqual(["local-small-skin", false]);
    // A new version of it: worn on the next screen, not in the middle of this one.
    next = { ...entryOf(), base: "/apps/bookings/customer/_skin/local-small-skin.1.0.1-9c1b3f2a/" };
    await shown();
    expect([boot.getState().skin?.config.key, boot.getState().newer]).toEqual(["local-small-skin", true]);
    // Taken away: dropped at once.
    next = undefined;
    await shown();
    expect(boot.getState().skin).toBeNull();
    expect(document.documentElement.hasAttribute("data-kit-skin")).toBe(false);
  });

  it("calls every screen but home, the reviews, help and the studio's pages a rules screen, and one nobody names too", () => {
    expect(SCREENS.filter((s) => !isRulesScreen(s))).toEqual(["home", "reviews", "help", "page"]);
    expect(isRulesScreen("somethingNew")).toBe(true);
    expect(["giftCards", "signIn", "legalNotice", "withdraw", "withdrawal", "notFound"].every((s) => isRulesScreen(s))).toBe(true);
  });
});

describe("where the start-up is wired", () => {
  const source = (path: string) => readFileSync(join(process.cwd(), "src", path), "utf8");

  it("boots the config's skin before the first paint on the hosted pages, never in a frame", () => {
    const start = source("customer/CustomerApp.tsx");
    expect(start).toMatch(/if \(framed === null && served\.skin !== undefined\) await bootSkin\(served\.skin,/);
    // Before the page is drawn; a surface Adminium closed with nothing to read draws its "closed" alone, with no skin.
    expect(start.indexOf("await bootSkin(")).toBeLessThan(start.lastIndexOf("createRoot(mount).render("));
    expect(start.indexOf("<ClosedAlone />")).toBeLessThan(start.indexOf("await bootSkin("));
    // The config's entry is read for it, and never handed to a frame.
    expect(start).toMatch(/framed \|\| doc\["skin"\] === undefined \|\| doc\["skin"\] === null \? \{\} : \{ skin: doc\["skin"\] \}/);
  });

  it("never boots one in the demo, and draws no slot in a frame", () => {
    for (const file of ["demo/boot.tsx", "demo/adminium.ts", "demo/guest.ts", "demoBridge.ts", "main.tsx"]) expect(source(file), file).not.toMatch(/bootSkin|skin\/kit/);
    expect(source("customer/skin/slot.tsx")).toMatch(/if \(frame !== null\) \{\s+const Draw = STUDIO\[id\]/);
    expect(source("customer/skin/kit.tsx")).toMatch(/if \(frame !== null\) return children;/);
  });
});
