/**
 * YOUR MEMBERSHIP (`/membership`), the account's second tab: the plan, its chip, what is paid and when it renews, the
 * classes left this period with Book a class, the last three payments, and the actions in their order (Upgrade,
 * Change plan from your next renewal, Change card, Cancel, Withdraw), each only where Adminium allows it. A membership
 * not in use shows one sentence and one action in place of its classes.
 *
 * It is also where the payment service's page sends a person back: the page reads the membership again and says how
 * it went (checking, welcome, the bank confirming, didn't finish, the sign-up page closed; an upgrade done or not).
 */
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { A, useApp } from "../app.tsx";
import type { Held } from "../door.ts";
import { dayOf, fmtDay } from "../format.ts";
import type { PublicMembership, PublicMembershipPreview } from "../memberships/api.ts";
import type { Payment, Plan } from "../memberships/door.ts";
import { AccountTabs, Amount, BackCard, Chip, Day, perOf, planMoney, said } from "../memberships/parts.tsx";
import {
  actionsOf,
  backFrom,
  changesFor,
  classesOf,
  dayAt,
  forgetSent,
  keepSent,
  lastDayOf,
  paidByPaypal,
  minimumTermEnd,
  priceOfferOf,
  renewalPriceOf,
  sentOf,
  shownMembership,
  stateLineOf,
  sumMoney,
  upgradesFor,
  type Back,
  type MemberAction,
  type Sent,
  type StateLine,
} from "../memberships/state.ts";
import { Icon, useTrap } from "../parts.tsx";
import type { Word } from "../words/index.ts";

/** How many times a sign-up still waiting is read again, and how long apart, before the page says the bank is confirming. */
const REREADS = 2;
const REREAD_MS = 1500;
/** How many days before a trial ends Adminium reminds the member. */
const TRIAL_REMINDER_DAYS = 3;

export default function Membership() {
  const { t, door, me, go, members, route, now } = useApp();
  const [sent] = useState<Sent | null>(() => sentOf(now()));
  const left = route.query.get("left") === "1";
  const [back, setBack] = useState<Back | "checking" | null>(sent === null ? null : "checking");
  const [held, setHeld] = useState<Held>({ packs: [], cards: [] });

  useEffect(() => {
    if (!door.signedIn()) go("/sign-in?next=%2Fmembership", { replace: true });
  }, [door, go]);

  useEffect(() => {
    if (!door.signedIn()) return;
    door
      .held()
      .then(setHeld)
      .catch(() => undefined);
  }, [door]);

  // Back from the payment service's page: read again until Adminium has heard from it, a few times at most.
  useEffect(() => {
    if (sent === null || !door.signedIn()) return;
    let on = true;
    void (async () => {
      let answer = await members.rereadMine();
      for (let i = 0; i < REREADS && on && !left && answer !== null && backFrom(sent, answer.memberships, left) === "confirming"; i++) {
        await new Promise((r) => setTimeout(r, REREAD_MS));
        answer = await members.rereadMine();
      }
      if (!on) return;
      setBack(answer === null ? null : backFrom(sent, answer.memberships, left));
      // Said once: the next visit shows the membership as it is.
      if (answer !== null) forgetSent();
    })();
    return () => {
      on = false;
    };
    // Once, on coming back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (me === null || (members.mine === null && !members.mineFailed) || members.state === "reading") {
    if (back === "checking") return <BackCard tone="" icon="loader-circle" title={t("mb.checking")} />;
    return (
      <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 880 }} aria-busy="true" aria-label={t("loading")}>
        <div className="lm-skel" style={{ height: 320, borderRadius: "calc(var(--radius-card) + 2px)" }} />
      </main>
    );
  }
  if (back !== null && sent !== null) return <BackFrom back={back} sent={sent} held={held} onDone={() => setBack(null)} />;
  if (members.mine === null) {
    return (
      <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 880, paddingBlock: "clamp(24px,4cqi,44px)" }}>
        <div role="alert" className="lm-note danger">
          <Icon name="circle-alert" size={16} />
          <span style={{ flex: 1 }}>{t("somethingWrong")}</span>
          <button type="button" className="lm-btn mid" onClick={() => void members.rereadMine()}>
            {t("tryAgain")}
          </button>
        </div>
      </main>
    );
  }
  return <Yours held={held} />;
}

// ── coming back ───────────────────────────────────────────────────────────

