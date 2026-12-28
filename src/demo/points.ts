/**
 * The demo's stand-in for the points Offers & gift cards keeps: a small
 * program (a point for each dollar, three rewards, two levels), Ava as a
 * member of it with points from her visits before, and every visit marked done
 * in the demo bringing its own. The rules are the add-on's: a swap takes the
 * oldest points first, a reward undone gives them back, and whoever leaves
 * starts from nothing. DEMO BUILD ONLY.
 */
import { brings, POINTS_APP, rewardsOf, type ClientPoints, type MyPoints, type PointsAct, type PointsEntry, type PointsProgram } from "../points.ts";
import { addDays } from "../desk/time.ts";
import type { Id, Row } from "../desk/wire.ts";

export const DEMO_MEMBER = "ava.reyes@example.com";

const DEMO_TERMS = `You collect a point for each dollar your visit comes to, once it is done. Visits paid from a pack or a membership bring none. Points can be swapped for the rewards shown under Your visits.

Points end 36 months after the month you earned them. We e-mail you 30 days before. A refund takes its points back.

We keep your name and your e-mail for this and nothing else. You can leave at any time under Your visits: your details are deleted from the program and your points end.`;

interface DemoMember {
  joined: number;
  ever: number;
  months: { id: number; endsOn: string; points: number }[];
  entries: PointsEntry[];
  held: { id: number; name: string; points: number; value: number; until: string; from: { month: number; points: number }[]; visitId: Id | null }[];
}

const levels = [
  { id: "1", name: "Regular", from: 0 },
  { id: "2", name: "Gold", from: 500 },
];
const rewards = rewardsOf([
  { id: 1, name: "$10 off", points: 250, worth: "amount", value: "10.00", min_spend: "0", not_alone: false, valid_days: 30, app: null },
  { id: 2, name: "$25 off", points: 500, worth: "amount", value: "25.00", min_spend: "0", not_alone: false, valid_days: 30, app: null },
  { id: 3, name: "Candle from the shop", points: 180, worth: "thing", value: null, min_spend: "0", not_alone: false, valid_days: 30, app: "pos" },
] as unknown as Row[]);

/** What the demo refuses, as Adminium words it (`guest.ts` makes the page's error of it). */
export class PointsRefused extends Error {}
const refused = () => new PointsRefused("Not enough points for that.");

export class DemoPoints {
  readonly program: PointsProgram = { rules: { by: "money", each: 1, from: 0, months: 36, warnDays: 30, terms: DEMO_TERMS }, levels, rewards };
  private readonly members = new Map<string, DemoMember>();
  /** The visits that brought points already: each once, and taken back when one is not done after all. */
  private readonly counted = new Map<Id, { email: string; month: number; points: number }>();
  private next = 100;
  private readonly now: () => number;
  private readonly today: () => string;
  private readonly visits: () => Row[];

  constructor(now: () => number, today: () => string, visits: () => Row[]) {
    this.now = now;
    this.today = today;
    this.visits = visits;
    for (const visit of visits()) if (visit["state"] === "done") this.counted.set(visit.id, { email: "", month: 0, points: 0 });
    const ago = (days: number) => new Date(now() - days * 86_400_000).toISOString();
    this.members.set(DEMO_MEMBER, {
      joined: now() - 200 * 86_400_000,
      ever: 256,
      months: [
        { id: 1, endsOn: "2029-03-31", points: 120 },
        { id: 2, endsOn: "2029-08-31", points: 78 },
        { id: 3, endsOn: "2029-09-30", points: 58 },
      ],
      entries: [
        { id: "3", at: ago(7), kind: "earn", points: 58, label: "LMN-1738", app: POINTS_APP },
        { id: "2", at: ago(21), kind: "earn", points: 78, label: "LMN-1475", app: POINTS_APP },
        { id: "1", at: ago(190), kind: "earn", points: 120, label: null, app: "pos" },
      ],
      held: [],
    });
    // A client of the desk who collects at the till of the same business, too.
    this.members.set("hana.costa@example.com", { joined: now() - 90 * 86_400_000, ever: 142, months: [{ id: 4, endsOn: "2029-06-30", points: 142 }], entries: [{ id: "4", at: ago(30), kind: "earn", points: 142, label: null, app: "pos" }], held: [] });
  }

  private id(): number {
    this.next += 1;
    return this.next;
  }
  private endOf(): string {
    const [year, month] = this.today().split("-").map(Number) as [number, number];
    return addDays(`${String(year + 3)}-${String((month % 12) + 1).padStart(2, "0")}-01`, month === 12 ? 365 - 1 : -1);
  }
  private balance(member: DemoMember): number {
    return member.months.reduce((sum, month) => sum + month.points, 0);
  }

