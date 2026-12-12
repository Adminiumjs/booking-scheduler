// @vitest-environment happy-dom
/**
 * Settings › Skin, drawn and used: every field marks the pane changed, a field
 * that can't be saved keeps "Make it live" off with the bar naming it (comp map
 * CD55), "Make it live" writes what changed, Preview opens the guest pages with
 * a one-time number in the fragment (never a query string), and an install a
 * release behind is told to update.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../../i18n/index.tsx";
import { THEME_COLUMNS } from "../../customer/theme.ts";
import { en } from "../i18n/index.ts";
import { SkinTab } from "./Skin.tsx";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const held = vi.hoisted(() => ({
  saved: [] as Record<string, unknown>[],
  previews: [] as unknown[],
  customer: null as string | null,
  demo: true,
  pkg: null as { name: string; server: boolean } | null,
  actions: [] as string[],
}));

vi.mock("../env.tsx", () => ({
  useEnv: () => ({
    door: {
      saveSettings: async (_row: unknown, values: Record<string, unknown>) => {
        held.saved.push(values);
        return {};
      },
      customerAddress: () => held.customer,
      skinPackage: async () => held.pkg,
      ...(held.demo ? { previewHere: (values: unknown) => held.previews.push(values) } : {}),
    },
  }),
  useSystemActions: () => held.actions,
  useRun: () => ({
    busy: false,
    run: async (work: (door: { saveSettings: (row: unknown, v: Record<string, unknown>) => Promise<unknown> }) => Promise<unknown>) => {
      await work({
        saveSettings: async (_row, values) => {
          held.saved.push(values);
          return {};
        },
      });
      return true;
    },
  }),
}));

const ROW = { id: 1, studio_name: "Lumen Studio", skin: null, logo: null, ...Object.fromEntries(THEME_COLUMNS.map((c) => [c, null])) };

let root: Root | null = null;
let host: HTMLElement;

async function draw(row: Record<string, unknown> = ROW): Promise<void> {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      <I18nProvider>
        <SkinTab settings={row as never} />
      </I18nProvider>,
    );
  });
}

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  host?.remove();
  held.saved = [];
  held.previews = [];
  held.customer = null;
  held.demo = true;
  held.pkg = null;
  held.actions = [];
});

const $ = <T extends Element = HTMLElement>(sel: string) => host.querySelector<T>(sel)!;
const bar = () => $("#lm-skin-bar-line").textContent ?? "";
const live = () => [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent === en["skin.makeLive"])!;

/** Type into a field as a person does: React hears the input. */
async function type(el: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const click = async (el: Element) => act(async () => (el as HTMLElement).click());

describe("the skin pane", () => {
  it("names no skin package when none is worn", async () => {
    await draw();
    expect(host.querySelector("[data-skin-package]")).toBeNull();
  });

  it("names the package worn over the skin, linking Studio › Skins only for someone who manages it", async () => {
    held.pkg = { name: "Fernlight", server: false };
    await draw();
    const note = $("[data-skin-package]");
    expect(note.getAttribute("data-skin-package")).toBe("worn");
    expect(note.textContent).toBe(en["skin.package"].replace("{name}", "Fernlight"));
    expect(note.querySelector("a")).toBeNull();
    act(() => root?.unmount());
    host.remove();
    held.actions = ["manifests.manage"];
    await draw();
    const link = $<HTMLAnchorElement>("[data-skin-package] a");
    expect(link.textContent).toBe(en["skin.packageStudio"]);
    expect(link.getAttribute("href")).toBe("/studio/add-ons#skins");
    expect(link.target).toBe("_blank");
    expect(link.rel).toBe("noopener");
  });

  it("says a package the server's admin chose for every studio is theirs to change", async () => {
    held.pkg = { name: "Fernlight", server: true };
    await draw();
    const note = $("[data-skin-package]");
    expect(note.getAttribute("data-skin-package")).toBe("server");
    expect(note.textContent).toBe(en["skin.packageServer"].replace("{name}", "Fernlight"));
    expect(note.querySelector("a")).toBeNull();
  });

  it("is live and has nothing to make live while nothing changed", async () => {
    await draw();
    expect(bar()).toBe(en["skin.bar.live"]);
    expect(live().disabled).toBe(true);
    // Four skins as a radio group, Studio chosen.
    const radios = [...host.querySelectorAll<HTMLInputElement>('[role="radiogroup"] input[type="radio"][name="lm-skin-pick"]')];
    expect(radios).toHaveLength(4);
    expect(radios[0]!.checked).toBe(true);
  });

  it("marks it changed for any field, and names a field that can't be saved, Make it live off", async () => {
    await draw();
    await type($<HTMLInputElement>("#lm-skin-c-bg-light"), "#fff8e6");
    expect(bar()).toContain("1 unsaved change");
    expect(live().disabled).toBe(false);
    await type($<HTMLInputElement>("#lm-skin-c-accent-dark"), "teal");
    expect(bar()).toBe(en["skin.bar.problems"].replace("{what}", "Accent, dark theme"));
    expect(live().disabled).toBe(true);
    expect($("#lm-skin-c-accent-dark").getAttribute("aria-invalid")).toBe("true");
    expect($("#lm-skin-c-accent-dark-msg").textContent).toBe(en["skin.colour.invalid"]);
    // A section hidden is a change too, and the pane says why it can't save it all the same.
    await click($('[aria-labelledby="lm-skin-sec-team-name"]'));
    expect(bar()).toContain("Accent, dark theme");
    await type($<HTMLInputElement>("#lm-skin-c-accent-dark"), "#5eead4");
    expect(bar()).toContain("2 unsaved changes");
    expect(live().disabled).toBe(false);
  });

  it("says a colour that would not read is shown as a nearby one", async () => {
    await draw();
    await type($<HTMLInputElement>("#lm-skin-c-bg-light"), "#222222");
    expect($("#lm-skin-c-bg-light-msg").textContent).toMatch(/^Shown as #[0-9a-f]{6} so text stays readable$/);
  });

  it("makes it live with what changed only", async () => {
    await draw();
    await click($('[aria-labelledby="lm-skin-sec-team-name"]'));
    await click(host.querySelectorAll<HTMLInputElement>('input[name="lm-skin-pick"]')[3]!);
    await type($<HTMLInputElement>("#lm-skin-ann-text"), "Open late on Thursday");
    await click(live());
    expect(held.saved).toEqual([{ skin: "arch", home_sections: "hero,services,-team,visit,reviews", announcement_text: "Open late on Thursday" }]);
  });

  it("asks for the announcement link's words, and refuses an address that isn't https: or mailto:", async () => {
    await draw();
    const select = $<HTMLSelectElement>("#lm-skin-ann-link");
    await act(async () => {
      select.value = "address";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await type($<HTMLInputElement>("#lm-skin-ann-address"), "javascript:alert(1)");
    expect(bar()).toContain(en["skin.ann.addressLabel"]);
    expect(live().disabled).toBe(true);
    await type($<HTMLInputElement>("#lm-skin-ann-address"), "https://lumen.example/news");
    expect(bar()).toContain(en["skin.ann.label"]);
    await type($<HTMLInputElement>("#lm-skin-ann-label"), "Read more");
    expect(live().disabled).toBe(false);
  });

  it("moves a section with the keyboard's buttons and keeps the focus on the one pressed", async () => {
    await draw();
    const down = $<HTMLButtonElement>("#lm-skin-sec-hero-down");
    down.focus();
    await click(down);
    expect([...host.querySelectorAll(".lm-skin-item-name")].map((n) => n.textContent)).toEqual(["Services", "Welcome", "Team", "Visit us", "Reviews"]);
    expect(document.activeElement?.id).toBe("lm-skin-sec-hero-down");
  });

  it("previews in the demo's own guest side, or in a new tab with a one-time number in the fragment", async () => {
    await draw();
    await click([...host.querySelectorAll("button")].find((b) => b.textContent === en["skin.preview"])!);
    expect(held.previews).toHaveLength(1);
    act(() => root?.unmount());
    host.remove();
    held.demo = false;
    held.customer = "http://studio.test/apps/bookings/customer/";
    await draw();
    const link = [...host.querySelectorAll<HTMLAnchorElement>("a")].find((a) => a.textContent === en["skin.preview"])!;
    expect(link.getAttribute("href")).toMatch(/^http:\/\/studio\.test\/apps\/bookings\/customer\/#look-preview=[A-Za-z0-9_-]{32}$/);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("opener");
  });

  it("tells an install a release behind to update, and offers nothing it couldn't save", async () => {
    await draw({ id: 1, studio_name: "Lumen Studio", accent: null, accent_dark: null });
    expect(host.textContent).toContain(en["skin.update"]);
    expect(host.querySelector("input")).toBeNull();
  });
});
