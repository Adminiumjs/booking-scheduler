/**
 * What every desk screen reaches through React: the door into Adminium, and
 * the hooks that read the rows and run a write.
 *
 * A write is run the same way everywhere: while it is on, the screen says so;
 * when it is done, the rows are read again (Adminium's figures, never the
 * screen's guess); when it is refused, the refusal is said in the reader's
 * words, and the rows are read again too, so the screen shows what is true now.
 */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import type { DeskData, DeskDoor } from "./door.ts";
import { guestFits, withBookablePerson, type WaitFit } from "./facts.ts";
import { same } from "./wire.ts";
import { useDeskT, type DeskT } from "./i18n/index.ts";
import { toast, useDesk } from "./store.ts";
import { isApiError } from "./wire.ts";

export interface DeskEnv {
  door: DeskDoor;
  /** Where the desk goes once its person signed out. */
  leave?: () => void;
}

const Ctx = createContext<DeskEnv | null>(null);

export function DeskProvider({ env, children }: { env: DeskEnv; children: ReactNode }) {
  return <Ctx.Provider value={env}>{children}</Ctx.Provider>;
}

export function useEnv(): DeskEnv {
  const env = useContext(Ctx);
  if (env === null) throw new Error("useEnv() outside <DeskProvider>");
  return env;
}

/** Adminium's console actions this person holds; empty until read. A link they could not follow is not drawn (ACC-12). */
export function useSystemActions(): readonly string[] {
  const { door } = useEnv();
  const [held, setHeld] = useState<readonly string[]>([]);
  useEffect(() => {
    let live = true;
    void door.systemActions().then((got) => live && setHeld(got));
    return () => {
      live = false;
    };
  }, [door]);
  return held;
}

/** The rows last read. The shell renders the screens only once there are some. */
export function useData(): DeskData {
  const data = useDesk((s) => s.data);
  if (data === null) throw new Error("useData() before the first read");
  return data;
}

/** The waiting entries' fits, by the guest's rule (cQ33). One entry that cannot be read shows none and stops nothing. */
async function loadFits(door: DeskDoor, data: DeskData): Promise<Record<string, WaitFit[]>> {
  if (!door.who().can("waitlist", "update")) return {};
  const { zone } = door.facts();
  const now = door.now();
  const out: Record<string, WaitFit[]> = {};
  await Promise.all(
    data.waitlist
      .filter((entry) => entry["state"] === "waiting")
      .map(async (entry) => {
        try {
          const service = entry["service_id"] as string;
          const named = (entry["team_id"] as string | null) ?? null;
          const day = String(entry["day"]).slice(0, 10);
          let slots = await door.slots({ service, person: named, day });
          if (named === null) {
            const offered = data.team.filter((p) => p["active"] !== false && p["bookable_online"] !== false && data.teamServices.some((l) => same(l["team_id"], p.id) && same(l["service_id"], service)));
            // Only when the first free person cannot take it online is each person asked.
            if (slots.some((s) => s.state === "free" && !offered.some((p) => same(p.id, s.resource)))) {
              const own = await Promise.all(offered.map(async (p) => ({ person: p.id, slots: await door.slots({ service, person: p.id, day }) })));
              slots = withBookablePerson(slots, data, own);
            }
          }
          out[String(entry.id)] = guestFits(slots, entry, data, now, zone);
        } catch {
          out[String(entry.id)] = [];
        }
      }),
  );
  return out;
}

/** How long the desk waits, when the server asked it to slow down before anything was drawn, to try again by itself. */
export const SLOW_DOWN_MS = 20_000;

/** The newest read asked for: an older one that answers late is dropped, so a row never flips back after a write. */
let latestRead = 0;
/** The read on its way. The rows are read one at a time: a clock tick during a slow read must not pile another on top. */
let reading: Promise<void> | null = null;
let tryAgain: ReturnType<typeof setTimeout> | null = null;

