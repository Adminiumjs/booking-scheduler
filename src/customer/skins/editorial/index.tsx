/**
 * EDITORIAL'S DRAWINGS OF BOOKINGS' SLOTS: the family's magazine skin, redrawn
 * for a studio (comp `Lumen Studio Looks`, its `[data-skin=editorial]` frames).
 *
 *   header        a rule above and below, the name in Fraunces with the line
 *                 under it in small capitals, the nav in small capitals
 *   footer        a heavy rule, the studio, the hours and the links in columns,
 *                 and the studio's name across the foot (the colophon)
 *   home.hero     a wide picture tile, the headline under it, the line, Book
 *   home.services a numbered list per category: the number, the name, its
 *                 length and price in mono, and a Book link
 *   home.team     portraits in 4:5 (the initials on the person's own tint)
 *   home.visit    the hours, the map and "Good to know" as ruled columns
 *   home.reviews  the newest review as a pull quote, the others beside it
 *
 * Each reads only its props (`../../skin/props.ts`) and the page's own controls
 * (`Host`). Rows are drawn as groups, not list items: a card is a slot of its
 * own, and its wrapper may not sit in a list. The help page's text is Studio's,
 * in Editorial's tokens.
 */
import type { HoldLook } from "@adminiumjs/skin-kit";
import type { ComponentType } from "react";

import { A } from "../../app.tsx";
import { Icon } from "../../parts.tsx";
import { Host } from "../../skin/hosts.tsx";
import type { ReviewItem, SlotId, SlotProps } from "../../skin/props.ts";
import { Slot } from "../../skin/slot.tsx";
import { Lines, Logo, pathOf, SeeServices, StarRow, To } from "../parts.tsx";

