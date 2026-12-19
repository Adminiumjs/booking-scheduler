/**
 * MEMBERSHIPS: the plans on sale (`/plans`), and joining one (`/plans?join=<plan>`, `&trial=1` for its free trial).
 *
 *   - The plans: each plan's card (what it gives, its price and rhythm, a joining fee, a minimum term, a free trial)
 *     with Join and Start a free trial; signed out, "Sign in to join", which comes back here. A sign-up left open in
 *     another tab is offered again (Continue / Start again). A frame shows the plans as they are, and Join opens in a
 *     new tab: nobody joins inside a frame.
 *   - Joining is three steps in the booking page's stepper: the plan, how to pay (automatically through the studio's
 *     payment service, or by pay link), and the legal step last: the main points directly above the button, the
 *     early-start tick (unticked, required) and the four links, and "Join and pay". The payment service's page takes
 *     the money; coming back lands on Your membership, which says how it went.
 *   - A free trial without a card has no payment step; with "trials need a card" off, the trial asks first: without a
 *     card, or with one (the hand-off, nothing charged until the trial ends).
 *   - A member whose trial runs joins from it (`&from=<membership>`): the same three steps, and Adminium's `join`.
 *   - Each refusal is one line where the button was: already a member, a plan not open to new members, signing up
 *     paused, a trial already had.
 */
import { ContractButton as KitContractButton } from "@adminiumjs/skin-kit/react";
import { useState, type ReactNode } from "react";

import { A, useApp } from "../app.tsx";
import { dayOf } from "../format.ts";
import { AcceptLine, StepsFold, useLegal } from "../legal.tsx";
import { refusalOfMembership, type MembershipRefusal } from "../memberships/api.ts";
import type { Plan } from "../memberships/door.ts";
import { Amount, Day, eachOf, minimumOf, perOf, planMoney, said } from "../memberships/parts.tsx";
import { addPeriods, holdsOne, inTrialsLastDays, keepSent, openSignUp, sentOf, sumMoney } from "../memberships/state.ts";
import { Blank, Err, Icon, Rows } from "../parts.tsx";
import type { Word } from "../words/index.ts";


/**
 * The version of the terms a person accepts by joining: the published one, or "0" for the studio's own texts from its
 * settings, which have none. Adminium takes no sign-up without the person's yes to the terms.
 */
const termsVersion = (published: number | null): string => String(published ?? 0);

export default function Plans() {
  const { members, route, frame } = useApp();
  const join = route.query.get("join");
  if (members.state === "reading" || members.offer === null) return <PlansList loading />;
  // Nobody joins inside a frame: Join there opens this page in a new tab.
  if (join !== null && frame === null) {
    const plan = members.offer.plans.find((p) => p.key === join) ?? null;
    return route.query.get("trial") === "1" ? <Trial plan={plan} /> : <Join plan={plan} from={route.query.get("from")} />;
  }
  return <PlansList />;
}

// ── the plans ─────────────────────────────────────────────────────────────

/** The one line a refusal says, where the button was. */
function RefusalLine({ why }: { why: MembershipRefusal }) {
  const { t } = useApp();
  const line: Record<MembershipRefusal, ReactNode> = {
    "already-a-member": said(t("mb.ref.member"), { link: <A to="/membership">{t("mb.yours")}</A> }),
    "plan-closed": t("mb.ref.closed"),
    paused: t("mb.ref.paused"),
    "trial-used": t("mb.ref.trialUsed"),
    "sign-in": said(t("mb.ref.signIn"), { link: <A to="/sign-in">{t("signIn")}</A> }),
    other: t("somethingWrong"),
  };
  return (
    <p role="alert" className="lm-note warn">
      <Icon name={why === "paused" ? "circle-pause" : why === "trial-used" ? "hourglass" : "circle-alert"} size={16} />
      <span>{line[why]}</span>
    </p>
  );
}

