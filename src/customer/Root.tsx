/**
 * The customer side's page tree: the screen for the address, and how a frame
 * holds it. A start hands it the door and the studio's rows; `CustomerApp.tsx`
 * is the real one.
 */
import { Catch, type AgainWords } from "../Catch.tsx";
import { readFrame, type FrameLink } from "@adminiumjs/public-client/frame";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { useI18n } from "../i18n/index.tsx";
import { isLocaleTag } from "../i18n/locales.ts";
import { AppProvider, useApp } from "./app.tsx";
import type { CustomerDoor, StudioRows } from "./door.ts";
import type { Gate } from "./gate.ts";
import { Blank, Icon } from "./parts.tsx";
import { FRAMED_SCREENS } from "./route.ts";
import { EN, loadWords, say, type Word, type Words } from "./words/index.ts";
import Account from "./screens/Account.tsx";
import Book from "./screens/Book.tsx";
import Booking from "./screens/Booking.tsx";
import Docs from "./screens/Docs.tsx";
import Home from "./screens/Home.tsx";
import GateScreen from "./screens/Gate.tsx";
import Page from "./screens/Page.tsx";
import { CancelPage, LegalNoticePage, WithdrawalPage, WithdrawPage } from "./screens/Legal.tsx";
import Membership from "./screens/Membership.tsx";
import Paid from "./screens/Paid.tsx";
import Plans from "./screens/Plans.tsx";
import { ReviewLinkPage } from "./screens/ReviewForm.tsx";
import Reviews from "./screens/Reviews.tsx";
import { GiftCards, Packs } from "./screens/Sales.tsx";
import SignIn from "./screens/SignIn.tsx";
import { Shell } from "./Shell.tsx";

function Screen() {
  const { route, drawn, t, go, frame, members } = useApp();
  // A framed page never draws a screen it does not declare, whatever the address says.
  if (frame !== null && !FRAMED_SCREENS.includes(route.screen)) {
    return (
      <Blank icon="external-link" title={t("nfTitle")}>
        <a className="lm-btn primary mid" {...frame.linkProps("/")}>
          {t("nfCta")}
        </a>
      </Blank>
    );
  }
  // The screen the address names, or the customer surface's gate in its place (`gate.ts`).
  switch (drawn) {
    case "gate":
      return <GateScreen />;
    case "home":
      return <Home />;
    case "book":
      return <Book key={route.query.toString()} />;
    case "booking":
      return <Booking key={route.query.toString()} />;
    case "paid":
      return <Paid />;
    case "find":
      return <SignIn find />;
    case "signIn":
      return <SignIn />;
    case "account":
      return <Account />;
    case "reviews":
      return <Reviews />;
    case "review":
      return <ReviewLinkPage />;
    case "giftCards":
      return <GiftCards key={route.query.toString()} />;
    case "packs":
      return <Packs key={route.query.toString()} />;
    case "help":
    case "policy":
    case "privacy":
    case "terms":
      return <Docs page={drawn} />;
    case "legalNotice":
      return <LegalNoticePage />;
    case "withdrawal":
      return <WithdrawalPage />;
    case "withdraw":
      return <WithdrawPage />;
    case "cancel":
      return <CancelPage />;
    case "expired":
      return (
        <Blank icon="link-2-off" title={t("exTitle")} sub={t("exSub")}>
          <button type="button" className="lm-btn primary mid" onClick={() => go("/find")}>
            {t("fFind")}
          </button>
        </Blank>
      );
    case "plans":
      // Memberships off: there is no plans page.
      return members.state === "off" ? <NotFound /> : <Plans key={`${route.query.get("join") ?? ""}:${route.query.get("trial") ?? ""}`} />;
    case "membership":
      return <Membership />;
    case "page":
      return <Page key={route.address} />;
    case "notFound":
      return <NotFound />;
  }
}

/** "That page isn't here": an address the router doesn't know, a page that isn't live (`bare`: inside a main already drawn). */
export function NotFound({ bare = false }: { bare?: boolean }) {
  const { t, go } = useApp();
  return (
    <Blank icon="coffee" title={t("nfTitle")} sub={t("nfSub")} bare={bare}>
      <button type="button" className="lm-btn primary mid" onClick={() => go("/")}>
        {t("nfCta")}
      </button>
    </Blank>
  );
}

/** What the loader says to a button or floating frame: the site's own label, and the sheet opening or closing. */
export const frameEvents = {
  label: null as string | null,
  open: false,
  listeners: new Set<() => void>(),
  set(change: { label?: string | null; open?: boolean }) {
    if (change.label !== undefined) this.label = change.label;
    if (change.open !== undefined) this.open = change.open;
    for (const listen of this.listeners) listen();
  },
};

function useFrameSheet() {
  return useSyncExternalStore(
    (listen) => {
      frameEvents.listeners.add(listen);
      return () => frameEvents.listeners.delete(listen);
    },
    () => frameEvents.open,
  );
}

