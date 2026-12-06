/**
 * G14, the four text pages (the comp's lines 809–824). Every promise reads the
 * studio's own settings, so a page can never say something the booking rules
 * don't do.
 */
import { useApp } from "../app.tsx";
import { fmtMoney } from "../format.ts";
import { OwnerText, PrintButton, StepsSection, useLegal } from "../legal.tsx";
import type { Screen } from "../route.ts";
import { doorFor } from "../rules.ts";
import { PageTextPoint } from "../skin/points.tsx";
import { docWords } from "../words/docs.ts";

export default function Docs({ page }: { page: Extract<Screen, "help" | "policy" | "privacy" | "terms"> }) {
  const { t, locale, clock, studio } = useApp();
  const legal = useLegal();
  const takes = studio.services.filter((s) => doorFor(s, studio.ownerSwitch, studio.rows.paymentsOnline) === "money");
  const deposits = takes.map((s) => `${s.name} (${fmtMoney(clock, s.online === "full" ? s.price : s.deposit)})`).join(", ");
  const doc = docWords(locale)[page]({
    hours: studio.cancelHours,
    hold: studio.holdMin,
    notice: Math.round(studio.noticeMin / 60),
    window: studio.windowDays,
    deposits,
    hasDeposits: takes.length > 0,
    currency: clock.currency,
  });
  // The studio's own privacy notice and terms take the place of the app's words once it writes them.
  const own = page === "privacy" ? studio.legal.privacy : page === "terms" ? studio.legal.terms : null;
  if (own !== null) {
    return (
      <main id="lm-main" className="lm-narrow-page lm-legal-page" style={{ maxWidth: 720, paddingBlock: "clamp(24px,4cqi,44px)" }}>
        <div className="lm-legal-head">
          <h1 className="lm-title">{doc.title}</h1>
          <PrintButton label={legal.l("print")} />
        </div>
        <OwnerText text={own} />
        {page === "terms" ? <StepsSection /> : null}
      </main>
    );
  }
  // Help is a free page: its text is the look's slot (`page.text`). The policy, privacy and terms are legal pages, rules
  // screens, drawn by the app alone.
  if (page === "help") {
    return (
      <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 720, paddingBlock: "clamp(24px,4cqi,44px)" }}>
        <PageTextPoint title={doc.title} intro={doc.intro} items={doc.items} />
      </main>
    );
  }
  // The cancellation policy's locked line: the legal right of withdrawal stays. And the services the studio marked
  // leisure on a set date, which carry none.
  const leisure = studio.services.filter((s) => s.leisure).map((s) => s.name);
  return (
    <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 720, paddingBlock: "clamp(24px,4cqi,44px)" }}>
      <h1 className="lm-title">{doc.title}</h1>
      <p className="lm-sub">{doc.intro}</p>
      {page === "policy" ? (
        <div className="lm-col lm-policy-law" style={{ gap: 8, marginBottom: 12 }}>
          <p className="lm-locked" data-locked="rightStays">
            {legal.locked.rightStays}
          </p>
          {leisure.length > 0 ? (
            <p className="lm-locked" data-locked="noWithdrawal">
              {legal.l("leisureServices", { line: legal.locked.noWithdrawal, services: leisure.join(", ") })}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="lm-col" style={{ gap: 12 }}>
        {doc.items.map(([h, p]) => (
          <section key={h} className="lm-card" style={{ padding: "18px 20px", borderRadius: "var(--radius-card)" }}>
            <h2 style={{ marginBottom: 6, fontSize: "calc(var(--text-base) + 0.5px)", fontWeight: "var(--weight-heavy)" }}>{h}</h2>
            <p className="lm-muted" style={{ fontSize: "var(--text-md)", lineHeight: 1.6, textWrap: "pretty" }}>
              {p}
            </p>
          </section>
        ))}
      </div>
      <p className="lm-muted" style={{ marginTop: 22, fontSize: "calc(var(--text-sm) + 0.5px)" }}>
        {t("questions")}{" "}
        <a href={`mailto:${studio.email}`} dir="ltr" style={{ fontWeight: "var(--weight-bold)" }}>
          {studio.email}
        </a>
      </p>
      {page === "terms" ? <StepsSection /> : null}
    </main>
  );
}
