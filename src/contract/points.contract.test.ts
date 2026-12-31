/**
 * POINTS, ON A BUILT ADMINIUM WITH OFFERS & GIFT CARDS.
 *
 * The program is the owner's, set in Offers, and the booking page reads it there; an owner's desk says whether that
 * Offers keeps points at all, and a front desk's never does. A customer joins with a press of their own; a visit that is done brings points for what it came to, less what was given back before,
 * and "Done" taken back takes them back. A refund after it leaves them to a manager. A visit a pack paid brings none,
 * a member's price brings points for what was asked. On their own page the customer swaps, undoes and leaves, with
 * nobody's session but their own; a reward comes off a booking, and comes back when it is cancelled in time.
 *
 * Asked as each of them: the customer, the front desk, a specialist and the owner, on SQLite, Postgres and MySQL.
 * Then Offers switched off and on again: visits are booked and done all the while. (An Offers from before it kept
 * points: `points-update.contract.test.ts`.)
 */
import { randomBytes } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LumenDoor, type Row, type Served } from "../customer/door.ts";
import { refusalOf } from "../customer/rules.ts";
import type { AdminiumDesk } from "../desk/adminiumDesk.ts";
import { heldCode, type PointsAct } from "../points.ts";
import { addOnHasTable, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { deskOf, memberOf, programOf } from "./people.ts";
import { ADD_ONS, CLOCK, inbox, isCodeMail, num, retryKey, standUp, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the points contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 260;
const TODAY = "2026-09-15";
const TERMS = "Points are kept for 36 months. You can leave at any time.";
const key = () => randomBytes(18).toString("base64url");

const refusal = async (work: Promise<unknown>): Promise<{ status?: number; code?: string; params?: Record<string, unknown> }> => {
  const said = await work.then(() => null, (error: unknown) => error as { status?: number });
  if (said === null) throw new Error("expected a refusal");
  return said;
};

describe.skipIf(why !== null)(`points at the studio${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const AMA = `ama.points.${engine}@lumen-guests.dev`;
      let stand: Stand;
      let served: Served;
      let clock = CLOCK;
      let services: Row[];
      const callers = {} as Record<"owner" | "desk" | "noor", Caller>;
      const doors = {} as Record<"owner" | "desk" | "noor", AdminiumDesk>;
      let page: LumenDoor;
      let early: Row;
      // Whether the Offers this runs with takes the rate of a visit.
      const rated = why === null && addOnHasTable("offers", "points_rate_changes");
      let tenOff: Row;

      const tab = (more: Record<string, string> = {}, rehearsalToken?: string) =>
        new LumenDoor(
          { ...served, baseUrl: stand.server.base, ...(rehearsalToken === undefined ? {} : { rehearsalToken }) },
          { fetch: (input, init) => fetch(input, { ...init, headers: { ...Object.fromEntries(new Headers(init?.headers)), ...more, origin: stand.server.base } }) },
        );
      const signIn = async (door: LumenDoor, email: string) => {
        const before = (await inbox(stand.server)).length;
        // Too many in one minute is the server's flood guard, by the real clock: waited out, as a person would.
        for (let tries = 0; ; tries += 1) {
          const refused = await door.requestSignIn(email, "en-US").then(() => null, (error: unknown) => error);
          if (refused === null) break;
          if ((refused as { status?: number }).status !== 429 || tries >= 6) throw refused;
          await new Promise((next) => setTimeout(next, 12_000));
        }
        const mail = await until(async () => (await inbox(stand.server)).slice(before).find((m) => m.to.includes(email) && isCodeMail(m)), `the code for ${email}`, 90_000);
        expect((await door.verifySignIn(email, /\b(\d{6})\b/.exec(mail.text)![1]!)).ok).toBe(true);
      };
      /** A guest's session ends by the server's clock: after a move of it the customer signs in again, as they would. */
      const setClock = async (to: number) => {
        await stand.server.setClock(to);
        if (page !== undefined && (await page.me().catch(() => null)) === null) await signIn(page, AMA);
      };
      // Three visits an hour from one visitor: the fourth waits for the next one, as a person would.
      let made = 0;
      const nextHour = async () => {
        made += 1;
        if (made % 3 !== 0) return;
        clock += 61 * 60_000;
        await setClock(clock);
      };
      const service = (name: string) => services.find((s) => s["name"] === name)!;
      let from = "2026-09-17";
      /** What a page sends for a visit, at a free time of its own. */
      const visit = async (name: string, email: string, team: string | null = null): Promise<Parameters<LumenDoor["book"]>[1]> => {
        const id = String(service(name)["id"]);
        const day = (await tab().days(id, team, from, 20)).find((d) => d.state === "open" && d.open > 0)!.date;
        const time = (await tab().times(id, team, day)).find((t) => t.state === "free")!.time;
        return { service_id: service(name)["id"], ...(team === null ? {} : { team_id: team }), starts_at: new Date(`${day}T${time}:00-07:00`).toISOString(), name: "Ama Points", email, language: "en-US", channel: "page", early: true };
      };
      const book = async (door: LumenDoor, name: string, email: string, more: { reward?: string; pack?: string; team?: string } = {}): Promise<Row> => {
        await nextHour();
        const values = await visit(name, email, more.team ?? null);
        const made = await door.book("studio", values, retryKey("pt"), { codes: [more.reward, more.pack].flatMap((id) => (id === undefined ? [] : [heldCode(id)])) });
        return stand.row("bookings", made.row["id"]);
      };
      const move = async (door: AdminiumDesk, id: unknown, to: string) => door.moveBooking((await stand.row("bookings", id)) as never, to);
      /** Come and done, on the visit's own day: nobody has arrived before it. */
      const done = async (id: unknown, door = doors.desk, settled?: () => Promise<true | undefined>) => {
        await stand.server.setClock(Date.parse(String((await stand.row("bookings", id))["starts_at"])));
        await move(door, id, "arrived");
        await move(door, id, "done");
        // What a rule does with it is done on that day too: the server's clock is not turned back before.
        if (settled !== undefined) await until(settled, "what follows from the visit", 90_000);
        await setClock(clock);
        expect((await stand.row("bookings", id))["state"]).toBe("done");
      };
      const act = (what: PointsAct, clientKey = key(), door = page) => door.pointsAct(what, clientKey);
      const mine = async (door = page) => door.myPoints((await door.pointsProgram())!, TODAY);
      const balance = async (door = page) => (await mine(door)).member?.balance ?? null;
      const program = (values: Row) => programOf(stand, values);

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "points");
        const doc = ok(await new Caller(stand.server.base).get<Record<string, unknown>>("/apps/bookings/customer/surface-config.json"));
        served = { baseUrl: stand.server.base, publishableKey: stand.studioKey, publicKeys: doc["publicKeys"] as Record<string, string>, tables: doc["tables"] as Record<string, string>, addOns: doc["addOns"] as Record<string, { present?: boolean }> };
        services = await stand.rows("services");
        for (const [who, role] of [["owner", /^owner$/i], ["desk", /front/i], ["noor", /specialist/i]] as const) {
          const person = await memberOf(stand, role, `${who}.points.${engine}`);
          callers[who] = person.caller;
          doors[who] = await deskOf(person.caller);
          if (who === "noor") await stand.patch("team", (await stand.rows("team")).find((t) => t["name"] === "Noor Haddad")!["id"], { user_id: person.id });
        }
        await stand.create("customers", { name: "Ama Points", email: AMA, language: "en-US" });
        page = tab();
        await signIn(page, AMA);
      }, 900_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("while points are off nobody hears of them, and a visit goes its way", async () => {
        // Offers keeps points, though none are given: the row says so, whatever the switch, and only an owner's desk writes it.
        for (const who of ["desk", "noor"] as const) await doors[who].carryPoints();
        expect(await stand.rows("points_rules")).toEqual([]);
        await doors.owner.carryPoints();
        expect((await stand.rows("points_rules")).map((row) => [num(row["points_on"]), num(row["points_rated"]), row["points_each"] ?? null])).toEqual([[1, rated ? 1 : 0, null]]);
        expect(await tab().pointsProgram()).toBeNull();
        const visited = await book(tab(), "Cut & Style", `early.${engine}@lumen-guests.dev`);
        await done(visited["id"]);
        // Booked before the program is on, done after it: the specialist's own client. An install whose owner had not opened
        // the desk yet has no row, so the visit keeps nothing and is looked at once it is done.
        const row = (await stand.rows("points_rules"))[0]!;
        await stand.patch("points_rules", row["id"], { points_on: null, points_rated: null });
        const noor = String((await stand.rows("team")).find((t) => t["name"] === "Noor Haddad")!["id"]);
        const hers = (await stand.rows("team_services")).filter((l) => String(l["team_id"]) === noor).map((l) => String(l["service_id"]));
        const own = services.find((s) => hers.includes(String(s["id"])) && num(s["price"]) > 0 && s["online"] === "none")!;
        early = await book(tab(), String(own["name"]), AMA, { team: noor });
        expect([early["points_on"] ?? null, early["points_due"] ?? null, await stand.rows("offers_points_entries"), await stand.rows("offers_points_members")]).toEqual([null, null, [], []]);
        await doors.owner.carryPoints();
      }, 240_000);

      it("switched on by the owner, the booking page reads the rules, and nobody below the owner writes the app's copy of them", async () => {
        await program({ points_state: "on", points_by: "money", points_each: "2.00", points_from: "5.00", points_months: 36, points_terms: TERMS, points_terms_version: "1" });
        tenOff = await stand.create("offers_points_rewards", { name: "$10 off", points: 50, worth: "amount", value: "10.00", min_spend: "0" });
        await stand.create("offers_points_rewards", { name: "Coffee at the till", points: 10, worth: "amount", value: "3.00", min_spend: "0", app: "pos" });
        await Promise.all([doors.owner.carryPoints(), (await deskOf(callers.owner)).carryPoints()]);
        await doors.owner.carryPoints();
        expect(await stand.rows("points_rules")).toHaveLength(1);
        const told = (await tab().pointsProgram())!;
        expect(told.rules).toEqual({ by: "money", each: 2, from: 5, months: 36, warnDays: 30, terms: TERMS });
        expect(told.rewards.map((one) => [one.name, one.points, one.here])).toEqual([["Coffee at the till", 10, false], ["$10 off", 50, true]]);
        // A changed rate is the booking page's at once: it reads Offers itself, and waits for nobody's desk.
        await program({ points_each: "1.00" });
        expect((await tab().pointsProgram())!.rules.each).toBe(1);
        // The front desk and a specialist write no word of it, by a button or the data address.
        const settings = (await stand.rows("settings"))[0]!;
        const rule = (await stand.rows("points_rules"))[0]!;
        expect((await callers.desk.patch(`${stand.data("settings")}/${String(settings["id"])}`, { values: { studio_name: "Mine" } })).status).toBe(403);
        for (const who of ["desk", "noor"] as const) {
          expect((await callers[who].patch(`${stand.data("points_rules")}/${String(rule["id"])}`, { values: { points_each: "100.00", points_on: 1 } })).status).toBe(403);
          expect((await callers[who].post(stand.data("points_rules"), { values: { name: "mine", points_on: 1 } })).status).toBe(403);
          expect((await callers[who].send("DELETE", `${stand.data("points_rules")}/${String(rule["id"])}`)).status).toBe(403);
        }
        await doors.owner.carryPoints();
        for (const who of ["desk", "noor"] as const) expect((await callers[who].patch(`${stand.data("offers_settings")}/${String((await stand.rows("offers_settings"))[0]!["id"])}`, { values: { points_each: "9.00" } })).status).toBe(403);
      }, 180_000);

      it("a customer who has not said yes is nobody's member, whatever they book", async () => {
        const visited = await book(page, "Gel Manicure", AMA);
        await done(visited["id"]);
        expect([await balance(), await doors.desk.clientPoints(AMA), await stand.rows("offers_points_members")]).toEqual([null, null, []]);
      }, 180_000);

      it("a visit brings the points it was booked at, though the owner changes the rate before it is done", async () => {
        const email = `rate.${engine}@lumen-guests.dev`;
        await stand.create("customers", { name: "Rae Rate", email, language: "en-US" });
        // An hour of its own: codes for signing in are counted by the hour.
        clock += 61 * 60_000;
        await setClock(clock);
        const guest = tab();
        await signIn(guest, email);
        await act({ kind: "join", name: "Rae", language: "en-US" }, key(), guest);
        const shown = (await guest.pointsProgram())!;
        expect([shown.rated, shown.rules.each]).toEqual([rated, 1]);
        // The page has shown the program: the booking goes with what it said.
        const visited = await book(guest, "Cut & Style", email);
        expect([visited["points_by"] ?? null, num(visited["points_each"])]).toEqual(rated ? ["money", 1] : [null, 0]);
        await program({ points_each: "3.00" });
        await done(visited["id"]);
        const held = async () => num((await stand.rows("offers_points_members")).find((one) => one["email"] === email)!["balance"]);
        // An Offers from before it takes the rate gives today's; neither stops "Done".
        expect(await held()).toBe(rated ? 78 : 234);
        // Nobody at the desk sets a visit's rate, its price or its marks by the data address.
        // Booked an hour after the change, not before it: the clock was turned back once the visit was done.
        clock += 61 * 60_000;
        await setClock(clock);
        const later = await book(tab(), "Cut & Style", email);
        for (const values of [{ points_each: "100" }, { points_rated: rated ? null : 1 }, { points_on: null }, { price: "1.00" }, { discount: "50.00" }, { balance: "0" }, { pay_due: "5.00" }])
          for (const who of ["owner", "desk", "noor"] as const) {
            // A specialist does not even see another's visit.
            const { status } = await callers[who].patch(`${stand.data("bookings")}/${String(later["id"])}`, { values });
            expect([who, values, who === "noor" && status === 404 ? 403 : status]).toEqual([who, values, 403]);
          }
        await done(later["id"]);
        expect(await held()).toBe(rated ? 78 + 234 : 468);
        await program({ points_each: "1.00" });
        clock += 61 * 60_000;
        await setClock(clock);
      }, 240_000);

      let first: Row;
      it("joins with their own press, and a done visit brings a point for each unit of money, once", async () => {
        await act({ kind: "join", name: "Ama", language: "en-US" });
        expect(await balance()).toBe(0);
        expect((await stand.rows("offers_points_members")).filter((one) => one["email"] === AMA).map((one) => [one["email"], one["joined_in"], one["joined_by"], one["terms_version"]])).toEqual([[AMA, "bookings", "customer", "1"]]);
        // Typed in capitals, not signed in, it is the same customer.
        first = await book(tab(), "Cut & Style", AMA.toUpperCase());
        expect([num(first["points_on"]), await balance()]).toEqual([1, 0]);
        await done(first["id"]);
        expect(await balance()).toBe(78);
        const seen = await mine();
        expect(seen.entries.map((one) => [one.kind, one.points, one.label, one.app])).toEqual([["earn", 78, first["code"], "bookings"]]);
        expect(seen.months.map((one) => one.points)).toEqual([78]);
      }, 180_000);

      it("a visit booked before points were on brings them too, marked done by its specialist", async () => {
        const before = (await balance())!;
        await done(early["id"], doors.noor, async () => (num((await stand.row("bookings", early["id"]))["points_due"]) === 1 ? true : undefined));
        expect(await balance()).toBe(before + Math.floor(num(early["net_price"])));
      }, 180_000);

      it("the desk sees them beside the client; the desk changes none, the specialist reads none", async () => {
        const held = await balance();
        for (const who of ["desk", "owner"] as const) expect(await doors[who].clientPoints(AMA)).toEqual({ name: "Ama", balance: held, level: null });
        expect([await doors.desk.clientPoints(`nobody.${engine}@lumen-guests.dev`), await doors.noor.clientPoints(AMA)]).toEqual([null, null]);
        const member = (await stand.rows("offers_points_members")).find((one) => one["email"] === AMA)!;
        for (const who of ["desk", "noor"] as const) {
          expect((await callers[who].patch(`${stand.data("offers_points_members")}/${String(member["id"])}`, { values: { balance: 900 } })).status).toBe(403);
          expect((await callers[who].post(stand.data("offers_points_adjustments"), { values: { member_id: member["id"], points: 900, reason: "x" } })).status).toBe(403);
        }
      }, 60_000);

      it("\"Done\" taken back takes its points back, and done again it brings them again", async () => {
        const held = (await balance())!;
        await move(doors.desk, first["id"], "arrived");
        expect(await balance()).toBe(held - 78);
        await move(doors.desk, first["id"], "done");
        expect(await balance()).toBe(held);
      }, 60_000);

      it("what went back before the visit was done brings none; a refund after it leaves the points to a manager", async () => {
        const held = (await balance())!;
        const visited = await book(page, "Signature Facial", AMA);
        const back = (amount: string) => stand.create("payments", { booking_id: visited["id"], kind: "given_back", amount, method: "cash" });
        // Only what was paid goes back.
        await stand.create("payments", { booking_id: visited["id"], kind: "taken", amount: "50.00", method: "cash" });
        await back("20.00");
        await done(visited["id"]);
        expect([num((await stand.row("bookings", visited["id"]))["points_base"]), await balance()]).toEqual([90, held + 90]);
        await back("30.00");
        expect([num((await stand.row("bookings", visited["id"]))["refunded"]), await balance()]).toEqual([50, held + 90]);
      }, 120_000);

      it("a member's price brings points for what was asked, and stands beside a reward", async () => {
        const group = await stand.create("offers_groups", { name: "Friends of the studio" });
        await stand.create("offers_group_members", { group_id: group["id"], email: AMA });
        await stand.create("offers_offers", { name: "Friends", public_name: { "en-US": "Friends' price" }, gives: "percent", value: "10", trigger: "automatic", applies_to: "order", group_id: group["id"], combinable: true });
        const friends = (await stand.rows("offers_offers")).find((o) => o["name"] === "Friends")!["id"];
        await stand.patch("offers_offers", friends, { status: "active" });
        const held = (await balance())!;
        await nextHour();
        const quote = await page.priceVisit("studio", await visit("Signature Facial", AMA), null).catch((error: unknown) => {
          throw new Error(`${String(error)} ${JSON.stringify((error as { params?: unknown }).params)}`);
        });
        expect([quote.price, quote.discount]).toEqual([110, 11]);
        const visited = await book(page, "Signature Facial", AMA);
        expect(num(visited["net_price"])).toBe(99);
        await done(visited["id"]);
        expect(await balance()).toBe(held + 99);
        await stand.patch("offers_offers", friends, { status: "paused" });
      }, 180_000);

      it("a visit a pack paid brings none, counted by money or by visit", async () => {
        const held = (await balance())!;
        // Bought and paid on the page, as somebody who manages payments rehearses it.
        const setting = (await stand.rows("settings"))[0]!["id"];
        await stand.patch("settings", setting, { online_payments: "on" });
        ok(await stand.staff.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "bookings", enabled: true }));
        const { rehearsal } = (await stand.rehearsing()) as unknown as { rehearsal: { cookie: string; csrf: string } };
        const buyer = tab({ cookie: rehearsal.cookie }, rehearsal.csrf);
        await signIn(buyer, AMA);
        const product = (await stand.rows("pack_products")).find((p) => p["name"] === "Movement Ten")!;
        const bought = await buyer.buyPack(String(product["id"]), { buyer_name: "Ama Points", buyer_email: AMA, language: "en-US" }, retryKey("pk"));
        await stand.payDemo(bought.payUrl!);
        const pack = await until(async () => (await page.held()).packs.find((p) => p["public_name"] === "Movement Ten"), "the pack held", 60_000);
        await stand.patch("settings", setting, { online_payments: "off" });
        // A visit two days ahead, whose early-start box nobody has ticked yet: the pack is offered for it all the same.
        expect(await page.packCovers("studio", { ...(await visit("Reformer Pilates, private", AMA)), early: false }, pack["id"])).toBe(true);
        // The desk names it beside its client.
        const kept = Object.values((await (await deskOf(callers.desk)).load()).offers ?? {}).flat().filter((line) => line.title === "Movement Ten" && line.figure === "0/10");
        expect(kept.map((line) => line.kind)).toEqual(["pack"]);
        // The sale of a pack brings none either: points are for the visits.
        expect(await balance()).toBe(held);
        for (const by of ["money", "order"]) {
          await program({ points_by: by });
          const visited = await book(page, "Reformer Pilates, private", AMA, { pack: String(pack["id"]) });
          expect(num(visited["net_price"])).toBe(0);
          await done(visited["id"]);
          expect([num((await stand.row("bookings", visited["id"]))["points_base"]), await balance()], by).toEqual([0, held]);
        }
        await program({ points_by: "money" });
      }, 240_000);

      it("swaps for a reward, never beyond the balance and never twice for one press; undone, the points are back", async () => {
        const member = (await stand.rows("offers_points_members")).find((one) => one["email"] === AMA)!;
        const now = (await balance())!;
        await stand.create("offers_points_adjustments", { member_id: member["id"], points: 120 - now, reason: "Set right" });
        expect(await balance()).toBe(120);
        const press = key();
        await act({ kind: "swap", reward: String(tenOff["id"]) }, press);
        await act({ kind: "swap", reward: String(tenOff["id"]) }, press).catch(() => undefined);
        const one = await mine();
        expect([one.member!.balance, one.held.map((held) => [held.name, held.points, held.here])]).toEqual([70, [["$10 off", 50, true]]]);
        await act({ kind: "undo", voucher: one.held[0]!.id });
        expect([await balance(), (await mine()).held]).toEqual([120, []]);
        for (let i = 0; i < 2; i += 1) await act({ kind: "swap", reward: String(tenOff["id"]) });
        expect([(await refusal(act({ kind: "swap", reward: String(tenOff["id"]) }))).status, await balance()]).toEqual([409, 20]);
        // At the desk they are rewards, never a pack.
        const lines = Object.values((await (await deskOf(callers.desk)).load()).offers ?? {}).flat().filter((line) => line.title === "$10 off");
        expect(lines.map((line) => line.kind)).toEqual(["reward", "reward"]);
      }, 120_000);

      it("a reward comes off a visit as the customer's own, comes back when it is cancelled, and is nobody else's", async () => {
        const [reward] = (await mine()).held;
        const other = tab();
        await nextHour();
        const theirs = await visit("Signature Facial", `eve.${engine}@lumen-guests.dev`);
        expect(refusalOf((await refusal(other.priceVisit("studio", theirs, reward!.id))) as never, true)).toBe("offers-refused");
        expect(await page.priceVisit("studio", await visit("Signature Facial", AMA), reward!.id)).toMatchObject({ price: 110, discount: 10 });
        // Beside a member's price that may be combined: both come off, a tenth and $10.
        const friends = (await stand.rows("offers_offers")).find((o) => o["name"] === "Friends")!["id"];
        await stand.patch("offers_offers", friends, { status: "active" });
        const both = await page.priceVisit("studio", await visit("Signature Facial", AMA), reward!.id);
        expect([both.price, both.discount]).toEqual([110, 21]);
        await stand.patch("offers_offers", friends, { status: "paused" });
        const visited = await book(page, "Signature Facial", AMA, { reward: reward!.id });
        expect([num(visited["net_price"]), (await mine()).held.length]).toEqual([100, 1]);
        await doors.desk.moveBooking((await stand.row("bookings", visited["id"])) as never, "cancelled", { cancelled_by: "studio", cancel_reason: "Noor is ill." });
        await until(async () => ((await mine()).held.length === 2 ? true : undefined), "the reward back", 30_000);
        const again = await book(page, "Signature Facial", AMA, { reward: reward!.id });
        await done(again["id"]);
        // Points for what it came to, and a used reward is undone no more.
        expect(await balance()).toBe(120);
        expect((await refusal(act({ kind: "undo", voucher: reward!.id }))).status).toBeGreaterThanOrEqual(400);
        expect(await balance()).toBe(120);
      }, 240_000);

      it("Offers switched off: a visit with nothing of it is booked and done, a reward is refused by name", async () => {
        const held = (await mine()).held[0]!;
        const waits = await book(page, "Cut & Style", AMA);
        ok(await stand.staff.patch("/api/v1/add-ons/offers", { attachedTo: "bookings", enabled: false }));
        await done(waits["id"]);
        const plain = await book(tab(), "Cut & Style", `off.${engine}@lumen-guests.dev`);
        expect(num(plain["net_price"])).toBe(78);
        await done(plain["id"]);
        await nextHour();
        const said = await refusal(page.book("studio", await visit("Cut & Style", AMA), retryKey("off"), { codes: [heldCode(held.id)] }));
        expect([said.params?.["reason"], refusalOf(said as never, true)], JSON.stringify([said.code, said.params])).toEqual(["add-on-off", "offers-off"]);
        expect(await tab().pointsProgram()).toBeNull();
        const desk = await deskOf(callers.desk);
        await (await deskOf(callers.owner)).carryPoints();
        expect([(await stand.rows("points_rules"))[0]!["points_on"] ?? null, await desk.clientPoints(AMA)]).toEqual([null, null]);
        ok(await stand.staff.patch("/api/v1/add-ons/offers", { attachedTo: "bookings", enabled: true, publicAccess: true }));
        await (await deskOf(callers.owner)).carryPoints();
        expect((await tab().pointsProgram())!.rules.each).toBe(1);
      }, 240_000);

      it("leaves with their own press: the points end, and the studio keeps none of it", async () => {
        await act({ kind: "leave" });
        expect([await balance(), await (await deskOf(callers.desk)).clientPoints(AMA)]).toEqual([null, null]);
        // They used a reward these days: an Offers that keeps such an address for a while marks the row as nobody's membership.
        expect((await stand.rows("offers_points_members")).filter((one) => one["email"] === AMA).map((one) => one["state"])).toEqual(rated ? ["left"] : []);
        await act({ kind: "join", name: "Ama", language: "en-US" });
        expect(await balance()).toBe(0);
      }, 120_000);
    });
  });
});
