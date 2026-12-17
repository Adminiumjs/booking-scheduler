/**
 * THE GUEST PAGES' SKIN CONTRACT, HELD.
 *
 *  - `public/skin-contract.json` is a contract the kit reads, and it says what
 *    the page's own code does: the same slots, hosts, required hosts, routes,
 *    rules slots, words and icons as `props.ts`, `hosts.tsx`, `slot.tsx` and
 *    the icon set (the kit's conformance check).
 *  - Its screens are the page's router's (`route.ts`), never the manifest's
 *    routes: each is a rules screen or free on purpose, and a screen nobody
 *    names is a rules screen.
 *  - Each slot's props are the ones the page gives, and the two items a list
 *    reuses (a service's card, a review's card) are built with exactly the
 *    contract's fields.
 *  - It takes the studio's Landing pages in the site page format (1.3, kit
 *    1.3), and changes nothing else: a skin for an older minor fits as it is.
 *  - A minor only adds: every released contract in `skin-contracts/` stays
 *    additive to the current one (the kit's `assertAdditive`), and the
 *    current one is released as it is.
 *  - The manifest says the contract the customer build speaks.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { contractProblems, parseContract, screenKindOf, type PropSpec, type SkinContract } from "@adminiumjs/skin-kit";
import { assertAdditive, checkSkin, contractConformance, diffContracts } from "@adminiumjs/skin-kit/testing";
import { describe, expect, it } from "vitest";

import { makeDemo } from "../../demo/adminium.ts";
import { buildManifest, SKIN_CONTRACT } from "../../manifest/build.ts";
import { studioOf } from "../app.tsx";
import { ICON_NAMES, iconName } from "../parts.tsx";
import { routeOf, SCREENS } from "../route.ts";
import { EN, say, type T } from "../words/index.ts";
import { FREE_SCREENS, HOST_IDS, REQUIRED_HOSTS, REUSABLE, RULES_SLOTS, SLOT_HOSTS, SLOT_IDS, SLOT_PROPS } from "./props.ts";
import { FIXED_ROUTES, pathOfRoute } from "./routes.ts";
import { WORDS } from "./slot.tsx";

const root = join(__dirname, "..", "..", "..");
const read = (path: string): unknown => JSON.parse(readFileSync(join(root, path), "utf8"));
const contract = read("public/skin-contract.json") as SkinContract;
const kebab = (v: string) => v.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const t: T = (word, params) => say(EN, "en-US", word, params);

/** The field names of an object prop, sorted. */
const fieldsOf = (spec: PropSpec | undefined): string[] => Object.keys(spec?.props ?? {}).sort();

