/**
 * THE BUSINESS'S BOOKS, FOR THE CONTRACTS: a studio that takes and gives back money every way there is, and Adminium's
 * demo accounting company, which every day is sent to by itself.
 *
 * What the books must hold is written down beside each step, by whoever writes the test (`means`): never read from the
 * books, and never from their own comparison. Tests only.
 */
import { randomUUID } from "node:crypto";

import { expect } from "vitest";

import { ok, until, type Engine } from "./harness.ts";
import { liveSteps, type LiveStep } from "./live.ts";
import type { Row, Stand } from "./stand.ts";

/**
 * A day in the books, in cents. Sold: `sales` (visits; `sales.700` those at 7 %), `cards`, `packs`, `memberships`. Money, by its way: `cash`,
 * `card` (the terminal), `online`, `value` (taken off a gift card). `open`: money for what is not done yet.
 */
export type Day = Record<string, number>;
export type Days = Record<string, Day>;

/** Without what comes to nothing, in one order: two of them are compared as they are. */
export const bare = (days: Days): Days =>
  Object.fromEntries(
    Object.entries(days)
      .map(([day, sums]) => [day, Object.fromEntries(Object.entries(sums).filter(([, sum]) => sum !== 0).sort())] as const)
      .filter(([, sums]) => Object.keys(sums).length > 0)
      .sort(),
  );

const addTo = (days: Days, day: string, sums: Day): Days => {
  const to = (days[day] ??= {});
  for (const [what, sum] of Object.entries(sums)) to[what] = (to[what] ?? 0) + sum;
  return days;
};
const nextDay = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** A moment on the studio's clock (Pacific daylight time). */
export const pdt = (day: string, time: string) => Date.parse(`${day}T${time}:00-07:00`);
const cents = (amount: number) => (amount / 100).toFixed(2);
/** A line is the app's own ("bookings:sales"), or one of the company's ("cards"). */
const named = (line: string) => line.replace(/^bookings:/, "");
const key = () => randomUUID().replaceAll("-", "");

export class Studio {
  want: Days = {};
  /** What the books find out by looking, on the day they do: today or, looked at last thing, tomorrow. By the visit it is about. */
  found: { row: unknown; day: string; sums: Day }[] = [];
  /**
   * Cents given back of a gift card's price while the card kept its whole value: the books owe that much less on cards
   * than is left on them, and the comparison names it until somebody puts the card right in Offers.
   */
  cardsApart = 0;
  day: string;
  private readonly stand: Stand;
  private readonly live: (steps: LiveStep[], answers?: string) => unknown[];
  constructor(stand: Stand, engine: Engine, port: number, name: string, day: string) {
    this.stand = stand;
    this.day = day;
    this.live = (steps, answers) => liveSteps(stand, engine, port, name, steps, answers);
  }

  async at(day: string, time: string): Promise<void> {
    this.day = day;
    await this.stand.server.setClock(pdt(day, time));
  }
  /** What the step before it means for the books, on the day it is. */
  means(sums: Day): void {
    addTo(this.want, this.day, sums);
  }
  /** The same for what has no day of its own: a card given back its value, a visit nobody came to, a figure put right. */
  isFound(row: unknown, sums: Day): void {
    this.found.push({ row, day: this.day, sums });
  }

