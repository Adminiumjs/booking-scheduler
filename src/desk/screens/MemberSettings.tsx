/**
 * Settings › Memberships: Adminium's own settings block for
 * this app, drawn in the desk's look. Someone who manages payments
 * changes them here, as in Studio, and saves with the same confirmation;
 * anyone else reads the values as a list, with one line saying who changes
 * them: no switch, no greyed field. Switching memberships on or off
 * stays in Studio, where its steps are.
 */
import { Eye, Info, Lock } from "lucide-react";
import { useEffect, useState } from "react";

import type { MemberSettings } from "../door.ts";
import { useData, useRun } from "../env.tsx";
import { useDeskT, type DeskKey, type DeskT } from "../i18n/index.ts";
import { Chip, FieldError, Switch } from "../ui.tsx";

type Change = Partial<Omit<MemberSettings, "id" | "version">>;
type Rule = NonNullable<MemberSettings["failedRule"]>;

const RULES: { value: Rule; word: DeskKey; sub: DeskKey }[] = [
  { value: "lock", word: "mset.rule.lock", sub: "mset.rule.lockSub" },
  { value: "grace", word: "mset.rule.grace", sub: "mset.rule.graceSub" },
  { value: "provider", word: "mset.rule.provider", sub: "mset.rule.providerSub" },
];

/** The settings form's own errors, before Adminium is asked: days are 1 to 60, and a pay link needs its grace under "until it gives up". */
export function settingsErrors(form: MemberSettings): Record<string, DeskKey> {
  const bad: Record<string, DeskKey> = {};
  const days = (value: number | null) => value !== null && Number.isInteger(value) && value >= 1 && value <= 60;
  if (form.failedRule === null) bad["failedRule"] = "mset.errRule";
  if (form.failedRule === "grace" && !days(form.graceDays)) bad["graceDays"] = "mset.errDays";
  if (form.failedRule === "provider" && form.ways.includes("link") && !days(form.linkGraceDays)) bad["linkGraceDays"] = "mset.errDays";
  if (form.ways.includes("link") && !days(form.renewDaysBefore)) bad["renewDaysBefore"] = "mset.errDays";
  if (!form.ways.includes("provider") && !form.ways.includes("link")) bad["ways"] = "mset.errWays";
  return bad;
}

const onOff = (t: DeskT, on: boolean) => (on ? t("mset.on") : t("mset.off"));

function ruleWord(t: DeskT, s: MemberSettings): string {
  if (s.failedRule === null) return t("mset.notChosen");
  const word = t(RULES.find((r) => r.value === s.failedRule)!.word);
  return s.failedRule === "grace" && s.graceDays !== null ? `${word} · ${t("mset.days", {}, s.graceDays)}` : word;
}

