/**
 * THE BOOKS OF A STUDIO THAT CAME FROM AN EARLIER RELEASE, ON A BUILT ADMINIUM.
 *
 * Two days of takings on the published release (deposits, late and free cancels, visits done, gift cards, packs, members'
 * payments, and money given back of each), then the update in place to this build and a day more. The books are connected
 * after it, once from a day before those rows and once from a day after them:
 *
 *   from before  they hold each of those rows, on its own day, as the same trade on this build would;
 *   from after   nothing old comes in as new money or new income;
 *   the update   asks for no new yes to what guests may do, leaves the studio's online payments on, and its booking page
 *                takes bookings at once, with and without money, whatever was answered.
 *
 * On SQLite, Postgres and MySQL.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { connectBooks, Studio } from "./books.ts";
import { appBundle, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "./harness.ts";
import { ADD_ONS, ADMIN, num, retryKey, standUp, type Row, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the books' update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 420;

const [TUE, WED, THU, FRI] = ["2026-09-15", "2026-09-16", "2026-09-17", "2026-09-18"] as const;
const [CUT, COLOR, DEPOSIT] = [7800, 13500, 5000];

/** The last release, the last whose sales did not say what of them was a gift card, and the first with memberships; by the commits their tags name (a checkout without tags has them too). */
const FROM = [
  { version: "0.2.20", commit: "53f4eb6", start: TUE, entered: "yes" },
  { version: "0.2.17", commit: "2180540", start: THU, entered: "no" },
  { version: "0.2.13", commit: "4020c05", start: TUE, entered: "no" },
] as const;
const shipped = (commit: string, file: string) => execFileSync("git", ["-C", fileURLToPath(new URL("../..", import.meta.url)), "show", `${commit}:${file}`], { encoding: "utf8", maxBuffer: 64_000_000 });

