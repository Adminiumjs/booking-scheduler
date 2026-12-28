/**
 * A CUSTOMER'S POINTS ON THE GUEST PAGES: the studio's program (read once a visit, where Offers & gift cards keeps
 * one), the signed-in person's own balance, months, rewards and entries, and what they press: join, swap, undo, leave.
 *
 * A press counts once: its key goes with it, and what came of it is read from the points themselves, never from the
 * answer. So a lost answer, or one sent twice, never tells somebody it failed when it did not.
 */
import { PublicApiError } from "@adminiumjs/public-client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { brings, keptAfterLeaving, type HeldReward, type MyPoints, type PointsAct, type PointsProgram, type PointsReward } from "../../points.ts";
import type { CustomerDoor, Row } from "../door.ts";

export type PointsDone = "joined" | "swapped" | "undone" | "left" | "leftKept";

/** How long the program is good as it was read: an owner may change the rate while a page stands open. */
const PROGRAM_GOOD_MS = 5 * 60_000;

export interface Points {
  /** Null where the studio keeps none, and until it was read. */
  program: PointsProgram | null;
  /** The signed-in person's own; null until read, and for nobody signed in. */
  mine: MyPoints | null;
  busy: boolean;
  /** What the last press came to; null before one, and once it is said elsewhere. */
  done: PointsDone | "failed" | null;
  /** Reads the person's points again. */
  reread: () => Promise<MyPoints | null>;
  /** Does what was pressed, once. The reward a swap made, or whether it did. */
  act: (act: PointsAct) => Promise<{ did: boolean; made: HeldReward | null }>;
  hush: () => void;
  /** What is kept of the person after they leave, as it stands now. */
  keeps: () => ReturnType<typeof keptAfterLeaving>;
}

export const NO_POINTS: Points = { program: null, mine: null, busy: false, done: null, reread: () => Promise.resolve(null), act: () => Promise.resolve({ did: false, made: null }), hush: () => undefined, keeps: () => null };

const DONE: Record<PointsAct["kind"], PointsDone> = { join: "joined", swap: "swapped", undo: "undone", leave: "left" };

/** Whether what was pressed is so now, as the points say it. */
function came(act: PointsAct, before: MyPoints | null, now: MyPoints): { did: boolean; made: HeldReward | null } {
  if (act.kind === "join") return { did: now.member !== null, made: null };
  if (act.kind === "leave") return { did: now.member === null, made: null };
  if (act.kind === "undo") return { did: !now.held.some((one) => one.id === act.voucher), made: null };
  const had = new Set((before?.held ?? []).map((one) => one.id));
  const made = now.held.find((one) => !had.has(one.id)) ?? null;
  return { did: made !== null, made };
}

/** The points state of the guest pages, kept by the app (`app.tsx`). `me` is the signed-in person's row, or null. */
export function usePointsState(door: CustomerDoor, me: Row | null, open: boolean, today: () => string): Points {
  const [program, setProgram] = useState<PointsProgram | null>(null);
  const [mine, setMine] = useState<MyPoints | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Points["done"]>(null);
  const day = useRef(today);
  day.current = today;
  const last = useRef<MyPoints | null>(null);
  const acting = useRef(false);

  useEffect(() => {
    let on = true;
    if (!open || door.pointsProgram === undefined) {
      setProgram(null);
      return;
    }
    const first = door.pointsProgram().then(
      (found) => {
        if (on) setProgram(found);
        return found !== null;
      },
      () => {
        if (on) setProgram(null);
        return false;
      },
    );
    // Read again now and then while it is looked at. A read that fails leaves what is shown.
    const id = setInterval(() => {
      if (document.visibilityState === "hidden") return;
      void first.then((has) => (has ? door.pointsProgram!() : null)).then(
        (found) => on && found !== null && setProgram((had) => (JSON.stringify(had) === JSON.stringify(found) ? had : found)),
        () => undefined,
      );
    }, PROGRAM_GOOD_MS);
    return () => {
      on = false;
      clearInterval(id);
    };
  }, [door, open]);

  const who = me === null ? null : String(me["id"]);
  const holder = useRef(who);
  holder.current = who;
  const keep = (next: MyPoints | null) => {
    last.current = next;
    setMine(next);
  };
  const reread = useCallback(async () => {
    const asked = holder.current;
    if (program === null || door.myPoints === undefined || asked === null) {
      keep(null);
      return null;
    }
    try {
      const next = await door.myPoints(program, day.current());
      // Signed out, or somebody else, while it was read.
      if (holder.current !== asked) return null;
      keep(next);
      return next;
    } catch {
      // Not read: what was shown stays.
      return null;
    }
  }, [door, program]);

  useEffect(() => {
    setDone(null);
    keep(null);
    void reread();
  }, [who, reread]);

  const act = useCallback(
    async (wanted: PointsAct) => {
      const nothing = { did: false, made: null };
      if (acting.current || door.pointsAct === undefined) return nothing;
      acting.current = true;
      setBusy(true);
      setDone(null);
      const before = last.current;
      const key = door.newKey();
      try {
        try {
          await door.pointsAct(wanted, key);
        } catch (error) {
          // No answer: the same press again, by its key, counts once whatever came of the first.
          if (!(error instanceof PublicApiError) || error.status === 0 || error.status >= 500) await door.pointsAct(wanted, key).catch(() => undefined);
        }
        const now = await reread();
        const result = now === null ? nothing : came(wanted, before, now);
        setDone(!result.did ? "failed" : wanted.kind === "leave" && keptAfterLeaving(before, Date.parse(day.current())) !== null ? "leftKept" : DONE[wanted.kind]);
        return result;
      } finally {
        acting.current = false;
        setBusy(false);
      }
    },
    [door, reread],
  );
  const hush = useCallback(() => setDone(null), []);
  const keeps = useCallback(() => keptAfterLeaving(mine, Date.parse(day.current())), [mine]);

  return useMemo(() => ({ program, mine, busy, done, reread, act, hush, keeps }), [program, mine, busy, done, reread, act, hush, keeps]);
}

/** What somebody can get with what they have now, and what comes next: the figures the page shows, all from the balance. */
export function standing(mine: MyPoints, program: PointsProgram): { points: number; open: number; best: PointsReward | null; next: PointsReward | null } {
  const balance = mine.member?.balance ?? 0;
  const here = program.rewards.filter((one) => one.here);
  return {
    // Below nothing (a refund in another app took back more than was left) they read nothing, and how much is still open.
    points: Math.max(0, balance),
    open: Math.max(0, -balance),
    best: here.filter((one) => one.points <= balance).at(-1) ?? null,
    next: here.find((one) => one.points > balance) ?? null,
  };
}

/** The reward to offer while booking for points not swapped yet: money off, the most the balance and the visit allow. */
export function offerFor(mine: MyPoints, program: PointsProgram, net: number): PointsReward | null {
  const balance = mine.member?.balance ?? 0;
  return program.rewards.filter((one) => one.here && one.worth === "amount" && one.points <= balance && one.minSpend <= net).at(-1) ?? null;
}

/** What this visit brings, or 0: only for a member, on their own address. */
export function visitBrings(mine: MyPoints | null, program: PointsProgram | null, net: number, email: string, person: string): number {
  if (program === null || mine?.member == null) return 0;
  return email.trim().toLowerCase() === person.trim().toLowerCase() ? brings(program.rules, net) : 0;
}
