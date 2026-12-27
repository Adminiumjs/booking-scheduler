/**
 * G8, Your visits (the comp's lines 558–621): what is coming up, what is past,
 * what the person is waiting for, the packs and cards Offers holds for the
 * address they proved, the review switch, and "Delete my details".
 *
 * A booking somebody made by typing this address proves nothing (ACC-6): it is
 * listed apart, with a way to cancel it.
 */
import { PublicApiError, type ForgetMeResult } from "@adminiumjs/public-client";
import { useCallback, useEffect, useMemo, useState } from "react";

import { A, useApp, yes } from "../app.tsx";
import type { Held, Row } from "../door.ts";
import { dayOf, fmtDay, fmtDayYear, fmtMoment, fmtMoney, fmtWhen } from "../format.ts";
import { AccountTabs, showsTabs } from "../memberships/parts.tsx";
import { dayAt, MembershipsUnread, StillPays, type StillPaying } from "../memberships/state.ts";
import { Blank, Icon, Tile } from "../parts.tsx";
import { PointsSection } from "../points/parts.tsx";
import { usesLeft } from "../rules.ts";
import { forgetBooking } from "../session.ts";

const UPCOMING = new Set(["booked", "paying", "offered"]);

function VisitRow({ row }: { row: Row }) {
  const { t, clock, studio } = useApp();
  const service = studio.services.find((s) => s.id === String(row["service_id"]));
  const person = studio.team.find((p) => p.id === String(row["team_id"] ?? ""));
  const icon = studio.categories.find((c) => c.id === service?.categoryId)?.icon ?? "sparkles";
  const when = fmtWhen(clock, String(row["starts_at"]), Number(row["minutes"] ?? service?.minutes ?? 60));
  return (
    <A to={`/b?id=${String(row["id"])}`} className="lm-visit">
      <Tile icon={icon} size={48} iconSize={22} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: "var(--text-base)", fontWeight: "var(--weight-heavy)" }}>{service?.name ?? ""}</span>
        <span className="lm-mono lm-muted" style={{ display: "block", fontSize: "calc(var(--text-xs) + 0.5px)", marginTop: 3 }}>
          {when}
        </span>
        <span className="lm-muted" style={{ display: "block", fontSize: "calc(var(--text-xs) + 0.5px)", marginTop: 2 }}>
          {person?.name ?? t("anyone")}
        </span>
      </span>
      <Icon name="chevron-right" size={18} />
    </A>
  );
}

function PastRow({ row }: { row: Row }) {
  const { t, clock, studio, go } = useApp();
  const service = studio.services.find((s) => s.id === String(row["service_id"]));
  const person = studio.team.find((p) => p.id === String(row["team_id"] ?? ""));
  const icon = studio.categories.find((c) => c.id === service?.categoryId)?.icon ?? "sparkles";
  return (
    <div className="lm-visit" style={{ flexWrap: "wrap", boxShadow: "none" }}>
      <A to={`/b?id=${String(row["id"])}`} style={{ flex: "1 1 160px", minWidth: 0, display: "flex", alignItems: "center", gap: 14, color: "var(--fg)" }}>
        <Tile icon={icon} size={48} iconSize={22} />
        <span style={{ minWidth: 0 }}>
          <span style={{ display: "block", fontSize: "var(--text-base)", fontWeight: "var(--weight-heavy)" }}>{service?.name ?? ""}</span>
          <span className="lm-mono lm-muted" style={{ display: "block", fontSize: "calc(var(--text-xs) + 0.5px)", marginTop: 3 }}>
            {fmtWhen(clock, String(row["starts_at"]), Number(row["minutes"] ?? service?.minutes ?? 60))}
          </span>
          <span className="lm-muted" style={{ display: "block", fontSize: "calc(var(--text-xs) + 0.5px)", marginTop: 2 }}>
            {person?.name ?? ""}
          </span>
        </span>
      </A>
      {service === undefined ? null : (
        <button type="button" className="lm-btn" onClick={() => go(`/book?service=${service.id}`)}>
          {t("bookAgain")}
        </button>
      )}
    </div>
  );
}

const H2 = ({ id, children }: { id: string; children: string }) => (
  <h2 id={id} className="lm-eyebrow" style={{ marginBottom: 10 }}>
    {children}
  </h2>
);

