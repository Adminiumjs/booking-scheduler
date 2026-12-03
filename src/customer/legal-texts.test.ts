/**
 * The studio's legal texts as Adminium keeps them (0.3.86), as the pages read them: which text a page shows, which
 * version a booking or a sale sends and only where the install takes one, the band's links, the studio's own words
 * drawn as text, and the refusal for a version that moved on. What a real Adminium does is
 * `src/contract/legal.contract.test.ts` and `multi-install.contract.test.ts`.
 */
// @vitest-environment happy-dom
import { PublicApiError } from "@adminiumjs/public-client";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LumenDoor, type Served } from "./door.ts";
import { bandLinks, OwnerText } from "./legal.tsx";
import { legalTextsOf, servedLegalOf, shownTexts, versionToSend, type LegalTexts } from "./legal-texts.ts";
import { refusalOf } from "./rules.ts";
import type { Studio } from "./app.tsx";

const ANSWER = {
  data: {
    version: 3,
    publishedAt: "2026-12-02T09:30:00.000Z",
    texts: { terms: { body: "## Terms\nBook, then pay.", source: "own" }, legal_notice: { body: "Lumen Studio LLC", source: "server" }, privacy: { body: "   ", source: "own" } },
    identity: { name: "Lumen Studio LLC", address: "12 Main St\n90012 Los Angeles", email: "hello@lumen.example" },
  },
};

describe("Adminium's answer, read", () => {
  it("keeps the version, the written texts and the business; an empty text is no text", () => {
    expect(legalTextsOf(ANSWER)).toEqual({
      version: 3,
      texts: { terms: "## Terms\nBook, then pay.", legal_notice: "Lumen Studio LLC" },
      identity: { name: "Lumen Studio LLC", address: "12 Main St\n90012 Los Angeles", email: "hello@lumen.example", phone: null },
    });
  });

  it("reads nothing published as no version, and anything else as nothing", () => {
    expect(legalTextsOf({ data: { version: null, texts: {}, identity: null } })).toEqual({ version: null, texts: {}, identity: null });
    for (const odd of [null, "x", { error: { code: "PUBLIC_REF_NOT_FOUND" } }, { data: [] }]) expect(legalTextsOf(odd)).toBeNull();
    expect(legalTextsOf({ data: { version: -1, texts: { terms: { body: 7 } } } })).toEqual({ version: null, texts: {}, identity: null });
  });

  it("reads the config's word only when it names a column a create sends the version in", () => {
    expect(servedLegalOf({ scope: "inst_1", version: 3, legalVersion: { bookings: "legal_version", purchases: "legal_version" } })).toEqual({ scope: "inst_1", legalVersion: { bookings: "legal_version", purchases: "legal_version" } });
    expect(servedLegalOf({ scope: "inst_1", version: 3 })).toBeNull();
    expect(servedLegalOf({ scope: "inst_1", legalVersion: { bookings: "DROP TABLE" } })).toBeNull();
    expect(servedLegalOf(undefined)).toBeNull();
  });
});

describe("the text each page shows", () => {
  const settings = { legalNotice: null, privacy: "Settings privacy", terms: "Settings terms", withdrawalInfo: "Settings withdrawal" };

  it("is Adminium's where its newest version holds that kind, the settings' own kind by kind otherwise", () => {
    expect(shownTexts(settings, legalTextsOf(ANSWER))).toEqual({ legalNotice: "Lumen Studio LLC", privacy: "Settings privacy", terms: "## Terms\nBook, then pay.", withdrawalInfo: "Settings withdrawal" });
  });

  it("is the settings' own while Adminium keeps none, or has published nothing", () => {
    expect(shownTexts(settings, null)).toEqual(settings);
    expect(shownTexts(settings, { version: null, texts: { terms: "draft?" }, identity: null })).toEqual(settings);
  });
});

