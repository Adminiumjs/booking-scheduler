/**
 * The page around every screen: the header and the footer (skin slots, drawn by
 * the look: `skin/`), the legal band after the footer (never a slot), the toast,
 * the live region and the one confirm sheet. In a frame there is no header or
 * footer: the frame's own small foot instead, with the links to what opens
 * outside the frame, the legal links and the studio's name (L1b-F15).
 */
import { useEffect, type ReactNode } from "react";

import { A, useApp } from "./app.tsx";
import { applyBrand } from "./brand.ts";
import { FrameLegal, LegalBand } from "./legal.tsx";
import { ConfirmSheet, Icon } from "./parts.tsx";
import { isRulesScreen, LumenSkin, useLoadedSkin } from "./skin/kit.tsx";
import { skinFor, skinOf, useWornSkin } from "./skins/index.ts";
import { FooterPoint, HeaderPoint } from "./skin/points.tsx";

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
  const { t, frame, toastText, liveText, studio, route } = useApp();
  useEffect(() => {
    document.title = studio.name;
  }, [studio.name]);
  // The studio's accent (held to AA) and, with the tab to itself, its logo as the tab's icon. A skin the studio wears
  // brings its own colours, held by the kit: the accent stands aside while it is worn, so no accent's words are
  // drawn on another accent.
  // The built-in skin the studio chose (`skins/`), worn in a frame too, where only its tokens reach.
  const { logo, accent, accentDark } = studio.brand;
  const worn = skinOf(studio.brand.skin);
  useWornSkin(worn);
  const skinned = useLoadedSkin() !== null;
  useEffect(() => applyBrand({ logo, accent: skinned ? null : accent, accentDark: skinned ? null : accentDark }, { tab: frame === null, look: skinFor(worn).look }), [logo, accent, accentDark, frame, skinned, worn]);
  // A rules screen's main content keeps the page's own faces whatever a skin sets: the kit holds them under this mark.
  const main = isRulesScreen(route.screen) ? (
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
          {frame === null ? (
            <a href="#lm-main" className="lm-skip">
              {t("skipToContent")}
            </a>
          ) : null}
          {frame === null ? <HeaderPoint /> : null}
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
      </div>
    </LumenSkin>
  );
}
