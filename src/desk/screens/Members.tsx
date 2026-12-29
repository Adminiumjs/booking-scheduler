/**
 * Members: the list with its filters, and a member's page with Adminium's
 * member panel drawn in the desk's look.
 *
 * The list reads the app's member rows; the panel is Adminium's record and the
 * actions it gives this person now: the front desk's as buttons, a payment
 * manager's more under More, never a greyed one. Switched off in
 * Studio, the section says so in one line and shows no member.
 */
import { ArrowLeft, BadgeCheck, CalendarCheck, CalendarX, ChevronRight, CircleAlert, CirclePause, CircleX, Clock, EllipsisVertical, FlaskConical, Hourglass, Info, Play, RefreshCw, Repeat, Search, Tag, Ticket, Undo2, ArrowRight, Banknote, Flag, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import type { MemberAction, MemberPanel, MemberPeriod, MemberRows } from "../door.ts";
import { useData, useEnv } from "../env.tsx";
import { clientFacts, firstName, initials, startOf } from "../facts.ts";
import { useFmt, type Fmt } from "../format.ts";
import { useDeskT, type DeskKey, type DeskT } from "../i18n/index.ts";
import { chipOfRecord, chipOfRow, chipTone, chipWord, classesLeft, dearerPlans, FILTER_WORD, inFilter, lookOf, memberName, membershipOf, RECORD_OF_ROW, STATUS_FILTERS, WATCH_FILTERS, type ClassesLeft, type LookReason } from "../members.ts";
import { go, openBooking, openClient, openMember, openSheet, useDesk, type MemberFilter, type MemberSheet } from "../store.ts";
import { dayIn } from "../time.ts";
import { Chip, Fig } from "../ui.tsx";
import { dayOf, same, text, type Id, type Row } from "../wire.ts";
import { usePhone } from "./Calendar.tsx";

/** A payment service's name as people know it. */
export function providerName(provider: string | null): string {
  if (provider === null) return "";
  const key = provider.toLowerCase();
  if (key.includes("stripe")) return "Stripe";
  if (key.includes("paypal")) return "PayPal";
  return provider;
}

function wayWord(t: DeskT, way: unknown): string {
  return way === "link" ? t("member.way.link") : way === "trial" ? t("member.way.trial") : t("member.way.online");
}

function ClassesFig({ left, t }: { left: ClassesLeft; t: DeskT }) {
  if (left === null) return <Fig>—</Fig>;
  if (left.kind === "unlimited") return <>{t("member.unlimited")}</>;
  return <Fig>{`${String(left.left)} / ${String(left.total)}`}</Fig>;
}

/** Memberships switched off in Studio: one line, and no member shown. */
function Off() {
  const t = useDeskT();
  return (
    <div className="lm-empty-box lm-members-off" role="status">
      <CirclePause size={24} aria-hidden="true" />
      <strong>{t("members.off")}</strong>
    </div>
  );
}

export function MembersScreen() {
  const data = useData();
  const t = useDeskT();
  const memberId = useDesk((s) => s.memberId);
  const rows = data.members;
  if (rows === null || rows === undefined) return null;
  return (
    <div className="lm-page">
      {rows.on === false ? (
        <>
          <h1 className="lm-page-title">{t("nav.members")}</h1>
          <Off />
        </>
      ) : memberId === null ? (
        <MemberList rows={rows} />
      ) : (
        <MemberPage rows={rows} />
      )}
    </div>
  );
}

function MemberList({ rows }: { rows: MemberRows }) {
  const { door } = useEnv();
  const data = useData();
  const t = useDeskT();
  const fmt = useFmt();
  const phone = usePhone();
  const filter = useDesk((s) => s.memberFilter);
  const [query, setQuery] = useState("");
  const { zone } = door.facts();
  const now = door.now();
  const today = dayIn(now, zone);
  const named = rows.members
    .map((member) => ({ member, name: memberName(data.customers, member) ?? t("common.noName") }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const count = (f: MemberFilter) => named.filter((m) => inFilter(rows, m.member, f, now, zone)).length;
  const q = query.trim().toLowerCase();
  const shown = named.filter((m) => inFilter(rows, m.member, filter, now, zone) && (q === "" || m.name.toLowerCase().includes(q) || (text(m.member["email"]) ?? "").toLowerCase().includes(q)));
  const filters = [...STATUS_FILTERS, ...WATCH_FILTERS.filter((f) => f === filter || count(f) > 0)];
  const setFilter = (f: MemberFilter) => useDesk.setState({ memberFilter: f });
  return (
    <>
      <div className="lm-page-head">
        <h1 className="lm-page-title">{t("nav.members")}</h1>
        <label className="lm-search lm-members-search">
          <Search size={15} aria-hidden="true" />
          <input type="search" dir="auto" value={query} placeholder={t("members.search")} aria-label={t("members.search")} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      <div role="group" aria-label={t("members.filters")} className={phone ? "lm-chip-row lm-chips-scroll" : "lm-chip-row"}>
        {filters.map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} className={`lm-chip${filter === f ? " is-on" : ""}`} onClick={() => setFilter(f)}>
            {t(FILTER_WORD[f])} <Fig>{fmt.number(count(f))}</Fig>
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="lm-empty-box lm-members-empty">
          <Search size={22} aria-hidden="true" />
          <strong>{q === "" ? t("members.noneIn", { filter: t(FILTER_WORD[filter]) }) : t("members.noMatch", { filter: t(FILTER_WORD[filter]), query: query.trim() })}</strong>
          <button type="button" className="lm-btn" onClick={() => (q === "" ? setFilter("all") : setQuery(""))}>
            {q === "" ? t("members.showAll") : t("members.clearSearch")}
          </button>
        </div>
      ) : phone ? (
        <div className="lm-card lm-member-cards">
          {shown.map(({ member, name }) => {
            const chip = chipOfRow(member);
            return (
              <button key={String(member.id)} type="button" className="lm-member-card" onClick={() => openMember(member.id)}>
                <span className="lm-grow">
                  <strong dir="auto">{name}</strong>
                  <small dir="auto">{text(member["plan_name"])}</small>
                </span>
                <Chip tone={chipTone(chip)}>{t(chipWord(chip))}</Chip>
                <ChevronRight size={16} className="lm-flip" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      ) : (
        <div className="lm-card lm-table-wrap">
          <table className="lm-table lm-table--members">
            <thead>
              <tr>
                <th scope="col">{t("members.name")}</th>
                <th scope="col">{t("members.plan")}</th>
                <th scope="col">{t("members.status")}</th>
                <th scope="col">{t("members.paidThrough")}</th>
                <th scope="col">{t("members.renews")}</th>
                <th scope="col">{t("members.way")}</th>
                <th scope="col" className="lm-end">{t("members.classesLeft")}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map(({ member, name }) => {
                const chip = chipOfRow(member);
                const renews = chip === "active" ? member["renews_at"] : chip === "trial" && member["way"] === "provider" ? member["trial_ends_at"] : null;
                const paid = ["ended", "lapsed", "pending", "trial"].includes(chip) ? null : dayOf(member["paid_through"]);
                return (
                  <tr key={String(member.id)}>
                    <td>
                      <button type="button" className="lm-table-name" onClick={() => openMember(member.id)}>
                        <strong dir="auto">{name}</strong>
                      </button>
                    </td>
                    <td dir="auto">{text(member["plan_name"])}</td>
                    <td><Chip tone={chipTone(chip)}>{t(chipWord(chip))}</Chip></td>
                    <td><Fig>{paid === null ? "—" : fmt.day(paid)}</Fig></td>
                    <td><Fig>{text(renews) === null ? "—" : fmt.day(renews)}</Fig></td>
                    <td>{wayWord(t, member["way"])}</td>
                    <td className="lm-end"><ClassesFig left={classesLeft(rows, member, today)} t={t} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** The member page: the client beside Adminium's panel. */
function MemberPage({ rows }: { rows: MemberRows }) {
  const data = useData();
  const t = useDeskT();
  const memberId = useDesk((s) => s.memberId);
  const member = rows.members.find((m) => same(m.id, memberId));
  const back = (
    <button type="button" className="lm-back" onClick={() => go("members", { memberFilter: useDesk.getState().memberFilter })}>
      <ArrowLeft size={15} className="lm-flip" aria-hidden="true" />
      {t("nav.members")}
    </button>
  );
  if (member === undefined) {
    return (
      <>
        {back}
        <p className="lm-empty">{t("member.gone")}</p>
      </>
    );
  }
  const customer = data.customers.find((c) => same(c.id, member["customer_id"]));
  const name = memberName(data.customers, member) ?? t("common.noName");
  const { door } = useEnv();
  const fmt = useFmt();
  const facts = clientFacts(data.bookings, member["customer_id"] as Id);
  const now = door.now();
  const next = data.bookings
    .filter((b) => same(b["customer_id"], member["customer_id"]) && ["booked", "paying", "offered"].includes(String(b["state"])) && startOf(b) > now)
    .sort((a, b) => startOf(a) - startOf(b))[0];
  return (
    <>
      {back}
      <div className="lm-member-page">
        <div className="lm-member-side">
          <section className="lm-card lm-pad lm-stack-col" aria-labelledby="lm-member-name">
            <div className="lm-panel-who">
              <span className="lm-avatar lm-avatar--plain" aria-hidden="true">
                {initials(name)}
              </span>
              <span className="lm-panel-titles">
                <h1 id="lm-member-name" dir="auto">{name}</h1>
                {text(member["email"]) !== null && <span className="lm-muted-sm lm-break">{text(member["email"])}</span>}
              </span>
            </div>
            <dl className="lm-facts">
              <dt>{t("member.nextVisit")}</dt>
              <dd>
                {next === undefined ? "—" : (
                  <button type="button" className="lm-link" onClick={() => openBooking(next.id)}>
                    <Fig>{fmt.dayTime(next["starts_at"])}</Fig>
                  </button>
                )}
              </dd>
              <dt>{t("member.visits")}</dt>
              <dd><Fig>{facts.visits}</Fig>{facts.first !== null && <small>{t("member.firstVisit", { day: fmt.day(facts.first) })}</small>}</dd>
            </dl>
            {customer !== undefined && (
              <button type="button" className="lm-link lm-self-start" onClick={() => openClient(customer.id)}>
                {t("member.openClient")}
              </button>
            )}
          </section>
        </div>
        <div className="lm-member-main">
          <MemberPanelCard member={member} />
        </div>
      </div>
    </>
  );
}

/** Reads Adminium's panel for a member row, again after every reload, and keeps it for the sheets. */
export function MemberPanelCard({ member }: { member: Row }) {
  const { door } = useEnv();
  const data = useData();
  const t = useDeskT();
  const [state, setState] = useState<{ panel: MemberPanel | null } | "loading" | "failed">("loading");
  useEffect(() => {
    let live = true;
    if (door.memberPanel === undefined) {
      setState({ panel: null });
      return;
    }
    void door.memberPanel(member).then(
      (panel) => {
        if (!live) return;
        setState({ panel });
        useDesk.setState({ memberPanel: panel === null ? null : { memberId: member.id, panel } });
      },
      () => live && setState("failed"),
    );
    return () => {
      live = false;
    };
  }, [door, member.id, data]);
  if (state === "loading") return <section className="lm-card lm-pad lm-member-panel" aria-busy="true"><p className="lm-muted-sm">{t("common.loading")}</p></section>;
  if (state === "failed") return <section className="lm-card lm-pad lm-member-panel"><p role="alert">{t("member.failed")}</p></section>;
  if (state.panel === null) return <section className="lm-card lm-pad lm-member-panel"><p className="lm-muted-sm">{t("member.noRecord")}</p></section>;
  return <MemberPanelView panel={state.panel} member={member} />;
}

const LOOK_WORD: Record<Exclude<LookReason, "pastDue">, DeskKey> = {
  dispute: "member.look.dispute",
  amount: "member.look.amount",
  price: "member.look.price",
  second: "member.look.second",
  other: "member.look.other",
};

/** A line of the panel's head: an icon, and a sentence whose figures are mono. */
function Line({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="lm-member-line">
      {icon}
      <span>{children}</span>
    </p>
  );
}

function Notice({ tone, icon, children }: { tone: "info" | "warn"; icon: ReactNode; children: ReactNode }) {
  return (
    <p role="status" className={`lm-member-notice is-${tone}`}>
      {icon}
      <span>{children}</span>
    </p>
  );
}

const ACTION_WORD: Record<MemberAction, DeskKey> = {
  pause: "member.act.pause",
  resume: "member.act.resume",
  cancel: "member.act.cancel",
  "undo-cancel": "member.act.undoCancel",
  change: "member.act.change",
  upgrade: "member.act.upgrade",
  "desk-payment": "member.act.deskPayment",
  "cancel-now": "member.act.cancelNow",
  "move-price": "member.act.movePrice",
  "end-trial": "member.act.endTrial",
};
const ACTION_ICON: Record<MemberSheet, ReactNode> = {
  pause: <CirclePause size={15} aria-hidden="true" />,
  resume: <Play size={15} aria-hidden="true" />,
  cancel: <CalendarX size={15} aria-hidden="true" />,
  "undo-cancel": <Undo2 size={15} aria-hidden="true" />,
  change: <Repeat size={15} aria-hidden="true" />,
  upgrade: <Sparkles size={15} aria-hidden="true" />,
  "desk-payment": <Banknote size={15} aria-hidden="true" />,
  "cancel-now": <CircleX size={15} aria-hidden="true" />,
  "move-price": <Tag size={15} aria-hidden="true" />,
  "end-trial": <Hourglass size={15} aria-hidden="true" />,
  refund: <Undo2 size={15} aria-hidden="true" />,
};
/**
 * Whether the plan's price was offered to this member already: waiting for their yes, or accepted and set to move.
 * Offering it again would only be refused (or mail them twice).
 */
export function priceOffered(panel: MemberPanel): boolean {
  const offer = panel.priceOffer ?? null;
  if (offer === null || panel.plan === null || Number(offer.amount) !== Number(panel.plan.amount)) return false;
  return offer.acceptedAt === null || panel.membership.priceMoveFrom !== null;
}

/** The front desk's actions: buttons. The rest are a payment manager's, under More. */
const FRONT: readonly MemberAction[] = ["pause", "resume", "cancel", "undo-cancel", "change", "desk-payment"];

/** The actions that apply now, of those Adminium gives this person, in the panel's order: none greyed, none that would refuse. */
export function panelActions(panel: MemberPanel): { front: MemberSheet[]; more: MemberSheet[] } {
  const given = panel.actions.filter((action) => {
    // A newer Adminium may offer what this desk has no sheet for.
    if (!(action in ACTION_WORD)) return false;
    if (action === "desk-payment") return panel.periods.some((p) => p.state === "due");
    if (action === "move-price") return panel.plan !== null && Number(panel.plan.amount) !== Number(panel.membership.priceAmount) && !priceOffered(panel);
    // An upgrade with no dearer plan on the same cycle would only be refused.
    if (action === "upgrade") return dearerPlans(panel).length > 0;
    return true;
  });
  const front: MemberSheet[] = FRONT.filter((a) => given.includes(a));
  const more: MemberSheet[] = given.filter((a) => !FRONT.includes(a));
  if (panel.mayRefund && panel.periods.some((p) => p.state === "paid" && p.attemptId !== null)) more.push("refund");
  return { front, more };
}

function actionWord(t: DeskT, sheet: MemberSheet, panel: MemberPanel, now: number): string {
  if (sheet === "refund") return t("member.act.refund");
  // A pause still to come is taken back; one running is ended.
  if (sheet === "resume" && chipOfRecord(panel.membership, now) === "pausing") return t("member.act.undoPause");
  return t(ACTION_WORD[sheet]);
}

function MoreMenu({ items, word, onPick }: { items: MemberSheet[]; word: (sheet: MemberSheet) => string; onPick: (sheet: MemberSheet) => void }) {
  const t = useDeskT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const away = (e: MouseEvent) => {
      if (box.current !== null && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);
  return (
    <div className="lm-menu-wrap" ref={box} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button type="button" className="lm-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <EllipsisVertical size={15} aria-hidden="true" />
        {t("member.more")}
      </button>
      {open && (
        <div role="menu" className="lm-menu">
          {items.map((sheet) => (
            <button key={sheet} type="button" role="menuitem" className={sheet === "cancel-now" ? "is-danger" : ""} onClick={() => { setOpen(false); onPick(sheet); }}>
              {ACTION_ICON[sheet]}
              {word(sheet)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const PERIOD_STATE: Record<MemberPeriod["state"], { word: DeskKey; tone: "pos" | "danger" | "warn" | "neutral" | "info" }> = {
  open: { word: "member.period.open", tone: "info" },
  due: { word: "member.period.due", tone: "info" },
  paid: { word: "member.period.paid", tone: "pos" },
  failed: { word: "member.period.failed", tone: "danger" },
  refunded: { word: "member.period.refunded", tone: "neutral" },
  disputed: { word: "member.period.disputed", tone: "warn" },
  void: { word: "member.period.void", tone: "neutral" },
};
const PERIOD_KIND: Record<MemberPeriod["kind"], DeskKey> = { period: "member.kind.period", difference: "member.kind.difference", fee: "member.kind.fee", trial: "member.kind.trial" };
const DESK_WAY: Record<string, DeskKey> = { card: "member.desk.card", cash: "member.desk.cash", "bank-transfer": "member.desk.bank", bank_transfer: "member.desk.bank" };

/** The period's last day: Adminium's end is the moment the next one starts. */
const lastDay = (endsAt: string, zone: string): string => dayIn(Date.parse(endsAt) - 1, zone);

/** A failed charge, by the service that tried it, in the service's own words where it gave some. */
function failedWords(t: DeskT, provider: string, why: string | null): string {
  if (why === null) return provider === "" ? t("member.failedRenewal") : t("member.failedRenewalBy", { provider });
  return provider === "" ? t("member.failedWhy", { why }) : t("member.failedWhyBy", { provider, why });
}

function PeriodRows({ panel, rows, fmt, t, zone }: { panel: MemberPanel; rows: MemberRows | null; fmt: Fmt; t: DeskT; zone: string }) {
  const data = useData();
  if (panel.periods.length === 0) return <p className="lm-muted-sm">{t("member.noPeriods")}</p>;
  const provider = providerName(panel.membership.provider);
  return (
    <div role="list" className="lm-periods">
      {panel.periods.map((period) => {
        const own = rows?.periods.find((p) => same(p.id, period.periodKey));
        const paidHere = period.state === "paid" && period.attemptId === null ? data.payments.find((p) => same(p["period_id"], period.periodKey)) : undefined;
        const way = period.attemptId !== null ? (provider === "" ? t("member.way.online") : t("member.way.onlineBy", { provider })) : paidHere !== undefined ? t("member.desk", { way: t(DESK_WAY[String(paidHere["method"])] ?? "member.desk.other") }) : null;
        const state = PERIOD_STATE[period.state];
        const dates = period.kind === "fee" ? fmt.day(dayIn(period.startsAt, zone)) : `${fmt.day(dayIn(period.startsAt, zone))} – ${fmt.day(lastDay(period.endsAt, zone))}`;
        return (
          <div key={period.id} role="listitem" className="lm-period">
            <div className="lm-grow">
              <div className="lm-period-head">
                <Fig strong>{dates}</Fig>
                <span className="lm-muted-sm">{t(PERIOD_KIND[period.kind])}</span>
                <Chip tone={state.tone}>{t(state.word)}</Chip>
              </div>
              <div className="lm-period-head">
                {way !== null && <Chip>{way}</Chip>}
                {text(own?.["code"]) !== null && <span className="lm-period-code"><Fig>{text(own?.["code"])}</Fig></span>}
              </div>
              {period.state === "failed" && <small>{failedWords(t, providerName(period.provider ?? null) || provider, text(period.failureMessage))}</small>}
              {period.state === "disputed" && <small>{text(period.disputedAt) === null ? t("member.disputeOpen") : t("member.disputeOpened", { day: fmt.day(dayIn(period.disputedAt!, zone)) })}</small>}
              {period.state === "due" && <small>{t("member.dueFrom", { day: fmt.day(dayIn(period.startsAt, zone)) })}</small>}
            </div>
            <Fig strong>{fmt.money(period.amount)}</Fig>
          </div>
        );
      })}
    </div>
  );
}

/** Adminium's member panel: the head in its order, the notices above it, the actions, the periods. */
export function MemberPanelView({ panel, member }: { panel: MemberPanel; member: Row }) {
  const { door } = useEnv();
  const data = useData();
  const t = useDeskT();
  const fmt = useFmt();
  const { zone } = door.facts();
  const now = door.now();
  const rows = data.members ?? null;
  const m = panel.membership;
  const chip = chipOfRecord(m, now);
  const provider = providerName(m.provider);
  const name = memberName(data.customers, member) ?? t("common.noName");
  const planName = panel.plan?.name ?? text(member["plan_name"]) ?? "";
  const way = m.way === "link" ? t("member.way.link") : m.way === "trial" ? t("member.way.trial") : provider === "" ? t("member.way.online") : t("member.way.onlineBy", { provider });
  const next = m.nextPlanKey === null ? null : (panel.plans.find((p) => p.key === m.nextPlanKey)?.name ?? text(member["next_plan_name"]));
  const left = rows === null ? null : classesLeft(rows, member, dayIn(now, zone));
  const look = rows === null ? null : lookOf(rows, member);
  const rowStatus = RECORD_OF_ROW[String(member["status"])];
  // Its refund is a row of the app's own, so the app's right decides: Adminium's own answer is about refunds it keeps itself.
  const { front, more } = panelActions({ ...panel, mayRefund: data.sales !== null && data.sales !== undefined });
  // Upgrade now sits beside Change plan: right after it when that is under More too.
  const menu = [...front.slice(3), ...more];
  if (menu.includes("change") && menu.includes("upgrade")) menu.splice(menu.indexOf("change") + 1, 0, ...menu.splice(menu.indexOf("upgrade"), 1));
  const open = (sheet: MemberSheet) => openSheet({ kind: "member", sheet, memberId: member.id });
  const day = (value: string | null) => <Fig>{value === null ? "—" : fmt.day(value)}</Fig>;
  const lines: ReactNode[] = [];
  if ((chip === "active" || chip === "pausing" || chip === "past_due") && m.paidThrough !== null) {
    lines.push(<Line key="paid" icon={<CalendarCheck size={15} aria-hidden="true" />}>{t("member.paidThrough")} {day(m.paidThrough)}</Line>);
  }
  if (chip === "active" && m.renewsOn !== null) {
    lines.push(
      <Line key="renews" icon={<RefreshCw size={15} aria-hidden="true" />}>
        {t("member.renews")} {day(m.renewsOn)} · <Fig>{fmt.money(m.priceAmount)}</Fig> · {way}
      </Line>,
    );
  }
  if (panel.plan !== null && Number(panel.plan.amount) !== Number(m.priceAmount) && chip !== "ended") {
    lines.push(
      <Line key="kept" icon={<Tag size={15} aria-hidden="true" />}>
        {t("member.keeps", { kept: fmt.money(m.priceAmount), now: fmt.money(panel.plan.amount) })}
      </Line>,
    );
  }
  const offer = panel.priceOffer ?? null;
  if (offer !== null && chip !== "ended" && (offer.acceptedAt === null || m.priceMoveFrom !== null)) {
    lines.push(
      <Line key="offer" icon={<Tag size={15} aria-hidden="true" />}>
        {offer.acceptedAt === null
          ? t("member.offerWaiting", { amt: fmt.money(offer.amount), day: fmt.day(offer.offeredAt), name: firstName(name) || name })
          : t("member.offerAccepted", { amt: fmt.money(offer.amount), day: fmt.day(offer.acceptedAt), from: fmt.day(m.priceMoveFrom ?? offer.movesFrom) })}
      </Line>,
    );
  }
  if (next !== null) {
    lines.push(
      <Line key="next" icon={<ArrowRight size={15} className="lm-flip" aria-hidden="true" />}>
        {m.renewsOn === null ? t("member.nextPlan", { plan: next }) : t("member.nextPlanFrom", { plan: next, day: fmt.day(m.renewsOn) })}
      </Line>,
    );
  }
  if (chip === "past_due") {
    const failed = panel.periods.find((p) => p.state === "failed");
    const grace = m.graceEndsAt ?? null;
    lines.push(
      <Line key="due" icon={<CircleAlert size={15} aria-hidden="true" />}>
        {grace === null
          ? t("member.pastDueLine")
          : failed === undefined
            ? t("member.pastDueGrace", { grace: fmt.day(dayIn(grace, zone)) })
            : t("member.pastDueGraceOn", { day: fmt.day(dayIn(failed.startsAt, zone)), grace: fmt.day(dayIn(grace, zone)) })}
      </Line>,
    );
  }
  if (chip === "trial" && m.trialEndsAt !== null) {
    lines.push(
      <Line key="trial" icon={<Hourglass size={15} aria-hidden="true" />}>
        {t("member.trialEnds")} <Fig>{fmt.dayTime(m.trialEndsAt)}</Fig> · {m.way === "trial" ? t("member.noCardYet") : t("member.firstCharge", { amt: fmt.money(m.priceAmount), way })}
      </Line>,
    );
  }
  if (chip === "ending") lines.push(<Line key="ends" icon={<CalendarX size={15} aria-hidden="true" />}>{t("member.ends")} {day(m.paidThrough ?? m.renewsOn)}</Line>);
  if (chip === "lapsed") lines.push(<Line key="lapsed" icon={<CircleX size={15} aria-hidden="true" />}>{t("member.lapsedLine")}</Line>);
  if (chip === "pausing" && m.pauseFrom !== null) lines.push(<Line key="pausing" icon={<CirclePause size={15} aria-hidden="true" />}>{t("member.pauseFrom", { day: fmt.day(m.pauseFrom) })}</Line>);
  if (chip === "paused") lines.push(<Line key="paused" icon={<CirclePause size={15} aria-hidden="true" />}>{m.pauseFrom === null ? t("member.pausedLine") : t("member.pausedSince", { day: fmt.day(m.pauseFrom) })}</Line>);
  if (chip === "ended") lines.push(<Line key="ended" icon={<CalendarX size={15} aria-hidden="true" />}>{t("member.ended")} {day(m.endedAt)}</Line>);
  if (left !== null && chip !== "ended") {
    lines.push(
      <Line key="left" icon={<Ticket size={15} aria-hidden="true" />}>
        {left.kind === "unlimited" ? t("member.unlimitedLine") : left.until === null ? t("member.classesLeft", { left: String(left.left), total: String(left.total) }) : t("member.classesLeftUntil", { left: String(left.left), total: String(left.total), day: fmt.day(left.until) })}
      </Line>,
    );
  }
  return (
    <section className="lm-card lm-member-panel" aria-labelledby="lm-member-panel-h">
      {m.mode === "test" && (
        <div role="note" className="lm-member-test">
          <FlaskConical size={14} aria-hidden="true" />
          {t("member.test")}
        </div>
      )}
      <div className="lm-member-panel-body">
        <div className="lm-member-panel-top">
          <h2 id="lm-member-panel-h" className="lm-eyebrow">{t("member.panel")}</h2>
          <span className="lm-muted-sm">{t("member.record")}</span>
        </div>
        <div className="lm-member-plan">
          <strong dir="auto">{planName}</strong>
          <span role="status"><Chip tone={chipTone(chip)}>{t(chipWord(chip))}</Chip></span>
        </div>
        {rowStatus !== undefined && rowStatus !== m.status && (
          <Notice tone="info" icon={<Info size={15} aria-hidden="true" />}>
            {t("member.differs", { row: t(chipWord(chipOfRow(member))), record: t(chipWord(chip)) })}
          </Notice>
        )}
        {m.signupOpen && (
          <Notice tone="info" icon={<Clock size={15} aria-hidden="true" />}>
            {m.signupExpiresAt === null || m.signupExpiresAt === undefined ? t("member.signupOpen", { name }) : t("member.signupOpenUntil", { name, day: fmt.dayTime(m.signupExpiresAt) })}
          </Notice>
        )}
        {look !== null && look !== "pastDue" && <Notice tone="warn" icon={<Flag size={15} aria-hidden="true" />}>{t(LOOK_WORD[look])}</Notice>}
        <div className="lm-member-lines">{lines}</div>
        {(front.length > 0 || more.length > 0) && (
          <div className="lm-row-gap">
            {front.slice(0, 3).map((sheet) => (
              <button key={sheet} type="button" className="lm-btn" onClick={() => open(sheet)}>
                {ACTION_ICON[sheet]}
                {actionWord(t, sheet, panel, now)}
              </button>
            ))}
            {menu.length > 0 && <MoreMenu items={menu} word={(sheet) => actionWord(t, sheet, panel, now)} onPick={open} />}
          </div>
        )}
        <div className="lm-stack-col lm-gap-8">
          <h3 className="lm-member-h3">{t("member.periods")}</h3>
          <PeriodRows panel={panel} rows={rows} fmt={fmt} t={t} zone={zone} />
        </div>
      </div>
    </section>
  );
}

/** A client's "Membership" line: the plan, the chip, and a link to the member. */
export function MembershipLine({ customer }: { customer: Row }) {
  const data = useData();
  const t = useDeskT();
  const rows = data.members;
  if (rows === null || rows === undefined || rows.on === false) return null;
  const member = membershipOf(rows, customer.id);
  if (member === undefined) return null;
  const chip = chipOfRow(member);
  return (
    <div className="lm-member-link">
      <BadgeCheck size={17} aria-hidden="true" />
      <span className="lm-grow">
        <strong>{t("member.panel")}</strong>
        <small dir="auto">{text(member["plan_name"])}</small>
      </span>
      <Chip tone={chipTone(chip)}>{t(chipWord(chip))}</Chip>
      <button type="button" className="lm-link" onClick={() => openMember(member.id)}>
        {t("member.open")}
      </button>
    </div>
  );
}
