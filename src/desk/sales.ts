/**
 * What the desk says about sales (gift cards, packs, membership payments) and
 * the money given back of them, from the app's own rows and what Offers keeps
 * of each card and pack. Every figure is a column Adminium or Offers wrote;
 * this joins and sorts the rows, and says which way a refund goes.
 */
import type { DeskData, SaleRows } from "./door.ts";
import { num, same, text, type Id, type Row } from "./wire.ts";

export type SaleKind = "card" | "pack" | "period";
export type SaleFilter = "all" | "owed";
export type RefundLook = "going" | "done" | "not-sent";

/** One refund as the list shows it. */
export interface SaleRefund {
  key: string;
  /** The payment it goes back of; null for what was given back by hand, of the whole sale. */
  payment: Id | null;
  amount: number;
  at: string | null;
  look: RefundLook;
  /** Written down by hand: the studio gave it in cash or on its card reader. */
  byHand: boolean;
  /** Asked for by a cancel, not by a person. */
  automatic: boolean;
  reason: string | null;
}

/** What was used of what the sale sold; null while nothing was. */
export type SaleUsed = { kind: "card"; spent: number; total: number; left: number } | { kind: "pack"; used: number; uses: number } | null;

export interface Sale {
  key: string;
  kind: SaleKind;
  /** The purchase, or the membership's payment. */
  row: Row;
  code: string;
  who: string | null;
  email: string | null;
  /** The pack's or the plan's name; null for a gift card, which is named by its amount. */
  title: string | null;
  at: string | null;
  /** What it cost, and what of it is still held. */
  total: number;
  held: number;
  refunded: number;
  state: string;
  /**
   * Cancelled, and money of it is still held, whether Adminium marked it or not (up to 0.4.17 it did not). Not when somebody
   * gave a part back after the cancel: they settled that payment's sum, and the rest is kept on purpose. A membership's
   * payment has no cancel: its refund is owed when the last one asked for did not go through.
   */
  owed: boolean;
  /** Cancelled a moment ago: Adminium is still asking for its refund. */
  settling: boolean;
  /** The payment that money goes back of next; null when nothing is held. */
  payment: Row | null;
  online: boolean;
  /**
   * More was paid online than is held, as the studio gave a part back by hand: Adminium's own refund at the cancel would be
   * of all that was paid online, which its limit refuses. So the desk asks for what is left itself, and nothing is waited for.
   */
  short: boolean;
  /** What was taken at the studio and still keeps money, in the order it came. */
  studio: Row[];
  /** The most that can go back of that payment. */
  max: number;
  used: SaleUsed;
  /** Whether the card or the pack it sold was found: without Offers it cannot be. */
  seen: boolean;
  refunds: SaleRefund[];
}

/** Adminium asks for a cancelled sale's refund by itself, in this time. */
const SETTLES_MS = 10 * 60_000;

/** Two figures of one currency, taken apart without a float's dust. */
const minus = (a: number, b: number): number => Math.round((a - b) * 10_000) / 10_000;
const n = (value: unknown): number => num(value) ?? 0;
const isOnline = (payment: Row): boolean => payment["method"] === "online" && text(payment["payment_ref"]) !== null;

const LOOK: Record<string, RefundLook> = { asked: "going", pending: "going", done: "done", "not-sent": "not-sent" };

function refundsOf(payments: readonly Row[], refunds: readonly Row[]): SaleRefund[] {
  const own = new Map(payments.map((p) => [String(p.id), p]));
  const out: SaleRefund[] = refunds
    .filter((r) => own.has(String(r["payment_id"])))
    .map((r) => {
      const online = isOnline(own.get(String(r["payment_id"]))!);
      return { key: `r${String(r.id)}`, payment: r["payment_id"] as Id, amount: n(r["amount"]), at: text(r["made_at"]), look: LOOK[String(r["refund_state"])] ?? (online ? "going" : "done"), byHand: !online, automatic: r["automatic"] === true || r["automatic"] === 1, reason: text(r["reason"]) };
    });
  for (const p of payments) {
    if (p["kind"] === "given_back") {
      out.push({ key: `p${String(p.id)}`, payment: null, amount: n(p["amount"]), at: text(p["paid_at"]), look: "done", byHand: true, automatic: false, reason: null });
      continue;
    }
    // Given back at the payment service itself, or taken back by the customer's bank: only the payment's total says so.
    const beside = minus(n(p["refunded"]), n(p["refund_rows"]));
    if (isOnline(p) && beside > 0) out.push({ key: `s${String(p.id)}`, payment: p.id, amount: beside, at: null, look: "done", byHand: false, automatic: false, reason: null });
  }
  return out.sort((a, b) => String(b.at ?? "").localeCompare(String(a.at ?? "")));
}

