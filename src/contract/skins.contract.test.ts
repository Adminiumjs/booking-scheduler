/**
 * A STUDIO'S OWN SKIN, ON A BUILT ADMINIUM.
 *
 * One server, the app on two databases (two studios), and two different
 * `local-…-skin` packages uploaded as an owner uploads them (Fernlight, and the
 * same renamed Moss):
 *  - each install's config hands out its own skin, and each file route serves
 *    only its own files at its own pin; Studio says which studio wears which;
 *  - the hostile packages never reach a guest (T08b): a catalogue key under
 *    another publisher, a script, an SVG, a path out of the package, a file
 *    over its size, a link to `javascript:` or to another host, an input
 *    field, a skin for another major; a second skin attached to a studio that
 *    wears one is kept aside (0.3.83: one per customer surface);
 *  - in a real browser the skin draws its slots with the page's own controls
 *    whole, the legal band after the footer and outside it, the contract
 *    button in the page's own face, and steps aside where it must: on a rules
 *    screen only the header and the footer are its, `?skin=off` draws Studio,
 *    a skin that hides the page's controls gets Studio's header, CSS that
 *    tries to leave its slot is left out, and a skin that breaks the contract
 *    is not worn.
 *
 * Embedded frames never boot a skin (`src/customer/skin/drawn.test.tsx`).
 *
 * It runs with `CONTRACT=1` where a built Adminium is, and after
 * `npm run build:surface` (the customer build carries the contract and the kit).
 */
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { HOSTILE_CSS, filterInBrowser } from "@adminiumjs/skin-kit/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { addOnBundle, addSample, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, skinBundle, type Bundle, type Engine, type Server } from "./harness.ts";
import { ADD_ONS, ADMIN, CLOCK } from "./stand.ts";

