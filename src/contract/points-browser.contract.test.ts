/**
 * POINTS IN A BROWSER, ON THE SERVED PAGES.
 *
 * The built booking page and the desk as Adminium serves them: the owner opens the desk, which tells the booking page of
 * the program; a customer signs in with the code from their mail, joins with a press, swaps, puts the reward on a visit
 * and books it; somebody at the front desk, holding that role alone, sees the client's points. A page whose files went
 * with an update says so and offers to load again. With `CONTRACT_SHOTS` a folder, each step leaves its picture there.
 */
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

import type { Browser, Page } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { Caller, ENGINES, missing, missingAddOn, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { memberOf } from "./people.ts";
import { ADD_ONS, CLOCK, inbox, isCodeMail, num, standUp, type Stand } from "./stand.ts";

const built = existsSync(join(__dirname, "..", "..", "dist-surface", "bookings", "customer", "index.html"));
const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? (built ? null : "no built customer surface (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the points browser contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 280;
const SHOTS = process.env["CONTRACT_SHOTS"] ?? "";

describe.skipIf(why !== null)(`points on the served pages${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      const email = `ama.pages.${engine}@lumen-guests.dev`;
      let stand: Stand;
      let desk: Caller;
      let owner: Caller;
      let browser: Browser;
      let page: Page;
      const wrong: string[] = [];

      const shot = async (of: Page, name: string) => {
        if (SHOTS === "") return;
        mkdirSync(SHOTS, { recursive: true });
        await of.screenshot({ path: join(SHOTS, `${engine}-${name}.png`), fullPage: true });
      };
      const card = () => page.locator("section[aria-labelledby=lm-h-points]");
      const guestPages = () => `${stand.server.base}/apps/bookings/customer`;

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "points_web", { built: true });
        await stand.patch("offers_settings", (await stand.rows("offers_settings"))[0]!["id"], { points_state: "on", points_by: "money", points_each: "1.00", points_terms: "You can leave at any time.", points_terms_version: "1" });
        await stand.create("offers_points_rewards", { name: "$10 off", points: 50, worth: "amount", value: "10.00" });
        await stand.create("customers", { email, name: "Ama Pages", language: "en-US" });
        desk = (await memberOf(stand, /front/i, `jun.pages.${engine}`)).caller;
        owner = (await memberOf(stand, /^owner$/i, `iris.pages.${engine}`)).caller;
        const { chromium } = await import("@playwright/test");
        browser = await chromium.launch();
        page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
        // The browser stands on the server's day: a session kept for the tab ends by the reader's own clock.
        await page.clock.setSystemTime(CLOCK);
        page.on("pageerror", (e) => wrong.push(String(e)));
      }, 900_000);
      afterAll(async () => {
        await browser?.close();
        await stand?.server.stop();
      });

      /** The desk in a browser of its own, as one of the studio's people. */
      const openDesk = async (who = desk) => {
        const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "en-US" });
        await context.addCookies(who.cookies.split("; ").map((pair) => ({ name: pair.slice(0, pair.indexOf("=")), value: pair.slice(pair.indexOf("=") + 1), url: stand.server.base })));
        const board = await context.newPage();
        board.on("pageerror", (e) => wrong.push(String(e)));
        await board.goto(`${stand.server.base}/apps/bookings/staff/`);
        return board;
      };

      it("an owner's desk opened once tells the booking page of the program", async () => {
        expect(await stand.rows("points_rules")).toEqual([]);
        const board = await openDesk(owner);
        await until(async () => ((await stand.rows("points_rules")).length === 1 ? true : undefined), "the desk carrying the rules over", 60_000);
        await board.context().close();
      }, 120_000);

      it("a customer signs in with the e-mailed code, and joins with a press of their own", async () => {
        await page.goto(`${guestPages()}/sign-in`);
        await page.locator("#lm-si-email").fill(email);
        const before = (await inbox(stand.server)).length;
        await page.getByRole("button", { name: "E-mail me a code" }).click();
        const mail = await until(async () => (await inbox(stand.server)).slice(before).find((m) => m.to.includes(email) && isCodeMail(m)), "the code", 90_000);
        await page.locator("#lm-si-otp").fill(/\b(\d{6})\b/.exec(mail.text)![1]!);
        await page.locator("#lm-main").getByRole("button", { name: "Sign in" }).click();
        await card().getByRole("button", { name: "Join" }).waitFor();
        await shot(page, "1-join");
        expect(await stand.rows("offers_points_members")).toEqual([]);
        await card().getByRole("button", { name: "Join" }).click();
        await card().getByText("You are in.").waitFor();
        expect((await stand.rows("offers_points_members")).map((one) => one["email"])).toEqual([email]);
      }, 240_000);

      it("swaps on the page, puts the reward on a visit, and books it", async () => {
        const member = (await stand.rows("offers_points_members"))[0]!;
        await stand.create("offers_points_adjustments", { member_id: member["id"], points: 60, reason: "Welcome" });
        await page.reload();
        await card().getByRole("button", { name: "Swap 50 points for $10 off" }).waitFor().catch(async (error: unknown) => {
          await shot(page, "2-no-swap");
          throw new Error(`${String(error)}\n${page.url()}\n${(await page.locator("body").innerText()).slice(0, 2500)}`);
        });
        await card().getByRole("button", { name: "Swap 50 points for $10 off" }).click();
        await page.getByRole("dialog").getByRole("button", { name: "Swap" }).click();
        await card().getByText("Swapped. You have 10 points left.").waitFor();
        await shot(page, "2-held");
        const facial = (await stand.rows("services")).find((s) => s["name"] === "Signature Facial")!;
        await page.goto(`${guestPages()}/book?service=${String(facial["id"])}&with=any`);
        const next = page.getByRole("button", { name: /^Next free/ });
        await page.locator("button.lm-slot:not([disabled])").first().or(next).first().waitFor();
        if (await next.isVisible()) await next.click();
        await page.locator("button.lm-slot:not([disabled])").first().click();
        await page.locator(".lm-foot-bar button.primary, .lm-summary button.primary").first().click();
        const box = page.locator("#lm-early");
        await page.getByRole("button", { name: "Use it for this visit" }).waitFor();
        if (await box.isVisible()) await box.check();
        const bookings = (await stand.rows("bookings")).length;
        await page.getByRole("button", { name: "Use it for this visit" }).click();
        // Pressed at once, while the reward is being priced: the button waits for the price with it.
        const book = page.locator(".lm-summary .lm-contract");
        await book.click({ timeout: 20_000 });
        await until(async () => ((await stand.rows("bookings")).length === bookings + 1 ? true : undefined), "the visit booked", 30_000).catch(async (error: unknown) => {
          await shot(page, "3-not-booked");
          throw new Error(`${String(error)}\n${(await page.locator("#lm-main").innerText()).slice(0, 2500)}`);
        });
        await shot(page, "3-booked");
        const made = (await stand.rows("bookings")).sort((a, b) => Number(b["id"]) - Number(a["id"]))[0]!;
        expect([made["email"], num(made["discount"]), num(made["net_price"])]).toEqual([email, 10, 100]);
      }, 240_000);

      it("somebody at the front desk, holding that role alone, reads the client's points", async () => {
        const board = await openDesk();
        await board.getByRole("button", { name: "Clients" }).or(board.getByRole("link", { name: "Clients" })).first().click();
        await board.getByRole("button", { name: "Ama Pages" }).first().click();
        await board.getByRole("region", { name: "Points" }).getByText("10 points").waitFor().catch(async (error: unknown) => {
          await shot(board, "4-no-points");
          throw new Error(`${String(error)}\n${(await board.locator("body").innerText()).slice(0, 2500)}`);
        });
        await shot(board, "4-client");
        await board.context().close();
        expect(wrong).toEqual([]);
      }, 240_000);

      it("a page whose files went with an update offers Load again, and loads", async () => {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-US" });
        const left = await context.newPage();
        let gone = true;
        // The page's first script is there, what it asks for next is not.
        const entry = /src="([^"]+\/assets\/[^"]+\.js)"/.exec(await (await fetch(`${guestPages()}/`)).text())![1]!;
        await left.route(/\/assets\/[^/]*\.js/, (route) => (gone && !route.request().url().endsWith(entry.split("/").pop()!) ? route.fulfill({ status: 404, body: "" }) : route.continue()));
        await left.goto(`${guestPages()}/`);
        await left.locator("[data-load-again]").waitFor();
        await shot(left, "5-load-again");
        gone = false;
        await left.getByRole("button", { name: "Load again" }).click();
        await left.locator("#lm-main").first().waitFor();
        await context.close();
      }, 120_000);
    });
  });
});
