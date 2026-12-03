/**
 * EVERY FACE THE APP SHIPS CARRIES ITS LICENCE TEXT, IN THE SOURCE AND IN THE BUILD.
 *
 * Manrope and JetBrains Mono are served from `public/fonts/` (`base.css`), never
 * from elsewhere, under the SIL Open Font License 1.1, which asks for its text
 * to go with every copy of the fonts. Each family's `OFL-<Family>.txt` sits
 * beside its files, and a build copies `public/` as it is, so the built output
 * holds them too: the sweep reads `dist/` when a build is there.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const FONTS = join(ROOT, "public/fonts");

/** Each family the app serves: its files' prefix and its licence text. */
const FAMILIES = [
  { family: "Manrope", files: "manrope-", licence: "OFL-Manrope.txt", copyright: "Copyright 2018 The Manrope Project Authors" },
  { family: "JetBrains Mono", files: "jetbrains-mono-", licence: "OFL-JetBrainsMono.txt", copyright: "Copyright 2020 The JetBrains Mono Project Authors" },
];

/** Each built-in skin's faces (`src/customer/skins/<id>/<id>.css`), served from `public/fonts/<id>/` with their licences. */
const SKIN_FAMILIES = [
  { dir: "soft", family: "Pacifico", files: "pacifico-", licence: "OFL-Pacifico.txt", copyright: "Copyright 2018 The Pacifico Project Authors" },
  { dir: "soft", family: "Nunito", files: "nunito-", licence: "OFL-Nunito.txt", copyright: "Copyright 2014 The Nunito Project Authors" },
  { dir: "soft", family: "Baloo Bhaijaan 2", files: "baloo-bhaijaan-2-", licence: "OFL-BalooBhaijaan2.txt", copyright: "Copyright" },
  { dir: "editorial", family: "Fraunces", files: "fraunces-", licence: "OFL-Fraunces.txt", copyright: "Copyright 2020 The Fraunces Project Authors" },
  { dir: "editorial", family: "Libre Franklin", files: "libre-franklin-", licence: "OFL-LibreFranklin.txt", copyright: "Copyright" },
  { dir: "editorial", family: "Markazi Text", files: "markazi-text-", licence: "OFL-MarkaziText.txt", copyright: "Copyright" },
  { dir: "arch", family: "Instrument Serif", files: "instrument-serif-", licence: "OFL-InstrumentSerif.txt", copyright: "Copyright 2022 The Instrument Serif Project Authors" },
  { dir: "arch", family: "Figtree", files: "figtree-", licence: "OFL-Figtree.txt", copyright: "Copyright 2022 The Figtree Project Authors" },
  { dir: "arch", family: "Readex Pro", files: "readex-pro-", licence: "OFL-ReadexPro.txt", copyright: "Copyright 2019 The Readex Pro Project Authors" },
];

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

describe("the faces' licence texts", () => {
  it("names a family for every face file shipped", () => {
    const faces = readdirSync(FONTS).filter((f) => f.endsWith(".woff2"));
    expect(faces.length).toBeGreaterThan(0);
    expect(faces.filter((f) => !FAMILIES.some((x) => f.startsWith(x.files)))).toEqual([]);
  });

  for (const f of FAMILIES) {
    it(`ships ${f.licence}: the family's copyright and the whole SIL Open Font License 1.1`, () => {
      const text = readFileSync(join(FONTS, f.licence), "utf8");
      expect(text.startsWith(f.copyright)).toBe(true);
      expect(text).toContain("SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007");
      expect(text).toContain("THE FONT SOFTWARE IS PROVIDED \"AS IS\"");
    });
  }

  it("serves every @font-face family from the app's own files", () => {
    const css = readFileSync(join(ROOT, "src/styles/base.css"), "utf8");
    const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => ({ family: /font-family:\s*"([^"]+)"/.exec(m[1]!)?.[1], src: /url\("([^"]+)"\)/.exec(m[1]!)?.[1] }));
    expect(faces.length).toBeGreaterThan(0);
    for (const face of faces) {
      expect(FAMILIES.map((x) => x.family), face.family).toContain(face.family);
      expect(face.src, face.family).toMatch(/^\/fonts\/[a-z-]+\.woff2$/);
      expect(existsSync(join(ROOT, "public", face.src!)), face.src).toBe(true);
    }
  });
});

describe("the built-in skins' faces", () => {
  for (const dir of ["soft", "editorial", "arch"]) {
    it(`names a family for every face file in fonts/${dir}/`, () => {
      const faces = readdirSync(join(FONTS, dir)).filter((f) => f.endsWith(".woff2"));
      expect(faces.length).toBeGreaterThan(0);
      expect(faces.filter((f) => !SKIN_FAMILIES.some((x) => x.dir === dir && f.startsWith(x.files)))).toEqual([]);
    });
  }

  for (const f of SKIN_FAMILIES) {
    it(`ships ${f.dir}/${f.licence}: the family's copyright and the whole SIL Open Font License 1.1`, () => {
      const text = readFileSync(join(FONTS, f.dir, f.licence), "utf8");
      expect(text.startsWith(f.copyright)).toBe(true);
      expect(text).toContain("SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007");
      expect(text).toContain("THE FONT SOFTWARE IS PROVIDED \"AS IS\"");
    });
  }

  it("serves every @font-face family of a skin from its own folder", () => {
    for (const dir of ["soft", "editorial", "arch"]) {
      const css = readFileSync(join(ROOT, `src/customer/skins/${dir}/${dir}.css`), "utf8");
      const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => ({ family: /font-family:\s*"([^"]+)"/.exec(m[1]!)?.[1], src: /url\("([^"]+)"\)/.exec(m[1]!)?.[1] }));
      expect(faces.length, dir).toBeGreaterThan(0);
      for (const face of faces) {
        expect(SKIN_FAMILIES.filter((x) => x.dir === dir).map((x) => x.family), face.family).toContain(face.family);
        expect(face.src, face.family).toMatch(new RegExp(`^/fonts/${dir}/[a-z0-9-]+\\.woff2$`));
        expect(existsSync(join(ROOT, "public", face.src!)), face.src).toBe(true);
      }
    }
  });
});

describe("the build's output", () => {
  const dists = ["dist", "dist-surface"].map((d) => join(ROOT, d)).filter((d) => existsSync(d));
  it.skipIf(dists.length === 0)("carries each face's licence text beside it, in every build there is", () => {
    for (const dist of dists) {
      const files = walk(dist).map((f) => relative(dist, f));
      const faces = files.filter((f) => f.endsWith(".woff2"));
      for (const face of faces) {
        const family = [...FAMILIES, ...SKIN_FAMILIES].find((x) => face.split("/").pop()!.startsWith(x.files));
        expect(family, `${dist}: ${face} has no family`).toBeDefined();
        const dir = face.includes("/") ? face.slice(0, face.lastIndexOf("/") + 1) : "";
        expect(files, `${dist}: ${face} ships without ${family!.licence}`).toContain(`${dir}${family!.licence}`);
      }
    }
  });
});
