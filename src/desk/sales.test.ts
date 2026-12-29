/**
 * What the desk says of a sale and its refunds, and which way a refund goes: a live, unused sale goes back whole, by its cancel;
 * a cancelled sale and a membership's payment are a refund row; what was taken at the studio is only written down.
 */
import { describe, expect, it } from "vitest";

import type { DeskData } from "./door.ts";
import { blockOf, findSales, overPayments, packShare, salesOf, wayOf, wholeOnly, type Sale } from "./sales.ts";
import type { Row } from "./wire.ts";

const NOW = Date.parse("2026-12-29T12:00:00Z");
const paid = (id: number, of: Record<string, unknown>, amount: string, more: Record<string, unknown> = {}): Row => ({ id, kind: "taken", method: "online", amount, kept: amount, returned: "0.00", refunded: "0.00", refund_rows: "0.00", payment_ref: `att${String(id)}`, provider: "stripe", paid_at: `2026-12-0${String(id)}T10:00:00Z`, ...of, ...more });
const sale = (id: number, state = "paid", more: Record<string, unknown> = {}): Row => ({ id, code: `LPO-500${String(id)}`, state, buyer_name: "Ida Back", buyer_email: "ida@example.com", total: "50.00", paid_at: `2026-12-0${String(id)}T10:00:00Z`, ...more });

function data(parts: { purchases?: Row[]; lines?: Row[]; refunds?: Row[]; payments?: Row[]; cards?: Row[] | null; packs?: Row[] | null; periods?: Row[] }): DeskData {
  return {
    payments: parts.payments ?? [],
    customers: [{ id: 9, name: "Mara Member" }],
    members: { members: [{ id: 4, customer_id: 9 }], periods: parts.periods ?? [] },
    sales: { purchases: parts.purchases ?? [], lines: parts.lines ?? [], refunds: parts.refunds ?? [], cards: parts.cards === undefined ? [] : parts.cards, packs: parts.packs === undefined ? [] : parts.packs },
  } as unknown as DeskData;
}
const card = (id: number, of: number): Row => ({ id, purchase_id: of, kind: "card", amount: "50.00" });
const pack = (id: number, of: number): Row => ({ id, purchase_id: of, kind: "pack", amount: "50.00", pack_name: "Glow Five" });
const only = (d: DeskData): Sale => {
  const [one, ...rest] = salesOf(d, NOW);
  expect(rest).toEqual([]);
  return one!;
};

