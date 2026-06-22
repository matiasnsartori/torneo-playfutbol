"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

export function AuthButton() {
  const t = useTranslations("auth");
  const [user, setUser] = useState<User | null>(null);
  const supabase = createClient();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) =>
      setUser(session?.user ?? null),
    );
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  async function signIn() {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }

  if (user) {
    return (
      <form action="/auth/signout" method="post">
        <button
          type="submit"
          aria-label={t("signOut")}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium text-card-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {user.user_metadata.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.user_metadata.avatar_url} alt="" className="h-6 w-6 rounded-full" />
          ) : (
            <span aria-hidden="true">👤</span>
          )}
          <span className="hidden sm:inline">{t("signOut")}</span>
        </button>
      </form>
    );
  }

  return (
    <button
      type="button"
      onClick={signIn}
      aria-label={t("signIn")}
      className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium text-card-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span aria-hidden="true">🔑</span>
      <span className="hidden sm:inline">{t("signIn")}</span>
    </button>
  );
}
