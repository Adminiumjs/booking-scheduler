/**
 * Settings › Membership plans: the table, a plan's form, and
 * no plans yet. A plan with members keeps its price in place: members keep the
 * price they joined at, and a payment manager moves them in Payments ›
 * Memberships. Credits are 1 to 50 a period (a pack Offers makes holds
 * at most 50), or none for unlimited; what a plan covers are chips of the
 * studio's services; a member price is an Offers customer group.
 */
import { BadgeCheck, Lock, Plus, X } from "lucide-react";
import { useMemo, useState } from "react";

import { useData, useEnv, useRun } from "../env.tsx";
import { amountKeys, amountTyped, useFmt } from "../format.ts";
import { useDeskT, type DeskKey, type DeskT } from "../i18n/index.ts";
import { closeSheet, openSheet } from "../store.ts";
import { Chip, FieldError, Fig, Switch } from "../ui.tsx";
import { num, same, text, type Id, type Row } from "../wire.ts";
import { Frame } from "./Sheets.tsx";

export const PLAN_UNITS = ["day", "week", "month", "year"] as const;
/** The most credits a period gives: a pack Offers makes holds at most 50 uses. */
export const CREDITS_MAX = 50;

const unitOf = (plan: Row): (typeof PLAN_UNITS)[number] => PLAN_UNITS.find((u) => u === plan["period"]) ?? "month";

/** "$160 a month", "$1,140 every 2 years". */
function priceWord(t: DeskT, fmt: { money(v: unknown): string }, plan: Row): string {
  const count = num(plan["period_count"]) ?? 1;
  const unit = unitOf(plan);
  return `${fmt.money(plan["price"])} ${count === 1 ? t(`plan.per.${unit}` as DeskKey) : t(`plan.every.${unit}` as DeskKey, {}, count)}`;
}

/** The members a plan has now: whoever is on it and has not ended. */
export const membersOn = (members: readonly Row[], plan: Id): number => members.filter((m) => same(m["plan_id"], plan) && m["status"] !== "ended").length;

