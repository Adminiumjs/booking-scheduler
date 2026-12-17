// @vitest-environment happy-dom
/**
 * THE OWNER'S THEME ON THE GUEST PAGES, DRAWN over the demo's studio:
 *
 *   - the announcement, one line and its checked link, above the header on
 *     every page (below it in Arch), on a rules screen too, never in a frame,
 *     and not at all while switched off or unwritten;
 *   - the home page's sections in the owner's order, a hidden one not drawn and
 *     not in the nav; in a frame every section in Studio's order;
 *   - the footer's own contact lines and links elsewhere, only `https:` ones;
 *   - a team member's very light tint held, never drawn as typed;
 *   - the theme's colours, faces and corners in a sheet of their own, never a
 *     `style`; a frame takes them too (tokens only).
 */
import type { FrameLink } from "@adminiumjs/public-client/frame";
import { inlineTokenProblems } from "@adminiumjs/skin-kit/testing";
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { makeDemo } from "../demo/adminium.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { Root } from "./Root.tsx";
import { at } from "./skin/testing.ts";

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

/** The guest pages at `path` over a fresh demo studio whose settings carry `settings`, in a frame when given one. */
async function draw(path: string, settings: Record<string, unknown>, frame: FrameLink | null = null): Promise<void> {
  at(path);
  const demo = makeDemo();
  const rows = demo.guest.rows();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <Root door={demo.guest} rows={{ ...rows, settings: { ...rows.settings, ...settings } }} base="/apps/bookings/customer" frame={frame} clockNow={() => demo.world.now} />
      </I18nProvider>,
    );
  });
  await settle();
}

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  delete document.documentElement.dataset["skin"];
});

const ORIGIN_PAGE = "http://studio.test/apps/bookings/customer";
const inlineFrame = (): FrameLink => ({
  mode: "inline",
  parentOrigin: () => "https://studio-site.test",
  allows: (screen) => ["home", "book", "reviews"].includes(screen),
  outside: (p) => `${ORIGIN_PAGE}${p}`,
  linkProps: (p) => ({ href: `${ORIGIN_PAGE}${p}`, target: "_blank", rel: "noopener" }),
  go: () => false,
  postHeight: () => undefined,
  size: () => undefined,
  openSheet: () => undefined,
  closeSheet: () => undefined,
  scrollIntoView: () => undefined,
  done: () => undefined,
  stop: () => undefined,
});

const ANNOUNCED = { announcement_text: "Gift cards for any service, sent the same day.", announcement_link: "gift-cards", announcement_link_label: "Gift cards" };
const ann = () => document.querySelector('[data-slot="announcement"]');
const order = () => [...document.querySelectorAll("main#lm-main > [data-slot]")].map((el) => el.getAttribute("data-slot"));
const navLinks = () => [...document.querySelectorAll(".lm-nav a")].map((a) => a.textContent);

