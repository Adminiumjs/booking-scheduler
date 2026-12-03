/**
 * WHAT THE THEME LAYER KNOWS OF EACH BUILT-IN SKIN, AS PLAIN DATA: its
 * colours in each theme (the grounds an owner's colour is held to, every text
 * token drawn on them, its accents and their words), its own accent, and the
 * faces an owner may choose over it for headings and for text. No drawing and
 * no stylesheet: the guest pages (`../brand.ts`) and the desk's skin pane
 * (`src/desk/screens/Skin.tsx`) read the same values, so the "Shown as" an
 * owner reads is what a guest sees. Each skin's `tokens.test.ts` holds its
 * colours equal to its `tokens.css`.
 *
 * THE FACES. A skin offers its own faces (the ones its sheet serves, so a
 * chosen face is always loaded while it is worn), Manrope (the page's own,
 * always served) and three stacks every device has. A script face (Pacifico)
 * is only ever a heading; Instrument Serif, a display face with one weight, is
 * only ever a heading too. The first of each list is the skin's own.
 */
import type { FaceCatalogue, HoldLook } from "@adminiumjs/skin-kit";

/** The skins, Studio first: the default keeps its id and its name, Bookings' own (N5). */
export const SKIN_IDS = ["studio", "soft", "editorial", "arch"] as const;
export type SkinId = (typeof SKIN_IDS)[number];

export const isSkinId = (value: unknown): value is SkinId => typeof value === "string" && (SKIN_IDS as readonly string[]).includes(value);

/**
 * Every face a skin may offer, by the id the settings keep (`heading_face`, `text_face`): its stack as the skin's
 * `tokens.css` writes it (the Arabic face each skin loads beside it in the same stack), and whether it is a heading
 * face only.
 */
