/**
 * The member panel's sheets, each sending one action to Adminium's staff route.
 * A refund of a period goes by the refund flow, by the period's payment.
 * Every figure is Adminium's: the amount a desk payment records, the unused
 * part cancel now offers back, the plans a change picks from, what an upgrade
 * at once makes due (read before it is confirmed).
 */
import { Info, Mail, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import type { MemberActionInput, MemberPanel, MemberPeriod, MemberPlanLine, UpgradePreview } from "../door.ts";
import { refusalWords, useData, useEnv, useRun } from "../env.tsx";
import { firstName } from "../facts.ts";
import { amountKeys, amountTyped, useFmt } from "../format.ts";
import { useDeskT, type DeskKey, type DeskT } from "../i18n/index.ts";
import { dearerPlans, memberName } from "../members.ts";
import { closeSheet, useDesk, type MemberSheet } from "../store.ts";
import { addDays, dayIn, instantOf } from "../time.ts";
import { FieldError, Fig } from "../ui.tsx";
import { ApiError, num, same, text, type Id, type Row } from "../wire.ts";
import { providerName } from "./Members.tsx";
import { SALE_WHY } from "./Sales.tsx";
import { Frame } from "./Sheets.tsx";

const retryKey = () => crypto.randomUUID().replace(/-/g, "");

/** How often a plan bills, in words: "a month", "every 3 months". */
export function everyWord(t: DeskT, interval: string, count: number): string {
  const unit = ["day", "week", "month", "year"].includes(interval) ? interval : "month";
  return count === 1 ? t(`plan.per.${unit}` as DeskKey) : t(`plan.every.${unit}` as DeskKey, {}, count);
}

/** The period's last day: Adminium's end is the moment the next one starts. */
const lastDay = (moment: string, zone: string): string => dayIn(Date.parse(moment) - 1, zone);

function Line({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="lm-sheet-line">
      {icon}
      <span>{children}</span>
    </p>
  );
}

interface SheetProps {
  panel: MemberPanel;
  member: Row;
  /** The member's whole name, and their first name for the sentences. */
  name: string;
  first: string;
}

/** The sheet the overlay names, over the panel the member page read last. */
export function MemberSheetFor({ sheet, memberId }: { sheet: MemberSheet; memberId: Id }) {
  const data = useData();
  const t = useDeskT();
  const held = useDesk((s) => s.memberPanel);
  const member = data.members?.members.find((m) => same(m.id, memberId));
  if (member === undefined || held === null || !same(held.memberId, memberId)) return null;
  const name = memberName(data.customers, member) ?? t("common.noName");
  const props: SheetProps = { panel: held.panel, member, name, first: firstName(name) || name };
  switch (sheet) {
    case "pause":
      return <PauseSheet {...props} />;
    case "resume":
      return <ResumeSheet {...props} />;
    case "cancel":
      return <CancelAtEndSheet {...props} />;
    case "undo-cancel":
      return <UndoCancelSheet {...props} />;
    case "change":
      return <ChangeSheet {...props} />;
    case "upgrade":
      return <UpgradeSheet {...props} />;
    case "desk-payment":
      return <DeskPaymentSheet {...props} />;
    case "cancel-now":
      return <CancelNowSheet {...props} />;
    case "move-price":
      return <MovePriceSheet {...props} />;
    case "end-trial":
      return <EndTrialSheet {...props} />;
    case "refund":
      return <RefundPeriodSheet {...props} />;
  }
}

/** One action, sent as this person; the panel and the rows are read again after it. */
function useAction(panel: MemberPanel) {
  const { busy, run } = useRun();
  const act = (input: MemberActionInput, said: string) =>
    void run(async (d) => {
      if (d.memberAction === undefined) throw new ApiError(404, "NOT_FOUND", "");
      await d.memberAction(panel.membership.id, input);
      closeSheet();
      return said;
    });
  return { busy, act };
}

/** A one-step sheet: a paragraph or two, Cancel and the one button. */
function OneStep({ title, go, busy, onGo, danger = false, children }: { title: string; go: string; busy: boolean; onGo: () => void; danger?: boolean; children: ReactNode }) {
  const t = useDeskT();
  return (
    <Frame
      title={title}
      foot={
        <>
          <button type="button" className="lm-btn lm-btn--big" onClick={closeSheet}>
            {t("common.cancel")}
          </button>
          <button type="button" className={`lm-btn ${danger ? "lm-btn--danger" : "lm-btn--primary"} lm-btn--big`} disabled={busy} onClick={onGo}>
            {go}
          </button>
        </>
      }
    >
      {children}
    </Frame>
  );
}

function PauseSheet({ panel, first, name }: SheetProps) {
  const { door } = useEnv();
  const t = useDeskT();
  const fmt = useFmt();
  const { busy, act } = useAction(panel);
  const { zone } = door.facts();
  const paid = panel.membership.paidThrough;
  const from = paid === null ? null : dayIn(paid, zone);
  return (
    <OneStep title={t("ms.pause.title", { name })} go={from === null ? t("member.act.pause") : t("ms.pause.go", { day: fmt.day(from) })} busy={busy} onGo={() => act({ action: "pause" }, t("ms.pause.done", { name, day: from === null ? "" : fmt.day(from) }))}>
      {paid !== null && from !== null && <p>{t("ms.pause.lead", { name: first, until: fmt.day(lastDay(paid, zone)), from: fmt.day(from) })}</p>}
      <Line icon={<Info size={15} aria-hidden="true" />}>{t("ms.pause.note", { name: first })}</Line>
    </OneStep>
  );
}

function ResumeSheet({ panel, first, name }: SheetProps) {
  const { door } = useEnv();
  const t = useDeskT();
  const fmt = useFmt();
  const { busy, act } = useAction(panel);
  const from = panel.membership.pauseFrom;
  // A pause still to come is taken back; a pause running ends, and a new paid period starts today.
  if (panel.membership.status === "active" && from !== null && Date.parse(from) > door.now()) {
    return (
      <OneStep title={t("member.act.undoPause")} go={t("member.act.undoPause")} busy={busy} onGo={() => act({ action: "resume" }, t("ms.undoPause.done", { name }))}>
        <p>{t("ms.undoPause.lead", { name: first, day: fmt.day(from) })}</p>
      </OneStep>
    );
  }
  return (
    <OneStep title={t("ms.resume.title", { name })} go={t("ms.resume.go")} busy={busy} onGo={() => act({ action: "resume" }, t("ms.resume.done", { name }))}>
      <p>{t("ms.resume.lead", { name: first })}</p>
    </OneStep>
  );
}

function CancelAtEndSheet({ panel, member, first, name }: SheetProps) {
  const t = useDeskT();
  const fmt = useFmt();
  const { busy, act } = useAction(panel);
  const m = panel.membership;
  const at = m.renewsOn ?? m.paidThrough;
  const plan = panel.plan?.name ?? text(member["plan_name"]) ?? "";
  return (
    <OneStep title={t("member.act.cancel")} go={t("ms.cancel.go")} busy={busy} onGo={() => act({ action: "cancel" }, t("ms.cancel.done", { name }))}>
      <p>{at === null ? t("ms.cancel.leadNoDay", { name: first, plan }) : t("ms.cancel.lead", { name: first, plan, day: fmt.day(at) })}</p>
      <Line icon={<Mail size={15} aria-hidden="true" />}>{t("ms.cancel.note", { name: first })}</Line>
    </OneStep>
  );
}

function UndoCancelSheet({ panel, first, name }: SheetProps) {
  const t = useDeskT();
  const { busy, act } = useAction(panel);
  return (
    <OneStep title={t("member.act.undoCancel")} go={t("member.act.undoCancel")} busy={busy} onGo={() => act({ action: "undo-cancel" }, t("ms.undoCancel.done", { name }))}>
      <p>{t("ms.undoCancel.lead", { name: first })}</p>
    </OneStep>
  );
}

function PlanChoice({ plan, on, onPick, group = "lm-ms-plan" }: { plan: MemberPlanLine; on: boolean; onPick: () => void; group?: string }) {
  const t = useDeskT();
  const fmt = useFmt();
  return (
    <label className="lm-check lm-check--box">
      <input type="radio" name={group} checked={on} onChange={onPick} />
      <span>
        <strong dir="auto">{plan.name}</strong>
        <small>
          <Fig>{fmt.money(plan.amount)}</Fig> {everyWord(t, plan.interval, plan.intervalCount)}
        </small>
      </span>
    </label>
  );
}

function ChangeSheet({ panel, first, name }: SheetProps) {
  const t = useDeskT();
  const fmt = useFmt();
  const { busy, act } = useAction(panel);
  const [plan, setPlan] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  const chosen = panel.plans.find((p) => p.key === plan);
  const dearer = chosen !== undefined && Number(chosen.amount) > Number(panel.membership.priceAmount);
  const go = () => {
    if (chosen === undefined) {
      setErr(true);
      return;
    }
    act({ action: "change", plan: chosen.key }, t("ms.change.done", { plan: chosen.name, name }));
  };
  return (
    <OneStep title={t("ms.change.title", { name })} go={t("ms.change.go")} busy={busy} onGo={go}>
      <fieldset className="lm-fieldset" aria-describedby={err ? "lm-ms-plan-err" : undefined}>
        <legend>{t("ms.change.plan")}</legend>
        {panel.plans.map((p) => (
          <PlanChoice key={p.key} plan={p} on={plan === p.key} onPick={() => { setPlan(p.key); setErr(false); }} />
        ))}
        {panel.plans.length === 0 && <p className="lm-muted-sm">{t("ms.change.none")}</p>}
      </fieldset>
      {err && <FieldError id="lm-ms-plan-err">{t("ms.change.err")}</FieldError>}
      <Line icon={<Info size={15} aria-hidden="true" />}>
        {panel.membership.renewsOn === null ? t("ms.change.fromNext") : t("ms.change.from", { day: fmt.day(panel.membership.renewsOn) })} {dearer ? t("ms.change.dearer", { name: first }) : ""}
      </Line>
    </OneStep>
  );
}

const WAYS: { value: "card" | "cash" | "bank-transfer"; word: DeskKey; sub: DeskKey }[] = [
  { value: "card", word: "ms.desk.card", sub: "ms.desk.cardSub" },
  { value: "cash", word: "ms.desk.cash", sub: "ms.desk.cashSub" },
  { value: "bank-transfer", word: "ms.desk.bank", sub: "ms.desk.bankSub" },
];

function periodDates(period: MemberPeriod, zone: string, fmt: { day(v: unknown): string }): string {
  return period.kind === "fee" ? fmt.day(dayIn(period.startsAt, zone)) : `${fmt.day(dayIn(period.startsAt, zone))} – ${fmt.day(lastDay(period.endsAt, zone))}`;
}

function DeskPaymentSheet(props: SheetProps) {
  const { panel, member, name } = props;
  const t = useDeskT();
  // The oldest period due is paid first.
  const period = [...panel.periods].reverse().find((p) => p.state === "due");
  if (period === undefined) return null;
  return <DeskPayStep panel={panel} period={period} planName={panel.plan?.name ?? text(member["plan_name"]) ?? ""} title={t("ms.desk.title", { name })} leave={t("common.cancel")} />;
}

/**
 * Taking a period due at the desk: the amount Adminium set, how it was paid, and a reference. Its own sheet, and the
 * second step of an upgrade, for the difference it made due.
 */
function DeskPayStep({ panel, period, planName, title, leave, steps }: { panel: MemberPanel; period: MemberPeriod; planName: string; title: string; leave: string; steps?: ReactNode }) {
  const { door } = useEnv();
  const t = useDeskT();
  const fmt = useFmt();
  const { busy, act } = useAction(panel);
  const { zone } = door.facts();
  const [way, setWay] = useState<(typeof WAYS)[number]["value"] | null>(null);
  const [reference, setReference] = useState("");
  const [err, setErr] = useState(false);
  const retry = useRef<{ what: string; key: string } | null>(null);
  const go = () => {
    if (way === null) {
      setErr(true);
      return;
    }
    const what = JSON.stringify({ period: period.id, way, reference });
    if (retry.current?.what !== what) retry.current = { what, key: retryKey() };
    const ref = reference.trim();
    act({ action: "desk-payment", periodId: period.id, way, reference: ref === "" ? null : ref, key: retry.current.key }, t("ms.desk.done", { amt: fmt.money(period.amount), way: t(WAYS.find((w) => w.value === way)!.word) }));
  };
  return (
    <Frame
      title={title}
      foot={
        <>
          <button type="button" className="lm-btn lm-btn--big" onClick={closeSheet}>
            {leave}
          </button>
          <button type="button" className="lm-btn lm-btn--primary lm-btn--big" disabled={busy} onClick={go}>
            {t("ms.desk.go", { amt: fmt.money(period.amount) })}
          </button>
        </>
      }
    >
      {steps}
      <p className="lm-muted-sm">
        <bdi dir="auto">{planName}</bdi> · {period.kind === "difference" ? <>{t("member.kind.difference")} · </> : null}
        <Fig>{periodDates(period, zone, fmt)}</Fig>
      </p>
      <p className="lm-ms-amount">
        <span className="lm-muted-sm">{t("ms.desk.amount")}</span>
        <Fig strong>{fmt.money(period.amount)}</Fig>
        <span className="lm-muted-sm">{period.kind === "difference" ? t("ms.up.fixed") : t("ms.desk.fixed")}</span>
      </p>
      <fieldset className="lm-fieldset" aria-describedby={err ? "lm-ms-way-err" : undefined}>
        <legend>{t("ms.desk.way")}</legend>
        {WAYS.map((w) => (
          <label key={w.value} className="lm-check lm-check--box">
            <input type="radio" name="lm-ms-way" checked={way === w.value} onChange={() => { setWay(w.value); setErr(false); }} />
            <span>
              <strong>{t(w.word)}</strong>
              <small>{t(w.sub)}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {err && <FieldError id="lm-ms-way-err">{t("ms.desk.errWay")}</FieldError>}
      <div className="lm-field">
        <label htmlFor="lm-ms-ref">{t("ms.desk.reference")}</label>
        <input id="lm-ms-ref" dir="ltr" className="lm-input-mono" maxLength={64} value={reference} onChange={(e) => setReference(e.target.value)} />
      </div>
    </Frame>
  );
}

/** What the upgrade sheet knows of the figure: read, refused, or still on its way. */
type Told = { plan: string; preview: UpgradePreview } | { plan: string; refused: string };

/**
 * Upgrade now, in two steps: a dearer plan on the same cycle, with what it makes due now read from Adminium before it is
 * confirmed; then the difference it wrote, taken at the desk or left due. The new plan starts once that is paid.
 */
function UpgradeSheet({ panel, member, first, name }: SheetProps) {
  const { door } = useEnv();
  const data = useData();
  const t = useDeskT();
  const fmt = useFmt();
  const { busy, run } = useRun();
  const plans = dearerPlans(panel);
  const [plan, setPlan] = useState<string | null>(plans.length === 1 ? plans[0]!.key : null);
  const [told, setTold] = useState<Told | null>(null);
  const [err, setErr] = useState(false);
  // Set once the upgrade is booked: the panel it was booked from, so the next one read is known to hold its difference.
  const [booked, setBooked] = useState<{ from: MemberPanel; plan: MemberPlanLine } | null>(null);
  const id = panel.membership.id;
  useEffect(() => {
    if (plan === null) return;
    let live = true;
    setTold(null);
    const read = door.memberPreview === undefined ? Promise.reject(new ApiError(404, "NOT_FOUND", "")) : door.memberPreview(id, plan);
    read.then(
      (preview) => live && setTold({ plan, preview }),
      (error: unknown) => live && setTold({ plan, refused: refusalWords(t, error).text }),
    );
    return () => {
      live = false;
    };
  }, [door, id, plan, t]);
  const chosen = plans.find((p) => p.key === plan);
  const current = told !== null && told.plan === plan ? told : null;
  const planName = (key: string) => panel.plans.find((p) => p.key === key)?.name ?? panel.plan?.name ?? text(member["plan_name"]) ?? "";

  if (booked !== null) {
    const steps = <p className="lm-steps"><Fig>2 / 2</Fig> {t("ms.up.step2")}</p>;
    const title = t("ms.up.title", { name });
    // The panel is read again after the upgrade: its difference is the period it wrote due.
    const difference = panel === booked.from ? undefined : panel.periods.find((p) => p.kind === "difference" && p.state === "due");
    if (difference !== undefined) return <DeskPayStep panel={panel} period={difference} planName={booked.plan.name} title={title} leave={t("ms.up.leave")} steps={steps} />;
    return (
      <OneStep title={title} go={t("common.close")} busy={false} onGo={closeSheet}>
        {steps}
        <p className="lm-muted-sm" aria-busy={panel === booked.from}>{panel === booked.from ? t("common.loading") : t("ms.up.nothingDue", { name: first, plan: booked.plan.name })}</p>
      </OneStep>
    );
  }

  const go = () => {
    if (chosen === undefined) {
      setErr(true);
      return;
    }
    if (current === null || !("preview" in current)) return;
    const amount = current.preview.amount;
    const from = panel;
    void run(async (d) => {
      if (d.memberAction === undefined) throw new ApiError(404, "NOT_FOUND", "");
      await d.memberAction(id, { action: "upgrade", plan: chosen.key });
      // Nothing due now (no paid period running): the upgrade is all there is.
      if (Number(amount) > 0) setBooked({ from, plan: chosen });
      else closeSheet();
      return t("ms.up.done", { name, plan: chosen.name });
    });
  };
  // What the new plan gives more each period, from the studio's own plan rows.
  const creditsOf = (key: string | undefined) => num(data.members?.plans.find((p) => same(p.id, key))?.["credits"]);
  const more = chosen === undefined ? null : (() => {
    const was = creditsOf(panel.membership.planKey);
    const now = creditsOf(chosen.key);
    return was !== null && now !== null && now > was ? now - was : null;
  })();
  return (
    <Frame
      title={t("ms.up.title", { name })}
      foot={
        <>
          <button type="button" className="lm-btn lm-btn--big" onClick={closeSheet}>
            {t("ms.up.keep", { plan: planName(panel.membership.planKey) })}
          </button>
          <button type="button" className="lm-btn lm-btn--primary lm-btn--big" disabled={busy || (chosen !== undefined && (current === null || !("preview" in current)))} onClick={go}>
            {t("member.act.upgrade")}
          </button>
        </>
      }
    >
      <p className="lm-steps"><Fig>1 / 2</Fig> {t("ms.up.step1")}</p>
      <fieldset className="lm-fieldset" aria-describedby={err ? "lm-ms-up-err" : "lm-ms-up-only"}>
        <legend>{t("ms.change.plan")}</legend>
        {plans.map((p) => (
          <PlanChoice key={p.key} group="lm-ms-up" plan={p} on={plan === p.key} onPick={() => { setPlan(p.key); setErr(false); }} />
        ))}
      </fieldset>
      {err && <FieldError id="lm-ms-up-err">{t("ms.change.err")}</FieldError>}
      <p id="lm-ms-up-only" className="lm-muted-sm">{t("ms.up.only")}</p>
      {chosen !== undefined && (
        <div role="status" aria-live="polite" className="lm-stack-col lm-gap-8">
          {current === null ? (
            <p className="lm-muted-sm" aria-busy="true">{t("ms.up.reading")}</p>
          ) : "refused" in current ? (
            <FieldError id="lm-ms-up-refused">{current.refused}</FieldError>
          ) : (
            <p className="lm-strong">
              {current.preview.until === null
                ? t("ms.up.figureNow", { name: first, amt: fmt.money(current.preview.amount), then: fmt.money(current.preview.then), every: everyWord(t, chosen.interval, chosen.intervalCount) })
                : t("ms.up.figure", { name: first, amt: fmt.money(current.preview.amount), then: fmt.money(current.preview.then), every: everyWord(t, chosen.interval, chosen.intervalCount), day: fmt.day(current.preview.until) })}
            </p>
          )}
          {more !== null && current !== null && "preview" in current && Number(current.preview.amount) > 0 && <Line icon={<Info size={15} aria-hidden="true" />}>{t("ms.up.more", { name: first }, more)}</Line>}
        </div>
      )}
      <Line icon={<Info size={15} aria-hidden="true" />}>{t("ms.up.due")}</Line>
    </Frame>
  );
}

function CancelNowSheet({ panel, member, first, name }: SheetProps) {
  const { door } = useEnv();
  const t = useDeskT();
  const fmt = useFmt();
  const { busy, act } = useAction(panel);
  const unused = panel.unused;
  const running = unused === null ? undefined : panel.periods.find((p) => p.id === unused.periodId);
  const [step, setStep] = useState(1);
  const [refund, setRefund] = useState(unused !== null);
  const [typed, setTyped] = useState(unused?.amount ?? "");
  const amount = amountTyped(typed, door.facts().currency) ?? "";
  const [err, setErr] = useState(false);
  const plan = panel.plan?.name ?? text(member["plan_name"]) ?? "";
  const provider = providerName(panel.membership.provider) || t("refund.theService");
  const next = () => {
    const n = Number(amount);
    if (refund && !(n > 0 && running !== undefined && n <= Number(running.amount))) {
      setErr(true);
      return;
    }
    setStep(2);
  };
  const go = () => act({ action: "cancel-now", refund: refund ? amount : null }, refund ? t("ms.now.doneRefund", { name, amt: fmt.money(amount) }) : t("ms.now.done", { name }));
  return (
    <Frame
      alert={step === 2}
      title={t("ms.now.title", { name })}
      foot={
        step === 1 ? (
          <>
            <button type="button" className="lm-btn lm-btn--big" onClick={closeSheet}>
              {t("ms.now.keep")}
            </button>
            <button type="button" className="lm-btn lm-btn--primary lm-btn--big" onClick={next}>
              {t("refund.continue")}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="lm-btn lm-btn--big" onClick={() => setStep(1)}>
              {t("common.back")}
            </button>
            <button type="button" className="lm-btn lm-btn--danger lm-btn--big" disabled={busy} onClick={go}>
              {t("member.act.cancelNow")}
            </button>
          </>
        )
      }
    >
      <p className="lm-steps"><Fig>{`${String(step)} / 2`}</Fig> {step === 1 ? t("ms.now.step1") : t("ms.now.step2")}</p>
      {step === 1 ? (
        <>
          <p className="lm-strong">{t("ms.now.lead")}</p>
          {unused === null || running === undefined ? (
            <Line icon={<Info size={15} aria-hidden="true" />}>{t("ms.now.nothingPaid")}</Line>
          ) : (
            <div className="lm-note">
              <label className="lm-check">
                <input type="checkbox" checked={refund} onChange={(e) => { setRefund(e.target.checked); setErr(false); }} />
                <span><strong>{t("ms.now.refund")}</strong></span>
              </label>
              {refund && (
                <div className="lm-field">
                  <label htmlFor="lm-ms-now-amt">{t("refund.amount")}</label>
                  <span className="lm-unit">
                    <input id="lm-ms-now-amt" inputMode="decimal" className="lm-input-mono" value={typed} aria-invalid={err} aria-describedby={err ? "lm-ms-now-amt-err" : "lm-ms-now-amt-of"} onChange={(e) => { setTyped(amountKeys(e.target.value)); setErr(false); }} />
                    <small id="lm-ms-now-amt-of">{t("ms.now.of", { amt: fmt.money(running.amount) })}</small>
                  </span>
                  {err && <FieldError id="lm-ms-now-amt-err">{t("sales.errAmount", { max: fmt.money(running.amount) })}</FieldError>}
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <p className="lm-strong">{refund ? t("ms.now.sentenceRefund", { name, plan, amt: fmt.money(amount), provider }) : t("ms.now.sentence", { name, plan })}</p>
          <Line icon={<TriangleAlert size={15} aria-hidden="true" />}>{t("ms.now.final", { name: first })}</Line>
        </>
      )}
    </Frame>
  );
}

function MovePriceSheet({ panel, first, name }: SheetProps) {
  const t = useDeskT();
  const fmt = useFmt();
  const { busy, act } = useAction(panel);
  const price = panel.plan?.amount ?? panel.membership.priceAmount;
  const kept = fmt.money(panel.membership.priceAmount);
  // A dearer price where the member's yes is needed (a German shop, or the switch): offered, never moved.
  const offer = panel.priceConsent === true && Number(price) > Number(panel.membership.priceAmount);
  if (offer) {
    return (
      <OneStep title={t("ms.offer.title", { name })} go={t("ms.offer.go", { amt: fmt.money(price) })} busy={busy} onGo={() => act({ action: "move-price" }, t("ms.offer.done", { name, amt: fmt.money(price) }))}>
        <p>{t("ms.move.lead", { name: first, kept, amt: fmt.money(price) })}</p>
        <Line icon={<Mail size={15} aria-hidden="true" />}>{t("ms.offer.note", { name: first, kept })}</Line>
      </OneStep>
    );
  }
  return (
    <OneStep title={t("ms.move.title", { name })} go={t("ms.move.go", { amt: fmt.money(price) })} busy={busy} onGo={() => act({ action: "move-price" }, t("ms.move.done", { name, amt: fmt.money(price) }))}>
      <p>{t("ms.move.lead", { name: first, kept, amt: fmt.money(price) })}</p>
      <Line icon={<Mail size={15} aria-hidden="true" />}>{t("ms.move.note", { name: first })}</Line>
    </OneStep>
  );
}

function EndTrialSheet({ panel, first, name }: SheetProps) {
  const { door } = useEnv();
  const t = useDeskT();
  const fmt = useFmt();
  const { busy, act } = useAction(panel);
  const { zone } = door.facts();
  // Three days' notice at least: the trial runs through the day chosen.
  const min = dayIn(door.now() + 3 * 86_400_000, zone);
  const ends = panel.membership.trialEndsAt;
  const max = ends === null ? null : addDays(dayIn(ends, zone), -1);
  const [day, setDay] = useState(min);
  const [err, setErr] = useState(false);
  const go = () => {
    if (day < min || (max !== null && day > max)) {
      setErr(true);
      return;
    }
    act({ action: "end-trial", endsAt: new Date(instantOf(addDays(day, 1), "00:00", zone)).toISOString() }, t("ms.trial.done", { name, day: fmt.day(day) }));
  };
  return (
    <OneStep title={t("ms.trial.title", { name })} go={t("ms.trial.go", { day: fmt.day(day) })} busy={busy} onGo={go}>
      <div className="lm-field">
        <label htmlFor="lm-ms-trial">{t("ms.trial.day")}</label>
        <input id="lm-ms-trial" type="date" className="lm-input-mono" min={min} max={max ?? undefined} value={day} aria-invalid={err} aria-describedby={err ? "lm-ms-trial-err" : "lm-ms-trial-hint"} onChange={(e) => { setDay(e.target.value); setErr(false); }} />
        <span id="lm-ms-trial-hint" className="lm-hint">{t("ms.trial.hint")}</span>
        {err && <FieldError id="lm-ms-trial-err">{t("ms.trial.err")}</FieldError>}
      </div>
      <Line icon={<Mail size={15} aria-hidden="true" />}>{t("ms.trial.note", { name: first })}</Line>
    </OneStep>
  );
}

/** A period's payment given back, by plan 72's refund in two steps; the whole period ends it and takes its classes back. */
function RefundPeriodSheet({ panel, name }: SheetProps) {
  const { door } = useEnv();
  const t = useDeskT();
  const fmt = useFmt();
  const { busy, run } = useRun();
  const { zone } = door.facts();
  const data = useData();
  const paymentOf = (p: { attemptId: string | null }) => data.payments.find((one) => same(one["payment_ref"], p.attemptId));
  /** What is still held of a period's payment: an earlier part is off it. */
  const leftOf = (p: { attemptId: string | null; amount: string }): number => num(paymentOf(p)?.["kept"]) ?? Number(p.amount);
  const paid = panel.periods.filter((p) => p.state === "paid" && p.attemptId !== null && leftOf(p) > 0);
  const [periodId, setPeriodId] = useState(paid[0]?.id ?? "");
  const [step, setStep] = useState(1);
  const [whole, setWhole] = useState(true);
  const [part, setPart] = useState("");
  const [why, setWhy] = useState<number | null>(0);
  const [errs, setErrs] = useState<{ amount?: boolean; why?: boolean }>({});
  const retry = useRef<{ what: string; key: string } | null>(null);
  const period = paid.find((p) => p.id === periodId);
  if (period === undefined) return null;
  const left = leftOf(period);
  const rest = left < Number(period.amount);
  const amount = whole ? String(left) : (amountTyped(part, door.facts().currency) ?? "");
  // All that is left ends the period, however it was typed.
  const ends = period.kind === "period" && Number(amount) >= left;
  const provider = providerName(panel.membership.provider) || t("refund.theService");
  const code = text(data.members?.periods.find((p) => same(p.id, period.periodKey))?.["code"]);
  const dates = periodDates(period, zone, fmt);
  const next = () => {
    const n = Number(amount);
    const bad = { amount: !(n > 0 && n <= left), why: why === null };
    setErrs(bad);
    if (!bad.amount && !bad.why) setStep(2);
  };
  const send = () => {
    const what = JSON.stringify({ period: period.id, amount, why });
    if (retry.current?.what !== what) retry.current = { what, key: retryKey() };
    const key = retry.current.key;
    void run(async (d) => {
      const payment = paymentOf(period);
      if (payment === undefined) throw new ApiError(422, "REFUND_FAILED", t("sales.nothing"));
      // Its refund is a row of the app's own, which Adminium sends: the payment service is never asked past it.
      await d.refundSale({ cancel: null, payment, studio: [], amount, sends: "row", reason: SALE_WHY[why!]!.reason, method: "card", key });
      closeSheet();
      return t("toast.refundPending", { amt: fmt.money(amount) });
    });
  };
  return (
    <Frame
      alert={step === 2}
      title={t("ms.refund.title", { name })}
      foot={
        step === 1 ? (
          <>
            <button type="button" className="lm-btn lm-btn--big" onClick={closeSheet}>
              {t("common.cancel")}
            </button>
            <button type="button" className="lm-btn lm-btn--primary lm-btn--big" onClick={next}>
              {t("refund.continue")}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="lm-btn lm-btn--big" onClick={() => setStep(1)}>
              {t("common.back")}
            </button>
            <button type="button" className="lm-btn lm-btn--danger lm-btn--big" disabled={busy} onClick={send}>
              {t("refund.go", { amt: fmt.money(amount) })}
            </button>
          </>
        )
      }
    >
      <p className="lm-steps"><Fig>{`${String(step)} / 2`}</Fig> {step === 1 ? t("refund.amount") : t("ms.now.step2")}</p>
      {step === 1 ? (
        <>
          {paid.length > 1 && (
            <div className="lm-field">
              <label htmlFor="lm-ms-rf-period">{t("ms.refund.period")}</label>
              <select id="lm-ms-rf-period" className="lm-select-mono" value={periodId} onChange={(e) => { setPeriodId(e.target.value); setStep(1); }}>
                {paid.map((p) => (
                  <option key={p.id} value={p.id}>
                    {`${periodDates(p, zone, fmt)} · ${fmt.money(p.amount)}`}
                  </option>
                ))}
              </select>
            </div>
          )}
          <p className="lm-muted-sm">
            <Fig>{dates}</Fig> · <Fig>{fmt.money(period.amount)}</Fig>
            {code !== null && <> · <Fig>{code}</Fig></>}
          </p>
          <div role="radiogroup" aria-label={t("refund.amount")} className="lm-seg">
            <button type="button" role="radio" aria-checked={whole} className={whole ? "is-on" : ""} onClick={() => setWhole(true)}>
              {t("ms.refund.whole")}
            </button>
            <button type="button" role="radio" aria-checked={!whole} className={!whole ? "is-on" : ""} onClick={() => setWhole(false)}>
              {t("ms.refund.part")}
            </button>
          </div>
          {ends && <Line icon={<TriangleAlert size={15} aria-hidden="true" />}>{rest ? t("sales.restPeriod", { amt: fmt.money(left) }) : t("ms.refund.ends")}</Line>}
          {rest && !ends && <span className="lm-hint">{t("sales.max", { max: fmt.money(left) })}</span>}
          {!whole && (
            <div className="lm-field">
              <label htmlFor="lm-ms-rf-amt">{t("refund.amount")}</label>
              <input id="lm-ms-rf-amt" inputMode="decimal" className="lm-input-mono" value={part} aria-invalid={errs.amount === true} aria-describedby={errs.amount ? "lm-ms-rf-amt-err" : undefined} onChange={(e) => { setPart(amountKeys(e.target.value)); setErrs({}); }} />
              {errs.amount && <FieldError id="lm-ms-rf-amt-err">{t("sales.errAmount", { max: fmt.money(left) })}</FieldError>}
            </div>
          )}
          <div className="lm-field">
            <label htmlFor="lm-ms-rf-why">{t("refund.reason")}</label>
            <select id="lm-ms-rf-why" value={why ?? ""} aria-invalid={errs.why === true} onChange={(e) => { setWhy(e.target.value === "" ? null : Number(e.target.value)); setErrs({}); }}>
              <option value="">{t("refund.chooseReason")}</option>
              {SALE_WHY.map((r, i) => (
                <option key={r.word} value={i}>
                  {t(r.word)}
                </option>
              ))}
            </select>
            {errs.why && <FieldError id="lm-ms-rf-why-err">{t("refund.errReason")}</FieldError>}
          </div>
        </>
      ) : (
        <p className="lm-strong">{ends ? t("ms.refund.sentenceWhole", { amt: fmt.money(amount), name, provider, dates }) : t("ms.refund.sentence", { amt: fmt.money(amount), name, provider, dates })}</p>
      )}
    </Frame>
  );
}
