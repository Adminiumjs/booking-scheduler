/**
 * ARCH: BOOKINGS' OWN SKIN, ITS DRAWINGS OF THE SLOTS (comp `Lumen Studio
 * Looks`, its `[data-skin=arch]` frames and Tokens screen). No other app wears
 * it.
 *
 *   header        the name in Instrument Serif with the line under it, the nav
 *                 underlined in sage where it stands, Book as a pill
 *   footer        on the sand: the studio, the hours as a mono column, the links
 *   home.hero     an arch-topped picture beside the name, its last word set
 *                 apart in italics on a line of its own (`emphasis`)
 *   home.services a day's timeline per category: each service a stop on the
 *                 line, its length drawn as a bar against the longest
 *   home.team     a row of arches, the initials on the person's own tint
 *   home.visit    the hours (today in sage), an arch for the map, "Good to know"
 *   home.reviews  one review at a time in italics, small capitals for the name,
 *                 with a step back and on; the average under it
 *
 * Each reads only its props (`../../skin/props.ts`) and the page's own controls
 * (`Host`); the words the contract doesn't carry (a review's step back and on)
 * are the page's own (`useApp`). Decoration (the arches, the line, the bars) is
 * hidden from a screen reader and drawn from the props alone. The help page's
 * text is Studio's, in Arch's tokens.
 */
import type { HoldLook } from "@adminiumjs/skin-kit";
import { useState, type ComponentType } from "react";

import { A, useApp } from "../../app.tsx";
import { Icon } from "../../parts.tsx";
import { Host } from "../../skin/hosts.tsx";
import type { SlotId, SlotProps } from "../../skin/props.ts";
import { Slot } from "../../skin/slot.tsx";
import { Lines, Logo, minutesOf, pathOf, SeeServices, StarRow, To } from "../parts.tsx";

/** Arch's colours as the owner's accent is held to them: `tokens.test.ts` holds this to `tokens.css`. */
export const ARCH_LOOK: HoldLook = {
  accent: { light: "#3e5c49", dark: "#a8c6ae" },
  tokens: {
    light: { "--bg": "#f3ede3", "--surface": "#fbf8f2", "--surface-2": "#f7f2e9", "--surface-3": "#ebe2d3", "--fg": "#29241d", "--fg-muted": "#4f483d", "--fg-subtle": "#5c5446", "--pos": "#2c6a44", "--warn": "#954521", "--danger": "#a8302a", "--info": "#2b5a8a", "--border-control": "#857660", "--accent-fg": "#fbf8f2", "--accent-2-fg": "#2a1810" },
    dark: { "--bg": "#191612", "--surface": "#211d18", "--surface-2": "#28231d", "--surface-3": "#322c24", "--fg": "#f3ece0", "--fg-muted": "#d0c5b3", "--fg-subtle": "#b4a891", "--pos": "#7fcf9a", "--warn": "#eba27c", "--danger": "#ff8a7a", "--info": "#8db8ea", "--border-control": "#958670", "--accent-fg": "#191612", "--accent-2-fg": "#191612" },
  },
};

function Header({ brand }: SlotProps["header"]) {
  return (
    <header className="lm-header ar-header">
      <div className="lm-header-in ar-header-in">
        <A to="/" className="ar-brand" aria-label={brand.name}>
          <Logo logo={brand.logo} className="ar-brand-logo" />
          <span className="ar-brand-words">
            <span className="ar-brand-name">{brand.name}</span>
            {brand.tagline === null ? null : <span className="ar-brand-line">{brand.tagline}</span>}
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
    <footer className="lm-footer ar-footer">
      <div className="ar-footer-in">
        <div className="ar-foot-col">
          <div className="ar-foot-name">
            <Logo logo={brand.logo} className="ar-foot-logo" />
            {brand.name}
          </div>
          <p className="ar-foot-text">
            <Lines lines={address} />
          </p>
          <h2 className="ar-foot-h">{t.contact}</h2>
          {email === null ? null : (
            <a href={email} dir="ltr" className="ar-foot-mail">
              {emailText}
            </a>
          )}
        </div>
        <div className="ar-foot-col">
          <h2 className="ar-foot-h">{t.hours}</h2>
          {hours.map((h) => (
            <div key={h.day} className="ar-foot-row">
              <span className="lm-mono ar-foot-day">{h.day}</span>
              <span className="lm-mono">{h.time ?? t.closed}</span>
            </div>
          ))}
        </div>
        <nav aria-label={t.nav} className="ar-foot-col ar-foot-links">
          {links.map((link) => (
            <To key={link.to} link={link} className="ar-foot-link" />
          ))}
        </nav>
      </div>
    </footer>
  );
}

