/**
 * A STUDIO'S OWN SKIN PACKAGE, WORN BY THE GUEST PAGES.
 *
 * Adminium hands an install's skin in its `surface-config.json` (`skin`): one
 * studio's own look, as data, written for this build's contract
 * (`public/skin-contract.json`). The start-up is the skin kit's
 * (`createSkinBoot`), the same in every app; what is Bookings' is said here:
 *
 *   - its hosts (`hosts.tsx`: the nav, the theme switch, sign-in, Book now and
 *     the phone menu), its icons (`parts.tsx`), its links (a route id followed
 *     by the page's own router, through `A`, so a frame's rules and the page's
 *     mount hold for a skin's links as for every other);
 *   - the screens a skin may dress (`FREE_SCREENS`: home, the reviews, help).
 *     Every other screen is a rules screen, a screen added later too, until it
 *     is named there.
 *
 * `bootSkin` loads the skin within the kit's budget or not at all, before the
 * first paint; `?skin=off` never loads one. Whatever fails (a package that
 * doesn't fit the contract, a file that can't be read, the budget) is said
 * in the console and the page draws Studio, its chosen built-in look; Studio
 * in the dashboard says the same to the owner, before a skin is worn and after.
 *
 * NEVER IN A FRAME, NEVER IN THE DEMO. An embedded frame lives inside the
 * studio's own website, with its own header, footer and look: the start-up
 * is never called there (`CustomerApp.tsx`), and no slot draws there
 * (`slot.tsx`). The demo build never calls it.
 */
import type { SkinContract } from "@adminiumjs/skin-kit";
import { createSkinBoot, type SkinBoot, type SkinBootOptions } from "@adminiumjs/skin-kit/boot";
import type { SkinLinkProps } from "@adminiumjs/skin-kit/react";
import { useCallback, type ReactNode } from "react";

import CONTRACT_JSON from "../../../public/skin-contract.json";
import { A, useApp } from "../app.tsx";
import { Icon } from "../parts.tsx";
import type { Screen } from "../route.ts";
import { Host } from "./hosts.tsx";
import { FREE_SCREENS, HOST_IDS } from "./props.ts";
import { pathOfRoute } from "./routes.ts";
import { SkinPagesContext } from "./pages.ts";
import { WORDS } from "./slot.tsx";

/** The contract this build speaks: the same file is served beside `index.html`, where Adminium reads it. */
export const CONTRACT = CONTRACT_JSON as unknown as SkinContract;

/** One of the page's icons where a skin draws one (the kit only asks for names the contract lists). */
export function renderIcon(name: string, className: string | undefined): ReactNode {
  return (
    <span className={className}>
      <Icon name={name} size={18} />
    </span>
  );
}

/**
 * A skin's link. A route id goes through the page's own `A` (its address under the page's mount, its router, a
 * frame's rules); an address the page checked (`mailto:`, `https:`) or a part of the page (`#sk-…`) is drawn as it
 * is; a route id the page doesn't know draws its words with no link.
 */
export function SkinLink({ to, external, className, label, children }: SkinLinkProps): ReactNode {
  const named = { ...(className === undefined ? {} : { className }), ...(label === undefined ? {} : { "aria-label": label }) };
  if (external || to.startsWith("#")) {
    return (
      <a href={to} {...named} {...(external ? { rel: "noopener noreferrer" } : {})}>
        {children}
      </a>
    );
  }
  const path = pathOfRoute(to);
  if (path === null) return <span {...named}>{children}</span>;
  return (
    <A to={path} {...named}>
      {children}
    </A>
  );
}

/**
 * A skin start-up for the guest pages, the kit's: their hosts, icons, links and the screens a skin may dress. `more`
 * is for tests only (the loader's options, where it says why, what a newer skin does, how often a tab asks again).
 */
export function makeSkinBoot(more: Pick<SkinBootOptions, "loadOptions" | "log" | "onNewer" | "rereadMs"> = {}): SkinBoot {
  return createSkinBoot(CONTRACT, {
    hosts: Object.fromEntries(HOST_IDS.map((id) => [id, () => <Host id={id} />])),
    icon: renderIcon,
    free: FREE_SCREENS,
    renderLink: (props) => <SkinLink {...props} />,
    ...more,
  });
}

/** The page's one skin start-up. */
export const SKIN: SkinBoot = makeSkinBoot();

/** Load and apply the config's skin, once, before the first paint. Never throws: any failure is Studio. */
export const bootSkin = (entry: unknown, reread?: () => Promise<unknown>): Promise<void> => SKIN.boot(entry, reread);

/** Take the skin off the page: Studio at once. */
export const dropSkin = (): void => SKIN.drop();

/** The loaded skin, or null while the page draws Studio. */
export const useLoadedSkin = SKIN.useSkin;

/** Whether a screen's main content keeps the page's own faces: every screen but the free ones. */
export const isRulesScreen = (screen: Screen | (string & {})): boolean => SKIN.isRulesScreen(screen);

/** Give every slot below the loaded skin, for this screen. In a frame no slot asks (`slot.tsx`). */
export function LumenSkin({ children }: { children: ReactNode }): ReactNode {
  const { t, locale, route, frame } = useApp();
  const words = useCallback((slot: string) => (WORDS as Record<string, ((tt: typeof t) => Record<string, string>) | undefined>)[slot]?.(t) ?? {}, [t]);
  if (frame !== null) return children;
  return (
    <SKIN.Provider view={route.screen} language={locale} words={words}>
      <SkinPages>{children}</SkinPages>
    </SKIN.Provider>
  );
}

/** The worn skin's own pages, for the nav and the footer (`pages.ts`): read below the kit's provider. */
function SkinPages({ children }: { children: ReactNode }): ReactNode {
  const pages = SKIN.usePages();
  return <SkinPagesContext.Provider value={pages}>{children}</SkinPagesContext.Provider>;
}