function PlansList({ loading = false }: { loading?: boolean }) {
  const app = useApp();
  const { t, members, studio, now, go } = app;
  const plans = members.offer?.plans ?? [];
  const open = openSignUp(members.mine?.memberships ?? []);
  const sent = open === null ? null : sentOf(now());
  const allMonthly = plans.every((p) => p.period === "month" && p.periodCount === 1);
  return (
    <main id="lm-main" className="lm-narrow-page lm-plans-page" style={{ maxWidth: 1180, paddingBlock: "clamp(24px,5cqi,56px)" }}>
      {open !== null ? (
        <div role="status" className="lm-note info lm-plans-open">
          <Icon name="info" size={16} />
          <span style={{ flex: 1 }}>{t("mb.openTab")}</span>
          <span className="lm-row-actions">
            <button type="button" className="lm-btn primary mid" onClick={() => (sent !== null && sent.url !== null ? window.location.assign(sent.url) : go("/membership"))}>
              {t("mb.continue")}
            </button>
            <button type="button" className="lm-btn mid" onClick={() => go(`/plans?join=${encodeURIComponent(open.plan)}`)}>
              {t("mb.startAgain")}
            </button>
          </span>
        </div>
      ) : null}
      <header className="lm-plans-head">
        <h1 className="lm-title">{t("mb.title")}</h1>
        <p className="lm-muted lm-plans-sub">{t("mb.sub", { studio: studio.name })}</p>
      </header>
      {loading ? (
        <>
          <span className="lm-sr">{t("mb.loading")}</span>
          <div className="lm-plans" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="lm-card lm-plan">
                <div className="lm-skel" style={{ height: 22, width: "60%" }} />
                <div className="lm-skel" style={{ height: 14 }} />
                <div className="lm-skel" style={{ height: 30, width: "50%" }} />
                <div className="lm-skel" style={{ height: 46, marginTop: 14 }} />
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className={`lm-plans${plans.length === 1 ? " one" : ""}`}>
          {plans.map((p) => (
            <PlanCard key={p.key} plan={p} />
          ))}
        </div>
      )}
      <p className="lm-plans-foot">
        <Icon name="calendar-x" size={16} />
        <span>{t(allMonthly ? "mb.cancelLine" : "mb.cancelLineAny")}</span>
      </p>
    </main>
  );
}

