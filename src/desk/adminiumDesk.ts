/**
 * The desk's door into a real Adminium: the data API as the person signed in
 * to it, the app served at `/apps/bookings/staff/`, riding that person's
 * session. Their roles and row limits hold every read and write.
 *
 * A move is a change of the state column, judged by the table's states: the
 * state the screen saw goes with it (`from`), so a booking that moved on since
 * is refused rather than moved twice.
 *
 * Each engine spells a moment and a yes/no its own way; every row is read back
 * here as the screens expect it, an ISO instant and a boolean.
 */
import { SessionPortError, type SessionTransport } from "./transport/sessionSource.ts";
import type { StaffConfig } from "./transport/staffConnection.ts";
import { addDays, dayIn, momentOf } from "./time.ts";
import type {
  Action,
  BusyBlock,
  CalendarAccount,
  CalendarSyncState,
  Clash,
  LegalNeed,
  DayCount,
  MemberActionInput,
  MemberPanel,
  MemberRows,
  MemberSettings,
  UpgradePreview,
  DeskData,
  DeskDoor,
  DeskFacts,
  EmbedFacts,
  NewBooking,
  OfferLine,
  PanelPayment,
  PaymentPanel,
  Person,
  PersonCalendar,
  ReviewHold,
  ReviewRows,
  SaleRefundInput,
  SaleRows,
  Slot,
  StaffPayments,
  Table,
} from "./door.ts";
import { carriedRules, isReward, levelsOf, nextOf, pointsAddress, rulesOf, standsFor, takesRate, toCarry, type ClientPoints } from "../points.ts";
import { overPayments } from "./sales.ts";
import { ApiError, same, text, type Id, type Row } from "./wire.ts";

export const APP_KEY = "bookings";
const PAGE = 200;
/**
 * A person has 300 requests a minute, and the rows are read again after every write. What changes all day (bookings, the
 * waiting list, money, mail) is read each time; what rarely does is kept briefly, and dropped at once when this desk writes it.
 */
const KEPT_MS = 120_000;
const RARELY_CHANGES: ReadonlySet<string> = new Set(["settings", "opening_hours", "closures", "categories", "services", "team", "team_services", "team_hours", "time_off", "membership_plans", "plan_services"]);

/** The moments each table holds: SQLite hands them back without a zone. */
export const MOMENTS: Readonly<Partial<Record<string, readonly string[]>>> = {
  time_off: ["starts_at", "ends_at"],
  customers: ["forgotten_at", "left_at", "created_at"],
  waitlist: ["created_at"],
  bookings: ["made_at", "starts_at", "free_until", "link_until", "pay_until", "offer_until", "arrived_at", "done_at", "cancelled_at", "link_expires", "reviewed_at", "google_pressed_at", "early_start_at"],
  payments: ["paid_at"],
  purchases: ["made_at", "paid_at", "cancelled_at"],
  purchase_refunds: ["made_at", "refund_done_at"],
  messages: ["due_at", "created_at", "sent_at"],
  withdrawals: ["received_at", "checked_at"],
  reviews: ["submitted_at", "replied_at"],
  memberships: ["renews_at", "trial_ends_at", "pauses_at", "price_moves_at", "terms_accepted_at", "joined_at"],
  membership_periods: ["made_at"],
};

/** The yes/no columns each table holds: SQLite and MySQL hand back 0 or 1. */
export const YES_NO: Readonly<Partial<Record<string, readonly string[]>>> = {
  settings: ["online_booking", "reviews_on", "reviews_public", "reviews_publish_note"],
  opening_hours: ["open"],
  closures: ["active"],
  services: ["bookable_online", "active", "leisure", "members_only"],
  team: ["active", "bookable_online"],
  customers: ["review_requests"],
  bookings: ["picked_by_anyone", "customer_proved", "ask_online", "deposit_link", "pay_started", "late_cancel", "link_stopped", "google_pressed", "leisure", "early_start", "told_reviews"],
  withdrawals: ["checked"],
  membership_plans: ["active"],
  memberships: ["early_start"],
};

const yesNo = (value: unknown): unknown => (value === null || value === undefined || typeof value === "boolean" ? value : value === 1 || value === "1" || value === "true");

function asApiError(error: unknown): unknown {
  if (error instanceof SessionPortError) {
    const details = error.details !== null && typeof error.details === "object" && !Array.isArray(error.details) ? (error.details as Record<string, unknown>) : {};
    return new ApiError(error.status, error.code, error.message, details);
  }
  return error;
}

const q = (value: unknown) => encodeURIComponent(JSON.stringify(value));
const str = (value: unknown): string => (value === null || value === undefined ? "0" : String(value));

/** A read the server may not have, or this person may not make: the part it feeds stays empty. */
const absent = (error: unknown): boolean => error instanceof SessionPortError && (error.status === 403 || error.status === 404 || error.status === 412);

export interface DeskDoorOptions {
  /** The server's clock less the device's, as the config said it. */
  skew?: number;
}

export class AdminiumDesk implements DeskDoor {
  private readonly t: SessionTransport;
  private readonly cfg: StaffConfig;
  private readonly skew: number;
  private readonly kept = new Map<string, { at: number; value: unknown }>();
  /** Bumped by every write: a read that began before it may not be kept. */
  private readonly written = new Map<string, number>();
  private actions: Promise<readonly string[]> | null = null;

  constructor(transport: SessionTransport, config: StaffConfig, options: DeskDoorOptions = {}) {
    this.t = transport;
    this.cfg = config;
    this.skew = options.skew ?? 0;
  }

  // ── the wire ──────────────────────────────────────────────────────────────

