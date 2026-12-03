/**
 * STUDIO: BOOKINGS' OWN DRAWING OF EACH SLOT, from the slot's props alone.
 *
 * This is the look the guest pages always had (the header, the footer, the
 * home page's sections, the cards, the help text), moved here unchanged so a
 * skin can draw a slot instead and Studio draws it otherwise. Each drawing
 * reads only its props (`props.ts`) and the page's own controls (`Host`): never
 * the studio's rows. A link is a route id, turned into the page's address by
 * `routes.ts`.
 */
import { Fragment, type ComponentType, type CSSProperties } from "react";

import { A } from "../app.tsx";
import { Icon, Stars, Tile } from "../parts.tsx";
import { Host } from "./hosts.tsx";
import type { Image, Link, ReviewItem, SlotId, SlotProps } from "./props.ts";
import { pathOfRoute } from "./routes.ts";
import { Slot } from "./slot.tsx";
import { OwnLines, Target } from "../skins/parts.tsx";

/** A route id's link, as the page's own `A`. */
function To({ link, className, style }: { link: Link; className?: string; style?: CSSProperties }) {
  return (
    <A to={pathOfRoute(link.to) ?? "/"} {...(className === undefined ? {} : { className })} {...(style === undefined ? {} : { style })}>
      {link.label}
    </A>
  );
}

/** The studio's logo, or Studio's sun mark while it has none. */
function Mark({ logo, size }: { logo: Image; size: number }) {
  return logo === null ? (
    <span className="lm-logo-mark">
      <Icon name="sun" size={size} />
    </span>
  ) : (
    <img className="lm-logo-img" src={logo.url} alt="" />
  );
}

function Header({ brand }: SlotProps["header"]) {
  return (
    <header className="lm-header">
      <div className="lm-header-in">
        <A to="/" className="lm-logo" aria-label={brand.name}>
          <Mark logo={brand.logo} size={19} />
          <span className="lm-logo-name">{brand.name}</span>
        </A>
        <Host id="nav" />
        <div className="lm-head-right">
          <Host id="theme" />
          <Host id="account" />
          <Host id="book" />
          <Host id="menu" />
        </div>
      </div>
    </header>
  );
}

