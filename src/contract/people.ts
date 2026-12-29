/**
 * The people of a contract, each as themselves: somebody holding the app's roles named and no other, signed in to the
 * studio's screens, and the desk's own door over their session. Tests only.
 */
import { randomBytes } from "node:crypto";

import { AdminiumDesk } from "../desk/adminiumDesk.ts";
import { createSessionTransport } from "../desk/transport/sessionSource.ts";
import { loadStaffConfig } from "../desk/transport/staffConnection.ts";
import { addOnHasTable, Caller, ok } from "./harness.ts";
import type { Row, Stand } from "./stand.ts";

export async function memberOf(stand: Stand, role: RegExp | readonly RegExp[], who: string): Promise<{ caller: Caller; id: string }> {
  const roles = ok(await stand.staff.get<{ roles: { id: string; name: string; key?: string }[] }>("/api/v1/roles")).roles;
  const roleIds = [role].flat().map((one) => {
    const found = roles.find((r) => one.test(r.name) || one.test(r.key ?? ""));
    if (found === undefined) throw new Error(`no role ${String(one)} in ${JSON.stringify(roles.map((r) => r.name))}`);
    return found.id;
  });
  const email = `${who}@lumen-staff.dev`;
  const invited = ok(await stand.staff.post<{ user?: { id: string }; id?: string; invite: { token: string } }>("/api/v1/users", { email, name: who.split(".")[0]!, roleIds }), 201);
  const password = `${randomBytes(18).toString("base64url")}Aa1!`;
  ok(await new Caller(stand.server.base, { origin: stand.server.base }).post("/api/v1/auth/password/reset", { token: invited.invite.token, newPassword: password }));
  const caller = new Caller(stand.server.base, { origin: stand.server.base });
  await caller.signInToScreens(email, password, "bookings");
  const users = ok(await stand.staff.get<{ users: { id: string; email: string }[] }>("/api/v1/users")).users;
  return { caller, id: invited.user?.id ?? invited.id ?? users.find((u) => u.email === email)!.id };
}

export async function deskOf(caller: Caller): Promise<AdminiumDesk> {
  const cfg = await loadStaffConfig({ hostedStaff: true, base: "/apps/bookings/staff/", fetchImpl: caller.fetchAs() });
  if (cfg === null) throw new Error("no staff config");
  const transport = createSessionTransport({
    tableOfRef: cfg.tables,
    connectionId: cfg.connectionId ?? undefined,
    installId: cfg.installId,
    staff: { csrfToken: cfg.csrfToken, timezone: cfg.timezone, timezoneSource: cfg.timezoneSource, serverTimezone: cfg.serverTimezone, currency: cfg.currency },
    fetchImpl: caller.fetchAs(),
  });
  // Read first, as the desk reads it when it opens: the token its writes carry comes with it.
  await transport.port.config();
  const said = cfg.now === undefined || cfg.now === null ? Number.NaN : Date.parse(cfg.now);
  return new AdminiumDesk(transport, cfg, { skew: Number.isNaN(said) ? 0 : said - Date.now() });
}

/** Offers' settings, as its Points page saves them: a changed rate is a row of its own where Offers keeps one (`points_rate_changes`). */
export async function programOf(stand: Stand, values: Row): Promise<void> {
  const now = (await stand.rows("offers_settings"))[0]!;
  const rate = ["points_by", "points_each", "points_from"];
  if (addOnHasTable("offers", "points_rate_changes") && Object.keys(values).every((column) => rate.includes(column)))
    await stand.create("offers_points_rate_changes", { settings_id: now["id"], ...Object.fromEntries(rate.map((column) => [column, now[column]])), ...values });
  else await stand.patch("offers_settings", now["id"], values);
}
