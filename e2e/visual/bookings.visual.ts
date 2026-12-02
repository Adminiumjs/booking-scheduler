/**
 * BOOKINGS' CUSTOMER SIDE, DRAWN IN A REAL BROWSER: A SCREENSHOT AND AXE PER STATE.
 *
 * Why this exists. Bookings had no render test of its customer pages at all:
 * no jsdom axe, no screenshot. The skin seam that follows moves the customer
 * CSS onto the shared tokens and cuts the header, footer and home sections into
 * slots; this run is how that change proves it moved nothing. Every state below
 * is screenshotted against a Linux baseline and swept by axe with
 * `color-contrast` and `target-size` ON. A change meant to show updates the
 * baselines in the same commit and says so in `DECLARED-DIFFS.md`.
 *
 * What it drives. The demo build (`npm run build:demo`), served as the website
 * frames it (`serve.mjs`), with no Adminium anywhere: Lumen Studio lives in the
 * page (`src/demo/`) and mounts the same `Root` a real customer surface does.
 * The demo's start always opens on `/` (`src/demo/boot.tsx`), so a state is
 * reached by the demo card's own messages (`adminium:demo:go` / `do` / `set`,
 * `src/demo-types.ts`, which a top-level page may post to itself), by an
 * address pushed the way the app's own links push it (`nav`), or by pressing
 * what a guest presses.
 *
 * Determinism. The demo keeps its own clock (Tue 15 Sep 2026, 10:40 in San
 * Francisco, `src/demo/sample.ts`); the browser's `Date` is pinned to the same
 * moment and zone. Fonts are waited for, motion is reduced, animations and the
 * caret are off in every screenshot, and the server answers nothing but the
 * built files. Each test is a fresh browser context, so a fresh Lumen.
 *
 * ─── THE STATE TABLE ───────────────────────────────────────────────────────
 *
 * Every state at 1280 light in en-US (`BASE`), and about twenty of them again
 * in a chosen mix of dark, Arabic (ar-EG, right to left) and 390 (`more`),
 * the busiest screens first: the home page, the four booking steps, the
 * checkout with its tick, the visit, the gift card and the packs, the legal
 * pages, both steps of "Cancel a contract", and the embedded frame. One Arabic
 * shot is the phone menu open; one German shot is the contract button at 390
 * (the locked "Zahlungspflichtig buchen"). The phone menu exists at 390 only.
 *
 * Every screen is shot as the viewport shows it from the top, but for the home
 * page at 1280, shot whole; a state about a part lower down (`at`) is
 * scrolled until that part is in the middle of the viewport first. Overlays
 * are shot where they are.
 *
 * NOT REACHABLE IN THE DEMO: a service paid in full online (the sample has
 * deposit and pay-at-the-studio services only), a leisure service (the
 * "no right of withdrawal" line), and a waiting-list offer seen by the guest.
 *
 * ─── THE AXE ALLOW-LIST ────────────────────────────────────────────────────
 *
 * Bookings as it is in 0.2.2 is the baseline. Each violation it already has is
 * listed in `ALLOWED` with its rule, the element and why, so the run is green
 * today and red the moment anything adds a new one. Nothing is fixed here; an
 * entry is deleted when the app is fixed.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// ── the looks ───────────────────────────────────────────────────────────────

type Theme = "light" | "dark";
type Lang = "en-US" | "ar-EG" | "de-DE";
interface Look {
  theme: Theme;
  width: 390 | 1280;
  lang: Lang;
}

const HEIGHT = { 390: 844, 1280: 900 } as const;
const look = (theme: Theme, width: 390 | 1280, lang: Lang = "en-US"): Look => ({ theme, width, lang });

/** Every state, once. */
const BASE = look("light", 1280);
const DARK = look("dark", 1280);
const PHONE = look("light", 390);
const PHONE_AR = look("light", 390, "ar-EG");
const PHONE_DARK = look("dark", 390);

// ── the demo ────────────────────────────────────────────────────────────────

