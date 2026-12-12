// SPDX-License-Identifier: AGPL-3.0-only
/**
 * CODEMOD (LAYOUT `templates`): WORDS WRITTEN AS FUNCTIONS OF A FEW FACTS.
 *
 * An app that writes a page's words as functions, one set per language, so
 * the page can say the business's own figures:
 *
 *   export const docWords = (tag) => SETS[tag];
 *   SETS["en-US"].policy = (f) => ({ title: "Cancellation policy", items: [[`Up to ${String(f.hours)} hours before`, "…"]] });
 *
 * Each function is called with its facts as holes (`{hours}`), and what it
 * returns is flattened into keys under the config's `prefix`: an object's
 * fields by name and an array's items by number (`docs.policy.items.0.0`).
 * The `add-ons` repo's `server-words.mjs` (shape `table`) reads a table of
 * such templates the same way.
 *
 * A fact that picks between two sentences (`f.hasDeposits ? "…" : "…"`) is a
 * switch: the config names its values (`switches: { hasDeposits: { true:
 * "deposits", false: "none" } }`), the function is called with each, and a
 * word that differs by it is written once per value (`….items.3.1.deposits`
 * and `….none`), for the page to choose.
 *
 * It never decides a word. These stop it:
 *   - a word that does more with a fact than put it in (counts with it, picks
 *     a plural by it): called with figures, it must say exactly its template
 *     with those figures in, so a word like that is left in code, and said so;
 *   - a word two switches change at once, or a set whose shape (which words
 *     it has) changes with a switch;
 *   - a value that is neither text nor a function, an object or an array of
 *     them.
 */
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { ENGLISH, LANGUAGES } from './folder.mjs';

/** Figures each hole is filled with to check a word is a template: zero, one, two, few, many and other in most languages. */
const FIGURES = [0, 1, 2, 3, 5, 11, 22, 101];

/** `{ a: { b: 'x' } }` → `{ 'p.a.b': 'x' }`; an array's items are numbered. */
export function flatten(value, prefix, out = {}) {
  if (typeof value === 'string') {
    out[prefix] = value;
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => flatten(item, `${prefix}.${String(index)}`, out));
    return out;
  }
  if (value === null || typeof value !== 'object') throw new Error(`"${prefix}" is ${value === null ? 'null' : typeof value}, not words.`);
  for (const [key, inner] of Object.entries(value)) flatten(inner, `${prefix}.${key}`, out);
  return out;
}

/** Every pairing of the switches' values: `[{ hasDeposits: true }, { hasDeposits: false }]`. */
function pairings(switches) {
  let out = [{}];
  for (const [name, labels] of Object.entries(switches)) {
    const values = Object.keys(labels).map((raw) => (raw === 'true' ? true : raw === 'false' ? false : raw));
    out = out.flatMap((so) => values.map((value) => ({ ...so, [name]: value })));
  }
  return out;
}

const fill = (template, facts) => template.replace(/\{(\w+)\}/g, (whole, name) => (name in facts ? String(facts[name]) : whole));

/**
 * One language's set, flattened: `{ key: text }`. Each function is called with
 * every pairing of the switches; a word the same in each is one key, a word
 * one switch changes is one key per value of it.
 */
function wordsOfSet(set, tag, { prefix, holes = [], switches = {} }) {
  const out = {};
  for (const [name, entry] of Object.entries(set)) {
    const at = `${prefix}.${name}`;
    if (typeof entry !== 'function') {
      flatten(entry, at, out);
      continue;
    }
    const asHoles = Object.fromEntries(holes.map((hole) => [hole, `{${hole}}`]));
    const runs = pairings(switches).map((so) => ({ so, words: flatten(entry({ ...asHoles, ...so }), at) }));
    // A template says its figures as given, whatever they are.
    for (const { so, words } of runs) {
      for (const figure of FIGURES) {
        const facts = Object.fromEntries(holes.map((hole) => [hole, figure]));
        const said = flatten(entry({ ...facts, ...so }), at);
        for (const [key, template] of Object.entries(words)) {
          if (said[key] !== fill(template, facts)) throw new Error(`${tag} "${key}" is not a template: with ${String(figure)} it says "${said[key]}", and its words with ${String(figure)} put in say "${fill(template, facts)}". Leave it in code.`);
        }
      }
    }
    const keys = Object.keys(runs[0].words);
    for (const { words } of runs) {
      if (Object.keys(words).join('\n') !== keys.join('\n')) throw new Error(`${tag} "${at}" has other words for another value of a switch: its shape must not change.`);
    }
    for (const key of keys) {
      const texts = new Set(runs.map(({ words }) => words[key]));
      if (texts.size === 1) {
        out[key] = runs[0].words[key];
        continue;
      }
      // Which switch changes it: a word two of them change is for a person to split.
      const movers = Object.keys(switches).filter((sw) => runs.some((a) => runs.some((b) => a.words[key] !== b.words[key] && Object.keys(switches).every((other) => other === sw || a.so[other] === b.so[other]))));
      if (movers.length !== 1) throw new Error(`${tag} "${key}" changes with ${movers.length === 0 ? 'the switches together' : movers.join(' and ')}: a word may change with one switch only.`);
      const [sw] = movers;
      for (const { so, words } of runs) {
        const named = `${key}.${switches[sw][String(so[sw])]}`;
        if (named in out && out[named] !== words[key]) throw new Error(`${tag} "${named}" changes with another switch too.`);
        out[named] = words[key];
      }
    }
  }
  return out;
}

/**
 * The words of the module's sets, as `{ tag: { key: text } }` in the English's
 * order, and each key's area (`area`, or the prefix). `sets` names the export:
 * a function of the tag (`docWords`) or a record by tag. Null never: the
 * module is read while it exists, and the layout says nothing once it is gone
 * (`exists: false`), so the folder's own keys stand.
 */
export async function read(appDir, { file, sets, prefix, area, holes, switches, languages = LANGUAGES }) {
  const { existsSync } = await import('node:fs');
  const path = join(appDir, file);
  if (!existsSync(path)) return null;
  const module = await import(pathToFileURL(path).href);
  const source = module[sets];
  if (source === undefined) throw new Error(`${file} exports no "${sets}".`);
  const setOf = (tag) => (typeof source === 'function' ? source(tag) : source[tag]);
  const words = {};
  for (const tag of languages) {
    const set = setOf(tag);
    if (set === undefined || set === null) continue;
    words[tag] = wordsOfSet(set, tag, { prefix, holes, switches });
  }
  const english = words[ENGLISH];
  if (english === undefined) throw new Error(`${file}: "${sets}" has no ${ENGLISH}.`);
  const order = Object.keys(english);
  for (const [tag, own] of Object.entries(words)) {
    if (tag === ENGLISH) continue;
    const extra = Object.keys(own).filter((key) => !(key in english));
    if (extra.length > 0) throw new Error(`${file}: "${extra[0]}" (${tag}) is not in the English.`);
    words[tag] = Object.fromEntries(order.filter((key) => key in own).map((key) => [key, own[key]]));
  }
  return { words, areaOf: Object.fromEntries(order.map((key) => [key, area ?? prefix])) };
}
