/**
 * The studio's legal pages: the legal notice, the withdrawal information with the EU's model form after
 * it, and "Cancel a contract" in its two steps and its one done page.
 *
 * Rules screens: the app draws them, never a skin. The texts are the studio's own, from its settings; an empty
 * one says the studio has not written it yet. The model form is the statutory one (`../../legal/texts.ts`).
 *
 * "Cancel a contract" looks nothing up. Step 1 asks for the name, the booking or order number as typed, the whole
 * or a part of it (as typed) and an e-mail; step 2 repeats it with "Confirm the cancellation"; the server stamps when it
 * was received. Every case gets the same done page, whatever was typed. The human check is invisible (the engine's proof
 * of work, solved before the write is sent); its caps per address and per IP answer "Too many tries" on step 2.
 * A field Adminium refuses is said on that field (Maker's review fix).
 *
 * The cancel page ("Verträge hier kündigen", § 312k BGB) is its own page, below: one page with only the law's fields
 * and "jetzt kündigen", then the declaration to print or save.
 *
 * Product research, not legal advice (`workplan/84-research/F-law-per-app.md`).
 */
import { checkCancellation } from "@adminiumjs/legal-kit";
import { PublicApiError } from "@adminiumjs/public-client";
import { useEffect, useRef, useState } from "react";

import { NAME_MAX } from "../../limits.ts";
import { useApp } from "../app.tsx";
import type { WithdrawalReceipt, WithdrawState } from "../door.ts";
import { dayOf, fmtDayYear, fmtTime, minutesOf } from "../format.ts";
import { ModelForm, OwnerText, PrintButton, useLegal } from "../legal.tsx";
import type { PublicCancelFormReceipt, PublicWithdrawPreview } from "../memberships/api.ts";
import { Amount, planMoney, said as withParts } from "../memberships/parts.tsx";
import { Err, Icon, Rows } from "../parts.tsx";
import { looksLikeEmail } from "../rules.ts";

function TextPage({ title, text, children }: { title: string; text: string | null; children?: React.ReactNode }) {
  const { l } = useLegal();
  return (
    <main id="lm-main" className="lm-narrow-page lm-legal-page" style={{ maxWidth: 720, paddingBlock: "clamp(24px,4cqi,44px)" }}>
      <div className="lm-legal-head">
        <h1 className="lm-title">{title}</h1>
        <PrintButton label={l("print")} />
      </div>
      {text === null ? <p className="lm-note info">{l("notWritten")}</p> : <OwnerText text={text} />}
      {children}
    </main>
  );
}

export function LegalNoticePage() {
  const { studio } = useApp();
  const { l } = useLegal();
  return <TextPage title={l("legalNotice")} text={studio.legal.legalNotice} />;
}

export function WithdrawalPage() {
  const { studio } = useApp();
  const { l } = useLegal();
  return (
    <TextPage title={l("withdrawal")} text={studio.legal.withdrawalInfo}>
      <ModelForm />
    </TextPage>
  );
}

// ── "Cancel a contract" ───────────────────────────────────────────────────

type Scope = "all" | "some";
interface Typed {
  name: string;
  ref: string;
  scope: Scope;
  which: string;
  email: string;
}
type FieldName = "name" | "ref" | "which" | "email";
type Errors = Partial<Record<FieldName, string>>;

/** The `withdrawals` columns' lengths. */
const MAX = { name: NAME_MAX, ref: 40, which: 200, email: 254 } as const;
const FIELD_ID: Record<FieldName, string> = { name: "lm-wd-name", ref: "lm-wd-ref", which: "lm-wd-which", email: "lm-wd-email" };
/** The column Adminium names in a refusal, as the form's field. */
const FIELD_OF: Record<string, FieldName | undefined> = { name: "name", order_ref: "ref", which: "which", email: "email" };
/**
 * What Adminium's plain-text rule refuses in what is typed (`plainText` on the columns): no `/ # @ < > = %`, no web
 * address, and no more digits than the column takes (so a receipt to any address never carries a phone number). Said on
 * the field before step 2, rather than as a refusal after it.
 */
