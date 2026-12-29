/**
 * THE UPDATE OF A STUDIO WITH SALES, REFUNDS AND POINTS IN PLACE.
 *
 * The last release (0.2.17) with Offers & gift cards and its points on: a gift card and a pack are sold, a sale is
 * cancelled and paid back, a visit is done with part of it given back, and two more are booked. Then the update in place
 * to this build, and nothing asked of the owner but the usual yes:
 *
 *   the rows     every sale and line from before says what of it was gift cards and what was packs, as a new one does;
 *   the points   what was collected stands, a visit booked before the update brings its points once, by the rate its
 *                Offers has when it is done, and one booked after it brings those it was booked at;
 *   the rights   the front desk and an API key with its role write no word that decides about money or points.
 *
 * On SQLite, Postgres and MySQL.
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LumenDoor } from "../customer/door.ts";
import { addOnHasTable, appBundle, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { deskOf, memberOf, programOf } from "./people.ts";
import { ADD_ONS, ADMIN, CLOCK, inbox, isCodeMail, num, retryKey, standUp, type Row, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the money update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 280;

/** The last release, and the commit `v0.2.17` names (a checkout without tags has it too). */
const LAST = "0.2.17";
const LAST_COMMIT = "2180540";
const shipped = (file: string) => execFileSync("git", ["-C", fileURLToPath(new URL("../..", import.meta.url)), "show", `${LAST_COMMIT}:${file}`], { encoding: "utf8", maxBuffer: 64_000_000 });
const key = () => randomBytes(18).toString("base64url");

