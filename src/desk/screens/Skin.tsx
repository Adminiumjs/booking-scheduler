/**
 * SETTINGS › SKIN (comp P7 C, the owner's skin pane, built in the desk's own
 * shell, CD60): what guests see of the booking page, set by its owner, every
 * part empty by default so the skin decides.
 *
 *   - The skin (Studio, Soft, Editorial, Arch), each thumbnail drawn in the
 *     owner's own colours and corners, and the skin package worn over it, when
 *     one is (it is chosen in Studio › Skins, CD61; or by the server's admin
 *     for every install, N14), with a link to Studio › Skins for someone who
 *     may open it.
 *   - The colours: the accent, a second accent, the page background and the
 *     surface, each a light value and an optional dark one. Hex values only:
 *     one that is not can't be saved. A colour that would make text hard to read
 *     is shown as a nearby one that reads, and the pane says so ("Shown as …
 *     so text stays readable"), worked out by the same theme layer the guest
 *     pages draw with (`src/customer/brand.ts`).
 *   - The faces for headings and for text, from the chosen skin's own list, and
 *     the corners.
 *   - The home page's sections in order (moved with buttons, from the keyboard
 *     too), each shown or not.
 *   - The announcement: on or off, its line, its link (a page of the studio's,
 *     or an address) and the link's words.
 *   - The footer: contact lines, and links to the studio's pages elsewhere.
 *
 * Nothing reaches guests until "Make it live". EVERY FIELD MARKS THE PANE
 * CHANGED, and a field that can't be saved keeps "Make it live" off with the
 * bar naming it (comp map CD55). Preview opens the guest pages in a new tab
 * with the unsaved values, marked "Preview: not live", through the skin kit's
 * handshake (`@adminiumjs/skin-kit/preview`: a one-time number in the
 * address's fragment, never a query string on the live pages, CD29); the demo
 * shows its own guest side instead. Never CSS, HTML or script: every value is a
 * colour, a choice from a list, plain words or a checked link.
 *
 * An install a release behind has none of these columns (V9): the pane shows
 * only the fields its settings row has, and writes only those.
 */
import { holdOwnerTheme, mix } from "@adminiumjs/skin-kit";
import { createPreviewHost, type PreviewHost } from "@adminiumjs/skin-kit/preview";
import { ArrowDown, ArrowUp, CircleAlert, CircleCheck, Contrast, ExternalLink, Info, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useEnv, useRun, useSystemActions } from "../env.tsx";
import { useDeskT, type DeskKey } from "../i18n/index.ts";
import { changedParts, draftOf, hasProblems, ownerOf, previewOf, problemsOf, saveOf, takes, withSkin, type SkinDraft } from "../skin.ts";
import type { Row } from "../wire.ts";
import { ANNOUNCEMENT_ROUTES, COLOUR_COLUMNS, COLOURS, hexOf, MAX, NETWORKS, PREVIEW_SHAPE, type Colour, type HomeSection, type Theme } from "../../customer/theme.ts";
import { FACE_CATALOGUE, FACES, LOOKS, SKIN_IDS, type FaceId, type SkinId } from "../../customer/skins/looks.ts";
import { Switch } from "../ui.tsx";