const NOT_PLAIN = /[/#@<>=%]|:\/\/|www\./i;
const DIGITS = { name: 0, ref: 8, which: 6 } as const;
const digitsIn = (s: string) => (s.match(/\p{Nd}/gu) ?? []).length;
/** One line, as the column keeps it: a new line typed in the box is a space. */
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

export function errorsOf(v: Typed, l: ReturnType<typeof useLegal>["l"]): Errors {
  const plain = (value: string, field: "name" | "ref" | "which"): string | undefined => {
    if (NOT_PLAIN.test(value)) return l("wdErrPlain");
    if (digitsIn(value) > DIGITS[field]) return l("wdErrDigits");
    return undefined;
  };
  const e: Errors = {};
  if (v.name.trim() === "") e.name = l("wdErrName");
  else if (plain(v.name, "name") !== undefined) e.name = plain(v.name, "name");
  if (v.ref.trim() === "") e.ref = l("wdErrRef");
  else if (plain(v.ref, "ref") !== undefined) e.ref = plain(v.ref, "ref");
  if (v.scope === "some" && v.which.trim() === "") e.which = l("wdErrWhich");
  else if (v.scope === "some" && plain(v.which, "which") !== undefined) e.which = plain(v.which, "which");
  if (!looksLikeEmail(v.email)) e.email = l("wdErrEmail");
  return e;
}

/** A refusal's column, wherever the client keeps it. */
function refusedColumn(error: unknown): string | null {
  if (!(error instanceof PublicApiError)) return null;
  const p = error.params as Record<string, unknown>;
  const column = p["column"] ?? (p["fields"] !== null && typeof p["fields"] === "object" ? Object.keys(p["fields"] as object)[0] : undefined);
  return typeof column === "string" ? column : null;
}

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string | undefined; children: React.ReactNode }) {
  return (
    <div className="lm-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint !== undefined ? (
        <div id={`${id}-hint`} className="lm-hint">
          {hint}
        </div>
      ) : null}
      {error !== undefined ? <Err id={`${id}-err`}>{error}</Err> : null}
    </div>
  );
}

const describedBy = (id: string, hint: boolean, error: string | undefined) => [hint ? `${id}-hint` : null, error === undefined ? null : `${id}-err`].filter(Boolean).join(" ") || undefined;

