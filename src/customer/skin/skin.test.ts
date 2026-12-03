/**
 * The skin seam's pure parts: the slots and hosts as listed, the route ids a
 * slot may link to, and the props worked out for a slot. The drawn page (no slot
 * in a frame or on a rules screen, the legal band and the contract button
 * outside every slot) is held by the browser run (`e2e/visual/bookings.visual.ts`).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { HOST_IDS, REUSABLE, RULES_SLOTS, SLOT_HOSTS, SLOT_IDS } from "./props.ts";
import { FIXED_ROUTES, pathOfRoute } from "./routes.ts";

describe("the slots and the hosts", () => {
  it("lists each slot once, with the header and the footer as the only rules slots", () => {
    expect(new Set(SLOT_IDS).size).toBe(SLOT_IDS.length);
    expect([...RULES_SLOTS]).toEqual(["header", "footer"]);
    for (const id of REUSABLE) expect(SLOT_IDS).toContain(id);
  });
  it("places hosts only in the header, and every host somewhere", () => {
    expect(Object.keys(SLOT_HOSTS)).toEqual(["header"]);
    expect([...(SLOT_HOSTS.header ?? [])].sort()).toEqual([...HOST_IDS].sort());
  });
  it("has a drawing for each slot in Studio, and words for each", () => {
    const studio = readFileSync(join(process.cwd(), "src/customer/skin/studio.tsx"), "utf8");
    const slot = readFileSync(join(process.cwd(), "src/customer/skin/slot.tsx"), "utf8");
    for (const id of SLOT_IDS) {
      const key = id.includes(".") ? `"${id}":` : `${id}:`;
      expect(studio, `Studio draws ${id}`).toContain(`  ${key}`);
      expect(slot, `words for ${id}`).toContain(`  ${key}`);
    }
  });
  it("draws no slot on a rules screen: the slot points sit only in the header, the footer, the home page, the reviews and help", () => {
    const users = ["Shell.tsx", "screens/Home.tsx", "screens/Reviews.tsx", "screens/Docs.tsx"];
    for (const file of ["screens/Book.tsx", "screens/Booking.tsx", "screens/Paid.tsx", "screens/SignIn.tsx", "screens/Account.tsx", "screens/Sales.tsx", "screens/ReviewForm.tsx", "screens/Legal.tsx", "legal.tsx"]) {
      expect(readFileSync(join(process.cwd(), "src/customer", file), "utf8"), file).not.toMatch(/skin\/points|<Slot id=/);
    }
    for (const file of users) expect(readFileSync(join(process.cwd(), "src/customer", file), "utf8"), file).toMatch(/skin\/points/);
  });
});

describe("the route ids", () => {
  it("opens each fixed route at the page's own path", () => {
    expect(pathOfRoute("home")).toBe("/");
    expect(pathOfRoute("packs")).toBe("/packs");
    expect(pathOfRoute("legal-notice")).toBe("/legal-notice");
    expect(pathOfRoute("withdraw")).toBe("/withdraw");
    for (const r of FIXED_ROUTES) expect(pathOfRoute(r), r).toMatch(/^\//);
  });
  it("opens a service's booking, and nothing it doesn't know", () => {
    expect(pathOfRoute("book:cut")).toBe("/book?service=cut");
    expect(pathOfRoute("book:12")).toBe("/book?service=12");
    for (const bad of ["book:", "book:a b", "book:../x", "javascript:alert(1)", "https://x.example", "/book", "nope"]) expect(pathOfRoute(bad), bad).toBeNull();
  });
});

describe("the props worked out for a slot", async () => {
  const { barsOf, nameParts, richParts } = await import("./points.tsx");
  it("splits the studio's name for a look that sets its last word apart", () => {
    expect(nameParts("Lumen Studio")).toEqual({ lead: "Lumen", emphasis: "Studio" });
    expect(nameParts("The  Quiet Room ")).toEqual({ lead: "The Quiet", emphasis: "Room" });
    expect(nameParts("Lumen")).toEqual({ lead: "Lumen", emphasis: null });
  });
  it("gives the help page's parts as rich text: a heading paragraph, then its paragraph as written", () => {
    expect(richParts([["Where?", "148 Alder Lane.\n\nRing twice."]])).toEqual([{ p: [{ text: "Where?" }], heading: true }, { p: [{ text: "148 Alder Lane.\n\nRing twice." }] }]);
  });
  it("gives each star's count and its share of the largest, as words a skin prints and compares", () => {
    expect(barsOf({ count: 6, average: 4.5, bars: [4, 2, 0, 0, 0], list: [], next: null })).toEqual([
      { stars: "5", count: "4", share: "100%" },
      { stars: "4", count: "2", share: "50%" },
      { stars: "3", count: "0", share: "0%" },
      { stars: "2", count: "0", share: "0%" },
      { stars: "1", count: "0", share: "0%" },
    ]);
    expect(barsOf({ count: 3, average: 4.7, bars: [2, 1, 0, 0, 0], list: [], next: null }).map((b) => b.share)).toEqual(["100%", "50%", "0%", "0%", "0%"]);
    expect(barsOf({ count: 4, average: 4.75, bars: [3, 1, 0, 0, 0], list: [], next: null })[1]?.share).toBe("33%");
  });
  it("rounds the average to whole stars for a skin, and Studio's fill is the exact average again", async () => {
    const { starCount } = await import("./points.tsx");
    const { averageOf } = await import("./studio.tsx");
    expect([starCount(4.83), starCount(4.49), starCount(0), starCount(7), starCount(-1)]).toEqual(["5", "4", "0", "5", "0"]);
    const page = { count: 6, average: 29 / 6, bars: [5, 1, 0, 0, 0], list: [], next: null };
    expect(averageOf(barsOf(page))).toBe(page.average);
    expect(averageOf(barsOf({ count: 0, average: 0, bars: [0, 0, 0, 0, 0], list: [], next: null }))).toBe(0);
  });
});
