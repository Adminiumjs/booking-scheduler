/**
 * A WEEK OF A STUDIO'S TAKINGS IN THE BUSINESS'S BOOKS, ON A BUILT ADMINIUM.
 *
 * Visits, late cancels and no-shows, deposits online and by gift card, gift cards and packs sold, members' payments, and
 * money given back of each: by hand, by the payment service, by the customer's bank, on another day than it was asked, by
 * another way than it was paid, and before the visit it was for. Each step says what it means for the books; the books
 * must hold just that, each on its own day, and their own comparison must agree. The studio's days end after midnight in
 * Greenwich, so a visit in the evening shows whose day is meant. On SQLite, Postgres and MySQL.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { connectBooks, Studio } from "./books.ts";
import { ENGINES, missing, missingAddOn, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { ADD_ONS, num, standUp, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the books contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 400;

const [TUE, WED, THU, FRI, SAT] = ["2026-09-15", "2026-09-16", "2026-09-17", "2026-09-18", "2026-09-19"] as const;
/** What a visit of each comes to, and the deposit it asks. */
const [CUT, COLOR, DEPOSIT] = [7800, 13500, 5000];
const PACK = 47500;
/**
 * What went back by hand before a visit, and was in the books before it: Adminium takes it off the sale as a correction,
 * when it looks. (What the payment service gave back comes off on the day of the sale.)
 */
const BY_HAND = 2000;