function BackFrom({ back, sent, held, onDone }: { back: Back | "checking"; sent: Sent; held: Held; onDone: () => void }) {
  const app = useApp();
  const { t, go, members, clock, now } = app;
  const plans = members.offer?.plans ?? [];
  const list = members.mine?.memberships ?? [];
  const m = list.find((one) => one.id === sent.id) ?? list.find((one) => one.plan === sent.plan) ?? null;
  const plan = plans.find((p) => p.key === (m?.plan ?? sent.plan));
  const again = () => go(`/plans?join=${encodeURIComponent(sent.plan)}`);
  const today = dayOf(clock, new Date(now()).toISOString());
  switch (back) {
    case "checking":
      return <BackCard tone="" icon="loader-circle" title={t("mb.checking")} />;
    case "confirming":
      return <BackCard tone="warn" icon="hourglass" title={t("confirming")} sub={t("mb.confirmingSub")} />;
    case "unfinished":
      return (
        <BackCard tone="danger" icon="circle-x" title={t("failed")}>
          <button type="button" className="lm-btn primary" onClick={again}>
            {t("tryAgain")}
          </button>
        </BackCard>
      );
    case "closed":
      return (
        <BackCard tone="mute" icon="clock" title={t("mb.closed")}>
          <button type="button" className="lm-btn primary" onClick={again}>
            {t("mb.startAgain")}
          </button>
        </BackCard>
      );
    case "notThrough":
      return (
        <BackCard tone="danger" icon="circle-x" title={t("mb.upNot", { plan: plans.find((p) => p.key === sent.from)?.name ?? "" })}>
          <button type="button" className="lm-btn primary" onClick={onDone}>
            {t("tryAgain")}
          </button>
        </BackCard>
      );
    case "upgraded": {
      const classes = plan === undefined ? null : classesOf(held.packs, plan, today);
      return (
        <BackCard
          tone="pos"
          icon="circle-check"
          title={t("mb.upDone", { plan: plan?.name ?? "" })}
          rows={[
            ...(sent.paid === undefined || plan === undefined ? [] : [{ label: t("mb.paidToday"), value: <Amount>{planMoney(app, plan.currency, sent.paid)}</Amount> }]),
            ...(classes === null ? [] : [{ label: t("mb.classesLeftLabel"), value: said(t("mb.leftUntil", { n: classes.left }), { day: <Day day={classes.until} /> }) }]),
            ...(plan === undefined || m === null || m.renewsAt === null ? [] : [{ label: t("mb.fromDay", { day: fmtDay(clock, dayAt(clock, m.renewsAt)!) }), value: said(t("mb.amtPer"), { amt: <Amount>{planMoney(app, plan.currency, plan.amount)}</Amount>, per: perOf(t, plan) }) }]),
          ]}
        >
          <button type="button" className="lm-btn" onClick={onDone}>
            {t("mb.seeMembership")}
          </button>
        </BackCard>
      );
    }
    case "welcome": {
      if (m === null || plan === undefined) return <BackCard tone="pos" icon="circle-check" title={t("mb.welcome")} />;
      if (m.status === "trialing") {
        const ends = dayAt(clock, m.trialEndsAt);
        const card = m.way === "provider";
        return (
          <BackCard
            tone="pos"
            icon="circle-check"
            title={t("mb.trialStarted")}
            sub={card ? said(t("mb.nothingUntil"), { day: <Day day={ends} /> }) : said(t("mb.trialEnds", { n: TRIAL_REMINDER_DAYS }), { day: <Day day={ends} /> })}
            rows={[
              { label: t("mb.plan"), value: plan.name },
              ...(!card && plan.credits !== null && members.offer?.ways.trialCredits !== true ? [{ label: t("mb.classes"), value: t("mb.noFreeClasses") }] : []),
            ]}
          >
            {card ? null : (
              <A to="/book" className="lm-btn primary">
                {t("mb.seeTimetable")}
              </A>
            )}
          </BackCard>
        );
      }
      return (
        <BackCard
          tone="pos"
          icon="circle-check"
          title={t("mb.welcome")}
          rows={[
            { label: t("mb.plan"), value: plan.name },
            ...(m.renewsAt === null ? [] : [{ label: t("mb.firstRenewal"), value: <><Day day={dayAt(clock, m.renewsAt)} /> · <Amount>{planMoney(app, plan.currency, plan.amount)}</Amount></> }]),
            ...(plan.credits === null ? [] : [{ label: t("mb.classesThis"), value: <Amount>{String(plan.credits)}</Amount> }]),
          ]}
        >
          <A to="/book" className="lm-btn primary">
            <Icon name="calendar-plus" size={16} />
            {t("mb.bookClass")}
          </A>
        </BackCard>
      );
    }
    default:
      return null;
  }
}

