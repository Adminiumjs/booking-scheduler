/**
 * A member's e-mails, as the manifest carries them: each kind has its producer, its template in the eight languages,
 * the member as its recipient, and only the words Adminium fills; the welcome carries the legal lines; the period
 * receipt stays Adminium's.
 */
import { describe, expect, it } from "vitest";

import { manifestText } from "./build.ts";
import { MEMBER_EN, MUST_CARRY, emailTemplates, memberWords } from "./emails.ts";
import { LOCALES } from "./labels.ts";
import { KINDS, MEMBER_KINDS, OUTBOX, templateKey } from "./outbox.ts";
import { PAYMENTS } from "./payments.ts";
import { TABLES } from "./tables.ts";
import { OUTBOX_PRODUCERS_MAX } from "../testing/manifest/outbox.ts";

type Block = { id: string; block: string; showWhen?: { var: string }; otherwise?: string; data: Record<string, unknown> };
type Template = { key: string; name: Record<string, string>; mustCarry?: string[]; locales: Record<string, { subject: string; preheader: string; blocks: Block[]; footer: string }> };
type Producer = Record<string, unknown> & { kind: string; link: string };
const TEMPLATES = emailTemplates() as Template[];
const PRODUCERS = OUTBOX.producers as unknown as Producer[];
const template = (kind: string) => TEMPLATES.find((t) => t.key === templateKey(kind))!;
const table = (ref: string) => TABLES.find((t) => t.ref === ref)! as unknown as { columns: { ref: string; rules?: Record<string, unknown> }[] };
const sourceOf = (p: Producer): string => {
  for (const word of ["onCreate", "onChange", "onDelete", "before"]) if (p[word] !== undefined) return (p[word] as { table: string }).table;
  throw new Error(`no source: ${p.kind}`);
};
/** Every `{{name}}` a text reads, with its fallback words cut off. */
const placeholders = (value: unknown): string[] => [...JSON.stringify(value).matchAll(/\{\{([^}|]+)(?:\|[^}]*)?\}\}/g)].map((m) => m[1]!.trim());

