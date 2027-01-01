/**
 * `manifest.json` is what the modules and the words in `translations/manifest/`
 * write (`npm run manifest`, which `build` and `build:surface` run first), the
 * labels left in English are the ones listed, and the ruled rules stay in the file: a test that reads
 * the manifest as a stranger would.
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { buildManifest, manifestText, MIN_ADMINIUM, UPDATES_FROM, VERSION } from "./build.ts";
import { unplaced, untranslated } from "./labels.ts";
import { GIFT_MESSAGE_MAX, NAME_MAX } from "../limits.ts";
import { validateManifest } from "../testing/manifest/index.ts";
import { BOOKING_SELECT, COUNTED_SERVICES, MADE_SELECT, PUBLIC_ACCESS } from "./public.ts";
import { BOOKING_CODE_READS, GIFT_CARD_READS, NOT_THE_SPECIALISTS, PAYMENT_READS, ROLES, SPECIALIST_BOOKING_READS, VOUCHER_READS } from "./roles.ts";
import { HOLDS_TIME, TABLES } from "./tables.ts";

const table = (ref: string) => TABLES.find((t) => t.ref === ref)!;
const column = (ref: string, name: string) => table(ref).columns.find((c) => c.ref === name);
type Entry = Record<string, unknown> & { table: string; select?: string[]; writable?: string[]; filters?: { column: string }[]; orderable?: string[]; filterable?: unknown[] };
const ENTRIES = PUBLIC_ACCESS as unknown as Entry[];

describe("manifest.json", () => {
  it("is what the modules and translations/ write — run `npm run manifest` after changing either", () => {
    expect(readFileSync(new URL("../../manifest.json", import.meta.url), "utf8")).toBe(manifestText());
  });

  it("asks for every place-keyed label at its place, so each place gets its own word", () => {
    const doc = buildManifest() as unknown as { requiredSchema: { tables: { ref: string; columns: { ref: string; label: Record<string, string> }[] }[] } };
    expect(unplaced()).toEqual([]);
    const bookings = doc.requiredSchema.tables.find((t) => t.ref === "bookings")!;
    const label = (ref: string) => bookings.columns.find((c) => c.ref === ref)!.label;
    // One English, two words in French: the waiting-list link's, and the legal formula column's own.
    expect(label("waitlist_id")["fr-FR"]).toBe("Depuis la liste d'attente");
    expect(label("shown_from_list")["fr-FR"]).toBe("Depuis la liste d’attente");
    expect(label("shown_from_list")["en-US"]).toBe("From the waiting list");
    expect(label("shown_from_list")["de-DE"]).toBe("Von der Warteliste");
  });

  it("lists every label still in English", () => {
    buildManifest();
    const listed = JSON.parse(readFileSync(new URL("./untranslated-labels.json", import.meta.url), "utf8")) as string[];
    expect(untranslated()).toEqual(listed);
  });

  // A patch: releases move only the patch (owner policy). The floor is the engine that keeps the legal texts per install.
  it("is Lumen 0.2.21, on the engine that serves points to a customer, and refuses an update from the old example (MOD-14)", () => {
    expect([VERSION, MIN_ADMINIUM, UPDATES_FROM]).toEqual(["0.2.21", "0.4.33", ">=0.2.0"]);
  });
});

/** A word the memberships brought (Adminium 0.4.0-rc.13), the renewal notice's lead among them, refused at every older floor: `memberships.test.ts` holds it. */
const MEMBERSHIP_WORD = (path: string): boolean => /^"memberships"$|^"memberships\.\d+\.periods\.(plan|trials)"$|\.holds"$|^"roles\.\d+\.permissions\.\d+"$|before\.lead\.(memberships|max)"$|postings\.\d+\.onChange"$/.test(path);

/** The books' words (Adminium 0.4.12 to 0.4.33: `books.test.ts` holds them), the points to check (0.4.12) and a refused range (0.4.25), refused at every older floor. */
const BOOKS_WORD = (path: string): boolean => /^"books[".]|^"points[".]|\.validation\.not"$/.test(path);

