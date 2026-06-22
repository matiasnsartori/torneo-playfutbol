import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/admin";

// Auth-gated: debe evaluarse en cada request con las cookies reales, nunca prerenderizar.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export default async function AdminPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!isAdminEmail(data.user?.email, process.env.ADMIN_EMAIL)) {
    notFound();
  }

  const t = await getTranslations("admin");

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col gap-6 px-4 py-10">
      <h1 className="font-display text-3xl uppercase tracking-tight">{t("title")}</h1>
      <a
        href="https://vercel.com/dashboard/analytics"
        target="_blank"
        rel="noreferrer"
        className="rounded-2xl border border-border bg-card p-4 text-card-foreground underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t("analyticsLink")} ↗
      </a>
    </main>
  );
}