  /** What the visits have done since anybody looked: done, or not done after all. */
  private settle(): void {
    for (const visit of this.visits()) {
      const had = this.counted.get(visit.id);
      const email = String(visit["email"] ?? "").toLowerCase();
      const member = this.members.get(email);
      if (visit["state"] === "done" && had === undefined) {
        const points = member === undefined || Number(visit["price"] ?? 0) - Number(visit["discount"] ?? 0) <= 0 ? 0 : brings(this.program.rules, Math.max(0, Number(visit["price"] ?? 0) - Number(visit["discount"] ?? 0) - Number(visit["refunded"] ?? 0)));
        const month = this.id();
        this.counted.set(visit.id, { email, month, points });
        if (member === undefined || points === 0) continue;
        member.months.push({ id: month, endsOn: this.endOf(), points });
        member.ever += points;
        member.entries.unshift({ id: String(this.id()), at: new Date(this.now()).toISOString(), kind: "earn", points, label: String(visit["code"]), app: POINTS_APP });
      } else if (visit["state"] !== "done" && had !== undefined) {
        this.counted.delete(visit.id);
        const of = this.members.get(had.email);
        if (of === undefined || had.points === 0) continue;
        of.months = of.months.filter((month) => month.id !== had.month);
        of.ever -= had.points;
        of.entries.unshift({ id: String(this.id()), at: new Date(this.now()).toISOString(), kind: "return", points: -had.points, label: String(visit["code"]), app: POINTS_APP });
      }
    }
  }

  mine(email: string): MyPoints {
    this.settle();
    const member = this.members.get(email.toLowerCase());
    if (member === undefined) return { member: null, months: [], entries: [], held: [] };
    const cancelled = new Set(this.visits().filter((visit) => visit["state"] === "cancelled" || visit["state"] === "lapsed").map((visit) => visit.id));
    return {
      member: { balance: this.balance(member), ever: member.ever, level: [...levels].reverse().find((level) => member.ever >= level.from)?.name ?? null },
      months: member.months.filter((month) => month.points > 0).map((month) => ({ id: String(month.id), endsOn: month.endsOn, points: month.points })),
      // As an Offers that tells a customer the reason of a change by hand says it; none was made here.
      entries: member.entries.map((entry) => ({ said: null, ...entry })),
      held: member.held.filter((one) => one.visitId === null || cancelled.has(one.visitId)).map((one) => ({ id: String(one.id), name: one.name, points: one.points, minSpend: 0, since: null, until: one.until, here: true })),
    };
  }

  client(email: string): ClientPoints | null {
    const { member } = this.mine(email);
    return member === null ? null : { name: null, balance: member.balance, level: member.level };
  }

  act(email: string, act: PointsAct): void {
    this.settle();
    const address = email.toLowerCase();
    const member = this.members.get(address);
    const at = new Date(this.now()).toISOString();
    if (act.kind === "join") {
      if (member === undefined) this.members.set(address, { joined: this.now(), ever: 0, months: [], entries: [], held: [] });
      return;
    }
    if (member === undefined) throw refused();
    if (act.kind === "leave") {
      this.members.delete(address);
      return;
    }
    if (act.kind === "swap") {
      const reward = rewards.find((one) => one.id === act.reward);
      if (reward === undefined || this.balance(member) < reward.points) throw refused();
      let left = reward.points;
      const from: { month: number; points: number }[] = [];
      for (const month of member.months) {
        const take = Math.min(left, month.points);
        if (take === 0) continue;
        month.points -= take;
        left -= take;
        from.push({ month: month.id, points: take });
      }
      member.held.push({ id: this.id(), name: reward.name, points: reward.points, value: reward.value ?? 0, until: addDays(this.today(), reward.days), from, visitId: null });
      member.entries.unshift({ id: String(this.id()), at, kind: "swap", points: -reward.points, label: reward.name, app: POINTS_APP });
      return;
    }
    const held = member.held.find((one) => String(one.id) === act.voucher && one.visitId === null);
    if (held === undefined) throw refused();
    member.held = member.held.filter((one) => one !== held);
    for (const part of held.from) {
      const month = member.months.find((one) => one.id === part.month);
      if (month !== undefined) month.points += part.points;
    }
    member.entries.unshift({ id: String(this.id()), at, kind: "undo", points: held.points, label: held.name, app: POINTS_APP });
  }

  /** The reward typed on a booking as `held:<id>`, for its own holder alone. */
  reward(email: string | null, typed: string): { name: string; amount: number } | null {
    if (email === null) return null;
    const id = /^held:(\d+)$/.exec(typed)?.[1];
    const open = this.mine(email).held.some((one) => one.id === id);
    const held = this.members.get(email.toLowerCase())?.held.find((one) => String(one.id) === id);
    return held === undefined || !open ? null : { name: held.name, amount: held.value };
  }
  use(email: string, typed: string, visitId: Id): void {
    const held = this.members.get(email.toLowerCase())?.held.find((one) => `held:${String(one.id)}` === typed);
    if (held !== undefined) held.visitId = visitId;
  }
}
