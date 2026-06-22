"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { LOCALE_NAMES, routing, type Locale } from "@/i18n/routing";

export function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations("controls");
  const router = useRouter();
  const pathname = usePathname();

  return (
    <label className="relative flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 text-card-foreground focus-within:outline-none focus-within:ring-2 focus-within:ring-ring">
      <span aria-hidden="true">🌐</span>
      {/* Etiqueta visible: código en mobile, nombre completo desde sm. */}
      <span aria-hidden="true" className="text-base font-medium">
        <span className="sm:hidden">{locale.toUpperCase()}</span>
        <span className="hidden sm:inline">{LOCALE_NAMES[locale as Locale]}</span>
      </span>
      <span aria-hidden="true" className="text-xs text-muted-foreground">⇕</span>
      {/* Select nativo superpuesto y transparente: mantiene el picker accesible del SO. */}
      <select
        value={locale}
        onChange={(event) =>
          router.replace(pathname, { locale: event.target.value as Locale })
        }
        aria-label={t("languageLabel")}
        className="absolute inset-0 cursor-pointer appearance-none rounded-xl opacity-0 focus-visible:outline-none"
      >
        {routing.locales.map((code) => (
          <option key={code} value={code}>
            {LOCALE_NAMES[code]}
          </option>
        ))}
      </select>
    </label>
  );
}
