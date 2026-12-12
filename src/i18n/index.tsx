/**
 * The app's language: which locale this page is in, remembered across visits
 * and stamped on <html> so `dir` and every `Intl` call follow it, and the
 * words people changed for it in Adminium.
 *
 * Deliberately not i18next: the customer pages and the desk keep their own
 * words (`customer/words`, `desk/i18n`, both read from `translations/`) and
 * read the locale and the changed words from here.
 *
 * The locale is one of the eight the app ships words in, or one the server
 * offers (from Adminium 0.3.99, `served.ts`): a language the app ships no
 * words in reads English under the words people wrote there.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { keyOf } from '../browser-keys';
import { asTag, dirFor, isLocaleTag, resolveLocale, type LocaleTag } from './locales';
import { changedNow, changedWords, NO_CHANGES, type ChangedWords } from './served';

const STORAGE_KEY = () => keyOf('locale');

interface I18nValue {
  locale: LocaleTag;
  dir: 'ltr' | 'rtl';
  setLocale: (t: LocaleTag) => void;
  /**
   * The words people changed in Adminium for this language: this side's screen words by key, and the legal kit's by
   * its ids (for `kitSetIn`). Empty when the server names none, and until they are read.
   */
  changed: ChangedWords;
}

const I18nContext = createContext<I18nValue | null>(null);

/** The language the page opens in: the reader's last choice, else the browser's best offered match. */
export function initialLocale(): LocaleTag {
  try {
    const stored = asTag(localStorage.getItem(STORAGE_KEY()));
    if (isLocaleTag(stored)) return stored;
  } catch {
    // Private mode / storage disabled — fall through to the browser's list.
  }
  return resolveLocale(navigator.languages ?? [navigator.language]);
}

/** Reads the changed words of a language (the one the page opens in when none is named), so the first frame already shows them. Never throws. */
export async function preloadChangedWords(tag: LocaleTag = initialLocale()): Promise<void> {
  await changedWords(tag);
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleTag>(initialLocale);
  const dir = dirFor(locale);
  // The changed words, kept with the language they are for: a switch never shows another language's.
  const [changed, setChanged] = useState<{ tag: LocaleTag; words: ChangedWords }>(() => ({ tag: locale, words: changedNow(locale) ?? NO_CHANGES }));

  useEffect(() => {
    let live = true;
    void changedWords(locale).then((words) => {
      if (live) setChanged((was) => (was.tag === locale && was.words === words ? was : { tag: locale, words }));
    });
    return () => {
      live = false;
    };
  }, [locale]);

  // Stamp <html> so CSS logical properties resolve and screen readers announce
  // the right language. This is the single switch that turns RTL on.
  useEffect(() => {
    const el = document.documentElement;
    el.setAttribute('lang', locale);
    el.setAttribute('dir', dir);
  }, [locale, dir]);

  const setLocale = useCallback((next: LocaleTag) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY(), next);
    } catch {
      // Not being able to remember the choice is not a reason to refuse it.
    }
  }, []);

  const words = changed.tag === locale ? changed.words : NO_CHANGES;
  const value = useMemo<I18nValue>(() => ({ locale, dir, setLocale, changed: words }), [locale, dir, setLocale, words]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (ctx === null) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}

export { LOCALES, LOCALE_TAGS, DEFAULT_LOCALE, isShippedTag, nativeName, offeredTags, type LocaleTag, type ShippedTag } from './locales';
