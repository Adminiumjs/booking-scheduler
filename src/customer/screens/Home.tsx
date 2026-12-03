/**
 * G1, the booking page (the comp's lines 108–245): five sections, each a skin slot (`../skin/`), and the studio's
 * Google review box, which is the page's own.
 */
import { useEffect, useState } from "react";

import { useApp } from "../app.tsx";
import type { ReviewPage } from "../door.ts";
import { dayOf, weekdayOf } from "../format.ts";
import { Icon } from "../parts.tsx";
import { partOf } from "../skin/hosts.tsx";
import { HeroPoint, ReviewsPoint, ServicesPoint, TeamPoint, VisitPoint } from "../skin/points.tsx";

export default function Home() {
  const { t, clock, studio, door, now, go, frame } = useApp();
  const [reviews, setReviews] = useState<ReviewPage | null>(null);
  const today = dayOf(clock, new Date(now()).toISOString());
  const todayKey = weekdayOf(today);

  useEffect(() => {
    if (!studio.reviewsOn) return;
    let on = true;
    door.reviews(3).then((r) => on && setReviews(r)).catch(() => undefined);
    return () => {
      on = false;
    };
  }, [door, studio.reviewsOn]);

  // A guest arriving at "/#team" lands on that part.
  useEffect(() => {
    const part = window.location.hash.replace(/^#/, "");
    if (["services", "team", "find"].includes(part)) partOf(part)?.scrollIntoView({ block: "start" });
  }, []);

  return (
    <main id="lm-main" style={{ animation: "lm-fade .3s ease" }}>
      <HeroPoint todayKey={todayKey} day={today} />
      <ServicesPoint />
      <TeamPoint />
      <VisitPoint todayKey={todayKey} />
      {reviews !== null && reviews.count > 0 ? <ReviewsPoint page={reviews} /> : null}

      {studio.googleLink === null ? null : (
        <section aria-label={t("googleBoxTitle")} className="lm-sec" style={{ paddingBlock: "clamp(12px,2cqi,20px) clamp(28px,4cqi,48px)" }}>
          <div className="lm-google">
            <div style={{ flex: "1 1 240px", minWidth: 0 }}>
              <div style={{ fontSize: "calc(var(--text-md) + 0.5px)", fontWeight: "var(--weight-heavy)" }}>{t("googleBoxTitle")}</div>
              <div className="lm-muted" style={{ fontSize: "calc(var(--text-xs) + 0.5px)", marginTop: 3 }}>
                {t("googleBoxSub")}
              </div>
            </div>
            {door.addOn("google-reviews") ? (
              <button type="button" className="lm-btn" onClick={() => go("/reviews?google=1")}>
                {t("seeGoogle")}
              </button>
            ) : null}
            {frame === null ? (
              <a href={studio.googleLink} target="_blank" rel="noopener noreferrer" className="lm-link">
                {t("reviewOnGoogle")}
                <Icon name="external-link" size={14} />
              </a>
            ) : null}
          </div>
        </section>
      )}
    </main>
  );
}
