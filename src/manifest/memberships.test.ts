/**
 * Memberships, as the manifest carries them: the plans, the member rows and the periods Adminium mirrors, the period's
 * payable, what a paid period gives through Offers, the members' door, and who may do what.
 */
import { describe, expect, it } from "vitest";

import { ADD_ONS } from "./add-ons.ts";
import { manifestText } from "./build.ts";
import { MEMBERSHIP_RETURN, MEMBERSHIPS } from "./memberships.ts";
import { PAYMENTS } from "./payments.ts";
import { PLAN_SELECT, PUBLIC_ACCESS } from "./public.ts";
import { ROLES } from "./roles.ts";
import { MEMBER_STATUSES, PERIOD_STATES, TABLES } from "./tables.ts";
import { validateManifest } from "../testing/manifest/index.ts";

type Column = { ref: string; type: string; enum?: string[]; nullable?: boolean; rules?: Record<string, unknown> };
type Posting = { id: string; into: { addOn: string; ledger: string; action: string }; only?: unknown; post: { on: Record<string, unknown> }; reverse?: { on: Record<string, unknown> }; map: Record<string, unknown> };
const table = (ref: string) => TABLES.find((t) => t.ref === ref)! as unknown as { ref: string; columns: Column[]; postings?: Posting[] };
const column = (ref: string, name: string) => table(ref).columns.find((c) => c.ref === name);
type Entry = Record<string, unknown> & { table: string; methods: string[]; select?: string[]; writable?: string[] };
const ENTRIES = PUBLIC_ACCESS as unknown as Entry[];
const WORD = MEMBERSHIPS[0]!;

/** Every column of the member rows and the periods that Adminium writes. */
const ENGINE_COLUMNS = {
  memberships: [...Object.values(WORD.member).flatMap((v) => (typeof v === "string" ? [v] : "column" in v ? [v.column] : Object.values(v)))],
  membership_periods: [...Object.values(WORD.periods).flatMap((v) => (typeof v === "string" ? [v] : typeof v === "object" ? [v.column] : []))],
};

describe("the memberships word", () => {
  const shipped = JSON.parse(manifestText()) as Record<string, unknown> & { compatibility: Record<string, unknown> };

  it("validates, and is refused at a floor older than the release that sells memberships", () => {
    expect(validateManifest(shipped).ok).toBe(true);
    const older = validateManifest({ ...shipped, compatibility: { ...shipped.compatibility, minAdminiumVersion: "0.4.0-rc.12" } });
    expect(older.ok ? [] : older.issues.map((i) => JSON.stringify(i.path))).toContainEqual('"memberships"');
  });

  it("names every status Adminium knows by a value the member row holds, each once", () => {
    const values = Object.values(WORD.member.status.values);
    expect(new Set(values).size).toBe(values.length);
    expect([...values].sort()).toEqual(Object.keys(MEMBER_STATUSES).sort());
    expect(column("memberships", "status")!.enum!.sort()).toEqual(Object.keys(MEMBER_STATUSES).sort());
    expect(column("membership_periods", "state")!.enum!.sort()).toEqual(Object.keys(PERIOD_STATES).sort());
  });

  it("brings a member back to their membership page", () => {
    expect(WORD.returnTo).toBe(MEMBERSHIP_RETURN);
    expect(MEMBERSHIP_RETURN).toBe("/membership");
  });
});

describe("a membership's period, paid", () => {
  const payable = PAYMENTS.payables.find((p) => p.table === "membership_periods")! as unknown as Record<string, unknown>;

  it("is payable while due, at once and never later, its receipt Adminium's, its refunds rows like a sale's", () => {
    expect(payable["payableWhen"]).toEqual([{ column: "state", eq: "due" }]);
    expect(payable["status"]).toEqual({ column: "state", paid: "paid", refunded: "refunded", from: ["due"] });
    expect([payable["instantOnly"], payable["receipt"], payable["returnTo"]]).toEqual([true, "engine", "/membership"]);
    const purchases = PAYMENTS.payables.find((p) => p.table === "purchases")! as unknown as Record<string, unknown>;
    expect(payable["refunds"]).toEqual(purchases["refunds"]);
    // A period is never cancelled here: Adminium voids it.
    expect(payable["refundOn"]).toBeUndefined();
    expect(column("payments", "period_id")?.nullable).toBe(true);
  });
});

