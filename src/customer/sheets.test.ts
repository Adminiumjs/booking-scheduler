/**
 * THE GUEST'S PAGES READ THEIR SHAPE, TYPE AND COLOUR FROM TOKENS.
 *
 * The customer side is on the shared token set, so a skin, a built-in look and
 * later the owner's theme can move it by setting tokens: every radius, type
 * size, weight, face and colour in the customer sheet and in the customer
 * screens' inline styles reads one. A literal typed in is a part of the look no
 * token reaches, and the next skin would draw beside it. This fails on one.
 *
 * Allowed without a token: `0`, `50%` (a circle), `inherit`, `transparent` and
 * `currentColor`; a size or a corner written as a step and an offset
 * (`calc(var(--text-sm) + 0.5px)`, `calc(var(--radius-card) + 4px)`): Studio
 * draws half-pixel sizes and many corners near each step, and the sheets keep
 * every one as it was while following the step a skin sets; a size `clamp()`ed
 * between two of those. `src/customer/tokens.css` is where the values live, so
 * it is not scanned. `src/styles/base.css` is the desk's base (the customer
 * pages take only its reset and font files) and is not the customer's sheet.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
/** Each built-in skin's folder (`src/customer/skins/<id>/`): its sheet is scanned; its `tokens.css` is where its values live. */
const SKIN_DIRS = readdirSync(join(ROOT, "src/customer/skins"), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => `src/customer/skins/${d.name}`);
const SHEETS = [
  ...readdirSync(join(ROOT, "src/customer"))
    .filter((f) => f.endsWith(".css") && f !== "tokens.css")
    .map((f) => `src/customer/${f}`),
  ...SKIN_DIRS.flatMap((dir) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith(".css") && f !== "tokens.css").map((f) => `${dir}/${f}`)),
];
const SCREENS = [
  ...readdirSync(join(ROOT, "src/customer")).filter((f) => f.endsWith(".tsx")).map((f) => `src/customer/${f}`),
  ...readdirSync(join(ROOT, "src/customer/screens")).filter((f) => f.endsWith(".tsx")).map((f) => `src/customer/screens/${f}`),
  ...readdirSync(join(ROOT, "src/customer/skin")).filter((f) => f.endsWith(".tsx")).map((f) => `src/customer/skin/${f}`),
  ...readdirSync(join(ROOT, "src/customer/skins")).filter((f) => f.endsWith(".tsx")).map((f) => `src/customer/skins/${f}`),
  ...SKIN_DIRS.flatMap((dir) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith(".tsx")).map((f) => `${dir}/${f}`)),
];

interface Allowed {
  file: string;
  prop: string;
  value: string;
  why: string;
}

/** Every literal the sheets may keep, each with why. Never widen one to let a new value through. */
const ALLOWED: Allowed[] = [
  {
    file: "src/customer/skins/editorial/editorial.css",
    prop: "font-size",
    value: "clamp(calc(var(--text-4xl) * 1.5), 8cqi, calc(var(--text-4xl) * 3.2))",
    why: "Editorial's colophon: the studio's name across the footer, which the comp draws at 108 px wide and 52 px on a phone, a magazine's masthead beyond the scale's last step; written on that step so a scale still moves it (Maker Shop's Editorial keeps the same)",
  },
];

const STEP = {
  radius: "--radius-(?:card|control|chip|pill)",
  size: "--text-(?:2xs|xs|sm|md|base|lg|xl|2xl|3xl|4xl)",
};
const exact = (step: string) => new RegExp(`^var\\(${step}\\)$`);
/** A step and an offset of at most `max` px, in halves. */
const offset = (step: string, max: number) => (v: string) => {
  const m = new RegExp(`^calc\\(var\\(${step}\\) [+-] (\\d+(?:\\.5)?)px\\)$`).exec(v);
  return m !== null && Number(m[1]) <= max;
};
const TOKEN = {
  radius: (v: string) => exact(STEP.radius).test(v) || offset(STEP.radius, 8)(v),
  size: (v: string) => exact(STEP.size).test(v) || offset(STEP.size, 6)(v) || /^var\(--lm-hero-(min|max)\)$/.test(v),
  weight: (v: string) => /^var\(--weight-(normal|medium|semibold|bold|heavy)\)$/.test(v),
  face: (v: string) => /^var\(--(font-display|font-heading|font-text|font-mono|app-font-text|app-font-mono)\)$/.test(v),
};
const FREE = new Set(["0", "50%", "inherit"]);

