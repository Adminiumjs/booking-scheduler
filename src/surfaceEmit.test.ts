/**
 * The staff side's `surface.json` names who Adminium offers the Settings row to (its Skin tab with it): whoever may
 * change the studio's settings, as the desk's own sidebar decides (`sectionsFor`). The owner holds it; the front
 * desk and the specialist read the settings only.
 */
import { describe, expect, it } from "vitest";

import { buildSurfaceJson } from "../surface-emit.ts";
import { SETTINGS_REQUIRES } from "./desk/nav.ts";
import { buildManifest } from "./manifest/build.ts";
import { APP_KEY, APP_LABEL_KEY, SURFACE_NAV } from "./surface-nav.ts";
import { SURFACE_MESSAGES } from "./surface-words.ts";

type Role = { key: string; permissions: string[] };

const staff = buildSurfaceJson("staff", { appKey: APP_KEY, appLabelKey: APP_LABEL_KEY, nav: SURFACE_NAV, messages: SURFACE_MESSAGES });

describe("the staff side's surface.json", () => {
  it("offers the Settings row only to who may change the settings, every other row to all the desk", () => {
    expect(SETTINGS_REQUIRES).toBe("table:@settings:update");
    expect(staff.nav.filter((row) => row.requires !== undefined).map((row) => [row.id, row.requires])).toEqual([["settings", SETTINGS_REQUIRES]]);
  });

  it("names a right the owner holds and no other role of the studio does", () => {
    const manifest = buildManifest() as { roles: Role[] };
    expect(manifest.roles.filter((role) => role.permissions.includes(SETTINGS_REQUIRES)).map((role) => role.key)).toEqual(["owner"]);
  });
});
