// @vitest-environment happy-dom
/** A page that cannot be drawn: a line and "Load again" in the reader's language, never a blank page; on both sides. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

import { Catch } from "./Catch.tsx";
import { makeDemo } from "./demo/adminium.ts";
import { DeskApp } from "./desk/DeskApp.tsx";
import { DeskProvider, reload } from "./desk/env.tsx";
import { en } from "./desk/i18n/index.ts";
import { useDesk } from "./desk/store.ts";
import { I18nProvider } from "./i18n/index.tsx";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => vi.restoreAllMocks());

const Gone = (): never => {
  throw new TypeError("Failed to fetch dynamically imported module");
};

it("says so when a page could not be drawn, and loads it again on a press", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const again = vi.fn();
  const box = document.body.appendChild(document.createElement("div"));
  const root = createRoot(box);
  await act(async () => root.render(<Catch again={again} words={() => ({ title: "Not opened", body: "Load it again.", again: "Load again" })}><Gone /></Catch>));
  expect([box.querySelector("[data-load-again] h1")!.textContent, box.querySelector("button")!.textContent]).toEqual(["Not opened", "Load again"]);
  await act(async () => box.querySelector("button")!.click());
  expect(again).toHaveBeenCalledTimes(1);
  await act(async () => root.unmount());
});

it("stands in for the desk too, in its own words", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const demo = makeDemo();
  const box = document.body.appendChild(document.createElement("div"));
  const root = createRoot(box);
  await act(async () => root.render(<I18nProvider><DeskProvider env={{ door: demo.desk }}><DeskApp /></DeskProvider></I18nProvider>));
  await act(async () => void (await reload(demo.desk)));
  // A screen that trips over what it was given.
  await act(async () => useDesk.setState({ data: {} as never }));
  expect(box.querySelector("[data-load-again]")?.textContent).toBe(`${en["shell.gone"]}${en["shell.goneSub"]}${en["shell.loadAgain"]}`);
  await act(async () => root.unmount());
  useDesk.setState({ data: null });
});