// ── the membership ────────────────────────────────────────────────────────

type Sheet = { kind: "upgrade" | "change" | "cancel" | "keep" | "price"; m: PublicMembership } | null;

function Yours({ held }: { held: Held }) {
  const app = useApp();
  const { t, me, members } = app;
  const list = useMemo(() => members.mine?.memberships ?? [], [members.mine]);
  const shown = shownMembership(list);
  const others = list.filter((m) => m !== shown);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (shown === null || members.door === null) return;
    let on = true;
    void members.door
      .payments(shown)
      .then((list) => on && setPayments(list))
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [shown, members.door]);

  return (
    <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 880, paddingBlock: "clamp(24px,4cqi,44px)" }}>
      <h1 className="lm-title">{t("mb.account")}</h1>
      <p className="lm-muted" style={{ marginTop: 6, marginBottom: 18, fontSize: "calc(var(--text-md) + 0.5px)" }}>
        {`${String(me?.["name"] ?? "")} · ${String(me?.["email"] ?? "")}`}
      </p>
      <AccountTabs on="membership" />
      {problem === null ? null : (
        <div role="alert" className="lm-note danger" style={{ marginBottom: 16 }}>
          <Icon name="circle-alert" size={16} />
          {problem}
        </div>
      )}
      {shown === null ? (
        <section className="lm-card lm-mb-card lm-mb-none">
          <p>{t("mb.noneYet")}</p>
          {members.state === "on" ? (
            <A to="/plans" className="lm-btn primary">
              {t("mb.seePlans")}
            </A>
          ) : null}
        </section>
      ) : (
        <div className="lm-mb-grid">
          <div className="lm-col" style={{ gap: 18 }}>
            <MemberCard m={shown} held={held} onSheet={setSheet} onProblem={setProblem} />
            <Actions m={shown} onSheet={setSheet} onProblem={setProblem} />
            {others.map((m) => (
              <Fragment key={m.id}>
                <MemberCard m={m} held={held} onSheet={setSheet} onProblem={setProblem} />
                <Actions m={m} onSheet={setSheet} onProblem={setProblem} />
              </Fragment>
            ))}
          </div>
          {payments.length > 0 ? <LastPayments m={shown} payments={payments.slice(0, 3)} /> : null}
        </div>
      )}
      {sheet === null ? null : <MemberSheet sheet={sheet} payments={sheet.m === shown ? payments : []} held={held} onClose={() => setSheet(null)} onProblem={setProblem} />}
    </main>
  );
}

/** The payment service's page, for a change only it can make: remembered for the way back. */
function useHandOff() {
  const { now } = useApp();
  return useCallback(
    (url: string | null, sent: Omit<Sent, "url" | "at">): boolean => {
      if (url === null) return false;
      keepSent({ ...sent, url, at: now() });
      window.location.assign(url);
      return true;
    },
    [now],
  );
}

const STATE_ICON: Record<StateLine["kind"], string> = { pastDue: "circle-alert", lapsed: "circle-pause", ending: "calendar-x", paused: "circle-pause", trial: "hourglass", due: "mail", ended: "calendar-x", pending: "clock" };
const STATE_TONE: Record<StateLine["kind"], string> = { pastDue: "warn", lapsed: "danger", ending: "warn", paused: "", trial: "info", due: "info", ended: "", pending: "" };