describe("the tables, as ruled", () => {
  it("keeps no time zone and no review hour in settings (MOD-4, REV-11)", () => {
    expect(table("settings").columns.map((c) => c.ref).filter((c) => /zone|review_at/.test(c))).toEqual([]);
  });

  it("seeds one settings row and no hours (MOD-5)", () => {
    const seeds = buildManifest()["seeds"] as { table: string }[];
    expect(seeds.map((s) => s.table)).toEqual(["settings"]);
  });

  it("has one closures table, with a nullable person (MOD-3)", () => {
    expect(TABLES.some((t) => t.ref === "days_off")).toBe(false);
    expect(column("closures", "team_id")?.nullable).toBe(true);
  });

  it("frees a no-show's time (cQ5)", () => {
    expect(HOLDS_TIME).not.toContain("no_show");
  });

  it("freezes what a booking costs when it is made (MON-2)", () => {
    for (const [name, from] of [["price", "price"], ["pay_mode", "online"], ["deposit", "deposit"], ["minutes", "minutes"], ["buffer_min", "buffer_min"]] as const) {
      const copy = column("bookings", name)?.rules?.["copy"] as { via: string; from: string; follow?: boolean };
      expect([name, copy.via, copy.from, copy.follow]).toEqual([name, "service_id", from, undefined]);
    }
  });

  it("hides the link's code from every staff reader, and renews it with the e-mail (ACC-3)", () => {
    const code = column("bookings", "link_token")?.rules?.["code"] as { hiddenFromStaff?: boolean; renew?: unknown };
    expect(code.hiddenFromStaff).toBe(true);
    expect(code.renew).toEqual({ on: { column: "email", changed: true } });
  });

  it("closes the calendar table to every role (cT1)", () => {
    expect(table("calendar_busy").private).toBe(true);
    for (const role of ROLES) expect(role.permissions.filter((p) => p.includes("@calendar_busy:")), role.key).toEqual([]);
    expect(table("calendar_busy").columns.map((c) => c.ref).filter((c) => /title|summary|subject/.test(c))).toEqual([]);
  });

  it("keeps only the money by law: a booking's personal copies can be erased (ACC-10)", () => {
    // And a "Cancel a contract", kept as a contract's record: no booking's personal copy is in it.
    expect(TABLES.filter((t) => t.keep !== undefined).map((t) => t.ref).sort()).toEqual(["payments", "purchase_lines", "purchase_refunds", "purchases", "withdrawals"]);
    for (const name of ["name", "email", "phone", "note", "staff_note"]) expect(column("bookings", name)?.nullable, name).toBe(true);
  });

  it("lets the owner, and whoever they give the right to, ask for a refund of a sale: how it stands is Adminium's", () => {
    const writes = ROLES.map((role) => [role.key, (role.permissions as string[]).filter((p) => /@purchase_refunds:(create|update|delete)$/.test(p))]);
    expect(writes).toEqual([["owner", ["table:@purchase_refunds:create"]], ["front-desk", []], ["refunds", ["table:@purchase_refunds:create"]], ["specialist", []]]);
    for (const key of ["owner", "refunds"]) {
      const role = ROLES.find((r) => r.key === key) as unknown as { permissions: string[]; limits: Record<string, { creatable?: string[]; writable?: string[] }> };
      expect(role.permissions).toContain("payments:@:refund");
      expect(role.limits["purchase_refunds"]).toEqual({ creatable: ["payment_id", "amount", "reason", "given_as", "client_key"] });
    }
    expect((table("purchases").states as { moves: { paid: unknown } }).moves.paid).toEqual([{ to: "cancelled", roles: ["owner", "refunds"] }]);
  });

  it("gives the right to refund and nothing else of the studio", () => {
    const role = ROLES.find((r) => r.key === "refunds") as unknown as { permissions: string[]; limits: Record<string, Record<string, unknown>> };
    expect(role.permissions.filter((p) => /:(create|update|delete|export|edit)$/.test(p)).sort()).toEqual(["table:@purchase_refunds:create", "table:@purchases:update"]);
    const reads = (table: string) => (role.limits[table] as { readable?: string[] }).readable ?? ["everything"];
    for (const table of ["purchases", "purchase_lines", "memberships", "membership_periods"]) expect(reads(table).filter((c) => /everything|note|message|to_email|link|key|proved/.test(c)), table).toEqual([]);
    // Adminium shows a sale's payment only to who may read its money: what it cost, and what is still due.
    for (const [table, money] of [["purchases", "total"], ["membership_periods", "amount"]] as const) expect(reads(table)).toEqual(expect.arrayContaining([money, "due"]));
    expect(role.limits["purchases"]).toEqual({ readable: reads("purchases"), writable: ["state", "refund_reason"], writableValues: { state: ["cancelled"] } });
    // A payment that leaves out its kind is money taken: this role writes none.
    expect(role.limits["payments"]!["creatable"]).toBeUndefined();
  });

  it("gives a retry key to bookings and the waiting list (MOD-10)", () => {
    expect(column("bookings", "client_key")?.unique).toBe(true);
    expect(column("waitlist", "client_key")?.unique).toBe(true);
  });
});