describe("the announcement", () => {
  it("is one line and its link above the header, a region named for it, on the second accent", async () => {
    await draw("/apps/bookings/customer/", ANNOUNCED);
    const line = ann()!;
    expect(line.textContent).toContain("Gift cards for any service, sent the same day.");
    const region = line.querySelector('[role="region"]')!;
    expect(region.getAttribute("aria-label")).toBe("Announcement");
    expect(region.getAttribute("data-on")).toBe("accent-2");
    expect(line.querySelector("a")?.getAttribute("href")).toBe("/apps/bookings/customer/gift-cards");
    expect(line.compareDocumentPosition(document.querySelector('[data-slot="header"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The skip link stays the first thing a keyboard reaches.
    expect(document.querySelector(".lm-skip")!.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows on a rules screen too, the page's own drawing", async () => {
    await draw("/apps/bookings/customer/book", ANNOUNCED);
    expect(ann()).not.toBeNull();
    expect(ann()!.closest("[data-kit-rules-main]")).toBeNull();
  });

  it("draws below the header in Arch, on the page's own ground", async () => {
    await draw("/apps/bookings/customer/", { ...ANNOUNCED, skin: "arch" });
    expect(document.querySelector('[data-slot="header"]')!.compareDocumentPosition(ann()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(ann()!.querySelector(".ar-ann")?.hasAttribute("data-on")).toBe(false);
  });

  it("links an https: address as it is, and never a link that fails its check", async () => {
    await draw("/apps/bookings/customer/", { ...ANNOUNCED, announcement_link: "https://lumen.example/news" });
    expect(ann()!.querySelector("a")?.getAttribute("href")).toBe("https://lumen.example/news");
    act(() => root?.unmount());
    host.remove();
    await draw("/apps/bookings/customer/", { ...ANNOUNCED, announcement_link: "javascript:alert(1)" });
    expect(ann()!.querySelector("a")).toBeNull();
    expect(ann()!.textContent).toBe("Gift cards for any service, sent the same day.");
  });

  it("is not drawn while switched off or unwritten, nor in a frame", async () => {
    await draw("/apps/bookings/customer/", { ...ANNOUNCED, announcement_on: false });
    expect(ann()).toBeNull();
    act(() => root?.unmount());
    host.remove();
    await draw("/apps/bookings/customer/", {});
    expect(ann()).toBeNull();
    act(() => root?.unmount());
    host.remove();
    await draw("/apps/bookings/customer/", ANNOUNCED, inlineFrame());
    expect(document.querySelector(".lm-ann")).toBeNull();
  });
});

describe("the home page's sections", () => {
  it("are drawn in the owner's order, a hidden one neither drawn nor in the nav", async () => {
    await draw("/apps/bookings/customer/", { home_sections: "visit,-team,hero,services,reviews" });
    expect(order()).toEqual(["home.visit", "home.hero", "home.services", "home.reviews"]);
    expect(navLinks()).not.toContain("Team");
    expect(navLinks()).toContain("Services");
  });

  it("are Studio's own, all of them, while the owner set none, and in a frame whatever the owner set", async () => {
    await draw("/apps/bookings/customer/", {});
    expect(order()).toEqual(["home.hero", "home.services", "home.team", "home.visit", "home.reviews"]);
    // The demo sells memberships: their page follows Services.
    expect(navLinks()).toEqual(["Services", "Memberships", "Team", "Reviews", "Gift cards", "Find us"]);
    act(() => root?.unmount());
    host.remove();
    await draw("/apps/bookings/customer/", { home_sections: "visit,-team,-hero" }, inlineFrame());
    // A frame draws no slot: Studio's sections straight, every one, in Studio's order.
    expect(document.getElementById("lm-team")).not.toBeNull();
    const ids = [...document.querySelectorAll("main#lm-main > section[id]")].map((s) => s.id);
    expect(ids.indexOf("lm-services")).toBeLessThan(ids.indexOf("lm-team"));
  });
});

describe("the footer's own lines", () => {
  it("draws the contact lines and the https: links elsewhere, and nothing it can't check", async () => {
    await draw("/apps/bookings/customer/", { footer_contact: "+1 503 555 0142\nRing the bell twice", footer_links: "Instagram https://instagram.com/lumen\nFacebook javascript:alert(1)\nMySpace https://myspace.com/lumen" });
    const footer = document.querySelector('[data-slot="footer"]')!;
    expect(footer.textContent).toContain("+1 503 555 0142");
    expect(footer.textContent).toContain("Ring the bell twice");
    expect([...footer.querySelectorAll(".lm-social a")].map((a) => [a.textContent, a.getAttribute("href")])).toEqual([["Instagram", "https://instagram.com/lumen"]]);
  });
});

describe("the theme's colours, faces and corners", () => {
  it("go in a sheet of their own, never a style, a frame's page included", async () => {
    for (const frame of [null, inlineFrame()]) {
      await draw("/apps/bookings/customer/", { accent: "#ff6600", page_bg: "#fff8e6", shape: "round", heading_face: "serif" }, frame);
      const sheets = (document as Document & { adoptedStyleSheets: CSSStyleSheet[] }).adoptedStyleSheets;
      const css = sheets.map((s) => [...s.cssRules].map((r) => r.cssText).join("\n")).join("\n") + [...document.querySelectorAll("style[data-lumen-brand]")].map((s) => s.textContent).join("\n");
      expect(css).toContain("--radius-card: 24px");
      expect(css).toMatch(/--bg: #[0-9a-f]{6}/);
      expect(inlineTokenProblems(document)).toEqual([]);
      act(() => root?.unmount());
      host.remove();
    }
  });

  it("holds a team member's very light tint so the initials read", async () => {
    const demo = makeDemo();
    const rows = demo.guest.rows();
    const team = rows.team.map((p, i) => (i === 0 ? { ...p, tint: "#ffffaa" } : p));
    at("/apps/bookings/customer/");
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    await act(async () => {
      root!.render(
        <I18nProvider>
          <Root door={demo.guest} rows={{ ...rows, team }} base="/apps/bookings/customer" frame={null} clockNow={() => demo.world.now} />
        </I18nProvider>,
      );
    });
    await settle();
    const tints = [...document.querySelectorAll("#lm-team .lm-avatar")].map((a) => (a as HTMLElement).style.getPropertyValue("--tint"));
    expect(tints.length).toBeGreaterThan(0);
    expect(tints).not.toContain("#ffffaa");
    for (const tint of tints) expect(tint === "" || /^#[0-9a-f]{6}$/.test(tint), tint).toBe(true);
  });
});