/** Studio's Skins, where a skin package is chosen: linked only for someone who holds `manifests.manage` (N14). */
const STUDIO_SKINS = "/studio/add-ons#skins";
const NOTE: Record<SkinId, DeskKey> = { studio: "skin.note.studio", soft: "skin.note.soft", editorial: "skin.note.editorial", arch: "skin.note.arch" };
const NAME: Record<SkinId, DeskKey> = { studio: "skin.name.studio", soft: "skin.name.soft", editorial: "skin.name.editorial", arch: "skin.name.arch" };
const COLOUR_NAME: Record<Colour, DeskKey> = { accent: "skin.colour.accent", accent2: "skin.colour.accent2", bg: "skin.colour.bg", surface: "skin.colour.surface" };
const COLOUR_HELP: Record<Colour, DeskKey> = { accent: "skin.colour.accent.help", accent2: "skin.colour.accent2.help", bg: "skin.colour.bg.help", surface: "skin.colour.surface.help" };
/** Each colour's token, and the token of the words drawn on it. */
const COLOUR_TOKEN: Record<Colour, [string, string]> = { accent: ["--accent", "--accent-fg"], accent2: ["--accent-2", "--accent-2-fg"], bg: ["--bg", "--fg"], surface: ["--surface", "--fg"] };
const SECTION_NAME: Record<HomeSection, DeskKey> = { hero: "skin.section.hero", services: "skin.section.services", team: "skin.section.team", visit: "skin.section.visit", reviews: "skin.section.reviews" };
const SHAPES = ["square", "soft", "round"] as const;
const SHAPE_NAME: Record<(typeof SHAPES)[number], DeskKey> = { square: "skin.shape.square", soft: "skin.shape.soft", round: "skin.shape.round" };
/** A corner's radius in the thumbnails and the corner marks, per shape and per skin's own. */
const RADIUS: Record<string, number> = { square: 1, soft: 6, round: 12, studio: 9, soft_skin: 12, editorial: 1, arch: 10 };
const DEVICE_FACE: Partial<Record<FaceId, DeskKey>> = { system: "skin.face.system", serif: "skin.face.serif", rounded: "skin.face.rounded" };
const PAGE_NAME: Record<(typeof ANNOUNCEMENT_ROUTES)[number], DeskKey> = { book: "skin.page.book", "gift-cards": "skin.page.gift-cards", packs: "skin.page.packs", reviews: "skin.page.reviews", find: "skin.page.find", help: "skin.page.help" };

type Held = ReturnType<typeof holdOwnerTheme>;

function useFaceName(): (face: FaceId) => string {
  const t = useDeskT();
  return (face) => {
    const key = DEVICE_FACE[face];
    return key === undefined ? (FACES[face].name ?? face) : t(key);
  };
}

const ownRadius = (skin: SkinId) => RADIUS[skin === "soft" ? "soft_skin" : skin]!;

/** One skin as a thumbnail, in the owner's colours, faces and corners: drawn as SVG paint, never a style. */
function Thumb({ skin, draft, name, onPick }: { skin: SkinId; draft: SkinDraft; name: string; onPick: () => void }) {
  const t = useDeskT();
  const held = useMemo(() => holdOwnerTheme(LOOKS[skin], ownerOf(withSkin(draft, skin)), { faces: FACE_CATALOGUE }), [skin, draft]);
  const tk = held.tokens.light;
  const heading = FACE_CATALOGUE[held.faces.heading ?? LOOKS[skin].faces.heading[0]!]!.stack;
  const radius = draft.shape === "" ? ownRadius(skin) : RADIUS[draft.shape]!;
  const line = mix(tk["--fg"]!, tk["--surface"]!, 16);
  const checked = draft.skin === skin;
  return (
    <label className="lm-skin-thumb" data-checked={checked || undefined}>
      {/* A picture laid out left to right in any language: its words sit where its boxes are. */}
      <svg className="lm-skin-pic" viewBox="0 0 160 96" direction="ltr" aria-hidden="true" focusable="false">
        <rect width="160" height="96" fill={tk["--bg"]} />
        <rect width="160" height="8" fill={tk["--accent-2"]} />
        <text x="8" y="22" fill={tk["--fg"]} fontFamily={heading} fontSize="10">
          {name}
        </text>
        <rect x="124" y="14" width="28" height="11" rx={Math.min(radius, 5.5)} fill={tk["--accent"]} />
        <rect x="8" y="31" width="144" height="27" rx={radius} fill={tk["--surface"]} stroke={line} />
        <text x="15" y="48" fill={tk["--fg"]} fontFamily={heading} fontSize="9">
          {t("skin.sample")}
        </text>
        <rect x="8.5" y="64.5" width="68" height="24" rx={radius} fill={tk["--surface"]} stroke={line} />
        <rect x="83.5" y="64.5" width="68" height="24" rx={radius} fill={tk["--surface"]} stroke={line} />
        <rect x="16" y="72" width="30" height="8" rx={Math.min(radius, 4)} fill={tk["--accent"]} />
      </svg>
      <span className="lm-skin-thumb-head">
        <input type="radio" name="lm-skin-pick" className="lm-skin-radio" checked={checked} onChange={onPick} />
        <span className="lm-skin-thumb-name">{t(NAME[skin])}</span>
      </span>
      <span className="lm-skin-thumb-note">{t(NOTE[skin])}</span>
    </label>
  );
}