/**
 * A floating frame is its launcher until pressed; a button frame is nothing until the site's own button opens it. Both are
 * drawn here, inside the frame, so the site's styles cannot reach them (cQ6). Open, the sheet is the page with a way to close.
 */
function FramedSheet({ frame, children }: { frame: FrameLink; children: ReactNode }) {
  const { t } = useApp();
  const open = useFrameSheet();
  const launcher = useRef<HTMLButtonElement | null>(null);
  const label = useSyncExternalStore(
    (listen) => {
      frameEvents.listeners.add(listen);
      return () => frameEvents.listeners.delete(listen);
    },
    () => frameEvents.label,
  );

  useEffect(() => {
    if (frame.mode !== "floating" || open || launcher.current === null) return;
    const box = launcher.current.getBoundingClientRect();
    frame.size(Math.ceil(box.width) + 8, Math.ceil(box.height) + 8);
  }, [frame, open, label]);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-lm-closed", !open);
    return () => document.documentElement.removeAttribute("data-lm-closed");
  }, [open]);

  if (!open) {
    if (frame.mode !== "floating") return null;
    return (
      <button
        ref={launcher}
        type="button"
        className="lm-launcher"
        onClick={() => {
          frame.openSheet();
          frameEvents.set({ open: true });
        }}
      >
        <Icon name="calendar-plus" size={17} />
        {label ?? t("bookNow")}
      </button>
    );
  }
  return (
    <>
      <button
        type="button"
        className="lm-icon-btn lm-sheet-close"
        aria-label={t("close")}
        onClick={() => {
          frame.closeSheet();
          frameEvents.set({ open: false });
        }}
      >
        <Icon name="x" size={18} />
      </button>
      {children}
    </>
  );
}

export function Root({ door, rows, base, frame, clockNow, gate = null }: { door: CustomerDoor; rows: StudioRows; base: string; frame: FrameLink | null; clockNow?: () => number; gate?: Gate | null }) {
  const { setLocale } = useI18n();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const asked = readFrame()?.lang ?? null;
    if (asked !== null) {
      const tag = [asked, `${asked.split("-")[0]!}`].find((a) => isLocaleTag(a));
      if (tag !== undefined && isLocaleTag(tag)) setLocale(tag);
    }
    setReady(true);
  }, [setLocale]);
  if (!ready) return null;
  return (
    <Catch words={useAgainWords}>
      <AppProvider door={door} rows={rows} base={base} frame={frame} gate={gate} {...(clockNow === undefined ? {} : { clockNow })}>
        {frame === null || frame.mode === "inline" ? (
          <Shell>
            <Screen />
          </Shell>
        ) : (
          <FramedSheet frame={frame}>
            <Shell>
              <Screen />
            </Shell>
          </FramedSheet>
        )}
      </AppProvider>
    </Catch>
  );
}

/** The words with no app around them: the closed page, and the page that could not be drawn. */
function useWordsAlone(): (word: Word) => string {
  const { locale, changed } = useI18n();
  const [words, setWords] = useState<Words>(EN);
  useEffect(() => {
    let on = true;
    void loadWords(locale).then(
      (w) => on && setWords(w),
      () => undefined,
    );
    return () => {
      on = false;
    };
  }, [locale]);
  return (word) => say(words, locale, word, {}, changed.screens);
}

/** "Load again", in the visitor's language (`Catch.tsx`). */
function useAgainWords(): AgainWords {
  const t = useWordsAlone();
  return { title: t("catch.title"), body: t("catch.body"), again: t("catch.again") };
}

/**
 * A surface Adminium closed with nothing to read by (`503 SURFACE_CLOSED` for its config: its key taken back, its
 * host's surface gone): "these booking pages are closed", in the visitor's language, and nothing else. No studio is
 * read, so no header, footer or legal band: there is nothing to link them to.
 */
export function ClosedAlone() {
  const t = useWordsAlone();
  return (
    <div className="lm-root">
      <div className="lm-shell">
        <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 520, textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, paddingBlock: "clamp(48px,8cqi,96px)" }}>
          <div className="lm-badge mute" style={{ width: 72, height: 72, borderRadius: "calc(var(--radius-card) + 4px)" }}>
            <Icon name="lock" size={32} />
          </div>
          <h1 style={{ fontSize: "clamp(calc(var(--text-2xl) + 2px), 4cqi, calc(var(--text-3xl) + 4px))", fontWeight: "var(--weight-heavy)", letterSpacing: "-.03em", textWrap: "balance" }}>{t("gateClosedTitle")}</h1>
          <p style={{ fontSize: "calc(var(--text-md) + 0.5px)", color: "var(--fg-muted)", lineHeight: 1.55 }}>{t("gateClosedAloneSub")}</p>
        </main>
      </div>
    </div>
  );
}
