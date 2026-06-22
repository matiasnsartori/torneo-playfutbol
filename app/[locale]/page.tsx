import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthButton } from "@/components/auth-button";
import { FixtureLink } from "@/components/fixture-link";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { TodayMatches } from "@/components/today-matches";
import { FavoriteTeamBanner } from "@/components/favorite-team-banner";
import { InstallApp } from "@/components/install-app";

type Props = {
  params: Promise<{ locale: string }>;
};

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <LanguageSwitcher />
        <div className="flex items-center gap-2">
          <FixtureLink />
          <AuthButton />
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center gap-10 py-10 text-center">
        <InstallApp />
        <div className="space-y-4">
          {/* Logo decorativo: el kicker de abajo ya nombra el torneo (alt vacío a propósito). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logoCopa.png" alt="" className="mx-auto h-28 w-auto sm:h-36" />
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-muted-foreground">
            {t("kicker")}
          </p>
          <h1 className="font-display text-[clamp(2.75rem,10vw+1rem,6rem)] uppercase leading-[0.95] tracking-tight text-foreground">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">{t("subtitle")}</p>
        </div>

        <FavoriteTeamBanner />

        <TodayMatches />
      </main>
    </div>
  );
}
