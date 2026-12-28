/**
 * A CUSTOMER'S POINTS, WHERE THEY LOOK FOR THEM: the card on their own page (what they have, what it gets them, when it
 * ends, every point there was), joining with a press of their own, and while booking the reward they hold, or the points
 * that would be one.
 *
 * Drawn only where Offers & gift cards keeps a program for the studio: with none, nothing here shows. The rewards' names
 * are the owner's words; what a reward takes off, Adminium says, as with any code.
 */
import { Award, Ticket } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { beside, type HeldReward, type PointsReward } from "../../points.ts";
import { useApp } from "../app.tsx";
import { dayOf, fmtDayYear, fmtMoney } from "../format.ts";
import { said } from "../memberships/parts.tsx";
import { Err, Icon, useTrap } from "../parts.tsx";
import type { Word } from "../words/index.ts";
import { standing, type PointsDone } from "./state.ts";

/** The points' own mark: a drawing of this card, no name of the skin contract's icon set. */
export const PointsMark = ({ size = 16 }: { size?: number }) => <Award size={size} strokeWidth={2} aria-hidden="true" style={{ flexShrink: 0 }} />;
const RewardMark = ({ size = 20 }: { size?: number }) => <Ticket size={size} strokeWidth={2} aria-hidden="true" style={{ flexShrink: 0 }} />;

/** An owner's words inside a line that is plain text: kept in their own direction, as `Own` keeps them in a page. */
const own = (name: string) => `\u2068${name}\u2069`;

/** An owner's words inside a line of ours: kept in their own direction. */
const Own = ({ children }: { children: ReactNode }) => (
  <strong>
    <bdi>{children}</bdi>
  </strong>
);

/** The figures of the points, in the page's language: "120 points", a number, a day of the year. */
export function usePointsWords() {
  const { t, clock } = useApp();
  const number = (n: number) => new Intl.NumberFormat(clock.locale).format(n);
  return {
    number,
    points: (n: number) => t("points.count", { count: number(n), n }),
    money: (n: number) => fmtMoney(clock, n),
    day: (day: string) => fmtDayYear(clock, day),
    counted: (word: Word, n: number) => t(word, { count: number(n), n }),
  };
}

/** How points are collected, in one sentence of the page's own. */
function RateLine({ best }: { best: PointsReward | null }) {
  const { t, points, studio, members } = useApp();
  const f = usePointsWords();
  const rules = points.program!.rules;
  return (
    <>
      <p className="lm-pts-line">
        {rules.by === "order" ? t("points.rate.order", { points: f.points(rules.each) }) : t("points.rate.money", { points: f.points(rules.each), amount: f.money(1) })}
        {rules.from > 0 ? <> {t("points.rate.from", { amount: f.money(rules.from) })}</> : null}
        {best === null ? null : <> {said(t("points.worth", { points: f.points(best.points) }), { reward: <Own>{best.name}</Own> })}</>}
      </p>
      {/* A visit paid beforehand comes to nothing, so it brings none: said where the studio sells such visits. */}
      {studio.rows.packs.length > 0 || members.state !== "off" ? <p className="lm-pts-small">{t("points.only")}</p> : null}
    </>
  );
}

/**
 * Not a member: what the program is, and the one press that joins. Signing in alone joins nobody. Not drawn while the
 * owner has written no terms: there is nothing to say yes to, and Offers takes no member.
 */
function JoinCard({ onTerms }: { onTerms: () => void }) {
  const { t, locale, me, points } = useApp();
  const f = usePointsWords();
  const program = points.program!;
  return (
    <div className="lm-card lm-pts">
      <div className="lm-pts-join">
        <PointsMark size={22} />
        <div className="lm-col" style={{ gap: 6 }}>
          <h3 className="lm-pts-title">{t("points.join.title")}</h3>
          <RateLine best={program.rewards.find((one) => one.here) ?? null} />
        </div>
      </div>
      <button type="button" className="lm-btn primary mid wide" disabled={points.busy} aria-busy={points.busy} onClick={() => void points.act({ kind: "join", name: me === null ? null : String(me["name"] ?? ""), language: locale })}>
        {t("points.join")}
      </button>
      <p className="lm-pts-small">
        {said(t("points.join.yes"), {
          terms: (
            <button type="button" className="lm-inline lm-pts-inline" onClick={onTerms}>
              {t("points.join.terms")}
            </button>
          ),
        })}{" "}
        {f.counted("points.ends", program.rules.months)} {t("points.join.leave")}
      </p>
      <p className="lm-pts-small">{t("points.join.counter")}</p>
    </div>
  );
}