describe("the version a create sends", () => {
  const served = { scope: "inst_1", legalVersion: { bookings: "legal_version", purchases: "legal_version" } };
  const door = { table: "bookings", ref: "bookings_bookings", writable: ["name", "legal_version"] };

  it("is the one shown, in the column the install's config names, through a door that writes it", () => {
    expect(versionToSend(3, door, served, null)).toEqual({ column: "legal_version", value: "3" });
    // A build with its own keys: the key's config, by the door's ref.
    expect(versionToSend(3, door, null, { bookings_bookings: "legal_version" })).toEqual({ column: "legal_version", value: "3" });
  });

  it("is nothing for an install not yet updated, a door that doesn't write it, or while nothing was shown", () => {
    expect(versionToSend(3, door, null, null)).toBeNull();
    expect(versionToSend(3, { ...door, writable: ["name"] }, served, null)).toBeNull();
    expect(versionToSend(3, { ...door, table: "waitlist" }, served, null)).toBeNull();
    expect(versionToSend(null, door, served, null)).toBeNull();
  });

  it("goes with a booking only where the install takes it, read from the server once", async () => {
    const calls: string[] = [];
    const answer = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
    const fetcher: typeof fetch = async (input) => {
      const url = String(input);
      calls.push(url.replace("http://127.0.0.1:1", ""));
      if (url.endsWith("/api/v1/public/legal")) return answer(ANSWER);
      return answer({});
    };
    const make = (extra: Partial<Served>, byRef?: Record<string, string>) => {
      const door = new LumenDoor({ baseUrl: "http://127.0.0.1:1", publishableKey: "adm_pub_test", ...extra }, { fetch: fetcher });
      vi.spyOn(door, "refs").mockResolvedValue({ doors: { studio: "bookings_bookings", money: "bookings_bookings_2", off: "bookings_bookings_3" } } as never);
      const legal = byRef === undefined ? {} : { legal: { scope: "inst_1", version: 3, legalVersion: byRef } };
      vi.spyOn(door.client, "config").mockResolvedValue({ refs: { bookings_bookings: { writable: ["name", "legal_version"], actions: ["create"] } }, ...legal } as never);
      const sent: Record<string, unknown>[] = [];
      vi.spyOn(door.client, "createTree").mockImplementation(async (_ref, body) => {
        sent.push((body as { values: Record<string, unknown> }).values);
        return { data: { id: 1, state: "booked" }, link: null, payUrl: null, replayed: false } as never;
      });
      return { door, sent };
    };
    const updated = make({ legal: served });
    await updated.door.book("studio", { name: "Ana", email: "ana@example.com" } as never, "key-1");
    expect(updated.sent[0]?.["legal_version"]).toBe("3");
    // A build with its own keys: the key's config names the column by the door's ref.
    const byRef = make({}, { bookings_bookings: "legal_version" });
    await byRef.door.book("studio", { name: "Ana", email: "ana@example.com" } as never, "key-2");
    expect(byRef.sent[0]?.["legal_version"]).toBe("3");
    // The config said nothing of it: an install a release behind, handed this build's page. Nothing sent.
    calls.length = 0;
    const behind = make({});
    await behind.door.book("studio", { name: "Ana", email: "ana@example.com" } as never, "key-3");
    expect(behind.sent[0]).not.toHaveProperty("legal_version");
    expect(calls).toContain("/api/v1/public/legal");
  });
});

describe("a version that moved on", () => {
  it("is its own refusal: read the texts again and press again", () => {
    const moved = new PublicApiError("LEGAL_VERSION_MOVED", 409, "moved", undefined, { latest: 4 });
    expect(moved.legalVersionMoved).toEqual({ latest: 4 });
    expect(refusalOf(moved, false)).toBe("terms-moved");
    // Any other 409 is not it, whatever it carries; an outage is an outage.
    expect(refusalOf(new PublicApiError("PUBLIC_UPSTREAM_UNAVAILABLE", 409, "?", undefined, { latest: 4 }), false)).toBe("network");
    expect(refusalOf(new PublicApiError("PUBLIC_UPSTREAM_UNAVAILABLE", 502, "down", undefined, {}), false)).toBe("network");
  });
});

describe("the legal band's links", () => {
  const studio = (legalNotice: string | null) => ({ legal: { legalNotice, privacy: null, terms: null, withdrawalInfo: null } }) as unknown as Studio;

  it("link the legal notice only once written; terms, privacy and the withdrawal information always", () => {
    expect(bandLinks(studio(null)).map((l) => l.route)).toEqual(["terms", "privacy", "withdrawal"]);
    expect(bandLinks(studio("Lumen Studio LLC")).map((l) => l.route)).toEqual(["legal-notice", "terms", "privacy", "withdrawal"]);
  });
});

describe("the studio's own words on a page", () => {
  const draw = (text: string) => renderToStaticMarkup(createElement(OwnerText, { text }));

  it("draws headings, paragraphs with their line breaks, lists and safe links, as text", () => {
    const html = draw("# Who we are\nLumen Studio LLC\n12 Main St\n\n- one\n- two\n\nWrite to [us](mailto:hello@lumen.example) or [this](javascript:alert(1)).");
    expect(html).toContain('<h2 class="lm-owner-h">Who we are</h2>');
    expect(html).toContain("<ul><li>one</li><li>two</li></ul>");
    expect(html).toContain('<a href="mailto:hello@lumen.example">us</a>');
    // Not a web, e-mail or phone address: its words, then what was in the brackets, as text.
    expect(html).not.toContain('href="javascript');
    expect(html).toMatch(/this.*javascript:alert\(1\)/);
  });

  it("never reads a text as markup", () => {
    expect(draw("<img src=x onerror=alert(1)>")).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });

  it("draws a plain text as its paragraphs, as 0.2.2 did", () => {
    expect(draw("First.\n\nSecond.")).toBe('<div class="lm-owner-text" dir="auto"><p>First.</p><p>Second.</p></div>');
  });
});

/** A type check: the answer the pages keep is legal-kit's shape. */
export const _shape: LegalTexts | null = legalTextsOf(ANSWER);
