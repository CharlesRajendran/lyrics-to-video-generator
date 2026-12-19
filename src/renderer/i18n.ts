import en from '../shared/locales/en.json';
import sv from '../shared/locales/sv.json';
import ta from '../shared/locales/ta.json';
import type { LocaleCode } from '../shared/types/models';

const DICTIONARIES: Record<LocaleCode, Record<string, string>> = {
  en,
  ta,
  sv
};

export function translate(locale: LocaleCode, key: string): string {
  return DICTIONARIES[locale]?.[key] ?? DICTIONARIES.en[key] ?? key;
}