/** The colour as shown, with the words drawn on it: SVG paint, never a style. */
function Swatch({ fill, words }: { fill: string | null; words: string }) {
  return (
    <svg className="lm-skin-swatch" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" fill={fill ?? "none"} className="lm-skin-swatch-box" />
      {fill === null ? null : (
        <text x="12" y="15.5" textAnchor="middle" fill={words} fontSize="9.5" fontWeight="800">
          Aa
        </text>
      )}
    </svg>
  );
}

const Mono = ({ children }: { children: ReactNode }) => <span className="lm-skin-mono">{children}</span>;

/** A sentence with one value set in it, by the `{name}` blank: the value drawn as a node. */
function withValue(sentence: string, blank: string, value: ReactNode): ReactNode {
  const at = sentence.indexOf(`{${blank}}`);
  if (at === -1) return sentence;
  return (
    <>
      {sentence.slice(0, at)}
      {value}
      {sentence.slice(at + blank.length + 2)}
    </>
  );
}

/** One colour in one theme: its field, its swatch with words on it, and what the page does with it. */
function ColourField({ colour, theme, value, held, skin, onChange }: { colour: Colour; theme: Theme; value: string; held: Held; skin: SkinId; onChange: (v: string) => void }) {
  const t = useDeskT();
  const id = `lm-skin-c-${colour}-${theme}`;
  const typed = value.trim();
  const hex = hexOf(typed);
  const invalid = typed !== "" && hex === null;
  const [token, on] = COLOUR_TOKEN[colour];
  const tokens = held.tokens[theme] as Record<string, string>;
  const shown = tokens[token] ?? LOOKS[skin].tokens[theme][token] ?? "#000000";
  const own = (colour === "accent" ? LOOKS[skin].accent[theme] : LOOKS[skin].tokens[theme][token]) ?? shown;
  const msg: { tone: "danger" | "warn" | "plain"; body: ReactNode } | null = invalid
    ? { tone: "danger", body: t("skin.colour.invalid") }
    : hex !== null && shown !== hex
      ? { tone: "warn", body: withValue(t("skin.colour.shownAs"), "hex", <Mono>{shown}</Mono>) }
      : typed === "" && theme === "dark"
        ? { tone: "plain", body: withValue(t("skin.colour.darkUses"), "hex", <Mono>{shown}</Mono>) }
        : null;
  const Icon = msg?.tone === "danger" ? CircleAlert : msg?.tone === "warn" ? Contrast : Info;
  return (
    <div className="lm-field lm-skin-cfield">
      <label htmlFor={id}>{t(theme === "light" ? "skin.colour.light" : "skin.colour.dark")}</label>
      <span className="lm-skin-cbox" data-invalid={invalid || undefined}>
        <Swatch fill={invalid ? null : shown} words={tokens[on] ?? "#000000"} />
        <input id={id} className="lm-input-mono" dir="ltr" value={value} maxLength={9} spellCheck={false} autoComplete="off" placeholder={t("skin.colour.placeholder", { hex: own })} aria-invalid={invalid} aria-describedby={msg === null ? undefined : `${id}-msg`} onChange={(e) => onChange(e.target.value)} />
      </span>
      {msg === null ? null : (
        <span id={`${id}-msg`} className={`lm-skin-cmsg lm-skin-cmsg--${msg.tone}`}>
          <Icon size={13} aria-hidden="true" />
          <span>{msg.body}</span>
        </span>
      )}
    </div>
  );
}