  private get serverZone(): string {
    return this.cfg.serverTimezone ?? "UTC";
  }
  private real(table: Table): string {
    return this.cfg.tables[table] ?? `bookings_${table}`;
  }
  private realAddOn(addOn: string, table: string): string {
    return this.cfg.addOns[addOn]?.tables?.[table] ?? this.cfg.tables[`${addOn}:${table}`] ?? `${addOn.replace(/-/g, "_")}_${table}`;
  }
  private readsAddOn(addOn: string, table: string): boolean {
    if (!Object.keys(this.cfg.addOns).includes(addOn)) return false;
    return this.cfg.access === null || (this.cfg.access.tables[this.realAddOn(addOn, table)]?.includes("read") ?? this.cfg.access.tables[`${addOn}:${table}`]?.includes("read") ?? false);
  }
  private async conn(): Promise<string> {
    return this.cfg.connectionId ?? (await this.t.connection());
  }
  private async path(real: string, rest = ""): Promise<string> {
    return `/api/v1/data/${encodeURIComponent(await this.conn())}/${encodeURIComponent(real)}${rest}`;
  }
  private row(table: string, row: Row): Row {
    const out: Row = { ...row };
    for (const column of MOMENTS[table] ?? []) if (column in out) out[column] = momentOf(out[column], this.serverZone);
    for (const column of YES_NO[table] ?? []) if (column in out) out[column] = yesNo(out[column]);
    return out;
  }
  private async run<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      throw asApiError(error);
    }
  }
  private async listReal(short: string, real: string, query: { where?: unknown; order?: string } = {}): Promise<Row[]> {
    const rows: Row[] = [];
    const extra = `${query.where === undefined ? "" : `&where=${q(query.where)}`}${query.order === undefined ? "" : `&order=${encodeURIComponent(query.order)}`}`;
    for (let offset = 0; offset < 50 * PAGE; offset += PAGE) {
      const got = await this.t.get<{ data: Row[] }>(await this.path(real, `?limit=${String(PAGE)}&offset=${String(offset)}${extra}`));
      rows.push(...got.data.map((r) => this.row(short, r)));
      if (got.data.length < PAGE) break;
    }
    return rows;
  }
  private async list(table: Table, order?: string): Promise<Row[]> {
    if (!this.who().can(table, "read")) return [];
    const read = () => this.listReal(table, this.real(table), order === undefined ? {} : { order });
    return RARELY_CHANGES.has(table) ? this.keep(table, read) : read();
  }
  /** A read that rarely changes, kept for a moment. */
  private async keep<T>(name: string, read: () => Promise<T>): Promise<T> {
    const held = this.kept.get(name);
    if (held !== undefined && Date.now() - held.at < KEPT_MS) return held.value as T;
    const before = this.written.get(name) ?? 0;
    const value = await read();
    if ((this.written.get(name) ?? 0) === before) this.kept.set(name, { at: Date.now(), value });
    return value;
  }
  /** What this desk just wrote is read afresh, and a read still on its way cannot put the old answer back. */
  private forget(name: string): void {
    this.kept.delete(name);
    this.written.set(name, (this.written.get(name) ?? 0) + 1);
  }
  private async writing<T>(name: string, work: () => Promise<T>): Promise<T> {
    this.forget(name);
    try {
      return await work();
    } finally {
      this.forget(name);
    }
  }
  private async listAddOn(addOn: string, table: string, query: { where?: unknown; order?: string } = {}): Promise<Row[] | null> {
    if (!this.readsAddOn(addOn, table)) return null;
    try {
      return await this.listReal(table, this.realAddOn(addOn, table), query);
    } catch (error) {
      if (absent(error)) return null;
      throw error;
    }
  }
  /** `clientKey` is the engine's retry key: the same press sent twice answers with the first row (cT18). */
  private async create(table: Table, values: Record<string, unknown>, clientKey?: string): Promise<Row> {
    const body = clientKey === undefined ? { values } : { values, clientKey };
    return this.writing(table, async () => this.row(table, (await this.t.mutate<{ data: Row }>(await this.path(this.real(table)), "POST", body)).data));
  }
  private async change(table: Table, id: Id, values: Record<string, unknown>, from?: string): Promise<Row> {
    const body = from === undefined ? { values } : { values, from };
    return this.writing(table, async () => this.row(table, (await this.t.mutate<{ data: Row }>(await this.path(this.real(table), `/${encodeURIComponent(String(id))}`), "PATCH", body)).data));
  }
  private async remove(table: Table, id: Id): Promise<void> {
    await this.writing(table, async () => this.t.mutate(await this.path(this.real(table), `/${encodeURIComponent(String(id))}`), "DELETE"));
  }
  /** A person's row, as the calendar routes name it. */
  private async teamRef(team: Id): Promise<{ connection: string; table: string; row: string }> {
    return { connection: await this.conn(), table: await this.t.tableId(this.real("team")), row: String(team) };
  }
  /** The feed is the booking table's, for one person's row. */
  private async feedRef(team: Id): Promise<{ connection: string; table: string; row: string }> {
    return { connection: await this.conn(), table: await this.t.tableId(this.real("bookings")), row: String(team) };
  }
  private async feedQuery(team: Id): Promise<string> {
    const ref = await this.feedRef(team);
    return `connection=${encodeURIComponent(ref.connection)}&table=${encodeURIComponent(ref.table)}&row=${encodeURIComponent(ref.row)}`;
  }
  private async teamQuery(team: Id): Promise<string> {
    const ref = await this.teamRef(team);
    return `connection=${encodeURIComponent(ref.connection)}&table=${encodeURIComponent(ref.table)}&row=${encodeURIComponent(ref.row)}`;
  }

  // ── who, and the desk ─────────────────────────────────────────────────────

  who(): Person {
    const prefix = `${APP_KEY}-`;
    const roles = (this.cfg.access?.roles ?? []).map((r) => r.slug).filter((slug) => slug.startsWith(prefix)).map((slug) => slug.slice(prefix.length));
    const access = this.cfg.access;
    return {
      id: this.cfg.user?.id ?? null,
      name: this.cfg.user?.name ?? "",
      roles,
      can: (table: Table, action: Action) => access === null || (access.tables[table]?.includes(action) ?? access.tables[this.real(table)]?.includes(action) ?? false),
    };
  }

  facts(): DeskFacts {
    return {
      zone: this.cfg.timezone ?? this.cfg.serverTimezone ?? "UTC",
      currency: this.cfg.currency ?? "USD",
      addOns: Object.keys(this.cfg.addOns),
      connectionId: this.cfg.connectionId,
    };
  }

  now(): number {
    return Date.now() + this.skew;
  }

  moderates(): boolean {
    if (!Object.keys(this.cfg.addOns).includes("forms")) return false;
    const access = this.cfg.access;
    return access === null || (access.tables[this.realAddOn("forms", "reviews")]?.includes("update") ?? access.tables["forms:reviews"]?.includes("update") ?? false);
  }

  /** What this person may open in Adminium's console, so a link they could not follow is not drawn (ACC-12). */
  systemActions(): Promise<readonly string[]> {
    this.actions ??= this.t
      .get<{ data?: { systemActions?: string[] } }>("/api/v1/bootstrap")
      .then((reply) => reply.data?.systemActions ?? [])
      .catch(() => []);
    return this.actions;
  }

  payments(): StaffPayments | null {
    return this.cfg.payments ?? null;
  }

  async signOut(): Promise<void> {
    await this.run(async () => {
      await this.t.port.config();
      await this.t.mutate("/api/v1/auth/logout", "POST", {});
    });
  }

  load(): Promise<DeskData> {
    return this.run(async () => {
      // The session's write token comes with the first read.
      await this.t.port.config();
      const [settings, openingHours, closures, categories, services, team, teamServices, teamHours, timeOff, customers, waitlist, bookings, payments, messages, withdrawals] = await Promise.all([
        this.list("settings"),
        this.list("opening_hours"),
        this.list("closures", "from_date.asc"),
        this.list("categories", "position.asc,id.asc"),
        this.list("services", "position.asc,id.asc"),
        this.list("team", "position.asc,id.asc"),
        this.list("team_services"),
        this.list("team_hours"),
        this.list("time_off", "starts_at.asc"),
        this.list("customers", "id.asc"),
        this.list("waitlist", "day.asc,id.asc"),
        this.list("bookings", "starts_at.asc,id.asc"),
        this.list("payments", "id.asc"),
        this.list("messages", "id.asc"),
        // An install from before it has no such table, and its permission is never held: nothing to read.
        this.list("withdrawals", "received_at.desc,id.desc").catch((error: unknown) => {
          if (absent(error)) return [];
          throw error;
        }),
      ]);
      const [reviews, held, calendars, clashes, capReached, legalNeeds, pointsOn] = await Promise.all([
        this.keep("reviews", () => this.reviews()),
        this.keep("offers", () => this.offers(customers)),
        this.keep("calendars", () => this.calendars(team)),
        this.clashes(),
        this.capReached(),
        this.legalNeeds(),
        this.pointsOn(),
      ]);
      const [members, sales] = await Promise.all([this.members(held.vouchers), this.sales()]);
      const offers = held.lines;
      return { settings: settings[0] ?? null, openingHours, closures, categories, services, team, teamServices, teamHours, timeOff, customers, waitlist, bookings, payments, messages, withdrawals, reviews, offers, calendars, clashes, capReached, legalNeeds, members, sales, pointsOn };
    });
  }

  /** The sales and their refunds, for whoever may give money back; an install from before it lets no role ask. */
  private async sales(): Promise<SaleRows | null> {
    if (!this.who().can("purchase_refunds", "create")) return null;
    const [purchases, lines, refunds, cards, packs] = await Promise.all([this.list("purchases", "id.asc"), this.list("purchase_lines", "id.asc"), this.list("purchase_refunds", "id.asc"), this.listAddOn("offers", "gift_cards"), this.listAddOn("offers", "vouchers")]);
    return { purchases, lines, refunds, cards, packs };
  }

  private async reviews(): Promise<ReviewRows | null> {
    const where = { column: "app", op: "eq", value: APP_KEY };
    const [reviews, totals] = await Promise.all([this.listAddOn("forms", "reviews", { where, order: "submitted_at.desc" }), this.listAddOn("forms", "review_totals", { where })]);
    if (reviews === null) return null;
    return { reviews, totals: totals ?? [], holds: await this.holds(reviews.filter((r) => r["state"] === "waiting").map((r) => String(r.id))) };
  }

  /** Why each waiting review waits, a hundred at a time (Adminium 0.4.0-rc.5); none from a server that keeps no reasons. */
  private async holds(ids: string[]): Promise<Record<string, ReviewHold>> {
    const out: Record<string, ReviewHold> = {};
    if (ids.length === 0) return out;
    try {
      const table = await this.t.tableId(this.realAddOn("forms", "reviews"));
      for (let i = 0; i < ids.length; i += 100) {
        const got = await this.t.get<{ data: (ReviewHold & { id: string })[] }>(`/api/v1/reviews/${encodeURIComponent(await this.conn())}/${encodeURIComponent(table)}/holds?ids=${ids.slice(i, i + 100).map(encodeURIComponent).join(",")}`);
        for (const { id, ...hold } of got.data) out[id] = hold;
      }
    } catch (error) {
      if (absent(error)) return out;
      throw error;
    }
    return out;
  }

  /**
   * Packs held and gift cards, joined to a client by their e-mail. Never a card's code: the last characters at most. The
   * packs come back too: a member's classes left are their period's pack.
   */
  private async offers(customers: Row[]): Promise<{ lines: Record<string, OfferLine[]> | null; vouchers: Row[] }> {
    const [vouchers, cards] = await Promise.all([this.listAddOn("offers", "vouchers"), this.listAddOn("offers", "gift_cards")]);
    if (vouchers === null && cards === null) return { lines: null, vouchers: [] };
    const byEmail = new Map(customers.filter((c) => typeof c["email"] === "string").map((c) => [String(c["email"]).toLowerCase(), String(c.id)]));
    const out: Record<string, OfferLine[]> = {};
    const add = (email: unknown, line: OfferLine) => {
      const id = typeof email === "string" ? byEmail.get(email.toLowerCase()) : undefined;
      if (id !== undefined) (out[id] ??= []).push(line);
    };
    for (const v of vouchers ?? []) {
      if (isReward(v)) {
        // A reward swapped for points: shown while it can still be used, and never as a pack.
        if (v["status"] === "issued" && Number(v["uses_taken"] ?? 0) === 0) add(v["holder_email"], { key: `v${String(v.id)}`, kind: "reward", title: String(v["public_name"] ?? ""), sub: String(v["expires_on"] ?? "").slice(0, 10), figure: "" });
        continue;
      }
      if (v["uses_total"] === null || v["uses_total"] === undefined) continue;
      add(v["holder_email"], { key: `v${String(v.id)}`, kind: "pack", title: String(v["public_name"] ?? ""), sub: "", figure: `${str(v["uses_taken"] ?? 0)}/${str(v["uses_total"])}` });
    }
    for (const c of cards ?? []) {
      const line: OfferLine = { key: `c${String(c.id)}`, kind: "card", title: String(c["label"] ?? ""), sub: String(c["recipient_name"] ?? ""), figure: str(c["balance"]) };
      add(c["owner_email"], line);
      if (c["recipient_email"] !== c["owner_email"]) add(c["recipient_email"], line);
    }
    return { lines: out, vouchers: vouchers ?? [] };
  }

  // ── points ────────────────────────────────────────────────────────────────

  /** Whether customers collect points, as the guest pages are told; null where this person reads no such row. */
  private async pointsOn(): Promise<boolean | null> {
    if (this.cfg.tables["points_rules"] === undefined || !this.who().can("points_rules", "read")) return null;
    return rulesOf((await this.list("points_rules"))[0]) !== null;
  }

  private async offersSettings(): Promise<Row | null> {
    return (await this.listAddOn("offers", "settings"))?.[0] ?? null;
  }

  carryPoints(): Promise<void> {
    return this.run(async () => {
      await this.t.port.config();
      const who = this.who();
      // An install from before points has no row to keep the rules in, and a role that may not write it leaves it to another.
      if (this.cfg.tables["points_rules"] === undefined || !who.can("points_rules", "update") || !who.can("points_rules", "create")) return;
      // Offers there and its settings out of this person's reach says nothing about points: another desk carries them.
      const attached = Object.keys(this.cfg.addOns).includes("offers");
      if (attached && !this.readsAddOn("offers", "settings")) return;
      const settings = attached ? await this.offersSettings() : null;
      const wanted = carriedRules(settings, takesRate(this.cfg.addOns["offers"]));
      // Twice at most: a first row is made, then read again for what it has a place for.
      for (let turn = 0; turn < 2; turn += 1) {
        const [kept] = await this.list("points_rules");
        const change = toCarry(kept, wanted);
        if (change === null) return;
        if (kept !== undefined) return void (await this.change("points_rules", kept.id, change));
        // Two desks opening at once: the row is one, and the one that comes second finds it at its next look.
        await this.create("points_rules", change).catch(async (error: unknown) => {
          if ((await this.list("points_rules")).length === 0) throw error;
        });
      }
    });
  }

  clientPoints(email: string): Promise<ClientPoints | null> {
    return this.run(async () => {
      const address = pointsAddress(email);
      if (address === null || !this.readsAddOn("offers", "points_members") || (await this.pointsOn()) !== true) return null;
      for (const found of (await this.listAddOn("offers", "points_members", { where: { column: "email", op: "eq", value: address } })) ?? []) {
        let row: Row | undefined = found;
        // Joined into another member: that one stands for them now.
        for (let step = 0; row !== undefined && !standsFor(row) && step < 5; step += 1) {
          const next = nextOf(row);
          row = next === null ? undefined : (await this.listAddOn("offers", "points_members", { where: { column: "id", op: "eq", value: next } }))?.[0];
        }
        if (row === undefined || !standsFor(row)) continue;
        const level = levelsOf((await this.listAddOn("offers", "points_levels")) ?? []).find((one) => one.id === String(row!["level_id"] ?? ""));
        return { name: text(row["name"]), balance: Number(row["balance"] ?? 0), level: level?.name ?? null };
      }
      return null;
    });
  }

  // ── memberships ───────────────────────────────────────────────────────────

  /**
   * The app's member tables as this person reads them, and what Adminium tells them: whether memberships are on, the
   * admin's settings and the members needing a look (to whoever manages or views payments). Null for a role that reads
   * no member rows, and on an install from before memberships.
   */
  private async members(vouchers: Row[]): Promise<MemberRows | null> {
    if (!this.who().can("memberships", "read")) return null;
    let tables: [Row[], Row[], Row[], Row[]];
    try {
      tables = await Promise.all([this.list("membership_plans", "sort.asc,id.asc"), this.list("plan_services", "id.asc"), this.list("memberships", "id.asc"), this.list("membership_periods", "starts_on.desc,id.desc")]);
    } catch (error) {
      if (absent(error)) return null;
      throw error;
    }
    const [plans, planServices, members, periods] = tables;
    const [told, groups] = await Promise.all([this.keep("member-facts", () => this.memberFacts()), this.keep("offer-groups", () => this.listAddOn("offers", "groups"))]);
    return { plans, planServices, members, periods, vouchers, groups, ...told };
  }

  /** What Adminium says of this app's memberships to this person; where it says nothing, what the guest pages are offered. */
  private async memberFacts(): Promise<Pick<MemberRows, "on" | "settings" | "canManage" | "looks">> {
    type Tables = { data: { canManage: boolean; tables: { settings: MemberSettings & { connectionId: string; appKey: string; membersTable: string } }[] } };
    let reply: Tables;
    try {
      reply = await this.t.get<Tables>("/api/v1/payments/memberships");
    } catch (error) {
      if (error instanceof SessionPortError && error.status === 401) throw error;
      return { on: await this.offeredToGuests(), settings: null, canManage: false, looks: {} };
    }
    const connection = this.cfg.connectionId;
    const table = await this.t.tableId(this.real("memberships")).catch(() => null);
    const mine = reply.data.tables.find((one) => one.settings.appKey === APP_KEY && (connection === null || one.settings.connectionId === connection) && (table === null || one.settings.membersTable === table));
    if (mine === undefined) return { on: false, settings: null, canManage: reply.data.canManage, looks: {} };
    const { connectionId: _c, appKey: _a, membersTable: _m, ...settings } = mine.settings;
    const looks: Record<string, string> = {};
    let before: string | null = null;
    // A page is fifty: four are more than a studio's members needing a look.
    for (let page = 0; page < 4; page += 1) {
      const query: string = `settingsId=${encodeURIComponent(settings.id)}&needsLook=1${before === null ? "" : `&before=${encodeURIComponent(before)}`}`;
      const got = await this.t.get<{ data: { memberships: { id: string; memberKey: string | null; needsLookReason: string | null }[]; more: boolean } }>(`/api/v1/payments/memberships/members?${query}`).catch(() => null);
      if (got === null) break;
      for (const one of got.data.memberships) if (one.memberKey !== null) looks[one.memberKey] = one.needsLookReason ?? "look";
      if (!got.data.more || got.data.memberships.length === 0) break;
      before = got.data.memberships[got.data.memberships.length - 1]!.id;
    }
    return { on: settings.enabled, settings, canManage: reply.data.canManage, looks };
  }

  /** Whether the guest pages are offered any way to join, as a guest's page asks it; null where it cannot be told. */
  private async offeredToGuests(): Promise<boolean | null> {
    const at = this.customerAddress();
    if (at === null) return null;
    try {
      const config = await fetch(`${at}surface-config.json`, { credentials: "same-origin", cache: "no-store" });
      if (!config.ok) return null;
      const key = ((await config.json()) as { publishableKey?: unknown }).publishableKey;
      if (typeof key !== "string" || key === "") return null;
      const res = await fetch(`${window.location.origin}/api/v1/public/memberships/available`, { credentials: "omit", cache: "no-store", headers: { authorization: `Bearer ${key}` } });
      if (!res.ok) return null;
      const ways = ((await res.json()) as { data?: { ways?: Record<string, unknown> } }).data?.ways;
      return ways === undefined ? null : Object.values(ways).some((open) => open === true);
    } catch {
      return null;
    }
  }

  memberPanel(member: Row): Promise<MemberPanel | null> {
    return this.run(async () => {
      try {
        const query = `connectionId=${encodeURIComponent(await this.conn())}&table=${encodeURIComponent(await this.t.tableId(this.real("memberships")))}&memberKey=${encodeURIComponent(String(member.id))}`;
        return (await this.t.get<{ data: MemberPanel | null }>(`/api/v1/payments/memberships/member?${query}`)).data;
      } catch (error) {
        if (absent(error)) return null;
        throw error;
      }
    });
  }

  memberAction(id: string, input: MemberActionInput): Promise<void> {
    return this.run(() =>
      this.writing("memberships", async () => {
        // What Adminium says needs a look may change with it.
        this.forget("member-facts");
        await this.t.port.config();
        await this.t.mutate("/api/v1/payments/memberships/action", "POST", { id, ...input });
      }),
    );
  }

  memberPreview(id: string, plan: string): Promise<UpgradePreview> {
    return this.run(async () => {
      // A read sent as a POST: the session's CSRF token rides with it, and nothing is changed.
      await this.t.port.config();
      return (await this.t.mutate<{ data: UpgradePreview }>("/api/v1/payments/memberships/preview", "POST", { id, plan })).data;
    });
  }

  saveMemberSettings(settings: MemberSettings, change: Partial<Omit<MemberSettings, "id" | "version">>): Promise<MemberSettings> {
    return this.run(() =>
      this.writing("member-facts", async () => {
        await this.t.port.config();
        return (await this.t.mutate<{ data: MemberSettings }>("/api/v1/payments/memberships/settings", "PATCH", { id: settings.id, version: settings.version, change })).data;
      }),
    );
  }

  createPlan(values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.create("membership_plans", values));
  }
  savePlan(plan: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("membership_plans", plan.id, values));
  }
  addPlanService(plan: Id, service: Id): Promise<Row> {
    return this.run(() => this.create("plan_services", { plan_id: plan, service_id: service }));
  }
  removePlanService(link: Row): Promise<void> {
    return this.run(() => this.remove("plan_services", link.id));
  }

  private async calendars(team: Row[]): Promise<Record<string, PersonCalendar>> {
    const out: Record<string, PersonCalendar> = {};
    await Promise.all(
      team.map(async (person) => {
        try {
          const query = await this.teamQuery(person.id);
          const row = await this.t.get<Omit<PersonCalendar, "sync">>(`/api/v1/connected-accounts?${query}`);
          // No account, no sync state: one request fewer for each person with no calendar, on every load.
          const sync =
            row.accounts.length === 0
              ? { calendar: null }
              : await this.t.get<{ calendar: CalendarSyncState | null }>(`/api/v1/calendar-sync/row?${query}`).catch((error: unknown) => {
                  if (absent(error)) return { calendar: null };
                  throw error;
                });
          out[String(person.id)] = { accounts: row.accounts as CalendarAccount[], providers: row.providers, reach: row.reach, may: row.may, sync: sync.calendar };
        } catch (error) {
          if (!absent(error)) throw error;
        }
      }),
    );
    return out;
  }

  private async clashes(): Promise<Clash[] | null> {
    try {
      const query = `connection=${encodeURIComponent(await this.conn())}&table=${encodeURIComponent(await this.t.tableId(this.real("bookings")))}`;
      const clashes = (await this.t.get<{ clashes: Clash[] }>(`/api/v1/calendar-sync/clashes?${query}`)).clashes;
      // The sentence names the whole busy time: read for each clash still open, on its own day.
      const zone = this.facts().zone;
      const read = new Map<string, Promise<BusyBlock[]>>();
      return await Promise.all(
        clashes.map(async (clash) => {
          if (clash.kept) return clash;
          const day = dayIn(clash.overlapStart, zone);
          const once = `${clash.resource}|${day}`;
          if (!read.has(once)) read.set(once, this.busy(clash.resource, day, addDays(day, 1)).catch(() => []));
          const blocks = await read.get(once)!;
          const block = blocks.find((one) => one.start <= clash.overlapStart && one.end >= clash.overlapEnd);
          return block === undefined ? clash : { ...clash, block };
        }),
      );
    } catch (error) {
      if (absent(error)) return null;
      throw error;
    }
  }

  /**
   * What this studio's legal texts still need, as Adminium tells whoever may write them (0.3.86, the owner's
   * `legal:@:edit`): a needed text that is empty, no business named, earlier texts not copied in yet. One line each on
   * Today, never a pause. Nothing for anyone else (Adminium answers them no install), or when it does not answer: the
   * desk then warns of nothing rather than of texts it cannot see.
   */
  private async legalNeeds(): Promise<LegalNeed[]> {
    try {
      type Needs = { data: { installs: { scope: string; key: string; missing: string[]; identityMissing: boolean; importFailed?: boolean }[] } };
      const reply = await this.t.get<Needs>("/api/v1/legal/needs");
      const mine = reply.data.installs.filter((one) => one.key === APP_KEY && (this.cfg.installId === null || one.scope === this.cfg.installId));
      const KIND: Record<string, LegalNeed> = { legal_notice: "legalNotice", privacy: "privacy", terms: "terms", withdrawal_info: "withdrawal" };
      const needs = new Set<LegalNeed>();
      for (const one of mine) {
        for (const kind of one.missing) if (KIND[kind] !== undefined) needs.add(KIND[kind]);
        if (one.identityMissing) needs.add("identity");
        if (one.importFailed === true) needs.add("import");
      }
      return (["legalNotice", "privacy", "terms", "withdrawal", "identity", "import"] as const).filter((need) => needs.has(need));
    } catch (error) {
      if (error instanceof SessionPortError && error.status === 401) throw error;
      return [];
    }
  }

  private async capReached(): Promise<number | null> {
    try {
      return (await this.t.get<{ data: { lastHour: number } }>(await this.path(this.real("bookings"), "/public-cap-reached"))).data.lastHour;
    } catch (error) {
      // An engine without this read takes the word for a row's key, and each database refuses that its own way (a 400, or
      // Postgres's 500). One missing "Needs you" row must not stop the desk; only a lost session goes on up.
      if (error instanceof SessionPortError && error.status !== 401) return null;
      throw error;
    }
  }

  // ── free times ────────────────────────────────────────────────────────────

  private slotQuery(input: { service: Id; person: Id | null; exclude?: Id | null }): string {
    const person = input.person === null ? "" : `&resource=${encodeURIComponent(String(input.person))}`;
    const exclude = input.exclude === null || input.exclude === undefined ? "" : `&exclude=${encodeURIComponent(String(input.exclude))}`;
    return `kind=${encodeURIComponent(String(input.service))}${person}${exclude}`;
  }

  slots(input: { service: Id; person: Id | null; day: string; exclude?: Id | null }): Promise<Slot[]> {
    return this.run(async () => (await this.t.get<{ data: Slot[] }>(await this.path(this.real("bookings"), `/booking-slots?${this.slotQuery(input)}&date=${input.day}`))).data);
  }

  days(input: { service: Id; person: Id | null; from: string; days: number; exclude?: Id | null }): Promise<DayCount[]> {
    return this.run(async () => (await this.t.get<{ data: DayCount[] }>(await this.path(this.real("bookings"), `/booking-slots?${this.slotQuery(input)}&from=${input.from}&days=${String(input.days)}`))).data);
  }

  busy(team: Id, from: string, to: string): Promise<BusyBlock[]> {
    return this.run(async () => {
      try {
        return (await this.t.get<{ busy: BusyBlock[] }>(`/api/v1/calendar-sync/busy?${await this.teamQuery(team)}&from=${from}&to=${to}`)).busy;
      } catch (error) {
        if (absent(error)) return [];
        throw error;
      }
    });
  }

  // ── bookings ──────────────────────────────────────────────────────────────

  createBooking(input: NewBooking): Promise<Row> {
    return this.run(() =>
      this.create("bookings", {
        service_id: input.service,
        team_id: input.person,
        customer_id: input.customer.id,
        name: input.customer.name,
        email: input.customer.email,
        phone: input.customer.phone,
        // The mails about this visit are written in the language the customer's own row keeps.
        ...(input.customer.language ? { language: input.customer.language } : {}),
        starts_at: input.startsAt,
        channel: "desk",
        ...(input.told === true ? { told_reviews: true } : {}),
        ...(input.depositLink ? { state: "paying", ask_online: true, deposit_link: true } : {}),
      }, input.key),
    );
  }

  moveBooking(booking: Row, to: string, values: Record<string, unknown> = {}): Promise<Row> {
    return this.run(() => this.change("bookings", booking.id, { state: to, ...values }, String(booking["state"])));
  }

  saveBooking(booking: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("bookings", booking.id, values));
  }

  panel(booking: Row): Promise<PaymentPanel | null> {
    return this.panelOf("bookings", booking.id);
  }

  salePanel(kind: "purchase" | "period", id: Id): Promise<PaymentPanel | null> {
    return this.panelOf(kind === "purchase" ? "purchases" : "membership_periods", id);
  }

  refundSale(input: SaleRefundInput): Promise<void> {
    return this.run(async () => {
      const { payment, amount, reason, key } = input;
      // The cancel takes the card or the pack whether the money can go back or not: asked before it, not after.
      if (input.cancel !== null && input.sends !== "by-hand") {
        const one = (await this.salePanel("purchase", input.cancel.id))?.payments.find((p) => p.attemptId !== null && same(p.attemptId, payment["payment_ref"]));
        if (one === undefined || one.refundRefusal !== null || Number(one.refundable) < Number(amount)) throw new ApiError(409, one?.refundRefusalCode === "DISPUTED" ? "REFUND_DISPUTED" : "REFUND_NOT_NOW", one?.refundRefusal ?? "This payment can't be refunded now.");
      }
      // Cancelled first: Adminium refuses it when the card or the pack was used meanwhile, and then no money goes back.
      if (input.cancel !== null) await this.change("purchases", input.cancel.id, { state: "cancelled", refund_reason: reason }, "paid");
      if (input.sends === "cancel") return;
      // By hand too it is a refund of a payment, never a payment of its own: whoever may only give back never writes money as taken.
      const rows = input.sends === "row" ? [{ payment_id: payment.id, amount, reason, client_key: key }] : overPayments(input.studio, Number(amount)).map((part, nth) => ({ payment_id: part.payment.id, amount: String(part.amount), reason, given_as: input.method, client_key: nth === 0 ? key : `${key}-${String(nth)}` }));
      for (const values of rows) {
        try {
          await this.create("purchase_refunds", values);
        } catch (error) {
          // The first press came through and only its answer was lost: its row is there, by its key.
          const there = await this.listReal("purchase_refunds", this.real("purchase_refunds"), { where: { column: "client_key", op: "eq", value: values.client_key } }).catch(() => []);
          if (there.length === 0) throw error;
        }
      }
    });
  }

  private panelOf(table: Table, id: Id): Promise<PaymentPanel | null> {
    return this.run(async () => {
      await this.t.port.config();
      const reply = await this.t.mutate<{ data: Record<string, unknown> | null }>("/api/v1/payments/panel", "POST", {
        connectionId: await this.conn(),
        table: await this.t.tableId(this.real(table)),
        recordId: String(id),
      });
      const p = reply.data;
      if (p === null || p === undefined) return null;
      const payments = Array.isArray(p["payments"]) ? (p["payments"] as Record<string, unknown>[]) : [];
      const failed = (value: unknown): string | null => {
        const last = Array.isArray(value) ? (value as Record<string, unknown>[]).at(-1) : undefined;
        return last?.["state"] === "failed" && typeof last["failureMessage"] === "string" ? last["failureMessage"] : null;
      };
      const refusal = (value: unknown, part = "message"): string | null => (value !== null && typeof value === "object" ? String((value as Record<string, unknown>)[part] ?? "") || null : null);
      return {
        currency: String(p["currency"] ?? ""),
        total: str(p["total"]),
        due: str(p["due"]),
        paid: str(p["paid"]),
        mayRefund: p["mayRefund"] === true,
        waiting: Array.isArray(p["waiting"]) && p["waiting"].length > 0,
        payments: payments.map(
          (one): PanelPayment => ({
            attemptId: typeof one["attemptId"] === "string" ? one["attemptId"] : null,
            amount: str(one["amount"]),
            method: String(one["method"] ?? ""),
            provider: typeof one["provider"] === "string" ? one["provider"] : null,
            test: one["test"] === true,
            paidOn: String(one["paidOn"] ?? ""),
            refundable: str(one["refundable"]),
            refundRefusal: refusal(one["refundRefusal"]),
            refundRefusalCode: refusal(one["refundRefusal"], "code"),
            refundFailed: failed(one["refunds"]),
          }),
        ),
      };
    });
  }

  refund(input: { attemptId: string; amount: string; reason: string; note: string; key: string }): Promise<{ state: string; failureMessage: string | null }> {
    return this.run(async () => {
      await this.t.port.config();
      const reply = await this.t.mutate<{ data: { refund: { state: string; failureMessage: string | null } } }>("/api/v1/payments/refunds", "POST", { attemptId: input.attemptId, amount: input.amount, reason: input.reason, note: input.note, key: input.key });
      return { state: reply.data.refund.state, failureMessage: reply.data.refund.failureMessage };
    });
  }

  // ── the rest of the studio ────────────────────────────────────────────────

  createCustomer(values: { name: string; email: string | null; phone: string | null }): Promise<Row> {
    return this.run(() => this.create("customers", values));
  }
  saveCustomer(customer: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("customers", customer.id, values));
  }
  createService(values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.create("services", values));
  }
  saveService(service: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("services", service.id, values));
  }
  addServicePerson(service: Id, team: Id): Promise<Row> {
    return this.run(() => this.create("team_services", { service_id: service, team_id: team }));
  }
  removeServicePerson(link: Row): Promise<void> {
    return this.run(() => this.remove("team_services", link.id));
  }
  saveTeam(person: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("team", person.id, values));
  }
  addTimeOff(values: { team_id: Id; starts_at: string; ends_at: string; why: string | null }): Promise<Row> {
    return this.run(() => this.create("time_off", values));
  }
  removeTimeOff(row: Row): Promise<void> {
    return this.run(() => this.remove("time_off", row.id));
  }
  offerTime(input: { entry: Row; person: Id; startsAt: string; key: string; told?: boolean }): Promise<Row> {
    const { entry } = input;
    return this.run(() =>
      this.create("bookings", {
        state: "offered",
        waitlist_id: entry.id,
        service_id: entry["service_id"],
        team_id: input.person,
        customer_id: entry["customer_id"] ?? null,
        name: entry["name"],
        email: entry["email"],
        language: entry["language"] ?? null,
        starts_at: input.startsAt,
        channel: "desk",
        ...(input.told === true ? { told_reviews: true } : {}),
      }, input.key),
    );
  }
  closeWaiting(entry: Row): Promise<Row> {
    return this.run(() => this.change("waitlist", entry.id, { state: "closed" }, String(entry["state"])));
  }
  saveReview(review: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() =>
      this.writing("reviews", async () => {
        const real = this.realAddOn("forms", "reviews");
        const path = await this.path(real, `/${encodeURIComponent(String(review.id))}`);
        return this.row("reviews", (await this.t.mutate<{ data: Row }>(path, "PATCH", { values })).data);
      }),
    );
  }
  deleteReview(review: Row, reason: string): Promise<void> {
    return this.run(() =>
      this.writing("reviews", async () => {
        const table = await this.t.tableId(this.realAddOn("forms", "reviews"));
        await this.t.mutate(`/api/v1/reviews/${encodeURIComponent(await this.conn())}/${encodeURIComponent(table)}/${encodeURIComponent(String(review.id))}/delete`, "POST", { reason });
      }),
    );
  }
  saveSettings(settings: Row, values: Record<string, unknown>): Promise<Row> {
    return this.run(() => this.change("settings", settings.id, values));
  }
  saveWithdrawal(row: Row, values: { booking_id?: Id | null; checked?: boolean; staff_note?: string | null }): Promise<Row> {
    return this.run(() => this.change("withdrawals", row.id, values));
  }
  addClosure(values: { from_date: string; to_date: string; name: string }): Promise<Row> {
    return this.run(() => this.create("closures", { ...values, active: true }));
  }

  // ── calendars ─────────────────────────────────────────────────────────────

  keepClash(clash: Clash): Promise<void> {
    return this.run(async () => {
      await this.t.mutate("/api/v1/calendar-sync/clashes/keep", "POST", {
        connection: await this.conn(),
        table: await this.t.tableId(this.real("bookings")),
        row: clash.row,
        overlapStart: clash.overlapStart,
        overlapEnd: clash.overlapEnd,
      });
    });
  }
  syncNow(team: Id): Promise<void> {
    return this.run(() =>
      this.writing("calendars", async () => {
        await this.t.mutate("/api/v1/calendar-sync/row/sync-now", "POST", await this.teamRef(team));
      }),
    );
  }
  saveCalendarChoices(team: Id, choices: { readCalendars?: string[] | null; countAllDay?: boolean; detail?: "first-name+initial" | "none"; resume?: true }): Promise<void> {
    return this.run(() =>
      this.writing("calendars", async () => {
        await this.t.mutate("/api/v1/calendar-sync/row/choices", "POST", { ...(await this.teamRef(team)), ...choices });
      }),
    );
  }
  connectCalendar(team: Id, addOn: string): Promise<string> {
    return this.run(async () => (await this.t.mutate<{ url: string }>("/api/v1/connected-accounts/connect", "POST", { ...(await this.teamRef(team)), addOn })).url);
  }
  sendConnectLink(team: Id): Promise<string | null> {
    return this.run(async () => (await this.t.mutate<{ sentTo: string | null }>("/api/v1/connected-accounts/link", "POST", await this.teamRef(team))).sentTo);
  }
  copyConnectLink(team: Id): Promise<string> {
    return this.run(async () => {
      const reply = await this.t.mutate<{ url: string | null }>("/api/v1/connected-accounts/link", "POST", { ...(await this.teamRef(team)), copy: true });
      if (reply.url === null) throw new ApiError(409, "NO_LINK", "No link came back.");
      return reply.url;
    });
  }
  feedLink(team: Id): Promise<{ link: string | null; own: boolean } | null> {
    return this.run(async () => {
      try {
        return (await this.t.get<{ data: { link: string | null; own: boolean } }>(`/api/v1/calendar-feed?${await this.feedQuery(team)}`)).data;
      } catch (error) {
        if (absent(error)) return null;
        throw error;
      }
    });
  }
  renewFeed(team: Id): Promise<{ link: string | null; own: boolean }> {
    return this.run(async () => (await this.t.mutate<{ data: { link: string | null; own: boolean } }>("/api/v1/calendar-feed/renew", "POST", await this.feedRef(team))).data);
  }
  embeds(): Promise<EmbedFacts | null> {
    return this.run(async () => {
      try {
        const [sites, embeds] = await Promise.all([
          this.t.get<{ data: { websites: { origin: string }[] } }>("/api/v1/privacy/websites"),
          this.t.get<{ data: { apps: { app: string; mount: string; modes: EmbedFacts["modes"]; screens: { path: string; choose: { query: string; values: { value: string; label: string }[] } | null }[] }[] } }>("/api/v1/privacy/embeds"),
        ]);
        const app = embeds.data.apps.find((one) => one.app === APP_KEY || one.app.startsWith(`${APP_KEY}~`));
        const origins = sites.data.websites.map((one) => one.origin);
        if (app === undefined) return { origin: window.location.origin, sites: origins, app: APP_KEY, mount: "", path: "/", modes: [], services: [], query: null };
        const screen = app.screens.find((one) => one.choose !== null) ?? app.screens[0];
        return { origin: window.location.origin, sites: origins, app: app.app, mount: app.mount, path: screen?.path ?? "/", modes: app.modes, services: screen?.choose?.values ?? [], query: screen?.choose?.query ?? null };
      } catch (error) {
        if (absent(error)) return null;
        throw error;
      }
    });
  }
  /** The guest pages beside this desk: Adminium serves an app's two sides as `/apps/<key>[/<slug>]/staff/` and `…/customer/`. */
  customerAddress(): string | null {
    if (typeof window === "undefined") return null;
    const m = /^(\/apps\/[^/]+\/(?:[^/]+\/)?)staff\//.exec(window.location.pathname);
    return m === null ? null : `${window.location.origin}${m[1]!}customer/`;
  }

  /**
   * The skin package the guest pages' config hands out, by its name (else its key): what a guest's page reads
   * (`surface-config.json`). `server` when Studio's every-install switch chose it (`set: "server"`).
   */
  async skinPackage(): Promise<{ name: string; server: boolean } | null> {
    const at = this.customerAddress();
    if (at === null) return null;
    try {
      const res = await fetch(`${at}surface-config.json`, { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) return null;
      const skin = ((await res.json()) as { skin?: { key?: unknown; name?: unknown; set?: unknown } | null }).skin;
      const name = typeof skin?.name === "string" && skin.name !== "" ? skin.name : skin?.key;
      return typeof name === "string" && name !== "" ? { name, server: skin?.set === "server" } : null;
    } catch {
      return null;
    }
  }

  disconnectCalendar(team: Id, addOn: string): Promise<void> {
    return this.run(() =>
      this.writing("calendars", async () => {
        await this.t.mutate("/api/v1/connected-accounts/disconnect", "POST", { ...(await this.teamRef(team)), addOn });
      }),
    );
  }
}
