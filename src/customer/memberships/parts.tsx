/**
 * The small pieces the membership pages repeat: a plan's price and rhythm in words, a membership's chip, the card a
 * hand-off or a way back draws, and the account's two tabs.
 */
import type { ReactNode } from "react";

import { A, useApp, type AppValue } from "../app.tsx";
import { fmtDay, fmtMoney } from "../format.ts";
import { Icon, Rows } from "../parts.tsx";
import type { Word } from "../words/index.ts";
import type { PublicMembershipPlan } from "./api.ts";
import { chipOf } from "./state.ts";
import type { PublicMembership } from "./api.ts";

type Period = PublicMembershipPlan["period"];
type Rhythm = Pick<PublicMembershipPlan, "period" | "periodCount">;

/** An amount of a plan, in the plan's own currency. */
export const planMoney = (app: Pick<AppValue, "clock">, currency: string, value: unknown): string => fmtMoney({ ...app.clock, currency }, value);

const PER: Record<Period, Word> = { day: "mb.per.day", week: "mb.per.week", month: "mb.per.month", year: "mb.per.year" };
const EACH: Record<Period, Word> = { day: "mb.each.day", week: "mb.each.week", month: "mb.each.month", year: "mb.each.year" };
const EVERY: Record<Period, Word> = { day: "mb.everyN.day", week: "mb.everyN.week", month: "mb.everyN.month", year: "mb.everyN.year" };
const MIN: Record<Period, Word> = { day: "mb.min.day", week: "mb.min.week", month: "mb.min.month", year: "mb.min.year" };

/** "a month", or "every 3 months": after a price. */
export const perOf = (t: AppValue["t"], plan: Rhythm): string => (plan.periodCount > 1 ? t(EVERY[plan.period], { n: plan.periodCount }) : t(PER[plan.period]));
/** "each month", or "every 3 months": how often it renews. */
export const eachOf = (t: AppValue["t"], plan: Rhythm): string => (plan.periodCount > 1 ? t(EVERY[plan.period], { n: plan.periodCount }) : t(EACH[plan.period]));
/** "3 months minimum, then each month"; null with no minimum term. */
export function minimumOf(t: AppValue["t"], plan: PublicMembershipPlan): string | null {
  if (plan.minimumPeriods === null || plan.minimumPeriods <= 0) return null;
  return t("mb.thenEach", { min: t(MIN[plan.period], { n: plan.minimumPeriods * plan.periodCount }), each: eachOf(t, plan) });
}

/** An amount in the page's mono face, kept left to right in a right-to-left page. */
export const Amount = ({ children, strong = false }: { children: ReactNode; strong?: boolean }) => (
  <bdi dir="ltr" className={strong ? "lm-mono6" : "lm-mono"}>
    {children}
  </bdi>
);

/** A day as the pages write it, in mono, kept whole in a right-to-left page. */
export function Day({ day }: { day: string | null }) {
  const { clock } = useApp();
  return day === null ? null : (
    <bdi dir="ltr" className="lm-mono">
      {fmtDay(clock, day)}
    </bdi>
  );
}

/** A sentence with parts in it (`{day}`, `{amt}`): each drawn as given, in the language's word order. */
export function said(text: string, parts: Record<string, ReactNode>): ReactNode[] {
  return text.split(/(\{\w+\})/).map((part, i) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1];
    return <span key={i}>{name !== undefined && name in parts ? parts[name] : part}</span>;
  });
}

/** A membership's chip, read out as its status. */
export function Chip({ m }: { m: Pick<PublicMembership, "status"> }) {
  const { t } = useApp();
  const chip = chipOf(m);
  return <span className={`lm-mb-chip ${chip.tone}`}>{t(chip.word)}</span>;
}

/** The card a hand-off or a way back draws: one badge, one title, a line, its rows, and one action at most. */
export function BackCard({ tone, icon, title, sub, rows, children }: { tone: "" | "pos" | "warn" | "danger" | "mute"; icon: string; title: string; sub?: ReactNode; rows?: { label: string; value: ReactNode; mono?: 5 | 6 }[]; children?: ReactNode }) {
  return (
    <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 600, paddingBlock: "clamp(24px,5cqi,56px)" }}>
      <div role="status" className="lm-pay-card">
        <div className={`lm-badge ${tone}`}>
          <Icon name={icon} size={28} {...(icon === "loader-circle" ? { className: "lm-spin" } : {})} />
        </div>
        <h1 style={{ fontSize: "clamp(calc(var(--text-xl) + 2px), 3cqi, calc(var(--text-2xl) + 2px))", fontWeight: "var(--weight-heavy)", letterSpacing: "-.02em", lineHeight: 1.3, textWrap: "balance" }}>{title}</h1>
        {sub === undefined ? null : (
          <p className="lm-muted" style={{ fontSize: "calc(var(--text-md) + 0.5px)", lineHeight: 1.55, maxWidth: 440 }}>
            {sub}
          </p>
        )}
        {rows === undefined || rows.length === 0 ? null : <Rows rows={rows} />}
        {children === undefined ? null : <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10, marginTop: 4 }}>{children}</div>}
      </div>
    </main>
  );
}

/**
 * The account's two tabs, Your visits and Membership: links between two pages, each its own address, the one shown
 * marked as the current page. Drawn only while there is a membership to show.
 */
export function AccountTabs({ on }: { on: "visits" | "membership" }) {
  const { t } = useApp();
  const tab = (to: string, word: Word, here: boolean) => (
    <A to={to} className="lm-tab" {...(here ? { "aria-current": "page" as const } : {})}>
      {t(word)}
    </A>
  );
  return (
    <nav aria-label={t("mb.account")} className="lm-tabs">
      {tab("/account", "visitsTitle", on === "visits")}
      {tab("/membership", "mb.tab", on === "membership")}
    </nav>
  );
}

/** Whether the account shows its tabs: while memberships are on, or the person holds one. */
export const showsTabs = (members: AppValue["members"]): boolean => members.state === "on" || (members.mine?.memberships.length ?? 0) > 0;
