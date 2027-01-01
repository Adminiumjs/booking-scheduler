/**
 * The legal duties as the manifest declares them. What a built Adminium does with them is
 * `src/contract/legal.contract.test.ts`; this holds the declarations to what was ruled. Product research, not legal advice.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { boxesFor } from "../customer/door.ts";
import { BUTTON_WORDS, CANCEL_PAGE_WORDS, EARLY_START_REQUEST, MODEL_FORM as KIT_FORM, NO_WITHDRAWAL, WITHDRAWAL_BUTTONS } from "@adminiumjs/legal-kit";
import { receiptProducer, withdrawalPeopleCopies, withdrawalsTable, withdrawEntry } from "@adminiumjs/legal-kit/manifest";

import { LOCKED } from "../legal/locked.ts";
import { MODEL_FORM } from "../legal/texts.ts";
import { buildManifest, CUSTOMER_ROUTES } from "./build.ts";
import { emailTemplates } from "./emails.ts";
import { LOCALES } from "./labels.ts";
import { OUTBOX } from "./outbox.ts";
import { PEOPLE } from "./people.ts";
import { PUBLIC_ACCESS } from "./public.ts";
import { NOT_TYPED_ON_A_BOOKING, ROLES } from "./roles.ts";
import { TABLES } from "./tables.ts";

type Entry = { table: string; methods: string[]; select?: string[]; writable?: string[]; writableValues?: Record<string, unknown[]>; everySurface?: boolean; humanCheck?: boolean; anonymous?: Record<string, unknown>; requires?: string[]; key?: string; kind?: string };
const ENTRIES = PUBLIC_ACCESS as unknown as Entry[];
const table = (ref: string) => TABLES.find((t) => t.ref === ref)!;
const column = (t: string, c: string) => table(t).columns.find((x) => x.ref === c);
const manifest = buildManifest() as { frontends: { side: string; embed?: { paths: (string | { path: string })[] } }[] };

describe("the contract buttons' words (§ 312j(3) BGB)", () => {
  it("say the law's words in German, and never an amount", () => {
    expect([LOCKED["de-DE"].bookPay, LOCKED["de-DE"].buyPay, LOCKED["de-DE"].book]).toEqual(["Zahlungspflichtig buchen", "Zahlungspflichtig bestellen", "Buchen"]);
    expect([LOCKED["en-US"].bookPay, LOCKED["en-US"].buyPay, LOCKED["en-US"].book]).toEqual(["Book and pay", "Buy and pay", "Book"]);
    for (const tag of LOCALES) for (const kind of ["bookPay", "buyPay", "book"] as const) expect(LOCKED[tag][kind], `${tag} ${kind}`).not.toMatch(/\{|\d/);
  });

  it("are in every language the app ships, each its own", () => {
    for (const tag of LOCALES) {
      const set = LOCKED[tag];
      for (const [key, value] of Object.entries(set)) for (const word of typeof value === "string" ? [value] : Object.values(value as Record<string, string>)) expect(word.trim(), `${tag} ${key}`).not.toBe("");
      if (tag !== "en-US") expect(set.earlyStart, tag).not.toBe(LOCKED["en-US"].earlyStart);
    }
    expect(LOCKED["de-DE"].cancelContract).toBe("Vertrag widerrufen");
    // The cancel page's two buttons, in the statute's words (§ 312k(2) BGB).
    expect([LOCKED["de-DE"].cancelPage.start, LOCKED["de-DE"].cancelPage.confirm]).toEqual(["Verträge hier kündigen", "jetzt kündigen"]);
  });

  it("carry § 356(5) and § 357a(2) in the tick: start early, the right lapses once fully done, and what was done is paid for", () => {
    expect(LOCKED["en-US"].earlyStart).toBe("I ask you to start before my 14-day withdrawal period ends. I know that my right of withdrawal ends once the service is fully done, and that if I withdraw earlier I pay for what was already done.");
    expect(LOCKED["de-DE"].earlyStart).toContain("Widerrufsrecht mit der vollständigen Erbringung der Leistung erlischt");
  });

  it("are legal-kit's, word for word, and only the tick's hint and the policy's line are the app's own", () => {
    for (const tag of LOCALES) {
      const set = LOCKED[tag];
      expect([set.bookPay, set.buyPay, set.book], tag).toEqual([BUTTON_WORDS[tag].book, BUTTON_WORDS[tag].buy, BUTTON_WORDS[tag].bookPrepaid]);
      expect([set.cancelContract, set.confirmCancel], tag).toEqual([WITHDRAWAL_BUTTONS[tag].start, WITHDRAWAL_BUTTONS[tag].confirm]);
      expect(set.cancelPage, tag).toEqual(CANCEL_PAGE_WORDS[tag]);
      expect([set.earlyStart, set.noWithdrawal], tag).toEqual([EARLY_START_REQUEST[tag], NO_WITHDRAWAL[tag].leisureSetDate]);
      expect(MODEL_FORM[tag], tag).toBe(KIT_FORM[tag]);
    }
    expect(Object.keys(LOCKED["en-US"]).sort()).toEqual(["book", "bookPay", "buyPay", "cancelContract", "cancelPage", "confirmCancel", "earlyRequired", "earlyStart", "noWithdrawal", "rightStays"]);
  });

  it("has the statutory model form in each EU language it ships, and says a translation is one", () => {
    expect(MODEL_FORM["de-DE"].title).toBe("Muster-Widerrufsformular");
    for (const tag of ["ar-EG", "zh-CN", "zh-TW"] as const) expect(MODEL_FORM[tag].translation).not.toBeNull();
    for (const tag of ["en-US", "de-DE", "fr-FR", "da-DK", "cs-CZ"] as const) expect(MODEL_FORM[tag].translation).toBeNull();
  });
});

describe("the customer pages' legal words", () => {
  it("are in every language, with the same blanks", () => {
    const blanks = (text: string) => [...(text.match(/\{\w+\}/g) ?? [])].sort().join();
    // The customer pages' legal words are their `law.*` keys, in `translations/customer/`.
    const legalOf = (tag: string): Record<string, string> => {
      const all = JSON.parse(readFileSync(join(import.meta.dirname, "..", "..", "translations", "customer", `${tag}.json`), "utf8")) as Record<string, string>;
      return Object.fromEntries(Object.entries(all).filter(([key]) => key.startsWith("law.")));
    };
    const en = legalOf("en-US");
    expect(Object.keys(en).length).toBeGreaterThan(50);
    for (const tag of LOCALES) {
      const words = legalOf(tag);
      expect(Object.keys(words).sort(), tag).toEqual(Object.keys(en).sort());
      for (const key of Object.keys(en)) expect(blanks(words[key]!), `${tag} ${key}`).toBe(blanks(en[key]!));
    }
  });
});

describe("the studio's legal texts", () => {
  it("keeps the four pages in settings, open on every surface with no sign-in", () => {
    for (const c of ["legal_notice", "privacy", "terms", "withdrawal_info"]) expect(column("settings", c)?.nullable, c).toBe(true);
    const read = ENTRIES.find((e) => e.table === "settings" && e.methods.includes("GET"))!;
    expect(read.everySurface).toBe(true);
    expect(read.select).toEqual(expect.arrayContaining(["legal_notice", "privacy", "terms", "withdrawal_info"]));
  });

  it("routes the legal notice, the withdrawal information, \"Cancel a contract\" and the cancel page, and never frames them", () => {
    expect([CUSTOMER_ROUTES.legalNotice, CUSTOMER_ROUTES.withdrawal, CUSTOMER_ROUTES.withdraw, CUSTOMER_ROUTES.cancel]).toEqual(["/legal-notice", "/withdrawal", "/withdraw", "/cancel"]);
    const paths = manifest.frontends.find((f) => f.side === "customer")!.embed!.paths.map((p) => (typeof p === "string" ? p : p.path));
    for (const legal of ["/legal-notice", "/withdrawal", "/withdraw", "/cancel", "/terms", "/privacy", "/policy"]) expect(paths, legal).not.toContain(legal);
  });
});

describe("\"Cancel a contract\" (§ 356a BGB)", () => {
  const door = ENTRIES.find((e) => e.table === "withdrawals" && e.methods.includes("POST"))!;

  it("is legal-kit's: open on every surface, behind the human check, capped per address, per visitor and per hour", () => {
    expect(door).toEqual(withdrawEntry());
    expect([door.everySurface, door.humanCheck]).toEqual([true, true]);
    expect(door.anonymous).toEqual({ perValue: { columns: ["email"], n: 2 }, perIpHour: 3, perKeyHour: 30, plainText: ["name"] });
  });

  it("keeps legal-kit's table, with the links staff set to a booking, a purchase or a membership and the studio's note personal", () => {
    const kit = withdrawalsTable({ orders: null });
    const ours = table("withdrawals");
    expect(ours.columns.map((c) => c.ref)).toEqual([...kit.columns.map((c) => c.ref)].flatMap((ref) => (ref === "checked" ? ["booking_id", "purchase_id", "membership_id", ref] : [ref])));
    for (const kitColumn of kit.columns) {
      const mine = column("withdrawals", kitColumn.ref)!;
      if (kitColumn.ref === "staff_note") expect(mine.rules).toEqual({ personal: true });
      // The scope's words are Bookings' own (a booking or a purchase, not an order); its values are the kit's.
      else if (kitColumn.ref === "scope") expect(Object.keys((mine.rules?.["enumLabels"] as { labels: object }).labels)).toEqual(["all", "some"]);
      else expect(mine.rules, kitColumn.ref).toEqual(kitColumn.rules);
      expect([mine.type, mine.maxLength, mine.nullable], kitColumn.ref).toEqual([kitColumn.type, kitColumn.maxLength, kitColumn.nullable]);
    }
  });

  it("sends its receipt through legal-kit's producer: at once, capped at 50 a day, held past it", () => {
    const producer = (OUTBOX as unknown as { producers: Record<string, unknown>[] }).producers.find((p) => p["kind"] === "withdrawal_receipt");
    expect(producer).toEqual(receiptProducer({ kind: "withdrawal_receipt" }));
    expect(producer?.["dailyCap"]).toBe(50);
    const status = column("messages", "status")!;
    expect(status.enum).toContain("held");
  });

  it("finds a declaration's name and address in a privacy request (legal-kit's copies)", () => {
    const copies = (PEOPLE[0] as { copies: Record<string, unknown>[] }).copies;
    for (const copy of withdrawalPeopleCopies()) expect(copies).toContainEqual(copy);
  });

  it("looks nothing up: it answers the reference, the scope and the moment only", () => {
    expect(door.select).toEqual(["id", "number", "scope", "received_at"]);
    expect(door.writable).not.toContain("booking_id");
    expect(door.writable).not.toContain("purchase_id");
    expect(door.writable).not.toContain("received_at");
  });

  it("takes few digits, so a receipt to any address never carries a phone number (8 and 6)", () => {
    expect((column("withdrawals", "order_ref")?.rules?.["plainText"] as { digits: number }).digits).toBe(8);
    expect((column("withdrawals", "which")?.rules?.["plainText"] as { digits: number }).digits).toBe(6);
  });

  it("is kept as a contract's record, written by no role but its check and its link", () => {
    expect(table("withdrawals").keep).toEqual({ law: "contract" });
    for (const role of ROLES) {
      expect(role.permissions.filter((p) => /@withdrawals:(create|delete)$/.test(p)), role.key).toEqual([]);
      const limits = (role as unknown as { limits?: Record<string, { writable?: string[] } | undefined> }).limits?.["withdrawals"];
      if (limits !== undefined) expect(limits.writable, role.key).toEqual(["booking_id", "purchase_id", "membership_id", "checked", "staff_note"]);
    }
  });

  it("sends its receipt at once to the address typed", () => {
    const producer = OUTBOX.producers.find((p) => p.kind === "withdrawal_receipt") as { recipient: unknown; onCreate: { table: string } };
    expect(producer.onCreate.table).toBe("withdrawals");
    expect(producer.recipient).toEqual({ column: "email", name: "name", language: "language" });
  });
});

describe("the early-start tick", () => {
  const doors = ENTRIES.filter((e) => e.table === "bookings" && e.methods.includes("POST"));

  it("is the customer's own, only ever true, through each booking door; staff never give it", () => {
    expect(doors.length).toBe(4);
    for (const d of doors) {
      expect(d.writable).toContain("early_start");
      expect(d.writableValues?.["early_start"]).toEqual([true]);
    }
    expect(NOT_TYPED_ON_A_BOOKING).toContain("early_start");
    // Taking a waiting-list offer is a contract too: both take entries carry the tick, and its moves require it.
    const takes = ENTRIES.filter((e) => e.table === "bookings" && e.methods.includes("PATCH") && e.writable?.includes("early_start"));
    expect(takes.length).toBe(4);
    for (const take of takes) expect(take.writableValues?.["early_start"]).toEqual([true]);
  });

  it("is required on its own column where Adminium says, judged by the visit's time when booked, and stamped, never typed", () => {
    expect(column("bookings", "early_start")?.rules?.["requiredWhen"]).toEqual({ column: "early_start_needed", in: [1] });
    expect(column("bookings", "early_start_needed")?.rules?.["formula"]).toBeDefined();
    expect(JSON.stringify(column("bookings", "early_start_needed")?.rules?.["formula"])).toContain("booked_for");
    expect(JSON.stringify(column("bookings", "early_start_needed")?.rules?.["formula"])).not.toContain("starts_at");
    expect(column("bookings", "booked_for")?.rules?.["stamp"]).toEqual({ set: { moment: { column: "starts_at" } }, on: "create" });
    expect((column("bookings", "early_start_at")?.rules?.["stamp"] as { strict?: boolean }).strict).toBe(true);
    expect(column("bookings", "leisure")?.rules?.["copy"]).toEqual({ via: "service_id", from: "leisure", mode: "always" });
  });

  it("leisure on a set date is the owner's per service, off by default", () => {
    expect(column("services", "leisure")?.default).toBe(false);
  });

  it("is sent only through a door that takes it", () => {
    expect(boxesFor(["service_id", "starts_at"], { early: true })).toEqual({});
    expect(boxesFor(["service_id", "early_start"], { early: true })).toEqual({ early_start: true });
    expect(boxesFor(["service_id", "early_start"], { early: false })).toEqual({});
  });
});

describe("the confirmations", () => {
  const templates = emailTemplates() as { key: string; locales: Record<string, { blocks: { id: string; showWhen?: { var: string }; otherwise?: string; data: Record<string, unknown> }[] }> }[];
  const blocks = (key: string, tag = "en-US") => templates.find((t) => t.key === key)!.locales[tag]!.blocks;

  it("a booking's carries the withdrawal information and form, or the leisure line, never both, in every language", () => {
    for (const key of ["bookings-booked", "bookings-deposit-receipt"]) {
      for (const tag of LOCALES) {
        const all = blocks(key, tag);
        const of = (id: string) => all.find((b) => b.id === id);
        for (const id of ["withdraw-title", "withdraw-own", "form-title", "form", "right-stays"]) expect(of(id)?.showWhen, `${key} ${tag} ${id}`).toEqual({ var: "booking.withdrawal_right" });
        // The version's own withdrawal text: only with the right, and only while the version holds one.
        expect([of("withdraw")?.showWhen, of("withdraw")?.data["onlyWith"]], `${key} ${tag}`).toEqual([{ var: "booking.legal.withdrawal_info" }, "booking.withdrawal_right"]);
        expect(of("withdraw-own")?.data["onlyWithout"], `${key} ${tag}`).toBe("booking.legal.withdrawal_info");
        expect(of("no-withdrawal")?.showWhen, `${key} ${tag}`).toEqual({ var: "booking.no_withdrawal" });
        expect(of("early")?.showWhen, `${key} ${tag}`).toEqual({ var: "booking.early_start_at" });
      }
    }
  });

  it("prints the texts of the version the row was made under, and which version and when it was accepted", () => {
    for (const [key, row] of [
      ["bookings-booked", "booking"],
      ["bookings-deposit-receipt", "booking"],
      ["bookings-pack-bought", "purchase"],
      ["bookings-card-bought", "purchase"],
    ] as const) {
      for (const tag of LOCALES) {
        const all = blocks(key, tag);
        const of = (id: string) => all.find((b) => b.id === id)!;
        expect([of("terms").showWhen, of("terms").data["paras"]], `${key} ${tag}`).toEqual([{ var: `${row}.legal.terms` }, [`{{${row}.legal.terms}}`]]);
        // None in that version (made before the update, or while nothing was published): the settings' own, else the app's.
        expect([of("terms-own").data["onlyWithout"], of("terms-own").showWhen, typeof of("terms-own").otherwise], `${key} ${tag}`).toEqual([`${row}.legal.terms`, { var: "practice.terms" }, "string"]);
        expect(JSON.stringify(of("terms-version")), `${key} ${tag}`).toContain(`{{${row}.legal.version}}`);
        expect(of("terms-version").showWhen).toEqual({ var: `${row}.legal.version` });
        expect(JSON.stringify(of("terms-accepted")), `${key} ${tag}`).toContain(`{{${row}.terms_accepted_at.date}}`);
        expect(of("terms-accepted").showWhen).toEqual({ var: `${row}.terms_accepted_at` });
        expect(JSON.stringify(all), `${key} ${tag}`).not.toContain("{{practice.withdrawal_info}}");
      }
    }
  });

  it("names the install's own business on the model form, never the settings' address", () => {
    for (const key of ["bookings-booked", "bookings-pack-bought", "bookings-card-bought"]) {
      for (const tag of LOCALES) {
        const form = JSON.stringify(blocks(key, tag).find((b) => b.id === "form"));
        expect(form, `${key} ${tag}`).toContain("{{appName}}, {{legal.business.address|}}, {{legal.business.email|}}");
        expect(form, `${key} ${tag}`).not.toContain("practice.");
      }
    }
  });

  it("asks every edited copy to keep its legal blocks (mustCarry), and each names a block of every language", () => {
    const all = templates as { key: string; mustCarry?: string[]; locales: Record<string, { blocks: { id: string }[] }> }[];
    const carry = (key: string) => all.find((t) => t.key === key)!.mustCarry;
    expect(carry("bookings-booked")).toEqual(["right-stays", "terms", "terms-own", "terms-version", "terms-accepted", "no-withdrawal", "withdraw", "withdraw-own", "form", "early"]);
    expect(carry("bookings-deposit-receipt")).toEqual(carry("bookings-booked"));
    expect(carry("bookings-pack-bought")).toEqual(["policy", "terms", "terms-own", "terms-version", "terms-accepted", "withdraw", "withdraw-own", "form"]);
    expect(carry("bookings-card-bought")).toEqual(carry("bookings-pack-bought"));
    for (const template of all) for (const id of template.mustCarry ?? []) for (const tag of LOCALES) expect(template.locales[tag]!.blocks.some((b) => b.id === id), `${template.key} ${tag} ${id}`).toBe(true);
    // A mail that confirms no contract keeps nothing of the kind.
    expect(carry("bookings-reminder")).toBeUndefined();
  });

  it("a pack's and a gift card's always carry the right, the policy and the terms", () => {
    for (const key of ["bookings-pack-bought", "bookings-card-bought"]) {
      const all = blocks(key);
      for (const id of ["withdraw-title", "withdraw-own", "form-title", "form", "policy"]) {
        expect(all.find((b) => b.id === id), `${key} ${id}`).toBeDefined();
        expect(all.find((b) => b.id === id)?.showWhen, `${key} ${id}`).toBeUndefined();
      }
      expect(all.find((b) => b.id === "withdraw")?.showWhen).toEqual({ var: "purchase.legal.withdrawal_info" });
      expect(all.some((b) => b.id === "no-withdrawal")).toBe(false);
    }
  });

  it("a gift card's face value carries no VAT words", () => {
    for (const tag of LOCALES) {
      const row = blocks("bookings-card-bought", tag).find((b) => b.id === "purchase")!;
      expect(JSON.stringify(row.data), tag).not.toMatch(/VAT|MwSt|TVA|moms|DPH|ضريبة|税/);
    }
  });
});

describe("the studio's legal texts, kept by Adminium per install (0.3.86)", () => {
  const doc = buildManifest() as { legal?: Record<string, unknown>; compatibility: { minAdminiumVersion: string } };

  it("names all four kinds, always needed, the studio's business, and the settings texts 0.2.2 kept", () => {
    expect(doc.compatibility.minAdminiumVersion).toBe("0.4.34");
    expect(doc.legal).toEqual({
      kinds: ["legal_notice", "privacy", "terms", "withdrawal_info"],
      identity: { table: "settings", name: "studio_name", address: ["address_line1", "zip", "city"], email: "email", phone: "phone" },
      import: { settings: { table: "settings", columns: { legal_notice: "legal_notice", privacy: "privacy", terms: "terms", withdrawal_info: "withdrawal_info" } } },
    });
    // Bookings names no EU switch: the withdrawal information is needed whatever the country (CD37).
    expect(doc.legal).not.toHaveProperty("whenEu");
    for (const ref of ["legal_notice", "privacy", "terms", "withdrawal_info"]) expect(column("settings", ref)?.type, ref).toBe("text");
  });

  it("keeps the version a booking or a sale was made under, written by Adminium beside it", () => {
    for (const t of ["bookings", "purchases"]) {
      expect(column(t, "legal_version")?.rules?.["legalVersion"], t).toEqual({ acceptedAt: "terms_accepted_at", assumed: "legal_assumed" });
      expect([column(t, "legal_version")?.type, column(t, "legal_version")?.nullable, column(t, "legal_version")?.maxLength], t).toEqual(["text", true, 30]);
      expect([column(t, "terms_accepted_at")?.type, column(t, "legal_assumed")?.type], t).toEqual(["timestamptz", "bool"]);
    }
  });

  it("lets every door that makes a booking or a sale send it, and never the moment or the mark", () => {
    const creates = ENTRIES.filter((e) => (e.table === "bookings" || e.table === "purchases") && e.methods.includes("POST"));
    expect(creates.length).toBe(6);
    for (const entry of creates) {
      expect(entry.writable, entry.table).toContain("legal_version");
      expect(entry.writable, entry.table).not.toContain("terms_accepted_at");
      expect(entry.writable, entry.table).not.toContain("legal_assumed");
    }
    // A booking's later moves never touch it: Adminium writes it once.
    for (const entry of ENTRIES.filter((e) => e.methods.includes("PATCH"))) expect(entry.writable ?? [], entry.table).not.toContain("legal_version");
  });

  it("gives the owner their own studio's texts in Studio, and no other role; staff never type the version", () => {
    const has = (key: string) => (ROLES.find((r) => r.key === key)!.permissions as string[]).includes("legal:@:edit");
    expect([has("owner"), has("front-desk"), has("specialist")]).toEqual([true, false, false]);
    for (const ref of ["legal_version", "terms_accepted_at", "legal_assumed"]) expect(NOT_TYPED_ON_A_BOOKING, ref).toContain(ref);
  });
});
