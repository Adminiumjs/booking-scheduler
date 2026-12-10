/**
 * The page around every screen: the header and the footer (skin slots, drawn by
 * the look: `skin/`), the legal band after the footer (never a slot), the toast,
 * the live region, the one confirm sheet and the visit banner (never a slot). In a frame there is no header or
 * footer: the frame's own small foot instead, with the links to what opens
 * outside the frame, the legal links and the studio's name (L1b-F15).
 */
import { VisitBanner } from "@adminiumjs/skin-kit/visits";
import { useEffect, type ReactNode } from "react";

import { A, useApp } from "./app.tsx";
import { applyBrand } from "./brand.ts";
import { FrameLegal, LegalBand } from "./legal.tsx";
import { ConfirmSheet, Icon } from "./parts.tsx";
import { PreviewBanner } from "./preview.tsx";
import { isRulesScreen, LumenSkin } from "./skin/kit.tsx";
import { skinFor, useWornSkin } from "./skins/index.ts";
import { useWornLook } from "./worn.ts";
import { AnnouncementPoint, FooterPoint, HeaderPoint } from "./skin/points.tsx";
import { useSeenScreen } from "./visits.ts";

/** A frame's own small foot, a landmark of its own: the frame draws no footer, and the legal links must be found. */
function FrameFoot() {
  const { t, studio } = useApp();
  return (
    <footer className="lm-frame-foot">
      <div className="lm-frame-links">
        <A to="/sign-in">{t("frameSignIn")}</A>
        <A to="/find">{t("frameFind")}</A>
        <A to="/policy">{t("framePolicy")}</A>
      </div>
      {/* The legal band's links in the frame's own small foot, each opening in a new tab. */}
      <FrameLegal />
      <div className="lm-frame-line">{studio.name}</div>
    </footer>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { t, frame, toastText, liveText, studio, drawn, door, route, locale } = useApp();
  useEffect(() => {
    document.title = studio.name;
  }, [studio.name]);
  // Each screen the guest is shown, told to Adminium once a change (the owner's Visitors tab).
  useSeenScreen(door, drawn, route);
  // The built-in skin the studio chose (`skins/`), worn in a frame too, where only its tokens reach; the studio's
  // theme over it, every colour held to AA (`brand.ts`), over a studio's own skin package too, held to the package's
  // colours; and, with the tab to itself, its logo as the tab's icon. A frame takes the theme's tokens and nothing else.
  const { logo } = studio.brand;
  const themeKey = JSON.stringify(studio.brand.theme);
  const worn = useWornLook();
  useWornSkin(worn.skin);
  useEffect(() => applyBrand({ logo, theme: JSON.parse(themeKey) as typeof studio.brand.theme }, { tab: frame === null, look: worn.look, packageWorn: worn.packageWorn }), [logo, themeKey, frame, worn]);
  // A rules screen's main content keeps the page's own faces whatever a skin sets: the kit holds them under this mark.
  const main = isRulesScreen(drawn) ? (
    <div className="lm-rules-main" data-kit-rules-main="">
      {children}
    </div>
  ) : (
    children
  );
  return (
    <LumenSkin>
      <div className="lm-root" {...(frame === null ? {} : { "data-embed": frame.mode })}>
        <div aria-live="polite" className="lm-sr">
          {liveText}
        </div>
        {toastText === null ? null : (
          <div className="lm-toast-wrap">
            <div role="status" className="lm-toast">
              <Icon name="circle-check" size={16} />
              {toastText}
            </div>
          </div>
        )}
        <ConfirmSheet />
        <div className="lm-shell">
          {frame === null ? <PreviewBanner /> : null}
          {frame === null ? (
            <a href="#lm-main" className="lm-skip">
              {t("skipToContent")}
            </a>
          ) : null}
          {/* The studio's announcement, above the header or, in a skin that sets it there, below; never in a frame. */}
          {frame === null && skinFor(worn.skin).announcement !== "below" ? <AnnouncementPoint /> : null}
          {frame === null ? <HeaderPoint /> : null}
          {frame === null && skinFor(worn.skin).announcement === "below" ? <AnnouncementPoint /> : null}
          {main}
          {frame === null ? (
            <>
              <FooterPoint />
              <LegalBand />
            </>
          ) : (
            <FrameFoot />
          )}
        </div>
        {/* The visit banner, once, outside every slot: what Adminium asks this visitor, in its words (0.3.97). */}
        <VisitBanner client={door.client ?? null} language={locale} />
      </div>
    </LumenSkin>
  );
}
