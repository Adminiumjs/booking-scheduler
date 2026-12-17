/**
 * THE MEMBERSHIPS THE PAGES KNOW OF: what is on sale (read once a visit), and the signed-in person's own (read on
 * signing in and again after every change). Memberships are on while at least one plan is on sale and one way of
 * joining is open; off, the pages show none of it: no Memberships in the header, no plans page, no members-only
 * service (unless the person's own membership covers it).
 */
import { useCallback, useEffect, useMemo, useState } from "react";

import type { CustomerDoor, Row } from "../door.ts";
import type { PublicMembership } from "./api.ts";
import type { MembershipDoor, Mine, Offer } from "./door.ts";

export interface Members {
  door: MembershipDoor | null;
  /** `reading` until Adminium answered; `off` with no door, no plan on sale or no way open. */
  state: "reading" | "on" | "off";
  offer: Offer | null;
  /** The person's own, once read; null while signed out or not read yet. */
  mine: Mine | null;
  mineFailed: boolean;
  /** Whether the install has the members' door a members-only service books through. */
  memberDoor: boolean;
  rereadMine: () => Promise<Mine | null>;
  /** The memberships in use now. */
  current: readonly PublicMembership[];
  /** Whether a membership in use covers this service. */
  covers: (serviceId: string) => boolean;
  /** The names of the plans the person holds a membership of: their classes are packs of that name. */
  planNames: ReadonlySet<string>;
}

export const MEMBERS_OFF: Members = {
  door: null,
  state: "off",
  offer: null,
  mine: null,
  mineFailed: false,
  memberDoor: false,
  rereadMine: () => Promise.resolve(null),
  current: [],
  covers: () => false,
  planNames: new Set(),
};

const isOn = (offer: Offer) => offer.plans.length > 0 && (offer.ways.provider || offer.ways.trial || offer.ways.trialWithCard || offer.ways.link);

/** The memberships state of the customer pages, kept by the app (`app.tsx`). `signedIn` is the person's row, or null. */
export function useMembersState(door: CustomerDoor, me: Row | null, open: boolean): Members {
  const calls = useMemo(() => (open ? (door.memberships?.() ?? null) : null), [door, open]);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [state, setState] = useState<Members["state"]>(calls === null ? "off" : "reading");
  const [mine, setMine] = useState<Mine | null>(null);
  const [mineFailed, setMineFailed] = useState(false);
  const [memberDoor, setMemberDoor] = useState(false);

  useEffect(() => {
    if (calls === null) {
      setState("off");
      setOffer(null);
      return;
    }
    let on = true;
    setState("reading");
    calls
      .offer()
      .then((answer) => {
        if (!on) return;
        setOffer(answer);
        setState(isOn(answer) ? "on" : "off");
      })
      .catch(() => on && setState("off"));
    void door
      .hasMemberDoor?.()
      .then((yes) => on && setMemberDoor(yes))
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [calls, door]);

  const signedIn = me !== null;
  const rereadMine = useCallback(async () => {
    if (calls === null || !door.signedIn()) {
      setMine(null);
      return null;
    }
    try {
      const answer = await calls.mine();
      setMine(answer);
      setMineFailed(false);
      return answer;
    } catch {
      setMineFailed(true);
      return null;
    }
  }, [calls, door]);

  useEffect(() => {
    if (signedIn) void rereadMine();
    else setMine(null);
  }, [signedIn, rereadMine]);

  return useMemo(() => {
    const current = (mine?.memberships ?? []).filter((m) => m.current);
    const plans = offer?.plans ?? [];
    // A member of a plan taken off sale keeps what it covers.
    const covered = new Set(current.flatMap((m) => offer?.coverOf?.[m.plan] ?? plans.find((p) => p.key === m.plan)?.services ?? []));
    const names = new Set((mine?.memberships ?? []).map((m) => plans.find((p) => p.key === m.plan)?.name).filter((n): n is string => n !== undefined));
    return { door: calls, state, offer, mine, mineFailed, memberDoor, rereadMine, current, covers: (id: string) => covered.has(id), planNames: names };
  }, [calls, state, offer, mine, mineFailed, memberDoor, rereadMine]);
}
