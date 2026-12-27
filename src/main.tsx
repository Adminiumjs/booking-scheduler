/*
 * Entry point: which of the app's starts this bundle runs.
 *
 *   the staff build      the desk, on the signed-in person's session;
 *   the customer build   the booking pages, on the key Adminium binds to them;
 *   the demo build       both, over one Lumen Studio held in the page, for
 *                        the website's demo card;
 *   a connected build    the booking pages on their own domain, on the address
 *                        and keys baked in.
 *
 * Each start is a dynamic import behind a flag `surface.ts` folds at build
 * time, so a bundle carries only its own.
 */

import "./styles/tokens.css";
import "./styles/base.css";

import { againWords } from "./again.ts";
import { DEMO, SURFACE_SIDE } from "./surface.ts";

const container = document.getElementById("root");
if (!container) throw new Error("Missing #root — check index.html");

async function boot(mount: HTMLElement): Promise<void> {
  if (SURFACE_SIDE === "staff") {
    const { bootDesk } = await import("./desk/boot.tsx");
    await bootDesk(mount);
    return;
  }
  if (SURFACE_SIDE === null && DEMO && import.meta.env.VITE_LUMEN_CUSTOMER !== "1") {
    const { bootDemo } = await import("./demo/boot.tsx");
    await bootDemo(mount);
    return;
  }
  const { bootCustomer } = await import("./customer/CustomerApp.tsx");
  await bootCustomer(mount);
}

/** A start whose own file is gone (the app was updated this minute) says so, with the way on, and is never a blank page. */
function startFailed(mount: HTMLElement): void {
  const [title, body, load] = againWords(navigator.languages);
  const box = document.createElement("div");
  box.setAttribute("role", "alert");
  box.dataset["loadAgain"] = "";
  box.dir = "auto";
  box.style.cssText = "max-width:440px;margin:15vh auto;padding:24px;text-align:center;font-family:system-ui,sans-serif";
  const line = document.createElement("h1");
  line.textContent = title;
  line.style.cssText = "margin:0;font-size:20px";
  const more = document.createElement("p");
  more.textContent = body;
  const again = document.createElement("button");
  again.type = "button";
  again.textContent = load;
  again.style.cssText = "margin-top:8px;padding:11px 18px;font:inherit;font-weight:700;cursor:pointer";
  again.onclick = () => window.location.reload();
  box.append(line, more, again);
  mount.replaceChildren(box);
}

boot(container).catch((error: unknown) => {
  startFailed(container);
  throw error;
});