/** A clamp between two allowed sizes, with a container or viewport share between them. */
function sizeClamp(v: string): boolean {
  const m = /^clamp\((.+), ([\d.]+(?:cqi|vw)), (.+)\)$/.exec(v);
  return m !== null && TOKEN.size(m[1]!) && TOKEN.size(m[3]!);
}

/** A colour written out: a hex, a colour function, or a colour's name. */
const NAMED =
  "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen".split(" ");
const COLOUR = new RegExp(`#[0-9a-f]{3,8}\\b|\\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\\(|(^|[\\s,(])(${NAMED.join("|")})(?=$|[\\s,);])`, "i");

interface Declaration {
  file: string;
  selector: string;
  prop: string;
  value: string;
}

/** Every declaration in a sheet, comments out, `@font-face` and `@import` skipped. */
function declarations(file: string): Declaration[] {
  const css = readFileSync(join(ROOT, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Declaration[] = [];
  for (const block of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = block[1]!.trim().split("\n").at(-1)!.trim();
    if (selector.startsWith("@font-face")) continue;
    for (const d of block[2]!.matchAll(/([\w-]+)\s*:\s*([^;]+?)\s*(?:!important)?\s*(?:;|$)/g)) out.push({ file, selector, prop: d[1]!, value: d[2]!.replace(/\s+/g, " ").trim() });
  }
  return out;
}

/** The style props an inline style may set that this guard reads, as CSS names. */
const INLINE: Record<string, string> = {
  fontSize: "font-size",
  fontWeight: "font-weight",
  fontFamily: "font-family",
  borderRadius: "border-radius",
  color: "color",
  background: "background",
  backgroundColor: "background-color",
  border: "border",
  borderColor: "border-color",
  boxShadow: "box-shadow",
  outline: "outline",
};

/** Every inline style declaration of those props in a screen: `fontSize: 13` is the number 13, `fontSize: "var(…)"` the string. */
function inline(file: string): Declaration[] {
  const src = readFileSync(join(ROOT, file), "utf8");
  const out: Declaration[] = [];
  for (const m of src.matchAll(/\b(fontSize|fontWeight|fontFamily|borderRadius|color|background|backgroundColor|border|borderColor|boxShadow|outline)\s*:\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`|[\d.]+)/g)) {
    const raw = m[2]!;
    const value = /^["'`]/.test(raw) ? raw.slice(1, -1) : `${raw}${m[1] === "fontWeight" ? "" : "px"}`;
    out.push({ file, selector: "style", prop: INLINE[m[1]!]!, value: value.replace(/\s+/g, " ").trim() });
  }
  return out;
}

/** A value's words at the top level: a space inside parentheses does not split. */
function words(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let word = "";
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === " " && depth === 0) {
      if (word !== "") out.push(word);
      word = "";
    } else word += ch;
  }
  return word === "" ? out : [...out, word];
}

const allowed = (d: Declaration) => ALLOWED.some((a) => (a.file === "*" || a.file === d.file) && a.prop === d.prop && a.value === d.value);

/** What is wrong with a declaration, or null when it reads its token. */
function problem(d: Declaration): string | null {
  if (allowed(d)) return null;
  const { prop, value } = d;
  // The contract button's own tokens, which the kit's guard reads (a size sets its corner): on tokens too.
  if (prop === "--app-contract-radius") return TOKEN.radius(value) ? null : "the contract button's corner not on --radius-*";
  if (/^--app-contract-(bg|fg|edge|ring)$/.test(prop)) return COLOUR.test(value) ? "a colour not on a token" : null;
  if (prop.startsWith("--")) return "a custom property: give it its value in src/customer/tokens.css";
  if (prop === "border-radius") return words(value).every((v) => FREE.has(v) || TOKEN.radius(v)) ? null : "a radius not on --radius-*";
  if (prop.endsWith("radius")) return "a radius longhand: write border-radius on --radius-*";
  if (prop === "font-size") return FREE.has(value) || TOKEN.size(value) || sizeClamp(value) ? null : "a size not on --text-*";
  if (prop === "font-weight") return FREE.has(value) || TOKEN.weight(value) ? null : "a weight not on --weight-*";
  if (prop === "font-family") return FREE.has(value) || TOKEN.face(value) ? null : "a face not on --font-* or --app-font-*";
  if (prop === "font") return value === "inherit" ? null : "the font shorthand: set its parts on tokens";
  if (COLOUR.test(value)) return "a colour not on a token";
  return null;
}

const list = (ds: Declaration[]) =>
  ds
    .map((d) => ({ d, why: problem(d) }))
    .filter((x) => x.why !== null)
    .map(({ d, why }) => `${d.selector} { ${d.prop}: ${d.value} } — ${why}`);