/** Editorial's colours as the owner's accent is held to them: `tokens.test.ts` holds this to `tokens.css`. */
export const EDITORIAL_LOOK: HoldLook = {
  accent: { light: "#8a1d14", dark: "#f2a091" },
  tokens: {
    light: { "--bg": "#f4f0e8", "--surface": "#fbf9f4", "--surface-2": "#f7f3ec", "--surface-3": "#ebe5d9", "--fg": "#17150f", "--fg-muted": "#47423a", "--fg-subtle": "#57513f", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc", "--border-control": "#8c8270", "--accent-fg": "#ffffff", "--accent-2-fg": "#ffffff" },
    dark: { "--bg": "#12110e", "--surface": "#1a1915", "--surface-2": "#211f1a", "--surface-3": "#2b2822", "--fg": "#f2eee4", "--fg-muted": "#c8c1b2", "--fg-subtle": "#ada596", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff", "--border-control": "#8d8676", "--accent-fg": "#17150f", "--accent-2-fg": "#12110e" },
  },
};

function Header({ brand }: SlotProps["header"]) {
  return (
    <header className="lm-header ed-header">
      <div className="lm-header-in ed-header-in">
        <A to="/" className="ed-brand" aria-label={brand.name}>
          <Logo logo={brand.logo} className="ed-brand-logo" />
          <span className="ed-brand-words">
            <span className="ed-brand-name">{brand.name}</span>
            {brand.tagline === null ? null : <span className="ed-brand-line">{brand.tagline}</span>}
          </span>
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

function Footer({ brand, address, hours, email, emailText, links, t }: SlotProps["footer"]) {
  return (
    <footer className="lm-footer ed-footer">
      <div className="ed-footer-in">
        <div className="ed-foot-col">
          <div className="ed-foot-name">
            <Logo logo={brand.logo} className="ed-foot-logo" />
            {brand.name}
          </div>
          <p className="ed-foot-address">
            <Lines lines={address} />
          </p>
          <h2 className="ed-foot-h">{t.contact}</h2>
          {email === null ? null : (
            <a href={email} dir="ltr" className="ed-foot-mail">
              {emailText}
            </a>
          )}
        </div>
        <div className="ed-foot-col">
          <h2 className="ed-foot-h">{t.hours}</h2>
          {hours.map((h) => (
            <div key={h.day} className="ed-foot-row">
              <span>{h.day}</span>
              <span className="lm-mono">{h.time ?? t.closed}</span>
            </div>
          ))}
        </div>
        <nav aria-label={t.nav} className="ed-foot-col ed-foot-links">
          {links.map((link) => (
            <To key={link.to} link={link} className="ed-foot-link" />
          ))}
        </nav>
      </div>
      <div aria-hidden="true" className="ed-colophon">
        {brand.name}
      </div>
    </footer>
  );
}

function Hero({ name, tagline, address, today, t }: SlotProps["home.hero"]) {
  return (
    <section className="lm-hero ed-hero">
      <div aria-hidden="true" className="ed-hero-picture">
        <Icon name="sparkles" size={64} />
      </div>
      <div className="ed-hero-words">
        <h1 className="ed-hero-title">{name}</h1>
        {tagline === null ? null : <p className="ed-hero-line">{tagline}</p>}
        <div className="ed-row">
          <A to="/book" className="lm-btn primary large ed-caps">
            <Icon name="calendar-plus" size={17} />
            {t.book}
          </A>
          <SeeServices className="lm-btn large ed-caps">{t.services}</SeeServices>
        </div>
        <div className="ed-meta">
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
    </section>
  );
}

function Services({ groups, packs, t }: SlotProps["home.services"]) {
  return (
    <section id="lm-services" aria-labelledby="lm-h-services" className="lm-sec ed-sec">
      <div className="ed-sec-head">
        <div>
          <h2 id="lm-h-services" className="ed-h2">
            {t.title}
          </h2>
          <p className="ed-sub">{t.sub}</p>
        </div>
        {packs === null ? null : (
          <A to={pathOf(packs.to, "/packs")} className="lm-link ed-caps">
            <Icon name="package" size={16} />
            {packs.label}
          </A>
        )}
      </div>
      <div className="ed-list">
        {groups.map((g) => (
          <div key={g.name} className="ed-group">
            <h3 className="ed-cat">{g.name}</h3>
            {g.items.map((item) => (
              <Slot key={item.to} id="service.card" props={{ item }} />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function ServiceCard({ item, t }: SlotProps["service.card"]) {
  return (
    <div className="ed-svc">
      {/* Its number in the list, counted by the sheet (`ed-svc`), decoration only. */}
      <span aria-hidden="true" className="lm-mono ed-svc-n" />
      <span className="ed-svc-name">{item.name}</span>
      <span className="ed-svc-meta">
        <span className="lm-mono">{item.duration}</span>
        <span aria-hidden="true"> · </span>
        <span className="lm-mono6">{item.price}</span>
      </span>
      <A to={pathOf(item.to, "/book")} aria-label={item.label} className="lm-link ed-caps ed-svc-book">
        {t.book}
        <Icon name="arrow-right" size={14} />
      </A>
      {item.online === null && item.blurb === null ? null : (
        <span className="ed-svc-more">
          {item.blurb}
          {item.online === null ? null : <span className="ed-svc-online">{item.online}</span>}
        </span>
      )}
    </div>
  );
}

function Team({ people, t }: SlotProps["home.team"]) {
  return (
    <section id="lm-team" aria-labelledby="lm-h-team" className="lm-sec ed-sec">
      <h2 id="lm-h-team" className="ed-h2 ed-h2-own">
        {t.title}
      </h2>
      <ul className="ed-team">
        {people.map((p, i) => (
          <li key={`${String(i)}:${p.name}`} className="ed-person">
            <div aria-hidden="true" className="lm-avatar ed-portrait" style={{ "--tint": p.tint } as Record<string, string>}>
              {p.initials}
            </div>
            <div className="ed-person-name">{p.name}</div>
            <div className="ed-person-role">{p.role}</div>
            <div className="ed-person-does">{p.does}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Visit({ name, address, hours, email, emailText, directions, notes, policy, t }: SlotProps["home.visit"]) {
  return (
    <section id="lm-find" aria-labelledby="lm-h-find" className="lm-sec ed-sec">
      <h2 id="lm-h-find" className="ed-h2 ed-h2-own">
        {t.title}
      </h2>
      <div className="ed-columns">
        <div className="ed-column">
          <h3 className="ed-h3">{t.hours}</h3>
          {hours.map((h) => (
            <div key={h.day} className={`ed-hours-row${h.today ? " today" : ""}`}>
              <span>{h.day}</span>
              {h.today ? <span className="ed-today">{t.today}</span> : null}
              <span className="lm-mono ed-hours-time">{h.time ?? t.closed}</span>
            </div>
          ))}
        </div>
        <div className="ed-column">
          <div aria-hidden="true" className="ed-map">
            <Icon name="map-pin" size={28} />
          </div>
          <h3 className="ed-h3">{name}</h3>
          <p className="ed-muted">
            <Lines lines={address} />
          </p>
          {email === null ? null : (
            <a href={email} dir="ltr" className="ed-strong-link">
              {emailText}
            </a>
          )}
          <a href={directions} target="_blank" rel="noopener noreferrer" className="ed-strong-link ed-out">
            {t.directions}
            <Icon name="external-link" size={14} />
          </a>
        </div>
        <div className="ed-column">
          <h3 className="ed-h3">{t.goodToKnow}</h3>
          <ul className="ed-notes">
            {notes.map((n) => (
              <li key={n.text}>
                <Icon name={n.icon} size={16} />
                <span>{n.text}</span>
              </li>
            ))}
          </ul>
          <To link={policy} className="lm-link ed-caps" />
        </div>
      </div>
    </section>
  );
}

function Reviews({ average, count, items, all, t }: SlotProps["home.reviews"]) {
  const [first, ...rest] = items;
  return (
    <section aria-labelledby="lm-h-reviews" className="lm-sec ed-sec">
      <div className="ed-sec-head">
        <h2 id="lm-h-reviews" className="ed-h2">
          {t.title}
        </h2>
        <To link={all} className="lm-link ed-caps">
          {all.label}
          <Icon name="arrow-right" size={15} />
        </To>
      </div>
      <div className="ed-pull">
        {first === undefined ? null : <PullQuote item={first} />}
        <div className="ed-pull-side">
          <div className="ed-average">
            <span className="lm-mono6 ed-average-n">{average}</span>
            <span className="ed-muted">{count}</span>
          </div>
          {rest.map((item, i) => (
            <Slot key={i} id="review.card" props={{ item }} />
          ))}
        </div>
      </div>
    </section>
  );
}

/** The newest review, set large: what they wrote, then who, the stars and when. */
function PullQuote({ item }: { item: ReviewItem }) {
  return (
    <figure className="ed-quote">
      {item.body === null ? null : (
        <blockquote>
          <p>“{item.body}”</p>
        </blockquote>
      )}
      <figcaption className="ed-quote-by">
        <span>{item.name}</span>
        <StarRow stars={item.stars} label={item.starsLabel} className="ed-stars" />
        <span className="lm-mono">{item.when}</span>
      </figcaption>
    </figure>
  );
}

function ReviewCard({ item }: SlotProps["review.card"]) {
  return (
    <div className={`ed-review${item.where === "list" ? " ed-review-list" : ""}`}>
      <div className="ed-review-head">
        <span className="ed-review-name">{item.name}</span>
        <StarRow stars={item.stars} label={item.starsLabel} className="ed-stars" />
      </div>
      {item.body === null ? null : <p className="ed-review-body">{item.body}</p>}
      <div className="ed-review-foot">
        <span>{item.what}</span>
        <span className="lm-mono">{item.when}</span>
      </div>
      {item.where === "list" && item.reply !== null ? (
        <div className="ed-reply">
          <div className="ed-caps ed-reply-from">{item.reply.from}</div>
          {item.reply.text}
        </div>
      ) : null}
    </div>
  );
}

/** Editorial's drawing of each slot it draws; the rest are Studio's. */
export const EDITORIAL: { [K in SlotId]?: ComponentType<SlotProps[K]> } = {
  header: Header,
  footer: Footer,
  "home.hero": Hero,
  "home.services": Services,
  "service.card": ServiceCard,
  "home.team": Team,
  "home.visit": Visit,
  "home.reviews": Reviews,
  "review.card": ReviewCard,
};
