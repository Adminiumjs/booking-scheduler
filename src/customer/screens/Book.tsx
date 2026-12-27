/**
 * G2, Book: four steps with a summary beside them (the comp's lines 248–434),
 * and Move, which is step 3 of the same page.
 *
 * Times come from Adminium, one read per strip and one per day. A pick is judged
 * again when it is saved: a time lost in between comes back to step 3 with the
 * nearest free ones.
 */
import { payLinkProps, rememberPayReturn, watchPayment, type FramePayState } from "@adminiumjs/public-client/frame";
import { PublicApiError } from "@adminiumjs/public-client";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { A, useApp, type Service } from "../app.tsx";
import type { Booked, Held, Priced, Row } from "../door.ts";
import { addDays, dayNumber, dayOf, firstName, fmtDay, fmtMoney, fmtRange, fmtTime, hhmm, initials, momentOf, monthShort, weekdayShort } from "../format.ts";
import { AcceptLine, ContractButton, StepsFold, useLegal } from "../legal.tsx";
import { Blank, Err, Icon, Rows } from "../parts.tsx";
import { heldCode, type HeldReward } from "../../points.ts";
import { said } from "../memberships/parts.tsx";
import { PointsMark, PointsSaid, RewardOffer, usePointsWords, useSwap } from "../points/parts.tsx";
import { offerFor, visitBrings } from "../points/state.ts";
import { isMembershipPack, packsInOrder } from "../memberships/state.ts";
import { doorFor, dueNow, letGoLine, looksLikeEmail, memberDoor, nearestTimes, nextFreeDay, partOf, refusalOf, usesLeft, type BookingDoor, type DayPart, type Refusal, type StripDay } from "../rules.ts";
import { NAME_MAX } from "../../limits.ts";
import { lookAtPhone, textsPossible } from "../phone.ts";
import { keepBooking } from "../session.ts";
import { useTint } from "../worn.ts";
import { useLookedService } from "../visits.ts";
import type { Word } from "../words/index.ts";

/** The withdrawal period: a visit less than this after the booking asks for the early-start tick. */
const WITHDRAWAL_MS = 14 * 24 * 3_600_000;

const STRIP = 14;
const ANYONE = "any";

interface Slot {
  minutes: number;
}

export interface MoveTarget {
  id: string;
  code: string;
  serviceId: string;
  teamId: string | null;
  anyone: boolean;
  startsAt: string;
  signedIn: boolean;
  paidLine: string | null;
}

const PARTS: { part: DayPart; word: Word; icon: string }[] = [
  { part: "morning", word: "morning", icon: "sunrise" },
  { part: "afternoon", word: "afternoon", icon: "sun" },
  { part: "evening", word: "evening", icon: "sunset" },
];

const REFUSAL_WORD: Partial<Record<Refusal, Word>> = {
  busy: "busyRetry",
  "not-offered": "notOffered",
  "too-late": "tooLate",
  "limit-guest": "limitGuest",
  "limit-customer": "limitCustomer",
  paused: "paused",
  off: "bookingOff",
  rate: "rateLimited",
  network: "offline",
  "terms-moved": "termsMoved",
  "offers-off": "offersOff",
  "offers-refused": "offersRefused",
  unknown: "somethingWrong",
};

function useStrip(serviceId: string | null, who: string | null, exclude: string | undefined, from: string, viaLink: boolean) {
  const { door } = useApp();
  const [days, setDays] = useState<StripDay[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (serviceId === null) return;
    const ctl = new AbortController();
    setDays(null);
    setFailed(false);
    door
      .days(serviceId, who, from, STRIP, exclude, ctl.signal, viaLink)
      .then((d) => setDays(d as StripDay[]))
      .catch(() => {
        if (!ctl.signal.aborted) setFailed(true);
      });
    return () => ctl.abort();
  }, [door, serviceId, who, from, exclude, viaLink, attempt]);
  return { days, setDays, failed, retry: () => setAttempt((n) => n + 1) };
}