/** A reward they swapped for and have not used: with its last day, and both ways on from it. */
function HeldCard({ held, member }: { held: HeldReward; member: boolean }) {
  const { t, go, points, openSheet } = useApp();
  const f = usePointsWords();
  const undo = () =>
    openSheet({
      icon: "undo-2",
      title: t("points.undo.title", { reward: own(held.name) }),
      lines: [t("points.undo.body", { points: f.points(held.points) })],
      keep: t("points.back"),
      go: t("points.undo"),
      calm: true,
      onGo: () => void points.act({ kind: "undo", voucher: held.id }),
    });
  return (
    <section className="lm-card lm-pts is-held" aria-label={held.name}>
      <div className="lm-pts-join">
        <RewardMark />
        <div>
          <h3 className="lm-pts-title">
            <bdi>{held.name}</bdi>
          </h3>
          <p className="lm-pts-small">
            {[
              ...(held.until === null ? [] : [t("points.goodUntil", { day: f.day(held.until) })]),
              ...(held.minSpend > 0 ? [t("points.minSpend", { amount: f.money(held.minSpend) })] : []),
              ...(held.here ? [] : [t("points.counterOnly")]),
            ].join(" · ")}
          </p>
        </div>
      </div>
      <div className="lm-pts-actions">
        {held.here ? (
          <button type="button" className="lm-btn primary mid" onClick={() => go("/book")}>
            {t("points.order")}
          </button>
        ) : null}
        {/* Whoever left keeps a reward, and has no points left for it to go back to. */}
        {member ? (
          <button type="button" className="lm-btn mid" disabled={points.busy} onClick={undo} aria-label={t("points.undo.aria", { reward: held.name, points: f.points(held.points) })}>
            <Icon name="undo-2" size={15} />
            {t("points.undo")}
          </button>
        ) : null}
      </div>
    </section>
  );
}

/** Asks before points go, and says what is lost of a reward worth more than the visit. */
export function useSwap(): (reward: PointsReward, then?: { net: number; onMade: (held: HeldReward) => void }) => void {
  const { t, points, openSheet } = useApp();
  const f = usePointsWords();
  return (reward, then) => {
    const over = then !== undefined && reward.value !== null && then.net > 0 && reward.value > then.net ? reward.value - then.net : 0;
    openSheet({
      icon: "gift",
      title: t("points.swap.title", { reward: own(reward.name) }),
      lines: [
        t("points.swap.body", { points: f.points(reward.points), left: f.points((points.mine?.member?.balance ?? 0) - reward.points) }),
        f.counted("points.swap.days", reward.days),
        ...(over > 0 ? [t("points.swap.over", { amount: f.money(over) })] : []),
      ],
      keep: t("points.back"),
      go: t("points.swap"),
      calm: true,
      onGo: async () => {
        const { made } = await points.act({ kind: "swap", reward: reward.id });
        if (made !== null) then?.onMade(made);
      },
    });
  };
}

function RewardRow({ reward, balance }: { reward: PointsReward; balance: number }) {
  const { t, points } = useApp();
  const f = usePointsWords();
  const swap = useSwap();
  const enough = balance >= reward.points;
  return (
    <li className="lm-pts-row">
      <Icon name={reward.worth === "thing" ? "gift" : "sparkles"} size={17} />
      <span>
        <strong>
          <bdi>{reward.name}</bdi>
        </strong>
        <small>
          {f.points(reward.points)}
          {enough ? !reward.here && <> · {t("points.enough")}</> : <> · {t("points.toGo", { points: f.number(reward.points - balance) })}</>}
        </small>
      </span>
      {reward.here && enough ? (
        <button type="button" className="lm-btn primary" disabled={points.busy} onClick={() => swap(reward)} aria-label={t("points.swap.aria", { reward: reward.name, points: f.points(reward.points) })}>
          {t("points.swap")}
        </button>
      ) : null}
    </li>
  );
}