function MemberCard({ m, held, onSheet, onProblem }: { m: PublicMembership; held: Held; onSheet: (s: Sheet) => void; onProblem: (p: string | null) => void }) {
  const app = useApp();
  const { t, clock, now, members, go, locale, toast } = app;
  const handOff = useHandOff();
  const plan = members.offer?.plans.find((p) => p.key === m.plan);
  const name = plan?.name ?? t("mb.tab");
  const line = stateLineOf(m);
  const today = dayOf(clock, new Date(now()).toISOString());
  const classes = plan === undefined ? null : classesOf(held.packs, plan, today);
  const next = m.nextPlan === null ? null : members.offer?.plans.find((p) => p.key === m.nextPlan);
  const amount = plan === undefined ? null : planMoney(app, plan.currency, sumMoney(...Array.from({ length: m.quantity }, () => renewalPriceOf(m, plan))));
  const [busy, setBusy] = useState(false);
  const offer = priceOfferOf(m, members.door?.acceptPrice !== undefined);
  const times = (sum: string) => sumMoney(...Array.from({ length: m.quantity }, () => sum));

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    onProblem(null);
    try {
      await work();
    } catch {
      onProblem(t("somethingWrong"));
    } finally {
      setBusy(false);
    }
  };
  const door = members.door!;
  const act: Record<NonNullable<StateLine["action"]>, { word: Word; icon?: string; amt?: string; go: () => void }> = {
    card: { word: "mb.changeCard", icon: "credit-card", go: () => void run(async () => void handOff((await door.manage(m.id, { locale })).url, { id: m.id, plan: m.plan, kind: "card" })) },
    pay: { word: line?.kind === "lapsed" ? "mb.payBack" : "mb.payNow", icon: "lock", ...(line?.kind === "due" && amount !== null ? { amt: amount } : {}), go: () => void run(async () => void handOff((await door.pay(m.id)).url, { id: m.id, plan: m.plan, kind: "pay" })) },
    keep: {
      word: "mb.keep",
      go: () =>
        paidByPaypal(m)
          ? onSheet({ kind: "keep", m })
          : void run(async () => {
              const { url } = await door.undoCancel(m.id);
              if (handOff(url, { id: m.id, plan: m.plan, kind: "keep" })) return;
              await members.rereadMine();
              toast(t("mb.kept"));
            }),
    },
    join: { word: "mb.joinNow", go: () => go(`/plans?join=${encodeURIComponent(m.plan)}&from=${encodeURIComponent(m.id)}`) },
    again: { word: m.status === "pending" ? "mb.startAgain" : "mb.joinAgain", go: () => go(m.status === "pending" ? `/plans?join=${encodeURIComponent(m.plan)}` : "/plans") },
  };

  const sentence = (kind: StateLine["kind"]): ReactNode => {
    switch (kind) {
      case "pastDue":
        return t("mb.st.pastDue");
      case "lapsed":
        return t("mb.st.lapsed");
      case "ending":
        return said(t("mb.st.ending"), { day: <Day day={lastDayOf(clock, m.endsAt ?? m.paidThrough)} /> });
      case "paused":
        return t("mb.st.paused");
      case "trial":
        return said(t("mb.st.trial"), { day: <Day day={dayAt(clock, m.trialEndsAt)} /> });
      case "due":
        return said(t("mb.st.due"), { day: <Day day={dayAt(clock, m.renewsAt)} /> });
      case "ended":
        return said(t("mb.st.ended"), { day: <Day day={dayAt(clock, m.endsAt)} /> });
      case "pending":
        return t("mb.st.pending");
    }
  };

  const usage = line === null || line.kind === "due";
  return (
    <section className="lm-card lm-mb-card" aria-labelledby={`lm-mb-${m.id}`}>
      <div className="lm-mb-head">
        <h2 id={`lm-mb-${m.id}`}>{name}</h2>
        <Chip m={m} />
      </div>
      {usage && m.paidThrough !== null ? <p className="lm-mb-line">{said(t("mb.paidThrough"), { day: <Day day={dayAt(clock, m.paidThrough)} /> })}</p> : null}
      {line === null && m.renewsAt !== null && amount !== null ? <p className="lm-mb-line">{said(t("mb.renewsOn"), { day: <Day day={dayAt(clock, m.renewsAt)} />, amt: <Amount>{amount}</Amount> })}</p> : null}
      {next != null && line === null ? (
        <p className="lm-note info">
          <Icon name="arrow-right" size={16} />
          <span>{said(t(paidByPaypal(m) ? "mb.nextPlanPaypal" : "mb.nextPlan", { plan: next.name }), { day: <Day day={dayAt(clock, m.renewsAt)} /> })}</span>
        </p>
      ) : null}
      {offer === null ? null : (
        <div className="lm-note info lm-mb-offer">
          <Icon name="info" size={16} />
          <span style={{ flex: 1 }}>
            {said(t("mb.priceOffer", { plan: name }), {
              amt: <Amount strong>{planMoney(app, offer.currency, times(offer.amount))}</Amount>,
              previous: <Amount>{planMoney(app, offer.currency, times(offer.previous))}</Amount>,
              day: <Day day={dayAt(clock, offer.from)} />,
            })}
          </span>
          <button type="button" className="lm-btn mid" onClick={() => onSheet({ kind: "price", m })}>
            {t("mb.acceptPrice")}
          </button>
        </div>
      )}
      {line === null ? null : (
        <p className={`lm-note ${STATE_TONE[line.kind]}`}>
          <Icon name={STATE_ICON[line.kind]} size={16} />
          <span>{sentence(line.kind)}</span>
        </p>
      )}
      {line === null && classes !== null ? <Classes left={classes.left} total={classes.total} until={classes.until} period={plan!.period} /> : null}
      {line === null && m.current ? (
        <div className="lm-row-actions">
          <A to="/book" className="lm-btn primary">
            <Icon name="calendar-plus" size={16} />
            {t("mb.bookClass")}
          </A>
        </div>
      ) : null}
      {line !== null && line.action !== null ? (
        <div className="lm-row-actions">
          <button type="button" className="lm-btn primary" aria-busy={busy || undefined} disabled={busy} onClick={act[line.action].go}>
            {act[line.action].icon === undefined ? null : <Icon name={act[line.action].icon!} size={15} />}
            {act[line.action].amt === undefined ? t(act[line.action].word) : t("mb.payNowAmt", { amt: act[line.action].amt! })}
          </button>
        </div>
      ) : null}
    </section>
  );
}

