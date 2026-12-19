/**
 * The customer pages' legal parts: the contract button, the line above it, the legal band on every page
 * and its links in a frame's foot, and the studio's own texts as written.
 *
 *   - THE CONTRACT BUTTON is the skin kit's locked component: its words are `../legal/texts.ts`'s, the same in
 *     every look, never the amount (the total sits above it in mono), drawn outside every slot. Every press that
 *     creates a duty to pay is one: a booking ("Book and pay", pay at the studio too, and again after a payment
 *     failed), a gift card or a pack ("Buy and pay"); a visit paid from a pack creates none, and says "Book".
 *   - THE LEGAL BAND is the studio's own and is drawn after the footer on every page, never a slot: the legal notice
 *     once the studio has written one (an empty page is never linked: Adminium's needs card tells the owner), terms and
 *     privacy (the app's own words stand in until the studio's exist), and the withdrawal information and "Cancel a
 *     contract", which Bookings shows always, with no sign-in. In a frame the same links sit in the frame's own foot
 *     and open in a new tab.
 *   - "HOW YOUR CONTRACT IS MADE" (legal-kit's `contractSteps`; § 312i(1) Nr. 2 BGB, Art. 246c EGBGB): folded to its
 *     title above the total of every press that makes a duty to pay, and open on the terms page (owner ruling
 *     2026-12-04). The kit's words; the studio gives facts only (below, `stepsOf`).
 *   - THE STUDIO'S TEXTS are Adminium's for this install (0.3.86), drawn through legal-kit's small Markdown as text,
 *     never as HTML; the model form names the business Adminium keeps for the install.
 *
 * Product research, not legal advice (`workplan/84-research/F-law-per-app.md`).
 */
import { contractSteps, localeOf, parse, type ContractSteps, type Inline } from "@adminiumjs/legal-kit";
import { ContractButton as KitContractButton } from "@adminiumjs/skin-kit/react";
import { VisitCountingLink } from "@adminiumjs/skin-kit/visits";
import { Fragment, type ReactNode } from "react";

import { LOCALE_TAGS, type LocaleTag } from "../i18n/locales.ts";
import { lockedIn, modelFormIn, type Locked } from "../legal/texts.ts";
import { A, useApp, type Studio } from "./app.tsx";
import { Icon } from "./parts.tsx";
import type { Members } from "./memberships/members.tsx";
import type { Word } from "./words/index.ts";

/** A legal word of the customer pages: their `law.*` keys, without the `law.`. */
export type LegalWord = { [K in Word]: K extends `law.${infer W}` ? W : never }[Word];

/**
 * The legal words in the page's language (the pages' own `law.*` words), and the locked lines: the kit's through
 * `kitSetIn`, with the words written on the server for a language the kit does not ship, and Bookings' own two.
 */
export function useLegal(): { l: (word: LegalWord, params?: Record<string, string | number>) => string; locked: Locked; locale: LocaleTag } {
  const { locale, t, kitWritten } = useApp();
  const locked = lockedIn(locale, { earlyRequired: t("law.earlyRequired"), rightStays: t("law.rightStays") }, kitWritten);
  return { l: (word, params) => t(`law.${word}`, params), locked, locale };
}

export type ContractKind = "bookPay" | "buyPay" | "book";

/** The app's own layout classes a contract button may take beside its size. */
export type ContractPlace = "end" | "grow";

/**
 * The button that makes the booking or the purchase, in the law's words, locked (`../legal/texts.ts`), never the
 * amount (the total sits above it in mono):
 *
 *   - "Book and pay" (a booking, paid at the studio too, and the press again after a payment failed) and "Buy and pay"
 *     (a gift card, a pack) create a duty to pay: each is the skin kit's `ContractButton`, which no skin rule reaches,
 *     in the app's own text face and colours (`--app-contract-*`, `tokens.css`);
 *   - "Book", a visit paid from a pack, creates none (comp map O3): the app's own primary button, the same look.
 *
 * `busy` draws the spinner beside the words (`aria-busy`); `about` names what it buys for a screen reader, read after
 * the words (`aria-describedby`, the id of the element that names it). The kit's button is never natively disabled
 * (Adminium 0.3.87): busy or `disabled`, it keeps focus and its place in the tab order, says so (`aria-disabled`) and
 * swallows the press, and `reason` (the id of the page's own words saying why it can't be pressed) is read with it.
 */
