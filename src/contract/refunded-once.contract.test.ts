/**
 * MONEY GIVEN BACK OF A SALE OR A MEMBERSHIP'S PERIOD COUNTS ONCE, ON A BUILT ADMINIUM.
 *
 * A refund made here of a payment taken online leaves a row of its own, and Adminium also writes all that went back onto
 * the payment (`refunded`), with what the payment service or the customer's bank gave back. Up to 0.2.18 the two were
 * added up: a payment refunded in full read as less than nothing. An older release is installed, its payments are refunded
 * each way, and it is updated in place: every one of them is right at once, with nothing asked of anybody, and stays right
 * after the next refund. Money given back BY HAND is another refund, and counts beside them: noted as given back, typed on
 * a payment in cash, or brought in from a file, as each of the studio's people and as an admin of Adminium.
 *
 * Live payments, their refunds and the service's own are Adminium's code on the server's databases (`service.mjs`); all
 * else is spoken over HTTP. On SQLite, Postgres and MySQL.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LumenDoor } from "../customer/door.ts";
import { appBundle, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { saleOf, wayOf } from "../desk/sales.ts";
import type { Id } from "../desk/wire.ts";
import { liveSteps, type LiveStep } from "./live.ts";
import { deskOf, memberOf } from "./people.ts";
import { ADD_ONS, ADMIN, inbox, isCodeMail, num, standUp, type Row, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the refunds contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 340;

/** The last release, the last that counted a refund twice, and the first with memberships, by the commits their tags name (a checkout without tags has them too). */
const FROM = [
  ["0.2.19", "762daf1"],
  ["0.2.18", "3df3387"],
  ["0.2.13", "4020c05"],
] as const;
const shipped = (commit: string, file: string) => execFileSync("git", ["-C", fileURLToPath(new URL("../..", import.meta.url)), "show", `${commit}:${file}`], { encoding: "utf8", maxBuffer: 64_000_000 });

const IDA = "ida.back@lumen-guests.dev";
const KINDS = ["sale", "period"] as const;
type Kind = (typeof KINDS)[number];

interface Paid {
  kind: Kind;
  /** The sale or the period it pays. */
  of: unknown;
  payment: unknown;
  /** Rows of money given back, noted beside it. */
  noted: unknown[];
}

/** What becomes of a payment of 50 on the old release, and what went back of it. `twice`: what the old release read. */
const CASES: { name: string; online: boolean; here?: number[]; there?: number; lost?: number; onItsWay?: number; noted?: "typed" | "file"; row?: "typed" | "file"; typed?: number; turned?: boolean; back: number; twice?: number }[] = [
  { name: "nothing back", online: true, back: 0 },
  { name: "all of it, here", online: true, here: [50], back: 50, twice: 100 },
  { name: "in parts, here", online: true, here: [20, 10], back: 30, twice: 60 },
  { name: "at the payment service", online: true, there: 20, back: 20 },
  { name: "here and at the payment service", online: true, here: [20], there: 15, back: 35, twice: 55 },
  { name: "taken back by the bank", online: true, lost: 50, back: 50 },
  { name: "here, the rest taken back by the bank", online: true, here: [20], lost: 30, back: 50, twice: 70 },
  { name: "here, still on its way", online: true, onItsWay: 20, back: 20 },
  { name: "by hand and at the payment service", online: true, noted: "typed", there: 30, back: 50 },
  { name: "by hand from a file and at the payment service", online: true, noted: "file", there: 30, back: 50 },
  { name: "in cash, noted by hand", online: false, noted: "typed", typed: 30, back: 50 },
  { name: "in cash, an admin's refund and an amount typed", online: false, row: "typed", typed: 30, back: 50 },
  { name: "in cash, a refund from a file and an amount typed", online: false, row: "file", typed: 30, back: 50 },
  { name: "in cash, called online afterwards", online: false, row: "typed", typed: 30, turned: true, back: 50 },
  // Nothing held a refund to what was paid: such a sale takes the update too, and says what it said.
  { name: "in cash, more given back than was paid", online: false, noted: "typed", typed: 40, back: 60 },
];

