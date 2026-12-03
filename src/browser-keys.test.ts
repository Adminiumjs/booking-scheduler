/**
 * TWO STUDIOS ON ONE HOST NEVER SHARE A SESSION, A BOOKING OR A LANGUAGE.
 *
 * Served for one install at `/apps/bookings/<name>/customer/`, every name the
 * guest pages keep in the browser carries `@<name>`; on the bare mount, a
 * domain of the studio's own and the demo, the names stay as they always were.
 * A scan holds every module to the one list in `browser-keys.ts`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { browserKey, instanceOf, keyOf, KEYS, sessionKeyOf } from "./browser-keys.ts";

const MOUNT = "/apps/bookings/customer/";
const g = globalThis as unknown as { window?: { location: { pathname: string } } };
const at = (pathname: string) => {
  g.window = { location: { pathname } };
};

afterEach(() => {
  delete g.window;
});

describe("which install a page is for", () => {
  it("names the install on a shared host, and nothing on the bare mount, a domain, the demo or the desk", () => {
    expect(instanceOf("/apps/bookings/lumen/customer/", MOUNT)).toBe("lumen");
    expect(instanceOf("/apps/bookings/lumen/customer/book", MOUNT)).toBe("lumen");
    expect(instanceOf("/apps/bookings/lumen/customer", MOUNT)).toBe("lumen");
    expect(instanceOf("/apps/bookings/customer/", MOUNT)).toBeNull();
    expect(instanceOf("/apps/bookings/customer/book", MOUNT)).toBeNull();
    expect(instanceOf("/", "/")).toBeNull();
    expect(instanceOf("/demo/booking-scheduler/app/", "/demo/booking-scheduler/app/")).toBeNull();
    expect(instanceOf("/apps/bookings/lumen/staff/", "/apps/bookings/staff/")).toBeNull();
  });

  it("keeps two installs' names apart, and the bare mount's as they were", () => {
    at("/apps/bookings/lumen/customer/");
    const a = [keyOf("booking"), keyOf("theme"), keyOf("locale"), keyOf("purchase"), keyOf("provedAt"), sessionKeyOf("visits")];
    at("/apps/bookings/fernhill/customer/book");
    const b = keyOf("booking");
    at("/apps/bookings/customer/");
    expect(a).toEqual(["lumen.booking@lumen", "lumen-theme@lumen", "bookings-locale@lumen", "lumen.purchase@lumen", "lumen.proved-at@lumen", "lumen.session.visits@lumen"]);
    expect(b).toBe("lumen.booking@fernhill");
    expect(keyOf("booking")).toBe("lumen.booking");
    expect(sessionKeyOf("visits")).toBe("lumen.session.visits");
  });

  it("keeps the names as they were with no window (a test, the server)", () => {
    expect(browserKey(KEYS.theme)).toBe("lumen-theme");
  });
});

describe("the app's own code", () => {
  const SRC = join(process.cwd(), "src");
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return name === "testing" || name === "desk" || name === "contract" ? [] : files(path);
      return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });

  it("names a browser key only through browser-keys.ts", () => {
    const literal = new RegExp(Object.values(KEYS).map((k) => k.replace(/[.-]/g, "\\$&")).join("|"));
    const stray = files(SRC)
      .filter((f) => !f.endsWith("browser-keys.ts"))
      .filter((f) => literal.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f));
    expect(stray).toEqual([]);
  });
});