export function ContractButton({
  kind,
  busy = false,
  size = "large",
  place,
  about,
  reason,
  type = "button",
  disabled = false,
  onClick,
}: {
  kind: ContractKind;
  busy?: boolean;
  size?: "large" | "mid" | "";
  place?: ContractPlace;
  about?: string;
  reason?: string;
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
}) {
  const { locked } = useLegal();
  const className = ["lm-btn", "primary", size, "lm-contract", `lm-contract-${kind}`, place === undefined ? "" : `lm-contract-${place}`].filter((c) => c !== "").join(" ");
  if (kind === "book") {
    return (
      <button type={type} className={className} disabled={disabled || busy} {...(busy ? { "aria-busy": true } : {})} {...(about === undefined ? {} : { "aria-describedby": about })} {...(onClick === undefined ? {} : { onClick })}>
        {locked.book}
      </button>
    );
  }
  return (
    <KitContractButton type={type} className={className} unavailable={disabled} busy={busy} {...(reason === undefined ? {} : { reasonId: reason })} {...(about === undefined ? {} : { "aria-describedby": about })} {...(onClick === undefined ? {} : { onClick })}>
      {locked[kind]}
    </KitContractButton>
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
 * withdrawal, so its line leaves that part out. Joining a membership names all four.
 */
export function AcceptLine({ buying = false, leisure = false, joining = false }: { buying?: boolean; leisure?: boolean; joining?: boolean }) {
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
      {linked(l(joining ? "acceptJoining" : buying ? "acceptBuying" : leisure ? "acceptLeisure" : "acceptBooking"), {
        terms: link("/terms", "termsLink"),
        policy: link("/policy", "policyLink"),
        privacy: link("/privacy", "privacyLink"),
        withdrawal: link("/withdrawal", "withdrawalLink"),
      })}
    </p>
  );
}

/** The band's links, in the comp's order (and their route ids, for the footer's read-only copy). */
export const BAND_LINKS: { to: string; route: "legal-notice" | "terms" | "privacy" | "withdrawal"; screen: string; word: LegalWord }[] = [
  { to: "/legal-notice", route: "legal-notice", screen: "legalNotice", word: "legalNotice" },
  { to: "/terms", route: "terms", screen: "terms", word: "terms" },
  { to: "/privacy", route: "privacy", screen: "privacy", word: "privacy" },
  { to: "/withdrawal", route: "withdrawal", screen: "withdrawal", word: "withdrawal" },
];

/**
 * The band's links the studio has pages for (CD37, V16): the legal notice only once written (an empty one is never
 * linked; Adminium's needs card tells the owner it is missing); terms and privacy always (the app's own words stand in);
 * the withdrawal information always, with the model form on its page whatever its text says.
 */
export const bandLinks = (studio: Studio): typeof BAND_LINKS => BAND_LINKS.filter((link) => link.route !== "legal-notice" || studio.legal.legalNotice !== null);

/**
 * Whether the page sells memberships (paid contracts that run on), or the person holds one: then "Verträge hier
 * kündigen" stands on every page (§ 312k BGB), its page asking no sign-in.
 */
export const sellsMemberships = (members: Pick<Members, "offer" | "mine">): boolean => (members.offer?.plans.length ?? 0) > 0 || (members.mine?.memberships.some((m) => m.status !== "ended") ?? false);

/** On every page after the footer, outside every slot: the legal pages and "Cancel a contract", always; the cancel page's button where memberships are sold. */
export function LegalBand() {
  const { l, locked } = useLegal();
  const { route, studio, door, locale, members } = useApp();
  const sells = sellsMemberships(members);
  const here = (screen: string) => (route.screen === screen ? { "aria-current": "page" as const } : {});
  return (
    <nav className="lm-band" data-legal-band="" data-kit-band="" aria-label={l("bandLabel")}>
      <div className="lm-band-in">
        {bandLinks(studio).map((link) => (
          <A key={link.to} to={link.to} className="lm-band-link" {...here(link.screen)}>
            {l(link.word)}
          </A>
        ))}
        {/* "Visit counting", beside the legal links, where Adminium counts more than page views or holds an answer. */}
        <VisitCountingLink client={door.client ?? null} language={locale} className="lm-band-link" />
        {sells ? (
          <A to="/cancel" className="lm-band-cancel" data-band-terminate="" {...here("cancel")}>
            <Icon name="file-x" size={14} />
            {locked.cancelPage.start}
          </A>
        ) : null}
        <A to="/withdraw" className="lm-band-cancel" data-band-cancel="" {...here("withdraw")}>
          <Icon name="file-x" size={14} />
          {locked.cancelContract}
        </A>
      </div>
    </nav>
  );
}

/** The same links in a frame's small foot: none of them is framed, so each opens in a new tab. */
export function FrameLegal() {
  const { l, locked } = useLegal();
  const { studio, door, locale, members } = useApp();
  return (
    <div className="lm-frame-links lm-frame-legal" data-legal-band="">
      {bandLinks(studio).map((link) => (
        <A key={link.to} to={link.to}>
          {l(link.word)}
        </A>
      ))}
      <VisitCountingLink client={door.client ?? null} language={locale} />
      {sellsMemberships(members) ? (
        <A to="/cancel" data-band-terminate="">
          {locked.cancelPage.start}
        </A>
      ) : null}
      <A to="/withdraw" data-band-cancel="">
        {locked.cancelContract}
      </A>
    </div>
  );
}

/** A line's words, its links (web, e-mail and phone only, as legal-kit keeps them) as real links in a new tab. */
function Words({ parts }: { parts: Inline[] }) {
  return (
    <>
      {parts.map((part, i) =>
        part.kind === "link" ? (
          <a key={i} href={part.href} {...(part.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            {part.text}
          </a>
        ) : (
          <Fragment key={i}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

/**
 * A text the studio wrote, as written, in legal-kit's small Markdown: headings (under the page's own title), paragraphs
 * with their line breaks, lists and links. Drawn as text nodes: nothing of it is ever read as markup.
 */
export function OwnerText({ text }: { text: string }) {
  return (
    <div className="lm-owner-text" dir="auto">
      {parse(text).map((block, i) => {
        switch (block.kind) {
          case "heading": {
            const H = block.level === 1 ? "h2" : block.level === 2 ? "h3" : "h4";
            return (
              <H key={i} className="lm-owner-h">
                {block.text}
              </H>
            );
          }
          case "para":
            return (
              <p key={i}>
                <Words parts={block.text} />
              </p>
            );
          case "list": {
            const L = block.ordered ? "ol" : "ul";
            return (
              <L key={i}>
                {block.items.map((item, j) => (
                  <li key={j}>
                    <Words parts={item} />
                  </li>
                ))}
              </L>
            );
          }
        }
      })}
    </div>
  );
}

/** What a press makes: a booking ("Book and pay") or a purchase of a gift card or a pack ("Buy and pay"). */
export type StepsKind = "book" | "buy";

/**
 * "How your contract is made" from the studio's facts, and nothing it cannot stand behind: the kit's own steps for the
 * kind and the press in the button's words; the studio keeps every booking and sale (`stored`); every confirmation of
 * a booking, a deposit, a pack or a gift card carries the terms and their version (`emails.ts`' `mustCarry`), so the
 * e-mail is said and is the last step; the site speaks each customer's own of the eight languages; no code of conduct.
 */
export function stepsOf(kind: StepsKind, locale: LocaleTag): ContractSteps {
  return contractSteps(kind, localeOf(locale), { stored: true, email: true, languages: LOCALE_TAGS.map((tag) => localeOf(tag)), codes: [] });
}

/** Folded to its title above the total of a contract button, opened with one press. */
export function StepsFold({ kind }: { kind: StepsKind }) {
  const { locale } = useApp();
  const steps = stepsOf(kind, locale);
  return (
    <details className="lm-made lm-made-fold" data-legal="contract-steps">
      <summary className="lm-made-sum">{steps.title}</summary>
      <div className="lm-made-body">
        <OwnerText text={steps.markdown} />
      </div>
    </details>
  );
}

/** Open, its title a heading of its own: the terms page, after the terms. */
export function StepsSection({ kind = "book" }: { kind?: StepsKind }) {
  const { locale } = useApp();
  const steps = stepsOf(kind, locale);
  return (
    <section className="lm-made" data-legal="contract-steps" aria-labelledby="lm-made-h">
      <h2 id="lm-made-h" className="lm-made-h">
        {steps.title}
      </h2>
      <OwnerText text={steps.markdown} />
    </section>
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

/**
 * The EU's model withdrawal form, as the studio's own block after its text: the business's name, address and e-mail
 * fill its first line. The business is the one Adminium keeps for this install (0.3.86: the owner's in Studio, else
 * the studio's settings), never another install's; the studio's own settings where Adminium names none.
 */
export function ModelForm() {
  const { studio, locale, kitWritten } = useApp();
  const { l } = useLegal();
  const form = modelFormIn(locale, kitWritten);
  const who = studio.business;
  const parts = who === null ? [studio.name, studio.address, studio.email] : [who.name, who.address?.split("\n").join(", ") ?? "", who.email ?? ""];
  const trader = parts.filter((p) => p.trim() !== "").join(", ");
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
