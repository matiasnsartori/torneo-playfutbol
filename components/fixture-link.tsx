"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { Link } from "@/i18n/navigation";

export function FixtureLink() {
  const t = useTranslations("fixture");
  const [show, setShow] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setShow(!!data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) =>
      setShow(!!session?.user),
    );
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!show) return null;

  return (
    <Link
      href="/fixture"
      aria-label={t("link")}
      className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium text-card-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span aria-hidden="true">📋</span>
      <span className="hidden sm:inline">{t("link")}</span>
    </Link>
  );
}
