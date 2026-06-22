import Link from "next/link";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/admin";
import { getResultsMap, upsertResult } from "@/lib/results";
import { ZONA_MATCHES } from "@/data/zonas";
import { KNOCKOUT } from "@/lib/knockout";
import { AdminResultsForm } from "@/components/admin-results-form";
import { AuthButton } from "@/components/auth-button";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

async function requireAdmin() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!isAdminEmail(data.user?.email, process.env.ADMIN_EMAILS)) notFound();
}

export async function saveResult(
  _prevState: { ok: boolean },
  formData: FormData,
): Promise<{ ok: boolean }> {
  "use server";
  try {
    await requireAdmin();
  } catch {
    return { ok: false };
  }
  const matchId = Number(formData.get("matchId"));
  const home = Number(formData.get("home"));
  const away = Number(formData.get("away"));
  if (
    !Number.isInteger(matchId) ||
    !Number.isInteger(home) ||
    !Number.isInteger(away) ||
    home < 0 ||
    away < 0
  ) {
    return { ok: false };
  }
  const { error } = await upsertResult(matchId, home, away);
  if (error) return { ok: false };
  revalidatePath("/[locale]/admin", "page");
  revalidatePath("/[locale]", "page");
  return { ok: true };
}

export default async function AdminPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;

  // No session → show sign-in screen (never reveal admin existence to randoms)
  if (!user) {
    return (
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col items-center justify-center gap-6 px-4 py-10">
        <h1 className="font-display text-2xl uppercase tracking-tight">Administración</h1>
        <p className="text-muted-foreground">Iniciá sesión para administrar el torneo.</p>
        <AuthButton />
      </main>
    );
  }

  // Logged in but not admin → 404 (don't reveal the page exists)
  if (!isAdminEmail(user.email, process.env.ADMIN_EMAILS)) notFound();

  const results = await getResultsMap();
  const matches = [
    ...ZONA_MATCHES.map((m) => ({ id: m.id, label: `${m.home} vs ${m.away}`, group: `Zona ${m.zona}` })),
    ...KNOCKOUT.map((k) => ({ id: k.matchId, label: k.label, group: "Eliminatorias" })),
  ];

  return (
    <main className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col gap-6 px-4 py-10">
      <Link
        href={`/${locale}`}
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <span aria-hidden="true">←</span> Inicio
      </Link>
      <h1 className="font-display text-3xl uppercase tracking-tight">Cargar resultados</h1>
      <AdminResultsForm
        matches={matches}
        results={Object.fromEntries(results)}
        action={saveResult}
      />
    </main>
  );
}