function PlanCard({ plan }: { plan: Plan }) {
  const app = useApp();
  const { t, me, members, frame, go } = app;
  const [refused, setRefused] = useState<MembershipRefusal | null>(null);
  const ways = members.offer!.ways;
  const joins = ways.provider || ways.link;
  const trials = plan.trialDays > 0 && (ways.trial || ways.trialWithCard);
  const facts = [
    plan.joiningFee === null || Number(plan.joiningFee) <= 0 ? null : said(t("mb.fee"), { amt: <Amount>{planMoney(app, plan.currency, plan.joiningFee)}</Amount> }),
    minimumOf(t, plan),
    trials ? t("mb.tryFree", { n: plan.trialDays }) : null,
  ].filter((f) => f !== null);
  const path = (trial: boolean) => `/plans?join=${encodeURIComponent(plan.key)}${trial ? "&trial=1" : ""}`;
  // In a frame, joining opens in a new tab; signed out, signing in comes back to it.
  const press = (trial: boolean) => {
    if (me !== null && holdsOne(members.mine?.memberships ?? [])) {
      setRefused("already-a-member");
      return;
    }
    go(me === null ? `/sign-in?next=${encodeURIComponent(path(trial))}` : path(trial));
  };
  const button = (trial: boolean, children: ReactNode) =>
    frame !== null ? (
      <a className={`lm-btn${trial ? "" : " primary"}`} {...frame.linkProps(path(trial))}>
        {children}
      </a>
    ) : (
      <button type="button" className={`lm-btn${trial ? "" : " primary"}`} onClick={() => press(trial)}>
        {children}
      </button>
    );
  return (
    <article className="lm-card lm-plan" aria-labelledby={`lm-plan-${plan.key}`}>
      <div className="lm-plan-name">
        <h2 id={`lm-plan-${plan.key}`}>{plan.name}</h2>
        {plan.gives === null ? null : <p className="lm-muted">{plan.gives}</p>}
      </div>
      <div className="lm-plan-price">
        <bdi dir="ltr" className="lm-mono6">
          {planMoney(app, plan.currency, plan.amount)}
        </bdi>
        <span className="lm-muted">{perOf(t, plan)}</span>
      </div>
      {facts.length > 0 ? (
        <ul className="lm-plan-facts">
          {facts.map((f, i) => (
            <li key={i}>
              <Icon name="check" size={15} />
              <span>{f}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="lm-plan-actions">
        {refused !== null ? (
          <RefusalLine why={refused} />
        ) : me === null && frame === null ? (
          button(
            false,
            <>
              <Icon name="lock" size={15} />
              {t("mb.signInToJoin")}
            </>,
          )
        ) : (
          <>
            {joins ? button(false, t("mb.join")) : null}
            {trials ? button(true, t("mb.startTrial")) : null}
          </>
        )}
      </div>
    </article>
  );
}

// ── joining ───────────────────────────────────────────────────────────────

/** How many days before each payment Adminium e-mails a member who pays by pay link. */
const LINK_DAYS = 3;

type Way = "provider" | "link";

/** Signed out, or a plan no longer on sale: one line and the way on. */
function Before({ plan }: { plan: Plan | null }) {
  const { t, me, route, members } = useApp();
  if (me === null) {
    const next = `/plans?${route.query.toString()}`;
    return (
      <Blank icon="lock" title={t("mb.signInToJoin")}>
        <A to={`/sign-in?next=${encodeURIComponent(next)}`} className="lm-btn primary">
          {t("signIn")}
        </A>
      </Blank>
    );
  }
  if (plan === null) {
    return (
      <Blank icon="circle-alert" title={t("mb.ref.closed")}>
        <A to="/plans" className="lm-btn primary">
          {t("mb.seePlans")}
        </A>
      </Blank>
    );
  }
  if (members.mine === null && !members.mineFailed) {
    return (
      <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 1000 }} aria-busy="true" aria-label={t("loading")}>
        <div className="lm-skel" style={{ height: 320, borderRadius: "calc(var(--radius-card) + 2px)" }} />
      </main>
    );
  }
  return null;
}

/** The booking page's stepper, with the joining steps. */
function Stepper({ steps, at, done, onStep }: { steps: Word[]; at: number; done: (n: number) => boolean; onStep: (n: number) => void }) {
  const { t } = useApp();
  return (
    <ol aria-label={t("mb.stepsLabel")} className="lm-steps">
      {steps.map((word, i) => {
        const n = i + 1;
        const ok = done(n);
        return (
          <li key={word} className={`lm-step${ok ? " done" : ""}`}>
            <button type="button" disabled={n > at && !done(n - 1)} {...(at === n ? { "aria-current": "step" as const } : {})} onClick={() => onStep(n)}>
              <span className="lm-step-num">{ok ? <Icon name="check" size={14} /> : n}</span>
              <span className="lm-step-label">{t(word)}</span>
            </button>
            {n < steps.length ? <span aria-hidden="true" className="lm-step-bar" /> : null}
          </li>
        );
      })}
    </ol>
  );
}

/** The plan beside the steps: its price, the joining fee and what is paid today. */
function PlanAside({ plan, today }: { plan: Plan; today: string | null }) {
  const app = useApp();
  const { t } = app;
  const rows = [
    { label: t("mb.price"), value: said(`${t("mb.amtPer")}`, { amt: <Amount strong>{planMoney(app, plan.currency, plan.amount)}</Amount>, per: perOf(t, plan) }) },
    ...(plan.joiningFee === null || Number(plan.joiningFee) <= 0 ? [] : [{ label: t("mb.feeLabel"), value: <Amount strong>{planMoney(app, plan.currency, plan.joiningFee)}</Amount> }]),
    ...(today === null ? [] : [{ label: t("mb.payToday"), value: <Amount strong>{today}</Amount> }]),
  ];
  return (
    <aside className="lm-card lm-join-aside" aria-labelledby="lm-join-aside">
      <span id="lm-join-aside" className="lm-eyebrow">
        {t("mb.yourPlan")}
      </span>
      <span className="lm-join-aside-name">{plan.name}</span>
      <Rows rows={rows} />
    </aside>
  );
}

function Join({ plan, from }: { plan: Plan | null; from: string | null }) {
  const app = useApp();
  const { t, members, go, now, clock, studio, locale, announce, rereadLegal } = app;
  const legal = useLegal();
  const ways = members.offer!.ways;
  // Joining from a running trial goes through the studio's payment service, as Adminium's `join` does.
  const trialOf = from === null ? null : (members.mine?.memberships.find((m) => m.id === from && m.status === "trialing") ?? null);
  const open: Way[] = trialOf !== null ? ["provider"] : ([ways.provider ? "provider" : null, ways.link ? "link" : null].filter((w) => w !== null) as Way[]);
  const [step, setStep] = useState(1);
  const [way, setWay] = useState<Way | null>(open.length === 1 ? open[0]! : null);
  const [early, setEarly] = useState(false);
  const [tickErr, setTickErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [refused, setRefused] = useState<MembershipRefusal | null>(null);

  const before = Before({ plan });
  if (before !== null) return before;
  if (plan === null) return null;
  if (trialOf === null && holdsOne(members.mine?.memberships ?? [])) {
    return (
      <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 640, paddingBlock: "clamp(24px,5cqi,56px)" }}>
        <RefusalLine why="already-a-member" />
      </main>
    );
  }
  if (open.length === 0) {
    return (
      <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 640, paddingBlock: "clamp(24px,5cqi,56px)" }}>
        <RefusalLine why="paused" />
      </main>
    );
  }

  const today = dayOf(clock, new Date(now()).toISOString());
  const fee = plan.joiningFee === null ? 0 : Number(plan.joiningFee);
  const total = planMoney(app, plan.currency, sumMoney(plan.amount, plan.joiningFee));
  const lastDays = trialOf !== null && inTrialsLastDays(trialOf, now());
  // The first renewal: one period on from today (from the trial's end where it ends later).
  const minimum = minimumOf(t, plan);
  // A plan with a free trial starts with one when paid by card, unless the person had one here already.
  const trialFirst = trialOf === null && plan.trialDays > 0 && way === "provider";
  // Nothing is charged until such a trial ends: the first charge is on its last day's morrow.
  const startsOn =
    trialOf !== null && !lastDays && trialOf.trialEndsAt !== null
      ? dayOf(clock, trialOf.trialEndsAt)
      : trialFirst
        ? dayOf(clock, new Date(now() + plan.trialDays * 86_400_000).toISOString())
        : today;
  const renewsOn = addPeriods(startsOn, plan.period, plan.periodCount);

  if (leaving) {
    return (
      <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 600, paddingBlock: "clamp(24px,5cqi,56px)" }}>
        <div role="status" className="lm-pay-card">
          <div className="lm-badge">
            <Icon name="loader-circle" size={28} className="lm-spin" />
          </div>
          <h1 style={{ fontSize: "calc(var(--text-xl) + 2px)", fontWeight: "var(--weight-heavy)" }}>{t("mb.handOff")}</h1>
        </div>
      </main>
    );
  }

  const confirm = async () => {
    if (way === null) return;
    if (!early) {
      setTickErr(true);
      document.getElementById("lm-early")?.focus();
      announce(t("law.earlyRequiredJoin"));
      return;
    }
    setBusy(true);
    setRefused(null);
    try {
      if (trialOf !== null) {
        const { url } = await members.door!.join(trialOf.id, { locale });
        keepSent({ id: trialOf.id, plan: plan.key, kind: "join", url, at: now() });
        if (url === null) {
          await members.rereadMine();
          go("/membership", { replace: true });
          return;
        }
        setLeaving(true);
        window.location.assign(url);
        return;
      }
      const answer = await members.door!.start({ plan: plan.key, way, locale, legal: { version: termsVersion(studio.legalVersion), earlyStart: early } });
      keepSent({ id: answer.id, plan: plan.key, kind: "join", url: answer.url, at: now() });
      if (answer.next === "page" && answer.url !== null) {
        setLeaving(true);
        window.location.assign(answer.url);
        return;
      }
      await members.rereadMine();
      go("/membership", { replace: true });
    } catch (error) {
      // New legal texts may have been published meanwhile: read them again, so the links above the button open them.
      const why = refusalOfMembership(error);
      if (why === "other") await rereadLegal();
      setRefused(why);
    } finally {
      setBusy(false);
    }
  };

  const steps: Word[] = ["mb.st1", "mb.st2", "mb.st3"];
  const done = (n: number) => (n === 1 ? step > 1 : n === 2 ? step > 2 && way !== null : false);
  return (
    <main id="lm-main" className="lm-book lm-join">
      <button type="button" className="lm-link quiet" style={{ marginBottom: 6 }} onClick={() => (step === 1 ? go(trialOf !== null ? "/membership" : "/plans") : setStep(step - 1))}>
        <Icon name="arrow-left" size={15} />
        {t("back")}
      </button>
      <Stepper steps={steps} at={step} done={done} onStep={setStep} />
      <div className="lm-book-grid has-summary">
        <div className="lm-col lm-in" style={{ gap: 16, minWidth: 0 }}>
          {step === 1 ? (
            <>
              <h1>{t("mb.joinTitle", { plan: plan.name })}</h1>
              <div className="lm-card lm-join-card">
                {plan.gives === null ? null : <p className="lm-join-gives">{plan.gives}</p>}
                <Rows
                  rows={[
                    { label: t("mb.price"), value: said(t("mb.amtPer"), { amt: <Amount>{planMoney(app, plan.currency, plan.amount)}</Amount>, per: perOf(t, plan) }) },
                    ...(fee > 0 ? [{ label: t("mb.feeLabel"), value: said(t("mb.feeOnce"), { amt: <Amount>{planMoney(app, plan.currency, fee)}</Amount> }) }] : []),
                    { label: t("mb.firstCharge"), value: <><Day day={startsOn} /> · <Amount>{total}</Amount></> },
                    { label: t("mb.minTerm"), value: minimum ?? t("mb.none") },
                  ]}
                />
                <p className="lm-join-line">
                  <Icon name="refresh-cw" size={15} />
                  <span>{said(t("mb.renews"), { each: eachOf(t, plan), day: <Day day={renewsOn} /> })}</span>
                </p>
                <p className="lm-join-line">
                  <Icon name="calendar-x" size={15} />
                  <span>{t(plan.period === "month" && plan.periodCount === 1 ? "mb.cancelLine" : "mb.cancelLineAny")}</span>
                </p>
              </div>
              {lastDays ? (
                <p className="lm-note info">
                  <Icon name="info" size={16} />
                  <span>{t("mb.lastDays")}</span>
                </p>
              ) : null}
              {trialFirst ? (
                <p className="lm-note info">
                  <Icon name="hourglass" size={16} />
                  <span>{t("mb.trialFirst", { n: plan.trialDays })}</span>
                </p>
              ) : null}
              <div>
                <button type="button" className="lm-btn primary" onClick={() => setStep(2)}>
                  {t("mb.continue")}
                  <Icon name="arrow-right" size={16} />
                </button>
              </div>
            </>
          ) : null}
          {step === 2 ? (
            <>
              <h1>{t("mb.howPay")}</h1>
              <div role="radiogroup" aria-label={t("mb.st2")} className="lm-col" style={{ gap: 10 }}>
                {open.map((w) => (
                  <button key={w} type="button" role="radio" aria-checked={way === w} className="lm-pick" onClick={() => setWay(w)}>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="lm-pick-title">{w === "provider" ? t("mb.wayAuto", { each: eachOf(t, plan) }) : t("mb.wayLink", { each: eachOf(t, plan) })}</span>
                      <span className="lm-muted lm-pick-sub">{w === "provider" ? t("mb.wayAutoSub") : t("mb.wayLinkSub", { n: LINK_DAYS })}</span>
                    </span>
                    <span aria-hidden="true" className="lm-radio">
                      <Icon name="check" size={14} />
                    </span>
                  </button>
                ))}
              </div>
              <div>
                <button type="button" className="lm-btn primary" disabled={way === null} onClick={() => setStep(3)}>
                  {t("mb.continue")}
                  <Icon name="arrow-right" size={16} />
                </button>
              </div>
            </>
          ) : null}
          {step === 3 && way !== null ? (
            <>
              <h1>{t("mb.review")}</h1>
              <div className="lm-card lm-join-card">
                <span className="lm-eyebrow">{t("mb.mainPoints")}</span>
                <Rows
                  rows={[
                    { label: t("mb.plan"), value: plan.gives === null ? plan.name : `${plan.name} · ${plan.gives}` },
                    { label: t("mb.price"), value: said(t("mb.priceRenews"), { amt: <Amount>{planMoney(app, plan.currency, plan.amount)}</Amount>, per: perOf(t, plan), day: <Day day={renewsOn} /> }) },
                    trialFirst
                      ? { label: t("mb.firstCharge"), value: <><Day day={startsOn} /> · <Amount>{total}</Amount></> }
                      : { label: t("mb.payToday"), value: fee > 0 ? said(t("mb.todayWithFee"), { amt: <Amount>{total}</Amount>, fee: <Amount>{planMoney(app, plan.currency, fee)}</Amount> }) : <Amount>{total}</Amount> },
                    { label: t("mb.howYouPay"), value: way === "provider" ? t("mb.howAuto") : t("mb.howLink") },
                    { label: t("mb.cancelling"), value: minimum === null ? t("mb.cancelOnline") : `${t("mb.cancelOnline")} · ${minimum}` },
                    // The UK subscription rules' key information, together and right above the button (s.256 DMCCA).
                    ...(members.offer?.ukRules === true
                      ? [
                          { label: t("mb.ukRuns"), value: t("mb.ukRunsValue") },
                          ...(plan.minimumTotal === undefined ? [] : [{ label: t("mb.ukMinimum"), value: <Amount>{planMoney(app, plan.currency, plan.minimumTotal)}</Amount> }]),
                          { label: t("mb.ukReminders"), value: t("mb.ukRemindersValue", { days: plan.reminderDays ?? 7 }) },
                          { label: t("mb.ukCooling"), value: t("mb.ukCoolingValue") },
                        ]
                      : []),
                  ]}
                />
                <StepsFold kind="buy" />
                {/* The early-start tick: unticked and required, directly above the button, its words locked. */}
                <div className="lm-tick">
                  <label className="lm-check" data-invalid={tickErr ? "" : undefined}>
                    <input
                      id="lm-early"
                      type="checkbox"
                      required
                      checked={early}
                      aria-invalid={tickErr}
                      aria-describedby="lm-early-req"
                      onChange={(e) => {
                        setEarly(e.target.checked);
                        if (e.target.checked) setTickErr(false);
                      }}
                    />
                    <span>
                      <span data-locked="earlyStart">{legal.locked.earlyStart}</span>
                      <span id="lm-early-req" className="lm-tick-req" data-locked="earlyRequiredJoin">
                        {t("law.earlyRequiredJoin")}
                      </span>
                    </span>
                  </label>
                  {tickErr ? <Err>{t("law.earlyRequiredJoin")}</Err> : null}
                </div>
                <AcceptLine joining />
                {refused === null ? null : <RefusalLine why={refused} />}
                <KitContractButton type="button" className="lm-btn primary large lm-contract lm-contract-joinPay" busy={busy} onClick={() => void confirm()}>
                  {t("law.joinPay")}
                </KitContractButton>
              </div>
            </>
          ) : null}
        </div>
        <PlanAside plan={plan} today={total} />
      </div>
    </main>
  );
}

