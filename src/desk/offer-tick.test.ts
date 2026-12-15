/**
 * The waiting list's offer, as the desk sends it to Adminium: the "told about the review e-mail" tick goes with it only
 * when staff ticked it, as a new booking's does, so the offered visit is asked for a review after it only then.
 */
import { describe, expect, it } from "vitest";

import { AdminiumDesk } from "./adminiumDesk.ts";
import type { SessionTransport } from "./transport/sessionSource.ts";
import type { StaffConfig } from "./transport/staffConnection.ts";

const config = { connectionId: "c1", installId: "inst_a", appName: null, tables: {}, settings: {}, addOns: {}, access: null, serverTimezone: "UTC" } as unknown as StaffConfig;

function sent(): { desk: AdminiumDesk; bodies: { path: string; method: string; body: { values: Record<string, unknown>; clientKey?: string } }[] } {
  const bodies: { path: string; method: string; body: { values: Record<string, unknown>; clientKey?: string } }[] = [];
  const transport = {
    mutate: async (path: string, method: string, body: { values: Record<string, unknown>; clientKey?: string }) => {
      bodies.push({ path, method, body });
      return { data: { id: 7, ...body.values } };
    },
  } as unknown as SessionTransport;
  return { desk: new AdminiumDesk(transport, config), bodies };
}

const ENTRY = { id: 3, service_id: 11, customer_id: 21, name: "Mei Waiting", email: "mei@example.com", language: "en-US" };

describe("the waiting list's offer carries the told-them tick", () => {
  it.each([
    [true, true],
    [false, undefined],
    [undefined, undefined],
  ])("told %s sends told_reviews %s", async (told, expected) => {
    const { desk, bodies } = sent();
    await desk.offerTime({ entry: ENTRY, person: 5, startsAt: "2026-10-16T18:00:00.000Z", key: "k1", ...(told === undefined ? {} : { told }) });
    expect(bodies).toHaveLength(1);
    const { path, method, body } = bodies[0]!;
    expect([path, method, body.clientKey]).toEqual(["/api/v1/data/c1/bookings_bookings", "POST", "k1"]);
    expect(body.values).toMatchObject({ state: "offered", waitlist_id: 3, customer_id: 21, channel: "desk" });
    expect(body.values["told_reviews"]).toBe(expected);
    expect("told_reviews" in body.values).toBe(expected !== undefined);
  });
});