describe("a sale on the desk", () => {
  it("is only for whoever may refund, and shows nothing that was never paid", () => {
    expect(salesOf({ ...data({}), sales: null }, NOW)).toEqual([]);
    expect(salesOf(data({ purchases: [sale(1, "lapsed")] }), NOW)).toEqual([]);
  });

  it("gives an unused card back by its cancel, and whole only: a part would leave it with all its value", () => {
    const one = only(data({ purchases: [sale(1)], lines: [card(11, 1)], payments: [paid(1, { purchase_id: 1 }, "50.00")], cards: [{ id: 3, source_table: "bookings:purchase_lines", source_row: "11", status: "active", balance: "50.00" }] }));
    expect([one.kind, one.held, one.max, one.online, blockOf(one)]).toEqual(["card", 50, 50, true, null]);
    expect(wayOf(one, 50)).toEqual({ cancels: true, sends: "cancel" });
    expect(wholeOnly(one)).toBe(true);
    expect(wayOf(one, 49.99).cancels).toBe(false);
  });

  it("refuses a live sale whose money cannot all go back at once, and gives it back in parts once it is cancelled", () => {
    const payments = [paid(1, { purchase_id: 1 }, "30.00"), paid(2, { purchase_id: 1 }, "20.00", { method: "cash", payment_ref: null, provider: null })];
    const live = only(data({ purchases: [sale(1)], lines: [card(11, 1)], payments }));
    expect([live.held, live.max, blockOf(live)]).toEqual([50, 30, "split"]);
    const gone = only(data({ purchases: [sale(1, "cancelled", { cancelled_at: "2026-12-05T10:00:00Z" })], lines: [card(11, 1)], payments }));
    expect([gone.max, wholeOnly(gone), blockOf(gone)]).toEqual([30, false, null]);
  });

  it("names the unused visits' share at the price paid, rounded to the coin as a payment is", () => {
    const of = (uses_taken: number, uses_total: unknown, kept = "50.00", returned = "0.00") => only(data({ purchases: [sale(1)], lines: [pack(11, 1)], payments: [paid(1, { purchase_id: 1 }, "50.00", { kept, returned })], packs: [{ id: 8, sale_table: "bookings:purchase_lines", sale_row: "11", uses_taken, uses_total }] }));
    expect([packShare(of(3, 10), 2), packShare(of(1, 3), 2), packShare(of(1, 3), 0), packShare(of(2, 7), 2)]).toEqual([35, 33.33, 33, 35.71]);
    // Unused, used up, without a number of visits, or partly given back already: no example.
    expect([of(0, 10), of(5, 5), of(4, null), of(3, 10, "30.00", "20.00")].map((one) => packShare(one, 2))).toEqual([null, null, null, null]);
  });

  it("gives the rest back by the cancel once a part went, to the cent", () => {
    const one = only(data({ purchases: [sale(1)], lines: [card(11, 1)], payments: [paid(1, { purchase_id: 1 }, "50.00", { kept: "20.10", returned: "29.90", refunded: "29.90", refund_rows: "29.90" })], refunds: [{ id: 1, payment_id: 1, amount: "29.90", refund_state: "done" }] }));
    expect([one.held, one.refunded, one.max]).toEqual([20.1, 29.9, 20.1]);
    expect(wayOf(one, 20.1).cancels).toBe(true);
    expect(one.refunds.map((r) => [r.amount, r.look, r.byHand])).toEqual([[29.9, "done", false]]);
  });

  it("does not refund a card or a pack used in part, and tells another sale's card and a membership's pack apart", () => {
    const cards = [{ id: 3, source_table: "bookings:purchase_lines", source_row: "11", status: "active", balance: "37.50" }, { id: 4, source_table: "shop:purchase_lines", source_row: "11", status: "active", balance: "1.00" }];
    const used = only(data({ purchases: [sale(1)], lines: [card(11, 1)], payments: [paid(1, { purchase_id: 1 }, "50.00")], cards }));
    expect([used.used, blockOf(used)]).toEqual([{ kind: "card", spent: 12.5, total: 50, left: 37.5 }, "used"]);
    const packs = [
      { id: 7, sale_table: "bookings:membership_periods", sale_row: "11", uses_taken: 4, uses_total: 5 },
      { id: 8, sale_table: "bookings:purchase_lines", sale_row: "11", uses_taken: 0, uses_total: 5 },
    ];
    const fresh = only(data({ purchases: [sale(1)], lines: [pack(11, 1)], payments: [paid(1, { purchase_id: 1 }, "50.00")], packs }));
    expect([fresh.title, fresh.used, blockOf(fresh)]).toEqual(["Glow Five", null, null]);
    packs[1]!.uses_taken = 2;
    expect(blockOf(only(data({ purchases: [sale(1)], lines: [pack(11, 1)], payments: [paid(1, { purchase_id: 1 }, "50.00")], packs })))).toBe("used");
  });

  it("says a refund is owed for a cancelled sale whose money is still held, once Adminium had its time to send it", () => {
    const cancelled = (minutes: number) => data({ purchases: [sale(1, "cancelled", { cancelled_at: new Date(NOW - minutes * 60_000).toISOString() })], lines: [card(11, 1)], payments: [paid(1, { purchase_id: 1 }, "50.00")] });
    const fresh = only(cancelled(2));
    expect([fresh.owed, fresh.settling, blockOf(fresh)]).toEqual([false, true, "settling"]);
    const left = only(cancelled(11));
    expect([left.owed, left.settling, blockOf(left)]).toEqual([true, false, null]);
    expect(wayOf(left, 50)).toEqual({ cancels: false, sends: "row" });
    // A refund that failed is waited for no longer.
    const failed = only({ ...cancelled(2), sales: { ...cancelled(2).sales!, refunds: [{ id: 1, payment_id: 1, amount: "50.00", refund_state: "not-sent", automatic: true, made_at: "2026-12-29T11:58:00Z" }] } });
    expect([failed.owed, failed.settling, blockOf(failed)]).toEqual([true, false, null]);
    // Its card may have been used: it is gone with the sale, and only money is left to give.
    expect(findSales([fresh, left], "owed", "")).toEqual([left]);
  });

  it("asks for the rest itself where a part paid online was given back by hand: the cancel's own refund would be of too much", () => {
    const back = paid(2, { purchase_id: 1 }, "10.00", { kind: "given_back", method: "cash", payment_ref: null, provider: null, kept: "-10.00", returned: "10.00" });
    const of = (state: string, more: Record<string, unknown> = {}) => only(data({ purchases: [sale(1, state, more)], lines: [card(11, 1)], payments: [paid(1, { purchase_id: 1 }, "50.00"), back] }));
    const live = of("paid");
    expect([live.held, live.max, live.short, blockOf(live)]).toEqual([40, 40, true, null]);
    expect(wayOf(live, 40)).toEqual({ cancels: true, sends: "row" });
    // Cancelled a moment ago, here or in Adminium: nothing is on its way, so it is owed at once.
    const now = of("cancelled", { cancelled_at: new Date(NOW - 1000).toISOString() });
    expect([now.owed, now.settling, now.max, blockOf(now)]).toEqual([true, false, 40, null]);
    expect(wayOf(now, 40)).toEqual({ cancels: false, sends: "row" });
  });

  it("finds an old cancelled sale nobody marked, and leaves out what is kept on purpose", () => {
    const cancelled = [sale(1, "cancelled", { cancelled_at: "2026-12-05T10:00:00Z" })];
    const owed = (kept: string, refunds: Row[], purchases = cancelled) => salesOf(data({ purchases, lines: [card(11, 1)], payments: [paid(1, { purchase_id: 1 }, "50.00", { kept })], refunds }), NOW).map((s) => [s.held, s.owed]);
    const back = (made_at: string, more: Record<string, unknown> = {}): Row => ({ id: 1, payment_id: 1, amount: "20.00", refund_state: "done", made_at, ...more });
    // Forgotten by an earlier Adminium: no refund row at all, whatever went back before the cancel.
    expect(owed("50.00", [])).toEqual([[50, true]]);
    expect(owed("30.00", [back("2026-12-04T10:00:00Z")])).toEqual([[30, true]]);
    // A part given back after the cancel is somebody's decision; one that failed is none, nor what the cancel itself sent.
    expect(owed("30.00", [back("2026-12-06T10:00:00Z")])).toEqual([[30, false]]);
    expect(owed("50.00", [back("2026-12-06T10:00:00Z", { refund_state: "not-sent" })])).toEqual([[50, true]]);
    expect(owed("30.00", [back("2026-12-06T10:00:00Z", { automatic: true })])).toEqual([[30, true]]);
    // A visit's deposit, kept after a late cancel, is no sale.
    expect(salesOf(data({ payments: [paid(1, { booking_id: 5 }, "50.00")] }), NOW)).toEqual([]);
  });

  it("asks each payment of a cancelled sale by itself: one given back settles nothing of the other", () => {
    const at = (day: string, more: Record<string, unknown>): Row => ({ made_at: `2026-12-${day}T10:00:00Z`, refund_state: "done", ...more }) as unknown as Row;
    const lost = [at("05", { id: 1, payment_id: 1, amount: "30.00", automatic: true, refund_state: "not-sent" }), at("05", { id: 2, payment_id: 2, amount: "20.00", automatic: true, refund_state: "not-sent" })];
    const of = (kept: [string, string], refunds: Row[], more: Record<string, unknown> = {}) =>
      only(data({ purchases: [sale(1, "cancelled", { cancelled_at: "2026-12-05T09:00:00Z" })], lines: [card(11, 1)], payments: [paid(1, { purchase_id: 1 }, "30.00", { kept: kept[0] }), paid(2, { purchase_id: 1 }, "20.00", { kept: kept[1], ...more })], refunds: [...lost, ...refunds] }));
    const both = of(["30.00", "20.00"], []);
    expect([both.owed, both.payment!.id, both.max]).toEqual([true, 1, 30]);
    // The first one's money went: the second one's is still owed, and next.
    const one = of(["0.00", "20.00"], [at("06", { id: 3, payment_id: 1, amount: "30.00" })]);
    expect([one.owed, one.held, one.payment!.id, one.max]).toEqual([true, 20, 2, 20]);
    // Part of the first on purpose: the second is still owed, and is the one offered.
    const part = of(["20.00", "20.00"], [at("06", { id: 3, payment_id: 1, amount: "10.00" })]);
    expect([part.owed, part.payment!.id, part.max]).toEqual([true, 2, 20]);
    const done = of(["20.00", "0.00"], [at("06", { id: 3, payment_id: 1, amount: "10.00" }), at("06", { id: 4, payment_id: 2, amount: "20.00" })]);
    expect([done.owed, done.held]).toEqual([false, 20]);
    // The second was taken at the studio: what went back online says nothing of it.
    const cash = of(["0.00", "20.00"], [at("06", { id: 3, payment_id: 1, amount: "30.00" })], { method: "cash", payment_ref: null, provider: null });
    expect([cash.owed, cash.online, cash.max]).toEqual([true, false, 20]);
  });

  it("says a membership's refund is owed while the last one asked for did not go through", () => {
    const period: Row = { id: 6, code: "MP-1001", membership_id: 4, state: "paid", amount: "80.00", plan_name: "Club" } as Row;
    const of = (...states: string[]) =>
      only(data({ periods: [period], payments: [paid(1, { period_id: 6 }, "80.00")], refunds: states.map((refund_state, nth) => ({ id: nth + 1, payment_id: 1, amount: "20.00", refund_state, made_at: `2026-12-1${String(nth)}T10:00:00Z` })) }));
    expect([of(), of("not-sent"), of("not-sent", "pending"), of("done", "not-sent")].map((s) => s.owed)).toEqual([false, true, false, true]);
    expect(findSales([of("not-sent")], "owed", "")).toHaveLength(1);
    // Nothing of it is held any more: nothing is owed.
    expect(only(data({ periods: [period], payments: [paid(1, { period_id: 6 }, "80.00", { kept: "0.00" })], refunds: [{ id: 1, payment_id: 1, amount: "20.00", refund_state: "not-sent", made_at: "2026-12-10T10:00:00Z" }] })).owed).toBe(false);
  });

  it("shows a refund on its way, one that did not go through, and one made at the payment service", () => {
    const payments = [paid(1, { purchase_id: 1 }, "50.00", { kept: "25.00", returned: "25.00", refunded: "15.00", refund_rows: "10.00" })];
    const refunds = [
      { id: 1, payment_id: 1, amount: "10.00", refund_state: "pending", made_at: "2026-12-10T10:00:00Z", reason: "goodwill" },
      { id: 2, payment_id: 1, amount: "5.00", refund_state: "not-sent", made_at: "2026-12-11T10:00:00Z" },
      { id: 3, payment_id: 2, amount: "9.00", refund_state: "done" },
    ];
    const one = only(data({ purchases: [sale(1)], lines: [card(11, 1)], payments, refunds }));
    expect(one.refunds.map((r) => [r.amount, r.look])).toEqual([[5, "not-sent"], [10, "going"], [5, "done"]]);
  });

  it("only writes down what was taken at the studio, less what was given back there", () => {
    const payments = [paid(1, { purchase_id: 1 }, "50.00", { method: "cash", payment_ref: null, provider: null }), paid(2, { purchase_id: 1 }, "20.00", { kind: "given_back", method: "cash", payment_ref: null, kept: "-20.00", returned: "20.00" })];
    const one = only(data({ purchases: [sale(1)], lines: [card(11, 1)], payments }));
    expect([one.held, one.max, one.online]).toEqual([30, 30, false]);
    expect(wayOf(one, 30)).toEqual({ cancels: true, sends: "by-hand" });
    // Taken in two payments: noted as given back once, for the whole sale.
    const two = only(data({ purchases: [sale(1)], lines: [card(11, 1)], payments: [paid(1, { purchase_id: 1 }, "30.00", { method: "cash", payment_ref: null, provider: null }), paid(3, { purchase_id: 1 }, "20.00", { method: "card", payment_ref: null, provider: null })] }));
    expect([two.held, two.max, blockOf(two)]).toEqual([50, 50, null]);
    const over = (amount: number) => overPayments(two.studio, amount).map((part) => [part.payment.id, part.amount]);
    expect([over(50), over(30), over(30.05), over(10)]).toEqual([[[1, 30], [3, 20]], [[1, 30]], [[1, 30], [3, 0.05]], [[1, 10]]]);
    // More than they keep stands on the first, for Adminium to refuse before a row is written.
    expect(over(50.01)).toEqual([[1, 30.01], [3, 20]]);
    expect(one.refunds).toMatchObject([{ amount: 20, byHand: true, look: "done" }]);
  });

  it("gives a membership's online payment back by a refund row, whole or in part, and leaves the desk's own to the member's page", () => {
    const period = (state: string): Row => ({ id: 6, code: "MP-1001", membership_id: 4, state, amount: "80.00", plan_name: "Club", holder_email: "mara@example.com" });
    const one = only(data({ periods: [period("paid")], payments: [paid(1, { period_id: 6 }, "80.00")] }));
    expect([one.kind, one.who, one.title, one.total, blockOf(one)]).toEqual(["period", "Mara Member", "Club", 80, null]);
    expect([wayOf(one, 80), wayOf(one, 5)]).toEqual([{ cancels: false, sends: "row" }, { cancels: false, sends: "row" }]);
    expect(blockOf(only(data({ periods: [period("disputed")], payments: [paid(1, { period_id: 6 }, "80.00")] })))).toBe("disputed");
    expect(salesOf(data({ periods: [period("paid")], payments: [paid(1, { period_id: 6 }, "80.00", { method: "cash", payment_ref: null })] }), NOW)).toEqual([]);
  });

  it("finds a sale by name, e-mail, number or what was sold", () => {
    const all = salesOf(data({ purchases: [sale(1), sale(2, "paid", { buyer_name: "Ola Gift", buyer_email: "ola@example.com" })], lines: [pack(11, 1), card(12, 2)], payments: [paid(1, { purchase_id: 1 }, "50.00"), paid(2, { purchase_id: 2 }, "50.00")] }), NOW);
    expect(all.map((s) => s.code)).toEqual(["LPO-5002", "LPO-5001"]);
    for (const [query, codes] of [["ola", ["LPO-5002"]], ["IDA@", ["LPO-5001"]], ["5001", ["LPO-5001"]], ["glow", ["LPO-5001"]], ["nobody", []]] as const) expect(findSales(all, "all", query).map((s) => s.code)).toEqual(codes);
  });
});
