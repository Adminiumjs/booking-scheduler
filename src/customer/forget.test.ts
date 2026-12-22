/**
 * Deleting one's details, as the door sends it: the memberships are looked at first, the delete is one call and nothing
 * is written before it, so whatever stops it (a membership still paid for, another refusal, a lost connection) leaves
 * the visits and the waiting list as they were.
 */
import { PublicApiError } from "@adminiumjs/public-client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LumenDoor } from "./door.ts";
import { MembershipsUnread, StillPays } from "./memberships/state.ts";

const PAID = "2099-10-01T09:00:00.000Z";
const member = (more: Record<string, unknown> = {}) => ({ id: "m1", status: "active", current: true, plan: "a", nextPlan: null, quantity: 1, way: "provider", paidThrough: PAID, renewsAt: PAID, trialEndsAt: null, endsAt: null, startedAt: "2099-09-01T09:00:00.000Z", actions: ["cancel"], ...more });

/** The refusal as Adminium sends it, read by the client this app ships. */
const refusing = (params: Record<string, unknown>): typeof fetch => async () =>
  new Response(JSON.stringify({ error: { code: "PUBLIC_MEMBERSHIP_RUNNING", message: "You still pay for a membership.", params } }), { status: 409, headers: { "content-type": "application/json" } });

let door: LumenDoor;
let mine: ReturnType<typeof vi.fn>;
let sent: ReturnType<typeof vi.fn>;
let ended: ReturnType<typeof vi.fn>;
/** Every write the door makes beside the delete. */
let writes: ReturnType<typeof vi.fn>;

beforeEach(() => {
  door = new LumenDoor({ baseUrl: "http://127.0.0.1:1", publishableKey: "adm_pub_test" }, { fetch: async () => new Response("{}", { status: 500 }) });
  mine = vi.fn(async () => ({ member: false, memberships: [] }));
  sent = vi.fn(async () => ({ keptBalances: 0, giftsNotLinked: false }));
  ended = vi.fn(() => null);
  writes = vi.fn();
  vi.spyOn(door, "memberships").mockReturnValue({ mine, offer: async () => ({ plans: [] }) } as never);
  Object.assign(door.client, { forgetMe: sent, sessionEnded: ended, update: writes, create: writes });
  vi.spyOn(door, "me").mockResolvedValue(null);
});

const refusal = async () => door.forgetMe().then(() => null, (error: unknown) => error);

describe("deleting my details", () => {
  it("goes through with one call, and cancels nothing itself", async () => {
    expect(await door.forgetMe()).toEqual({ keptBalances: 0, giftsNotLinked: false });
    expect(sent).toHaveBeenCalledTimes(1);
    expect(writes).not.toHaveBeenCalled();
  });

  it.each([
    ["running", [member()], { reason: "running", until: null }],
    ["a child's", [member({ status: "ended" }), member({ id: "m2", for: "7" })], { reason: "running", until: null }],
    ["ends-later", [member({ endsAt: "2100-04-01T00:00:00.000Z", actions: [] })], { reason: "ends-later", until: "2100-04-01T00:00:00.000Z" }],
    ["starting", [member({ status: "pending", paidThrough: null, actions: [] })], { reason: "starting", until: null }],
  ])("is never sent while they pay for a membership, on any Adminium: %s", async (_, memberships, paying) => {
    mine.mockResolvedValue({ member: true, memberships });
    const error = await refusal();
    expect(error).toBeInstanceOf(StillPays);
    expect((error as StillPays).paying).toEqual(paying);
    expect([sent.mock.calls.length, writes.mock.calls.length]).toEqual([0, 0]);
  });

  it("is never sent when the memberships cannot be read", async () => {
    mine.mockRejectedValue(new PublicApiError("PUBLIC_NETWORK_UNAVAILABLE", 0, "offline"));
    expect(await refusal()).toBeInstanceOf(MembershipsUnread);
    expect([sent.mock.calls.length, writes.mock.calls.length]).toEqual([0, 0]);
  });

  it("is sent where the install has no memberships at all", async () => {
    mine.mockRejectedValue(new PublicApiError("PUBLIC_REF_NOT_FOUND", 404, "No such resource."));
    expect(await refusal()).toBeNull();
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it.each([{ reason: "running" }, { reason: "ends-later", until: PAID }, { reason: "starting", until: PAID }])("says Adminium's own refusal for a membership taken out in between: %o", async (params) => {
    // Through the client itself: one that does not know the code gives it another name.
    const real = new LumenDoor({ baseUrl: "http://127.0.0.1:1", publishableKey: "adm_pub_test" }, { fetch: refusing(params) });
    sent.mockImplementation(() => real.client.forgetMe());
    expect(((await refusal()) as StillPays).paying).toEqual({ until: null, ...params });
    expect(writes).not.toHaveBeenCalled();
  });

  it("refused for another reason has changed nothing", async () => {
    const stepUp = new PublicApiError("PUBLIC_CODE_STEP_UP", 403, "a fresh code");
    sent.mockRejectedValue(stepUp);
    expect(await refusal()).toBe(stepUp);
    expect(writes).not.toHaveBeenCalled();
  });

  it("with the answer lost, is done when the session says so, and otherwise not", async () => {
    const lost = new PublicApiError("PUBLIC_NETWORK_UNAVAILABLE", 0, "offline");
    sent.mockRejectedValue(lost);
    expect(await refusal()).toBe(lost);
    // The next request is answered that the person's details are deleted.
    vi.mocked(door.me).mockImplementation(async () => {
      ended.mockReturnValue("forgotten");
      return null;
    });
    expect(await door.forgetMe()).toEqual({ keptBalances: 0, giftsNotLinked: true });
    expect(writes).not.toHaveBeenCalled();
  });
});