describe.skipIf(why !== null)(`the studio's takings in the books${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const [port, name] = [PORT_BASE + index * PORTS_PER_ENGINE, "books"];
      let stand: Stand;
      let studio: Studio;
      let books: Awaited<ReturnType<typeof connectBooks>>;
      const v: Record<string, unknown> = {};
      const paid: Record<string, unknown> = {};
      const sold: Record<string, { sale: unknown; payment: unknown }> = {};
      const member: Record<string, { period: unknown; payment: unknown }> = {};
      const visit = (id: unknown) => ({ booking_id: id });

      beforeAll(async () => {
        stand = await standUp(engine as Engine, port, name);
        studio = new Studio(stand, engine as Engine, port, name, TUE);
      }, 900_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("Tuesday: deposits for visits to come, gift cards, a pack and a member's payment", async () => {
        for (const one of ["cash", "back", "stayed", "typed", "unpaid"]) v[one] = await studio.visit("Cut & Style", THU);
        for (const one of ["deposit", "there", "late", "free"]) v[one] = await studio.visit("Root Color", THU);
        for (const one of ["noShow", "cardBack"]) v[one] = await studio.visit("Root Color", THU, { ask_online: true });
        for (const one of ["deposit", "there", "late", "free"]) {
          paid[one] = await studio.online(visit(v[one]), DEPOSIT);
          studio.means({ online: DEPOSIT, open: DEPOSIT });
        }
        for (const one of ["back", "stayed"]) {
          await studio.take(visit(v[one]), "cash", 5000);
          studio.means({ cash: 5000, open: 5000 });
        }
        sold["card"] = await studio.sale({ card: 10000 }, "card", 10000);
        studio.means({ cards: 10000, card: 10000 });
        const card_code = await studio.codeOf(sold["card"].sale);
        for (const one of ["noShow", "cardBack"]) {
          const payment = await stand.row("payments", await studio.take(visit(v[one]), "gift_card", 0, { card_code }));
          expect(num(payment["amount"])).toBe(DEPOSIT / 100);
          studio.means({ value: DEPOSIT, open: DEPOSIT });
        }
        sold["swapped"] = await studio.sale({ card: 5000 }, "card", 5000);
        studio.means({ cards: 5000, card: 5000 });
        sold["part"] = await studio.sale({ card: 5000 }, "cash", 5000);
        studio.means({ cards: 5000, cash: 5000 });
        sold["there"] = await studio.sale({ card: 5000 }, "online", 5000);
        studio.means({ cards: 5000, online: 5000 });
        sold["pack"] = await studio.sale({ pack: "Glow Five" }, "online", PACK);
        studio.means({ packs: PACK, online: PACK });
        v["member"] = await studio.member();
        member["month"] = await studio.period(v["member"], "period", "online", 15000);
        studio.means({ memberships: 15000, online: 15000 });
      }, 600_000);

      it("Wednesday: the books are connected, and part of three deposits goes back before the visit", async () => {
        await studio.at(WED, "10:00");
        books = await connectBooks(stand, TUE, { entered: "yes", corrections: true });
        await books.agree(studio, TUE, "Tuesday");
        for (const one of ["back", "stayed"]) {
          await studio.back(visit(v[one]), "cash", 2000);
          studio.means({ cash: -2000, open: -2000 });
        }
        studio.service({ do: "there", payment: paid["there"], amount: "20.00" });
        studio.means({ online: -2000, open: -2000 });
        // Cancelled in time: the deposit goes back whole, and nothing was sold.
        await studio.cancelled(v["free"]);
        await until(async () => (studio.service({ do: "settle", payment: paid["free"] }) === 1 ? true : undefined), "the deposit's refund", 60_000);
        studio.isFound(v["free"], {});
        studio.means({ online: -DEPOSIT, open: -DEPOSIT });
        // Part of a gift card's price, written down by hand as before there were refund rows; and part of another at the payment service.
        await studio.back({ purchase_id: sold["part"]!.sale }, "cash", 2000);
        studio.means({ cards: -2000, cash: -2000 });
        studio.service({ do: "there", payment: sold["there"]!.payment, amount: "20.00" });
        studio.means({ cards: -2000, online: -2000 });
        member["fee"] = await studio.period(v["member"], "fee", "cash", 4000);
        studio.means({ memberships: 4000, cash: 4000 });
        member["lost"] = await studio.period(v["member"], "period", "online", 15000);
        studio.means({ memberships: 15000, online: 15000 });
        // The card has its value again, on no day of its own.
        await studio.cancelled(v["cardBack"]);
        studio.isFound(v["cardBack"], { value: -DEPOSIT, open: -DEPOSIT });
        await studio.at(THU, "09:00");
        await books.agree(studio, WED, "Wednesday");
      }, 900_000);

      it("Thursday: the visits, late in the day", async () => {
        await studio.at(THU, "18:30");
        await studio.is(v["cash"], "arrived", "done");
        await studio.take(visit(v["cash"]), "cash", CUT);
        studio.means({ sales: CUT, cash: CUT });
        await studio.is(v["deposit"], "arrived", "done");
        await studio.take(visit(v["deposit"]), "card", COLOR - DEPOSIT);
        studio.means({ sales: COLOR, card: COLOR - DEPOSIT, open: -DEPOSIT });
        // 20 of the deposit went back before: here it is paid again, and the visit is sold at its price…
        await studio.is(v["back"], "arrived", "done");
        await studio.take(visit(v["back"]), "card", CUT - 3000);
        studio.means({ sales: CUT + BY_HAND, card: CUT - 3000, open: -3000 - BY_HAND });
        studio.isFound(v["back"], { sales: -BY_HAND, open: BY_HAND });
        await studio.is(v["there"], "arrived", "done");
        await studio.take(visit(v["there"]), "cash", COLOR - 3000);
        studio.means({ sales: COLOR, cash: COLOR - 3000, open: -3000 });
        // …and here it is not: the visit came to 20 less.
        await studio.is(v["stayed"], "arrived", "done");
        await studio.take(visit(v["stayed"]), "cash", CUT - 5000);
        studio.means({ sales: CUT - 2000 + BY_HAND, cash: CUT - 5000, open: -3000 - BY_HAND });
        studio.isFound(v["stayed"], { sales: -BY_HAND, open: BY_HAND });
        await studio.is(v["typed"], "arrived", "done");
        paid["typed"] = await studio.take(visit(v["typed"]), "cash", CUT);
        studio.means({ sales: CUT, cash: CUT });
        // Every payment is entered here, says the owner: so this one is owed.
        await studio.is(v["unpaid"], "arrived", "done");
        studio.means({ sales: CUT, open: -CUT });
        expect((await Promise.all(["back", "there", "stayed"].map((one) => stand.row("bookings", v[one])))).map((row) => [num(row["net_price"]), num(row["paid"]), num(row["balance"]), num(row["refunded"])])).toEqual([[78, 78, 0, 20], [135, 135, 0, 20], [78, 58, 20, 20]]);
        // A gift card paid at the terminal goes back in cash. A pack paid online is on its way back.
        await stand.patch("purchases", sold["swapped"]!.sale, { state: "cancelled" });
        await stand.create("purchase_refunds", { payment_id: sold["swapped"]!.payment, amount: "50.00", given_as: "cash", reason: "goodwill" });
        studio.means({ cards: -5000, cash: -5000 });
        await stand.patch("purchases", sold["pack"]!.sale, { state: "cancelled" });
        const refund = await until(async () => (await stand.rows("purchase_refunds")).find((one) => String(one["payment_id"]) === String(sold["pack"]!.payment)), "the pack's refund", 60_000);
        studio.service({ do: "send", payment: sold["pack"]!.payment, refund: refund["id"] }, "pending");
        studio.service({ do: "there", payment: member["month"]!.payment, amount: "30.00" });
        studio.means({ memberships: -3000, online: -3000 });
        // What was paid stays with the studio.
        await studio.cancelled(v["late"], true);
        await studio.is(v["noShow"], "no_show");
        for (const one of ["late", "noShow"]) studio.isFound(v[one], { sales: DEPOSIT, open: -DEPOSIT });
        await studio.at(FRI, "09:00");
        await books.agree(studio, THU, "Thursday");
      }, 900_000);

      it("Friday: money given back after the visits, and what came through at last", async () => {
        await studio.at(FRI, "18:30");
        await studio.back(visit(v["cash"]), "cash", 800);
        studio.means({ sales: -800, cash: -800 });
        studio.service({ do: "back", payment: paid["deposit"], amount: "10.00" });
        studio.means({ sales: -1000, online: -1000 });
        studio.service({ do: "settle", payment: sold["pack"]!.payment });
        studio.means({ packs: -PACK, online: -PACK });
        studio.service({ do: "lost", payment: member["lost"]!.payment, amount: "150.00" });
        studio.means({ memberships: -15000, online: -15000 });
        // Yesterday's debt is paid.
        await studio.take(visit(v["unpaid"]), "card", CUT);
        studio.means({ card: CUT, open: CUT });
        // Typed on the payment itself, with no day of its own either.
        await stand.patch("payments", paid["typed"], { refunded: "5.00" });
        studio.isFound(v["typed"], { sales: -500, cash: -500 });
        await studio.at(SAT, "09:00");
        await books.agree(studio, FRI, "Friday");
        await books.settled(studio, "the days after");
      }, 900_000);

      it("nothing is left open, each line has its own tax, and with corrections off a change is named and not sent", async () => {
        const left = Object.values(await books.booked()).reduce((sum, day) => sum + (day["open"] ?? 0), 0);
        expect(left).toBe(0);
        // A cent for each visit or sale of a day, at most: each is split by itself.
        for (const one of await books.taxes()) expect(Math.abs(one.tax - (one.gross * one.rate) / (10_000 + one.rate)), JSON.stringify(one)).toBeLessThanOrEqual(6);
        await books.gear("corrections", false);
        const before = await books.booked();
        await stand.patch("payments", paid["typed"], { refunded: "9.00" });
        await studio.at("2026-09-24", "09:00");
        const proof = await until(async () => {
          const now = await books.proof("2026-09-23");
          return now.equal ? undefined : now;
        }, "the change named", 240_000);
        expect(proof.apps.map((one) => one.whole["differ"]!.count)).toEqual([1]);
        expect(JSON.stringify(proof.apps[0]!.differ)).toContain("corrections-off");
        expect(await books.booked()).toEqual(before);
      }, 600_000);
    });
  });
});
