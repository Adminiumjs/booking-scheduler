/**
 * TWO STUDIOS ON ONE SERVER, ONE A RELEASE BEHIND (V9).
 *
 * On each engine: the app installed twice, on two databases of that engine,
 * both from the last release (0.2.2) with its sample; then one of them
 * updated in place to this build (packed as the release that ships it), the
 * other left on 0.2.2. What a page may offer each one is what that install's
 * own served config says it can take:
 *
 *   - each install keeps its own version, and both are handed this build's
 *     page (a server serves the newest build of an app's pages): so the page
 *     asks each install's config what it may send;
 *   - the updated install's public settings carry the studio's logo and
 *     accent; the other's don't, and this build's page reads that studio as
 *     Studio's own look, with nothing missing;
 *   - this build's page books a guest on both, the early-start tick sent
 *     because each install's door takes it, and only the columns each door
 *     takes;
 *   - the legal texts (Adminium 0.3.86; a booking's from 0.3.87): only the
 *     updated install's config says where a booking or a sale sends the
 *     version of the texts it showed; this build's page sends it there and
 *     nowhere else, and both studios still take a booking, a gift card and a
 *     pack through it;
 *   - the theme layer (the owner's skin pane): the update adds its columns
 *     empty, so the updated studio's page draws as it did; what the pane saves
 *     reaches the page, held and checked; the studio a release behind has none
 *     of the columns, so the pane offers and writes none, and the page reads
 *     no theme at all;
 *   - a studio's own skin is worn only by the install whose build speaks the
 *     contract it was written for: attached to the one on 0.2.2, it is never
 *     handed out, and Studio says why.
 *
 * It runs with `CONTRACT=1` where a built Adminium is, and after
 * `npm run build:surface`.
 */
import { execFileSync } from "node:child_process";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LumenDoor, type BookingValues, type Served } from "../customer/door.ts";
import { brandCss, brandOf } from "../customer/brand.ts";
import { servedLegalOf } from "../customer/legal-texts.ts";
import { LOOKS } from "../customer/skins/looks.ts";
import { announcementOf, contactLinesOf, footerLinksOf, HOME_SECTIONS, NEW_THEME_COLUMNS, ownerThemeOf, shownSections } from "../customer/theme.ts";
import { draftOf, saveOf, takes, withSkin } from "../desk/skin.ts";
import { ADMINIUM_REPO, addOnBundle, addSample, appBundle, boot, Caller, ENGINES, missing, missingAddOn, ok, PORTS_PER_ENGINE, skinBundle, solve, until, type Engine, type Server } from "./harness.ts";
import { MANIFEST_TEXT } from "./release.ts";
import { ADD_ONS, ADMIN, CLOCK, dbName, inbox, isCodeMail, num, retryKey, sampleBeforeTold, type Row } from "./stand.ts";

const REPO = fileURLToPath(new URL("../..", import.meta.url));
const built = existsSync(join(REPO, "dist-surface", "bookings", "customer", "skin-contract.json"));
const why = missing() ?? ADD_ONS.map((key) => missingAddOn(key)).find((reason) => reason !== null) ?? (built ? null : "no built customer surface (npm run build:surface)");
if (why !== null && process.env["ADMINIUM_REQUIRE_CONTRACT"] === "1") throw new Error(`the two-install contract must run here, and cannot: ${why}`);
const PORT_BASE = Number(process.env["CONTRACT_PORT_BASE"] ?? 5310) + 270;

/** The last release, as it shipped (the commit `v0.2.2` names). */
const RELEASED = "0.2.2";
const releasedManifest = () => execFileSync("git", ["-C", REPO, "show", "470d126:manifest.json"], { encoding: "utf8", maxBuffer: 16_000_000 });
/** This build, as the release that ships it. */
const NEXT = (JSON.parse(MANIFEST_TEXT) as { version: string }).version;

const pdt = (day: string, time: string) => new Date(`${day}T${time}:00-07:00`).toISOString();
/** The updated studio's legal texts, published in Studio as its version 1. */
const TEXTS = { legal_notice: "Next Studio LLC", privacy: "Our privacy notice.", terms: "Our terms, version one.", withdrawal_info: "How to withdraw." };

