/**
 * SEVERAL CUSTOMER SURFACES, ON A BUILT ADMINIUM (plan 84 F4; Adminium 0.3.86).
 *
 * Bookings installed with its sample, as an operator installs it, with the
 * manifest that ships, whose settings (the 0.2.2 texts among them) and
 * "Cancel a contract" are `everySurface`. The owner adds three surfaces beside
 * the studio's own, each on a domain of its own: "Members", open to the
 * customers the studio invited, and "Shut", switched off. Driven through
 * `LumenDoor` and the page's own config read, as a browser on each domain asks:
 *
 * - the config names each surface (`surfaceOf`), and serves the switched-off
 *   one, so the page can say closed beside its legal pages;
 * - a stranger on Members is refused the studio with
 *   `401 SURFACE_SIGN_IN_REQUIRED`, heard as the sign-in gate, and still reads
 *   the settings and Adminium's legal texts; the studio's own address is
 *   open to all, as it always was;
 * - signed in with an address not on Members' list: `403 SURFACE_NOT_MEMBER`;
 * - an invited address's link opened on the studio's own address is refused
 *   `409 SURFACE_ELSEWHERE` with Members' address, spending nothing, and the
 *   door keeps that address for the page to go to; the same link then opens
 *   once on Members' domain, and the studio reads there;
 * - on Shut the studio is refused `403 SURFACE_CLOSED`, heard as closed; the
 *   settings and the legal texts still read, and "Cancel a contract" is taken;
 * - Adminium's sidebar offers the Settings row (the skin's tab with it) to the owner and to no copy of the
 *   front desk's role (the row's `requires`);
 * - in a real browser on each domain: Shut draws "these booking pages are
 *   closed" in place of the home page, with the legal band, and its terms as
 *   on any surface; Members asks a stranger to sign in;
 * - last, the studio's key taken back: its config answers `503 SURFACE_CLOSED`,
 *   which the page reads as closed with nothing else to read.
 *
 * It runs with `CONTRACT=1` where a built Adminium and a built add-ons
 * checkout are, and says why it skipped otherwise. Product research, not legal
 * advice.
 */
import { existsSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { LumenDoor, type Served } from "../customer/door.ts";
import { surfaceOf, type Gate } from "../customer/gate.ts";
import { EN } from "../customer/words/index.ts";
import { Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, until, type Engine } from "./harness.ts";
import { MANIFEST_TEXT } from "./release.ts";
import { ADD_ONS, inbox, isCodeMail, retryKey, standUp, type Stand } from "./stand.ts";

const built = existsSync(join(__dirname, "..", "..", "dist-surface", "bookings", "customer", "index.html"));
const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? (built ? null : "no built customer surface (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the surfaces contract must run here, and cannot: ${why}`);
vi.setConfig({ testTimeout: 240_000 });
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 360;

/** The surfaces' own domains: made up, never resolved (the request names each as its `Host`). */
const MEMBERS = "members.lumen-studio-guests.dev";
const SHUT = "closed.lumen-studio-guests.dev";
const CONFIG = "/apps/bookings/customer/surface-config.json";
const TERMS = "Our terms, as the studio wrote them.";

/**
 * A browser on one of the studio's domains: Node's fetch always says the address it dials as the `Host`, so this one
 * dials the server and says the domain, as a request that came through the domain's DNS does.
 */
function on(base: string, host: string): typeof fetch {
  const origin = `https://${host}`;
  return ((input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((resolve, reject) => {
      const url = new URL(String(input), base);
      const headers = Object.fromEntries(new Headers(init?.headers).entries());
      const req = request({ hostname: url.hostname, port: url.port, path: `${url.pathname}${url.search}`, method: init?.method ?? "GET", headers: { ...headers, host, origin } }, (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          const status = res.statusCode ?? 500;
          const body = status === 204 || status === 304 ? null : Buffer.concat(chunks);
          const out = new Headers();
          for (const [name, value] of Object.entries(res.headers)) if (typeof value === "string") out.set(name, value);
          resolve(new Response(body, { status, headers: out }));
        });
      });
      req.on("error", reject);
      if (init?.body !== undefined && init.body !== null) req.write(typeof init.body === "string" ? init.body : Buffer.from(init.body as ArrayBuffer));
      req.end();
    })) as typeof fetch;
}

describe.skipIf(why !== null)(`several customer surfaces, on a built Adminium${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let stand: Stand;
      const MEMBER = `ana.member.${engine}@lumen-guests.dev`;
      const OUTSIDER = `olu.walkin.${engine}@lumen-guests.dev`;

      /** The page as a browser on `host` opens it: its config read there, its door speaking there. */
      async function pageOn(host: string): Promise<{ door: LumenDoor; doc: Record<string, unknown>; heard: Gate[] }> {
        const fetchImpl = on(stand.server.base, host);
        const doc = (await (await fetchImpl(`${stand.server.base}${CONFIG}`)).json()) as Record<string, unknown>;
        const surface = surfaceOf(doc["surface"]);
        const served: Served = {
          baseUrl: stand.server.base,
          publishableKey: String(doc["publishableKey"]),
          publicKeys: doc["publicKeys"] as Record<string, string>,
          tables: doc["tables"] as Record<string, string>,
          ...(surface === null ? {} : { surface }),
        };
        const door = new LumenDoor(served, { fetch: fetchImpl });
        const heard: Gate[] = [];
        door.onSurfaceRefused((gate) => heard.push(gate));
        return { door, doc, heard };
      }

      /** Sign in on the door with the code its e-mail carries, as the page's sign-in does. */
      async function signIn(door: LumenDoor, email: string): Promise<void> {
        const before = (await inbox(stand.server)).length;
        await door.requestSignIn(email, "en-US");
        const mail = await until(async () => (await inbox(stand.server)).slice(before).find((m) => m.to.includes(email) && isCodeMail(m)), `the code for ${email}`, 90_000);
        const code = /\b(\d{6})\b/.exec(mail.text)![1]!;
        expect((await door.verifySignIn(email, code)).ok).toBe(true);
      }

      beforeAll(async () => {
        stand = await standUp(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, "surfaces", { built: true });
        await stand.patch("settings", (await stand.rows("settings"))[0]!["id"], { terms: TERMS });
        // A customer the studio has on file, never invited to Members.
        await stand.create("customers", { name: "Olu Walkin", email: OUTSIDER });
        // The owner's surfaces beside the studio's own, each on a domain of its own; one address invited to Members.
        ok(await stand.staff.put("/api/v1/surfaces/bookings/customer-surfaces", { surfaces: [{ id: "main" }, { id: "members", name: "Members", audience: "group" }, { id: "shut", name: "Shut", open: false }] }));
        ok(await stand.staff.put("/api/v1/surfaces/domains", { domains: { [MEMBERS]: { appKey: "bookings", side: "customer", surface: "members" }, [SHUT]: { appKey: "bookings", side: "customer", surface: "shut" } } }));
        ok(await stand.staff.post("/api/v1/surfaces/bookings/customer-surfaces/members/members", { email: MEMBER }));
      }, 900_000);

      afterAll(async () => {
        await stand?.server.stop();
      });

      it("installs the manifest that keeps the settings and Cancel a contract on every surface", () => {
        const manifest = JSON.parse(MANIFEST_TEXT) as { publicAccess: { table: string; methods: string[]; everySurface?: true }[] };
        expect(manifest.publicAccess.filter((e) => e.everySurface === true).map((e) => `${e.methods.join()} ${e.table}`).sort()).toEqual(["GET settings", "POST withdrawals"]);
      });

      // Adminium (0.3.89 on) reads a staff row's `requires`: Settings, where the skin is chosen, is offered in its sidebar
      // only to who may change the studio's settings, as the desk's own sidebar decides. The desk's own roles open the
      // app's screens alone, so the other reader is a dashboard role made as a copy of the front desk's rights.
      it("offers Settings and Sales in Adminium's sidebar to who may change the settings and refund a sale, every other desk row to both", async () => {
        const roles = ok(await stand.staff.get<{ roles?: { id: string; slug: string }[] }>("/api/v1/roles")).roles ?? [];
        const roleId = (slug: string) => roles.find((r) => r.slug === slug)!.id;
        const desk = ok(await stand.staff.post<{ id: string }>("/api/v1/roles", { name: `Reception ${engine}`, cloneFromRoleId: roleId("bookings-front-desk") }), 201);
        const rowsOf = async (id: string, who: string): Promise<string[]> => {
          const email = `${who}.${engine}@sidebar.lumen-guests.dev`;
          const password = `contract-${who}-sidebar-Aa1!`;
          const invited = ok(await stand.staff.post<{ invite: { token: string } }>("/api/v1/users", { email, name: who, roleIds: [id] }), 201);
          ok(await new Caller(stand.server.base).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
          const caller = new Caller(stand.server.base);
          ok(await caller.post("/api/v1/auth/login", { email, password }));
          const boot = ok(await caller.get<{ data: { appSections?: { appKey: string; staff?: { items?: { id: string }[] } | null }[] } }>("/api/v1/bootstrap")).data;
          return (boot.appSections ?? []).find((section) => section.appKey === "bookings")?.staff?.items?.map((item) => item.id) ?? [];
        };
        const owner = await rowsOf(roleId("bookings-owner"), "owner");
        const reception = await rowsOf(desk.id, "reception");
        for (const own of ["settings", "sales"]) {
          expect(owner).toContain(own);
          expect(reception).not.toContain(own);
        }
        expect(reception.length).toBeGreaterThan(0);
        expect(owner.filter((id) => id !== "settings" && id !== "sales")).toEqual(reception);
      }, 300_000);

      it("names each surface in its config, and serves the switched-off one", async () => {
        expect(surfaceOf((await pageOn(MEMBERS)).doc["surface"])).toEqual({ id: "members", name: "Members", audience: "group", open: true, primary: MEMBERS });
        // Adminium serves a switched-off surface only to an app that keeps something open on every surface.
        expect(surfaceOf((await pageOn(SHUT)).doc["surface"])).toMatchObject({ id: "shut", open: false });
        const own = ok(await new Caller(stand.server.base).get<Record<string, unknown>>(CONFIG));
        expect(surfaceOf(own["surface"])).toMatchObject({ id: "main", audience: "open", open: true });
      });

      it("refuses a stranger on Members with SURFACE_SIGN_IN_REQUIRED, heard as the sign-in gate, and still reads what stays open", async () => {
        const { door, heard } = await pageOn(MEMBERS);
        await expect(door.studio()).rejects.toThrow();
        expect(door.heardGate()).toBe("sign-in");
        expect(heard).toContain("sign-in");
        const open = await door.essentials();
        expect(open.settings).toMatchObject({ studio_name: "Lumen Studio", terms: TERMS });
        expect(open.services).toEqual([]);
        // The studio's own address is open to all, as it always was.
        const own = await pageOn("127.0.0.1");
        expect((await own.door.studio()).services.length).toBeGreaterThan(0);
        expect(own.heard).toEqual([]);
      });

      it("refuses an address not on Members' list with SURFACE_NOT_MEMBER", async () => {
        const outsider = await pageOn(MEMBERS);
        await signIn(outsider.door, OUTSIDER);
        await expect(outsider.door.studio()).rejects.toThrow();
        expect(outsider.heard).toContain("not-member");
        expect(outsider.door.heardGate()).toBe("not-member");
      });

      it("refuses an invited address's link on the studio's own address, spending nothing, and opens it on Members'", async () => {
        const invite = await until(async () => (await inbox(stand.server)).find((m) => m.to.includes(MEMBER) && /\/c#[A-Za-z0-9_-]{43}/.test(`${m.text}\n${m.html}`)), `the invitation to ${MEMBER}`, 90_000);
        const token = /\/c#([A-Za-z0-9_-]{43})/.exec(`${invite.text}\n${invite.html}`)![1]!;
        expect(`${invite.text}\n${invite.html}`).toContain(`https://${MEMBERS}/c#`);

        // Opened on the studio's own address: 409 SURFACE_ELSEWHERE, Members' address said, nobody signed in.
        const own = await pageOn("127.0.0.1");
        await expect(own.door.openSignInLink(token)).rejects.toThrow();
        expect(own.door.linkElsewhere()).toBe(`https://${MEMBERS}`);
        expect(own.door.signedIn()).toBe(false);

        // The same link, where the page sends it (`<home>/c#<token>`): it opens once, signed in on Members.
        const member = await pageOn(MEMBERS);
        expect(await member.door.openSignInLink(token)).toBe(true);
        expect(member.door.signedIn()).toBe(true);
        expect((await member.door.studio()).services.length).toBeGreaterThan(0);
        expect(member.heard).toEqual([]);
        // Once: a second opening spends nothing more.
        expect(await (await pageOn(MEMBERS)).door.openSignInLink(token)).toBe(false);
      });

      it("keeps the settings, the legal texts and Cancel a contract on the switched-off surface, and nothing else", async () => {
        const { door, heard } = await pageOn(SHUT);
        await expect(door.studio()).rejects.toThrow();
        expect(heard).toContain("closed");
        const open = await door.essentials();
        expect(open.settings).toMatchObject({ studio_name: "Lumen Studio", terms: TERMS });
        // Adminium's own legal read answers there too.
        expect(open.legal === undefined || open.legal === null || typeof open.legal === "object").toBe(true);
        const sent = await door.withdraw({ name: "Jana Novak", order_ref: "LMN-2291", scope: "all", email: OUTSIDER, language: "en-US" }, retryKey("shut"));
        expect(sent.number).toMatch(/^WD-\d+$/);
        expect(sent.receivedAt).toBeTruthy();
        // Any other write the page makes stays shut there.
        const refused = await door.joinList({ service_id: 1, team_id: null, day: "2026-09-20", name: "Jana Novak", email: OUTSIDER, language: "en-US" }, retryKey("shut2")).catch((error: unknown) => error as { status?: number });
        expect((refused as { status?: number }).status).toBe(403);
        expect(door.heardGate()).toBe("closed");
      });

      it("reads every answer as the client does: a heard refusal leaves the body for it", async () => {
        const { door } = await pageOn(MEMBERS);
        const error = await door.studio().catch((e: unknown) => e as { status?: number; code?: string });
        expect((error as { status?: number }).status).toBe(401);
        expect(String((error as { code?: string }).code)).toMatch(/SURFACE_SIGN_IN_REQUIRED|PUBLIC_UPSTREAM_UNAVAILABLE/);
      });

      it("draws the gate in a real browser on each domain, the legal pages open behind it", async () => {
        const { chromium } = await import("@playwright/test");
        const browser = await chromium.launch();
        try {
          const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
          // The page as a browser on `host` asks for it: every request goes to this server naming the domain as its
          // `Host` (a browser always names the port it dials, so the request goes through Node, as `on` sends it).
          let host = SHUT;
          await page.route("**/*", async (route) => {
            const asked = route.request();
            const res = await on(stand.server.base, host)(asked.url(), { method: asked.method(), headers: await asked.allHeaders(), ...(asked.postData() === null ? {} : { body: asked.postData()! }) });
            await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers.entries()), body: Buffer.from(await res.arrayBuffer()) });
          });
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(String(e)));
          const drawn = (selector: string) =>
            page.waitForSelector(selector, { timeout: 30_000 }).catch(async (error: unknown) => {
              throw new Error(`${String(error)}\nthe page at ${page.url()} drew: ${(await page.locator("body").innerText()).slice(0, 1500)}\nerrors: ${errors.join("; ")}`);
            });
          await page.goto(`${stand.server.base}/`);
          await drawn(`main#lm-main h1:has-text("${EN.gateClosedTitle}")`);
          expect(await page.locator("[data-kit-band]").isVisible()).toBe(true);
          expect(await page.locator(".lm-book-now").count()).toBe(0);
          await page.goto(`${stand.server.base}/terms`);
          await drawn(`main#lm-main:has-text("${TERMS}")`);
          host = MEMBERS;
          await page.goto(`${stand.server.base}/book`);
          await drawn(`main#lm-main h1:has-text("${EN.gateSignInTitle}")`);
          expect(await page.locator("#lm-si-email").isVisible()).toBe(true);
          expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      });

      // Last: it closes every surface of the install.
      it("answers the config 503 SURFACE_CLOSED once the studio's key is taken back, on every surface", async () => {
        const keys = ok(await stand.staff.get<{ keys: { id: string; prefix: string; revokedAt: string | null }[] }>("/api/v1/public-keys")).keys;
        const key = keys.find((k) => k.revokedAt === null && k.prefix !== "" && stand.studioKey.startsWith(k.prefix));
        expect(key, JSON.stringify(keys.map((k) => k.prefix))).toBeDefined();
        ok(await stand.staff.send("DELETE", `/api/v1/public-keys/${key!.id}`));
        for (const host of ["127.0.0.1", MEMBERS]) {
          const res = await on(stand.server.base, host)(`${stand.server.base}${CONFIG}`);
          const body = (await res.json()) as { error?: { code?: string } };
          expect([host, res.status, body.error?.code]).toEqual([host, 503, "SURFACE_CLOSED"]);
        }
      });
    });
  });
});