function Hero({ lead, emphasis, tagline, address, today, t }: SlotProps["home.hero"]) {
  return (
    <section className="lm-hero ar-hero">
      <div className="ar-hero-grid">
        <div aria-hidden="true" className="ar-hero-arch">
          <Icon name="sun" size={64} />
        </div>
        <div className="ar-hero-words">
          <h1 className="ar-hero-title">
            {lead}
            {emphasis === null ? null : (
              <>
                {" "}
                <span className="ar-em">{emphasis}</span>
              </>
            )}
          </h1>
          {tagline === null ? null : <p className="ar-hero-line">{tagline}</p>}
          <div className="ar-row">
            <A to="/book" className="lm-btn primary large ar-pill">
              <Icon name="calendar-plus" size={17} />
              {t.book}
            </A>
            <SeeServices className="lm-btn large">{t.services}</SeeServices>
          </div>
          <div className="ar-meta">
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
      </div>
    </section>
  );
}

function Services({ groups, packs, t }: SlotProps["home.services"]) {
  // The longest service on the page: each bar is drawn against it.
  const longest = Math.max(1, ...groups.flatMap((g) => g.items.map((i) => minutesOf(i.duration) ?? 0)));
  return (
    <section id="lm-services" aria-labelledby="lm-h-services" className="lm-sec ar-sec">
      <div className="ar-sec-head">
        <div>
          <h2 id="lm-h-services" className="ar-h2">
            {t.title}
          </h2>
          <p className="ar-sub">{t.sub}</p>
        </div>
        {packs === null ? null : (
          <A to={pathOf(packs.to, "/packs")} className="lm-link">
            <Icon name="package" size={16} />
            {packs.label}
          </A>
        )}
      </div>
      <div className="ar-timeline" style={{ "--ar-longest": String(longest) } as Record<string, string>}>
        {groups.map((g) => (
          <div key={g.name} className="ar-stop-group">
            <h3 className="ar-cat">{g.name}</h3>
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
  const minutes = minutesOf(item.duration);
  return (
    <div className="ar-stop">
      <span className="ar-stop-what">
        <span className="ar-stop-name">{item.name}</span>
        {item.online === null ? null : <span className="ar-stop-online">{item.online}</span>}
      </span>
      <span className="ar-stop-length">
        {minutes === null ? null : (
          <span aria-hidden="true" className="ar-bar">
            <span style={{ "--ar-minutes": String(minutes) } as Record<string, string>} />
          </span>
        )}
        <span className="lm-mono">{item.duration}</span>
      </span>
      <span className="lm-mono6 ar-stop-price">{item.price}</span>
      <A to={pathOf(item.to, "/book")} aria-label={item.label} className="lm-btn primary ar-pill ar-stop-book">
        {t.book}
      </A>
    </div>
  );
}

function Team({ people, t }: SlotProps["home.team"]) {
  return (
    <section id="lm-team" aria-labelledby="lm-h-team" className="lm-sec ar-sec">
      <h2 id="lm-h-team" className="ar-h2 ar-h2-own">
        {t.title}
      </h2>
      <ul className="ar-team">
        {people.map((p, i) => (
          <li key={`${String(i)}:${p.name}`} className="ar-person">
            <div aria-hidden="true" className="lm-avatar ar-portrait" style={{ "--tint": p.tint } as Record<string, string>}>
              {p.initials}
            </div>
            <div className="ar-person-name">{p.name}</div>
            <div className="ar-person-role">{p.role}</div>
            <div className="ar-person-does">{p.does}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Visit({ name, address, hours, email, emailText, directions, notes, policy, t }: SlotProps["home.visit"]) {
  return (
    <section id="lm-find" aria-labelledby="lm-h-find" className="lm-sec ar-sec">
      <h2 id="lm-h-find" className="ar-h2 ar-h2-own">
        {t.title}
      </h2>
      <div className="ar-visit">
        <div className="ar-hours">
          <h3 className="ar-h3">{t.hours}</h3>
          {hours.map((h) => (
            <div key={h.day} className={`ar-hours-row${h.today ? " today" : ""}`}>
              <span>{h.day}</span>
              {h.today ? <span className="ar-today">{t.today}</span> : null}
              <span className="lm-mono ar-hours-time">{h.time ?? t.closed}</span>
            </div>
          ))}
        </div>
        <div className="ar-place">
          <div aria-hidden="true" className="ar-map">
            <Icon name="map-pin" size={30} />
          </div>
          <div className="ar-place-words">
            <h3 className="ar-h3">{name}</h3>
            <p className="ar-muted">
              <Lines lines={address} />
            </p>
            {email === null ? null : (
              <a href={email} dir="ltr" className="ar-strong-link">
                {emailText}
              </a>
            )}
            <a href={directions} target="_blank" rel="noopener noreferrer" className="ar-strong-link ar-out">
              {t.directions}
              <Icon name="external-link" size={14} />
            </a>
          </div>
        </div>
        <div className="ar-card">
          <h3 className="ar-h3">{t.goodToKnow}</h3>
          <ul className="ar-notes">
            {notes.map((n) => (
              <li key={n.text}>
                <Icon name={n.icon} size={16} />
                <span>{n.text}</span>
              </li>
            ))}
          </ul>
          <To link={policy} className="lm-link" />
        </div>
      </div>
    </section>
  );
}

function Reviews({ average, count, items, all, t }: SlotProps["home.reviews"]) {
  const app = useApp();
  const [at, setAt] = useState(0);
  const shown = items.length === 0 ? null : items[Math.min(at, items.length - 1)]!;
  const step = (by: number) => setAt((i) => (i + by + items.length) % items.length);
  return (
    <section aria-labelledby="lm-h-reviews" className="lm-sec ar-sec">
      <div className="ar-sec-head">
        <h2 id="lm-h-reviews" className="ar-h2">
          {t.title}
        </h2>
        <To link={all} className="lm-link">
          {all.label}
          <Icon name="arrow-right" size={15} />
        </To>
      </div>
      <div className="ar-reviews">
        <div aria-live="polite" className="ar-one">
          {shown === null ? null : <Slot key={at} id="review.card" props={{ item: shown }} />}
        </div>
        {items.length > 1 ? (
          <div className="ar-steps">
            <button type="button" className="lm-icon-btn" aria-label={app.t("prevReview")} onClick={() => step(-1)}>
              <Icon name="arrow-left" size={18} />
            </button>
            <span className="lm-mono ar-step-at">
              {at + 1} / {items.length}
            </span>
            <button type="button" className="lm-icon-btn" aria-label={app.t("nextReview")} onClick={() => step(1)}>
              <Icon name="arrow-right" size={18} />
            </button>
          </div>
        ) : null}
        <p className="ar-muted ar-average">
          <span className="lm-mono6">{average}</span> · {count}
        </p>
      </div>
    </section>
  );
}

function ReviewCard({ item }: SlotProps["review.card"]) {
  if (item.where === "home") {
    return (
      <figure className="ar-quote">
        {item.body === null ? null : (
          <blockquote>
            <p>“{item.body}”</p>
          </blockquote>
        )}
        <figcaption className="ar-quote-by">
          <span className="ar-caps">{item.name}</span>
          <StarRow stars={item.stars} label={item.starsLabel} className="ar-stars" />
          <span className="lm-mono">{item.when}</span>
        </figcaption>
      </figure>
    );
  }
  return (
    <div className="ar-review">
      <div className="ar-review-head">
        <span className="ar-caps">{item.name}</span>
        <StarRow stars={item.stars} label={item.starsLabel} className="ar-stars" />
      </div>
      {item.body === null ? null : <p className="ar-review-body">{item.body}</p>}
      <div className="ar-review-foot">
        <span>{item.what}</span>
        <span className="lm-mono">{item.when}</span>
      </div>
      {item.reply === null ? null : (
        <div className="ar-reply">
          <div className="ar-caps ar-reply-from">{item.reply.from}</div>
          {item.reply.text}
        </div>
      )}
    </div>
  );
}

/** Arch's drawing of each slot it draws; the rest are Studio's. */
export const ARCH: { [K in SlotId]?: ComponentType<SlotProps[K]> } = {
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