describe.skipIf(why !== null)(`money given back counts once${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      FROM.forEach(([version, commit], turn) => {
        describe(`updated from ${version}`, () => {
          const port = PORT_BASE + (index * FROM.length + turn) * PORTS_PER_ENGINE;
          const name = `refunded_once_${String(turn)}`;
          let stand: Stand;
          let ida: unknown;
          let pack = "";
          let period: unknown;
          const made = new Map<string, Paid>();
          const paidOf = (kind: Kind, what: string) => made.get(`${kind}: ${what}`)!;

          /** Adminium's own code for live payments, on this server's databases. */
          const service = (steps: LiveStep[], answers?: string): void => void liveSteps(stand, engine as Engine, port, name, steps, answers);
          const link = ({ kind, of }: Pick<Paid, "kind" | "of">): Row => (kind === "sale" ? { purchase_id: of } : { period_id: of });
          const pay = async (kind: Kind): Promise<Paid> => {
            let of = period;
            if (kind === "sale") {
              of = (await stand.create("purchases", { buyer_name: "Ida Back", buyer_email: IDA, customer_id: ida, language: "en-US" }))["id"];
              await stand.create("purchase_lines", { purchase_id: of, kind: "pack", pack_id: pack });
            }
            const payment = (await stand.create("payments", { ...link({ kind, of }), kind: "taken", method: "cash", amount: "50.00" }))["id"];
            return { kind, of, payment, noted: [] };
          };
          const take = (one: Paid): LiveStep => ({ do: "take", payment: one.payment, table: one.kind === "sale" ? "bookings_purchases" : "bookings_membership_periods", record: one.of });
          /**
           * A row brought in from a file, as the Import page does it. The new row's id, or what refused it. An import waits its
           * turn behind the mails these payments and refunds sent, some hundreds at two a second.
           */
          const bring = async (caller: Caller, ref: string, values: Row): Promise<unknown> => {
            const before = new Set((await stand.rows(ref)).map((row) => String(row["id"])));
            const csv = Buffer.from(`${Object.keys(values).join(",")}\n${Object.values(values).join(",")}\n`);
            const file = ok(await caller.post<{ data: { fileId: string } }>("/api/v1/imports/upload?filename=back.csv", csv, { "content-type": "text/csv" }), 201).data.fileId;
            const table = decodeURIComponent(stand.data(ref).split("/").pop()!);
            const checked = await caller.post<{ data: { import: { id: string }; report: { invalid: number } } }>("/api/v1/imports", { fileId: file, connectionId: stand.connectionId, table, mapping: { columns: Object.keys(values).map((column) => ({ from: column, to: column })) }, options: { mode: "insert" } });
            if (checked.status >= 300) return checked.code;
            expect(checked.body.data.report.invalid, JSON.stringify(checked.body).slice(0, 600)).toBe(0);
            const id = checked.body.data.import.id;
            ok(await caller.post(`/api/v1/imports/${id}/run`, {}), 202);
            const done = await until(async () => {
              const now = ok(await caller.get<{ data: { status: string } }>(`/api/v1/imports/${id}`)).data;
              return ["succeeded", "failed"].includes(now.status) ? now : undefined;
            }, "the import to run", 600_000);
            expect(done.status, JSON.stringify(done)).toBe("succeeded");
            return (await stand.rows(ref)).find((row) => !before.has(String(row["id"])))!["id"];
          };
          const givenBack = (one: Paid): Row => ({ ...link(one), kind: "given_back", method: "cash", amount: "20.00" });

          /** What the payments say: kept, given back; and their sale: paid, given back, still to pay. */
          const says = async ({ kind, of, payment, noted }: Paid): Promise<number[]> => {
            const rows = await Promise.all([payment, ...noted].map((id) => stand.row("payments", id)));
            const sum = (column: string) => rows.reduce((all, row) => all + num(row[column]), 0);
            const own = [sum("kept"), sum("returned")];
            if (kind === "period") return own;
            const sold = await stand.row("purchases", of);
            return [...own, num(sold["paid"]), num(sold["refunded"]), num(sold["due"])];
          };
          const reads = (kind: Kind, back: number) => (kind === "sale" ? [50 - back, back, 50 - back, back, back] : [50 - back, back]);

          /** The first period of a member who joined on the studio's page, as Adminium writes it. */
          const joins = async (): Promise<unknown> => {
            ok(await stand.staff.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "bookings", enabled: true }));
            const table = ok(await stand.staff.get<{ data: { tables: { settings: { id: string; version: number; appKey: string } }[] } }>("/api/v1/payments/memberships")).data.tables.find((t) => t.settings.appKey === "bookings")!;
            ok(await stand.staff.patch("/api/v1/payments/memberships/settings", { id: table.settings.id, version: table.settings.version, change: { enabled: true, failedRule: "lock", ways: ["link"] } }));
            await stand.create("membership_plans", { name: "Club", price: "50.00" });
            const doc = ok(await new Caller(stand.server.base).get<Record<string, unknown>>("/apps/bookings/customer/surface-config.json"));
            const { rehearsal } = (await stand.rehearsing()) as unknown as { rehearsal: { cookie: string; csrf: string } };
            const door = new LumenDoor(
              { baseUrl: stand.server.base, publishableKey: stand.studioKey, publicKeys: doc["publicKeys"] as Record<string, string>, tables: doc["tables"] as Record<string, string>, addOns: doc["addOns"] as Record<string, { present?: boolean }>, rehearsalToken: rehearsal.csrf },
              { fetch: (input, init) => fetch(input, { ...init, headers: { ...Object.fromEntries(new Headers(init?.headers)), origin: stand.server.base, cookie: rehearsal.cookie } }) },
            );
            const before = (await inbox(stand.server)).length;
            await door.requestSignIn(IDA, "en-US");
            const mail = await until(async () => (await inbox(stand.server)).slice(before).find((m) => m.to.includes(IDA) && isCodeMail(m)), "the sign-in code", 90_000);
            expect((await door.verifySignIn(IDA, /\b(\d{6})\b/.exec(mail.text)![1]!)).ok).toBe(true);
            const members = door.memberships()!;
            const plan = (await members.offer()).plans.find((p) => p.name === "Club")!;
            await members.start({ plan: plan.key, way: "link", locale: "en-US", legal: { version: String((await door.legalTexts())?.version ?? 0), earlyStart: false } });
            const [first] = await stand.rows("membership_periods");
            expect(first, "the member's first period").toBeTruthy();
            return first!["id"];
          };

          beforeAll(async () => {
            const manifest = shipped(commit, "manifest.json");
            expect((JSON.parse(manifest) as Row)["version"]).toBe(version);
            stand = await standUp(engine as Engine, port, name, { manifest, sample: false });
            ida = (await stand.create("customers", { name: "Ida Back", email: IDA, language: "en-US" }))["id"];
            const category = (await stand.create("categories", { name: "Hair" }))["id"];
            pack = String((await stand.create("pack_products", { name: "Five", price: "50.00", what: "category", category_id: category, uses: 5 }))["id"]);
            period = await joins();
            const steps: LiveStep[] = [];
            const waiting: LiveStep[] = [];
            for (const kind of KINDS)
              for (const one of CASES) {
                const paid = await pay(kind);
                made.set(`${kind}: ${one.name}`, paid);
                if (one.online) steps.push(take(paid));
                for (const amount of one.here ?? []) steps.push({ do: "here", payment: paid.payment, amount: amount.toFixed(2) });
                if (one.there !== undefined) steps.push({ do: "there", payment: paid.payment, amount: one.there.toFixed(2) });
                if (one.lost !== undefined) steps.push({ do: "lost", payment: paid.payment, amount: one.lost.toFixed(2) });
                if (one.onItsWay !== undefined) waiting.push({ do: "here", payment: paid.payment, amount: one.onItsWay.toFixed(2) });
                if (one.noted !== undefined) paid.noted.push(one.noted === "file" ? await bring(stand.staff, "payments", givenBack(paid)) : (await stand.create("payments", givenBack(paid)))["id"]);
                if (one.row === "typed") await stand.create("purchase_refunds", { payment_id: paid.payment, amount: "20.00" });
                if (one.row === "file") await bring(stand.staff, "purchase_refunds", { payment_id: paid.payment, amount: "20.00" });
                if (one.typed !== undefined) await stand.patch("payments", paid.payment, { refunded: one.typed.toFixed(2) });
                if (one.turned === true) await stand.patch("payments", paid.payment, { method: "online" });
              }
            service(steps);
            service(waiting, "pending");
          }, 900_000);
          afterAll(async () => {
            await stand?.server.stop();
          });

          it(version === "0.2.19" ? "counts each refund once before the update too" : "took a refund made here off twice, before the update", async () => {
            for (const kind of KINDS) for (const one of CASES) expect([kind, one.name, await says(paidOf(kind, one.name))]).toEqual([kind, one.name, reads(kind, version === "0.2.19" ? one.back : (one.twice ?? one.back))]);
          }, 60_000);

          it("is right at once after it, for every payment from before, and nothing was switched off", async () => {
            const app = appBundle();
            const switched = async () => ok(await stand.staff.get<{ data: { apps: { appKey: string; enabled: boolean }[] } }>("/api/v1/payments/apps")).data.apps.filter((one) => one.appKey === "bookings").map((one) => one.enabled);
            expect(await switched()).toEqual([true]);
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
            for (const kind of KINDS) for (const one of CASES) expect([kind, one.name, await says(paidOf(kind, one.name))]).toEqual([kind, one.name, reads(kind, one.back)]);
            expect(await switched()).toEqual([true]);
          }, 300_000);

          it.each(KINDS)("stays right after the next refund of a %s, here or at the payment service", async (kind) => {
            const next = await pay(kind);
            service([
              { do: "here", payment: paidOf(kind, "at the payment service").payment, amount: "25.00" },
              { do: "there", payment: paidOf(kind, "in parts, here").payment, amount: "20.00" },
              { do: "here", payment: paidOf(kind, "here and at the payment service").payment, amount: "15.00" },
              take(next),
              { do: "here", payment: next.payment, amount: "50.00" },
            ]);
            expect(await says(paidOf(kind, "at the payment service"))).toEqual(reads(kind, 45));
            expect(await says(paidOf(kind, "in parts, here"))).toEqual(reads(kind, 50));
            expect(await says(paidOf(kind, "here and at the payment service"))).toEqual(reads(kind, 50));
            expect(await says(next)).toEqual(reads(kind, 50));
          }, 120_000);

          it.each(KINDS)("counts 20 given back of a %s by hand beside 30 at the payment service, whoever notes it", async (kind) => {
            const people: [string, Caller][] = [["admin", stand.staff]];
            for (const [who, role] of [["owner", /^owner$/i], ["desk", /front/i], ["specialist", /specialist/i]] as const) people.push([who, (await memberOf(stand, role, `${who}.${kind}`)).caller]);
            const online: Paid[] = [];
            const back: number[] = [];
            for (const [who, caller] of people) {
              const paid = await pay(kind);
              service([take(paid)]);
              const reply = await caller.post<{ data: Row }>(stand.data("payments"), { values: givenBack(paid) });
              // The owner notes money given back of a sale; a membership's money is Adminium's to write.
              const may = who === "admin" || (who === "owner" && kind === "sale");
              expect([who, reply.status], JSON.stringify(reply.body).slice(0, 400)).toEqual([who, may ? 201 : 403]);
              if (may) paid.noted.push(reply.body.data["id"]);
              // A refund is the owner's to ask for, from the desk: nobody else of the studio writes one, and none types what Adminium counts.
              if (who !== "admin") {
                if (who !== "owner") expect((await caller.post(stand.data("purchase_refunds"), { values: { payment_id: paid.payment, amount: "20.00" } })).status).toBe(403);
                expect((await caller.patch(`${stand.data("payments")}/${String(paid.payment)}`, { values: { refunded: "20.00" } })).status).toBe(403);
              }
              online.push(paid);
              back.push(may ? 50 : 30);
            }
            service(online.map((paid) => ({ do: "there", payment: paid.payment, amount: "30.00" })));
            expect(await Promise.all(online.map(says))).toEqual(back.map((sum) => reads(kind, sum)));
          }, 240_000);

          it.each(KINDS)("asks the service for an admin's refund row of a %s paid online, typed or from a file, whatever it says of the way", async (kind) => {
            const [typed, file] = [await pay(kind), await pay(kind)];
            service([take(typed), take(file)]);
            const rows = [(await stand.create("purchase_refunds", { payment_id: typed.payment, amount: "20.00", method: "cash" }))["id"], await bring(stand.staff, "purchase_refunds", { payment_id: file.payment, amount: "20.00", method: "cash" })];
            service([typed, file].map((paid, at) => ({ do: "send", payment: paid.payment, refund: rows[at] })));
            for (const id of rows) {
              const row = await stand.row("purchase_refunds", id);
              expect([row["method"], row["refund_state"], num(row["counted"])]).toEqual(["online", "done", 20]);
            }
            service([typed, file].map((paid) => ({ do: "there", payment: paid.payment, amount: "30.00" })));
            for (const paid of [typed, file]) expect(await says(paid)).toEqual(reads(kind, 50));
          }, 900_000);

          it.each(KINDS)("knows a %s paid online by Adminium's marks, which nobody types, takes off or changes", async (kind) => {
            const at = (paid: Paid) => `${stand.data("payments")}/${String(paid.payment)}`;
            const taken = paidOf(kind, "all of it, here");
            const row = await stand.row("payments", taken.payment);
            expect([row["method"], row["provider"], typeof row["payment_ref"]]).toEqual(["online", "fakepay", "string"]);
            for (const values of [{ method: "cash" }, { provider: null }, { payment_ref: null }, { refunded: "0.00" }]) expect([values, (await stand.staff.patch(at(taken), { values })).status]).toEqual([values, 403]);
            expect(await says(taken)).toEqual(reads(kind, 50));

            const cash = paidOf(kind, "in cash, an admin's refund and an amount typed");
            expect((await stand.staff.patch(at(cash), { values: { payment_ref: "typed" } })).status).toBe(403);
            await stand.patch("payments", cash.payment, { method: "online" });
            expect(await says(cash)).toEqual(reads(kind, 50));
            await stand.patch("payments", cash.payment, { provider: "fakepay" });
            expect(await says(cash)).toEqual(reads(kind, 50));

            // Without a method it reads "online", the column's first word, and is still nobody's but the person's who typed it.
            const bare = (await stand.create("payments", { ...link(cash), kind: "taken", amount: "50.00" }))["id"];
            await stand.patch("payments", bare, { method: "card" });
            await stand.create("purchase_refunds", { payment_id: bare, amount: "20.00" });
            await stand.patch("payments", bare, { method: "online", refunded: "30.00" });
            const said = await stand.row("payments", bare);
            expect([said["payment_ref"], said["provider"], num(said["kept"]), num(said["returned"])]).toEqual([null, null, 0, 50]);
          }, 120_000);

          // Last: Adminium's refund at a cancel waits its turn behind the mails too, and the imports above saw them out.
          it("gives sales from before the update back on the desk: whole, and what is left after a part by hand", async () => {
            const owner = await deskOf((await memberOf(stand, /^owner$/i, "owner.back")).caller);
            const sale = async (one: Paid) => saleOf(await owner.load(), owner.now(), "pack", one.of as Id)!;
            const press = async (one: Paid, amount: string): Promise<void> => {
              const now = await sale(one);
              const way = wayOf(now, Number(amount));
              await owner.refundSale({ cancel: way.cancels ? now.row : null, payment: now.payment!, studio: now.studio, amount, sends: way.sends, reason: "goodwill", method: "cash", key: `old${String(turn)}${String(one.of)}` });
            };
            const cash = await pay("sale");
            // A sale written down in Adminium is called paid by whoever takes the money, while all of it is there.
            await stand.patch("purchases", cash.of, { state: "paid" }).catch(() => undefined);
            await stand.create("payments", givenBack(cash));
            expect((await sale(cash)).held).toBe(30);
            await press(cash, "30");
            expect([(await stand.row("purchases", cash.of))["state"], (await sale(cash)).held]).toEqual(["cancelled", 0]);
            const whole = paidOf("sale", "nothing back");
            await stand.patch("purchases", whole.of, { state: "paid" }).catch(() => undefined);
            expect((await sale(whole)).held).toBe(50);
            await press(whole, "50");
            expect((await stand.row("purchases", whole.of))["state"]).toBe("cancelled");
            await until(async () => ((await sale(whole)).held === 0 ? true : undefined), "the cancel's refund", 60_000);
            // Whoever is to refund beside the owner gets the right that came with the update.
            expect((await (await deskOf((await memberOf(stand, /^refunds$/i, "helper.back")).caller)).load()).sales).not.toBeNull();
          }, 240_000);
        });
      });
    });
  });
});
