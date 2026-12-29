/**
 * THE STUDIO'S LEGAL TEXTS, KEPT BY ADMINIUM PER INSTALL (0.3.86; ON A BOOKING 0.3.87), ON A BUILT ADMINIUM.
 *
 * On each engine, driven through `LumenDoor`, the code the pages call:
 *
 *   A. A studio on this build, with its sample, at Tuesday 15 September 2026, 10:40:
 *      - before anything is published: the public read answers no version and the studio's business from its
 *        settings; Adminium's needs read lists the four texts; a sale sends no version and is taken;
 *      - the owner publishes version 1 in Studio: the page shows it; a booking made then keeps it, with the moment
 *        it was accepted, and its confirmation prints those texts, which version and when, and names the studio on
 *        the model form;
 *      - the desk moves that booking with the version on (Adminium 0.3.87 keeps the state the desk saw through the
 *        rule's check): arrived, then back to booked (an undo move), and a move named from a state the booking has
 *        moved on from is refused; the version stays;
 *      - a gift card bought (payments rehearsed) sends "1": Adminium keeps its id, the moment it was accepted and no
 *        "assumed" mark, and the confirmation prints that version's texts and when they were accepted;
 *      - a sale sent with no version (an old tab) takes the newest, marked assumed; one the owner makes takes it with
 *        no acceptance; nobody changes it afterwards;
 *      - versions 2 and 3 published while a tab still shows 1: its press is refused (`LEGAL_VERSION_MOVED`), the page
 *        reads the texts again and the next press buys under 3; the first sale keeps 1; a tab that showed 2 still
 *        books under 2 (the version 3 replaced, within two hours), and that booking's confirmation prints 2's texts,
 *        not 3's.
 *   B. A studio on each earlier release (0.2.2, 0.2.3) with its texts written in its settings, updated in place to this build:
 *      the four texts are its version 1, the public read answers them with the studio's business, the needs read
 *      lists nothing, and the next booking is made under version 1 and keeps it.
 *
 * It runs with `CONTRACT=1` where a built Adminium is. Product research, not legal advice.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { LumenDoor, type Row, type Served } from "../customer/door.ts";
import { AdminiumDesk } from "../desk/adminiumDesk.ts";
import { createSessionTransport } from "../desk/transport/sessionSource.ts";
import { loadStaffConfig } from "../desk/transport/staffConnection.ts";
import { servedLegalOf } from "../customer/legal-texts.ts";
import { refusalOf } from "../customer/rules.ts";
import { MODEL_FORM } from "../legal/texts.ts";
import { appBundle, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { MANIFEST_TEXT } from "./release.ts";
import { ADD_ONS, ADMIN, inbox, num, retryKey, sampleBeforeTold, standUp, yes, type Mail, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the legal texts contract must run here, and cannot: ${why}`);
vi.setConfig({ testTimeout: 180_000 });
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 300;
const REPO = fileURLToPath(new URL("../..", import.meta.url));

const pdt = (day: string, time: string) => new Date(`${day}T${time}:00-07:00`).toISOString();
const KINDS = ["legal_notice", "privacy", "terms", "withdrawal_info"] as const;
const V1 = {
  legal_notice: "## Who we are\nLumen Studio LLC, 148 Alder Lane, Suite 2, San Francisco",
  privacy: "We keep your name, e-mail and bookings to run them. Version one.",
  terms: "Our terms, version one, published in Studio.",
  withdrawal_info: "How to withdraw, version one, in the studio's own words.",
};
const TERMS_2 = "Our terms, version two.";
const TERMS_3 = "Our terms, version three.";

/** The releases a studio updates from, as they shipped (the commits `v0.2.2` and `v0.2.3` name). */
const RELEASES = [
  { version: "0.2.2", commit: "470d126" },
  { version: "0.2.3", commit: "297ba02" },
] as const;
/** The last release, its texts already in Studio: the update this build is to whoever runs it now. */
const LAST = { version: "0.2.4", commit: "1dc6a6b" } as const;
const releasedManifest = (commit: string) => execFileSync("git", ["-C", REPO, "show", `${commit}:manifest.json`], { encoding: "utf8", maxBuffer: 16_000_000 });
/** This build, as the release that ships it. */
const NEXT = (JSON.parse(MANIFEST_TEXT) as { version: string }).version;

