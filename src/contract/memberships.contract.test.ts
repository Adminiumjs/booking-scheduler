/**
 * LUMEN'S MEMBERSHIPS ON A BUILT ADMINIUM (0.4.0-rc.14).
 *
 * On SQLite, Postgres and MySQL, against the Adminium under test:
 *
 *   A. a new install, its sample added, memberships switched on for free trials without a card, with credits:
 *      1. the guest pages offer the sample's plans, a free trial, and say that the trial gives classes;
 *      2. a signed-in guest starts a trial: Adminium writes the studio's member row and one trial period, paid and
 *         worth nothing, and "Your membership" reads the trial, its end and that it may be cancelled;
 *      3. a second trial for the same person is refused as used;
 *      4. the guest cancels the trial, and it stops renewing.
 *
 *   B. a studio on the last release (0.2.12), updated in place to this build:
 *      1. the update asks first to let the owner read Offers' member groups, and to show visitors which services are
 *         for members, and skips no rule;
 *      2. every booking stays; the membership tables are there and empty, and memberships are off until the studio
 *         switches them on.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { LumenDoor, type Served } from "../customer/door.ts";
import { appBundle, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { MANIFEST_TEXT } from "./release.ts";
import { ADD_ONS, ADMIN, inbox, standUp, type Row, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the memberships contract must run here, and cannot: ${why}`);
vi.setConfig({ testTimeout: 240_000 });
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 430;
const REPO = fileURLToPath(new URL("../..", import.meta.url));

/** The last release, before memberships, and the commit `v0.2.12` names (a checkout without tags has it too). */
const LAST = "0.2.12";
const LAST_COMMIT = "e527f9d";
const NEXT = (JSON.parse(MANIFEST_TEXT) as { version: string }).version;
const shipped = (file: string) => execFileSync("git", ["-C", REPO, "show", `${LAST_COMMIT}:${file}`], { encoding: "utf8", maxBuffer: 64_000_000 });

const isCodeMail = (mail: { text: string }) => /\b\d{6}\b/.test(mail.text);

interface TablesReply {
  data: { tables: { settings: { id: string; version: number; appKey: string; enabled: boolean }; trialCredits: boolean }[] };
}

/** The studio's member table, as Studio's Memberships tab reads it. */
async function membersTable(stand: Stand) {
  const tables = ok(await stand.staff.get<TablesReply>("/api/v1/payments/memberships")).data.tables.filter((t) => t.settings.appKey === "bookings");
  expect(tables.length).toBe(1);
  return tables[0]!;
}