describe("what a paid period gives", () => {
  const postings = table("membership_periods").postings!;

  it("makes a pack of the plan's credits, proved, quiet, worth nothing, ending on the period's last day", () => {
    const makes = postings.filter((p) => p.into.action === "sell-pack");
    expect(makes.map((p) => p.id)).toEqual(["credits", "credits-category"]);
    for (const make of makes) {
      expect(make.into).toEqual({ addOn: "offers", ledger: "value", action: "sell-pack" });
      expect(make.post.on).toEqual({ column: "credited", in: [1] });
      expect([make.map["amount"], make.map["proved"], make.map["tax_later"], make.map["quiet"]]).toEqual([{ value: 0 }, { value: true }, { value: false }, { value: true }]);
      expect([make.map["uses"], make.map["valid_until"], make.map["holder_email"]]).toEqual(["pack_uses", "ends_on", "holder_email"]);
    }
    // Each pack is for one service or one category, as Offers' packs are.
    expect(makes.map((p) => p.map["what"])).toEqual([{ value: "item" }, { value: "category" }]);
  });

  it("reads each period's credits from the plan Adminium names on it, an upgrade's from the plan held before too", () => {
    expect((MEMBERSHIPS[0]!.periods as Record<string, unknown>)["plan"]).toBe("plan_id");
    expect(column("membership_periods", "plan_id")?.nullable).toBe(true);
    for (const name of ["plan_name", "credits", "credits_for", "credits_service_id", "credits_category_id"]) expect(column("membership_periods", name)?.rules?.["copy"], name).toMatchObject({ via: "plan_id" });
    expect(column("membership_periods", "held_credits")?.rules?.["copy"]).toMatchObject({ via: "membership_id", from: "credits" });
    const uses = JSON.stringify(column("membership_periods", "pack_uses")!.rules!["formula"]);
    expect(uses).toContain('"held_credits"');
  });

  it("takes the pack back, used or not, when the period's money goes back or a dispute is lost", () => {
    const recall = postings.find((p) => p.into.action === "recall-pack")!;
    expect(recall.post.on).toEqual({ column: "state", in: ["refunded"], from: ["paid", "disputed"] });
    expect(recall.map).toEqual({ sale: { row: true }, even_if_used: { value: true } });
  });

  it("gives a pack only for credits: none for an unlimited plan, a joining fee, or a change down", () => {
    // Only a period or a change up gives credits; anything else is nothing, so no pack posts.
    const uses = JSON.stringify(column("membership_periods", "pack_uses")!.rules!["formula"]);
    expect(uses).toContain('{"eq":["kind","period"]}');
    expect(uses).toContain('{"eq":["kind","difference"]}');
    expect(uses).not.toContain('"fee"');
    expect(column("membership_plans", "credits")?.nullable).toBe(true);
    for (const make of postings.filter((p) => p.into.action === "sell-pack")) expect(JSON.stringify(make.only)).toContain("pack_route");
  });

  it("keeps a bought pack's days on the sale, so a pack that lasts so long says so", () => {
    for (const p of (table("purchase_lines").postings ?? []).filter((x) => x.into.action === "sell-pack")) expect(p.map["valid_days"]).toBe("pack_valid_days");
  });

  it("keeps a member in the plan's member price group only while the plan names one", () => {
    const [member] = table("memberships").postings!;
    expect(member!.into).toEqual({ addOn: "offers", ledger: "value", action: "group-member" });
    expect(member!.only).toEqual({ column: "offers_group", set: true });
    expect(member!.map).toEqual({ group: "offers_group", email: "email" });
  });
});

describe("the members' door", () => {
  const door = ENTRIES.find((e) => e.table === "bookings" && (e["defaults"] as Record<string, unknown> | undefined)?.["door"] === "member")!;

  it("opens a members-only service to a signed-in member whose plan covers it", () => {
    expect(door["holds"]).toEqual({ membership: { table: "memberships", cover: { table: "plan_services", plan: "plan_id", column: "service_id", row: "service_id" } } });
    expect(door["claim"]).toBeUndefined();
    expect(ENTRIES.filter((e) => e["holds"] !== undefined)).toEqual([door]);
  });

  it("serves the plans on sale and what they cover, never a plan's Offers group", () => {
    const plans = ENTRIES.find((e) => e.table === "membership_plans")!;
    expect(plans.methods).toEqual(["GET"]);
    expect(PLAN_SELECT).not.toContain("offers_group");
    expect(ENTRIES.find((e) => e.table === "plan_services")!.methods).toEqual(["GET"]);
  });

  it("lets a member read only their own membership rows and those rows' periods, never write one", () => {
    const own = ENTRIES.filter((e) => e.table === "memberships");
    expect(own).toHaveLength(1);
    expect(own[0]!.methods).toEqual(["GET"]);
    expect(own[0]!["claimedBy"]).toEqual({ table: "customers", column: "customer_id" });
    expect(own[0]!["level"]).toBe("verified");
    // Never the address, the legal columns or the studio's note.
    expect(own[0]!["select"]).toEqual(["id", "plan_id", "status"]);
    const periods = ENTRIES.filter((e) => e.table === "membership_periods");
    expect(periods).toHaveLength(1);
    expect(periods[0]!.methods).toEqual(["GET"]);
    expect(periods[0]!["visibleWith"]).toEqual({ table: "memberships", via: "membership_id" });
    expect(periods[0]!["select"]).not.toContain("holder_email");
  });
});

describe("who may do what", () => {
  it("lets no role write a column Adminium writes, nor make or delete a member or a period", () => {
    for (const role of ROLES) {
      expect(role.permissions.filter((p) => /@(memberships|membership_periods):(create|delete)$/.test(p)), role.key).toEqual([]);
      expect(role.permissions.filter((p) => /@membership_periods:update$/.test(p)), role.key).toEqual([]);
      const limits = (role as unknown as { limits?: Record<string, { writable?: string[] } | undefined> }).limits?.["memberships"];
      if (role.permissions.some((p) => p.endsWith("@memberships:update"))) expect(limits?.writable, role.key).toEqual(["staff_note"]);
      for (const name of ENGINE_COLUMNS.memberships) expect(limits?.writable ?? [], role.key).not.toContain(name);
    }
    expect(ENGINE_COLUMNS.membership_periods).toContain("state");
  });

  it("gives the front desk and the owner the member panel, and the specialist nothing of it", () => {
    const by = (key: string) => ROLES.find((r) => r.key === key)!.permissions;
    expect(by("owner")).toContain("memberships:@:manage");
    expect(by("front-desk")).toContain("memberships:@:manage");
    expect(by("specialist").filter((p) => /member|plan/.test(p))).toEqual([]);
  });

  it("needs Offers for credits and member prices, and suggests the payment add-ons that bill every period", () => {
    expect(ADD_ONS.features).toContainEqual(expect.objectContaining({ id: "memberships", requires: ["offers"] }));
    expect(ADD_ONS.suggests.map((s) => s.key)).toEqual(expect.arrayContaining(["offers", "payments-stripe", "payments-paypal"]));
  });
});
