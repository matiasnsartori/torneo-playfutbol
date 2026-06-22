import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Anton, Archivo, Cairo } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { ThemeProvider } from "next-themes";
import { Analytics } from "@vercel/analytics/next";
import { routing, RTL_LOCALES, type Locale } from "@/i18n/routing";
import { ThemeToggle } from "@/components/theme-toggle";
import { AuthButton } from "@/components/auth-button";
import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/admin";
import "../globals.css";

const anton = Anton({ weight: "400", subsets: ["latin"], variable: "--font-anton" });
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo" });
const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-cairo" });

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6ee" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("title"),
    description: t("description"),
    // iOS: al "Agregar a pantalla de inicio" abre standalone (sin barra de Safari).
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "Play Futbol CUP",
    },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);
  const messages = await getMessages();
  const dir = RTL_LOCALES.includes(locale as Locale) ? "rtl" : "ltr";

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const isAdmin = isAdminEmail(auth.user?.email, process.env.ADMIN_EMAILS);

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <body
        className={`${anton.variable} ${archivo.variable} ${cairo.variable} font-body bg-background text-foreground antialiased`}
      >
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <NextIntlClientProvider messages={messages}>
            <header className="flex items-center gap-3 border-b-2 border-[#1d5fb0] bg-black px-4 py-2.5">
              <Image src="/logo-white.png" alt="" width={40} height={40} className="h-10 w-auto" />
              <div className="flex flex-col leading-tight">
                <span className="font-bold uppercase tracking-wide text-white">Play Futbol CUP</span>
                <span className="text-xs text-white/60">Torneo Interno</span>
              </div>
              <div className="ml-auto flex items-center gap-2">
                {isAdmin && (
                  <Link
                    href={`/${locale}/admin`}
                    aria-label="Cargar resultados"
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <span aria-hidden="true">⚙</span>
                    <span className="hidden sm:inline">Cargar resultados</span>
                  </Link>
                )}
                <AuthButton />
                <ThemeToggle />
              </div>
            </header>
            {children}
          </NextIntlClientProvider>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
