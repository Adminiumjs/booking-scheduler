/**
 * SOFT'S DRAWINGS OF BOOKINGS' SLOTS: the family's gentle skin, redrawn for a
 * studio (comp `Lumen Studio Looks`, its `[data-skin=soft]` frames).
 *
 *   header        the name centred in the script face (32 px, never under), the
 *                 nav as pills at the start, the switch, sign-in and Book at the
 *                 end; on a phone the menu at the start and the switch at the end
 *   footer        a rounded panel: the studio and how to reach it, the hours,
 *                 the page's links
 *   home.hero     the name in the script face, the line, Book and See services
 *                 as pills, a rounded picture tile
 *   home.services the categories, each with a round sage mark, over cards with
 *                 their tile on top and Book as a pill
 *   home.team     round portraits (the initials on the person's own tint)
 *   home.visit    the hours, the map card, "Good to know" on the sage
 *   home.reviews  the average beside rounded review cards
 *
 * Each reads only its props (`../../skin/props.ts`) and the page's own controls
 * (`Host`); the words the contract doesn't carry are the page's own (`useApp`).
 * The help page's text is Studio's, in Soft's tokens.
 */
import type { HoldLook } from "@adminiumjs/skin-kit";
import type { ComponentType } from "react";

import { A } from "../../app.tsx";
import { Icon, Stars } from "../../parts.tsx";
import { Host } from "../../skin/hosts.tsx";
import type { ReviewItem, SlotId, SlotProps } from "../../skin/props.ts";
import { Slot } from "../../skin/slot.tsx";
import { averageOf, RatingBars } from "../../skin/studio.tsx";
import { Lines, Logo, pathOf, SeeServices, To } from "../parts.tsx";