/** A database of its own on the engine's server, for the second studio (Postgres and MySQL; SQLite takes a file). */
async function makeDatabase(engine: Engine, name: string): Promise<string> {
  const load = createRequire(join(ADMINIUM_REPO, "apps", "e2e", "package.json"));
  const url = new URL(engine === "postgres" ? process.env["TEST_POSTGRES_URL"]! : process.env["TEST_MYSQL_URL"]!);
  if (engine === "postgres") {
    const pg = load("pg") as { Client: new (o: { connectionString: string }) => { connect(): Promise<void>; query(sql: string): Promise<unknown>; end(): Promise<void> } };
    const admin = new pg.Client({ connectionString: url.toString() });
    await admin.connect();
    try {
      await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await admin.query(`CREATE DATABASE ${name}`);
    } finally {
      await admin.end();
    }
  } else {
    const mysql = load("mysql2/promise") as { createConnection(o: { uri: string }): Promise<{ query(sql: string): Promise<unknown>; end(): Promise<void> }> };
    const admin = await mysql.createConnection({ uri: url.toString() });
    try {
      await admin.query(`DROP DATABASE IF EXISTS \`${name}\``);
      await admin.query(`CREATE DATABASE \`${name}\``);
    } finally {
      await admin.end();
    }
  }
  url.pathname = `/${name}`;
  return url.toString();
}