const LEFT: Record<Plan["period"], Word> = { day: "mb.left.day", week: "mb.left.week", month: "mb.left.month", year: "mb.left.year" };

/** The classes left this period: a bar, and the sentence with the period's last day. */
function Classes({ left, total, until, period }: { left: number; total: number; until: string | null; period: Plan["period"] }) {
  const { t } = useApp();
  return (
    <div className="lm-mb-classes">
      <div className="lm-mb-classes-head">
        <span>{t("mb.classes")}</span>
        <span className="lm-mono6">{t("mb.ofLeft", { left, n: total })}</span>
      </div>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={left} aria-label={t("mb.ofLeft", { left, n: total })} className="lm-mb-bar">
        <span style={{ width: `${total > 0 ? Math.round((left / total) * 100) : 0}%` }} />
      </div>
      <span className="lm-muted lm-mb-sub">{said(t(LEFT[period], { left, n: total }), { day: <Day day={until} /> })}</span>
    </div>
  );
}

const ACTION: Record<MemberAction, { word: Word; icon: string }> = {
  upgrade: { word: "mb.upgrade", icon: "sparkles" },
  change: { word: "mb.changePlan", icon: "repeat" },
  card: { word: "mb.changeCard", icon: "credit-card" },
  cancel: { word: "mb.cancel", icon: "calendar-x" },
  withdraw: { word: "mb.withdraw", icon: "undo-2" },
};

/** "Change your membership": the actions in their order, Cancel and Withdraw apart. */
function Actions({ m, onSheet, onProblem }: { m: PublicMembership; onSheet: (s: Sheet) => void; onProblem: (p: string | null) => void }) {
  const { t, members, go, locale } = useApp();
  const handOff = useHandOff();
  // Whatever Adminium offers shows here, in every state it offers something (a trial and a payment behind can be
  // cancelled), except the one action the state line above already carries.
  const line = stateLineOf(m);
  if (line !== null && (line.kind === "ended" || line.kind === "pending")) return null;
  const actions = actionsOf(m, members.offer?.plans ?? []).filter((a) => !(a === "card" && line?.action === "card"));
  if (actions.length === 0) return null;
  const press = (a: MemberAction) => {
    if (a === "upgrade" || a === "change" || a === "cancel") onSheet({ kind: a, m });
    else if (a === "withdraw") go(`/withdraw?membership=${encodeURIComponent(m.id)}`);
    else {
      onProblem(null);
      members
        .door!.manage(m.id, { locale })
        .then(({ url }) => handOff(url, { id: m.id, plan: m.plan, kind: "card" }))
        .catch(() => onProblem(t("somethingWrong")));
    }
  };
  const button = (a: MemberAction) => (
    <button key={a} type="button" className={`lm-btn${a === "cancel" ? " danger-text" : ""}`} onClick={() => press(a)}>
      <Icon name={ACTION[a].icon} size={15} />
      {t(ACTION[a].word)}
    </button>
  );
  const first = actions.filter((a) => a === "upgrade" || a === "change" || a === "card");
  const last = actions.filter((a) => a === "cancel" || a === "withdraw");
  return (
    <section className="lm-card lm-mb-actions" aria-labelledby={`lm-mb-change-${m.id}`}>
      <h2 id={`lm-mb-change-${m.id}`} className="lm-eyebrow">
        {t("mb.changeYours")}
      </h2>
      {first.length > 0 ? <div className="lm-row-actions">{first.map(button)}</div> : null}
      {last.length > 0 ? <div className={`lm-row-actions${first.length > 0 ? " lm-mb-apart" : ""}`}>{last.map(button)}</div> : null}
      {actions.includes("card") || paidByPaypal(m) ? <span className="lm-muted lm-mb-sub">{t("mb.cardNote")}</span> : null}
    </section>
  );
}