  private chairs = 0;
  /** A visit booked at the desk for 16:00, with somebody of its own, so that no two are in each other's way. */
  async visit(service: string, day: string, more: Row = {}): Promise<unknown> {
    const service_id = (await this.stand.rows("services")).find((one) => one["name"] === service)!["id"];
    this.chairs += 1;
    const team_id = (await this.stand.create("team", { name: `Chair ${String(this.chairs)}`, active: true, bookable_online: true, position: 50 + this.chairs }))["id"];
    await this.stand.create("team_services", { team_id, service_id });
    const weekday = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date(pdt(day, "12:00")).getUTCDay()];
    await this.stand.create("team_hours", { team_id, weekday, opens: "09:00", closes: "19:00" });
    return (await this.stand.create("bookings", { service_id, team_id, name: "Ida Books", email: "ida.books@lumen-guests.dev", language: "en-US", starts_at: new Date(pdt(day, "16:00")).toISOString(), ...more }))["id"];
  }
  async take(link: Row, method: "cash" | "card" | "gift_card", amount: number, more: Row = {}): Promise<unknown> {
    return (await this.stand.create("payments", { ...link, kind: "taken", method, ...(method === "gift_card" ? {} : { amount: cents(amount) }), paid_at: new Date(this.stand.server.now()).toISOString(), client_key: key(), ...more }))["id"];
  }
  /** Taken online, by a payment service that is really there. */
  async online(link: Row, amount: number): Promise<unknown> {
    const payment = await this.take(link, "cash", amount);
    const [column, record] = Object.entries(link)[0]!;
    const table = { booking_id: "bookings_bookings", purchase_id: "bookings_purchases", period_id: "bookings_membership_periods" }[column]!;
    this.live([{ do: "take", payment, table, record, amount: cents(amount) }]);
    return payment;
  }
  /** Written down as given back by hand. */
  async back(link: Row, method: "cash" | "card", amount: number): Promise<void> {
    await this.stand.create("payments", { ...link, kind: "given_back", method, amount: cents(amount), paid_at: new Date(this.stand.server.now()).toISOString(), client_key: key() });
  }
  service(step: LiveStep, answers?: string): unknown {
    return this.live([step], answers)[0];
  }
  async is(visit: unknown, ...states: string[]): Promise<void> {
    for (const state of states) await this.stand.patch("bookings", visit, { state });
  }

  /** Cancelled by the customer; `late`: inside the window, so what was paid is kept. */
  async cancelled(visit: unknown, late = false): Promise<void> {
    await this.stand.patch("bookings", visit, { state: "cancelled", cancelled_by: "customer", ...(late ? { late_cancel: true } : {}) });
  }

  private buyer: unknown = null;
  /** A gift card or a pack sold at the desk, and paid. */
  async sale(what: { card: number } | { pack: string }, method: "cash" | "card" | "online", amount: number): Promise<{ sale: unknown; payment: unknown }> {
    this.buyer ??= (await this.stand.create("customers", { name: "Ida Books", email: "ida.buys@lumen-guests.dev", language: "en-US" }))["id"];
    const sale = (await this.stand.create("purchases", { customer_id: this.buyer, buyer_name: "Ida Books", buyer_email: "ida.buys@lumen-guests.dev", language: "en-US" }))["id"];
    const of =
      "card" in what
        ? { kind: "card", gift_amount_id: (await this.stand.rows("gift_amounts")).find((one) => Number(one["amount"]) * 100 === what.card)!["id"], to_name: "Ola Gift", to_email: "ola.books@lumen-guests.dev" }
        : { kind: "pack", pack_id: (await this.stand.rows("pack_products")).find((one) => one["name"] === what.pack)!["id"] };
    await this.stand.create("purchase_lines", { purchase_id: sale, ...of });
    const payment = method === "online" ? await this.online({ purchase_id: sale }, amount) : await this.take({ purchase_id: sale }, method, amount);
    // A sale written down in Adminium is called paid by whoever takes the money, where its payment did not say so.
    if ((await this.stand.row("purchases", sale))["state"] !== "paid") await this.stand.patch("purchases", sale, { state: "paid" });
    return { sale, payment };
  }
  async codeOf(sale: unknown): Promise<string> {
    const line = (await this.stand.rows("purchase_lines")).find((one) => String(one["purchase_id"]) === String(sale))!;
    return until(async () => {
      const card = (await this.stand.rows("offers_gift_cards")).find((one) => String(one["source_row"]) === String(line["id"]) && /purchase_lines$/.test(String(one["source_table"])));
      return card?.["status"] === "active" ? String(card["code"]) : undefined;
    }, "the gift card's code", 60_000);
  }

  /** A member's payment, as Adminium writes it when it is due and paid. */
  async period(membership: unknown, kind: "period" | "fee", method: "cash" | "online", amount: number): Promise<{ period: unknown; payment: unknown }> {
    const period = this.service({ do: "period", membership, kind, code: `MP-${key().slice(0, 6)}`, amount: cents(amount), starts_on: this.day, ends_on: this.day });
    const payment = method === "online" ? await this.online({ period_id: period }, amount) : await this.take({ period_id: period }, method, amount);
    this.service({ do: "period", membership, paid: period });
    return { period, payment };
  }
  async member(): Promise<unknown> {
    const customer = (await this.stand.create("customers", { name: "Mia Member", email: `mia.${key().slice(0, 8)}@lumen-guests.dev`, language: "en-US" }))["id"];
    return this.service({ do: "member", customer, plan: (await this.stand.create("membership_plans", { name: "Club", price: "150.00" }))["id"] });
  }
}