describe.skipIf(why !== null)(`memberships${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const ports = PORT_BASE + index * 2 * PORTS_PER_ENGINE;

      describe("A. a new install, its sample added, free trials with classes", () => {
        let stand: Stand;
        let served: Served;
        const email = `mia.${engine}@lumen-guests.dev`;

        let door: LumenDoor;

        beforeAll(async () => {
          stand = await standUp(engine as Engine, ports, "members");
          ok(await stand.staff.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "bookings", enabled: true }));
          const table = await membersTable(stand);
          expect([table.settings.enabled, table.trialCredits]).toEqual([false, true]);
          const on = await stand.staff.patch<{ data: { enabled: boolean; trialCredits: boolean } }>("/api/v1/payments/memberships/settings", {
            id: table.settings.id,
            version: table.settings.version,
            change: { enabled: true, failedRule: "lock", ways: ["trial"], trialsOn: true, trialsNeedCard: false, trialCredits: true },
          });
          expect(on.status, JSON.stringify(on.body).slice(0, 800)).toBe(200);
          expect([on.body.data.enabled, on.body.data.trialCredits]).toEqual([true, true]);
          const doc = ok(await new Caller(stand.server.base).get<Record<string, unknown>>("/apps/bookings/customer/surface-config.json"));
          served = {
            baseUrl: stand.server.base,
            publishableKey: stand.studioKey,
            publicKeys: doc["publicKeys"] as Record<string, string>,
            tables: doc["tables"] as Record<string, string>,
            addOns: doc["addOns"] as Record<string, { present?: boolean }>,
          };
          // A sign-up is a test one only while somebody who manages payments rehearses it: no live service stands here.
          const rehearsal = (await stand.rehearsing()) as unknown as { rehearsal: { cookie: string; csrf: string } };
          const fetcher: typeof fetch = (input, init) => {
            const headers = new Headers(init?.headers);
            headers.set("origin", stand.server.base);
            headers.set("cookie", rehearsal.rehearsal.cookie);
            return fetch(input, { ...init, headers });
          };
          door = new LumenDoor({ ...served, baseUrl: stand.server.base, rehearsalToken: rehearsal.rehearsal.csrf }, { fetch: fetcher });
          // The sample's plans have no trial: the studio gives its first one a week.
          const first = (await stand.rows("membership_plans")).find((p) => p["name"] === "Movement Four")!;
          await stand.patch("membership_plans", first["id"], { trial_days: 7 });
          // Known to the studio, so a sign-in code is mailed to them.
          await stand.create("customers", { name: "Mia Member", email, language: "en-US" });
        }, 900_000);

        afterAll(async () => {
          await stand?.server.stop();
        });

        it("offers the sample's plans, a free trial, and that the trial gives classes", async () => {
          const members = door.memberships();
          expect(members, "the public client has memberships").not.toBeNull();
          const offer = await members!.offer();
          const own = await stand.rows("membership_plans");
          expect(offer.plans.map((p) => p.name).sort()).toEqual(own.filter((p) => p["active"] === true || Number(p["active"]) === 1).map((p) => String(p["name"])).sort());
          expect(offer.plans.length).toBeGreaterThan(0);
          expect([offer.ways.trial, offer.ways.provider, offer.ways.link, offer.ways.trialCredits]).toEqual([true, false, false, true]);
        });

        it("starts a trial for a signed-in guest: the member row, a trial period worth nothing, and Your membership", async () => {
          const before = (await inbox(stand.server)).length;
          await door.requestSignIn(email, "en-US");
          const mail = await until(async () => (await inbox(stand.server)).slice(before).find((m) => m.to.includes(email) && isCodeMail(m)), `the code for ${email}`, 90_000);
          expect((await door.verifySignIn(email, /\b(\d{6})\b/.exec(mail.text)![1]!)).ok).toBe(true);

          const members = door.memberships()!;
          const plan = (await members.offer()).plans.find((p) => (p.trialDays ?? 0) > 0);
          expect(plan, "a sample plan with trial days").toBeTruthy();
          // The terms the page showed, accepted as the join step accepts them.
          const version = (await door.legalTexts())?.version;
          const started = await members.start({ plan: plan!.key, way: "trial", locale: "en-US", legal: { version: String(version ?? 0), earlyStart: false } });
          expect(started.next).toBe("trialing");

          const rows = await stand.rows("memberships");
          expect(rows.map((r) => r["status"])).toEqual(["trial"]);
          const periods = (await stand.rows("membership_periods")).filter((p) => String(p["membership_id"]) === String(rows[0]!["id"]));
          expect(periods.map((p) => [p["kind"], p["state"], Number(p["amount"])])).toEqual([["trial", "paid", 0]]);

          const mine = await members.mine();
          expect(mine.member).toBe(true);
          const one = mine.memberships[0]!;
          expect([one.status, one.plan, one.trialEndsAt !== null, one.service ?? null]).toEqual(["trialing", plan!.key, true, null]);
          expect(one.actions).toContain("cancel");
        });

        it("refuses a second free trial to the same person", async () => {
          const members = door.memberships()!;
          const plan = (await members.offer()).plans.find((p) => (p.trialDays ?? 0) > 0)!;
          const version = (await door.legalTexts())?.version;
          const refused = await members.start({ plan: plan.key, way: "trial", locale: "en-US", legal: { version: String(version ?? 0), earlyStart: false } }).then(
            () => null,
            (error: unknown) => error as { code?: string; params?: Record<string, unknown> },
          );
          expect(refused?.code).toBe("PUBLIC_MEMBERSHIP_REFUSED");
          expect(["trial-used", "already-a-member"]).toContain(refused?.params?.["reason"]);
        });

        it("cancels the trial at the guest's word, and it stops renewing", async () => {
          const members = door.memberships()!;
          const one = (await members.mine()).memberships[0]!;
          await members.cancel(one.id, { locale: "en-US" });
          const after = (await members.mine()).memberships.find((m) => m.id === one.id);
          // A trial without a card runs to its last day, and ends there: it may still be taken back until then.
          expect(after === undefined || ["cancelling", "ended"].includes(after.status) || (after.status === "trialing" && after.endsAt === after.trialEndsAt && after.actions.includes("undo-cancel")), JSON.stringify(after)).toBe(true);
          expect(after?.actions ?? []).not.toContain("cancel");
        });
      });

      describe(`B. a studio on ${LAST}, updated in place to this build`, () => {
        let stand: Stand;
        let bookings: Row[];

        beforeAll(async () => {
          const manifest = shipped("manifest.json");
          expect((JSON.parse(manifest) as Row)["version"]).toBe(LAST);
          stand = await standUp(engine as Engine, ports + PORTS_PER_ENGINE, "members_update", { manifest, sampleText: shipped("seeds/bookings.sample.json") });
          bookings = await stand.rows("bookings");
          expect(bookings.length).toBeGreaterThan(0);
        }, 900_000);

        afterAll(async () => {
          await stand?.server.stop();
        });

        it("asks to let the owner read the member groups and to show which services are for members, and skips no rule", async () => {
          const next = appBundle({ manifest: MANIFEST_TEXT });
          expect(next.version).toBe(NEXT);
          ok(await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(next.integrity)}`, next.buffer));
          const plan = ok(await stand.staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: "bookings", version: NEXT, connectionId: stand.connectionId })).plan;
          expect([plan.installable, plan.problems], JSON.stringify(plan).slice(0, 2000)).toEqual([true, []]);
          const where = `/api/v1/apps/bookings/update?connectionId=${encodeURIComponent(stand.connectionId)}`;
          const tables = await stand.staff.post(where, { planChecksum: plan.checksum, publicAccess: true, roleGrants: true });
          expect([tables.status, tables.details["reason"]], JSON.stringify(tables.body).slice(0, 1500)).toEqual([422, "ROLE_TABLES_WIDER"]);
          expect((tables.details["roleTables"] as { addOn: string; table: string }[]).map((t) => `${t.addOn}.${t.table}`)).toEqual(["offers.groups"]);
          const asked = await stand.staff.post(where, { planChecksum: plan.checksum, publicAccess: true, roleGrants: true, roleTables: true });
          expect([asked.status, asked.details["reason"]], JSON.stringify(asked.body).slice(0, 1500)).toEqual([422, "PUBLIC_WIDER"]);
          expect(((asked.details["publicWider"] ?? []) as { columns: string[] }[]).flatMap((w) => w.columns)).toContain("members_only");
          const updated = await stand.staff.post<{ from: string; to: string; app: { rules?: { skipped: unknown[] } } }>(where, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleGrants: true, roleTables: true });
          expect(updated.status, JSON.stringify(updated.body).slice(0, 1500)).toBe(200);
          expect([updated.body.from, updated.body.to]).toEqual([LAST, NEXT]);
          expect(JSON.stringify(updated.body.app.rules?.skipped ?? [])).toBe("[]");
        });

        it("keeps every booking, makes the membership tables empty, and leaves memberships off", async () => {
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          expect((await stand.rows("bookings")).map((b) => b["id"]).sort()).toEqual(bookings.map((b) => b["id"]).sort());
          for (const table of ["membership_plans", "plan_services", "memberships", "membership_periods"]) expect(await stand.rows(table), table).toEqual([]);
          expect((await membersTable(stand)).settings.enabled).toBe(false);
        });
      });
    });
  });
});
