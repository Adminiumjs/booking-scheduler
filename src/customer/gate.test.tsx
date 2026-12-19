// @vitest-environment happy-dom
/**
 * THE CUSTOMER SURFACE'S GATE (`gate.ts`):
 *
 *   - the config's `surface` is read as text only, and an entry the page can't
 *     read is the one open surface it always was;
 *   - the page's fetch hears Adminium's refusals for the surface's own reason
 *     (whatever the client makes of the code) and the address a sign-in link
 *     for another surface is refused with, and passes every answer on as it is;
 *   - the gate is drawn in place of every screen but the legal pages and
 *     "Cancel a contract" (and the sign-in, where the visitor may sign in),
 *     with the header's places, Book now and the phone menu gone, the footer
 *     naming only what stays open, and no hours it never read;
 *   - "not invited" signs out and starts again at the sign-in; a refusal heard
 *     later draws the gate at once; a link for another surface goes there.
 */
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { makeDemo } from "../demo/adminium.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { LumenDoor } from "./door.ts";
import { drawnScreen, type Gate, leaveForHome, leaving, listenForSurface, surfaceOf } from "./gate.ts";
import { Root } from "./Root.tsx";
import { SCREENS } from "./route.ts";
import { at } from "./skin/testing.ts";
import { EN } from "./words/index.ts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BASE = "/apps/bookings/customer";
let root: ReactRoot | null = null;

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

/** The guest pages at `path` over a fresh demo studio, behind `gate`; `door` changes the demo's door first. */
async function draw(path: string, gate: Gate | null, door: (d: ReturnType<typeof makeDemo>["guest"]) => void = () => undefined) {
  at(`${BASE}${path}`);
  const demo = makeDemo();
  door(demo.guest);
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <Root door={demo.guest} rows={demo.guest.rows()} base={BASE} frame={null} clockNow={() => demo.world.now} gate={gate} />
      </I18nProvider>,
    );
  });
  await settle();
  return demo;
}

const h1 = () => document.querySelector("main#lm-main h1")?.textContent ?? null;
const footerLinks = () => [...document.querySelectorAll("footer nav a")].map((a) => a.textContent);
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("the config's surface", () => {
  it("is read as the owner's text only, and one the page can't read is none", () => {
    expect(surfaceOf({ id: "members", name: " Members ", audience: "group", open: true, primary: "members.lumen.example" })).toEqual({ id: "members", name: "Members", audience: "group", open: true, primary: "members.lumen.example" });
    expect(surfaceOf({ id: "main", name: null, audience: "open", open: false, primary: null })).toEqual({ id: "main", name: null, audience: "open", open: false, primary: null });
    for (const bad of [null, "main", [], { id: "Main", audience: "open", open: true }, { id: "main", audience: "everyone", open: true }, { id: "main", audience: "open", open: "yes" }]) expect(surfaceOf(bad), JSON.stringify(bad)).toBeNull();
  });
});

describe("the page's fetch, listening", () => {
  it("hears each refusal for the surface's own reason, and a link for another surface on the verify only", async () => {
    const heard: string[] = [];
    const answers: Record<string, Response> = {
      "/a": json(401, { error: { code: "SURFACE_SIGN_IN_REQUIRED", params: { surface: "members" } } }),
      "/b": json(403, { error: { code: "SURFACE_NOT_MEMBER" } }),
      "/c": json(403, { error: { code: "SURFACE_CLOSED" } }),
      "/d": json(403, { error: { code: "PUBLIC_PROOF_REQUIRED" } }),
      "/api/v1/public/claim/link/verify": json(409, { error: { code: "SURFACE_ELSEWHERE", params: { surface: "members", home: "https://members.lumen.example" } } }),
      "/api/v1/public/records/x": json(409, { error: { code: "SURFACE_ELSEWHERE", params: { home: "https://evil.example" } } }),
      "/e": new Response("<html>", { status: 403 }),
    };
    const listened = listenForSurface((async (input: RequestInfo | URL) => answers[String(input)]!) as typeof fetch, { refused: (g) => heard.push(g), elsewhere: (h) => heard.push(`elsewhere ${h}`) });
    for (const path of Object.keys(answers)) {
      const res = await listened(path);
      // Passed on untouched: the client still reads the body.
      expect(res.status).toBe(answers[path]!.status);
      await res.text();
    }
    expect(heard).toEqual(["sign-in", "not-member", "closed", "elsewhere https://members.lumen.example"]);
  });

  it("is the door's: a studio refused for its sign-in is heard as the gate, and the listener told", async () => {
    const fetchImpl = (async () => json(401, { error: { code: "SURFACE_SIGN_IN_REQUIRED", message: "sign in" } })) as typeof fetch;
    const door = new LumenDoor({ baseUrl: "https://studio.example", publishableKey: "adm_pub_x" }, { fetch: fetchImpl });
    const told: Gate[] = [];
    door.onSurfaceRefused((g) => told.push(g));
    await expect(door.studio()).rejects.toThrow();
    expect(door.heardGate()).toBe("sign-in");
    expect(told).toContain("sign-in");
    expect(door.linkElsewhere()).toBeNull();
  });

  it("keeps where a sign-in link opens when it is another surface's, once", async () => {
    const fetchImpl = (async () => json(409, { error: { code: "SURFACE_ELSEWHERE", message: "elsewhere", params: { surface: "members", home: "https://members.lumen.example" } } })) as typeof fetch;
    const door = new LumenDoor({ baseUrl: "https://studio.example", publishableKey: "adm_pub_x" }, { fetch: fetchImpl });
    await expect(door.openSignInLink("a".repeat(43))).rejects.toThrow();
    expect(door.signedIn()).toBe(false);
    expect(door.linkElsewhere()).toBe("https://members.lumen.example");
    expect(door.linkElsewhere()).toBeNull();
  });
});