function MemberCard({ onOpen }: { onOpen: (which: "entries" | "terms") => void }) {
  const { t, points, openSheet } = useApp();
  const f = usePointsWords();
  const program = points.program!;
  const mine = points.mine!;
  const balance = mine.member!.balance;
  const now = standing(mine, program);
  const here = program.rewards.filter((one) => one.here);
  const elsewhere = program.rewards.filter((one) => !one.here);
  // Who owes points, or swapped some lately: what is kept of them after they leave, and for how long. Everyone else's goes at once.
  const keeps = points.keeps();
  const kept = keeps === "year" ? [f.counted("points.leave.owes", -balance)] : keeps === "days" ? [t("points.leave.used")] : [];
  const loses = balance > 0 ? t(keeps === null ? "points.leave.body" : "points.leave.body.kept", { points: f.points(balance) }) : balance < 0 ? t(keeps === null ? "points.leave.open" : "points.leave.open.kept") : t(keeps === null ? "points.leave.none" : "points.leave.none.kept");
  const leave = () =>
    openSheet({
      icon: "log-out",
      title: t("points.leave.title"),
      lines: [loses, ...kept],
      keep: t("points.back"),
      go: t("points.leave.yes"),
      onGo: () => void points.act({ kind: "leave" }),
    });
  return (
    <div className="lm-card lm-pts">
      <div className="lm-pts-head">
        <span className="lm-pts-big">
          {f.number(now.points)}
        </span>
        {mine.member!.level === null ? null : (
          <span className="lm-pill lm-pts-level">
            <PointsMark size={13} />
            <bdi>{mine.member!.level}</bdi>
          </span>
        )}
      </div>
      {now.open > 0 ? <p className="lm-pts-line">{t("points.open", { points: f.points(now.open) })}</p> : null}
      {now.best !== null ? (
        <p className="lm-pts-line">
          {said(now.points > now.best.points ? t("points.best", { points: f.points(now.points - now.best.points) }) : t("points.bestExact"), { reward: <Own>{now.best.name}</Own> })}
        </p>
      ) : now.next !== null ? (
        <p className="lm-pts-line">{said(t("points.next", { points: f.points(now.next.points - balance) }), { reward: <Own>{now.next.name}</Own> })}</p>
      ) : (
        <RateLine best={null} />
      )}
      {here.length === 0 ? null : (
        <>
          <h3 className="lm-pts-sub">{t("points.get")}</h3>
          <ul className="lm-pts-list">
            {here.map((one) => (
              <RewardRow key={one.id} reward={one} balance={balance} />
            ))}
          </ul>
        </>
      )}
      {elsewhere.length === 0 ? null : (
        <>
          <h3 className="lm-pts-sub">{t("points.counter")}</h3>
          <ul className="lm-pts-list">
            {elsewhere.map((one) => (
              <RewardRow key={one.id} reward={one} balance={balance} />
            ))}
          </ul>
        </>
      )}
      {mine.months.length === 0 ? null : (
        <div className="lm-pts-part">
          <h3 className="lm-pts-sub">{t("points.when")}</h3>
          <dl className="lm-pts-ends">
            {mine.months.map((one) => (
              <div key={one.id}>
                <dt>{one.endsOn === null ? "" : f.day(one.endsOn)}</dt>
                <dd className="lm-mono">{f.number(one.points)}</dd>
              </div>
            ))}
          </dl>
          <p className="lm-pts-small">{f.counted("points.when.note", program.rules.warnDays)}</p>
        </div>
      )}
      <div className="lm-pts-part lm-pts-links">
        <button type="button" className="lm-link" onClick={() => onOpen("entries")}>
          {t("points.every")}
        </button>
        {program.rules.terms === null ? null : (
          <button type="button" className="lm-link" onClick={() => onOpen("terms")}>
            {t("points.terms")}
          </button>
        )}
        <button type="button" className="lm-link quiet" onClick={leave}>
          {t("points.leave")}
        </button>
      </div>
    </div>
  );
}

const DONE: Record<Exclude<PointsDone, "swapped">, Word> = { joined: "points.done.joined", undone: "points.done.undone", left: "points.done.left", leftKept: "points.done.leftKept" };

/** What the last press came to, said where it was pressed. Always there, so a screen reader hears it change. */
export function PointsSaid() {
  const { t, points } = useApp();
  const f = usePointsWords();
  const { done } = points;
  return (
    <div aria-live="polite" style={done === null ? { marginBottom: -10 } : undefined}>
      {done === null ? null : done === "failed" ? (
        <Err>{t("points.failed")}</Err>
      ) : (
        <div className="lm-note pos">
          <Icon name="circle-check" size={16} />
          <span>{done === "swapped" ? t("points.done.swapped", { points: f.points(Math.max(0, points.mine?.member?.balance ?? 0)) }) : t(DONE[done])}</span>
        </div>
      )}
    </div>
  );
}