describe.skipIf(why !== null)(`the books after an update${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      FROM.forEach(({ version, commit, start, entered }, turn) => {
        describe(`from ${version}, the books from ${start === TUE ? "before" : "after"} its rows`, () => {
          const [port, name] = [PORT_BASE + (index * FROM.length + turn) * PORTS_PER_ENGINE, `books_up_${String(turn)}`];
          let stand: Stand;
          let studio: Studio;
          let books: Awaited<ReturnType<typeof connectBooks>>;
          let member: unknown;
          const v: Record<string, unknown> = {};
          const paid: Record<string, unknown> = {};
          const sold: Record<string, { sale: unknown; payment: unknown }> = {};
          const visit = (id: unknown) => ({ booking_id: id });
          const switched = async () => ok(await stand.staff.get<{ data: { apps: { appKey: string; enabled: boolean }[] } }>("/api/v1/payments/apps")).data.apps.filter((one) => one.appKey === "bookings").map((one) => one.enabled);

          beforeAll(async () => {
            const manifest = shipped(commit, "manifest.json");
            expect((JSON.parse(manifest) as Row)["version"]).toBe(version);
            stand = await standUp(engine as Engine, port, name, { manifest, sampleText: shipped(commit, "seeds/bookings.sample.json") });
            studio = new Studio(stand, engine as Engine, port, name, TUE);
            await stand.patch("settings", (await stand.rows("settings"))[0]!["id"], { online_payments: "on" });
            ok(await stand.staff.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "bookings", enabled: true }));
          }, 900_000);
          afterAll(async () => {
            await stand?.server.stop();
          });

          it("two days on the published release", async () => {
            v["early"] = await studio.visit("Cut & Style", WED);
            for (const one of ["cash", "back", "unpaid"]) v[one] = await studio.visit("Cut & Style", THU);
            for (const one of ["ahead", "late", "free"]) v[one] = await studio.visit("Root Color", THU);
            v["card"] = await studio.visit("Root Color", THU, { ask_online: true });
            for (const one of ["ahead", "late", "free"]) paid[one] = await studio.online(visit(v[one]), DEPOSIT);
            studio.means({ online: 3 * DEPOSIT, open: 3 * DEPOSIT });
            await studio.take(visit(v["back"]), "cash", 5000);
            studio.means({ cash: 5000, open: 5000 });
            sold["card"] = await studio.sale({ card: 10000 }, "card", 10000);
            studio.means({ cards: 10000, card: 10000 });
            await studio.take(visit(v["card"]), "gift_card", 0, { card_code: await studio.codeOf(sold["card"].sale) });
            studio.means({ value: DEPOSIT, open: DEPOSIT });
            sold["pack"] = await studio.sale({ pack: "Glow Five" }, "online", 47500);
            studio.means({ packs: 47500, online: 47500 });
            sold["back"] = await studio.sale({ card: 5000 }, "cash", 5000);
            studio.means({ cards: 5000, cash: 5000 });
            member = await studio.member();
            const { payment } = await studio.period(member, "period", "online", 15000);
            studio.means({ memberships: 15000, online: 15000 });

            await studio.at(WED, "18:30");
            await studio.is(v["early"], "arrived", "done");
            await studio.take(visit(v["early"]), "cash", CUT);
            studio.means({ sales: CUT, cash: CUT });
            await studio.back(visit(v["early"]), "cash", 800);
            studio.means({ sales: -800, cash: -800 });
            await studio.back(visit(v["back"]), "cash", 2000);
            studio.means({ cash: -2000, open: -2000 });
            studio.service({ do: "there", payment: paid["ahead"], amount: "20.00" });
            studio.means({ online: -2000, open: -2000 });
            // One refund with a row of its own, one at the payment service alone, one written down by hand.
            studio.service({ do: "here", payment: sold["pack"].payment, amount: "100.00" });
            studio.means({ packs: -10000, online: -10000 });
            studio.service({ do: "there", payment, amount: "30.00" });
            studio.means({ memberships: -3000, online: -3000 });
            await studio.back({ purchase_id: sold["back"].sale }, "cash", 2000);
            studio.means({ cards: -2000, cash: -2000 });
            studio.service({ do: "there", payment: paid["free"], amount: "50.00" });
            studio.means({ online: -DEPOSIT, open: -DEPOSIT });
            await studio.cancelled(v["free"]);
            await studio.cancelled(v["late"], true);
          }, 600_000);

          it("the update asks for nothing guests may do, and the booking page takes bookings at once", async () => {
            const before = { payments: await stand.rows("payments"), visits: await stand.rows("bookings"), sales: await stand.rows("purchases") };
            const app = appBundle();
            expect([200, 201]).toContain((await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer)).status);
            const plan = ok(await stand.staff.post<{ plan: { installable: boolean; problems: unknown[]; checksum: string } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
            expect([plan.installable, plan.problems]).toEqual([true, []]);
            // From the last release: not a single yes. From older ones the yes that their own steps ask for.
            const said: Record<string, true> = version === "0.2.20" ? {} : { publicAccess: true, publicWider: true, roleGrants: true, roleTables: true };
            const reply = await stand.staff.post("/api/v1/apps/bookings/update", { planChecksum: plan.checksum, ...said });
            expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
            await stand.staff.signIn(ADMIN.email, ADMIN.password);
            expect(await switched()).toEqual([true]);

            const creates = Object.keys(stand.refs).filter((ref) => ref.startsWith("bookings_bookings") && JSON.stringify(stand.refs[ref]?.["actions"] ?? []) === '["create"]').sort((x, y) => Number(/_(\d+)$/.exec(x)?.[1] ?? 1) - Number(/_(\d+)$/.exec(y)?.[1] ?? 1));
            const services = await stand.rows("services");
            const asks = { "Cut & Style": [creates[0]!, "2026-10-13"], "Root Color": [creates[1]!, "2026-10-14"] } as const;
            const guest = await stand.rehearsing();
            for (const [service, [entry, day]] of Object.entries(asks)) {
              const made = await guest.create(entry, { values: { service_id: services.find((one) => one["name"] === service)!["id"], starts_at: new Date(`${day}T09:00:00-07:00`).toISOString(), name: "Gus Guest", email: `gus.${String(turn)}.${engine}@lumen-guests.dev`, language: "en-US", channel: "page", client_key: retryKey("up") } });
              expect([service, made.status], JSON.stringify(made.body).slice(0, 500)).toEqual([service, 201]);
            }
            ok(await stand.staff.put("/api/v1/payments/rehearsal", { on: false }));

            // Every row from before says what it said, and what the books read of it.
            const same = (rows: Row[], columns: string[]) => rows.map((row) => [String(row["id"]), ...columns.map((column) => (typeof row[column] === "number" || /^-?\d+(\.\d+)?$/.test(String(row[column])) ? num(row[column]) : (row[column] ?? null)))]);
            const old = (rows: Row[], were: Row[]) => rows.filter((row) => were.some((one) => String(one["id"]) === String(row["id"])));
            const now = { payments: await stand.rows("payments"), visits: old(await stand.rows("bookings"), before.visits), sales: await stand.rows("purchases") };
            expect(same(old(now.payments, before.payments), ["amount", "method", "paid_at", "refunded"])).toEqual(same(before.payments, ["amount", "method", "paid_at", "refunded"]));
            expect(same(now.visits, ["net_price", "paid", "refunded", "done_at"])).toEqual(same(before.visits, ["net_price", "paid", "refunded", "done_at"]));
            expect(same(now.sales, ["total", "paid_at"])).toEqual(same(before.sales, ["total", "paid_at"]));
            for (const row of now.visits) {
              const taken = now.payments.filter((one) => String(one["booking_id"]) === String(row["id"]) && one["kind"] === "taken").reduce((sum, one) => sum + num(one["amount"]), 0);
              expect([row["id"], num(row["books_total"])]).toEqual([row["id"], Math.max(num(row["net_price"]), Number(taken.toFixed(2)))]);
            }
            const refunds = await stand.rows("purchase_refunds");
            for (const row of now.payments) {
              const rows = refunds.filter((one) => String(one["payment_id"]) === String(row["id"])).reduce((sum, one) => sum + num(one["counted"]), 0);
              expect([row["id"], num(row["went_elsewhere"])]).toEqual([row["id"], (row["payment_ref"] ?? null) === null || (row["provider"] ?? null) === null ? num(row["refunded"]) : Math.max(0, num(row["refunded"]) - rows)]);
            }
          }, 300_000);

          it("the day after, the books hold those rows on their own days, or none of them", async () => {
            await studio.at(THU, "18:30");
            // Income of a visit cancelled late has no day of its own: it stands on the day the books first look.
            if (start === TUE) studio.isFound(v["late"], { sales: DEPOSIT, open: -DEPOSIT });
            // The free cancel changes nothing in the books, but is looked at like any change.
            if (start === TUE) studio.isFound(v["free"], {});
            // Part of a gift card's price went back, and the card kept its value: apart only where the books know of it.
            if (start === TUE) studio.cardsApart = 2000;
            books = await connectBooks(stand, start, { entered, corrections: true });
            await studio.is(v["cash"], "arrived", "done");
            await studio.take(visit(v["cash"]), "cash", CUT);
            studio.means({ sales: CUT, cash: CUT });
            await studio.is(v["ahead"], "arrived", "done");
            await studio.take(visit(v["ahead"]), "card", COLOR - 3000);
            studio.means({ sales: COLOR, card: COLOR - 3000, open: -3000 });
            await studio.is(v["back"], "arrived", "done");
            await studio.take(visit(v["back"]), "cash", CUT - 3000);
            studio.means({ sales: CUT, cash: CUT - 3000, open: -3000 });
            await studio.is(v["card"], "arrived", "done");
            await studio.take(visit(v["card"]), "card", COLOR - DEPOSIT);
            studio.means({ sales: COLOR, card: COLOR - DEPOSIT, open: -DEPOSIT });
            // A visit with no payment written down: owed where every payment is entered, else the books leave it out and say so.
            await studio.is(v["unpaid"], "arrived", "done");
            if (entered === "yes") studio.means({ sales: CUT, open: -CUT });
            await studio.period(member, "fee", "cash", 4000);
            studio.means({ memberships: 4000, cash: 4000 });
            await studio.at(FRI, "09:00");
            await books.agree(studio, THU, `${version}, Thursday`);
            const { apps } = await books.proof(THU);
            // Said of the studio's own rows; Offers' gift cards have none.
            expect(apps.map((one) => one.whole["unentered"]!.count)).toEqual([entered === "yes" ? 0 : 1, 0]);
          }, 900_000);

          it("and a week on nothing old has come in", async () => {
            for (const [day, time] of [["2026-09-18", "18:00"], ["2026-09-21", "09:00"], ["2026-09-24", "09:00"], ["2026-09-24", "10:10"]] as const) {
              await studio.at(day, time);
              await new Promise((next) => setTimeout(next, 12_000));
            }
            await books.agree(studio, "2026-09-23", `${version}, a week on`);
            await books.settled(studio, version);
          }, 600_000);
        });
      });
    });
  });
});
