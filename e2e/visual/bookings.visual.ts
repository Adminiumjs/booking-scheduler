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
 * Bookings as it is in 0.2.2 was the baseline. Each violation it still has is
 * listed in `ALLOWED` with its rule, the element and why, so the run is green
 * today and red the moment anything adds a new one; an entry is deleted when the
 * app is fixed. The skin seam deleted the default look's contrast failures (the
 * "Today" chip, the day strip, the team's initials, links in running text: comp
 * map O1, `DECLARED-DIFFS.md` §3).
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

/** The built-in skins beside Studio (`src/customer/skins/`). */
const SKINS = ["soft", "editorial", "arch"] as const;
type Skin = (typeof SKINS)[number];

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

/**
 * A fresh Lumen in a look: the card says the theme and the language, as the website's card does. A built-in skin is
 * asked for by the demo's address (`?skin=`, `src/customer/skins/index.ts`); none is Studio. `query` asks the demo for
 * more as it opens: `pages=on` serves its Landing page (`src/demo/pages.ts`), `gate=<gate>` draws the guest pages behind
 * a customer surface's gate (`src/demo/surface.ts`).
 */
async function open(page: Page, l: Look, skin?: Skin, query?: string): Promise<void> {
  await page.setViewportSize({ width: l.width, height: HEIGHT[l.width] });
  await page.emulateMedia({ colorScheme: l.theme, reducedMotion: "reduce" });
  await page.clock.setFixedTime(DEMO_START);
  const asked = [...(skin === undefined ? [] : [`skin=${skin}`]), ...(query === undefined ? [] : [query])];
  await page.goto(asked.length === 0 ? "./" : `./?${asked.join("&")}`);
  await expect(page.locator(".lm-root")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-skin", skin ?? "studio");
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
  // The card presses Thursday's 10 AM itself: wait for it, so the run never presses another time first.
  await expect(page.locator('button.lm-slot[aria-pressed="true"]')).toHaveCount(1, { timeout: 10_000 });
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

/** Ava's points card on her visits page: a reward swapped for, waiting to be used. */
const swapReward = async (page: Page): Promise<void> => {
  await signedIn(page);
  await page.locator(".lm-pts-row .lm-btn.primary").first().click();
  await expect(page.locator('[role="dialog"]')).toBeVisible();
};

/** Ava, signed in, at the last step for a facial, her reward off it. */
async function checkoutReward(page: Page): Promise<void> {
  await swapReward(page);
  await page.locator('[role="dialog"] .lm-btn.primary').click();
  await expect(page.locator(".lm-pts.is-held .lm-btn.primary.mid")).toBeVisible();
  await nav(page, "/book?service=facial&with=any");
  await timeThenOn(page);
  await page.locator(".lm-pts-offer .lm-btn").click();
  await expect(page.locator(".lm-summary .lm-pts-inline")).toBeVisible();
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

// ── what the owner does in Settings › Skin (`src/desk/screens/Skin.tsx`) ────

/** The desk's Settings › Skin, as the owner opens it: the card's "settings", then the tab (second, in any language). */
async function skinPane(page: Page): Promise<void> {
  await go(page, "settings");
  await page.locator('[role="tab"]').nth(1).click();
  await expect(page.locator(".lm-skin-bar")).toBeVisible();
}

/** "Make it live", and the pane says everything is live. */
async function makeLive(page: Page): Promise<void> {
  await page.locator(".lm-skin-bar .lm-btn--primary").click();
  await expect(page.locator('.lm-skin-bar[data-tone="pos"]')).toBeVisible();
}

/** The studio's announcement, linked to its gift cards, made live; then the guest's home page. */
async function announced(page: Page): Promise<void> {
  await skinPane(page);
  await page.locator("#lm-skin-ann-text").fill("Gift cards for any service, sent by e-mail the same day.");
  await page.locator("#lm-skin-ann-link").selectOption("gift-cards");
  await page.locator("#lm-skin-ann-label").fill("Gift cards");
  await makeLive(page);
  await go(page, "page");
}

/** The owner's own theme over the skin, typed as the owner types it, made live; then the guest's home page. */
async function ownerTheme(page: Page): Promise<void> {
  await skinPane(page);
  // Colours: a raspberry accent, a cream page (a dark brown one at night), and one too light to read under the text.
  await page.locator("#lm-skin-c-accent-light").fill("#b4235a");
  await page.locator("#lm-skin-c-bg-light").fill("#fbf3e8");
  await page.locator("#lm-skin-c-surface-light").fill("#fffaf3");
  await page.locator("#lm-skin-c-bg-dark").fill("#1a1410");
  await page.locator("#lm-skin-c-accent2-light").fill("#ffe14d");
  // Serif headings, round corners.
  await page.locator("#lm-skin-face-heading").selectOption("serif");
  await page.locator(".lm-skin-corner input").nth(3).check();
  // "Visit us" first, the team hidden.
  for (let i = 0; i < 3; i += 1) await page.locator("#lm-skin-sec-visit-up").click();
  await page.locator('[aria-labelledby="lm-skin-sec-team-name"]').click();
  // The footer's own line and a link elsewhere.
  await page.locator(".lm-skin-add").first().click();
  await page.locator('.lm-skin-rowfield input[dir="auto"]').first().fill("Ring the bell at the blue door");
  await page.locator(".lm-skin-add").nth(1).click();
  await page.locator('.lm-skin-rowfield input[placeholder="https://"]').first().fill("https://instagram.com/lumenstudio");
  await makeLive(page);
  await go(page, "page");
}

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
  /** What the demo is asked for as it opens (`open`): `pages=on`, `gate=closed`… */
  query?: string;
}

const STATES: State[] = [
  // The home page (`/`) and the phone menu.
  { id: "home", drive: (p) => go(p, "page"), proof: "#lm-services", more: [DARK, PHONE, PHONE_AR, PHONE_DARK] },
  { id: "legal-band", drive: (p) => go(p, "page"), proof: "[data-legal-band]", at: "[data-legal-band]", more: [PHONE, PHONE_AR, PHONE_DARK] },
  {
    id: "menu",
    drive: async (p) => {
      await p.locator('button.lm-narrow[aria-expanded="false"]').click();
      // Open means usable: the focus is in it (its close button), and the page behind is out of reach.
      await expect(p.locator('.lm-menu button[aria-label]').first()).toBeFocused();
      await expect(p.locator(".lm-shell")).toHaveAttribute("inert", "");
      await expect(p.locator(".lm-menu").locator("xpath=ancestor::*[@inert]")).toHaveCount(0);
    },
    proof: ".lm-menu",
    looks: [PHONE, PHONE_AR, PHONE_DARK],
    overlay: true,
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
  // The card's "taken" ticks the early-start box and presses the button after another guest took the time.
  {
    id: "book-taken",
    drive: async (p) => {
      await shortcut(p, "taken");
      await expect(p.locator('div[role="alert"].lm-note.warn')).toBeVisible({ timeout: 15_000 });
      // The refusal is the only answer (the page is back on the day): the tick was ticked, so it was never asked for.
      await expect(p.locator("#lm-early-err")).toHaveCount(0);
    },
    proof: 'div[role="alert"].lm-note.warn',
  },
  // Step 4: paid at the studio, a visit 2 days ahead, so the early-start tick is asked (required).
  {
    id: "book-pay-studio",
    drive: checkoutStudio,
    proof: '.kit-contract.lm-contract-bookPay',
    at: '.kit-contract.lm-contract-bookPay',
    more: [DARK, PHONE, PHONE_AR, look("light", 390, "de-DE")],
  },
  {
    id: "book-tick-error",
    drive: async (p) => {
      await checkoutStudio(p);
      await p.locator('.kit-contract.lm-contract-bookPay').click();
    },
    proof: "#lm-early-err",
    at: "#lm-early",
    more: [PHONE_AR],
  },
  { id: "book-pay-deposit", drive: checkoutDeposit, proof: '.kit-contract.lm-contract-bookPay', at: '.kit-contract.lm-contract-bookPay', more: [DARK, PHONE] },
  { id: "book-pack-visit", drive: checkoutPack, proof: '.lm-contract-book', at: '.lm-contract-book', more: [PHONE] },

  { id: "book-reward", drive: checkoutReward, proof: ".lm-contract", at: ".lm-contract", more: [DARK, PHONE, PHONE_AR] },

  // A visit (`/b`): just booked, Ava's next (inside and outside the free window), her last.
  { id: "booked", drive: (p) => go(p, "booked"), proof: "#lm-main h1" },
  { id: "visit", drive: (p) => go(p, "yours"), proof: "#lm-main h1", more: [DARK, PHONE, PHONE_AR] },
  { id: "visit-late", drive: (p) => shortcut(p, "inside"), proof: "#lm-main h1" },
  { id: "visit-past", drive: (p) => shortcut(p, "after"), proof: "#lm-main h1" },

  // Back from the pay page (`/paid`).
  { id: "pay-checking", drive: (p) => go(p, "paying"), proof: ".lm-pay-card" },
  { id: "pay-confirming", drive: (p) => shortcut(p, "bank"), proof: ".lm-pay-card .lm-badge.warn" },
  { id: "pay-failed", drive: (p) => shortcut(p, "didnt"), proof: '.lm-pay-card .kit-contract.lm-contract-bookPay' },
  { id: "pay-let-go", drive: (p) => shortcut(p, "letgo"), proof: ".lm-pay-card .lm-badge.mute" },

  // Finding a visit, signing in, the visits page.
  { id: "find", drive: (p) => shortcut(p, "fill"), proof: "#lm-fd-code" },
  { id: "find-code", drive: (p) => shortcut(p, "fillcode"), proof: "#lm-si-otp" },
  { id: "sign-in", drive: (p) => nav(p, "/sign-in"), proof: "#lm-si-email" },
  { id: "account", drive: signedIn, proof: "#lm-main h1" },
  { id: "account-points", drive: signedIn, proof: ".lm-pts", at: ".lm-pts", more: [DARK, PHONE, PHONE_AR, PHONE_DARK] },
  { id: "points-swap", drive: swapReward, proof: '[role="dialog"]', overlay: true, more: [PHONE_AR] },

  // Reviews.
  { id: "reviews", drive: (p) => go(p, "reviews"), proof: "#lm-main h1" },
  { id: "review", drive: (p) => go(p, "how"), proof: '[data-star="5"]' },
  { id: "review-sent-5", drive: (p) => shortcut(p, "rate5"), proof: '.lm-pay-card[role="status"]' },

  // Gift cards (`/gift-cards`) and packs (`/packs`), each bought through the demo's pay step.
  { id: "gift", drive: giftFilled, proof: '.kit-contract.lm-contract-buyPay', at: '.kit-contract.lm-contract-buyPay', more: [DARK, PHONE, PHONE_AR] },
  {
    id: "gift-refused",
    drive: async (p) => {
      await go(p, "gifts");
      await p.locator('.kit-contract.lm-contract-buyPay').click();
    },
    proof: '#lm-g-to[aria-invalid="true"]',
  },
  {
    id: "gift-done",
    drive: async (p) => {
      await giftFilled(p);
      await p.locator('.kit-contract.lm-contract-buyPay').click();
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
    proof: '.kit-contract.lm-contract-buyPay',
    more: [DARK, PHONE],
  },
  {
    id: "pack-done",
    drive: async (p) => {
      await signedIn(p);
      await nav(p, "/packs");
      await p.locator('.kit-contract.lm-contract-buyPay').first().click();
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

  // The owner's theme over the skin (Settings › Skin, made live): the announcement, and colours, faces, corners,
  // the home page's sections and the footer's own lines; and the pane's Preview, the guest pages under it.
  { id: "announcement", drive: announced, proof: '[data-slot="announcement"] a', more: [PHONE_DARK, PHONE_AR] },
  { id: "owner-theme", drive: ownerTheme, proof: '[data-slot="home.visit"]', more: [DARK, PHONE] },
  {
    id: "preview",
    drive: async (p) => {
      await skinPane(p);
      await p.locator('input[name="lm-skin-pick"]').nth(3).check();
      await p.locator("#lm-skin-ann-text").fill("Open late every Thursday until nine.");
      await p.locator(".lm-skin-bar .lm-btn").first().click();
    },
    proof: ".lm-preview",
    more: [PHONE_AR],
  },

  // The studio's pages (A5): "Our story", a live Landing page at `/pages/our-story` inside the header and footer, and a
  // draft's address, the page's own 404; both with the demo serving its pages, so the nav and the footer name it.
  { id: "page", query: "pages=on", drive: (p) => nav(p, "/pages/our-story"), proof: "#lm-main .kit-page h1", more: [DARK, PHONE, PHONE_AR] },
  { id: "page-draft", query: "pages=on", drive: (p) => nav(p, "/pages/visiting"), proof: "#lm-main h1" },

  // The customer surface's gate (F4), in place of the home page: closed (the legal pages open behind it), for
  // signed-in customers, and signed in but not invited.
  { id: "gate-closed", query: "gate=closed", drive: async () => undefined, proof: "#lm-main h1", more: [DARK, PHONE, PHONE_AR] },
  { id: "gate-closed-terms", query: "gate=closed", drive: (p) => nav(p, "/terms"), proof: "#lm-main h1" },
  { id: "gate-sign-in", query: "gate=sign-in", drive: async () => undefined, proof: "#lm-si-email", more: [PHONE] },
  { id: "gate-not-member", query: "gate=not-member", drive: async () => undefined, proof: "#lm-main h1", more: [PHONE] },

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

/** The states on a free screen, where a skin may draw in the page itself: the home page, the reviews, help, a page. */
const FREE_SCREENS = new Set(["home", "legal-band", "menu", "reviews", "help", "announcement", "owner-theme", "preview", "page"]);

/**
 * EACH BUILT-IN SKIN'S REDUCED TABLE (plan 84 §7.3, Q13; V24), the same for Soft, Editorial and Arch, about 34 shots
 * a skin, every one swept by axe as Studio's are:
 *
 *   - the skin's own screens (home, reviews, help): light and dark at 1280 and 390, in English; the home page once
 *     in Arabic, and the phone menu open in Arabic (V24);
 *   - the footer and the legal band under it, at 1280 and 390;
 *   - the rules screens (only the header and the footer are the skin's, its tokens the rest): light at 1280 and
 *     dark at 390, viewport only;
 *   - the contract button in German at 390 ("Zahlungspflichtig buchen", V24).
 *
 * The home page at 1280 is shot whole; everything else as the viewport shows it.
 */
const SKIN_TABLE: { id: string; looks: Look[] }[] = [
  { id: "home", looks: [BASE, DARK, PHONE, PHONE_DARK, PHONE_AR] },
  { id: "reviews", looks: [BASE, DARK, PHONE, PHONE_DARK] },
  { id: "help", looks: [BASE, DARK, PHONE, PHONE_DARK] },
  { id: "menu", looks: [PHONE_AR] },
  { id: "legal-band", looks: [BASE, PHONE] },
  { id: "book-service", looks: [BASE, PHONE_DARK] },
  { id: "book-time", looks: [BASE, PHONE_DARK] },
  { id: "book-pay-studio", looks: [BASE, PHONE_DARK, look("light", 390, "de-DE")] },
  { id: "visit", looks: [BASE, PHONE_DARK] },
  { id: "sign-in", looks: [BASE, PHONE_DARK] },
  { id: "gift", looks: [BASE, PHONE_DARK] },
  { id: "packs-buy", looks: [BASE, PHONE_DARK] },
  { id: "withdraw", looks: [BASE, PHONE_DARK] },
  { id: "terms", looks: [BASE, PHONE_DARK] },
  // A4: the skin's own drawing of the announcement (Arch's below the header), and the owner's theme held over it.
  { id: "announcement", looks: [BASE] },
  { id: "owner-theme", looks: [BASE] },
  // A5 and F4: the studio's page wearing the skin, and the surface's gate inside the skin's header and footer.
  { id: "page", looks: [BASE, PHONE_DARK] },
  { id: "gate-closed", looks: [BASE] },
];

/**
 * THE DESK'S SETTINGS › SKIN (A4, comp P7 C): the owner's skin pane, untouched, with changes, and with fields that
 * can't be saved (the bar names them, "Make it live" off). Shot as the viewport shows it; axe sweeps the pane itself
 * (the tab's panel), with the same two rules on.
 */
interface DeskState {
  id: string;
  drive: (page: Page) => Promise<void>;
  proof: string;
  looks: Look[];
  at?: string;
  /** What axe sweeps: the tab's panel unless named. */
  pane?: string;
}

/** The refund of the demo's first gift card nothing was spent of, or of its first pack used in part. */
async function saleSheet(page: Page, used: boolean): Promise<void> {
  await go(page, "dsales");
  for (const refund of await page.locator(`.lm-sale:has(.lucide-${used ? "ticket" : "gift"}) .lm-btn:not(.lm-btn--primary)`).all()) {
    await refund.click();
    await page.locator(".lm-sheet-foot").waitFor();
    if (((await page.locator("#lm-sale-why").count()) === 0) === used) return;
    await page.locator(".lm-sheet-foot .lm-btn").first().click();
    await page.locator(".lm-sheet-foot").waitFor({ state: "detached" });
  }
  throw new Error(`the demo has no ${used ? "pack used in part" : "unused gift card"}`);
}

/** The second step for a membership payment a part of went back already: the rest of it. */
async function saleSure(page: Page): Promise<void> {
  await go(page, "dsales");
  await page.locator(".lm-sale:has(.lucide-credit-card):has(.lm-chip--info) .lm-btn").first().click();
  await page.locator("#lm-sale-why").selectOption({ index: 1 });
  await page.locator(".lm-sheet-foot .lm-btn--primary").click();
}

/** The sales whose money is still owed, by the filter of that name. */
async function salesOwed(page: Page): Promise<void> {
  await go(page, "dsales");
  await page.locator(".lm-chip-row .lm-chip").nth(1).click();
}

const DESK_STATES: DeskState[] = [
  { id: "skin-pane", drive: skinPane, proof: ".lm-skin-thumbs", looks: [BASE, DARK, PHONE, PHONE_AR] },
  {
    id: "skin-pane-changed",
    drive: async (p) => {
      await skinPane(p);
      await p.locator('input[name="lm-skin-pick"]').nth(2).check();
      // A dark grey page under Editorial's dark words: "Shown as …" a nearby colour that reads.
      await p.locator("#lm-skin-c-bg-light").fill("#444444");
      await p.locator("#lm-skin-c-accent-light").fill("#ffd60a");
    },
    proof: "#lm-skin-c-bg-light-msg",
    at: ".lm-skin-crow",
    looks: [BASE, DARK],
  },
  {
    id: "skin-pane-problems",
    drive: async (p) => {
      await skinPane(p);
      await p.locator("#lm-skin-c-accent-dark").fill("teal");
      await p.locator(".lm-skin-add").nth(1).click();
      await p.locator('.lm-skin-rowfield input[placeholder="https://"]').first().fill("instagram.com/lumen");
    },
    proof: '.lm-skin-bar[data-tone="danger"]',
    looks: [BASE, PHONE],
  },
  // Reviews: how they go out (the site switch and the three modes), beside the reviews waiting.
  { id: "desk-reviews", drive: (p) => go(p, "dreviews"), proof: "#lm-rv-how", pane: ".lm-page", looks: [BASE, DARK, PHONE_AR] },
  {
    id: "desk-review-delete",
    drive: async (p) => {
      await go(p, "dreviews");
      await p.locator('button[data-act="delete"]').first().click();
    },
    proof: 'input[name="lm-del-why"]',
    pane: '[role="dialog"], [role="alertdialog"]',
    looks: [BASE, PHONE_AR],
  },
  // New booking: the review tick, with the sentence to read out.
  { id: "desk-book-told", drive: (p) => go(p, "new"), proof: "text=Told about the review e-mail", at: ".lm-sheet-foot", pane: '[role="dialog"], [role="alertdialog"]', looks: [BASE] },
  // Sales: what was sold, how its refunds stand, and giving money back of one.
  { id: "desk-sales", drive: (p) => go(p, "dsales"), proof: ".lm-sale", pane: ".lm-page", looks: [BASE, PHONE, PHONE_DARK, PHONE_AR] },
  { id: "desk-sale-refund", drive: (p) => saleSheet(p, false), proof: "#lm-sale-why", pane: '[role="dialog"], [role="alertdialog"]', looks: [BASE, PHONE, PHONE_DARK, PHONE_AR] },
  { id: "desk-sale-sure", drive: saleSure, proof: ".lm-sheet-foot .lm-btn--danger", pane: '[role="dialog"], [role="alertdialog"]', looks: [PHONE] },
  { id: "desk-sales-owed", drive: salesOwed, proof: ".lm-sale .lm-btn--primary", pane: ".lm-page", looks: [BASE, PHONE] },
  { id: "desk-sale-used", drive: (p) => saleSheet(p, true), proof: ".lm-sheet-foot", pane: '[role="dialog"], [role="alertdialog"]', looks: [PHONE, PHONE_AR] },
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
 * TODAY'S VIOLATIONS, EACH ONE NAMED. Delete an entry when the app is fixed; never widen one to let a new element
 * through.
 */
const ALLOWED: Allowed[] = [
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

/** One state in one look (and a skin, or Studio): shot, swept by axe, and its contract button and slots checked. */
function shoot(state: State, l: Look, skin?: Skin): void {
      const name = `${skin === undefined ? "" : `${skin}-`}${state.id}--${l.theme}-${String(l.width)}-${l.lang}`;
      test(name, async ({ page }, info) => {
        const outside: string[] = [];
        page.on("request", (r) => {
          const url = new URL(r.url());
          if (url.protocol !== "data:" && url.protocol !== "blob:" && url.host !== new URL(info.project.use.baseURL!).host) outside.push(r.url());
        });

        await open(page, l, skin, state.query);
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
        for (const rule of MUST_RUN) expect(looked.has(rule), `${rule} never ran`).toBe(true);
        expect(
          found.filter((f) => !allowed(f.rule, f.target, state.id, l.theme)).map((f) => `${f.rule} (${f.impact}): ${f.target}`),
          `${name}: axe found violations not in ALLOWED`,
        ).toEqual([]);

        // The contract button (the skin kit's checks, `contractButtonProblems`, run on the drawn page): both of the kit's
        // marks, outside every slot, never the amount, in the app's own text face; a pack-paid visit's "Book" is none.
        const contract = await page.evaluate(() => {
          const out: string[] = [];
          // A family list as written: no quotes, no spaces (the browser drops the quotes a single word does not need).
          const plain = (v: string) => v.replace(/["'\s]/g, "");
          const face = plain(getComputedStyle(document.documentElement).getPropertyValue("--app-font-text"));
          for (const b of Array.from(document.querySelectorAll<HTMLElement>("[data-kit-contract], .kit-contract"))) {
            const words = (b.textContent ?? "").trim();
            if (!b.classList.contains("kit-contract") || !b.hasAttribute("data-kit-contract")) out.push(`"${words}": one of the kit's two marks is missing`);
            if (b.closest("[data-kit-slot], [data-slot]") !== null) out.push(`"${words}": inside a slot`);
            if (Array.from(b.classList).some((c) => c.startsWith("sk-"))) out.push(`"${words}": a skin class`);
            if (words === "" || /\p{Nd}|\p{Sc}/u.test(words)) out.push(`"${words}": carries the amount, or no words`);
            if (plain(getComputedStyle(b).fontFamily) !== face) out.push(`"${words}": not in the app's text face`);
          }
          for (const b of Array.from(document.querySelectorAll(".lm-contract-book"))) if (b.matches(".kit-contract, [data-kit-contract]")) out.push("a pack-paid visit's Book is a contract button");
          return out;
        });
        expect(contract, "the contract button").toEqual([]);

        // The skin slots (`src/customer/skin/`): none in a frame; on a rules screen only the header and the footer;
        // the legal band never inside one; the header and the footer on every page that isn't framed.
        const slots = await page.evaluate(() => ({
          all: Array.from(document.querySelectorAll("[data-slot]")).map((e) => e.getAttribute("data-slot")),
          inMain: Array.from(document.querySelectorAll("#lm-main [data-slot]")).map((e) => e.getAttribute("data-slot")),
          bandInSlot: Array.from(document.querySelectorAll("[data-legal-band]")).some((e) => e.closest("[data-slot]") !== null),
        }));
        expect(slots.bandInSlot, "the legal band is inside a slot").toBe(false);
        if (state.id.startsWith("frame-")) expect(slots.all, "a slot in an embedded frame").toEqual([]);
        else {
          expect(slots.all, "the header and the footer").toEqual(expect.arrayContaining(["header", "footer"]));
          if (!FREE_SCREENS.has(state.id)) expect(slots.inMain, "a slot on a rules screen").toEqual([]);
        }

        expect(outside, "the page reached outside the static server").toEqual([]);
      });
}

for (const state of STATES) {
  test.describe(state.id, () => {
    for (const l of state.looks ?? [BASE, ...(state.more ?? [])]) shoot(state, l);
  });
}

for (const skin of SKINS) {
  test.describe(`skin ${skin}`, () => {
    for (const row of SKIN_TABLE) {
      const state = STATES.find((s) => s.id === row.id);
      if (state === undefined) throw new Error(`no state ${row.id}`);
      for (const l of row.looks) shoot(state, l, skin);
    }
  });
}

/** One of the desk's states in one look: shot, its pane swept by axe. */
function shootDesk(state: DeskState, l: Look): void {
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
    await page.waitForLoadState("networkidle");
    await page.evaluate(async (at) => {
      await document.fonts.ready;
      (document.activeElement as HTMLElement | null)?.blur();
      if (at === null) document.querySelector(".lm-main, main")?.scrollTo(0, 0);
      else document.querySelector(at)?.scrollIntoView({ block: "center" });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }, state.at ?? null);
    await expect(page).toHaveScreenshot(`${name}.png`);

    const result = await new AxeBuilder({ page })
      .include(state.pane ?? '[role="tabpanel"]')
      .withTags(TAGS)
      .options({ rules: { "color-contrast": { enabled: true }, "target-size": { enabled: true } } })
      .analyze();
    const found = result.violations.flatMap((v) => v.nodes.map((n) => `${v.id} (${v.impact ?? "?"}): ${n.target.join(" ")}`));
    await info.attach("axe.json", { body: JSON.stringify(result.violations, null, 2), contentType: "application/json" });
    const looked = new Set([...result.passes, ...result.violations, ...result.incomplete].map((r) => r.id));
    for (const rule of MUST_RUN) expect(looked.has(rule), `${rule} never ran`).toBe(true);
    expect(found, `${name}: axe found violations in the skin pane`).toEqual([]);
    expect(outside, "the page reached outside the static server").toEqual([]);
  });
}

for (const state of DESK_STATES) {
  test.describe(state.id, () => {
    for (const l of state.looks) shootDesk(state, l);
  });
}