function usedOf(line: Row, sold: SaleRows): { used: SaleUsed; seen: boolean } {
  if (line["kind"] === "card") {
    const card = sold.cards?.find((c) => same(c["source_row"], line.id) && isLines(c["source_table"]));
    if (card === undefined) return { used: null, seen: false };
    // Loaded with what the line sold it for. A card that ended reads 0 without having been spent: whether it was, Offers says at the cancel.
    const total = n(line["amount"]);
    const left = n(card["balance"]);
    const spent = card["status"] === "active" ? minus(total, left) : 0;
    return { used: spent > 0 ? { kind: "card", spent, total, left } : null, seen: true };
  }
  const pack = sold.packs?.find((v) => same(v["sale_row"], line.id) && isLines(v["sale_table"]));
  if (pack === undefined) return { used: null, seen: false };
  const used = n(pack["uses_taken"]);
  return { used: used > 0 ? { kind: "pack", used, uses: n(pack["uses_total"]) } : null, seen: true };
}
/** This app's sold lines, as Adminium names them for Offers: a membership's pack is sold by its period, another app's by its own lines. */
const isLines = (table: unknown): boolean => table === "bookings:purchase_lines" || /^(.+\.)?bookings_purchase_lines$/.test(String(table ?? ""));

/** Every sale with money taken, newest first. */
export function salesOf(data: DeskData, now: number): Sale[] {
  const sold = data.sales;
  if (sold === null || sold === undefined) return [];
  const by = (column: string) => {
    const map = new Map<string, Row[]>();
    for (const p of data.payments) {
      const id = p[column];
      if (id === null || id === undefined) continue;
      const list = map.get(String(id));
      if (list === undefined) map.set(String(id), [p]);
      else list.push(p);
    }
    return map;
  };
  const ofPurchase = by("purchase_id");
  const ofPeriod = by("period_id");
  const make = (row: Row, payments: Row[], more: Pick<Sale, "kind" | "who" | "email" | "title" | "at" | "total" | "used" | "seen">, live: boolean, cancelled: number | null): Sale => {
    const taken = payments.filter((p) => p["kind"] !== "given_back");
    // `kept` is negative on a row of money given back by hand, so the sum is what is still held.
    const held = Math.max(0, payments.reduce((sum, p) => minus(sum, -n(p["kept"])), 0));
    // What was taken at the studio is noted as given back once, for the whole sale, however many payments it came in.
    const atStudio = Math.max(0, payments.reduce((sum, p) => (isOnline(p) ? sum : minus(sum, -n(p["kept"]))), 0));
    const given = refundsOf(payments, sold.refunds);
    // Somebody gave of it after the cancel: what is left of this payment is kept on purpose. Another payment is another matter.
    const settled = (p: Row): boolean =>
      cancelled !== null && given.some((r) => !r.automatic && r.look !== "not-sent" && r.at !== null && Date.parse(r.at) > cancelled && (isOnline(p) ? same(r.payment, p.id) : r.byHand));
    const holds = held <= 0 ? [] : taken.filter((p) => n(p["kept"]) > 0 && (isOnline(p) || atStudio > 0));
    const payment = [...holds].sort((a, b) => Number(settled(a)) - Number(settled(b)) || Number(isOnline(b)) - Number(isOnline(a)))[0] ?? null;
    const online = payment !== null && isOnline(payment);
    const failed = more.kind === "period" && given[0]?.look === "not-sent";
    const short = held > 0 && taken.reduce((sum, p) => (isOnline(p) ? minus(sum, -n(p["kept"])) : sum), 0) > held;
    // Once the cancel's refund is known to have failed, or can't be made at all, there is nothing left to wait for.
    const wait = online && !short && cancelled !== null && now - cancelled < SETTLES_MS && !given.some((r) => r.automatic && r.look === "not-sent");
    return {
      ...more,
      key: `${more.kind}:${String(row.id)}`,
      row,
      code: text(row["code"]) ?? "",
      held,
      refunded: payments.reduce((sum, p) => minus(sum, -n(p["returned"])), 0),
      state: String(row["state"]),
      owed: payment !== null && (failed || (!live && !wait && !settled(payment))),
      settling: !live && held > 0 && wait,
      payment,
      online,
      short,
      studio: holds.filter((p) => !isOnline(p)).sort((a, b) => n(a.id) - n(b.id)),
      max: payment === null ? 0 : online ? Math.min(held, n(payment["kept"])) : atStudio,
      refunds: given,
    };
  };
  const out: Sale[] = [];
  for (const row of sold.purchases) {
    const payments = ofPurchase.get(String(row.id));
    if (payments === undefined) continue;
    const line = sold.lines.find((l) => same(l["purchase_id"], row.id));
    const kind: SaleKind = line?.["kind"] === "pack" || (line === undefined && text(row["pack_name"]) !== null) ? "pack" : "card";
    const cancelled = Date.parse(String(row["cancelled_at"] ?? ""));
    out.push(
      make(
        row,
        payments,
        { kind, who: text(row["buyer_name"]), email: text(row["buyer_email"]), title: kind === "pack" ? (text(line?.["pack_name"]) ?? text(row["pack_name"])) : null, at: text(row["paid_at"]) ?? text(payments[0]!["paid_at"]), total: n(row["total"]), ...(line === undefined ? { used: null, seen: false } : usedOf(line, sold)) },
        row["state"] === "paid" || row["state"] === "paying",
        Number.isFinite(cancelled) ? cancelled : null,
      ),
    );
  }
  for (const row of data.members?.periods ?? []) {
    // A membership's money is Adminium's to write: what was taken at the desk is given back on the member's page.
    const payments = (ofPeriod.get(String(row.id)) ?? []).filter(isOnline);
    if (payments.length === 0) continue;
    const member = data.members!.members.find((m) => same(m.id, row["membership_id"]));
    const customer = data.customers.find((c) => same(c.id, member?.["customer_id"]));
    const email = text(row["holder_email"]) ?? text(member?.["email"]);
    out.push(make(row, payments, { kind: "period", who: text(customer?.["name"]) ?? email, email, title: text(row["plan_name"]) ?? text(member?.["plan_name"]), at: text(payments[0]!["paid_at"]), total: n(row["amount"]), used: null, seen: true }, row["state"] !== "void", null));
  }
  return out.sort((a, b) => String(b.at ?? "").localeCompare(String(a.at ?? "")) || b.key.localeCompare(a.key, undefined, { numeric: true }));
}