/** The demo's own "now" (`src/demo/sample.ts` `DEMO_START`): Tue 15 Sep 2026, 10:40 in San Francisco (UTC−7). */
const DEMO_START = Date.parse("2026-09-15T17:40:00.000Z");
/** The demo build's mount, without its last slash (`--base=/demo/booking-scheduler/app/`). */
const MOUNT = "/demo/booking-scheduler/app";

type DemoMessage =
  | { type: "adminium:demo:go"; dv: 1; screen: string }
  | { type: "adminium:demo:do"; dv: 1; shortcut: string }
  | { type: "adminium:demo:set"; dv: 1; theme?: Theme; locale?: string };

async function card(page: Page, message: DemoMessage): Promise<void> {
  await page.evaluate((m) => window.postMessage(m, window.location.origin), message);
}
const go = (page: Page, screen: string) => card(page, { type: "adminium:demo:go", dv: 1, screen });
const shortcut = (page: Page, id: string) => card(page, { type: "adminium:demo:do", dv: 1, shortcut: id });

/** An address of the app's, pushed as its own links push it (`app.tsx` `go`) and read on `popstate`. */
async function nav(page: Page, path: string): Promise<void> {
  await page.evaluate(
    ([mount, to]) => {
      window.history.pushState(null, "", `${mount}${to}`);
      window.dispatchEvent(new PopStateEvent("popstate"));
    },
    [MOUNT, path] as const,
  );
}

/** A fresh Lumen in a look: the card says the theme and the language, as the website's card does. */
async function open(page: Page, l: Look): Promise<void> {
  await page.setViewportSize({ width: l.width, height: HEIGHT[l.width] });
  await page.emulateMedia({ colorScheme: l.theme, reducedMotion: "reduce" });
  await page.clock.setFixedTime(DEMO_START);
  await page.goto("./");
  await expect(page.locator(".lm-root")).toBeVisible();
  await card(page, { type: "adminium:demo:set", dv: 1, theme: l.theme, locale: l.lang });
  await expect(page.locator("html")).toHaveAttribute("data-theme", l.theme);
  await expect(page.locator("html")).toHaveAttribute("lang", l.lang);
  await expect(page.locator("html")).toHaveAttribute("dir", l.lang === "ar-EG" ? "rtl" : "ltr");
}

/** Everything drawn and still: no toast passing, nothing loading, fonts in, then placed and two frames painted. */
async function still(page: Page, place: "top" | "here" | string): Promise<void> {
  await expect(page.locator(".lm-toast")).toHaveCount(0, { timeout: 10_000 });
  await expect(page.locator(".lm-skel")).toHaveCount(0, { timeout: 10_000 });
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 10_000 });
  await page.waitForLoadState("networkidle");
  await page.evaluate(async (place) => {
    await document.fonts.ready;
    if (place === "top") window.scrollTo(0, 0);
    else if (place !== "here") document.querySelector(place)?.scrollIntoView({ block: "center", inline: "nearest" });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, place);
}

// ── what a guest does ───────────────────────────────────────────────────────

const AVA = { name: "Ava Reyes", email: "ava.reyes@example.com" };

/** Step 3 with a day chosen: the first free time pressed, on to step 4. */
async function timeThenOn(page: Page): Promise<void> {
  await expect(page.locator('button.lm-day[aria-pressed="true"]')).toBeVisible();
  const pressed = page.locator('button.lm-slot[aria-pressed="true"]');
  if ((await pressed.count()) === 0) await page.locator("button.lm-slot").first().click();
  await expect(pressed).toHaveCount(1);
  await page.locator(".lm-foot-bar .lm-btn.primary").click();
  await expect(page.locator("#lm-name")).toBeVisible();
  // Every visit here is under 14 days ahead: the early-start tick is drawn once the page has heard the door takes it.
  await expect(page.locator("#lm-early")).toBeVisible();
}

async function details(page: Page): Promise<void> {
  await page.locator("#lm-name").fill(AVA.name);
  await page.locator("#lm-email").fill(AVA.email);
}