describe("where a link for another surface goes", () => {
  it("goes to that surface's address with the same link, and never to the place it is, or to an address it can't trust", () => {
    const went: string[] = [];
    vi.spyOn(leaving, "to").mockImplementation((url) => void went.push(url));
    const here = { origin: "https://lumen.example", pathname: "/apps/bookings/customer/c" };
    expect(leaveForHome("https://members.lumen.example", "c#tok", here)).toBe(true);
    expect(leaveForHome("https://lumen.example/apps/bookings/members/customer", "sign-in", here)).toBe(true);
    expect(leaveForHome("https://lumen.example/apps/bookings/customer", "c#tok", here)).toBe(false);
    for (const bad of [null, "", "not a url", "javascript:alert(1)", "https://user:pw@evil.example"]) expect(leaveForHome(bad, "c#tok", here), String(bad)).toBe(false);
    expect(went).toEqual(["https://members.lumen.example/c#tok", "https://lumen.example/apps/bookings/members/customer/sign-in"]);
  });
});

describe("the gate on the guest pages", () => {
  it("leaves open only the legal pages, Cancel a contract and the cancel page, and the sign-in where one may sign in", () => {
    const open = (gate: Gate) => SCREENS.filter((s) => drawnScreen(s, gate) === s);
    expect(open("closed").sort()).toEqual(["cancel", "gate", "legalNotice", "policy", "privacy", "terms", "withdraw", "withdrawal"].sort());
    expect(open("sign-in").sort()).toEqual(["cancel", "gate", "legalNotice", "policy", "privacy", "terms", "withdraw", "withdrawal", "signIn"].sort());
    expect(open("not-member")).toEqual(open("sign-in"));
    for (const screen of SCREENS) expect(drawnScreen(screen, null)).toBe(screen);
  });

  it("draws closed in place of the home page, with only the theme switch in the header and only what stays open in the footer", async () => {
    await draw("/", "closed");
    expect(h1()).toBe(EN.gateClosedTitle);
    expect(document.querySelector("nav.lm-nav")).toBeNull();
    expect(document.querySelector(".lm-book-now")).toBeNull();
    expect(document.querySelector(".lm-account")).toBeNull();
    expect(document.querySelector("[aria-label='" + EN.menu + "']")).toBeNull();
    expect(document.querySelector("[aria-label='" + EN.themeLabel + "']")).not.toBeNull();
    expect(footerLinks()).toEqual([EN.fPolicy, EN.fPrivacy, EN.fTerms]);
    expect(document.querySelector("footer")?.textContent).not.toContain(EN.fHours);
    // The legal band, "Cancel a contract" in it, after the footer as on every page.
    expect(document.querySelector("[data-kit-band]")?.textContent).toContain("Cancel a contract");
  });

  it("opens the terms and Cancel a contract behind a closed surface as on any other", async () => {
    await draw("/terms", "closed");
    expect(h1()).not.toBe(EN.gateClosedTitle);
    act(() => root?.unmount());
    document.body.innerHTML = "";
    await draw("/withdraw", "closed");
    expect(document.querySelector("main#lm-main form")).not.toBeNull();
  });

  it("asks a visitor to sign in where the surface is for signed-in customers, and keeps the sign-in in the header", async () => {
    await draw("/book", "sign-in");
    expect(h1()).toBe(EN.gateSignInTitle);
    expect(document.querySelector("#lm-si-email")).not.toBeNull();
    expect(document.querySelector(".lm-account")).not.toBeNull();
    expect(document.querySelector(".lm-book-now")).toBeNull();
  });

  it("asks someone not invited to ask the studio, and signs them out to try another address", async () => {
    const went: string[] = [];
    vi.spyOn(leaving, "to").mockImplementation((url) => void went.push(url));
    let signedOut = false;
    await draw("/account", "not-member", (door) => {
      door.signOut = async () => {
        signedOut = true;
      };
    });
    expect(h1()).toBe(EN.gateMemberTitle);
    expect(document.querySelector("main#lm-main a[href^='mailto:']")?.textContent).toBe(EN.gateWrite);
    const other = [...document.querySelectorAll("main#lm-main button")].find((b) => b.textContent === EN.gateOther) as HTMLButtonElement;
    await act(async () => other.click());
    await settle();
    expect(signedOut).toBe(true);
    expect(went).toEqual([`${BASE}/sign-in`]);
  });

  it("draws the gate the moment Adminium refuses a request for the surface's own reason", async () => {
    let tell: ((gate: Gate) => void) | null = null;
    await draw("/", null, (door) => {
      (door as { onSurfaceRefused?: (l: ((g: Gate) => void) | null) => void }).onSurfaceRefused = (listener) => {
        if (listener !== null) tell = listener;
      };
    });
    expect(document.querySelector("nav.lm-nav")).not.toBeNull();
    await act(async () => tell!("sign-in"));
    expect(h1()).toBe(EN.gateSignInTitle);
    expect(document.querySelector("nav.lm-nav")).toBeNull();
  });
});