interface Entry { id: string; day: string }
interface Sides { lines: { line: string; net: number; tax: number }[]; money: { line: string; amount: number }[] }
export interface Proof { equal: boolean; undated: { count: number }; apps: { whole: Record<string, { count: number }>; differ: unknown[]; open: unknown[]; waiting: { rowKey: string; why: string }[] }[] }

/** Connects the books from `startDay`: every line matched, every question answered, every day sent by itself. */
export async function connectBooks(stand: Stand, startDay: string, choices: { entered: "yes" | "no"; corrections: boolean }) {
  const install = ok(await stand.staff.get<{ apps: { id?: string; installId?: string; key: string }[] }>("/api/v1/apps")).apps.find((one) => one.key === "bookings")!;
  const { accountId } = ok(await stand.staff.post<{ accountId: string }>("/api/v1/books/demo", { install: install.installId ?? install.id, company: "acme", name: "Acme Ltd" }));
  const { id } = ok(await stand.staff.post<{ id: string }>("/api/v1/books/company", { accountId, company: "acme", name: "Acme Ltd", startDay }));
  const books = `/api/v1/books/company/${id}`;
  const { taxCodes } = ok(await stand.staff.get<{ taxCodes: { id: string; rateBp: number | null }[] }>(`${books}/lists`));
  /** Visits that say no rate at 20 %, packs and memberships at another rate the company has, so that no line can hide in another. */
  const rates = [...new Set(taxCodes.map((one) => one.rateBp).filter((rate): rate is number => rate !== null && rate > 0))].sort((a, b) => b - a);
  const rateOf = (line: string) => (/\.\d+$/.test(line) ? Number(line.slice(line.lastIndexOf(".") + 1)) : named(line) === "sales" ? rates[0]! : (rates[1] ?? rates[0]!));
  const lines = async () => ok(await stand.staff.get<{ lines: { line: string; group: string; taxed: boolean; rateBp: number | null }[] }>(`${books}/lines`)).lines;
  const match = async () =>
    void ok(await stand.staff.put(`${books}/lines`, { lines: (await lines()).map((one) => ({ line: one.line, account: one.group === "money" || one.group === "debts" ? "acc-cash" : "acc-sales", taxCode: one.taxed ? taxCodes.find((code) => code.rateBp === (one.rateBp ?? rateOf(one.line)))!.id : null })) }));
  await match();
  const { company } = ok(await stand.staff.get<{ company: { questions: { question: string; about: string | null; needed: { answer: string | null } | string | null }[]; rules: { rule: string }[] } }>("/api/v1/books"));
  // Each sale says its own rate, or that it has none: nobody is asked whether all have one, which would stop the days at a new rate.
  expect(company.questions.map((one) => one.question).filter((one) => one.startsWith("one-rate:bookings"))).toEqual([]);
  for (const one of company.questions) {
    const needed = typeof one.needed === "string" ? one.needed : one.needed?.answer;
    const answer = one.question.startsWith("unentered:") ? choices.entered : needed;
    if (answer !== null && answer !== undefined) ok(await stand.staff.put(`${books}/answers/${encodeURIComponent(one.question)}`, { answer, about: one.about }));
  }
  const gear = async (rule: string, on: boolean) => ok(await stand.staff.put(`${books}/switches/${encodeURIComponent(rule)}`, on ? { gear: "self", sinceDay: startDay } : { gear: "off" }));
  for (const one of company.rules) if (one.rule.startsWith("days:") || (one.rule === "corrections" && choices.corrections)) await gear(one.rule, true);

  const since = (days: Days): Days => Object.fromEntries(Object.entries(days).filter(([day]) => day >= startDay));
  const sidesOn = async (): Promise<{ day: string; sides: Sides }[]> => {
    const out = [];
    for (const one of ok(await stand.staff.get<{ entries: Entry[] }>(`${books}/entries?list=sent&limit=100`)).entries) out.push({ day: one.day, sides: ok(await stand.staff.get<{ sides: Sides }>(`/api/v1/books/entries/${one.id}`)).sides });
    return out;
  };
  const booked = async (): Promise<Days> => {
    const days: Days = {};
    for (const { day, sides } of await sidesOn()) {
      const to = (days[day] ??= {});
      const add = (what: string, sum: number) => void (to[what] = (to[what] ?? 0) + sum);
      for (const line of sides.lines) add(line.line.startsWith("open") ? "open" : named(line.line), line.net + line.tax);
      for (const line of sides.money) add(line.line === "cards" ? "value" : line.line.replace(/^online.*/, "online"), line.amount);
    }
    return bare(days);
  };
  /** The tax of each line sold, as it is booked, beside the sum it is inside of. */
  const taxes = async () => (await sidesOn()).flatMap(({ sides }) => sides.lines.filter((line) => !line.line.startsWith("open")).map((line) => ({ line: named(line.line), gross: line.net + line.tax, tax: line.tax, rate: line.line === "cards" ? 0 : rateOf(line.line) })));
  const proof = async (to: string) => ok(await stand.staff.get<Proof>(`${books}/proof?from=${startDay}&to=${to}`));
  const said = async (to: string) => {
    const out: Record<string, unknown> = { booked: await booked(), lines: await lines(), proof: await proof(to).catch((error: unknown) => String(error)) };
    for (const list of ["needs-you", "waiting"]) out[list] = (await stand.staff.get(`${books}/entries?list=${list}&limit=100`)).body;
    return JSON.stringify(out).slice(0, 9000);
  };
  /**
   * Up to the end of day `to` the books hold exactly what the studio's steps mean, and their own comparison agrees. What
   * was found by looking stands on one day from its own to that one, or is on its way with the next, where the comparison
   * must name it: which day it is hangs on when the books looked, and is no promise. `named`: what the comparison has to
   * name as not the same, by its number and why; with corrections on there is none. What is apart on the gift cards
   * (`cardsApart`) it names by its sum.
   */
  const differing = (proved: Proof) =>
    proved.apps
      .flatMap((one) => one.differ as { label?: string; why?: string; figures?: { cards?: number[] } }[])
      .map((one) => `${String(one.label)} ${String(one.why)}${one.why === "cards-differ" ? ` ${String(one.figures?.cards?.[0])}` : ""}`)
      .sort();
  const agree = async (studio: Studio, to: string, what: string, named: readonly string[] = []) => {
    const differ = [...named, ...(studio.cardsApart === 0 ? [] : [`Offers & gift cards cards-differ ${String(studio.cardsApart)}`])].sort();
    type Way = { later: Studio["found"]; days: Days };
    const upTo = (from: string): string[] => (from > to ? [] : [from, ...upTo(nextDay(from))]);
    const ways = studio.found
      .reduce<Way[]>(
        (all, one) =>
          all.flatMap(({ later, days }) => [
            { later: [...later, one], days },
            ...(Object.keys(one.sums).length === 0 ? [to] : upTo(one.day)).map((day) => ({ later, days: addTo(structuredClone(days), day, one.sums) })),
          ]),
        [{ later: [], days: studio.want }],
      )
      .map((way) => ({ ...way, text: JSON.stringify(since(bare(way.days))) }));
    const textOf = (days: Days) => JSON.stringify(days);
    const held = await until(async () => {
      await match();
      const now = await booked();
      const way = ways.find((one) => one.text === textOf(now));
      if (way === undefined) return undefined;
      const proved = await proof(to);
      if (JSON.stringify(differing(proved)) !== JSON.stringify(differ)) return undefined;
      const waiting = proved.apps.flatMap((one) => one.waiting.map((row) => `${row.rowKey} ${row.why}`)).sort();
      // Ways that come to the same sums are told apart by what the comparison still waits for.
      const same = ways.filter((one) => one.text === way.text).find((one) => JSON.stringify(one.later.map(({ row }) => `${String(row)} next-day`).sort()) === JSON.stringify(waiting));
      return same === undefined ? undefined : { way: same, proved };
    }, what, 150_000).catch(async () => {
      console.info(`[${what}] ${await said(to)}`);
      return null;
    });
    if (held === null) {
      expect(await booked(), what).toEqual(JSON.parse(ways.at(-1)!.text));
      throw new Error(`${what}: the comparison waits for something else`);
    }
    studio.want = held.way.days;
    studio.found = held.way.later;
    expect([what, held.proved.undated.count, held.proved.apps.reduce((sum, one) => sum + one.whole["differ"]!.count, 0), held.proved.equal], JSON.stringify(held.proved).slice(0, 3000)).toEqual([what, 0, differ.length, held.way.later.length === 0 && differ.length === 0]);
    return held.proved;
  };
  /**
   * Every change found by looking is in the books at last, once, and the sums by hand come out.
   *
   * Two days are enough, and no more are given: the books look at a change on the day it was made or, made after that
   * day's look, on the next; and it goes with the entry of the day they looked, once that is over. On the way `agree`
   * holds each day to the sums by hand and wants every change not booked yet named by its row, none besides. The day
   * after, nothing but that day's own sale may come: a change that is booked again each day fails there.
   *
   * Each of these days sells a gift card. Its entry is written by a look on the morning after, so a day that is held to
   * its sums has been looked at; without it the test could be over before the books looked at all.
   */
  const settled = async (studio: Studio, what: string) => {
    const total = (days: Days) => bare({ all: Object.values(days).reduce<Day>((sum, day) => addTo({ all: sum }, "all", day)["all"]!, {}) });
    const byHand: Days = structuredClone(since(studio.want));
    for (const one of studio.found) addTo(byHand, one.day, one.sums);
    const nextMorning = async () => {
      const over = studio.day;
      await studio.sale({ card: 5000 }, "cash", 5000);
      studio.means({ cards: 5000, cash: 5000 });
      addTo(byHand, over, { cards: 5000, cash: 5000 });
      await studio.at(nextDay(over), "09:00");
      await agree(studio, over, `${what}, ${over}`);
      const equal = studio.found.length === 0;
      expect(total(await booked()), `${what}, ${over}: the sums by hand`).toEqual(total(equal ? byHand : studio.want));
      return equal;
    };
    for (let day = 1; day <= 2 && studio.found.length > 0; day += 1) await nextMorning();
    expect(studio.found, `${what}: still not in the books after two days`).toEqual([]);
    expect(await nextMorning(), `${what}: nothing comes a second time`).toBe(true);
  };
  return { agree, settled, booked, taxes, proof, said, gear, match };
}
