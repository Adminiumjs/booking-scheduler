/**
 * THE UPDATE OF A STUDIO WHOSE OFFERS & GIFT CARDS KEEPS NO POINTS YET.
 *
 * The last release (0.2.16) with the add-on's release before points (`CONTRACT_OLD_ADD_ONS_REPO`), updated in place to
 * this build and the add-on left as it is: member prices and codes work, no points are spoken of, and visits, those
 * booked before the update too, are done and refunded. The add-on updated after it, and the program switched on: a
 * visit booked before all of it brings its points once it is done.
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LumenDoor } from "../customer/door.ts";
import type { AdminiumDesk } from "../desk/adminiumDesk.ts";
import { addOnBundle, appBundle, Caller, ENGINES, missing, missingAddOn, OLD_ADD_ONS_REPO, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { deskOf, memberOf } from "./people.ts";
import { ADD_ONS, ADMIN, CLOCK, inbox, isCodeMail, num, retryKey, standUp, type Row, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? (OLD_ADD_ONS_REPO === "" ? "CONTRACT_OLD_ADD_ONS_REPO is not set" : (ADD_ONS.map((key) => missingAddOn(key, OLD_ADD_ONS_REPO)).find((reason) => reason !== null) ?? null));
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the points update contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 270;

/** The last release, and the commit `v0.2.16` names (a checkout without tags has it too). */
const LAST = "0.2.16";
const LAST_COMMIT = "447fe24";
const shipped = (file: string) => execFileSync("git", ["-C", fileURLToPath(new URL("../..", import.meta.url)), "show", `${LAST_COMMIT}:${file}`], { encoding: "utf8", maxBuffer: 64_000_000 });