function Footer({ brand, address, hours, email, emailText, links, contact, social, t }: SlotProps["footer"]) {
  return (
    <footer className="lm-footer">
      <div className="lm-footer-in">
        <div className="lm-foot-col" style={{ gap: 10 }}>
          <div className="lm-foot-brand">
            <Mark logo={brand.logo} size={16} />
            {brand.name}
          </div>
          <div className="lm-muted" style={{ fontSize: "var(--text-sm)", lineHeight: 1.55 }}>
            {address.map((line, i) => (
              <Fragment key={i}>
                {i > 0 ? <br /> : null}
                <bdi>{line}</bdi>
              </Fragment>
            ))}
          </div>
        </div>
        {/* No hours column where none were read (behind the customer surface's gate). */}
        {hours.length === 0 ? null : (
          <div className="lm-foot-col">
            <div className="lm-foot-h">{t.hours}</div>
            {hours.map((h) => (
              <div key={h.day} className="lm-foot-row">
                <span>{h.day}</span>
                <span className="lm-mono" style={{ whiteSpace: "nowrap" }}>
                  {h.time ?? t.closed}
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="lm-foot-col">
          <div className="lm-foot-h">{t.contact}</div>
          {email === null ? null : (
            <a href={email} dir="ltr" style={{ fontSize: "var(--text-sm)", fontWeight: "var(--weight-semibold)", alignSelf: "flex-start" }}>
              {emailText}
            </a>
          )}
          <OwnLines contact={contact} social={social} textClass="lm-muted lm-foot-text" linkClass="lm-foot-link" />
        </div>
        <nav aria-label={t.nav} className="lm-foot-col" style={{ gap: 2 }}>
          {links.map((link) => (
            <To key={link.to} link={link} className="lm-foot-link" />
          ))}
        </nav>
      </div>
    </footer>
  );
}

function Hero({ name, tagline, address, today, t }: SlotProps["home.hero"]) {
  return (
    <section className="lm-hero">
      <div className="lm-hero-grid">
        <div className="lm-col" style={{ gap: 20 }}>
          <h1>{name}</h1>
          {tagline === null ? null : <p className="lm-hero-line">{tagline}</p>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <A to="/book" className="lm-btn primary large">
              <Icon name="calendar-plus" size={17} />
              {t.book}
            </A>
            <a
              href="#lm-services"
              className="lm-btn large"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById("lm-services")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              {t.services}
              <Icon name="arrow-right" size={16} />
            </a>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 18px" }}>
            <span className="lm-meta">
              <Icon name="map-pin" size={15} />
              <bdi>{address}</bdi>
            </span>
            <span className="lm-meta">
              <Icon name="clock" size={15} />
              {today}
            </span>
          </div>
        </div>
        <div aria-hidden="true" className="lm-hero-tile">
          <Icon name="sparkles" size={72} />
        </div>
      </div>
    </section>
  );
}

function Services({ groups, packs, t }: SlotProps["home.services"]) {
  return (
    <section id="lm-services" aria-labelledby="lm-h-services" className="lm-sec">
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 12, marginBottom: 20 }}>
        <div>
          <h2 id="lm-h-services" className="lm-h2">
            {t.title}
          </h2>
          <p className="lm-muted" style={{ marginTop: 6, fontSize: "var(--text-md)" }}>
            {t.sub}
          </p>
        </div>
        {packs === null ? null : (
          <A to={pathOfRoute(packs.to) ?? "/packs"} className="lm-link">
            <Icon name="package" size={16} />
            {packs.label}
          </A>
        )}
      </div>
      <div className="lm-col" style={{ gap: 28 }}>
        {groups.map((g) => (
          <div key={g.name}>
            <h3 className="lm-cat-h">
              <span className="lm-cat-mark">
                <Icon name={g.icon} size={16} />
              </span>
              {g.name}
            </h3>
            <div className="lm-svc-grid">
              {g.items.map((item) => (
                <Slot key={item.to} id="service.card" props={{ item }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ServiceCard({ item, t }: SlotProps["service.card"]) {
  return (
    <div className="lm-svc">
      <Tile icon={item.icon} />
      <div className="lm-col" style={{ flex: 1, minWidth: 0, gap: 6 }}>
        <div className="lm-svc-name">{item.name}</div>
        {item.blurb === null ? null : <p className="lm-svc-blurb">{item.blurb}</p>}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 14px", marginTop: 2 }}>
          <span className="lm-mono lm-dur">{item.duration}</span>
          <span className="lm-mono6 lm-price">{item.price}</span>
          {item.online === null ? null : <span className="lm-pill">{item.online}</span>}
        </div>
      </div>
      <A to={pathOfRoute(item.to) ?? "/book"} aria-label={item.label} className="lm-btn primary" style={{ alignSelf: "center", flexShrink: 0 }}>
        {t.book}
      </A>
    </div>
  );
}

function Team({ people, t }: SlotProps["home.team"]) {
  return (
    <section id="lm-team" aria-labelledby="lm-h-team" className="lm-sec">
      <h2 id="lm-h-team" className="lm-h2" style={{ marginBottom: 20 }}>
        {t.title}
      </h2>
      <div className="lm-team-grid">
        {people.map((p, i) => (
          <div key={`${String(i)}:${p.name}`} className="lm-card" style={{ display: "flex", gap: 14, padding: 18, borderRadius: "var(--radius-card)" }}>
            <div aria-hidden="true" className="lm-avatar" style={(p.tint === null ? {} : { "--tint": p.tint }) as Record<string, string>}>
              {p.initials}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: "calc(var(--text-base) + 0.5px)", fontWeight: "var(--weight-heavy)", letterSpacing: "-.01em" }}>{p.name}</div>
              <div style={{ fontSize: "calc(var(--text-xs) + 0.5px)", color: "var(--accent)", fontWeight: "var(--weight-bold)", marginTop: 2 }}>{p.role}</div>
              <div className="lm-muted" style={{ fontSize: "calc(var(--text-xs) + 0.5px)", marginTop: 7, lineHeight: 1.45 }}>
                {p.does}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Visit({ name, address, hours, email, emailText, directions, notes, policy, t }: SlotProps["home.visit"]) {
  return (
    <section id="lm-find" aria-labelledby="lm-h-find" className="lm-sec">
      <h2 id="lm-h-find" className="lm-h2" style={{ marginBottom: 20 }}>
        {t.title}
      </h2>
      <div className="lm-three">
        <div className="lm-card lm-pad">
          <h3 style={{ marginBottom: 12, fontSize: "var(--text-base)", fontWeight: "var(--weight-heavy)" }}>{t.hours}</h3>
          <div className="lm-col">
            {hours.map((h) => (
              <div key={h.day} className={`lm-hours-row${h.today ? " today" : ""}`}>
                <span style={{ fontWeight: "var(--weight-bold)", fontSize: "calc(var(--text-sm) + 0.5px)" }}>{h.day}</span>
                {h.today ? <span className="lm-today">{t.today}</span> : null}
                <span className="lm-mono" style={{ marginInlineStart: "auto", fontSize: "calc(var(--text-xs) + 0.5px)", whiteSpace: "nowrap" }}>
                  {h.time ?? t.closed}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="lm-card lm-col" style={{ overflow: "hidden" }}>
          <div aria-hidden="true" className="lm-map">
            <Icon name="map-pin" size={30} />
          </div>
          <div className="lm-col" style={{ padding: "18px 20px", gap: 8 }}>
            <div style={{ fontSize: "var(--text-base)", fontWeight: "var(--weight-heavy)" }}>{name}</div>
            <div className="lm-muted" style={{ fontSize: "calc(var(--text-sm) + 0.5px)", lineHeight: 1.5 }}>
              {address.map((line, i) => (
                <Fragment key={i}>
                  {i > 0 ? <br /> : null}
                  <bdi>{line}</bdi>
                </Fragment>
              ))}
            </div>
            {email === null ? null : (
              <a href={email} dir="ltr" style={{ fontSize: "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-semibold)" }}>
                {emailText}
              </a>
            )}
            <a href={directions} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-bold)", marginTop: 4 }}>
              {t.directions}
              <Icon name="external-link" size={14} />
            </a>
          </div>
        </div>
        <div className="lm-card lm-pad">
          <h3 style={{ marginBottom: 12, fontSize: "var(--text-base)", fontWeight: "var(--weight-heavy)" }}>{t.goodToKnow}</h3>
          <ul className="lm-col" style={{ gap: 12 }}>
            {notes.map((n) => (
              <li key={n.text} style={{ display: "flex", gap: 10, fontSize: "calc(var(--text-sm) + 0.5px)", lineHeight: 1.5 }}>
                <Icon name={n.icon} size={16} />
                <span>{n.text}</span>
              </li>
            ))}
          </ul>
          <To link={policy} className="lm-link" style={{ marginTop: 14 }} />
        </div>
      </div>
    </section>
  );
}

/** The average a set of bars gives (each bar's stars times its count, over the count): Studio's stars' exact fill. */
export function averageOf(bars: SlotProps["home.reviews"]["bars"]): number {
  const count = bars.reduce((sum, b) => sum + Number(b.count), 0);
  return count === 0 ? 0 : bars.reduce((sum, b) => sum + Number(b.stars) * Number(b.count), 0) / count;
}

/** How many reviews gave each number of stars, as bars (the home page and the reviews page). */
export function RatingBars({ bars }: { bars: SlotProps["home.reviews"]["bars"] }) {
  // Each bar's exact share of the largest count: the share given (a whole percentage) is for a skin's words.
  const max = Math.max(...bars.map((b) => Number(b.count)), 1);
  return (
    <div className="lm-col" style={{ gap: 7 }}>
      {bars.map((b) => (
        <div key={b.stars} style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="lm-mono lm-muted" style={{ width: 22, fontSize: "var(--text-xs)" }}>
            {b.stars}
          </span>
          <span className="lm-bar">
            <span style={{ width: `${String((Number(b.count) / max) * 100)}%` }} />
          </span>
          <span className="lm-mono lm-muted" style={{ width: 34, textAlign: "end", fontSize: "var(--text-xs)" }}>
            {b.count}
          </span>
        </div>
      ))}
    </div>
  );
}

function Reviews({ average, ratingLabel, count, bars, items, all, t }: SlotProps["home.reviews"]) {
  return (
    <section aria-labelledby="lm-h-reviews" className="lm-sec">
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 16, marginBottom: 20 }}>
        <h2 id="lm-h-reviews" className="lm-h2">
          {t.title}
        </h2>
        <A to={pathOfRoute(all.to) ?? "/reviews"} className="lm-link">
          {all.label}
          <Icon name="arrow-right" size={15} />
        </A>
      </div>
      <div className="lm-rv-grid">
        <div className="lm-card lm-pad lm-col" style={{ gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span className="lm-mono6" style={{ fontSize: "var(--text-4xl)", letterSpacing: "-.03em", lineHeight: 1 }}>
              {average}
            </span>
            <div>
              <Stars value={averageOf(bars)} label={ratingLabel} />
              <div className="lm-muted" style={{ fontSize: "calc(var(--text-xs) + 0.5px)", marginTop: 4 }}>
                {count}
              </div>
            </div>
          </div>
          <RatingBars bars={bars} />
        </div>
        {items.map((item, i) => (
          <Slot key={i} id="review.card" props={{ item }} />
        ))}
      </div>
    </section>
  );
}

/** A review's own lines: the name and stars, what they wrote, the service and the date. */
function ReviewBody({ item }: { item: ReviewItem }) {
  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span style={{ fontSize: "calc(var(--text-md) + 0.5px)", fontWeight: "var(--weight-heavy)" }}>{item.name}</span>
        <Stars value={Number(item.stars)} label={item.starsLabel} />
      </div>
      {item.body === null ? null : <p style={{ fontSize: "var(--text-md)", lineHeight: 1.55, textWrap: "pretty" }}>{item.body}</p>}
      <div style={{ marginTop: "auto", display: "flex", flexWrap: "wrap", gap: "4px 10px", fontSize: "var(--text-xs)", color: "var(--fg-subtle)" }}>
        <span>{item.what}</span>
        <span className="lm-mono">{item.when}</span>
      </div>
    </>
  );
}

function ReviewCard({ item }: SlotProps["review.card"]) {
  if (item.where === "home") {
    return (
      <div className="lm-card lm-pad lm-col" style={{ gap: 10 }}>
        <ReviewBody item={item} />
      </div>
    );
  }
  return (
    <div className="lm-card lm-col" style={{ padding: "18px 20px", borderRadius: "var(--radius-card)", gap: 10, boxShadow: "none" }}>
      <ReviewBody item={item} />
      {item.reply === null ? null : (
        <div style={{ marginTop: 2, padding: "12px 14px", borderRadius: "calc(var(--radius-control) + 1px)", background: "var(--surface-2)", fontSize: "calc(var(--text-sm) + 0.5px)", lineHeight: 1.5 }}>
          <div className="lm-eyebrow" style={{ marginBottom: 4 }}>
            {item.reply.from}
          </div>
          {item.reply.text}
        </div>
      )}
    </div>
  );
}

/** The help page's text: each heading and its paragraph a card. */
function PageText({ title, intro, body, email, emailText, t }: SlotProps["page.text"]) {
  const parts: { heading: string; text: string }[] = [];
  for (const block of body) {
    if (!("p" in block)) continue;
    const text = block.p.map((run) => run.text).join("");
    if (block.heading === true) parts.push({ heading: text, text: "" });
    else if (parts.length > 0) parts[parts.length - 1]!.text = text;
  }
  return (
    <>
      <h1 className="lm-title">{title}</h1>
      {intro === null ? null : <p className="lm-sub">{intro}</p>}
      <div className="lm-col" style={{ gap: 12 }}>
        {parts.map(({ heading, text }) => (
          <section key={heading} className="lm-card" style={{ padding: "18px 20px", borderRadius: "var(--radius-card)" }}>
            <h2 style={{ marginBottom: 6, fontSize: "calc(var(--text-base) + 0.5px)", fontWeight: "var(--weight-heavy)" }}>{heading}</h2>
            <p className="lm-muted" style={{ fontSize: "var(--text-md)", lineHeight: 1.6, textWrap: "pretty" }}>
              {text}
            </p>
          </section>
        ))}
      </div>
      {email === null ? null : (
        <p className="lm-muted" style={{ marginTop: 22, fontSize: "calc(var(--text-sm) + 0.5px)" }}>
          {t.questions}{" "}
          <a href={email} dir="ltr" style={{ fontWeight: "var(--weight-bold)" }}>
            {emailText}
          </a>
        </p>
      )}
    </>
  );
}

/** The studio's one line, on the second accent, above the header (`data-on`: the ground it is drawn on, for the focus ring). */
function Announcement({ text, link, t }: SlotProps["announcement"]) {
  return (
    <div className="lm-ann" role="region" aria-label={t.label} data-on="accent-2">
      <p className="lm-ann-in">
        <span>{text}</span>
        {link === null ? null : (
          <Target to={link.to} className="lm-ann-link">
            {link.label}
          </Target>
        )}
      </p>
    </div>
  );
}

/** Studio's drawing of each slot. */
export const STUDIO: { [K in SlotId]: ComponentType<SlotProps[K]> } = {
  announcement: Announcement,
  header: Header,
  footer: Footer,
  "home.hero": Hero,
  "home.services": Services,
  "service.card": ServiceCard,
  "home.team": Team,
  "home.visit": Visit,
  "home.reviews": Reviews,
  "review.card": ReviewCard,
  "page.text": PageText,
};
