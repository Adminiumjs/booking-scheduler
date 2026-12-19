/**
 * What the studio's pages tell Adminium for the owner's Visitors tab (Adminium 0.3.98): the screen the guest is shown,
 * by the name the manifest's customer `routes` give it, and a look at one service, by reading its row.
 *
 * Once a change, never a render: each is an effect keyed on plain values (the screen's name and which page, the
 * service's id), never on a function. Nothing is sent for the gate or for an address that names nothing. Adminium
 * decides whether any of it is counted, and asks the guest first where the owner said so; the pages keep no consent of
 * their own.
 */
import { useEffect } from "react";

import type { CustomerDoor } from "./door.ts";
import type { Route, Screen } from "./route.ts";

/** Each screen by its name in the manifest's customer `routes`; null: not counted (the gate, an address that names nothing). */
export const SCREEN_NAMES: Readonly<Record<Screen, string | null>> = {
  home: "home",
  book: "book",
  booking: "booking",
  paid: "paid",
  find: "find",
  signIn: "signIn",
  account: "account",
  reviews: "reviews",
  review: "review",
  giftCards: "giftCards",
  packs: "packs",
  help: "help",
  policy: "policy",
  privacy: "privacy",
  terms: "terms",
  legalNotice: "legalNotice",
  withdrawal: "withdrawal",
  withdraw: "withdraw",
  cancel: "cancel",
  expired: "expired",
  plans: "plans",
  membership: "membership",
  page: "page",
  gate: null,
  notFound: null,
};

/** The screen shown now and which one it is (`page\nour-story`): one of the studio's pages is a new screen for each address. */
export function shownScreen(drawn: Screen, route: Pick<Route, "address">): string | null {
  const name = SCREEN_NAMES[drawn];
  if (name === null) return null;
  return drawn === "page" ? `${name}\n${route.address ?? ""}` : name;
}

/** Tell Adminium each screen the guest is shown: once a change. */
export function useSeenScreen(door: Pick<CustomerDoor, "seen">, drawn: Screen, route: Pick<Route, "address">): void {
  const shown = shownScreen(drawn, route);
  useEffect(() => {
    if (shown !== null) door.seen?.(shown.split("\n")[0]!);
  }, [door, shown]);
}

/** Tell Adminium the guest looks at one service (picked to book): its row is read, once for each service picked. */
export function useLookedService(door: Pick<CustomerDoor, "looked">, serviceId: string | null): void {
  useEffect(() => {
    if (serviceId !== null) door.looked?.(serviceId);
  }, [door, serviceId]);
}
