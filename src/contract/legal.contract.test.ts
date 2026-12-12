/**
 * THE STUDIO'S LEGAL DUTIES, ON A BUILT ADMINIUM.
 *
 * On each engine, Lumen installed with its sample at Tuesday 15 September 2026, 10:40, and the studio's own legal texts
 * written. Driven through `LumenDoor`, the code the pages call:
 *
 *   - the early-start tick, decided by Adminium: required for a visit less than 14 days away that is not leisure,
 *     refused without it, stamped by the server with it; not asked for leisure or a visit further away;
 *   - the confirmation: the withdrawal information and the model form, or for leisure the "no right of withdrawal" line,
 *     never both, and the record of the early start asked for;
 *   - "Cancel a contract" (§ 356a BGB) as a stranger, with no lookup, its receipt, legal-kit's caps; on a members'
 *     surface too, where the studio itself is closed;
 *   - nothing published in Studio › Legal texts yet (Adminium 0.3.86): the pages and the mails read the texts the
 *     studio kept in its settings, and a booking sends no version (`legal-texts.contract.test.ts` publishes them);
 *   - a deposit kept for a late cancel inside the 14 days: likely owed back;
 *   - a gift card's and a pack's confirmations, with the policy and the withdrawal information.
 *
 * Product research, not legal advice.
 */
import { request } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { LumenDoor, type Row, type Served } from "../customer/door.ts";
import { refusalOf } from "../customer/rules.ts";
import { LOCKED } from "../legal/locked.ts";
import { MODEL_FORM } from "../legal/texts.ts";
import { ADMINIUM_REPO, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { MANIFEST_TEXT } from "./release.ts";
import { ADD_ONS, ADMIN, dbName, inbox, isCodeMail, num, retryKey, standUp, yes, type Mail, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the legal contract must run here, and cannot: ${why}`);
vi.setConfig({ testTimeout: 180_000 });
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 180;

const pdt = (day: string, time: string) => new Date(`${day}T${time}:00-07:00`).toISOString();
/** The members' surface's own domain: made up, never resolved (the request names it as its `Host`). */
const MEMBERS = "members.lumen-studio-guests.dev";
const TEXTS = {
  legal_notice: "Lumen Studio LLC, 2190 Mission St, San Francisco",
  terms: "Our terms, as the studio wrote them.",
  withdrawal_info: "How to withdraw, in the studio's own words.",
};

/** A booking's link code, read from the database: no staff read holds it (as the customer contract reads it). */
async function linkCodeOf(engine: Engine, base: string, id: unknown): Promise<string> {
  const load = createRequire(join(ADMINIUM_REPO, "apps", "e2e", "package.json"));
  const name = dbName("legal", engine);
  const query = `SELECT link_token AS t FROM bookings_bookings WHERE id = ${String(Number(id))}`;
  if (engine === "sqlite") {
    const Database = load("better-sqlite3") as new (file: string) => { prepare(sql: string): { get(): { t: string } }; close(): void };
    const db = new Database(join(tmpdir(), `${name}-${new URL(base).port}.db`));
    try {
      return db.prepare(query).get().t;
    } finally {
      db.close();
    }
  }
  const url = new URL(engine === "postgres" ? process.env["TEST_POSTGRES_URL"]! : process.env["TEST_MYSQL_URL"]!);
  url.pathname = `/${name}`;
  if (engine === "postgres") {
    const pg = load("pg") as { Client: new (o: { connectionString: string }) => { connect(): Promise<void>; query(sql: string): Promise<{ rows: { t: string }[] }>; end(): Promise<void> } };
    const client = new pg.Client({ connectionString: url.toString() });
    await client.connect();
    try {
      return (await client.query(query)).rows[0]!.t;
    } finally {
      await client.end();
    }
  }
  const mysql = load("mysql2/promise") as { createConnection(o: { uri: string }): Promise<{ query(sql: string): Promise<[{ t: string }[]]>; end(): Promise<void> }> };
  const connection = await mysql.createConnection({ uri: url.toString() });
  try {
    return (await connection.query(query))[0][0]!.t;
  } finally {
    await connection.end();
  }
}

/**
 * A browser on one of the studio's domains: Node's fetch always says the address it dials as the `Host`, so this one
 * dials the server and says the domain, as a request that came through the domain's DNS does.
 */
function on(base: string, host: string): typeof fetch {
  const origin = `https://${host}`;
  return ((input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((resolve, reject) => {
      const url = new URL(input instanceof Request ? input.url : String(input), base);
      const headers = Object.fromEntries(new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined)).entries());
      const req = request({ hostname: url.hostname, port: url.port, path: `${url.pathname}${url.search}`, method: init?.method ?? "GET", headers: { ...headers, host, origin } }, (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          const status = res.statusCode ?? 500;
          const body = status === 204 || status === 304 ? null : Buffer.concat(chunks);
          const out = new Headers();
          for (const [name, value] of Object.entries(res.headers)) if (typeof value === "string") out.set(name, value);
          resolve(new Response(body, { status, headers: out }));
        });
      });
      req.on("error", reject);
      if (init?.body !== undefined && init.body !== null) req.write(typeof init.body === "string" ? init.body : Buffer.from(init.body as ArrayBuffer));
      req.end();
    })) as typeof fetch;
}

