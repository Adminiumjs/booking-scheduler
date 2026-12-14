/**
 * How a visit is asked for a review, and how a review goes out (Adminium 0.4.0-rc.5), as the manifest says it:
 *
 *   - the review word names the studio's two settings, the mode and the site switch;
 *   - a new install's settings row is seeded "publish at once, hold flagged ones" with no note; an updated studio reads
 *     the columns' defaults: check each first, the note, and reviews shown;
 *   - a visit is asked, and may be reviewed, only while `review_ask` is 1: arrived or done, and made on a guest page,
 *     ticked "Told about the review e-mail" by staff, or (made before the column) through a guest page's door;
 *   - both review e-mails hear only such a visit;
 *   - the tick is staff's to give when they make a booking, never afterwards, and the guest's doors never write it;
 *     where it was made is Adminium's alone;
 *   - the dashboard's booking form shows the tick only on a booking made by staff, with the sentence to read out in
 *     every language, each within the 200 characters a help line takes.
 */
import { describe, expect, it } from "vitest";

import { buildManifest } from "./build.ts";
import { evaluateFormula } from "../testing/manifest/formula.ts";
import { TOLD_HELP } from "./pages.ts";
import { ROLES } from "./roles.ts";

const doc = buildManifest() as Record<string, any>;
const tables = doc["requiredSchema"]["tables"] as Record<string, any>[];
const table = (ref: string) => tables.find((t) => t["ref"] === ref)!;
const column = (t: string, ref: string) => (table(t)["columns"] as Record<string, any>[]).find((c) => c["ref"] === ref)!;

describe("how a review goes out", () => {
  it("names the studio's mode and site switch", () => {
    expect(table("bookings")["review"]["publish"]).toEqual({ mode: { table: "settings", column: "reviews_publish" }, site: { table: "settings", column: "reviews_public" } });
    expect(column("settings", "reviews_publish")).toMatchObject({ type: "enum", enum: ["check", "hold", "open"], default: "check" });
    expect(column("settings", "reviews_public")).toMatchObject({ type: "bool", default: true });
    expect(column("settings", "reviews_publish_note")).toMatchObject({ type: "bool", default: true });
  });

  it("seeds a new install's row to publish at once, holding flagged ones, with no note", () => {
    expect(doc["seeds"]).toEqual([{ table: "settings", rows: [{ grid_min: 15, reviews_public: true, reviews_publish: "hold", reviews_publish_note: false }] }]);
  });

  it("serves the guest pages the two settings the review page's promise reads, and not the note", () => {
    const settings = (doc["publicAccess"] as Record<string, any>[]).find((e) => e["table"] === "settings")!;
    expect(settings["select"]).toEqual(expect.arrayContaining(["reviews_public", "reviews_publish"]));
    expect(settings["select"]).not.toContain("reviews_publish_note");
  });
});

describe("who is asked", () => {
  const formula = column("bookings", "review_ask")["rules"]["formula"];
  const ask = (row: Record<string, unknown>) => Number(evaluateFormula(formula, { state: "done", made_from: null, told_reviews: false, door: null, ...row }, 0));

  it("asks a visit made on a guest page once it arrived or is done", () => {
    expect([ask({ made_from: "online", state: "arrived" }), ask({ made_from: "online" }), ask({ made_from: "online", state: "booked" }), ask({ made_from: "online", state: "no_show" })]).toEqual([1, 1, 0, 0]);
  });

  it("asks one made by staff only when they ticked that they told the guest", () => {
    expect([ask({ made_from: "desk" }), ask({ made_from: "desk", told_reviews: true })]).toEqual([0, 1]);
  });

  it("asks one made before the column only when a guest page's door made it", () => {
    expect([ask({ door: "at_studio" }), ask({ door: "with_money" }), ask({}), ask({ told_reviews: true })]).toEqual([1, 1, 0, 1]);
  });

  it("is the review word's `when`, and both e-mails hear only such a visit", () => {
    expect(table("bookings")["review"]["when"]).toEqual({ path: ["review_ask"], in: [1] });
    const producers = (doc["outbox"]["producers"] as Record<string, any>[]).filter((p) => p["kind"] === "review_request" || p["kind"] === "review_reminder");
    expect(producers).toHaveLength(2);
    for (const p of producers) expect(p["onChange"]).toEqual({ table: "bookings", column: "state", to: ["arrived", "done"], where: { column: "review_ask", eq: 1 } });
  });

  it("stamps where it was made from who made it, once", () => {
    expect(column("bookings", "made_from")["rules"]["stamp"]).toEqual({ set: { byOrigin: { public: "online", staff: "desk" } }, on: "create", strict: true });
  });
});

describe("the tick", () => {
  const limits = (role: string) => (ROLES.find((r) => r.key === role)!.limits as Record<string, any>)["bookings"];

  it("is given by staff when they make a booking, and never changed after", () => {
    for (const role of ["owner", "front-desk"]) {
      expect(limits(role)["creatable"], role).toContain("told_reviews");
      expect(limits(role)["writable"], role).not.toContain("told_reviews");
      expect(limits(role)["creatable"], role).not.toContain("made_from");
      expect(limits(role)["creatable"], role).not.toContain("review_ask");
    }
  });

  it("is never written through a guest's door", () => {
    for (const entry of doc["publicAccess"] as Record<string, any>[]) {
      if (entry["table"] !== "bookings") continue;
      expect(entry["writable"] ?? []).not.toContain("told_reviews");
      expect(entry["writable"] ?? []).not.toContain("made_from");
    }
  });

  it("sits on the dashboard's booking form only for a booking staff make, with its sentence in every language", () => {
    const page = (doc["pages"] as Record<string, any>[]).find((p) => p["ref"] === "bookings-bookings")!;
    const fields = (page["config"]["form"]["sections"] as Record<string, any>[]).flatMap((s) => s["fields"] as Record<string, any>[]);
    const tick = fields.find((f) => f["column"] === "told_reviews")!;
    expect(tick["showWhen"]).toEqual({ field: "channel", in: ["desk"] });
    expect(Object.keys(tick["help"]).sort()).toEqual(["ar-EG", "cs-CZ", "da-DK", "de-DE", "en-US", "fr-FR", "zh-CN", "zh-TW"]);
    for (const [tag, words] of Object.entries(TOLD_HELP)) expect(words.length, tag).toBeLessThanOrEqual(200);
  });
});

describe("the review e-mails", () => {
  it("say 'good and bad alike' only while the site shows reviews", () => {
    expect(column("settings", "reviews_shown")["rules"]["formula"]).toEqual({ if: [{ eq: ["reviews_public", true] }, 1, { div: [1, 0] }] });
    const templates = JSON.stringify(doc["emailTemplates"]);
    expect(templates).toContain('"showWhen":{"var":"practice.reviews_shown"}');
  });
});