/** Soft's colours as the owner's accent is held to them: `tokens.test.ts` holds this to `tokens.css`. */
export const SOFT_LOOK: HoldLook = {
  accent: { light: "#a83c62", dark: "#f4a9c3" },
  tokens: {
    light: { "--bg": "#fbf6f2", "--surface": "#ffffff", "--surface-2": "#fdf9f6", "--surface-3": "#f6ece6", "--fg": "#2b2131", "--fg-muted": "#584b5c", "--fg-subtle": "#66596a", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc", "--border-control": "#8e7870", "--accent-fg": "#ffffff", "--accent-2-fg": "#244a37" },
    dark: { "--bg": "#16121a", "--surface": "#1f1a24", "--surface-2": "#26202c", "--surface-3": "#2f2836", "--fg": "#f7eff4", "--fg-muted": "#d2c4cd", "--fg-subtle": "#b8aab3", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff", "--border-control": "#8a7c8f", "--accent-fg": "#1d1219", "--accent-2-fg": "#b9e3c9" },
  },
};

function Header({ brand }: SlotProps["header"]) {
  return (
    <header className="lm-header sf-header">
      <div className="lm-header-in sf-header-in">
        <div className="sf-header-start">
          <Host id="menu" />
          <Host id="nav" />
        </div>
        <A to="/" className="sf-brand" aria-label={brand.name}>
          <Logo logo={brand.logo} className="sf-brand-logo" />
          <span className="sf-brand-name">{brand.name}</span>
        </A>
        <div className="sf-header-end">
          <Host id="theme" />
          <Host id="account" />
          <Host id="book" />
        </div>
      </div>
    </header>
  );
}

function Footer({ brand, address, hours, email, emailText, links, t }: SlotProps["footer"]) {
  return (
    <footer className="lm-footer sf-footer">
      <div className="sf-footer-in">
        <div className="sf-foot-col">
          <div className="sf-foot-name">
            <Logo logo={brand.logo} className="sf-foot-logo" />
            {brand.name}
          </div>
          <p className="sf-foot-text">
            <Lines lines={address} />
          </p>
          <h2 className="sf-foot-h">{t.contact}</h2>
          {email === null ? null : (
            <a href={email} dir="ltr" className="sf-foot-mail">
              {emailText}
            </a>
          )}
        </div>
        <div className="sf-foot-col">
          <h2 className="sf-foot-h">{t.hours}</h2>
          {hours.map((h) => (
            <div key={h.day} className="sf-foot-row">
              <span>{h.day}</span>
              <span className="lm-mono">{h.time ?? t.closed}</span>
            </div>
          ))}
        </div>
        <nav aria-label={t.nav} className="sf-foot-col sf-foot-links">
          {links.map((link) => (
            <To key={link.to} link={link} className="sf-foot-link" />
          ))}
        </nav>
      </div>
    </footer>
  );
}

function Hero({ name, tagline, address, today, t }: SlotProps["home.hero"]) {
  return (
    <section className="lm-hero sf-hero">
      <div className="sf-hero-grid">
        <div className="sf-hero-words">
          <h1 className="sf-hero-title">{name}</h1>
          {tagline === null ? null : <p className="sf-hero-line">{tagline}</p>}
          <div className="sf-row">
            <A to="/book" className="lm-btn primary large sf-pill">
              <Icon name="calendar-plus" size={17} />
              {t.book}
            </A>
            <SeeServices className="lm-btn large sf-pill">{t.services}</SeeServices>
          </div>
          <div className="sf-meta">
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
        <div aria-hidden="true" className="sf-hero-tile">
          <Icon name="sparkles" size={72} />
        </div>
      </div>
    </section>
  );
}

function Services({ groups, packs, t }: SlotProps["home.services"]) {
  return (
    <section id="lm-services" aria-labelledby="lm-h-services" className="lm-sec sf-sec">
      <div className="sf-sec-head">
        <div>
          <h2 id="lm-h-services" className="sf-h2">
            {t.title}
          </h2>
          <p className="sf-sub">{t.sub}</p>
        </div>
        {packs === null ? null : (
          <A to={pathOf(packs.to, "/packs")} className="lm-link">
            <Icon name="package" size={16} />
            {packs.label}
          </A>
        )}
      </div>
      <div className="sf-groups">
        {groups.map((g) => (
          <div key={g.name}>
            <h3 className="sf-cat">
              <span className="sf-cat-mark">
                <Icon name={g.icon} size={16} />
              </span>
              {g.name}
            </h3>
            <div className="sf-cards">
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
    <div className="sf-card">
      <div aria-hidden="true" className="sf-card-tile">
        <Icon name={item.icon} size={30} />
      </div>
      <div className="sf-card-body">
        <div className="sf-card-name">{item.name}</div>
        {item.blurb === null ? null : <p className="sf-card-blurb">{item.blurb}</p>}
        <div className="sf-card-facts">
          <span className="lm-mono sf-card-dur">{item.duration}</span>
          <span className="lm-mono6 sf-card-price">{item.price}</span>
          {item.online === null ? null : <span className="lm-pill">{item.online}</span>}
        </div>
      </div>
      <A to={pathOf(item.to, "/book")} aria-label={item.label} className="lm-btn primary sf-pill sf-card-book">
        {t.book}
      </A>
    </div>
  );
}

function Team({ people, t }: SlotProps["home.team"]) {
  return (
    <section id="lm-team" aria-labelledby="lm-h-team" className="lm-sec sf-sec">
      <h2 id="lm-h-team" className="sf-h2 sf-h2-own">
        {t.title}
      </h2>
      <ul className="sf-team">
        {people.map((p, i) => (
          <li key={`${String(i)}:${p.name}`} className="sf-person">
            <div aria-hidden="true" className="lm-avatar sf-portrait" style={{ "--tint": p.tint } as Record<string, string>}>
              {p.initials}
            </div>
            <div className="sf-person-name">{p.name}</div>
            <div className="sf-person-role">{p.role}</div>
            <div className="sf-person-does">{p.does}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Visit({ name, address, hours, email, emailText, directions, notes, policy, t }: SlotProps["home.visit"]) {
  return (
    <section id="lm-find" aria-labelledby="lm-h-find" className="lm-sec sf-sec">
      <h2 id="lm-h-find" className="sf-h2 sf-h2-own">
        {t.title}
      </h2>
      <div className="sf-visit">
        <div className="sf-panel">
          <h3 className="sf-h3">{t.hours}</h3>
          <div className="sf-hours">
            {hours.map((h) => (
              <div key={h.day} className={`sf-hours-row${h.today ? " today" : ""}`}>
                <span className="sf-hours-day">{h.day}</span>
                {h.today ? <span className="lm-today">{t.today}</span> : null}
                <span className="lm-mono sf-hours-time">{h.time ?? t.closed}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="sf-panel sf-map-card">
          <div aria-hidden="true" className="sf-map">
            <Icon name="map-pin" size={30} />
          </div>
          <div className="sf-map-words">
            <div className="sf-h3">{name}</div>
            <div className="sf-muted">
              <Lines lines={address} />
            </div>
            {email === null ? null : (
              <a href={email} dir="ltr" className="sf-strong-link">
                {emailText}
              </a>
            )}
            <a href={directions} target="_blank" rel="noopener noreferrer" className="sf-strong-link sf-out">
              {t.directions}
              <Icon name="external-link" size={14} />
            </a>
          </div>
        </div>
        <div className="sf-panel sf-good">
          <h3 className="sf-h3">{t.goodToKnow}</h3>
          <ul className="sf-notes">
            {notes.map((n) => (
              <li key={n.text}>
                <Icon name={n.icon} size={16} />
                <span>{n.text}</span>
              </li>
            ))}
          </ul>
          <To link={policy} className="sf-good-link" />
        </div>
      </div>
    </section>
  );
}

function Reviews({ average, ratingLabel, count, bars, items, all, t }: SlotProps["home.reviews"]) {
  return (
    <section aria-labelledby="lm-h-reviews" className="lm-sec sf-sec">
      <div className="sf-sec-head">
        <h2 id="lm-h-reviews" className="sf-h2">
          {t.title}
        </h2>
        <To link={all} className="lm-link">
          {all.label}
          <Icon name="arrow-right" size={15} />
        </To>
      </div>
      <div className="sf-reviews">
        <div className="sf-panel sf-average">
          <div className="sf-average-head">
            <span className="lm-mono6 sf-average-n">{average}</span>
            <div>
              <Stars value={averageOf(bars)} label={ratingLabel} />
              <div className="sf-muted sf-small">{count}</div>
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

function ReviewBody({ item }: { item: ReviewItem }) {
  return (
    <>
      <div className="sf-review-head">
        <span className="sf-review-name">{item.name}</span>
        <Stars value={Number(item.stars)} label={item.starsLabel} />
      </div>
      {item.body === null ? null : <p className="sf-review-body">{item.body}</p>}
      <div className="sf-review-foot">
        <span>{item.what}</span>
        <span className="lm-mono">{item.when}</span>
      </div>
    </>
  );
}

function ReviewCard({ item }: SlotProps["review.card"]) {
  return (
    <div className={`sf-review${item.where === "list" ? " sf-review-list" : ""}`}>
      <ReviewBody item={item} />
      {item.where === "list" && item.reply !== null ? (
        <div className="sf-reply">
          <div className="lm-eyebrow">{item.reply.from}</div>
          {item.reply.text}
        </div>
      ) : null}
    </div>
  );
}

/** Soft's drawing of each slot it draws; the rest are Studio's. */
export const SOFT: { [K in SlotId]?: ComponentType<SlotProps[K]> } = {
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