function LastPayments({ m, payments }: { m: PublicMembership; payments: Payment[] }) {
  const app = useApp();
  const { t, members } = app;
  const plan = members.offer?.plans.find((p) => p.key === m.plan);
  return (
    <section aria-labelledby="lm-mb-paid">
      <h2 id="lm-mb-paid" className="lm-eyebrow" style={{ marginBottom: 10 }}>
        {t("mb.lastPayments")}
      </h2>
      <ul className="lm-card lm-mb-pays">
        {payments.map((p) => (
          <li key={p.code}>
            <span className="lm-col" style={{ gap: 2, minWidth: 0 }}>
              <Day day={p.startsOn} />
              <span className="lm-muted lm-mb-sub">
                {plan?.name ?? ""}
                {" · "}
                <bdi dir="ltr" className="lm-mono">
                  {p.code}
                </bdi>
                {p.state === "due" ? ` · ${t("mb.payDue")}` : p.state === "refunded" ? ` · ${t("mb.payRefunded")}` : ""}
              </span>
            </span>
            <Amount strong>{plan === undefined ? p.amount : planMoney(app, plan.currency, p.amount)}</Amount>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── the sheets: upgrade, change from the next renewal, cancel, keep on PayPal ─

function MemberSheet({ sheet, payments, held, onClose, onProblem }: { sheet: NonNullable<Sheet>; payments: Payment[]; held: Held; onClose: () => void; onProblem: (p: string | null) => void }) {
  const app = useApp();
  const { t, members, clock, now, locale, toast } = app;
  const handOff = useHandOff();
  const box = useTrap(onClose);
  const { m } = sheet;
  const plans = members.offer?.plans ?? [];
  const plan = plans.find((p) => p.key === m.plan);
  const choices = sheet.kind === "upgrade" ? upgradesFor(plans, m) : sheet.kind === "change" ? changesFor(plans, m) : [];
  const [to, setTo] = useState<string | null>(choices[0]?.key ?? null);
  const [preview, setPreview] = useState<PublicMembershipPreview | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const door = members.door!;
  const target = plans.find((p) => p.key === to);
  const today = dayOf(clock, new Date(now()).toISOString());
  const asked = useRef<string | null>(null);

  // The upgrade's figure, asked before the member confirms.
  useEffect(() => {
    if (sheet.kind !== "upgrade" || to === null) return;
    asked.current = to;
    setPreview(null);
    setPreviewFailed(false);
    door
      .preview(m.id, to)
      .then((answer) => asked.current === to && setPreview(answer))
      .catch(() => asked.current === to && setPreviewFailed(true));
  }, [sheet.kind, to, door, m.id]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setFailed(null);
    onProblem(null);
    try {
      await work();
    } catch {
      setFailed(sheet.kind === "upgrade" ? t("mb.upNot", { plan: plan?.name ?? "" }) : t("somethingWrong"));
    } finally {
      setBusy(false);
    }
  };

  const renews = dayAt(clock, m.renewsAt ?? m.paidThrough);
  const ends = dayAt(clock, m.paidThrough ?? m.renewsAt);
  // Adminium says when a cancel takes effect; an older one does not, and the minimum term is read from the payments.
  const takesOn = m.cancelTakesAt === undefined || m.cancelTakesAt === null ? null : lastDayOf(clock, m.cancelTakesAt);
  const paidOn = lastDayOf(clock, m.paidThrough);
  const minEnd = sheet.kind !== "cancel" ? null : m.cancelTakesAt !== undefined ? (takesOn !== null && (paidOn === null || takesOn > paidOn) ? takesOn : null) : minimumTermEnd(plan, payments, paidOn);
  const classes = plan === undefined ? null : classesOf(held.packs, plan, today);
  let title = "";
  let body: ReactNode = null;
  let keep: { word: string; go: () => void } = { word: t("mb.notNow"), go: onClose };
  let go: { word: ReactNode; danger?: boolean; go: () => void; off?: boolean } | null = null;

  if (sheet.kind === "upgrade" && target !== undefined && plan !== undefined) {
    const paypal = paidByPaypal(m);
    title = paypal ? t("mb.upTitlePaypal") : t("mb.upTitle");
    const more = target.credits !== null && plan.credits !== null ? target.credits - plan.credits : null;
    body = (
      <>
        <Choices plans={choices} to={to} onTo={setTo} />
        {paypal ? (
          <p>{t("mb.upPaypal")}</p>
        ) : preview !== null ? (
          <p>
            {said(t(plan.period === "month" && plan.periodCount === 1 ? "mb.upPayMonth" : "mb.upPay"), {
              amt: <Amount strong>{planMoney(app, preview.currency, preview.amount)}</Amount>,
              then: <Amount>{planMoney(app, preview.currency, preview.then)}</Amount>,
              per: perOf(t, target),
              day: <Day day={renews} />,
            })}
            {more !== null && more > 0 && classes !== null ? <> {said(t("mb.upMore", { n: more, left: classes.left + more }), { day: <Day day={classes.until} /> })}</> : null}
          </p>
        ) : previewFailed ? (
          <p role="alert" className="lm-note warn">
            <Icon name="circle-alert" size={16} />
            <span>{t("somethingWrong")}</span>
          </p>
        ) : (
          <div className="lm-skel" style={{ height: 44 }} aria-label={t("loading")} />
        )}
        <p className="lm-muted lm-mb-sub">{t("mb.upOnly")}</p>
      </>
    );
    keep = { word: t("mb.keepPlan", { plan: plan.name }), go: onClose };
    go = {
      word: paypal ? (
        t("mb.approvePaypal")
      ) : (
        <>
          <Icon name="lock" size={15} />
          {t("mb.upGo")}
        </>
      ),
      off: !paypal && preview === null,
      go: () =>
        void run(async () => {
          const { url } = await door.change(m.id, target.key, "now");
          if (handOff(url, { id: m.id, plan: target.key, kind: "upgrade", from: plan.key, ...(preview === null ? {} : { paid: preview.amount }) })) return;
          await members.rereadMine();
          onClose();
          toast(t("mb.upDone", { plan: target.name }));
        }),
    };
  } else if (sheet.kind === "change" && target !== undefined) {
    title = t("mb.changePlan");
    body = (
      <>
        <Choices plans={choices} to={to} onTo={setTo} />
        <p>{said(t("mb.changeLine"), { day: <Day day={renews} />, amt: <Amount>{planMoney(app, target.currency, target.amount)}</Amount>, per: perOf(t, target) })}</p>
      </>
    );
    keep = { word: t("mb.keepPlan", { plan: plan?.name ?? "" }), go: onClose };
    go = {
      word: said(t("mb.changeFrom"), { day: <Day day={renews} /> }),
      go: () =>
        void run(async () => {
          const { url } = await door.change(m.id, target.key, "renewal");
          if (handOff(url, { id: m.id, plan: target.key, kind: "change" })) return;
          await members.rereadMine();
          onClose();
          toast(t("mb.changed"));
        }),
    };
  } else if (sheet.kind === "cancel" && !cancelled) {
    title = t("mb.cancelTitle");
    const at = minEnd ?? ends;
    body = <p>{minEnd !== null ? said(t("mb.cancelMin"), { day: <Day day={minEnd} /> }) : said(t("mb.cancelEnds"), { day: <Day day={ends} /> })}</p>;
    keep = { word: t("mb.keep"), go: onClose };
    go = {
      word: said(t(minEnd !== null ? "mb.cancelOn" : "mb.cancelFrom"), { day: <Day day={at} /> }),
      danger: true,
      go: () =>
        void run(async () => {
          const { url } = await door.cancel(m.id, { locale });
          if (handOff(url, { id: m.id, plan: m.plan, kind: "card" })) return;
          await members.rereadMine();
          setCancelled(true);
        }),
    };
  } else if (sheet.kind === "cancel" && cancelled) {
    title = t("mb.cancelledTitle");
    body = <p role="status">{said(t("mb.cancelledLine"), { day: <Day day={minEnd ?? ends} /> })}</p>;
    keep = { word: t("close"), go: onClose };
    go = {
      word: (
        <>
          <Icon name="undo-2" size={15} />
          {t("mb.undo")}
        </>
      ),
      go: () =>
        void run(async () => {
          const { url } = await door.undoCancel(m.id);
          if (handOff(url, { id: m.id, plan: m.plan, kind: "keep" })) return;
          await members.rereadMine();
          onClose();
          toast(t("mb.kept"));
        }),
    };
  } else if (sheet.kind === "price" && m.priceOffer != null && door.acceptPrice !== undefined) {
    const offer = m.priceOffer;
    const accept = door.acceptPrice;
    const times = (sum: string) => sumMoney(...Array.from({ length: m.quantity }, () => sum));
    const from = dayAt(clock, offer.from);
    const amt = <Amount strong>{planMoney(app, offer.currency, times(offer.amount))}</Amount>;
    title = t("mb.priceTitle");
    body = (
      <>
        <p>{said(t("mb.priceSheet"), { amt, previous: <Amount>{planMoney(app, offer.currency, times(offer.previous))}</Amount>, day: <Day day={from} /> })}</p>
        <p className="lm-muted lm-mb-sub">{t("mb.priceNoYes")}</p>
      </>
    );
    keep = { word: t("mb.notNow"), go: onClose };
    go = {
      word: said(t("mb.priceGo"), { amt: <Amount>{planMoney(app, offer.currency, times(offer.amount))}</Amount> }),
      go: () => {
        setBusy(true);
        setFailed(null);
        onProblem(null);
        void accept(m.id)
          .then(async () => {
            await members.rereadMine();
            onClose();
            toast(t("mb.priceAccepted", { day: from === null ? "" : fmtDay(clock, from) }));
          })
          .catch(async (error: unknown) => {
            // An offer taken back or overtaken meanwhile: the page shows the membership as it now is.
            if ((error as { code?: unknown } | null)?.code === "PUBLIC_MEMBERSHIP_REFUSED") {
              setFailed(t("mb.priceGone"));
              await members.rereadMine();
            } else setFailed(t("somethingWrong"));
          })
          .finally(() => setBusy(false));
      },
    };
  } else if (sheet.kind === "keep") {
    title = t("mb.keepTitle");
    body = <p>{said(t("mb.keepPaypal"), { day: <Day day={renews} /> })}</p>;
    keep = { word: t("mb.notNow"), go: onClose };
    go = {
      word: t("mb.approvePaypal"),
      go: () =>
        void run(async () => {
          const { url } = await door.undoCancel(m.id);
          if (handOff(url, { id: m.id, plan: m.plan, kind: "keep" })) return;
          await members.rereadMine();
          onClose();
          toast(t("mb.kept"));
        }),
    };
  }

  return (
    <div className="lm-sheet-scrim" onClick={onClose}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="lm-mb-sheet" className="lm-sheet lm-mb-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="lm-sheet-body">
          <h2 id="lm-mb-sheet">{title}</h2>
          {body}
          {failed === null ? null : (
            <p role="alert" className="lm-note danger">
              <Icon name="circle-x" size={16} />
              <span>{failed}</span>
            </p>
          )}
        </div>
        <div className="lm-sheet-actions">
          <button type="button" className="lm-btn" onClick={keep.go}>
            {keep.word}
          </button>
          {go === null ? null : (
            <button type="button" className={`lm-btn ${go.danger === true ? "danger" : "primary"}`} disabled={busy || go.off === true} aria-busy={busy || undefined} onClick={go.go}>
              {go.word}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** The plans a change may go to, one to pick. */
function Choices({ plans, to, onTo }: { plans: Plan[]; to: string | null; onTo: (key: string) => void }) {
  const app = useApp();
  const { t } = app;
  return (
    <div role="radiogroup" aria-label={t("mb.plan")} className="lm-col" style={{ gap: 8 }}>
      {plans.map((p) => (
        <button key={p.key} type="button" role="radio" aria-checked={to === p.key} className="lm-pick" onClick={() => onTo(p.key)}>
          <span className="lm-pick-title" style={{ flex: 1 }}>
            {p.name}
          </span>
          <span className="lm-muted">{said(t("mb.amtPer"), { amt: <Amount>{planMoney(app, p.currency, p.amount)}</Amount>, per: perOf(t, p) })}</span>
          <span aria-hidden="true" className="lm-radio">
            <Icon name="check" size={14} />
          </span>
        </button>
      ))}
    </div>
  );
}
