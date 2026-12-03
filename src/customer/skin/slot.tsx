/**
 * A SLOT POINT: where the guest pages hand a part of their chrome or their home
 * page to the look.
 *
 * The page gives a slot its props (`props.ts`, built in `points.tsx`) and the
 * slot's own words in the guest's language (`t`, from the page's words), and
 * the look draws it: a skin package the install wears, through the skin kit's
 * slot (`makeSlot`), with the chosen built-in skin as the fallback
 * (`../skins/`: Soft, Editorial, Arch), and that skin otherwise; a slot the
 * built-in skin does not draw is Studio's (`studio.tsx`). The kit's wrapper is `display: contents` (`.lm-skin-slot`), so it
 * draws no box and the page lays out as it always did; it marks where a slot's
 * DOM begins and ends (`data-slot`).
 *
 * IN AN EMBEDDED FRAME NO SLOT DRAWS. A frame lives inside the studio's own
 * website, which has its own header and footer and its own look, so a frame
 * draws the page's own structure (Studio's drawing, straight), with no
 * `data-slot`, in the tokens only: no skin layout reaches it.
 */
import { makeSlot } from "@adminiumjs/skin-kit/react";
import type { ComponentType, ReactNode } from "react";

import { useApp } from "../app.tsx";
import { skinFor, skinOf } from "../skins/index.ts";
import type { T } from "../words/index.ts";
import type { SlotId, SlotProps } from "./props.ts";
import { STUDIO } from "./studio.tsx";

/** Each slot's own words, from the page's words. */
export const WORDS: { [K in SlotId]: (t: T) => SlotProps[K]["t"] } = {
  announcement: (t) => ({ label: t("annLabel") }),
  header: () => ({}),
  footer: (t) => ({ hours: t("fHours"), contact: t("fContact"), closed: t("closedDay"), nav: t("footerNav") }),
  "home.hero": (t) => ({ book: t("bookNow"), services: t("seeServices") }),
  "home.services": (t) => ({ title: t("servicesTitle"), sub: t("servicesSub") }),
  "service.card": (t) => ({ book: t("book") }),
  "home.team": (t) => ({ title: t("teamTitle") }),
  "home.visit": (t) => ({ title: t("findTitle"), hours: t("hoursTitle"), today: t("today"), closed: t("closedDay"), directions: t("directions"), goodToKnow: t("goodToKnow") }),
  "home.reviews": (t) => ({ title: t("reviewsTitle") }),
  "review.card": () => ({}),
  "page.text": (t) => ({ questions: t("questions") }),
};

const useT = (): T => useApp().t;
/** The worn built-in skin's drawing of a slot (`../skins/`), or Studio's where it draws none. */
function useDrawing<K extends SlotId>(id: K): ComponentType<SlotProps[K]> {
  const { studio } = useApp();
  return (skinFor(skinOf(studio.brand.skin)).drawings[id] ?? STUDIO[id]) as unknown as ComponentType<SlotProps[K]>;
}

const KitSlot = makeSlot<SlotProps, T>({ className: "lm-skin-slot", words: WORDS, useT, useDrawing });

export type SlotInput<K extends SlotId> = Omit<SlotProps[K], "t">;

/** `<Slot id="home.hero" props={…} />`: the look's drawing of the slot, or, in a frame, Studio's with no slot at all. */
export function Slot<K extends SlotId>({ id, props }: { id: K; props: SlotInput<K> }): ReactNode {
  const { frame, t } = useApp();
  if (frame !== null) {
    const Draw = STUDIO[id] as unknown as ComponentType<SlotProps[K]>;
    return <Draw {...({ ...props, t: WORDS[id](t) } as SlotProps[K] & object)} />;
  }
  return <KitSlot id={id} props={props} />;
}