export function PlansTab() {
  const data = useData();
  const t = useDeskT();
  const fmt = useFmt();
  const rows = data.members;
  if (rows === null || rows === undefined) return null;
  const covers = (plan: Row) =>
    rows.planServices
      .filter((link) => same(link["plan_id"], plan.id))
      .map((link) => text(data.services.find((s) => same(s.id, link["service_id"]))?.["name"]))
      .filter((name) => name !== null)
      .join(", ");
  const add = (
    <button type="button" className="lm-btn lm-btn--primary" onClick={() => openSheet({ kind: "plan", planId: null })}>
      <Plus size={15} aria-hidden="true" />
      {t("plan.add")}
    </button>
  );
  if (rows.plans.length === 0) {
    return (
      <section className="lm-card lm-empty-box lm-plans-empty">
        <BadgeCheck size={26} aria-hidden="true" />
        <strong>{t("plan.noneYet")}</strong>
        <div>{add}</div>
      </section>
    );
  }
  return (
    <>
      <div className="lm-page-head">
        <h2 className="lm-section-title">{t("settings.plans")}</h2>
        {add}
      </div>
      <div className="lm-card lm-table-wrap">
        <table className="lm-table lm-table--plans">
          <thead>
            <tr>
              <th scope="col">{t("plan.name")}</th>
              <th scope="col">{t("plan.price")}</th>
              <th scope="col">{t("plan.classes")}</th>
              <th scope="col">{t("plan.covers")}</th>
              <th scope="col">{t("plan.joiningFee")}</th>
              <th scope="col">{t("plan.minimum")}</th>
              <th scope="col">{t("plan.trial")}</th>
              <th scope="col">{t("plan.members")}</th>
              <th scope="col">{t("plan.active")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.plans.map((plan) => {
              const credits = num(plan["credits"]);
              const minimum = num(plan["minimum_periods"]);
              const trial = num(plan["trial_days"]);
              return (
                <tr key={String(plan.id)}>
                  <td>
                    <button type="button" className="lm-table-name" onClick={() => openSheet({ kind: "plan", planId: plan.id })}>
                      <strong dir="auto">{text(plan["name"])}</strong>
                    </button>
                  </td>
                  <td><Fig>{priceWord(t, fmt, plan)}</Fig></td>
                  <td>{credits === null ? t("member.unlimited") : t("plan.creditsEach", { per: t(`plan.per.${unitOf(plan)}` as DeskKey) }, credits)}</td>
                  <td dir="auto">{covers(plan) || "—"}</td>
                  <td><Fig>{num(plan["joining_fee"]) === null ? "—" : fmt.money(plan["joining_fee"])}</Fig></td>
                  <td>{minimum === null ? "—" : t(`plan.periods.${unitOf(plan)}` as DeskKey, {}, minimum)}</td>
                  <td>{trial === null ? "—" : t("plan.days", {}, trial)}</td>
                  <td><Fig>{membersOn(rows.members, plan.id)}</Fig></td>
                  <td>{plan["active"] === false ? <Chip>{t("plan.notOnSale")}</Chip> : <Chip tone="pos">{t("plan.onSale")}</Chip>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

export interface PlanForm {
  name: string;
  description: string;
  price: string;
  period: string;
  periodCount: string;
  credits: string;
  /** What the credits are for: `s:<service id>` or `c:<category id>`; empty with no credits. */
  creditsFor: string;
  joiningFee: string;
  minimum: string;
  trial: string;
  active: boolean;
  group: string;
}

/** What a plan's form refuses, field by field (the table's own rules, said before the write). */
export function planErrors(form: PlanForm, currency: string): Record<string, DeskKey> {
  const bad: Record<string, DeskKey> = {};
  const whole = (value: string, min: number, max: number) => /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max;
  if (form.name.trim() === "") bad["name"] = "plan.errName";
  if (!(Number(amountTyped(form.price, currency) ?? "") >= 1)) bad["price"] = "plan.errPrice";
  if (!whole(form.periodCount, 1, 12)) bad["periodCount"] = "plan.errEvery";
  if (form.credits !== "" && !whole(form.credits, 1, CREDITS_MAX)) bad["credits"] = "plan.errCredits";
  if (form.credits !== "" && form.creditsFor === "") bad["creditsFor"] = "plan.errCreditsFor";
  if (form.joiningFee !== "" && !(Number(amountTyped(form.joiningFee, currency) ?? "") > 0)) bad["joiningFee"] = "plan.errFee";
  if (form.minimum !== "" && !whole(form.minimum, 1, 60)) bad["minimum"] = "plan.errMinimum";
  if (form.trial !== "" && !whole(form.trial, 1, 90)) bad["trial"] = "plan.errTrial";
  return bad;
}

/** The plan row's values from the form: an empty field is no credits, no fee, no minimum, no trial. */
export function planValues(form: PlanForm, priceLocked: boolean, currency: string): Record<string, unknown> {
  const none = (value: string) => (value.trim() === "" ? null : value.trim());
  const credits = none(form.credits);
  const [kind, target] = credits === null || form.creditsFor === "" ? [null, null] : [form.creditsFor.slice(0, 1), form.creditsFor.slice(2)];
  return {
    name: form.name.trim(),
    description: none(form.description),
    ...(priceLocked ? {} : { price: amountTyped(form.price, currency) }),
    period: form.period,
    period_count: Number(form.periodCount),
    credits: credits === null ? null : Number(credits),
    credits_for: kind === "s" ? "item" : kind === "c" ? "category" : null,
    credits_service_id: kind === "s" ? target : null,
    credits_category_id: kind === "c" ? target : null,
    joining_fee: none(form.joiningFee) === null ? null : amountTyped(form.joiningFee, currency),
    minimum_periods: none(form.minimum) === null ? null : Number(form.minimum),
    trial_days: none(form.trial) === null ? null : Number(form.trial),
    active: form.active,
    offers_group: form.group === "" ? null : form.group,
  };
}

/** A stored sum as its field shows it: "220.00" is 220. */
const typedOf = (value: unknown): string => (num(value) === null ? "" : String(num(value)));
const digits = (value: string): string => value.replace(/[^0-9]/g, "");

export function PlanSheet({ planId }: { planId: Id | null }) {
  const data = useData();
  const { currency } = useEnv().door.facts();
  const t = useDeskT();
  const { busy, run } = useRun();
  const rows = data.members;
  const plan = planId === null ? undefined : rows?.plans.find((p) => same(p.id, planId));
  const links = useMemo(() => rows?.planServices.filter((l) => same(l["plan_id"], planId)) ?? [], [rows, planId]);
  const members = plan === undefined || rows === null || rows === undefined ? 0 : membersOn(rows.members, plan.id);
  const [unlocked, setUnlocked] = useState(false);
  const locked = members > 0 && !unlocked;
  const forOf = (p: Row | undefined): string => (p?.["credits_for"] === "item" ? `s:${String(p["credits_service_id"])}` : p?.["credits_for"] === "category" ? `c:${String(p["credits_category_id"])}` : "");
  const [form, setForm] = useState<PlanForm>({
    name: text(plan?.["name"]) ?? "",
    description: text(plan?.["description"]) ?? "",
    price: typedOf(plan?.["price"]),
    period: text(plan?.["period"]) ?? "month",
    periodCount: String(num(plan?.["period_count"]) ?? 1),
    credits: num(plan?.["credits"]) === null ? "" : String(num(plan?.["credits"])),
    creditsFor: forOf(plan),
    joiningFee: typedOf(plan?.["joining_fee"]),
    minimum: num(plan?.["minimum_periods"]) === null ? "" : String(num(plan?.["minimum_periods"])),
    trial: num(plan?.["trial_days"]) === null ? "" : String(num(plan?.["trial_days"])),
    active: plan?.["active"] !== false,
    group: plan?.["offers_group"] === null || plan?.["offers_group"] === undefined ? "" : String(plan["offers_group"]),
  });
  const [covers, setCovers] = useState<string[]>(() => links.map((l) => String(l["service_id"])));
  const [adding, setAdding] = useState("");
  const [errs, setErrs] = useState<Record<string, DeskKey>>({});
  if (rows === null || rows === undefined) return null;
  const set = (patch: Partial<PlanForm>) => setForm((f) => ({ ...f, ...patch }));
  const save = () => {
    const bad = planErrors(form, currency);
    setErrs(bad);
    if (Object.keys(bad).length > 0) return;
    const values = planValues(form, plan !== undefined && locked, currency);
    void run(async (d) => {
      if (d.createPlan === undefined || d.savePlan === undefined || d.addPlanService === undefined || d.removePlanService === undefined) return;
      const row = plan === undefined ? await d.createPlan(values) : await d.savePlan(plan, values);
      for (const id of covers) if (!links.some((l) => String(l["service_id"]) === id)) await d.addPlanService(row.id, id);
      for (const link of links) if (!covers.includes(String(link["service_id"]))) await d.removePlanService(link);
      closeSheet();
      return t("plan.saved", { name: form.name.trim() });
    });
  };
  const field = (id: string, key: keyof PlanForm, label: string, opts: { hint?: string; mono?: boolean; clean?: (v: string) => string; readOnly?: boolean; max?: number } = {}) => {
    const err = errs[key];
    const described = [opts.hint === undefined ? null : `${id}-hint`, err === undefined ? null : `${id}-err`].filter((x) => x !== null).join(" ");
    return (
      <div className="lm-field">
        <label htmlFor={id}>{label}</label>
        <input id={id} dir={opts.mono === true ? "ltr" : "auto"} className={opts.mono === true ? "lm-input-mono" : undefined} inputMode={opts.mono === true ? "decimal" : undefined} maxLength={opts.max} readOnly={opts.readOnly} value={String(form[key])} aria-invalid={err !== undefined} aria-describedby={described === "" ? undefined : described} onChange={(e) => { set({ [key]: opts.clean === undefined ? e.target.value : opts.clean(e.target.value) } as Partial<PlanForm>); setErrs({}); }} />
        {opts.hint !== undefined && <span id={`${id}-hint`} className="lm-hint">{opts.hint}</span>}
        {err !== undefined && <FieldError id={`${id}-err`}>{t(err)}</FieldError>}
      </div>
    );
  };
  const left = data.services.filter((s) => !covers.includes(String(s.id)));
  return (
    <Frame
      wide
      title={plan === undefined ? t("plan.new") : (text(plan["name"]) ?? "")}
      foot={
        <>
          <button type="button" className="lm-btn lm-btn--big" onClick={closeSheet}>
            {t("common.cancel")}
          </button>
          <button type="button" className="lm-btn lm-btn--primary lm-btn--big" disabled={busy} onClick={save}>
            {t("plan.save")}
          </button>
        </>
      }
    >
      <div className="lm-plan-grid">
        {field("lm-pf-name", "name", t("plan.name"), { max: 80 })}
        {field("lm-pf-what", "description", t("plan.what"), { max: 200 })}
        <div className="lm-stack-col lm-gap-8">
          {field("lm-pf-price", "price", t("plan.price"), { mono: true, clean: amountKeys, readOnly: plan !== undefined && locked, ...(plan !== undefined && locked ? { hint: t("plan.priceLocked") } : {}) })}
          {plan !== undefined && locked && (
            <span className="lm-plan-lock">
              <Lock size={14} aria-hidden="true" />
              <button type="button" className="lm-btn lm-self-start" onClick={() => setUnlocked(true)}>
                {t("plan.newPrice")}
              </button>
            </span>
          )}
          {plan !== undefined && members > 0 && unlocked && <span className="lm-hint">{t("plan.newPriceNote")}</span>}
        </div>
        <div className="lm-field">
          <label htmlFor="lm-pf-period">{t("plan.period")}</label>
          <span className="lm-row-gap">
            <input id="lm-pf-every" aria-label={t("plan.every")} className="lm-input-mono lm-input-short" inputMode="numeric" value={form.periodCount} aria-invalid={errs["periodCount"] !== undefined} onChange={(e) => { set({ periodCount: digits(e.target.value) }); setErrs({}); }} />
            <select id="lm-pf-period" value={form.period} onChange={(e) => set({ period: e.target.value })}>
              {PLAN_UNITS.map((u) => (
                <option key={u} value={u}>
                  {t(`plan.unit.${u}` as DeskKey)}
                </option>
              ))}
            </select>
          </span>
          {errs["periodCount"] !== undefined && <FieldError id="lm-pf-every-err">{t(errs["periodCount"])}</FieldError>}
        </div>
        {field("lm-pf-credits", "credits", t("plan.credits"), { mono: true, clean: digits, hint: t("plan.creditsHint") })}
        {form.credits !== "" && (
          <div className="lm-field">
            <label htmlFor="lm-pf-for">{t("plan.creditsFor")}</label>
            <select id="lm-pf-for" value={form.creditsFor} aria-invalid={errs["creditsFor"] !== undefined} aria-describedby={errs["creditsFor"] === undefined ? undefined : "lm-pf-for-err"} onChange={(e) => { set({ creditsFor: e.target.value }); setErrs({}); }}>
              <option value="">{t("plan.chooseFor")}</option>
              <optgroup label={t("nav.services")}>
                {data.services.map((s) => (
                  <option key={`s${String(s.id)}`} value={`s:${String(s.id)}`}>
                    {text(s["name"])}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t("service.category")}>
                {data.categories.map((c) => (
                  <option key={`c${String(c.id)}`} value={`c:${String(c.id)}`}>
                    {text(c["name"])}
                  </option>
                ))}
              </optgroup>
            </select>
            {errs["creditsFor"] !== undefined && <FieldError id="lm-pf-for-err">{t(errs["creditsFor"])}</FieldError>}
          </div>
        )}
        <div className="lm-field lm-plan-wide">
          <span className="lm-label" id="lm-pf-covers">{t("plan.coversLabel")}</span>
          <div className="lm-plan-chips" role="group" aria-labelledby="lm-pf-covers">
            {covers.map((id) => {
              const name = text(data.services.find((s) => same(s.id, id))?.["name"]) ?? id;
              return (
                <span key={id} className="lm-chip lm-chip--accent">
                  <bdi dir="auto">{name}</bdi>
                  <button type="button" className="lm-chip-x" aria-label={t("plan.removeService", { name })} onClick={() => setCovers(covers.filter((x) => x !== id))}>
                    <X size={12} aria-hidden="true" />
                  </button>
                </span>
              );
            })}
            {left.length > 0 && (
              <select aria-label={t("plan.addService")} value={adding} onChange={(e) => { if (e.target.value !== "") setCovers([...covers, e.target.value]); setAdding(""); }}>
                <option value="">{t("plan.addService")}</option>
                {left.map((s) => (
                  <option key={String(s.id)} value={String(s.id)}>
                    {text(s["name"])}
                  </option>
                ))}
              </select>
            )}
          </div>
          <span className="lm-hint">{t("plan.coversHint")}</span>
        </div>
        {field("lm-pf-fee", "joiningFee", t("plan.joiningFee"), { mono: true, clean: amountKeys })}
        {field("lm-pf-min", "minimum", t("plan.minimumLabel"), { mono: true, clean: digits })}
        {field("lm-pf-trial", "trial", t("plan.trialLabel"), { mono: true, clean: digits })}
        <div className="lm-field">
          <span className="lm-label" id="lm-pf-active">{t("plan.active")}</span>
          <span className="lm-with">
            <Switch on={form.active} labelledBy="lm-pf-active" onChange={(on) => set({ active: on })} />
            {form.active ? t("plan.onSale") : t("plan.notOnSale")}
          </span>
        </div>
        <fieldset className="lm-fieldset lm-plan-wide">
          <legend>{t("plan.offers")}</legend>
          {rows.groups === null ? (
            <p className="lm-hint">{t("plan.offersUnread")}</p>
          ) : (
            <div className="lm-field">
              <label htmlFor="lm-pf-group">{t("plan.group")}</label>
              <select id="lm-pf-group" value={form.group} aria-describedby="lm-pf-group-hint" onChange={(e) => set({ group: e.target.value })}>
                <option value="">{t("plan.noGroup")}</option>
                {rows.groups.map((g) => (
                  <option key={String(g.id)} value={String(g.id)}>
                    {text(g["name"])}
                  </option>
                ))}
              </select>
              <span id="lm-pf-group-hint" className="lm-hint">{t("plan.groupHint")}</span>
            </div>
          )}
        </fieldset>
      </div>
    </Frame>
  );
}
