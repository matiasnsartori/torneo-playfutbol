import { getTranslations, setRequestLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { Link, redirect } from "@/i18n/navigation";
import { AuthButton } from "@/components/auth-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { FixtureView } from "@/components/fixture-view";

// Auth-gated: se evalúa en cada request con las cookies reales, nunca prerenderiza.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export default async function FixturePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    redirect({ href: "/", locale });
  }

  const t = await getTranslations("fixture");

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium text-card-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span aria-hidden="true">←</span>
          {t("back")}
        </Link>
        <div className="flex items-center gap-2">
          <AuthButton />
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-8 py-8">
        <div className="space-y-2 text-center">
          <h1 className="font-display text-[clamp(2rem,6vw+1rem,3.5rem)] uppercase leading-[0.95] tracking-tight">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>

        <FixtureView />
      </main>
    </div>
  );
}
