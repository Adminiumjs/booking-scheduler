/**
 * THE PAGE'S OWN CONTROLS A SLOT MAY PLACE, IN ONE PLACE.
 *
 * A skin draws the header from data, but it never draws the nav, the theme
 * switch, the account link, "Book now" or the phone menu: those are the
 * page's, with their behaviour, their words and their accessibility, and a slot
 * only says where each one goes (`<Host id="nav" />`). Studio places them where
 * they always were.
 *
 * While the customer surface's gate is up (`gate.ts`: closed, sign in, not
 * invited) the nav, Book now and the phone menu draw nothing: there is nothing
 * behind them to open. The theme switch stays, and sign-in too where the
 * visitor may still sign in.
 */
import { useCallback, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { A, useApp } from "../app.tsx";
import { Icon, useTrap } from "../parts.tsx";
import { shownSections, type HomeSection } from "../theme.ts";
import type { Word } from "../words/index.ts";
import { keyOf } from "../../browser-keys.ts";
import { pagePath } from "../route.ts";
import { useOwnerPages } from "./pages.ts";
import type { HostId } from "./props.ts";

const NAV: { word: Word; to: string }[] = [
  { word: "navServices", to: "/#services" },
  { word: "navTeam", to: "/#team" },
  { word: "navReviews", to: "/reviews" },
  { word: "navGifts", to: "/gift-cards" },
  { word: "navFind", to: "/#find" },
];

/** The home page's slot each of the nav's parts is. */
const PART_SLOTS: Readonly<Record<string, string>> = { services: "home.services", team: "home.team", find: "home.visit" };
/** The home page's section each of the nav's parts is (`theme.ts`). */
const PART_SECTIONS: Readonly<Record<string, HomeSection>> = { services: "services", team: "team", find: "visit" };

/**
 * The nav's links, but for a part of the home page the studio hides (Settings › Skin): a link to a section that isn't
 * drawn would lead nowhere. A frame draws every section (`Home.tsx`), so its nav (it has none) is not asked.
 */
function useNav(): typeof NAV {
  const { studio, members } = useApp();
  const shown = shownSections(studio.rows.settings["home_sections"]);
  const nav = NAV.filter((n) => {
    const section = PART_SECTIONS[n.to.split("#")[1] ?? ""];
    return section === undefined || shown.includes(section);
  });
  // Memberships, after Services, only while the studio sells them.
  if (members.state !== "on") return nav;
  const after = nav.findIndex((n) => n.word === "navServices") + 1;
  return [...nav.slice(0, after), MEMBERSHIPS, ...nav.slice(after)];
}

const MEMBERSHIPS = { word: "navMemberships", to: "/plans" } as const satisfies { word: Word; to: string };

/**
 * A part of the home page by its name (`team`): Studio's section, or, while a skin draws that slot, the skin's own
 * frame of it (the slot's wrapper draws no box to scroll to). Null when the page has none.
 */
export function partOf(part: string): Element | null {
  const slot = PART_SLOTS[part];
  return document.getElementById(`lm-${part}`) ?? (slot === undefined ? null : document.querySelector(`[data-slot="${slot}"] > [data-kit-slot]`));
}

/** A part of the home page (`/#team`): scrolled to, from the home page or after going there. */
function goToPart(to: string, go: (path: string) => void, onHome: boolean) {
  const part = to.split("#")[1];
  if (part === undefined) return false;
  if (!onHome) go("/");
  requestAnimationFrame(() => requestAnimationFrame(() => partOf(part)?.scrollIntoView({ behavior: "smooth", block: "start" })));
  return true;
}

/** Whether a page of the studio's is the one showing. */
const showing = (route: { screen: string; address?: string }, address: string) => route.screen === "page" && route.address === address;

function NavHost() {
  const { t, route, go, gate, members } = useApp();
  const nav = useNav();
  const pages = useOwnerPages();
  const screenOf: Record<string, string> = { "/reviews": "reviews", "/gift-cards": "giftCards", "/plans": "plans" };
  if (gate !== null) return null;
  return (
    // Busy while it waits to hear whether the studio sells memberships: their link may still join it.
    <nav aria-label={t("mainNav")} className="lm-nav" aria-busy={members.state === "reading" || undefined}>
      {nav.map((n) => (
        <A
          key={n.word}
          to={n.to.split("#")[0]!}
          {...(screenOf[n.to] === route.screen ? { "aria-current": "page" as const } : {})}
          onClick={(e) => {
            if (goToPart(n.to, go, route.screen === "home")) e.preventDefault();
          }}
        >
          {t(n.word)}
        </A>
      ))}
      {/* The studio's pages after the page's own places (`pages.ts`). */}
      {pages.map((page) => (
        <A key={`page:${page.address}`} to={pagePath(page.address)} {...(showing(route, page.address) ? { "aria-current": "page" as const } : {})}>
          {page.title}
        </A>
      ))}
    </nav>
  );
}

function ThemeHost() {
  const { t } = useApp();
  const [dark, setDark] = useState(() => document.documentElement.dataset["theme"] === "dark" || (document.documentElement.dataset["theme"] !== "light" && window.matchMedia?.("(prefers-color-scheme: dark)").matches === true));
  const toggle = useCallback(() => {
    setDark((d) => {
      const next = !d;
      document.documentElement.dataset["theme"] = next ? "dark" : "light";
      try {
        localStorage.setItem(keyOf("theme"), next ? "dark" : "light");
      } catch {
        // kept for this page only
      }
      return next;
    });
  }, []);
  return (
    <button type="button" className="lm-icon-btn" aria-label={t("themeLabel")} onClick={toggle}>
      <Icon name={dark ? "sun" : "moon"} size={18} />
    </button>
  );
}

/** Who is signed in, and where their link goes. */
function useAccount(): { label: string; to: string; signedIn: boolean } {
  const { t, me } = useApp();
  return me === null ? { label: t("signIn"), to: "/sign-in", signedIn: false } : { label: String(me["name"] ?? t("signIn")), to: "/account", signedIn: true };
}

function AccountHost() {
  const account = useAccount();
  const { gate } = useApp();
  if (gate === "closed") return null;
  return (
    <A to={account.to} className="lm-account lm-wide">
      <Icon name={account.signedIn ? "user" : "log-in"} size={16} />
      {account.label}
    </A>
  );
}

function BookHost() {
  const { t, gate } = useApp();
  if (gate !== null) return null;
  return (
    <A to="/book" className="lm-btn primary lm-book-now lm-wide">
      <Icon name="calendar-plus" size={16} />
      {t("bookNow")}
    </A>
  );
}

/** The phone's menu button, and the menu it opens. */
function MenuHost() {
  const { t, gate } = useApp();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const button = useRef<HTMLButtonElement | null>(null);
  if (gate !== null) return null;
  return (
    <>
      <button ref={button} type="button" className="lm-icon-btn lm-narrow" aria-label={t("menu")} aria-expanded={open} onClick={() => setOpen(true)}>
        <Icon name="menu" size={20} />
      </button>
      {/*
        The menu is drawn beside the page, not in it: the trap marks `.lm-shell` inert while it is open, and the
        header's own blur would hold its scrim to the header's box.
      */}
      {open ? createPortal(<PhoneMenu onClose={close} />, button.current?.closest(".lm-root") ?? document.body) : null}
    </>
  );
}

function PhoneMenu({ onClose }: { onClose: () => void }) {
  const { t, go, route } = useApp();
  const account = useAccount();
  const box = useTrap(onClose);
  const nav = useNav();
  const pages = useOwnerPages();
  const ICON: Partial<Record<Word, string>> = { navServices: "sparkles", navMemberships: "badge-check", navTeam: "users", navReviews: "star", navGifts: "gift", navFind: "map-pin" };
  return (
    <div className="lm-scrim" onClick={onClose}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={t("menu")} className="lm-menu" onClick={(e) => e.stopPropagation()}>
        <div className="lm-menu-top">
          <span>{t("menu")}</span>
          <button type="button" className="lm-icon-btn lm-narrow" style={{ display: "flex" }} aria-label={t("close")} onClick={onClose}>
            <Icon name="x" size={18} />
          </button>
        </div>
        <nav>
          {nav.map((n) => (
            <A
              key={n.word}
              to={n.to.split("#")[0]!}
              className="lm-menu-link"
              onClick={(e) => {
                onClose();
                if (goToPart(n.to, go, route.screen === "home")) e.preventDefault();
              }}
            >
              <Icon name={ICON[n.word] ?? "sparkles"} size={18} />
              {t(n.word)}
            </A>
          ))}
          {pages.map((page) => (
            <A key={`page:${page.address}`} to={pagePath(page.address)} className="lm-menu-link" {...(showing(route, page.address) ? { "aria-current": "page" as const } : {})} onClick={onClose}>
              <Icon name="file-text" size={18} />
              {page.title}
            </A>
          ))}
          <A to={account.to} className="lm-menu-link" onClick={onClose}>
            <Icon name="user" size={18} />
            {account.label}
          </A>
          <A to="/book" className="lm-btn primary large" style={{ marginTop: 10 }} onClick={onClose}>
            <Icon name="calendar-plus" size={17} />
            {t("bookNow")}
          </A>
        </nav>
      </div>
    </div>
  );
}

const HOSTS: Record<HostId, () => ReactNode> = {
  nav: () => <NavHost />,
  theme: () => <ThemeHost />,
  account: () => <AccountHost />,
  book: () => <BookHost />,
  menu: () => <MenuHost />,
};

/** One of the page's own controls, where a slot places it. */
export function Host({ id }: { id: HostId }) {
  return <>{HOSTS[id]()}</>;
}
