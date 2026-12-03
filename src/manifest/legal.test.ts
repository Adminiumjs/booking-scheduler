/**
 * The legal duties as the manifest declares them. What a built Adminium does with them is
 * `src/contract/legal.contract.test.ts`; this holds the declarations to what was ruled. Product research, not legal advice.
 */
import { describe, expect, it } from "vitest";

import { boxesFor } from "../customer/door.ts";
import { LEGAL as CUSTOMER_LEGAL } from "../customer/words/legal.ts";
import { BUTTON_WORDS, EARLY_START_REQUEST, MODEL_FORM as KIT_FORM, NO_WITHDRAWAL, WITHDRAWAL_BUTTONS } from "@adminiumjs/legal-kit";

import { LOCKED, MODEL_FORM } from "../legal/texts.ts";
import { buildManifest, CUSTOMER_ROUTES } from "./build.ts";
import { emailTemplates } from "./emails.ts";
import { LOCALES } from "./labels.ts";
import { OUTBOX } from "./outbox.ts";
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
      for (const [key, value] of Object.entries(set)) expect(value.trim(), `${tag} ${key}`).not.toBe("");
      if (tag !== "en-US") expect(set.earlyStart, tag).not.toBe(LOCKED["en-US"].earlyStart);
    }
    expect(LOCKED["de-DE"].cancelContract).toBe("Vertrag widerrufen");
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
      expect([set.earlyStart, set.noWithdrawal], tag).toEqual([EARLY_START_REQUEST[tag], NO_WITHDRAWAL[tag].leisureSetDate]);
      expect(MODEL_FORM[tag], tag).toBe(KIT_FORM[tag]);
    }
    expect(Object.keys(LOCKED["en-US"]).sort()).toEqual(["book", "bookPay", "buyPay", "cancelContract", "confirmCancel", "earlyRequired", "earlyStart", "noWithdrawal", "rightStays"]);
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
    const en = CUSTOMER_LEGAL["en-US"];
    for (const tag of LOCALES) {
      const words = CUSTOMER_LEGAL[tag];
      expect(Object.keys(words).sort(), tag).toEqual(Object.keys(en).sort());
      for (const key of Object.keys(en) as (keyof typeof en)[]) expect(blanks(words[key]), `${tag} ${key}`).toBe(blanks(en[key]));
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

  it("routes the legal notice, the withdrawal information and \"Cancel a contract\", and never frames them", () => {
    expect([CUSTOMER_ROUTES.legalNotice, CUSTOMER_ROUTES.withdrawal, CUSTOMER_ROUTES.withdraw]).toEqual(["/legal-notice", "/withdrawal", "/withdraw"]);
    const paths = manifest.frontends.find((f) => f.side === "customer")!.embed!.paths.map((p) => (typeof p === "string" ? p : p.path));
    for (const legal of ["/legal-notice", "/withdrawal", "/withdraw", "/terms", "/privacy", "/policy"]) expect(paths, legal).not.toContain(legal);
  });
});

describe("\"Cancel a contract\" (§ 356a BGB)", () => {
  const door = ENTRIES.find((e) => e.table === "withdrawals" && e.methods.includes("POST"))!;

  it("is open on every surface, behind the human check, capped per address and per IP", () => {
    expect([door.everySurface, door.humanCheck]).toEqual([true, true]);
    expect(door.anonymous?.["perValue"]).toEqual({ columns: ["email"], n: 3 });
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
      if (limits !== undefined) expect(limits.writable, role.key).toEqual(["booking_id", "purchase_id", "checked", "staff_note"]);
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
    expect(doors.length).toBe(3);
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
        for (const id of ["withdraw-title", "withdraw", "form-title", "form", "right-stays"]) expect(all.find((b) => b.id === id)?.showWhen, `${key} ${tag} ${id}`).toEqual({ var: "booking.withdrawal_right" });
        expect(all.find((b) => b.id === "no-withdrawal")?.showWhen, `${key} ${tag}`).toEqual({ var: "booking.no_withdrawal" });
        expect(all.find((b) => b.id === "early")?.showWhen, `${key} ${tag}`).toEqual({ var: "booking.early_start_at" });
        expect(all.some((b) => b.id === "terms"), `${key} ${tag}`).toBe(true);
      }
    }
  });

  it("a pack's and a gift card's always carry the right, the policy and the terms", () => {
    for (const key of ["bookings-pack-bought", "bookings-card-bought"]) {
      const all = blocks(key);
      for (const id of ["withdraw", "form", "policy"]) {
        expect(all.find((b) => b.id === id), `${key} ${id}`).toBeDefined();
        expect(all.find((b) => b.id === id)?.showWhen, `${key} ${id}`).toBeUndefined();
      }
      // The studio's own terms, or the app's own while it has written none: one or the other, always.
      const terms = all.find((b) => b.id === "terms")!;
      expect([terms.showWhen, typeof terms.otherwise]).toEqual([{ var: "practice.terms" }, "string"]);
    }
  });

  it("a gift card's face value carries no VAT words", () => {
    for (const tag of LOCALES) {
      const row = blocks("bookings-card-bought", tag).find((b) => b.id === "purchase")!;
      expect(JSON.stringify(row.data), tag).not.toMatch(/VAT|MwSt|TVA|moms|DPH|ضريبة|税/);
    }
  });
});