describe("the public doors, as ruled", () => {
  it("never shows a staff note, a retry key or a link's code", () => {
    for (const entry of ENTRIES) for (const name of ["staff_note", "client_key", "link_token"]) expect(entry.select ?? [], `${entry.table}.${name}`).not.toContain(name);
  });

  it("counts a look at one service for the Visitors tab, and nothing else", () => {
    const shipped = JSON.parse(manifestText()) as { publicAccess: Entry[] };
    const counted = shipped.publicAccess.filter((e) => e["counted"] !== undefined);
    expect(counted.map((e) => [e["key"] ?? "customer", e.table, e["counted"]])).toEqual([["customer", "services", COUNTED_SERVICES]]);
    expect(COUNTED_SERVICES).toBe("Services");
    // Only an entry anyone reads, that only reads: never a guest's own booking, sale or card.
    expect(counted[0]!["methods"]).toEqual(["GET"]);
    for (const word of ["claim", "claimedBy", "visibleWith", "level", "kind"]) expect(counted[0]![word], word).toBeUndefined();
  });

  it("counts from Adminium 0.3.98: the validator refuses the word at an older floor", () => {
    const shipped = JSON.parse(manifestText()) as Record<string, unknown> & { compatibility: Record<string, unknown> };
    expect(validateManifest(shipped).ok).toBe(true);
    const older = validateManifest({ ...shipped, compatibility: { ...shipped.compatibility, minAdminiumVersion: "0.3.96" } });
    expect(older.ok ? [] : older.issues.map((i) => JSON.stringify(i.path))).toContainEqual(expect.stringContaining("counted"));
  });

  it("sends reviews out by the settings from Adminium 0.4.0-rc.5: the validator refuses the words at an older rc", () => {
    const shipped = JSON.parse(manifestText()) as Record<string, unknown> & { compatibility: Record<string, unknown> };
    const older = validateManifest({ ...shipped, compatibility: { ...shipped.compatibility, minAdminiumVersion: "0.4.0-rc.4" } });
    // The walk-in's word (0.4.0-rc.10) and the memberships' (0.4.0-rc.13) are refused there too: tests of their own hold them.
    expect(older.ok ? [] : older.issues.map((i) => JSON.stringify(i.path)).filter((p) => !p.includes("identity.staff") && !MEMBERSHIP_WORD(p) && !BOOKS_WORD(p))).toEqual([
      expect.stringContaining("review.publish"),
      expect.stringMatching(/fields\.\d+\.help/),
      expect.stringMatching(/fields\.\d+\.showWhen/),
    ]);
  });

  it("makes a walk-in booked at the desk a customer from Adminium 0.4.0-rc.10: the validator refuses the word at rc.9", () => {
    const shipped = JSON.parse(manifestText()) as Record<string, unknown> & { compatibility: Record<string, unknown>; publicAccess: Entry[] };
    // Every booking door says staff, so a booking the dashboard's form makes finds its customer by the first; the
    // waiting list's does not (staff never type a waiting guest in).
    const says = shipped.publicAccess.filter((e) => (e["identity"] as Record<string, unknown> | undefined)?.["staff"] === true);
    expect(says.length).toBeGreaterThan(0);
    expect(new Set(says.map((e) => e.table))).toEqual(new Set(["bookings"]));
    expect(shipped.publicAccess.filter((e) => e.table === "bookings" && e["identity"] !== undefined)).toEqual(says);
    expect(says.map((e) => e["identity"])).toEqual(says.map(() => ({ table: "customers", email: "email", link: "customer_id", fill: { name: "name", phone: "phone", language: "language" }, staff: true })));
    const older = validateManifest({ ...shipped, compatibility: { ...shipped.compatibility, minAdminiumVersion: "0.4.0-rc.9" } });
    expect(older.ok ? [] : older.issues.map((i) => JSON.stringify(i.path)).filter((p) => !MEMBERSHIP_WORD(p) && !BOOKS_WORD(p))).toEqual(says.map(() => expect.stringMatching(/publicAccess.*identity.*staff/)));
  });

  it("moves a member's price group with a plan change from Adminium 0.4.0-rc.15: the validator refuses the word at rc.14", () => {
    const shipped = JSON.parse(manifestText()) as Record<string, unknown> & { compatibility: Record<string, unknown> };
    const posting = table("memberships").postings?.find((p) => p.id === "member-price") as Record<string, unknown> | undefined;
    expect(posting?.["onChange"]).toBe("repost");
    const older = validateManifest({ ...shipped, compatibility: { ...shipped.compatibility, minAdminiumVersion: "0.4.0-rc.14" } });
    expect(older.ok ? [] : older.issues.map((i) => JSON.stringify(i.path)).filter((p) => !BOOKS_WORD(p))).toEqual([expect.stringMatching(/postings\.\d+\.onChange"$/)]);
  });

  it("leaves what decides about money and points to Adminium and the owner", () => {
    const shipped = JSON.parse(manifestText()) as { roles: { key: string; permissions: string[]; limits?: Record<string, { writable?: string[]; creatable?: string[] }> }[]; payments: { payables: { table: string; recordBy?: unknown }[] } };
    const role = (key: string) => shipped.roles.find((one) => one.key === key)!;
    const writes = (key: string, table: string) => role(key).permissions.filter((one) => one.startsWith(`table:@${table}:`) && !/:(read|read_pii|export)$/.test(one));
    // The app's own word on points is the owner's desk's alone; a payment is made and stays.
    expect([writes("front-desk", "points_rules"), writes("specialist", "points_rules"), writes("front-desk", "payments"), writes("owner", "payments"), writes("owner", "purchase_refunds")]).toEqual([[], [], [], ["table:@payments:create"], ["table:@purchase_refunds:create"]]);
    const decided = ["balance", "may_give", "discount", "pay_due", "points_on", "points_later", "points_rated", "points_each", "points_by", "points_from", "price", "deposit", "net_price", "paid", "done_at", "made_at"];
    for (const key of ["owner", "front-desk", "specialist"]) {
      const limits = role(key).limits!["bookings"]!;
      for (const list of [limits.writable, limits.creatable ?? []]) expect(list!.filter((column) => decided.includes(column))).toEqual([]);
    }
    const sale = role("owner").limits!;
    for (const list of [sale["purchases"]!.writable!, sale["purchases"]!.creatable!, sale["purchase_lines"]!.writable!]) expect(list.filter((column) => /due|paid|amount|total|_at$|customer_proved|gift_amount_id|pack_id|tax_later/.test(column))).toEqual([]);
    // Not `recordBy`: Adminium then takes no payment row from a public page, and a guest who pays a booking by gift card
    // writes one.
    expect(shipped.payments.payables.filter((one) => one.recordBy !== undefined)).toEqual([]);
  });

  it("answers a create with nothing personal", () => {
    for (const name of ["name", "email", "phone", "note"]) {
      expect(BOOKING_SELECT).toContain(name);
      expect(MADE_SELECT).not.toContain(name);
    }
  });

  it("lets no guest write a price, a state on create, the money or who proved it", () => {
    const creates = ENTRIES.filter((e) => e.table === "bookings" && (e["methods"] as string[]).includes("POST"));
    expect(creates.length).toBe(4);
    for (const door of creates) for (const name of ["price", "deposit", "state", "customer_id", "customer_proved", "proved_by", "ask_online", "door", "waitlist_id", "pay_due", "paid"]) expect(door.writable, name).not.toContain(name);
  });

  it("holds each door to the caps ruled (cQ4)", () => {
    const creates = ENTRIES.filter((e) => e.table === "bookings" && (e["methods"] as string[]).includes("POST")) as (Entry & { anonymous: { perValue: { n: number; columns: string[] }; perIpHour: number }; maxOpen: { n: number; values: string[]; upcoming: string }; humanCheck: boolean })[];
    expect(creates.map((d) => d.anonymous.perIpHour)).toEqual([4, 3, 4, 4]);
    for (const door of creates) {
      expect([door.anonymous.perValue.n, door.anonymous.perValue.columns, door.humanCheck]).toEqual([3, ["email", "phone"], true]);
      expect([door.maxOpen.n, door.maxOpen.values, door.maxOpen.upcoming]).toEqual([3, ["booked", "paying"], "starts_at"]);
    }
  });

  it("serves a studio's closures, and never a person's day off", () => {
    const closures = ENTRIES.find((e) => e.table === "closures")!;
    expect(closures.select).not.toContain("team_id");
    expect(closures.filters!.map((f) => f.column)).toContain("studio_wide");
  });
});

describe("no gate on reviews (REV-13)", () => {
  const manifest = buildManifest() as { automations?: unknown; publicAccess: Entry[]; requiredSchema: { tables: { ref: string; review?: Record<string, unknown> }[] } };

  it("ships no rule that could publish or hide a review by itself", () => {
    expect(JSON.stringify(manifest.automations ?? [])).not.toMatch(/review/i);
  });

  it("names no public entry that filters or orders by stars", () => {
    for (const entry of manifest.publicAccess) {
      expect(JSON.stringify(entry.filters ?? [])).not.toContain("stars");
      expect(JSON.stringify(entry.filterable ?? [])).not.toContain("stars");
      expect(JSON.stringify(entry.orderable ?? [])).not.toContain("stars");
    }
  });

  it("opens a visit to review whatever it went like: arrived or done, and a typed e-mail's link reviews nothing", () => {
    const word = manifest.requiredSchema.tables.find((t) => t.ref === "bookings")!.review as { when: { path: string[]; in: number[] }; proved: string[] };
    // Arrived or done, with the guest told about the review e-mail: `review_ask` holds both (`reviews.test.ts`).
    expect(word.when).toEqual({ path: ["review_ask"], in: [1] });
    expect(word.proved).toEqual(["customer_proved"]);
  });
});

describe("what the desk reads of Offers", () => {
  it("holds no whole code and no card's link", () => {
    for (const name of ["code", "link_token"]) {
      expect(VOUCHER_READS).not.toContain(name);
      expect(GIFT_CARD_READS).not.toContain(name);
    }
  });

  it("keeps a whole code out of every role's reads of the money", () => {
    expect(PAYMENT_READS).not.toContain("card_code");
    expect(BOOKING_CODE_READS).not.toContain("typed");
    for (const role of ROLES as unknown as { key: string; permissions: string[]; limits?: Record<string, { readable?: string[] }> }[]) {
      if (role.permissions.includes("table:@payments:read")) expect(role.limits?.["payments"]?.readable, role.key).toEqual(PAYMENT_READS);
      if (role.permissions.includes("table:@booking_codes:read")) expect(role.limits?.["booking_codes"]?.readable, role.key).toEqual(BOOKING_CODE_READS);
    }
  });

  it("is not the specialist's", () => {
    const specialist = ROLES.find((r) => r.key === "specialist") as { tables?: unknown };
    expect(specialist.tables).toBeUndefined();
  });
});

describe("what a guest types", () => {
  it("runs as long at the door as the form, the column and Offers allow", () => {
    expect(NAME_MAX).toBe(80);
    for (const [ref, name] of [["bookings", "name"], ["customers", "name"], ["waitlist", "name"], ["purchases", "buyer_name"], ["purchases", "holder_name"], ["purchase_lines", "to_name"], ["purchase_lines", "sender"]] as const) {
      expect(column(ref, name)?.maxLength, `${ref}.${name}`).toBe(NAME_MAX);
    }
    expect(column("purchase_lines", "message")?.maxLength).toBe(GIFT_MESSAGE_MAX);
  });
});

describe("the specialist's reads", () => {
  it("hold no money and no way to reach the customer", () => {
    for (const name of ["price", "deposit", "paid", "pay_due", "refunded", "email", "phone", "link_token"]) {
      expect(NOT_THE_SPECIALISTS).toContain(name);
      expect(SPECIALIST_BOOKING_READS).not.toContain(name);
    }
  });
});
