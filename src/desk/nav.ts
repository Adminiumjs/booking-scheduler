/**
 * The desk's sections, as Adminium lists them in its sidebar (`surface.json`)
 * and as the desk's own sidebar draws them. A booking and a client are panels
 * over a section, so they have no entry. The desk lives at `/a/bookings/…`
 * inside the console (MOD-18). Today has a path of its own: the console marks a
 * section by its address, so an empty one would stay marked on every screen.
 *
 * Icons are lucide NAMES in kebab-case, never imported components: this module
 * is read by the Vite config.
 */
import type { SurfaceNavEntry } from "../surface-types.ts";
import type en from "../../translations/staff/en-US.json";

/** Who is offered the Settings row (and its Skin tab) in Adminium's sidebar: whoever may change the studio's settings. */
export const SETTINGS_REQUIRES = "table:@settings:update";

/** Who is offered the Sales row: whoever may refund a sale. */
export const SALES_REQUIRES = "table:@purchase_refunds:create";

export type DeskNavEntry = SurfaceNavEntry<string> & { labelKey: keyof typeof en; icon: string };

export const DESK_NAV = [
  { id: "today", path: "today", view: "today", side: "staff", icon: "house", labelKey: "nav.today" },
  { id: "calendar", path: "calendar", view: "calendar", side: "staff", icon: "calendar-days", labelKey: "nav.calendar" },
  { id: "clients", path: "clients", view: "clients", side: "staff", icon: "users", labelKey: "nav.clients" },
  // Members follow Clients. Whoever reads no member rows is never shown the section, as Reviews.
  { id: "members", path: "members", view: "members", side: "staff", icon: "badge-check", labelKey: "nav.members" },
  // Gift cards, packs and membership payments, for whoever may give their money back.
  { id: "sales", path: "sales", view: "sales", side: "staff", icon: "receipt", labelKey: "nav.sales", requires: SALES_REQUIRES },
  { id: "services", path: "services", view: "services", side: "staff", icon: "sparkles", labelKey: "nav.services" },
  { id: "team", path: "team", view: "team", side: "staff", icon: "id-card", labelKey: "nav.team" },
  { id: "waiting", path: "waiting", view: "waiting", side: "staff", icon: "list-ordered", labelKey: "nav.waiting" },
  { id: "reviews", path: "reviews", view: "reviews", side: "staff", icon: "star", labelKey: "nav.reviews" },
  // The skin is a tab of Settings, which only someone who may change the studio's settings reaches (`sectionsFor`):
  // Adminium's sidebar offers the row to them alone (Adminium 0.3.89 reads `requires`).
  { id: "settings", path: "settings", view: "settings", side: "staff", icon: "settings", labelKey: "nav.settings", requires: SETTINGS_REQUIRES },
] as const satisfies readonly DeskNavEntry[];

/** The phone's bottom tabs: Today, Calendar, Clients and Members, the first four this person reaches; the rest are in More. */
const PHONE_TABS = ["today", "calendar", "clients", "members", "waiting"];
export function phoneTabs(sections: readonly string[]): string[] {
  return PHONE_TABS.filter((id) => sections.includes(id)).slice(0, 4);
}
