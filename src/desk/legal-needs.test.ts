/**
 * Today's legal lines from Adminium's own needs read (0.3.86, `GET /api/v1/legal/needs`): only this studio's install,
 * in the card's order, and nothing at all where Adminium answers nothing. A lost session still goes on up.
 */
import { describe, expect, it } from "vitest";

import { AdminiumDesk } from "./adminiumDesk.ts";
import { SessionPortError, type SessionTransport } from "./transport/sessionSource.ts";
import type { StaffConfig } from "./transport/staffConnection.ts";

const config = (installId: string | null) => ({ connectionId: "c1", installId, appName: null, tables: {}, settings: {}, addOns: {}, access: null, serverTimezone: "UTC" }) as unknown as StaffConfig;
const transport = (get: (path: string) => Promise<unknown>) => ({ get }) as unknown as SessionTransport;
const needsOf = (desk: AdminiumDesk) => (desk as unknown as { legalNeeds(): Promise<string[]> }).legalNeeds();

const REPLY = {
  data: {
    installs: [
      { scope: "inst_a", key: "bookings", missing: ["withdrawal_info", "legal_notice"], identityMissing: true, importFailed: false },
      { scope: "inst_b", key: "bookings", missing: ["terms"], identityMissing: false, importFailed: true },
      { scope: "inst_c", key: "ecommerce-shop", missing: ["privacy"], identityMissing: true, importFailed: true },
    ],
  },
};

describe("the studio's legal needs, as Adminium reads them", () => {
  it("are this install's only, in the card's order", async () => {
    const asked: string[] = [];
    const desk = new AdminiumDesk(
      transport(async (path) => {
        asked.push(path);
        return REPLY;
      }),
      config("inst_a"),
    );
    expect(await needsOf(desk)).toEqual(["legalNotice", "withdrawal", "identity"]);
    expect(asked).toEqual(["/api/v1/legal/needs"]);
    expect(await needsOf(new AdminiumDesk(transport(async () => REPLY), config("inst_b")))).toEqual(["terms", "import"]);
  });

  it("are nothing where Adminium answers nothing, or answers someone who may not write the texts", async () => {
    expect(await needsOf(new AdminiumDesk(transport(async () => ({ data: { installs: [] } })), config("inst_a")))).toEqual([]);
    expect(await needsOf(new AdminiumDesk(transport(() => Promise.reject(new SessionPortError("no", 404, "NOT_FOUND", {}))), config("inst_a")))).toEqual([]);
  });

  it("let a lost session go on up, so the desk asks to sign in again", async () => {
    await expect(needsOf(new AdminiumDesk(transport(() => Promise.reject(new SessionPortError("signed out", 401, "UNAUTHENTICATED", {}))), config("inst_a")))).rejects.toThrow();
  });
});
