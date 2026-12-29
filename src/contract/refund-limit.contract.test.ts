/**
 * NO MORE GOES BACK THAN WAS PAID, ON A BUILT ADMINIUM.
 *
 * Money the owner writes down as given back, of a visit and of a sale: never
 * more than was paid for it less what already went back, by hand or online, in
 * one or in parts and however many ask at once. Adminium's word, asked over the
 * data address as the owner, not the screen's. On SQLite, Postgres and MySQL.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, type Engine } from "./harness.ts";
import { memberOf } from "./people.ts";
import { ADD_ONS, num, retryKey, standUp, type Row, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the refund limit contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 340;

describe.skipIf(why !== null)(`no more goes back than was paid${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let owner: Caller;
      const EXCEEDED = "409 BALANCE_EXCEEDED";
      const write = (values: Record<string, unknown>) =>
        owner.post<{ data: Row }>(stand.data("payments"), { values: { method: "cash", paid_at: new Date().toISOString(), client_key: retryKey("rl"), ...values } });
      const said = (reply: { status: number; code?: unknown }) => (reply.status === 201 ? "201" : `${String(reply.status)} ${String(reply.code)}`);
      /** Visits ahead with nothing paid yet and 20 or more to pay, each used once. */
      const used = new Set<string>();
      const visit = async (): Promise<Row> => {
        const paid = new Set((await stand.rows("payments")).map((one) => String(one["booking_id"])));
        const found = (await stand.rows("bookings")).find((one) => one["state"] === "booked" && num(one["net_price"]) >= 20 && !paid.has(String(one["id"])) && !used.has(String(one["id"])))!;
        used.add(String(found["id"]));
        return found;
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "refund_limit", {});
        owner = (await memberOf(stand, /^owner$/i, `owner.limit.${engine}`)).caller;
      }, 900_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("a visit: nothing paid, nothing to give back; then not a cent more than was paid, in one or in parts", async () => {
        const { id } = await visit();
        const back = (amount: number, method = "cash") => write({ booking_id: id, kind: "given_back", amount, method });
        const replies = [said(await back(1))];
        ok(await write({ booking_id: id, kind: "taken", amount: 20 }), 201);
        for (const amount of [500, 20.01, 5, 15.01]) replies.push(said(await back(amount)));
        replies.push(said(await back(15.01, "card")), said(await back(15, "card")), said(await back(0.01)));
        expect(replies).toEqual([EXCEEDED, EXCEEDED, EXCEEDED, "201", EXCEEDED, EXCEEDED, "201", EXCEEDED]);
        const row = await stand.row("bookings", id);
        expect([num(row["paid"]), num(row["refunded"]), num(row["balance"])]).toEqual([0, 20, num(row["net_price"])]);
      }, 240_000);

      it("three ask at once for all of it: one gets it", async () => {
        const { id } = await visit();
        ok(await write({ booking_id: id, kind: "taken", amount: 20 }), 201);
        const replies = await Promise.all([0, 1, 2].map(() => write({ booking_id: id, kind: "given_back", amount: 20 })));
        expect(replies.map(said).sort()).toEqual(["201", EXCEEDED, EXCEEDED]);
        expect(num((await stand.row("bookings", id))["paid"])).toBe(0);
      }, 240_000);

      it("what went back online counts too, and what is taken again may go back again", async () => {
        const { id } = await visit();
        const taken = ok(await write({ booking_id: id, kind: "taken", amount: 20 }), 201).data;
        // As Adminium writes it when a refund went back through the payment service.
        ok(await stand.staff.patch(`${stand.data("payments")}/${String(taken["id"])}`, { values: { refunded: "12.00" } }));
        const replies = [said(await write({ booking_id: id, kind: "given_back", amount: 8.01 })), said(await write({ booking_id: id, kind: "given_back", amount: 8 }))];
        ok(await write({ booking_id: id, kind: "taken", amount: 3 }), 201);
        replies.push(said(await write({ booking_id: id, kind: "given_back", amount: 3.01 })), said(await write({ booking_id: id, kind: "given_back", amount: 3 })));
        expect(replies).toEqual([EXCEEDED, "201", EXCEEDED, "201"]);
      }, 240_000);

      it("a sale: not a cent more than was paid for it", async () => {
        const sale = (await stand.rows("purchases")).find((one) => one["state"] === "paid" && num(one["paid"]) === 50)!;
        const replies = [];
        for (const amount of [500, 50.01, 20, 30.01, 30, 0.01]) replies.push(said(await write({ purchase_id: sale["id"], kind: "given_back", amount })));
        expect(replies).toEqual([EXCEEDED, EXCEEDED, "201", EXCEEDED, "201", EXCEEDED]);
        expect(num((await stand.row("purchases", sale["id"]))["paid"])).toBe(0);
      }, 240_000);

      it("money given back names what it was paid for", async () => {
        const reply = await write({ kind: "given_back", amount: 500 });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 400)).toBeGreaterThanOrEqual(400);
      }, 60_000);
    });
  });
});
