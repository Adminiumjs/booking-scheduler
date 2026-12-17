/**
 * LUMEN'S REVIEW CONTRACT: WHO IS ASKED, AND HOW A REVIEW GOES OUT (Adminium 0.4.0-rc.5).
 *
 * On SQLite, Postgres and MySQL, against the Adminium under test:
 *
 *   A. a new install, its sample added:
 *      1. the settings row is seeded to publish at once, holding flagged ones, with no note, and reviews shown;
 *      2. a visit booked on a guest page is asked after it; one staff booked is asked only once they ticked "Told
 *         about the review e-mail" (by the desk's own door), and one they did not tick gets no request;
 *      3. "publish at once, hold flagged ones": a clean review is published, and the thanks are told so; one with a
 *         phone number waits, and the desk reads why: held, for "phone";
 *      4. "check each one first": a clean review waits, with no reason; "no filter": it is published;
 *      5. Delete: a front-desk person is refused, and does not hold `reviews.delete`; the Super Admin deletes it with
 *         a reason from the list, and it is gone; a reason off the list is refused;
 *      6. reviews off the site: the request mail does not say "good and bad alike", the guest pages read no reviews,
 *         a review sent then waits, private for good ("site-off"), and Publish is refused;
 *      7. a walk-in the front desk books on the dashboard's own form (Adminium 0.4.0-rc.10): a new address makes a
 *         customer with the booking's name, phone and language, and links the booking, so a ticked visit is asked
 *         after it and an unticked one is not; an address on file, in another case, links nobody and makes nobody.
 *
 *   B. a studio on 0.2.10, updated in place to this build:
 *      1. the update asks nothing new and skips no rule;
 *      2. the settings row reads "check each one first", with the one-time note, reviews shown;
 *      3. a visit booked online before the update is asked; one staff booked before it is not.
 *
 *   C. a studio on the last release (0.2.11), updated in place to this build:
 *      1. the update skips no rule;
 *      2. a walk-in the front desk books after it is made a customer, and the booking linked; before it, nobody was.
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { AdminiumDesk } from "../desk/adminiumDesk.ts";
import type { DeskData } from "../desk/door.ts";
import { createSessionTransport } from "../desk/transport/sessionSource.ts";
import { loadStaffConfig } from "../desk/transport/staffConnection.ts";
import { LumenDoor, type Row, type Served } from "../customer/door.ts";
import { emailWords } from "../manifest/emails.ts";
import { appBundle, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { MANIFEST_TEXT } from "./release.ts";
import { ADD_ONS, ADMIN, inbox, retryKey, sampleBeforeMemberships, sampleBeforeTold, standUp, yes, type Mail, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the review contract must run here, and cannot: ${why}`);
vi.setConfig({ testTimeout: 240_000 });
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 390;
const REPO = fileURLToPath(new URL("../..", import.meta.url));

const pdt = (day: string, time: string) => new Date(`${day}T${time}:00-07:00`).toISOString();
const at = (day: string, time: string) => Date.parse(pdt(day, time));
const plusDays = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const linkIn = (text: string, path: string) => new RegExp(`https?://[^\\s"]*${path}#([A-Za-z0-9_.-]+)`).exec(text)?.[1];
const ALIKE = emailWords()["en-US"].reviewAlike;
/** The server's public https address: a review request carries its link to say no only with one. */
const PUBLIC = "https://studio.lumen-guests.dev";

/** The release before the review settings, as it shipped: the update this build is to a studio on it. */
const LAST = "0.2.10";
/** The commit `v0.2.10` names (a checkout without tags has it too). */
const LAST_COMMIT = "0c12080";
/** The last release, before a walk-in was made a customer, and the commit `v0.2.11` names. */
const PREVIOUS = "0.2.11";
const PREVIOUS_COMMIT = "24fa945";
const NEXT = (JSON.parse(MANIFEST_TEXT) as { version: string }).version;
const shipped = (file: string, commit = LAST_COMMIT) => execFileSync("git", ["-C", REPO, "show", `${commit}:${file}`], { encoding: "utf8", maxBuffer: 64_000_000 });