describe("the guest pages' skin contract", () => {
  it("is a contract the kit reads", () => {
    expect(contractProblems(contract)).toEqual([]);
    const parsed = parseContract(contract);
    expect([parsed.app, parsed.contract, parsed.kit]).toEqual(["bookings", "1.4", "1.3"]);
  });

  it("names what the page's own code draws (the kit's conformance check)", () => {
    expect(
      contractConformance(contract, {
        slots: SLOT_IDS,
        hosts: HOST_IDS,
        slotHosts: SLOT_HOSTS as Record<string, readonly string[]>,
        rulesSlots: RULES_SLOTS,
        routes: FIXED_ROUTES,
        icons: ICON_NAMES,
        words: Object.fromEntries(SLOT_IDS.map((id) => [id, Object.keys(WORDS[id](t))])),
        views: SCREENS.map(kebab),
        free: FREE_SCREENS.map(kebab),
      }),
    ).toEqual([]);
    // Every icon the contract lists is one the page draws, and the reverse.
    expect([...(contract.icons ?? [])].sort()).toEqual([...ICON_NAMES].sort());
    expect(Object.values(contract.slots).flatMap((s) => s.requiredHosts ?? [])).toEqual(REQUIRED_HOSTS);
    expect(Object.keys(contract.slots).filter((id) => contract.slots[id]?.reusable === true)).toEqual([...REUSABLE]);
  });

  it("takes its screens from the page's router, and calls every screen but home, reviews, help and the pages a rules screen", () => {
    // The router's screens, not the manifest's routes: the manifest names `giftCard` twice and never the 404.
    expect(SCREENS).toContain("notFound");
    expect(SCREENS).toContain("expired");
    expect([...contract.screens.rules, ...FREE_SCREENS].sort()).toEqual(SCREENS.map(kebab).sort());
    expect(contract.screens.bare).toEqual([]);
    for (const screen of SCREENS) expect(screenKindOf(contract, kebab(screen), FREE_SCREENS), screen).toBe((FREE_SCREENS as readonly string[]).includes(screen) ? "free" : "rules");
    // A screen added later and named nowhere keeps the page's own faces until it is called free.
    expect(screenKindOf(contract, "something-new", FREE_SCREENS)).toBe("rules");
  });

  it("resolves every route it lists to the page's own path, and a service's booking by its id", () => {
    for (const route of contract.routes) expect(pathOfRoute(route), route).toMatch(/^\//);
    expect(pathOfRoute("book:cut")).toBe("/book?service=cut");
    // The legal pages and "Cancel a contract" are routes a footer may repeat, never screens a skin dresses.
    for (const legal of ["privacy", "terms", "legal-notice", "withdrawal", "withdraw"]) {
      expect(contract.routes).toContain(legal);
      expect(contract.screens.rules).toContain(legal);
    }
  });

  it("gives each slot exactly the props the page gives it", () => {
    for (const id of SLOT_IDS) expect(Object.keys(contract.slots[id]?.props ?? {}).sort(), id).toEqual([...SLOT_PROPS[id]].sort());
    // A list a reused card draws is the card's own item, field for field (the kit's sameSpec).
    const services = contract.slots["home.services"]!.props["groups"]!.of!.props!["items"]!.of;
    expect(services).toEqual(contract.slots["service.card"]!.props["item"]);
    expect(contract.slots["home.reviews"]!.props["items"]!.of).toEqual(contract.slots["review.card"]!.props["item"]);
    // No prop is a bare number: a count of stars is its digit, a bar's share a figure.
    expect(contract.slots["home.reviews"]!.props["rating"]).toEqual({ kind: "text" });
    expect(contract.slots["home.reviews"]!.props["bars"]!.of!.props).toEqual({ stars: { kind: "text" }, count: { kind: "figure" }, share: { kind: "figure" } });
    expect(contract.slots["service.card"]!.props["item"]!.props!["duration"]).toEqual({ kind: "figure" });
    // The visit's e-mail and directions are links the page checked; the hero sets one word apart.
    expect(contract.slots["home.visit"]!.props["email"]).toEqual({ kind: "target", optional: true });
    expect(contract.slots["home.visit"]!.props["directions"]).toEqual({ kind: "target" });
    expect(contract.slots["home.hero"]!.props["emphasis"]).toEqual({ kind: "text", optional: true });
    // A team member's tint is Studio's: no kit kind holds a colour.
    expect(fieldsOf(contract.slots["home.team"]!.props["people"]!.of)).toEqual(["does", "initials", "name", "role"]);
  });

  it("builds a service's card and a review's card with exactly the contract's fields", async () => {
    const { reviewItem, serviceItem } = await import("./points.tsx");
    const demo = makeDemo();
    const studio = studioOf(demo.guest.rows());
    const clock = { locale: "en-US", timezone: studio.rows.timezone ?? "America/Los_Angeles", currency: studio.rows.currency ?? "USD" };
    const service = serviceItem(studio.services[0]!, "scissors", { studio, clock, t });
    expect(Object.keys(service).sort()).toEqual(fieldsOf(contract.slots["service.card"]!.props["item"]));
    expect(service.to).toBe(`book:${studio.services[0]!.id}`);
    const page = await demo.guest.reviews(3);
    const review = reviewItem(page!.list[0]!, { clock, t, studio }, "home");
    expect(Object.keys(review).sort()).toEqual(fieldsOf(contract.slots["review.card"]!.props["item"]));
    expect(review.stars).toMatch(/^[1-5]$/);
    expect(contract.slots["review.card"]!.props["item"]!.props!["where"]).toEqual({ kind: "enum", values: ["home", "list"] });
    // A category's icon is the studio's own word: a slot is only ever given one the page draws.
    expect([iconName("scissors"), iconName("not-an-icon"), iconName("toString"), iconName(null)]).toEqual(["scissors", "sparkles", "sparkles", "sparkles"]);
  });

  it("keeps the legal band and the main content guarded, never a slot or a host", () => {
    expect(contract.guards).toEqual(["[data-kit-band]", "main#lm-main"]);
    expect(Object.keys(contract.slots)).not.toContain("legal");
    expect(Object.keys(contract.hosts)).not.toContain("legal");
  });

  it("adds the announcement and the footer's own lines in 1.1, and draws neither on a rules screen nor in a frame from a skin", () => {
    // One line of the studio's words and its checked link; a package's drawing of it never on a rules screen.
    expect(contract.slots["announcement"]?.props).toEqual({ text: { kind: "text" }, link: { kind: "object", props: { label: { kind: "text" }, to: { kind: "target" } }, optional: true } });
    expect(contract.slots["announcement"]?.words).toEqual(["label"]);
    expect(contract.rulesSlots).toEqual(["header", "footer"]);
    expect(contract.slots["footer"]!.props["contact"]).toEqual({ kind: "list", of: { kind: "text" }, optional: true });
    expect(contract.slots["footer"]!.props["social"]!.of!.props!["to"]).toEqual({ kind: "target" });
    // 1.0, as released, has neither: a package written for it keeps working (the kit's additive check, below).
    const released = read("skin-contracts/1.0.json") as SkinContract;
    expect(Object.keys(released.slots)).not.toContain("announcement");
    expect(Object.keys(released.slots["footer"]!.props)).not.toContain("contact");
  });

  it("shows pages at /pages/, in the site format kit 1.3 reads, and resolves a page's route id to its own address", () => {
    expect(parseContract(contract).pages).toEqual({ prefix: "/pages/", format: 2 });
    expect(contract.kit).toBe("1.3");
    // A page is a free screen of the router's: `/pages/<address>`, its address read from the path; a bad one is no page.
    expect(routeOf("/apps/bookings/customer/pages/our-story", "", "/apps/bookings/customer")).toMatchObject({ screen: "page", address: "our-story" });
    for (const bad of ["/pages/Our-Story", "/pages/-a", "/pages/a/b", "/pages/", `/pages/${"a".repeat(81)}`, "/pages/a%2Fb"]) expect(routeOf(bad, "", "").screen, bad).toBe("notFound");
    expect(pathOfRoute("page:our-story")).toBe("/pages/our-story");
    for (const bad of ["page:", "page:Our-Story", "page:a/b", "page:-a", `page:${"a".repeat(81)}`]) expect(pathOfRoute(bad), bad).toBeNull();
    // The prefix is no screen of the page's: a page's address never shadows one.
    expect(SCREENS.map((s) => kebab(s))).not.toContain("pages");
  });

  it("fits the example skin, Fernlight, and refuses what no skin may hold", () => {
    const manifest = read("skins/fernlight/manifest.json") as { addOn: { attaches: { app: string }[]; skin: { of: { app: string; contract: string }; assets: string[] } } };
    expect(manifest.addOn.skin.of).toEqual({ app: "bookings", contract: "1.0" });
    expect(manifest.addOn.attaches).toEqual([{ app: "bookings" }]);
    const fernlight = () => structuredClone(read("skins/fernlight/skin.json")) as { slots: Record<string, { c: unknown[] }> } & Record<string, unknown>;
    const files = manifest.addOn.skin.assets;
    expect(checkSkin(contract, fernlight(), files).problems).toEqual([]);
    // Its faces carry their licences, and it draws the hosts and the hours the contract gives it.
    expect(files.filter((f) => f.endsWith(".woff2")).map((f) => f.replace(/fonts\/|\.woff2/g, ""))).toEqual(["dm-serif-display", "archivo"]);
    expect(files.filter((f) => f.startsWith("fonts/OFL-"))).toHaveLength(2);
    const header = JSON.stringify(fernlight().slots["header"]);
    for (const host of HOST_IDS) expect(header).toContain(`"name":"${host}"`);
    expect(JSON.stringify(fernlight().slots["footer"])).toContain('"each":"hours"');
    // Refused: a link out of the page's own, a host a slot may not place, a prop it is not given, a slot of the rules
    // a skin never draws (the legal band), an input, a header without a way round the pages, another major.
    const refused: [string, (s: ReturnType<typeof fernlight>) => void][] = [
      ["javascript: link", (s) => s.slots["home.hero"]!.c.push({ t: "link", to: "javascript:alert(1)", text: "{name}" })],
      ["another host's link", (s) => s.slots["home.hero"]!.c.push({ t: "link", to: "//evil.example/x", text: "{name}" })],
      ["a host in the hero", (s) => s.slots["home.hero"]!.c.push({ t: "host", name: "book" })],
      ["an unknown prop", (s) => s.slots["home.hero"]!.c.push({ t: "text", text: "{price}" })],
      ["the legal band", (s) => (s.slots["legal"] = { c: [] })],
      ["an input", (s) => s.slots["header"]!.c.push({ t: "input", name: "card" })],
      ["no nav and no menu", (s) => (s.slots["header"] = { t: "stack", c: [{ t: "host", name: "theme" }, { t: "host", name: "account" }, { t: "host", name: "book" }] } as never)],
      ["another major", (s) => (s["of"] = { app: "bookings", contract: "2.0" })],
    ];
    for (const [name, change] of refused) {
      const skin = fernlight();
      change(skin);
      expect(checkSkin(contract, skin, files).ok, name).toBe(false);
    }
  });

  it("lets a skin for 1.1 draw the announcement and the footer's own lines, which 1.0 never offered", () => {
    const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;
    const skin = structuredClone(read("skins/fernlight/skin.json")) as { of: { app: string; contract: string }; slots: Record<string, unknown> };
    skin.of = { app: "bookings", contract: "1.1" };
    skin.slots["announcement"] = { t: "stack", cls: "ann", c: [{ t: "text", inline: true, text: "{text}" }, { t: "link", when: "link", to: "{link.to}", text: "{link.label}" }] };
    (skin.slots["footer"] as { c: unknown[] }).c.push({ t: "stack", tag: "ul", each: "social", item: { t: "stack", tag: "li", c: [{ t: "link", to: "{item.to}", text: "{item.label}" }] } });
    expect(checkSkin(contract, skin, files).problems).toEqual([]);
    expect(checkSkin(read("skin-contracts/1.0.json") as SkinContract, skin, files).ok).toBe(false);
  });

  it("names the help page's title its one level-1 heading, and the fill's share per theme, from 1.2 (kit 1.2)", () => {
    expect(contract.slots["page.text"]!.props["title"]).toEqual({ kind: "text", heading: 1 });
    expect(contract.derived).toEqual({ "--accent-soft": ["--accent", "--surface", { light: 10, dark: 20 }] });
    // 1.1, as released, has neither, and Fernlight (written for 1.0) still fits: it draws no help page.
    const released = read("skin-contracts/1.1.json") as SkinContract;
    expect(released.slots["page.text"]!.props["title"]).toEqual({ kind: "text" });
    // A skin that draws the title must draw it alone, as a level-1 heading.
    const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;
    const skin = structuredClone(read("skins/fernlight/skin.json")) as { of: { app: string; contract: string }; slots: Record<string, unknown> };
    skin.of = { app: "bookings", contract: "1.2" };
    const page = (title: unknown) => ({ t: "stack", c: [title, { t: "text", text: "{intro}", when: "intro" }] });
    skin.slots["page.text"] = page({ t: "heading", level: 1, text: "{title}" });
    expect(checkSkin(contract, skin, files).problems).toEqual([]);
    for (const wrong of [{ t: "heading", level: 2, text: "{title}" }, { t: "text", text: "{title}" }, { t: "heading", level: 1, text: "Help: {title}" }]) {
      skin.slots["page.text"] = page(wrong);
      expect(checkSkin(contract, skin, files).ok, JSON.stringify(wrong)).toBe(false);
    }
  });

  it("takes its pages in the site format and changes nothing else (1.3, kit 1.3): a 1.2 skin fits as it is", () => {
    const changes = diffContracts(read("skin-contracts/1.2.json") as SkinContract, read("skin-contracts/1.3.json") as SkinContract);
    expect(changes.map((c) => `${c.kind} ${c.path} ${c.what}`)).toEqual(["additive pages.format takes its pages in the site format"]);
    const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;
    const skin = read("skins/fernlight/skin.json");
    expect(checkSkin(contract, skin, files).problems).toEqual([]);
    expect(checkSkin(read("skin-contracts/1.2.json") as SkinContract, skin, files).problems).toEqual([]);
  });

  it("adds the plans and a member's own membership as rules screens, and their icons, and nothing else (1.4): a 1.3 skin fits as it is", () => {
    const changes = diffContracts(read("skin-contracts/1.3.json") as SkinContract, contract).filter((c) => c.path !== "$comment");
    expect(changes.every((c) => c.kind === "additive"), JSON.stringify(changes)).toBe(true);
    expect(contract.screens.rules).toEqual(expect.arrayContaining(["plans", "membership"]));
    expect(contract.routes).toEqual(expect.arrayContaining(["plans", "membership"]));
    expect(FREE_SCREENS as readonly string[]).not.toContain("plans");
    for (const icon of ["circle-pause", "credit-card", "mail", "refresh-cw", "repeat", "undo-2"]) expect(contract.icons).toContain(icon);
    const files = (read("skins/fernlight/manifest.json") as { addOn: { skin: { assets: string[] } } }).addOn.skin.assets;
    expect(checkSkin(contract, read("skins/fernlight/skin.json"), files).problems).toEqual([]);
  });

  it("is released as it is, and only adds within a major", () => {
    expect(read(`skin-contracts/${contract.contract}.json`)).toEqual(contract);
    for (const file of readdirSync(join(root, "skin-contracts"))) {
      const released = read(join("skin-contracts", file)) as SkinContract;
      if (released.contract.split(".")[0] === contract.contract.split(".")[0]) expect(() => assertAdditive(released, contract), file).not.toThrow();
    }
  });

  it("is the contract the manifest says the customer side speaks", () => {
    const manifest = buildManifest() as { frontends: { side: string; skin?: { contract: string } }[] };
    expect(SKIN_CONTRACT).toBe(contract.contract);
    expect(manifest.frontends.find((f) => f.side === "customer")?.skin).toEqual({ contract: contract.contract });
    expect(manifest.frontends.find((f) => f.side === "staff")?.skin).toBeUndefined();
    expect((read("manifest.json") as typeof manifest).frontends.find((f) => f.side === "customer")?.skin).toEqual({ contract: "1.4" });
  });
});