/** Gel Manicure, Anyone, Thursday 10 AM (the card's "gel"), at step 4 with Ava's details in: paid at the studio. */
async function checkoutStudio(page: Page): Promise<void> {
  await shortcut(page, "gel");
  await timeThenOn(page);
  await details(page);
}

/** Root Color (a deposit online), Anyone, its first free time, at step 4. */
async function checkoutDeposit(page: Page): Promise<void> {
  await nav(page, "/book?service=root&with=any");
  await timeThenOn(page);
  await details(page);
}

/** Ava signed in (the card's "visits"): her own visits page read. */
async function signedIn(page: Page): Promise<void> {
  await go(page, "visits");
  await expect(page.locator("#lm-main h1")).toBeVisible();
  await expect(page.locator(".lm-skel")).toHaveCount(0);
}

/** Ava, signed in, booking Reformer Pilates from her Movement Ten pack: the button says plain "Book". */
async function checkoutPack(page: Page): Promise<void> {
  await signedIn(page);
  await nav(page, "/book?service=reformer&with=any");
  await timeThenOn(page);
  const use = page.locator(".lm-use input").first();
  await expect(use).toBeVisible();
  await use.check();
}

async function giftFilled(page: Page): Promise<void> {
  await go(page, "gifts");
  await page.locator("#lm-g-to").fill("Mira Sharma");
  await page.locator("#lm-g-toEmail").fill("mira.sharma@example.com");
  await page.locator("#lm-g-from").fill(AVA.name);
  await page.locator("#lm-g-buyer").fill(AVA.email);
}

async function withdrawFilled(page: Page): Promise<void> {
  await nav(page, "/withdraw");
  await page.locator("#lm-wd-name").fill(AVA.name);
  await page.locator("#lm-wd-ref").fill("LMN-1001");
  await page.locator("#lm-wd-email").fill(AVA.email);
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator("#lm-wd-h")).toBeVisible();
}

const click = (selector: string) => async (page: Page) => {
  await page.locator(selector).first().click();
};

// ── the states ──────────────────────────────────────────────────────────────

interface State {
  id: string;
  /** What a guest (or the card) does after the page opens on `/`. */
  drive: (page: Page) => Promise<void>;
  /** The selector that proves the state was reached. */
  proof: string;
  /** The looks beyond `BASE`. */
  more?: Look[];
  /** Instead of `[BASE, ...more]`: a state that exists only at some widths. */
  looks?: Look[];
  /** A part lower down, scrolled into the middle of the viewport. */
  at?: string;
  /** An overlay, shot where it is. */
  overlay?: boolean;
  /**
   * Why axe cannot look at this state's colours and targets at all: `MUST_RUN` is not asked of it. Only for a state
   * whose content axe skips as it should (an inert subtree); deleted when the app is fixed.
   */
  blind?: string;
}