/** One engine's studio, and the doors into it. */
function studio(engine: string, get: () => Stand) {
  let served: Served | null = null;
  const address = (who: string) => `${who}.rv.${engine}@lumen-guests.dev`;
  const open = async () => {
    const stand = get();
    if (served === null) {
      const doc = ok(await new Caller(stand.server.base).get<Record<string, unknown>>("/apps/bookings/customer/surface-config.json"));
      served = { baseUrl: stand.server.base, publishableKey: stand.studioKey, publicKeys: doc["publicKeys"] as Record<string, string>, tables: doc["tables"] as Record<string, string>, addOns: doc["addOns"] as Record<string, { present?: boolean }> };
    }
    return served;
  };
  const tab = async () => {
    const stand = get();
    const fetcher: typeof fetch = (input, init) => {
      const headers = new Headers(init?.headers);
      headers.set("origin", stand.server.base);
      return fetch(input, { ...init, headers });
    };
    return new LumenDoor({ ...(await open()), baseUrl: stand.server.base }, { fetch: fetcher });
  };
  const doorFor = async (caller: Caller): Promise<AdminiumDesk> => {
    const cfg = await loadStaffConfig({ hostedStaff: true, base: "/apps/bookings/staff/", fetchImpl: caller.fetchAs() });
    if (cfg === null) throw new Error("no staff config");
    const transport = createSessionTransport({
      tableOfRef: cfg.tables,
      connectionId: cfg.connectionId ?? undefined,
      installId: cfg.installId,
      staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
      fetchImpl: caller.fetchAs(),
    });
    const said = cfg.now === undefined || cfg.now === null ? Number.NaN : Date.parse(cfg.now);
    return new AdminiumDesk(transport, cfg, { skew: Number.isNaN(said) ? 0 : said - Date.now() });
  };
  /** A person in one of the app's roles, signed in to its screens. */
  const member = async (role: RegExp, who: string) => {
    const stand = get();
    const roles = ok(await stand.staff.get<{ roles: { id: string; name: string; key?: string }[] }>("/api/v1/roles")).roles;
    const found = roles.find((r) => role.test(r.name) || role.test(r.key ?? ""));
    if (found === undefined) throw new Error(`no role ${String(role)}`);
    const email = `${who}.rv.${engine}@lumen-staff.dev`;
    const invited = ok(await stand.staff.post<{ invite: { token: string } }>("/api/v1/users", { email, name: who, roleIds: [found.id] }), 201);
    const password = `${randomBytes(18).toString("base64url")}Aa1!`;
    ok(await new Caller(stand.server.base, { origin: stand.server.base }).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
    return { email, password };
  };
  /** A door signed in afresh: moving the clock by days ends a staff session, as it would overnight. */
  const signedIn = async (who: { email: string; password: string }) => {
    const caller = new Caller(get().server.base, { origin: get().server.base });
    await caller.signInToScreens(who.email, who.password, "bookings");
    return doorFor(caller);
  };
  const services = async () => Object.fromEntries((await get().rows("services")).map((s) => [String(s["name"]), s]));
  const team = async () => Object.fromEntries((await get().rows("team")).map((t) => [String(t["name"]).split(" ")[0]!, t]));
  /** Separate hours one person has free on the first day from this one that has them. */
  const hours = async (service: Row, person: Row, day: string, count: number) => {
    const door = await tab();
    for (let d = 0; d < 14; d += 1) {
      const date = plusDays(day, d);
      const free = (await door.times(String(service["id"]), String(person["id"]), date)).filter((s) => s.state === "free" && s.time >= "10:00");
      const picked: string[] = [];
      const minute = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
      for (const slot of free) if (picked.every((p) => Math.abs(minute(slot.time) - minute(p)) >= 90)) picked.push(slot.time);
      if (picked.length >= count) return { date, times: picked.slice(0, count).map((time) => pdt(date, time)) };
    }
    throw new Error(`no day with ${String(count)} free hours`);
  };
  const guestValues = (service: Row, person: Row, starts: string, who: string) => ({
    service_id: service["id"],
    team_id: person["id"],
    starts_at: starts,
    name: `${who[0]!.toUpperCase()}${who.slice(1)} Guest`,
    email: address(who),
    language: "en-US",
    channel: "page" as const,
    early: true,
  });
  const to = async (email: string): Promise<Mail[]> => (await inbox(get().server)).filter((m) => m.to.some((t) => t.toLowerCase().includes(email.toLowerCase())));
  const mailTo = async (email: string, subject: RegExp) => {
    try {
      return await until(async () => (await to(email)).find((m) => subject.test(m.subject)), `a mail to ${email}: ${subject.source}`, 120_000);
    } catch (error) {
      // What the outbox holds for that address: a mail that never came says why here.
      const held = (await get().rows("messages")).filter((m) => String(m["to_address"] ?? "").toLowerCase() === email.toLowerCase());
      throw new Error(`${(error as Error).message}\n${JSON.stringify(held.map((m) => [m["kind"], m["status"], m["due_at"], m["sent_at"], m["skip_reason"], m["error"]]))}`);
    }
  };
  const settings = async () => (await get().rows("settings"))[0]!;
  return { address, tab, doorFor, member, signedIn, services, team, hours, guestValues, to, mailTo, settings };
}

/** This build's package, updated over the studio's release in place: it must skip no rule. */
async function updateInPlace(stand: Stand, from: string): Promise<void> {
  const next = appBundle({ manifest: MANIFEST_TEXT });
  expect(next.version).toBe(NEXT);
  ok(await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(next.integrity)}`, next.buffer));
  const plan = ok(await stand.staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: "bookings", version: NEXT, connectionId: stand.connectionId })).plan;
  expect([plan.installable, plan.problems], JSON.stringify(plan).slice(0, 2000)).toEqual([true, []]);
  const updated = await stand.staff.post<{ from: string; to: string; app: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/bookings/update?connectionId=${encodeURIComponent(stand.connectionId)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleGrants: true, roleTables: true });
  expect(updated.status, JSON.stringify(updated.body).slice(0, 1500)).toBe(200);
  expect([updated.body.from, updated.body.to]).toEqual([from, NEXT]);
  expect(JSON.stringify(updated.body.app.rules?.skipped ?? [])).toBe("[]");
}

describe.skipIf(why !== null)(`reviews: who is asked, and how they go out${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const ports = PORT_BASE + index * 3 * PORTS_PER_ENGINE;

      describe("A. a new install, its sample added", () => {
        let stand: Stand;
        const s = studio(engine, () => stand);
        let front: { email: string; password: string };
        /** The visits of the first evening, by who made them. */
        const visit: Record<string, Row> = {};
        const token: Record<string, string> = {};
        let day = "";
        /** The last day a test booked: the next one books after it. */
        let later = "";
        let desk: AdminiumDesk;
        let data: DeskData;

        beforeAll(async () => {
          stand = await standUp(engine as Engine, ports, "reviews");
          ok(await stand.staff.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "bookings", enabled: true }));
          // A review request goes only with its link to say no, which needs the server's public https address.
          ok(await stand.staff.put("/api/v1/settings/email", { publicOrigin: PUBLIC }));
          front = await s.member(/front/i, "jun");
        }, 900_000);

        afterAll(async () => {
          await stand?.server.stop();
        });

        it("seeds the settings row to publish at once, holding flagged ones, with no note, reviews shown", async () => {
          const row = await s.settings();
          expect([row["reviews_publish"], yes(row["reviews_publish_note"]), yes(row["reviews_public"]), Number(row["reviews_shown"])]).toEqual(["hold", false, true, 1]);
        });

        it("asks a visit booked on a guest page, and one staff booked only once they ticked that they told the guest", async () => {
          const services = await s.services();
          const team = await s.team();
          const service = services["Gel Manicure"]!;
          const ivy = team["Ivy"]!;
          const free = await s.hours(service, ivy, "2026-09-22", 6);
          day = free.date;
          await stand.server.setClock(at(day, "07:30"));
          for (const [i, who] of ["ada", "ben", "cy", "eve"].entries()) {
            visit[who] = (await (await s.tab()).book("studio", s.guestValues(service, ivy, free.times[i]!, who), retryKey(`rv-${who}`))).row;
          }
          desk = await s.signedIn(front);
          data = await desk.load();
          // Told, through the desk's own door, as the tick sends it; not told, as the dashboard's form makes one. Tia is a
          // client the studio knows: a review link goes only to the address on the person's own row.
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          const tia = await stand.create("customers", { name: "Tia Told", email: s.address("tia") });
          desk = await s.signedIn(front);
          data = await desk.load();
          visit["told"] = await desk.createBooking({ service: service["id"] as string, person: ivy["id"] as string, startsAt: free.times[4]!, customer: { id: String(tia["id"]), name: "Tia Told", email: s.address("tia"), phone: null }, depositLink: false, told: true, key: retryKey("rv-told") });
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          visit["untold"] = await stand.create("bookings", { service_id: service["id"], team_id: ivy["id"], starts_at: free.times[5]!, name: "Uma Untold", email: s.address("uma"), language: "en-US", channel: "desk" });
          const made = await Promise.all(Object.values(visit).map((v) => stand.row("bookings", v["id"])));
          expect(made.map((b) => [b["made_from"], yes(b["told_reviews"])])).toEqual([["online", false], ["online", false], ["online", false], ["online", false], ["desk", true], ["desk", false]]);

          await stand.server.setClock(at(day, "19:00"));
          desk = await s.signedIn(front);
          data = await desk.load();
          for (const v of Object.values(visit)) await desk.moveBooking(data.bookings.find((b) => String(b.id) === String(v["id"]))!, "arrived");
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          const asked = await Promise.all(Object.values(visit).map(async (v) => Number((await stand.row("bookings", v["id"]))["review_ask"])));
          expect(asked).toEqual([1, 1, 1, 1, 1, 0]);
          // The request is queued for the morning after, for each visit asked and for no other.
          const queued = (await stand.rows("messages")).filter((m) => m["kind"] === "review_request").map((m) => String(m["booking_id"]));
          expect(Object.entries(visit).filter(([, v]) => queued.includes(String(v["id"]))).map(([who]) => who), JSON.stringify((await stand.rows("messages")).filter((m) => Object.values(visit).some((v) => String(v["id"]) === String(m["booking_id"]))).map((m) => [m["booking_id"], m["kind"], m["status"], m["due_at"], m["skip_reason"]]))).toEqual(["ada", "ben", "cy", "eve", "told"]);

          await stand.server.setClock(at(plusDays(day, 1), "10:05"));
          for (const [who, email] of [["ada", "ada"], ["ben", "ben"], ["cy", "cy"], ["told", "tia"]] as const) {
            const mail = await s.mailTo(s.address(email), /How was your/);
            expect(mail.text).toContain(ALIKE);
            token[who] = linkIn(mail.text, "/review")!;
            expect(token[who], who).toBeTruthy();
          }
          await s.mailTo(s.address("eve"), /How was your/);
          await new Promise((resolve) => setTimeout(resolve, 3_000));
          expect((await s.to(s.address("uma"))).filter((m) => /How was your|One last question/.test(m.subject))).toEqual([]);
        });

        it("publishes a clean review at once and holds one with a phone number, saying why", async () => {
          const door = await s.tab();
          expect(await door.sendReviewLink(token["ada"]!, 5, "Lovely nails, calm room.")).toBe("published");
          expect(await door.sendReviewLink(token["ben"]!, 4, "Good. Call me on 415 555 0134 about the next one.")).toBe("waiting");
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          desk = await s.signedIn(front);
          data = await desk.load();
          const reviews = data.reviews!.reviews;
          const ada = reviews.find((r) => String(r["subject_key"]) === String(visit["ada"]!["id"]))!;
          const ben = reviews.find((r) => String(r["subject_key"]) === String(visit["ben"]!["id"]))!;
          expect([ada["state"], ben["state"]]).toEqual(["published", "waiting"]);
          expect(data.reviews!.holds?.[String(ben.id)]).toEqual({ reasons: ["phone"], private: null, mode: "hold", held: true });
        });

        it("in 'check each one first' a clean review waits with no reason; with no filter it goes up", async () => {
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          await stand.patch("settings", (await s.settings())["id"], { reviews_publish: "check" });
          const door = await s.tab();
          expect(await door.sendReviewLink(token["cy"]!, 5, "Spot on.")).toBe("waiting");
          await stand.patch("settings", (await s.settings())["id"], { reviews_publish: "open" });
          expect(await door.sendReviewLink(token["told"]!, 3, "Fine, a little rushed.")).toBe("published");
          desk = await s.signedIn(front);
          data = await desk.load();
          const cy = data.reviews!.reviews.find((r) => String(r["subject_key"]) === String(visit["cy"]!["id"]))!;
          expect(data.reviews!.holds?.[String(cy.id)]).toEqual({ reasons: [], private: null, mode: "check", held: false });
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          await stand.patch("settings", (await s.settings())["id"], { reviews_publish: "hold" });
        });

        it("Delete is the Super Admin's and the Admin's only, with a reason from the list", async () => {
          desk = await s.signedIn(front);
          data = await desk.load();
          expect(await desk.systemActions()).not.toContain("reviews.delete");
          const ben = data.reviews!.reviews.find((r) => String(r["subject_key"]) === String(visit["ben"]!["id"]))!;
          await expect(desk.deleteReview(ben, "names-someone")).rejects.toBeTruthy();
          const admin = await s.signedIn(ADMIN);
          expect(await admin.systemActions()).toContain("reviews.delete");
          await admin.load();
          await expect(admin.deleteReview(ben, "low-rating")).rejects.toBeTruthy();
          await admin.deleteReview(ben, "names-someone");
          const after = await admin.load();
          expect(after.reviews!.reviews.some((r) => String(r.id) === String(ben.id))).toBe(false);
        });

        it("off the site: no 'good and bad alike', no reviews on the guest pages, a review sent then private for good", async () => {
          const services = await s.services();
          const team = await s.team();
          const free = await s.hours(services["Gel Manicure"]!, team["Ivy"]!, plusDays(day, 2), 1);
          later = free.date;
          await stand.server.setClock(at(free.date, "07:30"));
          const off = (await (await s.tab()).book("studio", s.guestValues(services["Gel Manicure"]!, team["Ivy"]!, free.times[0]!, "olly"), retryKey("rv-olly"))).row;
          await stand.server.setClock(at(free.date, "19:00"));
          desk = await s.signedIn(front);
          data = await desk.load();
          await desk.moveBooking(data.bookings.find((b) => String(b.id) === String(off["id"]))!, "arrived");
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          await stand.patch("settings", (await s.settings())["id"], { reviews_public: false });
          try {
            await stand.server.setClock(at(plusDays(free.date, 1), "10:05"));
            const mail = await s.mailTo(s.address("olly"), /How was your/);
            expect(mail.text).not.toContain(ALIKE);
            const door = await s.tab();
            expect(await door.reviews(10)).toBeNull();
            expect(await door.sendReviewLink(linkIn(mail.text, "/review")!, 5, "Kept to the team.")).toBe("waiting");
            const admin = await s.signedIn(ADMIN);
            const read = await admin.load();
            const olly = read.reviews!.reviews.find((r) => String(r["subject_key"]) === String(off["id"]))!;
            expect(read.reviews!.holds?.[String(olly.id)]?.private).toBe("site-off");
            await expect(admin.saveReview(olly, { state: "published" })).rejects.toBeTruthy();
          } finally {
            await stand.staff.signIn(ADMIN.email, ADMIN.password);
            await stand.patch("settings", (await s.settings())["id"], { reviews_public: true });
          }
        });

        it("makes a walk-in the front desk books on the dashboard's form a customer, and asks them once told", async () => {
          const services = await s.services();
          const team = await s.team();
          const service = services["Gel Manicure"]!;
          const ivy = team["Ivy"]!;
          const free = await s.hours(service, ivy, plusDays(later, 2), 3);
          await stand.server.setClock(at(free.date, "07:30"));
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          const customersBefore = await stand.rows("customers");
          // The front desk, not the Admin: a role that may read and add customers, on the data route the form posts to.
          const caller = new Caller(stand.server.base, { origin: stand.server.base });
          await caller.signInToScreens(front.email, front.password, "bookings");
          const book = async (values: Row) => {
            const reply = await caller.post<{ data: Row }>(stand.data("bookings"), { values: { service_id: service["id"], team_id: ivy["id"], channel: "desk", ...values } });
            expect(reply.status, JSON.stringify(reply.body).slice(0, 800)).toBe(201);
            return reply.body.data;
          };
          const walkIn = await book({ starts_at: free.times[0]!, name: "Wes Walkin", email: s.address("Wes.Walkin"), phone: "+1 415 555 0181", language: "fr-FR", told_reviews: true });
          const untold = await book({ starts_at: free.times[1]!, name: "Una Walkin", email: s.address("una.walkin"), language: "en-US" });
          // Tia is on file (A.2): her address typed in capitals finds nobody, so the desk must pick her on the form.
          const known = await book({ starts_at: free.times[2]!, name: "Tia Again", email: s.address("tia").toUpperCase(), language: "en-US", told_reviews: true });

          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          const customersAfter = await stand.rows("customers");
          const made = customersAfter.filter((c) => !customersBefore.some((b) => String(b["id"]) === String(c["id"]))).sort((a, b) => String(b["name"]).localeCompare(String(a["name"])));
          expect(made.map((c) => [c["name"], String(c["email"]).toLowerCase(), c["phone"] ?? null, c["language"]])).toEqual([
            ["Wes Walkin", s.address("wes.walkin"), "+1 415 555 0181", "fr-FR"],
            ["Una Walkin", s.address("una.walkin"), null, "en-US"],
          ]);
          const rows = await Promise.all([walkIn, untold, known].map((b) => stand.row("bookings", b["id"])));
          expect(rows.map((b) => ((b["customer_id"] ?? null) === null ? null : String(b["customer_id"])))).toEqual([String(made[0]!["id"]), String(made[1]!["id"]), null]);
          expect(rows.map((b) => [b["made_from"], yes(b["told_reviews"])])).toEqual([["desk", true], ["desk", false], ["desk", true]]);

          await stand.server.setClock(at(free.date, "19:00"));
          desk = await s.signedIn(front);
          data = await desk.load();
          for (const b of rows) await desk.moveBooking(data.bookings.find((x) => String(x.id) === String(b["id"]))!, "arrived");
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          const asked = await Promise.all(rows.map(async (b) => Number((await stand.row("bookings", b["id"]))["review_ask"])));
          expect(asked.slice(0, 2)).toEqual([1, 0]);

          await stand.server.setClock(at(plusDays(free.date, 1), "10:05"));
          const requests = async () => (await stand.rows("messages")).filter((m) => m["kind"] === "review_request" && rows.some((b) => String(b["id"]) === String(m["booking_id"])));
          await until(async () => (await requests()).find((m) => String(m["booking_id"]) === String(walkIn["id"]) && m["status"] === "sent"), "the walk-in's review request sent", 120_000);
          const mail = await until(async () => (await s.to(s.address("wes.walkin"))).find((m) => linkIn(m.text, "/review") !== undefined), "the walk-in's review mail", 120_000);
          expect(linkIn(mail.text, "/review")).toBeTruthy();
          await new Promise((resolve) => setTimeout(resolve, 3_000));
          // The unticked walk-in, and the visit for an address on file that the desk did not pick, are asked nothing.
          expect((await requests()).filter((m) => String(m["booking_id"]) !== String(walkIn["id"]) && m["status"] === "sent")).toEqual([]);
          expect((await s.to(s.address("una.walkin"))).filter((m) => linkIn(m.text, "/review") !== undefined)).toEqual([]);
        });
      });

      describe(`B. a studio on ${LAST}, updated in place to this build`, () => {
        let stand: Stand;
        const s = studio(`${engine}u`, () => stand);
        const before: Record<string, Row> = {};

        beforeAll(async () => {
          const manifest = shipped("manifest.json");
          expect((JSON.parse(manifest) as Row)["version"]).toBe(LAST);
          stand = await standUp(engine as Engine, ports + PORTS_PER_ENGINE, "reviews_update", { manifest, sampleText: sampleBeforeTold() });
          ok(await stand.staff.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "bookings", enabled: true }));
          ok(await stand.staff.put("/api/v1/settings/email", { publicOrigin: PUBLIC }));
          const services = await s.services();
          const team = await s.team();
          const free = await s.hours(services["Gel Manicure"]!, team["Ivy"]!, "2026-09-15", 2);
          before["online"] = (await (await s.tab()).book("studio", s.guestValues(services["Gel Manicure"]!, team["Ivy"]!, free.times[0]!, "olga"), retryKey("rvu-olga"))).row;
          before["staff"] = await stand.create("bookings", { service_id: services["Gel Manicure"]!["id"], team_id: team["Ivy"]!["id"], starts_at: free.times[1]!, name: "Sol Staff", email: s.address("sol"), language: "en-US", channel: "desk" });
          await stand.server.setClock(at(free.date, "19:00"));
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          for (const v of Object.values(before)) await stand.patch("bookings", v["id"], { state: "arrived" });
        }, 900_000);

        afterAll(async () => {
          await stand?.server.stop();
        });

        it("updates in place, skipping no rule", async () => {
          await updateInPlace(stand, LAST);
        });

        it("reads 'check each one first', with the one-time note, reviews shown", async () => {
          const row = await s.settings();
          expect([row["reviews_publish"], yes(row["reviews_publish_note"]), yes(row["reviews_public"]), Number(row["reviews_shown"])]).toEqual(["check", true, true, 1]);
        });

        it("asks a visit booked online before the update, and not one staff booked before it", async () => {
          const online = await stand.row("bookings", before["online"]!["id"]);
          const staff = await stand.row("bookings", before["staff"]!["id"]);
          expect([online["made_from"] ?? null, staff["made_from"] ?? null]).toEqual([null, null]);
          expect([Number(online["review_ask"]), Number(staff["review_ask"])]).toEqual([1, 0]);
          await stand.server.setClock(at(plusDays(String(online["starts_at"]).slice(0, 10), 1), "10:05"));
          await s.mailTo(s.address("olga"), /How was your/);
          await new Promise((resolve) => setTimeout(resolve, 3_000));
          expect((await s.to(s.address("sol"))).filter((m) => /How was your/.test(m.subject))).toEqual([]);
        });
      });

      describe(`C. a studio on ${PREVIOUS}, updated in place to this build`, () => {
        let stand: Stand;
        const s = studio(`${engine}w`, () => stand);
        let front: { email: string; password: string };
        let free: { date: string; times: string[] };
        let before: Row;

        /** A booking the front desk makes on the data route the dashboard's form posts to. */
        const walkIn = async (values: Row) => {
          const services = await s.services();
          const team = await s.team();
          const caller = new Caller(stand.server.base, { origin: stand.server.base });
          await caller.signInToScreens(front.email, front.password, "bookings");
          const reply = await caller.post<{ data: Row }>(stand.data("bookings"), { values: { service_id: services["Gel Manicure"]!["id"], team_id: team["Ivy"]!["id"], channel: "desk", language: "en-US", ...values } });
          expect(reply.status, JSON.stringify(reply.body).slice(0, 800)).toBe(201);
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          return stand.row("bookings", reply.body.data["id"]);
        };

        beforeAll(async () => {
          const manifest = shipped("manifest.json", PREVIOUS_COMMIT);
          expect((JSON.parse(manifest) as Row)["version"]).toBe(PREVIOUS);
          stand = await standUp(engine as Engine, ports + 2 * PORTS_PER_ENGINE, "reviews_walkin", { manifest, sampleText: sampleBeforeMemberships() });
          ok(await stand.staff.put("/api/v1/settings/email", { publicOrigin: PUBLIC }));
          front = await s.member(/front/i, "kai");
          const services = await s.services();
          const team = await s.team();
          free = await s.hours(services["Gel Manicure"]!, team["Ivy"]!, "2026-09-16", 2);
          before = await walkIn({ starts_at: free.times[0]!, name: "Ari Before", email: s.address("ari"), told_reviews: true });
        }, 900_000);

        afterAll(async () => {
          await stand?.server.stop();
        });

        it("links nobody before the update", async () => {
          expect(before["customer_id"] ?? null).toBeNull();
          expect((await stand.rows("customers")).some((c) => String(c["email"]).toLowerCase() === s.address("ari"))).toBe(false);
        });

        it("updates in place, skipping no rule", async () => {
          await updateInPlace(stand, PREVIOUS);
        });

        it("makes a walk-in the front desk books after it a customer, and links the booking", async () => {
          const after = await walkIn({ starts_at: free.times[1]!, name: "Bo After", email: s.address("bo"), phone: "+1 415 555 0182", told_reviews: true });
          const made = (await stand.rows("customers")).find((c) => String(c["email"]).toLowerCase() === s.address("bo"));
          expect([made?.["name"], made?.["phone"], made?.["language"]]).toEqual(["Bo After", "+1 415 555 0182", "en-US"]);
          expect(String(after["customer_id"])).toBe(String(made!["id"]));
          // The booking made before the update stays as it was.
          expect((await stand.row("bookings", before["id"]))["customer_id"] ?? null).toBeNull();
        });
      });
    });
  });
});
