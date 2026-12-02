/**
 * The customer pages' legal parts (plan 84, W0): the contract button, the line above it, the legal band on every page
 * and its links in a frame's foot, and the studio's own texts as written.
 *
 *   - THE CONTRACT BUTTON is one locked component (CD32, N7): its words are `../legal/texts.ts`'s, the same in every
 *     look, never the amount (the total sits above it in mono). Every press that creates a duty to pay is one: a booking
 *     ("Book and pay", pay at the studio too), a gift card or a pack ("Buy and pay"); a visit paid from a pack creates
 *     none, and says "Book" (O3).
 *   - THE LEGAL BAND is the studio's own and is drawn after the footer on every page, never a slot: the legal notice,
 *     terms, privacy, the withdrawal information and "Cancel a contract", which Bookings shows always (CD37), with no
 *     sign-in. In a frame the same links sit in the frame's own foot and open in a new tab (N4, U22).
 *
 * Product research, not legal advice (`workplan/84-research/F-law-per-app.md`).
 */
import { Fragment, type ButtonHTMLAttributes, type ReactNode } from "react";

import type { LocaleTag } from "../i18n/locales.ts";
import { lockedFor, modelFormFor, type Locked } from "../legal/texts.ts";
import { A, useApp } from "./app.tsx";
import { Icon } from "./parts.tsx";
import { sayLegal, type LegalWord } from "./words/legal.ts";

/** The legal words in the page's language, and the locked lines. */
export function useLegal(): { l: (word: LegalWord, params?: Record<string, string | number>) => string; locked: Locked; locale: LocaleTag } {
  const { locale } = useApp();
  return { l: (word, params) => sayLegal(locale, word, params), locked: lockedFor(locale), locale };
}

export type ContractKind = "bookPay" | "buyPay" | "book";

/**
 * The contract button: the law's words, locked, in the app's own face. `busy` draws the spinner beside them; `about`
 * names what it buys for a screen reader, after the words (the name starts with what is seen).
 */
export function ContractButton({ kind, busy = false, size = "large", about, className = "", ...rest }: { kind: ContractKind; busy?: boolean; size?: "large" | "mid" | ""; about?: string } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label">) {
  const { locked } = useLegal();
  return (
    <button type="button" {...rest} {...(about === undefined ? {} : { "aria-label": `${locked[kind]}, ${about}` })} className={`lm-btn primary ${size} lm-contract ${className}`.replace(/\s+/g, " ").trim()} data-contract={kind}>
      {busy ? <Icon name="loader-circle" size={17} className="lm-spin" /> : null}
      <span>{locked[kind]}</span>
    </button>
  );
}

/** A sentence with links in it: `{terms}` and the like become the app's own links, in the language's word order. */
function linked(text: string, links: Record<string, ReactNode>): ReactNode[] {
  return text.split(/(\{\w+\})/).map((part, i) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1];
    return <Fragment key={i}>{name !== undefined && name in links ? links[name] : part}</Fragment>;
  });
}

/**
 * Directly above a contract button: the terms, the policy, privacy and the withdrawal information, each a link that
 * opens in a new tab, so nothing typed on the page is lost. A leisure booking on a set date carries no right of
 * withdrawal, so its line leaves that part out.
 */
export function AcceptLine({ buying = false, leisure = false }: { buying?: boolean; leisure?: boolean }) {
  const { l } = useLegal();
  const { base, frame } = useApp();
  const link = (to: string, word: LegalWord) =>
    frame === null ? (
      <a href={`${base}${to}`} className="lm-legal-inline" target="_blank" rel="noopener">
        {l(word)}
      </a>
    ) : (
      // In a frame, a page that is not framed opens in a new tab by itself.
      <A to={to} className="lm-legal-inline">
        {l(word)}
      </A>
    );
  return (
    <p className="lm-accept" data-accept="">
      {linked(l(buying ? "acceptBuying" : leisure ? "acceptLeisure" : "acceptBooking"), {
        terms: link("/terms", "termsLink"),
        policy: link("/policy", "policyLink"),
        privacy: link("/privacy", "privacyLink"),
        withdrawal: link("/withdrawal", "withdrawalLink"),
      })}
    </p>
  );
}