export const FACES = {
  manrope: { stack: '"Manrope", "IBM Plex Sans Arabic", "Noto Sans Arabic", system-ui, sans-serif', name: "Manrope" },
  system: { stack: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', name: null },
  serif: { stack: 'ui-serif, "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, Cambria, "Times New Roman", serif', name: null },
  rounded: { stack: 'ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, Manjari, "Arial Rounded MT", "Arial Rounded MT Bold", Calibri, sans-serif', name: null },
  nunito: { stack: '"Nunito", "Baloo Bhaijaan 2", ui-rounded, sans-serif', name: "Nunito" },
  pacifico: { stack: '"Pacifico", "Baloo Bhaijaan 2", ui-rounded, cursive', name: "Pacifico", script: true },
  fraunces: { stack: '"Fraunces", "Markazi Text", Georgia, serif', name: "Fraunces" },
  "libre-franklin": { stack: '"Libre Franklin", "Markazi Text", system-ui, sans-serif', name: "Libre Franklin" },
  "instrument-serif": { stack: '"Instrument Serif", "Readex Pro", Georgia, serif', name: "Instrument Serif", script: true },
  figtree: { stack: '"Figtree", "Readex Pro", system-ui, sans-serif', name: "Figtree" },
} as const satisfies Record<string, { stack: string; name: string | null; script?: boolean }>;
export type FaceId = keyof typeof FACES;
export const FACE_IDS = Object.keys(FACES) as FaceId[];
export const isFaceId = (value: unknown): value is FaceId => typeof value === "string" && Object.hasOwn(FACES, value);

/** The catalogue as the skin kit reads it (`holdOwnerTheme`'s `faces`, `allowedFace`). */
export const FACE_CATALOGUE: FaceCatalogue = Object.fromEntries(
  FACE_IDS.map((id) => {
    const face: { stack: string; script?: boolean } = FACES[id];
    return [id, face.script === true ? { stack: face.stack, script: true } : { stack: face.stack }];
  }),
);

/** The faces every skin offers besides its own: Manrope and the device's three. */
const SHARED_FACES = ["manrope", "system", "serif", "rounded"] as const satisfies readonly FaceId[];

/** A skin as the theme layer reads it, its faces by id. */
export interface SkinLook extends HoldLook {
  faces: { heading: readonly FaceId[]; text: readonly FaceId[] };
}

/** Studio's colours (`../tokens.css` over `src/styles/tokens.css`): `../tokens.test.ts` holds them equal. */
export const STUDIO_LOOK: SkinLook = {
  accent: { light: "#007167", dark: "#49bbae" },
  tokens: {
    light: { "--bg": "#f6f6f8", "--surface": "#ffffff", "--surface-2": "#fafafa", "--surface-3": "#f1f1f4", "--fg": "#191920", "--fg-muted": "#4a4a54", "--fg-subtle": "#5a5a65", "--pos": "#0b7956", "--warn": "#a45500", "--danger": "#c8263a", "--info": "#1c59e0", "--border-control": "#84848f", "--accent-fg": "#ffffff", "--accent-2": "#0f766e", "--accent-2-fg": "#ffffff" },
    dark: { "--bg": "#0a0a0d", "--surface": "#141419", "--surface-2": "#1a1a20", "--surface-3": "#24242c", "--fg": "#f4f4f6", "--fg-muted": "#b7b7c3", "--fg-subtle": "#a1a1ad", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff", "--border-control": "#7a7a86", "--accent-fg": "#0f0f14", "--accent-2": "#5eead4", "--accent-2-fg": "#0f0f14" },
  },
  faces: { heading: SHARED_FACES, text: SHARED_FACES },
};

/** Soft's colours (`soft/tokens.css`). */
export const SOFT_LOOK: SkinLook = {
  accent: { light: "#a83c62", dark: "#f4a9c3" },
  tokens: {
    light: { "--bg": "#fbf6f2", "--surface": "#ffffff", "--surface-2": "#fdf9f6", "--surface-3": "#f6ece6", "--fg": "#2b2131", "--fg-muted": "#584b5c", "--fg-subtle": "#66596a", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc", "--border-control": "#8e7870", "--accent-fg": "#ffffff", "--accent-2": "#dfeee4", "--accent-2-fg": "#244a37" },
    dark: { "--bg": "#16121a", "--surface": "#1f1a24", "--surface-2": "#26202c", "--surface-3": "#2f2836", "--fg": "#f7eff4", "--fg-muted": "#d2c4cd", "--fg-subtle": "#b8aab3", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff", "--border-control": "#8a7c8f", "--accent-fg": "#1d1219", "--accent-2": "#2a3b31", "--accent-2-fg": "#b9e3c9" },
  },
  faces: { heading: ["nunito", "pacifico", ...SHARED_FACES], text: ["nunito", ...SHARED_FACES] },
};

/** Editorial's colours (`editorial/tokens.css`). */
export const EDITORIAL_LOOK: SkinLook = {
  accent: { light: "#8a1d14", dark: "#f2a091" },
  tokens: {
    light: { "--bg": "#f4f0e8", "--surface": "#fbf9f4", "--surface-2": "#f7f3ec", "--surface-3": "#ebe5d9", "--fg": "#17150f", "--fg-muted": "#47423a", "--fg-subtle": "#57513f", "--pos": "#0a6b4c", "--warn": "#8c4a00", "--danger": "#b01e32", "--info": "#1a52cc", "--border-control": "#8c8270", "--accent-fg": "#ffffff", "--accent-2": "#1f3a5f", "--accent-2-fg": "#ffffff" },
    dark: { "--bg": "#12110e", "--surface": "#1a1915", "--surface-2": "#211f1a", "--surface-3": "#2b2822", "--fg": "#f2eee4", "--fg-muted": "#c8c1b2", "--fg-subtle": "#ada596", "--pos": "#3ecf8e", "--warn": "#e0a458", "--danger": "#ff6b6b", "--info": "#6ea8ff", "--border-control": "#8d8676", "--accent-fg": "#17150f", "--accent-2": "#a9c2e3", "--accent-2-fg": "#12110e" },
  },
  faces: { heading: ["fraunces", "libre-franklin", ...SHARED_FACES], text: ["libre-franklin", "fraunces", ...SHARED_FACES] },
};

/** Arch's colours (`arch/tokens.css`). */
export const ARCH_LOOK: SkinLook = {
  accent: { light: "#3e5c49", dark: "#a8c6ae" },
  tokens: {
    light: { "--bg": "#f3ede3", "--surface": "#fbf8f2", "--surface-2": "#f7f2e9", "--surface-3": "#ebe2d3", "--fg": "#29241d", "--fg-muted": "#4f483d", "--fg-subtle": "#5c5446", "--pos": "#2c6a44", "--warn": "#954521", "--danger": "#a8302a", "--info": "#2b5a8a", "--border-control": "#857660", "--accent-fg": "#fbf8f2", "--accent-2": "#d0835f", "--accent-2-fg": "#2a1810" },
    dark: { "--bg": "#191612", "--surface": "#211d18", "--surface-2": "#28231d", "--surface-3": "#322c24", "--fg": "#f3ece0", "--fg-muted": "#d0c5b3", "--fg-subtle": "#b4a891", "--pos": "#7fcf9a", "--warn": "#eba27c", "--danger": "#ff8a7a", "--info": "#8db8ea", "--border-control": "#958670", "--accent-fg": "#191612", "--accent-2": "#e09a78", "--accent-2-fg": "#191612" },
  },
  faces: { heading: ["instrument-serif", "figtree", ...SHARED_FACES], text: ["figtree", ...SHARED_FACES] },
};

export const LOOKS: Readonly<Record<SkinId, SkinLook>> = { studio: STUDIO_LOOK, soft: SOFT_LOOK, editorial: EDITORIAL_LOOK, arch: ARCH_LOOK };