export default function Book({ move }: { move?: MoveTarget }) {
  const app = useApp();
  const legal = useLegal();
  const tint = useTint();
  const { t, clock, studio, door, route, me, now, go, frame, locale, announce, toast, rereadLegal, members, points, meComing } = app;
  const f = usePointsWords();
  const swap = useSwap();
  const today = dayOf(clock, new Date(now()).toISOString());

  const moving = move !== undefined;
  const askedService = move?.serviceId ?? route.query.get("service");
  const askedWho = route.query.get("with");
  const initialService = studio.services.find((s) => s.id === askedService) ?? null;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(moving ? 3 : initialService !== null ? (askedWho !== null ? 3 : 2) : 1);
  const [cat, setCat] = useState<string | null>(null);
  const [service, setService] = useState<Service | null>(initialService);
  const [who, setWho] = useState<string>(moving ? (move.anyone ? ANYONE : (move.teamId ?? ANYONE)) : (askedWho ?? ANYONE));
  const startDay = moving ? dayOf(clock, move.startsAt) : today;
  const [from, setFrom] = useState(moving && startDay >= today ? startDay : today);
  const [day, setDay] = useState<string | null>(moving ? startDay : null);
  const [time, setTime] = useState<number | null>(null);
  const [times, setTimes] = useState<Slot[] | null>(null);
  const [timesFailed, setTimesFailed] = useState(false);
  const [lost, setLost] = useState<{ minutes: number; word: "taken" | "noLongerFits" } | null>(null);
  const [form, setForm] = useState({ name: String(me?.["name"] ?? ""), email: String(me?.["email"] ?? ""), phone: String(me?.["phone"] ?? ""), note: "", noReview: false, texts: false });
  const [errs, setErrs] = useState<{ name?: boolean; email?: boolean }>({});
  const [refused, setRefused] = useState<Refusal | null>(null);
  const [saving, setSaving] = useState(false);
  const [held, setHeld] = useState<Held | null>(null);
  const [heldFailed, setHeldFailed] = useState(false);
  // The box for texts is drawn only when the studio can send them: unknown until asked, and hidden on any doubt.
  const [textsReady, setTextsReady] = useState(false);
  const [packs, setPacks] = useState<Row[]>([]);
  // Offers is being asked which packs this visit can use: until it answers, nothing is booked past them.
  const [askingPacks, setAskingPacks] = useState(false);
  // What the visit comes to for this person, and with the reward picked: Adminium's figures, asked with nothing saved.
  const [price, setPrice] = useState<Priced | null>(null);
  const [reward, setReward] = useState<HeldReward | null>(null);
  const [rewarded, setRewarded] = useState<Priced | null>(null);
  const [rewardErr, setRewardErr] = useState<string | null>(null);
  const [replayed, setReplayed] = useState(false);
  const [usePack, setUsePack] = useState(route.query.get("pack"));
  // The early-start tick, whether this install's door takes it, and whether Adminium asked for it.
  const [early, setEarly] = useState(false);
  const [tickErr, setTickErr] = useState(false);
  const [takesTick, setTakesTick] = useState(false);
  const [serverAsked, setServerAsked] = useState(false);
  const [useCard, setUseCard] = useState<string | null>(null);
  const [wl, setWl] = useState<"idle" | "form" | "added">("idle");
  const [wlForm, setWlForm] = useState({ name: String(me?.["name"] ?? ""), email: String(me?.["email"] ?? "") });
  const [wlErrs, setWlErrs] = useState<{ name?: boolean; email?: boolean; refused?: boolean }>({});
  const [frameWait, setFrameWait] = useState<{ payUrl: string; row: Row; token: string | null } | null>(null);
  const clientKey = useRef<{ sig: string; key: string } | null>(null);
  const wlKey = useRef(door.newKey());

  const teamId = who === ANYONE ? null : who;
  const exclude = move?.id;
  const viaLink = moving && !move.signedIn;
  // A service picked to book is a look at it, counted on the owner's Visitors tab; moving a booking looks at none.
  useLookedService(door, moving ? null : (service?.id ?? null));
  const { days: strip, setDays: setStrip, failed: stripFailed, retry: retryStrip } = useStrip(step >= 3 && service !== null ? service.id : null, teamId, exclude, from, viaLink);

  useEffect(() => {
    let live = true;
    void door.textsReady().then((ready) => {
      if (live) setTextsReady(ready);
    });
    return () => {
      live = false;
    };
  }, [door]);

  useEffect(() => {
    setForm((f) => ({ ...f, name: f.name || String(me?.["name"] ?? ""), email: f.email || String(me?.["email"] ?? ""), phone: f.phone || String(me?.["phone"] ?? "") }));
    if (me !== null) {
      door
        .held()
        .then((h) => {
          setHeld(h);
          setHeldFailed(false);
        })
        .catch(() => setHeldFailed(true));
    }
  }, [me, door]);

  // The first open day of the strip, unless one is already picked inside it.
  useEffect(() => {
    if (strip === null || strip.length === 0) return;
    if (day !== null && strip.some((d) => d.date === day)) return;
    if (day !== null && day >= from && day < addDays(from, STRIP)) return;
    setDay((strip.find((d) => d.state === "open" && d.open > 0) ?? strip[0]!).date);
  }, [strip, day, from]);

  const loadTimes = useCallback(
    (signal?: AbortSignal) => {
      if (service === null || day === null) return;
      setTimes(null);
      setTimesFailed(false);
      door
        .times(service.id, teamId, day, exclude, signal, viaLink)
        .then((list) => setTimes(list.filter((s) => s.state === "free").map((s) => ({ minutes: hhmm(s.time) }))))
        .catch(() => {
          // A read that failed is not a day with no times: it must not offer the waiting list.
          if (signal?.aborted !== true) setTimesFailed(true);
        });
    },
    [door, service, day, teamId, exclude, viaLink],
  );

  useEffect(() => {
    if (step !== 3) return;
    const ctl = new AbortController();
    loadTimes(ctl.signal);
    return () => ctl.abort();
  }, [step, loadTimes]);

  const doer = (id: string | null) => studio.team.find((p) => p.id === id) ?? null;
  const person = doer(teamId);
  const whoName = person?.name ?? t("anyone");
  // The box for texts: hidden with no number, off for +86, and a typed number it cannot read is only pointed out (A5, rules 5, 6).
  const phoneLook = textsReady ? lookAtPhone(form.phone) : "none";
  const textsTicked = form.texts && textsPossible(phoneLook);
  const checkNumber = textsTicked && phoneLook === "unreadable";
  const pack = packs.find((p) => String(p["id"]) === usePack) ?? null;
  const cards = useMemo(() => (held?.cards ?? []).filter((c) => Number(c["balance"] ?? 0) > 0), [held]);
  const card = cards.find((c) => String(c["id"]) === useCard) ?? null;

  // A members-only service books through the members' door, for a member whose plan covers it; anyone else is shown
  // the way to join instead of the steps.
  const joinFirst = service !== null && service.membersOnly && !members.covers(service.id);
  const door0: BookingDoor | null = service === null ? null : service.membersOnly ? memberDoor(members.covers(service.id), members.memberDoor) : doorFor(service, studio.ownerSwitch, studio.rows.paymentsOnline);
  const byMembership = door0 === "member";

  // Which of the packs held this visit can use is Offers' to say, asked with the visit itself and with nothing saved.
  useEffect(() => {
    setPacks([]);
    setAskingPacks(false);
    if (step !== 4 || service === null || day === null || time === null || door0 === null || me === null) return;
    const candidates = byMembership ? [] : packsInOrder((held?.packs ?? []).filter((p) => p["worth"] === "pack" && usesLeft(p) > 0));
    if (candidates.length === 0) return;
    let on = true;
    setAskingPacks(true);
    const asked = { service_id: service.id, ...(teamId === null ? {} : { team_id: teamId }), starts_at: momentOf(clock, day, time), name: String(me["name"] ?? form.name), email: String(me["email"] ?? form.email), language: locale, channel: frame === null ? ("page" as const) : ("embed" as const) };
    Promise.all(candidates.map(async (p) => ((await door.packCovers(door0, asked, p["id"])) ? p : null)))
      .then((list) => {
        if (!on) return;
        const usable = list.filter((p): p is Row => p !== null);
        setPacks(usable);
        // A membership's classes that end sooner than anything else come first, and are picked unless the person
        // picked otherwise.
        const first = usable[0];
        if (first !== undefined && isMembershipPack(first, members.planNames)) setUsePack((now) => now ?? String(first["id"]));
      })
      .catch(() => {
        if (on) setHeldFailed(true);
      })
      .finally(() => {
        if (on) setAskingPacks(false);
      });
    return () => {
      on = false;
    };
    // The form's own fields are not part of the question.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, service, day, time, teamId, door0, me, held, door, clock, locale, frame]);
  const coveredByPack = pack !== null;

  // Points: what the visit comes to for the signed-in person (a member's price is Offers' to say), so what it brings and
  // what a reward takes off are said from Adminium's own figures. A visit a pack or a plan pays comes to nothing.
  const pointsHere = !moving && step === 4 && door.priceVisit !== undefined && points.program !== null && points.mine !== null && (points.mine.member !== null || points.mine.held.length > 0) && !coveredByPack && !byMembership;
  const priceAsk = pointsHere && service !== null && day !== null && time !== null && door0 !== null && me !== null ? JSON.stringify([door0, service.id, teamId, momentOf(clock, day, time)]) : null;
  const priceValues = (starts: string) => ({ service_id: service!.id, ...(teamId === null ? {} : { team_id: teamId }), starts_at: starts, name: String(me?.["name"] ?? form.name), email: String(me?.["email"] ?? form.email), language: locale, channel: frame === null ? ("page" as const) : ("embed" as const) });
  useEffect(() => {
    // Another visit, or one a pack pays now: the reward goes back to the person's hand, and is offered again.
    setPrice(null);
    setReward(null);
    setRewarded(null);
    setRewardErr(null);
    if (priceAsk === null || door0 === null || day === null || time === null) return;
    let on = true;
    door.priceVisit!(door0, priceValues(momentOf(clock, day, time)), null).then(
      (got) => on && setPrice(got),
      // Not priced: the visit books as ever, and only what it would bring goes unsaid.
      () => undefined,
    );
    return () => {
      on = false;
    };
    // The form's own fields are not part of the question.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priceAsk, door]);
  const rewardAsk = useRef(0);
  const takeReward = async (held: HeldReward) => {
    if (priceAsk === null || door0 === null || day === null || time === null) return;
    const mine = (rewardAsk.current += 1);
    setReward(held);
    setRewarded(null);
    setRewardErr(null);
    setRefused(null);
    points.hush();
    try {
      const got = await door.priceVisit!(door0, priceValues(momentOf(clock, day, time)), held.id);
      if (mine === rewardAsk.current) setRewarded(got);
    } catch (error) {
      if (mine !== rewardAsk.current) return;
      setReward(null);
      setRewardErr(rewardWords(error));
    }
  };
  const dropReward = () => {
    rewardAsk.current += 1;
    setReward(null);
    setRewarded(null);
  };
  const rewardWords = (error: unknown): string => {
    const said = error instanceof PublicApiError ? error.params["reason"] : null;
    if (said === "needs-minimum" && error instanceof PublicApiError) return t("points.err.minimum", { amount: f.money(Number(error.params["amount"] ?? 0)) });
    if (said === "not-for-these-items") return t("points.err.items");
    const why = refusalOf(error, door.signedIn());
    return t(why === "offers-off" ? "points.err.off" : why === "network" || why === "rate" ? REFUSAL_WORD[why]! : "points.err.invalid");
  };
  const rewardOff = rewarded === null || price === null ? 0 : Math.max(0, Math.round((rewarded.discount - price.discount) * 100) / 100);
  const priced = rewarded ?? price;
  const net = priced === null ? 0 : Math.max(0, priced.price - priced.discount);
  const heldReward = points.mine?.held.find((one) => one.here) ?? null;
  const offer = heldReward === null && points.mine !== null && points.program !== null && net > 0 ? offerFor(points.mine, points.program, net) : null;
  const visitPoints = pointsHere && price !== null ? visitBrings(points.mine, points.program, net, form.email, String(me?.["email"] ?? "")) : 0;

  const due = service === null ? 0 : priced !== null ? priced.due : dueNow(service, door0);
  // What the person holds is still being asked after: the button waits, or it would book past a pack or a reward.
  const checking = !moving && step === 4 && (meComing || (me !== null && held === null && !heldFailed) || askingPacks || points.busy || (reward !== null && rewarded === null));
  const paused = service !== null && door0 === null && !joinFirst;

  const payRow = () => {
    if (moving) return move.paidLine ?? t("payStudio");
    if (byMembership) return t("mb.includedPay");
    if (coveredByPack) return t("packPay", { pack: String(pack["public_name"] ?? pack["name"] ?? "") });
    // A reward worth the whole visit: nothing is left to pay, here or there.
    if (rewarded !== null && net === 0) return fmtMoney(clock, 0);
    if (service === null || due === 0) return t("payStudio");
    return service.online === "full" ? t("payFull", { amt: fmtMoney(clock, due) }) : t("payDeposit", { amt: fmtMoney(clock, due) });
  };
  const whenText = day === null ? "—" : time === null ? fmtDay(clock, day) : `${fmtDay(clock, day)} · ${service === null ? fmtTime(clock, time) : fmtRange(clock, time, time + service.minutes)}`;
  const policy = [t("policyShort", { n: studio.cancelHours }), coveredByPack || useCard !== null ? t("policyUse") : due > 0 ? (service?.online === "full" ? t("policyFull") : t("policyDeposit")) : null].filter((x) => x !== null).join(" ");

  // When the tick is asked for, as Adminium decides it (`early_start_needed`): not leisure, and the visit less than 14
  // days away; or a visit from a pack bought less than 14 days before it (the signed-in customer's own last pack).
  const slotAt = day !== null && time !== null ? new Date(momentOf(clock, day, time)).getTime() : null;
  const packBought = me?.["pack_bought_at"] ? Date.parse(String(me["pack_bought_at"])) : Number.NaN;
  const needsTick =
    !moving &&
    service !== null &&
    slotAt !== null &&
    ((!service.leisure && slotAt - now() < WITHDRAWAL_MS) || (coveredByPack && !Number.isNaN(packBought) && slotAt - packBought < WITHDRAWAL_MS));
  const askTick = serverAsked || (takesTick && needsTick);
  // A new time or service is a new question: Adminium's last answer was for the one before.
  useEffect(() => {
    setServerAsked(false);
    setTickErr(false);
  }, [service, day, time, usePack]);
  useEffect(() => {
    if (door0 === null || moving) return;
    let on = true;
    void door
      .takesTick(door0)
      .catch(() => false)
      .then((yes) => {
        if (on) setTakesTick(yes);
      });
    return () => {
      on = false;
    };
  }, [door, door0, moving]);

  const pickService = (s: Service) => {
    setService(s);
    setWho(ANYONE);
    setDay(null);
    setTime(null);
    setFrom(today);
    setUsePack(null);
    setUseCard(null);
    setLost(null);
    setStep(2);
  };

  const pickWho = (id: string) => {
    setWho(id);
    setDay(null);
    setTime(null);
    setFrom(today);
    setLost(null);
    setWl("idle");
    setStep(3);
  };

  const pickDay = (date: string) => {
    setDay(date);
    setTime(null);
    setLost(null);
    setWl("idle");
    announce(fmtDay(clock, date));
  };

  const backToDay = async (minutes: number, word: "taken" | "noLongerFits") => {
    setStep(3);
    setTime(null);
    setLost({ minutes, word });
    if (service !== null) {
      door.days(service.id, teamId, from, STRIP, exclude, undefined, viaLink).then((d) => setStrip(d as StripDay[])).catch(() => undefined);
      loadTimes();
    }
  };

  const saveMove = async () => {
    if (!moving || day === null || time === null) return;
    setSaving(true);
    setRefused(null);
    try {
      await door.moveBooking(move.id, momentOf(clock, day, time), teamId, move.signedIn);
      toast(t("moved", { when: `${fmtDay(clock, day)}, ${fmtTime(clock, time)}` }));
      go(`/b?id=${move.id}`, { replace: true });
    } catch (error) {
      const why = refusalOf(error, door.signedIn());
      if (why === "taken" || why === "no-longer-fits") await backToDay(time, why === "taken" ? "taken" : "noLongerFits");
      else setRefused(why);
    } finally {
      setSaving(false);
    }
  };

  const confirm = async (e?: FormEvent) => {
    e?.preventDefault();
    if (service === null || day === null || time === null || door0 === null || checking || saving) return;
    const bad = { ...(form.name.trim() === "" ? { name: true } : {}), ...(looksLikeEmail(form.email) ? {} : { email: true }) };
    setErrs(bad);
    if (bad.name === true || bad.email === true) {
      document.getElementById(bad.name === true ? "lm-name" : "lm-email")?.focus();
      return;
    }
    if (askTick && !early) {
      setTickErr(true);
      document.getElementById("lm-early")?.focus();
      announce(legal.l("tickError"));
      return;
    }
    setSaving(true);
    setRefused(null);
    const values = {
      service_id: service.id,
      ...(teamId === null ? {} : { team_id: teamId }),
      starts_at: momentOf(clock, day, time),
      name: form.name.trim(),
      email: form.email.trim(),
      ...(form.phone.trim() === "" ? {} : { phone: form.phone.trim() }),
      ...(form.note.trim() === "" ? {} : { note: form.note.trim() }),
      language: locale,
      channel: frame === null ? ("page" as const) : ("embed" as const),
      no_review: form.noReview,
      texts: textsReady && form.texts && textsPossible(lookAtPhone(form.phone)),
      early: askTick && early,
    };
    const sig = JSON.stringify([values, pack?.["id"] ?? null, reward?.id ?? null, useCard]);
    if (clientKey.current?.sig !== sig) clientKey.current = { sig, key: door.newKey() };
    const packCode = pack !== null ? [`held:${String(pack["id"])}`] : reward !== null ? [heldCode(reward.id)] : [];
    const cardCode = card === null || pack !== null ? null : `held:${String(card["id"])}`;
    try {
      const made: Booked = await door.book(door0, values, clientKey.current.key, { codes: packCode, card: cardCode });
      await after(made);
    } catch (error) {
      const why = refusalOf(error, door.signedIn());
      if (why === "taken" || why === "no-longer-fits") await backToDay(time, why === "taken" ? "taken" : "noLongerFits");
      else if (why === "early-start") {
        // Adminium asked for the tick where the page did not: drawn now, its error on it.
        setServerAsked(true);
        setTickErr(true);
        requestAnimationFrame(() => document.getElementById("lm-early")?.focus());
      } else if (reward !== null && (why === "offers-refused" || why === "offers-off")) {
        // The reward is not good after all: it comes off, the reason stands where it was, and nothing was booked.
        dropReward();
        setRewardErr(rewardWords(error));
        void points.reread();
      } else {
        // New legal texts were published meanwhile: read them, so the links above the button open them and the next
        // press sends their version. Nothing was booked.
        if (why === "terms-moved") await rereadLegal();
        setRefused(why);
      }
    } finally {
      setSaving(false);
    }
  };

  const after = async (made: Booked) => {
    // The reward is spent with the visit: it is no longer in hand.
    if (reward !== null) void points.reread();
    const id = String(made.row["id"]);
    // A retry of a save whose reply was lost: the booking stands, and its own link went out by e-mail, not in this reply.
    if (made.replayed && made.token === null) {
      if (door.signedIn()) go(`/b?id=${id}`, { replace: true });
      else setReplayed(true);
      return;
    }
    keepBooking({ id, token: made.token, name: form.name.trim(), email: form.email.trim(), fresh: true, signedIn: !door.holdsLink() });
    // A card or a pack that left nothing due: booked at once, with no trip to the pay page (MON-3).
    if (made.row["state"] === "paying" && Number(made.row["pay_due"] ?? 0) <= 0) {
      await door.nothingDue(id, !door.holdsLink());
      finish(made);
      return;
    }
    if (made.row["state"] !== "paying") {
      finish(made);
      return;
    }
    const payUrl = made.payUrl ?? (await door.startPaying(id, !door.holdsLink()));
    if (frame !== null) {
      // The pay page can never be framed: a real link, in its own tab, and this frame watches the row (EMB-3).
      setFrameWait({ payUrl, row: made.row, token: made.token });
      return;
    }
    rememberPayReturn("/b");
    window.location.assign(payUrl);
  };

  const finish = (made: Booked) => {
    if (frame !== null) {
      frame.done(String(made.row["code"] ?? ""));
      setFramedDone(made.row);
      return;
    }
    go(`/b?new=1&id=${String(made.row["id"])}`, { replace: true });
  };

  const [framedDone, setFramedDone] = useState<Row | null>(null);
  const [frameState, setFrameState] = useState<FramePayState | "lost">("paying");
  const [lateMoney, setLateMoney] = useState(0);
  useEffect(() => {
    if (frameWait === null) return;
    const id = String(frameWait.row["id"]);
    const holdEnds = frameWait.row["pay_until"] ?? frameWait.row["link_until"];
    return watchPayment({
      holdEndsAt: holdEnds ? new Date(String(holdEnds)).getTime() : null,
      read: async () => {
        const row = await door.linkBooking();
        if (row === null) return "let-go";
        const state = String(row["state"]);
        if (state === "lapsed" || state === "cancelled") {
          const late = letGoLine({ paid: Number(row["paid"] ?? 0), cardPaid: Number(row["card_paid"] ?? 0) });
          setLateMoney(late.word === "lateMoney" ? late.amount : 0);
          return "let-go";
        }
        if (state === "booked") return "paid";
        const pay = await door.payState(id, false).catch(() => null);
        return pay?.state === "confirming" ? "confirming" : "paying";
      },
      onState: (state) => {
        setFrameState(state);
        if (state === "paid") {
          frame?.done(String(frameWait.row["code"] ?? ""));
          setFramedDone(frameWait.row);
          setFrameWait(null);
        }
      },
      onLost: () => setFrameState("lost"),
    });
  }, [frameWait, door, frame]);

  const join = async () => {
    if (service === null || day === null) return;
    const signedIn = me !== null;
    const name = signedIn ? String(me["name"] ?? "") : wlForm.name.trim();
    const email = signedIn ? String(me["email"] ?? "") : wlForm.email.trim();
    if (!signedIn) {
      const bad = { ...(name === "" ? { name: true } : {}), ...(looksLikeEmail(email) ? {} : { email: true }) };
      setWlErrs(bad);
      if (bad.name === true || bad.email === true) return;
    }
    try {
      await door.joinList({ service_id: service.id, team_id: teamId, day, name, email, language: locale }, wlKey.current);
      wlKey.current = door.newKey();
      setWl("added");
      announce(t("wlDone"));
    } catch {
      setWlErrs({ refused: true });
    }
  };

  // ── what is drawn ──────────────────────────────────────────────────────

  if (replayed) {
    return (
      <Blank icon="calendar-check" title={t("replayEmail")}>
        <button type="button" className="lm-btn primary mid" onClick={() => go("/find")}>
          {t("fFind")}
        </button>
      </Blank>
    );
  }

  if (framedDone !== null) {
    return (
      <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 560 }}>
        <div className="lm-pay-card" role="status">
          <div className="lm-badge pos">
            <Icon name="circle-check" size={28} />
          </div>
          <h1 style={{ fontSize: "calc(var(--text-2xl) + 2px)", fontWeight: "var(--weight-heavy)" }}>{form.name.trim() === "" ? t("bookedPlain") : t("booked", { name: firstName(form.name) })}</h1>
          <Rows rows={[{ label: t("code"), value: String(framedDone["code"] ?? ""), mono: 6 }, { label: t("rWhat"), value: service?.name ?? "" }, { label: t("rWhen"), value: whenText, mono: 5 }]} />
          <p className="lm-muted" style={{ fontSize: "calc(var(--text-sm) + 0.5px)" }}>
            {t("emailed", { email: form.email.trim() })}
          </p>
        </div>
      </main>
    );
  }

  const stepsDone = (n: number) => (n === 1 ? service !== null : n === 2 ? service !== null && step > 2 : n === 3 ? time !== null && step > 3 : false);
  const canGo = (n: number) => !moving && (n === 1 || (n === 2 && service !== null) || (n === 3 && service !== null) || (n === 4 && time !== null));
  const showSummary = service !== null && !joinFirst;
  const stripDays = strip ?? [];
  const lastBookable = stripDays.some((d) => d.lastBookable === true);
  const dayRow = stripDays.find((d) => d.date === day) ?? null;
  const works = dayRow === null || dayRow.state !== "closed";
  const free = times?.map((s) => s.minutes) ?? [];
  const nextFree = day === null ? null : nextFreeDay(stripDays, day);
  const nearest = lost === null ? [] : nearestTimes(free, lost.minutes);
  const noTimes = times !== null && times.length === 0;

  return (
    <main id="lm-main" className="lm-book">
      <button
        type="button"
        className="lm-link quiet"
        style={{ marginBottom: 6 }}
        onClick={() => {
          if (moving) go(`/b?id=${move.id}`);
          else if (step === 1) go("/");
          else setStep((step - 1) as 1 | 2 | 3);
        }}
      >
        <Icon name="arrow-left" size={15} />
        {t("back")}
      </button>
      {moving ? (
        <div className="lm-note info" style={{ marginBottom: 16, alignItems: "center", fontWeight: "var(--weight-semibold)" }}>
          <Icon name="calendar-clock" size={16} />
          {move.anyone ? t("movingAnyone", { code: move.code }) : t("movingLine", { code: move.code, who: whoName })}
        </div>
      ) : null}
      <ol aria-label={t("stepsLabel")} className="lm-steps">
        {(["st1", "st2", "st3", "st4"] as const).map((word, i) => {
          const n = (i + 1) as 1 | 2 | 3 | 4;
          const done = stepsDone(n);
          return (
            <li key={word} className={`lm-step${done ? " done" : ""}`}>
              <button type="button" disabled={!canGo(n)} {...(step === n ? { "aria-current": "step" as const } : {})} onClick={() => setStep(n)}>
                <span className="lm-step-num">{done ? <Icon name="check" size={14} /> : n}</span>
                <span className="lm-step-label">{t(word)}</span>
              </button>
              {n < 4 ? <span aria-hidden="true" className="lm-step-bar" /> : null}
            </li>
          );
        })}
      </ol>

      <div className={`lm-book-grid${showSummary ? " has-summary" : ""}`}>
        <div style={{ minWidth: 0 }}>
          {step === 1 ? (
            <div className="lm-in">
              <h1>{t("s1t")}</h1>
              <p className="lm-muted" style={{ marginBottom: 16, fontSize: "calc(var(--text-md) + 0.5px)" }}>
                {t("s1s")}
              </p>
              <div role="group" aria-label={t("st1")} className="lm-chips">
                <button type="button" className="lm-chip" aria-pressed={cat === null} onClick={() => setCat(null)}>
                  {t("all")}
                </button>
                {studio.categories.map((c) => (
                  <button key={c.id} type="button" className="lm-chip" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
                    {c.name}
                  </button>
                ))}
              </div>
              <div className="lm-pick-grid">
                {studio.services
                  .filter((s) => cat === null || s.categoryId === cat)
                  .map((s) => {
                    const d = doorFor(s, studio.ownerSwitch, studio.rows.paymentsOnline);
                    const icon = studio.categories.find((c) => c.id === s.categoryId)?.icon ?? "sparkles";
                    // A members-only service, for someone it isn't covered for: the way to join in place of a pick.
                    if (s.membersOnly && !members.covers(s.id)) return <JoinToBook key={s.id} service={s} icon={icon} />;
                    return (
                      <button key={s.id} type="button" className="lm-pick" aria-pressed={service?.id === s.id} onClick={() => pickService(s)}>
                        <span aria-hidden="true" className="lm-tile" style={{ width: 52, height: 52 }}>
                          <Icon name={icon} size={22} />
                        </span>
                        <span className="lm-col" style={{ flex: 1, minWidth: 0, gap: 5 }}>
                          <span className="lm-svc-name">{s.name}</span>
                          <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 12px" }}>
                            <span className="lm-mono lm-dur">{t("minutes", { n: s.minutes })}</span>
                            <span className="lm-mono6" style={{ fontSize: "calc(var(--text-sm) + 0.5px)" }}>
                              {s.membersOnly ? t("mb.included") : fmtMoney(clock, s.price)}
                            </span>
                            {s.membersOnly ? <span className="lm-pill">{t("mb.membersOnly")}</span> : null}
                          </span>
                          {s.membersOnly ? null : d === "money" ? (
                            <span style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-bold)", color: "var(--accent)" }}>{s.online === "full" ? t("fullOnline", { amt: fmtMoney(clock, s.price) }) : t("depositOnline", { amt: fmtMoney(clock, s.deposit) })}</span>
                          ) : null}
                          {d === null && !s.membersOnly ? <span style={{ fontSize: "var(--text-xs)", fontWeight: "var(--weight-bold)", color: "var(--warn)" }}>{t("paused")}</span> : null}
                        </span>
                        <span aria-hidden="true" className="lm-radio">
                          <Icon name="check" size={14} />
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          ) : null}

          {joinFirst && step > 1 ? <JoinFirst service={service} /> : null}
          {step === 2 && service !== null && !joinFirst ? (
            <div className="lm-in">
              <h1>{t("s2t")}</h1>
              <p className="lm-muted" style={{ marginBottom: 18, fontSize: "calc(var(--text-md) + 0.5px)" }}>
                {service.name}
              </p>
              <div role="group" aria-label={t("st2")} className="lm-col" style={{ gap: 12 }}>
                <button type="button" className="lm-pick" aria-pressed={who === ANYONE} onClick={() => pickWho(ANYONE)}>
                  <span aria-hidden="true" className="lm-avatar">
                    <Icon name="users" size={22} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: "calc(var(--text-base) + 0.5px)", fontWeight: "var(--weight-heavy)" }}>{t("anyone")}</span>
                    <span className="lm-muted" style={{ display: "block", fontSize: "var(--text-sm)", marginTop: 3 }}>
                      {t("anyoneSub")}
                    </span>
                  </span>
                  <span aria-hidden="true" className="lm-radio">
                    <Icon name="check" size={14} />
                  </span>
                </button>
                {studio.team
                  .filter((p) => studio.doers.get(service.id)?.includes(p.id))
                  .map((p) => (
                    <button key={p.id} type="button" className="lm-pick" aria-pressed={who === p.id} onClick={() => pickWho(p.id)}>
                      <span aria-hidden="true" className="lm-avatar" style={(tint(p.tint) === undefined ? {} : { "--tint": tint(p.tint) }) as Record<string, string>}>
                        {initials(p.name)}
                      </span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: "block", fontSize: "calc(var(--text-base) + 0.5px)", fontWeight: "var(--weight-heavy)" }}>{p.name}</span>
                        <span className="lm-muted" style={{ display: "block", fontSize: "var(--text-sm)", marginTop: 3 }}>
                          {p.role}
                        </span>
                      </span>
                      <span aria-hidden="true" className="lm-radio">
                        <Icon name="check" size={14} />
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          ) : null}

          {step === 3 && service !== null && !joinFirst ? (
            <div className="lm-in">
              <h1>{t("s3t")}</h1>
              <p className="lm-muted" style={{ marginBottom: 16, fontSize: "calc(var(--text-md) + 0.5px)" }}>
                {`${service.name} · ${whoName}`}
              </p>
              <div role="group" aria-label={t("st3")} className="lm-days">
                {from > today ? (
                  <button type="button" className="lm-day-page" aria-label={t("earlierLabel")} onClick={() => setFrom(addDays(from, -STRIP) < today ? today : addDays(from, -STRIP))}>
                    <Icon name="chevron-left" size={16} />
                    {t("earlier")}
                  </button>
                ) : null}
                {strip === null && !stripFailed
                  ? Array.from({ length: 7 }, (_, i) => <div key={i} className="lm-skel" style={{ flex: "0 0 68px", height: 84 }} />)
                  : stripDays.map((d) => {
                      const off = d.state !== "open" || d.open === 0;
                      const sub = d.state === "closed" ? t("closedChip") : d.state === "full" || d.open === 0 ? t("fullChip") : t("openChip", { n: d.open });
                      const first = d.date.endsWith("-01");
                      return (
                        <button key={d.date} type="button" className="lm-day" disabled={d.state === "closed"} aria-pressed={day === d.date} aria-label={`${fmtDay(clock, d.date)}, ${sub}`} onClick={() => pickDay(d.date)} {...(off && day !== d.date ? { "data-off": "" } : {})}>
                          <span className="lm-day-dow">{first ? monthShort(clock, d.date) : weekdayShort(clock, d.date)}</span>
                          <span className="lm-day-num">{dayNumber(clock, d.date)}</span>
                          <span className="lm-day-sub">{sub}</span>
                        </button>
                      );
                    })}
                {strip !== null && !lastBookable && stripDays.length > 0 ? (
                  <button type="button" className="lm-day-page" aria-label={t("laterLabel")} onClick={() => setFrom(addDays(from, STRIP))}>
                    <Icon name="chevron-right" size={16} />
                    {t("later")}
                  </button>
                ) : null}
              </div>

              {stripFailed || timesFailed ? (
                <div role="alert" className="lm-note danger" style={{ marginBottom: 18, alignItems: "center" }}>
                  <Icon name="cloud-off" size={16} />
                  <span style={{ flex: 1 }}>{t("somethingWrong")}</span>
                  <button
                    type="button"
                    className="lm-btn"
                    onClick={() => {
                      if (stripFailed) retryStrip();
                      if (timesFailed) loadTimes();
                    }}
                  >
                    {t("tryAgain")}
                  </button>
                </div>
              ) : null}

              {lost !== null ? (
                <div role="alert" className="lm-note warn lm-col" style={{ marginBottom: 18, padding: "14px 16px", borderRadius: "calc(var(--radius-card) - 4px)", alignItems: "stretch" }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 9, fontSize: "var(--text-md)", fontWeight: "var(--weight-bold)" }}>
                    <Icon name="circle-alert" size={17} />
                    {nearest.length === 0 && times !== null ? t("takenNone") : t(lost.word === "taken" ? "taken" : "noLongerFits")}
                  </div>
                  {nearest.length > 0 ? (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
                      {nearest.map((m) => (
                        <button
                          key={m}
                          type="button"
                          className="lm-slot"
                          style={{ minWidth: 96 }}
                          onClick={() => {
                            setTime(m);
                            setLost(null);
                          }}
                        >
                          {fmtTime(clock, m)}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {times === null && !timesFailed ? (
                <div aria-busy="true" aria-label={t("loadingTimes")} className="lm-col" style={{ gap: 18 }}>
                  {[6, 8].map((n) => (
                    <div key={n}>
                      <div style={{ width: 90, height: 12, borderRadius: "calc(var(--radius-chip) - 2px)", background: "var(--surface-3)", marginBottom: 12 }} />
                      <div className="lm-slots">
                        {Array.from({ length: n }, (_, i) => (
                          <div key={i} className="lm-skel" style={{ height: 44 }} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {times !== null && !noTimes ? (
                <div className="lm-col" style={{ gap: 18 }}>
                  {PARTS.map(({ part, word, icon }) => {
                    const list = free.filter((m) => partOf(m) === part);
                    if (list.length === 0) return null;
                    return (
                      <div key={part} role="group" aria-label={t(word)}>
                        <div className="lm-group-h">
                          <Icon name={icon} size={15} />
                          <span>{t(word)}</span>
                        </div>
                        <div className="lm-slots">
                          {list.map((m) => (
                            <button
                              key={m}
                              type="button"
                              className="lm-slot"
                              aria-pressed={time === m}
                              onClick={() => {
                                setTime(m);
                                setLost(null);
                                announce(fmtTime(clock, m));
                              }}
                            >
                              {fmtTime(clock, m)}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {noTimes ? (
                <div className="lm-col" style={{ gap: 14 }}>
                  <div className="lm-empty" style={{ padding: "32px 20px", borderRadius: "var(--radius-card)", gap: 8 }}>
                    <div className="lm-empty-mark">
                      <Icon name="calendar-off" size={24} />
                    </div>
                    <div style={{ fontSize: "var(--text-lg)", fontWeight: "var(--weight-heavy)" }}>{works ? t("noTimes") : t("personOff", { who: whoName })}</div>
                    <div className="lm-muted" style={{ fontSize: "calc(var(--text-sm) + 0.5px)", maxWidth: 320, lineHeight: 1.5 }}>
                      {works ? t("noTimesSub") : t("personOffSub")}
                    </div>
                    {nextFree !== null ? (
                      <button type="button" className="lm-btn" style={{ marginTop: 6 }} onClick={() => pickDay(nextFree)}>
                        {t("nextFree")}
                        <span className="lm-mono lm-muted" style={{ fontSize: "calc(var(--text-xs) + 0.5px)" }}>
                          {fmtDay(clock, nextFree)}
                        </span>
                        <Icon name="arrow-right" size={15} />
                      </button>
                    ) : null}
                  </div>
                  {works && day !== null && !moving && wl !== "added" ? (
                    <div className="lm-card" style={{ padding: "16px 18px", borderRadius: "var(--radius-card)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
                      <div style={{ width: 44, height: 44, borderRadius: "calc(var(--radius-control) + 1px)", background: "var(--accent-soft)", color: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <Icon name="bell" size={20} />
                      </div>
                      <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                        <div style={{ fontSize: "calc(var(--text-md) + 0.5px)", fontWeight: "var(--weight-heavy)" }}>{t("wlTitle", { day: fmtDay(clock, day) })}</div>
                        <div className="lm-muted" style={{ fontSize: "calc(var(--text-xs) + 0.5px)", marginTop: 3 }}>
                          {person === null ? t("wlForAnyone", { svc: service.name }) : t("wlForWho", { svc: service.name, who: person.name })}
                        </div>
                      </div>
                      {wl === "idle" ? (
                        <button type="button" className="lm-btn primary" onClick={() => (me === null ? setWl("form") : void join())}>
                          {t("addMe")}
                        </button>
                      ) : null}
                      {wl === "form" ? (
                        <form
                          noValidate
                          style={{ flex: "1 1 100%", display: "flex", flexDirection: "column", gap: 12 }}
                          onSubmit={(e) => {
                            e.preventDefault();
                            void join();
                          }}
                        >
                          <div className="lm-field">
                            <label htmlFor="lm-wl-name">{t("fName")}</label>
                            <input id="lm-wl-name" className="lm-input" dir="auto" autoComplete="name" maxLength={NAME_MAX} value={wlForm.name} aria-invalid={wlErrs.name === true} onChange={(e) => setWlForm({ ...wlForm, name: e.target.value })} />
                            {wlErrs.name === true ? <Err>{t("errName")}</Err> : null}
                          </div>
                          <div className="lm-field">
                            <label htmlFor="lm-wl-email">{t("fEmail")}</label>
                            <input id="lm-wl-email" className="lm-input" type="email" dir="ltr" autoComplete="email" value={wlForm.email} aria-invalid={wlErrs.email === true} onChange={(e) => setWlForm({ ...wlForm, email: e.target.value })} />
                            {wlErrs.email === true ? <Err>{t("errEmail")}</Err> : null}
                          </div>
                          <button type="submit" className="lm-btn primary">
                            {t("addMe")}
                          </button>
                        </form>
                      ) : null}
                      {wlErrs.refused === true ? <div style={{ flex: "1 1 100%" }}><Err>{t("wlLimit")}</Err></div> : null}
                    </div>
                  ) : null}
                  {wl === "added" ? (
                    <div role="status" className="lm-note pos" style={{ padding: "16px 18px", borderRadius: "var(--radius-card)", gap: 12 }}>
                      <Icon name="circle-check" size={20} />
                      <div style={{ fontSize: "var(--text-md)", lineHeight: 1.55, fontWeight: "var(--weight-semibold)" }}>{t("wlDone")}</div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {refused !== null ? (
                <div role="alert" className="lm-note danger" style={{ marginTop: 16 }}>
                  <Icon name="circle-alert" size={16} />
                  {t(REFUSAL_WORD[refused] ?? "somethingWrong")}
                </div>
              ) : null}

              <div className="lm-foot-bar">
                <div className="lm-muted" style={{ fontSize: "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-semibold)" }}>
                  {time === null || day === null ? t("pickTime") : `${fmtDay(clock, day)} · ${fmtTime(clock, time)}`}
                </div>
                <button
                  type="button"
                  className="lm-btn primary large"
                  disabled={time === null || saving || (paused && !moving)}
                  onClick={() => {
                    if (moving) void saveMove();
                    else setStep(4);
                  }}
                >
                  {moving ? t("moveHere") : t("cont")}
                  <Icon name="arrow-right" size={16} />
                </button>
              </div>
              {paused && !moving ? (
                <div className="lm-note warn" style={{ marginTop: 12 }}>
                  <Icon name="info" size={16} />
                  {t("paused")}
                </div>
              ) : null}
            </div>
          ) : null}

          {step === 4 && service !== null && !joinFirst ? (
            <form noValidate onSubmit={(e) => void confirm(e)} className="lm-in lm-col" style={{ gap: 16 }}>
              <div>
                <h1>{t("s4t")}</h1>
                <p className="lm-muted" style={{ fontSize: "calc(var(--text-md) + 0.5px)" }}>
                  {t("s4s")}
                </p>
              </div>
              {frameWait !== null ? (
                <div role="status" className="lm-col" style={{ alignItems: "center", textAlign: "center", gap: 10, padding: "26px 20px", borderRadius: "var(--radius-card)", background: "var(--info-soft)" }}>
                  <Icon name="external-link" size={24} />
                  <div style={{ fontSize: "var(--text-lg)", fontWeight: "var(--weight-heavy)" }}>{frameState === "confirming" ? t("confirming") : frameState === "let-go" ? (lateMoney > 0 ? t("letGoMoney", { amt: fmtMoney(clock, lateMoney) }) : t("letGoTitle", { n: studio.holdMin })) : frameState === "lost" ? t("lostWatch") : t("newTab")}</div>
                  {frameState === "paying" || frameState === "confirming" ? (
                    <a className="lm-link" {...payLinkProps(frameWait.payUrl)}>
                      {t("openPay")}
                    </a>
                  ) : null}
                </div>
              ) : (
                <>
                  <div className="lm-field">
                    <label htmlFor="lm-name">{t("fName")}</label>
                    <input id="lm-name" className="lm-input" dir="auto" autoComplete="name" maxLength={NAME_MAX} value={form.name} aria-invalid={errs.name === true} {...(errs.name === true ? { "aria-describedby": "lm-name-err" } : {})} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                    {errs.name === true ? <Err id="lm-name-err">{t("errName")}</Err> : null}
                  </div>
                  <div className="lm-field">
                    <label htmlFor="lm-email">{t("fEmail")}</label>
                    <input id="lm-email" className="lm-input" type="email" dir="ltr" autoComplete="email" maxLength={254} value={form.email} aria-invalid={errs.email === true} {...(errs.email === true ? { "aria-describedby": "lm-email-err" } : {})} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                    {errs.email === true ? <Err id="lm-email-err">{t("errEmail")}</Err> : null}
                  </div>
                  <div className="lm-field">
                    <label htmlFor="lm-phone">{t("fPhone")}</label>
                    <input id="lm-phone" className="lm-input" type="tel" dir="ltr" autoComplete="tel" maxLength={32} aria-describedby={checkNumber ? "lm-phone-hint lm-phone-check" : "lm-phone-hint"} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value, texts: form.texts && textsPossible(lookAtPhone(e.target.value)) })} />
                    <div id="lm-phone-hint" className="lm-hint" aria-live="polite">
                      {textsTicked ? t("fPhoneHintTexts") : t("fPhoneHint")}
                    </div>
                    {checkNumber ? (
                      <div id="lm-phone-check" role="status" className="lm-hint lm-hint-warn">
                        <Icon name="circle-alert" size={14} />
                        {t("textCheckNumber")}
                      </div>
                    ) : null}
                  </div>
                  {/* The box for texts (A5): its own, unticked, never required, and shown once a number is typed. */}
                  {phoneLook !== "none" ? (
                    <div className="lm-check lm-texts" data-off={phoneLook === "china" ? "" : undefined}>
                      <input
                        id="lm-texts"
                        type="checkbox"
                        checked={textsTicked}
                        disabled={phoneLook === "china"}
                        aria-describedby="lm-texts-hint"
                        onChange={(e) => setForm({ ...form, texts: e.target.checked })}
                      />
                      <div>
                        <label htmlFor="lm-texts">{t("textBox")}</label>
                        <div id="lm-texts-hint" className="lm-texts-hint" aria-live="polite">
                          {phoneLook === "china" ? (
                            t("textBoxChina")
                          ) : (
                            <>
                              <span className="lm-texts-line">{t("textBoxSub")}</span>
                              <span className="lm-texts-line">{t("textBoxOptional")}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : null}
                  <div className="lm-field">
                    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
                      <label htmlFor="lm-note">{t("fNote")}</label>
                      <span aria-hidden="true" className="lm-mono" style={{ fontSize: "calc(var(--text-2xs) + 0.5px)", color: "var(--fg-subtle)" }}>{`${String(form.note.length)} / 280`}</span>
                    </div>
                    <textarea id="lm-note" className="lm-input" dir="auto" rows={3} maxLength={280} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
                  </div>
                  <label className="lm-check">
                    <input type="checkbox" checked={form.noReview} onChange={(e) => setForm({ ...form, noReview: e.target.checked })} />
                    <span>{t("noReview")}</span>
                  </label>
                </>
              )}
              {refused !== null ? (
                <div role="alert" className="lm-note danger">
                  <Icon name="circle-alert" size={16} />
                  {t(REFUSAL_WORD[refused] ?? "somethingWrong")}
                </div>
              ) : null}
            </form>
          ) : null}
        </div>

        {showSummary ? (
          <aside aria-label={t("sumTitle")} className="lm-summary" data-step={step}>
            <div className="lm-summary-h">
              <span className="lm-eyebrow">{t("sumTitle")}</span>
            </div>
            {/* How the contract is made, folded above the price; none for a visit a pack pays, which makes no duty to pay. */}
            {coveredByPack ? null : (
              <div className="lm-summary-made">
                <StepsFold kind="book" />
              </div>
            )}
            <dl>
              <div>
                <dt>{t("rSvc")}</dt>
                <dd>{service.name}</dd>
              </div>
              <div>
                <dt>{t("rWho")}</dt>
                <dd>{whoName}</dd>
              </div>
              <div>
                <dt>{t("rWhen")}</dt>
                <dd className="lm-mono">{whenText}</dd>
              </div>
              <div>
                <dt>{t("rLen")}</dt>
                <dd className="lm-mono">{t("minutes", { n: service.minutes })}</dd>
              </div>
              <div>
                <dt>{t("rPrice")}</dt>
                <dd className="lm-mono6">{byMembership ? t("mb.included") : fmtMoney(clock, service.price)}</dd>
              </div>
              {price !== null && price.discount > 0 ? (
                <div>
                  <dt>{t("rMember")}</dt>
                  <dd className="lm-mono6">{fmtMoney(clock, -price.discount)}</dd>
                </div>
              ) : null}
              {reward !== null && rewarded !== null ? (
                <div>
                  <dt>
                    {said(t("points.co.row"), { reward: <bdi>{reward.name}</bdi> })}{" "}
                    <button type="button" className="lm-inline lm-pts-inline" disabled={saving} onClick={dropReward} aria-label={t("points.co.offLabel", { reward: reward.name })}>
                      {t("points.co.off")}
                    </button>
                  </dt>
                  <dd className="lm-mono6">{fmtMoney(clock, -rewardOff)}</dd>
                </div>
              ) : null}
              <div>
                <dt>{t("rPay")}</dt>
                <dd>{payRow()}</dd>
              </div>
            </dl>
            {!moving && packs.length > 0
              ? packs.map((p) => (
                  <label key={String(p["id"])} className="lm-use">
                    <input
                      type="checkbox"
                      checked={usePack === String(p["id"])}
                      onChange={(e) => {
                        setUsePack(e.target.checked ? String(p["id"]) : null);
                        // A pack covers the visit: nothing is left for a card to pay.
                        if (e.target.checked) setUseCard(null);
                      }}
                    />
                    {isMembershipPack(p, members.planNames) ? (
                      <span className="lm-col" style={{ gap: 2 }}>
                        <span>{t("mb.useClass", { n: usesLeft(p), plan: String(p["public_name"] ?? "") })}</span>
                        {packs.length > 1 && packs[0] === p && p["expires_on"] ? <span className="lm-muted" style={{ fontSize: "var(--text-xs)" }}>{t("mb.endsFirst", { day: fmtDay(clock, String(p["expires_on"]).slice(0, 10)) })}</span> : null}
                      </span>
                    ) : (
                      t("usePack", { pack: String(p["public_name"] ?? ""), n: usesLeft(p) })
                    )}
                  </label>
                ))
              : null}
            {!moving && due > 0 && !coveredByPack
              ? cards.map((c) => (
                  <label key={String(c["id"])} className="lm-use">
                    <input type="checkbox" checked={useCard === String(c["id"])} onChange={(e) => setUseCard(e.target.checked ? String(c["id"]) : null)} />
                    {t("useCardPick", { card: String(c["label"] ?? t("navGifts")), amt: fmtMoney(clock, c["balance"]) })}
                  </label>
                ))
              : null}
            {pointsHere && reward === null && price !== null && step === 4 && frameWait === null ? (
              <RewardOffer held={heldReward} offer={offer} busy={saving} onUse={(one) => void takeReward(one)} onSwap={(one) => swap(one, { net, onMade: (made) => void takeReward(made) })} />
            ) : null}
            {pointsHere && (rewardErr !== null || points.done === "failed") ? (
              <div style={{ margin: "0 20px 14px" }}>{rewardErr !== null ? <Err>{rewardErr}</Err> : <PointsSaid />}</div>
            ) : null}
            {visitPoints > 0 && frameWait === null ? (
              <p className="lm-pts-brings">
                <PointsMark size={16} />
                <span>{t("points.co.brings", { points: f.points(visitPoints) })}</span>
              </p>
            ) : null}
            {!moving && heldFailed ? (
              <div className="lm-note warn" style={{ margin: "0 20px 14px" }}>
                <Icon name="info" size={16} />
                {t("heldFailed")}
              </div>
            ) : null}
            {step === 4 && frameWait === null ? (
              <div className="lm-col" style={{ padding: "0 20px 20px", gap: 10 }}>
                {/* A leisure booking on a set date says it carries no right of withdrawal (§ 312g(2) no. 9). */}
                {service.leisure && !coveredByPack && !askTick ? (
                  <p className="lm-locked" data-locked="noWithdrawal">
                    {legal.locked.noWithdrawal}
                  </p>
                ) : null}
                {/* The early-start tick: required where Adminium asks for it, its words locked. */}
                {askTick ? (
                  <div className="lm-tick">
                    <label className="lm-check" data-invalid={tickErr ? "" : undefined}>
                      <input
                        id="lm-early"
                        type="checkbox"
                        required
                        checked={early}
                        aria-invalid={tickErr}
                        aria-describedby={tickErr ? "lm-early-req lm-early-err" : "lm-early-req"}
                        onChange={(e) => {
                          setEarly(e.target.checked);
                          if (e.target.checked) setTickErr(false);
                        }}
                      />
                      <span>
                        <span data-locked="earlyStart">{legal.locked.earlyStart}</span>
                        <span id="lm-early-req" className="lm-tick-req">
                          {legal.locked.earlyRequired}
                        </span>
                      </span>
                    </label>
                    {tickErr ? <Err id="lm-early-err">{legal.l("tickError")}</Err> : null}
                  </div>
                ) : null}
                <AcceptLine leisure={service.leisure && !coveredByPack && !askTick} />
                <ContractButton kind={coveredByPack || byMembership ? "book" : "bookPay"} busy={saving} disabled={paused || checking} {...(paused ? { reason: "lm-paused" } : checking ? { reason: "lm-checking" } : {})} onClick={() => void confirm()} />
                {paused ? (
                  <div id="lm-paused" className="lm-note warn">
                    <Icon name="info" size={16} />
                    {t("paused")}
                  </div>
                ) : null}
                {/* Always there, so a reader hears it when it speaks; no room taken while it is silent. */}
                <div role="status" style={checking ? undefined : { marginTop: -10 }}>
                  {checking ? (
                    <span id="lm-checking" className="lm-muted" style={{ fontSize: "var(--text-sm)" }}>
                      {t("offersChecking")}
                    </span>
                  ) : null}
                </div>
                <div className="lm-muted" style={{ fontSize: "var(--text-xs)", lineHeight: 1.5 }}>
                  {policy}
                </div>
              </div>
            ) : null}
          </aside>
        ) : null}
      </div>

      {service !== null && !joinFirst && (step === 2 || step === 3) ? (
        <div className="lm-phone-bar">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="lm-ellipsis" style={{ fontSize: "calc(var(--text-sm) + 0.5px)", fontWeight: "var(--weight-heavy)" }}>{`${service.name} · ${whoName}`}</div>
            <div className="lm-mono lm-muted lm-ellipsis" style={{ fontSize: "var(--text-xs)" }}>
              {whenText}
            </div>
          </div>
          <span className="lm-mono6" style={{ fontSize: "var(--text-base)" }}>
            {due > 0 ? (service.online === "full" ? t("payFull", { amt: fmtMoney(clock, due) }) : t("payDeposit", { amt: fmtMoney(clock, due) })) : fmtMoney(clock, service.price)}
          </span>
        </div>
      ) : null}
      {me === null && step === 4 ? (
        <p className="lm-muted" style={{ marginTop: 16, fontSize: "var(--text-sm)" }}>
          {t("haveAccount")} <A to="/sign-in">{t("signIn")}</A> {t("toSeeVisits")}
        </p>
      ) : null}
    </main>
  );
}

/** A members-only service in the list, for someone it isn't covered for: "Members only", and Join to book. */
function JoinToBook({ service, icon }: { service: Service; icon: string }) {
  const { t } = useApp();
  return (
    <div className="lm-pick lm-pick-join">
      <span aria-hidden="true" className="lm-tile" style={{ width: 52, height: 52 }}>
        <Icon name={icon} size={22} />
      </span>
      <span className="lm-col" style={{ flex: 1, minWidth: 0, gap: 5 }}>
        <span className="lm-svc-name">{service.name}</span>
        <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 12px" }}>
          <span className="lm-mono lm-dur">{t("minutes", { n: service.minutes })}</span>
          <span className="lm-pill">{t("mb.membersOnly")}</span>
        </span>
      </span>
      <A to="/plans" className="lm-btn primary mid" aria-label={t("mb.joinToBookLabel", { service: service.name })}>
        <Icon name="badge-check" size={15} />
        {t("mb.joinToBook")}
      </A>
    </div>
  );
}

/** A members-only service asked for by its address, by someone it isn't covered for: the way to join, nothing to book. */
function JoinFirst({ service }: { service: Service }) {
  const { t } = useApp();
  return (
    <div className="lm-in lm-col" style={{ gap: 14 }}>
      <h1>{service.name}</h1>
      <p className="lm-note info">
        <Icon name="badge-check" size={16} />
        <span>{t("mb.membersOnlyLine")}</span>
      </p>
      <div>
        <A to="/plans" className="lm-btn primary">
          <Icon name="badge-check" size={15} />
          {t("mb.joinToBook")}
        </A>
      </div>
    </div>
  );
}