/** What the public legal read answers. */
interface PublicLegal {
  version: number | null;
  texts: Partial<Record<(typeof KINDS)[number], { body: string; source: string }>>;
  identity: { name: string; address?: string | null; email?: string | null; phone?: string | null } | null;
}

describe.skipIf(why !== null)(`the studio's legal texts, kept by Adminium per install${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const ports = PORT_BASE + index * PORTS_PER_ENGINE * (2 + RELEASES.length);

      /** Studio › Legal texts for the one install on `stand`, as the owner writes it. */
      const studio = (stand: Stand) => {
        const at = `?connectionId=${encodeURIComponent(stand.connectionId)}`;
        return {
          draft: async (kind: string, body: string) => ok(await stand.staff.put(`/api/v1/legal/apps/bookings/drafts/${kind}${at}`, { body })),
          publish: async (expect?: number) => ok(await stand.staff.post<{ data: { number: number } }>(`/api/v1/legal/apps/bookings/publish${at}`, expect === undefined ? {} : { expect })).data.number,
          state: async () => ok(await stand.staff.get<{ data: { number: number | null; import?: { state: string } | null } }>(`/api/v1/legal/apps/bookings${at}`)).data,
          versions: async () => ok(await stand.staff.get<{ data: { versions: { number: number; cause: string }[] } }>(`/api/v1/legal/apps/bookings/versions${at}`)).data.versions,
          needs: async () => ok(await stand.staff.get<{ data: { installs: { key: string; scope: string; missing: string[]; identityMissing: boolean; importFailed?: boolean }[] } }>("/api/v1/legal/needs")).data.installs.filter((one) => one.key === "bookings"),
        };
      };
      const publicLegal = async (stand: Stand): Promise<PublicLegal> => ok(await new Caller(stand.server.base, { origin: stand.server.base, authorization: `Bearer ${stand.studioKey}` }).get<{ data: PublicLegal }>("/api/v1/public/legal")).data;
      /** This install's page config, as its pages read it. */
      const servedOf = async (stand: Stand): Promise<Served> => {
        const doc = ok(await new Caller(stand.server.base).get<Record<string, unknown>>("/apps/bookings/customer/surface-config.json"));
        const legal = servedLegalOf(doc["legal"]);
        return {
          baseUrl: stand.server.base,
          publishableKey: stand.studioKey,
          publicKeys: doc["publicKeys"] as Record<string, string>,
          tables: doc["tables"] as Record<string, string>,
          addOns: doc["addOns"] as Record<string, { present?: boolean }>,
          ...(legal === null ? {} : { legal }),
        };
      };
      /** A fresh tab on the studio's pages: this build's door, as a browser on the server's own address. */
      const tabOn = (stand: Stand, served: Served, extra: { cookie?: string; csrf?: string } = {}) => {
        const fetcher: typeof fetch = (input, init) => {
          const headers = new Headers(init?.headers);
          headers.set("origin", stand.server.base);
          if (extra.cookie !== undefined) headers.set("cookie", extra.cookie);
          return fetch(input, { ...init, headers });
        };
        return new LumenDoor({ ...served, ...(extra.csrf === undefined ? {} : { rehearsalToken: extra.csrf }) }, { fetch: fetcher });
      };
      /** A booking's values, the tick given (the visit may be inside 14 days). */
      const values = (services: Record<string, Row>, service: string, starts: string, who: string) => ({
        service_id: services[service]!["id"],
        starts_at: starts,
        name: `${who} Guest`,
        email: `${who.toLowerCase()}.texts.${engine}@lumen-guests.dev`,
        language: "en-US",
        channel: "page" as const,
        early: true,
      });
      /** The first free time of a service from a day on, as the page shows it. */
      const free = async (door: LumenDoor, services: Record<string, Row>, service: string, from: string): Promise<string> => {
        const id = String(services[service]!["id"]);
        const day = (await door.days(id, null, from, 14)).find((d) => d.state === "open" && d.open > 0)!.date;
        const time = (await door.times(id, null, day)).find((t) => t.state === "free")!.time;
        return pdt(day, time);
      };
      /** The desk, as the studio's owner opens it on the server's own address. */
      const deskOf = async (stand: Stand): Promise<AdminiumDesk> => {
        const caller = new Caller(stand.server.base, { origin: stand.server.base });
        await caller.signInToScreens(ADMIN.email, ADMIN.password, "bookings");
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
        const desk = new AdminiumDesk(transport, cfg, { skew: Number.isNaN(said) ? 0 : said - Date.now() });
        await desk.load();
        return desk;
      };
      const mailTo = async (stand: Stand, address: string, subject: RegExp): Promise<Mail> =>
        until(async () => (await inbox(stand.server)).filter((m) => m.to.includes(address) && subject.test(m.subject)).at(-1), `the mail "${subject.source}" to ${address}`, 60_000);

      describe("A. a studio on this build, its texts written in Studio", () => {
        let stand: Stand;
        let served: Served;
        let services: Record<string, Row>;
        let clock = Date.parse("2026-09-15T17:40:00Z");
        const tab = () => tabOn(stand, served);
        /** The operator's tab, rehearsing the checkout (payments on, the demo pay page); a rehearsal lasts a while, so asked again. */
        const buyerTab = async () => {
          ok(await stand.staff.put("/api/v1/payments/rehearsal", { on: true }));
          const doc = ok(await stand.staff.get<{ rehearsal?: { csrfToken: string } }>("/apps/bookings/customer/surface-config.json"));
          return tabOn(stand, served, { cookie: stand.staff.cookies, csrf: doc.rehearsal!.csrfToken });
        };
        const nextHour = async () => {
          clock += 61 * 60_000;
          await stand.server.setClock(clock);
        };
        const amount50 = async () => (await stand.rows("gift_amounts")).find((a) => num(a["amount"]) === 50)!;
        const buyCard = async (door: LumenDoor, who: string) =>
          door.buyCard({ gift_amount_id: (await amount50())["id"], to_name: `${who} Gift`, to_email: `${who.toLowerCase()}.gift.${engine}@lumen-guests.dev` }, { buyer_name: `${who} Giver`, buyer_email: `${who.toLowerCase()}.giver.${engine}@lumen-guests.dev`, language: "en-US" }, retryKey(`card-${who}`));
        const saleMail = async (code: string): Promise<Mail> => until(async () => (await inbox(stand.server)).filter((m) => m.subject.includes(code)).at(-1), `the confirmation of ${code}`, 60_000);

        beforeAll(async () => {
          stand = await standUp(engine as Engine, ports, "texts");
          served = await servedOf(stand);
          services = Object.fromEntries((await stand.rows("services")).map((s) => [String(s["name"]), s]));
          await stand.patch("settings", (await stand.rows("settings"))[0]!["id"], { online_payments: "on" });
          ok(await stand.staff.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "bookings", enabled: true }));
        }, 900_000);

        afterAll(async () => {
          await stand?.server.stop();
        });

        it("says where a booking and a sale send the version, by table, in the install's own config", () => {
          expect(served.legal?.legalVersion).toEqual({ bookings: "legal_version", purchases: "legal_version" });
        });

        it("before anything is published: no version, the studio's business from its settings, the four texts needed", async () => {
          const read = await publicLegal(stand);
          expect([read.version, read.texts]).toEqual([null, {}]);
          expect(read.identity).toMatchObject({ name: "Lumen Studio", address: "148 Alder Lane, Suite 2\n94110\nSan Francisco", email: "hello@lumenstudio.example" });
          const needs = await studio(stand).needs();
          expect(needs.length).toBe(1);
          expect([...needs[0]!.missing].sort()).toEqual([...KINDS].sort());
          expect(needs[0]!.identityMissing).toBe(false);
          // The page shows the settings' own (none) and the app's own privacy and terms; a sale sends no version.
          const rows = await tab().studio();
          expect(rows.legal).toEqual({ version: null, texts: {}, identity: expect.objectContaining({ name: "Lumen Studio" }) as unknown });
          const bought = await buyCard(await buyerTab(), "Zero");
          const sale = await stand.row("purchases", bought.row["id"]);
          expect([sale["legal_version"] ?? null, sale["terms_accepted_at"] ?? null]).toEqual([null, null]);
        });

        it("version 1 published: the page shows it; a booking keeps it, and its confirmation prints it, which version, the studio on the form", async () => {
          for (const kind of KINDS) await studio(stand).draft(kind, V1[kind]);
          expect(await studio(stand).publish(1)).toBe(1);
          const read = await publicLegal(stand);
          expect(read.version).toBe(1);
          expect(Object.fromEntries(Object.entries(read.texts).map(([k, v]) => [k, v.body]))).toEqual(V1);
          expect(await studio(stand).needs()).toEqual([]);

          await nextHour();
          const door = tab();
          expect((await door.studio()).legal?.version).toBe(1);
          const made = await door.book("studio", values(services, "Gel Manicure", await free(door, services, "Gel Manicure", "2026-09-17"), "One"), retryKey("v1"));
          const booking = await stand.row("bookings", made.row["id"]);
          expect(String(booking["legal_version"])).toMatch(/^lgv_/);
          expect(Date.parse(String(booking["terms_accepted_at"])) - clock).toBeGreaterThanOrEqual(0);
          expect(Date.parse(String(booking["terms_accepted_at"])) - clock).toBeLessThan(5 * 60_000);
          expect(yes(booking["legal_assumed"])).toBe(false);
          const mail = await mailTo(stand, `one.texts.${engine}@lumen-guests.dev`, /booked|Booked/);
          expect(mail.text).toContain(V1.terms);
          expect(mail.text).toContain(V1.withdrawal_info);
          expect(mail.text).toContain("The legal texts that apply are version 1.");
          expect(mail.text).toMatch(/You accepted them on .+\./);
          expect(mail.text).toContain(MODEL_FORM["en-US"].title);
          expect(mail.text).toContain("Lumen Studio, 148 Alder Lane, Suite 2");
          expect(mail.text).toContain("hello@lumenstudio.example");
        });

        it("the desk moves a booking that keeps a version: arrived and back (an undo), a move from a state it left refused", async () => {
          // A visit booked through the page under version 1; the desk marks it on its own day, half an hour before.
          const door = tab();
          const starts = await free(door, services, "Cut & Style", "2026-09-15");
          const made = await door.book("studio", values(services, "Cut & Style", starts, "Desk"), retryKey("desk"));
          clock = Date.parse(starts) - 30 * 60_000;
          await stand.server.setClock(clock);
          // Moving the clock by a day ends a staff session, as it would overnight.
          await stand.staff.signIn(ADMIN.email, ADMIN.password);
          const desk = await deskOf(stand);
          const held = await stand.row("bookings", made.row["id"]);
          const version = held["legal_version"];
          expect(String(version)).toMatch(/^lgv_/);
          const arrived = await desk.moveBooking(held as never, "arrived");
          expect(arrived["state"]).toBe("arrived");
          // The undo move names the state the desk saw (`arrived`): Adminium keeps it through the version's check.
          const back = await desk.moveBooking(arrived, "booked");
          expect(back["state"]).toBe("booked");
          // A desk still showing it arrived marks it done: the booking moved on since, so that is refused, never made
          // from booked.
          const stale = await desk.moveBooking(arrived, "done").then(
            () => null,
            (e: unknown) => e as { status?: number; code?: string; params?: Record<string, unknown> },
          );
          expect([stale?.status, stale?.code, stale?.params?.["named"]]).toEqual([409, "STATE_MOVE_REFUSED", "arrived"]);
          const now = await stand.row("bookings", held["id"]);
          expect([now["state"], now["legal_version"], now["terms_accepted_at"]]).toEqual(["booked", version, held["terms_accepted_at"]]);
        });

        it("a gift card bought under version 1 keeps it, with the moment it was accepted, and its confirmation prints it", async () => {
          await nextHour();
          const bought = await buyCard(await buyerTab(), "One");
          const sale = await stand.row("purchases", bought.row["id"]);
          expect(String(sale["legal_version"])).toMatch(/^lgv_/);
          expect(Date.parse(String(sale["terms_accepted_at"])) - clock).toBeGreaterThanOrEqual(0);
          expect(Date.parse(String(sale["terms_accepted_at"])) - clock).toBeLessThan(5 * 60_000);
          expect(yes(sale["legal_assumed"])).toBe(false);
          await stand.payDemo(bought.payUrl!);
          const mail = await saleMail(String(bought.row["code"]));
          expect(mail.text).toContain(V1.terms);
          expect(mail.text).toContain(V1.withdrawal_info);
          expect(mail.text).toContain("The legal texts that apply are version 1.");
          expect(mail.text).toMatch(/You accepted them on .+\./);
          expect(mail.text).toMatch(/Cancellation policy/);
        });

        it("a sale sent with no version takes the newest, marked assumed; one the owner makes takes it, never accepted; nobody changes it", async () => {
          await nextHour();
          const door = await buyerTab();
          const refs = await door.refs();
          const made = await door.client.createTree<Row>(refs.buyCard!, {
            values: { buyer_name: "Old Tab", buyer_email: `oldtab.${engine}@lumen-guests.dev`, language: "en-US", client_key: retryKey("old") },
            children: { purchase_lines: [{ values: { gift_amount_id: (await amount50())["id"], to_name: "Old Gift", to_email: `oldgift.${engine}@lumen-guests.dev` } }] },
          });
          const old = await stand.row("purchases", made.data["id"]);
          expect(String(old["legal_version"])).toMatch(/^lgv_/);
          expect(yes(old["legal_assumed"])).toBe(true);
          const owners = await stand.create("purchases", { buyer_name: "At the desk", buyer_email: `desk.${engine}@lumen-guests.dev`, language: "en-US" });
          const desk = await stand.row("purchases", owners["id"]);
          expect(desk["legal_version"]).toBe(old["legal_version"]);
          expect([desk["terms_accepted_at"] ?? null, yes(desk["legal_assumed"])]).toEqual([null, false]);
          // The same version again is no change; another is refused.
          const changed = await stand.staff.patch<{ error?: { code?: string } }>(`${stand.data("purchases")}/${String(desk["id"])}`, { values: { legal_version: "lgv_0000000000000000000000000x" } });
          expect([changed.status, changed.body.error?.code]).toEqual([409, "LEGAL_VERSION_FIXED"]);
        });

        it("versions 2 and 3 published while a tab shows 1: its press is refused, the page reads them again, the next press buys under 3", async () => {
          await nextHour();
          const stale = await buyerTab();
          expect((await stale.studio()).legal?.version).toBe(1);
          const first = (await stand.rows("purchases")).find((p) => p["buyer_name"] === "One Giver")!;
          await studio(stand).draft("terms", TERMS_2);
          expect(await studio(stand).publish(2)).toBe(2);
          // A tab opened while 2 was the newest.
          const atTwo = tab();
          expect((await atTwo.studio()).legal?.version).toBe(2);
          await studio(stand).draft("terms", TERMS_3);
          expect(await studio(stand).publish(3)).toBe(3);
          const before = (await stand.rows("purchases")).length;
          const error = await buyCard(stale, "Three").catch((e: unknown) => e as { code?: string; status?: number });
          // Adminium says LEGAL_VERSION_MOVED, and the public client names it with the newest number (0.3.87).
          expect([(error as { code?: string }).code, (error as { status?: number }).status, (error as { legalVersionMoved?: unknown }).legalVersionMoved]).toEqual(["LEGAL_VERSION_MOVED", 409, { latest: 3 }]);
          expect(refusalOf(error, false)).toBe("terms-moved");
          expect((await stand.rows("purchases")).length).toBe(before);
          expect((await stale.rereadLegal())?.version).toBe(3);
          const bought = await buyCard(stale, "Three");
          const sale = await stand.row("purchases", bought.row["id"]);
          expect(sale["legal_version"]).not.toBe(first["legal_version"]);
          await stand.payDemo(bought.payUrl!);
          const mail = await saleMail(String(bought.row["code"]));
          expect(mail.text).toContain(TERMS_3);
          expect(mail.text).toContain("The legal texts that apply are version 3.");
          expect(mail.text).not.toContain(V1.terms);
          // The first sale keeps the version it was made under, whatever was published since.
          expect((await stand.row("purchases", first["id"]))["legal_version"]).toBe(first["legal_version"]);
          // A booking from a fresh tab is made under 3.
          const door = tab();
          const late = await door.book("studio", values(services, "Cut & Style", await free(door, services, "Cut & Style", "2026-09-30"), "Late"), retryKey("late"));
          const booked = await mailTo(stand, `late.texts.${engine}@lumen-guests.dev`, /booked|Booked/);
          expect(booked.text).toContain(TERMS_3);
          expect(booked.text).toContain("The legal texts that apply are version 3.");
          // The tab that showed 2 books under 2, the version 3 replaced a moment ago, and its confirmation prints its
          // own version's texts, not the newest.
          const two = await atTwo.book("studio", values(services, "Cut & Style", await free(atTwo, services, "Cut & Style", "2026-10-01"), "Two"), retryKey("two"));
          const rows = [await stand.row("bookings", two.row["id"]), await stand.row("bookings", late.row["id"])];
          expect(rows.map((r) => String(r["legal_version"]))).toEqual([expect.stringMatching(/^lgv_/), expect.stringMatching(/^lgv_/)]);
          expect(rows[1]!["legal_version"]).toBe(sale["legal_version"]);
          expect(rows[0]!["legal_version"]).not.toBe(rows[1]!["legal_version"]);
          const atTwoMail = await mailTo(stand, `two.texts.${engine}@lumen-guests.dev`, /booked|Booked/);
          expect(atTwoMail.text).toContain(TERMS_2);
          expect(atTwoMail.text).toContain("The legal texts that apply are version 2.");
          expect(atTwoMail.text).not.toContain(TERMS_3);
        });
      });

      describe(`C. a studio on the last release, ${LAST.version}, its texts in Studio, updated to this build`, () => {
        let stand: Stand;
        let before: Row;

        beforeAll(async () => {
          const released = releasedManifest(LAST.commit);
          expect((JSON.parse(released) as Row)["version"]).toBe(LAST.version);
          stand = await standUp(engine as Engine, ports + (1 + RELEASES.length) * PORTS_PER_ENGINE, "texts_last", { manifest: released, sampleText: sampleBeforeTold() });
          for (const kind of KINDS) await studio(stand).draft(kind, `${kind}, version one.`);
          expect(await studio(stand).publish(1)).toBe(1);
          const door = tabOn(stand, await servedOf(stand));
          const services = Object.fromEntries((await stand.rows("services")).map((s) => [String(s["name"]), s]));
          const made = await door.book("studio", values(services, "Gel Manicure", await free(door, services, "Gel Manicure", "2026-09-17"), "Last"), retryKey("last-1"));
          before = await stand.row("bookings", made.row["id"]);
          expect(String(before["legal_version"])).toMatch(/^lgv_/);
        }, 900_000);

        afterAll(async () => {
          await stand?.server.stop();
        });

        it("updates in place, asking to let the owner read the member groups, to add the right to refund, and to show visitors how reviews go out and which services are for members", async () => {
          const next = appBundle({ manifest: MANIFEST_TEXT });
          expect(next.version).toBe(NEXT);
          ok(await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(next.integrity)}`, next.buffer));
          const plan = ok(await stand.staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: "bookings", version: NEXT, connectionId: stand.connectionId })).plan;
          expect([plan.installable, plan.problems], JSON.stringify(plan).slice(0, 2000)).toEqual([true, []]);
          const where = `/api/v1/apps/bookings/update?connectionId=${encodeURIComponent(stand.connectionId)}`;
          // The owner now reads Offers' groups for member prices, whose packs and gift cards are, and the points program: asked first.
          const tables = await stand.staff.post(where, { planChecksum: plan.checksum });
          expect([tables.status, tables.details["reason"]], JSON.stringify(tables.body).slice(0, 1500)).toEqual([422, "ROLE_TABLES_WIDER"]);
          expect([...new Set((tables.details["roleTables"] as { addOn: string; table: string }[]).map((t) => `${t.addOn}.${t.table}`))].sort()).toEqual(["offers.gift_cards", "offers.groups", "offers.points_levels", "offers.points_members", "offers.settings", "offers.vouchers"]);
          // The guest pages now read the settings' "Show reviews on our site", how reviews go out, and which services are for members.
          // Then the new role "Refunds", whose holder may give online payments back: nobody has it yet.
          const grants = await stand.staff.post(where, { planChecksum: plan.checksum, roleTables: true });
          expect([grants.status, grants.details["reason"]], JSON.stringify(grants.body).slice(0, 1500)).toEqual([422, "ROLE_GRANTS_ADDED"]);
          expect(grants.details["refundGrants"]).toEqual([{ role: "bookings-refunds", roleName: "Refunds" }]);
          const asked = await stand.staff.post(where, { planChecksum: plan.checksum, roleTables: true, roleGrants: true });
          expect([asked.status, asked.details["reason"]], JSON.stringify(asked.body).slice(0, 1500)).toEqual([422, "PUBLIC_WIDER"]);
          const wider = (asked.details["publicWider"] ?? []) as { columns: string[] }[];
          expect(wider.flatMap((w) => w.columns).sort()).toEqual(["members_only", "reviews_public", "reviews_publish"]);
          // (The box "Allow this public access" starts ticked for a studio whose booking page is open.)
          const updated = await stand.staff.post<{ from: string; to: string }>(where, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleTables: true, roleGrants: true });
          expect(updated.status, JSON.stringify(updated.body).slice(0, 1500)).toBe(200);
          expect([updated.body.from, updated.body.to]).toEqual([LAST.version, NEXT]);
        });

        it("keeps the booking's legal texts version, the texts as published, and books on under them", async () => {
          const after = await stand.row("bookings", before["id"]);
          expect([after["legal_version"], after["terms_accepted_at"] ?? null]).toEqual([before["legal_version"], before["terms_accepted_at"] ?? null]);
          expect((await studio(stand).state()).number).toBe(1);
          const door = tabOn(stand, await servedOf(stand));
          expect((await door.studio()).legal?.version).toBe(1);
          const services = Object.fromEntries((await stand.rows("services")).map((s) => [String(s["name"]), s]));
          const made = await door.book("studio", values(services, "Gel Manicure", await free(door, services, "Gel Manicure", "2026-09-22"), "Again"), retryKey("last-2"));
          expect((await stand.row("bookings", made.row["id"]))["legal_version"]).toBe(before["legal_version"]);
        });
      });

      RELEASES.forEach(({ version: RELEASED, commit }, nth) =>
        describe(`B. a studio on ${RELEASED} with its texts in its settings, updated to this build`, () => {
          let stand: Stand;
          const SETTINGS_TEXTS = {
            legal_notice: `Lumen Studio LLC, as ${RELEASED} kept it.`,
            privacy: `Privacy, as ${RELEASED} kept it.`,
            terms: `Terms, as ${RELEASED} kept them.`,
            withdrawal_info: `Withdrawal, as ${RELEASED} kept it.`,
          };

          beforeAll(async () => {
            const released = releasedManifest(commit);
            expect((JSON.parse(released) as Row)["version"]).toBe(RELEASED);
            stand = await standUp(engine as Engine, ports + (1 + nth) * PORTS_PER_ENGINE, `texts_update${nth === 0 ? "" : RELEASED.replaceAll(".", "")}`, { manifest: released, sampleText: sampleBeforeTold() });
            await stand.patch("settings", (await stand.rows("settings"))[0]!["id"], SETTINGS_TEXTS);
            const next = appBundle({ manifest: MANIFEST_TEXT });
            expect(next.version).toBe(NEXT);
            ok(await stand.staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(next.integrity)}`, next.buffer));
            const plan = ok(await stand.staff.post<{ plan: { checksum: string; installable: boolean; problems: unknown[] } }>("/api/v1/apps/plan", { key: "bookings", version: NEXT, connectionId: stand.connectionId })).plan;
            expect([plan.installable, plan.problems], JSON.stringify(plan).slice(0, 2000)).toEqual([true, []]);
            const updated = await stand.staff.post<{ from: string; to: string; app: { rules?: { skipped: unknown[] } } }>(`/api/v1/apps/bookings/update?connectionId=${encodeURIComponent(stand.connectionId)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleGrants: true, roleTables: true });
            expect(updated.status, JSON.stringify(updated.body).slice(0, 1500)).toBe(200);
            expect([updated.body.from, updated.body.to]).toEqual([RELEASED, NEXT]);
            expect(JSON.stringify(updated.body.app.rules?.skipped ?? [])).toBe("[]");
          }, 900_000);

          afterAll(async () => {
            await stand?.server.stop();
          });

          it("copies the four settings texts into the install's version 1, once, and answers them with the studio's business", async () => {
            const held = studio(stand);
            expect((await held.state()).number).toBe(1);
            expect((await held.versions()).map((v) => v.number)).toEqual([1]);
            const read = await publicLegal(stand);
            expect(read.version).toBe(1);
            expect(Object.fromEntries(Object.entries(read.texts).map(([k, v]) => [k, v.body]))).toEqual(SETTINGS_TEXTS);
            expect(read.identity).toMatchObject({ name: "Lumen Studio", email: "hello@lumenstudio.example" });
            expect(await held.needs()).toEqual([]);
          });

          it("takes a booking's and a sale's version from now on: the next booking keeps 1, and its confirmation prints 1's texts", async () => {
            const served = await servedOf(stand);
            expect(served.legal?.legalVersion).toEqual({ bookings: "legal_version", purchases: "legal_version" });
            const door = tabOn(stand, served);
            const services = Object.fromEntries((await stand.rows("services")).map((s) => [String(s["name"]), s]));
            const made = await door.book("studio", values(services, "Gel Manicure", await free(door, services, "Gel Manicure", "2026-09-17"), "Upd"), retryKey("u1"));
            const booking = await stand.row("bookings", made.row["id"]);
            expect([String(booking["legal_version"]), yes(booking["legal_assumed"])]).toEqual([expect.stringMatching(/^lgv_/), false]);
            const mail = await mailTo(stand, `upd.texts.${engine}@lumen-guests.dev`, /booked|Booked/);
            expect(mail.text).toContain(SETTINGS_TEXTS.terms);
            expect(mail.text).toContain(SETTINGS_TEXTS.withdrawal_info);
            expect(mail.text).toContain("The legal texts that apply are version 1.");
          });
        }),
      );
    });
  });
});