describe.skipIf(why !== null)(`an Offers & gift cards from before points, and the update${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const OLU = `olu.points.${engine}@lumen-guests.dev`;
      let stand: Stand;
      let desk: Caller;
      let door: AdminiumDesk;
      let owner: Caller;
      let clock = CLOCK;
      const earlier: Row[] = [];

      const tab = async () => {
        const doc = ok(await new Caller(stand.server.base).get<Record<string, unknown>>("/apps/bookings/customer/surface-config.json"));
        return new LumenDoor(
          { baseUrl: stand.server.base, publishableKey: String(doc["publishableKey"]), publicKeys: doc["publicKeys"] as Record<string, string>, tables: doc["tables"] as Record<string, string>, addOns: doc["addOns"] as Record<string, { present?: boolean }> },
          { fetch: (input, init) => fetch(input, { ...init, headers: { ...Object.fromEntries(new Headers(init?.headers)), origin: stand.server.base } }) },
        );
      };
      const book = async (guest: LumenDoor, email = OLU): Promise<Row> => {
        clock += 61 * 60_000;
        await stand.server.setClock(clock);
        const service = (await stand.rows("services")).find((s) => s["name"] === "Cut & Style")!;
        const day = (await guest.days(String(service["id"]), null, "2026-09-18", 20)).find((d) => d.state === "open" && d.open > 0)!.date;
        const time = (await guest.times(String(service["id"]), null, day)).find((t) => t.state === "free")!.time;
        const made = await guest.book("studio", { service_id: service["id"], starts_at: new Date(`${day}T${time}:00-07:00`).toISOString(), name: "Olu Before", email, language: "en-US", channel: "page", early: true }, retryKey("up"));
        return stand.row("bookings", made.row["id"]);
      };
      const done = async (id: unknown, settled?: () => Promise<true | undefined>) => {
        const day = Date.parse(String((await stand.row("bookings", id))["starts_at"]));
        // A session nobody used for seven days ends: on the way to a visit further off, both look in every few days.
        for (let at = clock + 5 * 86_400_000; at < day; at += 5 * 86_400_000) {
          await stand.server.setClock(at);
          await Promise.all([stand.row("bookings", id), desk.get("/api/v1/bootstrap")]);
        }
        await stand.server.setClock(day);
        for (const to of ["arrived", "done"]) await door.moveBooking((await stand.row("bookings", id)) as never, to);
        // What a rule does with it is done on that day too: the server's clock is not turned back before.
        if (settled !== undefined) await until(settled, "what follows from the visit", 90_000);
        await stand.server.setClock(clock);
        expect((await stand.row("bookings", id))["state"]).toBe("done");
      };
      const signIn = async (guest: LumenDoor) => {
        const before = (await inbox(stand.server)).length;
        await guest.requestSignIn(OLU, "en-US");
        const mail = await until(async () => (await inbox(stand.server)).slice(before).find((m) => m.to.includes(OLU) && isCodeMail(m)), "the code", 90_000);
        expect((await guest.verifySignIn(OLU, /\b(\d{6})\b/.exec(mail.text)![1]!)).ok).toBe(true);
      };
      const back = async (id: unknown) => {
        // Only what was paid goes back.
        await stand.create("payments", { booking_id: id, kind: "taken", amount: "8.00", method: "cash" });
        await stand.create("payments", { booking_id: id, kind: "given_back", amount: "8.00", method: "cash" });
        return num((await stand.row("bookings", id))["refunded"]);
      };

      beforeAll(async () => {
        const manifest = shipped("manifest.json");
        expect((JSON.parse(manifest) as Row)["version"]).toBe(LAST);
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "points_up", { manifest, sampleText: shipped("seeds/bookings.sample.json"), addOnsRepo: OLD_ADD_ONS_REPO });
        await stand.create("customers", { name: "Olu Before", email: OLU, language: "en-US" });
        // The first is somebody else's: it is done just before points are switched on, and the rule that looks at a done visit
        // comes by once a minute, so it may still count.
        for (const email of [`other.points.${engine}@lumen-guests.dev`, OLU]) earlier.push(await book(await tab(), email));
      }, 900_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("updates with the add-on as it is, and asks the operator what its people may do more", async () => {
        const app = appBundle();
        expect([200, 201]).toContain((await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer)).status);
        const plan = ok(await stand.staff.post<{ plan: { installable: boolean; problems: unknown[]; checksum: string } }>("/api/v1/apps/plan", { key: app.key, version: app.version, connectionId: stand.connectionId })).plan;
        expect([plan.installable, plan.problems]).toEqual([true, []]);
        const asked: string[] = [];
        const said: Record<string, true> = {};
        for (;;) {
          const reply = await stand.staff.post<{ from?: string; to?: string; app?: { rules?: { skipped: unknown[] } } }>("/api/v1/apps/bookings/update", { planChecksum: plan.checksum, publicAccess: true, ...said });
          if (reply.status === 200) {
            expect([reply.body.from, reply.body.to]).toEqual([LAST, app.version]);
            break;
          }
          const reason = String(reply.details["reason"]);
          const answer = { ROLE_GRANTS_ADDED: "roleGrants", ROLE_TABLES_WIDER: "roleTables", PUBLIC_WIDER: "publicWider" }[reason];
          expect(answer !== undefined && asked.length < 4, JSON.stringify(reply.body).slice(0, 1500)).toBe(true);
          asked.push(reason);
          said[answer!] = true;
        }
        console.info(`[update beside an older Offers, ${engine}] the operator is asked: ${asked.join(", ")}`);
        await stand.staff.signIn(ADMIN.email, ADMIN.password);
        desk = (await memberOf(stand, /front/i, `desk.up.${engine}`)).caller;
        owner = (await memberOf(stand, /^owner$/i, `owner.up.${engine}`)).caller;
        door = await deskOf(desk);
      }, 240_000);

      it("books, finishes and refunds visits, one from before the update too, and speaks of no points", async () => {
        await (await deskOf(owner)).carryPoints();
        const guest = await tab();
        expect([await guest.pointsProgram(), await door.clientPoints(OLU), await stand.rows("points_rules")]).toEqual([null, null, []]);
        await done(earlier[0]!["id"]);
        expect(await back(earlier[0]!["id"])).toBe(8);
        // Of somebody else: an address books three times a day online.
        const now = await book(guest, `other.points.${engine}@lumen-guests.dev`);
        await done(now["id"]);
        expect(await back(now["id"])).toBe(8);
        expect([now["points_on"] ?? null, (await stand.row("bookings", now["id"]))["points_due"] ?? null]).toEqual([null, null]);
      }, 240_000);

      it("collects once the add-on is updated and its owner switches points on, for a visit booked long before too", async () => {
        const offers = addOnBundle("offers");
        expect([200, 201]).toContain((await stand.staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(offers.integrity)}`, offers.buffer)).status);
        const planned = ok(await stand.staff.post<{ checksum?: string }>("/api/v1/add-ons/offers/update/plan", { to: offers.version }));
        const reply = await stand.staff.post("/api/v1/add-ons/offers/update", { to: offers.version, ...(planned.checksum === undefined ? {} : { planChecksum: planned.checksum }), publicAccess: true, publicWider: true, roleTables: true });
        expect(reply.status, JSON.stringify(reply.body).slice(0, 1500)).toBe(200);
        await stand.staff.signIn(ADMIN.email, ADMIN.password);
        await stand.patch("offers_settings", (await stand.rows("offers_settings"))[0]!["id"], { points_state: "on", points_by: "money", points_each: "1.00", points_terms: "You can leave at any time.", points_terms_version: "1" });
        door = await deskOf(desk);
        await (await deskOf(owner)).carryPoints();

        const guest = await tab();
        await signIn(guest);
        const program = (await guest.pointsProgram())!;
        expect(program.rules.each).toBe(1);
        await guest.pointsAct({ kind: "join", name: "Olu", language: "en-US" }, randomBytes(18).toString("base64url"));
        const next = await book(guest);
        await done(next["id"]);
        if ((await guest.me().catch(() => null)) === null) await signIn(guest);
        const balance = async () => (await guest.myPoints(program, "2026-09-15")).member!.balance;
        expect(await balance()).toBe(78);
        await done(earlier[1]!["id"], async () => (num((await stand.row("bookings", earlier[1]!["id"]))["points_due"]) === 1 ? true : undefined));
        if ((await guest.me().catch(() => null)) === null) await signIn(guest);
        expect(await balance()).toBe(156);
        expect((await door.clientPoints(OLU))?.balance).toBe(156);
        // Switching on reaches back to no visit done long before: of the sample's hundreds none counts.
        const all = await stand.rows("bookings");
        const ours = [...earlier.map((one) => String(one["id"])), String(next["id"])];
        expect(all.filter((one) => one["state"] === "done").length).toBeGreaterThan(300);
        expect(all.filter((one) => num(one["points_due"]) === 1 && !ours.includes(String(one["id"])) && one["email"] !== `other.points.${engine}@lumen-guests.dev`)).toEqual([]);
      }, 300_000);
    });
  });
});
