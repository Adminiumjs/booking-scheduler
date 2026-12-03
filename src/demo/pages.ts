/**
 * Lumen Studio's "Our story", a Landing page its owner made on the dashboard
 * and switched live: what the page's own read (`_pages/`) would answer for it
 * while the Landing pages add-on is attached, as the kit's served page
 * document. In the Landing blocks a page on the guest pages may hold: no form,
 * and no picture (the demo carries none). "Visiting us" is a draft: its
 * address is the page's own 404, as any page that isn't live.
 *
 * Served only when the demo is opened with `?pages=on`, read once as the page
 * opens (the demo's start rewrites the address): the demo as an install with
 * no Landing pages add-on is the default, so its pages look as they always did.
 *
 * DEMO BUILD ONLY: nothing in a real build imports it.
 */
import type { PageEntry, ServedPage, StudioPages } from "../customer/door.ts";

/** The address as the page opened: `?pages=on` must outlive the demo's start, which rewrites it to `/`. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

/** Whether the demo serves its Landing pages (`?pages=on`). */
export const pagesAsked = (search: string = OPENED_WITH): boolean => new URLSearchParams(search).get("pages") === "on";

const ADDRESS = "our-story";

const STORY: ServedPage = {
  v: 1,
  title: "Our story",
  description: "How a stylist, a therapist and a Pilates teacher ended up under one roof on Alder Lane.",
  language: "en-US",
  blocks: [
    {
      id: "hero",
      kind: "hero",
      heading: "Our story",
      text: "How a stylist, a therapist and a Pilates teacher ended up under one calm roof on Alder Lane.",
    },
    { id: "start", kind: "heading", text: "It started with one chair" },
    {
      id: "start-text",
      kind: "text",
      text: "Elin rented a single chair in the Mission for six years, booking her clients by text message and a paper diary.\n\nWhen the bakery next door closed, she took the lease, put in two treatment rooms and a reformer, and asked the people she trusted most to join her.",
    },
    {
      id: "how",
      kind: "features",
      title: "How we work",
      items: [
        { icon: "clock", heading: "On time", text: "Your time is held for you alone: we never book two people into one slot." },
        { icon: "leaf", heading: "Gentle products", text: "Colour, oils and polish chosen for how they treat you, not only how they look." },
        { icon: "heart", heading: "Free to change", text: "Move or cancel your visit online up to a day before, with nothing to pay." },
      ],
    },
    { id: "said", kind: "quote", text: "The calmest hour of my week, every week.", who: "Maya R., Bernal Heights" },
    {
      id: "asked",
      kind: "questions",
      title: "Questions people ask",
      items: [
        { question: "Can I book two services back to back?", answer: "Yes: book the first, then the second right after it. We keep the room ready between them." },
        { question: "Is there parking?", answer: "Street parking on Alder Lane, and a garage on 24th Street two minutes away." },
      ],
    },
  ],
};

/** The demo's live pages. */
export function demoPageList(): PageEntry[] {
  return [{ address: ADDRESS, title: STORY.title, language: STORY.language ?? "" }];
}

/** A live page by its address, as the read answers it: null for any other (a draft, "visiting", is one of those). */
export function demoPage(address: string): ServedPage | null {
  return address === ADDRESS ? structuredClone(STORY) : null;
}

/** The demo's pages, as the real door's `pages()` answers: null unless the demo was opened with `?pages=on`. */
export function demoPages(): StudioPages | null {
  if (!pagesAsked()) return null;
  return { list: async () => demoPageList(), page: async (address) => demoPage(address) };
}