/** The points on a signed-in customer's own page. Nothing where the studio has no program. */
export function PointsSection() {
  const { t, points } = useApp();
  const [open, setOpen] = useState<"entries" | "terms" | null>(null);
  const { program, mine } = points;
  // Opened again later in the same visit: read once more, as a visit done at the studio meanwhile brought its points.
  const here = useRef(points);
  here.current = points;
  useEffect(() => {
    if (here.current.mine !== null) void here.current.reread();
    return () => here.current.hush();
  }, []);
  if (program === null || mine === null) return null;
  // Somebody who has not joined, while the owner has written no terms to say yes to: only what they still hold.
  if (mine.member === null && program.rules.terms === null && mine.held.length === 0 && points.done === null) return null;
  return (
    <section aria-labelledby="lm-h-points">
      <h2 id="lm-h-points" className="lm-eyebrow" style={{ marginBottom: 10 }}>
        {t(mine.member === null ? "points.kicker" : "points.yours")}
      </h2>
      <div className="lm-col" style={{ gap: 10 }}>
        <PointsSaid />
        {mine.held.map((one) => (
          <HeldCard key={one.id} held={one} member={mine.member !== null} />
        ))}
        {mine.member !== null ? <MemberCard onOpen={setOpen} /> : program.rules.terms === null ? null : <JoinCard onTerms={() => setOpen("terms")} />}
      </div>
      {open === null ? null : <ReadSheet which={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

/** What a line of points is, in the customer's words; one this app has no word for is the studio's doing. */
const KIND: Record<string, Word> = { earn: "points.kind.earn", return: "points.kind.return", swap: "points.kind.swap", undo: "points.kind.undo", adjust: "points.kind.adjust", end: "points.kind.end", bring: "points.kind.bring", leave: "points.kind.leave" };

/** Every point there was, or the program's terms. */
function ReadSheet({ which, onClose }: { which: "entries" | "terms"; onClose: () => void }) {
  const { t, clock, points } = useApp();
  const f = usePointsWords();
  const [close] = useState(() => onClose);
  const box = useTrap(close);
  const entries = points.mine?.entries ?? [];
  return (
    <div className="lm-sheet-scrim" onClick={close}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="lm-pts-sheet" className="lm-sheet lm-pts-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="lm-pts-sheet-head">
          <h2 id="lm-pts-sheet">{t(which === "terms" ? "points.terms.title" : "points.every")}</h2>
          <button type="button" className="lm-icon-btn" aria-label={t("close")} onClick={close}>
            <Icon name="x" size={17} />
          </button>
        </div>
        {which === "terms" ? (
          <div className="lm-pts-terms" dir="auto" tabIndex={0} role="region" aria-labelledby="lm-pts-sheet">
            {points.program?.rules.terms ?? ""}
          </div>
        ) : entries.length === 0 ? (
          <p className="lm-pts-terms">{t("points.every.none")}</p>
        ) : (
          <ul className="lm-pts-entries" tabIndex={0} aria-labelledby="lm-pts-sheet">
            {entries.map((one) => {
              const what = beside(one);
              return (
                <li key={one.id}>
                  <span>
                    <strong>{t(KIND[one.kind] ?? "points.kind.adjust")}</strong>
                    <small>
                      {f.day(dayOf(clock, one.at))}
                      {what === null ? null : "order" in what ? <> · {t("points.at.order", { number: what.order })}</> : "place" in what ? <> · {t(what.place)}</> : (
                        <>
                          {" "}
                          · <bdi>{"said" in what ? what.said : what.reward}</bdi>
                        </>
                      )}
                    </small>
                  </span>
                  <span className="lm-mono" dir="ltr">
                    {one.points > 0 ? "+" : "−"}
                    {f.number(Math.abs(one.points))}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/** While booking, in the summary: a reward in hand to use for this visit, or the points that would be one. */
export function RewardOffer({ held, offer, busy, onUse, onSwap }: { held: HeldReward | null; offer: PointsReward | null; busy: boolean; onUse: (held: HeldReward) => void; onSwap: (offer: PointsReward) => void }) {
  const { t, points } = useApp();
  const f = usePointsWords();
  if (held === null && offer === null) return null;
  return (
    <div className="lm-pts-offer">
      <div className="lm-pts-join">
        {held === null ? <PointsMark size={19} /> : <RewardMark size={19} />}
        <div>
          <strong>{held === null ? t("points.co.have", { points: f.points(points.mine?.member?.balance ?? 0) }) : said(t("points.co.reward"), { reward: <bdi>{held.name}</bdi> })}</strong>
          <span className="lm-pts-small">{held === null ? said(t("points.worth", { points: f.points(offer!.points) }), { reward: <bdi>{offer!.name}</bdi> }) : held.until === null ? null : t("points.goodUntil", { day: f.day(held.until) })}</span>
        </div>
      </div>
      <button type="button" className="lm-btn mid wide" disabled={busy || points.busy} aria-busy={points.busy || undefined} onClick={() => (held === null ? onSwap(offer!) : onUse(held))}>
        {t(held === null ? "points.co.swap" : "points.co.use")}
      </button>
    </div>
  );
}
