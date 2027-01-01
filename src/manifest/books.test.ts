/** The daily takings, as declared: every state says what it is, no figure is anybody's to type, and the floor knows every word. */
import { describe, expect, it } from "vitest";

import { validateManifest } from "../testing/manifest/index.ts";
import { BOOKS } from "./books.ts";
import { manifestText } from "./build.ts";
import { ROLES } from "./roles.ts";
import { TABLES } from "./tables.ts";

const column = (table: string, ref: string) => TABLES.find((one) => one.ref === table)!.columns.find((one) => one.ref === ref) as (Record<string, unknown> & { enum?: string[]; hidden?: boolean }) | undefined;
type Limits = Record<string, { readable?: string[]; writable?: string[]; creatable?: string[] }>;

describe("the takings that go to the books", () => {
  it("says of every state of a visit, a sale and a member's payment what it is, once", () => {
    for (const entry of BOOKS.takings) {
      const said = [...entry.sold.when.in, ...("kept" in entry ? entry.kept! : []), ...entry.none];
      expect([entry.id, [...said].sort()]).toEqual([entry.id, [...column(entry.table, "state")!.enum!].sort()]);
    }
  });

  it("reads figures that nobody types and no screen shows", () => {
    for (const [table, ref] of [["bookings", "books_total"], ["bookings", "tax_rate"], ["bookings", "service_rate"], ["bookings", "books_net"], ["bookings", "books_tax"], ["purchases", "books_rate"], ["purchases", "books_tax"], ["membership_periods", "books_rate"], ["membership_periods", "books_tax"], ["payments", "went_elsewhere"]] as const) {
      expect([ref, column(table, ref)?.hidden]).toEqual([ref, true]);
      for (const role of ROLES as unknown as { key: string; limits?: Limits }[]) {
        const limits = role.limits?.[table];
        expect([role.key, ref, limits?.writable?.includes(ref) ?? false, limits?.creatable?.includes(ref) ?? false]).toEqual([role.key, ref, false, false]);
      }
    }
    const reads = (role: string, table: string) => (ROLES as unknown as { key: string; limits?: Limits }[]).find((one) => one.key === role)!.limits![table]!.readable!;
    for (const ref of ["books_total", "tax_rate", "service_rate", "books_net", "books_tax"]) expect(reads("specialist", "bookings")).not.toContain(ref);
    expect(reads("specialist", "services")).not.toContain("tax_rate");
  });

  it("says of every sale what its tax rate is, so that no owner is asked whether all of them have one", () => {
    expect(BOOKS.takings.map((entry) => [entry.id, entry.ownRate])).toEqual([["bookings", true], ["purchases", true], ["memberships", true]]);
  });

  it("is understood by the Adminium the app asks for, and by none before 0.4.33", () => {
    const shipped = JSON.parse(manifestText()) as Record<string, unknown> & { compatibility: Record<string, unknown> };
    const refused = (floor: string) => {
      const said = validateManifest({ ...shipped, compatibility: { ...shipped.compatibility, minAdminiumVersion: floor } });
      return said.ok ? [] : said.issues.map((one) => one.path).filter((path) => path.startsWith("books"));
    };
    expect(refused(String(shipped.compatibility["minAdminiumVersion"]))).toEqual([]);
    expect(refused("0.4.32")).toEqual(["books.takings.0.ownRate", "books.takings.1.ownRate", "books.takings.2.ownRate"]);
    expect(refused("0.4.22").sort()).toEqual(["books.takings.0.ownRate", "books.takings.0.unentered", "books.takings.1.ownRate", "books.takings.1.refunds.done", "books.takings.2.ownRate", "books.takings.2.refunds.done"]);
  });
});