describe.skipIf(why !== null)(`the studio's legal duties on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      let served: Served;
      let services: Record<string, Row>;
      let clock = Date.parse("2026-09-15T17:40:00Z");

      const tab = (fetcher?: typeof fetch) => {
        const plain: typeof fetch = (input, init) => {
          const headers = new Headers(init?.headers);
          headers.set("origin", stand.server.base);
          return fetch(input, { ...init, headers });
        };
        return new LumenDoor({ ...served, baseUrl: stand.server.base }, { fetch: fetcher ?? plain });
      };
      const nextHour = async () => {
        clock += 61 * 60_000;
        await stand.server.setClock(clock);
      };
      const values = (service: string, starts: string, who: string, more: Record<string, unknown> = {}) => ({
        service_id: services[service]!["id"],
        starts_at: starts,
        name: `${who} Guest`,
        email: `${who.toLowerCase()}.${engine}@lumen-guests.dev`,
        language: "en-US",
        channel: "page" as const,
        ...more,
      });
      /** The first free time of a service from a day on, as the page shows it. */
      const free = async (service: string, from: string): Promise<string> => {
        const door = tab();
        const id = String(services[service]!["id"]);
        const day = (await door.days(id, null, from, 14)).find((d) => d.state === "open" && d.open > 0)!.date;
        const time = (await door.times(id, null, day)).find((t) => t.state === "free")!.time;
        return pdt(day, time);
      };
      /** The mails to one address, newest last, once one has come. */
      const mailTo = async (address: string, subject: RegExp): Promise<Mail> => {
        try {
          return await until(async () => (await inbox(stand.server)).filter((m) => m.to.includes(address) && subject.test(m.subject)).at(-1), `the mail "${subject.source}" to ${address}`, 60_000);
        } catch (error) {
          const all = (await inbox(stand.server)).filter((m) => m.to.some((to) => to.includes(address.split("@")[0]!)));
          throw new Error(`${String(error)}; to that address: ${JSON.stringify(all.map((m) => [m.to, m.subject]))}`);
        }
      };
      const withdrawals = async () => stand.rows("withdrawals");
      /** A refusal as the pages read it, with what Adminium said, so a wrong one says why. */
      const said = (error: unknown) => {
        const out = `${refusalOf(error, false)} ${JSON.stringify({ code: (error as { code?: unknown }).code, status: (error as { status?: unknown }).status, params: (error as { params?: unknown }).params, message: (error as { message?: unknown }).message })}`;
        if (!out.startsWith("early-start")) console.info(`REFUSAL ${out}`);
        return out;
      };
      /** The outbox row of a kind for a sale, once written, with its status: a mail that never comes says why. */
      /** A sale's confirmation, by its code in the subject: while payments are rehearsed, Adminium may send it to the person rehearsing. */
      const saleMail = async (code: string): Promise<Mail> => {
        try {
          return await until(async () => (await inbox(stand.server)).filter((m) => m.subject.includes(code)).at(-1), `the mail about ${code}`, 60_000);
        } catch (error) {
          throw new Error(`${String(error)}; subjects: ${JSON.stringify((await inbox(stand.server)).slice(-12).map((m) => [m.to, m.subject]))}`);
        }
      };
      const saleMessage = async (kind: string, purchase: unknown): Promise<Row> => {
        try {
          return await until(async () => (await stand.rows("messages")).find((m) => m["kind"] === kind && String(m["purchase_id"]) === String(purchase) && m["status"] !== "queued"), `the "${kind}" message`, 60_000);
        } catch {
          const sale = await stand.row("purchases", purchase);
          const all = (await stand.rows("messages")).filter((m) => String(m["purchase_id"] ?? "") === String(purchase) || ["card_bought", "pack_bought"].includes(String(m["kind"])));
          throw new Error(`no "${kind}" message: purchase ${JSON.stringify({ state: sale["state"], pack_lines: sale["pack_lines"], pack_paid: sale["pack_paid"] })}, messages ${JSON.stringify(all.map((m) => [m["kind"], m["status"], m["error"], m["purchase_id"]]))}`);
        }
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "legal");
        const doc = ok(await new Caller(stand.server.base).get<Record<string, unknown>>("/apps/bookings/customer/surface-config.json"));
        served = {
          baseUrl: stand.server.base,
          publishableKey: stand.studioKey,
          publicKeys: doc["publicKeys"] as Record<string, string>,
          tables: doc["tables"] as Record<string, string>,
          addOns: doc["addOns"] as Record<string, { present?: boolean }>,
        };
        services = Object.fromEntries((await stand.rows("services")).map((s) => [String(s["name"]), s]));
        // The studio's own texts, as the desk writes them; and one service it marks as leisure on a set date.
        await stand.patch("settings", (await stand.rows("settings"))[0]!["id"], TEXTS);
        await stand.patch("services", services["Reformer Pilates, private"]!["id"], { leisure: true });
        // A members' surface beside the studio's own, on a domain of its own.
        ok(await stand.staff.put("/api/v1/surfaces/bookings/customer-surfaces", { surfaces: [{ id: "main" }, { id: "members", name: "Members", audience: "group" }] }));
        ok(await stand.staff.put("/api/v1/surfaces/domains", { domains: { [MEMBERS]: { appKey: "bookings", side: "customer", surface: "members" } } }));
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("installs the manifest that keeps the settings and 'Cancel a contract' on every surface", () => {
        const manifest = JSON.parse(MANIFEST_TEXT) as { publicAccess: { table: string; methods: string[]; everySurface?: true }[] };
        expect(manifest.publicAccess.filter((e) => e.everySurface === true).map((e) => `${e.methods.join()} ${e.table}`).sort()).toEqual(["GET settings", "POST withdrawals"]);
      });

      describe("the early-start tick", () => {
        it("takes the tick through each booking door of this install", async () => {
          const door = tab();
          expect([await door.takesTick("studio"), await door.takesTick("money"), await door.takesTick("off")]).toEqual([true, true, true]);
        });

        it("refuses a visit less than 14 days away, not leisure, without the tick, and books nothing", async () => {
          const before = (await stand.rows("bookings")).length;
          const error = await tab()
            .book("studio", values("Gel Manicure", await free("Gel Manicure", "2026-09-17"), "Ana"), retryKey("t0"))
            .catch((e: unknown) => e);
          expect(said(error)).toMatch(/^early-start /);
          expect((await stand.rows("bookings")).length).toBe(before);
        });

        it("books it with the tick: Adminium says it was needed and stamps the moment, never the browser", async () => {
          await nextHour();
          const made = await tab().book("studio", values("Gel Manicure", await free("Gel Manicure", "2026-09-17"), "Bea", { early: true }), retryKey("t1"));
          expect(made.row["early_start_needed"]).toBe(1);
          const row = await stand.row("bookings", made.row["id"]);
          expect([yes(row["early_start"]), row["early_start_needed"]]).toEqual([true, 1]);
          // The server's own clock, not the page's: within the minute after the clock was set.
          expect(Date.parse(String(row["early_start_at"])) - clock).toBeGreaterThanOrEqual(0);
          expect(Date.parse(String(row["early_start_at"])) - clock).toBeLessThan(5 * 60_000);

          // The confirmation: the studio's withdrawal text, the model form, the policy's line and the record; no leisure line.
          const mail = await mailTo(`bea.${engine}@lumen-guests.dev`, /booked|Booked/);
          expect(mail.text).toContain(TEXTS.withdrawal_info);
          expect(mail.text).toContain(MODEL_FORM["en-US"].title);
          expect(mail.text).toContain(LOCKED["en-US"].rightStays);
          expect(mail.text).toContain(LOCKED["en-US"].earlyStart);
          expect(mail.text).toContain(TEXTS.terms);
          expect(mail.text).not.toContain(LOCKED["en-US"].noWithdrawal);
        });

        it("asks nothing for leisure on a set date, and its confirmation says there is no right of withdrawal, not the form", async () => {
          await nextHour();
          const made = await tab().book("studio", values("Reformer Pilates, private", await free("Reformer Pilates, private", "2026-09-17"), "Cleo"), retryKey("t2"));
          expect(made.row["early_start_needed"]).toBe(0);
          const row = await stand.row("bookings", made.row["id"]);
          expect([yes(row["leisure"]), row["early_start_at"] ?? null]).toEqual([true, null]);
          const mail = await mailTo(`cleo.${engine}@lumen-guests.dev`, /booked|Booked/);
          expect(mail.text).toContain(LOCKED["en-US"].noWithdrawal);
          expect(mail.text).not.toContain(MODEL_FORM["en-US"].title);
          expect(mail.text).not.toContain(LOCKED["en-US"].rightStays);
        });

        it("asks for it when an offer from the waiting list is taken for a visit less than 14 days away", async () => {
          await nextHour();
          await tab().joinList({ service_id: services["Gel Manicure"]!["id"], team_id: null, day: "2026-09-18", name: "Gia Waiting", email: `gia.${engine}@lumen-guests.dev`, language: "en-US" }, retryKey("o0"));
          const entry = (await stand.rows("waitlist")).find((w) => w["name"] === "Gia Waiting")!;
          const team = (await stand.rows("team")).find((t) => String(t["name"]).startsWith("Ivy"))!;
          const day = "2026-09-18";
          const time = (await tab().times(String(services["Gel Manicure"]!["id"]), String(team["id"]), day)).find((t) => t.state === "free")!.time;
          const offer = await stand.create("bookings", { waitlist_id: entry["id"], service_id: entry["service_id"], team_id: team["id"], customer_id: entry["customer_id"], name: entry["name"], email: entry["email"], starts_at: pdt(day, time), state: "offered" });
          // Not asked while it is only offered: it is asked when it is taken.
          expect(offer["early_start_needed"]).toBe(0);
          const door = tab();
          expect(await door.openLink(await linkCodeOf(engine as Engine, stand.server.base, offer["id"]))).toBe("opened");
          expect(await door.takesOfferTick(false)).toBe(true);
          // Refused without the tick (the engine names no column on a change, so the page asks for the tick by its own sum).
          const refused = await door.takeOffer(offer["id"], false, false).catch((e: unknown) => e as { code?: string });
          expect((refused as { code?: string }).code).toBe("PUBLIC_WRITE_REFUSED");
          expect((await stand.row("bookings", offer["id"]))["state"]).toBe("offered");
          await door.takeOffer(offer["id"], false, false, true);
          const taken = await stand.row("bookings", offer["id"]);
          expect([taken["state"], yes(taken["early_start"])]).toEqual(["booked", true]);
        });

        it("asks nothing for a visit 14 days or more away", async () => {
          await nextHour();
          const made = await tab().book("studio", values("Gel Manicure", await free("Gel Manicure", "2026-10-02"), "Dee"), retryKey("t3"));
          expect(made.row["early_start_needed"]).toBe(0);
        });
      });

      describe("'Cancel a contract' (§ 356a BGB)", () => {
        it("takes a stranger's, as typed: the reference and the moment come back, nothing is looked up", async () => {
          await nextHour();
          const sent = await tab().withdraw({ name: "Jana Novak", order_ref: "LMN-1706", scope: "all", email: `jana.${engine}@lumen-guests.dev`, language: "de-DE" }, retryKey("w1"));
          expect(sent.number).toMatch(/^WD-\d+$/);
          expect(Date.parse(String(sent.receivedAt)) - clock).toBeGreaterThanOrEqual(0);
          expect(Date.parse(String(sent.receivedAt)) - clock).toBeLessThan(5 * 60_000);
          const stored = (await withdrawals()).find((w) => w["number"] === sent.number)!;
          expect(stored).toMatchObject({ name: "Jana Novak", order_ref: "LMN-1706", scope: "all", booking_id: null, purchase_id: null });
          expect(yes(stored["checked"])).toBe(false);

          // Its receipt, at once, to the address typed, in the language it was sent in, repeating what was sent.
          const mail = await mailTo(`jana.${engine}@lumen-guests.dev`, /Widerruf/);
          expect(mail.subject).toContain(sent.number!);
          expect(mail.text).toContain("LMN-1706");
          expect(mail.text).toContain("Jana Novak");
        });

        it("answers a number that matches nothing exactly as one that does", async () => {
          await nextHour();
          const a = await tab().withdraw({ name: "Kim Lee", order_ref: "LMN-1706", scope: "some", which: "the second visit", email: `kim.${engine}@lumen-guests.dev`, language: "en-US" }, retryKey("w2"));
          const b = await tab().withdraw({ name: "Kim Lee", order_ref: "ZZZ-0001", scope: "all", email: `kim2.${engine}@lumen-guests.dev`, language: "en-US" }, retryKey("w3"));
          expect(Object.keys(a).sort()).toEqual(Object.keys(b).sort());
          expect([a.number, b.number].every((n) => /^WD-\d+$/.test(String(n)))).toBe(true);
        });

        it("refuses a number with more than eight digits on its column, and stores nothing", async () => {
          await nextHour();
          const before = (await withdrawals()).length;
          const error = await tab()
            .withdraw({ name: "Omar Haddad", order_ref: "0170 1234 5678", scope: "all", email: `omar.${engine}@lumen-guests.dev`, language: "en-US" }, retryKey("w4"))
            .catch((e: unknown) => e as { status?: number; params?: Record<string, unknown> });
          expect([(error as { status?: number }).status, (error as { params?: Record<string, unknown> }).params?.["column"]]).toEqual([400, "order_ref"]);
          expect((await withdrawals()).length).toBe(before);
        });

        it("caps one address at legal-kit's two a day: a third from it is refused", async () => {
          const address = `cap.${engine}@lumen-guests.dev`;
          for (let i = 0; i < 2; i += 1) {
            await nextHour();
            await tab().withdraw({ name: "Cap Test", order_ref: `LMN-${String(1100 + i)}`, scope: "all", email: address, language: "en-US" }, retryKey(`cap${String(i)}`));
          }
          await nextHour();
          const error = await tab()
            .withdraw({ name: "Cap Test", order_ref: "LMN-1199", scope: "all", email: address, language: "en-US" }, retryKey("cap3"))
            .catch((e: unknown) => e as { code?: string; status?: number });
          expect((error as { code?: string }).code).toBe("PUBLIC_LIMIT_REACHED");
        });

        it("on a members' surface: the studio is closed to a stranger, its legal texts and 'Cancel a contract' are not", async () => {
          await nextHour();
          const stranger = tab(on(stand.server.base, MEMBERS));
          await expect(stranger.studio()).rejects.toThrow();
          const open = await stranger.essentials();
          expect(open.settings).toMatchObject(TEXTS);
          expect(open.services).toEqual([]);
          const sent = await stranger.withdraw({ name: "Lea M", order_ref: "LMN-1707", scope: "all", email: `lea.${engine}@lumen-guests.dev`, language: "en-US" }, retryKey("w5"));
          expect(sent.number).toMatch(/^WD-\d+$/);
        });
      });

      describe("with payments on, as somebody rehearsing the checkout", () => {
        let money: () => LumenDoor;
        let rehearsal: { rehearsal: { cookie: string; csrf: string } };

        beforeAll(async () => {
          await nextHour();
          await stand.patch("settings", (await stand.rows("settings"))[0]!["id"], { online_payments: "on" });
          ok(await stand.staff.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "bookings", enabled: true }));
          rehearsal = (await stand.rehearsing()) as unknown as typeof rehearsal;
          money = () => {
            const fetcher: typeof fetch = (input, init) => {
              const headers = new Headers(init?.headers);
              headers.set("origin", stand.server.base);
              headers.set("cookie", rehearsal.rehearsal.cookie);
              return fetch(input, { ...init, headers });
            };
            return new LumenDoor({ ...served, baseUrl: stand.server.base, rehearsalToken: rehearsal.rehearsal.csrf }, { fetch: fetcher });
          };
        }, 180_000);

        it("marks a deposit kept for a late cancel inside the 14 days as likely owed back", async () => {
          const guest = money();
          // Tomorrow morning: inside the free-cancel window, so the customer's cancel is late and keeps the deposit.
          const now = await stand.row("settings", (await stand.rows("settings"))[0]!["id"]);
          const hours = num(now["cancel_hours"]);
          // The first free time inside the window, of any service that takes money online, as the page offers them.
          let pick: { service: string; starts: string } | null = null;
          for (const [name, service] of Object.entries(services).filter(([, v]) => v["online"] !== "none" && v["online"] !== undefined)) {
            for (const day of ["2026-09-15", "2026-09-16", "2026-09-17"]) {
              const time = (await guest.times(String(service["id"]), null, day)).find((t) => t.state === "free" && Date.parse(pdt(day, t.time)) - clock < hours * 3_600_000)?.time;
              if (time !== undefined && pick === null) pick = { service: name, starts: pdt(day, time) };
            }
          }
          if (pick === null) throw new Error("no money service free inside the cancel window");
          const made = await guest.book("money", values(pick.service, pick.starts, "Pia", { early: true }), retryKey("o1"));
          const back = money();
          expect(await back.openLink(made.token!)).toBe("opened");
          await stand.payDemo(await back.startPaying(made.row["id"], false));
          await until(async () => ((await back.linkBooking())?.["state"] === "booked" ? true : undefined), "the deposit paid", 60_000);
          await back.cancelBooking(made.row["id"], false);
          const row = await until(async () => {
            const r = await stand.row("bookings", made.row["id"]);
            return r["state"] === "cancelled" ? r : undefined;
          }, "the late cancel");
          expect([yes(row["late_cancel"]), num(row["paid"]) > 0, row["owed_back"]]).toEqual([true, true, 1]);
        });

        it("confirms a gift card bought: its reference, the policy and the withdrawal information, no VAT words", async () => {
          const amount = (await stand.rows("gift_amounts")).find((a) => num(a["amount"]) === 50)!;
          const buyer = `giver.${engine}@lumen-guests.dev`;
          const bought = await money().buyCard({ gift_amount_id: amount["id"], to_name: "Ola Gift", to_email: `ola.${engine}@lumen-guests.dev` }, { buyer_name: "A Giver", buyer_email: buyer, language: "en-US" }, retryKey("g1"));
          await stand.payDemo(bought.payUrl!);
          const message = await saleMessage("card_bought", bought.row["id"]);
          // To the buyer; while payments are rehearsed, Adminium sends it to the person rehearsing instead.
          expect(message["status"]).toBe("sent");
          expect([buyer, ADMIN.email]).toContain(message["to_address"]);
          const mail = await saleMail(String(bought.row["code"]));
          expect(mail.subject).toMatch(/gift card purchase/i);
          expect(mail.subject).toContain(String(bought.row["code"]));
          expect(mail.text).toContain(TEXTS.withdrawal_info);
          expect(mail.text).toContain(MODEL_FORM["en-US"].title);
          expect(mail.text).toMatch(/Cancellation policy/);
          expect(mail.text).not.toMatch(/\bVAT\b/);
        });

        it("confirms a pack bought: its reference, its visits, the policy and the withdrawal information", async () => {
          const email = `nell.${engine}@lumen-guests.dev`;
          // Known to the studio by a first booking, so a code can be mailed to them.
          await tab().book("studio", values("Cut & Style", await free("Cut & Style", "2026-10-08"), "Nell", { email }), retryKey("p0"));
          const nell = money();
          const before = (await inbox(stand.server)).length;
          await nell.requestSignIn(email, "en-US");
          const code = /\b(\d{6})\b/.exec((await until(async () => (await inbox(stand.server)).slice(before).find((m: Mail) => m.to.includes(email) && isCodeMail(m)), "the code"))!.text)![1]!;
          expect((await nell.verifySignIn(email, code)).ok).toBe(true);
          const pack = (await stand.rows("pack_products")).find((p) => p["name"] === "Movement Ten")!;
          const made = await nell.buyPack(String(pack["id"]), { buyer_name: "Nell Guest", buyer_email: email, language: "en-US" }, retryKey("p1"));
          await stand.payDemo(made.payUrl!);
          const message = await saleMessage("pack_bought", made.row["id"]);
          expect(message["status"]).toBe("sent");
          expect([email, ADMIN.email]).toContain(message["to_address"]);
          const mail = await saleMail(String(made.row["code"]));
          expect(mail.subject).toMatch(/Your pack/);
          expect(mail.subject).toContain(String(made.row["code"]));
          expect(mail.text).toContain("Movement Ten");
          expect(mail.text).toContain(MODEL_FORM["en-US"].title);
          // The customer's last pack is known to the page, so a visit from it asks for the tick as Adminium does.
          const me = await nell.me();
          expect(me?.["pack_bought_at"]).toBeTruthy();
        });
      });
    });
  });
});