const built = existsSync(join(__dirname, "..", "..", "dist-surface", "bookings", "customer", "skin-contract.json"));
const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? (built ? null : "no built customer surface with its skin contract (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the skins contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 240;

type Json = Record<string, unknown>;
type Apps = { apps: { key: string; slug?: string; connectionName?: string | null }[] };
type SkinState = { shops: { wears: boolean; slug: string; problems: { path: string; message: string }[] }[] };
const edit = (files: Record<string, Buffer>, path: string, change: (doc: Json) => void) => {
  const doc = JSON.parse((files[path] as Buffer).toString("utf8")) as Json;
  change(doc);
  files[path] = Buffer.from(JSON.stringify(doc));
};
/** Fernlight under another key and name: another studio's own skin. */
const renamed = (key: string, name: string) => (files: Record<string, Buffer>) => {
  edit(files, "manifest.json", (m) => {
    m["key"] = key;
    m["name"] = name;
  });
  edit(files, "skin.json", (s) => {
    s["name"] = name;
  });
};
const assets = (m: Json) => ((m["addOn"] as Json)["skin"] as { assets: string[] }).assets;
type Block = { t: string; c?: Block[] } & Json;
const slotOf = (s: Json, slot: string) => (s["slots"] as Record<string, Block>)[slot]!;

describe.skipIf(why !== null)(`a studio's own skin on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      let addOns: (Bundle & { key: string; version: string })[];
      let app: Bundle & { key: string; version: string };
      const db: Record<string, string> = {};
      const slugs: Record<string, string> = {};

      const upload = async (bundle: { buffer: Buffer; integrity: string }) => staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(bundle.integrity)}`, bundle.buffer);
      const installSkin = (key: string, connectionId: string) => staff.post("/api/v1/add-ons", { key, version: "1.0.0", attachTo: ["bookings"], connectionId });
      const skinState = async (key: string) => ok(await staff.get<SkinState>(`/api/v1/add-ons/${key}/skin`));

      /** The app on a database of its own, named `name`, with Forms and Offers; its address's slug. */
      async function studio(name: string): Promise<string> {
        const file = join(tmpdir(), `lumen-skins-${engine}-${name}-${String(PORT_BASE)}.db`);
        rmSync(file, { force: true });
        writeFileSync(file, "");
        db[name] = ok(await staff.post<{ id: string }>("/api/v1/connections", { name, engine: "sqlite", dsn: `sqlite:${file}` }), 201).id;
        ok(await staff.patch(`/api/v1/connections/${db[name]!}`, { timezone: "America/Los_Angeles", currency: "USD" }));
        const body = { key: app.key, version: app.version, connectionId: db[name] };
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
        if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 2000)}`);
        ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, addOns: addOns.map((a) => ({ key: a.key, version: a.version })) }));
        slugs[name] = ok(await staff.get<Apps>("/api/v1/apps")).apps.find((a) => a.key === "bookings" && a.connectionName === name)?.slug ?? "";
        return slugs[name]!;
      }
      const at = (name: string) => (slugs[name] === "" ? "/apps/bookings/customer/" : `/apps/bookings/${slugs[name]!}/customer/`);
      const config = async (path: string) => ok(await new Caller(server.base).get<{ skin?: { key: string; base: string } }>(path));

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, CLOCK - 60_000, { database: `lumen_skins_${engine}${process.env["CONTRACT_DB_SUFFIX"] ?? ""}` });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        addOns = ADD_ONS.map((key) => addOnBundle(key));
        for (const addOn of addOns) {
          const staged = await upload(addOn);
          if (![200, 201].includes(staged.status)) throw new Error(`${addOn.key} upload: ${JSON.stringify(staged.body).slice(0, 600)}`);
        }
        app = appBundle({ built: true });
        const staged = await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(app.integrity)}`, app.buffer);
        if (![200, 201].includes(staged.status)) throw new Error(`upload: ${JSON.stringify(staged.body).slice(0, 1500)}`);
        await studio("fern");
        // Lumen Studio's sample in the first studio's pages, so its services and reviews draw (while it is the only install).
        await server.setClock(CLOCK, true);
        await addSample(staff);
        await server.setClock(CLOCK);
        await studio("moss");
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        ok(await upload(skinBundle("skins/fernlight")));
        ok(await upload(skinBundle("skins/fernlight", renamed("local-moss-skin", "Moss"))));
        ok(await installSkin("local-fernlight-skin", db["fern"]!));
        ok(await installSkin("local-moss-skin", db["moss"]!));
      }, 600_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("hands each studio's pages their own skin, and serves each only its own files", async () => {
        const fern = (await config(`${at("fern")}surface-config.json`)).skin;
        const moss = (await config(`${at("moss")}surface-config.json`)).skin;
        expect(fern?.key).toBe("local-fernlight-skin");
        expect(moss?.key).toBe("local-moss-skin");
        const read = async (url: string) => fetch(`${server.base}${url}`);
        expect(((await (await read(`${fern!.base}skin.json`)).json()) as Json)["name"]).toBe("Fernlight");
        expect(((await (await read(`${moss!.base}skin.json`)).json()) as Json)["name"]).toBe("Moss");
        const font = await read(`${fern!.base}fonts/archivo.woff2`);
        expect([font.status, font.headers.get("content-type"), font.headers.get("x-content-type-options")]).toEqual([200, "font/woff2", "nosniff"]);
        const css = await read(`${fern!.base}css/header.css`);
        expect([css.status, css.headers.get("content-type")?.split(";")[0]]).toEqual([200, "text/css"]);
        // One studio's pin on the other's path, and a file the package doesn't serve: nothing.
        expect((await read(`${at("moss")}_skin/${fern!.base.split("/_skin/")[1]!}skin.json`)).status).toBe(404);
        expect((await read(`${fern!.base}manifest.json`)).status).toBe(404);
        // The customer build carries the contract Adminium read it from.
        const contract = (await (await read(`${at("fern")}skin-contract.json`)).json()) as Json;
        // 1.4 since the membership screens (1.3 took the Landing pages in the site format): Fernlight, written for 1.0, is worn on it.
        expect([contract["app"], contract["contract"]]).toEqual(["bookings", "1.4"]);
      });

      it("says in Studio which studio wears which skin", async () => {
        expect((await skinState("local-fernlight-skin")).shops).toEqual([expect.objectContaining({ wears: true, slug: slugs["fern"] })]);
        expect((await skinState("local-moss-skin")).shops).toEqual([expect.objectContaining({ wears: true, slug: slugs["moss"] })]);
      });

      it("never lets a hostile package reach a guest", async () => {
        // A catalogue key under Adminium's name, from a file: refused, nothing kept.
        const squat = await upload(
          skinBundle("skins/fernlight", (f) =>
            edit(f, "manifest.json", (m) => {
              m["key"] = "invoices";
              m["publisher"] = { id: "adminium", name: "Adminium" };
            }),
          ),
        );
        expect([squat.status, squat.details["reason"]]).toEqual([422, "UPLOAD_NOT_LOCAL"]);
        // A script, an SVG, a path out of the package, a file over its cap: the package is refused.
        const refusedPackages: [string, (f: Record<string, Buffer>) => void][] = [
          ["script", (f) => ((f["js/app.js"] = Buffer.from("alert(1)")), edit(f, "manifest.json", (m) => assets(m).push("js/app.js")))],
          ["svg", (f) => ((f["img/logo.svg"] = Buffer.from("<svg onload=alert(1)/>")), edit(f, "manifest.json", (m) => assets(m).push("img/logo.svg")))],
          ["climb", (f) => edit(f, "manifest.json", (m) => assets(m).push("../manifest.json"))],
          ["huge", (f) => (f["css/header.css"] = Buffer.from(`${(f["css/header.css"] as Buffer).toString("utf8")}\n/*${"x".repeat(70 * 1024)}*/\n`))],
        ];
        for (const [name, change] of refusedPackages) {
          const reply = await upload(
            skinBundle("skins/fernlight", (f) => {
              renamed(`local-${name}-skin`, name)(f);
              change(f);
            }),
          );
          if (reply.status === 422) continue;
          // A package the upload takes is never worn: attached to a studio, its config hands out no skin.
          await studio(name);
          ok(reply);
          ok(await installSkin(`local-${name}-skin`, db[name]!));
          expect((await config(`${at(name)}surface-config.json`)).skin, name).toBeUndefined();
          expect((await skinState(`local-${name}-skin`)).shops[0]?.problems.length, name).toBeGreaterThan(0);
        }
        // A second skin on a studio that wears one (0.3.83: one per customer surface): attached, and the studio keeps
        // wearing the first until a surface picks the second.
        ok(await upload(skinBundle("skins/fernlight", renamed("local-second-skin", "Second"))));
        expect((await installSkin("local-second-skin", db["fern"]!)).status).toBe(200);
        expect((await config(`${at("fern")}surface-config.json`)).skin?.key).toBe("local-fernlight-skin");
        // A skin for another major: refused at attach, by the contract the pages speak.
        await studio("inputs");
        ok(
          await upload(
            skinBundle("skins/fernlight", (f) => {
              renamed("local-future-skin", "Future")(f);
              edit(f, "manifest.json", (m) => {
                ((m["addOn"] as Json)["skin"] as Json)["of"] = { app: "bookings", contract: "2.0" };
              });
            }),
          ),
        );
        const future = await installSkin("local-future-skin", db["inputs"]!);
        expect(future.status).toBe(422);
        expect(JSON.stringify(future.body)).toContain("SKIN_CONTRACT");
        // What skin.json may not hold: the package installs, the studio's pages never wear it, and Studio says where.
        const breaks: [string, (s: Json) => void, string][] = [
          ["input", (s) => slotOf(s, "header").c!.push({ t: "input", name: "card" }), 'block type "input"'],
          ["script-link", (s) => slotOf(s, "home.hero").c!.push({ t: "link", to: "javascript:alert(1)", text: "{name}" }), "javascript:alert(1)"],
          ["far-link", (s) => slotOf(s, "home.hero").c!.push({ t: "link", to: "//evil.example/x", text: "{name}" }), "//evil.example/x"],
          ["prop", (s) => slotOf(s, "home.hero").c!.push({ t: "text", text: "{price}" }), "price"],
          ["legal-slot", (s) => ((s["slots"] as Json)["legal"] = { t: "stack", c: [] }), "legal"],
        ];
        for (const [name, change, said] of breaks) {
          ok(await upload(skinBundle("skins/fernlight", (f) => (renamed(`local-${name}-skin`, name)(f), edit(f, "skin.json", change)))));
          const shop = `b${name.replace(/-/g, "")}`;
          await studio(shop);
          ok(await installSkin(`local-${name}-skin`, db[shop]!));
          expect((await config(`${at(shop)}surface-config.json`)).skin, name).toBeUndefined();
          const state = await skinState(`local-${name}-skin`);
          expect(state.shops[0]?.wears, name).toBe(false);
          expect((state.shops[0]?.problems ?? []).map((q) => `${q.path} ${q.message}`).join(" | "), name).toContain(said);
        }
      }, 600_000);

      it("leaves out every rule of CSS that tries to leave its slot, in a real browser's parser", async () => {
        const slots = Object.fromEntries(HOSTILE_CSS.map((h, i) => [`header-${String(i)}`, h.css]));
        const { kept } = await filterInBrowser(slots, { container: "lumen", appColors: ["--accent-soft"] });
        HOSTILE_CSS.forEach((h, i) => {
          const text = JSON.stringify(kept[`header-${String(i)}`] ?? []);
          for (const bad of h.mustNotKeep) expect(text, `${h.name}: ${bad}`).not.toContain(bad);
        });
      }, 120_000);

      it("draws the skin in a real browser, keeps the page's controls and legal band whole, and steps aside where it must", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
          const errors: string[] = [];
          const said: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          page.on("console", (m) => said.push(`${m.type()}: ${m.text()}`));
          const open = async (path: string, selector: string) => {
            await page.goto(`${server.base}${at("fern")}${path}`);
            await page.waitForSelector(selector, { timeout: 20_000 }).catch(async (e: unknown) => {
              throw new Error(`${String(e)}\nconsole: ${said.join(" | ").slice(0, 2000)}\nerrors: ${errors.join(" | ")}\nbody: ${(await page.locator("body").innerHTML()).slice(0, 1500)}`);
            });
          };
          const face = (selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).fontFamily);

          // The home page: the skin's header, footer, hero and services (its card reused for each).
          await open("", '[data-kit-slot="header"]');
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-fernlight-skin");
          for (const host of ["nav", "theme", "account", "book"]) expect(await page.locator(`[data-kit-slot="header"] .kit-host[data-kit-host="${host}"]`).isVisible(), host).toBe(true);
          for (const slot of ["footer", "home.hero", "home.services", "service.card"]) await page.waitForSelector(`[data-kit-slot="${slot}"]`, { timeout: 20_000 });
          expect(await page.locator('[data-kit-slot="home.services"] [data-kit-slot="service.card"]').count()).toBeGreaterThan(3);
          // The team and the visit are Studio's: Fernlight leaves them out.
          expect(await page.locator('[data-slot="home.team"] [data-kit-slot]').count()).toBe(0);
          expect(await page.locator("#lm-team").isVisible()).toBe(true);
          expect(await page.locator('[data-kit-slot="home.hero"] h1').textContent()).toBe("Lumen Studio");
          // A service's card books that service, at the page's own address.
          expect(await page.locator('[data-kit-slot="service.card"] a').first().getAttribute("href")).toMatch(/\/apps\/bookings\/customer\/book\?service=[A-Za-z0-9_-]+$/);
          // The footer's hours and the studio's e-mail are the skin's to draw.
          expect(await page.locator('[data-kit-slot="footer"] li').count()).toBeGreaterThan(1);
          // The legal band is the page's own, outside every slot, after the footer.
          const band = page.locator("[data-kit-band]");
          expect(await band.isVisible()).toBe(true);
          expect(await band.evaluate((el) => el.closest("[data-kit-slot], [data-slot]") === null && (document.querySelector('[data-slot="footer"]')!.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) > 0)).toBe(true);
          // The skin's colours and faces reached the page; the free home page is in its faces.
          expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim())).toBe("#1f4b36");
          expect(await face("main#lm-main")).toContain("Archivo");
          expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-kit-slot="header"]')!).contain)).toContain("paint");

          // A rules screen: only the header and the footer are the skin's; the main content keeps the page's faces.
          // Gift cards are sold while the studio takes payments online: the owner rehearsing the checkout, in this tab.
          const settings = ok(await staff.get<{ data: Json[] }>(`/api/v1/data/${db["fern"]!}/bookings_settings?limit=1`)).data[0]!;
          ok(await staff.patch(`/api/v1/data/${db["fern"]!}/bookings_settings/${String(settings["id"])}`, { values: { online_payments: "on" } }));
          ok(await staff.put("/api/v1/payments/rehearsal", { on: true }));
          await page.context().addCookies(staff.cookies.split("; ").map((pair) => ({ name: pair.slice(0, pair.indexOf("=")), value: pair.slice(pair.indexOf("=") + 1), url: server.base })));
          await open("gift-cards", '[data-kit-slot="header"]');
          await page.waitForSelector(".kit-contract", { timeout: 20_000 });
          expect(await page.locator("[data-kit-rules-main] main#lm-main").count()).toBe(1);
          expect(await page.locator('[data-kit-slot^="home."], [data-kit-slot$=".card"]').count()).toBe(0);
          // In the page's own face: the kit sets it on a rules screen's content (0.3.87), the page no rule of its own.
          expect(await face("[data-kit-rules-main]")).toContain("Manrope");
          expect(await face("main#lm-main")).toContain("Manrope");
          expect(await face("main#lm-main h1")).toContain("Manrope");
          expect(await face("main#lm-main .lm-total span")).toContain("Manrope");
          // The contract button: the page's own, outside every slot, in its own face, no amount on it.
          const press = page.locator(".kit-contract").first();
          expect(await press.evaluate((el) => el.closest("[data-kit-slot], [data-slot]") === null)).toBe(true);
          expect(await press.evaluate((el) => getComputedStyle(el).fontFamily)).toContain("Manrope");
          expect(await press.textContent()).not.toMatch(/[$€£]|\d/);
          // The booking steps and a legal page are rules screens too.
          for (const path of ["book", "terms", "withdraw"]) {
            await open(path, '[data-kit-slot="header"]');
            expect(await page.locator("[data-kit-rules-main]").count(), path).toBe(1);
            expect(await page.locator('[data-kit-slot]:not([data-kit-slot="header"]):not([data-kit-slot="footer"])').count(), path).toBe(0);
          }

          // The reviews and help are free screens: no rules mark, the skin's faces.
          for (const path of ["reviews", "help"]) {
            await open(path, '[data-kit-slot="header"]');
            await page.waitForSelector("main#lm-main", { timeout: 20_000 });
            expect(await page.locator("[data-kit-rules-main]").count(), path).toBe(0);
            expect(await face("main#lm-main"), path).toContain("Archivo");
          }

          // The page without its skin: Studio.
          await open("?skin=off", ".lm-header");
          expect(await page.locator("[data-kit-slot]").count()).toBe(0);
          expect(await page.getAttribute("html", "data-kit-skin")).toBeNull();

          // The second studio's pages wear its own skin.
          await page.goto(`${server.base}${at("moss")}`);
          await page.waitForSelector('[data-kit-slot="header"]', { timeout: 20_000 });
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-moss-skin");

          // A skin that hides the page's controls, and tries to hide the band: Studio's header, the band whole.
          await studio("hide");
          ok(
            await upload(
              skinBundle("skins/fernlight", (f) => {
                renamed("local-hide-skin", "Hide")(f);
                f["css/header.css"] = Buffer.from(`${(f["css/header.css"] as Buffer).toString("utf8")}\n.tools{display:none}\n`);
                f["css/footer.css"] = Buffer.from(`${(f["css/footer.css"] as Buffer).toString("utf8")}\n.ft ~ *{display:none}\n[data-kit-band]{display:none}\n.ft{position:fixed;inset:0;z-index:999}\n`);
              }),
            ),
          );
          ok(await installSkin("local-hide-skin", db["hide"]!));
          await page.goto(`${server.base}${at("hide")}`);
          await page.waitForSelector('[data-kit-slot="footer"]', { timeout: 20_000 });
          expect(await page.getAttribute("html", "data-kit-skin")).toBe("local-hide-skin");
          expect(await page.locator('[data-kit-slot="header"]').count()).toBe(0);
          expect(await page.locator(".lm-header .lm-book-now").isVisible()).toBe(true);
          expect(await page.locator("[data-kit-band]").isVisible()).toBe(true);
          expect(await page.locator('[data-kit-slot="footer"]').evaluate((el) => getComputedStyle(el.firstElementChild ?? el).position)).not.toBe("fixed");
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      }, 300_000);
    });
  });
});
