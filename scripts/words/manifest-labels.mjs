// SPDX-License-Identifier: AGPL-3.0-only
/**
 * CODEMOD (LAYOUT `english-keyed`): THE MANIFEST'S LABELS, KEYED BY THEIR ENGLISH.
 *
 * An app whose manifest is written from typed modules looks each English label
 * up in a module of translations keyed by that English:
 *
 *   export const WORDS = { "Average order today": { "de-DE": "…", "fr-FR": "…", … }, … };
 *
 * which is the folder's `manifest` part already, turned the other way: one
 * file per language, `{ english: text }`, the English file naming each label
 * by itself. This reads the modules in the order given and returns that part.
 * A label two modules translate differently is an error: keyed by English, a
 * label has one word per language (a second one needs a place,
 * `English#table:orders`, which a person writes).
 *
 * When two modules each word one English for a place of their own, the config
 * names the place of the later one (`places`, by module:
 * `{ "src/manifest/words-legal.ts": { "From the waiting list": "table:bookings.shown_from_list" } }`),
 * and that module's label is keyed `English#place`, as Adminium keys a label
 * that differs where it sits. The manifest asks for it at that place
 * (`l(english, place)`), so each place keeps its own word and none is hidden.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { ENGLISH } from './folder.mjs';

/**
 * The `manifest` part as `{ tag: { english: text } }`, or null when none of the
 * modules is there any more (the words are in `translations/` already).
 * `modules` is `[{ file, name }]`: a module and the export that holds its words.
 */
/** The place of an Adminium label that differs where it sits: `nav:`, `group:`, `link:`, `part:`, `table:` or `rule:`, and an id. */
export const PLACE = /^(?:nav|group|link|part|table|rule):[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

/** The key a label is written under: its English, or `English#place` for one placed. */
export const labelKey = (english, place) => (place === undefined ? english : `${english}#${place}`);

/** A label's English from its key: the key without its place (`Name#table:orders` → `Name`). */
export const englishOfKey = (key) => key.replace(/#(?:nav|group|link|part|table|rule):[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/, '');

export async function read(appDir, { modules, places = {} }) {
  const present = modules.filter(({ file }) => existsSync(join(appDir, file)));
  if (present.length === 0) return null;
  if (present.length !== modules.length) {
    const gone = modules.filter((one) => !present.includes(one)).map(({ file }) => file);
    throw new Error(`Some manifest word modules are gone (${gone.join(', ')}) and some are not: move them all at once.`);
  }
  const words = { [ENGLISH]: {} };
  for (const { file, name } of modules) {
    const module = await import(pathToFileURL(join(appDir, file)).href);
    const table = module[name];
    if (table === null || typeof table !== 'object') throw new Error(`${file} exports no ${name}.`);
    const placed = places[file] ?? {};
    for (const [english, place] of Object.entries(placed)) {
      if (!PLACE.test(place)) throw new Error(`${file}: "${english}" is placed at "${place}", which is not a place Adminium reads.`);
      if (!(english in table)) throw new Error(`${file}: "${english}" is placed, and the module has no such label.`);
    }
    for (const [english, byTag] of Object.entries(table)) {
      if (english.trim() === '') throw new Error(`${file}: a label is keyed by its English, and one is empty.`);
      const key = labelKey(english, placed[english]);
      if (key !== english && key in words[ENGLISH]) throw new Error(`${file}: "${key}" is placed twice.`);
      words[ENGLISH][key] = english;
      for (const [tag, text] of Object.entries(byTag)) {
        if (typeof text !== 'string') throw new Error(`${file}: "${english}" is not a string in ${tag}.`);
        const held = words[tag]?.[key];
        if (held !== undefined && held !== text) throw new Error(`${file}: "${english}" (${tag}) is "${held}" in an earlier module, and "${text}" here: name a place for one of them.`);
        (words[tag] ??= {})[key] = text;
      }
    }
  }
  return words;
}
