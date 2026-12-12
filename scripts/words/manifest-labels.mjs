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
 * Unless the config says `firstWins`: for an app whose labels were looked up
 * module by module (`WORDS[en] ?? LEGAL_WORDS[en] ?? …`), a label's whole
 * entry is the first module's that names it, and a later module's entry for
 * it, never shown, is left out (and listed in `shadowed`).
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
export async function read(appDir, { modules, firstWins = false }) {
  const present = modules.filter(({ file }) => existsSync(join(appDir, file)));
  if (present.length === 0) return null;
  if (present.length !== modules.length) {
    const gone = modules.filter((one) => !present.includes(one)).map(({ file }) => file);
    throw new Error(`Some manifest word modules are gone (${gone.join(', ')}) and some are not: move them all at once.`);
  }
  const words = { [ENGLISH]: {} };
  const shadowed = [];
  for (const { file, name } of modules) {
    const module = await import(pathToFileURL(join(appDir, file)).href);
    const table = module[name];
    if (table === null || typeof table !== 'object') throw new Error(`${file} exports no ${name}.`);
    for (const [english, byTag] of Object.entries(table)) {
      if (english.trim() === '') throw new Error(`${file}: a label is keyed by its English, and one is empty.`);
      if (firstWins && english in words[ENGLISH]) {
        shadowed.push(`${file}: "${english}"`);
        continue;
      }
      words[ENGLISH][english] = english;
      for (const [tag, text] of Object.entries(byTag)) {
        if (typeof text !== 'string') throw new Error(`${file}: "${english}" is not a string in ${tag}.`);
        const held = words[tag]?.[english];
        if (held !== undefined && held !== text) throw new Error(`${file}: "${english}" (${tag}) is "${held}" in an earlier module, and "${text}" here.`);
        (words[tag] ??= {})[english] = text;
      }
    }
  }
  Object.defineProperty(words, 'shadowed', { value: shadowed, enumerable: false });
  return words;
}