describe("the customer sheet", () => {
  it("is scanned", () => {
    expect(SHEETS).toEqual(expect.arrayContaining(["src/customer/customer.css", "src/customer/skins/soft/soft.css", "src/customer/skins/editorial/editorial.css", "src/customer/skins/arch/arch.css"]));
  });
  for (const file of SHEETS) {
    it(`${file} reads every radius, size, weight, face and colour from a token`, () => {
      expect(list(declarations(file))).toEqual([]);
    });
  }
});

describe("the customer screens' inline styles", () => {
  it("are scanned", () => {
    expect(SCREENS).toEqual(expect.arrayContaining(["src/customer/Shell.tsx", "src/customer/screens/Book.tsx", "src/customer/skin/studio.tsx", "src/customer/skin/hosts.tsx", "src/customer/skins/arch/index.tsx"]));
    expect(SCREENS.flatMap(inline).length).toBeGreaterThan(100);
  });
  for (const file of SCREENS) {
    it(`${file} reads every radius, size, weight, face and colour from a token`, () => {
      expect(list(inline(file))).toEqual([]);
    });
  }
});

describe("the allow-list", () => {
  it("uses every allowed literal at least once, so a stale entry is deleted", () => {
    const all = [...SHEETS.flatMap(declarations), ...SCREENS.flatMap(inline)];
    expect(ALLOWED.filter((a) => !all.some((d) => (a.file === "*" || a.file === d.file) && a.prop === d.prop && a.value === d.value))).toEqual([]);
  });
});

describe("the guard itself", () => {
  const check = (prop: string, value: string) => problem({ file: "src/customer/x.css", selector: ".x", prop, value });
  it("catches each kind of literal", () => {
    expect(check("border-radius", "12px")).not.toBeNull();
    expect(check("border-radius", "var(--radius-card) 4px")).not.toBeNull();
    expect(check("border-radius", "calc(var(--radius-card) + 12px)")).not.toBeNull();
    expect(check("border-top-left-radius", "var(--radius-card)")).not.toBeNull();
    expect(check("font-size", "13.5px")).not.toBeNull();
    expect(check("font-size", "clamp(18px, 2vw, var(--text-xl))")).not.toBeNull();
    expect(check("font-size", "calc(var(--text-xl) + 8px)")).not.toBeNull();
    expect(check("font-size", "calc(var(--radius-card) + 1px)")).not.toBeNull();
    expect(check("font-weight", "700")).not.toBeNull();
    expect(check("font-family", "Manrope, sans-serif")).not.toBeNull();
    expect(check("font", "600 13px Manrope")).not.toBeNull();
    expect(check("color", "#fff")).not.toBeNull();
    expect(check("background", "linear-gradient(white, var(--bg))")).not.toBeNull();
    expect(check("box-shadow", "0 1px 2px rgba(0, 0, 0, 0.4)")).not.toBeNull();
    expect(check("--tint", "#8b9096")).not.toBeNull();
    expect(check("--tint", "var(--accent)")).not.toBeNull();
    expect(check("--app-contract-radius", "13px")).not.toBeNull();
    expect(check("--app-contract-bg", "#007167")).not.toBeNull();
  });
  it("lets the tokens and the free values through", () => {
    expect(check("border-radius", "var(--radius-card) var(--radius-card) 0 0")).toBeNull();
    expect(check("border-radius", "calc(var(--radius-card) - 4px)")).toBeNull();
    expect(check("border-radius", "50%")).toBeNull();
    expect(check("font-size", "clamp(var(--text-2xl), 3.4cqi, calc(var(--text-3xl) + 2px))")).toBeNull();
    expect(check("font-weight", "var(--weight-heavy)")).toBeNull();
    expect(check("font-family", "var(--font-mono)")).toBeNull();
    expect(check("font-size", "calc(var(--text-sm) + 0.5px)")).toBeNull();
    expect(check("color", "color-mix(in srgb, var(--tint, var(--accent)) 72%, var(--fg))")).toBeNull();
    expect(check("border", "1px solid transparent")).toBeNull();
    expect(check("white-space", "nowrap")).toBeNull();
    expect(check("--app-contract-radius", "calc(var(--radius-control) + 2px)")).toBeNull();
  });
  it("reads an inline style's number as the px or the weight React draws", () => {
    const file = "src/customer/skin/studio.tsx";
    const found = inline(file);
    expect(found.length).toBeGreaterThan(10);
    expect(found.every((d) => !/^\d/.test(d.value) || d.prop !== "font-size")).toBe(true);
  });
});