export function WithdrawPage() {
  const app = useApp();
  const { door, me, clock, studio, locale, announce, route, members } = app;
  const { l, locked } = useLegal();
  const [open, setOpen] = useState<WithdrawState | null>(null);
  const [asking, setAsking] = useState(0);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [v, setV] = useState<Typed>({ name: String(me?.["name"] ?? ""), ref: "", scope: "all", which: "", email: String(me?.["email"] ?? "") });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<"tooMany" | "failed" | null>(null);
  const [receipt, setReceipt] = useState<WithdrawalReceipt | null>(null);
  const key = useRef<string | null>(null);
  const focusNext = useRef<string | null>(null);
  // Withdrawing from a membership (`?membership=<id>`, from Your membership): Adminium ends it and refunds what is
  // owed, and the declaration goes to the studio as any other.
  const memberId = route.query.get("membership");
  const member = memberId === null ? null : (members.mine?.memberships.find((m) => m.id === memberId && m.actions.includes("withdraw")) ?? null);
  const memberPlan = member === null ? undefined : members.offer?.plans.find((p) => p.key === member.plan);
  const [owed, setOwed] = useState<PublicWithdrawPreview | null>(null);
  const ended = useRef(false);

  useEffect(() => {
    if (member === null || members.door === null) return;
    let on = true;
    // Its number is the first period's, as the welcome mail names it.
    void members.door
      .payments(member)
      .then((list) => {
        const first = [...list].reverse().find((p) => p.kind === "period");
        if (on && first !== undefined) setV((now) => (now.ref === "" ? { ...now, ref: first.code } : now));
      })
      .catch(() => undefined);
    void members.door
      .withdrawPreview?.(member.id)
      .then((answer) => on && setOwed(answer))
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [member, members.door]);

  useEffect(() => {
    let on = true;
    void door.withdrawState().then((state) => {
      if (on) setOpen(state);
    });
    return () => {
      on = false;
    };
  }, [door, asking]);

  // Each step starts at its heading, and a wrong field takes the focus.
  useEffect(() => {
    if (focusNext.current === null) return;
    document.getElementById(focusNext.current)?.focus();
    focusNext.current = null;
  });

  const received = receipt?.receivedAt ? `${fmtDayYear(clock, dayOf(clock, receipt.receivedAt))} · ${fmtTime(clock, minutesOf(clock, receipt.receivedAt))}` : "";

  /** A change is a new attempt: the next send gets a new retry key. */
  const edit = (field: FieldName | "scope", next: Partial<Typed>) => {
    setV({ ...v, ...next });
    key.current = null;
    if (field !== "scope" && errors[field] !== undefined) setErrors({ ...errors, [field]: undefined });
  };

  const next = () => {
    const found = errorsOf(v, l);
    setErrors(found);
    const first = (["name", "ref", "which", "email"] as const).find((k) => found[k] !== undefined);
    if (first !== undefined) {
      focusNext.current = FIELD_ID[first];
      announce(found[first]!);
      return;
    }
    setRefusal(null);
    setStep(2);
    focusNext.current = "lm-wd-h";
  };

  const confirm = async () => {
    if (busy) return;
    key.current ??= door.newKey();
    setBusy(true);
    setRefusal(null);
    try {
      if (member !== null && members.door !== null && !ended.current) {
        await members.door.withdraw(member.id);
        ended.current = true;
      }
      const made = await door.withdraw(
        {
          name: v.name.trim(),
          order_ref: v.ref.trim(),
          scope: v.scope,
          ...(v.scope === "some" ? { which: oneLine(v.which) } : {}),
          email: v.email.trim(),
          language: locale,
        },
        key.current,
      );
      key.current = null;
      setReceipt(made);
      setStep(3);
      focusNext.current = "lm-wd-h";
      announce(l("wdDone"));
    } catch (error) {
      // The rate limit, or the caps per address and per IP: both are "too many tries".
      const tooMany = error instanceof PublicApiError && (error.status === 429 || error.code === "PUBLIC_LIMIT_REACHED" || error.code === "PUBLIC_RATE_LIMITED");
      // A field Adminium refused (its plain-text rule, a malformed address): back to step 1, said on that field.
      const field = tooMany ? undefined : FIELD_OF[refusedColumn(error) ?? ""];
      if (field !== undefined) {
        const said = field === "email" ? l("wdErrEmail") : l("wdErrPlain");
        setErrors({ [field]: said });
        setStep(1);
        focusNext.current = FIELD_ID[field];
        announce(said);
        return;
      }
      setRefusal(tooMany ? "tooMany" : "failed");
      announce(l(tooMany ? "wdTooMany" : "wdFailed"));
    } finally {
      setBusy(false);
    }
  };

  const declared = (extra: { label: string; value: string; mono?: 5 }[] = []) => (
    <Rows
      rows={[
        ...extra,
        { label: l("wdKName"), value: v.name.trim() },
        { label: l("wdKRef"), value: v.ref.trim(), mono: 5 },
        { label: l("wdKCancelling"), value: v.scope === "some" ? l("wdSomeOf", { which: oneLine(v.which) }) : l("wdAll") },
        { label: l("wdKReceipt"), value: v.email.trim() },
      ]}
    />
  );

  // No door on this install, or the studio not reached just now: never "not open here" for a slow network. Both give the
  // e-mail way, which cancels as well; only the second can be tried again.
  if (open === "none" || open === "unreachable") {
    return (
      <main id="lm-main" className="lm-narrow-page lm-legal-page" style={{ maxWidth: 640, paddingBlock: "clamp(24px,4cqi,44px)" }}>
        <h1 id="lm-wd-h" className="lm-title" tabIndex={-1}>
          {locked.cancelContract}
        </h1>
        {open === "none" ? (
          <p className="lm-note info">{l("wdUnavailable", { email: studio.email })}</p>
        ) : (
          <>
            <p className="lm-note warn" role="alert">
              {l("wdUnreachable", { email: studio.email })}
            </p>
            <div className="lm-legal-actions">
              <button
                type="button"
                className="lm-btn large"
                onClick={() => {
                  setOpen(null);
                  setAsking((n) => n + 1);
                }}
              >
                <Icon name="rotate-ccw" size={15} />
                {l("wdRetry")}
              </button>
            </div>
          </>
        )}
      </main>
    );
  }

  if (step === 3 && receipt !== null) {
    return (
      <main id="lm-main" className="lm-narrow-page lm-legal-page" style={{ maxWidth: 640, paddingBlock: "clamp(24px,4cqi,44px)" }}>
        <section className="lm-card lm-legal-done" role="status" aria-labelledby="lm-wd-h">
          <span className="lm-badge" aria-hidden="true">
            <Icon name="check" size={26} />
          </span>
          <h1 id="lm-wd-h" className="lm-title" tabIndex={-1}>
            {l("wdDone")}
          </h1>
          <p>{l("wdDoneBody", { when: received, email: v.email.trim() })}</p>
          {member === null ? null : <p>{owed === null ? app.t("mb.wdEnded") : withParts(app.t("mb.wdEndedAmt"), { amt: <Amount>{planMoney(app, memberPlan?.currency ?? clock.currency, owed.refund)}</Amount> })}</p>}
          {declared([
            { label: l("wdKReference"), value: receipt.number ?? "", mono: 5 },
            { label: l("wdKReceived"), value: received, mono: 5 },
          ])}
          <div className="lm-legal-actions" data-noprint="">
            <PrintButton label={l("wdPrint")} />
          </div>
        </section>
      </main>
    );
  }

  if (step === 2) {
    return (
      <main id="lm-main" className="lm-narrow-page lm-legal-page" style={{ maxWidth: 640, paddingBlock: "clamp(24px,4cqi,44px)" }}>
        <p className="lm-eyebrow lm-mono">{l("wdStep2")}</p>
        <h1 id="lm-wd-h" className="lm-title" tabIndex={-1}>
          {l("wdCheck")}
        </h1>
        <p className="lm-sub">{l("wdCheckLead")}</p>
        <section className="lm-card lm-legal-card" aria-labelledby="lm-wd-h">
          {member === null ? null : (
            <p className="lm-note info">
              <Icon name="info" size={16} />
              <span>
                {owed === null
                  ? app.t("mb.wdNoFigure")
                  : withParts(app.t("mb.wdOwed"), { owed: <Amount>{planMoney(app, memberPlan?.currency ?? clock.currency, owed.owed)}</Amount>, refund: <Amount>{planMoney(app, memberPlan?.currency ?? clock.currency, owed.refund)}</Amount> })}
              </span>
            </p>
          )}
          {declared()}
          {refusal !== null ? (
            <div role="alert">
              <Err id="lm-wd-err">{l(refusal === "tooMany" ? "wdTooMany" : "wdFailed")}</Err>
            </div>
          ) : null}
          <div className="lm-legal-actions">
            <button type="button" className="lm-btn primary large" aria-busy={busy} disabled={busy} onClick={() => void confirm()}>
              {busy ? <Icon name="loader-circle" size={17} className="lm-spin" /> : null}
              {locked.confirmCancel}
            </button>
            <button
              type="button"
              className="lm-btn large"
              onClick={() => {
                setRefusal(null);
                setStep(1);
                focusNext.current = "lm-wd-h";
              }}
            >
              <Icon name="arrow-left" size={15} />
              {l("wdBack")}
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main id="lm-main" className="lm-narrow-page lm-legal-page" style={{ maxWidth: 640, paddingBlock: "clamp(24px,4cqi,44px)" }}>
      <p className="lm-eyebrow lm-mono">{l("wdStep1")}</p>
      <h1 id="lm-wd-h" className="lm-title" tabIndex={-1}>
        {locked.cancelContract}
      </h1>
      <p className="lm-sub">{l("wdLead")}</p>
      {member === null ? null : (
        <p className="lm-note info" style={{ marginBottom: 14 }}>
          <Icon name="info" size={16} />
          <span>{app.t("mb.wdFrom", { plan: memberPlan?.name ?? "" })}</span>
        </p>
      )}
      <form
        noValidate
        className="lm-card lm-legal-card lm-col"
        aria-labelledby="lm-wd-h"
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        <Field id={FIELD_ID.name} label={l("wdName")} error={errors.name}>
          <input id={FIELD_ID.name} className="lm-input" dir="auto" autoComplete="name" maxLength={MAX.name} value={v.name} aria-invalid={errors.name !== undefined} aria-describedby={describedBy(FIELD_ID.name, false, errors.name)} onChange={(e) => edit("name", { name: e.target.value })} />
        </Field>
        <Field id={FIELD_ID.ref} label={l("wdRef")} hint={l("wdRefHint")} error={errors.ref}>
          <input id={FIELD_ID.ref} className="lm-input lm-mono" dir="ltr" autoComplete="off" spellCheck={false} maxLength={MAX.ref} value={v.ref} aria-invalid={errors.ref !== undefined} aria-describedby={describedBy(FIELD_ID.ref, true, errors.ref)} onChange={(e) => edit("ref", { ref: e.target.value })} />
        </Field>
        <fieldset className="lm-legal-scope">
          <legend className="lm-label">{l("wdWhat")}</legend>
          {(["all", "some"] as const).map((scope) => (
            <label key={scope} className="lm-check">
              <input type="radio" name="lm-wd-scope" value={scope} checked={v.scope === scope} onChange={() => edit("scope", { scope })} />
              <span>{l(scope === "all" ? "wdAll" : "wdSome")}</span>
            </label>
          ))}
          {v.scope === "some" ? (
            <Field id={FIELD_ID.which} label={l("wdWhich")} hint={l("wdWhichHint")} error={errors.which}>
              <textarea id={FIELD_ID.which} className="lm-input" dir="auto" rows={2} maxLength={MAX.which} value={v.which} aria-invalid={errors.which !== undefined} aria-describedby={describedBy(FIELD_ID.which, true, errors.which)} onChange={(e) => edit("which", { which: e.target.value })} />
            </Field>
          ) : null}
        </fieldset>
        <Field id={FIELD_ID.email} label={l("wdEmail")} error={errors.email}>
          <input id={FIELD_ID.email} className="lm-input" type="email" dir="ltr" inputMode="email" autoComplete="email" maxLength={MAX.email} value={v.email} aria-invalid={errors.email !== undefined} aria-describedby={describedBy(FIELD_ID.email, false, errors.email)} onChange={(e) => edit("email", { email: e.target.value })} />
        </Field>
        <button type="submit" className="lm-btn primary large" disabled={open === null}>
          {l("wdNext")}
        </button>
      </form>
    </main>
  );
}

// ── The cancel page (§ 312k BGB) ───────────────────────────────────────────

interface Cancelling {
  kind: "ordinary" | "extraordinary";
  reason: string;
  name: string;
  email: string;
  plan: string;
  /** "" for the earliest possible end, else a day (`YYYY-MM-DD`). */
  endsOn: string;
  endsWhen: "earliest" | "day";
}
type CancelField = "name" | "email" | "reason" | "endsOn";
const CX_ID: Record<CancelField, string> = { name: "lm-cx-name", email: "lm-cx-email", reason: "lm-cx-reason", endsOn: "lm-cx-day" };
const CX_REASON_MAX = 500;

/** The page's own check, by the kit's rules (`checkCancellation`); Adminium holds what it is sent to the same. */
export function cancelErrorsOf(v: Cancelling, l: ReturnType<typeof useLegal>["l"]): Partial<Record<CancelField, string>> {
  const found = checkCancellation({ kind: v.kind, name: v.name, email: v.email, reason: v.kind === "extraordinary" ? v.reason : null, endsOn: v.endsWhen === "day" ? v.endsOn : null });
  const out: Partial<Record<CancelField, string>> = {};
  if (found.name !== undefined) out.name = found.name === "missing" ? l("cxErrName") : found.name === "digits" ? l("wdErrDigits") : l("wdErrPlain");
  if (found.email !== undefined) out.email = l("wdErrEmail");
  if (found.reason !== undefined) out.reason = found.reason === "missing" ? l("cxErrReason") : found.reason === "digits" ? l("wdErrDigits") : l("wdErrPlain");
  if (found.endsOn !== undefined || (v.endsWhen === "day" && v.endsOn.trim() === "")) out.endsOn = l("cxErrDay");
  return out;
}

/**
 * "Verträge hier kündigen": the page that button opens, with no sign-in and nothing between. It holds only what the
 * law asks for — the type of cancellation and, for an extraordinary one, its reason; the name; the e-mail the
 * confirmation goes to; the membership, where more than one is sold; the end, the earliest possible unless a day is
 * named — and "jetzt kündigen". No offer, no pause and no feedback here (BGH I ZR 200/25). Once sent, the declaration is
 * shown with the moment it arrived, to print or save (§ 312k(3) BGB); the confirmation goes by e-mail at once.
 */
export function CancelPage() {
  const app = useApp();
  const { me, clock, studio, locale, announce, members } = app;
  const { l, locked } = useLegal();
  const words = locked.cancelPage;
  const plans = members.offer?.plans ?? [];
  const held = members.mine?.memberships.filter((m) => m.status !== "ended") ?? [];
  const [v, setV] = useState<Cancelling>({ kind: "ordinary", reason: "", name: String(me?.["name"] ?? ""), email: String(me?.["email"] ?? ""), plan: held.length === 1 ? held[0]!.plan : "", endsOn: "", endsWhen: "earliest" });
  const [errors, setErrors] = useState<Partial<Record<CancelField, string>>>({});
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<"tooMany" | "failed" | null>(null);
  const [receipt, setReceipt] = useState<PublicCancelFormReceipt | null>(null);
  const focusNext = useRef<string | null>(null);
  const send = members.door?.cancelForm;

  useEffect(() => {
    if (focusNext.current === null) return;
    document.getElementById(focusNext.current)?.focus();
    focusNext.current = null;
  });

  const edit = (next: Partial<Cancelling>, field?: CancelField) => {
    setV({ ...v, ...next });
    if (field !== undefined && errors[field] !== undefined) setErrors({ ...errors, [field]: undefined });
  };
  const planName = (key: string) => plans.find((p) => p.key === key)?.name ?? key;
  const day = (iso: string) => fmtDayYear(clock, iso.slice(0, 10));

  const submit = async () => {
    if (busy || send === undefined) return;
    const found = cancelErrorsOf(v, l);
    setErrors(found);
    const first = (["name", "email", "reason", "endsOn"] as const).find((k) => found[k] !== undefined);
    if (first !== undefined) {
      focusNext.current = CX_ID[first];
      announce(found[first]!);
      return;
    }
    setBusy(true);
    setRefusal(null);
    try {
      const made = await send({
        kind: v.kind,
        ...(v.kind === "extraordinary" ? { reason: v.reason.replace(/\s+/g, " ").trim() } : {}),
        name: v.name.trim(),
        email: v.email.trim(),
        ...(v.plan === "" ? {} : { plan: v.plan }),
        ...(v.endsWhen === "day" ? { endsOn: v.endsOn } : {}),
        locale,
      });
      setReceipt(made);
      focusNext.current = "lm-cx-h";
      announce(l("cxDone"));
    } catch (error) {
      const tooMany = error instanceof PublicApiError && (error.status === 429 || error.code === "PUBLIC_LIMIT_REACHED" || error.code === "PUBLIC_RATE_LIMITED");
      setRefusal(tooMany ? "tooMany" : "failed");
      announce(l(tooMany ? "wdTooMany" : "wdFailed"));
    } finally {
      setBusy(false);
    }
  };

  if (send === undefined) {
    return (
      <main id="lm-main" className="lm-narrow-page lm-legal-page" style={{ maxWidth: 640, paddingBlock: "clamp(24px,4cqi,44px)" }}>
        <h1 id="lm-cx-h" className="lm-title" tabIndex={-1}>
          {words.start}
        </h1>
        <p className="lm-note info">{l("cxUnavailable", { email: studio.email })}</p>
      </main>
    );
  }

  if (receipt !== null) {
    const received = `${fmtDayYear(clock, dayOf(clock, receipt.receivedAt))} · ${fmtTime(clock, minutesOf(clock, receipt.receivedAt))}`;
    return (
      <main id="lm-main" className="lm-narrow-page lm-legal-page" style={{ maxWidth: 640, paddingBlock: "clamp(24px,4cqi,44px)" }}>
        <section className="lm-card lm-legal-done" role="status" aria-labelledby="lm-cx-h">
          <span className="lm-badge" aria-hidden="true">
            <Icon name="check" size={26} />
          </span>
          <h1 id="lm-cx-h" className="lm-title" tabIndex={-1}>
            {l("cxDone")}
          </h1>
          <p>{l("cxDoneBody", { when: received, email: receipt.sentTo })}</p>
          <Rows
            rows={[
              { label: l("cxKKind"), value: receipt.kind === "extraordinary" ? words.extraordinary : words.ordinary },
              ...(receipt.kind === "extraordinary" ? [{ label: words.reason, value: v.reason.replace(/\s+/g, " ").trim() }] : []),
              ...(receipt.plan === null ? [] : [{ label: l("cxKPlan"), value: planName(receipt.plan) }]),
              { label: l("cxKEnd"), value: receipt.endsOn === null ? words.earliest : day(receipt.endsOn) },
              { label: l("wdKName"), value: v.name.trim() },
              { label: l("wdKReceipt"), value: v.email.trim() },
              { label: l("wdKReceived"), value: received, mono: 5 },
            ]}
          />
          <div className="lm-legal-actions" data-noprint="">
            <PrintButton label={l("wdPrint")} />
          </div>
        </section>
      </main>
    );
  }

  return (
    <main id="lm-main" className="lm-narrow-page lm-legal-page" style={{ maxWidth: 640, paddingBlock: "clamp(24px,4cqi,44px)" }}>
      <h1 id="lm-cx-h" className="lm-title" tabIndex={-1}>
        {words.start}
      </h1>
      <p className="lm-sub">{l("cxLead")}</p>
      <form
        noValidate
        className="lm-card lm-legal-card lm-col"
        aria-labelledby="lm-cx-h"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <fieldset className="lm-legal-scope">
          <legend className="lm-label">{l("cxKind")}</legend>
          {(["ordinary", "extraordinary"] as const).map((kind) => (
            <label key={kind} className="lm-check">
              <input type="radio" name="lm-cx-kind" value={kind} checked={v.kind === kind} onChange={() => edit({ kind }, "reason")} />
              <span>{kind === "ordinary" ? words.ordinary : words.extraordinary}</span>
            </label>
          ))}
          {v.kind === "extraordinary" ? (
            <Field id={CX_ID.reason} label={words.reason} error={errors.reason}>
              <textarea id={CX_ID.reason} className="lm-input" dir="auto" rows={3} maxLength={CX_REASON_MAX} value={v.reason} aria-invalid={errors.reason !== undefined} aria-describedby={describedBy(CX_ID.reason, false, errors.reason)} onChange={(e) => edit({ reason: e.target.value }, "reason")} />
            </Field>
          ) : null}
        </fieldset>
        <Field id={CX_ID.name} label={l("wdName")} error={errors.name}>
          <input id={CX_ID.name} className="lm-input" dir="auto" autoComplete="name" maxLength={NAME_MAX} value={v.name} aria-invalid={errors.name !== undefined} aria-describedby={describedBy(CX_ID.name, false, errors.name)} onChange={(e) => edit({ name: e.target.value }, "name")} />
        </Field>
        <Field id={CX_ID.email} label={l("cxEmail")} error={errors.email}>
          <input id={CX_ID.email} className="lm-input" type="email" dir="ltr" inputMode="email" autoComplete="email" maxLength={254} value={v.email} aria-invalid={errors.email !== undefined} aria-describedby={describedBy(CX_ID.email, false, errors.email)} onChange={(e) => edit({ email: e.target.value }, "email")} />
        </Field>
        {plans.length > 1 ? (
          <div className="lm-field">
            <label htmlFor="lm-cx-plan">{l("cxPlan")}</label>
            <select id="lm-cx-plan" className="lm-input" value={v.plan} onChange={(e) => edit({ plan: e.target.value })}>
              <option value="">{l("cxPlanAny")}</option>
              {plans.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <fieldset className="lm-legal-scope">
          <legend className="lm-label">{l("cxEnd")}</legend>
          {(["earliest", "day"] as const).map((when) => (
            <label key={when} className="lm-check">
              <input type="radio" name="lm-cx-end" value={when} checked={v.endsWhen === when} onChange={() => edit({ endsWhen: when }, "endsOn")} />
              <span>{when === "earliest" ? words.earliest : words.onDay}</span>
            </label>
          ))}
          {v.endsWhen === "day" ? (
            <Field id={CX_ID.endsOn} label={l("cxDay")} error={errors.endsOn}>
              <input id={CX_ID.endsOn} className="lm-input" type="date" dir="ltr" value={v.endsOn} aria-invalid={errors.endsOn !== undefined} aria-describedby={describedBy(CX_ID.endsOn, false, errors.endsOn)} onChange={(e) => edit({ endsOn: e.target.value }, "endsOn")} />
            </Field>
          ) : null}
        </fieldset>
        {refusal !== null ? (
          <div role="alert">
            <Err id="lm-cx-err">{l(refusal === "tooMany" ? "wdTooMany" : "wdFailed")}</Err>
          </div>
        ) : null}
        <button type="submit" className="lm-btn primary large" aria-busy={busy} disabled={busy}>
          {busy ? <Icon name="loader-circle" size={17} className="lm-spin" /> : null}
          {words.confirm}
        </button>
      </form>
    </main>
  );
}