export default function Account() {
  const { t, clock, studio, door, me, setMe, go, now, openSheet, toast, members, points } = useApp();
  // With memberships, the account has two tabs: Your visits and Membership.
  const tabs = showsTabs(members);
  const [bookings, setBookings] = useState<Row[] | null>(null);
  const [waiting, setWaiting] = useState<Row[]>([]);
  const [held, setHeld] = useState<Held>({ packs: [], cards: [] });
  const [problem, setProblem] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [stepUp, setStepUp] = useState(false);
  // Why the details were not deleted: a membership still paid for, or memberships that could not be read.
  const [notYet, setNotYet] = useState<StillPaying | "unread" | null>(null);
  const [looking, setLooking] = useState(false);
  // What a delete could not reach. It stays on the page, because a toast would be gone before it is read.
  const [left, setLeft] = useState<ForgetMeResult | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    const [b, w, h] = await Promise.all([door.myBookings(), door.myWaitlist(), door.held()]);
    setBookings(b);
    setWaiting(w.filter((row) => row["state"] === "waiting" || row["state"] === "offered"));
    setHeld(h);
  }, [door]);

  useEffect(() => {
    if (!door.signedIn()) {
      go("/sign-in", { replace: true });
      return;
    }
    load().catch(() => setFailed(true));
  }, [door, go, load]);

  const stamp = now();
  const { upcoming, typed, past } = useMemo(() => {
    const rows = [...(bookings ?? [])].sort((a, b) => String(a["starts_at"]).localeCompare(String(b["starts_at"])));
    const ahead = rows.filter((r) => UPCOMING.has(String(r["state"])) && new Date(String(r["starts_at"])).getTime() > stamp);
    const aheadIds = new Set(ahead.map((r) => r["id"]));
    return {
      // Made signed in or at the desk, against made by someone who typed this address (ACC-6). Offers' own mark exists only with Offers.
      upcoming: ahead.filter((r) => Number(r["made_proved"] ?? 0) === 1),
      typed: ahead.filter((r) => Number(r["made_proved"] ?? 0) !== 1),
      past: rows.filter((r) => !aheadIds.has(r["id"])).reverse(),
    };
    // The clock is read once per load: a list does not reshuffle while it is read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookings]);

  if (left !== null) {
    return (
      <Blank icon="circle-alert" title={t("deletedExcept")}>
        <div role="status" className="lm-col" style={{ gap: 10, textAlign: "start", fontSize: "calc(var(--text-md) + 0.5px)", lineHeight: 1.55 }}>
          {left.keptBalances > 0 ? <p>{t("deletedKept", { n: left.keptBalances })}</p> : null}
          {left.giftsNotLinked ? <p>{t("deletedGifts")}</p> : null}
        </div>
        <A to="/" className="lm-btn primary">
          {t("backHome", { studio: studio.name })}
        </A>
      </Blank>
    );
  }
  if (failed) {
    return (
      <Blank icon="cloud-off" title={t("somethingWrong")}>
        <button type="button" className="lm-btn primary" onClick={() => void load().catch(() => setFailed(true))}>
          {t("tryAgain")}
        </button>
      </Blank>
    );
  }
  if (me === null || bookings === null) {
    return (
      <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 880 }} aria-busy="true" aria-label={t("loading")}>
        <div className="lm-skel" style={{ height: 320, borderRadius: "calc(var(--radius-card) + 2px)" }} />
      </main>
    );
  }

  const asks = yes(me["review_requests"]);
  const toggleAsk = async () => {
    const next = !asks;
    setMe({ ...me, review_requests: next });
    try {
      await door.setAskReviews(me["id"], next);
      toast(t(next ? "reviewsOn" : "reviewsOff"));
    } catch {
      setMe({ ...me, review_requests: asks });
      setProblem(t("somethingWrong"));
    }
  };

  /** Says why the details are still there. Nothing was deleted, and no visit was cancelled. */
  const notDeleted = (error: unknown) => {
    if (error instanceof StillPays) setNotYet(error.paying);
    else if (error instanceof PublicApiError && error.code === "PUBLIC_CODE_STEP_UP") setStepUp(true);
    // Signed out meanwhile: there is no session left to delete with.
    else if (!door.signedIn()) go("/sign-in", { replace: true });
    else if (error instanceof MembershipsUnread) setNotYet("unread");
    else setProblem(t("somethingWrong"));
  };

  const askDelete = async () => {
    // A visit still being paid has no cancel: its hold runs out by itself. It is not one of the visits this cancels.
    const ahead = [...upcoming, ...typed].filter((r) => r["state"] === "booked" || r["state"] === "offered");
    setNotYet(null);
    setProblem(null);
    // Asked first: the server takes the delete only just after a code.
    if (!door.mayForget()) {
      setStepUp(true);
      return;
    }
    // A membership they pay for is theirs to cancel first: said before the sheet asks anything.
    setLooking(true);
    try {
      const paying = await door.stillPaying();
      if (paying !== null) {
        setNotYet(paying);
        return;
      }
    } catch (error) {
      notDeleted(error);
      return;
    } finally {
      setLooking(false);
    }
    openSheet({
      icon: "trash-2",
      title: t("delTitle"),
      lines: [t("delLine1"), ...(ahead.length > 0 ? [t("delAhead", { n: ahead.length })] : []), t("delKeeps"), ...(points.mine?.member != null ? [t("delPoints")] : [])],
      keep: t("delKeep"),
      go: t("delGo"),
      onGo: async () => {
        try {
          const result = await door.forgetMe();
          forgetBooking();
          setMe(null);
          if (result.keptBalances > 0 || result.giftsNotLinked) {
            setLeft(result);
            return;
          }
          toast(t("deleted"));
          go("/", { replace: true });
        } catch (error) {
          notDeleted(error);
          await load().catch(() => undefined);
        }
      },
    });
  };

  const notYetLine = (why: StillPaying | "unread"): string => {
    if (why === "unread") return t("delUnread");
    const day = dayAt(clock, why.until);
    if (why.reason === "ends-later" && day !== null) return t("delEndsLater", { day: fmtDayYear(clock, day) });
    if (why.reason === "starting") return why.until === null ? t("delStarting") : t("delStartingUntil", { time: fmtMoment(clock, why.until) });
    return t("delRunning");
  };

  const leave = async (id: unknown) => {
    try {
      await door.leaveList(id);
      await load();
    } catch {
      setProblem(t("somethingWrong"));
    }
  };

  const packs = held.packs.filter((p) => p["worth"] === "pack");

  return (
    <main id="lm-main" className="lm-narrow-page" style={{ maxWidth: 880, paddingBlock: "clamp(24px,4cqi,44px)" }}>
      <h1 className="lm-title">{t(tabs ? "mb.account" : "visitsTitle")}</h1>
      <p className="lm-muted" style={{ marginTop: 6, marginBottom: tabs ? 18 : 24, fontSize: "calc(var(--text-md) + 0.5px)" }}>
        {`${String(me["name"] ?? "")} · ${String(me["email"] ?? "")}`}
      </p>
      {tabs ? <AccountTabs on="visits" /> : null}
      {problem === null ? null : (
        <div role="alert" className="lm-note danger" style={{ marginBottom: 16 }}>
          <Icon name="circle-alert" size={16} />
          {problem}
        </div>
      )}
      {stepUp ? (
        <div role="alert" className="lm-note warn" style={{ marginBottom: 16, alignItems: "center" }}>
          <Icon name="lock" size={16} />
          <span style={{ flex: 1 }}>{t("delStepUp")}</span>
          <A to="/sign-in" className="lm-btn">
            {t("signIn")}
          </A>
        </div>
      ) : null}
      <div className="lm-visits">
        <div className="lm-col" style={{ gap: 18 }}>
          <section aria-labelledby="lm-h-up">
            <H2 id="lm-h-up">{t("comingUp")}</H2>
            <div className="lm-col" style={{ gap: 10 }}>
              {upcoming.length === 0 ? (
                <p className="lm-muted" style={{ fontSize: "calc(var(--text-sm) + 0.5px)" }}>
                  {t("noUpcoming")}
                </p>
              ) : null}
              {upcoming.map((r) => (
                <VisitRow key={String(r["id"])} row={r} />
              ))}
            </div>
          </section>
          {typed.length > 0 ? (
            <section aria-labelledby="lm-h-typed">
              <H2 id="lm-h-typed">{t("bookedWithEmail")}</H2>
              <p className="lm-muted" style={{ fontSize: "calc(var(--text-xs) + 0.5px)", marginBottom: 10, lineHeight: 1.5 }}>
                {t("bookedWithEmailSub")}
              </p>
              <div className="lm-col" style={{ gap: 10 }}>
                {typed.map((r) => (
                  <VisitRow key={String(r["id"])} row={r} />
                ))}
              </div>
            </section>
          ) : null}
          {waiting.length > 0 ? (
            <section aria-labelledby="lm-h-wait">
              <H2 id="lm-h-wait">{t("waitingFor")}</H2>
              <div className="lm-col" style={{ gap: 10 }}>
                {waiting.map((w) => {
                  const service = studio.services.find((s) => s.id === String(w["service_id"]));
                  const person = studio.team.find((p) => p.id === String(w["team_id"] ?? ""));
                  return (
                    <div key={String(w["id"])} className="lm-visit" style={{ flexWrap: "wrap", boxShadow: "none" }}>
                      <span style={{ flex: "1 1 160px", minWidth: 0 }}>
                        <span style={{ display: "block", fontSize: "var(--text-base)", fontWeight: "var(--weight-heavy)" }}>{service?.name ?? ""}</span>
                        <span className="lm-mono lm-muted" style={{ display: "block", fontSize: "calc(var(--text-xs) + 0.5px)", marginTop: 3 }}>
                          {fmtDay(clock, String(w["day"]).slice(0, 10))}
                        </span>
                        <span className="lm-muted" style={{ display: "block", fontSize: "calc(var(--text-xs) + 0.5px)", marginTop: 2 }}>
                          {person?.name ?? t("anyone")}
                        </span>
                      </span>
                      {w["state"] === "waiting" ? (
                        <button type="button" className="lm-btn" onClick={() => void leave(w["id"])}>
                          {t("offList")}
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}
          <section aria-labelledby="lm-h-past">
            <H2 id="lm-h-past">{t("past")}</H2>
            <div className="lm-col" style={{ gap: 10 }}>
              {past.length === 0 ? (
                <p className="lm-muted" style={{ fontSize: "calc(var(--text-sm) + 0.5px)" }}>
                  {t("noPast")}
                </p>
              ) : null}
              {past.map((r) => (
                <PastRow key={String(r["id"])} row={r} />
              ))}
            </div>
          </section>
        </div>
        <div className="lm-col" style={{ gap: 18 }}>
          <PointsSection />
          <section aria-labelledby="lm-h-packs">
            <H2 id="lm-h-packs">{t("packsH")}</H2>
            <div className="lm-col" style={{ gap: 10 }}>
              {packs.length === 0 ? (
                <p className="lm-muted" style={{ fontSize: "calc(var(--text-sm) + 0.5px)" }}>
                  {t("noPacks")}
                </p>
              ) : null}
              {packs.map((p) => {
                const total = Number(p["uses_total"] ?? 0);
                const left = usesLeft(p);
                const product = studio.rows.packs.find((row) => row["name"] === p["public_name"]);
                const covers = studio.services.find((s) => s.id === String(product?.["service_id"] ?? ""))?.name ?? studio.categories.find((c) => c.id === String(product?.["category_id"] ?? ""))?.name ?? "";
                const label = t("packLeft", { n: left, total });
                return (
                  <div key={String(p["id"])} className="lm-card lm-col" style={{ padding: "16px 18px", borderRadius: "var(--radius-card)", gap: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                      <span style={{ fontSize: "var(--text-base)", fontWeight: "var(--weight-heavy)" }}>{String(p["public_name"] ?? "")}</span>
                      <span className="lm-mono6" style={{ fontSize: "var(--text-sm)" }}>
                        {label}
                      </span>
                    </div>
                    <div role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={left} aria-label={label} className="lm-bar lm-pack-bar" style={{ flex: "none" }}>
                      <span style={{ width: `${String(total === 0 ? 0 : (left / total) * 100)}%` }} />
                    </div>
                    <div className="lm-muted" style={{ fontSize: "calc(var(--text-xs) + 0.5px)" }}>
                      {[covers, p["expires_on"] ? t("packValid", { day: fmtDayYear(clock, String(p["expires_on"]).slice(0, 10)) }) : null].filter((x) => x !== null && x !== "").join(" · ")}
                    </div>
                    {left > 0 ? (
                      // A pack whose product was retired still books: the visit's own step asks Offers whether it covers it.
                      <button type="button" className="lm-btn primary" style={{ alignSelf: "flex-start" }} onClick={() => go(product?.["service_id"] ? `/book?service=${String(product["service_id"])}&pack=${String(p["id"])}` : `/book?pack=${String(p["id"])}`)}>
                        {t("bookSession")}
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
          <section aria-labelledby="lm-h-gifts">
            <H2 id="lm-h-gifts">{t("giftsH")}</H2>
            <div className="lm-col" style={{ gap: 10 }}>
              {held.cards.length === 0 ? (
                <p className="lm-muted" style={{ fontSize: "calc(var(--text-sm) + 0.5px)" }}>
                  {t("noGifts")}
                </p>
              ) : null}
              {held.cards.map((g) => (
                <div key={String(g["id"])} className="lm-card" style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 18px", borderRadius: "var(--radius-card)" }}>
                  <span style={{ width: 44, height: 44, borderRadius: "calc(var(--radius-control) + 1px)", background: "var(--accent-soft)", color: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <Icon name="gift" size={20} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: "calc(var(--text-md) + 0.5px)", fontWeight: "var(--weight-heavy)" }}>{String(g["label"] ?? t("giftsH"))}</span>
                    {g["expires_on"] ? (
                      <span className="lm-muted" style={{ display: "block", fontSize: "calc(var(--text-xs) + 0.5px)", marginTop: 2 }}>
                        {t("giftUntil", { day: fmtDay(clock, dayOf(clock, `${String(g["expires_on"]).slice(0, 10)}T12:00:00Z`)) })}
                      </span>
                    ) : null}
                  </span>
                  <span className="lm-mono6" style={{ fontSize: "var(--text-md)" }}>
                    {fmtMoney(clock, g["balance"])}
                  </span>
                </div>
              ))}
            </div>
          </section>
          <section aria-labelledby="lm-h-prefs" className="lm-card" style={{ borderRadius: "var(--radius-card)", overflow: "hidden" }}>
            <h2 id="lm-h-prefs" className="lm-eyebrow" style={{ padding: "14px 18px 0" }}>
              {t("settingsH")}
            </h2>
            <button type="button" role="switch" aria-checked={asks} onClick={() => void toggleAsk()} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 56, padding: "14px 18px", border: "none", borderBottom: "1px solid var(--border)", background: "transparent", color: "var(--fg)", textAlign: "start", whiteSpace: "normal" }}>
              <span style={{ flex: 1, fontSize: "var(--text-md)", fontWeight: "var(--weight-bold)" }}>{t("askReviews")}</span>
              <span aria-hidden="true" className={`lm-switch-track${asks ? " on" : ""}`}>
                <span className="lm-switch-knob" />
              </span>
            </button>
            <button type="button" onClick={() => void askDelete()} disabled={looking} aria-busy={looking || undefined} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", minHeight: 52, padding: "14px 18px", border: "none", background: "transparent", color: "var(--danger)", fontSize: "var(--text-md)", fontWeight: "var(--weight-bold)", textAlign: "start" }}>
              <Icon name="trash-2" size={16} />
              {t("deleteDetails")}
            </button>
            {notYet === null ? null : (
              <div role="alert" className="lm-note warn" style={{ margin: "0 18px 16px", alignItems: "center", flexWrap: "wrap" }}>
                <Icon name="circle-alert" size={16} />
                <span style={{ flex: "1 1 180px" }}>{notYetLine(notYet)}</span>
                {notYet === "unread" ? (
                  <button type="button" className="lm-btn" onClick={() => void askDelete()} disabled={looking}>
                    {t("tryAgain")}
                  </button>
                ) : (
                  <A to="/membership" className="lm-btn">
                    {t("mb.seeMembership")}
                  </A>
                )}
              </div>
            )}
          </section>
          <button
            type="button"
            className="lm-link quiet"
            style={{ alignSelf: "flex-start", fontWeight: "var(--weight-bold)" }}
            onClick={() => {
              void door.signOut().finally(() => {
                forgetBooking();
                setMe(null);
                go("/", { replace: true });
              });
            }}
          >
            <Icon name="log-out" size={16} />
            {t("signOut")}
          </button>
        </div>
      </div>
    </main>
  );
}