/** Up and down for one row of an ordered list, from the keyboard too: the focus follows the row. */
function MoveButtons({ name, first, last, onMove, idBase }: { name: string; first: boolean; last: boolean; onMove: (by: -1 | 1) => void; idBase: string }) {
  const t = useDeskT();
  return (
    <>
      <button type="button" id={`${idBase}-up`} className="lm-btn lm-skin-icon" disabled={first} aria-label={t("skin.moveUp", { name })} onClick={() => onMove(-1)}>
        <ArrowUp size={14} aria-hidden="true" />
      </button>
      <button type="button" id={`${idBase}-down`} className="lm-btn lm-skin-icon" disabled={last} aria-label={t("skin.moveDown", { name })} onClick={() => onMove(1)}>
        <ArrowDown size={14} aria-hidden="true" />
      </button>
    </>
  );
}

function moved<T>(list: readonly T[], i: number, by: -1 | 1): T[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return [...list];
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
}

/** After a move, the focus follows the pressed button to the row's new place (or its other button at an end). */
function useFocusAfterMove(): (id: string, fallback: string) => void {
  const pending = useRef<[string, string] | null>(null);
  useEffect(() => {
    if (pending.current === null) return;
    const [id, fallback] = pending.current;
    pending.current = null;
    const el = document.getElementById(id) as HTMLButtonElement | null;
    (el !== null && !el.disabled ? el : document.getElementById(fallback))?.focus();
  });
  return (id, fallback) => {
    pending.current = [id, fallback];
  };
}