// ── a free trial ──────────────────────────────────────────────────────────

function Trial({ plan }: { plan: Plan | null }) {
  const app = useApp();
  const { t, members, go, now, locale, studio } = app;
  const ways = members.offer!.ways;
  const [card, setCard] = useState<boolean | null>(ways.trial && ways.provider ? null : ways.trial ? false : true);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<MembershipRefusal | null>(null);

  const before = Before({ plan });
  if (before !== null) return before;
  if (plan === null) return null;
  if (holdsOne(members.mine?.memberships ?? [])) {
    return (
      <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 640, paddingBlock: "clamp(24px,5cqi,56px)" }}>
        <RefusalLine why="already-a-member" />
      </main>
    );
  }
  // With a card, the trial is the joining steps: the card is taken on the payment service's page, nothing is charged
  // until the trial ends.
  if (card === true && !(ways.trial && ways.provider)) return <Join plan={plan} from={null} />;

  const start = async () => {
    if (card === null) return;
    if (card) {
      go(`/plans?join=${encodeURIComponent(plan.key)}`);
      return;
    }
    setBusy(true);
    setRefused(null);
    try {
      const answer = await members.door!.start({ plan: plan.key, way: "trial", locale, legal: { version: termsVersion(studio.legalVersion), earlyStart: false } });
      keepSent({ id: answer.id, plan: plan.key, kind: "trial", url: null, at: now() });
      await members.rereadMine();
      go("/membership", { replace: true });
    } catch (error) {
      setRefused(refusalOfMembership(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main id="lm-main" className="lm-book lm-join">
      <button type="button" className="lm-link quiet" style={{ marginBottom: 6 }} onClick={() => go("/plans")}>
        <Icon name="arrow-left" size={15} />
        {t("back")}
      </button>
      <div className="lm-col lm-in" style={{ gap: 16, maxWidth: 640 }}>
        <h1>{t("mb.tryTitle", { plan: plan.name, n: plan.trialDays })}</h1>
        <div role="radiogroup" aria-label={t("mb.trial")} className="lm-col" style={{ gap: 10 }}>
          {ways.trial ? (
            <button type="button" role="radio" aria-checked={card === false} className="lm-pick" onClick={() => setCard(false)}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="lm-pick-title">{t("mb.noCard")}</span>
                <span className="lm-muted lm-pick-sub">{t("mb.noCardSub")}</span>
              </span>
              <span aria-hidden="true" className="lm-radio">
                <Icon name="check" size={14} />
              </span>
            </button>
          ) : null}
          {ways.provider ? (
            <button type="button" role="radio" aria-checked={card === true} className="lm-pick" onClick={() => setCard(true)}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="lm-pick-title">{t("mb.withCard")}</span>
                <span className="lm-muted lm-pick-sub">{t("mb.withCardSub")}</span>
              </span>
              <span aria-hidden="true" className="lm-radio">
                <Icon name="check" size={14} />
              </span>
            </button>
          ) : null}
        </div>
        {plan.credits !== null && ways.trialCredits !== true ? (
          <p className="lm-note">
            <Icon name="info" size={16} />
            <span>{t("mb.noFreeClasses")}</span>
          </p>
        ) : null}
        {refused === null ? null : <RefusalLine why={refused} />}
        <div>
          <button type="button" className="lm-btn primary" disabled={card === null} aria-busy={busy || undefined} onClick={() => void start()}>
            {t("mb.startMyTrial")}
          </button>
        </div>
      </div>
    </main>
  );
}
