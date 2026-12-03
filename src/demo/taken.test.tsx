// @vitest-environment happy-dom
/**
 * The demo card's "Someone takes your time" (`taken`), run on the demo's own pages: it ticks the early-start box as a
 * guest must (the visit is within the withdrawal period), so pressing the button gets the page's refusal that the time
 * has gone, and never the tick's own error.
 */
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import { I18nProvider } from "../i18n/index.tsx";
import { resetDemo } from "./adminium.ts";
import { DemoRoot } from "./boot.tsx";
import { runShortcut, until } from "./shortcuts.ts";

// The shortcut works the page from outside, as a visitor does, and waits for React to draw between its presses; inside
// `act` nothing would be drawn until it returned. So React runs as in a browser here.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;

let root: ReactRoot | null = null;

afterEach(() => {
  root?.unmount();
  root = null;
  document.body.innerHTML = "";
});

describe("the card's \"Someone takes your time\"", () => {
  it("ticks the early-start box, and reaches the refusal rather than the tick's error", { timeout: 30_000 }, async () => {
    (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL("http://studio.test/");
    resetDemo();
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    root.render(
      <I18nProvider>
        <DemoRoot />
      </I18nProvider>,
    );
    await until(() => document.querySelector(".lm-shell") !== null);

    await runShortcut("taken");
    const refused = () => document.querySelector('div[role="alert"].lm-note.warn');
    await until(() => refused() !== null || document.getElementById("lm-early-err") !== null, 200);

    expect(document.getElementById("lm-early-err")).toBeNull();
    expect(refused()).not.toBeNull();
  });
});