describe.skipIf(why !== null)(`the update of a studio with sales, refunds and points${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const IDA = `ida.money.${engine}@lumen-guests.dev`;
      const rated = why === null && addOnHasTable("offers", "points_rate_changes");
      let stand: Stand;
      let clock = CLOCK;
      let desk: Caller;
      let owner: Caller;
      let guest: LumenDoor;
      const visits: Row[] = [];
      const sales: Record<"card" | "pack" | "undone", string> = { card: "", pack: "", undone: "" };

      const tab = async (more: Record<string, string> = {}, rehearsalToken?: string) => {
        const doc = ok(await new Caller(stand.server.base).get<Record<string, unknown>>("/apps/bookings/customer/surface-config.json"));
        return new LumenDoor(
          { baseUrl: stand.server.base, publishableKey: String(doc["publishableKey"]), publicKeys: doc["publicKeys"] as Record<string, string>, tables: doc["tables"] as Record<string, string>, addOns: doc["addOns"] as Record<string, { present?: boolean }>, ...(rehearsalToken === undefined ? {} : { rehearsalToken }) },
          { fetch: (input, init) => fetch(input, { ...init, headers: { ...Object.fromEntries(new Headers(init?.headers)), ...more, origin: stand.server.base } }) },
        );
      };
      const signIn = async (door: LumenDoor) => {
        const before = (await inbox(stand.server)).length;
        await door.requestSignIn(IDA, "en-US");
        const mail = await until(async () => (await inbox(stand.server)).slice(before).find((m) => m.to.includes(IDA) && isCodeMail(m)), "the code", 90_000);
        expect((await door.verifySignIn(IDA, /\b(\d{6})\b/.exec(mail.text)![1]!)).ok).toBe(true);
      };
      const setClock = async (to: number) => {
        await stand.server.setClock(to);
        if (guest !== undefined && (await guest.me().catch(() => null)) === null) await signIn(guest);
      };
      const book = async (email = IDA, door = guest): Promise<Row> => {
        clock += 61 * 60_000;
        await setClock(clock);
        const service = (await stand.rows("services")).find((s) => s["name"] === "Cut & Style")!;
        const day = (await door.days(String(service["id"]), null, "2026-09-17", 20)).find((d) => d.state === "open" && d.open > 0)!.date;
        const time = (await door.times(String(service["id"]), null, day)).find((t) => t.state === "free")!.time;
        const made = await door.book("studio", { service_id: service["id"], starts_at: new Date(`${day}T${time}:00-07:00`).toISOString(), name: "Ida Money", email, language: "en-US", channel: "page", early: true }, retryKey("mu"));
        return stand.row("bookings", made.row["id"]);
      };
      const done = async (id: unknown) => {
        await stand.server.setClock(Date.parse(String((await stand.row("bookings", id))["starts_at"])));
        for (const to of ["arrived", "done"]) await (await deskOf(desk)).moveBooking((await stand.row("bookings", id)) as never, to);
        await setClock(clock);
        expect((await stand.row("bookings", id))["state"]).toBe("done");
      };
      const balance = async () => num((await stand.rows("offers_points_members")).find((one) => one["email"] === IDA)!["balance"]);
      const rate = (each: string) => programOf(stand, { points_each: each });

      beforeAll(async () => {
        const manifest = shipped("manifest.json");
        expect((JSON.parse(manifest) as Row)["version"]).toBe(LAST);
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "money_up", { manifest, sampleText: shipped("seeds/bookings.sample.json") });
        await stand.create("customers", { name: "Ida Money", email: IDA, language: "en-US" });
        desk = (await memberOf(stand, /front/i, `desk.money.${engine}`)).caller;
        owner = (await memberOf(stand, /^owner$/i, `owner.money.${engine}`)).caller;
        await stand.patch("offers_settings", (await stand.rows("offers_settings"))[0]!["id"], { points_state: "on", points_terms: "You can leave at any time.", points_terms_version: "1" });
        // Written as the last release's desk writes it.
        await stand.create("points_rules", { name: "points", points_on: 1, points_by: "money", points_each: "1.00", points_from: "0", points_months: 36, points_warn_days: 30, points_terms: "You can leave at any time." });
        guest = await tab();
        await signIn(guest);
        await guest.pointsAct({ kind: "join", name: "Ida", language: "en-US" }, key());
      }, 900_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("on the last release a card and a pack are sold, a sale is paid back, and a visit is done with part of it given back", async () => {
        await stand.patch("settings", (await stand.rows("settings"))[0]!["id"], { online_payments: "on" });
        ok(await stand.staff.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "bookings", enabled: true }));
        const { rehearsal } = (await stand.rehearsing()) as unknown as { rehearsal: { cookie: string; csrf: string } };
        const buyer = await tab({ cookie: rehearsal.cookie }, rehearsal.csrf);
        await signIn(buyer);
        const who = { buyer_name: "Ida Money", buyer_email: IDA, language: "en-US" };
        const amount = (await stand.rows("gift_amounts")).find((a) => num(a["amount"]) === 50)!;
        const pack = (await stand.rows("pack_products")).find((p) => p["name"] === "Glow Five")!;
        const paid = async (bought: { row: Row; payUrl: string | null }) => {
          await stand.payDemo(bought.payUrl!);
          await until(async () => ((await stand.row("purchases", bought.row["id"]))["state"] === "paid" ? true : undefined), "the sale paid", 60_000);
          return String(bought.row["id"]);
        };
        sales.card = await paid((await buyer.buyCard({ gift_amount_id: amount["id"], to_name: "Ola Gift", to_email: `ola.money.${engine}@lumen-guests.dev` }, who, retryKey("mc"))) as never);
        sales.pack = await paid((await buyer.buyPack(String(pack["id"]), who, retryKey("mp"))) as never);
        sales.undone = await paid((await buyer.buyPack(String(pack["id"]), who, retryKey("mx"))) as never);
        await stand.recorded(sales.undone);
        await stand.patch("purchases", sales.undone, { state: "cancelled" });
        await until(async () => ((await stand.rows("purchase_refunds")).length > 0 ? true : undefined), "the sale's refund", 60_000);
        await stand.patch("settings", (await stand.rows("settings"))[0]!["id"], { online_payments: "off" });

        for (let i = 0; i < 3; i += 1) visits.push(await book(i === 2 ? `other.money.${engine}@lumen-guests.dev` : IDA));
        await stand.create("payments", { booking_id: visits[0]!["id"], kind: "given_back", amount: "8.00", method: "cash" });
        await done(visits[0]!["id"]);
        expect(await balance()).toBe(70);
      }, 400_000);

      it("updates in place, and every sale from before is told apart as a new one is", async () => {
        const app = appBundle();
        const before = { sales: await stand.rows("purchases"), visits: await stand.rows("bookings"), refunds: await stand.rows("purchase_refunds") };
        expect([200, 201]).toContain((await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer)).status);
        const plan = ok(await stand.staff.post<{ plan: { installable: boolean; problems: unknown[]; checksum: string } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const said: Record<string, true> = {};
        for (let turn = 0; ; turn += 1) {
          const reply = await stand.staff.post("/api/v1/apps/bookings/update", { planChecksum: plan.checksum, publicAccess: true, ...said });
          if (reply.status === 200) break;
          const answer = { ROLE_GRANTS_ADDED: "roleGrants", ROLE_TABLES_WIDER: "roleTables", PUBLIC_WIDER: "publicWider" }[String(reply.details["reason"])];
          expect(answer !== undefined && turn < 4, JSON.stringify(reply.body).slice(0, 1500)).toBe(true);
          said[answer!] = true;
        }
        await stand.staff.signIn(ADMIN.email, ADMIN.password);
        // The studio's online payments stay switched on over the update.
        const switched = ok(await stand.staff.get<{ data: { apps: { appKey: string; enabled: boolean }[] } }>("/api/v1/payments/apps")).data.apps;
        expect(switched.filter((one) => one.appKey === "bookings").map((one) => one.enabled)).toEqual([true]);

        const lines = await stand.rows("purchase_lines");
        const now = await stand.rows("purchases");
        expect(now.map((one) => [String(one["id"]), one["state"], num(one["total"]), num(one["paid"]), num(one["refunded"])])).toEqual(before.sales.map((one) => [String(one["id"]), one["state"], num(one["total"]), num(one["paid"]), num(one["refunded"])]));
        for (const sale of now) {
          const of = (kind: string) => lines.filter((line) => String(line["purchase_id"]) === String(sale["id"]) && line["kind"] === kind).reduce((sum, line) => sum + num(line["amount"]), 0);
          expect([sale["code"], num(sale["cards_sold"]), num(sale["packs_sold"])]).toEqual([sale["code"], of("card"), of("pack")]);
          expect(num(sale["cards_sold"]) + num(sale["packs_sold"])).toBe(num(sale["total"]));
        }
        expect(now.filter((one) => num(one["cards_sold"]) > 0).length).toBeGreaterThan(1);
        for (const line of lines) expect([num(line["card_sum"]), num(line["pack_sum"])]).toEqual(line["kind"] === "card" ? [num(line["amount"]), 0] : [0, num(line["amount"])]);
        // The money and the points of every visit are what they were, and none keeps a rate it was never told.
        // (A visit still being paid for may run out of its time meanwhile.)
        const kept = (rows: Row[]) => rows.map((one) => [String(one["id"]), one["state"] === "paying" ? "lapsed" : one["state"], num(one["net_price"]), num(one["paid"]), num(one["refunded"]), num(one["points_due"])]);
        const visited = await stand.rows("bookings");
        expect(kept(visited)).toEqual(kept(before.visits));
        expect(visited.filter((one) => (one["points_rated"] ?? null) !== null || (one["points_due_rated"] ?? null) !== null)).toEqual([]);
        // What may still be given back of each visit and sale, from the payments that were there; of one that gave back more than it took, nothing.
        const payments = await stand.rows("payments");
        for (const [link, rows] of [["booking_id", visited], ["purchase_id", now]] as const)
          for (const one of rows) {
            const of = (kind: string, column: string) => payments.filter((p) => String(p[link]) === String(one["id"]) && p["kind"] === kind).reduce((sum, p) => sum + num(p[column]), 0);
            expect([link, one["id"], num(one["may_give"]).toFixed(2)]).toEqual([link, one["id"], (of("taken", "kept") - of("given_back", "amount")).toFixed(2)]);
          }
        const more = await owner.post(stand.data("payments"), { values: { booking_id: visits[0]!["id"], kind: "given_back", amount: "0.01", method: "cash" } });
        expect([more.status, more.code]).toEqual([409, "BALANCE_EXCEEDED"]);
        expect((await stand.rows("purchase_refunds")).map((one) => String(one["id"]))).toEqual(before.refunds.map((one) => String(one["id"])));
        expect(await balance()).toBe(70);
      }, 300_000);

      it("a visit booked before the update brings its points once, and one booked after it those it was booked at", async () => {
        await (await deskOf(owner)).carryPoints();
        const rule = (await stand.rows("points_rules"))[0]!;
        expect([num(rule["points_on"]), num(rule["points_rated"])]).toEqual([1, rated ? 1 : 0]);
        // Only so many codes go out in an hour of the server's.
        clock += 61 * 60_000;
        await stand.server.setClock(clock);
        guest = await tab();
        await signIn(guest);
        expect((await guest.pointsProgram())!.rules.each).toBe(1);
        const promised = await book();
        await rate("2.00");
        await done(visits[1]!["id"]);
        // Nothing was written of its rate, so Offers' own of today counts.
        expect(await balance()).toBe(70 + 156);
        await done(promised["id"]);
        expect(await balance()).toBe(70 + 156 + (rated ? 78 : 156));
        const of = (id: unknown) => stand.row("bookings", id);
        expect([num((await of(visits[1]!["id"]))["points_due"]), num((await of(promised["id"]))[rated ? "points_due_rated" : "points_due"])]).toEqual([1, 1]);
      }, 400_000);

      it("the front desk, and a key with its role, write nothing that decides about money or points", async () => {
        const roles = ok(await stand.staff.get<{ roles: { id: string; name: string }[] }>("/api/v1/roles")).roles;
        const made = await stand.staff.post<{ key?: string; token?: string; apiKey?: { key?: string } }>("/api/v1/api-keys", { name: "Screen", roleId: roles.find((one) => /front/i.test(one.name) && !/offers/i.test(one.name))!.id });
        expect([200, 201], JSON.stringify(made.body).slice(0, 400)).toContain(made.status);
        const secret = made.body.key ?? made.body.token ?? made.body.apiKey?.key ?? "";
        expect(secret).not.toBe("");
        const asKey = async (method: string, path: string, body: unknown) => (await fetch(`${stand.server.base}${path}`, { method, headers: { authorization: `Bearer ${secret}`, ...(body === undefined ? {} : { "content-type": "application/json" }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })).status;
        const visit = `${stand.data("bookings")}/${String(visits[2]!["id"])}`;
        const rule = (await stand.rows("points_rules"))[0]!;
        const payment = (await stand.rows("payments")).find((one) => String(one["booking_id"]) === String(visits[0]!["id"]))!;
        const tries: [string, string, unknown][] = [
          ["PATCH", visit, { values: { price: "1.00" } }],
          ["PATCH", visit, { values: { discount: "70.00" } }],
          ["PATCH", visit, { values: { balance: "0" } }],
          ["PATCH", visit, { values: { points_each: "100", points_rated: 1 } }],
          ["PATCH", `${stand.data("points_rules")}/${String(rule["id"])}`, { values: { points_each: "100" } }],
          ["POST", stand.data("points_rules"), { values: { name: "mine", points_on: 1 } }],
          ["POST", stand.data("payments"), { values: { booking_id: visits[2]!["id"], kind: "taken", amount: "78.00", method: "cash" } }],
          ["PATCH", `${stand.data("payments")}/${String(payment["id"])}`, { values: { amount: "1.00" } }],
          ["DELETE", `${stand.data("payments")}/${String(payment["id"])}`, undefined],
          ["PATCH", `${stand.data("purchases")}/${sales.card}`, { values: { state: "cancelled" } }],
        ];
        for (const [method, path, body] of tries) {
          expect([method, path, body, (await desk.send(method, path, body)).status]).toEqual([method, path, body, 403]);
          expect([method, path, body, await asKey(method, path, body)]).toEqual([method, path, body, 403]);
        }
        // The owner neither puts a payment or a sale's own figures right by hand: money given back is a row of its own.
        for (const [method, path, body] of [tries[1]!, tries[3]!, tries[7]!, tries[8]!]) expect([method, path, (await owner.send(method, path, body)).status]).toEqual([method, path, 403]);
        for (const values of [{ due: "5.00" }, { paid_at: "2026-01-01T00:00:00.000Z" }, { total: "1.00" }]) expect([values, (await owner.patch(`${stand.data("purchases")}/${sales.card}`, { values })).status]).toEqual([values, 403]);
        // What the owner has a button for goes on: a payment by hand, and money given back, each on its visit.
        for (const [kind, amount] of [["taken", "78.00"], ["given_back", "5.00"]]) expect([kind, (await owner.post(stand.data("payments"), { values: { booking_id: visits[2]!["id"], kind, amount, method: "cash" } })).status]).toEqual([kind, 201]);
      }, 120_000);
    });
  });
});
