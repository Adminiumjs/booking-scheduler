/**
 * The demo's customer surface, for the visual run: `?gate=closed`,
 * `?gate=sign-in` or `?gate=not-member` draws the guest pages behind that
 * gate (`customer/gate.ts`), as a studio's surface switched off, for signed-in
 * customers, or for invited ones would. Read once as the page opens (the
 * demo's start rewrites the address). Anything else, or nothing, is the open
 * surface the demo always was.
 *
 * DEMO BUILD ONLY: nothing in a real build imports it.
 */
import type { Gate } from "../customer/gate.ts";

const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;
const GATES: readonly Gate[] = ["closed", "sign-in", "not-member"];

/** The gate the demo was opened behind, or null. */
export function demoGate(search: string = OPENED_WITH): Gate | null {
  const asked = new URLSearchParams(search).get("gate");
  return (GATES as readonly (string | null)[]).includes(asked) ? (asked as Gate) : null;
}