export function SkinTab({ settings }: { settings: Row }) {
  const t = useDeskT();
  const faceName = useFaceName();
  const { door } = useEnv();
  const { busy, run } = useRun();
  const focusAfter = useFocusAfterMove();
  const columns = useMemo(() => takes(settings), [settings]);
  const saved = useMemo(() => draftOf(settings), [settings]);
  const savedKey = JSON.stringify(saved);
  const [state, setState] = useState<{ base: SkinDraft; draft: SkinDraft }>({ base: saved, draft: saved });
  // A fresh read: the draft follows it while nothing is unsaved, and keeps the owner's changes otherwise.
  useEffect(() => {
    setState((prev) => (changedParts(prev.draft, prev.base).length === 0 ? { base: saved, draft: saved } : { base: saved, draft: prev.draft }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey]);
  const { draft, base } = state;
  const live = useRef({ draft, base });
  live.current = { draft, base };

  const [pkg, setPkg] = useState<{ name: string; server: boolean } | null>(null);
  const actions = useSystemActions();
  useEffect(() => {
    let on = true;
    void door.skinPackage?.().then((worn) => on && setPkg(worn));
    return () => {
      on = false;
    };
  }, [door]);

  const makeLive = async (): Promise<boolean> => {
    const { draft: d, base: b } = live.current;
    if (hasProblems(problemsOf(d))) return false;
    const values = saveOf(d, b, columns);
    if (Object.keys(values).length === 0) return true;
    return run(async (dd) => {
      await dd.saveSettings(settings, values);
      return t("skin.saved");
    });
  };
  const makeLiveRef = useRef(makeLive);
  makeLiveRef.current = makeLive;

  // ── Preview: a tab of the guest pages this pane opened, answered through the kit's handshake ──
  const customerAt = door.customerAddress?.() ?? null;
  const host = useRef<PreviewHost | null>(null);
  const [nonce, setNonce] = useState<string | null>(null);
  useEffect(() => {
    if (customerAt === null) return;
    const shopOrigin = new URL(customerAt, window.location.href).origin;
    const made = createPreviewHost(PREVIEW_SHAPE, { shopOrigin, values: () => previewOf(live.current.draft, columns), makeLive: () => makeLiveRef.current() });
    host.current = made;
    setNonce(made.issue());
    return () => {
      made.stop();
      host.current = null;
    };
  }, [customerAt, columns]);
  // An open preview follows the owner's changes.
  useEffect(() => host.current?.push(), [draft]);

  if (!columns.has("skin")) {
    return (
      <section className="lm-card lm-pad lm-stack-col">
        <p className="lm-hint">{t("skin.update")}</p>
      </section>
    );
  }

  const set = (patch: Partial<SkinDraft>) => setState((prev) => ({ ...prev, draft: { ...prev.draft, ...patch } }));
  const changed = changedParts(draft, base);
  const problems = problemsOf(draft);
  const cantSave = hasProblems(problems);
  const held = holdOwnerTheme(LOOKS[draft.skin], ownerOf(draft), { faces: FACE_CATALOGUE });
  const studioName = typeof settings["studio_name"] === "string" && settings["studio_name"].trim() !== "" ? settings["studio_name"] : t("skin.name.studio");
  const has = (column: string) => columns.has(column);

  const bad = [
    ...problems.colours.map((p) => t("skin.problem.colour", { name: t(COLOUR_NAME[p.colour]), theme: t(p.theme === "light" ? "skin.theme.light" : "skin.theme.dark") })),
    ...(problems.annAddress ? [t("skin.ann.addressLabel")] : []),
    ...(problems.annLabel ? [t("skin.ann.label")] : []),
    ...(problems.links.length > 0 ? [t("skin.footer.links")] : []),
  ];
  const barLine = cantSave ? t("skin.bar.problems", { what: bad.join(", ") }) : changed.length > 0 ? t("skin.bar.changes", { count: changed.length }, changed.length) : t("skin.bar.live");
  const BarIcon = cantSave ? CircleAlert : changed.length > 0 ? Pencil : CircleCheck;
  const faceOptions = (use: "heading" | "text") => LOOKS[draft.skin].faces[use];
  const sampleStack = (use: "heading" | "text") => FACE_CATALOGUE[(use === "heading" ? held.faces.heading : held.faces.text) ?? faceOptions(use)[0]!]!.stack;

  return (
    <div className="lm-stack-col lm-skin">
      <p className="lm-hint">{t("skin.lead")}</p>

      <div className="lm-skin-bar" data-tone={cantSave ? "danger" : changed.length > 0 ? "accent" : "pos"}>
        <p className="lm-skin-bar-line" id="lm-skin-bar-line" role="status">
          <BarIcon size={16} aria-hidden="true" />
          <span>{barLine}</span>
        </p>
        {door.previewHere !== undefined ? (
          <button type="button" className="lm-btn" onClick={() => door.previewHere?.(previewOf(draft, columns), () => makeLiveRef.current())}>
            <ExternalLink size={14} aria-hidden="true" />
            {t("skin.preview")}
          </button>
        ) : customerAt !== null && nonce !== null ? (
          // A link, not `noopener`: the tab asks this window, its opener, for the values; the number is spent once.
          <a
            className="lm-btn"
            href={`${customerAt}#look-preview=${nonce}`}
            target="_blank"
            rel="opener"
            onClick={() => {
              // A fresh number for the next tab, once this one is on its way.
              setTimeout(() => setNonce(host.current?.issue() ?? null), 0);
            }}
          >
            <ExternalLink size={14} aria-hidden="true" />
            {t("skin.preview")}
          </a>
        ) : null}
        <button type="button" className="lm-btn lm-btn--primary" disabled={busy || changed.length === 0 || cantSave} aria-describedby="lm-skin-bar-line" onClick={() => void makeLive()}>
          {t("skin.makeLive")}
        </button>
      </div>

      {/* ── the skin ── */}
      <section className="lm-card lm-pad lm-stack-col" aria-labelledby="lm-skin-pick-h">
        <div>
          <h2 id="lm-skin-pick-h">{t("skin.pick.title")}</h2>
          <p className="lm-hint">{t("skin.pick.help")}</p>
        </div>
        <div role="radiogroup" aria-labelledby="lm-skin-pick-h" className="lm-skin-thumbs">
          {SKIN_IDS.map((skin) => (
            <Thumb key={skin} skin={skin} draft={draft} name={studioName} onPick={() => setState((prev) => ({ ...prev, draft: withSkin(prev.draft, skin) }))} />
          ))}
        </div>
        {pkg === null ? null : (
          <p className="lm-skin-note" data-skin-package={pkg.server ? "server" : "worn"}>
            <Package size={16} aria-hidden="true" />
            <span>
              {t(pkg.server ? "skin.packageServer" : "skin.package", { name: pkg.name })}
              {actions.includes("manifests.manage") ? (
                <>
                  {" "}
                  <a className="lm-link" href={STUDIO_SKINS} target="_blank" rel="noopener">
                    {t("skin.packageStudio")}
                  </a>
                </>
              ) : null}
            </span>
          </p>
        )}
      </section>

      {/* ── the colours ── */}
      {COLOURS.some((c) => has(COLOUR_COLUMNS[c].light)) ? (
        <section className="lm-card lm-pad lm-stack-col" aria-labelledby="lm-skin-col-h">
          <div>
            <h2 id="lm-skin-col-h">{t("skin.colour.title")}</h2>
            <p className="lm-hint">{t("skin.colour.help")}</p>
          </div>
          {COLOURS.filter((c) => has(COLOUR_COLUMNS[c].light)).map((colour) => (
            <div key={colour} className="lm-skin-crow" role="group" aria-labelledby={`lm-skin-c-${colour}`}>
              <div>
                <div className="lm-skin-cname" id={`lm-skin-c-${colour}`}>
                  {t(COLOUR_NAME[colour])}
                </div>
                <div className="lm-hint">{t(COLOUR_HELP[colour])}</div>
              </div>
              {(["light", "dark"] as const)
                .filter((theme) => has(COLOUR_COLUMNS[colour][theme]))
                .map((theme) => (
                  <ColourField key={theme} colour={colour} theme={theme} value={draft.colours[colour][theme]} held={held} skin={draft.skin} onChange={(v) => set({ colours: { ...draft.colours, [colour]: { ...draft.colours[colour], [theme]: v } } })} />
                ))}
            </div>
          ))}
        </section>
      ) : null}

      {/* ── the faces and the corners ── */}
      {has("heading_face") || has("shape") ? (
        <section className="lm-card lm-pad lm-stack-col" aria-labelledby="lm-skin-type-h">
          <h2 id="lm-skin-type-h">{t("skin.type.title")}</h2>
          {has("heading_face") && has("text_face") ? (
            <div className="lm-skin-grid">
              {(["heading", "text"] as const).map((use) => (
                <div key={use} className="lm-field">
                  <label htmlFor={`lm-skin-face-${use}`}>{t(use === "heading" ? "skin.type.heading" : "skin.type.text")}</label>
                  <select id={`lm-skin-face-${use}`} value={use === "heading" ? draft.headingFace : draft.textFace} onChange={(e) => set(use === "heading" ? { headingFace: e.target.value } : { textFace: e.target.value })}>
                    <option value="">{t("skin.type.own", { face: faceName(faceOptions(use)[0]!) })}</option>
                    {faceOptions(use)
                      .slice(1)
                      .map((face) => (
                        <option key={face} value={face}>
                          {faceName(face)}
                        </option>
                      ))}
                  </select>
                  <span className={`lm-skin-sample${use === "heading" ? " is-heading" : ""}`} style={{ fontFamily: sampleStack(use) }}>
                    {t(use === "heading" ? "skin.type.sampleHeading" : "skin.type.sampleText")}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          {has("shape") ? (
            <fieldset className="lm-fieldset lm-skin-corners">
              <legend>{t("skin.shape.title")}</legend>
              <div className="lm-skin-corner-list">
                {(["", ...SHAPES] as const).map((shape) => (
                  <label key={shape || "own"} className="lm-skin-corner" data-checked={draft.shape === shape || undefined}>
                    <input type="radio" name="lm-skin-shape" className="lm-skin-radio" checked={draft.shape === shape} onChange={() => set({ shape })} />
                    <svg className="lm-skin-corner-mark" viewBox="0 0 28 20" aria-hidden="true" focusable="false">
                      <rect x="1" y="1" width="26" height="18" rx={Math.min(9, (shape === "" ? ownRadius(draft.skin) : RADIUS[shape]!) * 0.8)} />
                    </svg>
                    {shape === "" ? t("skin.shape.own") : t(SHAPE_NAME[shape])}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
        </section>
      ) : null}

      {/* ── the home page's sections ── */}
      {has("home_sections") ? (
        <section className="lm-card lm-pad lm-stack-col" aria-labelledby="lm-skin-sec-h">
          <div>
            <h2 id="lm-skin-sec-h">{t("skin.home.title")}</h2>
            <p className="lm-hint">{t("skin.home.help")}</p>
          </div>
          <ol className="lm-skin-list" aria-labelledby="lm-skin-sec-h">
            {draft.sections.map((row, i) => {
              const name = t(SECTION_NAME[row.section]);
              const idBase = `lm-skin-sec-${row.section}`;
              return (
                <li key={row.section} className="lm-skin-item">
                  <span className="lm-skin-n" aria-hidden="true">
                    {String(i + 1)}
                  </span>
                  <span id={`${idBase}-name`} className="lm-skin-item-name" data-off={!row.shown || undefined}>
                    {name}
                  </span>
                  <MoveButtons
                    name={name}
                    idBase={idBase}
                    first={i === 0}
                    last={i === draft.sections.length - 1}
                    onMove={(by) => {
                      set({ sections: moved(draft.sections, i, by) });
                      focusAfter(`${idBase}-${by < 0 ? "up" : "down"}`, `${idBase}-${by < 0 ? "down" : "up"}`);
                    }}
                  />
                  <Switch on={row.shown} labelledBy={`${idBase}-name`} onChange={(shown) => set({ sections: draft.sections.map((s, j) => (j === i ? { ...s, shown } : s)) })} />
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      {/* ── the announcement ── */}
      {has("announcement_text") ? (
        <section className="lm-card lm-pad lm-stack-col" aria-labelledby="lm-skin-ann-h">
          <div className="lm-switch-row">
            <span>
              <strong id="lm-skin-ann-h">{t("skin.ann.title")}</strong>
              <small>{t("skin.ann.help")}</small>
            </span>
            {has("announcement_on") ? <Switch on={draft.annOn} labelledBy="lm-skin-ann-h" onChange={(annOn) => set({ annOn })} /> : null}
          </div>
          <div className="lm-field">
            <label htmlFor="lm-skin-ann-text">{t("skin.ann.text")}</label>
            <input id="lm-skin-ann-text" dir="auto" maxLength={MAX.announcementText} value={draft.annText} disabled={!draft.annOn} onChange={(e) => set({ annText: e.target.value })} />
          </div>
          {has("announcement_link") ? (
            <div className="lm-skin-grid">
              <div className="lm-field">
                <label htmlFor="lm-skin-ann-link">{t("skin.ann.link")}</label>
                <select id="lm-skin-ann-link" value={draft.annLinkKind} disabled={!draft.annOn} onChange={(e) => set({ annLinkKind: e.target.value })}>
                  <option value="">{t("skin.ann.noLink")}</option>
                  {ANNOUNCEMENT_ROUTES.map((route) => (
                    <option key={route} value={route}>
                      {t(PAGE_NAME[route])}
                    </option>
                  ))}
                  <option value="address">{t("skin.ann.address")}</option>
                </select>
              </div>
              {draft.annLinkKind === "address" ? (
                <div className="lm-field">
                  <label htmlFor="lm-skin-ann-address">{t("skin.ann.addressLabel")}</label>
                  <input id="lm-skin-ann-address" className="lm-input-mono" dir="ltr" maxLength={MAX.announcementLink} placeholder="https://" value={draft.annAddress} disabled={!draft.annOn} aria-invalid={problems.annAddress} aria-describedby="lm-skin-ann-address-help" onChange={(e) => set({ annAddress: e.target.value })} />
                  <span id="lm-skin-ann-address-help" className={problems.annAddress ? "lm-err" : "lm-hint"}>
                    {t(problems.annAddress ? "skin.ann.addressBad" : "skin.ann.addressHelp")}
                  </span>
                </div>
              ) : null}
              {draft.annLinkKind !== "" && has("announcement_link_label") ? (
                <div className="lm-field">
                  <label htmlFor="lm-skin-ann-label">{t("skin.ann.label")}</label>
                  <input id="lm-skin-ann-label" dir="auto" maxLength={MAX.announcementLabel} value={draft.annLabel} disabled={!draft.annOn} aria-invalid={problems.annLabel} aria-describedby={problems.annLabel ? "lm-skin-ann-label-err" : undefined} onChange={(e) => set({ annLabel: e.target.value })} />
                  {problems.annLabel ? (
                    <span id="lm-skin-ann-label-err" className="lm-err">
                      {t("skin.ann.labelNeeded")}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* ── the footer ── */}
      {has("footer_contact") || has("footer_links") ? (
        <section className="lm-card lm-pad lm-stack-col" aria-labelledby="lm-skin-foot-h">
          <div>
            <h2 id="lm-skin-foot-h">{t("skin.footer.title")}</h2>
            <p className="lm-hint">{t("skin.footer.help")}</p>
          </div>
          <div className="lm-skin-grid">
            {has("footer_contact") ? (
              <div className="lm-stack-col lm-skin-tight" role="group" aria-labelledby="lm-skin-contact-h">
                <span className="lm-label" id="lm-skin-contact-h">
                  {t("skin.footer.contact")}
                </span>
                {draft.contact.map((line, i) => (
                  <div key={i} className="lm-skin-rowfield">
                    <input dir="auto" maxLength={MAX.contactLine} value={line} aria-label={t("skin.footer.contactLine", { n: String(i + 1) })} onChange={(e) => set({ contact: draft.contact.map((l, j) => (j === i ? e.target.value : l)) })} />
                    <button type="button" className="lm-btn lm-skin-icon" aria-label={t("skin.footer.removeLine", { n: String(i + 1) })} onClick={() => set({ contact: draft.contact.filter((_, j) => j !== i) })}>
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {draft.contact.length < MAX.contactLines ? (
                  <button type="button" className="lm-btn lm-skin-add" onClick={() => set({ contact: [...draft.contact, ""] })}>
                    <Plus size={14} aria-hidden="true" />
                    {t("skin.footer.addLine")}
                  </button>
                ) : null}
              </div>
            ) : null}
            {has("footer_links") ? (
              <div className="lm-stack-col lm-skin-tight" role="group" aria-labelledby="lm-skin-links-h">
                <span className="lm-label" id="lm-skin-links-h">
                  {t("skin.footer.links")}
                </span>
                {draft.links.map((link, i) => {
                  const wrong = problems.links.includes(i);
                  return (
                    <div key={i} className="lm-stack-col lm-skin-tight">
                      <div className="lm-skin-rowfield">
                        <select className="lm-skin-network" value={link.network} aria-label={t("skin.footer.network", { n: String(i + 1) })} onChange={(e) => set({ links: draft.links.map((l, j) => (j === i ? { ...l, network: e.target.value } : l)) })}>
                          {[...NETWORKS, ...((NETWORKS as readonly string[]).includes(link.network) ? [] : [link.network])].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                        <input
                          className="lm-input-mono"
                          dir="ltr"
                          value={link.url}
                          maxLength={MAX.link}
                          placeholder="https://"
                          aria-label={t("skin.footer.address", { n: String(i + 1) })}
                          aria-invalid={wrong}
                          aria-describedby={wrong ? `lm-skin-link-${String(i)}-bad` : undefined}
                          onChange={(e) => set({ links: draft.links.map((l, j) => (j === i ? { ...l, url: e.target.value } : l)) })}
                        />
                        <button type="button" className="lm-btn lm-skin-icon" aria-label={t("skin.footer.removeLink", { n: String(i + 1) })} onClick={() => set({ links: draft.links.filter((_, j) => j !== i) })}>
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                      {wrong ? (
                        <span id={`lm-skin-link-${String(i)}-bad`} className="lm-err">
                          {t("skin.footer.linkBad")}
                        </span>
                      ) : null}
                    </div>
                  );
                })}
                {draft.links.length < MAX.links ? (
                  <button type="button" className="lm-btn lm-skin-add" onClick={() => set({ links: [...draft.links, { network: NETWORKS[0], url: "" }] })}>
                    <Plus size={14} aria-hidden="true" />
                    {t("skin.footer.addLink")}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
