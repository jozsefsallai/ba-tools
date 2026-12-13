import type { SupportedLocale } from "./src/i18n/constants";
import type { Messages } from "./src/i18n/types";

declare module "next-intl" {
  // biome-ignore lint/style/useConsistentTypeDefinitions: augments next-intl's own interface
  interface AppConfig {
    Locale: SupportedLocale;
    Messages: Messages;
  }
}
