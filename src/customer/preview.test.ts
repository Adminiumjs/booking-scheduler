/**
 * The skin preview's guest side: a tab takes the desk's unsaved skin only from
 * the window that opened it, only from an origin the config trusts, only with
 * its number, each value through the saved row's own check; and the page reads
 * what it took as it reads a saved row.
 */
import type { PreviewWindow } from "@adminiumjs/skin-kit/preview";
import { afterEach, describe, expect, it } from "vitest";

import { studioOf } from "./app.tsx";
import { askMakeLive, previewed, previewNow, startSkinPreview, stopPreview } from "./preview.tsx";
import { PREVIEW_COLUMNS, PREVIEW_SHAPE } from "./theme.ts";
import { makeDemo } from "../demo/adminium.ts";

const NONCE = "a".repeat(32);
const SHOP = "https://studio.example";
const DESK = "https://studio.example";

/** A tab the desk opened: its opener, the messages it posts back, and a way to hand it a message. */
function tab(hash = `#look-preview=${NONCE}`) {
  const posted: { message: unknown; origin: string }[] = [];
  const listeners = new Set<(event: MessageEvent) => void>();
  const opener = { postMessage: (message: unknown, origin: string) => posted.push({ message, origin }) };
  const win: PreviewWindow = {
    location: { hash },
    opener,
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
  };
  const send = (data: unknown, from: { origin?: string; source?: unknown } = {}) => {
    for (const listener of listeners) listener({ data, origin: from.origin ?? DESK, source: from.source ?? opener } as MessageEvent);
  };
  return { win, posted, send, opener };
}

afterEach(() => stopPreview());

describe("a preview tab", () => {
  it("asks the window that opened it, at the trusted origins only, with its number", () => {
    const t = tab();
    expect(startSkinPreview([SHOP, "not an origin"], t.win)).toBe(true);
    expect(t.posted).toEqual([{ message: { kind: "bookings-skin-preview-ready", nonce: NONCE }, origin: SHOP }]);
  });

  it("is no preview without a number in its fragment or a window that opened it", () => {
    expect(startSkinPreview([SHOP], tab("#lm-main").win)).toBe(false);
    const t = tab();
    expect(startSkinPreview([SHOP], { ...t.win, opener: null })).toBe(false);
  });

  it("takes only checked values, from its opener, at a trusted origin, with its number", () => {
    const t = tab();
    startSkinPreview([SHOP], t.win);
    const values = (settings: Record<string, unknown>) => ({ kind: "bookings-skin-preview", nonce: NONCE, values: { settings, lists: {} } });
    // From another window, another origin, or with another number: nothing.
    t.send(values({ skin: "arch" }), { source: {} });
    t.send(values({ skin: "arch" }), { origin: "https://evil.example" });
    t.send({ ...values({ skin: "arch" }), nonce: "b".repeat(32) });
    expect(previewNow()).toBeNull();
    t.send(values({ skin: "arch", accent: "#ff6600", page_bg: "url(x)", heading_face: "comic-sans", announcement_text: "Open late on Thursday", announcement_link: "javascript:alert(1)", home_sections: "visit,-team", logo: "https://evil.example/x.png" }));
    expect(previewNow()?.settings).toEqual({ skin: "arch", accent: "#ff6600", announcement_text: "Open late on Thursday", home_sections: "visit,-team" });
    // "Make it live" asks the desk; its answer is said.
    askMakeLive();
    expect(previewNow()?.state).toBe("saving");
    expect(t.posted.at(-1)).toEqual({ message: { kind: "bookings-skin-preview-live", nonce: NONCE }, origin: SHOP });
    t.send({ kind: "bookings-skin-preview-saved", nonce: NONCE, ok: true });
    expect(previewNow()?.state).toBe("live");
  });
});

describe("the page under a preview", () => {
  it("reads the previewed columns as a saved row, and nothing else", () => {
    const rows = makeDemo().guest.rows();
    const settings = previewed(rows.settings, { settings: { skin: "editorial", accent: "#123456", home_sections: "reviews" }, state: "shown" });
    const studio = studioOf({ ...rows, settings });
    expect(studio.brand.skin).toBe("editorial");
    expect(studio.brand.theme.accent).toBe("#123456");
    expect(studio.name).toBe("Lumen Studio");
    expect(previewed(rows.settings, null)).toEqual(rows.settings);
  });

  it("carries the skin and every column of the theme layer, nothing more", () => {
    expect(PREVIEW_COLUMNS.sort()).toEqual(["skin", "accent", "accent_dark", "accent_2", "accent_2_dark", "page_bg", "page_bg_dark", "surface_bg", "surface_bg_dark", "heading_face", "text_face", "shape", "home_sections", "announcement_on", "announcement_text", "announcement_link", "announcement_link_label", "footer_contact", "footer_links"].sort());
    expect(PREVIEW_SHAPE.prefix).toBe("bookings-skin-preview");
  });
});
