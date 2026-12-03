/**
 * THE GUEST PAGES AS THE OWNER'S SKIN PREVIEW: the unsaved skin and theme over
 * the live pages, in a tab the desk's Settings › Skin opened, marked "Preview:
 * not live".
 *
 * How the values get here, and why no guest ever sees them, is the skin kit's
 * handshake (`@adminiumjs/skin-kit/preview`): the tab is opened at the guest
 * pages' own address with a one-time number in its fragment (never sent to a
 * server, never a query string on the live address), asks the window that
 * opened it, and takes values only from that window, only from an origin the
 * served config trusts (the pages' own and the Adminium they talk to), only
 * with its number. Each value goes through the same check a saved row does
 * (`theme.ts` `PREVIEW_SHAPE`); the page then reads them exactly as it reads
 * the saved row (`app.tsx`), so a preview can draw nothing a saved skin could
 * not. Nothing is stored or sent: reloading asks again, and a guest opening the
 * same address has no opener and sees the live pages.
 *
 * "Make it live" in the tab asks the desk to save, as its own button does, and
 * the tab says what came of it.
 */
import { startPreview, type PreviewTab, type PreviewWindow } from "@adminiumjs/skin-kit/preview";
import { useSyncExternalStore } from "react";

import { useApp } from "./app.tsx";
import { Icon } from "./parts.tsx";
import { PREVIEW_SHAPE } from "./theme.ts";

export interface Preview {
  /** The unsaved columns, each checked. */
  settings: Readonly<Record<string, string | boolean | null>>;
  state: "shown" | "saving" | "live" | "failed";
}

let current: Preview | null = null;
let tab: PreviewTab | null = null;
const listeners = new Set<() => void>();

function set(next: Preview | null): void {
  current = next;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The preview this tab shows now, or null for the live pages. */
export const previewNow = (): Preview | null => current;

/** The preview this tab shows, or null for the live pages. */
export const usePreview = (): Preview | null => useSyncExternalStore(subscribe, previewNow, () => null);

/** The fragment as the page opened: the page's own router rewrites the address, and the preview must outlive that. */
const OPENED_WITH = typeof window === "undefined" ? "" : window.location.hash;

/**
 * Listen for the desk's values when this tab is a preview it opened; nothing at all otherwise. `origins` are the
 * page's own and the Adminium's it talks to, from the served config, never from the address.
 */
export function startSkinPreview(origins: readonly string[], win?: PreviewWindow, hash: string = win === undefined ? OPENED_WITH : win.location.hash): boolean {
  tab?.stop();
  tab = startPreview(
    PREVIEW_SHAPE,
    {
      origins,
      onValues: (values) => set({ settings: values.settings, state: current?.state === "saving" ? "saving" : "shown" }),
      onSaved: (ok) => {
        if (current !== null) set({ ...current, state: ok ? "live" : "failed" });
      },
    },
    win,
    hash,
  );
  return tab !== null;
}

/** "Make it live": the desk saves the values as its own button does, and says so. */
export function askMakeLive(): void {
  if (tab === null || current === null) return;
  set({ ...current, state: "saving" });
  tab.askLive();
}

/** Tests only: the live pages again. */
export function stopPreview(): void {
  tab?.stop();
  tab = null;
  set(null);
}

/** Tests and the demo: show a preview's values as the handshake would. */
export function showPreview(settings: Preview["settings"]): void {
  set({ settings, state: "shown" });
}

/** The settings row with a preview's checked values over it: what the page reads while it is a preview. */
export function previewed(settings: Readonly<Record<string, unknown>>, preview: Preview | null): Record<string, unknown> {
  return preview === null ? { ...settings } : { ...settings, ...preview.settings };
}

/** The band across the top of a preview: what it is, "Make it live", and back to the desk. */
export function PreviewBanner() {
  const { t } = useApp();
  const preview = usePreview();
  if (preview === null) return null;
  const line = preview.state === "live" ? t("previewSaved") : preview.state === "failed" ? t("previewFailed") : t("previewLine");
  return (
    <div className="lm-preview" role="region" aria-label={t("previewBadge")}>
      <div className="lm-preview-in">
        <span className="lm-preview-badge">
          <Icon name="info" size={15} />
          {t("previewBadge")}
        </span>
        <span className="lm-preview-line" role="status">
          {line}
        </span>
        <span className="lm-preview-acts">
          {preview.state === "live" ? null : (
            <button type="button" className="lm-btn primary" disabled={preview.state === "saving"} onClick={askMakeLive}>
              {t(preview.state === "saving" ? "previewSaving" : "previewLive")}
            </button>
          )}
          <button type="button" className="lm-btn" onClick={() => window.close()}>
            {t("previewClose")}
          </button>
        </span>
      </div>
    </div>
  );
}
