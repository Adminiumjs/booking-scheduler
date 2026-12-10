// @vitest-environment happy-dom
/**
 * VISIT COUNTING (Adminium 0.3.97, `visits.ts`):
 *
 *   - every screen the router draws is named by a key of the manifest's customer `routes`, or by nothing (the gate,
 *     an address that names nothing);
 *   - each screen the guest is shown is told to Adminium once, by that name, on each change; a render that changes
 *     no screen tells it nothing, nor does the gate;
 *   - a service picked to book is read by its key once (a look at it), and a booking being moved reads none;
 *   - the real door passes the name to the public client's `pageSeen`, and reads the service's one row through the
 *     services entry; the demo's door has neither, and nothing is sent.
 */
import { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { makeDemo } from "../demo/adminium.ts";
import { I18nProvider } from "../i18n/index.tsx";
import { CUSTOMER_ROUTES } from "../manifest/build.ts";
import { LumenDoor } from "./door.ts";
import type { Gate } from "./gate.ts";
import { Root } from "./Root.tsx";
import { routeOf, SCREENS } from "./route.ts";
import { at } from "./skin/testing.ts";
import { SCREEN_NAMES, shownScreen } from "./visits.ts";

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

/** The guest pages at `path` over a demo studio whose door counts: what it was told, in order. */
async function draw(path: string, gate: Gate | null = null) {
  at(`${BASE}${path}`);
  const demo = makeDemo();
  const told: string[] = [];
  const door = Object.assign(demo.guest, {
    seen: (screen: string) => void told.push(`seen ${screen}`),
    looked: (id: string) => void told.push(`looked ${id}`),
  });
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <Root door={door} rows={demo.guest.rows()} base={BASE} frame={null} clockNow={() => demo.world.now} gate={gate} />
      </I18nProvider>,
    );
  });
  await settle();
  return { demo, told };
}

/** The browser's back or forward to `path`: the page reads the address again. */
async function travel(path: string): Promise<void> {
  window.history.pushState({}, "", `${BASE}${path}`);
  await act(async () => window.dispatchEvent(new PopStateEvent("popstate")));
  await settle();
}

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("the screens' names", () => {
  it("are the manifest's customer routes, for every screen but the gate and an address that names nothing", () => {
    expect(Object.keys(SCREEN_NAMES).sort()).toEqual([...SCREENS].sort());
    const routes = Object.keys(CUSTOMER_ROUTES);
    for (const screen of SCREENS) {
      const name = SCREEN_NAMES[screen];
      if (screen === "gate" || screen === "notFound") expect(name, screen).toBeNull();
      else expect(routes, screen).toContain(name);
    }
  });

  it("route each named screen's own address to it; a page's is `/pages/<address>`", () => {
    for (const screen of SCREENS) {
      const name = SCREEN_NAMES[screen];
      if (name === null || screen === "page") continue;
      expect(routeOf(`${BASE}${CUSTOMER_ROUTES[name as keyof typeof CUSTOMER_ROUTES]}`, "", BASE).screen, screen).toBe(screen);
    }
    expect(routeOf(`${BASE}/pages/our-story`, "", BASE).screen).toBe("page");
  });

  it("make one of the studio's pages a new screen for each address", () => {
    expect(shownScreen("page", { address: "our-story" })).toBe("page\nour-story");
    expect(shownScreen("reviews", { address: "our-story" })).toBe("reviews");
    expect(shownScreen("gate", {})).toBeNull();
    expect(shownScreen("notFound", {})).toBeNull();
  });
});

describe("each screen the guest is shown", () => {
  it("is told once, by its name, on each change, and never again for a render that changes no screen", async () => {
    const { told } = await draw("/");
    expect(told).toEqual(["seen home"]);
    await travel("/reviews");
    await travel("/help");
    expect(told).toEqual(["seen home", "seen reviews", "seen help"]);
    // The same address read again (a query that keeps the screen): drawn again, told nothing.
    await travel("/help?from=menu");
    await act(async () => window.dispatchEvent(new PopStateEvent("popstate")));
    await settle();
    expect(told).toEqual(["seen home", "seen reviews", "seen help"]);
    await travel("/privacy");
    expect(told).toEqual(["seen home", "seen reviews", "seen help", "seen privacy"]);
  });

  it("is never the gate, nor an address that names nothing", async () => {
    const gated = await draw("/account", "sign-in");
    expect(document.querySelector("main#lm-main")).not.toBeNull();
    expect(gated.told).toEqual([]);
    act(() => root?.unmount());
    const lost = await draw("/nowhere");
    expect(lost.told).toEqual([]);
    await travel("/terms");
    expect(lost.told).toEqual(["seen terms"]);
  });
});

describe("a service picked to book", () => {
  it("is read once by its key, and a render that picks no other reads nothing more", async () => {
    const demo = makeDemo();
    const service = demo.guest.rows().services[0]!;
    const { told } = await draw(`/book?service=${String(service["id"])}`);
    // The screen and the look are each told once, in whichever order their effects run.
    expect([...told].sort()).toEqual([`looked ${String(service["id"])}`, "seen book"]);
    await act(async () => window.dispatchEvent(new PopStateEvent("popstate")));
    await settle();
    expect([...told].sort()).toEqual([`looked ${String(service["id"])}`, "seen book"]);
  });

  it("is none on the first step, where nothing is picked yet", async () => {
    const { told } = await draw("/book");
    expect(told).toEqual(["seen book"]);
  });
});

describe("the real door", () => {
  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

  it("passes a screen's name to the public client, and reads a service's one row through the services entry", async () => {
    const asked: string[] = [];
    const door = new LumenDoor({ baseUrl: "http://127.0.0.1:1", publishableKey: "adm_pub_test" }, {
      fetch: (async (input: RequestInfo | URL) => {
        asked.push(String(input));
        return json({ data: { id: "s1" } });
      }) as typeof fetch,
    });
    const pageSeen = vi.spyOn(door.client, "pageSeen").mockImplementation(() => undefined);
    vi.spyOn(door, "refs").mockResolvedValue({ services: "bookings_services" } as never);
    door.seen("book");
    expect(pageSeen).toHaveBeenCalledWith("book");
    door.looked("s1");
    await vi.waitFor(() => expect(asked).toEqual(["http://127.0.0.1:1/api/v1/public/records/bookings_services/s1"]));
  });

  it("throws nothing when the read fails", async () => {
    const door = new LumenDoor({ baseUrl: "http://127.0.0.1:1", publishableKey: "adm_pub_test" }, { fetch: (async () => Promise.reject(new Error("offline"))) as typeof fetch });
    vi.spyOn(door, "refs").mockRejectedValue(new Error("offline"));
    expect(() => door.looked("s1")).not.toThrow();
    await settle();
  });

  it("is the demo's without either: nothing is sent", () => {
    const demo = makeDemo();
    expect("seen" in demo.guest).toBe(false);
    expect("looked" in demo.guest).toBe(false);
  });
});