describe("a member's e-mails", () => {
  it("are kinds of the outbox, each sent by its own template", () => {
    for (const kind of MEMBER_KINDS) {
      expect(KINDS, kind).toContain(kind);
      expect(OUTBOX.kinds[kind], kind).toBe(templateKey(kind));
      expect(OUTBOX.classes[kind as keyof typeof OUTBOX.classes], kind).toBe("service");
    }
  });

  it("each have a producer, on the membership or its period, and stay within the producers an outbox may have", () => {
    for (const kind of MEMBER_KINDS) {
      const made = PRODUCERS.filter((p) => p.kind === kind);
      expect(made.length, kind).toBe(1);
      expect(["memberships", "membership_periods"], kind).toContain(sourceOf(made[0]!));
      expect(["membership_id", "period_id"], kind).toContain(made[0]!.link);
    }
    expect(PRODUCERS.length).toBeLessThanOrEqual(OUTBOX_PRODUCERS_MAX);
  });

  it("go to the member, through the customer the membership names, in the language they joined in", () => {
    expect(OUTBOX.links).toMatchObject({ membership: "membership_id", period: "period_id", customer: "customer_id" });
    expect(OUTBOX.recipient).toMatchObject({ via: "customer_id", table: "customers", email: "email", language: { column: "language" } });
    // The outbox fills a message's customer from the row it is about: both rows name the member, and carry the language.
    expect(table("memberships").columns.map((c) => c.ref)).toEqual(expect.arrayContaining(["customer_id", "language"]));
    expect(table("memberships").columns.find((c) => c.ref === "language")!.rules).toEqual({ copy: { via: "customer_id", from: "language", mode: "always" } });
    expect(table("membership_periods").columns.find((c) => c.ref === "language")!.rules).toEqual({ copy: { via: "membership_id", from: "language", mode: "always" } });
    expect(table("messages").columns.map((c) => c.ref)).toEqual(expect.arrayContaining(["membership_id", "period_id"]));
  });

  it("are written in all eight languages, each with a subject, a heading and the link to the member's page", () => {
    for (const kind of MEMBER_KINDS) {
      const t = template(kind);
      expect(Object.keys(t.locales).sort(), kind).toEqual([...LOCALES].sort());
      expect(Object.keys(t.name).sort(), kind).toEqual([...LOCALES].sort());
      for (const tag of LOCALES) {
        const one = t.locales[tag]!;
        expect(one.subject.trim(), `${kind} ${tag}`).not.toBe("");
        expect(one.preheader.trim(), `${kind} ${tag}`).not.toBe("");
        expect(one.blocks.find((b) => b.id === "heading"), `${kind} ${tag}`).toBeDefined();
        const manage = one.blocks.find((b) => b.id === "manage")!;
        expect(manage.showWhen, `${kind} ${tag}`).toEqual({ var: "signInLink" });
        expect(manage.data["links"], `${kind} ${tag}`).toEqual([{ label: memberWords()[tag].manage, url: "{{signInLink}}" }]);
        // No short mark is left unexpanded.
        expect(JSON.stringify(one), `${kind} ${tag}`).not.toMatch(/\{[A-Z]+\}/);
      }
    }
  });

  it("translate every word, and keep each sentence's marks in every language", () => {
    const marks = (text: string) => [...text.matchAll(/\{[A-Z]+\}/g)].map((m) => m[0]).sort();
    for (const tag of LOCALES) {
      const words = memberWords()[tag] as unknown as Record<string, unknown>;
      for (const [key, english] of Object.entries(MEMBER_EN)) {
        if (typeof english !== "string") continue;
        const text = words[key] as string;
        expect(text.trim(), `${tag} ${key}`).not.toBe("");
        if (tag !== "en-US" && !/^(price|paid|changeFrom|changeTo)$/.test(key)) expect(text, `${tag} ${key}`).not.toBe(english);
        expect(marks(text), `${tag} ${key}`).toEqual(marks(english));
      }
      for (const kind of MEMBER_KINDS) expect((words["names"] as Record<string, string>)[kind], `${tag} ${kind}`).toBeTruthy();
    }
  });

  it("read only what the outbox fills: their links, one hop from them, the was columns kept, and the sender's own", () => {
    const own = /^(appName|signInLink|booking_url|pay_url|recipient\.first_name|practice\.[a-z0-9_]+|legal\.[a-z_.]+)$/;
    const columns = (ref: string) => new Set(table(ref).columns.map((c) => c.ref));
    for (const kind of MEMBER_KINDS) {
      const producer = PRODUCERS.find((p) => p.kind === kind)!;
      const was = new Set((producer["was"] as string[] | undefined) ?? []);
      for (const name of new Set([...placeholders(template(kind).locales), ...Object.values(template(kind).locales).flatMap((l) => l.blocks.map((b) => b.showWhen?.var ?? "signInLink"))])) {
        if (own.test(name) || name.startsWith("row.")) continue;
        const [head, second, third] = name.split(".");
        if (head === "was") {
          expect(was.has(second!), `${kind}: ${name}`).toBe(true);
          continue;
        }
        const linked = head === "membership" ? "memberships" : head === "period" ? "membership_periods" : head === "plan" ? "membership_plans" : null;
        expect(linked, `${kind}: ${name}`).not.toBeNull();
        if (columns(linked!).has(second!)) continue;
        // One hop through a link column: `membership.next_plan.name`.
        expect(columns(linked!).has(`${second!}_id`), `${kind}: ${name}`).toBe(true);
        expect(third, `${kind}: ${name}`).toBeDefined();
      }
      // A pay link only where the mail is about a period that is paid by it.
      if (placeholders(template(kind).locales).includes("pay_url")) expect(producer.link, kind).toBe("period_id");
    }
  });

  it("send a trial's sign-in link with the line that nothing joins by itself", () => {
    for (const kind of ["member_trial_soon", "member_trial_today", "member_trial_moved"]) {
      for (const tag of LOCALES) {
        const blocks = template(kind).locales[tag]!.blocks;
        const keep = blocks.findIndex((b) => b.id === "keep");
        expect(blocks[keep]!.data["url"], `${kind} ${tag}`).toBe("{{signInLink}}");
        expect(blocks[keep + 1]!.id, `${kind} ${tag}`).toBe("sign-in-first");
        expect(blocks[keep + 1]!.data["paras"], `${kind} ${tag}`).toEqual([memberWords()[tag].signInFirst]);
      }
    }
  });

  it("give a welcome the terms, the withdrawal information, the model form and an early start's record, which no edit removes", () => {
    const t = template("member_welcome");
    expect(t.mustCarry).toEqual(MUST_CARRY.member_welcome);
    expect(t.mustCarry).toEqual(expect.arrayContaining(["terms", "withdraw", "form", "early"]));
    for (const tag of LOCALES) {
      const ids = t.locales[tag]!.blocks.map((b) => b.id);
      for (const id of t.mustCarry!) expect(ids, `${tag} ${id}`).toContain(id);
      const early = t.locales[tag]!.blocks.find((b) => b.id === "early")!;
      expect(early.showWhen).toEqual({ var: "membership.early_asked" });
    }
    // Asked to start early: 1, else empty, so a condition reads it.
    expect(table("memberships").columns.find((c) => c.ref === "early_asked")!.rules).toEqual({ formula: { if: [{ eq: ["early_start", true] }, 1, { div: [1, 0] }] } });
  });

  it("tell a renewal by the days the studio set, a yearly plan's a month ahead at least", () => {
    const renewal = PRODUCERS.find((p) => p.kind === "member_renewal")!;
    expect(renewal["before"]).toMatchObject({ table: "memberships", at: "renews_at", lead: { memberships: "renewal" } });
  });

  it("tell a pay-link member's period by its own pay link, never a sign-up's first", () => {
    const due = PRODUCERS.find((p) => p.kind === "member_pay_due")!;
    const where = (due["onCreate"] as { where: { column: string; eq?: string; in?: string[] }[] }).where;
    expect(where).toContainEqual({ column: "way", eq: "link" });
    expect(where.find((w) => w.column === "member_status")!.in).not.toContain("pending");
    expect(template("member_pay_due").locales["en-US"]!.blocks.find((b) => b.id === "pay")!.data["url"]).toBe("{{pay_url}}");
  });

  it("leave a paid period's receipt to Adminium: one receipt per payment", () => {
    const periods = (PAYMENTS as unknown as { payables: { table: string; receipt: string }[] }).payables.find((p) => p.table === "membership_periods")!;
    expect(periods.receipt).toBe("engine");
    expect(MEMBER_KINDS.some((kind) => /receipt/.test(kind))).toBe(false);
  });

  it("ship in manifest.json as written", () => {
    const shipped = JSON.parse(manifestText()) as { emailTemplates: { key: string }[]; outbox: { kinds: Record<string, string> } };
    for (const kind of MEMBER_KINDS) {
      expect(shipped.emailTemplates.map((t) => t.key), kind).toContain(templateKey(kind));
      expect(shipped.outbox.kinds[kind], kind).toBe(templateKey(kind));
    }
  });
});
