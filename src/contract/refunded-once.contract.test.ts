/**
 * MONEY GIVEN BACK OF A SALE COUNTS ONCE, ON A BUILT ADMINIUM.
 *
 * A refund of a sale made here leaves a row of its own, and Adminium also writes all that went back onto the payment
 * (`refunded`), with what the payment service or the customer's bank gave back. Up to 0.2.18 the two were added up: a
 * sale refunded in full read as less than nothing. An older release is installed, its sales are refunded each way with
 * the figures Adminium writes, and it is updated in place: every one of them is right at once, with nothing asked of
 * anybody, and stays right after the next refund. On SQLite, Postgres and MySQL.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { appBundle, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "./harness.ts";
import { ADD_ONS, ADMIN, num, standUp, type Row, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the refunds contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 340;

/** The last release and the first with memberships, by the commits their tags name (a checkout without tags has them too). */
const FROM = [
  ["0.2.18", "3df3387"],
  ["0.2.13", "4020c05"],
] as const;
const shipped = (commit: string, file: string) => execFileSync("git", ["-C", fileURLToPath(new URL("../..", import.meta.url)), "show", `${commit}:${file}`], { encoding: "utf8", maxBuffer: 64_000_000 });

/** Of a sale of 50: the refunds made here, all Adminium says is done, and what really went back. */
const SALES = [
  { name: "nothing back", here: [], done: 0, back: 0 },
  { name: "all of it, here", here: [50], done: 50, back: 50 },
  { name: "in parts, here", here: [20, 10], done: 30, back: 30 },
  { name: "at the payment service", here: [], done: 20, back: 20 },
  { name: "here and at the payment service", here: [20], done: 35, back: 35 },
  { name: "here, still on its way", here: [20], done: 0, back: 20 },
] as const;

describe.skipIf(why !== null)(`money given back of a sale counts once${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      FROM.forEach(([version, commit], turn) => {
        describe(`updated from ${version}`, () => {
          let stand: Stand;
          let pack = "";
          let ida: unknown;
          const made = new Map<string, { sale: unknown; payment: unknown }>();
          const refund = (payment: unknown, amount: number) => stand.create("purchase_refunds", { payment_id: payment, amount: amount.toFixed(2) });
          const done = (payment: unknown, amount: number) => stand.patch("payments", payment, { refunded: amount.toFixed(2) });
          const sell = async (): Promise<{ sale: unknown; payment: unknown }> => {
            const sale = (await stand.create("purchases", { buyer_name: "Ida Back", buyer_email: "ida.back@lumen-guests.dev", customer_id: ida, language: "en-US" }))["id"];
            await stand.create("purchase_lines", { purchase_id: sale, kind: "pack", pack_id: pack });
            // Taken in cash, so no payment service is asked: the columns under test are the same for every method.
            const payment = (await stand.create("payments", { purchase_id: sale, kind: "taken", method: "cash", amount: "50.00" }))["id"];
            return { sale, payment };
          };
          /** What the payment and its sale say: kept, given back; paid, given back, still to pay. */
          const says = async ({ sale, payment }: { sale: unknown; payment: unknown }): Promise<number[]> => {
            const [paid, sold]: [Row, Row] = [await stand.row("payments", payment), await stand.row("purchases", sale)];
            return [num(paid["kept"]), num(paid["returned"]), num(sold["paid"]), num(sold["refunded"]), num(sold["due"])];
          };
          const right = (back: number) => [50 - back, back, 50 - back, back, back];

          beforeAll(async () => {
            const manifest = shipped(commit, "manifest.json");
            expect((JSON.parse(manifest) as Row)["version"]).toBe(version);
            stand = await standUp(engine as Engine, PORT_BASE + (index * FROM.length + turn) * PORTS_PER_ENGINE, `refunded_once_${String(turn)}`, { manifest, sample: false });
            ida = (await stand.create("customers", { name: "Ida Back", email: "ida.back@lumen-guests.dev", language: "en-US" }))["id"];
            const category = (await stand.create("categories", { name: "Hair" }))["id"];
            pack = String((await stand.create("pack_products", { name: "Five", price: "50.00", what: "category", category_id: category, uses: 5 }))["id"]);
            for (const one of SALES) {
              const at = await sell();
              for (const amount of one.here) await refund(at.payment, amount);
              if (one.done > 0) await done(at.payment, one.done);
              made.set(one.name, at);
            }
          }, 900_000);
          afterAll(async () => {
            await stand?.server.stop();
          });

          it("took a refund made here off twice, before the update", async () => {
            expect(await says(made.get("all of it, here")!)).toEqual([-50, 100, -50, 100, 100]);
            expect(await says(made.get("at the payment service")!)).toEqual(right(20));
          }, 60_000);

          it("is right at once after it, for every sale from before, and nothing was switched off", async () => {
            const app = appBundle();
            const switched = async () => ok(await stand.staff.get<{ data: { apps: { appKey: string; enabled: boolean }[] } }>("/api/v1/payments/apps")).data.apps.filter((one) => one.appKey === "bookings").map((one) => one.enabled);
            ok(await stand.staff.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "bookings", enabled: true }));
            const before = await switched();
            expect(before).toEqual([true]);
            expect([200, 201]).toContain((await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer)).status);
            const plan = ok(await stand.staff.post<{ plan: { installable: boolean; problems: unknown[]; checksum: string } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
            expect([plan.installable, plan.problems]).toEqual([true, []]);
            const said: Record<string, true> = {};
            for (let asked = 0; ; asked += 1) {
              const reply = await stand.staff.post("/api/v1/apps/bookings/update", { planChecksum: plan.checksum, publicAccess: true, ...said });
              if (reply.status === 200) break;
              const answer = { ROLE_GRANTS_ADDED: "roleGrants", ROLE_TABLES_WIDER: "roleTables", PUBLIC_WIDER: "publicWider" }[String(reply.details["reason"])];
              expect(answer !== undefined && asked < 4, JSON.stringify(reply.body).slice(0, 1500)).toBe(true);
              said[answer!] = true;
            }
            await stand.staff.signIn(ADMIN.email, ADMIN.password);
            for (const one of SALES) expect([one.name, await says(made.get(one.name)!)]).toEqual([one.name, right(one.back)]);
            // From the last release, the payments stay on. (Up to 0.2.17 the way a payment is taken was written another way.)
            if (version === "0.2.18") expect(await switched()).toEqual(before);
          }, 300_000);

          it("stays right after the next refund, here or at the payment service", async () => {
            const [service, here, both] = [made.get("at the payment service")!, made.get("in parts, here")!, made.get("here and at the payment service")!];
            await refund(service.payment, 25);
            await done(service.payment, 45);
            expect(await says(service)).toEqual(right(45));
            await done(here.payment, 50);
            expect(await says(here)).toEqual(right(50));
            await refund(both.payment, 15);
            await done(both.payment, 50);
            expect(await says(both)).toEqual(right(50));
            // A new sale, as every one from now on.
            const next = await sell();
            await refund(next.payment, 50);
            expect(await says(next)).toEqual(right(50));
            await done(next.payment, 50);
            expect(await says(next)).toEqual(right(50));
          }, 120_000);
        });
      });
    });
  });
});
