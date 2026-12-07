import { enDictionary } from './en';
import { idDictionary } from './id';
import type { SupportedLocale, TranslationDictionary } from './types';

export type { SupportedLocale, TranslationDictionary };

const DICTIONARIES: Record<SupportedLocale, TranslationDictionary> = {
  'id-ID': idDictionary,
  'en-US': enDictionary,
};

export function getDictionary(locale: string | null | undefined): TranslationDictionary {
  if (locale === 'en-US') return DICTIONARIES['en-US'];
  return DICTIONARIES['id-ID'];
}

export function getHtmlLang(locale: string | null | undefined): 'id' | 'en' {
  return locale === 'en-US' ? 'en' : 'id';
}
