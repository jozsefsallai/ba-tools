export const SUPPORTED_LOCALES = [
  "en",
  "ja",
] as const;

export const DEFAULT_LOCALE: SupportedLocale = "en";

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];
