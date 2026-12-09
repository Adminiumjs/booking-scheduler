/**
 * Lumen Studio's "Our story", a Landing page its owner made on the dashboard
 * and switched live: what the page's own read (`_pages/`) would answer for it
 * while the Landing pages add-on is attached, in the site page format, as a
 * server with sites serves it (`?v=2`): a one-page site document, its words in
 * the page's one language. In what a page on the guest pages may hold: no form,
 * and no picture (the demo carries none). "Visiting us" is a draft: its
 * address is the page's own 404, as any page that isn't live.
 *
 * Served only when the demo is opened with `?pages=on`, read once as the page
 * opens (the demo's start rewrites the address): the demo as an install with
 * no Landing pages add-on is the default, so its pages look as they always did.
 *
 * DEMO BUILD ONLY: nothing in a real build imports it.
 */
import type { PageEntry, ServedPage, ServedSitePage, StudioPages } from "../customer/door.ts";

/** The address as the page opened: `?pages=on` must outlive the demo's start, which rewrites it to `/`. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.search;

/** Whether the demo serves its Landing pages (`?pages=on`). */
export const pagesAsked = (search: string = OPENED_WITH): boolean => new URLSearchParams(search).get("pages") === "on";

const ADDRESS = "our-story";

const STORY: ServedSitePage = {
  v: 2,
  rev: 0,
  defaultLanguage: "en-US",
  languages: ["en-US"],
  pages: [
    {
      id: "page",
      title: "page.title",
      description: "page.description",
      sections: [
        {
          id: "hero",
          kind: "section",
          children: [
            { id: "hero-1", kind: "text", as: "heading", level: 1, text: "b.hero.heading" },
            { id: "hero-2", kind: "text", as: "paragraph", text: "b.hero.text" },
          ],
          style: { padding: "xl" },
        },
        {
          id: "start",
          kind: "section",
          children: [{ id: "start-1", kind: "text", as: "heading", level: 2, text: "b.start.text" }],
        },
        {
          id: "start-text",
          kind: "section",
          children: [{ id: "start-text-1", kind: "text", as: "paragraph", text: "b.start-text.text" }],
        },
        {
          id: "how",
          kind: "section",
          children: [
            { id: "how-1", kind: "text", as: "heading", level: 2, text: "b.how.title" },
            {
              id: "how-2",
              kind: "grid",
              style: { columns: 3, gap: "l" },
              tablet: { columns: 2 },
              phone: { columns: 1 },
              children: [
                {
                  id: "how-6",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-3", kind: "icon", icon: "clock" },
                    { id: "how-4", kind: "text", as: "heading", level: 3, text: "b.how.items.0.heading" },
                    { id: "how-5", kind: "text", as: "paragraph", text: "b.how.items.0.text" },
                  ],
                },
                {
                  id: "how-10",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-7", kind: "icon", icon: "leaf" },
                    { id: "how-8", kind: "text", as: "heading", level: 3, text: "b.how.items.1.heading" },
                    { id: "how-9", kind: "text", as: "paragraph", text: "b.how.items.1.text" },
                  ],
                },
                {
                  id: "how-14",
                  kind: "stack",
                  style: { gap: "s" },
                  children: [
                    { id: "how-11", kind: "icon", icon: "heart" },
                    { id: "how-12", kind: "text", as: "heading", level: 3, text: "b.how.items.2.heading" },
                    { id: "how-13", kind: "text", as: "paragraph", text: "b.how.items.2.text" },
                  ],
                },
              ],
            },
          ],
          style: { background: "surface" },
        },
        {
          id: "said",
          kind: "section",
          children: [{ id: "said-1", kind: "quote", text: "b.said.text", who: "b.said.who" }],
        },
        {
          id: "asked",
          kind: "section",
          children: [
            { id: "asked-1", kind: "text", as: "heading", level: 2, text: "b.asked.title" },
            {
              id: "asked-2",
              kind: "disclosure",
              summary: "b.asked.items.0.question",
              children: [{ id: "asked-3", kind: "text", as: "paragraph", text: "b.asked.items.0.answer" }],
            },
            {
              id: "asked-4",
              kind: "disclosure",
              summary: "b.asked.items.1.question",
              children: [{ id: "asked-5", kind: "text", as: "paragraph", text: "b.asked.items.1.answer" }],
            },
          ],
        },
      ],
    },
  ],
  words: {
    "en-US": {
      "b.hero.heading": "Our story",
      "b.hero.text": "How a stylist, a therapist and a Pilates teacher ended up under one calm roof on Alder Lane.",
      "b.start.text": "It started with one chair",
      "b.start-text.text": "Elin rented a single chair in the Mission for six years, booking her clients by text message and a paper diary.\n\nWhen the bakery next door closed, she took the lease, put in two treatment rooms and a reformer, and asked the people she trusted most to join her.",
      "b.how.title": "How we work",
      "b.how.items.0.heading": "On time",
      "b.how.items.0.text": "Your time is held for you alone: we never book two people into one slot.",
      "b.how.items.1.heading": "Gentle products",
      "b.how.items.1.text": "Colour, oils and polish chosen for how they treat you, not only how they look.",
      "b.how.items.2.heading": "Free to change",
      "b.how.items.2.text": "Move or cancel your visit online up to a day before, with nothing to pay.",
      "b.said.text": "The calmest hour of my week, every week.",
      "b.said.who": "Maya R., Bernal Heights",
      "b.asked.title": "Questions people ask",
      "b.asked.items.0.question": "Can I book two services back to back?",
      "b.asked.items.0.answer": "Yes: book the first, then the second right after it. We keep the room ready between them.",
      "b.asked.items.1.question": "Is there parking?",
      "b.asked.items.1.answer": "Street parking on Alder Lane, and a garage on 24th Street two minutes away.",
      "page.title": "Our story",
      "page.description": "How a stylist, a therapist and a Pilates teacher ended up under one roof on Alder Lane.",
    },
  },
};

/** The demo's live pages. */
export function demoPageList(): PageEntry[] {
  return [{ address: ADDRESS, title: STORY.words[STORY.defaultLanguage]?.["page.title"] ?? "", language: STORY.defaultLanguage }];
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