export const saleOf = (data: DeskData, now: number, kind: SaleKind, id: Id): Sale | undefined => salesOf(data, now).find((s) => s.row !== undefined && same(s.row.id, id) && (s.kind === "period") === (kind === "period"));

export function findSales(sales: readonly Sale[], filter: SaleFilter, query: string): Sale[] {
  const q = query.trim().toLowerCase();
  return sales.filter((s) => (filter === "all" || s.owed) && (q === "" || [s.who, s.email, s.code, s.title].some((word) => (word ?? "").toLowerCase().includes(q))));
}

/** A live card or pack goes back in full only: a part would leave it with its whole value, and the client with both. */
export const wholeOnly = (sale: Sale): boolean => sale.kind !== "period" && sale.state === "paid";

/**
 * What is left of a used pack at the price paid for it, as an example of the sum to type: the unused visits' share, rounded
 * to the smallest coin as a payment is, and never more than is held. Null when a visit of it has no price, or some of the money went back already.
 */
export function packShare(sale: Sale, digits: number): number | null {
  if (sale.used?.kind !== "pack" || sale.used.uses <= sale.used.used || sale.refunded > 0) return null;
  const coin = 10 ** digits;
  return Math.min(sale.held, Math.round(minus((sale.held * (sale.used.uses - sale.used.used) * coin) / sale.used.uses, 0)) / coin);
}

/**
 * How money of a sale goes back now:
 *
 *   cancel   all of a live sale that nothing was used of: the sale is
 *            cancelled, which takes the card or the pack with it, and Adminium
 *            sends the refund of what was paid online, or, where the studio
 *            gave a part back by hand before, the desk asks for the rest by
 *            a refund row right after the cancel;
 *   row      a sale cancelled already, or a membership's payment, whole or
 *            in part: a refund row, which Adminium sends;
 *   by-hand  taken in cash or on the studio's card reader: a refund row of the
 *            payment, which Adminium sends nowhere; the studio gives it.
 */
export type RefundWay = { cancels: boolean; sends: "cancel" | "row" | "by-hand" };
export function wayOf(sale: Sale, amount: number): RefundWay {
  const whole = minus(sale.held, amount) <= 0;
  const cancels = wholeOnly(sale) && whole;
  return { cancels, sends: !sale.online ? "by-hand" : cancels && !sale.short ? "cancel" : "row" };
}

/**
 * A sum given back by hand, over the payments it was taken in: each as far as it goes. What is more than they keep stands
 * on the first, which Adminium then refuses before anything is written.
 */
export function overPayments(payments: readonly Row[], amount: number): { payment: Row; amount: number }[] {
  const out: { payment: Row; amount: number }[] = [];
  let left = amount;
  for (const payment of payments) {
    const part = Math.min(left, n(payment["kept"]));
    if (part > 0) out.push({ payment, amount: part });
    left = minus(left, Math.max(part, 0));
  }
  if (left > 0 && out[0] !== undefined) out[0].amount = minus(out[0].amount, -left);
  return out;
}

/** Why a sale is not refunded on this screen; null when it can be. */
export function blockOf(sale: Sale): "nothing" | "settling" | "used" | "disputed" | "split" | null {
  if (sale.settling) return "settling";
  if (sale.payment === null || sale.max <= 0) return "nothing";
  if (sale.state === "disputed") return "disputed";
  if (!wholeOnly(sale)) return null;
  if (sale.used !== null) return "used";
  return sale.max < sale.held ? "split" : null;
}