const STATES: State[] = [
  // The home page (`/`) and the phone menu.
  { id: "home", drive: (p) => go(p, "page"), proof: "#lm-services", more: [DARK, PHONE, PHONE_AR, PHONE_DARK] },
  { id: "legal-band", drive: (p) => go(p, "page"), proof: "[data-legal-band]", at: "[data-legal-band]", more: [PHONE, PHONE_AR, PHONE_DARK] },
  {
    id: "menu",
    drive: click('button.lm-narrow[aria-expanded="false"]'),
    proof: ".lm-menu",
    looks: [PHONE, PHONE_AR, PHONE_DARK],
    overlay: true,
    // A BUG, kept as it is (A0 fixes nothing): the menu is drawn inside `.lm-shell`, which `useTrap` marks `inert`, so
    // the whole menu is inert. Nothing in it can be pressed or focused, and axe (rightly) skips it.
    blind: "the phone menu sits inside the inert .lm-shell",
  },

  // Book (`/book`): the four steps, the waiting list, a time taken meanwhile.
  { id: "book-service", drive: (p) => nav(p, "/book"), proof: ".lm-pick-grid .lm-pick", more: [PHONE, PHONE_AR] },
  { id: "book-who", drive: (p) => nav(p, "/book?service=gel"), proof: ".lm-pick .lm-avatar" },
  { id: "book-time", drive: (p) => shortcut(p, "gel"), proof: 'button.lm-slot[aria-pressed="true"]', more: [DARK, PHONE, PHONE_AR] },
  { id: "book-full-day", drive: (p) => go(p, "wait"), proof: ".lm-empty" },
  {
    id: "book-waitlist-form",
    drive: async (p) => {
      await go(p, "wait");
      await p.locator(".lm-card .lm-btn.primary").first().click();
    },
    proof: "#lm-wl-name",
  },
  {
    id: "book-taken",
    // The card's "taken" presses the button without the early-start tick (a gap in `src/demo/shortcuts.ts` since
    // 0.2.2): when the page has heard by then that the tick is asked, it asks for it instead of saving. Then it is
    // ticked here and pressed again, as a guest would, to reach the refusal.
    drive: async (p) => {
      await shortcut(p, "taken");
      const refused = p.locator('div[role="alert"].lm-note.warn');
      await expect(refused.or(p.locator("#lm-early-err")).first()).toBeVisible({ timeout: 15_000 });
      if ((await refused.count()) === 0) {
        await p.locator("#lm-early").check();
        await p.locator('[data-contract="bookPay"]').click();
      }
    },
    proof: 'div[role="alert"].lm-note.warn',
  },
  // Step 4: paid at the studio, a visit 2 days ahead, so the early-start tick is asked (required).
  {
    id: "book-pay-studio",
    drive: checkoutStudio,
    proof: '[data-contract="bookPay"]',
    at: '[data-contract="bookPay"]',
    more: [DARK, PHONE, PHONE_AR, look("light", 390, "de-DE")],
  },
  {
    id: "book-tick-error",
    drive: async (p) => {
      await checkoutStudio(p);
      await p.locator('[data-contract="bookPay"]').click();
    },
    proof: "#lm-early-err",
    at: "#lm-early",
    more: [PHONE_AR],
  },
  { id: "book-pay-deposit", drive: checkoutDeposit, proof: '[data-contract="bookPay"]', at: '[data-contract="bookPay"]', more: [DARK, PHONE] },
  { id: "book-pack-visit", drive: checkoutPack, proof: '[data-contract="book"]', at: '[data-contract="book"]', more: [PHONE] },

  // A visit (`/b`): just booked, Ava's next (inside and outside the free window), her last.
  { id: "booked", drive: (p) => go(p, "booked"), proof: "#lm-main h1" },
  { id: "visit", drive: (p) => go(p, "yours"), proof: "#lm-main h1", more: [DARK, PHONE, PHONE_AR] },
  { id: "visit-late", drive: (p) => shortcut(p, "inside"), proof: "#lm-main h1" },
  { id: "visit-past", drive: (p) => shortcut(p, "after"), proof: "#lm-main h1" },

  // Back from the pay page (`/paid`).
  { id: "pay-checking", drive: (p) => go(p, "paying"), proof: ".lm-pay-card" },
  { id: "pay-confirming", drive: (p) => shortcut(p, "bank"), proof: ".lm-pay-card .lm-badge.warn" },
  { id: "pay-failed", drive: (p) => shortcut(p, "didnt"), proof: '.lm-pay-card [data-contract="bookPay"]' },
  { id: "pay-let-go", drive: (p) => shortcut(p, "letgo"), proof: ".lm-pay-card .lm-badge.mute" },

  // Finding a visit, signing in, the visits page.
  { id: "find", drive: (p) => shortcut(p, "fill"), proof: "#lm-fd-code" },
  { id: "find-code", drive: (p) => shortcut(p, "fillcode"), proof: "#lm-si-otp" },
  { id: "sign-in", drive: (p) => nav(p, "/sign-in"), proof: "#lm-si-email" },
  { id: "account", drive: signedIn, proof: "#lm-main h1" },

  // Reviews.
  { id: "reviews", drive: (p) => go(p, "reviews"), proof: "#lm-main h1" },
  { id: "review", drive: (p) => go(p, "how"), proof: '[data-star="5"]' },
  { id: "review-sent-5", drive: (p) => shortcut(p, "rate5"), proof: '.lm-pay-card[role="status"]' },

  // Gift cards (`/gift-cards`) and packs (`/packs`), each bought through the demo's pay step.
  { id: "gift", drive: giftFilled, proof: '[data-contract="buyPay"]', at: '[data-contract="buyPay"]', more: [DARK, PHONE, PHONE_AR] },
  {
    id: "gift-refused",
    drive: async (p) => {
      await go(p, "gifts");
      await p.locator('[data-contract="buyPay"]').click();
    },
    proof: '#lm-g-to[aria-invalid="true"]',
  },
  {
    id: "gift-done",
    drive: async (p) => {
      await giftFilled(p);
      await p.locator('[data-contract="buyPay"]').click();
    },
    proof: "[data-sale-reference]",
  },
  { id: "packs", drive: (p) => go(p, "packs"), proof: "#lm-main .lm-card" },
  {
    id: "packs-buy",
    drive: async (p) => {
      await signedIn(p);
      await nav(p, "/packs");
    },
    proof: '[data-contract="buyPay"]',
    more: [DARK, PHONE],
  },
  {
    id: "pack-done",
    drive: async (p) => {
      await signedIn(p);
      await nav(p, "/packs");
      await p.locator('[data-contract="buyPay"]').first().click();
    },
    proof: "[data-sale-reference]",
    more: [PHONE_AR],
  },

  // The help pages and the legal pages; none of them is ever framed.
  { id: "help", drive: (p) => go(p, "help"), proof: "#lm-main h1" },
  { id: "policy", drive: (p) => nav(p, "/policy"), proof: "#lm-main h1" },
  { id: "privacy", drive: (p) => nav(p, "/privacy"), proof: "#lm-main h1" },
  { id: "terms", drive: (p) => nav(p, "/terms"), proof: "#lm-main h1", more: [DARK, PHONE_AR] },
  { id: "legal-notice", drive: (p) => nav(p, "/legal-notice"), proof: "#lm-main h1", more: [PHONE] },
  { id: "withdrawal", drive: (p) => nav(p, "/withdrawal"), proof: "[data-model-form]", more: [DARK, PHONE_AR] },
  { id: "withdrawal-form", drive: (p) => nav(p, "/withdrawal"), proof: "[data-model-form]", at: "[data-model-form]" },

  // "Cancel a contract" (`/withdraw`): step 1, a refusal on its fields, step 2, the receipt.
  { id: "withdraw", drive: (p) => nav(p, "/withdraw"), proof: "#lm-wd-name", more: [DARK, PHONE, PHONE_AR] },
  {
    id: "withdraw-refused",
    drive: async (p) => {
      await nav(p, "/withdraw");
      await p.locator('form button[type="submit"]').click();
    },
    proof: '#lm-wd-name[aria-invalid="true"]',
    more: [PHONE_AR],
  },
  { id: "withdraw-check", drive: withdrawFilled, proof: ".lm-legal-card .lm-btn.primary", more: [DARK, PHONE] },
  {
    id: "withdraw-done",
    drive: async (p) => {
      await withdrawFilled(p);
      await p.locator(".lm-legal-card .lm-btn.primary").click();
    },
    proof: ".lm-legal-done",
    more: [PHONE],
  },

  // What no page is.
  { id: "not-found", drive: (p) => go(p, "404"), proof: "#lm-main" },
  { id: "expired", drive: (p) => nav(p, "/expired"), proof: "#lm-main" },

  // The booking page embedded in the studio's own website (`src/demo/website.tsx`), in each of its three modes.
  { id: "frame-inline", drive: (p) => shortcut(p, "inline"), proof: ".lw-frame .lm-root", more: [DARK, PHONE] },
  { id: "frame-inline-foot", drive: (p) => shortcut(p, "inline"), proof: ".lw-frame [data-legal-band]", at: ".lw-frame [data-legal-band]", more: [PHONE_AR] },
  { id: "frame-button", drive: (p) => shortcut(p, "button"), proof: ".lw-head .lw-btn" },
  {
    id: "frame-button-open",
    drive: async (p) => {
      await shortcut(p, "button");
      await p.locator(".lw-head .lw-btn").click();
    },
    proof: ".lw-sheet .lm-root",
    overlay: true,
    more: [PHONE],
  },
  { id: "frame-floating", drive: (p) => shortcut(p, "floating"), proof: ".lw-launcher" },
  {
    id: "frame-floating-open",
    drive: async (p) => {
      await shortcut(p, "floating");
      await p.locator(".lw-launcher").click();
    },
    proof: ".lw-sheet .lm-root",
    overlay: true,
  },
];