/** The band's links, in the comp's order. */
const LINKS: { to: string; screen: string; word: LegalWord }[] = [
  { to: "/legal-notice", screen: "legalNotice", word: "legalNotice" },
  { to: "/terms", screen: "terms", word: "terms" },
  { to: "/privacy", screen: "privacy", word: "privacy" },
  { to: "/withdrawal", screen: "withdrawal", word: "withdrawal" },
];

/** On every page after the footer, outside every slot: the legal pages and "Cancel a contract", always (CD37). */
export function LegalBand() {
  const { l, locked } = useLegal();
  const { route } = useApp();
  const here = (screen: string) => (route.screen === screen ? { "aria-current": "page" as const } : {});
  return (
    <nav className="lm-band" data-legal-band="" aria-label={l("bandLabel")}>
      <div className="lm-band-in">
        {LINKS.map((link) => (
          <A key={link.to} to={link.to} className="lm-band-link" {...here(link.screen)}>
            {l(link.word)}
          </A>
        ))}
        <A to="/withdraw" className="lm-band-cancel" data-band-cancel="" {...here("withdraw")}>
          <Icon name="file-x" size={14} />
          {locked.cancelContract}
        </A>
      </div>
    </nav>
  );
}

/** The same links in a frame's small foot (N4, U22): none of them is framed, so each opens in a new tab. */
export function FrameLegal() {
  const { l, locked } = useLegal();
  return (
    <div className="lm-frame-links lm-frame-legal" data-legal-band="">
      {LINKS.map((link) => (
        <A key={link.to} to={link.to}>
          {l(link.word)}
        </A>
      ))}
      <A to="/withdraw" data-band-cancel="">
        {locked.cancelContract}
      </A>
    </div>
  );
}

/** A text the studio wrote, as written: its paragraphs kept, nothing of it read as markup. */
export function OwnerText({ text }: { text: string }) {
  return (
    <div className="lm-owner-text" dir="auto">
      {text
        .split(/\n\s*\n/)
        .map((para) => para.trim())
        .filter((para) => para !== "")
        .map((para, i) => (
          <p key={i}>{para}</p>
        ))}
    </div>
  );
}

/** Print the page, or only its model form (`customer.css` keeps the rest off the paper). */
export function printPart(part: "page" | "form"): void {
  if (typeof window === "undefined" || typeof window.print !== "function") return;
  document.body.dataset["print"] = part;
  try {
    window.print();
  } catch {
    // a browser that prints nothing says nothing
  } finally {
    delete document.body.dataset["print"];
  }
}

export function PrintButton({ part = "page", label }: { part?: "page" | "form"; label: string }) {
  return (
    <button type="button" className="lm-btn mid lm-print" data-noprint="" onClick={() => printPart(part)}>
      <Icon name="printer" size={15} />
      {label}
    </button>
  );
}

/** The EU's model withdrawal form, as the studio's own block after its text: its name, address and e-mail fill the first line. */
export function ModelForm() {
  const { studio, locale } = useApp();
  const { l } = useLegal();
  const form = modelFormFor(locale);
  const trader = [studio.name, studio.address, studio.email].filter((p) => p !== "").join(", ");
  return (
    <section className="lm-card lm-model-form" data-model-form="" aria-labelledby="lm-form-h">
      <div className="lm-model-form-head">
        <h2 id="lm-form-h">{form.title}</h2>
        <PrintButton part="form" label={l("printForm")} />
      </div>
      {form.translation !== null ? <p className="lm-legal-tag">{form.translation}</p> : null}
      <p className="lm-muted">{form.intro}</p>
      <p className="lm-model-to">{form.to.replace("{to}", trader)}</p>
      {form.lines.map((line, i) => (
        <div key={i} className="lm-model-line">
          <span>{line}</span>
          <span className="lm-model-rule" aria-hidden="true" />
        </div>
      ))}
      <p className="lm-muted">{form.note}</p>
    </section>
  );
}
