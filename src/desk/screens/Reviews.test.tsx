// @vitest-environment happy-dom
/**
 * Reviews, how they go out (Adminium 0.4.0-rc.5), drawn and used:
 *
 *   - the card shows the site switch and the three modes, and a pick saves the mode (and drops the note);
 *   - an updated studio sees the one-time note, whose two buttons save "hold" or keep "check", and drop the note;
 *     a new studio (no note) and a person who can't change settings see none;
 *   - a waiting review says what the filter found: held for it in "hold flagged ones", advice otherwise; one sent
 *     while the site showed no reviews says it stays private and offers no Publish;
 *   - while the site shows no reviews, no review offers Publish;
 *   - Delete is offered only to a person holding Adminium's `reviews.delete` (the Super Admin and the Admin), and
 *     opens the delete sheet.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import type { ReviewHold } from "../door.ts";
import { en } from "../i18n/index.ts";
import { useDesk } from "../store.ts";
import { ReviewsScreen } from "./Reviews.tsx";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const held = vi.hoisted(() => ({
  saved: [] as Record<string, unknown>[],
  settings: {} as Record<string, unknown>,
  reviews: [] as Record<string, unknown>[],
  holds: {} as Record<string, unknown>,
  actions: [] as string[],
  mayEdit: true,
}));

vi.mock("../env.tsx", () => {
  const door = {
    facts: () => ({ zone: "UTC", currency: "USD", addOns: ["forms"], connectionId: null }),
    moderates: () => true,
    who: () => ({ id: "1", name: "Selma", roles: ["owner"], can: () => held.mayEdit }),
  };
  return {
    useEnv: () => ({ door }),
    useData: () => ({ settings: held.settings, bookings: [], customers: [], messages: [], reviews: { reviews: held.reviews, totals: [], holds: held.holds } }),
    useSystemActions: () => held.actions,
    useRun: () => ({
      busy: false,
      run: async (work: (d: { saveSettings: (row: unknown, v: Record<string, unknown>) => Promise<unknown> }) => Promise<unknown>) => {
        await work({
          saveSettings: async (_row, values) => {
            held.saved.push(values);
            return {};
          },
        });
        return true;
      },
    }),
  };
});

const review = (id: number, state: string) => ({ id, app: "bookings", subject_key: String(100 + id), state, stars: 4, shown_name: `Guest ${String(id)}.`, about_name: "Cut & Style", about_detail: null, title: null, body: "Lovely.", reply: null, hide_reason: null, submitted_at: "2026-12-10T10:00:00Z" });
const hold = (more: Partial<ReviewHold>): ReviewHold => ({ reasons: [], private: null, mode: "hold", held: false, ...more });

let root: Root | null = null;
let host: HTMLElement;

async function draw(): Promise<void> {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <ReviewsScreen />
      </I18nProvider>,
    );
  });
}

function set(over: { settings?: Record<string, unknown>; reviews?: Record<string, unknown>[]; holds?: Record<string, unknown>; actions?: string[]; mayEdit?: boolean } = {}): void {
  held.saved = [];
  held.settings = { id: 1, studio_name: "Lumen Studio", reviews_public: true, reviews_publish: "hold", reviews_publish_note: false, ...over.settings };
  held.reviews = over.reviews ?? [];
  held.holds = over.holds ?? {};
  held.actions = over.actions ?? [];
  held.mayEdit = over.mayEdit ?? true;
  useDesk.setState({ reviewTab: "waiting" });
}

const buttons = (word: string) => [...host.querySelectorAll("button")].filter((b) => b.textContent?.trim() === word);
const text = () => host.textContent ?? "";

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
});

describe("how reviews go out", () => {
  it("shows the switch and the three modes, and a pick saves it", async () => {
    set();
    await draw();
    expect(text()).toContain(en["reviews.howTitle"]);
    expect(text()).toContain(en["reviews.site"]);
    const radios = [...host.querySelectorAll<HTMLInputElement>('input[name="lm-rv-mode"]')];
    expect(radios.map((r) => r.checked)).toEqual([false, true, false]);
    await act(async () => radios[0]!.click());
    expect(held.saved).toEqual([{ reviews_publish: "check", reviews_publish_note: false }]);
  });

  it("offers the change once to an updated studio, and either answer drops the note", async () => {
    set({ settings: { reviews_publish: "check", reviews_publish_note: true } });
    await draw();
    expect(text()).toContain(en["reviews.note.title"]);
    await act(async () => buttons(en["reviews.note.switch"])[0]!.click());
    expect(held.saved).toEqual([{ reviews_publish: "hold", reviews_publish_note: false }]);
    held.saved = [];
    await act(async () => buttons(en["reviews.note.keep"])[0]!.click());
    expect(held.saved).toEqual([{ reviews_publish_note: false }]);
  });

  it("shows no note to a new studio, nor to someone who can't change the settings", async () => {
    set();
    await draw();
    expect(text()).not.toContain(en["reviews.note.title"]);
    act(() => root?.unmount());
    host.remove();
    set({ settings: { reviews_publish: "check", reviews_publish_note: true }, mayEdit: false });
    await draw();
    expect(text()).not.toContain(en["reviews.note.title"]);
  });
});

describe("a waiting review", () => {
  it("says what the filter found: the hold in 'hold flagged ones', advice otherwise", async () => {
    set({
      reviews: [review(1, "waiting"), review(2, "waiting")],
      holds: { "1": hold({ reasons: ["phone", "shouting"], held: true }), "2": hold({ reasons: ["web-address"], mode: "check" }) },
    });
    await draw();
    expect(text()).toContain(en["reviews.held.held"].replace("{why}", `${en["reviews.held.phone"]}, ${en["reviews.held.shouting"]}`));
    expect(text()).toContain(en["reviews.held.advice"].replace("{why}", en["reviews.held.webAddress"]));
    expect(buttons(en["reviews.publish"])).toHaveLength(2);
  });

  it("sent while the site showed no reviews, stays private and offers no Publish", async () => {
    set({ reviews: [review(1, "waiting")], holds: { "1": hold({ private: "site-off" }) } });
    await draw();
    expect(text()).toContain(en["reviews.held.siteOff"]);
    expect(buttons(en["reviews.publish"])).toHaveLength(0);
  });

  it("offers no Publish while the site shows no reviews", async () => {
    set({ settings: { reviews_public: false }, reviews: [review(1, "waiting")] });
    await draw();
    expect(buttons(en["reviews.publish"])).toHaveLength(0);
    expect(text()).toContain(en["reviews.siteOffHint"]);
  });
});

describe("Delete", () => {
  it("is the Super Admin's and the Admin's only, and opens its sheet", async () => {
    set({ reviews: [review(1, "waiting")] });
    await draw();
    expect(buttons(en["reviews.delete"])).toHaveLength(0);
    act(() => root?.unmount());
    host.remove();
    set({ reviews: [review(1, "waiting")], actions: ["reviews.delete"] });
    await draw();
    await act(async () => buttons(en["reviews.delete"])[0]!.click());
    expect(useDesk.getState().overlay).toEqual({ kind: "deleteReview", reviewId: 1 });
  });
});