// ── axe ─────────────────────────────────────────────────────────────────────

/** The usual tags, with the two rules jsdom cannot run switched ON. */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

interface Allowed {
  rule: string;
  /** The node's axe target, joined with a space; a pattern matches any part of it. */
  target: RegExp;
  /** Only in these states; every state when absent. */
  states?: string[];
  /** Only in this theme; both when absent. */
  theme?: Theme;
  why: string;
}

/**
 * TODAY'S VIOLATIONS, EACH ONE NAMED. Bookings 0.2.2 as it is; A0 fixes nothing.
 * Delete an entry when the app is fixed; never widen one to let a new element through.
 */
const ALLOWED: Allowed[] = [
  // The accent as text, or white on the accent (comp map O1, ruled): #007167 on #cfe4e2 4.45:1, #49bbae on #27504f
  // 3.83:1 dark; the pressed day #cce3e1 on #007167 4.39:1. Fixed in A1 (comp map O1).
  { rule: "color-contrast", target: /\.lm-today/, states: ["home", "legal-band"], why: "the 'Today' chip on the hours card: accent on accent-soft, 4.45:1 light, 3.83:1 dark. Fixed in A1 (comp map O1)" },
  {
    rule: "color-contrast",
    target: /^button\[aria-label=.+\] > \.lm-day-(dow|sub)$/,
    states: ["book-time", "book-full-day", "book-waitlist-form", "book-taken"],
    theme: "light",
    why: "the day strip: the pressed day's small words at 80% on the accent (4.39:1), and a full day's in --fg-subtle on white (#7b7b84, 4.19:1). Fixed in A1 (comp map O1)",
  },
  // The team's own tints mixed into an avatar: a person's tint 72% over --fg on 18% over --surface.
  { rule: "color-contrast", target: /\.lm-avatar\[aria-hidden="true"\]$/, states: ["home", "legal-band", "book-who"], theme: "light", why: "a team member's initials in their own tint (e.g. #866178 on #f1e8ed, 4.38:1); hidden from a screen reader, the name is beside it" },
  // Links set in running text in the accent with no underline: 1.48:1 against the text around them (light), 1.17:1 dark.
  { rule: "link-in-text-block", target: /^#lm-main > p > a$/, states: ["book-pay-studio", "book-tick-error", "book-pay-deposit", "book-pack-visit", "book-taken"], why: "'Have an account? Sign in' under step 4: an accent link without an underline. Fixed in A1 (comp map O1)" },
  { rule: "link-in-text-block", target: /^(p:nth-child\(4\) > a|\.lm-muted > a)$/, states: ["find", "find-code"], why: "the sign-in link under Find your booking: an accent link without an underline. Fixed in A1 (comp map O1)" },
  // The step list below 720px shows only the current step's label: a done step is a check mark with no name.
  { rule: "button-name", target: /^\.done(:nth-child\(\d\))? > button$/, states: ["book-who", "book-time", "book-full-day", "book-waitlist-form", "book-taken", "book-pay-studio", "book-tick-error", "book-pay-deposit", "book-pack-visit"], why: "at 390 a done step of the four is a numbered/checked button whose label is hidden (`.lm-step-label` display:none)" },
  // The framed page: its foot (the frame's links, the legal links, the studio's name) sits in no landmark, and its
  // small links are 15–17px high at 390.
  { rule: "region", target: /^\.lm-frame-(links:nth-child\(2\)|legal|line)$/, states: ["frame-inline", "frame-inline-foot"], why: "the frame's foot is outside any landmark (FrameFoot in Shell.tsx)" },
  { rule: "target-size", target: /^(\.lm-frame-links:nth-child\(2\) > a:nth-child\(\d\)|\.lm-frame-legal > a:nth-child\(\d\)|a:nth-child\(4\)|a\[data-band-cancel=""\])$/, states: ["frame-inline", "frame-inline-foot"], why: "the frame's foot links are text links 15–17px high, closer than 24px to each other at 390" },
  // The demo's stand-in for the studio's own website (src/demo/website.tsx, demo build only): not the app's page.
  { rule: "region", target: /^section$/, states: ["frame-inline", "frame-inline-foot", "frame-button", "frame-button-open", "frame-floating", "frame-floating-open"], why: "the stand-in website's hero is outside a landmark (demo only)" },
  { rule: "landmark-one-main", target: /^html$/, states: ["frame-button", "frame-floating"], why: "the stand-in website with its sheet closed has no main (demo only)" },
];

/** The two rules this run exists for: each must have looked at something, or the run proves nothing about it. */
const MUST_RUN = ["color-contrast", "target-size"];

function allowed(rule: string, target: string, state: string, theme: Theme): boolean {
  return ALLOWED.some((a) => a.rule === rule && a.target.test(target) && (a.states === undefined || a.states.includes(state)) && (a.theme === undefined || a.theme === theme));
}

// ── the run ─────────────────────────────────────────────────────────────────

for (const state of STATES) {
  test.describe(state.id, () => {
    for (const l of state.looks ?? [BASE, ...(state.more ?? [])]) {
      const name = `${state.id}--${l.theme}-${String(l.width)}-${l.lang}`;
      test(name, async ({ page }, info) => {
        const outside: string[] = [];
        page.on("request", (r) => {
          const url = new URL(r.url());
          if (url.protocol !== "data:" && url.protocol !== "blob:" && url.host !== new URL(info.project.use.baseURL!).host) outside.push(r.url());
        });

        await open(page, l);
        await state.drive(page);
        await expect(page.locator(state.proof).first(), `never reached ${state.proof}`).toBeVisible({ timeout: 15_000 });
        await still(page, state.overlay === true ? "here" : (state.at ?? "top"));

        const whole = state.id === "home" && l.width === 1280;
        await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: whole });

        const result = await new AxeBuilder({ page })
          .withTags(TAGS)
          .options({ rules: { "color-contrast": { enabled: true }, "target-size": { enabled: true } } })
          .analyze();
        const nodes = (rules: typeof result.violations) => rules.flatMap((v) => v.nodes.map((n) => ({ rule: v.id, impact: v.impact ?? "?", target: n.target.join(" "), summary: n.failureSummary ?? "" })));
        const found = nodes(result.violations);
        // What axe could not decide (text over a picture, a gradient) is kept for a reader, not failed on.
        await info.attach("axe.json", { body: JSON.stringify({ violations: found, incomplete: nodes(result.incomplete) }, null, 2), contentType: "application/json" });
        expect(result.passes.length, "axe examined nothing").toBeGreaterThan(0);
        const looked = new Set([...result.passes, ...result.violations, ...result.incomplete].map((r) => r.id));
        if (state.blind === undefined) for (const rule of MUST_RUN) expect(looked.has(rule), `${rule} never ran`).toBe(true);
        expect(
          found.filter((f) => !allowed(f.rule, f.target, state.id, l.theme)).map((f) => `${f.rule} (${f.impact}): ${f.target}`),
          `${name}: axe found violations not in ALLOWED`,
        ).toEqual([]);

        expect(outside, "the page reached outside the static server").toEqual([]);
      });
    }
  });
}