/** The values as a list, for someone who may not change them. */
function ReadOnly({ s }: { s: MemberSettings }) {
  const t = useDeskT();
  const ways = [s.ways.includes("provider") ? t("mset.way.auto") : null, s.ways.includes("link") ? t("mset.way.link") : null].filter((w) => w !== null).join(" · ");
  const rows: [string, string][] = [
    [t("mset.upgrades"), onOff(t, s.upgradesAtOnce)],
    [t("mset.trials"), onOff(t, s.trialsOn)],
    [t("mset.needCard"), onOff(t, s.trialsNeedCard)],
    [t("mset.trialCredits"), onOff(t, s.trialCredits)],
    [t("mset.failed"), ruleWord(t, s)],
    [t("mset.ways"), ways],
    ...(s.ways.includes("link") && s.renewDaysBefore !== null ? [[t("mset.sendBefore"), t("mset.daysBefore", {}, s.renewDaysBefore)] as [string, string]] : []),
  ];
  return (
    <dl className="lm-mset-list">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function DaysField({ id, label, value, onChange, err, t }: { id: string; label: string; value: number | null; onChange: (v: number | null) => void; err: DeskKey | undefined; t: DeskT }) {
  return (
    <span className="lm-mset-days">
      <label htmlFor={id} className="lm-sr-only">{label}</label>
      <input id={id} inputMode="numeric" className="lm-input-mono lm-input-short" value={value === null ? "" : String(value)} aria-invalid={err !== undefined} aria-describedby={err === undefined ? undefined : `${id}-err`} onChange={(e) => { const d = e.target.value.replace(/[^0-9]/g, ""); onChange(d === "" ? null : Number(d)); }} />
      <span className="lm-muted-sm">{t("mset.daysUnit")}</span>
      {err !== undefined && <FieldError id={`${id}-err`}>{t(err)}</FieldError>}
    </span>
  );
}

function Editable({ s }: { s: MemberSettings }) {
  const t = useDeskT();
  const { busy, run } = useRun();
  const [form, setForm] = useState(s);
  const [errs, setErrs] = useState<Record<string, DeskKey>>({});
  useEffect(() => setForm(s), [s]);
  const set = (patch: Change) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrs({});
  };
  const change: Change = {};
  for (const key of ["upgradesAtOnce", "trialsOn", "trialsNeedCard", "trialCredits", "failedRule", "graceDays", "linkGraceDays", "renewDaysBefore", "ways"] as const) {
    if (JSON.stringify(form[key]) !== JSON.stringify(s[key])) (change as Record<string, unknown>)[key] = form[key];
  }
  const dirty = Object.keys(change).length > 0;
  const save = () => {
    const bad = settingsErrors(form);
    setErrs(bad);
    if (Object.keys(bad).length > 0) return;
    void run(async (d) => {
      if (d.saveMemberSettings === undefined) return;
      await d.saveMemberSettings(s, change);
      // The same confirmation as Studio's.
      return change.failedRule !== undefined || change.graceDays !== undefined || change.linkGraceDays !== undefined ? t("mset.savedRule") : t("toast.saved");
    });
  };
  const toggleWay = (way: "provider" | "link", on: boolean) => set({ ways: on ? [...form.ways.filter((w) => w !== way), way] : form.ways.filter((w) => w !== way) });
  const sw = (id: string, key: "upgradesAtOnce" | "trialsOn" | "trialsNeedCard" | "trialCredits", word: DeskKey, help?: DeskKey) => (
    <div className="lm-switch-row">
      <span>
        <strong id={id}>{t(word)}</strong>
        {help !== undefined && <small id={`${id}-help`} className="lm-hint">{t(help)}</small>}
      </span>
      <Switch on={form[key]} labelledBy={id} describedBy={help === undefined ? undefined : `${id}-help`} onChange={(on) => set({ [key]: on })} />
    </div>
  );
  return (
    <div className="lm-mset-grid">
      <fieldset className="lm-fieldset">
        <legend>{t("mset.may")}</legend>
        {sw("lm-ms-upg", "upgradesAtOnce", "mset.upgrades")}
        {sw("lm-ms-trials", "trialsOn", "mset.trials")}
        {sw("lm-ms-card", "trialsNeedCard", "mset.needCard", "mset.needCardHelp")}
        {sw("lm-ms-tc", "trialCredits", "mset.trialCredits", "mset.trialCreditsHelp")}
        <span className="lm-label">{t("mset.ways")}</span>
        <label className="lm-check">
          <input type="checkbox" checked={form.ways.includes("provider")} onChange={(e) => toggleWay("provider", e.target.checked)} />
          <span>
            <strong>{t("mset.way.auto")}</strong>
            <small>{t("mset.way.autoSub")}</small>
          </span>
        </label>
        <label className="lm-check">
          <input type="checkbox" checked={form.ways.includes("link")} onChange={(e) => toggleWay("link", e.target.checked)} />
          <span>
            <strong>{t("mset.way.link")}</strong>
            <small>{t("mset.way.linkSub")}</small>
          </span>
        </label>
        {errs["ways"] !== undefined && <FieldError id="lm-ms-ways-err">{t(errs["ways"])}</FieldError>}
        {form.ways.includes("link") && (
          <span className="lm-with">
            {t("mset.sendBefore")}
            <DaysField id="lm-ms-before" label={t("mset.sendBefore")} value={form.renewDaysBefore} onChange={(v) => set({ renewDaysBefore: v })} err={errs["renewDaysBefore"]} t={t} />
          </span>
        )}
      </fieldset>
      <fieldset className="lm-fieldset">
        <legend>{t("mset.failed")}</legend>
        <span className="lm-hint">{t("mset.failedHelp")}</span>
        {RULES.map((r) => (
          <label key={r.value} className="lm-check lm-check--box">
            <input type="radio" name="lm-ms-rule" checked={form.failedRule === r.value} onChange={() => set({ failedRule: r.value })} />
            <span>
              <strong>{t(r.word)}</strong>
              <small>{t(r.sub)}</small>
              {r.value === "grace" && form.failedRule === "grace" && <DaysField id="lm-ms-grace" label={t("mset.graceDays")} value={form.graceDays} onChange={(v) => set({ graceDays: v })} err={errs["graceDays"]} t={t} />}
              {r.value === "provider" && form.failedRule === "provider" && form.ways.includes("link") && (
                <span className="lm-mset-linkgrace">
                  <strong>{t("mset.linkGrace")}</strong>
                  <small>{t("mset.linkGraceHelp")}</small>
                  <DaysField id="lm-ms-lgrace" label={t("mset.linkGrace")} value={form.linkGraceDays} onChange={(v) => set({ linkGraceDays: v })} err={errs["linkGraceDays"]} t={t} />
                </span>
              )}
            </span>
          </label>
        ))}
        {errs["failedRule"] !== undefined && <FieldError id="lm-ms-rule-err">{t(errs["failedRule"])}</FieldError>}
        <p className="lm-sheet-line">
          <Lock size={14} aria-hidden="true" />
          {t("mset.firstLocks")}
        </p>
        <p className="lm-sheet-line">
          <Info size={14} aria-hidden="true" />
          {t("mset.nextFailure")}
        </p>
        {dirty && (
          <div className="lm-row-gap lm-end-row">
            <button type="button" className="lm-btn" onClick={() => setForm(s)}>
              {t("common.cancel")}
            </button>
            <button type="button" className="lm-btn lm-btn--primary" disabled={busy} onClick={save}>
              {t("mset.save")}
            </button>
          </div>
        )}
      </fieldset>
    </div>
  );
}

export function MemberSettingsTab() {
  const data = useData();
  const t = useDeskT();
  const rows = data.members;
  if (rows === null || rows === undefined) return null;
  const s = rows.settings;
  const on = rows.on;
  return (
    <section className="lm-card" aria-labelledby="lm-mset-h">
      <div className="lm-card-head">
        <h2 id="lm-mset-h">{t("settings.memberships")}</h2>
        {on !== null && <Chip tone={on ? "pos" : "neutral"}>{on ? t("mset.on") : t("mset.off")}</Chip>}
        <span className="lm-muted-sm lm-push">{t("mset.adminiums")}</span>
      </div>
      <div className="lm-pad lm-stack-col">
        {on === false && <p className="lm-hint">{t("members.off")}</p>}
        {(s === null || !rows.canManage) && (
          <p role="note" className="lm-member-notice is-info">
            <Eye size={15} aria-hidden="true" />
            <span>{t("mset.readOnly")}</span>
          </p>
        )}
        {s !== null && (rows.canManage ? <Editable s={s} /> : <ReadOnly s={s} />)}
      </div>
    </section>
  );
}
