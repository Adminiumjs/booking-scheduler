/**
 * MONEY OF A SALE GIVEN BACK FROM THE DESK, ON A BUILT ADMINIUM.
 *
 * Gift cards, packs and a membership's payment are bought and paid online, and given back through the desk's own door as
 * the owner and as somebody the owner gave the right "Refunds": an unused one, whole, which cancels its sale and takes the
 * card or the pack with it, also when the payment service fails the refund later; the rest after an earlier part; a used
 * one, whose cancel Adminium refuses with no money sent; and what was taken at the studio. What a card is worth after
 * each is read from the card itself. Each refund is asked of the payment service once, and the front desk, which
 * has no such right, neither sees nor makes one. On SQLite, Postgres and MySQL.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LumenDoor } from "../customer/door.ts";
import type { AdminiumDesk } from "../desk/adminiumDesk.ts";
import type { SaleRefundInput } from "../desk/door.ts";
import { blockOf, packShare, saleOf, wayOf, wholeOnly, type Sale, type SaleKind } from "../desk/sales.ts";
import type { Id, Row as DeskRow } from "../desk/wire.ts";
import { Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { liveSteps } from "./live.ts";
import { deskOf, memberOf } from "./people.ts";
import { ADD_ONS, inbox, isCodeMail, num, retryKey, standUp, type Row, type Stand } from "./stand.ts";

const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? null;
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the contract for refunds of sales must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 340;

const NAME = "sale_refund";

describe.skipIf(why !== null)(`money of a sale given back from the desk${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const port = PORT_BASE + index * PORTS_PER_ENGINE;
      let stand: Stand;
      let ownerCaller: Caller;
      let owner: AdminiumDesk;
      let helper: AdminiumDesk;
      let helperCaller: Caller;
      let front: AdminiumDesk;
      let frontCaller: Caller;
      let door: LumenDoor;
      let ida: unknown;
      const email = `ida.${engine}@lumen-guests.dev`;

      const paid = (id: unknown) => until(async () => ((await stand.row("purchases", id))["state"] === "paid" ? true : undefined), "the sale paid", 60_000);
      /** A person asks for the panel now and then; these tests do so all the time, and wait when Adminium says so. */
      const patient = <T,>(ask: () => Promise<T>): Promise<T> =>
        until(async () => {
          try {
            return { said: await ask() };
          } catch (error) {
            if ((error as { status?: number }).status !== 429 && !/too many requests/i.test(String(error))) throw error;
            return undefined;
          }
        }, "Adminium to take questions again", 90_000).then((got) => got.said);
      /** The period's payment, once a refund of it may be asked. */
      const recorded = (id: unknown) =>
        until(async () => (((await patient(() => owner.salePanel("period", id as Id)))?.payments ?? []).some((p) => p.attemptId !== null && Number(p.refundable) > 0) ? true : undefined), "the payment recorded", 60_000);
      const buyCard = async (): Promise<unknown> => {
        const amount = (await stand.rows("gift_amounts")).find((a) => num(a["amount"]) === 50)!;
        const made = await door.buyCard({ gift_amount_id: amount["id"], to_name: "Ola Gift", to_email: `ola.${engine}@lumen-guests.dev` }, { buyer_name: "Ida Back", buyer_email: email, language: "en-US" }, retryKey("card"));
        await stand.payDemo(made.payUrl!);
        await paid(made.row["id"]);
        await stand.recorded(made.row["id"]);
        return made.row["id"];
      };
      const buyPack = async (): Promise<unknown> => {
        const pack = (await stand.rows("pack_products")).find((p) => p["name"] === "Glow Five")!;
        const made = await door.buyPack(String(pack["id"]), { buyer_name: "Ida Back", buyer_email: email, language: "en-US" }, retryKey("pack"));
        await stand.payDemo(made.payUrl!);
        await paid(made.row["id"]);
        await stand.recorded(made.row["id"]);
        return made.row["id"];
      };
      const seen = async (desk: AdminiumDesk, kind: SaleKind, id: unknown): Promise<Sale> => saleOf(await desk.load(), desk.now(), kind, id as Id)!;
      /** A refund as the sheet sends it, for what the desk shows of the sale now. */
      const press = (sale: Sale, amount: string, key = retryKey("sr").slice(0, 60)): SaleRefundInput => {
        const way = wayOf(sale, Number(amount));
        return { cancel: way.cancels ? sale.row : null, payment: sale.payment!, studio: sale.studio, amount, sends: way.sends, reason: "goodwill", method: "cash", key };
      };
      /** The press, sent again while Adminium asks for patience: that refusal comes before anything is written. */
      const refund = (desk: AdminiumDesk, input: SaleRefundInput): Promise<void> => patient(() => desk.refundSale(input));
      const code = (error: unknown) => (error as { code?: string }).code ?? String(error);
      const refundsOf = async (sale: Sale) => (await stand.rows("purchase_refunds")).filter((r) => String(r["payment_id"]) === String(sale.payment!.id));
      /** What the payment service was asked, as Adminium's Payment panel lists it. */
      const asked = async (kind: "purchase" | "period", id: unknown): Promise<string[]> => {
        const table = await tableId(kind === "purchase" ? "bookings_purchases" : "bookings_membership_periods");
        const panel = await patient(async () => ok(await stand.staff.post<{ data: { payments: { refunds: { amount: string; state: string }[] }[] } }>("/api/v1/payments/panel", { connectionId: stand.connectionId, table, recordId: String(id) })).data);
        return panel.payments.flatMap((p) => p.refunds).map((r) => Number(r.amount).toFixed(2));
      };
      const tableId = async (name: string): Promise<string> => ok(await stand.staff.get<{ model: { tables: { id: string; name: string }[] } }>(`/api/v1/connections/${stand.connectionId}/schema`)).model.tables.find((t) => t.name === name)!.id;
      const line = async (id: unknown): Promise<Row> => (await stand.rows("purchase_lines")).find((l) => String(l["purchase_id"]) === String(id))!;
      const cardOf = async (id: unknown): Promise<Row> => {
        const sold = await line(id);
        return (await stand.rows("offers_gift_cards")).find((c) => String(c["source_row"]) === String(sold["id"]) && /purchase_lines$/.test(String(c["source_table"])))!;
      };
      /** What the card a sale made is worth now, read from Offers' own row. */
      const worth = async (id: unknown) => [(await cardOf(id))["status"], num((await cardOf(id))["balance"])];
      const packOf = async (id: unknown): Promise<Row> => {
        const sold = await line(id);
        return (await stand.rows("offers_vouchers")).find((v) => String(v["sale_row"]) === String(sold["id"]) && /purchase_lines$/.test(String(v["sale_table"])))!;
      };

      beforeAll(async () => {
        stand = await standUp(engine as Engine, port, NAME);
        const settings = (await stand.rows("settings"))[0]!;
        await stand.patch("settings", settings["id"], { online_payments: "on" });
        ok(await stand.staff.post("/api/v1/payments/apps/switch", { connectionId: stand.connectionId, appKey: "bookings", enabled: true }));
        const table = ok(await stand.staff.get<{ data: { tables: { settings: { id: string; version: number; appKey: string } }[] } }>("/api/v1/payments/memberships")).data.tables.find((t) => t.settings.appKey === "bookings")!;
        ok(await stand.staff.patch("/api/v1/payments/memberships/settings", { id: table.settings.id, version: table.settings.version, change: { enabled: true, failedRule: "lock", ways: ["link"] } }));
        ida = (await stand.create("customers", { name: "Ida Back", email, language: "en-US" }))["id"];
        ownerCaller = (await memberOf(stand, /^owner$/i, `owner.sales.${engine}`)).caller;
        owner = await deskOf(ownerCaller);
        helperCaller = (await memberOf(stand, /^refunds$/i, `helper.sales.${engine}`)).caller;
        helper = await deskOf(helperCaller);
        frontCaller = (await memberOf(stand, /front/i, `front.sales.${engine}`)).caller;
        front = await deskOf(frontCaller);
        const doc = ok(await new Caller(stand.server.base).get<Record<string, unknown>>("/apps/bookings/customer/surface-config.json"));
        const { rehearsal } = (await stand.rehearsing()) as unknown as { rehearsal: { cookie: string; csrf: string } };
        door = new LumenDoor(
          { baseUrl: stand.server.base, publishableKey: stand.studioKey, publicKeys: doc["publicKeys"] as Record<string, string>, tables: doc["tables"] as Record<string, string>, addOns: doc["addOns"] as Record<string, { present?: boolean }>, rehearsalToken: rehearsal.csrf },
          { fetch: (input, init) => fetch(input, { ...init, headers: { ...Object.fromEntries(new Headers(init?.headers)), origin: stand.server.base, cookie: rehearsal.cookie } }) },
        );
        const before = (await inbox(stand.server)).length;
        await door.requestSignIn(email, "en-US");
        const mail = await until(async () => (await inbox(stand.server)).slice(before).find((m) => m.to.includes(email) && isCodeMail(m)), "the sign-in code", 90_000);
        expect((await door.verifySignIn(email, /\b(\d{6})\b/.exec(mail.text)![1]!)).ok).toBe(true);
      }, 900_000);
      afterAll(async () => {
        await stand?.server.stop();
      });

      it("the owner gives an unused gift card back whole: its sale is cancelled, the card is gone, and the money is sent once", async () => {
        const id = await buyCard();
        const sale = await seen(owner, "card", id);
        expect([sale.held, sale.max, sale.online, sale.seen, blockOf(sale)]).toEqual([50, 50, true, true, null]);
        await refund(owner, press(sale, "50"));
        const [row] = await until(async () => ((await refundsOf(sale)).length > 0 ? refundsOf(sale) : undefined), "the cancel's refund");
        expect([num(row!["amount"]), row!["automatic"] === true || row!["automatic"] === 1]).toEqual([50, true]);
        const now = await stand.row("purchases", id);
        expect([now["state"], now["refund_reason"], num(now["paid"]), num(now["refunded"])]).toEqual(["cancelled", "goodwill", 0, 50]);
        expect(await worth(id)).toEqual(["void", 0]);
        await until(async () => ((await asked("purchase", id)).length > 0 ? true : undefined), "the refund asked");
        expect(await asked("purchase", id)).toEqual(["50.00"]);
        const after = await seen(owner, "card", id);
        expect([after.held, after.owed, blockOf(after)]).toEqual([0, false, "nothing"]);
      }, 240_000);

      it("money paid online can't be written down as handed back in cash, by anybody, and a counter payment can", async () => {
        const sale = await seen(helper, "card", await buyCard());
        for (const given_as of ["cash", "card"]) {
          const reply = await stand.staff.post<{ error: { details?: unknown } }>(stand.data("purchase_refunds"), { values: { payment_id: sale.payment!.id, amount: "20.00", given_as } });
          expect([given_as, reply.status, /refused-range/.test(JSON.stringify(reply.body)), /goes back the same way/.test(JSON.stringify(reply.body))], JSON.stringify(reply.body).slice(0, 800)).toEqual([given_as, 422, true, true]);
        }
        expect(await refundsOf(sale)).toEqual([]);
      }, 240_000);

      it("a part written down in Adminium leaves the card its whole value, so the desk offers none; the rest from the desk ends the card", async () => {
        const id = await buyCard();
        const sale = await seen(helper, "card", id);
        expect(wholeOnly(sale)).toBe(true);
        await stand.create("purchase_refunds", { payment_id: sale.payment!.id, amount: "20.00" });
        await until(async () => ((await asked("purchase", id)).length > 0 ? true : undefined), "the part asked");
        expect(await worth(id)).toEqual(["active", 50]);
        const left = await seen(helper, "card", id);
        expect([left.held, left.max, left.refunded, left.state, blockOf(left)]).toEqual([30, 30, 20, "paid", null]);
        await expect(refund(helper, { ...press(left, "20"), amount: "30.01", sends: "row", cancel: null }).catch((error: unknown) => Promise.reject(new Error(code(error))))).rejects.toThrow("BALANCE_EXCEEDED");
        await refund(helper, press(left, "30"));
        await until(async () => ((await asked("purchase", id)).length > 1 ? true : undefined), "the rest asked");
        expect((await asked("purchase", id)).sort()).toEqual(["20.00", "30.00"]);
        const now = await stand.row("purchases", id);
        expect([now["state"], num(now["paid"]), num(now["refunded"]), await worth(id)]).toEqual(["cancelled", 0, 50, ["void", 0]]);
      }, 240_000);

      const live = (steps: Parameters<typeof liveSteps>[4], answers?: string) => liveSteps(stand, engine as Engine, port, NAME, steps, answers);
      /** 50.00 taken for a sale by the pretend payment service, which answers as a test says. */
      const takenLive = async (id: unknown): Promise<unknown> => {
        const payment = (await stand.create("payments", { purchase_id: id, kind: "taken", method: "cash", amount: "50.00" }))["id"];
        // A sale written down in Adminium is called paid by whoever takes the money.
        await stand.patch("purchases", id, { state: "paid" }).catch(() => undefined);
        await paid(id);
        live([{ do: "take", payment, table: "bookings_purchases", record: id }]);
        return payment;
      };

      it("a card whose payment the bank disputes is refused before anything is cancelled, and still works", async () => {
        const id = (await stand.create("purchases", { buyer_name: "Ida Back", buyer_email: email, customer_id: ida, language: "en-US" }))["id"];
        await stand.create("purchase_lines", { purchase_id: id, kind: "card", gift_amount_id: (await stand.rows("gift_amounts")).find((a) => num(a["amount"]) === 50)!["id"], to_name: "Ola Gift", to_email: `ola.${engine}@lumen-guests.dev` });
        const payment = await takenLive(id);
        const sale = await seen(owner, "card", id);
        expect([sale.held, sale.online, blockOf(sale), await worth(id)]).toEqual([50, true, null, ["active", 50]]);
        live([{ do: "disputed", payment, amount: "50.00" }]);
        // Adminium still calls the whole sum refundable, beside its refusal: the refusal is what counts.
        const told = (await patient(() => owner.salePanel("purchase", id as Id)))!.payments[0]!;
        expect([Number(told.refundable), told.refundRefusalCode]).toEqual([50, "DISPUTED"]);
        await expect(refund(owner, press(sale, "50")).catch((error: unknown) => Promise.reject(new Error(code(error))))).rejects.toThrow("REFUND_DISPUTED");
        expect([(await stand.row("purchases", id))["state"], await worth(id), await refundsOf(sale)]).toEqual(["paid", ["active", 50], []]);
      }, 240_000);

      it.each(["card", "pack"] as const)("a %s whose refund fails at the payment service stays ended, its money shows as owed, and goes back at the next press", async (kind) => {
        let of: Row;
        if (kind === "card") of = { gift_amount_id: (await stand.rows("gift_amounts")).find((a) => num(a["amount"]) === 50)!["id"], to_name: "Ola Gift", to_email: `ola.${engine}@lumen-guests.dev` };
        else of = { pack_id: (await stand.create("pack_products", { name: "Five", price: "50.00", what: "category", category_id: (await stand.rows("categories"))[0]!["id"], uses: 5 }))["id"] };
        const id = (await stand.create("purchases", { buyer_name: "Ida Back", buyer_email: email, customer_id: ida, language: "en-US" }))["id"];
        await stand.create("purchase_lines", { purchase_id: id, kind, ...of });
        const payment = await takenLive(id);
        const ended = async () => (kind === "card" ? worth(id) : [(await packOf(id))["status"], 0]);
        const sale = await seen(owner, kind, id);
        expect([sale.held, sale.online, blockOf(sale)]).toEqual([50, true, null]);
        await refund(owner, press(sale, "50"));
        const [row] = await until(async () => ((await refundsOf(sale)).length > 0 ? refundsOf(sale) : undefined), "the cancel's refund");
        const gone = [kind === "card" ? "void" : "voided", 0];
        expect(await ended()).toEqual(gone);
        live([{ do: "send", payment, refund: row!["id"] }], "failed");
        expect((await stand.row("purchase_refunds", row!["id"]))["refund_state"]).toBe("not-sent");
        // The client has neither the card nor the money: the desk says so at once, and nothing of the card came back.
        expect(await ended()).toEqual(gone);
        const owed = await seen(owner, kind, id);
        expect([owed.held, owed.owed, owed.settling, wholeOnly(owed), blockOf(owed)]).toEqual([50, true, false, false, null]);
        await refund(owner, press(owed, "50"));
        const again = (await refundsOf(sale)).find((r) => String(r["id"]) !== String(row!["id"]))!;
        live([{ do: "send", payment, refund: again["id"] }]);
        expect([(await stand.row("purchase_refunds", again["id"]))["refund_state"], await ended()]).toEqual(["done", gone]);
        const last = await seen(owner, kind, id);
        expect([last.held, last.owed]).toEqual([0, false]);
      }, 240_000);

      it("a card spent in part is neither cancelled nor refunded from the desk; the way the sheet names works", async () => {
        const id = await buyCard();
        const before = await seen(owner, "card", id);
        const card = await cardOf(id);
        const spent = (await stand.rows("services")).find((s) => s["name"] === "Root Color")!;
        const entry = Object.keys(stand.refs).filter((r) => r.startsWith("bookings_bookings") && JSON.stringify(stand.refs[r]?.["actions"] ?? []) === '["create"]').sort((x, y) => Number(/_(\d+)$/.exec(x)?.[1] ?? 1) - Number(/_(\d+)$/.exec(y)?.[1] ?? 1))[1]!;
        const guest = await stand.rehearsing();
        const paying = await guest.create(entry, {
          values: { service_id: spent["id"], starts_at: new Date("2026-10-13T09:00:00-07:00").toISOString(), name: "Ola Gift", email: `ola.${engine}@lumen-guests.dev`, language: "en-US", channel: "page", client_key: retryKey("spend") },
          children: { payments: [{ values: { card_code: card["code"] } }] },
        });
        expect(paying.status, JSON.stringify(paying.body).slice(0, 400)).toBe(201);
        const left = num((await cardOf(id))["balance"]);
        expect(left).toBeLessThan(50);
        const refusal = await refund(owner, press(before, "50")).then(
          () => null,
          (error: unknown) => error as { status?: number; code?: string; params?: Record<string, unknown> },
        );
        expect([refusal?.status, refusal?.code, refusal?.params?.["reason"]]).toEqual([409, "POSTING_REFUSED", "used-up"]);
        expect([(await stand.row("purchases", id))["state"], await refundsOf(before), await asked("purchase", id)]).toEqual(["paid", [], []]);
        const now = await seen(owner, "card", id);
        expect([now.used, blockOf(now)]).toEqual([{ kind: "card", spent: 50 - left, total: 50, left }, "used"]);
        await stand.create("purchase_refunds", { payment_id: now.payment!.id, amount: "10.00" });
        await until(async () => ((await asked("purchase", id)).length > 0 ? true : undefined), "the row's refund asked");
        expect(await asked("purchase", id)).toEqual(["10.00"]);
      }, 240_000);

      it("a pack unused goes back whole; one used in part is not cancelled, and nothing is sent", async () => {
        const fresh = await buyPack();
        await refund(owner, press(await seen(owner, "pack", fresh), String((await seen(owner, "pack", fresh)).held)));
        await until(async () => ((await asked("purchase", fresh)).length === 1 ? true : undefined), "the pack's refund");
        expect([(await stand.row("purchases", fresh))["state"], (await packOf(fresh))["status"]]).toEqual(["cancelled", "voided"]);

        const id = await buyPack();
        // Looked at before it was used, pressed after.
        const before = await seen(owner, "pack", id);
        ok(await stand.staff.post(stand.data("offers_voucher_actions"), { values: { voucher_id: (await packOf(id))["id"], action: "use" } }), 201);
        const refusal = await refund(owner, press(before, String(before.held))).then(
          () => null,
          (error: unknown) => error as { status?: number; code?: string; params?: Record<string, unknown> },
        );
        expect([refusal?.status, refusal?.code, refusal?.params?.["reason"]]).toEqual([409, "POSTING_REFUSED", "used-up"]);
        expect([(await stand.row("purchases", id))["state"], await refundsOf(before), await asked("purchase", id)]).toEqual(["paid", [], []]);
        const now = await seen(owner, "pack", id);
        expect([now.used, blockOf(now)]).toEqual([{ kind: "pack", used: 1, uses: 5 }, "used"]);
        // What the sheet says works instead: the pack cancelled in Offers, and the refund's row added by whoever manages Adminium.
        ok(await stand.staff.post(stand.data("offers_voucher_actions"), { values: { voucher_id: (await packOf(id))["id"], action: "void", note: "Refunded in part" } }), 201);
        // One of five visits is used: four fifths of the price paid, as the sheet's example says.
        const share = packShare(now, 2)!;
        expect(share).toBeCloseTo((now.total * 4) / 5, 2);
        await stand.create("purchase_refunds", { payment_id: now.payment!.id, amount: share.toFixed(2) });
        await until(async () => ((await asked("purchase", id)).length > 0 ? true : undefined), "the row's refund asked");
        expect([(await packOf(id))["status"], await asked("purchase", id)]).toEqual(["voided", [share.toFixed(2)]]);
      }, 300_000);

      it("a membership's payment goes back in part, then the rest, which ends its period", async () => {
        const members = door.memberships()!;
        const plan = (await members.offer()).plans.find((p) => p.name === "Movement Four")!;
        const started = await members.start({ plan: plan.key, way: "link", locale: "en-US", legal: { version: String((await door.legalTexts())?.version ?? 0), earlyStart: false } });
        await stand.payDemo(started.url!);
        const period = await until(async () => (await stand.rows("membership_periods")).find((p) => p["state"] === "paid"), "the period paid", 90_000);
        await recorded(period["id"]);
        const sale = await seen(owner, "period", period["id"]);
        expect([sale.who, sale.title, sale.online, blockOf(sale)]).toEqual(["Ida Back", "Movement Four", true, null]);
        // Whoever only holds the right sees the same payment, and by whose address.
        const theirs = await seen(helper, "period", period["id"]);
        expect([theirs.who, theirs.held]).toEqual([email, sale.held]);
        expect((await patient(() => helper.salePanel("period", period["id"] as Id)))?.payments.map((p) => Number(p.refundable))).toEqual([sale.held]);
        // The same press sent twice is one refund.
        const first = press(sale, "10");
        await refund(owner, first);
        await refund(owner, first);
        expect((await refundsOf(sale)).map((r) => [num(r["amount"]), r["reason"]])).toEqual([[10, "goodwill"]]);
        await until(async () => ((await asked("period", period["id"])).length > 0 ? true : undefined), "the part asked");
        expect((await stand.row("membership_periods", period["id"]))["state"]).toBe("paid");
        const left = await seen(owner, "period", period["id"]);
        expect(left.held).toBe(sale.held - 10);
        await refund(owner, press(left, String(left.held)));
        await until(async () => ((await asked("period", period["id"])).length > 1 ? true : undefined), "the rest asked");
        expect(await asked("period", period["id"])).toEqual(["10.00", left.held.toFixed(2)]);
        expect((await seen(owner, "period", period["id"])).held).toBe(0);
      }, 300_000);

      it("what was taken at the studio is written down as given back, never more than was taken", async () => {
        const pack = (await stand.rows("pack_products")).find((p) => p["name"] === "Glow Five")!;
        const id = (await stand.create("purchases", { buyer_name: "Ida Back", buyer_email: email, customer_id: ida, language: "en-US" }))["id"];
        await stand.create("purchase_lines", { purchase_id: id, kind: "pack", pack_id: pack["id"] });
        // Paid in two goes: given back in one.
        await stand.create("payments", { purchase_id: id, kind: "taken", method: "cash", amount: "20.00" });
        await stand.create("payments", { purchase_id: id, kind: "taken", method: "card", amount: (num(pack["price"]) - 20).toFixed(2) });
        await stand.patch("purchases", id, { state: "paid" }).catch(() => undefined);
        await paid(id);
        const sale = await seen(helper, "pack", id);
        expect([sale.online, sale.held, sale.max, sale.studio.length, blockOf(sale)]).toEqual([false, num(pack["price"]), num(pack["price"]), 2, null]);
        await expect(refund(helper, { ...press(sale, "5"), amount: String(sale.held + 0.01) }).catch((error: unknown) => Promise.reject(new Error(code(error))))).rejects.toThrow("BALANCE_EXCEEDED");
        await refund(helper, press(sale, String(sale.held)));
        const now = await stand.row("purchases", id);
        expect([now["state"], num(now["paid"]), num(now["refunded"]), (await packOf(id))["status"]]).toEqual(["cancelled", 0, num(pack["price"]), "voided"]);
        // One refund of each payment, asked of nobody: Adminium has no payment service for cash.
        const rows = (await stand.rows("purchase_refunds")).filter((r) => sale.studio.some((p) => String(p.id) === String(r["payment_id"])));
        expect(rows.map((r) => [num(r["amount"]), r["reason"], r["given_as"], r["refund_state"]])).toEqual([[20, "goodwill", "cash", null], [num(pack["price"]) - 20, "goodwill", "cash", null]]);
        const after = await seen(helper, "pack", id);
        expect([after.held, after.owed, after.refunds.map((r) => [r.look, r.byHand])]).toEqual([0, false, [["done", true], ["done", true]]]);
      }, 240_000);

      /** A card's sale of 50.00, written down in Adminium. */
      const cardSale = async (): Promise<unknown> => {
        const id = (await stand.create("purchases", { buyer_name: "Ida Back", buyer_email: email, customer_id: ida, language: "en-US" }))["id"];
        await stand.create("purchase_lines", { purchase_id: id, kind: "card", gift_amount_id: (await stand.rows("gift_amounts")).find((a) => num(a["amount"]) === 50)!["id"], to_name: "Ola Gift", to_email: `ola.${engine}@lumen-guests.dev` });
        return id;
      };
      const row = async (payment: unknown, amount: string) => {
        const reply = await patient(() => stand.staff.post(stand.data("purchase_refunds"), { values: { payment_id: payment, amount } }));
        return reply.status < 300 ? "goes" : JSON.stringify(reply.body).match(/BALANCE_EXCEEDED/)?.[0] ?? `${String(reply.status)} ${JSON.stringify(reply.body)}`;
      };

      it("money given back by hand before counts in Adminium's own limit on refund rows", async () => {
        const id = await cardSale();
        const payment = (await stand.create("payments", { purchase_id: id, kind: "taken", method: "cash", amount: "50.00" }))["id"];
        await stand.patch("purchases", id, { state: "paid" }).catch(() => undefined);
        await paid(id);
        await stand.create("payments", { purchase_id: id, kind: "given_back", method: "cash", amount: "10.00" });
        expect(await row(payment, "40.01")).toBe("BALANCE_EXCEEDED");
        expect(await row(payment, "40.00")).toBe("goes");
        expect((await seen(owner, "card", id)).held).toBe(0);
      }, 240_000);

      it("a card paid online with a part given back by hand: the press ends the card and asks for the rest, which nothing else sends", async () => {
        const id = await buyCard();
        await stand.create("payments", { purchase_id: id, kind: "given_back", method: "cash", amount: "10.00" });
        const sale = await seen(owner, "card", id);
        expect([sale.held, sale.max, sale.short, blockOf(sale)]).toEqual([40, 40, true, null]);
        await refund(owner, press(sale, "40"));
        expect([(await stand.row("purchases", id))["state"], await worth(id)]).toEqual(["cancelled", ["void", 0]]);
        await until(async () => ((await asked("purchase", id)).length > 0 ? true : undefined), "the rest asked");
        // Adminium's own refund at the cancel had its time too, and sent nothing beside it.
        await new Promise((resolve) => setTimeout(resolve, 5_000));
        expect(await asked("purchase", id)).toEqual(["40.00"]);
        const after = await seen(owner, "card", id);
        expect([after.held, after.owed, after.settling]).toEqual([0, false, false]);
      }, 240_000);

      it("the same sale cancelled elsewhere shows at once as owed, and goes back at a press", async () => {
        const id = await buyCard();
        await stand.create("payments", { purchase_id: id, kind: "given_back", method: "cash", amount: "10.00" });
        await stand.patch("purchases", id, { state: "cancelled" });
        await new Promise((resolve) => setTimeout(resolve, 5_000));
        expect(await asked("purchase", id)).toEqual([]);
        const owed = await seen(owner, "card", id);
        expect([owed.held, owed.owed, owed.settling, blockOf(owed)]).toEqual([40, true, false, null]);
        await refund(owner, press(owed, "40"));
        await until(async () => ((await asked("purchase", id)).length > 0 ? true : undefined), "the rest asked");
        expect([await asked("purchase", id), (await seen(owner, "card", id)).held]).toEqual([["40.00"], 0]);
      }, 240_000);

      it("a sum over two payments whose second row is refused leaves the first noted, and the desk reads what is left", async () => {
        const id = await cardSale();
        await stand.create("payments", { purchase_id: id, kind: "taken", method: "cash", amount: "20.00" });
        const second = (await stand.create("payments", { purchase_id: id, kind: "taken", method: "card", amount: "30.00" }))["id"];
        await stand.patch("purchases", id, { state: "paid" }).catch(() => undefined);
        await paid(id);
        await stand.patch("purchases", id, { state: "cancelled" });
        const stale = await seen(owner, "card", id);
        // Somebody else notes 25 of the second payment meanwhile: of the 10 this press wants of it, 5 are there.
        expect(await row(second, "25.00")).toBe("goes");
        await expect(refund(owner, press(stale, "30")).catch((error: unknown) => Promise.reject(new Error(code(error))))).rejects.toThrow("BALANCE_EXCEEDED");
        const now = await seen(owner, "card", id);
        expect([now.held, now.max, String(now.payment!.id), now.refunds.map((r) => r.amount).sort((a, b) => a - b)]).toEqual([5, 5, String(second), [20, 25]]);
        await expect(refund(owner, { ...press(now, "5"), amount: "5.01" }).catch((error: unknown) => Promise.reject(new Error(code(error))))).rejects.toThrow("BALANCE_EXCEEDED");
        await refund(owner, press(now, "5"));
        expect((await seen(owner, "card", id)).held).toBe(0);
      }, 240_000);

      it("goes from the front desk too, once the owner gives them the right beside their own", async () => {
        const id = await buyCard();
        const both = (await memberOf(stand, [/front/i, /^refunds$/i], `both.sales.${engine}`)).caller;
        const desk = await deskOf(both);
        const sale = await seen(desk, "card", id);
        expect((await desk.load()).bookings.length).toBeGreaterThan(0);
        await refund(desk, press(sale, "50"));
        await until(async () => ((await asked("purchase", id)).length > 0 ? true : undefined), "the refund asked");
        expect([(await stand.row("purchases", id))["state"], await asked("purchase", id)]).toEqual(["cancelled", ["50.00"]]);
      }, 240_000);

      it("is the owner's, and whoever holds the right: the front desk has none, and the right opens nothing else", async () => {
        const id = await buyCard();
        const sale = await seen(owner, "card", id);
        expect((await front.load()).sales).toBeNull();
        const values = { payment_id: sale.payment!.id, amount: "5.00", reason: "other" };
        expect((await frontCaller.post(stand.data("purchase_refunds"), { values })).status).toBe(403);
        expect((await frontCaller.patch(`${stand.data("purchases")}/${String(id)}`, { values: { state: "cancelled" } })).status).toBe(403);
        // How a refund stands and whether it was automatic are Adminium's to say, the owner's to read.
        for (const typed of [{ refund_state: "done" }, { automatic: true }, { provider_ref: "typed" }]) expect((await ownerCaller.post(stand.data("purchase_refunds"), { values: { ...values, ...typed } })).status).toBe(403);
        for (const [ref, change] of [["purchases", { buyer_name: "Somebody" }], ["purchases", { staff_note: "x" }]] as const) expect([ref, (await helperCaller.patch(`${stand.data(ref)}/${String(id)}`, { values: change })).status]).toEqual([ref, 403]);
        // No payment at all: neither money taken, nor one that leaves its kind out, which would be money taken.
        for (const kind of [{ kind: "taken" }, {}, { kind: "given_back" }]) expect((await helperCaller.post(stand.data("payments"), { values: { purchase_id: id, method: "cash", amount: "5.00", ...kind } })).status).toBe(403);
        // Whose membership a payment is for reads as an address; the studio's notes and a card's message don't read at all.
        const period = (await stand.rows("membership_periods")).find((p) => p["state"] !== "void" && p["holder_email"] !== null)!;
        expect(ok(await helperCaller.get<{ data: Row }>(`${stand.data("membership_periods")}/${String(period["id"])}`)).data["holder_email"]).toBe(period["holder_email"]);
        for (const [ref, hidden] of [["purchases", ["staff_note", "client_key"]], ["purchase_lines", ["message", "to_email"]], ["memberships", ["staff_note", "customer_id"]]] as const) {
          const row = ok(await helperCaller.get<{ data: Row[] }>(`${stand.data(ref)}?limit=1`)).data[0]!;
          for (const column of hidden) expect([ref, column, row[column] ?? null]).toEqual([ref, column, null]);
        }
        for (const ref of ["bookings", "customers", "team"]) expect([ref, (await helperCaller.get(`${stand.data(ref)}?limit=5`)).status]).toEqual([ref, 403]);
        expect(await refundsOf({ ...sale, payment: sale.payment as DeskRow })).toEqual([]);
      }, 180_000);
    });
  });
});
