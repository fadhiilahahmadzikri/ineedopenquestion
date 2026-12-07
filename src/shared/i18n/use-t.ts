'use client';

import { useMemo } from 'react';
import { getDictionary, type TranslationDictionary } from './dictionary';

export function useT(locale: string | null | undefined): TranslationDictionary {
  return useMemo(() => getDictionary(locale), [locale]);
}