async function readOnce(door: DeskDoor, mine: number): Promise<void> {
  try {
    const data = await door.load();
    const fits = await loadFits(door, data);
    if (mine === latestRead) useDesk.setState({ data, fits, failure: null, slowedDown: false });
  } catch (error) {
    if (mine !== latestRead) return;
    const slowedDown = isApiError(error) && error.status === 429;
    useDesk.setState({ failure: error instanceof Error ? error.message : String(error), slowedDown });
    // With nothing on the screen there is no minute's tick to count on being seen: come back by itself.
    if (slowedDown && useDesk.getState().data === null) {
      tryAgain = setTimeout(() => {
        tryAgain = null;
        void reload(door);
      }, SLOW_DOWN_MS);
    }
  }
}

async function readUntilCurrent(door: DeskDoor): Promise<void> {
  try {
    let mine: number;
    do {
      mine = latestRead;
      await readOnce(door, mine);
    } while (mine !== latestRead);
  } finally {
    reading = null;
  }
}

/** Read every row again, and keep them. A read asked for during another runs when that one ends. */
export function reload(door: DeskDoor): Promise<void> {
  latestRead += 1;
  if (tryAgain !== null) {
    clearTimeout(tryAgain);
    tryAgain = null;
  }
  reading ??= readUntilCurrent(door);
  return reading;
}

/** A refusal, in the reader's words: by its code, never its message, except as the last resort. */
export function refusalWords(t: DeskT, error: unknown): { text: string; tone: "warn" | "danger" } {
  if (isApiError(error)) {
    const reason = String(error.params["reason"] ?? "");
    if (error.code === "BOOKING_TAKEN" && reason === "busy") return { text: t("err.busy"), tone: "warn" };
    if (error.code === "BOOKING_TAKEN" && reason === "buffer") return { text: t("err.buffer"), tone: "warn" };
    if (error.code === "BOOKING_TAKEN") return { text: t("err.taken"), tone: "warn" };
    if (error.code === "BOOKING_BUSY") return { text: t("err.tryAgain"), tone: "warn" };
    if (error.code === "ROW_CHANGED" || error.code === "WRITE_CONFLICT" || error.code === "STATE_MOVE_REFUSED") return { text: t("err.moved"), tone: "warn" };
    // A membership moved on since the panel was read, or settings someone else saved meanwhile.
    // What Offers & gift cards should have done with this write, while it is switched off or gone.
    if (reason === "add-on-off" || reason === "add-on-unavailable" || error.code === "ADD_ON_OFF") return { text: t("err.offersOff"), tone: "warn" };
    // What was sold was used since the screen was read, so its sale is not cancelled and no money goes back.
    if (error.code === "POSTING_REFUSED" && (reason === "used-up" || reason === "used")) return { text: t("err.saleUsed"), tone: "warn" };
    if (error.code === "REFUND_DISPUTED") return { text: t("sales.disputed"), tone: "warn" };
    if (error.code === "REFUND_NOT_NOW") return { text: t("sales.notNow"), tone: "warn" };
    if (error.code === "BALANCE_EXCEEDED") return { text: t("err.moreThanLeft"), tone: "warn" };
    if (reason === "not-now") return { text: t("err.memberNotNow"), tone: "warn" };
    if (reason === "stale") return { text: t("err.moved"), tone: "warn" };
    if (error.status === 403) return { text: t("err.notAllowed"), tone: "danger" };
  }
  return { text: t("err.refused", { why: error instanceof Error ? error.message : String(error) }), tone: "danger" };
}

/** A write as a screen runs it: `busy` while it is on, the rows read again after, a refusal said in a toast. */
export function useRun(): { busy: boolean; run: (work: (door: DeskDoor, data: DeskData) => Promise<string | null | undefined | void>) => Promise<boolean> } {
  const { door } = useEnv();
  const t = useDeskT();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (work: (door: DeskDoor, data: DeskData) => Promise<string | null | undefined | void>) => {
      const data = useDesk.getState().data;
      if (data === null) return false;
      setBusy(true);
      try {
        const said = await work(door, data);
        if (typeof said === "string") toast(said, "pos");
        return true;
      } catch (error) {
        const words = refusalWords(t, error);
        toast(words.text, words.tone);
        return false;
      } finally {
        await reload(door);
        setBusy(false);
      }
    },
    [door, t],
  );
  return { busy, run };
}