describe.skipIf(why !== null)(`two studios on one server, one a release behind${why === null ? "" : ` — skipped: ${why}`}`, () => {
  ENGINES.forEach(([engine, available], index) => {
    describe.skipIf(!available)(`on ${engine}`, () => {
      let server: Server;
      let staff: Caller;
      const db: Record<"next" | "last", string> = { next: "", last: "" };
      /** Each studio's database, by name: the server's own (Postgres, MySQL) or a file (SQLite), and one more. */
      const named: Record<"next" | "last", string> = { next: engine === "sqlite" ? "studio-next" : "northwind", last: "studio-last" };
      const mount: Record<"next" | "last", string> = { next: "", last: "" };

      /** The install's own served config, as its pages read it, and this build's door on it (a fresh tab). */
      const served = async (which: "next" | "last", caller = new Caller(server.base)): Promise<Served & Row> => ok(await caller.get<Served & Row>(`${mount[which]}surface-config.json`));
      /** What each create sent, by the door's ref: what the page offered the install. */
      const sent: { ref: string; values: Row }[] = [];
      const doorOn = async (which: "next" | "last", rehearsing = false) => {
        const doc = await served(which, rehearsing ? staff : new Caller(server.base));
        const fetcher: typeof fetch = (input, init) => {
          const headers = new Headers(init?.headers);
          headers.set("origin", server.base);
          if (rehearsing) headers.set("cookie", staff.cookies);
          if (init?.method === "POST" && typeof init.body === "string" && /\/public\/records\/[^/]+$/.test(new URL(String(input)).pathname)) {
            const body = JSON.parse(init.body) as { values?: Row };
            if (body.values !== undefined) sent.push({ ref: new URL(String(input)).pathname.split("/").pop()!, values: body.values });
          }
          return fetch(input, { ...init, headers });
        };
        // The page reads the config's `legal` as `CustomerApp.tsx` does: absent for an install not yet updated.
        const legal = servedLegalOf(doc["legal"]);
        const rehearsal = (doc as { rehearsal?: { csrfToken?: string } }).rehearsal?.csrfToken;
        return new LumenDoor(
          {
            baseUrl: server.base,
            publishableKey: doc.publishableKey,
            ...(doc.publicKeys === undefined ? {} : { publicKeys: doc.publicKeys }),
            ...(doc.tables === undefined ? {} : { tables: doc.tables }),
            ...(doc.addOns === undefined ? {} : { addOns: doc.addOns }),
            ...(legal === null ? {} : { legal }),
            ...(rehearsing && rehearsal !== undefined ? { rehearsalToken: rehearsal } : {}),
          },
          { fetch: fetcher },
        );
      };
      /** Studio › Legal texts of one install, as its owner writes it. */
      const studioOf = (which: "next" | "last") => `?connectionId=${encodeURIComponent(db[which])}`;
      const data = (which: "next" | "last", table: string) => `/api/v1/data/${db[which]}/${encodeURIComponent(`bookings_${table}`)}`;

      beforeAll(async () => {
        server = await boot(engine as Engine, PORT_BASE + index * PORTS_PER_ENGINE, CLOCK - 60_000, { database: dbName("multi", engine) });
        staff = new Caller(server.base, { origin: server.base });
        await staff.signIn(ADMIN.email, ADMIN.password);
        // Two databases of this engine: the server's own and one more (SQLite: two files).
        const connect = async (name: string, dsn: string) => ok(await staff.post<{ id: string }>("/api/v1/connections", { name, engine, dsn }), 201).id;
        if (engine === "sqlite") {
          for (const which of ["next", "last"] as const) {
            const file = join(tmpdir(), `${dbName(`multi_${which}`, engine)}-${String(PORT_BASE)}.db`);
            rmSync(file, { force: true });
            writeFileSync(file, "");
            db[which] = await connect(named[which], `sqlite:${file}`);
          }
        } else {
          db.next = ok(await staff.get<{ connections: { id: string; name: string }[] }>("/api/v1/connections")).connections.find((c) => c.name === "northwind")!.id;
          db.last = await connect(named.last, await makeDatabase(engine as Engine, dbName("multi_last", engine)));
        }
        const addOns = ADD_ONS.map((key) => addOnBundle(key));
        for (const addOn of addOns) ok(await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(addOn.integrity)}`, addOn.buffer));
        // Both studios on the last release, each with Lumen Studio's sample.
        // The release installs with the sample as it shipped: this build's names columns it has not.
        const released = appBundle({ manifest: releasedManifest(), sample: sampleBeforeTold() });
        expect(released.version).toBe(RELEASED);
        ok(await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(released.integrity)}`, released.buffer));
        for (const which of ["next", "last"] as const) {
          ok(await staff.patch(`/api/v1/connections/${db[which]}`, { timezone: "America/Los_Angeles", currency: "USD" }));
          const body = { key: "bookings", version: RELEASED, connectionId: db[which] };
          const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", body)).plan;
          if (!plan.installable) throw new Error(`not installable: ${JSON.stringify(plan).slice(0, 2000)}`);
          ok(await staff.post("/api/v1/apps/install", { ...body, planChecksum: plan.checksum, addOns: addOns.map((a) => ({ key: a.key, version: a.version })) }));
          await server.setClock(CLOCK, true);
          await addSample(staff, "bookings", db[which]);
          await server.setClock(CLOCK);
        }
        ok(await staff.put("/api/v1/public-api", { enabled: true }));
        ok(await staff.put("/api/v1/settings/email", { publicOrigin: server.base }));
        const apps = ok(await staff.get<{ apps: { key: string; slug?: string; connectionName?: string | null }[] }>("/api/v1/apps")).apps.filter((a) => a.key === "bookings");
        for (const which of ["next", "last"] as const) {
          const slug = apps.find((a) => a.connectionName === named[which])?.slug ?? "";
          mount[which] = slug === "" ? "/apps/bookings/customer/" : `/apps/bookings/${slug}/customer/`;
        }
        expect(mount.next).not.toBe(mount.last);
        // One studio takes this build; the other stays on the release.
        const next = appBundle({ manifest: MANIFEST_TEXT, built: true });
        expect(next.version).toBe(NEXT);
        ok(await staff.post(`/api/v1/apps/upload?expectedSha512=${encodeURIComponent(next.integrity)}`, next.buffer));
        const plan = ok(await staff.post<{ plan: { checksum: string; installable: boolean } }>("/api/v1/apps/plan", { key: "bookings", version: NEXT, connectionId: db.next })).plan;
        expect(plan.installable, JSON.stringify(plan).slice(0, 2000)).toBe(true);
        const updated = ok(await staff.post<{ from: string; to: string }>(`/api/v1/apps/bookings/update?connectionId=${encodeURIComponent(db.next)}`, { planChecksum: plan.checksum, publicAccess: true, publicWider: true, roleGrants: true, roleTables: true }));
        expect([updated.from, updated.to]).toEqual([RELEASED, NEXT]);
        // The updated studio's owner publishes its legal texts in Studio: version 1.
        for (const [kind, body] of Object.entries(TEXTS)) ok(await staff.put(`/api/v1/legal/apps/bookings/drafts/${kind}${studioOf("next")}`, { body }));
        expect(ok(await staff.post<{ data: { number: number } }>(`/api/v1/legal/apps/bookings/publish${studioOf("next")}`, { expect: 1 })).data.number).toBe(1);
      }, 900_000);

      afterAll(async () => {
        await server?.stop();
      });

      it("keeps each studio on its own version, and hands both this build's page: why the page asks each config", async () => {
        const apps = ok(await staff.get<{ apps: { key: string; version: string; connectionName?: string | null }[] }>("/api/v1/apps")).apps.filter((a) => a.key === "bookings");
        expect(apps.map((a) => [a.connectionName, a.version]).sort()).toEqual(
          [
            [named.next, NEXT],
            [named.last, RELEASED],
          ].sort(),
        );
        // The server keeps one build of an app's pages, the newest it has: the studio a release behind is handed this
        // build's page and its skin contract too (the release here was packed with a stand-in page). So the page may
        // send only what each install's own config says its doors take.
        const page = async (which: "next" | "last", path: string) => (await fetch(`${server.base}${mount[which]}${path}`)).text();
        for (const which of ["next", "last"] as const) {
          expect(await page(which, ""), which).not.toContain('data-app="bookings-customer"');
          expect((JSON.parse(await page(which, "skin-contract.json")) as Row)["contract"], which).toBe("1.4");
        }
      });

      it("offers each studio's pages only what its own install can take", async () => {
        const settingsOf = async (which: "next" | "last") => {
          const doc = await served(which) as Served & Row;
          const config = ok(await new Caller(server.base, { origin: server.base, authorization: `Bearer ${doc.publishableKey}` }).get<{ data?: { refs?: Record<string, { columns?: string[]; readable?: string[]; writable: string[]; actions: string[] }> } }>("/api/v1/public/config"));
          return { doc: doc as Row, refs: config.data?.refs ?? {} };
        };
        const next = await settingsOf("next");
        const last = await settingsOf("last");
        // The settings' readable columns, by name (the ref's `expose`, or `columns`/`readable` where a version says so).
        const columnsOf = (refs: Record<string, { columns?: string[]; readable?: string[]; expose?: string[] }>) => {
          const ref = refs["bookings_settings"] ?? {};
          return [...(ref.expose ?? []), ...(ref.columns ?? []), ...(ref.readable ?? [])];
        };
        expect(columnsOf(last.refs)).toContain("studio_name");
        for (const column of ["logo", "accent", "accent_dark", "skin", ...NEW_THEME_COLUMNS]) {
          expect(columnsOf(next.refs), column).toContain(column);
          expect(columnsOf(last.refs), column).not.toContain(column);
        }
        // Each install's booking doors: both take the early-start tick (0.2.2's word); the updated one has the members' too.
        for (const [{ refs }, doors] of [[next, 4], [last, 3]] as const) {
          const creates = Object.entries(refs).filter(([ref, e]) => ref.startsWith("bookings_bookings") && e.actions.includes("create"));
          expect(creates.length).toBe(doors);
          expect(creates.every(([, e]) => e.writable.includes("early_start"))).toBe(true);
        }
        // This build's page reads the studio a release behind as Studio's own look, with nothing missing.
        const rows = await (await doorOn("last")).studio();
        expect(rows.settings["studio_name"]).toBe("Lumen Studio");
        expect([rows.settings["logo"], rows.settings["accent"], rows.settings["accent_dark"], rows.settings["skin"]]).toEqual([undefined, undefined, undefined, undefined]);
        // …and with no theme over it: no colour, face or corner, the home page's own sections, no announcement, no
        // footer lines of its own (the theme layer, 0.2.3).
        for (const column of NEW_THEME_COLUMNS) expect(rows.settings, column).not.toHaveProperty(column);
        expect(Object.values(ownerThemeOf(rows.settings)).every((v) => v === null)).toBe(true);
        expect([shownSections(rows.settings["home_sections"]), announcementOf(rows.settings), contactLinesOf(rows.settings["footer_contact"])]).toEqual([[...HOME_SECTIONS], null, []]);
        expect(rows.services.length).toBe(12);
        const fresh = await (await doorOn("next")).studio();
        expect(fresh.services.length).toBe(12);
        expect("accent" in fresh.settings).toBe(true);

        // The legal texts: only the updated install's config says where a create sends the version it showed, and only
        // its doors write it. The studio a release behind keeps no texts with Adminium: the page reads its settings.
        expect(servedLegalOf(next.doc["legal"])?.legalVersion).toEqual({ bookings: "legal_version", purchases: "legal_version" });
        expect(next.doc["legal"]).toMatchObject({ version: 1 });
        expect(last.doc["legal"] ?? null).toBeNull();
        const creates = (refs: typeof next.refs, table: string) => Object.entries(refs).filter(([ref, e]) => new RegExp(`^bookings_${table}(_(claimed|verified|\\d).*)?$`).test(ref) && e.actions.includes("create"));
        // The updated install has the members' booking door too.
        for (const [{ refs }, doors] of [[next, 4], [last, 3]] as const) expect([creates(refs, "bookings").length, creates(refs, "purchases").length]).toEqual([doors, 2]);
        for (const table of ["bookings", "purchases"]) {
          expect(creates(next.refs, table).every(([, e]) => e.writable.includes("legal_version")), table).toBe(true);
          expect(creates(last.refs, table).some(([, e]) => e.writable.includes("legal_version")), table).toBe(false);
        }
        expect(fresh.legal).toMatchObject({ version: 1, texts: TEXTS });
        // The studio a release behind keeps no texts with Adminium: nothing published, and the page reads its settings.
        expect(rows.legal).toEqual({ version: null, texts: {}, identity: null });
      });

      it("adds the theme layer empty on the update, so the page draws as it did, then serves the owner's theme as the pane saves it", async () => {
        const settingsRow = async (which: "next" | "last") => ok(await staff.get<{ data: Row[] }>(`${data(which, "settings")}?limit=1`)).data[0]!;
        // The update from 0.2.2 added every column empty: the guest's page reads no theme at all.
        const before = await settingsRow("next");
        for (const column of NEW_THEME_COLUMNS) expect(before[column] ?? null, column).toBeNull();
        const shown = (await (await doorOn("next")).studio()).settings;
        expect(brandCss(brandOf(shown, null).theme, LOOKS.studio)).toBeNull();
        expect([shownSections(shown["home_sections"]), announcementOf(shown), footerLinksOf(shown["footer_links"])]).toEqual([[...HOME_SECTIONS], null, []]);

        // The owner's skin pane (the desk's Settings › Skin) saves what changed, only what the install's row has.
        const pane = draftOf(before);
        const values = saveOf(
          {
            ...withSkin(pane, "arch"),
            colours: { ...pane.colours, bg: { light: "#333333", dark: "" }, accent2: { light: "#ffe14d", dark: "" } },
            headingFace: "instrument-serif",
            shape: "round",
            sections: [...pane.sections].reverse().map((s) => (s.section === "team" ? { ...s, shown: false } : s)),
            annText: "Gift cards for any service.",
            annLinkKind: "gift-cards",
            annLabel: "Gift cards",
            contact: ["Ring the bell twice"],
            links: [{ network: "Instagram", url: "https://instagram.com/lumen" }],
          },
          pane,
          takes(before),
        );
        ok(await staff.patch(`${data("next", "settings")}/${String(before["id"])}`, { values }));
        // A footer link nobody could draw, written past the pane on the dashboard's form: kept, never shown.
        const saved = await settingsRow("next");
        ok(await staff.patch(`${data("next", "settings")}/${String(saved["id"])}`, { values: { footer_links: `${String(saved["footer_links"])}\nFacebook javascript:alert(1)` } }));

        const studio = (await (await doorOn("next")).studio()).settings;
        expect(studio["skin"]).toBe("arch");
        const css = brandCss(brandOf(studio, null).theme, LOOKS.arch)!;
        // The dark grey page is held: Arch's words read on what is drawn, never the grey typed.
        expect(css).not.toContain("--bg: #333333");
        expect(css).toMatch(/--bg: #[0-9a-f]{6}/);
        expect(css).toContain('--font-heading: "Instrument Serif"');
        expect(css).toContain("--radius-card: 24px");
        expect(shownSections(studio["home_sections"])).toEqual(["reviews", "visit", "services", "hero"]);
        expect(announcementOf(studio)).toEqual({ text: "Gift cards for any service.", link: { label: "Gift cards", to: "gift-cards" } });
        expect([contactLinesOf(studio["footer_contact"]), footerLinksOf(studio["footer_links"])]).toEqual([["Ring the bell twice"], [{ network: "Instagram", to: "https://instagram.com/lumen" }]]);

        // The studio a release behind: its desk (this build's too) offers nothing of the theme layer, and writes none.
        const old = await settingsRow("last");
        expect([...takes(old)]).toEqual([]);
        expect(saveOf({ ...draftOf(old), skin: "arch", annText: "x" }, draftOf(old), takes(old))).toEqual({});
        const refused = await staff.patch(`${data("last", "settings")}/${String(old["id"])}`, { values: { announcement_text: "Not here" } });
        expect(refused.status).toBeGreaterThanOrEqual(400);
      }, 120_000);

      it("books a guest through this build's page on both, sending only what each door takes", async () => {
        for (const which of ["next", "last"] as const) {
          const door = await doorOn(which);
          expect(await door.takesTick("studio"), which).toBe(true);
          const services = (await door.studio()).services;
          const gel = services.find((s) => s["name"] === "Gel Manicure")!;
          // The first time the studio has free with anyone, as the page offers it.
          const free = (await door.times(String(gel["id"]), null, "2026-09-17")).find((slot) => slot.state === "free");
          expect(free, which).toBeTruthy();
          const made = await door.book(
            "studio",
            { service_id: gel["id"], starts_at: pdt("2026-09-17", free!.time), name: `Two ${which}`, email: `two.${which}.${engine}@lumen-guests.dev`, language: "en-US", channel: "page", early: true } satisfies BookingValues,
            retryKey(`two-${which}`),
          );
          expect(made.row["state"], which).toBe("booked");
          const row = ok(await staff.get<{ data: Row }>(`${data(which, "bookings")}/${String(made.row["id"])}`)).data;
          expect([row["name"], [true, 1, "1"].includes(row["early_start"] as never)], which).toEqual([`Two ${which}`, true]);
          // The version the page showed goes with the booking only where the install's config names the table: the
          // updated studio keeps it; the studio a release behind would refuse a column it does not know, and gets none.
          const asked = sent.filter((one) => one.values["name"] === `Two ${which}`);
          expect(asked.length, which).toBeGreaterThan(0);
          if (which === "next") {
            expect(asked.at(-1)!.values["legal_version"], which).toBe("1");
            expect(String(row["legal_version"]), which).toMatch(/^lgv_/);
            expect(Date.parse(String(row["terms_accepted_at"])), which).not.toBeNaN();
          } else {
            for (const one of asked) expect(one.values, which).not.toHaveProperty("legal_version");
            expect(row, which).not.toHaveProperty("legal_version");
          }
        }
        // Each studio's booking is in its own database only.
        const names = async (which: "next" | "last") => ok(await staff.get<{ data: Row[] }>(`${data(which, "bookings")}?limit=200`)).data.map((b) => b["name"]);
        expect(await names("next")).not.toContain("Two last");
        expect(await names("last")).not.toContain("Two next");
      }, 180_000);

      it("sells a gift card and a pack through this build's page on both, the version sent only where it is taken", async () => {
        // Payments on for both studios, rehearsed by their operator: the pay page takes the demo service.
        for (const which of ["next", "last"] as const) {
          const settings = ok(await staff.get<{ data: Row[] }>(`${data(which, "settings")}?limit=1`)).data[0]!;
          ok(await staff.patch(`${data(which, "settings")}/${String(settings["id"])}`, { values: { online_payments: "on" } }));
          ok(await staff.post("/api/v1/payments/apps/switch", { connectionId: db[which], appKey: "bookings", enabled: true }));
        }
        ok(await staff.put("/api/v1/payments/rehearsal", { on: true }));
        const payDemo = async (payUrl: string) => {
          const token = new URL(payUrl, server.base).pathname.split("/").pop()!;
          const challenge = ok(await staff.get<{ id: string; salt: string; difficulty: number }>(`/pay/api/${token}/challenge`));
          const started = ok(await staff.post<{ url?: string }>(`/pay/api/${token}/checkout`, { source: "demo" }, { "x-adminium-proof": `${challenge.id}.${solve(challenge.salt, challenge.difficulty)}` }));
          const attempt = new URL(started.url!, server.base).pathname.split("/").pop()!;
          const done = ok(await staff.post<{ back: string }>(`/pay/api/demo/${attempt}`, { action: "succeeds" }));
          ok(await staff.get(`/pay/api/back/${done.back.split("/").pop()!.split("?")[0]!}`));
        };
        for (const which of ["next", "last"] as const) {
          // A gift card, to anyone.
          const door = await doorOn(which, true);
          const amount = ok(await staff.get<{ data: Row[] }>(`${data(which, "gift_amounts")}?limit=50`)).data.find((a) => num(a["amount"]) === 50)!;
          const card = await door.buyCard({ gift_amount_id: amount["id"], to_name: `Gift ${which}`, to_email: `gift.${which}.${engine}@lumen-guests.dev` }, { buyer_name: `Giver ${which}`, buyer_email: `giver.${which}.${engine}@lumen-guests.dev`, language: "en-US" }, retryKey(`card-${which}`));
          await payDemo(card.payUrl ?? (await door.payPurchase(card.row["id"])));
          const sale = await until(async () => {
            const row = ok(await staff.get<{ data: Row }>(`${data(which, "purchases")}/${String(card.row["id"])}`)).data;
            return row["state"] === "paid" ? row : undefined;
          }, `${which}'s gift card paid`, 60_000);
          // A pack, signed in: the guest who booked above asks for a code and buys one.
          const email = `two.${which}.${engine}@lumen-guests.dev`;
          const buyer = await doorOn(which, true);
          const before = (await inbox(server)).length;
          await buyer.requestSignIn(email, "en-US");
          const mail = await until(async () => (await inbox(server)).slice(before).find((m) => m.to.includes(email) && isCodeMail(m)), `${which}'s sign-in code`, 60_000);
          expect((await buyer.verifySignIn(email, /\b(\d{6})\b/.exec(mail.text)![1]!)).ok, which).toBe(true);
          const product = ok(await staff.get<{ data: Row[] }>(`${data(which, "pack_products")}?limit=50`)).data[0]!;
          const pack = await buyer.buyPack(String(product["id"]), { buyer_name: `Two ${which}`, buyer_email: email, language: "en-US" }, retryKey(`pack-${which}`));
          await payDemo(pack.payUrl ?? (await buyer.payPurchase(pack.row["id"])));
          const packSale = await until(async () => {
            const row = ok(await staff.get<{ data: Row }>(`${data(which, "purchases")}/${String(pack.row["id"])}`)).data;
            return row["state"] === "paid" ? row : undefined;
          }, `${which}'s pack paid`, 60_000);
          const of = (name: string) => sent.filter((one) => /^bookings_purchases(_(claimed|verified|\d).*)?$/.test(one.ref) && one.values["buyer_name"] === name);
          expect([of(`Giver ${which}`).length > 0, of(`Two ${which}`).length > 0], which).toEqual([true, true]);
          for (const [one, row] of [
            [of(`Giver ${which}`).at(-1)!, sale],
            [of(`Two ${which}`).at(-1)!, packSale],
          ] as const) {
            if (which === "next") {
              expect(one.values["legal_version"], which).toBe("1");
              expect(String(row["legal_version"]), which).toMatch(/^lgv_/);
            } else {
              expect(one.values, which).not.toHaveProperty("legal_version");
              expect(row, which).not.toHaveProperty("legal_version");
            }
          }
        }
        ok(await staff.put("/api/v1/payments/rehearsal", { on: false }));
      }, 300_000);

      it("hands a studio's own skin only to the install whose build speaks its contract", async () => {
        const rename = (key: string, name: string) => (files: Record<string, Buffer>) => {
          for (const [path, field] of [["manifest.json", "key"], ["skin.json", "name"]] as const) {
            const doc = JSON.parse((files[path] as Buffer).toString("utf8")) as Row;
            doc[field] = field === "key" ? key : name;
            if (path === "manifest.json") doc["name"] = name;
            files[path] = Buffer.from(JSON.stringify(doc));
          }
        };
        for (const [which, key] of [
          ["next", "local-next-skin"],
          ["last", "local-last-skin"],
        ] as const) {
          const skin = skinBundle("skins/fernlight", rename(key, which));
          ok(await staff.post(`/api/v1/add-ons/upload?expectedSha512=${encodeURIComponent(skin.integrity)}`, skin.buffer));
          const attached = await staff.post("/api/v1/add-ons", { key, version: "1.0.0", attachTo: ["bookings"], connectionId: db[which] });
          if (which === "next") ok(attached);
          // The release speaks no contract: refused at attach, or attached and never handed out.
          if (which === "last" && attached.status === 422) continue;
          const state = ok(await staff.get<{ shops: { wears: boolean; problems: { message: string }[] }[] }>(`/api/v1/add-ons/${key}/skin`));
          expect(state.shops[0]?.wears, which).toBe(which === "next");
        }
        expect(((await served("next")) as { skin?: { key: string } }).skin?.key).toBe("local-next-skin");
        expect(((await served("last")) as { skin?: unknown }).skin).toBeUndefined();
      }, 120_000);
    });
  });
});
